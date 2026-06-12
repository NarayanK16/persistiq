// @ts-nocheck
// frontend/src/pages/ResetPasswordPage.tsx

import { useState, useEffect } from 'react'
import { useNavigate }         from 'react-router-dom'
import { GraduationCap, KeyRound, Eye, EyeOff, Loader2, Moon, Sun, AlertTriangle } from 'lucide-react'
import toast                   from 'react-hot-toast'
import { useThemeStore }       from '@/store'
import { api }                 from '@/lib/api'

export default function ResetPasswordPage() {
  const navigate               = useNavigate()
  const { isDark, toggleTheme } = useThemeStore()

  const [accessToken,  setAccessToken]  = useState<string | null>(null)
  const [refreshToken, setRefreshToken] = useState<string | null>(null)
  const [tokenError,   setTokenError]   = useState(false)
  const [newPassword,  setNewPassword]  = useState('')
  const [confirmPass,  setConfirmPass]  = useState('')
  const [showNew,      setShowNew]      = useState(false)
  const [showConfirm,  setShowConfirm]  = useState(false)
  const [loading,      setLoading]      = useState(false)

  // ── Extract access_token from URL hash on mount ──────────────────────────
  useEffect(() => {
    const hash   = window.location.hash.substring(1)          // strip leading #
    const params = new URLSearchParams(hash)
    const token  = params.get('access_token')
    const refresh = params.get('refresh_token')
    const type   = params.get('type')

    if (token && refresh && type === 'recovery') {
      setAccessToken(token)
      setRefreshToken(refresh)
    } else {
      setTokenError(true)
    }
  }, [])

  // ── Validation ───────────────────────────────────────────────────────────
  const passwordMismatch = confirmPass.length > 0 && newPassword !== confirmPass
  const tooShort         = newPassword.length > 0 && newPassword.length < 8

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!accessToken || !refreshToken)       return
    if (newPassword.length < 8) { toast.error('Password must be at least 8 characters.'); return }
    if (newPassword !== confirmPass) { toast.error('Passwords do not match.'); return }

    setLoading(true)
    try {
      await api.post('/auth/reset-password', {
        access_token: accessToken,
        refresh_token: refreshToken,
        new_password: newPassword,
      })
      toast.success('Password updated! Please sign in.', { duration: 5000, icon: '🔐' })
      navigate('/login')
    } catch (err: any) {
      const detail = err?.response?.data?.detail || err?.message || 'Failed to reset password.'
      toast.error(detail)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-bg min-h-screen flex flex-col">

      {/* Top bar */}
      <div className="flex items-center justify-between px-6 py-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center">
            <GraduationCap className="w-4 h-4 text-white" />
          </div>
          <span className="font-display text-lg font-semibold text-slate-800 dark:text-slate-100">PersistIQ</span>
        </div>
        <button
          onClick={toggleTheme}
          className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
        >
          {isDark
            ? <Sun  className="w-5 h-5 text-amber-400" />
            : <Moon className="w-5 h-5 text-slate-500" />}
        </button>
      </div>

      {/* Main card */}
      <div className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-md animate-slide-up">

          {/* Header */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-blue-600 shadow-lg mb-4">
              <KeyRound className="w-7 h-7 text-white" />
            </div>
            <h1 className="font-display text-3xl text-slate-900 dark:text-white mb-1">
              Reset password
            </h1>
            <p className="text-slate-500 dark:text-slate-400 text-sm">
              Enter your new password below
            </p>
          </div>

          <div className="card p-8">

            {/* ── Invalid / missing token ──────────────────────────── */}
            {tokenError ? (
              <div className="text-center space-y-4">
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-red-100 dark:bg-red-900/30">
                  <AlertTriangle className="w-7 h-7 text-red-500" />
                </div>
                <div>
                  <p className="font-semibold text-slate-800 dark:text-slate-100">Invalid reset link</p>
                  <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
                    This link is missing or has expired. Please request a new one.
                  </p>
                </div>
                <button
                  onClick={() => navigate('/forgot-password')}
                  className="btn-primary w-full justify-center py-2.5"
                >
                  Request New Link
                </button>
              </div>
            ) : (
              /* ── Reset form ────────────────────────────────────────── */
              <form onSubmit={handleSubmit} className="space-y-4">

                {/* New password */}
                <div>
                  <label className="label">New Password</label>
                  <div className="relative">
                    <input
                      className={`input pr-10 ${tooShort ? 'border-red-400 dark:border-red-500' : ''}`}
                      type={showNew ? 'text' : 'password'}
                      placeholder="Min. 8 characters"
                      value={newPassword}
                      onChange={e => setNewPassword(e.target.value)}
                      required
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => setShowNew(!showNew)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {/* Strength bar */}
                  {newPassword.length > 0 && (
                    <div className="mt-1.5 flex gap-1">
                      {[1, 2, 3, 4].map(i => {
                        const strength = newPassword.length < 8 ? 1 : newPassword.length < 12 ? 2 : /[^a-zA-Z0-9]/.test(newPassword) ? 4 : 3
                        const color    = strength >= i
                          ? strength === 1 ? 'bg-red-400'
                          : strength === 2 ? 'bg-amber-400'
                          : strength === 3 ? 'bg-green-400'
                          : 'bg-emerald-500'
                          : 'bg-slate-200 dark:bg-slate-700'
                        return <div key={i} className={`h-1 flex-1 rounded-full transition-colors duration-300 ${color}`} />
                      })}
                    </div>
                  )}
                  {tooShort && (
                    <p className="text-xs text-red-500 mt-1">Password must be at least 8 characters.</p>
                  )}
                </div>

                {/* Confirm password */}
                <div>
                  <label className="label">Confirm New Password</label>
                  <div className="relative">
                    <input
                      className={`input pr-10 ${passwordMismatch ? 'border-red-400 dark:border-red-500' : ''}`}
                      type={showConfirm ? 'text' : 'password'}
                      placeholder="Repeat your new password"
                      value={confirmPass}
                      onChange={e => setConfirmPass(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm(!showConfirm)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {passwordMismatch && (
                    <p className="text-xs text-red-500 mt-1">Passwords do not match.</p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading || tooShort || passwordMismatch}
                  className="btn-primary w-full justify-center py-2.5"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  {loading ? 'Updating…' : 'Set New Password'}
                </button>
              </form>
            )}
          </div>

          {/* Back to login */}
          {!tokenError && (
            <p className="text-center text-sm text-slate-500 dark:text-slate-400 mt-5">
              Remember your password?{' '}
              <button
                onClick={() => navigate('/login')}
                className="font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
              >
                Sign in
              </button>
            </p>
          )}

        </div>
      </div>
    </div>
  )
}

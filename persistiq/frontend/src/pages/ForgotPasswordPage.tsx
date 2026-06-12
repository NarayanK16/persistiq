// @ts-nocheck
// frontend/src/pages/ForgotPasswordPage.tsx

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BookOpen, GraduationCap, ArrowLeft, Mail, Loader2, Moon, Sun } from 'lucide-react'
import toast from 'react-hot-toast'
import { useThemeStore } from '@/store'
import { api } from '@/lib/api'

export default function ForgotPasswordPage() {
  const navigate               = useNavigate()
  const { isDark, toggleTheme } = useThemeStore()

  const [email,   setEmail]   = useState('')
  const [loading, setLoading] = useState(false)
  const [sent,    setSent]    = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!email.trim()) return
    setLoading(true)

    try {
      await api.post('/auth/forgot-password', { email: email.trim() })
      setSent(true)
    } catch {
      // API always returns 200 even for unknown emails — only show error on network failure
      toast.error('Could not reach the server. Please try again.')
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
              <Mail className="w-7 h-7 text-white" />
            </div>
            <h1 className="font-display text-3xl text-slate-900 dark:text-white mb-1">
              Forgot password?
            </h1>
            <p className="text-slate-500 dark:text-slate-400 text-sm">
              Enter your email and we'll send you a reset link
            </p>
          </div>

          <div className="card p-8">
            {sent ? (
              /* ── Success state ───────────────────────────────────── */
              <div className="text-center space-y-5">
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-green-100 dark:bg-green-900/30 mb-2">
                  <svg className="w-8 h-8 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <div>
                  <p className="font-semibold text-slate-800 dark:text-slate-100 text-lg">Check your inbox</p>
                  <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
                    If <span className="font-medium text-slate-700 dark:text-slate-300">{email}</span> is registered,
                    you'll receive a password reset link shortly.
                  </p>
                </div>
                <p className="text-xs text-slate-400 dark:text-slate-500">
                  Didn't get it? Check your spam folder or{' '}
                  <button
                    onClick={() => setSent(false)}
                    className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 font-medium"
                  >
                    try again
                  </button>
                  .
                </p>
              </div>
            ) : (
              /* ── Form state ─────────────────────────────────────── */
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="label">Email address</label>
                  <input
                    className="input"
                    type="email"
                    placeholder="you@school.edu"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    required
                    autoFocus
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-primary w-full justify-center py-2.5"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  {loading ? 'Sending…' : 'Send Reset Link'}
                </button>
              </form>
            )}
          </div>

          {/* Back to login */}
          <div className="text-center mt-5">
            <button
              onClick={() => navigate('/login')}
              className="inline-flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Sign In
            </button>
          </div>

        </div>
      </div>
    </div>
  )
}

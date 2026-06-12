// @ts-nocheck
// frontend/src/pages/AuthPage.tsx  — REPLACE ENTIRE FILE
//
// Key change vs original:
//   After login, students → /student
//              teachers/admins → /dashboard

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BookOpen, Eye, EyeOff, GraduationCap, Loader2, Moon, Sun } from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuthStore, useThemeStore } from '@/store'
import { api } from '@/lib/api'

type Mode = 'login' | 'signup'

export default function AuthPage() {
  const navigate               = useNavigate()
  const setUser                = useAuthStore(s => s.setUser)
  const { isDark, toggleTheme } = useThemeStore()

  const [mode,     setMode]     = useState<Mode>('login')
  const [loading,  setLoading]  = useState(false)
  const [showPass, setShowPass] = useState(false)

  const [form, setForm] = useState({
    email: '', password: '', fullName: '', role: 'student' as 'student' | 'teacher',
  })

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm(prev => ({ ...prev, [k]: e.target.value }))

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)

    try {
      if (mode === 'signup') {
        // Call our backend — it uses service-role key, bypasses browser→Supabase connectivity
        try {
          await api.post('/auth/register', {
            email:     form.email,
            password:  form.password,
            full_name: form.fullName,
            role:      form.role,
          })
        } catch (err: any) {
          const detail = err?.response?.data?.detail || err?.message || 'Signup failed.'
          throw new Error(detail)
        }
        toast.success('Account created! Awaiting admin approval.', { duration: 5000, icon: '✅' })
        setMode('login')
        return
      }

      // ── Login — backend handles auth (ISP DNS bypass) ──────────────────────
      const res = await api.post('/auth/login', {
        email:    form.email,
        password: form.password,
      }).catch((err: any) => {
        const detail = err?.response?.data?.detail || err?.message || 'Login failed.'
        throw new Error(detail)
      })

      const profile = res.data

      setUser({
        user_id:      profile.user_id,
        email:        profile.email,
        full_name:    profile.full_name ?? '',
        role:         profile.role,
        is_approved:  profile.is_approved,
        access_token: profile.access_token,
      })

      toast.success(`Welcome back, ${profile.full_name || 'User'}!`)

      if (profile.role === 'student') {
        navigate('/student')
      } else {
        navigate('/dashboard')
      }

    } catch (err: any) {
      toast.error(err?.message ?? 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }

  // Demo quick-fill
  function demoLogin(role: 'admin' | 'teacher' | 'student') {
    const demos = {
      admin:   { email: 'admin@persistiq.edu',   password: 'demo1234' },
      teacher: { email: 'teacher@persistiq.edu', password: 'demo1234' },
      student: { email: 'student@persistiq.edu', password: 'demo1234' },
    }
    setForm(p => ({ ...p, ...demos[role] }))
    toast('Demo credentials filled. Click Sign In.', { icon: '💡' })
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
              <BookOpen className="w-7 h-7 text-white" />
            </div>
            <h1 className="font-display text-3xl text-slate-900 dark:text-white mb-1">
              {mode === 'login' ? 'Welcome back' : 'Create account'}
            </h1>
            <p className="text-slate-500 dark:text-slate-400 text-sm">
              {mode === 'login'
                ? 'Sign in to the Early Warning System'
                : 'Request access to PersistIQ EWS'}
            </p>
          </div>

          <div className="card p-8">
            <form onSubmit={handleSubmit} className="space-y-4">

              {mode === 'signup' && (
                <div>
                  <label className="label">Full Name</label>
                  <input
                    className="input" type="text" placeholder="Your full name"
                    value={form.fullName} onChange={set('fullName')} required
                  />
                </div>
              )}

              <div>
                <label className="label">Email</label>
                <input
                  className="input" type="email" placeholder="you@school.edu"
                  value={form.email} onChange={set('email')} required
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="label mb-0">Password</label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => navigate('/forgot-password')}
                      className="text-xs text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 font-medium transition-colors"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    className="input pr-10"
                    type={showPass ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={form.password}
                    onChange={set('password')}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {mode === 'signup' && (
                <div>
                  <label className="label">Role</label>
                  <select
                    className="input"
                    value={form.role}
                    onChange={e => setForm(p => ({ ...p, role: e.target.value as any }))}
                  >
                    <option value="student">Student</option>
                    <option value="teacher">Teacher</option>
                    {/* Admin intentionally excluded — created via Supabase dashboard */}
                  </select>
                  <p className="text-xs text-slate-400 mt-1">Admin accounts are provisioned internally.</p>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full justify-center py-2.5"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                {loading
                  ? 'Please wait…'
                  : mode === 'login' ? 'Sign In' : 'Request Access'}
              </button>
            </form>

            {/* Toggle mode */}
            <p className="text-center text-sm text-slate-500 dark:text-slate-400 mt-5">
              {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
              <button
                onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}
                className="font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
              >
                {mode === 'login' ? 'Sign up' : 'Sign in'}
              </button>
            </p>

            {/* Demo buttons */}
            <div className="mt-5 pt-5 border-t border-slate-100 dark:border-slate-700">
              <p className="text-xs text-center text-slate-400 mb-3">Quick demo access</p>
              <div className="flex gap-2">
                {(['admin', 'teacher', 'student'] as const).map(r => (
                  <button
                    key={r}
                    onClick={() => demoLogin(r)}
                    className="flex-1 text-xs rounded-lg border py-1.5 capitalize
                               border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300
                               hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                  >
                    {r}
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-center text-slate-300 dark:text-slate-500 mt-2">
                Students → isolated portal · Teachers/Admins → full dashboard
              </p>
            </div>
          </div>

          {/* Approval notice */}
          {mode === 'signup' && (
            <div className="mt-4 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20 px-4 py-3 text-xs text-amber-700 dark:text-amber-400 text-center animate-fade-in">
              🔒 All accounts require manual approval by the admin (Narayan) before access is granted.
            </div>
          )}

        </div>
      </div>
    </div>
  )
}

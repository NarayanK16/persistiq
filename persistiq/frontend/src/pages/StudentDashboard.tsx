// @ts-nocheck
// frontend/src/pages/StudentDashboard.tsx
// Student portal: shows data entered by admin + Risk Predictor + AI Advisor

import { useState, useEffect } from 'react'
import { useNavigate }          from 'react-router-dom'
import {
  GraduationCap, BrainCircuit, Lightbulb,
  User, Moon, Sun, LogOut, Loader2,
  CheckCircle, BarChart2, BookOpen,
  Clock, AlertTriangle,
} from 'lucide-react'
import { cn }                   from '../lib/utils'
import { useAuthStore, useThemeStore } from '../store'
import { api }                  from '../lib/api'
import { signOut }              from '../lib/supabase'
import toast                    from 'react-hot-toast'

// Reused from admin dashboard — just pass initialData
import RiskPredictor from '../components/dashboard/RiskPredictor'
import AIAdvisor     from '../components/ai/AIAdvisor'

// ─── Tabs ───────────────────────────────────────────────────────────────────
const TABS = [
  { id: 'profile', label: 'My Profile',    icon: User         },
  { id: 'predict', label: 'Risk Predictor', icon: BrainCircuit },
  { id: 'advisor', label: 'AI Advisor',     icon: Lightbulb    },
]

// ─── Stat bar ────────────────────────────────────────────────────────────────
function StatBar({ label, value, max = 100, unit = '%' }) {
  const pct   = Math.min(100, Math.round((value / max) * 100))
  const color  =
    pct < 50 ? 'bg-red-500' :
    pct < 70 ? 'bg-amber-500' : 'bg-emerald-500'
  return (
    <div>
      <div className="flex justify-between mb-1">
        <span className="text-xs text-slate-500 dark:text-slate-400">{label}</span>
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
          {value}{unit}
        </span>
      </div>
      <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-700">
        <div className={cn('h-full rounded-full transition-all duration-500', color)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

// ─── Profile Tab ─────────────────────────────────────────────────────────────
function ProfileTab({ user, student }) {
  if (!student) return null

  const risk =
    student.attendance_rate < 60 || student.exam_score < 50 || student.failed_subjects > 1
      ? { label: 'High Risk',   cls: 'bg-red-50 dark:bg-red-900/10 border-red-200 dark:border-red-800 text-red-700 dark:text-red-400' }
      : student.attendance_rate < 75 || student.exam_score < 65
      ? { label: 'Medium Risk', cls: 'bg-amber-50 dark:bg-amber-900/10 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400' }
      : { label: 'Low Risk',    cls: 'bg-emerald-50 dark:bg-emerald-900/10 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400' }

  return (
    <div className="space-y-5 max-w-3xl mx-auto animate-fade-in">

      {/* Avatar card */}
      <div className="card p-6 flex items-center gap-5">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500 to-violet-600 flex items-center justify-center flex-shrink-0">
          <span className="text-2xl font-bold text-white">
            {(student.name || user?.full_name || 'S')[0].toUpperCase()}
          </span>
        </div>
        <div className="flex-1">
          <h2 className="font-display text-xl text-slate-900 dark:text-white">
            {student.name || user?.full_name}
          </h2>
          <p className="text-sm text-slate-400 mt-0.5">{user?.email}</p>
          <div className="flex items-center gap-2 mt-2">
            <span className="flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-800">
              <CheckCircle className="w-3 h-3" /> Verified by Admin
            </span>
            <span className={cn('text-[11px] font-semibold px-2 py-0.5 rounded-full border', risk.cls)}>
              {risk.label}
            </span>
          </div>
        </div>
        <div className="text-right">
          <p className="text-xs text-slate-400">Grade</p>
          <p className="text-2xl font-bold text-slate-800 dark:text-white">{student.grade || '—'}</p>
          <p className="text-xs text-slate-400">{student.gender || ''}</p>
        </div>
      </div>

      {/* Academic performance bars */}
      <div className="card p-5">
        <div className="flex items-center gap-2 mb-4">
          <BarChart2 className="w-4 h-4 text-blue-500" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Academic Performance</p>
        </div>
        <div className="grid grid-cols-2 gap-x-8 gap-y-4">
          <StatBar label="Attendance Rate"       value={student.attendance_rate ?? 0}       max={100} unit="%" />
          <StatBar label="Exam Score"            value={student.exam_score ?? 0}            max={100} unit="/100" />
          <StatBar label="Assignment Completion" value={student.assignment_completion ?? 0} max={100} unit="%" />
          <StatBar label="Participation Score"   value={student.participation_score ?? 0}   max={100} unit="/100" />
        </div>
      </div>

      {/* Details grid */}
      <div className="card p-5">
        <div className="flex items-center gap-2 mb-4">
          <BookOpen className="w-4 h-4 text-violet-500" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Student Details</p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {[
            { label: 'Age',                  value: student.age ?? '—' },
            { label: 'Absences',             value: student.num_absences ?? '—' },
            { label: 'Failed Subjects',      value: student.failed_subjects ?? '—' },
            { label: 'Study Hours / Week',   value: `${student.study_hours_per_week ?? '—'} hrs` },
            { label: 'Socioeconomic Index',  value: student.socioeconomic_index ?? '—' },
            { label: 'Distance from School', value: `${student.distance_from_school ?? '—'} km` },
          ].map(({ label, value }) => (
            <div key={label} className="rounded-xl bg-slate-50 dark:bg-slate-700/40 px-4 py-3">
              <p className="text-[10px] text-slate-400 uppercase tracking-wide">{label}</p>
              <p className="text-base font-bold text-slate-800 dark:text-white mt-0.5">{value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Info note */}
      <div className="rounded-xl border border-blue-100 dark:border-blue-900/40 bg-blue-50 dark:bg-blue-900/10 px-4 py-3 flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 text-blue-500 flex-shrink-0 mt-0.5" />
        <p className="text-xs text-blue-700 dark:text-blue-300">
          Your data was entered by your admin. Use the <strong>Risk Predictor</strong> tab to analyse your dropout risk
          or <strong>AI Advisor</strong> for personalised recommendations.
          Contact your admin if any details look incorrect.
        </p>
      </div>
    </div>
  )
}

// ─── Pending / Not-found screens ─────────────────────────────────────────────
function WaitingScreen() {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center max-w-md mx-auto animate-fade-in">
      <div className="w-16 h-16 rounded-2xl bg-amber-50 dark:bg-amber-900/20 flex items-center justify-center mb-5">
        <Clock className="w-8 h-8 text-amber-500 animate-pulse" />
      </div>
      <h2 className="font-display text-2xl text-slate-900 dark:text-white mb-2">Awaiting Data Entry</h2>
      <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
        Your account is approved! Your admin is preparing your academic data.
        Once they complete the Data Validator form, your full dashboard will appear here automatically.
      </p>
      <div className="mt-6 w-full space-y-2">
        <div className="flex items-center gap-3 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/10">
          <CheckCircle className="w-5 h-5 text-emerald-500 flex-shrink-0" />
          <p className="text-xs text-emerald-700 dark:text-emerald-300">Account approved</p>
        </div>
        <div className="flex items-center gap-3 p-3 rounded-xl bg-amber-50 dark:bg-amber-900/10">
          <Clock className="w-5 h-5 text-amber-500 flex-shrink-0 animate-pulse" />
          <p className="text-xs text-amber-700 dark:text-amber-300">Waiting for admin to enter your data</p>
        </div>
        <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-700/30 opacity-50">
          <GraduationCap className="w-5 h-5 text-slate-400 flex-shrink-0" />
          <p className="text-xs text-slate-500">Full dashboard unlocked after data entry</p>
        </div>
      </div>
    </div>
  )
}

// ─── Main ─────────────────────────────────────────────────────────────────────
export default function StudentDashboard() {
  const navigate              = useNavigate()
  const user                  = useAuthStore(s => s.user)
  const logout                = useAuthStore(s => s.logout)
  const { isDark, toggleTheme } = useThemeStore()

  const [activeTab, setActiveTab] = useState('profile')
  const [student,   setStudent]   = useState(null)
  const [loading,   setLoading]   = useState(true)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark)
  }, [isDark])

  // Guard — only approved students
  useEffect(() => {
    if (!user)                   { navigate('/login');     return }
    if (!user.is_approved)       { toast.error('Account pending approval.'); navigate('/login'); return }
    if (user.role !== 'student') { navigate('/dashboard'); return }
  }, [user, navigate])

  // Fetch student profile from DB
  useEffect(() => {
    if (!user?.is_approved || user?.role !== 'student') return
    setLoading(true)
    api.get('/students/me')
      .then(res => {
        if (res.data?.has_profile && res.data?.student) {
          setStudent(res.data.student)
        }
      })
      .catch(() => {}) // no profile yet — show waiting screen
      .finally(() => setLoading(false))
  }, [user])

  async function handleLogout() {
    try { await signOut() } catch {}
    logout()
    navigate('/login')
    toast.success('Signed out.')
  }

  if (!user || user.role !== 'student') return null

  // ── Tab content — pass student data to predictor so it pre-fills ──
  const tabContent = {
    profile: <ProfileTab user={user} student={student} />,
    predict: <RiskPredictor initialData={student} />,
    advisor: <AIAdvisor studentContext={student} />,
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex flex-col">

      {/* ── Top bar ── */}
      <header className="h-14 bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex items-center px-5 gap-3 sticky top-0 z-20 flex-shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center">
            <GraduationCap className="w-4 h-4 text-white" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-800 dark:text-white leading-tight">PersistIQ</p>
            <p className="text-[9px] text-slate-400 uppercase tracking-wider">Student Portal</p>
          </div>
        </div>

        <div className="flex-1" />

        {/* Verified badge */}
        {student && (
          <span className="hidden sm:flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-full bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
            <CheckCircle className="w-3 h-3" /> Verified
          </span>
        )}

        <button onClick={toggleTheme} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors">
          {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-500" />}
        </button>

        {/* Avatar + name */}
        <div className="flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-700">
          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-500 to-violet-600 flex items-center justify-center flex-shrink-0">
            <span className="text-[11px] font-bold text-white">
              {user.full_name?.charAt(0)?.toUpperCase() ?? 'S'}
            </span>
          </div>
          <span className="text-xs text-slate-600 dark:text-slate-300 hidden sm:block font-medium">
            {user.full_name}
          </span>
        </div>

        <button onClick={handleLogout} className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-slate-400 hover:text-red-500 transition-colors">
          <LogOut className="w-4 h-4" />
        </button>
      </header>

      {/* ── Main ── */}
      <main className="flex-1 overflow-auto">
        <div className="p-5 max-w-5xl mx-auto">

          {/* Loading */}
          {loading && (
            <div className="flex items-center justify-center py-24 gap-3 text-slate-400">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className="text-sm">Loading your profile…</span>
            </div>
          )}

          {/* No student data yet — admin hasn't entered it */}
          {!loading && !student && <WaitingScreen />}

          {/* Full dashboard — student data present */}
          {!loading && student && (
            <>
              {/* Tab bar */}
              <nav className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl flex mb-6 overflow-hidden">
                {TABS.map(tab => {
                  const Icon     = tab.icon
                  const isActive = activeTab === tab.id
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={cn(
                        'flex items-center gap-2 px-6 py-3.5 text-sm font-medium border-b-2 transition-all duration-150 whitespace-nowrap flex-1 justify-center',
                        isActive
                          ? 'border-blue-600 text-blue-700 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-900/10'
                          : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/30',
                      )}
                    >
                      <Icon className="w-4 h-4 flex-shrink-0" />
                      {tab.label}
                    </button>
                  )
                })}
              </nav>

              {/* Tab content */}
              {tabContent[activeTab]}
            </>
          )}

        </div>
      </main>
    </div>
  )
}

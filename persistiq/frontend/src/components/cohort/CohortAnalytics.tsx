// @ts-nocheck
import { useState, useEffect } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { RefreshCw, ChevronDown, ChevronUp, Users } from 'lucide-react'
import { api } from '../../lib/api'
import { useThemeStore } from '../../store'
import { cn } from '../../lib/utils'

// ── Risk colour helpers ───────────────────────────────────────────────────────
function riskColor(level) {
  if (level === 'High')   return 'text-red-600 dark:text-red-400'
  if (level === 'Medium') return 'text-amber-600 dark:text-amber-400'
  return 'text-emerald-600 dark:text-emerald-400'
}
function riskBadge(level) {
  if (level === 'High')   return 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400'
  if (level === 'Medium') return 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400'
  return 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400'
}

// ── Single cohort / grade card ─────────────────────────────────────────────────
function CohortCard({ cohort, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen)

  const riskPct = cohort.dropout_risk_pct ?? 0
  const headerBorder =
    riskPct > 25 ? 'border-red-200 dark:border-red-800' :
    riskPct > 15 ? 'border-amber-200 dark:border-amber-800' :
                   'border-slate-200 dark:border-slate-700'

  return (
    <div className={cn('card border overflow-hidden', headerBorder)}>

      {/* Card header — always visible */}
      <button
        className="w-full text-left p-5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors"
        onClick={() => setOpen(o => !o)}
      >
        <div className="flex items-center gap-4">
          {/* Grade badge */}
          <div className="w-12 h-12 rounded-xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center flex-shrink-0">
            <span className="text-sm font-bold text-blue-700 dark:text-blue-300">
              {cohort.cohort_name}
            </span>
          </div>

          <div>
            <p className="font-semibold text-slate-800 dark:text-slate-200 text-sm">
              {cohort.cohort_name} Grade
            </p>
            <p className="text-xs text-slate-400 mt-0.5">
              {cohort.total_students} student{cohort.total_students !== 1 ? 's' : ''}
            </p>
          </div>
        </div>

        {/* KPIs row */}
        <div className="hidden sm:flex items-center gap-6">
          <div className="text-center">
            <p className={cn('text-lg font-bold font-mono', riskColor(riskPct > 25 ? 'High' : riskPct > 15 ? 'Medium' : 'Low'))}>
              {riskPct.toFixed(0)}%
            </p>
            <p className="text-[10px] text-slate-400">Dropout Risk</p>
          </div>
          <div className="text-center">
            <p className="text-lg font-bold font-mono text-red-600 dark:text-red-400">{cohort.high_risk}</p>
            <p className="text-[10px] text-slate-400">High Risk</p>
          </div>
          <div className="text-center">
            <p className="text-lg font-bold font-mono text-blue-600 dark:text-blue-400">{cohort.avg_attendance?.toFixed(0)}%</p>
            <p className="text-[10px] text-slate-400">Avg Attendance</p>
          </div>
          <div className="text-center">
            <p className="text-lg font-bold font-mono text-slate-700 dark:text-slate-200">{cohort.avg_exam_score?.toFixed(0)}</p>
            <p className="text-[10px] text-slate-400">Avg Exam</p>
          </div>

          {/* Mini risk bar */}
          <div className="w-24">
            <div className="flex gap-0.5 h-2.5 rounded-full overflow-hidden mb-1">
              <div className="bg-red-400"    style={{ width: `${cohort.high_risk   / cohort.total_students * 100}%` }} />
              <div className="bg-amber-400"  style={{ width: `${cohort.medium_risk / cohort.total_students * 100}%` }} />
              <div className="bg-emerald-400 flex-1" />
            </div>
            <p className="text-[9px] text-slate-400 text-center">H·M·L distribution</p>
          </div>
        </div>

        {open
          ? <ChevronUp className="w-4 h-4 text-slate-400 flex-shrink-0 ml-3" />
          : <ChevronDown className="w-4 h-4 text-slate-400 flex-shrink-0 ml-3" />}
      </button>

      {/* Expanded: student table */}
      {open && (
        <div className="border-t border-slate-100 dark:border-slate-700">

          {/* Stats strip */}
          <div className="grid grid-cols-5 gap-0 border-b border-slate-100 dark:border-slate-700">
            {[
              { label: 'Total',        value: cohort.total_students,                  color: '' },
              { label: 'High Risk',    value: cohort.high_risk,                       color: 'text-red-600 dark:text-red-400' },
              { label: 'Medium Risk',  value: cohort.medium_risk,                     color: 'text-amber-600 dark:text-amber-400' },
              { label: 'Low Risk',     value: cohort.low_risk,                        color: 'text-emerald-600 dark:text-emerald-400' },
              { label: 'Avg Dropout',  value: `${cohort.avg_dropout_prob?.toFixed(1)}%`, color: 'text-slate-700 dark:text-slate-200' },
            ].map(s => (
              <div key={s.label} className="text-center py-3 border-r border-slate-100 dark:border-slate-700 last:border-0">
                <p className={cn('text-xl font-bold font-display', s.color || 'text-slate-800 dark:text-slate-200')}>{s.value}</p>
                <p className="text-[10px] text-slate-400 mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>

          {/* Student list */}
          {cohort.students?.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-700/40">
                    <th className="text-left px-4 py-2.5 font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide text-[10px]">Name</th>
                    <th className="text-left px-4 py-2.5 font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide text-[10px]">Risk</th>
                    <th className="text-right px-4 py-2.5 font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide text-[10px]">Dropout %</th>
                    <th className="text-right px-4 py-2.5 font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide text-[10px]">Attendance</th>
                    <th className="text-right px-4 py-2.5 font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide text-[10px]">Exam</th>
                    <th className="text-right px-4 py-2.5 font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide text-[10px]">Engagement</th>
                  </tr>
                </thead>
                <tbody>
                  {cohort.students.map((s, i) => (
                    <tr
                      key={s.id}
                      className={cn(
                        'border-t border-slate-50 dark:border-slate-700/50',
                        i % 2 === 0 ? '' : 'bg-slate-50/50 dark:bg-slate-700/10'
                      )}
                    >
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-700 flex items-center justify-center flex-shrink-0">
                            <span className="text-[10px] font-bold text-slate-500">{s.name?.charAt(0)}</span>
                          </div>
                          <span className="font-medium text-slate-800 dark:text-slate-200">{s.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={cn('px-2 py-0.5 rounded-full text-[10px] font-semibold', riskBadge(s.risk_level))}>
                          {s.risk_level}
                        </span>
                      </td>
                      <td className={cn('px-4 py-2.5 text-right font-mono font-semibold', riskColor(s.risk_level))}>
                        {s.dropout_probability?.toFixed(1)}%
                      </td>
                      <td className={cn(
                        'px-4 py-2.5 text-right font-mono',
                        s.attendance_rate < 60 ? 'text-red-600 dark:text-red-400' :
                        s.attendance_rate < 75 ? 'text-amber-600 dark:text-amber-400' :
                        'text-slate-600 dark:text-slate-300'
                      )}>
                        {s.attendance_rate != null ? `${s.attendance_rate}%` : '—'}
                      </td>
                      <td className={cn(
                        'px-4 py-2.5 text-right font-mono',
                        s.exam_score < 50 ? 'text-red-600 dark:text-red-400' :
                        s.exam_score < 65 ? 'text-amber-600 dark:text-amber-400' :
                        'text-slate-600 dark:text-slate-300'
                      )}>
                        {s.exam_score != null ? `${s.exam_score}` : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-slate-600 dark:text-slate-300">
                        {s.engagement_score?.toFixed(0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-8 text-center text-slate-400 text-xs">No students in this cohort</div>
          )}
        </div>
      )}
    </div>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function CohortAnalytics() {
  const [cohorts,  setCohorts]  = useState([])
  const [source,   setSource]   = useState('loading')
  const [loading,  setLoading]  = useState(true)
  const { isDark } = useThemeStore()
  const axisColor  = isDark ? '#64748b' : '#94a3b8'
  const gridColor  = isDark ? '#334155' : '#f1f5f9'

  function load() {
    setLoading(true)
    api.get('/analytics/cohorts/live')
      .then(({ data: d }) => {
        if (d.cohorts?.length) {
          setCohorts(d.cohorts)
          setSource(d.source === 'live_supabase' ? 'live' : 'demo')
        } else {
          setCohorts([])
          setSource('empty')
        }
      })
      .catch(() => {
        setCohorts([])
        setSource('error')
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const totalStudents = cohorts.reduce((s, c) => s + c.total_students, 0)
  const totalHigh     = cohorts.reduce((s, c) => s + c.high_risk, 0)

  const stackedData = cohorts.map(c => ({
    name:          c.cohort_name,
    'High Risk':   c.high_risk,
    'Medium Risk': c.medium_risk,
    'Low Risk':    c.low_risk,
  }))

  return (
    <div className="space-y-5 animate-fade-in">

      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="font-display text-2xl text-slate-900 dark:text-white">Cohort Analytics</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Students grouped by grade — live from Supabase
          </p>
        </div>
        <button onClick={load} disabled={loading} className="btn-secondary gap-2 text-xs">
          <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin')} />
          {loading ? 'Loading…' : 'Refresh'}
          {source === 'live' && (
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          )}
        </button>
      </div>

      {/* Source banner */}
      {source === 'live' && (
        <div className="rounded-lg border border-emerald-100 dark:border-emerald-900/40 bg-emerald-50 dark:bg-emerald-900/10 px-4 py-2.5 text-xs text-emerald-700 dark:text-emerald-400">
          ✅ Live data from Supabase — {totalStudents} students across {cohorts.length} grade{cohorts.length !== 1 ? 's' : ''}
        </div>
      )}
      {source === 'error' && (
        <div className="rounded-lg border border-red-100 dark:border-red-900/40 bg-red-50 dark:bg-red-900/10 px-4 py-2.5 text-xs text-red-700 dark:text-red-400">
          ⚠️ Could not connect to backend. Check your server is running.
        </div>
      )}
      {source === 'empty' && (
        <div className="rounded-lg border border-amber-100 dark:border-amber-900/40 bg-amber-50 dark:bg-amber-900/10 px-4 py-2.5 text-xs text-amber-700 dark:text-amber-400">
          No students found in the database yet.
        </div>
      )}

      {/* KPI strip */}
      {cohorts.length > 0 && (
        <div className="grid grid-cols-4 gap-4">
          {[
            { label: 'Total Students',   value: totalStudents,                                        color: '' },
            { label: 'High Risk Total',  value: totalHigh,                                            color: 'text-red-600 dark:text-red-400' },
            { label: 'Overall Risk %',   value: `${totalStudents ? (totalHigh / totalStudents * 100).toFixed(1) : 0}%`, color: 'text-amber-600 dark:text-amber-400' },
            { label: 'Grades Tracked',   value: cohorts.length,                                       color: 'text-blue-600 dark:text-blue-400' },
          ].map(s => (
            <div key={s.label} className="card p-4">
              <p className={cn('text-2xl font-bold font-display', s.color || 'text-slate-800 dark:text-slate-200')}>{s.value}</p>
              <p className="text-xs text-slate-400 mt-1">{s.label}</p>
            </div>
          ))}
        </div>
      )}

      {/* Risk distribution chart */}
      {cohorts.length > 1 && (
        <div className="card p-5">
          <p className="section-title mb-1">Risk Distribution by Grade</p>
          <p className="text-xs text-slate-400 mb-3">Stacked High / Medium / Low per grade</p>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={stackedData} margin={{ left: -15 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: axisColor }} />
              <YAxis tick={{ fontSize: 10, fill: axisColor }} />
              <Tooltip contentStyle={{ borderRadius: 8, fontSize: 11 }} />
              <Bar dataKey="High Risk"   stackId="a" fill="#ef4444" />
              <Bar dataKey="Medium Risk" stackId="a" fill="#f59e0b" />
              <Bar dataKey="Low Risk"    stackId="a" fill="#22c55e" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Grade cohort cards — one per grade, expandable */}
      {loading ? (
        <div className="flex items-center justify-center py-20 gap-3 text-slate-400">
          <RefreshCw className="w-5 h-5 animate-spin" />
          <span className="text-sm">Loading cohorts from database…</span>
        </div>
      ) : cohorts.length > 0 ? (
        <div className="space-y-4">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-2">
            <Users className="w-3.5 h-3.5" />
            Grade-wise Breakdown — click any card to see students
          </p>
          {cohorts.map((c, i) => (
            <CohortCard key={c.cohort_name} cohort={c} defaultOpen={i === 0} />
          ))}
        </div>
      ) : source !== 'loading' ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Users className="w-12 h-12 text-slate-200 dark:text-slate-600 mb-3" />
          <p className="text-sm text-slate-500">No cohort data available</p>
          <p className="text-xs text-slate-400 mt-1">Add students with a grade field to see them grouped here</p>
        </div>
      ) : null}

    </div>
  )
}

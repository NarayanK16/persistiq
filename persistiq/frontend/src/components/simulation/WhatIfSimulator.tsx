// @ts-nocheck
import { useState, useCallback, useMemo } from 'react'
import { cn } from '../../lib/utils'
import { advancedApi } from '../../lib/api'
import { useStudentsStore } from '../../store'
import toast from 'react-hot-toast'

export default function WhatIfSimulator() {
  const { students, predictions } = useStudentsStore()

  // Merge students + predictions (same pattern as AIAdvisor)
  const enriched = useMemo(() => {
    return students.map(s => {
      const pred = predictions.find(p => p.student_id === s.id)
      if (pred) {
        return { ...s, risk_level: pred.risk_level, dropout_probability: pred.dropout_probability ?? 0 }
      }
      // Estimate risk if no prediction row
      const att  = s.attendance_rate       ?? 75
      const exam = s.exam_score            ?? 60
      const abs  = s.num_absences          ?? 10
      const asgn = s.assignment_completion ?? 70
      const hrs  = s.study_hours_per_week  ?? 10
      let score = 0
      if (att  < 50)  score += 40; else if (att  < 65) score += 25; else if (att  < 75) score += 10
      if (exam < 40)  score += 30; else if (exam < 55) score += 18; else if (exam < 65) score += 8
      if (abs  > 30)  score += 20; else if (abs  > 20) score += 10; else if (abs  > 12) score += 4
      if (asgn < 40)  score += 10; else if (asgn < 60) score += 5
      if (hrs  < 5)   score += 8;  else if (hrs  < 8)  score += 3
      const prob = Math.min(score, 95)
      const risk = prob >= 70 ? 'High' : prob >= 40 ? 'Medium' : 'Low'
      return { ...s, risk_level: risk, dropout_probability: prob }
    })
  }, [students, predictions])

  const [selectedId, setSelectedId] = useState(null)
  const [deltas, setDeltas] = useState({ attendance: 0, exam: 0, study: 0, absences: 0, assignment: 0 })
  const [result,  setResult]  = useState(null)

  const activeStudent = enriched.find(s => s.id === selectedId) ?? enriched[0] ?? null
  const base = activeStudent?.dropout_probability ?? 50

  const calcLocal = useCallback((d = deltas, s = activeStudent) => {
    if (!s) return
    const prob = s.dropout_probability ?? 50
    const sim = Math.max(2, Math.min(98,
      prob
      - d.attendance * 0.35
      - d.exam       * 0.30
      - d.study      * 0.20
      + d.absences   * 0.30
      - d.assignment * 0.20
    ))
    const delta = sim - prob
    const changes = []
    if (d.attendance !== 0) changes.push(`Attendance ${d.attendance > 0 ? '↑' : '↓'} ${Math.abs(d.attendance)}%`)
    if (d.exam       !== 0) changes.push(`Exam Score ${d.exam > 0 ? '↑' : '↓'} ${Math.abs(d.exam)}pts`)
    if (d.study      !== 0) changes.push(`Study hrs ${d.study > 0 ? '↑' : '↓'} ${Math.abs(d.study)}h/wk`)
    if (d.absences   !== 0) changes.push(`Absences ${d.absences > 0 ? '+' : ''}${d.absences}`)
    if (d.assignment !== 0) changes.push(`Assignments ${d.assignment > 0 ? '↑' : '↓'} ${Math.abs(d.assignment)}%`)

    setResult({
      original_probability:  prob,
      simulated_probability: sim,
      delta:                 +delta.toFixed(1),
      improvement:           delta < 0,
      original_risk:         s.risk_level ?? 'High',
      simulated_risk:        sim >= 70 ? 'High' : sim >= 40 ? 'Medium' : 'Low',
      key_changes:           changes,
      recommendation:
        delta < -15 ? 'Excellent — these changes significantly reduce dropout risk. Implement immediately.'
        : delta < 0 ? 'Moderate improvement expected. Monitor progress closely.'
        : delta < 5 ? 'Changes are insufficient. Consider a more comprehensive intervention.'
        : 'Warning — these changes increase dropout risk.',
    })
  }, [deltas, activeStudent])

  function updateDelta(k, val) {
    const next = { ...deltas, [k]: val }
    setDeltas(next)
    calcLocal(next, activeStudent)
  }

  function SliderField({ label, k, min, max, step = 5, unit = '' }) {
    const v = deltas[k]
    return (
      <div className="mb-5">
        <div className="flex justify-between items-center mb-1.5">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">{label}</label>
          <span className={cn('text-xs font-bold',
            v > 0 ? 'text-emerald-600 dark:text-emerald-400'
            : v < 0 ? 'text-red-600 dark:text-red-400'
            : 'text-slate-400'
          )}>
            {v > 0 ? '+' : ''}{v}{unit}
          </span>
        </div>
        <input
          type="range" min={min} max={max} step={step} value={v}
          onChange={e => updateDelta(k, +e.target.value)}
          className="w-full"
        />
        <div className="flex justify-between text-[10px] text-slate-400 mt-0.5">
          <span>{min}{unit}</span><span>0</span><span>+{max}{unit}</span>
        </div>
      </div>
    )
  }

  const riskColor = r => r === 'High' ? 'text-red-600 dark:text-red-400' : r === 'Medium' ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'
  const riskBg    = r => r === 'High' ? 'bg-red-50 dark:bg-red-900/10' : r === 'Medium' ? 'bg-amber-50 dark:bg-amber-900/10' : 'bg-emerald-50 dark:bg-emerald-900/10'

  return (
    <div className="space-y-5 animate-fade-in">
      <div>
        <h1 className="font-display text-2xl text-slate-900 dark:text-white">What-If Simulator</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Scenario simulation — adjust a student's metrics and see how dropout risk changes in real time
        </p>
      </div>

      {/* Student selector */}
      <div className="card p-4">
        <label className="label">Select Student</label>
        {enriched.length > 0 ? (
          <select
            className="input text-sm"
            value={activeStudent?.id ?? ''}
            onChange={e => {
              setSelectedId(e.target.value)
              setDeltas({ attendance: 0, exam: 0, study: 0, absences: 0, assignment: 0 })
              setResult(null)
            }}
          >
            {enriched.map(s => (
              <option key={s.id} value={s.id}>
                {s.name} — {s.risk_level} Risk ({s.dropout_probability?.toFixed(1)}%)
              </option>
            ))}
          </select>
        ) : (
          <p className="text-xs text-slate-400 mt-1">No students loaded. Go to Students page first.</p>
        )}

        {/* Current student metrics strip */}
        {activeStudent && (
          <div className="grid grid-cols-5 gap-2 mt-3">
            {[
              ['Attendance',  `${activeStudent.attendance_rate ?? '—'}%`],
              ['Exam Score',  `${activeStudent.exam_score ?? '—'}`],
              ['Absences',    `${activeStudent.num_absences ?? '—'}`],
              ['Assignments', `${activeStudent.assignment_completion ?? '—'}%`],
              ['Study hrs',   `${activeStudent.study_hours_per_week ?? '—'}h`],
            ].map(([l, v]) => (
              <div key={l} className="bg-slate-50 dark:bg-slate-700/30 rounded-lg p-2 text-center">
                <p className="text-xs font-bold text-slate-700 dark:text-slate-200">{v}</p>
                <p className="text-[10px] text-slate-400 mt-0.5">{l}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

        {/* Sliders */}
        <div className="card p-6">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-4">Adjust Metrics</p>
          <SliderField label="Change in Attendance %"            k="attendance" min={-30} max={40}  unit="%" />
          <SliderField label="Change in Exam Score"              k="exam"       min={-20} max={35}  />
          <SliderField label="Change in Study Hours/Week"        k="study"      min={-5}  max={15}  step={1} unit="h" />
          <SliderField label="Change in Absences"                k="absences"   min={-30} max={15}  step={1} />
          <SliderField label="Change in Assignment Completion %"  k="assignment" min={-25} max={40}  unit="%" />
          <button
            onClick={() => { setDeltas({ attendance: 0, exam: 0, study: 0, absences: 0, assignment: 0 }); setResult(null) }}
            className="btn-secondary text-xs w-full justify-center mt-2"
          >
            Reset All
          </button>
        </div>

        {/* Result */}
        <div className="card p-6">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-4">Simulation Result</p>
          {result ? (
            <div className="space-y-4 animate-fade-in">
              <div className="grid grid-cols-2 gap-3">
                <div className={cn('rounded-xl p-4 text-center', riskBg(result.original_risk))}>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Original</p>
                  <p className={cn('text-2xl font-bold font-mono', riskColor(result.original_risk))}>{result.original_probability.toFixed(1)}%</p>
                  <p className="text-xs text-slate-500 mt-0.5">{result.original_risk} Risk</p>
                </div>
                <div className={cn('rounded-xl p-4 text-center', riskBg(result.simulated_risk))}>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Simulated</p>
                  <p className={cn('text-2xl font-bold font-mono', riskColor(result.simulated_risk))}>{result.simulated_probability.toFixed(1)}%</p>
                  <p className="text-xs text-slate-500 mt-0.5">{result.simulated_risk} Risk</p>
                </div>
              </div>

              <div className={cn('rounded-lg p-3 text-center', result.improvement ? 'bg-emerald-50 dark:bg-emerald-900/10' : 'bg-red-50 dark:bg-red-900/10')}>
                <p className={cn('text-lg font-bold', result.improvement ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400')}>
                  {result.improvement ? '▼' : '▲'} {Math.abs(result.delta).toFixed(1)}% {result.improvement ? 'improvement' : 'increase'}
                </p>
              </div>

              {result.key_changes.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Changes Applied</p>
                  <div className="flex flex-wrap gap-1.5">
                    {result.key_changes.map(c => <span key={c} className="badge badge-low text-[10px]">{c}</span>)}
                  </div>
                </div>
              )}

              <div className={cn('rounded-lg p-3 text-xs leading-relaxed',
                result.improvement
                  ? 'bg-blue-50 dark:bg-blue-900/10 text-blue-700 dark:text-blue-300'
                  : 'bg-amber-50 dark:bg-amber-900/10 text-amber-700 dark:text-amber-300'
              )}>
                {result.recommendation}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-48 text-center">
              <p className="text-sm text-slate-400">Adjust sliders to see real-time simulation</p>
              <p className="text-xs text-slate-300 mt-1">Results update automatically as you drag</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

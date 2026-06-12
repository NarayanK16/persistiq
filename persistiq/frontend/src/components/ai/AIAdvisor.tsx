// @ts-nocheck
import { useState, useEffect, useMemo } from 'react'
import { Brain, Loader2, Zap, Clock } from 'lucide-react'
import { cn, getRiskBadgeClass } from '../../lib/utils'
import { aiApi, predictApi } from '../../lib/api'
import { useStudentsStore, useAuthStore } from '../../store'

// ────────────────────────────────────────────────────────────────────────────
// Shared: generate a fallback result when the AI API is offline
// ────────────────────────────────────────────────────────────────────────────
function buildFallback(s) {
  const prob   = s.dropout_probability ?? 0
  const risk   = s.risk_level          ?? 'Low'
  const isHigh = risk === 'High'
  const isMed  = risk === 'Medium'

  return {
    recommendation: {
      student_name:   s.name,
      risk_level:     risk,
      strategy_title: isHigh ? '🚨 Immediate Multi-Layered Intervention Required'
                    : isMed  ? '⚠️ Proactive Engagement Plan'
                             : '✅ Preventive Enrichment Strategy',
      strategy_body: isHigh
        ? `${s.name} is showing critical dropout risk indicators (${prob.toFixed(1)}% probability). Urgent coordinated action is needed across academic, social, and family dimensions. Attendance at ${s.attendance_rate}% and exam score ${s.exam_score}/100 are primary concerns.`
        : isMed
        ? `${s.name} is at moderate risk (${prob.toFixed(1)}% probability). Engagement of ${(s.engagement_score ?? 0).toFixed(0)}/100 indicates declining motivation. Early intervention now can prevent escalation to high risk.`
        : `${s.name} is performing well (${prob.toFixed(1)}% risk). Maintaining engagement and providing enrichment opportunities will sustain this positive trajectory.`,
      action_items: isHigh
        ? ['Schedule 1:1 mentorship session within 48 hours', 'Arrange Parent-Teacher conference this week', 'Connect with school counsellor for psychosocial support', 'Assign a dedicated peer study buddy', 'Create a customised reduced-load academic plan', 'Enable daily attendance tracking with SMS alerts']
        : isMed
        ? ['Initiate bi-weekly check-ins with homeroom teacher', 'Enrol in peer tutoring for weakest subjects', 'Send fortnightly progress report to parents', 'Encourage participation in one extracurricular activity', 'Review and adjust study schedule with academic advisor']
        : ['Continue standard monthly check-in meetings', 'Offer enrollment in advanced or elective courses', 'Provide leadership and mentoring opportunities', 'Celebrate achievements in class to reinforce motivation', 'Offer access to scholarship or enrichment programs'],
      priority:     isHigh ? 'immediate' : isMed ? 'short_term' : 'long_term',
      confidence:   isMed  ? 'Moderate' : 'High',
      generated_at: new Date().toISOString(),
    },
    primary_risk_drivers: isHigh
      ? [`Low attendance (${s.attendance_rate}%)`, `Below-pass exam score (${s.exam_score})`, `Poor engagement (${(s.engagement_score ?? 0).toFixed(0)}/100)`]
      : isMed
      ? [`Moderate engagement (${(s.engagement_score ?? 0).toFixed(0)}/100)`, `Inconsistent attendance`]
      : ['No critical risk factors'],
    escalation_required:         prob >= 70,
    estimated_recovery_timeline: isHigh ? '4–6 weeks with intensive support'
                               : isMed  ? '6–8 weeks with moderate support'
                                        : 'Ongoing maintenance',
  }
}

// ────────────────────────────────────────────────────────────────────────────
// AI Strategy result panel (shared between both roles)
// ────────────────────────────────────────────────────────────────────────────
function ResultPanel({ result }) {
  const rec = result?.recommendation
  const priorityColor = {
    immediate:  'text-red-600 dark:text-red-400',
    short_term: 'text-amber-600 dark:text-amber-400',
    long_term:  'text-emerald-600 dark:text-emerald-400',
  }

  if (!rec) return (
    <div className="card p-10 flex flex-col items-center justify-center text-center h-full min-h-[380px]">
      <Brain className="w-12 h-12 text-slate-200 dark:text-slate-600 mb-4" />
      <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
        Click &quot;Generate AI Strategy&quot; to get a personalised intervention plan
      </p>
      <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 max-w-xs">
        The AI advisor will analyse risk factors and produce a multi-step action plan
      </p>
    </div>
  )

  const isGemini = result?.ai_powered === true

  return (
    <div className="card p-6 animate-slide-up space-y-5">
      <div>
        <div className="flex items-center gap-2 mb-1 flex-wrap">
          <h2 className="font-display text-lg text-slate-900 dark:text-white">{rec.strategy_title}</h2>
          {isGemini ? (
            <span className="flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400">
              <Zap className="w-2.5 h-2.5" /> Gemini AI
            </span>
          ) : (
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400">
              Rule-based
            </span>
          )}
        </div>
        <div className="flex gap-2 flex-wrap">
          <span className={cn('text-xs font-semibold uppercase tracking-wide', priorityColor[rec.priority])}>
            {rec.priority?.replace('_', ' ')} priority
          </span>
          <span className="text-xs text-slate-400">·</span>
          <span className="text-xs text-slate-400">Confidence: {rec.confidence}</span>
          {result?.model && (
            <>
              <span className="text-xs text-slate-400">·</span>
              <span className="text-xs text-slate-400">{result.model}</span>
            </>
          )}
        </div>
      </div>

      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{rec.strategy_body}</p>

      <div>
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
          <Zap className="w-3.5 h-3.5 text-blue-500" />Action Plan
        </p>
        <div className="space-y-2">
          {rec.action_items.map((item, i) => (
            <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-700/30">
              <div className="w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center flex-shrink-0 mt-0.5">
                <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400">{i + 1}</span>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300">{item}</p>
            </div>
          ))}
        </div>
      </div>

      {result?.primary_risk_drivers && (
        <div className="grid grid-cols-2 gap-4">
          <div className="rounded-lg bg-red-50 dark:bg-red-900/10 p-3">
            <p className="text-[10px] font-semibold text-red-600 dark:text-red-400 uppercase tracking-wider mb-1.5">Risk Drivers</p>
            {result.primary_risk_drivers.map((d, i) => (
              <p key={i} className="text-xs text-red-700 dark:text-red-300 mb-0.5">• {d}</p>
            ))}
          </div>
          <div className="rounded-lg bg-slate-50 dark:bg-slate-700/30 p-3">
            <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5 flex items-center gap-1">
              <Clock className="w-3 h-3" />Recovery Timeline
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300">{result.estimated_recovery_timeline}</p>
            {result.escalation_required && (
              <p className="text-xs text-red-600 dark:text-red-400 mt-2 font-semibold">⚠️ Admin escalation required</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// ────────────────────────────────────────────────────────────────────────────
// STUDENT VIEW — shows only their own data
// studentContext = the student record from /students/me (raw DB fields)
// ────────────────────────────────────────────────────────────────────────────
function StudentAdvisorView({ studentContext }) {
  const [result,  setResult]  = useState(null)
  const [loading, setLoading] = useState(false)
  const [student, setStudent] = useState(null) // enriched with prediction

  // When studentContext arrives, run a prediction so we have risk data
  useEffect(() => {
    if (!studentContext) return
    predictApi.single(studentContext)
      .then(pred => {
        setStudent({
          ...studentContext,
          risk_level:          pred?.risk_level          ?? 'Low',
          dropout_probability: pred?.dropout_probability ?? 0,
          engagement_score:    pred?.engagement_score    ?? 0,
        })
      })
      .catch(() => {
        // Fallback: estimate risk from raw fields
        const att = studentContext.attendance_rate ?? 100
        const ex  = studentContext.exam_score      ?? 100
        const risk = att < 60 || ex < 50 ? 'High' : att < 75 || ex < 65 ? 'Medium' : 'Low'
        setStudent({
          ...studentContext,
          risk_level:          risk,
          dropout_probability: risk === 'High' ? 75 : risk === 'Medium' ? 45 : 12,
          engagement_score:    Math.round((att + ex) / 2),
        })
      })
  }, [studentContext])

  if (!studentContext) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <Brain className="w-12 h-12 text-slate-200 dark:text-slate-600 mb-4 animate-pulse" />
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Your data hasn't been entered by an admin yet. Please check back later.
        </p>
      </div>
    )
  }

  if (!student) {
    return (
      <div className="flex items-center justify-center py-20 gap-3 text-slate-400">
        <Loader2 className="w-5 h-5 animate-spin" />
        <span className="text-sm">Analysing your profile…</span>
      </div>
    )
  }

  async function generateStrategy() {
    setLoading(true)
    try {
      const data = await aiApi.analyze(student)
      setResult(data)
    } catch {
      setResult(buildFallback(student))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-5 animate-fade-in">
      <div>
        <h1 className="font-display text-2xl text-slate-900 dark:text-white">AI Advisor</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Personalised intervention strategies based on your academic profile
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        {/* My profile panel */}
        <div className="lg:col-span-2 space-y-4">
          <div className="card p-5">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">Your Profile</p>
              <span className={getRiskBadgeClass(student.risk_level)}>{student.risk_level} Risk</span>
            </div>
            <div className="space-y-2">
              {[
                ['Attendance Rate',        `${student.attendance_rate ?? '—'}%`],
                ['Exam Score',            `${student.exam_score ?? '—'}/100`],
                ['Engagement Score',      `${student.engagement_score.toFixed(1)}/100`],
                ['Assignment Completion', `${student.assignment_completion ?? '—'}%`],
                ['Dropout Probability',   `${student.dropout_probability.toFixed(1)}%`],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between items-center py-1.5 border-b border-slate-100 dark:border-slate-700/50 last:border-0">
                  <span className="text-xs text-slate-500 dark:text-slate-400">{label}</span>
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">{value}</span>
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={generateStrategy}
            disabled={loading}
            className="btn-primary w-full justify-center py-3"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Brain className="w-4 h-4" />}
            {loading ? 'Generating strategy…' : 'Generate My AI Strategy'}
          </button>
        </div>

        {/* Result panel */}
        <div className="lg:col-span-3">
          <ResultPanel result={result} />
        </div>
      </div>
    </div>
  )
}

// ────────────────────────────────────────────────────────────────────────────
// TEACHER / ADMIN VIEW — shows all students from the store
// ────────────────────────────────────────────────────────────────────────────
function AdminAdvisorView() {
  const { students, predictions } = useStudentsStore()
  const [selectedId, setSelectedId] = useState(null)
  const [result,     setResult]     = useState(null)
  const [loading,    setLoading]    = useState(false)

  // Merge students + predictions
  // For students with no prediction row, calculate risk from raw metrics
  const enriched = useMemo(() => {
    return students.map(s => {
      const pred = predictions.find(p => p.student_id === s.id)

      if (pred) {
        return {
          ...s,
          risk_level:          pred.risk_level,
          dropout_probability: pred.dropout_probability ?? 0,
          engagement_score:    pred.engagement_score    ?? 0,
        }
      }

      // No prediction row — derive risk from raw student fields
      const att  = s.attendance_rate       ?? 75
      const exam = s.exam_score            ?? 60
      const asgn = s.assignment_completion ?? 70
      const abs  = s.num_absences          ?? 10
      const hrs  = s.study_hours_per_week  ?? 10

      // Simple weighted score to estimate dropout probability
      let score = 0
      if (att  < 50)  score += 40
      else if (att  < 65)  score += 25
      else if (att  < 75)  score += 10

      if (exam < 40)  score += 30
      else if (exam < 55)  score += 18
      else if (exam < 65)  score += 8

      if (abs  > 30)  score += 20
      else if (abs  > 20)  score += 10
      else if (abs  > 12)  score += 4

      if (asgn < 40)  score += 10
      else if (asgn < 60)  score += 5

      if (hrs  < 5)   score += 8
      else if (hrs  < 8)   score += 3

      const prob = Math.min(score, 95)
      const risk = prob >= 70 ? 'High' : prob >= 40 ? 'Medium' : 'Low'

      // Engagement = weighted composite
      const engagement = Math.round(att * 0.35 + (s.participation_score ?? 60) * 0.25 + asgn * 0.20 + exam * 0.20)

      return {
        ...s,
        risk_level:          risk,
        dropout_probability: prob,
        engagement_score:    engagement,
        _estimated:          true,   // flag so we can show a note in UI
      }
    })
  }, [students, predictions])

  // Auto-select first student
  useEffect(() => {
    if (enriched.length > 0 && !selectedId) {
      setSelectedId(enriched[0].id)
    }
  }, [enriched, selectedId])

  if (enriched.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <Brain className="w-12 h-12 text-slate-200 dark:text-slate-600 mb-4 animate-pulse" />
        <p className="text-sm text-slate-500 dark:text-slate-400">Loading student data…</p>
      </div>
    )
  }

  const activeStudent = enriched.find(s => s.id === selectedId) ?? enriched[0]

  async function generateStrategy() {
    if (!activeStudent) return
    setLoading(true)
    try {
      // Send full student data so backend has all metrics for Gemini prompt
      const payload = {
        student_id:            activeStudent.id,
        name:                  activeStudent.name,
        risk_level:            activeStudent.risk_level,
        dropout_probability:   activeStudent.dropout_probability,
        engagement_score:      activeStudent.engagement_score,
        attendance_rate:       activeStudent.attendance_rate       ?? 75,
        exam_score:            activeStudent.exam_score            ?? 60,
        assignment_completion: activeStudent.assignment_completion ?? 70,
        top_risk_factors:      [],
      }
      const data = await aiApi.analyze(payload)
      setResult(data)
    } catch {
      setResult(buildFallback(activeStudent))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-5 animate-fade-in">
      <div>
        <h1 className="font-display text-2xl text-slate-900 dark:text-white">AI Advisor</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Feature 2 · Personalised intervention strategies powered by Gemini AI
          <span className="ml-2 text-blue-500 font-medium">— {enriched.length} students loaded</span>
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        {/* Student selector + metrics */}
        <div className="lg:col-span-2 space-y-4">
          <div className="card p-5">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3">
              Select Student
            </p>
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {enriched.map(s => (
                <button
                  key={s.id}
                  onClick={() => { setSelectedId(s.id); setResult(null) }}
                  className={cn(
                    'w-full text-left rounded-lg border p-3 transition-all',
                    activeStudent?.id === s.id
                      ? 'border-blue-400 bg-blue-50 dark:bg-blue-900/20 dark:border-blue-500'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/30'
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-800 dark:text-slate-200">{s.name}</span>
                    <span className={getRiskBadgeClass(s.risk_level)}>{s.risk_level}</span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Dropout: {s.dropout_probability.toFixed(1)}% · Engagement: {s.engagement_score.toFixed(0)}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {activeStudent && (
            <div className="card p-4">
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Metrics — {activeStudent.name}
                </p>
                {activeStudent._estimated && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 font-medium">
                    Estimated
                  </span>
                )}
              </div>
              {[
                ['Attendance',            `${activeStudent.attendance_rate}%`],
                ['Exam Score',            `${activeStudent.exam_score}/100`],
                ['Engagement',            `${activeStudent.engagement_score.toFixed(1)}/100`],
                ['Assignment Completion', `${activeStudent.assignment_completion}%`],
                ['Dropout Probability',   `${activeStudent.dropout_probability.toFixed(1)}%`],
                ['Risk Level',            activeStudent.risk_level],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between items-center py-1.5 border-b border-slate-100 dark:border-slate-700/50 last:border-0">
                  <span className="text-xs text-slate-500 dark:text-slate-400">{label}</span>
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">{value}</span>
                </div>
              ))}
            </div>
          )}

          <button
            onClick={generateStrategy}
            disabled={loading || !activeStudent}
            className="btn-primary w-full justify-center py-3"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Brain className="w-4 h-4" />}
            {loading ? 'Generating strategy…' : 'Generate AI Strategy'}
          </button>
        </div>

        {/* Result panel */}
        <div className="lg:col-span-3">
          <ResultPanel result={result} />
        </div>
      </div>
    </div>
  )
}

// ────────────────────────────────────────────────────────────────────────────
// MAIN EXPORT — routes to correct view based on role
// Props:
//   studentContext — passed from StudentDashboard when role === 'student'
// ────────────────────────────────────────────────────────────────────────────
export default function AIAdvisor({ studentContext = null }) {
  const user = useAuthStore(s => s.user)

  if (!user) return null

  // Students see only their own data
  if (user.role === 'student') {
    return <StudentAdvisorView studentContext={studentContext} />
  }

  // Teachers & Admins see all students
  return <AdminAdvisorView />
}

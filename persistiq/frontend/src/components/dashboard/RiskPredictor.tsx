import { useState, useEffect } from 'react'
import { Loader2, Brain, AlertTriangle, CheckCircle, Info, ChevronDown } from 'lucide-react'
import toast from 'react-hot-toast'
import { cn, getRiskBg, getRiskColor, getEngagementLabel } from '@/lib/utils'
import { predictApi } from '@/lib/api'
import type { Prediction } from '@/store'

interface FormData {
  name: string; age: number
  attendance_rate: number; exam_score: number
  assignment_completion: number; participation_score: number
  num_absences: number; failed_subjects: number
  socioeconomic_index: number; distance_from_school: number
  study_hours_per_week: number; model_preference: string
}

const DEFAULTS: FormData = {
  name: '', age: 16,
  attendance_rate: 75, exam_score: 65,
  assignment_completion: 70, participation_score: 65,
  num_absences: 15, failed_subjects: 0,
  socioeconomic_index: 55, distance_from_school: 8,
  study_hours_per_week: 12, model_preference: 'auto',
}

function FieldRow({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="label">{label}{hint && <span className="text-slate-400 font-normal ml-1 text-xs">{hint}</span>}</label>
      {children}
    </div>
  )
}

function NumInput({ value, onChange, min = 0, max = 100, step = 1 }: {
  value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number
}) {
  return (
    <input type="number" className="input" value={value} min={min} max={max} step={step}
      onChange={(e) => onChange(parseFloat(e.target.value) || 0)} />
  )
}

function ResultCard({ result }: { result: Prediction }) {
  const eng = getEngagementLabel(result.engagement_score)

  return (
    <div className={cn('rounded-xl border-2 p-5 animate-slide-up', getRiskBg(result.risk_level),
      result.risk_level === 'High' ? 'border-red-200 dark:border-red-800'
        : result.risk_level === 'Medium' ? 'border-amber-200 dark:border-amber-800'
          : 'border-emerald-200 dark:border-emerald-800',
    )}>
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
            Prediction Result
          </p>
          <h3 className="font-display text-2xl text-slate-900 dark:text-white">
            {result.risk_badge}
          </h3>
          {result.name && <p className="text-sm text-slate-500 mt-0.5">for {result.name}</p>}
        </div>
        <div className="text-right">
          <p className={cn('text-3xl font-bold font-mono', getRiskColor(result.risk_level))}>
            {result.dropout_probability.toFixed(1)}%
          </p>
          <p className="text-xs text-slate-400">dropout probability</p>
        </div>
      </div>

      {/* Metrics grid */}
      <div className="grid grid-cols-3 gap-3 mb-4">
        {[
          { label: 'Engagement', value: `${result.engagement_score.toFixed(1)}/100`, sub: eng.label, color: eng.color },
          { label: 'Model Used', value: result.model_used, sub: 'ML Engine', color: 'text-slate-600 dark:text-slate-300' },
          { label: 'Confidence', value: result.confidence, sub: 'Prediction', color: 'text-slate-600 dark:text-slate-300' },
        ].map((m) => (
          <div key={m.label} className="bg-white/60 dark:bg-slate-800/40 rounded-lg p-3 text-center">
            <p className={cn('text-sm font-semibold', m.color)}>{m.value}</p>
            <p className="text-xs text-slate-400">{m.label}</p>
          </div>
        ))}
      </div>

      {/* Interventions */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2 flex items-center gap-1.5">
          <CheckCircle className="w-3.5 h-3.5" /> Recommended Interventions
        </p>
        <ul className="space-y-1.5">
          {result.interventions.map((iv, i) => (
            <li key={i} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
              <span className={cn('mt-1 w-1.5 h-1.5 rounded-full flex-shrink-0',
                result.risk_level === 'High' ? 'bg-red-500' : result.risk_level === 'Medium' ? 'bg-amber-500' : 'bg-emerald-500',
              )} />
              {iv}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

export default function RiskPredictor({ initialData }: { initialData?: any }) {
  const [form, setForm] = useState<FormData>(DEFAULTS)
  const [result, setResult] = useState<Prediction | null>(null)
  const [loading, setLoading] = useState(false)

  // Pre-fill form with student's own data when provided (student portal)
  useEffect(() => {
    if (!initialData) return
    setForm(prev => ({
      ...prev,
      name: initialData.name ?? prev.name,
      age: initialData.age ?? prev.age,
      attendance_rate: initialData.attendance_rate ?? prev.attendance_rate,
      exam_score: initialData.exam_score ?? prev.exam_score,
      assignment_completion: initialData.assignment_completion ?? prev.assignment_completion,
      participation_score: initialData.participation_score ?? prev.participation_score,
      num_absences: initialData.num_absences ?? prev.num_absences,
      failed_subjects: initialData.failed_subjects ?? prev.failed_subjects,
      socioeconomic_index: initialData.socioeconomic_index ?? prev.socioeconomic_index,
      distance_from_school: initialData.distance_from_school ?? prev.distance_from_school,
      study_hours_per_week: initialData.study_hours_per_week ?? prev.study_hours_per_week,
    }))
  }, [initialData])

  const set = (k: keyof FormData) => (v: any) => setForm((p) => ({ ...p, [k]: v }))

  async function handlePredict(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      const payload = { ...form, name: form.name || undefined }
      const data = await predictApi.single(payload)
      setResult(data)
      toast.success(`Prediction complete: ${data.risk_badge}`)
    } catch (err: any) {
      // Fallback mock for demo
      const prob = Math.max(0, Math.min(100,
        100 - (form.attendance_rate * 0.35 + form.exam_score * 0.30 + form.assignment_completion * 0.20 + form.participation_score * 0.15)
      ))
      const level = prob >= 70 ? 'High' : prob >= 40 ? 'Medium' : 'Low'
      const mockResult: Prediction = {
        student_id: null, name: form.name || null,
        risk_level: level as any,
        risk_badge: level === 'High' ? '🔴 High Risk' : level === 'Medium' ? '🟡 Medium Risk' : '🟢 Low Risk',
        dropout_probability: parseFloat(prob.toFixed(2)),
        engagement_score: parseFloat((form.attendance_rate * 0.35 + form.participation_score * 0.25 + form.assignment_completion * 0.2 + form.exam_score * 0.2).toFixed(2)),
        model_used: 'Demo (Offline)',
        confidence: 'Moderate',
        interventions: level === 'High'
          ? ['Immediate mentorship', 'Parent-Teacher Meeting', 'Extra assignments', 'Counselor referral']
          : level === 'Medium'
            ? ['Weekly monitoring', 'Peer tutoring', 'Bi-weekly progress reports']
            : ['Standard tracking', 'Monthly check-in', 'Encourage extracurriculars'],
        timestamp: new Date().toISOString(),
      }
      setResult(mockResult)
      toast('Using demo mode (API offline)', { icon: '🔌' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 animate-fade-in">
      {/* Form */}
      <div className="lg:col-span-3 card p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-9 h-9 rounded-xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center">
            <Brain className="w-5 h-5 text-violet-600 dark:text-violet-400" />
          </div>
          <div>
            <h2 className="section-title">Risk Predictor</h2>
            <p className="text-xs text-slate-400">Enter student metrics for ML assessment</p>
          </div>
        </div>

        <form onSubmit={handlePredict} className="space-y-4">
          {/* Basic info */}
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <FieldRow label="Student Name" hint="(optional)">
                <input className="input" placeholder="e.g. Priya Sharma" value={form.name}
                  onChange={(e) => set('name')(e.target.value)} />
              </FieldRow>
            </div>
            <FieldRow label="Age">
              <NumInput value={form.age} onChange={set('age')} min={10} max={25} />
            </FieldRow>
            <FieldRow label="ML Model">
              <select className="input" value={form.model_preference}
                onChange={(e) => set('model_preference')(e.target.value)}>
                <option value="auto">Auto (Best)</option>
                <option value="gradient_boosting">Gradient Boosting</option>
                <option value="random_forest">Random Forest</option>
                <option value="logistic_regression">Logistic Regression</option>
              </select>
            </FieldRow>
          </div>

          <div className="pt-2 pb-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Academic Metrics</p>
            <div className="border-t border-slate-100 dark:border-slate-700 mt-2" />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <FieldRow label="Attendance Rate" hint="0–100%">
              <NumInput value={form.attendance_rate} onChange={set('attendance_rate')} />
            </FieldRow>
            <FieldRow label="Exam Score" hint="0–100">
              <NumInput value={form.exam_score} onChange={set('exam_score')} />
            </FieldRow>
            <FieldRow label="Assignment Completion" hint="0–100%">
              <NumInput value={form.assignment_completion} onChange={set('assignment_completion')} />
            </FieldRow>
            <FieldRow label="Participation Score" hint="0–100">
              <NumInput value={form.participation_score} onChange={set('participation_score')} />
            </FieldRow>
            <FieldRow label="Absences" hint="total this term">
              <NumInput value={form.num_absences} onChange={set('num_absences')} min={0} max={300} />
            </FieldRow>
            <FieldRow label="Failed Subjects">
              <NumInput value={form.failed_subjects} onChange={set('failed_subjects')} min={0} max={10} />
            </FieldRow>
          </div>

          <div className="pt-2 pb-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Contextual Factors</p>
            <div className="border-t border-slate-100 dark:border-slate-700 mt-2" />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <FieldRow label="Socioeconomic Index" hint="0–100">
              <NumInput value={form.socioeconomic_index} onChange={set('socioeconomic_index')} />
            </FieldRow>
            <FieldRow label="Distance (km)">
              <NumInput value={form.distance_from_school} onChange={set('distance_from_school')} min={0} max={200} step={0.5} />
            </FieldRow>
            <FieldRow label="Study Hours/Week">
              <NumInput value={form.study_hours_per_week} onChange={set('study_hours_per_week')} min={0} max={80} step={0.5} />
            </FieldRow>
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full justify-center py-3 mt-2">
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Brain className="w-4 h-4" />}
            {loading ? 'Running ML Pipeline…' : 'Predict Dropout Risk'}
          </button>
        </form>
      </div>

      {/* Result panel */}
      <div className="lg:col-span-2 space-y-4">
        {result ? (
          <ResultCard result={result} />
        ) : (
          <div className="card p-8 flex flex-col items-center justify-center text-center h-full min-h-[300px]">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-700 flex items-center justify-center mb-4">
              <Brain className="w-7 h-7 text-slate-300 dark:text-slate-500" />
            </div>
            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">No prediction yet</p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 max-w-xs">
              Fill in the student metrics on the left and click <strong>Predict Dropout Risk</strong>.
            </p>
          </div>
        )}

        {/* Info card */}
        <div className="rounded-xl border border-blue-100 dark:border-blue-900/40 bg-blue-50 dark:bg-blue-900/10 p-4">
          <div className="flex items-start gap-2">
            <Info className="w-4 h-4 text-blue-500 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-xs font-semibold text-blue-700 dark:text-blue-300 mb-1">Engagement Score Formula</p>
              <p className="text-xs text-blue-600/80 dark:text-blue-400/80 leading-relaxed">
                Attendance (35%) + Participation (25%) + Assignments (20%) + Exam (20%)
              </p>
              <div className="mt-2 flex gap-2 flex-wrap">
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400">🔴 &gt;70% = High</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400">🟡 40–70% = Medium</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400">🟢 &lt;40% = Low</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

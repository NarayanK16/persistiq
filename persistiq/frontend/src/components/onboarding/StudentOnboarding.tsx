// @ts-nocheck
// frontend/src/components/onboarding/StudentOnboarding.tsx  — NEW FILE
//
// Shown to students who have no row in public.students yet.
// On submit → POST /students/onboard → creates DB row (is_verified=false)

import { useState } from 'react'
import {
  GraduationCap, Loader2, ChevronRight, ChevronLeft,
  User, BookOpen, Home, CheckCircle,
} from 'lucide-react'
import { cn } from '../../lib/utils'
import { api } from '../../lib/api'
import { useAuthStore } from '../../store'
import toast from 'react-hot-toast'

// ── Form state type ────────────────────────────────────────────────────────────
const INITIAL = {
  name:                  '',
  age:                   16,
  grade:                 '',
  gender:                '',
  attendance_rate:       75,
  exam_score:            60,
  assignment_completion: 70,
  participation_score:   60,
  num_absences:          0,
  failed_subjects:       0,
  study_hours_per_week:  10,
  socioeconomic_index:   50,
  distance_from_school:  5,
}

// ── Step config ────────────────────────────────────────────────────────────────
const STEPS = [
  { id: 'personal',  label: 'Personal Info',   icon: User      },
  { id: 'academic',  label: 'Academic Details', icon: BookOpen  },
  { id: 'context',   label: 'Context',          icon: Home      },
  { id: 'review',    label: 'Review',           icon: CheckCircle },
]

// ── Field row helper ───────────────────────────────────────────────────────────
function Field({ label, hint, children }) {
  return (
    <div>
      <label className="label">
        {label}
        {hint && <span className="text-slate-400 font-normal ml-1 text-xs">{hint}</span>}
      </label>
      {children}
    </div>
  )
}

function NumInput({ value, onChange, min = 0, max = 100, step = 1 }) {
  return (
    <input
      type="number" min={min} max={max} step={step}
      value={value}
      onChange={e => onChange(parseFloat(e.target.value) || 0)}
      className="input"
    />
  )
}

// ── Main component ─────────────────────────────────────────────────────────────
export default function StudentOnboarding({ onComplete }) {
  const user            = useAuthStore(s => s.user)
  const [step,  setStep]  = useState(0)
  const [form,  setForm]  = useState({ ...INITIAL, name: user?.full_name || '' })
  const [saving, setSaving] = useState(false)
  const [done,  setDone]  = useState(false)

  const set = (k) => (v) => setForm(p => ({ ...p, [k]: v }))
  const setRaw = (k) => (e) => setForm(p => ({ ...p, [k]: e.target.value }))

  // Step content
  const stepContent = [

    // ── Step 0: Personal ─────────────────────────────────────────────────────
    <div key="personal" className="space-y-4">
      <Field label="Full Name">
        <input className="input" value={form.name} onChange={setRaw('name')}
          placeholder="e.g. Priya Sharma" required />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Age">
          <NumInput value={form.age} onChange={set('age')} min={10} max={25} />
        </Field>
        <Field label="Grade / Class">
          <input className="input" value={form.grade} onChange={setRaw('grade')}
            placeholder="e.g. 10th" />
        </Field>
      </div>
      <Field label="Gender">
        <select className="input" value={form.gender} onChange={setRaw('gender')}>
          <option value="">Prefer not to say</option>
          <option value="Male">Male</option>
          <option value="Female">Female</option>
          <option value="Non-binary">Non-binary</option>
          <option value="Prefer not to say">Prefer not to say</option>
        </select>
      </Field>
    </div>,

    // ── Step 1: Academic ─────────────────────────────────────────────────────
    <div key="academic" className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <Field label="Attendance Rate" hint="(0–100%)">
          <NumInput value={form.attendance_rate} onChange={set('attendance_rate')} step={0.1} />
        </Field>
        <Field label="Exam Score" hint="(0–100)">
          <NumInput value={form.exam_score} onChange={set('exam_score')} step={0.1} />
        </Field>
        <Field label="Assignment Completion" hint="(0–100%)">
          <NumInput value={form.assignment_completion} onChange={set('assignment_completion')} step={0.1} />
        </Field>
        <Field label="Participation Score" hint="(0–100)">
          <NumInput value={form.participation_score} onChange={set('participation_score')} step={0.1} />
        </Field>
        <Field label="Total Absences" hint="this term">
          <NumInput value={form.num_absences} onChange={set('num_absences')} min={0} max={300} />
        </Field>
        <Field label="Failed Subjects">
          <NumInput value={form.failed_subjects} onChange={set('failed_subjects')} min={0} max={20} />
        </Field>
        <Field label="Study Hours/Week" hint="(0–80)">
          <NumInput value={form.study_hours_per_week} onChange={set('study_hours_per_week')} min={0} max={80} step={0.5} />
        </Field>
      </div>
    </div>,

    // ── Step 2: Context ──────────────────────────────────────────────────────
    <div key="context" className="space-y-4">
      <div className="rounded-lg border border-blue-100 dark:border-blue-900/40 bg-blue-50 dark:bg-blue-900/10 px-4 py-3 text-xs text-blue-700 dark:text-blue-300 leading-relaxed mb-2">
        This information helps us understand your background and improve the accuracy of dropout risk predictions. It is kept private and only visible to your teacher and admin.
      </div>
      <Field label="Socioeconomic Index" hint="(0 = very low, 100 = very high)">
        <div className="space-y-1">
          <input type="range" min={0} max={100} step={1} value={form.socioeconomic_index}
            onChange={e => set('socioeconomic_index')(+e.target.value)}
            className="w-full" />
          <div className="flex justify-between text-[10px] text-slate-400">
            <span>0 — Very low</span>
            <span className="font-semibold text-slate-700 dark:text-slate-200">{form.socioeconomic_index}</span>
            <span>100 — Very high</span>
          </div>
        </div>
      </Field>
      <Field label="Distance from School" hint="in km">
        <NumInput value={form.distance_from_school} onChange={set('distance_from_school')} min={0} max={200} step={0.5} />
      </Field>
    </div>,

    // ── Step 3: Review ───────────────────────────────────────────────────────
    <div key="review" className="space-y-3">
      <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
        Please review your details. Your teacher/admin can also edit these after submission.
      </p>
      <div className="divide-y divide-slate-100 dark:divide-slate-700">
        {[
          ['Name',               form.name],
          ['Age',                form.age],
          ['Grade',              form.grade  || '—'],
          ['Gender',             form.gender || '—'],
          ['Attendance Rate',    `${form.attendance_rate}%`],
          ['Exam Score',         `${form.exam_score}/100`],
          ['Assignment Completion', `${form.assignment_completion}%`],
          ['Participation Score', `${form.participation_score}/100`],
          ['Absences',           form.num_absences],
          ['Failed Subjects',    form.failed_subjects],
          ['Study Hours/Week',   `${form.study_hours_per_week} hrs`],
          ['Socioeconomic Index',form.socioeconomic_index],
          ['Distance from School', `${form.distance_from_school} km`],
        ].map(([label, value]) => (
          <div key={label} className="flex justify-between py-2 text-sm">
            <span className="text-slate-500 dark:text-slate-400">{label}</span>
            <span className="font-medium text-slate-800 dark:text-slate-200">{value}</span>
          </div>
        ))}
      </div>
    </div>,
  ]

  // Step validation
  function canProceed() {
    if (step === 0) return form.name.trim().length >= 2 && form.age >= 5
    return true
  }

  async function handleSubmit() {
    setSaving(true)
    try {
      await api.post('/students/onboard', form)
      setDone(true)
      toast.success('Profile submitted! Your teacher will review and verify it shortly.', { duration: 6000 })
      onComplete?.()
    } catch (err) {
      const msg = err?.response?.data?.detail || 'Submission failed. Please try again.'
      // If already onboarded, treat as success
      if (msg.includes('already verified') || err?.response?.status === 409) {
        setDone(true)
        onComplete?.()
      } else {
        toast.error(msg)
      }
    } finally {
      setSaving(false)
    }
  }

  // ── Done state ─────────────────────────────────────────────────────────────
  if (done) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center animate-fade-in">
        <div className="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-emerald-900/20 flex items-center justify-center mb-5">
          <CheckCircle className="w-8 h-8 text-emerald-500" />
        </div>
        <h2 className="font-display text-2xl text-slate-900 dark:text-white mb-2">Profile Submitted!</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm leading-relaxed">
          Your profile has been sent for review. Once a teacher or admin verifies your details, you'll get full access to your dashboard.
        </p>
        <div className="mt-6 rounded-xl border border-amber-100 dark:border-amber-900/40 bg-amber-50 dark:bg-amber-900/10 px-5 py-3 text-xs text-amber-700 dark:text-amber-400 text-center">
          ⏳ Verification is usually done within 24 hours. Check back soon.
        </div>
      </div>
    )
  }

  // ── Render form ────────────────────────────────────────────────────────────
  return (
    <div className="max-w-lg mx-auto animate-fade-in">

      {/* Header */}
      <div className="text-center mb-6">
        <div className="w-12 h-12 rounded-2xl bg-blue-600 flex items-center justify-center mx-auto mb-3">
          <GraduationCap className="w-6 h-6 text-white" />
        </div>
        <h2 className="font-display text-2xl text-slate-900 dark:text-white">Complete Your Profile</h2>
        <p className="text-sm text-slate-400 mt-1">This takes about 2 minutes. Your teacher will review and verify it.</p>
      </div>

      {/* Step indicator */}
      <div className="flex items-center gap-1 mb-8">
        {STEPS.map((s, i) => {
          const Icon = s.icon
          const done = i < step
          const active = i === step
          return (
            <div key={s.id} className="flex items-center flex-1">
              <div className={cn(
                'flex items-center gap-1.5 text-xs font-medium transition-all',
                active ? 'text-blue-600 dark:text-blue-400' : done ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400',
              )}>
                <div className={cn(
                  'w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0',
                  active ? 'bg-blue-600 text-white'
                  : done  ? 'bg-emerald-500 text-white'
                  : 'bg-slate-200 dark:bg-slate-700 text-slate-400',
                )}>
                  {done ? <CheckCircle className="w-3.5 h-3.5" /> : <Icon className="w-3 h-3" />}
                </div>
                <span className="hidden sm:block whitespace-nowrap">{s.label}</span>
              </div>
              {i < STEPS.length - 1 && (
                <div className={cn(
                  'flex-1 h-0.5 mx-2',
                  i < step ? 'bg-emerald-400' : 'bg-slate-200 dark:bg-slate-700'
                )} />
              )}
            </div>
          )
        })}
      </div>

      {/* Step content */}
      <div className="card p-6 mb-5 min-h-[280px]">
        <p className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-4">
          {STEPS[step].label}
        </p>
        {stepContent[step]}
      </div>

      {/* Navigation */}
      <div className="flex justify-between items-center">
        <button
          onClick={() => setStep(s => s - 1)}
          disabled={step === 0}
          className="btn-secondary gap-1.5 text-sm disabled:opacity-40"
        >
          <ChevronLeft className="w-4 h-4" /> Back
        </button>
        <span className="text-xs text-slate-400">Step {step + 1} of {STEPS.length}</span>
        {step < STEPS.length - 1 ? (
          <button
            onClick={() => setStep(s => s + 1)}
            disabled={!canProceed()}
            className="btn-primary gap-1.5 text-sm disabled:opacity-40"
          >
            Next <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            onClick={handleSubmit}
            disabled={saving}
            className="btn-primary gap-1.5 text-sm"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
            {saving ? 'Submitting…' : 'Submit Profile'}
          </button>
        )}
      </div>
    </div>
  )
}

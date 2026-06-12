// @ts-nocheck
import { useState, useEffect, useCallback } from 'react'
import {
  CheckSquare, UserCheck, Loader2, ChevronRight, Check,
  AlertCircle, RefreshCw, X
} from 'lucide-react'
import { api } from '../../lib/api'
import { cn } from '../../lib/utils'
import toast from 'react-hot-toast'

// ── Actual columns that exist in the `students` table ─────────────────────────
// id, name, age, grade, gender, attendance_rate, exam_score,
// assignment_completion, participation_score, num_absences,
// failed_subjects, study_hours_per_week, socioeconomic_index,
// distance_from_school, teacher_id, created_at, updated_at, is_verified,
// user_id, email

const DEFAULTS = {
  age:                   18,
  gender:                'Male',
  grade:                 '10th',
  attendance_rate:       75,
  exam_score:            65,
  assignment_completion: 70,
  participation_score:   60,
  num_absences:          5,
  study_hours_per_week:  10,
  failed_subjects:       0,
  socioeconomic_index:   50,
  distance_from_school:  5,
}

const FIELDS = [
  // Identity
  { key: 'age',                   label: 'Age',                       type: 'number', min: 10,  max: 30,  step: 1   },
  { key: 'gender',                label: 'Gender',                    type: 'select', opts: ['Male', 'Female', 'Other'] },
  { key: 'grade',                 label: 'Grade / Year',              type: 'text' },

  // Academics
  { key: 'attendance_rate',       label: 'Attendance Rate (%)',       type: 'number', min: 0,   max: 100, step: 0.5 },
  { key: 'exam_score',            label: 'Exam Score (%)',            type: 'number', min: 0,   max: 100, step: 0.5 },
  { key: 'assignment_completion', label: 'Assignment Completion (%)', type: 'number', min: 0,   max: 100, step: 0.5 },
  { key: 'participation_score',   label: 'Participation Score (%)',   type: 'number', min: 0,   max: 100, step: 0.5 },
  { key: 'num_absences',          label: 'Number of Absences',        type: 'number', min: 0,   max: 365, step: 1   },
  { key: 'study_hours_per_week',  label: 'Study Hours / Week',        type: 'number', min: 0,   max: 80,  step: 0.5 },
  { key: 'failed_subjects',       label: 'Failed Subjects',           type: 'number', min: 0,   max: 20,  step: 1   },

  // Socioeconomic
  { key: 'socioeconomic_index',   label: 'Socioeconomic Index (0–100)', type: 'number', min: 0, max: 100, step: 1   },
  { key: 'distance_from_school',  label: 'Distance from School (km)', type: 'number', min: 0,   max: 200, step: 0.5 },
]

// ── Input component ────────────────────────────────────────────────────────────
function FieldInput({ field, value, onChange }) {
  if (field.type === 'select') {
    return (
      <select className="input text-sm" value={value} onChange={e => onChange(field.key, e.target.value)}>
        {field.opts.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
    )
  }

  if (field.type === 'text') {
    return (
      <input
        className="input text-sm"
        type="text"
        value={value}
        onChange={e => onChange(field.key, e.target.value)}
        required
      />
    )
  }

  return (
    <input
      className="input text-sm"
      type="number"
      min={field.min}
      max={field.max}
      step={field.step}
      value={value}
      onChange={e => onChange(field.key, parseFloat(e.target.value) || 0)}
      required
    />
  )
}

// ── Stat pill ──────────────────────────────────────────────────────────────────
function StatBar({ label, value, max = 100, color = 'blue' }) {
  const pct = Math.min(100, (value / max) * 100)
  const colors = {
    blue:   'bg-blue-500',
    green:  'bg-emerald-500',
    amber:  'bg-amber-500',
    red:    'bg-red-500',
  }
  return (
    <div>
      <div className="flex justify-between mb-1">
        <span className="text-[10px] text-slate-500">{label}</span>
        <span className="text-[10px] font-semibold text-slate-700 dark:text-slate-300">{value}</span>
      </div>
      <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-700">
        <div className={cn('h-full rounded-full transition-all', colors[color])} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

// ── Main component ─────────────────────────────────────────────────────────────
export default function DataValidator() {
  const [pending,    setPending]    = useState([])
  const [loading,    setLoading]    = useState(true)
  const [selected,   setSelected]   = useState(null)
  const [form,       setForm]       = useState({ ...DEFAULTS })
  const [submitting, setSubmitting] = useState(false)

  const fetchPending = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/auth/pending-students')
      setPending(data.pending || [])
    } catch {
      toast.error('Could not load pending students')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchPending() }, [fetchPending])

  function openForm(profile) {
    setSelected(profile)
    // Only set form data for students, teachers don't need it
    if (profile.role === 'student') {
      setForm({ ...DEFAULTS, name: profile.full_name || '' })
    }
  }

  function closeForm() {
    setSelected(null)
    setForm({ ...DEFAULTS })
  }

  function handleChange(key, val) {
    setForm(prev => ({ ...prev, [key]: val }))
  }

  // Live risk colour preview
  function riskColor(score) {
    if (score < 50) return 'text-red-500'
    if (score < 70) return 'text-amber-500'
    return 'text-emerald-500'
  }
  const predictedRisk =
    form.attendance_rate < 60 || form.exam_score < 50 || form.failed_subjects > 1
      ? 'High Risk'
      : form.attendance_rate < 75 || form.exam_score < 65
      ? 'Medium Risk'
      : 'Low Risk'
  const riskBadgeClass =
    predictedRisk === 'High Risk'   ? 'badge-high'   :
    predictedRisk === 'Medium Risk' ? 'badge-medium' : 'badge-low'

  async function handleSubmit(e) {
    e.preventDefault()
    if (!selected) return

    setSubmitting(true)
    try {
      let data
      
      if (selected.role === 'teacher') {
        // Just approve the teacher
        const response = await api.post('/auth/approve-teacher', {
          profile_id: selected.id,
        })
        data = response.data
      } else {
        // Enroll the student with full data
        const response = await api.post('/auth/enroll-student', {
          profile_id:            selected.id,
          name:                  (form.name || selected.full_name).trim(),
          age:                   Math.round(Number(form.age)),          // int
          gender:                form.gender,
          grade:                 String(form.grade).trim(),
          attendance_rate:       Number(form.attendance_rate),
          exam_score:            Number(form.exam_score),
          assignment_completion: Number(form.assignment_completion),
          participation_score:   Number(form.participation_score),
          num_absences:          Math.round(Number(form.num_absences)), // int
          study_hours_per_week:  Number(form.study_hours_per_week),
          failed_subjects:       Math.round(Number(form.failed_subjects)), // int
          socioeconomic_index:   Number(form.socioeconomic_index),
          distance_from_school:  Number(form.distance_from_school),
        })
        data = response.data
        
        // Refresh the Students table in the background
        if (typeof window.__refreshStudents === 'function') {
          window.__refreshStudents()
        }
      }
      
      toast.success(`✅ ${data.message}`, { duration: 5000 })
      setPending(prev => prev.filter(p => p.id !== selected.id))
      closeForm()
    } catch (err) {
      const detail = err?.response?.data?.detail || err?.message || 'Operation failed.'
      toast.error(detail)
    } finally {
      setSubmitting(false)
    }
  }

  // ── Pending list ─────────────────────────────────────────────────────────────
  if (!selected) {
    return (
      <div className="space-y-5 animate-fade-in">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-2xl text-slate-900 dark:text-white flex items-center gap-2">
              <CheckSquare className="w-6 h-6 text-blue-600" /> Data Validator
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              New signups waiting for validation — fill student details or approve teachers
            </p>
          </div>
          <button onClick={fetchPending} disabled={loading} className="btn-secondary gap-1.5 text-xs">
            <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin')} /> Refresh
          </button>
        </div>

        <div className="card p-5">
          {loading ? (
            <div className="flex items-center justify-center py-16 gap-3 text-slate-400">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className="text-sm">Loading pending students…</span>
            </div>
          ) : pending.length === 0 ? (
            <div className="py-16 text-center">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-900/20 flex items-center justify-center mx-auto mb-4">
                <Check className="w-7 h-7 text-emerald-500" />
              </div>
              <p className="font-semibold text-slate-700 dark:text-slate-300">All caught up!</p>
              <p className="text-sm text-slate-400 mt-1 max-w-sm mx-auto">
                No pending signups. Students and teachers will appear here after registration.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  {pending.length} user{pending.length !== 1 ? 's' : ''} awaiting validation
                </p>
              </div>
              <div className="space-y-2">
                {pending.map(profile => (
                  <div
                    key={profile.id}
                    onClick={() => openForm(profile)}
                    className="flex items-center justify-between p-4 rounded-xl border border-slate-100 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-600 hover:bg-blue-50/50 dark:hover:bg-blue-900/10 transition-all cursor-pointer group"
                  >
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        "w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-sm flex-shrink-0",
                        profile.role === 'teacher' 
                          ? "bg-gradient-to-br from-purple-500 to-pink-600"
                          : "bg-gradient-to-br from-blue-500 to-indigo-600"
                      )}>
                        {(profile.full_name || profile.email || '?')[0].toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                          {profile.full_name || 'Unnamed'}
                          {profile.role === 'teacher' && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 font-medium">
                              TEACHER
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-slate-400">{profile.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={cn(
                        'badge text-[10px]',
                        profile.role === 'teacher' ? 'badge-medium' : (profile.is_approved ? 'badge-low' : 'badge-medium')
                      )}>
                        {profile.role === 'teacher' 
                          ? 'Needs Approval' 
                          : (profile.is_approved ? 'Approved · Needs Data' : 'New Signup')
                        }
                      </span>
                      <div className="flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                        {profile.role === 'teacher' ? 'Approve' : 'Fill Data'} <ChevronRight className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    )
  }

  // ── Data entry form ──────────────────────────────────────────────────────────
  // Show simple approval for teachers, full form for students
  if (selected?.role === 'teacher') {
    return (
      <div className="space-y-4 animate-fade-in">
        {/* Header bar */}
        <div className="card p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-pink-600 flex items-center justify-center text-white font-bold">
              {(selected.full_name || 'T')[0].toUpperCase()}
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Teacher Approval: <span className="text-purple-600">{selected.full_name}</span>
              </p>
              <p className="text-xs text-slate-400">{selected.email}</p>
            </div>
          </div>
          <button onClick={closeForm} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700">
            <X className="w-4 h-4 text-slate-400" />
          </button>
        </div>

        <div className="card p-8 space-y-6">
          <div className="text-center">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-purple-500 to-pink-600 flex items-center justify-center mx-auto mb-4">
              <UserCheck className="w-8 h-8 text-white" />
            </div>
            <h2 className="text-xl font-semibold text-slate-800 dark:text-slate-200">
              Approve Teacher Account
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 max-w-md mx-auto">
              This will grant <strong>{selected.full_name}</strong> full teacher access including student management, 
              bulk upload, analytics, and interventions.
            </p>
          </div>

          <div className="bg-purple-50 dark:bg-purple-900/20 rounded-xl p-4 border border-purple-200 dark:border-purple-800">
            <p className="text-xs text-purple-700 dark:text-purple-400 font-medium mb-2">Teacher Permissions:</p>
            <ul className="text-xs text-purple-600 dark:text-purple-300 space-y-1 list-disc list-inside">
              <li>View all students and their predictions</li>
              <li>Create and update student records</li>
              <li>Bulk upload student data</li>
              <li>Access cohort analysis and reports</li>
              <li>Create interventions and track outcomes</li>
            </ul>
          </div>

          <div className="flex gap-3">
            <button onClick={closeForm} className="btn-secondary flex-1 justify-center">
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="btn-primary flex-1 justify-center gap-2"
            >
              {submitting
                ? <><Loader2 className="w-4 h-4 animate-spin" /> Approving…</>
                : <><UserCheck className="w-4 h-4" /> Approve Teacher</>}
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Header bar */}
      <div className="card p-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold">
            {(selected.full_name || 'S')[0].toUpperCase()}
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Filling data for: <span className="text-blue-600">{selected.full_name}</span>
            </p>
            <p className="text-xs text-slate-400">{selected.email}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className={cn('badge text-[11px]', riskBadgeClass)}>{predictedRisk} (preview)</span>
          <button onClick={closeForm} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700">
            <X className="w-4 h-4 text-slate-400" />
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-3 gap-4">

          {/* Col 1 — Identity */}
          <div className="card p-4 space-y-3">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">Identity</p>
            <div>
              <label className="label">Full Name</label>
              <input
                className="input text-sm"
                value={form.name || selected.full_name}
                onChange={e => handleChange('name', e.target.value)}
                required
              />
            </div>
            {FIELDS.filter(f => ['age','gender','grade'].includes(f.key)).map(f => (
              <div key={f.key}>
                <label className="label">{f.label}</label>
                <FieldInput field={f} value={form[f.key]} onChange={handleChange} />
              </div>
            ))}
          </div>

          {/* Col 2 — Academics */}
          <div className="card p-4 space-y-3">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">Academic Performance</p>
            {FIELDS.filter(f => ['attendance_rate','exam_score','assignment_completion','participation_score','num_absences','study_hours_per_week','failed_subjects'].includes(f.key)).map(f => (
              <div key={f.key}>
                <label className="label">{f.label}</label>
                <FieldInput field={f} value={form[f.key]} onChange={handleChange} />
              </div>
            ))}
          </div>

          {/* Col 3 — Socioeconomic + preview + submit */}
          <div className="space-y-4">
            <div className="card p-4 space-y-3">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">Background</p>
              {FIELDS.filter(f => ['socioeconomic_index','distance_from_school'].includes(f.key)).map(f => (
                <div key={f.key}>
                  <label className="label">{f.label}</label>
                  <FieldInput field={f} value={form[f.key]} onChange={handleChange} />
                </div>
              ))}
            </div>

            {/* Live preview bars */}
            <div className="card p-4 space-y-2">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-3">Live Preview</p>
              <StatBar label="Attendance" value={form.attendance_rate} color={form.attendance_rate < 60 ? 'red' : form.attendance_rate < 75 ? 'amber' : 'green'} />
              <StatBar label="Exam Score" value={form.exam_score} color={form.exam_score < 50 ? 'red' : form.exam_score < 65 ? 'amber' : 'green'} />
              <StatBar label="Assignments" value={form.assignment_completion} color={form.assignment_completion < 60 ? 'red' : 'blue'} />
              <StatBar label="Participation" value={form.participation_score} color="blue" />
            </div>

            {/* Warning */}
            <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20 px-4 py-3 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-amber-700 dark:text-amber-400">
                Clicking <strong>Enroll Student</strong> will:
                <br />✅ Approve their account (they can now log in)
                <br />✅ Save their data to the students table
                <br />✅ Remove them from this list
              </p>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full justify-center py-3 gap-2"
            >
              {submitting
                ? <><Loader2 className="w-4 h-4 animate-spin" /> Enrolling…</>
                : <><UserCheck className="w-4 h-4" /> Enroll Student</>}
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}

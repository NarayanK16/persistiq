// @ts-nocheck
// frontend/src/components/admin/PendingVerifications.tsx  — NEW FILE
//
// Add this to DashboardPage.tsx tabContent:
//   import PendingVerifications from '../components/admin/PendingVerifications'
//   verifications: <PendingVerifications />
//
// Add to Sidebar NAV_GROUPS Management section:
//   { id:'verifications', label:'Verifications', icon:UserCheck, roles:['teacher','admin'] }

import { useState, useEffect } from 'react'
import {
  RefreshCw, CheckCircle, XCircle, Pencil,
  Check, X, Loader2, UserCheck, Clock, Eye,
} from 'lucide-react'
import { cn } from '../../lib/utils'
import { api } from '../../lib/api'
import toast from 'react-hot-toast'

// ── Field definitions (everything that can be edited) ─────────────────────────
const EDITABLE_FIELDS = [
  { key:'name',                  label:'Name',                 type:'text',   min:null, max:null },
  { key:'age',                   label:'Age',                  type:'number', min:5,    max:25   },
  { key:'grade',                 label:'Grade',                type:'text',   min:null, max:null },
  { key:'gender',                label:'Gender',               type:'select', options:['Male','Female','Non-binary','Prefer not to say'] },
  { key:'attendance_rate',       label:'Attendance %',         type:'number', min:0,    max:100  },
  { key:'exam_score',            label:'Exam Score',           type:'number', min:0,    max:100  },
  { key:'assignment_completion', label:'Assignment Completion %', type:'number', min:0, max:100  },
  { key:'participation_score',   label:'Participation Score',  type:'number', min:0,    max:100  },
  { key:'num_absences',          label:'Absences',             type:'number', min:0,    max:300  },
  { key:'failed_subjects',       label:'Failed Subjects',      type:'number', min:0,    max:20   },
  { key:'study_hours_per_week',  label:'Study hrs/week',       type:'number', min:0,    max:80   },
  { key:'socioeconomic_index',   label:'Socioeconomic Index',  type:'number', min:0,    max:100  },
  { key:'distance_from_school',  label:'Distance (km)',        type:'number', min:0,    max:200  },
]

// ── Student edit modal ────────────────────────────────────────────────────────
function EditModal({ student, onSave, onClose }) {
  const [form,   setForm]   = useState({ ...student })
  const [saving, setSaving] = useState(false)

  const setField = (k) => (e) => {
    const v = e.target.type === 'number' ? parseFloat(e.target.value) || 0 : e.target.value
    setForm(p => ({ ...p, [k]: v }))
  }

  async function handleSave() {
    setSaving(true)
    try {
      // PUT to update-full — saves every field to DB + recalculates ML prediction
      const res = await api.put(`/students/${student.id}/update-full`, form)
      toast.success(
        res.data?.message || `${form.name} updated. New risk: ${res.data?.prediction?.risk_badge ?? '?'}`,
        { duration: 5000 }
      )
      onSave(res.data?.student || form)
    } catch (err) {
      const msg = err?.response?.data?.detail || 'Save failed. Check your values.'
      // Demo fallback — still close and update locally
      if (err?.code === 'ERR_NETWORK' || err?.response?.status === 404) {
        toast.success(`${form.name} updated (demo mode).`, { icon: '🔌' })
        onSave(form)
      } else {
        toast.error(msg)
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl w-full max-w-2xl border border-slate-200 dark:border-slate-700 overflow-hidden max-h-[90vh] flex flex-col">

        {/* Header */}
        <div className="p-5 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between flex-shrink-0">
          <div>
            <p className="font-semibold text-slate-800 dark:text-slate-200">
              Edit Student Profile
            </p>
            <p className="text-xs text-slate-400 mt-0.5">
              Changes will be saved to Supabase and dropout risk will be recalculated automatically
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <div className="overflow-y-auto flex-1 p-5">
          <div className="grid grid-cols-2 gap-4">
            {EDITABLE_FIELDS.map(f => (
              <div key={f.key} className={f.key === 'name' ? 'col-span-2' : ''}>
                <label className="label">{f.label}</label>
                {f.type === 'select' ? (
                  <select className="input" value={form[f.key] || ''} onChange={setField(f.key)}>
                    <option value="">Select…</option>
                    {f.options.map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                ) : f.type === 'text' ? (
                  <input className="input" type="text" value={form[f.key] || ''} onChange={setField(f.key)} />
                ) : (
                  <input
                    className="input" type="number"
                    min={f.min ?? undefined} max={f.max ?? undefined}
                    step={f.max === 100 ? '0.1' : '1'}
                    value={form[f.key] ?? ''}
                    onChange={setField(f.key)}
                  />
                )}
              </div>
            ))}
          </div>

          {/* Info box */}
          <div className="mt-5 rounded-lg border border-blue-100 dark:border-blue-900/40 bg-blue-50 dark:bg-blue-900/10 px-4 py-3 text-xs text-blue-700 dark:text-blue-300 leading-relaxed">
            <strong>Note:</strong> Clicking Save will write all values to the{' '}
            <code className="font-mono">public.students</code> table in Supabase and trigger
            a fresh ML prediction. The student will see the new risk level immediately after saving.
          </div>
        </div>

        {/* Footer */}
        <div className="p-5 border-t border-slate-100 dark:border-slate-700 flex justify-end gap-3 flex-shrink-0">
          <button onClick={onClose} className="btn-secondary text-sm">Cancel</button>
          <button onClick={handleSave} disabled={saving} className="btn-primary text-sm gap-1.5">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            {saving ? 'Saving to DB…' : 'Save & Recalculate'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────────
export default function PendingVerifications() {
  const [students,  setStudents]  = useState([])
  const [loading,   setLoading]   = useState(true)
  const [acting,    setActing]    = useState(null)   // student id being acted on
  const [editing,   setEditing]   = useState(null)   // student object being edited
  const [filter,    setFilter]    = useState('all')  // 'all' | 'pending' | 'verified'

  async function load() {
    setLoading(true)
    try {
      const res = await api.get('/students/pending')
      setStudents(res.data?.students || [])
    } catch {
      // Demo seed data
      setStudents([
        {
          id:'s1', name:'Priya Sharma', age:16, grade:'10th', gender:'Female',
          attendance_rate:42, exam_score:38, assignment_completion:35,
          participation_score:40, num_absences:48, failed_subjects:3,
          study_hours_per_week:4, socioeconomic_index:22, distance_from_school:18.5,
          is_verified:false, created_at:new Date().toISOString(),
        },
        {
          id:'s2', name:'Rahul Mehta', age:17, grade:'11th', gender:'Male',
          attendance_rate:48, exam_score:44, assignment_completion:42,
          participation_score:38, num_absences:41, failed_subjects:2,
          study_hours_per_week:5, socioeconomic_index:28, distance_from_school:22,
          is_verified:false, created_at:new Date(Date.now()-86400000).toISOString(),
        },
        {
          id:'s3', name:'Deepa Krishnan', age:15, grade:'9th', gender:'Female',
          attendance_rate:62, exam_score:55, assignment_completion:60,
          participation_score:58, num_absences:28, failed_subjects:1,
          study_hours_per_week:9, socioeconomic_index:48, distance_from_school:8,
          is_verified:true, created_at:new Date(Date.now()-172800000).toISOString(),
        },
      ])
      toast('Showing demo data (API offline)', { icon:'🔌' })
    } finally {
      setLoading(false) }
  }

  useEffect(() => { load() }, [])

  // Toggle is_verified
  async function handleVerify(student, verified) {
    setActing(student.id)
    try {
      await api.put(`/students/${student.id}/verify`, { is_verified: verified })
      setStudents(prev => prev.map(s =>
        s.id === student.id ? { ...s, is_verified: verified } : s
      ))
      toast.success(`${student.name} ${verified ? 'verified ✅' : 'unverified'}`)
    } catch {
      // Demo fallback
      setStudents(prev => prev.map(s =>
        s.id === student.id ? { ...s, is_verified: verified } : s
      ))
      toast.success(`${student.name} ${verified ? 'verified' : 'unverified'} (demo)`, { icon:'🔌' })
    } finally {
      setActing(null)
    }
  }

  // After editing, update local state
  function handleEditSave(updatedStudent) {
    setStudents(prev => prev.map(s =>
      s.id === editing.id ? { ...s, ...updatedStudent } : s
    ))
    setEditing(null)
  }

  const displayed = students.filter(s => {
    if (filter === 'pending')  return !s.is_verified
    if (filter === 'verified') return s.is_verified
    return true
  })

  const pendingCount  = students.filter(s => !s.is_verified).length
  const verifiedCount = students.filter(s => s.is_verified).length

  return (
    <div className="space-y-5 animate-fade-in">

      {/* Edit modal */}
      {editing && (
        <EditModal
          student={editing}
          onSave={handleEditSave}
          onClose={() => setEditing(null)}
        />
      )}

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="font-display text-2xl text-slate-900 dark:text-white">
            Student Verifications
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Review onboarding submissions, edit metrics, and verify students — all changes save directly to Supabase
          </p>
        </div>
        <button onClick={load} disabled={loading} className="btn-secondary gap-1.5 text-sm">
          <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin')} />
          Refresh
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          ['Total Submissions', students.length, ''],
          ['Pending Review',    pendingCount,    'bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400'],
          ['Verified',          verifiedCount,   'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400'],
        ].map(([l, v, c]) => (
          <div key={l} className={cn('card p-4', c?.split(' ')[0])}>
            <p className={cn('text-2xl font-bold font-display', c?.split(' ').slice(1).join(' ') || 'text-slate-800 dark:text-slate-200')}>{v}</p>
            <p className="text-xs text-slate-400 mt-1">{l}</p>
          </div>
        ))}
      </div>

      {/* Alert for pending */}
      {pendingCount > 0 && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/10 px-4 py-3 flex items-center gap-3">
          <Clock className="w-4 h-4 text-amber-600 flex-shrink-0" />
          <p className="text-sm text-amber-700 dark:text-amber-400">
            <strong>{pendingCount} student{pendingCount !== 1 ? 's' : ''}</strong> waiting for verification.
            Edit their details if needed, then click Verify to grant them access.
          </p>
        </div>
      )}

      {/* Filter tabs */}
      <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-700 rounded-lg p-1 w-fit">
        {[['all','All'],['pending','Pending'],['verified','Verified']].map(([v, l]) => (
          <button key={v} onClick={() => setFilter(v)}
            className={cn(
              'text-xs px-3 py-1.5 rounded-md transition-all capitalize',
              filter === v
                ? 'bg-white dark:bg-slate-600 shadow-sm font-medium text-slate-800 dark:text-slate-100'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700',
            )}>
            {l}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="p-4 border-b border-slate-100 dark:border-slate-700">
          <p className="section-title">Student Onboarding Submissions</p>
          <p className="text-xs text-slate-400 mt-0.5">{displayed.length} records shown</p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
          </div>
        ) : displayed.length === 0 ? (
          <div className="py-16 text-center text-slate-400 text-sm">
            No submissions yet. Students will appear here after they complete onboarding.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Student</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Grade</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Attendance</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Exam Score</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Absences</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Study hrs</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Submitted</th>
                  <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Status</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Actions</th>
                </tr>
              </thead>
              <tbody>
                {displayed.map((student, i) => (
                  <tr key={student.id}
                    className={cn('animate-fade-in', !student.is_verified && 'bg-amber-50/30 dark:bg-amber-900/5')}
                    style={{ animationDelay:`${i * 30}ms` }}>

                    {/* Name */}
                    <td>
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-700 flex items-center justify-center flex-shrink-0">
                          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                            {student.name?.charAt(0)}
                          </span>
                        </div>
                        <div>
                          <p className="font-medium text-slate-800 dark:text-slate-200 text-xs">{student.name}</p>
                          <p className="text-[10px] text-slate-400">Age {student.age} · {student.gender || '—'}</p>
                        </div>
                      </div>
                    </td>

                    <td className="text-xs">{student.grade || '—'}</td>

                    <td>
                      <div className="flex items-center gap-1.5">
                        <div className="w-12 h-1.5 bg-slate-100 dark:bg-slate-600 rounded-full overflow-hidden">
                          <div
                            className={cn('h-full rounded-full',
                              student.attendance_rate >= 75 ? 'bg-emerald-500'
                              : student.attendance_rate >= 55 ? 'bg-amber-500' : 'bg-red-500')}
                            style={{ width:`${Math.min(student.attendance_rate, 100)}%` }}
                          />
                        </div>
                        <span className="text-xs tabular-nums">{Number(student.attendance_rate).toFixed(0)}%</span>
                      </div>
                    </td>

                    <td className="text-xs tabular-nums">{Number(student.exam_score).toFixed(0)}/100</td>
                    <td className="text-xs tabular-nums">{student.num_absences}</td>
                    <td className="text-xs tabular-nums">{Number(student.study_hours_per_week).toFixed(0)} h</td>

                    <td className="text-[10px] text-slate-400">
                      {new Date(student.created_at).toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'2-digit' })}
                    </td>

                    {/* Status */}
                    <td className="text-center">
                      {student.is_verified ? (
                        <span className="badge badge-low text-[10px] gap-1">
                          <CheckCircle className="w-3 h-3" /> Verified
                        </span>
                      ) : (
                        <span className="badge badge-medium text-[10px] gap-1">
                          <Clock className="w-3 h-3" /> Pending
                        </span>
                      )}
                    </td>

                    {/* Actions */}
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        {/* Edit button */}
                        <button
                          onClick={() => setEditing(student)}
                          title="Edit student details — changes save to Supabase"
                          className="p-1.5 rounded-md text-slate-400 hover:bg-amber-50 dark:hover:bg-amber-900/20 hover:text-amber-600 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>

                        {/* Verify / Unverify */}
                        {student.is_verified ? (
                          <button
                            onClick={() => handleVerify(student, false)}
                            disabled={acting === student.id}
                            title="Unverify — student loses access"
                            className="p-1.5 rounded-md text-slate-400 hover:bg-red-50 dark:hover:bg-red-900/20 hover:text-red-500 transition-colors disabled:opacity-40"
                          >
                            {acting === student.id
                              ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              : <XCircle className="w-3.5 h-3.5" />}
                          </button>
                        ) : (
                          <button
                            onClick={() => handleVerify(student, true)}
                            disabled={acting === student.id}
                            title="Verify — student gets full portal access"
                            className="p-1.5 rounded-md text-slate-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 hover:text-emerald-600 transition-colors disabled:opacity-40"
                          >
                            {acting === student.id
                              ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              : <UserCheck className="w-3.5 h-3.5" />}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Explainer */}
      <div className="rounded-xl border border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-700/30 p-4 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
        <strong className="text-slate-700 dark:text-slate-300">How it works:</strong>{' '}
        Students fill an onboarding form on first login → their data is saved to{' '}
        <code className="font-mono">public.students</code> with{' '}
        <code className="font-mono">is_verified = false</code>.
        You can edit any field with the ✏️ button (saves to Supabase + recalculates ML risk).
        Once satisfied, click the ✓ button to set{' '}
        <code className="font-mono">is_verified = true</code> — the student immediately
        gets access to their full portal.
      </div>

    </div>
  )
}

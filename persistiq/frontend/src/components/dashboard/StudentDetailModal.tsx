import { X, GraduationCap, TrendingUp, AlertCircle, CheckCircle, Edit3, Save, X as Cancel } from 'lucide-react'
import { useState } from 'react'
import { cn, getRiskBadgeClass, getRiskColor, getRiskBg, getEngagementLabel } from '@/lib/utils'
import { analyticsApi } from '@/lib/api'
import { useAuthStore } from '@/store'
import type { Student, Prediction } from '@/store'
import toast from 'react-hot-toast'

interface Props {
  student: Student
  prediction?: Prediction
  onClose: () => void
  onUpdate?: () => void
}

function MetricBar({ label, value, max = 100, color, isEditing, onChange }: {
  label: string; value: number; max?: number; color: string; isEditing?: boolean; onChange?: (value: number) => void
}) {
  const pct = Math.min(100, (value / max) * 100)
  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span className="text-slate-600 dark:text-slate-300">{label}</span>
        {isEditing ? (
          <input
            type="number"
            min="0"
            max={max}
            step="0.1"
            value={value}
            onChange={(e) => onChange?.(parseFloat(e.target.value) || 0)}
            className="w-16 px-1 py-0.5 text-xs border rounded bg-white dark:bg-slate-700 border-slate-300 dark:border-slate-600"
          />
        ) : (
          <span className="font-semibold text-slate-700 dark:text-slate-200">{value.toFixed(0)}{max === 100 ? '%' : ''}</span>
        )}
      </div>
      <div className="h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
        <div className={cn('h-full rounded-full transition-all duration-700', color)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

export default function StudentDetailModal({ student, prediction, onClose, onUpdate }: Props) {
  const user = useAuthStore(s => s.user)
  const [isEditing, setIsEditing] = useState(false)
  const [editedStudent, setEditedStudent] = useState<Student>(student)
  const [saving, setSaving] = useState(false)

  const canEdit = user?.role === 'admin' || user?.role === 'teacher'
  const eng = prediction ? getEngagementLabel(prediction.engagement_score) : null

  const handleSave = async () => {
    setSaving(true)
    try {
      const updates = {} as Partial<Student>
      Object.keys(editedStudent).forEach((key) => {
        const typedKey = key as keyof Student
        const editedValue = editedStudent[typedKey]
        if (editedValue !== student[typedKey]) {
          updates[typedKey] = editedValue as any
        }
      })
      if (Object.keys(updates).length === 0) {
        toast('No changes to save.')
        setIsEditing(false)
        return
      }
      await analyticsApi.updateStudent(student.id, updates)
      toast.success('Student data updated successfully!')
      setIsEditing(false)
      onUpdate?.() // Refresh data
    } catch (error: any) {
      toast.error(error?.message || 'Failed to update student.')
    } finally {
      setSaving(false)
    }
  }

  const handleCancel = () => {
    setEditedStudent(student)
    setIsEditing(false)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      <div
        className="relative w-full max-w-2xl bg-white dark:bg-slate-800 rounded-2xl shadow-xl animate-slide-up overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className={cn('px-6 py-5 border-b border-slate-100 dark:border-slate-700 flex items-start justify-between',
          prediction && getRiskBg(prediction.risk_level),
        )}>
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-700 shadow-sm flex items-center justify-center flex-shrink-0">
              <GraduationCap className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <h2 className="font-display text-xl text-slate-900 dark:text-white">{student.name}</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {student.grade} · Age {student.age} · {student.gender}
              </p>
              {prediction && (
                <span className={cn('mt-1 inline-block', getRiskBadgeClass(prediction.risk_level))}>
                  {prediction.risk_badge}
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {canEdit && !isEditing && (
              <button
                onClick={() => setIsEditing(true)}
                className="p-2 rounded-xl hover:bg-white/60 dark:hover:bg-slate-700 transition-colors text-blue-600"
                title="Edit student data"
              >
                <Edit3 className="w-5 h-5" />
              </button>
            )}
            {isEditing && (
              <>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="p-2 rounded-xl hover:bg-white/60 dark:hover:bg-slate-700 transition-colors text-green-600 disabled:opacity-50"
                  title="Save changes"
                >
                  <Save className="w-5 h-5" />
                </button>
                <button
                  onClick={handleCancel}
                  className="p-2 rounded-xl hover:bg-white/60 dark:hover:bg-slate-700 transition-colors text-red-600"
                  title="Cancel editing"
                >
                  <Cancel className="w-5 h-5" />
                </button>
              </>
            )}
            <button onClick={onClose}
              className="p-2 rounded-xl hover:bg-white/60 dark:hover:bg-slate-700 transition-colors">
              <X className="w-5 h-5 text-slate-500" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto max-h-[70vh]">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Academic metrics */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400">Academic Performance</h3>
              <MetricBar label="Attendance Rate" value={isEditing ? editedStudent.attendance_rate : student.attendance_rate}
                color={student.attendance_rate >= 75 ? 'bg-emerald-500' : student.attendance_rate >= 55 ? 'bg-amber-500' : 'bg-red-500'}
                isEditing={isEditing} onChange={(v) => setEditedStudent(prev => ({ ...prev, attendance_rate: v }))} />
              <MetricBar label="Exam Score" value={isEditing ? editedStudent.exam_score : student.exam_score}
                color={student.exam_score >= 70 ? 'bg-blue-500' : student.exam_score >= 50 ? 'bg-amber-500' : 'bg-red-500'}
                isEditing={isEditing} onChange={(v) => setEditedStudent(prev => ({ ...prev, exam_score: v }))} />
              <MetricBar label="Assignment Completion" value={isEditing ? editedStudent.assignment_completion : student.assignment_completion}
                color={student.assignment_completion >= 75 ? 'bg-emerald-500' : 'bg-amber-500'}
                isEditing={isEditing} onChange={(v) => setEditedStudent(prev => ({ ...prev, assignment_completion: v }))} />
              <MetricBar label="Participation Score" value={isEditing ? editedStudent.participation_score : student.participation_score}
                color={student.participation_score >= 65 ? 'bg-blue-500' : 'bg-amber-500'}
                isEditing={isEditing} onChange={(v) => setEditedStudent(prev => ({ ...prev, participation_score: v }))} />

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="rounded-lg bg-slate-50 dark:bg-slate-700/50 p-3 text-center">
                  {isEditing ? (
                    <input
                      type="number"
                      min="0"
                      value={editedStudent.num_absences}
                      onChange={(e) => setEditedStudent(prev => ({ ...prev, num_absences: parseInt(e.target.value) || 0 }))}
                      className="w-full text-center font-bold text-slate-800 dark:text-slate-200 bg-transparent border-b border-slate-300 dark:border-slate-600 focus:outline-none"
                    />
                  ) : (
                    <p className="text-lg font-bold text-slate-800 dark:text-slate-200">{student.num_absences}</p>
                  )}
                  <p className="text-xs text-slate-400">Absences</p>
                </div>
                <div className="rounded-lg bg-slate-50 dark:bg-slate-700/50 p-3 text-center">
                  {isEditing ? (
                    <input
                      type="number"
                      min="0"
                      value={editedStudent.failed_subjects}
                      onChange={(e) => setEditedStudent(prev => ({ ...prev, failed_subjects: parseInt(e.target.value) || 0 }))}
                      className="w-full text-center font-bold text-slate-800 dark:text-slate-200 bg-transparent border-b border-slate-300 dark:border-slate-600 focus:outline-none"
                    />
                  ) : (
                    <p className="text-lg font-bold text-slate-800 dark:text-slate-200">{student.failed_subjects}</p>
                  )}
                  <p className="text-xs text-slate-400">Failed Subjects</p>
                </div>
                <div className="rounded-lg bg-slate-50 dark:bg-slate-700/50 p-3 text-center">
                  {isEditing ? (
                    <input
                      type="number"
                      min="0"
                      step="0.1"
                      value={editedStudent.study_hours_per_week}
                      onChange={(e) => setEditedStudent(prev => ({ ...prev, study_hours_per_week: parseFloat(e.target.value) || 0 }))}
                      className="w-full text-center font-bold text-slate-800 dark:text-slate-200 bg-transparent border-b border-slate-300 dark:border-slate-600 focus:outline-none"
                    />
                  ) : (
                    <p className="text-lg font-bold text-slate-800 dark:text-slate-200">{student.study_hours_per_week}h</p>
                  )}
                  <p className="text-xs text-slate-400">Study / Week</p>
                </div>
                <div className="rounded-lg bg-slate-50 dark:bg-slate-700/50 p-3 text-center">
                  {isEditing ? (
                    <input
                      type="number"
                      min="0"
                      step="0.1"
                      value={editedStudent.distance_from_school}
                      onChange={(e) => setEditedStudent(prev => ({ ...prev, distance_from_school: parseFloat(e.target.value) || 0 }))}
                      className="w-full text-center font-bold text-slate-800 dark:text-slate-200 bg-transparent border-b border-slate-300 dark:border-slate-600 focus:outline-none"
                    />
                  ) : (
                    <p className="text-lg font-bold text-slate-800 dark:text-slate-200">{student.distance_from_school} km</p>
                  )}
                  <p className="text-xs text-slate-400">Distance</p>
                </div>
              </div>
            </div>

            {/* Risk & Interventions */}
            <div className="space-y-4">
              {prediction ? (
                <>
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400">Risk Assessment</h3>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-600 dark:text-slate-300">Dropout Probability</span>
                      <span className={cn('text-xl font-bold font-mono', getRiskColor(prediction.risk_level))}>
                        {prediction.dropout_probability.toFixed(1)}%
                      </span>
                    </div>
                    <div className="h-2.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                      <div
                        className={cn('h-full rounded-full transition-all duration-1000',
                          prediction.risk_level === 'High' ? 'bg-red-500' : prediction.risk_level === 'Medium' ? 'bg-amber-500' : 'bg-emerald-500'
                        )}
                        style={{ width: `${prediction.dropout_probability}%` }}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <div className="text-xs text-slate-500">
                        <span className="block text-slate-400">Engagement</span>
                        <span className={cn('font-semibold', eng?.color)}>{prediction.engagement_score.toFixed(1)} · {eng?.label}</span>
                      </div>
                      <div className="text-xs text-slate-500">
                        <span className="block text-slate-400">Model</span>
                        <span className="font-semibold text-slate-700 dark:text-slate-300">{prediction.model_used}</span>
                      </div>
                    </div>
                  </div>

                  <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400">Interventions</h3>
                  <ul className="space-y-2">
                    {prediction.interventions.map((iv, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                        <CheckCircle className={cn('w-4 h-4 mt-0.5 flex-shrink-0',
                          prediction.risk_level === 'High' ? 'text-red-500' : prediction.risk_level === 'Medium' ? 'text-amber-500' : 'text-emerald-500'
                        )} />
                        {iv}
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <AlertCircle className="w-8 h-8 text-slate-300 mb-2" />
                  <p className="text-sm text-slate-400">No prediction yet</p>
                  <p className="text-xs text-slate-300 mt-1">Run the Risk Predictor for this student.</p>
                </div>
              )}

              {/* Socioeconomic */}
              <div className="pt-2">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400 mb-3">Contextual</h3>
                <MetricBar label="Socioeconomic Index" value={student.socioeconomic_index}
                  color={student.socioeconomic_index >= 60 ? 'bg-blue-500' : student.socioeconomic_index >= 35 ? 'bg-amber-500' : 'bg-red-500'} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

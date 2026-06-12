// @ts-nocheck
import { useState } from 'react'
import { X, Save, Loader2 } from 'lucide-react'

export default function EditStudentModal({ student, onClose, onSave }) {
  const [isSaving, setIsSaving] = useState(false)
  const [formData, setFormData] = useState({
    name: student.name || '',
    age: student.age || 0,
    grade: student.grade || '',
    gender: student.gender || '',
    attendance_rate: student.attendance_rate || 0,
    exam_score: student.exam_score || 0,
    assignment_completion: student.assignment_completion || 0,
    participation_score: student.participation_score || 0,
    num_absences: student.num_absences || 0,
    failed_subjects: student.failed_subjects || 0,
    socioeconomic_index: student.socioeconomic_index || '',
    distance_from_school: student.distance_from_school || '',
    study_hours_per_week: student.study_hours_per_week || 0
  })

  const handleChange = (e) => {
    const { name, value, type } = e.target
    // Safely convert numbers so the database doesn't crash
    setFormData(prev => ({
      ...prev,
      [name]: type === 'number' ? Number(value) : value
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setIsSaving(true)
    try {
      await onSave(student.id, formData)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-slate-700">
          <h2 className="font-display font-semibold text-lg text-slate-900 dark:text-white">
            Edit Student Data: {student.name}
          </h2>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full text-slate-500 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <div className="p-5 overflow-y-auto">
          <form id="edit-student-form" onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            {/* Basic Info */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-500">Name</label>
              <input type="text" name="name" value={formData.name} onChange={handleChange} className="input w-full" required />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-500">Age</label>
              <input type="number" name="age" value={formData.age} onChange={handleChange} className="input w-full" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-500">Grade</label>
              <input type="text" name="grade" value={formData.grade} onChange={handleChange} className="input w-full" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-500">Gender</label>
              <select name="gender" value={formData.gender} onChange={handleChange} className="input w-full">
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>

            {/* Academic Metrics */}
            <div className="space-y-1 mt-2">
              <label className="text-xs font-medium text-blue-500">Attendance Rate (%)</label>
              <input type="number" name="attendance_rate" value={formData.attendance_rate} onChange={handleChange} className="input w-full" />
            </div>
            <div className="space-y-1 mt-2">
              <label className="text-xs font-medium text-blue-500">Exam Score</label>
              <input type="number" name="exam_score" value={formData.exam_score} onChange={handleChange} className="input w-full" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-blue-500">Assignment Completion (%)</label>
              <input type="number" name="assignment_completion" value={formData.assignment_completion} onChange={handleChange} className="input w-full" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-blue-500">Participation Score</label>
              <input type="number" name="participation_score" value={formData.participation_score} onChange={handleChange} className="input w-full" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-blue-500">Failed Subjects</label>
              <input type="number" name="failed_subjects" value={formData.failed_subjects} onChange={handleChange} className="input w-full" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-blue-500">Study Hours / Week</label>
              <input type="number" name="study_hours_per_week" value={formData.study_hours_per_week} onChange={handleChange} className="input w-full" />
            </div>

            {/* Behavioral & Socioeconomic */}
            <div className="space-y-1 mt-2">
              <label className="text-xs font-medium text-amber-500">Number of Absences</label>
              <input type="number" name="num_absences" value={formData.num_absences} onChange={handleChange} className="input w-full" />
            </div>
            <div className="space-y-1 mt-2">
              <label className="text-xs font-medium text-amber-500">Distance from School</label>
              <input type="text" name="distance_from_school" value={formData.distance_from_school} onChange={handleChange} className="input w-full" placeholder="e.g. Near, Far" />
            </div>
            <div className="space-y-1 md:col-span-2">
              <label className="text-xs font-medium text-amber-500">Socioeconomic Index</label>
              <input type="text" name="socioeconomic_index" value={formData.socioeconomic_index} onChange={handleChange} className="input w-full" placeholder="e.g. Low, Medium, High" />
            </div>
          </form>
        </div>

        {/* Footer */}
        <div className="p-5 border-t border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors">
            Cancel
          </button>
          <button form="edit-student-form" type="submit" disabled={isSaving} className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-50">
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save Changes
          </button>
        </div>

      </div>
    </div>
  )
}
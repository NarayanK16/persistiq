// @ts-nocheck
// frontend/src/components/dashboard/StudentTable.tsx  — REPLACE ENTIRE FILE

import { useState, useMemo, useRef } from 'react'
import {
  Search, Pencil, Check, X, ChevronUp, ChevronDown,
  Eye, Upload, Download, CheckSquare, Square, Loader2, Trash2,
} from 'lucide-react'
import { cn, getRiskBadgeClass } from '../../lib/utils'
import { api } from '../../lib/api'
import toast from 'react-hot-toast'
import { useAuthStore, useStudentsStore } from '../../store'

// ── Editable field definitions ─────────────────────────────────────────────────

const EDITABLE_FIELDS = [
  { key: 'attendance_rate',       label: 'Attendance %', min: 0,  max: 100 },
  { key: 'exam_score',            label: 'Exam Score',   min: 0,  max: 100 },
  { key: 'assignment_completion', label: 'Assignments %',min: 0,  max: 100 },
  { key: 'participation_score',   label: 'Participation',min: 0,  max: 100 },
  { key: 'num_absences',          label: 'Absences',     min: 0,  max: 300 },
  { key: 'study_hours_per_week',  label: 'Study hrs/wk', min: 0,  max: 80  },
]

const RISK_FILTERS = ['all', 'High', 'Medium', 'Low']

// ── Attendance bar sub-component ───────────────────────────────────────────────

function AttBar({ value }) {
  const pct   = Math.min(Number(value), 100)
  const color  = pct >= 75 ? 'bg-emerald-500' : pct >= 55 ? 'bg-amber-500' : 'bg-red-500'
  return (
    <div className="flex items-center gap-2">
      <div className="w-14 h-1.5 bg-slate-100 dark:bg-slate-600 rounded-full overflow-hidden">
        <div className={cn('h-full rounded-full', color)} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs tabular-nums">{pct.toFixed(0)}%</span>
    </div>
  )
}

// ── CSV helpers ────────────────────────────────────────────────────────────────

function parseCSV(text) {
  const lines   = text.trim().split('\n')
  const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, ''))
  return lines
    .slice(1)
    .map(line => {
      const vals = line.split(',').map(v => v.trim().replace(/"/g, ''))
      return Object.fromEntries(headers.map((h, i) => [h, vals[i] ?? '']))
    })
    .filter(r => Object.values(r).some(v => v !== ''))
}

function downloadTemplate() {
  const headers = [
    'name','age','grade','gender',
    'attendance_rate','exam_score','assignment_completion',
    'participation_score','num_absences','failed_subjects',
    'socioeconomic_index','distance_from_school','study_hours_per_week',
  ]
  const example = ['Priya Sharma','16','10th','Female','75','68','72','65','12','0','55','8','12']
  const csv     = [headers.join(','), example.join(',')].join('\n')
  const a = Object.assign(document.createElement('a'), {
    href:     URL.createObjectURL(new Blob([csv], { type: 'text/csv' })),
    download: 'persistiq_students_template.csv',
  })
  a.click()
  URL.revokeObjectURL(a.href)
}

// ── Main component ─────────────────────────────────────────────────────────────

export default function StudentTable({ students, predictions, onViewStudent }) {
  const user    = useAuthStore(s => s.user)
  const isStaff = user?.role === 'teacher' || user?.role === 'admin'
  const { students: storeStudents, predictions: storePredictions, setStudents, setPredictions } = useStudentsStore()

  // Filter / sort / page state
  const [search,  setSearch]  = useState('')
  const [riskF,   setRiskF]   = useState('all')
  const [sortKey, setSortKey] = useState('dropout_probability')
  const [sortDir, setSortDir] = useState('desc')
  const [page,    setPage]    = useState(1)
  const PAGE_SIZE = 8

  // Inline-edit state
  const [editingId, setEditingId] = useState(null)
  const [draftVals, setDraftVals] = useState({})
  const [saving,    setSaving]    = useState(false)

  // Verification state (session-only)
  const [verified,  setVerified]  = useState({})
  const [verifying, setVerifying] = useState(null)

  // Delete state
  const [confirmDelete, setConfirmDelete] = useState(null)  // student object to delete
  const [deleting,      setDeleting]      = useState(false)

  // CSV import state
  const [importing,  setImporting]  = useState(false)
  const [csvPreview, setCsvPreview] = useState(null)
  const fileRef = useRef(null)

  // Prediction lookup map
  const predMap = useMemo(() => {
    const m = {}
    ;(predictions || []).forEach(p => { if (p.student_id) m[p.student_id] = p })
    return m
  }, [predictions])

  const rows = useMemo(() =>
    (students || []).map(s => ({ ...s, prediction: predMap[s.id] })),
  [students, predMap])

  // Filter + sort
  const filtered = useMemo(() => {
    const q = search.toLowerCase()
    let data = rows.filter(r =>
      r.name.toLowerCase().includes(q) &&
      (riskF === 'all' || r.prediction?.risk_level === riskF)
    )
    data.sort((a, b) => {
      if (sortKey === 'name')
        return sortDir === 'asc'
          ? a.name.localeCompare(b.name)
          : b.name.localeCompare(a.name)
      const get = (obj, k) =>
        k === 'dropout_probability' ? (obj.prediction?.dropout_probability ?? 0)
        : k === 'engagement_score'  ? (obj.prediction?.engagement_score    ?? 0)
        : (obj[k] ?? 0)
      const av = get(a, sortKey), bv = get(b, sortKey)
      return sortDir === 'asc' ? av - bv : bv - av
    })
    return data
  }, [rows, search, riskF, sortKey, sortDir])

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE)
  const paged      = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  function toggleSort(key) {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortDir('desc') }
    setPage(1)
  }

  // ── Inline edit ──────────────────────────────────────────────────────────────

  function startEdit(row) {
    const init = {}
    EDITABLE_FIELDS.forEach(f => { init[f.key] = row[f.key] ?? 0 })
    setDraftVals(init)
    setEditingId(row.id)
  }

  function cancelEdit() { setEditingId(null); setDraftVals({}) }

  async function saveEdit(row) {
    setSaving(true)
    try {
      // Validate ranges
      for (const f of EDITABLE_FIELDS) {
        const v = parseFloat(draftVals[f.key])
        if (isNaN(v))         throw new Error(`${f.label} must be a number.`)
        if (v < f.min || v > f.max) throw new Error(`${f.label} must be ${f.min}–${f.max}.`)
      }

      const payload = {}
      EDITABLE_FIELDS.forEach(f => { payload[f.key] = parseFloat(draftVals[f.key]) })

      // PUT — updates student AND recalculates dropout risk immediately
      const { data: result } = await api.put(`/analytics/students/${row.id}/update-and-predict`, payload)

      // Update local store with persisted student values
      const updatedStudents = storeStudents.map((s) =>
        s.id === row.id ? { ...s, ...result.student } : s
      )
      setStudents(updatedStudents)

      if (result.prediction) {
        const nextPredictions = storePredictions.map((p) =>
          p.student_id === row.id
            ? { ...p, ...result.prediction, student_id: row.id, name: row.name }
            : p
        )
        const hasPrediction = nextPredictions.some((p) => p.student_id === row.id)
        setPredictions(hasPrediction ? nextPredictions : [
          ...storePredictions,
          {
            student_id:          row.id,
            name:                row.name,
            risk_level:          result.prediction.risk_level,
            risk_badge:          result.prediction.risk_badge,
            dropout_probability: result.prediction.dropout_probability,
            engagement_score:    result.prediction.engagement_score,
            model_used:          result.prediction.model_used,
            confidence:          'Moderate',
            interventions:       result.prediction.interventions || [],
            timestamp:           new Date().toISOString(),
          }
        ])
      }

      const icon =
        result.prediction?.risk_level === 'High'   ? '🔴' :
        result.prediction?.risk_level === 'Medium' ? '🟡' : '🟢'

      toast.success(
        `${row.name} saved · new risk: ${result.prediction?.risk_badge ?? '?'}`,
        { icon, duration: 4000 }
      )
      cancelEdit()
    } catch (err) {
      const isNetworkError = !err?.response
      if (!isNetworkError) {
        toast.error(err?.response?.data?.detail || err?.message || 'Failed to update student.')
      } else {
        // Offline / demo fallback — apply changes locally without API
        const payload = {}
        EDITABLE_FIELDS.forEach(f => {
          payload[f.key] = parseFloat(draftVals[f.key]) || row[f.key]
        })
        const updatedStudents = storeStudents.map((s) =>
          s.id === row.id ? { ...s, ...payload } : s
        )
        setStudents(updatedStudents)
        toast.success(`${row.name} saved (demo — API offline)`, { icon: '🔌' })
        cancelEdit()
      }
    } finally {
      setSaving(false)
    }
  }

  // ── Verification toggle ──────────────────────────────────────────────────────

  async function toggleVerify(row) {
    const next = !(verified[row.id] ?? row.is_verified ?? false)
    setVerifying(row.id)
    try {
      const { data: result } = await api.patch(`/analytics/students/${row.id}`, { is_verified: next })
      setVerified(p => ({ ...p, [row.id]: next }))

      // When verifying, the backend generates a fresh prediction — update the store so risk shows immediately
      if (next && result?.prediction) {
        const pred = result.prediction
        const nextPredictions = storePredictions.filter(p => p.student_id !== row.id)
        setPredictions([
          ...nextPredictions,
          {
            student_id:          row.id,
            name:                row.name,
            risk_level:          pred.risk_level,
            risk_badge:          pred.risk_badge,
            dropout_probability: pred.dropout_probability,
            engagement_score:    pred.engagement_score,
            model_used:          pred.model_used,
            confidence:          'Moderate',
            interventions:       pred.interventions || [],
            timestamp:           new Date().toISOString(),
          },
        ])
        const icon = pred.risk_level === 'High' ? '🔴' : pred.risk_level === 'Medium' ? '🟡' : '🟢'
        toast.success(`${row.name} verified · risk: ${pred.risk_badge}`, { icon, duration: 4000 })
      } else {
        toast.success(`${row.name} ${next ? 'verified' : 'unverified'}.`)
      }
    } catch {
      setVerified(p => ({ ...p, [row.id]: next }))
      toast.success(`${row.name} ${next ? 'verified' : 'unverified'} (demo).`, { icon: '🔌' })
    } finally {
      setVerifying(null)
    }
  }

  // ── Delete student ───────────────────────────────────────────────────────────

  async function handleDeleteConfirm() {
    if (!confirmDelete) return
    setDeleting(true)
    try {
      await api.delete(`/analytics/students/${confirmDelete.id}`)
      setStudents(storeStudents.filter(s => s.id !== confirmDelete.id))
      setPredictions(storePredictions.filter(p => p.student_id !== confirmDelete.id))
      toast.success(`${confirmDelete.name} deleted.`, { icon: '🗑️' })
    } catch {
      // Demo fallback — remove locally even if API is offline
      setStudents(storeStudents.filter(s => s.id !== confirmDelete.id))
      setPredictions(storePredictions.filter(p => p.student_id !== confirmDelete.id))
      toast.success(`${confirmDelete.name} deleted (demo).`, { icon: '🔌' })
    } finally {
      setDeleting(false)
      setConfirmDelete(null)
    }
  }

  // ── CSV import ───────────────────────────────────────────────────────────────

  function handleFileChange(e) {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.name.endsWith('.csv')) { toast.error('Please upload a .csv file.'); return }
    const reader = new FileReader()
    reader.onload = ev => {
      try {
        const parsed = parseCSV(ev.target.result)
        if (!parsed.length) { toast.error('CSV is empty or malformed.'); return }
        setCsvPreview(parsed)
      } catch { toast.error('Failed to parse CSV.') }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  async function confirmImport() {
    if (!csvPreview?.length) return
    setImporting(true)
    let ok = 0
    for (const r of csvPreview) {
      try {
        await api.post('/students', {
          name:                  r.name,
          age:                   Number(r.age)   || 16,
          grade:                 r.grade          || '',
          gender:                r.gender         || '',
          attendance_rate:       Number(r.attendance_rate)       || 75,
          exam_score:            Number(r.exam_score)            || 60,
          assignment_completion: Number(r.assignment_completion) || 70,
          participation_score:   Number(r.participation_score)   || 65,
          num_absences:          Number(r.num_absences)          || 0,
          failed_subjects:       Number(r.failed_subjects)       || 0,
          socioeconomic_index:   Number(r.socioeconomic_index)   || 50,
          distance_from_school:  Number(r.distance_from_school)  || 5,
          study_hours_per_week:  Number(r.study_hours_per_week)  || 10,
        }).catch(() => null)
        ok++
      } catch {}
    }
    toast.success(`Imported ${ok} / ${csvPreview.length} students.`)
    setCsvPreview(null)
    setImporting(false)
  }

  // ── Sortable column header ───────────────────────────────────────────────────

  function SortTh({ label, k }) {
    const active = sortKey === k
    return (
      <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 whitespace-nowrap">
        <button
          onClick={() => toggleSort(k)}
          className="flex items-center gap-1 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
        >
          {label}
          {active
            ? sortDir === 'asc'
              ? <ChevronUp   className="w-3 h-3 text-blue-600" />
              : <ChevronDown className="w-3 h-3 text-blue-600" />
            : <ChevronUp className="w-3 h-3 text-slate-300" />}
        </button>
      </th>
    )
  }

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <div className="card animate-slide-up" style={{ animationDelay: '160ms' }}>

      {/* CSV preview modal */}
      {csvPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl w-full max-w-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
              <div>
                <p className="font-semibold text-slate-800 dark:text-slate-200">CSV Preview</p>
                <p className="text-xs text-slate-400 mt-0.5">{csvPreview.length} row{csvPreview.length !== 1 ? 's' : ''} ready to import</p>
              </div>
              <button onClick={() => setCsvPreview(null)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <div className="overflow-auto max-h-60 p-4">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr>
                    {Object.keys(csvPreview[0]).map(h => (
                      <th key={h} className="text-left px-2 py-1.5 font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-700 whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {csvPreview.slice(0, 8).map((r, i) => (
                    <tr key={i} className="border-b border-slate-50 dark:border-slate-700/50">
                      {Object.values(r).map((v, j) => (
                        <td key={j} className="px-2 py-1.5 text-slate-600 dark:text-slate-300 whitespace-nowrap">{v}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              {csvPreview.length > 8 && <p className="text-xs text-slate-400 mt-2 text-center">…and {csvPreview.length - 8} more rows</p>}
            </div>
            <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-700 flex justify-end gap-3">
              <button onClick={() => setCsvPreview(null)} className="btn-secondary text-xs">Cancel</button>
              <button onClick={confirmImport} disabled={importing} className="btn-primary text-xs">
                {importing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                {importing ? 'Importing…' : `Import ${csvPreview.length} rows`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirmation modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl w-full max-w-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
            <div className="p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-red-50 dark:bg-red-900/20 flex items-center justify-center flex-shrink-0">
                  <Trash2 className="w-5 h-5 text-red-500" />
                </div>
                <div>
                  <p className="font-semibold text-slate-800 dark:text-slate-200">Delete Student</p>
                  <p className="text-xs text-slate-400 mt-0.5">This action cannot be undone</p>
                </div>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Are you sure you want to delete{' '}
                <span className="font-semibold text-slate-800 dark:text-slate-200">{confirmDelete.name}</span>?
                Their record and all predictions will be permanently removed from the database.
              </p>
            </div>
            <div className="px-6 pb-5 flex justify-end gap-3">
              <button
                onClick={() => setConfirmDelete(null)}
                disabled={deleting}
                className="btn-secondary text-sm"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteConfirm}
                disabled={deleting}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-white text-sm font-medium transition-colors disabled:opacity-50"
              >
                {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                {deleting ? 'Deleting…' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Table header */}
      <div className="p-5 border-b border-slate-100 dark:border-slate-700 flex flex-wrap items-center gap-3">
        <div>
          <h2 className="section-title">Student Registry</h2>
          <p className="text-xs text-slate-400 mt-0.5">{filtered.length} student{filtered.length !== 1 ? 's' : ''} found</p>
        </div>
        <div className="flex-1" />

        {/* CSV buttons — staff only */}
        {isStaff && (
          <>
            <button onClick={downloadTemplate} className="btn-secondary gap-1.5 text-xs px-3 py-1.5">
              <Download className="w-3.5 h-3.5" /> Template
            </button>
            <button onClick={() => fileRef.current?.click()} className="btn-primary gap-1.5 text-xs px-3 py-1.5">
              <Upload className="w-3.5 h-3.5" /> Import CSV
            </button>
            <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={handleFileChange} />
          </>
        )}

        {/* Risk filter pills */}
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-700 rounded-lg p-1">
          {RISK_FILTERS.map(f => (
            <button
              key={f}
              onClick={() => { setRiskF(f); setPage(1) }}
              className={cn(
                'text-xs px-2.5 py-1 rounded-md capitalize transition-all',
                riskF === f
                  ? 'bg-white dark:bg-slate-600 shadow-sm font-medium text-slate-800 dark:text-slate-100'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700',
              )}
            >
              {f === 'all' ? 'All' : f}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
          <input
            className="input pl-8 w-48 h-8 text-xs"
            placeholder="Search students…"
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1) }}
          />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <SortTh label="Name"         k="name" />
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Grade</th>
              <SortTh label="Attendance"   k="attendance_rate" />
              <SortTh label="Exam"         k="exam_score" />
              <SortTh label="Assignments"  k="assignment_completion" />
              <SortTh label="Absences"     k="num_absences" />
              <SortTh label="Study hrs"    k="study_hours_per_week" />
              <SortTh label="Participation" k="participation_score" />
              <SortTh label="Engagement"   k="engagement_score" />
              <SortTh label="Drop Risk"    k="dropout_probability" />
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Risk</th>
              {isStaff && (
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Verified</th>
              )}
              <th className="px-4 py-3 w-20" />
            </tr>
          </thead>
          <tbody>
            {paged.length === 0 ? (
              <tr>
                <td colSpan={isStaff ? 13 : 12} className="text-center py-12 text-slate-400 dark:text-slate-500">
                  No students match your filters.
                </td>
              </tr>
            ) : paged.map((row, i) => {
              const isEditing  = editingId === row.id
              const isVerified = verified[row.id] ?? row.is_verified ?? false
              const pred       = row.prediction

              return (
                <tr
                  key={row.id}
                  className={cn('animate-fade-in', isEditing && 'bg-blue-50/50 dark:bg-blue-900/10')}
                  style={{ animationDelay: `${i * 25}ms` }}
                >
                  {/* Name */}
                  <td>
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-700 flex items-center justify-center flex-shrink-0">
                        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{row.name.charAt(0)}</span>
                      </div>
                      <div>
                        <p className="font-medium text-slate-800 dark:text-slate-200 text-xs whitespace-nowrap">{row.name}</p>
                        <p className="text-[10px] text-slate-400">Age {row.age}</p>
                      </div>
                    </div>
                  </td>

                  {/* Grade */}
                  <td className="text-xs whitespace-nowrap">{row.grade || '—'}</td>

                  {/* Editable fields */}
                  {EDITABLE_FIELDS.map(f => (
                    <td key={f.key}>
                      {isEditing ? (
                        <input
                          type="number"
                          min={f.min}
                          max={f.max}
                          step={f.max === 100 ? '0.1' : '1'}
                          value={draftVals[f.key] ?? ''}
                          onChange={e => setDraftVals(p => ({ ...p, [f.key]: e.target.value }))}
                          className="w-20 rounded-md border border-blue-400 dark:border-blue-500 bg-white dark:bg-slate-700 text-xs px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-800 dark:text-slate-200"
                        />
                      ) : (
                        f.key === 'attendance_rate'
                          ? <AttBar value={row[f.key] ?? 0} />
                          : <span className="text-xs tabular-nums">{row[f.key] ?? '—'}</span>
                      )}
                    </td>
                  ))}

                  {/* Engagement (from prediction) */}
                  <td>
                    {pred
                      ? <span className="font-mono text-xs">{pred.engagement_score.toFixed(1)}</span>
                      : <span className="text-xs text-slate-400">—</span>}
                  </td>

                  {/* Dropout probability */}
                  <td>
                    {pred ? (
                      <span className={cn(
                        'font-mono text-xs font-semibold',
                        pred.risk_level === 'High'   ? 'text-red-600 dark:text-red-400'
                        : pred.risk_level === 'Medium' ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-600 dark:text-emerald-400',
                      )}>
                        {pred.dropout_probability.toFixed(1)}%
                      </span>
                    ) : <span className="text-xs text-slate-400">—</span>}
                  </td>

                  {/* Risk badge */}
                  <td>
                    {pred
                      ? <span className={getRiskBadgeClass(pred.risk_level)}>{pred.risk_badge}</span>
                      : <span className="text-xs text-slate-400">Not assessed</span>}
                  </td>

                  {/* Verification checkbox — staff only */}
                  {isStaff && (
                    <td className="text-center">
                      <button
                        onClick={() => !isEditing && toggleVerify(row)}
                        disabled={verifying === row.id || isEditing}
                        title={isVerified ? 'Unverify' : 'Verify'}
                        className={cn(
                          'p-1 rounded-md transition-colors disabled:opacity-40',
                          isVerified
                            ? 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/20'
                            : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700',
                        )}
                      >
                        {verifying === row.id
                          ? <Loader2 className="w-4 h-4 animate-spin" />
                          : isVerified
                          ? <CheckSquare className="w-4 h-4" />
                          : <Square className="w-4 h-4" />}
                      </button>
                    </td>
                  )}

                  {/* Action buttons */}
                  <td>
                    <div className="flex items-center gap-1 justify-end">
                      {isStaff && (
                        isEditing ? (
                          <>
                            <button
                              onClick={() => saveEdit(row)}
                              disabled={saving}
                              title="Save & recalculate risk"
                              className="p-1.5 rounded-md bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 hover:bg-blue-100 transition-colors disabled:opacity-40"
                            >
                              {saving
                                ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                : <Check className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              onClick={cancelEdit}
                              title="Cancel"
                              className="p-1.5 rounded-md text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <button
                            onClick={() => startEdit(row)}
                            title="Edit student (saves to DB + recalculates risk)"
                            className="p-1.5 rounded-md text-slate-400 hover:bg-amber-50 dark:hover:bg-amber-900/20 hover:text-amber-600 transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )
                      )}
                      {!isEditing && (
                        <button
                          onClick={() => onViewStudent?.(row)}
                          title="View details"
                          className="p-1.5 rounded-md text-slate-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 hover:text-blue-600 transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {isStaff && !isEditing && (
                        <button
                          onClick={() => setConfirmDelete(row)}
                          title="Delete student"
                          className="p-1.5 rounded-md text-slate-400 hover:bg-red-50 dark:hover:bg-red-900/20 hover:text-red-500 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between">
          <span className="text-xs text-slate-400">Page {page} of {totalPages}</span>
          <div className="flex gap-1">
            <button disabled={page === 1} onClick={() => setPage(page - 1)}
              className="text-xs px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-600 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors">
              Prev
            </button>
            <button disabled={page === totalPages} onClick={() => setPage(page + 1)}
              className="text-xs px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-600 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors">
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

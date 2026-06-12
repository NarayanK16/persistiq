// @ts-nocheck
import { useState, useEffect, useMemo } from 'react'
import { Plus, Check, Clock, X, Loader2, Trash2, ChevronDown, Search, AlertCircle } from 'lucide-react'
import { cn } from '../../lib/utils'
import { interventionsApi, analyticsApi } from '../../lib/api'
import { useInterventionsStore, useStudentsStore } from '../../store'
import toast from 'react-hot-toast'

// ── Config ────────────────────────────────────────────────────────────────────

const STATUS_CFG = {
  planned:   { label: 'Planned',   cls: 'bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-400',     dot: 'bg-amber-400' },
  ongoing:   { label: 'Ongoing',   cls: 'bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400',         dot: 'bg-blue-500'  },
  completed: { label: 'Completed', cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400', dot: 'bg-emerald-500' },
  cancelled: { label: 'Cancelled', cls: 'bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-400',       dot: 'bg-slate-400' },
}

const IV_TYPES = [
  { value: 'mentoring',       label: 'Mentoring' },
  { value: 'extra_classes',   label: 'Extra Classes' },
  { value: 'parent_meeting',  label: 'Parent Meeting' },
  { value: 'counseling',      label: 'Counseling' },
  { value: 'peer_tutoring',   label: 'Peer Tutoring' },
  { value: 'follow_up',       label: 'Follow-Up' },
  { value: 'modified_plan',   label: 'Modified Academic Plan' },
]

const EMPTY_FORM = {
  student_id: '', student_name: '', intervention_type: 'mentoring',
  description: '', assigned_to: '', risk_before: '',
}

// ── Outcome modal ─────────────────────────────────────────────────────────────
function OutcomeModal({ iv, onSave, onClose }) {
  const [notes,     setNotes]     = useState(iv.outcome_notes || '')
  const [riskAfter, setRiskAfter] = useState(iv.risk_after ?? '')
  const [saving,    setSaving]    = useState(false)

  async function handleSave() {
    setSaving(true)
    try {
      await interventionsApi.update(iv.id, {
        status:        'completed',
        outcome_notes: notes,
        risk_after:    riskAfter !== '' ? parseFloat(riskAfter) : undefined,
      })
      onSave({ ...iv, status: 'completed', outcome_notes: notes, risk_after: riskAfter !== '' ? parseFloat(riskAfter) : null })
      toast.success('Intervention marked as completed')
    } catch {
      onSave({ ...iv, status: 'completed', outcome_notes: notes, risk_after: riskAfter !== '' ? parseFloat(riskAfter) : null })
      toast.success('Completed (demo)', { icon: '🔌' })
    } finally {
      setSaving(false)
      onClose()
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl w-full max-w-md border border-slate-200 dark:border-slate-700">
        <div className="p-5 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center">
          <p className="font-semibold text-slate-800 dark:text-slate-200">Complete Intervention</p>
          <button onClick={onClose}><X className="w-4 h-4 text-slate-400" /></button>
        </div>
        <div className="p-5 space-y-4">
          <div>
            <label className="label">Outcome Notes</label>
            <textarea
              className="input min-h-[80px] resize-none"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Describe the outcome and results…"
            />
          </div>
          <div>
            <label className="label">Risk After (%) <span className="text-slate-400 font-normal">— optional</span></label>
            <input
              type="number" min="0" max="100" step="0.1"
              className="input"
              value={riskAfter}
              onChange={e => setRiskAfter(e.target.value)}
              placeholder="e.g. 45.2"
            />
            {iv.risk_before && (
              <p className="text-xs text-slate-400 mt-1">Risk before: {iv.risk_before}%</p>
            )}
          </div>
        </div>
        <div className="px-5 pb-5 flex justify-end gap-3">
          <button onClick={onClose} className="btn-secondary text-sm">Cancel</button>
          <button onClick={handleSave} disabled={saving} className="btn-primary text-sm gap-1.5">
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
            {saving ? 'Saving…' : 'Mark Complete'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────────
export default function InterventionsTracker() {
  const { interventions, setInterventions, addIntervention, updateIntervention, removeIntervention } = useInterventionsStore()
  const { students: storeStudents, predictions, setStudents: setStoreStudents } = useStudentsStore()

  const [showForm,    setShowForm]    = useState(false)
  const [acting,      setActing]      = useState(null)
  const [form,        setForm]        = useState(EMPTY_FORM)
  const [filter,      setFilter]      = useState('all')  // all | planned | ongoing | completed
  const [search,      setSearch]      = useState('')
  const [completing,  setCompleting]  = useState(null)   // intervention being completed
  const [loading,     setLoading]     = useState(true)

  // Merge students + predictions to get risk data
  const enrichedStudents = useMemo(() =>
    storeStudents.map(s => {
      const pred = predictions.find(p => p.student_id === s.id)
      return { ...s, dropout_probability: pred?.dropout_probability ?? null, risk_level: pred?.risk_level ?? null }
    }),
  [storeStudents, predictions])

  // Load from DB on mount
  useEffect(() => {
    // Load interventions
    interventionsApi.list()
      .then(d => { setInterventions(d.interventions || []); setLoading(false) })
      .catch(() => { setLoading(false) })

    // Load students if store is empty
    if (storeStudents.length === 0) {
      analyticsApi.getStudents()
        .then(d => setStoreStudents(d.students || []))
        .catch(() => {})
    }
  }, [])

  // When student is selected in form, auto-fill name and risk_before
  function handleStudentSelect(studentId) {
    const s = enrichedStudents.find(s => s.id === studentId)
    if (!s) return
    setForm(p => ({
      ...p,
      student_id:   s.id,
      student_name: s.name,
      risk_before:  s.dropout_probability != null ? s.dropout_probability.toFixed(1) : '',
    }))
  }

  // Create intervention
  async function handleCreate(e) {
    e.preventDefault()
    if (!form.student_id) { toast.error('Please select a student'); return }
    if (!form.description.trim()) { toast.error('Please enter a description'); return }
    setActing('create')
    try {
      const payload = {
        ...form,
        risk_before: form.risk_before !== '' ? parseFloat(form.risk_before) : null,
      }
      const iv = await interventionsApi.create(payload)
      addIntervention(iv)
      toast.success(`Intervention logged for ${form.student_name}`)
      setShowForm(false)
      setForm(EMPTY_FORM)
    } catch (err) {
      // Demo fallback
      const mock = {
        ...form,
        id: 'i' + Date.now(),
        status: 'planned',
        risk_before: form.risk_before !== '' ? parseFloat(form.risk_before) : null,
        risk_after: null, started_at: null, completed_at: null,
        outcome_notes: null, created_at: new Date().toISOString(),
      }
      addIntervention(mock)
      toast.success('Intervention logged (demo)', { icon: '🔌' })
      setShowForm(false)
      setForm(EMPTY_FORM)
    } finally {
      setActing(null)
    }
  }

  // Start intervention
  async function handleStart(iv) {
    setActing(iv.id)
    try {
      await interventionsApi.update(iv.id, { status: 'ongoing' })
      updateIntervention(iv.id, { status: 'ongoing', started_at: new Date().toISOString() })
      toast.success(`${iv.student_name}'s intervention started`)
    } catch {
      updateIntervention(iv.id, { status: 'ongoing', started_at: new Date().toISOString() })
      toast.success('Started (demo)', { icon: '🔌' })
    } finally {
      setActing(null)
    }
  }

  // After outcome modal saves
  function handleOutcomeSave(updated) {
    updateIntervention(updated.id, updated)
    setCompleting(null)
  }

  // Delete
  async function handleDelete(id) {
    setActing(id)
    try { await interventionsApi.delete(id) } catch {}
    removeIntervention(id)
    toast.success('Intervention removed')
    setActing(null)
  }

  // Filtered list
  const filtered = useMemo(() => {
    const q = search.toLowerCase()
    return interventions.filter(iv => {
      const matchFilter = filter === 'all' || iv.status === filter
      const matchSearch = !q || iv.student_name?.toLowerCase().includes(q) || iv.description?.toLowerCase().includes(q)
      return matchFilter && matchSearch
    })
  }, [interventions, filter, search])

  const ongoing   = interventions.filter(i => i.status === 'ongoing').length
  const completed = interventions.filter(i => i.status === 'completed').length
  const reduced   = interventions.filter(i => i.risk_after != null && i.risk_before != null && i.risk_after < i.risk_before).length

  return (
    <div className="space-y-5 animate-fade-in">

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="font-display text-2xl text-slate-900 dark:text-white">Intervention Tracking</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Record, monitor and evaluate interventions — saved directly to Supabase
          </p>
        </div>
        <button onClick={() => setShowForm(true)} className="btn-primary gap-1.5 text-sm">
          <Plus className="w-4 h-4" /> Log Intervention
        </button>
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-4 gap-4">
        {[
          ['Total',        interventions.length, '',                                    ''],
          ['Ongoing',      ongoing,              'bg-blue-50 dark:bg-blue-900/20',     'text-blue-700 dark:text-blue-300'],
          ['Completed',    completed,            'bg-emerald-50 dark:bg-emerald-900/20','text-emerald-700 dark:text-emerald-300'],
          ['Risk Reduced', reduced,              'bg-purple-50 dark:bg-purple-900/20', 'text-purple-700 dark:text-purple-400'],
        ].map(([l, v, bg, c]) => (
          <div key={l} className={cn('card p-4', bg)}>
            <p className={cn('text-2xl font-bold font-display', c || 'text-slate-800 dark:text-slate-200')}>{v}</p>
            <p className="text-xs text-slate-400 mt-1">{l}</p>
          </div>
        ))}
      </div>

      {/* Outcome modal */}
      {completing && (
        <OutcomeModal
          iv={completing}
          onSave={handleOutcomeSave}
          onClose={() => setCompleting(null)}
        />
      )}

      {/* Create modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl w-full max-w-lg border border-slate-200 dark:border-slate-700 max-h-[90vh] flex flex-col">
            <div className="p-5 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center flex-shrink-0">
              <p className="font-semibold text-slate-800 dark:text-slate-200">Log New Intervention</p>
              <button onClick={() => setShowForm(false)}><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-4 overflow-y-auto flex-1">

              {/* Student selector — from DB */}
              <div>
                <label className="label">Select Student</label>
                {enrichedStudents.length > 0 ? (
                  <select
                    className="input"
                    value={form.student_id}
                    onChange={e => handleStudentSelect(e.target.value)}
                    required
                  >
                    <option value="">— Choose a student —</option>
                    {enrichedStudents.map(s => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                        {s.risk_level ? ` — ${s.risk_level} Risk` : ''}
                        {s.dropout_probability != null ? ` (${s.dropout_probability.toFixed(1)}%)` : ''}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-50 dark:bg-amber-900/10 border border-amber-100 dark:border-amber-800">
                    <AlertCircle className="w-4 h-4 text-amber-500 flex-shrink-0" />
                    <p className="text-xs text-amber-700 dark:text-amber-400">No students loaded. Go to Students page first.</p>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Intervention Type</label>
                  <select className="input" value={form.intervention_type} onChange={e => setForm(p => ({ ...p, intervention_type: e.target.value }))}>
                    {IV_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Risk Before (%)</label>
                  <input
                    type="number" className="input" min="0" max="100" step="0.1"
                    value={form.risk_before}
                    onChange={e => setForm(p => ({ ...p, risk_before: e.target.value }))}
                    placeholder="Auto-filled from prediction"
                  />
                </div>
              </div>

              <div>
                <label className="label">Description</label>
                <textarea
                  className="input min-h-[80px] resize-none" required
                  value={form.description}
                  onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
                  placeholder="Describe the intervention plan…"
                />
              </div>

              <div>
                <label className="label">Assigned To <span className="text-slate-400 font-normal">— optional</span></label>
                <input
                  className="input" value={form.assigned_to}
                  onChange={e => setForm(p => ({ ...p, assigned_to: e.target.value }))}
                  placeholder="Teacher / counsellor name"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowForm(false)} className="btn-secondary text-sm">Cancel</button>
                <button type="submit" disabled={acting === 'create'} className="btn-primary text-sm gap-1.5">
                  {acting === 'create' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                  {acting === 'create' ? 'Saving…' : 'Log Intervention'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Filter + Search bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-700 rounded-lg p-1">
          {['all', 'planned', 'ongoing', 'completed'].map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                'text-xs px-3 py-1.5 rounded-md capitalize transition-all',
                filter === f
                  ? 'bg-white dark:bg-slate-600 shadow-sm font-medium text-slate-800 dark:text-slate-100'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
              )}
            >
              {f}
            </button>
          ))}
        </div>
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
          <input
            className="input pl-8 h-8 text-xs w-full"
            placeholder="Search student or description…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <span className="text-xs text-slate-400">{filtered.length} record{filtered.length !== 1 ? 's' : ''}</span>
      </div>

      {/* Intervention list */}
      <div className="card overflow-hidden">
        <div className="p-4 border-b border-slate-100 dark:border-slate-700">
          <p className="section-title">Intervention Log</p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16 gap-3 text-slate-400">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-sm">Loading from database…</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center text-slate-400 text-sm">
            {interventions.length === 0
              ? 'No interventions logged yet. Click "Log Intervention" to start.'
              : 'No interventions match your filters.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-50 dark:divide-slate-700/50">
            {filtered.map(iv => {
              const cfg   = STATUS_CFG[iv.status] || STATUS_CFG.planned
              const delta = iv.risk_before != null && iv.risk_after != null ? iv.risk_after - iv.risk_before : null
              const typeLabel = IV_TYPES.find(t => t.value === iv.intervention_type)?.label ?? iv.intervention_type

              return (
                <div key={iv.id} className="p-4 flex items-start gap-4 hover:bg-slate-50/50 dark:hover:bg-slate-700/10 transition-colors">

                  {/* Avatar */}
                  <div className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-700 flex items-center justify-center flex-shrink-0">
                    <span className="text-sm font-bold text-slate-600 dark:text-slate-300">
                      {iv.student_name?.charAt(0)?.toUpperCase()}
                    </span>
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">{iv.student_name}</span>
                      <span className={cn('inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full', cfg.cls)}>
                        <span className={cn('w-1.5 h-1.5 rounded-full', cfg.dot)} />
                        {cfg.label}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-medium">
                        {typeLabel}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 mb-1.5">{iv.description}</p>

                    <div className="flex flex-wrap gap-3 text-[10px] text-slate-400">
                      {iv.assigned_to && <span>👤 {iv.assigned_to}</span>}
                      {iv.risk_before != null && (
                        <span>Risk before: <strong className="text-red-500">{iv.risk_before}%</strong></span>
                      )}
                      {iv.risk_after != null && delta != null && (
                        <span>
                          After: <strong className={cn(delta < 0 ? 'text-emerald-500' : 'text-red-500')}>
                            {iv.risk_after}% ({delta > 0 ? '+' : ''}{delta.toFixed(1)}%)
                          </strong>
                        </span>
                      )}
                      {iv.outcome_notes && (
                        <span className="text-emerald-600 dark:text-emerald-400">✓ {iv.outcome_notes}</span>
                      )}
                      <span className="text-slate-300 dark:text-slate-600">
                        {new Date(iv.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' })}
                      </span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    {iv.status === 'planned' && (
                      <button
                        onClick={() => handleStart(iv)}
                        disabled={acting === iv.id}
                        className="text-xs px-2.5 py-1 rounded-md bg-blue-50 text-blue-600 hover:bg-blue-100 dark:bg-blue-900/20 dark:text-blue-400 transition-colors font-medium"
                      >
                        {acting === iv.id ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Start'}
                      </button>
                    )}
                    {iv.status === 'ongoing' && (
                      <button
                        onClick={() => setCompleting(iv)}
                        className="text-xs px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-600 hover:bg-emerald-100 dark:bg-emerald-900/20 dark:text-emerald-400 transition-colors font-medium"
                      >
                        Complete
                      </button>
                    )}
                    <button
                      onClick={() => handleDelete(iv.id)}
                      disabled={acting === iv.id}
                      className="p-1.5 rounded-md text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                      title="Delete intervention"
                    >
                      {acting === iv.id
                        ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        : <Trash2 className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

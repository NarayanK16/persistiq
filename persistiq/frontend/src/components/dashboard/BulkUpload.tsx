// @ts-nocheck
// frontend/src/components/dashboard/BulkUpload.tsx  — NEW FILE
//
// How to wire it up in DashboardPage.tsx:
//   1. import BulkUpload from '../components/dashboard/BulkUpload'
//   2. Add  bulk: <BulkUpload />  to the tabContent object
//   3. Add  { id:'bulk', label:'Bulk Upload', icon:Upload, roles:['teacher','admin'] }
//      to the CORE group in Sidebar.tsx

import { useState, useRef, useCallback } from 'react'
import {
  Upload, FileText, Download, Loader2, X,
  CheckCircle, AlertCircle, BarChart2,
} from 'lucide-react'
import { cn } from '../../lib/utils'
import { useAuthStore } from '../../store'
import toast from 'react-hot-toast'

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000'

const RISK_COLOR = {
  High:   'text-red-600 dark:text-red-400',
  Medium: 'text-amber-600 dark:text-amber-400',
  Low:    'text-emerald-600 dark:text-emerald-400',
}
const RISK_ROW_BG = {
  High:   'bg-red-50/60 dark:bg-red-900/5',
  Medium: 'bg-amber-50/60 dark:bg-amber-900/5',
  Low:    '',
}

// ── Template download ──────────────────────────────────────────────────────────

function downloadTemplate() {
  const headers = [
    'name', 'age', 'grade', 'gender',
    'attendance_rate', 'exam_score', 'assignment_completion',
    'participation_score', 'num_absences', 'failed_subjects',
    'socioeconomic_index', 'distance_from_school', 'study_hours_per_week',
  ]
  const examples = [
    ['Priya Sharma',  '16', '10th', 'Female', '42', '38', '35', '40', '48', '3', '22', '18.5', '4'],
    ['Rohan Gupta',   '15', '9th',  'Male',   '88', '82', '90', '85', '8',  '0', '75', '4.5',  '18'],
    ['Deepa Krishnan','15', '9th',  'Female', '62', '55', '60', '58', '28', '1', '48', '8',    '9'],
  ]
  const csv = [headers, ...examples].map(r => r.join(',')).join('\n')
  const a = Object.assign(document.createElement('a'), {
    href:     URL.createObjectURL(new Blob([csv], { type: 'text/csv' })),
    download: 'persistiq_bulk_template.csv',
  })
  a.click()
  URL.revokeObjectURL(a.href)
}

// ── Results CSV export ─────────────────────────────────────────────────────────

function exportResults(results) {
  const rows = results.map(r =>
    [r.row, r.name, r.risk_level, r.probability, r.engagement, r.saved_to_db ? 'yes' : 'no'].join(',')
  )
  const csv = ['row,name,risk_level,dropout_probability,engagement,saved_to_db', ...rows].join('\n')
  const a = Object.assign(document.createElement('a'), {
    href:     URL.createObjectURL(new Blob([csv], { type: 'text/csv' })),
    download: 'bulk_predictions_results.csv',
  })
  a.click()
  URL.revokeObjectURL(a.href)
}

// ── Main component ─────────────────────────────────────────────────────────────

export default function BulkUpload() {
  const user         = useAuthStore(s => s.user)
  const [dragging,   setDragging]   = useState(false)
  const [file,       setFile]       = useState(null)
  const [uploading,  setUploading]  = useState(false)
  const [progress,   setProgress]   = useState(0)
  const [results,    setResults]    = useState(null)
  const inputRef     = useRef(null)

  // ── Drag & drop handlers ───────────────────────────────────────────────────

  const onDragOver  = useCallback(e => { e.preventDefault(); setDragging(true)  }, [])
  const onDragLeave = useCallback(e => { e.preventDefault(); setDragging(false) }, [])

  const onDrop = useCallback(e => {
    e.preventDefault()
    setDragging(false)
    const dropped = e.dataTransfer.files[0]
    if (!dropped) return
    if (!dropped.name.toLowerCase().endsWith('.csv')) {
      toast.error('Please drop a .csv file only')
      return
    }
    setFile(dropped)
    setResults(null)
  }, [])

  function onFileChange(e) {
    const picked = e.target.files?.[0]
    if (picked) { setFile(picked); setResults(null) }
    e.target.value = ''
  }

  // ── Upload & predict ───────────────────────────────────────────────────────

  async function runBulkPredict() {
    if (!file) return
    setUploading(true)
    setProgress(10)

    try {
      const form = new FormData()
      form.append('file', file)

      // Get JWT from localStorage (Zustand persists it there)
      let token = ''
      try {
        const raw = localStorage.getItem('persistiq-auth')
        token = raw ? (JSON.parse(raw)?.state?.user?.access_token ?? '') : ''
      } catch {}

      setProgress(30)

      const res = await fetch(`${API_BASE}/bulk/predict`, {
        method:  'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body:    form,
      })

      setProgress(80)

      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.detail || `Server returned ${res.status}`)
      }

      const data = await res.json()
      setProgress(100)
      setResults(data)

      const { processed, errors, summary } = data
      toast.success(
        `✅ ${processed} predictions complete · 🔴 ${summary.high} high · 🟡 ${summary.medium} medium · 🟢 ${summary.low} low`,
        { duration: 6000 }
      )
      if (errors > 0) {
        toast.error(`${errors} rows had errors — see details below`, { duration: 5000 })
      }

    } catch (err) {
      console.error('Bulk upload error:', err)
      
      // ── Offline demo fallback ────────────────────────────────────────────────
      if (err.message?.includes('fetch') || err.message?.includes('NetworkError') || err.message?.includes('Failed to fetch')) {
        toast('API offline — showing demo predictions', { icon: '🔌' })
        const DEMO = [
          { row:2, name:'Priya Sharma',   risk_level:'High',   risk_badge:'🔴 High Risk',   probability:84.2, engagement:38.8, saved_to_db:false },
          { row:3, name:'Rohan Gupta',    risk_level:'Low',    risk_badge:'🟢 Low Risk',    probability:12.4, engagement:86.2, saved_to_db:false },
          { row:4, name:'Deepa Krishnan', risk_level:'Medium', risk_badge:'🟡 Medium Risk', probability:52.3, engagement:59.8, saved_to_db:false },
          { row:5, name:'Rahul Mehta',    risk_level:'High',   risk_badge:'🔴 High Risk',   probability:78.1, engagement:43.1, saved_to_db:false },
          { row:6, name:'Sneha Iyer',     risk_level:'Low',    risk_badge:'🟢 Low Risk',    probability:8.1,  engagement:91.5, saved_to_db:false },
        ]
        setResults({ processed:5, errors:0, error_details:[], results:DEMO, summary:{ high:2, medium:1, low:2, saved:0 } })
      } else {
        // Show detailed error
        const errorMsg = err.message || 'Upload failed. Check your CSV format.'
        toast.error(`Upload failed: ${errorMsg}`, { duration: 8000 })
      }
    } finally {
      setUploading(false)
      setTimeout(() => setProgress(0), 800)
    }
  }

  function reset() {
    setFile(null)
    setResults(null)
    setProgress(0)
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-5 animate-fade-in">

      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-display text-2xl text-slate-900 dark:text-white">Bulk Prediction Upload</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Drag a CSV file → run ML predictions for all rows → results saved to Supabase
          </p>
        </div>
        <button onClick={downloadTemplate} className="btn-secondary gap-1.5 text-xs flex-shrink-0">
          <Download className="w-3.5 h-3.5" /> Download Template
        </button>
      </div>

      {/* Drop zone — only shown when no file selected */}
      {!file && (
        <div
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
          onClick={() => inputRef.current?.click()}
          className={cn(
            'relative border-2 border-dashed rounded-2xl p-16 text-center cursor-pointer',
            'transition-all duration-200 select-none',
            dragging
              ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 scale-[1.02] shadow-lg'
              : 'border-slate-200 dark:border-slate-700 hover:border-blue-400 hover:bg-slate-50/60 dark:hover:bg-slate-700/20',
          )}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".csv"
            className="hidden"
            onChange={onFileChange}
          />
          <Upload
            className={cn(
              'w-12 h-12 mx-auto mb-4 transition-colors',
              dragging ? 'text-blue-500' : 'text-slate-300 dark:text-slate-600',
            )}
          />
          <p className="text-base font-semibold text-slate-600 dark:text-slate-300 mb-1">
            {dragging ? '🎯 Drop it here!' : 'Drag & drop your CSV file here'}
          </p>
          <p className="text-sm text-slate-400">or click to browse — .csv files only</p>
          <div className="mt-5 inline-flex flex-wrap justify-center gap-1.5">
            {['attendance_rate', 'exam_score', 'assignment_completion', 'participation_score', 'num_absences', 'age'].map(col => (
              <span key={col} className="text-[10px] font-mono bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 px-2 py-0.5 rounded">
                {col}
              </span>
            ))}
          </div>
          <p className="text-[10px] text-slate-300 dark:text-slate-500 mt-2">Required columns shown above · optional: name, grade, gender, socioeconomic_index…</p>
        </div>
      )}

      {/* File selected — ready to upload */}
      {file && !results && (
        <div className="card p-5 flex items-center gap-4 animate-slide-up">
          <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center flex-shrink-0">
            <FileText className="w-5 h-5 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">{file.name}</p>
            <p className="text-xs text-slate-400 mt-0.5">{(file.size / 1024).toFixed(1)} KB · ready to process</p>
            {uploading && (
              <div className="mt-2 h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-500 rounded-full transition-all duration-500"
                  style={{ width: `${progress}%` }}
                />
              </div>
            )}
          </div>
          <div className="flex gap-2 flex-shrink-0">
            {!uploading && (
              <button onClick={reset} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={runBulkPredict}
              disabled={uploading}
              className="btn-primary gap-2"
            >
              {uploading
                ? <Loader2 className="w-4 h-4 animate-spin" />
                : <Upload className="w-4 h-4" />}
              {uploading ? `Processing… ${progress}%` : 'Run Bulk Predictions'}
            </button>
          </div>
        </div>
      )}

      {/* Results */}
      {results && (
        <div className="space-y-4 animate-slide-up">

          {/* Summary stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Processed',  value: results.processed,        color: '' },
              { label: 'High Risk',  value: results.summary.high,     color: 'text-red-600 dark:text-red-400' },
              { label: 'Medium Risk',value: results.summary.medium,   color: 'text-amber-600 dark:text-amber-400' },
              { label: 'Low Risk',   value: results.summary.low,      color: 'text-emerald-600 dark:text-emerald-400' },
            ].map(s => (
              <div key={s.label} className="card p-4">
                <p className={cn('text-2xl font-bold font-display', s.color || 'text-slate-800 dark:text-slate-200')}>
                  {s.value}
                </p>
                <p className="text-xs text-slate-400 mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>

          {/* Saved to DB notice */}
          {results.summary.saved > 0 && (
            <div className="rounded-xl border border-emerald-100 dark:border-emerald-900/40 bg-emerald-50 dark:bg-emerald-900/10 px-4 py-3 flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-500 flex-shrink-0" />
              <p className="text-xs text-emerald-700 dark:text-emerald-300">
                {results.summary.saved} student{results.summary.saved !== 1 ? 's' : ''} and {results.summary.saved} prediction{results.summary.saved !== 1 ? 's' : ''} saved to Supabase.
              </p>
            </div>
          )}

          {/* Results table */}
          <div className="card overflow-hidden">
            <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between flex-wrap gap-3">
              <div>
                <p className="section-title">Prediction Results</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  {results.processed} predictions · {results.errors} errors
                </p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => exportResults(results.results)} className="btn-secondary gap-1.5 text-xs">
                  <Download className="w-3.5 h-3.5" /> Export CSV
                </button>
                <button onClick={reset} className="btn-secondary text-xs">
                  Upload Another
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">#</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Name</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Risk Level</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Dropout Prob</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Engagement</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Saved</th>
                  </tr>
                </thead>
                <tbody>
                  {results.results.map(r => (
                    <tr
                      key={r.row}
                      className={cn(
                        'border-b border-slate-50 dark:border-slate-700/50 transition-colors',
                        RISK_ROW_BG[r.risk_level],
                      )}
                    >
                      <td className="px-4 py-3 text-xs text-slate-400">{r.row}</td>
                      <td className="px-4 py-3 text-sm font-medium text-slate-800 dark:text-slate-200">{r.name}</td>
                      <td className="px-4 py-3 text-sm">{r.risk_badge}</td>
                      <td className={cn('px-4 py-3 text-sm font-bold font-mono', RISK_COLOR[r.risk_level])}>
                        {r.probability.toFixed(1)}%
                      </td>
                      <td className="px-4 py-3 text-sm font-mono text-slate-600 dark:text-slate-300">
                        {r.engagement.toFixed(1)}
                      </td>
                      <td className="px-4 py-3">
                        {r.saved_to_db
                          ? <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                          : <span className="text-[10px] text-slate-400">—</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Error details */}
          {results.error_details?.length > 0 && (
            <div className="card p-4">
              <div className="flex items-center gap-2 mb-3">
                <AlertCircle className="w-4 h-4 text-red-500" />
                <p className="text-sm font-semibold text-red-700 dark:text-red-400">
                  {results.error_details.length} row{results.error_details.length !== 1 ? 's' : ''} failed
                </p>
              </div>
              <div className="space-y-1">
                {results.error_details.map((e, i) => (
                  <p key={i} className="text-xs text-slate-500 dark:text-slate-400 font-mono bg-slate-50 dark:bg-slate-700/30 px-3 py-1.5 rounded">
                    Row {e.row}: {e.error}
                  </p>
                ))}
              </div>
              <p className="text-xs text-slate-400 mt-3">
                Fix the errors in your CSV and re-upload. Download the template above to see the expected format.
              </p>
            </div>
          )}

        </div>
      )}
    </div>
  )
}

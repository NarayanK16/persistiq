// @ts-nocheck
import { useState } from 'react'
import { Download, FileText, Users, Building, ClipboardList, Loader2, CheckCircle } from 'lucide-react'
import { cn } from '../../lib/utils'
import { api } from '../../lib/api'
import toast from 'react-hot-toast'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import { saveAs } from 'file-saver'

// ── Report definitions ─────────────────────────────────────────────────────────
const REPORTS = [
  {
    id: 'student',
    icon: FileText,
    title: 'Individual Student Report',
    sub: 'Performance history, predictions, XAI explanations, interventions',
    color: 'bg-blue-50 dark:bg-blue-900/20 text-blue-600',
    formats: ['CSV', 'PDF'],
  },
  {
    id: 'class',
    icon: Users,
    title: 'Class / Cohort Report',
    sub: 'Risk distribution, top-risk list, trends, attendance & exam stats',
    color: 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600',
    formats: ['CSV', 'PDF'],
  },
  {
    id: 'institutional',
    icon: Building,
    title: 'Institutional Overview Report',
    sub: 'All departments, dropout trends, segment analysis, KPI summary',
    color: 'bg-purple-50 dark:bg-purple-900/20 text-purple-600',
    formats: ['PDF', 'CSV'],
  },
  {
    id: 'intervention',
    icon: ClipboardList,
    title: 'Intervention Effectiveness',
    sub: 'Actions taken, risk delta before/after, outcomes, recovery rate',
    color: 'bg-amber-50 dark:bg-amber-900/20 text-amber-600',
    formats: ['CSV', 'PDF'],
  },
]

// ── CSV helpers ────────────────────────────────────────────────────────────────
function toCSV(headers, rows) {
  const escape = (v) => {
    const s = String(v ?? '')
    return s.includes(',') || s.includes('"') || s.includes('\n')
      ? `"${s.replace(/"/g, '""')}"`
      : s
  }
  return [headers.join(','), ...rows.map(r => r.map(escape).join(','))].join('\n')
}

// ── Download helpers ───────────────────────────────────────────────────────────

// Save a CSV string as a .csv file
function downloadCSV(csv: string, filename: string) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  saveAs(blob, filename)
}

// Save a jsPDF document as a .pdf file
function savePDF(doc: any, filename: string) {
  const blob = doc.output('blob')
  saveAs(blob, filename)
}

// ── Data fetchers ──────────────────────────────────────────────────────────────
async function fetchStudents() {
  try {
    const { data } = await api.get('/analytics/students')
    return data.students || []
  } catch {
    return []
  }
}

// Fetches predictions for ALL students:
// 1. Gets cached recent_predictions from analytics
// 2. For any student not covered, runs batch prediction so no row shows N/A
async function fetchAllPredictions(students: any[]) {
  let predictions: any[] = []

  // Step 1: get whatever cached predictions exist
  try {
    const { data } = await api.get('/analytics')
    predictions = data.recent_predictions || []
  } catch {}

  // Step 2: find students that have no prediction yet
  const predictedIds = new Set(predictions.map((p: any) => p.student_id))
  const unpredicted = students
    .filter(s => !predictedIds.has(s.id))
    .map(s => ({
      student_id: s.id,
      name: s.name || "Unknown",
      age: s.age ?? 18,
      attendance_rate: s.attendance_rate ?? 50,
      exam_score: s.exam_score ?? 50,
      assignment_completion: s.assignment_completion ?? 50,
      participation_score: s.participation_score ?? 50,
      num_absences: s.num_absences ?? 0,
      failed_subjects: s.failed_subjects ?? 0,
      socioeconomic_index: s.socioeconomic_index ?? 50,
      distance_from_school: s.distance_from_school ?? 5,
      study_hours_per_week: s.study_hours_per_week ?? 10
    }))

  // Step 3: run batch prediction for those students
  if (unpredicted.length > 0) {
    try {
      // Chunk it if > 500 to prevent API limits, though batch handles up to 500.
      const { data } = await api.post('/predict/batch', { students: unpredicted })
      const newPreds = data.predictions || []
      predictions = [...predictions, ...newPreds]
    } catch (e) {
      console.error("Batch prediction failed:", e)
      // If batch fails, predictions stay as-is (partial N/A is better than crashing)
    }
  }

  return predictions
}

async function fetchInterventions() {
  try {
    const { data } = await api.get('/interventions')
    return data.interventions || []
  } catch {
    return []
  }
}

async function fetchCohorts() {
  try {
    const { data } = await api.get('/analytics/cohorts/live')
    return data.cohorts || []
  } catch {
    return []
  }
}

// ── PDF header ─────────────────────────────────────────────────────────────────
function addPDFHeader(doc, title, subtitle) {
  // Blue header bar
  doc.setFillColor(37, 99, 235)
  doc.rect(0, 0, 210, 22, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(14)
  doc.setFont('helvetica', 'bold')
  doc.text('PersistIQ', 14, 10)
  doc.setFontSize(8)
  doc.setFont('helvetica', 'normal')
  doc.text('AI-Powered Student Retention Intelligence', 14, 16)

  // Title
  doc.setTextColor(30, 41, 59)
  doc.setFontSize(16)
  doc.setFont('helvetica', 'bold')
  doc.text(title, 14, 34)

  doc.setFontSize(9)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(100, 116, 139)
  doc.text(subtitle, 14, 41)
  doc.text(`Generated: ${new Date().toLocaleString('en-IN')}`, 14, 47)

  doc.setDrawColor(226, 232, 240)
  doc.line(14, 50, 196, 50)
  return 56  // y start
}

// ── Generate functions ─────────────────────────────────────────────────────────

async function generateStudentCSV(students, predictions) {
  const predMap = {}
  predictions.forEach(p => { if (p.student_id) predMap[p.student_id] = p })

  const headers = [
    'Name', 'Age', 'Grade', 'Gender',
    'Attendance %', 'Exam Score', 'Assignments %', 'Participation',
    'Absences', 'Study Hrs/Wk', 'Failed Subjects',
    'Risk Level', 'Dropout Prob %', 'Engagement Score', 'Risk Badge'
  ]
  const rows = students.map(s => {
    const p = predMap[s.id] || {}
    return [
      s.name, s.age, s.grade, s.gender,
      s.attendance_rate, s.exam_score, s.assignment_completion, s.participation_score,
      s.num_absences, s.study_hours_per_week, s.failed_subjects,
      p.risk_level || 'N/A',
      p.dropout_probability != null ? p.dropout_probability.toFixed(1) : 'N/A',
      p.engagement_score != null ? p.engagement_score.toFixed(1) : 'N/A',
      p.risk_badge || 'N/A',
    ]
  })
  const csv = toCSV(headers, rows)
  downloadCSV(csv, `PersistIQ_Student_Report_${Date.now()}.csv`)
}

async function generateStudentPDF(students, predictions) {
  const doc = new jsPDF({ orientation: 'landscape' })
  const predMap = {}
  predictions.forEach(p => { if (p.student_id) predMap[p.student_id] = p })

  let y = addPDFHeader(doc, 'Individual Student Report', `${students.length} students · Full performance & risk data`)

  autoTable(doc, {
    startY: y,
    head: [['Name', 'Grade', 'Attendance', 'Exam', 'Assignments', 'Absences', 'Study Hrs', 'Risk Level', 'Dropout %', 'Engagement']],
    body: students.map(s => {
      const p = predMap[s.id] || {}
      return [
        s.name, s.grade || '—',
        `${s.attendance_rate ?? 0}%`, s.exam_score ?? 0,
        `${s.assignment_completion ?? 0}%`, s.num_absences ?? 0,
        s.study_hours_per_week ?? 0,
        p.risk_level || '—',
        p.dropout_probability != null ? `${p.dropout_probability.toFixed(1)}%` : '—',
        p.engagement_score != null ? p.engagement_score.toFixed(1) : '—',
      ]
    }),
    styles: { fontSize: 7.5, cellPadding: 2 },
    headStyles: { fillColor: [37, 99, 235], textColor: 255, fontStyle: 'bold', fontSize: 8 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 7) {
        const val = data.cell.text[0]
        if (val === 'High')   data.cell.styles.textColor = [220, 38, 38]
        if (val === 'Medium') data.cell.styles.textColor = [217, 119, 6]
        if (val === 'Low')    data.cell.styles.textColor = [22, 163, 74]
      }
    },
    margin: { left: 14, right: 14 },
  })

  savePDF(doc, `PersistIQ_Student_Report_${Date.now()}.pdf`)
}

async function generateClassCSV(cohorts, students) {
  const headers = ['Cohort', 'Total Students', 'High Risk', 'Medium Risk', 'Low Risk', 'Avg Attendance %', 'Avg Exam Score', 'Avg Engagement', 'Dropout Risk %']
  const rows = cohorts.map(c => [
    c.cohort_name, c.total_students, c.high_risk, c.medium_risk, c.low_risk,
    c.avg_attendance, c.avg_exam_score, c.avg_engagement, c.dropout_risk_pct,
  ])
  const csv = toCSV(headers, rows)
  downloadCSV(csv, `PersistIQ_Class_Report_${Date.now()}.csv`)
}

async function generateClassPDF(cohorts) {
  const doc = new jsPDF()
  let y = addPDFHeader(doc, 'Class / Cohort Report', `${cohorts.length} cohorts · Risk distribution & performance comparison`)

  autoTable(doc, {
    startY: y,
    head: [['Cohort', 'Students', 'High Risk', 'Medium', 'Low', 'Avg Attendance', 'Avg Exam', 'Avg Engagement', 'Dropout Risk %']],
    body: cohorts.map(c => [
      c.cohort_name, c.total_students, c.high_risk, c.medium_risk, c.low_risk,
      `${c.avg_attendance}%`, c.avg_exam_score, c.avg_engagement, `${c.dropout_risk_pct}%`,
    ]),
    styles: { fontSize: 8.5, cellPadding: 3 },
    headStyles: { fillColor: [22, 163, 74], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [240, 253, 244] },
    margin: { left: 14, right: 14 },
  })

  savePDF(doc, `PersistIQ_Class_Report_${Date.now()}.pdf`)
}

async function generateInstitutionalCSV(students, cohorts) {
  const total = students.length
  const high  = cohorts.reduce((s, c) => s + c.high_risk, 0)
  const med   = cohorts.reduce((s, c) => s + c.medium_risk, 0)
  const low   = cohorts.reduce((s, c) => s + c.low_risk, 0)
  const avgAtt  = (students.reduce((s, st) => s + (st.attendance_rate || 0), 0) / (total || 1)).toFixed(1)
  const avgExam = (students.reduce((s, st) => s + (st.exam_score || 0), 0) / (total || 1)).toFixed(1)

  const summary = toCSV(
    ['Metric', 'Value'],
    [
      ['Total Students', total],
      ['High Risk', high], ['Medium Risk', med], ['Low Risk', low],
      ['Avg Attendance %', avgAtt], ['Avg Exam Score', avgExam],
      ['High Risk %', ((high / (total || 1)) * 100).toFixed(1)],
      ['Generated At', new Date().toISOString()],
    ]
  )
  downloadCSV(summary, `PersistIQ_Institutional_Report_${Date.now()}.csv`)
}

async function generateInstitutionalPDF(students, cohorts) {
  const doc   = new jsPDF()
  const total = students.length
  const high  = cohorts.reduce((s, c) => s + c.high_risk, 0)
  const med   = cohorts.reduce((s, c) => s + c.medium_risk, 0)
  const low   = cohorts.reduce((s, c) => s + c.low_risk, 0)
  const avgAtt  = (students.reduce((s, st) => s + (st.attendance_rate || 0), 0) / (total || 1)).toFixed(1)
  const avgExam = (students.reduce((s, st) => s + (st.exam_score || 0), 0) / (total || 1)).toFixed(1)

  let y = addPDFHeader(doc, 'Institutional Overview Report', 'KPI summary across all cohorts and departments')

  // KPI boxes
  const kpis = [
    { label: 'Total Students', value: total },
    { label: 'High Risk',      value: high },
    { label: 'Avg Attendance', value: `${avgAtt}%` },
    { label: 'Avg Exam Score', value: avgExam },
  ]
  const boxW = 42, boxH = 16, gap = 4, startX = 14
  kpis.forEach((k, i) => {
    const x = startX + i * (boxW + gap)
    doc.setFillColor(248, 250, 252)
    doc.roundedRect(x, y, boxW, boxH, 2, 2, 'F')
    doc.setTextColor(30, 41, 59)
    doc.setFontSize(13)
    doc.setFont('helvetica', 'bold')
    doc.text(String(k.value), x + boxW / 2, y + 8, { align: 'center' })
    doc.setFontSize(7)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(100, 116, 139)
    doc.text(k.label, x + boxW / 2, y + 14, { align: 'center' })
  })
  y += boxH + 8

  autoTable(doc, {
    startY: y,
    head: [['Cohort', 'Students', 'High Risk', 'Med Risk', 'Low Risk', 'Avg Attendance', 'Avg Exam', 'Dropout %']],
    body: cohorts.map(c => [
      c.cohort_name, c.total_students, c.high_risk, c.medium_risk, c.low_risk,
      `${c.avg_attendance}%`, c.avg_exam_score, `${c.dropout_risk_pct}%`,
    ]),
    styles: { fontSize: 8.5, cellPadding: 3 },
    headStyles: { fillColor: [124, 58, 237], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [245, 243, 255] },
    margin: { left: 14, right: 14 },
  })

  savePDF(doc, `PersistIQ_Institutional_Report_${Date.now()}.pdf`)
}

async function generateInterventionCSV(interventions) {
  const headers = ['Student', 'Type', 'Status', 'Description', 'Assigned To', 'Risk Before', 'Risk After', 'Started', 'Completed', 'Outcome']
  const rows = interventions.map(i => [
    i.student_name || '—', i.intervention_type, i.status, i.description,
    i.assigned_to || '—', i.risk_before ?? '—', i.risk_after ?? '—',
    i.started_at   ? new Date(i.started_at).toLocaleDateString('en-IN')   : '—',
    i.completed_at ? new Date(i.completed_at).toLocaleDateString('en-IN') : '—',
    i.outcome_notes || '—',
  ])
  const csv = toCSV(headers, rows)
  downloadCSV(csv, `PersistIQ_Intervention_Report_${Date.now()}.csv`)
}

async function generateInterventionPDF(interventions) {
  const doc = new jsPDF({ orientation: 'landscape' })
  let y = addPDFHeader(doc, 'Intervention Effectiveness Report', `${interventions.length} interventions · outcomes, risk delta, recovery`)

  autoTable(doc, {
    startY: y,
    head: [['Student', 'Type', 'Status', 'Risk Before', 'Risk After', 'Delta', 'Started', 'Outcome Notes']],
    body: interventions.map(i => {
      const delta = i.risk_before != null && i.risk_after != null
        ? `${(i.risk_after - i.risk_before).toFixed(1)}%` : '—'
      return [
        i.student_name || '—', i.intervention_type, i.status,
        i.risk_before != null ? `${i.risk_before}%` : '—',
        i.risk_after  != null ? `${i.risk_after}%`  : '—',
        delta,
        i.started_at ? new Date(i.started_at).toLocaleDateString('en-IN') : '—',
        (i.outcome_notes || '').slice(0, 50),
      ]
    }),
    styles: { fontSize: 7.5, cellPadding: 2 },
    headStyles: { fillColor: [217, 119, 6], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [255, 251, 235] },
    margin: { left: 14, right: 14 },
  })

  savePDF(doc, `PersistIQ_Intervention_Report_${Date.now()}.pdf`)
}

// ── Main component ─────────────────────────────────────────────────────────────
export default function ReportGenerator() {
  const [generating, setGenerating] = useState(null)
  const [format, setFormat]         = useState({})
  const [history, setHistory]       = useState([])

  async function generate(id) {
    const rep = REPORTS.find(r => r.id === id)
    const fmt = format[id] || rep.formats[0]
    setGenerating(id)

    try {
      let students = [], predictions = [], cohorts = [], interventions = []

      // Fetch needed data per report type
      if (id === 'student' || id === 'institutional') {
        // Must fetch students first so fetchAllPredictions can run batch for missing ones
        students     = await fetchStudents()
        predictions  = await fetchAllPredictions(students)
      }
      if (id === 'class' || id === 'institutional') {
        cohorts = await fetchCohorts()
        if (!students.length) students = await fetchStudents()
      }
      if (id === 'intervention') {
        interventions = await fetchInterventions()
      }

      // Generate & download
      if (id === 'student') {
        fmt === 'CSV'
          ? await generateStudentCSV(students, predictions)
          : await generateStudentPDF(students, predictions)
      } else if (id === 'class') {
        fmt === 'CSV'
          ? await generateClassCSV(cohorts, students)
          : await generateClassPDF(cohorts)
      } else if (id === 'institutional') {
        fmt === 'CSV'
          ? await generateInstitutionalCSV(students, cohorts)
          : await generateInstitutionalPDF(students, cohorts)
      } else if (id === 'intervention') {
        fmt === 'CSV'
          ? await generateInterventionCSV(interventions)
          : await generateInterventionPDF(interventions)
      }

      // Add to local history
      setHistory(prev => [{
        type: rep.title, format: fmt,
        by: 'admin', date: new Date().toLocaleString('en-IN'),
      }, ...prev.slice(0, 9)])

      toast.success(`✅ ${rep.title} downloaded as ${fmt}!`, { duration: 4000 })
    } catch (err) {
      console.error(err)
      toast.error(`Failed to generate report: ${err.message}`)
    } finally {
      setGenerating(null)
    }
  }

  return (
    <div className="space-y-5 animate-fade-in">
      <div>
        <h1 className="font-display text-2xl text-slate-900 dark:text-white">Report Generator</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Generate real PDF/CSV reports from live Supabase data — downloads instantly to your device
        </p>
      </div>

      <div className="grid grid-cols-2 gap-5">
        {/* Left — report cards */}
        <div className="space-y-3">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">Available Reports</p>
          {REPORTS.map(r => {
            const Icon  = r.icon
            const isGen = generating === r.id
            const fmt   = format[r.id] || r.formats[0]
            return (
              <div key={r.id} className="card p-4 flex items-center gap-4">
                <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0', r.color)}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">{r.title}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{r.sub}</p>
                  <div className="flex gap-1.5 mt-2">
                    {r.formats.map(f => (
                      <button key={f} onClick={() => setFormat(p => ({ ...p, [r.id]: f }))}
                        className={cn(
                          'text-[10px] px-2 py-0.5 rounded border font-medium transition-all',
                          fmt === f
                            ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400'
                            : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-700',
                        )}>
                        {f}
                      </button>
                    ))}
                  </div>
                </div>
                <button
                  onClick={() => generate(r.id)}
                  disabled={!!generating}
                  className="btn-primary gap-1.5 text-xs flex-shrink-0 min-w-[110px] justify-center"
                >
                  {isGen
                    ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Generating…</>
                    : <><Download className="w-3.5 h-3.5" /> Generate {fmt}</>}
                </button>
              </div>
            )
          })}
        </div>

        {/* Right — history */}
        <div className="card p-5">
          <p className="section-title mb-4">Report History</p>
          {history.length === 0 ? (
            <div className="py-10 text-center text-slate-400 text-sm">
              <Download className="w-8 h-8 mx-auto mb-2 opacity-30" />
              No reports generated yet.<br />
              <span className="text-xs">Generated reports will appear here.</span>
            </div>
          ) : (
            <div className="space-y-1">
              <div className="grid grid-cols-3 gap-2 pb-2 border-b border-slate-100 dark:border-slate-700">
                {['Type', 'Format', 'Generated'].map(h => (
                  <p key={h} className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide">{h}</p>
                ))}
              </div>
              {history.map((h, i) => (
                <div key={i} className="grid grid-cols-3 gap-2 py-2.5 border-b border-slate-50 dark:border-slate-700/50 last:border-0 items-center">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle className="w-3 h-3 text-emerald-500 flex-shrink-0" />
                    <p className="text-xs text-slate-700 dark:text-slate-300 truncate">{h.type}</p>
                  </div>
                  <span className={cn('badge text-[10px] w-fit', h.format === 'PDF' ? 'badge-low' : 'badge-medium')}>
                    {h.format}
                  </span>
                  <p className="text-[10px] text-slate-400">{h.date}</p>
                </div>
              ))}
            </div>
          )}

          <div className="mt-5 p-4 rounded-xl bg-slate-50 dark:bg-slate-700/30 border border-slate-100 dark:border-slate-700">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">Report Contents Include</p>
            {[
              'Live data fetched from Supabase on every generate',
              'Student risk predictions and dropout probabilities',
              'Cohort comparison (attendance, exam, engagement)',
              'Intervention history and effectiveness metrics',
              'Branded PDF with tables, colors and KPI summary',
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-2 py-1 text-xs text-slate-500 dark:text-slate-400">
                <div className="w-1.5 h-1.5 rounded-full bg-blue-400 flex-shrink-0" />{item}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

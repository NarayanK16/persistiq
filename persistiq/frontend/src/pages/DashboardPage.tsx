// @ts-nocheck
// frontend/src/pages/DashboardPage.tsx  — REPLACE ENTIRE FILE

// ── ALL imports must be at the top — never inside the component ───────────────
import { useEffect, useState }    from 'react'
import { useNavigate }            from 'react-router-dom'
import toast                      from 'react-hot-toast'

// Stores
import {
  useAuthStore,
  useUIStore,
  useStudentsStore,
  useThemeStore,
  useAlertsStore,
} from '../store'

// API
import { analyticsApi, alertsApi } from '../lib/api'

// Alert notification hook — polls every 30s, shows toasts for new alerts
import { useAlertNotifications } from '../hooks/useAlertNotifications'

// ── Core dashboard components ─────────────────────────────────────────────────
import Sidebar             from '../components/dashboard/Sidebar'
import Topbar              from '../components/dashboard/Topbar'
import StatsCards          from '../components/dashboard/StatsCards'
import StudentTable        from '../components/dashboard/StudentTable'
import RiskPredictor       from '../components/dashboard/RiskPredictor'
import AdminPanel          from '../components/admin/AdminPanel'
import StudentDetailModal  from '../components/dashboard/StudentDetailModal'
import BulkUpload          from '../components/dashboard/BulkUpload'
import {
  RiskPieChart,
  PerformanceTrendChart,
  FeatureImportanceChart,
} from '../components/charts/Charts'

// ── v2 feature components ─────────────────────────────────────────────────────
import AlertsPanel          from '../components/alerts/AlertsPanel'
import AIAdvisor            from '../components/ai/AIAdvisor'
import DataValidator        from '../components/simulation/DataValidator'
import InterventionsTracker from '../components/interventions/InterventionsTracker'
import ForecastingPanel     from '../components/profile/ForecastingPanel'
import AuditLog             from '../components/audit/AuditLog'
import ReportGenerator      from '../components/reports/ReportGenerator'
import CohortAnalytics      from '../components/cohort/CohortAnalytics'

// ── Fallback analytics when API is offline ────────────────────────────────────
const MOCK_ANALYTICS = {
  risk_distribution:    { high: 4, medium: 3, low: 3, total: 10 },
  performance_trends: [
    { month:'Aug', avg_attendance:76, avg_exam_score:68, avg_engagement:63, dropout_count:14 },
    { month:'Sep', avg_attendance:77, avg_exam_score:69, avg_engagement:64, dropout_count:12 },
    { month:'Oct', avg_attendance:78, avg_exam_score:70, avg_engagement:65, dropout_count:11 },
    { month:'Nov', avg_attendance:80, avg_exam_score:72, avg_engagement:67, dropout_count:9  },
    { month:'Dec', avg_attendance:79, avg_exam_score:71, avg_engagement:66, dropout_count:10 },
    { month:'Jan', avg_attendance:81, avg_exam_score:73, avg_engagement:68, dropout_count:8  },
    { month:'Feb', avg_attendance:82, avg_exam_score:74, avg_engagement:69, dropout_count:7  },
    { month:'Mar', avg_attendance:83, avg_exam_score:75, avg_engagement:70, dropout_count:6  },
  ],
  total_students:        10,
  avg_engagement_score:  64.5,
  high_risk_percentage:  40.0,
  feature_importances: [
    { feature:'Attendance Rate',        importance:28.4 },
    { feature:'Exam Score',             importance:22.1 },
    { feature:'Engagement Score',       importance:18.7 },
    { feature:'Num Absences',           importance:12.3 },
    { feature:'Assignment Completion',  importance:9.8  },
    { feature:'Socioeconomic Index',    importance:8.7  },
  ],
  recent_predictions: [],
}

// ─────────────────────────────────────────────────────────────────────────────
// DashboardPage
// ─────────────────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const navigate   = useNavigate()
  const user       = useAuthStore(s => s.user)
  const { isDark } = useThemeStore()
  const { activeTab, setActiveTab, sidebarCollapsed } = useUIStore()
  const {
    analytics, setAnalytics,
    setStudents, setPredictions,
    students, predictions,
    setLoading,
  } = useStudentsStore()
  const { setAlerts } = useAlertsStore()

  const [selectedStudent, setSelectedStudent] = useState(null)

  // ── Alert notification hook (one line — must be inside the component) ──────
  useAlertNotifications()

  // ── Apply dark/light theme ────────────────────────────────────────────────
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark)
  }, [isDark])

  // ── Auth guard ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!user) { navigate('/login'); return }
    if (!user.is_approved) {
      toast.error('Account pending approval.')
      navigate('/login')
    }
  }, [user, navigate])

  // ── Load data on mount ────────────────────────────────────────────────────
  useEffect(() => {
    async function load() {
      setLoading(true)

      // Always load students from Supabase (independent of analytics)
      try {
        const studentsData = await analyticsApi.getStudents()
        setStudents(studentsData.students || [])
      } catch {
        setStudents([])
      }

      // Analytics (non-critical — doesn't block student display)
      try {
        const data = await analyticsApi.get()
        setAnalytics(data)
        setPredictions(data.recent_predictions || [])
      } catch {
        setAnalytics(MOCK_ANALYTICS)
        setPredictions([])
      }

      // Alerts
      alertsApi.get()
        .then(d => setAlerts(d.alerts || []))
        .catch(() => {})

      setLoading(false)
    }
    if (user?.is_approved) load()

    // Expose global refresh so DataValidator can trigger student table + predictions reload
    window.__refreshStudents = () => {
      analyticsApi.getStudents()
        .then(d => setStudents(d.students || []))
        .catch(() => {})
      // Also refresh analytics to get fresh predictions
      analyticsApi.get()
        .then(d => setPredictions(d.recent_predictions || []))
        .catch(() => {})
    }
    return () => { delete window.__refreshStudents }
  }, [user])

  if (!user) return null

  const sidebarW = sidebarCollapsed ? 60 : 224

  // ── Tab → component map ───────────────────────────────────────────────────
  const tabContent = {

    dashboard: (
      <div className="space-y-5">
        <StatsCards
          totalStudents={analytics?.total_students       ?? 0}
          highRiskCount={analytics?.risk_distribution.high ?? 0}
          avgEngagement={analytics?.avg_engagement_score ?? 0}
          highRiskPct={analytics?.high_risk_percentage   ?? 0}
        />
        {analytics && (
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-5">
            <RiskPieChart data={analytics.risk_distribution} />
            <div className="xl:col-span-2">
              <PerformanceTrendChart data={analytics.performance_trends} />
            </div>
          </div>
        )}
        <StudentTable
          students={students}
          predictions={predictions}
          onViewStudent={setSelectedStudent}
        />
      </div>
    ),

    students: (
      <div className="space-y-4">
        <div>
          <h1 className="font-display text-2xl text-slate-900 dark:text-white">Students</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Full student registry — inline editing saves to DB and recalculates dropout risk instantly
          </p>
        </div>
        <StudentTable
          students={students}
          predictions={predictions}
          onViewStudent={setSelectedStudent}
        />
      </div>
    ),

    predict:  <RiskPredictor />,

    bulk:     <BulkUpload />,

    alerts:   <AlertsPanel />,

    ai:       <AIAdvisor />,

    whatif:   <DataValidator />,

    cohort:       <CohortAnalytics />,

    forecast:     <ForecastingPanel />,

    interventions: <InterventionsTracker />,

    audit: <AuditLog />,

    reports: <ReportGenerator />,

    admin: user.role === 'admin'
      ? <AdminPanel />
      : (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <p className="text-4xl mb-3">🔒</p>
          <h2 className="font-display text-xl text-slate-700 dark:text-slate-300">Admin Only</h2>
          <p className="text-slate-400 text-sm mt-1">This section requires Admin privileges.</p>
        </div>
      ),

    settings: (
      <div className="space-y-4 max-w-xl">
        <div>
          <h1 className="font-display text-2xl text-slate-900 dark:text-white">Settings</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">Account and preferences</p>
        </div>
        <div className="card p-5 space-y-1">
          {[
            ['Email',   user.email],
            ['Name',    user.full_name],
            ['Role',    user.role],
            ['Status',  user.is_approved ? 'Approved & Active' : 'Pending'],
          ].map(([l, v]) => (
            <div key={l} className="flex justify-between items-center py-2.5 border-b border-slate-100 dark:border-slate-700 last:border-0">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-200">{l}</span>
              <span className="text-sm text-slate-500 dark:text-slate-400 capitalize">{v}</span>
            </div>
          ))}
        </div>
      </div>
    ),
  }

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
      <Sidebar activeTab={activeTab} onTabChange={setActiveTab} />

      <div
        className="flex flex-col min-h-screen transition-all duration-300"
        style={{ marginLeft: sidebarW }}
      >
        <Topbar activeTab={activeTab} />

        <main className="flex-1 pt-14">
          <div className="p-5 max-w-screen-2xl mx-auto">
            {tabContent[activeTab] ?? (
              <div className="flex flex-col items-center justify-center py-24 text-center">
                <p className="text-slate-400 text-sm">Section not found.</p>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Student detail modal */}
      {selectedStudent && (
        <StudentDetailModal
          student={selectedStudent}
          prediction={selectedStudent.prediction}
          onClose={() => setSelectedStudent(null)}
          onUpdate={() => {
            // Refresh students data after update
            analyticsApi.getStudents().then(data => {
              setStudents(data.students || [])
            }).catch(() => {})
          }}
        />
      )}
    </div>
  )
}

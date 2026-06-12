// @ts-nocheck
import { useState, useEffect } from 'react'
import {
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine
} from 'recharts'
import {
  Loader2,
  TrendingDown,
  TrendingUp,
  Minus,
  Calendar,
  AlertTriangle,
  Activity,
  Sparkles,
  ShieldCheck,
  UserCheck
} from 'lucide-react'
import { cn } from '../../lib/utils'
import { advancedApi, studentsApi, analyticsApi } from '../../lib/api'
import { useThemeStore, useAuthStore, useStudentsStore } from '../../store'
import toast from 'react-hot-toast'

export default function ForecastingPanel() {
  const { user } = useAuthStore()
  const { isDark } = useThemeStore()
  const { students: storeStudents } = useStudentsStore()
  
  const [students, setStudents] = useState([])
  const [selectedStudentId, setSelectedStudentId] = useState('')
  const [forecastData, setForecastData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [initialLoading, setInitialLoading] = useState(true)

  const isStudent = user?.role === 'student'
  
  const axisColor = isDark ? '#64748b' : '#94a3b8'
  const gridColor = isDark ? '#334155' : '#f1f5f9'

  // Run forecast API
  async function runForecast(studentId: string) {
    if (!studentId) return
    setLoading(true)
    try {
      const data = await advancedApi.studentForecast(studentId)
      setForecastData(data)
    } catch (err) {
      console.error('Forecast error:', err)
      toast.error('Could not compute performance forecast.')
    } finally {
      setLoading(false)
    }
  }

  // Load students list or student profile
  useEffect(() => {
    async function loadInitialData() {
      try {
        if (isStudent) {
          const res = await studentsApi.getMe()
          if (res.has_profile && res.student) {
            setStudents([res.student])
            setSelectedStudentId(res.student.id)
            setInitialLoading(false)
            runForecast(res.student.id)  // non-blocking
          } else {
            toast.error('No student profile found. Please complete onboarding.')
            setInitialLoading(false)
          }
        } else {
          // Use store students if already loaded, otherwise fetch
          const list = storeStudents.length > 0
            ? storeStudents
            : (await analyticsApi.getStudents()).students || []

          if (list.length > 0) {
            setStudents(list)
            const firstId = list[0].id
            setSelectedStudentId(firstId)
            setInitialLoading(false)
            runForecast(firstId)  // non-blocking
          } else {
            setInitialLoading(false)
          }
        }
      } catch (err) {
        console.error('Error loading initial data:', err)
        toast.error('Failed to load student profiles.')
        setInitialLoading(false)
      }
    }
    loadInitialData()
  }, [isStudent])

  // Handle student dropdown selection
  const handleStudentChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const id = e.target.value
    setSelectedStudentId(id)
    setForecastData(null)
    runForecast(id)
  }

  // Icons and color definitions
  const trendIcon = t => t === 'improving' 
    ? <TrendingDown className="w-3.5 h-3.5 text-emerald-500" /> 
    : t === 'deteriorating' 
      ? <TrendingUp className="w-3.5 h-3.5 text-rose-500" /> 
      : <Minus className="w-3.5 h-3.5 text-slate-400" />
      
  const riskColor = r => r === 'High' 
    ? 'text-rose-600 dark:text-rose-400' 
    : r === 'Medium' 
      ? 'text-amber-600 dark:text-amber-400' 
      : 'text-emerald-600 dark:text-emerald-400'

  const riskBadgeColor = r => r === 'High' 
    ? 'bg-rose-50 dark:bg-rose-900/10 text-rose-700 dark:text-rose-400 border border-rose-100 dark:border-rose-900/30' 
    : r === 'Medium' 
      ? 'bg-amber-50 dark:bg-amber-900/10 text-amber-700 dark:text-amber-400 border border-amber-100 dark:border-amber-900/30' 
      : 'bg-emerald-50 dark:bg-emerald-900/10 text-emerald-700 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/30'

  // Combine historical and forecast data for charting
  const getChartData = () => {
    if (!forecastData) return []
    const chartDataList = []
    
    // Add historical points
    forecastData.historical_points.forEach((h, index) => {
      const isToday = index === forecastData.historical_points.length - 1
      chartDataList.push({
        name: h.label,
        historical: h.predicted_dropout_prob,
        forecast: isToday ? h.predicted_dropout_prob : null,
        lower: isToday ? h.confidence_interval[0] : null,
        upper: isToday ? h.confidence_interval[1] : null,
        isForecast: false
      })
    })

    // Add forecast points
    forecastData.forecasts.forEach(f => {
      chartDataList.push({
        name: f.semester,
        forecast: f.predicted_dropout_prob,
        lower: f.confidence_interval[0],
        upper: f.confidence_interval[1],
        isForecast: true
      })
    })

    return chartDataList
  }

  const chartData = getChartData()
  const currentStudent = students.find(s => s.id === selectedStudentId)

  // Format enrollment date nicely
  const formatEnrollmentDate = (dateStr: string) => {
    if (!dateStr) return 'N/A'
    try {
      const d = new Date(dateStr)
      return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
    } catch {
      return dateStr
    }
  }

  // Get active risk color for chart line
  const getLineColor = () => {
    if (!forecastData) return '#6366f1'
    if (forecastData.current_risk === 'High') return '#ef4444'
    if (forecastData.current_risk === 'Medium') return '#f59e0b'
    return '#10b981'
  }

  if (initialLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-500 mb-2" />
        <p className="text-sm text-slate-400">Loading student registry…</p>
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-indigo-500" />
            Performance Forecasting
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Feature 12 · Machine learning semester trajectory projections utilizing actual student checkpoints
          </p>
        </div>
      </div>

      {/* Select Student Card */}
      <div className="card p-5 flex flex-col md:flex-row md:items-center gap-4 bg-white dark:bg-slate-800 shadow-sm border border-slate-100 dark:border-slate-700/50">
        {!isStudent ? (
          <div className="flex-1">
            <label className="label text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5 block">
              Select Student to Forecast
            </label>
            <select 
              className="input pr-10 bg-slate-50 dark:bg-slate-700/30 border-slate-200 dark:border-slate-700 font-medium text-slate-800 dark:text-slate-100" 
              value={selectedStudentId} 
              onChange={handleStudentChange}
              disabled={loading}
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} (Grade {s.grade || 'N/A'}) — Att: {s.attendance_rate.toFixed(0)}% · Absences: {s.num_absences}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="flex-1">
            <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <UserCheck className="w-5 h-5 text-indigo-500" />
              My Academic Forecast
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Live continuous trajectory derived directly from your actual class performance metrics.
            </p>
          </div>
        )}

        <div className={cn("flex items-end", !isStudent ? "md:pt-5" : "")}>
          <button 
            onClick={() => runForecast(selectedStudentId)} 
            disabled={loading || !selectedStudentId} 
            className="btn-primary gap-2 h-10 w-full md:w-auto px-5 transition-all active:scale-95 shadow-md shadow-indigo-500/20"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Activity className="w-4 h-4" />}
            {loading ? 'Analyzing trajectory…' : 'Re-Run Projections'}
          </button>
        </div>
      </div>

      {forecastData ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-slide-up">
          
          {/* Main Trajectory Chart Card */}
          <div className="lg:col-span-2 card p-5 bg-white dark:bg-slate-800 shadow-sm border border-slate-100 dark:border-slate-700/50">
            <div className="flex items-center justify-between mb-4 border-b border-slate-100 dark:border-slate-700/50 pb-3">
              <div>
                <p className="font-semibold text-slate-800 dark:text-slate-200">Historical & Future Forecast Timeline</p>
                <p className="text-xs text-slate-400 mt-0.5">Continuous dropout probability with ±6% model confidence boundary</p>
              </div>
              <div className="flex items-center gap-4 text-xs font-semibold">
                <span className="flex items-center gap-1 text-slate-500">
                  <span className="w-2.5 h-0.5 bg-indigo-500 inline-block rounded-full"></span> Historical
                </span>
                <span className="flex items-center gap-1 text-slate-500">
                  <span className="w-2.5 h-0.5 border-t border-dashed border-indigo-400 inline-block"></span> Forecast
                </span>
              </div>
            </div>

            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData} margin={{ left: -10, right: 10, top: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                  <XAxis 
                    dataKey="name" 
                    tick={{ fontSize: 10, fill: axisColor, fontWeight: 500 }} 
                  />
                  <YAxis 
                    domain={[0, 100]} 
                    tick={{ fontSize: 10, fill: axisColor, fontWeight: 500 }} 
                    tickFormatter={v => `${v}%`} 
                  />
                  <Tooltip 
                    contentStyle={{ 
                      borderRadius: 12, 
                      fontSize: 12, 
                      backgroundColor: isDark ? '#1e293b' : '#ffffff',
                      borderColor: isDark ? '#334155' : '#e2e8f0',
                      boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.05)'
                    }} 
                    formatter={(v, name) => [
                      `${v.toFixed(1)}%`, 
                      name === 'historical' ? 'Historical Probability' : 'Forecast Probability'
                    ]}
                  />
                  <ReferenceLine 
                    y={70} 
                    stroke="#ef4444" 
                    strokeDasharray="4 2" 
                    label={{ value: 'High Risk Threshold', fill: '#ef4444', fontSize: 9, position: 'insideTopLeft', fontWeight: 600 }} 
                  />
                  <ReferenceLine 
                    y={40} 
                    stroke="#f59e0b" 
                    strokeDasharray="4 2" 
                    label={{ value: 'Medium Risk Threshold', fill: '#f59e0b', fontSize: 9, position: 'insideTopLeft', fontWeight: 600 }} 
                  />
                  <ReferenceLine 
                    x="Today (Now)" 
                    stroke="#6366f1" 
                    strokeWidth={1.5}
                    strokeDasharray="3 3"
                    label={{ value: 'Today', fill: '#6366f1', fontSize: 10, position: 'insideTop', fontWeight: 600 }} 
                  />
                  
                  {/* Upper confidence line */}
                  <Line 
                    type="monotone" 
                    dataKey="upper" 
                    stroke="rgba(99, 102, 241, 0.2)" 
                    strokeDasharray="2 2" 
                    strokeWidth={1} 
                    dot={false} 
                    name="Confidence Upper"
                  />
                  
                  {/* Lower confidence line */}
                  <Line 
                    type="monotone" 
                    dataKey="lower" 
                    stroke="rgba(99, 102, 241, 0.2)" 
                    strokeDasharray="2 2" 
                    strokeWidth={1} 
                    dot={false} 
                    name="Confidence Lower"
                  />

                  {/* Solid historical line */}
                  <Line 
                    type="monotone" 
                    dataKey="historical" 
                    stroke="#6366f1" 
                    strokeWidth={3} 
                    dot={{ r: 5, fill: '#6366f1', strokeWidth: 1.5, stroke: '#ffffff' }} 
                    name="historical"
                  />

                  {/* Dashed future forecast line */}
                  <Line 
                    type="monotone" 
                    dataKey="forecast" 
                    stroke={getLineColor()} 
                    strokeDasharray="5 5" 
                    strokeWidth={3} 
                    dot={{ r: 5, fill: getLineColor(), strokeWidth: 1.5, stroke: '#ffffff' }} 
                    name="forecast"
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            
            {/* Quick Metrics Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-5 border-t border-slate-100 dark:border-slate-700/50 pt-5">
              
              <div className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-700/20 rounded-xl">
                <Calendar className="w-5 h-5 text-indigo-500 flex-shrink-0" />
                <div>
                  <p className="text-[10px] uppercase font-semibold tracking-wider text-slate-400">Enrollment Date</p>
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    {formatEnrollmentDate(forecastData.enrollment_date)}
                  </p>
                  <p className="text-[10px] text-slate-400 font-medium">{forecastData.days_enrolled} days active in system</p>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-700/20 rounded-xl">
                <ShieldCheck className="w-5 h-5 text-emerald-500 flex-shrink-0" />
                <div>
                  <p className="text-[10px] uppercase font-semibold tracking-wider text-slate-400">Active Interventions</p>
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    {forecastData.has_active_intervention ? 'Ongoing intervention' : 'No active intervention'}
                  </p>
                  <p className="text-[10px] text-slate-400 font-medium">
                    {forecastData.has_active_intervention ? 'Intervention limits drift risk' : 'Intervention suggested'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-700/20 rounded-xl">
                <AlertTriangle className={cn("w-5 h-5 flex-shrink-0", forecastData.overall_trend === 'deteriorating' ? 'text-rose-500' : 'text-emerald-500')} />
                <div>
                  <p className="text-[10px] uppercase font-semibold tracking-wider text-slate-400">Current Risk</p>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    {forecastData.current_risk} Risk
                  </p>
                  <p className="text-[10px] text-slate-400 font-medium">
                    Today's real ML projection
                  </p>
                </div>
              </div>
              
            </div>

          </div>

          {/* Breakdown and Trend Panel */}
          <div className="card p-5 bg-white dark:bg-slate-800 shadow-sm border border-slate-100 dark:border-slate-700/50 flex flex-col justify-between">
            <div>
              <p className="font-semibold text-slate-800 dark:text-slate-200 mb-4 border-b border-slate-100 dark:border-slate-700/50 pb-3">Semester Projections</p>
              
              <div className="space-y-4">
                {forecastData.forecasts.map((f, i) => (
                  <div 
                    key={i} 
                    className={cn(
                      'rounded-xl p-3.5 transition-all hover:scale-[1.01] duration-200', 
                      f.predicted_risk_level === 'High' 
                        ? 'bg-rose-50/50 dark:bg-rose-950/10 border border-rose-100 dark:border-rose-950/20' 
                        : f.predicted_risk_level === 'Medium' 
                          ? 'bg-amber-50/50 dark:bg-amber-950/10 border border-amber-100 dark:border-amber-950/20' 
                          : 'bg-emerald-50/50 dark:bg-emerald-950/10 border border-emerald-100 dark:border-emerald-950/20'
                    )}
                  >
                    <div className="flex justify-between items-center mb-1.5">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                        {f.semester}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {trendIcon(f.trend)}
                        <span className={cn('text-sm font-black font-mono', riskColor(f.predicted_risk_level))}>
                          {f.predicted_dropout_prob.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                    
                    {/* Visual Risk Bar */}
                    <div className="w-full bg-slate-200 dark:bg-slate-700/60 rounded-full h-1.5 overflow-hidden mb-2">
                      <div 
                        className={cn(
                          'h-full rounded-full transition-all duration-500',
                          f.predicted_risk_level === 'High' ? 'bg-rose-500' : f.predicted_risk_level === 'Medium' ? 'bg-amber-500' : 'bg-emerald-500'
                        )}
                        style={{ width: `${f.predicted_dropout_prob}%` }}
                      ></div>
                    </div>

                    <p className={cn('text-[10px] font-semibold flex justify-between items-center', riskColor(f.predicted_risk_level))}>
                      <span>{f.predicted_risk_level} Risk</span>
                      <span className="text-slate-400 font-normal">CI: {f.confidence_interval[0].toFixed(0)}% – {f.confidence_interval[1].toFixed(0)}%</span>
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Overall Trend Assessment */}
            <div className="mt-6 p-4 bg-slate-50 dark:bg-slate-700/20 rounded-xl border border-slate-100 dark:border-slate-700/40">
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-1.5 uppercase tracking-wider">Overall Trajectory</p>
              {forecastData.overall_trend === 'improving' ? (
                <div>
                  <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    📈 Improving Performance
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    Student displays high progress and intervention compliance. Continue current support plans.
                  </p>
                </div>
              ) : forecastData.overall_trend === 'deteriorating' ? (
                <div>
                  <p className="text-sm font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1">
                    📉 Deteriorating Trajectory
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    Significant upward risk drift projected. Highly advise initiating parent consultation and extra intervention protocols.
                  </p>
                </div>
              ) : (
                <div>
                  <p className="text-sm font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                    ➖ Stable Trajectory
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    Trajectory remains balanced with negligible drift. Normal monthly status checking is recommended.
                  </p>
                </div>
              )}
            </div>

          </div>

        </div>
      ) : (
        <div className="card p-12 bg-white dark:bg-slate-800 shadow-sm border border-slate-100 dark:border-slate-700/50 flex flex-col items-center justify-center text-center">
          <Activity className="w-12 h-12 text-slate-200 dark:text-slate-600 mb-4 animate-pulse" />
          <p className="text-base font-semibold text-slate-600 dark:text-slate-300">No Student Trajectory Selected</p>
          <p className="text-sm text-slate-400 max-w-sm mt-1.5">
            Select an enrolled student from the dropdown menu to run our ML continuous historical timeline analysis and projections.
          </p>
        </div>
      )}
    </div>
  )
}
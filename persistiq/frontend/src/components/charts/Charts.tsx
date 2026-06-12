// @ts-nocheck
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend,
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  BarChart, Bar,
} from 'recharts'
import { useThemeStore } from '../../store' // Adjusting path for reliability

interface RiskDistribution {
  high: number; medium: number; low: number; total: number
}

interface PerformanceTrend {
  month: string
  avg_attendance: number
  avg_exam_score: number
  avg_engagement: number
  dropout_count: number
}

interface FeatureImportance {
  feature: string; importance: number
}

const PIE_COLORS = ['#ef4444', '#f59e0b', '#22c55e']

/* ── Risk Pie Chart ──────────────────────────────────────────────────────── */

export function RiskPieChart({ data }: { data: RiskDistribution }) {
  // 🚀 SAFETY GUARD: Prevent crash if data is missing
  if (!data || typeof data.high === 'undefined') {
    return (
      <div className="card p-5 h-[320px] flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-800/50">
         <p className="text-slate-400 text-xs animate-pulse">Waiting for Risk Data...</p>
      </div>
    );
  }

  const chartData = [
    { name: 'High Risk',   value: data.high || 0,   color: PIE_COLORS[0] },
    { name: 'Medium Risk', value: data.medium || 0, color: PIE_COLORS[1] },
    { name: 'Low Risk',    value: data.low || 0,    color: PIE_COLORS[2] },
  ]

  const CustomLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent }: any) => {
    if (percent < 0.06) return null
    const RADIAN = Math.PI / 180
    const radius = innerRadius + (outerRadius - innerRadius) * 0.5
    const x = cx + radius * Math.cos(-midAngle * RADIAN)
    const y = cy + radius * Math.sin(-midAngle * RADIAN)
    return (
      <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central" fontSize={12} fontWeight={600}>
        {`${(percent * 100).toFixed(0)}%`}
      </text>
    )
  }

  return (
    <div className="card p-5 animate-slide-up" style={{ animationDelay: '80ms' }}>
      <h3 className="section-title mb-1 text-slate-800 dark:text-white">Risk Distribution</h3>
      <p className="text-xs text-slate-400 mb-4">Current cohort · {data.total || 0} assessments</p>
      <ResponsiveContainer width="100%" height={220}>
        <PieChart>
          <Pie
            data={chartData}
            cx="50%" cy="50%"
            innerRadius={55} outerRadius={90}
            paddingAngle={3}
            dataKey="value"
            labelLine={false}
            label={CustomLabel}
          >
            {chartData.map((entry, i) => (
              <Cell key={i} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip
            formatter={(v: number) => [v, 'Students']}
            contentStyle={{ borderRadius: 8, fontSize: 12, backgroundColor: '#fff', border: '1px solid #e2e8f0' }}
          />
          <Legend
            formatter={(value) => <span style={{ fontSize: 12, color: '#64748b' }}>{value}</span>}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  )
}

/* ── Performance Line Chart ──────────────────────────────────────────────── */

export function PerformanceTrendChart({ data }: { data: PerformanceTrend[] }) {
  const { isDark } = useThemeStore()
  const gridColor  = isDark ? '#334155' : '#f1f5f9'
  const axisColor  = isDark ? '#64748b' : '#94a3b8'

  // 🚀 SAFETY GUARD
  if (!data || data.length === 0) {
    return (
      <div className="card p-5 h-[320px] flex items-center justify-center bg-slate-50 dark:bg-slate-800/50">
         <p className="text-slate-400 text-xs">Awaiting Trend Data...</p>
      </div>
    );
  }

  return (
    <div className="card p-5 animate-slide-up" style={{ animationDelay: '120ms' }}>
      <h3 className="section-title mb-1 text-slate-800 dark:text-white">Performance Trends</h3>
      <p className="text-xs text-slate-400 mb-4">Monthly averages · Academic year</p>
      <ResponsiveContainer width="100%" height={220}>
        <LineChart data={data} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
          <XAxis dataKey="month" tick={{ fontSize: 11, fill: axisColor }} />
          <YAxis domain={[40, 100]} tick={{ fontSize: 11, fill: axisColor }} />
          <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
          <Legend formatter={(v) => <span style={{ fontSize: 11 }}>{v}</span>} />
          <Line type="monotone" dataKey="avg_attendance" stroke="#3b82f6" strokeWidth={2}
            dot={{ r: 3 }} name="Attendance %" />
          <Line type="monotone" dataKey="avg_exam_score" stroke="#22c55e" strokeWidth={2}
            dot={{ r: 3 }} name="Exam Score" />
          <Line type="monotone" dataKey="avg_engagement" stroke="#f59e0b" strokeWidth={2}
            dot={{ r: 3 }} strokeDasharray="4 2" name="Engagement" />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

/* ── Feature Importance Bar Chart ────────────────────────────────────────── */

export function FeatureImportanceChart({ data }: { data: FeatureImportance[] }) {
  const { isDark } = useThemeStore()
  const axisColor  = isDark ? '#64748b' : '#94a3b8'
  
  // 🚀 SAFETY GUARD
  if (!data || data.length === 0) {
    return (
      <div className="card p-5 h-[320px] flex items-center justify-center bg-slate-50 dark:bg-slate-800/50">
         <p className="text-slate-400 text-xs">Initializing ML Model Factors...</p>
      </div>
    );
  }

  const top6 = data.slice(0, 6)

  return (
    <div className="card p-5 animate-slide-up" style={{ animationDelay: '160ms' }}>
      <h3 className="section-title mb-1 text-slate-800 dark:text-white">Feature Importances</h3>
      <p className="text-xs text-slate-400 mb-4">Random Forest · Top predictors</p>
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={top6} layout="vertical" margin={{ top: 0, right: 10, left: 10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={isDark ? '#334155' : '#f1f5f9'} />
          <XAxis type="number" tick={{ fontSize: 10, fill: axisColor }} tickFormatter={(v) => `${v}%`} />
          <YAxis dataKey="feature" type="category" width={110} tick={{ fontSize: 10, fill: axisColor }} />
          <Tooltip
            formatter={(v: number) => [`${v.toFixed(1)}%`, 'Importance']}
            contentStyle={{ borderRadius: 8, fontSize: 12 }}
          />
          <Bar dataKey="importance" fill="#3b82f6" radius={[0, 4, 4, 0]} maxBarSize={18} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
// @ts-nocheck
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import { useThemeStore } from '../../store'

const TREND_DATA = [
  { month:'Aug', high:22, interventions:2 }, { month:'Sep', high:20, interventions:3 },
  { month:'Oct', high:18, interventions:5 }, { month:'Nov', high:17, interventions:7 },
  { month:'Dec', high:16, interventions:9 }, { month:'Jan', high:15, interventions:10 },
  { month:'Feb', high:14, interventions:12 },{ month:'Mar', high:14, interventions:14 },
]
const DEPT_DATA = [
  { name:'Grade 9', risk:19.0 }, { name:'Grade 10', risk:22.2 },
  { name:'Grade 11', risk:15.8 }, { name:'Grade 12', risk:12.0 },
]
const SEG_DATA = [
  { name:'Critical',   value:6,  color:'#ef4444' },
  { name:'At-Risk',    value:18, color:'#f97316' },
  { name:'Borderline', value:32, color:'#f59e0b' },
  { name:'Stable',     value:58, color:'#22c55e' },
  { name:'Achievers',  value:36, color:'#3b82f6' },
]

export default function InstitutionalDashboard() {
  const { isDark } = useThemeStore()
  const axis = isDark ? '#64748b' : '#94a3b8'
  const grid = isDark ? '#334155' : '#f1f5f9'

  return (
    <div className="space-y-5 animate-fade-in">
      <div>
        <h1 className="font-display text-2xl text-slate-900 dark:text-white">Institutional Dashboard</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">Feature 16 · High-level institutional overview — dropout trends, dept comparison, risk distribution</p>
      </div>

      <div className="grid grid-cols-5 gap-4">
        {[
          ['150','Total Students',''],
          ['27','High Risk','text-red-600 dark:text-red-400'],
          ['18%','Overall Risk %','text-amber-600 dark:text-amber-400'],
          ['14','Interventions Active','text-blue-600 dark:text-blue-400'],
          ['AUC 0.94','Model Accuracy','text-purple-600 dark:text-purple-400'],
        ].map(([v,l,c]) => (
          <div key={l} className="card p-4 text-center">
            <p className={`text-2xl font-bold font-display ${c||'text-slate-800 dark:text-slate-200'}`}>{v}</p>
            <p className="text-xs text-slate-400 mt-1">{l}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-5">
        <div className="col-span-2 card p-5">
          <p className="section-title mb-1">Dropout Trend vs Interventions</p>
          <p className="text-xs text-slate-400 mb-4">Feature 6 · Monthly trend — high-risk count and active interventions</p>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={TREND_DATA} margin={{ left:-10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={grid} />
              <XAxis dataKey="month" tick={{ fontSize:10, fill:axis }} />
              <YAxis tick={{ fontSize:10, fill:axis }} />
              <Tooltip contentStyle={{ borderRadius:8, fontSize:11 }} />
              <Legend formatter={v => <span style={{ fontSize:10 }}>{v}</span>} />
              <Line type="monotone" dataKey="high"          stroke="#ef4444" strokeWidth={2} dot={{ r:3 }} name="High-Risk Students" />
              <Line type="monotone" dataKey="interventions" stroke="#3b82f6" strokeWidth={2} dot={{ r:3 }} strokeDasharray="4 2" name="Active Interventions" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="card p-5">
          <p className="section-title mb-1">Risk Segments</p>
          <p className="text-xs text-slate-400 mb-3">Feature 10 · K-Means clustering</p>
          <ResponsiveContainer width="100%" height={160}>
            <PieChart>
              <Pie data={SEG_DATA} cx="50%" cy="50%" outerRadius={65} innerRadius={40} dataKey="value" paddingAngle={2}>
                {SEG_DATA.map((s, i) => <Cell key={i} fill={s.color} />)}
              </Pie>
              <Tooltip contentStyle={{ borderRadius:8, fontSize:11 }} />
            </PieChart>
          </ResponsiveContainer>
          <div className="space-y-1 mt-2">
            {SEG_DATA.map(s => (
              <div key={s.name} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background:s.color }} /><span className="text-slate-600 dark:text-slate-300">{s.name}</span></div>
                <span className="font-semibold text-slate-700 dark:text-slate-200">{s.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-5">
        <div className="card p-5">
          <p className="section-title mb-1">Risk % by Grade</p>
          <p className="text-xs text-slate-400 mb-4">Department-level comparison — Feature 9</p>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={DEPT_DATA} layout="vertical" margin={{ left:10, right:10 }}>
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={grid} />
              <XAxis type="number" tickFormatter={v => `${v}%`} domain={[0,30]} tick={{ fontSize:10, fill:axis }} />
              <YAxis type="category" dataKey="name" tick={{ fontSize:10, fill:axis }} width={60} />
              <Tooltip formatter={v => [`${v}%`, 'Dropout Risk']} contentStyle={{ borderRadius:8, fontSize:11 }} />
              <Bar dataKey="risk" fill="#ef4444" radius={[0,4,4,0]} maxBarSize={20} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card p-5">
          <p className="section-title mb-3">Key Performance Indicators</p>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label:'Model AUC',           value:'0.94',  status:'excellent',   note:'Gradient Boosting' },
              { label:'Prediction accuracy', value:'91.2%', status:'excellent',   note:'On test cohort' },
              { label:'Alert response time', value:'<2 hr', status:'good',        note:'Avg resolution' },
              { label:'Intervention success',value:'67%',   status:'good',        note:'Risk reduced cases' },
              { label:'Data quality score',  value:'84/100',status:'moderate',    note:'Across all records' },
              { label:'Coverage',            value:'100%',  status:'excellent',   note:'All students tracked' },
            ].map(kpi => (
              <div key={kpi.label} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-700/30">
                <p className="text-xs text-slate-500 dark:text-slate-400">{kpi.label}</p>
                <p className={`text-base font-bold mt-0.5 ${kpi.status === 'excellent' ? 'text-emerald-600 dark:text-emerald-400' : kpi.status === 'good' ? 'text-blue-600 dark:text-blue-400' : 'text-amber-600 dark:text-amber-400'}`}>{kpi.value}</p>
                <p className="text-[10px] text-slate-400 mt-0.5">{kpi.note}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

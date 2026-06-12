// @ts-nocheck
import { useState, useEffect } from 'react'
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, ScatterChart, Scatter, XAxis, YAxis, CartesianGrid } from 'recharts'
import { cn } from '../../lib/utils'
import { advancedApi } from '../../lib/api'
import { useThemeStore } from '../../store'

const SEED_SEGMENTS = [
  { name:'Critical Cluster', count:6,  color:'#ef4444', avg_prob:83.4, characteristics:['Attendance <45%','Exam Score <40','High absences >40'], recommended_action:'Immediate multi-intervention protocol' },
  { name:'At-Risk Group',    count:18, color:'#f97316', avg_prob:63.1, characteristics:['Attendance 45–65%','Declining grades','Moderate absenteeism'], recommended_action:'Weekly monitoring + peer tutoring' },
  { name:'Borderline',       count:32, color:'#f59e0b', avg_prob:44.7, characteristics:['Inconsistent attendance','Average performance','Occasional absences'], recommended_action:'Monthly check-ins + motivation programs' },
  { name:'Stable Performers',count:58, color:'#22c55e', avg_prob:18.2, characteristics:['Attendance >75%','Passing grades','Good engagement'], recommended_action:'Standard tracking + enrichment' },
  { name:'High Achievers',   count:36, color:'#3b82f6', avg_prob:6.4,  characteristics:['Attendance >88%','High scores','Excellent engagement'], recommended_action:'Leadership and advanced programs' },
]

// Simulated scatter data for each segment
function makeScatter(count, attRange, engRange, color) {
  return Array.from({ length: count }, () => ({
    att: attRange[0] + Math.random() * (attRange[1] - attRange[0]),
    eng: engRange[0] + Math.random() * (engRange[1] - engRange[0]),
    fill: color,
  }))
}

const SCATTER_DATA = [
  ...makeScatter(6,  [30,55], [20,45], '#ef4444'),
  ...makeScatter(18, [45,68], [38,58], '#f97316'),
  ...makeScatter(32, [58,76], [52,72], '#f59e0b'),
  ...makeScatter(58, [72,88], [62,80], '#22c55e'),
  ...makeScatter(36, [84,98], [78,96], '#3b82f6'),
]

export default function RiskSegmentation() {
  const [segments, setSegments] = useState(SEED_SEGMENTS)
  const [selected, setSelected] = useState(null)
  const { isDark } = useThemeStore()
  const axis = isDark ? '#64748b' : '#94a3b8'
  const grid = isDark ? '#334155' : '#f1f5f9'

  useEffect(() => {
    advancedApi.segments()
      .then(d => { if (d.segments?.length) setSegments(d.segments) })
      .catch(() => {})
  }, [])

  const total = segments.reduce((s, c) => s + c.count, 0)
  const pieData = segments.map(s => ({ name: s.name, value: s.count, color: s.color }))

  return (
    <div className="space-y-5 animate-fade-in">
      <div>
        <h1 className="font-display text-2xl text-slate-900 dark:text-white">Risk Segmentation Engine</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">Feature 10 · K-Means clustering (k=5) on engagement + dropout probability — {total} students across {segments.length} clusters</p>
      </div>

      <div className="grid grid-cols-3 gap-5">
        {/* Pie */}
        <div className="card p-5">
          <p className="section-title mb-1">Cluster Distribution</p>
          <p className="text-xs text-slate-400 mb-3">By student count</p>
          <ResponsiveContainer width="100%" height={180}>
            <PieChart>
              <Pie data={pieData} cx="50%" cy="50%" innerRadius={45} outerRadius={75} paddingAngle={3} dataKey="value">
                {pieData.map((s, i) => <Cell key={i} fill={s.color} />)}
              </Pie>
              <Tooltip contentStyle={{ borderRadius:8, fontSize:11 }} formatter={(v, n) => [v, n]} />
            </PieChart>
          </ResponsiveContainer>
          <div className="space-y-1.5 mt-2">
            {segments.map(s => (
              <div key={s.name} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-full" style={{ background:s.color }} /><span className="text-slate-600 dark:text-slate-300">{s.name}</span></div>
                <span className="font-semibold text-slate-700 dark:text-slate-200">{s.count} ({(s.count/total*100).toFixed(0)}%)</span>
              </div>
            ))}
          </div>
        </div>

        {/* Scatter */}
        <div className="col-span-2 card p-5">
          <p className="section-title mb-1">Cluster Map</p>
          <p className="text-xs text-slate-400 mb-3">Attendance vs Engagement — each dot is a student coloured by segment</p>
          <ResponsiveContainer width="100%" height={260}>
            <ScatterChart margin={{ left:-10, right:10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={grid} />
              <XAxis type="number" dataKey="att" name="Attendance" domain={[20,100]} tickFormatter={v => `${v}%`} tick={{ fontSize:10, fill:axis }} label={{ value:'Attendance %', position:'insideBottom', offset:-2, fontSize:10, fill:axis }} />
              <YAxis type="number" dataKey="eng" name="Engagement" domain={[15,100]} tick={{ fontSize:10, fill:axis }} label={{ value:'Engagement', angle:-90, position:'insideLeft', offset:10, fontSize:10, fill:axis }} />
              <Tooltip cursor={{ strokeDasharray:'3 3' }} contentStyle={{ borderRadius:8, fontSize:11 }} formatter={(v, n) => [`${v.toFixed(1)}`, n]} />
              <Scatter data={SCATTER_DATA} fill="#8884d8" isAnimationActive={false}>
                {SCATTER_DATA.map((entry, i) => <Cell key={i} fill={entry.fill} opacity={0.75} />)}
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Segment cards */}
      <div className="grid grid-cols-5 gap-3">
        {segments.map(s => (
          <button key={s.name} onClick={() => setSelected(selected?.name === s.name ? null : s)}
            className={cn('card p-4 text-left transition-all hover:shadow-md', selected?.name === s.name && 'ring-2 ring-blue-500 shadow-md')}>
            <div className="flex items-center gap-2 mb-2">
              <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ background:s.color }} />
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">{s.name}</span>
            </div>
            <p className="text-xl font-bold font-display" style={{ color:s.color }}>{s.count}</p>
            <p className="text-[10px] text-slate-400 mt-0.5">Avg risk: {s.avg_prob?.toFixed(1)}%</p>
          </button>
        ))}
      </div>

      {selected && (
        <div className="card p-5 animate-slide-up border-blue-100 dark:border-blue-900">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-4 h-4 rounded-full" style={{ background:selected.color }} />
            <p className="section-title">{selected.name} — Details</p>
          </div>
          <div className="grid grid-cols-3 gap-5">
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Characteristics</p>
              {selected.characteristics.map((c, i) => (
                <div key={i} className="flex items-center gap-2 py-1 text-xs text-slate-600 dark:text-slate-300">
                  <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background:selected.color }} />{c}
                </div>
              ))}
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Statistics</p>
              {[['Students', selected.count], ['Avg Dropout Risk', `${selected.avg_prob?.toFixed(1)}%`], ['% of Total', `${(selected.count/total*100).toFixed(0)}%`]].map(([l,v]) => (
                <div key={l} className="flex justify-between text-xs py-1 border-b border-slate-50 dark:border-slate-700/50 last:border-0">
                  <span className="text-slate-500 dark:text-slate-400">{l}</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-200">{v}</span>
                </div>
              ))}
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Recommended Action</p>
              <div className="rounded-lg p-3 text-xs text-slate-700 dark:text-slate-300 leading-relaxed" style={{ background: selected.color + '18' }}>
                {selected.recommended_action}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

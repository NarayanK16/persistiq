// @ts-nocheck
import { useState, useEffect } from 'react'
import { Check, CheckCheck, RefreshCw, Settings, X, ArrowUpCircle } from 'lucide-react'
import { cn } from '../../lib/utils'
import { alertsApi } from '../../lib/api'
import { useAlertsStore } from '../../store'
import toast from 'react-hot-toast'

const SEV = {
  critical:{ dot:'bg-red-500',   pill:'badge-high' },
  high:    { dot:'bg-orange-500',pill:'bg-orange-50 text-orange-700 dark:bg-orange-900/20 dark:text-orange-400' },
  medium:  { dot:'bg-amber-500', pill:'badge-medium' },
  info:    { dot:'bg-blue-500',  pill:'badge-low' },
}

export default function AlertsPanel() {
  const { alerts, unreadCount, setAlerts, markRead, markAllRead } = useAlertsStore()
  const [scanning, setScanning] = useState(false)
  const [showCfg, setShowCfg]   = useState(false)
  const [thr, setThr] = useState({ min_attendance:60, min_exam_score:50, max_absences:20, escalation_threshold:70 })

  useEffect(() => {
    alertsApi.get().then(d => setAlerts(d.alerts || [])).catch(() => {})
  }, [])

  async function scan() {
    setScanning(true)
    try {
      const r = await alertsApi.scan()
      // Refresh alerts after scan
      const d = await alertsApi.get()
      setAlerts(d.alerts || [])
      toast.success(r.message)
    } catch {
      toast.error('Scan failed. Check backend connection.')
    } finally {
      setScanning(false)
    }
  }

  const critical = alerts.filter(a => ['critical','high'].includes(a.severity)).length
  const escalated = alerts.filter(a => a.escalated).length

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="font-display text-2xl text-slate-900 dark:text-white">Real-Time Alerts</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">Features 1 + 19 · Automated threshold monitoring & escalation</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowCfg(!showCfg)} className="btn-secondary gap-1.5 text-xs"><Settings className="w-3.5 h-3.5" />Thresholds</button>
          <button onClick={scan} disabled={scanning} className="btn-secondary gap-1.5 text-xs"><RefreshCw className={cn('w-3.5 h-3.5', scanning && 'animate-spin')} />{scanning?'Scanning…':'Scan'}</button>
          <button onClick={() => { markAllRead(); alertsApi.markAllRead().catch(()=>{}); toast.success('All alerts marked read') }} className="btn-primary gap-1.5 text-xs"><CheckCheck className="w-3.5 h-3.5" />Mark All Read</button>
        </div>
      </div>
      <div className="grid grid-cols-4 gap-4">
        {[['Total',alerts.length,'',''],['Unread',unreadCount,'bg-amber-50 dark:bg-amber-900/20','text-amber-700 dark:text-amber-300'],['Critical/High',critical,'bg-red-50 dark:bg-red-900/20','text-red-700 dark:text-red-400'],['Escalated',escalated,'bg-purple-50 dark:bg-purple-900/20','text-purple-700 dark:text-purple-400']].map(([l,v,bg,c]) => (
          <div key={l} className={cn('card p-4',bg)}><p className={cn('text-2xl font-bold font-display',c||'text-slate-800 dark:text-slate-200')}>{v}</p><p className="text-xs text-slate-400 mt-1">{l}</p></div>
        ))}
      </div>
      {showCfg && (
        <div className="card p-5 animate-slide-up">
          <div className="flex justify-between items-center mb-4">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">Configure Thresholds</p>
            <button onClick={() => setShowCfg(false)}><X className="w-4 h-4 text-slate-400" /></button>
          </div>
          <div className="grid grid-cols-2 gap-5">
            {[{k:'min_attendance',l:'Min Attendance %',min:40,max:80},{k:'min_exam_score',l:'Min Exam Score',min:30,max:70},{k:'max_absences',l:'Max Absences',min:5,max:50},{k:'escalation_threshold',l:'Escalation %',min:50,max:90}].map(f => (
              <div key={f.k}>
                <div className="flex justify-between text-xs text-slate-600 dark:text-slate-300 mb-1"><span>{f.l}</span><span className="font-semibold text-blue-600">{thr[f.k]}</span></div>
                <input type="range" min={f.min} max={f.max} step="5" value={thr[f.k]} onChange={e => setThr(p=>({...p,[f.k]:+e.target.value}))} className="w-full" />
              </div>
            ))}
          </div>
          <button onClick={() => { alertsApi.setThresholds(thr).catch(()=>{}); toast.success('Thresholds saved'); setShowCfg(false) }} className="btn-primary text-xs mt-4">Save Thresholds</button>
        </div>
      )}
      <div className="card overflow-hidden">
        <div className="p-4 border-b border-slate-100 dark:border-slate-700"><p className="section-title">Active Alerts</p><p className="text-xs text-slate-400 mt-0.5">{alerts.length} total · {unreadCount} unread</p></div>
        <div className="divide-y divide-slate-50 dark:divide-slate-700/50">
          {alerts.length === 0 ? (
            <div className="py-16 text-center text-slate-400 text-sm">
              No alerts yet. Click <strong>Scan</strong> to check all students against thresholds.
            </div>
          ) : alerts.map(a => {
            const s = SEV[a.severity] || SEV.info
            return (
              <div key={a.id} className={cn('flex items-start gap-4 p-4 transition-colors',!a.is_read&&'bg-slate-50/60 dark:bg-slate-700/10')}>
                <div className={cn('w-2.5 h-2.5 rounded-full mt-1.5 flex-shrink-0',s.dot,!a.is_read&&'animate-pulse')} />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-0.5">
                    <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">{a.student_name}</span>
                    <span className={cn('badge text-[10px]',s.pill)}>{a.severity}</span>
                    {a.escalated && <span className="badge bg-purple-50 text-purple-700 dark:bg-purple-900/20 dark:text-purple-400 text-[10px] gap-1"><ArrowUpCircle className="w-2.5 h-2.5" />Escalated</span>}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{a.message}</p>
                  {a.current_val !== undefined && <p className="text-[10px] text-slate-400 mt-1">Current: <strong>{a.current_val}</strong>{a.threshold && <> · Threshold: <strong>{a.threshold}</strong></>}</p>}
                </div>
                {!a.is_read && (
                  <button onClick={() => { markRead(a.id); alertsApi.markRead(a.id).catch(()=>{}) }} className="p-1.5 rounded-lg hover:bg-emerald-50 text-slate-400 hover:text-emerald-500 flex-shrink-0"><Check className="w-3.5 h-3.5" /></button>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

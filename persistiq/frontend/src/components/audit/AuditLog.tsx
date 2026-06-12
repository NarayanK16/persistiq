// @ts-nocheck
import { useState, useEffect } from 'react'
import { RefreshCw } from 'lucide-react'
import { cn } from '../../lib/utils'
import { auditApi } from '../../lib/api'
import toast from 'react-hot-toast'

const ACTION_META = {
  prediction:         { icon: '🔮', color: 'bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-400' },
  student_update:     { icon: '✏️', color: 'bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400' },
  student_verify:     { icon: '✅', color: 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400' },
  student_delete:     { icon: '🗑️', color: 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400' },
  student_create:     { icon: '➕', color: 'bg-teal-50 dark:bg-teal-900/20 text-teal-700 dark:text-teal-400' },
  user_approved:      { icon: '✅', color: 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400' },
  user_revoked:       { icon: '🚫', color: 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400' },
  role_changed:       { icon: '🔄', color: 'bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400' },
  intervention_added: { icon: '📋', color: 'bg-teal-50 dark:bg-teal-900/20 text-teal-700 dark:text-teal-400' },
  alert_dismissed:    { icon: '🔕', color: 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300' },
  bulk_import:        { icon: '📤', color: 'bg-orange-50 dark:bg-orange-900/20 text-orange-700 dark:text-orange-400' },
  report_generated:   { icon: '📄', color: 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-400' },
  model_retrained:    { icon: '🧠', color: 'bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-400' },
}

const ALL_ACTIONS = Object.keys(ACTION_META)

export default function AuditLog() {
  const [logs,    setLogs]    = useState([])
  const [loading, setLoading] = useState(true)
  const [filter,  setFilter]  = useState('all')

  useEffect(() => {
    auditApi.getLogs()
      .then(d => setLogs(d.logs || []))
      .catch(() => toast('Could not load audit logs', { icon: '⚠️' }))
      .finally(() => setLoading(false))
  }, [])

  async function refresh() {
    setLoading(true)
    auditApi.getLogs({ action_filter: filter === 'all' ? undefined : filter })
      .then(d => setLogs(d.logs || []))
      .catch(() => toast('Could not refresh logs', { icon: '⚠️' }))
      .finally(() => setLoading(false))
  }

  const filtered = filter === 'all' ? logs : logs.filter(l => l.action === filter)

  return (
    <div className="space-y-5 animate-fade-in">

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="font-display text-2xl text-slate-900 dark:text-white">Audit Log</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Complete audit trail of all system actions — live from Supabase
          </p>
        </div>
        <button onClick={refresh} disabled={loading} className="btn-secondary gap-1.5 text-sm">
          <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin')} />
          Refresh
        </button>
      </div>

      {/* Filter pills */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setFilter('all')}
          className={cn(
            'text-xs px-3 py-1.5 rounded-lg border transition-all',
            filter === 'all'
              ? 'bg-blue-600 text-white border-blue-600'
              : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-700'
          )}
        >
          All
        </button>
        {ALL_ACTIONS.map(a => (
          <button
            key={a}
            onClick={() => setFilter(a)}
            className={cn(
              'text-xs px-3 py-1.5 rounded-lg border transition-all',
              filter === a
                ? 'bg-blue-600 text-white border-blue-600'
                : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-700'
            )}
          >
            {a.replace(/_/g, ' ')}
          </button>
        ))}
      </div>

      {/* Log table */}
      <div className="card overflow-hidden">
        <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center">
          <p className="section-title">Activity Log</p>
          <p className="text-xs text-slate-400">{filtered.length} records</p>
        </div>

        <div className="divide-y divide-slate-50 dark:divide-slate-700/50">
          {loading ? (
            <div className="flex items-center justify-center py-16 gap-3 text-slate-400">
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span className="text-sm">Loading audit logs…</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center text-slate-400 text-sm">
              {logs.length === 0
                ? 'No audit logs yet. Actions like student updates, verifications and deletions will appear here.'
                : 'No logs match this filter.'}
            </div>
          ) : (
            filtered.map(log => {
              const meta = ACTION_META[log.action] || { icon: '📌', color: 'bg-slate-50 dark:bg-slate-700' }
              return (
                <div key={log.id} className="flex items-start gap-4 p-4 hover:bg-slate-50/50 dark:hover:bg-slate-700/20 transition-colors">
                  <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 text-sm', meta.color)}>
                    {meta.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-0.5">
                      <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                        {log.action.replace(/_/g, ' ')}
                      </span>
                      <span className="badge badge-low text-[10px]">{log.actor_role}</span>
                      {log.target_type && (
                        <span className="badge bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 text-[10px]">
                          {log.target_type}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{log.actor_email}</p>
                    {log.details && (
                      <p className="text-[10px] font-mono text-slate-400 mt-1 bg-slate-50 dark:bg-slate-700/30 px-2 py-0.5 rounded inline-block">
                        {JSON.stringify(log.details).slice(0, 80)}
                        {JSON.stringify(log.details).length > 80 ? '…' : ''}
                      </p>
                    )}
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-[10px] text-slate-400">
                      {new Date(log.created_at).toLocaleString('en-IN', {
                        day: '2-digit', month: 'short',
                        hour: '2-digit', minute: '2-digit',
                      })}
                    </p>
                    {log.ip_address && (
                      <p className="text-[10px] text-slate-300 dark:text-slate-500 mt-0.5">{log.ip_address}</p>
                    )}
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}

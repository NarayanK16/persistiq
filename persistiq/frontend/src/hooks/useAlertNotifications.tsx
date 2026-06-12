// @ts-nocheck
// frontend/src/hooks/useAlertNotifications.ts
//
// Drop this hook into DashboardPage.tsx:
//   import { useAlertNotifications } from '../hooks/useAlertNotifications'
//   // Inside DashboardPage component:
//   useAlertNotifications()
//
// That's it — it runs in the background and shows toast popups
// whenever a new high/critical alert arrives.

import { useEffect, useRef, useCallback } from 'react'
import toast from 'react-hot-toast'
import { alertsApi } from '../lib/api'
import { useAlertsStore, useAuthStore } from '../store'

const POLL_INTERVAL_MS = 30_000  // check every 30 seconds

export function useAlertNotifications() {
  const user          = useAuthStore(s => s.user)
  const { alerts, setAlerts } = useAlertsStore()
  const knownIds      = useRef<Set<string>>(new Set())
  const intervalRef   = useRef<ReturnType<typeof setInterval> | null>(null)

  const checkAlerts = useCallback(async () => {
    if (!user?.is_approved) return

    try {
      const data = await alertsApi.get()
      const incoming = data.alerts || []

      // On first load — populate known IDs silently (no toasts for existing)
      if (knownIds.current.size === 0) {
        incoming.forEach(a => knownIds.current.add(a.id))
        setAlerts(incoming)
        return
      }

      // Find alerts we haven't seen before
      const newAlerts = incoming.filter(a => !knownIds.current.has(a.id))

      if (newAlerts.length > 0) {
        // Register all new IDs
        newAlerts.forEach(a => knownIds.current.add(a.id))
        setAlerts(incoming)

        // Show a toast for each new alert
        newAlerts.forEach(alert => {
          const icon =
            alert.severity === 'critical' ? '🔴' :
            alert.severity === 'high'     ? '🟠' :
            alert.severity === 'medium'   ? '🟡' : 'ℹ️'

          const bgStyle =
            alert.severity === 'critical' ? { background: '#fef2f2', color: '#b91c1c' } :
            alert.severity === 'high'     ? { background: '#fff7ed', color: '#c2410c' } :
            alert.severity === 'medium'   ? { background: '#fffbeb', color: '#92400e' } :
                                            { background: '#eff6ff', color: '#1d4ed8' }

          toast(
            t => (
              <div
                style={{ display:'flex', alignItems:'flex-start', gap:10, maxWidth:320 }}
                onClick={() => toast.dismiss(t.id)}
              >
                <span style={{ fontSize:18, lineHeight:1 }}>{icon}</span>
                <div>
                  <p style={{ fontWeight:600, fontSize:13, marginBottom:2 }}>
                    {alert.student_name}
                    {alert.escalated ? ' · Escalated ↑' : ''}
                  </p>
                  <p style={{ fontSize:12, lineHeight:1.4 }}>{alert.message}</p>
                  <p style={{ fontSize:10, marginTop:4, opacity:0.7 }}>
                    Click to dismiss
                  </p>
                </div>
              </div>
            ),
            {
              duration:  alert.severity === 'critical' ? 8000 : 5000,
              style:     { ...bgStyle, border: '1px solid rgba(0,0,0,0.08)', maxWidth: 360 },
              position:  'top-right',
            }
          )
        })

        // Extra banner for multiple critical alerts
        const criticals = newAlerts.filter(a => a.severity === 'critical')
        if (criticals.length > 1) {
          toast.error(
            `${criticals.length} critical alerts require immediate attention`,
            { duration: 10000, position: 'top-center' }
          )
        }
      } else {
        // No new alerts — still update the store in case reads changed
        setAlerts(incoming)
      }
    } catch {
      // Silent fail — network issue, don't spam console
    }
  }, [user, setAlerts])

  useEffect(() => {
    if (!user?.is_approved) return

    // Run immediately on mount
    checkAlerts()

    // Then poll every 30 seconds
    intervalRef.current = setInterval(checkAlerts, POLL_INTERVAL_MS)

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [user, checkAlerts])
}

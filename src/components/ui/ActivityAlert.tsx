import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { CloseCircle, InfoCircle, TickCircle, Warning2 } from 'iconsax-reactjs'
import {
  ActivityAlertContext,
  type ActivityAlertOptions,
  type ActivityAlertTone,
} from './activityAlertContext'
import './ActivityAlert.css'

interface ActivityAlertItem extends ActivityAlertOptions {
  id: number
  tone: ActivityAlertTone
  durationMs: number
}

export function ActivityAlertProvider({ children }: { children: ReactNode }) {
  const [alerts, setAlerts] = useState<ActivityAlertItem[]>([])
  const nextIdRef = useRef(1)
  const timersRef = useRef<Map<number, number>>(new Map())

  const dismissAlert = useCallback((id: number) => {
    const timer = timersRef.current.get(id)
    if (timer !== undefined) {
      window.clearTimeout(timer)
      timersRef.current.delete(id)
    }
    setAlerts((previous) => previous.filter((item) => item.id !== id))
  }, [])

  const showActivityAlert = useCallback(
    ({ title, message, tone = 'success', durationMs = 4500 }: ActivityAlertOptions) => {
      const id = nextIdRef.current++
      setAlerts((previous) => [...previous.slice(-2), { id, title, message, tone, durationMs }])

      const timer = window.setTimeout(() => {
        timersRef.current.delete(id)
        setAlerts((previous) => previous.filter((item) => item.id !== id))
      }, durationMs)
      timersRef.current.set(id, timer)
    },
    [],
  )

  useEffect(() => {
    const timers = timersRef.current
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer))
      timers.clear()
    }
  }, [])

  return (
    <ActivityAlertContext.Provider value={{ showActivityAlert }}>
      {children}
      {alerts.length > 0 && (
        <div className="activity-alert-stack" aria-live="polite" aria-label="Activity notifications">
          {alerts.map((alert) => (
            <div
              className={`activity-alert is-${alert.tone}`}
              key={alert.id}
              role={alert.tone === 'error' ? 'alert' : 'status'}
            >
              <span className="activity-alert-icon" aria-hidden="true">
                {alert.tone === 'success' ? (
                  <TickCircle size={20} color="currentColor" variant="Bold" />
                ) : alert.tone === 'error' ? (
                  <Warning2 size={20} color="currentColor" variant="Bold" />
                ) : (
                  <InfoCircle size={20} color="currentColor" variant="Bold" />
                )}
              </span>
              <div className="activity-alert-body">
                <span className="activity-alert-kicker">
                  {alert.tone === 'success'
                    ? 'ACTIVITY COMPLETED'
                    : alert.tone === 'error'
                      ? 'ACTION FAILED'
                      : 'NOTICE'}
                </span>
                <strong className="activity-alert-title">{alert.title}</strong>
                <p className="activity-alert-message">{alert.message}</p>
              </div>
              <button
                aria-label="Dismiss notification"
                className="activity-alert-close"
                onClick={() => dismissAlert(alert.id)}
                type="button"
              >
                <CloseCircle size={18} color="currentColor" variant="Linear" />
              </button>
              <span
                className="activity-alert-progress"
                style={{ animationDuration: `${alert.durationMs}ms` }}
              />
            </div>
          ))}
        </div>
      )}
    </ActivityAlertContext.Provider>
  )
}

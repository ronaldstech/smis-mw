import { createContext, useContext } from 'react'

export type ActivityAlertTone = 'success' | 'info' | 'error'

export interface ActivityAlertOptions {
  title: string
  message: string
  tone?: ActivityAlertTone
  durationMs?: number
}

export interface ActivityAlertContextValue {
  showActivityAlert: (options: ActivityAlertOptions) => void
}

export const ActivityAlertContext = createContext<ActivityAlertContextValue | null>(null)

export function useActivityAlert(): ActivityAlertContextValue {
  const context = useContext(ActivityAlertContext)
  if (!context) {
    throw new Error('useActivityAlert must be used within an ActivityAlertProvider.')
  }
  return context
}

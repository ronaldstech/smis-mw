import { API_ENDPOINTS } from '../config/api'

export interface ActivityLogRecord {
  id: number
  event_type: string
  identifier: string | null
  details: string | null
  device: string | null
  login_time: string
  status: string
  reason: string | null
}

interface ActivityLogsResponse {
  logs?: ActivityLogRecord[]
  message?: string
}

export async function listActivityLogs(): Promise<ActivityLogRecord[]> {
  const response = await fetch(API_ENDPOINTS.activityLogs, {
    headers: { Accept: 'application/json' },
    credentials: 'include',
  })
  const result = await response.json().catch(() => null) as ActivityLogsResponse | null
  if (!response.ok) throw new Error(result?.message ?? 'Unable to load activity logs.')
  return Array.isArray(result?.logs) ? result.logs : []
}

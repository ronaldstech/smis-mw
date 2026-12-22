import { useCallback, useEffect, useMemo, useState } from 'react'
import { Activity, Refresh, SearchNormal1 } from 'iconsax-reactjs'
import { listActivityLogs, type ActivityLogRecord } from '../../services/activityLogService'
import './ActivityLogSection.css'

type ActivityDetails = { action?: string; actor_name?: string | null; actor_role?: string | null; record?: Record<string, unknown> }

function getDetails(value: string | null): ActivityDetails {
  if (!value) return {}
  try { return JSON.parse(value) as ActivityDetails } catch { return {} }
}

function describe(log: ActivityLogRecord, details: ActivityDetails): string {
  const action = details.action ?? log.event_type
  const record = details.record ?? {}
  const subject = String(record.name ?? record.student_name ?? record.staff_name ?? record.code ?? '')
  const normalized = action.replaceAll('_', ' ')
  return subject ? `${normalized} · ${subject}` : normalized
}

function formatDate(value: string): string {
  const date = new Date(value.replace(' ', 'T'))
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

export function ActivityLogSection() {
  const [logs, setLogs] = useState<ActivityLogRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')

  const loadLogs = useCallback(async () => {
    setLoading(true)
    setError('')
    try { setLogs(await listActivityLogs()) } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load activity logs.')
    } finally { setLoading(false) }
  }, [])

  useEffect(() => { void loadLogs() }, [loadLogs])

  const filtered = useMemo(() => logs.filter((log) => {
    const details = getDetails(log.details)
    const haystack = [log.identifier, log.event_type, log.status, log.reason, details.actor_name, details.actor_role, log.details].join(' ').toLowerCase()
    return haystack.includes(query.toLowerCase()) && (status === 'all' || log.status.toLowerCase() === status)
  }), [logs, query, status])

  return (
    <section className="activity-log-screen">
      <div className="activity-log-heading">
        <div><p className="dashboard-eyebrow">SYSTEM ADMINISTRATION</p><h1>Activity log</h1><p>Review sign-ins and changes recorded across the system.</p></div>
        <button className="activity-refresh" onClick={() => void loadLogs()} disabled={loading} type="button"><Refresh size={17} color="currentColor" variant="Linear" />Refresh</button>
      </div>
      <div className="activity-log-summary"><span className="activity-summary-icon"><Activity size={20} color="currentColor" variant="Linear" /></span><div><strong>{logs.length}</strong><span> recorded events</span></div><small>Most recent 50 events</small></div>
      <div className="activity-log-toolbar">
        <label className="activity-search"><SearchNormal1 size={17} color="currentColor" variant="Linear" /><input aria-label="Search activity logs" onChange={(event) => setQuery(event.target.value)} placeholder="Search activity, user, or details" value={query} /></label>
        <label className="activity-filter"><span>Status</span><select aria-label="Filter by status" onChange={(event) => setStatus(event.target.value)} value={status}><option value="all">All statuses</option><option value="success">Success</option><option value="failure">Failure</option></select></label>
      </div>
      {error && <div className="activity-log-error" role="alert">{error}<button onClick={() => void loadLogs()} type="button">Try again</button></div>}
      <div className="activity-table-wrap"><table className="activity-table"><thead><tr><th>Activity</th><th>User</th><th>Device</th><th>Status</th><th>Date and time</th></tr></thead>
        <tbody>{loading ? <tr><td className="activity-table-message" colSpan={5}>Loading activity logs…</td></tr> : filtered.length ? filtered.map((log) => {
          const details = getDetails(log.details)
          const actor = details.actor_name || log.identifier || 'System'
          return <tr key={log.id}><td><strong>{describe(log, details)}</strong>{log.reason && <small>{log.reason}</small>}</td><td>{actor}{details.actor_role && <small>{details.actor_role.replaceAll('_', ' ')}</small>}</td><td>{log.device || '—'}</td><td><span className={`activity-status ${log.status.toLowerCase() === 'success' ? 'is-success' : 'is-failure'}`}>{log.status || 'Unknown'}</span></td><td>{formatDate(log.login_time)}</td></tr>
        }) : <tr><td className="activity-table-message" colSpan={5}>{error ? 'Activity could not be loaded.' : query || status !== 'all' ? 'No events match your filters.' : 'No activity has been recorded yet.'}</td></tr>}</tbody>
      </table></div>
    </section>
  )
}

import { useEffect, useMemo, useState } from 'react'
import { Refresh, SearchNormal1 } from 'iconsax-reactjs'
import { listSubjectTeachers, type SubjectTeacherRecord } from '../../services/subjectTeacherService'
import { loadMarksForAssignment, type StudentMarkRow } from '../../services/markService'
import { schoolModeLabel } from '../../services/schoolMode'
import './SchoolsSection.css'
import './ResultsSection.css'

interface AssignmentProgress {
  assignment: SubjectTeacherRecord
  students: StudentMarkRow[]
  error: string | null
}

interface StaffProgress {
  staffId: number
  staffName: string
  staffNumber: string
  assignments: AssignmentProgress[]
  assigned: number
  entered: number
  scoreTotal: number
  scored: number
  lastEntry: string | null
}

function countEntered(students: StudentMarkRow[]): number {
  return students.filter((student) => student.mark_id !== null).length
}

function latestEntry(students: StudentMarkRow[]): string | null {
  const dates = students.map((student) => student.updated_at).filter((value): value is string => Boolean(value))
  return dates.sort().at(-1) ?? null
}

function displayDate(value: string | null): string {
  if (!value) return '—'
  const date = new Date(value.replace(' ', 'T'))
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString()
}

export function ResultsSection() {
  const [progress, setProgress] = useState<AssignmentProgress[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [completionFilter, setCompletionFilter] = useState<'All' | 'Complete' | 'In progress' | 'Not started'>('All')

  const loadResults = async () => {
    setIsLoading(true)
    setLoadError(null)
    try {
      const assignments = await listSubjectTeachers()
      const assignmentProgress = await Promise.all(assignments.map(async (assignment): Promise<AssignmentProgress> => {
        try {
          const result = await loadMarksForAssignment(assignment.id)
          return { assignment, students: result.students, error: null }
        } catch (error) {
          return {
            assignment,
            students: [],
            error: error instanceof Error ? error.message : 'Unable to load marks.',
          }
        }
      }))
      setProgress(assignmentProgress)
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Unable to load results analysis.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    void loadResults()
  }, [])

  const staffRows = useMemo<StaffProgress[]>(() => {
    const byStaff = new Map<number, StaffProgress>()
    for (const item of progress) {
      const { assignment, students } = item
      const staff = byStaff.get(assignment.staff_id) ?? {
        staffId: assignment.staff_id,
        staffName: assignment.staff_name,
        staffNumber: assignment.staff_number,
        assignments: [],
        assigned: 0,
        entered: 0,
        scoreTotal: 0,
        scored: 0,
        lastEntry: null,
      }
      const entered = countEntered(students)
      const scoreRows = students.filter((student) => student.mark_id !== null && student.score !== null)
      const last = latestEntry(students)
      staff.assignments.push(item)
      staff.assigned += students.length
      staff.entered += entered
      staff.scoreTotal += scoreRows.reduce((total, student) => total + Number(student.score), 0)
      staff.scored += scoreRows.length
      if (last && (!staff.lastEntry || last > staff.lastEntry)) staff.lastEntry = last
      byStaff.set(assignment.staff_id, staff)
    }
    const query = search.trim().toLowerCase()
    return [...byStaff.values()]
      .filter((staff) => {
        const matchesSearch = query === '' ||
          staff.staffName.toLowerCase().includes(query) ||
          staff.staffNumber.toLowerCase().includes(query) ||
          staff.assignments.some(({ assignment }) =>
            `${assignment.subject_name} ${assignment.class_level} ${assignment.school_name}`.toLowerCase().includes(query),
          )
        const percent = staff.assigned > 0 ? (staff.entered / staff.assigned) * 100 : 0
        const matchesCompletion = completionFilter === 'All' ||
          (completionFilter === 'Complete' && percent === 100) ||
          (completionFilter === 'Not started' && staff.entered === 0) ||
          (completionFilter === 'In progress' && staff.entered > 0 && percent < 100)
        return matchesSearch && matchesCompletion
      })
      .sort((a, b) => a.staffName.localeCompare(b.staffName))
  }, [progress, search, completionFilter])

  const totals = useMemo(() => {
    const assigned = progress.reduce((total, item) => total + item.students.length, 0)
    const entered = progress.reduce((total, item) => total + countEntered(item.students), 0)
    const activeStaff = new Set(progress.filter((item) => item.assignment.status === 'Active').map((item) => item.assignment.staff_id)).size
    const errors = progress.filter((item) => item.error).length
    return { assigned, entered, activeStaff, errors }
  }, [progress])
  const completionPercent = totals.assigned > 0 ? Math.round((totals.entered / totals.assigned) * 100) : 0

  return (
    <section className="schools-page results-page" aria-label="Results analysis">
      <div className="schools-heading results-heading">
        <div>
          <p className="dashboard-eyebrow">ACADEMICS</p>
          <h1>Results analysis</h1>
          <p className="schools-subtitle">Review mark entry progress for staff and their assigned classes.</p>
        </div>
        <button className="schools-secondary-btn" disabled={isLoading} onClick={() => void loadResults()} type="button">
          <Refresh size={16} color="currentColor" variant="Linear" /> Refresh results
        </button>
      </div>

      <div className="schools-stats results-stats" aria-label="Mark entry summary">
        <article className="schools-stat-card"><span className="stat-label">ASSIGNED STAFF</span><strong className="stat-value">{totals.activeStaff}</strong><small className="stat-meta">With active assignments</small></article>
        <article className="schools-stat-card"><span className="stat-label">LEARNER MARKS ENTERED</span><strong className="stat-value">{totals.entered}</strong><small className="stat-meta">Of {totals.assigned} assigned learners</small></article>
        <article className="schools-stat-card"><span className="stat-label">OVERALL COMPLETION</span><strong className="stat-value">{completionPercent}%</strong><small className="stat-meta">Across the current school mode</small></article>
        <article className="schools-stat-card"><span className="stat-label">ASSIGNMENTS</span><strong className="stat-value">{progress.length}</strong><small className="stat-meta">{totals.errors ? `${totals.errors} failed to load` : 'All assignment mark lists loaded'}</small></article>
      </div>

      {loadError && <div className="schools-banner is-error" role="alert"><span>{loadError}</span><button className="schools-secondary-btn" onClick={() => void loadResults()} type="button">Retry</button></div>}

      <div className="schools-panel">
        <div className="schools-toolbar">
          <label className="schools-search"><SearchNormal1 size={16} color="currentColor" variant="Linear" /><input aria-label="Search results by staff, subject, class, or school" onChange={(event) => setSearch(event.target.value)} placeholder="Search staff, subject, class, or school..." type="search" value={search} /></label>
          <div className="schools-filters"><select aria-label="Filter by mark entry completion" onChange={(event) => setCompletionFilter(event.target.value as typeof completionFilter)} value={completionFilter}><option value="All">All completion</option><option value="Complete">Complete</option><option value="In progress">In progress</option><option value="Not started">Not started</option></select></div>
        </div>

        <div className="schools-table-wrap">
          <table className="schools-table results-table">
            <thead><tr><th>Staff</th><th>Completion</th><th>Assignments</th><th>Learners</th><th>Marks entered</th><th>Average score</th><th>Latest entry</th></tr></thead>
            <tbody>
              {isLoading ? <tr><td className="schools-empty-cell" colSpan={7}>Loading mark entry progress...</td></tr> : staffRows.length === 0 ? <tr><td className="schools-empty-cell" colSpan={7}>{progress.length === 0 ? 'No subject teacher assignments found for this school mode.' : 'No assigned staff match your search or completion filter.'}</td></tr> : staffRows.map((staff) => {
                const percentage = staff.assigned > 0 ? Math.round((staff.entered / staff.assigned) * 100) : 0
                const average = staff.scored > 0 ? (staff.scoreTotal / staff.scored).toFixed(1) : '—'
                return (
                  <tr key={staff.staffId}>
                    <td><div className="results-staff"><strong>{staff.staffName}</strong><small>{staff.staffNumber}</small></div></td>
                    <td><div className="results-progress"><span><i style={{ width: `${percentage}%` }} /></span><strong>{percentage}%</strong></div></td>
                    <td><details className="results-assignment-details"><summary>{staff.assignments.length} assignment{staff.assignments.length === 1 ? '' : 's'}</summary><div className="results-assignment-list">{staff.assignments.map(({ assignment, students, error }) => {
                      const entered = countEntered(students)
                      const scored = students.filter((student) => student.mark_id !== null && student.score !== null)
                      const avg = scored.length ? (scored.reduce((sum, student) => sum + Number(student.score), 0) / scored.length).toFixed(1) : '—'
                      return <div className="results-assignment-item" key={assignment.id}><strong>{assignment.subject_name} · {assignment.class_level}</strong><span>{assignment.school_name} · {schoolModeLabel(assignment.school_mode)} · {assignment.year_label}</span><span>{error ? error : `${entered} / ${students.length} marks · average ${avg}`}</span></div>
                    })}</div></details></td>
                    <td>{staff.assigned}</td>
                    <td>{staff.entered} / {staff.assigned}</td>
                    <td>{average}{staff.scored > 0 ? '%' : ''}</td>
                    <td>{displayDate(staff.lastEntry)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {totals.errors > 0 && <p className="results-load-note">Some assignment mark lists could not be loaded. Refresh or check the assignment details for errors.</p>}
      </div>
    </section>
  )
}

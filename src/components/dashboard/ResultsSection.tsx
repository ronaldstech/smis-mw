import { useEffect, useMemo, useState } from 'react'
import { DocumentDownload, Refresh, SearchNormal1 } from 'iconsax-reactjs'
import { useActivityAlert } from '../ui/activityAlertContext'
import { listSubjectTeachers, type SubjectTeacherRecord } from '../../services/subjectTeacherService'
import { loadMarksForAssignment, type GradingRule, type StudentMarkRow } from '../../services/markService'
import type { AssessmentRecord } from '../../services/assessmentService'
import { downloadAssignmentResultPdf } from '../../utils/resultPdf'
import './SchoolsSection.css'
import './ResultsSection.css'

interface AssignmentProgress {
  assignment: SubjectTeacherRecord
  students: StudentMarkRow[]
  assessments: AssessmentRecord[]
  gradingRules: GradingRule[]
  error: string | null
}

function countEntered(students: StudentMarkRow[], assessments: AssessmentRecord[] = []): number {
  return students.filter((student) =>
    student.mark_id !== null || assessments.some((assessment) =>
      student.assessment_scores?.some((score) => score.assessment_id === assessment.id && score.score !== null),
    ),
  ).length
}

function weightedStudentScore(student: StudentMarkRow, assessments: AssessmentRecord[]): number | null {
  const hasAssessmentScore = assessments.some((assessment) =>
    student.assessment_scores?.some((score) => score.assessment_id === assessment.id && score.score !== null),
  )
  if (student.score === null && !hasAssessmentScore) return null

  const assessmentWeight = assessments.reduce((total, assessment) => total + assessment.weight, 0)
  const endTermWeight = Math.max(0, 100 - assessmentWeight)
  const endTermTotal = student.score === null ? 0 : (student.score / 100) * endTermWeight
  return assessments.reduce((total, assessment) => {
    const score = student.assessment_scores?.find((entry) => entry.assessment_id === assessment.id)?.score
    return total + (score === undefined || score === null || assessment.max_score <= 0
      ? 0
      : (score / assessment.max_score) * assessment.weight)
  }, endTermTotal)
}

async function loadAssignmentProgress(assignments: SubjectTeacherRecord[]): Promise<AssignmentProgress[]> {
  const progress = new Array<AssignmentProgress>(assignments.length)
  let nextIndex = 0
  const loadNext = async () => {
    while (true) {
      const index = nextIndex++
      if (index >= assignments.length) return
      const assignment = assignments[index]
      try {
        const result = await loadMarksForAssignment(assignment.id, assignment.school_mode)
        progress[index] = {
          assignment,
          students: result.students,
          assessments: Array.isArray(result.assessments) ? result.assessments : [],
          gradingRules: Array.isArray(result.grading_rules) ? result.grading_rules : [],
          error: null,
        }
      } catch (error) {
        progress[index] = {
          assignment,
          students: [],
          assessments: [],
          gradingRules: [],
          error: error instanceof Error ? error.message : 'Unable to load marks.',
        }
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(4, assignments.length) }, () => loadNext()))
  return progress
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
  const { showActivityAlert } = useActivityAlert()

  const loadResults = async () => {
    setIsLoading(true)
    setLoadError(null)
    try {
      const assignments = await listSubjectTeachers()
      const assignmentProgress = await loadAssignmentProgress(assignments)
      setProgress(assignmentProgress)
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Unable to load results analysis.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    listSubjectTeachers()
      .then((assignments) => loadAssignmentProgress(assignments))
      .then((assignmentProgress) => {
        if (!cancelled) setProgress(assignmentProgress)
      })
      .catch((error: unknown) => {
        if (!cancelled) setLoadError(error instanceof Error ? error.message : 'Unable to load results analysis.')
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const assignmentRows = useMemo<AssignmentProgress[]>(() => {
    const query = search.trim().toLowerCase()
    return progress
      .filter(({ assignment, students, assessments, error }) => {
        const matchesSearch = query === '' ||
          `${assignment.staff_name} ${assignment.staff_number} ${assignment.subject_name} ${assignment.subject_code} ${assignment.class_level} ${assignment.school_name} ${assignment.year_label}`.toLowerCase().includes(query)
        const entered = countEntered(students, assessments)
        const percent = students.length > 0 ? (entered / students.length) * 100 : 0
        const matchesCompletion = completionFilter === 'All' || (!error && (
          (completionFilter === 'Complete' && percent === 100) ||
          (completionFilter === 'Not started' && entered === 0) ||
          (completionFilter === 'In progress' && entered > 0 && percent < 100)
        ))
        return matchesSearch && matchesCompletion
      })
      .sort((a, b) =>
        a.assignment.staff_name.localeCompare(b.assignment.staff_name) ||
        a.assignment.subject_name.localeCompare(b.assignment.subject_name) ||
        a.assignment.class_level.localeCompare(b.assignment.class_level),
      )
  }, [progress, search, completionFilter])

  const totals = useMemo(() => {
    const assigned = progress.reduce((total, item) => total + item.students.length, 0)
    const entered = progress.reduce((total, item) => total + countEntered(item.students, item.assessments), 0)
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
        <article className="schools-stat-card"><span className="stat-label">OVERALL COMPLETION</span><strong className="stat-value">{completionPercent}%</strong><small className="stat-meta">{totals.errors ? `Partial: ${totals.errors} assignment lists failed to load` : `Of ${totals.assigned} assigned learners`}</small></article>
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
            <thead><tr><th>Staff</th><th>Completion</th><th>Subject / class</th><th>Learners</th><th>Marks entered</th><th>Average score</th><th>Latest entry</th><th className="actions-col">PDF</th></tr></thead>
            <tbody>
              {isLoading ? (
                <tr><td className="schools-empty-cell" colSpan={8}>Loading mark entry progress...</td></tr>
              ) : assignmentRows.length === 0 ? (
                <tr><td className="schools-empty-cell" colSpan={8}>{progress.length === 0 ? 'No subject teacher assignments found for this school mode.' : 'No assignments match your search or completion filter.'}</td></tr>
              ) : assignmentRows.map(({ assignment, students, assessments, gradingRules, error }) => {
                const entered = countEntered(students, assessments)
                const percentage = students.length > 0 ? Math.round((entered / students.length) * 100) : 0
                const scored = students
                  .map((student) => weightedStudentScore(student, assessments))
                  .filter((score): score is number => score !== null)
                const average = scored.length > 0
                  ? (scored.reduce((total, score) => total + score, 0) / scored.length).toFixed(1)
                  : '—'
                return (
                  <tr key={assignment.id}>
                    <td><div className="results-staff"><strong>{assignment.staff_name}</strong><small>{assignment.staff_number}</small></div></td>
                    <td><div className="results-progress"><span><i style={{ width: `${percentage}%` }} /></span><strong>{percentage}%</strong></div></td>
                    <td><div className="results-subject"><strong>{assignment.subject_name}</strong><small>{assignment.class_level}</small></div></td>
                    <td>{error ? '—' : students.length}</td>
                    <td className={error ? 'results-error-cell' : undefined} title={error ?? undefined}>
                      {error ? `Load failed: ${error}` : `${entered} / ${students.length}`}
                    </td>
                    <td>{average}{scored.length > 0 ? '%' : ''}</td>
                    <td>{error ? '—' : displayDate(latestEntry(students))}</td>
                    <td className="actions-col">
                      <div className="row-actions">
                        <button
                          aria-label={`Download PDF for ${assignment.subject_name} ${assignment.class_level}`}
                          className="icon-action-btn results-pdf-btn"
                          disabled={Boolean(error) || students.length === 0}
                          onClick={() => {
                            const filename = downloadAssignmentResultPdf({
                              assignment,
                              students,
                              assessments,
                              gradingRules,
                              enteredCount: entered,
                              averageScore: average,
                              weightedScoreForStudent: weightedStudentScore,
                            })
                            showActivityAlert({
                              title: 'Result PDF downloaded',
                              message: `${filename} has been downloaded.`,
                            })
                          }}
                          title="Download result PDF"
                          type="button"
                        >
                          <DocumentDownload size={16} color="currentColor" variant="Linear" />
                        </button>
                      </div>
                    </td>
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

import { useEffect, useMemo, useState } from 'react'
import { Chart, SearchNormal1, TickCircle, Trash } from 'iconsax-reactjs'
import { useActivityAlert } from '../ui/activityAlertContext'
import type { AuthenticatedUser } from '../../services/authService'
import { listSubjectTeachers, type SubjectTeacherRecord } from '../../services/subjectTeacherService'
import {
  deleteMark,
  loadMarksForAssignment,
  saveMarksBatch,
  type GradingRule,
  type MarkEntryInput,
  type StudentMarkRow,
} from '../../services/markService'
import { schoolModeLabel } from '../../services/schoolMode'
import './SchoolsSection.css'
import './MarksEntrySection.css'

function resolvePreviewGrade(
  rawValue: string,
  rules: GradingRule[],
): { grade: string; remark: string; valid: boolean } {
  const trimmed = rawValue.trim()
  if (trimmed === '') return { grade: '', remark: '', valid: true }
  const numeric = Number(trimmed)
  if (!Number.isFinite(numeric) || numeric < 0 || numeric > 100) {
    return { grade: 'Invalid', remark: 'Enter 0–100', valid: false }
  }
  const rounded = Math.round(numeric)
  const matched = rules.find((rule) => rounded >= rule.min_score && rounded <= rule.max_score)
  return {
    grade: matched?.grade ?? '',
    remark: matched?.remark ?? '',
    valid: true,
  }
}

export function MarksEntrySection({ user }: { user: AuthenticatedUser }) {
  const isSchoolAdmin = user.role.trim().toLowerCase() === 'school_admin'
  const [assignments, setAssignments] = useState<SubjectTeacherRecord[]>([])
  const [selectedId, setSelectedId] = useState<number>(0)
  const [classFilter, setClassFilter] = useState<string>('All')
  const [search, setSearch] = useState('')
  const [roster, setRoster] = useState<StudentMarkRow[]>([])
  const [rules, setRules] = useState<GradingRule[]>([])
  const [draftScores, setDraftScores] = useState<Record<number, string>>({})
  const [loadingAssignments, setLoadingAssignments] = useState(true)
  const [loadedAssignmentId, setLoadedAssignmentId] = useState<number>(0)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const { showActivityAlert } = useActivityAlert()

  const loadAssignments = () => {
    setLoadingAssignments(true)
    setLoadError(null)
    void listSubjectTeachers()
      .then((rows) => {
        const activeRows = rows.filter((row) => row.status === 'Active')
        setAssignments(activeRows)
        setSelectedId((prev) =>
          activeRows.some((item) => item.id === prev) ? prev : (activeRows[0]?.id ?? 0),
        )
      })
      .catch((error: unknown) => {
        setLoadError(error instanceof Error ? error.message : 'Unable to load subject teacher assignments.')
      })
      .finally(() => {
        setLoadingAssignments(false)
      })
  }

  useEffect(() => {
    let cancelled = false
    listSubjectTeachers()
      .then((rows) => {
        if (cancelled) return
        const activeRows = rows.filter((row) => row.status === 'Active')
        setAssignments(activeRows)
        setSelectedId((prev) =>
          activeRows.some((item) => item.id === prev) ? prev : (activeRows[0]?.id ?? 0),
        )
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : 'Unable to load subject teacher assignments.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingAssignments(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const filteredAssignments = useMemo(
    () =>
      assignments.filter(
        (item) => classFilter === 'All' || item.class_level === classFilter,
      ),
    [assignments, classFilter],
  )

  const activeAssignment = useMemo(
    () => filteredAssignments.find((item) => item.id === selectedId) ?? filteredAssignments[0] ?? null,
    [filteredAssignments, selectedId],
  )

  useEffect(() => {
    if (!activeAssignment) return
    let cancelled = false
    loadMarksForAssignment(activeAssignment.id)
      .then((data) => {
        if (cancelled) return
        setRoster(data.students)
        setRules(data.grading_rules)
        const initialDrafts: Record<number, string> = {}
        for (const student of data.students) {
          initialDrafts[student.student_id] = student.score === null ? '' : String(student.score)
        }
        setDraftScores(initialDrafts)
        setLoadError(null)
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : 'Unable to load student marks.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedAssignmentId(activeAssignment.id)
      })
    return () => {
      cancelled = true
    }
  }, [activeAssignment])

  const loadingRoster = Boolean(activeAssignment && loadedAssignmentId !== activeAssignment.id)
  const activeRoster = useMemo(() => (activeAssignment ? roster : []), [activeAssignment, roster])
  const activeRules = useMemo(() => (activeAssignment ? rules : []), [activeAssignment, rules])

  const visibleStudents = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return activeRoster
    return activeRoster.filter(
      (student) =>
        student.full_name.toLowerCase().includes(query) ||
        student.student_number.toLowerCase().includes(query),
    )
  }, [activeRoster, search])

  const dirtyEntries = useMemo(() => {
    const changes: MarkEntryInput[] = []
    let hasInvalid = false

    for (const student of activeRoster) {
      const draft = (draftScores[student.student_id] ?? '').trim()
      const saved = student.score === null ? '' : String(student.score)
      if (draft === saved) continue

      if (draft === '') {
        if (student.mark_id !== null) {
          changes.push({ student_id: student.student_id, score: null })
        }
        continue
      }

      const numeric = Number(draft)
      if (!Number.isFinite(numeric) || numeric < 0 || numeric > 100) {
        hasInvalid = true
        continue
      }
      changes.push({ student_id: student.student_id, score: numeric })
    }

    return { changes, hasInvalid }
  }, [activeRoster, draftScores])

  const stats = useMemo(() => {
    const entered = activeRoster.filter((student) => student.score !== null)
    const average =
      entered.length > 0
        ? (entered.reduce((sum, student) => sum + (student.score ?? 0), 0) / entered.length).toFixed(1)
        : '—'
    const passing = entered.filter(
      (student) => student.grade !== '' && student.grade !== 'F' && student.grade !== '9',
    )
    const passRate =
      entered.length > 0 && activeRules.length > 0
        ? `${Math.round((passing.length / entered.length) * 100)}%`
        : '—'

    return {
      totalStudents: activeRoster.length,
      enteredCount: entered.length,
      average,
      passRate,
    }
  }, [activeRoster, activeRules.length])

  const handleSaveAll = async () => {
    if (!activeAssignment || dirtyEntries.hasInvalid || dirtyEntries.changes.length === 0) return
    setSaving(true)
    setLoadError(null)

    try {
      const result = await saveMarksBatch(activeAssignment.id, dirtyEntries.changes)
      const updatedRoster = result.students ?? roster
      setRoster(updatedRoster)
      const nextDrafts: Record<number, string> = {}
      for (const student of updatedRoster) {
        nextDrafts[student.student_id] = student.score === null ? '' : String(student.score)
      }
      setDraftScores(nextDrafts)
      showActivityAlert({
        title: 'Marks saved',
        message: `${activeAssignment.subject_name} (${activeAssignment.class_level}): ${result.message ?? 'Marks updated.'}`,
      })
    } catch (error) {
      showActivityAlert({
        title: 'Unable to save marks',
        message: error instanceof Error ? error.message : 'Unable to save marks.',
        tone: 'error',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleClearSingleMark = async (student: StudentMarkRow) => {
    if (student.mark_id === null) {
      setDraftScores((previous) => ({ ...previous, [student.student_id]: '' }))
      return
    }
    setSaving(true)
    try {
      await deleteMark(student.mark_id)
      setRoster((previous) =>
        previous.map((item) =>
          item.student_id === student.student_id
            ? { ...item, mark_id: null, score: null, grade: '', remark: '' }
            : item,
        ),
      )
      setDraftScores((previous) => ({ ...previous, [student.student_id]: '' }))
      showActivityAlert({
        title: 'Mark cleared',
        message: `Cleared ${student.full_name}'s mark for ${activeAssignment?.subject_name ?? 'this subject'}.`,
      })
    } catch (error) {
      showActivityAlert({
        title: 'Unable to clear mark',
        message: error instanceof Error ? error.message : 'Unable to clear mark.',
        tone: 'error',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="schools-page" aria-label="Enter marks">
      <div className="schools-heading">
        <div>
          <p className="dashboard-eyebrow">RESULTS &amp; ASSESSMENT</p>
          <h1>Enter Marks</h1>
          <p className="schools-subtitle">
            Record scores for assigned subject teachers and automatically apply the school grading key.
          </p>
        </div>
        <button
          className="schools-primary-btn"
          disabled={saving || dirtyEntries.hasInvalid || dirtyEntries.changes.length === 0}
          onClick={() => void handleSaveAll()}
          type="button"
        >
          <TickCircle size={18} color="currentColor" variant="Linear" />
          {saving
            ? 'Saving...'
            : dirtyEntries.changes.length > 0
              ? `Save marks (${dirtyEntries.changes.length})`
              : 'Save marks'}
        </button>
      </div>

      <div className="marks-selector-card">
        <div className="marks-selector-fields">
          <label className="form-field">
            <span>Assigned subject teacher</span>
            <select
              disabled={loadingAssignments || filteredAssignments.length === 0}
              onChange={(event) => setSelectedId(Number(event.target.value))}
              value={activeAssignment?.id ?? ''}
            >
              {filteredAssignments.length === 0 ? (
                <option value="">No active subject teacher assignments</option>
              ) : (
                filteredAssignments.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.subject_name} ({item.subject_code}) — {item.class_level} — {item.staff_name} ({item.year_label})
                  </option>
                ))
              )}
            </select>
          </label>

          <label className="form-field">
            <span>Filter by class</span>
            <select
              onChange={(event) => setClassFilter(event.target.value)}
              value={classFilter}
            >
              <option value="All">All classes</option>
              <option value="Form 1">Form 1</option>
              <option value="Form 2">Form 2</option>
              <option value="Form 3">Form 3</option>
              <option value="Form 4">Form 4</option>
            </select>
          </label>

          <label className="form-field">
            <span>Search student</span>
            <div className="schools-search" style={{ width: '100%' }}>
              <SearchNormal1 size={16} color="currentColor" variant="Linear" />
              <input
                aria-label="Search student"
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Name or student #..."
                type="search"
                value={search}
              />
            </div>
          </label>
        </div>

        <button className="schools-secondary-btn" onClick={loadAssignments} type="button">
          Refresh
        </button>
      </div>

      <div className="schools-stats" aria-label="Marks summary">
        <article className="schools-stat-card">
          <span className="stat-label">CLASS STUDENTS</span>
          <strong className="stat-value">{stats.totalStudents}</strong>
          <small className="stat-meta">{activeAssignment?.class_level ?? 'No class selected'}</small>
        </article>
        <article className="schools-stat-card">
          <span className="stat-label">MARKS ENTERED</span>
          <strong className="stat-value">{stats.enteredCount}</strong>
          <small className="stat-meta">Saved in database</small>
        </article>
        <article className="schools-stat-card">
          <span className="stat-label">CLASS AVERAGE</span>
          <strong className="stat-value">{stats.average}</strong>
          <small className="stat-meta">Out of 100</small>
        </article>
        <article className="schools-stat-card">
          <span className="stat-label">PASS RATE</span>
          <strong className="stat-value">{stats.passRate}</strong>
          <small className="stat-meta">Based on grading key</small>
        </article>
      </div>

      <div className="schools-panel">
        {activeAssignment && (
          <div className="marks-assignment-meta">
            <span><strong>Teacher:</strong> {activeAssignment.staff_name} ({activeAssignment.staff_number})</span>
            <span>·</span>
            <span><strong>Subject:</strong> {activeAssignment.subject_name} ({activeAssignment.subject_code})</span>
            <span>·</span>
            <span><strong>Year:</strong> {activeAssignment.year_label}</span>
            <span>·</span>
            <span><strong>Mode:</strong> {schoolModeLabel(activeAssignment.school_mode)}</span>
            {!isSchoolAdmin && (
              <>
                <span>·</span>
                <span><strong>School:</strong> {activeAssignment.school_name}</span>
              </>
            )}
          </div>
        )}

        {activeAssignment && !loadingRoster && activeRules.length === 0 && (
          <p className="marks-notice-note">
            No grading key configured for {activeAssignment.class_level === 'Form 1' || activeAssignment.class_level === 'Form 2' ? 'Junior' : 'Senior'} level in this school yet. Marks will still save, and grades will populate once grading keys are added.
          </p>
        )}

        {loadError && (
          <div className="schools-banner is-error" role="alert">
            <span>{loadError}</span>
            <button className="schools-secondary-btn" onClick={loadAssignments} type="button">Retry</button>
          </div>
        )}

        <div className="schools-table-wrap">
          <table className="schools-table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Class</th>
                <th>Score (0–100)</th>
                <th>Grade</th>
                <th>Remark</th>
                <th>Status</th>
                <th className="actions-col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loadingAssignments || loadingRoster ? (
                <tr>
                  <td className="schools-empty-cell" colSpan={7}>Loading student roster...</td>
                </tr>
              ) : !activeAssignment ? (
                <tr>
                  <td className="schools-empty-cell" colSpan={7}>
                    Assign a subject teacher under Academics → Subject Teachers before entering marks.
                  </td>
                </tr>
              ) : visibleStudents.length === 0 ? (
                <tr>
                  <td className="schools-empty-cell" colSpan={7}>
                    {activeRoster.length === 0
                      ? `No active students enrolled in ${activeAssignment.class_level} for ${activeAssignment.school_name}.`
                      : 'No students match your search.'}
                  </td>
                </tr>
              ) : (
                visibleStudents.map((student) => {
                  const draft = draftScores[student.student_id] ?? ''
                  const saved = student.score === null ? '' : String(student.score)
                  const isDirty = draft.trim() !== saved
                  const preview = resolvePreviewGrade(draft, activeRules)

                  return (
                    <tr key={student.student_id}>
                      <td>
                        <div className="school-name-cell">
                          <span className="school-row-icon" aria-hidden="true">
                            <Chart size={17} color="currentColor" variant="Linear" />
                          </span>
                          <div>
                            <strong>{student.full_name}</strong>
                            <small>{student.student_number}</small>
                          </div>
                        </div>
                      </td>
                      <td><span className="type-pill">{student.class_level}</span></td>
                      <td>
                        <input
                          aria-label={`Score for ${student.full_name}`}
                          className={`marks-score-input${!preview.valid ? ' is-invalid' : isDirty ? ' is-dirty' : ''}`}
                          max={100}
                          min={0}
                          onChange={(event) =>
                            setDraftScores((previous) => ({
                              ...previous,
                              [student.student_id]: event.target.value,
                            }))
                          }
                          placeholder="—"
                          step="0.01"
                          type="number"
                          value={draft}
                        />
                      </td>
                      <td>
                        <span className="type-pill">
                          {preview.grade || student.grade || '—'}
                        </span>
                      </td>
                      <td>{preview.remark || student.remark || '—'}</td>
                      <td>
                        <span
                          className={`status-pill ${
                            !preview.valid
                              ? 'is-inactive'
                              : isDirty
                                ? 'is-leave'
                                : student.mark_id !== null
                                  ? 'is-active'
                                  : 'is-inactive'
                          }`}
                        >
                          <span />
                          {!preview.valid
                            ? 'Invalid'
                            : isDirty
                              ? 'Unsaved'
                              : student.mark_id !== null
                                ? 'Saved'
                                : 'Pending'}
                        </span>
                      </td>
                      <td className="actions-col">
                        <div className="row-actions">
                          <button
                            aria-label={`Clear mark for ${student.full_name}`}
                            className="icon-action-btn is-danger"
                            disabled={saving || (student.mark_id === null && draft === '')}
                            onClick={() => void handleClearSingleMark(student)}
                            title="Clear mark"
                            type="button"
                          >
                            <Trash size={16} color="currentColor" variant="Linear" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="schools-table-footer">
          <span>
            Showing {visibleStudents.length} of {activeRoster.length} student{activeRoster.length === 1 ? '' : 's'}
          </span>
          <span>
            {dirtyEntries.hasInvalid
              ? 'Fix invalid scores (0–100) before saving'
              : dirtyEntries.changes.length > 0
                ? `${dirtyEntries.changes.length} unsaved change${dirtyEntries.changes.length === 1 ? '' : 's'}`
                : 'All changes saved'}
          </span>
        </div>
      </div>
    </section>
  )
}

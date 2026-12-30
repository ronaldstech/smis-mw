import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Refresh, SearchNormal1, TickCircle, Trash } from 'iconsax-reactjs'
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
import { listAssessments, type AssessmentRecord } from '../../services/assessmentService'
import './SchoolsSection.css'
import './MarksEntrySection.css'

type StudentSort = 'last' | 'first'

function getNameParts(fullName: string): { first: string; last: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  return { first: parts[0] ?? '', last: parts.length > 1 ? parts[parts.length - 1] : parts[0] ?? '' }
}

function formatStudentName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  if (parts.length < 2) return fullName
  return `${parts[parts.length - 1]}, ${parts.slice(0, -1).join(' ')}`
}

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

function getGradeClass(grade: string): string {
  if (!grade || grade === 'Invalid') return 'is-empty'
  if (grade === 'F' || grade === '9') return 'is-fail'
  return 'is-pass'
}

export function MarksEntrySection({ user }: { user: AuthenticatedUser }) {
  const isSchoolAdmin = user.role.trim().toLowerCase() === 'school_admin'
  const [assignments, setAssignments] = useState<SubjectTeacherRecord[]>([])
  const [selectedId, setSelectedId] = useState<number>(0)
  const [classFilter, setClassFilter] = useState<string>('All')
  const [assignmentSearch, setAssignmentSearch] = useState('')
  const [assignmentPage, setAssignmentPage] = useState(1)
  const [search, setSearch] = useState('')
  const [studentSort, setStudentSort] = useState<StudentSort>('last')
  const [roster, setRoster] = useState<StudentMarkRow[]>([])
  const [rules, setRules] = useState<GradingRule[]>([])
  const [assessmentTypes, setAssessmentTypes] = useState<AssessmentRecord[]>([])
  const [draftScores, setDraftScores] = useState<Record<number, string>>({})
  const [draftAssessmentScores, setDraftAssessmentScores] = useState<Record<string, string>>({})
  const [loadingAssignments, setLoadingAssignments] = useState(true)
  const [loadedAssignmentId, setLoadedAssignmentId] = useState<number>(0)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const inputRefs = useRef<Array<HTMLInputElement | null>>([])
  const { showActivityAlert } = useActivityAlert()

  const loadAssignments = () => {
    setLoadingAssignments(true)
    setLoadError(null)
    void listSubjectTeachers()
      .then((rows) => {
        const activeRows = rows.filter((row) => row.status === 'Active')
        setAssignments(activeRows)
        setSelectedId((prev) =>
          activeRows.some((item) => item.id === prev) ? prev : 0,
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
          activeRows.some((item) => item.id === prev) ? prev : 0,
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

  const classAssignments = useMemo(
    () =>
      assignments.filter(
        (item) => classFilter === 'All' || item.class_level === classFilter,
      ),
    [assignments, classFilter],
  )

  const filteredAssignments = useMemo(() => {
    const query = assignmentSearch.trim().toLowerCase()
    return classAssignments.filter((item) =>
      !query || `${item.subject_name} ${item.subject_code} ${item.class_level} ${item.staff_name} ${item.year_label} ${item.school_name}`.toLowerCase().includes(query),
    )
  }, [assignmentSearch, classAssignments])

  const assignmentPageCount = Math.max(1, Math.ceil(filteredAssignments.length / 4))
  const currentAssignmentPage = Math.min(assignmentPage, assignmentPageCount)
  const visibleAssignments = filteredAssignments.slice((currentAssignmentPage - 1) * 4, currentAssignmentPage * 4)

  const activeAssignment = useMemo(
    () => classAssignments.find((item) => item.id === selectedId) ?? null,
    [classAssignments, selectedId],
  )

  useEffect(() => {
    if (!activeAssignment) return
    let cancelled = false
    setAssessmentTypes([])
    loadMarksForAssignment(activeAssignment.id)
      .then((data) => {
        if (cancelled) return
        setRoster(data.students)
        setRules(data.grading_rules)
        void listAssessments(activeAssignment.school_id).then((rows) => {
          if (!cancelled) setAssessmentTypes(rows.filter((row) => row.status === 'Active'))
        }).catch(() => { if (!cancelled) setAssessmentTypes([]) })
        const initialDrafts: Record<number, string> = {}
        for (const student of data.students) {
          initialDrafts[student.student_id] = student.score === null ? '' : String(student.score)
        }
        setDraftScores(initialDrafts)
        const initialAssessmentDrafts: Record<string, string> = {}
        for (const student of data.students) for (const assessment of student.assessment_scores ?? []) {
          initialAssessmentDrafts[`${student.student_id}:${assessment.assessment_id}`] = assessment.score === null ? '' : String(assessment.score)
        }
        setDraftAssessmentScores(initialAssessmentDrafts)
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
    const matches = query
      ? activeRoster.filter(
          (student) =>
            student.full_name.toLowerCase().includes(query) ||
            student.student_number.toLowerCase().includes(query),
        )
      : activeRoster
    return [...matches].sort((left, right) => {
      const leftName = getNameParts(left.full_name)
      const rightName = getNameParts(right.full_name)
      const primary = leftName[studentSort].localeCompare(rightName[studentSort], undefined, { sensitivity: 'base', numeric: true })
      return primary === 0
        ? left.full_name.localeCompare(right.full_name, undefined, { sensitivity: 'base', numeric: true })
        : primary
    })
  }, [activeRoster, search, studentSort])

  const dirtyEntries = useMemo(() => {
    const changes: MarkEntryInput[] = []
    let hasInvalid = false

    for (const student of activeRoster) {
      const draft = (draftScores[student.student_id] ?? '').trim()
      const saved = student.score === null ? '' : String(student.score)
      const assessmentChanges: { assessment_id: number; score: number | null }[] = []
      for (const assessment of assessmentTypes) {
        const key = `${student.student_id}:${assessment.id}`
        const assessmentDraft = (draftAssessmentScores[key] ?? '').trim()
        const stored = student.assessment_scores?.find((item) => item.assessment_id === assessment.id)?.score ?? null
        const assessmentSaved = stored === null ? '' : String(stored)
        if (assessmentDraft === assessmentSaved) continue
        if (assessmentDraft === '') { assessmentChanges.push({ assessment_id: assessment.id, score: null }); continue }
        const numericScore = Number(assessmentDraft)
        if (!Number.isFinite(numericScore) || numericScore < 0 || numericScore > assessment.max_score) { hasInvalid = true; continue }
        assessmentChanges.push({ assessment_id: assessment.id, score: numericScore })
      }
      if (draft === saved) {
        if (assessmentChanges.length) changes.push({ student_id: student.student_id, score: student.score, assessment_scores: assessmentChanges })
        continue
      }

      if (draft === '') {
        if (student.mark_id !== null) {
          changes.push({ student_id: student.student_id, score: null, ...(assessmentChanges.length ? { assessment_scores: assessmentChanges } : {}) })
        }
        continue
      }

      const numeric = Number(draft)
      if (!Number.isFinite(numeric) || numeric < 0 || numeric > 100) {
        hasInvalid = true
        continue
      }
      changes.push({ student_id: student.student_id, score: numeric, ...(assessmentChanges.length ? { assessment_scores: assessmentChanges } : {}) })
    }

    return { changes, hasInvalid }
  }, [activeRoster, assessmentTypes, draftAssessmentScores, draftScores])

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

  const handleDiscardChanges = () => {
    const resetDrafts: Record<number, string> = {}
    for (const student of activeRoster) {
      resetDrafts[student.student_id] = student.score === null ? '' : String(student.score)
    }
    setDraftScores(resetDrafts)
    const resetAssessmentDrafts: Record<string, string> = {}
    for (const student of activeRoster) for (const assessment of student.assessment_scores ?? []) resetAssessmentDrafts[`${student.student_id}:${assessment.assessment_id}`] = assessment.score === null ? '' : String(assessment.score)
    setDraftAssessmentScores(resetAssessmentDrafts)
  }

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
      const nextAssessmentDrafts: Record<string, string> = {}
      for (const student of updatedRoster) for (const assessment of student.assessment_scores ?? []) nextAssessmentDrafts[`${student.student_id}:${assessment.assessment_id}`] = assessment.score === null ? '' : String(assessment.score)
      setDraftAssessmentScores(nextAssessmentDrafts)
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

  const handleScoreKeyDown = (event: KeyboardEvent<HTMLInputElement>, index: number) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      inputRefs.current[index + 1]?.focus()
    }
  }

  return (
    <section className="schools-page marks-page" aria-label="Enter marks">
      <div className="schools-heading">
        <div>
          <p className="dashboard-eyebrow">RESULTS &amp; ASSESSMENT</p>
          <h1>Enter Marks</h1>
          <p className="schools-subtitle">
            Pick an assigned subject below, enter scores (0–100), and press Enter to jump to the next student.
          </p>
        </div>
        <div className="marks-header-actions">
          <button className="schools-secondary-btn" onClick={loadAssignments} type="button">
            <Refresh size={16} color="currentColor" variant="Linear" />
            Refresh
          </button>
        </div>
      </div>

      <section className="marks-assignment-picker" aria-label="Choose a subject assignment">
        <div className="marks-assignment-heading">
          <div><h2>Choose a subject</h2><p>Select the class assignment whose marks you want to enter.</p></div>
          <span className="marks-assignment-count">{filteredAssignments.length} assignment{filteredAssignments.length === 1 ? '' : 's'}</span>
        </div>
        {classAssignments.length > 0 && <label className="marks-assignment-search"><SearchNormal1 size={16} color="currentColor" variant="Linear" /><input aria-label="Search subject assignments" onChange={(event) => { setAssignmentSearch(event.target.value); setAssignmentPage(1) }} placeholder="Search subject, teacher, class, or year..." type="search" value={assignmentSearch} /></label>}
        {!loadingAssignments && filteredAssignments.length === 0 ? (
          <div className="marks-empty-assignments">
            {assignments.length === 0
              ? 'No active subject teacher assignments found. Assign a teacher under Academics → Subject Teachers first.'
              : classAssignments.length === 0 ? 'No subject assignments match the selected class filter.' : 'No assignments match your search. Try another subject, teacher, class, or year.'}
          </div>
        ) : (
          <>
            <div className="schools-table-wrap marks-assignment-table-wrap">
              <table className="schools-table marks-assignment-table">
                <thead><tr><th>Subject</th><th className="marks-assignment-teacher-col">Subject teacher</th><th>Class</th><th className="marks-assignment-year">Academic year</th>{!isSchoolAdmin && <th className="marks-assignment-school">School</th>}<th className="actions-col">Action</th></tr></thead>
                <tbody>{visibleAssignments.map((item) => {
                  const isSelected = activeAssignment?.id === item.id
                  return <tr className={isSelected ? 'is-selected' : undefined} key={item.id}>
                    <td><strong>{item.subject_name}</strong><small className="marks-assignment-code-cell">{item.subject_code}</small></td>
                    <td className="marks-assignment-teacher-col"><span className="marks-assignment-teacher-person"><span aria-hidden="true" className="marks-assignment-teacher-avatar">{item.staff_name.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0).toUpperCase()).join('')}</span><strong>{item.staff_name}</strong></span></td>
                    <td><span className="marks-assignment-class">{item.class_level}</span></td>
                    <td className="marks-assignment-year">{item.year_label}</td>
                    {!isSchoolAdmin && <td className="marks-assignment-school">{item.school_name}</td>}
                    <td className="actions-col"><button aria-label={`Open marks for ${item.subject_name}, ${item.class_level}`} aria-pressed={isSelected} className={`marks-assignment-select${isSelected ? ' is-selected' : ''}`} onClick={() => setSelectedId(item.id)} type="button">{isSelected ? 'Selected' : 'Open'}</button></td>
                  </tr>
                })}</tbody>
              </table>
            </div>
            {filteredAssignments.length > 4 && <div className="marks-assignment-pagination"><span>Showing {(currentAssignmentPage - 1) * 4 + 1}–{Math.min(currentAssignmentPage * 4, filteredAssignments.length)} of {filteredAssignments.length} assignments</span><div className="schools-pagination" aria-label="Subject assignment pages"><button disabled={currentAssignmentPage <= 1} onClick={() => setAssignmentPage((page) => Math.max(1, page - 1))} type="button">Previous</button><button className="is-current" type="button">{currentAssignmentPage}</button><button disabled={currentAssignmentPage >= assignmentPageCount} onClick={() => setAssignmentPage((page) => Math.min(assignmentPageCount, page + 1))} type="button">Next</button></div></div>}
          </>
        )}
        <div className="marks-assignment-strip" aria-label="Assigned subjects">
          {filteredAssignments.map((item) => {
            const isSelected = activeAssignment?.id === item.id
            return (
              <button
                className={`marks-assignment-card${isSelected ? ' is-selected' : ''}`}
                key={item.id}
                onClick={() => setSelectedId(item.id)}
                aria-pressed={isSelected}
                type="button"
              >
                <div className="marks-assignment-top">
                  <span className="marks-assignment-code">{item.subject_code}</span>
                  <span className="marks-assignment-class">{item.class_level}</span>
                </div>
                <strong>{item.subject_name}</strong>
                {isSelected && <span className="marks-assignment-selected"><TickCircle size={15} color="currentColor" variant="Bold" />Selected</span>}
                <small>
                  {item.staff_name} · {item.year_label}
                  {!isSchoolAdmin && item.school_name ? ` · ${item.school_name}` : ''}
                </small>
              </button>
            )
          })}
        </div>

      </section>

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
        <div className="schools-toolbar">
          <label className="schools-search">
            <SearchNormal1 size={16} color="currentColor" variant="Linear" />
            <input
              aria-label="Search student"
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search student by name or number..."
              type="search"
              value={search}
            />
          </label>
          <div className="schools-filters">
            <select
              aria-label="Filter by class"
              onChange={(event) => { setClassFilter(event.target.value); setAssignmentPage(1) }}
              value={classFilter}
            >
              <option value="All">All classes</option>
              <option value="Form 1">Form 1</option>
              <option value="Form 2">Form 2</option>
              <option value="Form 3">Form 3</option>
              <option value="Form 4">Form 4</option>
            </select>
            <select
              aria-label="Sort students by name"
              onChange={(event) => setStudentSort(event.target.value as StudentSort)}
              value={studentSort}
            >
              <option value="last">Last name: A–Z</option>
              <option value="first">First name: A–Z</option>
            </select>
          </div>
        </div>

        {activeAssignment && (
          <div className="marks-panel-banner">
            <div className="marks-panel-title">
              <strong>
                {activeAssignment.subject_name} ({activeAssignment.subject_code}) · {activeAssignment.class_level}
              </strong>
              <span>
                {activeAssignment.staff_name} ({activeAssignment.staff_number}) · {activeAssignment.year_label} · {schoolModeLabel(activeAssignment.school_mode)}
                {!isSchoolAdmin && activeAssignment.school_name ? ` · ${activeAssignment.school_name}` : ''}
              </span>
            </div>
            {activeRules.length > 0 && (
              <div className="marks-scale-strip" aria-label="Grading scale">
                <span className="marks-scale-label">Scale</span>
                {activeRules.map((rule) => (
                  <span className="marks-scale-chip" key={rule.id} title={rule.remark}>
                    {rule.grade}: {rule.min_score}–{rule.max_score}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {activeAssignment && !loadingRoster && activeRules.length === 0 && (
          <p className="marks-notice-note">
            No grading key configured for {activeAssignment.class_level === 'Form 1' || activeAssignment.class_level === 'Form 2' ? 'Junior' : 'Senior'} level in this school yet. Scores will still save, and grades will apply once grading keys are added.
          </p>
        )}

        {loadError && (
          <div className="schools-banner is-error" role="alert">
            <span>{loadError}</span>
            <button className="schools-secondary-btn" onClick={loadAssignments} type="button">Retry</button>
          </div>
        )}

        <div className="schools-table-wrap marks-entry-table-wrap">
          <table className="schools-table marks-entry-table">
            <thead>
              <tr>
                <th className="marks-col-student">Student</th>
                <th className="marks-col-class">Class</th>
                <th className="marks-col-end-term">End of term / 100</th>
                {assessmentTypes.map((assessment) => <th className="marks-col-assessment" key={assessment.id}>{assessment.name} / {assessment.max_score}</th>)}
                <th className="marks-col-total">Total / 100</th>
                <th className="marks-col-grade">Grade</th>
                <th className="marks-col-remark">Remark</th>
                <th className="marks-col-status">Status</th>
                <th className="marks-col-clear actions-col">Clear</th>
              </tr>
            </thead>
            <tbody>
              {loadingAssignments || loadingRoster ? (
                <tr>
                  <td className="schools-empty-cell" colSpan={8 + assessmentTypes.length}>Loading student roster...</td>
                </tr>
              ) : !activeAssignment ? (
                <tr>
                  <td className="schools-empty-cell" colSpan={8 + assessmentTypes.length}>
                    Select an assigned subject above to begin entering marks.
                  </td>
                </tr>
              ) : visibleStudents.length === 0 ? (
                <tr>
                  <td className="schools-empty-cell" colSpan={8 + assessmentTypes.length}>
                    {activeRoster.length === 0
                      ? `No active students enrolled in ${activeAssignment.class_level} for ${activeAssignment.school_name}.`
                      : 'No students match your search.'}
                  </td>
                </tr>
              ) : (
                visibleStudents.map((student, index) => {
                  const draft = draftScores[student.student_id] ?? ''
                  const saved = student.score === null ? '' : String(student.score)
                  const isDirty = draft.trim() !== saved
                  const endTermTrimmed = draft.trim()
                  const endTermValue = Number(endTermTrimmed)
                  const endTermValid =
                    endTermTrimmed === '' ||
                    (Number.isFinite(endTermValue) && endTermValue >= 0 && endTermValue <= 100)
                  const assessmentWeight = assessmentTypes.reduce((total, assessment) => total + assessment.weight, 0)
                  const endTermWeight = Math.max(0, 100 - assessmentWeight)
                  const endTermContribution =
                    endTermTrimmed === '' || !endTermValid ? 0 : (endTermValue / 100) * endTermWeight
                  const assessmentContribution = assessmentTypes.reduce((total, assessment) => {
                    const key = `${student.student_id}:${assessment.id}`
                    const rawScore = draftAssessmentScores[key]
                    const savedScore = student.assessment_scores?.find((item) => item.assessment_id === assessment.id)?.score
                    const value = rawScore === undefined ? savedScore : rawScore.trim() === '' ? null : Number(rawScore)
                    return total + (value == null || !Number.isFinite(Number(value)) ? 0 : (Number(value) / assessment.max_score) * assessment.weight)
                  }, 0)
                  const hasWeightedInput = endTermTrimmed !== '' || assessmentTypes.some((assessment) => {
                    const rawScore = draftAssessmentScores[`${student.student_id}:${assessment.id}`]
                    const saved = student.assessment_scores?.some((item) => item.assessment_id === assessment.id && item.score !== null) ?? false
                    return rawScore === undefined ? saved : rawScore.trim() !== ''
                  })
                  const totalScore = endTermContribution + assessmentContribution
                  const preview = resolvePreviewGrade(
                    hasWeightedInput ? String(totalScore) : '',
                    activeRules,
                  )
                  const effectiveGrade = hasWeightedInput ? preview.grade : ''
                  const effectiveRemark = hasWeightedInput ? preview.remark : ''
                  const totalTone = !hasWeightedInput
                    ? 'is-empty'
                    : getGradeClass(effectiveGrade) === 'is-fail' ? 'is-fail' : 'is-pass'

                  return (
                    <tr key={student.student_id}>
                      <td className="marks-col-student">
                        <div className="school-name-cell">
                          <div>
                            <strong>{formatStudentName(student.full_name)}</strong>
                            <small>{student.student_number}</small>
                          </div>
                        </div>
                      </td>
                      <td className="marks-col-class"><span className="type-pill">{student.class_level}</span></td>
                      <td className="marks-col-end-term">
                        <div className="marks-score-wrap">
                          <input
                            aria-label={`Score for ${student.full_name}`}
                            className={`marks-score-input${!endTermValid ? ' is-invalid' : isDirty ? ' is-dirty' : ''}`}
                            max={100}
                            min={0}
                            onChange={(event) =>
                              setDraftScores((previous) => ({
                                ...previous,
                                [student.student_id]: event.target.value,
                              }))
                            }
                            onKeyDown={(event) => handleScoreKeyDown(event, index)}
                            placeholder="—"
                            ref={(el) => {
                              inputRefs.current[index] = el
                            }}
                            step="0.01"
                            type="number"
                            value={draft}
                          />
                          <span className="marks-score-max">/ 100</span>
                        </div>
                      </td>
                      {assessmentTypes.map((assessment) => {
                        const key = `${student.student_id}:${assessment.id}`
                        const draft = draftAssessmentScores[key] ?? ''
                        const original = student.assessment_scores?.find((item) => item.assessment_id === assessment.id)?.score
                        const saved = original == null ? '' : String(original)
                        const valid = draft.trim() === '' || (Number.isFinite(Number(draft)) && Number(draft) >= 0 && Number(draft) <= assessment.max_score)
                        return <td className="marks-col-assessment" key={assessment.id}><div className="marks-score-wrap"><input aria-label={`${assessment.name} score for ${student.full_name}`} className={`marks-score-input${!valid ? ' is-invalid' : draft.trim() !== saved ? ' is-dirty' : ''}`} max={assessment.max_score} min={0} onChange={(event) => setDraftAssessmentScores((current) => ({ ...current, [key]: event.target.value }))} placeholder="—" step="0.01" type="number" value={draft} /><span className="marks-score-max">/ {assessment.max_score}</span></div></td>
                      })}
                      <td className="marks-col-total">
                        <span className={`marks-total-pill ${totalTone}`}>
                          {hasWeightedInput ? Math.round(endTermContribution + assessmentContribution) : '—'}
                        </span>
                      </td>
                      <td className="marks-col-grade">
                        <span className={`grade-pill ${getGradeClass(effectiveGrade)}`}>
                          {effectiveGrade || '—'}
                        </span>
                      </td>
                      <td className="marks-col-remark">{effectiveRemark || '—'}</td>
                      <td className="marks-col-status">
                        <span
                          className={`status-pill ${!endTermValid
                              ? 'is-inactive'
                              : isDirty
                                ? 'is-leave'
                                : student.mark_id !== null
                                  ? 'is-active'
                                  : 'is-inactive'
                            }`}
                        >
                          <span />
                          {!endTermValid
                            ? 'Invalid'
                            : isDirty
                              ? 'Unsaved'
                              : student.mark_id !== null
                                ? 'Saved'
                                : 'Pending'}
                        </span>
                      </td>
                      <td className="marks-col-clear actions-col">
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

      <div className="marks-floating-bar" role="region" aria-label="Save marks actions">
        {dirtyEntries.changes.length > 0 && (
          <button className="schools-secondary-btn" disabled={saving} onClick={handleDiscardChanges} type="button">
            Discard
          </button>
        )}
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
    </section>
  )
}

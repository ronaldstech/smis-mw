import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Add, CloseCircle, Edit2, Eye, SearchNormal1, Trash, UserTick } from 'iconsax-reactjs'
import { useActivityAlert } from '../ui/activityAlertContext'
import type { AuthenticatedUser } from '../../services/authService'
import { listSchools, type SchoolRecord } from '../../services/schoolService'
import { listAcademicYears, type AcademicYearRecord } from '../../services/academicYearService'
import { listSubjects, type SubjectRecord } from '../../services/subjectService'
import { listStaff, type StaffRecord } from '../../services/staffService'
import {
  createSubjectTeacher,
  deleteSubjectTeacher,
  listSubjectTeachers,
  updateSubjectTeacher,
  type ClassLevel,
  type SubjectTeacherInput,
  type SubjectTeacherRecord,
  type SubjectTeacherStatus,
} from '../../services/subjectTeacherService'
import { schoolModeLabel } from '../../services/schoolMode'
import './SchoolsSection.css'

type ModalMode = 'create' | 'edit' | 'view' | 'delete' | null
const PAGE_SIZE = 10
const CLASS_LEVELS: ClassLevel[] = ['Form 1', 'Form 2', 'Form 3', 'Form 4']

const EMPTY_FORM: SubjectTeacherInput = {
  school_id: 0,
  academic_year_id: 0,
  subject_id: 0,
  staff_id: 0,
  class_level: 'Form 1',
  status: 'Active',
}

export function SubjectTeachersSection({ user }: { user: AuthenticatedUser }) {
  const isSchoolAdmin = user.role.trim().toLowerCase() === 'school_admin'
  const [assignments, setAssignments] = useState<SubjectTeacherRecord[]>([])
  const [schools, setSchools] = useState<SchoolRecord[]>([])
  const [academicYears, setAcademicYears] = useState<AcademicYearRecord[]>([])
  const [subjects, setSubjects] = useState<SubjectRecord[]>([])
  const [staffMembers, setStaffMembers] = useState<StaffRecord[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'All' | SubjectTeacherStatus>('All')
  const [classFilter, setClassFilter] = useState<'All' | ClassLevel>('All')
  const [page, setPage] = useState(1)
  const [modal, setModal] = useState<ModalMode>(null)
  const [selected, setSelected] = useState<SubjectTeacherRecord | null>(null)
  const [form, setForm] = useState<SubjectTeacherInput>(EMPTY_FORM)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const { showActivityAlert } = useActivityAlert()

  const loadAll = () => {
    setIsLoading(true)
    setLoadError(null)
    void Promise.all([
      listSubjectTeachers(),
      listSchools().catch(() => [] as SchoolRecord[]),
      listAcademicYears().catch(() => [] as AcademicYearRecord[]),
      listSubjects().catch(() => [] as SubjectRecord[]),
      listStaff().catch(() => [] as StaffRecord[]),
    ])
      .then(([assignmentRows, schoolRows, yearRows, subjectRows, staffRows]) => {
        setAssignments(assignmentRows)
        setSchools(schoolRows)
        setAcademicYears(yearRows)
        setSubjects(subjectRows)
        setStaffMembers(staffRows)
      })
      .catch((error: unknown) => {
        setLoadError(error instanceof Error ? error.message : 'Unable to load subject teachers.')
      })
      .finally(() => {
        setIsLoading(false)
      })
  }

  useEffect(() => {
    let cancelled = false
    Promise.all([
      listSubjectTeachers(),
      listSchools().catch(() => [] as SchoolRecord[]),
      listAcademicYears().catch(() => [] as AcademicYearRecord[]),
      listSubjects().catch(() => [] as SubjectRecord[]),
      listStaff().catch(() => [] as StaffRecord[]),
    ])
      .then(([assignmentRows, schoolRows, yearRows, subjectRows, staffRows]) => {
        if (cancelled) return
        setAssignments(assignmentRows)
        setSchools(schoolRows)
        setAcademicYears(yearRows)
        setSubjects(subjectRows)
        setStaffMembers(staffRows)
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : 'Unable to load subject teachers.')
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return assignments.filter((item) => {
      const matchesStatus = statusFilter === 'All' || item.status === statusFilter
      const matchesClass = classFilter === 'All' || item.class_level === classFilter
      const matchesQuery =
        query === '' ||
        item.subject_name.toLowerCase().includes(query) ||
        item.subject_code.toLowerCase().includes(query) ||
        item.staff_name.toLowerCase().includes(query) ||
        item.staff_number.toLowerCase().includes(query) ||
        item.year_label.toLowerCase().includes(query) ||
        item.school_name.toLowerCase().includes(query) ||
        item.class_level.toLowerCase().includes(query)
      return matchesStatus && matchesClass && matchesQuery
    })
  }, [assignments, search, statusFilter, classFilter])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  const activeCount = assignments.filter((item) => item.status === 'Active').length
  const teacherCount = new Set(assignments.map((item) => item.staff_id)).size
  const subjectCount = new Set(assignments.map((item) => item.subject_id)).size
  const startItem = filtered.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1
  const endItem = Math.min(currentPage * PAGE_SIZE, filtered.length)

  const activeSchoolId = isSchoolAdmin ? (user.school_id ?? 0) : form.school_id

  const schoolYears = useMemo(
    () => academicYears.filter((year) => year.school_id === activeSchoolId),
    [academicYears, activeSchoolId],
  )

  const schoolStaff = useMemo(
    () =>
      staffMembers.filter(
        (member) => member.school_id === activeSchoolId && member.status !== 'Inactive',
      ),
    [staffMembers, activeSchoolId],
  )

  const activeSubjects = useMemo(
    () => subjects.filter((subject) => subject.status === 'Active' || subject.id === form.subject_id),
    [subjects, form.subject_id],
  )

  const buildDefaultsForSchool = (schoolId: number): Partial<SubjectTeacherInput> => {
    const yearsForSchool = academicYears.filter((year) => year.school_id === schoolId)
    const activeYear = yearsForSchool.find((year) => year.status === 'Active') ?? yearsForSchool[0]
    const staffForSchool = staffMembers.filter(
      (member) => member.school_id === schoolId && member.status !== 'Inactive',
    )
    const firstTeacher =
      staffForSchool.find((member) => member.role === 'Teacher') ?? staffForSchool[0]
    const firstSubject = subjects.find((subject) => subject.status === 'Active') ?? subjects[0]
    return {
      school_id: schoolId,
      academic_year_id: activeYear?.id ?? 0,
      staff_id: firstTeacher?.id ?? 0,
      subject_id: firstSubject?.id ?? 0,
    }
  }

  const closeModal = () => {
    if (isSubmitting) return
    setModal(null)
    setSelected(null)
    setActionError(null)
  }

  const openCreate = () => {
    const defaultSchoolId = isSchoolAdmin ? (user.school_id ?? 0) : (schools[0]?.id ?? 0)
    setSelected(null)
    setForm({
      ...EMPTY_FORM,
      ...buildDefaultsForSchool(defaultSchoolId),
    })
    setActionError(null)
    setModal('create')
  }

  const openEdit = (item: SubjectTeacherRecord) => {
    setSelected(item)
    setForm({
      school_id: item.school_id,
      academic_year_id: item.academic_year_id,
      subject_id: item.subject_id,
      staff_id: item.staff_id,
      class_level: item.class_level,
      status: item.status,
    })
    setActionError(null)
    setModal('edit')
  }

  const openView = (item: SubjectTeacherRecord) => {
    setSelected(item)
    setActionError(null)
    setModal('view')
  }

  const openDelete = (item: SubjectTeacherRecord) => {
    setSelected(item)
    setActionError(null)
    setModal('delete')
  }

  const handleSchoolChange = (schoolId: number) => {
    const defaults = buildDefaultsForSchool(schoolId)
    setForm((previous) => ({
      ...previous,
      school_id: schoolId,
      academic_year_id: defaults.academic_year_id ?? 0,
      staff_id: defaults.staff_id ?? 0,
    }))
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setIsSubmitting(true)
    setActionError(null)

    try {
      const payload: SubjectTeacherInput = isSchoolAdmin
        ? { ...form, school_id: user.school_id ?? form.school_id }
        : form

      if (modal === 'edit' && selected) {
        const updated = await updateSubjectTeacher(selected.id, payload)
        setAssignments((previous) =>
          previous.map((item) => (item.id === updated.id ? updated : item)),
        )
        showActivityAlert({
          title: 'Assignment updated',
          message: `${updated.staff_name} assigned to ${updated.subject_name} (${updated.class_level}).`,
        })
      } else {
        const created = await createSubjectTeacher(payload)
        setAssignments((previous) => [created, ...previous])
        setPage(1)
        showActivityAlert({
          title: 'Subject teacher assigned',
          message: `${created.staff_name} assigned to ${created.subject_name} (${created.class_level}).`,
        })
      }
      closeModal()
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to save assignment.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDelete = async () => {
    if (!selected) return
    setIsSubmitting(true)
    setActionError(null)
    try {
      await deleteSubjectTeacher(selected.id)
      const removedLabel = `${selected.staff_name} — ${selected.subject_name} (${selected.class_level})`
      setAssignments((previous) => previous.filter((item) => item.id !== selected.id))
      closeModal()
      showActivityAlert({
        title: 'Assignment removed',
        message: `${removedLabel} has been removed.`,
      })
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to remove assignment.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const columnCount = isSchoolAdmin ? 6 : 7

  return (
    <section className="schools-page" aria-label="Subject teachers">
      <div className="schools-heading">
        <div>
          <p className="dashboard-eyebrow">ACADEMICS</p>
          <h1>Subject Teachers</h1>
          <p className="schools-subtitle">Assign teachers to subjects and classes for each academic year.</p>
        </div>
        <button className="schools-primary-btn" onClick={openCreate} type="button">
          <Add size={17} color="currentColor" variant="Linear" />
          Assign teacher
        </button>
      </div>

      <div className="schools-stats" aria-label="Subject teacher summary">
        <article className="schools-stat-card">
          <span className="stat-label">TOTAL ASSIGNMENTS</span>
          <strong className="stat-value">{assignments.length}</strong>
          <small className="stat-meta">Subject-teacher links</small>
        </article>
        <article className="schools-stat-card">
          <span className="stat-label">ACTIVE</span>
          <strong className="stat-value">{activeCount}</strong>
          <small className="stat-meta">Currently teaching</small>
        </article>
        <article className="schools-stat-card">
          <span className="stat-label">TEACHERS ASSIGNED</span>
          <strong className="stat-value">{teacherCount}</strong>
          <small className="stat-meta">Staff with subjects</small>
        </article>
        <article className="schools-stat-card">
          <span className="stat-label">SUBJECTS COVERED</span>
          <strong className="stat-value">{subjectCount}</strong>
          <small className="stat-meta">Distinct subjects</small>
        </article>
      </div>

      <div className="schools-panel">
        <div className="schools-toolbar">
          <label className="schools-search">
            <SearchNormal1 size={16} color="currentColor" variant="Linear" />
            <input
              aria-label="Search subject teachers"
              onChange={(event) => {
                setSearch(event.target.value)
                setPage(1)
              }}
              placeholder="Search by teacher, subject, code, or year..."
              type="search"
              value={search}
            />
          </label>
          <div className="schools-filters">
            <select
              aria-label="Filter by class"
              onChange={(event) => {
                setClassFilter(event.target.value as 'All' | ClassLevel)
                setPage(1)
              }}
              value={classFilter}
            >
              <option value="All">All classes</option>
              {CLASS_LEVELS.map((level) => (
                <option key={level} value={level}>{level}</option>
              ))}
            </select>
            <select
              aria-label="Filter by status"
              onChange={(event) => {
                setStatusFilter(event.target.value as 'All' | SubjectTeacherStatus)
                setPage(1)
              }}
              value={statusFilter}
            >
              <option value="All">All statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
        </div>

        {loadError && (
          <div className="schools-banner is-error" role="alert">
            <span>{loadError}</span>
            <button className="schools-secondary-btn" onClick={loadAll} type="button">Retry</button>
          </div>
        )}

        <div className="schools-table-wrap">
          <table className="schools-table">
            <thead>
              <tr>
                <th>Teacher</th>
                <th>Subject</th>
                <th>Class</th>
                <th>Academic Year</th>
                {!isSchoolAdmin && <th>School</th>}
                <th>Status</th>
                <th className="actions-col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td className="schools-empty-cell" colSpan={columnCount}>Loading subject teachers...</td>
                </tr>
              ) : visible.length === 0 ? (
                <tr>
                  <td className="schools-empty-cell" colSpan={columnCount}>
                    {assignments.length === 0
                      ? 'No subject teachers assigned yet. Click "Assign teacher" to create the first assignment.'
                      : 'No assignments match your search or filters.'}
                  </td>
                </tr>
              ) : (
                visible.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="school-name-cell">
                        <span className="school-row-icon" aria-hidden="true">
                          <UserTick size={17} color="currentColor" variant="Linear" />
                        </span>
                        <div>
                          <strong>{item.staff_name || '—'}</strong>
                          <small>{item.staff_number || item.staff_role || '—'}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="school-contact-cell">
                        <span>{item.subject_name || '—'}</span>
                        <small>{item.subject_code || '—'}</small>
                      </div>
                    </td>
                    <td><span className="type-pill">{item.class_level}</span></td>
                    <td>
                      <div className="school-contact-cell">
                        <span>{item.year_label || '—'}</span>
                        <small>Term {item.term} · {schoolModeLabel(item.school_mode)}</small>
                      </div>
                    </td>
                    {!isSchoolAdmin && <td>{item.school_name || '—'}</td>}
                    <td>
                      <span className={`status-pill ${item.status === 'Active' ? 'is-active' : 'is-inactive'}`}>
                        <span />
                        {item.status}
                      </span>
                    </td>
                    <td className="actions-col">
                      <div className="row-actions">
                        <button
                          aria-label={`View ${item.staff_name} ${item.subject_name}`}
                          className="icon-action-btn"
                          onClick={() => openView(item)}
                          type="button"
                        >
                          <Eye size={16} color="currentColor" variant="Linear" />
                        </button>
                        <button
                          aria-label={`Edit ${item.staff_name} ${item.subject_name}`}
                          className="icon-action-btn"
                          onClick={() => openEdit(item)}
                          type="button"
                        >
                          <Edit2 size={16} color="currentColor" variant="Linear" />
                        </button>
                        <button
                          aria-label={`Remove ${item.staff_name} ${item.subject_name}`}
                          className="icon-action-btn is-danger"
                          onClick={() => openDelete(item)}
                          type="button"
                        >
                          <Trash size={16} color="currentColor" variant="Linear" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="schools-table-footer">
          <span>Showing {startItem} to {endItem} of {filtered.length} results</span>
          <div className="schools-pagination">
            <button disabled={currentPage <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))} type="button">
              Previous
            </button>
            <button className="is-current" type="button">{currentPage}</button>
            <button disabled={currentPage >= totalPages} onClick={() => setPage((value) => Math.min(totalPages, value + 1))} type="button">
              Next
            </button>
          </div>
        </div>
      </div>

      {modal && (
        <div className="schools-modal-backdrop" onClick={closeModal} role="presentation">
          <div
            aria-labelledby="subject-teacher-modal-title"
            aria-modal="true"
            className={`schools-modal${modal === 'delete' ? ' schools-modal-sm' : ''}`}
            onClick={(event) => event.stopPropagation()}
            role="dialog"
          >
            <div className="schools-modal-header">
              <div>
                <p className="dashboard-eyebrow">ACADEMICS</p>
                <h2 id="subject-teacher-modal-title">
                  {modal === 'create'
                    ? 'Assign subject teacher'
                    : modal === 'edit'
                      ? 'Edit assignment'
                      : modal === 'view'
                        ? 'Assignment details'
                        : 'Remove assignment'}
                </h2>
              </div>
              <button aria-label="Close dialog" className="modal-close-btn" onClick={closeModal} type="button">
                <CloseCircle size={20} color="currentColor" variant="Linear" />
              </button>
            </div>

            {actionError && <div className="schools-form-error" role="alert">{actionError}</div>}

            {(modal === 'create' || modal === 'edit') && (
              <form className="schools-form" onSubmit={(event) => void handleSubmit(event)}>
                <div className="schools-form-grid">
                  {!isSchoolAdmin && (
                    <label className="form-field form-field-wide">
                      <span>School</span>
                      <select
                        onChange={(event) => handleSchoolChange(Number(event.target.value))}
                        required
                        value={form.school_id || ''}
                      >
                        <option value="" disabled>Select a school</option>
                        {schools.map((school) => (
                          <option key={school.id} value={school.id}>
                            {school.name} ({school.code})
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  <label className="form-field form-field-wide">
                    <span>Teacher / Staff</span>
                    <select
                      onChange={(event) => setForm({ ...form, staff_id: Number(event.target.value) })}
                      required
                      value={form.staff_id || ''}
                    >
                      <option value="" disabled>
                        {schoolStaff.length === 0 ? 'No staff in this school' : 'Select a staff member'}
                      </option>
                      {schoolStaff.map((member) => (
                        <option key={member.id} value={member.id}>
                          {member.full_name} ({member.staff_number} · {member.role})
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="form-field">
                    <span>Subject</span>
                    <select
                      onChange={(event) => setForm({ ...form, subject_id: Number(event.target.value) })}
                      required
                      value={form.subject_id || ''}
                    >
                      <option value="" disabled>
                        {activeSubjects.length === 0 ? 'No subjects available' : 'Select a subject'}
                      </option>
                      {activeSubjects.map((subject) => (
                        <option key={subject.id} value={subject.id}>
                          {subject.subject_name} ({subject.subject_code})
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="form-field">
                    <span>Class</span>
                    <select
                      onChange={(event) => setForm({ ...form, class_level: event.target.value as ClassLevel })}
                      required
                      value={form.class_level}
                    >
                      {CLASS_LEVELS.map((level) => (
                        <option key={level} value={level}>{level}</option>
                      ))}
                    </select>
                  </label>

                  <label className="form-field">
                    <span>Academic year</span>
                    <select
                      onChange={(event) => setForm({ ...form, academic_year_id: Number(event.target.value) })}
                      required
                      value={form.academic_year_id || ''}
                    >
                      <option value="" disabled>
                        {schoolYears.length === 0 ? 'No academic years for school' : 'Select academic year'}
                      </option>
                      {schoolYears.map((year) => (
                        <option key={year.id} value={year.id}>
                          {year.year_label} · Term {year.term ?? 1} ({year.status})
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="form-field">
                    <span>Status</span>
                    <select
                      onChange={(event) => setForm({ ...form, status: event.target.value as SubjectTeacherStatus })}
                      value={form.status}
                    >
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </label>
                </div>

                <div className="schools-modal-actions">
                  <button className="schools-secondary-btn" onClick={closeModal} type="button">Cancel</button>
                  <button
                    className="schools-primary-btn"
                    disabled={isSubmitting || schoolStaff.length === 0 || activeSubjects.length === 0 || schoolYears.length === 0}
                    type="submit"
                  >
                    {isSubmitting ? 'Saving...' : modal === 'edit' ? 'Save changes' : 'Assign teacher'}
                  </button>
                </div>
              </form>
            )}

            {modal === 'view' && selected && (
              <>
                <dl className="school-detail-grid">
                  <div><dt>Teacher</dt><dd>{selected.staff_name || '—'}</dd></div>
                  <div><dt>Staff number</dt><dd>{selected.staff_number || '—'}</dd></div>
                  <div><dt>Subject</dt><dd>{selected.subject_name} ({selected.subject_code})</dd></div>
                  <div><dt>Class</dt><dd>{selected.class_level}</dd></div>
                  <div><dt>Academic year</dt><dd>{selected.year_label} · Term {selected.term}</dd></div>
                  <div><dt>Status</dt><dd>{selected.status}</dd></div>
                  {!isSchoolAdmin && (
                    <div className="detail-wide"><dt>School</dt><dd>{selected.school_name || '—'}</dd></div>
                  )}
                </dl>
                <div className="schools-modal-actions">
                  <button className="schools-secondary-btn" onClick={closeModal} type="button">Close</button>
                  <button className="schools-primary-btn" onClick={() => openEdit(selected)} type="button">
                    Edit assignment
                  </button>
                </div>
              </>
            )}

            {modal === 'delete' && selected && (
              <>
                <p className="delete-confirm-copy">
                  Are you sure you want to remove <strong>{selected.staff_name}</strong> from{' '}
                  <strong>{selected.subject_name}</strong> ({selected.class_level})?
                </p>
                <div className="schools-modal-actions">
                  <button className="schools-secondary-btn" onClick={closeModal} type="button">Cancel</button>
                  <button
                    className="schools-danger-btn"
                    disabled={isSubmitting}
                    onClick={() => void handleDelete()}
                    type="button"
                  >
                    {isSubmitting ? 'Removing...' : 'Remove assignment'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Add, CloseCircle, Edit2, Eye, People, SearchNormal1, Trash } from 'iconsax-reactjs'
import { useActivityAlert } from '../ui/activityAlertContext'
import { listSchools, type SchoolRecord } from '../../services/schoolService'
import { getSchoolMode, schoolModeLabel } from '../../services/schoolMode'
import {
  createStudent,
  deleteStudent,
  listStudents,
  updateStudent,
  type StudentGender,
  type StudentInput,
  type StudentRecord,
  type StudentStatus,
} from '../../services/studentService'
import './SchoolsSection.css'
import './StudentsSection.css'

type ModalMode = 'create' | 'edit' | 'view' | 'delete' | null
const PAGE_SIZE = 10
const STUDENT_CLASSES = ['Form 1', 'Form 2', 'Form 3', 'Form 4'] as const
const IMPORT_HEADERS = ['first_name', 'last_name', 'middle_name', 'gender', 'date_of_birth', 'class', 'guardian_name', 'guardian_phone', 'email', 'status']

function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (char === '"' && quoted && text[index + 1] === '"') { cell += '"'; index += 1 }
    else if (char === '"') quoted = !quoted
    else if (char === ',' && !quoted) { row.push(cell); cell = '' }
    else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && text[index + 1] === '\n') index += 1
      row.push(cell); rows.push(row); row = []; cell = ''
    } else cell += char
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows
}
const EMPTY_FORM: StudentInput = {
  first_name: '',
  last_name: '',
  middle_name: '',
  gender: 'Female',
  date_of_birth: '',
  grade: '',
  school_id: 0,
  guardian_name: '',
  guardian_phone: '',
  email: '',
  status: 'Active',
}

function statusClass(status: StudentStatus): string {
  if (status === 'Active') return 'is-active'
  if (status === 'Graduated') return 'is-leave'
  return 'is-inactive'
}

export function StudentsSection({
  isSchoolLocked = false,
  lockedSchoolId = null,
}: {
  isSchoolLocked?: boolean
  lockedSchoolId?: number | null
}) {
  const [students, setStudents] = useState<StudentRecord[]>([])
  const [schools, setSchools] = useState<SchoolRecord[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [classFilter, setClassFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState<'All' | StudentStatus>('All')
  const [page, setPage] = useState(1)
  const [modal, setModal] = useState<ModalMode>(null)
  const [selected, setSelected] = useState<StudentRecord | null>(null)
  const [form, setForm] = useState<StudentInput>(EMPTY_FORM)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  const importInput = useRef<HTMLInputElement>(null)
  const { showActivityAlert } = useActivityAlert()
  const importSchool = schools.find((school) => school.id === lockedSchoolId) ?? null
  const canImport = isSchoolLocked && importSchool !== null

  const downloadTemplate = () => {
    const csv = `${IMPORT_HEADERS.join(',')}\r\n${Array(IMPORT_HEADERS.length).fill('').join(',')}\r\n`
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'student-import-template.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  const exportStudents = () => {
    const rows = filtered.map((student) => [
      student.first_name,
      student.last_name,
      student.middle_name,
      student.gender,
      student.date_of_birth,
      student.grade,
      student.guardian_name,
      student.guardian_phone,
      student.email,
      student.status,
    ])
    const csvCell = (value: string | null | undefined) => {
      const safeValue = String(value ?? '').replace(/^[=+@-]/, "'$&")
      return `"${safeValue.replace(/"/g, '""')}"`
    }
    const csv = [IMPORT_HEADERS, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'students-export.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  const importStudents = async (file: File) => {
    if (!canImport || lockedSchoolId === null) {
      showActivityAlert({ title: 'Import unavailable', message: 'Student imports are available only to school administrators assigned to a school.', tone: 'error' })
      return
    }
    const importMode = getSchoolMode()
    setIsImporting(true)
    try {
      const text = (await file.text()).replace(/^\uFEFF/, '')
      const rows = parseCsv(text)
      if (rows.length < 2) throw new Error('The file has no student rows.')
      const headers = rows[0].map((value) => value.trim().toLowerCase())
      if (headers.length !== IMPORT_HEADERS.length || headers.some((header, index) => header !== IMPORT_HEADERS[index])) {
        throw new Error(`The file columns must match the student template exactly: ${IMPORT_HEADERS.join(', ')}.`)
      }
      rows.slice(1).forEach((cells, index) => {
        if (cells.some((cell) => cell.trim()) && cells.length !== IMPORT_HEADERS.length) {
          throw new Error(`Row ${index + 2} has ${cells.length} columns; the template requires ${IMPORT_HEADERS.length}.`)
        }
      })
      const currentRows = await listStudents(importMode)
      setStudents(currentRows)
      const seenEmails = new Set<string>()
      const seenIdentities = new Set<string>()
      let added = 0
      const errors: string[] = []
      for (let index = 1; index < rows.length; index += 1) {
        const cells = rows[index]
        if (cells.every((cell) => !cell.trim())) continue
        const value = (key: string) => cells[headers.indexOf(key)]?.trim() ?? ''
        const rowNumber = index + 1
        const firstName = value('first_name')
        const lastName = value('last_name')
        const middleName = value('middle_name')
        const gender = value('gender') || 'Female'
        const grade = value('class')
        if (!firstName || !lastName) { errors.push(`Row ${rowNumber}: first_name and last_name are required.`); continue }
        if (!STUDENT_CLASSES.includes(grade as typeof STUDENT_CLASSES[number])) { errors.push(`Row ${rowNumber}: class must be Form 1, Form 2, Form 3, or Form 4.`); continue }
        if (!['Female', 'Male', 'Other'].includes(gender)) { errors.push(`Row ${rowNumber}: gender must be Female, Male, or Other.`); continue }
        const status = value('status') || 'Active'
        if (!['Active', 'Inactive', 'Graduated', 'Transferred'].includes(status)) { errors.push(`Row ${rowNumber}: status must be Active, Inactive, Graduated, or Transferred.`); continue }
        const email = value('email').toLowerCase()
        const dateOfBirth = value('date_of_birth')
        const guardianPhone = value('guardian_phone')
        const identity = [firstName, middleName, lastName, gender, grade, dateOfBirth, guardianPhone]
          .map((part) => part.trim().toLowerCase()).join('|')
        if (email && (seenEmails.has(email) || currentRows.some((student) => student.school_id === lockedSchoolId && student.email.toLowerCase() === email))) {
          errors.push(`Row ${rowNumber}: this email already belongs to a student in your school or appears twice in the file.`)
          continue
        }
        if (seenIdentities.has(identity) || currentRows.some((student) => {
          if (student.school_id !== lockedSchoolId) return false
          const existingName = [student.first_name, student.middle_name, student.last_name].map((part) => part.trim().toLowerCase()).join('|')
          const existingIdentity = [existingName, student.gender, student.grade, student.date_of_birth, student.guardian_phone]
            .map((part) => String(part ?? '').trim().toLowerCase()).join('|')
          return existingIdentity === identity
        })) {
          errors.push(`Row ${rowNumber}: this student appears to be a duplicate in your school or in the file.`)
          continue
        }
        if (email) seenEmails.add(email)
        seenIdentities.add(identity)
        const input: StudentInput = {
          first_name: firstName, last_name: lastName, middle_name: middleName,
          gender: gender as StudentGender, date_of_birth: dateOfBirth, grade, school_id: lockedSchoolId,
          guardian_name: value('guardian_name'), guardian_phone: guardianPhone, email: value('email'), status: status as StudentStatus,
        }
        try { await createStudent(input, importMode); added += 1 } catch (error) {
          errors.push(`Row ${rowNumber}: ${error instanceof Error ? error.message : 'Unable to create student.'}`)
        }
      }
      if (added) {
        if (getSchoolMode() === importMode) setStudents(await listStudents(importMode))
        setPage(1)
      }
      showActivityAlert({
        title: added > 0 ? 'Students imported' : 'Import completed',
        message: `${added} student${added === 1 ? '' : 's'} imported to ${importSchool.name} in ${schoolModeLabel(importMode)} mode.${errors.length ? ` ${errors.length} row${errors.length === 1 ? '' : 's'} skipped: ${errors.slice(0, 3).join(' ')}` : ''}`,
        tone: errors.length > 0 && added === 0 ? 'error' : 'success',
        durationMs: 6500,
      })
    } catch (error) {
      showActivityAlert({
        title: 'Import failed',
        message: error instanceof Error ? error.message : 'Unable to import this file.',
        tone: 'error',
      })
    } finally {
      setIsImporting(false)
      if (importInput.current) importInput.current.value = ''
    }
  }

  const fetchData = () => {
    setIsLoading(true)
    setLoadError(null)
    void Promise.all([listStudents(), listSchools()])
      .then(([studentRows, schoolRows]) => {
        setStudents(studentRows)
        setSchools(schoolRows)
      })
      .catch((error: unknown) => setLoadError(error instanceof Error ? error.message : 'Unable to load students.'))
      .finally(() => setIsLoading(false))
  }

  useEffect(() => {
    let cancelled = false
    Promise.all([listStudents(), listSchools()])
      .then(([studentRows, schoolRows]) => {
        if (!cancelled) {
          setStudents(studentRows)
          setSchools(schoolRows)
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) setLoadError(error instanceof Error ? error.message : 'Unable to load students.')
      })
      .finally(() => { if (!cancelled) setIsLoading(false) })
    return () => { cancelled = true }
  }, [])

  const availableClasses = useMemo(() => [...new Set(students.map((student) => student.grade.trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true })), [students])

  useEffect(() => {
    if (classFilter !== 'All' && !availableClasses.includes(classFilter)) {
      setClassFilter('All')
      setPage(1)
    }
  }, [availableClasses, classFilter])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return students.filter((student) => {
      const matchesClass = classFilter === 'All' || student.grade.trim() === classFilter
      const matchesStatus = statusFilter === 'All' || student.status === statusFilter
      const matchesQuery = query === '' ||
        student.full_name.toLowerCase().includes(query) ||
        student.student_number.toLowerCase().includes(query) ||
        student.grade.toLowerCase().includes(query) ||
        student.school_name.toLowerCase().includes(query) ||
        student.guardian_name.toLowerCase().includes(query)
      return matchesClass && matchesStatus && matchesQuery
    })
  }, [students, search, classFilter, statusFilter])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const visibleStudents = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
  const activeCount = students.filter((student) => student.status === 'Active').length
  const startItem = filtered.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1
  const endItem = Math.min(currentPage * PAGE_SIZE, filtered.length)

  const closeModal = () => {
    if (isSubmitting) return
    setModal(null)
    setSelected(null)
    setActionError(null)
  }

  const openCreate = () => {
    const defaultSchoolId = isSchoolLocked ? (lockedSchoolId ?? schools[0]?.id ?? 0) : (schools[0]?.id ?? 0)
    setSelected(null)
    setForm({ ...EMPTY_FORM, school_id: defaultSchoolId })
    setActionError(null)
    setModal('create')
  }

  const openEdit = (student: StudentRecord) => {
    setSelected(student)
    setForm({
      first_name: student.first_name,
      last_name: student.last_name,
      middle_name: student.middle_name,
      gender: student.gender,
      date_of_birth: student.date_of_birth,
      grade: student.grade,
      school_id: student.school_id,
      guardian_name: student.guardian_name,
      guardian_phone: student.guardian_phone,
      email: student.email,
      status: student.status,
    })
    setActionError(null)
    setModal('edit')
  }

  const saveStudent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setIsSubmitting(true)
    setActionError(null)
    try {
      const payload: StudentInput = isSchoolLocked
        ? { ...form, school_id: form.school_id || lockedSchoolId || schools[0]?.id || 0 }
        : form
      if (modal === 'create') {
        const created = await createStudent(payload)
        setStudents((previous) => [created, ...previous])
        setPage(1)
        showActivityAlert({
          title: 'Student enrolled',
          message: `${created.full_name} (${created.student_number}) has been added.`,
        })
      } else if (modal === 'edit' && selected) {
        const updated = await updateStudent(selected.id, payload)
        setStudents((previous) => previous.map((item) => item.id === updated.id ? updated : item))
        showActivityAlert({
          title: 'Student updated',
          message: `${updated.full_name} has been updated.`,
        })
      }
      setModal(null)
      setSelected(null)
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to save the student record.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const confirmDelete = async () => {
    if (!selected) return
    setIsSubmitting(true)
    setActionError(null)
    try {
      await deleteStudent(selected.id)
      const deletedName = selected.full_name
      setStudents((previous) => previous.filter((item) => item.id !== selected.id))
      setModal(null)
      setSelected(null)
      showActivityAlert({
        title: 'Student removed',
        message: `${deletedName} has been deleted.`,
      })
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to delete the student record.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section className="schools-page" aria-label="Student management">
      <div className="schools-heading">
        <div>
          <p className="dashboard-eyebrow">SCHOOL ADMINISTRATION</p>
          <h1>Students</h1>
          <p className="schools-subtitle">Manage student enrolment, school placement, and guardian contacts.</p>
        </div>
        <button className="schools-primary-btn" disabled={schools.length === 0} onClick={openCreate} type="button">
          <Add size={18} color="currentColor" variant="Linear" /> Add student
        </button>
        <div className="student-import-actions">
          <button className="schools-secondary-btn" disabled={filtered.length === 0} onClick={exportStudents} type="button">Export students CSV</button>
          {canImport && <>
            <button className="schools-secondary-btn" onClick={downloadTemplate} type="button">Download import template</button>
            <button className="schools-secondary-btn" disabled={isImporting} onClick={() => importInput.current?.click()} type="button">{isImporting ? 'Importing...' : 'Import students'}</button>
            <input ref={importInput} accept=".csv,text/csv" aria-label="Choose student import template CSV" hidden onChange={(event) => { const file = event.target.files?.[0]; if (file) void importStudents(file) }} type="file" />
            <small>Excel-compatible CSV for {importSchool.name}. All rows will be saved in {schoolModeLabel(getSchoolMode())} mode.</small>
          </>}
        </div>
      </div>

      <div className="schools-stats" aria-label="Student summary">
        <article className="schools-stat-card"><span className="stat-label">TOTAL STUDENTS</span><strong className="stat-value">{students.length}</strong><small className="stat-meta">Registered learners</small></article>
        <article className="schools-stat-card"><span className="stat-label">ACTIVE</span><strong className="stat-value">{activeCount}</strong><small className="stat-meta">Currently enrolled</small></article>
      </div>

      <div className="schools-panel">
        <div className="schools-toolbar">
          <label className="schools-search"><SearchNormal1 size={16} color="currentColor" variant="Linear" /><input aria-label="Search students" onChange={(event) => { setSearch(event.target.value); setPage(1) }} placeholder="Search by name, student #, grade, school, or guardian..." type="search" value={search} /></label>
          <div className="schools-filters">
            <select aria-label="Filter by class" onChange={(event) => { setClassFilter(event.target.value); setPage(1) }} value={classFilter}>
              <option value="All">All classes</option>
              {availableClasses.map((studentClass) => <option key={studentClass} value={studentClass}>{studentClass}</option>)}
            </select>
            <select aria-label="Filter by student status" onChange={(event) => { setStatusFilter(event.target.value as 'All' | StudentStatus); setPage(1) }} value={statusFilter}>
              <option value="All">All statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
              <option value="Graduated">Graduated</option>
              <option value="Transferred">Transferred</option>
            </select>
          </div>
        </div>

        {loadError && <div className="schools-banner is-error" role="alert"><span>{loadError}</span><button className="schools-secondary-btn" onClick={fetchData} type="button">Retry</button></div>}
        {schools.length === 0 && !isLoading && !loadError && <div className="schools-banner is-error" role="status">Add a school before enrolling students.</div>}

        <div className="schools-table-wrap">
          <table className="schools-table">
            <thead><tr><th>Student</th><th>Gender</th><th>Class</th><th>School</th><th>Guardian contact</th><th>Status</th><th className="actions-col">Actions</th></tr></thead>
            <tbody>
              {isLoading ? <tr><td className="schools-empty-cell" colSpan={7}>Loading students...</td></tr> : visibleStudents.length === 0 ? <tr><td className="schools-empty-cell" colSpan={7}>{students.length === 0 ? 'No students registered yet. Click "Add student" to enrol the first student.' : 'No students match the current search or filters.'}</td></tr> : visibleStudents.map((student) => (
                <tr key={student.id}>
                  <td><div className="school-name-cell"><span className="school-row-icon" aria-hidden="true"><People size={17} color="currentColor" variant="Linear" /></span><div><strong>{student.full_name}</strong><small>{student.student_number}</small></div></div></td>
                  <td>{student.gender}</td>
                  <td><span className="type-pill">{student.grade}</span></td>
                  <td>{student.school_name}</td>
                  <td><div className="school-contact-cell"><span>{student.guardian_name || '—'}</span><small>{student.guardian_phone || student.email || '—'}</small></div></td>
                  <td><span className={`status-pill ${statusClass(student.status)}`}><span />{student.status}</span></td>
                  <td className="actions-col"><div className="row-actions">
                    <button aria-label={`View ${student.full_name}`} className="icon-action-btn" onClick={() => { setSelected(student); setModal('view') }} title="View details" type="button"><Eye size={16} color="currentColor" variant="Linear" /></button>
                    <button aria-label={`Edit ${student.full_name}`} className="icon-action-btn" onClick={() => openEdit(student)} title="Edit student" type="button"><Edit2 size={16} color="currentColor" variant="Linear" /></button>
                    <button aria-label={`Delete ${student.full_name}`} className="icon-action-btn is-danger" onClick={() => { setSelected(student); setActionError(null); setModal('delete') }} title="Delete student" type="button"><Trash size={16} color="currentColor" variant="Linear" /></button>
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="schools-table-footer"><span>Showing {startItem}–{endItem} of {filtered.length} students</span><div className="schools-pagination" aria-label="Pagination"><button disabled={currentPage <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))} type="button">Previous</button><button className="is-current" type="button">{currentPage}</button><button disabled={currentPage >= totalPages} onClick={() => setPage((value) => Math.min(totalPages, value + 1))} type="button">Next</button></div></div>
      </div>

      {(modal === 'create' || modal === 'edit') && (
        <div className="schools-modal-backdrop" role="presentation"><div aria-labelledby="student-form-title" aria-modal="true" className="schools-modal" role="dialog">
          <div className="schools-modal-header"><div><p className="dashboard-eyebrow">{modal === 'create' ? 'NEW ENROLMENT' : 'UPDATE RECORD'}</p><h2 id="student-form-title">{modal === 'create' ? 'Add student' : 'Edit student'}</h2></div><button aria-label="Close dialog" className="modal-close-btn" disabled={isSubmitting} onClick={closeModal} type="button"><CloseCircle size={20} color="currentColor" variant="Linear" /></button></div>
          <form className="schools-form" onSubmit={(event) => void saveStudent(event)}>
            {actionError && <p className="schools-form-error" role="alert">{actionError}</p>}
            <div className="schools-form-grid">
              <label className="form-field"><span>First name</span><input maxLength={60} onChange={(event) => setForm({ ...form, first_name: event.target.value })} placeholder="First name" required value={form.first_name} /></label>
              <label className="form-field"><span>Last name</span><input maxLength={60} onChange={(event) => setForm({ ...form, last_name: event.target.value })} placeholder="Last name" required value={form.last_name} /></label>
              <label className="form-field form-field-wide"><span>Middle name</span><input maxLength={60} onChange={(event) => setForm({ ...form, middle_name: event.target.value })} placeholder="Middle name (optional)" value={form.middle_name} /></label>
              <label className="form-field"><span>Gender</span><select onChange={(event) => setForm({ ...form, gender: event.target.value as StudentGender })} value={form.gender}><option value="Female">Female</option><option value="Male">Male</option><option value="Other">Other</option></select></label>
              <label className="form-field"><span>Date of birth</span><input onChange={(event) => setForm({ ...form, date_of_birth: event.target.value })} type="date" value={form.date_of_birth} /></label>
              <label className="form-field"><span>Class</span><select onChange={(event) => setForm({ ...form, grade: event.target.value })} required value={form.grade}><option value="" disabled>Select a class</option>{STUDENT_CLASSES.map((studentClass) => <option key={studentClass} value={studentClass}>{studentClass}</option>)}</select></label>
              <label className="form-field"><span>Status</span><select onChange={(event) => setForm({ ...form, status: event.target.value as StudentStatus })} value={form.status}><option value="Active">Active</option><option value="Inactive">Inactive</option><option value="Graduated">Graduated</option><option value="Transferred">Transferred</option></select></label>
              <label className="form-field form-field-wide"><span>Assigned school</span><select disabled={isSchoolLocked} onChange={(event) => setForm({ ...form, school_id: Number(event.target.value) })} required value={(isSchoolLocked ? (form.school_id || lockedSchoolId || schools[0]?.id) : form.school_id) || ''}><option value="" disabled>Select a school</option>{schools.map((school) => <option key={school.id} value={school.id}>{school.name} ({school.code})</option>)}</select></label>
              <label className="form-field"><span>Guardian name</span><input maxLength={120} onChange={(event) => setForm({ ...form, guardian_name: event.target.value })} value={form.guardian_name} /></label>
              <label className="form-field"><span>Guardian phone</span><input maxLength={40} onChange={(event) => setForm({ ...form, guardian_phone: event.target.value })} type="tel" value={form.guardian_phone} /></label>
              <label className="form-field form-field-wide"><span>Email</span><input maxLength={254} onChange={(event) => setForm({ ...form, email: event.target.value })} type="email" value={form.email} /></label>
            </div>
            <div className="schools-modal-actions"><button className="schools-secondary-btn" disabled={isSubmitting} onClick={closeModal} type="button">Cancel</button><button className="schools-primary-btn" disabled={isSubmitting} type="submit">{isSubmitting ? 'Saving...' : modal === 'create' ? 'Enrol student' : 'Save changes'}</button></div>
          </form>
        </div></div>
      )}

      {modal === 'view' && selected && (
        <div className="schools-modal-backdrop" role="presentation"><div aria-labelledby="student-view-title" aria-modal="true" className="schools-modal" role="dialog">
          <div className="schools-modal-header"><div><p className="dashboard-eyebrow">STUDENT DETAILS</p><h2 id="student-view-title">{selected.full_name}</h2></div><button aria-label="Close dialog" className="modal-close-btn" onClick={closeModal} type="button"><CloseCircle size={20} color="currentColor" variant="Linear" /></button></div>
          <dl className="school-detail-grid"><div><dt>Student number</dt><dd>{selected.student_number}</dd></div><div><dt>Gender</dt><dd>{selected.gender}</dd></div><div><dt>Date of birth</dt><dd>{selected.date_of_birth || '—'}</dd></div><div><dt>Class</dt><dd>{selected.grade}</dd></div><div><dt>Status</dt><dd>{selected.status}</dd></div><div className="detail-wide"><dt>School</dt><dd>{selected.school_name}</dd></div><div><dt>Guardian</dt><dd>{selected.guardian_name || '—'}</dd></div><div><dt>Guardian phone</dt><dd>{selected.guardian_phone || '—'}</dd></div><div className="detail-wide"><dt>Email</dt><dd>{selected.email || '—'}</dd></div></dl>
          <div className="schools-modal-actions"><button className="schools-secondary-btn" onClick={closeModal} type="button">Close</button><button className="schools-primary-btn" onClick={() => openEdit(selected)} type="button">Edit student</button></div>
        </div></div>
      )}

      {modal === 'delete' && selected && (
        <div className="schools-modal-backdrop" role="presentation"><div aria-labelledby="student-delete-title" aria-modal="true" className="schools-modal schools-modal-sm" role="dialog">
          <div className="schools-modal-header"><div><p className="dashboard-eyebrow">DELETE STUDENT</p><h2 id="student-delete-title">Remove {selected.full_name}?</h2></div><button aria-label="Close dialog" className="modal-close-btn" disabled={isSubmitting} onClick={closeModal} type="button"><CloseCircle size={20} color="currentColor" variant="Linear" /></button></div>
          {actionError && <p className="schools-form-error" role="alert">{actionError}</p>}<p className="delete-confirm-copy">This will permanently remove <strong>{selected.full_name}</strong> ({selected.student_number}).</p>
          <div className="schools-modal-actions"><button className="schools-secondary-btn" disabled={isSubmitting} onClick={closeModal} type="button">Cancel</button><button className="schools-danger-btn" disabled={isSubmitting} onClick={() => void confirmDelete()} type="button">{isSubmitting ? 'Deleting...' : 'Delete student'}</button></div>
        </div></div>
      )}
    </section>
  )
}

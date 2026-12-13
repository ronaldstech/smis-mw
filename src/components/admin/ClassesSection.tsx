import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Add, Book1, CloseCircle, Edit2, Eye, SearchNormal1, Trash } from 'iconsax-reactjs'
import { listSchools, type SchoolRecord } from '../../services/schoolService'
import { listStaff, type StaffRecord } from '../../services/staffService'
import { listAcademicYears, type AcademicYearRecord } from '../../services/academicYearService'
import {
  createClass,
  deleteClass,
  listClasses,
  updateClass,
  type ClassInput,
  type ClassRecord,
  type ClassStatus,
} from '../../services/classService'
import './SchoolsSection.css'
import './ClassesSection.css'

type ModalMode = 'create' | 'edit' | 'view' | 'delete' | null
const PAGE_SIZE = 10
const EMPTY_FORM: ClassInput = {
  class_name: '',
  section: '',
  academic_year: new Date().getFullYear(),
  school_id: 0,
  teacher_id: null,
  capacity: 30,
  status: 'Active',
}

export function ClassesSection() {
  const [classes, setClasses] = useState<ClassRecord[]>([])
  const [schools, setSchools] = useState<SchoolRecord[]>([])
  const [staff, setStaff] = useState<StaffRecord[]>([])
  const [academicYears, setAcademicYears] = useState<AcademicYearRecord[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'All' | ClassStatus>('All')
  const [page, setPage] = useState(1)
  const [modal, setModal] = useState<ModalMode>(null)
  const [selected, setSelected] = useState<ClassRecord | null>(null)
  const [form, setForm] = useState<ClassInput>(EMPTY_FORM)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const fetchData = () => {
    setIsLoading(true)
    setLoadError(null)
    void Promise.all([listClasses(), listSchools(), listStaff().catch(() => [] as StaffRecord[]), listAcademicYears()])
      .then(([classRows, schoolRows, staffRows, yearRows]) => {
        setClasses(classRows)
        setSchools(schoolRows)
        setStaff(staffRows)
        setAcademicYears(yearRows)
      })
      .catch((error: unknown) => setLoadError(error instanceof Error ? error.message : 'Unable to load classes.'))
      .finally(() => setIsLoading(false))
  }

  useEffect(() => {
    let cancelled = false
    Promise.all([listClasses(), listSchools(), listStaff().catch(() => [] as StaffRecord[]), listAcademicYears()])
      .then(([classRows, schoolRows, staffRows, yearRows]) => {
        if (!cancelled) {
          setClasses(classRows)
          setSchools(schoolRows)
          setStaff(staffRows)
          setAcademicYears(yearRows)
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) setLoadError(error instanceof Error ? error.message : 'Unable to load classes.')
      })
      .finally(() => { if (!cancelled) setIsLoading(false) })
    return () => { cancelled = true }
  }, [])

  const eligibleTeachers = staff.filter((member) =>
    member.status === 'Active' && ['Teacher', 'Head Teacher', 'Deputy Head'].includes(member.role),
  )
  const availableYears = (schoolId: number) => academicYears.filter((year) => year.school_id === schoolId)
  const academicYearLabel = (schoolId: number, value: number) =>
    availableYears(schoolId).find((year) => year.academic_year === value)?.year_label ?? String(value)
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return classes.filter((item) => {
      const matchesStatus = statusFilter === 'All' || item.status === statusFilter
      const matchesQuery = query === '' ||
        item.class_name.toLowerCase().includes(query) ||
        item.section.toLowerCase().includes(query) ||
        academicYearLabel(item.school_id, item.academic_year).toLowerCase().includes(query) ||
        item.school_name.toLowerCase().includes(query) ||
        item.teacher_name.toLowerCase().includes(query)
      return matchesStatus && matchesQuery
    })
  }, [classes, search, statusFilter, academicYears])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
  const activeCount = classes.filter((item) => item.status === 'Active').length
  const assignedCount = classes.filter((item) => item.teacher_id !== null).length
  const totalCapacity = classes.reduce((total, item) => total + item.capacity, 0)
  const startItem = filtered.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1
  const endItem = Math.min(currentPage * PAGE_SIZE, filtered.length)

  const closeModal = () => {
    if (isSubmitting) return
    setModal(null)
    setSelected(null)
    setActionError(null)
  }

  const openCreate = () => {
    setSelected(null)
    const defaultSchoolId = schools[0]?.id ?? 0
    const schoolYears = availableYears(defaultSchoolId)
    setForm({ ...EMPTY_FORM, school_id: defaultSchoolId, academic_year: schoolYears.find((year) => year.status === 'Active')?.academic_year ?? schoolYears[0]?.academic_year ?? 0 })
    setActionError(null)
    setModal('create')
  }

  const openEdit = (item: ClassRecord) => {
    setSelected(item)
    setForm({
      class_name: item.class_name,
      section: item.section,
      academic_year: item.academic_year,
      school_id: item.school_id,
      teacher_id: item.teacher_id,
      capacity: item.capacity,
      status: item.status,
    })
    setActionError(null)
    setModal('edit')
  }

  const saveClass = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setIsSubmitting(true)
    setActionError(null)
    try {
      if (modal === 'create') {
        const created = await createClass(form)
        setClasses((previous) => [created, ...previous])
        setPage(1)
      } else if (modal === 'edit' && selected) {
        const updated = await updateClass(selected.id, form)
        setClasses((previous) => previous.map((item) => item.id === updated.id ? updated : item))
      }
      setModal(null)
      setSelected(null)
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to save the class.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const confirmDelete = async () => {
    if (!selected) return
    setIsSubmitting(true)
    setActionError(null)
    try {
      await deleteClass(selected.id)
      setClasses((previous) => previous.filter((item) => item.id !== selected.id))
      setModal(null)
      setSelected(null)
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to delete the class.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const classTitle = (item: ClassRecord) => `${item.class_name}${item.section ? ` · ${item.section}` : ''}`

  return (
    <section className="schools-page" aria-label="Class management">
      <div className="schools-heading">
        <div><p className="dashboard-eyebrow">SCHOOL ADMINISTRATION</p><h1>Classes</h1><p className="schools-subtitle">Organise classes, assign teachers, and manage classroom capacity.</p></div>
        <button className="schools-primary-btn" disabled={schools.length === 0 || academicYears.length === 0} onClick={openCreate} type="button"><Add size={18} color="currentColor" variant="Linear" /> Add class</button>
      </div>

      <div className="schools-stats" aria-label="Class summary">
        <article className="schools-stat-card"><span className="stat-label">TOTAL CLASSES</span><strong className="stat-value">{classes.length}</strong><small className="stat-meta">Registered classes</small></article>
        <article className="schools-stat-card"><span className="stat-label">ACTIVE</span><strong className="stat-value">{activeCount}</strong><small className="stat-meta">Currently running</small></article>
        <article className="schools-stat-card"><span className="stat-label">TEACHERS ASSIGNED</span><strong className="stat-value">{assignedCount}</strong><small className="stat-meta">Classes with a class teacher</small></article>
        <article className="schools-stat-card"><span className="stat-label">TOTAL CAPACITY</span><strong className="stat-value">{totalCapacity}</strong><small className="stat-meta">Available student places</small></article>
      </div>

      <div className="schools-panel">
        <div className="schools-toolbar">
          <label className="schools-search"><SearchNormal1 size={16} color="currentColor" variant="Linear" /><input aria-label="Search classes" onChange={(event) => { setSearch(event.target.value); setPage(1) }} placeholder="Search by class, section, year, school, or teacher..." type="search" value={search} /></label>
          <div className="schools-filters"><select aria-label="Filter by class status" onChange={(event) => { setStatusFilter(event.target.value as 'All' | ClassStatus); setPage(1) }} value={statusFilter}><option value="All">All statuses</option><option value="Active">Active</option><option value="Inactive">Inactive</option></select></div>
        </div>
        {loadError && <div className="schools-banner is-error" role="alert"><span>{loadError}</span><button className="schools-secondary-btn" onClick={fetchData} type="button">Retry</button></div>}
        {schools.length === 0 && !isLoading && !loadError && <div className="schools-banner is-error" role="status">Add a school before creating classes.</div>}
        {academicYears.length === 0 && !isLoading && !loadError && <div className="schools-banner is-error" role="status">Add an academic year in Academics before creating classes.</div>}

        <div className="schools-table-wrap"><table className="schools-table">
          <thead><tr><th>Class</th><th>Academic year</th><th>School</th><th>Class teacher</th><th>Capacity</th><th>Status</th><th className="actions-col">Actions</th></tr></thead>
          <tbody>
            {isLoading ? <tr><td className="schools-empty-cell" colSpan={7}>Loading classes...</td></tr> : visible.length === 0 ? <tr><td className="schools-empty-cell" colSpan={7}>{classes.length === 0 ? 'No classes registered yet. Click "Add class" to create the first class.' : 'No classes match the current search or filters.'}</td></tr> : visible.map((item) => (
              <tr key={item.id}>
                <td><div className="school-name-cell"><span className="school-row-icon" aria-hidden="true"><Book1 size={17} color="currentColor" variant="Linear" /></span><div><strong>{classTitle(item)}</strong><small>{item.class_name}</small></div></div></td>
                <td>{academicYearLabel(item.school_id, item.academic_year)}</td><td>{item.school_name}</td><td>{item.teacher_name || 'Unassigned'}</td><td>{item.capacity}</td>
                <td><span className={`status-pill ${item.status === 'Active' ? 'is-active' : 'is-inactive'}`}><span />{item.status}</span></td>
                <td className="actions-col"><div className="row-actions">
                  <button aria-label={`View ${classTitle(item)}`} className="icon-action-btn" onClick={() => { setSelected(item); setModal('view') }} title="View details" type="button"><Eye size={16} color="currentColor" variant="Linear" /></button>
                  <button aria-label={`Edit ${classTitle(item)}`} className="icon-action-btn" onClick={() => openEdit(item)} title="Edit class" type="button"><Edit2 size={16} color="currentColor" variant="Linear" /></button>
                  <button aria-label={`Delete ${classTitle(item)}`} className="icon-action-btn is-danger" onClick={() => { setSelected(item); setActionError(null); setModal('delete') }} title="Delete class" type="button"><Trash size={16} color="currentColor" variant="Linear" /></button>
                </div></td>
              </tr>
            ))}
          </tbody>
        </table></div>
        <div className="schools-table-footer"><span>Showing {startItem}–{endItem} of {filtered.length} classes</span><div className="schools-pagination" aria-label="Pagination"><button disabled={currentPage <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))} type="button">Previous</button><button className="is-current" type="button">{currentPage}</button><button disabled={currentPage >= totalPages} onClick={() => setPage((value) => Math.min(totalPages, value + 1))} type="button">Next</button></div></div>
      </div>

      {(modal === 'create' || modal === 'edit') && <div className="schools-modal-backdrop" role="presentation"><div aria-labelledby="class-form-title" aria-modal="true" className="schools-modal" role="dialog">
        <div className="schools-modal-header"><div><p className="dashboard-eyebrow">{modal === 'create' ? 'NEW CLASS' : 'UPDATE CLASS'}</p><h2 id="class-form-title">{modal === 'create' ? 'Add class' : 'Edit class'}</h2></div><button aria-label="Close dialog" className="modal-close-btn" disabled={isSubmitting} onClick={closeModal} type="button"><CloseCircle size={20} color="currentColor" variant="Linear" /></button></div>
        <form className="schools-form" onSubmit={(event) => void saveClass(event)}>
          {actionError && <p className="schools-form-error" role="alert">{actionError}</p>}
          <div className="schools-form-grid">
            <label className="form-field"><span>Class name / grade</span><input maxLength={80} onChange={(event) => setForm({ ...form, class_name: event.target.value })} placeholder="e.g. Standard 5" required value={form.class_name} /></label>
            <label className="form-field"><span>Section</span><input maxLength={20} onChange={(event) => setForm({ ...form, section: event.target.value })} placeholder="e.g. A (optional)" value={form.section} /></label>
            <label className="form-field"><span>Academic year</span><select onChange={(event) => setForm({ ...form, academic_year: Number(event.target.value) })} required value={form.academic_year || ''}><option value="" disabled>Select an academic year</option>{availableYears(form.school_id).map((year) => <option key={year.id} value={year.academic_year}>{year.year_label}{year.status === 'Active' ? ' (Active)' : ''}</option>)}</select></label>
            <label className="form-field"><span>Capacity</span><input max={500} min={1} onChange={(event) => setForm({ ...form, capacity: Number(event.target.value) })} required type="number" value={form.capacity} /></label>
            <label className="form-field form-field-wide"><span>Assigned school</span><select onChange={(event) => setForm({ ...form, school_id: Number(event.target.value) })} required value={form.school_id || ''}><option value="" disabled>Select a school</option>{schools.map((school) => <option key={school.id} value={school.id}>{school.name} ({school.code})</option>)}</select></label>
            <label className="form-field form-field-wide"><span>Class teacher</span><select onChange={(event) => setForm({ ...form, teacher_id: event.target.value === '' ? null : Number(event.target.value) })} value={form.teacher_id ?? ''}><option value="">Unassigned</option>{eligibleTeachers.filter((teacher) => teacher.school_id === form.school_id || teacher.id === form.teacher_id).map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.full_name} ({teacher.role})</option>)}</select></label>
            <label className="form-field"><span>Status</span><select onChange={(event) => setForm({ ...form, status: event.target.value as ClassStatus })} value={form.status}><option value="Active">Active</option><option value="Inactive">Inactive</option></select></label>
          </div>
          <div className="schools-modal-actions"><button className="schools-secondary-btn" disabled={isSubmitting} onClick={closeModal} type="button">Cancel</button><button className="schools-primary-btn" disabled={isSubmitting} type="submit">{isSubmitting ? 'Saving...' : modal === 'create' ? 'Create class' : 'Save changes'}</button></div>
        </form>
      </div></div>}

      {modal === 'view' && selected && <div className="schools-modal-backdrop" role="presentation"><div aria-labelledby="class-view-title" aria-modal="true" className="schools-modal" role="dialog">
        <div className="schools-modal-header"><div><p className="dashboard-eyebrow">CLASS DETAILS</p><h2 id="class-view-title">{classTitle(selected)}</h2></div><button aria-label="Close dialog" className="modal-close-btn" onClick={closeModal} type="button"><CloseCircle size={20} color="currentColor" variant="Linear" /></button></div>
        <dl className="school-detail-grid"><div><dt>Class name</dt><dd>{selected.class_name}</dd></div><div><dt>Section</dt><dd>{selected.section || '—'}</dd></div><div><dt>Academic year</dt><dd>{academicYearLabel(selected.school_id, selected.academic_year)}</dd></div><div><dt>Capacity</dt><dd>{selected.capacity}</dd></div><div><dt>Status</dt><dd>{selected.status}</dd></div><div className="detail-wide"><dt>School</dt><dd>{selected.school_name}</dd></div><div className="detail-wide"><dt>Class teacher</dt><dd>{selected.teacher_name || 'Unassigned'}</dd></div></dl>
        <div className="schools-modal-actions"><button className="schools-secondary-btn" onClick={closeModal} type="button">Close</button><button className="schools-primary-btn" onClick={() => openEdit(selected)} type="button">Edit class</button></div>
      </div></div>}

      {modal === 'delete' && selected && <div className="schools-modal-backdrop" role="presentation"><div aria-labelledby="class-delete-title" aria-modal="true" className="schools-modal schools-modal-sm" role="dialog">
        <div className="schools-modal-header"><div><p className="dashboard-eyebrow">DELETE CLASS</p><h2 id="class-delete-title">Remove {classTitle(selected)}?</h2></div><button aria-label="Close dialog" className="modal-close-btn" disabled={isSubmitting} onClick={closeModal} type="button"><CloseCircle size={20} color="currentColor" variant="Linear" /></button></div>
        {actionError && <p className="schools-form-error" role="alert">{actionError}</p>}<p className="delete-confirm-copy">This will permanently remove <strong>{classTitle(selected)}</strong> from {selected.school_name}.</p>
        <div className="schools-modal-actions"><button className="schools-secondary-btn" disabled={isSubmitting} onClick={closeModal} type="button">Cancel</button><button className="schools-danger-btn" disabled={isSubmitting} onClick={() => void confirmDelete()} type="button">{isSubmitting ? 'Deleting...' : 'Delete class'}</button></div>
      </div></div>}
    </section>
  )
}

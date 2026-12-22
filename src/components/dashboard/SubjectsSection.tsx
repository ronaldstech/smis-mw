import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Add, BookSaved, CloseCircle, Edit2, Eye, SearchNormal1, Trash } from 'iconsax-reactjs'
import { useActivityAlert } from '../ui/activityAlertContext'
import {
  createSubject,
  deleteSubject,
  listSubjects,
  updateSubject,
  type SubjectDepartment,
  type SubjectInput,
  type SubjectRecord,
  type SubjectStatus,
} from '../../services/subjectService'
import { schoolModeLabel } from '../../services/schoolMode'
import './SchoolsSection.css'

type ModalMode = 'create' | 'edit' | 'view' | 'delete' | null
const PAGE_SIZE = 10
const EMPTY_FORM: SubjectInput = {
  subject_code: '',
  subject_name: '',
  department: 'Sciences',
  status: 'Active',
}

export function SubjectsSection({ isSystemAdmin }: { isSystemAdmin: boolean }) {
  const [subjects, setSubjects] = useState<SubjectRecord[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'All' | SubjectStatus>('All')
  const [page, setPage] = useState(1)
  const [modal, setModal] = useState<ModalMode>(null)
  const [selected, setSelected] = useState<SubjectRecord | null>(null)
  const [form, setForm] = useState<SubjectInput>(EMPTY_FORM)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const { showActivityAlert } = useActivityAlert()

  useEffect(() => {
    let cancelled = false
    listSubjects()
      .then((subjectRows) => {
        if (!cancelled) setSubjects(subjectRows)
      })
      .catch((error: unknown) => {
        if (!cancelled) setLoadError(error instanceof Error ? error.message : 'Unable to load subjects.')
      })
      .finally(() => { if (!cancelled) setIsLoading(false) })
    return () => { cancelled = true }
  }, [])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return subjects.filter((subject) => {
      const matchesStatus = statusFilter === 'All' || subject.status === statusFilter
      const matchesQuery = query === '' ||
        subject.subject_name.toLowerCase().includes(query) ||
        subject.subject_code.toLowerCase().includes(query) ||
        (subject.department ?? '').toLowerCase().includes(query)
      return matchesStatus && matchesQuery
    })
  }, [subjects, search, statusFilter])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
  const activeCount = subjects.filter((subject) => subject.status === 'Active').length
  const inactiveCount = subjects.filter((subject) => subject.status === 'Inactive').length
  const departmentCount = new Set(subjects.map((subject) => subject.department).filter(Boolean)).size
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
    setForm(EMPTY_FORM)
    setActionError(null)
    setModal('create')
  }

  const openEdit = (subject: SubjectRecord) => {
    setSelected(subject)
    setForm({
      subject_code: subject.subject_code,
      subject_name: subject.subject_name,
      department: subject.department ?? 'Sciences',
      status: subject.status,
    })
    setActionError(null)
    setModal('edit')
  }

  const openView = (subject: SubjectRecord) => { setSelected(subject); setActionError(null); setModal('view') }
  const openDelete = (subject: SubjectRecord) => {
    if (!isSystemAdmin) return
    setSelected(subject)
    setActionError(null)
    setModal('delete')
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setIsSubmitting(true)
    setActionError(null)
    try {
      if (modal === 'edit' && selected) {
        const payload = isSystemAdmin ? form : { ...form, subject_name: selected.subject_name }
        const updated = await updateSubject(selected.id, payload)
        setSubjects((previous) => previous.map((subject) => subject.id === updated.id ? updated : subject))
        showActivityAlert({
          title: 'Subject updated',
          message: `${updated.subject_name} (${updated.subject_code}) has been updated.`,
        })
      } else {
        const created = await createSubject(form)
        setSubjects((previous) => [created, ...previous])
        showActivityAlert({
          title: 'Subject added',
          message: `${created.subject_name} (${created.subject_code}) has been added.`,
        })
      }
      closeModal()
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to save the subject.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDelete = async () => {
    if (!selected || !isSystemAdmin) return
    setIsSubmitting(true)
    setActionError(null)
    try {
      await deleteSubject(selected.id)
      const deletedName = selected.subject_name
      setSubjects((previous) => previous.filter((subject) => subject.id !== selected.id))
      closeModal()
      showActivityAlert({
        title: 'Subject deleted',
        message: `${deletedName} has been removed.`,
      })
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to delete the subject.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section className="schools-page subjects-page" aria-label="Subjects">
      <div className="schools-heading">
        <div>
          <p className="dashboard-eyebrow">ACADEMICS</p>
          <h1>Subjects</h1>
          <p className="schools-subtitle">Manage the subjects offered in your school.</p>
        </div>
        <button className="schools-primary-btn" onClick={openCreate} type="button"><Add size={17} color="currentColor" variant="Linear" />Add subject</button>
      </div>

      <div className="schools-stats" aria-label="Subject summary">
        <article className="schools-stat-card"><span className="stat-label">TOTAL SUBJECTS</span><strong className="stat-value">{subjects.length}</strong><small className="stat-meta">All subject records</small></article>
        <article className="schools-stat-card"><span className="stat-label">ACTIVE</span><strong className="stat-value">{activeCount}</strong><small className="stat-meta">Available for assignment</small></article>
        <article className="schools-stat-card"><span className="stat-label">INACTIVE</span><strong className="stat-value">{inactiveCount}</strong><small className="stat-meta">Not currently offered</small></article>
        <article className="schools-stat-card"><span className="stat-label">DEPARTMENTS</span><strong className="stat-value">{departmentCount}</strong><small className="stat-meta">Subject departments in use</small></article>
      </div>

      <div className="schools-panel">
        <div className="schools-toolbar">
          <label className="schools-search"><SearchNormal1 size={16} color="currentColor" variant="Linear" /><input aria-label="Search subjects" onChange={(event) => { setSearch(event.target.value); setPage(1) }} placeholder="Search by subject name, code, or department..." type="search" value={search} /></label>
          <div className="schools-filters">
            <select aria-label="Filter by status" onChange={(event) => { setStatusFilter(event.target.value as 'All' | SubjectStatus); setPage(1) }} value={statusFilter}>
              <option value="All">All statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
        </div>

        {loadError && <div className="schools-banner is-error" role="alert">{loadError}</div>}

        <div className="schools-table-wrap">
          <table className="schools-table">
            <thead><tr><th>Subject</th><th>Code</th><th>School Mode</th><th>Department</th><th>Status</th><th className="actions-col">Actions</th></tr></thead>
            <tbody>
              {isLoading ? (
                <tr><td className="schools-empty-cell" colSpan={6}>Loading subjects...</td></tr>
              ) : visible.length === 0 ? (
                <tr><td className="schools-empty-cell" colSpan={6}>{subjects.length === 0 ? 'No subjects yet. Add your first subject to get started.' : 'No subjects match your search or filter.'}</td></tr>
              ) : visible.map((subject) => (
                <tr key={subject.id}>
                  <td><div className="school-name-cell"><span className="school-row-icon"><BookSaved size={17} color="currentColor" variant="Linear" /></span><div><strong>{subject.subject_name}</strong><small>{subject.subject_code || '—'}</small></div></div></td>
                  <td><span className="type-pill">{subject.subject_code || '—'}</span></td>
                  <td><span className="type-pill">{schoolModeLabel(subject.school_mode)}</span></td>
                  <td><span className="type-pill">{subject.department || '—'}</span></td>
                  <td><span className={`status-pill ${subject.status === 'Active' ? 'is-active' : 'is-inactive'}`}><span />{subject.status}</span></td>
                  <td className="actions-col"><div className="row-actions"><button aria-label={`View ${subject.subject_name}`} className="icon-action-btn is-view" onClick={() => openView(subject)} type="button"><Eye size={16} color="currentColor" variant="Linear" /></button><button aria-label={`Edit ${subject.subject_name}`} className="icon-action-btn is-edit" onClick={() => openEdit(subject)} type="button"><Edit2 size={16} color="currentColor" variant="Linear" /></button>{isSystemAdmin && <button aria-label={`Delete ${subject.subject_name}`} className="icon-action-btn is-danger" onClick={() => openDelete(subject)} type="button"><Trash size={16} color="currentColor" variant="Linear" /></button>}</div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="schools-table-footer">
          <span>Showing {startItem} to {endItem} of {filtered.length} results</span>
          <div className="schools-pagination">
            <button disabled={currentPage <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))} type="button">Previous</button>
            <button className="is-current" type="button">{currentPage}</button>
            <button disabled={currentPage >= totalPages} onClick={() => setPage((value) => Math.min(totalPages, value + 1))} type="button">Next</button>
          </div>
        </div>
      </div>

      {modal && (
        <div className="schools-modal-backdrop" onClick={closeModal} role="presentation">
          <div aria-labelledby="subject-modal-title" aria-modal="true" className={`schools-modal${modal === 'delete' ? ' schools-modal-sm' : ''}`} onClick={(event) => event.stopPropagation()} role="dialog">
            <div className="schools-modal-header">
              <div>
                <p className="dashboard-eyebrow">ACADEMICS</p>
                <h2 id="subject-modal-title">{modal === 'create' ? 'Add subject' : modal === 'edit' ? 'Edit subject' : modal === 'view' ? 'Subject details' : 'Delete subject'}</h2>
              </div>
              <button aria-label="Close dialog" className="modal-close-btn" onClick={closeModal} type="button"><CloseCircle size={20} color="currentColor" variant="Linear" /></button>
            </div>

            {actionError && <div className="schools-form-error" role="alert">{actionError}</div>}

            {(modal === 'create' || modal === 'edit') && (
              <form className="schools-form" onSubmit={(event) => void handleSubmit(event)}>
                <div className="schools-form-grid">
                  <label className="form-field"><span>Subject name</span><input disabled={modal === 'edit' && !isSystemAdmin} onChange={(event) => setForm({ ...form, subject_name: event.target.value })} placeholder="e.g. Mathematics" required title={modal === 'edit' && !isSystemAdmin ? 'Only system administrators can edit subject names.' : undefined} value={form.subject_name} /></label>
                  <label className="form-field"><span>Subject code</span><input onChange={(event) => setForm({ ...form, subject_code: event.target.value })} placeholder="e.g. MATH" required value={form.subject_code} /></label>
                  <label className="form-field"><span>Department</span><select onChange={(event) => setForm({ ...form, department: event.target.value as SubjectDepartment })} required value={form.department}><option value="Sciences">Sciences</option><option value="Humanities">Humanities</option><option value="Languages">Languages</option></select></label>
                  <label className="form-field"><span>Status</span><select onChange={(event) => setForm({ ...form, status: event.target.value as SubjectStatus })} value={form.status}><option value="Active">Active</option><option value="Inactive">Inactive</option></select></label>
                </div>
                <div className="schools-modal-actions">
                  <button className="schools-secondary-btn" onClick={closeModal} type="button">Cancel</button>
                  <button className="schools-primary-btn" disabled={isSubmitting} type="submit">{isSubmitting ? 'Saving...' : modal === 'edit' ? 'Save changes' : 'Add subject'}</button>
                </div>
              </form>
            )}

            {modal === 'view' && selected && (
              <>
                <dl className="school-detail-grid">
                  <div><dt>Subject name</dt><dd>{selected.subject_name}</dd></div>
                  <div><dt>Subject code</dt><dd>{selected.subject_code || '—'}</dd></div>
                  <div><dt>Department</dt><dd>{selected.department || '—'}</dd></div>
                  <div><dt>Status</dt><dd>{selected.status}</dd></div>
                </dl>
                <div className="schools-modal-actions">
                  <button className="schools-secondary-btn" onClick={closeModal} type="button">Close</button>
                  <button className="schools-primary-btn" onClick={() => openEdit(selected)} type="button">Edit subject</button>
                </div>
              </>
            )}

            {modal === 'delete' && selected && isSystemAdmin && (
              <>
                <p className="delete-confirm-copy">Are you sure you want to delete <strong>{selected.subject_name}</strong>? This action cannot be undone.</p>
                <div className="schools-modal-actions">
                  <button className="schools-secondary-btn" onClick={closeModal} type="button">Cancel</button>
                  <button className="schools-danger-btn" disabled={isSubmitting} onClick={() => void handleDelete()} type="button">{isSubmitting ? 'Deleting...' : 'Delete subject'}</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

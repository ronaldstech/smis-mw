import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Add, Calendar, CalendarTick, CloseCircle, Edit2, Eye, Refresh, SearchNormal1, Trash } from 'iconsax-reactjs'
import { useActivityAlert } from '../ui/activityAlertContext'
import type { AuthenticatedUser } from '../../services/authService'
import { listSchools, type SchoolRecord } from '../../services/schoolService'
import {
  createAcademicYear,
  deleteAcademicYear,
  listAcademicYears,
  updateAcademicYear,
  type AcademicYearInput,
  type AcademicYearRecord,
  type AcademicYearStatus,
} from '../../services/academicYearService'
import './SchoolsSection.css'
import './AcademicsSection.css'

type YearForm = Omit<AcademicYearInput, 'academic_year'>
type StatusFilter = 'All' | AcademicYearStatus
type ModalMode = 'create' | 'edit' | 'view' | 'delete' | null

const currentYear = new Date().getFullYear()
const dateFormatter = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })

const blankForm = (schoolId = 0): YearForm => ({
  school_id: schoolId,
  year_label: `${currentYear}/${currentYear + 1}`,
  term: 1,
  start_date: `${currentYear}-01-01`,
  end_date: `${currentYear}-12-31`,
  status: 'Planned',
})

function formatDate(value: string) {
  const date = new Date(`${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return dateFormatter.format(date).replace(',', '')
}

function statusClass(status: AcademicYearStatus) {
  return status === 'Active' ? 'is-active' : status === 'Completed' ? 'is-completed' : 'is-planned'
}

export function AcademicsSection({ user }: { user: AuthenticatedUser }) {
  const isSchoolAdmin = user.role.trim().toLowerCase() === 'school_admin'
  const [years, setYears] = useState<AcademicYearRecord[]>([])
  const [schools, setSchools] = useState<SchoolRecord[]>([])
  const [form, setForm] = useState<YearForm>(blankForm(user.school_id ?? 0))
  const [modal, setModal] = useState<ModalMode>(null)
  const [editing, setEditing] = useState<AcademicYearRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All')
  const { showActivityAlert } = useActivityAlert()

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [yearRows, schoolRows] = await Promise.all([listAcademicYears(), listSchools()])
      setYears(yearRows.map((year) => ({ ...year, term: (year.term === 2 || year.term === 3 ? year.term : 1) as 1 | 2 | 3 })))
      setSchools(schoolRows)
      setForm((previous) => ({ ...previous, school_id: isSchoolAdmin ? (user.school_id ?? 0) : previous.school_id || schoolRows[0]?.id || 0 }))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load academic years.')
    } finally {
      setLoading(false)
    }
  }, [isSchoolAdmin, user.school_id])

  useEffect(() => {
    void Promise.resolve().then(refresh)
  }, [refresh])

  const closeModal = () => {
    if (saving) return
    setModal(null)
    setEditing(null)
    setError(null)
    setForm(blankForm(isSchoolAdmin ? (user.school_id ?? 0) : schools[0]?.id ?? 0))
  }

  const openCreate = () => {
    setEditing(null)
    setForm(blankForm(isSchoolAdmin ? (user.school_id ?? 0) : schools[0]?.id ?? 0))
    setError(null)
    setModal('create')
  }

  const submitYear = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const yearValue = Number(form.year_label.slice(0, 4))
    if (!Number.isInteger(yearValue) || yearValue < 2000 || yearValue > 2100) {
      setError('Enter a year between 2000 and 2100.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const input: AcademicYearInput = { ...form, academic_year: yearValue }
      const saved = editing ? await updateAcademicYear(editing.id, input) : await createAcademicYear(input)
      setYears((previous) => editing
        ? previous.map((year) => year.id === saved.id ? saved : year).map((year) => year.school_id === saved.school_id && saved.status === 'Active' && year.id !== saved.id && year.status === 'Active' ? { ...year, status: 'Planned' } : year)
        : [saved, ...previous.map((year) => year.school_id === saved.school_id && saved.status === 'Active' && year.status === 'Active' ? { ...year, status: 'Planned' as const } : year)])
      showActivityAlert({
        title: editing ? 'Academic year updated' : 'Academic year added',
        message: `${saved.year_label} (Term ${saved.term ?? 1}) has been saved.`,
      })
      closeModal()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save academic year.')
    } finally {
      setSaving(false)
    }
  }

  const editYear = (year: AcademicYearRecord) => {
    setEditing(year)
    setForm({
      school_id: year.school_id,
      year_label: year.year_label,
      term: year.term ?? 1,
      start_date: year.start_date,
      end_date: year.end_date,
      status: year.status,
    })
    setError(null)
    setModal('edit')
  }

  const viewYear = (year: AcademicYearRecord) => {
    setEditing(year)
    setError(null)
    setModal('view')
  }

  const openDeleteYear = (year: AcademicYearRecord) => {
    setEditing(year)
    setError(null)
    setModal('delete')
  }

  const confirmDeleteYear = async () => {
    if (!editing) return
    setSaving(true)
    setError(null)
    try {
      await deleteAcademicYear(editing.id)
      const deletedLabel = editing.year_label
      setYears((previous) => previous.filter((item) => item.id !== editing.id))
      closeModal()
      showActivityAlert({
        title: 'Academic year deleted',
        message: `${deletedLabel} has been removed.`,
      })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to delete academic year.')
    } finally {
      setSaving(false)
    }
  }

  const normalizedSearch = search.trim().toLowerCase()
  const filteredYears = years.filter((year) => {
    const matchesStatus = statusFilter === 'All' || year.status === statusFilter
    const haystack = `${year.year_label} ${year.academic_year} term ${year.term ?? 1} ${year.school_name} ${year.start_date} ${year.end_date} ${year.status}`.toLowerCase()
    return matchesStatus && haystack.includes(normalizedSearch)
  })

  const columnCount = isSchoolAdmin ? 5 : 6

  return (
    <section className="academics-page" aria-label="Academic years">
      <div className="academics-heading">
        <div>
          <p className="dashboard-eyebrow">ACADEMICS</p>
          <h1>Academic Years</h1>
          <p>Plan school calendars and keep one active year per school.</p>
        </div>
        <div className="academics-heading-actions">
          <button className="schools-secondary-btn" disabled={loading} onClick={() => void refresh()} type="button">
            <Refresh size={16} color="currentColor" variant="Linear" />
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
          <button className="schools-primary-btn" onClick={openCreate} type="button">
            <Add size={17} color="currentColor" variant="Linear" />
            Add academic year
          </button>
        </div>
      </div>


      <section className="academics-panel" aria-label="Academic years list">
        {error && !modal && <div className="academics-banner is-error" role="alert">{error}</div>}

        <div className="academics-toolbar">
          <label className="schools-search academics-search">
            <SearchNormal1 size={16} color="currentColor" variant="Linear" />
            <input aria-label="Search academic years" onChange={(event) => setSearch(event.target.value)} placeholder="Search by year, school, date, or status..." type="search" value={search} />
          </label>
          <label className="academics-status-filter">
            <span>Status</span>
            <select aria-label="Filter by status" onChange={(event) => setStatusFilter(event.target.value as StatusFilter)} value={statusFilter}>
              <option value="All">All statuses</option>
              <option value="Planned">Planned</option>
              <option value="Active">Active</option>
              <option value="Completed">Completed</option>
            </select>
          </label>
        </div>

        <div className="schools-table-wrap">
          <table className="schools-table academics-table">
            <thead><tr><th>Academic year</th>{!isSchoolAdmin && <th className="academic-school-col">School</th>}<th className="academic-term-col">Term</th><th className="academic-dates-col">Dates</th><th className="academic-status-col">Status</th><th className="actions-col">Actions</th></tr></thead>
            <tbody>
              {loading ? (
                <tr><td className="schools-empty-cell" colSpan={columnCount}><div className="academics-loading"><span />Loading academic years...</div></td></tr>
              ) : filteredYears.length === 0 ? (
                <tr><td className="schools-empty-cell" colSpan={columnCount}>
                  <div className="academics-empty">
                    <span><CalendarTick size={20} color="currentColor" variant="Linear" /></span>
                    <strong>{years.length === 0 ? 'No academic years yet' : 'No matching academic years'}</strong>
                    <p>{years.length === 0 ? 'Add an academic year to start building your school calendar.' : 'Try another search term or status filter.'}</p>
                  </div>
                </td></tr>
              ) : filteredYears.map((year) => (
                <tr className={year.status === 'Active' ? 'is-current' : undefined} key={year.id}>
                  <td>
                    <div className="academics-year-cell">
                      <span className={`academics-year-icon ${statusClass(year.status)}`}><Calendar size={17} color="currentColor" variant="Linear" /></span>
                      <div className="academics-year-name">
                        <strong>{year.year_label}</strong>
                        {year.status === 'Active' && <span className="academics-current-badge">Current</span>}
                        <small>{year.status === 'Active' ? 'Active school calendar' : `Year ${year.academic_year}`}</small>
                      </div>
                    </div>
                  </td>
                  {!isSchoolAdmin && <td className="academic-school-col"><div className="academics-school-cell">{year.school_name}</div></td>}
                  <td className="academic-term-col"><span className="academics-term-pill">Term {year.term ?? 1}</span></td>
                  <td className="academic-dates-col"><div className="academics-date-range"><CalendarTick size={15} color="currentColor" variant="Linear" /><span>{formatDate(year.start_date)} <em>to</em> {formatDate(year.end_date)}</span></div></td>
                  <td className="academic-status-col"><span className={`status-pill ${statusClass(year.status)}`}><span />{year.status}</span></td>
                  <td className="actions-col"><div className="row-actions"><button aria-label={`View ${year.year_label}`} className="icon-action-btn is-view" onClick={() => viewYear(year)} title="View details" type="button"><Eye size={16} color="currentColor" variant="Linear" /></button><button aria-label={`Edit ${year.year_label}`} className="icon-action-btn is-edit" onClick={() => editYear(year)} title="Edit academic year" type="button"><Edit2 size={16} color="currentColor" variant="Linear" /></button><button aria-label={`Delete ${year.year_label}`} className="icon-action-btn is-danger" onClick={() => openDeleteYear(year)} title="Delete academic year" type="button"><Trash size={16} color="currentColor" variant="Linear" /></button></div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="academics-table-footer">
          <span>Showing <strong>{filteredYears.length}</strong> of {years.length} academic years</span>
          <span className="academics-footer-hint">Use Edit to update a year or status</span>
        </div>
      </section>

      {modal && (
        <div className="schools-modal-backdrop" onClick={closeModal} role="presentation">
          <div aria-labelledby="year-modal-title" aria-modal="true" className={`schools-modal${modal === 'delete' ? ' schools-modal-sm' : ''}`} onClick={(event) => event.stopPropagation()} role="dialog">
            <div className="schools-modal-header">
              <div>
                <p className="dashboard-eyebrow">ACADEMIC CALENDAR</p>
                <h2 id="year-modal-title">
                  {modal === 'delete'
                    ? 'Delete academic year'
                    : modal === 'view'
                      ? 'Academic year details'
                    : editing
                      ? 'Edit academic year'
                      : 'Add academic year'}
                </h2>
              </div>
              <button aria-label="Close dialog" className="modal-close-btn" onClick={closeModal} type="button"><CloseCircle size={20} color="currentColor" variant="Linear" /></button>
            </div>

            {error && <div className="schools-form-error" role="alert">{error}</div>}

            {modal === 'delete' && editing ? (
              <>
                <p className="delete-confirm-copy">
                  Are you sure you want to delete academic year <strong>{editing.year_label}</strong>? This action cannot be undone.
                </p>
                <div className="schools-modal-actions">
                  <button className="schools-secondary-btn" disabled={saving} onClick={closeModal} type="button">Cancel</button>
                  <button className="schools-danger-btn" disabled={saving} onClick={() => void confirmDeleteYear()} type="button">
                    {saving ? 'Deleting...' : 'Delete academic year'}
                  </button>
                </div>
              </>
            ) : modal === 'view' && editing ? (
              <>
                <dl className="school-detail-grid">
                  <div><dt>Academic year</dt><dd>{editing.year_label}</dd></div>
                  <div><dt>Term</dt><dd>Term {editing.term ?? 1}</dd></div>
                  {!isSchoolAdmin && <div className="detail-wide"><dt>School</dt><dd>{editing.school_name}</dd></div>}
                  <div><dt>Start date</dt><dd>{formatDate(editing.start_date)}</dd></div>
                  <div><dt>End date</dt><dd>{formatDate(editing.end_date)}</dd></div>
                  <div><dt>Status</dt><dd>{editing.status}</dd></div>
                </dl>
                <div className="schools-modal-actions">
                  <button className="schools-secondary-btn" onClick={closeModal} type="button">Close</button>
                  <button className="schools-primary-btn" onClick={() => editYear(editing)} type="button">Edit academic year</button>
                </div>
              </>
            ) : (
              <form className="schools-form" onSubmit={(event) => void submitYear(event)}>
              <div className="schools-form-grid">
                {!isSchoolAdmin && <label className="form-field"><span>School</span><select onChange={(event) => setForm({ ...form, school_id: Number(event.target.value) })} required value={form.school_id || ''}><option value="" disabled>Select a school</option>{schools.map((school) => <option key={school.id} value={school.id}>{school.name}</option>)}</select></label>}
                <label className={`form-field${isSchoolAdmin ? '' : ''}`}><span>Academic year label</span><input maxLength={24} onChange={(event) => setForm({ ...form, year_label: event.target.value })} placeholder="2026/2027" pattern="20[0-9]{2}([/-](20)?[0-9]{2})?" required value={form.year_label} /></label>
                <label className="form-field"><span>Term</span><select onChange={(event) => setForm({ ...form, term: Number(event.target.value) as 1 | 2 | 3 })} required value={form.term}><option value={1}>Term 1</option><option value={2}>Term 2</option><option value={3}>Term 3</option></select></label>
                <label className="form-field"><span>Start date</span><input onChange={(event) => setForm({ ...form, start_date: event.target.value })} required type="date" value={form.start_date} /></label>
                <label className="form-field"><span>End date</span><input onChange={(event) => setForm({ ...form, end_date: event.target.value })} required type="date" value={form.end_date} /></label>
                <label className={`form-field${isSchoolAdmin ? ' form-field-wide' : ''}`}><span>Status</span><select onChange={(event) => setForm({ ...form, status: event.target.value as AcademicYearStatus })} value={form.status}><option value="Planned">Planned</option><option value="Active">Active</option><option value="Completed">Completed</option></select></label>
              </div>
              <p className="academics-modal-note">Setting a year to Active will replace the active year for that school.</p>
              <div className="schools-modal-actions">
                <button className="schools-secondary-btn" onClick={closeModal} type="button">Cancel</button>
                <button className="schools-primary-btn" disabled={saving || (!isSchoolAdmin && schools.length === 0)} type="submit">
                  {saving ? 'Saving...' : editing ? 'Save changes' : 'Add academic year'}
                </button>
              </div>
            </form>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Add, Buildings2, CloseCircle, Edit2, Eye, SearchNormal1, Trash } from 'iconsax-reactjs'
import { useActivityAlert } from '../ui/activityAlertContext'
import {
  createSchool,
  deleteSchool,
  listSchools,
  updateSchool,
  type SchoolInput,
  type SchoolRecord,
  type SchoolStatus,
  type SchoolType,
} from '../../services/schoolService'
import './SchoolsSection.css'

type ModalMode = 'create' | 'edit' | 'view' | 'delete' | null

const PAGE_SIZE = 10

const EMPTY_FORM: SchoolInput = {
  code: '',
  name: '',
  type: 'Secondary',
  district: '',
  address: '',
  principal: '',
  email: '',
  phone: '',
  status: 'Active',
}

export function SchoolsSection({ canManageSchools = true, isSystemAdmin = true }: { canManageSchools?: boolean; isSystemAdmin?: boolean }) {
  const [schools, setSchools] = useState<SchoolRecord[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState<'All' | SchoolType>('All')
  const [statusFilter, setStatusFilter] = useState<'All' | SchoolStatus>('All')
  const [currentPage, setCurrentPage] = useState(1)
  const [modalMode, setModalMode] = useState<ModalMode>(null)
  const [selectedSchool, setSelectedSchool] = useState<SchoolRecord | null>(null)
  const [formValues, setFormValues] = useState<SchoolInput>(EMPTY_FORM)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const { showActivityAlert } = useActivityAlert()

  const fetchSchools = () => {
    setIsLoading(true)
    setLoadError(null)
    void listSchools()
      .then((records) => {
        setSchools(records)
      })
      .catch((error: unknown) => {
        setLoadError(error instanceof Error ? error.message : 'Unable to load schools.')
      })
      .finally(() => {
        setIsLoading(false)
      })
  }

  useEffect(() => {
    let cancelled = false
    listSchools()
      .then((records) => {
        if (!cancelled) setSchools(records)
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : 'Unable to load schools.')
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const filteredSchools = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return schools.filter((school) => {
      const matchesType = typeFilter === 'All' || school.type === typeFilter
      const matchesStatus = statusFilter === 'All' || school.status === statusFilter
      const matchesQuery =
        query === '' ||
        school.name.toLowerCase().includes(query) ||
        school.code.toLowerCase().includes(query) ||
        school.district.toLowerCase().includes(query) ||
        school.principal.toLowerCase().includes(query)
      return matchesType && matchesStatus && matchesQuery
    })
  }, [schools, searchQuery, typeFilter, statusFilter])

  const totalPages = Math.max(1, Math.ceil(filteredSchools.length / PAGE_SIZE))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedSchools = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE
    return filteredSchools.slice(start, start + PAGE_SIZE)
  }, [filteredSchools, safePage])

  const stats = useMemo(() => {
    const activeCount = schools.filter((school) => school.status === 'Active').length
    const inactiveCount = schools.length - activeCount
    const districtCount = new Set(
      schools.map((school) => school.district.trim().toLowerCase()).filter(Boolean),
    ).size
    return {
      total: schools.length,
      active: activeCount,
      inactive: inactiveCount,
      districts: districtCount,
    }
  }, [schools])
  const assignedSchool = schools[0]

  const openCreateModal = () => {
    setSelectedSchool(null)
    setFormValues(EMPTY_FORM)
    setActionError(null)
    setModalMode('create')
  }

  const openEditModal = (school: SchoolRecord) => {
    setSelectedSchool(school)
    setFormValues({
      code: school.code,
      name: school.name,
      type: school.type,
      district: school.district,
      address: school.address,
      principal: school.principal,
      email: school.email,
      phone: school.phone,
      status: school.status,
    })
    setActionError(null)
    setModalMode('edit')
  }

  const openViewModal = (school: SchoolRecord) => {
    setSelectedSchool(school)
    setActionError(null)
    setModalMode('view')
  }

  const openDeleteModal = (school: SchoolRecord) => {
    setSelectedSchool(school)
    setActionError(null)
    setModalMode('delete')
  }

  const closeModal = () => {
    if (isSubmitting) return
    setModalMode(null)
    setSelectedSchool(null)
    setActionError(null)
  }

  const handleSaveSchool = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setIsSubmitting(true)
    setActionError(null)

    try {
      if (modalMode === 'create') {
        const created = await createSchool(formValues)
        setSchools((previous) => [created, ...previous])
        setCurrentPage(1)
        showActivityAlert({
          title: 'School added',
          message: `${created.name} (${created.code}) has been registered.`,
        })
      } else if (modalMode === 'edit' && selectedSchool) {
        const updated = await updateSchool(selectedSchool.id, formValues)
        setSchools((previous) =>
          previous.map((item) => (item.id === updated.id ? updated : item)),
        )
        showActivityAlert({
          title: 'School updated',
          message: `${updated.name} has been updated.`,
        })
      }
      setModalMode(null)
      setSelectedSchool(null)
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to save school.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!selectedSchool) return
    setIsSubmitting(true)
    setActionError(null)

    try {
      await deleteSchool(selectedSchool.id)
      const deletedName = selectedSchool.name
      setSchools((previous) => previous.filter((item) => item.id !== selectedSchool.id))
      setModalMode(null)
      setSelectedSchool(null)
      showActivityAlert({
        title: 'School deleted',
        message: `${deletedName} has been removed.`,
      })
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to delete school.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const startItem = filteredSchools.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1
  const endItem = Math.min(safePage * PAGE_SIZE, filteredSchools.length)

  return (
    <section className="schools-page school-directory-page" aria-label="Schools management">
      <div className="schools-heading">
        <div>
          <p className="dashboard-eyebrow">{isSystemAdmin ? 'SCHOOL ADMINISTRATION' : 'YOUR SCHOOL'}</p>
          <h1>{isSystemAdmin ? 'Schools' : assignedSchool?.name || 'My School'}</h1>
          <p className="schools-subtitle">{isSystemAdmin ? 'Manage registered schools, campuses, and leadership contacts.' : 'View the school profile assigned to your account.'}</p>
        </div>
        {canManageSchools && <button className="schools-primary-btn" onClick={openCreateModal} type="button">
          <Add size={18} color="currentColor" variant="Linear" /> Add school
        </button>}
      </div>

      {isSystemAdmin ? <div className="schools-stats" aria-label="Schools summary">
        <article className="schools-stat-card">
          <span className="stat-label">TOTAL SCHOOLS</span>
          <strong className="stat-value">{stats.total}</strong>
          <small className="stat-meta">Registered institutions</small>
        </article>
        <article className="schools-stat-card">
          <span className="stat-label">ACTIVE</span>
          <strong className="stat-value">{stats.active}</strong>
          <small className="stat-meta">Currently operating</small>
        </article>
        <article className="schools-stat-card">
          <span className="stat-label">INACTIVE</span>
          <strong className="stat-value">{stats.inactive}</strong>
          <small className="stat-meta">Pending activation</small>
        </article>
        <article className="schools-stat-card">
          <span className="stat-label">DISTRICTS</span>
          <strong className="stat-value">{stats.districts}</strong>
          <small className="stat-meta">Covered regions</small>
        </article>
      </div> : <div className="schools-stats school-profile-stats" aria-label="Assigned school information">
        <article className="schools-stat-card"><span className="stat-label">SCHOOL CODE</span><strong className="stat-value">{assignedSchool?.code || '—'}</strong><small className="stat-meta">Institution identifier</small></article>
        <article className="schools-stat-card"><span className="stat-label">SCHOOL TYPE</span><strong className="stat-value">{assignedSchool?.type || '—'}</strong><small className="stat-meta">Education level</small></article>
        <article className="schools-stat-card"><span className="stat-label">DISTRICT</span><strong className="stat-value">{assignedSchool?.district || '—'}</strong><small className="stat-meta">School location</small></article>
        <article className="schools-stat-card"><span className="stat-label">STATUS</span><strong className="stat-value">{assignedSchool?.status || '—'}</strong><small className="stat-meta">Current registration</small></article>
      </div>}

      <div className="schools-panel">
        <div className="schools-toolbar">
          <label className="schools-search">
            <SearchNormal1 size={16} color="currentColor" variant="Linear" />
            <input
              aria-label="Search schools"
              onChange={(event) => {
                setSearchQuery(event.target.value)
                setCurrentPage(1)
              }}
              placeholder="Search by school name, code, or district..."
              type="search"
              value={searchQuery}
            />
          </label>
          <div className="schools-filters">
            <select
              aria-label="Filter by school type"
              onChange={(event) => {
                setTypeFilter(event.target.value as 'All' | SchoolType)
                setCurrentPage(1)
              }}
              value={typeFilter}
            >
              <option value="All">All types</option>
              <option value="Primary">Primary</option>
              <option value="Secondary">Secondary</option>
              <option value="Combined">Combined</option>
            </select>
            <select
              aria-label="Filter by school status"
              onChange={(event) => {
                setStatusFilter(event.target.value as 'All' | SchoolStatus)
                setCurrentPage(1)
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
            <button className="schools-secondary-btn" onClick={fetchSchools} type="button">
              Retry
            </button>
          </div>
        )}

        <div className="schools-table-wrap">
          <table className="schools-table">
            <thead>
              <tr>
                <th>School</th>
                <th>Type</th>
                <th>District</th>
                <th>Principal</th>
                <th>Contact</th>
                <th>Status</th>
                <th className="actions-col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td className="schools-empty-cell" colSpan={7}>Loading schools...</td>
                </tr>
              ) : paginatedSchools.length === 0 ? (
                <tr>
                  <td className="schools-empty-cell" colSpan={7}>
                    {schools.length === 0
                      ? isSystemAdmin ? 'No schools registered yet. Click "Add school" to create the first record.' : 'No school is assigned to your account. Contact a system administrator.'
                      : 'No schools match the current search or filters.'}
                  </td>
                </tr>
              ) : (
                paginatedSchools.map((school) => (
                  <tr key={school.id}>
                    <td>
                      <div className="school-name-cell">
                        <span className="school-row-icon" aria-hidden="true">
                          <Buildings2 size={17} color="currentColor" variant="Linear" />
                        </span>
                        <div>
                          <strong>{school.name}</strong>
                          <small>{school.code}</small>
                        </div>
                      </div>
                    </td>
                    <td><span className="type-pill">{school.type}</span></td>
                    <td>{school.district || '—'}</td>
                    <td>{school.principal || '—'}</td>
                    <td>
                      <div className="school-contact-cell">
                        <span>{school.email || '—'}</span>
                        <small>{school.phone || '—'}</small>
                      </div>
                    </td>
                    <td>
                      <span className={`status-pill ${school.status === 'Active' ? 'is-active' : 'is-inactive'}`}>
                        <span />
                        {school.status}
                      </span>
                    </td>
                    <td className="actions-col">
                      <div className="row-actions">
                        <button
                          aria-label={`View ${school.name}`}
                          className="icon-action-btn"
                          onClick={() => openViewModal(school)}
                          title="View details"
                          type="button"
                        >
                          <Eye size={16} color="currentColor" variant="Linear" />
                        </button>
                        <button
                          aria-label={`Edit ${school.name}`}
                          className="icon-action-btn"
                          onClick={() => openEditModal(school)}
                          title="Edit school"
                          type="button"
                        >
                          <Edit2 size={16} color="currentColor" variant="Linear" />
                        </button>
                        {canManageSchools && <button
                          aria-label={`Delete ${school.name}`}
                          className="icon-action-btn is-danger"
                          onClick={() => openDeleteModal(school)}
                          title="Delete school"
                          type="button"
                        >
                          <Trash size={16} color="currentColor" variant="Linear" />
                        </button>}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="schools-table-footer">
          <span>Showing {startItem}–{endItem} of {filteredSchools.length} schools</span>
          <div className="schools-pagination" aria-label="Pagination">
            <button
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              type="button"
            >
              Previous
            </button>
            <button className="is-current" type="button">{safePage}</button>
            <button
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
              type="button"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {(modalMode === 'create' || modalMode === 'edit') && (
        <div className="schools-modal-backdrop" role="presentation">
          <div
            aria-labelledby="school-form-title"
            aria-modal="true"
            className="schools-modal"
            role="dialog"
          >
            <div className="schools-modal-header">
              <div>
                <p className="dashboard-eyebrow">{modalMode === 'create' ? 'NEW RECORD' : 'UPDATE RECORD'}</p>
                <h2 id="school-form-title">{modalMode === 'create' ? 'Add school' : 'Edit school'}</h2>
              </div>
              <button
                aria-label="Close dialog"
                className="modal-close-btn"
                disabled={isSubmitting}
                onClick={closeModal}
                type="button"
              >
                <CloseCircle size={20} color="currentColor" variant="Linear" />
              </button>
            </div>

            <form className="schools-form" onSubmit={(event) => void handleSaveSchool(event)}>
              {actionError && <p className="schools-form-error" role="alert">{actionError}</p>}

              <div className="schools-form-grid">
                <label className="form-field form-field-wide">
                  <span>School name</span>
                  <input
                    maxLength={160}
                    onChange={(event) => setFormValues({ ...formValues, name: event.target.value })}
                    placeholder="e.g. Lilongwe Model Secondary School"
                    required
                    type="text"
                    value={formValues.name}
                  />
                </label>

                <label className="form-field">
                  <span>School code</span>
                  <input
                    maxLength={40}
                    onChange={(event) => setFormValues({ ...formValues, code: event.target.value })}
                    placeholder="e.g. SCH-004"
                    required
                    type="text"
                    value={formValues.code}
                  />
                </label>

                <label className="form-field">
                  <span>School type</span>
                  <select
                    onChange={(event) => setFormValues({ ...formValues, type: event.target.value as SchoolType })}
                    value={formValues.type}
                  >
                    <option value="Primary">Primary</option>
                    <option value="Secondary">Secondary</option>
                    <option value="Combined">Combined</option>
                  </select>
                </label>

                <label className="form-field">
                  <span>District</span>
                  <input
                    maxLength={100}
                    onChange={(event) => setFormValues({ ...formValues, district: event.target.value })}
                    placeholder="e.g. Lilongwe"
                    type="text"
                    value={formValues.district}
                  />
                </label>

                <label className="form-field">
                  <span>Status</span>
                  <select
                    onChange={(event) => setFormValues({ ...formValues, status: event.target.value as SchoolStatus })}
                    value={formValues.status}
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </label>

                <label className="form-field form-field-wide">
                  <span>Address</span>
                  <input
                    maxLength={255}
                    onChange={(event) => setFormValues({ ...formValues, address: event.target.value })}
                    placeholder="Street, area, or plot number"
                    type="text"
                    value={formValues.address}
                  />
                </label>

                <label className="form-field">
                  <span>Principal / Head teacher</span>
                  <input
                    maxLength={120}
                    onChange={(event) => setFormValues({ ...formValues, principal: event.target.value })}
                    placeholder="Full name"
                    type="text"
                    value={formValues.principal}
                  />
                </label>

                <label className="form-field">
                  <span>Phone</span>
                  <input
                    maxLength={40}
                    onChange={(event) => setFormValues({ ...formValues, phone: event.target.value })}
                    placeholder="+265 ..."
                    type="tel"
                    value={formValues.phone}
                  />
                </label>

                <label className="form-field form-field-wide">
                  <span>Email</span>
                  <input
                    maxLength={254}
                    onChange={(event) => setFormValues({ ...formValues, email: event.target.value })}
                    placeholder="admin@school.mw"
                    type="email"
                    value={formValues.email}
                  />
                </label>
              </div>

              <div className="schools-modal-actions">
                <button className="schools-secondary-btn" disabled={isSubmitting} onClick={closeModal} type="button">
                  Cancel
                </button>
                <button className="schools-primary-btn" disabled={isSubmitting} type="submit">
                  {isSubmitting
                    ? 'Saving...'
                    : modalMode === 'create'
                      ? 'Create school'
                      : 'Save changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modalMode === 'view' && selectedSchool && (
        <div className="schools-modal-backdrop" role="presentation">
          <div
            aria-labelledby="school-view-title"
            aria-modal="true"
            className="schools-modal"
            role="dialog"
          >
            <div className="schools-modal-header">
              <div>
                <p className="dashboard-eyebrow">SCHOOL DETAILS</p>
                <h2 id="school-view-title">{selectedSchool.name}</h2>
              </div>
              <button aria-label="Close dialog" className="modal-close-btn" onClick={closeModal} type="button">
                <CloseCircle size={20} color="currentColor" variant="Linear" />
              </button>
            </div>

            <dl className="school-detail-grid">
              <div><dt>Code</dt><dd>{selectedSchool.code}</dd></div>
              <div><dt>Type</dt><dd>{selectedSchool.type}</dd></div>
              <div><dt>District</dt><dd>{selectedSchool.district || '—'}</dd></div>
              <div><dt>Status</dt><dd>{selectedSchool.status}</dd></div>
              <div className="detail-wide"><dt>Address</dt><dd>{selectedSchool.address || '—'}</dd></div>
              <div><dt>Principal</dt><dd>{selectedSchool.principal || '—'}</dd></div>
              <div><dt>Phone</dt><dd>{selectedSchool.phone || '—'}</dd></div>
              <div className="detail-wide"><dt>Email</dt><dd>{selectedSchool.email || '—'}</dd></div>
            </dl>

            <div className="schools-modal-actions">
              <button className="schools-secondary-btn" onClick={closeModal} type="button">Close</button>
              {canManageSchools && <button className="schools-primary-btn" onClick={() => openEditModal(selectedSchool)} type="button">Edit school</button>}
            </div>
          </div>
        </div>
      )}

      {modalMode === 'delete' && selectedSchool && (
        <div className="schools-modal-backdrop" role="presentation">
          <div
            aria-labelledby="school-delete-title"
            aria-modal="true"
            className="schools-modal schools-modal-sm"
            role="dialog"
          >
            <div className="schools-modal-header">
              <div>
                <p className="dashboard-eyebrow">DELETE SCHOOL</p>
                <h2 id="school-delete-title">Remove {selectedSchool.name}?</h2>
              </div>
              <button
                aria-label="Close dialog"
                className="modal-close-btn"
                disabled={isSubmitting}
                onClick={closeModal}
                type="button"
              >
                <CloseCircle size={20} color="currentColor" variant="Linear" />
              </button>
            </div>

            {actionError && <p className="schools-form-error" role="alert">{actionError}</p>}

            <p className="delete-confirm-copy">
              This will permanently remove <strong>{selectedSchool.name}</strong> ({selectedSchool.code}).
            </p>

            <div className="schools-modal-actions">
              <button className="schools-secondary-btn" disabled={isSubmitting} onClick={closeModal} type="button">
                Cancel
              </button>
              <button
                className="schools-danger-btn"
                disabled={isSubmitting}
                onClick={() => void handleConfirmDelete()}
                type="button"
              >
                {isSubmitting ? 'Deleting...' : 'Delete school'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

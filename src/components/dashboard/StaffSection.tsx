import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Add, CloseCircle, Edit2, Eye, SearchNormal1, Teacher, Trash } from 'iconsax-reactjs'
import { useActivityAlert } from '../ui/activityAlertContext'
import { listSchools, type SchoolRecord } from '../../services/schoolService'
import {
  createStaff,
  deleteStaff,
  listStaff,
  updateStaff,
  type StaffInput,
  type StaffRecord,
  type StaffRole,
  type StaffStatus,
} from '../../services/staffService'
import './SchoolsSection.css'
import './StaffSection.css'

type ModalMode = 'create' | 'edit' | 'view' | 'delete' | null

const PAGE_SIZE = 10
const STAFF_DEPARTMENTS = ['Sciences', 'Languages', 'Humanities'] as const

const STAFF_ROLES: StaffRole[] = [
  'Teacher',
  'Head Teacher',
  'Deputy Head',
  'System Administrator',
  'School Administrator',
  'Support Staff',
]
const ADMIN_ROLES = ['Administrator', 'System Administrator', 'School Administrator']

const EMPTY_FORM: StaffInput = {
  staff_number: '',
  full_name: '',
  role: 'Teacher',
  department: '',
  school_id: null,
  email: '',
  phone: '',
  status: 'Active',
}

function getStatusPillClass(status: StaffStatus): string {
  if (status === 'Active') return 'is-active'
  if (status === 'On Leave') return 'is-leave'
  return 'is-inactive'
}

export function StaffSection({
  allowAdminRoles = true,
  lockedSchoolId = null,
}: {
  allowAdminRoles?: boolean
  lockedSchoolId?: number | null
}) {
  const isSchoolLocked = !allowAdminRoles
  const [staffMembers, setStaffMembers] = useState<StaffRecord[]>([])
  const [schools, setSchools] = useState<SchoolRecord[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState<'All' | StaffRole>('All')
  const [statusFilter, setStatusFilter] = useState<'All' | StaffStatus>('All')
  const [currentPage, setCurrentPage] = useState(1)
  const [modalMode, setModalMode] = useState<ModalMode>(null)
  const [selectedStaff, setSelectedStaff] = useState<StaffRecord | null>(null)
  const [formValues, setFormValues] = useState<StaffInput>(EMPTY_FORM)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const { showActivityAlert } = useActivityAlert()
  const availableRoles = allowAdminRoles
    ? STAFF_ROLES
    : STAFF_ROLES.filter((role) => role !== 'System Administrator' && role !== 'School Administrator')

  const fetchStaff = () => {
    setIsLoading(true)
    setLoadError(null)
    void Promise.all([listStaff(), listSchools().catch(() => [] as SchoolRecord[])])
      .then(([staffRows, schoolRows]) => {
        setStaffMembers(staffRows)
        setSchools(schoolRows)
      })
      .catch((error: unknown) => {
        setLoadError(error instanceof Error ? error.message : 'Unable to load staff.')
      })
      .finally(() => {
        setIsLoading(false)
      })
  }

  useEffect(() => {
    let cancelled = false
    Promise.all([listStaff(), listSchools().catch(() => [] as SchoolRecord[])])
      .then(([staffRows, schoolRows]) => {
        if (!cancelled) {
          setStaffMembers(staffRows)
          setSchools(schoolRows)
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : 'Unable to load staff.')
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const filteredStaff = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return staffMembers.filter((member) => {
      const matchesRole = roleFilter === 'All' || member.role === roleFilter
      const matchesStatus = statusFilter === 'All' || member.status === statusFilter
      const matchesQuery =
        query === '' ||
        member.full_name.toLowerCase().includes(query) ||
        member.staff_number.toLowerCase().includes(query) ||
        member.department.toLowerCase().includes(query) ||
        member.school_name.toLowerCase().includes(query)
      return matchesRole && matchesStatus && matchesQuery
    })
  }, [staffMembers, searchQuery, roleFilter, statusFilter])

  const exportStaff = () => {
    const headers = ['staff_number', 'full_name', 'role', 'department', 'school', 'email', 'phone', 'status']
    const rows = filteredStaff.map((member) => [
      member.staff_number,
      member.full_name,
      member.role,
      member.department,
      member.school_name,
      member.email,
      member.phone,
      member.status,
    ])
    const csvCell = (value: string | null | undefined) => {
      const safeValue = String(value ?? '').replace(/^[=+@-]/, "'$&")
      return `"${safeValue.replace(/"/g, '""')}"`
    }
    const csv = [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'staff-export.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  const totalPages = Math.max(1, Math.ceil(filteredStaff.length / PAGE_SIZE))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedStaff = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE
    return filteredStaff.slice(start, start + PAGE_SIZE)
  }, [filteredStaff, safePage])

  const stats = useMemo(() => {
    const activeCount = staffMembers.filter((member) => member.status === 'Active').length
    const onLeaveCount = staffMembers.filter((member) => member.status === 'On Leave').length
    const departmentCount = new Set(
      staffMembers.map((member) => member.department.trim().toLowerCase()).filter(Boolean),
    ).size
    return {
      total: staffMembers.length,
      active: activeCount,
      onLeave: onLeaveCount,
      departments: departmentCount,
    }
  }, [staffMembers])

  const openCreateModal = () => {
    const defaultSchoolId = isSchoolLocked ? (lockedSchoolId ?? schools[0]?.id ?? null) : null
    setSelectedStaff(null)
    setFormValues({ ...EMPTY_FORM, school_id: defaultSchoolId })
    setActionError(null)
    setModalMode('create')
  }

  const openEditModal = (member: StaffRecord) => {
    setSelectedStaff(member)
    setFormValues({
      staff_number: member.staff_number,
      full_name: member.full_name,
      role: member.role,
      department: member.department,
      school_id: member.school_id,
      email: member.email,
      phone: member.phone,
      status: member.status,
    })
    setActionError(null)
    setModalMode('edit')
  }

  const openViewModal = (member: StaffRecord) => {
    setSelectedStaff(member)
    setActionError(null)
    setModalMode('view')
  }

  const openDeleteModal = (member: StaffRecord) => {
    setSelectedStaff(member)
    setActionError(null)
    setModalMode('delete')
  }

  const closeModal = () => {
    if (isSubmitting) return
    setModalMode(null)
    setSelectedStaff(null)
    setActionError(null)
  }

  const handleSaveStaff = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const submittedForm = new FormData(event.currentTarget)
    const rawSchoolId = submittedForm.get('school_id')
    const effectiveSchoolId = isSchoolLocked
      ? (formValues.school_id ?? lockedSchoolId ?? schools[0]?.id ?? null)
      : rawSchoolId === null || rawSchoolId === ''
        ? null
        : Number(rawSchoolId)
    const submittedValues: StaffInput = {
      ...formValues,
      school_id: effectiveSchoolId,
    }
    setIsSubmitting(true)
    setActionError(null)

    try {
      if (modalMode === 'create') {
        const created = await createStaff(submittedValues)
        setStaffMembers((previous) => [created, ...previous])
        setCurrentPage(1)
        const notice = `Initial password: 1234. Sign in with ${created.staff_number}, phone, or email.`
        showActivityAlert({
          title: 'Staff member added',
          message: `${created.full_name} created. ${notice}`,
          durationMs: 7000,
        })
      } else if (modalMode === 'edit' && selectedStaff) {
        const updated = await updateStaff(selectedStaff.id, submittedValues)
        setStaffMembers((previous) =>
          previous.map((item) => (item.id === updated.id ? updated : item)),
        )
        showActivityAlert({
          title: 'Staff member updated',
          message: `${updated.full_name} has been updated.`,
        })
      }
      setModalMode(null)
      setSelectedStaff(null)
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to save staff member.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!selectedStaff) return
    setIsSubmitting(true)
    setActionError(null)

    try {
      await deleteStaff(selectedStaff.id)
      const deletedName = selectedStaff.full_name
      setStaffMembers((previous) => previous.filter((item) => item.id !== selectedStaff.id))
      setModalMode(null)
      setSelectedStaff(null)
      showActivityAlert({
        title: 'Staff member deleted',
        message: `${deletedName} has been removed.`,
      })
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to delete staff member.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const startItem = filteredStaff.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1
  const endItem = Math.min(safePage * PAGE_SIZE, filteredStaff.length)

  return (
    <section className="schools-page" aria-label="Staff management">
      <div className="schools-heading">
        <div>
          <p className="dashboard-eyebrow">SCHOOL ADMINISTRATION</p>
          <h1>Staff</h1>
          <p className="schools-subtitle">Manage teachers, school leadership, and support staff records.</p>
        </div>
        <button className="schools-primary-btn" onClick={openCreateModal} type="button">
          <Add size={18} color="currentColor" variant="Linear" />
          Add staff
        </button>
        <button className="schools-secondary-btn" disabled={filteredStaff.length === 0} onClick={exportStaff} type="button">
          Export staff CSV
        </button>
      </div>

      <div className="schools-stats" aria-label="Staff summary">
        <article className="schools-stat-card">
          <span className="stat-label">TOTAL STAFF</span>
          <strong className="stat-value">{stats.total}</strong>
          <small className="stat-meta">Registered personnel</small>
        </article>
        <article className="schools-stat-card">
          <span className="stat-label">ACTIVE</span>
          <strong className="stat-value">{stats.active}</strong>
          <small className="stat-meta">Currently on duty</small>
        </article>
        <article className="schools-stat-card">
          <span className="stat-label">ON LEAVE</span>
          <strong className="stat-value">{stats.onLeave}</strong>
          <small className="stat-meta">Temporary absence</small>
        </article>
        <article className="schools-stat-card">
          <span className="stat-label">DEPARTMENTS</span>
          <strong className="stat-value">{stats.departments}</strong>
          <small className="stat-meta">Academic &amp; admin units</small>
        </article>
      </div>

      <div className="schools-panel">
        <div className="schools-toolbar">
          <label className="schools-search">
            <SearchNormal1 size={16} color="currentColor" variant="Linear" />
            <input
              aria-label="Search staff"
              onChange={(event) => {
                setSearchQuery(event.target.value)
                setCurrentPage(1)
              }}
              placeholder="Search by name, staff #, department, or school..."
              type="search"
              value={searchQuery}
            />
          </label>
          <div className="schools-filters">
            <select
              aria-label="Filter by staff role"
              onChange={(event) => {
                setRoleFilter(event.target.value as 'All' | StaffRole)
                setCurrentPage(1)
              }}
              value={roleFilter}
            >
              <option value="All">All roles</option>
              {availableRoles.map((role) => (
                <option key={role} value={role}>{role}</option>
              ))}
            </select>
            <select
              aria-label="Filter by staff status"
              onChange={(event) => {
                setStatusFilter(event.target.value as 'All' | StaffStatus)
                setCurrentPage(1)
              }}
              value={statusFilter}
            >
              <option value="All">All statuses</option>
              <option value="Active">Active</option>
              <option value="On Leave">On Leave</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
        </div>

        {loadError && (
          <div className="schools-banner is-error" role="alert">
            <span>{loadError}</span>
            <button className="schools-secondary-btn" onClick={fetchStaff} type="button">
              Retry
            </button>
          </div>
        )}

        <div className="schools-table-wrap">
          <table className="schools-table">
            <thead>
              <tr>
                <th>Staff member</th>
                <th>Role</th>
                <th>Department</th>
                <th>School</th>
                <th>Contact</th>
                <th>Status</th>
                <th className="actions-col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td className="schools-empty-cell" colSpan={7}>Loading staff...</td>
                </tr>
              ) : paginatedStaff.length === 0 ? (
                <tr>
                  <td className="schools-empty-cell" colSpan={7}>
                    {staffMembers.length === 0
                      ? 'No staff members registered yet. Click "Add staff" to create the first record.'
                      : 'No staff members match the current search or filters.'}
                  </td>
                </tr>
              ) : (
                paginatedStaff.map((member) => (
                  <tr key={member.id}>
                    <td>
                      <div className="school-name-cell">
                        <span className="school-row-icon" aria-hidden="true">
                          <Teacher size={17} color="currentColor" variant="Linear" />
                        </span>
                        <div>
                          <strong>{member.full_name}</strong>
                          <small>{member.staff_number}</small>
                        </div>
                      </div>
                    </td>
                    <td><span className="type-pill">{member.role}</span></td>
                    <td>{member.department || '—'}</td>
                    <td>{member.school_name || '—'}</td>
                    <td>
                      <div className="school-contact-cell">
                        <span>{member.email || '—'}</span>
                        <small>{member.phone || '—'}</small>
                      </div>
                    </td>
                    <td>
                      <span className={`status-pill ${getStatusPillClass(member.status)}`}>
                        <span />
                        {member.status}
                      </span>
                    </td>
                    <td className="actions-col">
                      <div className="row-actions">
                        <button
                          aria-label={`View ${member.full_name}`}
                          className="icon-action-btn"
                          onClick={() => openViewModal(member)}
                          title="View details"
                          type="button"
                        >
                          <Eye size={16} color="currentColor" variant="Linear" />
                        </button>
                        {(allowAdminRoles || !ADMIN_ROLES.includes(member.role)) && <button
                          aria-label={`Edit ${member.full_name}`}
                          className="icon-action-btn"
                          onClick={() => openEditModal(member)}
                          title="Edit staff member"
                          type="button"
                        >
                          <Edit2 size={16} color="currentColor" variant="Linear" />
                        </button>}
                        {(allowAdminRoles || !ADMIN_ROLES.includes(member.role)) && <button
                          aria-label={`Delete ${member.full_name}`}
                          className="icon-action-btn is-danger"
                          onClick={() => openDeleteModal(member)}
                          title="Delete staff member"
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
          <span>Showing {startItem}–{endItem} of {filteredStaff.length} staff members</span>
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
            aria-labelledby="staff-form-title"
            aria-modal="true"
            className="schools-modal"
            role="dialog"
          >
            <div className="schools-modal-header">
              <div>
                <p className="dashboard-eyebrow">{modalMode === 'create' ? 'NEW RECORD' : 'UPDATE RECORD'}</p>
                <h2 id="staff-form-title">{modalMode === 'create' ? 'Add staff member' : 'Edit staff member'}</h2>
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

            <form className="schools-form" onSubmit={(event) => void handleSaveStaff(event)}>
              {actionError && <p className="schools-form-error" role="alert">{actionError}</p>}

              <div className="schools-form-grid">
                <label className="form-field form-field-wide">
                  <span>Full name</span>
                  <input
                    maxLength={120}
                    onChange={(event) => setFormValues({ ...formValues, full_name: event.target.value })}
                    placeholder="e.g. Chimtika I"
                    required
                    type="text"
                    value={formValues.full_name}
                  />
                </label>

                <label className="form-field">
                  <span>Role</span>
                  <select
                    onChange={(event) => {
                      const role = event.target.value as StaffRole
                      setFormValues({
                        ...formValues,
                        role,
                        ...(role === 'System Administrator' ? { department: '', school_id: null } : {}),
                      })
                    }}
                    value={formValues.role}
                  >
                    {availableRoles.map((role) => (
                      <option key={role} value={role}>{role}</option>
                    ))}
                  </select>
                </label>

                <label className="form-field">
                  <span>Department</span>
                  <select
                    disabled={formValues.role === 'System Administrator'}
                    required={formValues.role !== 'System Administrator'}
                    onChange={(event) => setFormValues({ ...formValues, department: event.target.value })}
                    value={formValues.role === 'System Administrator' ? '' : formValues.department}
                  >
                    <option value="" disabled={formValues.role !== 'System Administrator'}>
                      {formValues.role === 'System Administrator' ? 'No department' : 'Select a department'}
                    </option>
                    {STAFF_DEPARTMENTS.map((department) => (
                      <option key={department} value={department}>{department}</option>
                    ))}
                  </select>
                </label>

                <label className="form-field">
                  <span>Status</span>
                  <select
                    onChange={(event) => setFormValues({ ...formValues, status: event.target.value as StaffStatus })}
                    value={formValues.status}
                  >
                    <option value="Active">Active</option>
                    <option value="On Leave">On Leave</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </label>

                <label className="form-field form-field-wide">
                  <span>Assigned school</span>
                  <select
                    name="school_id"
                    disabled={isSchoolLocked || formValues.role === 'System Administrator'}
                    required={formValues.role !== 'System Administrator'}
                    onChange={(event) => {
                      const raw = event.target.value
                      setFormValues({ ...formValues, school_id: raw === '' ? null : Number(raw) })
                    }}
                    value={
                      formValues.role === 'System Administrator'
                        ? ''
                        : (formValues.school_id ?? (isSchoolLocked ? (lockedSchoolId ?? schools[0]?.id ?? '') : ''))
                    }
                  >
                    <option value="" disabled={formValues.role !== 'System Administrator'}>
                      {formValues.role === 'System Administrator' ? 'No school assignment' : 'Select a school'}
                    </option>
                    {formValues.role !== 'System Administrator' && schools.map((school) => (
                      <option key={school.id} value={school.id}>
                        {school.name} ({school.code})
                      </option>
                    ))}
                  </select>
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

                <label className="form-field">
                  <span>Email</span>
                  <input
                    maxLength={254}
                    onChange={(event) => setFormValues({ ...formValues, email: event.target.value })}
                    placeholder="staff@school.mw"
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
                      ? 'Create staff'
                      : 'Save changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modalMode === 'view' && selectedStaff && (
        <div className="schools-modal-backdrop" role="presentation">
          <div
            aria-labelledby="staff-view-title"
            aria-modal="true"
            className="schools-modal"
            role="dialog"
          >
            <div className="schools-modal-header">
              <div>
                <p className="dashboard-eyebrow">STAFF DETAILS</p>
                <h2 id="staff-view-title">{selectedStaff.full_name}</h2>
              </div>
              <button aria-label="Close dialog" className="modal-close-btn" onClick={closeModal} type="button">
                <CloseCircle size={20} color="currentColor" variant="Linear" />
              </button>
            </div>

            <dl className="school-detail-grid">
              <div><dt>Staff number</dt><dd>{selectedStaff.staff_number}</dd></div>
              <div><dt>Role</dt><dd>{selectedStaff.role}</dd></div>
              <div><dt>Department</dt><dd>{selectedStaff.department || '—'}</dd></div>
              <div><dt>Status</dt><dd>{selectedStaff.status}</dd></div>
              <div className="detail-wide"><dt>Assigned school</dt><dd>{selectedStaff.school_name || 'Unassigned'}</dd></div>
              <div><dt>Phone</dt><dd>{selectedStaff.phone || '—'}</dd></div>
              <div><dt>Email</dt><dd>{selectedStaff.email || '—'}</dd></div>
            </dl>

            <div className="schools-modal-actions">
              <button className="schools-secondary-btn" onClick={closeModal} type="button">Close</button>
              {(allowAdminRoles || !ADMIN_ROLES.includes(selectedStaff.role)) && <button className="schools-primary-btn" onClick={() => openEditModal(selectedStaff)} type="button">
                Edit staff
              </button>}
            </div>
          </div>
        </div>
      )}

      {modalMode === 'delete' && selectedStaff && (
        <div className="schools-modal-backdrop" role="presentation">
          <div
            aria-labelledby="staff-delete-title"
            aria-modal="true"
            className="schools-modal schools-modal-sm"
            role="dialog"
          >
            <div className="schools-modal-header">
              <div>
                <p className="dashboard-eyebrow">DELETE STAFF</p>
                <h2 id="staff-delete-title">Remove {selectedStaff.full_name}?</h2>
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
              This will permanently remove <strong>{selectedStaff.full_name}</strong> ({selectedStaff.staff_number}).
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
                {isSubmitting ? 'Deleting...' : 'Delete staff'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

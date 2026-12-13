import { useState } from 'react'
import { Add, Buildings2, CloseCircle, Edit2, Eye, SearchNormal1, Trash } from 'iconsax-reactjs'
import './SchoolsSection.css'

type SchoolType = 'Primary' | 'Secondary' | 'Combined'
type SchoolStatus = 'Active' | 'Inactive'

interface SchoolRecord {
  id: string
  code: string
  name: string
  type: SchoolType
  district: string
  address: string
  principal: string
  email: string
  phone: string
  status: SchoolStatus
}

type ModalMode = 'create' | 'edit' | 'view' | 'delete' | null

const SAMPLE_SCHOOLS: SchoolRecord[] = [
  {
    id: '1',
    code: 'SCH-001',
    name: 'Lilongwe Model Secondary School',
    type: 'Secondary',
    district: 'Lilongwe',
    address: 'Area 3, Kamuzu Procession Rd',
    principal: 'Grace Banda',
    email: 'info@lilongwemodel.mw',
    phone: '+265 999 104 220',
    status: 'Active',
  },
  {
    id: '2',
    code: 'SCH-002',
    name: 'Blantyre Central Primary School',
    type: 'Primary',
    district: 'Blantyre',
    address: 'Victoria Avenue, Plot 18',
    principal: 'Chisomo Phiri',
    email: 'office@blantyrecentral.mw',
    phone: '+265 888 412 095',
    status: 'Active',
  },
  {
    id: '3',
    code: 'SCH-003',
    name: 'Mzuzu Highland Academy',
    type: 'Combined',
    district: 'Mzimba',
    address: 'Katoto Township, Block 7',
    principal: 'Dalitso Mwale',
    email: 'admin@mzuzuhighland.mw',
    phone: '+265 991 778 310',
    status: 'Inactive',
  },
]

const EMPTY_FORM: Omit<SchoolRecord, 'id'> = {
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

export function SchoolsSection() {
  const [searchQuery, setSearchQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState<'All' | SchoolType>('All')
  const [statusFilter, setStatusFilter] = useState<'All' | SchoolStatus>('All')
  const [modalMode, setModalMode] = useState<ModalMode>(null)
  const [selectedSchool, setSelectedSchool] = useState<SchoolRecord | null>(null)
  const [formValues, setFormValues] = useState<Omit<SchoolRecord, 'id'>>(EMPTY_FORM)

  const openCreateModal = () => {
    setSelectedSchool(null)
    setFormValues(EMPTY_FORM)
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
    setModalMode('edit')
  }

  const openViewModal = (school: SchoolRecord) => {
    setSelectedSchool(school)
    setModalMode('view')
  }

  const openDeleteModal = (school: SchoolRecord) => {
    setSelectedSchool(school)
    setModalMode('delete')
  }

  const closeModal = () => {
    setModalMode(null)
    setSelectedSchool(null)
  }

  return (
    <section className="schools-page" aria-label="Schools management">
      <div className="schools-heading">
        <div>
          <p className="dashboard-eyebrow">SCHOOL ADMINISTRATION</p>
          <h1>Schools</h1>
          <p className="schools-subtitle">Manage registered schools, campuses, and leadership contacts.</p>
        </div>
        <button className="schools-primary-btn" onClick={openCreateModal} type="button">
          <Add size={18} color="currentColor" variant="Linear" />
          Add school
        </button>
      </div>

      <div className="schools-stats" aria-label="Schools summary">
        <article className="schools-stat-card">
          <span className="stat-label">TOTAL SCHOOLS</span>
          <strong className="stat-value">3</strong>
          <small className="stat-meta">Sample UI records</small>
        </article>
        <article className="schools-stat-card">
          <span className="stat-label">ACTIVE</span>
          <strong className="stat-value">2</strong>
          <small className="stat-meta">Currently operating</small>
        </article>
        <article className="schools-stat-card">
          <span className="stat-label">INACTIVE</span>
          <strong className="stat-value">1</strong>
          <small className="stat-meta">Pending activation</small>
        </article>
        <article className="schools-stat-card">
          <span className="stat-label">DISTRICTS</span>
          <strong className="stat-value">3</strong>
          <small className="stat-meta">Covered regions</small>
        </article>
      </div>

      <div className="schools-panel">
        <div className="schools-toolbar">
          <label className="schools-search">
            <SearchNormal1 size={16} color="currentColor" variant="Linear" />
            <input
              aria-label="Search schools"
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search by school name, code, or district..."
              type="search"
              value={searchQuery}
            />
          </label>
          <div className="schools-filters">
            <select
              aria-label="Filter by school type"
              onChange={(event) => setTypeFilter(event.target.value as 'All' | SchoolType)}
              value={typeFilter}
            >
              <option value="All">All types</option>
              <option value="Primary">Primary</option>
              <option value="Secondary">Secondary</option>
              <option value="Combined">Combined</option>
            </select>
            <select
              aria-label="Filter by school status"
              onChange={(event) => setStatusFilter(event.target.value as 'All' | SchoolStatus)}
              value={statusFilter}
            >
              <option value="All">All statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
        </div>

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
              {SAMPLE_SCHOOLS.map((school) => (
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
                  <td>{school.district}</td>
                  <td>{school.principal}</td>
                  <td>
                    <div className="school-contact-cell">
                      <span>{school.email}</span>
                      <small>{school.phone}</small>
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
                      <button
                        aria-label={`Delete ${school.name}`}
                        className="icon-action-btn is-danger"
                        onClick={() => openDeleteModal(school)}
                        title="Delete school"
                        type="button"
                      >
                        <Trash size={16} color="currentColor" variant="Linear" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="schools-table-footer">
          <span>Showing 1–{SAMPLE_SCHOOLS.length} of {SAMPLE_SCHOOLS.length} schools</span>
          <div className="schools-pagination" aria-label="Pagination">
            <button disabled type="button">Previous</button>
            <button className="is-current" type="button">1</button>
            <button disabled type="button">Next</button>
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
              <button aria-label="Close dialog" className="modal-close-btn" onClick={closeModal} type="button">
                <CloseCircle size={20} color="currentColor" variant="Linear" />
              </button>
            </div>

            <form
              className="schools-form"
              onSubmit={(event) => {
                event.preventDefault()
                closeModal()
              }}
            >
              <div className="schools-form-grid">
                <label className="form-field form-field-wide">
                  <span>School name</span>
                  <input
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
                    onChange={(event) => setFormValues({ ...formValues, address: event.target.value })}
                    placeholder="Street, area, or plot number"
                    type="text"
                    value={formValues.address}
                  />
                </label>

                <label className="form-field">
                  <span>Principal / Head teacher</span>
                  <input
                    onChange={(event) => setFormValues({ ...formValues, principal: event.target.value })}
                    placeholder="Full name"
                    type="text"
                    value={formValues.principal}
                  />
                </label>

                <label className="form-field">
                  <span>Phone</span>
                  <input
                    onChange={(event) => setFormValues({ ...formValues, phone: event.target.value })}
                    placeholder="+265 ..."
                    type="tel"
                    value={formValues.phone}
                  />
                </label>

                <label className="form-field form-field-wide">
                  <span>Email</span>
                  <input
                    onChange={(event) => setFormValues({ ...formValues, email: event.target.value })}
                    placeholder="admin@school.mw"
                    type="email"
                    value={formValues.email}
                  />
                </label>
              </div>

              <div className="schools-modal-actions">
                <button className="schools-secondary-btn" onClick={closeModal} type="button">Cancel</button>
                <button className="schools-primary-btn" type="submit">
                  {modalMode === 'create' ? 'Create school' : 'Save changes'}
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
              <div><dt>District</dt><dd>{selectedSchool.district}</dd></div>
              <div><dt>Status</dt><dd>{selectedSchool.status}</dd></div>
              <div className="detail-wide"><dt>Address</dt><dd>{selectedSchool.address}</dd></div>
              <div><dt>Principal</dt><dd>{selectedSchool.principal}</dd></div>
              <div><dt>Phone</dt><dd>{selectedSchool.phone}</dd></div>
              <div className="detail-wide"><dt>Email</dt><dd>{selectedSchool.email}</dd></div>
            </dl>

            <div className="schools-modal-actions">
              <button className="schools-secondary-btn" onClick={closeModal} type="button">Close</button>
              <button className="schools-primary-btn" onClick={() => openEditModal(selectedSchool)} type="button">
                Edit school
              </button>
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
              <button aria-label="Close dialog" className="modal-close-btn" onClick={closeModal} type="button">
                <CloseCircle size={20} color="currentColor" variant="Linear" />
              </button>
            </div>

            <p className="delete-confirm-copy">
              This will permanently remove <strong>{selectedSchool.name}</strong> ({selectedSchool.code}) and its associated school profile once backend operations are connected.
            </p>

            <div className="schools-modal-actions">
              <button className="schools-secondary-btn" onClick={closeModal} type="button">Cancel</button>
              <button className="schools-danger-btn" onClick={closeModal} type="button">Delete school</button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

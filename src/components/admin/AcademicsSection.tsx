import { useEffect, useState, type FormEvent } from 'react'
import { Add, Calendar, Edit2, Trash } from 'iconsax-reactjs'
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
const currentYear = new Date().getFullYear()
const blankForm = (schoolId = 0): YearForm => ({
  school_id: schoolId,
  year_label: `${currentYear}/${currentYear + 1}`,
  start_date: `${currentYear}-01-01`,
  end_date: `${currentYear}-12-31`,
  status: 'Planned',
})

export function AcademicsSection({ user }: { user: AuthenticatedUser }) {
  const isSchoolAdmin = user.role.trim().toLowerCase() === 'school_admin'
  const [years, setYears] = useState<AcademicYearRecord[]>([])
  const [schools, setSchools] = useState<SchoolRecord[]>([])
  const [form, setForm] = useState<YearForm>(blankForm(user.school_id ?? 0))
  const [editing, setEditing] = useState<AcademicYearRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const refresh = async () => {
    setLoading(true)
    setError(null)
    try {
      const [yearRows, schoolRows] = await Promise.all([listAcademicYears(), listSchools()])
      setYears(yearRows)
      setSchools(schoolRows)
      setForm((previous) => ({ ...previous, school_id: isSchoolAdmin ? (user.school_id ?? 0) : previous.school_id || schoolRows[0]?.id || 0 }))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load settings.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void refresh() }, [])

  const resetForm = () => {
    setEditing(null)
    setForm(blankForm(isSchoolAdmin ? (user.school_id ?? 0) : schools[0]?.id ?? 0))
    setError(null)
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
    setNotice(null)
    try {
      const input: AcademicYearInput = { ...form, academic_year: yearValue }
      const saved = editing ? await updateAcademicYear(editing.id, input) : await createAcademicYear(input)
      setYears((previous) => editing
        ? previous.map((year) => year.id === saved.id ? saved : year).map((year) => year.school_id === saved.school_id && saved.status === 'Active' && year.id !== saved.id && year.status === 'Active' ? { ...year, status: 'Planned' } : year)
        : [saved, ...previous.map((year) => year.school_id === saved.school_id && saved.status === 'Active' && year.status === 'Active' ? { ...year, status: 'Planned' as const } : year)])
      setNotice(editing ? 'Academic year updated.' : 'Academic year created.')
      resetForm()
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
      start_date: year.start_date,
      end_date: year.end_date,
      status: year.status,
    })
    setError(null)
    setNotice(null)
  }

  const removeYear = async (year: AcademicYearRecord) => {
    if (!window.confirm(`Delete academic year ${year.year_label}?`)) return
    setError(null)
    setNotice(null)
    try {
      await deleteAcademicYear(year.id)
      setYears((previous) => previous.filter((item) => item.id !== year.id))
      if (editing?.id === year.id) resetForm()
      setNotice('Academic year deleted.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to delete academic year.')
    }
  }

  const activeYears = years.filter((year) => year.status === 'Active').length

  return (
    <section className="settings-page" aria-label="Academics">
      <div className="schools-heading">
        <div><p className="dashboard-eyebrow">SCHOOL ADMINISTRATION</p><h1>Academics</h1><p className="schools-subtitle">Configure academic calendars and the active school year.</p></div>
      </div>

      <div className="schools-stats" aria-label="Academic year summary">
        <article className="schools-stat-card"><span className="stat-label">ACADEMIC YEARS</span><strong className="stat-value">{years.length}</strong><small className="stat-meta">Configured calendars</small></article>
        <article className="schools-stat-card"><span className="stat-label">{isSchoolAdmin ? 'ACTIVE YEAR' : 'ACTIVE YEARS'}</span><strong className="settings-active-value">{isSchoolAdmin ? (years.find((year) => year.status === 'Active')?.year_label ?? 'Not set') : activeYears}</strong><small className="stat-meta">One active year per school</small></article>
      </div>

      <section className="schools-panel settings-panel">
        <div className="settings-section-heading"><div><span className="settings-icon"><Calendar size={19} color="currentColor" variant="Linear" /></span><div><h2>Academic years</h2><p>Set school year dates and choose which year is currently active.</p></div></div><span className="settings-count">{activeYears} active</span></div>
        {error && <div className="schools-banner is-error" role="alert">{error}</div>}
        {notice && <div className="settings-notice" role="status">{notice}</div>}

        <form className="settings-year-form" onSubmit={(event) => void submitYear(event)}>
          <div className="settings-form-title"><div><h3>{editing ? `Edit ${editing.year_label}` : 'Add an academic year'}</h3><p>Use a label such as 2026/2027 and include the school dates.</p></div>{editing && <button className="schools-secondary-btn" onClick={resetForm} type="button">Cancel edit</button>}</div>
          <div className="schools-form-grid">
            {!isSchoolAdmin && <label className="form-field"><span>School</span><select onChange={(event) => setForm({ ...form, school_id: Number(event.target.value) })} required value={form.school_id || ''}><option value="" disabled>Select a school</option>{schools.map((school) => <option key={school.id} value={school.id}>{school.name}</option>)}</select></label>}
            <label className="form-field"><span>Academic year label</span><input maxLength={24} onChange={(event) => setForm({ ...form, year_label: event.target.value })} placeholder="2026/2027" pattern="20[0-9]{2}([/-](20)?[0-9]{2})?" required value={form.year_label} /></label>
            <label className="form-field"><span>Start date</span><input onChange={(event) => setForm({ ...form, start_date: event.target.value })} required type="date" value={form.start_date} /></label>
            <label className="form-field"><span>End date</span><input onChange={(event) => setForm({ ...form, end_date: event.target.value })} required type="date" value={form.end_date} /></label>
            <label className="form-field"><span>Status</span><select onChange={(event) => setForm({ ...form, status: event.target.value as AcademicYearStatus })} value={form.status}><option value="Planned">Planned</option><option value="Active">Active</option><option value="Completed">Completed</option></select></label>
          </div>
          <div className="settings-form-actions"><button className="schools-primary-btn" disabled={saving || (!isSchoolAdmin && schools.length === 0)} type="submit"><Add size={17} color="currentColor" variant="Linear" />{saving ? 'Saving...' : editing ? 'Save changes' : 'Add academic year'}</button></div>
        </form>

        <div className="schools-table-wrap settings-years-table"><table className="schools-table">
          <thead><tr><th>Academic year</th>{!isSchoolAdmin && <th>School</th>}<th>Dates</th><th>Status</th><th className="actions-col">Actions</th></tr></thead>
          <tbody>
            {loading ? <tr><td className="schools-empty-cell" colSpan={isSchoolAdmin ? 4 : 5}>Loading academic years...</td></tr> : years.length === 0 ? <tr><td className="schools-empty-cell" colSpan={isSchoolAdmin ? 4 : 5}>No academic years configured. Add one above to enable it for classes.</td></tr> : years.map((year) => <tr key={year.id}>
              <td><div className="settings-year-label"><strong>{year.year_label}</strong><small>{year.academic_year}</small></div></td>
              {!isSchoolAdmin && <td>{year.school_name}</td>}
              <td>{year.start_date} – {year.end_date}</td>
              <td><span className={`status-pill ${year.status === 'Active' ? 'is-active' : year.status === 'Completed' ? 'is-inactive' : ''}`}><span />{year.status}</span></td>
              <td className="actions-col"><div className="row-actions"><button aria-label={`Edit ${year.year_label}`} className="icon-action-btn" onClick={() => editYear(year)} type="button"><Edit2 size={16} color="currentColor" variant="Linear" /></button><button aria-label={`Delete ${year.year_label}`} className="icon-action-btn is-danger" onClick={() => void removeYear(year)} type="button"><Trash size={16} color="currentColor" variant="Linear" /></button></div></td>
            </tr>)}
          </tbody>
        </table></div>
      </section>
    </section>
  )
}

import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Add, Award, CloseCircle, Edit2, Eye, SearchNormal1, Trash } from 'iconsax-reactjs'
import { useActivityAlert } from '../ui/activityAlertContext'
import { listSchools, type SchoolRecord } from '../../services/schoolService'
import {
  createGradingKey,
  deleteGradingKey,
  listGradingKeys,
  updateGradingKey,
  type GradingKeyInput,
  type GradingKeyRecord,
  type GradingLevel,
} from '../../services/gradingKeyService'
import './SchoolsSection.css'

type ModalMode = 'create' | 'edit' | 'view' | 'delete' | null
const PAGE_SIZE = 10

const SENIOR_GRADES = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const
const JUNIOR_GRADES = ['A', 'B', 'C', 'D', 'F'] as const

function gradesForLevel(level: GradingLevel): string[] {
  return level === 'senior' ? [...SENIOR_GRADES] : [...JUNIOR_GRADES]
}

function inferLevel(grade: string): GradingLevel {
  return JUNIOR_GRADES.includes(grade.toUpperCase() as (typeof JUNIOR_GRADES)[number]) ? 'junior' : 'senior'
}

const EMPTY_FORM: GradingKeyInput = {
  school_id: 0,
  level: 'senior',
  grade: '1',
  min_score: 0,
  max_score: 0,
  remark: '',
}

export function GradingKeySection({
  isSchoolLocked = false,
  lockedSchoolId = null,
}: {
  isSchoolLocked?: boolean
  lockedSchoolId?: number | null
}) {
  const [keys, setKeys] = useState<GradingKeyRecord[]>([])
  const [schools, setSchools] = useState<SchoolRecord[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [levelFilter, setLevelFilter] = useState<'All' | GradingLevel>('All')
  const [page, setPage] = useState(1)
  const [modal, setModal] = useState<ModalMode>(null)
  const [selected, setSelected] = useState<GradingKeyRecord | null>(null)
  const [form, setForm] = useState<GradingKeyInput>(EMPTY_FORM)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const { showActivityAlert } = useActivityAlert()

  const fetchGradingKeys = () => {
    setIsLoading(true)
    setLoadError(null)
    void Promise.all([listGradingKeys(), listSchools()])
      .then(([rows, schoolRows]) => {
        setKeys(rows.map((row) => ({ ...row, level: row.level ?? inferLevel(row.grade) })))
        setSchools(schoolRows)
      })
      .catch((error: unknown) => {
        setLoadError(error instanceof Error ? error.message : 'Unable to load grading keys.')
      })
      .finally(() => { setIsLoading(false) })
  }

  useEffect(() => {
    let cancelled = false
    Promise.all([listGradingKeys(), listSchools()])
      .then(([rows, schoolRows]) => {
        if (cancelled) return
        setKeys(rows.map((row) => ({ ...row, level: row.level ?? inferLevel(row.grade) })))
        setSchools(schoolRows)
      })
      .catch((error: unknown) => {
        if (!cancelled) setLoadError(error instanceof Error ? error.message : 'Unable to load grading keys.')
      })
      .finally(() => { if (!cancelled) setIsLoading(false) })
    return () => { cancelled = true }
  }, [])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return keys.filter((item) => {
      const itemLevel = item.level ?? inferLevel(item.grade)
      const matchesLevel = levelFilter === 'All' || itemLevel === levelFilter
      if (!matchesLevel) return false
      if (!query) return true
      return (
        item.grade.toLowerCase().includes(query) ||
        itemLevel.toLowerCase().includes(query) ||
        item.remark.toLowerCase().includes(query) ||
        item.school_name.toLowerCase().includes(query) ||
        String(item.min_score).includes(query) ||
        String(item.max_score).includes(query)
      )
    })
  }, [keys, search, levelFilter])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
  const schoolCount = new Set(keys.map((item) => item.school_id)).size
  const gradeCount = new Set(keys.map((item) => item.grade.trim().toUpperCase()).filter(Boolean)).size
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

  const openEdit = (item: GradingKeyRecord) => {
    const level = item.level ?? inferLevel(item.grade)
    const allowed = gradesForLevel(level)
    setSelected(item)
    setForm({
      school_id: item.school_id,
      level,
      grade: allowed.includes(item.grade) ? item.grade : allowed[0],
      min_score: item.min_score,
      max_score: item.max_score,
      remark: item.remark,
    })
    setActionError(null)
    setModal('edit')
  }

  const openView = (item: GradingKeyRecord) => { setSelected(item); setActionError(null); setModal('view') }
  const openDelete = (item: GradingKeyRecord) => { setSelected(item); setActionError(null); setModal('delete') }

  const handleLevelChange = (level: GradingLevel) => {
    const allowed = gradesForLevel(level)
    setForm((previous) => ({
      ...previous,
      level,
      grade: allowed.includes(previous.grade) ? previous.grade : allowed[0],
    }))
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (form.min_score < 0 || form.max_score < 0 || form.min_score > form.max_score) {
      setActionError('Enter a valid score range (min score must be less than or equal to max score).')
      return
    }
    setIsSubmitting(true)
    setActionError(null)
    try {
      const payload: GradingKeyInput = isSchoolLocked
        ? { ...form, school_id: form.school_id || lockedSchoolId || schools[0]?.id || 0 }
        : form
      if (modal === 'edit' && selected) {
        const updated = await updateGradingKey(selected.id, payload)
        setKeys((previous) => previous.map((item) => item.id === updated.id ? { ...updated, level: updated.level ?? payload.level } : item))
        showActivityAlert({
          title: 'Grading rule updated',
          message: `Grade ${updated.grade} (${updated.min_score}-${updated.max_score}) has been updated.`,
        })
      } else {
        const created = await createGradingKey(payload)
        setKeys((previous) => [{ ...created, level: created.level ?? payload.level }, ...previous])
        showActivityAlert({
          title: 'Grading rule added',
          message: `Grade ${created.grade} (${created.min_score}-${created.max_score}) has been added.`,
        })
      }
      closeModal()
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to save the grading key.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDelete = async () => {
    if (!selected) return
    setIsSubmitting(true)
    setActionError(null)
    try {
      await deleteGradingKey(selected.id)
      const deletedGrade = selected.grade
      setKeys((previous) => previous.filter((item) => item.id !== selected.id))
      closeModal()
      showActivityAlert({
        title: 'Grading rule deleted',
        message: `Grade ${deletedGrade} has been removed.`,
      })
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to delete the grading key.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const gradeOptions = gradesForLevel(form.level)

  return (
    <section className="schools-page grading-key-page" aria-label="Grading key">
      <div className="schools-heading">
        <div>
          <p className="dashboard-eyebrow">ACADEMICS</p>
          <h1>Grading Key</h1>
          <p className="schools-subtitle">Define grade boundaries and remarks used for results.</p>
        </div>
        <button className="schools-primary-btn" onClick={openCreate} type="button"><Add size={17} color="currentColor" variant="Linear" />Add grading key</button>
      </div>

      <div className="schools-stats" aria-label="Grading key summary">
        <article className="schools-stat-card"><span className="stat-label">TOTAL GRADES</span><strong className="stat-value">{keys.length}</strong><small className="stat-meta">Configured grade entries</small></article>
        <article className="schools-stat-card"><span className="stat-label">GRADE LABELS</span><strong className="stat-value">{gradeCount}</strong><small className="stat-meta">Unique grade symbols</small></article>
        <article className="schools-stat-card"><span className="stat-label">SCHOOLS COVERED</span><strong className="stat-value">{schoolCount}</strong><small className="stat-meta">Schools with grading keys</small></article>
        <article className="schools-stat-card"><span className="stat-label">MODE</span><strong className="stat-value" style={{ fontSize: 18 }}>Per mode</strong><small className="stat-meta">Day/Open school scoped</small></article>
      </div>

      <div className="schools-panel">
        <div className="schools-toolbar">
          <label className="schools-search"><SearchNormal1 size={16} color="currentColor" variant="Linear" /><input aria-label="Search grading keys" onChange={(event) => { setSearch(event.target.value); setPage(1) }} placeholder="Search by grade, level, remark, school, or score..." type="search" value={search} /></label>
          <div className="schools-filters">
            <select aria-label="Filter by level" onChange={(event) => { setLevelFilter(event.target.value as 'All' | GradingLevel); setPage(1) }} value={levelFilter}>
              <option value="All">All levels</option>
              <option value="senior">Senior (1-9)</option>
              <option value="junior">Junior (A-F)</option>
            </select>
          </div>
        </div>

        {loadError && <div className="schools-banner is-error" role="alert"><span>{loadError}</span><button className="schools-secondary-btn" onClick={fetchGradingKeys} type="button">Retry</button></div>}

        <div className="schools-table-wrap">
          <table className="schools-table">
            <thead><tr><th>Grade</th><th>Level</th><th>Score range</th><th>Remark</th><th>School</th><th className="actions-col">Actions</th></tr></thead>
            <tbody>
              {isLoading ? (
                <tr><td className="schools-empty-cell" colSpan={6}>Loading grading keys...</td></tr>
              ) : visible.length === 0 ? (
                <tr><td className="schools-empty-cell" colSpan={6}>{keys.length === 0 ? 'No grading keys yet. Add your first grade range to get started.' : 'No grading keys match your search.'}</td></tr>
              ) : visible.map((item) => (
                <tr key={item.id}>
                  <td><div className="school-name-cell"><span className="school-row-icon"><Award size={17} color="currentColor" variant="Linear" /></span><div><strong>{item.grade}</strong><small>{item.remark || 'No remark'}</small></div></div></td>
                  <td><span className="type-pill">{(item.level ?? inferLevel(item.grade)) === 'senior' ? 'Senior' : 'Junior'}</span></td>
                  <td><span className="type-pill">{item.min_score} - {item.max_score}</span></td>
                  <td>{item.remark || '—'}</td>
                  <td>{item.school_name}</td>
                  <td className="actions-col"><div className="row-actions"><button aria-label={`View grade ${item.grade}`} className="icon-action-btn is-view" onClick={() => openView(item)} type="button"><Eye size={16} color="currentColor" variant="Linear" /></button><button aria-label={`Edit grade ${item.grade}`} className="icon-action-btn is-edit" onClick={() => openEdit(item)} type="button"><Edit2 size={16} color="currentColor" variant="Linear" /></button><button aria-label={`Delete grade ${item.grade}`} className="icon-action-btn is-danger" onClick={() => openDelete(item)} type="button"><Trash size={16} color="currentColor" variant="Linear" /></button></div></td>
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
          <div aria-labelledby="grading-modal-title" aria-modal="true" className={`schools-modal${modal === 'delete' ? ' schools-modal-sm' : ''}`} onClick={(event) => event.stopPropagation()} role="dialog">
            <div className="schools-modal-header">
              <div>
                <p className="dashboard-eyebrow">ACADEMICS</p>
                <h2 id="grading-modal-title">{modal === 'create' ? 'Add grading key' : modal === 'edit' ? 'Edit grading key' : modal === 'view' ? 'Grading key details' : 'Delete grading key'}</h2>
              </div>
              <button aria-label="Close dialog" className="modal-close-btn" onClick={closeModal} type="button"><CloseCircle size={20} color="currentColor" variant="Linear" /></button>
            </div>

            {actionError && <div className="schools-form-error" role="alert">{actionError}</div>}

            {(modal === 'create' || modal === 'edit') && (
              <form className="schools-form" onSubmit={(event) => void handleSubmit(event)}>
                <div className="schools-form-grid">
                  <label className="form-field"><span>School</span><select disabled={isSchoolLocked} onChange={(event) => setForm({ ...form, school_id: Number(event.target.value) })} required value={(isSchoolLocked ? (form.school_id || lockedSchoolId || schools[0]?.id) : form.school_id) || ''}><option value="" disabled>Select a school</option>{schools.map((school) => <option key={school.id} value={school.id}>{school.name}</option>)}</select></label>
                  <label className="form-field"><span>Level</span><select onChange={(event) => handleLevelChange(event.target.value as GradingLevel)} required value={form.level}><option value="senior">Senior</option><option value="junior">Junior</option></select></label>
                  <label className="form-field"><span>Grade</span><select onChange={(event) => setForm({ ...form, grade: event.target.value })} required value={form.grade}>{gradeOptions.map((grade) => <option key={grade} value={grade}>{grade}</option>)}</select></label>
                  <label className="form-field"><span>Remark</span><input onChange={(event) => setForm({ ...form, remark: event.target.value })} placeholder="e.g. Excellent" required value={form.remark} /></label>
                  <label className="form-field"><span>Minimum score</span><input min={0} max={100} onChange={(event) => setForm({ ...form, min_score: Number(event.target.value) })} required type="number" value={form.min_score} /></label>
                  <label className="form-field"><span>Maximum score</span><input min={0} max={100} onChange={(event) => setForm({ ...form, max_score: Number(event.target.value) })} required type="number" value={form.max_score} /></label>
                </div>
                <div className="schools-modal-actions">
                  <button className="schools-secondary-btn" onClick={closeModal} type="button">Cancel</button>
                  <button className="schools-primary-btn" disabled={isSubmitting || schools.length === 0} type="submit">{isSubmitting ? 'Saving...' : modal === 'edit' ? 'Save changes' : 'Add grading key'}</button>
                </div>
              </form>
            )}

            {modal === 'view' && selected && (
              <>
                <dl className="school-detail-grid">
                  <div><dt>Grade</dt><dd>{selected.grade}</dd></div>
                  <div><dt>Level</dt><dd>{(selected.level ?? inferLevel(selected.grade)) === 'senior' ? 'Senior' : 'Junior'}</dd></div>
                  <div><dt>Minimum score</dt><dd>{selected.min_score}</dd></div>
                  <div><dt>Maximum score</dt><dd>{selected.max_score}</dd></div>
                  <div><dt>School</dt><dd>{selected.school_name}</dd></div>
                  <div className="detail-wide"><dt>Remark</dt><dd>{selected.remark || '—'}</dd></div>
                </dl>
                <div className="schools-modal-actions">
                  <button className="schools-secondary-btn" onClick={closeModal} type="button">Close</button>
                  <button className="schools-primary-btn" onClick={() => openEdit(selected)} type="button">Edit grading key</button>
                </div>
              </>
            )}

            {modal === 'delete' && selected && (
              <>
                <p className="delete-confirm-copy">Are you sure you want to delete grade <strong>{selected.grade}</strong> ({selected.min_score}-{selected.max_score})? This action cannot be undone.</p>
                <div className="schools-modal-actions">
                  <button className="schools-secondary-btn" onClick={closeModal} type="button">Cancel</button>
                  <button className="schools-danger-btn" disabled={isSubmitting} onClick={() => void handleDelete()} type="button">{isSubmitting ? 'Deleting...' : 'Delete grading key'}</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

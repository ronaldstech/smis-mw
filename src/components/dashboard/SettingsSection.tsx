import { useEffect, useState, type FormEvent } from 'react'
import { Add, Refresh, Trash } from 'iconsax-reactjs'
import { listSchools, type SchoolRecord } from '../../services/schoolService'
import { createAssessment, deleteAssessment, listAssessments, updateAssessment, type AssessmentRecord } from '../../services/assessmentService'
import './SchoolsSection.css'
import './SettingsSection.css'

const emptyForm = { school_id: 0, name: '', weight: '', max_score: '' }

export function SettingsSection() {
  const [schools, setSchools] = useState<SchoolRecord[]>([])
  const [items, setItems] = useState<AssessmentRecord[]>([])
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const refresh = async () => {
    setError('')
    try {
      const [schoolRows, assessmentRows] = await Promise.all([listSchools(), listAssessments()])
      setSchools(schoolRows)
      setItems(assessmentRows)
      setForm((current) => ({ ...current, school_id: current.school_id || schoolRows[0]?.id || 0 }))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load assessment settings.')
    }
  }

  useEffect(() => { void refresh() }, [])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const weight = Number(form.weight)
    const maxScore = Number(form.max_score)
    if (!form.school_id || !form.name.trim() || !Number.isFinite(weight) || weight <= 0 || weight > 100 || !Number.isFinite(maxScore) || maxScore <= 0) {
      setError('Choose a school and enter a name, a weight from 0 to 100, and a positive maximum score.')
      return
    }
    setBusy(true); setError(''); setNotice('')
    try {
      const payload = { school_id: form.school_id, name: form.name.trim(), weight, max_score: maxScore }
      const saved = editingId ? await updateAssessment(editingId, payload) : await createAssessment(payload)
      setItems((current) => editingId ? current.map((item) => item.id === editingId ? saved : item) : [saved, ...current])
      setForm({ ...emptyForm, school_id: form.school_id }); setEditingId(null)
      setNotice(editingId ? 'Assessment updated.' : 'Assessment created for the selected school.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save assessment.')
    } finally { setBusy(false) }
  }

  const beginEdit = (item: AssessmentRecord) => {
    setEditingId(item.id)
    setForm({ school_id: item.school_id, name: item.name, weight: String(item.weight), max_score: String(item.max_score) })
    setNotice(''); setError('')
  }

  const remove = async (item: AssessmentRecord) => {
    if (!window.confirm(`Delete ${item.name} for ${item.school_name ?? 'this school'}?`)) return
    setBusy(true); setError('')
    try { await deleteAssessment(item.id); setItems((current) => current.filter((row) => row.id !== item.id)); setNotice('Assessment deleted.') }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to delete assessment.') }
    finally { setBusy(false) }
  }

  return <section className="schools-page settings-page" aria-label="Assessment settings">
    <div className="schools-heading"><div><p className="dashboard-eyebrow">SYSTEM CONFIGURATION</p><h1>Settings</h1><p className="schools-subtitle">Create assessments for one school. Only teachers assigned to that school will see them.</p></div><button className="schools-secondary-btn" onClick={() => void refresh()} type="button"><Refresh size={16} color="currentColor" variant="Linear" />Refresh</button></div>
    {error && <div className="schools-banner is-error" role="alert">{error}</div>}{notice && <div className="settings-notice" role="status">{notice}</div>}
    <div className="settings-layout">
      <form className="schools-panel settings-form" onSubmit={(event) => void submit(event)}>
        <div className="settings-panel-heading"><div><h2>{editingId ? 'Edit assessment' : 'Add assessment'}</h2><p>Set how this assessment contributes to the school result.</p></div><Add size={20} color="currentColor" variant="Linear" /></div>
        <label className="form-field"><span>School</span><select required value={form.school_id || ''} onChange={(event) => setForm({ ...form, school_id: Number(event.target.value) })}><option value="" disabled>Select a school</option>{schools.map((school) => <option key={school.id} value={school.id}>{school.name}</option>)}</select></label>
        <label className="form-field"><span>Assessment name</span><input maxLength={80} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. Mid-term test" required value={form.name} /></label>
        <div className="settings-number-fields"><label className="form-field"><span>Weight (%)</span><input min="0.01" max="100" onChange={(event) => setForm({ ...form, weight: event.target.value })} placeholder="e.g. 40" required step="0.01" type="number" value={form.weight} /></label><label className="form-field"><span>Maximum score</span><input min="0.01" onChange={(event) => setForm({ ...form, max_score: event.target.value })} placeholder="e.g. 50" required step="0.01" type="number" value={form.max_score} /></label></div>
        <p className="settings-help">Weight is the percentage contribution used when combining this assessment with end-of-term marks.</p>
        <div className="settings-form-actions"><button className="schools-primary-btn" disabled={busy || schools.length === 0} type="submit">{busy ? 'Saving…' : editingId ? 'Save changes' : 'Create assessment'}</button>{editingId && <button className="schools-secondary-btn" onClick={() => { setEditingId(null); setForm(emptyForm) }} type="button">Cancel</button>}</div>
        {schools.length === 0 && <p className="settings-help">Add a school before creating assessments.</p>}
      </form>
      <section className="schools-panel settings-list"><div className="settings-panel-heading"><div><h2>School assessments</h2><p>Each assessment belongs to one school.</p></div><span className="settings-count">{items.length}</span></div>
        {items.length === 0 ? <div className="settings-empty">No assessments have been configured.</div> : <div className="schools-table-wrap"><table className="schools-table"><thead><tr><th>Assessment</th><th>School</th><th>Weight</th><th>Max score</th><th className="actions-col">Actions</th></tr></thead><tbody>{items.map((item) => <tr key={item.id}><td><strong>{item.name}</strong></td><td>{item.school_name ?? schools.find((school) => school.id === item.school_id)?.name ?? `School ${item.school_id}`}</td><td>{item.weight}%</td><td>{item.max_score}</td><td className="actions-col"><div className="row-actions"><button className="schools-secondary-btn" onClick={() => beginEdit(item)} type="button">Edit</button><button aria-label={`Delete ${item.name}`} className="icon-action-btn is-danger" disabled={busy} onClick={() => void remove(item)} type="button"><Trash size={16} color="currentColor" variant="Linear" /></button></div></td></tr>)}</tbody></table></div>}
      </section>
    </div>
  </section>
}

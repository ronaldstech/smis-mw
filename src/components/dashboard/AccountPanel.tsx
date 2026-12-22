import { useState, type FormEvent } from 'react'
import { User } from 'iconsax-reactjs'
import { changeMyPassword, updateMyProfile, type AuthenticatedUser } from '../../services/authService'
import './AccountPanel.css'

export function AccountPanel({ user, onClose, onUserUpdated, onSignOut, requiredPhone = false }: { user: AuthenticatedUser; onClose: () => void; onUserUpdated: (user: AuthenticatedUser) => void; onSignOut: () => Promise<void>; requiredPhone?: boolean }) {
  const [tab, setTab] = useState<'profile' | 'security'>('profile')
  const [name, setName] = useState(user.name)
  const [email, setEmail] = useState(user.email)
  const [phone, setPhone] = useState(user.phone ?? '')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ text: string; tone: 'success' | 'error' } | null>(null)

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setNotice(null)
    try { const updated = await updateMyProfile({ name: name.trim(), email: email.trim(), phone: phone.trim() }); onUserUpdated(updated); setNotice({ text: 'Profile updated.', tone: 'success' }); if (requiredPhone && updated.phone?.trim()) onClose() }
    catch (error) { setNotice({ text: error instanceof Error ? error.message : 'Unable to update your profile.', tone: 'error' }) }
    finally { setBusy(false) }
  }

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setNotice(null)
    if (newPassword.length < 12) { setNotice({ text: 'Use at least 12 characters for your new password.', tone: 'error' }); return }
    if (newPassword !== confirmPassword) { setNotice({ text: 'The new passwords do not match.', tone: 'error' }); return }
    setBusy(true)
    try { await changeMyPassword({ current_password: currentPassword, new_password: newPassword }); setCurrentPassword(''); setNewPassword(''); setConfirmPassword(''); setNotice({ text: 'Password changed successfully.', tone: 'success' }) }
    catch (error) { setNotice({ text: error instanceof Error ? error.message : 'Unable to change your password.', tone: 'error' }) }
    finally { setBusy(false) }
  }

  return <div className="account-panel-backdrop" onClick={() => { if (!requiredPhone) onClose() }} role="presentation">
    <aside aria-labelledby="account-panel-title" aria-modal="true" className="account-panel" onClick={(event) => event.stopPropagation()} role="dialog">
      <header className="account-panel-header"><div><p className="dashboard-eyebrow">{requiredPhone ? 'ACTION REQUIRED' : 'ACCOUNT SETTINGS'}</p><h2 id="account-panel-title">{requiredPhone ? 'Add your phone number' : 'Your account'}</h2></div>{requiredPhone ? <button className="account-panel-logout" onClick={() => void onSignOut()} type="button">Sign out</button> : <button aria-label="Close account settings" className="account-panel-close" onClick={onClose} type="button">×</button>}</header>
      <div className="account-panel-identity">
        <span aria-hidden="true" className="account-panel-avatar"><User size={23} color="currentColor" variant="Linear" /></span>
        <div className="account-panel-identity-copy">
          <strong>{user.name}</strong>
          <span className="account-panel-role">{user.role.replaceAll('_', ' ')}</span>
          <span className="account-panel-staff"><span>STAFF NUMBER</span>{user.staff_number || 'Not assigned'}</span>
        </div>
      </div>
      {!requiredPhone && <div className="account-panel-tabs" role="tablist" aria-label="Account settings"><button aria-selected={tab === 'profile'} className={tab === 'profile' ? 'is-active' : ''} onClick={() => { setTab('profile'); setNotice(null) }} role="tab" type="button">Profile details</button><button aria-selected={tab === 'security'} className={tab === 'security' ? 'is-active' : ''} onClick={() => { setTab('security'); setNotice(null) }} role="tab" type="button">Security</button></div>}
      {notice && <p className={`account-panel-notice is-${notice.tone}`} role="status">{notice.text}</p>}
      {tab === 'profile' || requiredPhone ? <form className="account-panel-form" onSubmit={(event) => void saveProfile(event)}>
        <p className="account-panel-help">{requiredPhone ? 'Add a phone number to your profile before continuing to the workspace.' : 'Update the name, email, and phone number used on your account.'}</p>
        <label><span>Full name</span><input autoComplete="name" maxLength={150} minLength={2} onChange={(event) => setName(event.target.value)} required value={name} /></label>
        <label><span>Email address</span><input autoComplete="email" maxLength={254} onChange={(event) => setEmail(event.target.value)} required type="email" value={email} /></label>
        <label><span>Phone number</span><input autoComplete="tel" maxLength={40} onChange={(event) => setPhone(event.target.value)} placeholder="e.g. +265 999 123 456" required type="tel" value={phone} /></label>
        <label><span>Staff number</span><input disabled value={user.staff_number || 'Not assigned'} /></label>
        <label><span>Role</span><input disabled value={user.role.replaceAll('_', ' ')} /></label>
        <button className="account-panel-submit" disabled={busy || !name.trim() || !email.trim() || !phone.trim()} type="submit">{busy ? 'Saving…' : requiredPhone ? 'Save phone number' : 'Save profile'}</button>
      </form> : <form className="account-panel-form" onSubmit={(event) => void savePassword(event)}>
        <p className="account-panel-help">Change your password to protect your account. Use 12 or more characters and avoid reusing passwords.</p>
        <label><span>Current password</span><input autoComplete="current-password" onChange={(event) => setCurrentPassword(event.target.value)} required type="password" value={currentPassword} /></label>
        <label><span>New password</span><input autoComplete="new-password" minLength={12} onChange={(event) => setNewPassword(event.target.value)} required type="password" value={newPassword} /></label>
        <label><span>Confirm new password</span><input autoComplete="new-password" minLength={12} onChange={(event) => setConfirmPassword(event.target.value)} required type="password" value={confirmPassword} /></label>
        <button className="account-panel-submit" disabled={busy || !currentPassword || !newPassword || !confirmPassword} type="submit">{busy ? 'Updating…' : 'Change password'}</button>
      </form>}
    </aside>
  </div>
}

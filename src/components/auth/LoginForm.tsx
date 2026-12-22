import { useState, type FormEvent } from 'react'
import { BrandMark, BrandName } from '../branding/Brand'
import { signIn, type AuthenticatedUser } from '../../services/authService'
import { EmailField } from './EmailField'
import { PasswordField } from './PasswordField'
import './LoginForm.css'

type NoticeType = 'error' | 'info'

interface LoginFormProps {
  onAuthenticated: (user: AuthenticatedUser) => void
}

function SecureNote() {
  return (
    <div className="secure-note">
      <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path d="M10 2.5 4 5v4.3c0 3.8 2.5 6.7 6 8.2 3.5-1.5 6-4.4 6-8.2V5l-6-2.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="m7.5 9.8 1.7 1.7 3.5-3.7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      Your information is protected and secure
    </div>
  )
}

export function LoginForm({ onAuthenticated }: LoginFormProps) {
  const [notice, setNotice] = useState('')
  const [noticeType, setNoticeType] = useState<NoticeType>('info')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNotice('')
    setIsSubmitting(true)
    const form = new FormData(event.currentTarget)

    try {
      const user = await signIn(String(form.get('identifier') ?? ''), String(form.get('password') ?? ''))
      onAuthenticated(user)
      return
    } catch (error) {
      setNoticeType('error')
      setNotice(error instanceof Error ? error.message : 'Could not connect to the server. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  function handleForgotPassword() {
    setNoticeType('info')
    setNotice('Please contact your school administrator to reset your password.')
  }

  return (
    <section className="form-panel" aria-labelledby="login-heading">
      <div className="login-card">
        <div className="mobile-brand"><BrandMark /><BrandName /></div>
        <div className="form-heading">
          <p className="eyebrow">WELCOME BACK</p>
          <h2 id="login-heading">Sign in to your account</h2>
          <p>Use your staff number, phone, or email to access your workspace.</p>
        </div>
        <form className="login-form" onSubmit={handleSubmit}>
          <EmailField />
          <PasswordField onForgotPassword={handleForgotPassword} />
          <div className="form-options">
            <label className="remember-option" htmlFor="remember">
              <input id="remember" name="remember" type="checkbox" />
              <span>Remember me</span>
            </label>
          </div>
          <button className={`submit-button${isSubmitting ? ' is-loading' : ''}`} type="submit" disabled={isSubmitting} aria-busy={isSubmitting}>
            {isSubmitting ? 'Signing in…' : 'Sign in'}
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path d="M4 10h12m-5-5 5 5-5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <p
            aria-live={noticeType === 'error' ? 'assertive' : 'polite'}
            className={`form-notice${notice ? ' is-visible' : ''} is-${noticeType}`}
            role={noticeType === 'error' ? 'alert' : 'status'}
          >
            {notice}
          </p>
        </form>
        <SecureNote />
      </div>
      <footer className="form-footer">
        <span>© {new Date().getFullYear()} SMIS-MW</span>
        <span>School Management Information System</span>
      </footer>
    </section>
  )
}

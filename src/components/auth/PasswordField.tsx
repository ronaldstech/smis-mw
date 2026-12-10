import { useState } from 'react'

interface PasswordFieldProps {
  onForgotPassword: () => void
}

export function PasswordField({ onForgotPassword }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false)

  return (
    <>
      <div className="password-label">
        <label htmlFor="password">Password</label>
        <button className="text-button" type="button" onClick={onForgotPassword}>Forgot password?</button>
      </div>
      <div className="input-wrap">
        <svg className="input-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="4.5" y="10" width="15" height="10" rx="2.5" stroke="currentColor" strokeWidth="1.7" />
          <path d="M8 10V7.5a4 4 0 0 1 8 0V10" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          <circle cx="12" cy="15" r="1" fill="currentColor" />
        </svg>
        <input autoComplete="current-password" id="password" name="password" placeholder="Enter your password" type={visible ? 'text' : 'password'} required />
        <button
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          className="visibility-button"
          onClick={() => setVisible((shown) => !shown)}
          type="button"
        >
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            {visible ? (
              <path d="M3 3l18 18M10.6 10.7a2 2 0 0 0 2.7 2.7M9.9 5.2A10.7 10.7 0 0 1 12 5c5.2 0 8.5 4.5 9.5 6-.4.6-1.3 1.8-2.7 2.9M6.2 6.3C4.2 7.5 2.9 9.3 2.5 11c.8 1.4 4.1 6 9.5 6 1 0 1.8-.2 2.6-.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            ) : (
              <><path d="M2.5 12s3.3-6 9.5-6 9.5 6 9.5 6-3.3 6-9.5 6-9.5-6-9.5-6Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" /><circle cx="12" cy="12" r="2.5" stroke="currentColor" strokeWidth="1.7" /></>
            )}
          </svg>
        </button>
      </div>
    </>
  )
}

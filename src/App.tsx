import { useState, type FormEvent } from 'react'
import './App.css'

function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 40 40" fill="none">
        <path d="M8 29V11h4.5l7.5 9.5 7.5-9.5H32v18h-5V18.4l-7 8.7-7-8.7V29H8Z" fill="currentColor" />
        <path d="M8 32h24" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </span>
  )
}

function App() {
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [notice, setNotice] = useState('')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNotice("Sign-in isn't configured yet. Your details haven't been sent.")
  }

  return (
    <main className="login-page">
      <section className="welcome-panel" aria-label="About SMIS-MW">
        <div className="welcome-content">
          <a className="brand" href="/" aria-label="SMIS-MW home">
            <BrandMark />
            <span>smis<span className="brand-divider">-</span>mw</span>
          </a>

          <div className="welcome-copy">
            <p className="eyebrow">SCHOOL MANAGEMENT, MADE SIMPLE</p>
            <h1>Every school day, <span>in sync.</span></h1>
            <p className="welcome-description">
              One secure place for your school community to connect, learn, and thrive.
            </p>
          </div>

          <div className="school-illustration" aria-hidden="true">
            <div className="sun" />
            <div className="cloud cloud-one" />
            <div className="cloud cloud-two" />
            <div className="hill hill-back" />
            <div className="hill hill-front" />
            <div className="school-building">
              <div className="roof" />
              <div className="building-body">
                <div className="building-window" />
                <div className="building-window" />
                <div className="building-door" />
                <div className="building-window" />
                <div className="building-window" />
              </div>
              <div className="building-steps" />
            </div>
            <div className="tree tree-left"><span /><i /></div>
            <div className="tree tree-right"><span /><i /></div>
            <div className="ground-line" />
          </div>

          <p className="welcome-footer">A brighter future starts in the classroom.</p>
        </div>
        <div className="decorative-orb orb-one" />
        <div className="decorative-orb orb-two" />
      </section>

      <section className="form-panel" aria-labelledby="login-heading">
        <div className="login-card">
          <div className="mobile-brand">
            <BrandMark />
            <span>smis<span className="brand-divider">-</span>mw</span>
          </div>
          <div className="form-heading">
            <p className="eyebrow">WELCOME BACK</p>
            <h2 id="login-heading">Sign in to your account</h2>
            <p>Enter your school account details to continue.</p>
          </div>

          <form className="login-form" onSubmit={handleSubmit}>
            <label htmlFor="email">Email address</label>
            <div className="input-wrap">
              <svg className="input-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="3.5" y="5" width="17" height="14" rx="2.5" stroke="currentColor" strokeWidth="1.7" />
                <path d="m5 7 7 5.5L19 7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <input
                autoComplete="username"
                id="email"
                name="email"
                placeholder="you@school.edu.mw"
                type="email"
                required
              />
            </div>

            <div className="password-label">
              <label htmlFor="password">Password</label>
              <button
                className="text-button"
                type="button"
                onClick={() => setNotice('Please contact your school administrator to reset your password.')}
              >
                Forgot password?
              </button>
            </div>
            <div className="input-wrap">
              <svg className="input-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="4.5" y="10" width="15" height="10" rx="2.5" stroke="currentColor" strokeWidth="1.7" />
                <path d="M8 10V7.5a4 4 0 0 1 8 0V10" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                <circle cx="12" cy="15" r="1" fill="currentColor" />
              </svg>
              <input
                autoComplete="current-password"
                id="password"
                name="password"
                placeholder="Enter your password"
                type={passwordVisible ? 'text' : 'password'}
                required
              />
              <button
                aria-label={passwordVisible ? 'Hide password' : 'Show password'}
                aria-pressed={passwordVisible}
                className="visibility-button"
                onClick={() => setPasswordVisible((visible) => !visible)}
                type="button"
              >
                {passwordVisible ? (
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M3 3l18 18M10.6 10.7a2 2 0 0 0 2.7 2.7M9.9 5.2A10.7 10.7 0 0 1 12 5c5.2 0 8.5 4.5 9.5 6-.4.6-1.3 1.8-2.7 2.9M6.2 6.3C4.2 7.5 2.9 9.3 2.5 11c.8 1.4 4.1 6 9.5 6 1 0 1.8-.2 2.6-.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M2.5 12s3.3-6 9.5-6 9.5 6 9.5 6-3.3 6-9.5 6-9.5-6-9.5-6Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
                    <circle cx="12" cy="12" r="2.5" stroke="currentColor" strokeWidth="1.7" />
                  </svg>
                )}
              </button>
            </div>

            <div className="form-options">
              <label className="remember-option" htmlFor="remember">
                <input id="remember" name="remember" type="checkbox" />
                <span>Remember me</span>
              </label>
            </div>

            <button className="submit-button" type="submit">
              Sign in
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path d="M4 10h12m-5-5 5 5-5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <p aria-live="polite" className={`form-notice${notice ? ' is-visible' : ''}`}>
              {notice}
            </p>
          </form>

          <div className="secure-note">
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path d="M10 2.5 4 5v4.3c0 3.8 2.5 6.7 6 8.2 3.5-1.5 6-4.4 6-8.2V5l-6-2.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
              <path d="m7.5 9.8 1.7 1.7 3.5-3.7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Your information is protected and secure
          </div>
        </div>

        <footer className="form-footer">
          <span>© {new Date().getFullYear()} SMIS-MW</span>
          <span>School Management Information System</span>
        </footer>
      </section>
    </main>
  )
}

export default App

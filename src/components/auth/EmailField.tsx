export function EmailField() {
  return (
    <>
      <label htmlFor="identifier">Staff number, phone, or email</label>
      <div className="input-wrap">
        <svg className="input-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3.5" y="5" width="17" height="14" rx="2.5" stroke="currentColor" strokeWidth="1.7" />
          <path d="m5 7 7 5.5L19 7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <input autoComplete="username" id="identifier" name="identifier" placeholder="Staff number, phone, or email" type="text" required />
      </div>
    </>
  )
}

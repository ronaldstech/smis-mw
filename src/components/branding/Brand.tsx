import './Brand.css'

export function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 40 40" fill="none">
        <path d="M8 29V11h4.5l7.5 9.5 7.5-9.5H32v18h-5V18.4l-7 8.7-7-8.7V29H8Z" fill="currentColor" />
        <path d="M8 32h24" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </span>
  )
}

export function BrandName() {
  return <span>smis<span className="brand-divider">-</span>mw</span>
}

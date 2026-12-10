import { BrandMark, BrandName } from '../branding/Brand'
import './WelcomePanel.css'

function SchoolIllustration() {
  return (
    <div className="school-illustration" aria-hidden="true">
      <div className="sun" />
      <div className="cloud cloud-one" />
      <div className="cloud cloud-two" />
      <div className="hill hill-back" />
      <div className="hill hill-front" />
      <div className="school-building">
        <div className="roof" />
        <div className="building-body">
          <div className="building-window" /><div className="building-window" />
          <div className="building-door" />
          <div className="building-window" /><div className="building-window" />
        </div>
        <div className="building-steps" />
      </div>
      <div className="tree tree-left"><span /><i /></div>
      <div className="tree tree-right"><span /><i /></div>
      <div className="ground-line" />
    </div>
  )
}

export function WelcomePanel() {
  return (
    <section className="welcome-panel" aria-label="About SMIS-MW">
      <div className="welcome-content">
        <a className="brand" href="/" aria-label="SMIS-MW home"><BrandMark /><BrandName /></a>
        <div className="welcome-copy">
          <p className="eyebrow">SCHOOL MANAGEMENT, MADE SIMPLE</p>
          <h1>Every school day, <span>in sync.</span></h1>
          <p className="welcome-description">One secure place for your school community to connect, learn, and thrive.</p>
        </div>
        <SchoolIllustration />
        <p className="welcome-footer">A brighter future starts in the classroom.</p>
      </div>
      <div className="decorative-orb orb-one" />
      <div className="decorative-orb orb-two" />
    </section>
  )
}

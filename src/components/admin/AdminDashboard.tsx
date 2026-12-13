import { useEffect, useRef, useState } from 'react'
import {
  Activity,
  ArrowRight2,
  Book1,
  Buildings2,
  CalendarTick,
  HamburgerMenu,
  Home2,
  People,
  Setting2,
  ShieldTick,
  Teacher,
  Warning2,
} from 'iconsax-reactjs'
import type { AuthenticatedUser } from '../../services/authService'
import { BrandMark, BrandName } from '../branding/Brand'
import { SchoolsSection } from './SchoolsSection'
import { StudentsSection } from './StudentsSection'
import { StaffSection } from './StaffSection'
import { ClassesSection } from './ClassesSection'
import { AcademicsSection } from './AcademicsSection'
import './AdminDashboard.css'

type SectionId = 'overview' | 'schools' | 'students' | 'staff' | 'classes' | 'academics' | 'attendance' | 'settings'
type IconComponent = typeof Home2

const sections: { id: SectionId; label: string; icon: IconComponent }[] = [
  { id: 'overview', label: 'Overview', icon: Home2 },
  { id: 'schools', label: 'Schools', icon: Buildings2 },
  { id: 'students', label: 'Students', icon: People },
  { id: 'staff', label: 'Staff', icon: Teacher },
  { id: 'classes', label: 'Classes', icon: Book1 },
  { id: 'academics', label: 'Academics', icon: Book1 },
  { id: 'attendance', label: 'Attendance', icon: CalendarTick },
  { id: 'settings', label: 'Settings', icon: Setting2 },
]

interface DashboardProps {
  user: AuthenticatedUser
  onSignOut: () => Promise<void>
}

export function AdminDashboard({ user, onSignOut }: DashboardProps) {
  const [activeSection, setActiveSection] = useState<SectionId>('overview')
  const [menuOpen, setMenuOpen] = useState(false)
  const [accountMenuOpen, setAccountMenuOpen] = useState(false)
  const [accountDialog, setAccountDialog] = useState<'profile' | 'about' | null>(null)
  const accountMenuRef = useRef<HTMLDivElement>(null)
  const activeItem = sections.find((section) => section.id === activeSection) ?? sections[0]

  useEffect(() => {
    if (!accountMenuOpen && !accountDialog) return
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(event.target as Node)) {
        setAccountMenuOpen(false)
      }
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAccountMenuOpen(false)
        setAccountDialog(null)
      }
    }
    document.addEventListener('mousedown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [accountMenuOpen, accountDialog])

  return (
    <main className="admin-shell">
      <aside className={`admin-sidebar${menuOpen ? ' is-open' : ''}`}>
        <a className="admin-brand" href="/" aria-label="SMIS-MW home"><BrandMark /><BrandName /></a>
        <div className="sidebar-label">WORKSPACE</div>
        <nav className="admin-nav" aria-label="Admin navigation">
          {sections.map((section) => (
            <button
              aria-current={activeSection === section.id ? 'page' : undefined}
              className={`admin-nav-item${activeSection === section.id ? ' is-active' : ''}`}
              key={section.id}
              onClick={() => { setActiveSection(section.id); setMenuOpen(false) }}
              type="button"
            >
              <span className="nav-glyph" aria-hidden="true"><section.icon size={19} color="currentColor" variant="Linear" /></span>
              {section.label}
              {section.id === 'attendance' && (
                <span className="nav-soon">Soon</span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-status"><span />{user.role.trim().toLowerCase() === 'school_admin' ? ' School access enabled' : ' Admin access enabled'}</div>
          <button className="sidebar-signout" onClick={() => void onSignOut()} type="button">Sign out</button>
        </div>
      </aside>

      <section className="admin-main">
        <header className="admin-topbar">
          <button className="menu-toggle" aria-label="Toggle navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)} type="button"><HamburgerMenu size={22} color="currentColor" variant="Linear" /></button>
          <div className="breadcrumbs"><span>Workspace</span><span>/</span><strong>{activeItem.label}</strong></div>
          <div className="topbar-account" ref={accountMenuRef}>
            <button
              aria-expanded={accountMenuOpen}
              aria-haspopup="menu"
              className="topbar-user"
              onClick={() => setAccountMenuOpen((open) => !open)}
              type="button"
            >
              <span className="avatar">{user.name.trim().charAt(0).toUpperCase()}</span>
              <span className="topbar-user-name">{user.name}</span>
            </button>
            {accountMenuOpen && (
              <div className="account-dropdown" role="menu" aria-label="Account menu">
                <button role="menuitem" onClick={() => { setAccountMenuOpen(false); setAccountDialog('profile') }} type="button">Profile</button>
                <button role="menuitem" onClick={() => { setAccountMenuOpen(false); setAccountDialog('about') }} type="button">About</button>
                <button className="account-logout" role="menuitem" onClick={() => { setAccountMenuOpen(false); void onSignOut() }} type="button">Logout</button>
              </div>
            )}
          </div>
        </header>

        <div className="admin-content">
          {activeSection === 'overview' ? (
            <Overview user={user} onOpenSection={setActiveSection} />
          ) : activeSection === 'schools' ? (
            <SchoolsSection canManageSchools={user.role.trim().toLowerCase() !== 'school_admin'} />
          ) : activeSection === 'staff' ? (
            <StaffSection allowAdminRoles={user.role.trim().toLowerCase() !== 'school_admin'} />
          ) : activeSection === 'students' ? (
            <StudentsSection />
          ) : activeSection === 'classes' ? (
            <ClassesSection />
          ) : activeSection === 'academics' ? (
            <AcademicsSection user={user} />
          ) : (
            <ModulePlaceholder title={activeItem.label} />
          )}
          <footer className="admin-footer">© {new Date().getFullYear()} SMIS-MW <span>School Management Information System</span></footer>
        </div>
      </section>
      {accountDialog && (
        <div className="account-dialog-backdrop" onClick={() => setAccountDialog(null)} role="presentation">
          <section
            aria-labelledby="account-dialog-title"
            aria-modal="true"
            className="account-dialog"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
          >
            <div className="account-dialog-heading">
              <h2 id="account-dialog-title">{accountDialog === 'profile' ? 'Profile' : 'About SMIS-MW'}</h2>
              <button aria-label="Close dialog" onClick={() => setAccountDialog(null)} type="button">×</button>
            </div>
            {accountDialog === 'profile' ? (
              <dl className="account-profile-details">
                <div><dt>Name</dt><dd>{user.name}</dd></div>
                <div><dt>Email</dt><dd>{user.email}</dd></div>
                <div><dt>Role</dt><dd>{user.role}</dd></div>
              </dl>
            ) : (
              <p className="account-about-copy">SMIS-MW is the School Management Information System for managing school administration and staff records.</p>
            )}
          </section>
        </div>
      )}
    </main>
  )
}

function Overview({ user, onOpenSection }: { user: AuthenticatedUser; onOpenSection: (section: SectionId) => void }) {
  return (
    <>
      <div className="dashboard-heading">
        <div>
          <p className="dashboard-eyebrow">SCHOOL ADMINISTRATION</p>
          <h1>Good day, {user.name.split(' ')[0]}</h1>
          <p>Here’s your school workspace at a glance.</p>
        </div>
        <div className="date-chip"><span className="date-dot" /> Admin workspace</div>
      </div>

      <section className="account-overview" aria-label="Administrator account">
        <div className="overview-copy">
          <span className="overview-icon"><ShieldTick size={23} color="currentColor" variant="Linear" /></span>
          <div>
            <p className="overview-kicker">ADMINISTRATOR ACCOUNT</p>
            <h2>Your workspace is ready</h2>
            <p>Signed in as {user.email}. You have administrator access to SMIS-MW.</p>
          </div>
        </div>
        <span className="active-badge"><span /> Active session</span>
      </section>

      <div className="section-title-row">
        <div><h2>School management</h2><p>Choose an area to continue setting up your workspace.</p></div>
      </div>
      <div className="module-grid">
        {sections.filter((section) => ['schools', 'students', 'staff', 'classes', 'academics'].includes(section.id)).map((section, index) => (
          <button className="module-card" key={section.id} onClick={() => onOpenSection(section.id)} type="button">
            <span className={`module-icon module-icon-${index + 1}`}><section.icon size={21} color="currentColor" variant="Linear" /></span>
            <span className="module-card-copy">
              <strong>{section.label}</strong>
              <small>
                {section.id === 'schools'
                  ? 'Manage school profiles and campuses'
                  : section.id === 'staff'
                    ? 'Manage teachers and school staff'
                    : section.id === 'academics'
                      ? 'Manage academic years and school calendars'
                    : 'Management tools coming soon'}
              </small>
            </span>
            <span className="module-arrow" aria-hidden="true"><ArrowRight2 size={17} color="currentColor" variant="Linear" /></span>
          </button>
        ))}
      </div>

      <section className="activity-panel">
        <div className="activity-heading"><div><h2>Recent activity</h2><p>Updates from across your school</p></div><span className="activity-label">LIVE FEED</span></div>
        <div className="empty-activity">
          <span className="empty-activity-icon"><Activity size={19} color="currentColor" variant="Linear" /></span>
          <div><strong>No activity to show yet</strong><p>Activity will appear here when school management modules are connected.</p></div>
        </div>
      </section>
    </>
  )
}

function ModulePlaceholder({ title }: { title: string }) {
  return (
    <section className="module-placeholder">
      <p className="dashboard-eyebrow">SCHOOL ADMINISTRATION</p>
      <h1>{title}</h1>
      <p className="module-placeholder-intro">The {title.toLowerCase()} workspace is ready for its next step.</p>
      <div className="module-placeholder-card">
        <span className="placeholder-icon"><Setting2 size={22} color="currentColor" variant="Linear" /></span>
        <h2>Connect {title.toLowerCase()} management</h2>
        <p>This area needs its data tables and backend endpoints before it can display or manage school records.</p>
        <span className="coming-soon-badge">IN DEVELOPMENT</span>
      </div>
    </section>
  )
}

export function AccessDenied({ user, onSignOut }: DashboardProps) {
  return (
    <main className="access-denied-page">
      <section className="access-denied-card">
        <a className="admin-brand access-brand" href="/" aria-label="SMIS-MW home"><BrandMark /><BrandName /></a>
        <span className="access-lock"><Warning2 size={22} color="currentColor" variant="Linear" /></span>
        <p className="dashboard-eyebrow">ACCOUNT ACCESS</p>
        <h1>Administrator access required</h1>
        <p>You’re signed in as <strong>{user.name}</strong> with the <strong>{user.role}</strong> role. This workspace is for school administrators.</p>
        <button className="access-signout" onClick={() => void onSignOut()} type="button">Sign out</button>
      </section>
    </main>
  )
}

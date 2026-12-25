import { useEffect, useRef, useState } from 'react'
import {
  Activity,
  ArrowDown2,
  ArrowRight2,
  Award,
  Book1,
  BookSaved,
  Buildings2,
  Calendar,
  Chart,
  ClipboardText,
  HamburgerMenu,
  Home2,
  People,
  Setting2,
  ShieldTick,
  Teacher,
  UserTick,
  Warning2,
} from 'iconsax-reactjs'
import { isSystemAdministrator, isWorkspaceAdmin, type AuthenticatedUser } from '../../services/authService'
import { schoolModeLabel, setSchoolMode, type SchoolMode } from '../../services/schoolMode'
import { useSchoolMode } from '../../services/useSchoolMode'
import { BrandMark, BrandName } from '../branding/Brand'
import { ActivityAlertProvider } from '../ui/ActivityAlert'
import { SchoolsSection } from './SchoolsSection'
import { StudentsSection } from './StudentsSection'
import { StaffSection } from './StaffSection'
import { SubjectsSection } from './SubjectsSection'
import { SubjectTeachersSection } from './SubjectTeachersSection'
import { GradingKeySection } from './GradingKeySection'
import { MarksEntrySection } from './MarksEntrySection'
import { ResultsSection } from './ResultsSection'
import { AcademicsSection } from './AcademicsSection'
import { ActivityLogSection } from './ActivityLogSection'
import { AccountPanel } from './AccountPanel'
import { SettingsSection } from './SettingsSection'
import { listSchools, type SchoolRecord } from '../../services/schoolService'
import { listStudents, type StudentRecord } from '../../services/studentService'
import { listStaff, type StaffRecord } from '../../services/staffService'
import './Dashboard.css'

type SectionId =
  | 'dashboard'
  | 'schools'
  | 'students'
  | 'staff'
  | 'subject-teachers'
  | 'academic-years'
  | 'subjects'
  | 'grading-key'
  | 'results'
  | 'marks-entry'
  | 'settings'
  | 'activity-log'

type IconComponent = typeof Home2

type NavItem = {
  id: SectionId
  label: string
  icon: IconComponent
  children?: { id: SectionId; label: string; icon: IconComponent }[]
}

const navItems: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: Home2 },
  { id: 'schools', label: 'Schools', icon: Buildings2 },
  { id: 'students', label: 'Students', icon: People },
  { id: 'staff', label: 'Staff', icon: Teacher },
  {
    id: 'academic-years',
    label: 'Academics',
    icon: Book1,
    children: [
      { id: 'subject-teachers', label: 'Subject Teachers', icon: UserTick },
      { id: 'academic-years', label: 'Academic Years', icon: Calendar },
      { id: 'subjects', label: 'Subjects', icon: BookSaved },
      { id: 'grading-key', label: 'Grading Key', icon: Award },
    ],
  },
  { id: 'marks-entry', label: 'Enter Marks', icon: ClipboardText },
  { id: 'results', label: 'Results', icon: Chart },
  { id: 'settings', label: 'Settings', icon: Setting2 },
  { id: 'activity-log', label: 'Activity Log', icon: Activity },
]

const academicsChildIds = new Set<SectionId>(['subject-teachers', 'academic-years', 'subjects', 'grading-key'])

function findActiveLabel(activeSection: SectionId): string {
  for (const item of navItems) {
    if (item.id === activeSection && !item.children) return item.label
    if (item.children) {
      const child = item.children.find((c) => c.id === activeSection)
      if (child) return child.label
    }
  }
  return 'Dashboard'
}

function isSectionId(value: string | null): value is SectionId {
  return value !== null && navItems.some((item) => item.id === value || item.children?.some((child) => child.id === value))
}

function canOpenSection(user: AuthenticatedUser, section: SectionId): boolean {
  if (section === 'activity-log' || section === 'settings') return isSystemAdministrator(user)
  if (isWorkspaceAdmin(user)) return true
  return section === 'dashboard' || section === 'marks-entry' || section === 'results'
}

function getInitialSection(user: AuthenticatedUser): SectionId {
  const requested = new URLSearchParams(window.location.search).get('section')
  return isSectionId(requested) && canOpenSection(user, requested) ? requested : 'dashboard'
}

interface DashboardProps {
  user: AuthenticatedUser
  onSignOut: () => Promise<void>
  onUserUpdated: (user: AuthenticatedUser) => void
}

export function Dashboard({ user, onSignOut, onUserUpdated }: DashboardProps) {
  const isAdmin = isWorkspaceAdmin(user)
  const visibleNavItems = isAdmin
    ? navItems.filter((item) => !['activity-log', 'settings'].includes(item.id) || isSystemAdministrator(user))
    : navItems.filter((item) => item.id === 'dashboard' || item.id === 'marks-entry' || item.id === 'results')
  const schoolMode = useSchoolMode()
  const [activeSection, setActiveSection] = useState<SectionId>(() => getInitialSection(user))
  const [menuOpen, setMenuOpen] = useState(false)
  const [academicsOpen, setAcademicsOpen] = useState(true)
  const [accountMenuOpen, setAccountMenuOpen] = useState(false)
  const [accountPanelOpen, setAccountPanelOpen] = useState(!user.phone?.trim())
  const [accountDialog, setAccountDialog] = useState<'about' | null>(null)
  const accountMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!accountMenuOpen && !accountDialog && !accountPanelOpen) return
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(event.target as Node)) {
        setAccountMenuOpen(false)
      }
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAccountMenuOpen(false)
        setAccountDialog(null)
        if (user.phone?.trim()) setAccountPanelOpen(false)
      }
    }
    document.addEventListener('mousedown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [accountMenuOpen, accountDialog, accountPanelOpen, user.phone])

  const activeLabel = findActiveLabel(activeSection)

  useEffect(() => {
    document.title = `${activeLabel} | SMIS-MW`
  }, [activeLabel])

  const openSection = (section: SectionId) => {
    if (!canOpenSection(user, section)) return
    setActiveSection(section)
    const url = new URL(window.location.href)
    url.searchParams.set('section', section)
    window.history.replaceState(null, '', url)
    setMenuOpen(false)
    if (academicsChildIds.has(section)) setAcademicsOpen(true)
  }

  return (
    <ActivityAlertProvider>
      <main className="admin-shell">
        <aside className={`admin-sidebar${menuOpen ? ' is-open' : ''}`}>
          <a className="admin-brand" href="/" aria-label="SMIS-MW home"><BrandMark /><BrandName /></a>
          <div className="sidebar-label">WORKSPACE</div>
          <nav className="admin-nav" aria-label="Workspace navigation">
            {visibleNavItems.map((item) => {
              if (item.children) {
                const isGroupActive = academicsChildIds.has(activeSection)
                return (
                  <div className="nav-group" key={item.label}>
                    <button
                      aria-expanded={academicsOpen}
                      className={`admin-nav-item nav-group-toggle${isGroupActive ? ' is-active' : ''}`}
                      onClick={() => setAcademicsOpen((open) => !open)}
                      type="button"
                    >
                      <span className="nav-glyph" aria-hidden="true"><item.icon size={19} color="currentColor" variant="Linear" /></span>
                      {item.label}
                      <span className={`nav-caret${academicsOpen ? ' is-open' : ''}`} aria-hidden="true">
                        <ArrowDown2 size={15} color="currentColor" variant="Linear" />
                      </span>
                    </button>
                    {academicsOpen && (
                      <div className="nav-submenu">
                        {item.children.map((child) => (
                          <button
                            aria-current={activeSection === child.id ? 'page' : undefined}
                            className={`admin-nav-item nav-subitem${activeSection === child.id ? ' is-active' : ''}`}
                            key={child.id}
                            onClick={() => openSection(child.id)}
                            type="button"
                          >
                            <span className="nav-glyph" aria-hidden="true"><child.icon size={17} color="currentColor" variant="Linear" /></span>
                            {child.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )
              }

              return (
                <button
                  aria-current={activeSection === item.id ? 'page' : undefined}
                  className={`admin-nav-item${activeSection === item.id ? ' is-active' : ''}`}
                  key={item.id}
                  onClick={() => openSection(item.id)}
                  type="button"
                >
                  <span className="nav-glyph" aria-hidden="true"><item.icon size={19} color="currentColor" variant="Linear" /></span>
                  {item.label}
                </button>
              )
            })}
          </nav>
          <div className="sidebar-bottom">
            <div className="sidebar-status"><span />{schoolModeLabel(schoolMode)} mode</div>
            <button className="sidebar-signout" onClick={() => void onSignOut()} type="button">Sign out</button>
          </div>
        </aside>

        <section className="admin-main">
          <header className="admin-topbar">
            <button className="menu-toggle" aria-label="Toggle navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)} type="button"><HamburgerMenu size={22} color="currentColor" variant="Linear" /></button>
            <div className="breadcrumbs"><span>Workspace</span><span>/</span><strong>{activeLabel}</strong></div>
            <div className="topbar-actions">
              <div className="mode-switch" aria-label="School mode">
                <span className="mode-switch-label">Mode</span>
                <div className="mode-switch-buttons" role="group" aria-label="Select school mode">
                  {(['day', 'open'] as SchoolMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      aria-label={schoolModeLabel(mode)}
                      className={`mode-switch-btn${schoolMode === mode ? ' is-active' : ''}`}
                      aria-pressed={schoolMode === mode}
                      onClick={() => setSchoolMode(mode)}
                    >
                      <span className="mode-label-full">{schoolModeLabel(mode)}</span>
                      <span className="mode-label-short">{mode === 'open' ? 'Open' : 'Day'}</span>
                    </button>
                  ))}
                </div>
              </div>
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
                    <button role="menuitem" onClick={() => { setAccountMenuOpen(false); setAccountPanelOpen(true) }} type="button">Profile &amp; security</button>
                    <button role="menuitem" onClick={() => { setAccountMenuOpen(false); setAccountDialog('about') }} type="button">About</button>
                    <button className="account-logout" role="menuitem" onClick={() => { setAccountMenuOpen(false); void onSignOut() }} type="button">Logout</button>
                  </div>
                )}
              </div>
            </div>
          </header>

          <div className="admin-content" key={schoolMode}>
            {activeSection === 'dashboard' ? (
              <Overview user={user} onOpenSection={openSection} schoolMode={schoolMode} />
            ) : activeSection === 'marks-entry' ? (
              <MarksEntrySection user={user} />
            ) : activeSection === 'results' ? (
              <ResultsSection />
            ) : !isAdmin ? (
              <Overview user={user} onOpenSection={openSection} schoolMode={schoolMode} />
            ) : activeSection === 'schools' ? (
              <SchoolsSection canManageSchools={user.role.trim().toLowerCase() !== 'school_admin'} isSystemAdmin={isSystemAdministrator(user)} />
            ) : activeSection === 'staff' ? (
              <StaffSection
                allowAdminRoles={user.role.trim().toLowerCase() !== 'school_admin'}
                lockedSchoolId={user.role.trim().toLowerCase() === 'school_admin' ? (user.school_id ?? null) : null}
              />
            ) : activeSection === 'students' ? (
              <StudentsSection
                isSchoolLocked={user.role.trim().toLowerCase() === 'school_admin'}
                lockedSchoolId={user.role.trim().toLowerCase() === 'school_admin' ? (user.school_id ?? null) : null}
              />
            ) : activeSection === 'subject-teachers' ? (
              <SubjectTeachersSection user={user} />
            ) : activeSection === 'academic-years' ? (
              <AcademicsSection user={user} />
            ) : activeSection === 'subjects' ? (
              <SubjectsSection isSystemAdmin={isSystemAdministrator(user)} />
            ) : activeSection === 'grading-key' ? (
              <GradingKeySection
                isSchoolLocked={user.role.trim().toLowerCase() === 'school_admin'}
                lockedSchoolId={user.role.trim().toLowerCase() === 'school_admin' ? (user.school_id ?? null) : null}
              />
            ) : activeSection === 'activity-log' && isSystemAdministrator(user) ? (
              <ActivityLogSection />
            ) : activeSection === 'settings' && isSystemAdministrator(user) ? (
              <SettingsSection />
            ) : (
              <ModulePlaceholder title="Settings" description="Configure workspace preferences and system options." />
            )}
            <footer className="admin-footer">Ac {new Date().getFullYear()} SMIS-MW <span>School Management Information System</span></footer>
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
                <h2 id="account-dialog-title">About SMIS-MW</h2>
                <button aria-label="Close dialog" onClick={() => setAccountDialog(null)} type="button">A-</button>
              </div>
              <p className="account-about-copy">SMIS-MW is the School Management Information System for managing school administration and staff records.</p>
            </section>
          </div>
        )}
      {accountPanelOpen && <AccountPanel onClose={() => setAccountPanelOpen(false)} onSignOut={onSignOut} onUserUpdated={onUserUpdated} requiredPhone={!user.phone?.trim()} user={user} />}
      </main>
    </ActivityAlertProvider>
  )
}

function Overview({ user, onOpenSection, schoolMode }: { user: AuthenticatedUser; onOpenSection: (section: SectionId) => void; schoolMode: SchoolMode }) {
  const isAdmin = isWorkspaceAdmin(user)
  const isSystemAdmin = isSystemAdministrator(user)
  const isSchoolAdmin = user.role.trim().toLowerCase() === 'school_admin'
  const [summary, setSummary] = useState<{
    schools: SchoolRecord[] | null
    students: StudentRecord[] | null
    staff: StaffRecord[] | null
  } | null>(null)

  useEffect(() => {
    if (!isAdmin) return
    let cancelled = false
    void Promise.allSettled([listSchools(), listStudents(schoolMode), listStaff()]).then(([schools, students, staff]) => {
      if (cancelled) return
      setSummary({
        schools: schools.status === 'fulfilled' ? schools.value : null,
        students: students.status === 'fulfilled' ? students.value : null,
        staff: staff.status === 'fulfilled' ? staff.value : null,
      })
    })
    return () => { cancelled = true }
  }, [isAdmin, schoolMode])

  const school = summary?.schools?.[0]
  const overviewCards = isSystemAdmin
    ? [
      { id: 'schools' as SectionId, label: 'Schools', icon: Buildings2, description: 'Manage institutions across the system' },
      { id: 'students' as SectionId, label: 'Students', icon: People, description: 'Review student records system-wide' },
      { id: 'staff' as SectionId, label: 'Staff', icon: Teacher, description: 'Manage administrators and school staff' },
      { id: 'academic-years' as SectionId, label: 'Academics', icon: Book1, description: 'Configure shared academic settings' },
      { id: 'activity-log' as SectionId, label: 'Activity Log', icon: Activity, description: 'Review recent system-wide changes' },
      { id: 'marks-entry' as SectionId, label: 'Enter Marks', icon: ClipboardText, description: 'Record marks for assigned classes' },
      { id: 'results' as SectionId, label: 'Results', icon: Chart, description: 'Review mark entry progress across schools' },
    ]
    : isSchoolAdmin
      ? [
        { id: 'schools' as SectionId, label: 'My School', icon: Buildings2, description: school?.name ?? 'View your assigned school profile' },
        { id: 'students' as SectionId, label: 'Enrolment', icon: People, description: 'Manage learners at your school' },
        { id: 'staff' as SectionId, label: 'School Staff', icon: Teacher, description: 'View and manage your school team' },
        { id: 'academic-years' as SectionId, label: 'School Academics', icon: Book1, description: 'Manage your school year and subjects' },
        { id: 'marks-entry' as SectionId, label: 'Enter Marks', icon: ClipboardText, description: 'Record marks for your school classes' },
        { id: 'results' as SectionId, label: 'School Results', icon: Chart, description: 'Review results and school progress' },
      ]
      : [
        { id: 'marks-entry' as SectionId, label: 'Enter Marks', icon: ClipboardText, description: 'Enter marks for your assigned subjects' },
        { id: 'results' as SectionId, label: 'Results', icon: Chart, description: 'Review progress for assigned results' },
      ]
  return (
    <>
      <div className="dashboard-heading">
        <div>
          <p className="dashboard-eyebrow">{isSystemAdmin ? 'SYSTEM ADMINISTRATION' : isSchoolAdmin ? 'SCHOOL WORKSPACE' : 'SCHOOL ADMINISTRATION'}</p>
          <h1>Good day, {user.name.split(' ')[0]}</h1>
          <p>{isSystemAdmin ? 'Here is the system-wide picture at a glance.' : isSchoolAdmin ? `Here is ${school?.name ?? 'your school'} at a glance.` : 'Here is your teaching workspace at a glance.'}</p>
        </div>
        <div className="date-chip"><span className="date-dot" /> {schoolModeLabel(schoolMode)}</div>
      </div>

      <section className="account-overview" aria-label="Account overview">
        <div className="overview-copy">
          <span className="overview-icon"><ShieldTick size={23} color="currentColor" variant="Linear" /></span>
          <div>
            <h2>{isSystemAdmin ? 'System overview' : isSchoolAdmin ? (school?.name ?? 'School overview') : 'Your workspace is ready'}</h2>
          </div>
        </div>
      </section>

      {isAdmin && <section className="overview-metrics" aria-label={isSystemAdmin ? 'System summary' : 'School summary'}>
        {isSystemAdmin ? <>
          <MetricCard label="REGISTERED SCHOOLS" value={summary?.schools?.length ?? '—'} hint={`${summary?.schools?.filter((item) => item.status === 'Active').length ?? '—'} active`} />
          <MetricCard label="STUDENTS" value={summary?.students?.length ?? '—'} hint="Across all schools" />
          <MetricCard label="SCHOOL STAFF" value={summary?.staff?.length ?? '—'} hint="Across all schools" />
        </> : <>
          <MetricCard label="ENROLLED LEARNERS" value={summary?.students?.length ?? '—'} hint={school?.name ?? 'Assigned school'} />
          <MetricCard label="ACTIVE LEARNERS" value={summary?.students?.filter((item) => item.status === 'Active').length ?? '—'} hint="Currently enrolled" />
          <MetricCard label="SCHOOL STAFF" value={summary?.staff?.length ?? '—'} hint="Assigned to your school" />
        </>}
      </section>}

      <div className="section-title-row">
        <div><h2>{isSystemAdmin ? 'System management' : isSchoolAdmin ? 'Your school' : 'Teaching workspace'}</h2><p>{isSystemAdmin ? 'Manage platform-wide data and review school activity.' : isSchoolAdmin ? 'Open an area to manage daily school operations.' : 'Choose an area to continue your teaching work.'}</p></div>
      </div>
      <div className="module-grid">
        {overviewCards.map((section, index) => (
          <button className="module-card" key={section.id} onClick={() => onOpenSection(section.id)} type="button">
            <span className={`module-icon module-icon-${(index % 4) + 1}`}><section.icon size={21} color="currentColor" variant="Linear" /></span>
            <span className="module-card-copy">
              <strong>{section.label}</strong>
              <small>{section.description}</small>
            </span>
            <span className="module-arrow" aria-hidden="true"><ArrowRight2 size={17} color="currentColor" variant="Linear" /></span>
          </button>
        ))}
      </div>

      {isAdmin && <section className="activity-panel">
        <div className="activity-heading"><div><h2>{isSystemAdmin ? 'System oversight' : 'School operations'}</h2><p>{isSystemAdmin ? 'Use the activity log to review changes across all schools.' : 'Your dashboard counts reflect your assigned school only.'}</p></div>{isSystemAdmin && <button className="activity-label activity-label-button" onClick={() => onOpenSection('activity-log')} type="button">VIEW ACTIVITY LOG</button>}</div>
        <div className="empty-activity">
          <span className="empty-activity-icon"><Activity size={19} color="currentColor" variant="Linear" /></span>
          <div><strong>{isSystemAdmin ? 'System activity is available' : 'School data is scoped to your account'}</strong><p>{isSystemAdmin ? 'Open the activity log to see recent sign-ins and recorded system changes.' : 'Students, staff, and school details shown here belong to your assigned school.'}</p></div>
        </div>
      </section>}
    </>
  )
}

function MetricCard({ label, value, hint }: { label: string; value: string | number; hint: string }) {
  return <article className="overview-metric-card"><span>{label}</span><strong>{value}</strong><small>{hint}</small></article>
}

function ModulePlaceholder({ title, description }: { title: string; description: string }) {
  return (
    <section className="module-placeholder">
      <p className="dashboard-eyebrow">SCHOOL ADMINISTRATION</p>
      <h1>{title}</h1>
      <p className="module-placeholder-intro">{description}</p>
      <div className="module-placeholder-card">
        <span className="placeholder-icon"><Setting2 size={22} color="currentColor" variant="Linear" /></span>
        <h2>{title} workspace</h2>
        <p>This module is part of the SMIS-MW system plan and will be connected next.</p>
        <span className="coming-soon-badge">IN DEVELOPMENT</span>
      </div>
    </section>
  )
}

export function AccessDenied({ user, onSignOut }: Pick<DashboardProps, 'user' | 'onSignOut'>) {
  return (
    <main className="access-denied-page">
      <section className="access-denied-card">
        <a className="admin-brand access-brand" href="/" aria-label="SMIS-MW home"><BrandMark /><BrandName /></a>
        <span className="access-lock"><Warning2 size={22} color="currentColor" variant="Linear" /></span>
        <p className="dashboard-eyebrow">ACCOUNT ACCESS</p>
        <h1>Access not available</h1>
        <p>You are signed in as <strong>{user.name}</strong> with the <strong>{user.role}</strong> role. Your account does not have access to this workspace yet.</p>
        <button className="access-signout" onClick={() => void onSignOut()} type="button">Sign out</button>
      </section>
    </main>
  )
}

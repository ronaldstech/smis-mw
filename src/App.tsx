import { useEffect, useState } from 'react'
import './App.css'
import { AccessDenied, Dashboard } from './components/dashboard/Dashboard'
import { LoginForm } from './components/auth/LoginForm'
import { WelcomePanel } from './components/layout/WelcomePanel'
import { getCurrentUser, hasWorkspaceAccess, signOut, type AuthenticatedUser } from './services/authService'

function App() {
  const [user, setUser] = useState<AuthenticatedUser | null>(null)
  const [sessionChecked, setSessionChecked] = useState(false)

  useEffect(() => {
    let isMounted = true

    getCurrentUser()
      .then((currentUser) => {
        if (isMounted) setUser(currentUser)
      })
      .catch(() => {
        if (isMounted) setUser(null)
      })
      .finally(() => {
        if (isMounted) setSessionChecked(true)
      })

    return () => { isMounted = false }
  }, [])

  async function handleSignOut() {
    try {
      await signOut()
    } catch {
      // Clear the local view even if the server cannot be reached.
    }
    setUser(null)
  }

  if (!sessionChecked) {
    return <main className="session-loading" aria-label="Checking your sign-in"><span className="loading-spinner" /></main>
  }

  if (user && hasWorkspaceAccess(user)) {
    return <Dashboard user={user} onSignOut={handleSignOut} onUserUpdated={setUser} />
  }

  if (user) {
    return <AccessDenied user={user} onSignOut={handleSignOut} />
  }

  return (
    <main className="login-page">
      <WelcomePanel />
      <LoginForm onAuthenticated={setUser} />
    </main>
  )
}

export default App

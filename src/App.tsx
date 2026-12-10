import './App.css'
import { LoginForm } from './components/auth/LoginForm'
import { WelcomePanel } from './components/layout/WelcomePanel'

function App() {
  return (
    <main className="login-page">
      <WelcomePanel />
      <LoginForm />
    </main>
  )
}

export default App

import { useState } from 'react'
import * as api from './services/api'
import { Home, StaffAccess, StaffLogin, Registration } from './pages/Auth'
import PatientPortal from './pages/PatientPortal'
import AdminPortal from './pages/AdminPortal'
import DoctorPortal from './pages/DoctorPortal'

function App() {
  // App only manages navigation and the currently signed-in account.
  // Actual data and API requests live in pages/ and services/api.js.
  const [page, setPage] = useState('home')
  const [session, setSession] = useState(null)

  function navigate(nextPage) {
    setPage(nextPage)
    window.scrollTo(0, 0)
  }
  function login(role, account) {
    // Backend returned a real account → store it in memory → show its portal.
    setSession({ role, account })
    navigate('dashboard')
  }
  async function logout() {
    // Sign out button -> API logout -> server removes session -> show Home.
    try { await api.logout() }
    catch (error) { console.error('Server sign-out failed:', error.message) }
    finally {
      setSession(null)
      navigate('home')
    }
  }

  let screen
  if (session) {
    if (session.role === 'patient') screen = <PatientPortal patient={session.account}/>
    if (session.role === 'admin') screen = <AdminPortal admin={session.account}/>
    if (session.role === 'doctor') screen = <DoctorPortal doctor={session.account}/>
  } else if (page === 'staff') screen = <StaffAccess navigate={navigate}/>
  else if (page === 'admin-login' || page === 'doctor-login') screen = <StaffLogin
    key={page}
    role={page.split('-')[0]}
    navigate={navigate}
    onLogin={login}
  />
  else if (page === 'patient-register' || page === 'admin-register') screen = <Registration
    key={page}
    role={page.split('-')[0]}
    navigate={navigate}
    onLogin={login}
  />
  else screen = <Home onLogin={login} navigate={navigate}/>

  return (
    <div className="app">

    <header className="header">

      <div className="header-inner">

        <button className="brand" onClick={() => navigate(session ? 'dashboard' : 'home')}>

          <span className="brand-icon">✚</span>

          <span>Medi<span className="brand-accent">Guide</span><small>CONNECTED CARE</small></span>

        </button>

        {session ? (
            <div className="header-actions">

          <span className="role-label">{session.role} portal</span>

          <button className="secondary" onClick={logout}>Sign out</button>

        </div>
          ) : (
            <button className="secondary staff-link" onClick={() => navigate(page === 'home' ? 'staff' : 'home')}>

          {page === 'home' ? 'Admin / Doctor login ↗' : '← Patient home'}

        </button>
          )}

      </div>

    </header>

    <main className="main">
      {screen}
    </main>

    <footer>

      <span>© {new Date().getFullYear()} Medi Guide</span>

      <span>Healthcare, made more accessible.</span>

    </footer>

  </div>
  )
}
export default App

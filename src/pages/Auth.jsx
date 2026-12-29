import { useEffect,useState } from 'react'
import { ActionForm, Back, Field, TextField, Panel, Notice } from '../components/UI'
import * as api from '../services/api'

export function LoginForm({ role, onLogin, onRegister }) {
  const login = role === 'patient' ? api.loginPatient : role === 'admin' ? api.loginAdmin : api.loginDoctor
  // ActionForm.submit passes the form values to authenticate.
  async function authenticate(values) {
    // Form → API → database → returned account → App state → dashboard
    const data = await login({ email: values.email.trim().toLowerCase(), password: values.password })
    const account = data[role]
    if (!account || !account[`${role}_id`]) throw new Error('The server did not return a valid account.')
    onLogin(role, account)
    return data
  }
  return <div className="login-card">
    <div className="eyebrow">{role} access</div>
    <h2>Welcome back</h2>
    <p className="muted">Sign in to your {role} account.</p>

    <ActionForm action={authenticate} button="Sign in">
      <Field
        label="Email address"
        name="email"
        type="email"
        autoComplete="email"
        placeholder="Enter your email"
      />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        placeholder="Enter your password"
      />
    </ActionForm>

    {onRegister && <p className="account-prompt">Don't have an account? <button className="text-button" onClick={onRegister}>Register here</button></p>}

    {role === 'doctor' && <p className="muted small">Doctor accounts are created by hospital administrators.</p>}

  </div>
}
export function Home({ onLogin, navigate }) {
  return <>
    <section className="hero">
      <div className="hero-copy">
        <div className="eyebrow hero-tag"><span className="status-dot"/> YOUR HEALTH, SIMPLIFIED</div>
        <h1>Healthcare starts<br/>with <em>better access.</em></h1>
        <p>Find the right doctor, manage your appointments and keep your medical records together — all in one place.</p>
        <div className="hero-features">
          <div><span>01</span> Find your doctor</div>
          <div><span>02</span> Manage appointments</div>
          <div><span>03</span> Access health records</div>
        </div>
        <div className="hero-decoration" aria-hidden="true">✚</div>
      </div>
      <LoginForm
        role="patient"
        onLogin={onLogin}
        onRegister={() => navigate('patient-register')}
      />
    </section>

    <section className="home-bottom">
      <Panel title="Health awareness" description="Stay informed about disease awareness and prevention.">
        <Awareness/>
      </Panel>
      <Panel title="A connected care experience" description="Medi Guide connects patients with healthcare providers.">
        <div className="mini-grid">
          <div>
            <strong>Patients</strong>
            <p>Appointments and personal health records.</p>
          </div>
          <div>
            <strong>Providers</strong>
            <p>Care coordination and scheduling.</p>
          </div>
        </div>
      </Panel>
    </section>
  </>
}
function Awareness() {
  const [articles, setArticles] = useState([])
  const [message, setMessage] = useState('Loading awareness articles.....')
  async function load() {
    try {
      const data = await api.getAwareness()
      if (!Array.isArray(data)) throw new Error('Invalid awareness response.')
      setArticles(data)
      setMessage(data.length ? '' : 'No articles have been published.')
    } catch (err) { setMessage(err.message) }
  }
  useEffect(() => {
    load()
  },[])
  return <div className="awareness-empty">
    {message && <p>
      {message}
    </p>}
    {articles.map((article, i) => <div key={article.id || i}>
      <strong>
        {article.title}
      </strong>
      <p>
        {article.description}
      </p>
      {article.link && <a
        href={article.link}
        target="_blank"
        rel="noreferrer"
      >Read more</a>}
    </div>)}
  </div>
}
export function StaffAccess({ navigate }) {
  return <div className="auth-page">
    <Back onClick={() => navigate('home')}>Patient home</Back>
    <div className="page-heading">
      <div className="eyebrow">Provider portal</div>
      <h1>Healthcare professionals</h1>
      <p className="muted">Choose your role to access your dedicated workspace.</p>
    </div>
    <div className="staff-grid">
      {['admin','doctor'].map(role => <article className="panel role-card" key={role}>
        <div className="role-icon">
          {role === 'admin' ? '▦' : '✚'}
        </div>
        <h2>
          {role === 'admin' ? 'Hospital administrator' : 'Doctor'}
        </h2>
        <p className="muted">
          {role === 'admin' ? 'Register doctors, oversee appointments and publish awareness articles.' : 'Manage your schedule, patient visits and medical records.'}
        </p>
        <button className="primary" onClick={() => navigate(`${role}-login`)}>Continue as {role} →</button>
      </article>)}
    </div>
  </div>
}
export function StaffLogin({ role, navigate, onLogin }) {
  return <div className="auth-page narrow">
    <Back onClick={() => navigate('staff')}>Provider portal</Back>
    <LoginForm
      role={role}
      onLogin={onLogin}
      onRegister={role === 'admin' ? () => navigate('admin-register') : undefined}
    />
  </div>
}
export function Registration({ role, navigate, onLogin }) {
  const patient = role === 'patient'
  // ActionForm.submit -> register -> API POST -> database -> success or dashboard.
  async function register(values) {
    if (values.password !== values.confirm_password) throw new Error('Passwords do not match.')
    const { confirm_password, allergies, family_history, social_history, ...payload } = values
    if (patient) {
      payload.medical_history = [allergies && `Allergies: ${allergies}`, family_history && `Family history: ${family_history}`, social_history && `Social/lifestyle history: ${social_history}`].filter(Boolean)
      const data = await api.registerPatient(payload)
      if (!data.patient?.patient_id) throw new Error('The server did not return a patient account.')
      onLogin('patient', data.patient)
      return data
    }
    // Admin registration -> POST -> database -> return to staff login manually.
    const data = await api.registerAdmin(payload)
    return data
  }
  return <div className="auth-page narrow">
    <Back onClick={() => navigate(patient ? 'home' : 'admin-login')}>Back to login</Back>
    <div className="panel">
      <div className="eyebrow">{role} registration</div>
      <h1>Create your account</h1>
      <p className="muted">Enter your details to get started.</p>
      <ActionForm action={register} button="Create account">
        <Field
          label="Full name"
          name="name"
          autoComplete="name"
        />
        <Field
          label="Email address"
          name="email"
          type="email"
          autoComplete="email"
        />
        <div className="form-grid">
          <Field
            label="Password"
            name="password"
            type="password"
            autoComplete="new-password"
          />
          <Field
            label="Confirm password"
            name="confirm_password"
            type="password"
            autoComplete="new-password"
          />
        </div>
        {patient ? <>
          <Field label="Location" name="location"/>
          <h3>Medical history</h3>
          <TextField label="Allergies" name="allergies"/>
          <TextField label="Family history" name="family_history"/>
          <TextField label="Social and lifestyle history" name="social_history"/>
        </> : <>
          <Field label="Hospital name" name="hospital_name"/>
          <Field label="Hospital location" name="hospital_loc"/>
          <Field
            label="Administrator invitation code"
            name="invite_code"
            type="password"
          />
        </>}
      </ActionForm>
    </div>
  </div>
}

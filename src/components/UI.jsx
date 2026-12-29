import { useState } from 'react'

export function Field({ label, name, type = 'text', required = true, ...props }) {
  return <label className="field">
    <span>
      {label}
      {!required && <small> · optional</small>}
    </span>
    <input
      name={name}
      type={type}
      required={required}
      {...props}
    />
  </label>
}
export function TextField({ label, name, required = false, ...props }) {
  return <label className="field">
    <span>
      {label}
      {!required && <small> · optional</small>}
    </span>
    <textarea
      name={name}
      required={required}
      rows={3}
      {...props}
    />
  </label>
}
export function Notice({ children, error = false }) {
  return <p className={error ? 'notice error' : 'notice'} role={error ? 'alert' : 'status'}>
    {children}
  </p>
}
export function Empty({ title, children }) {
  return <div className="empty">
    <span className="empty-icon" aria-hidden="true">＋</span>
    <h3>
      {title}
    </h3>
    <p>
      {children}
    </p>
  </div>
}
export function Panel({ title, description, children }) {
  return <section className="panel">
    <h2>
      {title}
    </h2>
    {description && <p className="muted">
      {description}
    </p>}
    {children}
  </section>
}
// Button click -> submit(event) -> collect form values -> await action(values)
// -> API POST -> SQL -> JSON -> show success or error.
export function ActionForm({ action, children, button = 'Submit', transform = values => values, onSuccess }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  async function submit(event) {
    event.preventDefault()
    setError(''); setMessage(''); setBusy(true)
    try {
      // Read every input by its name (e.g. email, password).
      const values = Object.fromEntries(new FormData(event.currentTarget))
      const result = await action(transform(values))
      setMessage(result?.message || 'Request completed.')
      onSuccess?.(result)
    } catch (err) { setError(err.message || 'Something went wrong.') }
    finally { setBusy(false) }
  }
  return <form onSubmit={submit} className="form">
    {children}
    {error && <Notice error>
      {error}
    </Notice>}
    {message && <Notice>
      {message}
    </Notice>}
    <button className="primary" disabled={busy}>
      {busy ? 'Please wait…' : button}
    </button>
  </form>
}
export function PageHeading({ eyebrow, title, description }) {
  return <div className="page-heading">
    <div className="eyebrow">
      {eyebrow}
    </div>
    <h1>
      {title}
    </h1>
    <p className="muted">
      {description}
    </p>
  </div>
}
export function Back({ onClick, children = 'Back' }) {
  return <button
    className="text-button back"
    type="button"
    onClick={onClick}
  >← {children}</button>
}

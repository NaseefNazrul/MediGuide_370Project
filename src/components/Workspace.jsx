import { useEffect, useState } from 'react'
import { Empty, Notice, Panel, PageHeading } from './UI'

export function Workspace({ role, name, tabs, active, onChange, children }) {
  return <div className="workspace">
    <aside className="sidebar">
      <div className="profile">
        <span className="avatar">
          {name?.[0]?.toUpperCase() || '+'}
        </span>
        <div>
          <strong>
            {name || role}
          </strong>
          <small>{role} workspace</small>
        </div>
      </div>
      <nav aria-label={`${role} navigation`}>
        {tabs.map(([id, label]) => <button
          key={id}
          className={active === id ? 'nav-item active' : 'nav-item'}
          onClick={() => onChange(id)}
          aria-current={active === id ? 'page' : undefined}
        >
          <span>
            {label}
          </span>
          <span>›</span>
        </button>)}
      </nav>
    </aside>
    <div className="workspace-main">
      {children}
    </div>
  </div>
}
export function Overview({ role, name, cards, onChange, children }) {
  return <>
    <PageHeading
      eyebrow={`${role} portal`}
      title={`Welcome, ${name || role}`}
      description="Your care workspace, organized in one place."
    />
    <div className="overview-grid">
      {cards.map(([id, label, detail]) => <button
        className="overview-card"
        key={id}
        onClick={() => onChange(id)}
      >
        <span className="card-symbol">✚</span>
        <strong>
          {label}
        </strong>
        <span>
          {detail}
        </span>
        <b>Open →</b>
      </button>)}
    </div>
    {children}
  </>
}
// Reusable read-only list shell. A real fetch must return records (an array).
export function Records({ title, description, load, render, empty = 'No records found.' }) {
  const [records, setRecords] = useState([])
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  useEffect(() => {
    let alive = true
    setStatus('loading'); setError(''); setRecords([])
    // React calls this effect when the page opens or the load function changes.
    // await load() -> api.js GET -> Express -> SQL -> array -> setRecords -> render.
    async function loadRecords() {
      try {
        const data = await load()
        if (!Array.isArray(data)) throw new Error('Expected a list from the backend.')
        if (alive) {
          setRecords(data)
          setStatus('ready')
        }
      } catch (err) {
        if (alive) {
          setError(err.message)
          setStatus('error')
        }
      }
    }
    loadRecords()
    return () => { alive = false }
  }, [load])
  return <Panel title={title} description={description}>
    {status === 'loading' ? <p className="muted">Loading…</p> : status === 'error' ? <Notice error>
      {error}
    </Notice> : records.length ? <div className="record-list">
      {records.map(render)}
    </div> : <Empty title={empty}>Records will appear here when available.</Empty>}
  </Panel>
}
export function RecordCard({ title, detail, children }) {
  return <article className="record">
    <div>
      <strong>
        {title}
      </strong>
      {detail && <p className="muted">
        {detail}
      </p>}
    </div>
    {children}
  </article>
}

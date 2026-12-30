import { useCallback, useEffect, useState } from 'react'
import { ActionForm, Back, Empty, Field, Notice, PageHeading, Panel, TextField } from '../components/UI'
import { Workspace, Overview, Records, RecordCard } from '../components/Workspace'
import * as api from '../services/api'

const tabs = [['overview','Overview'],['search','Find a doctor'],['symptoms','Symptom guidance'],['appointments','Appointments'],['prescriptions','Prescriptions'],['labs','Lab results'],['reviews','Doctor ratings'],['notifications','Notifications'],['profile','My profile']]
const cards = [['search','Find a doctor','Search by name or specialization'],['appointments','Appointments','View, cancel or reschedule visits'],['prescriptions','Digital prescriptions','Access your prescribed medicines'],['labs','Lab results','View your medical reports'],['reviews','Rate a doctor','Review a completed visit']]

export default function PatientPortal({ patient }) {
  const [tab, setTab] = useState('overview')
  const patientId = patient.patient_id
  // These functions load the signed-in patient’s own records from the server.
  const appointments = useCallback(() => api.getPatientAppointments(), [patientId])
  const prescriptions = useCallback(() => api.getPrescriptions(), [patientId])
  const labs = useCallback(() => api.getLabResults(), [patientId])
  const notifications = useCallback(() => api.getNotifications(), [patientId])
  const eligibleReviews = useCallback(() => api.getEligibleReviews(), [patientId])
  const [revision, setRevision] = useState(0)
  const refresh = () => setRevision(n => n + 1)
  const [reviewedDoctors, setReviewedDoctors] = useState([])
  const [reviewedAppointments, setReviewedAppointments] = useState([])

  let content
  // Workspace navigation calls setTab; React renders the matching page below.
  if (tab === 'overview') content = <Overview
    role="Patient"
    name={patient.name}
    cards={cards}
    onChange={setTab}
  >
    <div className="two-col">
    </div>
  </Overview>
  if (tab === 'search') content = <SearchDoctor patient={patient}/>
  if (tab === 'symptoms') content = <>
    <PageHeading
      eyebrow="Find care"
      title="Symptom guidance"
      description="Request suggested doctors based on your symptoms."
    />
    <SymptomGuidance patient={patient}/>
  </>
  if (tab === 'appointments') content = <>
    <PageHeading
      eyebrow="My care"
      title="Appointments"
      description="Manage your booked visits."
    />
    <Records
      key={revision}
      title="Your appointments"
      load={appointments}
      render={a => <RecordCard
        key={a.appointment_id}
        title={a.doctor_name || 'Appointment'}
        detail={`${a.date || ''} ${a.time || ''} · ${a.status || ''}`}
      >
        <AppointmentActions appointment={a} onSuccess={refresh}/>
      </RecordCard>}
    />
  </>
  if (tab === 'prescriptions') content = <>
    <PageHeading
      eyebrow="Medical records"
      title="Digital prescriptions"
      description="Your prescriptions from healthcare providers."
    />
    <Records
      key="prescriptions"
      title="Prescriptions"
      load={prescriptions}
      render={r => <RecordCard
        key={r.prescription_id}
        title={r.doctor_name}
        detail={r.instruction}
      >
        <ul>
          {(r.medicines || []).map(m => <li key={m.medicine_name}>{m.medicine_name} — {m.dosage}</li>)}
        </ul>
        {r.follow_up_date && <p>Follow-up: {r.follow_up_date}</p>}
        <button
          className="secondary"
          onClick={() => downloadText(
            'prescription-' + r.prescription_id,
            [
              r.doctor_name,
              r.instruction,
              ...(r.medicines || []).map(m => m.medicine_name + ' — ' + m.dosage),
              r.follow_up_date || ''
            ].join('\n')
          )}
        >
          Download
        </button>
      </RecordCard>}
    />
  </>
  if (tab === 'labs') content = <>
    <PageHeading
      eyebrow="Medical records"
      title="Lab results"
      description="Your laboratory records."
    />
    <Records
      title="Lab tests"
      load={labs}
      render={r => <RecordCard
        key={r.test_id}
        title={r.test_type}
        detail={r.status + ' · ' + r.doctor_name}
      >
        <p>
          {r.result || 'Awaiting result'}
        </p>
        {r.result && <button className="secondary" onClick={() => downloadText('lab-'+r.test_id,r.test_type+'\n'+r.result)}>Download</button>}
      </RecordCard>}
    />
  </>
  if (tab === 'reviews') content = <>
    <PageHeading
      eyebrow="Your feedback"
      title="Doctor ratings"
      description="Rate doctors after a completed appointment."
    />
    <Records
      key="reviews"
      title="Eligible visits"
      load={eligibleReviews}
      render={r => <RecordCard
        key={r.appointment_id}
        title={r.doctor_name || 'Doctor'}
        detail={r.date}
      >
        {reviewedAppointments.includes(r.appointment_id) ? (
          <Notice>Thank you for the review.</Notice>
        ) : (
          <ActionForm
            action={api.rateDoctor}
            transform={v => ({
              appointment_id: r.appointment_id,
              doctor_id: r.doctor_id,
              patient_id: patientId,
              rating_score: Number(v.rating_score),
              review_comment: v.review_comment || null
            })}
            button="Submit review"
            onSuccess={() => setReviewedAppointments(prev => [...prev, r.appointment_id])}
          >
            <label className="field">
              <span>Rating</span>
              <select
                name="rating_score"
                required
                defaultValue=""
              >
                <option value="" disabled>Select rating</option>
                {[1,2,3,4,5].map(n => <option key={n} value={n}>{n} / 5</option>)}
              </select>
            </label>
            <TextField label="Comment" name="review_comment"/>
          </ActionForm>
        )}
      </RecordCard>}
    />
  </>
  if (tab === 'notifications') content = <>
    <PageHeading
      eyebrow="Updates"
      title="Notifications"
      description="Important appointment and follow-up messages."
    />
    <Records
      title="Inbox"
      load={notifications}
      render={(r,i) => <RecordCard
        key={r.id || i}
        title={r.title || 'Notification'}
        detail={r.message}
      />}
    />
  </>

  if (tab === 'profile') content = <>
    <PageHeading
      eyebrow="Account"
      title="My profile"
      description="Information returned by your existing patient backend."
    />
    <Panel title="Personal information">
      <dl className="details">
        <dt>Name</dt>
        <dd>
          {patient.name}
        </dd>
        <dt>Email</dt>
        <dd>
          {patient.email}
        </dd>
        <dt>Location</dt>
        <dd>
          {patient.location || 'Not provided'}
        </dd>
        <dt>Patient ID</dt>
        <dd>
          {patientId}
        </dd>
      </dl>
      <h3>Medical history</h3>
      <p>
        {patient.medical_history?.join('; ') || 'None recorded'}
      </p>
    </Panel>
  </>
  return <Workspace
    role="Patient"
    name={patient.name}
    tabs={tabs}
    active={tab}
    onChange={setTab}
  >
    {content}
  </Workspace>
}

function SearchDoctor({ patient }) {
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [doctors, setDoctors] = useState([])
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(null)
  const [reload, setReload] = useState(0)
  useEffect(() => {
    let active = true
    setStatus('loading'); setDoctors([]); setError('')
    // Search field → api.getDoctors → Express SQL SELECT → real database rows.
    async function loadDoctors() {
      try {
        const data = await api.getDoctors(query)
        if (!Array.isArray(data)) throw new Error('Invalid doctor list.')
        if (active) { setDoctors(data); setStatus('ready') }
      } catch (err) {
        if (active) { setError(err.message); setStatus('error') }
      }
    }
    loadDoctors()
    return () => { active = false }
  }, [query, reload])
  if (selected) return <>
    <Back onClick={() => setSelected(null)}>Doctor search</Back>
    <PageHeading
      eyebrow="Doctor profile"
      title={selected.name}
      description={selected.specialization || 'Specialization not listed'}
    />
    <Panel title="Doctor information">
      <dl className="details">
        <dt>Availability</dt>
        <dd>
          {selected.availability ?? 'Not listed'}
        </dd>
        <dt>Rating</dt>
        <dd>
          {selected.rating == null ? 'Not rated' : `${selected.rating} / 5`}
        </dd>
      </dl>
    </Panel>
    <Panel title="Book an appointment" description="Choose a preferred date and time.">
      <BookingForm patient={patient} doctor={selected}/>
    </Panel>
  </>
  return <>
    <PageHeading
      eyebrow="Find care"
      title="Find a doctor"
      description="Search the doctors registered in your database."
    />
    <form className="panel search-form" onSubmit={e => {e.preventDefault(); setQuery(search.trim()); setReload(n => n+1)}}>
      <Field
        label="Search by doctor name or specialization"
        name="search"
        type="search"
        required={false}
        value={search}
        onChange={e => setSearch(e.target.value)}
        placeholder="Search doctors"
      />
      <button className="primary">Search</button>
    </form>
    {status === 'loading' ? <p className="muted">Loading doctors…</p> : status === 'error' ? <Notice error>
      {error}
    </Notice> : doctors.length === 0 ? <Empty title="No doctors found">Try another search or register doctors in the database.</Empty> : <div className="doctor-grid">
      {doctors.map(d => <article className="panel doctor-card" key={d.doctor_id}>
        <div className="role-icon">✚</div>
        <h2>
          {d.name}
        </h2>
        <p className="muted">
          {d.specialization || 'Specialization not listed'}
        </p>
        <p>Availability: {d.availability ?? 'Not listed'}</p>
        <p>Rating: {d.rating == null ? 'Not rated' : `★ ${d.rating}/5`}</p>
        <button className="primary" onClick={() => setSelected(d)}>View doctor →</button>
      </article>)}
    </div>}
  </>
}
function SymptomGuidance({ patient }) {
  const [symptoms, setSymptoms] = useState('')
  const [location, setLocation] = useState(patient.location || '')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [selectedDoctor, setSelectedDoctor] = useState(null)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setResult(null)
    setLoading(true)
    try {
      const data = await api.diagnoseSymptoms({
        symptoms: symptoms.trim(),
        location: location.trim()
      })
      setResult(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (selectedDoctor) {
    return <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <Back onClick={() => setSelectedDoctor(null)}>Back to recommendations</Back>
      </div>
      <PageHeading
        eyebrow="Recommended doctor"
        title={selectedDoctor.name}
        description={selectedDoctor.specialization || 'Specialization not listed'}
      />
      <Panel title="Doctor & hospital details">
        <dl className="details">
          <dt>Hospital</dt>
          <dd>{selectedDoctor.hospital_name}</dd>
          <dt>Location</dt>
          <dd>{selectedDoctor.hospital_location} ({selectedDoctor.proximity})</dd>
          <dt>Availability</dt>
          <dd>{selectedDoctor.availability ?? 'Not listed'}</dd>
          <dt>Rating</dt>
          <dd>{selectedDoctor.rating == null ? 'Not rated' : `${selectedDoctor.rating} / 5`}</dd>
        </dl>
      </Panel>
      <Panel title="Book an appointment" description="Choose a preferred date and time.">
        <BookingForm patient={patient} doctor={selectedDoctor}/>
      </Panel>
    </div>
  }

  return <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
    <Panel
      title="Describe your symptoms"
      description="Enter how you are feeling to find matching specialists near your location."
    >
      <form
        className="symptom-form"
        onSubmit={handleSubmit}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '1.25rem',
          marginTop: '1.25rem'
        }}
      >
        <label
          className="field"
          style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}
        >
          <span>Your symptoms</span>
          <textarea
            name="symptoms"
            rows={4}
            required
            value={symptoms}
            onChange={e => setSymptoms(e.target.value)}
            placeholder="Example: I have stomach pain and a burning sensation after eating."
            style={{
              padding: '0.75rem 0.9rem',
              lineHeight: '1.5',
              minHeight: '110px',
              resize: 'vertical'
            }}
          />
        </label>

        <Field
          label="Your location"
          name="location"
          required={false}
          value={location}
          onChange={e => setLocation(e.target.value)}
          placeholder="e.g. Bashundhara R/A, Dhaka"
        />

        <button
          className="primary"
          disabled={loading}
          style={{ alignSelf: 'flex-start', marginTop: '0.25rem' }}
        >
          {loading ? 'Analyzing symptoms…' : 'Find recommended doctors →'}
        </button>
      </form>

      {error && (
        <div style={{ marginTop: '1rem' }}>
          <Notice error>{error}</Notice>
        </div>
      )}
    </Panel>

    {result && <>
      <Panel title="Symptom analysis">
        <dl className="details" style={{ marginBottom: '1rem' }}>
          <dt>Possible condition</dt>
          <dd style={{ textTransform: 'capitalize' }}>
            {result.predicted_disease} ({Math.round(result.confidence * 100)}% confidence)
          </dd>
          <dt>Recommended specialist</dt>
          <dd><strong>{result.recommended_specialization}</strong></dd>
          <dt>Searching near</dt>
          <dd>{result.patient_location || 'Any location'}</dd>
        </dl>
        <Notice>{result.disclaimer}</Notice>
      </Panel>

      {result.doctors.length === 0 ? (
        <Empty title={`No ${result.recommended_specialization} found in the database`}>
          Make sure a doctor has "{result.recommended_specialization}" in the Doctor_specialization table.
        </Empty>
      ) : (
        <div className="doctor-grid">
          {result.doctors.map(d => (
            <article className="panel doctor-card" key={d.doctor_id}>
              <div className="role-icon">✚</div>
              <h2>{d.name}</h2>
              <p className="muted">{d.specialization}</p>
              <p><strong>{d.hospital_name}</strong></p>
              <p className="muted">{d.hospital_location}</p>
              <p><strong>{d.proximity}</strong></p>
              <p>Rating: {d.rating == null ? 'Not rated' : `★ ${d.rating}/5`}</p>
              <button className="primary" onClick={() => setSelectedDoctor(d)}>
                Book appointment →
              </button>
            </article>
          ))}
        </div>
      )}
    </>}
  </div>
}
function BookingForm({ patient, doctor }) {
  const [date, setDate] = useState('')
  const [slots, setSlots] = useState([])
  const [message, setMessage] = useState('Choose a date to check available slots.')
  const [loading, setLoading] = useState(false)
  // Date input -> GET /doctors/:id/slots -> free half-hour slots from MariaDB.
  async function loadSlots(event) {
    const selectedDate = event.target.value
    setDate(selectedDate)
    setSlots([])
    setMessage('')
    if (!selectedDate) return
    setLoading(true)
    try {
      const data = await api.getDoctorSlots(doctor.doctor_id, selectedDate)
      setSlots(data)
      if (data.length === 0) setMessage('No open slots on this date.')
    } catch (error) { setMessage(error.message) }
    finally { setLoading(false) }
  }
  // Confirm button -> POST /appointments -> Appointment INSERT -> success message.
  async function book(values) {
    const result = await api.bookAppointment({ doctor_id: doctor.doctor_id, date, time: values.time })
    setMessage(result.message)
    setSlots(old => old.filter(slot => slot !== values.time))
    return result
  }
  return <>
    <Field
      label="Preferred date"
      name="date"
      type="date"
      value={date}
      disabled={loading}
      onChange={loadSlots}
    />
    {message && <Notice>
      {message}
    </Notice>}
    {loading && <p>Loading slots…</p>}
    {slots.length > 0 && <ActionForm action={book} button="Confirm appointment">
      <label className="field">
        <span>Available time</span>
        <select
          name="time"
          required
          defaultValue=""
        >
          <option value="" disabled>Choose a slot</option>
          {slots.map(slot => <option key={slot} value={slot}>
            {slot.slice(0,5)}
          </option>)}
        </select>
      </label>
      <div className="summary-strip">
        <strong>
          {doctor.name}
        </strong>
        <span>Patient: {patient.name}</span>
      </div>
    </ActionForm>}
  </>
}
function AppointmentActions({ appointment, onSuccess }) {
  const [mode, setMode] = useState('')
  if (!['Pending','Confirmed'].includes(appointment.status)) return null
  return <div className="record-actions">
    <div className="inline-actions">
      <button className="secondary" onClick={() => setMode(mode === 'cancel' ? '' : 'cancel')}>Cancel</button>
      <button className="secondary" onClick={() => setMode(mode === 'reschedule' ? '' : 'reschedule')}>Reschedule</button>
    </div>
    {mode === 'cancel' && <ActionForm
      action={v => api.cancelAppointment({...v,appointment_id:appointment.appointment_id})}
      button="Confirm cancellation"
      onSuccess={onSuccess}
    >
      <TextField
        label="Reason"
        name="reason"
        required
      />
    </ActionForm>}
    {mode === 'reschedule' && <ActionForm
      action={v => api.rescheduleAppointment({...v,appointment_id:appointment.appointment_id})}
      button="Request rescheduling"
      onSuccess={onSuccess}
    >
      <Field
        label="New date"
        name="date"
        type="date"
      />
      <Field
        label="New time"
        name="time"
        type="time"
      />
    </ActionForm>}
  </div>
}

// Browser downloads the real database record as a text document (not a fabricated PDF).
function downloadText(name, content) {
  const url = URL.createObjectURL(new Blob([content], {type:'text/plain'}))
  const link = document.createElement('a')
  link.href = url
  link.download = name + '.txt'
  link.click()
  URL.revokeObjectURL(url)
}
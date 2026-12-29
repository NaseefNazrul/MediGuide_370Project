import { useCallback, useState } from 'react'
import { ActionForm, Field, PageHeading, Panel, TextField } from '../components/UI'
import { Workspace, Overview, Records, RecordCard } from '../components/Workspace'
import * as api from '../services/api'

const tabs = [['overview','Overview'],['doctors','Hospital doctors'],['register','Register doctor'],['appointments','Appointments'],['patients','Patients'],['awareness','Awareness board']]
const cards = [['doctors','Hospital doctors','View doctors and their availability'],['register','Register a doctor','Create a provider account'],['appointments','Appointments','Oversee hospital appointments'],['patients','Patients','View hospital patient information'],['awareness','Awareness board','Publish health information']]
export default function AdminPortal({ admin }) {
  const [tab, setTab] = useState('overview')
  const [revision, setRevision] = useState(0)
  const refresh = () => setRevision(n => n+1)
  const id = admin.admin_id
  // Server must restrict records to this administrator's hospital.
  // Opening Hospital doctors -> Records calls doctors() -> api.getAdminDoctors() -> admin.cjs GET /doctors.
  const doctors = useCallback(() => api.getAdminDoctors(), [id])
  const patients = useCallback(() => api.getAdminPatients(), [id])
  const appointments = useCallback(() => api.getAdminAppointments(), [id])
  let content
  if (tab === 'overview') content = <Overview
    role="Admin"
    name={admin.name || admin.admin_name}
    cards={cards}
    onChange={setTab}
  />
  if (tab === 'doctors') content = <>
    <PageHeading
      eyebrow="Hospital management"
      title="Hospital doctors"
      description="View doctors registered under your hospital."
    />
    <button className="primary" onClick={() => setTab('register')}>＋ Register doctor</button>
    <Records
      key={revision}
      title="Doctor directory"
      load={doctors}
      render={d => <RecordCard
        key={d.doctor_id}
        title={d.name}
        detail={d.specialization}
      >
        <details>
          <summary>View doctor and schedule</summary>
          <p>Availability: {d.availability ?? 'Not provided'}</p>
          <p>Rating: {d.rating ?? 'Not rated'}</p>
        </details>
      </RecordCard>}
    />
  </>
  if (tab === 'register') content = <>
    <PageHeading
      eyebrow="Hospital management"
      title="Register a doctor"
      description="Create an account for a hospital doctor."
    />
    <Panel title="Doctor information">
      <ActionForm
        action={v => api.registerDoctor({...v, admin_id:id})}
        button="Register doctor"
        onSuccess={refresh}
      >
        <Field label="Full name" name="name"/>
        <Field
          label="Email address"
          name="email"
          type="email"
        />
        <Field label="Specialization" name="specialization"/>
        <Field
          label="Initial password"
          name="password"
          type="password"
          autoComplete="new-password"
        />
        <p className="muted">Use a strong initial password (at least 8 characters) and share it securely.</p>
      </ActionForm>
    </Panel>
  </>
  if (tab === 'appointments') content = <>
    <PageHeading
      eyebrow="Hospital management"
      title="Appointments"
      description="Review visits and cancel with a reason when necessary."
    />
    <Records
      key={revision}
      title="Hospital appointments"
      load={appointments}
      render={a => <RecordCard
        key={a.appointment_id}
        title={a.doctor_name || 'Appointment'}
        detail={`${a.patient_name || ''} · ${a.date || ''} ${a.time || ''}`}
      >
        <details>
          <summary>View appointment details</summary>
          <p>Doctor: {a.doctor_name || a.doctor_id}</p>
          <p>Patient: {a.patient_name || a.patient_id}</p>
          <p>Status: {a.status}</p>
          {a.status === 'Pending' && <ActionForm
            action={() => api.updateAppointmentStatus({appointment_id:a.appointment_id,status:'Confirmed'})}
            button="Confirm appointment"
            onSuccess={refresh}
          />}
          <ActionForm
            action={v => api.cancelAppointment({...v,appointment_id:a.appointment_id})}
            button="Cancel appointment"
            onSuccess={refresh}
          >
            <TextField
              label="Cancellation reason"
              name="reason"
              required
            />
          </ActionForm>
        </details>
      </RecordCard>}
    />
  </>
  if (tab === 'patients') content = <>
    <PageHeading
      eyebrow="Hospital management"
      title="Patients"
      description="View only patients within your authorized hospital scope."
    />
    <Records
      title="Patient directory"
      load={patients}
      render={p => <RecordCard
        key={p.patient_id}
        title={p.name}
        detail={p.location}
      >
        <details>
          <summary>View patient details</summary>
          <p>
            {p.email}
          </p>
          <p>
            {p.medical_history || 'No medical history returned.'}
          </p>
        </details>
      </RecordCard>}
    />
  </>
  if (tab === 'awareness') content = <>
    <PageHeading
      eyebrow="Health information"
      title="Awareness board"
      description="Publish disease awareness and prevention information."
    />
    <div className="two-col">
      <Panel title="Submit an article">
        <ActionForm
          action={v => api.publishAwareness({...v,admin_id:id})}
          button="Publish article"
          onSuccess={refresh}
        >
          <Field label="Title" name="title"/>
          <TextField
            label="Awareness content"
            name="description"
            required
          />
          <Field
            label="More information URL"
            name="link"
            type="url"
            required={false}
          />
        </ActionForm>
      </Panel>
      <Records
        key={revision}
        title="Published articles"
        description="Recent disease awareness and prevention articles."
        load={api.getAwareness}
        render={(r,i) => <RecordCard
          key={r.id || i}
          title={r.title}
          detail={r.description}
        >
          {r.link && <a
            href={r.link}
            target="_blank"
            rel="noreferrer"
          >Read more</a>}
        </RecordCard>}
      />
    </div>
  </>
  return <Workspace
    role="Admin"
    name={admin.name || admin.admin_name}
    tabs={tabs}
    active={tab}
    onChange={setTab}
  >
    {content}
  </Workspace>
}
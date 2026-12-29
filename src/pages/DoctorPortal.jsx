import { useCallback, useState } from 'react'
import { ActionForm, Back, Field, PageHeading, Panel, TextField } from '../components/UI'
import { Workspace, Overview, Records, RecordCard } from '../components/Workspace'
import * as api from '../services/api'

const tabs = [['overview','Overview'],['schedule','My schedule'],['appointments','Upcoming appointments'],['patients','Visited patients']]
const cards = [['schedule','Update schedule','Set availability and breaks'],['appointments','Upcoming appointments','Review and manage visits'],['patients','Visited patients','Prescriptions, lab results and follow-ups']]
export default function DoctorPortal({ doctor }) {
  const [tab, setTab] = useState('overview')
  const [selected, setSelected] = useState(null)
  const [revision, setRevision] = useState(0)
  const [scheduleMode, setScheduleMode] = useState('weekly')
  const refresh = () => setRevision(n => n+1)
  const id = doctor.doctor_id
  // Opening Appointments -> Records -> GET /doctors/appointments -> SQL JOIN.
  const appointments = useCallback(() => api.getDoctorAppointments(), [id])
  const patients = useCallback(() => api.getDoctorPatients(), [id])
  function change(next) { setSelected(null); setTab(next) }
  let content
  if (tab === 'overview') content = <Overview
    role="Doctor"
    name={doctor.name}
    cards={cards}
    onChange={change}
  />
  if (tab === 'schedule') content = <>
    <PageHeading
      eyebrow="Practice management"
      title="My schedule"
      description="Set a recurring weekly schedule for the full year or add a single-date slot/break."
    />
    <Panel title="Add or update a time slot">
      <div className="inline-actions" style={{ marginBottom: '1rem' }}>
        <button
          type="button"
          className={scheduleMode === 'weekly' ? 'primary' : 'secondary'}
          onClick={() => setScheduleMode('weekly')}
        >
          Repeat weekly (1 year)
        </button>
        <button
          type="button"
          className={scheduleMode === 'single' ? 'primary' : 'secondary'}
          onClick={() => setScheduleMode('single')}
        >
          Single date
        </button>
      </div>

      <ActionForm
        key={scheduleMode}
        action={v => {
          if (v.start_time >= v.end_time) throw new Error('End time must be after start time.');
          return api.updateSchedule({ ...v, mode: scheduleMode, doctor_id: id });
        }}
        button={scheduleMode === 'weekly' ? 'Save weekly schedule' : 'Save time slot'}
        onSuccess={refresh}
      >
        <div className="form-grid">
          {scheduleMode === 'weekly' ? (
            <label className="field">
              <span>Day of week</span>
              <select name="day_of_week" defaultValue="1" required>
                <option value="0">Sunday</option>
                <option value="1">Monday</option>
                <option value="2">Tuesday</option>
                <option value="3">Wednesday</option>
                <option value="4">Thursday</option>
                <option value="5">Friday</option>
                <option value="6">Saturday</option>
              </select>
            </label>
          ) : (
            <Field
              label="Date"
              name="date"
              type="date"
            />
          )}
          <label className="field">
            <span>Slot type</span>
            <select name="slot_type" defaultValue="available">
              <option value="available">Available</option>
              <option value="break">Break / unavailable</option>
            </select>
          </label>
          <Field
            label="Start time"
            name="start_time"
            type="time"
          />
          <Field
            label="End time"
            name="end_time"
            type="time"
          />
        </div>
      </ActionForm>
    </Panel>
    <Records
      key={`schedule-${revision}`}
      title="Saved schedule"
      load={api.getSchedule}
      render={r => <RecordCard
        key={r.slot_id}
        title={r.date}
        detail={`${r.start_time} – ${r.end_time} · ${r.slot_type}`}
      />}
    />
  </>
  if (tab === 'appointments') content = <>
    <PageHeading
      eyebrow="Practice management"
      title="Upcoming appointments"
      description="View appointment details and manage your visits."
    />
    <Records
      key={revision}
      title="Your appointments"
      load={appointments}
      render={a => <RecordCard
        key={a.appointment_id}
        title={a.patient_name || 'Appointment'}
        detail={`${a.date || ''} ${a.time || ''} · ${a.status || ''}`}
      >
        <details>
          <summary>View details</summary>
          <p>Patient ID: {a.patient_id}</p>
          {a.status === 'Pending' && <ActionForm
            action={() => api.updateAppointmentStatus({appointment_id:a.appointment_id,status:'Confirmed'})}
            button="Confirm appointment"
            onSuccess={refresh}
          />}
          {a.status === 'Confirmed' && <ActionForm
            action={() => api.updateAppointmentStatus({appointment_id:a.appointment_id,status:'Completed'})}
            button="Mark completed"
            onSuccess={refresh}
          />}
          <ActionForm
            action={v => api.cancelAppointment({...v,appointment_id:a.appointment_id})}
            button="Cancel appointment"
            onSuccess={refresh}
          >
            <TextField
              label="Reason"
              name="reason"
              required
            />
          </ActionForm>
        </details>
      </RecordCard>}
    />
  </>
  if (tab === 'patients') content = selected ? <VisitedPatient
    patient={selected}
    doctorId={id}
    onBack={() => setSelected(null)}
  /> : <>
    <PageHeading
      eyebrow="Patient care"
      title="Visited patients"
      description="Access only patients you have treated."
    />
    <Records
      title="Patient list"
      load={patients}
      render={(p,i) => <RecordCard
        key={p.appointment_id || p.patient_id || i}
        title={p.name}
        detail={p.visit_date || ''}
      >
        <button className="secondary" onClick={() => setSelected(p)}>View patient →</button>
      </RecordCard>}
    />
  </>
  return <Workspace
    role="Doctor"
    name={doctor.name}
    tabs={tabs}
    active={tab}
    onChange={change}
  >
    {content}
  </Workspace>
}
// View patient button -> selected patient state -> this component -> forms -> API POST.
function VisitedPatient({ patient, doctorId, onBack }) {
  const ids = {patient_id:patient.patient_id,doctor_id:doctorId,appointment_id:patient.appointment_id}
  return <>
    <Back onClick={onBack}>Visited patients</Back>
    <PageHeading
      eyebrow="Patient care"
      title={patient.name}
      description={`Visit: ${patient.visit_date || 'Not returned'}`}
    />
    <Panel title="Patient information">
      <p>
        {patient.medical_history || 'No medical history returned.'}
      </p>
    </Panel>
    <Panel title="Digital prescription">
      <ActionForm action={v => api.sendPrescription({...v,...ids})} button="Send prescription">
        <Field label="Medicine name" name="medicine_name"/>
        <Field label="Dosage" name="dosage"/>
        <TextField
          label="Instructions"
          name="instructions"
          required
        />
        <Field
          label="Follow-up date"
          name="follow_up_date"
          type="date"
          required={false}
        />
      </ActionForm>
    </Panel>
    <Panel title="Lab results">
      <ActionForm action={v => api.sendLabResult({...v,...ids})} button="Send lab result">
        <Field label="Test name" name="test_name"/>
        <TextField
          label="Result and notes"
          name="result"
          required ={false}
        />
      </ActionForm>
    </Panel>
    <Panel title="Follow-up notification">
      <ActionForm action={v => api.sendFollowUp({...v,...ids})} button="Send follow-up">
        <Field
          label="Recommended date"
          name="date"
          type="date"
        />
        <TextField
          label="Message"
          name="message"
          required
        />
      </ActionForm>
    </Panel>
  </>
}

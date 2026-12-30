// This file is the bridge between React and Express. No SQL in React.
const BASE_URL = 'http://localhost:3000/api'
let token = '' // A temporary login key returned by the backend.

// 1. GET: ask the server for records. 2. Wait for JSON. 3. Return it to the page.
async function get(path) {
  let response
  try {
    response = await fetch(BASE_URL + path, {
      method: 'GET',
      headers: { Authorization: 'Bearer ' + token }
    })
  } catch (error) {
    throw new Error('Cannot reach the backend. Check that Node and XAMPP are running.')
  }
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Could not load records.')
  return data
}

// POST: convert the JavaScript object into JSON and send it to Express.
async function post(path, values) {
  let response
  try {
    response = await fetch(BASE_URL + path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + token
      },
      body: JSON.stringify(values)
    })
  } catch (error) {
    throw new Error('Cannot reach the backend. Check that Node and XAMPP are running.')
  }
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Could not save records.')
  return data
}



// -----------------------------------------KUSHAL-------------------------------------------------------------

// This is for the admin register
export async function registerAdmin(values) {
  const data = await post('/admin', values)
  if (data.token) token = data.token
  return data
}

export async function loginAdmin(credentials) {
  const data = await post('/admin/login', credentials)
  if (data.token) token = data.token
  return data
}

export async function registerDoctor(values) { 
  return await post('/admin/doctors', values) 
}

export async function loginDoctor(credentials) {
  const data = await post('/doctors/login', credentials)
  token = data.token
  return data
}

export async function publishAwareness(values) { 
  return await post('/awareness', values) 
}

export async function getAwareness() { 
  return await get('/awareness') 
}

export async function registerPatient(values) {
  const data = await post('/patients', values)
  token = data.token
  return data
}

export async function loginPatient(credentials) {
  const data = await post('/patients/login', credentials)
  token = data.token
  return data
}



// -----------------------------------------Bossmama-------------------------------------------------------------

export async function getDoctorPatients() { 
  return await get('/doctors/patients') 
}

export async function sendPrescription(values) { 
  return await post('/doctors/prescriptions', values) 
}

export async function sendLabResult(values) { 
  return await post('/doctors/labs', values) 
}

export async function getPrescriptions() { 
  return await get('/patients/prescriptions') 
}

export async function getLabResults() { 
  return await get('/patients/labs') 
}

export async function getEligibleReviews() { 
  return await get('/patients/reviews') 
}

export async function rateDoctor(values) { 
  return await post('/doctors/' + values.doctor_id + '/rate', values) 
}

export async function getNotifications() { 
  return await get('/patients/notifications') 
}


// -----------------------------------------Nazeef-------------------------------------------------------------

export async function getDoctors(search = '') {
  return await get('/doctors?search=' + encodeURIComponent(search))
}

export async function bookAppointment(values) { 
  return await post('/appointments', values) 
}

export async function diagnoseSymptoms(values) {
  return await post('/patients/symptoms', values)
}

export async function getDoctorAppointments() { 
  return await get('/doctors/appointments') 
}

export async function updateSchedule(values) { 
  return await post('/doctors/schedule', values) 
}



// PatientPortal -> SearchDoctor -> GET -> Doctor and Doctor_specialization tables.

export async function getDoctorSlots(doctorId, date) {
  return await get('/doctors/' + doctorId + '/slots?date=' + encodeURIComponent(date))
}
export async function cancelAppointment(values) { return await post('/appointments/' + values.appointment_id + '/cancel', values) }
export async function rescheduleAppointment(values) { return await post('/appointments/' + values.appointment_id + '/reschedule', values) }
export async function updateAppointmentStatus(values) { return await post('/appointments/' + values.appointment_id + '/status', values) }
// Each list is scoped to the signed-in user on the server; no IDs are trusted from React.
export async function getPatientAppointments() { return await get('/patients/appointments') }

export async function getFollowUps() { return await get('/patients/followups') }


export async function getAdminDoctors() { return await get('/admin/doctors') }

export async function getAdminAppointments() { return await get('/admin/appointments') }
export async function getAdminPatients() { return await get('/admin/patients') }


export async function voteAwareness(values) { return await post('/awareness/' + values.awareness_id + '/vote', {}) }
export async function markAwarenessRead(id) { return await post('/awareness/' + id + '/view', {}) }

export async function getSchedule() { return await get('/doctors/schedule') }

export async function sendFollowUp(values) { return await post('/doctors/followups', values) }



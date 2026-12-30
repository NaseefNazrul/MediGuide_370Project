const express = require('express');
const router = express.Router();
const { query, text, email, fail, transaction } = require('./helpers.cjs');
const { requireLogin, roleOnly, createSession} = require('./auth.cjs');


//---------------------------------KUSHAL-------------------------------------
// Auth.jsx Registration -> api.registerPatient -> POST /api/patients -> INSERT -> App.login
router.post('/', async (req, res) => {
  const name = text(req.body.name, 'Name', 100);
  const address = text(req.body.location, 'Location', 150);
  const patientEmail = email(req.body.email);
  if (!req.body.password) fail('Password is required.');
  const passwordHash = text(req.body.password);

  const history = req.body.medical_history || [];
  if (!Array.isArray(history)) fail('Medical history must be a list.');
  const conditions = [...new Set(history.map(item => text(item, 'Medical condition')))];

  const existing = await query('SELECT patient_id FROM Patient WHERE email = ? LIMIT 1', [patientEmail]);
  if (existing.length > 0) fail('A patient with this email is already registered.', 409);

  const result = await query(
    'INSERT INTO Patient (name, email, password_hash, location) VALUES (?, ?, ?, ?)',
    [name, patientEmail, passwordHash, address]
  );

  for (const condition of conditions) {
    await query(
      'INSERT INTO Patient_medical_history (patient_id, medical_condition) VALUES (?, ?)',
      [result.insertId, condition]
    );
  }

  const patient = {
    patient_id: result.insertId,
    name,
    email: patientEmail,
    location: address,
    medical_history: conditions
  };

  res.status(201).json({ patient: patient, 
    token: createSession('patient', result.insertId),
    message: 'Account created.' });
});

// Home -> LoginForm -> api.loginPatient -> SELECT -> check password -> JSON -> App.login
// POST /api/patients/login
// ==========================================

router.post('/login', async (req, res, next) => {
  try {

    // Receive email and password from frontend
    const patientEmail = email(req.body.email);
    const password = req.body.password;

    if (!password) {
      fail('Password is required.');
    }

    // Find matching patient in database
    const patients = await query(
      'SELECT patient_id, name, email, location FROM Patient WHERE email = ? AND password_hash = ?', [patientEmail, password]
    );

    // Check whether patient exists
    if (patients.length === 0) {
      fail('Invalid email or password.', 401);
    }

    // Get the matched patient
    const patient = patients[0];

    // Retrieve patient's medical history
    const history = await query(
      'SELECT medical_condition FROM Patient_medical_history WHERE patient_id = ?',
      [patient.patient_id]
    );


    // Add medical history to patient object
    patient.medical_history = history.map(
      item => item.medical_condition
    );

    // Send response to frontend
    res.status(200).json({
      patient: patient,
      token: createSession('patient', patient.patient_id),
      message: 'Login successful.'
    });

  } catch (error) {
    next(error);
  }
});



router.use(requireLogin, roleOnly('patient'));
//---------------------------------Bossmama-------------------------------------

router.get('/prescriptions', async (req, res, next) => {
  try {
    const prescriptions = await query(
      `SELECT p.prescription_id, p.follow_up_date, p.instruction, p.doctor_id, d.name AS doctor_name
       FROM prescription p
       JOIN Doctor d ON p.doctor_id = d.doctor_id
       WHERE p.patient_id = ?
       ORDER BY p.prescription_id DESC`,
      [req.user.id]
    );

    for (const p of prescriptions) {
      p.medicines = await query(
        `SELECT medicine_name, dosage
         FROM prescription_medicines
         WHERE prescription_id = ?`,
        [p.prescription_id]
      );
    }

    res.json(prescriptions);
  } catch (error) {
    next(error);
  }
});


// Patient views their lab tests and results
// GET /api/patients/labs
router.get('/labs', async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT l.test_id, l.test_type, l.result, l.status, l.doctor_id, d.name AS doctor_name
       FROM lab_test l
       JOIN Doctor d ON l.doctor_id = d.doctor_id
       WHERE l.patient_id = ?
       ORDER BY l.test_id DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
});


// Checks the eligibility - a patient can only review if they visited the doctor
// http://localhost:3000/api/patients/reviews
// GET /api/patients/reviews
router.get('/reviews', requireLogin, async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT a.appointment_id, a.doctor_id, a.date, d.name AS doctor_name
       FROM Appointment a
       JOIN Doctor d ON a.doctor_id = d.doctor_id
       WHERE a.patient_id = ?
         AND a.status = 'Completed'
         AND NOT EXISTS (
           SELECT 1
           FROM Doctor_rating dr
           WHERE dr.appointment_id = a.appointment_id
         )
       ORDER BY a.date DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
});


// Patient views notifications (appointment status updates + doctor follow-ups)
// GET /api/patients/notifications
router.get('/notifications', async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT
         CONCAT('appt-', a.appointment_id) AS id,
         'Appointment update' AS title,
         CONCAT(d.name, ' — ', a.date, ' ', a.time, ' — ', a.status) AS message,
         a.date AS sort_date,
         a.time AS sort_time,
         a.appointment_id AS sort_id
       FROM Appointment a
       JOIN Doctor d ON d.doctor_id = a.doctor_id
       WHERE a.patient_id = ?
       UNION ALL
       SELECT
         CONCAT('followup-', f.follow_up_id) AS id,
         'Follow-up' AS title,
         CONCAT(f.date, ' — ', f.message) AS message,
         f.date AS sort_date,
         '23:59:59' AS sort_time,
         f.follow_up_id AS sort_id
       FROM Follow_up f
       WHERE f.patient_id = ?
       ORDER BY sort_date DESC, sort_time DESC, sort_id DESC`,
      [req.user.id, req.user.id]
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
});


// Patient views appointments (shows Pending -> Confirmed -> Completed live)
// GET /api/patients/appointments
router.get('/appointments', async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT a.*, d.name AS doctor_name
       FROM Appointment a
       JOIN Doctor d ON a.doctor_id = d.doctor_id
       WHERE a.patient_id = ?
       ORDER BY a.date DESC, a.time DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
});


// POST /api/patients/symptoms
// Sends symptoms to FastAPI ML model, then returns matching nearby doctors
router.post('/symptoms', async (req, res, next) => {
  try {
    const symptoms = text(req.body.symptoms, 'Symptoms', 1000);
    if (symptoms.length < 3) fail('Please describe your symptoms in a bit more detail.');

    const mlResponse = await fetch('http://127.0.0.1:8000/api/diagnose', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ patient_id: req.user.id, symptoms, top_k: 3 })
    });
    const mlData = await mlResponse.json();
    if (!mlResponse.ok) fail(mlData.detail || 'Could not analyze symptoms.', 400);

    const doctors = await query(
      `SELECT d.doctor_id, d.name, d.availability, d.rating, d.admin_id,
              h.hospital_name, h.hospital_location, s.specialization
       FROM Doctor d
       JOIN Hospital_admin h ON h.admin_id = d.admin_id
       JOIN Doctor_specialization s ON s.doctor_id = d.doctor_id
       WHERE LOWER(s.specialization) = LOWER(?)
       ORDER BY d.rating DESC`,
      [mlData.recommended_specialization]
    );

    res.json({ ...mlData, doctors });
  } catch (error) {
    next(error);
  }
});

module.exports = router;

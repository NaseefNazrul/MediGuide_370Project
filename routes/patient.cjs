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

// Patient views follow-ups sent by doctors
// GET /api/patients/followups
router.get('/followups', async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT f.*, d.name AS doctor_name
       FROM Follow_up f
       JOIN Doctor d ON f.doctor_id = d.doctor_id
       WHERE f.patient_id = ?
       ORDER BY f.date DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
});

// Patient views notifications (appointment status updates + doctor follow-ups)
// GET /api/patients/notifications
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





// POST /api/patients/symptoms
// Sends symptoms to FastAPI ML model, then returns matching nearby doctors
router.post('/symptoms', async (req, res, next) => {
  try {
    const symptoms = text(req.body.symptoms, 'Symptoms', 1000);
    if (symptoms.length < 3) fail('Please describe your symptoms in a bit more detail.');

    // 1. Call FastAPI ML service
    let mlResponse;
    try {
      mlResponse = await fetch('http://127.0.0.1:8000/api/diagnose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_id: req.user.id,
          symptoms,
          top_k: 3
        })
      });
    } catch {
      fail('Symptom AI service is not running. Start FastAPI on port 8000.', 503);
    }

    const mlData = await mlResponse.json();
    if (!mlResponse.ok) {
      fail(mlData.detail || 'Could not analyze symptoms.', 400);
    }

    // 2. Get patient's location (allows optional override from the form, defaults to DB location)
    const [patientRow] = await query(
      'SELECT location FROM Patient WHERE patient_id = ? LIMIT 1',
      [req.user.id]
    );
    const patientLocation = String(req.body.location || patientRow?.location || '').trim();

    // 3. Load doctors with their hospital location and specializations
    const allDoctors = await query(
      `SELECT d.doctor_id, d.name, d.availability, d.rating, d.admin_id,
              h.hospital_name, h.hospital_location,
              (SELECT GROUP_CONCAT(s.specialization SEPARATOR ', ')
               FROM Doctor_specialization s
               WHERE s.doctor_id = d.doctor_id) AS specialization
       FROM Doctor d
       JOIN Hospital_admin h ON h.admin_id = d.admin_id`
    );

    // Helper: matches "Cardiologist" <-> "Cardiology", "ENT Specialist" <-> "ENT", etc.
    const stem = (str) => {
      const firstWord = String(str || '').toLowerCase().trim().split(/[\s/]+/)[0] || '';
      return firstWord.length >= 6 ? firstWord.slice(0, 6) : firstWord;
    };

    const specMatches = (docSpecStr, targetSpec) => {
      if (!docSpecStr || !targetSpec) return false;
      const docLower = docSpecStr.toLowerCase();
      const targetLower = targetSpec.toLowerCase();
      const targetStem = stem(targetLower);
      return (
        docLower.includes(targetLower) ||
        targetLower.includes(docLower) ||
        (targetStem.length >= 3 && docLower.includes(targetStem))
      );
    };

    // Helper: compares Patient.location ("Bashundhara R/A, Dhaka") to Hospital_admin.hospital_location
    const locationParts = patientLocation
      .toLowerCase()
      .split(',')
      .map(p => p.trim())
      .filter(Boolean);
    const locationWords = patientLocation
      .toLowerCase()
      .split(/[\s,/.-]+/)
      .filter(w => w.length >= 3);

    const scoreLocation = (hospitalLoc) => {
      const loc = String(hospitalLoc || '').toLowerCase();
      if (!patientLocation || !loc) return { score: 0, label: 'Location not matched' };
      // Exact neighborhood/area match (e.g. "bashundhara r/a")
      if (locationParts[0] && loc.includes(locationParts[0])) {
        return { score: 3, label: 'Very close (Same area)' };
      }
      // City or secondary segment match (e.g. "dhaka", "chattogram")
      if (locationParts.slice(1).some(part => loc.includes(part))) {
        return { score: 2, label: 'Nearby (Same city)' };
      }
      // Partial keyword match
      const wordHits = locationWords.filter(w => loc.includes(w)).length;
      if (wordHits > 0) {
        return { score: 1, label: 'Nearby area' };
      }
      return { score: 0, label: 'Other location' };
    };

    const primarySpec = mlData.recommended_specialization;
    const altSpecs = (mlData.top_predictions || []).slice(1).map(p => p.specialization);

    const scored = allDoctors.map(doc => {
      let specScore = 0;
      if (specMatches(doc.specialization, primarySpec)) specScore = 2;
      else if (altSpecs.some(s => specMatches(doc.specialization, s))) specScore = 1;

      const loc = scoreLocation(doc.hospital_location);
      return {
        ...doc,
        spec_match: specScore,
        location_score: loc.score,
        proximity: loc.label
      };
    });

    // Prefer exact/primary specialist matches; fall back to top-3 specialists if none exist
    let matchedDoctors = scored.filter(d => d.spec_match === 2);
    if (matchedDoctors.length === 0) {
      matchedDoctors = scored.filter(d => d.spec_match >= 1);
    }

    // Sort: closest location first, then best specialization match, then highest rating
    matchedDoctors.sort((a, b) =>
      b.location_score - a.location_score ||
      b.spec_match - a.spec_match ||
      Number(b.rating || 0) - Number(a.rating || 0)
    );

    res.json({
      ...mlData,
      patient_location: patientLocation,
      doctors: matchedDoctors
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;

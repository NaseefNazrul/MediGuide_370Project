const express = require('express');
const router = express.Router();
const { query, text, email, id, date, time, fail, transaction } = require('./helpers.cjs');
const { requireLogin, roleOnly, createSession} = require('./auth.cjs');

//-------------------------------------KUSHAL---------------------------------------
// Doctor Login 
router.post('/login', async (req, res, next) => {
  try {
    // Receive email and password from frontend
    const doctorEmail = email(req.body.email);
    const password = req.body.password;

    if (!password) {
      fail('Password is required.');
    }

    // Find matching doctor in database
    const doctors = await query(
      'SELECT doctor_id, name, availability, rating, admin_id, email FROM Doctor WHERE email = ? AND password_hash = ?',
      [doctorEmail, password]
    );

    // Check whether doctor exists
    if (doctors.length === 0) {
      fail('Invalid email or password.', 401);
    }

    // Get the matched doctor
    const doctor = doctors[0];

    // Send response to frontend
    res.status(200).json({
    doctor: doctor,
    token: createSession('doctor', doctor.doctor_id),
    message: 'Login successful.'
    });

  } catch (error) {
    next(error);
  }
});



// Everything below this line is for logged-in doctors only
router.use(requireLogin, roleOnly('doctor'));
//-------------------------------------Bossmama---------------------------------------


// View patients who have a Confirmed or Completed appointment with this doctor
// GET /api/doctors/patients
router.get('/patients', async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT p.patient_id, p.name, MAX(a.date) AS visit_date,
         (SELECT GROUP_CONCAT(h.medical_condition SEPARATOR '; ')
          FROM Patient_medical_history h
          WHERE h.patient_id = p.patient_id) AS medical_history
       FROM Patient p
       JOIN Appointment a ON a.patient_id = p.patient_id
       WHERE a.doctor_id = ? AND a.status IN ('Confirmed', 'Completed')
       GROUP BY p.patient_id, p.name`,
      [req.user.id]
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
});


// Helper: verify the patient actually has a Confirmed/Completed visit with this doctor
async function visited(req) {
  const patientId = id(req.body.patient_id);
  const rows = await query(
    `SELECT appointment_id 
    FROM Appointment 
    WHERE doctor_id = ? AND patient_id = ? AND status IN ('Confirmed', 'Completed') 
    LIMIT 1`,
    [req.user.id, patientId]
  );
  if (!rows.length) fail('Accept or complete an appointment with this patient first.', 403);
  return patientId;
}


// POST /api/doctors/prescriptions
router.post('/prescriptions', async (req, res, next) => {
  try {
    const patientId = await visited(req);
    const instruction = text(req.body.instructions || req.body.instruction, 'Instructions', 2000);
    const followUpDate = req.body.follow_up_date ? date(req.body.follow_up_date) : null;
    const medicineName = text(req.body.medicine_name, 'Medicine name', 150);
    const dosage = text(req.body.dosage, 'Dosage', 100);

    const result = await query(
      `INSERT INTO prescription (follow_up_date, instruction, patient_id, doctor_id)
       VALUES (?, ?, ?, ?)`,
      [followUpDate, instruction, patientId, req.user.id]
    );

    const prescriptionId = result.insertId;

    await query(
      `INSERT INTO prescription_medicines (prescription_id, medicine_name, dosage)
       VALUES (?, ?, ?)`,
      [prescriptionId, medicineName, dosage]
    );

    // If a follow-up date was included, also save it to Follow_up
    if (followUpDate) {
      await query(
        `INSERT INTO Follow_up (doctor_id, patient_id, date, message)
         VALUES (?, ?, ?, ?)`,
        [
          req.user.id,
          patientId,
          followUpDate,
          `Prescription follow-up (${medicineName} — ${dosage}): ${instruction}`
        ]
      );
    }

    res.status(201).json({
      prescription_id: prescriptionId,
      message: followUpDate
        ? 'Prescription and follow-up sent to the patient.'
        : 'Prescription sent to the patient.'
    });
  } catch (error) {
    next(error);
  }
});


// Send a lab test order or completed lab result to a visited patient
// POST /api/doctors/labs
router.post('/labs', async (req, res, next) => {
  try {
    const patientId = await visited(req);
    const testType = text(req.body.test_name || req.body.test_type, 'Test name', 150);
    const resultText = req.body.result?.trim() || null;
    const status = resultText ? 'Completed' : 'Pending';

    const result = await query(
      `INSERT INTO lab_test (test_type, result, status, doctor_id, patient_id)
       VALUES (?, ?, ?, ?, ?)`,
      [testType, resultText, status, req.user.id, patientId]
    );

    res.status(201).json({ test_id: result.insertId, status, message: 'Lab test sent to the patient.' });
  } catch (error) {
    next(error);
  }
});


// post a review
// POST /api/doctors/:doctorId/rate
router.post('/:doctorId/rate', requireLogin, async (req, res, next) => {
  try {
    const doctorId = id(req.params.doctorId);
    const appointmentId = id(req.body.appointment_id);
    const score = Number(req.body.rating_score || req.body.rating);
    if (!score || score < 1 || score > 5) fail('Rating must be 1 to 5.');

    const comment = String(req.body.review_comment || req.body.comment || '').slice(0, 4000);

    // 1. Verify this completed appointment belongs to the patient and doctor
    const visit = await query(
      `SELECT appointment_id FROM Appointment
       WHERE appointment_id = ? AND patient_id = ? AND doctor_id = ? AND status = 'Completed'
       LIMIT 1`,
      [appointmentId, req.user.id, doctorId]
    );
    if (!visit.length) {
      fail('You can only review a completed appointment.', 403);
    }

    // 2. Prevent submitting a second review for the same appointment
    const existing = await query(
      'SELECT 1 FROM Doctor_rating WHERE appointment_id = ? LIMIT 1',
      [appointmentId]
    );
    if (existing.length > 0) {
      fail('You have already submitted a review for this appointment.', 409);
    }

    // 3. Insert the review linked to this appointment
    await query(
      `INSERT INTO Doctor_rating (patient_id, doctor_id, appointment_id, rating_score, review_comment, rating_date)
       VALUES (?, ?, ?, ?, ?, CURDATE())`,
      [req.user.id, doctorId, appointmentId, score, comment]
    );

    // 4. Recalculate and update the doctor's overall rating
    const rows = await query(
      `SELECT ROUND(AVG(rating_score), 2) AS rating 
      FROM Doctor_rating 
      WHERE doctor_id = ?`,
      [doctorId]
    );
    const updated = rows[0]?.rating || score;
    await query('UPDATE Doctor SET rating = ? WHERE doctor_id = ?', [updated, doctorId]);

    res.json({ message: 'Thank you for the review.', rating: updated });
  } catch (error) {
    next(error);
  }
});


// Naseef
// returns doctors after searching in patient portal
// http://localhost:3000/api/doctor
router.get('/', requireLogin, async (req,res) => {
  const search = '%' + String(req.query.search || '').trim() + '%';
  const doctors = await query(
    `SELECT d.doctor_id,d.name,d.availability,d.rating,d.admin_id,h.hospital_name,
    (SELECT GROUP_CONCAT(s.specialization SEPARATOR ', ') FROM Doctor_specialization s WHERE s.doctor_id=d.doctor_id) AS specialization
    FROM Doctor d 
    JOIN Hospital_admin h ON h.admin_id=d.admin_id
    WHERE d.name LIKE ? OR EXISTS (SELECT 1 FROM Doctor_specialization s WHERE s.doctor_id=d.doctor_id AND s.specialization LIKE ?) ORDER BY d.name`,[search,search]);
  res.json(doctors);
});

// get doctor slots
// http://localhost:3000/api/doctor/{doctor_id}/slots
router.get('/:doctorId/slots', async (req, res, next) => {
  try {
    const doctorId = id(req.params.doctorId);
    const day = date(req.query.date); // "YYYY-MM-DD"

    const schedules = await query(
      `SELECT start_time, end_time, slot_type
       FROM Doctor_schedule
       WHERE doctor_id = ? AND date = ?
       ORDER BY start_time ASC`,
      [doctorId, day]
    );
    if (!schedules.length) return res.json([]);

    const toMinutes = t => {
      const [h, m] = String(t).split(':').map(Number);
      return h * 60 + m;
    };
    const toTime = mins => {
      const h = String(Math.floor(mins / 60)).padStart(2, '0');
      const m = String(mins % 60).padStart(2, '0');
      return `${h}:${m}:00`;
    };

    // 1. Build 30-minute slots from 'available' rows
    const openSlots = new Set();
    for (const row of schedules) {
      if (row.slot_type !== 'available') continue;
      const start = toMinutes(row.start_time);
      const end = toMinutes(row.end_time);
      for (let m = start; m + 30 <= end; m += 30) {
        openSlots.add(m);
      }
    }

    // 2. Subtract any 'break' rows on that same date
    for (const row of schedules) {
      if (row.slot_type !== 'break') continue;
      const breakStart = toMinutes(row.start_time);
      const breakEnd = toMinutes(row.end_time);
      for (const m of [...openSlots]) {
        if (m < breakEnd && m + 30 > breakStart) {
          openSlots.delete(m);
        }
      }
    }

    if (!openSlots.size) return res.json([]);

    // 3. Remove already-booked (non-Cancelled) slots
    const booked = await query(
      `SELECT time
       FROM Appointment
       WHERE doctor_id = ? AND date = ? AND status <> 'Cancelled'`,
      [doctorId, day]
    );
    const bookedTimes = new Set(booked.map(b => String(b.time).slice(0, 8)));

    const result = [...openSlots]
      .sort((a, b) => a - b)
      .map(toTime)
      .filter(t => !bookedTimes.has(t));

    res.json(result);
  } catch (error) {
    next(error);
  }
});




// View all appointments booked with this doctor
// GET /api/doctors/appointments
router.get('/appointments', async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT a.*, p.name AS patient_name
       FROM Appointment a
       JOIN Patient p ON a.patient_id = p.patient_id
       WHERE a.doctor_id = ?
         AND a.status IN ('Pending', 'Confirmed')
       ORDER BY (a.status = 'Pending') DESC, a.date ASC, a.time ASC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
});





// Send an in-app follow-up message to a patient (shows in Patient's Follow-up & Notifications tabs)
// POST /api/doctors/followups
router.post('/followups', async (req, res, next) => {
  try {
    const patientId = await visited(req);
    await query(
      'INSERT INTO Follow_up (doctor_id, patient_id, date, message) VALUES (?, ?, ?, ?)',
      [req.user.id, patientId, date(req.body.date), text(req.body.message, 'Message', 10000)]
    );
    res.status(201).json({ message: 'Follow-up sent to the patient.' });
  } catch (error) {
    next(error);
  }
});

function getDhakaToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date());
}

function getDatesForWeekday(targetDow, weeks = 52) {
  const [y, m, d] = getDhakaToday().split('-').map(Number);
  const cursor = new Date(Date.UTC(y, m - 1, d));
  const offset = (targetDow - cursor.getUTCDay() + 7) % 7;
  cursor.setUTCDate(cursor.getUTCDate() + offset);

  const dates = [];
  for (let i = 0; i < weeks; i++) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 7);
  }
  return dates;
}

async function syncDoctorAvailability(doctorId) {
  const rows = await query(
    `SELECT DAYOFWEEK(date) AS dow,
            LEFT(DAYNAME(date), 3) AS day_short,
            TIME_FORMAT(MIN(start_time), '%H:%i') AS start_t,
            TIME_FORMAT(MAX(end_time), '%H:%i') AS end_t
     FROM Doctor_schedule
     WHERE doctor_id = ? AND slot_type = 'available' AND date >= CURDATE()
     GROUP BY DAYOFWEEK(date), LEFT(DAYNAME(date), 3)
     ORDER BY DAYOFWEEK(date)`,
    [doctorId]
  );

  if (!rows.length) {
    await query('UPDATE Doctor SET availability = NULL WHERE doctor_id = ?', [doctorId]);
    return;
  }

  const sameHours = rows.every(r => r.start_t === rows[0].start_t && r.end_t === rows[0].end_t);
  const summary = sameHours
    ? `${rows.map(r => r.day_short).join(', ')} (${rows[0].start_t} - ${rows[0].end_t})`
    : rows.map(r => `${r.day_short} ${r.start_t}-${r.end_t}`).join(', ');

  await query(
    'UPDATE Doctor SET availability = ? WHERE doctor_id = ?',
    [summary.slice(0, 120), doctorId]
  );
}

// View doctor's saved schedule (groups repeating weekly slots cleanly)
// GET /api/doctors/schedule
router.get('/schedule', async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT
         MIN(slot_id) AS slot_id,
         CASE
           WHEN COUNT(*) > 1 THEN CONCAT(
             'Every ', DAYNAME(date), ' (', COUNT(*), ' weeks: ',
             DATE_FORMAT(MIN(date), '%Y-%m-%d'), ' to ', DATE_FORMAT(MAX(date), '%Y-%m-%d'), ')'
           )
           ELSE DATE_FORMAT(MIN(date), '%Y-%m-%d')
         END AS date,
         start_time,
         end_time,
         slot_type
       FROM Doctor_schedule
       WHERE doctor_id = ? AND date >= CURDATE()
       GROUP BY DAYOFWEEK(date), DAYNAME(date), start_time, end_time, slot_type
       ORDER BY DAYOFWEEK(date), start_time`,
      [req.user.id]
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
});

// Set/save doctor's schedule slot (supports weekly recurring or single date)
// POST /api/doctors/schedule
router.post('/schedule', async (req, res, next) => {
  try {
    const start = time(req.body.start_time);
    const end = time(req.body.end_time);
    const type = req.body.slot_type || 'available';
    const mode = req.body.mode === 'weekly' ? 'weekly' : 'single';

    if (end <= start || !['available', 'break'].includes(type)) {
      fail('Choose a valid start time, end time, and slot type.');
    }

    let datesToSave;
    if (mode === 'weekly') {
      const dow = Number(req.body.day_of_week);
      if (!Number.isInteger(dow) || dow < 0 || dow > 6) {
        fail('Choose a valid day of the week.');
      }
      datesToSave = getDatesForWeekday(dow, 52);
    } else {
      datesToSave = [date(req.body.date)];
    }

    const placeholders = datesToSave.map(() => '(?, ?, ?, ?, ?)').join(', ');
    const params = datesToSave.flatMap(d => [req.user.id, d, start, end, type]);

    await query(
      `INSERT INTO Doctor_schedule (doctor_id, date, start_time, end_time, slot_type)
       VALUES ${placeholders}
       ON DUPLICATE KEY UPDATE end_time = VALUES(end_time), slot_type = VALUES(slot_type)`,
      params
    );

    await syncDoctorAvailability(req.user.id);

    res.json({
      message: mode === 'weekly'
        ? `Weekly schedule saved for the next ${datesToSave.length} weeks.`
        : 'Schedule saved.'
    });
  } catch (error) {
    next(error);
  }
});






module.exports=router;

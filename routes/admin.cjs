const express = require('express');
const router = express.Router();
const { query, text, email, fail, transaction } = require('./helpers.cjs');
const { requireLogin, createSession, roleOnly} = require('./auth.cjs');

// Admin registration
router.post('/', async (req, res, next) => {
  try {
    const adminName = text(req.body.name, 'Name', 100);
    const hospitalName = text(req.body.hospital_name, 'Hospital name', 150);
    const hospitalLocation = text(req.body.hospital_loc, 'Hospital location', 200);
    const adminEmail = email(req.body.email);
    if (!req.body.password) fail('Password is required.');
    const passwordHash = text(req.body.password);

    // Check if email already exists
    const existing = await query(
      'SELECT admin_id FROM hospital_admin WHERE email = ? LIMIT 1',
      [adminEmail]
    );
    if (existing.length > 0) {
      fail('An admin with this email is already registered.', 409);
    }

    const result = await query(
      `INSERT INTO hospital_admin (admin_name, hospital_name, hospital_location, email, password_hash)
       VALUES (?, ?, ?, ?, ?)`,
      [adminName, hospitalName, hospitalLocation, adminEmail, passwordHash]
    );

    const admin = {
      admin_id: result.insertId,
      admin_name: adminName,
      hospital_name: hospitalName,
      hospital_location: hospitalLocation,
      email: adminEmail
    };

    res.status(201).json({ admin, message: 'Admin account created.' });

  } catch (error) {
    next(error);
  }
});

// POST /api/admin/login
// Admin login
router.post('/login', async (req, res, next) => {
  try {
    const adminEmail = email(req.body.email);
    const password = req.body.password;

    if (!password) {
      fail('Password is required.');
    }

    const admins = await query(
      'SELECT admin_id, admin_name, hospital_name, hospital_location, email FROM hospital_admin WHERE email = ? AND password_hash = ?',
      [adminEmail, password]
    );

    if (admins.length === 0) {
      fail('Invalid email or password.', 401);
    }

    const admin = admins[0];

    res.status(200).json({
      admin: admin,
      token: createSession('admin', admin.admin_id),
      message: 'Login successful.'
    });

  } catch (error) {
    next(error);
  }
});

// POST /api/admin/doctors
// Register a doctor under the admin
router.post('/doctors', async (req, res, next) => {
  try {
    const adminId = Number(req.user?.id || req.body.admin_id);
    if (!adminId) fail('Admin ID is required.');

    const name = text(req.body.name, 'Name', 100);
    const doctorEmail = email(req.body.email);
    if (!req.body.password) fail('Password is required.');
    const passwordHash = text(req.body.password);

    // Accept comma-separated string (e.g. "Cardiology, Internal Medicine") or array
    const rawSpecs = req.body.specialization ?? req.body.specializations ?? '';
    const specList = (Array.isArray(rawSpecs) ? rawSpecs : String(rawSpecs).split(','))
      .map(s => s.trim().slice(0, 100))
      .filter(Boolean);

    // Remove duplicates (case-insensitive) to avoid PRIMARY KEY errors
    const uniqueSpecs = [];
    const seen = new Set();
    for (const spec of specList) {
      const key = spec.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        uniqueSpecs.push(spec);
      }
    }

    const existing = await query(
      'SELECT doctor_id FROM Doctor WHERE email = ? LIMIT 1',
      [doctorEmail]
    );
    if (existing.length > 0) {
      fail('A doctor with this email is already registered.', 409);
    }

    const doctorId = await transaction(async (connection) => {
      const [result] = await connection.execute(
        'INSERT INTO Doctor (name, availability, rating, admin_id, email, password_hash) VALUES (?, NULL, NULL, ?, ?, ?)',
        [name, adminId, doctorEmail, passwordHash]
      );

      const newDoctorId = result.insertId;

      if (uniqueSpecs.length > 0) {
        const placeholders = uniqueSpecs.map(() => '(?, ?)').join(', ');
        const params = uniqueSpecs.flatMap(spec => [newDoctorId, spec]);
        await connection.execute(
          `INSERT INTO Doctor_specialization (doctor_id, specialization) VALUES ${placeholders}`,
          params
        );
      }

      return newDoctorId;
    });

    const doctor = {
      doctor_id: doctorId,
      name,
      availability: null,
      rating: null,
      admin_id: adminId,
      email: doctorEmail,
      specialization: uniqueSpecs.join(', ')
    };

    res.status(201).json({ doctor, message: 'Doctor registered.' });
  } catch (error) {
    next(error);
  }
});




//------------------------------Naseef-----------------------------------------

router.use(requireLogin, roleOnly('admin'));

// View all appointments under this admin's hospital
// GET /api/admin/appointments
router.get('/appointments', async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT a.*, d.name AS doctor_name, p.name AS patient_name
       FROM Appointment a
       JOIN Doctor d ON a.doctor_id = d.doctor_id
       JOIN Patient p ON a.patient_id = p.patient_id
       WHERE a.admin_id = ? AND a.status IN ('Pending', 'Confirmed')
       ORDER BY a.date ASC, a.time ASC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
});

// View patients who have an appointment at this admin's hospital
// GET /api/admin/patients
router.get('/patients', async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT p.patient_id, p.name, p.email, p.location,
         (SELECT GROUP_CONCAT(h.medical_condition SEPARATOR '; ')
          FROM Patient_medical_history h
          WHERE h.patient_id = p.patient_id) AS medical_history
       FROM Patient p
       WHERE EXISTS (
         SELECT 1 FROM Appointment a
         WHERE a.patient_id = p.patient_id AND a.admin_id = ?
       )`,
      [req.user.id]
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
});

router.get('/doctors', async (req,res) => {
  res.json(await query(`SELECT d.doctor_id,d.name,d.email,d.availability,d.rating, (SELECT GROUP_CONCAT(s.specialization SEPARATOR ', ') FROM Doctor_specialization s WHERE s.doctor_id=d.doctor_id) AS specialization FROM Doctor d WHERE d.admin_id=?`,[req.user.id]));
});

module.exports = router;
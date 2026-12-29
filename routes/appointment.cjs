const express = require('express');
const router = express.Router();
const { query, id, date, time, fail, transaction } = require('./helpers.cjs');
const { requireLogin, roleOnly } = require('./auth.cjs');

const ALLOWED_STATUSES = new Set(['Confirmed', 'Completed', 'Cancelled']);
const OWNER_COLUMN_BY_ROLE = {
  doctor: 'doctor_id',
  patient: 'patient_id'
};

router.use(requireLogin);

function getDhakaNow() {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Dhaka',
    dateStyle: 'short',
    timeStyle: 'medium'
  }).format(new Date());
}


// prevents past booking and double booking
async function checkSlot(connection, doctorId, day, clock, excludeId = 0) {
  const [doctors] = await connection.execute(
    'SELECT admin_id FROM Doctor WHERE doctor_id = ? FOR UPDATE',
    [doctorId]
  );
  if (!doctors.length) fail('Doctor not found.', 404);

  if (`${day} ${clock}` <= getDhakaNow()) {
    fail('Choose a future appointment.');
  }

  const [bookings] = await connection.execute(
    `SELECT appointment_id
     FROM Appointment
     WHERE doctor_id = ?
       AND date = ?
       AND time = ?
       AND status <> 'Cancelled'
       AND appointment_id <> ?`,
    [doctorId, day, clock, excludeId]
  );
  if (bookings.length) fail('That slot is no longer available.', 409);

  return doctors[0].admin_id;
}


// sets the appointment status to cancelled
async function setAppointmentCancelled(appointmentId, ownerColumn, ownerId) {
  const result = await query(
    `UPDATE Appointment
     SET status = 'Cancelled'
     WHERE appointment_id = ? AND ${ownerColumn} = ?`,
    [appointmentId, ownerId]
  );
  if (!result.affectedRows) fail('Appointment not found.', 404);
}


// Patient books appointments
// POST /api/appointments
router.post('/', roleOnly('patient'), async (req, res, next) => {
  try {
    const doctorId = id(req.body.doctor_id);
    const day = date(req.body.date);
    const clock = time(req.body.time);

    await transaction(async (connection) => {
      const adminId = await checkSlot(connection, doctorId, day, clock);
      await connection.execute(
        `INSERT INTO Appointment (status, time, date, patient_id, doctor_id, admin_id)
         VALUES ('Pending', ?, ?, ?, ?, ?)`,
        [clock, day, req.user.id, doctorId, adminId]
      );
    });

    res.status(201).json({
      message: 'Appointment requested. Waiting for doctor approval.'
    });
  } catch (error) {
    next(error);
  }
});


// Doctor confirms of cancels appointment
// POST /api/appointments/:appointmentId/status
router.post('/:appointmentId/status', async (req, res, next) => {
  try {
    const appointmentId = id(req.params.appointmentId);
    const { status } = req.body;

    const ownerColumns = {
      doctor: 'doctor_id',
      admin: 'admin_id'
    };
    const ownerColumn = ownerColumns[req.user.role];
    if (!ownerColumn) fail('Access denied.', 403);

    if (!ALLOWED_STATUSES.has(status)) {
      fail('Status must be Confirmed, Completed, or Cancelled.');
    }

    if (status === 'Cancelled') {
      await setAppointmentCancelled(appointmentId, ownerColumn, req.user.id);
    } else {
      const result = await query(
        `UPDATE Appointment
         SET status = ?
         WHERE appointment_id = ? AND ${ownerColumn} = ?`,
        [status, appointmentId, req.user.id]
      );
      if (!result.affectedRows) fail('Appointment not found.', 404);
    }

    res.json({ message: `Appointment marked as ${status}.` });
  } catch (error) {
    next(error);
  }
});


// Cancelling an appointment
// POST /api/appointments/:appointmentId/cancel
router.post('/:appointmentId/cancel', async (req, res, next) => {
  try {
    const appointmentId = id(req.params.appointmentId);
    const ownerColumns = {
      doctor: 'doctor_id',
      patient: 'patient_id',
      admin: 'admin_id'
    };
    const ownerColumn = ownerColumns[req.user.role];
    if (!ownerColumn) fail('Access denied.', 403);

    const result = await query(
      `UPDATE Appointment 
       SET status = 'Cancelled' 
      WHERE appointment_id = ? AND ${ownerColumn} = ?`,
      [appointmentId, req.user.id]
    );
    if (!result.affectedRows) fail('Appointment not found.', 404);

    res.json({ message: 'Appointment cancelled.' });
  } catch (error) {
    next(error);
  }
});


// POST /api/appointments/:appointmentId/reschedule
router.post('/:appointmentId/reschedule', roleOnly('patient'), async (req, res, next) => {
  try {
    const appointmentId = id(req.params.appointmentId);
    const day = date(req.body.date);
    const clock = time(req.body.time);

    await transaction(async (connection) => {
      const [rows] = await connection.execute(
        `SELECT * 
        FROM Appointment 
        WHERE appointment_id = ? AND patient_id = ?`,
        [appointmentId, req.user.id]
      );
      const appointment = rows[0];
      if (!appointment || !['Pending', 'Confirmed'].includes(appointment.status)) {
        fail('Appointment cannot be rescheduled.', 409);
      }

      await checkSlot(connection, appointment.doctor_id, day, clock, appointmentId);

      const [result] = await connection.execute(
        `UPDATE Appointment
         SET date = ?, time = ?, status = 'Pending'
         WHERE appointment_id = ? AND status IN ('Pending', 'Confirmed')`,
        [day, clock, appointmentId]
      );
      if (!result.affectedRows) fail('Appointment has changed.', 409);
    });

    res.json({ message: 'Appointment rescheduled. Await confirmation.' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
-- Run ONCE after importing your original schema (MariaDB / XAMPP).
-- Existing tables and rows are preserved. Existing placeholder passwords must be reset.
USE medguide_db;
ALTER TABLE Hospital_admin ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255) NULL;
ALTER TABLE Doctor ADD COLUMN IF NOT EXISTS email VARCHAR(120) NULL UNIQUE;
ALTER TABLE Doctor ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255) NULL;
ALTER TABLE Appointment ADD COLUMN IF NOT EXISTS cancellation_reason TEXT NULL;
-- Cancelled appointments must not block a new reservation at the same time.
-- In the supplied schema the original unnamed unique index is normally named doctor_id.
-- Add the replacement before removing that index so the doctor foreign key stays indexed.
-- If your live schema uses another index name, inspect SHOW INDEX FROM Appointment.
ALTER TABLE Appointment ADD COLUMN IF NOT EXISTS active_slot TINYINT AS (CASE WHEN status = 'Cancelled' THEN NULL ELSE 1 END) PERSISTENT;
ALTER TABLE Appointment ADD UNIQUE INDEX IF NOT EXISTS unique_active_slot (doctor_id, date, time, active_slot);
ALTER TABLE Appointment DROP INDEX IF EXISTS doctor_id;
CREATE TABLE IF NOT EXISTS Doctor_schedule (
  slot_id INT AUTO_INCREMENT PRIMARY KEY,
  doctor_id INT NOT NULL, date DATE NOT NULL, start_time TIME NOT NULL, end_time TIME NOT NULL,
  slot_type ENUM('available','break') NOT NULL,
  UNIQUE (doctor_id,date,start_time,end_time,slot_type),
  FOREIGN KEY (doctor_id) REFERENCES Doctor(doctor_id) ON DELETE CASCADE
);
ALTER TABLE Disease_awareness_prevention ADD COLUMN IF NOT EXISTS link VARCHAR(500) NULL;
ALTER TABLE Doctor MODIFY COLUMN availability VARCHAR(120) NULL DEFAULT NULL;
CREATE TABLE IF NOT EXISTS Follow_up (
  follow_up_id INT AUTO_INCREMENT PRIMARY KEY,
  doctor_id INT NOT NULL, patient_id INT NOT NULL, date DATE NOT NULL, message TEXT NOT NULL,
  FOREIGN KEY(doctor_id) REFERENCES Doctor(doctor_id) ON DELETE CASCADE,
  FOREIGN KEY(patient_id) REFERENCES Patient(patient_id) ON DELETE CASCADE
);


ALTER TABLE Doctor_rating
  ADD INDEX idx_doctor_rating_patient (patient_id),
  DROP PRIMARY KEY,
  ADD COLUMN rating_id INT AUTO_INCREMENT PRIMARY KEY FIRST,
  ADD COLUMN appointment_id INT NULL UNIQUE AFTER doctor_id,
  ADD CONSTRAINT fk_rating_appointment
    FOREIGN KEY (appointment_id) REFERENCES Appointment(appointment_id) ON DELETE CASCADE;
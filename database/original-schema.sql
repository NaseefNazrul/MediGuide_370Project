CREATE DATABASE IF NOT EXISTS medguide_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE medguide_db;

-- 1. Hospital_admin
CREATE TABLE Hospital_admin (
    admin_id INT AUTO_INCREMENT PRIMARY KEY,
    admin_name VARCHAR(100) NOT NULL,
    hospital_name VARCHAR(150) NOT NULL,
    hospital_location VARCHAR(200) NOT NULL,
    email VARCHAR(120) NOT NULL UNIQUE
);

-- 2. Patient
CREATE TABLE Patient (
    patient_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(120) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    location VARCHAR(150) NOT NULL
);

-- 3. Patient_medical_history (Multivalued attribute from Patient)
CREATE TABLE Patient_medical_history (
    patient_id INT NOT NULL,
    medical_condition VARCHAR(200) NOT NULL,
    PRIMARY KEY (patient_id, medical_condition),
    FOREIGN KEY (patient_id) REFERENCES Patient(patient_id) ON DELETE CASCADE
);

-- 4. Doctor (Managed 1:N by Hospital_admin)
CREATE TABLE Doctor (
    doctor_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    availability VARCHAR(120) NOT NULL DEFAULT 'Sat-Thu (10:00 AM - 4:00 PM)',
    rating DECIMAL(3,2) DEFAULT 0.00,
    admin_id INT NOT NULL,
    FOREIGN KEY (admin_id) REFERENCES Hospital_admin(admin_id) ON DELETE RESTRICT
);

-- 5. Doctor_specialization (Connects directly to your ML symptom-to-specialist prompt)
CREATE TABLE Doctor_specialization (
    doctor_id INT NOT NULL,
    specialization VARCHAR(100) NOT NULL,
    PRIMARY KEY (doctor_id, specialization),
    FOREIGN KEY (doctor_id) REFERENCES Doctor(doctor_id) ON DELETE CASCADE
);

-- 6. Appointment
CREATE TABLE Appointment (
    appointment_id INT AUTO_INCREMENT PRIMARY KEY,
    status ENUM('Pending', 'Confirmed', 'Completed', 'Cancelled') DEFAULT 'Pending',
    time TIME NOT NULL,
    date DATE NOT NULL,
    patient_id INT NOT NULL,
    doctor_id INT NOT NULL,
    admin_id INT NOT NULL,
    FOREIGN KEY (patient_id) REFERENCES Patient(patient_id) ON DELETE CASCADE,
    FOREIGN KEY (doctor_id) REFERENCES Doctor(doctor_id) ON DELETE CASCADE,
    FOREIGN KEY (admin_id) REFERENCES Hospital_admin(admin_id) ON DELETE RESTRICT,
    UNIQUE (doctor_id, date, time)
);

-- 7. Disease_awareness_prevention
CREATE TABLE Disease_awareness_prevention (
    disease_id INT AUTO_INCREMENT PRIMARY KEY,
    disease_name VARCHAR(150) NOT NULL,
    prevention_tips TEXT NOT NULL,
    admin_id INT NOT NULL,
    publish_date DATE NOT NULL,
    FOREIGN KEY (admin_id) REFERENCES Hospital_admin(admin_id) ON DELETE CASCADE
);

-- 8. Views (M:N Patient views Disease_awareness_prevention)
CREATE TABLE Views (
    patient_id INT NOT NULL,
    disease_id INT NOT NULL,
    viewed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (patient_id, disease_id),
    FOREIGN KEY (patient_id) REFERENCES Patient(patient_id) ON DELETE CASCADE,
    FOREIGN KEY (disease_id) REFERENCES Disease_awareness_prevention(disease_id) ON DELETE CASCADE
);

-- 9. Prescription
CREATE TABLE Prescription (
    prescription_id INT AUTO_INCREMENT PRIMARY KEY,
    follow_up_date DATE NULL,
    instruction TEXT NOT NULL,
    patient_id INT NOT NULL,
    doctor_id INT NOT NULL,
    FOREIGN KEY (patient_id) REFERENCES Patient(patient_id) ON DELETE CASCADE,
    FOREIGN KEY (doctor_id) REFERENCES Doctor(doctor_id) ON DELETE CASCADE
);

-- 10. Prescription_medicines (Multivalued attribute from Prescription)
CREATE TABLE Prescription_medicines (
    prescription_id INT NOT NULL,
    medicine_name VARCHAR(150) NOT NULL,
    dosage VARCHAR(100) NOT NULL,
    PRIMARY KEY (prescription_id, medicine_name),
    FOREIGN KEY (prescription_id) REFERENCES Prescription(prescription_id) ON DELETE CASCADE
);

-- 11. Lab_test
CREATE TABLE Lab_test (
    test_id INT AUTO_INCREMENT PRIMARY KEY,
    test_type VARCHAR(120) NOT NULL,
    result TEXT,
    status ENUM('Pending', 'Completed') DEFAULT 'Pending',
    doctor_id INT NOT NULL,
    patient_id INT NOT NULL,
    FOREIGN KEY (doctor_id) REFERENCES Doctor(doctor_id) ON DELETE CASCADE,
    FOREIGN KEY (patient_id) REFERENCES Patient(patient_id) ON DELETE CASCADE
);

-- 12. Doctor_rating (M:N Patient rates Doctor)
CREATE TABLE Doctor_rating (
    patient_id INT NOT NULL,
    doctor_id INT NOT NULL,
    rating_score INT NOT NULL CHECK (rating_score BETWEEN 1 AND 5),
    review_comment TEXT,
    rating_date DATE NOT NULL,
    PRIMARY KEY (patient_id, doctor_id),
    FOREIGN KEY (patient_id) REFERENCES Patient(patient_id) ON DELETE CASCADE,
    FOREIGN KEY (doctor_id) REFERENCES Doctor(doctor_id) ON DELETE CASCADE
);

-- ==========================================
-- SEED DATA (Evercare Hospital Dhaka)
-- ==========================================

INSERT INTO Hospital_admin (admin_name, hospital_name, hospital_location, email) VALUES
('Tanvir Mahmud', 'Evercare Hospital Dhaka', 'Plot 81, Block E, Bashundhara R/A, Dhaka', 'admin.dhaka@evercarebd.com'),
('Nusrat Jahan', 'Evercare Hospital Chattogram', 'Plot H1, Anannya R/A, Chattogram', 'admin.ctg@evercarebd.com');

INSERT INTO Patient (name, email, password_hash, location) VALUES
('Aarav Rahman', 'aarav@mail.com', '$2b$10$examplehash1', 'Bashundhara R/A, Dhaka'),
('Nadia Islam', 'nadia@mail.com', '$2b$10$examplehash2', 'Gulshan-2, Dhaka'),
('Tariq Hasan', 'tariq@mail.com', '$2b$10$examplehash3', 'Uttara, Dhaka'),
('Farhana Akter', 'farhana@mail.com', '$2b$10$examplehash4', 'Dhanmondi, Dhaka'),
('Mehedi Karim', 'mehedi@mail.com', '$2b$10$examplehash5', 'Banani, Dhaka');

INSERT INTO Patient_medical_history (patient_id, medical_condition) VALUES
(1, 'Mild Hypertension'),
(2, 'Seasonal Asthma'),
(3, 'Type 2 Diabetes'),
(5, 'High Cholesterol');

INSERT INTO Doctor (name, availability, rating, admin_id) VALUES
('Prof. Dr. A. Q. M. Reza', 'Sat-Wed (10:00 AM - 3:00 PM)', 4.90, 1),
('Dr. Nikhat Shahla Afsar', 'Sun-Thu (9:30 AM - 2:30 PM)', 4.80, 1),
('Dr. Amit Kapoor', 'Sat-Thu (11:00 AM - 4:00 PM)', 4.75, 1),
('Prof. Dr. Sayeda Rahim', 'Mon-Thu (10:00 AM - 3:00 PM)', 4.85, 1),
('Dr. S. M. Abdullah Al Mamun', 'Sat-Wed (2:00 PM - 6:00 PM)', 4.70, 1);

INSERT INTO Doctor_specialization (doctor_id, specialization) VALUES
(1, 'Cardiology'),
(2, 'Internal Medicine'),
(3, 'Orthopaedics'),
(4, 'Gastroenterology'),
(5, 'Respiratory Medicine');

INSERT INTO Appointment (status, time, date, patient_id, doctor_id, admin_id) VALUES
('Completed', '10:30:00', '2026-12-01', 1, 1, 1),
('Completed', '14:30:00', '2026-12-02', 2, 5, 1),
('Confirmed', '11:00:00', '2026-12-12', 3, 2, 1),
('Pending', '12:00:00', '2026-12-14', 4, 3, 1);

INSERT INTO Disease_awareness_prevention (disease_name, prevention_tips, admin_id, publish_date) VALUES
('Dengue Fever', 'Eliminate standing water, use mosquito repellents, and wear long sleeves.', 1, '2026-11-15'),
('Hypertension', 'Reduce sodium intake, exercise 30 minutes daily, and monitor blood pressure regularly.', 1, '2026-11-20');

INSERT INTO Views (patient_id, disease_id) VALUES (1, 2), (2, 1);

INSERT INTO Prescription (follow_up_date, instruction, patient_id, doctor_id) VALUES
('2026-12-20', 'Take medication after breakfast and avoid excess salt.', 1, 1),
('2026-12-22', 'Use inhaler before bedtime if wheezing occurs.', 2, 5);

INSERT INTO Prescription_medicines (prescription_id, medicine_name, dosage) VALUES
(1, 'Bisoprolol 2.5mg', '1 tablet once daily'),
(2, 'Salbutamol Inhaler', '2 puffs as needed');

INSERT INTO Lab_test (test_type, result, status, doctor_id, patient_id) VALUES
('ECG & Echocardiogram', 'Normal sinus rhythm, Ejection Fraction 60%.', 'Completed', 1, 1),
('Spirometry (PFT)', NULL, 'Pending', 5, 2);

INSERT INTO Doctor_rating (patient_id, doctor_id, rating_score, review_comment, rating_date) VALUES
(1, 1, 5, 'Very thorough cardiac evaluation at Evercare.', '2026-12-01'),
(2, 5, 5, 'Clear explanation and effective treatment.', '2026-12-02');
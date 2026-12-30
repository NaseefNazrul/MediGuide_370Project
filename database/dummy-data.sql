USE medguide_db;

-- ==========================================================
-- 1. ADD DHAKA HOSPITALS (admin_id 1 is already Evercare Dhaka)
-- ==========================================================
INSERT INTO Hospital_admin (admin_name, hospital_name, hospital_location, email, password_hash) VALUES
('Kamrul Hasan', 'Square Hospital Dhaka', '18/F Bir Uttam Qazi Nuruzzaman Sarak, West Panthapath, Dhaka', 'admin@squarehospital.example', '$2b$10$demoHashAdmin1'),
('Farzana Rahman', 'United Hospital Dhaka', 'Plot 15, Road 71, Gulshan-2, Dhaka', 'admin@unitedhospital.example', '$2b$10$demoHashAdmin2'),
('Mahmudul Karim', 'Labaid Specialized Hospital', 'House 06, Road 04, Dhanmondi, Dhaka', 'admin@labaid.example', '$2b$10$demoHashAdmin3'),
('Sadia Afrin', 'Ibn Sina Hospital Dhanmondi', 'House 48, Road 9/A, Dhanmondi, Dhaka', 'admin@ibnsina.example', '$2b$10$demoHashAdmin4');

-- ==========================================================
-- 2. INSERT 16 DOCTORS COVERING ALL 16 ML SPECIALIZATIONS
--    (We store the admin_id dynamically or assume IDs 1, 3, 4, 5, 6
--     since your original seed already created admin_id 1 & 2)
-- ==========================================================
INSERT INTO Doctor (name, email, password_hash, availability, rating, admin_id) VALUES
('Dr. Tariqul Islam',        'tariqul.ent@medguide.local',       '$2b$10$demoHashDoc', 'Sat-Thu (10:00 AM - 2:00 PM)', 4.75, 1),
('Dr. Nasrin Akter',         'nasrin.id@medguide.local',         '$2b$10$demoHashDoc', 'Sun-Thu (11:00 AM - 3:00 PM)', 4.82, 3),
('Dr. Rafiqul Alam',         'rafiqul.derm@medguide.local',      '$2b$10$demoHashDoc', 'Sat-Wed (4:00 PM - 8:00 PM)',  4.78, 4),
('Prof. Dr. Shahinur Begum', 'shahinur.hep@medguide.local',      '$2b$10$demoHashDoc', 'Sun-Thu (9:30 AM - 1:30 PM)',  4.91, 1),
('Dr. Mehedi Hasan',         'mehedi.allergy@medguide.local',    '$2b$10$demoHashDoc', 'Sat-Wed (3:00 PM - 7:00 PM)',  4.68, 5),
('Dr. Farhana Chowdhury',    'farhana.rheum@medguide.local',     '$2b$10$demoHashDoc', 'Mon-Thu (10:00 AM - 2:00 PM)', 4.84, 3),
('Dr. Ashraful Haque',       'ashraful.pulmo@medguide.local',    '$2b$10$demoHashDoc', 'Sat-Thu (5:00 PM - 9:00 PM)',  4.80, 6),
('Dr. Kamruzzaman Khan',     'kamruzzaman.ortho@medguide.local', '$2b$10$demoHashDoc', 'Sun-Thu (10:00 AM - 3:00 PM)', 4.76, 4),
('Dr. Rubina Yasmin',        'rubina.gp@medguide.local',         '$2b$10$demoHashDoc', 'Sat-Thu (9:00 AM - 5:00 PM)',  4.72, 5),
('Dr. Saifur Rahman',        'saifur.im@medguide.local',         '$2b$10$demoHashDoc', 'Sun-Thu (2:00 PM - 6:00 PM)',  4.88, 1),
('Prof. Dr. M. A. Rahim',    'rahim.endo@medguide.local',        '$2b$10$demoHashDoc', 'Sat-Wed (11:00 AM - 3:00 PM)', 4.89, 3),
('Dr. Tahmina Sultana',      'tahmina.gastro@medguide.local',    '$2b$10$demoHashDoc', 'Sun-Thu (4:00 PM - 8:00 PM)',  4.83, 4),
('Prof. Dr. Fazlul Haque',   'fazlul.cardio@medguide.local',     '$2b$10$demoHashDoc', 'Sat-Wed (10:00 AM - 2:00 PM)', 4.94, 6),
('Dr. Imran Kabir',          'imran.neuro@medguide.local',       '$2b$10$demoHashDoc', 'Mon-Thu (3:00 PM - 7:00 PM)',  4.86, 1),
('Dr. Nizam Uddin',          'nizam.uro@medguide.local',         '$2b$10$demoHashDoc', 'Sat-Wed (5:00 PM - 8:30 PM)',  4.79, 5),
('Dr. Shirin Akhter',        'shirin.vascular@medguide.local',   '$2b$10$demoHashDoc', 'Sun-Thu (10:30 AM - 2:30 PM)', 4.81, 3);

-- ==========================================================
-- 3. MAP EXACT ML SPECIALIZATION STRINGS TO THOSE DOCTORS
--    (Using subqueries on email so it never breaks even if your
--     auto-increment doctor_id starts at a different number)
-- ==========================================================
INSERT INTO Doctor_specialization (doctor_id, specialization) VALUES
((SELECT doctor_id FROM Doctor WHERE email = 'tariqul.ent@medguide.local'),       'ENT Specialist'),
((SELECT doctor_id FROM Doctor WHERE email = 'nasrin.id@medguide.local'),         'Infectious Disease Specialist'),
((SELECT doctor_id FROM Doctor WHERE email = 'rafiqul.derm@medguide.local'),      'Dermatologist'),
((SELECT doctor_id FROM Doctor WHERE email = 'shahinur.hep@medguide.local'),      'Hepatologist'),
((SELECT doctor_id FROM Doctor WHERE email = 'mehedi.allergy@medguide.local'),    'Allergist / Immunologist'),
((SELECT doctor_id FROM Doctor WHERE email = 'farhana.rheum@medguide.local'),     'Rheumatologist'),
((SELECT doctor_id FROM Doctor WHERE email = 'ashraful.pulmo@medguide.local'),    'Pulmonologist'),
((SELECT doctor_id FROM Doctor WHERE email = 'kamruzzaman.ortho@medguide.local'), 'Orthopedist'),
((SELECT doctor_id FROM Doctor WHERE email = 'rubina.gp@medguide.local'),         'General Physician'),
((SELECT doctor_id FROM Doctor WHERE email = 'saifur.im@medguide.local'),         'Internal Medicine'),
((SELECT doctor_id FROM Doctor WHERE email = 'rahim.endo@medguide.local'),        'Endocrinologist'),
((SELECT doctor_id FROM Doctor WHERE email = 'tahmina.gastro@medguide.local'),    'Gastroenterologist'),
((SELECT doctor_id FROM Doctor WHERE email = 'fazlul.cardio@medguide.local'),     'Cardiologist'),
((SELECT doctor_id FROM Doctor WHERE email = 'imran.neuro@medguide.local'),       'Neurologist'),
((SELECT doctor_id FROM Doctor WHERE email = 'nizam.uro@medguide.local'),         'Urologist'),
((SELECT doctor_id FROM Doctor WHERE email = 'shirin.vascular@medguide.local'),   'Vascular Surgeon');
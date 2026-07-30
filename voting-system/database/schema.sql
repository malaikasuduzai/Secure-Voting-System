-- ============================================================
-- EduSpace Seed Data
-- Run AFTER schema.sql:
--   mysql -u root -p eduspace < database/seed.sql
-- ============================================================

USE eduspace;

INSERT INTO roles (id, name) VALUES
    (1, 'student'),
    (2, 'teacher'),
    (3, 'admin')
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- No default admin user is seeded here (we never hardcode a password hash in source).
-- After installing dependencies, run:  node database/createAdmin.js
-- to securely create your first admin account with a real bcrypt hash.

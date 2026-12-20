-- Jalankan file ini di MySQL (Workbench / phpMyAdmin / terminal)
CREATE DATABASE IF NOT EXISTS medq;
USE medq;

CREATE TABLE IF NOT EXISTS users (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  google_id  VARCHAR(50)  NOT NULL UNIQUE,
  name       VARCHAR(100) NOT NULL,
  email      VARCHAR(100) NOT NULL UNIQUE,
  photo      VARCHAR(255),
  role       ENUM('pasien','admin') NOT NULL DEFAULT 'pasien',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================================
-- MediQ: skema database (MySQL 8). Dijalankan otomatis oleh kontainer `db`
-- saat volume masih kosong (folder ini di-mount ke /docker-entrypoint-initdb.d).
-- =====================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS resep_obat, rekam_medis, notifikasi, riwayat_jadwal, antrean,
  jadwal_libur, jadwal_praktik, dokter, poli, pasien, reset_password, pengguna;

SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------------
-- PENGGUNA: semua akun yang bisa login.
-- role: admin_klinik | petugas | pasien (sebelumnya admin | pasien).
--        Dokter TIDAK punya akun/dasbor; rekam medis diisi staf klinik di sisi admin.
-- password boleh NULL: pasien login dengan Google (Firebase)
-- firebase_uid: identitas akun Google dari Firebase Authentication
-- updated_at, deleted_at: hapus akun = soft delete (rekam medis tetap disimpan)
-- ---------------------------------------------------------------------
CREATE TABLE pengguna (
  id_user       INT UNSIGNED NOT NULL AUTO_INCREMENT,
  username      VARCHAR(30) NULL COMMENT 'hanya staf',
  email         VARCHAR(100) NOT NULL,
  nama          VARCHAR(100) NOT NULL,
  password      VARCHAR(255) NULL COMMENT 'hash bcrypt; NULL untuk akun Google',
  firebase_uid  VARCHAR(128) NULL COMMENT 'uid Firebase; hanya akun pasien',
  role          ENUM('admin_klinik', 'petugas', 'pasien') NOT NULL,
  status_aktif  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at    DATETIME NULL,
  PRIMARY KEY (id_user),
  UNIQUE KEY uk_pengguna_username (username),
  UNIQUE KEY uk_pengguna_email (email),
  UNIQUE KEY uk_pengguna_firebase (firebase_uid),
  -- Setiap akun punya cara login: kata sandi (staf) atau Google (pasien).
  CONSTRAINT ck_pengguna_login CHECK (password IS NOT NULL OR firebase_uid IS NOT NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- RESET_PASSWORD: tetap seperti ERD kelompok, hanya dipakai akun staf.
CREATE TABLE reset_password (
  id_reset    INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_user     INT UNSIGNED NOT NULL,
  token       VARCHAR(100) NOT NULL COMMENT 'simpan hash token, bukan token aslinya',
  expired_at  DATETIME NOT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_reset),
  UNIQUE KEY uk_reset_token (token),
  CONSTRAINT fk_reset_user FOREIGN KEY (id_user) REFERENCES pengguna (id_user) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- PASIEN: data pasien, dengan atau tanpa akun.
-- id_user boleh NULL: pasien walk-in & anggota keluarga tidak punya akun
-- nik (unik), no_rm, nama: walk-in tidak punya PENGGUNA, jadi nama disimpan di sini
-- id_penanggung: akun yang mendaftarkan anggota keluarga (opsional)
-- ---------------------------------------------------------------------
CREATE TABLE pasien (
  id_pasien      INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_user        INT UNSIGNED NULL COMMENT 'akun milik pasien sendiri (unik bila ada)',
  id_penanggung  INT UNSIGNED NULL COMMENT 'akun yang mendaftarkan pasien ini (anggota keluarga)',
  nik            CHAR(16) NOT NULL,
  no_rm          VARCHAR(10) NULL COMMENT 'nomor rekam medis klinik',
  nama           VARCHAR(100) NOT NULL,
  no_hp          VARCHAR(15) NULL,
  tgl_lahir      DATE NULL,
  alamat         TEXT NULL,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_pasien),
  UNIQUE KEY uk_pasien_user (id_user),
  UNIQUE KEY uk_pasien_nik (nik),
  UNIQUE KEY uk_pasien_rm (no_rm),
  KEY ix_pasien_penanggung (id_penanggung),
  CONSTRAINT fk_pasien_user FOREIGN KEY (id_user) REFERENCES pengguna (id_user) ON DELETE SET NULL,
  CONSTRAINT fk_pasien_penanggung FOREIGN KEY (id_penanggung) REFERENCES pengguna (id_user) ON DELETE SET NULL,
  CONSTRAINT ck_pasien_nik CHECK (nik REGEXP '^[0-9]{16}$')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- POLI
-- kode: huruf awalan nomor antrean (A-014), ruang, deskripsi
-- ---------------------------------------------------------------------
CREATE TABLE poli (
  id_poli    INT UNSIGNED NOT NULL AUTO_INCREMENT,
  kode       CHAR(1) NOT NULL COMMENT 'awalan nomor antrean, mis. A',
  nama_poli  VARCHAR(50) NOT NULL,
  ruang      VARCHAR(30) NOT NULL,
  deskripsi  VARCHAR(200) NULL,
  status_aktif BOOLEAN NOT NULL DEFAULT TRUE COMMENT 'nonaktif = tidak tampil & tidak menerima antrean; tidak dihapus',
  PRIMARY KEY (id_poli),
  UNIQUE KEY uk_poli_kode (kode)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- DOKTER: data dokter saja (tanpa akun), sama seperti ERD kelompok.
-- Satu poli boleh punya beberapa dokter; pasien memilih dokter & jam praktiknya
-- (seperti RS JIH). Nomor antrean dihitung per jadwal dokter, jadi papan
-- antrean publik / layar TV ditampilkan per dokter.
-- spesialisasi: ditampilkan di kartu pilih dokter
-- ---------------------------------------------------------------------
CREATE TABLE dokter (
  id_dokter     INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_poli       INT UNSIGNED NOT NULL,
  nama_dokter   VARCHAR(100) NOT NULL,
  spesialisasi  VARCHAR(100) NULL COMMENT 'mis. Dokter umum, Sp.PD',
  status_aktif  BOOLEAN NOT NULL DEFAULT TRUE COMMENT 'nonaktif = keluar dari jadwal & pendaftaran; riwayat tetap',
  PRIMARY KEY (id_dokter),
  KEY ix_dokter_poli (id_poli),
  CONSTRAINT fk_dokter_poli FOREIGN KEY (id_poli) REFERENCES poli (id_poli)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- JADWAL_PRAKTIK: jadwal mingguan, satu baris per dokter per hari.
-- hari jadi ENUM supaya tidak ada salah ketik
-- UNIQUE (id_dokter, hari), CHECK jam & kuota
-- Kuota penuh dihitung dari ANTREAN (lihat view v_kuota_harian), tidak disimpan.
-- ---------------------------------------------------------------------
CREATE TABLE jadwal_praktik (
  id_jadwal    INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_dokter    INT UNSIGNED NOT NULL,
  hari         ENUM('senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu', 'minggu') NOT NULL,
  jam_mulai    TIME NULL COMMENT 'NULL bila praktik = FALSE',
  jam_selesai  TIME NULL,
  kuota        SMALLINT UNSIGNED NOT NULL COMMENT 'kuota total (online + walk-in)',
  kuota_online SMALLINT UNSIGNED NULL COMMENT 'batas pendaftaran online; NULL = sama dengan kuota',
  praktik      BOOLEAN NOT NULL DEFAULT TRUE COMMENT 'FALSE = dokter libur di hari ini',
  PRIMARY KEY (id_jadwal),
  UNIQUE KEY uk_jadwal_dokter_hari (id_dokter, hari),
  CONSTRAINT fk_jadwal_dokter FOREIGN KEY (id_dokter) REFERENCES dokter (id_dokter),
  -- jam boleh kosong di hari libur; di hari praktik wajib ada dan selesai > mulai
  CONSTRAINT ck_jadwal_jam CHECK (praktik = FALSE OR (jam_mulai IS NOT NULL AND jam_selesai > jam_mulai)),
  CONSTRAINT ck_jadwal_kuota CHECK (kuota BETWEEN 1 AND 200),
  CONSTRAINT ck_jadwal_kuota_online CHECK (kuota_online IS NULL OR kuota_online <= kuota)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- JADWAL_LIBUR: dokter libur / jam berubah pada TANGGAL tertentu
-- (cuti, rapat), tanpa mengubah jadwal mingguan. Hapus tabel ini bila tidak dipakai.
-- ---------------------------------------------------------------------
CREATE TABLE jadwal_libur (
  id_libur     INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_dokter    INT UNSIGNED NOT NULL,
  tanggal      DATE NOT NULL,
  jam_mulai    TIME NULL COMMENT 'NULL = libur sehari penuh',
  jam_selesai  TIME NULL,
  alasan       VARCHAR(200) NOT NULL,
  id_user      INT UNSIGNED NOT NULL COMMENT 'admin yang mencatat',
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_libur),
  UNIQUE KEY uk_libur_dokter_tanggal (id_dokter, tanggal),
  CONSTRAINT fk_libur_dokter FOREIGN KEY (id_dokter) REFERENCES dokter (id_dokter),
  CONSTRAINT fk_libur_user FOREIGN KEY (id_user) REFERENCES pengguna (id_user)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- ANTREAN
-- Status (urutan normal): menunggu → check_in → dipanggil → selesai
--   dilewati : tidak hadir saat dipanggil, bisa dipanggil kembali
--   batal    : dibatalkan pasien/petugas
--   hangus   : tidak check-in sampai jam praktik selesai
-- kode_booking (isi QR), jenis_pasien, keluhan, sumber, jumlah_panggil,
--        waktu_dipanggil, waktu_selesai, alasan_batal, dibuat_oleh, created_at, updated_at
-- UNIQUE (id_jadwal, tanggal, no_antrean): nomor tidak pernah ganda
-- aktif_key: satu antrean AKTIF per pasien per tanggal (aturan README)
-- checkin_via / checkin_oleh: check-in di anjungan mandiri (scan QR / ketik
--        kode booking) atau oleh petugas di loket
-- id_antrean_asal: antrean hasil JADWAL ULANG menunjuk antrean lamanya
--        (antrean lama berstatus batal dengan alasan "Dijadwal ulang")
-- ---------------------------------------------------------------------
CREATE TABLE antrean (
  id_antrean       INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_pasien        INT UNSIGNED NOT NULL,
  id_jadwal        INT UNSIGNED NOT NULL,
  tanggal          DATE NOT NULL,
  no_antrean       SMALLINT UNSIGNED NOT NULL COMMENT 'ditampilkan sebagai <kode poli>-<3 digit>, mis. A-014',
  kode_booking     VARCHAR(20) NOT NULL COMMENT 'mis. MQ-20261203-0014; isi QR check-in',
  jenis_pasien     ENUM('umum', 'bpjs') NOT NULL DEFAULT 'umum',
  keluhan          VARCHAR(200) NULL,
  sumber           ENUM('online', 'walk_in') NOT NULL,
  status           ENUM('menunggu', 'check_in', 'dipanggil', 'dilewati', 'selesai', 'batal', 'hangus') NOT NULL DEFAULT 'menunggu',
  jumlah_panggil   TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'naik setiap Panggil ulang',
  waktu_checkin    DATETIME NULL,
  checkin_via      ENUM('anjungan', 'petugas') NULL,
  checkin_oleh     INT UNSIGNED NULL COMMENT 'petugas yang melakukan check-in manual',
  waktu_dipanggil  DATETIME NULL,
  waktu_selesai    DATETIME NULL,
  alasan_batal     VARCHAR(200) NULL,
  dibuat_oleh      INT UNSIGNED NULL COMMENT 'akun pasien (online) atau petugas (walk-in)',
  id_antrean_asal  INT UNSIGNED NULL COMMENT 'antrean lama bila ini hasil jadwal ulang',
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  aktif_key        VARCHAR(40) AS (
                     CASE WHEN status IN ('menunggu', 'check_in', 'dipanggil', 'dilewati')
                          THEN CONCAT(id_pasien, '|', tanggal) END
                   ) STORED,
  PRIMARY KEY (id_antrean),
  UNIQUE KEY uk_antrean_nomor (id_jadwal, tanggal, no_antrean),
  UNIQUE KEY uk_antrean_booking (kode_booking),
  UNIQUE KEY uk_antrean_aktif (aktif_key),
  KEY ix_antrean_pasien (id_pasien, tanggal),
  KEY ix_antrean_hari (tanggal, status),
  UNIQUE KEY uk_antrean_asal (id_antrean_asal),
  CONSTRAINT fk_antrean_pasien FOREIGN KEY (id_pasien) REFERENCES pasien (id_pasien),
  CONSTRAINT fk_antrean_jadwal FOREIGN KEY (id_jadwal) REFERENCES jadwal_praktik (id_jadwal),
  CONSTRAINT fk_antrean_pembuat FOREIGN KEY (dibuat_oleh) REFERENCES pengguna (id_user) ON DELETE SET NULL,
  CONSTRAINT fk_antrean_checkin_oleh FOREIGN KEY (checkin_oleh) REFERENCES pengguna (id_user) ON DELETE SET NULL,
  CONSTRAINT fk_antrean_asal FOREIGN KEY (id_antrean_asal) REFERENCES antrean (id_antrean),
  CONSTRAINT ck_antrean_checkin CHECK (waktu_checkin IS NULL OR checkin_via IS NOT NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- REKAM_MEDIS + RESEP_OBAT: README fitur 5 (Must-have).
-- Satu rekam medis per antrean yang selesai diperiksa. Diisi STAF KLINIK
-- (petugas/admin) di halaman admin berdasarkan catatan dokter; id_dokter =
-- dokter yang memeriksa, dicatat_oleh = akun staf yang menginput.
-- ---------------------------------------------------------------------
CREATE TABLE rekam_medis (
  id_rekam    INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_antrean  INT UNSIGNED NOT NULL,
  id_pasien   INT UNSIGNED NOT NULL COMMENT 'disalin dari antrean agar riwayat cepat dicari',
  id_dokter     INT UNSIGNED NOT NULL COMMENT 'dokter yang memeriksa',
  diagnosis     TEXT NOT NULL,
  catatan       TEXT NULL,
  dicatat_oleh  INT UNSIGNED NOT NULL COMMENT 'akun staf yang menginput',
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_rekam),
  UNIQUE KEY uk_rekam_antrean (id_antrean),
  KEY ix_rekam_pasien (id_pasien, created_at),
  CONSTRAINT fk_rekam_antrean FOREIGN KEY (id_antrean) REFERENCES antrean (id_antrean),
  CONSTRAINT fk_rekam_pasien FOREIGN KEY (id_pasien) REFERENCES pasien (id_pasien),
  CONSTRAINT fk_rekam_dokter FOREIGN KEY (id_dokter) REFERENCES dokter (id_dokter),
  CONSTRAINT fk_rekam_staf FOREIGN KEY (dicatat_oleh) REFERENCES pengguna (id_user)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE resep_obat (
  id_resep      INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_rekam      INT UNSIGNED NOT NULL,
  nama_obat     VARCHAR(100) NOT NULL,
  dosis         VARCHAR(50) NOT NULL COMMENT 'mis. 500 mg',
  aturan_pakai  VARCHAR(100) NOT NULL COMMENT 'mis. 3x sehari sesudah makan',
  jumlah        VARCHAR(30) NULL COMMENT 'mis. 10 tablet',
  PRIMARY KEY (id_resep),
  KEY ix_resep_rekam (id_rekam),
  CONSTRAINT fk_resep_rekam FOREIGN KEY (id_rekam) REFERENCES rekam_medis (id_rekam) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- RIWAYAT_JADWAL: jejak perubahan jadwal & kuota.
-- aksi jadi ENUM; data_lama/data_baru jadi JSON
-- alasan (wajib, sesuai halaman admin), id_libur untuk perubahan per tanggal
-- ---------------------------------------------------------------------
CREATE TABLE riwayat_jadwal (
  id_riwayat  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_jadwal   INT UNSIGNED NOT NULL,
  id_libur    INT UNSIGNED NULL,
  id_user     INT UNSIGNED NOT NULL COMMENT 'admin yang mengubah',
  aksi        ENUM('ubah_jadwal', 'ubah_kuota', 'libur_tanggal', 'data_dokter') NOT NULL,
  data_lama   JSON NOT NULL COMMENT 'mis. {"jam_mulai":"13:00","jam_selesai":"17:00"}',
  data_baru   JSON NOT NULL,
  alasan      VARCHAR(200) NOT NULL,
  waktu       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_riwayat),
  KEY ix_riwayat_jadwal (id_jadwal, waktu),
  CONSTRAINT fk_riwayat_jadwal FOREIGN KEY (id_jadwal) REFERENCES jadwal_praktik (id_jadwal),
  CONSTRAINT fk_riwayat_libur FOREIGN KEY (id_libur) REFERENCES jadwal_libur (id_libur) ON DELETE SET NULL,
  CONSTRAINT fk_riwayat_user FOREIGN KEY (id_user) REFERENCES pengguna (id_user)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- NOTIFIKASI: untuk pasien yang antreannya terdampak perubahan jadwal
-- (dan nanti notifikasi lain).
-- id_jadwal boleh NULL
-- jenis, id_riwayat (detail lama → baru), id_antrean (antrean yang terdampak)
-- ---------------------------------------------------------------------
CREATE TABLE notifikasi (
  id_notif    INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_user     INT UNSIGNED NOT NULL COMMENT 'penerima',
  jenis       ENUM('jadwal_berubah', 'antrean') NOT NULL DEFAULT 'jadwal_berubah',
  id_jadwal   INT UNSIGNED NULL,
  id_riwayat  INT UNSIGNED NULL,
  id_antrean  INT UNSIGNED NULL COMMENT 'antrean penerima yang terdampak, bila ada',
  pesan       TEXT NOT NULL,
  dibaca      BOOLEAN NOT NULL DEFAULT FALSE,
  ditanggapi  BOOLEAN NOT NULL DEFAULT FALSE COMMENT 'pasien sudah memilih tetap datang / batal',
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_notif),
  KEY ix_notif_user (id_user, dibaca, created_at),
  CONSTRAINT fk_notif_user FOREIGN KEY (id_user) REFERENCES pengguna (id_user) ON DELETE CASCADE,
  CONSTRAINT fk_notif_jadwal FOREIGN KEY (id_jadwal) REFERENCES jadwal_praktik (id_jadwal) ON DELETE SET NULL,
  CONSTRAINT fk_notif_riwayat FOREIGN KEY (id_riwayat) REFERENCES riwayat_jadwal (id_riwayat) ON DELETE SET NULL,
  CONSTRAINT fk_notif_antrean FOREIGN KEY (id_antrean) REFERENCES antrean (id_antrean) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- VIEW: kuota terpakai per jadwal per tanggal (antrean selain batal dihitung).
-- Dipakai untuk menolak pendaftaran saat kuota penuh dan untuk tampilan "sisa N nomor".
-- Pendaftaran ONLINE ditolak bila sisa_online = 0; WALK-IN ditolak bila sisa = 0.
-- (Tanggal tanpa antrean tidak muncul di view: artinya sisa = kuota.)
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW v_kuota_harian AS
SELECT
  j.id_jadwal,
  a.tanggal,
  j.kuota,
  COALESCE(j.kuota_online, j.kuota) AS kuota_online,
  COUNT(*) AS terpakai,
  SUM(a.sumber = 'online') AS terpakai_online,
  j.kuota - COUNT(*) AS sisa,
  LEAST(COALESCE(j.kuota_online, j.kuota) - SUM(a.sumber = 'online'), j.kuota - COUNT(*)) AS sisa_online
FROM antrean a
JOIN jadwal_praktik j ON j.id_jadwal = a.id_jadwal
WHERE a.status <> 'batal'
GROUP BY j.id_jadwal, a.tanggal, j.kuota, j.kuota_online;

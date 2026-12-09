-- =====================================================================
-- MediQ — data awal (seed) untuk pengembangan & demo.
-- Isinya sama dengan data contoh di frontend (mediq/src/admin/data.js,
-- mediq/src/patient/data.js), jadi tampilan langsung cocok saat disambungkan.
-- Jalankan setelah schema.sql. JANGAN dipakai di server produksi.
-- =====================================================================

SET NAMES utf8mb4;

-- ---------- Akun ----------
-- Kata sandi demo (hash bcrypt, cost 10): siti → petugas123, rudi → admin123.
-- Dokter tidak punya akun.
-- Awalan $2b$ setara dengan $2y$ (PHP/Laravel) dan $2a$; password_verify() dan bcrypt Node menerimanya.
INSERT INTO pengguna (id_user, email, nama, password, firebase_uid, role) VALUES
  (1, 'rudi@klinik-mediq.id', 'Rudi Hartono',     '$2b$10$IRJx4yOjQmwZDXCjcTAz2.geqaaTsb2vOgKWFctSwwX/ReIEtnq8q', NULL, 'admin_klinik'),
  (2, 'siti@klinik-mediq.id', 'Siti Aminah',      '$2b$10$GxgAQkUN3p42V1Vz4WZIe.St3E/IINzyaVR6/N1AwwhDAFTf.sCxe', NULL, 'petugas'),
  -- Pasien login Google: password NULL, firebase_uid diisi saat login pertama.
  (4, 'rani.wulandari@contoh.id', 'Rani Wulandari', NULL, 'demo-rani', 'pasien');

-- ---------- Pasien ----------
INSERT INTO pasien (id_pasien, id_user, id_penanggung, nik, no_rm, nama, no_hp, tgl_lahir, alamat) VALUES
  (1, 4,    NULL, '3273015204900002', '00012345', 'Rani Wulandari',  '081234567890', '1990-04-12', 'Jl. Melati No. 5, Bandung'),
  -- Anggota keluarga: tidak punya akun, didaftarkan lewat akun Rani.
  (2, NULL, 4,    '3273015507180001', '00012346', 'Nadia Wulandari', '081234567890', '2018-07-15', 'Jl. Melati No. 5, Bandung'),
  -- Pasien walk-in: tidak punya akun sama sekali.
  (3, NULL, NULL, '3471010000007919', NULL,       'Ahmad Fauzi',     '085711112222', NULL, NULL);

-- ---------- Poli & dokter ----------
INSERT INTO poli (id_poli, kode, nama_poli, ruang, deskripsi) VALUES
  (1, 'A', 'Poli Umum',           'Ruang 1', 'Pemeriksaan dan konsultasi kesehatan umum.'),
  (2, 'B', 'Poli Gigi',           'Ruang 2', 'Pemeriksaan, perawatan, dan pembersihan gigi.'),
  (3, 'C', 'Poli KIA',            'Ruang 3', 'Kesehatan ibu hamil, bayi, dan anak.'),
  (4, 'D', 'Poli Penyakit Dalam', 'Ruang 4', 'Penyakit dalam orang dewasa, mis. diabetes dan hipertensi.');

INSERT INTO dokter (id_dokter, id_poli, nama_dokter, spesialisasi) VALUES
  (1, 1, 'dr. Rina Pratama',        'Dokter umum'),
  (2, 2, 'drg. Andi Wijaya',        'Dokter gigi'),
  (3, 3, 'dr. Maya Lestari',        'Dokter umum, kesehatan ibu & anak'),
  (4, 4, 'dr. Budi Santoso, Sp.PD', 'Spesialis penyakit dalam'),
  -- Dokter kedua di Poli Umum: contoh pilih dokter dalam satu poli (praktik sore).
  (5, 1, 'dr. Fajar Nugroho',       'Dokter umum');

-- ---------- Jadwal mingguan ----------
-- id_jadwal = (id_dokter - 1) * 6 + urutan hari (senin = 1 ... sabtu = 6)
INSERT INTO jadwal_praktik (id_jadwal, id_dokter, hari, jam_mulai, jam_selesai, kuota, praktik) VALUES
  ( 1, 1, 'senin',  '08:00', '14:00', 30, TRUE),
  ( 2, 1, 'selasa', '08:00', '14:00', 30, TRUE),
  ( 3, 1, 'rabu',   '08:00', '14:00', 30, TRUE),
  ( 4, 1, 'kamis',  '08:00', '14:00', 30, TRUE),
  ( 5, 1, 'jumat',  '08:00', '11:30', 30, TRUE),
  ( 6, 1, 'sabtu',  '08:00', '12:00', 30, TRUE),
  ( 7, 2, 'senin',  '09:00', '13:00', 15, TRUE),
  ( 8, 2, 'selasa', NULL,    NULL,    15, FALSE),
  ( 9, 2, 'rabu',   '09:00', '13:00', 15, TRUE),
  (10, 2, 'kamis',  '09:00', '13:00', 15, TRUE),
  (11, 2, 'jumat',  NULL,    NULL,    15, FALSE),
  (12, 2, 'sabtu',  '09:00', '12:00', 15, TRUE),
  (13, 3, 'senin',  '13:00', '17:00', 20, TRUE),
  (14, 3, 'selasa', '13:00', '17:00', 20, TRUE),
  (15, 3, 'rabu',   NULL,    NULL,    20, FALSE),
  (16, 3, 'kamis',  '13:00', '15:00', 20, TRUE),
  (17, 3, 'jumat',  '13:00', '16:00', 20, TRUE),
  (18, 3, 'sabtu',  NULL,    NULL,    20, FALSE),
  (19, 4, 'senin',  '08:00', '12:00', 20, TRUE),
  (20, 4, 'selasa', NULL,    NULL,    20, FALSE),
  (21, 4, 'rabu',   '08:00', '12:00', 20, TRUE),
  (22, 4, 'kamis',  NULL,    NULL,    20, FALSE),
  (23, 4, 'jumat',  '08:00', '11:00', 20, TRUE),
  (24, 4, 'sabtu',  NULL,    NULL,    20, FALSE),
  (25, 5, 'senin',  '15:00', '20:00', 25, TRUE),
  (26, 5, 'selasa', '15:00', '20:00', 25, TRUE),
  (27, 5, 'rabu',   '15:00', '20:00', 25, TRUE),
  (28, 5, 'kamis',  '15:00', '20:00', 25, TRUE),
  (29, 5, 'jumat',  '15:00', '20:00', 25, TRUE),
  (30, 5, 'sabtu',  NULL,    NULL,    25, FALSE);

-- Kuota online ±70% dari kuota total; sisanya untuk pasien walk-in.
UPDATE jadwal_praktik SET kuota_online = FLOOR(kuota * 0.7);

-- ---------- Antrean (riwayat Rani & keluarga + satu walk-in) ----------
INSERT INTO antrean (id_antrean, id_pasien, id_jadwal, tanggal, no_antrean, kode_booking, jenis_pasien, keluhan, sumber, status,
                     waktu_checkin, checkin_via, checkin_oleh, waktu_dipanggil, waktu_selesai, alasan_batal, dibuat_oleh, id_antrean_asal, created_at) VALUES
  (1, 2, 13, '2026-11-09',  3, 'MQ-20261109-0003', 'bpjs', 'Imunisasi',          'online',  'selesai',
      '2026-11-09 12:50:00', 'anjungan', NULL, '2026-11-09 13:20:00', '2026-11-09 13:35:00', NULL, 4, NULL, '2026-11-08 19:10:00'),
  (2, 1,  9, '2026-11-18',  6, 'MQ-20261118-0006', 'umum', 'Sakit gigi',         'online',  'batal',
      NULL, NULL, NULL, NULL, NULL, 'Dibatalkan oleh pasien', 4, NULL, '2026-11-17 20:00:00'),
  (3, 1,  2, '2026-11-24',  9, 'MQ-20261124-0009', 'umum', 'Batuk dan pilek',    'online',  'selesai',
      '2026-11-24 08:40:00', 'anjungan', NULL, '2026-11-24 09:15:00', '2026-11-24 09:30:00', NULL, 4, NULL, '2026-11-23 21:05:00'),
  (4, 1,  4, '2026-12-03', 14, 'MQ-20261203-0014', 'umum', 'Demam sejak 2 hari', 'online',  'menunggu',
      NULL, NULL, NULL, NULL, NULL, NULL, 4, NULL, '2026-12-01 07:00:00'),
  (5, 2, 16, '2026-12-03',  5, 'MQ-20261203-0005', 'bpjs', 'Kontrol rutin',      'online',  'menunggu',
      NULL, NULL, NULL, NULL, NULL, NULL, 4, NULL, '2026-12-01 07:05:00'),
  (6, 3,  4, '2026-12-03',  1, 'MQ-20261203-0001', 'umum', NULL,                 'walk_in', 'check_in',
      '2026-12-03 06:37:00', 'petugas', 2, NULL, NULL, NULL, 2, NULL, '2026-12-03 06:37:00'),
  -- Contoh jadwal ulang: Rani memindahkan kontrol dari Senin 30 Nov ke dokter sore (dr. Fajar) Selasa 1 Des.
  (7, 1,  1, '2026-11-30', 22, 'MQ-20261130-0022', 'umum', 'Kontrol tekanan darah', 'online', 'batal',
      NULL, NULL, NULL, NULL, NULL, 'Dijadwal ulang', 4, NULL, '2026-11-28 09:00:00'),
  (8, 1, 26, '2026-12-01',  4, 'MQ-20261201-0004', 'umum', 'Kontrol tekanan darah', 'online', 'selesai',
      '2026-12-01 15:10:00', 'anjungan', NULL, '2026-12-01 15:40:00', '2026-12-01 15:55:00', NULL, 4, 7, '2026-11-29 18:30:00');

-- ---------- Rekam medis untuk kunjungan yang selesai (diinput petugas Siti) ----------
INSERT INTO rekam_medis (id_rekam, id_antrean, id_pasien, id_dokter, diagnosis, catatan, dicatat_oleh) VALUES
  (1, 1, 2, 3, 'Imunisasi rutin, kondisi anak sehat.', 'Jadwal imunisasi berikutnya 1 bulan lagi.', 2),
  (2, 3, 1, 1, 'ISPA ringan (infeksi saluran pernapasan atas).', 'Perbanyak minum air putih, istirahat cukup.', 2),
  (3, 8, 1, 5, 'Hipertensi derajat 1, terkontrol.', 'Kurangi garam; kontrol ulang 1 bulan.', 2);

INSERT INTO resep_obat (id_rekam, nama_obat, dosis, aturan_pakai, jumlah) VALUES
  (2, 'Paracetamol', '500 mg', '3x sehari bila demam', '10 tablet'),
  (2, 'Ambroxol',    '30 mg',  '3x sehari sesudah makan', '10 tablet'),
  (3, 'Amlodipine',  '5 mg',   '1x sehari pagi hari', '30 tablet');

-- ---------- Perubahan jadwal & notifikasi ----------
-- Admin mengubah jam praktik Kamis dr. Maya 13:00–17:00 → 13:00–15:00 (sudah tercermin di jadwal di atas).
INSERT INTO riwayat_jadwal (id_riwayat, id_jadwal, id_user, aksi, data_lama, data_baru, alasan, waktu) VALUES
  (1, 16, 1, 'ubah_jadwal', '{"jam_mulai": "13:00", "jam_selesai": "17:00"}', '{"jam_mulai": "13:00", "jam_selesai": "15:00"}',
      'Rapat rutin klinik', '2026-11-30 16:20:00'),
  (2, 14, 1, 'ubah_kuota',  '{"kuota": 25}', '{"kuota": 20}', 'Penyesuaian jumlah perawat', '2026-11-27 10:40:00');

-- Rani menerima notifikasi karena antrean Nadia (C-005, Kamis) terdampak.
INSERT INTO notifikasi (id_user, jenis, id_jadwal, id_riwayat, id_antrean, pesan, dibaca, created_at) VALUES
  (4, 'jadwal_berubah', 16, 1, 5,
      'Jam praktik dr. Maya Lestari hari Kamis berubah menjadi 13.00–15.00. Antrean C-005 tetap berlaku; check-in paling lambat pukul 14.30.',
      FALSE, '2026-11-30 16:20:00');

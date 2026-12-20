-- =====================================================================
-- MediQ: data awal (contoh). Dijalankan sekali, setelah 01-schema.sql.
-- Semua nama, NIK, dan nomor HP di sini FIKTIF. Tanggal antrean dihitung dari
-- hari kontainer database pertama kali dibuat.
-- =====================================================================
SET NAMES utf8mb4;
SET time_zone = '+07:00';

-- Akun demo: siti / petugas123, rudi / admin123 (disimpan sebagai hash bcrypt).
INSERT INTO pengguna (id_user, username, email, nama, password, firebase_uid, role) VALUES
  (1, 'rudi', 'rudi@klinik-mediq.id', 'Rudi Hartono', '$2b$10$IRJx4yOjQmwZDXCjcTAz2.geqaaTsb2vOgKWFctSwwX/ReIEtnq8q', NULL, 'admin_klinik'),
  (2, 'siti', 'siti@klinik-mediq.id', 'Siti Aminah', '$2b$10$GxgAQkUN3p42V1Vz4WZIe.St3E/IINzyaVR6/N1AwwhDAFTf.sCxe', NULL, 'petugas'),
  (4, NULL, 'rani.wulandari@contoh.id', 'Rani Wulandari', NULL, 'demo-rani', 'pasien');

INSERT INTO pasien (id_pasien, id_user, id_penanggung, nik, no_rm, nama, no_hp) VALUES
  (1, 4,    NULL, '3273015204900002', '00012345', 'Rani Wulandari',  '081234567890'),
  (2, NULL, 4,    '3273015507180001', '00012346', 'Nadia Wulandari', '081234567890'),
  (100, NULL, NULL, '3471100000000000', '00001000', 'Ahmad Fauzi', '085700000000'),
  (101, NULL, NULL, '3471100000007919', '00001001', 'Siti Rahmawati', '085700013577'),
  (102, NULL, NULL, '3471100000015838', '00001002', 'Budi Hartono', '085700027154'),
  (103, NULL, NULL, '3471100000023757', '00001003', 'Dewi Lestari', '085700040731'),
  (104, NULL, NULL, '3471100000031676', '00001004', 'Rizky Pratama', '085700054308'),
  (105, NULL, NULL, '3471100000039595', '00001005', 'Nur Aisyah', '085700067885'),
  (106, NULL, NULL, '3471100000047514', '00001006', 'Agus Setiawan', '085700081462'),
  (107, NULL, NULL, '3471100000055433', '00001007', 'Rina Wulandari', '085700095039'),
  (108, NULL, NULL, '3471100000063352', '00001008', 'Hendra Saputra', '085700108616'),
  (109, NULL, NULL, '3471100000071271', '00001009', 'Fitri Handayani', '085700122193'),
  (110, NULL, NULL, '3471100000079190', '00001010', 'Dimas Nugroho', '085700135770'),
  (111, NULL, NULL, '3471100000087109', '00001011', 'Ayu Kartika', '085700149347'),
  (112, NULL, NULL, '3471100000095028', '00001012', 'Yusuf Maulana', '085700162924'),
  (113, NULL, NULL, '3471100000102947', '00001013', 'Lia Anggraini', '085700176501'),
  (114, NULL, NULL, '3471100000110866', '00001014', 'Fajar Ramadhan', '085700190078'),
  (115, NULL, NULL, '3471100000118785', '00001015', 'Indah Permata', '085700203655'),
  (116, NULL, NULL, '3471100000126704', '00001016', 'Bayu Wicaksono', '085700217232'),
  (117, NULL, NULL, '3471100000134623', '00001017', 'Putri Amelia', '085700230809'),
  (118, NULL, NULL, '3471100000142542', '00001018', 'Eko Prasetyo', '085700244386'),
  (119, NULL, NULL, '3471100000150461', '00001019', 'Wulan Sari', '085700257963'),
  (120, NULL, NULL, '3471100000158380', '00001020', 'Arif Hidayat', '085700271540'),
  (121, NULL, NULL, '3471100000166299', '00001021', 'Maya Puspita', '085700285117'),
  (122, NULL, NULL, '3471100000174218', '00001022', 'Teguh Santoso', '085700298694'),
  (123, NULL, NULL, '3471100000182137', '00001023', 'Nadia Safitri', '085700312271'),
  (124, NULL, NULL, '3471100000190056', '00001024', 'Galih Purnomo', '085700325848'),
  (125, NULL, NULL, '3471100000197975', '00001025', 'Ratna Dewi', '085700339425'),
  (126, NULL, NULL, '3471100000205894', '00001026', 'Irfan Hakim', '085700353002'),
  (127, NULL, NULL, '3471100000213813', '00001027', 'Sri Mulyani', '085700366579'),
  (128, NULL, NULL, '3471100000221732', '00001028', 'Andi Kurniawan', '085700380156'),
  (129, NULL, NULL, '3471100000229651', '00001029', 'Laila Fitriani', '085700393733'),
  (130, NULL, NULL, '3471100000237570', '00001030', 'Joko Susilo', '085700407310'),
  (131, NULL, NULL, '3471100000245489', '00001031', 'Mega Utami', '085700420887'),
  (132, NULL, NULL, '3471100000253408', '00001032', 'Rudi Hermawan', '085700434464'),
  (133, NULL, NULL, '3471100000261327', '00001033', 'Tari Oktaviani', '085700448041'),
  (134, NULL, NULL, '3471100000269246', '00001034', 'Wahyu Firmansyah', '085700461618'),
  (135, NULL, NULL, '3471100000277165', '00001035', 'Yuni Astuti', '085700475195'),
  (136, NULL, NULL, '3471100000285084', '00001036', 'Bagus Adi', '085700488772'),
  (137, NULL, NULL, '3471100000293003', '00001037', 'Citra Melati', '085700502349'),
  (138, NULL, NULL, '3471100000300922', '00001038', 'Doni Saputra', '085700515926'),
  (139, NULL, NULL, '3471100000308841', '00001039', 'Eka Novita', '085700529503'),
  (140, NULL, NULL, '3471100000316760', '00001040', 'Ferry Gunawan', '085700543080'),
  (141, NULL, NULL, '3471100000324679', '00001041', 'Gita Ramadhani', '085700556657'),
  (142, NULL, NULL, '3471100000332598', '00001042', 'Hadi Purwanto', '085700570234'),
  (143, NULL, NULL, '3471100000340517', '00001043', 'Intan Maharani', '085700583811'),
  (144, NULL, NULL, '3471100000348436', '00001044', 'Kevin Wijaya', '085700597388'),
  (145, NULL, NULL, '3471100000356355', '00001045', 'Lusi Marlina', '085700610965'),
  (146, NULL, NULL, '3471100000364274', '00001046', 'Mulyadi', '085700624542'),
  (147, NULL, NULL, '3471100000372193', '00001047', 'Novi Anjani', '085700638119'),
  (148, NULL, NULL, '3471100000380112', '00001048', 'Oki Pratama', '085700651696'),
  (149, NULL, NULL, '3471100000388031', '00001049', 'Sari Indah', '085700665273');

INSERT INTO poli (id_poli, kode, nama_poli, ruang, deskripsi) VALUES
  (1, 'A', 'Poli Umum',           'Ruang 1', 'Pemeriksaan dan konsultasi kesehatan umum.'),
  (2, 'B', 'Poli Gigi',           'Ruang 2', 'Pemeriksaan, perawatan, dan pembersihan gigi.'),
  (3, 'C', 'Poli KIA',            'Ruang 3', 'Kesehatan ibu hamil, bayi, dan anak.'),
  (4, 'D', 'Poli Penyakit Dalam', 'Ruang 4', 'Penyakit dalam orang dewasa, mis. diabetes dan hipertensi.');

INSERT INTO dokter (id_dokter, id_poli, nama_dokter, spesialisasi) VALUES
  (1, 1, 'dr. Rina Pratama',        'Dokter umum'),
  (2, 2, 'drg. Andi Wijaya',        'Dokter gigi'),
  (3, 3, 'dr. Maya Lestari',        'Dokter umum (KIA)'),
  (4, 4, 'dr. Budi Santoso, Sp.PD', 'Spesialis penyakit dalam');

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
  (24, 4, 'sabtu',  NULL,    NULL,    20, FALSE);

INSERT INTO riwayat_jadwal (id_riwayat, id_jadwal, id_user, aksi, data_lama, data_baru, alasan, waktu) VALUES
  (1, 1,  1, 'ubah_kuota',  '{"kuota": 25}', '{"kuota": 30}', 'Permintaan pasien tinggi', NOW() - INTERVAL 5 DAY),
  (2, 16, 1, 'ubah_jadwal', '{"jam_mulai": "13:00", "jam_selesai": "17:00"}', '{"jam_mulai": "13:00", "jam_selesai": "15:00"}', 'Rapat rutin klinik', NOW() - INTERVAL 1 DAY);

-- ---------------------------------------------------------------------
-- Antrean contoh: hari ini sampai 13 hari ke depan. Antrean hari ini dibuat
-- seolah sudah berjalan; hari berikutnya semuanya masih menunggu.
-- ---------------------------------------------------------------------
DELIMITER //
CREATE PROCEDURE isi_antrean_contoh()
BEGIN
  DECLARE h INT DEFAULT 0;
  DECLARE dok INT;
  DECLARE n INT;
  DECLARE jumlah INT;
  DECLARE dipanggil INT;
  DECLARE awal INT;
  DECLARE tgl DATE;
  DECLARE jad INT;
  DECLARE st VARCHAR(12);
  DECLARE hari_ini DATE DEFAULT CURDATE();
  WHILE h < 14 DO
    SET tgl = hari_ini + INTERVAL h DAY;
    SET dok = 1;
    WHILE dok <= 4 DO
      SET jad = (SELECT id_jadwal FROM jadwal_praktik
                 WHERE id_dokter = dok AND praktik
                   AND hari = ELT(WEEKDAY(tgl) + 1, 'senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu', 'minggu'));
      IF jad IS NOT NULL THEN
        SET jumlah = GREATEST(ELT(dok, 16, 9, 12, 8) - h, 2);
        SET dipanggil = ELT(dok, 10, 5, 4, 3);
        SET awal = ELT(dok, 100, 116, 125, 137);
        SET n = 1;
        WHILE n <= jumlah DO
          SET st = CASE WHEN h > 0 THEN 'menunggu'
                        WHEN dok = 1 AND n = 7 THEN 'batal'
                        WHEN dok = 1 AND n = 8 THEN 'dilewati'
                        WHEN n < dipanggil THEN 'selesai'
                        WHEN n = dipanggil THEN 'dipanggil'
                        ELSE 'menunggu' END;
          INSERT INTO antrean (id_pasien, id_jadwal, tanggal, no_antrean, kode_booking, sumber, status, created_at)
          VALUES (awal + n - 1, jad, tgl, n,
                  CONCAT('MQ-', DATE_FORMAT(tgl, '%Y%m%d'), '-', ELT(dok, 'A', 'B', 'C', 'D'), LPAD(n, 3, '0')),
                  IF(n % 4 = 0 AND h = 0, 'walk_in', 'online'), st,
                  IF(h = 0, TIMESTAMP(tgl, SEC_TO_TIME(23400 + n * 420)), NOW()));
          SET n = n + 1;
        END WHILE;
      END IF;
      SET dok = dok + 1;
    END WHILE;
    SET h = h + 1;
  END WHILE;
END //

-- Satu antrean tambahan dengan nomor berikutnya di jadwal & tanggal itu.
CREATE PROCEDURE tambah_antrean_contoh(p_pasien INT, p_jadwal INT, p_tgl DATE, p_kode CHAR(1), p_keluhan VARCHAR(200), p_status VARCHAR(12), p_jenis VARCHAR(5))
BEGIN
  DECLARE n INT;
  SELECT COALESCE(MAX(no_antrean), 0) + 1 INTO n FROM antrean WHERE id_jadwal = p_jadwal AND tanggal = p_tgl;
  INSERT INTO antrean (id_pasien, id_jadwal, tanggal, no_antrean, kode_booking, jenis_pasien, keluhan, sumber, status, alasan_batal, dibuat_oleh)
  VALUES (p_pasien, p_jadwal, p_tgl, n, CONCAT('MQ-', DATE_FORMAT(p_tgl, '%Y%m%d'), '-', p_kode, LPAD(n, 3, '0')),
          p_jenis, p_keluhan, 'online', p_status, IF(p_status = 'batal', 'Dibatalkan oleh pasien', NULL), 4);
END //
DELIMITER ;

CALL isi_antrean_contoh();

-- Antrean Rani & Nadia: Senin dan Kamis berikutnya, plus riwayat.
SET @senin = CURDATE() + INTERVAL (7 - WEEKDAY(CURDATE())) DAY;
SET @kamis = CURDATE() + INTERVAL (IF(WEEKDAY(CURDATE()) < 3, 3, 10) - WEEKDAY(CURDATE())) DAY;
CALL tambah_antrean_contoh(1, 1,  @senin, 'A', 'Demam sejak 2 hari', 'menunggu', 'umum');
CALL tambah_antrean_contoh(2, 16, @kamis, 'C', 'Kontrol rutin', 'menunggu', 'bpjs');
CALL tambah_antrean_contoh(1, 1,  @senin - INTERVAL 14 DAY, 'A', 'Batuk dan pilek', 'selesai', 'umum');
CALL tambah_antrean_contoh(1, 7,  @senin - INTERVAL 21 DAY, 'B', 'Sakit gigi', 'batal', 'umum');
CALL tambah_antrean_contoh(2, 13, @senin - INTERVAL 28 DAY, 'C', 'Imunisasi', 'selesai', 'bpjs');

INSERT INTO notifikasi (id_user, jenis, id_jadwal, id_riwayat, id_antrean, pesan, created_at)
SELECT 4, 'jadwal_berubah', 16, 2, id_antrean, 'Antrean Nadia tetap berlaku. Datang lebih awal karena jam praktik lebih singkat.', NOW() - INTERVAL 1 DAY
FROM antrean WHERE id_pasien = 2 AND tanggal = @kamis;

DROP PROCEDURE isi_antrean_contoh;
DROP PROCEDURE tambah_antrean_contoh;

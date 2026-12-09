# Daftar tugas backend MediQ

> Untuk tim Backend (Satrio) dan System Architect (Zulfahmi). Dasar: [ERD revisi](erd/erd.md),
> [`schema.sql`](erd/schema.sql), [`seed.sql`](erd/seed.sql), dan [rencana fitur](rencana-fitur.md).
> Urutan fase disusun supaya frontend yang **sudah jadi** (admin antrean & jadwal, portal pasien)
> bisa disambungkan paling awal. Nama endpoint di sini usulan: yang penting disepakati sebelum dikerjakan.

Legenda: ⭐ = dibutuhkan frontend yang sudah ada · 🆕 = fitur baru (desain menyusul)

---

## Fase 0 — Persiapan

- [ ] Putuskan stack (Laravel / Express) dan database (MySQL 8 sesuai `schema.sql`, atau konversi ke PostgreSQL).
- [ ] Buat folder `backend/` di repo kelompok; `.env.example` berisi DB, `FRONTEND_URL`, kredensial Firebase Admin, zona waktu.
- [ ] Ubah `schema.sql` menjadi **migration**, `seed.sql` menjadi **seeder** (data sama dengan frontend). Jalankan sekali untuk memastikan SQL-nya lolos di MySQL sungguhan.
- [ ] Zona waktu server & database **Asia/Jakarta** (jam praktik, "hari ini", hangus).
- [ ] Konvensi API (tulis di README backend):
  - JSON, `snake_case`, tanggal `YYYY-MM-DD`, jam `HH:MM`, waktu ISO 8601.
  - Error seragam: `{ "kode": "KUOTA_HABIS", "pesan": "Kuota dr. Rina hari ini sudah habis." }` + status HTTP yang tepat (lihat [daftar kode error](#daftar-kode-error)).
  - Nomor antrean dikirim mentah (`no_antrean: 14`) **dan** label (`label: "A-014"`).
- [ ] CORS untuk alamat frontend; HTTPS saat deploy.
- [ ] Dokumentasi endpoint (Postman collection atau OpenAPI) yang ikut diperbarui.

## Fase 1 — Autentikasi & peran

**Staf (petugas, admin klinik)** ⭐
- [ ] `POST /auth/staf/masuk` `{ identitas (email/username), kata_sandi }` → token + `{ nama, role }`. Verifikasi bcrypt.
- [ ] `POST /auth/keluar` (cabut token).
- [ ] Tolak login bila `status_aktif = false` atau `deleted_at` terisi (`AKUN_NONAKTIF`).
- [ ] Batasi percobaan login (mis. 5×/15 menit per IP + identitas).
- [ ] Lupa kata sandi: `POST /auth/staf/lupa-sandi` → simpan **hash** token di `reset_password` (berlaku mis. 30 menit) → kirim email; `POST /auth/staf/reset-sandi`.

**Pasien (Google lewat Firebase)** ⭐
- [ ] Pasang **Firebase Admin SDK** (ada untuk PHP & Node) dengan service account dari project Firebase kelompok.
- [ ] Middleware: baca `Authorization: Bearer <Firebase ID token>`, verifikasi, cari `pengguna` berdasarkan `firebase_uid`; bila belum ada, buat `pengguna` (role `pasien`, email & nama dari Google).
- [ ] `GET /pasien/saya` → profil + `perlu_lengkapi: true/false` (belum ada baris `pasien`).
- [ ] `POST /pasien/saya` (lengkapi data): nama, NIK (16 digit, unik → `NIK_TERPAKAI`), No. HP (normalisasi `62…`/`+62…` → `08…`), opsional tgl lahir & alamat. Bila NIK sudah ada sebagai pasien walk-in tanpa akun, **hubungkan** (isi `id_user`) setelah dicocokkan, jangan buat ganda.

**Otorisasi**
- [ ] Guard per peran: `pasien` hanya data miliknya (dan anggota keluarga yang ia tanggung); `petugas` antrean & check-in & rekam medis; `admin_klinik` semua termasuk jadwal/kuota.

## Fase 2 — Data master & ketersediaan

- [ ] ⭐ `GET /poli` → kode, nama, ruang, deskripsi.
- [ ] ⭐ `GET /dokter?poli=A` → nama, spesialisasi, poli.
- [ ] ⭐ `GET /jadwal/ketersediaan?tanggal=2026-12-03[&poli=A]` → per dokter: jam praktik, `praktik`, `sisa`, `sisa_online`, alasan tutup (`KLINIK_TUTUP`, `DOKTER_LIBUR`, `KUOTA_HABIS`). Gabungkan `jadwal_praktik` + `jadwal_libur` + `v_kuota_harian` (tanggal tanpa antrean = sisa penuh).
- [ ] Batas daftar ke depan (usulan **7 hari**, simpan sebagai konfigurasi).

## Fase 3 — Antrean sisi admin ⭐

- [ ] `GET /admin/antrean?tanggal=&dokter=` → daftar + ringkasan (menunggu, dilewati, selesai, kuota terpakai, jam praktik, nomor yang sedang dipanggil).
- [ ] `POST /admin/antrean/walk-in` `{ nik atau no_rm, nama, no_hp?, id_jadwal, jenis_pasien }`: cari/buat `pasien` berdasarkan NIK; pakai **kuota total**; `sumber = walk_in`, `dibuat_oleh` = petugas; langsung `check_in` (pasien sudah di tempat).
- [ ] `POST /admin/antrean/{id}/check-in` (manual oleh petugas; `checkin_via = petugas`, `checkin_oleh`).
- [ ] `POST /admin/jadwal/{id_jadwal}/panggil-berikutnya` → nomor `check_in` terkecil; tolak bila masih ada yang `dipanggil` (`MASIH_ADA_YANG_DIPANGGIL`).
- [ ] `POST /admin/antrean/{id}/panggil-ulang` (`jumlah_panggil + 1`).
- [ ] `POST /admin/antrean/{id}/lewati` → `dilewati`.
- [ ] `POST /admin/antrean/{id}/panggil-kembali` → dari `dilewati` ke `dipanggil` (bila tidak ada yang sedang dipanggil).
- [ ] `POST /admin/antrean/{id}/batal` `{ alasan }`.
- [ ] Semua perubahan status mengisi waktu terkait (`waktu_dipanggil`, …) dan ditolak bila status asal tidak sesuai (`STATUS_TIDAK_SESUAI`).

## Fase 4 — Jadwal, kuota, riwayat (admin klinik) ⭐

- [ ] `GET /admin/jadwal` → jadwal mingguan semua dokter.
- [ ] `PUT /admin/dokter/{id}/jadwal` `{ hari: {senin: {praktik, jam_mulai, jam_selesai}, …}, alasan }`: validasi jam; satu baris `riwayat_jadwal` per hari yang berubah.
- [ ] `PUT /admin/jadwal/{id}/kuota` `{ kuota, kuota_online, alasan }`: tidak boleh di bawah jumlah yang sudah terpakai hari ini; `kuota_online ≤ kuota`.
- [ ] 🆕 `POST /admin/dokter/{id}/libur` `{ tanggal, jam_mulai?, jam_selesai?, alasan }` (tabel opsional `jadwal_libur`).
- [ ] `GET /admin/riwayat-jadwal?dokter=` → nilai lama → baru, alasan, petugas, waktu.
- [ ] Setiap perubahan di atas memicu **notifikasi** ke pemilik/penanggung antrean aktif yang terdampak (Fase 7).

## Fase 5 — Antrean sisi pasien ⭐

- [ ] `POST /antrean` `{ id_pasien (diri/keluarga), id_jadwal, tanggal, jenis_pasien, keluhan? }`:
  - Cek urut: klinik buka → dokter praktik/tidak libur → dalam batas tanggal → **`sisa_online` > 0** → belum ada antrean aktif di tanggal itu (`uk_antrean_aktif` → `SUDAH_ADA_ANTREAN_AKTIF`).
  - **Transaksi** + `SELECT … FOR UPDATE` untuk nomor berikutnya per (jadwal, tanggal) — dua pendaftar bersamaan tidak boleh dapat nomor sama.
  - `kode_booking` unik (mis. `MQ-YYYYMMDD-NNNN`, atau acak supaya tidak bisa ditebak) → isi QR.
- [ ] `GET /antrean/saya?status=aktif|selesai|batal` → riwayat (diri + keluarga) + ringkasan angka.
- [ ] `GET /antrean/{id}` → detail tiket (cek kepemilikan).
- [ ] `GET /antrean/{id}/status` → nomor yang sedang dipanggil di jadwal itu, jumlah di depan, perkiraan menit.
- [ ] `POST /antrean/{id}/batal` (hanya `menunggu`/`check_in`).
- [ ] 🆕 `POST /antrean/{id}/jadwal-ulang` `{ id_jadwal, tanggal }`: satu transaksi — batalkan lama ("Dijadwal ulang") **lebih dulu**, lalu buat baru dengan `id_antrean_asal`.
- [ ] Anggota keluarga: `GET/POST /pasien/keluarga` (pasien dengan `id_penanggung`) — bila fitur ini disepakati.

## Fase 6 — Anjungan check-in & papan antrean 🆕

- [ ] `POST /anjungan/check-in` `{ kode_booking }`: tanpa login, tapi wajib **kunci perangkat** (header rahasia per anjungan) + rate limit. Hanya antrean `menunggu` **hari ini** (`BUKAN_HARI_INI`, `KODE_BOOKING_TIDAK_DITEMUKAN`). Balas ringkasan tanpa data sensitif (nomor, dokter, ruang).
- [ ] `GET /antrean/papan?tanggal=hari-ini` (publik): per dokter → poli, ruang, jam, nomor dipanggil, berikutnya, jumlah selesai & menunggu. **Tanpa nama pasien.** Cache beberapa detik.
- [ ] Pembaruan langsung untuk TV & HP: mulai dengan polling (10–30 detik); WebSocket/SSE bila sempat.

## Fase 7 — Notifikasi & tugas terjadwal ⭐

- [ ] Saat jadwal/kuota/libur berubah: buat `notifikasi` (`jenis = jadwal_berubah`, `id_riwayat`, `id_antrean`) untuk setiap antrean aktif yang terdampak.
- [ ] `GET /notifikasi` (terbaru dulu, jumlah belum dibaca), `PATCH /notifikasi/{id}/dibaca`, `PATCH /notifikasi/dibaca-semua`.
- [ ] `POST /antrean/{id}/tetap-datang` (tandai pasien sudah melihat perubahan).
- [ ] **Job terjadwal** (mis. tiap 15 menit): antrean `menunggu` yang melewati `jam_selesai` → `hangus`.
- [ ] Job harian: hapus token reset kedaluwarsa.
- [ ] (Nanti) kirim WhatsApp — masih 50/50.

## Fase 8 — Rekam medis (diisi staf) ⭐ untuk README fitur 5

- [ ] `POST /admin/antrean/{id}/rekam-medis` `{ diagnosis, catatan?, resep: [{ nama_obat, dosis, aturan_pakai, jumlah? }] }`: hanya untuk antrean `dipanggil`; **satu transaksi** menyimpan rekam medis + resep, mengisi `dicatat_oleh`, lalu status `selesai` + `waktu_selesai`.
- [ ] `PUT /admin/rekam-medis/{id}` (koreksi; catat siapa & kapan mengubah).
- [ ] `GET /admin/pasien/{id}/rekam-medis` (staf) dan `GET /rekam-medis/saya` (pasien: diri + keluarga yang ditanggung).
- [ ] Jangan pernah mengirim rekam medis di endpoint publik / anjungan / papan.

## Fase 9 — Akun pasien

- [ ] `PUT /pasien/saya` (ubah nama & No. HP; NIK tidak bisa diubah sendiri).
- [ ] `POST /pasien/saya/nonaktif` → `status_aktif = false`, cabut sesi; antrean aktif tetap berlaku.
- [ ] `DELETE /pasien/saya` → soft delete (`deleted_at`), **rekam medis tetap disimpan**; opsional nonaktifkan user di Firebase.
- [ ] (Opsional) Admin mengelola akun staf: tambah/nonaktifkan petugas.

## Fase 10 — Mutu

- [ ] Uji otomatis aturan penting: nomor tidak ganda saat dua pendaftar bersamaan, kuota online vs walk-in, satu antrean aktif per hari, urutan jadwal ulang, hangus, panggil hanya yang sudah check-in.
- [ ] Pesan validasi berbahasa Indonesia (frontend menampilkannya langsung).
- [ ] Log setiap aksi petugas di antrean (siapa, kapan) — minimal di log aplikasi.
- [ ] Backup database terjadwal saat sudah dipakai.

---

## Daftar kode error

| HTTP | `kode` | Kapan |
|---|---|---|
| 401 | `BELUM_MASUK` | Token tidak ada / kedaluwarsa |
| 403 | `AKSES_DITOLAK` | Peran tidak berhak / bukan data miliknya |
| 403 | `AKUN_NONAKTIF` | Akun dinonaktifkan atau dihapus |
| 409 | `PROFIL_BELUM_LENGKAP` | Pasien belum mengisi NIK & No. HP |
| 409 | `NIK_TERPAKAI` | NIK sudah dipakai akun lain |
| 422 | `KLINIK_TUTUP` | Hari Minggu |
| 422 | `DOKTER_LIBUR` | `praktik = false` atau ada `jadwal_libur` |
| 422 | `DI_LUAR_BATAS_TANGGAL` | Tanggal lewat atau melewati batas hari ke depan |
| 409 | `KUOTA_HABIS` | `sisa = 0` (walk-in) |
| 409 | `KUOTA_ONLINE_HABIS` | `sisa_online = 0` (online) |
| 409 | `SUDAH_ADA_ANTREAN_AKTIF` | Pasien sudah punya antrean aktif di tanggal itu |
| 409 | `STATUS_TIDAK_SESUAI` | Aksi tidak cocok dengan status antrean sekarang |
| 409 | `MASIH_ADA_YANG_DIPANGGIL` | Dokter masih memanggil nomor lain |
| 404 | `KODE_BOOKING_TIDAK_DITEMUKAN` | Anjungan: kode salah |
| 422 | `BUKAN_HARI_INI` | Anjungan: antrean bukan untuk hari ini |
| 422 | `KUOTA_DI_BAWAH_TERPAKAI` | Kuota diturunkan di bawah nomor yang sudah diambil |
| 422 | `VALIDASI_GAGAL` | Isian tidak valid (sertakan `galat` per kolom) |

## Yang dibutuhkan dari kelompok sebelum mulai

- Stack & database, serta siapa pemilik project Firebase (backend butuh service account-nya).
- Persetujuan ERD revisi dan keputusan terbuka di [`erd/erd.md`](erd/erd.md#keputusan-yang-masih-terbuka).
- Kesepakatan nama endpoint & bentuk JSON di atas (frontend akan mengikuti).

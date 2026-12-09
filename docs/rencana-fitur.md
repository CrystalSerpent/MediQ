# Rencana fitur lanjutan MediQ (terinspirasi alur admisi RS JIH)

> **Status: usulan untuk dibahas kelompok.** Disusun setelah membandingkan MediQ dengan alur
> pendaftaran rawat jalan RS JIH Yogyakarta (aplikasi JIHApps, pendaftaran WhatsApp/telepon,
> mesin anjungan, dan halaman info antrean). Tujuannya: arah akhir MediQ mirip sistem admisi
> rumah sakit, tapi tetap sesuai skala klinik dan ruang lingkup mata kuliah.

## Ringkasan perbandingan

| Aspek | RS JIH | MediQ sekarang | Rencana |
|---|---|---|---|
| Daftar online → nomor + kode booking | ✅ | ✅ (QR + kode booking) | — |
| Daftar untuk diri sendiri / keluarga | ✅ | ✅ | — |
| Pribadi / asuransi | ✅ | ✅ Umum / BPJS | — |
| Walk-in di loket | ✅ | ✅ (petugas) | — |
| **Pilih dokter & jam praktik dalam satu poli** | ✅ | ❌ 1 dokter per poli | **Prioritas 4** |
| **Anjungan check-in mandiri** (kode booking) | ✅ | ❌ | **Prioritas 2** |
| **Info antrean publik per dokter** | ✅ (auto-refresh 5 menit) | ⚠️ cek per nomor | **Prioritas 1** (sekaligus layar TV) |
| **Jadwal ulang saat jadwal dokter berubah** | ✅ | ⚠️ tetap datang / batalkan | **Prioritas 3** |
| **Kuota khusus online** | ✅ | ❌ | **Prioritas 5** |
| Daftar via WhatsApp / telepon | ✅ | ❌ | Nanti (WA masih 50/50) |
| Antrean 2 tahap (admisi → poli), pemberkasan asuransi, kasir, farmasi | ✅ | — | Di luar lingkup klinik / mata kuliah |

## Lima prioritas

Setiap fitur di bawah sudah punya tempat di [ERD revisi](erd/erd.md). Tampilan frontend **menunggu
desain kelompok** (Figma).

### 1. Info antrean publik + layar TV
- **Apa:** halaman tanpa login, pilih poli/dokter → nomor yang sedang dipanggil, nomor berikutnya,
  jumlah yang sudah selesai, jam praktik. Versi **layar TV** menampilkan semua dokter yang praktik
  hari ini dalam satu layar besar.
- **Kenapa:** menyelesaikan fitur "Layar TV ruang tunggu" di README dan "pantau dari HP" tanpa login.
- **Layar baru:** `/antrean` (HP & desktop), `/tv` (layar besar, mode penuh, teks sangat besar).
- **Backend:** `GET /antrean/papan?tanggal=hari-ini` → per dokter: `{ dokter, poli, ruang, jam, dipanggil, berikutnya, selesai, menunggu }`.
  Diperbarui berkala (polling 10–30 detik) atau WebSocket.
- **Database:** tidak perlu tabel baru (dibaca dari `ANTREAN` hari ini).
- **Catatan privasi:** hanya nomor & ruang, **tanpa nama pasien**.

### 2. Anjungan check-in mandiri
- **Apa:** layar di klinik (tablet/PC di dekat pintu). Pasien scan QR tiket atau mengetik kode booking
  → muncul ringkasan (nomor, dokter, ruang) → **Check-in**. Petugas tetap bisa check-in manual dari
  halaman admin (pasien lansia, HP mati).
- **Kenapa:** menggantikan check-in manual di loket; inilah "Mesin Anjungan" di RS JIH.
- **Layar baru:** `/anjungan` (tampilan kiosk: tombol besar, kamera untuk scan, keyboard angka),
  tombol **Check-in** di tabel antrean admin.
- **Backend:** `POST /antrean/check-in { kode_booking }` (anjungan, tanpa login, dibatasi per perangkat)
  dan `POST /antrean/{id}/check-in` (petugas).
- **Database:** `ANTREAN.checkin_via`, `checkin_oleh` (sudah ada `waktu_checkin`).
- **Aturan:** hanya antrean `menunggu` untuk **hari ini**; antrean yang belum check-in sampai jam
  praktik selesai menjadi `hangus`.

### 3. Jadwal ulang
- **Apa:** di notifikasi "jadwal dokter berubah" dan di tiket, tombol **Pilih jadwal lain** membuka
  alur daftar dengan data pasien, jenis pasien, dan keluhan sudah terisi. Selesai → antrean lama
  otomatis batal ("Dijadwal ulang") dan tiket baru terbit.
- **Kenapa:** RS JIH menawarkan reschedule bila jadwal berubah; sekarang MediQ hanya punya
  "tetap datang" atau "batalkan".
- **Layar:** memakai ulang alur `/pasien/antrean/baru` dengan mode "jadwal ulang".
- **Backend:** `POST /antrean/{id}/jadwal-ulang { id_jadwal, tanggal }` (satu transaksi).
- **Database:** `ANTREAN.id_antrean_asal`.

### 4. Beberapa dokter per poli
- **Apa:** alur daftar menjadi **poli → dokter & jam praktik → konfirmasi**. Kartu dokter menampilkan
  nama, spesialisasi, jam praktik di tanggal terpilih, dan sisa kuota.
- **Kenapa:** klinik/RS sering punya dokter pagi & sore di poli yang sama; RS JIH memilih dokter.
- **Layar:** langkah 2 "Pilih poli" diperluas (pilih dokter di dalam poli); jadwal & kuota di admin per dokter.
- **Database:** sudah didukung ERD (`DOKTER.id_poli`), ditambah `DOKTER.spesialisasi`.
  Seed berisi dr. Fajar Nugroho (Poli Umum, praktik sore) sebagai contoh.
- **Nomor antrean:** per dokter; label tampil "A-014 · dr. Rina Pratama".

### 5. Kuota online
- **Apa:** setiap jadwal punya **kuota total** dan **kuota online** (mis. 70%). Pendaftaran online
  berhenti saat kuota online habis; sisanya untuk walk-in di loket.
- **Kenapa:** RS JIH membalas "limit kuota pendaftaran online"; pasien yang datang langsung tidak kehabisan.
- **Layar:** dialog "Ubah kuota" di admin punya dua angka; kartu pilih dokter menampilkan sisa kuota online.
- **Database:** `JADWAL_PRAKTIK.kuota_online`, view `v_kuota_harian.sisa_online`.

## Usulan urutan pengerjaan

1. **Desain (kelompok, Figma):** info antrean + layar TV, anjungan, pilih dokter, dialog kuota 2 angka, tombol jadwal ulang.
2. **Backend:** skema + seed → antrean admin → daftar & check-in → papan antrean → jadwal ulang.
3. **Frontend:** papan antrean/TV dan anjungan (halaman baru) → pilih dokter → kuota online → jadwal ulang.

## Keputusan yang perlu disepakati

- Persentase kuota online (usulan 70%, bisa per jadwal).
- Batas daftar ke depan: 7 hari seperti RS JIH, atau 30 hari seperti frontend sekarang (usulan 7 hari).
- Anjungan: perangkat apa (tablet di meja pendaftaran?) dan apakah pakai kamera untuk scan QR.
- Layar TV: satu layar semua dokter, atau satu layar per ruang tunggu; perlu suara panggilan atau tidak.

## Sumber

- [Prosedur Pendaftaran – RS JIH](https://rs-jih.co.id/rsjih/prosedur-pendaftaran)
- [FAQ – RS JIH](https://rs-jih.co.id/rsjih/faq)
- [Info Antrian Poliklinik RS JIH](https://infoantrian.rs-jih.co.id/)
- [Rumah Sakit "JIH" – Google Play](https://play.google.com/store/apps/details?id=com.terasolusi.jih.patient&hl=en_US)

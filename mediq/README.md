# MediQ — Frontend (React + Vite)

Portal pasien, login, dan halaman admin MediQ.

## Menjalankan

```bash
cd mediq
npm install      # sekali saja
npm run dev      # mode pengembangan, buka alamat yang muncul (biasanya http://localhost:5173)
npm run build    # hasil produksi ke folder dist/
npm run preview  # cek hasil build secara lokal
```

## Halaman

| Rute | Isi |
|---|---|
| `/` | Landing page pasien. Tombol "Masuk" → `/masuk`; tautan "Masuk staf klinik" di footer → `/admin/masuk` |
| `/masuk` | Login pasien dengan Google (Firebase Authentication) |
| `/lengkapi-data` | Pasien baru melengkapi nama, NIK, No. HP (sekali setelah login Google pertama) |
| `/pasien` | Portal pasien: beranda (antrean aktif, notifikasi, poli hari ini) |
| `/pasien/antrean/baru` | Daftar antrean online 3 langkah: data kunjungan → pilih poli → konfirmasi |
| `/pasien/antrean/:key` | Tiket nomor antrean + QR check-in, status antrean, simpan/cetak, batalkan |
| `/pasien/jadwal` | Notifikasi perubahan jadwal dokter (tetap datang / batalkan) + jadwal praktik hari ini |
| `/pasien/riwayat` | Riwayat antrean: ringkasan, saringan, detail |
| `/pasien/profil`, `/pasien/pengaturan` | Profil pasien; nonaktifkan / hapus akun |
| `/tv` | Layar TV ruang tunggu: nomor yang dipanggil dan antrean tiap poli. Tanpa login, tanpa nama pasien |
| `/admin/masuk` | Login staf klinik: email/username + kata sandi |
| `/admin/antrean` | Manajemen antrean: panggil berikutnya, panggil ulang, lewati, selesai, panggil kembali, batalkan, daftarkan walk-in |
| `/admin/jadwal` | Jadwal dokter: jadwal mingguan, kuota harian, riwayat perubahan (tab lewat `?tab=jadwal|kuota|riwayat`) |
| `/admin/klinik` | Data klinik: tambah/ubah/nonaktifkan dokter dan poli, kelola akun staf (tab lewat `?tab=dokter|poli|staf`) |

Peran dan aksesnya (dokter **tidak** punya akun; rekam medis diisi staf klinik di halaman admin):

| Peran | Login di | Setelah login | Boleh membuka |
|---|---|---|---|
| `pasien` | `/masuk` (Google) | `/pasien` | `/pasien/*` |
| `petugas` | `/admin/masuk` | `/admin/antrean` | Antrean |
| `admin_klinik` | `/admin/masuk` | `/admin/antrean` | Antrean + Jadwal Dokter + Data Klinik |

Tanpa login, halaman terlindungi diarahkan ke halaman masuk yang sesuai (`?lanjut=` membawa kembali
setelah berhasil). Petugas yang membuka `/admin/jadwal` atau `/admin/klinik` melihat pesan "Menu ini khusus admin klinik".

Memakai React Router (`BrowserRouter`). Saat dideploy, server harus mengarahkan semua rute ke `index.html`.

## Struktur

```
src/
├── main.jsx              → titik masuk; memuat tokens.css & base.css
├── App.jsx               → menyusun halaman dari komponen
├── styles/
│   ├── tokens.css        → warna, font, radius, bayangan
│   └── base.css          → dasar, tombol, tata letak section, chip status
├── components/           → satu komponen = satu .jsx + satu .css
│   ├── SiteHeader        → header + menu HP
│   ├── Hero              → hero model PM: latar biru penuh, dokter & pasien, baris fakta
│   ├── HowItWorks        → Cara kerja (4 langkah)
│   ├── QueueCheck        → Cek status antrian
│   ├── QueueBoard        → papan antrean tiap poli, tanpa login
│   ├── Faq               → Pertanyaan umum
│   ├── CtaBand           → ajakan penutup
│   ├── SiteFooter        → footer
│   ├── Brand, StatusChip → komponen kecil yang dipakai ulang
├── pages/                → LandingPage, PatientLoginPage, CompleteProfilePage, StaffLoginPage (+ LoginShell)
├── patient/              → portal pasien: PatientLayout, PatientStore (state), data.js, halaman & dialog
├── auth/                 → sesi login (AuthContext), login Google (firebase.js), profil pasien (profiles.js), akun staf demo
├── admin/                → halaman petugas
│   ├── AdminLayout       → sidebar (desktop) / bilah atas (HP)
│   ├── AdminStore.jsx    → data & aksi admin: lewat API, atau reducer dengan data contoh
│   ├── data.js           → poli, dokter, jadwal, kuota, antrean: data contoh, diganti data server bila ada
│   ├── QueuePage         → manajemen antrean + WalkinDialog
│   ├── SchedulePage      → jadwal mingguan, kuota, riwayat + ScheduleDialogs
│   └── Dialog.jsx        → dialog modal (<dialog> bawaan)
├── server/               → sambungan ke API PHP: api.js, DataGate (layar galat), useServerState
├── data/                 → isi yang mudah diganti: menu, FAQ
├── lib/queueDemo.js      → cek status antrian dari nomor tiket
└── assets/               → hero-dokter-pasien.webp, faq-pasien-hp.webp
```

## Kredit foto

Foto dari Unsplash (Unsplash License: bebas dipakai, tanpa atribusi wajib). Latarnya dibuang dengan
[rembg](https://github.com/danielgatis/rembg) (model `isnet-general-use`), dirapikan manual
(sisa sofa, rona daun di lengan), lalu disimpan sebagai WebP transparan.

| File | Foto | Fotografer |
|---|---|---|
| `src/assets/faq-pasien-hp.webp` | [Man sitting on couch using smartphone](https://unsplash.com/photos/flsmsEmZ044) | Vitaly Gariev |
| `src/assets/hero-dokter-pasien.webp` | [Doctor talking to patient in clinic](https://unsplash.com/photos/tl447mekwuQ) | National Cancer Institute |

Pada `hero-dokter-pasien.webp`, emblem institusi di jas dokter sudah dihapus (retouch) agar tidak terkesan berafiliasi dengan lembaga tersebut.

## Catatan

- **Dua mode.** Dibangun dengan `VITE_API=1` (dipakai `Dockerfile`), semua data dibaca dan disimpan lewat API PHP
  ke MySQL. Tanpa itu (`npm run dev`), website memakai **data contoh** di browser.
  Catatan di bawah tentang data contoh hanya berlaku untuk mode kedua. Cara menjalankan Docker: `DOCKER.md`.
- **Login pasien = Google lewat Firebase.** Selama `mediq/.env.local` belum berisi konfigurasi Firebase,
  aplikasi berjalan dalam *mode demo*: tombol Google langsung memakai akun contoh **Rani Wulandari**,
  dan di kotak "Akun contoh" ada tombol untuk mencoba alur pengguna baru (Bima Saputra → `/lengkapi-data`).
  Cara mengaktifkan Firebase ada di komentar `src/auth/firebase.js`. File `.env.local` jangan di-commit.

  ```
  VITE_FIREBASE_API_KEY=...
  VITE_FIREBASE_AUTH_DOMAIN=...
  VITE_FIREBASE_PROJECT_ID=...
  VITE_FIREBASE_APP_ID=...
  ```
- Login staf masih demo (`src/auth/demoAccounts.js`, nanti `POST /auth/staf/masuk`):

  | Peran | Login | Kata sandi |
  |---|---|---|
  | Petugas | `siti` / `siti@klinik-mediq.id` | `petugas123` |
  | Admin klinik | `rudi` / `rudi@klinik-mediq.id` | `admin123` |
- Portal pasien memakai **data contoh** (`src/patient/data.js`) yang disimpan di `sessionStorage` per akun.
  Poli, dokter, jadwal, dan kuota diambil dari data admin supaya konsisten. Aturan yang sudah jalan:
  satu antrean aktif per pasien per hari, klinik buka 24 jam setiap hari, poli ditutup bila dokter libur / kuota habis,
  pendaftaran maksimal 30 hari ke depan. Antrean yang dibuat pasien **belum** muncul di halaman admin.
- Tiket memakai **QR check-in** (kode booking). Pengingat lewat WhatsApp belum dibuat (masih 50/50).
- Data admin hanya di memori: hilang saat halaman dimuat ulang. Aturan yang sudah dijalankan di
  `AdminStore.jsx`: satu nomor dipanggil per poli, walk-in ditolak bila kuota penuh / dokter libur /
  NIK sudah punya antrean aktif, kuota tidak boleh di bawah nomor yang sudah diambil, setiap
  perubahan jadwal & kuota wajib beralasan dan tercatat di riwayat.

# ERD MediQ — revisi usulan

> **Status: usulan untuk dibahas kelompok.** Keputusan terbaru: dokter tidak punya akun/dasbor;
> rekam medis diisi staf klinik di halaman admin.
> Disusun dari ERD kelompok (gambar 9 tabel) lalu
> disesuaikan dengan README, desain Figma, dan frontend yang sudah dibuat. Keputusan akhir ada di
> System Architect & Backend.

File di folder ini:

| File | Isi |
|---|---|
| `erd.md` | Diagram, daftar perubahan, aturan, dan keputusan yang masih terbuka (file ini) |
| `erd.png` | Gambar diagram yang sama, untuk laporan / presentasi |
| `schema.sql` | `CREATE TABLE` untuk MySQL 8 / MariaDB 10.6+ (tanda `[BARU]`/`[UBAH]` di komentar) |
| `seed.sql` | Data awal yang sama dengan data contoh frontend (poli, dokter, jadwal, akun demo, antrean) |

Urutan pakai: `schema.sql` lalu `seed.sql`.

## Diagram

```mermaid
erDiagram
    PENGGUNA ||--o| PASIEN : "memiliki profil"
    PENGGUNA ||--o{ PASIEN : "menanggung (keluarga)"
    PENGGUNA ||--o{ REKAM_MEDIS : "mencatat (staf)"
    PENGGUNA ||--o{ RESET_PASSWORD : meminta
    PENGGUNA ||--o{ RIWAYAT_JADWAL : mengubah
    PENGGUNA ||--o{ NOTIFIKASI : menerima
    PENGGUNA ||--o{ JADWAL_LIBUR : mencatat
    POLI ||--o{ DOKTER : menaungi
    DOKTER ||--o{ JADWAL_PRAKTIK : "praktik pada"
    DOKTER ||--o{ JADWAL_LIBUR : "libur pada"
    DOKTER ||--o{ REKAM_MEDIS : mengisi
    PASIEN ||--o{ ANTREAN : mengambil
    PASIEN ||--o{ REKAM_MEDIS : memiliki
    JADWAL_PRAKTIK ||--o{ ANTREAN : "dipesan dalam"
    JADWAL_PRAKTIK ||--o{ RIWAYAT_JADWAL : "dicatat dalam"
    JADWAL_PRAKTIK ||--o{ NOTIFIKASI : memicu
    ANTREAN ||--o| REKAM_MEDIS : menghasilkan
    ANTREAN ||--o{ NOTIFIKASI : terdampak
    REKAM_MEDIS ||--o{ RESEP_OBAT : berisi
    ANTREAN |o--o| ANTREAN : "dijadwal ulang menjadi"
    RIWAYAT_JADWAL ||--o{ NOTIFIKASI : "dirinci di"

    PENGGUNA {
        int id_user PK
        varchar email UK
        varchar nama
        varchar password "NULL untuk akun Google"
        varchar firebase_uid UK "BARU"
        enum role "admin_klinik, petugas, pasien"
        boolean status_aktif
        datetime created_at
        datetime deleted_at "BARU, soft delete"
    }
    RESET_PASSWORD {
        int id_reset PK
        int id_user FK
        varchar token UK
        datetime expired_at
    }
    PASIEN {
        int id_pasien PK
        int id_user FK "UK, boleh NULL"
        int id_penanggung FK "BARU, keluarga"
        char nik UK "BARU"
        varchar no_rm UK "BARU"
        varchar nama "BARU"
        varchar no_hp
        date tgl_lahir
        text alamat
    }
    POLI {
        int id_poli PK
        char kode UK "BARU, A/B/C/D"
        varchar nama_poli
        varchar ruang "BARU"
        varchar deskripsi "BARU"
    }
    DOKTER {
        int id_dokter PK
        int id_poli FK
        varchar nama_dokter
        varchar spesialisasi "BARU (JIH)"
    }
    JADWAL_PRAKTIK {
        int id_jadwal PK
        int id_dokter FK
        enum hari "UK bersama id_dokter"
        time jam_mulai
        time jam_selesai
        int kuota "total"
        int kuota_online "BARU (JIH)"
        boolean praktik
    }
    JADWAL_LIBUR {
        int id_libur PK
        int id_dokter FK
        date tanggal
        time jam_mulai "NULL = libur penuh"
        time jam_selesai
        varchar alasan
        int id_user FK
    }
    ANTREAN {
        int id_antrean PK
        int id_pasien FK
        int id_jadwal FK
        date tanggal
        int no_antrean
        varchar kode_booking UK "BARU, isi QR"
        enum jenis_pasien "BARU, umum/bpjs"
        varchar keluhan "BARU"
        enum sumber "BARU, online/walk_in"
        enum status "+ hangus"
        int jumlah_panggil "BARU"
        datetime waktu_checkin
        enum checkin_via "BARU (JIH), anjungan/petugas"
        int checkin_oleh FK "BARU (JIH)"
        datetime waktu_dipanggil "BARU"
        datetime waktu_selesai "BARU"
        varchar alasan_batal "BARU"
        int dibuat_oleh FK "BARU"
        int id_antrean_asal FK "BARU (JIH), jadwal ulang"
        datetime created_at "BARU"
    }
    REKAM_MEDIS {
        int id_rekam PK
        int id_antrean FK "UK"
        int id_pasien FK
        int id_dokter FK "yang memeriksa"
        text diagnosis
        text catatan
        int dicatat_oleh FK "staf yang menginput"
        datetime created_at
    }
    RESEP_OBAT {
        int id_resep PK
        int id_rekam FK
        varchar nama_obat
        varchar dosis
        varchar aturan_pakai
        varchar jumlah
    }
    RIWAYAT_JADWAL {
        int id_riwayat PK
        int id_jadwal FK
        int id_libur FK "BARU"
        int id_user FK
        enum aksi
        json data_lama
        json data_baru
        varchar alasan "BARU"
        datetime waktu
    }
    NOTIFIKASI {
        int id_notif PK
        int id_user FK
        enum jenis "BARU"
        int id_jadwal FK "boleh NULL"
        int id_riwayat FK "BARU"
        int id_antrean FK "BARU"
        text pesan
        boolean dibaca
        datetime created_at
    }
```

## Perubahan dari ERD kelompok

### 🔴 Wajib (tanpa ini alur yang disepakati tidak bisa berjalan)

| # | Perubahan | Alasan |
|---|---|---|
| 1 | Tabel baru **`REKAM_MEDIS`** + **`RESEP_OBAT`** | README fitur 5 (Must-have): diagnosis & resep tersimpan, pasien melihat riwayatnya. **Diisi staf klinik di halaman admin** (dokter tidak punya akun); `dicatat_oleh` menyimpan siapa yang menginput. Resep dipisah per obat supaya rapi. |
| 2 | `PENGGUNA.role` → `admin_klinik`, `petugas`, `pasien` | Ada dua jenis staf dengan akses berbeda: petugas (antrean) dan admin klinik (antrean + jadwal). **Dokter tidak punya akun/dasbor**, jadi `DOKTER` tetap tanpa `id_user` seperti ERD kelompok. |
| 3 | **`PASIEN.id_user` boleh NULL**, `PASIEN.nama` | Pasien walk-in dan anggota keluarga tidak punya akun. |
| 4 | **`PASIEN.nik`** (unik), `no_rm` | Walk-in didaftarkan dengan NIK; aturan "satu antrean aktif per pasien per hari"; pencocokan rekam medis. |
| 5 | **`PENGGUNA.firebase_uid`**, `password` boleh NULL | Pasien login dengan Google (Firebase). `RESET_PASSWORD` tetap, khusus staf. |

### 🟡 Kolom yang dipakai frontend

| Tabel | Tambahan | Dipakai di |
|---|---|---|
| `POLI` | `kode`, `ruang`, `deskripsi` | Nomor "A-014", tiket, kartu pilih poli, layar TV |
| `ANTREAN` | `kode_booking` (unik) | Isi QR check-in — jangan `id_antrean` karena mudah ditebak |
| `ANTREAN` | `jenis_pasien`, `keluhan`, `sumber` | Form daftar antrean, kolom "Daftar via" di admin |
| `ANTREAN` | `jumlah_panggil`, `waktu_dipanggil`, `waktu_selesai`, `alasan_batal`, `dibuat_oleh`, `created_at` | Tombol Panggil ulang, kolom "Diambil", detail riwayat, siapa yang mendaftarkan walk-in |
| `RIWAYAT_JADWAL` | `alasan` (wajib), `aksi` jadi ENUM, `data_lama/baru` jadi JSON | Setiap ubah jadwal & kuota wajib beralasan (halaman admin) |
| `NOTIFIKASI` | `jenis`, `id_riwayat`, `id_antrean`; `id_jadwal` boleh NULL | Tampilan "jadwal lama → baru" dan "berdampak ke antreanmu" |

### 🔵 Tambahan dari studi alur admisi RS JIH

Detail fitur dan dampaknya ke frontend/backend: [`../rencana-fitur.md`](../rencana-fitur.md).

| Tambahan | Untuk fitur |
|---|---|
| `JADWAL_PRAKTIK.kuota_online` (+ `sisa_online` di view) | **Kuota online**: sebagian kuota disisihkan untuk walk-in |
| `ANTREAN.checkin_via` (`anjungan`/`petugas`), `checkin_oleh` | **Anjungan check-in mandiri** (scan QR / ketik kode booking) + check-in manual oleh petugas |
| `ANTREAN.id_antrean_asal` (unik) | **Jadwal ulang**: antrean baru menunjuk antrean lama (yang jadi `batal`, alasan "Dijadwal ulang") |
| `DOKTER.spesialisasi`; seed berisi 2 dokter di Poli Umum | **Beberapa dokter per poli**: pasien memilih dokter & jam praktik |
| — (tidak perlu tabel baru) | **Info antrean publik / layar TV** per dokter: dibaca dari `ANTREAN` hari ini |

### 🟢 Penguat aturan di database

- `UNIQUE (id_jadwal, tanggal, no_antrean)` — nomor antrean tidak pernah ganda.
- `UNIQUE (aktif_key)` — kolom hitung yang terisi hanya untuk antrean aktif, sehingga **satu pasien
  hanya bisa punya satu antrean aktif per tanggal** (dijaga database, bukan hanya aplikasi).
- `UNIQUE (id_dokter, hari)` di `JADWAL_PRAKTIK`; `CHECK` jam selesai > jam mulai, kuota 1–200, NIK 16 digit.
- `CHECK` setiap akun punya cara login (kata sandi **atau** Google).
- View `v_kuota_harian` — kuota terpakai & sisa per jadwal per tanggal (kuota tidak disimpan, sesuai ERD kelompok).
- Tabel opsional **`JADWAL_LIBUR`** — libur/ubah jam pada tanggal tertentu (cuti, rapat) tanpa mengubah jadwal mingguan.

## Status antrean ↔ tampilan

| Nilai di database | Label di aplikasi | Arti |
|---|---|---|
| `menunggu` | Menunggu check-in | Nomor sudah diambil, pasien belum check-in di klinik |
| `check_in` | Menunggu dipanggil | Sudah check-in (scan QR / kode booking) |
| `dipanggil` | Dipanggil | Sedang dipanggil atau dilayani |
| `dilewati` | Dilewati | Tidak hadir saat dipanggil; bisa dipanggil kembali |
| `selesai` | Selesai | Pemeriksaan selesai; staf menandai selesai sekaligus mengisi rekam medis |
| `batal` | Dibatalkan | Dibatalkan pasien atau petugas |
| `hangus` | Hangus | Tidak check-in sampai jam praktik selesai |

"Jadwal berubah" di desain Figma **bukan** status: frontend menampilkannya bila ada `NOTIFIKASI`
belum dibaca yang menunjuk ke antrean tersebut.

## Aturan bisnis yang dijaga backend

1. Pendaftaran ditolak bila: hari Minggu / `praktik = FALSE` / ada `JADWAL_LIBUR` di tanggal itu / kuota habis / tanggal lewat atau melewati batas hari ke depan. **Online** memakai `sisa_online`, **walk-in** memakai `sisa`.
2. Satu pasien satu antrean aktif per tanggal (dijaga `uk_antrean_aktif`).
3. Nomor antrean = nomor terbesar di jadwal & tanggal itu + 1, diambil di dalam **transaksi** (`SELECT … FOR UPDATE`) supaya dua pendaftar bersamaan tidak dapat nomor sama.
4. Satu jadwal dokter hanya punya satu antrean `dipanggil` pada satu waktu (satu poli bisa punya beberapa dokter).
5. Hanya antrean `check_in` (atau `dilewati`, untuk panggil kembali) yang boleh dipanggil. Check-in hanya untuk antrean `menunggu` di **tanggal hari ini**, lewat anjungan (kode booking/QR) atau petugas; isi `checkin_via`.
6. Antrean `menunggu` yang belum check-in sampai `jam_selesai` diubah menjadi `hangus` (tugas terjadwal).
7. Kuota tidak boleh diturunkan di bawah jumlah nomor yang sudah diambil hari itu.
8. Setiap ubah jadwal/kuota/libur wajib `alasan`, dicatat di `RIWAYAT_JADWAL`, dan membuat `NOTIFIKASI`
   untuk akun pemilik/penanggung antrean aktif yang terdampak.
9. Hapus akun = isi `deleted_at` + `status_aktif = FALSE`; `REKAM_MEDIS` tidak ikut terhapus.
10. Jadwal ulang = satu transaksi: ubah antrean lama menjadi `batal` (alasan "Dijadwal ulang") **lebih dulu**, lalu buat antrean baru dengan `id_antrean_asal` = antrean lama. Urutan ini penting karena `uk_antrean_aktif` menolak dua antrean aktif di tanggal yang sama. Satu antrean hanya bisa dijadwal ulang sekali (dijaga `uk_antrean_asal`).
11. Nomor antrean dihitung **per jadwal dokter**; papan antrean publik & layar TV ditampilkan per dokter (seperti infoantrian RS JIH).
12. Rekam medis hanya boleh dibaca pasien yang bersangkutan (atau penanggungnya) dan staf klinik; hanya staf yang boleh menulis/mengubahnya.

## Keputusan yang masih terbuka

| Pertanyaan | Usulan di file ini |
|---|---|
| Kuota per hari (ERD) atau satu angka per dokter (halaman admin sekarang)? | Per hari, sesuai ERD; halaman admin nanti mengubah kuota per hari. |
| Fitur anggota keluarga (ada di Figma) dipakai? | Ya, lewat `PASIEN.id_penanggung`. Hapus kolom ini bila tidak dipakai. |
| `tgl_lahir` & `alamat` wajib? | Boleh kosong; form "Lengkapi data" di frontend perlu ditambah bila diwajibkan. |
| Libur per tanggal (`JADWAL_LIBUR`) diperlukan? | Disertakan sebagai opsional. |
| Staf mana yang boleh mengisi rekam medis: petugas, admin klinik, atau keduanya? | Keduanya (dokter tidak punya akun). Batasi ke admin klinik saja bila dianggap terlalu sensitif. |
| Berapa persen kuota untuk online? | ±70% (seed memakai `FLOOR(kuota * 0.7)`), bisa diatur per jadwal. |
| Batas daftar ke depan: 7 hari (RS JIH) atau 30 hari (frontend sekarang)? | 7 hari, supaya jadwal dokter tidak terlalu jauh berubah. |
| Nomor antrean per dokter atau per poli? | Per dokter (sesuai ERD); label tampil "A-014 · dr. Rina". |
| MySQL atau PostgreSQL? | MySQL 8 (umum dipakai dengan Laravel). Bisa dikonversi bila memilih PostgreSQL. |

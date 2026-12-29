# MediQ di Docker

| Kontainer | Isi | Alamat |
|---|---|---|
| `mediq-web` | Web server Apache + PHP 8.3: website React dan API `/api` | http://localhost:8080 |
| `mediq-db` | Basis data MySQL 8.4 | hanya dari dalam jaringan Docker |
| `mediq-phpmyadmin` | phpMyAdmin 5 | http://localhost:8081 |
| `mediq-tunnel` (opsional) | Cloudflare Tunnel: membuka website ke internet | `https://….trycloudflare.com` |

```
Browser ──► mediq-web ──► mediq-db ◄── mediq-phpmyadmin
            (React+PHP)   (MySQL)
               ▲             ▲
         bind mount      volume mediq_db_data
         ./backend       + bind mount ./database
```

## Menjalankan

Pasang dan buka Docker Desktop, lalu di folder proyek:

```
docker compose up -d --build
```

Pertama kali perlu internet untuk mengunduh image. Database dibuat otomatis dari `database/*.sql`.

Akun contoh:

- Petugas: `siti` / `petugas123`
- Admin klinik: `rudi` / `admin123`
- Pasien: "Akun contoh" di halaman login pasien (Rani = pasien lama, Bima = pengguna baru)
- phpMyAdmin: `mediq` / `mediq_lokal`

## Alamat internet (tunnel)

Nyalakan, lalu tampilkan alamatnya (tunggu ±30 detik sampai bisa dibuka):

```
docker compose up -d --force-recreate tunnel
docker compose logs tunnel
```

- Alamatnya acak dan **berganti setiap kali perintah pertama dijalankan**.
- Website tetap berjalan di laptop ini: laptop harus menyala dan terhubung internet.
- Scan QR check-in dari HP hanya bisa lewat alamat ini. Browser menolak kamera di alamat IP WiFi (http).
- Siapa pun yang tahu alamatnya bisa membuka website dan masuk dengan akun contoh. phpMyAdmin tidak ikut dibuka.

Matikan setelah demo: `docker compose stop tunnel`

## Login Google sungguhan (opsional)

Tanpa langkah ini, tombol "Masuk dengan Google" memakai akun contoh.

1. Di Firebase console, buat project. Buka **Authentication → Sign-in method**, lalu aktifkan **Google** saja.
2. Buka **Project settings → Your apps → Web app**, lalu salin konfigurasinya ke `.env` di folder proyek
   (contoh isinya ada di `.env.example`, jangan di-commit):

   ```
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=...
   VITE_FIREBASE_PROJECT_ID=...
   VITE_FIREBASE_APP_ID=...
   ```

3. Jalankan `docker compose up -d --build`. Wajib dibangun ulang, karena konfigurasinya ikut masuk ke website.
4. Kalau memakai tunnel, daftarkan alamatnya (tanpa `https://`) di **Authentication → Settings → Authorized domains**.
   Alamat tunnel berganti, jadi harus didaftarkan lagi setiap berganti. `localhost` biasanya sudah terdaftar.

Akun contoh tetap ada di halaman login sebagai cadangan. Login Google butuh internet di laptop ini.
Kalau gagal terus, lihat `docker compose logs web`: baris "Firebase menolak permintaan" berisi alasannya.

## Volume

- `mediq_db_data` → `/var/lib/mysql`: isi database. Tetap ada walau kontainer dihapus.
- `./database` → `/docker-entrypoint-initdb.d`: skema dan data awal, dijalankan sekali saat volume masih kosong.
- `./backend` → `/var/www/api`: kode PHP, perubahan langsung berlaku.

## Demo

1. **Kontainer berjalan:** `docker compose ps`
2. **Website memakai database:** ubah nama poli di phpMyAdmin (tabel `poli`), website ikut berubah dalam ±5 detik.
3. **Database dimatikan:** `docker compose stop db` → website menampilkan "Tidak bisa terhubung ke basis data".
4. **Dinyalakan lagi:** `docker compose start db` → website pulih sendiri.
5. **Semua kontainer dimatikan:** `docker compose --profile online stop` → website tidak bisa diakses, termasuk dari internet.
   Tanpa `--profile online`, kontainer tunnel tidak ikut mati. Nyalakan lagi dengan `docker compose up -d`, lalu nyalakan tunnel (alamatnya berganti).
6. **Volume:** daftarkan satu antrean, lalu `docker compose down` dan `docker compose up -d` → antrean masih ada.

Mengulang dari data awal (menghapus semua isi database): `docker compose down -v`, lalu `docker compose up -d`.

Klinik buka 24 jam setiap hari: tiap poli punya tiga dokter yang bergiliran jaga.
Untuk mencoba website seolah di tanggal lain, salin `.env.example` menjadi `.env`,
isi `MEDIQ_TANGGAL`, lalu `docker compose up -d`.

## GitHub

- **Uji otomatis** (`.github/workflows/uji-docker.yml`): setiap push, ketiga kontainer dinyalakan dan diuji dengan `docker/uji.sh`.
- **Codespaces** (`.devcontainer/`): menjalankan ketiga kontainer di server GitHub, lengkap dengan database.

## Batasan prototipe

- Login Google belum sungguhan: API hanya menerima akun demo.
- Kata sandi bawaan di `docker-compose.yml` hanya untuk lokal. Ganti lewat `.env` sebelum dipakai di server umum.

#!/usr/bin/env bash
# Uji prototipe Docker dari awal sampai akhir. Dijalankan GitHub Actions, dan bisa
# dijalankan sendiri di Git Bash: bash docker/uji.sh
# Data yang dibuat saat uji (satu antrean) dibatalkan lagi di akhir.
set -uo pipefail
cd "$(dirname "$0")/.."

URL=http://localhost:8080
KUKI=$(mktemp -d)
trap 'rm -rf "$KUKI"' EXIT
gagal=0

cek() { # cek "nama" "pola yang harus ada" "isi"
  if grep -qE -- "$2" <<<"${3:-}"; then
    echo "  ok      $1"
  else
    echo "  GAGAL   $1"
    echo "  ${3:0:300}"
    gagal=1
  fi
}
get() { curl -sS -m 30 -w ' HTTP%{http_code}' -b "$KUKI/$1" -c "$KUKI/$1" "$URL$2" 2>&1; }
post() { curl -sS -m 15 -w ' HTTP%{http_code}' -b "$KUKI/$1" -c "$KUKI/$1" -H 'Content-Type: application/json' -d "$3" "$URL$2" 2>&1; }
tunggu() { # tunggu "pola": sampai /api/data membalas sesuai pola
  for _ in $(seq 60); do grep -qE "$1" <<<"$(get umum /api/data)" && return 0; sleep 2; done
  return 1
}

echo "1. Menyalakan tiga kontainer"
docker compose up -d --build --wait || exit 1
tunggu HTTP200
jalan=$(docker compose ps --services --status running | grep -v tunnel | sort | tr '\n' ' ')
cek "web, db, phpmyadmin berjalan" "db phpmyadmin web" "$jalan"

echo "2. Website dan API"
cek "halaman depan" 'id="root".*HTTP200' "$(get umum / | tr '\n' ' ')"
cek "alamat dalam (/admin/antrean)" 'id="root".*HTTP200' "$(get umum /admin/antrean | tr '\n' ' ')"
cek "data poli dari MySQL" 'Poli Umum.*HTTP200' "$(get umum /api/data)"
jaga=$(docker compose exec -T db sh -c 'mysql -N -umediq -p"$MYSQL_PASSWORD" mediq -e "SELECT COUNT(DISTINCT d.id_poli, j.hari) FROM jadwal_praktik j JOIN dokter d USING (id_dokter) WHERE j.praktik AND d.status_aktif AND d.id_poli <= 4" 2>/dev/null' | tr -d '\r')
cek "empat poli punya dokter tujuh hari" '^28$' "$jaga"
cek "phpMyAdmin" 'phpMyAdmin' "$(curl -sS -m 30 -L http://localhost:8081/ 2>&1)"
cek "API admin butuh login" 'HTTP401' "$(get umum /api/admin)"
cek "kata sandi salah ditolak" 'HTTP403' "$(post umum /api/staf/masuk '{"identity":"siti","password":"salah"}')"
cek "login pasien dengan uid sembarang ditolak" 'LOGIN_BELUM_DIDUKUNG' "$(post umum /api/pasien/masuk '{"uid":"uid-orang-lain"}')"
cek "token Google palsu ditolak" '(FIREBASE_BELUM_DIKONFIGURASI|FIREBASE_GAGAL_DIHUBUNGI|TOKEN_TIDAK_VALID)' "$(post umum /api/pasien/masuk '{"idToken":"a.b.c","uid":"demo-rani"}')"
# Bima mencoba NIK milik Rani. Dilewati bila Bima sudah punya data, supaya datanya tidak berubah.
if grep -q '"profile":null' <<<"$(post bima /api/pasien/masuk '{"uid":"demo-baru"}')"; then
  profil=$(post rani /api/pasien/masuk '{"uid":"demo-rani"}')
  nik=$(grep -oE '"nik":"[0-9]+' <<<"$profil" | grep -oE '[0-9]+'); hp=$(grep -oE '"phone":"[0-9]+' <<<"$profil" | grep -oE '[0-9]+')
  cek "NIK terpakai, HP cocok: email disamarkan" 'NIK_TERPAKAI.*ra\*\*\*\*@' "$(post bima /api/pasien/profil "{\"name\":\"Bima Saputra\",\"nik\":\"$nik\",\"phone\":\"$hp\"}")"
  balas=$(post bima /api/pasien/profil "{\"name\":\"Bima Saputra\",\"nik\":\"$nik\",\"phone\":\"081100001111\"}")
  cek "NIK terpakai, HP beda: tanpa petunjuk" 'NIK_TERPAKAI.*KTP' "$balas"
fi
cek "login petugas" '"role":"petugas".*HTTP200' "$(post siti /api/staf/masuk '{"identity":"siti","password":"petugas123"}')"
cek "data antrean admin" '"queue":(\[\]|.*"code":"MQ-).*"history":.*HTTP200' "$(get siti /api/admin)"
cek "petugas tidak bisa ubah kuota" 'HTTP403' "$(post siti /api/admin/aksi '{"type":"UPDATE_QUOTA","doctorId":"1","quota":40,"reason":"uji"}')"
cek "check-in nomor yang tidak ada ditolak" 'STATUS_TIDAK_SESUAI' "$(post siti /api/admin/aksi '{"type":"CHECK_IN","id":"0"}')"
cek "login admin klinik" 'admin_klinik.*HTTP200' "$(post rudi /api/staf/masuk '{"identity":"rudi","password":"admin123"}')"
cek "daftar staf" 'siti@.*HTTP200' "$(get rudi /api/staf)"
cek "login pasien" 'Rani Wulandari.*HTTP200' "$(post rani /api/pasien/masuk '{"uid":"demo-rani"}')"
cek "antrean & notifikasi pasien" '"bookings":\[\{.*"notifications":\[\{.*HTTP200' "$(get rani /api/pasien)"

cek "pasien melihat nomor lain di polinya" '"line":\[\{"number":[0-9]+,"status":"[a-z]+","checkedIn":(true|false)\}' "$(get rani /api/pasien)"

cek "rekam medis butuh login staf" 'BELUM_MASUK' "$(get rani '/api/admin/rekam?id=1')"
cek "rekam medis antrean yang tidak ada ditolak" 'STATUS_TIDAK_SESUAI' "$(post siti /api/admin/aksi '{"type":"SAVE_RECORD","id":"0","diagnosis":"uji","medicines":[]}')"

cek "daftar pasien butuh login" 'BELUM_MASUK' "$(get umum /api/admin/pasien)"
cek "daftar pasien butuh admin klinik" 'AKSES_DITOLAK' "$(get siti /api/admin/pasien)"
cek "ubah status pasien butuh admin klinik" 'AKSES_DITOLAK' "$(post siti /api/admin/pasien/status '{"id":"1","active":true}')"
cek "daftar pasien admin" 'Rani Wulandari.*HTTP200' "$(get rudi '/api/admin/pasien?cari=Rani')"
RANI_ID=$(get rudi '/api/admin/pasien?cari=Rani' | grep -oE '"id":"[0-9]+"' | head -n1 | grep -oE '[0-9]+')
cek "admin nonaktifkan pasien" 'HTTP200' "$(post rudi /api/admin/pasien/status "{\"id\":\"$RANI_ID\",\"active\":false}")"
cek "pasien nonaktif ditolak login" 'AKUN_NONAKTIF' "$(post rani /api/pasien/masuk '{"uid":"demo-rani"}')"
cek "admin aktifkan kembali pasien" 'HTTP200' "$(post rudi /api/admin/pasien/status "{\"id\":\"$RANI_ID\",\"active\":true}")"
cek "pasien aktif bisa login lagi" 'Rani Wulandari.*HTTP200' "$(post rani /api/pasien/masuk '{"uid":"demo-rani"}')"

echo "3. Menulis ke database"
hari_ini=$(get umum /api/data | grep -oE '"today":"[0-9-]+"' | grep -oE '[0-9-]{10}')
kode=""
for n in $(seq 1 13); do
  tgl=$(date -d "$hari_ini + $n day" +%F)
  balas=$(post rani /api/pasien/aksi "{\"type\":\"ADD_BOOKING\",\"poli\":\"A\",\"date\":\"$tgl\",\"patientId\":\"2\",\"patientType\":\"Umum\",\"complaint\":\"uji\"}")
  if grep -q HTTP200 <<<"$balas"; then kode="MQ-${tgl//-/}-$(grep -oE '"booking":\{"key":"[^"]+","id":"[^"]+"' <<<"$balas" | grep -oE '[A-Z]-[0-9]{3}"$' | tr -d '"-')"; break; fi
done
cek "pasien mendaftar ($kode)" 'HTTP200' "$balas"
cek "daftar dua kali di hari sama ditolak" 'SUDAH_ADA_ANTREAN_AKTIF' "$(post rani /api/pasien/aksi "{\"type\":\"ADD_BOOKING\",\"poli\":\"A\",\"date\":\"$tgl\",\"patientId\":\"2\",\"patientType\":\"Umum\",\"complaint\":\"\"}")"
cek "tanggal di luar batas ditolak" 'DI_LUAR_BATAS_TANGGAL' "$(post rani /api/pasien/aksi "{\"type\":\"ADD_BOOKING\",\"poli\":\"A\",\"date\":\"2020-01-01\",\"patientId\":\"2\"}")"

echo "4. Database dimatikan"
docker compose stop db
cek "API melapor galat" 'DATABASE_MATI.*HTTP503' "$(get umum /api/data)"
docker compose start db
tunggu HTTP200
cek "pulih setelah dinyalakan" 'HTTP200' "$(get umum /api/data)"

echo "5. Volume: kontainer dihapus, data tetap ada"
docker compose down
cek "volume masih ada" 'mediq_db_data' "$(docker volume ls -q)"
docker compose up -d --wait
tunggu HTTP200
post rani /api/pasien/masuk '{"uid":"demo-rani"}' >/dev/null
cek "antrean $kode masih tersimpan" "$kode" "$(get rani /api/pasien)"
cek "antrean uji dibatalkan" 'HTTP200' "$(post rani /api/pasien/aksi "{\"type\":\"CANCEL_BOOKING\",\"code\":\"$kode\"}")"

echo
if [ "$gagal" = 0 ]; then echo "SEMUA LULUS"; else echo "ADA YANG GAGAL"; docker compose logs --tail 40 web; fi
exit "$gagal"
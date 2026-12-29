<?php
declare(strict_types=1);

// Membaca data dari MySQL dalam bentuk yang dipakai website.

const HARI = ['senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu', 'minggu'];

function hariDari(string $tanggal): string
{
    return HARI[(int) (new DateTime($tanggal))->format('N') - 1];
}

function hariIni(): string
{
    return (string) nilai('SELECT CURDATE()');
}

function fmtJam(?string $mulai, ?string $selesai): string
{
    if (!$mulai || !$selesai) return 'Libur';
    if (substr($mulai, 0, 5) === '00:00' && substr($selesai, 0, 5) === '23:59') return '24 jam';
    return str_replace(':', '.', substr($mulai, 0, 5) . '–' . substr($selesai, 0, 5));
}

function tiket(string $kode, int|string $no): string
{
    return sprintf('%s-%03d', $kode, $no);
}

// Bentuk waktu yang dibaca browser sebagai waktu WIB.
function waktuIso(string $waktu): string
{
    return str_replace(' ', 'T', $waktu) . '+07:00';
}

// { poli, doctors, schedule, quota }
function bacaKlinik(): array
{
    $poli = array_map(fn ($p) => [
        'code' => $p['kode'], 'name' => $p['nama_poli'], 'room' => $p['ruang'],
        'desc' => $p['deskripsi'] ?? '', 'active' => (bool) $p['status_aktif'],
    ], semua('SELECT * FROM poli ORDER BY kode'));

    $doctors = array_map(fn ($d) => [
        'id' => (string) $d['id_dokter'], 'name' => $d['nama_dokter'], 'spec' => $d['spesialisasi'] ?? '',
        'poli' => $d['kode'], 'active' => (bool) $d['status_aktif'],
    ], semua('SELECT d.*, p.kode FROM dokter d JOIN poli p USING (id_poli) ORDER BY p.kode, d.id_dokter'));

    $schedule = [];
    $quota = [];
    foreach (semua('SELECT * FROM jadwal_praktik') as $j) {
        $id = (string) $j['id_dokter'];
        $quota[$id] = (int) $j['kuota'];
        $schedule[$id][$j['hari']] = $j['praktik']
            ? ['start' => substr($j['jam_mulai'], 0, 5), 'end' => substr($j['jam_selesai'], 0, 5)]
            : null;
    }
    return ['poli' => $poli, 'doctors' => $doctors, 'schedule' => (object) $schedule, 'quota' => (object) $quota];
}

function statusAdmin(string $status): string
{
    return match ($status) {
        'check_in' => 'menunggu',
        'hangus' => 'batal',
        default => $status,
    };
}

// Data publik (tanpa nama/NIK pasien) untuk landing page, portal pasien, dan layar TV.
function bacaPublik(): array
{
    $usage = [];
    $rows = semua("SELECT p.kode, a.tanggal, COUNT(*) AS n
                   FROM antrean a JOIN jadwal_praktik j USING (id_jadwal) JOIN dokter d USING (id_dokter) JOIN poli p USING (id_poli)
                   WHERE a.tanggal >= CURDATE() AND a.status <> 'batal' GROUP BY p.kode, a.tanggal");
    foreach ($rows as $r) $usage[$r['tanggal']][$r['kode']] = (int) $r['n'];

    $queue = array_map(fn ($r) => [
        'poli' => $r['kode'], 'number' => (int) $r['no_antrean'], 'status' => statusAdmin($r['status']),
        'calledAt' => $r['waktu_dipanggil'] ? waktuIso($r['waktu_dipanggil']) : null, 'recalls' => (int) $r['jumlah_panggil'],
    ], semua('SELECT p.kode, a.no_antrean, a.status, a.waktu_dipanggil, a.jumlah_panggil
              FROM antrean a JOIN jadwal_praktik j USING (id_jadwal) JOIN dokter d USING (id_dokter) JOIN poli p USING (id_poli)
              WHERE a.tanggal = CURDATE() ORDER BY p.kode, a.no_antrean'));

    return ['today' => hariIni(), ...bacaKlinik(), 'queue' => $queue, 'usage' => (object) $usage];
}

function bacaAdmin(): array
{
    $queue = array_map(fn ($r) => [
        'id' => (string) $r['id_antrean'], 'poli' => $r['kode'], 'number' => (int) $r['no_antrean'],
        'name' => $r['nama'], 'nik' => $r['nik'], 'code' => $r['kode_booking'],
        'source' => $r['sumber'] === 'walk_in' ? 'walk-in' : 'online', 'checkedIn' => $r['status'] === 'check_in',
        'takenAt' => $r['jam'], 'status' => statusAdmin($r['status']), 'recalls' => (int) $r['jumlah_panggil'],
        'hasRecord' => (bool) $r['ada_rekam'],
    ], semua("SELECT a.*, DATE_FORMAT(a.created_at, '%H:%i') AS jam, p.kode, s.nama, s.nik,
                     EXISTS (SELECT 1 FROM rekam_medis r WHERE r.id_antrean = a.id_antrean) AS ada_rekam
              FROM antrean a JOIN pasien s USING (id_pasien) JOIN jadwal_praktik j USING (id_jadwal)
              JOIN dokter d USING (id_dokter) JOIN poli p USING (id_poli)
              WHERE a.tanggal = CURDATE() ORDER BY p.kode, a.no_antrean"));

    $history = array_map(function ($r) {
        [$field, $from, $to] = uraiRiwayat($r);
        return [
            'id' => (string) $r['id_riwayat'], 'at' => waktuIso($r['waktu']),
            'doctorId' => (string) $r['id_dokter'], 'field' => $field, 'from' => $from, 'to' => $to,
            'reason' => $r['alasan'], 'by' => $r['petugas'],
        ];
    }, semua('SELECT r.*, j.id_dokter, j.hari, u.nama AS petugas
              FROM riwayat_jadwal r JOIN jadwal_praktik j USING (id_jadwal) JOIN pengguna u USING (id_user)
              ORDER BY r.id_riwayat DESC LIMIT 200'));

    return ['today' => hariIni(), ...bacaKlinik(), 'queue' => $queue, 'history' => $history];
}

// → [nama kolom, nilai lama, nilai baru]
function uraiRiwayat(array $r): array
{
    $lama = json_decode($r['data_lama'], true);
    $baru = json_decode($r['data_baru'], true);
    return match ($r['aksi']) {
        'ubah_kuota' => ['Kuota harian', (string) $lama['kuota'], (string) $baru['kuota']],
        'data_dokter' => [$lama['kolom'], $lama['nilai'], $baru['nilai']],
        default => [
            'Jadwal ' . ucfirst($r['hari']),
            fmtJam($lama['jam_mulai'] ?? null, $lama['jam_selesai'] ?? null),
            fmtJam($baru['jam_mulai'] ?? null, $baru['jam_selesai'] ?? null),
        ],
    };
}

// Semua nomor di satu poli pada satu tanggal, untuk papan antrean di tiket pasien.
// Hanya nomor dan statusnya: nama & NIK pasien lain tidak boleh ikut terkirim.
function bacaBarisan(string $kode, string $tanggal): array
{
    return array_map(fn ($r) => [
        'number' => (int) $r['no_antrean'], 'status' => statusAdmin($r['status']), 'checkedIn' => $r['status'] === 'check_in',
    ], semua('SELECT a.no_antrean, a.status
              FROM antrean a JOIN jadwal_praktik j USING (id_jadwal) JOIN dokter d USING (id_dokter) JOIN poli p USING (id_poli)
              WHERE p.kode = ? AND a.tanggal = ? ORDER BY a.no_antrean', [$kode, $tanggal]));
}

// → [id_antrean => rekam medis + resepnya], kunjungan terbaru dulu.
// $syarat selalu teks tetap dari pemanggil, bukan masukan pengguna.
function daftarRekam(string $syarat, array $nilai): array
{
    $dari = "FROM rekam_medis r JOIN antrean a ON a.id_antrean = r.id_antrean JOIN pasien s ON s.id_pasien = r.id_pasien
             JOIN dokter d ON d.id_dokter = r.id_dokter JOIN poli p ON p.id_poli = d.id_poli";
    $obat = [];
    foreach (semua("SELECT o.* $dari JOIN resep_obat o ON o.id_rekam = r.id_rekam WHERE $syarat ORDER BY o.id_resep", $nilai) as $o) {
        $obat[$o['id_rekam']][] = ['name' => $o['nama_obat'], 'dose' => $o['dosis'], 'rule' => $o['aturan_pakai'], 'qty' => $o['jumlah'] ?? ''];
    }
    $hasil = [];
    foreach (semua("SELECT r.*, a.tanggal, d.nama_dokter, p.nama_poli $dari WHERE $syarat ORDER BY a.tanggal DESC, r.id_rekam DESC", $nilai) as $r) {
        $hasil[$r['id_antrean']] = [
            'date' => $r['tanggal'], 'poli' => $r['nama_poli'], 'doctor' => $r['nama_dokter'],
            'diagnosis' => $r['diagnosis'], 'notes' => $r['catatan'] ?? '', 'medicines' => $obat[$r['id_rekam']] ?? [],
        ];
    }
    return $hasil;
}

// Formulir rekam medis staf. Diambil saat formulir dibuka, tidak ikut di bacaAdmin().
function bacaRekam(int $idAntrean): array
{
    $a = satu('SELECT a.id_pasien, a.keluhan, d.nama_dokter
               FROM antrean a JOIN jadwal_praktik j USING (id_jadwal) JOIN dokter d USING (id_dokter)
               WHERE a.id_antrean = ? AND a.tanggal = CURDATE()', [$idAntrean])
        ?? throw new Galat(404, 'ANTREAN_TIDAK_ADA', 'Antrean ini tidak ada di daftar hari ini.');
    $semua = daftarRekam('r.id_pasien = ?', [$a['id_pasien']]);
    $record = $semua[$idAntrean] ?? null;
    unset($semua[$idAntrean]);
    return [
        'doctor' => $record['doctor'] ?? $a['nama_dokter'], 'complaint' => $a['keluhan'] ?? '',
        'record' => $record, 'previous' => array_slice(array_values($semua), 0, 5),
    ];
}

// Portal pasien: antrean & notifikasi milik akun ini dan anggota keluarganya.
function bacaPasien(int $idUser): array
{
    $family = array_map(fn ($p) => [
        'id' => (string) $p['id_pasien'], 'name' => $p['nama'],
        'relation' => (int) $p['id_user'] === $idUser ? 'Akun utama' : 'Anggota keluarga',
    ], semua('SELECT * FROM pasien WHERE id_user = ? OR id_penanggung = ? ORDER BY (id_user <=> ?) DESC, id_pasien', [$idUser, $idUser, $idUser]));

    $perluTanggapan = [];
    $notifications = [];
    foreach (semua('SELECT n.*, r.aksi, r.data_lama, r.data_baru, j.hari, d.nama_dokter, p.kode, u.nama AS petugas, a.tanggal, a.no_antrean
              FROM notifikasi n JOIN riwayat_jadwal r ON r.id_riwayat = n.id_riwayat JOIN jadwal_praktik j ON j.id_jadwal = r.id_jadwal
              JOIN dokter d ON d.id_dokter = j.id_dokter JOIN poli p ON p.id_poli = d.id_poli JOIN pengguna u ON u.id_user = r.id_user
              JOIN antrean a ON a.id_antrean = n.id_antrean
              WHERE n.id_user = ? ORDER BY n.id_notif DESC LIMIT 50', [$idUser]) as $n) {
        if (!$n['ditanggapi']) $perluTanggapan[$n['id_antrean']] ??= (string) $n['id_notif'];
        [, $from, $to] = uraiRiwayat($n);
        $notifications[] = [
            'id' => (string) $n['id_notif'], 'unread' => !$n['dibaca'],
            'affects' => $n['tanggal'] . '-' . tiket($n['kode'], $n['no_antrean']),
            'title' => $to === 'Libur' ? "{$n['nama_dokter']} libur hari " . ucfirst($n['hari']) : "Jam praktik {$n['nama_dokter']} berubah",
            'poli' => $n['kode'], 'date' => $n['tanggal'], 'at' => waktuIso($n['created_at']),
            'from' => $from, 'to' => $to, 'impact' => $n['pesan'], 'by' => $n['petugas'] . ' (Admin klinik)',
        ];
    }

    $hariIni = hariIni();
    $rekam = daftarRekam('s.id_user = ? OR s.id_penanggung = ?', [$idUser, $idUser]);
    $bookings = array_map(function ($a) use ($perluTanggapan, $hariIni, $rekam) {
        $id = tiket($a['kode'], $a['no_antrean']);
        $notif = $perluTanggapan[$a['id_antrean']] ?? null;
        $status = match ($a['status']) {
            'menunggu', 'check_in' => $notif ? 'berubah' : ($a['status'] === 'check_in' ? 'menunggu' : 'checkin'),
            'hangus' => 'batal',
            default => $a['status'],
        };
        return [
            'key' => $a['tanggal'] . '-' . $id, 'id' => $id, 'poli' => $a['kode'], 'number' => (int) $a['no_antrean'],
            'date' => $a['tanggal'], 'patientId' => (string) $a['id_pasien'], 'patientName' => $a['nama'],
            'type' => $a['jenis_pasien'] === 'bpjs' ? 'BPJS' : 'Umum', 'complaint' => $a['keluhan'] ?? '',
            'code' => $a['kode_booking'], 'createdAt' => waktuIso($a['created_at']),
            'status' => $status, 'cancelReason' => $a['alasan_batal'], 'notification' => $notif,
            'line' => $a['tanggal'] >= $hariIni && !in_array($status, ['selesai', 'batal'], true) ? bacaBarisan($a['kode'], $a['tanggal']) : null,
            'record' => $status === 'selesai' ? ($rekam[$a['id_antrean']] ?? null) : null,
        ];
    }, semua('SELECT a.*, s.nama, p.kode
              FROM antrean a JOIN pasien s USING (id_pasien) JOIN jadwal_praktik j USING (id_jadwal)
              JOIN dokter d USING (id_dokter) JOIN poli p USING (id_poli)
              WHERE s.id_user = ? OR s.id_penanggung = ? ORDER BY a.tanggal DESC, a.id_antrean DESC', [$idUser, $idUser]));

    return ['family' => $family, 'bookings' => $bookings, 'notifications' => $notifications, 'profile' => profil($idUser)];
}

function profil(int $idUser): ?array
{
    $p = satu('SELECT s.nama, s.nik, s.no_hp, u.email, u.created_at FROM pasien s JOIN pengguna u USING (id_user) WHERE s.id_user = ?', [$idUser]);
    return $p ? ['name' => $p['nama'], 'nik' => $p['nik'], 'phone' => $p['no_hp'], 'email' => $p['email'], 'joinedAt' => waktuIso($p['created_at'])] : null;
}

// Jadwal yang melayani satu poli pada satu tanggal: dokter aktif pertama yang praktik hari itu.
function jadwalPoli(string $kode, string $tanggal): ?array
{
    return satu('SELECT j.*, d.nama_dokter, p.nama_poli, p.id_poli
                 FROM jadwal_praktik j JOIN dokter d USING (id_dokter) JOIN poli p USING (id_poli)
                 WHERE p.kode = ? AND p.status_aktif AND d.status_aktif AND j.praktik AND j.hari = ?
                 ORDER BY d.id_dokter LIMIT 1', [$kode, hariDari($tanggal)]);
}

function berjalanDiPoli(int $idPoli): int
{
    return (int) nilai("SELECT COUNT(*) FROM antrean a JOIN jadwal_praktik j USING (id_jadwal) JOIN dokter d USING (id_dokter)
                        WHERE d.id_poli = ? AND a.tanggal = CURDATE() AND a.status IN ('menunggu', 'check_in', 'dipanggil', 'dilewati')", [$idPoli]);
}

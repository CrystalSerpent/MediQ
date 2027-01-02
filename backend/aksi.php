<?php
declare(strict_types=1);

// Menulis ke MySQL. Aturan (kuota, satu antrean aktif per hari, dst.) diperiksa di
// sini, bukan hanya di tampilan.

// Baris poli dikunci sampai transaksi selesai, supaya dua petugas tidak memanggil
// dua nomor sekaligus dan dua pendaftaran tidak mendapat nomor yang sama.
function idPoli(string $kode): int
{
    $id = nilai('SELECT id_poli FROM poli WHERE kode = ? FOR UPDATE', [$kode]);
    if (!$id) throw new Galat(404, 'POLI_TIDAK_ADA', 'Poli tidak ditemukan.');
    return (int) $id;
}

// Panggil di dalam transaksi().
function buatAntrean(string $kode, string $tanggal, int $idPasien, string $sumber, int $oleh, string $jenis = 'umum', string $keluhan = ''): array
{
    $poli = idPoli($kode);
    $j = jadwalPoli($kode, $tanggal);
    if (!$j) throw new Galat(422, 'DOKTER_LIBUR', 'Tidak ada dokter yang praktik di poli ini pada tanggal tersebut.');

    $hitung = satu("SELECT COALESCE(MAX(a.no_antrean), 0) AS terakhir, COALESCE(SUM(a.status <> 'batal'), 0) AS terpakai
                    FROM antrean a JOIN jadwal_praktik j USING (id_jadwal) JOIN dokter d USING (id_dokter)
                    WHERE d.id_poli = ? AND a.tanggal = ?", [$poli, $tanggal]);
    if ((int) $hitung['terpakai'] >= (int) $j['kuota']) throw new Galat(409, 'KUOTA_HABIS', "Kuota {$j['nama_poli']} sudah penuh.");

    $no = (int) $hitung['terakhir'] + 1;
    try {
        q('INSERT INTO antrean (id_pasien, id_jadwal, tanggal, no_antrean, kode_booking, jenis_pasien, keluhan, sumber, dibuat_oleh)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [
            $idPasien, $j['id_jadwal'], $tanggal, $no, sprintf('MQ-%s-%s%03d', str_replace('-', '', $tanggal), $kode, $no),
            $jenis, $keluhan !== '' ? $keluhan : null, $sumber, $oleh,
        ]);
    } catch (PDOException $e) {
        if (str_contains($e->getMessage(), 'uk_antrean_aktif')) {
            throw new Galat(409, 'SUDAH_ADA_ANTREAN_AKTIF', 'Pasien ini sudah punya antrean aktif di tanggal itu.');
        }
        throw $e;
    }
    return ['key' => $tanggal . '-' . tiket($kode, $no), 'id' => tiket($kode, $no)];
}

// Antrean yang sudah lewat hari (tanggal < CURDATE()) dirapikan agar tidak tetap aktif.
function kedaluwarsaAntrean(): void
{
    transaksi(function (): void {
        q("UPDATE antrean
           SET status = 'hangus', alasan_batal = 'Tidak hadir sampai hari kunjungan berakhir'
           WHERE tanggal < CURDATE() AND status IN ('menunggu', 'check_in', 'dilewati')");
        q("UPDATE antrean
           SET status = 'selesai', waktu_selesai = COALESCE(waktu_selesai, CONCAT(tanggal, ' 23:59:59'))
           WHERE tanggal < CURDATE() AND status = 'dipanggil'");
    });
}

/* ------------------------------------------------------------------ Admin */

// → nomor tiket untuk ADD_WALKIN, selain itu null.
function aksiAdmin(array $isi, array $staf): ?string
{
    $jenis = $isi['type'] ?? '';
    $khususAdmin = ['UPDATE_SCHEDULE', 'UPDATE_QUOTA', 'ADD_DOCTOR', 'UPDATE_DOCTOR', 'SET_DOCTOR_ACTIVE', 'ADD_POLI', 'UPDATE_POLI'];
    if (in_array($jenis, $khususAdmin, true) && $staf['role'] !== 'admin_klinik') {
        throw new Galat(403, 'AKSES_DITOLAK', 'Menu ini khusus admin klinik.');
    }
    kedaluwarsaAntrean();
    $kode = is_string($isi['poli'] ?? null) ? $isi['poli'] : '';
    $id = (int) ($isi['id'] ?? 0);
    return transaksi(function () use ($jenis, $isi, $staf, $kode, $id): ?string {
        switch ($jenis) {
            case 'CALL_NEXT': panggilBerikutnya($kode); return null;
            // waktu_dipanggil = panggilan terakhir, dipakai layar TV untuk tahu ada panggilan baru
            case 'RECALL': ubahDipanggil($kode, 'a.jumlah_panggil = a.jumlah_panggil + 1, a.waktu_dipanggil = NOW()'); return null;
            case 'SKIP': ubahDipanggil($kode, "a.status = 'dilewati'"); return null;
            case 'FINISH': ubahDipanggil($kode, "a.status = 'selesai', a.waktu_selesai = NOW()"); return null;
            case 'CALL_BACK': panggilKembali($id); return null;
            case 'CANCEL':
                wajibBerubah(q("UPDATE antrean SET status = 'batal', alasan_batal = 'Dibatalkan oleh petugas'
                                WHERE id_antrean = ? AND tanggal = CURDATE() AND status IN ('menunggu', 'check_in')", [$id]));
                return null;
            case 'CHECK_IN': checkIn($id, $staf); return null;
            case 'ADD_WALKIN': return tambahWalkin($isi, $staf);
            case 'SAVE_RECORD': simpanRekam($id, $isi, $staf); return null;
            case 'UPDATE_SCHEDULE': ubahJadwal($isi, $staf); return null;
            case 'UPDATE_QUOTA': ubahKuota($isi, $staf); return null;
            case 'ADD_DOCTOR': tambahDokter($isi, $staf); return null;
            case 'UPDATE_DOCTOR': ubahDokter($isi, $staf); return null;
            case 'SET_DOCTOR_ACTIVE': statusDokter($isi, $staf); return null;
            case 'ADD_POLI': tambahPoli(is_array($isi['poli'] ?? null) ? $isi['poli'] : []); return null;
            case 'UPDATE_POLI': ubahPoli($isi); return null;
        }
        throw new Galat(404, 'AKSI_TIDAK_DIKENAL', 'Aksi tidak dikenal.');
    });
}

function wajibBerubah(PDOStatement $st): void
{
    if ($st->rowCount() === 0) throw new Galat(409, 'STATUS_TIDAK_SESUAI', 'Status antrean sudah berubah. Data dimuat ulang.');
}

function pastikanTidakAdaDipanggil(int $idPoli): void
{
    $ada = nilai("SELECT 1 FROM antrean a JOIN jadwal_praktik j USING (id_jadwal) JOIN dokter d USING (id_dokter)
                  WHERE d.id_poli = ? AND a.tanggal = CURDATE() AND a.status = 'dipanggil' LIMIT 1", [$idPoli]);
    if ($ada) throw new Galat(409, 'MASIH_ADA_YANG_DIPANGGIL', 'Selesaikan atau lewati dulu nomor yang sedang dipanggil.');
}

function panggil(int $idAntrean): void
{
    q("UPDATE antrean SET status = 'dipanggil', jumlah_panggil = 0, waktu_dipanggil = NOW() WHERE id_antrean = ?", [$idAntrean]);
}

function panggilBerikutnya(string $kode): void
{
    $poli = idPoli($kode);
    pastikanTidakAdaDipanggil($poli);
    $id = nilai("SELECT a.id_antrean FROM antrean a JOIN jadwal_praktik j USING (id_jadwal) JOIN dokter d USING (id_dokter)
                 WHERE d.id_poli = ? AND a.tanggal = CURDATE() AND a.status IN ('menunggu', 'check_in') ORDER BY a.no_antrean LIMIT 1", [$poli]);
    if (!$id) throw new Galat(409, 'ANTREAN_KOSONG', 'Tidak ada pasien yang menunggu.');
    panggil((int) $id);
}

function panggilKembali(int $id): void
{
    $kode = nilai("SELECT p.kode FROM antrean a JOIN jadwal_praktik j USING (id_jadwal) JOIN dokter d USING (id_dokter) JOIN poli p USING (id_poli)
                   WHERE a.id_antrean = ? AND a.tanggal = CURDATE() AND a.status = 'dilewati'", [$id]);
    if (!$kode) throw new Galat(409, 'STATUS_TIDAK_SESUAI', 'Nomor ini tidak berstatus dilewati.');
    pastikanTidakAdaDipanggil(idPoli($kode));
    panggil($id);
}

// $set selalu teks tetap dari aksiAdmin(), bukan masukan pengguna.
function ubahDipanggil(string $kode, string $set): void
{
    wajibBerubah(q("UPDATE antrean a JOIN jadwal_praktik j USING (id_jadwal) JOIN dokter d USING (id_dokter)
                    SET $set WHERE d.id_poli = ? AND a.tanggal = CURDATE() AND a.status = 'dipanggil'", [idPoli($kode)]));
}

// Pasien sudah tiba di klinik. Urutan panggilan tidak berubah: tetap menurut nomor.
function checkIn(int $id, array $staf): void
{
    wajibBerubah(q("UPDATE antrean SET status = 'check_in', waktu_checkin = NOW(), checkin_via = 'petugas', checkin_oleh = ?
                    WHERE id_antrean = ? AND tanggal = CURDATE() AND status = 'menunggu'", [$staf['id'], $id]));
}

function tambahWalkin(array $isi, array $staf): string
{
    $nama = teks($isi, 'name', 100, 3);
    $nik = preg_replace('/\D/', '', (string) ($isi['nik'] ?? ''));
    $hp = preg_replace('/\D/', '', (string) ($isi['wa'] ?? '')) ?: null;
    if (strlen($nik) === 16) {
        $id = nilai('SELECT id_pasien FROM pasien WHERE nik = ?', [$nik]);
        if (!$id) {
            q('INSERT INTO pasien (nik, nama, no_hp) VALUES (?, ?, ?)', [$nik, $nama, $hp]);
            $id = db()->lastInsertId();
        }
    } else {
        $id = nilai('SELECT id_pasien FROM pasien WHERE no_rm = ?', [$nik]);
        if (!$id) throw new Galat(404, 'PASIEN_TIDAK_ADA', 'No. RM ini belum terdaftar. Pakai NIK 16 digit.');
    }
    $nomor = buatAntrean((string) ($isi['poli'] ?? ''), hariIni(), (int) $id, 'walk_in', $staf['id'])['id'];
    checkIn((int) db()->lastInsertId(), $staf); // orangnya sudah di loket
    return $nomor;
}

// Diisi staf dari catatan dokter. Dokternya diambil dari jadwal antrean, bukan dari browser.
function simpanRekam(int $idAntrean, array $isi, array $staf): void
{
    $a = satu("SELECT a.id_pasien, j.id_dokter FROM antrean a JOIN jadwal_praktik j USING (id_jadwal)
               WHERE a.id_antrean = ? AND a.tanggal = CURDATE() AND a.status IN ('dipanggil', 'selesai') FOR UPDATE", [$idAntrean])
        ?? throw new Galat(409, 'STATUS_TIDAK_SESUAI', 'Rekam medis hanya bisa diisi setelah pasien dipanggil.');
    $obat = $isi['medicines'] ?? [];
    if (!is_array($obat) || count($obat) > 20) throw new Galat(422, 'DATA_TIDAK_VALID', 'Resep paling banyak 20 obat.');

    q('INSERT INTO rekam_medis (id_antrean, id_pasien, id_dokter, diagnosis, catatan, dicatat_oleh) VALUES (?, ?, ?, ?, ?, ?) AS baru
       ON DUPLICATE KEY UPDATE diagnosis = baru.diagnosis, catatan = baru.catatan, dicatat_oleh = baru.dicatat_oleh', [
        $idAntrean, $a['id_pasien'], $a['id_dokter'], teks($isi, 'diagnosis', 500, 3), teks($isi, 'notes', 1000) ?: null, $staf['id'],
    ]);
    $idRekam = nilai('SELECT id_rekam FROM rekam_medis WHERE id_antrean = ?', [$idAntrean]);
    q('DELETE FROM resep_obat WHERE id_rekam = ?', [$idRekam]);
    foreach ($obat as $o) {
        $o = is_array($o) ? $o : [];
        q('INSERT INTO resep_obat (id_rekam, nama_obat, dosis, aturan_pakai, jumlah) VALUES (?, ?, ?, ?, ?)', [
            $idRekam, teks($o, 'name', 100, 2), teks($o, 'dose', 50, 1), teks($o, 'rule', 100, 3), teks($o, 'qty', 30) ?: null,
        ]);
    }
}

function catat(int $idJadwal, array $staf, string $aksi, array $lama, array $baru, string $alasan): int
{
    q('INSERT INTO riwayat_jadwal (id_jadwal, id_user, aksi, data_lama, data_baru, alasan) VALUES (?, ?, ?, ?, ?, ?)', [
        $idJadwal, $staf['id'], $aksi, json_encode($lama, JSON_UNESCAPED_UNICODE), json_encode($baru, JSON_UNESCAPED_UNICODE), $alasan,
    ]);
    return (int) db()->lastInsertId();
}

function dokter(int $id): array
{
    return satu('SELECT d.*, p.nama_poli, p.kode, (SELECT MIN(id_jadwal) FROM jadwal_praktik j WHERE j.id_dokter = d.id_dokter) AS id_jadwal
                 FROM dokter d JOIN poli p USING (id_poli) WHERE d.id_dokter = ?', [$id])
        ?? throw new Galat(404, 'DOKTER_TIDAK_ADA', 'Dokter tidak ditemukan.');
}

function ubahJadwal(array $isi, array $staf): void
{
    $d = dokter((int) ($isi['doctorId'] ?? 0));
    $alasan = teks($isi, 'reason', 200, 3);
    $polaJam = '/^([01]\d|2[0-3]):[0-5]\d$/';
    foreach (semua('SELECT * FROM jadwal_praktik WHERE id_dokter = ?', [$d['id_dokter']]) as $j) {
        $s = $isi['week'][$j['hari']] ?? null;
        $mulai = $s['start'] ?? null;
        $selesai = $s['end'] ?? null;
        if ($s && (!preg_match($polaJam, (string) $mulai) || !preg_match($polaJam, (string) $selesai) || $selesai <= $mulai)) {
            throw new Galat(422, 'JAM_TIDAK_VALID', 'Jam selesai harus setelah jam mulai.');
        }
        $lama = [
            'jam_mulai' => $j['praktik'] ? substr($j['jam_mulai'], 0, 5) : null,
            'jam_selesai' => $j['praktik'] ? substr($j['jam_selesai'], 0, 5) : null,
        ];
        $baru = ['jam_mulai' => $mulai, 'jam_selesai' => $selesai];
        if ($lama === $baru) continue;
        q('UPDATE jadwal_praktik SET jam_mulai = ?, jam_selesai = ?, praktik = ? WHERE id_jadwal = ?', [$mulai, $selesai, $s ? 1 : 0, $j['id_jadwal']]);
        $riwayat = catat((int) $j['id_jadwal'], $staf, 'ubah_jadwal', $lama, $baru, $alasan);
        // Beri tahu pasien yang antreannya terdampak.
        $pesan = $s
            ? 'Antreanmu tetap berlaku. Jam praktik sekarang ' . fmtJam($mulai, $selesai) . '.'
            : 'Dokter tidak praktik di hari antreanmu. Batalkan, lalu daftar di hari lain.';
        q("INSERT INTO notifikasi (id_user, jenis, id_jadwal, id_riwayat, id_antrean, pesan)
           SELECT COALESCE(s.id_user, s.id_penanggung), 'jadwal_berubah', a.id_jadwal, ?, a.id_antrean, ?
           FROM antrean a JOIN pasien s USING (id_pasien)
           WHERE a.id_jadwal = ? AND a.tanggal >= CURDATE() AND a.status IN ('menunggu', 'check_in')
             AND COALESCE(s.id_user, s.id_penanggung) IS NOT NULL", [$riwayat, $pesan, $j['id_jadwal']]);
    }
}

function ubahKuota(array $isi, array $staf): void
{
    $d = dokter((int) ($isi['doctorId'] ?? 0));
    $alasan = teks($isi, 'reason', 200, 3);
    $kuota = (int) ($isi['quota'] ?? 0);
    if ($kuota < 1 || $kuota > 200) throw new Galat(422, 'KUOTA_TIDAK_VALID', 'Kuota harus 1–200.');
    // Kuota dihitung per poli per hari, sama seperti di buatAntrean(). Hanya berlaku untuk dokter yang jaga hari ini.
    $jaga = (int) (jadwalPoli($d['kode'], hariIni())['id_dokter'] ?? 0) === (int) $d['id_dokter'];
    $terpakai = !$jaga ? 0 : (int) nilai("SELECT COUNT(*) FROM antrean a JOIN jadwal_praktik j USING (id_jadwal) JOIN dokter d USING (id_dokter)
                             WHERE d.id_poli = ? AND a.tanggal = CURDATE() AND a.status <> 'batal'", [$d['id_poli']]);
    if ($kuota < $terpakai) throw new Galat(409, 'KUOTA_DI_BAWAH_TERPAKAI', "Sudah $terpakai nomor diambil hari ini.");
    $lama = (int) nilai('SELECT kuota FROM jadwal_praktik WHERE id_jadwal = ?', [$d['id_jadwal']]);
    q('UPDATE jadwal_praktik SET kuota = ? WHERE id_dokter = ?', [$kuota, $d['id_dokter']]);
    catat((int) $d['id_jadwal'], $staf, 'ubah_kuota', ['kuota' => $lama], ['kuota' => $kuota], $alasan);
}

function catatDokter(array $d, array $staf, string $kolom, string $lama, string $baru, string $alasan = ''): void
{
    catat((int) $d['id_jadwal'], $staf, 'data_dokter', ['kolom' => $kolom, 'nilai' => $lama], ['kolom' => $kolom, 'nilai' => $baru], $alasan);
}

function pastikanNamaDokterBaru(string $nama, int $kecuali = 0): void
{
    if (nilai('SELECT 1 FROM dokter WHERE nama_dokter = ? AND id_dokter <> ?', [$nama, $kecuali])) {
        throw new Galat(409, 'DOKTER_SUDAH_ADA', 'Dokter dengan nama ini sudah terdaftar.');
    }
}

function tambahDokter(array $isi, array $staf): void
{
    $poli = idPoli((string) ($isi['poli'] ?? ''));
    $nama = teks($isi, 'name', 100, 3);
    pastikanNamaDokterBaru($nama);
    q('INSERT INTO dokter (id_poli, nama_dokter, spesialisasi) VALUES (?, ?, ?)', [$poli, $nama, teks($isi, 'spec', 100) ?: null]);
    $id = (int) db()->lastInsertId();
    foreach (HARI as $hari) q('INSERT INTO jadwal_praktik (id_dokter, hari, kuota, praktik) VALUES (?, ?, 20, FALSE)', [$id, $hari]);
    $d = dokter($id);
    catatDokter($d, $staf, 'Data dokter', '—', "Ditambahkan ke {$d['nama_poli']}");
}

// Dokter tidak boleh pergi selama antrean poli masih berjalan dan tidak ada pengganti hari ini.
function pastikanAdaPengganti(array $d): void
{
    $n = berjalanDiPoli((int) $d['id_poli']);
    $pengganti = nilai('SELECT 1 FROM dokter x JOIN jadwal_praktik j USING (id_dokter)
                        WHERE x.id_poli = ? AND x.id_dokter <> ? AND x.status_aktif AND j.praktik AND j.hari = ? LIMIT 1',
        [$d['id_poli'], $d['id_dokter'], hariDari(hariIni())]);
    if ($n > 0 && !$pengganti) throw new Galat(409, 'MASIH_ADA_ANTREAN', "{$d['nama_poli']} masih punya $n antrean berjalan hari ini.");
}

function ubahDokter(array $isi, array $staf): void
{
    $d = dokter((int) ($isi['id'] ?? 0));
    $nama = teks($isi, 'name', 100, 3);
    pastikanNamaDokterBaru($nama, (int) $d['id_dokter']);
    $poli = idPoli((string) ($isi['poli'] ?? ''));
    if ($poli !== (int) $d['id_poli']) {
        // Nomor antrean ikut poli dokternya, jadi dokter yang masih punya antrean tidak bisa dipindah.
        $n = (int) nilai('SELECT COUNT(*) FROM antrean a JOIN jadwal_praktik j USING (id_jadwal) WHERE j.id_dokter = ? AND a.tanggal >= CURDATE()', [$d['id_dokter']]);
        if ($n > 0) throw new Galat(409, 'MASIH_ADA_ANTREAN', "{$d['nama_dokter']} masih punya $n antrean mulai hari ini, jadi belum bisa pindah poli.");
        catatDokter($d, $staf, 'Poli', $d['nama_poli'], (string) nilai('SELECT nama_poli FROM poli WHERE id_poli = ?', [$poli]));
    }
    if ($nama !== $d['nama_dokter']) catatDokter($d, $staf, 'Nama dokter', $d['nama_dokter'], $nama);
    q('UPDATE dokter SET nama_dokter = ?, spesialisasi = ?, id_poli = ? WHERE id_dokter = ?', [$nama, teks($isi, 'spec', 100) ?: null, $poli, $d['id_dokter']]);
}

function statusDokter(array $isi, array $staf): void
{
    $d = dokter((int) ($isi['id'] ?? 0));
    $aktif = (bool) ($isi['active'] ?? false);
    if ($aktif === (bool) $d['status_aktif']) return;
    if (!$aktif) pastikanAdaPengganti($d);
    q('UPDATE dokter SET status_aktif = ? WHERE id_dokter = ?', [$aktif ? 1 : 0, $d['id_dokter']]);
    catatDokter($d, $staf, 'Status dokter', $aktif ? 'Nonaktif' : 'Aktif', $aktif ? 'Aktif' : 'Nonaktif', teks($isi, 'reason', 200));
}

function tambahPoli(array $p): void
{
    $kode = strtoupper((string) ($p['code'] ?? ''));
    if (!preg_match('/^[A-Z]$/', $kode)) throw new Galat(422, 'KODE_TIDAK_VALID', 'Kode poli harus satu huruf A–Z.');
    if (nilai('SELECT 1 FROM poli WHERE kode = ?', [$kode])) throw new Galat(409, 'KODE_TERPAKAI', "Kode $kode sudah dipakai.");
    q('INSERT INTO poli (kode, nama_poli, ruang, deskripsi) VALUES (?, ?, ?, ?)', [$kode, teks($p, 'name', 50, 3), teks($p, 'room', 30, 1), teks($p, 'desc', 200) ?: null]);
}

function ubahPoli(array $isi): void
{
    $id = idPoli((string) ($isi['code'] ?? ''));
    $ubah = is_array($isi['patch'] ?? null) ? $isi['patch'] : [];
    if (array_key_exists('active', $ubah)) {
        $n = berjalanDiPoli($id);
        if (!$ubah['active'] && $n > 0) throw new Galat(409, 'MASIH_ADA_ANTREAN', "Masih ada $n antrean berjalan hari ini.");
        q('UPDATE poli SET status_aktif = ? WHERE id_poli = ?', [$ubah['active'] ? 1 : 0, $id]);
        return;
    }
    q('UPDATE poli SET nama_poli = ?, ruang = ?, deskripsi = ? WHERE id_poli = ?', [teks($ubah, 'name', 50, 3), teks($ubah, 'room', 30, 1), teks($ubah, 'desc', 200) ?: null, $id]);
}

/* ----------------------------------------------------------- Akun pasien */

function daftarPasien(string $cari): array
{
    $cari = trim($cari);
    $sql = "SELECT u.id_user, u.nama, u.email, u.status_aktif, p.no_hp
            FROM pengguna u
            LEFT JOIN pasien p ON p.id_user = u.id_user
            WHERE u.role = 'pasien' AND u.deleted_at IS NULL";
    $nilai = [];
    if ($cari !== '') {
        $pola = '%' . $cari . '%';
        $sql .= " AND (u.nama LIKE ? OR u.email LIKE ?)";
        $nilai[] = $pola;
        $nilai[] = $pola;
    }
    $sql .= " ORDER BY u.id_user DESC LIMIT 50";
    return array_map(fn ($u) => [
        'id' => (string) $u['id_user'],
        'name' => $u['nama'],
        'email' => $u['email'],
        'phone' => $u['no_hp'] ?? '',
        'active' => (bool) $u['status_aktif'],
    ], semua($sql, $nilai));
}

function statusPasien(array $isi): void
{
    $id = (int) ($isi['id'] ?? 0);
    if ($id <= 0) throw new Galat(422, 'ID_TIDAK_VALID', 'ID pasien tidak valid.');
    $ada = nilai("SELECT 1 FROM pengguna WHERE id_user = ? AND role = 'pasien' AND deleted_at IS NULL", [$id]);
    if (!$ada) throw new Galat(404, 'AKUN_TIDAK_ADA', 'Akun pasien tidak ditemukan.');
    $aktif = empty($isi['active']) ? 0 : 1;
    q("UPDATE pengguna SET status_aktif = ? WHERE id_user = ? AND role = 'pasien' AND deleted_at IS NULL", [$aktif, $id]);
}

/* ------------------------------------------------------------- Akun staf */

function sandiSementara(): string
{
    $huruf = 'abcdefghjkmnpqrstuvwxyz23456789';
    $s = '';
    for ($i = 0; $i < 10; $i++) $s .= $huruf[random_int(0, strlen($huruf) - 1)];
    return $s;
}

function daftarStaf(): array
{
    return array_map(fn ($u) => [
        'username' => $u['username'], 'email' => $u['email'], 'active' => (bool) $u['status_aktif'],
        'user' => ['name' => $u['nama'], 'role' => $u['role']],
    ], semua("SELECT * FROM pengguna WHERE role <> 'pasien' AND deleted_at IS NULL ORDER BY id_user"));
}

function tambahStaf(array $isi): string
{
    $username = strtolower((string) ($isi['username'] ?? ''));
    $email = strtolower((string) ($isi['email'] ?? ''));
    $role = $isi['role'] ?? '';
    if (!preg_match('/^[a-z0-9._]{3,20}$/', $username) || !filter_var($email, FILTER_VALIDATE_EMAIL) || !in_array($role, ['petugas', 'admin_klinik'], true)) {
        throw new Galat(422, 'DATA_TIDAK_VALID', 'Data akun belum benar.');
    }
    if (nilai('SELECT 1 FROM pengguna WHERE username = ?', [$username])) throw new Galat(409, 'USERNAME_TERPAKAI', 'Username sudah dipakai.');
    if (nilai('SELECT 1 FROM pengguna WHERE email = ?', [$email])) throw new Galat(409, 'EMAIL_TERPAKAI', 'Email sudah dipakai akun lain.');
    $sandi = sandiSementara();
    q('INSERT INTO pengguna (username, email, nama, password, role) VALUES (?, ?, ?, ?, ?)', [$username, $email, teks($isi, 'name', 100, 3), password_hash($sandi, PASSWORD_BCRYPT), $role]);
    return $sandi;
}

function statusStaf(array $isi, array $staf): void
{
    $u = satu("SELECT id_user FROM pengguna WHERE username = ? AND role <> 'pasien'", [(string) ($isi['username'] ?? '')]);
    if (!$u) throw new Galat(404, 'AKUN_TIDAK_ADA', 'Akun tidak ditemukan.');
    // Admin yang sedang login selalu aktif, jadi minimal satu admin klinik tersisa.
    if ((int) $u['id_user'] === $staf['id']) throw new Galat(409, 'AKUN_SENDIRI', 'Tidak bisa mengubah status akun sendiri.');
    q('UPDATE pengguna SET status_aktif = ? WHERE id_user = ?', [empty($isi['active']) ? 0 : 1, $u['id_user']]);
}

function resetSandiStaf(string $username): string
{
    $sandi = sandiSementara();
    $st = q("UPDATE pengguna SET password = ? WHERE username = ? AND role <> 'pasien'", [password_hash($sandi, PASSWORD_BCRYPT), $username]);
    if ($st->rowCount() === 0) throw new Galat(404, 'AKUN_TIDAK_ADA', 'Akun tidak ditemukan.');
    return $sandi;
}

/* ----------------------------------------------------------------- Pasien */

function aksiPasien(array $isi, int $idUser): ?array
{
    $milikku = '(s.id_user = ? OR s.id_penanggung = ?)';
    $kodeBooking = (string) ($isi['code'] ?? '');
    switch ($isi['type'] ?? '') {
        case 'ADD_BOOKING':
            $tanggal = (string) ($isi['date'] ?? '');
            $tgl = DateTime::createFromFormat('!Y-m-d', $tanggal);
            $awal = new DateTime(hariIni());
            if (!$tgl || $tgl->format('Y-m-d') !== $tanggal || $tgl < $awal || $tgl > (clone $awal)->modify('+30 days')) {
                throw new Galat(422, 'DI_LUAR_BATAS_TANGGAL', 'Pilih tanggal dari hari ini sampai 30 hari ke depan.');
            }
            $pasien = (int) ($isi['patientId'] ?? 0);
            if (!nilai("SELECT 1 FROM pasien s WHERE s.id_pasien = ? AND $milikku", [$pasien, $idUser, $idUser])) {
                throw new Galat(403, 'AKSES_DITOLAK', 'Pasien ini tidak terdaftar di akunmu.');
            }
            $jenis = ($isi['patientType'] ?? '') === 'BPJS' ? 'bpjs' : 'umum';
            $keluhan = teks($isi, 'complaint', 200);
            return transaksi(fn () => buatAntrean((string) ($isi['poli'] ?? ''), $tanggal, $pasien, 'online', $idUser, $jenis, $keluhan));
        case 'CANCEL_BOOKING':
            wajibBerubah(q("UPDATE antrean a JOIN pasien s USING (id_pasien) SET a.status = 'batal', a.alasan_batal = 'Dibatalkan oleh pasien'
                            WHERE a.kode_booking = ? AND $milikku AND a.status IN ('menunggu', 'check_in')", [$kodeBooking, $idUser, $idUser]));
            return null;
        case 'KEEP_BOOKING':
            q('UPDATE notifikasi n JOIN antrean a USING (id_antrean) SET n.ditanggapi = TRUE, n.dibaca = TRUE WHERE a.kode_booking = ? AND n.id_user = ?', [$kodeBooking, $idUser]);
            return null;
        case 'MARK_READ':
            q('UPDATE notifikasi SET dibaca = TRUE WHERE id_notif = ? AND id_user = ?', [(int) ($isi['id'] ?? 0), $idUser]);
            return null;
        case 'MARK_ALL_READ':
            q('UPDATE notifikasi SET dibaca = TRUE WHERE id_user = ?', [$idUser]);
            return null;
    }
    throw new Galat(404, 'AKSI_TIDAK_DIKENAL', 'Aksi tidak dikenal.');
}

// Pertama kali: lengkapi data (NIK wajib unik). Berikutnya: hanya nama & nomor HP.
// budi.santoso@gmail.com → bu****@gmail.com
function samarkanEmail(string $email): string
{
    [$nama, $domain] = explode('@', $email, 2) + [1 => ''];
    return mb_substr($nama, 0, mb_strlen($nama) > 3 ? 2 : 1) . '****@' . $domain;
}

function simpanProfil(array $isi, int $idUser): void
{
    $nama = teks($isi, 'name', 100, 3);
    $hp = preg_replace('/^62/', '0', preg_replace('/\D/', '', (string) ($isi['phone'] ?? '')));
    if (!preg_match('/^08\d{8,12}$/', $hp)) throw new Galat(422, 'HP_TIDAK_VALID', 'Nomor HP diawali 08, 10–14 digit.');

    transaksi(function () use ($isi, $idUser, $nama, $hp) {
        q('UPDATE pengguna SET nama = ? WHERE id_user = ?', [$nama, $idUser]);
        if (nilai('SELECT 1 FROM pasien WHERE id_user = ?', [$idUser])) {
            q('UPDATE pasien SET nama = ?, no_hp = ? WHERE id_user = ?', [$nama, $hp, $idUser]);
            return;
        }
        $nik = (string) ($isi['nik'] ?? '');
        if (!preg_match('/^\d{16}$/', $nik)) throw new Galat(422, 'NIK_TIDAK_VALID', 'NIK harus 16 digit angka.');
        $ada = satu('SELECT * FROM pasien WHERE nik = ? FOR UPDATE', [$nik]);
        if (!$ada) {
            q('INSERT INTO pasien (id_user, nik, nama, no_hp) VALUES (?, ?, ?, ?)', [$idUser, $nik, $nama, $hp]);
        } elseif (!$ada['id_user'] && !$ada['id_penanggung'] && $ada['no_hp'] === $hp) {
            // Pernah berobat tanpa akun: hubungkan bila nomor HP-nya cocok.
            q('UPDATE pasien SET id_user = ?, nama = ? WHERE id_pasien = ?', [$idUser, $nama, $ada['id_pasien']]);
        } else {
            // Lupa memakai akun Google yang mana: beri petunjuk, hanya bila nomor HP-nya juga cocok.
            $email = $ada['no_hp'] === $hp ? nilai('SELECT email FROM pengguna WHERE id_user = ?', [$ada['id_user']]) : null;
            if ($email) {
                throw new Galat(409, 'NIK_TERPAKAI', 'NIK ini sudah terdaftar dengan akun ' . samarkanEmail($email) . '. Keluar, lalu masuk dengan akun itu.');
            }
            throw new Galat(409, 'NIK_TERPAKAI', 'NIK ini sudah terdaftar. Masuk dengan akun sebelumnya, atau minta bantuan petugas klinik dengan membawa KTP.');
        }
    });
}

function hapusAkunPasien(int $idUser): void
{
    transaksi(function () use ($idUser) {
        q('UPDATE pasien SET id_user = NULL WHERE id_user = ?', [$idUser]);
        // Soft delete: baris akun tetap ada untuk riwayat, tapi email & uid dilepas.
        q("UPDATE pengguna SET status_aktif = FALSE, deleted_at = NOW(), email = CONCAT('hapus-', id_user), firebase_uid = CONCAT('hapus-', id_user) WHERE id_user = ?", [$idUser]);
    });
}
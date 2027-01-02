<?php
declare(strict_types=1);

// Pintu masuk semua permintaan /api/... (lihat docker/apache.conf).
// Peringatan PHP masuk ke log kontainer, jangan tercampur ke balasan JSON.
ini_set('display_errors', '0');

require __DIR__ . '/db.php';
require __DIR__ . '/data.php';
require __DIR__ . '/aksi.php';

// Akun contoh, bisa masuk tanpa Google. Tetap ada setelah login Google aktif,
// sebagai cadangan saat demo.
const AKUN_DEMO = [
    'demo-rani' => ['Rani Wulandari', 'rani.wulandari@contoh.id'],
    'demo-baru' => ['Bima Saputra', 'bima.saputra@contoh.id'],
];
const LAMA_SESI = 12 * 3600; // detik sejak login; bawaan PHP hanya 24 menit
const MENGUBAH_SESI = ['POST /api/keluar', 'POST /api/staf/masuk', 'POST /api/pasien/masuk', 'POST /api/pasien/nonaktif', 'POST /api/pasien/hapus'];

// Peran & status akun dibaca ulang dari database di setiap permintaan, jadi akun
// yang dinonaktifkan langsung kehilangan akses.
function staf(bool $admin = false): array
{
    $u = satu("SELECT id_user, role FROM pengguna WHERE id_user = ? AND role <> 'pasien' AND status_aktif AND deleted_at IS NULL", [$_SESSION['staf'] ?? 0]);
    if (!$u) throw new Galat(401, 'BELUM_MASUK', 'Sesi berakhir. Masuk lagi.');
    if ($admin && $u['role'] !== 'admin_klinik') throw new Galat(403, 'AKSES_DITOLAK', 'Menu ini khusus admin klinik.');
    return ['id' => (int) $u['id_user'], 'role' => $u['role']];
}

function pasien(): int
{
    $id = nilai("SELECT id_user FROM pengguna WHERE id_user = ? AND role = 'pasien' AND status_aktif AND deleted_at IS NULL", [$_SESSION['pasien'] ?? 0]);
    if (!$id) throw new Galat(401, 'BELUM_MASUK', 'Sesi berakhir. Masuk lagi.');
    return (int) $id;
}

function masukStaf(array $isi): array
{
    $id = strtolower(trim((string) ($isi['identity'] ?? '')));
    $u = satu("SELECT * FROM pengguna WHERE (username = ? OR email = ?) AND role <> 'pasien' AND deleted_at IS NULL", [$id, $id]);
    if (!$u || !password_verify((string) ($isi['password'] ?? ''), (string) $u['password'])) {
        throw new Galat(403, 'LOGIN_SALAH', 'Email/username atau kata sandi salah.');
    }
    if (!$u['status_aktif']) throw new Galat(403, 'AKUN_NONAKTIF', 'Akun ini sedang dinonaktifkan.');
    session_regenerate_id(true);
    $_SESSION['staf'] = (int) $u['id_user'];
    return ['name' => $u['nama'], 'username' => $u['username'], 'role' => $u['role'], 'title' => $u['role'] === 'petugas' ? 'Petugas pendaftaran' : 'Admin klinik'];
}

// Token login Google diperiksa ke Firebase. → [uid, email, nama], semuanya dari
// jawaban Google; uid, email, dan nama yang dikirim browser tidak dipakai.
function verifikasiFirebaseIdToken(string $idToken): array
{
    $kunci = trim((string) getenv('FIREBASE_WEB_API_KEY'));
    $project = trim((string) getenv('FIREBASE_PROJECT_ID'));
    if ($kunci === '' || $project === '') {
        throw new Galat(503, 'FIREBASE_BELUM_DIKONFIGURASI', 'Login Google belum diaktifkan di server. Pakai akun contoh dulu.');
    }
    $gagal = new Galat(502, 'FIREBASE_GAGAL_DIHUBUNGI', 'Login Google sedang tidak bisa diperiksa. Coba lagi, atau pakai akun contoh.');

    // 5 detik: harus lebih singkat dari batas tunggu browser (10 detik, lihat api.js).
    $jawaban = @file_get_contents('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' . rawurlencode($kunci), false, stream_context_create(['http' => [
        'method' => 'POST',
        'header' => "Content-Type: application/json\r\n",
        'content' => json_encode(['idToken' => $idToken]),
        'timeout' => 5,
        'ignore_errors' => true,
    ]]));
    $data = $jawaban === false ? null : json_decode($jawaban, true);
    if (!is_array($data)) throw $gagal;

    $akun = $data['users'][0] ?? null;
    if (!$akun) {
        $alasan = (string) ($data['error']['message'] ?? '');
        if (preg_match('/^(INVALID_ID_TOKEN|TOKEN_EXPIRED|USER_NOT_FOUND|USER_DISABLED)/', $alasan)) {
            throw new Galat(401, 'TOKEN_TIDAK_VALID', 'Login Google tidak valid atau sudah kedaluwarsa. Coba masuk lagi.');
        }
        error_log("Firebase menolak permintaan: $alasan"); // mis. kunci API salah
        throw $gagal;
    }
    $klaim = json_decode((string) base64_decode(strtr(explode('.', $idToken)[1] ?? '', '-_', '+/')), true);
    if (($klaim['aud'] ?? '') !== $project) {
        throw new Galat(401, 'PROJECT_TIDAK_COCOK', 'Login Google ini bukan untuk MediQ.');
    }
    $email = (string) ($akun['email'] ?? '');
    if ($email === '' || empty($akun['emailVerified'])) {
        throw new Galat(403, 'EMAIL_WAJIB', 'Akun Google ini tidak punya email yang terverifikasi.');
    }
    return [(string) $akun['localId'], $email, mb_substr((string) ($akun['displayName'] ?? $email), 0, 100)];
}

// { idToken } = login Google sungguhan; { uid } hanya untuk akun demo.
function masukPasien(array $isi): array
{
    $token = is_string($isi['idToken'] ?? null) ? $isi['idToken'] : '';
    if ($token !== '') {
        [$uid, $email, $nama] = verifikasiFirebaseIdToken($token);
    } else {
        $uid = (string) ($isi['uid'] ?? '');
        [$nama, $email] = AKUN_DEMO[$uid] ?? throw new Galat(403, 'LOGIN_BELUM_DIDUKUNG', 'Akun contoh ini tidak dikenal.');
    }
    $u = satu('SELECT * FROM pengguna WHERE firebase_uid = ?', [$uid]);
    if ($u && !$u['status_aktif']) throw new Galat(403, 'AKUN_NONAKTIF', 'Akunmu sedang dinonaktifkan. Hubungi klinik untuk mengaktifkannya kembali.');
    if (!$u) {
        // Email tidak boleh kembar: bisa sudah dipakai akun staf.
        if (nilai('SELECT 1 FROM pengguna WHERE email = ?', [$email])) {
            throw new Galat(409, 'EMAIL_TERPAKAI', 'Email ini sudah dipakai akun lain di MediQ. Masuk dengan akun Google lain, atau hubungi klinik.');
        }
        q("INSERT INTO pengguna (email, nama, firebase_uid, role) VALUES (?, ?, ?, 'pasien')", [$email, $nama, $uid]);
    }
    $id = $u ? (int) $u['id_user'] : (int) db()->lastInsertId();
    session_regenerate_id(true);
    $_SESSION['pasien'] = $id;
    return ['profile' => profil($id)];
}

function jalankan(string $rute, array $isi): mixed
{
    switch ($rute) {
        case 'GET /api/data':
            return bacaPublik();
        case 'POST /api/keluar':
            unset($_SESSION[($isi['area'] ?? '') === 'staf' ? 'staf' : 'pasien']);
            return ['ok' => true];

        case 'POST /api/staf/masuk':
            return masukStaf($isi);
        case 'GET /api/admin':
            staf();
            kedaluwarsaAntrean();
            return bacaAdmin();
        case 'GET /api/admin/rekam':
            staf();
            return bacaRekam((int) ($_GET['id'] ?? 0));
        case 'POST /api/admin/aksi':
            $tiket = aksiAdmin($isi, staf());
            return [...bacaAdmin(), 'ticket' => $tiket];
        case 'GET /api/admin/pasien':
            staf(true);
            return daftarPasien((string) ($_GET['cari'] ?? ''));
        case 'POST /api/admin/pasien/status':
            staf(true);
            statusPasien($isi);
            return ['ok' => true];
        case 'GET /api/staf':
            staf(true);
            return daftarStaf();
        case 'POST /api/staf/tambah':
            staf(true);
            return ['password' => tambahStaf($isi)];
        case 'POST /api/staf/status':
            statusStaf($isi, staf(true));
            return ['ok' => true];
        case 'POST /api/staf/reset':
            staf(true);
            return ['password' => resetSandiStaf((string) ($isi['username'] ?? ''))];

        case 'POST /api/pasien/masuk':
            return masukPasien($isi);
        case 'GET /api/pasien':
            $id = pasien();
            kedaluwarsaAntrean();
            return bacaPasien($id);
        case 'POST /api/pasien/aksi':
            $id = pasien();
            $booking = aksiPasien($isi, $id);
            return [...bacaPasien($id), 'booking' => $booking];
        case 'POST /api/pasien/profil':
            $id = pasien();
            simpanProfil($isi, $id);
            return ['profile' => profil($id)];
        case 'POST /api/pasien/nonaktif':
            q('UPDATE pengguna SET status_aktif = FALSE WHERE id_user = ?', [pasien()]);
            unset($_SESSION['pasien']);
            return ['ok' => true];
        case 'POST /api/pasien/hapus':
            hapusAkunPasien(pasien());
            unset($_SESSION['pasien']);
            return ['ok' => true];
    }
    throw new Galat(404, 'TIDAK_ADA', 'Alamat API tidak ditemukan.');
}

try {
    $rute = $_SERVER['REQUEST_METHOD'] . ' ' . rtrim((string) parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH), '/');
    $isi = [];
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        // Wajib JSON: form dari situs lain tidak bisa mengirim jenis ini.
        if (!str_starts_with($_SERVER['CONTENT_TYPE'] ?? '', 'application/json')) throw new Galat(415, 'HARUS_JSON', 'Kirim data sebagai JSON.');
        $isi = json_decode((string) file_get_contents('php://input'), true);
        if (!is_array($isi)) throw new Galat(400, 'JSON_RUSAK', 'Data tidak terbaca.');
    }
    if ($rute !== 'GET /api/data') {
        ini_set('session.gc_maxlifetime', (string) LAMA_SESI);
        session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax', 'path' => '/']);
        // Selain login/keluar, sesi hanya dibaca supaya permintaan tidak saling menunggu.
        session_start(in_array($rute, MENGUBAH_SESI, true) ? [] : ['read_and_close' => true]);
    }
    kirim(jalankan($rute, $isi));
} catch (Galat $e) {
    kirim(['kode' => $e->kode, 'pesan' => $e->getMessage()], $e->http);
} catch (PDOException $e) {
    error_log((string) $e);
    // Server mati, koneksi putus, akses ditolak, atau database/tabel belum ada.
    $kode = (int) ($e->errorInfo[1] ?? $e->getCode());
    if (in_array($kode, [1044, 1045, 1049, 1053, 1146, 2002, 2003, 2005, 2006, 2013], true)) {
        kirim(['kode' => 'DATABASE_MATI', 'pesan' => 'Website tidak bisa terhubung ke basis data.'], 503);
    }
    kirim(['kode' => 'GALAT_SERVER', 'pesan' => 'Terjadi kesalahan di server.'], 500);
} catch (Throwable $e) {
    error_log((string) $e);
    kirim(['kode' => 'GALAT_SERVER', 'pesan' => 'Terjadi kesalahan di server.'], 500);
}
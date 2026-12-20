<?php
declare(strict_types=1);

// Koneksi ke kontainer `db` + fungsi kecil untuk query dan respons JSON.

final class Galat extends Exception
{
    public function __construct(public int $http, public string $kode, string $pesan)
    {
        parent::__construct($pesan);
    }
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo) return $pdo;
    $pdo = new PDO(
        sprintf('mysql:host=%s;dbname=%s;charset=utf8mb4', getenv('DB_HOST') ?: 'db', getenv('DB_NAME') ?: 'mediq'),
        getenv('DB_USER') ?: 'mediq',
        getenv('DB_PASSWORD') ?: '',
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_TIMEOUT => 3,
        ],
    );
    $pdo->exec("SET time_zone = '+07:00'");
    // Setelah menunggu kunci baris poli, transaksi harus melihat nomor terbaru.
    $pdo->exec('SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED');
    // Simulasi tanggal untuk latihan presentasi (lihat .env.example).
    $simulasi = getenv('MEDIQ_TANGGAL') ?: '';
    if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $simulasi)) {
        $pdo->exec("SET timestamp = UNIX_TIMESTAMP(CONCAT('$simulasi ', CURTIME()))");
    }
    return $pdo;
}

function q(string $sql, array $params = []): PDOStatement
{
    $st = db()->prepare($sql);
    $st->execute($params);
    return $st;
}

function semua(string $sql, array $params = []): array
{
    return q($sql, $params)->fetchAll();
}

function satu(string $sql, array $params = []): ?array
{
    return q($sql, $params)->fetch() ?: null;
}

function nilai(string $sql, array $params = []): mixed
{
    $v = q($sql, $params)->fetchColumn();
    return $v === false ? null : $v;
}

// Semua query di dalam $kerja berhasil bersama, atau dibatalkan bersama.
function transaksi(callable $kerja): mixed
{
    db()->beginTransaction();
    try {
        $hasil = $kerja();
        db()->commit();
        return $hasil;
    } catch (Throwable $e) {
        if (db()->inTransaction()) db()->rollBack();
        throw $e;
    }
}

function kirim(mixed $data, int $http = 200): never
{
    http_response_code($http);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function teks(array $isi, string $kunci, int $maks, int $min = 0): string
{
    $v = $isi[$kunci] ?? '';
    $v = is_string($v) ? trim(preg_replace('/\s+/u', ' ', $v) ?? '') : '';
    $n = mb_strlen($v);
    if ($n < $min || $n > $maks) {
        throw new Galat(422, 'DATA_TIDAK_VALID', "Isian \"$kunci\" harus {$min}–{$maks} karakter.");
    }
    return $v;
}

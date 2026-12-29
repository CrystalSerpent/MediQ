// DATA CONTOH, dipakai bila website berjalan tanpa server (`npm run dev`).
// Bila tersambung ke API, isinya diganti data dari MySQL lewat applyServerData().
// Bentuk data sengaja dibuat datar supaya mudah dipetakan ke tabel database:
//   poli, dokter, jadwal (per dokter per hari), kuota (per dokter), antrean, riwayat.

export const STAFF_NAME = 'Siti Aminah';

// code = awalan nomor antrean (A-001), tidak bisa diubah setelah dibuat.
export let POLI = [
  { code: 'A', name: 'Poli Umum', room: 'Ruang 1', desc: 'Pemeriksaan umum, surat sehat, keluhan ringan.', active: true },
  { code: 'B', name: 'Poli Gigi', room: 'Ruang 2', desc: 'Pemeriksaan dan perawatan gigi.', active: true },
  { code: 'C', name: 'Poli KIA', room: 'Ruang 3', desc: 'Kesehatan ibu dan anak, imunisasi.', active: true },
  { code: 'D', name: 'Poli Penyakit Dalam', room: 'Ruang 4', desc: 'Konsultasi penyakit dalam oleh dokter spesialis.', active: true },
];

export let DOCTORS = [
  { id: 'rina', name: 'dr. Rina Pratama', spec: 'Dokter umum', poli: 'A', active: true },
  { id: 'andi', name: 'drg. Andi Wijaya', spec: 'Dokter gigi', poli: 'B', active: true },
  { id: 'maya', name: 'dr. Maya Lestari', spec: 'Dokter umum (KIA)', poli: 'C', active: true },
  { id: 'budi', name: 'dr. Budi Santoso, Sp.PD', spec: 'Spesialis penyakit dalam', poli: 'D', active: true },
  { id: 'fadli', name: 'dr. Fadli Rahman', spec: 'Dokter umum', poli: 'A', active: true },
  { id: 'sinta', name: 'dr. Sinta Maharani', spec: 'Dokter umum', poli: 'A', active: true },
  { id: 'nabila', name: 'drg. Nabila Putri', spec: 'Dokter gigi', poli: 'B', active: true },
  { id: 'reza', name: 'drg. Reza Firmansyah', spec: 'Dokter gigi', poli: 'B', active: true },
  { id: 'laras', name: 'dr. Laras Ayuningtyas', spec: 'Dokter umum (KIA)', poli: 'C', active: true },
  { id: 'dian', name: 'dr. Dian Kusuma', spec: 'Dokter umum (KIA)', poli: 'C', active: true },
  { id: 'ratih', name: 'dr. Ratih Permatasari, Sp.PD', spec: 'Spesialis penyakit dalam', poli: 'D', active: true },
  { id: 'bambang', name: 'dr. Bambang Suryadi, Sp.PD', spec: 'Spesialis penyakit dalam', poli: 'D', active: true },
];

export const DEFAULT_QUOTA = 20;

export const DAYS = [
  { key: 'senin', short: 'Sen', label: 'Senin' },
  { key: 'selasa', short: 'Sel', label: 'Selasa' },
  { key: 'rabu', short: 'Rab', label: 'Rabu' },
  { key: 'kamis', short: 'Kam', label: 'Kamis' },
  { key: 'jumat', short: 'Jum', label: 'Jumat' },
  { key: 'sabtu', short: 'Sab', label: 'Sabtu' },
  { key: 'minggu', short: 'Min', label: 'Minggu' },
];

// Klinik buka 24 jam setiap hari. Dokter tiap poli bergiliran, satu dokter jaga per hari.
export const FULL_DAY = { start: '00:00', end: '23:59' };
export const fmtSlot = (s) => {
  if (!s) return 'Libur';
  if (s.start === FULL_DAY.start && s.end === FULL_DAY.end) return '24 jam';
  return `${s.start.replace(':', '.')}–${s.end.replace(':', '.')}`;
};
const jaga = (...days) => Object.fromEntries(DAYS.map((d) => [d.key, days.includes(d.key) ? FULL_DAY : null]));
const GILIRAN = [jaga('senin', 'kamis'), jaga('selasa', 'jumat', 'minggu'), jaga('rabu', 'sabtu')];

export let INITIAL_SCHEDULE = {
  rina: GILIRAN[0], fadli: GILIRAN[1], sinta: GILIRAN[2],
  andi: GILIRAN[0], nabila: GILIRAN[1], reza: GILIRAN[2],
  maya: GILIRAN[0], laras: GILIRAN[1], dian: GILIRAN[2],
  budi: GILIRAN[0], ratih: GILIRAN[1], bambang: GILIRAN[2],
};

export let INITIAL_QUOTA = {
  rina: 30, fadli: 30, sinta: 30, andi: 15, nabila: 15, reza: 15, maya: 20, laras: 20, dian: 20, budi: 20, ratih: 20, bambang: 20,
};

const NAMES = [
  'Ahmad Fauzi', 'Siti Rahmawati', 'Budi Hartono', 'Dewi Lestari', 'Rizky Pratama', 'Nur Aisyah',
  'Agus Setiawan', 'Rina Wulandari', 'Hendra Saputra', 'Fitri Handayani', 'Dimas Nugroho', 'Ayu Kartika',
  'Yusuf Maulana', 'Lia Anggraini', 'Fajar Ramadhan', 'Indah Permata', 'Bayu Wicaksono', 'Putri Amelia',
  'Eko Prasetyo', 'Wulan Sari', 'Arif Hidayat', 'Maya Puspita', 'Teguh Santoso', 'Nadia Safitri',
  'Galih Purnomo', 'Ratna Dewi', 'Irfan Hakim', 'Sri Mulyani', 'Andi Kurniawan', 'Laila Fitriani',
  'Joko Susilo', 'Mega Utami', 'Rudi Hermawan', 'Tari Oktaviani', 'Wahyu Firmansyah', 'Yuni Astuti',
  'Bagus Adi', 'Citra Melati', 'Doni Saputra', 'Eka Novita', 'Ferry Gunawan', 'Gita Ramadhani',
  'Hadi Purwanto', 'Intan Maharani', 'Kevin Wijaya', 'Lusi Marlina', 'Mulyadi', 'Novi Anjani', 'Oki Pratama', 'Sari Indah',
];

// Isi QR di tiket; formatnya sama dengan buatAntrean() di backend/aksi.php.
export const bookingCode = (iso, poli, number) => `MQ-${iso.replace(/-/g, '')}-${poli}${String(number).padStart(3, '0')}`;
export const localISO = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function buildPoliQueue(code, total, statusOf, startIndex) {
  const entries = [];
  for (let n = 1; n <= total; n += 1) {
    const minutes = 6 * 60 + 30 + n * 7;
    const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
    const mm = String(minutes % 60).padStart(2, '0');
    const i = startIndex + n;
    entries.push({
      id: `${code}-${n}`,
      poli: code,
      number: n,
      name: NAMES[i % NAMES.length],
      code: bookingCode(localISO(), code, n),
      nik: `3471${String(100000000000 + i * 7919).slice(0, 12)}`,
      source: n % 4 === 0 ? 'walk-in' : 'online',
      checkedIn: n % 4 === 0, // walk-in sudah di klinik
      takenAt: `${hh}:${mm}`,
      status: statusOf(n),
      recalls: 0,
    });
  }
  return entries;
}

export let INITIAL_QUEUE = [
  ...buildPoliQueue('A', 18, (n) => {
    if (n === 7) return 'batal';
    if (n === 10) return 'dilewati';
    if (n === 12) return 'dipanggil';
    return n < 12 ? 'selesai' : 'menunggu';
  }, 0),
  ...buildPoliQueue('B', 12, (n) => (n < 6 ? 'selesai' : n === 6 ? 'dipanggil' : 'menunggu'), 18),
  ...buildPoliQueue('C', 20, (n) => (n < 15 ? 'selesai' : n === 15 ? 'dipanggil' : 'menunggu'), 30),
];

export const INITIAL_HISTORY = [
  { id: 'h3', at: '2026-11-17T09:12:00', doctorId: 'andi', field: 'Jadwal Selasa', from: '09.00–13.00', to: 'Libur', reason: 'Cuti pelatihan', by: 'Siti Aminah' },
  { id: 'h2', at: '2026-11-16T15:40:00', doctorId: 'rina', field: 'Kuota harian', from: '25', to: '30', reason: 'Permintaan pasien tinggi', by: 'Siti Aminah' },
  { id: 'h1', at: '2026-11-14T08:05:00', doctorId: 'maya', field: 'Jadwal Kamis', from: '13.00–17.00', to: '24 jam', reason: 'Klinik buka 24 jam', by: 'Rudi Hartono' },
];

// Hanya terisi bila tersambung ke API:
export let SERVER_TODAY = null; // tanggal klinik, 'YYYY-MM-DD'
export let USAGE = null; // { 'YYYY-MM-DD': { A: 12, ... } } nomor terpakai per poli

// Nama yang di-export di atas adalah "live binding": semua file yang mengimpornya
// langsung melihat nilai baru saat halaman dirender ulang oleh DataGate.
export function applyServerData(data) {
  POLI = data.poli;
  DOCTORS = data.doctors;
  INITIAL_SCHEDULE = data.schedule;
  INITIAL_QUOTA = data.quota;
  INITIAL_QUEUE = data.queue;
  USAGE = data.usage;
  SERVER_TODAY = data.today;
}

// Tanggal hari ini: tanggal server bila ada, supaya jam laptop yang salah tidak berpengaruh.
export const nowDate = () => {
  if (!SERVER_TODAY) return new Date();
  const [y, m, d] = SERVER_TODAY.split('-').map(Number);
  return new Date(y, m - 1, d);
};

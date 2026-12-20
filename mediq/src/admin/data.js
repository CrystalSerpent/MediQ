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
];

export const DEFAULT_QUOTA = 20;

export const DAYS = [
  { key: 'senin', short: 'Sen', label: 'Senin' },
  { key: 'selasa', short: 'Sel', label: 'Selasa' },
  { key: 'rabu', short: 'Rab', label: 'Rabu' },
  { key: 'kamis', short: 'Kam', label: 'Kamis' },
  { key: 'jumat', short: 'Jum', label: 'Jumat' },
  { key: 'sabtu', short: 'Sab', label: 'Sabtu' },
];

const slot = (start, end) => ({ start, end });

export let INITIAL_SCHEDULE = {
  rina: { senin: slot('08:00', '14:00'), selasa: slot('08:00', '14:00'), rabu: slot('08:00', '14:00'), kamis: slot('08:00', '14:00'), jumat: slot('08:00', '11:30'), sabtu: slot('08:00', '12:00') },
  andi: { senin: slot('09:00', '13:00'), selasa: null, rabu: slot('09:00', '13:00'), kamis: slot('09:00', '13:00'), jumat: null, sabtu: slot('09:00', '12:00') },
  maya: { senin: slot('13:00', '17:00'), selasa: slot('13:00', '17:00'), rabu: null, kamis: slot('13:00', '17:00'), jumat: slot('13:00', '16:00'), sabtu: null },
  budi: { senin: slot('08:00', '12:00'), selasa: null, rabu: slot('08:00', '12:00'), kamis: null, jumat: slot('08:00', '11:00'), sabtu: null },
};

export let INITIAL_QUOTA = { rina: 30, andi: 15, maya: 20, budi: 20 };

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
      nik: `3471${String(100000000000 + i * 7919).slice(0, 12)}`,
      source: n % 4 === 0 ? 'walk-in' : 'online',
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
  { id: 'h1', at: '2026-11-14T08:05:00', doctorId: 'maya', field: 'Jadwal Jumat', from: '13.00–17.00', to: '13.00–16.00', reason: 'Rapat rutin klinik', by: 'Rudi Hartono' },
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

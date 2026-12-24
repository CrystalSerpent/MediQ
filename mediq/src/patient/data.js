// Data portal pasien. Poli, dokter, jadwal, dan kuota memakai sumber yang sama
// dengan admin (admin/data.js): MySQL lewat API, atau data contoh.
import {
  DAYS, DOCTORS, INITIAL_QUOTA, INITIAL_QUEUE, INITIAL_SCHEDULE, POLI, USAGE, fmtSlot, nowDate,
} from '../admin/data.js';

export { POLI, DOCTORS, fmtSlot };

export const POLI_INFO = {
  A: { desc: 'Pemeriksaan dan konsultasi kesehatan umum.', icon: 'heart' },
  B: { desc: 'Pemeriksaan, perawatan, dan pembersihan gigi.', icon: 'tooth' },
  C: { desc: 'Kesehatan ibu hamil, bayi, dan anak.', icon: 'baby' },
  D: { desc: 'Penyakit dalam orang dewasa, mis. diabetes dan hipertensi.', icon: 'pulse' },
};

export const poliIcon = (code) => POLI_INFO[code]?.icon ?? 'heart';
export const poliDesc = (p) => POLI_INFO[p.code]?.desc ?? p.desc;
export const activePoli = () => POLI.filter((p) => p.active);

export const PATIENT_TYPES = ['Umum', 'BPJS'];
export const COMPLAINT_SUGGESTIONS = ['Demam sejak 2 hari', 'Kontrol rutin', 'Batuk dan pilek', 'Sakit gigi'];
export const BOOKING_WINDOW_DAYS = 30; // bisa daftar sampai 30 hari ke depan

// ---------- Tanggal ----------
const DAY_KEYS = ['minggu', 'senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu'];
export const toISO = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};
export const fromISO = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const todayISO = () => toISO(nowDate());
export const addDays = (iso, n) => {
  const date = fromISO(iso);
  date.setDate(date.getDate() + n);
  return toISO(date);
};
export const dayKey = (iso) => DAY_KEYS[fromISO(iso).getDay()];

const fmt = (opts) => new Intl.DateTimeFormat('id-ID', opts);
export const fmtLong = (iso) => fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(fromISO(iso));
export const fmtMedium = (iso) => fmt({ weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' }).format(fromISO(iso));
export const fmtShort = (iso) => fmt({ day: 'numeric', month: 'short', year: 'numeric' }).format(fromISO(iso));

// ---------- Poli & ketersediaan ----------
export const poliOf = (code) => POLI.find((p) => p.code === code);
const NO_DOCTOR = { id: null, name: 'Belum ada dokter' };
// Dokter aktif pertama yang praktik di tanggal itu; kalau tidak ada, dokter aktif pertama.
export function doctorOfPoli(code, iso = todayISO()) {
  const active = DOCTORS.filter((d) => d.poli === code && d.active);
  return active.find((d) => INITIAL_SCHEDULE[d.id]?.[dayKey(iso)]) ?? active[0] ?? NO_DOCTOR;
}
export const slotOf = (code, iso) => INITIAL_SCHEDULE[doctorOfPoli(code, iso).id]?.[dayKey(iso)] ?? null;
export const quotaOf = (code, iso) => INITIAL_QUOTA[doctorOfPoli(code, iso).id] ?? 0;

// Jumlah nomor yang sudah diambil. Tanpa server: hari ini memakai antrean admin, hari lain angka contoh tetap.
export function usedOn(code, iso) {
  if (USAGE) return USAGE[iso]?.[code] ?? 0;
  if (iso === todayISO()) return INITIAL_QUEUE.filter((q) => q.poli === code).length; // nomor tidak dipakai ulang
  const seed = fromISO(iso).getDate() * 3 + POLI.findIndex((p) => p.code === code) * 5;
  return seed % Math.max(quotaOf(code, iso) - 3, 1);
}

export function availability(code, iso, extraTaken = 0) {
  const slot = slotOf(code, iso);
  const total = quotaOf(code, iso);
  if (!slot) return { open: false, reason: 'Dokter libur', slot, total, left: 0 };
  const left = Math.max(total - usedOn(code, iso) - extraTaken, 0);
  if (left === 0) return { open: false, reason: 'Kuota habis', slot, total, left };
  return { open: true, reason: null, slot, total, left };
}

export const DAY_LABEL = Object.fromEntries(DAYS.map((d) => [d.key, d.label]));

// Status antrean pasien.
export const BOOKING_STATUS = {
  checkin: { label: 'Menunggu check-in', chip: { status: 'menunggu' }, active: true },
  menunggu: { label: 'Sudah check-in', chip: { status: 'menunggu' }, active: true },
  berubah: { label: 'Jadwal berubah', chip: { tone: 'warn' }, active: true },
  dipanggil: { label: 'Dipanggil', chip: { status: 'dipanggil' }, active: true },
  dilewati: { label: 'Dilewati', chip: { status: 'dilewati' }, active: true },
  selesai: { label: 'Selesai', chip: { status: 'selesai' }, active: false },
  batal: { label: 'Dibatalkan', chip: { status: 'batal' }, active: false },
};

export const pad = (n) => String(n).padStart(3, '0');
// `id` = nomor antrean yang dilihat pasien (bisa sama di hari berbeda); `key` unik untuk alamat halaman.
export const ticketId = (code, number) => `${code}-${pad(number)}`;
export const bookingCode = (iso, number) => `MQ-${iso.replace(/-/g, '')}-${String(number).padStart(4, '0')}`;

// Semua nomor di poli & tanggal antrean ini: [{ number, status, checkedIn }], urut nomor.
// Dari server ikut di `booking.line` (null bila tidak perlu ditampilkan).
export function lineOf(booking) {
  if (booking.line !== undefined) return booking.line;
  const { poli, date, number } = booking;
  const others = date === todayISO()
    ? INITIAL_QUEUE.filter((q) => q.poli === poli && q.number !== number)
    : Array.from({ length: usedOn(poli, date) }, (_, i) => ({ number: i + 1, status: 'menunggu', checkedIn: false }))
      .filter((q) => q.number !== number);
  return [...others, { number, status: 'menunggu', checkedIn: false }].sort((a, b) => a.number - b.number);
}

// Hari praktik terdekat (mulai `fromIso`) untuk poli tertentu.
export function nextOpenDay(code, fromIso, step = 1) {
  let iso = fromIso;
  for (let i = 0; i < 14; i += 1) {
    if (slotOf(code, iso)) return iso;
    iso = addDays(iso, step);
  }
  return fromIso;
}

// Tanggal terdekat (mulai besok) yang jatuh pada hari tertentu, mis. 'selasa'.
export function nextWeekday(fromIso, key) {
  let iso = addDays(fromIso, 1);
  for (let i = 0; i < 7 && dayKey(iso) !== key; i += 1) iso = addDays(iso, 1);
  return iso;
}

// ---------- Data awal pasien demo ----------
export function seedFor(user) {
  const today = todayISO();
  const self = { id: 'self', name: user.name, relation: 'Akun utama' };
  const family = user.uid === 'demo-rani'
    ? [self, { id: 'nadia', name: 'Nadia Wulandari', relation: 'Anak' }]
    : [self];

  if (user.uid !== 'demo-rani') return { family, bookings: [], notifications: [] };

  const activeDay = nextOpenDay('A', today);
  const changedDay = nextOpenDay('C', addDays(today, 2));
  const mk = (code, number, iso, extra) => ({
    key: `${iso}-${ticketId(code, number)}`,
    id: ticketId(code, number),
    poli: code,
    number,
    date: iso,
    patientId: 'self',
    patientName: user.name,
    type: 'Umum',
    complaint: '',
    code: bookingCode(iso, number),
    createdAt: `${iso}T07:00:00`,
    ...extra,
  });

  const bookings = [
    mk('A', 14, activeDay, { status: 'checkin', complaint: 'Demam sejak 2 hari' }),
    mk('C', 5, changedDay, { status: 'berubah', patientId: 'nadia', patientName: 'Nadia Wulandari', type: 'BPJS', complaint: 'Kontrol rutin', notification: 'n1' }),
    mk('A', 9, nextOpenDay('A', addDays(today, -7), -1), {
      status: 'selesai',
      complaint: 'Batuk dan pilek',
      record: {
        doctor: 'dr. Rina Pratama',
        diagnosis: 'Infeksi saluran napas atas ringan',
        notes: 'Istirahat cukup dan banyak minum. Kembali bila demam lebih dari 3 hari.',
        medicines: [
          { name: 'Paracetamol', dose: '500 mg', rule: '3x sehari sesudah makan', qty: '10 tablet' },
          { name: 'Ambroxol', dose: '30 mg', rule: '2x sehari sesudah makan', qty: '10 tablet' },
        ],
      },
    }),
    mk('B', 6, nextOpenDay('B', addDays(today, -14), -1), { status: 'batal', complaint: 'Sakit gigi', cancelReason: 'Dibatalkan oleh pasien' }),
    mk('C', 3, nextOpenDay('C', addDays(today, -22), -1), { status: 'selesai', patientId: 'nadia', patientName: 'Nadia Wulandari', type: 'BPJS', complaint: 'Imunisasi' }),
  ];

  const notifications = [
    {
      id: 'n1',
      unread: true,
      affects: `${changedDay}-C-005`,
      title: `Jam praktik ${doctorOfPoli('C', changedDay).name} berubah`,
      poli: 'C',
      date: changedDay,
      at: `${addDays(today, -1)}T16:20:00`,
      from: '13.00–17.00',
      to: '24 jam',
      impact: 'Antrean C-005 tetap berlaku. Dokter sekarang praktik 24 jam.',
      by: 'Rudi Hartono (Admin klinik)',
    },
    {
      id: 'n2',
      unread: true,
      affects: null,
      title: 'drg. Andi Wijaya libur hari Selasa',
      poli: 'B',
      date: nextWeekday(today, 'selasa'),
      at: `${today}T08:05:00`,
      from: '09.00–13.00',
      to: 'Libur',
      impact: 'Tidak ada antreanmu yang terdampak.',
      by: 'Rudi Hartono (Admin klinik)',
    },
    {
      id: 'n3',
      unread: false,
      affects: null,
      title: 'Jam praktik Senin dr. Rina Pratama diperpanjang',
      poli: 'A',
      date: nextWeekday(today, 'senin'),
      at: `${addDays(today, -3)}T10:40:00`,
      from: '08.00–12.00',
      to: '24 jam',
      impact: 'Tidak ada antreanmu yang terdampak.',
      by: 'Rudi Hartono (Admin klinik)',
    },
  ];

  return { family, bookings, notifications };
}

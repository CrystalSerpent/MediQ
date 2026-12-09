// JADWAL CONTOH — ganti dengan data dari backend/klinik.
// quota.tone: 'ok' (tersedia), 'warn' (hampir penuh), 'off' (penuh/libur).
export const schedule = [
  {
    code: 'A',
    poli: 'Poli Umum',
    doctor: 'dr. Rina Pratama',
    hours: '08.00–14.00',
    quota: { tone: 'ok', label: 'Tersedia', left: 12, total: 30 },
  },
  {
    code: 'B',
    poli: 'Poli Gigi',
    doctor: 'drg. Andi Wijaya',
    hours: '09.00–13.00',
    quota: { tone: 'warn', label: 'Hampir penuh', left: 3, total: 15 },
  },
  {
    code: 'C',
    poli: 'Poli KIA',
    doctor: 'dr. Maya Lestari',
    hours: '13.00–17.00',
    quota: { tone: 'off', label: 'Penuh', left: 0, total: 20 },
    closedReason: 'Kuota habis',
  },
  {
    code: 'D',
    poli: 'Poli Penyakit Dalam',
    doctor: 'dr. Budi Santoso, Sp.PD',
    hours: 'Libur hari ini',
    quota: { tone: 'off', label: 'Libur' },
    closedReason: 'Dokter libur',
  },
];

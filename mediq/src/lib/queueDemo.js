// Cek status antrean hari ini dari nomor tiket. Datanya dari admin/data.js:
// antrean di MySQL lewat API, atau data contoh bila website berjalan tanpa server.
import { INITIAL_QUEUE, POLI } from '../admin/data.js';

const MENIT_PER_PASIEN = 5;

export const STATUS_LABEL = {
  menunggu: 'Menunggu',
  dipanggil: 'Dipanggil',
  dilewati: 'Dilewati',
  selesai: 'Selesai',
  batal: 'Batal',
};

const label = (q) => `${q.poli}-${String(q.number).padStart(3, '0')}`;

// Nomor contoh untuk dicoba: satu per status, dari antrean hari ini.
export function exampleNumbers() {
  return ['menunggu', 'dipanggil', 'dilewati']
    .map((status) => INITIAL_QUEUE.findLast((q) => q.status === status && q.poli === INITIAL_QUEUE[0].poli))
    .filter(Boolean)
    .map(label);
}

function detail(entry, poli) {
  switch (entry.status) {
    case 'batal':
      return { saran: 'Antrean ini sudah dibatalkan. Ambil nomor baru kalau masih ingin berobat hari ini.' };
    case 'dilewati':
      return { saran: 'Kamu belum hadir saat dipanggil. Lapor ke petugas, nomormu masih bisa dipanggil ulang.' };
    case 'selesai':
      return { saran: 'Pemeriksaan untuk nomor ini sudah selesai.' };
    case 'dipanggil':
      return { saran: `Giliranmu sekarang. Menuju ${poli.name}, ${poli.room}.` };
    default: {
      const sisa = INITIAL_QUEUE.filter((q) => q.poli === entry.poli
        && (q.status === 'dipanggil' || (q.status === 'menunggu' && q.number < entry.number))).length;
      const menit = sisa * MENIT_PER_PASIEN;
      return {
        sisa: sisa ? `${sisa} orang lagi` : 'Kamu berikutnya',
        estimasi: sisa ? `±${menit} menit` : 'Sebentar lagi',
        saran: menit <= 20
          ? 'Berangkat sekarang supaya tiba tepat saat giliranmu.'
          : 'Masih cukup lama. Cek lagi sekitar 20 menit sebelum giliranmu.',
      };
    }
  }
}

// Mengembalikan { error } atau { nomor, status, dipanggil, sisa?, estimasi?, saran }.
export function checkQueue(raw) {
  const value = raw.trim().toUpperCase().replace(/\s+/g, '');
  if (!value) return { error: 'Masukkan nomor antrean, misalnya A-015.' };

  const match = value.match(/^([A-Z])-?(\d{1,3})$/);
  if (!match) return { error: 'Format nomor: huruf poli lalu angka, misalnya A-015.' };

  const entry = INITIAL_QUEUE.find((q) => q.poli === match[1] && q.number === parseInt(match[2], 10));
  if (!entry) {
    return { error: `Nomor ${label({ poli: match[1], number: parseInt(match[2], 10) })} tidak ada di antrean hari ini. Periksa lagi tiketmu.` };
  }
  const poli = POLI.find((p) => p.code === entry.poli);
  const calling = INITIAL_QUEUE.find((q) => q.poli === entry.poli && q.status === 'dipanggil');
  return {
    nomor: label(entry),
    status: entry.status,
    dipanggil: `${calling ? label(calling) : 'Belum ada'} · ${poli.name}, ${poli.room}`,
    ...detail(entry, poli),
  };
}

// Cek status antrian — DEMO dengan data contoh Poli Umum (kode A).
// Nanti diganti panggilan ke API backend; bentuk hasilnya sengaja dibuat
// mirip respons API supaya komponen tidak perlu banyak berubah.

export const DEMO = {
  poli: 'A',
  dipanggil: 12, // A-012 sedang dipanggil
  dilewati: [10], // contoh nomor yang terlewat
  batal: [7], // contoh nomor yang dibatalkan
  terakhir: 30, // nomor terbesar yang sudah diambil hari ini
  menitPerPasien: 5,
};

export const STATUS_LABEL = {
  menunggu: 'Menunggu',
  dipanggil: 'Dipanggil',
  dilewati: 'Dilewati',
  selesai: 'Selesai',
  batal: 'Batal',
};

const pad = (n) => String(n).padStart(3, '0');

function lookup(n) {
  if (DEMO.batal.includes(n)) {
    return { status: 'batal', saran: 'Antrian ini sudah dibatalkan. Ambil nomor baru kalau masih ingin berobat hari ini.' };
  }
  if (DEMO.dilewati.includes(n)) {
    return { status: 'dilewati', saran: 'Kamu belum hadir saat dipanggil. Lapor ke petugas, nomormu masih bisa dipanggil ulang.' };
  }
  if (n < DEMO.dipanggil) {
    return { status: 'selesai', saran: 'Pemeriksaan untuk nomor ini sudah selesai.' };
  }
  if (n === DEMO.dipanggil) {
    return { status: 'dipanggil', saran: 'Giliranmu sekarang. Menuju Poli Umum, Ruang 1.' };
  }
  const sisa = n - DEMO.dipanggil;
  const menit = sisa * DEMO.menitPerPasien;
  return {
    status: 'menunggu',
    sisa: `${sisa} orang lagi`,
    estimasi: `±${menit} menit`,
    saran: menit <= 20
      ? 'Berangkat sekarang supaya tiba tepat saat giliranmu.'
      : 'Masih cukup lama. Cek lagi sekitar 20 menit sebelum giliranmu.',
  };
}

// Mengembalikan { error } atau { nomor, status, sisa?, estimasi?, saran }.
export function checkQueue(raw) {
  const value = raw.trim().toUpperCase().replace(/\s+/g, '');
  if (!value) return { error: 'Masukkan nomor antrian, misalnya A-015.' };

  const match = value.match(/^([A-Z])-?(\d{1,3})$/);
  if (!match) return { error: 'Format nomor: huruf poli lalu angka, misalnya A-015.' };

  const kode = match[1];
  const n = parseInt(match[2], 10);
  if (kode !== DEMO.poli || n < 1 || n > DEMO.terakhir) {
    return { error: `Nomor ${kode}-${pad(n)} tidak ada di antrian hari ini. Periksa lagi tiketmu.` };
  }
  return { nomor: `${kode}-${pad(n)}`, ...lookup(n) };
}

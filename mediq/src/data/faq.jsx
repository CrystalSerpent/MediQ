// Pertanyaan umum. Jawaban memakai JSX supaya bisa memuat penekanan & tautan.
export const faq = [
  {
    q: 'Bagaimana kalau aku terlambat saat nomorku dipanggil?',
    a: <>Petugas akan memanggil ulang nomormu. Kalau kamu tetap belum hadir, nomormu ditandai <strong>Dilewati</strong>, tapi masih bisa dipanggil kembali. Begitu tiba, lapor ke petugas.</>,
  },
  {
    q: 'Aku datang langsung tanpa daftar online. Bisa?',
    a: 'Bisa. Petugas akan mendaftarkanmu ke antrean yang sama dengan pasien yang daftar online.',
  },
  {
    q: 'Kenapa pendaftaranku ditolak?',
    a: 'Ada tiga kemungkinan: kuota poli sudah habis, dokter sedang libur, atau kamu sudah punya antrean aktif di hari yang sama.',
  },
  {
    q: 'Bisakah aku membatalkan antrean?',
    a: <>Bisa, selama nomormu belum dipanggil. Setelah dibatalkan, status antreanmu menjadi <strong>Batal</strong> dan kuotanya kembali tersedia untuk pasien lain.</>,
  },
  {
    q: 'Apakah ada notifikasi WhatsApp?',
    a: <>Belum ada. Pantau giliranmu lewat tiket di akunmu atau <a href="#cek-antrian">Cek status antrean</a>. Perubahan jadwal dokter diberitahukan di akun MediQ-mu.</>,
  },
  {
    q: 'Siapa yang bisa melihat rekam medisku?',
    a: 'Kamu, setelah masuk ke akun, dan staf klinik yang mencatatnya dari dokter. Pasien lain tidak bisa melihatnya.',
  },
];

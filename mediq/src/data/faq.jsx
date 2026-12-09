// Pertanyaan umum. Jawaban memakai JSX supaya bisa memuat penekanan & tautan.
export const faq = [
  {
    q: 'Bagaimana kalau aku terlambat saat nomorku dipanggil?',
    a: <>Petugas akan memanggil ulang nomormu. Kalau kamu tetap belum hadir, nomormu ditandai <strong>Dilewati</strong>, tapi masih bisa dipanggil kembali. Begitu tiba, lapor ke petugas.</>,
  },
  {
    q: 'Aku datang langsung tanpa daftar online. Bisa?',
    a: 'Bisa. Petugas akan mendaftarkanmu ke antrian yang sama dengan pasien yang daftar online.',
  },
  {
    q: 'Kenapa pendaftaranku ditolak?',
    a: 'Ada tiga kemungkinan: kuota poli sudah habis, dokter sedang libur, atau kamu sudah punya antrian aktif di hari yang sama.',
  },
  {
    q: 'Bisakah aku membatalkan antrian?',
    a: <>Bisa. Setelah dibatalkan, status antrianmu menjadi <strong>Batal</strong> dan kuotanya kembali tersedia untuk pasien lain.</>,
  },
  {
    q: 'Apakah ada notifikasi WhatsApp?',
    a: <>Belum. Notifikasi saat giliranmu hampir tiba sedang direncanakan. Untuk sekarang, pantau lewat <a href="#cek-antrian">Cek status antrian</a>.</>,
  },
  {
    q: 'Siapa yang bisa melihat rekam medisku?',
    a: 'Hanya kamu dan dokter yang memeriksamu, setelah masuk ke akun. Riwayat resep dan diagnosis tidak ditampilkan ke pihak lain.',
  },
];

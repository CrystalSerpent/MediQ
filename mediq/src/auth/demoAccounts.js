// AKUN DEMO: hanya untuk presentasi, selama backend belum ada.
// Nanti fungsi di bawah diganti panggilan API (lihat komentar tiap fungsi),
// lalu file ini dihapus: data akun dan kata sandi tidak boleh ada di frontend.

// Pasien masuk dengan Google (Firebase), lihat auth/firebase.js.

// Staf: masuk dengan email atau username + kata sandi.
export const DEMO_STAFF = [
  {
    username: 'siti',
    email: 'siti@klinik-mediq.id',
    password: 'petugas123',
    user: { name: 'Siti Aminah', role: 'petugas', title: 'Petugas pendaftaran' },
  },
  {
    username: 'rudi',
    email: 'rudi@klinik-mediq.id',
    password: 'admin123',
    user: { name: 'Rudi Hartono', role: 'admin_klinik', title: 'Admin klinik' },
  },
];

const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
// Nanti: POST /auth/staf/masuk { identitas, kata_sandi } → sesi staf + peran.
export async function checkStaffLogin(identity, password) {
  await wait(600);
  const key = identity.trim().toLowerCase();
  const staff = DEMO_STAFF.find((s) => (s.username === key || s.email === key) && s.password === password);
  return staff ? { ...staff.user } : null;
}

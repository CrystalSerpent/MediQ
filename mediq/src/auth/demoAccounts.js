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
    active: true,
    user: { name: 'Siti Aminah', role: 'petugas', title: 'Petugas pendaftaran' },
  },
  {
    username: 'rudi',
    email: 'rudi@klinik-mediq.id',
    password: 'admin123',
    active: true,
    user: { name: 'Rudi Hartono', role: 'admin_klinik', title: 'Admin klinik' },
  },
];

export const STAFF_TITLE = { petugas: 'Petugas pendaftaran', admin_klinik: 'Admin klinik' };

// Akun yang ditambahkan admin klinik disimpan di localStorage browser ini supaya
// bisa langsung dipakai login. Di backend: tabel `pengguna`, kata sandi di-hash bcrypt.
const KEY = 'mediq.staf';

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (Array.isArray(saved)) return saved;
  } catch { /* data rusak: kembali ke akun bawaan */ }
  return DEMO_STAFF;
}

function save(list) {
  localStorage.setItem(KEY, JSON.stringify(list));
  return list;
}

// Daftar staf tanpa kata sandi (kata sandi tidak pernah ditampilkan ulang).
const publicView = ({ password, ...rest }) => rest;

// Nanti: GET /staf
export function listStaff() {
  return load().map(publicView);
}

// Kata sandi sementara 10 karakter, tanpa huruf yang mirip (0/O, 1/l/I).
export function tempPassword() {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

// Nanti: POST /staf { nama, username, email, role } → kata sandi sementara.
export function addStaff({ name, username, email, role }) {
  const list = load();
  const u = username.trim().toLowerCase();
  const e = email.trim().toLowerCase();
  if (list.some((s) => s.username === u)) return { error: { username: 'Username sudah dipakai.' } };
  if (list.some((s) => s.email === e)) return { error: { email: 'Email sudah dipakai akun lain.' } };
  const password = tempPassword();
  save([...list, { username: u, email: e, password, active: true, user: { name: name.trim(), role, title: STAFF_TITLE[role] } }]);
  return { password };
}

// Nanti: PATCH /staf/:id { status_aktif }
export function setStaffActive(username, active) {
  save(load().map((s) => (s.username === username ? { ...s, active } : s)));
}

// Nanti: POST /staf/:id/reset-kata-sandi → kata sandi sementara.
export function resetStaffPassword(username) {
  const password = tempPassword();
  save(load().map((s) => (s.username === username ? { ...s, password } : s)));
  return password;
}

const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
// Nanti: POST /auth/staf/masuk { identitas, kata_sandi } → sesi staf + peran.
export async function checkStaffLogin(identity, password) {
  await wait(600);
  const key = identity.trim().toLowerCase();
  const staff = load().find((s) => (s.username === key || s.email === key) && s.password === password);
  if (!staff) return null;
  if (staff.active === false) return { inactive: true };
  return { ...staff.user, username: staff.username };
}

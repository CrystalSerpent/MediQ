import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { API, api } from '../server/api.js';
import { checkStaffLogin } from './staff.js';
import { signInWithGoogle, signOutGoogle } from './firebase.js';
import { getProfile, saveProfile } from './profiles.js';

// Data pengguna yang sedang masuk, untuk tampilan. Disimpan di localStorage supaya
// berlaku di semua tab. Pasien dan staf disimpan terpisah, jadi keduanya bisa dibuka
// bersamaan di browser yang sama. Hak akses sebenarnya diperiksa server lewat cookie
// sesi PHP; tanpa server, ini hanya sesi demo.
const KEY = { pasien: 'mediq.sesi.pasien', staf: 'mediq.sesi.staf' };
const AuthContext = createContext(null);

// Peran: pasien | petugas | admin_klinik
// Dokter tidak punya akun: rekam medis diisi staf klinik di halaman admin.
export const STAFF_ROLES = ['petugas', 'admin_klinik'];
export const ROLE_LABEL = {
  pasien: 'Pasien', petugas: 'Petugas', admin_klinik: 'Admin klinik',
};
export const HOME_BY_ROLE = {
  pasien: '/pasien',
  petugas: '/admin/antrean',
  admin_klinik: '/admin/antrean',
};
export const LOGIN_PATH = { pasien: '/masuk', staf: '/admin/masuk' };
// Bagian situs yang boleh dibuka tiap peran (untuk ?lanjut=).
const AREAS = {
  pasien: ['/pasien'],
  petugas: ['/admin/antrean'],
  admin_klinik: ['/admin/antrean', '/admin/jadwal', '/admin/klinik'],
};

export const isStaff = (user) => Boolean(user && STAFF_ROLES.includes(user.role));

function readSession(area) {
  try {
    return JSON.parse(localStorage.getItem(KEY[area])) ?? null;
  } catch {
    return null;
  }
}

const readSessions = () => ({ pasien: readSession('pasien'), staf: readSession('staf') });

function saveSession(area, user) {
  try {
    if (user) localStorage.setItem(KEY[area], JSON.stringify(user));
    else localStorage.removeItem(KEY[area]);
  } catch {
    // Penyimpanan diblokir: sesi tetap jalan selama halaman terbuka.
  }
}

// Tujuan setelah login: ?lanjut= hanya dipakai jika alamatnya di dalam situs
// ini dan memang boleh dibuka peran tersebut; selain itu ke halaman utama peran.
export function destinationFor(role, next) {
  const safe = typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\');
  if (safe && AREAS[role]?.some((area) => next.startsWith(area))) return next;
  return HOME_BY_ROLE[role];
}

export function AuthProvider({ children }) {
  const [sessions, setSessions] = useState(readSessions);
  const { pathname } = useLocation();
  const area = pathname.startsWith('/admin') ? 'staf' : 'pasien';
  // Landing page dipakai bersama: tampilkan sesi mana pun yang ada.
  const user = sessions[area] ?? (pathname === '/' ? sessions.staf : null);

  const setUser = useCallback((where, next) => {
    saveSession(where, next);
    setSessions((current) => ({ ...current, [where]: next }));
  }, []);

  // Masuk atau keluar di tab lain langsung berlaku di tab ini.
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === null || Object.values(KEY).includes(event.key)) setSessions(readSessions());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const signIn = useCallback((found) => {
    if (found) setUser(isStaff(found) ? 'staf' : 'pasien', found);
    return found;
  }, [setUser]);

// Pasien: login Google. Pengguna baru (belum ada profil NIK & No. HP)
  // diarahkan dulu ke /lengkapi-data.
  const loginGoogle = useCallback(async (demoKind) => {
    const google = await signInWithGoogle(demoKind);
    const payload = google.idToken
      ? { idToken: google.idToken, email: google.email, name: google.name }
      : { uid: google.uid };
    const profile = API
      ? (await api('/pasien/masuk', payload)).profile
      : getProfile(google.uid);
    return signIn({
      role: 'pasien',
      title: 'Pasien',
      uid: google.uid,
      email: google.email,
      photo: google.photo,
      name: profile?.name || google.name,
      needsProfile: !profile,
    });
  }, [signIn]);

  const completeProfile = useCallback(async (data) => {
    if (!user) return;
    if (API) await api('/pasien/profil', data);
    else saveProfile(user.uid, { ...data, email: user.email, joinedAt: new Date().toISOString() });
    setUser('pasien', { ...user, name: data.name, needsProfile: false });
  }, [user, setUser]);
  const loginStaff = useCallback(
    async (identity, password) => {
      const found = await checkStaffLogin(identity, password);
      // akun yang dinonaktifkan admin klinik tidak bisa masuk
      if (found?.inactive) return { inactive: true };
      return signIn(found);
    },
    [signIn],
  );

  // Memperbarui data sesi (mis. nama setelah ubah profil).
  const updateUser = useCallback((patch) => {
    const current = readSession(area);
    if (current) setUser(area, { ...current, ...patch });
  }, [area, setUser]);

  const logout = useCallback(() => {
    if (API) api('/keluar', { area }).catch(() => {});
    setUser(area, null);
    if (area === 'pasien') signOutGoogle().catch(() => {});
  }, [area, setUser]);

  const value = useMemo(
    () => ({ user, loginGoogle, completeProfile, updateUser, loginStaff, logout }),
    [user, loginGoogle, completeProfile, updateUser, loginStaff, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}

// Pembungkus rute.
// - Belum login → ke halaman masuk yang sesuai (pasien atau staf), lalu kembali ke sini.
// - Sudah login tapi perannya tidak diizinkan → tampilkan `denied` bila ada,
//   jika tidak, ke halaman masuk (di sana ada pilihan ganti akun).
export function RequireRole({ roles, login = 'staf', denied, children }) {
  const { user } = useAuth();
  const location = useLocation();
  if (user && roles.includes(user.role)) {
    if (user.needsProfile && location.pathname !== '/lengkapi-data') {
      return <Navigate to="/lengkapi-data" replace />;
    }
    return children;
  }
  if (user && denied) return denied;
  const next = encodeURIComponent(location.pathname + location.search);
  return <Navigate to={`${LOGIN_PATH[login]}?lanjut=${next}`} replace />;
}

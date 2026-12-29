// Login pasien dengan Google lewat Firebase Authentication.
//
// Cara mengaktifkan (sekali saja, oleh pemilik project Firebase kelompok):
// 1. Firebase console -> Authentication -> Sign-in method -> aktifkan Google.
// 2. Project settings -> Your apps -> Web app -> salin konfigurasi.
// 3. Isi di `.env` folder proyek (Docker, lihat DOCKER.md) atau mediq/.env.local (npm run dev).
//    Keduanya jangan di-commit:
//    VITE_FIREBASE_API_KEY=...
//    VITE_FIREBASE_AUTH_DOMAIN=...
//    VITE_FIREBASE_PROJECT_ID=...
//    VITE_FIREBASE_APP_ID=...
// 4. Tambahkan domain situs (mis. localhost) di Authentication -> Settings -> Authorized domains.
//
// Selama konfigurasi belum ada, aplikasi berjalan dalam MODE DEMO: tombol
// "Masuk dengan Google" langsung memakai akun contoh, tanpa ke Google.
// Akun contoh tetap bisa dipilih di halaman login setelah Firebase aktif.

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const firebaseReady = Object.values(config).every(Boolean);

// Akun contoh untuk mode demo.
export const DEMO_GOOGLE_USERS = {
  existing: {
    uid: 'demo-rani',
    name: 'Rani Wulandari',
    email: 'rani.wulandari@contoh.id',
    photo: null,
  },
  newcomer: {
    uid: 'demo-baru',
    name: 'Bima Saputra',
    email: 'bima.saputra@contoh.id',
    photo: null,
  },
};

let authPromise = null;

// Firebase dimuat hanya saat dibutuhkan, supaya halaman lain tetap ringan.
async function getFirebaseAuth() {
  if (!authPromise) {
    authPromise = (async () => {
      const [{ initializeApp }, authModule] = await Promise.all([
        import('firebase/app'),
        import('firebase/auth'),
      ]);
      const app = initializeApp(config);
      return { auth: authModule.getAuth(app), authModule };
    })();
  }
  return authPromise;
}

// Mengembalikan { uid, name, email, photo, idToken } atau melempar error yang sudah diterjemahkan.
// demoKind ('existing' | 'newcomer') = pakai akun contoh, tanpa ke Google.
export async function signInWithGoogle(demoKind) {
  if (demoKind || !firebaseReady) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    return { ...DEMO_GOOGLE_USERS[demoKind ?? 'existing'], idToken: null };
  }
  const { auth, authModule } = await getFirebaseAuth();
  const provider = new authModule.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    const { user } = await authModule.signInWithPopup(auth, provider);
    const idToken = await user.getIdToken();
    return {
      uid: user.uid,
      name: user.displayName || user.email,
      email: user.email,
      photo: user.photoURL,
      idToken,
    };
  } catch (error) {
    throw new Error(translateError(error?.code));
  }
}

export async function signOutGoogle() {
  if (!firebaseReady || !authPromise) return;
  const { auth, authModule } = await getFirebaseAuth();
  await authModule.signOut(auth);
}

function translateError(code) {
  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Jendela login Google ditutup sebelum selesai. Coba lagi.';
    case 'auth/popup-blocked':
      return 'Browser memblokir jendela login. Izinkan pop-up untuk situs ini, lalu coba lagi.';
    case 'auth/network-request-failed':
      return 'Tidak ada koneksi internet. Periksa jaringan, lalu coba lagi.';
    case 'auth/unauthorized-domain':
      return 'Domain ini belum diizinkan di Firebase. Hubungi admin aplikasi.';
    default:
      return 'Login Google gagal. Coba lagi beberapa saat lagi.';
  }
}

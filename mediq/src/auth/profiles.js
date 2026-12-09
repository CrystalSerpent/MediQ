// Profil pasien (NIK, No. HP, nama) per akun Google. DEMO: disimpan di
// localStorage browser ini. Nanti: GET/PUT /pasien/profil di backend.
const KEY = 'mediq.profil';

const SEED = {
  'demo-rani': {
    name: 'Rani Wulandari',
    nik: '3273015204900002',
    phone: '081234567890',
    email: 'rani.wulandari@contoh.id',
    joinedAt: '2026-03-02T09:00:00.000Z',
  },
};

function readAll() {
  try {
    return { ...SEED, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return { ...SEED };
  }
}

export function getProfile(uid) {
  return readAll()[uid] ?? null;
}

export function saveProfile(uid, profile) {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) || '{}');
    all[uid] = { ...(readAll()[uid] || {}), ...profile };
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // Penyimpanan diblokir: profil hanya bertahan selama halaman terbuka.
  }
}

export function removeProfile(uid) {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) || '{}');
    delete all[uid];
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // abaikan
  }
}

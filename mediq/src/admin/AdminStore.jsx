import { createContext, useContext, useMemo, useReducer } from 'react';
import {
  DAYS, DEFAULT_QUOTA, DOCTORS, INITIAL_HISTORY, INITIAL_QUEUE, INITIAL_QUOTA, INITIAL_SCHEDULE, POLI, STAFF_NAME, bookingCode, fmtSlot, localISO, nowDate,
} from './data.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { API, api } from '../server/api.js';
import ServerErrorDialog from '../server/ServerErrorDialog.jsx';
import { useServerState } from '../server/useServerState.js';

// Data admin. Tersambung ke server: ServerAdminProvider, setiap aksi dikirim ke
// POST /api/admin/aksi dan aturannya diperiksa PHP. Tanpa server: reducer di bawah,
// data contoh di memori dengan aksi yang sama.

const AdminContext = createContext(null);

export const ACTIVE = ['menunggu', 'dipanggil', 'dilewati'];
export const pad = (n) => String(n).padStart(3, '0');
export const ticket = (entry) => `${entry.poli}-${pad(entry.number)}`;
export { fmtSlot };

// Poli & dokter disimpan di state (bisa ditambah/diubah admin klinik), jadi
// pencariannya lewat useAdmin(): poliOf, doctorOf, doctorOfPoli.
const findPoli = (list, code) => list.find((p) => p.code === code);
const findDoctor = (list, id) => list.find((d) => d.id === id);
// Dokter yang melayani antrean poli hari ini: dokter aktif yang praktik hari ini,
// atau (kalau semua libur) dokter aktif pertama di poli itu.
const findDoctorOfPoli = (list, schedule, code) => {
  const active = list.filter((d) => d.poli === code && d.active);
  return active.find((d) => schedule[d.id]?.[todayKey()]) ?? active[0];
};
export const EMPTY_WEEK = Object.fromEntries(DAYS.map((d) => [d.key, null]));

const DAY_KEYS = ['minggu', 'senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu'];
export const todayKey = () => DAY_KEYS[nowDate().getDay()];

let seq = 0;
const nextId = (prefix) => `${prefix}-${Date.now()}-${(seq += 1)}`;

const logEntry = (by, doctorId, field, from, to, reason = '') => ({
  id: nextId('h'), at: new Date().toISOString(), doctorId, field, from, to, reason, by,
});

const slugify = (name) => name.toLowerCase()
  .replace(/^(drg?|dr)\.?\s+/, '')
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '')
  .slice(0, 24) || 'dokter';

function updateCurrent(queue, poli, change) {
  return queue.map((e) => (e.poli === poli && e.status === 'dipanggil' ? { ...e, ...change(e) } : e));
}

function reducer(state, action) {
  const { queue } = state;
  switch (action.type) {
    case 'CALL_NEXT': {
      if (queue.some((e) => e.poli === action.poli && e.status === 'dipanggil')) return state;
      const next = queue
        .filter((e) => e.poli === action.poli && e.status === 'menunggu')
        .sort((a, b) => a.number - b.number)[0];
      if (!next) return state;
      return { ...state, queue: queue.map((e) => (e.id === next.id ? { ...e, status: 'dipanggil', recalls: 0 } : e)) };
    }
    case 'RECALL':
      return { ...state, queue: updateCurrent(queue, action.poli, (e) => ({ recalls: e.recalls + 1 })) };
    case 'SKIP':
      return { ...state, queue: updateCurrent(queue, action.poli, () => ({ status: 'dilewati' })) };
    case 'FINISH':
      return { ...state, queue: updateCurrent(queue, action.poli, () => ({ status: 'selesai' })) };
    case 'CALL_BACK': {
      const target = queue.find((e) => e.id === action.id);
      if (!target || target.status !== 'dilewati') return state;
      if (queue.some((e) => e.poli === target.poli && e.status === 'dipanggil')) return state;
      return { ...state, queue: queue.map((e) => (e.id === action.id ? { ...e, status: 'dipanggil', recalls: 0 } : e)) };
    }
    case 'CANCEL':
      return { ...state, queue: queue.map((e) => (e.id === action.id && e.status === 'menunggu' ? { ...e, status: 'batal' } : e)) };
    case 'CHECK_IN':
      return { ...state, queue: queue.map((e) => (e.id === action.id && e.status === 'menunggu' ? { ...e, checkedIn: true } : e)) };
    case 'SAVE_RECORD': {
      const { id, diagnosis, notes, medicines } = action;
      return {
        ...state,
        records: { ...state.records, [id]: { diagnosis, notes, medicines } },
        queue: queue.map((e) => (e.id === id ? { ...e, hasRecord: true } : e)),
      };
    }
    case 'ADD_WALKIN': {
      const { poli, name, nik } = action;
      const number = Math.max(0, ...queue.filter((e) => e.poli === poli).map((e) => e.number)) + 1;
      const now = new Date();
      const takenAt = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      return {
        ...state,
        queue: [...queue, { id: `${poli}-${number}`, poli, number, code: bookingCode(localISO(), poli, number), name, nik, source: 'walk-in', checkedIn: true, takenAt, status: 'menunggu', recalls: 0 }],
      };
    }
    case 'UPDATE_SCHEDULE': {
      const { doctorId, week, reason } = action;
      const before = state.schedule[doctorId];
      const at = new Date().toISOString();
      const entries = DAYS
        .filter((d) => fmtSlot(before[d.key]) !== fmtSlot(week[d.key]))
        .map((d) => ({
          id: nextId('h'), at, doctorId, field: `Jadwal ${d.label}`,
          from: fmtSlot(before[d.key]), to: fmtSlot(week[d.key]), reason, by: action.by,
        }));
      if (!entries.length) return state;
      return {
        ...state,
        schedule: { ...state.schedule, [doctorId]: week },
        history: [...entries.reverse(), ...state.history],
      };
    }
    case 'ADD_DOCTOR': {
      const { name, spec, poli } = action;
      const base = slugify(name);
      let id = base;
      for (let i = 2; state.doctors.some((d) => d.id === id); i += 1) id = `${base}-${i}`;
      return {
        ...state,
        doctors: [...state.doctors, { id, name, spec, poli, active: true }],
        // dokter baru belum punya jam praktik: semua hari libur sampai jadwalnya diisi
        schedule: { ...state.schedule, [id]: EMPTY_WEEK },
        quota: { ...state.quota, [id]: DEFAULT_QUOTA },
        history: [logEntry(action.by, id, 'Data dokter', '—', `Ditambahkan ke ${findPoli(state.poli, poli).name}`), ...state.history],
      };
    }
    case 'UPDATE_DOCTOR': {
      const { id, name, spec, poli } = action;
      const before = findDoctor(state.doctors, id);
      if (!before) return state;
      const log = [];
      if (before.name !== name) log.push(logEntry(action.by, id, 'Nama dokter', before.name, name));
      if (before.poli !== poli) {
        log.push(logEntry(action.by, id, 'Poli', findPoli(state.poli, before.poli).name, findPoli(state.poli, poli).name));
      }
      if (!log.length && before.spec === spec) return state;
      return {
        ...state,
        doctors: state.doctors.map((d) => (d.id === id ? { ...d, name, spec, poli } : d)),
        history: [...log, ...state.history],
      };
    }
    case 'SET_DOCTOR_ACTIVE': {
      const { id, active, reason } = action;
      const before = findDoctor(state.doctors, id);
      if (!before || before.active === active) return state;
      return {
        ...state,
        doctors: state.doctors.map((d) => (d.id === id ? { ...d, active } : d)),
        history: [logEntry(action.by, id, 'Status dokter', before.active ? 'Aktif' : 'Nonaktif', active ? 'Aktif' : 'Nonaktif', reason), ...state.history],
      };
    }
    case 'ADD_POLI':
      return { ...state, poli: [...state.poli, { ...action.poli, active: true }] };
    case 'UPDATE_POLI':
      return { ...state, poli: state.poli.map((p) => (p.code === action.code ? { ...p, ...action.patch } : p)) };
    case 'UPDATE_QUOTA': {
      const { doctorId, quota, reason } = action;
      const from = state.quota[doctorId];
      if (from === quota) return state;
      return {
        ...state,
        quota: { ...state.quota, [doctorId]: quota },
        history: [{
          id: nextId('h'), at: new Date().toISOString(), doctorId, field: 'Kuota harian',
          from: String(from), to: String(quota), reason, by: action.by,
        }, ...state.history],
      };
    }
    default:
      return state;
  }
}

const initialState = () => ({
  today: localISO(),
  poli: POLI,
  doctors: DOCTORS,
  queue: INITIAL_QUEUE,
  schedule: INITIAL_SCHEDULE,
  quota: INITIAL_QUOTA,
  history: INITIAL_HISTORY,
});

// Fungsi pencarian yang dipakai semua halaman admin.
function buildValue(state, dispatch) {
  const poliOf = (code) => findPoli(state.poli, code);
  const doctorOf = (id) => findDoctor(state.doctors, id);
  const doctorOfPoli = (code) => findDoctorOfPoli(state.doctors, state.schedule, code);
  // kuota terpakai = semua nomor hari ini kecuali yang batal
  // nomor yang diambil hari ini; 0 bila dokter itu tidak jaga hari ini
  const used = (doctorId) => {
    const { poli } = doctorOf(doctorId);
    if (doctorOfPoli(poli)?.id !== doctorId) return 0;
    return state.queue.filter((e) => e.poli === poli && e.status !== 'batal').length;
  };
  // antrean yang masih berjalan hari ini di satu poli (menunggu/dipanggil/dilewati)
  const activeInPoli = (code) => state.queue.filter((e) => e.poli === code && ACTIVE.includes(e.status)).length;
  return {
    state, dispatch, used, poliOf, doctorOf, doctorOfPoli, activeInPoli,
    activePoli: state.poli.filter((p) => p.active),
    activeDoctors: state.doctors.filter((d) => d.active),
  };
}

// Isi formulir rekam medis: { doctor, complaint, record, previous }.
const loadRecord = (id) => api(`/admin/rekam?id=${encodeURIComponent(id)}`);

// dispatch(aksi) → Promise: hasilnya kosong (null) bila aksi ditolak.
function ServerAdminProvider({ children }) {
  const { logout } = useAuth();
  const { state, send, error, clearError } = useServerState('/admin', '/admin/aksi', logout);
  const value = useMemo(() => state && { ...buildValue(state, send), loadRecord }, [state, send]);
  if (!value) return <p className="adm-empty" role="status">Memuat data…</p>;
  return (
    <AdminContext.Provider value={value}>
      {children}
      <ServerErrorDialog message={error} onClose={clearError} />
    </AdminContext.Provider>
  );
}

function DemoAdminProvider({ by = STAFF_NAME, children }) {
  const [state, rawDispatch] = useReducer(reducer, undefined, initialState);
  const value = useMemo(() => {
    const base = buildValue(state, async (action) => {
      rawDispatch({ ...action, by });
      return {};
    });
    return {
      ...base,
      loadRecord: async (id) => ({
        doctor: base.doctorOfPoli(state.queue.find((e) => e.id === id).poli)?.name ?? '',
        complaint: '',
        record: state.records?.[id] ?? null,
        previous: [],
      }),
    };
  }, [state, by]);
  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}

// `by` = nama staf yang sedang login; dicatat di riwayat perubahan (di server: dari sesi).
export const AdminProvider = API ? ServerAdminProvider : DemoAdminProvider;

export function useAdmin() {
  const value = useContext(AdminContext);
  if (!value) throw new Error('useAdmin harus dipakai di dalam <AdminProvider>');
  return value;
}

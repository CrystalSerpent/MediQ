import { createContext, useContext, useMemo, useReducer } from 'react';
import {
  DAYS, DOCTORS, INITIAL_HISTORY, INITIAL_QUEUE, INITIAL_QUOTA, INITIAL_SCHEDULE, POLI, STAFF_NAME,
} from './data.js';

// Penyimpanan data admin (sementara di memori). Setiap aksi di sini kelak
// menjadi satu panggilan API: POST /antrean/panggil, PATCH /jadwal/:dokter, dst.

const AdminContext = createContext(null);

export const ACTIVE = ['menunggu', 'dipanggil', 'dilewati'];
export const pad = (n) => String(n).padStart(3, '0');
export const ticket = (entry) => `${entry.poli}-${pad(entry.number)}`;
export const fmtTime = (t) => t.replace(':', '.');
export const fmtSlot = (s) => (s ? `${fmtTime(s.start)}–${fmtTime(s.end)}` : 'Libur');
export const poliOf = (code) => POLI.find((p) => p.code === code);
export const doctorOf = (id) => DOCTORS.find((d) => d.id === id);
export const doctorOfPoli = (code) => DOCTORS.find((d) => d.poli === code);

const DAY_KEYS = ['minggu', 'senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu'];
export const todayKey = () => DAY_KEYS[new Date().getDay()];

let seq = 0;
const nextId = (prefix) => `${prefix}-${Date.now()}-${(seq += 1)}`;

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
    case 'ADD_WALKIN': {
      const { poli, name, nik } = action;
      const number = Math.max(0, ...queue.filter((e) => e.poli === poli).map((e) => e.number)) + 1;
      const now = new Date();
      const takenAt = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      return {
        ...state,
        queue: [...queue, { id: `${poli}-${number}`, poli, number, name, nik, source: 'walk-in', takenAt, status: 'menunggu', recalls: 0 }],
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
          from: fmtSlot(before[d.key]), to: fmtSlot(week[d.key]), reason, by: STAFF_NAME,
        }));
      if (!entries.length) return state;
      return {
        ...state,
        schedule: { ...state.schedule, [doctorId]: week },
        history: [...entries.reverse(), ...state.history],
      };
    }
    case 'UPDATE_QUOTA': {
      const { doctorId, quota, reason } = action;
      const from = state.quota[doctorId];
      if (from === quota) return state;
      return {
        ...state,
        quota: { ...state.quota, [doctorId]: quota },
        history: [{
          id: nextId('h'), at: new Date().toISOString(), doctorId, field: 'Kuota harian',
          from: String(from), to: String(quota), reason, by: STAFF_NAME,
        }, ...state.history],
      };
    }
    default:
      return state;
  }
}

const initialState = () => ({
  queue: INITIAL_QUEUE,
  schedule: INITIAL_SCHEDULE,
  quota: INITIAL_QUOTA,
  history: INITIAL_HISTORY,
});

export function AdminProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, initialState);
  const value = useMemo(() => {
    // kuota terpakai = semua nomor hari ini kecuali yang batal
    const used = (doctorId) => {
      const poli = doctorOf(doctorId).poli;
      return state.queue.filter((e) => e.poli === poli && e.status !== 'batal').length;
    };
    return { state, dispatch, used };
  }, [state]);
  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}

export function useAdmin() {
  const value = useContext(AdminContext);
  if (!value) throw new Error('useAdmin harus dipakai di dalam <AdminProvider>');
  return value;
}

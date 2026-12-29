import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useAuth } from '../auth/AuthContext.jsx';
import { getProfile, removeProfile, saveProfile } from '../auth/profiles.js';
import { API, api } from '../server/api.js';
import ServerErrorDialog from '../server/ServerErrorDialog.jsx';
import { useServerState } from '../server/useServerState.js';
import { BOOKING_STATUS, bookingCode, seedFor, ticketId, usedOn } from './data.js';

// State portal pasien (antrean, keluarga, notifikasi, profil).
// Tersambung ke server: ServerPatientProvider, setiap aksi ke POST /api/pasien/aksi.
// Tanpa server: reducer di bawah, disimpan di sessionStorage per akun.
const PatientContext = createContext(null);
const keyFor = (uid) => `mediq.pasien.${uid}`;

function load(user) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(keyFor(user.uid)));
    if (saved) return saved;
  } catch {
    // abaikan, pakai data awal
  }
  return seedFor(user);
}

export const isActive = (b) => BOOKING_STATUS[b.status].active;

function reducer(state, action) {
  switch (action.type) {
    case 'ADD_BOOKING':
      return { ...state, bookings: [action.booking, ...state.bookings] };
    case 'CANCEL_BOOKING':
      return {
        ...state,
        bookings: state.bookings.map((b) => (b.key === action.key ? { ...b, status: 'batal', cancelReason: 'Dibatalkan oleh pasien' } : b)),
      };
    case 'KEEP_BOOKING':
      return {
        ...state,
        bookings: state.bookings.map((b) => (b.key === action.key ? { ...b, status: 'checkin' } : b)),
      };
    case 'MARK_READ':
      return { ...state, notifications: state.notifications.map((n) => (n.id === action.id ? { ...n, unread: false } : n)) };
    case 'MARK_ALL_READ':
      return { ...state, notifications: state.notifications.map((n) => ({ ...n, unread: false })) };
    case 'RENAME_SELF':
      return {
        ...state,
        family: state.family.map((f) => (f.id === 'self' ? { ...f, name: action.name } : f)),
        bookings: state.bookings.map((b) => (b.patientId === 'self' ? { ...b, patientName: action.name } : b)),
      };
    default:
      return state;
  }
}

// Nilai yang sama untuk kedua mode. `actions`: dispatch, createBooking, saveMe, deactivate, removeAccount.
const buildValue = (state, actions) => ({
  ...state,
  ...actions,
  unreadCount: state.notifications.filter((n) => n.unread).length,
  bookingByKey: (key) => state.bookings.find((b) => b.key === key),
  // Aturan README: satu pasien hanya boleh punya satu antrean aktif per hari.
  activeOn: (patientId, date) => state.bookings.find((b) => b.patientId === patientId && b.date === date && isActive(b)),
});

function ServerPatientProvider({ children }) {
  const { logout, updateUser } = useAuth();
  const { state, busy, send, error, clearError } = useServerState('/pasien', '/pasien/aksi', logout);

  // Akun tanpa data pasien (NIK belum diisi) → /lengkapi-data.
  const incomplete = Boolean(state && !state.profile);
  useEffect(() => { if (incomplete) updateUser({ needsProfile: true }); }, [incomplete, updateUser]);

  const value = useMemo(() => state && buildValue(state, {
    busy,
    dispatch: ({ key, ...action }) => send({ ...action, code: state.bookings.find((b) => b.key === key)?.code }),
    createBooking: async ({ type, ...draft }) => (await send({ ...draft, type: 'ADD_BOOKING', patientType: type }))?.booking,
    // Melempar error bila ditolak; halaman profil yang menampilkan pesannya.
    saveMe: async (profile) => {
      await api('/pasien/profil', profile);
      updateUser({ name: profile.name });
    },
    deactivate: () => api('/pasien/nonaktif', {}),
    removeAccount: () => api('/pasien/hapus', {}),
  }), [state, busy, send, updateUser]);

  if (!value || incomplete) return <p className="pt-empty" role="status">Memuat data…</p>;
  return (
    <PatientContext.Provider value={value}>
      {children}
      <ServerErrorDialog message={error} onClose={clearError} />
    </PatientContext.Provider>
  );
}

function DemoPatientProvider({ children }) {
  const { user, updateUser } = useAuth();
  const [profile, setProfile] = useState(() => getProfile(user.uid) ?? {});
  const [state, dispatch] = useReducer(reducer, user, load);

  useEffect(() => {
    try {
      sessionStorage.setItem(keyFor(user.uid), JSON.stringify(state));
    } catch {
      // penyimpanan diblokir: data hanya bertahan selama halaman terbuka
    }
  }, [state, user.uid]);

  const stateRef = useRef(state);
  stateRef.current = state;

  // Nomor = yang sudah diambil pasien lain (data contoh) + antrean di akun ini + 1.
  const createBooking = useCallback(async (draft) => {
    const { poli, date } = draft;
    const taken = stateRef.current.bookings.filter((b) => b.poli === poli && b.date === date).length;
    const number = usedOn(poli, date) + taken + 1;
    const booking = {
      ...draft,
      key: `${date}-${ticketId(poli, number)}`,
      id: ticketId(poli, number),
      number,
      code: bookingCode(date, poli, number),
      status: 'checkin',
      createdAt: new Date().toISOString(),
    };
    dispatch({ type: 'ADD_BOOKING', booking });
    return booking;
  }, []);

  const value = useMemo(() => buildValue({ ...state, profile }, {
    busy: false,
    dispatch,
    createBooking,
    saveMe: async (next) => {
      saveProfile(user.uid, next);
      updateUser({ name: next.name });
      dispatch({ type: 'RENAME_SELF', name: next.name });
      setProfile(next);
    },
    deactivate: async () => {},
    removeAccount: async () => {
      removeProfile(user.uid);
      clearPatientData(user.uid);
    },
  }), [state, profile, createBooking, updateUser, user.uid]);

  return <PatientContext.Provider value={value}>{children}</PatientContext.Provider>;
}

export const PatientProvider = API ? ServerPatientProvider : DemoPatientProvider;

export function usePatient() {
  return useContext(PatientContext);
}

function clearPatientData(uid) {
  try {
    sessionStorage.removeItem(keyFor(uid));
  } catch {
    // abaikan
  }
}

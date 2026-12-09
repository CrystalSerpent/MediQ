import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef } from 'react';
import { useAuth } from '../auth/AuthContext.jsx';
import { BOOKING_STATUS, bookingCode, seedFor, ticketId, usedOn } from './data.js';

// State portal pasien (antrean, keluarga, notifikasi). DEMO: disimpan di
// sessionStorage per akun. Setiap aksi di reducer = calon endpoint API:
//   ADD_BOOKING    → POST /antrean            CANCEL_BOOKING → POST /antrean/{id}/batal
//   KEEP_BOOKING   → POST /antrean/{id}/tetap  MARK_READ / MARK_ALL_READ → PATCH /notifikasi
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

export function PatientProvider({ children }) {
  const { user } = useAuth();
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
  const createBooking = useCallback((draft) => {
    const { poli, date } = draft;
    const taken = stateRef.current.bookings.filter((b) => b.poli === poli && b.date === date).length;
    const number = usedOn(poli, date) + taken + 1;
    const booking = {
      ...draft,
      key: `${date}-${ticketId(poli, number)}`,
      id: ticketId(poli, number),
      number,
      code: bookingCode(date, number),
      status: 'checkin',
      createdAt: new Date().toISOString(),
    };
    dispatch({ type: 'ADD_BOOKING', booking });
    return booking;
  }, []);

  const value = useMemo(() => ({
    ...state,
    dispatch,
    createBooking,
    unreadCount: state.notifications.filter((n) => n.unread).length,
    bookingByKey: (key) => state.bookings.find((b) => b.key === key),
    // Aturan README: satu pasien hanya boleh punya satu antrean aktif per hari.
    activeOn: (patientId, date) => state.bookings.find((b) => b.patientId === patientId && b.date === date && isActive(b)),
  }), [state, createBooking]);

  return <PatientContext.Provider value={value}>{children}</PatientContext.Provider>;
}

export function usePatient() {
  return useContext(PatientContext);
}

export function clearPatientData(uid) {
  try {
    sessionStorage.removeItem(keyFor(uid));
  } catch {
    // abaikan
  }
}

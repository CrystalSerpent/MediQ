// Akun pasien untuk admin klinik: lewat API bila tersambung ke server,
// selain itu akun contoh yang hanya berubah sampai halaman dimuat ulang.
import { API, api } from '../server/api.js';
import { DEMO_GOOGLE_USERS } from './firebase.js';

export const PATIENT_LIMIT = 50; // batas daftarPasien() di backend/aksi.php

let demo = Object.values(DEMO_GOOGLE_USERS).map((u) => ({ id: u.uid, name: u.name, email: u.email, phone: '', active: true }));

// → [{ id, name, email, phone, active }], akun terbaru dulu
export async function listPatients(search = '') {
  const q = search.trim();
  if (API) return api(`/admin/pasien${q ? `?cari=${encodeURIComponent(q)}` : ''}`);
  return demo.filter((p) => `${p.name} ${p.email}`.toLowerCase().includes(q.toLowerCase()));
}

export async function setPatientActive(id, active) {
  if (API) return api('/admin/pasien/status', { id, active });
  demo = demo.map((p) => (p.id === id ? { ...p, active } : p));
  return { ok: true };
}

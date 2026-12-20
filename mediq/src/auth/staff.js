// Akun staf: lewat API bila tersambung ke server, selain itu akun demo di browser.
import { API, api } from '../server/api.js';
import * as demo from './demoAccounts.js';

// → user, null (salah), atau { inactive: true }
export async function checkStaffLogin(identity, password) {
  if (!API) return demo.checkStaffLogin(identity, password);
  try {
    return await api('/staf/masuk', { identity, password });
  } catch (error) {
    if (error.kode === 'LOGIN_SALAH') return null;
    if (error.kode === 'AKUN_NONAKTIF') return { inactive: true };
    throw error;
  }
}

export const listStaff = async () => (API ? api('/staf') : demo.listStaff());

// → { password } atau { error: { kolom: pesan } }
export async function addStaff(data) {
  if (!API) return demo.addStaff(data);
  try {
    return await api('/staf/tambah', data);
  } catch (error) {
    const key = { USERNAME_TERPAKAI: 'username', EMAIL_TERPAKAI: 'email' }[error.kode] ?? 'name';
    return { error: { [key]: error.message } };
  }
}

export const setStaffActive = async (username, active) => (
  API ? api('/staf/status', { username, active }) : demo.setStaffActive(username, active)
);

export const resetStaffPassword = async (username) => (
  API ? (await api('/staf/reset', { username })).password : demo.resetStaffPassword(username)
);

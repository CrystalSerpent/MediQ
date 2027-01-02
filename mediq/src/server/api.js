// Panggilan ke API PHP (/api/...). Aktif bila website dibangun dengan VITE_API=1
// (lihat Dockerfile). Tanpa itu website berjalan dengan data contoh di browser.
export const API = import.meta.env.VITE_API === '1';

export class ApiError extends Error {
  constructor(kode, pesan, status = 0) {
    super(pesan);
    this.kode = kode;
    this.status = status;
  }
}

// Server/basis data tidak bisa dihubungi: ditampilkan satu layar penuh oleh DataGate.
export const isDown = (error) => ['DATABASE_MATI', 'SERVER_MATI'].includes(error?.kode);

const downListeners = new Set();
export const onDown = (fn) => { downListeners.add(fn); return () => downListeners.delete(fn); };

// api('/data') → GET; api('/admin/aksi', {...}) → POST JSON.
export async function api(path, body, retried = false) {
  let res;
  let data = null;
try {
    res = await fetch(`/api${path}`, {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    const error = new ApiError('SERVER_MATI', 'Website tidak bisa terhubung ke server.');
    downListeners.forEach((fn) => fn(error));
    throw error;
  }
  try {
    data = await res.json();
  } catch {
    const error = new ApiError('RESPON_TIDAK_VALID', 'Respons server tidak valid.', res.status);
    throw error;
  }
  if (res.ok) return data;
  // Login di tab lain mengganti cookie sesi. Permintaan yang sedang berjalan bisa
  // masih membawa cookie lama, jadi dicoba sekali lagi sebelum dianggap keluar.
  if (res.status === 401 && !retried) {
    await new Promise((resolve) => { setTimeout(resolve, 400); });
    return api(path, body, true);
  }
  const error = new ApiError(data?.kode ?? 'GALAT_SERVER', data?.pesan ?? 'Terjadi kesalahan di server.', res.status);
  if (isDown(error)) downListeners.forEach((fn) => fn(error));
  throw error;
}

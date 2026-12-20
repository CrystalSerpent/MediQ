import { useCallback, useEffect, useRef, useState } from 'react';
import { api, isDown } from './api.js';
import { useDataVersion } from './DataGate.jsx';

// State yang sumbernya server: dibaca dari `readPath`, diubah lewat `writePath`,
// dan server selalu membalas dengan keadaan terbaru.
// `send(body)` → balasan server, atau null bila ditolak (pesannya ada di `error`).
export function useServerState(readPath, writePath, onExpired) {
  const [state, setState] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { version, refresh } = useDataVersion();
  const sent = useRef(0);
  const applied = useRef(0);
  const pending = useRef(false);
  const expired = useRef(onExpired);
  expired.current = onExpired;

  // Balasan lama yang datang terlambat tidak boleh menimpa yang lebih baru.
  const request = useCallback(async (path, body) => {
    sent.current += 1;
    const turn = sent.current;
    const data = await api(path, body);
    if (turn > applied.current) {
      applied.current = turn;
      setState(data);
    }
    return data;
  }, []);

  const load = useCallback(async () => {
    try {
      await request(readPath);
    } catch (e) {
      if (e.status === 401) expired.current();
      // gangguan lain dicoba lagi di pembaruan berikutnya
    }
  }, [request, readPath]);

  // Dimuat ulang setiap DataGate mendapat data baru, jadi perubahan dari
  // pengguna lain ikut tampil.
  useEffect(() => { load(); }, [load, version]);

  const send = useCallback(async (body) => {
    if (pending.current) return null; // klik ganda
    pending.current = true;
    setBusy(true);
    try {
      const data = await request(writePath, body);
      refresh();
      return data;
    } catch (e) {
      if (e.status === 401) expired.current();
      else if (!isDown(e)) { setError(e.message); load(); }
      return null;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }, [request, writePath, refresh, load]);

  return { state, busy, send, error, clearError: useCallback(() => setError(''), []) };
}

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { applyServerData } from '../admin/data.js';
import { API, api, onDown } from './api.js';
import './DataGate.css';

const REFRESH_MS = 5000;
const DataContext = createContext({ version: 0, refresh: () => {} });
export const useDataVersion = () => useContext(DataContext);

// Website baru tampil setelah datanya berhasil diambil dari basis data, dan diganti
// layar galat selama basis data tidak bisa dihubungi. Dicek ulang otomatis.
function ServerGate({ render }) {
  const [version, setVersion] = useState(0);
  const [error, setError] = useState(null);
  const alive = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const data = await api('/data');
      if (!alive.current) return;
      applyServerData(data);
      setError(null);
      setVersion((v) => v + 1);
    } catch (e) {
      if (alive.current) setError(e);
    }
  }, []);

  useEffect(() => {
    alive.current = true;
    let timer;
    const loop = async () => {
      await refresh();
      if (alive.current) timer = setTimeout(loop, REFRESH_MS);
    };
    loop();
    const off = onDown(setError);
    return () => { alive.current = false; clearTimeout(timer); off(); };
  }, [refresh]);

  const value = useMemo(() => ({ version, refresh }), [version, refresh]);

  if (error) return <DownScreen error={error} />;
  if (!version) return <p className="gate gate--wait" role="status">Memuat data klinik…</p>;
  return <DataContext.Provider value={value}>{render()}</DataContext.Provider>;
}

function DownScreen({ error }) {
  const database = error.kode === 'DATABASE_MATI';
  return (
    <main className="gate">
      <div className="gate__box" role="alert">
        <span className="brand">
          <span className="brand__mark" aria-hidden="true">M</span>
          <span className="brand__name">MediQ</span>
        </span>
        <h1>{database ? 'Tidak bisa terhubung ke basis data' : 'Tidak bisa terhubung ke server'}</h1>
        <p>
          Data poli, jadwal, dan antrean belum bisa ditampilkan. Halaman ini mencoba lagi
          otomatis dan terbuka sendiri begitu layanan kembali.
        </p>
        <p className="gate__code">Kode: {error.kode}</p>
      </div>
    </main>
  );
}

export default function DataGate({ render }) {
  return API ? <ServerGate render={render} /> : render();
}

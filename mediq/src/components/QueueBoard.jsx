import { useEffect, useRef, useState } from 'react';
import { ticket } from '../admin/AdminStore.jsx';
import { INITIAL_QUEUE } from '../admin/data.js';
import { activePoli, doctorOfPoli, fmtLong, slotOf, todayISO } from '../patient/data.js';
import { API } from '../server/api.js';
import { useDataVersion } from '../server/DataGate.jsx';
import './QueueBoard.css';

// Papan antrean di landing page: seperti layar TV ruang tunggu, tetapi bisa dibuka
// siapa saja dari rumah tanpa login. Hanya nomor, tanpa nama pasien.

const NEXT_SHOWN = 3;

function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  const pad = (n) => String(n).padStart(2, '0');
  return <strong>{pad(now.getHours())}.{pad(now.getMinutes())}</strong>;
}

function PoliColumn({ poli }) {
  const queue = INITIAL_QUEUE.filter((e) => e.poli === poli.code).sort((a, b) => a.number - b.number);
  const calling = queue.find((e) => e.status === 'dipanggil');
  const waiting = queue.filter((e) => e.status === 'menunggu');
  const skipped = queue.filter((e) => e.status === 'dilewati');
  const open = Boolean(slotOf(poli.code, todayISO()));
  const number = calling ? ticket(calling) : null;
  // Kedip hanya saat nomornya berganti, bukan saat halaman baru dibuka.
  const first = useRef(number);
  const changed = number !== first.current;
  if (changed) first.current = undefined;

  let rest = 'Tidak ada yang menunggu';
  if (waiting.length) rest = `${waiting.length} orang menunggu`;
  else if (!open && !calling) rest = 'Tidak ada praktik hari ini';

  return (
    <li className="board__poli">
      <div className="board__head">
        <h3>{poli.name}</h3>
        <p>{poli.room}</p>
        {open && <p>{doctorOfPoli(poli.code).name}</p>}
      </div>
      <div className="board__call">
        <p className="board__label">Sedang dipanggil</p>
        <p key={number} className={`board__number${changed && number ? ' is-new' : ''}`}>
          {number ?? <><span aria-hidden="true">–</span><span className="visually-hidden">Belum ada</span></>}
        </p>
      </div>
      <div className="board__next">
        <p className="board__rest">{rest}</p>
        {waiting.length > 0 && <p>Berikutnya: {waiting.slice(0, NEXT_SHOWN).map(ticket).join(', ')}</p>}
        {skipped.length > 0 && <p>Dilewati: {skipped.map(ticket).join(', ')}</p>}
      </div>
    </li>
  );
}

export default function QueueBoard() {
  useDataVersion(); // dirender ulang setiap data terbaru masuk
  return (
    <section className="section" id="papan-antrean" aria-labelledby="judul-papan">
      <div className="container">
        <header className="section__head">
          <h2 className="section__title" id="judul-papan">Antrean yang sedang berjalan</h2>
          <p className="section__intro">
            Lihat nomor yang sedang dipanggil di tiap poli, tanpa perlu login. Kamu juga bisa mengeceknya untuk keluarga yang sedang antre.
          </p>
        </header>

        <div className="board">
          <p className="board__bar">
            <span>{fmtLong(todayISO())}</span>
            <Clock />
          </p>
          <ul className="board__grid">
            {activePoli().map((p) => <PoliColumn key={p.code} poli={p} />)}
          </ul>
        </div>
        <p className="section__note">
          {API
            ? 'Nomor diperbarui otomatis setiap beberapa detik.'
            : 'Nomor di atas masih contoh, belum terhubung ke klinik.'}
        </p>
      </div>
    </section>
  );
}

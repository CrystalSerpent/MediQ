import { Link } from 'react-router-dom';
import StatusChip from './StatusChip.jsx';
import { activePoli, availability, doctorOfPoli, fmtSlot, todayISO } from '../patient/data.js';
import { API } from '../server/api.js';
import './Schedule.css';

// Baris jadwal hari ini. tone: 'ok' (tersedia), 'warn' (hampir penuh), 'off' (penuh/libur).
function rowOf(p) {
  const today = todayISO();
  const a = availability(p.code, today);
  const quota = !a.slot ? { tone: 'off', label: a.reason === 'Klinik tutup' ? 'Tutup' : 'Libur' }
    : !a.open ? { tone: 'off', label: 'Penuh', left: 0, total: a.total }
      : { ...(a.left <= Math.ceil(a.total * 0.2) ? { tone: 'warn', label: 'Hampir penuh' } : { tone: 'ok', label: 'Tersedia' }), left: a.left, total: a.total };
  return {
    code: p.code,
    poli: p.name,
    doctor: doctorOfPoli(p.code, today).name,
    hours: a.slot ? fmtSlot(a.slot) : 'Libur hari ini',
    quota,
    closedReason: a.reason,
  };
}

export default function Schedule() {
  return (
    <section className="section" id="poli-dokter" aria-labelledby="judul-poli">
      <div className="container">
        <header className="section__head">
          <h2 className="section__title" id="judul-poli">Poli &amp; dokter hari ini</h2>
          <p className="section__intro">
            Pilih poli yang kuotanya masih tersedia. Pendaftaran ditutup saat kuota habis atau dokter libur.
          </p>
        </header>

        <table className="schedule">
          <caption className="visually-hidden">Jadwal poli dan dokter hari ini</caption>
          <thead>
            <tr>
              <th scope="col">Poli</th>
              <th scope="col">Dokter</th>
              <th scope="col">Jam praktik</th>
              <th scope="col">Kuota</th>
              <th scope="col"><span className="visually-hidden">Aksi</span></th>
            </tr>
          </thead>
          <tbody>
            {activePoli().map(rowOf).map((row) => (
              <tr key={row.code}>
                <th scope="row" data-label="Poli">
                  <span className="schedule__code">{row.code}</span>{row.poli}
                </th>
                <td data-label="Dokter">{row.doctor}</td>
                <td data-label="Jam praktik">{row.hours}</td>
                <td data-label="Kuota">
                  <StatusChip tone={row.quota.tone}>{row.quota.label}</StatusChip>{' '}
                  {row.quota.total ? `${row.quota.left} dari ${row.quota.total}` : '—'}
                </td>
                <td>
                  {row.closedReason
                    ? <span className="schedule__closed">{row.closedReason}</span>
                    : <Link className="btn btn--primary btn--sm" to={`/pasien/antrean/baru?poli=${row.code}`}>Ambil nomor</Link>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!API && <p className="section__note">Jadwal di atas masih contoh. Data asli menyusul dari klinik.</p>}
      </div>
    </section>
  );
}

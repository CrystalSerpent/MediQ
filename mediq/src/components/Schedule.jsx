import { Link } from 'react-router-dom';
import StatusChip from './StatusChip.jsx';
import { schedule } from '../data/schedule.js';
import './Schedule.css';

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
          <caption className="visually-hidden">Jadwal contoh poli dan dokter hari ini</caption>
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
            {schedule.map((row) => (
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
        <p className="section__note">Jadwal di atas masih contoh. Data asli menyusul dari klinik.</p>
      </div>
    </section>
  );
}

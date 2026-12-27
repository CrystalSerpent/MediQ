import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Dialog from '../admin/Dialog.jsx';
import { isActive, usePatient } from './PatientStore.jsx';
import { API } from '../server/api.js';
import { BOOKING_STATUS, doctorOfPoli, fmtMedium, fmtShort, poliOf } from './data.js';
import { BookingChip, PageHead } from './ui.jsx';
import VisitRecord from './VisitRecord.jsx';

const FILTERS = [
  { key: 'semua', label: 'Semua', test: () => true },
  { key: 'aktif', label: 'Aktif', test: isActive },
  { key: 'selesai', label: 'Selesai', test: (b) => b.status === 'selesai' },
  { key: 'batal', label: 'Dibatalkan', test: (b) => b.status === 'batal' },
];

// /pasien/riwayat: riwayat antrean (Figma 6).
export default function HistoryPage() {
  const { bookings } = usePatient();
  const navigate = useNavigate();
  const [filter, setFilter] = useState('semua');
  const [detail, setDetail] = useState(null);

  const sorted = [...bookings].sort((a, b) => (a.date < b.date ? 1 : -1));
  const rows = sorted.filter(FILTERS.find((f) => f.key === filter).test);
  const metrics = [
    { label: 'Total antrean', value: bookings.length },
    { label: 'Antrean aktif', value: bookings.filter(isActive).length },
    { label: 'Selesai', value: bookings.filter((b) => b.status === 'selesai').length },
    { label: 'Dibatalkan', value: bookings.filter((b) => b.status === 'batal').length },
  ];

  const action = (b) => {
    if (b.status === 'berubah') return <Link className="pt-row-btn" to={`/pasien/jadwal?notif=${b.notification}`}>Lihat jadwal</Link>;
    if (isActive(b)) return <Link className="pt-row-btn" to={`/pasien/antrean/${b.key}`}>Lihat tiket</Link>;
    return <button className="pt-row-btn" type="button" onClick={() => setDetail(b)}>{b.record ? 'Hasil periksa' : 'Detail'}</button>;
  };

  return (
    <>
      <PageHead
        crumbs={[{ label: 'Riwayat' }, { label: 'Antrean saya' }]}
        title="Riwayat antrean"
        intro="Pantau antrean aktif, lalu lihat diagnosis dan resep dari kunjungan sebelumnya."
        action={<Link className="btn btn--primary" to="/pasien/antrean/baru">Daftar antrean baru</Link>}
      />

      <dl className="pt-metrics">
        {metrics.map((m) => <div key={m.label}><dt>{m.label}</dt><dd>{m.value}</dd></div>)}
      </dl>

      <div className="pt-filters" role="group" aria-label="Saring riwayat">
        {FILTERS.map((f) => (
          <button key={f.key} type="button" className="pt-filter" aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}>{f.label}</button>
        ))}
      </div>

      <section className="pt-card pt-card--flush" aria-labelledby="judul-riwayat">
        <h2 className="pt-card__title" id="judul-riwayat">Daftar riwayat antrean</h2>
        {rows.length === 0 ? (
          <p className="pt-empty">Belum ada antrean di kategori ini.</p>
        ) : (
          <div className="pt-table-wrap">
            <table className="pt-table">
              <thead>
                <tr>
                  <th scope="col">Tanggal kunjungan</th>
                  <th scope="col">Nomor</th>
                  <th scope="col">Poli</th>
                  <th scope="col">Nama pasien</th>
                  <th scope="col">Status</th>
                  <th scope="col"><span className="visually-hidden">Aksi</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((b) => (
                  <tr key={b.key} data-active={isActive(b) || undefined}>
                    <td data-label="Tanggal">{isActive(b) ? fmtMedium(b.date) : fmtShort(b.date)}</td>
                    <td data-label="Nomor"><strong>{b.id}</strong></td>
                    <td data-label="Poli">{poliOf(b.poli).name}</td>
                    <td data-label="Pasien">{b.patientName}</td>
                    <td data-label="Status"><BookingChip status={b.status} /></td>
                    <td className="pt-table__action">{action(b)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="pt-card__foot">
          <span>{rows.length} antrean{!API && ' · data contoh'}</span>
          <span>Pilih antrean untuk melihat detail.</span>
        </div>
      </section>

      <Dialog
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail ? `Detail antrean ${detail.id}` : ''}
        description={detail ? `${BOOKING_STATUS[detail.status].label} · ${fmtMedium(detail.date)}` : ''}
        footer={(
          <>
              <button className="btn btn--outline btn--sm" type="button" onClick={() => setDetail(null)}>Tutup</button>
              {detail && (
                <button className="btn btn--primary btn--sm" type="button" onClick={() => navigate(`/pasien/antrean/${detail.key}`)}>Lihat tiket</button>
              )}
          </>
        )}
      >
        {detail && (
          <>
          {detail.status === 'selesai' && <VisitRecord record={detail.record} />}
          <dl className="pt-summary pt-summary--compact">
            <div><dt>Pasien</dt><dd>{detail.patientName} · {detail.type}</dd></div>
            <div><dt>Poli</dt><dd>{poliOf(detail.poli).name} · {detail.record?.doctor ?? doctorOfPoli(detail.poli, detail.date).name}</dd></div>
            <div><dt>Keluhan</dt><dd>{detail.complaint || 'Tidak diisi'}</dd></div>
            <div><dt>Kode booking</dt><dd>{detail.code}</dd></div>
            {detail.cancelReason && <div><dt>Keterangan</dt><dd>{detail.cancelReason}</dd></div>}
          </dl>
          </>
        )}
      </Dialog>
    </>
  );
}

import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import Dialog from '../admin/Dialog.jsx';
import { isActive, usePatient } from './PatientStore.jsx';
import QueueLine from './QueueLine.jsx';
import { availability, doctorOfPoli, fmtMedium, fmtSlot, lineOf, poliOf, ticketId, todayISO } from './data.js';
import { BookingChip, Icon, PageHead } from './ui.jsx';
import VisitRecord from './VisitRecord.jsx';

const AVG_MINUTES = 8;

function useQrSvg(text) {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    let alive = true;
    QRCode.toString(text, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#193B59', light: '#FFFFFF' } })
      .then((out) => { if (alive) setSvg(out); })
      .catch(() => { if (alive) setSvg(''); });
    return () => { alive = false; };
  }, [text]);
  return svg;
}

// Status langsung: hanya untuk antrean hari ini.
function liveStatus(booking) {
  if (booking.date !== todayISO()) return null;
  const line = lineOf(booking) ?? [];
  const current = line.find((q) => q.status === 'dipanggil')?.number ?? 0;
  const ahead = booking.status === 'dipanggil' ? 0
    : line.filter((q) => q.status === 'menunggu' && q.number < booking.number).length;
  return { current, ahead, minutes: (ahead + 1) * AVG_MINUTES };
}

// /pasien/antrean/:key: tiket nomor antrean (Figma 4).
export default function TicketPage() {
  const { key } = useParams();
  const { state } = useLocation();
  const { bookingByKey, dispatch } = usePatient();
  const booking = bookingByKey(key);
  const [statusOpen, setStatusOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const qr = useQrSvg(booking?.code ?? 'MQ');

  if (!booking) return <Navigate to="/pasien/riwayat" replace />;

  const poli = poliOf(booking.poli);
  const doctor = doctorOfPoli(booking.poli, booking.date);
  const slot = availability(booking.poli, booking.date).slot;
  const fresh = Boolean(state?.baru);
  const active = isActive(booking);
  const live = active ? liveStatus(booking) : null;
  // Nomor yang sudah dipanggil tidak bisa dibatalkan sendiri oleh pasien.
  const cancellable = ['checkin', 'menunggu', 'berubah'].includes(booking.status);

  return (
    <>
      <PageHead
        crumbs={[{ label: 'Antrean', to: '/pasien/antrean/baru' }, { label: 'Tiket antrean' }]}
        title={fresh ? 'Pendaftaran berhasil' : `Tiket antrean ${booking.id}`}
        intro={active ? 'Simpan tiket ini, lalu tunjukkan saat check-in di klinik.' : booking.status === 'selesai' ? 'Kunjungan ini sudah selesai.' : 'Tiket ini sudah tidak aktif.'}
      />
      {fresh && <p className="visually-hidden" role="status">Pendaftaran berhasil. Nomor antreanmu {booking.id}.</p>}

      <div className="pt-ticket-grid">
        <article className="pt-ticket" aria-label={`Tiket nomor antrean ${booking.id}`} data-inactive={!active || undefined}>
          <div className="pt-ticket__top">
            <span className="brand pt-ticket__brand"><span className="brand__mark" aria-hidden="true">M</span><span className="brand__name">MediQ</span></span>
            <BookingChip status={booking.status} />
          </div>
          <div className="pt-ticket__number">
            <span>Nomor antrean</span>
            <strong>{booking.id}</strong>
          </div>
          <div className="pt-ticket__tear" aria-hidden="true" />
          <div className="pt-ticket__body">
            <dl className="pt-ticket__meta">
              <div><dt>Nama pasien</dt><dd>{booking.patientName}</dd></div>
              <div><dt>Poli</dt><dd>{poli.name} · {poli.room}</dd></div>
              <div><dt>Tanggal</dt><dd>{fmtMedium(booking.date)}</dd></div>
              <div><dt>Kode booking</dt><dd>{booking.code}</dd></div>
            </dl>
            <figure className="pt-ticket__qr">
              {qr
                ? <span className="pt-ticket__qr-img" role="img" aria-label={`Kode QR check-in untuk ${booking.code}`} dangerouslySetInnerHTML={{ __html: qr }} />
                : <span className="pt-ticket__qr-img" aria-hidden="true" />}
              <figcaption>QR check-in</figcaption>
            </figure>
          </div>
        </article>

        <div className="pt-ticket-side">
          {active ? (
            <>
              <QueueLine booking={booking} poliName={poli.name} />

              {booking.status === 'checkin' && <div className="pt-callout">
                <span className="pt-callout__icon"><Icon name="info" /></span>
                <div>
                  <p className="pt-callout__title">Check-in di loket</p>
                  <p>Tunjukkan QR ini di loket pendaftaran saat tiba. Petugas memindainya untuk mencatat kamu sudah datang.</p>
                </div>
              </div>}

              <h2 className="pt-overline">Langkah berikutnya</h2>
              <ol className="pt-next">
                <li><strong>Datang ke klinik</strong>Jam praktik {doctor.name}: {fmtSlot(slot)}.</li>
                <li><strong>Check-in</strong>Tunjukkan tiket atau sebutkan nomor antreanmu di loket pendaftaran.</li>
                <li><strong>Tunggu giliran</strong>Pantau nomor yang sedang dipanggil di status antrean.</li>
              </ol>
            </>
          ) : booking.status === 'selesai' ? (
            <VisitRecord record={booking.record} />
          ) : (
            <p className="pt-callout pt-callout--muted">Antrean ini sudah dibatalkan. Kalau ingin berobat, daftar antrean baru.</p>
          )}

          <div className="pt-actions pt-actions--start">
            {active && <button className="btn btn--primary" type="button" onClick={() => setStatusOpen(true)}>Lihat status antrean</button>}
            <button className="btn btn--outline pt-btn-outline" type="button" onClick={() => setSaveOpen(true)}>Simpan tiket</button>
            {!active && <Link className="btn btn--primary" to="/pasien/antrean/baru">Daftar antrean baru</Link>}
          </div>
          <div className="pt-links">
            <Link className="pt-link" to="/pasien">Kembali ke beranda</Link>
            {cancellable && <button className="pt-link pt-link--danger" type="button" onClick={() => setCancelOpen(true)}>Batalkan antrean</button>}
          </div>
        </div>
      </div>

      <Dialog
        open={statusOpen}
        onClose={() => setStatusOpen(false)}
        title={`Status antrean ${booking.id}`}
        description={live ? 'Diperbarui otomatis selama jam praktik.' : 'Status langsung tersedia di hari kunjungan.'}
        footer={<button className="btn btn--outline btn--sm" type="button" onClick={() => setStatusOpen(false)}>Kembali ke tiket</button>}
      >
        <div className="pt-status">
          <div className="pt-status__top"><strong>{booking.id}</strong><BookingChip status={booking.status} /></div>
          {live ? (
            <dl className="pt-status__live">
              <div><dt>Sedang dipanggil</dt><dd>{live.current ? ticketId(booking.poli, live.current) : 'Belum mulai'}</dd></div>
              <div><dt>Di depanmu</dt><dd>{live.ahead} orang</dd></div>
              <div><dt>Perkiraan</dt><dd>± {live.minutes} menit</dd></div>
            </dl>
          ) : (
            <p className="pt-status__wait">Kunjunganmu {fmtMedium(booking.date)}. Nomor yang dipanggil akan tampil di sini pada hari itu.</p>
          )}
          <dl className="pt-summary pt-summary--compact">
            <div><dt>Pasien</dt><dd>{booking.patientName}</dd></div>
            <div><dt>Poli</dt><dd>{poli.name} · {poli.room}</dd></div>
            <div><dt>Tanggal</dt><dd>{fmtMedium(booking.date)}</dd></div>
          </dl>
          {booking.status === 'checkin' && <p className="pt-note"><Icon name="info" size={18} />Sudah di klinik? Tunjukkan tiket di loket supaya petugas mencatat kamu sudah datang.</p>}
        </div>
      </Dialog>

      <Dialog
        open={saveOpen}
        onClose={() => setSaveOpen(false)}
        title="Simpan tiket"
        description="Simpan sebagai PDF atau cetak, lalu tunjukkan saat check-in. Tangkapan layar juga bisa."
        footer={(
          <>
            <button className="btn btn--outline btn--sm" type="button" onClick={() => setSaveOpen(false)}>Kembali ke tiket</button>
            <button className="btn btn--primary btn--sm" type="button" onClick={() => { setSaveOpen(false); setTimeout(() => window.print(), 50); }}>Cetak / simpan PDF</button>
          </>
        )}
      >
        <dl className="pt-summary pt-summary--compact">
          <div><dt>Nomor tiket</dt><dd>{booking.id}</dd></div>
          <div><dt>Nama pasien</dt><dd>{booking.patientName}</dd></div>
          <div><dt>Kode booking</dt><dd>{booking.code}</dd></div>
        </dl>
      </Dialog>

      <CancelDialog
        open={cancelOpen}
        booking={booking}
        onClose={() => setCancelOpen(false)}
        onConfirm={() => { dispatch({ type: 'CANCEL_BOOKING', key: booking.key }); setCancelOpen(false); }}
      />
    </>
  );
}

export function CancelDialog({ open, booking, onClose, onConfirm }) {
  if (!booking) return null;
  const poli = poliOf(booking.poli);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Batalkan antrean ${booking.id}?`}
      description="Nomor ini tidak bisa dipakai lagi. Kalau tetap ingin berobat, daftar antrean baru."
      footer={(
        <>
          <button className="btn btn--outline btn--sm" type="button" onClick={onClose}>Tidak jadi</button>
          <button className="btn btn--sm pt-btn-danger" type="button" onClick={onConfirm}>Ya, batalkan antrean</button>
        </>
      )}
    >
      <dl className="pt-summary pt-summary--compact">
        <div><dt>Nomor antrean</dt><dd>{booking.id}</dd></div>
        <div><dt>Nama pasien</dt><dd>{booking.patientName}</dd></div>
        <div><dt>Jadwal</dt><dd>{poli.name} · {fmtMedium(booking.date)}</dd></div>
      </dl>
    </Dialog>
  );
}

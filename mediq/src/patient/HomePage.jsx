import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { isActive, usePatient } from './PatientStore.jsx';
import { activePoli, availability, doctorOfPoli, fmtLong, fmtMedium, fmtSlot, poliOf, todayISO } from './data.js';
import { BookingChip, Icon, PageHead } from './ui.jsx';

// /pasien: beranda portal pasien.
export default function HomePage() {
  const { user } = useAuth();
  const { bookings, notifications, unreadCount } = usePatient();
  const active = bookings.filter(isActive).sort((a, b) => (a.date > b.date ? 1 : -1));
  const latestNotif = notifications.find((n) => n.unread);
  const today = todayISO();

  return (
    <>
      <PageHead
        title={`Halo, ${user.name.split(' ')[0]}`}
        intro={fmtLong(today)}
        action={<Link className="btn btn--primary" to="/pasien/antrean/baru">Daftar antrean baru</Link>}
      />

      {latestNotif && (
        <Link className="pt-banner" to={`/pasien/jadwal?notif=${latestNotif.id}`}>
          <span className="pt-banner__icon"><Icon name="bell" /></span>
          <span>
            <strong>{latestNotif.title}</strong>
            {unreadCount > 1 ? ` · ${unreadCount} notifikasi baru` : ''}
          </span>
          <Icon name="chevronRight" />
        </Link>
      )}

      <section className="pt-section" aria-labelledby="judul-aktif">
        <h2 className="pt-section__title" id="judul-aktif">Antrean aktif</h2>
        {active.length === 0 ? (
          <div className="pt-card pt-empty">
            <p><strong>Belum ada antrean aktif.</strong></p>
            <p>Daftar antrean online, lalu datang saat giliranmu hampir tiba.</p>
            <Link className="btn btn--primary" to="/pasien/antrean/baru">Daftar antrean</Link>
          </div>
        ) : (
          <div className="pt-active">
            {active.map((b) => (
              <Link key={b.key} className="pt-active__card" to={b.status === 'berubah' ? `/pasien/jadwal?notif=${b.notification}` : `/pasien/antrean/${b.key}`}>
                <span className="pt-active__top"><span className="pt-active__num">{b.id}</span><BookingChip status={b.status} /></span>
                <span className="pt-active__poli">{poliOf(b.poli).name} · {doctorOfPoli(b.poli, b.date).name}</span>
                <span className="pt-active__meta">{b.patientName} · {fmtMedium(b.date)}</span>
                <span className="pt-active__cta">{b.status === 'berubah' ? 'Lihat perubahan jadwal' : 'Lihat tiket'} <Icon name="arrowRight" size={16} /></span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="pt-section" aria-labelledby="judul-hari-ini">
        <h2 className="pt-section__title" id="judul-hari-ini">Poli hari ini</h2>
        <ul className="pt-today">
          {activePoli().map((p) => {
            const a = availability(p.code, today);
            return (
              <li key={p.code} className="pt-card pt-today__item">
                <strong>{p.name}</strong>
                <span>{doctorOfPoli(p.code).name}</span>
                <span>{a.slot ? fmtSlot(a.slot) : 'Tidak praktik'}</span>
                <span className="pt-practice__state" data-open={a.open || undefined}>{a.open ? `Sisa ${a.left} nomor` : a.reason}</span>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}

import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Dialog from '../admin/Dialog.jsx';
import { CancelDialog } from './TicketPage.jsx';
import { usePatient } from './PatientStore.jsx';
import { activePoli, availability, doctorOfPoli, fmtLong, fmtMedium, fmtSlot, poliOf, todayISO } from './data.js';
import { Icon, PageHead } from './ui.jsx';

const TABS = [
  { key: 'semua', label: 'Semua', test: () => true },
  { key: 'baru', label: 'Belum dibaca', test: (n) => n.unread },
  { key: 'saya', label: 'Berdampak ke saya', test: (n) => Boolean(n.affects) },
];

const fmtWhen = (iso) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
  .format(new Date(iso)).replace(':', '.');

// /pasien/jadwal: notifikasi perubahan jadwal dokter (Figma 5) + jadwal praktik.
export default function SchedulePage() {
  const { notifications, bookings, dispatch } = usePatient();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState('semua');
  const [practiceOpen, setPracticeOpen] = useState(false);
  const [cancelKey, setCancelKey] = useState(null);
  const [status, setStatus] = useState('');

  const list = notifications.filter(TABS.find((t) => t.key === tab).test);
  const selectedId = params.get('notif') ?? list[0]?.id;
  const selected = notifications.find((n) => n.id === selectedId);
  const affected = selected?.affects ? bookings.find((b) => b.key === selected.affects) : null;
  const unread = notifications.filter((n) => n.unread).length;

  // Notifikasi yang dibuka (lewat klik atau tautan ?notif=) dianggap sudah dibaca.
  useEffect(() => {
    if (selected?.unread) dispatch({ type: 'MARK_READ', id: selected.id });
  }, [selected, dispatch]);

  const open = (n) => {
    setParams({ notif: n.id }, { replace: true });
  };

  const keep = () => {
    dispatch({ type: 'KEEP_BOOKING', key: affected.key });
    setStatus(`Antrean ${affected.id} tetap berlaku dengan jadwal baru.`);
  };

  return (
    <>
      <PageHead
        crumbs={[{ label: 'Jadwal dokter' }, { label: 'Notifikasi' }]}
        title="Jadwal dokter"
        intro={unread ? `${unread} perubahan jadwal belum dibaca.` : 'Semua perubahan jadwal sudah dibaca.'}
        action={(
          <div className="pt-head__actions">
            <button className="btn btn--outline pt-btn-outline" type="button" onClick={() => setPracticeOpen(true)}>Lihat jadwal praktik</button>
            <button className="btn btn--outline pt-btn-outline" type="button" onClick={() => dispatch({ type: 'MARK_ALL_READ' })} disabled={!unread}>Tandai semua dibaca</button>
          </div>
        )}
      />
      <p className="visually-hidden" role="status">{status}</p>

      <div className="pt-filters" role="group" aria-label="Saring notifikasi">
        {TABS.map((t) => (
          <button key={t.key} type="button" className="pt-filter" aria-pressed={tab === t.key} onClick={() => setTab(t.key)}>{t.label}</button>
        ))}
      </div>

      <div className="pt-notif">
        <section className="pt-card pt-card--flush pt-notif__list" aria-label="Daftar notifikasi">
          {list.length === 0 ? (
            <div className="pt-empty">
              <p><strong>Tidak ada notifikasi di sini.</strong></p>
              <p>Perubahan jadwal dokter yang memengaruhi antreanmu akan muncul di halaman ini.</p>
            </div>
          ) : (
            <ul>
              {list.map((n) => (
                <li key={n.id}>
                  <button type="button" className="pt-notif__item" aria-current={n.id === selectedId || undefined} onClick={() => open(n)}>
                    <span className="pt-notif__row">
                      <span className="pt-notif__title">{n.unread && <><span className="pt-dot" aria-hidden="true" /><span className="visually-hidden">Belum dibaca: </span></>}{n.title}</span>
                      <span className="pt-notif__time">{fmtWhen(n.at)}</span>
                    </span>
                    <span className="pt-notif__meta">{poliOf(n.poli).name} · {fmtMedium(n.date)}</span>
                    <span className="pt-notif__tag" data-affects={Boolean(n.affects) || undefined}>
                      {n.affects ? 'Berdampak ke antreanmu' : 'Info'}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="pt-card pt-notif__detail" aria-label="Detail perubahan jadwal">
          {selected ? (
            <>
              <span className="pt-notif__tag" data-affects={Boolean(selected.affects) || undefined}>
                {selected.affects ? 'Berdampak ke antreanmu' : 'Info'}
              </span>
              <h2 className="pt-notif__heading">{selected.title}</h2>
              <p className="pt-notif__meta">{poliOf(selected.poli).name} · {doctorOfPoli(selected.poli, selected.date).name} · {fmtLong(selected.date)}</p>

              <div className="pt-change">
                <div><span>Jadwal lama</span><strong className="pt-change__old">{selected.from}</strong></div>
                <Icon name="arrowRight" />
                <div><span>Jadwal baru</span><strong>{selected.to}</strong></div>
              </div>

              <div className="pt-impact">
                <p className="pt-impact__label">Dampak</p>
                <p>{selected.impact}</p>
              </div>

              <p className="pt-notif__by">Diubah oleh {selected.by} · {fmtWhen(selected.at)}</p>

              {affected && affected.status === 'berubah' && (
                <div className="pt-actions pt-actions--start">
                  <button className="btn btn--primary" type="button" onClick={keep}>Tetap datang</button>
                  <button className="btn btn--outline pt-btn-outline" type="button" onClick={() => setCancelKey(affected.key)}>Batalkan antrean {affected.id}</button>
                </div>
              )}
              {affected && affected.status !== 'berubah' && (
                <p className="pt-note"><Icon name="check" size={18} />Antrean {affected.id}: {affected.status === 'batal' ? 'sudah dibatalkan.' : 'tetap berlaku.'} <Link to={`/pasien/antrean/${affected.key}`}>Lihat tiket</Link></p>
              )}
            </>
          ) : (
            <p className="pt-empty">Pilih notifikasi untuk melihat detailnya.</p>
          )}
        </section>
      </div>

      <Dialog
        open={practiceOpen}
        onClose={() => setPracticeOpen(false)}
        title="Jadwal praktik hari ini"
        description={fmtLong(todayISO())}
        footer={<button className="btn btn--outline btn--sm" type="button" onClick={() => setPracticeOpen(false)}>Tutup</button>}
      >
        <ul className="pt-practice">
          {activePoli().map((p) => {
            const a = availability(p.code, todayISO());
            return (
              <li key={p.code}>
                <span className="pt-practice__row">
                  <strong>{p.name}</strong>
                  <span className="pt-practice__state" data-open={a.open || undefined}>{a.open ? 'Buka' : a.reason}</span>
                </span>
                <span>{doctorOfPoli(p.code).name}</span>
                <span>{a.slot ? `Jam praktik ${fmtSlot(a.slot)}` : 'Tidak praktik hari ini'}</span>
              </li>
            );
          })}
        </ul>
      </Dialog>

      <CancelDialog
        open={Boolean(cancelKey)}
        booking={bookings.find((b) => b.key === cancelKey)}
        onClose={() => setCancelKey(null)}
        onConfirm={() => {
          dispatch({ type: 'CANCEL_BOOKING', key: cancelKey });
          setStatus('Antrean dibatalkan.');
          setCancelKey(null);
        }}
      />
    </>
  );
}

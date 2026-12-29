import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import StatusChip from '../components/StatusChip.jsx';
import Dialog from './Dialog.jsx';
import RecordDialog from './RecordDialog.jsx';
import ScanDialog from './ScanDialog.jsx';
import WalkinDialog from './WalkinDialog.jsx';
import { fmtSlot, ticket, todayKey, useAdmin } from './AdminStore.jsx';
import { STATUS_LABEL } from '../lib/queueDemo.js';
import './QueuePage.css';

const FILTERS = [
  { key: 'semua', label: 'Semua' },
  { key: 'menunggu', label: 'Menunggu' },
  { key: 'dilewati', label: 'Dilewati' },
  { key: 'selesai', label: 'Selesai' },
  { key: 'batal', label: 'Batal' },
];

export default function QueuePage() {
  const { state, dispatch, used, poliOf, doctorOfPoli } = useAdmin();
  const [poli, setPoli] = useState('A');
  const [filter, setFilter] = useState('semua');
  const [walkinOpen, setWalkinOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [cancelId, setCancelId] = useState(null);
  const [recordId, setRecordId] = useState(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!message) return undefined;
    const t = setTimeout(() => setMessage(''), 4000);
    return () => clearTimeout(t);
  }, [message]);

  const poliInfo = poliOf(poli);
  const doctor = doctorOfPoli(poli);
  // poli tanpa dokter aktif tidak menerima antrean baru
  const slotToday = doctor ? state.schedule[doctor.id][todayKey()] : null;
  const entries = state.queue.filter((e) => e.poli === poli).sort((a, b) => a.number - b.number);
  const current = entries.find((e) => e.status === 'dipanggil');
  const next = entries.find((e) => e.status === 'menunggu');
  const count = (s) => entries.filter((e) => e.status === s).length;
  const quota = doctor ? state.quota[doctor.id] : 0;
  const usedCount = doctor ? used(doctor.id) : 0;
  // tab poli: semua poli aktif, plus poli nonaktif yang masih punya antrean hari ini
  const tabs = state.poli.filter((p) => p.active || state.queue.some((e) => e.poli === p.code));
  const shown = filter === 'semua' ? entries : entries.filter((e) => e.status === filter);
  const cancelTarget = entries.find((e) => e.id === cancelId);
  const recordTarget = entries.find((e) => e.id === recordId);
  const recordLabel = (e) => (e.hasRecord ? 'Ubah rekam medis' : 'Isi rekam medis');

  const act = async (type, text, extra = {}) => {
    if (await dispatch({ type, poli, ...extra })) setMessage(text);
  };

  return (
    <>
      <header className="adm-head">
        <div>
          <h1>Manajemen antrean</h1>
          <p>Panggil, ulang, atau lewati nomor antrean per poli.</p>
        </div>
        <div className="q-head-actions">
          <button type="button" className="btn btn--outline" onClick={() => setScanOpen(true)}>Scan QR</button>
          <button type="button" className="btn btn--primary" onClick={() => setWalkinOpen(true)}>
            Daftarkan walk-in
          </button>
        </div>
      </header>

      <div className="adm-tabs" role="tablist" aria-label="Pilih poli">
        {tabs.map((p) => {
          const waiting = state.queue.filter((e) => e.poli === p.code && e.status === 'menunggu').length;
          return (
            <button
              key={p.code}
              type="button"
              role="tab"
              aria-selected={p.code === poli}
              onClick={() => { setPoli(p.code); setFilter('semua'); }}
            >
              {p.name}
              <span className="adm-count" aria-label={`${waiting} menunggu`}>{waiting}</span>
            </button>
          );
        })}
      </div>

      {!slotToday && entries.length === 0 ? (
        <section className="adm-panel adm-empty">
          <strong>{doctor ? `${doctor.name} libur hari ini` : `${poliInfo.name} belum punya dokter aktif`}</strong>
          Tidak ada antrean di {poliInfo.name}.{' '}
          {doctor
            ? <>Jadwal bisa diubah di <Link to="/admin/jadwal">Jadwal Dokter</Link>.</>
            : <>Tambahkan dokter di <Link to="/admin/klinik?tab=dokter">Data Klinik</Link>.</>}
        </section>
      ) : (
        <>
          <section className="q-top">
            <article className="q-now" aria-labelledby="q-now-title">
              <div className="q-now__info">
                <p className="q-now__label" id="q-now-title">Sedang dipanggil · {poliInfo.name}, {poliInfo.room}</p>
                {current ? (
                  <>
                    <p className="q-now__number">{ticket(current)}</p>
                    <p className="q-now__name">{current.name}</p>
                    <p className="q-now__meta">
                      {doctor?.name ?? 'Belum ada dokter aktif'}
                      {current.recalls > 0 && <> · dipanggil ulang {current.recalls}×</>}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="q-now__number q-now__number--empty">—</p>
                    <p className="q-now__name">Belum ada nomor yang dipanggil</p>
                    <p className="q-now__meta">
                      {next ? <>Berikutnya: <strong>{ticket(next)}</strong> · {next.name}</> : 'Tidak ada pasien menunggu.'}
                    </p>
                  </>
                )}
              </div>

              <div className="q-now__actions">
                <button
                  type="button"
                  className="btn btn--primary"
                  disabled={Boolean(current) || !next}
                  onClick={() => act('CALL_NEXT', `${ticket(next)} dipanggil ke ${poliInfo.room}.`)}
                >
                  Panggil berikutnya
                </button>
                <button
                  type="button"
                  className="btn btn--outline"
                  disabled={!current}
                  onClick={() => act('RECALL', `${ticket(current)} dipanggil ulang.`)}
                >
                  Panggil ulang
                </button>
                <button
                  type="button"
                  className="btn btn--outline"
                  disabled={!current}
                  onClick={() => act('SKIP', `${ticket(current)} dilewati. Bisa dipanggil kembali saat pasien datang.`)}
                >
                  Lewati
                </button>
                <button
                  type="button"
                  className="btn btn--outline"
                  disabled={!current}
                  onClick={() => act('FINISH', `${ticket(current)} selesai.`)}
                >
                  Selesai
                </button>
                {current && (
                  <button type="button" className="btn btn--outline" onClick={() => setRecordId(current.id)}>{recordLabel(current)}</button>
                )}
                {current && next && (
                  <p className="q-now__hint">Tandai <strong>Selesai</strong> atau <strong>Lewati</strong> dulu untuk memanggil <span className="q-nowrap">{ticket(next)}</span>.</p>
                )}
              </div>
            </article>

            <dl className="q-stats">
              <div><dt>Menunggu</dt><dd>{count('menunggu')}</dd></div>
              <div><dt>Dilewati</dt><dd>{count('dilewati')}</dd></div>
              <div><dt>Selesai</dt><dd>{count('selesai')}</dd></div>
              <div>
                <dt>Kuota terpakai</dt>
                <dd>{usedCount}<span className="q-stats__of">/{quota}</span></dd>
              </div>
              <div className="q-stats__wide"><dt>Jam praktik hari ini</dt><dd className="q-stats__text">{fmtSlot(slotToday)}</dd></div>
            </dl>
          </section>

          <section className="adm-panel" aria-labelledby="q-list-title">
            <div className="adm-panel__head">
              <h2 id="q-list-title">Daftar antrean</h2>
              <div className="q-filter" role="group" aria-label="Saring status">
                {FILTERS.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    aria-pressed={filter === f.key}
                    onClick={() => setFilter(f.key)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {shown.length === 0 ? (
              <p className="adm-empty">Tidak ada nomor dengan status ini.</p>
            ) : (
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th scope="col">Nomor</th>
                      <th scope="col">Pasien</th>
                      <th scope="col">Daftar via</th>
                      <th scope="col">Diambil</th>
                      <th scope="col">Status</th>
                      <th scope="col"><span className="visually-hidden">Aksi</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((e) => (
                      <tr key={e.id} className={e.status === 'dipanggil' ? 'is-current' : undefined}>
                        <th scope="row" className="num">{ticket(e)}</th>
                        <td>{e.name}</td>
                        <td className="muted">{e.source === 'walk-in' ? 'Walk-in' : 'Online'}</td>
                        <td className="muted">{e.takenAt.replace(':', '.')}</td>
                        <td>
                          <StatusChip status={e.status}>{STATUS_LABEL[e.status]}</StatusChip>
                          {e.status === 'menunggu' && (
                            <span className="q-checkin">{e.checkedIn ? 'Sudah check-in' : 'Belum check-in'}</span>
                          )}
                        </td>
                        <td className="actions">
                          {e.status === 'dilewati' && (
                            <button
                              type="button"
                              className="btn btn--quiet"
                              disabled={Boolean(current)}
                              title={current ? `Selesaikan ${ticket(current)} dulu` : undefined}
                              onClick={() => act('CALL_BACK', `${ticket(e)} dipanggil kembali.`, { id: e.id })}
                            >
                              Panggil kembali
                            </button>
                          )}
                          {e.status === 'selesai' && (
                            <button
                              type="button"
                              className="btn btn--quiet"
                              aria-label={`${recordLabel(e)} ${ticket(e)}`}
                              onClick={() => setRecordId(e.id)}
                            >
                              {recordLabel(e)}
                            </button>
                          )}
                          {e.status === 'menunggu' && !e.checkedIn && (
                            <button
                              type="button"
                              className="btn btn--quiet"
                              aria-label={`Check-in ${ticket(e)}`}
                              onClick={() => act('CHECK_IN', `${ticket(e)} sudah check-in.`, { id: e.id })}
                            >
                              Check-in
                            </button>
                          )}
                          {e.status === 'menunggu' && (
                            <button type="button" className="btn btn--quiet btn--danger-text" onClick={() => setCancelId(e.id)}>
                              Batalkan
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <WalkinDialog
        open={walkinOpen}
        defaultPoli={poli}
        onClose={() => setWalkinOpen(false)}
        onAdded={(p, label, name) => {
          setWalkinOpen(false);
          setPoli(p);
          setFilter('semua');
          setMessage(`${label} untuk ${name} ditambahkan ke antrean.`);
        }}
      />

      <ScanDialog
        open={scanOpen}
        onClose={() => setScanOpen(false)}
        onCheckedIn={(p) => { setPoli(p); setFilter('semua'); }}
      />

      {recordTarget && (
        <RecordDialog
          key={recordTarget.id}
          entry={recordTarget}
          onClose={() => setRecordId(null)}
          onSaved={() => {
            setRecordId(null);
            setMessage(`Rekam medis ${ticket(recordTarget)} disimpan.`);
          }}
        />
      )}

      <Dialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelId(null)}
        onSubmit={() => {
          act('CANCEL', `${ticket(cancelTarget)} dibatalkan. Kuota kembali tersedia.`, { id: cancelTarget.id });
          setCancelId(null);
        }}
        title={cancelTarget ? `Batalkan ${ticket(cancelTarget)}?` : ''}
        description={cancelTarget ? `Antrean ${cancelTarget.name} akan berstatus Batal dan tidak bisa dipanggil lagi.` : ''}
        footer={(
          <>
            <button type="button" className="btn btn--outline btn--sm" onClick={() => setCancelId(null)}>Kembali</button>
            <button type="submit" className="btn btn--sm q-danger">Ya, batalkan</button>
          </>
        )}
      />

      <p className="adm-toast" role="status" aria-live="polite">{message}</p>
    </>
  );
}

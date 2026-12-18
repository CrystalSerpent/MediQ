import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import StatusChip from '../components/StatusChip.jsx';
import { ScheduleDialog, QuotaDialog } from './ScheduleDialogs.jsx';
import { fmtSlot, todayKey, useAdmin } from './AdminStore.jsx';
import { DAYS } from './data.js';
import './SchedulePage.css';

const TABS = [
  { key: 'jadwal', label: 'Jadwal mingguan' },
  { key: 'kuota', label: 'Kuota harian' },
  { key: 'riwayat', label: 'Riwayat perubahan' },
];

const fmtWhen = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

function WeeklySchedule({ onEdit }) {
  const { state, poliOf, activeDoctors } = useAdmin();
  const today = todayKey();
  return (
    <section className="adm-panel">
      <div className="adm-table-wrap">
        <table className="adm-table sch-week">
          <caption className="visually-hidden">Jadwal praktik dokter per minggu</caption>
          <thead>
            <tr>
              <th scope="col">Dokter</th>
              {DAYS.map((d) => (
                <th scope="col" key={d.key} className={d.key === today ? 'is-today' : undefined}>
                  <abbr title={d.label}>{d.short}</abbr>{d.key === today && <span className="sch-today"> · hari ini</span>}
                </th>
              ))}
              <th scope="col"><span className="visually-hidden">Aksi</span></th>
            </tr>
          </thead>
          <tbody>
            {activeDoctors.map((doc) => (
              <tr key={doc.id}>
                <th scope="row">
                  <span className="sch-doc">{doc.name}</span>
                  <span className="sch-poli">{poliOf(doc.poli).name}</span>
                </th>
                {DAYS.map((d) => {
                  const s = state.schedule[doc.id][d.key];
                  return (
                    <td key={d.key} className={`${d.key === today ? 'is-today' : ''} ${s ? '' : 'is-off'}`.trim() || undefined}>
                      {fmtSlot(s)}
                    </td>
                  );
                })}
                <td className="actions">
                  <button type="button" className="btn btn--quiet" onClick={() => onEdit(doc)}>
                    Ubah<span className="visually-hidden"> jadwal {doc.name}</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function QuotaPanel({ onEdit }) {
  const { state, used, poliOf, activeDoctors } = useAdmin();
  const today = todayKey();
  return (
    <section className="adm-panel">
      <div className="adm-table-wrap">
        <table className="adm-table">
          <caption className="visually-hidden">Kuota antrean per dokter hari ini</caption>
          <thead>
            <tr>
              <th scope="col">Dokter</th>
              <th scope="col">Praktik hari ini</th>
              <th scope="col">Kuota/hari</th>
              <th scope="col">Terpakai</th>
              <th scope="col">Sisa</th>
              <th scope="col">Status</th>
              <th scope="col"><span className="visually-hidden">Aksi</span></th>
            </tr>
          </thead>
          <tbody>
            {activeDoctors.map((doc) => {
              const slot = state.schedule[doc.id][today];
              const quota = state.quota[doc.id];
              const u = used(doc.id);
              const left = Math.max(quota - u, 0);
              const tone = !slot ? 'off' : left === 0 ? 'off' : left <= Math.ceil(quota * 0.2) ? 'warn' : 'ok';
              const label = !slot ? 'Libur' : left === 0 ? 'Penuh' : tone === 'warn' ? 'Hampir penuh' : 'Tersedia';
              return (
                <tr key={doc.id}>
                  <th scope="row">
                    <span className="sch-doc">{doc.name}</span>
                    <span className="sch-poli">{poliOf(doc.poli).name}</span>
                  </th>
                  <td className={slot ? undefined : 'muted'}>{fmtSlot(slot)}</td>
                  <td className="num">{quota}</td>
                  <td>
                    <span className="sch-meter" aria-hidden="true"><span style={{ width: `${quota ? Math.min(100, (u / quota) * 100) : 0}%` }} /></span>
                    {u}
                  </td>
                  <td className="num">{slot ? left : '—'}</td>
                  <td><StatusChip tone={tone}>{label}</StatusChip></td>
                  <td className="actions">
                    <button type="button" className="btn btn--quiet" onClick={() => onEdit(doc)}>
                      Ubah kuota<span className="visually-hidden"> {doc.name}</span>
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function ChangeLog() {
  const { state, doctorOf } = useAdmin();
  const [who, setWho] = useState('semua');
  const rows = who === 'semua' ? state.history : state.history.filter((h) => h.doctorId === who);
  return (
    <section className="adm-panel">
      <div className="adm-panel__head">
        <h2>{rows.length} perubahan</h2>
        <div className="field sch-filter">
          <label htmlFor="riwayat-dokter" className="visually-hidden">Saring dokter</label>
          <select id="riwayat-dokter" value={who} onChange={(e) => setWho(e.target.value)}>
            <option value="semua">Semua dokter</option>
            {state.doctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
      </div>
      {rows.length === 0 ? (
        <p className="adm-empty">Belum ada perubahan untuk dokter ini.</p>
      ) : (
        <ol className="sch-log">
          {rows.map((h) => (
            <li key={h.id}>
              <div className="sch-log__when">
                <time dateTime={h.at}>{fmtWhen.format(new Date(h.at))}</time>
                <span>oleh {h.by}</span>
              </div>
              <div className="sch-log__what">
                <p><strong>{doctorOf(h.doctorId).name}</strong> · {h.field}</p>
                <p className="sch-log__change">
                  <span className="sch-log__from">{h.from}</span>
                  <span aria-hidden="true">→</span>
                  <span className="visually-hidden">menjadi</span>
                  <span className="sch-log__to">{h.to}</span>
                </p>
                {h.reason && <p className="sch-log__reason">Alasan: {h.reason}</p>}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export default function SchedulePage() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.key === params.get('tab')) ? params.get('tab') : 'jadwal';
  const [editSchedule, setEditSchedule] = useState(null);
  const [editQuota, setEditQuota] = useState(null);
  const [message, setMessage] = useState('');
  const { state } = useAdmin();
  const tabRefs = useRef({});

  useEffect(() => {
    if (!message) return undefined;
    const t = setTimeout(() => setMessage(''), 4000);
    return () => clearTimeout(t);
  }, [message]);

  const select = (key) => setParams({ tab: key }, { replace: true });
  const onKey = (event) => {
    const i = TABS.findIndex((t) => t.key === tab);
    let j = null;
    if (event.key === 'ArrowRight') j = (i + 1) % TABS.length;
    if (event.key === 'ArrowLeft') j = (i - 1 + TABS.length) % TABS.length;
    if (j === null) return;
    event.preventDefault();
    select(TABS[j].key);
    tabRefs.current[TABS[j].key]?.focus();
  };

  return (
    <>
      <header className="adm-head">
        <div>
          <h1>Jadwal dokter</h1>
          <p>Atur jam praktik dan kuota. Setiap perubahan tercatat di riwayat.</p>
        </div>
      </header>

      <div className="adm-tabs" role="tablist" aria-label="Bagian jadwal dokter" onKeyDown={onKey}>
        {TABS.map((t) => (
          <button
            key={t.key}
            ref={(el) => { tabRefs.current[t.key] = el; }}
            type="button"
            role="tab"
            id={`tab-${t.key}`}
            aria-selected={tab === t.key}
            aria-controls={`panel-${t.key}`}
            tabIndex={tab === t.key ? 0 : -1}
            onClick={() => select(t.key)}
          >
            {t.label}
            {t.key === 'riwayat' && <span className="adm-count">{state.history.length}</span>}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'jadwal' && <WeeklySchedule onEdit={setEditSchedule} />}
        {tab === 'kuota' && <QuotaPanel onEdit={setEditQuota} />}
        {tab === 'riwayat' && <ChangeLog />}
      </div>

      <ScheduleDialog
        doctor={editSchedule}
        onClose={() => setEditSchedule(null)}
        onSaved={(text) => { setEditSchedule(null); setMessage(text); }}
      />
      <QuotaDialog
        doctor={editQuota}
        onClose={() => setEditQuota(null)}
        onSaved={(text) => { setEditQuota(null); setMessage(text); }}
      />

      <p className="adm-toast" role="status" aria-live="polite">{message}</p>
    </>
  );
}

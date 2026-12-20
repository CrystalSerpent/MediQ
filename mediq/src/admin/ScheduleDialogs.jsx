import { useState } from 'react';
import Dialog from './Dialog.jsx';
import { fmtSlot, useAdmin } from './AdminStore.jsx';
import { DAYS } from './data.js';

function ReasonField({ value, onChange, error }) {
  return (
    <div className="field">
      <label htmlFor="alasan">Alasan perubahan</label>
      <textarea id="alasan" value={value} onChange={onChange} aria-invalid={error ? true : undefined}
        aria-describedby="alasan-err" placeholder="Mis. dokter cuti, rapat klinik, permintaan pasien tinggi" />
      {error && <p className="field__err" id="alasan-err">{error}</p>}
      <span className="field__hint-sm">Dicatat di riwayat perubahan jadwal.</span>
    </div>
  );
}

// Ubah jadwal mingguan satu dokter.
export function ScheduleDialog({ doctor, onClose, onSaved }) {
  const { state, dispatch } = useAdmin();
  const open = Boolean(doctor);
  const [week, setWeek] = useState(null);
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState({});
  const [forId, setForId] = useState(null);

  if (open && forId !== doctor.id) {
    setForId(doctor.id);
    setWeek(Object.fromEntries(DAYS.map((d) => [d.key, state.schedule[doctor.id][d.key]
      ? { on: true, ...state.schedule[doctor.id][d.key] }
      : { on: false, start: '08:00', end: '12:00' }])));
    setReason('');
    setErrors({});
  }
  if (!open && forId) setForId(null);

  const setDay = (key, patch) => setWeek((w) => ({ ...w, [key]: { ...w[key], ...patch } }));

  async function save() {
    const next = {};
    DAYS.forEach((d) => {
      const s = week[d.key];
      if (s.on && s.end <= s.start) next[d.key] = 'Jam selesai harus setelah jam mulai.';
    });
    if (reason.trim().length < 3) next.reason = 'Tulis alasan singkat perubahan.';
    const result = Object.fromEntries(DAYS.map((d) => [d.key, week[d.key].on ? { start: week[d.key].start, end: week[d.key].end } : null]));
    const changed = DAYS.some((d) => fmtSlot(result[d.key]) !== fmtSlot(state.schedule[doctor.id][d.key]));
    if (!changed) next.form = 'Belum ada jam yang diubah.';
    setErrors(next);
    if (Object.keys(next).length) return;
    if (!(await dispatch({ type: 'UPDATE_SCHEDULE', doctorId: doctor.id, week: result, reason: reason.trim() }))) return;
    onSaved(`Jadwal ${doctor.name} disimpan.`);
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      onSubmit={save}
      title={doctor ? `Ubah jadwal ${doctor.name}` : ''}
      description="Matikan hari praktik untuk menandai dokter libur. Pasien tidak bisa mendaftar di hari libur."
      footer={(
        <>
          <button type="button" className="btn btn--outline btn--sm" onClick={onClose}>Batal</button>
          <button type="submit" className="btn btn--primary btn--sm">Simpan jadwal</button>
        </>
      )}
    >
      {errors.form && <p className="form-alert" role="alert">{errors.form}</p>}
      {week && (
        <fieldset className="sch-days">
          <legend className="visually-hidden">Jam praktik per hari</legend>
          {DAYS.map((d) => {
            const s = week[d.key];
            return (
              <div className="sch-day" key={d.key}>
                <label className="sch-day__toggle">
                  <input type="checkbox" checked={s.on} onChange={(e) => setDay(d.key, { on: e.target.checked })} />
                  <span>{d.label}</span>
                </label>
                {s.on ? (
                  <span className="sch-day__times">
                    <label className="visually-hidden" htmlFor={`${d.key}-mulai`}>{d.label} mulai</label>
                    <input id={`${d.key}-mulai`} type="time" step="900" value={s.start}
                      onChange={(e) => setDay(d.key, { start: e.target.value })} aria-invalid={errors[d.key] ? true : undefined} />
                    <span aria-hidden="true">–</span>
                    <label className="visually-hidden" htmlFor={`${d.key}-selesai`}>{d.label} selesai</label>
                    <input id={`${d.key}-selesai`} type="time" step="900" value={s.end}
                      onChange={(e) => setDay(d.key, { end: e.target.value })} aria-invalid={errors[d.key] ? true : undefined} />
                  </span>
                ) : (
                  <span className="sch-day__off">Libur</span>
                )}
                {errors[d.key] && <p className="field__err sch-day__err">{errors[d.key]}</p>}
              </div>
            );
          })}
        </fieldset>
      )}
      <ReasonField value={reason} onChange={(e) => { setReason(e.target.value); setErrors((x) => ({ ...x, reason: '' })); }} error={errors.reason} />
    </Dialog>
  );
}

// Ubah kuota harian satu dokter. Kuota tidak boleh di bawah nomor yang sudah diambil hari ini.
export function QuotaDialog({ doctor, onClose, onSaved }) {
  const { state, dispatch, used } = useAdmin();
  const open = Boolean(doctor);
  const [value, setValue] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState({});
  const [forId, setForId] = useState(null);

  if (open && forId !== doctor.id) {
    setForId(doctor.id);
    setValue(String(state.quota[doctor.id]));
    setReason('');
    setErrors({});
  }
  if (!open && forId) setForId(null);

  const usedCount = open ? used(doctor.id) : 0;
  const n = parseInt(value, 10);

  async function save() {
    const next = {};
    if (!Number.isInteger(n) || n < 1 || n > 200) next.value = 'Isi angka 1–200.';
    else if (n < usedCount) next.value = `Tidak bisa di bawah ${usedCount}: sudah ${usedCount} nomor diambil hari ini.`;
    else if (n === state.quota[doctor.id]) next.value = 'Kuota belum diubah.';
    if (reason.trim().length < 3) next.reason = 'Tulis alasan singkat perubahan.';
    setErrors(next);
    if (Object.keys(next).length) return;
    if (!(await dispatch({ type: 'UPDATE_QUOTA', doctorId: doctor.id, quota: n, reason: reason.trim() }))) return;
    onSaved(`Kuota ${doctor.name} menjadi ${n} pasien per hari.`);
  }

  const step = (d) => setValue((v) => String(Math.max(1, Math.min(200, (parseInt(v, 10) || 0) + d))));

  return (
    <Dialog
      open={open}
      onClose={onClose}
      onSubmit={save}
      title={doctor ? `Ubah kuota ${doctor.name}` : ''}
      description={`Hari ini sudah ${usedCount} nomor diambil.`}
      footer={(
        <>
          <button type="button" className="btn btn--outline btn--sm" onClick={onClose}>Batal</button>
          <button type="submit" className="btn btn--primary btn--sm">Simpan kuota</button>
        </>
      )}
    >
      <div className="field">
        <label htmlFor="kuota">Kuota pasien per hari</label>
        <div className="sch-stepper">
          <button type="button" className="btn btn--quiet" onClick={() => step(-1)} aria-label="Kurangi 1">−</button>
          <input id="kuota" type="number" min="1" max="200" inputMode="numeric" value={value}
            onChange={(e) => { setValue(e.target.value); setErrors((x) => ({ ...x, value: '' })); }}
            aria-invalid={errors.value ? true : undefined} aria-describedby="kuota-err" />
          <button type="button" className="btn btn--quiet" onClick={() => step(1)} aria-label="Tambah 1">+</button>
        </div>
        {errors.value && <p className="field__err" id="kuota-err">{errors.value}</p>}
      </div>
      <ReasonField value={reason} onChange={(e) => { setReason(e.target.value); setErrors((x) => ({ ...x, reason: '' })); }} error={errors.reason} />
    </Dialog>
  );
}

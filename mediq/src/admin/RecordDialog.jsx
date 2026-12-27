import { useEffect, useRef, useState } from 'react';
import Dialog from './Dialog.jsx';
import { ticket, useAdmin } from './AdminStore.jsx';
import './RecordDialog.css';

const MAX_MEDICINES = 20;
const COLUMNS = [
  { key: 'name', label: 'Nama obat', placeholder: 'Paracetamol', min: 2, max: 100, error: 'Isi nama obat.' },
  { key: 'dose', label: 'Dosis', placeholder: '500 mg', min: 1, max: 50, error: 'Isi dosis.' },
  { key: 'rule', label: 'Aturan pakai', placeholder: '3x sehari sesudah makan', min: 3, max: 100, error: 'Isi aturan pakai.' },
  { key: 'qty', label: 'Jumlah (opsional)', placeholder: '10 tablet', min: 0, max: 30 },
];

const fmtDate = (iso) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${iso}T00:00:00`));

// Rekam medis satu kunjungan: diisi staf dari catatan dokter, setelah pasien dipanggil.
// Pasien melihatnya di portal setelah antreannya berstatus Selesai.
export default function RecordDialog({ entry, onClose, onSaved }) {
  const { dispatch, loadRecord } = useAdmin();
  const [info, setInfo] = useState(null);
  const [failed, setFailed] = useState('');
  const [form, setForm] = useState({ diagnosis: '', notes: '', medicines: [] });
  const [errors, setErrors] = useState({});
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const rowId = useRef(0);
  const load = useRef(loadRecord);

  const newRow = (m = {}) => {
    rowId.current += 1;
    return { name: '', dose: '', rule: '', qty: '', ...m, id: rowId.current };
  };

  useEffect(() => {
    let alive = true;
    load.current(entry.id).then((data) => {
      if (!alive) return;
      setInfo(data);
      if (data.record) {
        const { diagnosis, notes, medicines } = data.record;
        setForm({ diagnosis, notes, medicines: medicines.map(newRow) });
      }
    }).catch((e) => { if (alive) setFailed(e.message); });
    return () => { alive = false; };
  }, [entry.id]);

  const change = (patch, clear) => {
    setDirty(true);
    setForm((f) => ({ ...f, ...(typeof patch === 'function' ? patch(f) : patch) }));
    if (errors[clear]) setErrors((e) => ({ ...e, [clear]: '' }));
  };
  const changeRow = (id, key, value) => change(
    (f) => ({ medicines: f.medicines.map((m) => (m.id === id ? { ...m, [key]: value } : m)) }),
    `${id}-${key}`,
  );

  async function submit() {
    if (!info || saving) return;
    const next = {};
    if (form.diagnosis.trim().length < 3) next.diagnosis = 'Isi diagnosis dari dokter.';
    form.medicines.forEach((m) => COLUMNS.forEach((c) => {
      if (m[c.key].trim().length < c.min) next[`${m.id}-${c.key}`] = c.error;
    }));
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    const saved = await dispatch({
      type: 'SAVE_RECORD',
      id: entry.id,
      diagnosis: form.diagnosis.trim(),
      notes: form.notes.trim(),
      medicines: form.medicines.map(({ id, ...m }) => m),
    });
    setSaving(false);
    if (saved) onSaved();
  }

  return (
    <Dialog
      open
      locked={dirty}
      onClose={onClose}
      onSubmit={submit}
      title={`Rekam medis ${ticket(entry)}`}
      description={`${entry.name}${info?.doctor ? ` · diperiksa ${info.doctor}` : ''}`}
      footer={(
        <>
          <button type="button" className="btn btn--outline btn--sm" onClick={onClose}>Batal</button>
          <button type="submit" className="btn btn--primary btn--sm" disabled={!info || saving}>Simpan rekam medis</button>
        </>
      )}
    >
      {failed && <p className="form-alert" role="alert">{failed}</p>}
      {!info && !failed && <p role="status">Memuat rekam medis…</p>}
      {info && (
        <>
          {info.complaint && <p className="rec-complaint"><strong>Keluhan saat mendaftar:</strong> {info.complaint}</p>}
          {info.previous.length > 0 && (
            <details className="rec-previous">
              <summary>Kunjungan sebelumnya ({info.previous.length})</summary>
              <ul>
                {info.previous.map((p, i) => (
                  <li key={`${p.date}-${i}`}>
                    <strong>{p.diagnosis}</strong>
                    <span>{fmtDate(p.date)} · {p.poli} · {p.doctor}</span>
                    {p.medicines.length > 0 && <span>Obat: {p.medicines.map((m) => `${m.name} ${m.dose}`).join(', ')}</span>}
                  </li>
                ))}
              </ul>
            </details>
          )}

          <div className="field">
            <label htmlFor="rec-diagnosis">Diagnosis</label>
            <textarea id="rec-diagnosis" rows={2} maxLength={500} value={form.diagnosis}
              onChange={(e) => change({ diagnosis: e.target.value }, 'diagnosis')}
              aria-invalid={errors.diagnosis ? true : undefined} aria-describedby="rec-diagnosis-err" />
            {errors.diagnosis && <p className="field__err" id="rec-diagnosis-err">{errors.diagnosis}</p>}
          </div>
          <div className="field">
            <label htmlFor="rec-notes">Catatan untuk pasien <span className="field__hint-sm">(opsional)</span></label>
            <textarea id="rec-notes" rows={2} maxLength={1000} value={form.notes} onChange={(e) => change({ notes: e.target.value })} />
          </div>

          <h3 className="rec-title">Resep obat</h3>
          {form.medicines.length === 0 && <p className="rec-empty">Belum ada obat. Biarkan kosong kalau dokter tidak memberi resep.</p>}
          {form.medicines.map((m, i) => (
            <fieldset key={m.id} className="rec-med">
              <legend>Obat {i + 1}</legend>
              {COLUMNS.map((c) => {
                const id = `rec-${m.id}-${c.key}`;
                const error = errors[`${m.id}-${c.key}`];
                return (
                  <div key={c.key} className="field">
                    <label htmlFor={id}>{c.label}</label>
                    <input id={id} type="text" autoComplete="off" maxLength={c.max} placeholder={c.placeholder} value={m[c.key]}
                      onChange={(e) => changeRow(m.id, c.key, e.target.value)}
                      aria-invalid={error ? true : undefined} aria-describedby={`${id}-err`} />
                    {error && <p className="field__err" id={`${id}-err`}>{error}</p>}
                  </div>
                );
              })}
              <button type="button" className="btn btn--quiet btn--danger-text rec-med__remove" aria-label={`Hapus obat ${i + 1}`}
                onClick={() => change((f) => ({ medicines: f.medicines.filter((x) => x.id !== m.id) }))}>
                Hapus obat
              </button>
            </fieldset>
          ))}
          <button type="button" className="btn btn--quiet" disabled={form.medicines.length >= MAX_MEDICINES}
            onClick={() => { const row = newRow(); change((f) => ({ medicines: [...f.medicines, row] })); }}>
            Tambah obat
          </button>
        </>
      )}
    </Dialog>
  );
}

import { useState } from 'react';
import Dialog from './Dialog.jsx';
import { ACTIVE, fmtSlot, ticket, todayKey, useAdmin } from './AdminStore.jsx';

const EMPTY = { name: '', nik: '', wa: '' };

// Form pendaftaran pasien walk-in. Aturan dari README:
// ditolak bila kuota habis, dokter libur, atau pasien sudah punya antrean aktif hari ini.
export default function WalkinDialog({ open, onClose, defaultPoli, onAdded }) {
  const { state, dispatch, used, poliOf, doctorOfPoli } = useAdmin();
  const [poli, setPoli] = useState(defaultPoli);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [lastOpen, setLastOpen] = useState(open);

  // reset setiap kali dialog dibuka
  if (open !== lastOpen) {
    setLastOpen(open);
    if (open) {
      setPoli(defaultPoli);
      setForm(EMPTY);
      setErrors({});
    }
  }

  const doctor = doctorOfPoli(poli);
  const slotToday = doctor ? state.schedule[doctor.id][todayKey()] : null;
  const quota = doctor ? state.quota[doctor.id] : 0;
  const usedCount = doctor ? used(doctor.id) : 0;
  const blocked = !poliOf(poli)?.active
    ? `${poliOf(poli).name} sedang nonaktif. Pendaftaran ditutup.`
    : !doctor
      ? `${poliOf(poli).name} belum punya dokter aktif. Pendaftaran ditutup.`
      : !slotToday
    ? `${doctor.name} libur hari ini. Pendaftaran ${poliOf(poli).name} ditutup.`
    : usedCount >= quota
      ? `Kuota ${poliOf(poli).name} hari ini sudah penuh (${usedCount}/${quota}).`
      : '';

  const set = (key) => (event) => {
    setForm((f) => ({ ...f, [key]: event.target.value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: '' }));
  };

  async function submit() {
    if (blocked) return;
    const next = {};
    const name = form.name.trim();
    const nik = form.nik.replace(/\s+/g, '');
    const wa = form.wa.replace(/[\s-]+/g, '');
    if (name.length < 3) next.name = 'Isi nama lengkap pasien.';
    if (!/^(\d{16}|\d{6,10})$/.test(nik)) next.nik = 'Isi NIK 16 digit atau No. RM 6–10 digit.';
    if (wa && !/^08\d{8,12}$/.test(wa)) next.wa = 'Nomor WhatsApp diawali 08, 10–14 digit.';
    if (!next.nik) {
      const active = state.queue.find((e) => e.nik === nik && ACTIVE.includes(e.status));
      if (active) next.nik = `Pasien ini sudah punya antrean aktif hari ini: ${ticket(active)}.`;
    }
    setErrors(next);
    if (Object.keys(next).length) return;
    const result = await dispatch({ type: 'ADD_WALKIN', poli, name, nik, wa });
    if (!result) return;
    const number = Math.max(0, ...state.queue.filter((e) => e.poli === poli).map((e) => e.number)) + 1;
    onAdded(poli, result.ticket ?? `${poli}-${String(number).padStart(3, '0')}`, name);
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      onSubmit={submit}
      title="Daftarkan pasien walk-in"
      description="Pasien yang datang langsung masuk ke antrean yang sama dengan pasien online."
      footer={(
        <>
          <button type="button" className="btn btn--outline btn--sm" onClick={onClose}>Batal</button>
          <button type="submit" className="btn btn--primary btn--sm" disabled={Boolean(blocked)}>Tambahkan ke antrean</button>
        </>
      )}
    >
      {blocked && <p className="form-alert" role="alert">{blocked}</p>}

      <div className="field">
        <label htmlFor="wi-poli">Poli</label>
        <select id="wi-poli" value={poli} onChange={(e) => setPoli(e.target.value)}>
          {state.poli.filter((p) => p.active || p.code === poli).map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
        </select>
        <span className="field__hint-sm">
          {doctor ? <>{doctor.name} · {fmtSlot(slotToday)} · kuota terpakai {usedCount}/{quota}</> : 'Belum ada dokter aktif'}
        </span>
      </div>

      <div className="field">
        <label htmlFor="wi-name">Nama lengkap</label>
        <input id="wi-name" type="text" autoComplete="off" value={form.name} onChange={set('name')}
          aria-invalid={errors.name ? true : undefined} aria-describedby="wi-name-err" />
        {errors.name && <p className="field__err" id="wi-name-err">{errors.name}</p>}
      </div>

      <div className="field">
        <label htmlFor="wi-nik">NIK atau No. RM</label>
        <input id="wi-nik" type="text" inputMode="numeric" autoComplete="off" value={form.nik} onChange={set('nik')}
          aria-invalid={errors.nik ? true : undefined} aria-describedby="wi-nik-err" />
        {errors.nik && <p className="field__err" id="wi-nik-err">{errors.nik}</p>}
      </div>

      <div className="field">
        <label htmlFor="wi-wa">No. WhatsApp <span className="field__hint-sm">(opsional)</span></label>
        <input id="wi-wa" type="tel" inputMode="tel" autoComplete="off" placeholder="08…" value={form.wa} onChange={set('wa')}
          aria-invalid={errors.wa ? true : undefined} aria-describedby="wi-wa-err" />
        {errors.wa && <p className="field__err" id="wi-wa-err">{errors.wa}</p>}
      </div>
    </Dialog>
  );
}

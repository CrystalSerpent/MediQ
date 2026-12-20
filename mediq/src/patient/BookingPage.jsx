import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Dialog from '../admin/Dialog.jsx';
import CalendarDialog from './CalendarDialog.jsx';
import { usePatient } from './PatientStore.jsx';
import {
  COMPLAINT_SUGGESTIONS, PATIENT_TYPES, activePoli, addDays, availability, doctorOfPoli,
  fmtLong, fmtSlot, isClinicOpen, poliDesc, poliIcon, poliOf, todayISO,
} from './data.js';
import { Icon, PageHead, Stepper } from './ui.jsx';
import { API } from '../server/api.js';

const CRUMB_BASE = [{ label: 'Antrean', to: '/pasien/antrean/baru' }, { label: 'Daftar antrean online', to: '/pasien/antrean/baru' }];

// Tanggal awal: hari buka terdekat yang belum punya antrean aktif untuk pasien ini.
function firstFreeDay(patientId, activeOn) {
  let iso = todayISO();
  for (let i = 0; i < 14; i += 1) {
    if (isClinicOpen(iso) && !activeOn(patientId, iso)) return iso;
    iso = addDays(iso, 1);
  }
  return todayISO();
}

function emptyDraft(family, poli, activeOn) {
  return {
    patientId: family[0].id,
    date: firstFreeDay(family[0].id, activeOn),
    type: 'Umum',
    complaint: '',
    poli: poli && activePoli().some((p) => p.code === poli) ? poli : '',
  };
}

// /pasien/antrean/baru: daftar antrean online, 3 langkah (Figma 1–3).
export default function BookingPage() {
  const { family, createBooking, activeOn, busy } = usePatient();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const uid = useId();
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState(() => emptyDraft(family, params.get('poli'), activeOn));
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [poliError, setPoliError] = useState('');
  const headingRef = useRef(null);

  const set = (key, value) => setDraft((d) => ({ ...d, [key]: value }));
  const patient = family.find((f) => f.id === draft.patientId);
  const chosen = draft.poli ? poliOf(draft.poli) : null;
  const conflict = activeOn(draft.patientId, draft.date);
  const dirty = draft.complaint || draft.poli || draft.type !== 'Umum' || draft.patientId !== family[0].id;

  // Pindah langkah → fokus ke judul supaya pembaca layar mengikuti.
  useEffect(() => { headingRef.current?.focus(); }, [step]);

  const goPoli = (event) => { event.preventDefault(); setStep(2); };

  const goConfirm = () => {
    if (!draft.poli) { setPoliError('Pilih satu poli dulu.'); return; }
    if (!availability(draft.poli, draft.date).open) { setPoliError('Poli ini tidak menerima antrean di tanggal tersebut. Pilih poli atau tanggal lain.'); return; }
    setPoliError('');
    setStep(3);
  };

  const submit = async () => {
    if (conflict || busy) return;
    const booking = await createBooking({
      poli: draft.poli,
      date: draft.date,
      patientId: draft.patientId,
      patientName: patient.name,
      type: draft.type,
      complaint: draft.complaint.trim(),
    });
    if (booking) navigate(`/pasien/antrean/${booking.key}`, { state: { baru: true } });
  };

  const restart = () => {
    setDraft(emptyDraft(family, null, activeOn));
    setStep(1);
    setConfirmCancel(false);
  };

  const titles = {
    1: { title: 'Daftar antrean online', intro: 'Isi data kunjungan, lalu pilih poli pada langkah berikutnya.', crumbs: CRUMB_BASE },
    2: { title: 'Pilih poli', intro: `Pilih layanan yang kamu tuju untuk ${fmtLong(draft.date)}.`, crumbs: [...CRUMB_BASE, { label: 'Pilih poli' }] },
    3: { title: 'Periksa pendaftaranmu', intro: 'Pastikan data sudah benar sebelum antrean dibuat.', crumbs: [...CRUMB_BASE, { label: 'Konfirmasi' }] },
  }[step];

  return (
    <>
      <div ref={headingRef} tabIndex={-1} className="pt-focus-target">
        <PageHead crumbs={titles.crumbs} title={titles.title} intro={titles.intro} />
      </div>
      <Stepper current={step} />

      {step === 1 && (
        <form className="pt-card pt-form" onSubmit={goPoli} noValidate>
          <div className="pt-field">
            <label htmlFor={`${uid}-pasien`}>Nama pasien</label>
            <div className="pt-select">
              <select id={`${uid}-pasien`} value={draft.patientId} onChange={(e) => set('patientId', e.target.value)} aria-describedby={`${uid}-pasien-hint`}>
                {family.map((f) => <option key={f.id} value={f.id}>{f.name} · {f.relation}</option>)}
              </select>
              <Icon name="chevronDown" size={18} />
            </div>
            <p className="pt-field__hint" id={`${uid}-pasien-hint`}>Pilih dari akunmu atau anggota keluarga yang terdaftar.</p>
          </div>

          <div className="pt-form__row">
            <div className="pt-field">
              <span className="pt-field__label" id={`${uid}-tgl`}>Tanggal kunjungan</span>
              <button className="pt-picker" type="button" onClick={() => setCalendarOpen(true)} aria-labelledby={`${uid}-tgl ${uid}-tgl-val`}>
                <span id={`${uid}-tgl-val`}>{fmtLong(draft.date)}</span>
                <Icon name="calendar" size={18} />
              </button>
            </div>
            <fieldset className="pt-field pt-pills">
              <legend>Jenis pasien</legend>
              <div className="pt-pills__row">
                {PATIENT_TYPES.map((t) => (
                  <label key={t} className="pt-pill">
                    <input type="radio" name="jenis" value={t} checked={draft.type === t} onChange={() => set('type', t)} />
                    <span>{t}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
          {draft.type === 'BPJS' && (
            <p className="pt-note"><Icon name="info" size={18} />Bawa kartu BPJS atau KTP saat check-in di klinik.</p>
          )}

          <div className="pt-field">
            <label htmlFor={`${uid}-keluhan`}>Keluhan singkat <span className="pt-optional">(opsional)</span></label>
            <textarea id={`${uid}-keluhan`} rows={3} maxLength={200} placeholder="Contoh: demam sejak 2 hari" value={draft.complaint} onChange={(e) => set('complaint', e.target.value)} />
            <div className="pt-suggest" role="group" aria-label="Contoh keluhan">
              {COMPLAINT_SUGGESTIONS.map((c) => (
                <button key={c} type="button" className="pt-suggest__btn" onClick={() => set('complaint', c)}>{c}</button>
              ))}
            </div>
          </div>

          {conflict && (
            <p className="pt-alert" role="alert">
              {patient.name} sudah punya antrean aktif ({conflict.id}) di tanggal ini. Satu pasien hanya bisa punya satu antrean aktif per hari.
            </p>
          )}

          <div className="pt-actions">
            <button className="btn btn--outline pt-btn-outline" type="button" onClick={() => (dirty ? setConfirmCancel(true) : navigate('/pasien'))}>Batal</button>
            <button className="btn btn--primary" type="submit" disabled={Boolean(conflict)}>Lanjut pilih poli <Icon name="arrowRight" size={18} /></button>
          </div>
        </form>
      )}

      {step === 2 && (
        <div className="pt-form">
          <fieldset className="pt-poli">
            <legend className="visually-hidden">Poli tujuan</legend>
            {activePoli().map((p) => {
              const avail = availability(p.code, draft.date);
              const doctor = doctorOfPoli(p.code, draft.date);
              return (
                <label key={p.code} className="pt-poli__card" data-disabled={!avail.open || undefined}>
                  <input
                    type="radio"
                    name="poli"
                    value={p.code}
                    checked={draft.poli === p.code}
                    disabled={!avail.open}
                    onChange={() => { set('poli', p.code); setPoliError(''); }}
                  />
                  <span className="pt-poli__icon"><Icon name={poliIcon(p.code)} size={22} /></span>
                  <span className="pt-poli__name">{p.name}</span>
                  <span className="pt-poli__desc">{poliDesc(p)}</span>
                  <span className="pt-poli__meta">
                    {doctor.name}<br />
                    {avail.open ? `${fmtSlot(avail.slot)} · sisa ${avail.left} nomor` : avail.reason}
                  </span>
                </label>
              );
            })}
          </fieldset>
          {poliError && <p className="pt-alert" role="alert">{poliError}</p>}
          <div className="pt-actions">
            <button className="btn btn--outline pt-btn-outline" type="button" onClick={() => setStep(1)}><Icon name="arrowLeft" size={18} /> Kembali</button>
            <button className="btn btn--primary" type="button" onClick={goConfirm}>Lanjut ke konfirmasi <Icon name="arrowRight" size={18} /></button>
          </div>
        </div>
      )}

      {step === 3 && chosen && (
        <div className="pt-card pt-form">
          <dl className="pt-summary">
            <div><dt>Nama pasien</dt><dd>{patient.name}</dd></div>
            <div><dt>Jenis pasien</dt><dd>{draft.type}</dd></div>
            <div><dt>Poli</dt><dd>{chosen.name} · {chosen.room}</dd></div>
            <div><dt>Dokter</dt><dd>{doctorOfPoli(draft.poli, draft.date).name}</dd></div>
            <div><dt>Keluhan</dt><dd>{draft.complaint.trim() || 'Belum diisi (opsional)'}</dd></div>
            <div><dt>Tanggal kunjungan</dt><dd>{fmtLong(draft.date)}<br /><span className="pt-summary__sub">Jam praktik {fmtSlot(availability(draft.poli, draft.date).slot)}</span></dd></div>
          </dl>
          {conflict && (
            <p className="pt-alert" role="alert">
              {patient.name} sudah punya antrean aktif ({conflict.id}) di tanggal ini.
            </p>
          )}
          <div className="pt-actions pt-actions--split">
            <button className="pt-link-btn" type="button" onClick={() => setStep(1)}><Icon name="arrowLeft" size={16} /> Ubah pilihan</button>
            <button className="btn btn--primary" type="button" onClick={submit} disabled={Boolean(conflict) || busy}>{busy ? 'Mendaftarkan…' : 'Daftar antrean'}</button>
          </div>
        </div>
      )}

      {!API && <p className="pt-foot-note">Data contoh · belum terhubung ke server.</p>}

      <CalendarDialog
        open={calendarOpen}
        value={draft.date}
        onClose={() => setCalendarOpen(false)}
        onSelect={(iso) => { set('date', iso); setCalendarOpen(false); }}
      />

      <Dialog
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        title="Batalkan pendaftaran?"
        description="Data yang sudah kamu isi akan dihapus dan pendaftaran dimulai dari awal."
        footer={(
          <>
            <button className="btn btn--outline btn--sm" type="button" onClick={() => setConfirmCancel(false)}>Lanjutkan pendaftaran</button>
            <button className="btn btn--sm pt-btn-danger" type="button" onClick={restart}>Ya, batalkan dan mulai ulang</button>
          </>
        )}
      />
    </>
  );
}

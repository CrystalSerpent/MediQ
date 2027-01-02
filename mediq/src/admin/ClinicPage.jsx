import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import StatusChip from '../components/StatusChip.jsx';
import Dialog from './Dialog.jsx';
import { todayKey, useAdmin } from './AdminStore.jsx';
import { DAYS } from './data.js';
import { ROLE_LABEL, useAuth } from '../auth/AuthContext.jsx';
import { addStaff, listStaff, resetStaffPassword, setStaffActive } from '../auth/staff.js';
import { PATIENT_LIMIT, listPatients, setPatientActive } from '../auth/patients.js';
import { API } from '../server/api.js';
import ServerErrorDialog from '../server/ServerErrorDialog.jsx';
import './ClinicPage.css';

// Data klinik (khusus admin klinik): dokter, poli, akun staf, dan akun pasien.
// Tidak ada hapus permanen: dokter/poli/staf yang sudah punya riwayat hanya
// dinonaktifkan, supaya riwayat antrean & rekam medis tetap utuh.

const TABS = [
  { key: 'dokter', label: 'Dokter' },
  { key: 'poli', label: 'Poli' },
  { key: 'staf', label: 'Akun staf' },
  { key: 'pasien', label: 'Akun pasien' },
];

const ROLES = ['petugas', 'admin_klinik'];

function useField(initial) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const bind = (key) => ({
    value: values[key],
    onChange: (e) => {
      setValues((v) => ({ ...v, [key]: e.target.value }));
      setErrors((x) => ({ ...x, [key]: '', form: '' }));
    },
    'aria-invalid': errors[key] ? true : undefined,
    'aria-describedby': `${key}-err`,
  });
  return { values, setValues, errors, setErrors, bind };
}

function Err({ id, text }) {
  return text ? <p className="field__err" id={`${id}-err`}>{text}</p> : null;
}

const foot = (onClose, label, danger = false) => (
  <>
    <button type="button" className="btn btn--outline btn--sm" onClick={onClose}>Batal</button>
    <button type="submit" className={`btn btn--sm ${danger ? 'btn--danger' : 'btn--primary'}`}>{label}</button>
  </>
);

/* ------------------------------------------------------------------ Dokter */

// Dokter lain di poli yang sama yang aktif DAN praktik hari ini, untuk melanjutkan antrean.
const coverToday = (state, doctor) => state.doctors.filter((d) => d.poli === doctor.poli && d.active
  && d.id !== doctor.id && state.schedule[d.id]?.[todayKey()]);

function DoctorDialog({ target, onClose, onSaved }) {
  // target: null (tutup) | { mode: 'add' } | { mode: 'edit', doctor }
  const { state, dispatch, poliOf, activeInPoli } = useAdmin();
  const open = Boolean(target);
  const editing = target?.mode === 'edit' ? target.doctor : null;
  const f = useField({ name: '', spec: '', poli: '' });
  const [forKey, setForKey] = useState(null);
  const key = open ? (editing?.id ?? 'baru') : null;

  if (key !== forKey) {
    setForKey(key);
    if (open) {
      const firstPoli = state.poli.find((p) => p.active)?.code ?? '';
      f.setValues(editing ? { name: editing.name, spec: editing.spec ?? '', poli: editing.poli } : { name: '', spec: '', poli: firstPoli });
      f.setErrors({});
    }
  }

  const options = state.poli.filter((p) => p.active || p.code === editing?.poli);

  async function save() {
    const name = f.values.name.trim().replace(/\s+/g, ' ');
    const spec = f.values.spec.trim();
    const { poli } = f.values;
    const next = {};
    if (name.length < 3) next.name = 'Isi nama dokter beserta gelarnya, mis. dr. Ani Susanti.';
    else if (state.doctors.some((d) => d.id !== editing?.id && d.name.toLowerCase() === name.toLowerCase())) {
      next.name = 'Dokter dengan nama ini sudah terdaftar.';
    }
    if (!poli) next.poli = 'Pilih poli.';
    // pindah poli: poli lama jangan sampai kehilangan satu-satunya dokter saat antrean masih berjalan
    if (editing && poli && poli !== editing.poli && editing.active
      && coverToday(state, editing).length === 0 && activeInPoli(editing.poli) > 0) {
      next.poli = `${poliOf(editing.poli).name} masih punya ${activeInPoli(editing.poli)} antrean berjalan hari ini. Pindahkan setelah antrean selesai.`;
    }
    f.setErrors(next);
    if (Object.keys(next).length) return;
    if (editing) {
      if (!(await dispatch({ type: 'UPDATE_DOCTOR', id: editing.id, name, spec, poli }))) return;
      onSaved(`Data ${name} disimpan.`);
    } else {
      if (!(await dispatch({ type: 'ADD_DOCTOR', name, spec, poli }))) return;
      onSaved(`${name} ditambahkan. Atur jam praktiknya di Jadwal Dokter.`);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      onSubmit={save}
      title={editing ? `Ubah data ${editing.name}` : 'Tambah dokter'}
      description={editing ? undefined : 'Dokter baru mulai dengan semua hari libur dan kuota 20 pasien. Jam praktik diisi di menu Jadwal Dokter.'}
      footer={foot(onClose, editing ? 'Simpan' : 'Tambah dokter')}
    >
      <div className="field">
        <label htmlFor="name">Nama dan gelar</label>
        <input id="name" type="text" autoComplete="off" placeholder="dr. Ani Susanti" {...f.bind('name')} />
        <Err id="name" text={f.errors.name} />
      </div>
      <div className="field">
        <label htmlFor="spec">Spesialisasi <span className="cl-optional">(opsional)</span></label>
        <input id="spec" type="text" autoComplete="off" placeholder="Dokter umum, Sp.A, Sp.PD, …" {...f.bind('spec')} />
      </div>
      <div className="field">
        <label htmlFor="poli">Poli</label>
        <select id="poli" {...f.bind('poli')}>
          {options.length === 0 && <option value="">Belum ada poli aktif</option>}
          {options.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
        </select>
        <Err id="poli" text={f.errors.poli} />
      </div>
    </Dialog>
  );
}

function DoctorStatusDialog({ doctor, onClose, onSaved }) {
  const { state, dispatch, poliOf, activeInPoli } = useAdmin();
  const open = Boolean(doctor);
  const f = useField({ reason: '' });
  const [forId, setForId] = useState(null);
  if ((doctor?.id ?? null) !== forId) {
    setForId(doctor?.id ?? null);
    f.setValues({ reason: '' });
    f.setErrors({});
  }
  if (!doctor) return <Dialog open={false} onClose={onClose} />;

  const turningOff = doctor.active;
  const running = activeInPoli(doctor.poli);
  const blocked = turningOff && coverToday(state, doctor).length === 0 && running > 0
    ? `Masih ada ${running} antrean berjalan di ${poliOf(doctor.poli).name} hari ini dan tidak ada dokter lain yang praktik hari ini. Nonaktifkan setelah antrean selesai.`
    : '';
  const poliOff = !turningOff && !poliOf(doctor.poli).active;

  async function save() {
    if (blocked) return;
    if (turningOff && f.values.reason.trim().length < 3) {
      f.setErrors({ reason: 'Tulis alasan singkat, mis. pindah tugas atau cuti panjang.' });
      return;
    }
    if (!(await dispatch({ type: 'SET_DOCTOR_ACTIVE', id: doctor.id, active: !turningOff, reason: f.values.reason.trim() }))) return;
    onSaved(turningOff ? `${doctor.name} dinonaktifkan.` : `${doctor.name} aktif kembali.`);
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      onSubmit={save}
      title={turningOff ? `Nonaktifkan ${doctor.name}?` : `Aktifkan ${doctor.name}?`}
      description={turningOff
        ? 'Dokter tidak tampil di jadwal dan pasien tidak bisa mendaftar ke dokter ini. Riwayat antrean dan rekam medis tetap tersimpan.'
        : 'Dokter tampil lagi di jadwal dengan jam praktik dan kuota yang terakhir disimpan.'}
      footer={blocked ? (
        <button type="button" className="btn btn--outline btn--sm" onClick={onClose}>Tutup</button>
      ) : foot(onClose, turningOff ? 'Nonaktifkan' : 'Aktifkan', turningOff)}
    >
      {blocked && <p className="form-alert" role="alert">{blocked}</p>}
      {poliOff && (
        <p className="cl-note">{poliOf(doctor.poli).name} sedang nonaktif. Pasien baru bisa mendaftar setelah poli diaktifkan.</p>
      )}
      {turningOff && !blocked && (
        <div className="field">
          <label htmlFor="reason">Alasan</label>
          <textarea id="reason" placeholder="Mis. pindah tugas, cuti panjang" {...f.bind('reason')} />
          <Err id="reason" text={f.errors.reason} />
          <span className="field__hint-sm">Dicatat di riwayat perubahan jadwal.</span>
        </div>
      )}
    </Dialog>
  );
}

function DoctorTab({ onMessage }) {
  const { state, poliOf } = useAdmin();
  const [show, setShow] = useState('aktif');
  const [edit, setEdit] = useState(null);
  const [toggle, setToggle] = useState(null);
  const rows = state.doctors.filter((d) => (show === 'semua' ? true : show === 'aktif' ? d.active : !d.active));
  const inactive = state.doctors.filter((d) => !d.active).length;

  return (
    <section className="adm-panel">
      <div className="adm-panel__head">
        <h2>{rows.length} dokter{show === 'aktif' ? ' aktif' : show === 'nonaktif' ? ' nonaktif' : ''}</h2>
        <div className="cl-tools">
          <div className="field cl-filter">
            <label htmlFor="saring-dokter" className="visually-hidden">Tampilkan</label>
            <select id="saring-dokter" value={show} onChange={(e) => setShow(e.target.value)}>
              <option value="aktif">Dokter aktif</option>
              <option value="nonaktif">Nonaktif ({inactive})</option>
              <option value="semua">Semua dokter</option>
            </select>
          </div>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => setEdit({ mode: 'add' })}>Tambah dokter</button>
        </div>
      </div>
      {rows.length === 0 ? (
        <p className="adm-empty">{show === 'nonaktif' ? 'Tidak ada dokter nonaktif.' : 'Belum ada dokter.'}</p>
      ) : (
        <div className="adm-table-wrap">
          <table className="adm-table cl-table">
            <caption className="visually-hidden">Daftar dokter</caption>
            <thead>
              <tr>
                <th scope="col">Dokter</th>
                <th scope="col">Poli</th>
                <th scope="col">Hari praktik</th>
                <th scope="col">Kuota/hari</th>
                <th scope="col">Status</th>
                <th scope="col"><span className="visually-hidden">Aksi</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => {
                const days = DAYS.filter((day) => state.schedule[d.id]?.[day.key]);
                return (
                  <tr key={d.id} className={d.active ? undefined : 'is-inactive'}>
                    <th scope="row">
                      <span className="cl-name">{d.name}</span>
                      <span className="cl-sub">{d.spec || '—'}</span>
                    </th>
                    <td>{poliOf(d.poli).name}</td>
                    <td className={days.length ? undefined : 'muted'}>
                      {days.length ? days.map((day) => day.short).join(', ') : (
                        <>Belum diatur · <Link to="/admin/jadwal">atur jadwal</Link></>
                      )}
                    </td>
                    <td className="num">{state.quota[d.id]}</td>
                    <td><StatusChip tone={d.active ? 'ok' : 'off'}>{d.active ? 'Aktif' : 'Nonaktif'}</StatusChip></td>
                    <td className="actions">
                      <span className="cl-actions">
                        <button type="button" className="btn btn--quiet" onClick={() => setEdit({ mode: 'edit', doctor: d })}>
                          Ubah<span className="visually-hidden"> data {d.name}</span>
                        </button>
                        <button type="button" className={`btn btn--quiet ${d.active ? 'btn--danger-text' : ''}`} onClick={() => setToggle(d)}>
                          {d.active ? 'Nonaktifkan' : 'Aktifkan'}<span className="visually-hidden"> {d.name}</span>
                        </button>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <DoctorDialog target={edit} onClose={() => setEdit(null)} onSaved={(t) => { setEdit(null); onMessage(t); }} />
      <DoctorStatusDialog doctor={toggle} onClose={() => setToggle(null)} onSaved={(t) => { setToggle(null); onMessage(t); }} />
    </section>
  );
}

/* -------------------------------------------------------------------- Poli */

function PoliDialog({ target, onClose, onSaved }) {
  const { state, dispatch } = useAdmin();
  const open = Boolean(target);
  const editing = target?.mode === 'edit' ? target.poli : null;
  const f = useField({ code: '', name: '', room: '', desc: '' });
  const [forKey, setForKey] = useState(null);
  const key = open ? (editing?.code ?? 'baru') : null;

  if (key !== forKey) {
    setForKey(key);
    if (open) {
      const used = new Set(state.poli.map((p) => p.code));
      const freeCode = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').find((c) => !used.has(c)) ?? '';
      f.setValues(editing
        ? { code: editing.code, name: editing.name, room: editing.room, desc: editing.desc ?? '' }
        : { code: freeCode, name: '', room: '', desc: '' });
      f.setErrors({});
    }
  }

  async function save() {
    const code = f.values.code.trim().toUpperCase();
    const name = f.values.name.trim().replace(/\s+/g, ' ');
    const room = f.values.room.trim();
    const desc = f.values.desc.trim();
    const next = {};
    if (!editing) {
      if (!/^[A-Z]$/.test(code)) next.code = 'Isi satu huruf A–Z.';
      else if (state.poli.some((p) => p.code === code)) next.code = `Kode ${code} sudah dipakai ${state.poli.find((p) => p.code === code).name}.`;
    }
    if (name.length < 3) next.name = 'Isi nama poli, mis. Poli Anak.';
    else if (state.poli.some((p) => p.code !== editing?.code && p.name.toLowerCase() === name.toLowerCase())) next.name = 'Nama poli ini sudah ada.';
    if (!room) next.room = 'Isi ruang praktik, mis. Ruang 5.';
    f.setErrors(next);
    if (Object.keys(next).length) return;
    if (editing) {
      if (!(await dispatch({ type: 'UPDATE_POLI', code: editing.code, patch: { name, room, desc } }))) return;
      onSaved(`${name} disimpan.`);
    } else {
      if (!(await dispatch({ type: 'ADD_POLI', poli: { code, name, room, desc } }))) return;
      onSaved(`${name} ditambahkan. Tambahkan dokter untuk poli ini supaya bisa menerima antrean.`);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      onSubmit={save}
      title={editing ? `Ubah ${editing.name}` : 'Tambah poli'}
      footer={foot(onClose, editing ? 'Simpan' : 'Tambah poli')}
    >
      <div className="field">
        <label htmlFor="code">Kode antrean</label>
        {editing ? (
          <p className="cl-code-fixed"><span className="cl-code">{editing.code}</span> Kode tidak bisa diubah karena sudah dipakai di nomor antrean.</p>
        ) : (
          <>
            <input id="code" type="text" maxLength={1} autoComplete="off" className="cl-code-input" {...f.bind('code')} />
            <span className="field__hint-sm">Satu huruf, jadi awalan nomor antrean: {(f.values.code || 'E').toUpperCase()}-001.</span>
            <Err id="code" text={f.errors.code} />
          </>
        )}
      </div>
      <div className="field">
        <label htmlFor="name">Nama poli</label>
        <input id="name" type="text" autoComplete="off" placeholder="Poli Anak" {...f.bind('name')} />
        <Err id="name" text={f.errors.name} />
      </div>
      <div className="field">
        <label htmlFor="room">Ruang</label>
        <input id="room" type="text" autoComplete="off" placeholder="Ruang 5" {...f.bind('room')} />
        <Err id="room" text={f.errors.room} />
      </div>
      <div className="field">
        <label htmlFor="desc">Deskripsi <span className="cl-optional">(opsional)</span></label>
        <textarea id="desc" placeholder="Layanan singkat yang tampil untuk pasien" {...f.bind('desc')} />
      </div>
    </Dialog>
  );
}

function PoliStatusDialog({ poli, onClose, onSaved }) {
  const { dispatch, activeInPoli } = useAdmin();
  if (!poli) return <Dialog open={false} onClose={onClose} />;
  const turningOff = poli.active;
  const running = activeInPoli(poli.code);
  const blocked = turningOff && running > 0
    ? `Masih ada ${running} antrean berjalan di ${poli.name} hari ini. Nonaktifkan setelah antrean selesai.`
    : '';
  const save = async () => {
    if (blocked) return;
    if (!(await dispatch({ type: 'UPDATE_POLI', code: poli.code, patch: { active: !turningOff } }))) return;
    onSaved(turningOff ? `${poli.name} dinonaktifkan.` : `${poli.name} aktif kembali.`);
  };
  return (
    <Dialog
      open
      onClose={onClose}
      onSubmit={save}
      title={turningOff ? `Nonaktifkan ${poli.name}?` : `Aktifkan ${poli.name}?`}
      description={turningOff
        ? 'Poli tidak tampil untuk pasien dan tidak menerima pendaftaran baru. Riwayat antrean tetap tersimpan.'
        : 'Poli tampil lagi untuk pasien dan bisa menerima pendaftaran bila ada dokter aktif.'}
      footer={blocked ? (
        <button type="button" className="btn btn--outline btn--sm" onClick={onClose}>Tutup</button>
      ) : foot(onClose, turningOff ? 'Nonaktifkan' : 'Aktifkan', turningOff)}
    >
      {blocked && <p className="form-alert" role="alert">{blocked}</p>}
    </Dialog>
  );
}

function PoliTab({ onMessage }) {
  const { state } = useAdmin();
  const [edit, setEdit] = useState(null);
  const [toggle, setToggle] = useState(null);
  return (
    <section className="adm-panel">
      <div className="adm-panel__head">
        <h2>{state.poli.length} poli</h2>
        <button type="button" className="btn btn--primary btn--sm" onClick={() => setEdit({ mode: 'add' })}>Tambah poli</button>
      </div>
      <div className="adm-table-wrap">
        <table className="adm-table cl-table">
          <caption className="visually-hidden">Daftar poli</caption>
          <thead>
            <tr>
              <th scope="col">Kode</th>
              <th scope="col">Poli</th>
              <th scope="col">Ruang</th>
              <th scope="col">Dokter aktif</th>
              <th scope="col">Status</th>
              <th scope="col"><span className="visually-hidden">Aksi</span></th>
            </tr>
          </thead>
          <tbody>
            {state.poli.map((p) => {
              const doctors = state.doctors.filter((d) => d.poli === p.code && d.active);
              return (
                <tr key={p.code} className={p.active ? undefined : 'is-inactive'}>
                  <td><span className="cl-code">{p.code}</span></td>
                  <th scope="row">
                    <span className="cl-name">{p.name}</span>
                    <span className="cl-sub cl-wrap">{p.desc || '—'}</span>
                  </th>
                  <td>{p.room}</td>
                  <td className={doctors.length ? undefined : 'cl-warn'}>
                    {doctors.length ? doctors.map((d) => d.name).join(', ') : 'Belum ada dokter'}
                  </td>
                  <td><StatusChip tone={p.active ? 'ok' : 'off'}>{p.active ? 'Aktif' : 'Nonaktif'}</StatusChip></td>
                  <td className="actions">
                    <span className="cl-actions">
                      <button type="button" className="btn btn--quiet" onClick={() => setEdit({ mode: 'edit', poli: p })}>
                        Ubah<span className="visually-hidden"> {p.name}</span>
                      </button>
                      <button type="button" className={`btn btn--quiet ${p.active ? 'btn--danger-text' : ''}`} onClick={() => setToggle(p)}>
                        {p.active ? 'Nonaktifkan' : 'Aktifkan'}<span className="visually-hidden"> {p.name}</span>
                      </button>
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <PoliDialog target={edit} onClose={() => setEdit(null)} onSaved={(t) => { setEdit(null); onMessage(t); }} />
      <PoliStatusDialog poli={toggle} onClose={() => setToggle(null)} onSaved={(t) => { setToggle(null); onMessage(t); }} />
    </section>
  );
}

/* -------------------------------------------------------------------- Staf */

function StaffDialog({ open, onClose, onCreated }) {
  const f = useField({ name: '', username: '', email: '', role: 'petugas' });
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) { f.setValues({ name: '', username: '', email: '', role: 'petugas' }); f.setErrors({}); }
  }

  async function save() {
    const name = f.values.name.trim().replace(/\s+/g, ' ');
    const username = f.values.username.trim().toLowerCase();
    const email = f.values.email.trim().toLowerCase();
    const next = {};
    if (name.length < 3) next.name = 'Isi nama lengkap staf.';
    if (!/^[a-z0-9._]{3,20}$/.test(username)) next.username = '3–20 karakter: huruf kecil, angka, titik, atau garis bawah.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) next.email = 'Isi email yang valid, mis. nama@klinik-mediq.id.';
    if (Object.keys(next).length) { f.setErrors(next); return; }
    const result = await addStaff({ name, username, email, role: f.values.role });
    if (result.error) { f.setErrors(result.error); return; }
    onCreated({ name, username, password: result.password });
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      onSubmit={save}
      title="Tambah akun staf"
      description="Kata sandi sementara dibuat otomatis dan hanya ditampilkan sekali."
      footer={foot(onClose, 'Buat akun')}
    >
      <div className="field">
        <label htmlFor="name">Nama lengkap</label>
        <input id="name" type="text" autoComplete="off" {...f.bind('name')} />
        <Err id="name" text={f.errors.name} />
      </div>
      <div className="field">
        <label htmlFor="username">Username</label>
        <input id="username" type="text" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="mis. dewi" {...f.bind('username')} />
        <Err id="username" text={f.errors.username} />
      </div>
      <div className="field">
        <label htmlFor="email">Email</label>
        <input id="email" type="email" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="nama@klinik-mediq.id" {...f.bind('email')} />
        <Err id="email" text={f.errors.email} />
      </div>
      <fieldset className="field cl-roles">
        <legend>Peran</legend>
        {ROLES.map((r) => (
          <label key={r} className="cl-role">
            <input type="radio" name="role" value={r} checked={f.values.role === r}
              onChange={() => f.setValues((v) => ({ ...v, role: r }))} />
            <span>
              <strong>{ROLE_LABEL[r]}</strong>
              <small>{r === 'petugas' ? 'Hanya menu Antrean.' : 'Semua menu: antrean, jadwal, data klinik.'}</small>
            </span>
          </label>
        ))}
      </fieldset>
    </Dialog>
  );
}

function PasswordDialog({ info, onClose }) {
  const [copied, setCopied] = useState(false);
  const [forUser, setForUser] = useState(null);
  if ((info?.username ?? null) !== forUser) { setForUser(info?.username ?? null); setCopied(false); }
  const copy = async () => {
    try { await navigator.clipboard.writeText(info.password); setCopied(true); } catch { setCopied(false); }
  };
  return (
    <Dialog
      open={Boolean(info)}
      onClose={onClose}
      onSubmit={onClose}
      title={info?.reset ? 'Kata sandi baru' : 'Akun dibuat'}
      description={info ? `Berikan kata sandi ini kepada ${info.name}. Kata sandi tidak bisa dilihat lagi setelah jendela ini ditutup.` : ''}
      footer={<button type="submit" className="btn btn--primary btn--sm">Selesai</button>}
    >
      {info && (
        <dl className="cl-cred">
          <div><dt>Username</dt><dd>{info.username}</dd></div>
          <div>
            <dt>Kata sandi sementara</dt>
            <dd>
              <code>{info.password}</code>
              <button type="button" className="btn btn--quiet" onClick={copy}>{copied ? 'Tersalin' : 'Salin'}</button>
            </dd>
          </div>
        </dl>
      )}
    </Dialog>
  );
}

function StaffStatusDialog({ staff, onClose, onSaved, onError }) {
  if (!staff) return <Dialog open={false} onClose={onClose} />;
  const turningOff = staff.active;
  const save = async () => {
    try {
      await setStaffActive(staff.username, !turningOff);
    } catch (error) { onError(error.message); return; }
    onSaved(turningOff ? `Akun ${staff.user.name} dinonaktifkan.` : `Akun ${staff.user.name} aktif kembali.`);
  };
  return (
    <Dialog
      open
      onClose={onClose}
      onSubmit={save}
      title={turningOff ? `Nonaktifkan akun ${staff.user.name}?` : `Aktifkan akun ${staff.user.name}?`}
      description={turningOff
        ? 'Staf ini tidak bisa masuk lagi sampai akunnya diaktifkan. Riwayat yang ia catat tetap tersimpan.'
        : 'Staf ini bisa masuk lagi dengan kata sandi yang terakhir.'}
      footer={foot(onClose, turningOff ? 'Nonaktifkan' : 'Aktifkan', turningOff)}
    />
  );
}

function ResetDialog({ staff, onClose, onDone, onError }) {
  if (!staff) return <Dialog open={false} onClose={onClose} />;
  const save = async () => {
    try {
      const password = await resetStaffPassword(staff.username);
      onDone({ name: staff.user.name, username: staff.username, password, reset: true });
    } catch (error) { onError(error.message); }
  };
  return (
    <Dialog
      open
      onClose={onClose}
      onSubmit={save}
      title={`Reset kata sandi ${staff.user.name}?`}
      description="Kata sandi lama langsung tidak berlaku. Sistem membuat kata sandi sementara yang baru."
      footer={foot(onClose, 'Reset kata sandi', true)}
    />
  );
}

function StaffTab({ onMessage }) {
  const { user } = useAuth();
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);
  const [cred, setCred] = useState(null);
  const [toggle, setToggle] = useState(null);
  const [reset, setReset] = useState(null);
  const refresh = () => listStaff().then(setList).catch((e) => setError(e.message));
  useEffect(() => { refresh(); }, []);
  if (!list) return <><p className="adm-empty" role="status">Memuat akun staf…</p><ServerErrorDialog message={error} onClose={() => setError('')} /></>;
  const activeAdmins = list.filter((s) => s.active && s.user.role === 'admin_klinik').length;

  return (
    <section className="adm-panel">
      <div className="adm-panel__head">
        <h2>{list.length} akun staf</h2>
        <button type="button" className="btn btn--primary btn--sm" onClick={() => setAdding(true)}>Tambah akun</button>
      </div>
      <div className="adm-table-wrap">
        <table className="adm-table cl-table">
          <caption className="visually-hidden">Daftar akun staf</caption>
          <thead>
            <tr>
              <th scope="col">Nama</th>
              <th scope="col">Username</th>
              <th scope="col">Peran</th>
              <th scope="col">Status</th>
              <th scope="col"><span className="visually-hidden">Aksi</span></th>
            </tr>
          </thead>
          <tbody>
            {list.map((s) => {
              const self = s.username === user.username || s.user.name === user.name;
              const lastAdmin = s.active && s.user.role === 'admin_klinik' && activeAdmins === 1;
              return (
                <tr key={s.username} className={s.active ? undefined : 'is-inactive'}>
                  <th scope="row">
                    <span className="cl-name">{s.user.name}{self && <span className="cl-you"> (kamu)</span>}</span>
                    <span className="cl-sub">{s.email}</span>
                  </th>
                  <td>{s.username}</td>
                  <td>{ROLE_LABEL[s.user.role]}</td>
                  <td><StatusChip tone={s.active ? 'ok' : 'off'}>{s.active ? 'Aktif' : 'Nonaktif'}</StatusChip></td>
                  <td className="actions">
                    <span className="cl-actions">
                      <button type="button" className="btn btn--quiet" onClick={() => setReset(s)} disabled={!s.active}>
                        Reset kata sandi<span className="visually-hidden"> {s.user.name}</span>
                      </button>
                      <button
                        type="button"
                        className={`btn btn--quiet ${s.active ? 'btn--danger-text' : ''}`}
                        onClick={() => setToggle(s)}
                        disabled={self || lastAdmin}
                        title={self ? 'Tidak bisa menonaktifkan akun sendiri' : lastAdmin ? 'Harus ada minimal satu admin klinik aktif' : undefined}
                      >
                        {s.active ? 'Nonaktifkan' : 'Aktifkan'}<span className="visually-hidden"> {s.user.name}</span>
                      </button>
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="cl-foot">
        {API
          ? 'Akun yang ditambahkan di sini bisa langsung dipakai di halaman masuk staf.'
          : 'Akun yang ditambahkan di sini tersimpan di browser ini dan bisa langsung dipakai di halaman masuk staf.'}
      </p>
      <StaffDialog open={adding} onClose={() => setAdding(false)} onCreated={(c) => { setAdding(false); refresh(); setCred(c); }} />
      <PasswordDialog info={cred} onClose={() => { if (cred) onMessage(cred.reset ? `Kata sandi ${cred.name} sudah direset.` : `Akun ${cred.name} siap dipakai.`); setCred(null); }} />
      <StaffStatusDialog onError={setError} staff={toggle} onClose={() => setToggle(null)} onSaved={(t) => { setToggle(null); refresh(); onMessage(t); }} />
      <ResetDialog onError={setError} staff={reset} onClose={() => setReset(null)} onDone={(c) => { setReset(null); setCred(c); }} />
      <ServerErrorDialog message={error} onClose={() => setError('')} />
    </section>
  );
}

/* ------------------------------------------------------------ Akun pasien */

// Pasien mendaftar sendiri dengan Google, jadi di sini tidak ada tambah akun atau reset kata sandi.
function PatientStatusDialog({ patient, onClose, onSaved, onError }) {
  if (!patient) return <Dialog open={false} onClose={onClose} />;
  const turningOff = patient.active;
  const save = async () => {
    try {
      await setPatientActive(patient.id, !turningOff);
    } catch (error) { onClose(); onError(error.message); return; }
    onSaved(turningOff ? `Akun ${patient.name} dinonaktifkan.` : `Akun ${patient.name} aktif kembali.`);
  };
  return (
    <Dialog
      open
      onClose={onClose}
      onSubmit={save}
      title={turningOff ? `Nonaktifkan akun ${patient.name}?` : `Aktifkan akun ${patient.name}?`}
      description={turningOff
        ? 'Pasien ini langsung keluar dan tidak bisa masuk sampai akunnya diaktifkan. Antrean dan rekam medisnya tetap tersimpan.'
        : 'Pasien ini bisa masuk lagi dengan akun Google yang sama. Cocokkan dulu KTP-nya dengan nama di akun.'}
      footer={foot(onClose, turningOff ? 'Nonaktifkan' : 'Aktifkan', turningOff)}
    />
  );
}

function PatientTab({ onMessage }) {
  const [search, setSearch] = useState('');
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  const [toggle, setToggle] = useState(null);
  const [version, setVersion] = useState(0);

  // Dicari setelah berhenti mengetik; balasan untuk kata kunci lama diabaikan.
  useEffect(() => {
    let current = true;
    const t = setTimeout(() => {
      listPatients(search).then((rows) => { if (current) setList(rows); }).catch((e) => { if (current) setError(e.message); });
    }, search ? 300 : 0);
    return () => { current = false; clearTimeout(t); };
  }, [search, version]);

  const full = list?.length === PATIENT_LIMIT;
  return (
    <section className="adm-panel">
      <div className="adm-panel__head">
        <h2 role="status">{list ? `${list.length} akun pasien${full ? ' terbaru' : search.trim() ? ' ditemukan' : ''}` : 'Akun pasien'}</h2>
        <div className="field cl-search">
          <label htmlFor="cari-pasien" className="visually-hidden">Cari nama atau email pasien</label>
          <input id="cari-pasien" type="text" autoComplete="off" placeholder="Cari nama atau email" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>
      {!list && <p className="adm-empty">Memuat akun pasien…</p>}
      {list?.length === 0 && (
        <p className="adm-empty">{search.trim() ? `Tidak ada akun dengan nama atau email "${search.trim()}".` : 'Belum ada akun pasien.'}</p>
      )}
      {list?.length > 0 && (
        <div className="adm-table-wrap">
          <table className="adm-table cl-table">
            <caption className="visually-hidden">Daftar akun pasien</caption>
            <thead>
              <tr>
                <th scope="col">Nama</th>
                <th scope="col">Nomor HP</th>
                <th scope="col">Status</th>
                <th scope="col"><span className="visually-hidden">Aksi</span></th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id} className={p.active ? undefined : 'is-inactive'}>
                  <th scope="row">
                    <span className="cl-name">{p.name}</span>
                    <span className="cl-sub">{p.email}</span>
                  </th>
                  <td>{p.phone || 'Belum diisi'}</td>
                  <td><StatusChip tone={p.active ? 'ok' : 'off'}>{p.active ? 'Aktif' : 'Nonaktif'}</StatusChip></td>
                  <td className="actions">
                    <button type="button" className={`btn btn--quiet ${p.active ? 'btn--danger-text' : ''}`} onClick={() => setToggle(p)}>
                      {p.active ? 'Nonaktifkan' : 'Aktifkan'}<span className="visually-hidden"> {p.name}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="cl-foot">
        {full
          ? `Hanya ${PATIENT_LIMIT} akun terbaru yang ditampilkan. Cari nama atau email untuk menemukan yang lain.`
          : 'Hanya pasien yang punya akun. Pasien walk-in tanpa akun tidak ada di daftar ini.'}
      </p>
      <PatientStatusDialog
        patient={toggle}
        onClose={() => setToggle(null)}
        onError={setError}
        onSaved={(t) => { setToggle(null); setVersion((v) => v + 1); onMessage(t); }}
      />
      <ServerErrorDialog message={error} onClose={() => setError('')} />
    </section>
  );
}

/* -------------------------------------------------------------- Halaman */

export default function ClinicPage() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.key === params.get('tab')) ? params.get('tab') : 'dokter';
  const [message, setMessage] = useState('');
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
          <h1>Data klinik</h1>
          <p>Kelola dokter, poli, akun staf, dan akun pasien. Data yang sudah dipakai tidak dihapus, hanya dinonaktifkan.</p>
        </div>
      </header>

      <div className="adm-tabs" role="tablist" aria-label="Bagian data klinik" onKeyDown={onKey}>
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
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'dokter' && <DoctorTab onMessage={setMessage} />}
        {tab === 'poli' && <PoliTab onMessage={setMessage} />}
        {tab === 'staf' && <StaffTab onMessage={setMessage} />}
        {tab === 'pasien' && <PatientTab onMessage={setMessage} />}
      </div>

      <p className="adm-toast" role="status" aria-live="polite">{message}</p>
    </>
  );
}

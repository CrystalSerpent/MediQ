import { useId, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import LoginShell from './LoginShell.jsx';

const normalizePhone = (value) => {
  const d = value.replace(/\D/g, '');
  return d.startsWith('62') ? `0${d.slice(2)}` : d;
};

function validate(form) {
  const errors = {};
  if (form.name.trim().length < 3) errors.name = 'Isi nama lengkap sesuai KTP (minimal 3 huruf).';
  const nik = form.nik.replace(/\s/g, '');
  if (!/^\d{16}$/.test(nik)) errors.nik = 'NIK harus 16 digit angka, sesuai KTP.';
  if (!/^08\d{8,12}$/.test(normalizePhone(form.phone))) errors.phone = 'Nomor HP diawali 08, 10–14 digit.';
  if (!form.agree) errors.agree = 'Centang persetujuan untuk melanjutkan.';
  return errors;
}

// /lengkapi-data: sekali saja setelah login Google pertama (tampilan "Regis" di Figma).
export default function CompleteProfilePage() {
  const { user, completeProfile, logout } = useAuth();
  const navigate = useNavigate();
  const uid = useId();
  const refs = { name: useRef(null), nik: useRef(null), phone: useRef(null), agree: useRef(null) };
  const [form, setForm] = useState({ name: user?.name ?? '', nik: '', phone: '', agree: false });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  if (!user || user.role !== 'pasien') return <Navigate to="/masuk" replace />;
  if (!user.needsProfile) return <Navigate to="/pasien" replace />;

  const set = (key) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setForm((f) => ({ ...f, [key]: value }));
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    if (busy) return;
    const found = validate(form);
    setErrors(found);
    const first = ['name', 'nik', 'phone', 'agree'].find((k) => found[k]);
    if (first) { refs[first].current?.focus(); return; }
    setBusy(true);
    try {
      await completeProfile({ name: form.name.trim(), nik: form.nik.replace(/\s/g, ''), phone: normalizePhone(form.phone) });
    } catch (error) {
      setBusy(false);
      if (error.status === 401) { logout(); return; }
      const key = { HP_TIDAK_VALID: 'phone', DATA_TIDAK_VALID: 'name' }[error.kode] ?? 'nik';
      setErrors({ [key]: error.message });
      refs[key].current?.focus();
      return;
    }
    navigate('/pasien', { replace: true });
  };

  const err = (key) => errors[key] && <p className="lf__err" id={`${uid}-${key}-err`}>{errors[key]}</p>;
  const aria = (key) => ({ 'aria-invalid': Boolean(errors[key]), 'aria-describedby': errors[key] ? `${uid}-${key}-err` : undefined });

  return (
    <LoginShell variant="daftar">
      <h1>Lengkapi data pasien</h1>
      <p className="login__intro">
        Masuk sebagai <strong>{user.email}</strong>. Data ini dipakai klinik untuk mencocokkan rekam medis.
      </p>

      <form onSubmit={onSubmit} noValidate>
        <div className="lf">
          <label htmlFor={`${uid}-name`}>Nama lengkap</label>
          <input ref={refs.name} id={`${uid}-name`} type="text" autoComplete="name" placeholder="Sesuai KTP" value={form.name} onChange={set('name')} {...aria('name')} />
          {err('name')}
        </div>
        <div className="lf">
          <label htmlFor={`${uid}-nik`}>NIK</label>
          <input ref={refs.nik} id={`${uid}-nik`} type="text" inputMode="numeric" autoComplete="off" placeholder="16 digit sesuai KTP" value={form.nik} onChange={set('nik')} {...aria('nik')} />
          {err('nik')}
        </div>
        <div className="lf">
          <label htmlFor={`${uid}-phone`}>Nomor HP</label>
          <input ref={refs.phone} id={`${uid}-phone`} type="tel" autoComplete="tel" placeholder="Contoh: 0812 3456 7890" value={form.phone} onChange={set('phone')} {...aria('phone')} />
          {err('phone')}
        </div>
        <div className="lf lf--check">
          <label className="lf__check">
            <input ref={refs.agree} type="checkbox" checked={form.agree} onChange={set('agree')} {...aria('agree')} />
            <span>Saya setuju data ini dipakai klinik untuk pendaftaran antrean dan rekam medis.</span>
          </label>
          {err('agree')}
        </div>

        <button className="btn login__submit" type="submit" disabled={busy} aria-busy={busy}>{busy ? 'Menyimpan…' : 'Simpan dan lanjutkan'}</button>
      </form>

      <div className="login__links">
        <p className="login__note">
          Bukan akunmu? <button className="login__link-btn" type="button" onClick={logout}>Keluar dan pakai akun lain</button>
        </p>
      </div>
    </LoginShell>
  );
}

import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import Dialog from '../admin/Dialog.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { getProfile, saveProfile } from '../auth/profiles.js';
import { usePatient } from './PatientStore.jsx';
import { fmtShort, poliOf, doctorOfPoli } from './data.js';
import { Avatar, BookingChip, Icon, PageHead } from './ui.jsx';

const maskNik = (nik) => (nik ? `${nik.slice(0, 4)} •••• •••• ${nik.slice(-4)}` : '—');
const fmtJoined = (iso) => (iso ? new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso)) : '—');

// /pasien/profil: profil pasien (Figma "Profil Pasien").
export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const { bookings, dispatch } = usePatient();
  const uid = useId();
  const [profile, setProfile] = useState(() => getProfile(user.uid) ?? {});
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '' });
  const [errors, setErrors] = useState({});
  const [saved, setSaved] = useState('');

  const recent = [...bookings].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 3);

  const startEdit = () => {
    setForm({ name: profile.name ?? user.name, phone: profile.phone ?? '' });
    setErrors({});
    setEditing(true);
  };

  const save = () => {
    const found = {};
    if (form.name.trim().length < 3) found.name = 'Nama minimal 3 huruf.';
    const phone = form.phone.replace(/\D/g, '').replace(/^62/, '0');
    if (!/^08\d{8,12}$/.test(phone)) found.phone = 'Nomor HP diawali 08, 10–14 digit.';
    setErrors(found);
    if (Object.keys(found).length) return;
    const next = { ...profile, name: form.name.trim(), phone };
    saveProfile(user.uid, next);
    updateUser({ name: next.name });
    dispatch({ type: 'RENAME_SELF', name: next.name });
    setProfile(next);
    setEditing(false);
    setSaved('Profil tersimpan.');
  };

  return (
    <>
      <PageHead crumbs={[{ label: 'Akun' }, { label: 'Profil' }]} title="Profil" />
      <p className="pt-saved" role="status">{saved}</p>

      <div className="pt-profile">
        <div className="pt-profile__left">
          <section className="pt-card pt-profile__card" aria-label="Ringkasan akun">
            <Avatar name={user.name} size="xl" />
            <h2>{user.name}</h2>
            <p>{user.email}<br />{profile.phone || '—'}</p>
            <div className="pt-profile__chips">
              <span className="pt-tag">Pasien</span>
              <span className="pt-tag pt-tag--ok">Akun aktif</span>
            </div>
          </section>
          <button className="btn btn--primary pt-profile__btn" type="button" onClick={startEdit}>Ubah profil</button>
          <Link className="btn btn--outline pt-btn-outline pt-profile__btn" to="/pasien/pengaturan"><Icon name="settings" size={18} />Pengaturan akun</Link>
        </div>

        <div className="pt-profile__right">
          <section className="pt-card" aria-labelledby={`${uid}-info`}>
            <h2 className="pt-card__title pt-card__title--plain" id={`${uid}-info`}>Informasi profil</h2>
            <dl className="pt-summary">
              <div><dt>Nama lengkap</dt><dd>{user.name}</dd></div>
              <div><dt>NIK</dt><dd>{maskNik(profile.nik)}</dd></div>
              <div><dt>Email</dt><dd>{user.email}</dd></div>
              <div><dt>Nomor HP</dt><dd>{profile.phone || '—'}</dd></div>
              <div><dt>Masuk dengan</dt><dd>Google</dd></div>
              <div><dt>Bergabung sejak</dt><dd>{fmtJoined(profile.joinedAt)}</dd></div>
            </dl>
          </section>

          <section className="pt-card" aria-labelledby={`${uid}-recent`}>
            <div className="pt-card__titlebar">
              <h2 className="pt-card__title pt-card__title--plain" id={`${uid}-recent`}>Antrean terakhir</h2>
              <Link className="pt-link" to="/pasien/riwayat">Lihat semua</Link>
            </div>
            {recent.length === 0 ? <p className="pt-empty">Belum ada antrean.</p> : (
              <ul className="pt-recent">
                {recent.map((b) => (
                  <li key={b.key}>
                    <strong>{b.id}</strong>
                    <span>{poliOf(b.poli).name} · {doctorOfPoli(b.poli).name}<small>{fmtShort(b.date)} · {b.patientName}</small></span>
                    <BookingChip status={b.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <Dialog
        open={editing}
        onClose={() => setEditing(false)}
        title="Ubah profil"
        description="NIK dan email Google tidak bisa diubah di sini. Hubungi klinik bila NIK salah."
        onSubmit={save}
        footer={(
          <>
            <button className="btn btn--outline btn--sm" type="button" onClick={() => setEditing(false)}>Batal</button>
            <button className="btn btn--primary btn--sm" type="submit">Simpan</button>
          </>
        )}
      >
        <div className="field">
          <label htmlFor={`${uid}-nama`}>Nama lengkap</label>
          <input id={`${uid}-nama`} type="text" autoComplete="name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? `${uid}-nama-err` : undefined} />
          {errors.name && <p className="field__err" id={`${uid}-nama-err`}>{errors.name}</p>}
        </div>
        <div className="field">
          <label htmlFor={`${uid}-hp`}>Nomor HP</label>
          <input id={`${uid}-hp`} type="tel" autoComplete="tel" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? `${uid}-hp-err` : undefined} />
          {errors.phone && <p className="field__err" id={`${uid}-hp-err`}>{errors.phone}</p>}
        </div>
      </Dialog>
    </>
  );
}

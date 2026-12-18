import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Dialog from '../admin/Dialog.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { getProfile, removeProfile } from '../auth/profiles.js';
import { clearPatientData } from './PatientStore.jsx';
import { Avatar, Icon, PageHead } from './ui.jsx';

// /pasien/pengaturan: nonaktifkan / hapus akun (Figma "hapus/nonaktif akun").
// DEMO: nonaktifkan = keluar; hapus = profil & data demo dihapus dari browser ini.
// Nanti: POST /pasien/akun/nonaktif dan DELETE /pasien/akun.
export default function SettingsPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const profile = getProfile(user.uid) ?? {};
  const [dialog, setDialog] = useState(null); // 'nonaktif' | 'hapus'
  const [understood, setUnderstood] = useState(false);

  const close = () => { setDialog(null); setUnderstood(false); };

  const deactivate = () => {
    close();
    logout();
    navigate('/masuk?info=nonaktif', { replace: true });
  };

  const remove = () => {
    removeProfile(user.uid);
    clearPatientData(user.uid);
    close();
    logout();
    navigate('/masuk?info=dihapus', { replace: true });
  };

  return (
    <>
      <PageHead crumbs={[{ label: 'Akun', to: '/pasien/profil' }, { label: 'Pengaturan akun' }]} title="Pengaturan akun" intro="Kelola akunmu dengan aman." />

      <section className="pt-card pt-card--flush pt-settings">
        <div className="pt-settings__banner">
          <Avatar name={user.name} size="lg" />
          <div>
            <p className="pt-settings__kicker">Akun pengguna</p>
            <p className="pt-settings__name">{user.name}</p>
            <p className="pt-settings__contact">{user.email}{profile.phone ? ` · ${profile.phone}` : ''}</p>
          </div>
        </div>

        <ul className="pt-settings__list">
          <li>
            <span className="pt-settings__icon" data-tone="warn"><Icon name="pause" size={22} /></span>
            <div>
              <h2>Nonaktifkan akun</h2>
              <p>Akun dinonaktifkan sementara. Kamu tidak bisa masuk sampai akun diaktifkan kembali oleh klinik.</p>
            </div>
            <button className="btn btn--outline pt-btn-outline btn--sm" type="button" onClick={() => setDialog('nonaktif')}>Nonaktifkan</button>
          </li>
          <li>
            <span className="pt-settings__icon" data-tone="danger"><Icon name="trash" size={22} /></span>
            <div>
              <h2>Hapus akun</h2>
              <p>Akun dihapus permanen. Data rekam medis tetap disimpan klinik sesuai kebijakan penyimpanan.</p>
            </div>
            <button className="btn btn--sm pt-btn-danger-outline" type="button" onClick={() => setDialog('hapus')}>Hapus akun</button>
          </li>
        </ul>

        <p className="pt-note pt-settings__note">
          <Icon name="info" size={18} />
          <span><strong>Perhatian.</strong> Simpan tiket atau data penting sebelum menonaktifkan atau menghapus akun.</span>
        </p>
      </section>

      <Dialog
        open={dialog === 'nonaktif'}
        onClose={close}
        title="Nonaktifkan akun?"
        description="Kamu akan keluar dari MediQ dan tidak bisa masuk sampai akun diaktifkan kembali oleh klinik. Antrean aktif tetap berlaku."
        footer={(
          <>
            <button className="btn btn--outline btn--sm" type="button" onClick={close}>Batal</button>
            <button className="btn btn--primary btn--sm" type="button" onClick={deactivate}>Ya, nonaktifkan</button>
          </>
        )}
      />

      <Dialog
        open={dialog === 'hapus'}
        onClose={close}
        title="Hapus akun secara permanen?"
        description="Tindakan ini tidak bisa dibatalkan. Profil dan riwayat antrean di akunmu akan dihapus; rekam medis tetap disimpan klinik sesuai kebijakan privasi."
        footer={(
          <>
            <button className="btn btn--outline btn--sm" type="button" onClick={close}>Batal</button>
            <button className="btn btn--sm pt-btn-danger" type="button" onClick={remove} disabled={!understood}>Ya, hapus akun</button>
          </>
        )}
      >
        <label className="pt-check">
          <input type="checkbox" checked={understood} onChange={(e) => setUnderstood(e.target.checked)} />
          <span>Saya mengerti akun ini tidak bisa dipulihkan.</span>
        </label>
      </Dialog>
    </>
  );
}

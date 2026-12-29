import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { destinationFor, useAuth } from '../auth/AuthContext.jsx';
import { firebaseReady } from '../auth/firebase.js';
import LoginShell, { SignedInNotice } from './LoginShell.jsx';

function GoogleIcon() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

// /masuk: login pasien dengan akun Google (Firebase Authentication).
// Pengguna baru diminta melengkapi NIK & No. HP di /lengkapi-data.
export default function PatientLoginPage() {
  const { user, loginGoogle } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('lanjut');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  async function signIn(demoKind) {
    if (busy) return;
    setBusy(true);
    setError('');
    setSubmitted(true);
    try {
      const signedIn = await loginGoogle(demoKind);
      navigate(signedIn.needsProfile ? '/lengkapi-data' : destinationFor('pasien', next), { replace: true });
    } catch (err) {
      setSubmitted(false);
      setError(err.message);
      setBusy(false);
    }
  }

  if (user && !submitted) {
    return (
      <LoginShell variant="pasien">
        <h1>Masuk sebagai pasien</h1>
        <SignedInNotice />
      </LoginShell>
    );
  }

  return (
    <LoginShell variant="pasien">
      <h1>Masuk sebagai pasien</h1>
      <p className="login__intro">
        Pakai akun Google-mu. Pengguna baru cukup melengkapi NIK dan nomor HP satu kali.
      </p>

      {params.get('info') === 'nonaktif' && (
        <p className="login-info" role="status">Akunmu sudah dinonaktifkan. Hubungi klinik untuk mengaktifkannya kembali.</p>
      )}
      {params.get('info') === 'dihapus' && (
        <p className="login-info" role="status">Akunmu sudah dihapus. Terima kasih sudah memakai MediQ.</p>
      )}
      {error && <p className="login-alert" role="alert">{error}</p>}

      <button className="login-google" type="button" onClick={() => signIn()} disabled={busy} aria-busy={busy}>
        <GoogleIcon />
        {busy ? 'Menghubungkan ke Google…' : 'Masuk dengan Google'}
      </button>

      <p className="login__fine">
        Dengan masuk, kamu setuju datamu dipakai klinik untuk pendaftaran antrean dan rekam medis.
      </p>

      <div className="login__links">
        <p className="login__note">
          Mau cek antrean saja? <Link to="/#papan-antrean">Lihat tanpa login</Link>
        </p>
        <p className="login__note">
          Petugas klinik? <Link to="/admin/masuk">Masuk sebagai staf</Link>
        </p>
      </div>

      <details className="login-demo">
        <summary>Akun contoh</summary>
        <p>
          {firebaseReady
            ? 'Untuk mencoba tanpa akun Google:'
            : 'Login Google belum diaktifkan, jadi tombol di atas juga memakai akun contoh Rani Wulandari.'}
        </p>
        <ul>
          <li>
            <button className="login-demo__btn" type="button" onClick={() => signIn('existing')} disabled={busy}>
              Masuk sebagai pasien lama
              <span>Rani Wulandari</span>
            </button>
          </li>
          <li>
            <button className="login-demo__btn" type="button" onClick={() => signIn('newcomer')} disabled={busy}>
              Masuk sebagai pengguna baru
              <span>Bima Saputra</span>
            </button>
          </li>
        </ul>
      </details>
    </LoginShell>
  );
}

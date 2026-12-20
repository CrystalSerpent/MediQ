import { useId, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ROLE_LABEL, destinationFor, isStaff, useAuth } from '../auth/AuthContext.jsx';
import { DEMO_STAFF } from '../auth/demoAccounts.js';
import LoginShell, { SignedInNotice } from './LoginShell.jsx';

const SHOW_DEMO = true; // kotak akun demo, selama masih prototipe

// /admin/masuk: login staf klinik (petugas, admin klinik) dengan email/username + kata sandi.
export default function StaffLoginPage() {
  const { user, loginStaff } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('lanjut');
  const uid = useId();

  const [identity, setIdentity] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const submitting = useRef(false);
  const idRef = useRef(null);
  const passwordRef = useRef(null);

  async function onSubmit(event) {
    event.preventDefault();
    if (busy) return;
    const found = {};
    if (!identity.trim()) found.identity = 'Isi email atau username.';
    if (!password) found.password = 'Isi kata sandi.';
    setErrors(found);
    setFailed(false);
    if (found.identity) { idRef.current?.focus(); return; }
    if (found.password) { passwordRef.current?.focus(); return; }

    submitting.current = true;
    setBusy(true);
    let signedIn;
    try {
      signedIn = await loginStaff(identity, password);
    } catch (error) {
      submitting.current = false;
      setBusy(false);
      setFailed(error.message);
      return;
    }
    setBusy(false);
    if (!signedIn || signedIn.inactive) {
      submitting.current = false;
      setFailed(signedIn?.inactive ? 'nonaktif' : 'salah');
      setPassword('');
      passwordRef.current?.focus();
      return;
    }
    navigate(destinationFor(signedIn.role, next), { replace: true });
  }

  const fillDemo = (account) => {
    setIdentity(account.username);
    setPassword(account.password);
    setErrors({});
    setFailed(false);
  };

  const onPasswordKey = (event) => setCapsLock(Boolean(event.getModifierState?.('CapsLock')));
  const describe = (...ids) => ids.filter(Boolean).join(' ') || undefined;

  if (user && !submitting.current) {
    // Sesi staf yang membuka halaman yang tidak boleh untuk perannya, atau sesi pasien.
    const wrongArea = !isStaff(user) || (next && destinationFor(user.role, next) !== next);
    return (
      <LoginShell variant="staf">
        <h1>Masuk staf klinik</h1>
        <SignedInNotice wrongArea={wrongArea} />
      </LoginShell>
    );
  }

  return (
    <LoginShell variant="staf">
      <h1>Masuk staf klinik</h1>
      <p className="login__intro">Untuk petugas pendaftaran dan admin klinik.</p>

      <form onSubmit={onSubmit} noValidate>
        {failed && (
          <p className="login-alert" role="alert">
            {failed === 'nonaktif'
              ? 'Akun ini sedang dinonaktifkan. Hubungi admin klinik untuk mengaktifkannya kembali.'
              : failed === 'salah'
                ? 'Email/username atau kata sandi salah. Periksa lagi, lalu coba masuk.'
                : failed}
          </p>
        )}

        <div className="lf">
          <label htmlFor={`${uid}-id`}>Email atau username</label>
          <input
            ref={idRef}
            id={`${uid}-id`}
            name="username"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="nama@klinik-mediq.id"
            value={identity}
            onChange={(event) => setIdentity(event.target.value)}
            aria-invalid={Boolean(errors.identity)}
            aria-describedby={errors.identity ? `${uid}-id-err` : undefined}
          />
          {errors.identity && <p className="lf__err" id={`${uid}-id-err`}>{errors.identity}</p>}
        </div>

        <div className="lf">
          <label htmlFor={`${uid}-pw`}>Kata sandi</label>
          <div className="lf__pw">
            <input
              ref={passwordRef}
              id={`${uid}-pw`}
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Masukkan kata sandi"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              onKeyDown={onPasswordKey}
              onKeyUp={onPasswordKey}
              onBlur={() => setCapsLock(false)}
              aria-invalid={Boolean(errors.password)}
              aria-describedby={describe(capsLock && `${uid}-caps`, errors.password && `${uid}-pw-err`)}
            />
            <button
              className="lf__toggle"
              type="button"
              aria-pressed={showPassword}
              aria-controls={`${uid}-pw`}
              onClick={() => setShowPassword((value) => !value)}
            >
              {showPassword ? 'Sembunyikan' : 'Tampilkan'}
            </button>
          </div>
          {capsLock && <p className="lf__caps" id={`${uid}-caps`}>Caps Lock sedang aktif.</p>}
          {errors.password && <p className="lf__err" id={`${uid}-pw-err`}>{errors.password}</p>}
        </div>

        <details className="login-forgot">
          <summary>Lupa kata sandi?</summary>
          <p>Hubungi admin klinik untuk mengatur ulang kata sandi.</p>
        </details>

        <button className="btn login__submit" type="submit" disabled={busy} aria-busy={busy}>
          {busy ? 'Memeriksa…' : 'Masuk'}
        </button>
      </form>

      <div className="login__links">
        <p className="login__note">
          Pasien? <Link to="/masuk">Masuk di halaman pasien</Link>
        </p>
      </div>

      {SHOW_DEMO && (
        <details className="login-demo">
          <summary>Akun demo</summary>
          <p>Pilih akun untuk mengisi formulir:</p>
          <ul>
            {DEMO_STAFF.map((account) => (
              <li key={account.username}>
                <button className="login-demo__btn" type="button" onClick={() => fillDemo(account)}>
                  {account.user.name}
                  <span>{ROLE_LABEL[account.user.role]}</span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </LoginShell>
  );
}

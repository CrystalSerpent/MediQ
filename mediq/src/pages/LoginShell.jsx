import { Link } from 'react-router-dom';
import { HOME_BY_ROLE, ROLE_LABEL, useAuth } from '../auth/AuthContext.jsx';
import './Login.css';

function BackIcon() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none">
      <path d="M11 4L6 9l5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const COPY = {
  pasien: {
    title: 'Ambil nomor antrean dari rumah, datang saat giliran hampir tiba.',
    lead: 'Masuk dengan akun Google, lalu pilih poli dan dokter tanpa antre di loket.',
  },
  daftar: {
    title: 'Ambil nomor antrean dari rumah, datang saat giliran hampir tiba.',
    lead: 'Lengkapi data sekali, lalu pilih poli dan dokter tanpa antre di loket.',
  },
  staf: {
    title: 'Kelola antrean klinik dari satu layar.',
    lead: 'Untuk petugas pendaftaran dan admin klinik.',
  },
};

// Kartu contoh di panel kiri: memberi gambaran apa yang didapat setelah masuk.
function PreviewCard({ variant }) {
  if (variant === 'staf') {
    return (
      <div className="login-card" aria-hidden="true">
        <div className="login-card__top">
          <span className="login-card__label">Poli Umum · Ruang 1</span>
          <span className="login-card__badge">Contoh tampilan</span>
        </div>
        <span className="login-card__caption">Sedang dipanggil</span>
        <span className="login-card__num">A-012</span>
        <div className="login-card__row">
          <span><span className="login-card__caption">Menunggu</span><strong>6 pasien</strong></span>
          <span className="login-card__right"><span className="login-card__caption">Kuota terpakai</span><strong>17 / 30</strong></span>
        </div>
        <span className="login-card__note">Panggil berikutnya, panggil ulang, atau lewati nomor dengan satu klik.</span>
      </div>
    );
  }
  return (
    <div className="login-card" aria-hidden="true">
      <div className="login-card__top">
        <span className="login-card__label">Nomor antreanmu</span>
        <span className="login-card__badge">Contoh tampilan</span>
      </div>
      <span className="login-card__num">A-012</span>
      <div className="login-card__row">
        <span><span className="login-card__caption">Sedang dipanggil</span><strong>A-009</strong></span>
        <span className="login-card__right"><span className="login-card__caption">Sisa antrean</span><strong>3 nomor</strong></span>
      </div>
      <span className="login-card__note">Sebaiknya sudah di ruang tunggu saat tinggal 3 orang di depanmu.</span>
    </div>
  );
}

// Kerangka halaman masuk pasien (/masuk) dan staf (/admin/masuk):
// panel biru (judul + kartu contoh) di kiri, formulir di kanan.
export default function LoginShell({ variant, children }) {
  const copy = COPY[variant];
  return (
    <div className="login" data-variant={variant}>
      <aside className="login__panel">
        <div className="login__panel-top">
          <Link className="brand login__brand" to="/" aria-label="MediQ, beranda">
            <span className="brand__mark" aria-hidden="true">M</span>
            <span className="brand__name">MediQ</span>
            {variant === 'staf' && <span className="login__tag">Klinik</span>}
          </Link>
          <Link className="login__back" to="/"><BackIcon />Beranda</Link>
        </div>

        <div className="login__pitch">
          <p className="login__title">{copy.title}</p>
          <p className="login__lead">{copy.lead}</p>
          <PreviewCard variant={variant} />
        </div>

        <p className="login__foot">MediQ · Sistem antrean klinik</p>
      </aside>

      <main className="login__main">
        <div className="login__box">{children}</div>
      </main>
    </div>
  );
}

// Ditampilkan bila halaman masuk dibuka saat sudah ada sesi.
export function SignedInNotice({ wrongArea }) {
  const { user, logout } = useAuth();
  return (
    <div className="login-signed">
      <p className="login__intro">
        Kamu sedang masuk sebagai <strong>{user.name}</strong> ({ROLE_LABEL[user.role]}).
        {wrongArea && ' Keluar dulu untuk masuk dengan akun lain.'}
      </p>
      <div className="login-signed__actions">
        <Link className="btn login__submit-btn" to={HOME_BY_ROLE[user.role]}>
          {user.role === 'pasien' ? 'Buka portal pasien' : 'Buka dasbor'}
        </Link>
        <button className="btn btn--outline" type="button" onClick={logout}>Keluar, ganti akun</button>
      </div>
    </div>
  );
}

import { Link, NavLink, Outlet } from 'react-router-dom';
import { AdminProvider } from './AdminStore.jsx';
import { nowDate } from './data.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { API } from '../server/api.js';
import './AdminLayout.css';

const fmtToday = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
});

function QueueIcon() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none">
      <rect x="3" y="3" width="14" height="4" rx="1.5" stroke="currentColor" strokeWidth="1.7" />
      <rect x="3" y="9" width="14" height="3" rx="1.5" stroke="currentColor" strokeWidth="1.7" />
      <rect x="3" y="14" width="9" height="3" rx="1.5" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none">
      <rect x="3" y="4.5" width="14" height="12.5" rx="2" stroke="currentColor" strokeWidth="1.7" />
      <path d="M3 8.5h14M7 2.5v4M13 2.5v4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function ClinicIcon() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none">
      <path d="M3.5 17V7.5L10 3l6.5 4.5V17" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M2 17h16M10 8v5M7.5 10.5h5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function TvIcon() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none">
      <rect x="2.5" y="3.5" width="15" height="10" rx="2" stroke="currentColor" strokeWidth="1.7" />
      <path d="M7 17h6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

// Kerangka halaman admin: sidebar (desktop) / bilah atas (HP) + isi halaman.
export default function AdminLayout() {
  const { user, logout } = useAuth();
  const initials = user.name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  return (
    <AdminProvider by={user.name}>
      <div className="adm">
        <a className="skip-link" href="#isi-admin">Lewati ke konten</a>
        <aside className="adm-side">
          <Link className="brand adm-brand" to="/admin/antrean" aria-label="MediQ Admin, beranda">
            <span className="brand__mark" aria-hidden="true">M</span>
            <span className="brand__name">MediQ</span>
            <span className="adm-brand__tag">Admin</span>
          </Link>
          <button className="adm-logout adm-logout--bar" type="button" onClick={logout}>Keluar</button>
          <nav className="adm-nav" aria-label="Menu admin">
            <NavLink to="/admin/antrean"><QueueIcon />Antrean</NavLink>
            {user.role === 'admin_klinik' && (
              <>
                <NavLink to="/admin/jadwal"><CalendarIcon />Jadwal Dokter</NavLink>
                <NavLink to="/admin/klinik"><ClinicIcon />Data Klinik</NavLink>
              </>
            )}
            <Link className="adm-nav__tv" to="/tv" target="_blank" aria-label="Layar TV, buka di tab baru"><TvIcon />Layar TV</Link>
          </nav>
          <div className="adm-side__foot">
            <p className="adm-user">
              <span className="adm-user__avatar" aria-hidden="true">{initials}</span>
              <span><strong>{user.name}</strong><br />{user.title}</span>
            </p>
            <div className="adm-side__links">
              <Link className="adm-side__link" to="/">Lihat situs pasien</Link>
              <button className="adm-logout" type="button" onClick={logout}>Keluar</button>
            </div>
          </div>
        </aside>

        <div className="adm-main">
          <div className="adm-topline">
            <span>{fmtToday.format(nowDate())}</span>
            {!API && <span className="adm-demo">Data contoh · belum terhubung ke server</span>}
          </div>
          <main id="isi-admin" className="adm-content">
            <Outlet />
          </main>
        </div>
      </div>
    </AdminProvider>
  );
}

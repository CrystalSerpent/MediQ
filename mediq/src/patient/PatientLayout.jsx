import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { PatientProvider, usePatient } from './PatientStore.jsx';
import { Avatar, Icon, shortName } from './ui.jsx';
import './patient.css';

function Nav() {
  const { pathname } = useLocation();
  const { unreadCount } = usePatient();
  const queueActive = pathname.startsWith('/pasien/antrean');
  return (
    <nav className="pt-nav" aria-label="Menu pasien">
      <NavLink to="/pasien" end><Icon name="home" />Beranda</NavLink>
      <NavLink to="/pasien/antrean/baru" className={queueActive ? 'active' : undefined} aria-current={queueActive ? 'page' : undefined}>
        <Icon name="ticket" />Antrean
      </NavLink>
      <NavLink to="/pasien/jadwal">
        <Icon name="calendar" />Jadwal dokter
        {unreadCount > 0 && <span className="pt-nav__badge"><span className="visually-hidden">, </span>{unreadCount}<span className="visually-hidden"> notifikasi baru</span></span>}
      </NavLink>
      <NavLink to="/pasien/riwayat"><Icon name="history" />Riwayat</NavLink>
    </nav>
  );
}

// Kerangka portal pasien: sidebar (desktop) / bilah atas + menu (HP).
export default function PatientLayout() {
  const { user, logout } = useAuth();
  return (
    <PatientProvider>
      <div className="pt">
        <a className="skip-link" href="#isi-pasien">Lewati ke konten</a>
        <aside className="pt-side">
          <div className="pt-side__top">
            <Link className="brand pt-brand" to="/pasien" aria-label="MediQ, beranda pasien">
              <span className="brand__mark" aria-hidden="true">M</span>
              <span className="brand__name">MediQ</span>
            </Link>
            <Link className="pt-side__me-sm" to="/pasien/profil" aria-label={`Profil ${user.name}`}>
              <Avatar name={user.name} size="sm" />
            </Link>
            <button className="pt-logout-bar" type="button" onClick={logout}>Keluar</button>
          </div>
          <Nav />
          <div className="pt-side__foot">
            <NavLink className="pt-user" to="/pasien/profil">
              <Avatar name={user.name} />
              <span className="pt-user__text"><strong>{shortName(user.name)}</strong>Profil & akun</span>
            </NavLink>
            <button className="pt-logout" type="button" onClick={logout}><Icon name="logout" size={18} />Keluar</button>
          </div>
        </aside>
        <main id="isi-pasien" className="pt-main">
          <Outlet />
        </main>
      </div>
    </PatientProvider>
  );
}

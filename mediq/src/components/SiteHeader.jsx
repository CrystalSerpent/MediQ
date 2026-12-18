import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Brand from './Brand.jsx';
import { mainNav } from '../data/navigation.js';
import { HOME_BY_ROLE, useAuth } from '../auth/AuthContext.jsx';
import './SiteHeader.css';

// Header dengan menu HP: tombol ☰ membuka/menutup; Esc, klik tautan,
// atau melebar ke desktop menutupnya.
export default function SiteHeader() {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const toggleRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1200px)');
    const onChange = (event) => { if (event.matches) setOpen(false); };
    desktop.addEventListener('change', onChange);
    return () => desktop.removeEventListener('change', onChange);
  }, []);

  return (
    <header className="site-header" data-menu={open ? 'open' : 'closed'}>
      <div className="site-header__inner">
        <Brand />

        <nav className="site-nav" id="menu-utama" aria-label="Menu utama">
          <ul className="site-nav__list">
            {mainNav.map((item) => (
              <li key={item.href}>
                <a href={item.href} onClick={() => setOpen(false)}>{item.label}</a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="site-header__actions">
          {user && <span className="site-header__user">Halo, {user.name.replace(/^dr\.?\s*/i, '').split(' ')[0]}</span>}
          {user ? (
            <Link className="btn btn--outline btn--sm" to={HOME_BY_ROLE[user.role]}>
              {user.role === 'pasien' ? 'Antrean saya' : 'Dasbor'}
            </Link>
          ) : (
            <Link className="btn btn--outline btn--sm" to="/masuk">Masuk</Link>
          )}
          <button
            ref={toggleRef}
            className="menu-toggle"
            type="button"
            aria-expanded={open}
            aria-controls="menu-utama"
            aria-label={open ? 'Tutup menu' : 'Buka menu'}
            onClick={() => setOpen((value) => !value)}
          >
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 22 22" fill="none">
              <path d="M3 6h16M3 11h16M3 16h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}

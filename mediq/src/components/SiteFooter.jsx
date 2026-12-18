import { Link } from 'react-router-dom';
import Brand from './Brand.jsx';
import { footerNav } from '../data/navigation.js';
import './SiteFooter.css';

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <div className="site-footer__brand">
          <Brand />
          <p>Sistem antrian klinik berbasis web.</p>
        </div>
        <nav className="site-footer__nav" aria-label="Menu bawah">
          <ul>
            {footerNav.map((item) => (
              <li key={item.href}><a href={item.href}>{item.label}</a></li>
            ))}
          </ul>
        </nav>
        <p className="site-footer__meta">
          Proyek mata kuliah PABW · Kelompok MediQ<br />
          Data klinik di halaman ini masih contoh.<br />
          <Link className="site-footer__staff" to="/admin/masuk">Masuk staf klinik</Link>
        </p>
      </div>
    </footer>
  );
}

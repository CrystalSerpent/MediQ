import { Link } from 'react-router-dom';
import './CtaBand.css';

export default function CtaBand() {
  return (
    <section className="cta-band" aria-labelledby="judul-cta">
      <div className="cta-band__inner">
        <h2 className="cta-band__title" id="judul-cta">Ambil nomormu sekarang, datang saat giliranmu.</h2>
        <div className="cta-band__actions">
          <Link className="btn btn--primary" to="/pasien/antrean/baru">Ambil Nomor Antrian</Link>
          <a className="btn btn--outline" href="#cek-antrian">Cek Status Antrian</a>
        </div>
      </div>
    </section>
  );
}

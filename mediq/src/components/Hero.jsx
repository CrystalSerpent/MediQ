import { Link } from 'react-router-dom';
import photoUrl from '../assets/hero-dokter-pasien.webp';
import './Hero.css';

// Fakta produk (bukan klaim jumlah pasien/tahun): semuanya sesuai README.
const facts = [
  { value: '4 langkah', label: 'Ambil nomor dari HP' },
  { value: '5 status', label: 'Antrian bisa dipantau' },
  { value: '1 antrian', label: 'Online & walk-in jadi satu' },
];

// Hero selebar layar: teks di kiri, dokter & pasien (foto tanpa latar)
// di tepi bawah kanan.
export default function Hero() {
  return (
    <section className="hero" aria-labelledby="judul-hero">
      <div className="hero__frame">
        <div className="hero__content">
          <h1 className="hero__title" id="judul-hero">Datang Saat<br />Giliranmu.</h1>
          <p className="hero__lead">
            Ambil nomor antrian dari mana saja, pantau nomor yang sedang dipanggil, lalu datang ke klinik tepat waktu.
          </p>

          <div className="hero__ctas">
            <Link className="btn btn--primary" to="/pasien/antrean/baru">Ambil Nomor Antrian</Link>
            <a className="btn btn--outline" href="#cek-antrian">Cek Status Antrian</a>
          </div>

          <dl className="hero__facts">
            {facts.map((fact) => (
              <div key={fact.value}>
                <dt>{fact.value}</dt>
                <dd>{fact.label}</dd>
              </div>
            ))}
          </dl>
        </div>

        <figure className="hero__media" aria-labelledby="keterangan-hero">
          <img
            className="hero__photo"
            src={photoUrl}
            alt=""
            width="1240"
            height="923"
            fetchPriority="high"
          />
          <figcaption className="visually-hidden" id="keterangan-hero">
            Foto: dokter tersenyum berbincang dengan pasien.
          </figcaption>
        </figure>
      </div>
    </section>
  );
}

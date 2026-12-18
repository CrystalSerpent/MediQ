import { faq } from '../data/faq.jsx';
import photoUrl from '../assets/faq-pasien-hp.webp';
import './Faq.css';

export default function Faq() {
  return (
    <section className="section section--panel section--cream" id="faq" aria-labelledby="judul-faq">
      <div className="container faq">
        <header className="section__head faq__head">
          <h2 className="section__title" id="judul-faq">Pertanyaan umum</h2>
          <p className="section__intro">Belum terjawab? Tanyakan ke petugas pendaftaran di klinik.</p>
          
        </header>

        <div className="faq__list">
          {faq.map((item) => (
            <details className="faq__item" key={item.q}>
              <summary>
                {item.q}
                <svg className="faq__chev" aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <path d="M3.5 6l4.5 4.5L12.5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

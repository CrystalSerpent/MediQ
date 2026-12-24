import { useState } from 'react';
import StatusChip from './StatusChip.jsx';
import { STATUS_LABEL, checkQueue, exampleNumbers } from '../lib/queueDemo.js';
import { API } from '../server/api.js';
import './QueueCheck.css';

const legend = [
  ['menunggu', 'Nomor sudah diambil, belum dipanggil.'],
  ['dipanggil', 'Giliranmu sekarang, menuju ruang periksa.'],
  ['dilewati', 'Kamu belum hadir saat dipanggil. Nomormu masih bisa dipanggil ulang.'],
  ['selesai', 'Pemeriksaan sudah selesai.'],
  ['batal', 'Antrean dibatalkan olehmu atau petugas klinik.'],
];

export default function QueueCheck() {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const examples = exampleNumbers();
  const [nomor, setNomor] = useState(examples[0] ?? '');
  // Dihitung ulang setiap render, jadi kartu ikut berubah saat petugas memanggil nomor.
  const found = nomor ? checkQueue(nomor) : null;
  const result = found?.error ? null : found;

  function run(raw) {
    const next = checkQueue(raw);
    if (next.error) {
      setError(next.error);
      return;
    }
    setError('');
    setValue(next.nomor);
    setNomor(next.nomor);
  }

  const waiting = result?.status === 'menunggu';

  return (
    <section className="section section--panel section--tint" id="cek-antrian" aria-labelledby="judul-cek">
      <div className="container check">
        <div className="check__form-col">
          <h2 className="section__title" id="judul-cek">Cek status antreanmu</h2>
          <p className="section__intro">
            Masukkan nomor di tiketmu untuk melihat nomor yang sedang dipanggil dan berapa orang lagi sebelum giliranmu.
          </p>

          <form
            className="check__form"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              run(value);
            }}
          >
            <label className="field__label" htmlFor="nomor-antrian">Nomor antrean</label>
            <div className="check__row">
              <input
                className="field__input"
                id="nomor-antrian"
                name="nomor"
                type="text"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                placeholder="Contoh: A-015"
                value={value}
                aria-invalid={error ? true : undefined}
                aria-describedby="nomor-bantuan nomor-galat"
                onChange={(event) => {
                  setValue(event.target.value);
                  if (error) setError('');
                }}
              />
              <button className="btn btn--primary" type="submit">Cek status</button>
            </div>
            <p className="field__hint" id="nomor-bantuan">
              {examples.length > 0 ? 'Coba ' : 'Belum ada antrean hari ini.'}
              {examples.map((example, index) => (
                <span key={example}>
                  <button type="button" className="link-btn" onClick={() => run(example)}>{example}</button>
                  {index < examples.length - 2 ? ', ' : index === examples.length - 2 ? ', atau ' : '.'}
                </span>
              ))}
            </p>
            <p className="field__error" id="nomor-galat" role="alert" hidden={!error}>{error}</p>
          </form>
          {!API && <p className="check__note">Demo dengan data contoh. Belum terhubung ke sistem klinik.</p>}
        </div>

        <div className="check__result-col">
          <article className="status-card" aria-live="polite" aria-labelledby="hasil-judul">
            <p className="status-card__label" id="hasil-judul">Nomor kamu</p>
            <div className="status-card__top">
              <span className="status-card__number">{result?.nomor ?? '—'}</span>
              {result && <StatusChip status={result.status}>{STATUS_LABEL[result.status]}</StatusChip>}
            </div>
            <dl className="status-card__rows">
              {result && <div><dt>Sedang dipanggil</dt><dd>{result.dipanggil}</dd></div>}
              {waiting && <div><dt>Sisa antrean</dt><dd>{result.sisa}</dd></div>}
              {waiting && <div><dt>Estimasi</dt><dd>{result.estimasi}</dd></div>}
            </dl>
            <p className="status-card__advice">{result?.saran ?? 'Masukkan nomor di tiketmu untuk melihat statusnya.'}</p>
          </article>

          <dl className="legend" aria-label="Arti status antrean">
            {legend.map(([status, meaning]) => (
              <div key={status}>
                <dt><StatusChip status={status}>{STATUS_LABEL[status]}</StatusChip></dt>
                <dd>{meaning}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}

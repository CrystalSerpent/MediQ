import { useEffect, useRef, useState } from 'react';
import { ticket, todayKey } from '../admin/AdminStore.jsx';
import { DOCTORS, INITIAL_QUEUE, INITIAL_SCHEDULE, POLI } from '../admin/data.js';
import { useDataVersion } from '../server/DataGate.jsx';
import './TvPage.css';

// Layar TV ruang tunggu: dibuka tanpa login, hanya nomor & ruang (tanpa nama pasien).
// Data ikut diperbarui DataGate; panggilan baru dikenali dari waktu panggilnya.

const SHOW_MS = 9000; // lama satu panggilan tampil sebelum panggilan berikutnya
const INFO = [
  'Baru datang? Lapor ke petugas untuk check-in.',
  'Nomormu terlewat? Lapor ke petugas supaya bisa dipanggil kembali.',
  'Pantau antrean dari HP lewat tiketmu di MediQ.',
  'Klinik buka 24 jam setiap hari.',
];
const DIGITS = ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan'];

const fmtDate = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const fmtTime = (d) => `${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;
const poliOf = (code) => POLI.find((p) => p.code === code);
const callKey = (e) => `${ticket(e)}|${e.calledAt}|${e.recalls}`;

// Di luar komponen, supaya tidak hilang saat layar galat DataGate sempat tampil.
let seen = null; // panggilan yang sudah tampil; null = layar baru dibuka
let audio = null; // AudioContext, ada bila suara dinyalakan

function chime() {
  [[660, 0], [523, 0.45]].forEach(([freq, delay]) => {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    const at = audio.currentTime + delay;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.4, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.9);
    osc.connect(gain).connect(audio.destination);
    osc.start(at);
    osc.stop(at + 0.9);
  });
}

// Nada, lalu dibacakan bila perangkat punya suara bahasa Indonesia.
function announce(entry) {
  if (!audio) return undefined;
  chime();
  const voice = window.speechSynthesis?.getVoices().find((v) => /^id\b/i.test(v.lang));
  if (!voice) return undefined;
  const { name, room } = poliOf(entry.poli);
  const number = ticket(entry).split('-')[1].split('').map((d) => DIGITS[d]).join(' ');
  const speech = new SpeechSynthesisUtterance(`Nomor antrean, ${entry.poli}, ${number}. Silakan ke ${name}, ${room}.`);
  speech.voice = voice;
  speech.lang = voice.lang;
  speech.rate = 0.9;
  return setTimeout(() => window.speechSynthesis.speak(speech), 1300);
}

function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <p className="tv-clock">
      <strong>{fmtTime(now)}</strong>
      <span>{fmtDate.format(now)}</span>
    </p>
  );
}

function PoliCard({ poli, current }) {
  const queue = INITIAL_QUEUE.filter((e) => e.poli === poli.code);
  const calling = queue.find((e) => e.status === 'dipanggil');
  const next = queue.filter((e) => e.status === 'menunggu').sort((a, b) => a.number - b.number)[0];
  const open = DOCTORS.some((d) => d.poli === poli.code && d.active && INITIAL_SCHEDULE[d.id]?.[todayKey()]);
  let info = 'Tidak ada yang menunggu';
  if (next) info = `Berikutnya: ${ticket(next)}`;
  else if (!open) info = 'Tidak ada praktik hari ini';
  return (
    <li className={`tv-card${current ? ' is-current' : ''}`}>
      <p className="tv-card__head"><strong>{poli.name}</strong><span>{poli.room}</span></p>
      <p className="tv-card__number">{calling ? ticket(calling) : <span aria-label="Belum ada panggilan">–</span>}</p>
      <p className="tv-card__next">{info}</p>
    </li>
  );
}

export default function TvPage() {
  const { version } = useDataVersion();
  const [pending, setPending] = useState([]);
  const [sound, setSound] = useState(Boolean(audio));
  const speechTimer = useRef();

  const polis = POLI.filter((p) => p.active);
  const calls = INITIAL_QUEUE
    .filter((e) => e.status === 'dipanggil' && polis.some((p) => p.code === e.poli))
    .sort((a, b) => (b.calledAt ?? '').localeCompare(a.calledAt ?? ''));

  useEffect(() => {
    const title = document.title;
    document.title = 'Layar TV · MediQ';
    return () => { document.title = title; };
  }, []);

  useEffect(() => {
    const fresh = seen ? calls.filter((e) => !seen.has(callKey(e))).reverse() : [];
    seen = new Set(calls.map(callKey));
    if (fresh.length) setPending((list) => [...list, ...fresh]);
  }, [version]); // `calls` hanya berubah bersama `version`

  // Dua poli memanggil bersamaan → ditampilkan bergantian, tidak saling menimpa.
  const head = pending[0];
  useEffect(() => {
    if (!head) return undefined;
    speechTimer.current = announce(head);
    const timer = setTimeout(() => setPending((list) => list.slice(1)), SHOW_MS);
    return () => { clearTimeout(timer); clearTimeout(speechTimer.current); };
  }, [head]);

  // Browser baru mengizinkan suara setelah ada klik di halaman ini.
  function toggleSound() {
    if (audio) {
      clearTimeout(speechTimer.current);
      window.speechSynthesis?.cancel();
      audio.close();
      audio = null;
    } else {
      audio = new AudioContext();
      window.speechSynthesis?.getVoices(); // daftar suara dimuat browser di latar
      chime();
    }
    setSound(Boolean(audio));
  }

  const shown = head ?? calls[0];
  const shownPoli = shown && poliOf(shown.poli);

  return (
    <main className="tv">
      <header className="tv-head">
        <p className="tv-brand"><span aria-hidden="true">M</span>MediQ</p>
        <Clock />
      </header>

      <div className="tv-body">
        <section key={head ? callKey(head) : 'diam'} className={`tv-now${head ? ' is-new' : ''}`} role="status">
          {shown ? (
            <>
              <h1 className="tv-now__label">Nomor dipanggil</h1>
              <p className="tv-now__number">{ticket(shown)}</p>
              <p className="tv-now__poli">{shownPoli.name}</p>
              <p className="tv-now__room">Silakan ke {shownPoli.room}</p>
            </>
          ) : (
            <>
              <h1 className="tv-now__poli tv-now__poli--empty">Belum ada nomor yang dipanggil</h1>
              <p className="tv-now__room">Silakan tunggu di ruang tunggu</p>
            </>
          )}
        </section>
        <ul className={`tv-grid${polis.length > 4 ? ' tv-grid--dense' : ''}`} aria-label="Antrean tiap poli">
          {polis.map((p) => <PoliCard key={p.code} poli={p} current={shown?.poli === p.code} />)}
        </ul>
      </div>

      <footer className="tv-foot">
        <strong className="tv-foot__tag">Info</strong>
        <div className="tv-ticker">
          <div className="tv-ticker__track">
            {[0, 1].map((copy) => (
              <p key={copy} aria-hidden={copy === 1 || undefined}>{INFO.map((text) => <span key={text}>{text}</span>)}</p>
            ))}
          </div>
        </div>
        <div className="tv-tools">
          <button type="button" aria-pressed={sound} onClick={toggleSound}>{sound ? 'Matikan suara' : 'Nyalakan suara'}</button>
          <button type="button" onClick={() => document.documentElement.requestFullscreen?.()}>Layar penuh</button>
        </div>
      </footer>
    </main>
  );
}

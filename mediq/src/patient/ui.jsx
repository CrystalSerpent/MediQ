import { Link } from 'react-router-dom';
import StatusChip from '../components/StatusChip.jsx';
import { BOOKING_STATUS } from './data.js';

// Komponen kecil yang dipakai ulang di portal pasien.

export const initials = (name) => name
  .replace(/^(dr|drg)\.?\s+/i, '')
  .split(/\s+/)
  .map((w) => w[0])
  .join('')
  .slice(0, 2)
  .toUpperCase();

export const shortName = (name) => {
  const parts = name.split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts[1][0]}.` : name;
};

export function Avatar({ name, size = 'md' }) {
  return <span className={`pt-avatar pt-avatar--${size}`} aria-hidden="true">{initials(name)}</span>;
}

export function BookingChip({ status }) {
  const s = BOOKING_STATUS[status];
  return <StatusChip status={s.chip.status} tone={s.chip.tone}>{s.label}</StatusChip>;
}

// Judul halaman + breadcrumb. `crumbs`: [{label, to?}]
export function PageHead({ crumbs, title, intro, action }) {
  return (
    <header className="pt-head">
      {crumbs && (
        <nav className="pt-crumbs" aria-label="Lokasi halaman">
          <ol>
            {crumbs.map((c, i) => (
              <li key={c.label}>
                {c.to && i < crumbs.length - 1 ? <Link to={c.to}>{c.label}</Link> : <span aria-current={i === crumbs.length - 1 ? 'page' : undefined}>{c.label}</span>}
              </li>
            ))}
          </ol>
        </nav>
      )}
      <div className="pt-head__row">
        <h1>{title}</h1>
        {action}
      </div>
      {intro && <p className="pt-head__intro">{intro}</p>}
    </header>
  );
}

const STEPS = ['Data kunjungan', 'Pilih poli', 'Konfirmasi'];

export function Stepper({ current }) {
  return (
    <ol className="pt-steps" aria-label="Langkah pendaftaran">
      {STEPS.map((label, i) => {
        const n = i + 1;
        const state = n < current ? 'done' : n === current ? 'current' : 'todo';
        return (
          <li key={label} data-state={state} aria-current={state === 'current' ? 'step' : undefined}>
            <span className="pt-steps__dot" aria-hidden="true">{state === 'done' ? <Icon name="check" size={14} /> : n}</span>
            <span className="pt-steps__label">
              {label}
              {state === 'done' && <span className="visually-hidden"> (selesai)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

const PATHS = {
  check: 'M4 10.5l4 4 8-9',
  chevronDown: 'M5 7.5l5 5 5-5',
  chevronLeft: 'M12.5 5l-5 5 5 5',
  chevronRight: 'M7.5 5l5 5-5 5',
  arrowRight: 'M4 10h12M11 5l5 5-5 5',
  arrowLeft: 'M16 10H4M9 5l-5 5 5 5',
  heart: 'M10 16.5s-6.5-3.9-6.5-8.4A3.6 3.6 0 0 1 10 5.9a3.6 3.6 0 0 1 6.5 2.2c0 4.5-6.5 8.4-6.5 8.4z',
  tooth: 'M6.5 3.5c-2 0-3.2 1.6-3 3.6.3 3 1.3 4.7 1.8 7 .4 1.9 1.1 2.4 1.7 2.4.9 0 1.1-1.6 1.5-3.4.3-1.2.8-1.6 1.5-1.6s1.2.4 1.5 1.6c.4 1.8.6 3.4 1.5 3.4.6 0 1.3-.5 1.7-2.4.5-2.3 1.5-4 1.8-7 .2-2-1-3.6-3-3.6-1.4 0-2.1.8-3.5.8s-2.1-.8-3.5-.8z',
  baby: 'M10 3.5a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM4.5 16.5c.6-3 2.8-5 5.5-5s4.9 2 5.5 5',
  pulse: 'M2.5 10.5h3.2l1.8-4.5 3 9 2-5.5h5',
  bell: 'M10 3a4.5 4.5 0 0 0-4.5 4.5c0 4-1.5 5.5-1.5 5.5h12s-1.5-1.5-1.5-5.5A4.5 4.5 0 0 0 10 3zM8.3 15.5a1.8 1.8 0 0 0 3.4 0',
  calendar: 'M4 5.5h12v11H4zM4 9h12M7.5 3.5v3M12.5 3.5v3',
  clock: 'M10 3.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM10 6.5V10l2.5 1.5',
  info: 'M10 3.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM10 9v4.5M10 6.6v.1',
  warning: 'M10 3.5l7 12.5H3zM10 8.5v3.5M10 14.1v.1',
  pause: 'M7.5 5.5v9M12.5 5.5v9',
  trash: 'M4.5 6h11M8 6V4.5h4V6M6 6l.7 10h6.6L14 6M8.7 8.5v5M11.3 8.5v5',
  settings: 'M10 7.2a2.8 2.8 0 1 1 0 5.6 2.8 2.8 0 0 1 0-5.6zM10 2.8v2M10 15.2v2M2.8 10h2M15.2 10h2M4.9 4.9l1.4 1.4M13.7 13.7l1.4 1.4M4.9 15.1l1.4-1.4M13.7 6.3l1.4-1.4',
  user: 'M10 3.5a3.2 3.2 0 1 1 0 6.4 3.2 3.2 0 0 1 0-6.4zM3.8 16.5c.8-3 3.2-4.8 6.2-4.8s5.4 1.8 6.2 4.8',
  home: 'M3.5 9L10 3.5 16.5 9v7.5h-4.3v-4.5H7.8v4.5H3.5z',
  ticket: 'M3.5 6.5h13v2.2a1.5 1.5 0 0 0 0 2.6v2.2h-13v-2.2a1.5 1.5 0 0 0 0-2.6zM8 6.5v7',
  history: 'M4 10a6 6 0 1 0 1.8-4.3M4 4v3h3M10 7v3.2l2.2 1.3',
  logout: 'M8 4H4.5v12H8M12 6.5L15.5 10 12 13.5M15.5 10H8',
  close: 'M5.5 5.5l9 9M14.5 5.5l-9 9',
};

export function Icon({ name, size = 20 }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 20 20" fill="none">
      <path d={PATHS[name]} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

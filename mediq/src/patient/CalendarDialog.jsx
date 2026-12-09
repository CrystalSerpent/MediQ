import { useMemo, useState } from 'react';
import Dialog from '../admin/Dialog.jsx';
import { BOOKING_WINDOW_DAYS, addDays, fmtLong, fromISO, isClinicOpen, toISO, todayISO } from './data.js';
import { Icon } from './ui.jsx';

const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const monthLabel = (date) => new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(date);

// Pilih tanggal kunjungan: hari ini s.d. 30 hari ke depan, Minggu tutup.
export default function CalendarDialog({ open, value, onClose, onSelect }) {
  const today = todayISO();
  const last = addDays(today, BOOKING_WINDOW_DAYS);
  const [cursor, setCursor] = useState(() => {
    const d = fromISO(value || today);
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  const cells = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7; // Senin = kolom pertama
    const days = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
    const list = Array.from({ length: offset }, () => null);
    for (let d = 1; d <= days; d += 1) list.push(toISO(new Date(cursor.getFullYear(), cursor.getMonth(), d)));
    return list;
  }, [cursor]);

  const canPrev = toISO(new Date(cursor.getFullYear(), cursor.getMonth(), 0)) >= today;
  const canNext = toISO(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1)) <= last;
  const move = (n) => setCursor((c) => new Date(c.getFullYear(), c.getMonth() + n, 1));

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Pilih tanggal kunjungan"
      description={`Bisa daftar mulai hari ini sampai ${fmtLong(last)}. Klinik tutup hari Minggu.`}
      footer={<button className="btn btn--outline btn--sm" type="button" onClick={onClose}>Tutup</button>}
    >
      <div className="pt-cal">
        <div className="pt-cal__head">
          <button className="pt-icon-btn" type="button" onClick={() => move(-1)} disabled={!canPrev} aria-label="Bulan sebelumnya">
            <Icon name="chevronLeft" />
          </button>
          <p className="pt-cal__month" aria-live="polite">{monthLabel(cursor)}</p>
          <button className="pt-icon-btn" type="button" onClick={() => move(1)} disabled={!canNext} aria-label="Bulan berikutnya">
            <Icon name="chevronRight" />
          </button>
        </div>
        <div className="pt-cal__grid" role="grid" aria-label={monthLabel(cursor)}>
          {WEEKDAYS.map((d) => <span key={d} className="pt-cal__wd" role="columnheader">{d}</span>)}
          {cells.map((iso, i) => {
            if (!iso) return <span key={`x${i}`} aria-hidden="true" />;
            const closed = !isClinicOpen(iso);
            const disabled = iso < today || iso > last || closed;
            const selected = iso === value;
            return (
              <button
                key={iso}
                type="button"
                className="pt-cal__day"
                data-today={iso === today || undefined}
                aria-pressed={selected}
                disabled={disabled}
                aria-label={`${fmtLong(iso)}${closed ? ', klinik tutup' : ''}${iso === today ? ', hari ini' : ''}`}
                onClick={() => onSelect(iso)}
              >
                {fromISO(iso).getDate()}
              </button>
            );
          })}
        </div>
        {value && <p className="pt-cal__picked">Terpilih: <strong>{fmtLong(value)}</strong></p>}
      </div>
    </Dialog>
  );
}

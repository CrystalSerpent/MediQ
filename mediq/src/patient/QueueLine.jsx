import { fmtMedium, lineOf, ticketId, todayISO } from './data.js';
import './QueueLine.css';

const TAG = { dipanggil: 'Dipanggil', dilewati: 'Dilewati' };

function headline(mine, ahead, waiting, today) {
  if (mine.status === 'dipanggil') return 'Giliranmu sekarang';
  if (mine.status === 'dilewati') return 'Nomormu dilewati';
  if (today && ahead === 0) return 'Kamu berikutnya';
  return `Kamu urutan ke-${ahead + 1} dari ${waiting} yang menunggu`;
}

// Papan antrean di tiket: semua nomor yang masih berjalan di poli yang sama,
// supaya pasien melihat posisinya. Hanya nomor, tanpa nama pasien lain.
export default function QueueLine({ booking, poliName }) {
  const line = lineOf(booking);
  const mine = line?.find((q) => q.number === booking.number);
  if (!mine) return null;

  const today = booking.date === todayISO();
  const label = (q) => ticketId(booking.poli, q.number);
  const waiting = line.filter((q) => q.status === 'menunggu');
  const ahead = waiting.filter((q) => q.number < mine.number).length;
  const called = line.find((q) => q.status === 'dipanggil');
  const done = line.filter((q) => q.status === 'selesai').length;
  const shown = line.filter((q) => ['dipanggil', 'menunggu', 'dilewati'].includes(q.status));
  // Tanda * baru berarti pada hari kunjungan: sebelum itu semua orang memang belum check-in.
  const absent = (q) => today && q.status === 'menunggu' && !q.checkedIn;

  return (
    <section className="pt-line" aria-labelledby="judul-barisan">
      <p className="pt-line__poli">Antrean {poliName}</p>
      <h2 className="pt-line__title" id="judul-barisan">{headline(mine, ahead, waiting.length, today)}</h2>
      <p className="pt-line__sub">
        {today
          ? <>{called ? `${label(called)} sedang dipanggil` : 'Belum ada nomor yang dipanggil'}{done > 0 && ` · ${done} sudah selesai`}</>
          : `Urutan sementara untuk ${fmtMedium(booking.date)}.`}
      </p>
      <ol className="pt-line__list">
        {shown.map((q) => {
          const tag = q === mine ? 'Kamu' : TAG[q.status];
          return (
            <li key={q.number} data-status={q.status} data-mine={q === mine || undefined}>
              <span className="pt-line__num">
                {label(q)}
                {absent(q) && <><span aria-hidden="true">*</span><span className="visually-hidden"> belum check-in</span></>}
              </span>
              {tag && <span className="pt-line__tag">{tag}</span>}
            </li>
          );
        })}
      </ol>
      {shown.some(absent) && (
        <p className="pt-line__note">
          <strong>*</strong> belum check-in di klinik.{absent(mine) && ' Nomormu juga belum: lapor ke loket saat tiba.'}
        </p>
      )}
    </section>
  );
}

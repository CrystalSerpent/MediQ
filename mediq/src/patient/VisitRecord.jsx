import './VisitRecord.css';

// Hasil pemeriksaan satu kunjungan yang sudah selesai: diagnosis, catatan, dan resep.
export default function VisitRecord({ record }) {
  if (!record) {
    return <p className="pt-callout pt-callout--muted">Kunjungan sudah selesai. Hasil pemeriksaan belum diisi klinik.</p>;
  }
  return (
    <section className="pt-record" aria-label="Hasil pemeriksaan">
      <p className="pt-record__label">Diagnosis</p>
      <p className="pt-record__diagnosis">{record.diagnosis}</p>
      <p className="pt-record__by">Diperiksa {record.doctor}</p>
      {record.notes && (
        <>
          <p className="pt-record__label">Catatan dokter</p>
          <p>{record.notes}</p>
        </>
      )}
      <p className="pt-record__label">Resep obat</p>
      {record.medicines.length === 0 ? <p>Tidak ada obat yang diresepkan.</p> : (
        <ul className="pt-record__list">
          {record.medicines.map((m, i) => (
            <li key={`${m.name}-${i}`}>
              <strong>{m.name} {m.dose}</strong>
              <span>{m.rule}{m.qty && ` · ${m.qty}`}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

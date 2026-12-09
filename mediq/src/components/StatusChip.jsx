// Chip status. `status` untuk status antrian (menunggu, dipanggil, ...),
// `tone` untuk kuota poli (ok, warn, off). Teks selalu ada, warna bukan satu-satunya penanda.
export default function StatusChip({ status, tone, children }) {
  return (
    <span className="chip" data-status={status} data-tone={tone}>
      {children}
    </span>
  );
}

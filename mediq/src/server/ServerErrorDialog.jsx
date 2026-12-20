import Dialog from '../admin/Dialog.jsx';

// Penolakan dari server (kuota habis, NIK terpakai, dll.). Memakai <dialog> supaya
// tetap terlihat di atas formulir yang sedang terbuka.
export default function ServerErrorDialog({ message, onClose }) {
  return (
    <Dialog
      open={Boolean(message)}
      onClose={onClose}
      onSubmit={onClose}
      title="Belum bisa diproses"
      description={message}
      footer={<button type="submit" className="btn btn--primary btn--sm">Mengerti</button>}
    />
  );
}

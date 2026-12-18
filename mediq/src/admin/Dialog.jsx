import { useEffect, useId, useRef } from 'react';

// Dialog modal memakai <dialog> bawaan browser: fokus terkunci, Esc menutup,
// klik latar menutup. Dipakai untuk form yang perlu fokus penuh (walk-in, ubah jadwal).
export default function Dialog({ open, onClose, title, description, children, footer, onSubmit }) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="adm-dialog"
      aria-labelledby={titleId}
      // Event "close" bawaan bisa datang terlambat (setelah dialog dibuka lagi);
      // abaikan kalau saat itu dialog sudah terbuka kembali.
      onClose={() => { if (!ref.current?.open) onClose(); }}
      onClick={(event) => { if (event.target === ref.current) onClose(); }}
    >
      {open && (
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit?.();
          }}
        >
          <div className="adm-dialog__head">
            <h2 id={titleId}>{title}</h2>
            {description && <p>{description}</p>}
          </div>
          <div className="adm-dialog__body">{children}</div>
          <div className="adm-dialog__foot">{footer}</div>
        </form>
      )}
    </dialog>
  );
}

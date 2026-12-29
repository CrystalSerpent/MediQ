import { useEffect, useRef, useState } from 'react';
import Dialog from './Dialog.jsx';
import { ticket, useAdmin } from './AdminStore.jsx';
import './ScanDialog.css';

const JEDA_BACA = 150; // ms antar pembacaan gambar
const JEDA_ULANG = 3000; // QR yang sama dibaca lagi setelah hilang dari kamera selama ini
const LEBAR_BACA = 640; // gambar diperkecil supaya cepat dibaca

const fmtDate = (y, m, d) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(y, m - 1, d));

const cameraError = (e) => {
  if (e?.name === 'NotAllowedError') return 'Izin kamera ditolak. Izinkan kamera untuk halaman ini di pengaturan browser, atau ketik kode booking di bawah.';
  if (e?.name === 'NotFoundError') return 'Kamera tidak ditemukan. Ketik kode booking di bawah.';
  if (e?.name === 'NotReadableError') return 'Kamera sedang dipakai aplikasi lain. Tutup aplikasinya lalu buka lagi Scan QR, atau ketik kode booking di bawah.';
  return 'Kamera tidak bisa dibuka. Ketik kode booking di bawah.';
};

// Menyalakan kamera selama `active` dan memanggil onCode(teks) untuk setiap QR baru.
function useQrCamera(active, onCode) {
  const video = useRef(null);
  const [camera, setCamera] = useState({ ready: false, error: '', mirror: false });
  const handler = useRef(onCode);
  handler.current = onCode;

  useEffect(() => {
    if (!active) return undefined;
    let stopped = false;
    let stream;
    let timer;
    let last = { code: '', at: 0 };
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { willReadFrequently: true });
    setCamera({ ready: false, error: '', mirror: false });

    async function start() {
      // Browser hanya memberi akses kamera di https:// atau localhost.
      if (!navigator.mediaDevices?.getUserMedia) {
        setCamera({ ready: false, mirror: false, error: 'Kamera hanya bisa dipakai lewat alamat https:// atau localhost. Ketik kode booking di bawah.' });
        return;
      }
      try {
        const [{ default: jsQR }, media] = await Promise.all([
          import('jsqr'),
          navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } } })
            .then((s) => { stream = s; return s; }),
        ]);
        if (stopped) { media.getTracks().forEach((t) => t.stop()); return; }
        video.current.srcObject = media;
        await video.current.play();
        if (stopped) return;
        const facing = media.getVideoTracks()[0].getSettings().facingMode;
        setCamera({ ready: true, error: '', mirror: facing !== 'environment' });

        const read = () => {
          const el = video.current;
          if (stopped || !el) return;
          if (el.videoWidth) {
            const scale = Math.min(1, LEBAR_BACA / el.videoWidth);
            canvas.width = Math.round(el.videoWidth * scale);
            canvas.height = Math.round(el.videoHeight * scale);
            context.drawImage(el, 0, 0, canvas.width, canvas.height);
            const image = context.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(image.data, image.width, image.height, { inversionAttempts: 'dontInvert' })?.data;
            const now = Date.now();
            if (code) {
              if (code !== last.code || now - last.at > JEDA_ULANG) handler.current(code);
              last = { code, at: now };
            }
          }
          timer = setTimeout(read, JEDA_BACA);
        };
        read();
      } catch (e) {
        stream?.getTracks().forEach((t) => t.stop());
        if (!stopped) setCamera({ ready: false, mirror: false, error: cameraError(e) });
      }
    }
    start();

    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [active]);

  return { video, camera };
}

// Check-in dengan memindai QR tiket pasien, atau mengetik kode bookingnya.
// Dialog tetap terbuka supaya petugas bisa melayani pasien berikutnya.
export default function ScanDialog({ open, onClose, onCheckedIn }) {
  const { state, dispatch, poliOf } = useAdmin();
  const [code, setCode] = useState('');
  const [result, setResult] = useState(null); // { tone: 'ok' | 'info' | 'error', title, text }
  const [lastOpen, setLastOpen] = useState(open);
  const { video, camera } = useQrCamera(open, check);
  const input = useRef(null);
  const view = useRef(null);

  if (open !== lastOpen) {
    setLastOpen(open);
    if (open) { setCode(''); setResult(null); }
  }

  // Di komputer kursor langsung di kolom kode (alat pemindai USB bekerja seperti
  // keyboard). Di HP tidak, supaya papan ketik tidak menutupi kamera.
  useEffect(() => {
    if (open) (window.matchMedia('(pointer: fine)').matches ? input : view).current?.focus();
  }, [open]);

  async function check(raw) {
    const value = raw.trim().toUpperCase();
    const date = value.match(/^MQ-(\d{4})(\d{2})(\d{2})-[A-Z]?\d+$/);
    if (!date) {
      setResult({ tone: 'error', title: 'Bukan kode tiket MediQ', text: 'Kode booking diawali MQ, lalu tanggal dan nomor antrean.' });
      return;
    }
    const entry = state.queue.find((e) => e.code === value);
    if (!entry) {
      const now = state.today ? state.today.replaceAll('-', '') : null;
      const other = now && date.slice(1).join('') !== now;
      setResult({
        tone: 'error',
        title: other ? 'Bukan tiket hari ini' : 'Tiket tidak ditemukan',
        text: other ? `Tiket ini untuk ${fmtDate(...date.slice(1).map(Number))}.` : `${value} tidak ada di antrean hari ini. Periksa lagi kodenya.`,
      });
      return;
    }

    const poli = poliOf(entry.poli);
    const title = `${ticket(entry)} · ${entry.name}`;
    const where = `${poli.name}, ${poli.room}`;
    if (entry.status !== 'menunggu' || entry.checkedIn) {
      const text = {
        menunggu: `Sudah check-in sebelumnya. Tunggu dipanggil di ${where}.`,
        dipanggil: `Sedang dipanggil. Langsung ke ${where}.`,
        dilewati: `Nomor ini sudah dilewati. Panggil kembali dari daftar antrean ${poli.name}.`,
        selesai: 'Kunjungan ini sudah selesai.',
        batal: 'Antrean ini sudah dibatalkan.',
      }[entry.status];
      setResult({ tone: entry.status === 'batal' ? 'error' : 'info', title, text });
      setCode('');
      return;
    }
    // Ditolak server: pesannya ditampilkan ServerErrorDialog.
    if (!await dispatch({ type: 'CHECK_IN', id: entry.id })) return;
    setResult({ tone: 'ok', title, text: `Sudah check-in. Tunggu dipanggil di ${where}.` });
    setCode('');
    onCheckedIn(entry.poli);
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      onSubmit={() => check(code)}
      title="Scan QR tiket"
      description="Arahkan QR di tiket pasien ke kamera. Check-in tercatat otomatis."
      footer={<button type="button" className="btn btn--outline btn--sm" onClick={onClose}>Tutup</button>}
    >
      <div className="scan-view" ref={view} tabIndex={-1} data-error={camera.error ? '' : undefined}>
        <video ref={video} muted playsInline aria-label="Gambar kamera" data-mirror={camera.mirror ? '' : undefined} hidden={Boolean(camera.error)} />
        {!camera.ready && <p role={camera.error ? 'alert' : 'status'}>{camera.error || 'Membuka kamera…'}</p>}
      </div>

      <div className="scan-result" role="status" data-tone={result?.tone}>
        {result && <><strong>{result.title}</strong><span>{result.text}</span></>}
      </div>

      <div className="field">
        <label htmlFor="scan-code">Kode booking</label>
        <div className="scan-manual">
          <input ref={input} id="scan-code" type="text" autoComplete="off" autoCapitalize="characters" spellCheck="false"
            placeholder="MQ-20261231-C006" value={code} onChange={(e) => setCode(e.target.value)} />
          <button type="submit" className="btn btn--primary btn--sm" disabled={!code.trim()}>Check-in</button>
        </div>
      </div>
    </Dialog>
  );
}

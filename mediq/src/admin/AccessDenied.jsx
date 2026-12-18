import { Link } from 'react-router-dom';
import { ROLE_LABEL, useAuth } from '../auth/AuthContext.jsx';

// Untuk staf yang sudah login tapi membuka menu di luar perannya.
export default function AccessDenied({ need }) {
  const { user } = useAuth();
  return (
    <section className="adm-panel adm-denied" aria-labelledby="judul-tolak">
      <h1 id="judul-tolak">Menu ini khusus {need}</h1>
      <p>
        Kamu masuk sebagai {ROLE_LABEL[user.role].toLowerCase()}. Minta admin klinik bila perlu mengubah jadwal, kuota, atau data dokter dan poli.
      </p>
      <Link className="btn btn--outline btn--sm" to="/admin/antrean">Kembali ke Antrean</Link>
    </section>
  );
}

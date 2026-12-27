import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import LandingPage from './pages/LandingPage.jsx';
import PatientLoginPage from './pages/PatientLoginPage.jsx';
import StaffLoginPage from './pages/StaffLoginPage.jsx';
import CompleteProfilePage from './pages/CompleteProfilePage.jsx';
import TvPage from './pages/TvPage.jsx';
import PatientLayout from './patient/PatientLayout.jsx';
import HomePage from './patient/HomePage.jsx';
import BookingPage from './patient/BookingPage.jsx';
import TicketPage from './patient/TicketPage.jsx';
import PatientSchedulePage from './patient/SchedulePage.jsx';
import HistoryPage from './patient/HistoryPage.jsx';
import ProfilePage from './patient/ProfilePage.jsx';
import SettingsPage from './patient/SettingsPage.jsx';
import AdminLayout from './admin/AdminLayout.jsx';
import AccessDenied from './admin/AccessDenied.jsx';
import QueuePage from './admin/QueuePage.jsx';
import SchedulePage from './admin/SchedulePage.jsx';
import ClinicPage from './admin/ClinicPage.jsx';
import { RequireRole } from './auth/AuthContext.jsx';

// Rute:
//   /                → landing page pasien
//   /masuk           → login pasien dengan Google (Firebase)
//   /lengkapi-data   → pasien baru melengkapi NIK & No. HP
//   /pasien/*        → portal pasien: beranda, daftar antrean, tiket, jadwal & notifikasi, riwayat, profil
//   /tv              → layar TV ruang tunggu (tanpa login, tanpa nama pasien)
//   /admin/masuk     → login staf: email/username + kata sandi
//   /admin/antrean   → manajemen antrean (petugas, admin klinik)
//   /admin/jadwal    → jadwal dokter, kuota, riwayat perubahan (admin klinik)

// Pindah halaman → mulai dari atas (kecuali menuju #bagian tertentu).
function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) window.scrollTo({ top: 0, behavior: 'instant' });
    else document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [pathname, hash]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/masuk" element={<PatientLoginPage />} />
        <Route path="/lengkapi-data" element={<CompleteProfilePage />} />
        <Route
          path="/pasien"
          element={<RequireRole roles={['pasien']} login="pasien"><PatientLayout /></RequireRole>}
        >
          <Route index element={<HomePage />} />
          <Route path="antrean" element={<Navigate to="baru" replace />} />
          <Route path="antrean/baru" element={<BookingPage />} />
          <Route path="antrean/:key" element={<TicketPage />} />
          <Route path="jadwal" element={<PatientSchedulePage />} />
          <Route path="riwayat" element={<HistoryPage />} />
          <Route path="profil" element={<ProfilePage />} />
          <Route path="pengaturan" element={<SettingsPage />} />
        </Route>
        <Route path="/tv" element={<TvPage />} />
        <Route path="/tiket" element={<Navigate to="/pasien" replace />} />
        <Route path="/admin/masuk" element={<StaffLoginPage />} />
        <Route
          path="/admin"
          element={<RequireRole roles={['petugas', 'admin_klinik']}><AdminLayout /></RequireRole>}
        >
          <Route index element={<Navigate to="antrean" replace />} />
          <Route path="antrean" element={<QueuePage />} />
          <Route
            path="jadwal"
            element={(
              <RequireRole roles={['admin_klinik']} denied={<AccessDenied need="admin klinik" />}>
                <SchedulePage />
              </RequireRole>
            )}
          />
          <Route
            path="klinik"
            element={(
              <RequireRole roles={['admin_klinik']} denied={<AccessDenied need="admin klinik" />}>
                <ClinicPage />
              </RequireRole>
            )}
          />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

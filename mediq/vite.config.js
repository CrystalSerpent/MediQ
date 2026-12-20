import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base '/' karena memakai React Router (BrowserRouter). Saat dideploy, server
// perlu mengarahkan semua rute (mis. /admin/antrean) ke index.html.
export default defineConfig({
  plugins: [react()],
  // `npm run dev` dengan VITE_API=1 memakai API dari kontainer web.
  server: { proxy: { '/api': 'http://localhost:8080' } },
  base: '/',
});

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base '/' karena memakai React Router (BrowserRouter). Saat dideploy, server
// perlu mengarahkan semua rute (mis. /admin/antrean) ke index.html.
export default defineConfig({
  plugins: [react()],
  base: '/',
});

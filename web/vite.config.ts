import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The app calls the API at /api on its own origin. In development Vite forwards those requests
// to the API (port 3000 by default), so the refresh cookie works just as it does in production,
// where the host proxies /api to the API server.
const api = process.env.KURSI_API_URL ?? 'http://localhost:3000';
const proxy = { '/api': api, '/docs': api, '/openapi.json': api };

export default defineConfig({
  // Where the app is served from, such as /kursi/ when it lives under another site.
  base: process.env.KURSI_BASE ?? '/',
  plugins: [react()],
  server: { port: 5173, proxy },
  preview: { port: 4173, proxy },
});

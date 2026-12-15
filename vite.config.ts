import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// MapLibre v6 worker is wired explicitly in src/MapSpike.tsx via
// `?worker&url` + setWorkerUrl() — required under Vite bundling.
export default defineConfig({
  // GitHub Pages project sites serve under /<repo>/ — workflow sets VITE_BASE.
  base: process.env.VITE_BASE ?? '/',
  plugins: [react()],
  worker: { format: 'es' },
});

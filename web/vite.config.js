import { defineConfig } from 'vite';

// The API runs as a separate process. Proxying /api keeps the browser on one
// origin, so the API needs no CORS settings in development.
const apiTarget = process.env.PLAIT_API_PROXY_TARGET || 'http://localhost:8000';

export default defineConfig({
  base: './',
  build: {
    // Keep logos as files: styles.css targets them by class, not by data: URI.
    assetsInlineLimit: 0,
  },
  server: {
    proxy: {
      '/api': { target: apiTarget, changeOrigin: true },
    },
  },
});

import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    // Keep logos as files: styles.css targets them by class, not by data: URI.
    assetsInlineLimit: 0,
  },
});

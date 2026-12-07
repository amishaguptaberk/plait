import { defineConfig, loadEnv } from 'vite';
import { fileURLToPath } from 'node:url';
import { agentCall } from './api/_agent-core.js';

// The API runs as a separate process. Proxying /api keeps the browser on one
// origin, so the API needs no CORS settings in development.
const apiTarget = process.env.PLAIT_API_PROXY_TARGET || 'http://localhost:8000';

// Dev only: serve /api/agent here (before the /api proxy) with the key from the repo's .env.local.
const agentDev = () => ({
  name: 'plait-agent-dev',
  configureServer(server) {
    const env = loadEnv('development', fileURLToPath(new URL('..', import.meta.url)), 'PLAIT_');
    server.middlewares.use('/api/agent', (req, res) => {
      let body = '';
      req.on('data', c => { body += c; });
      req.on('end', async () => {
        let b; try { b = JSON.parse(body || '{}'); } catch { b = {}; }
        const { status, json } = await agentCall(b.messages, env, b.agent || 'records');
        res.statusCode = status; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(json));
      });
    });
  },
});

export default defineConfig({
  plugins: [agentDev()],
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

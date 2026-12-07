import { agentCall } from './_agent-core.js';
// Vercel function: POST /api/agent { agent, messages, turn }. Needs PLAIT_LLM_AUTH_TOKEN, PLAIT_MODEL
// (and optionally PLAIT_LLM_BASE_URL) as project env vars; without them it answers 503 and the
// app uses its scripted path.
// Public demo limit: one live conversation per visitor per day (up to 8 model calls: the coordinator
// and one specialist with its tool steps). Best effort: counts live in memory per warm instance, so a cold start resets them.
const seen = new Map(); // ip → { turn, calls, at }
const DAY = 24 * 3600e3, CALLS_PER_TURN = 8;
function allowed(ip, turn) {
  const now = Date.now(), s = seen.get(ip);
  if (!s || now - s.at > DAY) { seen.set(ip, { turn, calls: 1, at: now }); if (seen.size > 20000) seen.clear(); return true; }
  if (s.turn !== turn || s.calls >= CALLS_PER_TURN) return false;
  s.calls += 1; return true;
}
export default async function handler(req, res) {
  if (req.method !== 'POST') { res.status(405).json({ error: 'method' }); return; }
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (!allowed(ip, String(body.turn || '').slice(0, 40))) { res.status(429).json({ unavailable: true, limited: true }); return; }
  const { status, json } = await agentCall(body.messages, process.env, body.agent || 'records');
  res.status(status).json(json);
}

// Shared by the Vercel function (api/agent.js) and the Vite dev route. The key, model,
// system prompts and tool definitions stay server-side; the browser sends an agent name and messages.
// The model proposes; the app validates every tool call and executes it.
import { AGENTS } from '../shared/agents.js';
// Older clients send no agent name; they get the records agent, which was the only one before.
export const TOOLS = AGENTS.records.tools;
const ok = m => Array.isArray(m) && m.length > 0 && m.length <= 12 && m.every(x => (x.role === 'user' || x.role === 'assistant') && (typeof x.content === 'string' ? x.content.length < 4000 : Array.isArray(x.content) && x.content.length <= 8));
export async function agentCall(messages, env, agent = 'records') {
  const a = typeof agent === 'string' && Object.hasOwn(AGENTS, agent) ? AGENTS[agent] : null;
  if (!a || !ok(messages)) return { status: 400, json: { error: 'bad_request' } };
  const token = env.PLAIT_LLM_AUTH_TOKEN, base = (env.PLAIT_LLM_BASE_URL || 'https://api.concentrate.ai').replace(/\/$/, ''), model = env.PLAIT_MODEL;
  if (!token || !model) return { status: 503, json: { unavailable: true } };
  try {
    const r = await fetch(`${base}/v1/messages`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, 'anthropic-version': '2023-06-01' }, body: JSON.stringify({ model, max_tokens: 700, system: a.system, tools: a.tools, messages }) });
    if (!r.ok) return { status: r.status === 401 || r.status === 402 ? 503 : 502, json: { unavailable: true, upstream: r.status } };
    const j = await r.json();
    return { status: 200, json: { agent, content: j.content, stop_reason: j.stop_reason, model: j.model } };
  } catch { return { status: 502, json: { unavailable: true } }; }
}

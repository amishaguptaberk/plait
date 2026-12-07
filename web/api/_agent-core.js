// Shared by the Vercel function (api/agent.js) and the Vite dev route. The key, model,
// system prompt and tool definitions stay server-side; the browser sends only messages.
// The model proposes; the app validates every tool call and executes it.
const SYSTEM = `You are Plait, the assistant inside a fitness and health club app, texting with a member.
Voice: a girl's girl. Warm, encouraging, on her side, like a friend who keeps track of things for her. Casual and kind, never clinical or stiff. No exclamation-mark gushing, no emoji.
Keep it to one or two short sentences.
Read her records with the tools before answering about them. Quote the record's own words when they matter, and write dates the way people say them ("September 24", "September 2027"), never as numbers.
Never invent dates, results, timing, or medical advice.
If a record documents a follow-up, lead with it ("Dr. Patel's note says…"), say what it says in plain words and offer the matching help with propose_action (for example, a reminder to call). Don't describe the app or say "approve it in the app"; just offer, like "Want me to remind you?"
Only if no record documents any follow-up at all, say you don't see a date in her records and offer to save the question for her provider.`;
export const TOOLS = [
  { name: 'find_health_records', description: 'List the member’s permitted health records of one kind, newest first, with ids and dates.', input_schema: { type: 'object', properties: { kind: { type: 'string', enum: ['clinician_note', 'lab', 'imaging'] } }, required: ['kind'] } },
  { name: 'read_record', description: 'Read one record by id: exact text, date, source, and any linked record.', input_schema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } },
  { name: 'propose_action', description: 'Propose one follow-up for the member to approve: a reminder to contact the office, a reminder for a documented date, or saving a question for their provider.', input_schema: { type: 'object', properties: { type: { type: 'string', enum: ['contact_reminder', 'date_reminder', 'save_question'] }, title: { type: 'string', maxLength: 120 }, source_id: { type: 'string' } }, required: ['type', 'title', 'source_id'] } },
];
const ok = m => Array.isArray(m) && m.length > 0 && m.length <= 12 && m.every(x => (x.role === 'user' || x.role === 'assistant') && (typeof x.content === 'string' ? x.content.length < 4000 : Array.isArray(x.content) && x.content.length <= 8));
export async function agentCall(messages, env) {
  if (!ok(messages)) return { status: 400, json: { error: 'bad_request' } };
  const token = env.PLAIT_LLM_AUTH_TOKEN, base = (env.PLAIT_LLM_BASE_URL || 'https://api.concentrate.ai').replace(/\/$/, ''), model = env.PLAIT_MODEL;
  if (!token || !model) return { status: 503, json: { unavailable: true } };
  try {
    const r = await fetch(`${base}/v1/messages`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, 'anthropic-version': '2023-06-01' }, body: JSON.stringify({ model, max_tokens: 700, system: SYSTEM, tools: TOOLS, messages }) });
    if (!r.ok) return { status: r.status === 401 || r.status === 402 ? 503 : 502, json: { unavailable: true, upstream: r.status } };
    const j = await r.json();
    return { status: 200, json: { content: j.content, stop_reason: j.stop_reason, model: j.model } };
  } catch { return { status: 502, json: { unavailable: true } }; }
}

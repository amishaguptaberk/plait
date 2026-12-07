/* ---------- Diane demo: the agent loop ----------
 * read the relevant records → propose an action → wait for approval → execute once →
 * show a receipt backed by the resulting state.
 * Tools run here, in the app, against the active member's records only. The live model
 * (POST /api/agent, Concentrate gateway, key server-side) decides which tools to call; its
 * output is only a proposal and every argument is validated in code. If the model is
 * unavailable, a scripted planner calls the same tools in the same order.
 * Actions persist in S.dd.actions with ids, so a repeated confirmation returns the same
 * result instead of acting twice. Reminders deliver once when the demo clock passes them.
 */
import { I } from '../lib/icons.js';
import { S } from '../lib/state.js';
import { esc } from '../lib/core.js';
import { clock, dnPush, refresh, save } from './diane.js';
import { AGENTS, SPECIALISTS, routeScripted, toolAllowed } from '../../shared/agents.js';

const member = () => S.dd?.member || 'diane';
const scoped = m => { if (m && m !== member()) throw new Error('out_of_scope'); };

/* ---------- the clinician note (fictional) and its variants for testing ---------- */
const NOTE_TEXT = {
  contact: 'Call our office in September 2027 to discuss whether and when to repeat DXA.',
  dated: 'Repeat DXA on Sep 14, 2027.',
  none: 'Continue supervised strength training. Discuss bone health at your next annual visit.',
};
export function clinicianNote() {
  return { id: 'rec-note-dxa', type: 'Clinician note', kind: 'clinician_note', date: '2026-09-24', source: 'Dr. Patel · Preston Hollow Primary Care (fictional)', text: NOTE_TEXT[S.dd.noteVariant || 'contact'], linked: 'rec-dxa', status: 'From your clinician', values: [] };
}

/* ---------- tools ---------- */
const KINDS = { clinician_note: r => r.kind === 'clinician_note', lab: r => r.type === 'Bloodwork', imaging: r => r.type === 'Baseline DXA' };
function allRecords() { return [clinicianNote(), ...(window.records?.() || [])]; }
// Seeded records carry collected/reported dates; the clinician note carries date.
const recDate = r => r.date || r.collected || r.reported || '';
export const TOOLS = {
  findHealthRecords({ kind, member: m }) {
    scoped(m); if (!KINDS[kind]) throw new Error('bad_kind');
    return allRecords().filter(KINDS[kind]).sort((a, b) => recDate(b).localeCompare(recDate(a))).map(r => ({ id: r.id, type: r.type, date: recDate(r), source: r.source || r.issuer }));
  },
  readRecord({ id, member: m }) {
    scoped(m); const r = allRecords().find(x => x.id === id); if (!r) throw new Error('not_found');
    return { id: r.id, type: r.type, date: recDate(r), source: r.source || r.issuer, text: r.text || r.values.filter(v => v.keep).map(v => `${v.name}: ${v.value} ${v.unit}`).join('; '), linked: r.linked || null };
  },
  readCalendar({ day, member: m }) { scoped(m); return window.dnCalendarDay?.(day) || []; },
  findAvailability({ who, member: m }) { scoped(m); return who === 'patel' ? (window.dnPatelOpenings?.() || []) : []; },
  // A pending action with an exact target and a readable summary. Validated against the record.
  proposeAction({ type, title, source_id, member: m }) {
    scoped(m);
    if (!['contact_reminder', 'date_reminder', 'save_question', 'move', 'booking'].includes(type)) throw new Error('bad_type');
    const src = allRecords().find(x => x.id === source_id); if (!src && ['contact_reminder', 'date_reminder', 'save_question'].includes(type)) throw new Error('no_source');
    const reminder = type === 'contact_reminder' || type === 'date_reminder', at = reminder ? timeFor(type, src) : null;
    if (reminder && !at) throw new Error('no_window');
    const a = { id: `act-${Date.now().toString(36)}`, type, title: defaultTitle(type), modelTitle: String(title || '').slice(0, 120), source: source_id, at, status: 'proposed', member: member(), created: clock().toISOString() };
    (S.dd.actions = S.dd.actions || []).push(a); save();
    return a;
  },
  // Validates approval, rechecks state, executes once. Repeats return the first result.
  confirmAction({ id, at, member: m }) {
    scoped(m); const a = (S.dd.actions || []).find(x => x.id === id); if (!a) throw new Error('not_found');
    if (a.status !== 'proposed') return a; // already done, canceled or failed: same answer
    if (a.type === 'save_question') { TOOLS.savePrivateNote({ text: a.title, provenance: `From your question to Plait · ${fmtDay(clock())}` }); a.status = 'done'; a.result = 'Question saved to Visit prep'; save(); return a; }
    const when = at ? new Date(at) : new Date(a.at), src = allRecords().find(x => x.id === a.source), win = windowFor(src);
    if (!win || isNaN(when) || when < win.from || when > win.to) { a.status = 'failed'; a.result = 'That time is outside the window in your clinician’s note.'; save(); return a; }
    a.at = when.toISOString(); a.status = 'done';
    (S.dd.reminders = S.dd.reminders || []).push({ id: `rem-${a.id}`, action: a.id, title: a.title, at: a.at, source: a.source, status: 'scheduled' });
    a.result = `Reminder set · ${fmtWhen(when)}`; save();
    return a;
  },
  savePrivateNote({ text, provenance, member: m }) {
    scoped(m); const t = String(text || '').trim(); if (!t) throw new Error('empty');
    const n = { id: `q-${Date.now().toString(36)}`, for: 'Your provider', text: t, meta: provenance, fresh: true };
    S.dd.notes.unshift(n); save(); return n;
  },
  // Each scheduled reminder at or before `now` is delivered exactly once.
  listDueReminders({ now, member: m }) {
    scoped(m); const due = (S.dd.reminders || []).filter(r => r.status === 'scheduled' && new Date(r.at) <= now);
    due.forEach(r => { r.status = 'delivered'; r.delivered = now.toISOString(); }); if (due.length) save();
    return due;
  },
};
function windowFor(src) {
  if (!src?.text) return null;
  const m = src.text.match(/(January|February|March|April|May|June|July|August|September|October|November|December) (\d{4})/);
  if (/repeat dxa on (\w{3}) (\d{1,2}), (\d{4})/i.test(src.text)) { const [, mo, d, y] = src.text.match(/on (\w{3}) (\d{1,2}), (\d{4})/i), t = new Date(`${mo} ${d}, ${y} 00:00`); return { from: new Date(+t - 30 * 864e5), to: new Date(+t + 864e5), date: t }; }
  if (m) { const from = new Date(`${m[1]} 1, ${m[2]} 00:00`), to = new Date(from.getFullYear(), from.getMonth() + 1, 0, 23, 59); return { from, to }; }
  return null;
}
// The note supplies the window; Plait proposes 9 AM on its first day (or the documented date).
function timeFor(type, src) { const w = windowFor(src); if (!w) return null; const d = w.date || w.from; return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 9, 0).toISOString(); }
const defaultTitle = t => t === 'contact_reminder' ? 'Call Dr. Patel’s office about repeating your DXA' : t === 'date_reminder' ? 'Repeat DXA' : 'When should I repeat my DXA?';
const fmtDay = t => t.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
export const fmtWhen = t => `${t.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })} · ${t.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
/* ---------- agents: a coordinator in front of specialists ----------
 * Each agent has its own prompt and tools (shared/agents.js). A tool runs only if it is in the
 * calling agent's scope: the records agent can't touch bookings, the schedule agent can't read
 * health records, and the coach agent (registered by diane-weaver.js) sees neither.
 */
const IMPL = {
  coordinator: {
    route_to({ agent }) { if (!SPECIALISTS.includes(agent)) throw new Error('bad_agent'); return { routed: agent }; },
  },
  records: {
    find_health_records: i => TOOLS.findHealthRecords(i),
    read_record: i => TOOLS.readRecord(i),
    propose_action: i => TOOLS.proposeAction(i),
  },
  schedule: {
    list_sessions({ member: m }) { scoped(m); return (window.dnSessions?.() || []).filter(x => x.at > clock()).map(x => ({ id: x.id, at: x.at.toISOString(), when: sayWhen(x.at.toISOString()), coach: 'Elena', minutes: 30, status: x.status })); },
    check_openings({ who, member: m }) { scoped(m); if (!['coach', 'doctor'].includes(who)) throw new Error('bad_who'); return window.dnOpenings?.(who) || []; },
    // Starts the app's own move or booking step, which offers times and waits for Diane's yes.
    request_change({ change, member: m }) {
      scoped(m); const step = { move_session: 'move', book_visit: 'docask' }[change];
      if (!step) throw new Error('bad_change');
      if (window.dnNextStep?.() !== step) throw new Error('not_available_now');
      return { accepted: true, change, next: 'Plait offers the open times and waits for her yes' };
    },
  },
  coach: {},
};
export function registerTools(agent, impl) { Object.assign(IMPL[agent], impl); }
export function runTool(agent, name, input = {}) {
  if (!toolAllowed(agent, name) || !Object.hasOwn(IMPL[agent] || {}, name)) return { ok: false, error: 'not_allowed' };
  try { return { ok: true, value: IMPL[agent][name]({ ...input, member: member() }) }; } catch (e) { return { ok: false, error: e.message }; }
}
const found = (r, name) => r.used.find(u => u.name === name && u.out.ok)?.out.value;

/* ---------- one agent turn: live model, or that agent's scripted planner ---------- */
// The coordinator and the specialist it picks share one turn id, so they count as one live try.
export async function liveAgent(agent, text, turn) {
  const msgs = [{ role: 'user', content: text }], used = [];
  for (let i = 0; i < 5; i++) {
    const r = await fetch('/api/agent', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ agent, messages: msgs, turn }) });
    if (r.status === 429) throw new Error('limited');
    if (!r.ok) throw new Error('unavailable');
    const j = await r.json(); msgs.push({ role: 'assistant', content: j.content });
    const uses = (j.content || []).filter(b => b.type === 'tool_use');
    if (!uses.length) return { agent, text: (j.content || []).filter(b => b.type === 'text').map(b => b.text).join(' ').trim(), used, live: true };
    const results = uses.map(u => { const out = runTool(agent, u.name, u.input || {}); used.push({ name: u.name, input: u.input, out }); return { type: 'tool_result', tool_use_id: u.id, content: JSON.stringify(out.ok ? out.value : { error: out.error }), is_error: !out.ok }; });
    // A routing decision or an accepted change ends the agent's part; no closing reply is needed.
    if (found({ used }, 'route_to') || found({ used }, 'request_change')) return { agent, text: '', used, live: true };
    msgs.push({ role: 'user', content: results });
  }
  throw new Error('too_many_steps');
}
const sayDate = iso => { if (!iso) return 'an undated report'; const [y, m, d] = iso.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }); };
const sayWhen = iso => { const t = new Date(iso); return `${t.toLocaleDateString('en-US', { weekday: 'long' })} at ${t.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`; };
const PLAN = {
  coordinator(text, call) {
    const to = routeScripted(text); if (to) call('route_to', { agent: to });
    if (!to && /\b(thanks?|thank you|thx|ty)\b/i.test(text)) return { text: 'Anytime.' };
    return { text: to ? '' : 'I can help with your sessions, a visit with Dr. Patel, or what’s in your health records. What do you need?' };
  },
  records(text, call) {
    if (/\b(labs?|blood ?work|ferritin|vitamin|results?)\b/i.test(text) && !/\b(scan|dxa|bone)\b/i.test(text)) {
      const labs = call('find_health_records', { kind: 'lab' }).value || [];
      if (!labs.length) return { text: 'I don’t see any lab results in your records yet.' };
      const r = call('read_record', { id: labs[0].id }).value;
      return { text: `Your latest bloodwork is from ${sayDate(r.date)}. Here it is.` };
    }
    const notes = call('find_health_records', { kind: 'clinician_note' }).value || [];
    if (!notes.length) return { text: 'I don’t see a date in your records yet. Want me to save that question for Dr. Patel so it’s ready at your visit?', proposal: call('propose_action', { type: 'save_question', title: 'When should I repeat my DXA?', source_id: 'rec-dxa' }).value };
    const note = call('read_record', { id: notes[0].id }).value, t = note.text;
    if (/call our office/i.test(t)) return { text: `Dr. Patel’s note from September 24 says to call the office in September 2027 to talk about whether and when to repeat it. Want me to remind you?`, proposal: call('propose_action', { type: 'contact_reminder', title: 'Call Dr. Patel’s office about repeating your DXA', source_id: note.id }).value };
    if (/repeat dxa on/i.test(t)) return { text: `Dr. Patel’s note says: “${t}” Want me to remind you so you don’t have to hold onto it?`, proposal: call('propose_action', { type: 'date_reminder', title: 'Repeat DXA', source_id: note.id }).value };
    return { text: 'I don’t see a date in your records, and Dr. Patel’s note doesn’t give timing for a repeat scan. Want me to save the question for your next visit?', proposal: call('propose_action', { type: 'save_question', title: 'When should I repeat my DXA?', source_id: note.id }).value };
  },
  schedule(text, call) {
    const visit = /\b(visit|doctor|dr\.?|patel|appointment)\b/i.test(text);
    const sessions = call('list_sessions').value || [];
    call('check_openings', { who: visit ? 'doctor' : 'coach' });
    if (call('request_change', { change: visit ? 'book_visit' : 'move_session' }).ok) return { text: '' };
    const next = sessions[0];
    const now = visit ? 'Booking a visit with Dr. Patel isn’t open right now.' : 'There’s nothing to move right now.';
    return { text: next ? `Your next session with Elena is ${sayWhen(next.at)}. ${now}` : `You don’t have any sessions coming up. ${now}` };
  },
};
export function scriptedAgent(agent, text) {
  const used = [], call = (name, input = {}) => { const out = runTool(agent, name, input); used.push({ name, input, out }); return out; };
  const r = PLAN[agent](text, call);
  return { agent, used, text: r.text, live: false };
}
async function agentTurn(agent, text, turn) {
  const d = S.dd;
  if (d.forceScripted) return scriptedAgent(agent, text);
  try { return await liveAgent(agent, text, turn); }
  catch (e) { return { ...scriptedAgent(agent, text), limited: e.message === 'limited' }; }
}

/* ---------- the reply: records cited, proposals kept only if they validated ---------- */
function chipsFor(r) {
  const chips = [], seen = new Set();
  const add = id => {
    if (!id || seen.has(id)) return; seen.add(id);
    if (id === 'rec-note-dxa') { chips.push(['doc', 'Clinician note · Sep 24, 2026', 'dnRecNote()']); return; }
    const rec = (window.records?.() || []).find(x => x.id === id); if (!rec) return;
    const day = recDate(rec) ? new Date(`${recDate(rec).slice(0, 10)}T00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';
    chips.push(['doc', day ? `${rec.type} · ${day}` : rec.type, `dnRecOpen('${id}')`]);
  };
  r.used.filter(u => u.name === 'read_record' && u.out.ok).forEach(u => { add(u.out.value.id); add(u.out.value.linked); });
  const p = found(r, 'propose_action'); if (p) { add(p.source); if (p.source === 'rec-note-dxa') add('rec-dxa'); }
  return chips;
}
const LIMITED = 'You’ve used this demo’s one live try. To keep using the live model, it needs an LLM API key. This answer uses the scripted path.';
function finish(trace, r, fallbackText) {
  const d = S.dd;
  d.msgs = d.msgs.filter(m => m.t !== 'typing'); d.pending = null; d.busy = false;
  d.lastAgent = `${trace.map(a => AGENTS[a].label).join(' → ')} · ${r.live ? 'live model' : 'scripted path'}`;
  // An accepted schedule change hands off to the app's own step, which replies and asks for her yes.
  if (found(r, 'request_change') && window.dnRunStep?.({ move_session: 'move', book_visit: 'docask' }[found(r, 'request_change').change])) { save(); return; }
  const proposal = found(r, 'propose_action');
  dnPush({ t: 'msg', who: 'plait', text: r.text || fallbackText, links: chipsFor(r), src: r.limited ? LIMITED : undefined });
  if (proposal) dnPush({ t: 'propose', action: proposal.id });
  save(); refresh();
}

/* ---------- a typed message: the coordinator picks the specialist ---------- */
export async function dnCoordinate(text) {
  const d = S.dd; if (d.pending || d.busy || d.call) return;
  dnPush({ t: 'msg', who: 'diane', text });
  d.busy = true; dnPush({ t: 'typing', text: '' }); refresh();
  try { await coordinate(text); }
  catch { finish(['coordinator'], { used: [], text: '', live: false }, 'Sorry, I couldn’t finish that. Try asking again.'); }
}
async function coordinate(text) {
  const d = S.dd;
  const turn = `t-${Date.now().toString(36)}`;
  const c = await agentTurn('coordinator', `Member: ${text}`, turn);
  const to = found(c, 'route_to')?.routed;
  if (!to) { finish(['coordinator'], c, PLAN.coordinator('', () => ({})).text); return; }
  d.msgs = d.msgs.filter(m => m.t !== 'typing'); dnPush({ t: 'typing', text: to === 'records' ? 'Checking your records…' : 'Checking your schedule…' }); refresh();
  // The specialist takes the live path only if the coordinator did; one live try covers both.
  const r = c.live && !d.forceScripted ? await agentTurn(to, `Member: ${text}`, turn) : { ...scriptedAgent(to, text), limited: c.limited };
  if (to === 'records' && r.live && !found(r, 'propose_action') && !r.text) Object.assign(r, scriptedAgent('records', text));
  finish(['coordinator', to], r, to === 'records' ? 'I checked your records.' : 'I checked your schedule.');
}

/* ---------- the repeat-scan branch, in the thread: straight to the records agent ---------- */
export const RESCAN_Q = 'When should I redo my bone scan?';
export async function dnRescan() {
  const d = S.dd; if (d.pending || d.call) return;
  dnPush({ t: 'msg', who: 'diane', text: RESCAN_Q });
  d.pending = 'rescan'; dnPush({ t: 'typing', text: 'Checking your follow-up note…' }); refresh();
  try {
    const r = await agentTurn('records', `Member: ${RESCAN_Q}`, `t-${Date.now().toString(36)}`);
    // Whatever the model said, the proposal is only kept if it validated.
    if (r.live && !found(r, 'propose_action')) { const s = scriptedAgent('records', RESCAN_Q); r.used.push(...s.used); if (!r.text) r.text = s.text; }
    finish(['records'], r, 'I checked your records.');
  } catch { finish(['records'], { used: [], text: '', live: false }, 'Sorry, I couldn’t finish that. Try asking again.'); }
  d.done.rescan = true; save(); refresh();
}
export function proposeCard(m, anim) {
  const a = (S.dd.actions || []).find(x => x.id === m.action); if (!a) return '';
  if (a.status === 'done') return a.type === 'save_question'
    ? `<div class="dn-rcpt${anim}"><span class="dn-rcpt-ic">${I('check', 14)}</span><span class="grow"><b>Question saved for your provider</b><span>Visit prep · private</span><span class="dn-rcpt-links"><button class="link" onclick="dnGo('dvisit')">View visit prep</button></span></span></div>`
    : `<div class="dn-rcpt${anim}"><span class="dn-rcpt-ic">${I('clock', 14)}</span><span class="grow"><b>${esc(a.result)}</b><span>${esc(a.title)}</span><span class="dn-rcpt-links"><button class="link" onclick="dnCare('care-next')">What’s next</button><button class="link" onclick="dnRemEdit('rem-${a.id}')">Edit</button><button class="link" onclick="dnRemCancel('rem-${a.id}')">Cancel</button></span></span></div>`;
  if (a.status === 'canceled') return `<p class="xs muted${anim}" style="margin:4px 2px">Reminder not set.</p>`;
  if (a.status === 'failed') return `<p class="xs dn-err${anim}" style="margin:4px 2px">${esc(a.result)}</p>`;
  if (a.type === 'save_question') return `<div class="dn-card dn-prop${anim}"><span class="lbl">Save a question · Visit prep</span><b class="dn-t">“${esc(a.title)}”</b><div class="row" style="gap:8px;margin-top:10px"><button class="btn sm" onclick="dnConfirm('${a.id}')">Save question</button><button class="btn sm ghost" onclick="dnDecline('${a.id}')">Not now</button></div></div>`;
  const t = new Date(a.at), local = new Date(+t - t.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
  return `<div class="dn-card dn-prop${anim}"><span class="lbl">${a.type === 'contact_reminder' ? 'Reminder to call' : 'Reminder'} · from your clinician’s note</span><b class="dn-t">${esc(a.title)}</b>
    <label class="field" style="margin:8px 0 0"><span>When</span><input type="datetime-local" id="rem-at-${a.id}" value="${local}"></label>
    <p class="xs muted" style="margin:4px 0 0">The note gives the window; you choose the time. Nothing is set until you approve.</p>
    <div class="row" style="gap:8px;margin-top:10px"><button class="btn sm" onclick="dnConfirm('${a.id}')">Set reminder</button><button class="btn sm ghost" onclick="dnDecline('${a.id}')">Not now</button></div></div>`;
}
export function dnConfirm(id) {
  const el = document.getElementById(`rem-at-${id}`), at = el?.value ? new Date(el.value).toISOString() : null;
  const a = TOOLS.confirmAction({ id, at, member: member() });
  if (a.status === 'failed') window.toast?.(a.result);
  refresh();
}
export function dnDecline(id) { const a = (S.dd.actions || []).find(x => x.id === id); if (a && a.status === 'proposed') { a.status = 'canceled'; save(); } refresh(); }
export function dnRecNote() {
  const n = clinicianNote();
  window.openSheet(`<div class="dn-detail"><span class="lbl">Clinician note · ${n.date.slice(5).replace('-', '/')}/2026</span><p class="sm" style="margin:8px 0 6px">“${esc(n.text)}”</p><p class="xs muted">${esc(n.source)} · linked to your Baseline DXA · private to you</p>
    <button class="btn ghost" style="margin-top:12px" onclick="closeSheet();dnRecOpen('rec-dxa')">Open Baseline DXA</button><button class="btn ghost" style="margin-top:8px" onclick="closeSheet()">Done</button></div>`);
}

/* ---------- What's next (My care) ---------- */
export function whatsNext() {
  const rem = (S.dd.reminders || []).filter(r => r.status !== 'canceled').sort((a, b) => a.at.localeCompare(b.at));
  const a = S.dd.appt;
  const rows = [
    ...(a && ['booked', 'requested'].includes(a.status) ? [`<button class="care-row" onclick="dnAppt()"><span class="grow"><b>Video visit · Dr. Patel</b><span class="xs muted">Mon, Oct 26 · 11:00 AM · ${a.status === 'booked' ? 'Confirmed appointment' : 'Requested, not confirmed'}</span></span>${I('chev', 15, 'var(--tx3)')}</button>`] : []),
    ...rem.map(r => `<div class="care-row"><span class="grow"><b>${esc(r.title)}</b><span class="xs muted">${r.status === 'delivered' ? 'Reminded' : 'Reminder'} · ${fmtWhen(new Date(r.at))} · from your clinician’s note</span></span>${r.status === 'scheduled' ? `<span class="row" style="gap:10px"><button class="link xs" onclick="dnRemEdit('${r.id}')">Edit</button><button class="link xs" onclick="dnRemCancel('${r.id}')">Cancel</button></span>` : ''}</div>`),
  ];
  return `<div id="care-next">${rows.length ? rows.join('') : '<p class="sm muted" style="margin:6px 2px">Nothing scheduled. Ask Plait about a follow-up anytime.</p>'}</div>`;
}
export function dnRemEdit(id) {
  const r = (S.dd.reminders || []).find(x => x.id === id); if (!r || r.status !== 'scheduled') return;
  const t = new Date(r.at), local = new Date(+t - t.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
  window.openSheet(`<div class="di-edit"><span class="lbl">Edit reminder</span><p class="sm" style="margin:6px 0 0">${esc(r.title)}</p><label class="field" style="margin-top:10px"><span>When</span><input type="datetime-local" id="rem-edit" value="${local}"></label><p id="rem-err" class="dn-err" role="alert"></p>
    <button class="btn" onclick="dnRemSave('${id}')">Save</button><button class="btn ghost" style="margin-top:8px" onclick="closeSheet()">Cancel</button></div>`);
}
export function dnRemSave(id) {
  const r = S.dd.reminders.find(x => x.id === id), v = document.getElementById('rem-edit')?.value, t = v ? new Date(v) : null;
  const w = windowFor(allRecords().find(x => x.id === r.source));
  if (!t || (w && (t < w.from || t > w.to))) { document.getElementById('rem-err').textContent = 'Pick a time in the window your clinician’s note gives.'; return; }
  r.at = t.toISOString(); const a = S.dd.actions.find(x => x.id === r.action); if (a) { a.at = r.at; a.result = `Reminder set · ${fmtWhen(t)}`; }
  save(); window.closeSheet(); refresh();
}
export function dnRemCancel(id) { const r = (S.dd.reminders || []).find(x => x.id === id); if (!r || r.status !== 'scheduled') return; r.status = 'canceled'; const a = S.dd.actions.find(x => x.id === r.action); if (a) { a.result = 'Reminder canceled'; } save(); window.toast?.('Reminder canceled'); refresh(); }
// Called whenever the demo clock moves: one message per due reminder, once.
export function dnDeliverDue() {
  if (!S.dd || S.dd.member === 'leah') return;
  const due = TOOLS.listDueReminders({ now: clock(), member: member() });
  due.forEach(r => dnPush({ t: 'msg', who: 'plait', text: `Hey, it’s ${new Date(r.at).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}. This is your nudge to call Dr. Patel’s office about whether and when to repeat your DXA, like the note asked.`, links: [['doc', 'Clinician note · Sep 24, 2026', 'dnRecNote()']] }));
  return due.length;
}

// The stage actions use the same record: proposed when Plait offers, then the result of the one execution.
export function logAction(type, key, status, result) {
  const d = S.dd; d.actions = d.actions || [];
  let a = d.actions.find(x => x.key === key && x.type === type);
  if (!a) { a = { id: `act-${type}-${key}`, key, type, member: member(), status: 'proposed', created: clock().toISOString() }; d.actions.push(a); }
  if (status && a.status === 'proposed') { a.status = status; a.result = result; }
  save(); return a;
}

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
export const TOOLS = {
  findHealthRecords({ kind, member: m }) {
    scoped(m); if (!KINDS[kind]) throw new Error('bad_kind');
    return allRecords().filter(KINDS[kind]).sort((a, b) => b.date.localeCompare(a.date)).map(r => ({ id: r.id, type: r.type, date: r.date, source: r.source }));
  },
  readRecord({ id, member: m }) {
    scoped(m); const r = allRecords().find(x => x.id === id); if (!r) throw new Error('not_found');
    return { id: r.id, type: r.type, date: r.date, source: r.source, text: r.text || r.values.filter(v => v.keep).map(v => `${v.name}: ${v.value} ${v.unit}`).join('; '), linked: r.linked || null };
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
function runTool(name, input) {
  const map = { find_health_records: 'findHealthRecords', read_record: 'readRecord', propose_action: 'proposeAction' };
  try { return { ok: true, value: TOOLS[map[name]]({ ...input, member: member() }) }; } catch (e) { return { ok: false, error: e.message }; }
}

/* ---------- one turn: live model, or the scripted planner ---------- */
async function liveTurn(question) {
  const msgs = [{ role: 'user', content: `Member: ${question}` }], used = [], turn = `t-${Date.now().toString(36)}`;
  let proposal = null;
  for (let i = 0; i < 5; i++) {
    const r = await fetch('/api/agent', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages: msgs, turn }) });
    if (r.status === 429) throw new Error('limited');
    if (!r.ok) throw new Error('unavailable');
    const j = await r.json(); msgs.push({ role: 'assistant', content: j.content });
    const uses = (j.content || []).filter(b => b.type === 'tool_use');
    if (!uses.length) return { text: (j.content || []).filter(b => b.type === 'text').map(b => b.text).join(' ').trim(), used, proposal, live: true };
    const results = uses.map(u => { const out = runTool(u.name, u.input || {}); used.push({ name: u.name, input: u.input, out }); if (u.name === 'propose_action' && out.ok) proposal = out.value; return { type: 'tool_result', tool_use_id: u.id, content: JSON.stringify(out.ok ? out.value : { error: out.error }), is_error: !out.ok }; });
    msgs.push({ role: 'user', content: results });
  }
  throw new Error('too_many_steps');
}
function scriptedTurn() {
  const used = [], call = (name, input) => { const out = runTool(name, input); used.push({ name, input, out }); return out; };
  const notes = call('find_health_records', { kind: 'clinician_note' }).value || [];
  if (!notes.length) return { text: 'I don’t see a date in your records yet. Want me to save that question for Dr. Patel so it’s ready at your visit?', used, proposal: call('propose_action', { type: 'save_question', title: 'When should I repeat my DXA?', source_id: 'rec-dxa' }).value };
  const note = call('read_record', { id: notes[0].id }).value, t = note.text;
  if (/call our office/i.test(t)) return { text: `Dr. Patel’s note from September 24 says to call the office in September 2027 to talk about whether and when to repeat it. Want me to remind you?`, used, proposal: call('propose_action', { type: 'contact_reminder', title: 'Call Dr. Patel’s office about repeating your DXA', source_id: note.id }).value };
  if (/repeat dxa on/i.test(t)) return { text: `Dr. Patel’s note says: “${t}” Want me to remind you so you don’t have to hold onto it?`, used, proposal: call('propose_action', { type: 'date_reminder', title: 'Repeat DXA', source_id: note.id }).value };
  return { text: 'I don’t see a date in your records, and Dr. Patel’s note doesn’t give timing for a repeat scan. Want me to save the question for your next visit?', used, proposal: call('propose_action', { type: 'save_question', title: 'When should I repeat my DXA?', source_id: note.id }).value };
}

/* ---------- the repeat-scan branch, in the thread ---------- */
export const RESCAN_Q = 'When should I redo my bone scan?';
export async function dnRescan() {
  const d = S.dd; if (d.pending || d.call) return;
  dnPush({ t: 'msg', who: 'diane', text: RESCAN_Q });
  d.pending = 'rescan'; dnPush({ t: 'typing', text: 'Checking your follow-up note…' }); refresh();
  let r;
  let limited = false;
  try { r = d.forceScripted ? scriptedTurn() : await liveTurn(RESCAN_Q); }
  catch (e) { limited = e.message === 'limited'; r = scriptedTurn(); }
  // Whatever the model said, the proposal is only kept if it validated; the reply cites the record read.
  if (r.live && !r.proposal) { const s = scriptedTurn(); r.proposal = s.proposal; if (!r.text) r.text = s.text; }
  d.msgs = d.msgs.filter(m => m.t !== 'typing'); d.pending = null;
  const readIds = r.used.filter(u => u.name === 'read_record' && u.out.ok).map(u => u.out.value.id);
  const chips = readIds.includes('rec-note-dxa') || r.proposal?.source === 'rec-note-dxa' ? [['doc', 'Clinician note · Sep 24, 2026', 'dnRecNote()'], ['doc', 'Baseline DXA · Sep 18', "dnRecOpen('rec-dxa')"]] : [['doc', 'Baseline DXA · Sep 18', "dnRecOpen('rec-dxa')"]];
  d.lastAgent = r.live ? 'Live model (Concentrate)' : 'Scripted path (model unavailable or switched off)';
  dnPush({ t: 'msg', who: 'plait', text: r.text || 'I checked your records.', links: chips, src: limited ? 'You’ve used this demo’s one live try. To keep using the live model, it needs an LLM API key. This answer uses the scripted path.' : undefined });
  if (r.proposal) dnPush({ t: 'propose', action: r.proposal.id });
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

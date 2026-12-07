/* ---------- Diane demo: Elena's Weaver view ----------
 * The same demo, seen by Elena on the same clock. One screen for running her next session
 * with Diane: the booking, Diane's request, Reply to Diane, and the session's check-in QR.
 * Everything here reads the shared records in S.dd (bookings, attendance, Diane's thread
 * with Elena), so a reschedule or check-in shows on both sides. Elena's view and her Plait
 * assistant see only what a Weaver may: bookings, attendance, and what Diane sends her.
 * Diane's visit prep, reports and personal calendar are never read here.
 */
import './diane-weaver.css';
import { I, PIL } from '../lib/icons.js';
import { S } from '../lib/state.js';
import { closeSheet, esc, go, openSheet, rerender, toast, view } from '../lib/core.js';
import { qrSvg } from '../lib/qr.js';
import { SCR } from './registry.js';
import { HERO, clock, codeState, plaitMark, renderControls, save } from './diane.js';
import { liveAgent, registerTools, runTool } from './diane-agent.js';

const TUE = { id: 'strength-w5-1', at: new Date(2026, 9, 27, 14, 0), mins: 30, room: 'Plait strength room' };
const tueEnd = () => new Date(+TUE.at + TUE.mins * 60e3);
// Elena's other sessions on a day she sees Diane: fictional, one per strand, for context only.
const OTHERS = [
  { who: 'Ana K.', svc: 'Mobility', strand: 'mend', h: 9, m: 0 },
  { who: 'Marcus R.', svc: 'Strength', strand: 'move', h: 11, m: 0 },
  { who: 'Small group', svc: 'Breathing & focus', strand: 'mind', h: 12, m: 30 },
  { who: 'Priya S.', svc: 'Habit check-in', strand: 'maint', h: 16, m: 30 },
];
// The strand comes from the booked service: coached strength is Move.
const SERVICE_STRAND = { Strength: 'move', Mobility: 'mend', 'Breathing & focus': 'mind', 'Habit check-in': 'maint' };
const hhmm = t => `${t.getHours() % 12 || 12}${t.getMinutes() ? ':' + String(t.getMinutes()).padStart(2, '0') : ''} ${t.getHours() < 12 ? 'AM' : 'PM'}`;
const dayName = t => t.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const strandIc = (k, size = 16) => `<span class="ic dw-ic" style="background:${PIL[k].c}" role="img" aria-label="${PIL[k].name}">${I(k, size)}</span>`;

/* ---------- role switch (presenter) ---------- */
export function dnRole(role) {
  const d = S.dd; if (!d || d.call || d.pending || d.phase === 'onb' && role === 'weaver') return;
  const cur = d.role === 'weaver' ? 'weaver' : 'member'; if (cur === role) return;
  // Each view keeps its own screen and scroll; both read the same clock and records.
  d.views = { ...(d.views || {}), [cur]: { screen: S.screen, scroll: view().scrollTop } };
  const to = d.views[role] || { screen: role === 'weaver' ? 'dweaver' : 'home', scroll: 0 };
  d.role = role; closeSheet(); go(to.screen, true); view().scrollTop = to.scroll || 0;
  save(); renderControls();
}

/* ---------- the shared records Elena can see ---------- */
function req() { return S.dd.elenaReq; }
function reqMsg() { const r = req(); return r && S.dd.elena.msgs.find(m => m.id === r.msg); }
function replyMsg() { const r = req(); return r?.reply && S.dd.elena.msgs.find(m => m.id === r.reply); }
// Diane's bookings with Elena, from the same records Diane's app reads.
function sessions() { return window.dnSessions().map(x => ({ ...x, end: new Date(+x.at + 30 * 60e3) })); }
function attOf(id) { const d = S.dd; return id === HERO.id ? (d.att && !d.att.missed ? d.att : null) : d.atts?.[id] || null; }
const SRC = { qr: 'Confirmed by QR check-in', coach_code: 'Confirmed with your check-in code', coach: 'Confirmed by you', self_reported: 'Self-reported by Diane' };
// Featured: today's ended session (unconfirmed or just attended), else Diane's next session.
function featured() {
  const c = clock(), all = sessions(), today = all.filter(x => x.at.toDateString() === c.toDateString() && x.end <= c);
  const ended = today[today.length - 1];
  const next = all.find(x => x.end > c);
  if (ended && !attOf(ended.id)) return { s: ended, state: 'unconfirmed', next };
  if (ended) return { s: ended, state: 'attended', next };
  if (next) return { s: next, state: c >= next.at ? 'now' : 'upcoming', next: null };
  return null;
}
function codeFor(id) {
  const d = S.dd;
  if (id === HERO.id) { window.dnEnsureCode(); return codeState() === 'active' ? d.code : null; }
  if (id === TUE.id) { if (!d.tcode || tueCodeState() !== 'active') issueTue(); return tueCodeState() === 'active' ? d.tcode : null; }
  return null;
}

/* ---------- Weaver home ---------- */
function weaverHome() {
  const c = clock(), f = featured(), r = req(), m = reqMsg(), rep = replyMsg();
  const rows = sessions().filter(x => x.at.toDateString() === c.toDateString()).map(x => ({ at: x.at, who: 'Diane', svc: 'Strength', strand: 'move', st: attOf(x.id) ? 'Attended' : x.end <= c ? 'Unconfirmed' : x.at <= c ? 'In session' : 'Booked', id: x.id }));
  if (rows.length) OTHERS.forEach(o => { const at = new Date(c.getFullYear(), c.getMonth(), c.getDate(), o.h, o.m); rows.push({ at, who: o.who, svc: o.svc, strand: SERVICE_STRAND[o.svc], st: at < c ? 'Attended' : 'Booked' }); });
  rows.sort((a, b) => a.at - b.at);
  let body = '';
  if (f) {
    const s = f.s, when = `${dayName(s.at)} · ${hhmm(s.at).replace(':00', '')} · 30 min`;
    const label = { upcoming: 'Up next', now: 'Now', unconfirmed: 'Just ended · Attendance unconfirmed', attended: 'Attended' }[f.state];
    const forThis = m && r.session === s.id;
    let mid = '', acts = '';
    if (f.state === 'upcoming' || f.state === 'now') {
      mid = forThis ? (rep
        ? `<div class="dw-req ack"><span class="lbl">You replied</span><p>“${esc(rep.text.length > 60 ? rep.text.slice(0, 58) + '…' : rep.text)}”</p></div>`
        : `<div class="dw-req"><div class="between"><span class="lbl">Diane’s request</span><span class="dw-pill">New</span></div><p>“${esc(m.text)}”</p></div>`)
        : '<p class="xs muted dw-noreq">No requests from Diane for this session.</p>';
      acts = rep && forThis ? `<button class="btn ghost" onclick="dwThread(${rep.id})">View conversation</button>` : `<button class="btn" onclick="dwThread()">Reply to Diane</button>`;
    } else if (f.state === 'unconfirmed') {
      mid = '<p class="sm dw-note">Diane hasn’t checked in yet. Show her the code, or the QR.</p>';
      acts = `<button class="btn" onclick="dwCode('${s.id}')">Show check-in code</button>`;
    } else {
      const a = attOf(s.id);
      mid = `<p class="dw-confirmed">${I('check', 15)} Attendance confirmed · ${SRC[a.source]}</p>`;
      acts = `<button class="btn ghost" onclick="dwBooking('${s.id}')">View session</button>`;
    }
    body = `<div class="card dw-next" style="--c:var(--move)">
      <div class="dw-nexthead">${strandIc('move', 18)}<span class="lbl">${label}</span></div>
      <b class="dw-title">Strength with Diane</b><span class="sm">${when}</span><span class="xs muted">${TUE.room}</span>
      ${mid}<div class="dw-acts">${acts}</div></div>
      ${f.state === 'attended' && f.next ? `<button class="card dw-nextup" onclick="dwBooking('${f.next.id}')">${strandIc('move', 14)}<span class="grow"><span class="lbl">Next with Diane</span><b>${dayName(f.next.at)} · ${hhmm(f.next.at)}</b></span>${I('chev', 15, 'var(--tx3)')}</button>` : ''}`;
  } else body = '<div class="card"><p class="sm muted">No upcoming sessions with Diane.</p></div>';
  return `<div class="dw">
   <header class="dw-top"><div><span class="lbl">Elena · Weaver view</span><p class="h1" style="font-size:24px;margin:2px 0 0">Hi, Elena</p></div>
    <button class="dn-ask" onclick="dwAsk()" aria-label="Ask Plait">${plaitMark(20)}<span class="dn-ask-t">Ask Plait</span></button></header>
   <div class="pad">${body}
   <span class="lbl dn-gaplbl">Today’s sessions · ${dayName(c)}</span>
   <div class="card dw-list">${rows.length ? rows.map(x => `<button class="dw-row" ${x.id ? `onclick="dwBooking('${x.id}')"` : 'disabled'}>${strandIc(x.strand)}<span class="grow"><b>${hhmm(x.at)}</b> · ${esc(x.who)}<span class="xs muted">${x.svc}</span></span><span class="dw-badge">${x.st}</span></button>`).join('') : '<p class="sm muted" style="margin:10px 0">No sessions with Diane today.</p>'}</div>
   <p class="xs muted dw-scope">${I('lock', 12)} Elena sees bookings, attendance and messages Diane sends her. Diane’s visit prep and health records stay with Diane.</p>
   </div></div>`;
}
export function dwBooking(id = featured()?.s.id) {
  const s = sessions().find(x => x.id === id); if (!s) return;
  const c = clock(), a = attOf(id), st = a ? 'Attended' : s.end <= c ? 'Unconfirmed' : 'Booked';
  openSheet(`<div class="dn-booksheet"><span class="lbl">Session details · shared booking</span><p class="h2" style="margin:6px 0 10px">Strength with Diane</p>
    <div class="card dn-list"><div class="dn-set"><span>When</span><b>${dayName(s.at)} · ${hhmm(s.at)}</b></div><div class="dn-set"><span>Strand</span><b>Move</b></div><div class="dn-set"><span>Length</span><b>30 minutes</b></div><div class="dn-set"><span>Where</span><b>${TUE.room}</b></div><div class="dn-set"><span>Status</span><b>${st}</b></div>${a ? `<div class="dn-set"><span>Attendance</span><b>${SRC[a.source]}</b></div>` : ''}${s.moved ? '<div class="dn-set"><span>Changed</span><b>Moved from Thu, Oct 22 · 2 PM</b></div>' : ''}</div>
    ${!a && s.end <= c ? `<button class="btn" style="margin-top:12px" onclick="dwCode('${id}')">Show check-in code</button>` : ''}
    <button class="btn ghost" style="margin-top:8px" onclick="closeSheet()">Done</button></div>`);
}

/* ---------- Elena ↔ Diane thread, from Elena's side ---------- */
function weaverThread() {
  const d = S.dd, e = d.elena, all = sessions(), ctx = all.find(x => x.id === req()?.session) || featured()?.s || null;
  const row = x => `<div class="dn-row ${x.who === 'elena' ? 'diane' : 'plait'}" id="dwm-${x.id}" tabindex="-1"><div class="dn-bub ${x.who === 'elena' ? 'diane' : 'dn-human'}">${esc(x.text)}</div><div class="dn-src">${x.who === 'elena' ? 'You' : 'Diane'}</div></div>`;
  return `<div class="dn-chat">
   <header class="topbar detail-header dn-head"><button class="iconbtn" onclick="go('dweaver')" aria-label="Back">${I('back', 20)}</button>
    <div class="dn-who"><span class="av dn-elav" style="width:32px;height:32px" aria-hidden="true">D</span><div><b>Diane</b><span>Member · Strength</span></div></div><span style="width:40px"></span></header>
   ${ctx ? `<button class="dw-context" onclick="dwBooking('${ctx.id}')">${strandIc('move', 14)} Strength with Diane · ${dayName(ctx.at)} · ${hhmm(ctx.at)} <span>${attOf(ctx.id) ? 'Attended' : ctx.end <= clock() ? 'Unconfirmed' : 'Booked'}</span></button>` : ''}
   <div class="dn-thread dw-thread" role="log" aria-label="Conversation with Diane">${e.msgs.map(row).join('')}</div>
   <div class="dn-compose"><div class="dn-field"><input id="dw-input" placeholder="Message Diane" aria-label="Message Diane" value="${esc(d.wdraftText || '')}" oninput="S.dd.wdraftText=this.value" onkeydown="if(event.key==='Enter')dwSend()"><button class="dn-send" onclick="dwSend()" aria-label="Send">${I('send', 18)}</button></div></div></div>`;
}
export function dwThread(at) {
  go('dweaverthread'); save();
  setTimeout(() => { const t = document.querySelector('.dw-thread'); if (!t) return; const el = at ? document.getElementById(`dwm-${at}`) : null; if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('dn-flash'); setTimeout(() => el.classList.remove('dn-flash'), 1200); } else t.scrollTop = t.scrollHeight; }, 40);
}
// Elena's reply goes into the one shared thread. The first reply to an open request
// acknowledges it; Diane then sees "Elena replied" in Messages and on the session.
function reply(text) {
  const d = S.dd, e = d.elena, r = req();
  const m = { id: ++e.n, who: 'elena', text, at: clock().toISOString() };
  e.msgs.push(m); e.unread += 1;
  if (r && r.status === 'sent') { r.status = 'ack'; r.reply = m.id; d.ackAnim = true; setTimeout(() => { d.ackAnim = false; }, 400); }
  d.wdraftText = '';
  return m;
}
export function dwSend() {
  const v = (document.getElementById('dw-input')?.value || '').trim(); if (!v) return;
  reply(v); save(); rerender(); renderControls();
  const t = document.querySelector('.dw-thread'); if (t) t.scrollTop = t.scrollHeight;
}

/* ---------- Ask Plait (Weaver context only) ---------- */
const ASKS = { brief: 'What should I know before my next session?', draft: 'Can you draft a reply to Diane?' };
function weaverAsk() {
  const d = S.dd, log = d.wask || [], r = req(), next = !log.some(x => x.k === 'brief') ? 'brief' : r && r.status === 'sent' && !log.some(x => x.k === 'draft') ? 'draft' : null;
  const row = x => x.who === 'elena'
    ? `<div class="dn-row diane"><div class="dn-bub diane">${esc(x.text)}</div></div>`
    : `<div class="dn-row plait">${x.text ? `<div class="dn-bub plait">${esc(x.text)}</div>` : ''}${x.links ? `<div class="dn-links">${x.links.map(([icn, label, fn]) => `<button class="dn-link" onclick="${fn}">${I(icn, 13)}${label}</button>`).join('')}</div>` : ''}${x.card === 'draft' ? draftCard() : ''}</div>`;
  return `<div class="dn-chat">
   <header class="topbar detail-header dn-head"><button class="iconbtn" onclick="go('dweaver')" aria-label="Back">${I('back', 20)}</button>
    <div class="dn-who">${plaitMark(32)}<div><b>Plait</b><span>For Weavers · bookings and member messages</span></div></div><span style="width:40px"></span></header>
   <div class="dn-thread" role="log" aria-label="Ask Plait">${log.map(row).join('') || '<p class="xs muted" style="text-align:center;margin:24px">Ask about your next session.</p>'}${d.wbusy ? '<p class="xs muted" role="status" style="margin:6px 4px">Checking…</p>' : ''}</div>
   <div class="dn-compose">${next ? `<button class="dn-suggest" onclick="dwAskSay('${next}')"><span>Suggested</span>${ASKS[next]}</button>` : ''}</div></div>`;
}
function draftCard() {
  const d = S.dd, sent = d.wdraft === 'sent';
  return `<div class="dn-card dn-prop dw-draft"><span class="lbl">Draft reply to Diane</span><p class="sm" style="margin:6px 0 10px">“${esc(d.wdraftBody || DRAFT)}”</p>
    ${sent ? `<button class="dn-statuschip ack" onclick="dwThread(${d.wdraftId})">${I('check', 13)} Sent to Diane · View</button>` : `<div class="row" style="gap:8px"><button class="btn sm" onclick="dwDraftSend()">Send to Diane</button><button class="btn sm ghost" onclick="dwDraftEdit()">Edit</button></div>`}</div>`;
}
const DRAFT = 'We’ll start with setup on Tuesday.';
export function dwAsk() { go('dweaverask'); save(); }
/* ---------- the coach agent: Elena's own Plait, scoped to what a Weaver may see ---------- */
// Bookings with Diane and the messages Diane sent Elena. No health records: those tools
// aren't in this agent's scope (shared/agents.js), so the app refuses them even if asked.
registerTools('coach', {
  read_next_session() { const s = sessions().find(x => x.end > clock()); return s ? { id: s.id, member: 'Diane', when: spokenWhen(s.at), minutes: 30, kind: 'Coached strength' } : null; },
  read_member_requests() {
    const r = req();
    return { messages: S.dd.elena.msgs.filter(x => x.who === 'diane').map(x => ({ id: x.id, text: x.text, when: x.at ? spokenWhen(new Date(x.at)) : null })), open_request: r ? { status: r.status, session: r.session, message: r.msg } : null };
  },
  propose_reply({ text }) {
    const t = String(text || '').trim(), r = req();
    if (!t || t.length > 280) throw new Error('bad_text');
    if (!r || r.status !== 'sent') throw new Error('no_open_request');
    return { draft: t };
  },
});
const spokenWhen = t => `${t.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })} at ${t.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
const used = (r, name) => r?.used?.find(u => u.name === name && u.out.ok)?.out.value;
// The brief's links follow what the agent read: the session, and Diane's message if there is one.
function briefLinks(next, reqs) {
  const o = reqs?.open_request, links = [];
  if (o && o.message && o.session === next?.id) links.push(['msg', 'Diane’s message', `dwThread(${o.message})`]);
  if (next) links.push(['cal', 'Session details', `dwBooking('${next.id}')`]);
  return links;
}
function scriptedAsk(k) {
  const d = S.dd, trace = [], call = (name, input) => { const out = runTool('coach', name, input); trace.push({ name, out }); return out.ok ? out.value : null; };
  if (k === 'brief') {
    const next = call('read_next_session'), reqs = call('read_member_requests'), s = next && sessions().find(x => x.id === next.id);
    const when = s ? `${s.at.toDateString() === clock().toDateString() ? 'today' : dayName(s.at).split(',')[0]} at ${hhmm(s.at).replace(':00', '').replace(' PM', '').replace(' AM', '')}` : '';
    const ask = reqs?.open_request && reqs.open_request.session === next?.id;
    d.wask.push(!s ? { who: 'plait', text: 'You have no upcoming sessions with Diane.' }
      : { who: 'plait', text: ask ? `Diane asked to start with equipment setup. You have 30 minutes with her ${when}.` : `Nothing new from Diane. You have 30 minutes with her ${when}.`, links: briefLinks(next, reqs) });
  } else if (k === 'draft') {
    call('read_member_requests'); const p = call('propose_reply', { text: DRAFT });
    d.wdraftBody = p?.draft || DRAFT; d.wdraft = 'proposed';
    d.wask.push({ who: 'plait', text: 'Here’s a draft. Review it before it goes.', card: 'draft' });
  }
}
function liveAsk(k, r) {
  const d = S.dd;
  if (k === 'brief') { if (!r.text) return false; d.wask.push({ who: 'plait', text: r.text, links: briefLinks(used(r, 'read_next_session'), used(r, 'read_member_requests')) }); return true; }
  const p = used(r, 'propose_reply'); if (!p) return false;
  d.wdraftBody = p.draft; d.wdraft = 'proposed';
  d.wask.push({ who: 'plait', text: r.text || 'Here’s a draft. Review it before it goes.', card: 'draft' });
  return true;
}
export async function dwAskSay(k) {
  const d = S.dd; d.wask = d.wask || [];
  if (d.wbusy || d.wask.some(x => x.k === k)) return;
  d.wask.push({ who: 'elena', text: ASKS[k], k });
  let r = null;
  if (!d.forceScripted) {
    d.wbusy = true; save(); rerender();
    try { r = await liveAgent('coach', `Coach: ${ASKS[k]}`, `w-${Date.now().toString(36)}`); } catch { r = null; }
    d.wbusy = false;
  }
  let live = false;
  try { live = !!r && liveAsk(k, r); if (!live) scriptedAsk(k); }
  catch { d.wbusy = false; d.wask.push({ who: 'plait', text: 'Sorry, I couldn’t finish that. Try asking again.' }); }
  d.lastAgent = `Coach agent · ${live ? 'live model' : 'scripted path'}`;
  save(); rerender(); renderControls();
  const t = document.querySelector('.dn-thread'); if (t) t.scrollTop = t.scrollHeight;
}
export function dwDraftSend() {
  const d = S.dd; if (d.wdraft !== 'proposed') return; // a second tap sends nothing
  d.wdraft = 'sent'; const m = reply(d.wdraftBody || DRAFT); d.wdraftId = m.id;
  toast('Sent to Diane'); save(); rerender(); renderControls();
}
export function dwDraftEdit() {
  const d = S.dd;
  openSheet(`<div class="di-edit"><span class="lbl">Edit reply</span><textarea id="dw-draft" class="di-editin" rows="3">${esc(d.wdraftBody || DRAFT)}</textarea>
    <button class="btn" style="margin-top:12px" onclick="S.dd.wdraftBody=document.getElementById('dw-draft').value.trim()||S.dd.wdraftBody;closeSheet();rerender()">Save draft</button><button class="btn ghost" style="margin-top:8px" onclick="closeSheet()">Cancel</button></div>`);
}

/* ---------- the session's check-in QR, after it ends ---------- */
const PREFIX = 'PLAIT1|checkin|';
function sixDigits() { const a = new Uint32Array(1); crypto.getRandomValues(a); return String(a[0] % 1e6).padStart(6, '0'); }
export function tueCodeState() {
  const c = S.dd.tcode; if (!c) return 'none';
  if (c.used) return 'used';
  if (clock() > new Date(c.expires)) return 'expired';
  return 'active';
}
export const tuePayload = c => `${PREFIX}${c.booking}|member-diane|${c.value}|${c.n}`;
function issueTue() {
  const d = S.dd;
  if (d.atts?.[TUE.id] || clock() < tueEnd()) return;
  d.tcode = { value: sixDigits(), booking: TUE.id, n: (d.tcode?.n || 0) + 1, issued: clock().toISOString(), expires: new Date(2026, 9, 27, 18, 0).toISOString(), used: false };
}
// One sheet per booking: the six-digit code first (the demo path), the QR in the same sheet.
export function dwCode(id, showQR) {
  const d = S.dd, s = sessions().find(x => x.id === id); if (!s) return;
  if (clock() < s.end) { toast(`Opens at ${hhmm(s.end)}, when the session ends`); return; }
  const a = attOf(id), c = a ? null : codeFor(id);
  const payload = c && (id === HERO.id ? window.payloadFor(c) : tuePayload(c));
  openSheet(`<div class="dw-qr"><span class="lbl">Check-in · Strength with Diane · ${dayName(s.at)} · ${hhmm(s.at)}</span>
    ${a ? `<p class="h2" style="margin:12px 0 6px">${I('check', 18)} Diane is checked in</p><p class="xs muted">${SRC[a.source]}</p>`
      : !c ? '<p class="sm muted" style="margin:14px 0">This session’s code has expired. Mark attendance from the session details.</p>'
      : `<p class="dw-code" aria-label="Code ${c.value.split('').join(' ')}">${c.value.slice(0, 3)}&nbsp;${c.value.slice(3)}</p>${qrSvg(payload, { label: `Check-in QR for Diane, ${dayName(s.at)} ${hhmm(s.at)}`, size: 150 })}<p class="xs muted">Diane enters the code from her booking, or scans the QR · works once · until 6 PM</p>`}
    <button class="btn ghost" style="margin-top:8px" onclick="closeSheet()">Done</button></div>`);
  save(); renderControls();
}
export function dwQR() { const f = featured(); if (f) dwCode(f.s.id, true); }
// Called by Diane's scanner and code entry for the Tuesday booking.
export function verifyTue(value) {
  const d = S.dd, st = tueCodeState();
  if (d.atts?.[TUE.id]) return { kind: 'already' };
  if (st === 'expired') return { kind: 'expired', message: 'This code has expired. Elena can confirm your attendance from her side.' };
  if (st !== 'active' || value !== d.tcode.value) return { kind: 'mismatch', message: 'This code doesn’t match your booking. Ask Elena for the code on her screen.' };
  return { ok: true };
}
export function redeemTue(source) {
  const d = S.dd; if (d.atts?.[TUE.id]) return false;
  d.tcode.used = true;
  d.atts = { ...(d.atts || {}), [TUE.id]: { booking: TUE.id, member: 'member-diane', source, at: clock().toISOString() } };
  return true;
}
export const TUE_ID = TUE.id;

SCR.dweaver = weaverHome;
SCR.dweaverthread = weaverThread;
SCR.dweaverthread.after = () => { const t = document.querySelector('.dw-thread'); if (t && !document.querySelector('.dw-thread .dn-flash')) t.scrollTop = t.scrollHeight; };
SCR.dweaverask = weaverAsk;

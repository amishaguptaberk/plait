/* ---------- Diane demo: Oura · Demo, and My care ----------
 * Oura is a labeled demo fixture: three nights of sleep duration (Oct 19–21). In week 4,
 * after Diane says she keeps waking up, Plait offers Connect Oura / Skip for now. She sees
 * what will be imported and chooses whether Plait may use it in future check-ins. The card
 * expands into a small chart; selecting a night shows the device reading and, separately,
 * her own Tuesday note. Device readings and her words are never merged.
 * My care (Profile) lists her providers. Dr. Patel's openings come from a labeled simulated
 * scheduler; providers she adds herself offer Open booking page or Call office. Clinician
 * records and visit prep are private to Diane unless she shares them.
 */
import './diane-oura.css';
import { I } from '../lib/icons.js';
import { S } from '../lib/state.js';
import { closeSheet, esc, openSheet, rerender, tbar, toast } from '../lib/core.js';
import { SCR } from './registry.js';
import { dnPush, refresh, save } from './diane.js';

export const OURA = [ // Oura · Demo fixture, nights ending on these dates
  { date: '2026-10-19', label: 'Oct 19', mins: 408 },
  { date: '2026-10-20', label: 'Oct 20', mins: 372 },
  { date: '2026-10-21', label: 'Oct 21', mins: 354 },
];
export const TUESDAY_NOTE = 'I’ve been waking up around three.';
const hm = m => `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} m`;
export const ouraOn = () => S.dd?.oura?.status === 'connected';

/* ---------- in the thread ---------- */
export function dnOuraStart() {
  const d = S.dd; if (d.oura || d.pending || d.call) return;
  d.oura = { status: 'offered', use: true, sel: null };
  dnPush({ t: 'msg', who: 'diane', text: 'I keep waking up around three. Is that showing up anywhere?' });
  dnPush({ t: 'msg', who: 'plait', text: d.intake?.profile?.wear === 'Oura Ring' ? 'You mentioned wearing an Oura Ring. Want to bring in your sleep history?' : 'If you wear an Oura Ring, I can bring in your sleep history. Want to?' });
  dnPush({ t: 'oura' });
  refresh();
}
export function dnOuraConnect(yes) {
  const d = S.dd, o = d.oura; if (!o || o.status !== 'offered') return;
  if (!yes) { o.status = 'skipped'; dnPush({ t: 'msg', who: 'plait', text: 'Okay. Your Tuesday note is here whenever you want it.', links: [['user', 'Tuesday check-in', `dnSleepNote('${new Date(2026, 9, 20, 17, 0).toISOString()}')`]] }); refresh(); return; }
  o.status = 'importing'; refresh();
  setTimeout(() => {
    if (S.dd !== d || o.status !== 'importing') return;
    if (d.ouraFail) { o.status = 'failed'; dnPush({ t: 'msg', who: 'plait', text: 'I couldn’t import from Oura just now. Your Tuesday note is still here, and you can try again later.' }); refresh(); return; }
    o.status = 'connected'; o.at = new Date().toISOString(); o.sel = null; o.fresh = true; save(); refresh();
  }, 1400);
}
export function dnOuraPick(date) {
  const d = S.dd, o = d.oura; if (!o || o.status !== 'connected') return;
  o.sel = o.sel === date ? null : date; o.fresh = false;
  if (date === '2026-10-20' && !d.done.ouraNote) { d.done.ouraNote = true; dnPush({ t: 'msg', who: 'plait', text: 'I’ll keep that note next to your sleep history so you can see both.' }); }
  refresh();
}
function chart(o, compact) {
  const max = 480;
  return `<div class="oura-chart${o.fresh && !compact ? ' fresh' : ''}" role="group" aria-label="Sleep duration, Oura Demo">
    ${OURA.map(n => `<button class="oura-bar${o.sel === n.date ? ' on' : ''}" aria-pressed="${o.sel === n.date}" onclick="${compact ? `dnOuraSheet('${n.date}')` : `dnOuraPick('${n.date}')`}" aria-label="${n.label}: ${hm(n.mins)}">
      <span class="oura-col"><i style="--h:${n.mins / max}"></i></span><b>${hm(n.mins).replace(' 0', ' ')}</b><span class="xs muted">${n.label}</span></button>`).join('')}
  </div>`;
}
function detail(o) {
  const n = OURA.find(x => x.date === o.sel); if (!n) return '<p class="xs muted oura-hint">Tap a night to see the reading.</p>';
  return `<div class="oura-detail"><div class="oura-src"><b>${hm(n.mins)}</b><span>Oura · Demo · night ending ${n.label}</span></div>
    ${n.date === '2026-10-20' ? `<div class="oura-note"><span class="lbl">Your Tuesday note</span><p>“${TUESDAY_NOTE}”</p><span class="xs muted">Your words · Tue, Oct 20 check-in</span></div>` : ''}</div>`;
}
export function ouraCard(anim) {
  const o = S.dd.oura; if (!o) return '';
  if (o.status === 'offered') return `<div class="dn-card oura-card${anim}"><span class="lbl">Connect Oura · Demo</span>
    <p class="sm" style="margin:6px 0 8px">Plait would import <b>sleep duration for the last three nights</b>. Nothing else from your ring.</p>
    <label class="oura-use"><input type="checkbox" ${o.use ? 'checked' : ''} onchange="S.dd.oura.use=this.checked;save()"> Plait may use it in future check-ins</label>
    <div class="row" style="gap:8px;margin-top:10px"><button class="btn sm" onclick="dnOuraConnect(true)">Connect Oura</button><button class="btn sm ghost" onclick="dnOuraConnect(false)">Skip for now</button></div></div>`;
  if (o.status === 'importing') return `<div class="dn-card oura-card${anim}" role="status"><span class="lbl">Oura · Demo</span><p class="sm oura-importing"><i class="dn-spin" aria-hidden="true"></i> Importing sleep history…</p></div>`;
  if (o.status === 'connected') return `<div class="dn-card oura-card open${anim}"><div class="between"><span class="lbl">Sleep · Oura · Demo</span><span class="xs muted">${o.use ? 'Used in check-ins' : 'Not used in check-ins'}</span></div>${chart(o)}${detail(o)}</div>`;
  if (o.status === 'skipped') return `<p class="xs muted oura-gone${anim}">Oura not connected. You can connect it later in Profile.</p>`;
  return `<p class="xs muted oura-gone${anim}">Oura import didn’t complete.</p>`;
}
// The same chart, from a source chip in the call or elsewhere.
export function dnOuraSheet(sel) {
  const o = S.dd.oura; if (!o || o.status !== 'connected') { toast('Oura isn’t connected'); return; }
  const view = { ...o, sel: sel || o.sel || '2026-10-20', fresh: false };
  openSheet(`<div class="dn-detail"><span class="lbl">Sleep · Oura · Demo · Oct 19–21</span>${chart(view, true)}${detail(view)}<button class="btn ghost" style="margin-top:12px" onclick="closeSheet()">Done</button></div>`);
}
export const ouraTrend = () => `Just under seven hours (Oct 19) to just under six (Oct 21)`;

/* ---------- My care (Profile) ---------- */
function myCare() {
  const d = S.dd, a = d.appt, booked = a?.status === 'booked', note = d.notes.find(n => n.id === 'q-sleep');
  const mine = d.providers || [];
  return `${tbar('My care', "dnRet('dcare','profile')")}<div class="pad">
   <div class="dn-private">${I('lock', 15)} Private. Clinician records and visit prep stay with you unless you share them.</div>
   <span class="lbl dn-gaplbl">What’s next</span>
   <div class="card care-prov">${window.whatsNext?.() || ''}</div>
   <span class="lbl dn-gaplbl">Results</span>
   ${window.resultCards?.() || ''}
   <span class="lbl dn-gaplbl">Your plan · fictional sample</span>
   <div class="card dn-list care-ins">
    <div class="dn-set"><span>Plan</span><b>Lone Star Health PPO<br><span class="xs muted">Sample plan · no live insurance check</span></b></div>
    <div class="dn-set"><span>Eligibility</span><b>Active · sample</b></div>
    <div class="dn-set"><span>Dr. Patel</span><b>In network · sample</b></div>
    <div class="dn-set"><span>Preston Hollow Primary Care</span><b>In network · sample</b></div>
    <div class="dn-set"><span>Referral</span><b>Not required for primary care · sample</b></div>
    <div class="dn-set"><span>Cost estimate</span><b>$25 copay · estimate, not a bill</b></div>
   </div>
   <span class="lbl dn-gaplbl">Your providers</span>
   <div class="card care-prov" id="care-patel"><div class="between"><b class="dn-t">Dr. Patel</b>${booked ? `<span class="pill">${I('check', 11)} Confirmed</span>` : a?.status === 'requested' ? '<span class="pill">Requested</span>' : ''}</div>
     <span class="xs muted">Primary care · Preston Hollow Primary Care · openings from a simulated scheduler (Demo)</span>
     ${a && ['booked', 'requested'].includes(a.status) ? `<button class="care-row" onclick="dnAppt()"><span class="grow"><b>Video visit · Mon, Oct 26 · 11:00 AM</b><span class="xs muted">${booked ? `Confirmed · ${esc(a.conf)}` : 'Requested · not confirmed yet'} · Plait plan</span></span>${I('chev', 15, 'var(--tx3)')}</button>` : '<p class="xs muted" style="margin:8px 0 0">No visit booked.</p>'}
     ${note ? `<button class="care-row" onclick="dnNote('q-sleep')"><span class="grow"><b>Your saved question</b><span class="xs muted">“${esc(note.text.length > 60 ? note.text.slice(0, 58) + '…' : note.text)}” · Your note</span></span>${I('chev', 15, 'var(--tx3)')}</button>` : ''}
     ${careReq()}
     <div class="care-links">${ouraOn() ? `<button class="link" onclick="dnOuraSheet()">Oura · Demo · three nights</button>` : ''}<button class="link" onclick="dnDiag('dn-dxa')">Uploaded DXA report · Sep 18</button></div></div>
   ${mine.map((p, i) => `<div class="card care-prov"><b class="dn-t">${esc(p.name)}</b><span class="xs muted">${esc(p.role || 'Provider')} · added by you</span>
     <div class="row" style="gap:8px;margin-top:10px">${p.link ? `<a class="btn sm ghost" href="${esc(p.link)}" target="_blank" rel="noopener">Open booking page</a>` : ''}${p.phone ? `<a class="btn sm ghost" href="tel:${esc(p.phone.replace(/[^\d+]/g, ''))}">Call office</a>` : ''}<button class="link" onclick="dnCareRemove(${i})">Remove</button></div></div>`).join('')}
   <button class="btn ghost" style="margin:12px 0 4px" onclick="dnCareAdd()">Add a provider</button>
   <span class="lbl dn-gaplbl">Health records</span>
   <div class="card list" style="padding:2px 16px"><button class="it" style="width:100%;text-align:left" onclick="dnGo('drecords')"><div class="ic" style="color:var(--cy)">${I('note', 19)}</div><div class="grow"><b style="font:700 15px var(--display)">Health records</b><div class="xs muted">Bloodwork, scans, and reports · ${window.records().length} saved</div></div>${I('chev', 16, 'var(--tx3)')}</button></div>
   <div style="height:28px"></div>
  </div>`;
}
// One clearly simulated request to Dr. Patel's office, in four states:
// Options found → Request sent → Office needs to confirm network → Confirmed.
const CARE_OPTS = [new Date(2026, 10, 5, 10, 30), new Date(2026, 10, 6, 9, 0)];
const careWhen = t => `${t.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} · ${t.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
export function careStatusLine() { const q = S.dd?.careReq; if (!q) return ''; const t = q.at2 ? careWhen(new Date(q.at2)) : ''; return { options: 'Options found', sent: `Request sent · ${t}`, network: 'Office needs to confirm network', confirmed: `Confirmed · ${t}` }[q.status] || ''; }
function careReq() {
  const q = S.dd.careReq, order = ['options', 'sent', 'network', 'confirmed'], at = q ? order.indexOf(q.status) : -1;
  if (!q) return `<button class="care-row" onclick="dnCareFind()"><span class="grow"><b>Find a follow-up visit</b><span class="xs muted">Shows Dr. Patel’s openings · simulated in this demo</span></span>${I('chev', 15, 'var(--tx3)')}</button>`;
  const steps = [['Options found', 0], ['Request sent', 1], ['Network confirmed', 2], ['Confirmed', 3]].map(([t, i]) => `<li class="${at > i || (i === 3 && at === 3) ? 'done' : at === i ? 'now' : ''}">${i === 2 && at === 2 ? 'Office needs to confirm network' : t}</li>`).join('');
  const body = q.status === 'options' ? `<p class="sm" style="margin:6px 0">Dr. Patel has video openings:</p><div class="care-opts">${CARE_OPTS.map(t => `<button class="btn sm ghost" onclick="dnCareRequest('${t.toISOString()}')">${careWhen(t)}</button>`).join('')}</div><p class="xs muted" style="margin:8px 0 0">Choosing one sends a request. Nothing is booked until the office confirms.</p>`
    : q.status === 'sent' ? `<p class="xs muted">Requested ${careWhen(new Date(q.at2))}. Waiting for the office. Nothing is booked yet.</p>`
    : q.status === 'network' ? `<p class="sm" style="margin:6px 0">The office is holding ${careWhen(new Date(q.at2))} and needs to confirm your plan is in network before it’s booked.</p><p class="xs muted">You don’t need to do anything. Plait tells you when they confirm.</p>`
    : `<p class="xs muted">Confirmed · ${careWhen(new Date(q.at2))} · video visit</p>`;
  return `<div class="care-req"><span class="lbl">Follow-up request · simulated</span><ol class="care-steps">${steps}</ol>${body}
    ${q.status === 'confirmed' ? '' : `<button class="link" style="margin-top:6px" onclick="S.dd.careReq=null;save();rerender()">${q.status === 'options' ? 'Not now' : 'Withdraw request'}</button>`}</div>`;
}
export function dnCareFind() { const d = S.dd; if (!d.careReq) { d.careReq = { status: 'options' }; save(); } window.dnGo('dcare'); setTimeout(() => document.querySelector('.care-req')?.scrollIntoView({ block: 'center' }), 60); }
export function dnCareRequest(at) { const q = S.dd.careReq; if (!q || q.status !== 'options' || !at) return; q.status = 'sent'; q.at2 = at; q.sentAt = new Date().toISOString(); save(); rerender(); toast('Request sent to Dr. Patel’s office'); }
// Presenter: the office answers. First it holds the time pending a network check, then confirms.
export function dnCareRespond() { const q = S.dd.careReq; if (!q) return; if (q.status === 'sent') q.status = 'network'; else if (q.status === 'network') { q.status = 'confirmed'; toast('Dr. Patel’s office confirmed'); } else return; save(); refresh(); }
export function dnCareConfirm() { dnCareRespond(); }
export function dnCareAdd() {
  openSheet(`<div class="di-edit"><span class="lbl">Add a provider</span>
    <label class="field" style="margin-top:10px"><span>Name</span><input id="cp-name" placeholder="e.g. Dr. Rivera"></label>
    <label class="field"><span>Role</span><input id="cp-role" placeholder="e.g. Physical therapist"></label>
    <label class="field"><span>Booking link · optional</span><input id="cp-link" inputmode="url" placeholder="https://"></label>
    <label class="field"><span>Office number · optional</span><input id="cp-phone" inputmode="tel" placeholder="(214) 555-0100"></label>
    <p id="cp-err" class="dn-err" role="alert"></p>
    <button class="btn" onclick="dnCareSave()">Save</button><button class="btn ghost" style="margin-top:8px" onclick="closeSheet()">Cancel</button></div>`);
}
export function dnCareSave() {
  const v = id => document.getElementById(id)?.value.trim() || '', name = v('cp-name'), link = v('cp-link');
  if (!name) { document.getElementById('cp-err').textContent = 'Add a name.'; return; }
  if (link && !/^https:\/\/[^\s]+\.[^\s]+/.test(link)) { document.getElementById('cp-err').textContent = 'Booking links start with https://'; return; }
  S.dd.providers = [...(S.dd.providers || []), { name, role: v('cp-role'), link, phone: v('cp-phone') }];
  closeSheet(); save(); rerender();
}
export function dnCareRemove(i) { S.dd.providers = (S.dd.providers || []).filter((_, j) => j !== i); save(); rerender(); }
export function dnCare(focus) { window.dnGo('dcare'); if (focus) setTimeout(() => { const el = document.getElementById(focus); el?.scrollIntoView({ block: 'center' }); el?.classList.add('dn-flash'); setTimeout(() => el?.classList.remove('dn-flash'), 1200); }, 60); }
SCR.dcare = myCare;

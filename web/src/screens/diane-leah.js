/* ---------- Demo members: Leah ----------
 * Leah, 34, a former recreational powerlifter seven months postpartum, back at work as a
 * project manager. She shares childcare and has one reliable window: Saturday morning.
 * She uses the same intake and reveal as Diane and branches on her own answers. Her state
 * is separate from Diane's (calendar, coach, notes, messages, scores, check-ins): the
 * inactive member is parked on the active one as `other`, so one save holds both and
 * Reset clears both. Everything here is fictional.
 */
import { I, PIL } from '../lib/icons.js';
import { S } from '../lib/state.js';
import { closeSheet, esc, go, openSheet, rerender, toast, view } from '../lib/core.js';
import { SCR } from './registry.js';
import { clock, plaitMark, renderControls, save } from './diane.js';

const SAT = new Date(2026, 9, 24, 10, 30), SUN = new Date(2026, 9, 25, 9, 0);
const PRS = 'Back squat 225 lb · Bench 135 lb · Deadlift 275 lb (2024, self-reported)';

function freshLeah() {
  const base = window.dnFresh();
  return { ...base, member: 'leah', phase: 'lonb', intake: window.intakeBlank('leah'), msgs: [], notes: [], leah: { fit: null, felt: null, showPRs: false, context: null } };
}
// Member switch (presenter, outside the phone). Each member keeps her own screen.
export function dnMember(m) {
  const cur = S.dd; if (!cur || (cur.member || 'diane') === m || cur.call || cur.pending) return;
  const next = cur.other || (m === 'leah' ? freshLeah() : null); if (!next) return;
  cur.lastScreen = S.screen; cur.lastScroll = view().scrollTop; delete cur.other;
  next.other = cur; S.dd = next;
  window.dnSync?.(); closeSheet();
  go(next.lastScreen || (m === 'leah' ? 'dintake' : 'home'), true); view().scrollTop = next.lastScroll || 0;
  save(); renderControls();
}
export function lhOpen() { const d = S.dd; if (d.member !== 'leah') return; d.lhOpened = true; go('lhome'); view().scrollTop = 0; save(); }
export function lhJump() { const d = S.dd; if (d.member !== 'leah' || d.phase !== 'lonb' || !d.intake?.done) return; d.phase = 'lsat'; window.dnSync?.(); if (S.screen !== 'lhome') go('lhome'); save(); rerender(); renderControls(); }
export function lhFit(v) { const L = S.dd.leah; if (L.fit) return; L.fit = v; save(); rerender(); }
export function lhFelt(v) { const L = S.dd.leah; L.felt = L.felt === v ? null : v; save(); rerender(); }
export function lhPRs() { const L = S.dd.leah; L.showPRs = !L.showPRs; save(); rerender(); }
export function lhContext() {
  const L = S.dd.leah;
  openSheet(`<div class="di-edit"><span class="lbl">Optional · self-reported</span><p class="sm muted" style="margin:6px 0 0">Anything you’d like Plait to keep in mind, like being postpartum. Only you see it. Clinical guidance, if you choose to share it, stays a separate record.</p>
    <textarea id="lh-ctx" class="di-editin" rows="3" placeholder="e.g. Seven months postpartum">${esc(L.context || '')}</textarea>
    <button class="btn" style="margin-top:12px" onclick="S.dd.leah.context=document.getElementById('lh-ctx').value.trim()||null;closeSheet();save();rerender()">Save</button>
    ${L.context ? `<button class="btn ghost" style="margin-top:8px" onclick="S.dd.leah.context=null;closeSheet();save();rerender()">Remove</button>` : ''}
    <button class="btn ghost" style="margin-top:8px" onclick="closeSheet()">Cancel</button></div>`);
}

function leahHome() {
  const d = S.dd, x = d.intake, L = d.leah, p = x?.proposal, after = d.phase === 'lsat', booked = !!x?.choice;
  const c = clock(), wk = [
    p?.fits ? { at: SAT, t: p.title, s: 'move', st: after ? 'Ended · attendance not recorded' : booked ? 'Booked' : 'Suggested' } : null,
    x?.routine.find(r => r.id === 'stroller') ? { at: SUN, t: 'Stroller walk', s: 'maint', st: 'Routine · not tracked' } : null,
  ].filter(Boolean);
  return `<div class="dw">
   <header class="dw-top"><div><span class="lbl">${c.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}</span><p class="h1" style="font-size:24px;margin:2px 0 0">Hi, ${esc(x?.profile?.name || 'Leah')}</p></div>${plaitMark(30)}</header>
   <div class="pad">
    <div class="card lh-next"><span class="lbl">${after ? 'Earlier today' : 'Next'}</span><b class="dw-title">${p?.title || 'No session yet'}</b><span class="sm">${p?.fits ? `${p.when} · ${p.mins} min · ${p.cost}` : esc(p?.note || '')}</span>
     ${p?.fits ? `<span class="xs muted">${esc(p.note)}</span><button class="btn ghost" style="margin-top:12px" onclick="diFirst()">Review session</button>` : ''}</div>
    ${after ? `<div class="card lh-ask"><div class="row" style="gap:8px">${plaitMark(22)}<b>Plait</b><span class="xs dim">${c.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</span></div>
      <p class="sm" style="margin:8px 0 10px">Did Saturday give you enough time, or did it feel rushed?</p>
      ${L.fit ? `<p class="xs muted">${I('check', 12)} You said: ${L.fit} · saved</p>` : `<div class="row" style="gap:8px"><button class="btn sm" onclick="lhFit('Enough time')">Enough time</button><button class="btn sm ghost" onclick="lhFit('A bit rushed')">A bit rushed</button></div>`}</div>` : ''}
    ${x?.profile?.area ? `<p class="xs muted" style="margin:10px 2px 0">Sessions near ${esc(x.profile.area.split(',')[0])}${window.CLUBS?.[x.profile.area] ? ` · ${window.CLUBS[x.profile.area]}` : ''} · <button class="link xs" onclick="diEditBasics()">Change</button></p>` : ''}
    <span class="lbl dn-gaplbl">Your week</span>
    <div class="card dw-list">${wk.map(e => `<div class="dw-row"><span class="ic dw-ic" style="background:${PIL[e.s].c}">${I(e.s, 16)}</span><span class="grow"><b>${e.at.toLocaleDateString('en-US', { weekday: 'short' })} · ${e.at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</b><span class="xs muted">${esc(e.t)}</span></span><span class="dw-badge">${e.st}</span></div>`).join('') || '<p class="sm muted" style="margin:10px 0">Nothing scheduled yet.</p>'}</div>
    <span class="lbl dn-gaplbl">Progress</span>
    <div class="card dn-list">
     <div class="dn-set"><span>Saturday fit</span><b>${L.fit || (after ? 'Not answered yet' : 'After your session')}</b></div>
     <div class="dn-set"><span>How it felt</span><b>${after ? ['Easy', 'About right', 'Hard'].map(v => `<button class="chip ${L.felt === v ? 'on' : ''}" onclick="lhFelt('${v}')">${v}</button>`).join(' ') : 'After your session'}</b></div>
     <div class="dn-set"><span>Previous PRs</span><b>${L.showPRs ? esc(PRS) : x?.hidePRs ? 'Hidden, as you asked' : 'Hidden'}<br><button class="link xs" onclick="lhPRs()">${L.showPRs ? 'Hide' : 'Show'}</button></b></div>
    </div>
    <span class="lbl dn-gaplbl">Private context</span>
    <div class="card dn-list"><div class="dn-set"><span>About you · optional</span><b>${L.context ? `${esc(L.context)} · self-reported` : 'Not shared'}<br><button class="link xs" onclick="lhContext()">${L.context ? 'Edit' : 'Add'}</button></b></div></div>
    <p class="xs muted dw-scope">${I('lock', 12)} Simone makes training decisions with you. Plait suggests times from your stated window and preferences.</p>
    <button class="link" style="display:block;margin:4px auto 28px" onclick="go('dstart')">Your starting Plait</button>
   </div></div>`;
}
SCR.lhome = leahHome;

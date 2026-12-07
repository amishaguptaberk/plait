/* ---------- Guide: a short Home tour, then one tip at a time in context ----------
 * One reusable coachmark: a small box with a pointer, anchored to the real control, which
 * gets a soft ring. Tapping the control dismisses the tip and the control does its normal
 * thing; Got it dismisses without acting. The box sits below the control, or above it when
 * there's no room, and stays inside the phone frame. Nothing shows during a call, a pending
 * reply or confirmation, or while a text field has focus (the keyboard is up).
 * State lives in S.dd.guide, per member, saved with the rest of the demo:
 *   tour: 'pending' | 'active' | 'done' | 'skipped', step, seen: { tipId: true }.
 * Skipping the tour keeps every tip quiet until Show tips again (Profile) or the presenter
 * reset. Film mode never shows tips.
 */
import './diane-guide.css';
import { I, PIL } from '../lib/icons.js';
import { S } from '../lib/state.js';
import { esc, view } from '../lib/core.js';
import { save } from './diane.js';

const FILM = new URLSearchParams(location.search).get('film') === '1';
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const TOUR = [
  { sel: '.dn-daysec', title: 'Today and what’s next', text: 'Tap a date to see what’s planned.', k: 'maint' },
  { sel: '.dn-talkrow', title: 'Talk to Plait', text: 'Ask a question, move a session, or check in.', k: 'mind' },
  { sel: '.dn-pscard', title: 'Your week', text: 'Tap a strand to see what counted this week.', k: 'move' },
];
// First-time tips. `when` decides eligibility; `sel` is the control the tip points at.
const TIPS = [
  { id: 'memo', when: () => document.getElementById('dn-memo'), sel: '#dn-memo .mx-btn.next', text: 'Tap to advance. You can replay your Memo anytime.', k: 'mind' },
  { id: 'checkin', when: () => document.querySelector('#sheet.on .dq-ci #dq-code'), sel: '#sheet .dq-ci .dn-codefield', text: 'Scan Elena’s QR or enter the code she gives you.', k: 'move', sheet: true },
  { id: 'proposal', when: () => S.screen === 'dchat' && S.dd.hero === 'pending' && !S.dd.pick, sel: '.dn-options .dn-slotlist', text: 'Pick a time to review it before you confirm.', k: 'move' },
  { id: 'sessionchat', when: () => S.screen === 'dchat' && S.dd.guideCtx, sel: () => [...document.querySelectorAll('.dn-thread .dn-ctx')].pop(), text: 'Plait already knows which session you opened.', k: 'mind' },
  { id: 'book', when: () => S.screen === 'book', sel: '.booking-strands', text: 'Choose a strand to see what you can book.', k: 'move' },
  { id: 'plan', when: () => S.screen === 'plan', sel: '.dn-planhead', text: 'See how your sessions and routines fit together this week.', k: 'maint' },
  { id: 'log', when: () => S.screen === 'train' && document.querySelector('.dn-latest .chips'), sel: '.dn-latest .chips', text: 'Tell Plait how the session felt.', k: 'move' },
  { id: 'care', when: () => document.querySelector('#sheet.on .rec-see, #view .rec-see'), sel: '.rec-see', text: 'Tap View source to find this result on the original report.', k: 'mend', sheet: true },
  { id: 'journey', when: () => S.screen === 'djourney', sel: '.pj-up', text: 'Find your next step and the milestones you’ve reached.', k: 'maint' },
];

const q = sel => (typeof sel === 'function' ? sel() : document.querySelector(sel));
const g = () => { const d = S.dd; if (!d) return null; d.guide ??= { tour: 'pending', step: 0, seen: {} }; return d.guide; };
let cur = null, timer = 0, ringEl = null;

function paused() {
  const d = S.dd, a = document.activeElement;
  if (!d || FILM || d.role === 'weaver' || d.phase === 'onb' || d.phase === 'lonb') return true;
  if (d.call || d.pending || d.busy || d.moving || d.rec) return true;
  // Keyboard up: a field is focused and she's typing, or the visual viewport has shrunk.
  const kb = window.visualViewport && window.visualViewport.height < window.innerHeight * 0.8;
  if (a && (a.matches('input,textarea,select') || a.isContentEditable) && a.id !== 'dq-code' && (kb || a.value)) return true;
  return false;
}
// What should show right now, if anything.
function pick() {
  const st = g(); if (!st || paused()) return null;
  const sheetOpen = document.getElementById('sheet')?.classList.contains('on');
  if (st.tour === 'pending' && S.screen === 'home' && !sheetOpen && document.querySelector('.dn-daysec')) return { kind: 'welcome', sel: '.dn-daysec', k: 'maint' };
  if (st.tour === 'active') return S.screen === 'home' && !sheetOpen ? { kind: 'tour', ...TOUR[st.step] } : null;
  if (st.tour === 'skipped' || st.tour === 'pending') return null;
  for (const t of TIPS) {
    if (st.seen[t.id] || !t.when()) continue;
    if (sheetOpen && !t.sheet && t.id !== 'memo') continue;
    if (q(t.sel)) return { kind: 'tip', ...t };
  }
  return null;
}
export function guideCheck() { clearTimeout(timer); timer = setTimeout(sync, 220); }
function sync() {
  const next = pick();
  if (!next) { hide(); return; }
  const key = next.kind === 'tour' ? `tour-${g().step}` : next.id || next.kind;
  const target = q(next.sel);
  if (!target) { hide(); return; }
  if (cur?.key === key && cur.target === target) { place(); return; }
  show(next, key, target);
}
function host() { return document.getElementById('scr'); }
function box() {
  let el = document.getElementById('gd-box');
  if (!el) { el = document.createElement('div'); el.id = 'gd-box'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-live', 'polite'); host().append(el); }
  return el;
}
function show(t, key, target) {
  const st = g(), el = box(), first = !cur;
  cur = { ...t, key, target };
  const n = t.kind === 'tour' ? st.step : 0;
  el.style.setProperty('--c', PIL[t.k]?.c || 'var(--move)');
  el.setAttribute('aria-label', t.kind === 'welcome' ? 'Welcome' : t.title || 'Tip');
  el.innerHTML = `<i class="gd-arrow" aria-hidden="true"></i>${
    t.kind === 'welcome' ? `<b class="gd-title">Welcome, ${esc(S.user.first || 'Diane')}.</b><p>Here’s what’s on today and what you’ve got coming up.</p>
      <div class="gd-acts"><button class="gd-btn" onclick="guideSkip()">Skip tour</button><button class="gd-btn primary" onclick="guideStart()">Take a quick tour</button></div>`
    : t.kind === 'tour' ? `<span class="gd-step">${n + 1} of ${TOUR.length}</span><b class="gd-title">${t.title}</b><p>${t.text}</p>
      <div class="gd-acts">${n ? '<button class="gd-btn" onclick="guideStep(-1)">Back</button>' : '<button class="gd-btn" onclick="guideSkip()">Skip</button>'}<button class="gd-btn primary" onclick="guideStep(1)">${n === TOUR.length - 1 ? 'Done' : 'Next'}</button></div>`
    : `<p>${t.text}</p><div class="gd-acts"><button class="gd-btn primary" onclick="guideGotIt()">Got it</button></div>`}`;
  ringOn(target);
  if (t.kind !== 'tip' || !inView(target)) target.scrollIntoView({ block: 'center', behavior: reduced() || first ? 'auto' : 'smooth' });
  el.classList.remove('gd-in'); el.hidden = false;
  place(first);
  requestAnimationFrame(() => el.classList.add('gd-in'));
}
function inView(t) { const r = t.getBoundingClientRect(), h = host().getBoundingClientRect(); return r.top >= h.top + 40 && r.bottom <= h.bottom - 90; }
function ringOn(t) { ringEl?.classList.remove('gd-ring'); ringEl = t; t.classList.add('gd-ring'); }
// Below the control when there's room, otherwise above; clamped to the phone frame.
function place(instant) {
  const el = document.getElementById('gd-box'); if (!el || !cur?.target?.isConnected) return;
  const h = host().getBoundingClientRect(), r = cur.target.getBoundingClientRect(), bw = el.offsetWidth, bh = el.offsetHeight, gap = 12, nav = 84;
  const below = r.bottom + gap + bh <= h.bottom - nav || r.top - gap - bh < h.top + 8;
  let top = below ? r.bottom - h.top + gap : r.top - h.top - gap - bh;
  top = Math.max(8, Math.min(top, h.height - bh - 8));
  const cx = Math.max(r.left, Math.min(r.right, r.left + Math.min(r.width / 2, 60))) - h.left;
  const left = Math.max(12, Math.min(cx - 28, h.width - bw - 12));
  el.classList.toggle('above', !below);
  el.style.setProperty('--ax', `${Math.max(16, Math.min(bw - 16, cx - left))}px`);
  if (instant) el.classList.add('gd-snap'); else el.classList.remove('gd-snap');
  el.style.transform = `translate(${left}px, ${top}px)`;
  if (instant) requestAnimationFrame(() => el.classList.remove('gd-snap'));
}
function hide() {
  const el = document.getElementById('gd-box'); if (el) { el.hidden = true; el.classList.remove('gd-in'); }
  ringEl?.classList.remove('gd-ring'); ringEl = null; cur = null;
}
function persist() { save(); }
export function guideStart() { const st = g(); st.tour = 'active'; st.step = 0; persist(); sync(); document.querySelector('#gd-box .gd-btn.primary')?.focus({ preventScroll: true }); }
export function guideSkip() { const st = g(); st.tour = 'skipped'; persist(); hide(); }
let stepAt = 0;
export function guideStep(dir) {
  const st = g(); if (st.tour !== 'active') return;
  const now = performance.now(); if (now - stepAt < 260) return; stepAt = now; // a double tap moves one step
  const n = st.step + dir;
  if (n < 0) return;
  if (n >= TOUR.length) { endTour(); return; }
  st.step = n; persist(); sync();
  document.querySelector('#gd-box .gd-btn.primary')?.focus({ preventScroll: true });
}
// The tour ends with her next session in view.
function endTour() { const st = g(); st.tour = 'done'; persist(); hide(); setTimeout(() => document.querySelector('.dn-nextrow')?.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' }), 40); }
export function guideGotIt() { if (cur?.id) { g().seen[cur.id] = true; persist(); } hide(); guideCheck(); }
export function guideReplay() { const d = S.dd; if (!d) return; d.guide = { tour: 'pending', step: 0, seen: {} }; d.guideCtx = false; persist(); window.dnGo?.('home') ?? window.go('home'); view().scrollTop = 0; guideCheck(); }

// Tapping the highlighted control: dismiss and let it act. In the tour, that ends the tour.
document.addEventListener('click', e => {
  if (!cur || !cur.target?.contains(e.target)) return;
  if (cur.kind === 'welcome') return; // the agenda itself; let the welcome stay until she chooses
  if (cur.kind === 'tour') { const st = g(); st.tour = 'done'; persist(); hide(); return; }
  g().seen[cur.id] = true; persist(); hide();
}, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && cur && !document.getElementById('dn-memo')) { cur.kind === 'tip' ? guideGotIt() : cur.kind === 'welcome' ? guideSkip() : endTour(); } });
// Re-check after anything renders; keep the box on its control while she scrolls.
new MutationObserver(guideCheck).observe(document.body, { childList: true, subtree: true });
document.addEventListener('scroll', () => { if (cur) place(); }, true);
window.addEventListener('resize', () => { if (cur) place(); });
document.addEventListener('focusin', guideCheck); document.addEventListener('focusout', guideCheck);
document.addEventListener('input', e => { if (e.target?.id === 'dn-input') guideCheck(); });

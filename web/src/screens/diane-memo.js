/* ---------- Plait Memo: four full-screen scenes ----------
 * Each scene has its own color and one motion idea:
 *   1 · Hi, Diane         ink-plum. Her words rise in one at a time, a beat, then the
 *                         confidence she started with.
 *   2 · You kept…         lavender. Pilates and the Saturday walk are laid down as calendar
 *                         entries with the strength strand woven between them; then the
 *                         attended minutes take over the screen: a slow count that speeds up
 *                         and lands on the verified total with one pulse, then the sessions.
 *   3 · Thursday…         ink. Thu · 2 PM slides out, the gap holds, Fri slides in; the mark
 *                         folds together into You're Plaited in only if attendance exists.
 *   4 · You knew…         blush. Where her confidence started, the latest comparable
 *                         check-in, then Elena's actual reply (or the request's real state).
 * Diane moves on: a tap during a reveal finishes it, the next tap advances. Back, Next and
 * Close always respond. Reduced motion shows every scene finished. Sound is off by default.
 * Every number and message comes from dnMemoData(), the same records Home and Plan read.
 */
import './diane-memo.css';
import { I } from '../lib/icons.js';
import { esc } from '../lib/core.js';
import { S } from '../lib/state.js';

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const DUR = [3000, 5600, 4300, 2900]; // how long each scene's reveal plays
const TITLES = ['Hi, Diane', 'You kept the things you love', 'Thursday didn’t work. Friday did', 'You knew what to ask for'];
let step = 0, started = 0, final = false, timers = [], back = null, sound = false, raf = 0;
const later = (fn, ms) => timers.push(setTimeout(fn, ms));
const clear = () => { timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(raf); };
const dayTime = iso => { const t = new Date(iso); return `${t.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} · ${t.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`; };

function scene(i, m) {
  if (i === 0) {
    const words = m.quote.split(' ');
    return `<div class="ms ms-1"><p class="ms-hi">Hi, ${esc(S.user?.first || 'Diane')}.</p>
      <p class="ms-quote" aria-label="${esc(m.quote)}">“${words.map((w, k) => `<span style="--k:${k}">${esc(w)}</span>`).join(' ')}”</p>
      <p class="ms-cite">${esc(m.cite)}</p>
      <div class="ms-rate"><span class="ms-ratenum num">${m.first}<small>/10</small></span><span class="ms-ratelbl">Confidence starting strength<br><span>Week ${m.firstWeek} check-in · your rating</span></span></div></div>`;
  }
  if (i === 1) {
    const mins = m.attended * 30;
    return `<div class="ms ms-2"><p class="ms-head">You kept the things you love.</p>
      <div class="ms-body"><div class="ms-cal" aria-label="Your calendar">
        ${m.routine.map((r, k) => `<div class="ms-entry" style="--k:${k}"><span class="ms-ebar"></span><b>${esc(r.name)}</b><span>${esc(r.when)}</span></div>${k === 0 ? `<svg class="ms-weave" viewBox="0 0 300 54" preserveAspectRatio="none" aria-hidden="true"><path d="M-10 6 C 60 6, 80 48, 150 48 S 240 6, 310 6" pathLength="1"/></svg><div class="ms-entry ms-str" style="--k:1.5"><span class="ms-ebar"></span><b>Strength with Elena</b><span>Twice a week · 30 min</span></div><svg class="ms-weave b" viewBox="0 0 300 54" preserveAspectRatio="none" aria-hidden="true"><path d="M-10 48 C 60 48, 80 6, 150 6 S 240 48, 310 48" pathLength="1"/></svg>` : ''}`).join('')}
        <p class="ms-src">From your calendar and Plan</p></div>
      <div class="ms-take"><p class="ms-min num" data-to="${mins}">${final ? mins : 0}</p><p class="ms-minlbl">minutes of coached strength</p>
        <p class="ms-sess"><b class="num">${m.attended}</b> sessions with Elena attended${m.w8 ? ' in eight weeks' : ' so far'}<span>Verified by club check-ins and Elena’s confirmations</span></p></div></div></div>`;
  }
  if (i === 2) {
    const made = m.moved && m.att;
    const state = !m.moved ? 'Thursday is still on your plan.' : m.att ? m.source : m.missed ? 'Marked as missed. Elena can help find another time.' : 'Booked. Check in at the club to confirm.';
    return `<div class="ms ms-3"><p class="ms-head">Thursday didn’t work.<br>Friday did.</p>
      <div class="ms-slot"><span class="ms-day from">Thu · 2 PM</span>${m.moved ? `<span class="ms-day to">Fri · ${esc(m.fri)}</span>` : ''}</div>
      ${made ? `<div class="ms-plaited"><span class="ms-mark" role="img" aria-label="Plait">${window.foldMarkColor?.() || ''}</span><p>You’re Plaited in.</p></div>` : ''}
      <p class="ms-state">${esc(state)}</p></div>`;
  }
  const r = m.req, rep = m.reply;
  const reqLine = !r ? 'You haven’t asked Elena for anything yet.' : r.status === 'sending' ? 'Sending your request to Elena…' : 'Request sent. Elena hasn’t replied yet.';
  return `<div class="ms ms-4"><p class="ms-head">You knew what to ask for.</p>
    <div class="ms-conf"><div class="ms-c a"><span class="num">${m.first}</span><small>Week ${m.firstWeek}</small></div><span class="ms-cline"></span><div class="ms-c b"><span class="num">${m.last}</span><small>Week ${m.lastWeek}</small></div></div>
    <p class="ms-src">Your confidence rating out of 10 · weekly check-ins</p>
    <div class="ms-msg">${rep ? `<div class="ms-bub"><span class="ms-av">EL</span><div><b>Elena</b><p>${esc(rep.text)}</p><span>${dayTime(rep.at)}</span></div></div>` : `<div class="ms-bub mine"><div><b>You</b><p>${r ? 'Could we start with the equipment setup?' : 'Ask Elena to start with the equipment setup.'}</p><span>${esc(reqLine)}</span></div></div>`}
      ${m.nextId || r?.session ? `<button class="ms-cta" onclick="dnMemoClose();dnBooking('${r?.session || m.nextId}')">View session ${I('chev', 14)}</button>` : ''}</div></div>`;
}

function render() {
  const el = document.getElementById('dn-memo'); if (!el) return;
  clear();
  const m = window.dnMemoData(), last = step === 3;
  final = final || reduced();
  el.className = `mx s${step + 1}${final ? ' final' : ''}`;
  el.innerHTML = `<div class="mx-top"><div class="mx-bars" aria-hidden="true">${[0, 1, 2, 3].map(i => `<i class="${i < step ? 'done' : i === step ? 'now' : ''}" style="--d:${DUR[i]}ms"></i>`).join('')}</div>
     <div class="mx-ctl"><button class="mx-sound" onclick="dnMemoSound()" aria-pressed="${sound}" aria-label="Sound ${sound ? 'on' : 'off'}">${sound ? 'Sound on' : 'Sound off'}</button><button class="mx-close" onclick="dnMemoClose()" aria-label="Close memo">${I('x', 20)}</button></div></div>
   <div class="mx-stage" role="group" aria-roledescription="slide" aria-label="${step + 1} of 4: ${TITLES[step]}" onclick="dnMemoStep(1)">${scene(step, m)}</div>
   <div class="mx-nav"><button class="mx-btn" onclick="dnMemoStep(-1)" ${step ? '' : 'disabled'}>${I('back', 16)} Back</button><span class="mx-count">${step + 1} / 4</span><button class="mx-btn next" onclick="dnMemoStep(1)">${last ? 'Done' : 'Next'} ${last ? '' : `<span class="mx-chev">${I('back', 16)}</span>`}</button></div>`;
  started = performance.now();
  if (!final) play(m);
}
// Timed beats that CSS can't own: the minute count and the sounds.
function play(m) {
  if (step === 1) {
    const el = document.querySelector('#dn-memo .ms-min'), to = +el.dataset.to;
    later(() => count(el, to), 2300);
  }
  if (step === 2 && m.moved && m.att) later(() => blip(660), 2900);
  later(() => { final = true; document.getElementById('dn-memo')?.classList.add('final'); }, DUR[step]);
}
// Slow for the first few numbers, then faster, then the exact total with one pulse.
function count(el, to) {
  if (!el?.isConnected) return;
  const slow = Math.min(3, to), t0 = performance.now();
  const at = t => t < 900 ? Math.floor(t / 300) + 1 : slow + Math.round((to - slow) * Math.pow(Math.min(1, (t - 900) / 1500), 2.2));
  const tick = now => { if (!el.isConnected) return; const t = now - t0, v = Math.min(to, at(t)); el.textContent = v; if (v < to) raf = requestAnimationFrame(tick); else { el.classList.add('land'); blip(880); } };
  raf = requestAnimationFrame(tick);
}
let ctx = null;
function blip(f) {
  if (!sound) return;
  try { ctx ??= new AudioContext(); const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; o.type = 'sine'; g.gain.setValueAtTime(0.0001, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.25); o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.3); } catch { /* no audio */ }
}
export function dnMemoSound() { sound = !sound; const b = document.querySelector('#dn-memo .mx-sound'); if (b) { b.setAttribute('aria-pressed', sound); b.textContent = sound ? 'Sound on' : 'Sound off'; b.setAttribute('aria-label', `Sound ${sound ? 'on' : 'off'}`); } }

export function dnMemoStep(dir) {
  const el = document.getElementById('dn-memo'); if (!el) return;
  if (dir < 0) { if (step > 0) { step--; final = false; render(); } return; }
  // A tap while the scene is still revealing finishes it; the next tap moves on.
  if (!final && performance.now() - started < DUR[step]) { final = true; clear(); el.classList.add('final'); const n = el.querySelector('.ms-min'); if (n) { n.textContent = n.dataset.to; n.classList.add('land'); } return; }
  if (step === 3) { dnMemoClose(); return; }
  step++; final = false; render();
  el.querySelector('.mx-btn.next')?.focus({ preventScroll: true });
}
export function dnMemoOpen() {
  step = 0; final = false; back = document.activeElement;
  window.markColor?.(); // warm the colored mark pieces for scene 3
  let el = document.getElementById('dn-memo');
  if (!el) { el = document.createElement('div'); el.id = 'dn-memo'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Plait Memo'); document.getElementById('scr').append(el); }
  render();
  el.querySelector('.mx-btn.next')?.focus({ preventScroll: true });
}
export function dnMemoClose() { clear(); document.getElementById('dn-memo')?.remove(); back?.focus?.({ preventScroll: true }); }

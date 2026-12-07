/* ---------- Diane demo: QR check-in ----------
 * Elena's coach view shows a QR for one booking. Diane scans it from Home's QR icon.
 * Camera scans and the presenter's "Simulate scan" both go through dqRead() → verify(),
 * the same checks as Elena's six-digit code: right member, right booking, unused, not
 * expired, not voided by a reschedule. Only the first confirmation celebrates; a repeat
 * scan says "Already checked in". Attendance is the one record in S.dd.att.
 */
import './diane-qr.css';
import { I, PIL, PMARK } from '../lib/icons.js';
import { S } from '../lib/state.js';
import { closeSheet, esc, openSheet } from '../lib/core.js';
import { qrSvg } from '../lib/qr.js';
import { openQR as memberQR } from './profile.js';
import { HERO, clock, codeState, friTime, heroMoved, heroTo, recordAttendance, refresh, renderControls, save } from './diane.js';

const PREFIX = 'PLAIT1|checkin|';
const MEMBER = 'member-diane';
export const payloadFor = c => `${PREFIX}${c.booking}|${c.member}|${c.value}|${c.n}`;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- verification ---------- */
// Returns { ok } or { kind, message }. Changes nothing unless the code is valid.
export function verify(raw) {
  const d = S.dd;
  if (!d) return { kind: 'invalid', message: 'Open Diane’s demo to check in.' };
  const parts = String(raw || '').split('|');
  if (!String(raw).startsWith(PREFIX) || parts.length !== 6) return { kind: 'invalid', message: 'That isn’t a Plait check-in code.' };
  const [, , booking, member, value] = parts;
  if (member === MEMBER && booking === window.TUE_ID) {
    const r = window.verifyTue(value);
    if (r.ok) { window.redeemTue('qr'); return { ok: true }; }
    return r;
  }
  if (member !== MEMBER || booking !== HERO.id) return { kind: 'wrong', message: 'This code is for a different booking. Ask Elena for the code for your session.' };
  if (d.att) return { kind: 'already' };
  const st = codeState();
  if (st === 'expired') return { kind: 'expired', message: 'This code has expired. Elena can confirm your attendance from her side.' };
  if (st === 'void') return { kind: 'void', message: 'This code no longer matches your booking. Ask Elena to show a new one.' };
  if (st !== 'active' || value !== d.code.value) return { kind: 'mismatch', message: 'This code doesn’t match your booking. Ask Elena for the code on her screen.' };
  d.code.used = true;
  if (!recordAttendance('qr', { code: d.code.n })) return { kind: 'invalid', message: 'This session can’t be checked in yet.' };
  return { ok: true };
}

/* ---------- the scanner (Home's QR icon, in Diane's demo) ---------- */
let scan = null; // { busy, last, lastAt, stream, timer }
/* ---------- one check-in sheet: code first, Scan QR second ----------
 * Opened from Home's QR icon, Book (Your next booking, My bookings), and the booking's
 * details. It names the session above the input. Both paths write the same attendance
 * record; a wrong or expired code changes nothing; a repeat says Already checked in. */
let ci = { id: null, typed: '', error: '' };
export function openQR(trigger) {
  if (!S.dd) { memberQR(trigger); return; }
  openCheckin();
}
export function openCheckin(id) {
  const d = S.dd, ok = window.dnCheckinable();
  id = id || ok[0] || null;
  if (id && id !== ci.id) ci = { id, typed: '', error: '' };
  if (!id) {
    openSheet(`<div class="dq-ci"><p class="h2">Check in</p><p class="sm muted" style="margin:4px 0 16px">No session is ready for check-in right now. Check in after your session with Elena ends.</p><button class="btn ghost" onclick="closeSheet()">Close</button></div>`);
    return;
  }
  if (id === HERO.id && d.att || id === window.TUE_ID && d.atts?.[id]) { already(); return; }
  openSheet(`<div class="dq-ci"><p class="h2">Check in</p><p class="sm" style="margin:4px 0 14px"><b>${window.dnSessionLine(id)}</b></p>
    <label class="dn-codefield"><span>Check-in code from Elena</span><input id="dq-code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="000 000" value="${esc(ci.typed)}" aria-describedby="dq-code-err" onkeydown="if(event.key==='Enter')dqConfirm()"></label>
    <p id="dq-code-err" class="dn-err" role="alert">${esc(ci.error)}</p>
    <button class="btn" onclick="dqConfirm()">Confirm attendance</button>
    <button class="btn ghost" style="margin-top:8px" onclick="dqScan()">${I('qr', 16)} Scan QR instead</button></div>`);
  setTimeout(() => document.getElementById('dq-code')?.focus(), 0);
}
export function dqConfirm() {
  const d = S.dd, id = ci.id, typed = (document.getElementById('dq-code')?.value || '').replace(/\D/g, '');
  ci.typed = typed;
  let r;
  if (typed.length !== 6) r = { message: 'Enter the six digits on Elena’s screen.' };
  else if (id === HERO.id) r = window.dnRedeemHero(typed);
  else { r = window.verifyTue(typed); if (r.ok) window.redeemTue('coach_code'); }
  if (r.kind === 'already') { already(); return; }
  if (!r.ok) { ci.error = r.message; save(); openCheckin(id); return; }
  ci = { id: null, typed: '', error: '' };
  closeSheet(); celebrate();
}
export function dqScan(trigger) {
  stopCamera();
  scan = { busy: false, last: '', lastAt: 0, stream: null, timer: null, trigger: document.activeElement };
  const camera = 'BarcodeDetector' in window && navigator.mediaDevices?.getUserMedia;
  openSheet(`<div class="dq-scan">
    <p class="h2" style="text-align:center;margin-bottom:2px">Check in</p>
    <p class="sm muted" style="text-align:center;margin:0">${window.dnCheckinable?.()[0] ? `<b>${window.dnSessionLine(window.dnCheckinable()[0])}</b><br>` : ''}Scan the code on Elena’s screen</p>
    <div class="dq-view" id="dq-view"><video id="dq-video" playsinline muted hidden></video>
      <span class="dq-corner tl"></span><span class="dq-corner tr"></span><span class="dq-corner bl"></span><span class="dq-corner br"></span>
      <span class="dq-aim">${I('qr', 28)}</span></div>
    <p class="dq-status" id="dq-status" role="status" aria-live="polite">Hold steady over the code</p>
    ${camera ? `<button class="btn ghost" id="dq-cam" onclick="dqCamera()">Use camera</button>` : ''}
    <button class="btn ghost" style="margin-top:8px" onclick="dqClose();openCheckin()">Enter code instead</button>
  </div>`);
  markPieces(); // warm the mark pieces so the success beat starts on time
}
export function dqClose() { stopCamera(); scan = null; closeSheet(); }
const scannerOpen = () => !!(scan && document.getElementById('dq-view'));

export async function dqCamera() {
  if (!scannerOpen() || scan.stream) return;
  const status = document.getElementById('dq-status');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    if (!scannerOpen()) { stream.getTracks().forEach(t => t.stop()); return; }
    scan.stream = stream;
    const video = document.getElementById('dq-video');
    video.srcObject = stream; video.hidden = false; await video.play();
    document.getElementById('dq-view').classList.add('live');
    document.getElementById('dq-cam')?.remove();
    const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
    const tick = async () => {
      if (!scannerOpen() || !scan.stream) return;
      try { const [hit] = await detector.detect(video); if (hit) dqRead(hit.rawValue); } catch { /* frame not ready */ }
      if (scan?.stream) scan.timer = setTimeout(tick, 250);
    };
    tick();
  } catch {
    if (status) status.textContent = 'Camera unavailable. The presenter can use Simulate scan.';
  }
}
function stopCamera() {
  if (!scan) return;
  clearTimeout(scan.timer);
  scan.stream?.getTracks().forEach(t => t.stop());
  scan.stream = null;
}

// One read of a QR value, from the camera or from Simulate scan. Reads are ignored while
// one is being checked, and the same rejected code is ignored for a moment so a camera
// that keeps seeing it doesn't flicker the message.
export function dqRead(raw) {
  if (!scannerOpen() || scan.busy) return;
  if (raw === scan.last && Date.now() - scan.lastAt < 2500) return;
  scan.busy = true; scan.last = raw; scan.lastAt = Date.now();
  const view = document.getElementById('dq-view'), status = document.getElementById('dq-status');
  view.classList.remove('bad'); view.classList.add('locked');
  status.textContent = 'Reading…';
  setTimeout(() => {
    if (!scannerOpen()) return;
    const r = verify(raw);
    if (r.ok) { stopCamera(); scan = null; closeSheet(); celebrate(); return; }
    if (r.kind === 'already') { stopCamera(); scan = null; already(); return; }
    view.classList.remove('locked'); view.classList.add('bad');
    status.textContent = r.message;
    scan.busy = false;
    save(); renderControls();
  }, reduced() ? 120 : 450);
}

function already() {
  const d = S.dd;
  openSheet(`<div class="dq-already" role="status">
    <span class="dq-tick">${I('check', 22)}</span>
    <p class="h2">Already checked in</p>
    <p class="sm muted" style="margin:4px 0 18px">${d.phase === 'tue2' && d.atts?.[window.TUE_ID] ? 'Strength with Elena · Tuesday 2 PM · Attendance confirmed' : `Strength with Elena · Friday ${friTime()} PM · ${d.att.source === 'qr' ? 'Confirmed by QR check-in' : 'Attendance confirmed'}`}</p>
    <button class="btn" onclick="closeSheet()">Done</button></div>`);
}

/* ---------- the success beat ---------- */
// The Plait mark is four shapes; split the original asset into them once.
let piecesP = null;
function markPieces() {
  if (piecesP) return piecesP;
  piecesP = (async () => {
    const img = new Image(); img.src = PMARK; await img.decode();
    const W = img.naturalWidth, H = img.naturalHeight, c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const src = g.getImageData(0, 0, W, H), a = src.data, lab = new Int32Array(W * H).fill(-1), comps = [];
    for (let i = 0; i < W * H; i++) {
      if (a[i * 4 + 3] < 8 || lab[i] >= 0) continue;
      const id = comps.length, stack = [i], px = [];
      lab[i] = id;
      while (stack.length) {
        const j = stack.pop(); px.push(j);
        const x = j % W, y = (j / W) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy, k = ny * W + nx;
          if (nx >= 0 && ny >= 0 && nx < W && ny < H && lab[k] < 0 && a[k * 4 + 3] >= 8) { lab[k] = id; stack.push(k); }
        }
      }
      comps.push(px);
    }
    return comps.filter(px => px.length > 200).map(px => {
      const out = g.createImageData(W, H);
      let sx = 0, sy = 0;
      px.forEach(j => { for (let b = 0; b < 4; b++) out.data[j * 4 + b] = a[j * 4 + b]; sx += j % W; sy += (j / W) | 0; });
      const pc = document.createElement('canvas'); pc.width = W; pc.height = H; pc.getContext('2d').putImageData(out, 0, 0);
      const cx = sx / px.length / W - 0.5, cy = sy / px.length / H - 0.5;
      let x0 = W, y0 = H, x1 = 0, y1 = 0;
      px.forEach(j => { const x = j % W, y = (j / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
      // Fold order: clockwise from the foot of the stem.
      const turn = ((Math.atan2(cy, cx) - 2) + Math.PI * 4) % (Math.PI * 2);
      return { url: pc.toDataURL(), turn, box: [x0 / W, y0 / H, (x1 + 1) / W, (y1 + 1) / H].map(v => +(v * 100).toFixed(1)) };
    });
  })().then(list => list.sort((a, b) => a.turn - b.turn)).catch(() => []);
  return piecesP;
}
/* The fold: the four pieces of the P fold into place one after another, each hinged on
 * the edge it shares with the last piece, like paper folding shut. ~0.75s, once per
 * check-in. Reduced motion shows the finished mark with a fade. */
const FOLD = [ // per piece, clockwise from the foot of the stem: [hinge edge, delay ms]
  ['bottom', 0], ['left', 120], ['top', 240], ['right', 360],
];
function hinge(edge, [x0, y0, x1, y1]) {
  if (edge === 'bottom') return [`${(x0 + x1) / 2}% ${y1}%`, 'rotateX(-100deg)'];
  if (edge === 'top') return [`${(x0 + x1) / 2}% ${y0}%`, 'rotateX(100deg)'];
  if (edge === 'left') return [`${x0}% ${(y0 + y1) / 2}%`, 'rotateY(100deg)'];
  return [`${x1}% ${(y0 + y1) / 2}%`, 'rotateY(-100deg)'];
}
function foldMark(pieces) {
  if (!pieces.length) return `<img src="${PMARK}" alt="">`;
  return pieces.map((p, k) => {
    const [edge, delay] = FOLD[k] || ['bottom', 0], [o, r] = hinge(edge, p.box);
    return `<img src="${p.url}" alt="" style="--o:${o};--r0:${r};--delay:${delay}ms">`;
  }).join('');
}
async function celebrate() {
  const pieces = await markPieces();
  const motion = !reduced();
  document.querySelector('.dq-success')?.remove();
  const el = document.createElement('div');
  el.className = motion ? 'dq-success fold' : 'dq-success';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'dq-title');
  el.innerHTML = `<div class="dq-stage">
      <span class="dq-disc" aria-hidden="true"></span>
      <span class="dq-mark" role="img" aria-label="Plait">${foldMark(pieces)}</span>
    </div>
    <div class="dq-copy"><h2 id="dq-title" class="h2">You’re Plaited in.</h2>
      <p class="sm muted">Strength with Elena · Attendance confirmed</p>
      <button class="btn" onclick="dqDone()">Done</button></div>`;
  document.getElementById('scr').append(el);
  save(); renderControls();
  el.querySelector('.btn').focus({ preventScroll: true });
}
// The six-digit code fallback lands on the same moment.
export function dqCelebrate() { return celebrate(); }
export function dqDone() {
  const el = document.querySelector('.dq-success');
  if (!el) return;
  el.classList.add('out');
  setTimeout(() => el.remove(), reduced() ? 0 : 160);
  refresh(); // Book, Plan, Progress and Home now read the Attended record
  document.querySelector('#view .topbar button[aria-label="Check in"]')?.focus({ preventScroll: true });
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.querySelector('.dq-success')) dqDone(); });

/* ---------- Elena's coach view: the QR, and the presenter's fallback ---------- */
export function dnQrCoach() {
  const d = S.dd;
  if (!d || !heroMoved() || clock() < heroTo()) return '';
  if (d.att) return '';
  const c = d.code;
  if (!c) return '';
  const st = codeState();
  return `<div class="dq-coach${st === 'active' ? '' : ' off'}">
    ${qrSvg(payloadFor(c), { label: `Check-in QR for Diane, Strength with Elena, Friday ${friTime()} PM`, size: 150 })}
    <p class="dn-cv-state">${st === 'active' ? 'Diane scans this with Plait · works once' : 'This QR no longer works'}</p>
    <button class="dn-cv-mark" onclick="dqSimulate()" title="Use when the camera can’t read the code">Simulate scan</button>
    ${import.meta.env.DEV ? `<div class="dq-tests" role="group" aria-label="Test scans (dev only)"><button onclick="dqSimulate('wrong')">Wrong booking</button><button onclick="dqSimulate('old')">Old code</button></div>` : ''}
  </div>`;
}
// Opens Diane's scanner if needed, then reads Elena's current code (or a test code)
// through the same verification and success states as the camera.
export function dqSimulate(kind) {
  const d = S.dd;
  if (!d) return;
  const c = d.code;
  let raw = c ? payloadFor(c) : 'not-a-plait-code';
  if (d.phase === 'tue2' && d.tcode) { raw = window.tuePayload(d.tcode); if (d.role === 'weaver') window.dnRole('member'); }
  if (kind === 'wrong') raw = `${PREFIX}strength-w5-1|${MEMBER}|${c?.value || '000000'}|${c?.n || 0}`;
  if (kind === 'old') raw = `${PREFIX}${HERO.id}|${MEMBER}|${String((+(c?.value || 0) + 1) % 1e6).padStart(6, '0')}|${(c?.n || 0) + 1}`;
  document.getElementById('demo-menu')?.open && document.getElementById('demo-menu').close();
  if (!scannerOpen()) { dqScan(); setTimeout(() => dqRead(raw), reduced() ? 150 : 700); }
  else dqRead(raw);
}

/* The mark in its signature colors: each of the four pieces takes one strand's color,
 * clockwise from the foot of the stem (Move, Mend, Mind, Maintain). Built once from the
 * same pieces the fold uses; until it's ready the plain mark stands in. */
let colorP = null, colorURL = null, colorPieces = null, piecesReady = null;
markPieces().then(p => { piecesReady = p.length ? p : null; }); // black pieces for the Memo fold
export function markColor() {
  if (colorP) return colorP;
  colorP = markPieces().then(async pieces => {
    if (pieces.length < 4) return PMARK;
    const imgs = await Promise.all(pieces.map(p => { const i = new Image(); i.src = p.url; return i.decode().then(() => i); }));
    const W = imgs[0].naturalWidth, H = imgs[0].naturalHeight, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'), t = document.createElement('canvas'); t.width = W; t.height = H; const tg = t.getContext('2d');
    const cols = ['move', 'mend', 'mind', 'maint'].map(k => getComputedStyle(document.documentElement).getPropertyValue(`--${k}`).trim() || PIL[k].c);
    colorPieces = imgs.map((im, k) => { tg.clearRect(0, 0, W, H); tg.globalCompositeOperation = 'source-over'; tg.drawImage(im, 0, 0); tg.globalCompositeOperation = 'source-in'; tg.fillStyle = cols[k % 4]; tg.fillRect(0, 0, W, H); g.drawImage(t, 0, 0); return { url: t.toDataURL(), box: pieces[k].box }; });
    return (colorURL = c.toDataURL());
  }).catch(() => PMARK);
  return colorP;
}
// The mark stays black (brand ink); the strand colors belong to content, not the logo.
export const plaitMarkColor = (size = 30) => `<span class="pl-mark pl-color" style="width:${size}px;height:${size}px" aria-hidden="true"><img src="${PMARK}" alt=""></span>`;
// The colored pieces, each folding shut on its hinge in turn (the Memo's Plaited-in beat).
export function foldMarkColor() {
  if (!piecesReady) return `<img src="${PMARK}" alt="">`;
  return piecesReady.map((p, k) => { const [edge, delay] = FOLD[k] || ['bottom', 0], [o, r] = hinge(edge, p.box); return `<img src="${p.url}" alt="" style="--o:${o};--r0:${r};--delay:${delay}ms">`; }).join('');
}

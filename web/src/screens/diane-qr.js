/* ---------- Diane demo: QR check-in ----------
 * Elena's coach view shows a QR for one booking. Diane scans it from Home's QR icon.
 * Camera scans and the presenter's "Simulate scan" both go through dqRead() → verify(),
 * the same checks as Elena's six-digit code: right member, right booking, unused, not
 * expired, not voided by a reschedule. Only the first confirmation celebrates; a repeat
 * scan says "Already checked in". Attendance is the one record in S.dd.att.
 */
import './diane-qr.css';
import { I, PMARK } from '../lib/icons.js';
import { S } from '../lib/state.js';
import { closeSheet, esc, openSheet } from '../lib/core.js';
import { qrMatrix, qrSvg } from '../lib/qr.js';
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
export function openQR(trigger) {
  if (!S.dd) { memberQR(trigger); return; }
  stopCamera();
  scan = { busy: false, last: '', lastAt: 0, stream: null, timer: null, trigger: document.activeElement };
  const camera = 'BarcodeDetector' in window && navigator.mediaDevices?.getUserMedia;
  openSheet(`<div class="dq-scan">
    <p class="h2" style="text-align:center;margin-bottom:2px">Check in</p>
    <p class="sm muted" style="text-align:center;margin:0">Scan the code on Elena’s screen</p>
    <div class="dq-view" id="dq-view"><video id="dq-video" playsinline muted hidden></video>
      <span class="dq-corner tl"></span><span class="dq-corner tr"></span><span class="dq-corner bl"></span><span class="dq-corner br"></span>
      <span class="dq-aim">${I('qr', 28)}</span></div>
    <p class="dq-status" id="dq-status" role="status" aria-live="polite">Hold steady over the code</p>
    ${camera ? `<button class="btn ghost" id="dq-cam" onclick="dqCamera()">Use camera</button>` : ''}
    <button class="btn ghost" style="margin-top:8px" onclick="dqClose()">Cancel</button>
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
    if (r.ok) { stopCamera(); scan = null; closeSheet(); celebrate(raw); return; }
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
    <p class="sm muted" style="margin:4px 0 18px">Strength with Elena · Friday ${friTime()} PM · ${d.att.source === 'qr' ? 'Confirmed by QR check-in' : 'Attendance confirmed'}</p>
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
      const cx = sx / px.length / W - 0.5, cy = sy / px.length / H - 0.5, len = Math.hypot(cx, cy) || 1;
      // Targets for the voxels: a 7px grid over this piece, in mark-image pixels.
      const pts = px.filter(j => (j % W) % 7 === 3 && ((j / W) | 0) % 7 === 3).map(j => [j % W, (j / W) | 0]);
      return { url: pc.toDataURL(), dx: (cx / len) * 34, dy: (cy / len) * 34, rot: cx > 0 ? 6 : -6, pts, W, H };
    });
  })().catch(() => []);
  return piecesP;
}
async function celebrate(raw) {
  const pieces = await markPieces();
  const voxel = !reduced() && pieces.length && raw;
  document.querySelector('.dq-success')?.remove();
  const el = document.createElement('div');
  el.className = voxel ? 'dq-success v3d' : 'dq-success';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'dq-title');
  el.innerHTML = `<div class="dq-stage">
      <span class="dq-disc" aria-hidden="true"></span>${voxel ? '<canvas class="dq-voxels" aria-hidden="true"></canvas>' : ''}
      <span class="dq-mark" role="img" aria-label="Plait">${pieces.length
        ? pieces.map((p, i) => `<img src="${p.url}" alt="" style="--dx:${p.dx.toFixed(1)}px;--dy:${p.dy.toFixed(1)}px;--rot:${p.rot}deg;--delay:${i * 70}ms">`).join('')
        : `<img src="${PMARK}" alt="">`}</span>
    </div>
    <div class="dq-copy"><h2 id="dq-title" class="h2">You’re Plaited in.</h2>
      <p class="sm muted">Strength with Elena · Attendance confirmed</p>
      <button class="btn" onclick="dqDone()">Done</button></div>`;
  document.getElementById('scr').append(el);
  save(); renderControls();
  if (voxel) voxelBeat(el, qrMatrix(raw), pieces);
  el.querySelector('.btn').focus({ preventScroll: true });
}
export function dqDone() {
  const el = document.querySelector('.dq-success');
  if (!el) return;
  el.classList.add('out');
  setTimeout(() => el.remove(), reduced() ? 0 : 160);
  refresh(); // Book, Plan, Progress and Home now read the Attended record
  document.querySelector('#view .topbar button[aria-label="Check in"]')?.focus({ preventScroll: true });
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.querySelector('.dq-success')) dqDone(); });

/* ---------- the 3D beat: the scanned QR becomes voxels that build the mark ----------
 * 0–450ms   the flat code tilts into an isometric plate and each dark module extrudes
 * 450–1050  the voxels lift off and fly into the four pieces of the Plait mark
 * 1050–1450 the view flattens back to front-on and the crisp mark takes over
 * Canvas 2D, one frame loop for ~1.4s. Reduced motion never gets here.
 */
function bezier(x1, y1, x2, y2) {
  const at = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return x => {
    if (x <= 0) return 0; if (x >= 1) return 1;
    let lo = 0, hi = 1, t = x;
    for (let i = 0; i < 20; i++) { t = (lo + hi) / 2; if (at(x1, x2, t) < x) lo = t; else hi = t; }
    return at(y1, y2, t);
  };
}
const EASE_OUT = bezier(0.23, 1, 0.32, 1), EASE_IN_OUT = bezier(0.77, 0, 0.175, 1);
const clamp01 = v => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;

function voxelBeat(root, matrix, pieces) {
  const canvas = root.querySelector('.dq-voxels');
  const size = 280, dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = canvas.height = size * dpr;
  const g = canvas.getContext('2d');
  g.scale(dpr, dpr);
  const N = matrix.length, S = 164 / N;                 // module size on the plate
  const MW = 88, MH = 119;                               // the crisp mark's size on screen
  const targets = pieces.flatMap((p, k) => p.pts.map(([u, v]) => ({ x: (u / p.W - 0.5) * MW, y: (v / p.H - 0.5) * MH, k })));
  const ts = 7 * MW / pieces[0].W;                       // target cell size
  const cells = [];
  matrix.forEach((row, r) => row.forEach((on, c) => { if (on) cells.push({ x: (c - (N - 1) / 2) * S, y: (r - (N - 1) / 2) * S }); }));
  // Pair voxels and targets left to right, so the flight reads as a sweep, not a scramble.
  cells.sort((a, b) => a.x - b.x || a.y - b.y);
  targets.sort((a, b) => a.x - b.x || a.y - b.y);
  const vox = cells.map((c, i) => {
    const t = targets[Math.floor(i * targets.length / cells.length)];
    return { ...c, tx: t.x, ty: t.y, k: t.k, d: Math.hypot(c.x, c.y), j: (i * 37) % 80 };
  });
  const TOP = '#1f2025', LIGHT = '#6a6176', DARK = '#433c4b', PLATE = '#ffffff', PLATE_SIDE = '#e4d8f3';

  function project(x, y, z, tilt) {
    const rz = tilt * Math.PI / 4, p = tilt * Math.PI * 55 / 180;
    const X = x * Math.cos(rz) - y * Math.sin(rz), Y = x * Math.sin(rz) + y * Math.cos(rz);
    return [size / 2 + X, size / 2 + Y * Math.cos(p) - z * Math.sin(p), Y + z];
  }
  function poly(pts, fill) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = fill; g.fill(); }
  function box(x, y, z, half, h, tilt, top, light, dark) {
    const c = [[-half, -half], [half, -half], [half, half], [-half, half]];
    const lo = c.map(([a, b]) => project(x + a, y + b, z, tilt)), hi = c.map(([a, b]) => project(x + a, y + b, z + h, tilt));
    if (h > 0.2 && tilt > 0.02) {
      for (let i = 0; i < 4; i++) {
        const a = i, b = (i + 1) % 4;
        // A side faces the viewer when its edge runs left to right on screen.
        if (lo[b][0] - lo[a][0] > 0.01) poly([lo[a], lo[b], hi[b], hi[a]], (i % 2) ? dark : light);
      }
    }
    poly(hi, top);
  }

  const start = performance.now();
  let settled = false;
  function frame(now) {
    if (!root.isConnected) return;
    const t = now - start;
    const tilt = t < 450 ? EASE_OUT(t / 450) : t < 1050 ? 1 : 1 - EASE_IN_OUT(clamp01((t - 1050) / 300));
    g.clearRect(0, 0, size, size);
    g.globalAlpha = t < 1330 ? 1 : 1 - clamp01((t - 1330) / 120);
    // The plate the code sits on, fading out as the voxels leave it.
    const plateA = 1 - clamp01((t - 450) / 300);
    if (plateA > 0) {
      g.save(); g.globalAlpha *= plateA;
      box(0, 0, -6, (N / 2 + 1.5) * S, 6, tilt, PLATE, PLATE_SIDE, '#cfbfe6');
      g.restore();
    }
    const list = vox.map(v => {
      const rise = EASE_OUT(clamp01((t - Math.min(150, v.d * 2)) / 300));
      const fly = EASE_IN_OUT(clamp01((t - 450 - v.k * 60 - v.j) / 520));
      const flat = clamp01((t - 1050) / 300);
      const half = lerp(S, ts, fly) * 0.46;
      const h = lerp(S * 1.5, ts * 1.1, fly) * rise * (1 - EASE_IN_OUT(flat));
      return { x: lerp(v.x, v.tx, fly), y: lerp(v.y, v.ty, fly), z: Math.sin(Math.PI * fly) * 36, half, h };
    });
    list.sort((a, b) => project(a.x, a.y, a.z, tilt)[2] - project(b.x, b.y, b.z, tilt)[2]);
    list.forEach(v => box(v.x, v.y, v.z, v.half, v.h, tilt, TOP, LIGHT, DARK));
    if (!settled && t >= 1300) { settled = true; root.classList.add('settle'); }
    if (t < 1450) requestAnimationFrame(frame);
    else canvas.remove();
  }
  requestAnimationFrame(frame);
}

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
  if (kind === 'wrong') raw = `${PREFIX}strength-w5-1|${MEMBER}|${c?.value || '000000'}|${c?.n || 0}`;
  if (kind === 'old') raw = `${PREFIX}${HERO.id}|${MEMBER}|${String((+(c?.value || 0) + 1) % 1e6).padStart(6, '0')}|${(c?.n || 0) + 1}`;
  document.getElementById('demo-menu')?.open && document.getElementById('demo-menu').close();
  if (!scannerOpen()) { openQR(); setTimeout(() => dqRead(raw), reduced() ? 150 : 700); }
  else dqRead(raw);
}

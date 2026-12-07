/* ---------- A small QR encoder ----------
 * Version 3 (29×29), byte mode, error correction L, mask 0: up to 53 bytes, enough for a
 * check-in payload. No dependency. Returns a square boolean matrix (true = dark).
 */
const SIZE = 29, DATA_CW = 55, EC_CW = 15;

// GF(256) with the QR polynomial x^8 + x^4 + x^3 + x^2 + 1.
const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

function generator(n) {
  let g = [1];
  for (let i = 0; i < n; i++) {
    const next = new Array(g.length + 1).fill(0);
    g.forEach((c, j) => { next[j] ^= c; next[j + 1] ^= mul(c, EXP[i]); });
    g = next;
  }
  return g;
}
const GEN = generator(EC_CW);
function ecc(data) {
  const r = data.concat(new Array(EC_CW).fill(0));
  for (let i = 0; i < data.length; i++) {
    const f = r[i];
    if (f) GEN.forEach((g, j) => { r[i + j] ^= mul(g, f); });
  }
  return r.slice(data.length);
}

function codewords(text) {
  const bytes = [...new TextEncoder().encode(text)];
  if (bytes.length > 53) throw new Error('QR payload too long for version 3-L');
  const bits = [];
  const put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >> i) & 1); };
  put(0b0100, 4); put(bytes.length, 8); bytes.forEach(b => put(b, 8));
  put(0, Math.min(4, DATA_CW * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let pad = 0; data.length < DATA_CW; pad++) data.push(pad % 2 ? 0x11 : 0xec);
  return data.concat(ecc(data));
}

export function qrMatrix(text) {
  const m = Array.from({ length: SIZE }, () => new Array(SIZE).fill(false));
  const fixed = Array.from({ length: SIZE }, () => new Array(SIZE).fill(false));
  const set = (r, c, v) => { m[r][c] = v; fixed[r][c] = true; };

  // Finder patterns with their white separators.
  [[0, 0], [0, SIZE - 7], [SIZE - 7, 0]].forEach(([r0, c0]) => {
    for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
      const rr = r0 + r, cc = c0 + c;
      if (rr < 0 || cc < 0 || rr >= SIZE || cc >= SIZE) continue;
      const ring = Math.max(Math.abs(r - 3), Math.abs(c - 3));
      set(rr, cc, ring !== 2 && ring !== 4);
    }
  });
  // Alignment pattern (version 3 has one, centred at 22,22).
  for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) set(22 + r, 22 + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);
  // Timing patterns.
  for (let i = 8; i < SIZE - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  // Dark module.
  set(4 * 3 + 9, 8, true);
  // Format information: EC level L, mask 0.
  const FORMAT = '111011111000100';
  const f = i => FORMAT[i] === '1';
  for (let i = 0; i <= 5; i++) set(8, i, f(i));
  set(8, 7, f(6)); set(8, 8, f(7)); set(7, 8, f(8));
  for (let i = 9; i <= 14; i++) set(14 - i, 8, f(i));
  for (let i = 0; i <= 6; i++) set(SIZE - 1 - i, 8, f(i));
  for (let i = 7; i <= 14; i++) set(8, SIZE - 15 + i, f(i));

  // Data, in the zigzag order, with mask 0 ((row + col) even flips the module).
  const bits = codewords(text).flatMap(b => Array.from({ length: 8 }, (_, i) => (b >> (7 - i)) & 1));
  let k = 0, up = true;
  for (let c = SIZE - 1; c > 0; c -= 2) {
    if (c === 6) c = 5;
    for (let n = 0; n < SIZE; n++) {
      const r = up ? SIZE - 1 - n : n;
      for (const cc of [c, c - 1]) {
        if (fixed[r][cc]) continue;
        const bit = k < bits.length ? bits[k++] === 1 : false;
        m[r][cc] = bit !== ((r + cc) % 2 === 0);
      }
    }
    up = !up;
  }
  return m;
}

// An SVG string with a four-module quiet zone.
export function qrSvg(text, { label = 'QR code', size = 168 } = {}) {
  const m = qrMatrix(text), q = 4, n = SIZE + q * 2;
  let d = '';
  m.forEach((row, r) => row.forEach((on, c) => { if (on) d += `M${c + q} ${r + q}h1v1h-1z`; }));
  return `<svg class="qr-svg" xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${n} ${n}" role="img" aria-label="${label}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="#fff"/><path fill="#111" d="${d}"/></svg>`;
}

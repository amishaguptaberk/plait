/* ---------- Diane demo: Health records ----------
 * Scan or upload → Check the document → Review fields → Save → View source.
 * Check: readable and relevant (unsupported, cropped, missing page, not a health record);
 * what kind it is and who printed it; whose record it is (printed name vs profile); when it
 * was taken (collected/exam, reported, uploaded kept apart, with flags); whether it was added
 * already. Review: each field links to its printed row (View source) or page (Check page N);
 * Diane confirms, edits or omits fields; edits keep the printed value; unreadable fields stay
 * unselected. Save keeps the original with only confirmed values. Readings plot by collection
 * date; a reading with no date stays off the trend until it's added.
 * Extraction is staged for the fictional sample files, which carry their own facts; real files
 * keep the original and get manual entry. Records are private and never reach the Weaver view.
 */
import './diane-records.css';
import { I } from '../lib/icons.js';
import { S } from '../lib/state.js';
import { closeSheet, esc, openSheet, rerender, tbar, toast } from '../lib/core.js';
import { SCR } from './registry.js';
import { clock, save } from './diane.js';

/* ---------- fictional documents, with known row positions ---------- */
const LAB = 'Preston Hollow Primary Care · Lab';
const ROWS = {
  jun: [['Vitamin D, 25-OH', '21', 'ng/mL', '30–100'], ['Hemoglobin A1c', '5.5', '%', '< 5.7'], ['Ferritin', '41', 'ng/mL', '15–150'], ['TSH', '2.3', 'mIU/L', '0.4–4.0'], ['Calcium', '9.5', 'mg/dL', '8.6–10.3']],
  oct: [['Vitamin D, 25-OH', '24', 'ng/mL', '30–100'], ['Hemoglobin A1c', '5.4', '%', '< 5.7'], ['Ferritin', '38', 'ng/mL', '15–150'], ['TSH', '2.1', 'mIU/L', '0.4–4.0']],
};
// Each fictional file states the facts a real screen would read from the page.
const DOCS = {
  jun: { kind: 'Bloodwork', issuer: LAB, patient: 'Diane', collected: '2026-06-12', reported: '2026-06-13', p1: ROWS.jun, p2: [], pages: 1 },
  oct: { kind: 'Bloodwork', issuer: LAB, patient: 'Diane', collected: '2026-10-16', reported: '2026-10-18', p1: ROWS.oct, p2: [['Estradiol', '', 'pg/mL', 'varies by cycle phase']], pages: 2, label: 'Bloodwork, Oct 16' },
  crop: { kind: 'Bloodwork', issuer: LAB, patient: 'Diane', collected: '2026-10-16', reported: '2026-10-18', p1: ROWS.oct, p2: [], pages: 1, cropped: true, label: 'Cropped photo' },
  name: { kind: 'Bloodwork', issuer: LAB, patient: 'Dana Whitfield', collected: '2026-10-09', reported: '2026-10-10', p1: [['Vitamin D, 25-OH', '33', 'ng/mL', '30–100'], ['TSH', '1.8', 'mIU/L', '0.4–4.0']], p2: [], pages: 1, label: 'Another patient’s report' },
  nodate: { kind: 'Bloodwork', issuer: LAB, patient: 'Diane', collected: null, reported: '2026-09-30', p1: [['Ferritin', '44', 'ng/mL', '15–150']], p2: [], pages: 1, label: 'No collection date' },
  half: { kind: 'Bloodwork', issuer: LAB, patient: 'Diane', collected: '2026-10-16', reported: '2026-10-18', p1: ROWS.oct, p2: [['Estradiol', '', 'pg/mL', 'varies by cycle phase']], pages: 2, got: 1, label: 'Page 1 of 2 only' },
  receipt: { kind: null, issuer: 'Plait Preston Hollow · Front desk', patient: null, label: 'Not a health record' },
};
const ROW_Y = i => 250 + i * 46, BOX = i => ({ x: 30, y: ROW_Y(i) - 23, w: 620, h: 33 });
const DXA_ROWS = [['Femoral neck', 'T-score', '-1.7', 'SD', 220], ['Lumbar spine', 'T-score', '-1.3', 'SD', 266]];
const day = iso => iso ? new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—';
function labPage(doc, page, blurry) {
  if (!doc.kind) return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 880" font-family="Helvetica, Arial"><rect width="680" height="880" fill="#fff"/><text x="40" y="70" font-size="24" font-weight="700">Receipt</text><text x="40" y="100" font-size="14" fill="#555">${doc.issuer} (fictional)</text><text x="40" y="160" font-size="17">Smoothie · large</text><text x="520" y="160" font-size="17">$9.00</text><text x="40" y="200" font-size="17">Guest pass</text><text x="520" y="200" font-size="17">$25.00</text><text x="40" y="820" font-size="12" fill="#888">Sample document. Not a real record.</text></svg>`;
  const rows = (page === 1 ? doc.p1 : doc.p2).map((r, i) => `<text x="40" y="${ROW_Y(i)}" font-size="17">${r[0]}</text><text x="330" y="${ROW_Y(i)}" font-size="17" font-weight="700">${r[1] || '7?'}</text><text x="400" y="${ROW_Y(i)}" font-size="15" fill="#555">${r[2]}</text><text x="500" y="${ROW_Y(i)}" font-size="14" fill="#555">${r[3].replace('<', '&lt;')}</text>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 880" font-family="Helvetica, Arial"><defs><filter id="b"><feGaussianBlur stdDeviation="2.6"/></filter></defs><rect width="680" height="880" fill="#fff"/><rect width="680" height="10" fill="#e9e3f5"/>
    <text x="40" y="70" font-size="24" font-weight="700">Laboratory report</text><text x="40" y="100" font-size="14" fill="#555">${doc.issuer} (fictional)</text>
    <text x="40" y="140" font-size="14">Patient: ${doc.patient} (fictional) · Collected: ${doc.collected ? day(doc.collected) : '—'} · Reported: ${day(doc.reported)}</text><text x="560" y="70" font-size="12" fill="#888">Page ${page} of ${doc.pages}</text>
    <line x1="40" y1="190" x2="640" y2="190" stroke="#ccc"/><text x="40" y="215" font-size="12" fill="#888">TEST</text><text x="330" y="215" font-size="12" fill="#888">RESULT</text><text x="400" y="215" font-size="12" fill="#888">UNIT</text><text x="500" y="215" font-size="12" fill="#888">REFERENCE RANGE</text>
    <g ${blurry ? 'filter="url(#b)"' : ''}>${rows}</g>
    <text x="40" y="820" font-size="12" fill="#888">Sample document for a fictional member. Not a real patient record.</text></svg>`;
  return doc.cropped ? svg.replace('viewBox="0 0 680 880"', 'viewBox="40 0 560 330"') : svg;
}
function dxaPage() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 880" font-family="Helvetica, Arial"><rect width="680" height="880" fill="#fff"/><rect width="680" height="10" fill="#fdf6c3"/>
    <text x="40" y="70" font-size="24" font-weight="700">DXA bone-density report</text><text x="40" y="100" font-size="14" fill="#555">Preston Hollow Imaging (fictional)</text><text x="40" y="140" font-size="14">Patient: Diane (fictional) · Exam: Sep 18, 2026 · Reported: Sep 19, 2026</text>
    ${DXA_ROWS.map(r => `<text x="40" y="${r[4]}" font-size="17">${r[0]} · ${r[1]}</text><text x="400" y="${r[4]}" font-size="17" font-weight="700">${r[2]} ${r[3]}</text>`).join('')}
    <text x="40" y="330" font-size="16">Impression: Low bone mass</text><text x="40" y="820" font-size="12" fill="#888">Sample document for a fictional member. Not a real patient record.</text></svg>`;
}
const svgUrl = svg => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
function pagesOf(r) {
  if (r.sample === 'dxa') return [svgUrl(dxaPage())];
  const doc = DOCS[r.sample]; if (!doc) return null;
  const n = doc.got || doc.pages;
  return [svgUrl(labPage(doc, 1)), ...(n > 1 && doc.p2.length ? [svgUrl(labPage(doc, 2, true))] : [])];
}
function valuesOf(doc) {
  const n = doc.got || doc.pages;
  return [...doc.p1.map((r, i) => ({ name: r[0], value: r[1], unit: r[2], range: r[3], page: 1, box: doc.cropped && i > 1 ? null : BOX(i), printed: `${r[0]}  ${r[1]} ${r[2]}  ${r[3]}` })),
    ...(n > 1 ? doc.p2.map(r => ({ name: r[0], value: r[1], unit: r[2], range: r[3], page: 2, box: null, printed: `${r[0]}  (blurred)  ${r[2]}  ${r[3]}`, unreadable: !r[1] })) : [])];
}
const dxaValues = () => DXA_ROWS.map(r => ({ name: `${r[0]} ${r[1]}`, value: r[2], unit: r[3], range: '', page: 1, box: { x: 30, y: r[4] - 23, w: 450, h: 33 }, printed: `${r[0]} · ${r[1]}  ${r[2]} ${r[3]}`, keep: true, verified: 'Confirmed by you' }));
const SEED = () => [
  { id: 'rec-bw-jun', type: 'Bloodwork', sample: 'jun', issuer: LAB, collected: '2026-06-12', reported: '2026-06-13', uploaded: '2026-06-20', sourceLabel: 'Fictional sample', status: 'Reviewed by you', values: valuesOf(DOCS.jun).map(v => ({ ...v, keep: true, verified: 'Confirmed by you' })) },
  { id: 'rec-dxa', type: 'Baseline DXA', sample: 'dxa', issuer: 'Preston Hollow Imaging', collected: '2026-09-18', reported: '2026-09-19', uploaded: '2026-09-22', sourceLabel: 'Fictional sample', status: 'Reviewed by you', values: dxaValues() },
];
export const records = () => { const d = S.dd; if (!d.records || !d.records[0]?.sourceLabel) d.records = SEED(); return d.records; };
const recDate = r => r.collected || r.reported || r.uploaded;

/* ---------- originals in IndexedDB ---------- */
const DB = 'plait-diane-records';
function idb() { return new Promise((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
async function putFile(key, blob) { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction('files', 'readwrite'); t.objectStore('files').put(blob, key); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
async function getFile(key) { const db = await idb(); return new Promise(res => { const t = db.transaction('files'); const q = t.objectStore('files').get(key); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); }); }
export async function clearRecordFiles() { try { indexedDB.deleteDatabase(DB); } catch { /* ignore */ } }

/* ---------- the source viewer ---------- */
function pageView(url, values, page, focus, pick) {
  const marks = values.map((v, i) => ({ v, i })).filter(({ v }) => v.page === page && v.box);
  const f = focus != null ? values[focus] : null, z = f?.box && f.page === page ? f.box : null;
  return `<div class="rec-page${z ? ' zoom' : ''}" ${z ? `data-fx="${z.x / 680}" data-fy="${(z.y + z.h / 2) / 880}"` : ''}><div class="rec-pagein"><img src="${url}" alt="Original report, page ${page}">
    <svg class="rec-marks" viewBox="0 0 680 880" aria-hidden="${pick ? 'false' : 'true'}">${marks.map(({ v, i }) => `<rect class="${focus === i ? 'on' : ''}" x="${v.box.x}" y="${v.box.y}" width="${v.box.w}" height="${v.box.h}" rx="6" ${pick ? `role="button" tabindex="0" aria-label="Select ${esc(v.name)}" onclick="${pick}(${i})"` : ''}/>`).join('')}</svg></div></div>`;
}
function settleZoom() {
  setTimeout(() => document.querySelectorAll('#sheet .rec-page.zoom').forEach(async el => {
    const inner = el.firstElementChild, img = inner.querySelector('img');
    if (img && !img.complete) await img.decode().catch(() => {});
    el.style.scrollBehavior = 'auto';
    el.scrollLeft = Math.max(0, +el.dataset.fx * inner.offsetWidth - 10);
    el.scrollTop = Math.max(0, +el.dataset.fy * inner.offsetHeight - el.clientHeight / 2);
    el.style.scrollBehavior = '';
  }), 30);
}
function viewer(pages, values, focus, pick) {
  if (focus != null) settleZoom();
  const f = focus != null ? values[focus] : null, page = Math.min(f?.page || 1, pages.length);
  return `${pages.length > 1 ? `<p class="xs muted rec-pageno">Page ${page} of ${pages.length}</p>` : ''}${pageView(pages[page - 1], values, page, focus, pick)}`;
}

/* ---------- the list ---------- */
function list() {
  const recs = [...records()].sort((a, b) => (recDate(b) || '').localeCompare(recDate(a) || ''));
  return `${tbar('Health records', "dnRet('drecords','dcare')")}<div class="pad">
   <div class="dn-private">${I('lock', 15)} Private. Only you see these unless you choose to share.</div>
   <button class="btn" style="margin:4px 0 16px" onclick="dnRecAdd()">${I('up', 16)} Add a record</button>
   <span class="lbl dn-gaplbl">Clinician notes</span>
   <div class="card list" style="padding:2px 16px"><button class="it" style="width:100%;text-align:left" onclick="dnRecNote()"><div class="ic">${I('note', 18)}</div><div class="grow"><b style="font:700 15px var(--display)">Clinician note</b><div class="xs muted">Sep 24, 2026 · Dr. Patel · Fictional sample · linked to Baseline DXA</div></div>${I('chev', 16, 'var(--tx3)')}</button></div>
   <span class="lbl dn-gaplbl">Documents and results</span>
   <div class="card list rec-list" style="padding:2px 16px">${recs.map(r => `<button class="it" style="width:100%;text-align:left" onclick="dnRecOpen('${r.id}')"><div class="ic">${I(r.type === 'Bloodwork' ? 'heart' : 'chart', 18)}</div><div class="grow"><b style="font:700 15px var(--display)">${esc(r.type)}</b>
     <div class="xs muted">${r.collected ? `${r.type === 'Baseline DXA' ? 'Exam' : 'Collected'} ${day(r.collected)}` : 'Collection date missing'} · ${esc(r.issuer || '')}</div>
     <div class="xs rec-meta"><span class="rec-srclbl">${esc(r.sourceLabel)}</span><span class="rec-status ${r.status === 'Reviewed by you' ? 'ok' : ''}">${esc(r.status)}</span></div></div>${I('chev', 16, 'var(--tx3)')}</button>`).join('')}</div>
   <p class="xs muted" style="margin:10px 2px 28px">Your Library keeps educational picks. Health records keep your own documents.</p></div>`;
}

/* ---------- one saved record ---------- */
export async function dnRecOpen(id, name) {
  const r = records().find(x => x.id === id); if (!r) return;
  let pages = pagesOf(r), kind = 'image';
  if (!pages && r.file) { const blob = await getFile(r.file.key); if (blob) { pages = [URL.createObjectURL(blob)]; kind = blob.type === 'application/pdf' ? 'pdf' : 'image'; } }
  const kept = r.values.filter(v => v.keep && v.value), focus = name ? r.values.findIndex(v => v.name === name) : -1;
  const doc = !pages ? '<div class="rec-doc missing">The original couldn’t be loaded on this device.</div>'
    : kind === 'pdf' ? `<object class="rec-doc" data="${pages[0]}" type="application/pdf"><a href="${pages[0]}" target="_blank" rel="noopener">Open the PDF</a></object>`
    : viewer(pages, r.values, focus >= 0 ? focus : null, null);
  openSheet(`<div class="rec-sheet"><span class="lbl">${esc(r.type)}</span>
    <div class="rec-facts"><span><b>${r.type === 'Baseline DXA' ? 'Exam' : 'Collected'}</b> ${day(r.collected)}</span><span><b>Reported</b> ${day(r.reported)}</span><span><b>Uploaded</b> ${day(r.uploaded)}</span><span><b>Source</b> ${esc(r.sourceLabel)}</span></div>
    ${doc}
    <span class="lbl dn-gaplbl">What you confirmed</span>
    ${kept.length ? `<div class="card dn-list">${kept.map(v => `<div class="dn-set ${name === v.name ? 'rec-focus' : ''}"><span>${esc(v.name)}${v.range ? `<br><span class="xs muted">Printed range ${esc(v.range)}</span>` : ''}<br><span class="xs rec-verify">${esc(v.verified || 'Confirmed by you')}</span>${v.edited ? `<br><span class="xs rec-edited">Edited by you · printed “${esc(v.original || '')}”</span>` : ''}</span><b>${esc(v.value)} ${esc(v.unit)}${pages && kind === 'image' ? `<br><button class="link xs" onclick="dnRecOpen('${r.id}','${esc(v.name).replace(/'/g, '&#39;')}')">${v.box ? 'View source' : `Check page ${v.page}`}</button>` : ''}</b></div>`).join('')}</div>` : '<p class="sm muted">No values confirmed yet. The original is saved.</p>'}
    ${!r.collected ? `<p class="xs rec-flag" style="margin:10px 2px 0">No collection date, so these results stay off your trend until you add it.</p><button class="btn ghost" style="margin-top:6px" onclick="dnRecSetDate('${r.id}')">Add collection date</button>` : ''}
    ${r.status !== 'Reviewed by you' ? `<button class="btn ghost" style="margin-top:10px" onclick="dnRecManual('${r.id}')">Add values by hand</button>` : ''}
    <button class="btn ghost" style="margin-top:8px" onclick="closeSheet()">Done</button></div>`);
}
export function dnRecSource(id, name) { dnRecOpen(id, name); }
export function dnRecSetDate(id) {
  const r = records().find(x => x.id === id);
  openSheet(`<div class="di-edit"><span class="lbl">Collection date</span><p class="sm muted" style="margin:6px 0 0">Copy it from the report, as printed.</p><label class="field" style="margin-top:10px"><span>Collected</span><input type="date" id="rd" max="${clock().toISOString().slice(0, 10)}"></label><p id="rd-err" class="dn-err" role="alert"></p>
    <button class="btn" onclick="dnRecSetDateSave('${id}')">Save</button><button class="btn ghost" style="margin-top:8px" onclick="dnRecOpen('${id}')">Cancel</button></div>`);
}
export function dnRecSetDateSave(id) {
  const r = records().find(x => x.id === id), v = document.getElementById('rd')?.value;
  const flag = dateFlag(v, r.reported); if (!v || flag) { document.getElementById('rd-err').textContent = flag || 'Pick a date.'; return; }
  r.collected = v; save(); rerender(); dnRecOpen(id);
}

/* ---------- add: scan or upload ---------- */
let draft = null, stream = null, focusField = null;
const fileInput = `<input type="file" accept="application/pdf,image/jpeg,image/png,image/heic" hidden onchange="dnRecFile(this.files[0])">`;
export function dnRecAdd() {
  openSheet(`<div class="rec-sheet"><p class="h2" style="margin-bottom:4px">Add a record</p><p class="sm muted" style="margin:0 0 14px">Bloodwork, scans and reports. Your original is always kept.</p>
    <button class="it rec-choice" onclick="dnRecScan()"><div class="ic">${I('qr', 18)}</div><div class="grow"><b>Scan a document</b><div class="xs muted">Use your camera</div></div>${I('chev', 16, 'var(--tx3)')}</button>
    <label class="it rec-choice"><div class="ic">${I('up', 18)}</div><div class="grow"><b>Upload a file</b><div class="xs muted">PDF, JPG or PNG · up to 10 MB</div></div>${I('chev', 16, 'var(--tx3)')}${fileInput}</label>
    <button class="link rec-sample" onclick="dnRecSample('oct')">Use the sample file · Bloodwork, Oct 16 (fictional)</button></div>`);
}
export async function dnRecScan() {
  if (!navigator.mediaDevices?.getUserMedia) { scanDenied('This device doesn’t offer a camera here.'); return; }
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); }
  catch { scanDenied('Camera access was blocked. You can allow it in your browser settings, or upload a file instead.'); return; }
  openSheet(`<div class="rec-sheet"><p class="h2">Scan a document</p><video id="rec-cam" class="rec-doc" playsinline muted autoplay></video>
    <button class="btn" style="margin-top:10px" onclick="dnRecSnap()">Take photo</button><button class="btn ghost" style="margin-top:8px" onclick="dnRecStop();closeSheet()">Cancel</button></div>`);
  const v = document.getElementById('rec-cam'); if (v) v.srcObject = stream;
}
function scanDenied(msg) {
  openSheet(`<div class="rec-sheet"><p class="h2">Scan a document</p><p class="sm" style="margin:6px 0 14px">${msg}</p>
    <label class="btn" style="display:block;text-align:center">Upload a file instead${fileInput}</label>
    <button class="btn ghost" style="margin-top:8px" onclick="closeSheet()">Cancel</button></div>`);
}
export function dnRecStop() { stream?.getTracks().forEach(t => t.stop()); stream = null; }
export function dnRecSnap() {
  const v = document.getElementById('rec-cam'); if (!v) return;
  const c = document.createElement('canvas'); c.width = v.videoWidth || 1280; c.height = v.videoHeight || 960; c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
  c.toBlob(blob => { dnRecStop(); draft = { blob, name: 'Scan.jpg', mime: 'image/jpeg', url: URL.createObjectURL(blob), via: 'camera', sourceLabel: 'Uploaded by you' };
    openSheet(`<div class="rec-sheet"><p class="h2">Check the photo</p><img class="rec-doc" src="${draft.url}" alt="Your photo"><div class="row" style="gap:8px;margin-top:10px"><button class="btn ghost" onclick="dnRecScan()">Retake</button><button class="btn" onclick="dnRecUse()">Use photo</button></div></div>`); }, 'image/jpeg', 0.9);
}
export function dnRecFile(f) {
  if (!f) return;
  if (!['application/pdf', 'image/jpeg', 'image/png', 'image/heic'].includes(f.type)) { issueSheet([{ k: 'type', t: 'This file type isn’t supported. Choose a PDF, JPG or PNG.' }], ['choose']); return; }
  if (f.size > 10 * 1024 * 1024) { issueSheet([{ k: 'size', t: 'That file is over 10 MB.' }], ['choose']); return; }
  draft = { blob: f, name: f.name, mime: f.type, url: URL.createObjectURL(f), via: 'upload', sourceLabel: 'Uploaded by you' };
  dnRecUse();
}
// Fictional files: the October sample, plus test files for each check (presenter only).
export function dnRecSample(key) {
  const doc = DOCS[key]; if (!doc) return;
  const pages = pagesOf({ sample: key });
  draft = { sample: key, doc, name: `${doc.label || key}.svg`, mime: 'image/svg+xml', url: pages[0], pages, via: key === 'crop' ? 'camera' : 'upload', sourceLabel: 'Fictional sample' };
  dnRecUse();
}

/* ---------- Check the document ---------- */
function dateFlag(collected, reported) {
  if (!collected) return null;
  const c = new Date(collected + 'T12:00:00');
  if (c > clock()) return 'The collection date is in the future.';
  if (reported && c > new Date(reported + 'T12:00:00')) return 'The collection date is after the report date.';
  return null;
}
function screen(dr) {
  const doc = dr.doc, issues = [], facts = {};
  if (!doc) return { issues: [{ k: 'unread', t: 'Automatic reading isn’t available for this file. Your original can still be saved, and you can add values by hand.' }], facts: { patient: 'Patient details couldn’t be checked' }, manual: true };
  if (!doc.kind) return { issues: [{ k: 'nothealth', t: 'This doesn’t look like a health record. It reads like a receipt.' }], facts: {}, block: true };
  if (doc.cropped) issues.push({ k: 'crop', t: 'Part of the page looks cut off, so some results may be missing.' });
  if (doc.got && doc.got < doc.pages) issues.push({ k: 'page', t: `The report says ${doc.pages} pages, but only page ${doc.got} was added.` });
  facts.type = doc.kind; facts.issuer = doc.issuer;
  const me = (S.dd?.intake?.profile?.name || 'Diane').toLowerCase();
  facts.patient = !doc.patient ? 'Patient details couldn’t be checked' : doc.patient.toLowerCase().startsWith(me) ? `${doc.patient} · matches your profile` : null;
  if (doc.patient && !facts.patient) issues.push({ k: 'name', t: `This report is for ${doc.patient}. Your profile says ${S.dd.intake?.profile?.name || 'Diane'}.` });
  facts.collected = doc.collected; facts.reported = doc.reported;
  const df = dateFlag(doc.collected, doc.reported); if (df) issues.push({ k: 'date', t: df });
  if (!doc.collected) issues.push({ k: 'nodate', t: 'No collection date is printed. You can save it and add the date; until then these results stay off your trend.', soft: true });
  // Already added? Same kind, same collection date, same printed values.
  const sig = v => `${v.name}=${v.value}`, docVals = doc.p1.filter(x => x[1]).map(x => `${x[0]}=${x[1]}`);
  const dup = records().find(r => r.type === doc.kind && r.collected === doc.collected && docVals.some(x => r.values.some(v => v.keep && sig(v) === x)));
  if (dup) issues.push({ k: 'dup', t: `This looks like your ${doc.kind.toLowerCase()} from ${day(dup.collected)}, already saved.`, id: dup.id });
  return { issues, facts };
}
export function dnRecUse() {
  if (!draft) return;
  const img = draft.mime === 'application/pdf' ? `<object class="rec-doc" data="${draft.url}" type="application/pdf"></object>` : `<img class="rec-doc" src="${draft.url}" alt="Your original">`;
  openSheet(`<div class="rec-sheet"><span class="lbl">Your original</span>${img}<p class="sm rec-reading" role="status"><i class="dn-spin" aria-hidden="true"></i> Checking the document…</p></div>`);
  setTimeout(() => { if (draft) checkSheet(screen(draft)); }, 900);
}
function issueSheet(issues, acts) {
  const btn = { retake: '<button class="btn ghost" onclick="dnRecScan()">Retake photo</button>', page: '<button class="btn ghost" onclick="dnRecAddPage()">Add missing page</button>', choose: `<label class="btn ghost" style="display:block;text-align:center">Choose another file${fileInput}</label>` };
  openSheet(`<div class="rec-sheet"><p class="h2">Check the document</p>${issues.map(i => `<p class="sm rec-issue">${I('info', 14)} ${esc(i.t)}</p>`).join('')}
    <div class="rec-acts">${acts.map(a => btn[a]).join('')}</div><button class="btn ghost" style="margin-top:8px" onclick="dnRecDiscard()">Cancel</button></div>`);
}
function checkSheet(res) {
  const { issues, facts } = res, f = facts;
  if (res.block) { issueSheet(issues, ['choose']); return; }
  const hard = issues.filter(i => ['crop', 'page'].includes(i.k));
  if (hard.length) { issueSheet(hard, [...(draft.via === 'camera' ? ['retake'] : []), ...(hard.some(i => i.k === 'page') ? ['page'] : []), 'choose']); return; }
  const name = issues.find(i => i.k === 'name'), dup = issues.find(i => i.k === 'dup'), soft = issues.filter(i => ['nodate', 'date'].includes(i.k));
  const row = (k, v, warn) => `<div class="dn-set"><span>${k}</span><b class="${warn ? 'rec-warn' : ''}">${v}</b></div>`;
  openSheet(`<div class="rec-sheet"><p class="h2">Check the document</p>
    <div class="card dn-list">${row('Readable', res.manual ? 'Original only' : 'Yes')}${f.type ? row('Kind', esc(f.type)) : ''}${f.issuer ? row('Printed by', `${esc(f.issuer)}`) : ''}${row('Patient', esc(f.patient || (name ? 'Doesn’t match your profile' : '—')), !!name || /couldn/.test(f.patient || ''))}
      ${res.manual ? '' : `${row('Collected', f.collected ? day(f.collected) : 'Not found', !f.collected)}${row('Reported', day(f.reported))}`}${row('Uploaded', day(clock().toISOString().slice(0, 10)))}${row('Source', esc(draft.sourceLabel))}</div>
    ${[...soft, ...(name ? [name] : []), ...(dup ? [dup] : [])].map(i => `<p class="sm rec-issue">${I('info', 14)} ${esc(i.t)}</p>`).join('')}
    <div class="rec-acts">${name ? `<button class="btn ghost" onclick="dnRecDiscard();dnRecAdd()">Choose another document</button><button class="btn" onclick="dnRecNameOk()">It’s me · review a name variation</button>`
      : dup ? `<button class="btn ghost" onclick="dnRecDiscard();dnRecOpen('${dup.id}')">Open the saved record</button><button class="btn" onclick="dnRecDiff('${dup.id}')">Review differences</button>`
      : res.manual ? `<button class="btn" onclick="dnRecSaveOriginal()">Save original and add values by hand</button>`
      : `<button class="btn" onclick="dnRecReview()">Review fields</button>`}</div>
    <button class="btn ghost" style="margin-top:8px" onclick="dnRecDiscard()">Cancel</button></div>`);
}
export function dnRecAddPage() { if (!draft?.doc) return; draft.doc = { ...draft.doc, got: draft.doc.pages }; draft.pages = [draft.pages[0], svgUrl(labPage(draft.doc, 2, true))]; checkSheet(screen(draft)); }
export function dnRecNameOk() { draft.nameOk = true; dnRecReview(); }
// Re-upload: only results that differ from the saved record would be added. Same report → nothing.
export function dnRecDiff(id) {
  const r = records().find(x => x.id === id), have = new Set(r.values.filter(v => v.keep).map(v => `${v.name}=${v.value}`));
  const fresh = valuesOf(draft.doc).filter(v => v.value && !have.has(`${v.name}=${v.value}`));
  if (!fresh.length) { openSheet(`<div class="rec-sheet"><p class="h2">Nothing new to add</p><p class="sm" style="margin:6px 0 12px">Every readable result on this report is already in your ${esc(r.type.toLowerCase())} from ${day(r.collected)}. No readings were added.</p><button class="btn" onclick="dnRecDiscard();dnRecOpen('${id}')">Open the saved record</button><button class="btn ghost" style="margin-top:8px" onclick="dnRecDiscard()">Done</button></div>`); return; }
  draft.onlyNew = fresh.map(v => v.name); dnRecReview();
}

/* ---------- Review fields ---------- */
export function dnRecReview() {
  if (!draft?.doc) return;
  if (!draft.values) { draft.values = valuesOf(draft.doc).map(v => ({ ...v, keep: !!v.value && (!draft.onlyNew || draft.onlyNew.includes(v.name)) })); draft.collected = draft.doc.collected; draft.reported = draft.doc.reported; }
  review();
}
function review(scrollTo) {
  const v = draft.values;
  openSheet(`<div class="rec-sheet rec-review"><p class="h2" style="margin-bottom:2px">Review fields</p>
    <p class="xs muted" style="margin:0 0 6px">Staged extraction of a fictional sample · check each value against the report · only what you confirm is saved</p>
    <label class="field rec-date ${draft.collected ? '' : 'warn'}"><span>Collected</span><input type="date" value="${draft.collected || ''}" max="${clock().toISOString().slice(0, 10)}" onchange="dnRecDate(this.value)"></label>
    ${draft.collected ? '' : '<p class="xs rec-flag" style="margin:-8px 2px 8px">Not printed. Add it, or these results stay off your trend.</p>'}
    <div class="rec-split"><div class="rec-side">${viewer(draft.pages, v, focusField, 'dnRecPick')}</div>
    <div class="rec-rows">${v.map((r, i) => `<div class="rec-row ${r.unreadable && !r.value ? 'unread' : ''} ${r.keep ? '' : 'off'} ${focusField === i ? 'sel' : ''}" id="rec-f-${i}">
      <label class="rec-keep"><input type="checkbox" ${r.keep ? 'checked' : ''} ${!r.value ? 'disabled' : ''} onchange="dnRecKeep(${i},this.checked)" aria-label="Confirm ${esc(r.name)}"></label>
      <div class="grow"><b>${esc(r.name)}</b><span class="xs muted">${r.range ? `Printed range ${esc(r.range)}` : ''}</span>
        <button class="link xs rec-see" onclick="dnRecSee(${i})">${r.box ? 'View source' : `Check page ${r.page}`}</button>
        ${r.unreadable && !r.value ? '<span class="xs rec-flag">Too blurry to read. Check the page and enter it, or leave it out.</span>' : ''}
        ${r.edited ? `<span class="xs rec-edited">Edited by you · printed “${esc(r.original || '—')}”</span>` : ''}</div>
      <label class="rec-val"><input value="${esc(r.value)}" inputmode="decimal" aria-label="${esc(r.name)} value" onchange="dnRecEdit(${i},this.value)"><span>${esc(r.unit)}</span></label></div>`).join('')}</div></div>
    <button class="btn" style="margin-top:12px" onclick="dnRecSave()">Save confirmed values</button><button class="btn ghost" style="margin-top:8px" onclick="dnRecDiscard()">Cancel</button></div>`);
  if (scrollTo != null) setTimeout(() => { const el = document.getElementById(`rec-f-${scrollTo}`); el?.scrollIntoView({ block: 'center' }); el?.querySelector('input:not([type=checkbox])')?.focus({ preventScroll: true }); }, 30);
}
export function dnRecDate(v) { const f = dateFlag(v, draft.reported); if (f) { toast(f); review(); return; } draft.collected = v || null; review(); }
export function dnRecSee(i) {
  focusField = i; const f = draft.values[i];
  openSheet(`<div class="rec-sheet"><div class="between"><span class="lbl">${esc(f.name)} · page ${f.page}</span><button class="link" onclick="dnRecBack()">Close</button></div>
    ${f.box ? '' : `<p class="xs rec-flag" style="margin:6px 0">This value could only be located on page ${f.page}. Check it against the page.</p>`}
    ${viewer(draft.pages, draft.values, i, 'dnRecPick')}
    <p class="xs muted" style="margin:8px 2px 0">Printed: “${esc(f.printed)}”</p>
    <button class="btn ghost" style="margin-top:10px" onclick="dnRecBack()">Back to this field</button></div>`);
}
export function dnRecPick(i) { focusField = i; review(i); }
export function dnRecBack() { review(focusField); }
export function dnRecKeep(i, on) { draft.values[i].keep = on; }
export function dnRecEdit(i, v) {
  const r = draft.values[i], val = v.trim();
  if (val !== r.value) { if (!r.edited) r.original = r.value || '(unreadable)'; r.value = val; r.edited = true; }
  if (r.value) { r.keep = true; r.unreadable = false; }
  focusField = i; review(i);
}
export function dnRecDiscard() { draft = null; focusField = null; closeSheet(); }
async function store(values, status) {
  const id = `rec-${Date.now()}`, doc = draft.doc;
  const rec = { id, type: doc?.kind || 'Document', issuer: doc?.issuer || '', collected: draft.collected ?? doc?.collected ?? null, reported: doc?.reported || null, uploaded: clock().toISOString().slice(0, 10), sourceLabel: draft.sourceLabel, status, values, nameVariation: !!draft.nameOk };
  if (draft.sample) rec.sample = draft.sample; else { rec.file = { key: id, name: draft.name, mime: draft.mime }; try { await putFile(id, draft.blob); } catch { toast('The original couldn’t be stored on this device'); } }
  records().push(rec); save();
  return rec;
}
export async function dnRecSave() {
  if (!draft) return; const btn = document.querySelector('.rec-sheet .btn'); if (btn) btn.disabled = true;
  const confirmed = draft.values.filter(v => v.keep && v.value);
  const rec = await store(confirmed.map(v => ({ ...v, keep: true, verified: 'Confirmed by you' })), confirmed.length ? 'Reviewed by you' : 'Needs review');
  draft = null; focusField = null; closeSheet(); toast(`${rec.type} saved · ${confirmed.length} values confirmed`); rerender();
}
export async function dnRecSaveOriginal() { if (!draft) return; const rec = await store([], 'Needs review'); draft = null; closeSheet(); rerender(); dnRecManual(rec.id); }
export function dnRecManual(id) {
  const r = records().find(x => x.id === id); if (!r) return;
  openSheet(`<div class="rec-sheet"><p class="h2">Add values by hand</p><p class="xs muted" style="margin:0 0 10px">Copy them from your original, as printed.</p>
    <label class="field"><span>Report type</span><input id="rm-type" value="${esc(r.type)}"></label>
    <label class="field"><span>Collected</span><input id="rm-date" type="date" value="${esc(r.collected || '')}" max="${clock().toISOString().slice(0, 10)}"></label>
    <label class="field"><span>Test name</span><input id="rm-name" placeholder="e.g. Vitamin D, 25-OH"></label>
    <div class="row" style="gap:8px"><label class="field grow"><span>Value</span><input id="rm-val" inputmode="decimal"></label><label class="field grow"><span>Unit</span><input id="rm-unit"></label></div>
    <label class="field"><span>Printed reference range · optional</span><input id="rm-range"></label>
    <button class="btn" onclick="dnRecManualSave('${id}')">Add value</button><button class="btn ghost" style="margin-top:8px" onclick="closeSheet()">Done</button></div>`);
}
export function dnRecManualSave(id) {
  const r = records().find(x => x.id === id), v = k => document.getElementById(k)?.value.trim() || '';
  if (!v('rm-name') || !v('rm-val')) { toast('Add a test name and a value'); return; }
  r.type = v('rm-type') || r.type; r.collected = v('rm-date') || r.collected;
  r.values.push({ name: v('rm-name'), value: v('rm-val'), unit: v('rm-unit'), range: v('rm-range'), page: 1, box: null, printed: '', keep: true, manual: true, verified: 'Entered by you' });
  r.status = 'Reviewed by you'; save(); toast('Value added'); dnRecManual(id); rerender();
}

/* ---------- for Health and Visit prep ---------- */
// Dated readings only: a result without a collection date stays off the trend.
export function bloodwork() {
  const by = {};
  records().filter(r => r.type === 'Bloodwork' && r.collected).forEach(r => r.values.filter(v => v.keep && v.value && !isNaN(+v.value)).forEach(v => { (by[v.name] = by[v.name] || []).push({ date: r.collected, value: +v.value, unit: v.unit, range: v.range, rec: r.id, name: v.name }); }));
  Object.values(by).forEach(a => a.sort((x, y) => x.date.localeCompare(y.date)));
  return by;
}
export const recFmt = day;
export function resultCards() {
  const bw = bloodwork(), dxa = records().find(r => r.id === 'rec-dxa');
  const cards = Object.entries(bw).slice(0, 4).map(([n, a]) => { const l = a[a.length - 1];
    return `<button class="rec-metric" onclick="dnRecSource('${l.rec}','${esc(n).replace(/'/g, '&#39;')}')"><span class="lbl">${esc(n)}</span><b>${l.value}<small> ${esc(l.unit)}</small></b><span class="xs muted">Collected ${day(l.date)}${a.length > 1 ? ` · was ${a[a.length - 2].value}` : ''}</span><span class="rec-src">Lab report${l.range ? ` · range ${esc(l.range)}` : ''} · View source</span></button>`; });
  if (dxa) dxa.values.filter(v => v.keep).forEach(v => cards.push(`<button class="rec-metric" onclick="dnRecSource('rec-dxa','${esc(v.name)}')"><span class="lbl">${esc(v.name)}</span><b>${esc(v.value)}<small> ${esc(v.unit)}</small></b><span class="xs muted">Exam ${day(dxa.collected)}</span><span class="rec-src">Uploaded DXA report · View source</span></button>`));
  return `<div class="rec-metrics">${cards.join('')}</div><button class="link xs" style="margin:8px 2px 0" onclick="dnGo('drecords')">All health records</button>`;
}
SCR.drecords = list;

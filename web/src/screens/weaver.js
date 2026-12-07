import { I } from '../lib/icons.js';
import { closeSheet, esc, openSheet, rerender, tbar } from '../lib/core.js';
import { S } from '../lib/state.js';
import { SCR } from './registry.js';
import * as api from '../api/client.js';
import { handleAuthError, live } from '../lib/live.js';

/* ---------- Weaver view: assigned members, overview, review notes, AI brief ---------- */

const fresh = () => ({
  members: null, membersError: '',
  memberId: null, overview: null, overviewError: '',
  notes: null, notesError: '',
  draft: '', noteErrors: [], saving: false,
  editingId: null, editDraft: '', editErrors: [],
  brief: null, briefMessage: '', briefBusy: false,
  briefs: null,
  loading: false,
});
export let W = fresh();
let sourceUrl = null;
export function resetWeaver() { W = fresh(); dropSource(); }
function dropSource() { if (sourceUrl) { URL.revokeObjectURL(sourceUrl); sourceUrl = null; } }

const METRICS = {
  hemoglobin: 'Hemoglobin',
  hematocrit: 'Hematocrit',
  wbc: 'White blood cells',
  platelets: 'Platelets',
  ferritin: 'Ferritin',
  vitamin_d_25oh: 'Vitamin D (25-OH)',
  total_cholesterol: 'Total cholesterol',
  ldl: 'LDL cholesterol',
  hdl: 'HDL cholesterol',
  triglycerides: 'Triglycerides',
  hba1c: 'HbA1c',
  tsh: 'TSH',
  body_fat_percent: 'Body fat',
  lean_mass: 'Lean mass',
  bmd_t_score: 'Bone density T-score',
};
export function metricLabel(id) {
  if (METRICS[id]) return METRICS[id];
  const words = String(id || 'Measurement').replace(/_/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const FIELDS = [
  ['goals', 'Goals'], ['why', 'Why'], ['constraints', 'Constraints'], ['preferred_support', 'Preferred support'],
  ['preferences', 'Preferences'], ['pain', 'Pain'], ['self_reported_score', 'Self-reported score'],
];

const fmtDate = iso => {
  if (!iso) return '';
  // Calendar dates (YYYY-MM-DD) are local days, not UTC midnight.
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  const d = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};
const fmtDay = iso => { const t = fmtDate(iso); return t.replace(/, \d{4}$/, ''); };
// Ids go into inline handlers; only accept UUIDs so a quote can never break out.
const sid = id => (/^[0-9a-f-]{36}$/i.test(String(id)) ? String(id) : '');

function errText(err, what) {
  if (err.kind === 'not_found') return `${what} is not available yet.`;
  if (err.kind === 'not_allowed') return 'You are not allowed to see this.';
  if (err.kind === 'signed_out') return 'Signed out. Choose an account to sign in again.';
  return err.message;
}

/* ---------- Loading ---------- */
const refresh = () => { if (S.screen === 'weaver') rerender(); };

async function loadMembers() {
  const who = live.me?.id;
  W.loading = true;
  try {
    const { members } = await api.get('/weaver/members');
    if (live.me?.id !== who) return; // signed in as someone else meanwhile
    W.members = members;
    W.membersError = '';
  } catch (err) {
    if (handleAuthError(err)) return;
    W.members = [];
    W.membersError = errText(err, 'The member list');
  }
  W.loading = false;
  refresh();
}

export async function openWeaverMember(id) {
  const member = W.members?.find(m => m.id === id);
  W = { ...fresh(), members: W.members, memberId: id, loading: true, memberName: member?.display_name };
  rerender();
  const [overview, notes, briefs] = await Promise.allSettled([
    api.get(`/members/${id}/overview`), api.get(`/members/${id}/notes`), api.get(`/members/${id}/briefs`),
  ]);
  if (W.memberId !== id) return; // switched away while loading
  const failed = [overview, notes, briefs].find(r => r.status === 'rejected' && r.reason.kind === 'signed_out');
  if (failed && handleAuthError(failed.reason)) return;
  if (overview.status === 'fulfilled') W.overview = overview.value; else W.overviewError = errText(overview.reason, 'This overview');
  if (notes.status === 'fulfilled') W.notes = notes.value.notes; else W.notesError = errText(notes.reason, 'Review notes');
  W.briefs = briefs.status === 'fulfilled' ? briefs.value.briefs : [];
  W.loading = false;
  refresh();
}

export function weaverBack() {
  dropSource();
  W = { ...fresh(), members: W.members };
  rerender();
}

/* ---------- Notes ---------- */
export function weaverDraft(v) { W.draft = v; }
export function weaverEditDraft(v) { W.editDraft = v; }

export async function addNote() {
  const body = W.draft.trim();
  if (W.saving) return;
  if (!body) { W.noteErrors = ['Write a note first.']; rerender(); return; }
  W.saving = true; W.noteErrors = []; rerender();
  try {
    const { data } = await api.post(`/members/${W.memberId}/notes`, { body });
    W.notes = [data, ...(W.notes || [])];
    W.draft = '';
  } catch (err) {
    if (handleAuthError(err)) return;
    W.noteErrors = [err.message];
  }
  W.saving = false;
  refresh();
}

export function editNote(id) {
  const n = W.notes.find(x => x.id === id);
  if (!n) return;
  W.editingId = id; W.editDraft = n.body; W.editErrors = [];
  rerender();
}
export function cancelEdit() { W.editingId = null; W.editErrors = []; rerender(); }
export async function saveEdit() {
  const id = W.editingId;
  if (!id || W.saving) return;
  W.saving = true; W.editErrors = []; rerender();
  try {
    const { data } = await api.patch(`/notes/${id}`, { body: W.editDraft.trim() });
    W.notes = W.notes.map(n => (n.id === id ? data : n));
    W.editingId = null;
  } catch (err) {
    if (handleAuthError(err)) return;
    W.editErrors = [err.message];
  }
  W.saving = false;
  refresh();
}

/* ---------- AI brief ---------- */
export async function draftBrief() {
  if (W.briefBusy) return;
  W.briefBusy = true; W.briefMessage = ''; rerender();
  try {
    const { data } = await api.post(`/members/${W.memberId}/brief`);
    if (data?.available) {
      W.brief = data.suggestion;
      W.briefs = [data.suggestion, ...(W.briefs || [])];
    } else {
      W.brief = null;
      W.briefMessage = data?.reason || 'No brief is available right now.';
    }
  } catch (err) {
    if (handleAuthError(err)) return;
    W.brief = null;
    W.briefMessage = err.status === 502 && err.detail ? err.detail : errText(err, 'The brief');
  }
  W.briefBusy = false;
  refresh();
}
export function showBrief(id) {
  W.brief = (W.briefs || []).find(b => b.id === id) || null;
  W.briefMessage = '';
  rerender();
}

/* ---------- Source document preview ---------- */
export async function openSource(obsId) {
  const o = W.overview?.observations.find(x => x.id === obsId);
  if (!o?.source_link) return;
  const title = `${esc(metricLabel(o.metric_id))} · page ${esc(o.page)}`;
  openSheet(`<p class="h2" style="margin-bottom:12px">${title}</p><p class="sm muted">Loading the source document…</p>`);
  try {
    const url = await api.requestBlob(api.apiPath(o.source_link));
    if (!document.getElementById('sheet').classList.contains('on')) { URL.revokeObjectURL(url); return; } // closed while loading
    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    sourceUrl = url;
    openSheet(`<p class="h2" style="margin-bottom:12px">${title}</p>
      <img class="src-img" src="${url}" alt="Source document page ${esc(o.page)} for ${esc(metricLabel(o.metric_id))}">
      <button class="btn ghost" style="margin-top:14px" onclick="closeSheet()">Close</button>`);
  } catch (err) {
    if (handleAuthError(err)) { closeSheet(); return; }
    openSheet(`<p class="h2" style="margin-bottom:12px">${title}</p><p class="sm muted">${esc(errText(err, 'The source document'))}</p>
      <button class="btn ghost" style="margin-top:14px" onclick="closeSheet()">Close</button>`);
  }
}

/* ---------- Views ---------- */
const notice = (title, text) => `<div class="sec"><div class="card"><b style="font:700 15px var(--display)">${esc(title)}</b><p class="sm muted" style="margin:6px 0 0">${esc(text)}</p></div></div>`;

function membersView() {
  if (W.members === null) { if (!W.loading) loadMembers(); return `${tbar('Weaver')}${notice('Loading', 'Getting your assigned members…')}`; }
  const list = W.members.length
    ? `<div class="card list" style="padding:2px 16px">${W.members.map(m => `<button class="it" style="width:100%;text-align:left" onclick="openWeaverMember('${sid(m.id)}')">
        <div class="av" style="width:40px;height:40px;font-size:14px">${esc(m.display_name.slice(0, 1))}</div>
        <div class="grow"><b style="font:700 15px var(--display)">${esc(m.display_name)}</b><div class="xs muted">Open overview</div></div>${I('chev', 16, 'var(--tx3)')}</button>`).join('')}</div>`
    : (W.membersError ? '' : notice('No members yet', 'Members assigned to you will appear here.'));
  return `${tbar('Weaver')}<div class="pad"><p class="sm muted" style="margin:4px 0 0">Your assigned members</p></div>
    <div class="sec" style="margin-top:12px">${list}${W.membersError ? `<div class="card"><p class="sm muted" style="margin:0">${esc(W.membersError)}</p></div>` : ''}</div>`;
}

function fieldsView(o) {
  const missing = new Set(o.not_yet_available || []);
  const shown = FIELDS.filter(([key]) => !missing.has(key) && o[key] !== null && o[key] !== undefined);
  const pending = FIELDS.filter(([key]) => !shown.some(([k]) => k === key)).map(([, label]) => label.toLowerCase());
  const rows = shown.map(([key, label]) => `<div class="it" style="display:block;padding:12px 0"><div class="xs muted">${label}</div><div class="sm" style="margin-top:2px">${esc(typeof o[key] === 'string' ? o[key] : JSON.stringify(o[key]))}</div></div>`).join('');
  const who = esc(o.member?.display_name || 'This member');
  const note = pending.length ? `<p class="sm muted" style="margin:0">${who}'s ${pending.join(', ')} will appear here once the PLAIT assessment is complete.</p>` : '';
  return `<div class="sec"><div class="lbl" style="margin-bottom:10px">Assessment profile</div><div class="card">${rows ? `<div class="list">${rows}</div>` : ''}${note}</div></div>`;
}

const ORDER = Object.keys(METRICS);
const byDate = (x, y) => String(y.measurement_date || '').localeCompare(String(x.measurement_date || ''));
const valueText = x => (x.value === null || x.value === undefined || x.value === '') ? 'Not recorded' : `${x.comparator ? x.comparator + ' ' : ''}${x.value}`;

function observationsView(o) {
  const obs = o.observations || [];
  const head = `<div class="lbl" style="margin-bottom:10px">Latest confirmed results</div>`;
  if (!obs.length) return `<div class="sec">${head}<div class="card"><p class="sm muted" style="margin:0">No confirmed results yet.</p></div></div>`;
  const groups = new Map();
  for (const x of obs) (groups.get(x.metric_id) || groups.set(x.metric_id, []).get(x.metric_id)).push(x);
  const metrics = [...groups.keys()].sort((a, b) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99));
  const rows = metrics.map(id => {
    const [x, prev] = groups.get(id).sort(byDate);
    const was = prev && prev.unit === x.unit ? `<span class="xs dim"> · was ${esc(valueText(prev))}${prev.measurement_date ? ` on ${esc(fmtDay(prev.measurement_date))}` : ''}</span>` : '';
    return `<div class="it obs-row">
      <div class="grow"><b style="font:650 15px var(--body)">${esc(metricLabel(id))}</b>
        <div class="xs muted">${esc(fmtDay(x.measurement_date))}${was}</div>
        <div class="chips" style="gap:6px;margin-top:6px">${x.source_link ? `<button class="chip obs-chip" onclick="openSource('${sid(x.id)}')">From document p.${esc(x.page)}</button>` : ''}${x.simulated ? '<span class="chip obs-chip tag">Simulated extraction</span>' : ''}${x.edited ? '<span class="chip obs-chip tag">Edited</span>' : ''}</div></div>
      <div class="obs-val"><span class="num">${esc(valueText(x))}</span>${x.value !== null && x.value !== undefined && x.unit ? `<span class="xs dim"> ${esc(x.unit)}</span>` : ''}</div>
    </div>`;
  }).join('');
  return `<div class="sec">${head}<div class="card list" style="padding:2px 16px">${rows}</div><p class="xs dim" style="margin:8px 4px 0">Only results ${esc(o.member?.display_name || 'the member')} confirmed against their documents. Values are as printed, never converted.</p></div>`;
}

function noteView(n) {
  const mine = live.me && n.author_id === live.me.id;
  if (W.editingId === n.id) {
    return `<div class="card note-card"><textarea class="note-input" aria-label="Edit note" maxlength="4000" oninput="weaverEditDraft(this.value)">${esc(W.editDraft)}</textarea>
      ${W.editErrors.map(e => `<p class="xs note-err" role="alert">${esc(e)}</p>`).join('')}
      <div class="row" style="gap:8px;margin-top:10px"><button class="btn sm" ${W.saving ? 'disabled' : ''} onclick="saveEdit()">Save</button><button class="btn sm ghost" onclick="cancelEdit()">Cancel</button></div></div>`;
  }
  return `<div class="card note-card"><div class="between"><div class="xs muted"><b>${esc(n.author_name)}</b> · ${esc(fmtDate(n.created_at))}${n.edited_at ? ' · edited' : ''}</div>${mine ? `<button class="link" onclick="editNote('${sid(n.id)}')">Edit</button>` : ''}</div>
    <p class="sm" style="margin:8px 0 0;white-space:pre-wrap">${esc(n.body)}</p></div>`;
}

function notesView() {
  const list = W.notesError ? `<div class="card"><p class="sm muted" style="margin:0">${esc(W.notesError)}</p></div>`
    : (W.notes || []).length ? W.notes.map(noteView).join('') : '<div class="card"><p class="sm muted" style="margin:0">No notes yet.</p></div>';
  const form = W.notesError ? '' : `<div class="note-form"><textarea class="note-input" aria-label="New review note" maxlength="4000" placeholder="Write a review note" oninput="weaverDraft(this.value)">${esc(W.draft)}</textarea>
    ${W.noteErrors.map(e => `<p class="xs note-err" role="alert">${esc(e)}</p>`).join('')}
    <button class="btn" style="margin-top:10px" ${W.saving ? 'disabled' : ''} onclick="addNote()">Add note</button></div>`;
  return `<div class="sec"><div class="lbl" style="margin-bottom:10px">Review notes</div>${form}<div class="note-list">${list}</div></div>`;
}

function citeLinks(ids) {
  const obs = W.overview?.observations || [];
  return (ids || []).map(id => {
    const o = obs.find(x => x.id === id);
    return o ? `<button class="chip cite" onclick="openSource('${sid(id)}')">${esc(metricLabel(o.metric_id))}</button>` : '';
  }).join('');
}

function briefBox(b) {
  return `<div class="ai-box"><div class="between"><span class="pill ai-chip">${esc(b.label || 'AI suggestion')}</span><span class="xs dim">${esc(fmtDate(b.created_at))}</span></div>
    <p class="sm" style="margin:12px 0 0">${esc(b.summary)}</p>
    ${(b.points || []).map(p => `<div class="ai-point"><p class="sm" style="margin:0">${esc(p.text)}</p>${p.observation_ids?.length ? `<div class="chips" style="gap:6px;margin-top:6px">${citeLinks(p.observation_ids)}</div>` : ''}</div>`).join('')}
    <p class="xs dim" style="margin:12px 0 0">Suggestions are drafts. Check each cited result before acting.</p></div>`;
}

function briefView() {
  const past = (W.briefs || []).filter(b => b.id !== W.brief?.id);
  return `<div class="sec"><div class="lbl" style="margin-bottom:10px">Brief</div>
    <button class="btn ghost" ${W.briefBusy ? 'disabled' : ''} onclick="draftBrief()">${W.briefBusy ? 'Drafting…' : 'Draft a brief'}</button>
    ${W.briefMessage ? `<div class="card" style="margin-top:12px" role="status"><p class="sm muted" style="margin:0">${esc(W.briefMessage)}</p></div>` : ''}
    ${W.brief ? `<div style="margin-top:12px">${briefBox(W.brief)}</div>` : ''}
    ${past.length ? `<div class="lbl" style="margin:20px 0 8px">Previous briefs</div><div class="card list" style="padding:2px 16px">${past.map(b => `<button class="it" style="width:100%;text-align:left" onclick="showBrief('${sid(b.id)}')"><div class="grow"><div class="sm">${esc(fmtDate(b.created_at))}</div><div class="xs muted brief-sum">${esc(b.summary)}</div></div>${I('chev', 16, 'var(--tx3)')}</button>`).join('')}</div>` : ''}</div>`;
}

function memberView() {
  const name = W.overview?.member?.display_name || W.memberName || 'Member';
  const head = tbar(esc(name), 'weaverBack()');
  if (W.loading) return `${head}${notice('Loading', 'Getting the overview…')}`;
  return `${head}${W.overview ? observationsView(W.overview) : notice('Overview', W.overviewError || 'Not available.')}${notesView()}${briefView()}${W.overview ? fieldsView(W.overview) : ''}<div style="height:28px"></div>`;
}

SCR.weaver = () => {
  if (!live.me) return `${tbar('Weaver')}${notice('Sign in to see the Weaver view', 'Choose Jordan under "Signed in as" in the screens panel. This view needs the demo API running.')}`;
  if (live.me.role !== 'weaver') return `${tbar('Weaver')}${notice('Weavers only', 'This view is for Weavers. Choose Jordan under "Signed in as".')}`;
  return W.memberId ? memberView() : membersView();
};

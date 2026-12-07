import * as api from '../api/client.js';
import { S } from './state.js';
import { closeSheet, esc, openSheet, rerender, toast } from './core.js';
import { ensureSignedIn, loadQuestionSet } from './assessment.js';
import { handleAuthError, live } from './live.js';
import { DIFFICULTY_LABEL, WHERE_LABEL, clock, costLabel } from './catalog.js';
import { PIL, ptag } from './icons.js';

/* ---------- B4: her week, from the deterministic ranker. Nothing is a commitment until she accepts it. ---------- */
let loading = null;
const memberId = () => (live.me && live.me.role === 'member' ? live.me.id : null);
const base = () => `/members/${memberId()}`;

function failed(err) {
  if (handleAuthError(err)) return;
  S.weekMsg = err?.kind === 'unreachable' ? 'Your week needs the API running.' : 'Something went wrong. Try again.';
  rerender();
}

/** True once the week is loaded; otherwise starts loading it and renders again when done. */
export function needWeek() {
  if (S.weekPlan) return true;
  if (!loading) {
    loading = (async () => {
      if (!(await ensureSignedIn()) || !memberId()) {
        S.weekMsg = 'Sign in as a member to see your week.';
        return;
      }
      const [plan] = await Promise.all([api.get(`${base()}/plan`), loadQuestionSet()]);  // goal labels
      S.weekPlan = plan;
    })().catch(failed).finally(() => { loading = null; rerender(); });
  }
  return false;
}

/** "Get my week": replaces this week's proposals; accepted items stay. */
export async function getMyWeek() {
  if (!(await ensureSignedIn()) || !memberId()) { S.weekMsg = 'Sign in as a member to get your week.'; rerender(); return; }
  if (S.weekBusy) return;
  S.weekBusy = true; rerender();
  try {
    const body = (await api.post(`${base()}/plan/generate`, { week: S.weekPlan?.week_start })).data;
    S.weekPlan = body;
    S.weekStatus = { status: body.status, message: body.message, shortfall: body.shortfall, generation: body.generation };
    S.weekMsg = '';
  } catch (err) { S.weekBusy = false; failed(err); return; }
  S.weekBusy = false;
  rerender();
}

async function act(run, done) {
  try {
    const res = await run();
    if (res.status === 409 || res.status === 422) {
      toast(res.data?.errors?.[0]?.message || res.data?.detail || 'That change is not possible.');
      return;
    }
    S.weekPlan = await api.get(`${base()}/plan?week=${S.weekPlan.week_start}`);
    S.planEdit = null;
    closeSheet();
    if (done) toast(done);
    rerender();
  } catch (err) { failed(err); }
}

const item = id => `${base()}/plan-items/${id}`;
export const acceptItem = (id, day) =>
  act(() => api.post(`${item(id)}/accept`, day ? { day } : {}, { allow: [409, 422] }), 'Added to your commitments');
export const replaceItem = id => act(() => api.post(`${item(id)}/replace`, {}, { allow: [409] }), 'Replaced');
export const removeItem = id => act(() => api.post(`${item(id)}/remove`, {}, { allow: [409] }), 'Removed');
export const saveItem = (id, day, note) =>
  act(() => api.request('PATCH', item(id), { day, note: note || null }, { allow: [409, 422] }), 'Saved');
export function editItem(id) { S.planEdit = S.planEdit === id ? null : id; rerender(); }

export const weekDays = () => {
  const start = new Date(`${S.weekPlan.week_start}T00:00:00Z`);
  return [...Array(7)].map((_, i) => {
    const d = new Date(start); d.setUTCDate(d.getUTCDate() + i);
    return d.toISOString().slice(0, 10);
  });
};
export const dayLabel = iso => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });

/** Preview: the full activity, its instructions and the easier alternative. */
export async function previewItem(id) {
  let p;
  try { p = await api.get(item(id)); } catch (err) { failed(err); return; }
  const a = p.activity, alt = p.easier_alternative;
  const kv = (k, v) => `<div class="it" style="gap:12px"><div class="sm" style="flex:none">${k}</div><span class="sm grow" style="text-align:right">${v}</span></div>`;
  openSheet(`<div class="row" style="gap:8px">${ptag(a.strand)}<span class="xs muted">${WHERE_LABEL[a.where]}${a.duration_minutes ? ` · ${a.duration_minutes} min` : ''}</span></div>
  <p class="h1" style="margin:12px 0 4px">${esc(a.name)}</p><p class="muted" style="margin:0 0 14px">${esc(p.reason)}</p>
  <div class="card list" style="padding:2px 16px">
   ${kv('Suggested', `${dayLabel(p.suggested_day)}${p.suggested_time ? ` · ${clock(p.suggested_time)}` : ''}`)}
   ${p.availability_label ? kv('Times', esc(p.availability_label)) : ''}
   ${kv('Times per week', p.times_per_week)}
   ${kv('Strand', PIL[a.strand].name)}
   ${kv('Equipment', a.equipment.length ? esc(a.equipment.join(', ').replaceAll('_', ' ')) : 'None')}
   ${kv('Cost', esc(costLabel(a.cost)))}
   ${kv('Difficulty', DIFFICULTY_LABEL[a.difficulty])}
  </div>
  ${a.instructions.length ? `<div class="lbl" style="margin:18px 0 8px">Instructions</div><ol class="sm" style="margin:0;padding-left:20px;line-height:1.6">${a.instructions.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
  ${alt ? `<div class="lbl" style="margin:18px 0 8px">Easier alternative</div><div class="card"><b style="font:700 15px var(--display)">${esc(alt.name)}</b><div class="xs muted">${DIFFICULTY_LABEL[alt.difficulty]}${alt.duration_minutes ? ` · ${alt.duration_minutes} min` : ''}</div></div>` : ''}
  <p class="xs dim" style="margin:16px 0 0">${esc(a.provenance.instructions)}</p>
  <button class="btn ghost" style="margin-top:16px" onclick="closeSheet()">Close</button>`);
}

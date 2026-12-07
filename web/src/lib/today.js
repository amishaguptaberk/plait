import * as api from '../api/client.js';
import { S } from './state.js';
import { closeSheet, esc, openSheet, rerender, toast } from './core.js';
import { ensureSignedIn } from './assessment.js';
import { handleAuthError, live } from './live.js';
import { dayLabel } from './week.js';

/* ---------- B6: Today, her actions on accepted items, feedback and the weekly review ---------- */
let loading = null;
const memberId = () => (live.me && live.me.role === 'member' ? live.me.id : null);
const base = () => `/members/${memberId()}`;
const item = id => `${base()}/plan-items/${id}`;

/** Today's date and this week's Monday, in UTC like the API. */
const isoToday = () => new Date().toISOString().slice(0, 10);
function mondayOf(iso) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

async function load() {
  const week = S.weekPlan?.week_start || mondayOf(isoToday());
  const [today, review] = await Promise.all([api.get(`${base()}/today`), api.get(`${base()}/review?week=${week}`)]);
  S.today = today;
  S.weekReview = review;
}

/** True once Today and this week's review are loaded; otherwise loads them and renders again. */
export function needToday() {
  if (S.today && S.weekReview) return true;
  if (!loading) {
    loading = (async () => {
      if (!(await ensureSignedIn()) || !memberId()) { S.todayMsg = 'Sign in as a member to see today.'; return; }
      await load();
    })().catch(err => {
      if (handleAuthError(err)) return;
      S.todayMsg = err?.kind === 'unreachable' ? 'Today needs the API running.' : 'Something went wrong. Try again.';
    }).finally(() => { loading = null; rerender(); });
  }
  return false;
}

/** After any action: Today, the week and its review all change together. */
async function refresh() {
  const week = S.weekPlan?.week_start;
  const [plan] = await Promise.all([api.get(`${base()}/plan${week ? `?week=${week}` : ''}`), load()]);
  S.weekPlan = plan;
  S.activityLogs = null;  // reloads when opened
}

async function act(run, done, after) {
  try {
    const res = await run();
    if (res.status === 409 || res.status === 422) {
      toast(res.data?.errors?.[0]?.message || res.data?.detail || 'That change is not possible.');
      return null;
    }
    await refresh();
    closeSheet();
    if (done) toast(done);
    rerender();
    if (after) after(res.data);
    return res.data;
  } catch (err) {
    if (!handleAuthError(err)) toast(err?.kind === 'unreachable' ? 'This needs the API running.' : 'Something went wrong. Try again.');
    return null;
  }
}

/** Complete a session (then rate it), or check off a habit for today. */
export const completeItem = (id, habit = false) =>
  act(() => api.post(`${item(id)}/complete`, {}, { allow: [409, 422] }), habit ? 'Checked off for today' : 'Nice work',
    habit ? null : () => openFeedback(id));
export const skipItem = id => act(() => api.post(`${item(id)}/skip`, {}, { allow: [409] }), 'Skipped');
export const swapItem = id =>
  act(() => api.post(`${item(id)}/swap`, {}, { allow: [409] }), null,
    d => toast(d.replacement ? `Swapped: a new suggestion is waiting in My plan` : 'Removed. Nothing else fits this week.'));
export const rescheduleTo = (id, day) =>
  act(() => api.post(`${item(id)}/reschedule`, { day }, { allow: [409, 422] }), `Moved to ${dayLabel(day)}`);

/** Reschedule sheet: any day this week or next. */
export function openReschedule(id, current) {
  const start = new Date(`${mondayOf(isoToday())}T00:00:00Z`);
  const days = [...Array(14)].map((_, i) => { const d = new Date(start); d.setUTCDate(d.getUTCDate() + i); return d.toISOString().slice(0, 10); });
  openSheet(`<p class="h2" style="margin:0 0 6px">Move to another day</p><p class="sm muted" style="margin:0 0 14px">This week or next. It stays in your commitments.</p>
  <label class="field"><span>Day</span><select id="rs-day">${days.map(d => `<option value="${d}" ${d === current ? 'selected' : ''}>${dayLabel(d)}</option>`).join('')}</select></label>
  <button class="btn" onclick="rescheduleTo('${id}',document.getElementById('rs-day').value)">Move</button>
  <button class="btn ghost" style="margin-top:8px" onclick="closeSheet()">Cancel</button>`);
}

/* Feedback after a completion: how hard it felt and whether it fit her day. */
const DIFF = [['too_easy', 'Too easy'], ['about_right', 'About right'], ['too_hard', 'Too hard']];
const FITS = [['fit_well', 'Fit well'], ['okay', 'Okay'], ['did_not_fit', "Didn't fit"]];
let fb = {};
const choice = (field, opts) => `<div class="seg" role="radiogroup" aria-label="${field === 'difficulty' ? 'How hard it felt' : 'How it fit your day'}" style="margin-bottom:14px">${opts.map(([v, l]) =>
  `<button role="radio" aria-checked="${fb[field] === v}" class="${fb[field] === v ? 'on' : ''}" onclick="feedbackPick('${field}','${v}')">${l}</button>`).join('')}</div>`;

function feedbackSheet() {
  openSheet(`<p class="h2" style="margin:0 0 6px">How did it go?</p><p class="sm muted" style="margin:0 0 14px">Your answers help shape next week's suggestions.</p>
  <div class="lbl" style="margin-bottom:8px">How hard did it feel?</div>${choice('difficulty', DIFF)}
  <div class="lbl" style="margin-bottom:8px">Did it fit your day?</div>${choice('fit', FITS)}
  <label class="field"><span>Note (optional)</span><input id="fb-note" maxlength="500" value="${esc(fb.note || '')}" placeholder="e.g. better after work" oninput="feedbackNote(this.value)"></label>
  <button class="btn" ${fb.difficulty && fb.fit ? '' : 'disabled'} onclick="submitFeedback()">Save</button>
  <button class="btn ghost" style="margin-top:8px" onclick="closeSheet()">Skip for now</button>`);
}
export function openFeedback(id) { fb = { id }; feedbackSheet(); }
export function feedbackPick(field, value) { fb[field] = value; feedbackSheet(); }
export function feedbackNote(value) { fb.note = value; }
export async function submitFeedback() {
  try {
    const res = await api.post(`${item(fb.id)}/feedback`, { difficulty: fb.difficulty, fit: fb.fit, note: fb.note || null }, { allow: [409, 422] });
    if (res.status !== 201) { toast(res.data?.errors?.[0]?.message || res.data?.detail || 'Could not save that.'); return; }
    closeSheet(); toast('Thanks for the feedback');
  } catch (err) { if (!handleAuthError(err)) toast('Something went wrong. Try again.'); }
}

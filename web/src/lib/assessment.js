import * as api from '../api/client.js';
import { S } from './state.js';
import { go, rerender, toast } from './core.js';
import { live, handleAuthError, signInQuietly } from './live.js';

/* ---------- B1: the assessment comes from the API; the frontend never scores it ---------- */
let qset = null; // GET /assessment/questions
let loading = null;
export const questionSet = () => qset;
export const assessmentQuestions = () => qset?.questions || [];
export const goalOptions = () => qset?.goals.options || [];
export const goalOption = id => goalOptions().find(g => g.id === id);

export function loadQuestionSet() {
  if (qset) return Promise.resolve(qset);
  loading ??= api.get('/assessment/questions')
    .then(data => { qset = data; return data; })
    .finally(() => { loading = null; });
  return loading;
}

/** Signed-in member id, or null (Weavers and signed-out visitors can't submit). */
const memberId = () => (live.me && live.me.role === 'member' ? live.me.id : null);

/** The app's own login has no API account yet, so use the demo member when nobody is signed in. */
export async function ensureSignedIn() {
  if (live.me) return true;
  if (!live.devTokens) return false;
  try { await signInQuietly(); return true; } catch { return false; }
}

const SIGN_IN_MSG = 'Could not sign in to load the assessment. Check the API is running, then try again.';

function failed(err) {
  if (handleAuthError(err)) { S.assessMsg = SIGN_IN_MSG; rerender(); return; }
  S.assessMsg = err?.kind === 'unreachable' ? 'Live demo data needs the API running' : 'Could not load the assessment. Try again.';
  rerender();
}

/** Open the first question, loading the question set first. */
export async function startAssessment(kind = 'intake') {
  S.assessKind = kind;
  if (!(await ensureSignedIn())) { S.assessMsg = SIGN_IN_MSG; rerender(); return; }
  S.assessMsg = '';
  S.formErr = null;
  try { await loadQuestionSet(); } catch (err) { failed(err); return; }
  S.qi = 0;
  go('intake');
}

function applySubmission(sub) {
  S.ans = { ...sub.answers };
  S.painNote = sub.pain_note || '';
  S.goals = [...(sub.goals || [])];
  const d = sub.goal_details || {};
  S.raceDate = d.race_date || '';
  S.raceUnknown = !!d.race_date_unknown;
  S.eventDate = d.event_date || '';
  S.goalOther = d.other_text || '';
  S.whyTags = [...(sub.why?.tags || [])];
  S.why = sub.why?.text || '';
  S.week = { ...emptyWeek(), ...(sub.your_week || {}) };
}

/** Demo: fill the form from Diane's persona fixture, served by the API. */
export async function fillSample() {
  if (!(await ensureSignedIn())) { S.assessMsg = SIGN_IN_MSG; rerender(); return; }
  try {
    const [sample] = await Promise.all([api.get('/assessment/sample'), loadQuestionSet()]);
    applySubmission(sample);
  } catch (err) { failed(err); return; }
  S.assessKind = 'intake';
  S.formErr = null;
  S.qi = assessmentQuestions().length - 1;
  go('intake');
}

/** Check-in: the same questions, starting from the latest answers, goals and week. */
export async function startCheckin() {
  await ensureSignedIn();
  const id = memberId();
  if (!id) { S.assessMsg = 'Sign in as a member to do your check-in.'; rerender(); return; }
  try {
    const [latest] = await Promise.all([api.get(`/members/${id}/assessment`), loadQuestionSet()]);
    if (latest) applySubmission(latest);
  } catch (err) { failed(err); return; }
  await startAssessment('check_in');
}

export const emptyWeek = () => ({
  minutes_per_session: 45, sessions_per_week: 3, locations: [], home_equipment: [],
  monthly_budget: null, preferred_support: null, cycle_tracking: false, tell_me_more: '',
});

export function buildSubmission() {
  const details = {};
  if (S.goals.includes('race')) {
    if (S.raceUnknown) details.race_date_unknown = true;
    else if (S.raceDate) details.race_date = S.raceDate;
  }
  if (S.goals.includes('event') && S.eventDate) details.event_date = S.eventDate;
  if (S.goals.includes('other')) details.other_text = S.goalOther;
  const answers = Object.fromEntries(assessmentQuestions().map(q => [q.id, S.ans[q.id] ?? null]));
  const week = { ...emptyWeek(), ...S.week };
  return {
    kind: S.assessKind || 'intake',
    answers,
    pain_note: answers.pain && answers.pain !== 'no' ? (S.painNote || null) : null,
    goals: S.goals,
    goal_details: details,
    why: { tags: S.whyTags, text: S.why || null },
    your_week: { ...week, tell_me_more: week.tell_me_more || null },
  };
}

/** Which screen shows a field named in a 422. */
function screenFor(field) {
  const [head, rest] = field.split('.');
  if (head === 'answers') {
    const i = assessmentQuestions().findIndex(q => q.id === rest);
    if (i > -1) S.qi = i;
    return 'intake';
  }
  if (head === 'goals' || head === 'goal_details') return 'goals';
  if (head === 'why') return 'why';
  if (head === 'your_week') return 'week';
  return 'intake';
}

/** Submit once. 201 shows the API's scores; 422 returns to the question it names. */
export async function submitAssessment() {
  await ensureSignedIn();
  const id = memberId();
  if (!id) { toast('Only a member can save an assessment'); S.assessMsg = 'Signed in as a Weaver: switch to a member account to save these answers.'; rerender(); return; }
  if (S.submitting) return;
  S.submitting = true;
  S.formErr = null;
  let res;
  try {
    res = await api.post(`/members/${id}/assessments`, buildSubmission(), { allow: [422] });
  } catch (err) {
    S.submitting = false;
    failed(err);
    return;
  }
  S.submitting = false;
  if (res.status === 422) {
    const first = res.data.errors[0];
    S.formErr = first;
    go(screenFor(first.field));
    return;
  }
  S.selfScores = { ...res.data.scores, submitted_at: res.data.submitted_at, kind: res.data.kind };
  if (res.data.kind === 'check_in') S.checkinDone = true;
  // B2: "Here's what we heard" follows whenever she wrote anything in her own words.
  S.heard = res.data.heard;
  S.heardEditing = null;
  if (Object.keys(res.data.heard?.free_text || {}).length) {
    await loadHeard();
    go('heard');
  } else afterHeard();
}

/** After the heard step: the intake goes on to diagnostics, a check-in straight to results. */
export function afterHeard() {
  if (S.selfScores?.kind === 'check_in') seeResults();
  else go('connect');
}

export function seeResults() {
  go('analyzing');
  setTimeout(() => { if (S.screen === 'analyzing') go('results'); }, 1200);
}

/* ---------- B2: "Here's what we heard" ---------- */
export const HEARD_CATEGORY = {
  schedule_preference: 'Schedule', activity_like: 'Likes', activity_dislike: 'Dislikes',
  limitation_note: 'Limitation', motivation: 'Motivation', support_preference: 'Support', other: 'Other',
};
export const HEARD_FIELD = {
  tell_me_more: 'Tell me more', pain_description: 'Pain description',
  other_goal: 'Your goal', in_your_own_words: 'In your own words',
};

export async function loadHeard() {
  const id = memberId();
  if (!id) return;
  try { S.heardItems = (await api.get(`/members/${id}/heard`)).items; } catch (err) { failed(err); }
}

async function heardAction(prefId, run) {
  const id = memberId();
  if (!id) return;
  try {
    const res = await run(`/members/${id}/heard/${prefId}`);
    if (res.status === 422) { S.formErr = res.data.errors[0]; rerender(); return; }
    S.formErr = null;
    S.heardEditing = null;
    await loadHeard();
    rerender();
  } catch (err) { failed(err); }
}

export const heardConfirm = prefId => heardAction(prefId, url => api.post(`${url}/confirm`));
export const heardRemove = prefId => heardAction(prefId, url => api.post(`${url}/remove`));
export const heardSave = (prefId, statement) =>
  heardAction(prefId, url => api.request('PATCH', url, { statement }, { allow: [422] }));
export function heardEdit(prefId) { S.heardEditing = prefId; S.formErr = null; rerender(); }

/* ---------- B2: suggested focus and strand priorities ---------- */
const STRANDS = ['move', 'mend', 'mind', 'maint'];

/** Load the API's suggested focus, then open Confirm goals. */
export async function openConfirmGoals() {
  await ensureSignedIn();
  const id = memberId();
  if (id) {
    try {
      const f = await api.get(`/members/${id}/focus`);
      const suggested = f.suggested.map(r => r.strand);
      S.focus = {
        suggested: f.suggested,
        confirmed: f.confirmed.focus,
        pick: [...(f.confirmed.focus || suggested)],
        priorities: f.confirmed.priorities
          || [...(f.confirmed.focus || suggested), ...STRANDS.filter(k => !(f.confirmed.focus || suggested).includes(k))],
      };
    } catch (err) { failed(err); return; }
  }
  go('confirmGoals');
}

export function focusToggle(k) {
  const p = S.focus.pick, i = p.indexOf(k);
  if (i > -1) p.splice(i, 1); else p.push(k);
  rerender();
}

export async function confirmFocus(strands) {
  const id = memberId();
  if (!id || !strands.length) return;
  try {
    const res = await api.request('PUT', `/members/${id}/focus`, { focus: strands }, { allow: [422] });
    if (res.status === 422) { toast(res.data.errors[0].message); return; }
    S.focus.confirmed = res.data.focus;
    S.focus.pick = [...res.data.focus];
    toast('Focus confirmed');
    rerender();
  } catch (err) { failed(err); }
}

export function movePriority(i, d) {
  const p = S.focus.priorities, j = i + d;
  if (j < 0 || j >= p.length) return;
  [p[i], p[j]] = [p[j], p[i]];
  rerender();
}

/** Save her ordering of all four strands, then build the plan. */
export async function buildPlan() {
  const id = memberId();
  if (id && S.focus) {
    try {
      const res = await api.request('PUT', `/members/${id}/priorities`, { priorities: S.focus.priorities }, { allow: [422] });
      if (res.status === 422) { toast(res.data.errors[0].message); return; }
    } catch (err) { failed(err); return; }
  }
  go('planBuilt');
}

/** Inline error for a field, when the last submit named it. */
export function fieldError(...fields) {
  const e = S.formErr;
  return e && fields.includes(e.field)
    ? `<p class="xs" role="alert" style="color:var(--bad,#c0392b);margin:8px 0 0">${e.message}</p>`
    : '';
}

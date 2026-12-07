/* ---------- Demo members: the adaptive intake ----------
 * Diane and Leah both start with "What brought you in?", then answer the original 18 strand
 * questions (same options and values, so self-reported scores stay consistent), then Goals,
 * an optional Why, and a plain check-in question. Branches add a follow-up right after the
 * answer that triggers them. Each branch is defined in BRANCHES below: the answer that
 * triggers it, the follow-up it adds, and the plan detail it can produce.
 * The strand colors are quiet progress cues; the strand names appear only at the reveal,
 * where each strand shows one concrete outcome with "Why this is here" linking to the
 * answer that produced it. Every answer can be reviewed and edited, and the plan follows.
 * Skipped answers leave the strand untracked and nothing to claim later.
 * Members, coaches, fixtures and times are fictional.
 */
import './diane-intake.css';
import { I, PIL, PMARK, WORD } from '../lib/icons.js';
import { S } from '../lib/state.js';
import { GOALS, INTAKE } from '../lib/data.js';
import { closeSheet, esc, go, openSheet, rerender, toast, view } from '../lib/core.js';
import { SCR } from './registry.js';
import { plaitMark, renderControls, save } from './diane.js';

const STRAND = { move: 'Move', mend: 'Mend', mind: 'Mind', maint: 'Maintain' };
const has = (t, re) => re.test((t || '').toLowerCase());

/* ---------- the members (fictional fixtures) ---------- */
export const MEMBERS = {
  diane: {
    name: 'Diane', date: 'Mon, Sep 28', at: '2026-09-28T09:40:00',
    profile: { name: 'Diane', age: '52', gender: 'Woman', area: 'Preston Hollow, Dallas', wear: 'Oura Ring' },
    midlife: 'Mostly the sleep. My doctor said it could be part of perimenopause.',
    brought: 'I want to try strength. I just don’t know where to start. And I keep waking up around three.',
    fixture: {
      ans: { days: 45, strength: 1, cardio: 3, pain: 95, wake: 2, recov: 45, mob: 60, know: 2, stress: 4, hard: 30, practice: 55, conf: 2, sleep: 55, nutri: 3, water: 60, routine: 3, energy: 2, social: 3 },
      follow: { easier: 'I’d want someone to show me the equipment. Afternoons work, around my Pilates and Saturday walk.', night: 'I wake up around three, sweaty, and can’t get back to sleep.' },
      keepNight: true, goals: ['strength', 'sleep', 'health'], checkin: 'later',
    },
  },
  leah: {
    name: 'Leah', date: 'Mon, Oct 19', at: '2026-10-19T20:15:00',
    profile: { name: 'Leah', age: '34', gender: 'Woman', area: 'Lakewood, Dallas', wear: 'Apple Watch' },
    brought: 'I used to lift three mornings a week. Right now Saturday is the only time I can count on. I want to lift again without chasing my old numbers.',
    fixture: {
      ans: { days: 10, strength: 4, cardio: 2, pain: 95, wake: 3, recov: 15, mob: 90, know: 4, stress: 4, hard: 90, practice: 20, conf: 4, sleep: 55, nutri: 3, water: 60, routine: 2, energy: 2, social: 3 },
      follow: { keep: 'I like training on my own. I’d do one session with a coach to get settled, then I want to decide how I progress.', window: 'Saturday 10 to 11:30 is free. Weeknights vary. I want to keep my Sunday stroller walk at 9.' },
      goals: ['strength', 'health'], checkin: 'later', hidePRs: true,
    },
  },
};

// Club locations in the fixture. A booking area is "supported" only if a club is there.
export const CLUBS = { 'Preston Hollow, Dallas': 'Plait Preston Hollow', 'Lakewood, Dallas': 'Plait Lakewood' };
const AREAS = ['Preston Hollow, Dallas', 'Lakewood, Dallas', 'Uptown, Dallas'];
export const bookingArea = x => { const a = x?.profile?.area; return a ? { area: a, club: CLUBS[a] || null } : null; };

/* ---------- branches: trigger → follow-up → what it can produce ---------- */
export const BRANCHES = [
  { id: 'new-strength', after: 'strength', strand: 'move', test: x => x.ans.strength != null && x.ans.strength <= 2,
    trigger: 'Strength familiarity answered 1–2 (Beginner)', follow: { id: 'easier', q: 'What would make your first session feel easier?' },
    produces: 'A coached introduction with Elena (afternoon, from the coach-approved schedule) that starts with an equipment walkthrough; the preference shows in What to expect.' },
  { id: 'return-lifter', after: 'strength', strand: 'move', test: x => x.ans.strength != null && x.ans.strength >= 4 && has(x.brought, /used to|again|back/),
    trigger: 'Strength familiarity 4–5 and “used to lift” in what brought her in', follow: { id: 'keep', q: 'What do you want to keep from how you used to train, and what would you like to change?' },
    produces: 'One settling-in session with Simone, then self-directed progress; previous PRs hidden from her default view.' },
  { id: 'midlife', after: 'brought', strand: 'mend', test: x => +x.profile?.age >= 45 && has(x.brought, /doctor|scan|bone|menopause/),
    trigger: 'Age 45+ and a doctor or scan mentioned in what brought her in', follow: { id: 'midlife', q: 'Is there anything about midlife health you’d like Plait to keep in mind? Optional.' },
    produces: 'A private context line in her own words, kept apart from her profile basics.' },
  { id: 'waking-tired', after: 'wake', strand: 'mend', test: x => x.ans.wake != null && x.ans.wake <= 2,
    trigger: 'How recovered on waking answered 1–2', follow: { id: 'night', q: 'What have you noticed at night?' },
    produces: 'An optional private note in her own words, dated, that a later call can link back to.' },
  { id: 'one-window', after: 'days', strand: 'maint', test: x => x.ans.days != null && x.ans.days <= 45 && has(x.brought, /only time|count on|saturday|sunday/),
    trigger: 'Training 0–2 days now and one reliable window named in what brought her in', follow: { id: 'window', q: 'Which window can you count on each week?' },
    produces: 'A session proposal inside that window (Saturday 10:30 with Simone).' },
];
const FOLLOW = Object.fromEntries(BRANCHES.map(b => [b.follow.id, b]));

/* ---------- steps ---------- */
function steps(x) {
  const out = [
    { id: 'p-name', kind: 'basic', strand: 'basic', q: 'What should I call you?', field: 'name' },
    { id: 'p-age', kind: 'basic', strand: 'basic', q: 'How old are you?', field: 'age', num: true },
    { id: 'p-gender', kind: 'gender', strand: 'basic', q: 'Gender, if you’d like to share it', field: 'gender' },
    { id: 'p-area', kind: 'area', strand: 'basic', q: 'Where do you want to look for sessions?', field: 'area' },
    { id: 'p-wear', kind: 'wear', strand: 'basic', q: 'Do you wear anything that tracks your sleep? Optional', field: 'wear' },
    { id: 'brought', kind: 'text', strand: 'move', q: x.profile?.name ? `Hi, ${x.profile.name}. What brought you in?` : 'What brought you in?' }];
  BRANCHES.filter(b => b.after === 'brought' && b.test(x)).forEach(b => out.push({ id: b.follow.id, kind: 'text', strand: b.strand, q: b.follow.q, branch: b.id }));
  INTAKE.forEach(q => {
    out.push({ id: q.id, kind: q.type, strand: q.p, q: q.q, hint: q.hint, src: q });
    BRANCHES.filter(b => b.after === q.id && b.test(x)).forEach(b => out.push({ id: b.follow.id, kind: 'text', strand: b.strand, q: b.follow.q, branch: b.id }));
  });
  out.push({ id: 'goals', kind: 'goals', strand: 'maint', q: 'What do you want from Plait?' });
  out.push({ id: 'why', kind: 'text', strand: 'mind', q: 'Your why, in your own words. Optional.' });
  out.push({ id: 'checkin', kind: 'checkin', strand: 'mind', q: 'Would a weekly check-in help?' });
  return out;
}
const member = x => MEMBERS[x.member] || MEMBERS.diane;
function answered(x, s) {
  if (s.field) return !!x.profile?.[s.field];
  if (s.id === 'brought') return !!x.brought;
  if (s.kind === 'text') return !!(s.id === 'why' ? x.why : x.follow[s.id]);
  if (s.kind === 'goals') return x.goals.length > 0;
  if (s.kind === 'checkin') return !!x.checkin;
  return x.ans[s.id] != null;
}

/* ---------- what the answers produce ---------- */
function derive(x) {
  const f = x.follow, now = `${f.easier || ''} ${f.window || ''}`; // times she can do now, not how she used to train
  const a = { morning: has(now, /morning/), afternoon: has(now, /afternoon/), evening: has(now, /evening/), saturday: has(f.window, /saturday/) || has(x.brought, /saturday is the only|only time i can count on|saturday is .*count on/) }; // a training window, not a routine she mentions
  x.avail = Object.values(a).some(Boolean) ? a : null;
  x.routine = [];
  const said = `${x.brought || ''} ${f.easier || ''}`;
  if (has(said, /pilates/)) x.routine.push({ id: 'pilates', name: 'Reformer Pilates', when: 'Mon · Wed · 8 AM', from: 'brought' });
  if (has(said, /walk/) && x.member !== 'leah') x.routine.push({ id: 'walk', name: 'Walk with friends', when: 'Sat · 9 AM', from: 'brought' });
  if (has(f.window, /stroller|sunday/)) x.routine.push({ id: 'stroller', name: 'Stroller walk', when: 'Sun · 9 AM · attendance not tracked', from: 'window' });
  // Fields the rest of Diane's demo reads.
  x.words = { brought: x.brought, easier: f.easier, extra: f.night, when: f.easier || f.window };
  x.recap = [];
  if (has(x.brought, /lift|strength|weights?/)) x.recap.push({ id: 'strength', text: x.member === 'leah' ? 'Lift again on her own terms' : 'Start strength with a coach', from: 'brought' });
  if (has(f.easier, /equipment|set ?up|show me/)) x.recap.push({ id: 'setup', text: 'Wants a setup walkthrough', from: 'easier' });
  x.sleep = f.night && x.keepNight ? { text: f.night, at: member(x).at } : null;
  x.hidePRs = x.member === 'leah' && has(f.keep, /decide|own terms|old numbers|my own/) || (x.member === 'leah' && has(x.brought, /old numbers/));
  x.proposal = proposal(x);
  return x;
}
function proposal(x) {
  if (x.member === 'leah') {
    const fits = x.avail?.saturday;
    return fits ? { coach: 'Simone', title: 'Return to Strength with Simone', when: 'Sat, Oct 24 · 10:30 AM', mins: 30, cost: 'Included', note: 'Simone checks in about your goals and preferences before you agree on a plan.', fits: true }
      : { coach: 'Simone', title: 'Return to Strength with Simone', when: null, fits: false, note: 'Simone coaches Saturday mornings, which you didn’t list as a window. Tell Plait a time that works.' };
  }
  const fits = !x.avail || x.avail.afternoon;
  return fits ? { coach: 'Elena', title: 'Strength with Elena', when: 'Tue, Sep 29 · 2:00 PM', mins: 30, cost: 'Included', note: x.recap.some(r => r.id === 'setup') ? 'Starts with an equipment walkthrough, as you asked.' : 'A coached introduction for new lifters.', fits: true }
    : { coach: 'Elena', title: 'Strength with Elena', when: null, fits: false, note: 'Elena’s introductions are weekday afternoons, which don’t match the times you gave.' };
}
function whyLine(x) {
  if (x.member === 'leah') return x.avail?.saturday && x.follow.keep ? 'Saturday is your reliable window, and you asked to ease back into lifting on your own terms.' : x.avail?.saturday ? 'Saturday is your reliable window.' : 'Tell Plait when you can reliably train and your plan will fill in.';
  return x.follow.easier && x.avail?.afternoon ? 'You wanted help getting started, and afternoons work for you.' : x.follow.easier ? 'You wanted help getting started.' : 'You came in to start lifting.';
}
// Self-reported strand scores from the standard questions only, same mapping as the assessment.
function strandScore(x, k) {
  const qs = INTAKE.filter(q => q.p === k); let tot = 0, n = 0;
  qs.forEach(q => { let v = x.ans[q.id]; if (v == null) return; if (q.type === 'scale') v = q.rev ? (5 - v) * 25 : (v - 1) * 25; tot += v; n++; });
  return n ? { v: Math.round(tot / n), n, of: qs.length } : null;
}

/* ---------- state ---------- */
function blank(m = 'diane') { return { member: m, pos: 'p-name', profile: {}, brought: '', ans: {}, follow: {}, skipped: {}, goals: [], why: '', checkin: null, keepNight: false, done: false, hist: [], via: {}, choice: null }; }
export function intakeFixture(m = 'diane') {
  const x = blank(m), fx = member(x).fixture;
  x.profile = { ...member(x).profile }; if (member(x).midlife) x.follow.midlife = member(x).midlife;
  x.brought = member(x).brought; Object.assign(x.ans, fx.ans); Object.assign(x.follow, fx.follow);
  x.keepNight = !!fx.keepNight; x.goals = [...fx.goals]; x.checkin = fx.checkin; x.done = true; x.pos = 'reveal'; x.choice = m === 'diane' ? 'elena' : 'simone'; x.fixture = true;
  return derive(x);
}
const it = () => S.dd.intake;
function snap() { const x = it(); const { hist, ...rest } = x; x.hist.push(JSON.stringify(rest)); if (x.hist.length > 60) x.hist.shift(); }
function paint() { save(); rerender(); renderControls(); }
function advance(x) {
  derive(x);
  const list = steps(x), i = list.findIndex(s => s.id === x.pos);
  x.pos = list[i + 1]?.id || 'reveal-ready';
}

/* ---------- answering ---------- */
export function diAnswer(v) {
  const x = it(), s = steps(x).find(y => y.id === x.pos); if (!s) return;
  snap(); delete x.skipped[s.id];
  if (s.kind === 'choice' || s.kind === 'scale') x.ans[s.id] = v;
  advance(x); paint();
}
export function diBasic(v) {
  const x = it(), s = steps(x).find(y => y.id === x.pos); if (!s || !s.field) return;
  const input = document.getElementById('di-input');
  v = (v ?? input?.value ?? '').trim();
  if (!v) { input?.focus(); return; }
  if (s.num && !/^\d{2,3}$/.test(v)) { toast('Enter your age as a number'); return; }
  snap(); x.profile = { ...x.profile, [s.field]: v }; delete x.skipped[s.id]; advance(x); paint();
}
export function diSend(text) {
  const x = it(), s = steps(x).find(y => y.id === x.pos); if (!s) return;
  if (s.field) { diBasic(text); return; }
  if (s.kind !== 'text') return;
  const input = document.getElementById('di-input');
  text = (text ?? input?.value ?? '').trim();
  if (!text) { input?.focus(); return; }
  snap(); delete x.skipped[s.id]; x.via[s.id] = x.voice ? 'voice' : 'text'; x.voice = false;
  if (s.id === 'brought') x.brought = text; else if (s.id === 'why') x.why = text; else x.follow[s.id] = text;
  if (s.id === 'night') { derive(x); x.ask = 'night'; paint(); return; } // ask before keeping it
  advance(x); paint();
}
export function diKeepNight(yes) { const x = it(); if (x.ask !== 'night') return; snap(); x.keepNight = yes; x.ask = null; advance(x); paint(); }
export function diVoice() {
  const x = it(), s = steps(x).find(y => y.id === x.pos); if (!s || s.kind !== 'text' || x.rec) return;
  const line = suggestFor(x, s); if (!line) return;
  x.rec = true; paint();
  setTimeout(() => { if (S.dd?.intake !== x) return; x.rec = false; x.voice = true; diSend(line); }, 900);
}
export function diSkip() {
  const x = it(), s = steps(x).find(y => y.id === x.pos); if (!s) return;
  snap(); x.skipped[s.id] = true;
  if (s.field) x.profile = { ...x.profile, [s.field]: '' };
  if (s.kind === 'choice' || s.kind === 'scale') delete x.ans[s.id]; else if (s.id === 'night') { delete x.follow.night; x.keepNight = false; }
  advance(x); paint();
}
export function diGoal(id) { const x = it(), i = x.goals.indexOf(id); if (i > -1) x.goals.splice(i, 1); else if (x.goals.length < 4) x.goals.push(id); else toast('Choose up to 4 goals'); paint(); }
export function diGoalsNext() { const x = it(); if (x.pos !== 'goals') return; snap(); advance(x); paint(); }
export function diCheckin(weekly) { const x = it(); if (x.pos !== 'checkin') return; snap(); x.checkin = weekly ? 'weekly' : 'later'; advance(x); paint(); }
export function diBack() {
  const x = it(); if (!x?.hist.length) { if (x && x.pos === 'p-name') { go('dentry'); save(); } return; }
  const prev = JSON.parse(x.hist.pop()); Object.assign(x, prev, { hist: x.hist });
  if (S.screen === 'dstart') go('dintake');
  paint();
}
// Presenter: after showing a live branch, fill the rest from the member's labeled fixture.
export function diFillRest() {
  const x = it(); if (!x || x.done) return;
  snap();
  const fx = member(x).fixture;
  Object.entries(member(x).profile).forEach(([k, v]) => { if (!x.profile[k] && !x.skipped['p-' + k]) x.profile[k] = v; });
  if (!x.brought) x.brought = member(x).brought;
  derive(x); if (!x.follow.midlife && !x.skipped.midlife && member(x).midlife && steps(x).some(y => y.id === 'midlife')) x.follow.midlife = member(x).midlife;
  Object.entries(fx.ans).forEach(([k, v]) => { if (x.ans[k] == null && !x.skipped[k]) x.ans[k] = v; });
  derive(x);
  steps(x).filter(s => s.branch).forEach(s => { if (!x.follow[s.id] && !x.skipped[s.id]) x.follow[s.id] = fx.follow[s.id] || ''; });
  if (x.follow.night && !x.skipped.night) x.keepNight = x.keepNight || !!fx.keepNight;
  if (!x.goals.length) x.goals = [...fx.goals];
  if (!x.checkin) x.checkin = fx.checkin;
  x.ask = null; derive(x); x.pos = 'reveal-ready'; paint();
}
const suggestFor = (x, s) => s.field ? member(x).profile[s.field] || '' : s.id === 'brought' ? member(x).brought : s.id === 'midlife' ? member(x).midlife || '' : s.id === 'why' ? '' : member(x).fixture.follow[s.id] || '';

// The final tap: the four colors come together once, then the starting Plait.
export function diReveal() {
  const x = it(); if (x.pos !== 'reveal-ready') return;
  snap(); x.done = true; x.pos = 'reveal'; x.choice = x.choice || null; derive(x); save();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, bar = document.querySelector('.di-progress');
  if (reduce || !bar) { go('dstart'); view().scrollTop = 0; renderControls(); return; }
  const host = document.getElementById('scr'), hr = host.getBoundingClientRect(), segs = [...bar.children].map(s => s.getBoundingClientRect());
  const el = document.createElement('div'); el.className = 'di-weave'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = ['move', 'mend', 'mind', 'maint'].map((k, n) => { const s = segs[n], left = s.left - hr.left, top = s.top - hr.top; return `<i style="--c:var(--${k});left:${left}px;top:${top}px;width:${s.width}px;--tx:${hr.width / 2 - left - s.width / 2}px;--ty:${hr.height * 0.2 - top}px;--n:${n}"></i>`; }).join('');
  host.append(el); document.querySelector('.di-q')?.classList.add('leaving');
  setTimeout(() => { go('dstart'); view().scrollTop = 0; renderControls(); el.classList.add('out'); setTimeout(() => el.remove(), 260); }, 620);
}

/* ---------- review and edit any answer ---------- */
function answerText(x, id) {
  const s = steps(x).find(y => y.id === id) || { id, kind: 'text' };
  if (id === 'brought') return x.brought; if (id === 'why') return x.why;
  if (s.kind === 'text') return x.follow[id];
  if (s.kind === 'goals') return x.goals.map(g => GOALS.find(z => z[0] === g)?.[1]).join(' · ');
  const q = INTAKE.find(y => y.id === id), v = x.ans[id]; if (v == null) return '';
  return q.type === 'scale' ? `${v} of 5 (${q.lo} → ${q.hi})` : q.o.find(o => o.v === v)?.t;
}
export function diWhy(id) {
  const x = it(), s = steps(x).find(y => y.id === id) || { id, q: FOLLOW[id]?.follow.q || 'Your answer', kind: 'text' };
  const a = answerText(x, id), b = s.branch && BRANCHES.find(z => z.id === s.branch);
  openSheet(`<div class="di-edit"><span class="lbl">Why this is here</span><p class="sm muted" style="margin:6px 0 4px">${esc(s.q)}</p>
    <p class="sm" style="margin:0 0 6px">${a ? `“${esc(a)}”` : '<i>Skipped</i>'}</p>
    ${b ? `<p class="xs muted" style="margin:0 0 10px">Follow-up asked because: ${esc(b.trigger.toLowerCase())}.</p>` : ''}
    <button class="btn" onclick="diEdit('${id}')">Edit this answer</button><button class="btn ghost" style="margin-top:8px" onclick="closeSheet()">Done</button></div>`);
}
export function diEdit(id) {
  const x = it(), s = steps(x).find(y => y.id === id) || { id, kind: 'text', q: FOLLOW[id]?.follow.q || '' };
  if (s.kind === 'choice' || s.kind === 'scale') {
    const q = s.src, opts = q.type === 'choice' ? q.o.map(o => [o.v, o.t]) : [1, 2, 3, 4, 5].map(n => [n, `${n}${n === 1 ? ` · ${q.lo}` : n === 5 ? ` · ${q.hi}` : ''}`]);
    openSheet(`<div class="di-edit"><span class="lbl">Edit</span><p class="sm" style="margin:6px 0 10px">${esc(q.q)}</p><div class="di-opts">${opts.map(([v, t]) => `<button class="opt ${x.ans[id] === v ? 'on' : ''}" onclick="diEditPick('${id}',${v})">${esc(t)}</button>`).join('')}</div>
      <button class="btn ghost" style="margin-top:10px" onclick="diEditPick('${id}',null)">Skip this question</button></div>`);
    return;
  }
  const v = id === 'brought' ? x.brought : id === 'why' ? x.why : x.follow[id] || '';
  openSheet(`<div class="di-edit"><span class="lbl">Edit your answer</span><p class="sm muted" style="margin:6px 0 0">${esc(s.q)}</p>
    <textarea id="di-ans" class="di-editin" rows="3">${esc(v)}</textarea>
    ${id === 'night' ? `<label class="di-keep"><input type="checkbox" id="di-keep" ${x.keepNight ? 'checked' : ''}> Save it as a private note</label>` : ''}
    <button class="btn" style="margin-top:12px" onclick="diEditSave('${id}')">Save</button><button class="btn ghost" style="margin-top:8px" onclick="closeSheet()">Cancel</button></div>`);
  setTimeout(() => document.getElementById('di-ans')?.focus(), 0);
}
export function diEditPick(id, v) { const x = it(); snap(); if (v == null) { delete x.ans[id]; x.skipped[id] = true; } else { x.ans[id] = v; delete x.skipped[id]; } derive(x); closeSheet(); paint(); }
export function diEditSave(id) {
  const x = it(), v = document.getElementById('di-ans')?.value.trim() || '';
  snap();
  if (id === 'brought') x.brought = v; else if (id === 'why') x.why = v; else if (v) x.follow[id] = v; else { delete x.follow[id]; x.skipped[id] = true; }
  if (id === 'night') x.keepNight = !!v && !!document.getElementById('di-keep')?.checked;
  derive(x); closeSheet(); paint();
}
export function diSource(k) {
  const id = { 'a-brought': 'brought', 'a-easier': 'easier', 'a-when': 'easier', 'a-extra': 'night' }[k] || k;
  go('dstart'); save(); setTimeout(() => diWhy(id), 80);
}
// Profile basics, editable later (Profile → About you). Changing the area changes where Book looks.
export function diEditBasics() {
  const x = it(), p = x.profile || {};
  openSheet(`<div class="di-edit"><span class="lbl">About you</span>
    <label class="field" style="margin-top:10px"><span>Preferred name</span><input id="db-name" value="${esc(p.name || '')}"></label>
    <label class="field"><span>Age</span><input id="db-age" inputmode="numeric" value="${esc(p.age || '')}"></label>
    <label class="field"><span>Gender · optional</span><select id="db-gender">${['', 'Woman', 'Man', 'Nonbinary'].map(g => `<option ${p.gender === g ? 'selected' : ''} value="${g}">${g || 'Prefer not to say'}</option>`).join('')}</select></label>
    <label class="field"><span>Where you look for sessions</span><select id="db-area">${['', ...AREAS].map(a => `<option ${p.area === a ? 'selected' : ''} value="${a}">${a || 'Not set'}</option>`).join('')}</select></label>
    <button class="btn" style="margin-top:12px" onclick="diSaveBasics()">Save</button><button class="btn ghost" style="margin-top:8px" onclick="closeSheet()">Cancel</button></div>`);
  setTimeout(() => document.getElementById('db-name')?.focus({ preventScroll: true }), 0);
}
export function diSaveBasics() {
  const x = it(), v = id => document.getElementById(id)?.value.trim() || '';
  const age = v('db-age');
  if (age && !/^\d{2,3}$/.test(age)) { const f = document.getElementById('db-age').closest('.field'); f.setAttribute('aria-invalid', 'true'); f.querySelector('.field-err') || f.insertAdjacentHTML('beforeend', '<span class="field-err" role="alert">Enter your age as a number.</span>'); return; }
  x.profile = { ...x.profile, name: v('db-name') || x.profile?.name || '', age, gender: v('db-gender'), area: v('db-area') };
  if (x.member !== 'leah' && x.profile.name) S.user.first = x.profile.name;
  derive(x); closeSheet(); paint();
}
export function diChoose(yes) { const x = it(); if (yes && !x.proposal?.fits) return; x.choice = yes ? (x.member === 'leah' ? 'simone' : 'elena') : null; paint(); }

/* ---------- the question screen ---------- */
function progress(x) {
  const list = steps(x).filter(s => !['goals', 'why', 'checkin'].includes(s.id) && s.strand !== 'basic');
  return `<div class="di-progress" role="progressbar" aria-label="Getting started">${['move', 'mend', 'mind', 'maint'].map(k => {
    const mine = list.filter(s => s.strand === k), done = mine.filter(s => answered(x, s)).length, skip = mine.some(s => x.skipped[s.id]);
    return `<i style="--c:var(--${k});--p:${mine.length ? done / mine.length : 0}" class="${skip && !done ? 'skip' : ''}"><b></b></i>`; }).join('')}</div>`;
}
function input(x, s) {
  if (s.kind === 'choice') return `<div class="di-opts" role="radiogroup" aria-labelledby="di-q">${s.src.o.map(o => `<button class="opt ${x.ans[s.id] === o.v ? 'on' : ''}" role="radio" aria-checked="${x.ans[s.id] === o.v}" onclick="diAnswer(${o.v})">${esc(o.t)}</button>`).join('')}</div><button class="link di-skip" onclick="diSkip()">Skip this one</button>`;
  if (s.kind === 'scale') return `<div class="scale">${[1, 2, 3, 4, 5].map(n => `<button class="${x.ans[s.id] === n ? 'on' : ''}" onclick="diAnswer(${n})">${n}</button>`).join('')}</div><div class="between xs dim" style="margin-top:8px"><span>${s.src.lo}</span><span>${s.src.hi}</span></div><button class="link di-skip" onclick="diSkip()">Skip this one</button>`;
  if (s.kind === 'gender') return `<div class="di-opts">${['Woman', 'Man', 'Nonbinary'].map(g => `<button class="opt ${x.profile.gender === g ? 'on' : ''}" onclick="diBasic('${g}')">${g}</button>`).join('')}</div><button class="link di-skip" onclick="diSkip()">Prefer not to say</button>`;
  if (s.kind === 'wear') return `<p class="sm muted" style="margin:-12px 0 14px">Nothing connects now. Plait asks before importing anything.</p><div class="di-opts">${['Oura Ring', 'Apple Watch', 'Whoop', 'None'].map(g => `<button class="opt ${x.profile.wear === g ? 'on' : ''}" onclick="diBasic('${g}')">${g}</button>`).join('')}</div><button class="link di-skip" onclick="diSkip()">Skip</button>`;
  if (s.kind === 'area') return `<p class="sm muted" style="margin:-12px 0 14px">We’ll show sessions near there. We don’t ask for your address or use your location.</p><div class="di-opts">${AREAS.map(a => `<button class="opt ${x.profile.area === a ? 'on' : ''}" onclick="diBasic('${a}')">${a}${CLUBS[a] ? ` <span class="xs muted">· ${CLUBS[a]}</span>` : ''}</button>`).join('')}</div><button class="link di-skip" onclick="diSkip()">Skip for now</button>`;
  if (s.kind === 'goals') return `<div class="chips">${GOALS.map(([id, t]) => `<button class="chip ${x.goals.includes(id) ? 'on' : ''}" onclick="diGoal('${id}')">${x.goals.includes(id) ? I('check', 14) : ''}${t}</button>`).join('')}</div><button class="btn" style="margin-top:18px" onclick="diGoalsNext()">${x.goals.length ? 'Next' : 'Skip for now'}</button>`;
  if (s.kind === 'checkin') return `<p class="sm muted" style="margin:-10px 0 14px">I can text you to plan your week. Only if you want one.</p><div class="row" style="gap:8px"><button class="btn sm" onclick="diCheckin(false)">Not right now</button><button class="btn sm ghost" onclick="diCheckin(true)">Sundays at 6 PM</button></div>`;
  return '';
}
function intakeScreen() {
  const x = it(); if (!x) return '';
  if (x.pos === 'reveal-ready') return `<div class="di-q" style="--c:var(--move)"><header class="di-head"><button class="iconbtn" onclick="diBack()" aria-label="Back">${I('back', 20)}</button>${progress(x)}</header>
    <div class="di-body"><div class="di-who">${plaitMark(26)}<span>Plait</span></div><h1 class="di-question">That’s everything I need.</h1><button class="btn" onclick="diReveal()">See my starting Plait</button></div></div>`;
  const list = steps(x), s = list.find(y => y.id === x.pos) || list[0], line = s.kind === 'text' || s.kind === 'basic' ? suggestFor(x, s) : '';
  const n = list.indexOf(s) + 1;
  const ask = x.ask === 'night' ? `<div class="dn-row diane"><div class="dn-bub diane">${esc(x.follow.night)}</div></div><div class="di-follow"><p>Want me to save that as a private note so we can pick it up later?</p><div class="row" style="gap:8px"><button class="btn sm" onclick="diKeepNight(true)">Save privately</button><button class="btn sm ghost" onclick="diKeepNight(false)">Don’t save</button></div></div>` : '';
  return `<div class="di-q" style="--c:${s.strand === 'basic' ? 'var(--s2)' : `var(--${s.strand})`}">
   <header class="di-head"><button class="iconbtn" onclick="diBack()" aria-label="Back">${I('back', 20)}</button>${progress(x)}<span class="xs dim di-count">${n} of ${list.length}</span></header>
   <div class="di-body" aria-live="polite">
    <div class="di-who">${plaitMark(26)}<span>${s.branch ? 'Plait · follow-up' : 'Plait'}</span></div>
    <h1 class="di-question" id="di-q">${esc(s.q)}</h1>${s.hint ? `<p class="muted sm" style="margin:-12px 0 18px">${esc(s.hint)}</p>` : ''}
    ${ask || input(x, s)}
   </div>
   ${(s.kind === 'text' || s.kind === 'basic') && !x.ask ? `<div class="dn-compose di-compose">
    ${line ? `<button class="dn-suggest" onclick="diSend(this.dataset.t)" data-t="${esc(line)}"><span>Suggested reply</span>${esc(line)}</button>` : ''}
    ${x.rec ? '<div class="dn-rec"><i></i>Recording voice note…</div>' : `<div class="dn-field"><input id="di-input" ${s.num ? 'inputmode="numeric"' : ''} placeholder="${s.kind === 'basic' ? 'Type your answer' : 'Answer in your own words'}" aria-labelledby="di-q" onkeydown="if(event.key==='Enter')diSend()"><button class="dn-mic" onclick="diVoice()" ${line ? '' : 'disabled'} aria-label="Answer with a voice note">${I('mic', 20)}</button><button class="dn-send" onclick="diSend()" aria-label="Send">${I('send', 18)}</button></div>`}
    ${s.id === 'p-name' ? '' : `<button class="link di-skip" onclick="diSkip()">${s.id === 'why' || s.id === 'midlife' ? 'Skip, it’s optional' : 'Skip this one'}</button>`}</div>` : ''}
  </div>`;
}

/* ---------- Here's your starting Plait ---------- */
function outcome(x, k) {
  const p = x.proposal, f = x.follow, sc = strandScore(x, k);
  if (k === 'move') {
    if (!x.brought && x.ans.strength == null) return null;
    return { text: p.fits ? `${p.title} · ${p.when}${x.member === 'diane' && f.easier ? ' · equipment walkthrough first' : ''}` : p.note, why: f.easier ? 'easier' : f.keep ? 'keep' : 'brought' };
  }
  if (k === 'mend') {
    if (x.sleep) return { text: `Private note saved · “${x.sleep.text.length > 48 ? x.sleep.text.slice(0, 46) + '…' : x.sleep.text}”`, why: 'night' };
    if (x.ans.wake != null) return { text: `Waking recovery ${x.ans.wake} of 5 · self-reported`, why: 'wake' };
    return null;
  }
  if (k === 'mind') {
    if (x.hidePRs) return { text: 'Progress shows how sessions felt; previous PRs stay out of your default view', why: 'keep' };
    if (x.ans.conf != null) return { text: `Confidence reaching your goals: ${x.ans.conf} of 5 · intake answer`, why: 'conf' };
    return sc ? { text: `Mind · ${sc.v} self-reported`, why: 'stress' } : null;
  }
  const r = x.routine, av = x.avail;
  if (!r.length && !av) return null;
  const when = av ? [av.saturday && 'Saturday 10–11:30 AM', av.afternoon && 'Afternoons', av.morning && 'Mornings'].filter(Boolean).join(' · ') : '';
  return { text: [when, ...r.map(y => `${y.name} ${y.when}`)].filter(Boolean).join(' · '), why: f.window ? 'window' : f.easier ? 'easier' : 'brought' };
}
function startScreen() {
  const x = it(); if (!x) return '';
  const m = member(x), p = x.proposal, chosen = !!x.choice;
  return `<header class="topbar detail-header"><button class="iconbtn" onclick="${x.orig ? "go('confirmGoals')" : 'diBack()'}" aria-label="Back">${I('back', 20)}</button><span></span><span style="width:40px"></span></header>
  <div class="pad di-start">
   <span class="lbl">${m.name} · ${m.date}</span>
   <p class="h1 di-reveal-h">${x.orig ? 'My starting Plait' : 'Here’s your starting Plait'}</p>
   <div class="di-strands-list">${['move', 'mend', 'mind', 'maint'].map(k => { const o = outcome(x, k); return `<div class="di-strand ${o ? '' : 'quiet'}" id="di-${k}" style="--c:var(--${k})">
     <span class="ic" style="background:${PIL[k].c}">${I(k, 18)}</span>
     <div class="grow"><b>${STRAND[k]}</b><span>${o ? esc(o.text) : 'Not tracked yet'}</span>${x.orig ? (() => { const g = window.goalFor(x, k); return o || g ? `${g ? `<span class="di-goalcite">Goal #${g.n} · ${esc(g.label)}</span>` : ''}<button class="di-src" onclick="dnWhyGoal('${k}')">Why this is in your plan</button>` : ''; })() : o ? `<button class="di-src" onclick="diWhy('${o.why}')">Why this is here</button>` : ''}</div></div>`; }).join('')}</div>
   ${(() => { const b = bookingArea(x); return `<div class="card dn-list di-basics"><div class="dn-set"><span>Booking area</span><b>${b ? (b.club ? `Sessions near ${esc(b.area.split(',')[0])}` : `No club near ${esc(b.area.split(',')[0])} yet`) : 'Not set'}<br><button class="di-src" onclick="diEditBasics()">Edit</button></b></div></div>`; })()}
   <span class="lbl dn-gaplbl">Why this plan</span>
   <p class="sm di-plantext">${esc(whyLine(x))}</p>
   <div class="card di-coach"><div class="between"><span class="lbl">${chosen ? 'Booked' : 'Suggested'}</span>${chosen ? `<span class="pill">${I('check', 11)} Booked</span>` : ''}</div>
     <b class="dn-t">${p.title}</b><span class="xs muted">${p.fits ? `${p.when} · ${p.mins} min · ${p.cost}` : ''}</span><span class="xs muted" style="margin-top:4px">${esc(p.note)}</span></div>
   ${x.orig && x.scores ? `<div class="di-kinds"><div><span class="lbl">Your PLAIT profile · ${x.scores.overall} / 100</span><span>${['move', 'mend', 'mind', 'maint'].map(k => `${STRAND[k]} ${x.scores[k]}`).join(' · ')}</span></div>
     <div><span class="lbl">Updates as you go</span><span>Club DEXA and PNOE results and your check-ins move these.</span></div></div>` : ''}
   <div class="di-kinds" ${x.orig && x.scores ? 'hidden' : ''}><div><span class="lbl">Self-reported scores</span><span>${['move', 'mend', 'mind', 'maint'].map(k => { const s = strandScore(x, k); return `${STRAND[k]} ${s ? `${s.v}` : 'untracked'}`; }).join(' · ')}</span></div>
     <div><span class="lbl">Not scored yet</span><span>Club DEXA and PNOE results add to these when they exist.</span></div></div>
   <button class="btn" style="margin-top:18px" onclick="diFirst()">${x.member === 'leah' ? 'Review session' : 'See my first session'}</button>
   ${x.member === 'leah' ? `<button class="di-jump" onclick="lhOpen()"><span class="di-jumptag">Continue</span><b>Leah’s week · Oct 19 – 25</b><span class="xs">Home, her Saturday session, and progress</span></button>`
    : `<button class="di-jump" onclick="diFinish()"><span class="di-jumptag">Time jump</span><b>Four weeks later · Wed, Oct 21</b><span class="xs">Continue to Diane’s week 4</span></button>`}
  </div>`;
}
export function diFirst() {
  const x = it(), p = x.proposal, chosen = !!x.choice;
  openSheet(`<div class="dn-booksheet"><span class="lbl">${chosen ? 'Your first session' : 'Suggested session'}</span><p class="h2" style="margin:6px 0 10px">${p.title}</p>
    ${p.fits ? `<div class="card dn-list"><div class="dn-set"><span>When</span><b>${p.when}</b></div><div class="dn-set"><span>Coach</span><b>Your Weaver · ${p.coach}</b></div><div class="dn-set"><span>Length</span><b>${p.mins} minutes</b></div><div class="dn-set"><span>Cost</span><b>${p.cost} · $0 added</b></div><div class="dn-set"><span>Status</span><b>${chosen ? 'Booked' : 'Not booked'}</b></div></div>
      <p class="sm" style="margin:12px 2px 0">${esc(p.note)}</p>
      ${chosen ? '' : `<button class="btn" style="margin-top:14px" onclick="diChoose(true);diFirst()">Book this session</button>`}` : `<p class="sm dn-err">${esc(p.note)}</p>`}
    <button class="btn ghost" style="margin-top:8px" onclick="closeSheet()">${chosen ? 'Done' : 'Not now'}</button></div>`);
}
export function diFinish() {
  const d = S.dd, x = it(); if (!x?.done || x.member === 'leah') return;
  window.dnApplyIntake?.(); d.phase = 'wed'; window.dnAfterIntake?.();
}

/* ---------- entry ---------- */
function entryScreen() {
  return `<div class="fill welcome-page di-entry">
    <div class="di-lock"><img class="brand-ink" src="${PMARK}" style="height:92px" alt=""><img class="brand-ink" src="${WORD}" style="height:24px" alt="Plait"></div>
    <p class="muted di-tag">One plan built around you.</p>
    <button class="btn" onclick="dnStartIntake()">Get started</button>
    <button class="link di-explore" onclick="startDiane()">Explore with Diane</button>
    <p class="xs dim di-sample">Sample experience · fictional member and records</p>
  </div>`;
}
let splashed = false;
export function dnStartIntake() { if (S.dd?.member === 'leah') { S.dd.intake = blank('leah'); go('dintake'); save(); renderControls(); return; } window.startDiane({ intake: true }); }
export function dnRealSignup() { window.leaveDiane(); S.dd = null; go('welcome'); renderControls(); }
export function dnNewIntake(m = 'diane') { S.dd.intake = blank(m); S.dd.phase = m === 'leah' ? 'lonb' : 'onb'; go('dintake'); save(); renderControls(); }
export const intakeBlank = blank;
export const diDerive = derive;

SCR.dintake = intakeScreen;
SCR.dintake.after = () => { const x = S.dd?.intake; if (x && !x.done) document.getElementById('di-input')?.focus({ preventScroll: true }); };
SCR.dstart = startScreen;
SCR.dentry = entryScreen;
// The entrance plays once per page load; reduced motion lands straight on the welcome.
SCR.dentry.after = () => { if (splashed) return; splashed = true; window.playSplash?.(); };

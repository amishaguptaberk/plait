/* ---------- Diane through the original onboarding ----------
 * The original prototype's welcome, account, profile setup, Before we start, the assessment
 * (safety, life stage, Mind, Move, then the strand questions), goals, why, the four-part
 * recap, Your PLAIT profile and Lock in your focus all run unchanged on the shared state.
 * This layer only seeds Diane's account, adds the location and wearable rows she needs,
 * offers her saved answers as a shortcut after the life-stage branch, and hands the confirmed
 * goals, their order and her why to her starting Plait. Members and records are fictional.
 */
import { S } from '../lib/state.js';
import { closeSheet, esc, go, openSheet, rerender, tbar, toast, view } from '../lib/core.js';
import { GOALS } from '../lib/data.js';
import { I, PIL, PMARK, WORD } from '../lib/icons.js';
import { dateField } from '../lib/calendar.js';
import { SCR } from './registry.js';
import { save, renderControls } from './diane.js';
import { MEMBERS, intakeFixture, diDerive } from './diane-intake.js';

const AREAS = ['Preston Hollow, Dallas', 'Lakewood, Dallas', 'Uptown, Dallas'];
const WEARS = ['Oura Ring', 'Apple Watch', 'Whoop', 'Garmin', 'None'];
const ONB = ['signup', 'profileSetup', 'intakeIntro', 'answerReview', 'questions', 'intake', 'goals', 'why', 'connect', 'analyzing', 'story', 'assessment', 'results', 'confirmGoals'];
const KEEP = ['user', 'responses', 'ans', 'goals', 'goalOther', 'why', 'whyTags', 'prefilled', 'matches', 'introText', 'teamIndex', 'qi', 'scores', 'base', 'assessment', 'storyOrigin', 'storyIndex', 'hideBody', 'profView', 'googleDemo'];
export const inOnb = () => S.dd?.phase === 'onb' && S.dd?.ob;
const ageOf = dob => { if (!dob) return null; const b = new Date(dob + 'T12:00:00'), t = new Date(2026, 8, 28); let a = t.getFullYear() - b.getFullYear(); if (t < new Date(t.getFullYear(), b.getMonth(), b.getDate())) a--; return a; };

/* ---------- start, snapshot, restore ---------- */
export function dnOnbStart(to = 'signup') {
  window.startDiane({ intake: true });
  Object.assign(S, { responses: {}, ans: {}, goals: [], goalOther: '', why: '', whyTags: [], prefilled: {}, matches: null, introText: '', teamIndex: 0, qi: 0, scores: null, base: null, assessment: null, profView: 'cards', googleDemo: to === 'profileSetup' });
  S.user = { first: 'Diane', last: 'Hale', email: 'diane@example.com', phone: '(214) 555-0147', dob: '1974-03-12', sex: 'Female', area: 'Preston Hollow, Dallas', wearUse: 'Oura Ring' };
  try { sessionStorage.removeItem('plait-recap'); } catch { /* ignore */ }
  S.dd.ob = { at: Date.now() };
  go(to); snap();
}
function snap() { if (!inOnb()) return; const o = S.dd.ob; KEEP.forEach(k => { o[k] = S[k] == null ? S[k] : JSON.parse(JSON.stringify(S[k])); }); save(); }
export function dnOnbRestore(o) { KEEP.forEach(k => { if (o[k] !== undefined) S[k] = o[k]; }); }

/* ---------- welcome (the original, with Explore with Diane beside it) ---------- */
SCR.dentry = () => `<div class="fill welcome-page di-entry" style="text-align:center">
 <div class="di-lock"><img class="brand-ink" src="${PMARK}" style="height:92px;width:68px;object-fit:contain" alt=""><img class="brand-ink" src="${WORD}" style="height:24px" alt="Plait"></div>
 <p class="h1" style="font-size:22px;margin-bottom:6px">Life is a journey.<br>Let <span class="cy">Plait</span> be your guide.</p>
 <p class="muted" style="margin:0 0 26px">One plan built around you.<br>Train. Recover. Refuel. Connect</p>
 <button class="btn" onclick="dnOnbStart('signup')">Create account</button>
 <button class="btn ghost" style="margin-top:10px;gap:10px" onclick="dnGoogle()" aria-haspopup="dialog">${window.googleMark || ''}Continue with Google</button>
 <button class="btn ghost" style="margin-top:10px" onclick="startDiane()">I already have an account</button>
 <button class="link di-explore" onclick="startDiane()">Explore with Diane</button>
 <p class="xs dim di-sample">Sample experience · fictional member and records</p>
</div>`;
SCR.dentry.after = () => { if (SCR.dentry._splashed) return; SCR.dentry._splashed = true; window.playSplash?.(); };
export function dnGoogle() {
  openSheet(`<div style="padding:4px 0 10px"><div class="row" style="gap:10px">${window.googleMark || ''}<h2 class="h2" style="margin:0">Continue with Google</h2></div>
  <p class="sm muted" style="margin:12px 0 18px">Try onboarding with a sample account. No Google sign-in is required.</p>
  <button class="card row" style="width:100%;text-align:left;margin-bottom:12px" onclick="closeSheet();dnOnbStart('profileSetup')"><span class="av">DH</span><span class="grow"><b>Diane Hale</b><span class="sm muted" style="display:block">diane@example.com</span></span>${I('chev')}</button>
  <button class="btn ghost" onclick="closeSheet()">Cancel</button></div>`);
}

/* ---------- account and profile setup ---------- */
const orig = { signup: SCR.signup, profileSetup: SCR.profileSetup, intakeIntro: SCR.intakeIntro, questions: SCR.questions, intake: SCR.intake, connect: SCR.connect, analyzing: SCR.analyzing, results: SCR.results, confirmGoals: SCR.confirmGoals, planBuilt: SCR.planBuilt, story: SCR.story, welcome: SCR.welcome };
const wrap = (k, fn) => { const f = SCR[k]; const g = (...a) => (inOnb() ? fn(f(...a)) : f(...a)); Object.assign(g, f); SCR[k] = g; };
wrap('signup', h => h.replace(`go('welcome')`, `dnOnbExit()`));
export function dnOnbExit() { window.startDiane({ entry: true }); }

SCR.profileSetup = Object.assign(() => {
  if (!inOnb()) return orig.profileSetup();
  const u = S.user, age = ageOf(u.dob), err = S.dd.ob.err || {};
  return `${tbar('Profile setup', S.googleDemo ? 'dnOnbExit()' : "go('signup')")}<div class="pad">
 <div class="prog" style="margin:4px 0 20px"><i style="width:10%"></i></div>
 <div class="row" style="gap:10px"><label class="field" style="flex:1"><span>First name</span><input value="${esc(u.first)}" autocomplete="given-name" oninput="S.user.first=this.value"></label><label class="field" style="flex:1"><span>Last name</span><input value="${esc(u.last)}" autocomplete="family-name" oninput="S.user.last=this.value"></label></div>
 ${err.first ? `<p class="field-err">${err.first}</p>` : ''}
 <label class="field"><span>Birthday${age ? ` · ${age}` : ''}</span>${dateField('birthday')}</label>
 ${err.dob ? `<p class="field-err">${err.dob}</p>` : ''}
 <div class="field"><span>Sex · optional</span><div class="seg">${['Female', 'Male', 'Other', 'Prefer not to say'].map(x => `<button class="${u.sex === x ? 'on' : ''}" aria-pressed="${u.sex === x}" onclick="S.user.sex=S.user.sex==='${x}'?'':'${x}';rerender()">${x}</button>`).join('')}</div></div>
 <p class="xs dim" style="margin-top:-4px">Used to compare your DEXA and PNOE results to the right reference ranges. Skip it if you’d rather not say.</p>
 <label class="field"><span>Where you want to look for sessions</span><select onchange="S.user.area=this.value;rerender()">${['', ...AREAS].map(a => `<option value="${a}" ${u.area === a ? 'selected' : ''}>${a || 'Choose an area'}</option>`).join('')}</select></label>
 <p class="xs dim" style="margin-top:-4px">We show clubs near there. We don’t use your location.</p>
 <div class="field"><span>Do you wear anything that tracks your sleep? · optional</span><div class="chips" style="margin-top:8px">${WEARS.map(w => `<button class="chip ${u.wearUse === w ? 'on' : ''}" aria-pressed="${u.wearUse === w}" onclick="S.user.wearUse=S.user.wearUse==='${w}'?'':'${w}';rerender()">${u.wearUse === w ? I('check', 14, 'currentColor', 2.6) : ''}${w}</button>`).join('')}</div></div>
 <p class="xs dim" style="margin-top:-4px">This only records what you use. Nothing connects until you choose to later.</p>
 <button class="btn" style="margin-top:14px" onclick="dnProfileNext()">Next</button><div style="height:24px"></div></div>`;
}, orig.profileSetup);
export function dnProfileNext() {
  const u = S.user, e = {}, a = ageOf(u.dob);
  if (!u.first?.trim()) e.first = 'Add your first name.';
  if (!u.dob) e.dob = 'Add your birthday.'; else if (a < 18) e.dob = 'Plait memberships start at 18.'; else if (a > 110) e.dob = 'Check the year.';
  S.dd.ob.err = e; if (Object.keys(e).length) return rerender();
  go('intakeIntro');
}

/* ---------- Before we start: her own words as a suggested reply ---------- */
const BROUGHT = 'I want to try strength. I just don’t know where to start. I have a flexible schedule and prefer to work out midday. I’m curious about strength training and Pilates. I want to sleep better.';
wrap('intakeIntro', h => h
  .replace(/<button class="link" style="display:block;margin:14px auto 24px"[\s\S]*?<\/button><\/div>$/, '<div style="height:24px"></div></div>')
  .replace('<div class="intro-compose">', `${S.introText ? '' : `<button class="dn-suggest" onclick="setIntro(this.dataset.t);document.getElementById('introMessage').value=this.dataset.t" data-t="${esc(BROUGHT)}"><span>Suggested reply</span>${esc(BROUGHT)}</button>`}<div class="intro-compose">`)
  .replace(`go('profileSetup')`, `go('profileSetup')`));

/* ---------- the shortcut: her saved answers for everything after the branch ---------- */
const TEAM_DIANE = { safe1: 'No', safe2: ['None of the above'], safe3: 'No', safe4: 'No', safe5: 'Not applicable', safe6: 'No', safe7: 'No', safe8: 'No', safe9: 'No', safe10: 'I have nothing else to add at this time', stageGate: 'Yes',
  life221: 'Don’t know', life223: 'Considering it', life224: 'Yes, low', life225: 'No',
  mind1: 'Good', mind2: 'Often', mind3: 'Somewhat well', mind4: 'Sometimes', mind5: 'Fair', mind6: 'Often', mind7: 'Rarely', mind8: 'Rarely', mind9: 'Somewhat supported', mindGoals: ['Improving sleep', 'Managing stress'], bodyPrivacy: 'Only my coach',
  mv0: 'Flexible', mv1: 'Yes, some of the time', mv2: '2–4', mv3: 'Midday', mv4: '45 minutes', mv5: ['Strength training', 'Pilates'], mv6: ['Outdoors'], mv7: ['Mat and bands'], mv8: 'Gentle and encouraging', mv9: ['Not knowing what to do', 'Confidence'], mv10: 'No', mv11: '$50–150' };
const SYMPTOMS = { 'Hot flashes': 'Mild', 'Night sweats': 'Moderate', 'Poor sleep': 'Moderate', 'Brain fog': 'Mild', 'Low mood or anxiety': 'Mild', 'Joint aches': 'Mild', 'Vaginal dryness': 'None', 'Bladder changes': 'None', 'Low libido': 'None' };
export function dnOnbFill() {
  const r = S.responses ??= {};
  Object.entries(TEAM_DIANE).forEach(([k, v]) => { if (r[k] == null || (Array.isArray(r[k]) && !r[k].length)) r[k] = Array.isArray(v) ? [...v] : v; });
  r.symptoms = { ...SYMPTOMS, ...(r.symptoms || {}) };
  S.hideBody = r.bodyPrivacy !== 'Yes';
  Object.entries(MEMBERS.diane.fixture.ans).forEach(([k, v]) => { if (S.ans[k] == null) S.ans[k] = v; });
  if (S.goals.length < 2) S.goals = [...MEMBERS.diane.fixture.goals];
  if (!S.whyTags.length) S.whyTags = ['Feel strong and confident', 'Stay healthy as I age'];
  if (!S.why) S.why = 'My mom fell last year. I want to stay strong enough to keep doing everything for her, and for me.';
  S.teamIndex = Math.max(0, window.teamFlow().length - 1); S.qi = 0;
  toast('Filled from Diane’s answers'); go('connect');
}
const fillLink = () => `<button class="link di-fill" onclick="dnOnbFill()">Fill the rest from Diane’s answers</button>`;
wrap('questions', h => h.replace(/<\/div>$/, `${fillLink()}</div>`));
wrap('intake', h => h.replace(/<\/div>$/, `${fillLink()}</div>`));

/* ---------- Diagnostics: what she wears is recorded; connecting is a separate step ---------- */
SCR.connect = Object.assign(() => {
  if (!inOnb()) return orig.connect();
  const w = S.user.wearUse, done = S.dd.ob.labs;
  return `${tbar('Diagnostics', "go('why')")}<div class="pad">
 <p class="h1" style="margin:8px 0 8px">See the whole picture.</p><p class="muted" style="margin:0 0 18px">Your DEXA scan and PNOE metabolic test are included when you join and at every renewal. Results flow straight into the app.</p>
 <div class="stack">
 ${[['dexa', 'DEXA body composition', 'Body fat, lean mass, bone density, visceral fat', 'chart'], ['pnoe', 'PNOE metabolic test', 'Fuel use, resting metabolic rate, HRV, biological age', 'heart']].map(([id, t, d, ic]) => `<div class="card"><div class="row"><div class="ic" style="color:var(--cy)">${I(ic, 20)}</div><div class="grow"><b class="h3" style="font-size:15px">${t}</b><div class="xs muted">${d}</div></div></div>
  <div class="between" style="margin-top:12px"><span class="sm ${S.diag[id] ? 'cy' : 'muted'}">${S.diag[id] ? (id === 'dexa' ? 'Booked · Sat, Oct 3 · 9:30 AM' : 'Booked · Sat, Oct 3 · 10:15 AM') : 'Not scheduled'}</span><button class="btn sm ${S.diag[id] ? 'ghost' : ''}" onclick="S.diag['${id}']=!S.diag['${id}'];rerender()">${S.diag[id] ? 'Change' : 'Book'}</button></div></div>`).join('')}
 <div class="card"><div class="row"><div class="ic" style="color:var(--cy)">${I('up', 20)}</div><div class="grow"><b class="h3" style="font-size:15px">Health records</b><div class="xs muted">Labs or scans from your doctor. You review every value before it’s saved.</div></div><button class="btn sm ghost" onclick="S.dd.ob.labs=true;rerender()">${done ? 'Later' : 'Add later'}</button></div>${done ? '<p class="xs muted" style="margin:10px 0 0">You can add them anytime from Profile → My care.</p>' : ''}</div>
 <div class="lbl" style="margin:22px 0 6px">What you wear</div>
 <div class="card list" style="padding:4px 16px"><div class="it"><div class="grow"><b style="font:700 15px var(--display)">${w && w !== 'None' ? esc(w) : 'Nothing yet'}</b><div class="xs muted">${w && w !== 'None' ? 'Recorded in your profile · not connected' : 'Add one anytime from Profile'}</div></div>${w && w !== 'None' ? `<span class="xs muted">Connect later</span>` : ''}</div></div>
 <p class="xs dim" style="margin:8px 2px 0">Connecting is its own step. Plait asks before importing anything.</p>
 </div>
 <button class="btn" style="margin-top:20px" onclick="finishIntake()">See my results</button><div style="height:24px"></div></div>`;
}, orig.connect);
wrap('analyzing', h => h.replace('Intake · DEXA · PNOE · Whoop · Labs', 'Intake · Life stage · Baseline DXA'));
wrap('results', h => h.replace('objective data from DEXA, PNOE and Whoop (40%). Demo scores only.', 'objective data from your club diagnostics (40%).'));
wrap('confirmGoals', h => h.replace('reviewed by your Weaver, Coach Chad.', 'reviewed by your Weaver, Elena.').replace(`onclick="go('planBuilt')"`, `onclick="dnOnbBuild()"`));

/* ---------- hand-off: her confirmed goals, order and why become her starting Plait ---------- */
export function dnOnbBuild() {
  const x = intakeFixture('diane'), u = S.user;
  x.profile = { name: u.first || 'Diane', age: String(ageOf(u.dob) || 52), gender: u.sex === 'Female' ? 'Woman' : u.sex || '', area: u.area || '', wear: u.wearUse && u.wearUse !== 'None' ? u.wearUse : '' };
  x.ans = { ...x.ans, ...S.ans };
  x.goals = S.goals.filter(g => GOALS.some(G => G[0] === g));
  x.why = S.why || ''; x.whyTags = [...S.whyTags];
  if (S.introText?.trim()) x.brought = `${S.introText.trim()} ${/three|3 ?am/i.test(S.introText) ? '' : 'And I keep waking up around three.'}`.trim();
  x.orig = true; x.choice = 'elena'; x.scores = S.scores ? { ...S.scores } : null;
  diDerive(x);
  S.dd.intake = x; S.dd.goalOrder = [...x.goals];
  save(); renderControls();
  go('dstart'); view().scrollTop = 0;
}
// The goal a strand's outcome comes from, by its place in her confirmed order.
export function goalFor(x, k) {
  const i = (x?.goals || []).findIndex(g => GOALS.find(G => G[0] === g)?.[2] === k);
  return i < 0 ? null : { n: i + 1, label: GOALS.find(G => G[0] === x.goals[i])[1] };
}
export function dnWhyGoal(k) {
  const x = S.dd.intake, g = goalFor(x, k), p = PIL[k];
  openSheet(`<div class="di-edit"><span class="lbl">Why this is in your plan</span>
   <p class="h3" style="margin:8px 0 6px">${g ? `Your goal #${g.n} · ${esc(g.label)}` : `${p.name} from your answers`}</p>
   <p class="sm muted" style="margin:0 0 12px">${g ? `You put ${esc(g.label.toLowerCase())} ${g.n === 1 ? 'first' : `at #${g.n}`} when you locked in your focus, so your plan starts ${p.name} here.` : 'No goal points here yet; this comes from your assessment answers.'}${x.why ? ` Your why: “${esc(x.why)}”` : ''}</p>
   <button class="btn" onclick="closeSheet();go('confirmGoals')">Change goal order</button><button class="btn ghost" style="margin-top:8px" onclick="closeSheet()">Done</button></div>`);
}

// Snapshot on every render of an onboarding screen, so a reload lands on the same question.
ONB.forEach(k => { const f = SCR[k]; if (!f) return; const g = (...a) => { const h = f(...a); setTimeout(snap, 0); return h; }; Object.assign(g, f); SCR[k] = g; });

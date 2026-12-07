/* ---------- Diane demo ----------
 * A scripted, synthetic stage demo inside the member prototype:
 * voice note → moved session → Sunday message → visit note → eight-week progress.
 * Everything reads from src/demo/diane-seed.json plus `S.dd`, the demo's own state.
 * The hero session (strength-w4-2) is one record whose time and status follow
 * the demo clock, so the thread, Home, Plan and Progress always agree.
 */
import SEED from '../demo/diane-seed.json';
import './diane.css';
import { I, PIL, PK, PMARK, ptag } from '../lib/icons.js';
import { whyCard } from './onboarding.js';
import { ring, strandMeter } from '../lib/visuals.js';
import { openArticle, teamArticles } from './home.js';
import { metricStrip } from './train.js';
import { S, resetState } from '../lib/state.js';
import { MAIN, closeSheet, esc, go, openSheet, render, rerender, tbar, toast, brandTop, view } from '../lib/core.js';
import { MAYA_TODAY, setToday } from '../lib/data.js';
import { loadMaya } from '../lib/demo.js';
import { SCR } from './registry.js';
import { normalize, storyStep } from '../lib/story.js';

/* ---------- icons this demo needs that the app set lacks ---------- */
const P = {
  mic: 'M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zM6 11a6 6 0 0 0 12 0M12 17v4',
  micoff: 'M4 4l16 16M9 9v3a3 3 0 0 0 5.1 2.1M15 10V6a3 3 0 0 0-5.7-1.3M6 11a6 6 0 0 0 9.5 4.9M18 11a6 6 0 0 1-.6 2.6M12 17v4',
  hangup: 'M3 14.5c5-4.6 13-4.6 18 0l-2 3-3.5-1.3-.4-2.7a9.5 9.5 0 0 0-6.2 0l-.4 2.7L5 17.5z',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z',
  send: 'M5 12h14M13 6l6 6-6 6',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  doc: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  headphones: 'M4 15v-3a8 8 0 0 1 16 0v3M4 15a2 2 0 0 1 2-2h1v7H6a2 2 0 0 1-2-2zM20 15a2 2 0 0 0-2-2h-1v7h1a2 2 0 0 0 2-2z',
  external: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
  book: 'M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h10',
  bookmark: 'M7 4h10v16l-5-3.5L7 20z',
  play: 'M8 5.5v13l10.5-6.5z',
  pause: 'M8 5v14M16 5v14',
  stack: 'M4 8l8-4 8 4-8 4zM4 12l8 4 8-4M4 16l8 4 8-4',
  pen: 'M4 20h4L19 9l-4-4L4 16z',
};
const ic = (n, s = 18) => `<svg class="ui-icon" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n]}"/></svg>`;

// Plait's assistant mark: the existing woven Plait logo in a lavender disc. One mark everywhere.
export const plaitMark = (size = 30) => `<span class="pl-mark" style="width:${size}px;height:${size}px" aria-hidden="true"><img src="${PMARK}" alt=""></span>`;

/* ---------- dates (Dallas wall time, built as local dates) ---------- */
const D = (m, d, h = 0, mi = 0) => new Date(2026, m - 1, d, h, mi);
const parse = (date, time = '00:00') => { const [y, m, d] = date.split('-').map(Number); const [h, mi] = time.split(':').map(Number); return new Date(y, m - 1, d, h, mi); };
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes());
const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const time = d => { const h = d.getHours() % 12 || 12, m = d.getMinutes(); return `${h}:${String(m).padStart(2, '0')} ${d.getHours() < 12 ? 'AM' : 'PM'}`; };
const short = d => `${DOW[d.getDay()].slice(0, 3)}, ${MON[d.getMonth()]} ${d.getDate()}`;
const dayTime = d => `${DOW[d.getDay()]}, ${time(d)}`;

const CLOCK = { onb: D(9, 28, 9, 40), wed: D(10, 21, 18, 40), fri: D(10, 23, 15, 15), sun: D(10, 25, 18, 0), tue: D(10, 27, 13, 40), tue2: D(10, 27, 14, 35), r27: new Date(2027, 8, 1, 9, 0), lonb: D(10, 19, 20, 15), lsat: D(10, 24, 11, 15), w8: D(11, 22, 18, 0) };
const WEEK1 = D(9, 28);
const monday = w => addDays(WEEK1, 7 * (w - 1));
const weekOf = d => Math.floor((d - WEEK1) / 864e5 / 7) + 1;
const at = (d, h, mi = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, mi);
const weekEnd = w => at(addDays(monday(w), 6), 18); // Sunday 6 PM: the weekly check-in closes the week
const REMIND_HOUR = { '5:00 PM': 17, '6:00 PM': 18, '7:00 PM': 19 };
const clock = () => (S.dd.phase === 'r27' && S.dd.r27At ? new Date(S.dd.r27At) : S.dd.phase === 'sun' ? D(10, 25, REMIND_HOUR[S.dd.remindAt] || 18, 0) : CLOCK[S.dd.phase]);
function syncToday() { const c = S.dd ? clock() : null; setToday(c ? new Date(c.getFullYear(), c.getMonth(), c.getDate()) : MAYA_TODAY); if (S.dd && S.dd.phase !== 'onb') window.dnDeliverDue?.(); }

const M = SEED.member, CARE = SEED.care_context, COACH = CARE.coach, REPORT = CARE.report;
const HERO = { id: 'strength-w4-2', from: D(10, 22, 14, 0), accepted: D(10, 21, 18, 46) };
const REBOOK = D(10, 26, 14, 30);

/* ---------- the scripted lines ---------- */
const LINES = {
  move: SEED.calls[0].turns[0].text,
  checkin: SEED.calls[0].turns[2].text,
  sweat: SEED.calls[0].follow_up.member_reply,
  sweatAfterSetup: "One more thing. I'm still waking up sweaty some nights. Can you put that on my list for my next appointment?",
  equip: "The time was great. I still wasn't sure how to set up the equipment.",
  effort: 'It felt like a six out of ten.',
  nights: 'A bit better. I only woke up once last night.',
  listen: 'Is there anything I could listen to this week?',
  reply: "Friday worked. I felt lost setting up the equipment. And I keep waking up sweaty. Can you put that on my list for my appointment?",
  sweatAlt: "Thanks. I'm still waking up sweaty some nights, though. Can you put that on my list for my next appointment?",
  // After the move, Diane keeps going on the same call (or in text): sleep, then her doctor.
  thanks: 'Thank you. That’s one less thing.',
  sleep: 'I was up at three again. Woke up sweaty and couldn’t get back to sleep. I keep meaning to call Dr. Patel.',
  sleepAfterOura: 'I woke up sweaty again. I keep meaning to call Dr. Patel.',
  shorter: 'Not great. Was it actually shorter?',
  docask: 'Monday after Pilates, if she has anything.',
  docyes: 'Yes, please. And can you save what I said about waking up?',
  docyesAgain: 'Yes, book that one.',
};
LINES.reply = 'The time was good. I just felt silly asking how to set up the equipment.';
LINES.move = 'I can’t make Thursday. My mom needs me at her appointment. Is Elena free Friday?';
const SLEEP_NOTE = CARE.clinical_questions.find(q => q.id === 'q-sleep');
// Outside resources, attributed to their publishers. Opened in a new tab, never embedded.
const STANFORD = { id: 'stanford', url: 'https://med.stanford.edu/health-compass-podcast/menopause.html', title: 'Menopause and Women’s Health with Dr. Karen Adams', short: 'Stanford Medicine episode', source: 'Stanford Medicine · Health Compass podcast', kind: 'Podcast' };
const NIAMS = { id: 'niams', url: 'https://www.niams.nih.gov/health-topics/exercise-your-bone-health', title: 'Exercise and your bone health', source: 'NIAMS · National Institutes of Health', kind: 'Article' };
const MENO_SOCIETY = { id: 'menosoc', url: 'https://hub.menopause.org/patient-education/menopause-topics/symptoms', title: 'Menopause symptoms', source: 'The Menopause Society', kind: 'Article' };
const MONDAY_PILATES = new Date(2026, 9, 26, 8, 0);
// Diane's Tuesday check-ins: her own words, self-reported. Illustrative demo data.
const SLEEP_CHECKINS = [
  { date: new Date(2026, 9, 6, 17, 0), woke: 2, note: 'Woke up twice this week, sweaty once.' },
  { date: new Date(2026, 9, 13, 17, 0), woke: 3, note: 'Three nights. Hard to get back to sleep after.' },
  { date: new Date(2026, 9, 20, 17, 0), woke: 3, note: 'Training felt better. I’ve been waking up around three.' },
];
// Wearable sleep data appears only when a connector actually supplied it. None has in this demo.
export const dnSleepEntries = () => sleepEntries();
const sleepEntries = () => [...SLEEP_CHECKINS, ...((S.dd && S.dd.sleepLog) || []).map(e => ({ ...e, date: new Date(e.date) }))].sort((a, b) => a.date - b.date);
const WEARABLE_SLEEP = null; // e.g. { provider: 'Apple Health' | 'Oura', metric, from, to, values }
const WHY_STRENGTH = 'Your clinician recommended supervised strength training after your bone-density scan. You and Elena agreed to start with two coached sessions a week.';
const WHY_FRIDAY = 'You asked to stay with Elena, and Friday afternoon fit the availability you gave me.';
const MONDAY_TEXT = 'For Monday, you’ve got Pilates at eight. If you’d like something to listen to that day, Stanford Medicine has an episode where Dr. Karen Adams talks about waking up at night in midlife.';
const APPETITE_NOTE = CARE.clinical_questions.find(q => q.id === 'q-appetite');

/* ---------- Dr. Patel's scheduler ----------
 * Dr. Patel, the clinic and these openings are fictional fixtures. The scheduler is simulated
 * in the prototype but behaves like one: openings are checked against Diane's own calendar
 * and her constraint, a booking re-checks the slot before it confirms, and it can fail.
 * Plait says "booked" only after book() returns ok. Presenter switches make a slot fill
 * up (stale) or the scheduler go down.
 */
const PROVIDER = { name: 'Dr. Patel', role: 'Primary care', clinic: 'Preston Hollow Primary Care', format: 'Video visit', minutes: 20, coverage: 'Not known yet · depends on your insurance', reason: 'Follow-up visit' };
// Dr. Patel's schedule · Demo, Monday Oct 26 (Dallas time).
const PATEL_OPENINGS = [D(10, 26, 9, 30), D(10, 26, 11, 0)];
// Google Calendar · Demo: an illustrative work block that day. The presenter can move it onto 11.
const workBlock = () => S.dd.sched.workLate ? [D(10, 26, 10, 45), D(10, 26, 11, 45)] : [D(10, 26, 9, 15), D(10, 26, 10, 30)];
const PILATES_END = D(10, 26, 8, 50);
const spoken = t => { const h = t.getHours() % 12 || 12, m = t.getMinutes(); const w = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][h]; return m ? `${w}-thirty` : w; };
function calendarBusy(day) { return weekItems(weekOf(day)).filter(it => it.at.toDateString() === day.toDateString()).map(it => [it.at, new Date(+it.at + (it.minutes || 30) * 60e3)]); }
// Openings on Monday after Pilates that don't overlap Diane's calendar (Plait plan + Google Calendar · Demo).
function schedulerOpenings() {
  const d = S.dd, mon = D(10, 26), after = PILATES_END, busy = [...calendarBusy(mon), workBlock()];
  return PATEL_OPENINGS.filter(t => t.toDateString() === mon.toDateString() && t >= after && !d.sched.taken.includes(t.toISOString())
    && !busy.some(([a, b]) => t < b && new Date(+t + PROVIDER.minutes * 60e3) > a));
}
function schedulerBook(at) {
  const d = S.dd;
  if (d.sched.down) return { ok: false, why: 'down' };
  if (d.sched.requestOnly) return { ok: true, requested: true };
  if (d.sched.taken.includes(at.toISOString())) return { ok: false, why: 'taken', next: schedulerOpenings()[0] || null };
  d.sched.taken.push(at.toISOString());
  return { ok: true, conf: `PHC-${(at.getDate() * 977 + at.getHours() * 31) % 9000 + 1000}` };
}
const apptAt = () => new Date(S.dd.appt.at);

/* ---------- state ---------- */
let timers = [];
// A presenter can restart onboarding without clearing the main demo's saved progress.
const STORE = new URLSearchParams(location.search).get('onboarding') === '1'
  ? 'plait-onboarding-preview' : 'plait-diane-demo-v2';
export const dnSync = () => syncToday();
export const dnFresh = () => fresh();
function fresh() {
  return {
    phase: 'wed', hero: 'booked', slot: '1430', taken: false, rebook: false, checkin: false, paused: false, sweat: false,
    pending: null, done: {}, scroll: {},
    att: null, code: null, codes: 0, coachOpen: false, entry: { open: false, error: '', note: '' },
    intake: null, pick: null, elenaReq: null, appt: null, elena: { msgs: [{ id: 1, who: 'elena', text: 'Hi Diane, it’s Elena. Looking forward to working with you. Wear comfortable shoes, and we’ll take it slow.', at: '2026-10-13T16:20:00' }], n: 1, unread: 0 }, sched: { taken: [], down: false }, saved: [], monday: false, reflection: null, shelfX: 0, prefs: [], remindAt: '6:00 PM', ctx: null, libc: 'meno',
    n: 0, seen: 0, draft: '', rec: false, busy: false, call: null, back: 'home', ret: {}, weekKept: false,
    editing: null, share: { elena: false, clinician: false, prescriber: false },
    include: { glance: true, attendance: true, words: true, questions: true, report: true },
    notes: [{ id: 'q-appetite', for: 'Your GLP-1 prescriber', text: APPETITE_NOTE.text, meta: 'You saved this Oct 14' }],
    msgs: [],
  };
}
function push(m) { const d = S.dd; m.id = ++d.n; d.msgs.push(m); return m; }
export const dnPush = m => push(m);
// Scripted pauses shorten under reduced motion; `exact` waits (audio safety nets) never do.
function later(ms, fn, exact) {
  const owner = S.dd;
  const wait = !exact && matchMedia('(prefers-reduced-motion: reduce)').matches ? Math.min(ms, 300) : ms;
  timers.push(setTimeout(() => { if (S.dd === owner) fn(); }, wait));
}
function seedThread() {
  push({ t: 'day', at: new Date(2026, 9, 20, 17, 0).toISOString() });
  push({ t: 'msg', who: 'plait', text: SEED.follow_ups[1].text });
  push({ t: 'msg', who: 'diane', text: 'Training felt better. I’ve been waking up around three.' });
  push({ t: 'msg', who: 'plait', text: 'Saved to your Tuesday check-in. See you Thursday.', links: [['user', 'Tuesday check-in · Oct 20', `dnSleepNote('${new Date(2026, 9, 20, 17, 0).toISOString()}')`]] });
  if (worstCase()) seedWorst();
  push({ t: 'day', at: CLOCK.wed.toISOString() });
  S.dd.seen = S.dd.n;
}

/* ---------- worst-case data (dev only): ?data=worst ----------
 * Realistic, not random: a long back-and-forth from earlier weeks, an unbroken portal
 * URL pasted into chat, a long hyphenated coach note, and a visit note at the length
 * people actually write. Enters through seedThread(), the same boundary as the demo data.
 */
export const worstCase = () => import.meta.env.DEV && new URLSearchParams(location.search).get('data') === 'worst';
function seedWorst() {
  const d = S.dd;
  d.msgs.splice(0, d.msgs.length);
  const days = ['Monday, Sep 28', 'Tuesday, Sep 29', 'Sunday, Oct 4', 'Tuesday, Oct 6', 'Friday, Oct 9', 'Tuesday, Oct 13', 'Friday, Oct 16', 'Sunday, Oct 18', 'Tuesday, Oct 20'];
  days.forEach((day, i) => {
    push({ t: 'day', text: day });
    push({ t: 'msg', who: 'plait', text: i % 3 === 0 ? 'How did the session feel? You can tell me in your own words.' : 'Want to plan next week around your Pilates and the Saturday walk with Margaret, Lupe and Anne-Sophie?' });
    push({ t: 'msg', who: 'diane', text: i === 2
      ? 'My clinician’s office sent the follow-up here: https://patientportal.texashealthresources-dallas-preston-hollow.example.org/messages/2026-09-24/clinician-guidance-resistance-training-referral?id=8f3c1e77a2 can you keep it with my notes?'
      : i === 5 ? 'Honestly the deadlifts felt awkward 😅 and my hip-flexor-on-the-left-side-near-the-old-injury was tight afterwards, but Elena showed me a hinge drill and I did it twice at home.'
      : i % 2 ? 'Okay.' : 'Still learning, but I went. Client presentation ran long so I almost skipped, then didn’t.' });
    if (i === 5) push({ t: 'msg', who: 'plait', text: 'Saved for you and Elena.', src: 'From your message on Tuesday, Oct 13 · shared with Elena because you turned on coach summaries' });
  });
  d.notes.push({ id: 'q-long', for: 'Your clinician at Texas Health Presbyterian Hospital Dallas, Women’s Bone Health and Menopause Clinic', text: 'Since starting coached strength sessions twice a week, I’ve noticed my lower back is stiff the morning after deadlifts but loosens up by midday. Is that expected at my bone density, and is there anything I should tell Elena to avoid or modify before my repeat DXA scan next year?', meta: 'You saved this Oct 16' });
}
export function dnDataset(which) {
  const u = new URL(location.href);
  if (which === 'worst') u.searchParams.set('data', 'worst'); else u.searchParams.delete('data');
  history.replaceState(null, '', u);
  startDiane();
}

/* ---------- persistence: a reload keeps the demo where it was ---------- */
export function save() {
  const d = S.dd;
  if (!d) return;
  try {
    const { call, rec, busy, ...keep } = d;
    localStorage.setItem(STORE, JSON.stringify({ dd: keep, screen: S.screen, tab: S.tab, day: S.day, cf: S.cf, bookTab: S.bookTab }));
  } catch { /* storage full or blocked: the demo still runs, it just won't survive a reload */ }
}
function forget() { try { localStorage.removeItem(STORE); } catch { /* ignore */ } }

/* ---------- the hero session and the week ---------- */
const heroMoved = () => S.dd.hero === 'moved';
// The Friday slot Diane ends up in: 2:30 normally, 3:30 when 2:30 was taken and she chose the backup.
const heroTo = () => (S.dd.slot === '1530' ? D(10, 23, 15, 30) : D(10, 23, 14, 30));
const checkIn = () => new Date(heroTo().getTime() + 60e3);
const friTime = () => time(heroTo()).replace(' PM', '');           // "2:30"
const heroExpired = () => S.dd.hero === 'pending' && clock() > heroTo();

function strengthFor(w) {
  if (w > SEED.weeks.length) return [2, 5].map(o => ({ id: `strength-w${w}-${o}`, at: at(addDays(monday(w), o - 1), 14), seed: null }));
  const list = SEED.sessions.filter(s => s.week === w).map(s => {
    if (s.id !== HERO.id) return { id: s.id, at: parse(s.date, s.time), seed: s.status, adapted: s.adaptation_id };
    return heroMoved()
      ? { id: s.id, at: heroTo(), seed: null, hero: true, moved: true }
      : { id: s.id, at: HERO.from, seed: null, hero: true };
  });
  if (w === 5 && S.dd.rebook) list.push({ id: 'strength-rebook', at: REBOOK, seed: null, rebook: true });
  return list.sort((a, b) => a.at - b.at);
}
function status(s) {
  if (s.at > clock()) return s.hero && S.dd.hero === 'pending' ? 'Move waiting' : 'Booked';
  if (s.hero && s.moved) {
    const r = S.dd.att;
    return !r ? 'Unconfirmed' : r.missed ? 'Missed' : 'Attended';
  }
  if (s.at > CLOCK.wed && S.dd.phase !== 'w8') return S.dd.atts?.[s.id] ? 'Attended' : 'Unconfirmed';
  if (s.seed === 'completed') return 'Attended';
  if (s.seed === 'missed') return 'Missed';
  if (s.seed === 'cancelled') return 'Cancelled';
  return 'Not checked in';
}

/* ---------- attendance: one record per booking, with its source ----------
 * Time passing never marks attendance. It comes from Elena's code (coach_code),
 * Elena marking it herself (coach), or Diane saying so on Sunday (self_reported).
 * Every writer goes through recordAttendance(), which refuses a second record.
 */
const SOURCE = { qr: 'Confirmed by QR check-in', coach_code: 'Confirmed with Elena’s check-in code', coach: 'Confirmed by Elena', self_reported: 'Self-reported' };
export const attSource = () => (S.dd?.att ? SOURCE[S.dd.att.source] : '');
function recordAttendance(source, extra = {}) {
  const d = S.dd;
  if (d.att || !heroMoved() || clock() < heroTo()) return false;
  d.att = { booking: HERO.id, member: 'member-diane', source, at: clock().toISOString(), ...extra };
  return true;
}

/* ---------- Elena's check-in code ----------
 * Six digits, issued for this member and this booking at this time. It stops working
 * once used, after 6:00 PM on the day, or if the booking is rescheduled after issue.
 */
const CODE_EXPIRES = D(10, 23, 18, 0);
function sixDigits() {
  const a = new Uint32Array(1);
  (window.crypto || globalThis.crypto).getRandomValues(a);
  return String(a[0] % 1e6).padStart(6, '0');
}
function codeState(c = S.dd.code) {
  if (!c) return 'none';
  if (c.used) return 'used';
  if (c.voided || c.slot !== S.dd.slot || c.booking !== HERO.id) return 'void';
  if (clock() > new Date(c.expires)) return 'expired';
  return 'active';
}
export function dnEnsureCode() {
  const d = S.dd;
  if (!d || !heroMoved() || d.att || clock() < heroTo() || clock() > CODE_EXPIRES || codeState() === 'active') return;
  if (d.code && !d.code.used) d.code.voided = d.code.voided || 'replaced';
  d.code = { value: sixDigits(), member: 'member-diane', booking: HERO.id, slot: d.slot, issued: clock().toISOString(), expires: CODE_EXPIRES.toISOString(), used: false, n: ++d.codes };
}
export function dnShowCode() {
  const d = S.dd;
  if (!d || !heroMoved() || d.phase === 'wed') return;
  dnEnsureCode();
  d.coachOpen = true;
  refresh();
}
/* ---------- check-in: which bookings can take attendance now ----------
 * Friday's moved session (d.att) and Tuesday's (d.atts) once each has ended. Book, the
 * booking details and Home's QR icon all open the same sheet for these. */
export function dnCheckinable() {
  const d = S.dd, c = clock(), out = [];
  if (d.phase === 'w8' || d.phase === 'onb') return out;
  if (heroMoved() && !d.att && c >= heroTo() && c <= CODE_EXPIRES) out.push(HERO.id);
  const t = window.TUE_ID;
  if (t && !d.atts?.[t] && c >= D(10, 27, 14, 30) && c <= D(10, 27, 18, 0)) out.push(t);
  return out;
}
export function dnSessionLine(id) { const at = id === HERO.id ? heroTo() : D(10, 27, 14, 0); return `Strength with Elena · ${DOW[at.getDay()]} at ${time(at)}`; }
// Friday's code, typed by Diane. Wrong or expired leaves attendance unconfirmed.
export function dnRedeemHero(typed) {
  const d = S.dd;
  if (d.att) return { kind: 'already' };
  const st = codeState();
  if (st === 'expired') return { kind: 'expired', message: 'This code has expired. Elena can confirm your attendance from her side.' };
  if (st !== 'active' || typed !== d.code.value) return { kind: 'mismatch', message: 'That code doesn’t match this booking. Ask Elena for the code on her screen.' };
  d.code.used = true; recordAttendance('coach_code', { code: d.code.n });
  return { ok: true };
}
export function dnHideCoach() { S.dd.coachOpen = false; refresh(); }
export function dnCoachMark() {
  const d = S.dd;
  if (recordAttendance('coach')) {
    toast('Elena confirmed Diane’s attendance');
    if (d.code) d.code.voided = d.code.voided || 'attendance confirmed';
    // If Plait already asked Diane, it moves on instead of asking again.
    if (d.done.askMadeIt && !d.done.howFriday) { push({ t: 'msg', who: 'plait', text: `Elena confirmed you made it. How did Friday at ${friTime()} work for you?`, src: 'Confirmed by Elena' }); d.done.howFriday = true; }
  }
  refresh();
}
// Diane types the code Elena shows. A wrong or expired code changes nothing.
export function dnConfirmCode(id = HERO.id) {
  const d = S.dd, input = document.getElementById('dn-code');
  const typed = (input?.value || '').replace(/\D/g, '');
  if (id === window.TUE_ID) {
    const r = typed.length !== 6 ? { message: 'Enter the six digits on Elena’s screen.' } : window.verifyTue(typed);
    if (r.kind === 'already') { d.entry = { open: false, error: '', note: 'Already confirmed. Nothing changed.' }; dnBooking(id); return; }
    if (!r.ok) { d.entry = { open: true, error: r.message, note: '' }; save(); dnBooking(id, typed); return; }
    window.redeemTue('coach_code'); d.entry = { open: false, error: '', note: '' }; closeSheet(); refresh(); window.dqCelebrate?.(); return;
  }
  if (d.att) { d.entry = { open: false, error: '', note: 'Already confirmed. Nothing changed.' }; dnBooking(HERO.id); return; }
  const st = codeState();
  let error = '';
  if (typed.length !== 6) error = 'Enter the six digits on Elena’s screen.';
  else if (st === 'expired') error = 'This code has expired. Elena can confirm your attendance from her side.';
  else if (st !== 'active' || typed !== d.code.value) error = 'That code doesn’t match this booking. Ask Elena for the code on her screen.';
  if (error) { d.entry = { open: true, error, note: '' }; save(); dnBooking(HERO.id, typed); renderControls(); return; }
  d.code.used = true;
  recordAttendance('coach_code', { code: d.code.n });
  d.entry = { open: false, error: '', note: '' };
  // The same moment as a QR scan: the ribbon forms the P, then Done shows the Attended record.
  closeSheet(); refresh();
  window.dqCelebrate?.();
}

// Plait Pace: the effort a coach expects (Easy, Steady, Push). Separate from how it felt.
export const PACE = { easy: ['Easy', 1], steady: ['Steady', 2], push: ['Push', 3] };
export function paceTag(k) { const [t, n] = PACE[k]; return `<span class="pace" aria-label="Plait Pace: ${t}, set by the coach">${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}<span>${t}</span></span>`; }
// Duration says whether it's the scheduled length or a check-in; effort only if Diane gave one.
function sessionCells(x) {
  const d = S.dd, e = (d.effort || {})[x.id], st = status(x);
  return [
    { icon: I('clock', 14), value: '30 min', label: st === 'Attended' ? 'Attended' : 'Scheduled' },
    { icon: I('flame', 14), value: e ? `${e}/10` : '', label: 'Effort · self-reported', empty: !e, fresh: e && d.effortFresh },
    { icon: I('check', 14), value: st === 'Attended' ? 'Attended' : st, label: x.hero && d.att ? (d.att.source === 'coach_code' ? 'Check-in code' : SOURCE[d.att.source]) : st === 'Attended' ? 'Club check-in' : 'Check-in' },
  ];
}
export function dnSessionDetails(id) { dnBooking(id); }

/* ---------- a booking's details (from Book) ---------- */
export function dnBooking(id, typed = '') {
  const d = S.dd, s = Array.from({ length: weekOf(clock()) + 1 }, (_, i) => strengthFor(i + 1)).flat().find(x => x.id === id);
  if (!s) return;
  const st = status(s), hero = s.hero && s.moved;
  const rows = [['When', `${short(s.at)} · ${time(s.at)}`], ['Coach', 'Your Weaver · Elena'], ['Where', SEED.services[0].location], ['Length', '30 minutes'], ['Cost', 'Included · $0 added'], ['Status', st]];
  if (hero && d.att) rows.push(['Attendance', `${SOURCE[d.att.source]}`]);
  rows.push(['Plait Pace', `${paceTag('easy')} <span class="xs muted">set by Elena</span>`]);
  if ((d.effort || {})[s.id]) rows.push(['How it felt', `${d.effort[s.id]}/10 · Self-reported`]);
  if (hero && !d.att && st === 'Unconfirmed') rows.push(['Attendance', 'Not confirmed yet']);
  const tue = id === window.TUE_ID, tueDone = tue && d.atts?.[id];
  const canEnter = (hero && !d.att && clock() >= heroTo()) || (tue && !tueDone && clock() >= new Date(+s.at + 30 * 60e3) && d.phase !== 'w8');
  if (tueDone) rows.push(['Attendance', d.atts[id].source === 'qr' ? 'Confirmed by QR check-in' : 'Confirmed with Elena’s check-in code']);
  if (id === nextSessionId() && d.elenaReq) rows.push(['Note for Elena', d.elenaReq.status === 'ack' ? 'Elena has your note' : 'Request sent']);
  openSheet(`<div class="dn-booksheet"><span class="lbl">Your booking</span><p class="h2" style="margin:6px 0 2px">Strength with Elena</p>${s.moved ? '<p class="xs muted" style="margin:0 0 12px">Moved from Thu, Oct 22 · 2:00 PM</p>' : ''}
   ${metricStrip(sessionCells(s), null)}
   <div class="card dn-list" style="margin-top:10px">${rows.map(([a, b]) => `<div class="dn-set"><span>${a}</span><b class="${a === 'Status' ? 'dn-status' : ''}">${b}</b></div>`).join('')}</div>
   ${d.entry.note ? `<p class="xs muted" role="status" style="margin:10px 2px 0">${d.entry.note}</p>` : ''}
   ${dnCheckinable().includes(id) ? `<button class="btn" style="margin-top:14px" data-k="enter" onclick="openCheckin('${id}')">Check in</button>` : ''}
   ${false ? `<label class="dn-codefield"><span>Check-in code from Elena</span><input id="dn-code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="000 000" value="${esc(typed)}" aria-describedby="dn-code-err" onkeydown="if(event.key==='Enter')dnConfirmCode()"></label>
     <p id="dn-code-err" class="dn-err" role="alert">${esc(d.entry.error)}</p>
     <button class="btn" data-k="confirm" onclick="dnConfirmCode('${id}')">Confirm attendance</button>` : ''}
   ${s.id ? `<button class="link dn-why" style="display:block;margin:12px 2px 0" onclick="closeSheet();dnWhy('session','${s.id}')">Why this session?</button>` : ''}
   ${hero && d.att ? `<p class="dn-confirmed">${I('check', 16)} Attended · ${d.att.source === 'coach_code' ? 'Confirmed with Elena’s check-in code' : SOURCE[d.att.source]}</p>` : ''}
   ${tueDone ? `<p class="dn-confirmed">${I('check', 16)} Attended · ${d.atts[id].source === 'qr' ? 'Confirmed by QR check-in' : 'Confirmed with Elena’s check-in code'}</p>` : ''}
   <button class="btn ghost" style="margin-top:10px" onclick="closeSheet();dnGo('dexpect')">What to expect</button>
   <button class="btn ghost" style="margin-top:8px" onclick="S.dd.entry.note='';closeSheet()">Close</button></div>`);
  if (canEnter && d.entry.open) setTimeout(() => document.getElementById('dn-code')?.focus(), 0);
}
function weekItems(w) {
  const m = monday(w);
  // Only the routine Diane said she's keeping at intake stays on her calendar.
  const kept = r => !S.dd.intake || S.dd.intake.routine.some(x => x.name === r.activity);
  const routine = M.existing_routine.filter(kept).flatMap(r => r.days.map(day => {
    const [h, mi] = r.time.split(':').map(Number);
    const at = addDays(m, DOW.indexOf(day) === 0 ? 6 : DOW.indexOf(day) - 1);
    return { kind: 'routine', title: r.activity === 'Reformer Pilates' ? 'Reformer Pilates' : r.activity, at: new Date(at.getFullYear(), at.getMonth(), at.getDate(), h, mi), minutes: r.minutes };
  }));
  const strength = strengthFor(w).map(s => ({ kind: 'strength', title: 'Strength with Elena', minutes: 30, ...s }));
  const a = S.dd.appt, visit = a && ['booked', 'requested'].includes(a.status) && weekOf(apptAt()) === w ? [{ kind: 'visit', id: a.id, title: `Video visit · Dr. Patel${a.status === 'requested' ? ' · requested' : ''}`, at: apptAt(), minutes: a.minutes }] : [];
  const [wa, wb] = workBlock(), work = S.dd.member !== 'leah' && weekOf(wa) === w && S.dd.phase !== 'onb' ? [{ kind: 'gcal', id: 'gcal-work', title: 'Work block', at: wa, minutes: Math.round((wb - wa) / 60e3), strand: 'maint' }] : [];
  const extra = (S.dd.extra || []).map(x => ({ kind: 'service', id: `x-${x.at}`, title: x.title, at: new Date(x.at), minutes: x.minutes, strand: x.strand })).filter(x => weekOf(x.at) === w);
  return [...routine, ...strength, ...visit, ...work, ...extra].sort((a, b) => a.at - b.at);
}
function nextStrength() {
  const now = clock(), w = weekOf(now);
  return [...strengthFor(w), ...strengthFor(w + 1)].find(s => s.at > now);
}

/* ---------- progress numbers ---------- */
function weekStats() {
  const now = clock(), cw = weekOf(now);
  return SEED.weeks.filter(w => w.week <= cw).map(w => {
    const ss = strengthFor(w.week);
    const complete = now >= weekEnd(w.week);
    const attended = ss.filter(s => status(s) === 'Attended').length;
    const notes = [];
    ss.forEach(s => {
      const st = status(s);
      if (s.hero && s.moved && st === 'Attended') notes.push(`Moved Thu → Fri · attended · ${attSource().toLowerCase()}`);
      else if (s.hero && s.moved && st === 'Unconfirmed') notes.push('Moved Thu → Fri · attendance not confirmed');
      else if (s.adapted && st === 'Attended') notes.push('Rescheduled · attended');
      else if (s.adapted && st === 'Cancelled') notes.push('Rescheduled · cancelled');
      else if (st === 'Missed' || st === 'Not checked in') notes.push('1 missed');
    });
    return { week: w.week, agreed: w.planned_strength_sessions, attended, complete, slots: ss.map(status), conf: complete ? w.confidence_0_to_10 : null, notes };
  });
}
function totals() {
  const done = weekStats().filter(w => w.complete);
  return { agreed: done.reduce((n, w) => n + w.agreed, 0), attended: done.reduce((n, w) => n + w.attended, 0), weeks: done.length };
}

/* ---------- thread actions ----------
 * Every scripted exchange has a key. Diane's line is pushed by say() or by the call;
 * Plait's reply and its effect are applied by complete(key), exactly once (d.done[key]).
 * Text, voice notes and the call all go through it, so ending a call, switching to
 * text mid-reply, reopening the thread or reloading can never add a second copy.
 */
function nextLine() {
  const d = S.dd;
  if (d.pending) return null;
  if (!d.done.move) return 'move';
  if (heroMoved() && d.phase === 'wed') {
    if (!d.done.thanks) return 'thanks';
    if (window.ouraOn?.() && d.done.thanks && !d.done.shorter && !d.done.sleep && !d.done.skipSleep) return 'shorter';
    if (!d.done.sleep && !d.done.skipSleep) return 'sleep';
    if (d.done.sleep && !d.done.docask && !d.done.nodoc) return 'docask';
    if (d.appt?.status === 'offered' && !d.done.nodoc) return 'docyes';
  }
  // Check-ins already on (however they were turned on) means there's nothing to set up.
  if (!d.done.checkin && !d.checkin && d.hero !== 'pending' && (heroMoved() || heroExpired())) return 'checkin';
  if (d.phase === 'fri' && heroMoved() && !d.done.effort) return 'effort';
  if (d.done.howFriday && !d.done.reply) return 'reply';
  if (d.elenaReq && d.elenaReq.status !== 'sending' && !d.done.resource && d.phase !== 'w8') return 'listen';
  if (d.done.sunday && d.done.askMadeIt && !d.att && !d.done.madeIt) return null; // waiting on Yes / No
  if ((d.phase === 'sun' || d.phase === 'w8') && !d.done.sweat && !d.done.howFriday) return 'sweat';
  return null;
}
const lineText = key => key === 'sleep' && S.dd.done.shorter ? LINES.sleepAfterOura : key === 'docyes' ? (!S.dd.done.note ? LINES.docyes : S.dd.appt?.failed ? 'Yes, try again.' : LINES.docyesAgain) : key === 'sweat' ? (S.dd.done.equip ? LINES.sweatAfterSetup : heroMoved() ? LINES.sweat : LINES.sweatAlt) : LINES[key];
const REPLY = { move: 'Elena can do Friday at 2:30 or 3:30.', checkin: SEED.calls[0].turns[3].text, sweat: SEED.calls[0].follow_up.plait_reply, reply: 'I saved that for your visit. Want me to ask Elena to walk through the equipment with you next time?' };
const LOOKUP_EFFORT = 'Logging your effort…';
const LOOKUP = { nights: '', listen: 'Finding something for your week…', effort: LOOKUP_EFFORT, move: 'Checking Elena’s Friday schedule…', thanks: '', sleep: '', docask: 'Checking your Monday calendar and Dr. Patel’s openings…', docyes: 'Booking with Dr. Patel…', checkin: '', sweat: 'Saving to your private visit notes…', reply: 'Saving to your private visit notes…' };

export function refresh() {
  if (!S.dd) return;
  if (S.screen === 'dchat') {
    // Keep keyboard focus on the same control (or the card it became) across the re-render.
    const el = document.activeElement, inView = view().contains(el);
    const typingIn = el?.id === 'dn-input', at = typingIn ? el.selectionStart : 0;
    const k = inView ? el.closest('[data-k]')?.dataset.k : null;
    const t = document.querySelector('.dn-thread'), atBottom = !t || d_follow || t.scrollHeight - t.scrollTop - t.clientHeight < 90, prev = t?.scrollTop;
    d_follow = false;
    render();
    if (atBottom) scrollThread(); else { const n = document.querySelector('.dn-thread'); if (n) n.scrollTop = prev; }
    if (typingIn) { const i = document.getElementById('dn-input'); i?.focus({ preventScroll: true }); i?.setSelectionRange(at, at); }
    else if (inView) (document.querySelector(`#view [data-k="${k}"]`) || document.getElementById('dn-input'))?.focus({ preventScroll: true });
  }
  else if (['drecords', 'dcare', 'dweaver', 'dweaverthread', 'dweaverask', 'dmsgs', 'delena', 'home', 'plan', 'progress', 'dchange', 'dvisit', 'dsummary', 'dcall', 'diag', 'book', 'train', 'profile', 'dassist', 'dlib', 'dlibc', 'dmeno', 'dexpect'].includes(S.screen)) rerender();
  renderControls();
  save();
}
// When the keyboard opens (the visual viewport shrinks), keep the latest turn and the draft in view.
let keyAtBottom = true;
document.addEventListener('scroll', e => { if (e.target?.classList?.contains('dn-thread')) { const t = e.target; keyAtBottom = t.scrollHeight - t.scrollTop - t.clientHeight < 90; } }, true);
window.visualViewport?.addEventListener('resize', () => { if (S.screen === 'dchat' && keyAtBottom) scrollThread(); });
document.addEventListener('focusin', e => { if (e.target?.id === 'dn-input' && keyAtBottom) setTimeout(scrollThread, 280); });
let d_follow = false; // her own message always brings the thread to the bottom
function scrollThread() { const t = document.querySelector('.dn-thread'); if (t) t.scrollTop = t.scrollHeight; }
function typing(text) { dropTyping(); push({ t: 'typing', text }); }
function dropTyping() { S.dd.msgs = S.dd.msgs.filter(m => m.t !== 'typing'); }

function complete(key) {
  const d = S.dd;
  if (!d || d.done[key]) return;
  if (!REPEATABLE.has(key)) d.done[key] = true;
  if (d.pending === key) d.pending = null;
  dropTyping();
  if (FLOW[key]) { d.lastReply = FLOW[key](); return; }
  if (key === 'move') {
    // Both Friday openings, from the seeded club schedule. Nothing changes until Diane picks and moves.
    push({ t: 'options', text: REPLY.move });
    d.hero = 'pending';
    if (!d.prefs.includes('coach')) d.prefs.push('coach');
  } else if (key === 'checkin') {
    push({ t: 'msg', who: 'plait', text: REPLY.checkin });
    push({ t: 'quiet' });
    d.checkin = true;
  } else if (key === 'nights') {
    d.sleepLog = [...(d.sleepLog || []), { date: clock().toISOString(), woke: 1, note: 'Woke up once last night', quick: true }];
    push({ t: 'msg', who: 'plait', text: 'Thanks. I’ve added that to your sleep notes.', links: [['user', 'Sleep notes', 'dnSleepDetail()']] });
  } else if (key === 'listen') {
    if (!d.done.resource) { d.done.resource = true;
      push({ t: 'msg', who: 'plait', text: MONDAY_TEXT, links: [['plan', 'Pilates · Mon 8 AM', `dnOpenPlanDay('${MONDAY_PILATES.toISOString()}')`], ['external', 'Stanford Medicine', STANFORD.url]] });
      push({ t: 'resource' }); }
  } else if (key === 'effort') {
    // Effort is the member's own rating for that booking, stored once and shown on its card.
    d.effort = { ...(d.effort || {}), [HERO.id]: 6 }; d.effortFresh = true;
    push({ t: 'logged', text: 'Effort logged · 6/10', links: [['dumb', 'Open Friday’s session', `dnBooking('${HERO.id}')`]] });
  } else if (key === 'reply') {
    // Diane asked for help with setup. The ask to Elena waits for her tap; nothing else goes to Elena.
    if (!d.prefs.includes('friday')) d.prefs.push('friday');
    const nb = strengthFor(5).find(x => x.at > clock());
    push({ t: 'msg', who: 'plait', text: 'Want me to ask Elena to start with setup next time?', src: nb ? `Your next session · ${DOW[nb.at.getDay()]} at ${time(nb.at).replace(':00', '')}` : undefined, actions2: [['Ask Elena', 'dnAskElena()']] });
  } else if (key === 'sweat') {
    push({ t: 'msg', who: 'plait', text: REPLY.sweat, action: ['View private note', "dnViewNote('q-sleep')"] });
    if (!d.notes.some(n => n.id === 'q-sleep')) d.notes.unshift({ id: 'q-sleep', for: 'Your clinician', text: SLEEP_NOTE.text, meta: 'Added Oct 25 from your conversation', fresh: true });
    d.sweat = true;
  }
}
/* Source chips: each opens the record Plait used, at the moment it used it. */
const CHIP = {
  elena: ['cal', 'Elena’s schedule', "dnRecord('elena')"],
  tuesday: ['user', 'Tuesday check-in', `dnSleepNote('${new Date(2026, 9, 20, 17, 0).toISOString()}')`],
  pilates: ['cal', 'Monday Pilates', "dnRecord('pilates')"],
  provider: ['cal', 'Dr. Patel’s schedule · Demo', "dnRecord('provider')"],
  gcal: ['cal', 'Google Calendar · Demo', "dnRecord('gcal')"],
  oura: ['heart', 'Oura · Oct 19–21', "dnOuraSheet()"],
  intake: ['lock', 'Your intake note · Sep 28', "dnNote('q-sleep')"],
};
// Plait's side of the turns after the move. Each runs once (complete() guards it) and returns
// what to say and which records to show. The same code answers a call cue or a text.
function plaitSays(text, chips = [], extra = {}) { push({ t: 'msg', who: 'plait', text, links: chips.length ? chips : undefined, ...extra }); return { text, chips }; }
function saveSleepNote() {
  const d = S.dd; if (d.done.note) return; d.done.note = true;
  const was = d.notes.find(n => n.id === 'q-sleep' && n.intake);
  d.notes = d.notes.filter(n => n.id !== 'q-sleep');
  d.notes.unshift({ id: 'q-sleep', for: 'Dr. Patel · Monday visit', text: 'Waking up around three, sweaty, and can’t get back to sleep. It’s been most nights for a few weeks.', meta: was ? 'From your intake, Sep 28 · updated on your call, Oct 21' : 'From your call · Wed, Oct 21', fresh: true });
}
// Books whatever Diane just said yes to. Returns what happened; never says "booked" on its own.
function bookVisit() {
  const d = S.dd, a = d.appt;
  if (!a || a.status === 'booked' || a.status === 'requested') return { already: true };
  const r = schedulerBook(apptAt());
  if (r.ok && r.requested) { a.status = 'requested'; a.failed = false; push({ t: 'rappt' }); window.logAction?.('booking', a.id, 'pending', 'Requested · not confirmed'); return r; }
  if (r.ok) { window.logAction?.('booking', a.id, 'done', `Confirmed · ${r.conf}`); a.status = 'booked'; a.conf = r.conf; a.bookedAt = clock().toISOString(); a.failed = false; a.stale = false; push({ t: 'rappt' }); return r; }
  if (r.why === 'taken' && r.next) { a.was = a.at; a.at = r.next.toISOString(); a.stale = true; }
  a.failed = r.why === 'down';
  return r;
}
const FLOW = {
  thanks() {
    const d = S.dd, answered = (d.sleepLog || []).some(e => clock() - new Date(e.date) < 1.5 * 864e5);
    if (answered) { d.done.skipSleep = true; return plaitSays('Anytime.'); }
    return plaitSays('How’d you sleep last night? You said Tuesday was rough.', d.intake?.sleep ? [CHIP.tuesday, CHIP.intake] : [CHIP.tuesday]);
  },
  shorter() { return plaitSays('Across the last three nights you brought in, it went from just under seven hours to just under six.', [CHIP.oura]); },
  sleep() { return plaitSays('Want me to see when she’s free?'); },
  docask() {
    const d = S.dd, open = schedulerOpenings();
    if (!open.length) { d.done.nodoc = true; return plaitSays('She doesn’t have anything Monday after Pilates that fits your calendar. Want me to look later in the week?', [CHIP.gcal, CHIP.provider]); }
    d.appt = { id: 'visit-patel-1', at: open[0].toISOString(), status: 'offered', ...PROVIDER };
    push({ t: 'sched' });
    push({ t: 'appt' });
    window.logAction?.('booking', 'visit-patel-1');
    return plaitSays(`She has a video visit Monday at ${spoken(open[0])}. That fits after Pilates. Want me to book it?`, [CHIP.gcal, CHIP.provider]);
  },
  docyes() {
    const d = S.dd;
    const r = bookVisit();
    push({ t: 'act', kind: 'book', ok: !!r.ok || !!r.already, text: r.ok && r.requested ? 'Visit requested · not confirmed yet' : r.ok || r.already ? 'Visit booked · Confirmed' : r.why === 'down' ? 'Booking didn’t go through' : 'That time filled · not booked' });
    if (!d.plainYes) { saveSleepNote(); push({ t: 'act', kind: 'note', ok: true, text: 'Private visit note saved' }); }
    const note = d.done.note; d.plainYes = false;
    if (r.ok && r.requested) { d.done.docyes = true; return plaitSays(`I sent the request for ${spoken(apptAt())}. It isn’t confirmed yet; I’ll tell you when the office confirms.${note ? ' I saved the sleep note for your visit.' : ''}`); }
    if (r.ok || r.already) { d.done.docyes = true; return plaitSays(`You’re set for ${spoken(apptAt())}.${note ? ' I saved what you said for your visit.' : ''}`); }
    d.done.docyes = false;
    if (r.why === 'taken' && r.next) return plaitSays(`${spoken(new Date(d.appt.was)).replace(/^./, c => c.toUpperCase())} just filled, so nothing’s booked yet. Dr. Patel also has ${spoken(r.next)} Monday by video. Want that one? Your sleep note is in your visit prep.`, [CHIP.provider]);
    if (r.why === 'taken') { d.done.nodoc = true; return plaitSays(`That time just filled, and she has nothing else Monday after Pilates. Nothing’s booked.${note ? ' I did save your sleep note.' : ''}`); }
    return plaitSays(`I couldn’t reach Dr. Patel’s office, so nothing’s booked yet.${note ? ' I did save your sleep note.' : ''} Want me to try again?`);
  },
};
// docyes may need a second yes (a new slot, or a retry), so its done flag is set only on success.
const REPEATABLE = new Set(['docyes']);

// Diane has spoken; show Plait working, then reply once.
function respond(key, wait) {
  const d = S.dd;
  d.pending = key;
  typing(LOOKUP[key]);
  refresh();
  later(wait ?? (key === 'move' || key === 'docask' ? 1700 : key === 'docyes' ? 1400 : 950), () => { if (d.pending === key) d.pending = null; complete(key); dropTyping(); refresh(); });
}
function say(key, mode) {
  const d = S.dd;
  if (d.pending || d.done[key]) return;
  const text = lineText(key);
  push(mode === 'voice' ? { t: 'voice', who: 'diane', text, dur: key === 'move' ? '0:07' : '0:09' } : { t: 'msg', who: 'diane', text });
  d_follow = true;
  respond(key);
}
// The draft grows the field up to four lines; the suggestion steps aside while she types.
export function dnDraft(el) {
  S.dd.draft = el.value; el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, 104)}px`;
  el.closest('.dn-compose')?.classList.toggle('typing', !!el.value.trim());
}
// Film and rehearsal: Diane's own wording for a scripted turn; Plait's reply is unchanged.
export function dnSayAs(key, text) { const d = S.dd; if (d.pending || d.done[key]) return; push({ t: 'msg', who: 'diane', text }); d_follow = true; respond(key); }
export function dnCheckinAsk() { say('checkin', 'text'); }
export function dnSuggest() { const k = nextLine(); if (k) say(k, 'text'); }
export function dnMic() {
  const d = S.dd, key = nextLine();
  if (d.pending || d.rec) return;
  if (!key) { toast('Try the suggested reply'); return; }
  d.rec = true; refresh();
  later(1400, () => { d.rec = false; say(key, 'voice'); });
}
export function dnSend() {
  const d = S.dd, text = d.draft.trim();
  if (!text || d.pending || d.busy) return;
  d.draft = ''; d_follow = true;
  const key = nextLine();
  // Plait's messages since Diane last spoke: an open question there takes her own words.
  const lastHers = d.msgs.map(m => m.who).lastIndexOf('diane');
  const askedSinceHer = d.msgs.slice(lastHers + 1).filter(m => m.who === 'plait' && m.text).map(m => m.text);
  const step = storyStep({ next: key, expected: key && lineText(key), text, askedSinceHer });
  if (step) { if (normalize(text) === normalize(lineText(step))) say(step, 'text'); else dnSayAs(step, text); return; }
  // Anything else goes to the coordinator agent, which hands it to a specialist (diane-agent.js).
  window.dnCoordinate(text);
}
/* ---------- what the schedule agent may read and start ---------- */
// The step the story can take next, so an agent can only start a change that's actually open.
export function dnNextStep() { return nextLine(); }
// Run one open step as if Diane had asked in the thread; her message is already there.
export function dnRunStep(key) { const d = S.dd; if (d.pending || d.done[key] || nextLine() !== key) return false; d_follow = true; respond(key); return true; }
// Real openings: Elena's for the session Diane needs to move, Dr. Patel's that fit her calendar.
export function dnOpenings(who) {
  const d = S.dd;
  if (who === 'doctor') return schedulerOpenings().map(t => ({ at: t.toISOString(), when: dayTime(t), with: PROVIDER.name, format: PROVIDER.format, minutes: PROVIDER.minutes }));
  if (heroMoved()) return [];
  return [['1430', d.taken], ['1530', d.taken2]].filter(([, gone]) => !gone).map(([slot]) => { const t = at(addDays(HERO.from, 1), +slot.slice(0, 2), +slot.slice(2)); return { at: t.toISOString(), when: dayTime(t), with: 'Elena', minutes: 30, replaces: `Strength with Elena, ${dayTime(HERO.from)}` }; });
}
export function dnBookVisit() {
  const d = S.dd;
  if (!d.appt || d.appt.status === 'booked' || d.pending || d.call) return;
  push({ t: 'msg', who: 'diane', text: 'Book it.' });
  d.pending = 'book'; typing('Booking with Dr. Patel…'); refresh();
  later(1200, () => {
    d.pending = null; dropTyping();
    const r = bookVisit();
    if (r.ok) { d.done.docyes = true; plaitSays(`You’re booked for Monday at ${spoken(apptAt())} with Dr. Patel.`); }
    else if (r.why === 'taken' && r.next) plaitSays(`That time just filled, so nothing’s booked yet. Dr. Patel also has ${spoken(r.next)} Monday by video.`, [CHIP.provider]);
    else if (r.why === 'taken') { d.done.nodoc = true; plaitSays('That time just filled, and nothing else is open Monday after ten. Nothing’s booked.'); }
    else plaitSays('I couldn’t reach Dr. Patel’s office, so nothing’s booked yet. You can try again.');
    refresh();
  });
}
// The records behind each source chip.
export function dnRecord(which) {
  const row = (a, b, cls = '') => `<div class="dn-set ${cls}"><span>${a}</span><b>${b}</b></div>`;
  if (which === 'elena') {
    const taken = S.dd.taken;
    openSheet(`<div class="dn-detail"><span class="lbl">Elena’s schedule · Fri, Oct 23</span><p class="xs muted" style="margin:6px 0 10px">Club schedule · checked Wed, Oct 21 at 6:41 PM</p>
      <div class="card dn-list">${row('1:00 PM', 'Booked')}${row('2:30 PM', taken ? 'Just taken' : heroMoved() && S.dd.slot === '1430' ? 'Yours' : 'Open · 30 min')}${row('3:30 PM', heroMoved() && S.dd.slot === '1530' ? 'Yours' : 'Open · 30 min')}${row('4:30 PM', 'Booked')}</div>
      <button class="btn ghost" style="margin-top:12px" onclick="closeSheet()">Done</button></div>`);
  } else if (which === 'pilates') {
    openSheet(`<div class="dn-detail"><span class="lbl">Your calendar · Mon, Oct 26</span><p class="h2" style="margin:6px 0 10px">Reformer Pilates</p>
      <div class="card dn-list">${row('When', '8:00 – 8:50 AM')}${row('Source', 'Your routine, kept in your plan')}${row('You said', '“After ten should be fine.”')}</div>
      <button class="btn ghost" style="margin-top:12px" onclick="closeSheet()">Done</button></div>`);
  } else if (which === 'gcal') {
    const [a, b] = workBlock(), conflict = PATEL_OPENINGS.filter(t => t < b && new Date(+t + PROVIDER.minutes * 60e3) > a);
    openSheet(`<div class="dn-detail"><span class="lbl">Google Calendar · Demo · Mon, Oct 26</span><p class="xs muted" style="margin:6px 0 10px">A demo calendar connection with illustrative events. Read only; Plait hasn’t written to it.</p>
      <div class="card dn-list">${row('8:00 – 8:50 AM', 'Reformer Pilates · your Plait plan')}${row(`${time(a)} – ${time(b)}`, 'Work block · Google Calendar · Demo')}${S.dd.appt?.status === 'booked' ? row(time(apptAt()), 'Video visit · Dr. Patel · in your Plait plan') : ''}</div>
      ${conflict.length ? `<p class="xs" style="margin:10px 2px 0">${conflict.map(t => time(t)).join(', ')} with Dr. Patel overlaps your work block, so Plait didn’t offer it.</p>` : ''}
      <button class="btn ghost" style="margin-top:12px" onclick="closeSheet()">Done</button></div>`);
  } else if (which === 'provider') {
    const open = schedulerOpenings().map(t => t.toISOString()), mine = S.dd.appt?.status === 'booked' ? S.dd.appt.at : null;
    const [wa, wb] = workBlock(), clash = t => t < wb && new Date(+t + PROVIDER.minutes * 60e3) > wa;
    const st = t => mine === t.toISOString() ? (S.dd.appt.status === 'booked' ? 'Yours · confirmed' : 'Yours · requested') : clash(t) ? 'Overlaps your work block' : open.includes(t.toISOString()) ? 'Open · video' : 'Filled';
    openSheet(`<div class="dn-detail"><span class="lbl">Dr. Patel’s schedule · Demo</span><p class="xs muted" style="margin:6px 0 10px">${PROVIDER.clinic} · Mon, Oct 26 · a simulated scheduler, checked against your calendar</p>
      <div class="card dn-list">${PATEL_OPENINGS.map(t => row(time(t), st(t))).join('')}</div>
      <p class="xs muted" style="margin:10px 2px 0">Your calendar that morning: Pilates 8:00 – 8:50 AM, work block ${time(wa)} – ${time(wb)}.</p>
      <button class="btn ghost" style="margin-top:12px" onclick="closeSheet()">Done</button></div>`);
  }
}
// Appointment details: from the receipt, Plan and Home. Links to the private summary for it.
export function dnAppt() {
  const a = S.dd.appt; if (!a) return;
  const at = apptAt(), booked = a.status === 'booked';
  const rows = [['When', `${DOW[at.getDay()]}, ${MON[at.getMonth()]} ${at.getDate()} · ${time(at)}`], ['Provider', `${a.name} · ${a.role}`], ['Format', `${a.format} · ${a.minutes} min`], ['Clinic', a.clinic], ['Coverage', a.coverage], ['Sent to the clinic', `“${a.reason}”`], ['Status', booked ? `Confirmed · ${a.conf}` : a.status === 'requested' ? 'Requested · not confirmed yet' : a.failed ? 'Not booked · couldn’t reach the office' : 'Not booked yet'], ['Calendar', 'In your Plait plan · not written to Google Calendar']];
  openSheet(`<div class="dn-detail"><span class="lbl">Appointment</span><p class="h2" style="margin:6px 0 10px">Video visit with Dr. Patel</p>
    <div class="card dn-list">${rows.map(([x, y]) => `<div class="dn-set"><span>${x}</span><b>${y}</b></div>`).join('')}</div>
    <p class="xs muted" style="margin:10px 2px 0">On your Plait plan. Your sleep note stays in Visit prep; only “${a.reason}” goes to the clinic.</p>
    ${booked ? `<button class="btn" style="margin-top:14px" onclick="closeSheet();dnGo('dsummary')">Prepare visit summary</button>` : `<button class="btn" style="margin-top:14px" onclick="closeSheet();dnOpenChat(S.screen)">Back to the conversation</button>`}
    ${S.dd.notes.some(n => n.id === 'q-sleep') ? `<button class="btn ghost" style="margin-top:8px" onclick="closeSheet();dnNote('q-sleep')">Sleep note in Visit prep</button>` : ''}
    <button class="btn ghost" style="margin-top:8px" onclick="closeSheet()">Done</button></div>`);
}
// Visit prep, scrolled to one note.
export function dnNote(id) {
  dnGo('dvisit');
  setTimeout(() => { const el = document.getElementById(`note-${id}`); if (!el) return; el.scrollIntoView({ block: 'center' }); el.classList.add('dn-flash'); setTimeout(() => el.classList.remove('dn-flash'), 1200); }, 60);
}
// Move session. A second tap, or a tap after the slot passed, does nothing.
// If Friday 2:30 was taken meanwhile, Thursday stays booked and the backup is offered.
const slotLabel = slot => (slot === '1530' ? '3:30 PM' : '2:30 PM');
// Diane picks one of Elena's Friday openings; the proposal card follows her pick.
export function dnPick(slot) {
  const d = S.dd;
  if (d.hero !== 'pending' || heroExpired() || d.moving) return;
  d.pick = slot;
  window.logAction?.('move', HERO.id);
  refresh();
}
// Move session. Confirms on the existing booking ID; Thursday stays booked until it succeeds.
// A second tap, or a tap after the slot passed, does nothing. If 2:30 was just taken, the
// card falls back to 3:30 and Thursday is untouched.
export function dnAccept(slot = S.dd.pick || '1430') {
  const d = S.dd;
  if (d.hero !== 'pending' || heroExpired() || d.moving) return;
  if (slot === '1530' && d.taken2) {
    if (!d.done.taken2) { d.done.taken2 = true; push({ t: 'msg', who: 'plait', text: 'Three-thirty just filled too, so Thursday is still booked. Want me to look for another time with Elena?', action: ['Find another time', 'dnFindAnother()'] }); }
    refresh(); return;
  }
  if (slot === '1430' && d.taken) {
    if (!d.done.taken) {
      d.done.taken = true;
      if (!d.call) push({ t: 'msg', who: 'plait', text: 'Two-thirty was just taken, so Thursday is still booked. She still has three-thirty.', links: [CHIP.elena] });
      d.pick = '1530';
    }
    refresh();
    return;
  }
  d.moving = true;
  if (d.code && d.code.slot !== slot) d.code.voided = 'rescheduled';
  d.slot = slot; d.pick = slot; d.hero = 'moved'; d.justMoved = true; d.moving = false;
  window.logAction?.('move', HERO.id, 'done', `Moved to Friday at ${slotLabel(slot)}`);
  push({ t: 'receipt' });
  refresh();
  later(1600, () => { d.justMoved = false; });
}
// "View in Book": the schedule on Friday with the moved session in the day's list.
export function dnViewInBook() {
  const c = clock(), fri = heroTo();
  S.bookTab = 'move'; S.cf = 'all';
  S.day = Math.max(0, Math.round((new Date(fri.getFullYear(), fri.getMonth(), fri.getDate()) - new Date(c.getFullYear(), c.getMonth(), c.getDate())) / 864e5));
  dnGo('book');
}
// Book → "Find a time that works": the same thread, carrying the day and activity Diane was looking at.
export function dianeFindTime() {
  if (!S.dd || S.bookTab !== 'move') return '';
  return `<div class="dn-findtime"><button class="btn sm ghost" onclick="dnFindTime()">${ic('mic', 14)} Find a time that works</button></div>`;
}
export function dnFindTime() {
  const d = S.dd, c = clock(), day = new Date(c.getFullYear(), c.getMonth(), c.getDate() + (S.day || 0));
  const what = { all: 'Any class', strength: 'Strength', engine: 'Cardio', flow: 'Flow' }[S.cf] || 'Any class';
  const text = `From Book · ${short(day)} · ${what}`;
  const last = [...d.msgs].reverse().find(m => m.t === 'ctx');
  if (!last || last.text !== text) push({ t: 'ctx', text });
  dnOpenChat('book');
}
function askNights() {
  const d = S.dd; if (d.done.nightsAsk) return;
  d.done.nightsAsk = true; d.deferNights = false;
  push({ t: 'msg', who: 'plait', text: 'You mentioned waking up around three earlier this week. How have the last couple of nights been?', links: [['user', 'Tuesday check-in', `dnSleepNote('${SLEEP_CHECKINS[2].date.toISOString()}')`]] });
}
export function dnFindAnother() {
  const d = S.dd;
  if (d.pending || d.done.rebookAsk) { if (S.screen !== 'dchat') dnOpenChat(S.screen); return; }
  if (S.screen !== 'dchat') dnOpenChat(S.screen);
  d.done.rebookAsk = true;
  push({ t: 'msg', who: 'diane', text: 'Can you find another time with Elena?' });
  d.pending = 'rebook'; typing('Looking for a time with Elena…'); refresh();
  later(1500, () => {
    if (d.done.rebook) return;
    d.done.rebook = true; d.pending = null; dropTyping();
    push({ t: 'msg', who: 'plait', text: 'Elena has Monday at 2:30.', src: "Checked Elena's club schedule" });
    push({ t: 'rebook' });
    refresh();
  });
}
export function dnRebook() { if (S.dd.rebook) return; S.dd.rebook = true; refresh(); }
export function dnRevise() {
  const d = S.dd;
  if (S.screen !== 'dchat') dnOpenChat(S.screen);
  const w = weekOf(clock()) + 1;
  if (d.pending || d.msgs.some(m => m.t === 'week' && m.w === w)) { scrollThread(); return; }
  d.pending = 'revise'; typing(''); refresh();
  later(900, () => {
    d.pending = null; dropTyping();
    push({ t: 'msg', who: 'plait', text: "Here's next week around your Pilates. Nothing changes until you confirm.", src: 'Uses your Tuesday and Friday afternoons. Pilates and your Saturday walk stay as they are' });
    push({ t: 'week', w });
    refresh();
  });
}
export function dnKeepWeek() { if (S.dd.weekKept) return; S.dd.weekKept = true; toast('Next week confirmed'); refresh(); }

// Opening the thread remembers where Diane came from, including Book's scroll position.
export function dnOpenChat(from) {
  const d = S.dd;
  if (from && from !== 'dchat' && from !== 'dcall') { d.back = from; d.scroll[from] = view().scrollTop; }
  go('dchat'); scrollThread(); save();
}
// The thread's back action is always Messages. A Why link still returns to its card.
export function dnThreadBack() {
  const d = S.dd;
  if (d.whyCard) { dnBack(); return; }
  if (d.back && d.back !== 'dmsgs' && d.back !== 'dchat') d.ret.dmsgs = d.back;
  go('dmsgs', true); view().scrollTop = 0; save();
}
export function dnBack() {
  const d = S.dd, to = d.back || 'home';
  go(to, true);
  view().scrollTop = d.scroll[to] || 0;
  if (d.whyCard?.screen === to) { const id = d.whyCard.id; d.whyCard = null; setTimeout(() => { const el = document.getElementById(`why-${id}`); if (!el) return; el.scrollIntoView({ block: 'center' }); el.classList.add('dn-flash'); setTimeout(() => el.classList.remove('dn-flash'), 1200); }, 40); }
  save();
}
export function dnGo(screen) { const d = S.dd; if (d && S.screen !== screen) { d.ret[screen] = S.screen; d.scroll[S.screen] = view().scrollTop; } go(screen); save(); }
export function dnRet(screen, fallback) { const to = S.dd?.ret[screen]; go(to && to !== screen ? to : fallback, true); if (S.screen === 'dchat') scrollThread(); else view().scrollTop = S.dd.scroll[S.screen] || 0; save(); }

/* ---------- call mode ----------
 * connecting (the Plait mark settles in) → listening (Diane's caption advances with her
 * scripted voice) → looking (Plait checks Elena's schedule) → speaking (Plait's reply,
 * captioned and voiced) → ready (the proposal is waiting in the thread).
 * Diane's line goes into the thread when she finishes; Plait's reply when it starts
 * speaking. Captions update in place so the orb's motion never restarts mid-sentence.
 * Audio is the browser's speech synthesis reading the scripted lines; with no speech
 * support, or with sound off, captions run on a timer at the same pace.
 */
const CALL_LABEL = { connecting: 'Connecting…', listening: 'Listening', looking: 'Listening', speaking: 'Speaking', ready: 'Listening', idle: 'Listening' };
const CALL_LINE = { move: 'I can’t make Thursday. My mom needs me at her appointment. Is Elena free Friday?' };
export const callLog = [];               // what the call did, in order: for checking audio and captions
let soundOn = true;
function pickVoice(prefer) {
  const vs = window.speechSynthesis?.getVoices?.() || [];
  for (const name of prefer) { const v = vs.find(x => x.name.includes(name) && x.lang.startsWith('en')); if (v) return v; }
  return vs.find(x => x.lang.startsWith('en-US')) || vs[0] || null;
}
const VOICE = { diane: ['Samantha', 'Allison', 'Ava', 'Google US English', 'Microsoft Aria', 'Zira'], plait: ['Karen', 'Moira', 'Serena', 'Google UK English Female', 'Microsoft Sonia', 'Hazel'] };
// Speak `text` as `who`, calling onWord(captionSoFar) as it goes and onEnd once.
function speak(call, who, text, onWord, onEnd) {
  // Film mode: lines come from pre-rendered clips, timed to the clip, logged for the audio mix.
  if (window.__film) { window.__film.speak(who, text, onWord, () => { if (S.dd?.call === call) onEnd(); }); return; }
  const words = text.split(' ');
  const perWord = 330; // captions keep reading pace under reduced motion; only movement is removed
  let i = 0, boundary = false, ended = false, audio = false;
  const alive = () => S.dd?.call === call && !ended;
  const finish = why => { if (!alive()) return; ended = true; onWord(text); callLog.push({ ev: 'caption-done', who, why }); onEnd(); };
  const tick = () => {
    if (!alive() || boundary) return;
    if (who === 'diane' && call.muted) { later(200, tick); return; }
    onWord(words.slice(0, ++i).join(' '));
    callLog.push({ ev: 'caption', who, words: i });
    if (i < words.length) later(perWord, tick);
    else if (!audio) later(350, () => finish('timer'));
  };
  const synth = window.speechSynthesis;
  if (soundOn && synth && window.SpeechSynthesisUtterance) {
    const u = new SpeechSynthesisUtterance(text.replace('2:30', 'two thirty').replace('3:30', 'three thirty'));
    const v = pickVoice(VOICE[who]); if (v) u.voice = v;
    u.rate = who === 'diane' ? 1.02 : 1; u.pitch = who === 'diane' ? 1.05 : 0.95;
    u.onstart = () => { audio = true; callLog.push({ ev: 'audio-start', who, voice: v?.name || 'default' }); };
    u.onboundary = e => {
      if (!alive() || e.name !== 'word') return;
      boundary = true;
      const n = text.slice(0, e.charIndex + e.charLength).split(' ').length;
      if (n > i) { i = n; onWord(words.slice(0, i).join(' ')); callLog.push({ ev: 'caption', who, words: i, from: 'audio' }); }
    };
    u.onend = () => { callLog.push({ ev: 'audio-end', who }); finish('audio'); };
    u.onerror = e => { callLog.push({ ev: 'audio-error', who, error: e.error }); audio = false; if (i >= words.length) finish('timer'); };
    synth.cancel();
    synth.speak(u);
    // Some voices never fire onend; never let the call hang on that.
    const safety = () => (call.muted ? later(1000, safety, true) : finish('safety'));
    later(words.length * 600 + 2500, safety, true);
  }
  later(soundOn ? 250 : 0, tick);
}
function setCallState(call, state) {
  call.state = state;
  setTimeout(renderControls, 0);
  callLog.push({ ev: 'state', state });
  const root = document.querySelector('.dn-call');
  if (!root || S.screen !== 'dcall') return;
  root.className = `dn-call ${state}`;
  root.querySelector('.dn-state').textContent = CALL_LABEL[state];
  const work = root.querySelector('.dn-work'); work.textContent = state === 'looking' ? (call.lookingLabel || '') : ''; work.hidden = state !== 'looking';
  paintChips(call);
  // One live caption: Diane's while she speaks, Plait's while it speaks, nothing in between.
  const cap = root.querySelector('.dn-cap'), who = state === 'listening' ? 'Diane' : state === 'speaking' || state === 'ready' ? 'Plait' : '';
  cap.hidden = !who || (who === 'Diane' && !call.heard);
  cap.querySelector('.dn-cap-who').textContent = who;
  cap.querySelector('.dn-cap-text').textContent = who === 'Diane' ? call.heard : who === 'Plait' ? call.said : '';
  cap.classList.remove('dn-cap-in'); void cap.offsetWidth; if (who) cap.classList.add('dn-cap-in');
  root.querySelector('.dn-callcard').hidden = !(state === 'ready' && call.key === 'move');
  const note = root.querySelector('.dn-callnote');
  note.textContent = state === 'ready' ? (call.key === 'move' ? 'Both times are in your thread. Nothing moves until you choose.' : 'Saved to your thread.') : state === 'idle' ? 'Plait is here when you need it.' : '';
}
function paintSched(call) {
  const box = document.querySelector('.dn-call .dn-callcard'); if (!box) return;
  const show = !!(call.chips || []).find(c => c[1] === 'Google Calendar · Demo') && S.dd.appt;
  box.hidden = !show; box.innerHTML = show ? schedInner() : '';
}
function paintChips(call) {
  paintSched(call);
  const box = document.querySelector('.dn-call .dn-callchips'); if (!box) return;
  box.innerHTML = (call.chips || []).map(([icn, label, target]) => `<button class="dn-link dn-chip-in" onclick="${target}">${I(icn, 13)}${esc(label)}</button>`).join('');
}
function setCaption(_, text) { const cap = document.querySelector('.dn-call .dn-cap'); if (!cap) return; cap.hidden = !text; cap.querySelector('.dn-cap-text').textContent = text; }
export function dnCall() {
  const d = S.dd;
  if (d.pending) { toast('Plait is still replying in the thread'); return; }
  const key = nextLine();
  callLog.length = 0;
  const call = d.call = { state: 'connecting', heard: '', said: '', key, started: Date.now(), wrote: false };
  callLog.push({ ev: 'state', state: 'connecting' });
  window.speechSynthesis?.getVoices?.(); // warm the voice list during the entrance
  go('dcall');
  later(1100, () => {
    if (d.call !== call) return;
    if (!key) { setCallState(call, 'idle'); return; }
    setCallState(call, 'listening');
    const line = CALL_LINE[key] || lineText(key);
    speak(call, 'diane', line, t => { call.heard = t; setCaption('.you', t); }, () => {
      // Diane finished: her words join the thread, and Plait starts working.
      call.marker = push({ t: 'call', dur: 'in progress', at: clock().toISOString() });
      push({ t: 'msg', who: 'diane', text: lineText(key), via: 'call' });
      call.wrote = true; call.key = key; d.pending = key; save();
      const reply = () => {
        if (d.call !== call) return;
        d.pending = null; complete(key); dropTyping(); save();
        const r = FLOW[key] ? d.lastReply : { text: REPLY[key], chips: key === 'move' ? [CHIP.elena] : [] };
        call.chips = r.chips; call.said = ''; setCallState(call, 'speaking');
        speak(call, 'plait', r.text, t => { call.said = t; setCaption('.plait', t); }, () => { call.turn = key === 'move' ? 'choose' : turnAfter(); call.heard = ''; setCallState(call, 'listening'); renderControls(); });
      };
      if (LOOKUP[key]) { call.lookingLabel = LOOKUP[key]; setCallState(call, 'looking'); later(key === 'move' ? 1500 : 1200, reply); } else reply();
    });
  });
}
/* ---------- live turns on the call ----------
 * After Plait reads the times, the call listens again. Diane's turns come from a presenter
 * cue (scripted audio), so the demo waits for her. A time choice selects the slot; only an
 * explicit yes after Plait reads it back moves the booking, through the same dnAccept as the
 * thread, so the record changes at most once. "Done" is said only after the update succeeds.
 */
const CUE_TEXT = { time: 'Two-thirty.', other: 'Actually, three-thirty.', yes: 'Yes, please.', unclear: 'Yes.', silent: '', nodoc: 'Not right now.' };
const slotWord = slot => (slot === '1530' ? 'three-thirty' : 'two-thirty');
// The turn the call waits on after Plait speaks: the next thing Diane can say, if any.
function turnAfter() { const k = nextLine(); return k && FLOW[k] ? k : 'done'; }
function callSay(call, who, text, after, pushed) {
  if (who === 'diane') {
    call.heard = ''; call.said = ''; setCallState(call, 'listening');
    speak(call, 'diane', text, t => { call.heard = t; setCaption('.you', t); }, () => { push({ t: 'msg', who: 'diane', text, via: 'call' }); save(); after?.(); });
  } else {
    call.said = ''; setCallState(call, 'speaking');
    if (!pushed) push({ t: 'msg', who: 'plait', text });
    speak(call, 'plait', text, t => { call.said = t; setCaption('.plait', t); }, () => { call.heard = ''; call.busy = false; setCallState(call, 'listening'); save(); renderControls(); after?.(); });
  }
}
// A turn after the move: Diane's line, Plait's quiet work line, then Plait's reply with its records.
function flowCue(call, key) {
  const d = S.dd;
  callSay(call, 'diane', lineText(key), () => {
    call.key = key; d.pending = key; save();
    const reply = () => {
      if (d.call !== call) return;
      d.pending = null; complete(key); save();
      const r = d.lastReply; call.chips = r.chips;
      callSay(call, 'plait', r.text, () => { call.turn = turnAfter(); renderControls(); }, true);
    };
    if (key === 'docask') {
      call.lookingLabel = 'Checking your Monday calendar…'; setCallState(call, 'looking');
      later(900, () => { if (d.call !== call) return; call.lookingLabel = 'Checking Dr. Patel’s openings…'; const w = document.querySelector('.dn-call .dn-work'); if (w) { w.textContent = call.lookingLabel; w.classList.remove('dn-workswap'); void w.offsetWidth; w.classList.add('dn-workswap'); } });
      later(1900, reply);
    } else if (key === 'docyes') {
      call.lookingLabel = 'Booking visit…'; setCallState(call, 'looking');
      later(900, () => { if (d.call !== call) return; call.lookingLabel = 'Saving private visit note…'; const w = document.querySelector('.dn-call .dn-work'); if (w) { w.textContent = call.lookingLabel; w.classList.remove('dn-workswap'); void w.offsetWidth; w.classList.add('dn-workswap'); } });
      later(1800, reply);
    } else if (LOOKUP[key]) { call.lookingLabel = LOOKUP[key]; setCallState(call, 'looking'); later(1300, reply); } else reply();
  });
}
export function dnCue(kind) {
  const d = S.dd, call = d?.call;
  if (!call || call.state !== 'listening' || call.muted || call.busy || !call.turn || call.turn === 'done') return;
  call.busy = true; call.chips = call.turn === 'choose' ? call.chips : []; renderControls();
  const readback = slot => `Want me to move Thursday to Friday at ${slotWord(slot)} with Elena? It’s still included.`;
  if (kind === 'silent') {
    const nudge = { choose: 'Take your time. Two-thirty or three-thirty?', confirm: 'Take your time. Just say yes when you’re ready.' }[call.turn] || 'I’m here. Take your time.';
    callSay(call, 'plait', nudge); return;
  }
  if (kind === 'nodoc') { callSay(call, 'diane', CUE_TEXT.nodoc, () => { d.done.nodoc = true; callSay(call, 'plait', 'No problem. It’ll be here when you’re ready.', () => { call.turn = turnAfter(); renderControls(); }); }); return; }
  if (kind === 'flow') { flowCue(call, call.turn); return; }
  if (kind === 'plainyes' && call.turn === 'docyes') { d.plainYes = true; callSay(call, 'diane', 'Yes.', () => { call.key = 'docyes'; d.pending = 'docyes'; call.lookingLabel = 'Booking with Dr. Patel…'; setCallState(call, 'looking'); later(1200, () => { if (d.call !== call) return; d.pending = null; complete('docyes'); const r = d.lastReply; call.chips = r.chips; callSay(call, 'plait', r.text, () => { call.turn = turnAfter(); renderControls(); }, true); }); }); return; }
  callSay(call, 'diane', CUE_TEXT[kind], () => {
    if (kind === 'time' || kind === 'other') {
      const slot = kind === 'time' ? '1430' : '1530';
      dnPick(slot); call.turn = 'confirm';
      callSay(call, 'plait', readback(slot));
    } else if (kind === 'unclear' && call.turn === 'choose') {
      callSay(call, 'plait', 'Two-thirty or three-thirty?');
    } else if ((kind === 'yes' || kind === 'unclear') && call.turn === 'confirm') {
      call.lookingLabel = 'Moving your session…'; setCallState(call, 'looking');
      later(900, () => {
        if (d.call !== call) return;
        const wanted = d.pick; dnAccept(wanted);
        if (heroMoved()) { callSay(call, 'plait', `Okay, Friday at ${slotWord(d.slot)} is yours. Same coach.`, () => { call.turn = turnAfter(); renderControls(); }); }
        else { call.turn = 'confirm'; call.chips = [CHIP.elena]; callSay(call, 'plait', `${slotWord(wanted).replace(/^./, c => c.toUpperCase())} was just taken, so Thursday is still booked. She still has ${slotWord(d.pick)}. Want that one?`); }
      });
    } else callSay(call, 'plait', call.turn === 'choose' ? 'Two-thirty or three-thirty?' : 'Should I move it?');
  });
}
// Mute stops Diane's side: her voice and captions pause until she unmutes. Plait keeps going.
export function dnMute() {
  const call = S.dd?.call; if (!call) return;
  call.muted = !call.muted; callLog.push({ ev: call.muted ? 'muted' : 'unmuted' });
  renderControls(); // Diane's cues are unavailable while she's muted
  const synth = window.speechSynthesis;
  if (call.state === 'listening') { if (call.muted) synth?.pause(); else synth?.resume(); }
  const root = document.querySelector('.dn-call'); if (!root) return;
  const b = root.querySelector('.dn-cbtn'); b.classList.toggle('on', call.muted); b.setAttribute('aria-pressed', String(call.muted)); b.innerHTML = `${ic(call.muted ? 'micoff' : 'mic', 22)}<span>${call.muted ? 'Unmute' : 'Mute'}</span>`;
  root.querySelector('.dn-mutednote').hidden = !call.muted;
  if (call.muted && call.state === 'listening') root.querySelector('.dn-cap').hidden = true; else if (call.heard && call.state === 'listening') root.querySelector('.dn-cap').hidden = false;
}
export function dnSound() { soundOn = !soundOn; if (!soundOn) window.speechSynthesis?.cancel(); const b = document.querySelector('.dn-sound'); if (b) { b.setAttribute('aria-pressed', String(soundOn)); b.textContent = soundOn ? 'Sound on' : 'Sound off'; } }
// End call and Type instead land in the same thread. If Plait hadn't replied yet,
// the reply finishes in the thread; if Diane hadn't finished speaking, nothing was said.
export function dnEndCall() {
  const d = S.dd, call = d.call;
  d.call = null;
  window.speechSynthesis?.cancel(); // releases the (scripted) audio session
  callLog.push({ ev: 'ended', state: call?.state });
  if (call && call.state !== 'connecting') {
    const secs = Math.max(3, Math.round((Date.now() - call.started) / 1000));
    const dur = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
    if (call.marker) call.marker.dur = dur; else push({ t: 'call', dur, at: clock().toISOString() });
  }
  if (call?.key && d.pending === call.key) { go('dchat'); respond(call.key, 900); }
  else { go('dchat'); refresh(); }
  scrollThread();
  setTimeout(() => document.getElementById('dn-input')?.focus({ preventScroll: true }), 0);
}

/* ---------- presenter controls ---------- */
export function dnJump(phase) {
  const d = S.dd;
  if (!d || d.pending || d.call) return;
  d.hsel = null; d.pw = null; d.pday = null; // selections follow the new "today"
  if (phase === 'fri' && d.phase === 'wed') {
    d.phase = 'fri';
    syncToday();
    dnEnsureCode();
  } else if (phase === 'sun' && (d.phase === 'wed' || d.phase === 'fri')) {
    d.phase = 'sun';
    if (d.code && !d.code.used) d.code.expiredSeen = true;
    syncToday();
    if (d.checkin && !d.paused && !d.done.sunday) {
      d.done.sunday = true;
      push({ t: 'day', at: clock().toISOString(), time: true });
      // Attendance comes from the record, never from the clock.
      if (heroMoved() && d.att && !d.att.missed) { push({ t: 'msg', who: 'plait', text: `How did Friday at ${friTime()} work for you?`, src: `${SOURCE[d.att.source]} · Fri, Oct 23` }); d.done.howFriday = true; }
      else if (heroMoved()) { push({ t: 'msg', who: 'plait', text: 'Were you able to make it Friday?', actions: [['Yes, I made it', 'dnMadeIt(true)'], ['No, I missed it', 'dnMadeIt(false)']] }); d.done.askMadeIt = true; }
      else if (d.hero === 'pending') push({ t: 'msg', who: 'plait', text: `Friday's ${friTime()} with Elena passed before you moved it. Want me to look for another time?`, action: ['Find another time', 'dnFindAnother()'] });
      else push({ t: 'msg', who: 'plait', text: "Thursday's strength session wasn't checked in. Want to plan next week around Pilates?", action: ['Plan next week', 'dnRevise()'] });
      if (window.ouraOn?.()) {
        push({ t: 'msg', who: 'plait', text: 'Your nights were shorter this week, and you noted waking around three. Want to do anything with that?', links: [CHIP.oura, ['user', 'Your note · Oct 20', `dnSleepNote('${new Date(2026, 9, 20, 17, 0).toISOString()}')`]] });
        push({ t: 'sunchoices' });
      }
      toast('New message from Plait');
    } else if (!d.checkin || d.paused) toast(d.checkin ? 'Check-ins are paused, so Plait stays quiet' : 'Diane never asked for a Sunday text, so Plait stays quiet');
  } else if (phase === 'r27' && !['onb', 'r27'].includes(d.phase)) {
    const next = (d.reminders || []).filter(r => r.status === 'scheduled').map(r => r.at).sort()[0]; if (!next) return;
    d.r27At = next; d.phase = 'r27'; syncToday(); dnOpenChat(S.screen);
  } else if (phase === 'tue' && d.phase === 'sun') {
    d.phase = 'tue'; syncToday();
  } else if (phase === 'tue2' && d.phase === 'tue') {
    d.phase = 'tue2'; syncToday();
  } else if (phase === 'w8' && ['sun', 'tue', 'tue2'].includes(d.phase) && heroMoved() && d.att && !d.att.missed) {
    d.phase = 'w8';
    syncToday();
    if (d.checkin && !d.paused && !d.done.w8) {
      d.done.w8 = true;
      push({ t: 'gap', text: 'Earlier messages · Oct 26 – Nov 21' });
      push({ t: 'day', at: clock().toISOString(), time: true });
      push({ t: 'msg', who: 'plait', text: 'Eight weeks in. Want to look back before your next visit?', action: ['See my progress', "dnGo('progress')"] });
    }
    dnGo('progress');
  } else return;
  refresh();
}
// The session after Friday: where Elena sees Diane's request.
function nextSessionId() { const s = strengthFor(5).find(x => x.at > heroTo()); return s ? s.id : null; }
// Ask Elena: the equipment request goes to Elena's next-session view only when Diane taps.
// The sleep note never goes to Elena; it stays in Diane's private visit notes.
export function dnAskElena(quiet) {
  const d = S.dd;
  if (d.elenaReq || d.pending) return;
  // Exactly what Diane approved, attached to her next session, in Elena's thread. Nothing else goes.
  const sid = nextSessionId(), sess = strengthFor(5).find(x => x.id === sid);
  d.elenaReq = { status: 'sending', session: sid, text: 'Walk Diane through the equipment setup' };
  const e = d.elena, m = { id: ++e.n, who: 'diane', kind: 'request', text: 'Could we start with an equipment walkthrough?', session: sid, sessionLabel: sess ? `Strength with Elena · ${short(sess.at)} · ${time(sess.at)}` : 'Your next session', at: clock().toISOString() };
  e.msgs.push(m); d.elenaReq.msg = m.id;
  if (!quiet) push({ t: 'msg', who: 'diane', text: 'Please.' });
  push({ t: 'req' });
  d.pending = 'resource'; refresh();
  later(900, () => {
    d.elenaReq.status = 'sent'; d.reqAnim = true; refresh();
    later(400, () => { d.reqAnim = false; });
  });
  later(1900, () => {
    d.pending = null; dropTyping();
    // The listening suggestion waits until Diane asks for one.
    refresh();
  });
}
// Elena, in her coach view, acknowledges the note. Diane's next session then says so.
export function dnViewNote(id) {
  const n = S.dd.notes.find(x => x.id === id);
  if (!n) { dnGo('dvisit'); return; }
  dnNote(id);
}
export function dnElenaAck() {
  const d = S.dd; if (!d.elenaReq || d.elenaReq.status !== 'sent') return;
  d.elenaReq.status = 'ack'; d.ackAnim = true;
  const e = d.elena, m = { id: ++e.n, who: 'elena', text: 'Of course. We’ll start Tuesday with setup, before any lifting. See you at 2.', at: clock().toISOString() };
  e.msgs.push(m); e.unread += 1; d.elenaReq.reply = m.id;
  toast('Elena replied');
  refresh(); later(400, () => { d.ackAnim = false; });
}
export function dnSaveEpisode() {
  const d = S.dd;
  if (d.monday) { dnOpenLib('meno'); return; }
  d.monday = true;
  if (!d.saved.includes('stanford')) d.saved.push('stanford');
  push({ t: 'saved' });
  refresh();
}
export function dnOpenItem(id) {
  const r = id === 'stanford' ? STANFORD : null; if (!r) return;
  openSheet(`<span class="lbl">${r.kind} · ${S.dd.monday ? 'saved for Monday' : 'external pick'}</span><p class="h2" style="margin:6px 0 4px">${r.title}</p><p class="sm muted" style="margin:0 0 14px">${r.source}</p>
   <a class="btn" href="${r.url}" target="_blank" rel="noopener">${ic('headphones', 16)} Listen</a>
   <button class="btn ghost" style="margin-top:8px" onclick="closeSheet();dnOpenPlanDay('${MONDAY_PILATES.toISOString()}')">See Monday’s Pilates</button>
   <button class="btn ghost" style="margin-top:8px" onclick="closeSheet();dnOpenLib('meno')">Midlife & menopause collection</button>`);
}
export function dnOpenLib(c) { S.dd.libc = c; dnGo('dlibc'); }
// Sunday arrived before anyone confirmed Friday: Diane answers for herself.
export function dnMadeIt(yes) {
  const d = S.dd;
  if (d.done.madeIt || d.att) return;
  d.done.madeIt = true;
  push({ t: 'msg', who: 'diane', text: yes ? 'Yes, I made it.' : 'No, I missed it.' });
  recordAttendance('self_reported', yes ? {} : { missed: true });
  if (yes) {
    push({ t: 'msg', who: 'plait', text: `Thanks. I’ve marked Friday as attended, self-reported. How did Friday at ${friTime()} work for you?`, src: 'Your answer · Elena can still confirm it from her side' });
    d.done.howFriday = true;
  } else {
    push({ t: 'msg', who: 'plait', text: 'Thanks for telling me. Want me to look for another time with Elena this week?', action: ['Find another time', 'dnFindAnother()'] });
  }
  refresh();
}
export function dnSchedTaken() { const d = S.dd, k = D(10, 26, 11, 0).toISOString(); if (d.appt?.status === 'booked') return; d.sched.taken = d.sched.taken.includes(k) ? d.sched.taken.filter(x => x !== k) : [...d.sched.taken, k]; refresh(); }
export function dnSchedDown() { S.dd.sched.down = !S.dd.sched.down; refresh(); }
export function dnToggleTaken() { const d = S.dd; if (!d || d.hero === 'moved') return; d.taken = !d.taken; refresh(); }

function hint() {
  const d = S.dd;
  if (d.member === 'leah') return !d.intake?.done ? 'Leah’s intake: answer “What brought you in?”, rate strength 4+, then the return-to-lifting follow-up appears. <b>Fill remaining</b> when ready.' : d.phase === 'lonb' ? 'Starting Plait → <b>Leah’s week</b>, then <b>Time jump: after Saturday’s session</b>.' : 'Plait asks whether Saturday fit. Previous PRs stay hidden unless she shows them.';
  if (d.role === 'weaver') return d.phase === 'tue2' ? 'Weaver: <b>Show check-in QR</b>, then <b>View: Diane</b> and scan from Home (or enter the code on Tuesday’s session).' : 'Weaver view · same demo time. <b>Ask Plait</b> for a brief, draft a reply, send it. <b>View: Diane</b> to see it.';
  if (d.phase === 'tue' || d.phase === 'tue2') return d.phase === 'tue' ? 'Tue, Oct 27 · 1:40 PM. <b>View: Weaver</b> to run Diane’s session.' : 'After Tuesday’s session. Elena shows the QR; Diane scans it or enters the code.';
  if (d.phase === 'onb' && !d.intake?.done) return 'Intake: answer “What brought you in?”, rate strength familiarity 1–2 to open the equipment follow-up, waking recovery 1–2 to open the night follow-up. Then <b>Fill remaining from Diane’s fixture</b>.';
  if (d.phase === 'onb') return d.intake?.done ? 'Starting plan → <b>Four weeks later · Wed, Oct 21</b> (time jump).' : 'Intake: tap each <b>Suggested reply</b> (or the mic for a voice note). Edit the recap, save the private note, say <b>Not right now</b> to check-ins, skip the assessment.';
  if (d.phase === 'wed') {
    if (d.hero === 'booked') return 'Home → <b>Call</b>. Diane asks for Friday; Plait offers two-thirty or three-thirty.';
    if (d.hero === 'pending' && !d.pick) return 'Cue <b>“Two-thirty would be perfect.”</b> On a hung-up call, tap <b>Fri 2:30 PM</b> in the thread.';
    if (d.hero === 'pending' && d.done.taken) return '2:30 was taken: Thursday is still booked. Say yes to 3:30, or tap <b>Move session</b>.';
    if (d.hero === 'pending') return 'Cue <b>“Yes, please.”</b> (or tap <b>Move session</b>). To show a failed move, switch on <b>Friday 2:30 taken</b> first.';
    const k = nextLine();
    if (k === 'thanks') return 'Cue <b>“Thank you. That’s one less thing.”</b> Plait asks about sleep, citing the Tuesday check-in.';
    if (k === 'sleep') return 'Cue Diane’s sleep answer. Plait offers to check her doctor’s openings.';
    if (k === 'docask') return 'Cue <b>“After ten should be fine.”</b> Plait checks Dr. Patel against Monday’s calendar.';
    if (k === 'docyes') return `Cue the yes to book. Optional first: <b>Dr. Patel 11:00 fills up</b> or <b>Scheduler unavailable</b>.`;
    if (!d.checkin) return 'Hang up: three receipts in the thread. Then send the suggested reply asking for a Sunday text.';
    return 'Book and Plan show Friday <b>Booked</b>. <b>Jump to after Friday’s session</b>.';
  }
  if (d.phase === 'fri') {
    if (d.att && !d.done.effort) return `Friday is <b>Attended</b>. In the thread, send “It felt like a six out of ten.”`;
    if (d.att) return `Friday is <b>Attended</b> (${SOURCE[d.att.source].toLowerCase()}). <b>Jump to Sunday</b>.`;
    if (!d.att) return 'Attendance is unconfirmed. <b>View: Weaver</b> → <b>Show check-in code</b>, then <b>View: Diane</b> → Book → <b>Check in</b>.';
    return 'On Diane’s phone: Friday’s session → <b>Enter check-in code</b>. Or jump to Sunday first to show the unknown-attendance path.';
  }
  if (d.phase === 'sun') {
    if (!heroMoved()) return 'The opening passed. Tap <b>Find another time</b>. Reset to run the main path.';
    if (d.done.askMadeIt && !d.att) return 'Nobody confirmed Friday. Diane answers <b>Yes, I made it</b> (self-reported), or Elena marks it in her view.';
    if (d.done.howFriday && !d.done.reply) return 'Send Diane’s reply about the equipment and waking up sweaty.';
    if (!d.elenaReq) return 'Tap <b>Ask Elena</b>. Only the setup request goes to Elena; the sleep note stays in Visit prep.';
    if (d.elenaReq.status !== 'ack') return '<b>View: Weaver</b> → Ask Plait → draft → <b>Send to Diane</b>. Until then Diane sees <b>Sent to Elena</b>.';
    if (!d.monday) return 'Optional: <b>Save for Monday</b>, then open Your Library.';
    return 'Show the private visit note, then <b>Jump to eight weeks</b>.';
  }
  return 'Progress shows the eight-week snapshot. Tap <b>Prepare for my next visit</b>.';
}
export function renderControls() {
  document.querySelectorAll('.diane-controls').forEach(box => {
    if (!S.dd) { box.hidden = true; box.innerHTML = ''; return; }
    const d = S.dd, c = clock();
    box.hidden = false;
    box.innerHTML = `<div class="grp">Diane demo · presenter</div>
      <div class="dn-clock"><span>Demo clock · Dallas</span><b>${short(c)} · ${time(c)}</b></div>
      <div class="dn-view" role="group" aria-label="Member"><span>Member</span>${[['diane', 'Diane'], ['leah', 'Leah']].map(([k, l]) => `<button aria-pressed="${(d.member || 'diane') === k}" ${d.call || d.pending ? 'disabled' : ''} onclick="dnMember('${k}')">${l}</button>`).join('')}</div>
      ${d.intake && !d.intake.done && S.screen === 'dintake' ? `<button class="jump" onclick="diFillRest()">Fill remaining from ${d.member === 'leah' ? 'Leah' : 'Diane'}’s fixture <span>after a live branch</span></button>` : ''}
      ${d.member === 'leah' ? `<button class="jump" ${d.phase === 'lonb' && d.intake?.done ? '' : 'disabled'} onclick="lhJump()">Time jump: after Saturday’s session <span>Sat, Oct 24 · 11:15 AM</span></button>
      <button class="jump" onclick="startDiane({entry:true})">Reset demo <span>Diane · start of onboarding</span></button>
      <p class="dn-hint dim"><b>Fictional:</b> Leah, Simone and all times. Branches come from her answers.</p>` : `
      <div class="dn-view" role="group" aria-label="View"><span>View</span>${[['member', 'Diane'], ['weaver', 'Weaver']].map(([k, l]) => `<button aria-pressed="${(d.role === 'weaver') === (k === 'weaver')}" ${d.call || d.pending || (d.phase === 'onb' && k === 'weaver') ? 'disabled' : ''} onclick="dnRole('${k}')">${l}</button>`).join('')}</div>
      <button class="jump" onclick="startDiane({entry:true})">Reset demo <span>Diane · start of onboarding</span></button>
      <p class="dn-hint">${hint()}</p>
      <button class="jump" onclick="guideReplay()">Reset guide <span>Home tour and tips</span></button>
      ${d.phase === 'onb' ? `<button class="jump" ${d.intake?.done ? '' : 'disabled'} onclick="diFinish()">Time jump: four weeks later <span>Wed, Oct 21</span></button>` : ''}
      <button class="jump" ${d.phase !== 'wed' || d.pending || d.call ? 'disabled' : ''} onclick="dnJump('fri')">Jump to after Friday’s session <span>Fri · 3:15 PM</span></button>
      <button class="jump" ${!heroMoved() || d.phase === 'wed' || d.phase === 'w8' ? 'disabled' : ''} onclick="dnShowCode()">Open Elena’s coach view <span>Check-in code</span></button>
      ${callCues()}
      ${coachView()}
      <button class="jump" ${!['wed', 'fri'].includes(d.phase) || d.pending || d.call ? 'disabled' : ''} onclick="dnJump('sun')">Jump to Sunday <span>Oct 25 · ${d.remindAt.replace(':00', '')}</span></button>
      <button class="jump" ${d.phase !== 'sun' || d.pending || d.call ? 'disabled' : ''} onclick="dnJump('tue')">Time jump: Tuesday’s session <span>Oct 27 · 1:40 PM</span></button>
      <button class="jump" ${d.phase !== 'tue' ? 'disabled' : ''} onclick="dnJump('tue2')">Time jump: after Tuesday’s session <span>Oct 27 · 2:35 PM</span></button>
      ${d.phase === 'tue2' && d.tcode && !d.atts?.[window.TUE_ID] ? `<button class="jump" onclick="dqSimulate()">Simulate Diane’s scan <span>Tuesday QR</span></button>` : ''}
      <button class="jump" ${!['sun', 'tue', 'tue2'].includes(d.phase) || !heroMoved() || !d.att || d.att.missed || d.pending ? 'disabled' : ''} onclick="dnJump('w8')">Time jump: eight weeks <span>Nov 22 · recap</span></button>
      <button class="jump" role="switch" aria-checked="${d.taken}" ${d.hero === 'moved' ? 'disabled' : ''} onclick="dnToggleTaken()">Friday 2:30 taken <span>${d.taken ? 'On' : 'Off'}</span></button>
      <button class="jump" role="switch" aria-checked="${!!d.taken2}" ${d.hero === 'moved' ? 'disabled' : ''} onclick="S.dd.taken2=!S.dd.taken2;refresh()">Friday 3:30 also taken <span>${d.taken2 ? 'On' : 'Off'}</span></button>
      <div class="grp" style="margin-top:6px">Records and reminders</div>
      <div class="dn-view" role="group" aria-label="Clinician note"><span>Note</span>${[['contact', 'Call office'], ['dated', 'Dated'], ['none', 'No timing']].map(([k, l]) => `<button aria-pressed="${(d.noteVariant || 'contact') === k}" ${d.done.rescan ? 'disabled' : ''} onclick="S.dd.noteVariant='${k}';refresh()">${l}</button>`).join('')}</div>
      <div class="dn-hint dim" style="margin:6px 0 2px"><b>Test documents</b> (fictional)</div>
      <div class="dn-testdocs">${[['crop', 'Cropped photo'], ['name', 'Other patient'], ['nodate', 'No date'], ['half', 'Missing page'], ['receipt', 'Not a record'], ['oct', 'Re-upload Oct 16']].map(([k, l]) => `<button onclick="dnGo('drecords');dnRecSample('${k}')">${l}</button>`).join('')}</div>
      <button class="jump" role="switch" aria-checked="${!!d.forceScripted}" onclick="S.dd.forceScripted=!S.dd.forceScripted;refresh()">Use scripted path, not the live model <span>${d.forceScripted ? 'On' : 'Off'}</span></button>
      ${d.lastAgent ? `<p class="dn-hint dim">Last answer: ${d.lastAgent}</p>` : ''}
      <button class="jump" ${(d.reminders || []).some(r => r.status === 'scheduled') && d.phase !== 'r27' ? '' : 'disabled'} onclick="dnJump('r27')">Time jump: next reminder <span>${(() => { const n = (d.reminders || []).filter(r => r.status === 'scheduled').map(r => r.at).sort()[0]; return n ? new Date(n).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'none set'; })()}</span></button>
      <div class="grp" style="margin-top:6px">Provider scheduler · simulated</div>
      <button class="jump" ${['sent', 'network'].includes(d.careReq?.status) ? '' : 'disabled'} onclick="dnCareRespond()">Dr. Patel’s office responds <span>${d.careReq?.status === 'network' ? 'Network confirmed' : 'Needs network check'}</span></button>
      <button class="jump" role="switch" aria-checked="${d.sched.taken.includes(D(10, 26, 11, 0).toISOString()) && d.appt?.status !== 'booked'}" ${d.appt?.status === 'booked' ? 'disabled' : ''} onclick="dnSchedTaken()">Dr. Patel 11:00 fills up <span>${d.sched.taken.includes(D(10, 26, 11, 0).toISOString()) && d.appt?.status !== 'booked' ? 'On' : 'Off'}</span></button>
      <button class="jump" role="switch" aria-checked="${!!d.ouraFail}" ${d.oura ? 'disabled' : ''} onclick="S.dd.ouraFail=!S.dd.ouraFail;refresh()">Oura import fails <span>${d.ouraFail ? 'On' : 'Off'}</span></button>
      <button class="jump" role="switch" aria-checked="${d.sched.down}" onclick="dnSchedDown()">Scheduler unavailable <span>${d.sched.down ? 'On' : 'Off'}</span></button>
      <button class="jump" role="switch" aria-checked="${!!d.sched.requestOnly}" ${d.appt?.status === 'booked' ? 'disabled' : ''} onclick="S.dd.sched.requestOnly=!S.dd.sched.requestOnly;refresh()">Scheduler takes requests only <span>${d.sched.requestOnly ? 'On' : 'Off'}</span></button>
      <button class="jump" role="switch" aria-checked="${!!d.sched.workLate}" ${d.appt ? 'disabled' : ''} onclick="S.dd.sched.workLate=!S.dd.sched.workLate;refresh()">Work block overlaps 11 <span>${d.sched.workLate ? 'On' : 'Off'}</span></button>
      <button class="jump" onclick="startDiane()">Jump to stage path <span>Wed, Oct 21</span></button>
      <p class="dn-hint dim"><b>Scripted:</b> the call dialogue (synthesized voices), Diane’s replies, Elena’s openings and the demo clock. Dr. Patel, the clinic and the openings are fictional; the provider scheduler is simulated in the prototype. ${esc(SEED.meta.display_banner)}.</p>
      ${import.meta.env.DEV ? `<div class="dn-dataset" role="group" aria-label="Demo dataset (dev only)">${[['demo', 'Demo data'], ['worst', 'Worst case']].map(([id, t]) => `<button aria-pressed="${(id === 'worst') === worstCase()}" onclick="dnDataset('${id}')">${t}</button>`).join('')}</div>` : ''}`}`;
  });
}

function callCues() {
  const c = S.dd.call;
  if (!c || !c.turn || c.turn === 'done') return '';
  const can = c.state === 'listening' && !c.muted && !c.busy;
  const btn = (k, label) => `<button class="jump" ${can ? '' : 'disabled'} onclick="dnCue('${k}')">${label}</button>`;
  const say = t => `“${t.length > 46 ? t.slice(0, 44).trim() + '…' : t}”`;
  const cues = c.turn === 'choose' ? btn('time', say(CUE_TEXT.time)) + btn('unclear', '“Yes.” (before choosing)')
    : c.turn === 'confirm' ? btn('yes', say(CUE_TEXT.yes)) + btn('other', say(CUE_TEXT.other))
    : btn('flow', say(lineText(c.turn))) + (c.turn === 'docyes' ? btn('plainyes', '“Yes.” (book only)') : '') + (c.turn === 'docask' || c.turn === 'docyes' ? btn('nodoc', say(CUE_TEXT.nodoc)) : '');
  return `<div class="dn-cues"><span class="dn-hint"><b>Diane’s turn</b> · scripted voice${c.muted ? ' · she’s muted' : ''}</span>${cues}${btn('silent', 'Stay silent')}</div>`;
}
// Elena's own small view, outside Diane's phone: who, which booking, the code, and a manual mark.
function coachView() {
  const d = S.dd;
  if (!d.coachOpen) return '';
  const st = codeState(), c = heroMoved() && clock() >= heroTo() ? d.code : null;
  const line = d.att ? `Attendance recorded · ${SOURCE[d.att.source]}`
    : st === 'active' ? 'Valid until 6:00 PM today · works once'
    : st === 'expired' ? 'Expired at 6:00 PM Friday' : st === 'used' ? 'Used' : st === 'void' ? 'No longer valid: the booking changed' : 'No code';
  return `<div class="dn-coach-view" role="region" aria-label="Elena · Coach view">
    <div class="between"><b>Elena · Coach view</b><button class="dn-x" aria-label="Close coach view" onclick="dnHideCoach()">×</button></div>
    ${heroMoved() ? `<p class="dn-cv-who">Diane · Friday ${friTime()} PM · Strength</p>` : '<p class="dn-cv-who">No session with Diane to confirm yet.</p>'}
    ${window.dnQrCoach?.() || ''}
    ${c ? `<p class="dn-cv-code ${st === 'active' && !d.att ? '' : 'off'}" aria-label="Code ${c.value.split('').join(' ')}">${c.value.slice(0, 3)}&nbsp;${c.value.slice(3)}</p>` : ''}
    <p class="dn-cv-state">${line}</p>
    ${d.att || !heroMoved() || clock() < heroTo() ? '' : `<button class="dn-cv-mark" onclick="dnCoachMark()">Mark Diane attended</button>`}
    ${d.elenaReq ? `<div class="dn-cv-next"><b>Next session · Tue, Oct 27 · 2:00 PM</b><p>From Diane: walk her through the equipment setup.</p>${d.elenaReq.status === 'ack' ? '<span class="dn-cv-state">Acknowledged</span>' : d.elenaReq.status === 'sending' ? '<span class="dn-cv-state">Arriving…</span>' : '<span class="dn-cv-state">Reply from View · Weaver</span>'}</div>` : ''}
  </div>`;
}

/* ---------- shared pieces ---------- */
const askBtn = from => `<button class="dn-ask" onclick="dnAsk('${from}')" aria-label="Ask Plait about this screen">${ic('mic', 16)}<span class="dn-ask-t">Ask Plait</span></button>`;
const more = (text, label = 'Details') => `<details class="dn-more"><summary>${label}</summary><p>${text}</p></details>`;
const banner = () => `<p class="dn-banner">${esc(SEED.meta.display_banner)}</p>`;
const ICON = { 'Reformer Pilates': 'heart', 'Walk with friends': 'social' };

function itemRow(it) {
  const d = S.dd, past = it.at < clock();
  const label = it.kind === 'routine' ? 'Your routine' : status(it);
  const sub = it.kind === 'routine'
    ? `${time(it.at)} · ${it.minutes} min`
    : `${time(it.at)} · 30 min · Included${it.moved ? ' · moved from Thu 2:00 PM' : ''}`;
  const tap = it.hero ? (heroMoved() ? "dnGo('dchange')" : "dnOpenChat(S.screen)") : '';
  const tag = it.hero && d.justMoved ? ' just-moved' : '';
  const body = `<div class="dn-day"><span>${DOW[it.at.getDay()].slice(0, 3)}</span><b>${it.at.getDate()}</b></div>
    <span class="ic dn-ic ${it.kind}">${it.kind === 'strength' ? I('dumb', 18) : I(ICON[it.title] || 'heart', 18)}</span>
    <div class="grow"><b class="dn-t">${esc(it.title)}</b><div class="xs muted">${sub}</div></div>
    <span class="pill dn-st ${label.replace(/\s/g, '-').toLowerCase()}">${label}</span>`;
  return tap
    ? `<button class="dn-item${past ? ' past' : ''}${tag}" onclick="${tap}">${body}</button>`
    : `<div class="dn-item${past ? ' past' : ''}">${body}</div>`;
}
function weekList(w) {
  const m = monday(w), e = addDays(m, 6);
  return `<div class="between dn-sech"><span class="lbl">${w === weekOf(clock()) ? 'This week' : 'Next week'} · ${MON[m.getMonth()]} ${m.getDate()}–${e.getMonth() === m.getMonth() ? '' : MON[e.getMonth()] + ' '}${e.getDate()}</span></div>
    <div class="card dn-list">${weekItems(w).map(itemRow).join('')}</div>`;
}
function whatChanged() {
  const d = S.dd;
  if (d.hero === 'booked') return '';
  let title, sub, action = "dnGo('dchange')", pill = '';
  if (d.hero === 'pending' && !heroExpired()) { title = 'Waiting on you: move strength to Friday?'; sub = `Thursday 2:00 PM → Friday ${time(heroTo())} · Elena · $0 added`; action = "dnOpenChat('home')"; pill = 'Pending'; }
  else if (d.hero === 'pending') { title = d.rebook ? 'Strength booked Monday at 2:30' : 'Friday’s opening with Elena passed'; sub = d.rebook ? 'Elena · 30 min · Included' : 'Thursday’s session wasn’t checked in'; action = d.rebook ? "dnOpenChat('home')" : 'dnFindAnother()'; pill = d.rebook ? 'Booked' : 'Find another time'; }
  else { const st = status({ hero: true, moved: true, at: heroTo() }); title = `Strength moved to Friday · ${st}`; sub = d.att ? `${SOURCE[d.att.source]} · Fri, Oct 23` : st === 'Unconfirmed' ? 'Attendance not confirmed yet' : `Thursday 2:00 PM → Friday ${time(heroTo())} · Elena · $0 added`; }
  return `<div class="sec"><span class="lbl">What changed</span>
    <button class="card dn-changed" onclick="${action}"><div class="grow"><b class="dn-t">${title}</b><div class="xs muted">${sub}</div></div>${pill ? `<span class="pill">${pill}</span>` : I('chev', 16, 'var(--tx3)')}</button></div>`;
}

// The rescheduled row slides into its new day the first time each screen shows it.
const movedIn = it => (it.hero && it.moved && !(S.dd.moveSeen || []).includes(S.screen) ? ' dn-moved-in' : '');

// Popularity from the sample schedule: bookings by class type across this week's days.
export function popularThisWeek() {
  const tally = {};
  for (let o = 0; o < 7; o++) window.sched?.(o)?.forEach(c => { tally[c.k] = (tally[c.k] || 0) + c.taken; });
  const top = Object.entries(tally).sort((a, b) => b[1] - a[1])[0];
  if (!top) return null;
  const ct = window.CLASSTYPES?.[top[0]];
  return { name: ct?.label || ct?.name || top[0], k: top[0], n: top[1] };
}
function aroundTheClub() {
  const p = popularThisWeek();
  return p ? `<div class="sec"><span class="lbl">Around the club</span><button class="card dn-around" onclick="S.bookTab='move';S.cf='${p.k === 'engine' ? 'engine' : p.k === 'strength' ? 'strength' : 'flow'}';go('book')"><span class="grow"><b class="dn-t">${esc(p.name)} is popular this week</b><span class="xs muted">${p.n} bookings across the week</span></span>${I('chev', 16, 'var(--tx3)')}</button></div>` : '';
}
export const dianePopK = () => S.dd && popularThisWeek()?.k;
export const dianePopN = () => popularThisWeek()?.n;
// Book: one compact strip for the next booking and the booking area.
export function dianeBookStrip() {
  if (!S.dd) return '';
  const now = clock(), all = Array.from({ length: Math.min(weekOf(now) + 1, SEED.weeks.length + 1) }, (_, i) => strengthFor(i + 1)).flat();
  const ok = dnCheckinable(), x = all.find(y => ok.includes(y.id)) || all.find(y => y.at > now), b = window.bookingArea?.(S.dd.intake);
  return `<div class="bk-strip">${x ? `<button class="bk-stripmain" onclick="dnBooking('${x.id}')"><span class="grow"><b>Next · Strength with Elena</b><span class="xs muted">${short(x.at)} · ${time(x.at)}${x.moved ? ' · moved' : ''}</span></span><span class="pill dn-st ${status(x).replace(/\s/g, '-').toLowerCase()}">${status(x)}</span></button>${ok.includes(x.id) ? `<button class="btn sm" onclick="openCheckin('${x.id}')">Check in</button>` : ''}` : ''}
    <p class="xs muted bk-stripsub">${b ? `${b.club ? `Near ${esc(b.area.split(',')[0])} · ${esc(b.club)}` : `No club near ${esc(b.area.split(',')[0])} yet`} · <button class="link xs" onclick="dnBasics()">Change</button> · ` : ''}<button class="link xs" onclick="dnMyBookings()">My bookings</button></p></div>`;
}
export function dianePopular() { const p = S.dd && popularThisWeek(); return p ? `<p class="xs muted bk-popular">${I('star', 12)} Popular this week: <b>${esc(p.name)}</b> · ${p.n} bookings</p>` : ''; }

/* ---------- Book: the same booking records as Home and Plan ---------- */
// Header action: the same conversation, carrying the day and class type on screen.
export function dianeBookAsk() { return S.dd ? `<button class="dn-ask" onclick="dnFindSession()" aria-label="Find a session with Plait">${I('cal', 16)}<span class="dn-ask-t">Find a session</span></button>` : ''; }
// One compact row: the next booking. Everything else sits behind My bookings.
export function dianeNextBooking() {
  if (!S.dd) return '';
  const now = clock(), all = Array.from({ length: Math.min(weekOf(now) + 1, SEED.weeks.length + 1) }, (_, i) => strengthFor(i + 1)).flat();
  const ok = dnCheckinable(), x = all.find(y => ok.includes(y.id)) || all.find(y => y.at > now);
  const row = x ? `${ok.includes(x.id) ? `<button class="btn sm bk-checkin" onclick="openCheckin('${x.id}')">Check in</button>` : ''}<button class="bk-next" onclick="dnBooking('${x.id}')"><span class="grow"><b>Strength with Elena</b><span class="xs muted">${short(x.at)} · ${time(x.at)}${x.moved ? ' · moved from Thu' : ''}</span></span><span class="pill dn-st ${status(x).replace(/\s/g, '-').toLowerCase()}">${status(x)}</span></button>` : '<p class="sm muted" style="margin:0">No upcoming bookings.</p>';
  return `<div class="card bk-nextcard"><div class="between"><span class="lbl">Your next booking</span><button class="link" onclick="dnMyBookings()">My bookings</button></div>${row}</div>`;
}
export function dnMyBookings() {
  const now = clock(), all = Array.from({ length: Math.min(weekOf(now) + 1, SEED.weeks.length + 1) }, (_, i) => strengthFor(i + 1)).flat();
  const up = all.filter(x => x.at > now || status(x) === 'Unconfirmed'), past = all.filter(x => x.at <= now && status(x) !== 'Unconfirmed').reverse();
  const ok = dnCheckinable();
  const row = x => `<div class="row" style="gap:8px"><button class="it grow" style="text-align:left" onclick="dnBooking('${x.id}')"><div class="grow"><b style="font:700 14px var(--display)">Strength with Elena</b><div class="xs dim">${short(x.at)} · ${time(x.at)}${x.moved ? ' · moved from Thu' : ''}</div></div><span class="pill dn-st ${status(x).replace(/\s/g, '-').toLowerCase()}">${status(x)}</span></button>${ok.includes(x.id) ? `<button class="btn sm" onclick="openCheckin('${x.id}')">Check in</button>` : ''}</div>`;
  openSheet(`<p class="h2" style="margin-bottom:12px">My bookings</p>
   <span class="lbl">Upcoming</span><div class="list" style="margin-bottom:14px">${up.map(row).join('') || '<p class="sm muted">Nothing booked.</p>'}</div>
   <span class="lbl">Past</span><div class="list">${past.map(row).join('')}</div>`);
}

export function dianeBookCard() {
  if (!S.dd) return '';
  const now = clock(), w = weekOf(now);
  const mine = [...strengthFor(w), ...strengthFor(w + 1)].filter(s => s.at > now || weekOf(s.at) === w).slice(0, 4);
  return `<div class="card dn-bookcard"><div class="between"><span class="lbl">Your coached sessions</span>${askBtn('book')}</div>
    ${mine.map(s => `<button class="dn-bookrow${movedIn(s)}" onclick="dnBooking('${s.id}')" aria-label="Strength with Elena, ${short(s.at)} ${time(s.at)}, ${status(s)}. Open booking"><span class="grow"><b>${short(s.at)} · ${time(s.at)}</b><span class="xs muted">Strength with Elena · Coached session${s.moved ? ' · moved from Thu 2:00 PM' : ''}${s.hero && S.dd.att ? ` · ${SOURCE[S.dd.att.source]}` : ''}</span></span><span class="pill dn-st ${status(s).replace(/\s/g, '-').toLowerCase()}">${status(s)}</span></button>`).join('')}</div>`;
}
export function dianeBookRowsList(off) {
  if (!S.dd || S.bookTab !== 'move' || !['all', 'strength'].includes(S.cf)) return [];
  const day = dayDateOf(off);
  return strengthFor(weekOf(day)).filter(x => x.at.toDateString() === day.toDateString()).map(x => { const st = status(x); return { at: x.at.getHours() * 60 + x.at.getMinutes(), html: `<div class="bk-row2 bk-minerow${movedIn(x)}" role="group" aria-label="${time(x.at)}, Strength with Elena, ${st}"><button class="bk-open" onclick="dnBooking('${x.id}')"><span class="bk-t2 num">${time(x.at)}</span><span class="grow"><b>Strength with Elena</b><span>Your Weaver · Coached${x.moved ? ' · moved from Thu' : ''}</span></span></button>
    <span class="bk-act">${dnCheckinable().includes(x.id) ? `<button class="btn sm bk-book" onclick="openCheckin('${x.id}')">Check in</button>` : `<span class="bk-booked">${I('check', 13)}${st === 'Booked' ? 'Booked' : st}</span>`}</span></div>` }; });
}
export const dianeBookRows = off => dianeBookRowsList(off).map(r => r.html).join('');
const dayDateOf = off => { const c = clock(); return new Date(c.getFullYear(), c.getMonth(), c.getDate() + off); };

/* ---------- Why it's in your plan / Why this time? ----------
 * Each reason links to the record it rests on, so Diane can check it herself.
 */
function whyBlock(it) {
  if (it.kind !== 'strength') return '';
  return `<div class="dn-why-block"><span class="lbl">Why it’s in your plan</span><p>${WHY_STRENGTH}</p>
    <div class="dn-links"><button class="dn-link" onclick="closeSheet();dnGo('diag')">${ic('doc', 13)}Baseline DXA · Sep 18</button><button class="dn-link" onclick="closeSheet();S.pview='strand';dnGo('plan')">${I('plan', 13)}Coach-agreed plan</button></div></div>
    ${it.moved ? `<div class="dn-why-block"><span class="lbl">Why this time?</span><p>${WHY_FRIDAY}</p><div class="dn-links"><button class="dn-link" onclick="closeSheet();dnGo('dassist')">${I('msg', 13)}Your saved preferences</button></div></div>` : ''}`;
}
// A dated self-reported check-in, opened from a chat chip or the sleep card.
export function dnSleepNote(iso) {
  const all = sleepEntries(), c = all.find(x => x.date.toDateString() === new Date(iso).toDateString()) || all[all.length - 1];
  openSheet(`<div class="dn-detail"><span class="lbl">${c.quick ? 'Sleep check-in' : 'Tuesday check-in'} · ${short(c.date)}</span><p class="h2" style="margin:6px 0 4px">“${esc(c.note)}”</p>
   <p class="sm muted" style="margin:0 0 12px">${c.quick ? 'About last night' : `You reported waking up ${c.woke} of 7 nights that week`} · Self-reported</p>
   ${S.dd.notes.some(n => n.id === 'q-sleep') ? `<button class="btn" disabled>${I('check', 16)} In your visit notes</button>` : `<button class="btn" onclick="dnAddSleepQ();dnSleepNote('${c.date.toISOString()}')">Add to visit notes</button>`}
   <button class="btn ghost" style="margin-top:8px" onclick="dnSleepDetail()">All sleep notes</button></div>`);
}
export function dnSleepDetail() {
  const seen = sleepEntries().filter(c => c.date <= clock()), has = S.dd.notes.some(n => n.id === 'q-sleep');
  openSheet(`<div class="dn-detail"><span class="lbl">Sleep · Self-reported</span><p class="h2" style="margin:6px 0 2px">Nights you woke up</p><p class="xs muted" style="margin:0 0 12px">${seen.length ? `${short(seen[0].date)} – ${short(seen[seen.length - 1].date)} · from your check-ins` : 'No check-ins yet'}</p>
   <div class="card dn-list">${seen.map(c => `<div class="dn-set"><span><b style="display:block;color:var(--tx);font-weight:600">${short(c.date)} · ${c.quick ? 'last night' : `${c.woke} ${c.woke === 1 ? 'night' : 'nights'} that week`}</b>${esc(c.note)}</span></div>`).join('') || '<p class="sm muted" style="margin:12px 0">Nothing yet.</p>'}</div>
   <div class="card dn-list" style="margin-top:10px"><div class="dn-set"><span>Apple Health</span><b>Not connected</b></div><div class="dn-set"><span>Oura</span><b>Not connected</b></div></div>
   <p class="xs muted" style="margin:8px 2px 0">With a connection you agree to, Plait would show the provider’s own sleep data and dates here. Until then it shows only what you tell it.</p>
   <button class="btn" style="margin-top:12px" ${has ? 'disabled' : ''} onclick="dnAddSleepQ();dnSleepDetail()">${has ? `${I('check', 16)} In your visit notes` : 'Add a question for my visit'}</button></div>`);
}

/* ---------- Home ----------
 * Maya's Home, component for component: greeting (Call / Text where her race countdown
 * sat), the seven-day strip, the Plan score card with four strand meters, the check-in
 * card, Up next, and From the Plait team. Numbers come from Diane's records; a strand
 * with nothing tracked keeps its color and label and says No data yet.
 */
const DAYN3 = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const SOURCE_LINE = { qr: 'Confirmed by QR check-in', coach_code: 'Confirmed with Elena’s check-in code', coach: 'Confirmed by Elena', self_reported: 'Self-reported by you' };
const MENOPAUSE = { key: 'move', topic: 'Midlife & menopause', title: 'Your body, your questions', preview: 'What to notice, what to ask, and how to bring it to your next visit.', time: '2 min', body: `
 <p>Midlife can bring changes you didn’t plan for: sleep that breaks up, night sweats, shifts in appetite or energy. They show up differently for everyone, and they can change from month to month.</p>
 <h3>Notice it, then write it down</h3>
 <p>When something stands out, one sentence is enough. “Woke up sweaty twice this week.” Notes in your own words are easier to bring to an appointment than the memory of a hard night.</p>
 <h3>Bring questions, not conclusions</h3>
 <p>You don’t have to know what’s causing something to ask about it. Your clinician can talk through what might be contributing and which options fit you. If you take a medication like a GLP-1, your prescriber is the right person for questions about appetite and nutrition.</p>
 <h3>Keep the movement you enjoy</h3>
 <p>Strength training often comes up in conversations about bone health in midlife. The specifics, like which exercises and how quickly to progress, belong with your clinician and a qualified coach. The Pilates and walks you already love still count.</p>
 <p>Plait keeps your notes private until you choose to share them. This is general information, not medical advice.</p>` };
const D_ARTICLES = [MENOPAUSE, ...teamArticles];
export function dnRead(i, trigger) { openArticle(D_ARTICLES[i], trigger); }
export function dnHomeCall() { dnOpenChat('home'); dnCall(); }
export function dnHomeText() { dnOpenChat('home'); setTimeout(() => document.getElementById('dn-input')?.focus({ preventScroll: true }), 0); }
export function dnHomeDay(off) { S.dd.hsel = off; rerender(); }
const dayAt = off => { const c = clock(); return new Date(c.getFullYear(), c.getMonth(), c.getDate() + off); };
const itemsOn = day => [...weekItems(weekOf(day))].filter(it => it.at.toDateString() === day.toDateString());

function homeScores() {
  const d = S.dd, cw = weekOf(clock());
  const ss = strengthFor(cw).map(status), agreed = ss.length, att = ss.filter(x => x === 'Attended').length;
  const tracked = { move: agreed ? { pct: Math.round(att / agreed * 100), label: `${att}/${agreed}` } : null };
  // The Sunday check-in counts once it is due; before then it shows as upcoming, not missed.
  const due = clock() >= weekEnd(cw);
  if (d.checkin) { const done = cw === 4 ? !!d.done.sunday : d.phase === 'w8' ? !!d.done.w8 : false; tracked.mind = due ? { pct: done ? 100 : 0, label: `${done ? 1 : 0}/1` } : { pct: 0, label: 'Due Sun', upcoming: true }; }
  const vals = Object.values(tracked).filter(v => v && !v.upcoming);
  return { tracked, att, agreed, cw, ps: vals.length ? Math.round(vals.reduce((n, v) => n + v.pct, 0) / vals.length) : 0 };
}
function eventRow(it) {
  if (it.kind === 'gcal') return `<div class="dn-event dn-gcal"><div class="row" style="gap:10px;padding:8px 0"><span class="ic" style="background:${PIL.maint.c}">${I('cal', 18)}</span><span class="grow"><b>Work block · <span class="dn-nw">${time(it.at)}</span></b><span class="xs muted" style="display:block">Google Calendar · Demo</span></span></div></div>`;
  if (it.kind === 'visit') return `<details class="dn-event"><summary><span class="ic" style="background:${PIL.mend.c}">${I('mend', 18)}</span>
    <span class="grow"><b>${esc(it.title)} · <span class="dn-nw">${time(it.at)}</span></b></span><span class="pill dn-st booked">Booked</span></summary>
    <div class="dn-event-body"><p>${S.dd.appt.format} · ${S.dd.appt.minutes} minutes</p><p>${S.dd.appt.clinic}</p><button class="link" onclick="dnAppt()">Appointment details</button></div></details>`;
  const st = it.kind === 'routine' ? 'Your routine' : status(it);
  const k = it.kind === 'strength' ? 'move' : it.title === 'Reformer Pilates' ? 'move' : 'maint';
  const lines = it.kind === 'routine'
    ? [`${it.minutes} minutes`, 'Kept from your routine']
    : [it.moved ? 'Moved from Thursday, 2:00 PM' : null,
       it.hero && S.dd.att ? SOURCE_LINE[S.dd.att.source] : null,
       `Elena · ${SEED.services[0].location}`, '30 minutes · Included'].filter(Boolean);
  return `<details class="dn-event${movedIn(it)}"><summary><span class="ic" style="background:${PIL[k].c}">${I(it.kind === 'strength' ? 'dumb' : k, 18)}</span>
    <span class="grow"><b>${esc(it.title)} · <span class="dn-nw">${time(it.at)}</span></b></span><span class="pill dn-st ${st.replace(/\s/g, '-').toLowerCase()}">${st}</span></summary>
    <div class="dn-event-body">${lines.map(l => `<p>${l}</p>`).join('')}${eventExtras(it)}${whyBlock(it)}${it.kind === 'strength' ? `<button class="link" onclick="dnBooking('${it.id}')">Open booking</button>` : ''}</div></details>`;
}
function home() {
  const d = S.dd, now = clock(), sel = d.hsel ?? 0, selDay = dayAt(sel), unread = d.elena.unread || 0;
  const week = Math.min(weekOf(now), SEED.weeks.length);
  let streak = 0;
  for (let w = week; w > 0; w--) {
    if (strengthFor(w).some(x => status(x) === 'Attended')) streak++;
    else if (w !== week || now >= weekEnd(w)) break;
  }
  const days = Math.max(0, Math.ceil((weekEnd(SEED.weeks.length) - now) / 864e5));
  return `${brandTop(streak)}
  <div class="pad between member-greeting">
    <div><div class="lbl">${DOW[now.getDay()]}, ${MON[now.getMonth()]} ${now.getDate()}</div><p class="h1">Let’s go, ${esc(S.user.first)}</p></div>
    <div class="member-count"><div class="num">${days ? days + (days === 1 ? ' day' : ' days') : 'Today'}</div><div class="xs dim">to plan review</div></div>
  </div>
  <div class="dn-daysec member-days">
   <div class="week member-week">${Array.from({length:7}, (_, i) => i - now.getDay()).map(o => { const dt = dayAt(o), has = itemsOn(dt).length; return `<button data-choice="hday" class="d ${o === sel ? 'on' : ''}" aria-pressed="${o === sel}" aria-label="${DOW[dt.getDay()]}, ${MON[dt.getMonth()]} ${dt.getDate()}${has ? ', has plans' : ''}" onclick="dnHomeDay(${o})">${DAYN3[dt.getDay()]}<b>${dt.getDate()}</b><i class="${has ? 'y' : ''}"></i></button>`; }).join('')}</div>
   ${d.hsel != null ? dayAgenda(sel, selDay) : ''}</div>
  ${planScoreCard()}
  ${nextAction()}
  <button class="dn-talkrow" onclick="dnTalk()" aria-label="Talk to Plait${unread ? `, ${unread} new from Elena in Messages` : ''}">${window.plaitMarkColor ? window.plaitMarkColor(30) : plaitMark(30)}<b>Talk to Plait</b>${unread ? '<i class="dn-dot" aria-hidden="true"></i>' : ''}${I('chev', 18, 'var(--tx3)')}</button>
  ${featured()}
  ${d.hsel == null ? `<div class="pad">${dayAgenda(sel, selDay)}</div>` : ''}
  <div class="sec dn-hsec"><h2 class="dn-h">From the Plait team</h2></div>
  ${teamShelf()}
  ${healthSection()}
`;
}
// Talk to Plait: straight into the one thread, message field ready; its back goes to Messages.
export function dnTalk() {
  const d = S.dd; d.scroll.home = view().scrollTop; d.back = 'dmsgs'; d.ret.dmsgs = 'home'; d.talk = true; d.guideCtx = false;
  go('dchat'); scrollThread(); save();
  setTimeout(() => document.getElementById('dn-input')?.focus({ preventScroll: true }), 80);
}
// Plan Score for this week: a ring for the plan, then one bar per strand. A strand with no
// record says so; nothing is estimated.
function weeklyProgress() {
  const sc = homeScores(), t = sc.tracked, oura = window.ouraOn?.() ? S.dd.oura : null;
  const nights = oura ? Math.min(7, (window.OURA || []).filter(n => new Date(n.date + 'T12:00:00') <= clock()).length) : 0;
  const rows = [
    ['move', t.move ? { pct: t.move.pct, label: `${t.move.label} sessions` } : null],
    ['mend', oura && nights ? { pct: Math.round(nights / 7 * 100), label: `${nights}/7 nights synced` } : null],
    ['mind', t.mind ? (t.mind.upcoming ? { pct: 0, label: 'Check-in due Sun', up: true } : { pct: t.mind.pct, label: `${t.mind.label} check-in` }) : null],
    ['maint', null]];
  const vals = rows.map(r => r[1]).filter(v => v && !v.up), ps = vals.length ? Math.round(vals.reduce((n, v) => n + v.pct, 0) / vals.length) : 0;
  return { rows, ps, att: sc.att, agreed: sc.agreed, week: Math.min(sc.cw, SEED.weeks.length), tracked: vals.length > 0 };
}
function planScoreCard() {
  const { rows, ps, week, tracked, att, agreed } = weeklyProgress();
  const upcoming = strengthFor(weekOf(clock())).filter(x => x.at > clock()).length;
  const pace = rows[0][1] && upcoming && rows.filter(([, v]) => v && !v.up).length === 1
    ? Math.round((att + upcoming) / agreed * 100) : null;
  return `<div class="sec"><button class="card dn-pscard" onclick="dnGo('dscore')">
    <div class="row" style="gap:18px">
      ${ring(ps,96,'var(--progress-ink)',`<div><div class="member-score">${tracked ? ps+'%' : '—'}</div><div class="lbl">This week</div></div>`)}
      <div class="grow"><div class="lbl cy">Plan score</div><p class="h3" style="margin:4px 0 6px">Week ${week} of ${SEED.weeks.length}${pace == null ? '' : ' · on pace for '+pace+'%'}</p></div>
    </div>
    <div class="strand-meter-list home-strand-meters">${rows.map(([k,v]) => v && !v.up ? strandMeter(k, v.pct) : `<span class="untracked">${strandMeter(k, 0, { label: v?.up ? 'Due Sun' : 'Not tracked' })}</span>`).join('')}</div>
  </button></div>`;
}
// The original booked-workout card, reading Diane's actual next coached session.
function featured() {
  const d = S.dd, now = clock(), cw = weekOf(now), all = [...strengthFor(cw), ...strengthFor(cw + 1)];
  const ended = all.filter(x => x.at <= now && x.at.toDateString() === now.toDateString()).pop();
  const s = ended && (status(ended) === 'Unconfirmed' || status(ended) === 'Attended') ? ended : all.find(x => x.at > now);
  if (!s) return '';
  const st = status(s), attended = st === 'Attended', unconf = st === 'Unconfirmed', felt = (d.effort || {})[s.id];
  const dayName = s.at.toDateString() === now.toDateString() ? 'Today' : s.at.toDateString() === new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).toDateString() ? 'Tomorrow' : DOW[s.at.getDay()];
  const act = unconf ? `<button class="btn sm" onclick="openCheckin('${s.id}')">Check in</button>` : attended && !felt ? `<button class="btn sm ghost" onclick="dnBooking('${s.id}')">Rate how it felt</button>` : '';
  return `<div class="sec dn-hsec"><h2 class="dn-h">${attended || unconf ? 'Earlier today' : 'Up next'}</h2>
   <div class="dn-nextrow${movedIn(s)}" id="why-session-${s.id}"><button class="dn-nextmain" onclick="dnBooking('${s.id}')"><span class="ic" style="background:${PIL.move.c}">${I('dumb', 18)}</span>
    <span class="grow"><b>${dayName} with Elena</b><span>Strength · ${time(s.at).replace(':00', '')}${s.moved ? ' · moved from Thu' : ''} · 30 min</span></span><span class="pill dn-st ${st.replace(/\s/g, '-').toLowerCase()}">${st}</span></button>${act}</div></div>`;
}
function dayAgenda(sel, day) {
  const items = itemsOn(day), name = sel === 0 ? 'Today' : `${DOW[day.getDay()]}, ${MON[day.getMonth()]} ${day.getDate()}`;
  const sub = it => it.kind === 'routine' ? 'Your routine' : it.kind === 'gcal' ? 'Google Calendar · Demo' : it.kind === 'visit' ? (S.dd.appt?.status === 'booked' ? 'Video visit · Confirmed' : 'Video visit · Requested') : it.kind === 'service' ? 'Booked with Plait' : `Elena · ${status(it)}`;
  return `<div class="dn-agenda2"><div class="between"><b class="dn-dayname">${items.length ? name : `${name} · Rest day`}</b><button class="link xs" onclick="dnOpenPlanDay('${day.toISOString()}')">Open in Plan</button></div>
   ${items.map(it => `<button class="dn-agrow" onclick="${it.kind === 'strength' ? `dnBooking('${it.id}')` : it.kind === 'visit' ? 'dnAppt()' : it.kind === 'gcal' ? "dnRecord('gcal')" : `dnOpenPlanDay('${day.toISOString()}')`}"><span class="ic" style="background:${PIL[strandOf(it)].c}">${I(it.kind === 'strength' ? 'dumb' : strandOf(it), 15)}</span><span class="grow"><b>${esc(it.title.replace(' · Dr. Patel', ''))} · ${time(it.at).replace(':00', '')}</b><span>${sub(it)}</span></span></button>`).join('')}</div>`;
}
// Your Plait Profile: the four strands, icon-led. Untracked strands keep a faint tint, no fill.
function plaitProfile(sc) {
  const cell = (k, v) => `<div class="dn-pp ${v ? '' : 'none'}" style="--c:${PIL[k].c}"><span class="dn-ppic">${v ? ring(v.pct, 46, PIL[k].c, I(k, 16)) : I(k, 16)}</span><b>${PIL[k].name}</b><span>${v ? v.label : 'Not tracked yet'}</span></div>`;
  const t = sc.tracked;
  return `<div class="sec"><div class="between" style="margin-bottom:10px"><span class="lbl">Your Plait profile</span><button class="link" onclick="dnGo('dscore')">Plan Score</button></div>
   <button class="card dn-ppcard" style="width:100%" onclick="dnGo('progress')">${cell('move', t.move && { pct: t.move.pct, label: `${t.move.label} sessions` })}${cell('mend', null)}${cell('mind', t.mind && !t.mind.upcoming ? { pct: t.mind.pct, label: `${t.mind.label} check-ins` } : null)}${cell('maint', null)}</button></div>`;
}
// One next action, chosen from the demo state, never repeating the featured card's action.
function nextAction() {
  const d = S.dd, hero = strengthFor(4).find(x => x.hero), heroSt = hero ? status(hero) : null;
  let a = null;
  if (d.elenaReq?.status === 'ack') a = ['mind', 'Elena replied', 'View conversation', `dnElena(${d.elenaReq.reply})`];
  else if (heroSt === 'Attended' && !(d.effort || {})[HERO.id] && clock().toDateString() !== heroTo().toDateString()) a = ['move', 'How did strength feel?', 'Rate Friday’s session', `dnBooking('${HERO.id}')`];
  if (!a) return `<div class="sec" style="margin-top:12px"><button class="card row member-win" onclick="dnReflect()"><span class="ic" style="background:var(--mind)">${I('mind',20)}</span><span class="grow"><span class="xs muted">Mind · Daily reflection</span><b>Write down one win</b></span>${I('chev')}</button></div>`;
  return `<div class="sec"><button class="card row" style="width:100%;text-align:left" onclick="${a[3]}"><div class="ic" style="background:${PIL[a[0]].c}">${I(a[0], 20)}</div><div class="grow"><b style="font:700 15px var(--display)">${a[1]}</b><div class="xs muted">${a[2]}</div></div>${I('chev', 18, 'var(--tx3)')}</button></div>`;
}
function checkinRow() {
  const d = S.dd, cw = weekOf(clock()), sun = addDays(monday(cw), 6), next = d.done.sunday && cw === 4 ? addDays(sun, 7) : sun;
  if (!d.checkin) return `<div class="sec"><button class="link dn-setcheck" onclick="dnOpenChat('home')">${I('target', 14)} Set up a check-in</button></div>`;
  return `<div class="sec"><button class="card row dn-checkrow" style="width:100%;text-align:left" onclick="dnGo('dassist')"><div class="ic" style="color:var(--cy)">${I('target', 18)}</div><div class="grow"><b style="font:700 14px var(--display)">${d.paused ? 'Weekly check-in · Paused' : `Sunday at ${d.remindAt.replace(':00', '')}`}</b><div class="xs muted">${d.paused ? 'Plait won’t text you until you resume' : d.done.sunday && cw === 4 ? `Delivered Sun, Oct 25 · next ${MON[next.getMonth()]} ${next.getDate()}` : `Next: Sun, ${MON[next.getMonth()]} ${next.getDate()}`}</div></div>${I('chev', 16, 'var(--tx3)')}</button></div>`;
}
// One milestone that belongs to Diane, shown only once its record exists.
function milestone() {
  const d = S.dd, first = SEED.sessions.find(x => x.week === 1 && x.status === 'completed');
  const m = d.att && !d.att.missed && heroMoved() ? ['Moved it and made it', 'Thursday didn’t work. Friday did.', 'Fri, Oct 23'] : first ? ['First coached strength session', 'With Elena', 'Tue, Sep 29'] : null;
  if (!m) return '';
  return `<div class="sec"><button class="card strand-surface dn-milestone" style="--accent:${PIL.move.c};width:100%;text-align:left" onclick="dnGo('progress')"><span>${I('star', 16)}</span><span class="grow"><b>${m[0]}</b><span class="xs">${m[1]} · ${m[2]}</span></span>${I('chev', 16, 'var(--tx3)')}</button></div>`;
}

// What Diane can actually track, each with its source. Charts sit still while she reads.
function healthSection() {
  const now = clock();
  // Labels follow the source: the Oura chip sits on the chart it plots (Oura · Demo for the
  // seeded fixture, Oura for a real connection); Diane's own entries say Your note.
  const oura = window.ouraOn?.() ? S.dd.oura : null, ouraLabel = oura?.real ? 'Oura' : 'Oura · Demo';
  // Sleep notes: one equal marker per dated note, with a short excerpt. Dates with no note
  // simply don't appear (unlogged), so nothing ever reads as zero.
  const notes = sleepEntries().filter(e => e.date <= now && e.note).slice(-4);
  const excerpt = t => (t.length > 46 ? t.slice(0, 44).replace(/\s+\S*$/, '') + '…' : t);
  const last = notes[notes.length - 1], bw = window.bloodwork?.(), bwNames = bw ? Object.keys(bw).slice(0, 3) : [];
  const shortName = n => n.replace(/, 25-OH$/, '').replace('Hemoglobin A1c', 'A1c');
  const bwLine = bwNames.map(n => { const a = bw[n], v = a[a.length - 1]; return `${shortName(n)} ${v.value}${v.unit === '%' ? '%' : ''}`; }).join(' · ');
  const bwDate = bwNames.length ? window.recFmt(bw[bwNames[0]][bw[bwNames[0]].length - 1].date) : '';
  const row = (icn, k, title, sub, chip, go) => `<div class="dn-hrow"><button class="dn-hmain" onclick="${go}"><span class="ic" style="background:${PIL[k].c}">${icn}</span><span class="grow"><b>${title}</b><span>${sub}</span></span></button>${chip}</div>`;
  return `<div class="sec dn-hsec dn-health"><h2 class="dn-h">Your health</h2>
   <div class="card dn-hlist">
    ${row(I('mend', 16), 'mend', 'Sleep', oura ? `Last night ${Math.floor(window.OURA[2].mins / 60)}h ${window.OURA[2].mins % 60}m${last ? ` · your note ${short(last.date)}` : ''}` : last ? `“${esc(excerpt(last.note))}” · ${short(last.date)}` : 'Tell Plait how you slept', oura ? `<button class="dn-src-chip" onclick="dnOuraSheet()">${I('heart', 12)}${ouraLabel}</button>` : `<button class="dn-src-chip" onclick="dnSleepDetail()">${I('user', 12)}Your notes</button>`, oura ? 'dnOuraSheet()' : 'dnSleepDetail()')}
    ${oura ? `<div class="dn-hchart dn-hchart-sm">${'<div class="dn-hbars">' + window.OURA.map(n => `<button onclick="dnOuraSheet('${n.date}')" aria-label="${n.label}: ${Math.floor(n.mins / 60)} hours ${n.mins % 60} minutes"><span><i style="--h:${n.mins / 480}"></i></span><b>${Math.floor(n.mins / 60)}h ${n.mins % 60}m</b><small>${n.label}</small></button>`).join('') + '</div>'}</div>` : ''}
    ${bwNames.length ? row(I('heart', 16), 'mend', 'Bloodwork', `${bwLine} · ${bwDate}`, `<button class="dn-src-chip" onclick="dnGo('drecords')">${ic('doc', 12)}Lab report</button>`, "dnGo('drecords')") : ''}
    ${row(ic('doc', 16), 'move', 'Bone health', 'Low bone mass · baseline DXA, Sep 18', `<button class="dn-src-chip" onclick="dnRecOpen('rec-dxa')">${ic('doc', 12)}DXA report</button>`, "dnGo('diag')")}
   </div></div>`;
}

/* ---------- Conversation ---------- */
// "Today", "Yesterday", or the weekday and date, measured from the demo clock.
function dayLabel(at, withTime) {
  const c = clock(), day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), diff = Math.round((day(c) - day(at)) / 864e5);
  const base = diff === 0 ? 'Today' : diff === 1 ? 'Yesterday' : `${DOW[at.getDay()]}, ${MON[at.getMonth()]} ${at.getDate()}`;
  return withTime ? `${base} · ${time(at)}` : base;
}
function bubble(m) {
  const anim = m.id > S.dd.seen ? ' dn-in' : '';
  if (m.t === 'day') return `<div class="dn-dayline${anim}">${esc(m.at ? dayLabel(new Date(m.at), m.time) : m.text)}</div>`;
  if (m.t === 'gap') return `<div class="dn-gap${anim}">${esc(m.text)}</div>`;
  if (m.t === 'typing' && S.dd.pending === 'move') return `<div class="dn-row plait dn-optrow${anim}"><div class="dn-card dn-options dn-pending" role="status"><p class="dn-optlead">${esc(m.text || LOOKUP.move)}</p><div class="dn-skel"><i></i><i></i></div></div></div>`;
  if (m.t === 'typing') return `<div class="dn-row plait${anim}"><div class="dn-bub plait dn-typing">${m.text ? `<span>${esc(m.text)}</span>` : ''}<i></i><i></i><i></i></div></div>`;
  if (m.t === 'call') return `<div class="dn-dayline${anim}">${ic('phone', 13)} Call with Plait${m.at ? ` · ${short(new Date(m.at))}, ${time(new Date(m.at))}` : ''} · ${m.dur}</div>`;
  if (m.t === 'voice') return `<div class="dn-row diane${anim}"><div class="dn-bub diane dn-voice"><div class="dn-wave">${ic('mic', 15)}${Array.from({ length: 22 }, (_, i) => `<i style="height:${6 + ((i * 7) % 13)}px"></i>`).join('')}<span>${m.dur}</span></div><p>${esc(m.text)}</p><small>Voice note · transcript</small></div></div>`;
  if (m.t === 'msg') return `<div class="dn-row ${m.who}${anim}" data-mid="${m.id}"><div class="dn-bub ${m.who}">${esc(m.text)}${m.via === 'call' ? '<small>From your call</small>' : ''}</div>
    ${m.src ? `<div class="dn-src">${esc(m.src)}</div>` : ''}${m.links ? `<div class="dn-links">${m.links.map(([icn, label, target]) => target.startsWith('http') ? `<a class="dn-link" href="${target}" target="_blank" rel="noopener">${ic(icn, 13)}${esc(label)}</a>` : `<button class="dn-link" onclick="${target}">${I(icn, 13)}${esc(label)}</button>`).join('')}</div>` : ''}${m.action ? `<button class="btn sm dn-act" data-k="act-${m.id}" onclick="${m.action[1]}">${m.action[0]}</button>` : ''}${m.actions2 ? `<div class="dn-acts">${m.actions2.filter(([t]) => !(t === 'Ask Elena' && S.dd.elenaReq)).map(([t, f], i) => t === 'Ask Elena' ? `<button class="${S.dd.hero === 'pending' ? 'link dn-quietlink' : 'btn sm ghost dn-act'}" data-k="act-${m.id}-${i}" onclick="${f}">Ask Elena about setup</button>` : `<button class="link dn-quietlink" data-k="act-${m.id}-${i}" onclick="${f}">${t}</button>`).join('')}</div>` : ''}${m.quick && m.quick.some(([k]) => !(m.used || []).includes(k)) ? `<div class="dn-quicks">${m.quick.filter(([k]) => !(m.used || []).includes(k)).map(([k, t]) => `<button class="chip dn-quick" onclick="dnQuick(${m.id},'${k}')">${esc(t)}</button>`).join('')}</div>` : ''}${m.actions && !S.dd.done.madeIt && !S.dd.att ? `<div class="dn-acts">${m.actions.map(([t, f], i) => `<button class="btn sm ${i ? 'ghost' : ''} dn-act" data-k="act-${m.id}-${i}" onclick="${f}">${t}</button>`).join('')}</div>` : ''}</div>`;
  if (m.t === 'sunchoices') { const d = S.dd, vp = d.notes.some(n => n.id === 'q-sleep'), q = d.careReq, pt = ['sent', 'network', 'confirmed'].includes(q?.status);
    const ptText = pt ? `Dr. Patel · ${new Date(q.at2).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} at ${new Date(q.at2).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}${q.status === 'confirmed' ? '' : q.status === 'network' ? ' · network check' : ' · requested'}` : '';
    const open = [!vp && `<button class="dn-choice" onclick="dnAddSleepQ();refresh()">${I('note', 15)}<span class="grow"><b>Add to Visit prep</b><small>Your note and the Oura nights, for your doctor</small></span></button>`,
      !pt && `<button class="dn-choice" onclick="dnCareFind()">${I('cal', 15)}<span class="grow"><b>Find a Dr. Patel visit</b><small>See her openings · nothing books without you</small></span></button>`].filter(Boolean);
    return `<div class="dn-row plait${anim}">${open.length ? `<div class="dn-choices" role="group" aria-label="Separate choices">${open.join('')}</div>` : ''}
      <div class="dn-rx-row">${vp ? rx('Saved to Visit prep', "dnNote('q-sleep')", 'note') : ''}${pt ? rx(ptText, "dnGo('dcare')", 'cal') : ''}</div></div>`; }
  if (m.t === 'quiet') return `<button class="dn-quiet${anim}" onclick="dnGo('dassist')">${I('clock', 14)} ${S.dd.paused ? 'Weekly check-in paused' : `Sundays at ${S.dd.remindAt.replace(':00', '')}`}</button>`;
  if (m.t === 'logged') return `<div class="dn-row plait${anim}"><div class="dn-statuschip ack dn-logged">${I('check', 13)} ${esc(m.text)}</div>${m.links ? `<div class="dn-links">${m.links.map(([icn, label, target]) => `<button class="dn-link" onclick="${target}">${I(icn, 13)}${esc(label)}</button>`).join('')}</div>` : ''}</div>`;
  if (m.t === 'ctx') return `<div class="dn-dayline dn-ctx${anim}">${I('cal', 13)} ${esc(m.text)}</div>`;
  if (m.t === 'options') return optionsCard(anim, m);
  if (m.t === 'proposal') return proposalCard(anim);
  if (m.t === 'receipt') return '';
  if (m.t === 'rappt') { const a = S.dd.appt; if (!a || !['booked', 'requested'].includes(a.status)) return ''; const t = apptAt();
    return `<div class="dn-rcpt dn-apptrcpt${anim}" data-k="rappt"><span class="dn-rcpt-ic">${I(a.status === 'booked' ? 'check' : 'clock', 14)}</span><span class="grow"><b>${a.status === 'booked' ? 'Booked' : 'Requested'} · Video visit with Dr. Patel</b><span>${DOW[t.getDay()]}, ${MON[t.getMonth()]} ${t.getDate()} · ${time(t)}</span>
      <span class="dn-rcpt-links"><button class="link" onclick="dnOpenPlanDay('${t.toISOString()}','${a.id}')">View in Plan</button><button class="link" onclick="dnCare('care-patel')">Dr. Patel</button>${S.dd.notes.some(n => n.id === 'q-sleep') ? `<button class="link" onclick="dnNote('q-sleep')">View visit prep</button>` : ''}</span></span></div>`; }
  if (m.t === 'rnote') return S.dd.notes.some(n => n.id === 'q-sleep') && !['booked', 'requested'].includes(S.dd.appt?.status) ? rcpt(anim, 'rnote', "dnNote('q-sleep')", 'Sleep note saved privately', 'Visit prep · only you can see it', 'lock') : '';
  if (m.t === 'appt') return apptCard(anim);
  if (m.t === 'oura') return window.ouraCard?.(anim) || '';
  if (m.t === 'propose') return window.proposeCard?.(m, anim) || '';
  if (m.t === 'sched') return schedCard(anim);
  if (m.t === 'act') return actChip(m, anim);
  if (m.t === 'offer') return window.dnOfferCard?.(m, anim) || '';
  if (m.t === 'req') { const r = S.dd.elenaReq; if (!r) return '';
    const chg = S.dd.ackAnim || S.dd.reqAnim ? ' dn-chip-change' : '';
    if (r.status === 'ack') return `<button class="dn-statuschip ack dn-reqlink${anim}${chg}" data-k="req" onclick="dnElena(${r.reply})">${I('check', 13)} Elena replied · <u>View conversation</u></button>`;
    return `<div class="dn-statuschip ${r.status}${anim}${chg}" role="status">${r.status === 'sending' ? '<i class="dn-spin" aria-hidden="true"></i> Sending to Elena…' : `${I('clock', 13)} Sent to Elena`}</div>`; }
  if (m.t === 'resource') { const saved = S.dd.monday; return `<div class="dn-card dn-resource${anim}"><span class="lbl">${STANFORD.kind}</span><b class="dn-t">${STANFORD.title}</b><span class="xs muted">${STANFORD.source}</span><button class="link dn-why xs" id="why-pick-stanford" style="display:block;margin-top:4px" onclick="dnWhy('pick','stanford')">Why this pick?</button><div class="row" style="gap:8px;margin-top:10px"><a class="btn sm" href="${STANFORD.url}" target="_blank" rel="noopener">${ic('headphones', 14)} Listen</a><button class="btn sm ghost" data-k="save" onclick="dnSaveEpisode()" ${saved ? 'aria-pressed="true"' : ''}>${saved ? `${I('check', 14)} Saved for Monday` : 'Save for Monday'}</button></div></div>`; }
  if (m.t === 'saved') return `<button class="dn-quiet${anim}" onclick="dnOpenItem('stanford')">${ic('book', 14)} Saved to Your Library</button>`;
  if (m.t === 'backup') return heroMoved()
    ? rcpt(anim, 'backup', planDay(heroTo(), HERO.id), 'Your week, rewoven.', `Strength with Elena · ${when(heroTo())}`, 'check', 'View my Plait')
    : heroExpired() ? '' : `<div class="dn-card dn-prop${anim}"><b class="dn-t">Strength with Elena</b><div class="dn-move"><s>Thursday, 2:00 PM</s> ${ic('arrow', 14)} <b>Friday, 3:30 PM</b></div><div class="xs muted">30 min · Included · Thursday stays booked until you choose</div><button class="btn" data-k="backup" onclick="dnAccept('1530')">Move to 3:30</button></div>`;
  if (m.t === 'rebook') return S.dd.rebook
    ? rcpt(anim, 'rebook', planDay(REBOOK, 'strength-rebook'), 'Woven into your week.', `Strength with Elena · ${when(REBOOK)}`, 'check', 'View my Plait')
    : `<div class="dn-card dn-prop${anim}"><b class="dn-t">Strength with Elena</b><div class="dn-move"><b>Monday, Oct 26 · 2:30 PM</b></div><div class="xs muted">30 min · Included</div><button class="btn" data-k="rebook" onclick="dnRebook()">Book session</button></div>`;
  if (m.t === 'week') {
    const items = weekItems(m.w);
    return `<div class="dn-card dn-prop${anim}"><div class="lbl">Proposed week</div>${items.map(it => `<div class="dn-mini"><span>${DOW[it.at.getDay()].slice(0, 3)} ${time(it.at)}</span><b>${esc(it.title)}</b></div>`).join('')}
      ${S.dd.weekKept ? `<span class="dn-done" data-k="week" tabindex="-1">${I('check', 16)} Next week confirmed</span>` : `<button class="btn" data-k="week" onclick="dnKeepWeek()">Keep this week</button>`}</div>`;
  }
  return '';
}
// Two connected source cards: what the calendar holds, what the provider offers, and why 9:30 is out.
function schedInner() {
  const [wa, wb] = workBlock(), a = S.dd.appt, pick = a ? apptAt().getTime() : null;
  const clash = t => t < wb && new Date(+t + PROVIDER.minutes * 60e3) > wa;
  return `<div class="dn-sched"><div class="dn-schedcol"><span class="lbl">Google Calendar · Demo</span><p><b>8:00 AM</b> Pilates</p><p><b>${time(wa)}–${time(wb)}</b> Work block</p></div>
    <span class="dn-schedlink" aria-hidden="true"></span>
    <div class="dn-schedcol"><span class="lbl">Provider schedule · Demo</span>${PATEL_OPENINGS.map(t => `<p class="${clash(t) ? 'out' : t.getTime() === pick ? 'pick' : ''}"><b>${time(t)}</b> ${clash(t) ? 'Overlaps work block' : t.getTime() === pick ? 'Video visit → proposal' : 'Video visit'}</p>`).join('')}</div></div>`;
}
function schedCard(anim) { return S.dd.appt ? `<div class="dn-card dn-schedcard${anim}">${schedInner()}<div class="dn-links"><button class="dn-link" onclick="dnRecord('gcal')">${I('cal', 13)}Google Calendar · Demo</button><button class="dn-link" onclick="dnRecord('provider')">${I('cal', 13)}Provider schedule · Demo</button></div></div>` : ''; }
function actChip(m, anim) { return `<div class="dn-statuschip ${m.ok ? 'ack' : 'sent'}${anim}" role="status">${I(m.ok ? 'check' : 'clock', 13)} ${esc(m.text)}</div>`; }
function rcpt(anim, k, onclick, title, sub, icon = 'check', go = '') {
  return `<button class="dn-rcpt${anim}" data-k="${k}" onclick="${onclick}"><span class="dn-rcpt-ic">${I(icon, 14)}</span><span class="grow"><b>${title}</b><span>${sub}</span>${go ? `<span class="dn-rcpt-go">${go}</span>` : ''}</span>${I('chev', 15, 'var(--tx3)')}</button>`;
}
const when = t => `${DOW[t.getDay()]} at ${time(t)}`;
const planDay = (t, id) => `dnOpenPlanDay('${t.toISOString()}','${id}')`;
// The provider option: everything Diane needs before she says yes, and what goes to the clinic.
function apptCard(anim) {
  const d = S.dd, a = d.appt; if (!a) return '';
  if (a.status === 'booked') return '';
  const at = apptAt();
  return `<div class="dn-card dn-prop dn-apptcard${anim}"><span class="lbl">Video visit · ${a.minutes} min</span>
    <b class="dn-t">${DOW[at.getDay()]}, ${MON[at.getMonth()]} ${at.getDate()} · ${time(at)}</b>
    <div class="xs muted">${a.name} · ${a.clinic}</div>
    <div class="dn-apptrows"><span>${a.coverage}</span><span>Sent to the clinic: “${a.reason}”. Your sleep note stays private.</span></div>
    ${a.stale ? `<p class="xs dn-err" style="margin:6px 0 0">${time(new Date(a.was))} filled before it was booked. This is the next opening that fits.</p>` : ''}
    ${a.failed ? '<p class="xs dn-err" style="margin:6px 0 0">Couldn’t reach the office. Nothing is booked.</p>' : ''}
    <button class="btn" data-k="appt" onclick="dnBookVisit()" ${d.pending || d.call ? 'disabled' : ''}>${a.failed ? 'Try again' : 'Book visit'}</button>
    <span class="xs muted">Nothing is booked until you say yes.</span></div>`;
}
// Elena's Friday openings as two plain rows. The move button appears only after a pick;
// once moved, the choices become one quiet receipt. Why these times? opens the evidence inline.
function optionsCard(anim, m = {}) {
  const d = S.dd, lead = m.text ? `<p class="dn-optlead">${esc(m.text)}</p>` : '';
  if (heroMoved()) return `<div class="dn-row plait dn-optrow">${lead ? `<div class="dn-bub plait">${esc(m.text)}</div>` : ''}<div class="dn-rx-row dn-shrink">${rx(`Moved to Friday at ${slotLabel(d.slot)}`, planDay(heroTo(), HERO.id), 'cal')}</div></div>`;
  if (heroExpired()) return `<div class="dn-card dn-prop expired${anim}"><b class="dn-t">Strength with Elena</b><div class="dn-move"><s>Thursday, 2 PM</s> → <s>Friday, ${slotLabel(d.pick || '1430')}</s></div><div class="xs muted">This opening has passed</div>${d.rebook ? '' : `<button class="btn ghost" onclick="dnFindAnother()">Find another time</button>`}</div>`;
  const row = slot => { const on = d.pick === slot, gone = (slot === '1430' && d.done.taken) || (slot === '1530' && d.done.taken2);
    return `<button class="dn-slotrow${on ? ' on' : ''}" role="radio" aria-checked="${on}" ${gone ? 'disabled' : ''} data-k="opt-${slot}" onclick="dnPick('${slot}')"><span class="dn-radio" aria-hidden="true"></span><b>Fri · ${slotLabel(slot)}</b>${gone ? '<span class="xs muted">Just taken</span>' : ''}</button>`; };
  const pref = d.intake?.avail?.afternoon;
  const why = d.whyTimes ? `<div class="dn-whytimes" id="dn-whytimes">
      <span class="lbl">Elena’s openings · Fri, Oct 23</span>
      <div class="dn-wt">${[['1:00 PM', 'Booked'], ['2:30 PM', d.taken ? 'Just taken' : 'Open'], ['3:30 PM', 'Open'], ['4:30 PM', 'Booked']].map(([t, st]) => `<span class="${st === 'Open' ? 'open' : ''}"><b>${t}</b>${st}</span>`).join('')}</div>
      <p class="xs">${pref ? `You told Plait afternoons work${d.intake?.words?.easier ? `: “${esc(d.intake.words.easier.split(/(?<=[.!?])\s+/).find(x => /afternoon/i.test(x)) || d.intake.words.easier)}”` : ''}` : 'Both fit around your Monday and Wednesday Pilates.'}</p>
      <p class="xs muted">Thursday at 2 PM stays booked until you move it.</p></div>` : '';
  return `<div class="dn-row plait dn-optrow"><div class="dn-card dn-options${anim ? ' dn-swap' : ''}">${lead}<div class="between dn-opthead"><b class="dn-t">Strength with Elena</b><span class="xs muted">30 min · Included</span></div>
    <div class="dn-slotlist" role="radiogroup" aria-label="Friday openings">${row('1430')}${row('1530')}</div>
    ${d.pick && !d.moving ? `<button class="btn dn-movebtn" data-k="proposal" onclick="dnAccept()">Move to Friday at ${slotLabel(d.pick)}</button>` : ''}
    <button class="link dn-whylink" aria-expanded="${!!d.whyTimes}" aria-controls="dn-whytimes" onclick="dnWhyTimes()">Why these times?</button>${why}</div></div>`;
}
// A small tappable receipt for something already done.
export function dnWhyTimes() { S.dd.whyTimes = !S.dd.whyTimes; refresh(); setTimeout(() => document.querySelector('.dn-options')?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }), 30); }
function rx(text, onclick, icon = 'check') { return `<button class="dn-rx" onclick="${onclick}">${I(icon, 13)}<span>${esc(text)}</span>${I('chev', 13, 'var(--tx3)')}</button>`; }
function proposalCard() { return ''; }
function chat() {
  const d = S.dd, key = d.busy || d.rec ? null : nextLine();
  const waiting = d.pending || d.busy;
  return `<div class="dn-chat">
  <header class="topbar detail-header dn-head">
    <button class="dn-backlbl" type="button" onclick="dnThreadBack()" aria-label="Messages${S.dd.elena.unread ? `, ${S.dd.elena.unread} new from Elena` : ''}">${I('back', 18)}<span>Messages</span>${S.dd.elena.unread ? '<i class="dn-dot" aria-hidden="true"></i>' : ''}</button>
    <div class="dn-who">${window.plaitMarkColor ? window.plaitMarkColor(26) : plaitMark(26)}<b>Plait</b></div>
    <button class="btn sm ghost dn-callbtn" onclick="dnCall()" ${waiting ? 'disabled' : ''}>${ic('phone', 15)} Call</button>
  </header>
  <div class="dn-thread" role="log" aria-live="polite" aria-label="Conversation with Plait">${d.msgs.map(bubble).join('')}</div>
  <div class="dn-compose${d.draft.trim() ? ' typing' : ''}">
    ${(() => { if (waiting || d.rec || d.hero === 'pending') return '';
      if (key && key !== 'checkin') return `<button class="dn-suggest" data-k="suggest" onclick="dnSuggest()"><span>Suggested reply</span>${esc(lineText(key))}</button>`;
      if (!d.done.checkin && !d.checkin && heroMoved()) return `<button class="dn-suggest-sm" data-k="checkin" onclick="dnCheckinAsk()">${I('clock', 14)} Set up a Sunday check-in</button>`;
      if (d.phase === 'wed' && !d.oura && !d.done.move) return `<button class="dn-suggest" data-k="oura" onclick="dnOuraStart()"><span>Suggested reply</span>I keep waking up around three. Is that showing up anywhere?</button>`;
      if (!d.done.rescan && ['fri', 'sun', 'tue', 'tue2', 'w8'].includes(d.phase)) return `<button class="dn-suggest" data-k="rescan" onclick="dnRescan()"><span>Suggested question</span>${esc(window.RESCAN_Q || '')}</button>`;
      return ''; })()}
    ${d.rec ? `<div class="dn-rec"><i></i>Recording voice note…</div>` : `
    <div class="dn-field">
      <textarea id="dn-input" rows="1" placeholder="Message Plait" oninput="dnDraft(this)" onkeydown="if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();dnSend()}" aria-label="Message Plait">${esc(d.draft)}</textarea>
      <button class="dn-mic" onclick="dnMic()" aria-label="Record a voice note">${ic('mic', 20)}</button>
      <button class="dn-send" onclick="dnSend()" aria-label="Send">${ic('send', 18)}</button>
    </div>`}
  </div></div>`;
}
function callScreen() {
  const c = S.dd.call || { state: 'idle' };
  const ready = false;
  return `<div class="dn-call ${c.state}">
   <div class="dn-call-top"><button class="dn-sound" aria-pressed="${soundOn}" onclick="dnSound()">${soundOn ? 'Sound on' : 'Sound off'}</button></div>
   <div class="dn-orb" aria-hidden="true"><i></i><i></i>${plaitMark(80)}</div>
   <p class="dn-state" role="status" aria-live="polite">${CALL_LABEL[c.state]}</p>
   <div class="dn-tx" aria-live="polite">
    <div class="dn-cap" ${(c.state === 'listening' && c.heard) || c.state === 'speaking' || c.state === 'ready' ? '' : 'hidden'}><span class="dn-cap-who">${c.state === 'listening' ? 'Diane' : 'Plait'}</span><p class="dn-cap-text">${esc(c.state === 'listening' ? c.heard : c.said)}</p></div>
    <p class="dn-work" hidden></p>
    <div class="dn-callchips" aria-label="Records Plait used">${(c.chips || []).map(([icn, label, target]) => `<button class="dn-link" onclick="${target}">${I(icn, 13)}${esc(label)}</button>`).join('')}</div>
    <div class="dn-callcard" ${ready ? '' : 'hidden'}></div>
    <p class="dn-mutednote" ${c.muted ? '' : 'hidden'}>You’re muted. Plait can’t hear you.</p>
    <p class="xs muted dn-callnote"></p></div>
   <div class="dn-call-actions"><button class="dn-cbtn${c.muted ? ' on' : ''}" aria-pressed="${!!c.muted}" onclick="dnMute()">${ic(c.muted ? 'micoff' : 'mic', 22)}<span>${c.muted ? 'Unmute' : 'Mute'}</span></button><button class="dn-cbtn hang" onclick="dnEndCall()">${ic('hangup', 24)}<span>Hang up</span></button></div>
   <button class="dn-typeinstead" onclick="dnEndCall()">Type instead</button>
  </div>`;
}
export function dnCheckinSheet() { dnGo('dassist'); }

/* ---------- Change details ---------- */
function change() {
  const d = S.dd, att = heroMoved() && d.att && !d.att.missed;
  const rows = [['Coach', `${COACH.name} · ${COACH.role}`], ['Where', SEED.services[0].location], ['Length', '30 minutes'], ['Added cost', '$0 · included in your plan'], ['Why', "Your mom's appointment on Thursday"], ['You accepted', heroMoved() ? `Wed, Oct 21 · ${time(HERO.accepted)}` : 'Not yet'], ['Status', heroMoved() ? (d.att ? `${status({ hero: true, moved: true, at: heroTo() })} · ${SOURCE[d.att.source]}` : clock() > heroTo() ? 'Attendance not confirmed yet' : 'Booked') : 'Waiting on you']];
  return `${tbar('Change details', "dnRet('dchange','home')")}<div class="pad">
   <div class="dn-ba"><div><span class="lbl">Before</span><s>${dayTime(HERO.from)}</s><span class="xs muted">Thu, Oct 22</span></div>${ic('arrow', 18)}<div><span class="lbl">After</span><b>${dayTime(heroTo())}</b><span class="xs muted">Fri, Oct 23</span></div></div>
   <div class="card dn-list" style="margin-top:12px">${rows.map(([a, b]) => `<div class="dn-set"><span>${a}</span><b>${b}</b></div>`).join('')}</div>
   ${more('Plait checked Elena’s club schedule. The booking changed only after you tapped Move session.')}
   ${att ? `<button class="btn" style="margin-top:16px" onclick="dnRevise()">Revise next week</button>` : `<button class="btn ghost" style="margin-top:16px" onclick="dnOpenChat('dchange')">Talk to Plait</button>`}
  </div>`;
}

/* ---------- Plan ----------
 * Maya's My Plan, section for section: header card, My goals fold, This week with the
 * By strand / By day toggle, the colored strand folds, the weekly bars, Plan updates.
 * Same classes and inline styles as plan.js; every number comes from Diane's records.
 */
const D_GOALS = [
  { t: M.goals[0], p: 'move', sub: 'Two 30-minute strength sessions a week with Elena', tag: 'Strength' },
  { t: M.goals[1], p: 'maint', sub: 'Supervised strength after your Sep 18 bone-density scan', tag: 'Clinician' },
  { t: M.goals[2], p: 'mind', sub: 'Reformer Pilates Mon and Wed · Saturday walk with friends', tag: 'Routine' },
];
const planWeek = () => S.dd.pw || weekOf(clock());
const dayIndex = date => (date.getDay() + 6) % 7; // Mon = 0
const strandOf = it => (it.strand ? it.strand : it.kind === 'visit' ? 'mend' : it.kind === 'strength' || it.title === 'Reformer Pilates' ? 'move' : 'maint');
function weekNums(w) {
  const ss = strengthFor(w).map(status);
  return { agreed: ss.length, attended: ss.filter(x => x === 'Attended').length, unconfirmed: ss.includes('Unconfirmed') };
}
function checkinDone(w) { return w === 4 ? !!S.dd.done.sunday : w < 4 ? true : S.dd.phase === 'w8' && w <= 8; }
function dStrand(k, w) {
  const items = dStrandItems(k, w);
  const tracked = items.filter(x => x.t && !x.untracked), done = tracked.reduce((n, x) => n + x.d, 0), tot = tracked.reduce((n, x) => n + x.t, 0);
  const pct = tot ? Math.round(done / tot * 100) : 0, open = S.openStrand === k;
  const label = tot ? (k === 'move' ? `${done} of ${tot} attended` : `${done}/${tot}`) : items.length ? 'Your routine' : 'No data yet';
  const rows = items.length ? items.map(dItemRow).join('') : `<div class="it"><div class="grow"><b style="font:700 15px var(--display)">Nothing tracked yet</b><div class="xs dim" style="margin-top:3px">${k === 'mend' ? 'Your sleep question lives in your visit notes.' : 'Ask Plait to add something.'}</div></div>${k === 'mend' ? `<button class="btn sm ghost" onclick="dnGo('dvisit')">Visit notes</button>` : ''}</div>`;
  return `<div class="card" style="padding:0;margin-bottom:10px;overflow:hidden"><button class="row" style="width:100%;text-align:left;padding:14px 16px;gap:12px" data-strand-fold aria-controls="fold-${k}" onclick="togglePlanFold(this,'${k}')" aria-expanded="${open}">
   <span class="grow">${strandMeter(k, pct, { label })}</span>
   <span class="fold-arrow">${I('chev', 16, 'var(--tx3)')}</span></button>
   <div id="fold-${k}" class="fold ${open ? 'open' : ''}" ${open ? '' : 'inert'}><div class="fold-clip"><div class="list inset-section" style="padding:4px 16px 8px">${rows}</div></div></div></div>`;
}
function dStrandItems(k, w) {
  const out = [];
  if (k === 'move') {
    const ss = weekItems(w).filter(i => i.kind === 'strength'), sts = ss.map(status);
    out.push({ n: 'Strength with Elena', where: 'At Plait', t: ss.length, d: sts.filter(x => x === 'Attended').length,
      when: ss.map((x, i) => `${DOW[x.at.getDay()].slice(0, 3)}${sts[i] === 'Attended' ? ' ✓' : ''} ${time(x.at)}`).join(' · '),
      pips: sts.map(x => x === 'Attended' ? 'd' : x === 'Booked' || x === 'Move waiting' ? 'b' : x === 'Unconfirmed' ? 'u' : 'm'),
      cta: sts.includes('Unconfirmed') ? `<button class="btn sm" onclick="dnBooking('${HERO.id}')">Enter check-in code</button>` : `<span class="pill" style="color:var(--good)">${I('check', 11)} Set</span>`,
      tags: ['Strength', 'Clinician'] });
    out.push({ n: 'Reformer Pilates', where: 'Your routine', t: 2, d: 0, untracked: true, when: 'Mon · Wed · 8:00 AM', pips: ['', ''], cta: '<span class="pill">Kept</span>', tags: ['Routine'] });
  }
  if (k === 'mind' && (S.dd.checkin || w < 4)) out.push({ n: 'Weekly check-in with Plait', where: 'In the app', t: 1, d: checkinDone(w) ? 1 : 0, when: `Sundays · 6:00 PM${S.dd.paused ? ' · paused' : ''}`, pips: [checkinDone(w) ? 'd' : 'b'], cta: `<button class="btn sm ghost" onclick="dnGo('dassist')">Edit</button>`, tags: ['Routine'] });
  if (k === 'maint') out.push({ n: 'Walk with friends', where: 'Your routine', t: 1, d: 0, untracked: true, when: 'Sat · 9:00 AM', pips: [''], cta: '<span class="pill">Kept</span>', tags: ['Routine'] });
  return out;
}
function dItemRow(x) {
  const pips = x.pips.map(c => `<i class="${c === 'd' ? 'd' : c === 'b' ? 'b' : ''}" style="${c === 'u' ? 'background:transparent;box-shadow:inset 0 0 0 1.5px var(--line)' : c === 'm' ? 'background:#E9E9E9' : ''}"></i>`).join('');
  const tags = x.tags.map(tg => { const g = D_GOALS.find(z => z.tag === tg); return `<span class="pill goal-chip" style="font-size:9px;padding:3px 6px;--accent:${PIL[g.p].c}">${I('target', 10)} ${tg}</span>`; }).join('');
  return `<div class="it" style="align-items:flex-start"><div class="grow"><div class="between"><b style="font:700 15px var(--display)">${x.n}</b><span class="xs num">${x.untracked ? '—' : `${x.d}/${x.t}`}</span></div>
   <div class="row" style="gap:8px;margin-top:3px"><span class="xs" style="color:var(--tx2)">${x.where}</span><span class="xs dim">·</span><span class="xs dim">${x.when}</span></div>
   <div class="between" style="margin-top:8px"><div class="pips">${pips}</div>${x.cta}</div>
   <div class="row" style="gap:5px;margin-top:8px;flex-wrap:wrap">${tags}</div></div></div>`;
}
// Extra lines a calendar event can carry: a saved listen on Monday's Pilates, Elena's note.
function eventExtras(it) {
  const d = S.dd, out = [];
  if (it.kind === 'routine' && it.title === 'Reformer Pilates' && it.at.toDateString() === MONDAY_PILATES.toDateString() && d.monday) out.push(`<a class="dn-listen" href="${STANFORD.url}" target="_blank" rel="noopener">${ic('headphones', 13)} Listen: ${STANFORD.short}</a><button class="link dn-why xs" onclick="dnWhy('pick','stanford')">Why this pick?</button>`);
  if (it.kind === 'strength' && d.elenaReq && it.id === nextSessionId()) out.push(`<span class="dn-req ${d.elenaReq.status}">${d.elenaReq.status === 'ack' ? 'Elena has your note' : 'Request sent to Elena'}</span>`);
  return out.join('');
}
// By day: Home's week strip, then the selected day in plan.js's dayView card.
function dDayView(w) {
  const m = monday(w), items = weekItems(w), now = clock();
  const sel = S.dd.pday ?? (w === weekOf(now) ? dayIndex(now) : 0);
  const strip = `<div class="week plan-week-strip">${[0, 1, 2, 3, 4, 5, 6].map(i => { const dt = addDays(m, i), has = items.some(it => dayIndex(it.at) === i); return `<button data-choice="pday" class="d ${i === sel ? 'on' : ''}" aria-label="${DOW[dt.getDay()]}, ${MON[dt.getMonth()]} ${dt.getDate()}" onclick="S.dd.pday=${i};rerender()">${DAYN3[dt.getDay()]}<b>${dt.getDate()}</b><i class="${has ? 'y' : ''}"></i></button>`; }).join('')}</div>`;
  const day = addDays(m, sel), list = items.filter(it => dayIndex(it.at) === sel);
  const isToday = day.toDateString() === now.toDateString();
  const badge = it => { if (it.kind === 'routine') return '<span class="xs dim">Your routine</span>'; if (it.kind === 'gcal') return `<button class="pill" onclick="dnRecord('gcal')">Google Calendar · Demo</button>`; if (it.kind === 'visit') return `<button class="pill cy" style="color:var(--cy)" onclick="dnAppt()">${S.dd.appt.status === 'booked' ? 'Confirmed' : 'Requested'}</button>`; const st = status(it); return st === 'Attended' ? `<span class="row xs" style="gap:4px;color:var(--good)">${I('check', 15)} Attended</span>` : st === 'Booked' ? '<span class="pill cy" style="color:var(--cy)">Booked</span>' : st === 'Move waiting' ? '<span class="pill">Move waiting</span>' : st === 'Unconfirmed' ? `<button class="pill dn-st unconfirmed" onclick="dnBooking('${it.id}')">Unconfirmed</button>` : `<span class="xs dim">${st}</span>`; };
  const at = list.filter(it => it.kind === 'strength').length;
  const card = `<div class="card plan-day-card" style="margin-top:14px;${isToday ? 'background:var(--s2);border:0;padding:17px' : ''}"><div class="between"><span class="lbl" style="${isToday ? 'color:var(--cy)' : ''}">${isToday ? 'Today' : `${DOW[day.getDay()].slice(0, 3)} ${day.getDate()}`}</span><span class="xs dim">${at} at Plait</span></div>
   ${list.map(it => `<div class="inset-row dn-dayrow${movedIn(it)}" ${it.id ? `id="pr-${it.id}"` : ''} style="padding:9px 0"><div class="between"><div class="row" style="gap:10px"><span class="ic review-strand daily-strand" style="background:${PIL[strandOf(it)].c}" role="img" aria-label="${PIL[strandOf(it)].name}">${I(strandOf(it))}</span><div><div class="sm" style="font-weight:600">${esc(it.title)}</div><div class="xs dim">${time(it.at)}${it.moved ? ' · moved from Thu 2:00 PM' : ''}${it.hero && S.dd.att ? ` · ${SOURCE[S.dd.att.source]}` : ''}</div>${it.kind === 'strength' ? `<button class="link dn-why xs" id="why-plan-${it.id}" onclick="dnWhy('plan','${it.id}')">Why it’s in my Plait</button>` : ''}</div></div>${badge(it)}</div>${eventExtras(it)}</div>`).join('') || '<div class="xs dim" style="padding:8px 0">Rest day</div>'}</div>`;
  return strip + card;
}
// Weekly reviews: plan.js's weeks strip, one column per week of Diane's eight.
function dWeeksStrip() {
  const H = 96, cw = weekOf(clock()), stats = weekStats();
  return `<div class="weeks-strip" style="display:flex;gap:5px;align-items:flex-end;height:${H + 44}px">${SEED.weeks.map((wk, i) => { const n = wk.week, fut = n > cw, st = stats.find(x => x.week === n); const v = st ? Math.round(st.attended / st.agreed * 100) : 0;
    return `<button style="--lag:${i * 65}ms;flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;gap:4px" ${fut ? 'disabled' : ''} onclick="S.dd.pw=${n};S.dd.pday=null;rerender();document.getElementById('view').scrollTo({top:0,behavior:'smooth'})" aria-label="Week ${n}${st ? `: ${st.attended} of ${st.agreed} sessions` : ''}">
     <span class="xs num" style="font-size:10px;color:${fut ? 'transparent' : 'var(--tx2)'}">${st ? `${st.attended}/${st.agreed}` : ''}</span>
     <span class="week-column" style="width:100%;height:${fut ? 14 : Math.max(8, v / 100 * H)}px;border-radius:4px 4px 0 0;${fut ? 'border:1px dashed var(--line);border-bottom:0' : n === cw ? 'background:var(--cyd);box-shadow:inset 0 0 0 1.5px var(--cy)' : `background:${v >= 100 ? 'var(--cy)' : '#555555'}`}"></span>
     <span class="xs week-axis-label" style="font-size:10px;color:${n === cw ? 'var(--cy)' : 'var(--tx3)'};font-weight:${n === cw ? 700 : 400}">${n}</span></button>`; }).join('')}</div>
   <div class="between xs dim" style="margin-top:6px"><span>Attended of agreed sessions</span><span>Tap a week</span></div>`;
}
function dChanges() {
  const rows = [];
  if (S.dd.elenaReq) rows.push(['Oct 25', 'Elena will walk you through equipment setup', 'You asked on Sunday. No times changed.']);
  if (heroMoved()) rows.push(['Oct 21', `Moved Thursday strength to Friday ${friTime()}`, 'Your mom’s appointment. Changed when you tapped Move session.']);
  rows.push(['Oct 4', 'Two 30-minute strength sessions a week', 'Agreed with Elena after your assessment. Pilates and your walk stay.'], ['Sep 27', 'Plan created', 'One coached introduction first, around the routine you already have.']);
  return rows.map(([d, t, w]) => `<div class="card" style="margin-bottom:8px;padding:12px 14px"><div class="between"><b style="font:700 14px var(--display)">${t}</b><span class="xs dim" style="white-space:nowrap;margin-left:8px">${d}</span></div><div class="xs muted" style="margin-top:4px"><b style="color:var(--tx2)">Why:</b> ${w}</div></div>`).join('');
}
// The session Diane should act on next, and the action that fits where it stands.
function nextSessionCard() {
  const d = S.dd, now = clock(), cw = weekOf(now);
  const all = Array.from({ length: Math.min(cw + 1, SEED.weeks.length + 1) }, (_, i) => strengthFor(i + 1)).flat();
  const open = all.find(x => status(x) === 'Unconfirmed');
  const x = open || all.find(y => y.at > now);
  if (!x) return `<div class="card dn-nextcard"><span class="lbl">Next session</span><b class="dn-t">Nothing booked yet</b><button class="btn sm" onclick="dnOpenChat('plan')">Find a time with Elena</button></div>`;
  const st = status(x);
  const action = st === 'Unconfirmed' ? [`Enter check-in code`, `dnBooking('${x.id}')`]
    : st === 'Move waiting' ? ['Review the move', "dnOpenChat('plan')"]
    : ['View booking', `dnBooking('${x.id}')`];
  return `<div class="card dn-nextcard"><div class="between"><span class="lbl">${st === 'Unconfirmed' ? 'Waiting for check-in' : 'Next session'}</span><span class="pill dn-st ${st.replace(/\s/g, '-').toLowerCase()}">${st}</span></div>
   <b class="dn-t" style="margin-top:6px">Strength with Elena · ${short(x.at)}, ${time(x.at)}</b>
   <span class="xs muted">${esc(SEED.services[0].location)} · 30 min · Included${x.moved ? ' · moved from Thu' : ''}</span>
   <button class="btn sm" style="margin-top:10px;align-self:flex-start" onclick="${action[1]}">${action[0]}</button></div>`;
}
// Plan details: goals, why the plan exists, and where reminders live.
// Open Health context at one record (the DXA, the clinician note, or the coach plan).
export function dnDiag(id) { dnGo('diag'); setTimeout(() => { const el = document.getElementById(id); if (el) { el.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); el.classList.add('dn-flash'); setTimeout(() => el.classList.remove('dn-flash'), 1200); } }, 60); }
export function dnPlanDetails() {
  openSheet(`<span class="lbl">Plan details</span><p class="h2" style="margin:6px 0 4px">8-week strength plan</p><p class="sm muted" style="margin:0 0 12px">Sep 28 – Nov 22 · two 30-minute sessions a week with Elena</p>
   <div class="dn-why-block" style="background:var(--s1)"><span class="lbl">Why it’s in your plan</span><p>${WHY_STRENGTH}</p><div class="dn-links"><button class="dn-link" onclick="closeSheet();dnDiag('dn-dxa')">${ic('doc', 13)}Baseline DXA · Sep 18</button><button class="dn-link" onclick="closeSheet();dnDiag('dn-clin')">${ic('doc', 13)}Clinician recommendation · Sep 24</button><button class="dn-link" onclick="closeSheet();dnDiag('dn-coachplan')">${I('plan', 13)}Coach-agreed plan · Oct 4</button></div></div>
   ${S.dd.intake ? `<span class="lbl dn-gaplbl">What you told Plait · Sep 28</span><p class="sm" style="margin:4px 0 0">${S.dd.intake.avail ? ['morning', 'afternoon', 'evening'].filter(k => S.dd.intake.avail[k]).map(k => k[0].toUpperCase() + k.slice(1) + 's').join(' · ') : 'No availability given'}${S.dd.intake.routine.length ? ` · keeping ${S.dd.intake.routine.map(r => `${r.name} (${r.when})`).join(', ')}` : ''}</p><button class="link xs" onclick="closeSheet();dnIntakeSource('a-when')">Your intake</button>` : ''}
   <span class="lbl dn-gaplbl">My goals</span>
   ${D_GOALS.map((g, i) => `<div class="row" style="padding:8px 0;align-items:flex-start;gap:12px"><div class="av" style="width:26px;height:26px;font-size:12px;background:var(--cyd);color:var(--cy)">${i + 1}</div><div class="grow"><b style="font:700 15px var(--display)">${esc(g.t)}</b><div class="xs muted" style="margin-top:2px">${g.sub}</div></div>${ptag(g.p)}</div>`).join('')}
   <button class="btn ghost" style="margin-top:14px" onclick="closeSheet();dnGo('dassist')">Reminders · My Plait assistant</button>`);
}
export function dnPlanWeek(step) { const d = S.dd, w = Math.min(SEED.weeks.length + 1, Math.max(1, planWeek() + step)); d.pw = w; d.pday = null; rerender(); }
// Open Plan → By day on a given date (used by the "Pilates · Mon 8 AM" source link).
export function dnOpenPlanDay(iso, id) {
  const day = new Date(iso); S.pview = 'day'; S.dd.pw = weekOf(day); S.dd.pday = dayIndex(day); dnGo('plan');
  if (id) setTimeout(() => { const el = document.getElementById(`pr-${id}`); if (!el) return; el.scrollIntoView({ block: 'center' }); el.classList.add(S.dd.inserted?.includes(id) ? 'dn-flash' : 'dn-insert'); S.dd.inserted = [...new Set([...(S.dd.inserted || []), id])]; save(); setTimeout(() => el.classList.remove('dn-flash', 'dn-insert'), 1400); }, 60);
}
function plan() {
  const d = S.dd, now = clock(), cw = weekOf(now), w = planWeek(), total = SEED.weeks.length;
  const n = weekNums(w), pct = n.agreed ? Math.round(n.attended / n.agreed * 100) : 0;
  const m = monday(w), e = addDays(m, 6);
  const range = `${MON[m.getMonth()]} ${m.getDate()}–${e.getMonth() === m.getMonth() ? '' : MON[e.getMonth()] + ' '}${e.getDate()}`;
  const ns = nextStrength(), nextSun = addDays(monday(cw), 6);
  const daysLeft = Math.max(0, Math.round((weekEnd(w) - now) / 864e5));
  return `${tbar('My plan', '', askBtn('plan'))}
  <div class="pad"><button class="dn-planhead" onclick="dnPlanDetails()" aria-label="Plan details"><span class="grow"><b>8-week strength plan · Week ${Math.min(cw, total)} of ${total}</b><span class="dn-planpips">${SEED.weeks.map((_, i) => `<i class="${i < cw - 1 ? 'done' : i === cw - 1 ? 'now' : ''}"></i>`).join('')}</span></span><span class="link">Details</span></button>
   ${window.journeyEntry ? window.journeyEntry() : ''}
   ${nextSessionCard()}</div>
  <div class="sec"><div class="between plan-week-heading"><span class="lbl dn-weeknav"><button class="dn-wkbtn" aria-label="Previous week" ${w <= 1 ? 'disabled' : ''} onclick="dnPlanWeek(-1)">${I('back', 14)}</button><span><span class="dn-sr">${w === cw ? 'This week' : w === cw + 1 ? 'Next week' : `Week ${w}`}, </span>${range}</span><button class="dn-wkbtn" aria-label="Next week" ${w >= total + 1 ? 'disabled' : ''} onclick="dnPlanWeek(1)">${I('chev', 14)}</button>${w !== cw || (S.dd.pday != null && S.dd.pday !== dayIndex(now)) ? `<button class="dn-today" onclick="S.dd.pw=null;S.dd.pday=null;rerender()">Today</button>` : ''}</span>
   <div class="seg plan-view-toggle" role="group" aria-label="Plan view">${[['strand', 'By strand'], ['day', 'By day']].map(([id, t]) => `<button class="${S.pview === id ? 'on' : ''}" aria-pressed="${S.pview === id}" onclick="S.pview='${id}';rerender()">${t}</button>`).join('')}</div></div>
   ${S.pview === 'day' ? dDayView(w) : PK.map(k => dStrand(k, w)).join('')}</div>
  <div class="sec"><div class="between" style="margin-bottom:6px"><span class="lbl">Your ${total} weeks</span><span class="xs muted">${totals().attended}/${totals().agreed} so far · tap a week</span></div><div class="card">${dWeeksStrip()}</div></div>
  <div class="sec" style="margin-bottom:28px"><div class="between" style="margin-bottom:10px"><span class="lbl">Plan updates</span></div>${dChanges()}
   <div class="card" style="margin-top:10px"><div class="row" style="gap:10px"><div class="av">EL</div><div class="grow"><div class="lbl cy" style="font-size:9px">Your coach</div><b style="font:700 14px var(--display)">${COACH.name}</b></div><button class="btn sm ghost" onclick="dnGo('dexpect')">What to expect</button></div></div></div>`;
}

/* ---------- Diagnostics (health context) ---------- */
function diag() {
  const hr = r => `<div class="dn-set"><span>${r.site} · ${r.metric}</span><b class="num">${r.value.toFixed(1)}</b></div>`;
  return `${tbar('Health context', "dnRet('diag','profile')", askBtn('diag'))}<div class="pad">
   <span class="lbl">Why you came to Plait</span>
   <div class="card dn-report" id="dn-dxa"><div class="between"><b class="dn-t">${REPORT.kind}</b></div>
    <div class="xs muted" style="margin:2px 0 10px">Sep 18, 2026 · you confirmed these values</div>
    <div class="dn-list">${REPORT.printed_values.map(hr).join('')}<div class="dn-set"><span>Printed impression</span><b>${REPORT.printed_impression}</b></div></div>
    ${more('One baseline scan. No repeat scan yet, so no change is shown. Plait reads the report; it doesn’t diagnose.')}</div>
   <span class="lbl dn-gaplbl">Clinician guidance · Sep 24</span>
   <div class="card" id="dn-clin"><p class="sm" style="margin:0">“${esc(CARE.clinical_note.text)}”</p>${more('From your clinician’s note. It isn’t an exercise clearance.')}</div>
   <span class="lbl dn-gaplbl">Coach-agreed plan · Oct 4</span>
   <div class="card" id="dn-coachplan"><p class="sm" style="margin:0">${esc(SEED.plan_versions[1].content)}</p>${more('Agreed with Elena, a strength coach. Separate from your clinician’s guidance.')}</div>
   <span class="lbl dn-gaplbl">What you’ve told us</span>
   <div class="card dn-list"><div class="dn-set"><span>Menopause</span><b>Self-reported</b></div><div class="dn-set"><span>GLP-1 medication</span><b>Managed by your prescriber</b></div><div class="dn-set"><span>Sleep</span><b>Waking some nights</b></div></div>
   ${more('In your words, kept as context. Plait doesn’t guess at causes.')}
   <button class="card dn-why" style="margin:16px 0 28px" onclick="dnGo('dvisit')"><span class="ic">${ic('doc', 18)}</span><div class="grow"><b class="dn-t">Questions for your next visit</b><div class="xs muted">${S.dd.notes.length} saved · private</div></div>${I('chev', 16, 'var(--tx3)')}</button>
  </div>`;
}

/* ---------- Progress ----------
 * Metric first, chart second, details on tap. Every number comes from the same booking
 * records and demo clock as Book, Plan and Home: "due" means the session time has passed;
 * future bookings are counted separately as upcoming, never as missed.
 */
const SEP28 = D(9, 28);
function strengthCounts() {
  const now = clock(), cw = weekOf(now);
  const all = SEED.weeks.filter(w => w.week <= cw).flatMap(w => strengthFor(w.week));
  const due = all.filter(x => x.at <= now), upcoming = all.filter(x => x.at > now);
  return { due: due.length, attended: due.filter(x => status(x) === 'Attended').length, upcoming: upcoming.length, unconfirmed: due.filter(x => status(x) === 'Unconfirmed').length };
}
function confidencePoints() {
  const now = clock();
  return SEED.weeks.map(w => ({ week: w.week, at: weekEnd(w.week), v: w.confidence_0_to_10 })).filter(pt => pt.at <= now);
}
export function dnPgWeek(n) { const d = S.dd; d.pgw = d.pgw === n ? null : n; rerender(); }
export function dnPgPoint(i) { const d = S.dd; d.pgp = d.pgp === i ? null : i; rerender(); }
export function dnWhySheet() {
  openSheet(`<div class="dn-detail"><span class="lbl">Why it’s in your plan</span><p class="sm" style="margin:8px 0 12px">${WHY_STRENGTH}</p>
   <div class="dn-links"><button class="dn-link" onclick="closeSheet();dnGo('diag')">${ic('doc', 13)}Baseline DXA · Sep 18</button><button class="dn-link" onclick="closeSheet();S.pview='strand';dnGo('plan')">${I('plan', 13)}Coach-agreed plan</button></div></div>`);
}
function strengthCard() {
  const d = S.dd, now = clock(), c = strengthCounts(), ws = SEED.weeks.filter(w => w.week <= weekOf(now));
  const mark = x => { const st = status(x); return st === 'Attended' ? 'att' : st === 'Booked' || st === 'Move waiting' ? 'up' : st === 'Cancelled' ? 'can' : 'miss'; };
  const fresh = d.att && !(d.attSeen || []).includes('progress');
  const cols = ws.map(w => { const ss = strengthFor(w.week), sel = d.pgw === w.week, att = ss.filter(x => status(x) === 'Attended').length;
    return `<button class="dn-pgcol${sel ? ' on' : ''}" aria-pressed="${sel}" aria-label="Week ${w.week}: ${att} of ${ss.length} attended" onclick="dnPgWeek(${w.week})">
      <span class="dn-pgpips">${ss.map(x => `<i class="${mark(x)}${x.hero && x.moved && fresh && mark(x) === 'att' ? ' fresh' : ''}"></i>`).join('')}</span><b>W${w.week}</b><span>${att}/${ss.length}</span></button>`; }).join('');
  const selW = d.pgw && ws.find(w => w.week === d.pgw);
  const detail = selW ? `<div class="dn-pgdetail" role="region" aria-label="Week ${selW.week} sessions">${strengthFor(selW.week).map(x => { const st = status(x);
    const src = x.hero && d.att ? (d.att.source === 'coach_code' ? 'Confirmed with Elena’s check-in code' : SOURCE[d.att.source]) : st === 'Attended' ? 'Club check-in' : '';
    return `<button class="dn-pgrow" onclick="dnBooking('${x.id}')"><span class="grow"><b>Strength with Elena · ${DOW[x.at.getDay()].slice(0, 3)} ${time(x.at)}</b>${x.moved ? '<span>Moved from Thu</span>' : ''}${src ? `<span>${src}</span>` : ''}</span><span class="pill dn-st ${st.replace(/\s/g, '-').toLowerCase()}">${st}</span></button>`; }).join('')}</div>` : '';
  return `<div class="card dn-metric"><div class="between"><span class="dn-mhead"><span class="dn-micon" style="background:${PIL.move.c}">${I('move', 16)}</span>Strength consistency</span><span class="xs muted">${MON[SEP28.getMonth()]} ${SEP28.getDate()} – ${MON[now.getMonth()]} ${now.getDate()}</span></div>
   <p class="dn-mvalue"><b class="num">${c.attended} of ${c.due}</b><span>due sessions attended</span></p>
   <div class="dn-mchips">${c.upcoming ? `<span class="dn-mchip up">${c.upcoming} upcoming</span>` : ''}${c.unconfirmed ? `<span class="dn-mchip miss">${c.unconfirmed} awaiting check-in</span>` : ''}</div>
   <div class="dn-pgchart">${cols}</div>
   ${detail || '<p class="xs muted" style="margin:8px 0 0">Tap a week to see each session and its status.</p>'}</div>`;
}
function confidenceCard() {
  const d = S.dd, pts = confidencePoints();
  if (!pts.length) return '';
  const W = 320, H = 120, padL = 22, padR = 10, padT = 10, padB = 22;
  const t0 = pts[0].at.getTime(), t1 = pts[pts.length - 1].at.getTime(), span = Math.max(1, t1 - t0);
  const x = pt => padL + (pts.length === 1 ? (W - padL - padR) / 2 : (pt.at.getTime() - t0) / span * (W - padL - padR));
  const y = v => padT + (1 - v / 10) * (H - padT - padB);
  const grid = [0, 5, 10].map(v => `<line x1="${padL}" x2="${W - padR}" y1="${y(v)}" y2="${y(v)}" stroke="var(--s3)"/><text x="${padL - 6}" y="${y(v) + 3}" text-anchor="end" font-size="9" fill="var(--tx2)">${v}</text>`).join('');
  const line = pts.map((pt, i) => `${i ? 'L' : 'M'}${x(pt)} ${y(pt.v)}`).join(' ');
  const sel = d.pgp != null ? pts[d.pgp] : null, last = pts[pts.length - 1];
  return `<div class="card dn-metric"><div class="between"><span class="dn-mhead"><span class="dn-micon" style="background:${PIL.mind.c}">${I('mind', 16)}</span>Confidence</span><span class="dn-mchip self">Self-reported</span></div>
   <p class="dn-mvalue"><b class="num">${last.v}/10</b><span>Started at ${pts[0].v}/10</span></p>
   <div class="dn-confwrap"><svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Confidence check-ins from ${pts[0].v} to ${last.v} out of 10, ${short(pts[0].at)} to ${short(last.at)}">${grid}
    <path d="${line}" fill="none" stroke="var(--tx)" stroke-width="1.5"/>
    ${pts.map((pt, i) => `<circle cx="${x(pt)}" cy="${y(pt.v)}" r="${d.pgp === i ? 6 : 4.5}" fill="${d.pgp === i ? 'var(--tx)' : 'var(--bg)'}" stroke="var(--tx)" stroke-width="1.5"/>`).join('')}
    <text x="${padL}" y="${H - 6}" font-size="9" fill="var(--tx2)">${short(pts[0].at)}</text><text x="${W - padR}" y="${H - 6}" font-size="9" fill="var(--tx2)" text-anchor="end">${short(last.at)}</text></svg>
    ${pts.map((pt, i) => `<button class="dn-confhit" style="left:${x(pt) / W * 100}%;top:${y(pt.v) / H * 100}%" aria-label="${short(pt.at)}: ${pt.v} out of 10" aria-pressed="${d.pgp === i}" onclick="dnPgPoint(${i})"></button>`).join('')}</div>
   <p class="xs ${sel ? '' : 'muted'} dn-confcap" aria-live="polite">${sel ? `<b>${short(sel.at)}</b> · you answered ${sel.v}/10` : `${pts.length} weekly check-ins · tap a point`}</p>
   ${more('Your answer to one weekly question, from 0 to 10. It isn’t a clinical measure.')}</div>`;
}
function boneCard() {
  return `<div class="card dn-metric"><div class="between"><span class="dn-mhead"><span class="dn-micon" style="background:var(--s2)">${I('heart', 16)}</span>Bone health</span><span class="xs muted">${REPORT.date ? 'Sep 18, 2026' : ''}</span></div>
   <p class="dn-mvalue"><b class="dn-mtext">Baseline DXA</b><span>Printed impression: ${REPORT.printed_impression}</span></p>
   <p class="xs muted" style="margin:0 0 10px">One scan so far. A change can only show after a repeat scan.</p>
   <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn sm" onclick="dnGo('diag')">View report</button><button class="btn sm ghost" onclick="dnWhySheet()">Why it’s in your plan</button></div></div>`;
}
function visitCard() {
  const d = S.dd, q = d.notes.length;
  return `<button class="card dn-visitcard" onclick="dnGo('dsummary')"><span class="dn-micon" style="background:var(--s2)">${ic('doc', 16)}</span><span class="grow"><b class="dn-t">Prepare for my next visit</b><span class="xs muted">Attendance summary · ${q} ${q === 1 ? 'question' : 'questions'} · private until you share</span></span>${I('chev', 16, 'var(--tx3)')}</button>`;
}
function progress() {
  return `${tbar('Progress', "dnRet('progress','profile')", askBtn('progress'))}<div class="pad dn-progress">
   ${strengthCard()}
   ${confidenceCard()}
   ${boneCard()}
   ${visitCard()}
   <div style="margin:4px 2px 28px">${more('Attendance comes from club check-ins, Elena’s confirmations and your own answers. A session counts as due once its time has passed; upcoming bookings are shown separately. These numbers describe follow-through, not cause. There’s no comparison with other members until there’s a meaningful group to compare with.', 'How this is counted')}</div>
  </div>`;
}

/* ---------- Visit notes and summary ---------- */
function visit() {
  const d = S.dd;
  const a = d.appt?.status === 'booked' ? d.appt : null;
  return `${tbar('Visit prep', "dnRet('dvisit','progress')")}<div class="pad">
   <div class="dn-private">${I('lock', 15)} Private. Only you see these until you choose to share.</div>
   ${a ? `<button class="card dn-why" style="margin:0 0 12px" onclick="dnAppt()"><span class="ic">${I('mend', 18)}</span><div class="grow"><b class="dn-t">Video visit · Dr. Patel</b><div class="xs muted">${short(apptAt())} · ${time(apptAt())} · Booked</div></div>${I('chev', 16, 'var(--tx3)')}</button>` : ''}
   ${d.notes.length ? d.notes.map(n => `<div class="card dn-note${n.fresh ? ' dn-in' : ''}" id="note-${n.id}" tabindex="-1"><span class="lbl">${esc(n.for)}</span>
     ${d.editing === n.id
       ? `<textarea id="dn-edit" aria-label="Edit note">${esc(n.text)}</textarea><div class="row" style="gap:8px;margin-top:10px"><button class="btn sm" onclick="dnSaveNote('${n.id}')">Save</button><button class="btn sm ghost" onclick="S.dd.editing=null;rerender()">Cancel</button></div>`
       : `<p class="sm" style="margin:8px 0">“${esc(n.text)}”</p><span class="xs muted">${esc(n.meta)}</span><div class="dn-noteacts"><span class="row" style="gap:6px"><button class="btn sm ghost" onclick="S.dd.editing='${n.id}';rerender()">${ic('edit', 14)} Edit</button><button class="btn sm ghost" onclick="dnRemoveNote('${n.id}')">Remove</button></span></div>`}
   </div>`).join('') : '<p class="sm muted">No questions saved. Tell Plait in your own words and it will add them here.</p>'}
   <span class="lbl dn-gaplbl">Bring to your visit</span>
   <div class="card dn-list">
    <div class="dn-set"><span><b style="display:block;color:var(--tx);font-weight:600">Your note</b>In your own words</span><b>Included</b></div>
    ${window.ouraOn?.() ? `<div class="dn-set"><span><b style="display:block;color:var(--tx);font-weight:600">Oura · Demo</b><button class="link xs" onclick="dnOuraSheet()">${window.ouraTrend()}</button></span><button class="dn-toggle" role="switch" aria-checked="${!!d.include.oura}" aria-label="Include Oura trend" onclick="S.dd.include.oura=!S.dd.include.oura;rerender()"><i></i></button></div>` : ''}
    <div class="dn-set"><span><b style="display:block;color:var(--tx);font-weight:600">Uploaded DXA report</b><button class="link xs" onclick="dnDiag('dn-dxa')">Baseline · Sep 18, 2026</button></span><button class="dn-toggle" role="switch" aria-checked="${d.include.dxa !== false}" aria-label="Include baseline DXA" onclick="S.dd.include.dxa=S.dd.include.dxa===false;rerender()"><i></i></button></div>
   </div>
   ${(d.prepRecs || []).length ? `<div class="card dn-list" style="margin-top:8px">${d.prepRecs.map(k => { const [rid, name] = k.split('::'), r = window.records().find(x => x.id === rid), v = r?.values.find(y => y.name === name);
     return r ? `<div class="dn-set"><span><b style="display:block;color:var(--tx);font-weight:600">${esc(name || r.type)}</b>${esc(r.type)} · ${window.recFmt(r.date)}</span><b>${v ? `${esc(v.value)} ${esc(v.unit)}` : 'Whole report'}<br><button class="link xs" onclick="dnPrepRemove('${k}')">Remove</button></b></div>` : ''; }).join('')}</div>` : ''}
   <button class="btn ghost sm" style="margin-top:8px" onclick="dnPrepPick()">Add from health records</button>
   <p class="xs muted" style="margin:8px 2px 0">This is private until you choose to share it.</p>
   <span class="lbl dn-gaplbl">Sources, kept separate</span>
   <div class="card dn-list">
    <div class="dn-set"><span>Uploaded report</span><b><button class="link" onclick="dnDiag('dn-dxa')">Baseline DXA · Sep 18, 2026</button><br><span class="xs muted">Context for your visit</span></b></div>
    <div class="dn-set"><span>Clinician guidance</span><b>Supervised strength training after the scan<br><span class="xs muted">Your clinician’s note</span></b></div>
    <div class="dn-set"><span>Your notes</span><b>In your own words, above<br><span class="xs muted">Only you see these</span></b></div>
   </div>
   <p class="xs muted" style="margin:8px 2px 0">Your calendar and Dr. Patel’s schedule set the appointment options. The report is here only to help you prepare.</p>
   <button class="btn" style="margin:16px 0 28px" onclick="dnGo('dsummary')">Preview visit summary</button>
  </div>`;
}
export function dnSaveNote(id) { const n = S.dd.notes.find(x => x.id === id); n.text = document.getElementById('dn-edit').value.trim() || n.text; n.meta = 'Edited by you'; S.dd.editing = null; rerender(); }
export function dnRemoveNote(id) { S.dd.notes = S.dd.notes.filter(n => n.id !== id); toast('Removed from your visit notes'); rerender(); }
function glance() {
  const d = S.dd, c = strengthCounts(), pts = confidencePoints(), eff = Object.entries(d.effort || {});
  const row = (a, b, src) => `<div class="dn-set"><span><b style="display:block;color:var(--tx);font-weight:600">${a}</b>${src}</span><b>${b}</b></div>`;
  return `<div class="dn-list" style="padding:0">
    ${row('Strength with Elena', `${c.attended} of ${c.due} attended`, 'Club check-ins and Elena’s confirmations')}
    ${pts.length ? row('Confidence starting strength', `${pts[0].v}/10 → ${pts[pts.length - 1].v}/10`, `Self-reported, ${pts.length} weekly check-ins`) : ''}
    ${eff.length ? row('Effort you logged', eff.map(([, v]) => `${v}/10`).join(', '), 'Self-reported after Friday, Oct 23') : ''}
    ${row('Baseline DXA', `<button class="link" onclick="dnDiag('dn-dxa')">Sep 18, 2026</button>`, 'Your report; one scan, no repeat')}</div>`;
}
function summary() {
  const d = S.dd, t = totals(), inc = d.include;
  const words = d.msgs.filter(m => m.who === 'diane' && (m.text.startsWith('Friday felt') || m.text.startsWith('Friday worked') || m.text.startsWith('Thanks. I') || m.text.startsWith('Training felt') || m.text.startsWith('The time was') || m.text.startsWith('One more thing') || m.text.startsWith('I was up at three'))).map(m => m.text);
  const sec = (key, title, body) => `<div class="dn-sum${inc[key] ? '' : ' off'}"><div class="between"><span class="lbl">${title}</span><button class="dn-toggle" role="switch" aria-checked="${inc[key]}" aria-label="Include ${title}" onclick="S.dd.include.${key}=!S.dd.include.${key};rerender()"><i></i></button></div>${body}</div>`;
  return `${tbar('Visit summary', "dnRet('dsummary','dvisit')")}<div class="pad">
   <div class="dn-private">${I('lock', 15)} Draft preview. Nothing has been sent.</div>
   ${d.appt?.status === 'booked' ? `<button class="link xs" style="margin:0 2px 4px" onclick="dnAppt()">For your video visit with Dr. Patel · ${short(apptAt())}, ${time(apptAt())}</button>` : ''}
   <p class="xs muted" style="margin:0 2px 10px">Sep 28 – ${short(clock())} · private and editable · choose what to include</p>
   <div class="card">
    ${sec('glance', 'Progress at a glance', glance())}
    ${sec('attendance', 'Strength follow-through', `<p class="sm">${t.attended} of ${t.agreed} agreed coached strength sessions attended${d.phase === 'w8' ? '. Two rescheduled sessions were attended, including Thursday → Friday on Oct 23; one was later cancelled' : ''}.</p>
      ${heroMoved() && clock() > heroTo() ? `<p class="sm">Friday, Oct 23 at ${friTime()} PM: ${d.att ? `${d.att.missed ? 'missed' : 'attended'} · <b>${SOURCE[d.att.source]}</b>` : 'attendance not confirmed'}</p>` : ''}
      ${more('Club check-ins, Elena’s confirmations, your own answers, and your accepted plan.', 'Source')}`)}
    ${sec('words', 'In your own words', words.length ? words.map(w => `<p class="sm">“${esc(w)}”</p>`).join('') + more('Your messages to Plait.', 'Source') : '<p class="sm muted">Nothing yet.</p>')}
    ${sec('questions', 'Questions for your care team', d.notes.length ? d.notes.map(n => `<p class="sm"><b>${esc(n.for)}:</b> ${esc(n.text)}</p>`).join('') : '<p class="sm muted">None saved.</p>')}
    ${sec('report', 'Baseline report', `<p class="sm">DXA bone-density report, Sep 18, 2026. Printed impression: low bone mass. One baseline scan, no repeat.</p>${more('Your report, values you confirmed.', 'Source')}`)}
    <div class="dn-sum"><span class="lbl">Coach input</span><p class="sm muted">Elena hasn’t added notes for this visit.</p></div>
    <div class="dn-sum"><span class="lbl">Not claimed</span><p class="xs muted">${SEED.report.not_claimed.join(' · ')}</p></div>
   </div>
   <div class="row" style="gap:8px;margin-top:14px"><button class="btn ghost" onclick="dnGo('dvisit')">Edit my notes</button><button class="btn ghost" onclick="toast('Downloads aren’t available yet')">Download</button></div>
   <button class="btn" style="margin:8px 0 28px" onclick="dnShareSheet()">Choose who to share with</button>
  </div>`;
}
export function dnShareSheet() {
  const s = S.dd.share;
  const opt = (k, a, b) => `<button class="dn-opt" role="checkbox" aria-checked="${s[k]}" onclick="S.dd.share.${k}=!S.dd.share.${k};dnShareSheet()"><span class="check ${s[k] ? 'on' : ''}">${I('check', 18)}</span><span class="grow"><b>${a}</b><span class="xs muted">${b}</span></span></button>`;
  openSheet(`<p class="h2" style="margin-bottom:4px">Share your summary</p><p class="sm muted" style="margin:0 0 12px">You choose who sees it, and only the sections you left on.</p>
   ${opt('elena', 'Elena, your coach', 'Inside Plait. You agreed to coach summaries')}${opt('clinician', 'Your clinician', 'Sending outside Plait is off. Bring it or download it')}${opt('prescriber', 'Your GLP-1 prescriber', 'Sending outside Plait is off. Bring it or download it')}
   <button class="btn" style="margin-top:14px" onclick="closeSheet();toast('Sharing isn’t available yet. Nothing was sent.')">Share with selected</button>`);
}

/* ---------- Profile → My Plait assistant ----------
 * The weekly check-in Diane asked for, and the preferences she chose to save.
 * Plait reaches her in the app only; nothing goes to her phone number.
 */
const PREF_TEXT = { coach: ['Strength with Elena', 'You asked to stay with Elena'], friday: ['Friday afternoons work', 'You said Friday at 2:30 worked'] };
export function dnRemind(t) { S.dd.remindAt = t; refresh(); toast(`Weekly check-in moved to Sundays at ${t.replace(':00', '')}`); }
export function dnForgetPref(p) { S.dd.prefs = S.dd.prefs.filter(x => x !== p); refresh(); toast('Plait won’t use that anymore'); }
function assistant() {
  const d = S.dd;
  const times = ['5:00 PM', '6:00 PM', '7:00 PM'];
  return `${tbar('My Plait assistant', "dnRet('dassist','profile')")}<div class="pad">
   <span class="lbl dn-gaplbl" style="margin-top:6px">Weekly check-in</span>
   <div class="card">${d.checkin ? `<div class="between"><b class="dn-t">Sundays at ${d.remindAt.replace(':00', '')}</b><button class="dn-toggle" role="switch" aria-checked="${!d.paused}" aria-label="Weekly check-in on" onclick="S.dd.paused=!S.dd.paused;refresh()"><i></i></button></div>
    <p class="xs muted" style="margin:4px 0 12px">${d.paused ? 'Paused. Plait won’t message you on Sundays.' : `A message here to plan your week. You asked for it ${d.intake?.checkin === 'weekly' ? 'at your intake on Sep 28' : 'on Oct 21'}.`} Edit the time below, or switch it off to pause.</p>
    <div class="chips" role="group" aria-label="Check-in time">${times.map(t => `<button data-choice="remind" class="chip ${d.remindAt === t ? 'on' : ''}" ${d.paused ? 'disabled' : ''} onclick="dnRemind('${t}')">${t.replace(':00', '')}</button>`).join('')}</div>`
     : `<b class="dn-t">Not set up</b><p class="xs muted" style="margin:4px 0 12px">${d.intake?.checkin === 'later' ? 'At your intake on Sep 28 you said not right now. ' : ''}Ask Plait in your conversation, in your own words.</p><button class="btn sm" onclick="dnOpenChat('dassist')">Talk to Plait</button>`}</div>
   <span class="lbl dn-gaplbl">Your routine</span>
   <div class="card dn-list">${M.existing_routine.map(r => `<div class="dn-set"><span>${esc(r.activity)}</span><b>${r.days.map(x => x.slice(0, 3)).join(' · ')} · ${+r.time.slice(0, 2) % 12 || 12}${r.time.slice(3) === '00' ? '' : ':' + r.time.slice(3)} ${+r.time.slice(0, 2) < 12 ? 'AM' : 'PM'}</b></div>`).join('')}<div class="dn-set"><span>Strength with Elena</span><b>Two 30-minute sessions a week</b></div></div>
   <span class="lbl dn-gaplbl">How Plait reaches you</span>
   <div class="card dn-list"><div class="dn-set"><span>Messages</span><b>In the Plait app only</b></div><div class="dn-set"><span>Calls or texts to your phone</span><b>Off</b></div><div class="dn-set"><span>Lock screen</span><b>“New message from Plait”</b></div><div class="dn-set"><span>Quiet hours</span><b>8 PM – 8 AM</b></div></div>
   <span class="lbl dn-gaplbl">Preferences you saved</span>
   <div class="card dn-list">${d.prefs.length ? d.prefs.map(p => `<div class="dn-set"><span><b style="display:block;color:var(--tx);font-weight:600">${PREF_TEXT[p][0]}</b>${PREF_TEXT[p][1]}</span><button class="link" onclick="dnForgetPref('${p}')">Remove</button></div>`).join('') : '<p class="sm muted" style="margin:12px 0">Nothing yet. Plait only keeps what you choose to tell it.</p>'}</div>
   <span class="lbl dn-gaplbl">Who sees what</span>
   <div class="card dn-list"><div class="dn-set"><span>Elena</span><b>Coach summaries and requests you send</b></div><div class="dn-set"><span>Your visit notes</span><b>Only you</b></div></div>
   <button class="btn ghost" style="margin:16px 0 28px" onclick="dnOpenChat('dassist')">Open your conversation</button>
  </div>`;
}

/* ---------- How did you sleep? (self-reported, one tap) ---------- */
const SLEEP_ANSWERS = [[0, 'Slept through'], [1, 'Woke once'], [2, 'Woke a few times'], [4, 'Barely slept']];
export function dnSleepAsk() {
  openSheet(`<p class="h2" style="margin-bottom:4px">How did you sleep?</p><p class="sm muted" style="margin:0 0 14px">One tap. It shows on your Sleep card as self-reported, dated ${short(clock())}.</p>
   <div class="dn-sleepopts">${SLEEP_ANSWERS.map(([n, t]) => `<button class="chip" onclick="dnSleepLog(${n},'${t}')">${t}</button>`).join('')}</div>`);
}
export function dnSleepLog(n, text) {
  const d = S.dd, today = clock().toDateString();
  d.sleepLog = (d.sleepLog || []).filter(e => new Date(e.date).toDateString() !== today); // one answer per night
  d.sleepLog.push({ date: clock().toISOString(), woke: n, note: text, quick: true });
  closeSheet(); refresh(); toast('Saved to your Sleep card');
}

/* ---------- Profile → Your Library ---------- */
const LIB = {
  strength: { title: 'Starting strength', key: 'move', sub: 'After your bone-density scan', items: () => [
    { internal: "dnGo('dexpect')", title: 'What to expect with Elena', source: 'Plait', kind: 'Guide' }, NIAMS] },
  meno: { title: 'Midlife & menopause', key: 'mind', sub: 'Sleep, symptoms and questions for your visit', items: () => [
    ...(S.dd.saved.includes('stanford') ? [{ ...STANFORD, saved: S.dd.monday ? 'Saved for Monday · Pilates 8 AM' : 'External pick' }] : []),
    { internal: 'dnRead(0,this)', title: 'Your body, your questions', source: 'From the Plait team', kind: 'Article' }, MENO_SOCIETY] },
};
function library() {
  const d = S.dd, last = (d.sleepLog || []).slice(-1)[0];
  const cover = (r, c) => `<button class="dn-cover ${c.key === 'move' ? 'cov-strength' : 'cov-meno'}" style="--topic:var(--${c.key})" onclick="${r.internal || `window.open('${r.url}','_blank','noopener')`}"><span class="dn-cover-kind">${r.kind}</span><b>${r.title}</b><span class="dn-cover-src">${r.source}</span></button>`;
  return `${tbar('Your Library', "dnRet('dlib','profile')")}<div class="pad">
   <div class="dn-libhead"><div class="av" style="width:52px;height:52px;font-size:18px">D</div><div class="grow"><b class="dn-t">Diane’s shelf</b><span class="xs muted">${d.saved.length} saved · ${Object.keys(LIB).length} collections · private</span></div></div>
   ${d.monday ? `<button class="card dn-mondayfeat" onclick="dnOpenItem('stanford')"><span class="lbl">Saved for Monday · Pilates 8 AM</span><b class="dn-t">${STANFORD.title}</b><span class="xs muted">${STANFORD.source}</span></button>` : ''}
   ${d.saved.length ? `<div class="dn-shelf"><div class="between"><span class="lbl">Saved from the Plait team</span><span class="xs muted">${d.saved.length}</span></div>
     <div class="dn-shelf-row">${d.saved.map(teamItem).filter(Boolean).map(teamLibCover).join('')}</div><i class="dn-ledge" aria-hidden="true"></i></div>` : ''}
   <button class="dn-sleepq" onclick="dnSleepAsk()">${I('mend', 18)}<span class="grow">${last && new Date(last.date).toDateString() === clock().toDateString() ? `Last night: ${last.note.toLowerCase()}` : 'How did you sleep?'}</span>${ic('edit', 15)}</button>
   ${Object.entries(LIB).map(([id, c]) => `<div class="dn-shelf"><div class="between"><span class="lbl">${c.title}</span><button class="link" onclick="dnOpenLib('${id}')">All ${c.items().length}</button></div>
     <div class="dn-shelf-row">${c.items().map(r => cover(r, c)).join('')}</div><i class="dn-ledge" aria-hidden="true"></i></div>`).join('')}
   <span class="lbl dn-gaplbl">Also yours</span>
   <div class="card list" style="padding:2px 16px"><button class="it" style="width:100%;text-align:left" onclick="dnGo('dvisit')"><div class="ic">${ic('doc', 18)}</div><div class="grow"><b style="font:700 15px var(--display)">Visit prep</b><div class="xs muted">Private · ${d.notes.length} saved</div></div>${I('chev', 16, 'var(--tx3)')}</button><button class="it" style="width:100%;text-align:left" onclick="dnMessages()"><div class="ic">${I('msg', 18)}</div><div class="grow"><b style="font:700 15px var(--display)">Messages</b><div class="xs muted">Plait and Elena</div></div>${I('chev', 16, 'var(--tx3)')}</button></div>
   <div style="height:28px"></div></div>`;
}
function libCollection() {
  const c = LIB[S.dd.libc] || LIB.meno;
  return `${tbar(c.title, "dnRet('dlibc','dlib')")}<div class="pad"><p class="sm muted" style="margin:4px 0 16px">${c.sub}</p>
   ${c.items().map(r => `<div class="card dn-libitem"><div class="between"><span class="lbl">${r.kind}</span>${r.saved ? `<span class="pill">${I('check', 11)} Saved</span>` : ''}</div><b class="dn-t" style="margin-top:6px">${r.title}</b><span class="xs muted">${r.source}${r.saved ? ` · ${r.saved}` : ''}</span>
     <div style="margin-top:10px">${r.internal ? `<button class="btn sm ghost" onclick="${r.internal}">Open</button>` : `<a class="btn sm ghost" href="${r.url}" target="_blank" rel="noopener">${ic(r.kind === 'Podcast' ? 'headphones' : 'external', 14)} ${r.kind === 'Podcast' ? 'Listen' : 'Read'}</a>`}</div></div>`).join('')}
   <div style="height:28px"></div></div>`;
}


/* ---------- From the Plait team: one shelf, five formats ----------
 * Collection, Video, Audio, Article and Reflection share one card: a format cue on top,
 * the title, one action, and the format and length where the topic badge used to sit.
 * Save sits in the same corner on every card and puts that exact item in Your Library,
 * where it opens the same way it does here. Topic colors stay the Plait strand colors.
 */
const FMT = { collection: 'Collection', video: 'Video', audio: 'Audio', article: 'Article', reflection: 'Reflection' };
const ACT = { collection: ['stack', 'Open'], video: ['play', 'Watch'], audio: ['external', 'Listen'], article: ['book', 'Read'], reflection: ['pen', 'Reflect'] };
const VIDEO = { id: 'vid-setup', secs: 90, captions: [
  [0, 'Before you lift anything, we set the seat. The handles line up with the middle of your chest.'],
  [22, 'Hold the handles lightly. Breathe out as you press, and in as you come back.'],
  [50, 'Your first set is about how it feels, not the weight. Pick a load you could do a few more times.'],
  [74, 'That’s the setup. I’ll be next to you for every adjustment.'],
] };
const REFLECT_PROMPT = 'Describe one moment from this week’s training in one sentence. Then name one thing you did well.';
function teamItems() {
  const art = teamArticles.map((a, i) => ({ id: `art-${i}`, fmt: 'article', key: a.key, topic: a.topic, title: a.title, preview: a.preview, len: a.time, ai: i + 1 }));
  return [
    { id: 'col-meno', fmt: 'collection', key: 'move', topic: 'For you', title: 'Midlife & menopause', preview: 'Starting strength, waking up at night, and fitting it into your week.', len: '3 picks' },
    { id: VIDEO.id, fmt: 'video', key: 'move', topic: 'Strength', title: 'Your first strength session', preview: 'Elena walks through seat height, grip and the first set.', len: '1:30' },
    { id: 'stanford', fmt: 'audio', key: 'mind', topic: 'External pick', title: STANFORD.title, preview: STANFORD.source, len: 'Full episode', url: STANFORD.url },
    art[0],
    { id: 'ref-week', fmt: 'reflection', key: 'mind', topic: 'Mindset', title: 'One sentence about this week', preview: 'What happened, and one thing you did well.', len: '2 min' },
    art[1], art[2],
  ];
}
const teamItem = id => teamItems().find(x => x.id === id);
function teamCue(x) {
  if (x.fmt === 'collection') return '<i></i><i></i><i></i>';
  if (x.fmt === 'video') return `<span class="tr-play">${ic('play', 16)}</span><span class="tr-time">${x.len}</span>`;
  if (x.fmt === 'audio') return Array.from({ length: 26 }, (_, i) => `<i style="height:${5 + ((i * 11) % 17)}px"></i>`).join('');
  if (x.fmt === 'reflection') return '<span class="tr-quote">“</span><i></i>';
  return '<i></i><i></i><i></i>';
}
const saveLabel = (x, on) => on ? `Saved to Your Library: ${x.title}` : `Save ${x.title}`;
function teamCard(x) {
  const on = S.dd.saved.includes(x.id), [icn, verb] = ACT[x.fmt];
  const open = x.url
    ? `<a href="${x.url}" target="_blank" rel="noopener" aria-label="${esc(x.title)}, ${STANFORD.source}. Opens in a new tab">${esc(x.title)}</a>`
    : `<button aria-haspopup="${x.fmt === 'collection' ? 'false' : 'dialog'}" onclick="dnTeamOpen('${x.id}',this)">${esc(x.title)}</button>`;
  return `<article class="team-read tr tr-${x.fmt}" id="tr-${x.id}" style="--topic:var(--${x.key})">
    <div class="tr-cue" aria-hidden="true">${teamCue(x)}</div>
    <button class="tr-save" aria-pressed="${on}" aria-label="${esc(saveLabel(x, on))}" onclick="dnTeamSave('${x.id}')">${ic('bookmark', 17)}</button>
    <span class="tr-eyebrow">${esc(x.topic)}</span>
    <h3>${open}</h3><p>${esc(x.preview)}</p>
    <footer><span class="tr-act">${ic(icn, 14)}${verb}</span><span class="read-topic">${FMT[x.fmt]} · ${x.len}</span></footer>
  </article>`;
}
function teamShelf() {
  setTimeout(() => { const el = document.querySelector('.dn-team'); if (el && S.dd) el.scrollLeft = S.dd.shelfX || 0; }, 0);
  return `<div class="hscroll team-reads dn-team" onscroll="S.dd.shelfX=this.scrollLeft">${teamItems().map(teamCard).join('')}</div>`;
}
// Opens the exact item, from Home or from Your Library.
export function dnTeamOpen(id, trigger) {
  const x = teamItem(id); if (!x) return;
  if (x.fmt === 'collection') { dnGo('dmeno'); return; }
  if (x.fmt === 'audio') { window.open(x.url, '_blank', 'noopener'); return; }
  if (x.fmt === 'article') { openArticle(D_ARTICLES[x.ai], trigger); return; }
  if (x.fmt === 'video') { dnVideo(); return; }
  if (x.fmt === 'reflection') dnReflect();
}
export function dnTeamSave(id) {
  const d = S.dd, x = teamItem(id); if (!x) return;
  const on = !d.saved.includes(id);
  d.saved = on ? [...d.saved, id] : d.saved.filter(v => v !== id);
  if (!on && id === 'stanford') d.monday = false;
  save();
  // Update the one button in place, so the shelf keeps its scroll and nothing re-renders.
  document.querySelectorAll(`#tr-${id} .tr-save`).forEach(b => { b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', saveLabel(x, on)); });
  toast(on ? `Saved to Your Library <button class="dn-toastlink" onclick="dnLibItem('${id}')">View</button>` : 'Removed from Your Library');
}
// From the toast or anywhere else: Your Library, scrolled to that item.
export function dnLibItem(id) {
  document.getElementById('toast')?.classList.remove('on');
  dnGo('dlib');
  setTimeout(() => { const el = document.getElementById(`lib-${id}`); if (!el) return; el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'auto' }); el.classList.add('dn-flash'); el.focus({ preventScroll: true }); setTimeout(() => el.classList.remove('dn-flash'), 1200); }, 60);
}

// Video: Elena's setup walkthrough. Play and pause move the same clock the captions follow.
let vid = { t: 0, on: false, timer: null };
function vidFmt(t) { const s = Math.floor(t); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
function vidCaption(t) { return [...VIDEO.captions].reverse().find(([at]) => t >= at)[1]; }
function vidPaint() {
  const root = document.querySelector('#sheet .dn-video'); if (!root) { clearInterval(vid.timer); vid.on = false; return; }
  root.querySelector('.dv-bar i').style.transform = `scaleX(${vid.t / VIDEO.secs})`;
  root.querySelector('.dv-elapsed').textContent = `${vidFmt(vid.t)} / ${vidFmt(VIDEO.secs)}`;
  root.querySelector('.dv-cap').textContent = vid.t > 0 ? vidCaption(vid.t) : '';
  const b = root.querySelector('.dv-toggle');
  b.innerHTML = `${ic(vid.on ? 'pause' : 'play', 22)}`; b.setAttribute('aria-label', vid.on ? 'Pause' : vid.t >= VIDEO.secs ? 'Replay' : 'Play');
  root.classList.toggle('playing', vid.on);
}
export function dnVideo() {
  clearInterval(vid.timer); vid = { t: 0, on: false, timer: null };
  const x = teamItem(VIDEO.id), on = S.dd.saved.includes(VIDEO.id);
  openSheet(`<div class="dn-video" style="--topic:var(--move)">
    <div class="dv-screen"><span class="dv-mark">${plaitMark(40)}</span><p class="dv-cap" aria-live="polite"></p>
     <button class="dv-toggle" aria-label="Play" onclick="dnVideoToggle()">${ic('play', 22)}</button></div>
    <div class="dv-bar" aria-hidden="true"><i></i></div><div class="between xs muted" style="margin-top:6px"><span class="dv-elapsed">0:00 / ${vidFmt(VIDEO.secs)}</span><span>Captions on</span></div>
    <span class="lbl" style="margin-top:14px;display:block">Video · 1:30 · From the Plait team</span><p class="h2" style="margin:4px 0 4px">${x.title}</p><p class="sm muted" style="margin:0 0 14px">${x.preview}</p>
    <button class="btn ghost tr-sheetsave" aria-pressed="${on}" id="tr-${VIDEO.id}-sheet" onclick="dnTeamSave('${VIDEO.id}');this.setAttribute('aria-pressed',String(S.dd.saved.includes('${VIDEO.id}')));this.lastChild.textContent=S.dd.saved.includes('${VIDEO.id}')?' Saved to Your Library':' Save to Your Library'">${ic('bookmark', 16)}<span> ${on ? 'Saved to Your Library' : 'Save to Your Library'}</span></button>
    <button class="btn" style="margin-top:8px" onclick="closeSheet()">Done</button></div>`);
  document.querySelector('#sheet .dv-toggle')?.focus({ preventScroll: true });
}
export function dnVideoToggle() {
  if (vid.t >= VIDEO.secs) vid.t = 0;
  vid.on = !vid.on; clearInterval(vid.timer);
  if (vid.on) vid.timer = setInterval(() => { vid.t = Math.min(VIDEO.secs, vid.t + 0.25); if (vid.t >= VIDEO.secs) { vid.on = false; clearInterval(vid.timer); } vidPaint(); }, 250);
  vidPaint();
}

// Reflection: Diane's own sentence, private, kept in Your Library.
export function dnReflect() {
  const r = S.dd.reflection;
  openSheet(`<div class="dn-reflect"><span class="lbl">Reflection · 2 min · From the Plait team</span><p class="h2" style="margin:6px 0 6px">One sentence about this week</p><p class="sm muted" style="margin:0 0 12px">${REFLECT_PROMPT}</p>
    <textarea id="dn-reflect" rows="4" maxlength="400" placeholder="Write a sentence or two" aria-label="Your reflection">${esc(r?.text || '')}</textarea>
    <p class="xs muted" style="margin:6px 2px 12px">Private. Only you can see this.</p>
    <button class="btn" onclick="dnReflectSave()">${r ? 'Update in Your Library' : 'Save to Your Library'}</button>
    <button class="btn ghost" style="margin-top:8px" onclick="closeSheet()">Not now</button></div>`);
  setTimeout(() => document.getElementById('dn-reflect')?.focus({ preventScroll: true }), 0);
}
export function dnReflectSave() {
  const d = S.dd, text = document.getElementById('dn-reflect')?.value.trim();
  if (!text) { document.getElementById('dn-reflect')?.focus(); return; }
  d.reflection = { text, at: clock().toISOString() };
  if (!d.saved.includes('ref-week')) d.saved = [...d.saved, 'ref-week'];
  save(); closeSheet();
  document.querySelectorAll('#tr-ref-week .tr-save').forEach(b => { b.setAttribute('aria-pressed', 'true'); b.setAttribute('aria-label', saveLabel(teamItem('ref-week'), true)); });
  toast(`Saved to Your Library <button class="dn-toastlink" onclick="dnLibItem('ref-week')">View</button>`);
}
function teamLibCover(x) {
  const sub = x.fmt === 'audio' ? `External pick · ${STANFORD.source.split(' · ')[0]}` : x.fmt === 'reflection' && S.dd.reflection ? `“${S.dd.reflection.text}”` : 'From the Plait team';
  const open = x.url ? `window.open('${x.url}','_blank','noopener')` : `dnTeamOpen('${x.id}',this)`;
  return `<button class="dn-cover tr-cover tr-${x.fmt}" id="lib-${x.id}" style="--topic:var(--${x.key})" onclick="${open}"><span class="dn-cover-kind">${ic(ACT[x.fmt][0], 12)} ${FMT[x.fmt]} · ${x.len}</span><b>${esc(x.title)}</b><span class="dn-cover-src">${esc(sub)}</span></button>`;
}

/* ---------- Home → Midlife & menopause ----------
 * Three ways in: starting strength, waking up at night, fitting movement into the week.
 */
const HERO_IMG = '/diane/strength-coach.jpg'; // an approved photo goes here; the card works without it
export function dnNight() {
  const d = S.dd, has = d.notes.some(n => n.id === 'q-sleep');
  openSheet(`<p class="h2" style="margin-bottom:4px">Waking up at night</p><p class="sm muted" style="margin:0 0 14px">Listen on a drive, read when you have a minute, and keep a question for your next visit.</p>
   <div class="card dn-list"><div class="dn-set"><span><b style="display:block;color:var(--tx);font-weight:600">${STANFORD.title}</b>${STANFORD.source}</span><a class="btn sm ghost" href="${STANFORD.url}" target="_blank" rel="noopener">${ic('headphones', 14)} Listen</a></div>
   <div class="dn-set"><span><b style="display:block;color:var(--tx);font-weight:600">Your body, your questions</b>From the Plait team · 2 min</span><button class="btn sm ghost" onclick="closeSheet();dnRead(0,document.activeElement)">Read</button></div></div>
   <button class="btn" style="margin-top:14px" ${has ? 'disabled' : ''} onclick="dnAddSleepQ();dnNight()">${has ? `${I('check', 16)} In your visit notes` : 'Add a question for my visit'}</button>
   <p class="xs muted" style="margin:10px 2px 0">Visit notes are private until you choose to share them.</p>`);
}
export function dnAddSleepQ() {
  const d = S.dd;
  if (!d.notes.some(n => n.id === 'q-sleep')) d.notes.unshift({ id: 'q-sleep', for: 'Your clinician', text: SLEEP_NOTE.text, meta: `Added ${short(clock())} from Midlife & menopause`, fresh: true });
  save(); toast('Added to your visit notes');
}
export function dnFitWeek() {
  openSheet(`<p class="h2" style="margin-bottom:4px">Making movement fit your week</p><p class="sm muted" style="margin:0 0 14px">See your week around Pilates and your Saturday walk, or tell Plait what changed.</p>
   <button class="btn" onclick="closeSheet();S.pview='day';dnGo('plan')">${I('plan', 16)} Open Plan</button>
   <button class="btn ghost" style="margin-top:8px" onclick="closeSheet();dnOpenChat('dmeno')">Talk to Plait</button>`);
}
function menoHub() {
  return `${tbar('Midlife & menopause', "dnRet('dmeno','home')")}<div class="pad">
   <div class="dn-hero"><img src="${HERO_IMG}" alt="A woman in her fifties learning a strength machine with her coach" onerror="this.parentElement.classList.add('noimg');this.remove()"></div>
   <p class="sm muted" style="margin:12px 0 16px">Picked for where you are: starting strength, sleeping better, and fitting it into your week.</p>
   <div class="dn-entries">
    <button class="card dn-entry" onclick="dnGo('dexpect')"><span class="lbl">Starting strength after a bone-density scan</span><b class="dn-t">What to expect with Elena</b><span class="xs muted">Where you’ll meet, setup, time and cost</span></button>
    <button class="card dn-entry" onclick="dnNight()"><span class="lbl">Waking up at night</span><b class="dn-t">Listen or read</b><span class="xs muted">And add a question for your visit</span></button>
    <button class="card dn-entry" onclick="dnFitWeek()"><span class="lbl">Making movement fit your week</span><b class="dn-t">Open Plan or talk to Plait</b><span class="xs muted">Around Pilates and your Saturday walk</span></button>
   </div>
   <span class="lbl dn-gaplbl">From the Plait team</span>
   <div class="hscroll team-reads" style="margin:0 -20px"><article class="team-read" style="--topic:var(--move)"><h3><button aria-haspopup="dialog" onclick="dnRead(0,this)">Your body, your questions</button></h3><p>What to notice, what to ask, and how to bring it to your next visit.</p><footer><span>2 min read</span><span class="read-topic">Midlife & menopause</span></footer></article></div>
   <p class="xs dim" style="margin:0 0 28px">General information, not medical advice.</p></div>`;
}
function expect() {
  const d = S.dd, ns = strengthFor(weekOf(clock())).concat(strengthFor(weekOf(clock()) + 1)).find(x => x.at > clock());
  return `${tbar('What to expect', "dnRet('dexpect','home')")}<div class="pad">
   <div class="card dn-coach"><div class="av">EL</div><div class="grow"><b class="dn-t">Elena</b><div class="xs muted">Strength coach · beginner-friendly</div></div></div>
   <p class="sm" style="margin:14px 2px 0"><b>The first few minutes:</b> Elena shows you how to set up each piece of equipment before you lift anything.</p>
   ${d.intake?.recap?.some(r => r.id === 'setup') ? `<p class="xs muted" style="margin:6px 2px 0">You told Plait on Sep 28: “${esc(d.intake.words.easier)}” <button class="link" onclick="dnIntakeSource('a-easier')">Your intake</button></p>` : ''}
   ${d.intake?.recap?.some(r => r.id === 'strength') ? `<p class="xs muted" style="margin:4px 2px 0">Your goal: ${esc(d.intake.recap.find(r => r.id === 'strength').text)}</p>` : ''}
   <div class="card dn-review"><span class="lbl">From a first-time lifter</span><p class="sm" style="margin:6px 0 4px">“I was nervous about the machines. She set everything up with me first, and by the end I knew how to adjust them myself.”</p><span class="xs muted">Reviews are opt-in, only from attended sessions, and separate from your private check-ins.</span></div>
   <div class="card dn-list" style="margin-top:12px">
    <div class="dn-set"><span>Where</span><b>${esc(SEED.services[0].location)}</b></div>
    <div class="dn-set"><span>How long</span><b>30 minutes</b></div>
    <div class="dn-set"><span>Cost</span><b>Included in your plan · $0 added</b></div>
    ${d.elenaReq ? `<div class="dn-set"><span>Your note</span><b>${d.elenaReq.status === 'ack' ? 'Elena has your note' : 'Request sent'}</b></div>` : ''}
   </div>
   ${more('Which exercises you do and how quickly they progress is decided with Elena after your assessment, in line with your clinician’s guidance. Plan bundle: $120 a month, up to 8 coached sessions.')}
   ${ns ? `<button class="btn" style="margin-top:16px" onclick="dnBooking('${ns.id}')">See my next session · ${short(ns.at)}</button>` : ''}
   <button class="btn ghost" style="margin:8px 0 28px" onclick="dnOpenChat('dexpect')">Talk to Plait</button></div>`;
}

function dianeProfileRows() {
  const row = (icn, t, sub, go2) => `<button class="it" style="width:100%;text-align:left" onclick="${go2}"><div class="ic" style="color:var(--cy)">${icn}</div><div class="grow"><b style="font:700 15px var(--display)">${t}</b><div class="xs muted">${sub}</div></div>${I('chev', 16, 'var(--tx3)')}</button>`;
  return row(I('msg', 19), 'My Plait assistant', S.dd.checkin ? `Check-in ${S.dd.paused ? 'paused' : `Sundays at ${S.dd.remindAt.replace(':00', '')}`} · saved preferences` : 'Reminders and saved preferences', "dnGo('dassist')")
    + row(ic('book', 19), 'Your Library', 'Starting strength · Midlife & menopause', "dnGo('dlib')")
    + row(ic('doc', 19), 'Visit prep', `Private · ${S.dd.notes.length} saved`, "dnGo('dvisit')");
}

function markAttSeen() { const d = S.dd, scr = S.screen; if (d.att && !(d.attSeen || []).includes(scr)) setTimeout(() => { if (!(d.attSeen || []).includes(scr)) d.attSeen = [...(d.attSeen || []), scr]; save(); }, 700); }
function markEffortSeen() { const d = S.dd; if (d.effortFresh && ['train', 'book'].includes(S.screen)) setTimeout(() => { d.effortFresh = false; save(); }, 700); }
function markMoveSeen() { const d = S.dd, scr = S.screen; if (heroMoved() && !(d.moveSeen || []).includes(scr)) setTimeout(() => { if (!(d.moveSeen || []).includes(scr)) d.moveSeen = [...(d.moveSeen || []), scr]; save(); }, 600); }

/* ---------- Log screen: Your progress (Diane) ----------
 * Diane's coached sessions across weeks, from the same records as Progress. The competitive
 * leaderboard stays available as the secondary view.
 */
const FEELINGS = ['Felt good', 'About right', 'Hard', 'Felt lost'];
export function dnFeel(id, f) { const d = S.dd; d.feel = { ...(d.feel || {}), [id]: d.feel?.[id] === f ? undefined : f }; refresh(); }
export function dnRateEffort(id) {
  const cur = (S.dd.effort || {})[id];
  openSheet(`<div class="di-edit"><span class="lbl">How did it feel? · self-reported</span><p class="sm muted" style="margin:6px 0 10px">0 is easy, 10 is all you had.</p>
    <div class="di-scale" role="group" aria-label="Effort, 0 to 10">${Array.from({ length: 11 }, (_, i) => `<button class="${cur === i ? 'on' : ''}" aria-pressed="${cur === i}" onclick="S.dd.effort={...(S.dd.effort||{}),['${id}']:${i}};S.dd.effortFresh=true;save();closeSheet();rerender();toast('Effort saved · ${i}/10')">${i}</button>`).join('')}</div>
    <button class="btn ghost" style="margin-top:12px" onclick="closeSheet()">Cancel</button></div>`);
}
export function dnLogSession() {
  openSheet(`<div class="di-edit"><span class="lbl">Log a session · self-reported</span>
    <label class="field" style="margin-top:10px"><span>Activity</span><select id="ls-what"><option>Reformer Pilates</option><option>Walk with friends</option><option>Strength on my own</option><option>Other</option></select></label>
    <label class="field"><span>Date</span><input type="date" id="ls-date" value="${clock().toISOString().slice(0, 10)}" max="${clock().toISOString().slice(0, 10)}"></label>
    <label class="field"><span>Minutes</span><input id="ls-min" inputmode="numeric" value="45"></label><p id="ls-err" class="dn-err" role="alert"></p>
    <button class="btn" onclick="dnLogSave()">Save</button><button class="btn ghost" style="margin-top:8px" onclick="closeSheet()">Cancel</button></div>`);
}
export function dnLogSave() {
  const v = id => document.getElementById(id)?.value.trim(), min = +v('ls-min');
  if (!min || min < 1 || min > 300) { document.getElementById('ls-err').textContent = 'Enter minutes between 1 and 300.'; return; }
  S.dd.selfLog = [...(S.dd.selfLog || []), { what: v('ls-what'), date: v('ls-date'), min }]; save(); closeSheet(); rerender(); toast('Session logged · self-reported');
}
export function dianeLogTop() {
  if (!S.dd) return '';
  const view = S.lbView === 'board' ? 'board' : 'progress';
  // Her coached session comes first; club results sit behind the trophy in the header.
  const seg = '';
  if (view === 'board') return `<div class="sec"><button class="link lb-back" onclick="S.lbView=null;rerender()">${I('back', 14)} Your sessions</button></div>`;
  const now = clock(), ws = SEED.weeks.filter(w => w.week <= weekOf(now)), c = strengthCounts();
  const mark = x => { const st = status(x); return st === 'Attended' ? 'att' : st === 'Booked' || st === 'Move waiting' ? 'up' : st === 'Cancelled' ? 'can' : 'miss'; };
  const hero = heroMoved() ? strengthFor(4).find(x => x.hero) : null;
  const heroLabel = hero ? (d => d ? `${d.source === 'coach_code' ? 'Check-in code confirmed' : SOURCE[d.source]}` : status(hero))(S.dd.att) : '';
  const past = ws.flatMap(w => strengthFor(w.week)).filter(x => x.at <= now), last = past[past.length - 1];
  const feel = last && (S.dd.feel || {})[last.id];
  const latest = last ? `<div class="card strand-surface dn-latest" style="--accent:var(--move)"><span class="lbl cy">Your latest session · ${short(last.at)}</span>
    <p class="h1" style="margin:10px 0 2px">Strength with Elena</p><span class="xs dim">Coached session · ${time(last.at)}</span>
    <div style="margin-top:12px">${metricStrip(sessionCells(last), `dnBooking('${last.id}')`)}</div>
    <p class="sm" style="margin:12px 0 8px;font-weight:600">How did it feel?</p>
    <div class="chips" role="group" aria-label="How did it feel?">${FEELINGS.map(f => `<button data-choice="feel" class="chip ${feel === f ? 'on' : ''}" onclick="dnFeel('${last.id}','${f}')">${f}</button>`).join('')}</div>
    <p class="xs muted" style="margin:8px 0 0">${feel ? 'Saved to your sessions. Elena sees it in your coach summary.' : 'One tap. Elena sees it in your coach summary.'}</p></div>` : '';
  const unrated = [...past].reverse().find(x => status(x) === 'Attended' && !(S.dd.effort || {})[x.id]);
  const acts = `<div class="dn-logacts">${unrated ? `<button class="btn sm" onclick="dnRateEffort('${unrated.id}')">Rate how ${DOW[unrated.at.getDay()]} felt</button>` : ''}<button class="btn sm ${unrated ? 'ghost' : ''}" onclick="dnLogSession()">Log a session</button></div>${(S.dd.selfLog || []).length ? `<p class="xs muted" style="margin:6px 2px 0">${S.dd.selfLog.length} session${S.dd.selfLog.length > 1 ? 's' : ''} logged by you · self-reported</p>` : ''}`;
  return `<div class="sec">${seg}
   ${acts}
   ${latest}
   <div class="wys"><div class="wys-head"><span class="xs"><b>Your progress · strength with Elena</b> · ${c.attended} of ${c.due} due sessions attended</span><span class="xs dim">Sep 28 – ${MON[now.getMonth()]} ${now.getDate()}</span></div>
    <div class="dn-pgchart" style="margin-top:10px">${ws.map(w => { const ss = strengthFor(w.week); return `<button class="dn-pgcol" onclick="S.dd.pgw=${w.week};dnGo('progress')" aria-label="Week ${w.week}: ${ss.filter(x => status(x) === 'Attended').length} of ${ss.length} attended"><span class="dn-pgpips">${ss.map(x => `<i class="${mark(x)}"></i>`).join('')}</span><b>W${w.week}</b><span>${ss.filter(x => status(x) === 'Attended').length}/${ss.length}</span></button>`; }).join('')}</div>
    ${hero ? `<button class="dn-pgrow" onclick="dnBooking('${hero.id}')"><span class="grow"><b>Fri ${time(hero.at)} · Strength with Elena</b><span>Moved from Thu · ${heroLabel}</span></span><span class="pill dn-st ${status(hero).replace(/\s/g, '-').toLowerCase()}">${status(hero)}</span></button>` : ''}
    </div></div>`;
}

/* ---------- Plan score detail: Your four strands ----------
 * Each strand's score uses one method for Diane and for every comparison member: the share of
 * that strand's planned check-ins or sessions completed in weeks 1–4 (0–100). The comparison
 * group is synthetic and seeded, so the percentiles are reproducible and clearly illustrative.
 * DXA values and private visit notes are never scored or ranked.
 */
const COHORT = { n: 48, label: 'Comparison group · 48 members in week 4 of a coached strength plan', period: 'Sep 28 – Oct 25' };
function seeded(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// Scores come out in the real steps each method allows (sessions out of 7, check-ins out of 4), so ties happen.
const COHORT_SCORES = (() => {
  const r = seeded(20261025), pick = (steps, bias) => { const k = Math.min(steps, Math.max(0, Math.round(steps * (bias + (r() - .5) * .7)))); return Math.round(k / steps * 100); };
  return { move: Array.from({ length: COHORT.n }, () => pick(7, .72)), mend: Array.from({ length: COHORT.n }, () => pick(4, .55)), mind: Array.from({ length: COHORT.n }, () => pick(4, .7)), maint: [] };
})();
function strandScores() {
  const d = S.dd, now = clock(), cw = Math.min(weekOf(now), 4);
  const c = strengthCounts();
  const sleepWeeks = new Set(sleepEntries().filter(e => e.date <= now && !e.quick).map(e => weekOf(e.date))).size;
  const checkins = SEED.weeks.filter(w => weekEnd(w.week) <= now && w.week <= 4).length;
  return {
    move: c.due ? { score: Math.round(c.attended / c.due * 100), inputs: `${c.attended} of ${c.due} due strength sessions attended`, what: 'move' } : null,
    mend: cw ? { score: Math.round(Math.min(sleepWeeks, cw) / cw * 100), inputs: `${Math.min(sleepWeeks, cw)} of ${cw} weekly sleep check-ins logged`, what: 'mend' } : null,
    mind: cw ? { score: Math.round(Math.min(checkins, cw) / cw * 100), inputs: `${Math.min(checkins, cw)} of ${cw} weekly confidence check-ins answered`, what: 'mind' } : null,
    maint: null, // Pilates and walks aren't tracked, so there's nothing to score yet
  };
}
// "Higher than X%": members with a strictly lower score; ties are reported separately.
function percentile(score, list) {
  if (!list.length) return null;
  const below = list.filter(v => v < score).length, tied = list.filter(v => v === score).length;
  return { higher: Math.round(below / list.length * 100), tied: Math.round(tied / list.length * 100) };
}
export function dnWhatWent(k) {
  const sc = strandScores()[k], now = clock(), pc = percentile(sc.score, COHORT_SCORES[k]);
  const rows = k === 'move' ? Array.from({ length: weekOf(now) }, (_, i) => strengthFor(i + 1)).flat().filter(x => x.at <= now).map(x => [`${short(x.at)} · ${time(x.at)}`, status(x), x.hero && S.dd.att ? SOURCE[S.dd.att.source] : status(x) === 'Attended' ? 'Club check-in' : '—'])
    : k === 'mend' ? sleepEntries().filter(e => e.date <= now && !e.quick).map(e => [short(e.date), 'Sleep check-in logged', 'Self-reported'])
    : SEED.weeks.filter(w => weekEnd(w.week) <= now).map(w => [short(weekEnd(w.week)), `Answered ${w.confidence_0_to_10}/10`, 'Self-reported']);
  openSheet(`<span class="lbl">${PIL[k].name} · What went into this?</span><p class="h2" style="margin:6px 0 4px">Score ${sc.score}/100</p><p class="sm muted" style="margin:0 0 12px">${sc.inputs}. Higher than ${pc.higher}% of the comparison group${pc.tied ? `, tied with ${pc.tied}%` : ''}.</p>
   <div class="card dn-list">${rows.map(([a, b, src]) => `<div class="dn-set"><span><b style="display:block;color:var(--tx);font-weight:600">${a}</b>${src}</span><b>${b}</b></div>`).join('') || '<p class="sm muted" style="margin:12px 0">Nothing yet.</p>'}</div>
   <p class="xs muted" style="margin:10px 2px 0">Not included: your DXA results and private visit notes.</p>`);
}
function strandsScreen() {
  const sc = strandScores(), { ps, rows, tracked, week } = weeklyProgress();
  const cards = rows.map(([k]) => {
    const value = sc[k], tag = value ? 'button' : 'div';
    const action = value ? `onclick="dnWhatWent('${k}')"` : '';
    return `<${tag} class="dn-score-tile" style="--c:${PIL[k].c}" ${action}>
      <span>${I(k, 17)}${PIL[k].name}${value ? I('chev', 14) : ''}</span>
      ${value ? `<strong>${value.score}<small> / 100</small></strong>
        <i aria-hidden="true"><b style="width:${value.score}%"></b></i>`
        : '<small>Not tracked yet</small>'}
    </${tag}>`;
  }).join('');
  return `${tbar('Plan score', "dnRet('dscore','home')", askBtn('dscore'))}<div class="pad">
    <div class="card dn-week-detail">
      <div class="between"><span class="lbl">This week · Week ${week}</span><strong>${tracked ? ps + '%' : '—'}</strong></div>
      ${rows.filter(([, v]) => v).map(([k,v]) => `<div class="between sm"><b>${PIL[k].name}</b><span>${v.label}</span></div>`).join('')}
      <p class="xs muted">${tracked ? 'Your score averages the strands tracked this week. Upcoming check-ins don’t count yet.' : 'Your score will appear when you start tracking this week.'}</p>
    </div>
    <h2 class="dn-h">Your four strands</h2>
    <p class="sm muted">Plan progress to date. Tap a score to see what counted and how you compare.</p>
    <div class="dn-score-grid">${cards}</div>
    ${more(`${COHORT.label} · ${COHORT.period}. This sample group uses weeks 1–4. Your strand scores reflect completed sessions or check-ins. Private notes and DXA results are excluded.`, 'About this comparison')}
  </div>`;
}

/* ---------- Diane-only versions of screens that used to carry Maya's data ---------- */
/* ---------- Profile: Hi, Diane, the Plait Memo, then her destinations ---------- */
// Woven cover: four strand-coloured bands crossing over and under. Pure geometry.
function memoCover() {
  const band = (c, d) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="26" stroke-linecap="round"/>`;
  return `<svg class="memo-art" viewBox="0 0 320 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="320" height="150" fill="var(--s1)"/>
    ${band('var(--move)', 'M-20 120 C 60 20, 140 20, 200 80 S 300 150, 340 40')}
    ${band('var(--mend)', 'M-20 30 C 60 130, 150 130, 210 60 S 300 -10, 340 110')}
    ${band('var(--mind)', 'M40 -20 C 90 60, 60 120, 120 170')}
    ${band('var(--maint)', 'M250 -20 C 210 50, 260 110, 220 170')}
    ${band('var(--move)', 'M120 46 C 150 32, 175 40, 200 80')}
  </svg>`;
}
function memoFacts() {
  const d = S.dd, c = strengthCounts(), w8 = d.phase === 'w8';
  const attendedFriday = heroMoved() && d.att && !d.att.missed;
  const line = w8 ? `${c.attended} of ${c.due} sessions with Elena you were due for.`
    : attendedFriday ? 'You moved Friday’s session and made it.'
    : heroMoved() ? 'You moved Thursday’s session to Friday.'
    : d.hero === 'pending' ? 'A move to Friday is waiting for you.'
    : `${c.attended} of ${c.due} sessions with Elena so far.`;
  return { w8, c, attendedFriday, line };
}
function memoCard() {
  const f = memoFacts();
  return `<div class="memo-card"><div class="memo-cover">${memoCover()}</div>
   <div class="memo-body"><span class="lbl">Plait Memo · ${f.w8 ? 'Weeks 1–8' : `Week ${Math.min(weekOf(clock()), SEED.weeks.length)}`}</span>
   <p class="h2" style="margin:6px 0 4px">${f.w8 ? 'Your first eight weeks' : 'Your week in Plait'}</p><p class="sm muted" style="margin:0 0 12px">${f.line}</p>
   <button class="btn sm" onclick="dnMemoOpen()">Open memo</button></div></div>`;
}
function dProfile() {
  const d = S.dd;
  const row = (icn, t, sub, to) => `<button class="it" style="width:100%;text-align:left" onclick="${to}"><div class="ic" style="color:var(--cy)">${icn}</div><div class="grow"><b style="font:700 15px var(--display)">${t}</b><div class="xs muted">${sub}</div></div>${I('chev', 16, 'var(--tx3)')}</button>`;
  const group = (label, rows) => `<span class="lbl dn-gaplbl">${label}</span><div class="card list" style="padding:2px 16px">${rows}</div>`;
  return `${tbar('Profile', '', `<button class="iconbtn" onclick="openQR()" aria-label="Check in">${I('qr', 18)}</button>`)}
   <div class="pad"><p class="h1" style="font-size:26px;margin:2px 0 14px">Hi, Diane</p>${memoCard()}
   ${d.intake ? group('About you', row(I('user', 19), 'Profile basics', [d.intake.profile?.age, d.intake.profile?.gender, d.intake.profile?.area ? `Sessions near ${d.intake.profile.area.split(',')[0]}` : ''].filter(Boolean).join(' · ') || 'Name, age, booking area', 'dnBasics()')) : ''}
   ${group('My care', row(I('heart', 19), 'My care', `Dr. Patel${d.appt?.status === 'booked' ? ' · visit confirmed' : ''}${(d.providers || []).length ? ` · ${(d.providers || []).length} added` : ''}`, "dnCare()"))}
   ${group('Things you saved', row(ic('book', 19), 'Your Library', 'Starting strength · Midlife & menopause', "dnGo('dlib')") + row(ic('doc', 19), 'Visit prep', `Private · ${d.notes.length} saved · visit summary`, "dnGo('dvisit')"))}
   ${group('Your numbers', row(I('chart', 19), 'Progress', 'Strength consistency · confidence · visit summary', "dnGo('progress')") + row(I('target', 19), 'Goals & health', 'Goals · four strands · baseline DXA', "dnGo('dgh')"))}
   ${group('Your assistant', row(I('msg', 19), 'My Plait assistant', d.checkin ? `Check-in ${d.paused ? 'paused' : `Sundays at ${d.remindAt.replace(':00', '')}`} · saved preferences` : 'Reminders and saved preferences', "dnGo('dassist')") + row(I('plan', 19), 'Plan updates', 'What changed, and why', "dnGo('changes')") + row(I('link', 19), 'Connected apps', `${sampleApps.filter(([id]) => appAccess(id)).length} sample connections`, "dnGo('integr')") + row(I('msg', 19), 'Connectors', 'Assistants, calendars, docs', "dnGo('connectors')"))}
   ${group('Settings', row(I('info', 19), 'Show tips again', d.guide?.tour === 'skipped' ? 'The Home tour and first-time tips are off' : 'Replay the Home tour and first-time tips', 'guideReplay()'))}
   ${group('Membership', row(I('star', 19), 'Membership', 'Strength bundle · $120 / month', "dnGo('membership')") + row(I('card', 19), 'Wallet & payments', 'Charges this month', "dnGo('wallet')"))}
   <button class="link" style="display:block;margin:20px auto 30px;color:var(--tx3)" onclick="startDiane({entry:true})">Restart Diane’s demo</button></div>`;
}
// Goals & health: her goals, then the two places her numbers live.
function dGoalsHealth() {
  return `${tbar('Goals & health', "dnRet('dgh','profile')")}<div class="pad">
   <span class="lbl" style="display:block;margin:4px 0 10px">Your goals</span>
   ${D_GOALS.map(g => `<div class="card strand-surface" style="--accent:${PIL[g.p].c};margin-bottom:10px"><div class="between"><b style="font:700 15px var(--display)">${esc(g.t)}</b>${ptag(g.p)}</div><div class="xs muted" style="margin-top:4px">${g.sub}</div></div>`).join('')}
   <span class="lbl dn-gaplbl">Your health</span>
   <div class="card list" style="padding:2px 16px">
    <button class="it" style="width:100%;text-align:left" onclick="dnGo('dscore')"><div class="ic">${I('chart', 18)}</div><div class="grow"><b style="font:700 15px var(--display)">Your four strands</b><div class="xs muted">Scores and comparison group</div></div>${I('chev', 16, 'var(--tx3)')}</button>
    <button class="it" style="width:100%;text-align:left" onclick="dnGo('diag')"><div class="ic">${ic('doc', 18)}</div><div class="grow"><b style="font:700 15px var(--display)">Baseline DXA · Sep 18</b><div class="xs muted">Report, clinician guidance, coach plan</div></div>${I('chev', 16, 'var(--tx3)')}</button>
   </div><div style="height:28px"></div></div>`;
}

/* ---------- Plait Memo: an editorial story in four screens ----------
 * Pearl paper, one translucent ribbon that carries through, a new composition per screen.
 * Each screen plays a short timed reveal; a tap finishes it, the next tap moves on. Under
 * reduced motion every screen shows its finished composition at once. Numbers come from the
 * completed eight-week fixture; nothing about sleep, medication or DXA appears here.
 */
// Built from whatever the demo clock has reached: Week 4 records before the jump, the full
// eight-week fixture after it. Rescheduled sessions count only when attendance was recorded.
function memoData() {
  const d = S.dd, w8 = d.phase === 'w8', now = clock();
  const pts = confidencePoints(), c = strengthCounts();
  const madeIt = w8
    ? SEED.adaptations.filter(a => a.result === 'completed').map(a => new Date(SEED.sessions.find(x => x.id === a.session_id).date + 'T12:00:00'))
    : heroMoved() && d.att && !d.att.missed ? [heroTo()] : [];
  return {
    w8, first: pts[0]?.v ?? SEED.weeks[0].confidence_0_to_10, last: pts[pts.length - 1]?.v ?? SEED.weeks[0].confidence_0_to_10,
    agreed: w8 ? SEED.weeks.reduce((n, w) => n + w.planned_strength_sessions, 0) : c.due,
    attended: w8 ? SEED.weeks.reduce((n, w) => n + w.completed_strength_sessions, 0) : c.attended,
    routine: M.existing_routine.filter(r => r.keep).map(r => ({ name: r.activity === 'Walk with friends' ? 'Walks with friends' : r.activity, when: `${r.days.map(x => x.slice(0, 3)).join(' · ')} · ${+r.time.slice(0, 2) % 12 || 12} ${+r.time.slice(0, 2) < 12 ? 'AM' : 'PM'}` })),
    madeIt, now,
    quote: (d.intake?.words?.brought || 'I have no idea where to start.').split(/(?<=[.!?])\s+/).filter(s => !/wak|sleep|night/i.test(s)).join(' ') || 'I have no idea where to start.', cite: d.intake?.words?.brought ? 'You, on Sep 28, when you joined' : 'You, the week you joined',
    ...(d.intake && d.intake.conf != null ? { first: d.intake.conf, firstSrc: 'self-rated at intake' } : {}),
  };
}
const RIBBON = (d, cls = '') => `<svg class="mm-ribbon ${cls}" viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="mmg" x1="0" x2="1"><stop offset="0" stop-color="var(--move)"/><stop offset=".6" stop-color="var(--mind)"/><stop offset="1" stop-color="var(--mend)"/></linearGradient></defs><path d="${d}" fill="none" stroke="url(#mmg)" stroke-width="34" stroke-linecap="round"/></svg>`;
let memoStep = 0, memoSub = 0, memoReturnFocus = null;
const MEMO_STEPS = [2, 2, 1, 2]; // reveals per screen
const MEMO_DUR = [[0, 1250], [1100, 600], [2600], [1450, 600]]; // ms each reveal plays; a tap inside it finishes it
function memoScreens() {
  const MEMO = memoData(), d = S.dd, r = d.elenaReq, nextId = nextSessionId();
  const reqStatus = !r ? 'Not sent yet' : r.status === 'ack' ? 'Elena has your note' : r.status === 'sending' ? 'Sending…' : 'Request sent to Elena';
  const f = x => `${short(x).split(', ')[1]}`;
  return [
    // 1 — pearl paper, a loose ribbon across one corner that parts on tap
    `<div class="mm mm-1">${RIBBON('M-40 70 C 80 10, 160 120, 260 40 S 420 10, 460 60', 'r-corner')}
      <p class="mm-hello">Hi, Diane.</p>
      <div class="mm-reveal r1"><p class="mm-quote">“${MEMO.quote}”</p><p class="mm-cite">${MEMO.cite}</p></div>
      <div class="mm-reveal r1 late"><p class="mm-small"><b class="num">${MEMO.first}/10</b> confidence starting strength · your first weekly check-in</p></div></div>`,
    // 2 — the routine she kept, with a lavender strand woven between
    `<div class="mm mm-2">${RIBBON('M-40 250 C 120 200, 200 300, 300 230 S 420 190, 460 220', 'r-low')}
      <p class="mm-head">You kept the things you love.</p>
      <div class="mm-weave"><span class="mm-pill" style="--c:var(--mind)">${esc(MEMO.routine[0].name)}<i>${MEMO.routine[0].when}</i></span><span class="mm-strand"></span><span class="mm-pill" style="--c:var(--maint)">${esc(MEMO.routine[1].name)}<i>${MEMO.routine[1].when}</i></span></div>
      <p class="mm-src">From your calendar</p>
      <div class="mm-reveal r1"><p class="mm-stat"><b class="num">${MEMO.attended}</b> of ${MEMO.agreed}</p><p class="mm-small">strength sessions with Elena attended${MEMO.w8 ? ' in eight weeks' : ' so far'}</p>
       ${MEMO.w8 ? `<p class="mm-stat mm-min"><b class="num mm-count" data-to="${MEMO.attended * 30}">${reduced() ? MEMO.attended * 30 : 0}</b> minutes</p><p class="mm-small">of verified, coached strength</p>` : ''}
       <p class="mm-src">From club check-ins and Elena’s confirmations</p></div></div>`,
    // 3 — the drumroll, carried by motion so it works with sound off
    `<div class="mm mm-3">${RIBBON('M420 40 C 300 90, 260 10, 160 70 S -20 120, -40 80', 'r-top')}
      <p class="mm-head">Thursday didn’t work. Friday did.</p>
      <div class="mm-appt"><span class="from">Thu · 2 PM</span><span class="to">Fri · 2:30 PM</span></div>
      <div class="mm-marks">${MEMO.madeIt.map((dt, i) => `<span class="mm-mark" style="--i:${i}">${f(dt)}</span>`).join('')}</div>
      <p class="mm-big">${MEMO.madeIt.length >= 2 ? 'Twice you moved a session.<br>Twice you made it.' : MEMO.madeIt.length === 1 ? 'You moved a session.<br>You made it.' : 'You moved a session.<br>Elena can confirm you made it.'}</p>
      ${MEMO.madeIt.length ? `<div class="mm-click"><img src="${PMARK}" alt=""><span>You’re Plaited in.</span></div>` : ''}</div>`,
    // 4 — softer: the ribbon carries her own rating from 2 to 7, then what she asked for
    `<div class="mm mm-4">${RIBBON('M-40 200 C 80 230, 180 120, 280 150 S 400 120, 460 90', 'r-rise')}
      <p class="mm-head">You knew what to ask for.</p>
      <div class="mm-rating"><span class="lo"><b class="num">${MEMO.first}</b>/10</span><span class="mm-line"></span><span class="hi"><b class="num">${MEMO.last}</b>/10</span></div>
      <p class="mm-src">Diane’s own confidence rating, self-reported weekly${MEMO.w8 ? '' : ' · so far'}</p>
      <div class="mm-reveal r1"><p class="mm-quote small">${r ? 'You asked Elena to start with the equipment.' : 'You can ask Elena to start with the equipment.'}</p>
       ${r?.status === 'ack' && r.reply ? `<p class="mm-quote small mm-reply">“${esc(d.elena.msgs.find(m => m.id === r.reply)?.text || '')}”<span>Elena</span></p>` : ''}
       <p class="mm-small">${reqStatus}${r ? (MEMO.w8 ? ' · for your Oct 27 session' : ' · Tue, Oct 27') : ''}</p>
       ${nextId ? `<button class="btn sm ghost mm-cta" onclick="dnMemoClose();dnBooking('${r?.session || nextId}')">View session</button>` : ''}</div></div>`,
  ];
}
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function memoRender() {
  const el = document.getElementById('dn-memo');
  if (!el) return;
  const screens = memoScreens(), n = screens.length, last = memoStep === n - 1 && memoSub >= MEMO_STEPS[memoStep] - 1;
  const sub = reduced() ? MEMO_STEPS[memoStep] - 1 : memoSub;
  el.innerHTML = `<div class="memo-bars" aria-hidden="true">${screens.map((_, i) => `<i class="${i < memoStep ? 'done' : i === memoStep ? 'now' : ''}"></i>`).join('')}</div>
   <button class="memo-close" onclick="dnMemoClose()" aria-label="Close memo">${I('x', 20)}</button>
   <div class="memo-stage s${sub}${reduced() ? ' final' : ''}" role="group" aria-roledescription="slide" aria-label="${memoStep + 1} of ${n}">${screens[memoStep]}</div>
   <button class="memo-tap prev" onclick="dnMemoStep(-1)" aria-label="Previous"></button><button class="memo-tap next" onclick="dnMemoStep(1)" aria-label="${last ? 'Finish' : 'Continue'}"></button>
   <p class="memo-hint">${last ? 'Tap to finish' : 'Tap to continue'}</p>`;
  memoStarted = performance.now();
}
let memoStarted = 0;
// A tap during a reveal finishes it; the next tap moves on. Back steps out a screen at a time.
// Count the minutes up once when that card shows (instant under reduced motion).
function memoCount() {
  setTimeout(() => document.querySelectorAll('#dn-memo .mm-count:not([data-done])').forEach(el => {
    if (!el.offsetParent) return; el.dataset.done = '1'; const to = +el.dataset.to;
    if (reduced()) { el.textContent = to; return; }
    const t0 = performance.now(), dur = 900; const tick = now => { const p = Math.min(1, (now - t0) / dur); el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  }), 260);
}
export function dnMemoStep(dir) {
  memoCount();
  const el = document.getElementById('dn-memo'), stage = el?.querySelector('.memo-stage');
  if (!stage) return;
  if (dir < 0) { if (memoStep > 0) { memoStep--; memoSub = 0; memoRender(); } return; }
  if (!reduced() && !stage.classList.contains('final') && performance.now() - memoStarted < MEMO_DUR[memoStep][memoSub]) { stage.classList.add('final'); memoStarted = 0; return; }
  if (!reduced() && memoSub < MEMO_STEPS[memoStep] - 1) { memoSub++; memoRender(); return; }
  if (memoStep === MEMO_STEPS.length - 1) { dnMemoClose(); return; }
  memoStep++; memoSub = 0; memoRender();
  el.querySelector('.memo-close')?.focus({ preventScroll: true });
}
export function dnMemoOpen() {
  memoStep = 0; memoSub = 0; memoReturnFocus = document.activeElement;
  let el = document.getElementById('dn-memo');
  if (!el) { el = document.createElement('div'); el.id = 'dn-memo'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Plait Memo'); document.getElementById('scr').append(el); }
  memoRender();
  el.querySelector('.memo-close').focus({ preventScroll: true });
}
// Closing leaves Profile exactly where it was: the memo sits on top and never re-renders it.
export function dnMemoClose() { document.getElementById('dn-memo')?.remove(); memoReturnFocus?.focus?.({ preventScroll: true }); }
document.addEventListener('keydown', e => {
  if (!document.getElementById('dn-memo')) return;
  if (e.key === 'Escape') { e.preventDefault(); window.dnMemoClose(); }
  if (e.key === 'ArrowRight' || (e.key === ' ' && !e.target.closest?.('button'))) { e.preventDefault(); window.dnMemoStep(1); }
  if (e.key === 'ArrowLeft') window.dnMemoStep(-1);
});
function dGoals() {
  return `${tbar('Goals', "dnRet('goalsP','profile')")}<div class="pad">${D_GOALS.map(g => `<div class="card strand-surface" style="--accent:${PIL[g.p].c};margin-bottom:10px"><div class="between"><b style="font:700 15px var(--display)">${esc(g.t)}</b>${ptag(g.p)}</div><div class="xs muted" style="margin-top:4px">${g.sub}</div></div>`).join('')}${whyCard(false)}<div style="height:28px"></div></div>`;
}
function dChangesScreen() { return `${tbar('Plan updates', "dnRet('changes','profile')")}<div class="pad"><p class="muted sm" style="margin:4px 0 16px">Every change to your plan, and why.</p>${dChanges()}</div>`; }
function dHistory() {
  const now = clock(), past = SEED.weeks.filter(w => w.week <= weekOf(now)).flatMap(w => strengthFor(w.week)).filter(x => x.at <= now).reverse();
  return `${tbar('History', "dnRet('history','profile')")}<div class="pad"><div class="card list" style="padding:2px 16px">${past.map(x => `<button class="it" style="width:100%;text-align:left" onclick="dnBooking('${x.id}')"><div class="grow"><b style="font:700 14px var(--display)">Strength with Elena</b><div class="xs dim">${short(x.at)} · ${time(x.at)}</div></div><span class="pill dn-st ${status(x).replace(/\s/g, '-').toLowerCase()}">${status(x)}</span></button>`).join('')}</div><div style="height:28px"></div></div>`;
}
function dMembership() {
  const b = M.budget;
  return `${tbar('Membership', "dnRet('membership','profile')")}<div class="pad"><div class="card"><span class="lbl">Strength bundle</span><p class="h2" style="margin:6px 0 4px">$${b.demo_bundle_monthly_usd} / month</p><p class="sm muted" style="margin:0">${esc(b.demo_bundle_includes)}</p></div>
   <p class="xs dim" style="margin:12px 2px 28px">Plait shows the cost before anything is booked.</p></div>`;
}
function dWallet() {
  const b = M.budget;
  return `${tbar('Wallet', "dnRet('wallet','profile')")}<div class="pad"><div class="card"><span class="lbl">This month</span><p class="h2" style="margin:6px 0 2px">$${b.demo_bundle_monthly_usd}</p><p class="xs muted" style="margin:0">Strength bundle · added cost for moved sessions: $0</p></div>
   <span class="lbl dn-gaplbl">Charges</span><div class="card list" style="padding:2px 16px"><div class="it"><div class="grow"><b style="font:700 14px var(--display)">Strength bundle</b><div class="xs dim">Oct 1 · up to 8 coached sessions</div></div><span class="num sm">$${b.demo_bundle_monthly_usd}</span></div></div>
   <div style="height:28px"></div></div>`;
}
// Fictional, read-only samples. Oura shares the demo's existing import state.
const sampleApps = [
  ['whoop', 'WHOOP', 'mend', ['Sleep duration: 7 h 26 min', 'Heart rate variability (HRV): 47 ms', 'Recovery score: 78%', 'Strain: 12.4']],
  ['pnoe', 'PNOE', 'maint', ['Resting metabolic rate: 1,610 kcal/day', 'VO₂ max: 41 mL/kg/min', 'Resting fuel mix: 58% fat']],
  ['dexa', 'DEXA (BodySpec)', 'maint', ['Body fat percentage: 26%', 'Lean mass: 42 kg', 'Bone density: 1.04 g/cm²']],
  ['oura', 'Oura Ring', 'mend', ['Sleep duration: 5 h 54 min', 'Sleep history: Oct 19–21']],
  ['apple', 'Apple Health', 'move', ['Steps: 6,482', 'Active minutes: 32']],
  ['garmin', 'Garmin', 'move', ['Walking distance: 2.8 mi', 'Workouts: 3']],
  ['strava', 'Strava', 'move', ['Run distance: 3.1 mi', 'Moving time: 32 min']],
  ['calm', 'Calm', 'mind', ['Meditation: 10 min', 'Breathing sessions: 2']],
  ['headspace', 'Headspace', 'mind', ['Mindful minutes: 15', 'Meditation streak: 4 days']],
  ['mfp', 'MyFitnessPal', 'maint', ['Protein: 78 g', 'Fiber: 23 g']],
];
function appAccess(id) {
  if (id === 'oura') return !!window.ouraOn?.();
  return S.dd.sampleApps?.[id] ?? ['whoop','pnoe','dexa'].includes(id);
}
function appResults() {
  const filter = S.appFilter || 'All', q = (S.appSearch || '').trim().toLowerCase();
  return sampleApps.map(([id,name,k,metrics]) => {
    const on = appAccess(id);
    if (filter !== 'All' && !(filter === 'Connected' ? on : filter === PIL[k].name)) return '';
    if (![name,...metrics.map(m => m.split(':')[0])].join(' ').toLowerCase().includes(q)) return '';
    return `<div class="card row dn-app">
      <span class="ic" style="background:${PIL[k].c}">${I(k,20)}</span>
      <div class="grow"><b>${name}</b><div class="xs muted">${on ? 'Connected · Sample values' : 'Not connected'}</div>
      <div class="xs muted">${metrics.map(m => on ? m : m.split(':')[0]).join(' · ')}</div></div>
      <button class="btn sm ghost" onclick="dnAppSheet('${id}')" aria-label="${on ? 'Manage' : 'Connect'} ${name}">${on ? 'Manage' : 'Connect'}</button>
    </div>`;
  }).join('') || '<p class="sm muted">No matches. Try another app, metric or filter.</p>';
}
export function dnAppSearch(value) {
  S.appSearch = value;
  document.getElementById('dn-app-results').innerHTML = appResults();
}
export function dnAppFilter(filter) {
  S.appFilter = filter;
  document.querySelectorAll('.dn-filters button').forEach(b => {
    b.classList.toggle('on', b.textContent === filter);
    b.setAttribute('aria-pressed', String(b.textContent === filter));
  });
  dnAppSearch(S.appSearch || '');
}
export function dnAppSheet(id) {
  const [,name,k,metrics] = sampleApps.find(a => a[0] === id), on = appAccess(id);
  openSheet(`${ptag(k)}<h2 class="h2" style="margin:12px 0 6px">${name}</h2>
    <p class="sm muted">Read-only sample data. No external account is accessed.</p>
    <div class="card">${metrics.map(m => `<p class="sm">${on ? m : m.split(':')[0]}</p>`).join('')}</div>
    ${id === 'oura' && on ? '<button class="btn ghost" onclick="dnOuraSheet()">View sleep history</button>' : ''}
    <button class="btn" style="margin-top:14px" onclick="dnSetApp('${id}',${!on})">${on ? 'Disconnect' : 'Connect sample data'}</button>
    <button class="btn ghost" style="margin-top:8px" onclick="closeSheet()">Cancel</button>`);
}
export function dnSetApp(id,on) {
  if (id === 'oura') {
    S.dd.oura = on ? { status:'connected', use:false, sel:null, at:new Date().toISOString() } : { status:'skipped', use:false };
  } else {
    S.dd.sampleApps ??= {};
    S.dd.sampleApps[id] = on;
  }
  save(); closeSheet(); rerender();
  toast(on ? 'Sample data connected' : 'Disconnected');
}
function dIntegr() {
  return `${tbar('Connected apps', "dnRet('integr','profile')")}<div class="pad dn-apps">
    <p class="sm muted">Sample connections · Explore read-only metrics using fictional values.</p>
    <label class="field"><span class="lbl">Search by app or metric</span>
      <input type="search" value="${esc(S.appSearch || '')}" oninput="dnAppSearch(this.value)"></label>
    <div class="chips dn-filters">${['All','Connected','Mind','Move','Mend','Maintain'].map(f => {
      const on = (S.appFilter || 'All') === f;
      return `<button class="chip ${on ? 'on' : ''}" aria-pressed="${on}" onclick="dnAppFilter('${f}')">${f}</button>`;
    }).join('')}</div>
    <div id="dn-app-results">${appResults()}</div>
    <button class="card row member-win" onclick="dnGo('connectors')"><b class="grow">Assistants, calendars and docs</b>${I('chev')}</button>
  </div>`;
}
// The bell: Diane's own notifications, generic on the lock screen.
export function dnInbox() {
  const d = S.dd, items = [];
  if (d.done.sunday) items.push(['msg', 'Plait', 'Your weekly check-in is ready.', 'Sun']);
  if (d.elenaReq) items.push(['check', 'Elena', d.elenaReq.status === 'ack' ? 'Got your note about equipment setup.' : 'Your request was sent.', 'Sun']);
  if (heroMoved()) items.push(['cal', 'Booking', `Strength with Elena moved to Friday at ${friTime()}.`, 'Wed']);
  openSheet(`<p class="h2" style="margin-bottom:12px">Notifications</p>${items.length ? `<div class="list">${items.map(([icn, a, b, t]) => `<div class="it"><div class="ic">${I(icn, 18)}</div><div class="grow"><b style="font:700 14px var(--display)">${a}</b><div class="xs muted">${b}</div></div><span class="xs dim">${t}</span></div>`).join('')}</div>` : '<p class="sm muted">Nothing new.</p>'}<button class="btn ghost" style="margin-top:14px" onclick="closeSheet()">Close</button>`);
}


/* ---------- Messages: Plait pinned, Elena beside it ----------
 * A secondary panel. Home's Call and Text still go straight to Plait. Plait carries the
 * woven colors; Elena's row and thread stay plain and human. Diane's private visit notes
 * never appear in Elena's thread: it holds only what she wrote or approved for her coach.
 */
const ago = iso => { const t = new Date(iso), c = clock(); return t.toDateString() === c.toDateString() ? time(t) : clock() - t < 6 * 864e5 ? DOW[t.getDay()].slice(0, 3) : `${MON[t.getMonth()]} ${t.getDate()}`; };
function plaitPreview() {
  const d = S.dd, last = [...d.msgs].reverse().find(m => m.t === 'msg' || m.t === 'receipt' || m.t === 'rappt');
  if (!last) return d.checkin ? `Next check-in · Sunday at ${d.remindAt.replace(':00', '')}` : 'Text, voice notes and calls';
  return last.t === 'receipt' ? `Moved to Friday at ${friTime()}` : last.t === 'rappt' ? 'Video visit booked · Monday' : `${last.who === 'diane' ? 'You: ' : ''}${last.text}`;
}
function messages() {
  const d = S.dd, e = d.elena, le = e.msgs[e.msgs.length - 1], plaitNew = d.msgs.some(m => m.id > d.seen && m.who === 'plait');
  const lastAt = [...d.msgs].reverse().find(m => m.at)?.at || clock().toISOString();
  return `${tbar('Messages', "dnRet('dmsgs','profile')")}<div class="pad dn-msgs">
    <button class="dn-mrow dn-mplait${plaitNew ? ' unread' : ''}" onclick="dnOpenChat('dmsgs')">${plaitMark(44)}
      <span class="grow"><span class="between"><b>Plait</b><span class="xs dim">${I('target', 11)} Pinned</span></span><span class="dn-mprev">${esc(plaitPreview())}</span>
      ${d.checkin && !d.paused ? `<span class="dn-mnext">${I('clock', 11)} Next check-in · Sun ${d.remindAt.replace(':00', '')}</span>` : ''}</span>${plaitNew ? '<i class="dn-dot" aria-label="New"></i>' : ''}</button>
    <button class="dn-mrow${e.unread ? ' unread' : ''}" onclick="dnElena()"><span class="av dn-elav" aria-hidden="true">EL</span>
      <span class="grow"><span class="between"><b>Elena</b><span class="xs dim">${ago(le.at)}</span></span><span class="xs muted">Strength coach</span><span class="dn-mprev">${le.who === 'diane' ? 'You: ' : ''}${esc(le.text)}</span></span>${e.unread ? `<i class="dn-dot" aria-label="${e.unread} new"></i>` : ''}</button>
    <p class="xs muted" style="margin:14px 4px 0">Your visit notes stay in Visit prep. Elena sees only what you send her here.</p>
  </div>`;
}
function elenaThread() {
  const d = S.dd, e = d.elena, r = d.elenaReq;
  const row = m => {
    const status = m.kind === 'request' && r ? (r.status === 'sending' ? 'Sending…' : r.status === 'ack' ? 'Read by Elena' : 'Sent to Elena') : m.who === 'diane' ? 'Sent' : '';
    return `<div class="dn-row ${m.who === 'diane' ? 'diane' : 'plait'}" id="el-${m.id}" tabindex="-1"><div class="dn-bub ${m.who === 'diane' ? 'diane' : 'dn-human'}">${esc(m.text)}
      ${m.session ? `<button class="dn-attach" onclick="dnBooking('${m.session}')">${I('dumb', 13)} ${esc(m.sessionLabel)}</button>` : ''}</div>
      <div class="dn-src">${ago(m.at)}${status ? ` · ${status}` : ''}</div></div>`;
  };
  return `<div class="dn-chat">
  <header class="topbar detail-header dn-head">
    <button class="iconbtn" type="button" onclick="dnRet('delena','dmsgs')" aria-label="Back">${I('back', 20)}</button>
    <div class="dn-who"><span class="av dn-elav" style="width:32px;height:32px;font-size:12px" aria-hidden="true">EL</span><div><b>Elena</b><span>Strength coach · ${esc(SEED.services[0].location)}</span></div></div><span style="width:40px"></span>
  </header>
  <div class="dn-thread dn-elthread" role="log" aria-label="Conversation with Elena">${e.msgs.map(row).join('')}</div>
  <div class="dn-compose"><div class="dn-field"><input id="dn-elinput" placeholder="Message Elena" aria-label="Message Elena" onkeydown="if(event.key==='Enter')dnElenaSend()"><button class="dn-send" onclick="dnElenaSend()" aria-label="Send">${ic('send', 18)}</button></div></div></div>`;
}
export function dnIntakeSource(k) { if (!S.dd.intake?.log?.length) { toast('Your intake answers are saved with your profile'); return; } window.diSource(k); }
// Each screen's Ask Plait starts from what that screen shows; all of them use one thread.
export function dnAsk(from) {
  const d = S.dd, w = weekOf(clock());
  let label = null, text = null;
  if (from === 'plan') {
    const items = weekItems(w).filter(it => it.at > clock()), str = items.filter(it => it.kind === 'strength');
    label = 'Plan · this week';
    text = `This week you still have ${str.length ? `${str.length} strength session${str.length > 1 ? 's' : ''} with Elena` : 'no strength sessions'}${items.some(it => it.title === 'Reformer Pilates') ? ', Pilates' : ''}${items.some(it => it.title === 'Walk with friends') ? ' and your Saturday walk' : ''}. Anything you want to adjust?`;
  } else if (from === 'progress') {
    const c = strengthCounts();
    label = 'Progress · Strength consistency';
    text = `You’re looking at strength consistency: ${c.attended} of ${c.due} coached sessions attended so far. Want to talk about what’s helping?`;
  }
  if (label) { const last = [...d.msgs].reverse().find(m => m.t === 'ctx'); if (!last || last.text !== label) { push({ t: 'ctx', text: label }); push({ t: 'msg', who: 'plait', text }); } }
  dnOpenChat(from);
}
export function dnPrepPick() {
  const d = S.dd, sel = new Set(d.prepRecs || []), recs = window.records();
  openSheet(`<div class="rec-sheet"><p class="h2">Add from health records</p><p class="xs muted" style="margin:0 0 10px">Choose a whole report or specific results to bring to Dr. Patel. Private until you share.</p>
    ${recs.map(r => `<div class="card" style="margin-bottom:8px"><label class="rec-pick"><input type="checkbox" ${sel.has(r.id + '::') ? 'checked' : ''} onchange="dnPrepToggle('${r.id}::',this.checked)"><b>${esc(r.type)} · ${window.recFmt(r.date)}</b><span class="xs muted">Whole report</span></label>
      ${r.values.filter(v => v.keep && v.value).map(v => `<label class="rec-pick sub"><input type="checkbox" ${sel.has(r.id + '::' + v.name) ? 'checked' : ''} onchange="dnPrepToggle('${r.id}::${esc(v.name).replace(/'/g, '&#39;')}',this.checked)"><span>${esc(v.name)}</span><span class="xs muted">${esc(v.value)} ${esc(v.unit)}</span></label>`).join('')}</div>`).join('')}
    <button class="btn" onclick="closeSheet();rerender()">Preview visit prep</button></div>`);
}
export function dnPrepToggle(k, on) { const d = S.dd, s = new Set(d.prepRecs || []); on ? s.add(k) : s.delete(k); d.prepRecs = [...s]; save(); }
export function dnPrepRemove(k) { S.dd.prepRecs = (S.dd.prepRecs || []).filter(x => x !== k); save(); rerender(); }
export function dnBasics() { if (S.dd.intake) window.diEditBasics(); }
// Book: the booking area Diane chose at intake (no address, no device location).
export function dianeBookArea() { const b = S.dd && window.bookingArea?.(S.dd.intake); return b ? `<p class="xs muted bk-area">${b.club ? `Sessions near ${esc(b.area.split(',')[0])} · ${esc(b.club)}` : `No club near ${esc(b.area.split(',')[0])} yet · showing Plait Preston Hollow`} · <button class="link xs" onclick="dnBasics()">Change</button></p>` : ''; }
export function dnMessages() { dnGo('dmsgs'); view().scrollTop = 0; }
// Opens Elena's thread, at one message if given (the reply the handoff receipt points to).
export function dnElena(at) {
  const d = S.dd; d.elena.unread = 0;
  dnGo('delena');
  setTimeout(() => {
    const t = document.querySelector('.dn-elthread'); if (!t) return;
    const el = at ? document.getElementById(`el-${at}`) : null;
    if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('dn-flash'); el.focus({ preventScroll: true }); setTimeout(() => el.classList.remove('dn-flash'), 1200); }
    else t.scrollTop = t.scrollHeight;
  }, 40);
  save();
}
export function dnElenaSend() {
  const d = S.dd, i = document.getElementById('dn-elinput'), text = i?.value.trim(); if (!text) return;
  d.elena.msgs.push({ id: ++d.elena.n, who: 'diane', text, at: clock().toISOString() });
  save(); rerender();
  const t = document.querySelector('.dn-elthread'); if (t) t.scrollTop = t.scrollHeight;
  document.getElementById('dn-elinput')?.focus({ preventScroll: true });
}

/* ---------- registration ---------- */
let installed = false;
function install() {
  if (installed) return;
  installed = true;
  const wrap = (name, fn, after) => {
    const base = SCR[name];
    const baseAfter = base?.after;
    SCR[name] = () => (S.dd ? fn() : base());
    SCR[name].after = () => (S.dd ? after?.() : baseAfter?.());
  };
  wrap('home', home); wrap('plan', plan); wrap('diag', diag); wrap('progress', progress);
  wrap('goalsP', dGoals); wrap('changes', dChangesScreen); wrap('history', dHistory); wrap('membership', dMembership); wrap('wallet', dWallet); wrap('integr', dIntegr);
  // the bell opens Diane's notifications
  window.openInbox = () => (S.dd ? dnInbox() : null);
  const bookAfter = SCR.book.after; SCR.book.after = () => { bookAfter?.(); if (S.dd) { markMoveSeen(); save(); } };
  SCR.dchat = chat; SCR.dchat.after = () => { const i = document.getElementById('dn-input'); if (i && S.dd.draft) dnDraft(i); scrollThread(); S.dd.seen = S.dd.n; save(); };
  SCR.dcall = callScreen; SCR.dmsgs = messages; SCR.delena = elenaThread;
  SCR.dchange = change; SCR.dvisit = visit; SCR.dsummary = summary;
  SCR.dscore = strandsScreen; SCR.dgh = dGoalsHealth;
  SCR.dassist = assistant; SCR.dlib = library; SCR.dlibc = libCollection; SCR.dmeno = menoHub; SCR.dexpect = expect;
  // Profile is Diane's own screen; the original stays for any non-demo use.
  const baseProfile = SCR.profile, profileAfter = SCR.profile.after;
  SCR.profile = () => (S.dd ? dProfile() : baseProfile());
  SCR.profile.after = profileAfter;
  [SCR.dmsgs, SCR.home, SCR.plan, SCR.progress, SCR.dchange, SCR.dvisit, SCR.dsummary, SCR.diag, SCR.dassist, SCR.dlib, SCR.dlibc, SCR.dmeno, SCR.dexpect, SCR.goalsP, SCR.changes, SCR.history, SCR.membership, SCR.wallet, SCR.integr, SCR.dscore, SCR.dgh].forEach(f => {
    const a = f.after; f.after = () => { a?.(); if (S.dd) { S.dd.seen = S.dd.n; S.dd.notes.forEach(n => { n.fresh = false; }); markMoveSeen(); markAttSeen(); markEffortSeen(); save(); } };
  });
  Object.assign(MAIN, { drecords: 'profile', dcare: 'profile', dmsgs: 'profile', dchange: 'home', dvisit: 'profile', dsummary: 'profile', dassist: 'profile', dlib: 'profile', dlibc: 'profile', dmeno: 'home', dexpect: 'home', dscore: 'home', dgh: 'profile' });
}
export function startDiane(opts = {}) {
  timers.forEach(clearTimeout); timers = [];
  window.clearRecordFiles?.();
  install();
  closeSheet();
  resetState();
  loadMaya(); // seeds the shared club data (schedule, plan items) that Diane's screens build on; her identity replaces it below
  S.user = { ...S.user, first: M.name, last: '', email: 'diane@example.com', sex: 'Female' };
  S.why = M.quote; S.whyTags = []; S.charges = []; S.credits = 0; S.booked = []; S.logged = {};
  S.pview = 'day';
  S.dd = fresh();
  seedThread();
  forget();
  if (opts.intake || opts.entry) { window.dnNewIntake(); syncToday(); if (opts.entry) go('dentry'); return; }
  // The stage baseline: Diane answered the intake with the scripted lines on Sep 28.
  S.dd.intake = window.intakeFixture();
  dnApplyIntake();
  syncToday();
  go('home');
  renderControls();
  save();
}
// What the intake leaves behind for week 4: only what Diane actually said, saved or chose.
export function dnApplyIntake() {
  const d = S.dd, x = d.intake; if (!x) return;
  if (x.profile?.name) S.user.first = x.profile.name;
  d.notes = d.notes.filter(n => n.id !== 'q-sleep');
  if (x.sleep) d.notes.unshift({ id: 'q-sleep', for: 'Your clinician', text: x.sleep.text, meta: 'From your intake · Mon, Sep 28', intake: true });
  if (x.checkin === 'weekly' && !d.done.checkin) { d.checkin = true; d.done.checkin = true; d.remindAt = '6:00 PM'; }
}
export function dnAfterIntake() { syncToday(); d_resetView(); go('home'); view().scrollTop = 0; renderControls(); save(); }
function d_resetView() { const d = S.dd; d.hsel = null; d.pw = null; d.pday = null; }
export function leaveDiane() { timers.forEach(clearTimeout); timers = []; forget(); setToday(MAYA_TODAY); renderControls(); }
// On page load: put Diane's demo back exactly where it was. Anything mid-reply finishes
// at once (complete() is once-only), so a reload never loses or repeats a message.
export function restoreDiane() {
  let saved;
  try { saved = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch { saved = null; }
  if (!saved?.dd) return false;
  install();
  resetState();
  loadMaya();
  S.user = { ...S.user, first: M.name, last: '', email: 'diane@example.com', sex: 'Female' };
  S.why = M.quote; S.whyTags = []; S.charges = []; S.credits = 0; S.booked = [];
  S.dd = { ...fresh(), ...saved.dd, include: { ...fresh().include, ...(saved.dd.include || {}) }, call: null, rec: false, busy: false, moving: false, justMoved: false };
  Object.assign(S, { day: saved.day ?? 0, cf: saved.cf ?? 'all', bookTab: saved.bookTab ?? 'move' });
  const d = S.dd;
  if (d.ob && d.phase === 'onb') window.dnOnbRestore?.(d.ob);
  if (d.pending && REPLY[d.pending]) complete(d.pending); else d.pending = null;
  dropTyping();
  d.msgs.forEach(m => { if (m.t === 'call' && m.dur === 'in progress') m.dur = 'ended'; });
  d.seen = d.n;
  syncToday();
  go(saved.screen === 'dcall' ? 'dchat' : SCR[saved.screen] ? saved.screen : 'home');
  if (S.screen === 'dchat') scrollThread();
  renderControls();
  return true;
}

/* ---------- My Journey data ----------
 * One snapshot from the same records Home, Plan, Book and the Memo read: the next event and
 * check-in, the milestones (earned ones carry their date; the rest are ahead and say so),
 * and the dated history. Nothing here is estimated.
 */
export function dnJourney() {
  const d = S.dd, now = clock(), cw = weekOf(now);
  const ns = nextStrength(), appt = d.appt && d.appt.status !== 'offered' && new Date(d.appt.at) > now ? { kind: 'visit', at: new Date(d.appt.at), title: 'Video visit with Dr. Patel', status: d.appt.status === 'booked' ? 'Confirmed' : 'Requested' } : null;
  const next = [ns && { kind: 'strength', at: ns.at, id: ns.id, title: 'Strength with Elena', status: status(ns) }, appt].filter(Boolean).sort((a, b) => a.at - b.at)[0] || null;
  const sun = addDays(monday(cw), 6), sunAt = d.remindAt ? parse(`${sun.getFullYear()}-${String(sun.getMonth() + 1).padStart(2, '0')}-${String(sun.getDate()).padStart(2, '0')}`, d.remindAt.replace(' PM', '').replace(/^(\d+):/, (m, h) => `${+h + 12}:`)) : sun;
  const checkin = !d.checkin ? null : d.paused ? { paused: true } : { at: (cw === 4 && d.done.sunday) || sunAt < now ? addDays(sunAt, 7) : sunAt };
  const past = SEED.sessions.filter(x => x.status === 'completed' && (x.week < 4 || x.week > 5) && parse(x.date, x.time || '14:00') <= now);
  const first = SEED.sessions.find(x => x.week === 1 && x.status === 'completed');
  const moved = heroMoved() && d.att && !d.att.missed, att = (cw >= 4 ? strengthFor(4) : []).concat(cw >= 5 ? strengthFor(5) : []).filter(x => x.at <= now && status(x) === 'Attended');
  const oura = window.ouraOn?.() ? d.oura : null, replied = d.elenaReq?.status === 'ack';
  const total = SEED.weeks.length, attendedAll = SEED.weeks.filter(w => w.week < cw).reduce((n, w) => n + w.completed_strength_sessions, 0) + att.length;
  const ms = [
    { id: 'joined', k: 'mind', title: 'Started my Plait', sub: 'Assessment and goals', at: D(9, 28), earned: true },
    { id: 'first', k: 'move', title: 'First coached strength', sub: 'With Elena', at: first ? new Date(first.date + 'T12:00:00') : null, earned: !!first },
    { id: 'friday', k: 'move', title: 'Thursday didn’t work. Friday did.', sub: moved ? 'Moved it and made it' : 'Ahead when a week changes', at: moved ? heroTo() : null, earned: !!moved },
    { id: 'ask', k: 'mind', title: 'I knew what to ask for', sub: replied ? 'Elena replied' : d.elenaReq ? 'Waiting on Elena' : 'When you ask your Weaver for something', at: replied ? new Date(d.elena.msgs.find(m => m.id === d.elenaReq.reply)?.at || now) : null, earned: replied },
    { id: 'oura', k: 'mend', title: 'Sleep, in one place', sub: oura ? 'Oura joined your notes' : 'Ahead if you connect a ring', at: oura ? D(10, 21) : null, earned: !!oura },
    { id: 'eight', k: 'maint', title: 'Eight weeks of strength', sub: d.phase === 'w8' ? `${SEED.weeks.reduce((n, w) => n + w.completed_strength_sessions, 0)} sessions` : `Week ${Math.min(cw, total)} of ${total}`, at: d.phase === 'w8' ? weekEnd(total) : null, earned: d.phase === 'w8' }];
  const hist = [
    { at: D(9, 18), k: 'mend', title: 'Baseline DXA', sub: 'From your doctor · low bone mass', go: "dnRecOpen('rec-dxa')" },
    { at: D(9, 28), k: 'mind', title: 'Started my Plait', sub: 'Assessment, goals and your why', go: "dnGo('dscore')" },
    ...past.map(x => ({ at: parse(x.date, x.time || '14:00'), k: 'move', title: 'Strength with Elena', sub: 'Attended · club check-in', go: "dnGo('progress')" })),
    ...(SEED.plan_versions[1] ? [{ at: D(10, 4), k: 'maint', title: 'Plan agreed with Elena', sub: 'Two coached sessions a week', go: "dnGo('changes')" }] : []),
    ...(oura ? [{ at: D(10, 21, 9, 40), k: 'mend', title: 'Oura connected', sub: 'Sleep nights beside your notes', go: 'dnOuraSheet()' }] : []),
    ...(heroMoved() ? [{ at: D(10, 21, 18, 0), k: 'move', title: 'Moved Thursday to Friday', sub: `Thu 2 PM → Fri ${time(heroTo())}`, go: `dnBooking('${HERO.id}')` }] : []),
    ...att.map(x => ({ at: x.at, k: 'move', title: 'Strength with Elena', sub: x.hero && d.att ? `Attended · ${SOURCE_LINE[d.att.source] || 'confirmed'}` : 'Attended', go: `dnBooking('${x.id}')` })),
    ...(d.appt?.status === 'booked' ? [{ at: new Date(d.appt.at), k: 'mend', title: 'Video visit with Dr. Patel', sub: new Date(d.appt.at) > now ? 'Confirmed' : 'Visit', go: 'dnAppt()' }] : []),
    ...(d.done.sunday && cw >= 4 ? [{ at: D(10, 25, 18, 0), k: 'mind', title: 'Sunday check-in', sub: 'With Plait', go: "dnOpenChat('djourney')" }] : []),
    ...(replied ? [{ at: new Date(d.elena.msgs.find(m => m.id === d.elenaReq.reply)?.at || now), k: 'mind', title: 'Elena replied', sub: '“We’ll start with setup.”', go: `dnElena(${d.elenaReq.reply})` }] : []),
  ].filter(h => h.at <= now).sort((a, b) => b.at - a.at);
  return { next, checkin, ms, hist, attendedAll, cw, total };
}
// The Memo's facts, from the same records: the scene module reads only this.
export function dnMemoData() {
  const m = memoData(), d = S.dd, pts = confidencePoints(), r = d.elenaReq, reply = r?.status === 'ack' ? d.elena.msgs.find(x => x.id === r.reply) : null;
  const words = (d.intake?.words?.brought || '').split(/(?<=[.!?])\s+/).filter(x => x && !/wak|sleep|night/i.test(x)).slice(0, 2).join(' ');
  return { ...m, quote: words || m.quote, firstWeek: pts[0]?.week ?? 1, lastWeek: pts[pts.length - 1]?.week ?? 1, checkins: pts.length,
    moved: heroMoved(), fri: time(heroTo()), att: d.att && !d.att.missed ? d.att : null, missed: !!d.att?.missed, source: d.att ? SOURCE_LINE[d.att.source] : '',
    req: r ? { status: r.status, session: r.session } : null, reply: reply ? { text: reply.text, at: reply.at } : null, nextId: nextSessionId() };
}
// Shared with the QR check-in (diane-qr.js): one attendance record, one verification.
export const dnSessions = () => [4, 5].flatMap(w => strengthFor(w)).map(x => ({ ...x, status: status(x) }));
export { HERO, clock, codeState, friTime, heroMoved, heroTo, recordAttendance };

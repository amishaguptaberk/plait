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

/* ---------- icons this demo needs that the app set lacks ---------- */
const P = {
  mic: 'M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zM6 11a6 6 0 0 0 12 0M12 17v4',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z',
  send: 'M5 12h14M13 6l6 6-6 6',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  doc: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  headphones: 'M4 15v-3a8 8 0 0 1 16 0v3M4 15a2 2 0 0 1 2-2h1v7H6a2 2 0 0 1-2-2zM20 15a2 2 0 0 0-2-2h-1v7h1a2 2 0 0 0 2-2z',
  external: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
  book: 'M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h10',
};
const ic = (n, s = 18) => `<svg class="ui-icon" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n]}"/></svg>`;

/* ---------- Plait assistant avatar ----------
 * An original woven ribbon: two lavender bands crossing over and under, with two small eyes.
 * Pure geometry so it stays crisp at 32–36 px; one shape reused on Home, chat and the call.
 */
export function plaitAvatar(size = 34, cls = '') {
  return `<svg class="pl-av ${cls}" width="${size}" height="${size}" viewBox="0 0 36 36" aria-hidden="true">
    <circle cx="18" cy="18" r="18" fill="color-mix(in srgb, var(--move) 28%, white)"/>
    <g class="pl-av-ribbon" fill="none" stroke-linecap="round">
      <path d="M8.5 25.5C8.5 15 13 9.5 18 9.5s9.5 5.5 9.5 16" stroke="#b991ee" stroke-width="5.2"/>
      <path d="M7.5 14.5C11.5 23 15.5 27 18 27s6.5-4 10.5-12.5" stroke="var(--move)" stroke-width="5.2"/>
      <path d="M10.6 19.4C10.1 21.3 9.9 23.3 9.9 25" stroke="#b991ee" stroke-width="5.2"/>
    </g>
    <g class="pl-av-eyes" fill="#1f2025"><circle cx="14.6" cy="17.6" r="1.7"/><circle cx="21.4" cy="17.6" r="1.7"/></g>
  </svg>`;
}

/* ---------- dates (Dallas wall time, built as local dates) ---------- */
const D = (m, d, h = 0, mi = 0) => new Date(2026, m - 1, d, h, mi);
const parse = (date, time = '00:00') => { const [y, m, d] = date.split('-').map(Number); const [h, mi] = time.split(':').map(Number); return new Date(y, m - 1, d, h, mi); };
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes());
const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const time = d => { const h = d.getHours() % 12 || 12, m = d.getMinutes(); return `${h}:${String(m).padStart(2, '0')} ${d.getHours() < 12 ? 'AM' : 'PM'}`; };
const short = d => `${DOW[d.getDay()].slice(0, 3)}, ${MON[d.getMonth()]} ${d.getDate()}`;
const dayTime = d => `${DOW[d.getDay()]}, ${time(d)}`;

const CLOCK = { wed: D(10, 21, 18, 40), fri: D(10, 23, 15, 15), sun: D(10, 25, 18, 0), w8: D(11, 22, 18, 0) };
const WEEK1 = D(9, 28);
const monday = w => addDays(WEEK1, 7 * (w - 1));
const weekOf = d => Math.floor((d - WEEK1) / 864e5 / 7) + 1;
const at = (d, h, mi = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, mi);
const weekEnd = w => at(addDays(monday(w), 6), 18); // Sunday 6 PM: the weekly check-in closes the week
const REMIND_HOUR = { '5:00 PM': 17, '6:00 PM': 18, '7:00 PM': 19 };
const clock = () => (S.dd.phase === 'sun' ? D(10, 25, REMIND_HOUR[S.dd.remindAt] || 18, 0) : CLOCK[S.dd.phase]);
function syncToday() { const c = S.dd ? clock() : null; setToday(c ? new Date(c.getFullYear(), c.getMonth(), c.getDate()) : MAYA_TODAY); }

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
  reply: "Friday worked. I felt lost setting up the equipment. And I keep waking up sweaty. Can you put that on my list for my appointment?",
  sweatAlt: "Thanks. I'm still waking up sweaty some nights, though. Can you put that on my list for my next appointment?",
};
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
  { date: new Date(2026, 9, 20, 17, 0), woke: 3, note: 'Training felt better. Still waking up hot most nights.' },
];
// Wearable sleep data appears only when a connector actually supplied it. None has in this demo.
const sleepEntries = () => [...SLEEP_CHECKINS, ...((S.dd && S.dd.sleepLog) || []).map(e => ({ ...e, date: new Date(e.date) }))].sort((a, b) => a.date - b.date);
const WEARABLE_SLEEP = null; // e.g. { provider: 'Apple Health' | 'Oura', metric, from, to, values }
const WHY_STRENGTH = 'Your clinician recommended supervised strength training after your bone-density scan. You and Elena agreed to start with two coached sessions a week.';
const WHY_FRIDAY = 'You asked to stay with Elena, and Friday afternoon fit the availability you gave me.';
const MONDAY_TEXT = 'For Monday, you’ve got Pilates at eight. If you’re driving, there’s a Stanford Medicine episode where Dr. Karen Adams talks about waking up at night in midlife.';
const APPETITE_NOTE = CARE.clinical_questions.find(q => q.id === 'q-appetite');

/* ---------- state ---------- */
let timers = [];
const STORE = 'plait-diane-demo-v2';
function fresh() {
  return {
    phase: 'wed', hero: 'booked', slot: '1430', taken: false, rebook: false, checkin: false, paused: false, sweat: false,
    pending: null, done: {}, scroll: {},
    att: null, code: null, codes: 0, coachOpen: false, entry: { open: false, error: '', note: '' },
    pick: null, elenaReq: null, saved: [], prefs: [], remindAt: '6:00 PM', ctx: null, libc: 'meno',
    n: 0, seen: 0, draft: '', rec: false, busy: false, call: null, back: 'home', ret: {}, weekKept: false,
    editing: null, share: { elena: false, clinician: false, prescriber: false },
    include: { attendance: true, words: true, questions: true, report: true },
    notes: [{ id: 'q-appetite', for: 'Your GLP-1 prescriber', text: APPETITE_NOTE.text, meta: 'You saved this Oct 14' }],
    msgs: [],
  };
}
function push(m) { const d = S.dd; m.id = ++d.n; d.msgs.push(m); return m; }
// Scripted pauses shorten under reduced motion; `exact` waits (audio safety nets) never do.
function later(ms, fn, exact) {
  const owner = S.dd;
  const wait = !exact && matchMedia('(prefers-reduced-motion: reduce)').matches ? Math.min(ms, 300) : ms;
  timers.push(setTimeout(() => { if (S.dd === owner) fn(); }, wait));
}
function seedThread() {
  push({ t: 'day', at: new Date(2026, 9, 20, 17, 0).toISOString() });
  push({ t: 'msg', who: 'plait', text: SEED.follow_ups[1].text });
  push({ t: 'msg', who: 'diane', text: 'Training felt better. Still waking up hot most nights.' });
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
export function dnShowCode() {
  const d = S.dd;
  if (!d || !heroMoved() || d.phase === 'wed') return;
  if (!d.att && clock() >= heroTo() && codeState() !== 'active' && clock() <= CODE_EXPIRES) {
    if (d.code && !d.code.used) d.code.voided = d.code.voided || 'replaced';
    d.code = { value: sixDigits(), member: 'member-diane', booking: HERO.id, slot: d.slot, issued: clock().toISOString(), expires: CODE_EXPIRES.toISOString(), used: false, n: ++d.codes };
  }
  d.coachOpen = true;
  refresh();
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
export function dnConfirmCode() {
  const d = S.dd, input = document.getElementById('dn-code');
  const typed = (input?.value || '').replace(/\D/g, '');
  if (d.att) { d.entry = { open: false, error: '', note: 'Already confirmed. Nothing changed.' }; dnBooking(HERO.id); return; }
  const st = codeState();
  let error = '';
  if (typed.length !== 6) error = 'Enter the six digits on Elena’s screen.';
  else if (st === 'expired') error = 'This code has expired. Elena can confirm your attendance from her side.';
  else if (st !== 'active' || typed !== d.code.value) error = 'That code doesn’t match this booking. Ask Elena for the code on her screen.';
  if (error) { d.entry = { open: true, error, note: '' }; save(); dnBooking(HERO.id, typed); renderControls(); return; }
  d.code.used = true;
  recordAttendance('coach_code', { code: d.code.n });
  d.entry = { open: false, error: '', note: '', success: true };
  refresh();
  dnBooking(HERO.id);
  // One beat of the Plait mark, then the sheet settles into the normal Attended badge.
  later(1700, () => { d.entry.success = false; if (document.getElementById('sheet').classList.contains('on') && document.querySelector('.dn-plaited')) { dnBooking(HERO.id); document.querySelector('#sheet .dn-booksheet')?.classList.add('dn-settle'); } save(); });
}

// Duration says whether it's the scheduled length or a check-in; effort only if Diane gave one.
function sessionCells(x) {
  const d = S.dd, e = (d.effort || {})[x.id], st = status(x);
  return [
    { icon: I('clock', 14), value: '30 min', label: st === 'Attended' ? 'Attended' : 'Scheduled' },
    { icon: I('flame', 14), value: e ? `${e}/10` : '', label: 'Effort', empty: !e, fresh: e && d.effortFresh },
    { icon: I('check', 14), value: st === 'Attended' ? 'Attended' : st, label: x.hero && d.att ? (d.att.source === 'coach_code' ? 'Check-in code' : SOURCE[d.att.source]) : st === 'Attended' ? 'Club check-in' : 'Check-in' },
  ];
}
export function dnSessionDetails(id) { dnBooking(id); }

/* ---------- a booking's details (from Book) ---------- */
export function dnBooking(id, typed = '') {
  const d = S.dd, s = Array.from({ length: weekOf(clock()) + 1 }, (_, i) => strengthFor(i + 1)).flat().find(x => x.id === id);
  if (!s) return;
  const st = status(s), hero = s.hero && s.moved;
  const rows = [['When', `${short(s.at)} · ${time(s.at)}`], ['Coach', COACH.name], ['Where', SEED.services[0].location], ['Length', '30 minutes'], ['Cost', 'Included · $0 added'], ['Status', st]];
  if (hero && d.att) rows.push(['Attendance', `${SOURCE[d.att.source]}`]);
  if ((d.effort || {})[s.id]) rows.push(['Effort', `${d.effort[s.id]}/10 · you told Plait`]);
  if (hero && !d.att && st === 'Unconfirmed') rows.push(['Attendance', 'Not confirmed yet']);
  const canEnter = hero && !d.att && clock() >= heroTo();
  if (id === nextSessionId() && d.elenaReq) rows.push(['Note for Elena', d.elenaReq.status === 'ack' ? 'Elena has your note' : 'Request sent']);
  if (hero && d.entry.success) {
    openSheet(`<div class="dn-booksheet dn-plaited" role="status"><img class="dn-plaited-mark" src="${PMARK}" alt=""><p class="h2">You’re Plaited in.</p><p class="sm muted" style="margin:4px 0 0">Strength with Elena · Attendance confirmed</p></div>`);
    return;
  }
  openSheet(`<div class="dn-booksheet"><span class="lbl">Your booking</span><p class="h2" style="margin:6px 0 2px">Strength with Elena</p>${s.moved ? '<p class="xs muted" style="margin:0 0 12px">Moved from Thu, Oct 22 · 2:00 PM</p>' : ''}
   ${metricStrip(sessionCells(s), null)}
   <div class="card dn-list" style="margin-top:10px">${rows.map(([a, b]) => `<div class="dn-set"><span>${a}</span><b class="${a === 'Status' ? 'dn-status' : ''}">${b}</b></div>`).join('')}</div>
   ${d.entry.note ? `<p class="xs muted" role="status" style="margin:10px 2px 0">${d.entry.note}</p>` : ''}
   ${canEnter && !d.entry.open ? `<button class="btn" style="margin-top:14px" data-k="enter" onclick="S.dd.entry={open:true,error:'',note:''};dnBooking('${id}')">Enter check-in code</button>` : ''}
   ${canEnter && d.entry.open ? `<label class="dn-codefield"><span>Check-in code from Elena</span><input id="dn-code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="000 000" value="${esc(typed)}" aria-describedby="dn-code-err" onkeydown="if(event.key==='Enter')dnConfirmCode()"></label>
     <p id="dn-code-err" class="dn-err" role="alert">${esc(d.entry.error)}</p>
     <button class="btn" data-k="confirm" onclick="dnConfirmCode()">Confirm attendance</button>` : ''}
   ${whyBlock(s)}
   ${hero && d.att ? `<p class="dn-confirmed">${I('check', 16)} Attended · ${d.att.source === 'coach_code' ? 'Confirmed with Elena’s check-in code' : SOURCE[d.att.source]}</p>` : ''}
   <button class="btn ghost" style="margin-top:10px" onclick="S.dd.entry.note='';closeSheet()">Close</button></div>`);
  if (canEnter && d.entry.open) setTimeout(() => document.getElementById('dn-code')?.focus(), 0);
}
function weekItems(w) {
  const m = monday(w);
  const routine = M.existing_routine.flatMap(r => r.days.map(day => {
    const [h, mi] = r.time.split(':').map(Number);
    const at = addDays(m, DOW.indexOf(day) === 0 ? 6 : DOW.indexOf(day) - 1);
    return { kind: 'routine', title: r.activity === 'Reformer Pilates' ? 'Reformer Pilates' : r.activity, at: new Date(at.getFullYear(), at.getMonth(), at.getDate(), h, mi), minutes: r.minutes };
  }));
  const strength = strengthFor(w).map(s => ({ kind: 'strength', title: 'Strength with Elena', minutes: 30, ...s }));
  return [...routine, ...strength].sort((a, b) => a.at - b.at);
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
  if (!d.done.checkin && (heroMoved() || heroExpired())) return 'checkin';
  if (d.phase === 'fri' && heroMoved() && !d.done.effort) return 'effort';
  if (d.done.howFriday && !d.done.reply) return 'reply';
  if (d.done.sunday && d.done.askMadeIt && !d.att && !d.done.madeIt) return null; // waiting on Yes / No
  if ((d.phase === 'sun' || d.phase === 'w8') && !d.done.sweat && !d.done.howFriday) return 'sweat';
  return null;
}
const lineText = key => key === 'sweat' ? (S.dd.done.equip ? LINES.sweatAfterSetup : heroMoved() ? LINES.sweat : LINES.sweatAlt) : LINES[key];
const REPLY = { move: 'She has 2:30 or 3:30.', checkin: SEED.calls[0].turns[3].text, sweat: SEED.calls[0].follow_up.plait_reply, reply: 'I saved that for your visit. Want me to ask Elena to walk through the equipment with you next time?' };
const LOOKUP_EFFORT = 'Logging your effort…';
const LOOKUP = { effort: LOOKUP_EFFORT, move: 'Checking Elena’s Friday availability…', checkin: '', sweat: 'Saving to your private visit notes…', reply: 'Saving to your private visit notes…' };

export function refresh() {
  if (!S.dd) return;
  if (S.screen === 'dchat') {
    // Keep keyboard focus on the same control (or the card it became) across the re-render.
    const el = document.activeElement, inView = view().contains(el);
    const typingIn = el?.id === 'dn-input', at = typingIn ? el.selectionStart : 0;
    const k = inView ? el.closest('[data-k]')?.dataset.k : null;
    render(); scrollThread();
    if (typingIn) { const i = document.getElementById('dn-input'); i?.focus({ preventScroll: true }); i?.setSelectionRange(at, at); }
    else if (inView) (document.querySelector(`#view [data-k="${k}"]`) || document.getElementById('dn-input'))?.focus({ preventScroll: true });
  }
  else if (['home', 'plan', 'progress', 'dchange', 'dvisit', 'dsummary', 'dcall', 'diag', 'book', 'train', 'profile', 'dassist', 'dlib', 'dlibc', 'dmeno', 'dexpect'].includes(S.screen)) rerender();
  renderControls();
  save();
}
function scrollThread() { const t = document.querySelector('.dn-thread'); if (t) t.scrollTop = t.scrollHeight; }
function typing(text) { dropTyping(); push({ t: 'typing', text }); }
function dropTyping() { S.dd.msgs = S.dd.msgs.filter(m => m.t !== 'typing'); }

function complete(key) {
  const d = S.dd;
  if (!d || d.done[key]) return;
  d.done[key] = true;
  if (d.pending === key) d.pending = null;
  dropTyping();
  if (key === 'move') {
    // Both Friday openings, from the seeded club schedule. Nothing changes until Diane picks and moves.
    push({ t: 'msg', who: 'plait', text: REPLY.move, src: 'Club schedule' });
    push({ t: 'options' });
    d.hero = 'pending';
    if (!d.prefs.includes('coach')) d.prefs.push('coach');
  } else if (key === 'checkin') {
    push({ t: 'msg', who: 'plait', text: REPLY.checkin });
    push({ t: 'quiet' });
    d.checkin = true;
  } else if (key === 'effort') {
    // Effort is the member's own rating for that booking, stored once and shown on its card.
    d.effort = { ...(d.effort || {}), [HERO.id]: 6 }; d.effortFresh = true;
    push({ t: 'logged', text: 'Effort logged · 6/10', links: [['dumb', 'Open Friday’s session', `dnBooking('${HERO.id}')`]] });
  } else if (key === 'reply') {
    // The sleep question goes into Diane's private visit notes now; the equipment ask waits for her tap.
    if (!d.notes.some(n => n.id === 'q-sleep')) d.notes.unshift({ id: 'q-sleep', for: 'Your clinician', text: SLEEP_NOTE.text, meta: 'Added Oct 25 from your conversation', fresh: true });
    d.sweat = true;
    if (!d.prefs.includes('friday')) d.prefs.push('friday');
    push({ t: 'msg', who: 'plait', text: REPLY.reply, actions2: [['View private note', "dnViewNote('q-sleep')"], ['Ask Elena', 'dnAskElena()']] });
  } else if (key === 'sweat') {
    push({ t: 'msg', who: 'plait', text: REPLY.sweat, action: ['View private note', "dnViewNote('q-sleep')"] });
    if (!d.notes.some(n => n.id === 'q-sleep')) d.notes.unshift({ id: 'q-sleep', for: 'Your clinician', text: SLEEP_NOTE.text, meta: 'Added Oct 25 from your conversation', fresh: true });
    d.sweat = true;
  }
}
// Diane has spoken; show Plait working, then reply once.
function respond(key, wait) {
  const d = S.dd;
  d.pending = key;
  typing(LOOKUP[key]);
  refresh();
  later(wait ?? (key === 'move' ? 1700 : 950), () => { complete(key); refresh(); });
}
function say(key, mode) {
  const d = S.dd;
  if (d.pending || d.done[key]) return;
  const text = lineText(key);
  push(mode === 'voice' ? { t: 'voice', who: 'diane', text, dur: key === 'move' ? '0:07' : '0:09' } : { t: 'msg', who: 'diane', text });
  respond(key);
}
export function dnSuggest() { const k = nextLine(); if (k) say(k, 'text'); }
export function dnMic() {
  const d = S.dd, key = nextLine();
  if (d.pending || d.rec) return;
  if (!key) { toast('Nothing more is scripted for a voice note here'); return; }
  d.rec = true; refresh();
  later(1400, () => { d.rec = false; say(key, 'voice'); });
}
export function dnSend() {
  const d = S.dd, text = d.draft.trim();
  if (!text || d.pending || d.busy) return;
  d.draft = '';
  const key = nextLine();
  if (key && text === lineText(key)) { say(key, 'text'); return; }
  push({ t: 'msg', who: 'diane', text });
  d.busy = true; typing(''); refresh();
  later(700, () => {
    dropTyping();
    push({ t: 'msg', who: 'plait', text: 'This demo follows a script, so I can only answer the suggested replies.', scripted: true });
    d.busy = false; refresh();
  });
}
// Move session. A second tap, or a tap after the slot passed, does nothing.
// If Friday 2:30 was taken meanwhile, Thursday stays booked and the backup is offered.
const slotLabel = slot => (slot === '1530' ? '3:30 PM' : '2:30 PM');
// Diane picks one of Elena's Friday openings; the proposal card follows her pick.
export function dnPick(slot) {
  const d = S.dd;
  if (d.hero !== 'pending' || heroExpired() || d.moving) return;
  d.pick = slot;
  if (!d.msgs.some(m => m.t === 'proposal')) push({ t: 'proposal' });
  refresh();
}
// Move session. Confirms on the existing booking ID; Thursday stays booked until it succeeds.
// A second tap, or a tap after the slot passed, does nothing. If 2:30 was just taken, the
// card falls back to 3:30 and Thursday is untouched.
export function dnAccept(slot = S.dd.pick || '1430') {
  const d = S.dd;
  if (d.hero !== 'pending' || heroExpired() || d.moving) return;
  if (slot === '1430' && d.taken) {
    if (!d.done.taken) {
      d.done.taken = true;
      push({ t: 'msg', who: 'plait', text: '2:30 was just booked by someone else. Your Thursday session is still booked. Elena still has 3:30.' });
      d.pick = '1530';
    }
    refresh();
    return;
  }
  d.moving = true;
  if (d.code && d.code.slot !== slot) d.code.voided = 'rescheduled';
  d.slot = slot; d.pick = slot; d.hero = 'moved'; d.justMoved = true; d.moving = false;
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
  const what = { all: 'Any class', strength: 'Strength', engine: 'Engine', flow: 'Flow' }[S.cf] || 'Any class';
  const text = `From Book · ${short(day)} · ${what}`;
  const last = [...d.msgs].reverse().find(m => m.t === 'ctx');
  if (!last || last.text !== text) push({ t: 'ctx', text });
  dnOpenChat('book');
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
export function dnRebook() { if (S.dd.rebook) return; S.dd.rebook = true; toast('Booked Monday at 2:30 with Elena'); refresh(); }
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
export function dnBack() {
  const d = S.dd, to = d.back || 'home';
  go(to, true);
  view().scrollTop = d.scroll[to] || 0;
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
const CALL_LABEL = { connecting: 'Connecting…', listening: 'Listening', looking: 'Checking Elena’s Friday availability…', speaking: 'Plait speaking', ready: 'Options ready', idle: 'Listening' };
const CALL_LINE = { move: "I can’t make Thursday. My mom needs me at her appointment. Does Elena have anything Friday?" };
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
  const words = text.split(' ');
  const perWord = 330; // captions keep reading pace under reduced motion; only movement is removed
  let i = 0, boundary = false, ended = false, audio = false;
  const alive = () => S.dd?.call === call && !ended;
  const finish = why => { if (!alive()) return; ended = true; onWord(text); callLog.push({ ev: 'caption-done', who, why }); onEnd(); };
  const tick = () => {
    if (!alive() || boundary) return;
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
    later(words.length * 600 + 2500, () => finish('safety'), true);
  }
  later(soundOn ? 250 : 0, tick);
}
function setCallState(call, state) {
  call.state = state;
  callLog.push({ ev: 'state', state });
  const root = document.querySelector('.dn-call');
  if (!root || S.screen !== 'dcall') return;
  root.className = `dn-call ${state}`;
  root.querySelector('.dn-state').textContent = CALL_LABEL[state];
  // One live caption: Diane's while she speaks, Plait's while it speaks, nothing in between.
  const cap = root.querySelector('.dn-cap'), who = state === 'listening' ? 'Diane' : state === 'speaking' || state === 'ready' ? 'Plait' : '';
  cap.hidden = !who || (who === 'Diane' && !call.heard);
  cap.querySelector('.dn-cap-who').textContent = who;
  cap.querySelector('.dn-cap-text').textContent = who === 'Diane' ? call.heard : who === 'Plait' ? call.said : '';
  cap.classList.remove('dn-cap-in'); void cap.offsetWidth; if (who) cap.classList.add('dn-cap-in');
  root.querySelector('.dn-callcard').hidden = !(state === 'ready' && call.key === 'move');
  const note = root.querySelector('.dn-callnote');
  note.textContent = state === 'ready' ? (call.key === 'move' ? 'Both times are in your thread. Nothing moves until you choose.' : 'Saved to your thread.') : state === 'idle' ? 'Nothing more is scripted for a call right now.' : '';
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
      call.wrote = true; d.pending = key; typing(LOOKUP[key]); save();
      const reply = () => {
        if (d.call !== call) return;
        complete(key); save();
        setCallState(call, 'speaking');
        speak(call, 'plait', REPLY[key], t => { call.said = t; setCaption('.plait', t); }, () => setCallState(call, 'ready'));
      };
      if (LOOKUP[key]) { setCallState(call, 'looking'); later(1200, reply); } else reply();
    });
  });
}
export function dnSound() { soundOn = !soundOn; if (!soundOn) window.speechSynthesis?.cancel(); const b = document.querySelector('.dn-sound'); if (b) { b.setAttribute('aria-pressed', String(soundOn)); b.textContent = soundOn ? 'Sound on' : 'Sound off'; } }
// End call and Type instead land in the same thread. If Plait hadn't replied yet,
// the reply finishes in the thread; if Diane hadn't finished speaking, nothing was said.
export function dnEndCall() {
  const d = S.dd, call = d.call;
  d.call = null;
  window.speechSynthesis?.cancel();
  callLog.push({ ev: 'ended', state: call?.state });
  if (call && call.state !== 'connecting') {
    const secs = Math.max(3, Math.round((Date.now() - call.started) / 1000));
    const dur = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
    if (call.marker) call.marker.dur = dur; else push({ t: 'call', dur, at: clock().toISOString() });
  }
  if (call?.wrote && d.pending === call.key) { go('dchat'); respond(call.key, 900); }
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
  } else if (phase === 'sun' && (d.phase === 'wed' || d.phase === 'fri')) {
    d.phase = 'sun';
    if (d.code && !d.code.used) d.code.expiredSeen = true;
    syncToday();
    if (d.checkin && !d.paused && !d.done.sunday) {
      d.done.sunday = true;
      push({ t: 'day', at: clock().toISOString(), time: true });
      // Attendance comes from the record, never from the clock.
      if (heroMoved() && d.att && !d.att.missed) { push({ t: 'msg', who: 'plait', text: 'How did strength with Elena feel on Friday?', src: `${SOURCE[d.att.source]} · Fri, Oct 23` }); d.done.howFriday = true; }
      else if (heroMoved()) { push({ t: 'msg', who: 'plait', text: 'Were you able to make it Friday?', actions: [['Yes, I made it', 'dnMadeIt(true)'], ['No, I missed it', 'dnMadeIt(false)']] }); d.done.askMadeIt = true; }
      else if (d.hero === 'pending') push({ t: 'msg', who: 'plait', text: `Friday's ${friTime()} with Elena passed before you moved it. Want me to look for another time?`, action: ['Find another time', 'dnFindAnother()'] });
      else push({ t: 'msg', who: 'plait', text: "Thursday's strength session wasn't checked in. Want to plan next week around Pilates?", action: ['Plan next week', 'dnRevise()'] });
      toast('New message from Plait');
    } else if (!d.checkin || d.paused) toast(d.checkin ? 'Check-ins are paused, so Plait stays quiet' : 'Diane never asked for a Sunday text, so Plait stays quiet');
  } else if (phase === 'w8' && d.phase === 'sun' && heroMoved() && d.att && !d.att.missed) {
    d.phase = 'w8';
    syncToday();
    if (d.checkin && !d.paused && !d.done.w8) {
      d.done.w8 = true;
      push({ t: 'gap', text: 'Messages from Oct 26 to Nov 21 are left out of this demo' });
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
export function dnAskElena() {
  const d = S.dd;
  if (d.elenaReq || d.pending) return;
  d.elenaReq = { status: 'sending', session: nextSessionId(), text: 'Walk Diane through the equipment setup' };
  push({ t: 'msg', who: 'diane', text: 'Ask Elena.' });
  push({ t: 'req' });
  d.pending = 'resource'; refresh();
  later(900, () => {
    d.elenaReq.status = 'sent'; d.reqAnim = true; refresh();
    later(400, () => { d.reqAnim = false; });
  });
  later(1900, () => {
    d.pending = null; dropTyping();
    if (!d.done.resource) {
      d.done.resource = true;
      push({ t: 'msg', who: 'plait', text: MONDAY_TEXT, links: [['plan', 'Pilates · Mon 8 AM', `dnOpenPlanDay('${MONDAY_PILATES.toISOString()}')`], ['external', 'Stanford Medicine', STANFORD.url]] });
      push({ t: 'resource' });
    }
    refresh();
  });
}
// Elena, in her coach view, acknowledges the note. Diane's next session then says so.
export function dnViewNote(id) {
  const n = S.dd.notes.find(x => x.id === id);
  if (!n) { dnGo('dvisit'); return; }
  openSheet(`<div class="dn-detail"><span class="lbl">Private visit note · ${esc(n.for)}</span><p class="sm" style="margin:8px 0 6px">“${esc(n.text)}”</p><p class="xs muted" style="margin:0 0 14px">${esc(n.meta)} · only you can see this</p>
   <button class="btn ghost" onclick="closeSheet();dnGo('dvisit')">Edit in visit notes</button></div>`);
}
export function dnElenaAck() { const d = S.dd; if (!d.elenaReq || d.elenaReq.status === 'ack') return; d.elenaReq.status = 'ack'; d.ackAnim = true; toast('Elena acknowledged Diane’s note'); refresh(); later(400, () => { d.ackAnim = false; }); }
export function dnSaveEpisode() {
  const d = S.dd;
  if (d.saved.includes('stanford')) { dnOpenLib('meno'); return; }
  d.saved.push('stanford');
  push({ t: 'saved' });
  refresh();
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
export function dnToggleTaken() { const d = S.dd; if (!d || d.hero === 'moved') return; d.taken = !d.taken; refresh(); }

function hint() {
  const d = S.dd;
  if (d.phase === 'wed') {
    if (d.hero === 'booked') return 'Home → <b>Call</b>. Diane asks for Friday; Plait offers 2:30 or 3:30.';
    if (d.hero === 'pending' && !d.pick) return 'In the thread, choose <b>Fri 2:30 PM</b>.';
    if (d.hero === 'pending' && d.done.taken) return '2:30 was taken: Thursday is still booked. Tap <b>Move session</b> for 3:30.';
    if (d.hero === 'pending') return 'Tap <b>Move session</b>. To show a failed move, switch on <b>Friday 2:30 taken</b> first.';
    if (!d.checkin) return 'Send the suggested reply asking for a Sunday text.';
    return 'Book and Plan show Friday <b>Booked</b>. <b>Jump to after Friday’s session</b>.';
  }
  if (d.phase === 'fri') {
    if (d.att && !d.done.effort) return `Friday is <b>Attended</b>. In the thread, send “It felt like a six out of ten.”`;
    if (d.att) return `Friday is <b>Attended</b> (${SOURCE[d.att.source].toLowerCase()}). <b>Jump to Sunday</b>.`;
    if (!d.coachOpen) return 'Attendance is unconfirmed. <b>Open Elena’s coach view</b> to reveal the code.';
    return 'On Diane’s phone: Friday’s session → <b>Enter check-in code</b>. Or jump to Sunday first to show the unknown-attendance path.';
  }
  if (d.phase === 'sun') {
    if (!heroMoved()) return 'The opening passed. Tap <b>Find another time</b>. Reset to run the main path.';
    if (d.done.askMadeIt && !d.att) return 'Nobody confirmed Friday. Diane answers <b>Yes, I made it</b> (self-reported), or Elena marks it in her view.';
    if (d.done.howFriday && !d.done.reply) return 'Send Diane’s reply about the equipment and waking up sweaty.';
    if (!d.elenaReq) return 'Tap <b>Ask Elena</b>. The sleep note is already in her private visit notes.';
    if (d.elenaReq.status !== 'ack') return 'Elena’s coach view shows the request. Tap <b>Acknowledge</b> to show <b>Elena has your note</b>.';
    if (!d.saved.includes('stanford')) return 'Optional: <b>Save for Monday</b>, then open Your Library.';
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
      <p class="dn-hint">${hint()}</p>
      <button class="jump" ${d.phase !== 'wed' || d.pending || d.call ? 'disabled' : ''} onclick="dnJump('fri')">Jump to after Friday’s session <span>Fri · 3:15 PM</span></button>
      <button class="jump" ${!heroMoved() || d.phase === 'wed' || d.phase === 'w8' ? 'disabled' : ''} onclick="dnShowCode()">Open Elena’s coach view <span>Check-in code</span></button>
      ${coachView()}
      <button class="jump" ${!['wed', 'fri'].includes(d.phase) || d.pending || d.call ? 'disabled' : ''} onclick="dnJump('sun')">Jump to Sunday <span>Oct 25 · ${d.remindAt.replace(':00', '')}</span></button>
      <button class="jump" ${d.phase !== 'sun' || !heroMoved() || !d.att || d.att.missed || d.pending ? 'disabled' : ''} onclick="dnJump('w8')">Jump to eight weeks <span>Nov 22</span></button>
      <button class="jump" role="switch" aria-checked="${d.taken}" ${d.hero === 'moved' ? 'disabled' : ''} onclick="dnToggleTaken()">Friday 2:30 taken <span>${d.taken ? 'On' : 'Off'}</span></button>
      <button class="jump" onclick="startDiane()">Reset Diane’s demo <span>Wed, Oct 21</span></button>
      <p class="dn-hint dim"><b>Scripted:</b> the call dialogue (synthesized voices), Diane’s replies, Elena’s openings and the demo clock. ${esc(SEED.meta.display_banner)}.</p>
      ${import.meta.env.DEV ? `<div class="dn-dataset" role="group" aria-label="Demo dataset (dev only)">${[['demo', 'Demo data'], ['worst', 'Worst case']].map(([id, t]) => `<button aria-pressed="${(id === 'worst') === worstCase()}" onclick="dnDataset('${id}')">${t}</button>`).join('')}</div>` : ''}`;
  });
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
    ${d.elenaReq ? `<div class="dn-cv-next"><b>Next session · Tue, Oct 27 · 2:00 PM</b><p>From Diane: walk her through the equipment setup.</p>${d.elenaReq.status === 'ack' ? '<span class="dn-cv-state">Acknowledged</span>' : d.elenaReq.status === 'sending' ? '<span class="dn-cv-state">Arriving…</span>' : '<button class="dn-cv-mark" onclick="dnElenaAck()">Acknowledge</button>'}</div>` : ''}
  </div>`;
}

/* ---------- shared pieces ---------- */
const askBtn = from => `<button class="dn-ask" onclick="dnOpenChat('${from}')" aria-label="Ask Plait about this screen">${ic('mic', 16)}Ask Plait</button>`;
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

/* ---------- Book: the same booking records as Home and Plan ---------- */
export function dianeBookCard() {
  if (!S.dd) return '';
  const now = clock(), w = weekOf(now);
  const mine = [...strengthFor(w), ...strengthFor(w + 1)].filter(s => s.at > now || weekOf(s.at) === w).slice(0, 4);
  return `<div class="card dn-bookcard"><div class="between"><span class="lbl">Your coached sessions</span>${askBtn('book')}</div>
    ${mine.map(s => `<button class="dn-bookrow${movedIn(s)}" onclick="dnBooking('${s.id}')" aria-label="Strength with Elena, ${short(s.at)} ${time(s.at)}, ${status(s)}. Open booking"><span class="grow"><b>${short(s.at)} · ${time(s.at)}</b><span class="xs muted">Strength with Elena · Coached session${s.moved ? ' · moved from Thu 2:00 PM' : ''}${s.hero && S.dd.att ? ` · ${SOURCE[S.dd.att.source]}` : ''}</span></span><span class="pill dn-st ${status(s).replace(/\s/g, '-').toLowerCase()}">${status(s)}</span></button>`).join('')}</div>`;
}
export function dianeBookRows(off) {
  if (!S.dd) return '';
  const day = dayDateOf(off);
  return [...strengthFor(weekOf(day))].filter(x => x.at.toDateString() === day.toDateString()).map(x => { const st = status(x); return `<div class="it dn-bookit${movedIn(x)}">
    <button class="dn-bookit-main" onclick="dnBooking('${x.id}')"><div style="width:62px"><div class="num" style="font-size:14px">${time(x.at).replace(' ', '&nbsp;')}</div><div class="xs dim">30 min</div></div>
    <div class="grow"><b class="dn-t">Strength with Elena · Coached session</b><div class="xs muted">With Elena · beginner-friendly strength coaching</div><div class="xs muted">${esc(SEED.services[0].location)} · Included${x.moved ? ' · moved from Thu 2:00 PM' : ''}</div></div></button>
    <div class="dn-bookit-side"><span class="pill dn-st ${st.replace(/\s/g, '-').toLowerCase()}">${st === 'Booked' ? 'You’re booked' : st}</span><button class="link" onclick="dnGo('dexpect')">What to expect</button></div></div>`; }).join('');
}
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
  const d = S.dd, now = clock(), sel = d.hsel ?? 0, selDay = dayAt(sel), sc = homeScores();
  const upcoming = [...weekItems(sc.cw), ...weekItems(sc.cw + 1)].find(it => it.at > now);
  const total = SEED.weeks.length, thisSun = addDays(monday(sc.cw), 6), nextSun = d.done.sunday && sc.cw === 4 ? addDays(thisSun, 7) : thisSun;
  return `${brandTop()}
  <div class="pad between" style="padding-top:12px;padding-bottom:18px"><div><div class="lbl">${DOW[now.getDay()]}, ${MON[now.getMonth()]} ${now.getDate()}</div><p class="h1" style="font-size:21px;margin-top:4px">Let's go, ${esc(S.user.first)}</p></div>
   <div class="dn-ct"><span class="dn-ct-av" title="Your Plait assistant">${plaitAvatar(34)}</span><button class="dn-ctb" onclick="dnHomeCall()" aria-label="Call Plait">${ic('phone', 15)}<span>Call</span></button><button class="dn-ctb" onclick="dnHomeText()" aria-label="Text Plait">${I('msg', 15)}<span>Text</span></button></div></div>
  <div class="week">${[-4, -3, -2, -1, 0, 1, 2].map(o => { const dt = dayAt(o), has = itemsOn(dt).length; return `<button data-choice="hday" class="d ${o === sel ? 'on' : ''}" aria-label="${DOW[dt.getDay()]}, ${MON[dt.getMonth()]} ${dt.getDate()}" onclick="dnHomeDay(${o})">${DAYN3[dt.getDay()]}<b>${dt.getDate()}</b><i class="${has ? 'y' : ''}"></i></button>`; }).join('')}</div>
  <div class="sec" style="margin-top:12px"><div class="card dn-dayd"><div class="between"><span class="lbl">${sel === 0 ? 'Today' : `${DOW[selDay.getDay()]}, ${MON[selDay.getMonth()]} ${selDay.getDate()}`}</span><span class="xs dim">${itemsOn(selDay).filter(i => i.kind === 'strength').length} at Plait</span></div>
   ${itemsOn(selDay).map(eventRow).join('') || '<div class="xs dim" style="padding:8px 0 2px">Rest day</div>'}</div></div>
  <div class="sec"><button class="card glow" style="width:100%;text-align:left" onclick="dnGo('dscore')"><div class="row" style="gap:18px">${ring(sc.agreed ? Math.round(sc.att / sc.agreed * 100) : 0, 96, 'var(--progress-ink)', `<div><div style="font:700 24px/1 var(--display)">${sc.att}/${sc.agreed}</div><div class="lbl" style="font-size:8px;margin-top:3px">Sessions</div></div>`)}
   <div class="grow"><div class="lbl cy">Strength this week</div><p class="h3" style="margin:4px 0 6px">${sc.att} of ${sc.agreed} sessions with Elena</p><p class="xs muted" style="margin:0">Week ${Math.min(sc.cw, total)} of ${total} · from club and coach records</p></div></div>
   <div class="strand-meter-list home-strand-meters">${['move', 'mend', 'mind', 'maint'].map(k => sc.tracked[k] ? strandMeter(k, sc.tracked[k].pct, { label: sc.tracked[k].label }) : strandMeter(k, 0, { label: 'No data yet' })).join('')}</div></button></div>
  <div class="sec" style="margin-top:12px"><button class="card row" style="width:100%;text-align:left" onclick="${d.checkin ? "dnGo('dassist')" : "dnOpenChat('home')"}"><div class="ic" style="color:var(--cy)">${I('target', 20)}</div><div class="grow"><b style="font:700 15px var(--display)">${d.checkin ? (d.paused ? 'Weekly check-in · Paused' : `Weekly check-in · Sun ${MON[nextSun.getMonth()]} ${nextSun.getDate()}`) : 'Set up a weekly check-in'}</b><div class="xs muted">${d.checkin ? `${d.remindAt.replace(':00', '')} · plan your week with Plait` : 'Ask Plait for a Sunday text'}</div></div>${I('chev', 18, 'var(--tx3)')}</button></div>
  <div class="sec"><div class="between" style="margin-bottom:10px"><span class="lbl">Up next</span><button class="link" onclick="go('book')">Book</button></div>
   ${upcoming ? `<div class="card row"><div class="ic" style="background:${PIL[upcoming.kind === 'strength' || upcoming.title === 'Reformer Pilates' ? 'move' : 'maint'].c}">${I(upcoming.kind === 'strength' ? 'dumb' : upcoming.title === 'Reformer Pilates' ? 'move' : 'maint', 20)}</div><div class="grow"><b style="font:700 15px var(--display)">${esc(upcoming.title)} · <span class="dn-nw">${time(upcoming.at)}</span></b><div class="xs muted">${short(upcoming.at)} · ${upcoming.kind === 'strength' ? `Elena · ${SEED.services[0].location}` : 'Your routine'}</div></div><span class="pill" style="color:var(--good)">${upcoming.kind === 'strength' ? status(upcoming) : 'Routine'}</span></div>` : ''}</div>
  ${whatChanged()}
  <div class="sec"><span class="lbl">From the Plait team</span></div>
  <div class="hscroll team-reads"><article class="team-read dn-featured" style="--topic:var(--move)"><div class="dn-feat-img"><img src="${HERO_IMG}" alt="" onerror="this.parentElement.remove()"></div>
    <h3><button onclick="dnGo('dmeno')">Midlife & menopause</button></h3><p>Starting strength, waking up at night, and fitting it into your week.</p>
    <footer><span>3 picks · Featured</span><span class="read-topic">For you</span></footer></article>
   ${teamArticles.map(({ key, topic, title, preview, time: t }, i) => `<article class="team-read" style="--topic:var(--${key})">
    <h3><button aria-haspopup="dialog" onclick="dnRead(${i + 1},this)">${title}</button></h3><p>${preview}</p>
    <footer><span>${t} read</span><span class="read-topic">${topic}</span></footer>
  </article>`).join('')}</div>
  ${healthSection()}
  ${banner()}`;
}

// What Diane can actually track, each with its source. Charts sit still while she reads.
function healthSection() {
  const now = clock(), ws = weekStats(), seen = sleepEntries().filter(c => c.date <= now && !c.quick); // weekly counts only; quick answers are per night
  const sleep = WEARABLE_SLEEP
    ? `<button class="dn-src-chip" onclick="dnSleepDetail()">${I('heart', 12)}${WEARABLE_SLEEP.provider}</button>`
    : `<button class="dn-src-chip" onclick="dnSleepDetail()">${I('user', 12)}Self-reported</button>`;
  const maxW = 4;
  const strengthCols = ws.map(w => { const ss = strengthFor(w.week);
    return `<div class="dn-scol"><div class="dn-slots">${ss.map(x => { const st = status(x); return `<button class="${st === 'Attended' ? 'on' : st === 'Booked' || st === 'Move waiting' ? 'up' : st === 'Cancelled' ? 'x' : ''}${x.hero && x.moved ? ' dn-heroslot' : ''}" onclick="dnBooking('${x.id}')" aria-label="${short(x.at)} ${time(x.at)}: ${st}"></button>`; }).join('')}</div><b>W${w.week}</b><span>${w.attended}/${w.agreed}</span></div>`; }).join('');
  // Sleep notes: one equal marker per dated note, with a short excerpt. Dates with no note
  // simply don't appear (unlogged), so nothing ever reads as zero.
  const notes = sleepEntries().filter(e => e.date <= now && e.note).slice(-4);
  const excerpt = t => (t.length > 46 ? t.slice(0, 44).replace(/\s+\S*$/, '') + '…' : t);
  const timeline = notes.map(e => `<button class="dn-tl-item" onclick="dnSleepNote('${e.date.toISOString()}')"><span class="dn-tl-dot" aria-hidden="true"></span><span class="dn-tl-date">${short(e.date)}</span><span class="dn-tl-text">“${esc(excerpt(e.note))}”</span></button>`).join('');
  return `<div class="sec dn-health"><span class="lbl">Your health</span>
   <div class="card dn-hcard"><div class="between"><span class="dn-hhead">${I('mend', 18)}<b>Sleep</b></span>${sleep}</div>
    <p class="xs muted" style="margin:4px 0 8px">Sleep notes · ${notes.length ? `${short(notes[0].date)} – ${short(notes[notes.length - 1].date)} · tap to read` : 'nothing logged yet'}</p>
    ${notes.length ? `<div class="dn-tl">${timeline}</div>` : '<p class="sm muted">Tell Plait how you slept and it shows up here.</p>'}</div>
   <div class="card dn-hcard"><div class="between"><span class="dn-hhead">${I('dumb', 18)}<b>Strength</b></span><button class="dn-src-chip" onclick="dnGo('progress')">${ic('doc', 12)}Club and coach records</button></div>
    <p class="xs muted" style="margin:4px 0 10px">Agreed and attended by week · tap a session</p>
    <div class="dn-sbars">${strengthCols}</div></div>
   <div class="card dn-hcard"><div class="between"><span class="dn-hhead">${ic('doc', 18)}<b>Bone health</b></span><button class="dn-src-chip" onclick="dnGo('diag')">${ic('doc', 12)}Your DXA report</button></div>
    <p class="xs muted" style="margin:4px 0 8px">Baseline DXA · Sep 18, 2026 · one scan so far</p>
    <div class="between"><span class="sm">Printed impression: <b>Low bone mass</b></span><button class="btn sm ghost" onclick="dnGo('diag')">View report</button></div></div>
  </div>`;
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
  if (m.t === 'typing') return `<div class="dn-row plait${anim}"><div class="dn-bub plait dn-typing">${m.text ? `<span>${esc(m.text)}</span>` : ''}<i></i><i></i><i></i></div></div>`;
  if (m.t === 'call') return `<div class="dn-dayline${anim}">${ic('phone', 13)} Call with Plait${m.at ? ` · ${short(new Date(m.at))}, ${time(new Date(m.at))}` : ''} · ${m.dur}</div>`;
  if (m.t === 'voice') return `<div class="dn-row diane${anim}"><div class="dn-bub diane dn-voice"><div class="dn-wave">${ic('mic', 15)}${Array.from({ length: 22 }, (_, i) => `<i style="height:${6 + ((i * 7) % 13)}px"></i>`).join('')}<span>${m.dur}</span></div><p>${esc(m.text)}</p><small>Voice note · transcript · scripted demo</small></div></div>`;
  if (m.t === 'msg') return `<div class="dn-row ${m.who}${anim}"><div class="dn-bub ${m.who}">${esc(m.text)}${m.via === 'call' ? '<small>From your call</small>' : ''}</div>
    ${m.src ? `<div class="dn-src">${esc(m.src)}</div>` : ''}${m.links ? `<div class="dn-links">${m.links.map(([icn, label, target]) => target.startsWith('http') ? `<a class="dn-link" href="${target}" target="_blank" rel="noopener">${ic(icn, 13)}${esc(label)}</a>` : `<button class="dn-link" onclick="${target}">${I(icn, 13)}${esc(label)}</button>`).join('')}</div>` : ''}${m.action ? `<button class="btn sm dn-act" data-k="act-${m.id}" onclick="${m.action[1]}">${m.action[0]}</button>` : ''}${m.actions2 ? `<div class="dn-acts">${m.actions2.filter(([t]) => !(t === 'Ask Elena' && S.dd.elenaReq)).map(([t, f], i) => `<button class="btn sm ${t === 'Ask Elena' ? '' : 'ghost'} dn-act" data-k="act-${m.id}-${i}" onclick="${f}">${t}</button>`).join('')}</div>` : ''}${m.actions && !S.dd.done.madeIt && !S.dd.att ? `<div class="dn-acts">${m.actions.map(([t, f], i) => `<button class="btn sm ${i ? 'ghost' : ''} dn-act" data-k="act-${m.id}-${i}" onclick="${f}">${t}</button>`).join('')}</div>` : ''}</div>`;
  if (m.t === 'quiet') return `<button class="dn-quiet${anim}" onclick="dnGo('dassist')">${I('clock', 14)} ${S.dd.paused ? 'Weekly check-in paused' : `Sundays at ${S.dd.remindAt.replace(':00', '')}`}</button>`;
  if (m.t === 'logged') return `<div class="dn-row plait${anim}"><div class="dn-statuschip ack dn-logged">${I('check', 13)} ${esc(m.text)}</div>${m.links ? `<div class="dn-links">${m.links.map(([icn, label, target]) => `<button class="dn-link" onclick="${target}">${I(icn, 13)}${esc(label)}</button>`).join('')}</div>` : ''}</div>`;
  if (m.t === 'ctx') return `<div class="dn-dayline dn-ctx${anim}">${I('cal', 13)} ${esc(m.text)}</div>`;
  if (m.t === 'options') return optionsCard(anim);
  if (m.t === 'proposal') return proposalCard(anim);
  if (m.t === 'receipt') return `<div class="dn-card dn-receipt${anim}"><button class="dn-receipt-main" data-k="receipt" onclick="dnGo('dchange')"><span class="dn-done">${I('check', 16)} Moved to Friday at ${time(heroTo())}</span><span class="xs muted">Strength with Elena · 30 min · Included</span></button><button class="btn sm ghost" data-k="viewbook" onclick="dnViewInBook()">View in Book</button></div>`;
  if (m.t === 'req') { const r = S.dd.elenaReq; if (!r) return '';
    const label = r.status === 'sending' ? 'Sending request…' : r.status === 'ack' ? 'Elena has your note · Tue, Oct 27 session' : 'Request sent to Elena';
    return `<div class="dn-statuschip ${r.status}${anim}${S.dd.ackAnim || S.dd.reqAnim ? ' dn-chip-change' : ''}" role="status">${r.status === 'sending' ? '<i class="dn-spin" aria-hidden="true"></i>' : I(r.status === 'ack' ? 'check' : 'clock', 13)} ${label}</div>`; }
  if (m.t === 'resource') { const saved = S.dd.saved.includes('stanford'); return `<div class="dn-card dn-resource${anim}"><span class="lbl">${STANFORD.kind}</span><b class="dn-t">${STANFORD.title}</b><span class="xs muted">${STANFORD.source}</span><div class="row" style="gap:8px;margin-top:10px"><a class="btn sm" href="${STANFORD.url}" target="_blank" rel="noopener">${ic('headphones', 14)} Listen</a><button class="btn sm ghost" data-k="save" onclick="dnSaveEpisode()" ${saved ? 'aria-pressed="true"' : ''}>${saved ? `${I('check', 14)} Saved for Monday` : 'Save for Monday'}</button></div></div>`; }
  if (m.t === 'saved') return `<button class="dn-quiet${anim}" onclick="dnOpenLib('meno')">${ic('book', 14)} Saved to Your Library</button>`;
  if (m.t === 'backup') return heroMoved()
    ? `<button data-k="backup" class="dn-card dn-prop done${anim}" onclick="dnGo('dchange')"><span class="dn-done">${I('check', 16)} Moved to Friday at ${friTime()}</span><span class="xs muted">Strength with Elena · 30 min · Included</span>${I('chev', 16, 'var(--tx3)')}</button>`
    : heroExpired() ? '' : `<div class="dn-card dn-prop${anim}"><b class="dn-t">Strength with Elena</b><div class="dn-move"><s>Thursday, 2:00 PM</s> ${ic('arrow', 14)} <b>Friday, 3:30 PM</b></div><div class="xs muted">30 min · Included · Thursday stays booked until you choose</div><button class="btn" data-k="backup" onclick="dnAccept('1530')">Move to 3:30</button></div>`;
  if (m.t === 'rebook') return S.dd.rebook
    ? `<button data-k="rebook" class="dn-card dn-prop done${anim}" onclick="dnOpenChat(S.dd.back)"><span class="dn-done">${I('check', 16)} Booked Monday at 2:30</span><span class="xs muted">Strength with Elena · 30 min · Included</span></button>`
    : `<div class="dn-card dn-prop${anim}"><b class="dn-t">Strength with Elena</b><div class="dn-move"><b>Monday, Oct 26 · 2:30 PM</b></div><div class="xs muted">30 min · Included</div><button class="btn" data-k="rebook" onclick="dnRebook()">Book session</button></div>`;
  if (m.t === 'week') {
    const items = weekItems(m.w);
    return `<div class="dn-card dn-prop${anim}"><div class="lbl">Proposed week</div>${items.map(it => `<div class="dn-mini"><span>${DOW[it.at.getDay()].slice(0, 3)} ${time(it.at)}</span><b>${esc(it.title)}</b></div>`).join('')}
      ${S.dd.weekKept ? `<span class="dn-done" data-k="week" tabindex="-1">${I('check', 16)} Next week confirmed</span>` : `<button class="btn" data-k="week" onclick="dnKeepWeek()">Keep this week</button>`}</div>`;
  }
  return '';
}
function optionsCard(anim) {
  const d = S.dd;
  const opt = slot => { const on = d.pick === slot || (heroMoved() && d.slot === slot), gone = slot === '1430' && d.done.taken;
    return `<button class="dn-opt-slot${on ? ' on' : ''}" ${gone || heroMoved() ? 'disabled' : ''} aria-pressed="${on}" data-k="opt-${slot}" onclick="dnPick('${slot}')"><b>Fri ${slotLabel(slot)}</b><span>${gone ? 'Just taken' : '30 min · Included'}</span></button>`; };
  return `<div class="dn-card dn-options${anim}"><span class="lbl">Strength with Elena</span><div class="dn-slots-row">${opt('1430')}${opt('1530')}</div></div>`;
}
function proposalCard(anim) {
  const d = S.dd;
  if (heroMoved()) return '';
  if (heroExpired()) return `<div class="dn-card dn-prop expired${anim}"><b class="dn-t">Strength with Elena</b><div class="dn-move"><s>Thursday, 2 PM</s> → <s>Friday, ${slotLabel(d.pick || '1430')}</s></div><div class="xs muted">This opening has passed</div>${d.rebook ? '' : `<button class="btn ghost" onclick="dnFindAnother()">Find another time</button>`}</div>`;
  if (!d.pick) return '';
  return `<div class="dn-card dn-prop${anim}"><b class="dn-t">Strength with Elena</b><div class="dn-move"><span>Thursday, 2 PM</span> ${ic('arrow', 14)} <b>Friday, ${slotLabel(d.pick)}</b></div><div class="xs muted">30 min · Included</div><button class="btn" data-k="proposal" onclick="dnAccept()">Move session</button></div>`;
}
function chat() {
  const d = S.dd, key = d.busy || d.rec ? null : nextLine();
  const waiting = d.pending || d.busy;
  return `<div class="dn-chat">
  <header class="topbar detail-header dn-head">
    <button class="iconbtn" type="button" onclick="dnBack()" aria-label="Back">${I('back', 20)}</button>
    <div class="dn-who">${plaitAvatar(32)}<div><b>Plait</b><span>Text, voice notes and calls · one thread</span></div></div>
    <button class="btn sm ghost dn-callbtn" onclick="dnCall()" ${waiting ? 'disabled' : ''}>${ic('phone', 15)} Call</button>
  </header>
  <div class="dn-thread" role="log" aria-live="polite" aria-label="Conversation with Plait">${d.msgs.map(bubble).join('')}</div>
  <div class="dn-compose">
    ${key ? `<button class="dn-suggest" data-k="suggest" onclick="dnSuggest()"><span>Suggested reply · scripted</span>${esc(lineText(key))}</button>` : ''}
    ${d.rec ? `<div class="dn-rec"><i></i>Recording voice note… <span>scripted demo</span></div>` : `
    <div class="dn-field">
      <input id="dn-input" placeholder="Message Plait" value="${esc(d.draft)}" oninput="S.dd.draft=this.value" onkeydown="if(event.key==='Enter')dnSend()" aria-label="Message Plait">
      <button class="dn-mic" onclick="dnMic()" aria-label="Record a voice note (scripted demo)">${ic('mic', 20)}</button>
      <button class="dn-send" onclick="dnSend()" aria-label="Send">${ic('send', 18)}</button>
    </div>`}
  </div></div>`;
}
function callScreen() {
  const c = S.dd.call || { state: 'idle' };
  const ready = c.state === 'ready' && c.key === 'move';
  return `<div class="dn-call ${c.state}">
   <div class="dn-call-top"><span class="pill">Scripted demo call · synthesized voices</span><button class="dn-sound" aria-pressed="${soundOn}" onclick="dnSound()">${soundOn ? 'Sound on' : 'Sound off'}</button></div>
   <div class="dn-orb" aria-hidden="true"><i></i><i></i>${plaitAvatar(84, 'pl-av-call')}</div>
   <p class="dn-state" role="status" aria-live="polite">${CALL_LABEL[c.state]}</p>
   <div class="dn-tx" aria-live="polite">
    <div class="dn-cap" ${(c.state === 'listening' && c.heard) || c.state === 'speaking' || c.state === 'ready' ? '' : 'hidden'}><span class="dn-cap-who">${c.state === 'listening' ? 'Diane' : 'Plait'}</span><p class="dn-cap-text">${esc(c.state === 'listening' ? c.heard : c.said)}</p></div>
    <div class="dn-callcard" ${ready ? '' : 'hidden'}><b>Friday with Elena</b><span>2:30 PM or 3:30 PM · 30 min · Included</span></div>
    <p class="xs muted dn-callnote"></p></div>
   <div class="dn-call-actions"><button class="btn ghost" onclick="dnEndCall()">Type instead</button><button class="btn dn-end" onclick="dnEndCall()">End call</button></div>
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
const strandOf = it => (it.kind === 'strength' || it.title === 'Reformer Pilates' ? 'move' : 'maint');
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
  if (it.kind === 'routine' && it.title === 'Reformer Pilates' && it.at.toDateString() === MONDAY_PILATES.toDateString() && d.saved.includes('stanford')) out.push(`<a class="dn-listen" href="${STANFORD.url}" target="_blank" rel="noopener">${ic('headphones', 13)} Listen: ${STANFORD.short}</a>`);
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
  const badge = it => { if (it.kind === 'routine') return '<span class="xs dim">Your routine</span>'; const st = status(it); return st === 'Attended' ? `<span class="row xs" style="gap:4px;color:var(--good)">${I('check', 15)} Attended</span>` : st === 'Booked' ? '<span class="pill cy" style="color:var(--cy)">Booked</span>' : st === 'Move waiting' ? '<span class="pill">Move waiting</span>' : st === 'Unconfirmed' ? `<button class="pill dn-st unconfirmed" onclick="dnBooking('${it.id}')">Unconfirmed</button>` : `<span class="xs dim">${st}</span>`; };
  const at = list.filter(it => it.kind === 'strength').length;
  const card = `<div class="card plan-day-card" style="margin-top:14px;${isToday ? 'background:var(--s2);border:0;padding:17px' : ''}"><div class="between"><span class="lbl" style="${isToday ? 'color:var(--cy)' : ''}">${isToday ? 'Today' : `${DOW[day.getDay()].slice(0, 3)} ${day.getDate()}`}</span><span class="xs dim">${at} at Plait</span></div>
   ${list.map(it => `<div class="inset-row dn-dayrow${movedIn(it)}" style="padding:9px 0"><div class="between"><div class="row" style="gap:10px"><span class="ic review-strand daily-strand" style="background:${PIL[strandOf(it)].c}" role="img" aria-label="${PIL[strandOf(it)].name}">${I(strandOf(it))}</span><div><div class="sm" style="font-weight:600">${esc(it.title)}</div><div class="xs dim">${time(it.at)}${it.moved ? ' · moved from Thu 2:00 PM' : ''}${it.hero && S.dd.att ? ` · ${SOURCE[S.dd.att.source]}` : ''}</div></div></div>${badge(it)}</div>${eventExtras(it)}</div>`).join('') || '<div class="xs dim" style="padding:8px 0">Rest day</div>'}</div>`;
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
export function dnPlanDetails() {
  openSheet(`<span class="lbl">Plan details</span><p class="h2" style="margin:6px 0 4px">8-week strength plan</p><p class="sm muted" style="margin:0 0 12px">Sep 28 – Nov 22 · two 30-minute sessions a week with Elena</p>
   <div class="dn-why-block" style="background:var(--s1)"><span class="lbl">Why it’s in your plan</span><p>${WHY_STRENGTH}</p><div class="dn-links"><button class="dn-link" onclick="closeSheet();dnGo('diag')">${ic('doc', 13)}Baseline DXA · Sep 18</button></div></div>
   <span class="lbl dn-gaplbl">My goals</span>
   ${D_GOALS.map((g, i) => `<div class="row" style="padding:8px 0;align-items:flex-start;gap:12px"><div class="av" style="width:26px;height:26px;font-size:12px;background:var(--cyd);color:var(--cy)">${i + 1}</div><div class="grow"><b style="font:700 15px var(--display)">${esc(g.t)}</b><div class="xs muted" style="margin-top:2px">${g.sub}</div></div>${ptag(g.p)}</div>`).join('')}
   <button class="btn ghost" style="margin-top:14px" onclick="closeSheet();dnGo('dassist')">Reminders · My Plait assistant</button>`);
}
export function dnPlanWeek(step) { const d = S.dd, w = Math.min(SEED.weeks.length + 1, Math.max(1, planWeek() + step)); d.pw = w; d.pday = null; rerender(); }
// Open Plan → By day on a given date (used by the "Pilates · Mon 8 AM" source link).
export function dnOpenPlanDay(iso) { const day = new Date(iso); S.pview = 'day'; S.dd.pw = weekOf(day); S.dd.pday = dayIndex(day); dnGo('plan'); }
function plan() {
  const d = S.dd, now = clock(), cw = weekOf(now), w = planWeek(), total = SEED.weeks.length;
  const n = weekNums(w), pct = n.agreed ? Math.round(n.attended / n.agreed * 100) : 0;
  const m = monday(w), e = addDays(m, 6);
  const range = `${MON[m.getMonth()]} ${m.getDate()}–${e.getMonth() === m.getMonth() ? '' : MON[e.getMonth()] + ' '}${e.getDate()}`;
  const ns = nextStrength(), nextSun = addDays(monday(cw), 6);
  const daysLeft = Math.max(0, Math.round((weekEnd(w) - now) / 864e5));
  return `${tbar('My plan', '', askBtn('plan'))}
  <div class="pad"><button class="dn-planhead" onclick="dnPlanDetails()" aria-label="Plan details"><span class="grow"><b>8-week strength plan · Week ${Math.min(cw, total)} of ${total}</b><span class="dn-planpips">${SEED.weeks.map((_, i) => `<i class="${i < cw - 1 ? 'done' : i === cw - 1 ? 'now' : ''}"></i>`).join('')}</span></span><span class="link">Details</span></button>
   ${nextSessionCard()}</div>
  <div class="sec"><div class="between plan-week-heading"><span class="lbl dn-weeknav"><button class="dn-wkbtn" aria-label="Previous week" ${w <= 1 ? 'disabled' : ''} onclick="dnPlanWeek(-1)">${I('back', 14)}</button><span><span class="dn-sr">${w === cw ? 'This week' : w === cw + 1 ? 'Next week' : `Week ${w}`}, </span>${range}</span><button class="dn-wkbtn" aria-label="Next week" ${w >= total + 1 ? 'disabled' : ''} onclick="dnPlanWeek(1)">${I('chev', 14)}</button></span>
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
   <div class="card dn-report"><div class="between"><b class="dn-t">${REPORT.kind}</b><span class="pill">Fictional</span></div>
    <div class="xs muted" style="margin:2px 0 10px">Sep 18, 2026 · you confirmed these values</div>
    <div class="dn-list">${REPORT.printed_values.map(hr).join('')}<div class="dn-set"><span>Printed impression</span><b>${REPORT.printed_impression}</b></div></div>
    ${more('One baseline scan. No repeat scan yet, so no change is shown. Plait reads the report; it doesn’t diagnose.')}</div>
   <span class="lbl dn-gaplbl">Clinician guidance · Sep 24</span>
   <div class="card"><p class="sm" style="margin:0">“${esc(CARE.clinical_note.text)}”</p>${more('From your clinician’s note (fictional). It isn’t an exercise clearance.')}</div>
   <span class="lbl dn-gaplbl">Coach-agreed plan · Oct 4</span>
   <div class="card"><p class="sm" style="margin:0">${esc(SEED.plan_versions[1].content)}</p>${more('Agreed with Elena, a strength coach. Separate from your clinician’s guidance.')}</div>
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
   <div class="dn-pglegend"><span><i class="att"></i>Attended</span><span><i class="miss"></i>Not attended</span><span><i class="up"></i>Upcoming</span></div>
   ${detail || '<p class="xs muted" style="margin:8px 0 0">Tap a week to see its sessions.</p>'}</div>`;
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
  </div>${banner()}`;
}

/* ---------- Visit notes and summary ---------- */
function visit() {
  const d = S.dd;
  return `${tbar('Visit notes', "dnRet('dvisit','progress')")}<div class="pad">
   <div class="dn-private">${I('lock', 15)} Private. Only you see these until you choose to share.</div>
   ${d.notes.length ? d.notes.map(n => `<div class="card dn-note${n.fresh ? ' dn-in' : ''}"><span class="lbl">${esc(n.for)}</span>
     ${d.editing === n.id
       ? `<textarea id="dn-edit" aria-label="Edit note">${esc(n.text)}</textarea><div class="row" style="gap:8px;margin-top:10px"><button class="btn sm" onclick="dnSaveNote('${n.id}')">Save</button><button class="btn sm ghost" onclick="S.dd.editing=null;rerender()">Cancel</button></div>`
       : `<p class="sm" style="margin:8px 0">“${esc(n.text)}”</p><span class="xs muted">${esc(n.meta)}</span><div class="dn-noteacts"><span class="row" style="gap:6px"><button class="btn sm ghost" onclick="S.dd.editing='${n.id}';rerender()">${ic('edit', 14)} Edit</button><button class="btn sm ghost" onclick="dnRemoveNote('${n.id}')">Remove</button></span></div>`}
   </div>`).join('') : '<p class="sm muted">No questions saved. Tell Plait in your own words and it will add them here.</p>'}
   <button class="btn" style="margin:16px 0 28px" onclick="dnGo('dsummary')">Preview visit summary</button>
  </div>`;
}
export function dnSaveNote(id) { const n = S.dd.notes.find(x => x.id === id); n.text = document.getElementById('dn-edit').value.trim() || n.text; n.meta = 'Edited by you'; S.dd.editing = null; rerender(); }
export function dnRemoveNote(id) { S.dd.notes = S.dd.notes.filter(n => n.id !== id); toast('Removed from your visit notes'); rerender(); }
function summary() {
  const d = S.dd, t = totals(), inc = d.include;
  const words = d.msgs.filter(m => m.who === 'diane' && (m.text.startsWith('Friday felt') || m.text.startsWith('Thanks. I') || m.text.startsWith('Better than') || m.text.startsWith('The time was') || m.text.startsWith('One more thing'))).map(m => m.text);
  const sec = (key, title, body) => `<div class="dn-sum${inc[key] ? '' : ' off'}"><div class="between"><span class="lbl">${title}</span><button class="dn-toggle" role="switch" aria-checked="${inc[key]}" aria-label="Include ${title}" onclick="S.dd.include.${key}=!S.dd.include.${key};rerender()"><i></i></button></div>${body}</div>`;
  return `${tbar('Visit summary', "dnRet('dsummary','dvisit')")}<div class="pad">
   <div class="dn-private">${I('lock', 15)} Draft preview. Nothing has been sent.</div>
   <div class="card">
    ${sec('attendance', 'Strength follow-through', `<p class="sm">${t.attended} of ${t.agreed} agreed coached strength sessions attended${d.phase === 'w8' ? '. Two rescheduled sessions were attended, including Thursday → Friday on Oct 23; one was later cancelled' : ''}.</p>
      ${heroMoved() && clock() > heroTo() ? `<p class="sm">Friday, Oct 23 at ${friTime()} PM: ${d.att ? `${d.att.missed ? 'missed' : 'attended'} · <b>${SOURCE[d.att.source]}</b>` : 'attendance not confirmed'}</p>` : ''}
      ${more('Club check-ins, Elena’s confirmations, your own answers, and your accepted plan.', 'Source')}`)}
    ${sec('words', 'In your own words', words.length ? words.map(w => `<p class="sm">“${esc(w)}”</p>`).join('') + more('Your messages to Plait.', 'Source') : '<p class="sm muted">Nothing yet.</p>')}
    ${sec('questions', 'Questions for your care team', d.notes.length ? d.notes.map(n => `<p class="sm"><b>${esc(n.for)}:</b> ${esc(n.text)}</p>`).join('') : '<p class="sm muted">None saved.</p>')}
    ${sec('report', 'Baseline report', `<p class="sm">DXA bone-density report, Sep 18, 2026. Printed impression: low bone mass. One baseline scan, no repeat.</p>${more('Your fictional report, values you confirmed.', 'Source')}`)}
    <div class="dn-sum"><span class="lbl">Coach input</span><p class="sm muted">Elena hasn’t added notes for this visit.</p></div>
    <div class="dn-sum"><span class="lbl">Not claimed</span><p class="xs muted">${SEED.report.not_claimed.join(' · ')}</p></div>
   </div>
   <div class="row" style="gap:8px;margin-top:14px"><button class="btn ghost" onclick="dnGo('dvisit')">Edit my notes</button><button class="btn ghost" onclick="toast('Demo: no file is created')">Download</button></div>
   <button class="btn" style="margin:8px 0 28px" onclick="dnShareSheet()">Choose who to share with</button>
  </div>`;
}
export function dnShareSheet() {
  const s = S.dd.share;
  const opt = (k, a, b) => `<button class="dn-opt" role="checkbox" aria-checked="${s[k]}" onclick="S.dd.share.${k}=!S.dd.share.${k};dnShareSheet()"><span class="check ${s[k] ? 'on' : ''}">${I('check', 18)}</span><span class="grow"><b>${a}</b><span class="xs muted">${b}</span></span></button>`;
  openSheet(`<p class="h2" style="margin-bottom:4px">Share your summary</p><p class="sm muted" style="margin:0 0 12px">You choose who sees it, and only the sections you left on.</p>
   ${opt('elena', 'Elena, your coach', 'Inside Plait. You agreed to coach summaries')}${opt('clinician', 'Your clinician', 'Sending outside Plait is off. Bring it or download it')}${opt('prescriber', 'Your GLP-1 prescriber', 'Sending outside Plait is off. Bring it or download it')}
   <button class="btn" style="margin-top:14px" onclick="closeSheet();toast('Demo: nothing was sent')">Share with selected</button>`);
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
    <p class="xs muted" style="margin:4px 0 12px">${d.paused ? 'Paused. Plait won’t message you on Sundays.' : 'A message here to plan your week. You asked for it on Oct 21.'}</p>
    <div class="chips" role="group" aria-label="Check-in time">${times.map(t => `<button data-choice="remind" class="chip ${d.remindAt === t ? 'on' : ''}" ${d.paused ? 'disabled' : ''} onclick="dnRemind('${t}')">${t.replace(':00', '')}</button>`).join('')}</div>`
     : `<b class="dn-t">Not set up</b><p class="xs muted" style="margin:4px 0 12px">Ask Plait in your conversation, in your own words.</p><button class="btn sm" onclick="dnOpenChat('dassist')">Talk to Plait</button>`}</div>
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
    ...(S.dd.saved.includes('stanford') ? [{ ...STANFORD, saved: 'Saved for Monday · Pilates 8 AM' }] : []),
    { internal: 'dnRead(0,this)', title: 'Your body, your questions', source: 'From the Plait team', kind: 'Article' }, MENO_SOCIETY] },
};
function library() {
  const d = S.dd, items = Object.values(LIB).flatMap(c => c.items()), last = (d.sleepLog || []).slice(-1)[0];
  const cover = (r, c) => `<button class="dn-cover" style="--topic:var(--${c.key})" onclick="${r.internal || `window.open('${r.url}','_blank','noopener')`}"><span class="dn-cover-kind">${r.kind}</span><b>${r.title}</b><span class="dn-cover-src">${r.source}</span></button>`;
  return `${tbar('Your Library', "dnRet('dlib','profile')")}<div class="pad">
   <div class="dn-libhead"><div class="av" style="width:52px;height:52px;font-size:18px">D</div><div class="grow"><b class="dn-t">Diane’s shelf</b><span class="xs muted">${items.length} saved · ${Object.keys(LIB).length} collections · private</span></div></div>
   <button class="dn-sleepq" onclick="dnSleepAsk()">${I('mend', 18)}<span class="grow">${last && new Date(last.date).toDateString() === clock().toDateString() ? `Last night: ${last.note.toLowerCase()}` : 'How did you sleep?'}</span>${ic('edit', 15)}</button>
   ${Object.entries(LIB).map(([id, c]) => `<div class="dn-shelf"><div class="between"><span class="lbl">${c.title}</span><button class="link" onclick="dnOpenLib('${id}')">All ${c.items().length}</button></div>
     <div class="dn-shelf-row">${c.items().map(r => cover(r, c)).join('')}</div><i class="dn-ledge" aria-hidden="true"></i></div>`).join('')}
   <span class="lbl dn-gaplbl">Also yours</span>
   <div class="card list" style="padding:2px 16px"><button class="it" style="width:100%;text-align:left" onclick="dnGo('dvisit')"><div class="ic">${ic('doc', 18)}</div><div class="grow"><b style="font:700 15px var(--display)">Visit notes</b><div class="xs muted">Private · ${d.notes.length} saved</div></div>${I('chev', 16, 'var(--tx3)')}</button><button class="it" style="width:100%;text-align:left" onclick="dnOpenChat('dlib')"><div class="ic">${I('msg', 18)}</div><div class="grow"><b style="font:700 15px var(--display)">Messages with Plait and Elena</b><div class="xs muted">Your conversation</div></div>${I('chev', 16, 'var(--tx3)')}</button></div>
   <div style="height:28px"></div></div>`;
}
function libCollection() {
  const c = LIB[S.dd.libc] || LIB.meno;
  return `${tbar(c.title, "dnRet('dlibc','dlib')")}<div class="pad"><p class="sm muted" style="margin:4px 0 16px">${c.sub}</p>
   ${c.items().map(r => `<div class="card dn-libitem"><div class="between"><span class="lbl">${r.kind}</span>${r.saved ? `<span class="pill">${I('check', 11)} Saved</span>` : ''}</div><b class="dn-t" style="margin-top:6px">${r.title}</b><span class="xs muted">${r.source}${r.saved ? ` · ${r.saved}` : ''}</span>
     <div style="margin-top:10px">${r.internal ? `<button class="btn sm ghost" onclick="${r.internal}">Open</button>` : `<a class="btn sm ghost" href="${r.url}" target="_blank" rel="noopener">${ic(r.kind === 'Podcast' ? 'headphones' : 'external', 14)} ${r.kind === 'Podcast' ? 'Listen' : 'Read'}</a>`}</div></div>`).join('')}
   <div style="height:28px"></div></div>`;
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
   <div class="card dn-coach"><div class="av">EL</div><div class="grow"><b class="dn-t">Elena</b><div class="xs muted">Strength coach · your sessions so far</div></div></div>
   <div class="card dn-list" style="margin-top:12px">
    <div class="dn-set"><span>Where</span><b>${esc(SEED.services[0].location)}</b></div>
    <div class="dn-set"><span>First few minutes</span><b>Elena walks you through setup</b></div>
    <div class="dn-set"><span>How long</span><b>30 minutes</b></div>
    <div class="dn-set"><span>Cost</span><b>Included in your plan · $0 added</b></div>
    ${d.elenaReq ? `<div class="dn-set"><span>Your note</span><b>${d.elenaReq.status === 'ack' ? 'Elena has your note' : 'Request sent'}</b></div>` : ''}
   </div>
   ${more('Which exercises you do and how quickly they progress is decided with Elena after your assessment, in line with your clinician’s guidance. Plan bundle: $120 a month, up to 8 coached sessions (illustrative pricing).')}
   ${ns ? `<button class="btn" style="margin-top:16px" onclick="dnBooking('${ns.id}')">See my next session · ${short(ns.at)}</button>` : ''}
   <button class="btn ghost" style="margin:8px 0 28px" onclick="dnOpenChat('dexpect')">Talk to Plait</button></div>`;
}

function dianeProfileRows() {
  const row = (icn, t, sub, go2) => `<button class="it" style="width:100%;text-align:left" onclick="${go2}"><div class="ic" style="color:var(--cy)">${icn}</div><div class="grow"><b style="font:700 15px var(--display)">${t}</b><div class="xs muted">${sub}</div></div>${I('chev', 16, 'var(--tx3)')}</button>`;
  return row(I('msg', 19), 'My Plait assistant', S.dd.checkin ? `Check-in ${S.dd.paused ? 'paused' : `Sundays at ${S.dd.remindAt.replace(':00', '')}`} · saved preferences` : 'Reminders and saved preferences', "dnGo('dassist')")
    + row(ic('book', 19), 'Your Library', 'Starting strength · Midlife & menopause', "dnGo('dlib')")
    + row(ic('doc', 19), 'Visit notes', `Private · ${S.dd.notes.length} saved`, "dnGo('dvisit')");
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
export function dianeLogTop() {
  if (!S.dd) return '';
  const view = S.lbView === 'board' ? 'board' : 'progress';
  const seg = `<div class="seg log-view" role="group" aria-label="Log view">${[['progress', 'Your sessions'], ['board', 'Club workout']].map(([id, t]) => `<button class="${view === id ? 'on' : ''}" aria-pressed="${view === id}" onclick="S.lbView='${id}';rerender()">${t}</button>`).join('')}</div>`;
  if (view === 'board') return `<div class="sec">${seg}</div>`;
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
  return `<div class="sec">${seg}
   ${latest}
   <div class="wys"><div class="wys-head"><span class="xs"><b>Your progress · strength with Elena</b> · ${c.attended} of ${c.due} due sessions attended</span><span class="xs dim">Sep 28 – ${MON[now.getMonth()]} ${now.getDate()}</span></div>
    <div class="dn-pgchart" style="margin-top:10px">${ws.map(w => { const ss = strengthFor(w.week); return `<button class="dn-pgcol" onclick="S.dd.pgw=${w.week};dnGo('progress')" aria-label="Week ${w.week}: ${ss.filter(x => status(x) === 'Attended').length} of ${ss.length} attended"><span class="dn-pgpips">${ss.map(x => `<i class="${mark(x)}"></i>`).join('')}</span><b>W${w.week}</b><span>${ss.filter(x => status(x) === 'Attended').length}/${ss.length}</span></button>`; }).join('')}</div>
    ${hero ? `<button class="dn-pgrow" onclick="dnBooking('${hero.id}')"><span class="grow"><b>Fri ${time(hero.at)} · Strength with Elena</b><span>Moved from Thu · ${heroLabel}</span></span><span class="pill dn-st ${status(hero).replace(/\s/g, '-').toLowerCase()}">${status(hero)}</span></button>` : ''}
    <div class="dn-pglegend"><span><i class="att"></i>Attended</span><span><i class="miss"></i>Not attended</span><span><i class="up"></i>Upcoming</span></div></div></div>`;
}

/* ---------- Plan score detail: Your four strands ----------
 * Each strand's score uses one method for Diane and for every comparison member: the share of
 * that strand's planned check-ins or sessions completed in weeks 1–4 (0–100). The comparison
 * group is synthetic and seeded, so the percentiles are reproducible and clearly illustrative.
 * DXA values and private visit notes are never scored or ranked.
 */
const COHORT = { n: 48, label: 'Synthetic comparison group · 48 members in week 4 of a coached strength plan', period: 'Sep 28 – Oct 25' };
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
function curvePath(list, W, H) {
  const bw = 13, xs = Array.from({ length: 51 }, (_, i) => i * 2); // wide enough to read as a shape, not as steps
  const ys = xs.map(x => list.reduce((n, v) => n + Math.exp(-((x - v) ** 2) / (2 * bw * bw)), 0));
  const max = Math.max(...ys) || 1, X = v => v / 100 * W, Y = v => H - 2 - v / max * (H - 6);
  return { line: xs.map((x, i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(ys[i]).toFixed(1)}`).join(' '), area: `M0 ${H} ` + xs.map((x, i) => `L${X(x).toFixed(1)} ${Y(ys[i]).toFixed(1)}`).join(' ') + ` L${W} ${H} Z`, X };
}
function strandRow(k, sc) {
  const name = PIL[k].name, list = COHORT_SCORES[k];
  if (!sc || list.length < 10) return `<div class="dn-srow empty"><span class="dn-srow-name">${I(k)}<b>${name}</b></span><span class="xs muted">Not enough data yet</span></div>`;
  const W = 220, H = 40, cp = curvePath(list, W, H), pc = percentile(sc.score, list), x = cp.X(sc.score);
  return `<button class="dn-srow" style="--strand:${PIL[k].c}" onclick="dnWhatWent('${k}')" aria-label="${name}: score ${sc.score} of 100, higher than ${pc.higher}% of the comparison group">
   <span class="dn-srow-name">${I(k)}<b>${name}</b></span>
   <svg class="dn-scurve" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${cp.area}" fill="var(--strand)" opacity=".45"/><path d="${cp.line}" fill="none" stroke="var(--tx)" stroke-opacity=".35" stroke-width="1"/>
    <g class="dn-smark"><line x1="${x}" x2="${x}" y1="2" y2="${H}" stroke="var(--tx)" stroke-width="1.5"/><circle cx="${x}" cy="6" r="3.5" fill="var(--tx)"/></g></svg>
   <span class="dn-sval"><b>${ordinal(pc.higher)}</b><span>percentile</span><span class="dn-sraw">Score ${sc.score}/100</span></span></button>`;
}
const ordinal = n => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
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
  const sc = strandScores();
  return `${tbar('Plan score', "dnRet('dscore','home')", askBtn('dscore'))}<div class="pad">
   <span class="lbl">Your four strands</span>
   <p class="xs muted" style="margin:4px 0 12px">Each curve is the comparison group. Your marker sits at your score.</p>
   <div class="card dn-strands">${['move', 'mend', 'mind', 'maint'].map(k => strandRow(k, sc[k])).join('')}</div>
   ${more(`${COHORT.label} · ${COHORT.period}. Every strand uses the same method: the share of that strand’s planned sessions or check-ins completed in weeks 1–4, from 0 to 100. Your score is that share; your percentile is the share of the group who scored lower. Members are illustrative, not real people. DXA results and private visit notes are never ranked.`, 'About this comparison')}
   <div style="height:28px"></div></div>`;
}

/* ---------- Diane-only versions of screens that used to carry Maya's data ---------- */
function dProfile() {
  const d = S.dd, n = strengthCounts(), cw = Math.min(weekOf(clock()), SEED.weeks.length);
  const row = (icn, t, sub, to) => `<button class="it" style="width:100%;text-align:left" onclick="${to}"><div class="ic" style="color:var(--cy)">${icn}</div><div class="grow"><b style="font:700 15px var(--display)">${t}</b><div class="xs muted">${sub}</div></div>${I('chev', 16, 'var(--tx3)')}</button>`;
  return `${tbar('Profile', '', `<button class="iconbtn" onclick="openQR()" aria-label="Check in">${I('qr', 18)}</button>`)}
   <div class="pad" style="text-align:center;margin-top:4px"><div class="av" style="width:76px;height:76px;margin:0 auto;font-size:24px;background:var(--cyd);color:var(--cy);box-shadow:0 0 0 2px var(--cy)">D</div>
   <p class="h2" style="margin:12px 0 4px">Diane</p><div class="row" style="justify-content:center;gap:8px"><span class="pill" style="color:var(--cy)">Member</span><span class="pill">Strength with Elena</span></div></div>
   <div class="sec row" style="gap:10px"><div class="kpi"><div class="lbl">Strength</div><div class="v">${n.attended}<span class="dim" style="font-size:14px">/${n.due}</span></div><span class="xs dim">due attended</span></div><div class="kpi"><div class="lbl">Plan week</div><div class="v">${cw}<span class="dim" style="font-size:14px">/${SEED.weeks.length}</span></div><span class="xs dim">with Elena</span></div><div class="kpi"><div class="lbl">Visit notes</div><div class="v">${d.notes.length}</div><span class="xs dim">private</span></div></div>
   <div class="sec"><div class="card list" style="padding:2px 16px">${dianeProfileRows()}
    ${row(I('chart', 19), 'Progress', 'Strength consistency · confidence', "dnGo('progress')")}
    ${row(I('target', 19), 'Goals', D_GOALS.map(g => g.tag).join(' · '), "dnGo('goalsP')")}
    ${row(I('heart', 19), 'Health context', 'Baseline DXA · clinician guidance', "dnGo('diag')")}
    ${row(I('card', 19), 'Wallet & payments', 'Strength bundle', "dnGo('wallet')")}
    ${row(I('plan', 19), 'Plan updates', 'What changed, and why', "dnGo('changes')")}
    ${row(I('star', 19), 'Membership', 'Strength bundle · illustrative pricing', "dnGo('membership')")}
    ${row(I('link', 19), 'Connected apps', 'No wearable connected', "dnGo('integr')")}
    ${row(I('msg', 19), 'Connectors', 'Assistants, calendars, docs', "dnGo('connectors')")}</div>
   <button class="link" style="display:block;margin:20px auto 30px;color:var(--tx3)" onclick="startDiane()">Restart Diane’s demo</button></div>`;
}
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
   <p class="xs dim" style="margin:12px 2px 28px">Illustrative pricing for this demo. Plait shows the cost before anything is booked.</p></div>`;
}
function dWallet() {
  const b = M.budget;
  return `${tbar('Wallet', "dnRet('wallet','profile')")}<div class="pad"><div class="card"><span class="lbl">This month</span><p class="h2" style="margin:6px 0 2px">$${b.demo_bundle_monthly_usd}</p><p class="xs muted" style="margin:0">Strength bundle · added cost for moved sessions: $0</p></div>
   <span class="lbl dn-gaplbl">Charges</span><div class="card list" style="padding:2px 16px"><div class="it"><div class="grow"><b style="font:700 14px var(--display)">Strength bundle</b><div class="xs dim">Oct 1 · up to 8 coached sessions</div></div><span class="num sm">$${b.demo_bundle_monthly_usd}</span></div></div>
   <p class="xs dim" style="margin:12px 2px 28px">Illustrative pricing for this demo.</p></div>`;
}
function dIntegr() {
  return `${tbar('Connected apps', "dnRet('integr','profile')")}<div class="pad"><div class="card list" style="padding:2px 16px">${[['Apple Health', 'Sleep, steps, workouts', false], ['Oura', 'Sleep and readiness', false], ['DXA report', 'Uploaded Sep 18 · values you confirmed', true]].map(([a, b, on]) => `<div class="it"><div class="grow"><b style="font:700 15px var(--display)">${a}</b><div class="xs muted">${b}</div></div><span class="statusline" style="color:${on ? 'var(--good)' : 'var(--tx3)'}">${on ? I('check', 14) + ' Added' : 'Not connected'}</span></div>`).join('')}</div>
   <p class="xs dim" style="margin:12px 2px 28px">Plait shows wearable data only after you connect an app and agree to share it.</p></div>`;
}
// The bell: Diane's own notifications, generic on the lock screen.
export function dnInbox() {
  const d = S.dd, items = [];
  if (d.done.sunday) items.push(['msg', 'Plait', 'Your weekly check-in is ready.', 'Sun']);
  if (d.elenaReq) items.push(['check', 'Elena', d.elenaReq.status === 'ack' ? 'Got your note about equipment setup.' : 'Your request was sent.', 'Sun']);
  if (heroMoved()) items.push(['cal', 'Booking', `Strength with Elena moved to Friday at ${friTime()}.`, 'Wed']);
  openSheet(`<p class="h2" style="margin-bottom:12px">Notifications</p>${items.length ? `<div class="list">${items.map(([icn, a, b, t]) => `<div class="it"><div class="ic">${I(icn, 18)}</div><div class="grow"><b style="font:700 14px var(--display)">${a}</b><div class="xs muted">${b}</div></div><span class="xs dim">${t}</span></div>`).join('')}</div>` : '<p class="sm muted">Nothing new.</p>'}<button class="btn ghost" style="margin-top:14px" onclick="closeSheet()">Close</button>`);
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
  SCR.dchat = chat; SCR.dchat.after = () => { scrollThread(); S.dd.seen = S.dd.n; save(); };
  SCR.dcall = callScreen;
  SCR.dchange = change; SCR.dvisit = visit; SCR.dsummary = summary;
  SCR.dscore = strandsScreen;
  SCR.dassist = assistant; SCR.dlib = library; SCR.dlibc = libCollection; SCR.dmeno = menoHub; SCR.dexpect = expect;
  // Profile is Diane's own screen; the original stays for any non-demo use.
  const baseProfile = SCR.profile, profileAfter = SCR.profile.after;
  SCR.profile = () => (S.dd ? dProfile() : baseProfile());
  SCR.profile.after = profileAfter;
  [SCR.home, SCR.plan, SCR.progress, SCR.dchange, SCR.dvisit, SCR.dsummary, SCR.diag, SCR.dassist, SCR.dlib, SCR.dlibc, SCR.dmeno, SCR.dexpect, SCR.goalsP, SCR.changes, SCR.history, SCR.membership, SCR.wallet, SCR.integr, SCR.dscore].forEach(f => {
    const a = f.after; f.after = () => { a?.(); if (S.dd) { S.dd.seen = S.dd.n; S.dd.notes.forEach(n => { n.fresh = false; }); markMoveSeen(); markAttSeen(); markEffortSeen(); save(); } };
  });
  Object.assign(MAIN, { dchange: 'home', dvisit: 'profile', dsummary: 'profile', dassist: 'profile', dlib: 'profile', dlibc: 'profile', dmeno: 'home', dexpect: 'home', dscore: 'home' });
}
export function startDiane() {
  timers.forEach(clearTimeout); timers = [];
  install();
  closeSheet();
  resetState();
  loadMaya(); // seeds the shared club data (schedule, plan items) that Diane's screens build on; her identity replaces it below
  S.user = { ...S.user, first: M.name, last: '', email: 'diane@example.com', sex: 'Female' };
  S.why = M.quote; S.whyTags = []; S.charges = []; S.credits = 0; S.booked = []; S.logged = {};
  S.dd = fresh();
  seedThread();
  forget();
  syncToday();
  go('home');
  renderControls();
  save();
}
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
  S.dd = { ...fresh(), ...saved.dd, call: null, rec: false, busy: false, moving: false, justMoved: false };
  Object.assign(S, { day: saved.day ?? 0, cf: saved.cf ?? 'all', bookTab: saved.bookTab ?? 'move' });
  const d = S.dd;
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

// Shared with the QR check-in (diane-qr.js): one attendance record, one verification.
export { HERO, clock, codeState, friTime, heroMoved, heroTo, recordAttendance };

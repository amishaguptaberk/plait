import { I, PIL, PK } from '../lib/icons.js';
import { S } from '../lib/state.js';
import { esc, go, openSheet, rerender, tbar, toast } from '../lib/core.js';
import { ring } from '../lib/visuals.js';
import { CLASSTYPES, sched } from '../lib/data.js';
import { openClass } from './book.js';
import { SCR } from './registry.js';

/* ---------- PLAIT profile: who she is, how each strand is going, this week, and her support ----------
   Bevel-style: one row of strand rings carries the headline numbers; everything below adds something new.
   Data comes from a fixture so the dev-only switch can show the worst case and the empty state. */

const DEMO = {
  name: 'Amisha',
  meta: { age: 21, gender: 'Female', location: 'Texas' },
  goal: 'Build a consistent routine and feel stronger.',
  focus: ['mind', 'maint'],
  strands: {
    move: { value: 2, of: 3, unit: 'session', window: 'This week' },
    mend: { value: 3.4, of: 5, unit: 'rested', scale: true, window: 'Past 7 days' },
    mind: { value: 3.0, of: 5, unit: 'manageable', scale: true, window: 'Past 7 days', checkins: [['Wed 2 Dec', 3], ['Thu 3 Dec', null], ['Fri 4 Dec', 3]] },
    maint: { value: 4, of: 5, unit: 'day', window: 'Evening stretch, this week' },
  },
  week: {
    range: 'Sat 28 Nov – Fri 4 Dec',
    days: [['Sat', { move: 18 }], ['Sun', {}], ['Mon', { move: 25, mind: 8, maint: 10 }], ['Tue', { mend: 10 }],
      ['Wed', { maint: 20, mend: 10 }], ['Thu', null], ['Fri', { maint: 10, mind: 8, move: 2 }]],
  },
  suggestions: [
    { title: 'Strength basics, small group', meta: ['60 min', 'Dumbbells', 'Strength Room', 'Included'], why: 'Builds toward your Move target of 3 sessions with a coach on hand for new lifts.', classType: 'strength' },
    { title: 'Flow · Mobility', meta: ['45 min', 'Stillness Room', 'Included'], why: 'A lighter Mend session for a long week, and it counts toward your routine.', classType: 'mobility' },
    { title: 'Flow · Breathwork', meta: ['30 min', 'Stillness Room', 'Included'], why: 'Supports your Mind focus: short, guided and easy to fit in.', classType: 'breath' },
  ],
  support: ['Individual guidance for unfamiliar strength exercises.', 'Explain it clearly, then cheer me on.'],
  weaver: { name: 'Diane Okafor', note: 'Keep Saturday light if interviews run long.', reviewed: '2 Dec' },
  sources: { connected: 1, total: 3 },
};

// Realistic worst case: long names and places, a long goal, missing values, counts of exactly 1, big totals.
const WORST = {
  name: 'Aleksandra Wiśniewska-Kowalczyk',
  meta: { age: null, gender: 'Prefer not to say', location: 'Saint-Jean-sur-Richelieu, Québec' },
  goal: 'Get back to running half marathons after my knee surgery without flaring it up again, sleep through the night, and stop skipping meals on long shift weeks at the hospital.',
  focus: [],
  strands: {
    move: { value: 0, of: 1, unit: 'session', window: 'This week' },
    mend: { value: null, of: 5, unit: 'rested', scale: true, window: 'Past 7 days' },
    mind: { value: 5, of: 5, unit: 'manageable', scale: true, window: 'Past 7 days', checkins: [['Mon 30 Nov', null], ['Tue 1 Dec', null], ['Wed 2 Dec', 5]] },
    maint: { value: 7, of: 7, unit: 'day', window: 'Protein at every meal, this week' },
  },
  week: {
    range: 'Sat 28 Nov – Fri 4 Dec',
    days: [['Sat', { move: 245, mend: 60 }], ['Sun', null], ['Mon', null], ['Tue', { mind: 1 }], ['Wed', null], ['Thu', { maint: 180 }], ['Fri', null]],
  },
  suggestions: [
    { title: 'Return-to-run progression with a physiotherapist, small group (knee-friendly)', meta: ['75 min', 'Treadmill + resistance bands', 'Recovery studio, level 2', '$1,250'], why: 'Your Weaver flagged a knee history, so this starts below your old training load and builds back over six weeks with a physiotherapist present at every session.', classType: 'mobility' },
  ],
  support: [],
  weaver: null,
  sources: { connected: 0, total: 3 },
};

// First day: nothing recorded yet.
const EMPTY = {
  name: 'Jo', meta: {}, goal: '', focus: [],
  strands: Object.fromEntries(PK.map(k => [k, { value: null, of: k === 'move' ? 3 : 5, unit: k === 'move' ? 'session' : k === 'maint' ? 'day' : k === 'mend' ? 'rested' : 'manageable', scale: k === 'mend' || k === 'mind', window: 'This week' }])),
  week: { range: 'This week', days: [] },
  suggestions: [], support: [], weaver: null, sources: { connected: 0, total: 3 },
};

const FIXTURES = { demo: DEMO, worst: WORST, empty: EMPTY };
const DEV = import.meta.env.DEV;
function dataset() {
  const pick = DEV ? new URLSearchParams(location.search).get('data') : null;
  if (pick && FIXTURES[pick]) return FIXTURES[pick];
  return { ...DEMO, name: S.user?.first || DEMO.name };
}

/* ---------- formatting ---------- */
const nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
const plural = (n, one, many = one + 's') => (new Intl.PluralRules('en-US').select(n) === 'one' ? one : many);
function initials(name) {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  const seg = new Intl.Segmenter('en', { granularity: 'grapheme' });
  const first = w => [...seg.segment(w)][0]?.segment || '';
  return (first(words[0]) + (words.length > 1 ? first(words[words.length - 1]) : '')).toUpperCase();
}
function strandLine(st) {
  if (st.value === null || st.value === undefined) return 'Not recorded yet';
  if (st.scale) return `${nf.format(st.value)} / ${st.of} ${st.unit}`;
  return `${nf.format(st.value)} of ${st.of} ${plural(st.of, st.unit)}`;
}
const pct = st => (st.value === null || st.value === undefined ? 0 : Math.round((st.value / st.of) * 100));
const minutes = d => (d ? Object.values(d).reduce((a, b) => a + b, 0) : 0);

/* ---------- sections ---------- */
function header(p) {
  const meta = [p.meta?.age, p.meta?.gender, p.meta?.location].filter(v => v !== null && v !== undefined && v !== '');
  return `<div class="pad mp-head">
    <div class="av mp-av" aria-hidden="true">${esc(initials(p.name)) || I('user', 22)}</div>
    <div class="mp-id"><p class="mp-name">${esc(p.name)}</p>${meta.length ? `<p class="sm muted mp-meta">${meta.map(esc).join(' · ')}</p>` : ''}</div>
  </div>
  ${p.goal ? `<button class="mp-goal" aria-expanded="false" onclick="const o=this.classList.toggle('open');this.setAttribute('aria-expanded',o)">“${esc(p.goal)}”</button>` : `<button class="pad link mp-goal-empty" onclick="toast('Add your why in Goals')">+ Add what you're working toward</button>`}`;
}

function rings(p) {
  return `<div class="sec"><div class="mp-rings" role="list">${PK.map(k => {
    const st = p.strands[k], focus = p.focus.includes(k), none = st.value === null || st.value === undefined;
    const inner = `<b class="num mp-ring-v">${none ? '–' : nf.format(st.value)}</b>`;
    return `<button class="mp-ring" role="listitem" onclick="openStrandDetail('${k}')" aria-label="${PIL[k].name}${focus ? ', focus' : ''}: ${esc(strandLine(st))}, ${esc(st.window)}">
      ${ring(pct(st), 68, PIL[k].c, inner)}
      <span class="mp-ring-name">${PIL[k].name}${focus ? '<i class="mp-focus" aria-hidden="true"></i>' : ''}</span>
      <span class="xs muted mp-ring-sub">${esc(none ? 'No data' : st.scale ? `of ${st.of}` : `of ${st.of}`)}</span>
    </button>`;
  }).join('')}</div>
  ${p.focus.length ? `<p class="xs muted mp-legend"><i class="mp-focus" aria-hidden="true"></i> Your focus this block</p>` : ''}</div>`;
}

function week(p) {
  const days = p.week.days;
  const total = days.reduce((a, [, d]) => a + minutes(d), 0);
  const head = `<div class="lbl">Recorded activity</div>`;
  if (!days.length || !total) return `<div class="sec">${head}<div class="card" style="margin-top:10px"><p class="sm muted" style="margin:0">Nothing recorded yet. Activity from classes, check-ins and connected apps shows up here.</p></div></div>`;
  const max = Math.max(...days.map(([, d]) => minutes(d)));
  const byStrand = PK.map(k => [k, days.reduce((a, [, d]) => a + (d?.[k] || 0), 0)]);
  return `<div class="sec">${head}<div class="card" style="margin-top:10px">
    <div class="mp-total"><span class="mp-metric">${nf.format(total)}</span><span class="sm muted"> ${plural(total, 'min', 'min')}</span></div>
    <p class="xs muted" style="margin:2px 0 14px">${esc(p.week.range)}</p>
    <div class="mp-chart" role="img" aria-label="Minutes by day: ${days.map(([n, d]) => `${n} ${d ? minutes(d) : 'not recorded'}`).join(', ')}">${days.map(([n, d]) => {
      const m = minutes(d);
      return `<div class="mp-col"><div class="mp-stack" style="height:${m ? Math.max(3, Math.round((m / max) * 96)) : 0}px">${PK.filter(k => d?.[k]).map(k => `<i style="flex:${d[k]};background:${PIL[k].c}"></i>`).join('')}</div><span class="mp-day">${n}</span><span class="mp-mins num">${d === null ? '–' : nf.format(m)}</span></div>`;
    }).join('')}</div>
    <div class="mp-legend-row">${byStrand.map(([k, m]) => `<span class="mp-key"><i style="background:${PIL[k].c}"></i>${PIL[k].name} <b class="num">${nf.format(m)}</b></span>`).join('')}</div>
  </div></div>`;
}

let sugIndex = 0;
const currentSuggestion = p => (p.suggestions?.length ? p.suggestions[sugIndex % p.suggestions.length] : null);
function suggestion(p) {
  const s = currentSuggestion(p);
  if (!s) return '';
  const more = p.suggestions.length > 1;
  return `<div class="sec"><div class="lbl">Suggested next</div><div class="card" style="margin-top:10px">
    <b class="mp-sug">${esc(s.title)}</b><p class="xs muted" style="margin:4px 0 12px">${s.meta.map(esc).join(' · ')}</p>
    <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn sm" onclick="previewSuggestion()">Preview</button>${more ? `<button class="btn sm ghost" onclick="nextSuggestion()">Choose another</button>` : ''}</div>
  </div></div>`;
}
// Preview stays on the profile: a sheet with the session, why it fits, and a way to book the real class.
export function previewSuggestion() {
  const s = currentSuggestion(dataset());
  if (!s) return;
  const ct = CLASSTYPES[s.classType];
  openSheet(`${ct ? `<div class="row" style="gap:8px"><span class="dot" style="background:${PIL[ct.p].c}"></span><span class="xs muted">${PIL[ct.p].name}</span></div>` : ''}
    <p class="h1 mp-sheet-title" style="margin:10px 0 4px">${esc(s.title)}</p><p class="sm muted" style="margin:0 0 16px">${s.meta.map(esc).join(' · ')}</p>
    <div class="card"><div class="lbl" style="margin-bottom:6px">Why it's suggested</div><p class="sm" style="margin:0">${esc(s.why)}</p></div>
    <button class="btn" style="margin-top:18px" onclick="bookSuggestion()">${ct ? `Book a ${esc(ct.name)} class` : 'See the schedule'}</button>
    <p class="xs dim" style="text-align:center;margin-top:10px">You confirm the time before anything is booked.</p>`);
}
// Opens the next class of that type that still has room; falls back to the schedule on that strand.
export function bookSuggestion() {
  const s = currentSuggestion(dataset()), ct = s && CLASSTYPES[s.classType];
  for (let off = 0; ct && off < 7; off++) {
    const c = sched(off).find(x => x.k === s.classType && x.cap - x.taken > 0);
    if (c) { openClass(c.id); return; }
  }
  if (ct) S.bookTab = ct.p;
  go('book');
}
export function nextSuggestion() {
  sugIndex += 1;
  rerender();
}

function support(p) {
  const body = p.support.length
    ? p.support.map(t => `<div class="it"><div class="grow sm">${esc(t)}</div></div>`).join('')
    : `<div class="it"><div class="grow sm muted">Not set yet. Tell your Weaver how you like to be coached.</div></div>`;
  return `<div class="sec"><div class="lbl">How you like support</div><div class="card list" style="padding:2px 16px;margin-top:10px">${body}</div></div>`;
}

function weaver(p) {
  const w = p.weaver;
  const body = w
    ? `<div class="row" style="gap:12px;align-items:flex-start"><div class="av" aria-hidden="true">${esc(initials(w.name))}</div><div class="grow" style="min-width:0"><b style="font:700 15px var(--display)">${esc(w.name)}</b><div class="xs muted">Your Weaver · reviewed ${esc(w.reviewed)}</div>${w.note ? `<p class="sm" style="margin:8px 0 0">“${esc(w.note)}”</p>` : ''}</div></div>
       <button class="btn sm ghost" style="margin-top:12px" onclick="toast('Message sent to ${esc(w.name).replace(/'/g, '&#39;')}')">Message ${esc(w.name.split(' ')[0])}</button>`
    : `<p class="sm muted" style="margin:0">No Weaver assigned yet. Member Services will pair you with one.</p>`;
  return `<div class="sec"><div class="lbl">Your Weaver</div><div class="card" style="margin-top:10px">${body}</div></div>`;
}

function links(p) {
  const rows = [
    ['link', 'Connected apps', `${p.sources.connected} of ${p.sources.total} connected`, "go('integr')"],
    ['heart', 'Cycle & symptoms', 'Private to you', "toast('Cycle tracking is a preview')"],
  ];
  return `<div class="sec" style="margin-bottom:30px"><div class="card list" style="padding:2px 16px">${rows.map(([ic, t, d, on]) => `<button class="it" style="width:100%;text-align:left" onclick="${on}"><div class="ic" style="color:var(--cy)">${I(ic, 19)}</div><div class="grow"><b style="font:700 15px var(--display)">${t}</b><div class="xs muted">${esc(d)}</div></div>${I('chev', 16, 'var(--tx3)')}</button>`).join('')}</div></div>`;
}

export function openStrandDetail(k) {
  const p = dataset(), st = p.strands[k], focus = p.focus.includes(k);
  const checkins = st.checkins?.length
    ? `<div class="lbl" style="margin:16px 0 4px">Last ${st.checkins.length} ${plural(st.checkins.length, 'check-in')}</div><div class="list">${st.checkins.map(([d, v]) => `<div class="it"><div class="grow sm">${esc(d)}</div><span class="num sm">${v === null ? '<span class="muted">Not recorded</span>' : `${nf.format(v)} of ${st.of}`}</span></div>`).join('')}</div>`
    : '';
  openSheet(`<p class="h2" style="margin-bottom:2px">${PIL[k].name}${focus ? ' · focus' : ''}</p><p class="sm muted" style="margin:0 0 14px">${PIL[k].sub}</p>
    <div class="mp-total"><span class="mp-metric">${st.value === null || st.value === undefined ? '–' : nf.format(st.value)}</span><span class="sm muted"> ${esc(strandLine(st).replace(/^[\d.,]+\s*/, ''))}</span></div>
    <p class="xs muted" style="margin:2px 0 0">${esc(st.window)}</p>${checkins}`);
}

SCR.progress = () => {
  const p = dataset();
  return `${tbar('PLAIT profile', "go('profile')")}${header(p)}${rings(p)}${week(p)}${suggestion(p)}${support(p)}${weaver(p)}${links(p)}${DEV ? devSwitch() : ''}`;
};

/* ---------- dev-only data switch (never in production builds) ---------- */
function devSwitch() {
  const cur = new URLSearchParams(location.search).get('data') || 'demo';
  return `<div class="mp-dev" role="group" aria-label="Profile data">${[['demo', 'Demo data'], ['worst', 'Worst case'], ['empty', 'Empty']].map(([id, t]) => `<button class="${cur === id ? 'on' : ''}" onclick="setProfileData('${id}')">${t}</button>`).join('')}</div>`;
}
export function setProfileData(id) {
  const u = new URL(location.href);
  if (id === 'demo') u.searchParams.delete('data'); else u.searchParams.set('data', id);
  history.replaceState(null, '', u);
  rerender();
}

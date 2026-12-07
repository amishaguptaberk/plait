/* ---------- My Journey (Plan) ----------
 * Where Diane is headed, what she has earned, and what happened when. Top: the next event
 * and the next check-in. Then milestone cards: earned ones carry their date and a strand
 * accent; ones still ahead keep a quiet glow and say what would earn them. Then the dated
 * history, newest first, filterable by strand with All as the default. Every row opens the
 * record it came from. All data comes from dnJourney(), the same records the rest reads.
 */
import './diane-journey.css';
import { I, PIL } from '../lib/icons.js';
import { S } from '../lib/state.js';
import { esc, rerender, tbar, view } from '../lib/core.js';
import { SCR } from './registry.js';
import { save } from './diane.js';

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const t12 = t => t.toLocaleTimeString('en-US', { hour: 'numeric', minute: t.getMinutes() ? '2-digit' : undefined });
const day = t => `${DOW[t.getDay()]}, ${MON[t.getMonth()]} ${t.getDate()}`;
const FILTERS = [['all', 'All'], ['move', 'Move'], ['mend', 'Mend'], ['mind', 'Mind'], ['maint', 'Maintain']];

export function journeyEntry() {
  if (!S.dd || S.dd.member === 'leah') return '';
  const j = window.dnJourney(), earned = j.ms.filter(m => m.earned).length;
  return `<button class="pj-entry" onclick="pjOpen()"><span class="pj-entry-ic" aria-hidden="true">${I('star', 18)}</span>
    <span class="grow"><b>My Journey</b><span class="xs muted">${earned} milestone${earned === 1 ? '' : 's'} · next ${j.next ? `${esc(j.next.title)}, ${day(j.next.at)}` : 'nothing booked'}</span></span>${I('chev', 16, 'var(--tx3)')}</button>`;
}
export function pjOpen() { window.dnGo('djourney'); view().scrollTop = 0; }
export function pjFilter(k) { S.dd.pjf = k; rerender(); }

function journey() {
  const d = S.dd, j = window.dnJourney(), f = d.pjf || 'all', seen = d.pjSeen || [];
  const n = j.next, c = j.checkin;
  const up = `<div class="pj-up">
    <button class="card pj-next" onclick="${n ? (n.kind === 'visit' ? 'dnAppt()' : `dnBooking('${n.id}')`) : "go('book')"}">
      <span class="lbl">Up next</span>
      ${n ? `<b class="pj-nt">${esc(n.title)}</b><span class="sm">${day(n.at)} · ${t12(n.at)}</span><span class="pill pj-st" style="--c:${PIL[n.kind === 'visit' ? 'mend' : 'move'].c}">${esc(n.status)}</span>` : '<b class="pj-nt">Nothing booked</b><span class="sm muted">Find a session</span>'}
    </button>
    <button class="card pj-next" onclick="dnGo('dassist')">
      <span class="lbl">Check-in</span>
      ${!c ? '<b class="pj-nt">Not set up</b><span class="sm muted">Ask Plait to check in weekly</span>' : c.paused ? '<b class="pj-nt">Paused</b><span class="sm muted">Resume anytime</span>' : `<b class="pj-nt">Sunday with Plait</b><span class="sm">${day(c.at)} · ${t12(c.at)}</span>`}
    </button></div>`;
  const cards = j.ms.map(m => {
    const fresh = m.earned && !seen.includes(m.id);
    return `<div class="pj-ms ${m.earned ? 'earned' : 'ahead'}${fresh ? ' fresh' : ''}" style="--c:${PIL[m.k].c}" role="listitem">
      <span class="pj-msic">${I(m.earned ? 'check' : m.k, 16)}</span>
      <b>${esc(m.title)}</b><span class="xs">${esc(m.sub)}</span>
      <span class="pj-msd">${m.earned && m.at ? day(m.at) : 'Ahead'}</span></div>`;
  }).join('');
  const rows = j.hist.filter(h => f === 'all' || h.k === f);
  const hist = rows.length ? rows.map(h => `<button class="pj-row" onclick="${h.go}"><span class="pj-dot" style="--c:${PIL[h.k].c}"></span><span class="grow"><b>${esc(h.title)}</b><span class="xs muted">${esc(h.sub)}</span></span><span class="xs muted pj-when">${MON[h.at.getMonth()]} ${h.at.getDate()}</span></button>`).join('')
    : `<p class="sm muted" style="margin:12px 4px">Nothing in ${PIL[f]?.name || 'this strand'} yet.</p>`;
  // An earned milestone glows once the first time it shows; after that it simply shows.
  setTimeout(() => { if (!S.dd) return; S.dd.pjSeen = [...new Set([...(S.dd.pjSeen || []), ...j.ms.filter(m => m.earned).map(m => m.id)])]; save(); }, 1200);
  return `${tbar('My Journey', "dnRet('djourney','plan')")}<div class="pad pj">
    ${up}
    <div class="between pj-h"><span class="lbl">Milestones</span><span class="xs muted">${j.ms.filter(m => m.earned).length} of ${j.ms.length}</span></div>
    <div class="pj-mss" role="list">${cards}</div>
    <div class="between pj-h"><span class="lbl">History</span></div>
    <div class="seg pj-filter" role="group" aria-label="Filter history">${FILTERS.map(([k, t]) => `<button class="${f === k ? 'on' : ''}" aria-pressed="${f === k}" onclick="pjFilter('${k}')">${t}</button>`).join('')}</div>
    <div class="card pj-hist">${hist}</div>
    ${d.phase === 'w8' ? `<button class="btn ghost" style="margin:14px 0 28px" onclick="dnMemoOpen()">Open my Plait Memo</button>` : '<div style="height:28px"></div>'}
  </div>`;
}
SCR.djourney = journey;

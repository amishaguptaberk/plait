/* ---------- Diane demo: Find a session (Book) and screen-aware openers ----------
 * Book's header opens the same Plait thread, carrying what Diane was looking at: the strand,
 * the day, the filter, and an open service. One context chip, then an opener for that
 * screen with a few suggestions. Answers come from the records that hold them:
 *   cost      → the service's pay rule (svPay), her credit balance, the drop-in price
 *   DEXA      → the club's body-composition service, kept apart from her clinical DXA
 *   times     → the club schedule (slots / sched) for the selected day
 * Nothing is booked until Diane confirms the session, time and cost on the card.
 */
import { I, PIL } from '../lib/icons.js';
import { S } from '../lib/state.js';
import { CLASSTYPES, SERVICES, dayDate, sched, slots, svPay } from '../lib/data.js';
import { clock, dnPush, refresh, save } from './diane.js';

const FILTER = { all: 'All classes', strength: 'Strength', engine: 'Cardio', flow: 'Flow' };
const OPENER = {
  maint: 'Looking at Maintain? I can help you compare nutrition and lifestyle coaching, check what’s included, or find a time.',
  move: 'Looking at Move? I can help you find a strength class, check what’s included in your plan, or check in to a session.',
  mend: 'Looking at Mend? I can help you compare recovery services, check what’s included, or find a time.',
  mind: 'Looking at Mind? I can help you find a breathwork class, check what’s included, or find a time.',
};
const QUICK = {
  maint: [['cost', 'What does nutrition coaching cost?'], ['dexa', 'What’s the DEXA body composition scan?'], ['svc:life', 'Find a time for lifestyle coaching']],
  move: [['incl', 'What’s included in my plan?'], ['checkin', 'How do I check in?'], ['class:strength', 'Find a strength class']],
  mend: [['incl', 'What’s included in my plan?'], ['svc:compress', 'Find a time for compression']],
  mind: [['incl', 'What’s included in my plan?'], ['class:breath', 'Find a breathwork class']],
};
const dayLabel = off => dayDate(off).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const at = (off, t) => { const [hm, ap] = t.split(' '), [h, m] = hm.split(':').map(Number), d = dayDate(off); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), (h % 12) + (ap === 'PM' ? 12 : 0), m || 0); };
const svc = id => SERVICES.find(s => s.id === id);

export function dnFindSession(sid) {
  if (S.dd) S.dd.guideCtx = true;
  const d = S.dd; if (!d) return;
  const k = sid ? svc(sid).p : S.bookTab || 'move', off = S.day || 0, open = sid ? svc(sid) : null;
  const label = `Booking · ${PIL[k].name}${open ? ` · ${open.name}` : ''}${k === 'move' && !open ? ` · ${dayLabel(off)} · ${FILTER[S.cf] || 'All classes'}` : ''}`;
  d.findCtx = { k, off, cf: S.cf, sid: open?.id || null };
  const last = [...d.msgs].reverse().find(m => m.t === 'ctx');
  if (!last || last.text !== label) {
    dnPush({ t: 'ctx', text: label });
    dnPush({ t: 'msg', who: 'plait', text: open ? `Looking at ${open.name}? I can check what it costs you, or find a time.` : OPENER[k], quick: open ? [['cost:' + open.id, `What does ${open.name.toLowerCase()} cost?`], ['svc:' + open.id, 'Find a time']] : QUICK[k] });
  }
  window.closeSheet?.();
  window.dnOpenChat('book');
}

/* ---------- answers ---------- */
function costLine(s) {
  const p = svPay(s), cr = S.credits || 0;
  if (!p.c) return `${s.name} is ${p.label.toLowerCase()}${p.sub ? ` (${p.sub})` : ''}. No added charge.`;
  return `${s.name} is ${p.c} credits a session. You have ${cr} credit${cr === 1 ? '' : 's'}${cr < p.c ? ', so you’d need a credit pack first' : ''}. The drop-in price is $${s.walk}. Your Strength bundle covers coached strength with Elena, not this.`;
}
function offerService(s, off) {
  const now = clock(), times = slots(off).filter(t => at(off, t) > now && at(off, t).getHours() >= 12);
  if (!times.length) return { text: `The club schedule has no afternoon times for ${s.name.toLowerCase()} on ${dayLabel(off)}.` };
  const p = svPay(s), when = at(off, times[0]);
  return { text: `${s.name} has ${times[0]} on ${dayLabel(off)}, from the club schedule.`, offer: { kind: 'service', id: s.id, at: when.toISOString(), title: s.name, dur: s.dur, strand: s.p, cost: p.c ? `${p.c} credits` : p.label, ok: p.ok, src: 'Club schedule' } };
}
function offerClass(type, from) {
  const now = clock();
  let off = from, list = [];
  const pm = S.dd.intake?.avail?.afternoon; // the times Diane said work, from her intake
  for (; off < from + 5 && !list.length; off++) list = sched(off).filter(c => c.k === type && at(off, c.time) > now && c.cap - c.taken > 0 && (!pm || at(off, c.time).getHours() >= 12));
  off--;
  if (!list.length) return { text: `No open ${CLASSTYPES[type].name.toLowerCase()} classes in the next few days of the club schedule.` };
  const c = list[0], ct = CLASSTYPES[type];
  return { text: `${ct.name} at ${c.time} on ${dayLabel(off)} with ${c.coach}, ${c.cap - c.taken} spots open${pm ? ', in the afternoon as you asked' : ''}.`, offer: { kind: 'class', id: c.id, at: at(off, c.time).toISOString(), title: ct.name, dur: ct.dur, strand: ct.p, cost: 'Included in your membership', ok: true, src: 'Club schedule' } };
}
function answer(key) {
  const ctx = S.dd.findCtx || { off: 0 }, off = ctx.off ?? 0;
  if (key === 'cost') { const n = svc('nutri'); return { text: costLine(n), links: [['card', 'Service · Nutrition coaching', "openService('nutri')"], ['star', 'Your membership', "dnGo('membership')"]] }; }
  if (key.startsWith('cost:')) { const s = svc(key.slice(5)); return { text: costLine(s), links: [['card', `Service · ${s.name}`, `openService('${s.id}')`]] }; }
  if (key === 'dexa') {
    const s = svc('dexa'), p = svPay(s);
    return { text: `The club’s DEXA body composition scan measures body fat and lean mass. It’s ${s.d.toLowerCase()}; otherwise ${p.c} credits. It’s separate from the clinical DXA bone-density report your clinician ordered, which stays in Goals & health.`, links: [['card', 'Club service · DEXA', "openService('dexa')"], ['doc', 'Your clinical DXA · Sep 18', "dnDiag('dn-dxa')"]] };
  }
  if (key === 'incl') return { text: 'Your Strength bundle is $120 a month and covers up to 8 coached 30-minute sessions with Elena. Group classes are included in your membership. Recovery and coaching services use credits unless marked included.', links: [['star', 'Your membership', "dnGo('membership')"]] };
  if (key === 'checkin') {
    const ok = window.dnCheckinable?.() || [];
    if (ok.length) { setTimeout(() => window.openCheckin(ok[0]), 350); return { text: `Enter the code Elena shows you after your session. Here’s the check-in for ${window.dnSessionLine(ok[0]).replace('Strength with Elena · ', '')}.` }; }
    return { text: 'Check-in opens after your session ends. Elena shows a six-digit code; you enter it from Book, or scan her QR from Home.' };
  }
  if (key.startsWith('svc:')) return offerService(svc(key.slice(4)), off || 1);
  if (key.startsWith('class:')) return offerClass(key.slice(6), off);
  return { text: 'I can help with that in the conversation.' };
}
export function dnQuick(id, key) {
  const d = S.dd, m = d.msgs.find(x => x.id === id); if (!m || (m.used || []).includes(key) || d.pending) return;
  m.used = [...(m.used || []), key];
  dnPush({ t: 'msg', who: 'diane', text: m.quick.find(q => q[0] === key)[1] });
  const r = m.whyKind ? window.whyAnswer(key) : answer(key);
  dnPush({ t: 'msg', who: 'plait', text: r.text, links: r.links, actions2: r.actions });
  if (r.offer) dnPush({ t: 'offer', ...r.offer, status: 'offered' });
  refresh();
}

/* ---------- the offer: session, time and cost before anything is booked ---------- */
export function dnOfferCard(m, anim) {
  const t = new Date(m.at), when = `${t.toLocaleDateString('en-US', { weekday: 'long' })} at ${t.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
  if (m.status === 'booked') return `<button class="dn-rcpt${anim}" onclick="dnOpenPlanDay('${m.at}')"><span class="dn-rcpt-ic">${I('check', 14)}</span><span class="grow"><b>Woven into your week.</b><span>${m.title} · ${when}</span><span class="dn-rcpt-go">View my Plait</span></span></button>`;
  return `<div class="dn-card dn-prop${anim}"><span class="lbl">${PIL[m.strand].name} · ${m.src}</span><b class="dn-t">${m.title}</b><div class="xs muted">${when} · ${m.dur} min · ${m.cost}</div>
    <button class="link dn-why" id="why-offer-${m.id}" onclick="dnWhy('offer','${m.id}')">Why this session?</button>
    ${m.ok ? `<button class="btn" data-k="offer-${m.id}" onclick="dnOfferBook(${m.id})">Book · ${m.cost}</button>` : `<p class="xs dn-err" style="margin:8px 0 0">Not enough credits. Nothing was booked.</p><button class="btn ghost" onclick="openService('${m.id}')">Buy a credit pack</button>`}</div>`;
}
export function dnOfferBook(id) {
  const d = S.dd, m = d.msgs.find(x => x.id === id); if (!m || m.status !== 'offered' || !m.ok) return;
  m.status = 'booked';
  d.extra = [...(d.extra || []), { title: m.title, at: m.at, minutes: m.dur, strand: m.strand }];
  if (m.kind === 'class') S.booked = [{ id: m.id, name: m.title, time: new Date(m.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }), when: 'Booked with Plait', where: 'Club schedule', p: m.strand }, ...(S.booked || [])];
  save(); refresh();
}

/* ---------- Why this? ----------
 * A quiet link on recommendations Plait made (a featured session, a plan item, a picked
 * resource). It opens the shared Plait thread with that item in context and a one- or
 * two-sentence explanation built only from records that exist, each with a source chip.
 * Diane can ask a follow-up. Changing a preference is offered, never applied, until she
 * approves; bookings stay as they are. Back returns to the exact card she came from.
 */
import { S } from '../lib/state.js';
import { dnPush, refresh, save } from './diane.js';

const listenMsg = () => S.dd.msgs.find(m => m.who === 'diane' && /listen to this week/i.test(m.text || ''));
function explain(kind, ref) {
  const d = S.dd, x = d.intake, chips = [], parts = [];
  if (kind === 'session' || kind === 'plan') {
    const s = window.dnSessions?.().find(y => y.id === ref);
    const when = s ? `${s.at.toLocaleDateString('en-US', { weekday: 'long' })} at ${s.at.toLocaleTimeString('en-US', { hour: 'numeric', minute: s.at.getMinutes() ? '2-digit' : undefined })}` : 'this time';
    if (x?.avail?.afternoon) { parts.push(`You told me afternoons work, and ${when} is Elena’s afternoon opening that fits around your Pilates.`); chips.push(['user', 'Your intake answer', "dnIntakeSource('a-when')"]); }
    else parts.push(`${when[0].toUpperCase() + when.slice(1)} is Elena’s opening that fits your calendar.`);
    chips.push(['cal', 'Elena’s schedule', "dnRecord('elena')"]);
    if (x?.recap?.some(r => r.id === 'setup')) { parts.push('She starts with the equipment walkthrough you asked for.'); }
    // One request status, shared with Weaver, Messages and the Memo.
    const r = d.elenaReq;
    if (r) { parts.push(r.status === 'ack' ? 'Elena replied to your setup request.' : 'You’ve asked Elena to start with setup; she hasn’t replied yet.'); chips.push(['msg', r.status === 'ack' ? 'Elena’s reply' : 'Your request', `dnElena(${r.status === 'ack' ? r.reply : r.msg})`]); }
    return { label: kind === 'plan' ? 'Why it’s in my Plait' : 'Why this session', title: `Strength with Elena${s ? ` · ${s.at.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}` : ''}`, text: parts.join(' '), chips,
      quick: [['why-strength', 'Why strength at all?'], ...(!r ? [['ask-elena', 'Ask Elena to start with setup']] : []), ['pref-morning', 'Mornings would work better'], ['ok', 'Got it']] };
  }
  if (kind === 'pick') {
    const ask = listenMsg(), notes = (window.dnSleepEntries?.() || []).length;
    if (ask) { parts.push('You asked for something to listen to this week, so I linked it to Monday’s Pilates.'); chips.push(['msg', 'Your request', "dnScrollTo('" + ask.id + "')"]); }
    else parts.push('I linked it to Monday’s Pilates as something to listen to that day.');
    if (notes) { parts.push('It covers waking up at night, which you’ve mentioned in your check-ins.'); chips.push(['user', 'Tuesday check-in', `dnSleepNote('${new Date(2026, 9, 20, 17, 0).toISOString()}')`]); }
    chips.push(['cal', 'Monday Pilates', "dnRecord('pilates')"]);
    return { label: 'Why this pick', title: 'Stanford Medicine episode', text: parts.join(' '), chips, quick: [['ok', 'Got it']] };
  }
  if (kind === 'offer') {
    const m = d.msgs.find(y => y.id === +ref); if (!m) return null;
    const pm = x?.avail?.afternoon;
    parts.push(`I picked it because it’s the first open ${m.title.toLowerCase()} in the club schedule${pm ? ', in the afternoon as you asked' : ''}.`);
    chips.push(['cal', 'Club schedule', "go('book')"]); if (pm) chips.push(['user', 'Your intake answer', "dnIntakeSource('a-when')"]);
    return { label: 'Why this session', title: m.title, text: parts.join(' '), chips, quick: [['ok', 'Got it']] };
  }
  return null;
}
// Opens the thread with the item in context. Remembers the card so Back lands on it.
export function dnWhy(kind, ref) {
  const d = S.dd, e = explain(kind, ref);
  d.whyCard = { screen: S.screen, id: `${kind}-${ref}` };
  d.guideCtx = kind === 'session' || kind === 'plan';
  if (!e || !e.text) { dnPush({ t: 'ctx', text: 'Why this?' }); dnPush({ t: 'msg', who: 'plait', text: 'I don’t have the record behind this anymore, so I can’t explain it fully.' }); window.dnOpenChat(S.screen); return; }
  // Explain again when the facts changed (say, Elena replied), not only when the item changed.
  const ctx = `${e.label} · ${e.title}`, last = [...d.msgs].reverse().find(m => m.t === 'ctx'), lastWhy = [...d.msgs].reverse().find(m => m.whyKind);
  if (!last || last.text !== ctx || lastWhy?.text !== e.text) { dnPush({ t: 'ctx', text: ctx }); dnPush({ t: 'msg', who: 'plait', text: e.text, links: e.chips, quick: e.quick, whyKind: kind }); }
  window.dnOpenChat(S.screen);
}
export function whyAnswer(key) {
  const d = S.dd;
  if (key === 'why-strength') return { text: 'Your clinician recommended supervised strength training after your bone-density scan. That note is in your private records.', links: [['doc', 'Clinician recommendation', "dnDiag('dn-clin')"], ['doc', 'Baseline DXA · Sep 18', "dnRecOpen('rec-dxa')"]] };
  if (key === 'ask-elena') { if (!d.elenaReq) setTimeout(() => window.dnAskElena(true), 350); return { text: 'I’ll send Elena your request to start with the equipment setup. You’ll see when she replies.' }; }
  if (key === 'pref-morning') return { text: 'Want me to save mornings as your preference and look again? Your booking stays as it is until you say yes.', actions: [['Save and look again', 'dnWhyPref(true)'], ['Keep afternoons', 'dnWhyPref(false)']] };
  return { text: 'Anytime.' };
}
export function dnWhyPref(yes) {
  const d = S.dd; if (d.whyPrefAsked) return; d.whyPrefAsked = true;
  dnPush({ t: 'msg', who: 'diane', text: yes ? 'Save and look again.' : 'Keep afternoons.' });
  if (yes) { d.timePref = 'morning'; if (!d.prefs.includes('morning')) d.prefs.push('morning'); dnPush({ t: 'msg', who: 'plait', text: 'Saved. Elena’s beginner sessions are afternoons this week, so your booking stays. I’ll look for mornings when you plan next week.', links: [['msg', 'Your saved preferences', "dnGo('dassist')"]] }); }
  else dnPush({ t: 'msg', who: 'plait', text: 'Okay, afternoons it is. Nothing changed.' });
  save(); refresh();
}
export function dnScrollTo(id) { setTimeout(() => { const el = document.querySelector(`.dn-thread [data-mid="${id}"]`); el?.scrollIntoView({ block: 'center' }); }, 40); }

/* ---------- Film mode: "Meet Diane", ~100 seconds on the real screens ----------
 * Runs only with ?film=1 and a clip manifest injected by the recorder (window.__FILM_CLIPS:
 * { key: { file, dur, who, text } }). Every step drives the actual app functions a presenter
 * would tap. Each spoken line shows a caption and is logged with its start time, so the
 * recorder can lay the rendered audio clips on the exact frames. Voices are synthesized;
 * the member, coach, doctor and integrations are fictional and labeled Demo on screen.
 */
import './diane-film.css';
import { S } from '../lib/state.js';
import { closeSheet, go, view } from '../lib/core.js';
import { PMARK, WORD } from '../lib/icons.js';

const on = new URLSearchParams(location.search).get('film') === '1';
// Inside the film stage (film-stage.html): captions and source views live beside the phone.
const STAGE = new URLSearchParams(location.search).get('stage') === '1';
const post = m => { try { parent.postMessage({ ...m }, '*'); } catch { /* not framed */ } };
const chapter = (time, title, c) => post({ film: 'chapter', time, title, c });
const src = (id, data) => post({ film: 'src', id, data: data && JSON.parse(JSON.stringify(data)) });
const norm = t => (t || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const wait = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 20000) { const t0 = performance.now(); while (performance.now() - t0 < ms) { if (fn()) return true; await wait(80); } return false; }

let t0 = 0, clips = {}, byText = {};
const log = [];
function find(text) { return byText[norm(text)] || null; }
function overlay() {
  let el = document.getElementById('film-ui');
  if (!el) {
    el = document.createElement('div'); el.id = 'film-ui';
    if (STAGE) el.classList.add('staged');
    el.innerHTML = '<div class="film-label">Sample demo · scripted voices · fictional records · integrations marked Demo</div><div class="film-cap" hidden><b></b><span></span></div><div class="film-end" hidden><img class="fe-mark" alt=""><img class="fe-word" alt="Plait"><p>One plan built around you.</p></div>';
    document.getElementById('scr').append(el);
  }
  return el;
}
const WHO = { diane: 'Diane', plait: 'Plait', vo: 'Narrator', elena: 'Elena' };
function showCap(who, text) { if (STAGE) { post({ film: 'cap', who: WHO[who] || who, text }); return; } const c = overlay().querySelector('.film-cap'); c.hidden = false; c.querySelector('b').textContent = WHO[who] || who; c.querySelector('span').textContent = text; c.classList.toggle('top', S.screen === 'dchat'); c.classList.remove('in'); void c.offsetWidth; c.classList.add('in'); }
function hideCap() { if (STAGE) { post({ film: 'cap', text: '' }); return; } const c = document.querySelector('#film-ui .film-cap'); if (c) c.hidden = true; }
// A spoken line outside the call: caption + logged clip, resolves when the clip ends.
async function line(key, { cap = true } = {}) {
  const c = clips[key]; if (!c) { console.warn('film: missing clip', key); return; }
  log.push({ key, at: performance.now() - t0 });
  if (cap) showCap(c.who, c.text);
  await wait(c.dur * 1000 + 120);
  if (cap) hideCap();
}
// Lines inside the call come through speak(): same clips, matched by their text.
function speak(who, text, onWord, onEnd) {
  const c = find(text), dur = c ? c.dur : Math.max(1.2, text.split(' ').length * 0.33);
  if (c) log.push({ key: c.key, at: performance.now() - t0 }); else console.warn('film: no clip for', text);
  const words = text.split(' '), step = (dur * 1000) / words.length;
  words.forEach((_, i) => setTimeout(() => onWord(words.slice(0, i + 1).join(' ')), i * step));
  setTimeout(() => { onWord(text); onEnd(); }, dur * 1000 + 150);
}
async function typeInto(id, text, per = 55) {
  const el = document.getElementById(id); if (!el) return;
  el.focus(); el.value = '';
  for (const ch of text) { el.value += ch; el.dispatchEvent(new Event('input', { bubbles: true })); await wait(per); }
}
const callIdle = () => { const c = S.dd.call; return c && c.state === 'listening' && !c.busy && c.turn; };
async function cue(kind) { await until(callIdle, 25000); await wait(350); window.dnCue(kind); await wait(200); }
function tap(sel) { document.querySelector(sel)?.click(); }

// Events with no audio clip of their own: a sound effect, or a music cue for the mix.
function mark(key) { log.push({ key, at: performance.now() - t0 }); }
const D_MOVE = 'I can’t do Thursday. My mom needs me at her appointment. Is Elena free Friday?';
const D_REPLY = 'Friday felt good once I got going. I felt a little lost setting up, though. Oh, and I’m still waking up around three.';
async function run() {
  t0 = performance.now(); window.__filmT0 = Date.now(); overlay();
  // 0:00–0:12 · A starting point: the adaptive question, the four-strand recap, her focus, her plan.
  chapter('0:00 · Onboarding', 'Give her a starting point', 'move');
  window.dnOnbStart('signup');
  const M = window.MEMBERS.diane, x = window.intakeBlank('diane');
  Object.assign(x, { profile: { ...M.profile }, brought: M.brought, ans: { ...M.fixture.ans }, pos: 'easier' });
  S.dd.intake = x; go('dintake'); await wait(400);
  src('intake', { strength: x.ans.strength, q: 'What would make your first session feel easier?' });
  await line('d_open');
  window.dnOnbFill(); await wait(250); window.finishIntake(); await wait(1500);
  src('scores', { s: S.scores });
  for (const i of [1, 2, 3]) { window.storyPage(i); await wait(850); }
  go('confirmGoals'); view().scrollTop = 0; await wait(1300);
  window.dnOnbBuild(); await wait(400);
  src('plan', { goals: S.dd.intake.goals.map(g => window.GOALS.find(G => G[0] === g)?.[1] || g) });
  document.getElementById('di-move')?.classList.add('film-hi'); await wait(1700);
  // 0:12–0:32 · One continuous take in chat.
  chapter('0:12 · Talk to Plait', 'Move Thursday without starting over', 'mind');
  window.diFinish(); await wait(900);
  src('calendar', { routine: S.dd.intake.routine || [], pref: (S.dd.intake.words?.easier || '').split(/(?<=[.!?])\s+/).find(t => /afternoon/i.test(t)) || '' });
  document.querySelector('.dn-talkrow')?.click(); await wait(600);
  const say = line('d_move'); await typeInto('dn-input', D_MOVE, 34); await say;
  const ta = document.getElementById('dn-input'); if (ta) ta.value = ''; S.dd.draft = '';
  window.dnSayAs('move', D_MOVE); await wait(3000);
  window.dnWhyTimes();
  src('elena', { slots: [...document.querySelectorAll('.dn-wt span')].map(el => [el.querySelector('b')?.textContent, el.textContent.replace(el.querySelector('b')?.textContent || '', '').trim()]) });
  await wait(2600);
  document.querySelector('[data-k="opt-1430"]')?.click(); await wait(1100);
  document.querySelector('.dn-movebtn')?.click(); await wait(3600);
  // 0:32–0:42 · Elena's code, then Diane checks in.
  chapter('0:32 · Check-in', 'Make it to the session', 'move');
  window.dnJump('fri'); await wait(200);
  window.dnRole('weaver'); await wait(300); src('weaver'); await wait(600);
  window.dwCode('strength-w4-2'); await wait(1800);
  const code = S.dd.code.value; closeSheet(); await wait(200);
  window.dnRole('member'); await wait(300);
  window.openCheckin('strength-w4-2'); await wait(400);
  await typeInto('dq-code', code, 70); await wait(200);
  window.dqConfirm(); mark('sfx_chime');
  src('attendance', { source: window.dnMemoData?.().source || 'Confirmed with Elena’s check-in code', at: 'Fri, Oct 23 · 2:30 PM' });
  await wait(2600);
  window.dqDone(); await wait(300); go('train'); view().scrollTop = 0; await wait(3800);
  // 0:42–1:07 · Sunday: her reply, the setup request to Elena, Oura beside her note, the clinician's note.
  Object.assign(S.dd, { checkin: true, remindAt: '6:00 PM', oura: { status: 'connected', use: true, sel: '2026-10-21' }, forceScripted: true });
  chapter('0:42 · Sunday', 'Show what Plait can connect', 'mend');
  window.dnJump('sun'); await wait(200);
  window.dnOpenChat('home'); await wait(1200);
  window.dnSayAs('reply', D_REPLY); await line('d_reply');
  await until(() => !S.dd.pending, 4000); await wait(200);
  await line('p_ask');
  [...document.querySelectorAll('.dn-thread [data-k^="act-"]')].find(b => /Ask Elena/.test(b.textContent))?.click(); await wait(1800);
  window.dnOuraSheet('2026-10-21');
  { const n = (window.dnSleepEntries?.() || []).filter(e => e.note && e.date <= window.clock()).pop(); src('oura', { nights: window.OURA, note: n?.note, noteDate: n ? n.date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : '' }); }
  await wait(3200); closeSheet(); await wait(300);
  window.dnCare(); view().scrollTop = 0; await wait(900);
  window.dnRecNote(); await wait(200);
  src('clinician', { text: document.querySelector('#sheet .dn-detail p')?.textContent || '' });
  await wait(2400); closeSheet(); await wait(200);
  window.dnOpenChat('dcare'); await wait(300);
  window.dnRescan(); await until(() => document.querySelector('[id^="rem-at-"]'), 4000); await wait(1500);
  [...document.querySelectorAll('.dn-thread button')].find(b => b.textContent.trim() === 'Set reminder')?.click(); await wait(2600);
  window.dnElenaAck(); await wait(300); // Elena's saved reply, recorded through the app's own acknowledgement
  // 1:07–1:30 · Her Memo.
  chapter('1:07 · Plait Memo', 'Eight weeks, in her words', 'maint');
  window.dnJump('w8'); await wait(700);
  src('memo', window.dnMemoData());
  window.dnMemoOpen(); await wait(4100);
  window.dnMemoStep(1); await wait(1800); mark('music_up'); await wait(4500);
  window.dnMemoStep(1); await wait(2500);
  window.dnMemoStep(1); window.dnMemoStep(1); await wait(1750); mark('music_down'); await wait(4300);
  window.dnMemoClose();
  if (STAGE) post({ film: 'end', mark: new URL(PMARK, location.href).href });
  else { const end = overlay().querySelector('.film-end'); end.querySelector('.fe-mark').src = PMARK; end.querySelector('.fe-word').src = WORD; end.hidden = false; }
  await wait(3200);
  window.__filmDone = true;
}

if (on) {
  window.__film = { speak };
  window.__filmLog = log;
  window.__filmStart = manifest => {
    clips = manifest; Object.entries(clips).forEach(([key, c]) => { c.key = key; byText[norm(c.text)] = c; });
    run().catch(e => { console.error('film failed', e); window.__filmError = String(e); });
  };
}

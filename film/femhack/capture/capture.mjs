// Records real product footage for the FemHack film from the deployed Plait demo.
// Two passes, each a headless phone (390×844 @2×) screencast with timestamped frames:
//   call — Home on Wed Oct 21 → Talk to Plait live call → move Thursday to Friday 2:30 → Home
//   memo — Profile → Plait Memo card → Open memo → the four scenes
// Every step calls the app's own handlers or clicks its own buttons; nothing is mocked.
// Usage: node capture.mjs call|memo
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, rmSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PASS = process.argv[2] || 'call';
const BASE = 'https://plait-diane-demo.vercel.app/';
const CHROME = `${process.env.HOME}/Library/Caches/ms-playwright/chromium-1223/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;
const PORT = 9300 + Math.floor(Math.random() * 600);
const OUT = `frames-${PASS}`;
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT);
const profile = mkdtempSync(join(tmpdir(), 'plait-femhack-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars', '--mute-audio', '--force-color-profile=srgb', '--window-size=390,844', '--force-device-scale-factor=2', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));

let ws, id = 0, recording = false, tStart = 0;
const pending = new Map(), frames = [], marks = [];
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result?.value; };
const mark = (key, note = '') => { const t = (Date.now() - tStart) / 1000; marks.push({ key, t: +t.toFixed(3), note }); console.log(`  ${t.toFixed(2)}s  ${key} ${note}`); };
async function until(expr, ms = 30000, label = expr) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (await ev(expr).catch(() => false)) return true; await sleep(60); }
  throw new Error(`timed out waiting for: ${label}`);
}
const has = re => `/${re}/i.test(document.body.innerText)`;
// The tapped control's box in CSS px (×2 in the frames), for the tap highlight in the edit.
const rect = sel => ev(`(() => { const r = document.querySelector(${JSON.stringify(sel)})?.getBoundingClientRect(); return r && { x: r.x, y: r.y, w: r.width, h: r.height }; })()`);
async function phone() { await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); }
async function load(url) { await send('Page.navigate', { url }); await sleep(500); await phone(); await until('document.readyState === "complete"'); await sleep(1500); }

async function startRec() {
  // A 1px, near-transparent ticker keeps the compositor painting, so the screencast never stalls on still screens.
  await ev(`(() => { if (!document.getElementById('__tick')) { const st = document.createElement('style'); st.textContent = '#__tick{position:fixed;left:0;top:0;width:1px;height:1px;opacity:.01;pointer-events:none;z-index:2147483647;animation:__tk .2s steps(2) infinite}@keyframes __tk{to{transform:translateX(1px)}}'; document.head.append(st); const d = document.createElement('div'); d.id = '__tick'; document.body.append(d); } return true; })()`);
  for (let attempt = 0; attempt < 3; attempt++) {
    await send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: 780, maxHeight: 1688, everyNthFrame: 1 });
    recording = true; tStart = Date.now();
    const t0 = Date.now(); while (!frames.length && Date.now() - t0 < 1500) await sleep(50);
    if (frames.length) break;
    console.log('screencast silent, restarting'); recording = false; await send('Page.stopScreencast').catch(() => {});
  }
  if (!frames.length) throw new Error('screencast produced no frames');
  // Re-base time 0 on the first frame so marks and frames share a clock.
  const lead = frames[0]; frames[0] = 0; tStart += lead * 1000;
  mark('rec_start');
}

// A cue is only accepted while the call is listening for Diane; retry until her line appears.
async function cue(kind, heard) {
  await until('document.querySelector(".dn-call")?.classList.contains("listening")', 30000, 'call listening');
  await sleep(700);
  for (let i = 0; i < 40; i++) { await ev(`window.dnCue(${JSON.stringify(kind)}); true`); await sleep(150); if (await ev(has(heard))) return; }
  throw new Error(`cue ${kind} not accepted`);
}

async function restoreWed() {
  // Build the Wednesday state the same way the demo's own film does, then reload so the app restores it.
  await load(`${BASE}?film=1`);
  await ev('localStorage.clear(); true'); await load(`${BASE}?film=1`);
  const mini = { vo1: { who: 'vo', text: 'Diane.', dur: 1 }, p_hi: { who: 'plait', text: 'Hi, Diane. What brought you in?', dur: 1 }, d_brought: { who: 'diane', text: 'I want to try strength. I just don’t know where to start. And I keep waking up around three.', dur: 1 }, d_open: { who: 'diane', text: 'I want to try strength. I just don’t know where to start.', dur: 1 } };
  await ev(`window.__filmStart(${JSON.stringify(mini)}); true`);
  await until(`(() => { const s = JSON.parse(localStorage.getItem('plait-diane-demo-v2') || 'null'); return s && s.dd.phase === 'wed' && s.screen === 'home'; })()`, 60000, 'Wednesday home state saved');
  await load(`${BASE}?film=1`);
  const st = await ev(`(() => { const s = JSON.parse(localStorage.getItem('plait-diane-demo-v2')); return { screen: s.screen, phase: s.dd.phase, hero: s.dd.hero, done: s.dd.done }; })()`);
  console.log('restored', JSON.stringify(st));
  if (st.phase !== 'wed' || st.hero !== 'booked' || st.done.move) throw new Error('not the pre-move Wednesday state');
  await ev('window.go("home"); document.querySelector("#scr .view, #scr")?.scrollTo?.(0,0); true'); await sleep(800);
}
async function passCall(rec = true) {
  await restoreWed();
  if (rec) await startRec();
  mark('home', 'Home · Wed Oct 21 · Thursday 2 PM with Elena booked');
  await sleep(3500);
  marks.push({ key: 'rect_talk', rect: await rect('.dn-talkrow') });
  mark('tap_talk', 'Home · Talk to Plait');
  await ev('document.querySelector(".dn-talkrow").click(); true');
  await until('!!document.querySelector(\'[onclick^="dnCall"]\')', 8000, 'thread with Call button'); await sleep(1600);
  marks.push({ key: 'rect_call', rect: await rect('[onclick^="dnCall"]') });
  mark('tap_call', 'Thread · Call (live voice)');
  await ev('document.querySelector(\'[onclick^="dnCall"]\').click(); true');
  await until(has('Is Elena free Friday'), 20000, 'Diane asks'); mark('diane_asks');
  const state = s => `document.querySelector(".dn-call")?.classList.contains(${JSON.stringify(s)})`;
  const said = () => ev('document.querySelector(".dn-call .plait, .dn-call [class*=plait]")?.textContent || document.querySelector(".dn-call")?.innerText');
  await until(state('looking'), 20000, 'Plait looking'); mark('plait_looking');
  await until(state('speaking'), 20000, 'Plait speaking'); mark('plait_offers');
  await until(state('listening'), 30000, 'offer finished'); mark('plait_offers_end', await said());
  await cue('time', 'Two-thirty|2:30'); mark('diane_picks');
  await until(state('speaking'), 20000, 'readback'); mark('plait_readback');
  await until(state('listening'), 30000, 'readback finished'); mark('plait_readback_end', await said());
  await cue('yes', 'Yes, please'); mark('diane_yes');
  await until(state('speaking'), 20000, 'confirmation'); mark('plait_done');
  await until(state('listening'), 30000, 'confirmation finished'); mark('plait_done_end', await said());
  await sleep(2500);
  mark('end_call'); await ev('window.dnEndCall(); true'); await sleep(1800);
  await ev('window.go("home"); true'); await sleep(400); mark('home_after');
  const after = await ev(`(() => { const s = JSON.parse(localStorage.getItem('plait-diane-demo-v2')); return { hero: s.dd.hero, slot: s.dd.slot, move: !!s.dd.done.move }; })()`);
  console.log('after', JSON.stringify(after)); marks.push({ key: 'state_after', state: after });
  await sleep(4000);
}

const txt = () => ev('(() => { const sh = document.querySelector("#sheet"); const r = sh && sh.getBoundingClientRect(); const open = r && r.height > 40 && r.top < innerHeight - 60 && getComputedStyle(sh).visibility !== "hidden" && sh.innerText.trim(); return (open ? "[SHEET] " + sh.innerText + " [SCREEN] " : "") + (document.querySelector("#scr")?.innerText || ""); })()');
const dump = async (key) => { const t = (await txt() || '').replace(/\s+/g, ' ').slice(0, 600); marks.push({ key: 'text_' + key, text: t }); console.log('   [' + key + '] ' + t.slice(0, 260)); };
async function passCheckin(rec = true) {
  await passCall(false);                       // the real move to Friday 2:30, off camera
  await ev('window.dnJump("fri"); true'); await sleep(800);
  await ev('window.dnRole("weaver"); true'); await sleep(900);
  const sid = await ev('(document.querySelector(\'[onclick*="dwCode"]\')?.getAttribute("onclick") || "").match(/dwCode\\(\'([^\']+)/)?.[1] || null');
  console.log('session id', sid); if (!sid) { await dump('weaver_nocode'); throw new Error('no dwCode control in Elena\'s view'); }
  if (rec) await startRec();
  mark('coach_home'); await dump('coach_home'); await sleep(2500);
  marks.push({ key: 'rect_code', rect: await rect('[onclick*="dwCode"]') });
  mark('tap_code'); await ev('document.querySelector(\'[onclick*="dwCode"]\').click(); true'); await sleep(1500);
  const code = await ev(`JSON.parse(localStorage.getItem('plait-diane-demo-v2')).dd.code?.value || null`);
  mark('coach_code', code); await dump('coach_code'); await sleep(3000);
  await ev('[...document.querySelectorAll("#sheet button")].find(b => /^Done$/.test(b.textContent.trim()))?.click(); true'); await sleep(700);
  await ev('window.dnRole("member"); true'); await sleep(900);
  mark('member_home'); await dump('member_home'); await sleep(1500);
  mark('open_checkin'); await ev(`window.openCheckin(${JSON.stringify(sid)}); true`); await sleep(1200); await dump('checkin_sheet');
  marks.push({ key: 'rect_codefield', rect: await rect('#dq-code') });
  mark('type_code');
  for (const ch of String(code)) { await ev(`(() => { const el = document.getElementById('dq-code'); el.focus(); el.value += ${JSON.stringify(ch)}; el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`); await sleep(160); }
  await sleep(700);
  marks.push({ key: 'rect_confirm', rect: await rect('[onclick*="dqConfirm"]') });
  mark('tap_confirm'); await ev('(document.querySelector(\'[onclick*="dqConfirm"]\') || { click: () => window.dqConfirm() }).click(); true'); await sleep(900);
  mark('confirmed'); await dump('confirmed'); await sleep(3500);
  await ev('window.dqDone(); true'); await sleep(600);
  await ev('window.dnRole("weaver"); true'); await sleep(900);
  mark('coach_after'); await dump('coach_after'); await sleep(3500);
  const st = await ev(`(() => { const s = JSON.parse(localStorage.getItem('plait-diane-demo-v2')); return { att: s.dd.att, code: s.dd.code }; })()`);
  console.log('attendance', JSON.stringify(st)); marks.push({ key: 'state_after', state: st });
  await ev('window.dnRole("member"); true');
}

// Sunday + Memo after the real move and check-in, so every memo card reflects what happened on camera.
async function passFinale() {
  await passCheckin(false);
  await ev('window.dnRole("member"); true'); await sleep(500);
  // Diane's Sunday text opt-in, the same flag the demo's own film sets; then reload so the app reads it.
  await ev(`(() => { const k = 'plait-diane-demo-v2', s = JSON.parse(localStorage.getItem(k)); s.dd.checkin = true; s.dd.remindAt = '6:00 PM'; localStorage.setItem(k, JSON.stringify(s)); return true; })()`);
  await load(`${BASE}?film=1`);
  await ev('window.dnJump("sun"); true'); await sleep(900); await dump('sunday_home');
  await ev('window.go("home"); true'); await sleep(800);
  await startRec();
  mark('home_sun'); await sleep(1500);
  // Progress and the club board, after Friday's verified check-in.
  await tapEl('log', '[...document.querySelectorAll("[data-app-tab=\\"train\\"]")].pop()'); await sleep(1500); mark('log'); await dump('log');
  await tapEl('progress', `(() => { ${VIS} return [...document.querySelectorAll('#scr [onclick*=progress]')].filter(vis).filter(e => /dnGo/.test(e.getAttribute('onclick'))).pop(); })()`); await sleep(2000); mark('progress'); await dump('progress'); await sleep(2600);
  await tapEl('log2', '[...document.querySelectorAll("[data-app-tab=\\"train\\"]")].pop()'); await sleep(1300);
  await tapEl('board', 'document.querySelector(\'#scr [aria-label="Club results"]\')'); await sleep(1500); await scrollTo(`[...document.querySelectorAll('#scr *')].find(e => /^Back squat · Rx/.test(e.textContent.trim()) && e.children.length < 4)`, 'start'); mark('board'); await dump('board'); await sleep(3800);
  await ev('window.go("home"); true'); await sleep(900); mark('home_back');
  marks.push({ key: 'rect_profile', rect: await rect('[data-app-tab="profile"]') });
  mark('tap_profile'); await ev('document.querySelector("[data-app-tab=\\"profile\\"]").click(); true');
  await until(has('Plait Memo'), 8000, 'Profile with memo card'); mark('profile'); await dump('profile');
  await sleep(1800);
  marks.push({ key: 'rect_memo', rect: await rect('.memo-card button') });
  mark('tap_memo'); await ev('[...document.querySelectorAll(".memo-card button")].find(b => /Open memo/.test(b.textContent))?.click(); true');
  await until(has('Hi, Diane'), 8000, 'memo scene 1'); mark('memo_1'); await sleep(5200); await dump('memo_1');
  await ev('window.dnMemoStep(1); true'); mark('memo_2'); await sleep(8000); await dump('memo_2');
  await ev('window.dnMemoStep(1); true'); mark('memo_3'); await sleep(5200); await dump('memo_3');
  await ev('window.dnMemoStep(1); true'); mark('memo_4'); await sleep(7500); await dump('memo_4');
  mark('memo_end');
}

// The four-strand "starting Plait" screen, reached through the demo's own onboarding.
async function passStrands() {
  await load(`${BASE}?film=1`); await ev('localStorage.clear(); true'); await load(`${BASE}?film=1`);
  const mini = { vo1: { who: 'vo', text: 'Diane.', dur: 1 }, p_hi: { who: 'plait', text: 'Hi, Diane. What brought you in?', dur: 1 }, d_brought: { who: 'diane', text: 'I want to try strength. I just don’t know where to start. And I keep waking up around three.', dur: 1 }, d_open: { who: 'diane', text: 'I want to try strength. I just don’t know where to start.', dur: 1 } };
  await ev(`window.__filmStart(${JSON.stringify(mini)}); true`);
  await until('!!document.getElementById("di-move")', 60000, 'starting Plait screen');
  // The demo's film overlay (captions, end card) is not part of the app; hide it for this shot.
  await ev('(() => { const st = document.createElement("style"); st.textContent = "#film-ui{display:none!important} .di-strand.film-hi,.di-strand.dn-flash{outline:none!important}"; document.head.append(st); document.querySelectorAll(".film-hi").forEach(e => e.classList.remove("film-hi")); return true; })()');
  await sleep(900);
  await startRec(); mark('strands'); await dump('strands');
  await sleep(1200);
  for (const k of ['move', 'mend', 'mind', 'maint']) marks.push({ key: 'rect_' + k, rect: await rect('#di-' + k) });
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync('strands.png', Buffer.from(shot.data, 'base64')); mark('still');
  await sleep(1200);
}


// Visible-element finder in the page: skips closed sheets that stay in the DOM.
const VIS = `const vis = e => { const r = e.getBoundingClientRect(); return r.height > 0 && r.width > 0 && r.top < innerHeight - 4 && r.bottom > 4 && getComputedStyle(e).visibility !== 'hidden'; };`;
const byText = (re, sel = 'button,[onclick],a') => `(() => { ${VIS} return [...document.querySelectorAll(${JSON.stringify(sel)})].filter(vis).find(e => ${re}.test(e.textContent.replace(/\\s+/g, ' ').trim())); })()`;
// Scroll the control into view (on camera), record its box, then tap it for real.
async function tapEl(key, finder, settle = 650) {
  await ev(`(() => { const e = ${finder}; if (e) e.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return !!e; })()`);
  await sleep(settle);
  const r = await ev(`(() => { const e = ${finder}; if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; })()`);
  if (!r) { await dump('missing_' + key); throw new Error('no control for ' + key); }
  marks.push({ key: 'rect_' + key, rect: r }); mark('tap_' + key);
  await ev(`(${finder}).click(); true`);
}
async function scrollTo(finder, block = 'center') { await ev(`(() => { const e = ${finder}; e?.scrollIntoView({ block: ${JSON.stringify(block)}, behavior: 'smooth' }); return !!e; })()`); await sleep(900); }
const readState = () => ev(`(() => { const s = JSON.parse(localStorage.getItem('plait-diane-demo-v2')); return { oura: s.dd.oura, careReq: s.dd.careReq, recs: (s.dd.recs || s.dd.records || []).length }; })()`);

// The chapter: sleep, records, visit prep, back to her week. From the pre-move Wednesday state.
async function passChapter() {
  await restoreWed();
  await startRec();
  // SHOT 1 · Oura. Diane says she keeps waking up; Plait offers her sleep history; she connects; taps a night.
  mark('chat_open'); await ev('window.dnOpenChat("home"); true'); await sleep(1400);
  mark('diane_oura'); await ev('window.dnOuraStart(); true');
  await until(has('Connect Oura'), 15000, 'Oura offer'); await sleep(2600); await dump('oura_offer');
  await tapEl('connect', byText('/^Connect Oura$/')); await until(has('Tap a night'), 15000, 'sleep card'); await sleep(1800); await dump('oura_card');
  await tapEl('night', `(() => { ${VIS} return [...document.querySelectorAll('.oura-bar')].filter(vis).pop(); })()`); await sleep(2600); await dump('oura_night');
  mark('home'); await ev('window.go("home"); true'); await sleep(900);
  await scrollTo(byText('/^Sleep Last night/', '[onclick^="dnOuraSheet"]')); mark('home_sleep'); await dump('home_sleep'); await sleep(2400);
  // SHOT 2 · records: Profile → My care → Health records → Add a record → sample → check → review → source → save → result.
  await tapEl('profile', '[...document.querySelectorAll("[data-app-tab=\\"profile\\"]")].pop()'); await sleep(1300);
  await tapEl('mycare', byText('/^My care/')); await sleep(1500); mark('care'); await dump('care_before');
  await scrollTo('document.querySelector(\'#scr [onclick="dnGo(\\\'drecords\\\')"]\')'); await tapEl('records', byText('/^All health records$/')); await sleep(1400); await dump('records');
  await tapEl('add', byText('/^Add a record$/')); await sleep(1300);
  await tapEl('sample', byText('/Use the sample file/')); await until(has('Check the document'), 10000, 'document check'); await sleep(2400); await dump('doc_check');
  await tapEl('review', byText('/^Review fields$/')); await until(has('Staged extraction'), 10000, 'review fields'); await sleep(2600); await dump('review');
  await tapEl('source', byText('/^View source$/')); await sleep(2800); await dump('source');
  await tapEl('back_field', byText('/Back to this field/')); await sleep(1200);
  await scrollTo(byText('/^Save confirmed values$/'), 'end'); await sleep(600);
  await tapEl('save', byText('/^Save confirmed values$/')); await sleep(1600); await dump('saved_list');
  await tapEl('saved', `(() => { ${VIS} return [...document.querySelectorAll('[onclick^="dnRecOpen"]')].filter(vis).find(e => /Oct 16/.test(e.textContent)); })()`); await sleep(2800); await dump('confirmed');
  await tapEl('done', '[...document.querySelectorAll("#sheet button")].filter(b => /^Done$/.test(b.textContent.trim())).pop()'); await sleep(900);
  await ev('window.dnCare(); true'); await sleep(1200); mark('care_after'); await dump('care_after'); await sleep(2200);
  // SHOT 3 · visit prep: Dr. Patel, her saved question, a follow-up request through the simulated scheduler.
  await scrollTo('document.querySelector(\'#scr [onclick^="dnNote"]\')'); mark('patel'); await sleep(1200);
  await tapEl('question', 'document.querySelector(\'#scr [onclick^="dnNote"]\')'); await sleep(2200); mark('visitprep'); await dump('visitprep');
  // Bring to your visit: she turns on her Oura nights (off by default).
  await scrollTo(`document.querySelector('#scr [onclick^="S.dd.include.oura"]')`); await sleep(500);
  await tapEl('include_oura', `document.querySelector('#scr [onclick^="S.dd.include.oura"]')`); await sleep(1800);
  await scrollTo(`[...document.querySelectorAll('#scr button,#scr [onclick]')].find(b => /Preview visit summary/.test(b.textContent))`);
  await tapEl('summary', `[...document.querySelectorAll('#scr button,#scr [onclick]')].find(b => /Preview visit summary/.test(b.textContent))`); await sleep(2400); mark('summary'); await dump('summary');
  await scrollTo(`[...document.querySelectorAll('#scr *')].find(e => /^QUESTIONS FOR YOUR CARE TEAM$/i.test(e.textContent.trim()))`, 'start'); await sleep(2200);
  await scrollTo(`[...document.querySelectorAll('#scr [onclick]')].find(b => /Choose who to share with/.test(b.textContent))`); await sleep(400);
  await tapEl('share', `[...document.querySelectorAll('#scr [onclick]')].find(b => /Choose who to share with/.test(b.textContent))`); await sleep(2800); mark('share_sheet'); await dump('share_sheet');
  await ev('window.closeSheet ? window.closeSheet() : document.querySelector("#sheet [onclick=\\"closeSheet()\\"]")?.click(); true'); await sleep(700);
  await ev('window.dnCare(); true'); await sleep(1200);
  await scrollTo('document.querySelector(\'#scr [onclick^="dnCareFind"]\')'); await tapEl('find', 'document.querySelector(\'#scr [onclick^="dnCareFind"]\')'); await sleep(2200); await dump('options');
  await tapEl('slot', byText('/^Thu, Nov 5 · 10:30 AM$/')); await sleep(2400); await dump('requested');
  mark('office_1', 'presenter control: Dr. Patel’s office responds'); await ev('window.dnCareRespond(); true'); await sleep(2600); await dump('network');
  mark('office_2', 'presenter control: Dr. Patel’s office responds'); await ev('window.dnCareRespond(); true'); await sleep(2800); await dump('confirmed_visit');
  // SHOT 4 · back to her week: Plan, by strand; Mend points to her visit notes.
  await tapEl('plan', '[...document.querySelectorAll("[data-app-tab=\\"plan\\"]")].pop()'); await sleep(1400); mark('plan'); await dump('plan');
  await scrollTo('[...document.querySelectorAll("#scr *")].find(e => /Your sleep question lives in your visit notes/.test(e.textContent) && e.children.length < 3)'); mark('plan_mend'); await sleep(3000);
  marks.push({ key: 'rect_mend', rect: await ev(`(() => { const e = ${byText('/Your sleep question lives in your visit notes/', 'div,p,span')}; const c = e?.closest('.card, section, div'); const b = (c || e)?.getBoundingClientRect(); return b && { x: b.x, y: b.y, w: b.width, h: b.height }; })()`) });
  const st = await readState(); console.log('state', JSON.stringify(st)); marks.push({ key: 'state_after', state: st });
}

// Her week: Plan from the top (Thursday 2 PM with Elena), the four strands, then Mend → Visit notes.
async function passPlan() {
  await restoreWed();
  await ev('window.go("plan"); true'); await sleep(1200);
  await startRec();
  mark('plan_top'); await dump('plan_top'); await sleep(2600);
  const BYSTRAND = `[...document.querySelectorAll('#scr *')].find(e => e.children.length === 0 && /^By strand$/.test(e.textContent.trim()))`;
  await scrollTo(BYSTRAND, 'start'); await sleep(400); mark('strands'); await dump('strands');
  for (const [k, re] of [['move', '^Move$'], ['mend', '^Mend$'], ['mind', '^Mind$'], ['maint', '^Maintain$']]) {
    marks.push({ key: 'rect_' + k, rect: await ev(`(() => { const h = [...document.querySelectorAll('#scr *')].find(e => e.children.length === 0 && /${re}/.test(e.textContent.trim()) && e.getBoundingClientRect().top > 60); const c = h && (h.closest('.card') || h.parentElement?.parentElement); const b = c?.getBoundingClientRect(); return b && { x: b.x, y: b.y, w: b.width, h: b.height }; })()`) });
  }
  await sleep(3200);
  const MEND = `[...document.querySelectorAll('#scr button,#scr [onclick],#scr summary')].find(b => /^Mend\\s*No data yet/.test(b.textContent.replace(/\\s+/g, ' ').trim()))`;
  await tapEl('mend', MEND); await sleep(1800); await dump('mend_open');
  const VN = `[...document.querySelectorAll('#scr button,#scr [onclick]')].find(b => /^Visit notes$/.test(b.textContent.trim()))`;
  await scrollTo(VN); await sleep(800);
  await tapEl('visitnotes', VN); await sleep(2400); mark('visitprep'); await dump('visitprep'); await sleep(1500);
}

// Onboarding → "Weaving your profile" → the four strand score pages (the demo's own film flow drives it).
async function passScores() {
  await load(`${BASE}?film=1`); await ev('localStorage.clear(); true'); await load(`${BASE}?film=1`);
  await ev('(() => { const st = document.createElement("style"); st.textContent = "#film-ui{display:none!important}"; document.head.append(st); return true; })()');
  const fsm = await import('node:fs'); const lines = { ...JSON.parse(fsm.readFileSync('../../lines.json', 'utf8')), ...JSON.parse(fsm.readFileSync('../../lines-meet-diane.json', 'utf8')) };
  const man = Object.fromEntries(Object.entries(lines).map(([k, v]) => [k, { who: v.who, text: v.text, dur: k === 'd_open' ? 5.6 : 1.2 }]));
  await startRec();
  await ev(`window.__filmStart(${JSON.stringify(man)}); true`);
  // While the intake question holds, Diane answers in her own words (typed into the real field).
  await until(has('first session feel easier'), 8000, 'intake question'); await sleep(500);
  mark('typing');
  const ans = 'I want someone to show me the equipment. I just don\u2019t know where to start.';
  await ev(`(async () => { const el = [...document.querySelectorAll('#scr input, #scr textarea')].find(e => e.offsetParent); if (!el) return false; el.focus(); for (const ch of ${JSON.stringify("__ANS__")}) { el.value += ch; el.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(r => setTimeout(r, 38)); } return true; })()`.replace('"__ANS__"', JSON.stringify(ans)));
  mark('typed');
  let last = '';
  const t0 = Date.now();
  while (Date.now() - t0 < 30000) {
    const k = await ev(`(() => { const p = document.querySelector('.story-progress'); const a = document.querySelector('.fill p.h2')?.textContent || ''; return (p ? p.getAttribute('aria-label') : '') + '|' + a + '|' + (document.querySelector('#scr .lbl, #scr h1, #scr .h1')?.textContent || '').slice(0, 40); })()`).catch(() => '');
    if (k !== last) { last = k; mark('screen', k); }
    if (/Confirm goals|Lock in your focus/i.test(await ev('document.body.innerText').catch(() => ''))) break;
    await sleep(60);
  }
  await dump('end'); await sleep(600);
  // The film flips pages every 0.85 s; go back to the real story screen and page through slowly.
  await ev('window.go("story"); true'); await sleep(900);
  for (let i = 0; i < 4; i++) { await ev(`window.storyPage(${i}); true`); await sleep(400); mark('page_' + i); await dump('page_' + i); await sleep(2200); }
  const sum = await ev('typeof window.openStorySummary === "function" && (window.openStorySummary(), true)');
  await sleep(1200); mark('summary'); await dump('summary'); await sleep(2500);
  // Her goals, ranked, with her own why.
  await ev('window.go("confirmGoals"); true'); await sleep(300); await ev('window.view && window.view() && (window.view().scrollTop = 0); true');
  await sleep(700); mark('goals'); await dump('goals'); await sleep(2600);
  await ev(`(() => { const e = [...document.querySelectorAll('#scr *')].find(x => /^your why$/i.test(x.textContent.trim())); e?.scrollIntoView({ block: 'center', behavior: 'smooth' }); return !!e; })()`);
  await sleep(1200); mark('goals_why'); await dump('goals_why'); await sleep(2800);
}

// The whole Wednesday call in one take: move Thursday, then Plait checks in on her sleep (Oura),
// then books Dr. Patel and saves her note. Oura is connected off camera first, as in the demo's own film.
async function passCallFull() {
  await restoreWed();
  await ev('window.dnOpenChat("home"); true'); await sleep(600);
  await ev('window.dnOuraStart(); true'); await sleep(1200);
  await ev('window.dnOuraConnect(true); true'); await sleep(1500);
  await ev('window.go("home"); true'); await sleep(900);
  await startRec();
  mark('home'); await sleep(2600);
  marks.push({ key: 'rect_talk', rect: await rect('.dn-talkrow') });
  mark('tap_talk'); await ev('document.querySelector(".dn-talkrow").click(); true');
  await until('!!document.querySelector(\'[onclick^="dnCall"]\')', 8000, 'Call button'); await sleep(1400);
  marks.push({ key: 'rect_call', rect: await rect('[onclick^="dnCall"]') });
  mark('tap_call'); await ev('document.querySelector(\'[onclick^="dnCall"]\').click(); true');
  const st = s => `document.querySelector(".dn-call")?.classList.contains(${JSON.stringify(s)})`;
  const caps = () => ev(`(() => { const c = document.querySelector('.dn-call'); return c ? { text: c.innerText.replace(/\\s+/g, ' ').trim(), state: c.className } : null; })()`);
  const turnIdle = 'document.querySelector(".dn-call")?.classList.contains("listening")';
  // Log every caption change so the voices can be laid on the exact frames.
  let lastCap = '', watching = true;
  (async () => { while (watching) { const c = await caps().catch(() => null); const k = c ? `${c.state}|${c.text}` : ''; if (c && k !== lastCap) { lastCap = k; marks.push({ key: 'cap', t: +((Date.now() - tStart) / 1000).toFixed(3), ...c }); } await sleep(40); } })();
  const cueUntil = async (kind, re) => { await until(turnIdle, 40000, 'listening before ' + kind); await sleep(900); for (let i = 0; i < 60; i++) { await ev(`window.dnCue(${JSON.stringify(kind)}); true`); await sleep(160); const c = await caps(); if (c && re.test(c.text)) return; } throw new Error('cue ' + kind + ' not taken'); };
  await until(has('Is Elena free Friday'), 25000, 'Diane asks'); mark('diane_move');
  await until(has('three-thirty|3:30'), 25000, 'offer'); mark('plait_offer');
  await cueUntil('time', /Two-thirty/i); mark('diane_time');
  await cueUntil('yes', /Yes, please/i); mark('diane_yes');
  // Each time Plait finishes and the call is listening, Diane takes her next scripted turn.
  const t0f = Date.now(); let n = 0, quietSince = 0, lastText = '';
  while (Date.now() - t0f < 150000) {
    const c = await caps();
    const done = c && /saved what you said|You\u2019re set|You're set/i.test(c.text);
    const listening = c && /\blistening\b/.test(c.state);
    if (c && c.text !== lastText) { lastText = c.text; quietSince = Date.now(); }
    if (done && listening && Date.now() - quietSince > 1500) break;
    if (listening && Date.now() - quietSince > 1100) {
      const before = c.text; await ev('window.dnCue("flow"); true'); mark('cue_' + (++n));
      const t1 = Date.now(); while (Date.now() - t1 < 4000) { const c2 = await caps(); if (c2 && c2.text !== before) break; await sleep(100); }
      quietSince = Date.now();
    }
    await sleep(120);
  }
  await until(turnIdle, 40000, 'end'); await sleep(2200);
  watching = false; mark('call_end');
  const after = await ev(`(() => { const s = JSON.parse(localStorage.getItem('plait-diane-demo-v2')); return { hero: s.dd.hero, appt: s.dd.appt, done: s.dd.done }; })()`);
  console.log('after', JSON.stringify(after)); marks.push({ key: 'state_after', state: after });
}

async function passMemo() {
  await load(BASE); await ev('localStorage.clear(); true'); await load(BASE);
  await ev('window.startDiane(); true'); await sleep(1800); // the demo's own "Explore with Diane": week 8
  await startRec();
  mark('home_w8'); await sleep(2000);
  marks.push({ key: 'rect_profile', rect: await rect('[data-app-tab="profile"]') });
  mark('tap_profile'); await ev('document.querySelector("[data-app-tab=\\"profile\\"]").click(); true');
  await until(has('Plait Memo'), 8000, 'Profile with memo card'); mark('profile');
  await sleep(1500);
  await ev('document.querySelector(".memo-card")?.scrollIntoView({ block: "center", behavior: "smooth" }); true'); await sleep(2200);
  marks.push({ key: 'rect_memo', rect: await rect('.memo-card button') });
  mark('tap_memo'); await ev('[...document.querySelectorAll(".memo-card button")].find(b => /Open memo/.test(b.textContent))?.click(); true');
  await until(has('Hi, Diane'), 8000, 'memo scene 1'); mark('memo_1');
  await sleep(5200); await ev('window.dnMemoStep(1); true'); mark('memo_2'); await sleep(6800);
  await ev('window.dnMemoStep(1); true'); mark('memo_3'); await sleep(4800);
  await ev('window.dnMemoStep(1); true'); mark('memo_4'); await sleep(6000);
  mark('memo_end');
}

(async () => {
  for (let i = 0; i < 50; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/list`); const t = (await r.json()).find(x => x.type === 'page'); if (t) { ws = new WebSocket(t.webSocketDebuggerUrl); break; } } catch {} await sleep(200); }
  await new Promise(r => ws.addEventListener('open', r));
  ws.addEventListener('message', e => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); return; }
    if (m.method === 'Page.screencastFrame') {
      const { data, sessionId } = m.params;
      if (recording) { const n = frames.length; writeFileSync(`${OUT}/f${String(n).padStart(5, '0')}.jpg`, Buffer.from(data, 'base64')); frames.push(+((Date.now() - tStart) / 1000).toFixed(3)); }
      send('Page.screencastFrameAck', { sessionId });
    }
  });
  await send('Page.enable'); await send('Runtime.enable'); await phone();
  await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  try { await (PASS === 'memo' ? passMemo() : PASS === 'checkin' ? passCheckin() : PASS === 'finale' ? passFinale() : PASS === 'strands' ? passStrands() : PASS === 'chapter' ? passChapter() : PASS === 'plan' ? passPlan() : PASS === 'scores' ? passScores() : PASS === 'callfull' ? passCallFull() : passCall()); }
  catch (e) { console.error('FAILED:', e.message); marks.push({ key: 'error', note: e.message }); }
  await send('Page.stopScreencast').catch(() => {});
  writeFileSync(`marks-${PASS}.json`, JSON.stringify({ source: BASE, pass: PASS, frames, marks }, null, 1));
  console.log('frames', frames.length, 'span', frames.at(-1));
  ws.close(); chrome.kill(); rmSync(profile, { recursive: true, force: true });
})();

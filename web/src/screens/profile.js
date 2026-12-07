import { PMARK, WORD, I, PIL, ptag } from '../lib/icons.js';
import { S, target } from '../lib/state.js';
import { closeSheet, esc, go, openSheet, rerender, tbar, toast } from '../lib/core.js';
import { SCR } from './registry.js';
import { switchControl, whyCard } from './onboarding.js';
import { GOAL_MAYA, planScore } from './plan.js';
import { moneyBurst } from './train.js';
import { demo } from '../lib/demo.js';
import * as api from '../api/client.js';
import { handleAuthError, live } from '../lib/live.js';

/* --- Notes from the member's Weaver (read-only, live API) --- */
let myNotes = { loaded: false, loading: false, notes: [], error: '', forId: null };
export function resetMyNotes() { myNotes = { loaded: false, loading: false, notes: [], error: '', forId: null }; }
async function loadMyNotes() {
  const me = live.me;
  if (!me || me.role !== 'member' || myNotes.loading || (myNotes.loaded && myNotes.forId === me.id)) return;
  myNotes.loading = true;
  try {
    const { notes } = await api.get(`/members/${me.id}/notes`);
    if (live.me?.id !== me.id) return; // signed in as someone else meanwhile
    myNotes = { loaded: true, loading: false, notes, error: '', forId: me.id };
  } catch (err) {
    if (live.me?.id !== me.id) return;
    if (err.kind === 'signed_out') { myNotes.loading = false; handleAuthError(err); return; }
    myNotes = { loaded: true, loading: false, notes: [], error: err.kind === 'not_found' ? '' : err.message, forId: me.id };
  }
  if (S.screen === 'profile') rerender();
}
const noteDate = iso => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
export function weaverNotesSection() {
  if (!live.me || live.me.role !== 'member') return '';
  const body = !myNotes.loaded || myNotes.forId !== live.me.id ? '<p class="sm muted" style="margin:0">Loading…</p>'
    : myNotes.error ? `<p class="sm muted" style="margin:0">${esc(myNotes.error)}</p>`
    : myNotes.notes.length ? myNotes.notes.map(n => `<div style="padding:10px 0"><div class="xs muted"><b>${esc(n.author_name)}</b> · ${esc(noteDate(n.created_at))}</div><p class="sm" style="margin:4px 0 0;white-space:pre-wrap">${esc(n.body)}</p></div>`).join('')
    : '<p class="sm muted" style="margin:0">No notes from your Weaver yet.</p>';
  return `<div class="sec" style="padding:0"><div class="lbl" style="margin-bottom:10px">From your Weaver</div><div class="card" style="padding-top:6px;padding-bottom:6px">${body}</div></div>`;
}

/* --- Profile --- */
SCR.profile=()=>`${tbar('Profile','',`<button class="iconbtn" onclick="openQR()" aria-label="Check in">${I('qr',18)}</button>`)}
 <div class="pad" style="text-align:center;margin-top:4px"><div class="av" style="width:76px;height:76px;margin:0 auto;font-size:24px;background:var(--cyd);color:var(--cy);box-shadow:0 0 0 2px var(--cy)">${esc((S.user.first||'')[0]||'')}${S.user.last?esc(S.user.last[0]):''}</div>
 <p class="h2" style="margin:12px 0 4px">${esc(S.user.first)}</p><div class="row" style="justify-content:center;gap:8px"><span class="pill" style="color:var(--cy)">Core + Mend</span><span class="pill">Founding</span><span class="xs dim">Since Sep 26, 2026</span></div></div>
 <div class="sec row" style="gap:10px"><div class="kpi"><div class="lbl">Credits</div><div class="v">${S.credits}</div><button class="link" onclick="buyPack()">Buy pack</button></div><div class="kpi"><div class="lbl">Plan score</div><div class="v">${planScore()}%</div><span class="xs dim">This week</span></div><div class="kpi"><div class="lbl">Block</div><div class="v">7<span class="dim" style="font-size:14px">/12</span></div><span class="xs dim">weeks</span></div></div>
 <div class="sec"><div class="card list" style="padding:2px 16px">${[
  ['chart','My PLAIT profile & progress','Strands, recorded activity, preferences','progress'],
  ['target','Goals','Strength · sleep · stress','goalsP'],
  ['heart','Diagnostics','DEXA · PNOE · labs · wearables','diag'],
  ['trophy','History & milestones','98 classes · 5-week streak','history'],
  ['card','Wallet & payments','Card on file · account charges','wallet'],
  ['cup','Fuel Bar & shop','Order ahead, charge to account','fuel'],
  ['plan','Plan updates','What your Weaver changed, and why','changes'],
  ['star','Membership','Core + Mend add-on · $548 / month','membership'],
  ['link','Connected apps','Whoop · PNOE · Apple Health','integr'],
  ['msg','Connectors','ChatGPT, Claude, calendars, Notion','connectors']
 ].map(([ic,t,d,s])=>`<button class="it" style="width:100%;text-align:left" onclick="go('${s}')"><div class="ic" style="color:var(--cy)">${I(ic,19)}</div><div class="grow"><b style="font:700 15px var(--display)">${t}</b><div class="xs muted">${d}</div></div>${I('chev',16,'var(--tx3)')}</button>`).join('')}</div>
 ${weaverNotesSection()}
 <button class="link" style="display:block;margin:20px auto 30px;color:var(--tx3)" onclick="demo('new')">Sign out (restart demo)</button></div>`;
SCR.profile.after=loadMyNotes;
export function memberBack(){
 const child=document.getElementById('member-frame')?.contentWindow;
 if(child?.profileBack?.())return;
 go('profile');
}
SCR.progress=()=>`${tbar('PLAIT profile','memberBack()')}<iframe id="member-frame" title="PLAIT member profile" src="./member/index.html"></iframe>`;
SCR.goalsP=()=>`${tbar('Goals',"go('profile')")}<div class="pad">${GOAL_MAYA.map(g=>`<div class="card strand-surface" style="--accent:${PIL[g.p].c};margin-bottom:10px"><div class="between"><b style="font:700 15px var(--display)">${g.t}</b>${ptag(g.p)}</div><div class="xs muted" style="margin-top:4px">${g.sub}</div><div class="bar" style="margin:12px 0 6px"><i style="width:${g.pct}%;background:${PIL[g.p].c}"></i></div><div class="between xs"><span class="muted">${g.note}</span><span class="num">${g.pct}%</span></div></div>`).join('')}${whyCard(true)}<p class="xs dim" style="margin-top:12px">Goals are set for your 12-week block. You'll reset them with your Weaver at your Dec 21 reassessment.</p></div>`;
export function goalNote(g){return {strength:'Squat 1RM 185 → 205 lb',fat:'Body fat 27% → 23% (DEXA)',sleep:'7+ h on 5 nights / week',stress:'HRV 58 → 65 ms',nutrition:'Protein 130 g, 5 days / week',race:'Half marathon · Apr 17',pain:'Pain-free squat & hinge',event:'Event day · Apr 17',health:'PLAIT score 80+',other:'Coach to set milestone'}[g]}
SCR.diag=()=>`${tbar('Diagnostics',"go('profile')")}<div class="pad">
 <div class="lbl" style="margin:6px 0 10px">DEXA body composition · Sep 26, 2026</div>
 <div class="row" style="gap:10px">${[['Body fat','26.8%','Avg for age 25–32%'],['Lean mass','104 lb','Upper 40th pct'],['Visceral fat','0.6 lb','Healthy']].map(([a,b,c])=>`<div class="kpi"><div class="lbl" style="font-size:9px">${a}</div><div class="v" style="font-size:19px">${b}</div><div class="xs dim">${c}</div></div>`).join('')}</div>
 <div class="card row" style="margin-top:10px"><div class="grow"><b style="font:700 14px var(--display)">Bone density</b><div class="xs muted">T-score +0.4 · normal</div></div><span class="statusline" style="color:var(--good)">${I('check',14,'currentColor',2.6)} Normal</span></div>
 <div class="lbl" style="margin:26px 0 10px">PNOE metabolic test · Sep 26, 2026</div>
 <div class="card"><div class="between"><b style="font:700 14px var(--display)">Fuel mix at rest</b><span class="xs dim">How your body burns energy</span></div>
 <div style="display:flex;height:14px;border-radius:7px;overflow:hidden;margin:12px 0 8px;gap:2px"><i style="width:48%;background:#333333"></i><i style="width:37%;background:#777777"></i><i style="width:15%;background:#C9C9C9"></i></div>
 <div class="legend"><span><span class="dot" style="background:#333333"></span>Fat 48%</span><span><span class="dot" style="background:#777777"></span>Carbs 37%</span><span><span class="dot" style="background:#C9C9C9"></span>Protein 15%</span></div></div>
 <div class="row" style="gap:10px;margin-top:10px"><div class="kpi"><div class="lbl" style="font-size:9px">Resting metabolic rate</div><div class="v" style="font-size:20px">1,512</div><div class="xs dim">kcal / day</div></div><div class="kpi"><div class="lbl" style="font-size:9px">Metabolic age</div><div class="v" style="font-size:20px">31</div><div class="xs" style="color:var(--good)">3 yrs younger</div></div></div>
 <div class="card" style="margin-top:10px"><div class="between"><b style="font:700 14px var(--display)">Nervous system balance</b><span class="num">HRV 58 ms</span></div>
 <div style="position:relative;height:10px;border-radius:5px;background:linear-gradient(90deg,#C9C9C9,#C9C9C9 50%,#777777);margin:14px 0 8px"><i style="position:absolute;left:64%;top:-5px;width:4px;height:20px;border-radius:2px;background:#fff" title="64% sympathetic"></i></div>
 <div class="between xs"><span class="muted">Parasympathetic (rest)</span><span class="muted">Sympathetic (stress)</span></div><p class="sm muted" style="margin:10px 0 0">Leaning sympathetic. Breathwork and sleep are your levers. Your plan includes both.</p></div>
 <div class="card row" style="margin-top:10px"><div class="ic" style="color:var(--cy)">${I('plus',18)}</div><div class="grow"><b style="font:700 14px var(--display)">VO2 max test</b><div class="xs muted">Add to your next PNOE test · bike or treadmill</div></div><button class="btn sm" onclick="toast('Request sent to the diagnostics team')">Request</button></div>
 <div class="card glow" style="margin-top:10px"><div class="lbl cy">PNOE recommends</div><p class="sm" style="margin:6px 0 0">2 × Zone 2 sessions · contrast therapy after heavy days · 130 g protein · breathwork 10 min daily. <span class="muted">Folded into your Plait plan.</span></p></div>
 <div class="lbl" style="margin:26px 0 10px">Labs · uploaded Sep 2026</div>
 <div class="card list no-dividers" style="padding:2px 16px">${[['Vitamin D','24 ng/mL','Low','warn'],['ApoB','78 mg/dL','Optimal','good'],['HbA1c','5.1%','Optimal','good'],['Ferritin','38 ng/mL','In range','good'],['hs-CRP','0.6 mg/L','Optimal','good']].map(([a,b,c,st])=>`<div class="it"><div class="grow sm">${a}</div><span class="num sm">${b}</span><span class="statusline" style="width:84px;justify-content:flex-end;color:var(--${st})">${I(st==='good'?'check':'info',14,'currentColor',2.4)} ${c}</span></div>`).join('')}</div>
 <div class="lbl" style="margin:26px 0 10px">Wearables · last night</div>
 <div class="row" style="gap:10px;margin-bottom:28px">${[['Sleep','6h 42m','Whoop'],['Recovery','64%','Whoop'],['Resting HR','54 bpm','Whoop']].map(([a,b,c])=>`<div class="kpi"><div class="lbl" style="font-size:9px">${a}</div><div class="v" style="font-size:19px">${b}</div><div class="xs dim">${c}</div></div>`).join('')}</div></div>`;
SCR.history=()=>`${tbar('History',"go('profile')")}<div class="pad"><div class="row" style="gap:10px">${[['98','Classes'],['31','Recovery'],['5 wk','Streak']].map(([a,b])=>`<div class="kpi" style="text-align:center"><div class="v">${a}</div><div class="xs dim">${b}</div></div>`).join('')}</div>
 <div class="lbl" style="margin:24px 0 12px">Milestones</div></div>
 <div class="hscroll">${[['Classes 50','move',1],['Classes 100','move',0],['4-week streak','flame',1],['1,000 recovery min','mend',1],['First PR','trophy',1],['500 breathwork min','mind',0]].map(([t,ic,g])=>`<div class="badge ${g?'got':''}"><div class="m">${I(ic,26,g?'var(--cy)':'var(--tx3)',2)}</div><div class="xs" style="font-weight:600;${g?'':'color:var(--tx3)'}">${t}</div></div>`).join('')}</div>
 <div class="sec"><div class="lbl">Lifetime totals</div><div class="card list" style="padding:2px 16px;margin-top:10px">${[['Strength classes','61'],['Engine classes','29'],['Flow classes','8'],['Sauna + cold plunge','1,040 min'],['Dynamic compression','200 min'],['Breathwork + meditation','312 min'],['HBOT','2 sessions · 120 min']].map(([a,b])=>`<div class="it"><div class="grow sm">${a}</div><span class="num sm">${b}</span></div>`).join('')}</div></div>
 <div class="sec"><div class="lbl">Recent visits</div><div class="list" style="margin-top:4px">${[['Strength · Coach Chad','Wed Nov 11 · 6:00 PM','move'],['Contrast therapy','Wed Nov 11 · 7:10 PM','mend'],['Engine · Coach Marcus','Tue Nov 10 · 6:30 AM','move'],['Flow · Breathwork','Mon Nov 9 · 12:15 PM','mind'],['Massage · 60 min','Sat Nov 7 · 11:00 AM','mend']].map(([a,b,p])=>`<div class="it"><span class="ic" style="background:${PIL[p].c}">${I(p)}</span><div class="grow"><div class="sm" style="font-weight:600">${a}</div><div class="xs dim">${b}</div></div></div>`).join('')}</div><div style="height:26px"></div></div>`;
SCR.wallet=()=>{const tot=S.charges.reduce((n,c)=>n+c[2],0);return `${tbar('Wallet',"go('profile')")}<div class="pad">
 <div style="border-radius:20px;padding:20px;height:190px;display:flex;flex-direction:column;justify-content:space-between;background:linear-gradient(135deg,#EEEEEE,#F6F6F6 60%),#111;border:1px solid rgba(23,23,23,.4);position:relative;overflow:hidden">
  <img src="${PMARK}" style="position:absolute;right:-20px;top:-10px;height:200px;opacity:.07" alt=""><div class="between"><img src="${WORD}" style="height:14px" alt="PLAIT"><span class="pill" style="background:rgba(0,0,0,.35);color:var(--cy)">Member account</span></div>
  <div><div class="lbl">Balance this cycle</div><div style="font:700 32px var(--display)">$${tot.toFixed(2)}</div><div class="xs muted">Bills Dec 1 with your membership · Visa •••• 4242</div></div></div>
 <div class="row" style="gap:10px;margin-top:12px"><button class="btn ghost" style="" onclick="go('fuel')">${I('cup',16)} Fuel Bar</button><button class="btn ghost" style="" onclick="buyPack()">${I('plus',16)} Credits</button></div>
 <div class="lbl" style="margin:22px 0 4px">Card on file</div><div class="card row"><div class="ic">${I('card',20,'var(--tx2)')}</div><div class="grow"><b style="font:700 15px var(--display)">Visa •••• 4242</b><div class="xs muted">Expires 08/29 · default</div></div><button class="link" onclick="openCard()">Update</button></div>
 <div class="lbl" style="margin:22px 0 4px">Account charges · November</div><div class="list">${S.charges.map(([d,n,a,p])=>`<div class="it"><div class="ic" style="color:var(--tx2)">${I(p==='fuel'?'cup':p==='shop'?'shirt':p==='credit'?'star':'mend',18)}</div><div class="grow"><div class="sm" style="font-weight:600">${n}</div><div class="xs dim">${d}</div></div><span class="num sm">$${a.toFixed(2)}</span></div>`).join('')}</div>
 <div class="card row" style="margin:16px 0 28px"><div class="grow"><b style="font:700 14px var(--display)">Membership · Core + Mend</b><div class="xs muted">$548.00 · founding rate · renews Dec 1</div></div><button class="link" onclick="go('membership')">Manage</button></div></div>`};
export function openCard(){openSheet(`<p class="h2" style="margin-bottom:14px">Update card</p><label class="field"><span>Card number</span><input value="4242 4242 4242 4242"></label><div class="row" style="gap:10px"><label class="field" style="flex:1"><span>Expiry</span><input value="08 / 29"></label><label class="field" style="flex:1"><span>CVC</span><input value="•••"></label></div><button class="btn" onclick="closeSheet();toast('Card updated')">Save card</button><p class="xs dim" style="text-align:center;margin-top:10px">Prototype only — no real payment is processed.</p>`)}
export const FUEL=[['Recovery shake','Whey, banana, almond butter',12],['Green machine','Spinach, apple, ginger, lemon',11],['Cold brew','Single origin',6],['Protein bar','Plait house-made',5],['Electrolytes','LMNT · citrus',3],['Plait tee','Heather grey · M',38]];
SCR.fuel=()=>`${tbar('Fuel Bar & shop',"go('profile')")}<div class="pad"><div class="card row" style="margin-bottom:14px">${I('info',18,'var(--cy)')}<span class="sm muted">Order ahead and pick up at the bar. Everything goes on your member account.</span></div>
 <div class="list">${FUEL.map(([n,d,p],i)=>`<div class="it"><div class="ic" style="color:var(--cy)">${I(i===5?'shirt':'cup',20)}</div><div class="grow"><b style="font:700 15px var(--display)">${n}</b><div class="xs muted">${d}</div></div><span class="num sm" style="margin-right:8px">$${p}</span><button class="btn sm" onclick="buyFuel(${i},this)" aria-label="Order ${n}, $${p}">${I('plus',14,'#FFFFFF',2.6)}</button></div>`).join('')}</div><div style="height:26px"></div></div>`;
export function buyFuel(i,button){const [n,,p]=FUEL[i];S.charges.unshift(['Nov 12 · just now',n,p,i===5?'shop':'fuel']);if(button)moneyBurst(button);toast(`${n} · $${p} charged to account`)}
export function buyPack(){closeSheet();setTimeout(()=>openSheet(`<p class="h2" style="margin-bottom:4px">Credit packs</p><p class="sm muted" style="margin:0 0 16px">1 credit = $10 at member prices. Pack credits last 12 months. Bank up to 50.</p>${[[10,100,''],[20,190,'Save 5%'],[50,450,'Save 10%']].map(([c,p,sv])=>`<button class="opt" onclick="S.credits+=${c};S.charges.unshift(['Nov 12','${c}-credit pack',${p},'credit']);closeSheet();rerender();toast('${c} credits added')"><div class="between"><b>${c} credits</b><span class="num">$${p}</span></div><span class="xs ${sv?'cy':'muted'}">${sv||'$10 per credit'}</span></button>`).join('')}<p class="xs dim">For services only, not food, drinks or retail.</p>`),180)}
SCR.membership=()=>`${tbar('Membership',"go('profile')")}<div class="pad">
 <div class="card" style="margin-bottom:14px"><div class="lbl" style="margin-bottom:8px">Every membership includes</div>${['Unlimited MOVE: Strength, Engine + breathwork classes and open training','Core MEND: mobility, sauna, cold, contrast, compression, red light panels','8 credits a month to spend on anything else on the menu','3 IM shots a month + member pricing on every add-on','DEXA + PNOE testing at join and every renewal'].map(x=>`<div class="row sm" style="gap:8px;margin-top:6px;align-items:flex-start">${I('check',14,'var(--cy)',2.6)}<span class="muted">${x}</span></div>`).join('')}</div>
 ${[['Core','Build your base','$350','$299 founding rate · held 24 months',[],'cur'],['Mend add-on','Integrated recovery support','+$249','Added to any Core plan',['Red light bed, 1 session a day','2 HBOT or 1 massage / acupuncture a month','1 IV drip a month at $99','Unlimited sauna, cold plunge, compression + wellness lounge'],'cur'],['Peak','Your complete protocol · only 30 members','$795','Everything in Core, plus:',['Red light bed, 1 session a day','10 HBOT + 10 massage / acupuncture a year','1 IV drip a month included','DEXA + PNOE every quarter','Monthly health coaching session','Full access to mindset courses'],'']].map(([n,tag,p,sub,f,cur])=>`<div class="card ${cur?'glow':''}" style="margin-bottom:12px"><div class="between"><div><p class="h2">${n}</p><div class="xs muted" style="margin-top:2px">${tag}</div></div><span class="num" style="font-size:18px">${p}<span class="xs dim">/mo</span></span></div><div class="xs dim" style="margin-top:8px">${sub}</div>${f.map(x=>`<div class="row sm" style="gap:8px;margin-top:6px">${I('check',14,'var(--cy)',2.6)}<span class="muted">${x}</span></div>`).join('')}${cur?'<div class="pill" style="margin-top:12px;color:var(--cy)">On your plan</div>':`<button class="btn sm ghost" style="margin-top:12px" onclick="toast('Request sent to Member Services')">Ask about Peak</button>`}</div>`).join('')}
 <div class="card row" style="margin-bottom:28px"><div class="grow"><b style="font:700 14px var(--display)">Your total</b><div class="xs muted">Founding Core $299 + Mend add-on $249</div></div><span class="num" style="font-size:18px">$548</span></div></div>`;
SCR.integr=()=>`${tbar('Connected apps',"go('profile')")}<div class="pad"><div class="card list" style="padding:2px 16px">${[['PNOE','Metabolic test, labs, wearable hub',true],['Whoop','Sleep, HRV, recovery, strain',true],['Apple Health','Steps, workouts',S.wear.apple],['Garmin','Runs, rides, HRV',S.wear.garmin],['DEXA (BodySpec)','Scan results import automatically',true]].map(([a,b,on])=>`<div class="it"><div class="grow"><b style="font:700 15px var(--display)">${a}</b><div class="xs muted">${b}</div></div><span class="statusline" style="color:${on?'var(--good)':'var(--tx3)'}">${on?I('check',14,'currentColor',2.6)+' Connected':'Connect'}</span></div>`).join('')}</div>
 <div class="lbl" style="margin:22px 0 8px">Who can see your data</div><div class="card list" style="padding:2px 16px">${[['Your Weaver','Scores, plan, attendance, DEXA, PNOE',true],['Your Weaver','Labs and wearable detail',false],['Leaderboards','Workout scores',true]].map(([a,b,on],i)=>`<div class="it"><div class="grow"><b style="font:700 14px var(--display)">${a}</b><div class="xs muted">${b}</div></div>${switchControl(a+' · '+b,S.sharing?.['share'+i]??on,'share'+i)}</div>`).join('')}</div><p class="xs dim" style="margin:12px 0 28px">You choose what staff can see. Change it any time.</p></div>`;
export function openQR(){
 openSheet(`<p class="h2" style="text-align:center;margin-bottom:2px">Check in</p><p class="sm muted" style="text-align:center;margin:0">Scan at the front desk</p><div class="qrbox"><svg xmlns="http://www.w3.org/2000/svg" width="220" height="220" viewBox="0 0 31 31" role="img" aria-label="Demo check-in code PLAIT-DEMO-001" shape-rendering="crispEdges"><path fill="#111" d="M5 5h1v1h-1zM6 5h1v1h-1zM7 5h1v1h-1zM8 5h1v1h-1zM9 5h1v1h-1zM10 5h1v1h-1zM11 5h1v1h-1zM14 5h1v1h-1zM15 5h1v1h-1zM16 5h1v1h-1zM17 5h1v1h-1zM19 5h1v1h-1zM20 5h1v1h-1zM21 5h1v1h-1zM22 5h1v1h-1zM23 5h1v1h-1zM24 5h1v1h-1zM25 5h1v1h-1zM5 6h1v1h-1zM11 6h1v1h-1zM14 6h1v1h-1zM15 6h1v1h-1zM17 6h1v1h-1zM19 6h1v1h-1zM25 6h1v1h-1zM5 7h1v1h-1zM7 7h1v1h-1zM8 7h1v1h-1zM9 7h1v1h-1zM11 7h1v1h-1zM13 7h1v1h-1zM17 7h1v1h-1zM19 7h1v1h-1zM21 7h1v1h-1zM22 7h1v1h-1zM23 7h1v1h-1zM25 7h1v1h-1zM5 8h1v1h-1zM7 8h1v1h-1zM8 8h1v1h-1zM9 8h1v1h-1zM11 8h1v1h-1zM13 8h1v1h-1zM14 8h1v1h-1zM15 8h1v1h-1zM19 8h1v1h-1zM21 8h1v1h-1zM22 8h1v1h-1zM23 8h1v1h-1zM25 8h1v1h-1zM5 9h1v1h-1zM7 9h1v1h-1zM8 9h1v1h-1zM9 9h1v1h-1zM11 9h1v1h-1zM13 9h1v1h-1zM14 9h1v1h-1zM16 9h1v1h-1zM17 9h1v1h-1zM19 9h1v1h-1zM21 9h1v1h-1zM22 9h1v1h-1zM23 9h1v1h-1zM25 9h1v1h-1zM5 10h1v1h-1zM11 10h1v1h-1zM13 10h1v1h-1zM17 10h1v1h-1zM19 10h1v1h-1zM25 10h1v1h-1zM5 11h1v1h-1zM6 11h1v1h-1zM7 11h1v1h-1zM8 11h1v1h-1zM9 11h1v1h-1zM10 11h1v1h-1zM11 11h1v1h-1zM13 11h1v1h-1zM15 11h1v1h-1zM17 11h1v1h-1zM19 11h1v1h-1zM20 11h1v1h-1zM21 11h1v1h-1zM22 11h1v1h-1zM23 11h1v1h-1zM24 11h1v1h-1zM25 11h1v1h-1zM13 12h1v1h-1zM14 12h1v1h-1zM16 12h1v1h-1zM17 12h1v1h-1zM5 13h1v1h-1zM7 13h1v1h-1zM8 13h1v1h-1zM9 13h1v1h-1zM10 13h1v1h-1zM11 13h1v1h-1zM14 13h1v1h-1zM15 13h1v1h-1zM17 13h1v1h-1zM19 13h1v1h-1zM20 13h1v1h-1zM21 13h1v1h-1zM22 13h1v1h-1zM23 13h1v1h-1zM5 14h1v1h-1zM7 14h1v1h-1zM10 14h1v1h-1zM12 14h1v1h-1zM13 14h1v1h-1zM14 14h1v1h-1zM15 14h1v1h-1zM17 14h1v1h-1zM18 14h1v1h-1zM20 14h1v1h-1zM21 14h1v1h-1zM23 14h1v1h-1zM25 14h1v1h-1zM8 15h1v1h-1zM9 15h1v1h-1zM10 15h1v1h-1zM11 15h1v1h-1zM13 15h1v1h-1zM14 15h1v1h-1zM16 15h1v1h-1zM19 15h1v1h-1zM21 15h1v1h-1zM22 15h1v1h-1zM25 15h1v1h-1zM5 16h1v1h-1zM6 16h1v1h-1zM9 16h1v1h-1zM12 16h1v1h-1zM14 16h1v1h-1zM19 16h1v1h-1zM20 16h1v1h-1zM21 16h1v1h-1zM24 16h1v1h-1zM25 16h1v1h-1zM5 17h1v1h-1zM6 17h1v1h-1zM7 17h1v1h-1zM11 17h1v1h-1zM13 17h1v1h-1zM16 17h1v1h-1zM19 17h1v1h-1zM24 17h1v1h-1zM13 18h1v1h-1zM14 18h1v1h-1zM16 18h1v1h-1zM17 18h1v1h-1zM21 18h1v1h-1zM5 19h1v1h-1zM6 19h1v1h-1zM7 19h1v1h-1zM8 19h1v1h-1zM9 19h1v1h-1zM10 19h1v1h-1zM11 19h1v1h-1zM15 19h1v1h-1zM17 19h1v1h-1zM21 19h1v1h-1zM22 19h1v1h-1zM23 19h1v1h-1zM24 19h1v1h-1zM5 20h1v1h-1zM11 20h1v1h-1zM13 20h1v1h-1zM15 20h1v1h-1zM16 20h1v1h-1zM17 20h1v1h-1zM21 20h1v1h-1zM22 20h1v1h-1zM23 20h1v1h-1zM24 20h1v1h-1zM25 20h1v1h-1zM5 21h1v1h-1zM7 21h1v1h-1zM8 21h1v1h-1zM9 21h1v1h-1zM11 21h1v1h-1zM13 21h1v1h-1zM17 21h1v1h-1zM20 21h1v1h-1zM21 21h1v1h-1zM22 21h1v1h-1zM23 21h1v1h-1zM24 21h1v1h-1zM5 22h1v1h-1zM7 22h1v1h-1zM8 22h1v1h-1zM9 22h1v1h-1zM11 22h1v1h-1zM13 22h1v1h-1zM14 22h1v1h-1zM17 22h1v1h-1zM18 22h1v1h-1zM21 22h1v1h-1zM23 22h1v1h-1zM5 23h1v1h-1zM7 23h1v1h-1zM8 23h1v1h-1zM9 23h1v1h-1zM11 23h1v1h-1zM13 23h1v1h-1zM14 23h1v1h-1zM16 23h1v1h-1zM20 23h1v1h-1zM21 23h1v1h-1zM23 23h1v1h-1zM5 24h1v1h-1zM11 24h1v1h-1zM20 24h1v1h-1zM21 24h1v1h-1zM25 24h1v1h-1zM5 25h1v1h-1zM6 25h1v1h-1zM7 25h1v1h-1zM8 25h1v1h-1zM9 25h1v1h-1zM10 25h1v1h-1zM11 25h1v1h-1zM13 25h1v1h-1zM15 25h1v1h-1zM16 25h1v1h-1zM20 25h1v1h-1zM22 25h1v1h-1zM23 25h1v1h-1z"/></svg></div><p class="sm" style="text-align:center;margin:0 0 4px;font-weight:600">${esc(S.user.first)} · Core + Mend</p><p class="xs dim" style="text-align:center">Your 12:00 PM Engine class will check in automatically.</p><button class="btn" style="margin-top:16px" onclick="closeSheet();toast('Checked in · see you on the floor')">Simulate scan</button>`)}
export function openInbox(){openSheet(`<p class="h2" style="margin-bottom:12px">Notifications</p><div class="list">${[['gift','Reward ready','You brought 3 friends this block. Claim 5 bonus credits on your plan.','10m'],['msg','Coach Chad · your Weaver','Great Strength session Wednesday. Breathwork tonight — race day starts in your head.','2h'],['cal','Week 8 check-in','Opens Mon, Nov 16. Takes 3 minutes.','1h'],['clock','Class reminder','Engine · 12:00 PM today, then compression at 1:00 PM.','8am']].map(([ic,t,d,tm])=>`<div class="it"><div class="ic" style="color:var(--cy)">${I(ic,18)}</div><div class="grow"><div class="between"><b style="font:700 14px var(--display)">${t}</b><span class="xs dim">${tm}</span></div><div class="xs muted">${d}</div></div></div>`).join('')}</div>`)}

/* --- Connectors: link PLAIT to assistants, calendars, docs and training apps (prototype only) --- */
const CONNECTORS=[
 ['ai','AI assistants','Ask about your plan or log a workout from the assistant you already use.',[
  ['chatgpt','ChatGPT','Ask "What\'s on my PLAIT plan this week?" or swap a class by chat.'],
  ['claude','Claude','Plan your week and get a recap of your check-ins and Weaver notes.'],
  ['gemini','Gemini','Ask about your schedule from Android and Google apps.']]],
 ['cal','Calendars','Booked classes and recovery sessions show up where you plan your day.',[
  ['gcal','Google Calendar','Adds your PLAIT bookings and keeps them in sync.'],
  ['ical','Apple Calendar','Subscribes to your PLAIT schedule.'],
  ['outlook','Outlook','Adds your PLAIT bookings to your work calendar.']]],
 ['docs','Notes & docs','Send your weekly recap somewhere you keep notes.',[
  ['gdocs','Google Docs','Exports your weekly recap and plan as a doc.'],
  ['notion','Notion','Sends your plan and check-ins to a Notion page.']]],
 ['train','Training apps','Bring outside workouts into your plan.',[
  ['strava','Strava','Your runs and rides count toward Move.']]]];
const SCOPES={
 ai:[['plan','Plan and schedule',true],['scores','Self-reported scores',true],['results','Lab and scan results',false],['notes','Notes from your Weaver',false],['actions','Book, swap and log for me (asks first)',false]],
 cal:[['plan','Booked classes and sessions',true]],
 docs:[['plan','Plan and weekly recap',true],['results','Lab and scan results',false]],
 train:[['activity','Workouts in, Move credit out',true]]};
const connectorById=id=>{for(const [g,,,list] of CONNECTORS){const c=list.find(x=>x[0]===id);if(c)return {group:g,id,name:c[1],desc:c[2]}}return null};
function connState(id){
 const c=connectorById(id);S.conn??={};
 return S.conn[id]??={on:false,scopes:Object.fromEntries(SCOPES[c.group].map(([k,,on])=>[k,on]))};
}
const monogram=n=>n.split(/\s+/).map(w=>w[0]).join('').slice(0,2).toUpperCase();
SCR.connectors=()=>{S.conn??={};const count=Object.values(S.conn).filter(c=>c.on).length;
 return `${tbar('Connectors',"go('profile')")}<div class="pad">
 <div class="card" style="margin-bottom:6px"><b style="font:700 15px var(--display)">Use PLAIT where you already are</b><p class="sm muted" style="margin:6px 0 0">Connect an app and choose exactly what it can see. Lab results and Weaver notes stay off unless you turn them on, and you can disconnect at any time.</p><div class="row" style="gap:6px;margin-top:10px"><span class="pill">${count} connected</span><span class="pill">Prototype: no real connection is made</span></div></div>
 ${CONNECTORS.map(([g,title,sub,list])=>`<div class="lbl" style="margin:22px 0 4px">${title}</div><p class="xs muted" style="margin:0 0 8px">${sub}</p>
 <div class="card list" style="padding:2px 16px">${list.map(([id,name,desc])=>{const on=!!S.conn[id]?.on;return `<button class="it conn-row" style="width:100%;text-align:left" onclick="openConnector('${id}')" aria-label="${esc(name)}, ${on?'connected':'not connected'}"><div class="ic" style="font:700 13px var(--display);color:var(--tx)" aria-hidden="true">${monogram(name)}</div><div class="grow"><b style="font:700 15px var(--display)">${esc(name)}</b><div class="xs muted">${esc(desc)}</div></div><span class="statusline" style="color:${on?'var(--good)':'var(--tx3)'}">${on?I('check',14,'currentColor',2.6)+' Connected':'Connect'}</span></button>`}).join('')}</div>`).join('')}
 <p class="xs dim" style="margin:16px 0 28px">PLAIT shares the minimum each app needs, read-only unless you allow actions, and logs every request so your Weaver and you can review it.</p></div>`};
export function openConnector(id){
 const c=connectorById(id);if(!c)return;const st=connState(id);
 const scopes=SCOPES[c.group].map(([k,label])=>`<div class="it" style="padding:10px 0"><div class="grow sm">${label}</div><button class="fluid-switch" role="switch" aria-label="${esc(c.name)} can see ${esc(label)}" aria-checked="${!!st.scopes[k]}" onclick="connScope(this,'${id}','${k}')"><i></i></button></div>`).join('');
 const howto=c.group==='ai'?`<div class="card" style="margin-top:14px"><div class="lbl" style="margin-bottom:6px">Try asking</div><p class="sm" style="margin:0">"What's on my PLAIT plan this week?"</p><p class="sm" style="margin:6px 0 0">"Move Thursday's Engine class to Friday."</p></div>`:'';
 openSheet(`<div class="row" style="gap:12px;margin-bottom:10px"><div class="ic" style="width:52px;height:52px;font:700 16px var(--display)" aria-hidden="true">${monogram(c.name)}</div><div><p class="h2" style="margin:0">${esc(c.name)}</p><div class="xs muted">${st.on?'Connected':'Not connected'}</div></div></div>
 <p class="sm muted" style="margin:0 0 14px">${esc(c.desc)}</p>
 <div class="lbl" style="margin-bottom:4px">What ${esc(c.name)} can see</div><div class="list">${scopes}</div>${howto}
 ${st.on?`<button class="btn ghost" style="margin-top:18px" onclick="setConnector('${id}',false)">Disconnect</button>`:`<button class="btn" style="margin-top:18px" onclick="setConnector('${id}',true)">Connect ${esc(c.name)}</button>`}
 <p class="xs dim" style="margin:10px 0 0;text-align:center">Prototype: no data leaves this demo.</p>`);
}
export function connScope(el,id,k){const on=el.getAttribute('aria-checked')!=='true';el.setAttribute('aria-checked',on);connState(id).scopes[k]=on;if(S.screen==='connectors')rerender()}
export function setConnector(id,on){const c=connectorById(id);connState(id).on=on;closeSheet();rerender();toast(on?`${c.name} connected`:`${c.name} disconnected`)}

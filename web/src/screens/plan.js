import { I, PIL, PK, ptag } from '../lib/icons.js';
import { CH } from '../lib/data.js';
import { S, target } from '../lib/state.js';
import { closeSheet, go, openSheet, rerender, tbar, toast, view } from '../lib/core.js';
import { ring, strandMeter } from '../lib/visuals.js';
import { SCR } from './registry.js';
import { flipCheck, whyCard } from './onboarding.js';

/* --- Plan: Diane's 12-week HYROX block --- */
export const BLOCK={name:'12-week HYROX block',start:'Sep 28',end:'Dec 20',cur:7,today:3,
 weeks:['Sep 28','Oct 5','Oct 12','Oct 19','Oct 26','Nov 2','Nov 9','Nov 16','Nov 23','Nov 30','Dec 7','Dec 14'],
 hist:[
  {s:68,r:{move:84,mend:46,mind:57,maint:66},note:'Strong first week. Recovery sessions got skipped on both long workdays — those count too.'},
  {s:74,r:{move:90,mend:58,mind:62,maint:70},note:'Engine volume went up and you handled it. Keep compression right after Thursday Engine.'},
  {s:79,r:{move:92,mend:66,mind:71,maint:76},note:'Best sleep week so far: 5 of 5 work nights over 7 hours.'},
  {s:82,r:{move:95,mend:72,mind:74,maint:80},note:'Month 1 done. Your check-in showed Mend as the biggest gap, so we added the Mend add-on for the race build.'},
  {s:71,r:{move:78,mend:68,mind:60,maint:72},note:'Client travel to Chicago. You still got two hotel workouts and four good nights of sleep. That counts.'},
  {s:85,r:{move:96,mend:84,mind:76,maint:82},note:'Your best week yet. Red light 3× and both contrast sessions — and your Whoop HRV is trending up.'}],
 base:{move:74,mend:46,mind:58,maint:54},w4:{move:76,mend:53,mind:61,maint:58},w8:{move:78,mend:59,mind:63,maint:61},target:{move:82,mend:68,mind:68,maint:68}};
export const ovr=s=>Math.round((s.move+s.mend+s.mind+s.maint)/4);
export const GOAL_DIANE=[
 {id:'race',t:'Race my second HYROX',p:'move',sub:'Women’s Open · goal: finish under 1:25',tag:'HYROX',pct:68,note:'Race day Sat, Dec 19 · 37 days'},
 {id:'recover',t:'Recover like an athlete',p:'mend',sub:'7+ hours on work nights · Whoop recovery above 60%',tag:'Recovery',pct:55,note:'Recovery avg 58% → 64% this block'},
 {id:'crew',t:'Build my Plait crew',p:'maint',sub:'Run Club every week · bring 6 friends to Plait this block',tag:'Crew',pct:60,note:'6 Run Club runs · 4 friends brought'}];
export const goalById=id=>GOAL_DIANE.find(g=>g.id===id);
export const DAYS7=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
export const ALT={strength:['5:30 AM','6:45 AM','5:15 PM','6:30 PM'],engine:['8:00 AM','9:15 AM','12:00 PM'],run:['7:00 AM'],mobility:['8:15 AM'],breath:['7:00 AM','6:00 PM'],contrast:['6:00 AM','12:00 PM','7:30 PM'],compress:['8:30 AM','1:00 PM','7:00 PM'],redbed:['6:00 AM','9:15 AM','7:45 PM'],crewwalk:['9:00 AM','2:00 PM']};
export function dianeItems(){return [
 {id:'strength',p:'move',n:'Strength class',w:'plait',t:2,days:['Mon','Wed'],time:'6:30 PM',g:['race'],k:'strength',d:2,b:0,why:'Lifting that supports your running. Coach Chad’s Strength track is in its build phase.'},
 {id:'engine',p:'move',n:'Engine class',w:'plait',t:2,days:['Tue','Thu'],time:'12:00 PM',g:['race'],k:'engine',d:1,b:1,why:'HYROX-style conditioning: sleds, wall balls, row and ski.'},
 {id:'run',p:'move',n:'Run Club',w:'plait',t:1,days:['Sat'],time:'7:00 AM',g:['race','crew'],k:'run',d:0,b:1,why:'Katy Trail long run with the crew. Leaves from Plait.'},
 {id:'mobility',p:'move',n:'Flow · Mobility',w:'plait',t:1,days:['Fri'],time:'8:15 AM',g:['race','recover'],k:'mobility',d:0,b:1,why:'Hips and ankles for sled pushes and lunges.'},
 {id:'contrast',p:'mend',n:'Sauna + cold plunge',w:'plait',t:2,days:['Mon','Wed'],time:'7:30 PM',g:['recover'],k:'contrast',d:1,b:0,why:'Right after Strength.'},
 {id:'compress',p:'mend',n:'Dynamic compression',w:'plait',t:2,days:['Thu','Sat'],time:'1:00 PM',times:{Sat:'8:30 AM'},g:['recover','race'],k:'compress',d:0,b:2,why:'After Engine and after Run Club.'},
 {id:'redlight',p:'mend',n:'Red light bed',w:'plait',t:3,days:['Mon','Wed','Fri'],time:'7:45 PM',times:{Fri:'9:15 AM'},g:['recover'],k:'redbed',d:2,b:1,why:'Included daily with your Mend add-on.'},
 {id:'breath',p:'mind',n:'Flow · Breathwork',w:'plait',t:1,days:['Thu'],time:'6:00 PM',g:['race','recover'],k:'breath',d:0,b:1,why:'Downshift after work. Builds the calm you’ll want on race day.'},
 {id:'affirm',p:'mind',n:'Daily affirmation',w:'own',t:7,days:DAYS7,g:['race'],src:'Check off',d:3,today:true,hist:[1,1,0,1],why:'Two minutes each morning. This week: “I’ve done the work. I trust my training.”'},
 {id:'sleep',p:'maint',n:'Sleep 7+ hours',w:'own',t:5,days:['Sun','Mon','Tue','Wed','Thu'],g:['recover'],src:'Whoop',d:2,hist:[1,1,0,0],why:'Synced from Whoop. Work nights are the hard ones — your block average is 6 h 41 m.'},
 {id:'water',p:'maint',n:'Drink 90 oz of water',w:'own',t:7,days:DAYS7,g:['race','recover'],src:'Check off',d:3,today:false,hist:[1,1,1,0],why:'More on Engine days. Electrolytes after Run Club.'},
 {id:'protein',p:'maint',n:'Protein 125 g',w:'own',t:6,days:DAYS7,g:['race','recover'],src:'Check off',d:3,today:false,hist:[1,0,1,1],why:'From nutrition coaching: carbs before Engine, protein at every meal.'},
 {id:'crewwalk',p:'maint',n:'Fuel Bar + walk with friends',w:'plait',t:1,days:['Sun'],time:'9:00 AM',g:['crew'],k:'crewwalk',d:0,b:0,why:'Grab a shake and walk a loop of Knox Street with the crew.'}]}
export const MONTHLY=[
 {id:'acu',p:'mend',n:'Acupuncture',st:'done',date:'Wed, Nov 4',pay:'12 credits · from your credit pack',g:['recover']},
 {id:'nutri',p:'maint',n:'Nutrition coaching',st:'done',date:'Thu, Nov 5',pay:'10 credits · next: race-week fueling plan',g:['race','recover']},
 {id:'massage',p:'mend',n:'Sports massage',st:'booked',date:'Mon, Nov 16 · 5:00 PM',pay:'Included with your Mend add-on',g:['recover']},
 {id:'check',p:'mind',n:'Week 8 check-in',st:'due',date:'Thu, Nov 19',pay:'3 minutes · updates your PLAIT score',g:[]},
 {id:'workshop',p:'mind',n:'Mindset workshop · Race-day mindset',st:'booked',date:'Sat, Nov 21 · 10:30 AM',pay:'Free for members',g:['race']},
 {id:'guests',p:'maint',n:'Bring 2 friends on guest passes',st:'1 of 2',date:'Jess came with you Nov 7',pay:'1 guest pass left this month',g:['crew']}];
export const AHEAD=[['Thu, Dec 17','Performance IV','$99 with your Mend add-on · 2 days before race day','mend'],['Sat, Dec 19','HYROX · race day','Women’s Open · goal finish under 1:25','move'],['Mon, Dec 21','Full PLAIT reassessment','Intake again, plus a PNOE or DEXA retest — free if you finish above 75%','maint']];
export const CHANGES=[
 ['Nov 9','Raised your water goal from 80 to 90 oz','Engine volume went up, and your Whoop strain is higher on Engine days.'],
 ['Oct 26','Added the Mend add-on and red light 3× a week','Your week 4 check-in showed Mend (53) as your biggest gap, and race training is getting heavier.'],
 ['Oct 26','Moved Breathwork to Thursday 6:00 PM','You missed the 7:00 AM slot on both travel weeks.'],
 ['Sep 28','Plan created','Built from your PLAIT assessment, PNOE recommendations and your goals. Approved by your Weaver, Coach Chad.']];
export const REWARDS=[
 ['First 4 weeks complete','Free recovery shake at the Fuel Bar',1,1,'Earned Oct 25 · picked up Oct 27'],
 ['Bring 3 friends on guest passes','5 bonus credits',3,3,'claim'],
 ['10 Run Club runs','Plait Run Club singlet',6,10,'4 runs to go'],
 ['A friend you bring joins Plait','$100 account credit for you both',0,1,'Jess is on a trial pass'],
 ['Finish the 12 weeks averaging 75%+','Free retest at your reassessment: PNOE or DEXA, your choice',77,75,'Averaging 77% so far']];
export function instances(x){const out=[];const days=x.w==='own'?[]:x.days;let dd=x.d,bb=x.b;days.forEach(day=>{const i=DAYS7.indexOf(day);const time=(x.times&&x.times[day])||x.time;const past=i<BLOCK.today||(i===BLOCK.today&&toMinM(time)<toMinM('10:52 AM'));let st;if(past){st=dd>0?'done':'missed';if(dd>0)dd--}else{st=bb>0?'booked':'sugg';if(bb>0)bb--}out.push({day,i,time,st,x})});return out}
export function toMinM(t){if(!t)return 0;const [hm,ap]=t.split(' ');let [h,m]=hm.split(':').map(Number);if(ap==='PM'&&h!==12)h+=12;if(ap==='AM'&&h===12)h=0;return h*60+(m||0)}
export const itemPct=x=>Math.min(x.d,x.t)/x.t;
export function planScore(){if(!S.plan)return 0;const it=S.plan.items;return Math.round(it.reduce((n,x)=>n+itemPct(x),0)/it.length*100)}
export function planPace(){const it=S.plan.items;const left=6-BLOCK.today;return Math.round(it.reduce((n,x)=>{let v=x.d+(x.b||0);if(x.w==='own'){const rate=x.d/Math.max(1,BLOCK.today+(x.today?1:0));v=x.d+Math.round(rate*left*1.05)+(x.today?0:1)}return n+Math.min(1,v/x.t)},0)/it.length*100)}
export function strandPct(k){const it=S.plan.items.filter(x=>x.p===k);return Math.round(it.reduce((n,x)=>n+itemPct(x),0)/it.length*100)}
export const goalTags=x=>x.g.map(id=>`<span class="pill goal-chip" style="font-size:9px;padding:3px 6px;--accent:${PIL[goalById(id).p].c}">${I('target',10)} ${goalById(id).tag}</span>`).join('');
export const whereTag=x=>x.w==='own'?`<span class="xs" style="color:var(--tx2)">On your own</span>`:`<span class="xs" style="color:var(--tx2)">At Plait</span>`;
export function itemRow(x){const ins=instances(x);
 const pips=Array.from({length:x.t},(_,i)=>{if(x.w==='own')return `<i class="${i<x.d?'d':''}"></i>`;const s=ins[i]?ins[i].st:'sugg';return `<i class="${s==='done'?'d':s==='booked'?'b':''}" style="${s==='missed'?'background:#E9E9E9':''}"></i>`}).join('');
 const sugg=ins.filter(i=>i.st==='sugg');
 let cta;if(x.w==='own'){cta=x.src==='Whoop'?`<span class="pill">${I('heart',11)} Whoop</span>`:`<button class="btn sm ${x.today?'ghost':''}" onclick="logToday('${x.id}')">${x.today?I('check',13,'currentColor',2.6)+' Today':'Log today'}</button>`}
 else cta=sugg.length?`<button class="btn sm" onclick="bookItem('${x.id}')">Book</button>`:`<span class="pill" style="color:var(--good)">${I('check',11,'currentColor',3)} Set</span>`;
 const when=x.w==='own'?(x.days.length===7?'Every day':x.days.length===5&&x.id==='sleep'?'Sun – Thu nights':`${x.t} days a week`):ins.map(i=>`${i.day}${i.st==='done'?' ✓':''}`).join(' · ')+` · ${x.time}`;
 return `<div class="it" style="align-items:flex-start"><div class="grow"><div class="between"><b style="font:700 15px var(--display)">${x.n}</b><span class="xs num">${Math.min(x.d,x.t)}/${x.t}</span></div>
 <div class="row" style="gap:8px;margin-top:3px">${whereTag(x)}<span class="xs dim">·</span><span class="xs dim">${when}</span></div>
 <div class="between" style="margin-top:8px"><div class="pips">${pips}</div>${cta}</div>
 <div class="row" style="gap:5px;margin-top:8px;flex-wrap:wrap">${goalTags(x)}</div></div></div>`}
export function logToday(id){const x=S.plan.items.find(y=>y.id===id);x.today=!x.today;x.d+=x.today?1:-1;rerender();if(x.today)toast(`${x.n} logged for today`)}
export function bookItem(id){const x=S.plan.items.find(y=>y.id===id);const sugg=instances(x).filter(i=>i.st==='sugg');x.b=(x.b||0)+sugg.length;rerender();toast(`Booked ${x.n} · ${sugg.map(i=>i.day+' '+i.time).join(', ')}`)}
export function setFold(button,expanded){
 const panel=document.getElementById(button.getAttribute('aria-controls'));
 button.setAttribute('aria-expanded',String(expanded));
 panel.inert=!expanded;
 panel.classList.toggle('open',expanded);
}
export function togglePlanFold(btn,key){
 const open=btn.getAttribute('aria-expanded')!=='true';
 if(key==='goals')S.goalsOpen=open;
 else{
  const old=view().querySelector('[data-strand-fold][aria-expanded=true]');
  if(old&&old!==btn)setFold(old,false);
  S.openStrand=open?key:'';
 }
 setFold(btn,open);
}
export function strandSection(k){const it=S.plan.items.filter(x=>x.p===k);const pct=strandPct(k);const open=S.openStrand===k;const done=it.reduce((n,x)=>n+Math.min(x.d,x.t),0),tot=it.reduce((n,x)=>n+x.t,0);
 return `<div class="card" style="padding:0;margin-bottom:10px;overflow:hidden"><button class="row" style="width:100%;text-align:left;padding:14px 16px;gap:12px" data-strand-fold aria-controls="fold-${k}" onclick="togglePlanFold(this,'${k}')" aria-expanded="${open}">
 <span class="grow">${strandMeter(k,pct,{label:`${done}/${tot}`})}</span>
 <span class="fold-arrow">${I('chev',16,'var(--tx3)')}</span></button>
 <div id="fold-${k}" class="fold ${open?'open':''}" ${open?'':'inert'}><div class="fold-clip"><div class="list inset-section" style="padding:4px 16px 8px">${it.map(itemRow).join('')}</div></div></div></div>`}
export function dayView(){const it=S.plan.items;return DAYS7.map((day,i)=>{const date=BLOCK.today===i?'Today':`${day} ${9+i}`;const ins=it.filter(x=>x.w==='plait').flatMap(instances).filter(z=>z.i===i).sort((a,b)=>toMinM(a.time)-toMinM(b.time));
 const habits=it.filter(x=>x.w==='own'&&x.days.includes(day)).map(x=>{const h=i<BLOCK.today?x.hist[i]:i===BLOCK.today?(x.id==='sleep'?null:x.today):null;return `<span class="row xs" style="gap:4px;color:${h?'var(--good)':h===0||h===false&&i<=BLOCK.today?'var(--tx3)':'var(--tx2)'}">${h?I('check',12,'currentColor',3):h===0||(h===false&&i<BLOCK.today)?I('x',12,'currentColor',2.4):'<span class="dot" style="width:6px;height:6px;background:var(--s3)"></span>'}${x.n.replace('Drink ','').replace(' hours','h')}</span>`}).join('');
 const icon=s=>s==='done'?`<span style="color:var(--good)">${I('check',15,'currentColor',3)}</span>`:s==='booked'?`<span class="pill cy" style="color:var(--cy)">Booked</span>`:s==='missed'?`<span class="xs dim">Missed</span>`:`<span class="pill">Suggested</span>`;
 return `<div class="card" style="margin-bottom:10px;${i===BLOCK.today?'background:var(--s2);border:0;padding:17px':''}"><div class="between"><span class="lbl" style="${i===BLOCK.today?'color:var(--cy)':''}">${date}</span><span class="xs dim">${ins.length} at Plait</span></div>
 ${ins.map(z=>`<div class="between inset-row" style="padding:9px 0"><div class="row" style="gap:10px"><span class="ic review-strand daily-strand" style="background:${PIL[z.x.p].c}" role="img" aria-label="${PIL[z.x.p].name}">${I(z.x.p)}</span><div><div class="sm" style="font-weight:600">${z.x.n}</div><div class="xs dim">${z.time}</div></div></div>${icon(z.st)}</div>`).join('')||'<div class="xs dim" style="padding:8px 0">Rest day at Plait</div>'}
 <div class="row" style="gap:12px;flex-wrap:wrap;margin-top:10px">${habits}</div></div>`}).join('')}
export function weeksStrip(sel){const H=96;return `<div class="weeks-strip" style="display:flex;gap:5px;align-items:flex-end;height:${H+44}px">${BLOCK.weeks.map((w,i)=>{const n=i+1;const v=n<7?BLOCK.hist[i].s:n===7?planScore():null;const fut=n>7;
 return `<button style="--lag:${i*65}ms;flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;gap:4px" ${fut?'disabled':''} onclick="S.rw=${n};go('review')" aria-label="Week ${n}${v!=null?': '+v+'%':''}">
  <span class="xs num" style="font-size:10px;color:${fut?'transparent':'var(--tx2)'}">${v??''}</span>
  <span class="week-column" style="width:100%;height:${fut?14:Math.max(8,v/100*H)}px;border-radius:4px 4px 0 0;${fut?'border:1px dashed var(--line);border-bottom:0':n===7?'background:var(--cyd);box-shadow:inset 0 0 0 1.5px var(--cy)':`background:${v>=80?'var(--cy)':'#555555'}`};${sel===n?'outline:2px solid #fff;outline-offset:1px':''}"></span>
  <span class="xs week-axis-label" style="font-size:10px;color:${n===7?'var(--cy)':'var(--tx3)'};font-weight:${n===7?700:400}">${n===4||n===8?'✓':''}${n}</span></button>`}).join('')}</div>
 <div class="between xs dim" style="margin-top:6px"><span>✓ check-ins at weeks 4 and 8</span><span>Race day ends week 12</span></div>`}
export function scoreJourney(){const W=340,H=170,pl=30,pr=46,pt=16,pb=26;const pts=[[0,ovr(BLOCK.base)],[4,ovr(BLOCK.w4)]];const done8=S.checkinDone;if(done8)pts.push([8,S.scores.overall]);
 const proj=done8?[[8,S.scores.overall],[12,70]]:[[4,ovr(BLOCK.w4)],[8,66],[12,70]];const tgt=ovr(BLOCK.target);const x=w=>pl+w*(W-pl-pr)/12,y=v=>pt+(H-pt-pb)*(1-(v-50)/30);
 let g='';[50,60,70,80].forEach(v=>{g+=`<line x1="${pl}" x2="${W-pr}" y1="${y(v)}" y2="${y(v)}" stroke="#17171716"/><text x="${pl-6}" y="${y(v)+4}" text-anchor="end" font-size="10" fill="#555555">${v}</text>`});
 [[0,'Sep 28'],[4,'Wk 4'],[8,'Wk 8'],[12,'Dec 21']].forEach(([w,l])=>g+=`<text x="${x(w)}" y="${H-6}" text-anchor="middle" font-size="10" fill="#555555">${l}</text>`);
 g+=`<line x1="${pl}" x2="${W-pr}" y1="${y(tgt)}" y2="${y(tgt)}" stroke="#171717" stroke-opacity=".35" stroke-dasharray="2 4"/><text x="${W-pr+6}" y="${y(tgt)+4}" font-size="11" font-weight="700" fill="#171717">${tgt}</text><text x="${W-pr+6}" y="${y(tgt)+16}" font-size="9" fill="#555555">target</text>`;
 g+=`<g class="journey-trace"><path d="${proj.map((p,i)=>`${i?'L':'M'}${x(p[0])} ${y(p[1])}`).join(' ')}" fill="none" stroke="#171717" stroke-width="2" stroke-dasharray="5 4" opacity=".7"/>`;
 g+=`<path d="${pts.map((p,i)=>`${i?'L':'M'}${x(p[0])} ${y(p[1])}`).join(' ')}" fill="none" stroke="#171717" stroke-width="2.5"/></g>`;
 pts.forEach(p=>g+=`<g class="journey-point" style="--lag:${p[0]*75}ms"><circle cx="${x(p[0])}" cy="${y(p[1])}" r="5" fill="#171717" stroke="#F6F6F6" stroke-width="2"/><text x="${x(p[0])}" y="${y(p[1])-10}" text-anchor="middle" font-size="12" font-weight="700" fill="#171717">${p[1]}</text></g>`);
 proj.slice(1).forEach(p=>{if(!pts.find(q=>q[0]===p[0]))g+=`<g class="journey-point" style="--lag:${p[0]*75}ms"><circle cx="${x(p[0])}" cy="${y(p[1])}" r="4" fill="#F6F6F6" stroke="#171717" stroke-width="2"/><text x="${x(p[0])}" y="${y(p[1])+18}" text-anchor="middle" font-size="11" fill="#555555">${p[1]}</text></g>`});
 return `<svg class="score-journey" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="PLAIT score from ${pts[0][1]} at baseline to ${pts[pts.length-1][1]} now, projected 70 by Dec 21 against a target of ${tgt}">${g}</svg>
 <div class="legend" style="margin-top:6px"><span><span style="width:16px;height:2px;background:var(--cy);display:inline-block"></span>Actual</span><span><span style="width:16px;border-top:2px dashed var(--cy);display:inline-block"></span>Projected</span><span><span style="width:16px;border-top:2px dotted #888;display:inline-block"></span>Target</span></div>`}

SCR.plan=()=>{const ps=planScore(),pace=planPace();const it=S.plan.items;const pl=it.filter(x=>x.w==='plait'),own=it.filter(x=>x.w==='own');
 const sum=a=>a.reduce((n,x)=>n+Math.min(x.d,x.t),0),tot=a=>a.reduce((n,x)=>n+x.t,0);
 return `${tbar('My plan','',`<button class="iconbtn" onclick="S.rw=6;go('review')" aria-label="Weekly reviews">${I('chart',18)}</button>`)}
 <div class="pad"><div class="card glow"><div class="between"><span class="lbl cy">${BLOCK.name}</span><span class="xs muted">${BLOCK.start} – ${BLOCK.end}</span></div>
  <p class="h2" style="margin:8px 0 10px">Week ${BLOCK.cur} of 12</p>
  <div style="display:flex;gap:3px">${BLOCK.weeks.map((_,i)=>`<i style="flex:1;height:6px;border-radius:3px;background:${i<6?'var(--cy)':i===6?'linear-gradient(90deg,var(--cy) 50%,var(--s3) 50%)':'var(--s3)'}"></i>`).join('')}</div>
  <div class="grid2" style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px">
   <button style="text-align:left;background:var(--s2);border-radius:12px;padding:10px 12px" onclick="go('checkin')"><div class="lbl" style="font-size:9px">Next check-in</div><div class="sm" style="font-weight:700;margin-top:2px">Thu, Nov 19</div><div class="xs dim">Week 8 · 3 minutes</div></button>
   <div style="background:var(--s2);border-radius:12px;padding:10px 12px"><div class="lbl" style="font-size:9px">Reassessment</div><div class="sm" style="font-weight:700;margin-top:2px">Mon, Dec 21</div><div class="xs dim">After race day</div></div></div></div>
 <div class="card" style="margin-top:14px;padding:0;overflow:hidden"><button class="row" style="width:100%;text-align:left;padding:14px 16px;gap:12px" aria-controls="fold-goals" onclick="togglePlanFold(this,'goals')" aria-expanded="${!!S.goalsOpen}"><div class="grow"><div class="lbl">My goals</div><div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap">${GOAL_DIANE.map(g=>`<span class="pill goal-chip" style="font-size:10px;--accent:${PIL[g.p].c}">${g.tag}</span>`).join('')}</div></div><span class="fold-arrow">${I('chev',16,'var(--tx3)')}</span></button>
 <div id="fold-goals" class="fold ${S.goalsOpen?'open':''}" ${S.goalsOpen?'':'inert'}><div class="fold-clip"><div style="padding:6px 16px 14px">${GOAL_DIANE.map((g,i)=>`<div class="row" style="padding:12px 0 0;align-items:flex-start;gap:12px"><div class="av" style="width:26px;height:26px;font-size:12px;background:var(--cyd);color:var(--cy)">${i+1}</div><div class="grow"><b style="font:700 15px var(--display)">${g.t}</b><div class="xs muted" style="margin-top:2px">${g.sub}</div></div>${ptag(g.p)}</div>`).join('')}${whyCard(false)}</div></div></div></div></div>
 <div class="sec"><div class="between plan-week-heading"><span class="lbl">This week · Nov 9–15</span><div class="seg plan-view-toggle" role="group" aria-label="Plan view">${[['strand','By strand'],['day','By day']].map(([id,t])=>`<button class="${S.pview===id?'on':''}" aria-pressed="${S.pview===id}" onclick="S.pview='${id}';rerender()">${t}</button>`).join('')}</div></div>
  <div class="card" style="margin-bottom:12px"><div class="row" style="gap:16px">${ring(ps,84,'var(--progress-ink)',`<div><b style="font:700 21px var(--display)">${ps}%</b></div>`)}<div class="grow"><p class="h3" style="margin:0 0 4px">On pace for ${pace}%</p><p class="xs muted" style="margin:0 0 8px">4 days left this week</p>
   <div class="row xs" style="gap:14px"><span><b class="num" style="font-size:13px">${sum(pl)}/${tot(pl)}</b> <span class="muted">at Plait</span></span><span><b class="num" style="font-size:13px">${sum(own)}/${tot(own)}</b> <span class="muted">on your own</span></span></div></div></div>
   <button class="btn" style="margin-top:14px;" onclick="openBookWeek()">${I('cal',16,'#FFFFFF',2.2)} Book my week</button></div>
  ${S.pview==='day'?dayView():PK.map(strandSection).join('')}</div>
 <div class="sec"><div class="between"><span class="lbl">This month · November</span></div><div class="list">${MONTHLY.map(m=>`<div class="it" style="align-items:flex-start"><div class="ic" style="background:${PIL[m.p].c}">${I(m.p,18,PIL[m.p].c,2.1)}</div><div class="grow"><div class="between"><b style="font:700 15px var(--display)">${m.n}</b>${m.st==='done'?`<span style="color:var(--good)">${I('check',15,'currentColor',3)}</span>`:m.st==='booked'?'<span class="pill cy" style="color:var(--cy)">Booked</span>':m.st==='due'?`<button class="btn sm" onclick="go('checkin')">Open</button>`:`<span class="pill">${m.st}</span>`}</div><div class="xs muted" style="margin-top:2px">${m.date}</div>${m.g.length?`<div class="row" style="gap:5px;margin-top:6px">${goalTags(m)}</div>`:''}</div></div>`).join('')}</div></div>
 <div class="sec"><div class="lbl" style="margin-bottom:10px">Coming up in your block</div><div class="card list" style="padding:6px 16px">${AHEAD.map(([d,t,s,p])=>`<div class="it"><div style="width:62px"><div class="xs dim">${d.split(',')[0]}</div><div class="num" style="font-size:13px">${d.split(', ')[1]}</div></div><div class="grow"><b style="font:700 14px var(--display)">${t}</b></div><span class="ic review-strand" style="background:${PIL[p].c}" role="img" aria-label="${PIL[p].name}">${I(p)}</span></div>`).join('')}</div></div>
 <div class="sec"><div class="between" style="margin-bottom:6px"><span class="lbl">Your 12 weeks</span><span class="xs muted">Avg ${Math.round(BLOCK.hist.reduce((n,h)=>n+h.s,0)/6)}% · tap a week</span></div><div class="card">${weeksStrip()}</div></div>
 <div class="sec"><div class="between" style="margin-bottom:6px"><span class="lbl">PLAIT score journey</span><button class="link" onclick="go('progress')">Details</button></div><div class="card"><div class="between" style="margin-bottom:6px"><span class="sm"><b>${S.scores.overall}</b> <span class="muted">now · on pace for</span> <b>70</b> <span class="muted">by Dec 21</span></span></div>${scoreJourney()}</div></div>
 <div class="sec"><div class="lbl" style="margin-bottom:10px">Milestones &amp; rewards</div><div class="card list" style="padding:4px 16px">${rewardRows()}</div></div>
 <div class="sec" style="margin-bottom:28px"><div class="between" style="margin-bottom:10px"><span class="lbl">Plan updates</span><button class="link" onclick="go('changes')">All</button></div>${changeRows(2)}
  <div class="card" style="margin-top:10px"><div class="row" style="gap:10px"><div class="av">CH</div><div class="grow"><div class="lbl cy" style="font-size:9px">Your Weaver</div><b style="font:700 14px var(--display)">Coach Chad</b></div><button class="btn sm ghost" onclick="toast('Message sent to your Weaver, Coach Chad')">${I('msg',14)} Message</button></div></div></div>`};
export function rewardRows(){return REWARDS.map(([t,r,v,mx,st])=>{const got=v>=mx;const claim=st==='claim'&&!S.reward;return `<div class="it" style="align-items:flex-start"><div class="ic" style="color:${got?'var(--cy)':'var(--tx3)'};${got?'background:rgba(23,23,23,.12)':''}">${I(got?'gift':'trophy',18)}</div><div class="grow"><b style="font:700 14px var(--display)">${t}</b><div class="xs muted">${r}</div>${mx>1&&mx!==75?`<div class="bar" style="margin-top:7px;height:5px"><i style="width:${Math.min(100,v/mx*100)}%;background:var(--cy)"></i></div>`:''}<div class="xs ${got?'cy':'dim'}" style="margin-top:4px">${claim?'Ready to claim':st==='claim'?'Claimed · 5 credits added':st}</div></div>${claim?`<button class="btn sm" onclick="S.reward=true;S.credits+=5;rerender();toast('5 bonus credits added')">Claim</button>`:''}</div>`}).join('')}
export function changeRows(n){return CHANGES.slice(0,n||CHANGES.length).map(([d,t,w])=>`<div class="card" style="margin-bottom:8px;padding:12px 14px"><div class="between"><b style="font:700 14px var(--display)">${t}</b><span class="xs dim" style="white-space:nowrap;margin-left:8px">${d}</span></div><div class="xs muted" style="margin-top:4px"><b style="color:var(--tx2)">Why:</b> ${w}</div></div>`).join('')}
SCR.changes=()=>`${tbar('Plan updates',"go(S.tab==='profile'?'profile':'plan')")}<div class="pad"><p class="muted sm" style="margin:4px 0 16px">Every change your Weaver makes to your plan, and why.</p>${changeRows()}</div>`;
export function openBookWeek(){const it=S.plan.items.filter(x=>x.w==='plait');S._bw=S._bw||{};
 const thisWk=it.flatMap(instances).filter(z=>z.st==='sugg');
 const nextWk=it.flatMap(x=>x.days.map(day=>({x,day,time:(x.times&&x.times[day])||x.time})));
 const row=(z,key,wk)=>{const on=S._bw[key]!==false;const alts=ALT[z.x.k]||[z.time];const t=S._bw[key+'t']||z.time;return `<div class="between inset-row" style="padding:10px 0"><button class="row" style="gap:10px;text-align:left" role="checkbox" aria-checked="${on}" onclick="flipCheck(this,'${key}')"><span class="check ${on?'on':''}">${I('check',20,'currentColor',1.5)}</span><span><span class="sm" style="font-weight:600">${z.x.n}</span><br><span class="xs dim">${z.day}${wk?' · '+wk:''}</span></span></button><button class="slot" style="padding:6px 10px" onclick="S._bw['${key}t']='${alts[(alts.indexOf(t)+1)%alts.length]}';openBookWeek()" aria-label="Change time">${t} ${alts.length>1?'↻':''}</button></div>`};
 const keys=[...thisWk.map((z,i)=>'a'+i),...nextWk.map((z,i)=>'b'+i)];const n=keys.filter(k=>S._bw[k]!==false).length;
 openSheet(`<p class="h2" style="margin-bottom:4px">Book my week</p><p class="sm muted" style="margin:0 0 12px">Suggested days and times from your plan. Untick anything, or tap a time to change it.</p>
 ${thisWk.length?`<div class="lbl" style="margin:6px 0 2px">Rest of this week</div>${thisWk.map((z,i)=>row(z,'a'+i)).join('')}`:''}
 <div class="lbl" style="margin:16px 0 2px">Week 8 · Nov 16–22</div>${nextWk.map((z,i)=>row(z,'b'+i,'')).join('')}
 <button class="btn" style="margin-top:16px" data-book-week="${n}" onclick="bookWeekAll(Number(this.dataset.bookWeek))">Book ${n} sessions</button>`)}
export function bookWeekAll(n){S.plan.items.filter(x=>x.w==='plait').forEach(x=>{const s=instances(x).filter(z=>z.st==='sugg').length;x.b=(x.b||0)+s});S.week8Booked=true;S._bw={};closeSheet();rerender();toast(`${n} sessions booked through Nov 22`)}
SCR.review=()=>{const w=S.rw||6;const cur=w===7;const h=cur?{s:planScore(),r:{move:strandPct('move'),mend:strandPct('mend'),mind:strandPct('mind'),maint:strandPct('maint')},note:'Halfway through the week. Engine at noon and Breathwork tonight keep you on pace.'}:BLOCK.hist[w-1];
 const items=S.plan.items.map(x=>{const v=cur?Math.min(x.d,x.t):Math.max(0,Math.min(x.t,Math.round(x.t*h.r[x.p]/100+(x.t>2?((x.id.length%3)-1)*.4:0))));return {x,v}});
 const streak=w>=6?1:w===4?2:w===3?0:0;
 return `${tbar('Weekly review',"go('plan')")}<div class="pad">
 <div class="hscroll" style="padding:0;margin:2px 0 16px">${BLOCK.weeks.slice(0,7).map((d,i)=>`<button data-choice="week" class="chip ${w===i+1?'on':''}" style="flex:none;padding:7px 12px" onclick="S.rw=${i+1};rerender()">Wk ${i+1}</button>`).join('')}</div>
 <div style="text-align:center"><div class="lbl">Week ${w} · ${BLOCK.weeks[w-1]}${cur?' · so far':''}</div><div style="margin:12px auto 0;width:112px">${ring(h.s,112,'var(--progress-ink)',`<span aria-label="Plan score: ${h.s} percent" style="font:700 30px/1 var(--display)">${h.s}%</span>`)}</div>
 <p class="h3" style="margin:12px 0 2px">${cur?`On pace for ${planPace()}%`:h.s>=80?'You hit your 80% goal.':h.s>=70?'Solid week.':'A tougher week.'}</p><p class="sm muted" style="margin:0">${w===6?'Your best week of the block.':w===4?'Month 1 complete.':w===5?'Travel week.':''}</p></div>
 <div class="card" style="margin-top:16px"><div class="lbl" style="margin-bottom:12px">By strand</div><div class="strand-meter-list">${PK.map(k=>strandMeter(k,h.r[k])).join('')}</div></div>
 <div class="card" style="margin-top:12px"><div class="between" style="margin-bottom:8px"><span class="lbl">All 12 weeks</span><span class="xs dim">Goal 80%</span></div>${weeksStrip(w)}</div>
 <div class="lbl" style="margin:20px 0 4px">What you did</div><div class="list">${items.map(({x,v})=>`<div class="it" style="padding:10px 0"><span class="ic review-strand" style="background:${PIL[x.p].c}" role="img" aria-label="${PIL[x.p].name}">${I(x.p)}</span><div class="grow"><div class="sm">${x.n}</div><div class="xs dim">${x.w==='own'?'On your own':'At Plait'}</div></div><span class="num sm">${v}/${x.t}</span>${v>=x.t?I('check',16,'var(--good)',2.6):I('x',16,'var(--tx3)',2.2)}</div>`).join('')}</div>
 <div class="card glow" style="margin-top:16px"><div class="row" style="gap:10px;margin-bottom:6px"><div class="av" style="width:28px;height:28px;font-size:11px">CH</div><span class="lbl cy">Note from your Weaver</span></div><p class="sm" style="margin:0">${h.note}</p></div>
 <div style="height:28px"></div></div>`};
SCR.checkin=()=>{S._ci=S._ci||{move:4,mend:4,mind:3,maint:3};const qs=[['move','How strong and capable have you felt in training?'],['mend','How well have you been recovering between sessions?'],['mind','How confident do you feel about race day?'],['maint','How consistent were your sleep and fueling?']];
 return `${tbar('Week 8 check-in',"go('plan')")}<div class="pad"><p class="muted sm" style="margin:0 0 18px">Due Thu, Nov 19. Four questions. We combine your answers with weeks 5–8 of plan adherence, attendance and Whoop data.</p>
 ${qs.map(([k,q])=>`<div class="card" style="margin-bottom:12px"><div class="row" style="gap:8px;margin-bottom:8px">${ptag(k)}</div><p id="rating-${k}" style="font:700 15px var(--display);margin:0 0 12px">${q}</p><div class="scale" role="group" aria-labelledby="rating-${k}">${[1,2,3,4,5].map(n=>`<button class="${S._ci[k]===n?'on':''}" style="height:44px;font-size:15px" onclick="S._ci['${k}']=${n};rerender()">${n}</button>`).join('')}</div></div>`).join('')}
 <div class="card"><div class="lbl" style="margin-bottom:10px">Pulled in automatically · weeks 5–8</div>${[['Plan adherence','79% average'],['Booked sessions attended','41 of 44'],['Whoop HRV','52 → 58 ms'],['Whoop sleep','6 h 31 m → 6 h 58 m'],['Whoop recovery','58% → 66%']].map(([a,b])=>`<div class="between sm" style="padding:5px 0"><span class="muted">${a}</span><b>${b}</b></div>`).join('')}</div>
 <button class="btn" style="margin-top:16px" onclick="submitCheckin()">Update my PLAIT score</button><div style="height:26px"></div></div>`};
export function submitCheckin(){const w8=BLOCK.w8;PK.forEach(k=>{S.scores[k]=Math.min(99,w8[k]+(S._ci[k]-(k==='move'||k==='mend'?4:3)))});S.scores.overall=ovr(S.scores);S.checkinDone=true;const m=MONTHLY.find(x=>x.id==='check');if(m){m.st='done';m.pay='Completed · score updated'}go('progress');toast('PLAIT score updated')}

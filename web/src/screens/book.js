import { I, PIL, PK, ptag } from '../lib/icons.js';
import { CLASSTYPES, DAYN, HOURS, SERVICES, WOD, dayDate, sched, slots, svBadge, svPay } from '../lib/data.js';
import { S } from '../lib/state.js';
import { choiceBounds, closeSheet, esc, fmtDate, openSheet, rerender, segmentBounds, syncChoices, syncSegments, tabLabel, tbar, toast, view } from '../lib/core.js';
import { SCR } from './registry.js';
import { buyPack } from './profile.js';

/* --- Book ---
 * A compact club timetable. Header: Book, the club as its own switcher, My bookings. Then
 * four named strand tabs (thin underline in the strand color), a seven-day strip, one Filter
 * control, and the day's classes as divided rows: time · class · Book, with coach and pace
 * beneath. Duration and the full description live in the class sheet. Club hours sit in the
 * club sheet; Find a session with Plait and the one category popularity count sit in Filter.
 */
const PACE={strength:'Steady',engine:'Push'};
const CF=[['all','All classes'],['strength','Strength'],['engine','Cardio'],['flow','Flow']];
const coachName=c=>c.replace(/^Coach /,'');
export function bookClub(){const b=S.dd&&window.bookingArea?.(S.dd.intake);return b?.club?b.club.replace(/^Plait /,''):b?'Preston Hollow':'Dallas'}
SCR.book=()=>`${tbar('Book','')}
 <div class="bk-line"><button class="bk-club" onclick="openHours()" aria-haspopup="dialog" aria-label="Club: Plait ${bookClub()}. Change club or see hours">${bookClub()}${I('chevd',14)}</button><button class="bk-mine-btn" onclick="${S.dd?'dnMyBookings()':"go('train')"}">My bookings</button></div>
 <div class="pad" style="padding-top:6px"><div class="booking-strands" role="tablist" aria-label="Strands">${PK.map(id=>{const on=S.bookTab===id,label=PIL[id].name;
   return `<button type="button" role="tab" class="tab${on?' on':''}" data-booking-strand="${id}" style="--tab-fill:${PIL[id].c}" aria-label="${label}" aria-selected="${on}" onclick="selectBookingStrand('${id}',this)">${I(id)}${tabLabel(label)}</button>`}).join('')}</div></div>
 <div class="booking-content">${bookingContent()}</div>`;
export function selectBookingStrand(id){
 if(S.bookTab===id) return;
 S.bookTab=id;
 view().querySelectorAll('.booking-strands .tab').forEach(t=>{const on=t.dataset.bookingStrand===id;t.classList.toggle('on',on);t.setAttribute('aria-selected',on)});
 view().querySelector('.booking-content').innerHTML=bookingContent();
}
function dateStrip(d){return `<div class="week bk-week" role="group" aria-label="Choose a day">${[0,1,2,3,4,5,6].map(o=>{const dt=dayDate(o);return `<button data-choice="date" class="d ${o===d?'on':''}" aria-pressed="${o===d}" aria-label="${fmtDate(dt)}" onclick="S.day=${o};rerender()">${DAYN[dt.getDay()]}<b>${dt.getDate()}</b></button>`}).join('')}</div>`}
const svRow=s=>`<div class="bk-row2" role="group" aria-label="${s.name}"><button class="bk-open" onclick="openService('${s.id}')"><span class="bk-t2">${s.dur} min</span><span class="grow"><b>${s.name}</b><span>${s.d}</span></span></button><span class="bk-act"><button class="btn sm bk-book" onclick="openService('${s.id}')" aria-label="Book ${s.name}">Book</button></span></div>`;
export function bookingContent(){
 const d=S.day;
 const note=`<p class="xs dim" style="margin:16px 20px 26px">1 credit = $10 at member prices. You get 8 credits a month and can bank up to 50.</p>`;
 const svList=p=>`<div class="bk-list">${SERVICES.filter(s=>s.p===p).map(svRow).join('')}</div>`;
 if(S.bookTab==='mend')return `${svList('mend')}${note}`;
 if(S.bookTab==='maint')return `${svList('maint')}${note}`;
 if(S.bookTab==='mind'){
  const flow=[];for(let o=0;o<7&&flow.length<4;o++)sched(o).filter(c=>c.k==='breath'||c.k==='medit').forEach(c=>{if(flow.length<4)flow.push(c)});
  return `<div class="bk-list">${flow.map(c=>classRow(c,true)).join('')}</div><div class="lbl bk-sec">Workshops &amp; courses</div>${svList('mind')}${note}`;
 }
 const f=CF.find(x=>x[0]===S.cf)||CF[0];
 const list=sched(d).filter(c=>S.cf==='all'||(S.cf==='flow'?CLASSTYPES[c.k].p!=='move':c.k===S.cf));
 const mins=t=>{const [h,m]=t.match(/\d+/g).map(Number);return (h%12+(/PM/.test(t)?12:0))*60+m};
 const mineList=window.dianeBookRowsList?.(d)||[];
 const rows=[...list.map(c=>({at:mins(c.time),html:classRow(c)})),...mineList].sort((a,b)=>a.at-b.at).map(r=>r.html).join('');const mine='';
 return `${dateStrip(d)}
 <div class="bk-bar"><b class="bk-dayword">${d===0?'Today':d===1?'Tomorrow':dayDate(d).toLocaleDateString('en-US',{weekday:'long'})}</b><button class="bk-filter${S.cf!=='all'?' on':''}" onclick="openFilter()" aria-haspopup="dialog">${I('filter',14)}${S.cf==='all'?'Filter':`Filter · ${f[1]}`}</button></div>
 ${(()=>{const p=window.popularThisWeek?.();return p&&(S.cf==='all'||S.cf===p.k)&&['strength','engine'].includes(p.k)?`<p class="bk-signal">${I('star',12)}${p.name} is the most booked class here this week · ${p.n} sample bookings</p>`:''})()}
 <div class="bk-list">${mine}${rows||(!mine?`<div class="bk-empty"><p class="sm muted">No ${S.cf==='all'?'':f[1]+' '}classes on ${fmtDate(dayDate(d))}.</p>${S.cf!=='all'?`<button class="btn sm ghost" onclick="S.cf='all';rerender()">Show all classes</button>`:''}</div>`:'')}</div>
 <div class="lbl bk-sec">1:1 training</div>${svList('move')}<div style="height:26px"></div>`;
}
// Class-level social proof, from this week's sample schedule: a weekly slot (same class, time
// and coach) that runs on 4+ days and averages 85%+ full. At most one per day.
const slotKey=c=>`${c.k}|${c.time}|${c.coach}`;
function slotFill(){const m={};for(let o=0;o<7;o++)sched(o).forEach(c=>{const k=slotKey(c);(m[k]??=[]).push(c.taken/c.cap)});return m}
export function standout(off){
 const m=slotFill(),day=sched(off).map(c=>({c,f:m[slotKey(c)]})).filter(x=>x.f.length>=4&&x.f.reduce((n,v)=>n+v,0)/x.f.length>=.85);
 if(!day.length)return null;const top=day.sort((a,b)=>b.f.reduce((n,v)=>n+v,0)/b.f.length-a.f.reduce((n,v)=>n+v,0)/a.f.length)[0];
 return {id:top.c.id,days:top.f.length,avg:Math.round(top.f.reduce((n,v)=>n+v,0)/top.f.length*100)};
}
function classRow(c,withDay){
 const ct=CLASSTYPES[c.k],left=c.cap-c.taken,booked=S.booked.find(b=>b.id===c.id),low=left>0&&left<=2;
 const day=withDay?`${c.off===0?'Today':fmtDate(dayDate(c.off)).split(',')[0]}<br>`:'';
 const name=ct.label||ct.name,star=!withDay&&standout(c.off)?.id===c.id;
 return `<div class="bk-row2${!left?' full':''}" role="group" aria-label="${c.time}, ${name}, with ${coachName(c.coach)}"><button class="bk-open" onclick="openClass('${c.id}')"><span class="bk-t2 num">${day}${c.time}</span><span class="grow"><b>${name}</b><span>with ${coachName(c.coach)}</span>${star?`<span class="bk-proof">${I('star',11)}Popular at ${bookClub()} <em>· sample data</em></span>`:''}</span></button>
  <span class="bk-act">${low&&!booked?`<span class="bk-avail">${left} ${left===1?'spot':'spots'} left</span>`:''}${booked?`<span class="bk-booked">${I('check',13)}Booked</span>`:left?`<button class="btn sm bk-book" onclick="openClass('${c.id}')" aria-label="Book ${name} at ${c.time}${low?`, ${left} left`:''}">Book</button>`:`<button class="bk-wait" onclick="openClass('${c.id}')" aria-label="Class full. Join waitlist for ${name} at ${c.time}">Join waitlist</button>`}</span></div>`;
}
export function openFilter(){
 const pop=window.popularThisWeek?.();
 openSheet(`<div class="bk-sheet"><span class="lbl">Filter classes</span><div class="bk-fopts" role="radiogroup">${CF.map(([id,t])=>`<button role="radio" aria-checked="${S.cf===id}" class="bk-fopt${S.cf===id?' on':''}" onclick="S.cf='${id}';closeSheet();rerender()"><span class="dn-radio" aria-hidden="true"></span><b>${t}</b></button>`).join('')}</div>
  ${S.dd?`<button class="btn ghost" style="margin-top:14px" onclick="closeSheet();dnFindSession()">${I('cal',16)} Find a session with Plait</button>`:''}
  <button class="btn ghost" style="margin-top:8px" onclick="closeSheet()">Done</button></div>`);
}
export function findClass(id){const off=+id.slice(1).split('-')[0];return sched(off).find(c=>c.id===id)}
// Warmer details for the class sheet. Sample comments and ratings, each tied to the workout
// or class they were left on; "members you know" only for members who share attendance.
const COMMUNITY={
 strength:{said:['“Chad checks your setup before the first heavy set. I finally trust my squat.”','Kara M.'],likes:['Setup checked before you load the bar','Working weights from your own 1RM','A short finisher, not a long one'],rating:[4.8,23]},
 engine:{said:['“The row-bike-ball rounds go fast. Scaling options are right on the board.”','Tyler B.'],likes:['Clear scaling on every station','Music that keeps the pace up'],rating:[4.6,18]},
 breath:{said:['“Thirty minutes and I sleep better that night.”','Lena R.'],likes:['Seated or lying down, your choice','Lights low, phones away'],rating:[4.9,14]},
 medit:{said:['“Ava keeps it simple. No experience needed.”','Priya S.'],likes:['Guided start to finish','Mats and blankets set out'],rating:[4.8,11]},
 mobility:{said:['“My hips feel different after one class.”','Chris D.'],likes:['Moves you can repeat at home','Ava adjusts for stiff days'],rating:[4.7,16]}};
function community(c){
 const x=COMMUNITY[c.k];if(!x)return '';const ct=CLASSTYPES[c.k],w=WOD[c.k]?.title,on=w?`${w}`:ct.name;
 const friends=S.dd&&(+c.id.split('-')[1]%4===1)?['Maria','Jen']:null;
 return `<div class="lbl" style="margin:20px 0 8px">From members · sample</div>
  <div class="card bk-comm"><p class="sm" style="margin:0">${x.said[0]}</p><p class="xs muted" style="margin:6px 0 0">${x.said[1]} · after ${esc(on)}</p>
   <div class="bk-rating"><b>${x.rating[0]}</b><span class="xs muted">for ${esc(on)} · ${x.rating[1]} sample ratings</span></div></div>
  <p class="xs muted" style="margin:12px 2px 6px">What regulars like</p><ul class="bk-likes">${x.likes.map(l=>`<li>${l}</li>`).join('')}</ul>
  ${friends?`<div class="bk-friends"><span class="av">MA</span><span class="av">JE</span><span class="sm"><b>${friends.join(' and ')}</b> are going<br><span class="xs muted">They share their class attendance with you</span></span></div>`:''}`;
}
export function openClass(id){const c=findClass(id),ct=CLASSTYPES[c.k],dt=dayDate(c.off);
 openSheet(`<div class="row" style="gap:8px">${ptag(ct.p)}<span class="xs muted">${ct.dur} min · ${ct.room}</span></div><p class="h1" style="margin:12px 0 4px">${ct.name}</p><p class="muted" style="margin:0 0 6px">${fmtDate(dt)} · ${c.time} · with ${coachName(c.coach)}</p><p class="sm" style="margin:0 0 16px">${ct.fmt}</p>
 <div class="card list" style="padding:2px 16px">${c.k==='strength'||c.k==='engine'?`<div class="it"><div class="grow sm">Today's workout</div><span class="sm muted">${WOD[c.k==='strength'?'strength':'engine'].title}</span></div>`:''}<div class="it"><div class="grow sm">Spots</div><span class="sm">${c.cap-c.taken} of ${c.cap} open</span></div><div class="it"><div class="grow sm">Room</div><span class="sm">${ct.room}</span></div>${window.paceTag?`<div class="it"><div class="grow sm">Plait Pace</div><span class="sm">${window.paceTag({strength:'steady',engine:'push'}[c.k]||'easy')} <span class="xs dim">set by ${c.coach.replace(/^Coach /,'')}</span></span></div>`:''}<div class="it"><div class="grow sm">Payment</div><span class="sm" style="color:var(--good);font-weight:600">Included in membership</span></div><div class="it"><div class="grow sm">Counts toward</div><span class="sm">Weekly plan · ${PIL[ct.p].name}</span></div></div>
 ${standout(c.off)?.id===id?`<p class="xs muted" style="margin:12px 2px 0">${I('star',11)} Popular at ${bookClub()}: this time has run ${standout(c.off).avg}% full on average across ${standout(c.off).days} days this week · sample data</p>`:''}${community(c)}<button class="btn" style="margin-top:18px" onclick="confirmClass('${id}')">${c.cap-c.taken?'Confirm booking':'Join waitlist'}</button><p class="xs dim" style="text-align:center;margin-top:10px">Free cancellation up to 6 hours before class</p>`)}
export function confirmClass(id){const c=findClass(id),ct=CLASSTYPES[c.k];S.booked.unshift({id,name:ct.name,time:c.time,when:c.off===0?'Today':fmtDate(dayDate(c.off)),where:`${c.coach} · ${ct.room}`,p:ct.p});
 const it=S.plan&&S.plan.items&&S.plan.items.find(x=>x.k===c.k);if(it&&it.d+(it.b||0)<it.t)it.b=(it.b||0)+1;closeSheet();rerender();const full=!(c.cap-c.taken);toast(full?`On the waitlist · ${ct.name} · ${c.time}`:`<span class="tw"><b>Woven into your week.</b><span>${ct.name} · ${c.off===0?'Today':fmtDate(dayDate(c.off))} · ${c.time}</span></span><button class="dn-toastlink" onclick="go('plan')">View my Plait</button>`)}
export function openService(sid,day){const s=SERVICES.find(x=>x.id===sid);S._day=day||1;const sl=slots(S._day);if(!sl.includes(S._slot))S._slot=sl[Math.min(3,sl.length-1)];const pay=svPay(s);
 openSheet(`<div class="row" style="gap:8px">${ptag(s.p)}<span class="xs muted">${s.dur} min</span></div><p class="h1" style="margin:12px 0 4px">${s.name}</p><p class="muted" style="margin:0 0 18px">${s.d}</p>
 <div class="lbl" style="margin-bottom:8px">Day</div><div class="chips">${[1,2,3,4].map(o=>`<button data-choice="day" class="chip ${o===S._day?'on':''}" onclick="openService('${sid}',${o})">${fmtDate(dayDate(o))}</button>`).join('')}</div>
 <div class="lbl" style="margin:16px 0 8px">Time <span style="text-transform:none;letter-spacing:0;font-weight:400">· during club hours</span></div><div class="chips" id="svt">${sl.map(t=>`<button data-choice="time" class="slot ${t===S._slot?'on':''}" onclick="pickSv(this,'svt');S._slot='${t}'">${t}</button>`).join('')}</div>
 <div class="card list" style="padding:2px 16px;margin-top:18px"><div class="it"><div class="grow sm">Payment</div><div style="text-align:right"><div class="sm" style="font-weight:600;color:${pay.c||pay.usd?'var(--tx)':'var(--good)'}">${pay.label}</div>${pay.sub?`<div class="xs dim">${pay.sub}</div>`:''}</div></div>${pay.c?`<div class="it"><div class="grow sm">Your credits</div><span class="sm">${S.credits} → ${S.credits-pay.c}</span></div>`:''}<div class="it"><div class="grow sm">Drop-in price</div><span class="sm dim" style="text-decoration:line-through">$${s.walk}</span></div></div>
 ${!pay.ok?`<p class="sm" style="color:var(--warn);margin-top:12px">Not enough credits. <button class="link" onclick="buyPack()">Buy a credit pack</button></p>`:''}${S.dd?`<button class="link" style="display:block;margin:12px auto 0" onclick="dnFindSession('${sid}')">Ask Plait about this</button>`:''}
 <button class="btn" style="margin-top:18px" ${pay.ok?'':'disabled'} onclick="confirmService('${sid}')">Confirm booking</button>`)}
export function pickSv(el,g){
 const group=document.getElementById(g);
 const segmented=group.classList.contains('seg');
 const previous=segmented?segmentBounds([group]):choiceBounds(group);
 group.querySelectorAll(':scope > button').forEach(button=>button.classList.toggle('on',button===el));
 if(segmented) syncSegments([group],previous);else syncChoices(group,previous);
}
export function confirmService(sid){const s=SERVICES.find(x=>x.id===sid),pay=svPay(s);if(pay.c)S.credits-=pay.c;if(pay.al)S.allow-=pay.al;if(pay.im)S.imLeft--;if(pay.usd)S.charges.unshift(['Nov 12',s.name,pay.usd,'mend']);
 S.booked.unshift({id:'s'+Date.now(),name:s.name,time:S._slot,when:fmtDate(dayDate(S._day)),where:'Plait Dallas',p:s.p});
 const it=S.plan&&S.plan.items&&S.plan.items.find(x=>x.k===sid);if(it&&it.d+(it.b||0)<it.t)it.b=(it.b||0)+1;closeSheet();rerender();toast(`${s.name} booked`)}
export function openHours(){
 const cur=bookClub(),clubs=S.dd?[['Preston Hollow','Preston Hollow, Dallas','5720 Forest Ln'],['Lakewood','Lakewood, Dallas','6333 E Mockingbird Ln']]:[['Dallas','','3209 Fitzhugh Ave']];
 openSheet(`<div class="bk-sheet"><span class="lbl">Club</span><div class="bk-fopts" role="radiogroup">${clubs.map(([n,area,addr])=>`<button role="radio" aria-checked="${cur===n}" class="bk-fopt${cur===n?' on':''}" onclick="${S.dd&&area?`S.dd.intake&&(S.dd.intake.profile.area='${area}');`:''}closeSheet();rerender()"><span class="dn-radio" aria-hidden="true"></span><b>Plait ${n}</b><span class="xs muted">${addr} · Dallas, TX</span></button>`).join('')}</div>
 <div class="lbl" style="margin:18px 0 6px">Hours · Plait ${cur}</div><div class="card list" style="padding:2px 16px">${HOURS.map(([d,h])=>`<div class="it"><div class="grow sm">${d}</div><span class="sm" style="font-weight:600">${h}</span></div>`).join('')}</div><p class="xs dim" style="margin-top:12px">Wellness services can be booked any time the club is open.</p><button class="btn ghost" style="margin-top:16px" onclick="closeSheet()">Done</button></div>`)}

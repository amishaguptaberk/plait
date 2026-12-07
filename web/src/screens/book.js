import { I, PIL, PK, ptag } from '../lib/icons.js';
import { CLASSTYPES, DAYN, HOURS, SERVICES, WOD, dayDate, sched, slots, svBadge, svPay } from '../lib/data.js';
import { S } from '../lib/state.js';
import { choiceBounds, closeSheet, fmtDate, openSheet, rerender, segmentBounds, syncChoices, syncSegments, tabLabel, tbar, toast, view } from '../lib/core.js';
import { SCR } from './registry.js';
import { buyPack } from './profile.js';

/* --- Book --- */
SCR.book=()=>`${tbar('Club schedule','',`<button class="iconbtn" onclick="openHours()" aria-label="Hours">${I('clock')}</button>`)}
 <div class="pad"><div class="card row" style="padding:12px 14px;margin-bottom:14px"><span class="dot" style="background:var(--good)"></span><span class="sm grow"><b>Open now</b> <span class="muted">· until 8:00 PM</span></span><button class="link" onclick="openHours()">Hours</button></div>
 ${window.dianeBookCard?.()||''}
 <div class="booking-strands" role="group" aria-label="Booking strands">${PK.map(id=>{
   const selected=S.bookTab===id, label=PIL[id].name;
   return `<button type="button" class="tab${selected?' on':''}" data-booking-strand="${id}" style="--tab-fill:${PIL[id].c}" aria-label="${label}" aria-pressed="${selected}" onclick="selectBookingStrand('${id}',this)">${I(id)}${tabLabel(label)}</button>`;
 }).join('')}</div></div>
 <div class="booking-content">${bookingContent()}</div>`;
export function selectBookingStrand(id,button){
 if(S.bookTab===id) return;
 S.bookTab=id;
 for(const item of button.parentElement.children){
   const selected=item===button;
   item.classList.toggle('on',selected);
   item.setAttribute('aria-pressed',String(selected));
 }
 view().querySelector('.booking-content').innerHTML=bookingContent();
 syncChoices(view().querySelector('.booking-content'));
}
export function bookingContent(){
 const d=S.day;
 const svList=(p)=>`<div class="list no-dividers booking-list">${SERVICES.filter(s=>s.p===p).map(s=>`<button class="it" style="width:100%;text-align:left" onclick="openService('${s.id}')"><div class="grow"><b style="font:700 15px var(--display)">${s.name}</b><div class="xs muted">${s.d} · ${s.dur} min</div></div><div style="text-align:right"><div class="sm" style="font-weight:600;color:${svPay(s).c||svPay(s).usd?'var(--tx)':'var(--good)'}">${svBadge(s)}</div><div class="xs dim">Drop-in $${s.walk}</div></div>${I('chev',16,'var(--tx3)')}</button>`).join('')}</div>`;
 const pHead=(p)=>`<div class="row" style="gap:10px;margin:2px 0 6px"><div class="ic" style="background:${PIL[p].c}">${I(p,18,PIL[p].c,2.1)}</div><div><b style="font:700 15px var(--display)">${PIL[p].sub}</b><div class="xs muted">${PIL[p].line}</div></div></div>`;
 const note=`<p class="xs dim" style="margin:16px 0 26px">1 credit = $10 at member prices. You get 8 credits a month and can bank up to 50. From the PLAIT menu.</p>`;
 const flowUp=()=>{let out=[];for(let o=0;o<7&&out.length<4;o++)sched(o).filter(c=>c.k==='breath'||c.k==='medit').forEach(c=>{if(out.length<4)out.push(c)});return out.map(c=>{const ct=CLASSTYPES[c.k],mine=S.booked.find(b=>b.id===c.id);return `<div class="it"><div style="width:84px"><div class="num" style="font-size:13px">${c.off===0?'Today':fmtDate(dayDate(c.off)).split(',')[0]}</div><div class="xs dim">${c.time}</div></div><div class="grow"><b style="font:700 15px var(--display)">${ct.name}</b><div class="xs muted">${c.coach} · ${ct.room}</div></div>${mine?`<span class="pill" style="color:var(--good)">Booked</span>`:`<button class="btn sm" onclick="openClass('${c.id}')">Book</button>`}</div>`}).join('')};
 if(S.bookTab==='mend')return `<div class="sec" style="margin-top:16px">${pHead('mend')}${svList('mend')}${note}</div>`;
 if(S.bookTab==='mind')return `<div class="sec" style="margin-top:16px">${pHead('mind')}<div class="lbl" style="margin:14px 0 2px">Flow classes · breathwork &amp; meditation</div><div class="list no-dividers booking-list">${flowUp()}</div><div class="lbl" style="margin:18px 0 2px">Workshops &amp; courses</div>${svList('mind')}${note}</div>`;
 if(S.bookTab==='maint')return `<div class="sec" style="margin-top:16px">${pHead('maint')}${svList('maint')}${note}</div>`;
 const list=sched(d).filter(c=>S.cf==='all'||(S.cf==='flow'?CLASSTYPES[c.k].p!=='move':c.k===S.cf));
 return `<div class="week" style="margin-top:16px">${[0,1,2,3,4,5,6].map(o=>{const dt=dayDate(o);return `<button data-choice="date" class="d ${o===d?'on':''}" onclick="S.day=${o};rerender()">${DAYN[dt.getDay()]}<b>${dt.getDate()}</b></button>`}).join('')}</div>
 ${window.dianeFindTime?.()||''}<div class="chips" style="padding:16px 20px 0">${[['all','All'],['strength','Strength'],['engine','Engine · Cardio'],['flow','Flow']].map(([id,t])=>`<button data-choice="filter" class="chip ${S.cf===id?'on':''}" onclick="S.cf='${id}';rerender()">${t}</button>`).join('')}</div>
 <div class="sec" style="margin-top:8px"><div class="list no-dividers booking-list">${window.dianeBookRows?.(d)||''}${list.map(c=>{const ct=CLASSTYPES[c.k],left=c.cap-c.taken,mine=S.booked.find(b=>b.id===c.id);return `<div class="it"><div style="width:62px"><div class="num" style="font-size:14px">${c.time.replace(' ','&nbsp;')}</div><div class="xs dim">${ct.dur} min</div></div><div class="grow"><div class="row" style="gap:8px"><span class="dot" style="background:${PIL[ct.p].c}"></span><b style="font:700 15px var(--display)">${ct.label||ct.name}</b></div><div class="xs muted" style="margin:2px 0 0">${ct.fmt}</div><div class="xs muted" style="margin:0 0 6px">${/^Coach /.test(c.coach)?c.coach:'Coach '+c.coach} · ${ct.room}</div><div class="row" style="gap:8px"><div class="bar" style="width:70px"><i style="width:${c.taken/c.cap*100}%;background:${left<=2?'var(--warn)':'var(--tx3)'}"></i></div><span class="xs ${left<=2?'':'dim'}" style="${left<=2?'color:var(--warn)':''}">${left?left+(left===1?' spot left':' spots left'):'Full'}</span></div></div>${mine?`<span class="pill" style="color:var(--good)">Booked</span>`:`<button class="btn sm ${left?'':'ghost'}" onclick="openClass('${c.id}')">${left?'Book':'Waitlist'}</button>`}</div>`}).join('')||'<p class="muted sm">No classes match.</p>'}</div><div class="lbl" style="margin:20px 0 2px">1:1 training</div>${svList('move')}<div style="height:26px"></div></div>`};
export function findClass(id){const off=+id.slice(1).split('-')[0];return sched(off).find(c=>c.id===id)}
export function openClass(id){const c=findClass(id),ct=CLASSTYPES[c.k],dt=dayDate(c.off);
 openSheet(`<div class="row" style="gap:8px">${ptag(ct.p)}<span class="xs muted">${ct.dur} min · ${ct.room}</span></div><p class="h1" style="margin:12px 0 4px">${ct.name}</p><p class="muted" style="margin:0 0 18px">${fmtDate(dt)} · ${c.time} · ${c.coach}</p>
 <div class="card list" style="padding:2px 16px">${c.k==='strength'||c.k==='engine'?`<div class="it"><div class="grow sm">Today's workout</div><span class="sm muted">${WOD[c.k==='strength'?'strength':'engine'].title}</span></div>`:''}<div class="it"><div class="grow sm">Spots</div><span class="sm">${c.cap-c.taken} of ${c.cap} open</span></div><div class="it"><div class="grow sm">Payment</div><span class="sm" style="color:var(--good);font-weight:600">Included in membership</span></div><div class="it"><div class="grow sm">Counts toward</div><span class="sm">Weekly plan · ${PIL[ct.p].name}</span></div></div>
 <button class="btn" style="margin-top:18px" onclick="confirmClass('${id}')">${c.cap-c.taken?'Confirm booking':'Join waitlist'}</button><p class="xs dim" style="text-align:center;margin-top:10px">Free cancellation up to 6 hours before class</p>`)}
export function confirmClass(id){const c=findClass(id),ct=CLASSTYPES[c.k];S.booked.unshift({id,name:ct.name,time:c.time,when:c.off===0?'Today':fmtDate(dayDate(c.off)),where:`${c.coach} · ${ct.room}`,p:ct.p});
 const it=S.plan&&S.plan.items&&S.plan.items.find(x=>x.k===c.k);if(it&&it.d+(it.b||0)<it.t)it.b=(it.b||0)+1;closeSheet();rerender();toast(`Booked ${ct.name} · ${c.time}`)}
export function openService(sid,day){const s=SERVICES.find(x=>x.id===sid);S._day=day||1;const sl=slots(S._day);if(!sl.includes(S._slot))S._slot=sl[Math.min(3,sl.length-1)];const pay=svPay(s);
 openSheet(`<div class="row" style="gap:8px">${ptag(s.p)}<span class="xs muted">${s.dur} min</span></div><p class="h1" style="margin:12px 0 4px">${s.name}</p><p class="muted" style="margin:0 0 18px">${s.d}</p>
 <div class="lbl" style="margin-bottom:8px">Day</div><div class="chips">${[1,2,3,4].map(o=>`<button data-choice="day" class="chip ${o===S._day?'on':''}" onclick="openService('${sid}',${o})">${fmtDate(dayDate(o))}</button>`).join('')}</div>
 <div class="lbl" style="margin:16px 0 8px">Time <span style="text-transform:none;letter-spacing:0;font-weight:400">· during club hours</span></div><div class="chips" id="svt">${sl.map(t=>`<button data-choice="time" class="slot ${t===S._slot?'on':''}" onclick="pickSv(this,'svt');S._slot='${t}'">${t}</button>`).join('')}</div>
 <div class="card list" style="padding:2px 16px;margin-top:18px"><div class="it"><div class="grow sm">Payment</div><div style="text-align:right"><div class="sm" style="font-weight:600;color:${pay.c||pay.usd?'var(--tx)':'var(--good)'}">${pay.label}</div>${pay.sub?`<div class="xs dim">${pay.sub}</div>`:''}</div></div>${pay.c?`<div class="it"><div class="grow sm">Your credits</div><span class="sm">${S.credits} → ${S.credits-pay.c}</span></div>`:''}<div class="it"><div class="grow sm">Drop-in price</div><span class="sm dim" style="text-decoration:line-through">$${s.walk}</span></div></div>
 ${!pay.ok?`<p class="sm" style="color:var(--warn);margin-top:12px">Not enough credits. <button class="link" onclick="buyPack()">Buy a credit pack</button></p>`:''}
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
export function openHours(){openSheet(`<p class="h2" style="margin-bottom:4px">Plait Dallas</p><p class="sm muted" style="margin:0 0 16px">3209 Fitzhugh Ave · Dallas, TX</p><div class="card list" style="padding:2px 16px">${HOURS.map(([d,h])=>`<div class="it"><div class="grow sm">${d}</div><span class="sm" style="font-weight:600">${h}</span></div>`).join('')}</div><p class="xs dim" style="margin-top:12px">Wellness services can be booked any time the club is open.</p><button class="btn ghost" style="margin-top:16px" onclick="closeSheet()">Close</button>`)}

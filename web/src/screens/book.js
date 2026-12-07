import { I, PIL, PK, ptag } from '../lib/icons.js';
import { DAYN, HOURS, dayDate } from '../lib/data.js';
import { S } from '../lib/state.js';
import { choiceBounds, esc, openSheet, rerender, segmentBounds, syncChoices, syncSegments, tabLabel, tbar, view } from '../lib/core.js';
import { DAY_KEYS, DIFFICULTY_LABEL, WHERE_LABEL, activityById, catalogItems, catalogMessage, clock, costLabel, needCatalog } from '../lib/catalog.js';
import { SCR } from './registry.js';

/* --- Book: the club schedule and services, from the B3 catalog. Times are simulated; there is no booking. --- */
const SIMULATED = 'Simulated availability';

SCR.book=()=>`${tbar('Club schedule','',`<button class="iconbtn" onclick="openHours()" aria-label="Hours">${I('clock')}</button>`)}
 <div class="pad"><div class="card row" style="padding:12px 14px;margin-bottom:14px"><span class="dot" style="background:var(--good)"></span><span class="sm grow"><b>Club hours</b> <span class="muted">· Mon–Fri 5:30 AM – 8:00 PM</span></span><button class="link" onclick="openHours()">Hours</button></div>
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

const dayKey=o=>DAY_KEYS[dayDate(o).getDay()];

export function bookingContent(){
 if(!needCatalog())return `<div class="sec" style="margin-top:16px"><p class="muted sm" role="status">${esc(catalogMessage()||'Loading the club schedule…')}</p></div>`;
 const p=S.bookTab,d=S.day,all=catalogItems().filter(a=>a.strand===p);
 const head=`<div class="row" style="gap:10px;margin:2px 0 6px"><div class="ic" style="background:${PIL[p].c}">${I(p,18,PIL[p].c,2.1)}</div><div><b style="font:700 15px var(--display)">${PIL[p].sub}</b><div class="xs muted">${PIL[p].line}</div></div></div>`;
 const row=(a,left,sub)=>`<button class="it" style="width:100%;text-align:left" onclick="openActivity('${a.id}')">${left}<div class="grow"><b style="font:700 15px var(--display)">${esc(a.name)}</b><div class="xs muted">${sub}</div></div><div style="text-align:right"><div class="sm" style="font-weight:600">${esc(costLabel(a.cost))}</div></div>${I('chev',16,'var(--tx3)')}</button>`;
 const list=(title,items,f)=>items.length?`<div class="lbl" style="margin:18px 0 2px">${title}</div><div class="list no-dividers booking-list">${items.map(f).join('')}</div>`:'';
 // Classes running on the chosen day, from the catalog's sample timetable.
 const classes=all.filter(a=>a.kind==='class'&&a.proposable).flatMap(a=>(a.availability?.times?.[dayKey(d)]||[]).map(t=>({a,t}))).sort((x,y)=>x.t.localeCompare(y.t));
 const services=all.filter(a=>a.kind==='service');
 const own=all.filter(a=>['home_session','outdoor_session','habit'].includes(a.kind));
 const clinical=all.filter(a=>!a.proposable);
 return `<div class="week" style="margin-top:16px">${[0,1,2,3,4,5,6].map(o=>{const dt=dayDate(o);return `<button data-choice="date" class="d ${o===d?'on':''}" onclick="S.day=${o};rerender()">${DAYN[dt.getDay()]}<b>${dt.getDate()}</b></button>`}).join('')}</div>
 <div class="sec" style="margin-top:16px">${head}
 <p class="xs dim" style="margin:8px 0 0">${SIMULATED}: class times and capacity are sample data. There is no booking.</p>
 ${classes.length?list('Classes',classes,({a,t})=>row(a,`<div style="width:62px"><div class="num" style="font-size:14px">${clock(t).replace(' ','&nbsp;')}</div><div class="xs dim">${a.duration_minutes} min</div></div>`,`${esc(a.room||'')}${a.availability.capacity?` · capacity ${a.availability.capacity}`:''} · ${SIMULATED}`)):''}
 ${list('At Plait',services,a=>row(a,'',`${esc(a.room||'')} · ${a.duration_minutes} min · ${SIMULATED}`))}
 ${list('On your own',own,a=>row(a,'',a.kind==='habit'?'Daily habit':`${WHERE_LABEL[a.where]} · ${a.duration_minutes} min`))}
 ${clinical.length?`<div class="lbl" style="margin:18px 0 2px">Clinical services · information only</div><div class="list no-dividers booking-list">${clinical.map(a=>`<div class="it"><div class="grow"><b style="font:700 15px var(--display)">${esc(a.name)}</b><div class="xs muted">${esc(a.room||'')} · ${a.duration_minutes} min · ask the front desk</div></div><div class="sm dim">${esc(costLabel(a.cost))}</div></div>`).join('')}</div>`:''}
 <p class="xs dim" style="margin:16px 0 26px">1 credit = $10 at member prices. From the PLAIT menu (sample).</p></div>`;
}

/** Activity detail: everything the catalog knows, and no booking. */
export function openActivity(id){const a=activityById(id);if(!a)return;
 const alt=a.easier_alternative&&activityById(a.easier_alternative);
 const times=a.availability?.times?.[dayKey(S.day)]||[];
 const rowKV=(k,v)=>`<div class="it" style="gap:12px"><div class="sm" style="flex:none">${k}</div><span class="sm grow" style="text-align:right">${v}</span></div>`;
 openSheet(`<div class="row" style="gap:8px">${ptag(a.strand)}<span class="xs muted">${WHERE_LABEL[a.where]}${a.duration_minutes?` · ${a.duration_minutes} min`:''}</span></div>
 <p class="h1" style="margin:12px 0 4px">${esc(a.name)}</p><p class="muted" style="margin:0 0 18px">${esc(a.room||WHERE_LABEL[a.where])}</p>
 <div class="card list" style="padding:2px 16px">
  ${rowKV('Strand',PIL[a.strand].name)}
  ${rowKV('Duration',a.duration_minutes?`${a.duration_minutes} min`:'Daily habit')}
  ${rowKV('Location',a.location?esc(a.location[0].toUpperCase()+a.location.slice(1)):'Anywhere')}
  ${rowKV('Equipment',a.equipment.length?esc(a.equipment.join(', ').replaceAll('_',' ')):'None')}
  ${rowKV('Cost',esc(costLabel(a.cost)))}
  ${rowKV('Difficulty',DIFFICULTY_LABEL[a.difficulty])}
  ${a.availability?rowKV(`${SIMULATED}`,`${times.length?times.map(clock).join(', '):'Not on this day'}${a.availability.capacity?` · capacity ${a.availability.capacity}`:''}`):''}
 </div>
 ${a.instructions.length?`<div class="lbl" style="margin:18px 0 8px">Instructions</div><ol class="sm" style="margin:0;padding-left:20px;line-height:1.6">${a.instructions.map(s=>`<li>${esc(s)}</li>`).join('')}</ol>`:''}
 ${alt?`<div class="lbl" style="margin:18px 0 8px">Easier alternative</div><button class="card row" style="width:100%;text-align:left" onclick="openActivity('${alt.id}')"><div class="grow"><b style="font:700 15px var(--display)">${esc(alt.name)}</b><div class="xs muted">${DIFFICULTY_LABEL[alt.difficulty]} · ${alt.duration_minutes?alt.duration_minutes+' min':'Daily habit'}</div></div>${I('chev',16,'var(--tx3)')}</button>`:''}
 <p class="xs dim" style="margin:16px 0 0">${esc(a.provenance.instructions)} · ${esc(a.provenance.name)}</p>
 <button class="btn ghost" style="margin-top:16px" onclick="closeSheet()">Close</button>`)}

export function pickSv(el,g){
 const group=document.getElementById(g);
 const segmented=group.classList.contains('seg');
 const previous=segmented?segmentBounds([group]):choiceBounds(group);
 group.querySelectorAll(':scope > button').forEach(button=>button.classList.toggle('on',button===el));
 if(segmented) syncSegments([group],previous);else syncChoices(group,previous);
}
export function openHours(){openSheet(`<p class="h2" style="margin-bottom:4px">Plait Dallas</p><p class="sm muted" style="margin:0 0 16px">3209 Fitzhugh Ave · Dallas, TX</p><div class="card list" style="padding:2px 16px">${HOURS.map(([d,h])=>`<div class="it"><div class="grow sm">${d}</div><span class="sm" style="font-weight:600">${h}</span></div>`).join('')}</div><button class="btn ghost" style="margin-top:16px" onclick="closeSheet()">Close</button>`)}

import { I } from './icons.js';
import { S } from './state.js';
import { rerender, view } from './core.js';
import { setFold } from '../screens/plan.js';

export const calendarDialog = document.getElementById('plait-calendar');
export const calendarBody = document.getElementById('calendar-body');
export const dateFields = {
  birthday:{label:'Birthday', get:()=>S.user.dob, set:value=>{S.user.dob=value}},
  race:{label:'Race or competition date', get:()=>S.raceDate, set:value=>{S.raceDate=value}, disabled:()=>S.raceUnknown},
  event:{label:'Event date', get:()=>S.eventDate||'2027-04-17', set:value=>{S.eventDate=value}},
};
export const monthNames = Array.from({length:12},(_,i)=>new Date(2020,i,1).toLocaleDateString('en-US',{month:'long'}));
export const calendarDate = value => value ? new Date(value+'T12:00:00') : new Date();
export const dateValue = date => [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
export const fullDate = date => date.toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'});
export function dateField(key){
  const field=dateFields[key];
  const value=field.get();
  const description=value?fullDate(calendarDate(value)):'Choose a date';
  return `<button type="button" class="date-trigger" data-date-field="${key}" aria-haspopup="dialog" aria-label="${field.label}: ${description}" ${field.disabled?.()?'disabled':''}><span>${description}</span>${I('cal',18)}</button>`;
}
export let openDateKey, calendarMonth;
export function showCalendar(key){
  openDateKey=key;
  const field=dateFields[key];
  const current=calendarDate(field.get());
  calendarMonth=new Date(current.getFullYear(),current.getMonth(),1);
  document.getElementById('calendar-title').textContent=field.label;
  drawCalendar();
  calendarDialog.showModal();
  (calendarBody.querySelector('[aria-pressed="true"]')||calendarBody.querySelector('[data-date]')).focus();
}
export function drawCalendar(keepPanel=false){
  const year=calendarMonth.getFullYear(), month=calendarMonth.getMonth();
  const start=calendarMonth.getDay(), days=new Date(year,month+1,0).getDate();
  const selected=dateFields[openDateKey].get(), today=dateValue(new Date());
  const picker=(key,label)=>`<button type="button" data-picker="${key}" aria-expanded="false" aria-controls="calendar-options" aria-label="${key}: ${label}"><span>${label}</span><span class="fold-arrow">${I('chev')}</span></button>`;
  const blanks=Array.from({length:start},()=>'<span aria-hidden="true"></span>');
  const dates=Array.from({length:days},(_,i)=>{
    const date=new Date(year,month,i+1), iso=dateValue(date);
    return `<button type="button" class="calendar-day" data-date="${iso}" aria-label="${fullDate(date)}" aria-pressed="${iso===selected}" ${iso===today?'aria-current="date"':''}>${i+1}</button>`;
  });
  const markup=`<div class="calendar-nav">
    <button class="iconbtn" data-month-step="-1" aria-label="Previous month">${I('back',18)}</button>
    <div class="calendar-selects">${picker('month',monthNames[month])}${picker('year',year)}</div>
    <button class="iconbtn" data-month-step="1" aria-label="Next month">${I('chev',18)}</button>
  </div><div class="calendar-panel"><div id="calendar-options" class="fold picker-fold" inert><div class="fold-clip"><div class="picker-items"></div></div></div><div class="calendar-grid">
    ${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(day=>`<span class="calendar-weekday">${day}</span>`).join('')}
    ${blanks.join('')}${dates.join('')}
  </div></div>`;
  if(!keepPanel){calendarBody.innerHTML=markup;return}
  const next=document.createElement('div');next.innerHTML=markup;
  calendarBody.querySelector('.calendar-grid').replaceWith(next.querySelector('.calendar-grid'));
  calendarBody.querySelectorAll('[data-picker]').forEach(btn=>{
    const label=next.querySelector('[data-picker="'+btn.dataset.picker+'"]');
    btn.firstElementChild.textContent=label.firstElementChild.textContent;
    btn.setAttribute('aria-label',label.getAttribute('aria-label'));
  });
}
export function closePicker(){
 const active=calendarBody.querySelector('[data-picker][aria-expanded=true]');
 if(!active)return;
 setFold(active,false);
 calendarBody.querySelector('.calendar-grid').inert=false;
 active.focus({preventScroll:true});
}
export function togglePicker(btn){
 const active=calendarBody.querySelector('[data-picker][aria-expanded=true]');
 if(active===btn){closePicker();return}
 active?.setAttribute('aria-expanded','false');
 const month=btn.dataset.picker==='month',year=calendarMonth.getFullYear();
 const selected=month?calendarMonth.getMonth():year,first=Math.min(1900,year);
 const values=month?monthNames:Array.from({length:Math.max(year,new Date().getFullYear()+20)-first+1},(_,i)=>first+i);
 const list=calendarBody.querySelector('.picker-items');
 list.innerHTML=values.map((label,i)=>`<button type="button" data-pick="${month?i:label}" aria-pressed="${(month?i:label)===selected}">${label}</button>`).join('');
 setFold(btn,true);
 calendarBody.querySelector('.calendar-grid').inert=true;
 const chosen=list.querySelector('[aria-pressed=true]');
 list.scrollTop=chosen.offsetTop-list.offsetTop-(list.clientHeight-chosen.offsetHeight)/2;
 chosen.focus({preventScroll:true});
}
calendarDialog.addEventListener('cancel',e=>{
 if(calendarBody.querySelector('[data-picker][aria-expanded=true]')){e.preventDefault();closePicker()}
});
document.getElementById('view').addEventListener('click',event=>{
  const trigger=event.target.closest('[data-date-field]');
  if(trigger) showCalendar(trigger.dataset.dateField);
});
calendarBody.addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(!button) return;
  if(button.dataset.picker){togglePicker(button);return}
  if(button.hasAttribute('data-pick')){
    const month=calendarBody.querySelector('[aria-expanded=true]').dataset.picker==='month';
    const value=Number(button.dataset.pick);
    calendarMonth=new Date(month?calendarMonth.getFullYear():value,month?value:calendarMonth.getMonth(),1);
    closePicker();drawCalendar(true);return;
  }
  if(button.dataset.date){
    dateFields[openDateKey].set(button.dataset.date);
    calendarDialog.close();
    rerender();
    document.querySelector(`[data-date-field="${openDateKey}"]`)?.focus();
    return;
  }
  const step=button.dataset.monthStep;
  calendarMonth=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()+Number(step),1);
  drawCalendar();
  calendarBody.querySelector(`[data-month-step="${step}"]`).focus();
});
calendarBody.addEventListener('keydown',event=>{
  if(event.target.hasAttribute('data-pick')){
    const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-3,ArrowDown:3}[event.key];
    if(!delta)return;
    event.preventDefault();
    const items=[...calendarBody.querySelectorAll('[data-pick]')];
    items[items.indexOf(event.target)+delta]?.focus();return;
  }
  const from=event.target.dataset.date;
  const offset={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[event.key];
  if(!from||!offset) return;
  event.preventDefault();
  const date=calendarDate(from);
  date.setDate(date.getDate()+offset);
  if(date.getMonth()!==calendarMonth.getMonth()){
    calendarMonth=new Date(date.getFullYear(),date.getMonth(),1);
    drawCalendar();
  }
  calendarBody.querySelector(`[data-date="${dateValue(date)}"]`)?.focus();
});

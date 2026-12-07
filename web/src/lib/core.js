import { WORD, I } from './icons.js';
import { S, target } from './state.js';
import { SCR } from '../screens/registry.js';
import { restoreReadingFocus } from '../screens/home.js';
import { openService } from '../screens/book.js';
import { openInbox, openQR } from '../screens/profile.js';
import { demo } from './demo.js';

/* ---------- Core rendering ---------- */
export const view=()=>document.getElementById('view');
export const MAIN={home:'home',plan:'plan',book:'book',train:'train',profile:'profile',diag:'profile',progress:'profile',history:'profile',wallet:'profile',fuel:'profile',goalsP:'profile',integr:'profile',membership:'profile',checkin:'plan',review:'plan',changes:'plan'};
export function go(s,keepScroll){
  S.screen=s;
  if(MAIN[s]) S.tab=MAIN[s];
  render();
  document.querySelectorAll('[data-demo-screen]').forEach(button=>{
    if(button.dataset.demoScreen===s) button.setAttribute('aria-current','true');
    else button.removeAttribute('aria-current');
  });
  if(!keepScroll) view().scrollTop=0;
}
export const tabLabel=label=>`<span class="tab-label" aria-hidden="true"><span class="tab-label-clip"><span class="tab-label-text">${label}</span></span></span>`;
export const appTabs=[['home','home','Home'],['book','cal','Book'],['plan','plan','Plan'],['train','dumb','Log'],['profile','user','Profile']];
export let renderedScreen, renderedWeek;
export function animateProgress(root, replay, previousBars){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const arcs=root.querySelectorAll('.progress-arc');
 const duration=720;
 if(replay)arcs.forEach(arc=>{
   const full=arc.getAttribute('stroke-dasharray'), end=arc.getAttribute('stroke-dashoffset');
   const sweep=arc.animate([{strokeDashoffset:full,opacity:0},{opacity:1,offset:.055},{strokeDashoffset:end,opacity:1}],
     {duration,easing:'cubic-bezier(.32,.04,.18,1)'});
   const number=arc.parentElement.nextElementSibling.querySelector('span,b,:scope > div > div:first-child');
   if(!number || !/^\d+%?$/.test(number.textContent))return;
   const final=number.textContent, suffix=final.endsWith('%')?'%':'';
   number.style.fontVariantNumeric='tabular-nums';
   function count(){
     if(!arc.isConnected)return;
     const fraction=sweep.effect.getComputedTiming().progress;
     if(fraction==null){number.textContent=final;return}
     number.textContent=Math.round(parseInt(final,10)*fraction)+suffix;
     requestAnimationFrame(count);
   }
   count();
 });
 const groups=['.strand-meter-fill','.bar:not(.booking-list .bar) > i'];
 groups.forEach((selector,j)=>{
   const fills=root.querySelectorAll(selector);
   if(!replay && previousBars[j]===fills.length)return;
   fills.forEach((fill,index)=>{
     const target=j===0?fill.parentElement.style.getPropertyValue('--meter-value'):fill.style.width;
     if(!target)return;
     fill.animate([{width:'0%'},{width:target}],{
       delay:(replay&&arcs.length?duration:0)+Math.min(index,7)*85,
       duration:520,fill:'backwards',easing:'cubic-bezier(.22,.65,.25,1)'
     });
   });
 });
}
export function choiceBounds(root){
 const state={};
 root.querySelectorAll('[data-choice].on').forEach(btn=>{
  const row=btn.parentElement,key=btn.dataset.choice;
  const mark=row.querySelector('.choice-fill[data-for="'+key+'"]')||btn.querySelector('b')||btn;
  const rect=mark.getBoundingClientRect(),base=row.getBoundingClientRect();
  state[key]={x:rect.left-base.left+row.scrollLeft,y:rect.top-base.top,w:rect.width,h:rect.height,scroll:row.scrollLeft,focus:btn===document.activeElement};
 });
 return state;
}
export function syncChoices(root,previous={}){
 root.querySelectorAll('[data-choice]').forEach(btn=>{
  btn.setAttribute('aria-pressed',btn.classList.contains('on'));
  const face=btn.querySelector('b')||btn;
  if(!face.querySelector('.choice-label')){
   const label=document.createElement('span');label.className='choice-label';
   label.textContent=face.textContent;face.replaceChildren(label);
  }
  btn.parentElement.classList.add('choice-row');
 });
 root.querySelectorAll('[data-choice].on').forEach(btn=>{
  const key=btn.dataset.choice,row=btn.parentElement,from=previous[key];
  if(!from)return;
  row.scrollLeft=from.scroll;
  if(from.focus)btn.focus({preventScroll:true});
  const group=[...row.querySelectorAll('[data-choice="'+key+'"]')];
  row.querySelector('.choice-fill[data-for="'+key+'"]')?.remove();
  group.forEach(b=>b.classList.remove('in-flight'));
  const face=btn.querySelector('b')||btn,rect=face.getBoundingClientRect(),base=row.getBoundingClientRect();
  const x=rect.left-base.left+row.scrollLeft,y=rect.top-base.top,w=rect.width,h=rect.height;
  const dx=x-from.x,dy=y-from.y;
  if(Math.hypot(dx,dy)<1||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const thumb=document.createElement('span');
  thumb.className='choice-fill';thumb.dataset.for=key;thumb.setAttribute('aria-hidden','true');
  row.append(thumb);group.forEach(b=>b.classList.add('in-flight'));
  const stretch=Math.min(Math.abs(dx)*.17,22),rise=Math.min(Math.abs(dy)*.14,9);
  const frame=(left,top,width,height)=>({left:left+'px',top:top+'px',width:width+'px',height:height+'px'});
  const motion=thumb.animate([frame(from.x,from.y,from.w,from.h),
   {...frame(from.x+dx*.51-(dx<0?stretch:0),from.y+dy*.51-(dy<0?rise:0),(from.w+w)/2+stretch,(from.h+h)/2+rise),offset:.48},
   frame(x,y,w,h)],{duration:340,easing:'cubic-bezier(.24,.68,.29,1)',fill:'both'});
  motion.onfinish=()=>{if(!thumb.isConnected)return;thumb.remove();group.forEach(b=>b.classList.remove('in-flight'))};
 });
}
export function segmentBounds(groups){
 return groups.map(group=>{
   const thumb=group.querySelector('.segment-thumb');
   if(!thumb) return null;
   const box=thumb.getBoundingClientRect(), origin=group.getBoundingClientRect();
   return {left:box.left-origin.left,width:box.width};
 });
}
export function syncSegments(groups,previous=[]){
 groups.forEach((group,index)=>{
   const buttons=[...group.querySelectorAll(':scope > button')];
   const active=buttons.find(button=>button.classList.contains('on'));
   buttons.forEach(button=>button.setAttribute('aria-pressed',String(button===active)));
   if(!active) return;
   let thumb=group.querySelector('.segment-thumb');
   if(!thumb){
     thumb=document.createElement('span');
     thumb.className='segment-thumb';
     thumb.setAttribute('aria-hidden','true');
     group.append(thumb);
   }
   group.classList.add('has-slider');
   thumb.getAnimations().forEach(animation=>animation.cancel());
   const left=active.offsetLeft, width=active.offsetWidth;
   thumb.style.cssText=`left:${left}px;top:${active.offsetTop}px;width:${width}px;height:${active.offsetHeight}px`;
   const from=previous[index];
   if(!from || Math.abs(from.left-left)<1 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
   const distance=left-from.left;
   const stretch=Math.min(Math.abs(distance)*.17,22);
   thumb.animate([
     {left:`${from.left}px`,width:`${from.width}px`},
     {left:`${from.left+distance*.51-(distance<0?stretch:0)}px`,width:`${(from.width+width)/2+stretch}px`,offset:.48},
     {left:`${left}px`,width:`${width}px`}
   ],{duration:340,easing:'cubic-bezier(.24,.68,.29,1)'});
 });
}
window.addEventListener('resize',()=>syncSegments(document.querySelectorAll('#view .seg,#view .scale,#sheet .seg,#sheet .scale')));
export let chartObserver;
export function observeCharts(root){
 chartObserver?.disconnect();
 const charts=root.querySelectorAll('.weeks-strip,.score-journey');
 if(!charts.length || !window.IntersectionObserver || matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 chartObserver=new IntersectionObserver(entries=>{
  for(const {target,intersectionRatio,isIntersecting} of entries){
   if(!isIntersecting)target.classList.remove('chart-visible');
   else if(intersectionRatio>=.2)target.classList.add('chart-visible');
  }
 },{root,rootMargin:'0px 0px -72px 0px',threshold:[0,.2]});
 charts.forEach(chart=>{
  chart.classList.add('chart-watching');
  chartObserver.observe(chart);
 });
}
export function render(){
 const v=view(), fn=SCR[S.screen];
 const entered=S.screen!==renderedScreen;
 const choices=entered?{}:choiceBounds(v);
 const replay=entered||(S.screen==='review'&&renderedWeek!==S.rw);
 const previousBars=[v.querySelectorAll('.strand-meter-fill').length,v.querySelectorAll('.bar:not(.booking-list .bar) > i').length];
 const previous=entered?[]:segmentBounds([...v.querySelectorAll('.seg,.scale')]);
 const focused=document.activeElement?.closest('.seg > button,.scale > button');
 const focusIndex=focused&&v.contains(focused)?[...v.querySelectorAll('.seg > button,.scale > button')].indexOf(focused):-1;
 v.innerHTML=`<div class="fade${entered?' screen-enter':''}">${fn()}</div>`;
 syncChoices(v,choices);
 syncSegments(v.querySelectorAll('.seg,.scale'),previous);
 if(!entered && focusIndex>=0) v.querySelectorAll('.seg > button,.scale > button')[focusIndex]?.focus({preventScroll:true});
 animateProgress(v,replay,previousBars);
 observeCharts(v);
 renderedWeek=S.rw;
 renderedScreen=S.screen;
 const tb=document.getElementById('tabbar'), on=!!MAIN[S.screen];
 tb.classList.toggle('on',on);v.classList.toggle('tabs',on);
 if(on){
   if(!tb.firstElementChild){
     tb.innerHTML=appTabs.map(([id,ic,label])=>`<button class="tab" type="button" data-app-tab="${id}" onclick="go('${id}')" aria-label="${label}">${I(ic)}${tabLabel(label)}</button>`).join('');
   }
   for(const button of tb.children){
     const current=button.dataset.appTab===S.tab;
     button.classList.toggle('on',current);
     if(current) button.setAttribute('aria-current','page');
     else button.removeAttribute('aria-current');
   }
 }
 if(fn.after)fn.after();
}
export function rerender(){const y=view().scrollTop;render();view().scrollTop=y}
export let tt;export function toast(m){const t=document.getElementById('toast');t.innerHTML=I('check',18,'currentColor',2.4)+m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),2200)}
export let sheetResize;
export function openSheet(markup){
 const sheet=document.getElementById('sheet');
 const backdrop=document.getElementById('sheetbg');
 const alreadyOpen=sheet.classList.contains('on');
 const choices=alreadyOpen?choiceBounds(sheet):{};
 const previousHeight=sheet.getBoundingClientRect().height;
 const previousScroll=sheet.scrollTop;
 const focused=sheet.contains(document.activeElement) ? document.activeElement : null;
 const focusText=focused?.textContent.trim();
 const focusInDays=focused?.matches('.chip') && focused.getAttribute('onclick')?.startsWith('openService(');
 sheetResize?.cancel();
 sheetResize=null;
 sheet.innerHTML='<div class="grab"></div>'+markup;
 sheet.classList.add('on');
 backdrop.classList.add('on');
 sheet.inert=false;
 syncChoices(sheet,choices);
 syncSegments(sheet.querySelectorAll('.seg,.scale'));
 if(!alreadyOpen){
   sheet.scrollTop=0;
   return;
 }
 const nextHeight=sheet.getBoundingClientRect().height;
 sheet.scrollTop=previousScroll;
 if(focusText){
   const buttons=[...sheet.querySelectorAll('button')];
   const selected=focusInDays ? buttons.find(button=>button.matches('.chip.on') && button.textContent.trim()===focusText) : buttons.find(button=>button.textContent.trim()===focusText);
   selected?.focus({preventScroll:true});
 }
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches && Math.abs(previousHeight-nextHeight)>1){
   sheetResize=sheet.animate([{height:previousHeight+'px'},{height:nextHeight+'px'}],{
     duration:285,easing:'cubic-bezier(.22,1,.36,1)'
   });
 }
}
export function closeSheet(){
 restoreReadingFocus();
 const sheet=document.getElementById('sheet');
 sheet.classList.remove('on');
 sheet.inert=true;
 document.getElementById('sheetbg').classList.remove('on');
}
export function tbar(title,back,right=''){
  if(!back){
    return `<div class="topbar"><span style="width:38px"></span><div class="lbl" style="color:var(--tx)">${title}</div>${right||'<span style="width:38px"></span>'}</div>`;
  }
  return `<header class="topbar detail-header">
    <button class="iconbtn" type="button" onclick="${back}" aria-label="Back">${I('back',20)}</button>
    <h1 class="detail-title">${title}</h1>
    ${right}
  </header>`;
}
export const brandTop=(streak)=>`<div class="topbar member-top"><button class="iconbtn" onclick="openQR()" aria-label="Check in">${I('qr',20)}</button><img class="logo" src="${WORD}" alt="PLAIT"><div class="member-tools">${streak ? `<span class="member-streak" role="img" aria-label="${streak}-week streak"><span aria-hidden="true">🔥</span>${streak}</span>` : ''}<button class="iconbtn" onclick="openInbox()" aria-label="Notifications" style="position:relative">${I('bell',20)}<span style="position:absolute;top:8px;right:9px;width:8px;height:8px;border-radius:50%;background:var(--cy)"></span></button></div></div>`;
export const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const fmtDate=(d)=>d.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});

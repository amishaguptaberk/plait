import { I } from '../lib/icons.js';
import { CH, WOD } from '../lib/data.js';
import { S } from '../lib/state.js';
import { closeSheet, esc, openSheet, rerender, tbar, toast } from '../lib/core.js';
import { SCR } from './registry.js';
import { pickSv } from './book.js';

/* --- Train --- */
SCR.train=()=>{const w=WOD[S.track],me=S.logged[S.track];
 let lb=w.lb.map((r,i)=>({id:S.track+i,n:r[0],g:r[1],a:r[2],v:r[3],rx:r[4],b:r[5]}));
 if(me)lb.push({id:'me',n:`${S.user.first}${S.user.last?' '+S.user.last[0]+'.':''}`,g:S.user.sex==='Male'?'M':'F',a:S.dd?52:34,v:me.v,rx:me.rx,b:me.b||0,me:true});
 lb=lb.filter(r=>(S.lbg==='all'||r.g===S.lbg)&&(S.lba==='all'||(S.lba==='u35'?r.a<35:S.lba==='35'?r.a>=35&&r.a<45:r.a>=45)));
 const tsec=v=>{const [m,s]=String(v).split(':');return +m*60+(+s)};
 lb.sort((a,b)=>(b.rx-a.rx)||(w.kind==='time'?tsec(a.v)-tsec(b.v):b.v-a.v));
 return `${tbar('Log','',`<button class="iconbtn" onclick="openPRs()" aria-label="PRs">${I('trophy',18)}</button>`)}
 ${window.dianeLogTop?.()||''}${S.dd&&S.lbView!=='board'?'':`<div class="pad"><div class="seg">${[['strength','Strength'],['engine','Engine']].map(([id,t])=>`<button class="${S.track===id?'on':''}" onclick="S.track='${id}';rerender()">${t}</button>`).join('')}</div></div>
 <div class="sec" style="margin-top:16px"><div class="card strand-surface" style="--accent:var(--move)"><div class="between"><span class="lbl cy">Thu, Nov 12 · ${S.track==='strength'?'Strength':'Engine'} track</span><span class="xs dim">${S.track==='strength'?'60':'45'} min</span></div>
 <p class="h1" style="margin:10px 0 2px">${w.title}</p><p class="xs dim" style="margin:0 0 12px">${w.by}</p>${metricStrip(wodCells(w,me),'openWodDetails()')}<div style="height:14px"></div><div class="wod">${S.dd?w.body.replace(/\nYour 1RM:[^\n]*/,''):w.body}</div>
 <div class="workout-score" style="margin:16px 0 0;padding-top:14px">${me?`<div class="between"><div><div class="lbl">Your score</div><div style="font:700 24px var(--display);margin-top:2px">${me.v}${w.unit?' '+w.unit:''} <span class="pill">${me.rx?'Rx':'Scaled'}</span></div></div><button class="btn sm ghost" onclick="openLog()">Edit</button></div>`:`<button class="btn" onclick="openLog()">${I('plus',18,'#FFFFFF',2.4)} Log my score</button>`}</div></div></div>
 <div class="sec"><div class="between" style="margin-bottom:10px"><span class="lbl">Today's leaderboard · ${w.measure}</span><span class="xs dim">${lb.length} athletes</span></div>
 <div class="chips" style="margin-bottom:8px">${[['all','All'],['F','Women'],['M','Men']].map(([id,t])=>`<button data-choice="gender" class="chip ${S.lbg===id?'on':''}" style="padding:6px 12px;font-size:13px" onclick="S.lbg='${id}';rerender()">${t}</button>`).join('')}${[['all','All ages'],['u35','<35'],['35','35–44'],['45','45+']].map(([id,t])=>`<button data-choice="age" class="chip ${S.lba===id?'on':''}" style="padding:6px 12px;font-size:13px" onclick="S.lba='${id}';rerender()">${t}</button>`).join('')}</div>
 ${whereYouStand(lb,w,me)}
 ${lb.map((r,i)=>{const on=S.bumps[r.id];return `<div class="lb-row ${r.me?'me':''}${S.lbSel===r.id?' sel':''}" data-lb="${r.id}"><span class="rank">${i+1}</span><div class="av" style="${r.me?'background:var(--cy);color:#FFFFFF':''}">${esc(r.n.split(' ').map(x=>x[0]).join(''))}</div><div class="grow"><b style="font:700 14px var(--display)">${esc(r.n)}${r.me?' (you)':''}</b><div class="xs dim">${r.g==='F'?'W':'M'} · ${r.a} · ${r.rx?'Rx':'Scaled'}</div></div><span class="num" style="width:62px;text-align:right">${r.v}${w.unit?' '+w.unit:''}</span>${r.me?`<span class="bump">${I('fist',14)} ${r.b}</span>`:`<button class="bump ${on?'on':''}" data-kudos="${r.id}" onclick="bump('${r.id}',this)" onpointerdown="kudosDown(event,this)" onpointerup="kudosCancel()" onpointerleave="kudosCancel()" onkeydown="kudosKey(event,this)" oncontextmenu="return false" aria-label="Kudos for ${esc(r.n)}${on?'. Hold or press Delete to remove':''}" aria-pressed="${on?'true':'false'}">${I('fist',14)} ${r.b+(on?1:0)}</button>`}</div>`}).join('')}</div>`}
 ${S.dd&&S.lbView!=='board'?'<div style="height:26px"></div>':`<div class="sec"><span class="lbl">Community</span><div class="list no-dividers" style="margin-top:4px">${[['CH','Coach Chad','gave Kara M. kudos for a 10 lb squat PR','2h','var(--cy)'],['JW','Jordan W.','hit 100 classes 🎉','5h',''],['PS','Priya S.','completed 4 weeks on plan','Yesterday','']].map(([a,n,t,tm,c])=>`<div class="it"><div class="av" style="${c?'background:var(--cyd);color:var(--cy)':''}">${a}</div><div class="grow sm"><b>${n}</b> <span class="muted">${t}</span><div class="xs dim">${tm}</div></div><button class="bump" aria-pressed="false" aria-label="Kudos for ${n}" onclick="feedBump(this)" onpointerdown="kudosDown(event,this)" onpointerup="kudosCancel()" onpointerleave="kudosCancel()" onkeydown="kudosKey(event,this)" oncontextmenu="return false">${I('fist',14)}</button></div>`).join('')}</div><div style="height:26px"></div></div>`}`};
// Metric strip: one cell per thing this session actually measured or scheduled.
// cells: [{icon, value, label, empty}] — a missing value shows as a quiet dash, never a zero.
export function metricStrip(cells,onclick,accent='var(--move)'){
 const inner=cells.map(c=>`<span class="mstrip-cell${c.empty?' empty':''}${c.fresh?' fresh':''}"><span class="mstrip-ic">${c.icon}</span><b>${c.empty?'—':c.value}</b><span>${c.empty?c.label+' · not logged':c.label}</span></span>`).join('');
 // Without a destination it's a plain readout (e.g. already inside the details sheet).
 return onclick?`<button class="mstrip" data-n="${cells.length}" style="--accent:${accent}" onclick="${onclick}" aria-label="Session details: ${cells.map(c=>`${c.label} ${c.empty?'not logged':c.value}`).join(', ')}">${inner}</button>`:`<div class="mstrip" data-n="${cells.length}" style="--accent:${accent}">${inner}</div>`;
}
// The club workout's strip: scheduled length, reported effort, and what the workout measures.
function wodCells(w,me){
 const ct=S.track==='strength'?{dur:60}:{dur:45};
 const cells=[{icon:I('clock',14),value:`${ct.dur} min`,label:'Scheduled'},{icon:I('flame',14),value:me&&me.effort?`${me.effort}/10`:'',label:'Effort',empty:!(me&&me.effort)}];
 if(S.track==='strength'){if(!S.dd)cells.push({icon:I('dumb',14),value:'140 lb',label:'Working weight'});if(me)cells.push({icon:I('trophy',14),value:`${me.v} lb`,label:'Heaviest set'})}
 else cells.push({icon:I('clock',14),value:me?me.v:'',label:'Total time',empty:!me});
 return cells;
}
export function openWodDetails(){
 const w=WOD[S.track],me=S.logged[S.track];
 const rows=[['Length',`${S.track==='strength'?60:45} minutes`,'Club schedule'],['Effort',me&&me.effort?`${me.effort}/10`:'Not logged','You'],
  ...(S.track==='strength'?[...(S.dd?[]:[['Working weight','140 lb (75% of your 185 lb 1RM)','Coach Chad’s programming']]),['Heaviest set of 5',me?`${me.v} lb · ${me.rx?'Rx':'Scaled'}`:'Not logged','You']]:[['Total time',me?`${me.v} · ${me.rx?'Rx':'Scaled'}`:'Not logged','You']])];
 openSheet(`<span class="lbl">${w.measure}</span><p class="h2" style="margin:6px 0 12px">${w.title}</p>
  <div class="card list" style="padding:2px 16px">${rows.map(([a,b,src])=>`<div class="it"><div class="grow"><div class="sm" style="font-weight:600">${a}</div><div class="xs dim">Source: ${src}</div></div><span class="sm">${b}</span></div>`).join('')}</div>
  <button class="btn ghost" style="margin-top:14px" onclick="closeSheet();openLog()">${me?'Edit your log':'Log a result'}</button>`)}
// Where you stand: one dot per comparable entry today. Comparable means the same lift and
// scoring rule (this track) and the same variation (Rx with Rx, Scaled with Scaled), inside
// the gender and age filters above. Raw values, no binning: every dot is a real result.
const tsecs=v=>{const [m,s]=String(v).split(':');return +m*60+(+s)};
export function whereYouStand(lb,w,me){
 const rx=me?me.rx!==false:true, time=w.kind==='time', val=r=>time?tsecs(r.v):+r.v;
 const pts=lb.filter(r=>(r.rx!==false)===rx&&!Number.isNaN(val(r)));
  const head=`<div class="wys-head"><span class="xs"><b>${w.measure}</b> · ${rx?'Rx':'Scaled'} · ${pts.length} ${pts.length===1?'result':'results'}</span>${time?'<span class="xs dim">← faster</span>':'<span class="xs dim">heavier →</span>'}</div>`;
 if(!pts.length)return `<div class="wys">${head}<p class="xs dim" style="margin:8px 0 4px">No ${rx?'Rx':'Scaled'} results for these filters yet.</p></div>`;
 const vs=pts.map(val), lo=Math.min(...vs), hi=Math.max(...vs), span=hi-lo;
 const pad=8, x=v=>span?pad+(v-lo)/span*(100-2*pad):50;
 const stack={}, dots=pts.map(r=>{const v=val(r), k=String(v), lvl=(stack[k]=(stack[k]??-1)+1);return {r,v,lvl}});
 const tall=Math.max(...dots.map(d=>d.lvl));
 const fmt=v=>time?`${Math.floor(v/60)}:${String(v%60).padStart(2,'0')}`:`${v}`;
 const mine=dots.find(d=>d.r.me);
 return `<div class="wys">${head}
  <div class="wys-plot" style="height:${38+tall*14}px">
   ${dots.map(d=>`<button class="wys-dot${d.r.me?' me':''}${S.lbSel===d.r.id?' sel':''}" style="left:${x(d.v)}%;bottom:${18+d.lvl*14}px" aria-label="${esc(d.r.n)}${d.r.me?' (you)':''}: ${d.r.v}${w.unit?' '+w.unit:''}" aria-pressed="${S.lbSel===d.r.id}" onclick="lbPick('${d.r.id}')"></button>`).join('')}
   ${mine?`<span class="wys-you" style="left:${x(mine.v)}%;bottom:${30+mine.lvl*14}px">You · ${mine.r.v}${w.unit?' '+w.unit:''}</span>`:''}
   <span class="wys-axis"></span><span class="wys-tick" style="left:${x(lo)}%">${fmt(lo)}</span>${span?`<span class="wys-tick" style="left:${x(hi)}%">${fmt(hi)}${w.unit?' '+w.unit:''}</span>`:''}
  </div>
  ${me?'':`<button class="wys-log" onclick="openLog()">Log a result to see where you land</button>`}</div>`;
}
// Tap a dot: its row gets a quiet highlight and scrolls into view if it's off screen.
export function lbPick(id){
 S.lbSel=S.lbSel===id?null:id;rerender();
 const row=document.querySelector(`[data-lb="${id}"]`);
 if(row&&S.lbSel)row.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
}
// One like per person. The first tap counts it, every tap after that just sends more hearts.
// Press and hold (or Delete / Backspace) removes the like, quietly, with no hearts.
const HOLD_MS=450;
let holdTimer=null,held=false,hintShown=false;
function hintOnce(){if(!hintShown){hintShown=true;toast('Hold to remove your like')}}
export function kudosDown(e,button){
 if(e.button>0||button.getAttribute('aria-pressed')!=='true')return;
 held=false;clearTimeout(holdTimer);
 holdTimer=setTimeout(()=>{held=true;unlike(button)},HOLD_MS);
}
export function kudosCancel(){clearTimeout(holdTimer)}
export function kudosKey(e,button){
 if((e.key==='Delete'||e.key==='Backspace')&&button.getAttribute('aria-pressed')==='true'){e.preventDefault();unlike(button)}
}
function unlike(button){
 const id=button.dataset.kudos;
 if(id){S.bumps[id]=false;rerender();document.querySelector(`[data-kudos="${id}"]`)?.focus({preventScroll:true})}
 else{button.classList.remove('on');button.setAttribute('aria-pressed','false')}
 toast('Like removed');
}
export function bump(id,button){
 clearTimeout(holdTimer);
 if(held){held=false;return}
 const at=button?.getBoundingClientRect();
 if(!S.bumps[id]){S.bumps[id]=true;rerender();hintOnce();document.querySelector(`[data-kudos="${id}"]`)?.focus({preventScroll:true})}
 if(at)kudosHearts(at);
}
export function feedBump(button){
 clearTimeout(holdTimer);
 if(held){held=false;return}
 if(!button.classList.contains('on')){button.classList.add('on');button.setAttribute('aria-pressed','true');hintOnce()}
 kudosHearts(button);
}
// A small burst of hearts rising from a kudos button. Drawn on the screen layer so a re-render can't cut it off.
const HEART='<svg width="100%" height="100%" viewBox="0 0 24 24" style="display:block" fill="currentColor"><path d="M12 22C9 19 1 14 1 7.8A5.96 5.96 0 0 1 12 4.6a5.96 5.96 0 0 1 11 3.2C23 14 15 19 12 22Z"/></svg>';
export function kudosHearts(at){floatBurst(at,(h,i)=>{h.style.color=['#f17bac','#ed518d','#ff9dc6'][i%3];h.innerHTML=HEART})}
// Money signs float up from a Fuel Bar order, like the kudos hearts.
export function moneyBurst(at){floatBurst(at,(h,i,size)=>{h.textContent=['💸','💵','💰','💲','💵'][i%5];h.style.fontSize=`${Math.round(size*1.25)}px`;h.style.lineHeight='1'},1.3)}
function floatBurst(at,draw,grow=1){
 if(at instanceof Element)at=at.getBoundingClientRect();
 const screen=document.getElementById('scr');if(!screen||!at)return;
 const box=screen.getBoundingClientRect(),x=at.left+at.width/2-box.left,y=at.top-box.top;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const hearts=reduced?[[0,18,14,0]]:[[-31,45,11,-20],[-12,69,15,-12],[6,49,12,9],[22,62,13,17],[32,34,9,22]];
 hearts.forEach(([dx,dy,size,angle],i)=>{
  size=Math.round(size*grow);
  const h=document.createElement('span');
  h.className='kudos-heart';h.setAttribute('aria-hidden','true');
  h.style.cssText=`position:absolute;pointer-events:none;z-index:18;left:${x-size/2}px;top:${y-size/2}px;width:${size}px;height:${size}px;opacity:0`;
  draw(h,i,size);
  screen.append(h);
  const pose=(t,sc)=>`translate(${dx*t}px,${-dy*t}px) rotate(${angle*t}deg) scale(${sc})`;
  const frames=reduced?[{opacity:1,transform:pose(1,1)},{opacity:0,transform:pose(1,1)}]:[
   {opacity:0,transform:pose(0,.25)},{offset:.22,opacity:1,transform:pose(.38,1.12)},
   {offset:.64,opacity:1,transform:pose(.84,1)},{opacity:0,transform:pose(1,.65)}];
  const a=h.animate(frames,{duration:reduced?400:670+i*22,delay:i*32,easing:'cubic-bezier(.22,.8,.28,1)'});
  a.onfinish=a.oncancel=()=>h.remove();
 });
}
export function openLog(){const w=WOD[S.track],me=S.logged[S.track]||{};S._rx=me.rx!==false;
 openSheet(`<p class="h2" style="margin-bottom:4px">Log score</p><p class="sm muted" style="margin:0 0 16px">${w.title} · ${w.score}</p>
 <label class="field"><span>${w.score}</span><input id="logv" inputmode="${w.kind==='time'?'text':'numeric'}" placeholder="${w.kind==='time'?'mm:ss':'e.g. 145'}" value="${me.v||(w.kind==='time'?'17:48':'145')}"></label>
 <label class="field"><span>Effort, 1 to 10 (optional)</span><input id="loge" inputmode="numeric" placeholder="e.g. 6" value="${me.effort||''}"></label>
 <div class="seg" id="rxseg"><button class="${S._rx?'on':''}" onclick="S._rx=true;pickSv(this,'rxseg')">Rx</button><button class="${!S._rx?'on':''}" onclick="S._rx=false;pickSv(this,'rxseg')">Scaled</button></div>
 ${S.track==='strength'?`<label class="field" style="margin-top:14px"><span>Notes</span><input placeholder="Felt strong · belt on last 2 sets" value=""></label>`:'<div style="height:14px"></div>'}
 <button class="btn" style="margin-top:6px" onclick="saveLog()">Save to leaderboard</button><p class="xs dim" style="text-align:center;margin-top:10px">Leaderboards are opt-in. Change in Settings.</p>`)}
export function saveLog(){const v=document.getElementById('logv').value.trim();if(!v)return;const e=Math.round(+document.getElementById('loge').value);S.logged[S.track]={v,rx:S._rx,b:2,effort:e>=1&&e<=10?e:null};closeSheet();rerender();toast(S.track==='strength'&&+v>140?'New PR! Back squat 5RM':'Score saved')}
export function openPRs(){openSheet(`<p class="h2" style="margin-bottom:14px">Personal records</p><div class="card list" style="padding:2px 16px">${[['Back squat 1RM','185 lb','Oct 28'],['Deadlift 1RM','245 lb','Oct 21'],['2k row','8:12','Oct 30'],['Strict pull-ups','6','Nov 4'],['Fran','7:48','Oct 23']].map(([a,b,c])=>`<div class="it"><div class="grow"><b style="font:700 14px var(--display)">${a}</b><div class="xs dim">${c}</div></div><span class="num">${b}</span></div>`).join('')}</div><button class="btn ghost" style="margin-top:16px" onclick="closeSheet()">Close</button>`)}

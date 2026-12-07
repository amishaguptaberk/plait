import { I } from '../lib/icons.js';
import { CH, WOD } from '../lib/data.js';
import { S } from '../lib/state.js';
import { closeSheet, esc, openSheet, rerender, tbar, toast } from '../lib/core.js';
import { SCR } from './registry.js';
import { pickSv } from './book.js';

/* --- Train --- */
SCR.train=()=>{const w=WOD[S.track],me=S.logged[S.track];
 let lb=w.lb.map((r,i)=>({id:S.track+i,n:r[0],g:r[1],a:r[2],v:r[3],rx:r[4],b:r[5]}));
 if(me)lb.push({id:'me',n:`${S.user.first}${S.user.last?' '+S.user.last[0]+'.':''}`,g:S.user.sex==='Male'?'M':'F',a:34,v:me.v,rx:me.rx,b:me.b||0,me:true});
 lb=lb.filter(r=>(S.lbg==='all'||r.g===S.lbg)&&(S.lba==='all'||(S.lba==='u35'?r.a<35:S.lba==='35'?r.a>=35&&r.a<45:r.a>=45)));
 const tsec=v=>{const [m,s]=String(v).split(':');return +m*60+(+s)};
 lb.sort((a,b)=>(b.rx-a.rx)||(w.kind==='time'?tsec(a.v)-tsec(b.v):b.v-a.v));
 return `${tbar('Log','',`<button class="iconbtn" onclick="openPRs()" aria-label="PRs">${I('trophy',18)}</button>`)}
 <div class="pad"><div class="seg">${[['strength','Strength'],['engine','Engine']].map(([id,t])=>`<button class="${S.track===id?'on':''}" onclick="S.track='${id}';rerender()">${t}</button>`).join('')}</div></div>
 <div class="sec" style="margin-top:16px"><div class="card strand-surface" style="--accent:var(--move)"><div class="between"><span class="lbl cy">Thu, Nov 12 · ${S.track==='strength'?'Strength':'Engine'} track</span><span class="xs dim">${S.track==='strength'?'60':'45'} min</span></div>
 <p class="h1" style="margin:10px 0 2px">${w.title}</p><p class="xs dim" style="margin:0 0 14px">${w.by}</p><div class="wod">${w.body}</div>
 <div class="workout-score" style="margin:16px 0 0;padding-top:14px">${me?`<div class="between"><div><div class="lbl">Your score</div><div style="font:700 24px var(--display);margin-top:2px">${me.v}${w.unit?' '+w.unit:''} <span class="pill">${me.rx?'Rx':'Scaled'}</span></div></div><button class="btn sm ghost" onclick="openLog()">Edit</button></div>`:`<button class="btn" onclick="openLog()">${I('plus',18,'#FFFFFF',2.4)} Log my score</button>`}</div></div></div>
 <div class="sec"><div class="between" style="margin-bottom:10px"><span class="lbl">Today's leaderboard</span><span class="xs dim">${lb.length} athletes</span></div>
 <div class="chips" style="margin-bottom:8px">${[['all','All'],['F','Women'],['M','Men']].map(([id,t])=>`<button data-choice="gender" class="chip ${S.lbg===id?'on':''}" style="padding:6px 12px;font-size:13px" onclick="S.lbg='${id}';rerender()">${t}</button>`).join('')}${[['all','All ages'],['u35','<35'],['35','35–44'],['45','45+']].map(([id,t])=>`<button data-choice="age" class="chip ${S.lba===id?'on':''}" style="padding:6px 12px;font-size:13px" onclick="S.lba='${id}';rerender()">${t}</button>`).join('')}</div>
 ${lb.map((r,i)=>{const on=S.bumps[r.id];return `<div class="lb-row ${r.me?'me':''}"><span class="rank">${i+1}</span><div class="av" style="${r.me?'background:var(--cy);color:#FFFFFF':''}">${esc(r.n.split(' ').map(x=>x[0]).join(''))}</div><div class="grow"><b style="font:700 14px var(--display)">${esc(r.n)}${r.me?' (you)':''}</b><div class="xs dim">${r.g==='F'?'W':'M'} · ${r.a} · ${r.rx?'Rx':'Scaled'}</div></div><span class="num" style="width:62px;text-align:right">${r.v}${w.unit?' '+w.unit:''}</span>${r.me?`<span class="bump">${I('fist',14)} ${r.b}</span>`:`<button class="bump ${on?'on':''}" onclick="bump('${r.id}')" aria-label="Fist bump">${I('fist',14)} ${r.b+(on?1:0)}</button>`}</div>`}).join('')}</div>
 <div class="sec"><span class="lbl">Community</span><div class="list no-dividers" style="margin-top:4px">${[['CH','Coach Chad','gave Kara M. kudos for a 10 lb squat PR','2h','var(--cy)'],['JW','Jordan W.','hit 100 classes 🎉','5h',''],['PS','Priya S.','completed 4 weeks on plan','Yesterday','']].map(([a,n,t,tm,c])=>`<div class="it"><div class="av" style="${c?'background:var(--cyd);color:var(--cy)':''}">${a}</div><div class="grow sm"><b>${n}</b> <span class="muted">${t}</span><div class="xs dim">${tm}</div></div><button class="bump" onclick="this.classList.toggle('on')">${I('fist',14)}</button></div>`).join('')}</div><div style="height:26px"></div></div>`};
export function bump(id){S.bumps[id]=!S.bumps[id];rerender()}
export function openLog(){const w=WOD[S.track],me=S.logged[S.track]||{};S._rx=me.rx!==false;
 openSheet(`<p class="h2" style="margin-bottom:4px">Log score</p><p class="sm muted" style="margin:0 0 16px">${w.title} · ${w.score}</p>
 <label class="field"><span>${w.score}</span><input id="logv" inputmode="${w.kind==='time'?'text':'numeric'}" placeholder="${w.kind==='time'?'mm:ss':'e.g. 145'}" value="${me.v||(w.kind==='time'?'17:48':'145')}"></label>
 <div class="seg" id="rxseg"><button class="${S._rx?'on':''}" onclick="S._rx=true;pickSv(this,'rxseg')">Rx</button><button class="${!S._rx?'on':''}" onclick="S._rx=false;pickSv(this,'rxseg')">Scaled</button></div>
 ${S.track==='strength'?`<label class="field" style="margin-top:14px"><span>Notes</span><input placeholder="Felt strong · belt on last 2 sets" value=""></label>`:'<div style="height:14px"></div>'}
 <button class="btn" style="margin-top:6px" onclick="saveLog()">Save to leaderboard</button><p class="xs dim" style="text-align:center;margin-top:10px">Leaderboards are opt-in. Change in Settings.</p>`)}
export function saveLog(){const v=document.getElementById('logv').value.trim();if(!v)return;S.logged[S.track]={v,rx:S._rx,b:2};closeSheet();rerender();toast(S.track==='strength'&&+v>140?'New PR! Back squat 5RM':'Score saved')}
export function openPRs(){openSheet(`<p class="h2" style="margin-bottom:14px">Personal records</p><div class="card list" style="padding:2px 16px">${[['Back squat 1RM','185 lb','Oct 28'],['Deadlift 1RM','245 lb','Oct 21'],['2k row','8:12','Oct 30'],['Strict pull-ups','6','Nov 4'],['Fran','7:48','Oct 23']].map(([a,b,c])=>`<div class="it"><div class="grow"><b style="font:700 14px var(--display)">${a}</b><div class="xs dim">${c}</div></div><span class="num">${b}</span></div>`).join('')}</div><button class="btn ghost" style="margin-top:16px" onclick="closeSheet()">Close</button>`)}

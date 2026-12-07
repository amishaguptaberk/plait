import { PMARK, WORD, I, PIL, PK, ptag } from '../lib/icons.js';
import { GOALS, INTAKE, SAMPLE } from '../lib/data.js';
import { S, computeScores, focusPillars, fresh } from '../lib/state.js';
import { esc, go, rerender, tbar, toast, view } from '../lib/core.js';
import { profileTop, ring, strandBars } from '../lib/visuals.js';
import { SCR } from './registry.js';
import { demo, loadMaya } from '../lib/demo.js';
import { dateField } from '../lib/calendar.js';

SCR.welcome=()=>`<div class="fill welcome-page" style="display:flex;flex-direction:column;padding:0 24px 34px;background:radial-gradient(90% 60% at 80% 0%,rgba(23,23,23,.22),transparent 60%),repeating-linear-gradient(135deg,rgba(255,255,255,.02) 0 2px,transparent 2px 16px)">
 <div style="flex:1;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:22px;padding:30px 0 24px">
  <img class="brand-ink" src="${PMARK}" style="height:92px" alt=""><img class="brand-ink" src="${WORD}" style="height:24px" alt="PLAIT">
 </div>
 <p class="h1" style="font-size:22px;margin-bottom:6px">Life is a journey.<br>Let <span class="cy">Plait</span> be your guide.</p>
 <p class="muted" style="margin:0 0 26px">One plan built around you.<br>Train. Recover. Refuel. Connect</p>
 <button class="btn" onclick="go('signup')">Create account</button>
 <button class="btn ghost" style="margin-top:10px" onclick="demo('member')">I already have an account</button>
</div>`;
SCR.signup=()=>`${tbar('Create account',"go('welcome')")}<div class="pad" style="padding-top:12px">
 <p class="h1" style="margin-bottom:6px">Welcome.</p><p class="muted" style="margin:0 0 22px">Let's build your profile. It takes about 15 minutes, start to finish.</p>
 <label class="field"><span>Email</span><input value="${esc(S.user.email)}" oninput="S.user.email=this.value"></label>
 <label class="field"><span>Phone</span><input value="${esc(S.user.phone)}" oninput="S.user.phone=this.value"></label>
 <label class="field"><span>Password</span><input type="password" value="plaitlife2026"></label>
 <button class="btn" style="margin-top:8px" onclick="go('profileSetup')">Continue</button>
 <p class="xs dim" style="text-align:center;margin-top:14px">By creating an account you agree to the <span class="cy">Terms</span> and <span class="cy">Privacy Policy</span>.</p></div>`;
SCR.profileSetup=()=>`${tbar('Profile setup',"go('signup')")}<div class="pad">
 <div class="prog" style="margin:4px 0 20px"><i style="width:10%"></i></div>
 <div class="row" style="gap:10px"><label class="field" style="flex:1"><span>First name</span><input value="${esc(S.user.first)}" oninput="S.user.first=this.value"></label><label class="field" style="flex:1"><span>Last name</span><input value="${esc(S.user.last)}" oninput="S.user.last=this.value"></label></div>
 <label class="field"><span>Birthday</span>${dateField('birthday')}</label>
 <div class="field"><span>Sex</span><div class="seg">${['Female','Male','Other'].map(x=>`<button class="${S.user.sex===x?'on':''}" onclick="S.user.sex='${x}';rerender()">${x}</button>`).join('')}</div></div>
 <p class="xs dim">Used to compare your DEXA and PNOE results to the right reference ranges, and for leaderboard divisions.</p>
 <button class="btn" style="margin-top:14px" onclick="go('intakeIntro')">Next</button></div>`;
SCR.intakeIntro=()=>`${tbar('PLAIT assessment',"go('profileSetup')")}<div class="pad">
 <p class="h1" style="margin:8px 0 8px">Four strands.<br>One you.</p>
 <p class="muted" style="margin:0 0 20px">We'll ask about how you move, recover, think and live. It takes about 10 minutes. Your answers, your DEXA and your PNOE results build your PLAIT profile.</p>
 <div class="stack">${PK.map(k=>`<div class="card row"><div class="ic" style="background:${PIL[k].c};color:var(--tx)">${I(k,20)}</div><div class="grow"><b class="h3" style="font-size:15px">${PIL[k].name}</b><div class="xs muted">${PIL[k].sub} · ${PIL[k].line}</div></div></div>`).join('')}
 <div class="card row" style="border-style:dashed"><div class="ic">${I('social',20,'var(--tx2)')}</div><div class="grow"><b class="h3" style="font-size:15px">Connection</b><div class="xs muted">Community is woven through all four strands.</div></div></div></div>
 <button class="btn" style="margin-top:20px" onclick="S.qi=0;go('intake')">Start assessment</button>
 <button class="link" style="display:block;margin:14px auto 24px" onclick="Object.assign(S.ans,SAMPLE);S.qi=INTAKE.length-1;go('intake')">Demo: fill sample answers →</button></div>`;
export function selectAnswer(index){
 const q=INTAKE[S.qi], old=S.ans[q.id], value=q.o[index].v;
 if(old===value)return;
 S.ans[q.id]=value;
 rerender();
 const choices=view().querySelectorAll('.opt');
 choices.forEach((el,i)=>{if(i===index||q.o[i].v===old)el.classList.add('changed')});
 choices[index].focus({preventScroll:true});
}
export function flipCheck(button,key){
 const on=button.getAttribute('aria-checked')!=='true';
 button.setAttribute('aria-checked',on);
 const mark=button.querySelector('.check');
 mark.classList.toggle('on',on);
 mark.classList.remove('rebound');
 void mark.offsetWidth;
 mark.classList.add('rebound');
 if(key==null){
  S.raceUnknown=on;
  view().querySelector('[data-date-field="race"]').disabled=on;
 }else{
  S._bw[key]=on;
  const sheet=button.closest('#sheet');
  const count=sheet.querySelectorAll('[role=checkbox][aria-checked=true]').length;
  const submit=sheet.querySelector('[data-book-week]');
  submit.textContent='Book '+count+' session'+(count===1?'':'s');
  submit.dataset.bookWeek=count;
 }
}
export function switchControl(label,on,key){
 return `<button class="fluid-switch" role="switch" aria-label="${esc(label)}" aria-checked="${!!on}" onclick="flipSwitch(this,'${key}')"><i></i></button>`;
}
export function flipSwitch(el,key){
 const on=el.getAttribute('aria-checked')!=='true';
 el.setAttribute('aria-checked',on);
 if(key.startsWith('share'))(S.sharing??={})[key]=on;
 else S.wear[key]=on;
}
SCR.intake=()=>{
 const q=INTAKE[S.qi],k=q.p,pi=PK.indexOf(k),inP=INTAKE.filter(x=>x.p===k),idx=inP.indexOf(q),a=S.ans[q.id];
 const opts=q.type==='choice'?`<div role="radiogroup" aria-label="${esc(q.q)}">${q.o.map((o,i)=>`<button style="--accent:${PIL[k].c}" class="opt strand-surface ${a===o.v?'on':''}" role="radio" aria-checked="${a===o.v}" tabindex="${a===o.v||(a==null&&!i)?0:-1}" onkeydown="if(/^Arrow(Up|Down|Left|Right)$/.test(event.key)){event.preventDefault();selectAnswer((${i+q.o.length}+(['ArrowLeft','ArrowUp'].includes(event.key)?-1:1))%${q.o.length})}" onclick="selectAnswer(${i})"><b>${o.t}</b><span class="radio-mark" aria-hidden="true"></span></button>`).join('')}</div>`
 :`<div class="scale">${[1,2,3,4,5].map(n=>`<button class="${a===n?'on':''}" onclick="S.ans['${q.id}']=${n};rerender()">${n}</button>`).join('')}</div><div class="between xs dim" style="margin-top:8px"><span>${q.lo}</span><span>${q.hi}</span></div>`;
 return `${tbar(`${PIL[k].name} · ${idx+1} of ${inP.length}`,"intakeBack()")}<div class="pad">
 <div style="display:flex;gap:6px;margin:4px 0 26px">${PK.map((p,j)=>{const n=INTAKE.filter(x=>x.p===p).length,done=j<pi?n:j>pi?0:idx;return `<div style="flex:1"><div class="prog"><i style="width:${done/n*100}%;background:${PIL[p].c}"></i></div><div style="font:700 9px var(--display);letter-spacing:.12em;margin-top:6px;color:${j===pi?'var(--tx)':'var(--tx2)'};text-transform:uppercase">${PIL[p].name}</div></div>`}).join('')}</div>
 ${q.social?`<span class="pill" style="margin-bottom:12px">${I('social',12)} Connection</span>`:ptag(k)}
 <p class="h3" style="font-size:22px;line-height:1.25;margin:12px 0 6px">${q.q}</p>${q.hint?`<p class="muted sm" style="margin:0 0 18px">${q.hint}</p>`:'<div style="height:14px"></div>'}
 ${opts}
 ${q.follow&&a!=null&&a<q.follow.min?`<label class="field" style="margin-top:8px"><span>${q.follow.label}</span><textarea rows="4" style="height:auto;padding:12px 14px;line-height:1.45;resize:none" placeholder="${q.follow.ph}" oninput="S.ans['${q.id}Note']=this.value">${esc(S.ans[q.id+'Note']||'')}</textarea></label>`:''}
 <button class="btn" style="margin-top:22px" ${a==null?'disabled':''} onclick="intakeNext()">${S.qi===INTAKE.length-1?'Finish assessment':'Next'}</button>
 <p class="xs dim" style="text-align:center;margin:14px 0 24px">Question ${S.qi+1} of ${INTAKE.length} · starter question set for coach review</p></div>`;
};
export function intakeNext(){if(S.qi<INTAKE.length-1){S.qi++;go('intake')}else go('goals')}
export function intakeBack(){if(S.qi>0){S.qi--;go('intake')}else go('intakeIntro')}
SCR.goals=()=>{const n=S.goals.length;return `${tbar('Your goals',"go('intake')")}<div class="pad">
 <p class="h1" style="margin:8px 0 8px">What do you want from Plait?</p><p class="muted" style="margin:0 0 18px">Pick 2 to 4. You'll confirm them once your results are in.</p>
 <div class="chips">${GOALS.map(([id,t])=>`<button class="chip ${S.goals.includes(id)?'on':''}" onclick="toggleGoal('${id}')">${S.goals.includes(id)?I('check',14,'currentColor',2.6):''}${t}</button>`).join('')}</div>
 ${S.goals.includes('other')?`<label class="field" style="margin-top:16px"><span>Tell us more</span><input placeholder="e.g. Hike Kilimanjaro next fall" value="${esc(S.goalOther)}" oninput="S.goalOther=this.value"></label>`:''}
 ${S.goals.includes('race')?`<div class="card" style="margin-top:16px"><div class="lbl" style="margin-bottom:10px">When is your race or competition?</div>${dateField('race')}<button class="row" style="gap:10px;margin-top:12px" role="checkbox" aria-checked="${!!S.raceUnknown}" onclick="flipCheck(this)"><span class="check ${S.raceUnknown?'on':''}">${I('check',20,'currentColor',1.5)}</span><span class="sm">Date unknown — I haven't picked one yet</span></button></div>`:''}
 ${S.goals.includes('event')?`<label class="field" style="margin-top:16px"><span>Event date</span>${dateField('event')}</label>`:''}
 <div class="between" style="margin-top:20px"><span class="sm ${n>=2&&n<=4?'cy':'dim'}">${n} selected</span><span class="xs dim">${n>4?'Choose up to 4':''}</span></div>
 <button class="btn" style="margin-top:12px" ${n<2||n>4?'disabled':''} onclick="go('why')">Next</button><div style="height:24px"></div></div>`};
export function toggleGoal(id){const i=S.goals.indexOf(id);if(i>-1)S.goals.splice(i,1);else if(S.goals.length<4)S.goals.push(id);else toast('Choose up to 4 goals');rerender()}
export const WHYS=['Keep up with my kids','Feel strong and confident','Stay healthy as I age','Perform in my sport','Feel like myself again','Prove something to myself','Set an example for my family','Get my energy back','Be part of a community'];
SCR.why=()=>`${tbar("What's your why?","go('goals')")}<div class="pad">
 <p class="muted" style="margin:0 0 18px">Goals are what you want. Your why is the reason it matters. It keeps you going on hard days, and it helps your Weaver coach you.</p>
 <div class="lbl" style="margin-bottom:10px">Optional · pick any that fit</div>
 <div class="chips">${WHYS.map(w=>`<button class="chip ${S.whyTags.includes(w)?'on':''}" onclick="toggleWhy('${w.replace(/'/g,"\\'")}')">${S.whyTags.includes(w)?I('check',14,'currentColor',2.6):''}${w}</button>`).join('')}</div>
 <label class="field" style="margin-top:20px"><span>In your own words</span><textarea rows="5" style="height:auto;padding:12px 14px;line-height:1.45;resize:none" placeholder="Why does this matter to you right now? What will be different when you get there?" oninput="S.why=this.value">${esc(S.why)}</textarea></label>
 <p class="xs dim" style="margin:-4px 0 0">Only you and your Weaver see this. You can change it any time.</p>
 <button class="btn" style="margin-top:20px" onclick="go('connect')">Next</button>
 <button class="link" style="display:block;margin:14px auto 24px" onclick="S.why=SAMPLE_WHY;S.whyTags=['Keep up with my kids','Stay healthy as I age'];rerender()">Demo: fill a sample why →</button></div>`;
export function toggleWhy(w){const i=S.whyTags.indexOf(w);if(i>-1)S.whyTags.splice(i,1);else S.whyTags.push(w);rerender()}
export const SAMPLE_WHY="I want to keep up with my kids and stop running on empty by 3 PM. My dad had heart problems in his 50s — I want a different story for myself.";
export const whyCard=(edit)=>`<div class="card" style="margin-top:14px;background:var(--s2)"><div class="between"><span class="lbl cy">Your why</span>${edit?`<button class="link" onclick="go('why')">Edit</button>`:''}</div>${S.whyTags.length?`<div class="chips" style="margin:10px 0 2px">${S.whyTags.map(w=>`<span class="pill">${w}</span>`).join('')}</div>`:''}${S.why?`<p style="margin:10px 0 0;font-size:15px;line-height:1.5;font-style:italic">“${esc(S.why)}”</p>`:''}${!S.why&&!S.whyTags.length?`<p class="sm muted" style="margin:8px 0 0">Add the reason behind your goals.</p>`:''}</div>`;
SCR.connect=()=>`${tbar('Diagnostics',"go('why')")}<div class="pad">
 <p class="h1" style="margin:8px 0 8px">See the whole picture.</p><p class="muted" style="margin:0 0 18px">Your DEXA scan and PNOE metabolic test are included when you join and at every renewal. Results flow straight into the app.</p>
 <div class="stack">
 ${[['dexa','DEXA body composition','Body fat, lean mass, bone density, visceral fat','chart'],['pnoe','PNOE metabolic test','Fuel use, resting metabolic rate, HRV, biological age','heart']].map(([id,t,d,ic])=>`<div class="card"><div class="row"><div class="ic" style="color:var(--cy)">${I(ic,20)}</div><div class="grow"><b class="h3" style="font-size:15px">${t}</b><div class="xs muted">${d}</div></div></div>
  <div class="between" style="margin-top:12px"><span class="sm ${S.diag[id]?'cy':'muted'}">${S.diag[id]?(id==='dexa'?'Booked · Sat, Nov 14 · 9:30 AM':'Booked · Sat, Nov 14 · 10:15 AM'):'Not scheduled'}</span><button class="btn sm ${S.diag[id]?'ghost':''}" onclick="S.diag['${id}']=!S.diag['${id}'];rerender()">${S.diag[id]?'Change':'Book'}</button></div></div>`).join('')}
 <div class="card"><div class="row"><div class="ic" style="color:var(--cy)">${I('up',20)}</div><div class="grow"><b class="h3" style="font-size:15px">Upload labs</b><div class="xs muted">Bloodwork from your doctor · via PNOE</div></div><button class="btn sm ${S.diag.labs?'ghost':''}" onclick="S.diag.labs=true;rerender();toast('Annual_labs_Sep2026.pdf uploaded')">${S.diag.labs?'Uploaded':'Upload'}</button></div></div>
 <div class="lbl" style="margin:22px 0 6px">Wearables · synced through PNOE</div>
 <div class="card list" style="padding:4px 16px">${[['whoop','Whoop'],['garmin','Garmin'],['apple','Apple Health']].map(([id,t])=>`<div class="it"><div class="grow"><b style="font:700 15px var(--display)">${t}</b></div>${switchControl(t,S.wear[id],id)}</div>`).join('')}</div>
 </div>
 <button class="btn" style="margin-top:20px" onclick="finishIntake()">See my results</button>
 <p class="xs dim" style="text-align:center;margin:12px 0 24px">Demo: skips ahead to after the DEXA and PNOE results arrive.</p></div>`;
export function finishIntake(){S.scores=computeScores();S.base={...S.scores};if(S.goals.length<2)S.goals=['strength','sleep','stress'];go('analyzing');setTimeout(()=>{if(S.screen==='analyzing')go('results')},1900)}
SCR.analyzing=()=>`<div class="fill" style="display:grid;place-items:center;text-align:center;padding:40px"><div>${ring(72,140,'var(--progress-ink)',`<img class="brand-ink" src="${PMARK}" style="height:44px" alt="">`)}<p class="h2" style="margin-top:26px">Weaving your profile</p><p class="muted sm">Intake · DEXA · PNOE · Whoop · Labs</p></div></div>`;
SCR.results=()=>{const s=S.scores,f=focusPillars();return `${tbar('Your PLAIT profile',"go('connect')")}${profileTop(s)}<div class="pad" style="margin-top:6px">
 <div class="card glow"><div class="lbl cy">Biggest impact</div><p class="h3" style="margin:6px 0 4px">Focus on ${PIL[f[0]].name} and ${PIL[f[1]].name}.</p><p class="sm muted" style="margin:0">These two strands have the largest gap to your goals. Small gains here will lift everything else.</p></div>
 <div class="lbl" style="margin:24px 0 12px">Where you are vs. where you're going</div>
 ${strandBars(s)}
 <div class="card row" style="margin-top:4px"><div class="ic">${I('social',20,'var(--tx2)')}</div><div class="grow"><b style="font:700 14px var(--display)">Connection ${s.social}</b><div class="xs muted">Woven through every strand. Classes and community events count.</div></div></div>
 <p class="xs dim" style="margin:14px 0 0">Scores blend your intake (60%) with objective data from DEXA, PNOE and Whoop (40%). Reviewed by your Weaver.</p>
 <button class="btn" style="margin-top:18px" onclick="go('confirmGoals')">Confirm my goals</button><div style="height:28px"></div></div>`};
SCR.confirmGoals=()=>{const f=focusPillars();return `${tbar('Confirm goals',"go('results')")}<div class="pad">
 <p class="h1" style="margin:8px 0 8px">Lock in your focus.</p><p class="muted" style="margin:0 0 18px">Here's how your goals line up with your results. Reorder or swap anything before we build your plan.</p>
 <div class="goal-list" role="list" aria-label="Your goals in priority order. Drag to reorder.">${S.goals.map((g,i)=>{const G=GOALS.find(x=>x[0]===g);const label=g==='other'&&S.goalOther?S.goalOther:G[1];return `<div class="card row goal-card" role="listitem" data-i="${i}" onpointerdown="goalDragStart(event,this)"><span class="goal-grip" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span><div class="av" style="background:var(--cyd);color:var(--cy)">${i+1}</div><div class="grow"><b style="font:700 15px var(--display)">${esc(label)}</b><div class="row" style="gap:6px;margin-top:4px">${ptag(G[2])}${f.includes(G[2])?'<span class="xs cy">Matches your focus</span>':''}</div></div><div style="display:flex;flex-direction:column;gap:4px"><button class="iconbtn" style="width:30px;height:26px" onclick="mvGoal(${i},-1)" aria-label="Move ${esc(label)} up">${I('back',14).replace('<svg','<svg style="transform:rotate(90deg)"')}</button><button class="iconbtn" style="width:30px;height:26px" onclick="mvGoal(${i},1)" aria-label="Move ${esc(label)} down">${I('back',14).replace('<svg','<svg style="transform:rotate(-90deg)"')}</button></div></div>`}).join('')}</div>
 <button class="link" style="margin:6px 0 0" onclick="go('goals')">+ Change goals</button>
 ${whyCard(true)}
 <div class="card" style="margin-top:18px"><div class="row">${I('info',18,'var(--cy)')}<span class="sm muted">Your plan is drafted from these goals, your scores and PNOE's recommendations, then reviewed by your Weaver, Coach Chad.</span></div></div>
 <button class="btn" style="margin-top:18px" onclick="go('planBuilt')">Build my plan</button><div style="height:28px"></div></div>`};
/* Drag to reorder goals: pointer events so it works with touch, pen and mouse. The arrow buttons stay for keyboards. */
let goalDrag=null;
export function goalDragStart(e,card){
 if(e.button>0||e.target.closest('button'))return;
 const list=card.parentElement,cards=[...list.children],from=cards.indexOf(card);
 const rects=cards.map(c=>c.getBoundingClientRect());
 const step=rects.length>1?rects[1].top-rects[0].top:rects[0].height+10;
 goalDrag={card,cards,from,to:from,startY:e.clientY,step,moved:false,id:e.pointerId};
 card.setPointerCapture(e.pointerId);
 card.addEventListener('pointermove',goalDragMove);
 card.addEventListener('pointerup',goalDragEnd);
 card.addEventListener('pointercancel',goalDragEnd);
}
function goalDragMove(e){
 const d=goalDrag;if(!d||e.pointerId!==d.id)return;
 const dy=e.clientY-d.startY;
 if(!d.moved){if(Math.abs(dy)<4)return;d.moved=true;d.card.classList.add('dragging');d.cards.forEach(c=>c!==d.card&&c.classList.add('shifting'))}
 const max=d.cards.length-1,lo=-d.from*d.step,hi=(max-d.from)*d.step;
 const y=Math.max(lo-12,Math.min(hi+12,dy));
 d.card.style.transform=`translateY(${y}px) scale(1.02)`;
 d.to=Math.max(0,Math.min(max,d.from+Math.round(y/d.step)));
 d.cards.forEach((c,i)=>{if(c===d.card)return;
  const shift=(i>d.from&&i<=d.to)?-d.step:(i<d.from&&i>=d.to)?d.step:0;
  c.style.transform=shift?`translateY(${shift}px)`:''});
}
function goalDragEnd(e){
 const d=goalDrag;if(!d||e.pointerId!==d.id)return;
 goalDrag=null;
 d.card.removeEventListener('pointermove',goalDragMove);d.card.removeEventListener('pointerup',goalDragEnd);d.card.removeEventListener('pointercancel',goalDragEnd);
 if(!d.moved)return;
 if(d.to!==d.from&&e.type!=='pointercancel'){const [g]=S.goals.splice(d.from,1);S.goals.splice(d.to,0,g)}
 rerender();
}
export function mvGoal(i,d){const j=i+d;if(j<0||j>=S.goals.length)return;[S.goals[i],S.goals[j]]=[S.goals[j],S.goals[i]];rerender()}
SCR.planBuilt=()=>`${tbar('Your plan is ready',"go('confirmGoals')")}<div class="fill" style="display:flex;flex-direction:column;justify-content:center;padding:30px 24px;text-align:center">
 <div style="margin:0 auto">${ring(100,120,'var(--progress-ink)',I('check',44,'var(--cy)',2.4))}</div>
 <p class="muted" style="margin:20px 0 6px">Approved by your Weaver, Coach Chad</p>
 <p class="sm dim" style="margin:0 0 30px">A 12-week plan: weekly sessions at Plait, habits on your own, monthly services and a check-in every 4 weeks.</p>
 <div class="card" style="text-align:left;margin-bottom:22px"><div class="row">${I('clock',18,'var(--cy)')}<span class="sm muted"><b style="color:var(--tx)">Demo:</b> next we jump to Maya, a member in week 7 of her 12-week HYROX block, so you can see a plan with real history.</span></div></div>
 <button class="btn" onclick="S=fresh();loadMaya();go('home')">See Maya's plan</button></div>`;

// Splash: the welcome lockup animates itself into place, so there is never a second logo.
// The mark wipes up from the screen's center, the wordmark wipes in, the pair settles,
// then the copy and buttons rise in. Tap, Enter, Escape or Tab skips it.
export function playSplash(){
 const page=view().querySelector('.welcome-page');
 if(!page||matchMedia('(prefers-reduced-motion: reduce)').matches||!page.animate)return;
 const lock=page.firstElementChild,[mark,word]=lock.children;
 const rest=[...page.children].slice(1),animations=[];
 const run=(el,frames,duration,delay=0,easing='cubic-bezier(.22,.8,.24,1)')=>{const a=el.animate(frames,{duration,delay,easing,fill:'both'});animations.push(a);return a};
 let finished=false;
 function finish(){
  if(finished)return;finished=true;
  animations.forEach(a=>a.cancel());
  page.classList.remove('launching');
  rest.forEach(el=>el.inert=false);
  page.removeEventListener('click',finish);
  document.removeEventListener('keydown',skip);
 }
 function skip(e){if(e.key==='Escape'||e.key==='Enter'||e.key==='Tab')finish()}
 page.classList.add('launching');
 rest.forEach(el=>el.inert=true);
 page.addEventListener('click',finish);
 document.addEventListener('keydown',skip);
 const box=document.getElementById('scr').getBoundingClientRect(),a=mark.getBoundingClientRect(),b=word.getBoundingClientRect();
 const y=box.top+box.height/2-(a.top+b.bottom)/2,gap=(b.bottom-a.bottom)/2;
 run(lock,[{transform:`translateY(${y}px)`},{transform:'translateY(0)'}],570,840);
 run(mark,[{clipPath:'inset(100% 0 0 0)',transform:`translateY(${gap+12}px) scale(.88)`},{clipPath:'inset(0 0 0 0)',transform:`translateY(${gap}px) scale(1)`}],510);
 run(mark,[{translate:'0 0'},{translate:`0 ${-gap}px`}],360,360);
 run(word,[{opacity:0,clipPath:'inset(0 100% 0 0)',transform:'translateY(8px)'},{opacity:1,clipPath:'inset(0 0 0 0)',transform:'translateY(0)'}],410,390);
 rest.forEach((el,i)=>run(el,[{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'translateY(0)'}],340,950+i*45));
 animations.at(-1).onfinish=finish;
}

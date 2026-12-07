import { PMARK, WORD, I, PIL, PK, ptag } from '../lib/icons.js';
import { S, fresh } from '../lib/state.js';
import { esc, go, rerender, tbar, toast, view } from '../lib/core.js';
import { ring, strandMeter } from '../lib/visuals.js';
import { assessmentQuestions, questionSet, goalOptions, goalOption, emptyWeek, fieldError, submitAssessment, HEARD_CATEGORY, HEARD_FIELD } from '../lib/assessment.js';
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
 <p class="muted" style="margin:0 0 20px">We'll ask about how you move, recover, think and live. It takes about 10 minutes. Your answers give you a self-reported starting score for each strand.</p>
 <div class="stack">${PK.map(k=>`<div class="card row"><div class="ic" style="background:${PIL[k].c};color:var(--tx)">${I(k,20)}</div><div class="grow"><b class="h3" style="font-size:15px">${PIL[k].name}</b><div class="xs muted">${PIL[k].sub} · ${PIL[k].line}</div></div></div>`).join('')}
 <div class="card row" style="border-style:dashed"><div class="ic">${I('social',20,'var(--tx2)')}</div><div class="grow"><b class="h3" style="font-size:15px">Connection</b><div class="xs muted">Community is woven through all four strands.</div></div></div></div>
 ${S.assessMsg?`<p class="sm" role="status" style="margin:16px 0 0">${esc(S.assessMsg)}</p>`:''}
 <button class="btn" style="margin-top:20px" onclick="startAssessment()">Start assessment</button>
 <button class="link" style="display:block;margin:14px auto 24px" onclick="fillSample()">Demo: fill sample answers →</button></div>`;
export function selectAnswer(index){
 const q=assessmentQuestions()[S.qi], old=S.ans[q.id], value=q.options[index].id;
 if(old===value)return;
 S.ans[q.id]=value;
 if(S.formErr?.field==='answers.'+q.id)S.formErr=null;
 rerender();
 const choices=view().querySelectorAll('.opt');
 choices.forEach((el,i)=>{if(i===index||q.options[i].id===old)el.classList.add('changed')});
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
 const QS=assessmentQuestions();
 if(!QS.length)return `${tbar('PLAIT assessment',"go('intakeIntro')")}<div class="pad"><p class="muted">${esc(S.assessMsg||'Loading the assessment…')}</p><button class="btn" onclick="startAssessment(S.assessKind)">Try again</button></div>`;
 const q=QS[S.qi],k=q.strand,pi=PK.indexOf(k),inP=QS.filter(x=>x.strand===k),idx=inP.indexOf(q),a=S.ans[q.id];
 const last=S.qi===QS.length-1,checkin=S.assessKind==='check_in';
 const opts=q.type==='choice'?`<div role="radiogroup" aria-label="${esc(q.prompt)}">${q.options.map((o,i)=>`<button style="--accent:${PIL[k].c}" class="opt strand-surface ${a===o.id?'on':''}" role="radio" aria-checked="${a===o.id}" tabindex="${a===o.id||(a==null&&!i)?0:-1}" onkeydown="if(/^Arrow(Up|Down|Left|Right)$/.test(event.key)){event.preventDefault();selectAnswer((${i+q.options.length}+(['ArrowLeft','ArrowUp'].includes(event.key)?-1:1))%${q.options.length})}" onclick="selectAnswer(${i})"><b>${esc(o.label)}</b><span class="radio-mark" aria-hidden="true"></span></button>`).join('')}</div>`
 :`<div class="scale">${[1,2,3,4,5].map(n=>`<button class="${a===n?'on':''}" onclick="S.ans['${q.id}']=${n};if(S.formErr?.field==='answers.${q.id}')S.formErr=null;rerender()">${n}</button>`).join('')}</div><div class="between xs dim" style="margin-top:8px"><span>${esc(q.scale.low_label)}</span><span>${esc(q.scale.high_label)}</span></div>`;
 const follow=q.follow_up&&q.follow_up.shown_when.includes(a)?`<label class="field" style="margin-top:8px"><span>${esc(q.follow_up.label)}</span><textarea rows="4" style="height:auto;padding:12px 14px;line-height:1.45;resize:none" placeholder="${esc(q.follow_up.placeholder)}" oninput="S.painNote=this.value">${esc(S.painNote||'')}</textarea></label>`:'';
 return `${tbar(`${PIL[k].name} · ${idx+1} of ${inP.length}`,"intakeBack()")}<div class="pad">
 <div style="display:flex;gap:6px;margin:4px 0 26px">${PK.map((p,j)=>{const n=QS.filter(x=>x.strand===p).length,done=j<pi?n:j>pi?0:idx;return `<div style="flex:1"><div class="prog"><i style="width:${done/n*100}%;background:${PIL[p].c}"></i></div><div style="font:700 9px var(--display);letter-spacing:.12em;margin-top:6px;color:${j===pi?'var(--tx)':'var(--tx2)'};text-transform:uppercase">${PIL[p].name}</div></div>`}).join('')}</div>
 ${q.connection?`<span class="pill" style="margin-bottom:12px">${I('social',12)} Connection</span>`:ptag(k)}
 <p class="h3" style="font-size:22px;line-height:1.25;margin:12px 0 6px">${esc(q.prompt)}</p>${q.helper?`<p class="muted sm" style="margin:0 0 18px">${esc(q.helper)}</p>`:'<div style="height:14px"></div>'}
 ${opts}
 ${follow}
 ${fieldError('answers.'+q.id)}
 ${S.assessMsg&&last?`<p class="sm" role="status" style="margin:12px 0 0">${esc(S.assessMsg)}</p>`:''}
 <button class="btn" style="margin-top:22px" ${S.submitting?'disabled':''} onclick="intakeNext()">${last?(checkin?'Submit check-in':'Finish assessment'):(a==null?'Skip':'Next')}</button>
 <p class="xs dim" style="text-align:center;margin:14px 0 24px">Question ${S.qi+1} of ${QS.length}${checkin?' · monthly check-in':''}</p></div>`;
};
export function intakeNext(){if(S.qi<assessmentQuestions().length-1){S.qi++;go('intake')}else if(S.assessKind==='check_in')submitAssessment();else go('goals')}
export function intakeBack(){if(S.qi>0){S.qi--;go('intake')}else go(S.assessKind==='check_in'?'checkin':'intakeIntro')}
SCR.goals=()=>{const n=S.goals.length;return `${tbar('Your goals',"S.qi=assessmentQuestions().length-1;go('intake')")}<div class="pad">
 <p class="h1" style="margin:8px 0 8px">What do you want from Plait?</p><p class="muted" style="margin:0 0 18px">Pick 2 to 4. You'll confirm them once your results are in.</p>
 <div class="chips">${goalOptions().map(({id,label})=>`<button class="chip ${S.goals.includes(id)?'on':''}" onclick="toggleGoal('${id}')">${S.goals.includes(id)?I('check',14,'currentColor',2.6):''}${esc(label)}</button>`).join('')}</div>${fieldError('goals')}
 ${S.goals.includes('other')?`<label class="field" style="margin-top:16px"><span>Tell us more</span><input placeholder="e.g. Hike Kilimanjaro next fall" value="${esc(S.goalOther)}" oninput="S.goalOther=this.value"></label>${fieldError('goal_details.other_text')}`:''}
 ${S.goals.includes('race')?`<div class="card" style="margin-top:16px"><div class="lbl" style="margin-bottom:10px">When is your race or competition?</div>${dateField('race')}<button class="row" style="gap:10px;margin-top:12px" role="checkbox" aria-checked="${!!S.raceUnknown}" onclick="flipCheck(this)"><span class="check ${S.raceUnknown?'on':''}">${I('check',20,'currentColor',1.5)}</span><span class="sm">Date unknown — I haven't picked one yet</span></button>${fieldError('goal_details.race_date')}</div>`:''}
 ${S.goals.includes('event')?`<label class="field" style="margin-top:16px"><span>Event date</span>${dateField('event')}</label>${fieldError('goal_details.event_date')}`:''}
 <div class="between" style="margin-top:20px"><span class="sm ${n>=2&&n<=4?'cy':'dim'}">${n} selected</span><span class="xs dim">${n>4?'Choose up to 4':''}</span></div>
 <button class="btn" style="margin-top:12px" ${n<2||n>4?'disabled':''} onclick="go('why')">Next</button><div style="height:24px"></div></div>`};
export function toggleGoal(id){const i=S.goals.indexOf(id);if(i>-1)S.goals.splice(i,1);else if(S.goals.length<4)S.goals.push(id);else toast('Choose up to 4 goals');rerender()}
SCR.why=()=>`${tbar("What's your why?","go('goals')")}<div class="pad">
 <p class="muted" style="margin:0 0 18px">Goals are what you want. Your why is the reason it matters. It keeps you going on hard days, and it helps your Weaver coach you.</p>
 <div class="lbl" style="margin-bottom:10px">Optional · pick any that fit</div>
 <div class="chips">${(questionSet()?.why.options||[]).map(w=>`<button class="chip ${S.whyTags.includes(w)?'on':''}" onclick="toggleWhy('${w.replace(/'/g,"\\'")}')">${S.whyTags.includes(w)?I('check',14,'currentColor',2.6):''}${esc(w)}</button>`).join('')}</div>${fieldError('why.tags','why.text')}
 <label class="field" style="margin-top:20px"><span>In your own words</span><textarea rows="5" style="height:auto;padding:12px 14px;line-height:1.45;resize:none" placeholder="Why does this matter to you right now? What will be different when you get there?" oninput="S.why=this.value">${esc(S.why)}</textarea></label>
 <p class="xs dim" style="margin:-4px 0 0">Only you and your Weaver see this. You can change it any time.</p>
 <button class="btn" style="margin:20px 0 24px" onclick="go('week')">Next</button></div>`;
export function toggleWhy(w){const i=S.whyTags.indexOf(w);if(i>-1)S.whyTags.splice(i,1);else S.whyTags.push(w);rerender()}
export const whyCard=(edit)=>`<div class="card" style="margin-top:14px;background:var(--s2)"><div class="between"><span class="lbl cy">Your why</span>${edit?`<button class="link" onclick="go('why')">Edit</button>`:''}</div>${S.whyTags.length?`<div class="chips" style="margin:10px 0 2px">${S.whyTags.map(w=>`<span class="pill">${w}</span>`).join('')}</div>`:''}${S.why?`<p style="margin:10px 0 0;font-size:15px;line-height:1.5;font-style:italic">“${esc(S.why)}”</p>`:''}${!S.why&&!S.whyTags.length?`<p class="sm muted" style="margin:8px 0 0">Add the reason behind your goals.</p>`:''}</div>`;
const WEEK_LABELS={club:'At the club',home:'At home',outdoors:'Outdoors',included_only:'Included only',under_100:'Under $100',['100_300']:'$100–300',['300_plus']:'$300+',on_my_own:'On my own',with_weaver:'With my Weaver',with_group:'With a group',mix:'A mix'};
const weekLabel=v=>WEEK_LABELS[v]||v.replace(/_/g,' ').replace(/^./,c=>c.toUpperCase());
SCR.week=()=>{const W=S.week||(S.week=emptyWeek()),spec=questionSet()?.your_week;
 if(!spec)return `${tbar('Your week',"go('why')")}<div class="pad"><p class="muted">Loading…</p><button class="btn" onclick="startAssessment()">Reload the assessment</button></div>`;
 const step=(key,label,unit,d)=>`<div class="field"><span>${label}</span><div class="row" style="gap:12px;align-items:center"><button class="iconbtn" aria-label="Less" onclick="weekStep('${key}',${-d})">−</button><b class="num" style="min-width:70px;text-align:center">${W[key]} ${unit}</b><button class="iconbtn" aria-label="More" onclick="weekStep('${key}',${d})">+</button></div>${fieldError('your_week.'+key)}</div>`;
 const chips=(key,multi)=>`<div class="chips">${spec[key].map(v=>{const on=multi?W[key].includes(v):W[key]===v;return `<button class="chip ${on?'on':''}" aria-pressed="${on}" onclick="weekPick('${key}','${v}',${multi})">${on?I('check',14,'currentColor',2.6):''}${weekLabel(v)}</button>`}).join('')}</div>${fieldError('your_week.'+key)}`;
 return `${tbar('Your week',"go('why')")}<div class="pad">
 <p class="muted" style="margin:0 0 18px">What fits your real life right now. Your plan stays inside these limits.</p>
 ${step('minutes_per_session','Minutes per session','min',5)}
 ${step('sessions_per_week','Sessions per week','',1)}
 <div class="lbl" style="margin:18px 0 10px">Where you'll train</div>${chips('locations',true)}
 <div class="lbl" style="margin:18px 0 10px">Equipment at home</div>${chips('home_equipment',true)}
 <div class="lbl" style="margin:18px 0 10px">Monthly budget for extras</div>${chips('monthly_budget',false)}
 <div class="lbl" style="margin:18px 0 10px">How you like support</div>${chips('preferred_support',false)}
 <div class="card list" style="padding:4px 16px;margin-top:18px"><div class="it"><div class="grow"><b style="font:700 15px var(--display)">Track my cycle</b><div class="xs muted">Stored as yes or no. Never used by your plan.</div></div><button class="fluid-switch" role="switch" aria-label="Track my cycle" aria-checked="${!!W.cycle_tracking}" onclick="S.week.cycle_tracking=this.getAttribute('aria-checked')!=='true';this.setAttribute('aria-checked',S.week.cycle_tracking)"><i></i></button></div></div>
 <label class="field" style="margin-top:18px"><span>Tell me more (optional)</span><textarea rows="4" maxlength="${spec.tell_me_more.max_length}" style="height:auto;padding:12px 14px;line-height:1.45;resize:none" placeholder="Anything else about your week: travel, kids' schedules, shift work…" oninput="S.week.tell_me_more=this.value">${esc(W.tell_me_more||'')}</textarea></label>${fieldError('your_week.tell_me_more')}
 ${S.assessMsg?`<p class="sm" role="status" style="margin:16px 0 0">${esc(S.assessMsg)}</p>`:''}
 <button class="btn" style="margin:20px 0 0" ${S.submitting?'disabled':''} onclick="submitAssessment()">Save my answers</button>
 <p class="xs dim" style="text-align:center;margin:12px 0 24px">Your answers are saved once, when you tap Save my answers.</p></div>`};
export function weekStep(key,d){const r=questionSet().your_week[key];S.week[key]=Math.min(r.max,Math.max(r.min,S.week[key]+d));rerender()}
export function weekPick(key,v,multi){const W=S.week;if(multi){const i=W[key].indexOf(v);if(i>-1)W[key].splice(i,1);else{if(key==='home_equipment'&&v==='none')W[key].length=0;else if(key==='home_equipment'){const j=W[key].indexOf('none');if(j>-1)W[key].splice(j,1)}W[key].push(v)}}else W[key]=v;if(S.formErr?.field==='your_week.'+key)S.formErr=null;rerender()}
SCR.heard=()=>{const h=S.heard||{},items=S.heardItems||[],free=h.free_text||{};
 const card=it=>{const editing=S.heardEditing===it.id,saved=it.status==='confirmed';
  return `<div class="card" style="margin-bottom:12px"><div class="between"><span class="pill">${esc(HEARD_CATEGORY[it.category]||it.category)}</span><span class="xs ${saved?'cy':'dim'}">${saved?'Saved':'Not saved yet'}</span></div>
  ${editing?`<label class="field" style="margin-top:12px"><span>Statement</span><input id="heard-edit" maxlength="200" value="${esc(it.statement)}"></label>${fieldError('statement')}`:`<p style="margin:12px 0 6px;font:700 15px var(--display)">${esc(it.statement)}</p>`}
  <p class="sm muted" style="margin:6px 0 0">You said: “${esc(it.quote)}”<span class="xs dim"> · ${esc(HEARD_FIELD[it.source_field]||'')}</span></p>
  <div class="row" style="gap:8px;margin-top:12px">${editing
   ?`<button class="btn sm" onclick="heardSave('${it.id}',document.getElementById('heard-edit').value)">Save</button><button class="btn sm ghost" onclick="heardEdit(null)">Cancel</button>`
   :`${saved?'':`<button class="btn sm" onclick="heardConfirm('${it.id}')">Confirm</button>`}<button class="btn sm ghost" onclick="heardEdit('${it.id}')">Edit</button><button class="btn sm ghost" onclick="heardRemove('${it.id}')">Remove</button>`}</div></div>`};
 return `${tbar("Here's what we heard","go('week')")}<div class="pad">
 <p class="h1" style="margin:8px 0 8px">Here's what we heard.</p>
 ${h.available===false
  ?`<p class="muted" role="status" style="margin:0 0 18px">${esc(h.reason)}</p>${Object.entries(free).map(([f,t])=>`<div class="card" style="margin-bottom:12px"><div class="lbl" style="margin-bottom:8px">${esc(HEARD_FIELD[f]||f)}</div><p class="sm" style="margin:0;white-space:pre-wrap">${esc(t)}</p></div>`).join('')}`
  :items.length?`<p class="muted" style="margin:0 0 18px">From your own words. Confirm what's right, edit or remove the rest. Only what you confirm is saved to your profile.</p>${items.map(card).join('')}`
  :`<p class="muted" style="margin:0 0 18px">We didn't pick out any preferences from what you wrote. Your words are saved as you wrote them.</p>`}
 ${S.assessMsg?`<p class="sm" role="status" style="margin:16px 0 0">${esc(S.assessMsg)}</p>`:''}
 <button class="btn" style="margin:20px 0 24px" onclick="afterHeard()">Continue</button></div>`};
SCR.connect=()=>`${tbar('Diagnostics',"go(S.heard&&Object.keys(S.heard.free_text||{}).length?'heard':'week')")}<div class="pad">
 <p class="h1" style="margin:8px 0 8px">See the whole picture.</p><p class="muted" style="margin:0 0 18px">Your DEXA scan and PNOE metabolic test are included when you join and at every renewal. Results flow straight into the app.</p>
 <div class="stack">
 ${[['dexa','DEXA body composition','Body fat, lean mass, bone density, visceral fat','chart'],['pnoe','PNOE metabolic test','Fuel use, resting metabolic rate, HRV, biological age','heart']].map(([id,t,d,ic])=>`<div class="card"><div class="row"><div class="ic" style="color:var(--cy)">${I(ic,20)}</div><div class="grow"><b class="h3" style="font-size:15px">${t}</b><div class="xs muted">${d}</div></div></div>
  <div class="between" style="margin-top:12px"><span class="sm ${S.diag[id]?'cy':'muted'}">${S.diag[id]?(id==='dexa'?'Booked · Sat, Nov 14 · 9:30 AM':'Booked · Sat, Nov 14 · 10:15 AM'):'Not scheduled'}</span><button class="btn sm ${S.diag[id]?'ghost':''}" onclick="S.diag['${id}']=!S.diag['${id}'];rerender()">${S.diag[id]?'Change':'Book'}</button></div></div>`).join('')}
 <div class="card"><div class="row"><div class="ic" style="color:var(--cy)">${I('up',20)}</div><div class="grow"><b class="h3" style="font-size:15px">Upload labs</b><div class="xs muted">Bloodwork from your doctor · via PNOE</div></div><button class="btn sm ${S.diag.labs?'ghost':''}" onclick="S.diag.labs=true;rerender();toast('Annual_labs_Sep2026.pdf uploaded')">${S.diag.labs?'Uploaded':'Upload'}</button></div></div>
 <div class="lbl" style="margin:22px 0 6px">Wearables · synced through PNOE</div>
 <div class="card list" style="padding:4px 16px">${[['whoop','Whoop'],['garmin','Garmin'],['apple','Apple Health']].map(([id,t])=>`<div class="it"><div class="grow"><b style="font:700 15px var(--display)">${t}</b></div>${switchControl(t,S.wear[id],id)}</div>`).join('')}</div>
 </div>
 ${S.assessMsg?`<p class="sm" role="status" style="margin:16px 0 0">${esc(S.assessMsg)}</p>`:''}
 <button class="btn" style="margin:20px 0 24px" onclick="seeResults()">See my results</button></div>`;
SCR.analyzing=()=>`<div class="fill" style="display:grid;place-items:center;text-align:center;padding:40px"><div>${ring(72,140,'var(--progress-ink)',`<img class="brand-ink" src="${PMARK}" style="height:44px" alt="">`)}<p class="h2" style="margin-top:26px">Weaving your profile</p><p class="muted sm">Scoring your answers</p></div></div>`;
const fmtDate=iso=>new Date(iso).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
SCR.results=()=>{const s=S.selfScores;
 if(!s)return `${tbar('Your PLAIT profile',"go('intakeIntro')")}<div class="pad"><p class="muted">Finish the assessment to see your self-reported starting score.</p><button class="btn" onclick="go('intakeIntro')">Go to the assessment</button></div>`;
 return `${tbar('Your PLAIT profile',"go('connect')")}<div class="pad" style="margin-top:6px">
 <div class="card" style="text-align:center;padding:22px"><div class="lbl">${esc(s.label)}</div>
 <div style="font:900 64px/1.1 var(--display);margin:8px 0 2px">${s.overall??'—'}</div>
 <div class="xs muted">${s.overall==null?'No overall score until every strand has an answer':'Overall'} · ${fmtDate(s.computed_at)}</div></div>
 <div class="lbl" style="margin:24px 0 12px">By strand</div>
 ${PK.map(k=>{const v=s.strands[k];return `<div class="strand-score">${v==null?`<span class="strand-meter" style="--meter-fill:${PIL[k].c};--meter-value:0%"><span class="strand-meter-label">${I(k)}<span>${PIL[k].name}</span></span><span class="strand-meter-value">Not answered</span></span>`:strandMeter(k,v,{label:`${v} / 100`})}<div class="strand-score-details xs muted"><span>${PIL[k].sub}</span></div></div>`}).join('')}
 <div class="card row" style="margin-top:4px"><div class="ic">${I('social',20,'var(--tx2)')}</div><div class="grow"><b style="font:700 14px var(--display)">Connection ${s.connection??'· Not answered'}</b><div class="xs muted">Self-reported. It also counts toward Maintain.</div></div></div>
 <p class="xs dim" style="margin:14px 0 0">Calculated only from what you reported. Uploads, your plan and AI never change it; it updates when you retake the assessment or do a check-in.</p>
 <button class="btn" style="margin-top:18px" onclick="openConfirmGoals()">Confirm my goals</button><div style="height:28px"></div></div>`};
SCR.confirmGoals=()=>{return `${tbar('Confirm goals',"go('results')")}<div class="pad">
 <p class="h1" style="margin:8px 0 8px">Lock in your focus.</p><p class="muted" style="margin:0 0 18px">Here's how your goals line up with your results. Reorder or swap anything before we build your plan.</p>
 ${focusSection()}
 <div class="lbl" style="margin:22px 0 10px">Your goals</div>
 <div class="goal-list" role="list" aria-label="Your goals in priority order. Drag to reorder.">${S.goals.map((g,i)=>{const G=goalOption(g)||{label:g,strand:null};const label=g==='other'&&S.goalOther?S.goalOther:G.label;return `<div class="card row goal-card" role="listitem" data-i="${i}" onpointerdown="goalDragStart(event,this)"><span class="goal-grip" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span><div class="av" style="background:var(--cyd);color:var(--cy)">${i+1}</div><div class="grow"><b style="font:700 15px var(--display)">${esc(label)}</b><div class="row" style="gap:6px;margin-top:4px">${G.strand?ptag(G.strand):''}</div></div><div style="display:flex;flex-direction:column;gap:4px"><button class="iconbtn" style="width:30px;height:26px" onclick="mvGoal(${i},-1)" aria-label="Move ${esc(label)} up">${I('back',14).replace('<svg','<svg style="transform:rotate(90deg)"')}</button><button class="iconbtn" style="width:30px;height:26px" onclick="mvGoal(${i},1)" aria-label="Move ${esc(label)} down">${I('back',14).replace('<svg','<svg style="transform:rotate(-90deg)"')}</button></div></div>`}).join('')}</div>
 <button class="link" style="margin:6px 0 0" onclick="go('goals')">+ Change goals</button>
 ${whyCard(true)}
 <div class="card" style="margin-top:18px"><div class="row">${I('info',18,'var(--cy)')}<span class="sm muted">Your plan is drafted from these goals, your scores and PNOE's recommendations, then reviewed by your Weaver, Coach Chad.</span></div></div>
 <button class="btn" style="margin-top:18px" onclick="buildPlan()">Build my plan</button><div style="height:28px"></div></div>`};
function focusSection(){const F=S.focus;if(!F)return '';
 const reason=r=>`Score ${r.score} · target ${r.target}${r.goal?` · linked to ${esc(r.goal.label)}`:''}`;
 const same=F.confirmed&&F.confirmed.length===F.pick.length&&F.pick.every(k=>F.confirmed.includes(k));
 return `<div class="lbl" style="margin:4px 0 10px">Suggested focus</div>
 ${F.suggested.length?F.suggested.map(r=>`<div class="card row" style="margin-bottom:10px">${ptag(r.strand)}<span class="sm muted grow">${reason(r)}</span></div>`).join('')
  :'<p class="sm muted">No suggestion yet: answer at least one question in a strand to get one.</p>'}
 <p class="xs dim" style="margin:6px 0 10px">The two strands furthest below their target. Pick different ones if you like.</p>
 <div class="chips">${PK.map(k=>{const on=F.pick.includes(k);return `<button class="chip ${on?'on':''}" aria-pressed="${on}" onclick="focusToggle('${k}')">${on?I('check',14,'currentColor',2.6):''}${PIL[k].name}</button>`}).join('')}</div>
 <button class="btn sm ${same?'ghost':''}" style="margin-top:12px" ${F.pick.length?'':'disabled'} onclick="confirmFocus(S.focus.pick)">${same?'Focus confirmed':'Confirm this focus'}</button>
 <div class="lbl" style="margin:22px 0 10px">Your strand priorities</div>
 <div class="card list" style="padding:4px 16px">${F.priorities.map((k,i)=>`<div class="it"><b class="num" style="width:22px">${i+1}</b><div class="grow">${ptag(k)}</div><button class="iconbtn" style="width:30px;height:26px" onclick="movePriority(${i},-1)" aria-label="Move ${PIL[k].name} up">${I('back',14).replace('<svg','<svg style="transform:rotate(90deg)"')}</button><button class="iconbtn" style="width:30px;height:26px" onclick="movePriority(${i},1)" aria-label="Move ${PIL[k].name} down">${I('back',14).replace('<svg','<svg style="transform:rotate(-90deg)"')}</button></div>`).join('')}</div>`}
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

import { I, PIL, ptag } from '../lib/icons.js';
import { S } from '../lib/state.js';
import { esc, go, rerender, tbar, view } from '../lib/core.js';
import { SCR } from './registry.js';
import { goalOption } from '../lib/assessment.js';
import { clock, WHERE_LABEL } from '../lib/catalog.js';
import { dayLabel, needWeek, weekDays } from '../lib/week.js';
import { needToday } from '../lib/today.js';
import { ring } from '../lib/visuals.js';
import * as api from '../api/client.js';
import { live } from '../lib/live.js';


/* --- Plan: her week from the deterministic ranker (B4). Only accepted items are commitments. --- */
export const CHANGES=[
 ['Nov 9','Raised your water goal from 80 to 90 oz','Engine volume went up, and your Whoop strain is higher on Engine days.'],
 ['Oct 26','Added the Mend add-on and red light 3× a week','Your week 4 check-in showed Mend (53) as your biggest gap, and race training is getting heavier.'],
 ['Oct 26','Moved Breathwork to Thursday 6:00 PM','You missed the 7:00 AM slot on both travel weeks.'],
 ['Sep 28','Plan created','Built from your PLAIT assessment, PNOE recommendations and your goals. Approved by your Weaver, Coach Chad.']];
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

const METHOD_LABEL={agent:'Suggested by AI',deterministic_ranker:'Rule-based pick'};

const STATUS_LABEL={completed:'Done',skipped:'Skipped',proposed:'Proposed'};
function statusLabel(x){
 if(x.status==='accepted')return x.missed?'<span class="xs" style="color:var(--bad,#b42318)">Missed</span>':x.overdue?'<span class="xs" style="color:var(--warn,#b45309)">Overdue</span>':'<span class="xs cy">Commitment</span>';
 return `<span class="xs dim">${STATUS_LABEL[x.status]}</span>`}

function planItem(x){
 const accepted=x.status==='accepted',editing=S.planEdit===x.id;
 if(x.status==='completed'||x.status==='skipped')return `<div class="card" style="margin-bottom:12px;opacity:.85"><div class="between">${ptag(x.strand)}${statusLabel(x)}</div><p style="margin:10px 0 2px;font:700 16px var(--display)">${esc(x.activity_name)}</p><div class="xs muted">${dayLabel(x.suggested_day)}${x.target>1?` · ${x.done} of ${x.target}`:''}</div></div>`;
 const goals=x.goals.map(g=>esc(goalOption(g)?.label||g)).join(', ');
 const days=weekDays().map(d=>`<option value="${d}" ${d===x.suggested_day?'selected':''}>${dayLabel(d)}</option>`).join('');
 return `<div class="card" style="margin-bottom:12px"><div class="between">${ptag(x.strand)}${statusLabel(x)}</div>
 <p style="margin:10px 0 4px;font:700 16px var(--display)">${esc(x.activity_name)}</p>
 <p class="sm muted" style="margin:0 0 8px">${esc(x.reason)}</p>
 <div class="xs muted" style="line-height:1.6">${WHERE_LABEL[x.where]} · ${x.times_per_week===7?'daily':`${x.times_per_week}× a week`} · ${dayLabel(x.suggested_day)}${x.suggested_time?` · ${clock(x.suggested_time)} <span class="dim">(${esc(x.availability_label)})</span>`:''}<br>${goals?`Goals: ${goals} · `:''}<span class="method-${x.method}">${METHOD_LABEL[x.method]||esc(x.method)}</span>${accepted&&x.target>1?`<br>${x.done} of ${x.target} done this week`:''}${x.note?`<br>Note: ${esc(x.note)}`:''}</div>
 ${editing?`<div style="margin-top:12px"><label class="field"><span>Day</span><select id="pi-day-${x.id}">${days}</select></label><label class="field"><span>Note</span><input id="pi-note-${x.id}" maxlength="500" value="${esc(x.note||'')}" placeholder="e.g. after work"></label>
  <div class="row" style="gap:8px">${accepted?'':`<button class="btn sm" onclick="acceptItem('${x.id}',document.getElementById('pi-day-${x.id}').value)">Accept on this day</button>`}<button class="btn sm ${accepted?'':'ghost'}" onclick="saveItem('${x.id}',document.getElementById('pi-day-${x.id}').value,document.getElementById('pi-note-${x.id}').value)">Save</button><button class="btn sm ghost" onclick="editItem('${x.id}')">Cancel</button></div></div>`
 :`<div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn sm ghost" onclick="previewItem('${x.id}')">Preview</button>${accepted?`<button class="btn sm" onclick="completeItem('${x.id}',${x.target===7})">${x.target===7?'Check off today':'Complete'}</button><button class="btn sm ghost" onclick="openReschedule('${x.id}','${x.suggested_day}')">Reschedule</button><button class="btn sm ghost" onclick="swapItem('${x.id}')">Swap</button><button class="btn sm ghost" onclick="skipItem('${x.id}')">Skip</button>`
  :`<button class="btn sm" onclick="acceptItem('${x.id}')">Accept</button><button class="btn sm ghost" onclick="replaceItem('${x.id}')">Replace</button><button class="btn sm ghost" onclick="editItem('${x.id}')">Edit</button><button class="btn sm ghost" onclick="removeItem('${x.id}')">Remove</button>`}</div>`}</div>`}

SCR.plan=()=>{
 const head=`${tbar('My plan','',`<button class="iconbtn" onclick="go('review')" aria-label="Weekly review">${I('chart',18)}</button>`)}`;
 if(!needWeek())return `${head}<div class="pad"><p class="muted sm" role="status">${esc(S.weekMsg||'Loading your week…')}</p></div>`;
 const w=S.weekPlan,st=S.weekStatus||{};
 const msg=st.status==='weaver_required'?`<div class="card glow" style="margin-top:14px"><div class="row" style="gap:10px">${I('info',18,'var(--cy)')}<span class="sm"><b>${esc(st.message)}</b> Because of the pain you told us about, we won't suggest activities until you've talked it through together.</span></div></div>`
  :st.status==='assessment_required'?`<div class="card" style="margin-top:14px"><span class="sm">${esc(st.message)}</span></div>`
  :st.shortfall?`<div class="card" style="margin-top:14px"><div class="row" style="gap:10px">${I('info',18,'var(--cy)')}<span class="sm">${esc(st.shortfall.message)}</span></div></div>`:'';
 const fb=st.generation?.fallback;
 const fallback=fb&&fb.code!=='no_credential'?`<p class="xs muted" role="status" id="plan-fallback" style="margin-top:12px">${esc(fb.message)}</p>`:'';
 const empty=!w.proposed.length&&!w.accepted.length&&st.status!=='weaver_required';
 return `${head}<div class="pad">
 <div class="card glow"><div class="between"><span class="lbl cy">Your week</span><span class="xs muted">${dayLabel(w.week_start)} – ${dayLabel(w.week_end)}</span></div>
  <p class="sm muted" style="margin:8px 0 12px">Up to three suggestions from what you told us. Nothing is booked or added until you accept it.</p>
  <button class="btn" onclick="getMyWeek()" ${S.weekBusy?'disabled aria-busy="true"':''}>${S.weekBusy?'Working on your week…':w.proposed.length?'Get new suggestions':'Get my week'}</button></div>
 ${msg}${fallback}${S.weekMsg?`<p class="sm" role="status" style="margin-top:12px">${esc(S.weekMsg)}</p>`:''}
 ${w.accepted.length?`<div class="lbl" style="margin:22px 0 10px">${esc(w.labels.accepted)} · ${w.accepted.length}</div>${w.accepted.map(planItem).join('')}`:''}
 ${w.proposed.length?`<div class="lbl" style="margin:22px 0 10px">${esc(w.labels.proposed)} · not yet commitments</div>${w.proposed.map(planItem).join('')}`:''}
 ${(w.finished||[]).length?`<div class="lbl" style="margin:22px 0 10px">${esc(w.labels.finished)}</div>${w.finished.map(planItem).join('')}`:''}
 ${empty?`<p class="sm muted" style="margin-top:18px">No suggestions yet. Tap Get my week.</p>`:''}
 <div class="sec" style="padding:0;margin-top:18px"><button class="card row" style="width:100%;text-align:left" onclick="go('checkin')"><div class="ic" style="color:var(--cy)">${I('target',20)}</div><div class="grow"><b style="font:700 15px var(--display)">Monthly check-in</b><div class="xs muted">The same questions · updates your self-reported score</div></div>${I('chev',18,'var(--tx3)')}</button></div>
 <div style="height:28px"></div></div>`};

export function changeRows(n){return CHANGES.slice(0,n||CHANGES.length).map(([d,t,w])=>`<div class="card" style="margin-bottom:8px;padding:12px 14px"><div class="between"><b style="font:700 14px var(--display)">${t}</b><span class="xs dim" style="white-space:nowrap;margin-left:8px">${d}</span></div><div class="xs muted" style="margin-top:4px"><b style="color:var(--tx2)">Why:</b> ${w}</div></div>`).join('')}
SCR.changes=()=>`${tbar('Plan updates',"go(S.tab==='profile'?'profile':'plan')")}<div class="pad"><p class="muted sm" style="margin:4px 0 16px">Every change your Weaver makes to your plan, and why.</p>${changeRows()}</div>`;

/* Weekly review (B6): Plan completion, completed and missed sessions, and her Weaver's notes, from the API. */
const sessionRow=(x,tag)=>`<div class="it" style="padding:10px 0"><span class="ic review-strand" style="background:${PIL[x.strand].c}" role="img" aria-label="${PIL[x.strand].name}">${I(x.strand)}</span><div class="grow"><div class="sm">${esc(x.activity_name)}</div><div class="xs dim">${WHERE_LABEL[x.where]} · ${dayLabel(x.suggested_day)}${x.target>1?` · ${x.done} of ${x.target}`:''}</div></div>${tag}</div>`;
SCR.review=()=>{const ok=needWeek()&&needToday(),r=S.weekReview;
 if(!ok||!r)return `${tbar('Weekly review',"go('plan')")}<div class="pad"><p class="muted sm">${esc(S.weekMsg||S.todayMsg||'Loading…')}</p></div>`;
 const pc=r.plan_completion;
 return `${tbar('Weekly review',"go('plan')")}<div class="pad">
 <p class="muted sm" style="margin:4px 0 16px">${dayLabel(r.week_start)} – ${dayLabel(r.week_end)}</p>
 <div class="card row" style="gap:16px">${ring(pc.overall??0,84,'var(--progress-ink)',`<b class="num" style="font-size:18px">${pc.overall==null?'–':pc.overall+'%'}</b>`)}<div class="grow"><div class="lbl">${esc(pc.label)}</div>
  <div class="xs muted" style="margin-top:6px;line-height:1.7">${Object.keys(pc.by_strand).length?Object.entries(pc.by_strand).map(([k,v])=>`${PIL[k].name} ${v}%`).join(' · '):'No commitments this week yet.'}</div>
  <div class="xs dim" style="margin-top:4px">What you did of what you accepted. It never changes your self-reported score.</div></div></div>
 <div class="lbl" style="margin:20px 0 8px">Completed · ${r.completed_sessions.length}</div>${r.completed_sessions.length?`<div class="list">${r.completed_sessions.map(x=>sessionRow(x,'<span class="pill" style="color:var(--good)">Done</span>')).join('')}</div>`:'<p class="sm muted">None yet.</p>'}
 <div class="lbl" style="margin:20px 0 8px">Missed · ${r.missed_sessions.length}</div>${r.missed_sessions.length?`<div class="list">${r.missed_sessions.map(x=>sessionRow(x,'<span class="pill">Missed</span>')).join('')}</div>`:'<p class="sm muted">None.</p>'}
 ${r.weaver_notes.length?`<div class="lbl" style="margin:20px 0 8px">From your Weaver</div>${r.weaver_notes.map(n=>`<div class="card" style="margin-bottom:8px"><div class="xs dim">${esc(n.label)} · ${esc(n.author)}</div><p class="sm" style="margin:6px 0 0">${esc(n.body)}</p></div>`).join('')}`:''}
 <div style="height:28px"></div></div>`};

/* Activity history (B6): completed and skipped, newest first, with her feedback. */
let historyLoading=null;
const FB_LABEL={too_easy:'Too easy',about_right:'About right',too_hard:'Too hard',fit_well:'Fit well',okay:'Okay',did_not_fit:"Didn't fit"};
SCR.activity=()=>{
 if(!S.activityLogs&&!historyLoading&&live.me){historyLoading=api.get(`/members/${live.me.id}/activity-history`).then(b=>{S.activityLogs=b.logs}).catch(()=>{S.activityLogs=[]}).finally(()=>{historyLoading=null;rerender()})}
 const logs=S.activityLogs;
 return `${tbar('Activity history',"go('home')")}<div class="pad">${!logs?'<p class="muted sm">Loading…</p>':logs.length?`<div class="list">${logs.map(l=>`<div class="it" style="padding:10px 0"><span class="ic review-strand" style="background:${PIL[l.strand].c}" role="img" aria-label="${PIL[l.strand].name}">${I(l.strand)}</span><div class="grow"><div class="sm">${esc(l.activity_name)}</div><div class="xs dim">${dayLabel(l.day)}${l.feedback?` · ${FB_LABEL[l.feedback.difficulty]} · ${FB_LABEL[l.feedback.fit]}`:''}</div></div><span class="pill" ${l.kind==='completed'?'style="color:var(--good)"':''}>${l.kind==='completed'?'Done':'Skipped'}</span></div>`).join('')}</div>`:'<p class="sm muted">Nothing logged yet. Complete or skip an activity and it shows here.</p>'}<div style="height:28px"></div></div>`};

SCR.checkin=()=>`${tbar('Monthly check-in',"go('plan')")}<div class="pad">
 <p class="h1" style="margin:8px 0 8px">How are the four strands?</p>
 <p class="muted" style="margin:0 0 18px">Your check-in uses the same ${'PLAIT assessment'} questions, starting from your last answers. Your self-reported score updates when you submit.</p>
 ${S.selfScores?.kind==='check_in'&&S.checkinDone?`<div class="card" style="margin-bottom:14px"><div class="row">${I('check',18,'var(--good)',2.6)}<span class="sm">Check-in saved · ${new Date(S.selfScores.computed_at).toLocaleDateString('en-US',{month:'short',day:'numeric'})}</span></div></div>`:''}
 ${S.assessMsg?`<p class="sm" role="status">${S.assessMsg}</p>`:''}
 <button class="btn" onclick="startCheckin()">Start check-in</button><div style="height:26px"></div></div>`;

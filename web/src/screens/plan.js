import { I, PIL, ptag } from '../lib/icons.js';
import { S } from '../lib/state.js';
import { esc, go, tbar, view } from '../lib/core.js';
import { SCR } from './registry.js';
import { goalOption } from '../lib/assessment.js';
import { clock, WHERE_LABEL } from '../lib/catalog.js';
import { dayLabel, needWeek, weekDays } from '../lib/week.js';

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

function planItem(x){
 const accepted=x.status==='accepted',editing=S.planEdit===x.id;
 const goals=x.goals.map(g=>esc(goalOption(g)?.label||g)).join(', ');
 const days=weekDays().map(d=>`<option value="${d}" ${d===x.suggested_day?'selected':''}>${dayLabel(d)}</option>`).join('');
 return `<div class="card" style="margin-bottom:12px"><div class="between">${ptag(x.strand)}<span class="xs ${accepted?'cy':'dim'}">${accepted?'Commitment':'Proposed'}</span></div>
 <p style="margin:10px 0 4px;font:700 16px var(--display)">${esc(x.activity_name)}</p>
 <p class="sm muted" style="margin:0 0 8px">${esc(x.reason)}</p>
 <div class="xs muted" style="line-height:1.6">${WHERE_LABEL[x.where]} · ${x.times_per_week===7?'daily':`${x.times_per_week}× a week`} · ${dayLabel(x.suggested_day)}${x.suggested_time?` · ${clock(x.suggested_time)} <span class="dim">(${esc(x.availability_label)})</span>`:''}<br>${goals?`Goals: ${goals} · `:''}<span class="method-${x.method}">${METHOD_LABEL[x.method]||esc(x.method)}</span>${x.note?`<br>Note: ${esc(x.note)}`:''}</div>
 ${editing?`<div style="margin-top:12px"><label class="field"><span>Day</span><select id="pi-day-${x.id}">${days}</select></label><label class="field"><span>Note</span><input id="pi-note-${x.id}" maxlength="500" value="${esc(x.note||'')}" placeholder="e.g. after work"></label>
  <div class="row" style="gap:8px">${accepted?'':`<button class="btn sm" onclick="acceptItem('${x.id}',document.getElementById('pi-day-${x.id}').value)">Accept on this day</button>`}<button class="btn sm ${accepted?'':'ghost'}" onclick="saveItem('${x.id}',document.getElementById('pi-day-${x.id}').value,document.getElementById('pi-note-${x.id}').value)">Save</button><button class="btn sm ghost" onclick="editItem('${x.id}')">Cancel</button></div></div>`
 :`<div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn sm ghost" onclick="previewItem('${x.id}')">Preview</button>${accepted?'':`<button class="btn sm" onclick="acceptItem('${x.id}')">Accept</button><button class="btn sm ghost" onclick="replaceItem('${x.id}')">Replace</button>`}<button class="btn sm ghost" onclick="editItem('${x.id}')">Edit</button><button class="btn sm ghost" onclick="removeItem('${x.id}')">Remove</button></div>`}</div>`}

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
 ${empty?`<p class="sm muted" style="margin-top:18px">No suggestions yet. Tap Get my week.</p>`:''}
 <div class="sec" style="padding:0;margin-top:18px"><button class="card row" style="width:100%;text-align:left" onclick="go('checkin')"><div class="ic" style="color:var(--cy)">${I('target',20)}</div><div class="grow"><b style="font:700 15px var(--display)">Monthly check-in</b><div class="xs muted">The same questions · updates your self-reported score</div></div>${I('chev',18,'var(--tx3)')}</button></div>
 <div style="height:28px"></div></div>`};

export function changeRows(n){return CHANGES.slice(0,n||CHANGES.length).map(([d,t,w])=>`<div class="card" style="margin-bottom:8px;padding:12px 14px"><div class="between"><b style="font:700 14px var(--display)">${t}</b><span class="xs dim" style="white-space:nowrap;margin-left:8px">${d}</span></div><div class="xs muted" style="margin-top:4px"><b style="color:var(--tx2)">Why:</b> ${w}</div></div>`).join('')}
SCR.changes=()=>`${tbar('Plan updates',"go(S.tab==='profile'?'profile':'plan')")}<div class="pad"><p class="muted sm" style="margin:4px 0 16px">Every change your Weaver makes to your plan, and why.</p>${changeRows()}</div>`;

/* Weekly review: her commitments this week. Plan scores come with activity logging (later ticket). */
SCR.review=()=>{const ok=needWeek(),w=S.weekPlan;
 return `${tbar('Weekly review',"go('plan')")}<div class="pad">${!ok?`<p class="muted sm">${esc(S.weekMsg||'Loading…')}</p>`
 :`<p class="muted sm" style="margin:4px 0 16px">${dayLabel(w.week_start)} – ${dayLabel(w.week_end)}. Logging what you did comes in a later update.</p>
 <div class="lbl" style="margin-bottom:8px">Commitments</div>${w.accepted.length?`<div class="list">${w.accepted.map(x=>`<div class="it" style="padding:10px 0"><span class="ic review-strand" style="background:${PIL[x.strand].c}" role="img" aria-label="${PIL[x.strand].name}">${I(x.strand)}</span><div class="grow"><div class="sm">${esc(x.activity_name)}</div><div class="xs dim">${WHERE_LABEL[x.where]} · ${dayLabel(x.suggested_day)}</div></div></div>`).join('')}</div>`:'<p class="sm muted">No commitments this week yet.</p>'}`}
 <div style="height:28px"></div></div>`};
SCR.checkin=()=>`${tbar('Monthly check-in',"go('plan')")}<div class="pad">
 <p class="h1" style="margin:8px 0 8px">How are the four strands?</p>
 <p class="muted" style="margin:0 0 18px">Your check-in uses the same ${'PLAIT assessment'} questions, starting from your last answers. Your self-reported score updates when you submit.</p>
 ${S.selfScores?.kind==='check_in'&&S.checkinDone?`<div class="card" style="margin-bottom:14px"><div class="row">${I('check',18,'var(--good)',2.6)}<span class="sm">Check-in saved · ${new Date(S.selfScores.computed_at).toLocaleDateString('en-US',{month:'short',day:'numeric'})}</span></div></div>`:''}
 ${S.assessMsg?`<p class="sm" role="status">${S.assessMsg}</p>`:''}
 <button class="btn" onclick="startCheckin()">Start check-in</button><div style="height:26px"></div></div>`;

/* ---------- Original Plait onboarding, restored ----------
 * Ported from the original member prototype (the reference build): welcome, account,
 * profile setup, Before we start, the Safety / Life stage / Mind / Move question flow with
 * its branches, the strand intake, goals, why, connect, the four-part assessment recap
 * (story), Your PLAIT profile (results), Lock in your focus (confirmGoals) and plan built.
 * Loaded after screens/onboarding.js so these screens and handlers take precedence.
 * Diane-specific behavior (auto-advance, her fixture, her branch) is layered on in
 * screens/diane-onboard.js; this file stays close to the original.
 */
import './orig-onboarding.css';
import { S, setState, computeScores, focusPillars, fresh, target, resetState } from '../lib/state.js';
import { closeSheet, esc, go, openSheet, rerender, render, tbar, toast, view, MAIN } from '../lib/core.js';
import { GOALS, OBJ, CH, SAMPLE, INTAKE, slots } from '../lib/data.js';
import { I, PIL, PK, PMARK, WORD, ptag } from '../lib/icons.js';
import { profileTop, ring, strandMeter, strandBars, scoreCards, weave, braidLegend } from '../lib/visuals.js';
import { dateField, dateValue } from '../lib/calendar.js';
import { loadDiane } from '../lib/demo.js';
import { SCR } from './registry.js';

export const TEAM={"safe": [{"id": "safe1", "p": "Safety", "q": "Have you ever been diagnosed with a medical condition or are you currently being treated for a health concern?", "o": ["Yes", "No", "Not sure"], "follow": "Select or list any that apply:", "details": ["Heart or cardiovascular condition", "High or low blood pressure", "Diabetes, prediabetes, or another metabolic condition", "Kidney or liver disease", "Neurological condition, including epilepsy or seizures", "Autoimmune or inflammatory condition", "Respiratory condition, such as asthma", "Cancer or currently receiving cancer treatment", "Other"]}, {"id": "safe2", "p": "Safety", "q": "Have you experienced any of the following symptoms recently, either during exercise or everyday activities?", "o": ["Chest pain, pressure, or tightness", "Unexplained shortness of breath", "Dizziness, fainting, or loss of consciousness", "Unusual heart palpitations", "Unexplained or unusual fatigue", "None of the above"], "follow": "Describe the symptom and when it occurred.", "multi": true}, {"id": "safe3", "p": "Safety", "q": "Has a healthcare professional ever advised you to avoid or limit exercise, physical activity, or specific wellness treatments?", "o": ["Yes", "No", "Not sure"], "follow": "Explain what activities or treatments you were advised to avoid."}, {"id": "safe4", "p": "Safety", "q": "Have you had any recent surgeries, hospitalizations, significant injuries, or medical procedures?", "o": ["Yes", "No"], "follow": "Provide the type of procedure or injury and approximate date."}, {"id": "safe5", "p": "Safety", "q": "Are you currently pregnant, recently postpartum, breastfeeding, or is there a possibility you may be pregnant?", "o": ["Yes", "No", "Not sure", "Not applicable", "Prefer not to answer"], "follow": "Which apply to you?", "details": ["Pregnant", "Recently postpartum", "Breastfeeding or chestfeeding", "Possibly pregnant"], "hint": "This helps identify services or assessments that may need additional medical guidance."}, {"id": "safe6", "p": "Safety", "q": "Are you currently taking any prescription medications, over-the-counter medications, vitamins, or supplements?", "o": ["Yes", "No", "I will provide this information later"], "follow": "List the name, dosage (if known), and frequency.", "hint": "Certain medications may affect exercise tolerance, heart rate, bleeding risk, hydration, temperature regulation, or sensitivity to light."}, {"id": "safe7", "p": "Safety", "q": "Do you have any known allergies, sensitivities, or previous adverse reactions to medications, foods, latex, skincare products, supplements, or other substances?", "o": ["Yes", "No", "Not sure"], "follow": "List the substance and describe the reaction."}, {"id": "safe8", "p": "Safety", "q": "Do you have any conditions or sensitivities that may affect your response to heat, cold, light, or other physical recovery treatments?", "o": ["Yes", "No", "Not sure"], "follow": "Select any that apply:", "details": ["Raynaud's phenomenon or cold sensitivity", "Heat intolerance", "History of heat illness", "Seizure disorder", "Photosensitivity or sensitivity to sunlight", "History of blood clots or bleeding disorder", "Other"]}, {"id": "safe9", "p": "Safety", "q": "Do you currently have an acute illness, infection, fever, or another health concern that may affect your participation in physical activity or wellness services?", "o": ["Yes", "No", "Not sure"], "follow": "Describe."}, {"id": "safe10", "p": "Safety", "q": "Is there anything else about your health, medical history, physical limitations, or current circumstances that you believe our team should know to help ensure your safety?", "o": ["Add a note", "I have nothing else to add at this time"], "follow": "What would you like us to know?"}], "mind": [{"id": "mind1", "p": "mind", "q": "How would you describe your overall mental and emotional wellbeing over the past two weeks?", "o": ["Excellent", "Very good", "Good", "Fair", "Poor"], "audio": true, "score": true}, {"id": "mind2", "p": "mind", "q": "How often have you felt stressed, overwhelmed, or mentally exhausted over the past month?", "o": ["Never", "Rarely", "Sometimes", "Often", "Almost always"], "audio": true, "score": true}, {"id": "mind3", "p": "mind", "q": "How well do you feel you are able to manage everyday stress and unexpected challenges?", "o": ["Very well", "Somewhat well", "Neither well nor poorly", "Not very well", "Not well at all"], "audio": true, "score": true}, {"id": "mind4", "p": "mind", "q": "How often do you feel mentally refreshed and able to concentrate throughout the day?", "o": ["Almost always", "Often", "Sometimes", "Rarely", "Almost never"], "audio": true, "score": true}, {"id": "mind5", "p": "mind", "q": "How would you describe your current sleep quality?", "o": ["Excellent", "Good", "Fair", "Poor", "Very poor"], "audio": true, "score": true}, {"id": "mind6", "p": "mind", "q": "How often do you have difficulty falling asleep, staying asleep, or waking earlier than intended?", "o": ["Never", "Rarely", "Sometimes", "Often", "Almost always"], "audio": true, "score": true}, {"id": "mind7", "p": "mind", "q": "How often do you wake up feeling rested and ready for the day?", "o": ["Almost always", "Often", "Sometimes", "Rarely", "Almost never"], "audio": true, "score": true}, {"id": "mind8", "p": "mind", "q": "How often do you feel that your mental or emotional wellbeing interferes with your work, relationships, daily activities, or ability to enjoy life?", "o": ["Never", "Rarely", "Sometimes", "Often", "Almost always"], "audio": true, "score": true}, {"id": "mind9", "p": "mind", "q": "How supported do you feel by the people in your life when dealing with stress or difficult situations?", "o": ["Very supported", "Somewhat supported", "Neutral", "Not very supported", "Not supported at all"], "audio": true, "score": true}, {"id": "mindGoals", "p": "mind", "q": "What would you most like to improve about your mental wellbeing?", "o": ["Managing stress", "Improving sleep", "Reducing anxiety or excessive worrying", "Improving mood and emotional wellbeing", "Improving focus and concentration", "Reducing mental fatigue or burnout", "Building healthier coping habits", "Improving confidence and self-esteem", "Improving work-life balance", "Feeling more connected to others", "Developing mindfulness or meditation practices", "I am generally doing well and want to maintain my wellbeing", "Other"], "multi": true, "audio": true}, {"id": "bodyPrivacy", "p": "mind", "q": "Would you like to see your weight and body-fat numbers in the app?", "o": ["Yes", "Only my coach", "No, hide them"]}], "move": [{"id": "mv0", "p": "move", "q": "What does your typical week look like?", "o": ["Office hours", "Shift work", "Flexible", "Student", "At home with kids", "Other"], "audio": true, "multi": false}, {"id": "mv1", "p": "move", "q": "Do you care for children or other family members?", "o": ["No", "Yes, some of the time", "Yes, most of the time"], "audio": true, "multi": false}, {"id": "mv2", "p": "move", "q": "How much time can you give to your health each week?", "o": ["Under 2 hours", "2–4", "4–6", "6+"], "audio": false, "multi": false}, {"id": "mv3", "p": "move", "q": "When is the best time in your day to workout?", "o": ["Early morning", "Midday", "After work", "Evenings", "Weekends"], "audio": true, "multi": false}, {"id": "mv4", "p": "move", "q": "How much time can you dedicate to your workout plan?", "o": [], "audio": true, "multi": false}, {"id": "mv5", "p": "move", "q": "Which services are you most curious about?", "o": ["Strength training", "Pilates", "Yoga", "Sauna", "Cold plunge", "Massage", "Acupuncture", "Red light", "IV + shots", "Meditation and breathwork", "Nutrition coaching"], "audio": true, "multi": true}, {"id": "mv6", "p": "move", "q": "Where else do you train?", "o": ["Only here", "Home", "Outdoors", "Another gym"], "audio": true, "multi": true}, {"id": "mv7", "p": "move", "q": "What equipment do you have at home?", "o": ["None", "Mat and bands", "Dumbbells or kettlebells", "Full home gym"], "audio": true, "multi": true}, {"id": "mv8", "p": "move", "q": "What coaching style works for you?", "o": ["Gentle and encouraging", "Direct and challenging", "Data and numbers"], "audio": true, "multi": false}, {"id": "mv9", "p": "move", "q": "What usually gets in your way?", "o": ["Time", "Cost", "Childcare", "Energy", "Confidence", "Not knowing what to do", "Pain"], "audio": true, "multi": true}, {"id": "mv10", "p": "move", "q": "Do you smoke or vape?", "o": ["No", "Occasionally", "Daily"], "audio": true, "multi": false}, {"id": "mv11", "p": "move", "q": "What is your budget for services beyond your membership each month?", "o": ["None", "Under $50", "$50–150", "$150+"], "audio": true, "multi": false}], "preg": [{"id": "life209", "p": "Pregnancy", "q": "How many weeks pregnant are you?", "o": [], "number": true, "multi": false}, {"id": "life210", "p": "Pregnancy", "q": "Has your doctor or midwife cleared you to exercise?", "o": ["Yes", "No", "Haven't asked"], "number": false, "multi": false}, {"id": "life211", "p": "Pregnancy", "q": "Any pregnancy complications so far?", "o": ["None", "High blood pressure", "Gestational diabetes", "Bleeding", "Placenta issues", "Other"], "number": false, "multi": true}], "post": [{"id": "life213", "p": "Postpartum", "q": "How many weeks since you gave birth?", "o": [], "number": true, "multi": false}, {"id": "life214", "p": "Postpartum", "q": "How did you give birth?", "o": ["Vaginal", "Assisted (forceps or vacuum)", "C-section"], "number": false, "multi": false}, {"id": "life215", "p": "Postpartum", "q": "Are you breastfeeding or chestfeeding?", "o": ["Yes", "No", "Partly"], "number": false, "multi": false}, {"id": "life216", "p": "Postpartum", "q": "Do you notice a gap or bulge down the middle of your belly when you sit up?", "o": ["Yes", "No", "Not sure"], "number": false, "multi": false}, {"id": "life217", "p": "Postpartum", "q": "Do you leak when you cough, sneeze, jump or lift?", "o": ["Never", "Sometimes", "Often"], "number": false, "multi": false}, {"id": "life218", "p": "Postpartum", "q": "Do you feel pressure or heaviness in your pelvis?", "o": ["Never", "Sometimes", "Often"], "number": false, "multi": false}, {"id": "life219", "p": "Postpartum", "q": "Over the last 2 weeks, have you felt down, anxious or unlike yourself most days?", "o": ["Yes", "No"], "number": false, "multi": false}], "meno": [{"id": "life221", "p": "Menopause", "q": "When was your last period?", "o": ["Date", "Over 12 months ago", "Don't know"], "number": false, "multi": false}, {"id": "symptoms", "p": "Menopause", "q": "Which of these affect you, and how much?", "o": [], "symptoms": ["Hot flashes", "Night sweats", "Poor sleep", "Brain fog", "Low mood or anxiety", "Joint aches", "Vaginal dryness", "Bladder changes", "Low libido"]}, {"id": "life223", "p": "Menopause", "q": "Are you using HRT or other menopause treatment?", "o": ["Yes", "No", "Considering it"], "number": false, "multi": false}, {"id": "life224", "p": "Menopause", "q": "Have you had a bone density (DEXA) scan?", "o": ["Yes, normal", "Yes, low", "No"], "number": false, "multi": false}, {"id": "life225", "p": "Menopause", "q": "Have you broken a bone from a minor fall as an adult?", "o": ["Yes", "No"], "number": false, "multi": false}]};
export const googleMark=`<svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48" style="flex:none"><path fill="#4285F4" d="M45.6 24.5c0-1.56-.14-3.06-.4-4.5H24v8.51h12.11c-.52 2.75-2.09 5.08-4.45 6.64v5.52h7.19c4.21-3.88 6.75-9.58 6.75-16.17Z"/><path fill="#34A853" d="M24 46c5.99 0 11.02-1.99 14.85-5.33l-7.19-5.52c-2 1.34-4.54 2.13-7.66 2.13-5.78 0-10.68-3.91-12.43-9.16H4.14v5.69A22 22 0 0 0 24 46Z"/><path fill="#FBBC05" d="M11.57 28.12a13.3 13.3 0 0 1 0-8.24v-5.69H4.14a22 22 0 0 0 0 19.62Z"/><path fill="#EA4335" d="M24 10.72c3.26 0 6.18 1.12 8.48 3.32l6.36-6.36C35 4.1 29.99 2 24 2A22 22 0 0 0 4.14 14.19l7.43 5.69C13.32 14.63 18.22 10.72 24 10.72Z"/></svg>`;
export function googleDemo(){
 openSheet(`<div style="padding:4px 0 10px"><div class="row" style="gap:10px">${googleMark}<h2 class="h2" style="margin:0">Continue with Google</h2></div>
 <p class="sm muted" style="margin:12px 0 18px">Try onboarding with a sample account. No Google sign-in is required.</p>
 <button class="card row" style="width:100%;text-align:left;margin-bottom:12px" onclick="useGoogleDemo()"><span class="av">MB</span><span class="grow"><b>Diane Brooks</b><span class="sm muted" style="display:block">diane@example.com</span></span>${I('chev')}</button>
 <button class="btn ghost" onclick="closeSheet()">Cancel</button></div>`);
}
export function useGoogleDemo(){
 closeSheet();S.googleDemo=true;Object.assign(S.user,{first:'Diane',last:'Brooks',email:'diane@example.com'});go('profileSetup');
}

SCR.welcome=()=>`<div class="fill welcome-page" style="display:flex;flex-direction:column;padding:0 24px 34px;background:#fff;text-align:center">
 <div style="flex:1;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:22px;padding:30px 0 24px">
  <img src="${PMARK}" style="height:92px;width:68px;object-fit:contain" alt=""><img src="${WORD}" style="height:24px" alt="PLAIT">
 </div>
 <p class="h1" style="font-size:22px;margin-bottom:6px">Life is a journey.<br>Let <span class="cy">Plait</span> be your guide.</p>
 <p class="muted" style="margin:0 0 26px">One plan built around you.<br>Train. Recover. Refuel. Connect</p>
 <button class="btn" onclick="S.googleDemo=false;go('signup')">Create account</button>
 <button class="btn ghost" style="margin-top:10px;gap:10px" onclick="googleDemo()" aria-haspopup="dialog">${googleMark}Continue with Google</button>
 <button class="btn ghost" style="margin-top:10px" onclick="demo('member')">I already have an account</button>
</div>`;
SCR.signup=()=>`${tbar('Create account',"go('welcome')")}<div class="pad" style="padding-top:12px">
 <p class="h1" style="margin-bottom:6px">Welcome.</p><p class="muted" style="margin:0 0 22px">Let's build your profile. You can skip sensitive questions or use sample answers.</p>
 <label class="field"><span>Email</span><input value="${esc(S.user.email)}" oninput="S.user.email=this.value"></label>
 <label class="field"><span>Phone</span><input value="${esc(S.user.phone)}" oninput="S.user.phone=this.value"></label>
 <label class="field"><span>Password</span><input type="password" value="plaitlife2026"></label>
 <button class="btn" style="margin-top:8px" onclick="go('profileSetup')">Continue</button>
 <p class="xs dim" style="text-align:center;margin-top:14px">By creating an account you agree to the <span class="cy">Terms</span> and <span class="cy">Privacy Policy</span>.</p></div>`;
SCR.profileSetup=()=>`${tbar('Profile setup',S.googleDemo?"go('welcome')":"go('signup')")}<div class="pad">
 <div class="prog" style="margin:4px 0 20px"><i style="width:10%"></i></div>
 <div class="row" style="gap:10px"><label class="field" style="flex:1"><span>First name</span><input value="${esc(S.user.first)}" oninput="S.user.first=this.value"></label><label class="field" style="flex:1"><span>Last name</span><input value="${esc(S.user.last)}" oninput="S.user.last=this.value"></label></div>
 <label class="field"><span>Birthday</span>${dateField('birthday')}</label>
 <div class="field"><span>Sex</span><div class="seg">${['Female','Male','Other'].map(x=>`<button class="${S.user.sex===x?'on':''}" onclick="S.user.sex='${x}';rerender()">${x}</button>`).join('')}</div></div>
 <p class="xs dim">Used to compare your DEXA and PNOE results to the right reference ranges, and for leaderboard divisions.</p>
 <button class="btn" style="margin-top:14px" onclick="go('intakeIntro')">Next</button></div>`;
export const stageGate={id:'stageGate',q:'Would you like to include questions about perimenopause or menopause?',p:'Life stage',o:['Yes','No','Prefer not to answer']};
export function teamFlow(){
 const a=S.responses||{},details=a.safe5==='Yes'?a.safe5Details||[]:[];
 return [...TEAM.safe,...(details.includes('Pregnant')?TEAM.preg:[]),...(details.includes('Recently postpartum')?TEAM.post:[]),stageGate,...(a.stageGate==='Yes'?TEAM.meno:[]),...TEAM.mind,...TEAM.move].filter(q=>!S.prefilled?.[q.id]);
}
// Single choices advance on tap; one pending advance at a time, so a double tap can't skip a question.
let advancing=false,lockUntil=0;
export function navLocked(){const n=performance.now();if(advancing||n<lockUntil)return true;lockUntil=n+320;return false}
export function autoNext(fn){if(advancing)return;advancing=true;const at=S.screen+':'+S.teamIndex+':'+S.qi,ms=matchMedia('(prefers-reduced-motion: reduce)').matches?140:260;setTimeout(()=>{advancing=false;if(at===S.screen+':'+S.teamIndex+':'+S.qi){lockUntil=0;fn()}},ms)}
function autoOK(q,v){return !q.multi&&!q.symptoms&&q.o.length&&!(q.details&&v==='Yes')&&!(q.follow&&(q.id==='safe10'?v===q.o[0]:v==='Yes'))&&v!=='Other'&&!(q.id==='life221'&&v==='Date')&&!(q.id==='life219'&&v==='Yes')&&teamReady(q)}
export function currentQ(){return teamFlow()[S.teamIndex]}
export function beginTeam(){S.responses??={};S.teamIndex=0;go('questions')}
export function teamPick(key,i,detail=false){
 if(advancing)return;
 const q=currentQ(),a=S.responses,opts=detail?q.details:q.o,v=opts[i];
 if(detail||q.multi){
  const exclusive=t=>['None','None of the above','Only here','I am generally doing well and want to maintain my wellbeing'].includes(t);
  let list=a[key]||[];
  a[key]=list.includes(v)?list.filter(x=>x!==v):exclusive(v)?[v]:[...list.filter(x=>!exclusive(x)),v];
 }else a[key]=v;
 if(q.details&&a[q.id]!=='Yes')delete a[q.id+'Details'];
 if(q.id==='safe5'||q.id==='stageGate'){
  const active=new Set(teamFlow().map(x=>x.id));
  for(const item of [...TEAM.preg,...TEAM.post,...TEAM.meno])if(!active.has(item.id))for(const suffix of ['','Note','Other'])delete a[item.id+suffix];
  if(!active.has('life221'))delete a.periodDate;
 }
 if(q.id==='life221'&&v!=='Date')delete a.periodDate;
 if(q.id==='bodyPrivacy')S.hideBody=v!=='Yes';
 if(q.id==='safe2'&&a.safe2.includes('None of the above')||q.follow&&!q.multi&&v!==q.o[0])delete a[key+'Note'];
 if(!(Array.isArray(a[key])?a[key]:[a[key]]).includes('Other'))delete a[q.id+'Other'];
 rerender();
 const el=view().querySelector('[data-answer="'+key+'-'+i+'"]');el?.classList.add('changed');el?.focus({preventScroll:true});
 if(!detail&&autoOK(q,v))autoNext(()=>teamAdvance());
}
export function teamOptions(q,detail=false){
 const opts=detail?q.details:q.o,key=q.id+(detail?'Details':''),multi=detail||q.multi,val=S.responses[key];
 return opts.map((v,i)=>{
 const on=multi?(val||[]).includes(v):val===v;
 return `<button data-answer="${key}-${i}" class="opt ${on?'on':''} ${PIL[q.p]?'strand-surface':''}" style="--accent:${PIL[q.p]?.c||'#ddd'}" aria-pressed="${on}" onclick="teamPick('${key}',${i},${detail})"><span>${esc(v)}</span>${multi?`<span class="team-check">${on?I('check'):''}</span>`:'<span class="radio-mark"></span>'}</button>`;
 }).join('');
}
export function noteField(key,label,number=false){
 const val=S.responses[key]||'';
 return `<label class="field team-field"><span>${esc(label)}</span>${number?`<input type="number" min="0" step="1" inputmode="numeric" value="${esc(String(val))}" oninput="S.responses['${key}']=this.value;syncTeam()">`:`<textarea rows="3" maxlength="1200" placeholder="Type here" oninput="S.responses['${key}']=this.value;syncTeam()">${esc(val)}</textarea>`}</label>`;
}
export function teamReady(q){
 const a=S.responses,v=a[q.id];
 if(q.symptoms)return q.symptoms.every(x=>v?.[x]);
 if(q.number)return /^\d+$/.test(v||'');
 if(!q.o.length)return !!v?.trim();
 if(q.id==='life221'&&v==='Date')return !!a.periodDate&&a.periodDate<=dateValue(new Date());
 if(q.details&&v==='Yes'&&!a[q.id+'Details']?.length&&!a[q.id+'Note']?.trim())return false;
 if(q.id==='safe10'&&v===q.o[0])return !!a.safe10Note?.trim();
 return q.multi?!!v?.length:!!v;
}
export function syncTeam(){const b=view().querySelector('#teamNext');if(b)b.disabled=!teamReady(currentQ())}
export function teamAdvance(skip=false){
 const q=currentQ();
 if(!skip&&!teamReady(q))return;
 if(navLocked())return;
 if(skip){for(const suffix of ['','Details','Other','Note'])delete S.responses[q.id+suffix];if(q.id==='safe5'||q.id==='stageGate'){const active=teamFlow();for(const row of [...TEAM.preg,...TEAM.post,...TEAM.meno])if(!active.includes(row)){delete S.responses[row.id];delete S.responses[row.id+'Other']}}if(q.id==='stageGate'||q.id==='life221')delete S.responses.periodDate;if(q.id==='bodyPrivacy')S.hideBody=true;}
 if(S.teamIndex+1<teamFlow().length){S.teamIndex++;go('questions')}else{S.qi=0;go('intake')}
}
export function teamBack(){if(navLocked())return;if(S.teamIndex){S.teamIndex--;go('questions')}else go(S.matches?'answerReview':'intakeIntro')}
export function symptomGrid(q){
 return q.symptoms.map((v,i)=>`<div class="card" style="margin:10px 0"><b>${v}</b><div class="severity">${['None','Mild','Moderate','Severe'].map(t=>`<button aria-pressed="${S.responses.symptoms?.[v]===t}" onclick="S.responses.symptoms??={};S.responses.symptoms['${v}']='${t}';rerender()">${t}</button>`).join('')}</div></div>`).join('');
}
export function supportNotice(){return `<div class="card" style="margin:14px 0"><b>Support after birth</b><p class="sm">Flagged for clinician review in this demo. No one has been contacted.</p><a style="color:inherit" href="https://mchb.hrsa.gov/programs-impact/national-maternal-mental-health-hotline" target="_blank" rel="noopener">U.S. National Maternal Mental Health Hotline ↗</a></div>`}
SCR.questions=()=>{
 const flow=teamFlow(),q=currentQ(),a=S.responses,key=q.id,v=a[key],section=flow.filter(x=>x.p===q.p),n=section.indexOf(q)+1;
 const yes=v==='Yes',details=yes&&q.details,extra=key==='safe2'?v?.length&&!v.includes('None of the above'):key==='safe10'?v===q.o[0]:yes;
 const other=(details?a[key+'Details']:q.multi?v:[v])?.includes('Other');
 return `${tbar((PIL[q.p]?.name||q.p)+' · '+n+' of '+section.length,'teamBack()')}<div class="pad team-form">
 <div class="prog" style="margin:4px 0 22px"><i style="width:${100*n/section.length}%;background:${PIL[q.p]?.c||'#555'}"></i></div>
 ${PIL[q.p]?ptag(q.p):'<div class="lbl">Health & safety</div>'}
 <h1 class="h2" style="font-size:21px;line-height:1.23;margin:12px 0 16px">${esc(q.q)}</h1>
 ${q.hint?`<p class="sm muted">${esc(q.hint)}</p>`:''}
 ${q.multi?'<p class="sm muted">Select all that apply.</p>':''}
 ${q.symptoms?symptomGrid(q):q.o.length?teamOptions(q):noteField(key,q.number?'Weeks':'Your answer',q.number)}
 ${details?`<p class="sm">${q.follow}</p>${teamOptions(q,true)}${noteField(key+'Note',key==='safe5'?'Timing or other details':'Additional details')}`:q.follow&&extra?noteField(key+'Note',q.follow):''}
 ${other?noteField(key+'Other','Please specify'):''}
 ${key==='life221'&&v==='Date'?dateField('period'):''}
 ${key==='life219'&&yes?supportNotice():''}
 <button class="btn" id="teamNext" style="margin-top:18px" onclick="teamAdvance()" ${teamReady(q)?'':'disabled'}>Next</button>
 <button class="link" style="display:block;margin:8px auto;min-height:44px" onclick="teamAdvance(true)" >Skip question</button></div>`;
};

// Prototype matching is local. Only confirmed answers leave the review step.
export function chatMatches(raw){
 const found=new Map(),conflicts=new Set();
 const all=[...TEAM.safe,...TEAM.mind,...TEAM.move,...INTAKE];
 function add(id,i,detail){
  const q=all.find(q=>q.id===id),opt=q.type==='scale'?{t:(i+1)+' of 5',v:i+1}:q.o[i],label=opt.t||opt;
  if(conflicts.has(id))return;
  const old=found.get(id);
  if(old){
   if(q.multi||detail){if(!old.labels.includes(detail||label))old.labels.push(detail||label);return}
   if(old.value!==(opt.v??opt)){found.delete(id);conflicts.add(id)}
   return;
  }
  found.set(id,{id,question:q.q,labels:[detail||label],value:opt.v??opt,legacy:INTAKE.includes(q),multi:q.multi,details:!!detail,keep:true});
 }
 const text=raw.toLowerCase().replace(/[’]/g,"'").replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten)\b/g,x=>String('zero one two three four five six seven eight nine ten'.split(' ').indexOf(x)));
 for(const segment of text.split(/[.!?;\n,]+|\bbut\b/)){
  const s=segment.trim();
  if(!s||/\b(maybe|might|unsure|not sure|possibly|used to|family history|my mother|my father|my partner|my sister|my friend)\b/.test(s))continue;
  if(/^(i have |i've got )?no (known )?allergies$/.test(s))add('safe7',1);
  if(/^(i have |i've got )?no (known )?medical conditions$/.test(s))add('safe1',1);
  if(/^(i )?(don't|do not|never) (smoke|vape)( or (smoke|vape))?$/.test(s))add('mv10',0);
  if(/\b(no|never|not|without|avoid|can't|cannot|don't|didn't|haven't|isn't|wasn't|won't|allergic to)\b/.test(s))continue;
  if(/\b(i have|i've been diagnosed with|i was diagnosed with|i live with)\b/.test(s)){
   for(const [r,i] of [[/\basthma\b/,6],[/\b(diabetes|prediabetes)\b/,2],[/\b(high blood pressure|low blood pressure|hypertension)\b/,1],[/\bepilepsy\b/,4],[/\brheumatoid arthritis\b/,5]])
    if(r.test(s))add('safe1',0,TEAM.safe[0].details[i]);
  }
  if(/\b(i am|i'm) (currently )?(\d+ weeks? )?pregnant\b/.test(s))add('safe5',0,'Pregnant');
  if(/\b(i am|i'm) (recently |\d+ weeks? )?postpartum\b/.test(s))add('safe5',0,'Recently postpartum');
  if(/\b(i am|i'm) (currently )?(breastfeeding|chestfeeding)\b/.test(s))add('safe5',0,'Breastfeeding or chestfeeding');
  if(/\b(office hours|9 to 5|9-5|nine to five)\b/.test(s))add('mv0',0);
  if(/\b(shift work|night shifts?|rotating shifts?|work shifts)\b/.test(s))add('mv0',1);
  if(/\bflexible (schedule|hours)\b/.test(s))add('mv0',2);
  if(/\b(i'm|i am) (a |an )?((college|university|full.time) )?student\b/.test(s))add('mv0',3);
  if(/\b(work out|workout|exercise|train|training|workouts|prefer)\b/.test(s)){
   [/early mornings?|before work/,/midday|lunch ?time/,/after work/,/evenings?/,/weekends?/].forEach((r,i)=>{if(r.test(s))add('mv3',i)});
   if(/\bat home\b|home workouts/.test(s))add('mv6',1);
   if(/\boutdoors?\b|outside/.test(s))add('mv6',2);
   if(/another gym/.test(s))add('mv6',3);
  }
  if(/\b(i have|i own|at home|my home gym)\b/.test(s)){
   if(/dumbbells?|kettlebells?/.test(s))add('mv7',2);
   if(/mat and bands|resistance bands/.test(s))add('mv7',1);
   if(/full home gym/.test(s))add('mv7',3);
  }
  if(/\b(interested in|curious about|try|want to explore|like to explore)\b/.test(s))TEAM.move[5].o.forEach((v,i)=>{if(s.includes(v.toLowerCase()))add('mv5',i)});
  if(/\b(prefer|like|want)\b/.test(s)&&/coach|guidance|encouraging|challenging/.test(s)){
   if(/gentle|encouraging/.test(s))add('mv8',0);
   if(/direct|challenging/.test(s))add('mv8',1);
   if(/data|numbers/.test(s))add('mv8',2);
  }
  if(/\b(gets? in (my|the) way|barrier|struggle with|biggest challenge)\b/.test(s))TEAM.move[9].o.forEach((v,i)=>{if(s.includes(v.toLowerCase()))add('mv9',i)});
  if(/\b(want|goal|hope|trying|like to|need to)\b/.test(s)){
   [/stress/,/sleep/,/anxiety|worrying/,/mood/,/focus|concentration/,/burnout|mental fatigue/,/coping/,/confidence|self.esteem/,/work.life balance/,/connected/,/mindfulness|meditation/].forEach((r,i)=>{if(r.test(s))add('mindGoals',i)});
  }
  if(/\bsleep (quality )?(is|has been) (excellent|good|fair|poor|very poor)\b/.test(s))add('mind5',['excellent','good','fair','poor','very poor'].indexOf(s.match(/sleep (?:quality )?(?:is|has been) (excellent|good|fair|poor|very poor)/)[1]));
  const hours=s.match(/\b(?:sleep|sleeping|get|average) (?:about |around |roughly )?(\d{1,2}) (?:hours?|hrs?)\b/);
  if(hours&&/sleep|per night|a night/.test(s)&&+hours[1]<=16){let n=+hours[1];add('sleep',n<6?0:n<7?1:n<8?2:3)}
  const days=s.match(/\b(?:train|exercise|work out|workout) (?:about |around )?([0-7]) (?:days?|times?) (?:per |a |each )?week\b/);
  if(days){let n=+days[1];add('days',n===0?0:n<3?1:n<5?2:3)}
  const rating=s.match(/\b(?:nutrition|diet) (?:is |at |a |as |about |supports my goals )*([1-5])\s*(?:out of|\/)\s*5\b/);
  if(rating)add('nutri',Number(rating[1])-1);
  const oz=s.match(/\bdrink (?:about |around )?(\d+) (?:oz|ounces) (?:of )?water/);
  if(oz){let n=+oz[1];add('water',n<32?0:n<64?1:n<=100?2:3)}
 }
 return Array.from(found.values());
}
export let recognition=null;
export function stopVoice(){const r=recognition;recognition=null;if(r)r.abort()}
export function voicePrompt(){
 if(recognition){recognition.stop();return}
 openSheet(`<h2 class="h2">Use voice input?</h2><p class="sm muted">Your browser may send audio to its speech service. Use fictional details in this demo. You can edit the transcript before sending.</p><button class="btn" onclick="closeSheet();dictateIntro()">Start dictation</button><button class="btn ghost" style="margin-top:10px" onclick="closeSheet()">Keep typing</button>`);
}
export function dictateIntro(){
 const input=view().querySelector('#introMessage'),status=view().querySelector('#voiceStatus'),button=view().querySelector('#voiceButton');
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
 const fallback=()=>{status.textContent='Dictation is unavailable. Type here or use the microphone on your keyboard.';input.focus()};
 if(!Speech)return fallback();
 const original=input.value.trim();
 try{
  const r=recognition=new Speech();r.lang='en-US';r.continuous=true;r.interimResults=true;
  r.onresult=e=>{if(recognition!==r)return;input.value=[original,...Array.from(e.results,x=>x[0].transcript.trim())].filter(Boolean).join(' ');input.dispatchEvent(new Event('input'))};
  r.onstart=()=>{if(recognition!==r)return;button.textContent='Stop';input.readOnly=true;status.textContent='Listening… Tap Stop when you’re done.'};
  r.onerror=()=>{if(recognition===r)fallback()};
  r.onend=()=>{if(recognition!==r)return;recognition=null;button.innerHTML=micLabel;input.readOnly=false;if(status.textContent.startsWith('Listening'))status.textContent='Review your words before sending.'};
  r.start();
 }catch{recognition=null;fallback()}
}
window.addEventListener('pagehide',stopVoice);
export const micLabel=`<svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" fill="none" stroke-width="1.5" stroke-linecap="round"><rect x="7" y="1.5" width="6" height="11" rx="3"/><path d="M4 9a6 6 0 0 0 12 0M10 15v3M7 18h6"/></svg> Speak`;
export function sendIntro(){
 const value=view().querySelector('#introMessage').value.trim();if(!value)return;
 stopVoice();S.introText=value;S.matches=chatMatches(value);S.newGuideReply=true;go('answerReview');
}
export function setIntro(value){S.introText=value;view().querySelector('#introSend').disabled=!value.trim()}
export function clearPrefills(){
 for(const m of S.confirmed||[]){
  const a=m.legacy?S.ans:S.responses;delete a[m.id];if(m.details)delete a[m.id+'Details'];
 }
 S.confirmed=[];S.prefilled={};
}
export function startDirect(){clearPrefills();S.introText='';S.matches=null;beginTeam()}
export function applyMatches(){
 clearPrefills();S.responses??={};S.confirmed=S.matches.filter(m=>m.keep);
 for(const m of S.confirmed){
  const a=m.legacy?S.ans:S.responses;
  a[m.id]=m.multi?[...m.labels]:m.value;
  if(m.details)a[m.id+'Details']=[...m.labels];
  S.prefilled[m.id]=true;
 }
 beginTeam();
}
export function remainingIntake(){return INTAKE.filter(q=>!S.prefilled?.[q.id])}
SCR.intakeIntro=()=>`${tbar('Before we start',"go('profileSetup')")}<div class="pad intro-chat">
 <div class="row intro-guide"><img src="${PMARK}" alt="">PLAIT guide</div>
 <div class="chat-prompt">Hi${S.user.first?' '+esc(S.user.first):''}! What would you like me to know about your health, medical history, nutrition or daily routine?</div>
 <div class="chat-prompt">Type or speak in your own words. I’ll suggest answers for you to review, then ask what’s missing.</div>
 <div class="intro-compose"><textarea id="introMessage" aria-label="Your message" placeholder="I work night shifts, sleep about six hours and train at home…" oninput="setIntro(this.value)">${esc(S.introText||'')}</textarea>
 <div class="between"><button id="voiceButton" onclick="voicePrompt()">${micLabel}</button><button id="introSend" aria-label="Send message" onclick="sendIntro()" ${S.introText?.trim()?'':'disabled'}><svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M10 16V4M4 10l6-6 6 6"/></svg></button></div></div>
 <p class="xs muted" id="voiceStatus" role="status">Use sample details only. No clinician receives this message.</p>
 <button class="btn" onclick="startDirect()">Take the full assessment</button>
 <button class="link" style="display:block;margin:14px auto 24px" onclick="clearPrefills();S.matches=null;S.responses={safe1:'No',safe2:['None of the above'],safe3:'No',safe4:'No',safe5:'No',safe6:'No',safe7:'No',safe8:'No',safe9:'No',safe10:TEAM.safe[9].o[1],stageGate:'No',bodyPrivacy:'Yes',mindGoals:['Improving sleep']};S.hideBody=false;TEAM.mind.slice(0,9).forEach(q=>S.responses[q.id]=q.o[2]);TEAM.move.forEach(q=>S.responses[q.id]=q.multi?[q.o[0]]:q.o[0]||'30 minutes');S.teamIndex=teamFlow().length-1;Object.assign(S.ans,SAMPLE);S.qi=INTAKE.length-1;go('intake')">Demo: fill sample answers →</button></div>`;
SCR.answerReview=()=>{
 const count=S.matches.filter(m=>m.keep).length;
 return `${tbar('Review answers',"go('intakeIntro')")}<div class="pad intro-chat">
 <div class="chat-mine">${esc(S.introText)}</div><button class="link edit-intro" onclick="go('intakeIntro')">Edit message</button>
 <div class="row intro-guide"><img src="${PMARK}" alt="">PLAIT guide</div>
 <div class="chat-prompt" role="status">${S.matches.length?'I found '+S.matches.length+' possible answer'+(S.matches.length===1?'':'s')+'. Keep only the ones that are accurate and complete. I’ll ask about anything you uncheck.':'I couldn’t match that to a specific answer. You can add more detail or take the full assessment.'}</div>
 ${S.matches.map((m,i)=>`<button class="match-row" role="checkbox" aria-checked="${m.keep}" onclick="S.matches[${i}].keep=!S.matches[${i}].keep;rerender()"><span><span class="xs muted">${esc(m.question)}</span><b>${esc(m.labels.join(' · '))}</b></span><span class="team-check">${m.keep?I('check'):''}</span></button>`).join('')}
 ${count?`<button class="btn" style="margin-top:14px" onclick="applyMatches()">Confirm ${count} answer${count===1?'':'s'} and continue</button>`:''}
 <button class="btn ghost" style="margin-top:10px" onclick="startDirect()">Take the full assessment</button></div>`;
};

export function selectAnswer(index){
 if(advancing)return;
 const q=remainingIntake()[S.qi], old=S.ans[q.id], value=q.o[index].v, needsNote=q.follow&&value<q.follow.min;
 if(old===value){if(!needsNote)autoNext(()=>intakeNext());return}
 S.ans[q.id]=value;
 rerender();
 const choices=view().querySelectorAll('.opt');
 choices.forEach((el,i)=>{if(i===index||q.o[i].v===old)el.classList.add('changed')});
 choices[index].focus({preventScroll:true});
 if(!needsNote)autoNext(()=>intakeNext());
}
export function pickScale(id,n){if(advancing)return;const q=remainingIntake()[S.qi];S.ans[id]=n;rerender();if(!(q.follow&&n<q.follow.min))autoNext(()=>intakeNext())}
// Arrow keys move focus between choices without choosing; Enter or Space commits.
document.addEventListener('keydown',e=>{
 if(!/^Arrow(Up|Down|Left|Right)$/.test(e.key))return;
 const el=e.target.closest?.('.opt,.scale button');if(!el)return;
 const group=[...el.parentElement.querySelectorAll(el.matches('.opt')?':scope > .opt':':scope > button')];if(group.length<2)return;
 e.preventDefault();const i=group.indexOf(el),d=['ArrowLeft','ArrowUp'].includes(e.key)?-1:1;
 const next=group[(i+d+group.length)%group.length];group.forEach(b=>b.tabIndex=b===next?0:-1);next.focus();
});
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
 const q=remainingIntake()[S.qi],k=q.p,pi=PK.filter(p=>p!=='mind').indexOf(k),inP=remainingIntake().filter(x=>x.p===k),idx=inP.indexOf(q),a=S.ans[q.id];
 const opts=q.type==='choice'?`<div role="radiogroup" aria-label="${esc(q.q)}">${q.o.map((o,i)=>`<button style="--accent:${PIL[k].c}" class="opt strand-surface ${a===o.v?'on':''}" role="radio" aria-checked="${a===o.v}" tabindex="${a===o.v||(a==null&&!i)?0:-1}" onclick="selectAnswer(${i})"><b>${o.t}</b><span class="radio-mark" aria-hidden="true"></span></button>`).join('')}</div>`
 :`<div class="scale">${[1,2,3,4,5].map(n=>`<button class="${a===n?'on':''}" aria-pressed="${a===n}" onclick="pickScale('${q.id}',${n})">${n}</button>`).join('')}</div><div class="between xs dim" style="margin-top:8px"><span>${q.lo}</span><span>${q.hi}</span></div>`;
 return `${tbar(`${PIL[k].name} · ${idx+1} of ${inP.length}`,"intakeBack()")}<div class="pad">
 <div style="display:flex;gap:6px;margin:4px 0 26px">${PK.filter(p=>p!=='mind').map((p,j)=>{const n=remainingIntake().filter(x=>x.p===p).length,done=j<pi?n:j>pi?0:idx;return `<div style="flex:1"><div class="prog"><i style="width:${done/n*100}%;background:${PIL[p].c}"></i></div><div style="font:700 9px var(--display);letter-spacing:.12em;margin-top:6px;color:${j===pi?'var(--tx)':'var(--tx2)'};text-transform:uppercase">${PIL[p].name}</div></div>`}).join('')}</div>
 ${q.social?`<span class="pill" style="margin-bottom:12px">${I('social',12)} Connection</span>`:ptag(k)}
 <p class="h3" style="font-size:22px;line-height:1.25;margin:12px 0 6px">${q.q}</p>${q.hint?`<p class="muted sm" style="margin:0 0 18px">${q.hint}</p>`:'<div style="height:14px"></div>'}
 ${opts}
 ${q.follow&&a!=null&&a<q.follow.min?`<label class="field" style="margin-top:8px"><span>${q.follow.label}</span><textarea rows="4" style="height:auto;padding:12px 14px;line-height:1.45;resize:none" placeholder="${q.follow.ph}" oninput="S.ans['${q.id}Note']=this.value">${esc(S.ans[q.id+'Note']||'')}</textarea></label>`:''}
 <button class="btn" style="margin-top:22px" ${a==null?'disabled':''} onclick="intakeNext()">${S.qi===remainingIntake().length-1?'Finish assessment':'Next'}</button>
 <button class="link" style="display:block;margin:8px auto;min-height:44px" onclick="delete S.ans[remainingIntake()[S.qi].id];intakeNext()">Skip question</button></div>`;
};
export function intakeNext(){if(navLocked())return;if(S.qi<remainingIntake().length-1){S.qi++;go('intake')}else go('goals')}
export function intakeBack(){if(navLocked())return;if(S.qi>0){S.qi--;go('intake')}else {S.teamIndex=teamFlow().length-1;go('questions')}}
SCR.goals=()=>{const n=S.goals.length;return `${tbar('Your goals',"go('intake')")}<div class="pad">
 <p class="h1" style="margin:8px 0 8px">What do you want from Plait?</p><p class="muted" style="margin:0 0 18px">Pick 2 to 4. You'll confirm them once your results are in.</p>
 <div class="chips">${GOALS.map(([id,t])=>`<button class="chip ${S.goals.includes(id)?'on':''}" onclick="toggleGoal('${id}')">${S.goals.includes(id)?I('check',14,'currentColor',2.6):''}${t}</button>`).join('')}</div>
 ${S.goals.includes('other')?`<label class="field" style="margin-top:16px"><span>Tell us more</span><input placeholder="e.g. Hike Kilimanjaro next fall" value="${esc(S.goalOther)}" oninput="S.goalOther=this.value"></label>`:''}
 ${S.goals.includes('race')?`<div class="card" style="margin-top:16px"><div class="lbl" style="margin-bottom:10px">When is your race or competition?</div>${dateField('race')}<button class="row" style="gap:10px;margin-top:12px" role="checkbox" aria-checked="${!!S.raceUnknown}" onclick="flipCheck(this)"><span class="check ${S.raceUnknown?'on':''}">${I('check',20,'currentColor',1.5)}</span><span class="sm">Date unknown — I haven't picked one yet</span></button></div>`:''}
 ${S.goals.includes('event')?`<label class="field" style="margin-top:16px"><span>Event date</span>${dateField('event')}</label>`:''}
 <div class="between" style="margin-top:20px"><span class="sm ${n>=2&&n<=4?'cy':'dim'}">${n} selected</span><span class="xs dim">${n>4?'Choose up to 4':''}</span></div>
 <button class="btn" style="margin-top:12px" ${n<2||n>4?'disabled':''} onclick="go('why')">Next</button><div style="height:24px"></div></div>`};
export function toggleGoal(id){const i=S.goals.indexOf(id);if(i>-1)S.goals.splice(i,1);else if(S.goals.length<4)S.goals.push(id);else toast('Choose up to 4 goals');rerender()}
export const WHYS=['Be part of a community','Keep up with my kids','Feel strong and confident','Stay healthy as I age','Perform in my sport','Feel like myself again','Prove something to myself','Set an example for my family','Get my energy back'];
SCR.why=()=>`${tbar("What's your why?","go('goals')")}<div class="pad">
 <p class="muted" style="margin:0 0 18px">Goals are what you want. Your why is the reason it matters. It keeps you going on hard days, and it helps your Weaver coach you.</p>
 <div class="lbl" style="margin-bottom:10px">Pick any that fit</div>
 <div class="chips">${WHYS.map(w=>`<button class="chip ${S.whyTags.includes(w)?'on':''}" onclick="toggleWhy('${w.replace(/'/g,"\\'")}')">${S.whyTags.includes(w)?I('check',14,'currentColor',2.6):''}${w}</button>`).join('')}</div>
 <label class="field" style="margin-top:20px"><span>In your own words</span><textarea rows="5" style="height:auto;padding:12px 14px;line-height:1.45;resize:none" placeholder="Why does this matter to you right now? What will be different when you get there?" oninput="S.why=this.value">${esc(S.why)}</textarea></label>
 <p class="xs dim" style="margin:-4px 0 0">Only you and your Weaver see this. You can change it any time.</p>
 <button class="btn" style="margin-top:20px" onclick="go('connect')">Next</button>
 <button class="link" style="display:block;margin:14px auto 24px" onclick="S.why=SAMPLE_WHY;S.whyTags=['Keep up with my kids','Stay healthy as I age'];rerender()">Demo: fill a sample why →</button></div>`;
export function toggleWhy(w){const i=S.whyTags.indexOf(w);if(i>-1)S.whyTags.splice(i,1);else S.whyTags.push(w);rerender()}
export const SAMPLE_WHY="I want to keep up with my kids and stop running on empty by 3 PM. My dad had heart problems in his 50s — I want a different story for myself.";
export const whyCard=(edit)=>`<div class="card" style="margin-top:14px;background:var(--s2)"><div class="between"><span class="lbl cy">Your why</span>${edit?`<button class="link" onclick="go('why')">Edit</button>`:''}</div>${S.whyTags.length?`<div class="chips" style="margin:10px 0 2px">${S.whyTags.map(w=>`<span class="pill" style="background:#fff">${w}</span>`).join('')}</div>`:''}${S.why?`<p style="margin:10px 0 0;font-size:15px;line-height:1.5;font-style:italic">“${esc(S.why)}”</p>`:''}${!S.why&&!S.whyTags.length?`<p class="sm muted" style="margin:8px 0 0">Add the reason behind your goals.</p>`:''}</div>`;
SCR.connect=()=>`${tbar('Diagnostics',"go('why')")}<div class="pad">
 <p class="h1" style="margin:8px 0 8px">See the whole picture.</p><p class="muted" style="margin:0 0 18px">Your DEXA scan and PNOE metabolic test are included when you join and at every renewal. Results flow straight into the app.</p>
 <div class="stack">
 ${[['dexa','DEXA body composition','Body fat, lean mass, bone density, visceral fat','chart'],['pnoe','PNOE metabolic test','Fuel use, resting metabolic rate, HRV, biological age','heart']].map(([id,t,d,ic])=>`<div class="card"><div class="row"><div class="ic" style="color:var(--cy)">${I(ic,20)}</div><div class="grow"><b class="h3" style="font-size:15px">${t}</b><div class="xs muted">${d}</div></div></div>
  <div class="between" style="margin-top:12px"><span class="sm ${S.diag[id]?'cy':'muted'}">${S.diag[id]?(id==='dexa'?'Booked · Sat, Nov 14 · 9:30 AM':'Booked · Sat, Nov 14 · 10:15 AM'):'Not scheduled'}</span><button class="btn sm ${S.diag[id]?'ghost':''}" onclick="S.diag['${id}']=!S.diag['${id}'];rerender()">${S.diag[id]?'Change':'Book'}</button></div></div>`).join('')}
 <div class="card"><div class="row"><div class="ic" style="color:var(--cy)">${I('up',20)}</div><div class="grow"><b class="h3" style="font-size:15px">Upload labs</b><div class="xs muted">Bloodwork from your doctor · via PNOE</div></div><button class="btn sm ${S.diag.labs?'ghost':''}" onclick="S.diag.labs=true;rerender();toast('Annual_labs_Sep2026.pdf uploaded')">${S.diag.labs?'Uploaded':'Upload'}</button></div></div>
 <div class="between" style="margin:22px 0 6px"><span class="lbl">Wearables · sample connections</span><button type="button" class="link" onclick="browseApps('connect')">Browse apps</button></div>
 <div class="card list" style="padding:4px 16px">${['whoop','garmin','apple'].map(id=>`<div class="it"><div class="grow"><b style="font:700 15px var(--display)">${CONNECTED_APPS[id][0]}</b><div class="xs muted">${S.wear[id]?'Sample connected':''}</div></div>${appAction(id)}</div>`).join('')}</div>
 </div>
 <button class="btn" style="margin-top:20px" onclick="finishIntake()">See my results</button>
 <p class="xs dim" style="text-align:center;margin:12px 0 24px">Demo: skips ahead to after the DEXA and PNOE results arrive.</p></div>`;
export const nextSteps={
 move:['Take a short walk','Pick a familiar route and walk for five minutes at a comfortable pace.'],
 mend:['Take a quiet break','Put your phone aside for two minutes and let your shoulders relax.'],
 mind:['Write down one win','Name one thing you handled well today, even if it felt small.'],
 maint:['Set up tomorrow’s routine','Put a glass of water beside the spot where you start your morning.']
};
export function captureAssessment(){
 S.assessment={name:S.user.first,s:{...S.scores},goals:Object.fromEntries(PK.map(k=>[k,target(k)]))};
}
export function rememberAssessment(){
 try{sessionStorage.setItem('plait-recap',JSON.stringify(S.assessment))}catch{}
}
export function recallAssessment(){
 try{const a=JSON.parse(sessionStorage.getItem('plait-recap'));if(a&&PK.every(k=>Number.isFinite(a.s[k])&&Number.isFinite(a.goals[k])))return a}catch{}
}
export function showStory(origin){
 if(!S.assessment)captureAssessment();
 S.storyOrigin=origin;S.storyIndex=0;go('story');
}
export function openStorySummary(){go(S.storyOrigin==='intake'?'results':'assessment')}
export function storyPage(i){
 if(i>=PK.length)return openStorySummary();
 if(i<0)return go(S.storyOrigin==='intake'?'connect':S.storyOrigin);
 const reel=view().querySelector('.story-reel');
 if(!reel){
  S.storyIndex=i;
  return go('story');
 }
 const page=reel.children[i];
 const focusInReel=reel.contains(document.activeElement);
 const behavior=matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth';
 reel.scrollTo({top:page.offsetTop,behavior});
 if(focusInReel)page.focus({preventScroll:true});
}
SCR.story=()=>{
 const {name,s,goals}=S.assessment;
 const best=PK.reduce((a,b)=>s[b]>s[a]?b:a);
 const pages=PK.map((k,i)=>{
  const p=PIL[k];
  const headline=k===best?'Your strongest strand':s[k]>=goals[k]?'You met your goal':s[k]>=80?'A strong foundation':'A place to grow';
  return `<div class="fill story-page" role="group" tabindex="-1" aria-label="${p.name}, part ${i+1} of ${PK.length}" style="--tone:${p.c}">
 <div class="story-body">
 <div class="lbl">${esc(name||'Your profile')} · Assessment</div>
 <div class="story-disc">${I(k)}<strong>${s[k]}</strong><b>${p.name}</b></div>
 <h1>${headline}</h1>
 <p>${k===best?`You scored ${s[k]} out of 100 in ${p.name}. Keep that momentum going with one small habit.`:`Your ${p.name} score is ${s[k]} out of 100. ${s[k]>=goals[k]?'You’ve reached your target of '+goals[k]+'.': 'Your target is '+goals[k]+'.'}`}</p>
 <div class="story-next"><b>${nextSteps[k][0]}</b><div class="sm muted">${nextSteps[k][1]}</div></div>
 </div><button class="btn" onclick="storyPage(${i+1})">${i===3?'See my summary':'Next · '+PIL[PK[i+1]].name}</button></div>`;
 }).join('');
 return `<header class="story-header">
 <div class="story-progress" role="group" aria-label="Part ${S.storyIndex+1} of ${PK.length}">${PK.map((strand,i)=>`<i style="background:${i<=S.storyIndex?PIL[strand].c:'#eee'}"></i>`).join('')}</div>
 <div class="between"><button class="iconbtn" aria-label="Back" onclick="storyPage(S.storyIndex-1)">${I('back')}</button><button class="link" onclick="openStorySummary()">Skip to summary</button></div>
 </header><div class="story-reel" role="region" tabindex="0" aria-label="Assessment highlights">${pages}</div>`;
};
SCR.assessment=()=>{
 const {s,goals}=S.assessment, first=S.storyOrigin==='intake';
 const focus=PK.slice().sort((a,b)=>(s[a]-goals[a])-(s[b]-goals[b]));
 return `${tbar('Assessment summary',first?"storyPage(3)":"go('"+S.storyOrigin+"')")}<div class="pad" style="padding-bottom:30px">
 <div class="between" style="margin:8px 0 18px"><div class="lbl">Your assessment</div><button class="link" onclick="storyPage(0)">Replay recap</button></div>
 ${ring(s.overall,112,'var(--progress-ink)',`<b style="font:700 30px var(--display)">${s.overall}</b>`).replace('flex:none','flex:none;margin:0 auto')}
 <p class="h2" style="text-align:center;margin:16px 0">Your four strands</p>
 <div class="strand-meter-list">${PK.map(k=>strandMeter(k,s[k],{label:s[k]+' / 100'})).join('')}</div>
 <div class="card" style="margin:18px 0"><div class="lbl">Where to start</div><h3 style="margin:8px 0">${PIL[focus[0]].name} and ${PIL[focus[1]].name}</h3><div class="sm muted">${nextSteps[focus[0]][1]} ${nextSteps[focus[1]][1]}</div></div>
 <button class="btn" onclick="go('${first?'results':S.storyOrigin}')">${first?'Explore my results':'Done'}</button></div>`;
};
export function assessmentFrom(origin){S.assessment??=recallAssessment();if(!S.assessment)captureAssessment();S.storyOrigin=origin;go('assessment')}
export function enterMember(){const {assessment,hideBody,wear,appMetrics,appSearch,appFilter,sharing,fuelCart}=S;setState(fresh());loadDiane();Object.assign(S,{assessment,hideBody,wear,appMetrics,appSearch,appFilter,sharing,fuelCart});go('home')}
export function smallStep(r,score,week){
 const low=PK.reduce((a,b)=>r[b]<r[a]?b:a),k=S.steps?.[S.lastStep]?S.lastStep:low,done=S.steps?.[k];
 if(score>=80)return `<div class="card row" data-goal-week="${week}" style="margin-top:12px">${I('trophy')}<div class="grow"><b>Goal reached · ${score}%</b><div class="sm muted">You reached your 80% goal. That’s worth celebrating.</div></div></div>`;
 return `<button class="card row" style="width:100%;text-align:left;margin-top:12px" onclick="stepSheet('${k}')"><span class="ic" style="background:${PIL[k].c}">${I(done?'check':k)}</span><span class="grow"><span class="xs muted">${PIL[k].name} · ${done?'Done today':r[k]+'% of plan'}</span><b style="display:block;font:700 15px var(--display);margin-top:3px">${done?'One small win today':nextSteps[k][0]}</b></span>${I('chev')}</button>`;
}
export function stepSheet(k){
 const done=S.steps?.[k];
 openSheet(`<div style="padding-bottom:8px">${ptag(k)}<p class="h2" style="margin:14px 0 8px">${nextSteps[k][0]}</p><p class="muted" style="margin:0 0 18px">${nextSteps[k][1]}</p><button class="btn" onclick="toggleStep('${k}')">${done?'Undo completion':'Mark as done'}</button><button class="btn ghost" style="margin-top:8px" onclick="stepSheet('${PK[(PK.indexOf(k)+1)%4]}')">Try another strand</button></div>`);
}
export function toggleStep(k){S.lastStep=k;S.steps??={};S.steps[k]=!S.steps[k];closeSheet();rerender();toast(S.steps[k]?'Nice work! '+PIL[k].name+' step complete.':'Completion undone')}

export function finishIntake(){S.scores=computeScores();S.base={...S.scores};if(S.goals.length<2)S.goals=['strength','sleep','stress'];captureAssessment();rememberAssessment();go('analyzing');setTimeout(()=>{if(S.screen==='analyzing')showStory('intake')},1250)}
SCR.analyzing=()=>`<div class="fill" style="display:grid;place-items:center;text-align:center;padding:40px"><div>${ring(72,140,'var(--progress-ink)',`<img src="${PMARK}" style="height:44px" alt="">`)}<p class="h2" style="margin-top:26px">Weaving your profile</p><p class="muted sm">Intake · DEXA · PNOE · Whoop · Labs</p></div></div>`;
SCR.results=()=>{const s=S.scores,f=focusPillars();return `${tbar('Your PLAIT profile',"go('connect')")}<div class="pad between" style="margin:2px 0 14px"><span class="lbl">Assessment</span><button class="link" onclick="showStory('intake')">Replay recap</button></div>${profileTop(s)}<div class="pad" style="margin-top:6px">
 ${S.responses?.life219==='Yes'?supportNotice():''}
 <div class="card glow"><div class="lbl cy">Biggest impact</div><p class="h3" style="margin:6px 0 4px">Focus on ${PIL[f[0]].name} and ${PIL[f[1]].name}.</p><p class="sm muted" style="margin:0">These two strands have the largest gap to your goals. Small gains here will lift everything else.</p></div>
 <div class="lbl" style="margin:24px 0 12px">Where you are vs. where you're going</div>
 ${strandBars(s)}
 <div class="card row" style="margin-top:4px"><div class="ic">${I('social',20,'var(--tx2)')}</div><div class="grow"><b style="font:700 14px var(--display)">Connection ${s.social}</b><div class="xs muted">Woven through every strand. Classes and community events count.</div></div></div>
 <p class="xs dim" style="margin:14px 0 0">Scores blend your intake (60%) with objective data from DEXA, PNOE and Whoop (40%). Demo scores only. Safety answers do not affect your score.</p>
 <button class="btn" style="margin-top:18px" onclick="go('confirmGoals')">Confirm my goals</button><div style="height:28px"></div></div>`};
SCR.confirmGoals=()=>{const f=focusPillars();return `${tbar('Confirm goals',"go('results')")}<div class="pad">
 <p class="h1" style="margin:8px 0 8px">Lock in your focus.</p><p class="muted" style="margin:0 0 18px">Drag the numbers or use the arrows to put your most important goals first.</p>
 ${S.goals.map((g,i)=>{const G=GOALS.find(x=>x[0]===g);const label=g==='other'&&S.goalOther?S.goalOther:G[1];return `<div class="card row goal-sort" style="margin-bottom:10px"><div class="av" style="background:var(--cyd);color:var(--cy)">${i+1}</div><div class="grow"><b style="font:700 15px var(--display)">${esc(label)}</b><div class="row" style="gap:6px;margin-top:4px">${ptag(G[2])}${f.includes(G[2])?'<span class="xs cy">Matches your focus</span>':''}</div></div><div style="display:flex;flex-direction:column;gap:4px"><button class="iconbtn" style="width:30px;height:26px" onclick="mvGoal(${i},-1)" aria-label="Move up">${I('back',14).replace('<svg','<svg style="transform:rotate(90deg)"')}</button><button class="iconbtn" style="width:30px;height:26px" onclick="mvGoal(${i},1)" aria-label="Move down">${I('back',14).replace('<svg','<svg style="transform:rotate(-90deg)"')}</button></div></div>`}).join('')}
 <button class="link" style="margin:6px 0 0" onclick="go('goals')">+ Change goals</button>
 ${whyCard(true)}
 <div class="card" style="margin-top:18px"><div class="row">${I('info',18,'var(--cy)')}<span class="sm muted">Your plan is drafted from these goals, your scores and PNOE's recommendations, then reviewed by your Weaver, Coach Chad.</span></div></div>
 <button class="btn" style="margin-top:18px" onclick="go('planBuilt')">Build my plan</button><div style="height:28px"></div></div>`};
// The number is an immediate touch handle. Hold elsewhere on a card to lift it.
(()=>{
 const list=()=>Array.from(view().querySelectorAll('.goal-sort'));
 let drag;
 function start(card,y,hold){
  if(drag)return;
  const rows=list(),from=rows.indexOf(card),v=view();
  const d=drag={card,rows,from,to:from,y,start:y,scroll:v.scrollTop,v,active:false,
   slots:rows.map(el=>({top:el.offsetTop,h:el.offsetHeight}))};
  if(hold)d.timer=setTimeout(()=>lift(d),240);
  else lift(d);
 }
 function lift(d){
  if(drag!==d||!d.card.isConnected)return;
  d.active=true;d.card.classList.add('goal-lift');
  function tick(){
   if(drag!==d||!d.card.isConnected)return;
   const {v,rows,slots,from,card,y}=d,r=v.getBoundingClientRect();
   const edge=y<r.top+85?Math.max(-9,(y-r.top-85)/5):Math.min(9,Math.max(0,(y-r.bottom+42)/5));
   if(edge)v.scrollTop+=edge;
   const first=slots[0],last=slots.at(-1),origin=slots[from];
   const dy=Math.max(first.top-origin.top,Math.min(last.top+last.h-origin.h-origin.top,y-d.start+v.scrollTop-d.scroll));
   // Compare the dragged top edge with each possible landing position.
   const landing=slots.map((s,i)=>s.top+(i>from?s.h-origin.h:0));
   const to=landing.reduce((best,top,i)=>Math.abs(origin.top+dy-top)<Math.abs(origin.top+dy-landing[best])?i:best,0);
   card.style.transform='translateY('+dy+'px)';
   if(to!==d.to){
    d.to=to;
    rows.forEach((el,i)=>{
     const shift=i>from&&i<=to?-1:i<from&&i>=to?1:0;
     if(el!==card)el.style.transform='translateY('+shift*(origin.h+10)+'px)';
     el.querySelector('.av').textContent=1+(i===from?to:i+shift);
    });
   }
   d.frame=requestAnimationFrame(tick);
  }
  tick();
 }
 function end(save){
  const d=drag;if(!d)return;
  drag=null;clearTimeout(d.timer);cancelAnimationFrame(d.frame);
  if(!d.active||!d.card.isConnected)return;
  const before=d.card.getBoundingClientRect().top;
  if(save&&d.from!==d.to){
   S.goals.splice(d.to,0,S.goals.splice(d.from,1)[0]);rerender();
  }else d.rows.forEach((el,i)=>{el.classList.remove('goal-lift');el.style.transform='';el.querySelector('.av').textContent=i+1});
  const el=list()[save?d.to:d.from];
  if(el&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   const delta=before-el.getBoundingClientRect().top;
   el.animate([{transform:'translateY('+delta+'px)',boxShadow:'0 10px 24px #0002'},{transform:'translateY(0)',boxShadow:'0 0 0 transparent'}],{duration:190,easing:'ease-out'});
  }
 }
 const target=e=>!e.target.closest('button')&&e.target.closest('.goal-sort');
 document.addEventListener('pointerdown',e=>{
  const card=target(e);if(!card||e.button!==0||e.pointerType==='touch'||drag)return;
  e.preventDefault();card.setPointerCapture(e.pointerId);start(card,e.clientY,false);drag.id=e.pointerId;
 });
 document.addEventListener('pointermove',e=>{if(drag&&drag.id===e.pointerId)drag.y=e.clientY});
 for(const name of ['pointerup','pointercancel'])document.addEventListener(name,e=>{if(drag&&drag.id===e.pointerId)end(name==='pointerup')});
 document.addEventListener('touchstart',e=>{
  if(e.touches.length!==1)return end(false);
  const card=target(e);if(card)start(card,e.touches[0].clientY,!e.target.closest('.av'));
 },{passive:true});
 document.addEventListener('touchmove',e=>{
  if(!drag||drag.id!==undefined)return;
  const y=e.touches[0].clientY;
  if(!drag.active){if(Math.abs(y-drag.start)>6)end(false);return}
  if(e.cancelable)e.preventDefault();drag.y=y;
 },{passive:false});
 for(const name of ['touchend','touchcancel'])document.addEventListener(name,()=>{if(drag&&drag.id===undefined)end(name==='touchend')});
 document.addEventListener('contextmenu',e=>{if(target(e))e.preventDefault()});
 window.addEventListener('blur',()=>end(false));
 document.addEventListener('keydown',e=>{if(e.key==='Escape')end(false)});
})();
export function mvGoal(i,d){const j=i+d;if(j<0||j>=S.goals.length)return;[S.goals[i],S.goals[j]]=[S.goals[j],S.goals[i]];rerender()}
SCR.planBuilt=()=>`${tbar('Your plan is ready',"go('confirmGoals')")}<div class="fill" style="display:flex;flex-direction:column;justify-content:center;padding:30px 24px;text-align:center">
 <div style="margin:0 auto">${ring(100,120,'var(--progress-ink)',I('check',44,'var(--cy)',2.4))}</div>
 <p class="muted" style="margin:20px 0 6px">Sample plan preview · No medical clearance or clinician review</p>
 <p class="sm dim" style="margin:0 0 30px">A 12-week plan: weekly sessions at Plait, habits on your own, monthly services and a check-in every 4 weeks.</p>
 <div class="card" style="text-align:left;margin-bottom:22px"><div class="row">${I('clock',18,'var(--cy)')}<span class="sm muted"><b style="color:var(--tx)">Demo:</b> next we jump to Diane, a member in week 7 of her 12-week HYROX block, so you can see a plan with real history.</span></div></div>
 <button class="btn" onclick="enterMember()">See Diane's plan</button></div>`;

/* --- Home --- */

// The recap reel: land on the current part, mark parts as they scroll into view so their copy
// animates once, and keep the progress segments in step (from the original render()).
SCR.story.after=()=>{
 const v=view(),reel=v.querySelector('.story-reel');if(!reel)return;
 const pages=Array.from(reel.children),progress=v.querySelector('.story-progress');
 reel.scrollTop=pages[S.storyIndex]?.offsetTop||0;
 const mark=()=>{
  const mid=reel.scrollTop+reel.clientHeight/2,i=pages.findIndex(p=>mid>=p.offsetTop&&mid<p.offsetTop+p.offsetHeight);
  if(i<0)return;pages[i].classList.add('seen');if(i===S.storyIndex)return;S.storyIndex=i;
  progress.setAttribute('aria-label',`Part ${i+1} of ${PK.length}`);PK.forEach((k,j)=>{progress.children[j].style.background=j<=i?PIL[k].c:'#eee'});
 };
 mark();reel.addEventListener('scroll',mark,{passive:true});
};

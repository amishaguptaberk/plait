import { I, PIL, PK } from '../lib/icons.js';
import { DAYN, WOD, dayDate } from '../lib/data.js';
import { S, fresh, target } from '../lib/state.js';
import { brandTop, closeSheet, esc, go, openSheet, toast } from '../lib/core.js';
import { ring, strandMeter } from '../lib/visuals.js';
import { SCR } from './registry.js';
import { planPace, planScore, strandPct } from './plan.js';

/* --- Home --- */
export const teamArticles=[
 {key:'maint',topic:'Nutrition',title:'Protein, simplified',preview:'Easy ways to add protein to meals you already love.',time:'1 min',body:`
 <p>Think of a meal you can make half asleep. Maybe it’s toast with a thick slice of tomato, a bowl of noodles, or the rice you saved from last night. That’s a good place to start.</p>
 <h3>Keep the part you love</h3>
 <p>If you love tomato toast for the crunch and the salt, keep both. Spread cottage cheese on the toast before you add the tomato, or pile on white beans mashed with olive oil and lemon. Finish with the same flaky salt and cracked pepper.</p>
 <h3>Let dinner do double duty</h3>
 <p>When you’re already cooking, set aside a little extra tofu, chicken, or lentils before you add the sauce. Tomorrow, those leftovers can go in a wrap, on a salad, or into a bowl of noodles with chili crisp.</p>
 <p>For a quick rice bowl, warm a handful of frozen shelled edamame according to the package directions. Toss with rice, sliced cucumber, and your favorite dressing. A squeeze of lime brings it together.</p>
 <h3>Make one decision at the store</h3>
 <p>Pick one protein you like and name two meals you’d happily eat it with. If you can picture both, you’ve got a plan for the next busy day.</p>`},
 {key:'mind',topic:'Mindset',title:'Grit and grace, together',preview:'How to talk to yourself after a tough workout.',time:'1 min',body:`
 <p>You planned four rounds. You finished three. On the walk home, those three rounds disappear from the story, and all you can think about is the one you missed.</p>
 <p>Here’s a way to debrief while the workout is still fresh. Give yourself the same attention you’d give a training partner.</p>
 <h3>Call the play</h3>
 <p>Describe what happened in one sentence. “I went out fast on the first round and needed longer breaks by the third.” That gives you a detail you can use the next time you train.</p>
 <h3>Give yourself credit</h3>
 <p>What did you do well once things got hard? Maybe you asked for a modification, kept your form steady, or took a break when you needed one. Be specific enough that you’ll recognize it next time.</p>
 <h3>Choose a cue for next time</h3>
 <p>Imagine you’re back at the start of that first round. What would you want your coach to say? Try something short enough to remember when the room gets loud. “Start easy.” “Find my rhythm.” “One rep at a time.”</p>
 <p>Write that cue next to your next session. You can leave the rest of today’s workout at the gym.</p>`},
 {key:'mend',topic:'Sleep',title:'Your circadian reset',preview:'What morning light can do for your bedtime routine.',time:'1 min',body:`
 <p>Your bedtime routine can start while the kettle boils. Open the curtains, pull on a sweater, and take your first few sips outside.</p>
 <h3>Why the morning matters</h3>
 <p>Light is one of the signals your body uses to tell time. Daylight early in your waking day helps set the timing of your internal clock. A familiar morning routine gives you a chance to get that signal regularly.</p>
 <h3>Find a moment you already have</h3>
 <p>Walk the dog around the block, wait outside for your ride, or eat breakfast on the front steps. If you leave home before sunrise, try taking your first break outdoors once it’s light.</p>
 <p>On a packed morning, even the walk from the bus stop can be your cue. Pick something you’ll still want to do on a rainy Tuesday.</p>
 <h3>Give the evening a cue, too</h3>
 <p>As you wind down, switch off the bright overhead lights and turn on a softer lamp. Put tomorrow’s mug or walking shoes somewhere you’ll see them when you wake up.</p>
 <p>After a few days, notice when you naturally start to feel sleepy. Which part of the routine felt easy enough to keep?</p>`}
];
export var readingTrigger;
export function restoreReadingFocus(){if(readingTrigger){readingTrigger.focus({preventScroll:true});readingTrigger=null}}
export function readArticle(index,trigger){openArticle(teamArticles[index],trigger)}
// Opens any article in the reading sheet (Diane's team cards, Diane's featured card).
export function openArticle(article,trigger){
 const {key,topic,title,time,body}=article;
 readingTrigger=trigger;
 openSheet(`<article class="reading" role="dialog" aria-modal="true" aria-labelledby="read-heading" style="--topic:var(--${key})">
 <header><span class="read-topic">${topic}</span><span>${time} read</span><button aria-label="Close article" onclick="closeSheet()">${I('x')}</button></header>
 <h2 id="read-heading">${title}</h2>${body}<button class="btn" onclick="closeSheet()">Done</button></article>`);
 document.querySelector('.reading header button').focus({preventScroll:true});
}
document.addEventListener('keydown',e=>{
 if(!readingTrigger)return;
 if(e.key==='Escape'){e.preventDefault();closeSheet()}
 if(e.key==='Tab'){
  e.preventDefault();
  const [first,last]=document.querySelectorAll('.reading button');
  (document.activeElement===first?last:first).focus();
 }
});
SCR.home=()=>{const ps=planScore(),s=S.scores;const next=S.booked[0];
 return `${brandTop()}
 <div class="pad between" style="padding-top:12px;padding-bottom:18px"><div><div class="lbl">Thursday, Nov 12</div><p class="h1" style="font-size:21px;margin-top:4px">Let's go, ${esc(S.user.first)}</p></div><div style="text-align:right"><div class="num" style="color:var(--cy);font-size:20px">37 days</div><div class="xs dim">to HYROX</div></div></div>
 <div class="week">${[-4,-3,-2,-1,0,1,2].map(o=>{const d=dayDate(o);return `<div class="d ${o===0?'on':''}">${DAYN[d.getDay()]}<b>${d.getDate()}</b><i class="${o<0&&o!==-2?'y':''}"></i></div>`}).join('')}</div>
 <div class="sec"><button class="card glow" style="width:100%;text-align:left" onclick="go('plan')"><div class="row" style="gap:18px">${ring(ps,96,'var(--progress-ink)',`<div><div style="font:700 24px/1 var(--display)">${ps}%</div><div class="lbl" style="font-size:8px;margin-top:3px">This week</div></div>`)}
  <div class="grow"><div class="lbl cy">Plan score</div><p class="h3" style="margin:4px 0 6px">Week 7 of 12 · on pace for ${planPace()}%</p>
  </div></div><div class="strand-meter-list home-strand-meters">${PK.map(k=>strandMeter(k,strandPct(k))).join('')}</div></button></div>
 ${!S.checkinDone?`<div class="sec" style="margin-top:12px"><button class="card row" style="width:100%;text-align:left" onclick="go('checkin')"><div class="ic" style="color:var(--cy)">${I('target',20)}</div><div class="grow"><b style="font:700 15px var(--display)">Week 8 check-in · Thu, Nov 19</b><div class="xs muted">3 minutes · updates your PLAIT score</div></div>${I('chev',18,'var(--tx3)')}</button></div>`:''}
 <div class="sec"><div class="between" style="margin-bottom:10px"><span class="lbl">Up next</span><button class="link" onclick="go('book')">Book</button></div>
 ${next?upRow(next):`<div class="card row"><div class="ic" style="background:var(--move)">${I('move',20,PIL.move.c)}</div><div class="grow"><b style="font:700 15px var(--display)">Engine · 12:00 PM</b><div class="xs muted">Today · Jess Park · then compression at 1:00 PM</div></div><span class="pill" style="color:var(--good)">Booked</span></div>`}</div>
 <div class="sec"><div class="between" style="margin-bottom:10px"><span class="lbl">Workout of the day</span><button class="link" onclick="go('train')">Log score</button></div>
 <button class="hero ph strand-surface" style="--accent:var(--move);width:100%;text-align:left" onclick="go('train')"><span class="pill" style="align-self:flex-start;background:var(--move);color:var(--tx)">Strength track</span><p class="h1" style="margin:10px 0 4px">${WOD.strength.title}</p><p class="sm muted" style="margin:0">Back squat 5 × 5 · RDL · finisher</p></button></div>
 <div class="sec"><div class="between" style="margin-bottom:10px"><span class="lbl">Milestones</span><button class="link" onclick="go('history')">All</button></div></div>
 <div class="hscroll">${milestoneCards()}</div>
 <div class="sec"><div class="between" style="margin-bottom:10px"><span class="lbl">Your PLAIT profile</span><button class="link" onclick="go('progress')">Progress</button></div>
 <button class="card" style="width:100%;text-align:left"><div class="row" style="justify-content:space-between">${PK.map(k=>`<div style="text-align:center;flex:1">${ring(s[k],58,PIL[k].c,`<b class="num" style="font-size:15px">${s[k]}</b>`).replace('flex:none','flex:none;margin:0 auto')}<div style="font:700 9px var(--display);letter-spacing:.12em;text-transform:uppercase;color:var(--tx2);margin-top:6px">${PIL[k].name}</div></div>`).join('')}</div></button></div>
 <div class="sec"><span class="lbl">From the Plait team</span></div>
 <div class="hscroll team-reads">${teamArticles.map(({key,topic,title,preview,time},i)=>`<article class="team-read" style="--topic:var(--${key})">
   <h3><button aria-haspopup="dialog" onclick="readArticle(${i},this)">${title}</button></h3><p>${preview}</p>
   <footer><span>${time} read</span><span class="read-topic">${topic}</span></footer>
 </article>`).join('')}</div>`};
SCR.home.after=null;
export function upRow(b){const p=b.p;return `<div class="card row"><div class="ic" style="background:${PIL[p].c}">${I(p,20,PIL[p].c,2.1)}</div><div class="grow"><b style="font:700 15px var(--display)">${b.name} · ${b.time}</b><div class="xs muted">${b.when} · ${b.where}</div></div><span class="pill" style="color:var(--good)">Booked</span></div>`}
export function milestoneCards(){return [['6','Run Club runs','4 to your singlet',PIL.move.c,'move'],['4','friends brought','Jess is on a trial','var(--cy)','social'],['85%','best week','Week 6 of 12',PIL.mind.c,'flame'],['1,240','min recovery','Sauna, cold, compression',PIL.mend.c,'mend']].map(([v,u,d,c,ic])=>`<div class="card ${PIL[ic]?"strand-surface":""}" style="min-width:150px;--accent:${c}"><div>${I(ic,18)}</div><div style="font:700 26px/1 var(--display);margin-top:10px">${v}</div><div class="sm" style="font-weight:600">${u}</div><div class="xs dim" style="margin-top:2px">${d}</div></div>`).join('')}

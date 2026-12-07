import { I } from './icons.js';
import { S } from './state.js';
import { weave } from './visuals.js';

/* ---------- Intake ---------- */
export const CH=(t,v,d)=>({t,v,d});
export const INTAKE=[
 {p:'move',id:'days',q:'How many days a week do you train right now?',type:'choice',o:[CH('0 days',10),CH('1–2 days',45),CH('3–4 days',80),CH('5+ days',95)]},
 {p:'move',id:'strength',q:'How familiar are you with strength training?',hint:'Squat, press, deadlift, kettlebells',type:'scale',lo:'Beginner',hi:'Advanced'},
 {p:'move',id:'cardio',q:'How would you rate your aerobic fitness?',hint:'Could you hold a conversation during a 30-minute jog or row?',type:'scale',lo:'Low',hi:'Excellent'},
 {p:'move',id:'pain',q:'Is any pain or injury limiting how you move?',type:'choice',o:[CH('No',95),CH('Minor — I work around it',70),CH('Moderate — it changes my training',45),CH('Significant — it stops me',20)],follow:{min:95,label:'Tell us more about your limitation',ph:'Where is it, how long have you had it, what makes it worse, and is a doctor or physio treating it?'}},
 {p:'mend',id:'wake',q:'How recovered do you usually feel when you wake up?',type:'scale',lo:'Exhausted',hi:'Fully recharged'},
 {p:'mend',id:'recov',q:'How often do you use recovery practices?',hint:'Sauna, cold plunge, mobility, massage, compression',type:'choice',o:[CH('Rarely or never',15),CH('A few times a month',45),CH('Weekly',75),CH('Several times a week',95)]},
 {p:'mend',id:'mob',q:'Can you sit in a deep squat comfortably for 30 seconds?',type:'choice',o:[CH('Yes, easily',90),CH('With some effort',60),CH('Not really',30)]},
 {p:'mend',id:'know',q:'How confident are you that you know how to recover well?',type:'scale',lo:'Not at all',hi:'Very confident'},
 {p:'mind',id:'stress',q:'Over the past two weeks, how stressed have you felt?',type:'scale',lo:'Calm',hi:'Overwhelmed',rev:true},
 {p:'mind',id:'hard',q:'When a workout gets hard, what usually happens?',type:'choice',o:[CH('I back off or stop',30),CH('I push through, but my self-talk turns negative',55),CH('I stay present and adjust',85),CH('I lean in — I like the challenge',90)]},
 {p:'mind',id:'practice',q:'Do you have a breathwork, meditation or journaling practice?',type:'choice',o:[CH('No',20),CH('Occasionally',55),CH('Yes, regularly',90)]},
 {p:'mind',id:'conf',q:'How confident are you that you will reach your goals?',type:'scale',lo:'Doubtful',hi:'Certain'},
 {p:'maint',id:'sleep',q:'How many hours do you sleep on a typical night?',type:'choice',o:[CH('Under 6',20),CH('6–7',55),CH('7–8',85),CH('8+',95)]},
 {p:'maint',id:'nutri',q:'How well does your nutrition support your goals?',hint:'Protein, plants, consistency',type:'scale',lo:'Not at all',hi:'Dialed in'},
 {p:'maint',id:'water',q:'How much water do you drink a day?',type:'choice',o:[CH('Less than 32 oz',25),CH('32–64 oz',60),CH('64–100 oz',85),CH('100+ oz',95)]},
 {p:'maint',id:'routine',q:'How consistent are your daily routines?',hint:'Wake time, meals, movement, screens off',type:'scale',lo:'Chaotic',hi:'Very consistent'},
 {p:'maint',id:'energy',q:'How much energy do you have for training and daily life?',hint:'Think about how recovered you feel going into a workout, and whether you have enough left to get through your day.',type:'scale',lo:'Running on empty',hi:'Energized and ready'},
 {p:'maint',id:'social',q:'How connected do you feel to people who support your health?',hint:'At PLAIT, we weave four strands of health together—Move, Mend, Mind, and Maintain—to help you build strength, resilience, and lasting health.',type:'scale',lo:'Isolated',hi:'Very connected',social:true}
];
export const SAMPLE={days:80,strength:4,cardio:3,pain:70,wake:2,recov:15,mob:60,know:2,stress:4,hard:55,practice:20,conf:4,sleep:55,nutri:3,water:60,routine:2,energy:3,social:3,painNote:'Left knee — sore on deep squats and stairs since a ski fall last winter. Saw a physio in March, not currently in treatment.'};
export const GOALS=[
 ['strength','Build strength','move'],['community','Connect with my community','maint'],['fat','Lose fat','maint'],['sleep','Better sleep','maint'],['stress','Reduce stress','mind'],
 ['nutrition','Improve nutrition','maint'],['race','Train for a race or competition','move'],['pain','Get out of pain','mend'],
 ['event','Get ready for an event','move'],['health','Overall health & longevity','mend'],['other','Something else','mind']
];
/* Objective data (DEXA + PNOE + wearables) — sample */
export const OBJ={move:76,mend:44,mind:56,maint:50};

/* ---------- Services & schedule (sample) ---------- */
export const COACH={sam:'Coach Chad',jess:'Jess Park',marcus:'Marcus Lee',ava:'Ava Torres',dre:'Dre Collins'};
export const CLASSTYPES={
 strength:{name:'Strength',p:'move',room:'Strength Room',dur:60,cap:18,fmt:'Group class · barbell and dumbbell lifts'},
 engine:{name:'Engine',label:'Engine · Cardio',p:'move',room:'Training Room 2',dur:45,cap:22,fmt:'Group class · rowing, bike and conditioning'},
 breath:{name:'Flow · Breathwork',p:'mind',room:'Stillness Room',dur:30,cap:14,fmt:'Guided breathing, seated or lying down'},
 medit:{name:'Flow · Meditation',p:'mind',room:'Stillness Room',dur:30,cap:14,fmt:'Guided meditation'},
 mobility:{name:'Flow · Mobility',p:'mend',room:'Stillness Room',dur:45,cap:14,fmt:'Stretching and joint mobility'}
};
export const SERVICES=[
 {id:'contrast',name:'Recovery: sauna + cold',d:'Communal sauna, cold plunge, contrast',p:'mend',dur:45,pay:'incl',walk:45},
 {id:'compress',name:'Dynamic compression',d:'Wellness lounge',p:'mend',dur:30,pay:'incl',walk:45},
 {id:'redpanel',name:'Red light panels',d:'Core MEND',p:'mend',dur:15,pay:'incl',walk:40},
 {id:'redbed',name:'Red light bed',d:'1 session a day with Mend add-on',p:'mend',dur:20,pay:'daily',cr:4,walk:40},
 {id:'imshot',name:'IM shot',d:'B12, vitamin D, glutathione',p:'mend',dur:15,pay:'im',cr:3,walk:40},
 {id:'massage',name:'Massage',d:'Sports or deep tissue',p:'mend',dur:60,pay:'allow',units:2,cr:14,walk:155},
 {id:'acu',name:'Acupuncture',d:'Licensed acupuncturist',p:'mend',dur:60,pay:'allow',units:2,cr:12,walk:140},
 {id:'hbot',name:'Hyperbaric oxygen (HBOT)',d:'Hyperbaric chamber',p:'mend',dur:60,pay:'allow',units:1,cr:16,walk:200},
 {id:'iv',name:'IV therapy',d:'Hydration, recovery, immunity',p:'mend',dur:45,pay:'usd',usd:99,cr:15,walk:175},
 {id:'workshop',name:'Mindset workshop',d:'Led by our sports psychologist',p:'mind',dur:60,pay:'free',walk:25},
 {id:'course',name:'Mindset course',d:'4-week cohort',p:'mind',dur:60,pay:'cr',cr:10,walk:125},
 {id:'pcoach',name:'Personal coaching',d:'1:1 · 60 min',p:'move',dur:60,pay:'cr',cr:12,walk:150},
 {id:'nutri',name:'Nutrition coaching',d:'1:1 session',p:'maint',dur:45,pay:'cr',cr:10,walk:125},
 {id:'life',name:'Lifestyle coaching',d:'Sleep, routines, habits',p:'maint',dur:45,pay:'cr',cr:10,walk:125},
 {id:'goalset',name:'Goal-setting session',d:'With your Weaver',p:'maint',dur:45,pay:'cr',cr:10,walk:125},
 {id:'dexa',name:'DEXA body composition',d:'Included at join + renewal',p:'maint',dur:20,pay:'cr',cr:5,walk:65},
 {id:'pnoe',name:'PNOE metabolic test',d:'Included at join + renewal · add VO2 max',p:'maint',dur:45,pay:'cr',cr:8,walk:100}
];
export function svPay(s){
 if(s.pay==='incl')return {label:'Included',sub:'Core MEND',ok:true,c:0};
 if(s.pay==='free')return {label:'Free for members',sub:'',ok:true,c:0};
 if(s.pay==='daily')return {label:'Included today',sub:'Mend add-on · 1 a day',ok:true,c:0};
 if(s.pay==='im')return S.imLeft>0?{label:`Included · ${S.imLeft} of 3 left`,sub:'IM shots this month',ok:true,c:0,im:1}:{label:`${s.cr} credits`,sub:'',ok:S.credits>=s.cr,c:s.cr};
 if(s.pay==='allow')return S.allow>=s.units?{label:'Included · Mend add-on',sub:`Uses ${s.units} of your ${S.allow} monthly recovery units`,ok:true,c:0,al:s.units}:{label:`${s.cr} credits`,sub:`$${s.cr*10} member price`,ok:S.credits>=s.cr,c:s.cr};
 if(s.pay==='usd')return {label:`$${s.usd} · Mend add-on price`,sub:'Charged to your account',ok:true,c:0,usd:s.usd};
 return {label:`${s.cr} credits`,sub:`$${s.cr*10} member price`,ok:S.credits>=s.cr,c:s.cr};
}
export function svBadge(s){const p=svPay(s);return p.c?`${s.cr} credits`:p.usd?`$${p.usd}`:s.pay==='allow'?'Included':s.pay==='im'?'3 / mo incl.':s.pay==='free'?'Free':s.pay==='daily'?'Daily incl.':'Included'}
export function slots(off){const dow=dayDate(off).getDay();return dow===6?['7:30 AM','8:45 AM','10:00 AM','11:15 AM','12:15 PM']:dow===0?['1:00 PM','2:00 PM','3:00 PM','4:00 PM','4:45 PM']:['6:00 AM','7:30 AM','9:00 AM','10:30 AM','12:00 PM','1:30 PM','3:00 PM','4:30 PM','6:00 PM','7:15 PM']}
export const HOURS=[['Monday – Friday','5:30 AM – 8:00 PM'],['Saturday','7:30 AM – 1:00 PM'],['Sunday','1:00 PM – 5:30 PM']];
export const DAYN=['SUN','MON','TUE','WED','THU','FRI','SAT'];
export const DIANE_TODAY=new Date(2026,10,12); // Thu Nov 12 2026
export let TODAY=DIANE_TODAY;
// The Diane demo runs in October; the schedule and day strips follow whichever member is shown.
export function setToday(date){TODAY=date}
export function dayDate(off){const d=new Date(TODAY);d.setDate(d.getDate()+off);return d}
export function sched(off){
  const dow=dayDate(off).getDay();
  const base=dow===6?[['8:00 AM','strength','jess'],['9:00 AM','breath','ava'],['9:15 AM','strength','marcus'],['10:15 AM','mobility','ava'],['10:30 AM','engine','dre']]
  :dow===0?[['4:00 PM','medit','ava']]
  :[['5:30 AM','strength','sam'],['6:45 AM','strength','jess'],['7:00 AM','breath','ava'],['8:00 AM','engine','marcus'],['8:15 AM','mobility','ava'],['9:15 AM','engine','dre'],['9:30 AM','medit','ava'],['12:00 PM','engine','jess'],['5:15 PM','strength','marcus'],['6:00 PM','breath','dre'],['6:30 PM','strength','sam']];
  return base.map(([t,k,c],i)=>{const ct=CLASSTYPES[k];const seed=(off*7+i*13+dow*3)%11;const taken=Math.min(ct.cap,Math.round(ct.cap*(.45+seed*.055)));return {id:`c${off}-${i}`,time:t,k,coach:COACH[c],taken,cap:ct.cap,off}})
}


/* ---------- WODs ---------- */
export const WOD={
 strength:{title:'Squat Day',by:'Programmed by Head Coach Chad',body:'A. Back Squat\n5 × 5 @ 75% of 1RM · rest 2:00\nYour 1RM: 185 lb → working weight 140 lb\n\nB. Romanian Deadlift\n4 × 8 · tempo 3-1-1 · rest 1:30\n\nC. Finisher — 3 rounds\n12 DB walking lunges\n10 push-ups\n:30 hollow hold',score:'Heaviest set of 5 (lb)',measure:'Back squat · lb',unit:'lb',kind:'load',
   lb:[['Kara M.','F',31,185,true,14],['Tyler B.','M',38,275,true,9],['Jordan W.','M',29,255,true,11],['Priya S.','F',35,155,true,7],['Chris D.','M',47,225,true,5],['Lena R.','F',44,135,false,6],['Mateo G.','M',52,185,true,4],['Hannah K.','F',27,170,true,8]]},
 engine:{title:'Row · Bike · Ball',by:'Programmed by Head Coach Chad',body:'For time — 4 rounds\n500 m row\n15 cal assault bike\n20 wall balls (20 / 14 lb)\n\nTime cap: 24:00\nScale: 350 m row · 10 cal · 15 wall balls',score:'Total time',measure:'Row, bike and wall balls · time',unit:'',kind:'time',
   lb:[['Kara M.','F',31,'16:42',true,12],['Tyler B.','M',38,'15:58',true,10],['Jordan W.','M',29,'14:31',true,13],['Priya S.','F',35,'18:05',true,6],['Chris D.','M',47,'17:20',true,4],['Lena R.','F',44,'19:47',false,5],['Mateo G.','M',52,'20:12',true,3],['Hannah K.','F',27,'17:01',true,9]]}
};

import { I } from './icons.js';
import { S } from './state.js';
import { weave } from './visuals.js';

/* ---------- Services & schedule (sample) ---------- */
export const COACH={sam:'Coach Chad',jess:'Jess Park',marcus:'Marcus Lee',ava:'Ava Torres',dre:'Dre Collins'};
export const CLASSTYPES={
 strength:{name:'Strength',p:'move',room:'Strength Room',dur:60,cap:18},
 engine:{name:'Engine',p:'move',room:'Training Room 2',dur:45,cap:22},
 breath:{name:'Flow · Breathwork',p:'mind',room:'Stillness Room',dur:30,cap:14},
 medit:{name:'Flow · Meditation',p:'mind',room:'Stillness Room',dur:30,cap:14},
 mobility:{name:'Flow · Mobility',p:'mend',room:'Stillness Room',dur:45,cap:14}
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
export const TODAY=new Date(2026,10,12); // Thu Nov 12 2026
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
 strength:{title:'Squat Day',by:'Programmed by Head Coach Chad',body:'A. Back Squat\n5 × 5 @ 75% of 1RM · rest 2:00\nYour 1RM: 185 lb → working weight 140 lb\n\nB. Romanian Deadlift\n4 × 8 · tempo 3-1-1 · rest 1:30\n\nC. Finisher — 3 rounds\n12 DB walking lunges\n10 push-ups\n:30 hollow hold',score:'Heaviest set of 5 (lb)',unit:'lb',kind:'load',
   lb:[['Kara M.','F',31,185,true,14],['Tyler B.','M',38,275,true,9],['Jordan W.','M',29,255,true,11],['Priya S.','F',35,155,true,7],['Chris D.','M',47,225,true,5],['Lena R.','F',44,135,false,6],['Mateo G.','M',52,185,true,4],['Hannah K.','F',27,170,true,8]]},
 engine:{title:'Row · Bike · Ball',by:'Programmed by Head Coach Chad',body:'For time — 4 rounds\n500 m row\n15 cal assault bike\n20 wall balls (20 / 14 lb)\n\nTime cap: 24:00\nScale: 350 m row · 10 cal · 15 wall balls',score:'Total time',unit:'',kind:'time',
   lb:[['Kara M.','F',31,'16:42',true,12],['Tyler B.','M',38,'15:58',true,10],['Jordan W.','M',29,'14:31',true,13],['Priya S.','F',35,'18:05',true,6],['Chris D.','M',47,'17:20',true,4],['Lena R.','F',44,'19:47',false,5],['Mateo G.','M',52,'20:12',true,3],['Hannah K.','F',27,'17:01',true,9]]}
};

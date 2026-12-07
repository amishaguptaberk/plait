import { I } from './icons.js';
import { S } from './state.js';
import { weave } from './visuals.js';

/* ---------- Club hours and the sample calendar (activities come from the API catalog) ---------- */
export const HOURS=[['Monday – Friday','5:30 AM – 8:00 PM'],['Saturday','7:30 AM – 1:00 PM'],['Sunday','1:00 PM – 5:30 PM']];
export const DAYN=['SUN','MON','TUE','WED','THU','FRI','SAT'];
export const TODAY=new Date(2026,10,12); // Thu Nov 12 2026
export function dayDate(off){const d=new Date(TODAY);d.setDate(d.getDate()+off);return d}

/* ---------- WODs ---------- */
export const WOD={
 strength:{title:'Squat Day',by:'Programmed by Head Coach Chad',body:'A. Back Squat\n5 × 5 @ 75% of 1RM · rest 2:00\nYour 1RM: 185 lb → working weight 140 lb\n\nB. Romanian Deadlift\n4 × 8 · tempo 3-1-1 · rest 1:30\n\nC. Finisher — 3 rounds\n12 DB walking lunges\n10 push-ups\n:30 hollow hold',score:'Heaviest set of 5 (lb)',unit:'lb',kind:'load',
   lb:[['Kara M.','F',31,185,true,14],['Tyler B.','M',38,275,true,9],['Jordan W.','M',29,255,true,11],['Priya S.','F',35,155,true,7],['Chris D.','M',47,225,true,5],['Lena R.','F',44,135,false,6],['Mateo G.','M',52,185,true,4],['Hannah K.','F',27,170,true,8]]},
 engine:{title:'Row · Bike · Ball',by:'Programmed by Head Coach Chad',body:'For time — 4 rounds\n500 m row\n15 cal assault bike\n20 wall balls (20 / 14 lb)\n\nTime cap: 24:00\nScale: 350 m row · 10 cal · 15 wall balls',score:'Total time',unit:'',kind:'time',
   lb:[['Kara M.','F',31,'16:42',true,12],['Tyler B.','M',38,'15:58',true,10],['Jordan W.','M',29,'14:31',true,13],['Priya S.','F',35,'18:05',true,6],['Chris D.','M',47,'17:20',true,4],['Lena R.','F',44,'19:47',false,5],['Mateo G.','M',52,'20:12',true,3],['Hannah K.','F',27,'17:01',true,9]]}
};

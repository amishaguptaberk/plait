import { PK } from './icons.js';
import { GOALS, INTAKE, OBJ } from './data.js';
import { BLOCK } from '../screens/plan.js';

/* ---------- State ---------- */
export function fresh(){
 return {screen:'welcome',user:{first:'Diane',last:'Brooks',email:'diane@email.com',phone:'(214) 555-0182',dob:'1992-04-18',sex:'Female'},
  ans:{},qi:0,goals:[],goalOther:'',eventDate:'',wear:{whoop:true,garmin:false,apple:false},diag:{dexa:false,pnoe:false,labs:false},
  why:'',whyTags:[],persona:false,openStrand:'move',pview:'strand',rw:6,raceDate:'',raceUnknown:false,profView:'map',scores:null,base:null,plan:null,tab:'home',bookTab:'move',day:0,cf:'all',track:'strength',lbg:'all',lba:'all',
  logged:{},bumps:{},credits:14,allow:2,imLeft:2,booked:[],charges:[],reward:false,checkinDone:false,weekHist:[61,72,82]};
}
export let S=fresh();
export function setState(next){S=next}
export function resetState(){S=fresh()}
export function computeScores(){
 const sc={};PK.forEach(k=>{const qs=INTAKE.filter(q=>q.p===k);let tot=0,n=0;qs.forEach(q=>{let v=S.ans[q.id];if(v==null)return;if(q.type==='scale')v=q.rev?(5-v)*25:(v-1)*25;tot+=v;n++});const intake=n?tot/n:60;sc[k]=Math.round(intake*.6+OBJ[k]*.4)});
 const soc=S.ans.social!=null?(S.ans.social-1)*25:50; sc.social=Math.round(soc);
 sc.overall=Math.round((sc.move+sc.mend+sc.mind+sc.maint)/4);
 return sc;
}
export function target(k){if(S.persona)return BLOCK.target[k];const linked=S.goals.some(g=>{const G=GOALS.find(x=>x[0]===g);return G&&G[2]===k});const s=(S.base||S.scores)[k];return Math.min(95,Math.max(s+12,linked?85:75))}
export function focusPillars(){const s=S.scores;return PK.slice().sort((a,b)=>(s[a]-target(a))-(s[b]-target(b))).slice(0,2)}

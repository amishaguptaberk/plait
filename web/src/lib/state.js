
/* ---------- State ---------- */
export function fresh(){
 return {screen:'welcome',user:{first:'Maya',last:'Brooks',email:'maya@email.com',phone:'(214) 555-0182',dob:'1992-04-18',sex:'Female'},
  ans:{},painNote:'',qi:0,assessKind:'intake',assessMsg:'',formErr:null,submitting:false,selfScores:null,week:null,heard:null,heardItems:[],heardEditing:null,focus:null,weekPlan:null,weekStatus:null,weekMsg:'',weekBusy:false,planEdit:null,goals:[],goalOther:'',eventDate:'',wear:{whoop:true,garmin:false,apple:false},diag:{dexa:false,pnoe:false,labs:false},
  why:'',whyTags:[],persona:false,openStrand:'move',pview:'strand',raceDate:'',raceUnknown:false,profView:'map',scores:null,base:null,plan:null,tab:'home',bookTab:'move',day:0,cf:'all',track:'strength',lbg:'all',lba:'all',
  logged:{},bumps:{},credits:14,allow:2,imLeft:2,booked:[],charges:[],reward:false,checkinDone:false,today:null,weekReview:null,todayMsg:'',activityLogs:null};
}
export let S=fresh();
export function setState(next){S=next}
export function resetState(){S=fresh()}

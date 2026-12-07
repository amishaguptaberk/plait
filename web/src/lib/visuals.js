import { PMARK, I, PIL, PK } from './icons.js';
import { S } from './state.js';
import { go, rerender, view } from './core.js';

/* ---------- Visuals ---------- */
export function ring(pct,size=120,color='var(--progress-ink)',inner=''){
 const progress=Math.min(100,Math.max(0,pct));
 const stroke=Math.round(size*.15);
 const r=(size-stroke)/2,c=2*Math.PI*r,off=c*(1-progress/100);
 const arc=progress===0?'':`<circle class="progress-arc" cx="${size/2}" cy="${size/2}" r="${r}" stroke="${color}" stroke-width="${stroke}" fill="none" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${off}"/>`;
 return `<div style="position:relative;width:${size}px;height:${size}px;flex:none"><svg width="${size}" height="${size}" style="transform:rotate(-90deg)" aria-hidden="true"><circle cx="${size/2}" cy="${size/2}" r="${r}" stroke="var(--s3)" stroke-width="${stroke}" fill="none"/>${arc}</svg><div style="position:absolute;inset:0;display:grid;place-items:center;text-align:center">${inner}</div></div>`;
}
/* PLAIT weave: four strands as arcs around the overall score */
export function weave(sc,size=270){
 const cx=size/2,cy=size/2,R=size/2-30,sw=18;
 const arc=(a0,a1,r)=>{const p=(a)=>[cx+r*Math.cos(a),cy+r*Math.sin(a)];const [x0,y0]=p(a0),[x1,y1]=p(a1);const large=a1-a0>Math.PI?1:0;return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 ${large} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`};
 let g='',lab='';
 PK.forEach((k,i)=>{
  const start=-Math.PI/2+i*Math.PI/2+0.12, end=-Math.PI/2+(i+1)*Math.PI/2-0.12;
  const span=end-start, fill=start+span*sc[k]/100;
  g+=`<path d="${arc(start,end,R)}" stroke="#17171716" stroke-width="${sw}" fill="none" stroke-linecap="round"/>`;
  g+=`<path d="${arc(start,fill,R)}" stroke="${PIL[k].c}" stroke-width="${sw}" fill="none" stroke-linecap="round" filter="url(#glow)"><title>${PIL[k].name}: ${sc[k]} / 100</title></path>`;
  const mid=start+span/2, lx=cx+(R+30)*Math.cos(mid), ly=cy+(R+30)*Math.sin(mid);
  lab+=`<div style="position:absolute;left:${lx}px;top:${ly}px;transform:translate(-50%,-50%);text-align:center;line-height:1.1;background:var(--bg);padding:3px 6px;border-radius:8px"><div class="num" style="font-size:17px">${sc[k]}</div><div style="font:700 9px var(--display);letter-spacing:.12em;color:var(--tx);text-transform:uppercase">${PIL[k].name}</div></div>`;
 });
 const inner=R-sw/2-10, pH=Math.round(inner*1.72);
 return `<div class="ringwrap" style="width:${size+40}px;height:${size+40}px;margin:0 auto">
 <svg width="${size+40}" height="${size+40}" viewBox="-20 -20 ${size+40} ${size+40}" style="position:relative"><defs><filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter><radialGradient id="core"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#FFFFFF"/></radialGradient></defs>
 <circle cx="${cx}" cy="${cy}" r="${inner}" fill="url(#core)" stroke="#1717171A"/><circle cx="${cx}" cy="${cy}" r="${R+sw/2+6}" fill="none" stroke="#17171716" stroke-dasharray="2 6"/>${g}</svg>
 <div style="position:absolute;inset:20px;">${lab}</div>
 <div style="position:absolute;inset:0;display:grid;place-items:center;pointer-events:none"><div style="position:relative;width:${pH*0.74}px;height:${pH}px;display:grid;place-items:center">
  <div style="position:absolute;inset:0;-webkit-mask:url(${PMARK}) center/contain no-repeat;mask:url(${PMARK}) center/contain no-repeat;background:var(--tx);opacity:.06"></div>
  <div style="position:relative;text-align:center;transform:translateY(4px)"><div style="font:900 70px/1 var(--display);color:var(--tx)">${sc.overall}</div><div class="lbl" style="margin-top:4px;color:var(--tx)">PLAIT score</div></div></div></div></div>`;
}
export function profileTop(s){
 const tabs=[['map','Weave Map'],['cards','Scorecards']].map(([id,t])=>`<button class="${S.profView===id?'on':''}" onclick="S.profView='${id}';rerender()" aria-pressed="${S.profView===id}">${t}</button>`).join('');
 return `<div class="pad"><div class="card" style="border-radius:20px;padding:20px 22px;background:linear-gradient(160deg,#F6F6F6,#EEEEEE)"><div class="between"><span class="wide" style="font-size:14px;letter-spacing:.14em;white-space:nowrap">PLAIT score</span><div class="row" style="gap:6px;align-items:baseline;white-space:nowrap"><span style="font:900 64px/1 var(--display)">${s.overall}</span><span style="font:700 17px var(--display);color:var(--tx2)">/&nbsp;100</span></div></div></div>
 <div class="seg" role="group" aria-label="Choose your profile view" style="margin:14px 0 6px">${tabs}</div>
 ${S.profView==='cards'?scoreCards(s):radar(s)}</div>`}
export function radar(s){const W=336,H=286,cx=W/2,cy=H/2,R=76;const pt=(k,f)=>{const v=R*f;return k==='move'?[cx,cy-v]:k==='mend'?[cx+v,cy]:k==='mind'?[cx,cy+v]:[cx-v,cy]};
 const grid=[1/3,2/3,1].map(f=>`<polygon points="${PK.map(k=>pt(k,f).join(',')).join(' ')}" fill="none" stroke="#17171724"/>`).join('')+PK.map(k=>`<line x1="${cx}" y1="${cy}" x2="${pt(k,1)[0]}" y2="${pt(k,1)[1]}" stroke="#17171716"/>`).join('');
 const P=PK.map(k=>pt(k,s[k]/100));const poly=`<polygon points="${P.map(p=>p.join(',')).join(' ')}" fill="#777777" fill-opacity=".16"/>`;
 const edges=PK.map((k,i)=>{const a=P[i],b=P[(i+1)%4];return `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${PIL[k].c}" stroke-width="2.5" stroke-linecap="round"/>`}).join('');
 const dots=PK.map((k,i)=>`<circle cx="${P[i][0]}" cy="${P[i][1]}" r="6" fill="${PIL[k].c}" stroke="#FFFFFF" stroke-width="2"><title>${PIL[k].name}: ${s[k]}</title></circle>`).join('');
 const L={move:[cx,cy-R-34],mend:[cx+R+50,cy],mind:[cx,cy+R+34],maint:[cx-R-50,cy]};
 const lab=PK.map(k=>`<div style="position:absolute;left:${L[k][0]}px;top:${L[k][1]}px;transform:translate(-50%,-50%);text-align:center;line-height:1.1"><div style="font:700 19px var(--display)">${s[k]}</div><div style="font:700 17px var(--display);color:var(--tx)">${PIL[k].name}</div></div>`).join('');
 return `<div style="position:relative;width:${W}px;height:${H}px;margin:0 auto" role="img" aria-label="Weave map: Move ${s.move}, Mend ${s.mend}, Mind ${s.mind}, Maintain ${s.maint}"><svg width="${W}" height="${H}" aria-hidden="true">${grid}${poly}${edges}${dots}</svg>${lab}</div>`}
export function scoreCards(s){return `<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:8px 0 6px">${PK.map(k=>`<div class="card strand-surface" style="--accent:${PIL[k].c};padding:16px;border-radius:18px"><div class="between" style="align-items:flex-start"><span class="row" style="gap:8px"><span class="dot" style="background:${PIL[k].c};width:10px;height:10px"></span><b style="font:700 17px var(--display)">${PIL[k].name}</b></span><span style="font:700 30px/1 var(--display);margin-top:8px">${s[k]}</span></div><div class="bar" style="height:7px;margin-top:14px"><i style="width:${s[k]}%;background:${PIL[k].c}"></i></div></div>`).join('')}</div>`}
export function braidLegend(){return `<div style="position:relative;height:84px;margin:-4px 0 14px;display:grid;place-items:center"><div class="braid" style="--bh:84px;position:absolute;left:0;right:0;top:0;opacity:.55"></div><div class="legend" style="position:relative;justify-content:center;background:rgba(255,255,255,.96);padding:8px 14px;border-radius:999px;border:1px solid var(--line);backdrop-filter:blur(4px)">${PK.map(k=>`<span><span class="dot" style="background:${PIL[k].c}"></span>${PIL[k].name}</span>`).join('')}</div></div>`}
export function strandMeter(key,value,{label=`${value}%`,target}={}){
  const strand=PIL[key];
  const percent=Math.min(100,Math.max(0,value));
  return `<span class="strand-meter" style="--meter-fill:${strand.c};--meter-value:${percent}%">
    <span class="strand-meter-fill" aria-hidden="true"></span>
    ${target==null?'':`<span class="strand-meter-target" style="--meter-target:${target}%" aria-hidden="true"></span>`}
    <span class="strand-meter-label">${I(key)}<span>${strand.name}</span></span>
    <span class="strand-meter-value">${label}</span>
  </span>`;
}
/** Strand bars; pass targets ({move, mend, …}) to draw a target marker on each. */
export function strandBars(sc,targets=null){
  let showTarget=!!targets;
  return PK.map(k=>{
    const goal=targets?.[k], gap=goal-sc[k];
    if(goal==null)showTarget=false;
    return `<div class="strand-score">
      ${strandMeter(k,sc[k],{label:`${sc[k]} / 100`,target:showTarget?goal:undefined})}
      <div class="strand-score-details xs muted"><span>${PIL[k].sub}</span>
      ${showTarget?`<span>Target ${goal} · ${gap>0?gap+' pts to go':'On target'}</span>`:''}</div>
    </div>`;
  }).join('');
}

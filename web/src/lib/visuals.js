import { PMARK, I, PIL, PK } from './icons.js';
import { S, target } from './state.js';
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
export function strandBars(sc,showTarget=true){
  return PK.map(k=>{
    const goal=target(k), gap=goal-sc[k];
    return `<div class="strand-score">
      ${strandMeter(k,sc[k],{label:`${sc[k]} / 100`,target:showTarget?goal:undefined})}
      <div class="strand-score-details xs muted"><span>${PIL[k].sub}</span>
      ${showTarget?`<span>Target ${goal} · ${gap>0?gap+' pts to go':'On target'}</span>`:''}</div>
    </div>`;
  }).join('');
}

/* ---------- Plait buddy: a soft avatar holding an orb that blends the four strand colors ---------- */
let buddyCount=0;
export function buddyLevel(s){const v=PK.map(k=>Number(s?.[k])||0);return Math.max(1,Math.round(v.reduce((a,b)=>a+b,0)/v.length/10))}
export function buddy(s,size=150){
 const id='bd'+(++buddyCount),W=200,H=240,ox=100,oy=152,R=29;
 const raw=PK.map(k=>Math.max(8,Number(s?.[k])||50)),tot=raw.reduce((a,b)=>a+b,0);
 const ORB={move:'#B07CF5',mend:'#38D6C3',mind:'#FF7FB2',maint:'#FFC83D'};
 const lead=ORB[PK[raw.indexOf(Math.max(...raw))]];
 // Each strand is a blurred light blob inside the glass; a higher score means a bigger share.
 const spots=[[-.45,-.35],[.45,-.3],[.35,.45],[-.42,.4]];
 const blobs=PK.map((k,i)=>{const r=R*(.45+raw[i]/tot*2.1);return `<circle cx="${ox+spots[i][0]*R}" cy="${oy+spots[i][1]*R}" r="${r.toFixed(1)}" fill="${ORB[k]}"/>`}).join('');
 // Lightning veins, one per strand, jagged from the core outward.
 let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const crackle=()=>{const a0=rnd()*6.283,r0=R*(.15+rnd()*.55);let x=ox+Math.cos(a0)*r0,y=oy+Math.sin(a0)*r0,dir=a0+1.57*(rnd()<.5?1:-1),d=`M${x.toFixed(1)} ${y.toFixed(1)}`;
  for(let j=0;j<5;j++){dir+=(rnd()-.5)*1.4;const step=R*(.1+rnd()*.12);x+=Math.cos(dir)*step;y+=Math.sin(dir)*step;
   const dx=x-ox,dy=y-oy,dist=Math.hypot(dx,dy);if(dist>R*.86){x=ox+dx/dist*R*.86;y=oy+dy/dist*R*.86}
   d+=` L${x.toFixed(1)} ${y.toFixed(1)}`}return d};
 const bolts=[0,1,2,3,0,1,2,3].map((k,i)=>{const d=crackle(),c=ORB[PK[k]];return `<g class="b${i%4}"><path d="${d}" stroke="${c}" stroke-width="2.4" opacity=".85"/><path d="${d}" stroke="#fff" stroke-width=".8"/></g>`}).join('');
 const label=`Plait buddy, level ${buddyLevel(s)}. Its orb blends ${PK.map((k,i)=>`${PIL[k].name} ${Math.round(raw[i]/tot*100)}%`).join(', ')}.`;
 const plush=`filter="url(#${id}puff)"`;
 return `<svg class="buddy" onclick="buddyCheer(this)" width="${size}" height="${size*H/W}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">
 <defs>
  <filter id="${id}puff" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">
   <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="4" result="noise"/>
   <feDisplacementMap in="SourceGraphic" in2="noise" scale="4" xChannelSelector="R" yChannelSelector="G" result="fur"/>
   <feGaussianBlur in="fur" stdDeviation="9" result="soft"/>
   <feDiffuseLighting in="soft" surfaceScale="7" diffuseConstant="1.02" lighting-color="#fff" result="shade"><feDistantLight azimuth="235" elevation="58"/></feDiffuseLighting>
   <feSpecularLighting in="soft" surfaceScale="7" specularConstant=".3" specularExponent="26" lighting-color="#fff" result="gloss"><feDistantLight azimuth="235" elevation="48"/></feSpecularLighting>
   <feComposite in="fur" in2="shade" operator="arithmetic" k1="1" result="lit"/>
   <feComposite in="gloss" in2="fur" operator="in" result="glossIn"/>
   <feComposite in="lit" in2="glossIn" operator="arithmetic" k2="1" k3=".45" result="mix"/>
   <feTurbulence type="fractalNoise" baseFrequency="2.6" numOctaves="1" seed="11" result="grain"/>
   <feColorMatrix in="grain" type="matrix" values="0 0 0 0 1  0 0 0 0 .97  0 0 0 0 .92  0 0 0 .3 -.12" result="flecks"/>
   <feComposite in="flecks" in2="fur" operator="in" result="fleckIn"/>
   <feMerge><feMergeNode in="mix"/><feMergeNode in="fleckIn"/></feMerge>
  </filter>
  <filter id="${id}blur6" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="6"/></filter>
  <filter id="${id}glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="10"/></filter>
  <filter id="${id}bolt" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.2" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <radialGradient id="${id}face" cx="50%" cy="38%" r="70%"><stop offset="0" stop-color="#FCF3E9"/><stop offset=".75" stop-color="#F2E1CF"/><stop offset="1" stop-color="#E4CDB6"/></radialGradient>
  <radialGradient id="${id}eye" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#4a4a4a"/><stop offset=".5" stop-color="#151515"/><stop offset="1" stop-color="#000"/></radialGradient>
  <radialGradient id="${id}core" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".35" stop-color="#E9E3FF" stop-opacity=".55"/><stop offset="1" stop-color="#2B1F6E" stop-opacity="0"/></radialGradient>
  <radialGradient id="${id}glass" cx="50%" cy="50%" r="50%"><stop offset=".7" stop-color="#1B1240" stop-opacity="0"/><stop offset="1" stop-color="#1B1240" stop-opacity=".45"/></radialGradient>
  <radialGradient id="${id}spill" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${lead}" stop-opacity=".55"/><stop offset="1" stop-color="${lead}" stop-opacity="0"/></radialGradient>
  <linearGradient id="${id}spec" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <clipPath id="${id}orb"><circle cx="${ox}" cy="${oy}" r="${R}"/></clipPath>
  <clipPath id="${id}bodyclip"><rect x="30" y="20" width="140" height="206" rx="70"/></clipPath>
 </defs>
 <ellipse cx="100" cy="232" rx="58" ry="7" fill="#171717" opacity=".12" filter="url(#${id}blur6)"/>
 <g class="buddy-body">
  <g ${plush}>
   <ellipse cx="94" cy="20" rx="9" ry="8" fill="#DCC7AD"/><ellipse cx="104" cy="13" rx="8" ry="7" fill="#D6C0A4"/><ellipse cx="97" cy="7" rx="6" ry="5.5" fill="#DCC7AD"/>
   <rect x="30" y="20" width="140" height="206" rx="70" fill="#DFCBB2"/>
   <rect x="54" y="204" width="34" height="30" rx="15" fill="#D6C1A7"/><rect x="112" y="204" width="34" height="30" rx="15" fill="#D6C1A7"/>
  </g>
  <ellipse cx="100" cy="84" rx="50" ry="44" fill="#BFA68B" opacity=".55" filter="url(#${id}blur6)"/>
  <ellipse cx="100" cy="84" rx="46" ry="40" fill="url(#${id}face)"/>
  <ellipse cx="88" cy="64" rx="18" ry="9" fill="#fff" opacity=".35" filter="url(#${id}blur6)"/>
  <ellipse cx="71" cy="97" rx="10" ry="6" fill="#F59CA6" opacity=".45" filter="url(#${id}blur6)"/><ellipse cx="129" cy="97" rx="10" ry="6" fill="#F59CA6" opacity=".45" filter="url(#${id}blur6)"/>
  <g class="buddy-eyes"><circle cx="82" cy="82" r="5.6" fill="url(#${id}eye)"/><circle cx="118" cy="82" r="5.6" fill="url(#${id}eye)"/><circle cx="83.8" cy="80" r="1.8" fill="#fff"/><circle cx="119.8" cy="80" r="1.8" fill="#fff"/></g>
  <g class="buddy-calm" fill="none" stroke="#1B1B1B" stroke-width="1.9" stroke-linecap="round"><path d="M75 83 q7 5 14 0"/><path d="M111 83 q7 5 14 0"/></g>
  <circle cx="100" cy="92" r="1.2" fill="#1B1B1B"/>
  <path class="buddy-mouth" d="M97 97 q3 2.4 6 0" fill="none" stroke="#1B1B1B" stroke-width="1.6" stroke-linecap="round"/>
  <path class="buddy-smile" d="M93 96 q7 6 14 0" fill="none" stroke="#1B1B1B" stroke-width="1.8" stroke-linecap="round"/>
  <g clip-path="url(#${id}bodyclip)"><circle class="buddy-spill" cx="${ox}" cy="${oy}" r="62" fill="url(#${id}spill)"/></g>
  <circle class="buddy-glow" cx="${ox}" cy="${oy}" r="${R+10}" fill="${lead}" filter="url(#${id}glow)" opacity=".6"/>
  <g clip-path="url(#${id}orb)">
   <circle cx="${ox}" cy="${oy}" r="${R}" fill="#3A2A8C"/>
   <g class="buddy-swirl" style="transform-origin:${ox}px ${oy}px"><g filter="url(#${id}blur6)" opacity=".95">${blobs}</g></g>
   <circle cx="${ox}" cy="${oy}" r="${R}" fill="url(#${id}core)"/>
   <g class="buddy-arcs" fill="none" stroke-linecap="round" stroke-linejoin="round" filter="url(#${id}bolt)">${bolts}</g>
   <circle cx="${ox}" cy="${oy}" r="${R}" fill="url(#${id}glass)"/>
   <ellipse cx="${ox-9}" cy="${oy-15}" rx="13" ry="7" fill="url(#${id}spec)" transform="rotate(-25 ${ox-9} ${oy-15})"/>
   <circle cx="${ox+13}" cy="${oy+14}" r="2.2" fill="#fff" opacity=".7"/>
  </g>
  <circle cx="${ox}" cy="${oy}" r="${R-.5}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.2"/>
  <g class="buddy-motes" fill="#fff">${[[-42,-12,1.5,0],[40,-24,1.2,1],[-32,28,1.1,2],[44,16,1.4,3],[6,-44,1.1,4]].map(([dx,dy,r,i])=>`<circle cx="${ox+dx}" cy="${oy+dy}" r="${r}" style="animation-delay:${i*.6}s"/>`).join('')}</g>
  <g ${plush}>
   <path d="M40 104 Q50 124 84 127" fill="none" stroke="#DCC7AD" stroke-width="24" stroke-linecap="round"/>
   <path d="M162 140 Q166 172 124 179" fill="none" stroke="#DCC7AD" stroke-width="24" stroke-linecap="round"/>
  </g>
  <ellipse cx="82" cy="134" rx="13" ry="5" fill="${lead}" opacity=".4" filter="url(#${id}blur6)"/>
  <ellipse cx="128" cy="170" rx="12" ry="5" fill="${lead}" opacity=".35" filter="url(#${id}blur6)"/>
 </g>
</svg>`}
// Tap: eyes close into a content smile and the orb flares for a moment.
export function buddyCheer(svg){
 svg.classList.remove('cheer');void svg.getBoundingClientRect();svg.classList.add('cheer');
 clearTimeout(svg._cheer);svg._cheer=setTimeout(()=>svg.classList.remove('cheer'),1800);
}
// Tilt the buddy toward the pointer so it reads as a 3D object.
export function buddyTilt(e,stage){
 const svg=stage.querySelector('svg');if(!svg)return;
 if(!e||matchMedia('(prefers-reduced-motion: reduce)').matches){svg.style.transform='';return}
 const r=stage.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
 svg.style.transform=`rotateY(${(x*16).toFixed(1)}deg) rotateX(${(-y*12).toFixed(1)}deg)`;
}
export function buddyCard(s){
 const lv=buddyLevel(s);
 return `<div class="buddy-card"><div class="buddy-stage" onpointermove="buddyTilt(event,this)" onpointerleave="buddyTilt(null,this)">${buddy(s,160)}</div><div class="buddy-meta"><span class="pill buddy-lv">Level ${lv}</span><p class="xs muted" style="margin:6px 0 0">Your orb blends Move, Mend, Mind and Maintain. Each color grows with its score.</p></div></div>`}

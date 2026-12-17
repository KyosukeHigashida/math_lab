import {instrument,handle,clamp,ease} from './media/instrument.js';
import {models,particles,density,volumeRatio,MAX_RADIUS} from './model.js';

const initial=()=>({model:'sphere',radius:1.06});
const samples={3:particles(3),4:particles(4)};
const ratioAt=new Map();
function ratioOf(model,r){
  const key=model+':'+r;
  if(ratioAt.size>120)ratioAt.clear();
  if(!ratioAt.has(key))ratioAt.set(key,volumeRatio(model,r));
  return ratioAt.get(key);
}
const edit=(s,id,p)=>id==='model'?{...s,model:p.value}:{...s,radius:clamp(
  p.key?s.radius+(['ArrowLeft','ArrowDown'].includes(p.key)?-.06:.06):s.radius+(p.x-p.start.x)/96,.08,MAX_RADIUS)};
function show(base,t,reduced) {
  const travel=reduced?440:1700, weight=reduced?380:1200, integrate=reduced?450:1200;
  return {state:{...base,radius:.08+(1.32-.08)*(reduced?1:ease(t/travel))},
    name:t<travel?'radial':t<travel+weight?'density':'integral',
    measure:ease((t-travel)/weight), scoop:ease((t-travel-weight)/integrate),
    moving:t<travel+weight,done:t>=travel+weight+integrate+1050};
}
function pose(s,phase) {
  const r=s.radius, R=r*93, {dimension:n,scalar,name}=models[s.model], pts=samples[n];
  const densityOn=phase?phase.measure:1, integration=phase?phase.scoop:1;
  const left=[168,199],right=[471,199];
  const tint=scalar>0?'#a16c29':scalar<0?'#316f9a':'#405e64';
  const colorWeight=(d,delta)=>{
    const base=.53+.15*d, q=Math.sqrt(Math.max(.05,delta));
    return Math.min(.94,base*q*.94);
  };
  const project=({u,r})=>{
    const [a,b,c,w=0]=u;
    return [R*r*(.89*a+.28*w),-R*r*(.93*b-.32*c),.76*c+.39*w];
  };
  const pair=pts.map(p=>({p,v:project(p)})).sort((a,b)=>a.v[2]-b.v[2]);
  const cloud=(center,active)=>pair.map(({p,v:[x,y,d]},i)=>{
    const w=active?density(s.model,p.r*r,p.fraction):1;
    const alpha=colorWeight(d,1+(w-1)*densityOn);
    const pigment=active&&Math.abs(w-1)>.015?(w<1?'#7f541e':'#246a88'):'#38575a';
    return `<circle cx="${(center[0]+x).toFixed(2)}" cy="${(center[1]+y).toFixed(2)}" r="${i%13===0?2.2:1.6}" fill="${pigment}" opacity="${alpha.toFixed(3)}"/>`;
  }).join('');
  const rays=center=>Array.from({length:23},(_,i)=>{
    const {v:[x,y]}=pair[Math.floor(i*(pair.length-1)/22)];
    return `<line x1="${center[0]}" y1="${center[1]}" x2="${center[0]+x}" y2="${center[1]+y}" stroke="#78928b" opacity="${.38*(1-densityOn)}"/>`;
  }).join('');
  const sphere=(c,index)=>`<circle cx="${c[0]}" cy="${c[1]}" r="${R}" fill="url(#vc-${scalar===0?0:index})" stroke="${index&&scalar!==0?tint:'#688582'}" stroke-width="1.7"/>
    <ellipse cx="${c[0]}" cy="${c[1]}" rx="${R}" ry="${R*.38}" fill="none" stroke="#91a5a0" stroke-width="1" stroke-dasharray="3 5"/>
    ${rays(c)}${cloud(c,index)}<circle cx="${c[0]}" cy="${c[1]}" r="3" fill="#385e5d"/>`;
  const ratio=ratioOf(s.model,r);
  const format=x=>x.toFixed(5);
  const bar=ratio;
  const shown=integration===1;
  const svg=`<defs>
    <radialGradient id="vc-0" cx="36%" cy="30%" r="79%"><stop stop-color="#f6f6e9"/><stop offset=".73" stop-color="#e0eae1"/><stop offset="1" stop-color="#98b1ab"/></radialGradient>
    <radialGradient id="vc-1" cx="36%" cy="30%" r="79%"><stop stop-color="#fff4d8"/><stop offset=".73" stop-color="#e6e7cf"/><stop offset="1" stop-color="${tint}" stop-opacity=".72"/></radialGradient></defs>
    <text x="168" y="39" text-anchor="middle">同じ次元の平坦球</text>
    <text x="471" y="39" text-anchor="middle">${name}</text>
    <g pointer-events="none">${sphere(left,0)}${sphere(right,1)}</g>
    ${handle('radius',right[0]+R,right[1],'球の縁で測地半径を変える','diamond')}
    <text x="320" y="351" text-anchor="middle" class="small">粒の体積は金茶色で小さく、青色で大きくなります</text>
    <rect x="93" y="373" width="448" height="14" fill="#d4ddd6"/>
    <rect x="93" y="373" width="${280*bar*integration}" height="14" fill="${tint}" opacity=".8"/>
    <line x1="373" x2="373" y1="365" y2="394" stroke="#324f51" stroke-width="1.5"/>
    <text x="373" y="418" text-anchor="middle" class="small">平坦 1</text>
    <text x="93" y="418" class="ca-mono">体積比 ${shown?format(ratio):'—'}</text>
    <text x="541" y="418" text-anchor="end" class="small">${n} 次元</text>`;
  return {svg,reading:`半径 ${r.toFixed(2)}　比 ${format(ratio)}`,data:{radius:r,ratio,scalar,dimension:n,model:s.model}};
}
export async function mount(root) {
  return instrument(root,{initial,title:'同じ測地半径の粒子球',legend:'右の球の体積を、左の球の体積で割った値を比べます。',
    choices:[{key:'model',label:'空間',values:Object.fromEntries(Object.entries(models).map(([id,m])=>[id,m.name]))}],
    drawing:pose,edit,audition:show});
}

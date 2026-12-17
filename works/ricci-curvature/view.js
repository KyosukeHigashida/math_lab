import {instrument,handle,clamp,ease,signed} from './media/instrument.js';
import {beam,models} from './model.js';

const initial=()=>({model:'product',theta:.22,time:1.36});
const {sin,cos,PI}=Math;
const beamScale=196, maxTime=1.55;
const points=(n,fn)=>Array.from({length:n},(_,i)=>fn(i/Math.max(1,n-1),i));
const path=(vertices,attrs)=>`<path d="M${vertices.map(a=>a.map(x=>x.toFixed(2)).join(' ')).join(' L')}" ${attrs}/>`;
const sign=k=>k>.0005?'#a56826':k<-.0005?'#316f9a':'#47796c';
function edit(s,id,p) {
  if(id==='model') return {...s,model:p.value,theta:p.value==='balanced'?PI/4:s.theta};
  const step=p.key==='ArrowLeft'||p.key==='ArrowDown'?-1:1;
  if(id==='entrance')return {...s,theta:clamp(p.key?s.theta+step*.095:Math.atan2(220-p.y,p.x-77),0,PI/2)};
  return {...s,time:clamp(p.key?s.time+step*.08:(p.x-94)/beamScale,.08,maxTime)};
}
function show(base,t,reduce) {
  const pre=reduce?330:1050, open=reduce?480:1950, measure=reduce?400:850;
  const theta=base.model==='balanced'?PI/4:0;
  if(t<pre)return {state:{...base,theta:base.theta+(theta-base.theta)*(reduce?1:ease(t/pre)),time:0},
    name:'direction',moving:true};
  if(t<pre+open)return {state:{...base,theta,time:1.5*(reduce?1:ease((t-pre)/open))},name:'fiber',moving:!reduce};
  const done=t>=pre+open+measure+1800;
  return {state:{...base,theta,time:1.5},name:t<pre+open+measure?'axes':'measure',done};
}

function drawing(s,phase) {
  const {lambdas,scales,ratio,ricci}=beam(s.model,s.theta,s.time);
  const is4=lambdas.length===3, t=s.time;
  const endpoint=(r,a,b,c=0)=>{
    const [i,j,k]=beam(s.model,s.theta,r).scales;
    return [94+beamScale*r+(j*b*.32+(k??0)*c*.20)*38,219+(-i*a+.36*j*b+.40*(k??0)*c)*48];
  };
  const palette=['#9e661f','#47796c','#316f9a'];
  const theta=points(48,u=>u*2*PI);
  const fiberProfiles=Array.from({length:is4?45:37},(_,i)=>{
    const spin=i*2.39996323, h=is4?1-2*i/44:0, r=is4?Math.sqrt(1-h*h):.38+.62*(i%3)/2;
    return [cos(spin)*r,sin(spin)*r,h];
  });
  const fibers=fiberProfiles.map(([a,b,c],i)=>path(points(25,u=>endpoint(t*u,a,b,c)),
    `fill="none" stroke="${palette[i%3]}" stroke-width="${i%7===0?2:1.15}" stroke-opacity="${i%7===0?.82:.64}"`)).join('');
  const guide=(r,stroke)=>path(theta.map(u=>endpoint(r,cos(u),sin(u))),`fill="none" stroke="${stroke}" stroke-width="1.5"`);
  const crossCenter=[515,209];
  function crossPath(i,j,attributes) {
    return path(theta.map(u=>[crossCenter[0]+cos(u)*i,crossCenter[1]+sin(u)*j]),attributes);
  }
  const len=t>0?47:0;
  const dimensions=scales.map(a=>t>0?a/t*len:0);
  const outline=crossPath(dimensions[0],dimensions[1],`fill="url(#rc-glass)" stroke="#233e45" stroke-width="2.5"`);
  const dashed=crossPath(len,len,'fill="none" stroke="#456c74" stroke-width="1.8" stroke-dasharray="5 6"');
  const axes=`<line x1="${515-dimensions[0]}" x2="${515+dimensions[0]}" y1="209" y2="209" stroke="${sign(lambdas[0])}" stroke-width="2.6"/>
    <line x1="515" x2="515" y1="${209-dimensions[1]}" y2="${209+dimensions[1]}" stroke="${sign(lambdas[1])}" stroke-width="2.3"/>`+
    (is4?`<line x1="${515-dimensions[2]*.7}" x2="${515+dimensions[2]*.7}" y1="${209+dimensions[2]*.43}" y2="${209-dimensions[2]*.43}" stroke="${sign(lambdas[2])}" stroke-width="2.4" stroke-dasharray="3 3"/>`:'');
  const rx=77+47*cos(s.theta),ry=220-47*sin(s.theta);
  const measure=!phase||phase.name==='measure';
  const svg=`<defs>
    <linearGradient id="rc-glass" x2="1" y2="1"><stop stop-color="#dbebdc"/><stop offset=".52" stop-color="#e9dfbd"/><stop offset="1" stop-color="#8baabb"/></linearGradient>
    <radialGradient id="rc-aperture"><stop stop-color="#fff8db"/><stop offset=".86" stop-color="#c2d0c6"/><stop offset="1" stop-color="#647c7d"/></radialGradient>
    </defs>
    <text x="47" y="53">入口</text><text x="473" y="53">横断面</text>
    <text x="47" y="80" class="small">${models[s.model].name} · ${s.model==='flat'?'長さの単位 1':'曲率半径 1'}</text>
    <text x="515" y="80" text-anchor="middle" class="small">破線は平坦な場合</text>
    <ellipse cx="77" cy="220" rx="36" ry="69" fill="url(#rc-aperture)" stroke="#526b70" stroke-width="2"/>
    <ellipse cx="77" cy="220" rx="28" ry="56" fill="none" stroke="#f4f3d6" stroke-width="2"/>
    <line x1="77" x2="499" y1="219" y2="219" stroke="#829493" stroke-dasharray="4 6"/>
    ${fibers}${[.33,.67,1].map(f=>guide(f*t,f===1?'#2f4b53':'#8b9d94')).join('')}
    <line x1="77" x2="${rx}" y1="220" y2="${ry}" stroke="#2c4b50" stroke-width="3"/>
    ${handle('entrance',rx,ry,'入口で進行方向を回す','diamond')}
    <line x1="94" x2="${94+beamScale*maxTime}" y1="355" y2="355" stroke="#a6b4b2"/>
    ${handle('distance',94+beamScale*t,355,'横断面の測地距離')}
    ${outline}${dashed}${phase?.name==='fiber'?'':axes}
    <text x="515" y="306" text-anchor="middle" class="small">${is4?'点線は第3軸の投影':'二つの伸縮方向'}</text>
    <text x="47" y="395" class="small">距離　${measure?t.toFixed(2):'—'}　　リッチ曲率　${measure?signed(ricci):'—'}</text>
    <text x="473" y="395" class="ca-mono">${measure?ratio.toFixed(4):'—'}</text>
    <text x="473" y="419" class="small">平坦との${is4?'体積':'面積'}比</text>`;
  return {svg,reading:`リッチ曲率 ${signed(ricci)}`,data:{ricci,ratio,time:t,theta:s.theta,model:s.model,axes:scales.join(',')}};
}
export async function mount(root) {
  return instrument(root,{initial,title:'光の繊維と横断面',legend:'下の丸い印で、入口から切り口までの距離を変えます。',
    choices:[{key:'model',label:'空間',values:Object.fromEntries(Object.entries(models).map(([k,m])=>[k,m.name]))}],drawing,edit,audition:show});
}

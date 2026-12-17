import {instrument,handle,clamp,ease,signed} from './media/instrument.js';
import {models,frame,sectional,jacobi,distance,basePoint} from './model.js';

const initial=()=>({model:'product',tilt:.43,azimuth:-.66,heading:.37,base:0,time:1.22,camera:0});
const color={pos:'#a76522',neg:'#316f9a',zero:'#49766a'};
const OPEN=.12;
const points=(fn,n=48)=>Array.from({length:n+1},(_,i)=>fn(i/n));
const pair=p=>p.map(x=>x.toFixed(2)).join(' ');
const path=(sample,attributes)=>`<path d="M${sample.map(pair).join(' L')}" ${attributes}/>`;
function edit(s,id,p) {
  if(id==='model') return {...s,model:p.value};
  const h=p.key==='ArrowLeft'?-1:p.key==='ArrowRight'?1:0, v=p.key==='ArrowUp'?1:p.key==='ArrowDown'?-1:0;
  if(id==='edge')return {...s,tilt:clamp(s.tilt+(p.key?(v||h)*.10:(p.start.y-p.y)/105),0,Math.PI/2),
    azimuth:s.azimuth+(p.key?h*.12:(p.x-p.start.x)/170)};
  if(id==='heading')return {...s,heading:s.heading+(p.key?(h||v)*.13:(p.x-p.start.x+p.start.y-p.y)/138)};
  if(id==='base')return {...s,base:clamp(s.base+(p.key?(h||v)*.12:(p.x-p.start.x)/110),-1,1)};
  if(id==='camera')return {...s,camera:s.camera+(p.key?(h||v)*.14:(p.x-p.start.x)/130)};
  return {...s,time:clamp(p.key?s.time+(h||v)*.10:(p.x-334)/246*1.5,.12,1.5)};
}
function show(base,t,reduced) {
  const a=reduced?0:1250,b=a+570,c=b+(reduced?0:1650),d=c+1200;
  if(t< b)return {state:{...base,tilt:Math.PI/2*(1-ease(t/Math.max(1,a))),time:0},
    name:t<a?'rotate':'rest',moving:t<a};
  return {state:{...base,tilt:0,time:1.5*ease((t-b)/Math.max(1,c-b))},name:t<c?'extend':'compare',moving:t<c,done:t>=d};
}
function drawing(s,phase) {
  const {a,b,v,w}=frame(s.azimuth,s.tilt,s.heading);
  const k=sectional(s.model,v,w);
  const pigment=k>.0001?color.pos:k<-.0001?color.neg:color.zero;
  const symbol=k>.0001?'+':k<-.0001?'−':'0';
  const center=[165+s.base*16,196];
  const c=Math.cos(s.camera),h=Math.sin(s.camera);
  const project=([x,y,z])=>{
    const X=c*x-h*y,Y=h*x+c*y;
    return [center[0]+(X+.52*Y)*99,center[1]+(.48*Y-.85*z)*99];
  };
  const v3=(a,b,u,t)=>a.map((x,i)=>x*u+b[i]*t);
  const plate=(u,v,ink,id)=>{
    const bounds=[[-1,-.82],[1,-.82],[1,.82],[-1,.82],[-1,-.82]].map(([x,y])=>project(v3(u,v,x,y)));
    const ruled=Array.from({length:7},(_,i)=>{
      const x=(i-3)/3;
      return path([project(v3(u,v,x,-.82)),project(v3(u,v,x,.82))],`fill="none" stroke="${ink}" stroke-opacity=".34"`);
    }).join('');
    return path(bounds,`fill="url(#${id})" stroke="${ink}" stroke-width="2"`)+ruled;
  };
  const edge=project(v3(a,b,.92,.82)), direction=project(v.map(x=>x*1.01));
  const t=s.time, scale=62/openingScale();
  const x=t=>334+t/1.5*246;
  const upper=(t,kind)=>202-(kind==='flat'?2*t*Math.sin(OPEN/2):kind==='exact'?distance(s.model,v,w,t,OPEN):OPEN*jacobi(s.model,v,w,t))*scale;
  const loc=(r,k)=>[x(r),upper(r,k)];
  const modelled=points(q=>loc(q*t,'exact'));
  const baseline=points(q=>loc(q*1.5,'flat'));
  const d=distance(s.model,v,w,t,OPEN), j=jacobi(s.model,v,w,t);
  const reached=t>0;
  const svg=`<defs>
    <linearGradient id="sc-ref" x2="1" y2="1"><stop stop-color="#edf6ed" stop-opacity=".84"/><stop offset="1" stop-color="#365e63" stop-opacity=".24"/></linearGradient>
    <linearGradient id="sc-cut" x2="1" y2="1"><stop stop-color="#faf7dd" stop-opacity=".90"/><stop offset="1" stop-color="${pigment}" stop-opacity=".49"/></linearGradient>
    <linearGradient id="sc-measure" x2="0" y2="1"><stop stop-color="${pigment}" stop-opacity=".42"/><stop offset="1" stop-color="${pigment}" stop-opacity=".04"/></linearGradient>
    </defs>
    <rect x="10" y="65" width="300" height="273" fill="transparent" data-handle="camera" role="button" tabindex="0" aria-label="接空間の視点を回す"/>
    <g pointer-events="none">
    ${plate([1,0,0],[0,1,0],'#557c79','sc-ref')}
    ${plate(a,b,pigment,'sc-cut')}
    ${path([center,direction],`fill="none" stroke="#203c44" stroke-width="3.5"`)}
    ${path([center,project(w.map(x=>x*.76))],`fill="none" stroke="#203c44" stroke-width="2" stroke-dasharray="3 5"`)}
    </g>
    ${handle('edge',...edge,'断面の縁を回す','diamond')}
    ${handle('heading',...direction,'平面内で進行方向を回す')}
    ${handle('base',...center,'接空間の基点を選ぶ')}
    <text x="31" y="58">接空間</text><text x="333" y="58">二人の間隔</text>
    <text x="327" y="91" class="small">${models[s.model].name} · ${s.model==='flat'?'長さの単位 1':'曲率半径 1'}</text>
    <line x1="334" x2="580" y1="202" y2="202" stroke="#718888" stroke-width="2"/>
    ${path(baseline,'fill="none" stroke="#526f73" stroke-dasharray="5 5" stroke-width="2"')}
    ${reached?path([[334,202],...modelled,[x(t),202]],`fill="url(#sc-measure)" stroke="none"`):''}
    ${path(modelled,`fill="none" stroke="${pigment}" stroke-width="4"`)}
    ${reached?path(points(q=>loc(q*t,'jacobi')),`fill="none" stroke="#203c44" stroke-dasharray="1 5" stroke-width="1.5"`):''}
    <line x1="${x(t)}" x2="${x(t)}" y1="${Math.min(upper(t,'exact'),upper(t,'flat'))}" y2="237" stroke="#405f63" stroke-width="1.5"/>
    ${reached?`<circle cx="${x(t)}" cy="${upper(t,'flat')}" r="6.5" fill="none" stroke="#466569" stroke-width="2.2"/>
    <circle cx="${x(t)}" cy="${upper(t,'exact')}" r="5" fill="${pigment}" stroke="#fff9e9" stroke-width="1.4"/>`:''}
    ${handle('distance',x(t),237,'測地距離を選ぶ','diamond')}
    <text x="334" y="274" class="small">破線は平坦、点線は近似</text>
    <line x1="32" x2="587" y1="343" y2="343" stroke="#b1bdb1"/>
    <text x="32" y="380">断面の符号　${symbol}</text>
    <text x="32" y="407" class="small">基点の測地座標 ${signed(s.base)}</text><text x="336" y="380" class="ca-mono">断面曲率 ${phase?.moving?'—':signed(k)}</text>
    <text x="336" y="407" class="small">距離の差 ${phase?.moving?'—':signed(d-2*t*Math.sin(OPEN/2))}</text>`;
  return {svg,reading:`測地距離 ${t.toFixed(2)}`,data:{curvature:k,length:j,exact:d,distance:t,tilt:s.tilt,view:s.camera,base:basePoint(s.model,s.base).join(',')}};
}
function openingScale(){return .13*1.5;}
export async function mount(root) {
  return instrument(root,{initial,title:'回せる断面と測地線の距離',legend:'白抜きの丸は平らな空間での間隔、色の付いた点はここでの間隔です。',
    choices:[{key:'model',label:'空間',values:Object.fromEntries(Object.entries(models).map(([id,m])=>[id,m.name]))}],drawing,edit,audition:show});
}

import {instrument,handle,clamp,ease,signed} from './media/instrument.js';
import {add,scale,minus,unit,dot,cross,norm,rotate,edgePoint,lift,disk,diskVector,coordinate,drawableVector,
  travel,angle,signedArea,course,triangleProblem} from './model.js';

const ink='#25353b', pale='#d4e3dd', jade='#176851', amber='#ad6e25', blue='#3c769a';
const center=[228,218], radius=175;
const flat=[[-.53,-.50],[.64,-.30],[-.11,.68]];
const starts={
  sphere:[[1,0,0],[0,1,0],[0,0,1]],
  plane:flat,
  hyper:flat.map(lift)
};
const initial=()=>({mode:'sphere',vertices:starts.sphere,time:0,heading:.17,reverse:false,yaw:0,pitch:0,saved:{},problem:''});
const coord=([x,y])=>`${x.toFixed(2)} ${y.toFixed(2)}`;
const line=(a,b,stroke,width=2,extra='')=>`<path d="M${coord(a)} L${coord(b)}" fill="none" stroke="${stroke}" stroke-width="${width}" ${extra}/>`;
const path=(points,attrs)=>`<path d="M${points.map(coord).join(' L')}" ${attrs}/>`;
function optics(s) {
  const normal=rotate(rotate(unit([1.1,1,1.18]),[0,0,1],s.yaw),[1,0,0],s.pitch);
  const east=cross([0,0,1],normal);
  const x=norm(east)>1e-9?unit(east):[1,0,0];
  const y=cross(normal,x);
  const frame=p=>[dot(p,x),dot(p,y)];
  const screen=p=>{const a=s.mode==='sphere'?frame(p):coordinate(s.mode,p);return [center[0]+a[0]*radius,center[1]-a[1]*radius];};
  const inverse=(px,py)=>{
    const a=[(px-center[0])/radius,(center[1]-py)/radius];
    const r=norm(a);
    if(s.mode==='plane') return a.map(value=>clamp(value,-.90,.90));
    const clamped=scale(a,Math.min(1,(s.mode==='hyper'?.89:.997)/Math.max(1e-12,r)));
    if(s.mode==='hyper') return lift(clamped);
    return add(add(scale(x,clamped[0]),scale(y,clamped[1])),scale(normal,Math.sqrt(1-dot(clamped,clamped))));
  };
  const tangent=(p,v)=>{
    const d=drawableVector(s.mode,p,v);
    const q=s.mode==='sphere'?frame(d):scale(d,s.mode==='hyper'?2/(1-dot(disk(p),disk(p))):1);
    return [q[0],-q[1]];
  };
  return {normal,screen,inverse,tangent};
}
const degrees=x=>Math.round(180*x/Math.PI);
const curve=(mode,a,b,limit=1)=>Array.from({length:41},(_,i)=>edgePoint(mode,a,b,course(mode,a,b),i/40*limit).p);

function stateEdit(s,id,event) {
  const {key,x,y,start}=event;
  const reset={time:0,problem:''};
  if(id==='mode') return {...s,...reset,mode:event.value,vertices:starts[event.value],heading:.17,reverse:false};
  if(id==='step'||id==='carry'&&key) return {...s,time:Math.min(3,Math.floor(s.time+1))};
  if(id==='reverse') return {...s,...reset,reverse:!s.reverse};
  if(id==='save') return {...s,saved:{...s.saved,[s.mode]:{vertices:s.vertices,heading:s.heading,reverse:s.reverse}}};
  if(id==='contract'){
    const [p,...other]=s.vertices;
    const vertices=[p,...other.map(q=>edgePoint(s.mode,p,q,course(s.mode,p,q),.70).p)];
    const problem=triangleProblem(s.mode,vertices);
    return problem?{...s,problem}:{...s,...reset,vertices};
  }
  if(id==='camera') {
    if(s.mode!=='sphere') return s;
    return {...s,yaw:s.yaw+(key?(key==='ArrowLeft'?-.13:key==='ArrowRight'?.13:0):(x-start.x)/150),
      pitch:clamp(s.pitch+(key?(key==='ArrowUp'?.10:key==='ArrowDown'?-.10:0):(y-start.y)/170),-1.1,.9)};
  }
  const projection=optics(s);
  if(id==='angle'){
    if(key) return {...s,...reset,heading:s.heading+(key==='ArrowLeft'||key==='ArrowDown'?-.12:.12)};
    const p=s.vertices[0], here=projection.screen(p);
    if(Math.hypot(x-here[0],here[1]-y)<4) return s;
    const exact=unit([x-here[0],here[1]-y]);
    let v;
    if(s.mode==='sphere') {
      const origin=projection.inverse(here[0],here[1]);
      v=minus(projection.inverse(here[0]+exact[0]*8,here[1]-exact[1]*8),origin);
      v=minus(v,scale(p,dot(v,p)));
    } else v=s.mode==='plane'?exact:diskVector(p,exact);
    return {...s,...reset,heading:angle(s.mode,p,course(s.mode,p,s.vertices[1]),v)};
  }
  if(id==='carry') {
    if(s.time>=3) return s;
    const {sequence,leg}=travel(s.mode,s.vertices,s.reverse,s.heading,s.time);
    const points=curve(s.mode,sequence[leg],sequence[leg+1]).map(projection.screen);
    const nearest=points.reduce((best,p,i)=>Math.hypot(x-p[0],y-p[1])<best.d?{i,d:Math.hypot(x-p[0],y-p[1])}:best,{i:0,d:Infinity});
    return {...s,time:leg+(nearest.i===40?1:nearest.i/40)};
  }
  const index=Number(id.slice(-1)), vertices=[...s.vertices], p=projection.screen(vertices[index]);
  const dx=key==='ArrowLeft'?-9:key==='ArrowRight'?9:0, dy=key==='ArrowDown'?9:key==='ArrowUp'?-9:0;
  if(key&&!dx&&!dy) return s;
  vertices[index]=projection.inverse(key?p[0]+dx:p[0]+x-start.x,key?p[1]+dy:p[1]+y-start.y);
  const problem=triangleProblem(s.mode,vertices);
  return problem?{...s,problem}:{...s,...reset,vertices};
}

function audition(s,t,reduced) {
  const move=reduced?0:1000, rest=reduced?430:520, beat=move+rest;
  const step=Math.min(3,Math.floor(t/beat));
  const time=step>=3?3:step+(move?ease((t-step*beat)/move):1);
  return {state:{...s,time,problem:''},moving:step<3&&t%beat<move,
    name:step<3?(t%beat<move?'transport':'corner'):t<3*beat+680?'return':'area',done:t>=3*beat+1450};
}
function gridLines(mode) {
  const sample=fn=>Array.from({length:81},(_,i)=>fn(i/80));
  if(mode==='sphere')return [
    ...Array.from({length:11},(_,j)=>sample(t=>[Math.cos(t*2*Math.PI)*Math.cos((j-5)*.24),Math.sin(t*2*Math.PI)*Math.cos((j-5)*.24),Math.sin((j-5)*.24)])),
    ...Array.from({length:10},(_,j)=>sample(t=>[Math.cos(t*2*Math.PI)*Math.cos(j*Math.PI/10),Math.cos(t*2*Math.PI)*Math.sin(j*Math.PI/10),Math.sin(t*2*Math.PI)]))
  ];
  if(mode==='hyper')return Array.from({length:12},(_,i)=>{
    const a=i*Math.PI/6;
    return curve('hyper',lift(scale([Math.cos(a),Math.sin(a)],.97)),
      lift(scale([Math.cos(a+.85),Math.sin(a+.85)],.97)));
  });
  return [-.75,-.5,-.25,0,.25,.5,.75].flatMap(u=>[[[u,-.94],[u,.94]],[[-.94,u],[.94,u]]]);
}
function arrow(from,to,color,marker,opacity=1) {
  return line(from,to,color,3.4,`marker-end="url(#${marker})" opacity="${opacity}"`);
}
function drawing(s,phase) {
  const {screen,tangent,normal}=optics(s);
  const a=travel(s.mode,s.vertices,s.reverse,s.heading,s.time);
  const finished=s.time===3;
  const result=angle(s.mode,a.start,a.initial,travel(s.mode,s.vertices,s.reverse,s.heading,3).v);
  const k={sphere:1,plane:0,hyper:-1}[s.mode];
  const surfaceColor=k>0?amber:k<0?blue:jade;
  const surface=s.mode==='plane'
    ?`<rect x="53" y="43" width="350" height="350" rx="12" fill="url(#hm-glass)" stroke="${ink}" stroke-width="2"/>`
    :`<circle cx="228" cy="218" r="175" fill="url(#hm-glass)" stroke="${ink}" stroke-width="2"/>`;
  const modelName={sphere:'単位球',plane:'ユークリッド平面',hyper:'ポアンカレ円板'}[s.mode];
  const rose=[515,200];
  const launch=screen(a.start), carry=screen(a.p);
  const tip=(p,v,f=70)=>add(screen(p),scale(tangent(p,v),f));
  const courseAngle=angle(s.mode,a.p,finished?a.initial:a.forward,a.v);
  const saved=s.saved[s.mode];
  const archive=saved?travel(s.mode,saved.vertices,saved.reverse,saved.heading,3):null;
  const archiveAngle=archive?degrees(angle(s.mode,archive.start,archive.initial,archive.v)):null;
  const polygon=s.vertices.flatMap((p,i)=>curve(s.mode,p,s.vertices[(i+1)%3]).map(screen));
  const areaVisible=finished&&phase?.name!=='return';
  const border=path(polygon,`fill="${areaVisible?surfaceColor:'none'}" fill-opacity=".22" stroke="${surfaceColor}" stroke-width="2.1"`);
  const mathAngle=courseAngle>0?0:1;
  const dest=add(rose,[59*Math.cos(courseAngle),-59*Math.sin(courseAngle)]);
  const compass=`<circle cx="515" cy="200" r="74" fill="url(#hm-glass)" stroke="#728788"/>
    <text x="515" y="89" text-anchor="middle">${finished?'帰還点の接平面':'矢印の接平面'}</text>
    <text x="515" y="112" class="small" text-anchor="middle">${finished?'金：出発時の向き':'金：進む方向'}</text>
    ${line([448,200],[582,200],pale)}${line([515,132],[515,268],pale)}
    ${arrow(rose,[577,200],amber,'hm-a')}
    ${Math.abs(courseAngle)>.01?`<path d="M549 200 A34 34 0 0 ${mathAngle} ${coord(add(rose,[34*Math.cos(courseAngle),-34*Math.sin(courseAngle)]))}" fill="none" stroke="#658381" stroke-width="1.5"/>`:''}
    ${a.previous&&!finished?line(rose,add(rose,scale([Math.cos(angle(s.mode,a.p,a.forward,a.previous)),-Math.sin(angle(s.mode,a.p,a.forward,a.previous))],54)),'#748086',1.7,'stroke-dasharray="4 4"'):''}
    ${arrow(rose,dest,jade,'hm-j')}
    <text x="515" y="310" class="ca-mono" text-anchor="middle">${degrees(courseAngle)}°</text>
    <text x="515" y="338" class="small" text-anchor="middle">${areaVisible?'回転 ＝ 曲率 × 面積':'翡翠：運んでいる矢印'}</text>
    <text x="515" y="366" class="small" text-anchor="middle">保存した閉路 ${archive?archiveAngle+'°':'—'}</text>`;
  const grid=gridLines(s.mode).map(points=>{
    if(s.mode!=='sphere')return path(points.map(screen),'fill="none" stroke="#5c7c7b" opacity=".38"');
    const pieces=[];let part=[];
    for(const p of points) {
      if(dot(p,normal)<0&&part.length) {pieces.push(part);part=[];}
      if(dot(p,normal)>=0) part.push(screen(p));
    }
    pieces.push(part);
    return pieces.filter(p=>p.length>1).map(p=>path(p,'fill="none" stroke="#496f70" opacity=".42"')).join('');
  }).join('');
  const traveled=a.sequence.slice(0,a.leg+1).map((p,i)=>path(curve(s.mode,p,a.sequence[i+1],i<a.leg?1:s.time-a.leg).map(screen),
    `fill="none" stroke="${jade}" stroke-width="4.5" opacity=".84"`)).join('');
  const handles=s.vertices.map((p,i)=>{
    const xy=screen(p);
    const h=i===0?add(xy,scale(unit(minus(xy,center)),37)):xy;
    return (i===0?line(xy,h,surfaceColor,1.8):'')+handle('vertex'+i,...h,'頂点 '+String.fromCharCode(65+i),'diamond')+
      `<text x="${h[0]+13}" y="${h[1]-10}" class="small">${String.fromCharCode(65+i)}</text>`;
  }).join('');
  const arrowTip=tip(a.start,a.initial,88);
  const svg=`<defs>
    <radialGradient id="hm-glass" cx="32%" cy="24%" r="84%">
      <stop stop-color="#fffaf0"/><stop offset=".74" stop-color="#cadbd2"/><stop offset="1" stop-color="#829b98"/>
    </radialGradient>
    ${[['a',amber],['j',jade]].map(([id,color])=>`<marker id="hm-${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10Z" fill="${color}"/></marker>`).join('')}
    </defs>${surface}${grid}
    ${s.mode==='sphere'?`<circle cx="228" cy="218" r="175" fill="transparent" data-handle="camera" tabindex="0" role="button" aria-label="球の視点を回す"/>`:''}
    <g pointer-events="none">${border}${traveled}
    ${saved?saved.vertices.map((p,i)=>path(curve(s.mode,p,saved.vertices[(i+1)%3]).map(screen),'fill="none" stroke="#796778" stroke-width="2" stroke-dasharray="5 6"')).join(''):''}
    ${arrow(launch,arrowTip,amber,'hm-a',.83)}${arrow(carry,tip(a.p,a.v),jade,'hm-j')}
    </g>${handles}${handle('angle',...arrowTip,'出発時の矢印の向きを変える','diamond')}
    ${handle('carry',...carry,'矢印を辺に沿って運ぶ')}
    <text x="55" y="419">${modelName}</text>
    <text x="398" y="419" text-anchor="end" class="small">曲率 ${k>0?'+1':k<0?'−1':'0'} · ${s.reverse?'A → C → B':'A → B → C'}</text>${compass}`;
  return {svg,reading:s.problem||(areaVisible?`${signed(signedArea(s.mode,a.sequence.slice(0,3)))} 面積 · ${degrees(result)}°`:
    finished?`帰還 · ${degrees(result)}°`:`辺 ${a.leg+1} / 3`),
    data:{angle:result,time:s.time,model:s.mode,area:signedArea(s.mode,a.sequence.slice(0,3)),problem:s.problem}};
}
export async function mount(root) {
  const extra='<button type="button" data-step>一辺</button><button type="button" data-reverse>逆回り</button><button type="button" data-save>閉路を残す</button><button type="button" data-contract>閉路を縮める</button>';
  const api=instrument(root,{initial,title:'曲面と矢印の接平面',legend:'点で閉路を変え、翡翠の根元を辺に沿って運ぶ。',extra,
    choices:[{key:'mode',label:'曲面',values:{sphere:'球面',plane:'平面',hyper:'双曲平面'}}],drawing,edit:stateEdit,audition});
  for(const id of ['step','reverse','save','contract'])root.querySelector('button[data-'+id+']').onclick=()=>api.change(id);
  return api;
}

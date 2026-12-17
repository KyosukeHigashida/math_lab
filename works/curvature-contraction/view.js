import {instrument,handle,clamp,ease,signed} from './media/instrument.js';
import {cases,pairs,axes,vector,apply,sectional,contraction,dimensions} from './model.js';
const initial=()=>({model:'local',view:'action',a:.32,b:.34,z:.42,h:.31,axis:0,k:[...cases.local.k]});
const palette=['#a06424','#326a99','#538477','#955b4d','#4f607f','#8b703b'];
const baseNames=['1','2','3','4'];
const names={action:'微小輸送',sections:'断面ごと',ricci:'方向ごとの和',scalar:'全方向の和'};
const mul=(v,q)=>v.map(x=>x*q),add=(v,w)=>v.map((x,i)=>x+w[i]);
const coord=v=>v.map(a=>a.toFixed(2)).join(' ');
const path=(points,attr)=>`<path d="M${points.map(coord).join(' L')}" ${attr}/>`;
const stroke=(p,q,c,w=2,extra='')=>path([p,q],`stroke="${c}" stroke-width="${w}" fill="none" ${extra}`);
function edit(s,id,p) {
  if(id==='model')return {...s,model:p.value,axis:0,k:[...cases[p.value].k]};
  if(id==='view')return {...s,view:p.value};
  const h=p.key==='ArrowLeft'?-1:p.key==='ArrowRight'?1:0, v=p.key==='ArrowUp'?1:p.key==='ArrowDown'?-1:0;
  const x=p.key?(h||v)*.1:(p.x-p.start.x)/112, y=p.key?v*.12:(p.start.y-p.y)/115;
  if(id==='plane-a')return {...s,a:s.a+x};
  if(id==='plane-b')return {...s,b:s.b+x};
  if(id==='vector')return {...s,z:s.z+x,h:s.h+y};
  if(id.startsWith('axis'))return {...s,axis:Number(id.slice(-1))};
  if(id.startsWith('section')&&s.model==='local') {
    const i=Number(id.slice(-1)),k=[...s.k];
    k[i]=clamp(k[i]+x*1.6,-1,1);
    return {...s,k,view:'sections'};
  }
  return s;
}
function show(base,t,reduce) {
  const lane=reduce?900:1650;
  const i=Math.min(3,Math.floor(t/lane)), stages=['action','sections','ricci','scalar'];
  const a=i===0?base.a+(.76-base.a)*(reduce?1:ease(t/830)):.76;
  const progress=reduce?1:ease((t-i*lane)/880);
  return {state:{...base,view:stages[i],a},name:stages[i],mix:progress,moving:i===0?t<830&&!reduce:progress<1,done:t>=lane*4+500};
}
const dot=([x,y],value,c,opacity=1)=>value<-.0005
  ?`<path d="M${x} ${y-5.5} l5.5 5.5 -5.5 5.5 -5.5 -5.5Z" fill="${c}" opacity="${opacity}"/>`
  :`<circle cx="${x}" cy="${y}" r="${Math.abs(value)<.0005?3:5.4}" fill="${Math.abs(value)<.0005?'#6a8b80':c}" opacity="${opacity}"/>`;
function pose(s,phase) {
  const {n,name}=cases[s.model], k=s.k, list=pairs(n), {ric,scalar,weyl}=contraction(n,k);
  const [a,b]=axes(n,s.a,s.b), z=vector(n,s.z,s.h), rz=apply(n,k,a,b,z), selectedK=sectional(n,k,a,b);
  const center=[173,213], reference=s.model==='product'||s.model==='sphere';
  // A deliberately oblique projection of a chosen frame, including e4 in 4D.
  const project=(p,f=98)=>[center[0]+f*((p[0]??0)*.87+(p[1]??0)*.41-(p[2]??0)*.42+(p[3]??0)*.31),
    center[1]+f*((p[0]??0)*.18-(p[1]??0)*.46-(p[2]??0)*.82+(p[3]??0)*.62)];
  const lens=(u,v,id)=>path([[-1,-1],[-1,1],[1,1],[1,-1],[-1,-1]].map(([x,y])=>project(add(mul(u,x),mul(v,y)),81)),
    `fill="url(#${id})" stroke="#487077" stroke-width="1.5"`);
  const choose=project(add(mul(a,.9),mul(b,-.98)),81), side=project(add(mul(a,-.95),mul(b,.85)),81);
  const vec=project(z,111), transported=project(add(z,mul(rz,-.37)),111);
  const headings=s.view==='ricci'?ric.map((value,i)=>[`e${i+1}`,value]):s.view==='scalar'?[['全方向',scalar]]:
    list.map(([i,j],l)=>[`${i+1}–${j+1}`,k[l]]);
  const yFor=i=>112+i*36;
  const tx=474;
  const perPlane=s.view==='action'||s.view==='sections';
  const progress=phase?.mix??1;
  const lerp=(a,b)=>a+(b-a)*progress;
  const particle=(l,i)=> {
    const source=390+8*l, value=k[l], from=yFor(l);
    if(perPlane)return dot([tx+value*61,from],value,palette[l],s.view==='action'?.8:1);
    const target=s.view==='scalar'?218:yFor(i);
    // Keep the two contributions of each plane visible even when values coincide.
    const x=s.view==='scalar'
      ?tx+(l-(list.length-1)/2)*24+(i===list[l][0]?-6:6)
      :tx+(list.filter(p=>p.includes(i)).indexOf(list[l])-(n-2)/2)*24;
    return stroke([source,from],[x,target],palette[l],1,'opacity=".25"')+
      dot([lerp(source,x),lerp(from,target)],value,palette[l],s.view==='ricci'&&s.axis!==i?.46:1);
  };
  const comparator=reference?(s.model==='sphere'?'product':'sphere'):null;
  const guideRows=headings.map(([name,value],i)=>{
    const y=s.view==='scalar'?218:yFor(i);
    return `<line x1="402" x2="546" y1="${y}" y2="${y}" stroke="#79908c" opacity=".47"/>
    <text x="374" y="${y+5}" class="small" text-anchor="end">${name}</text>
    <text x="622" y="${y+5}" text-anchor="end" class="ca-mono">${phase?.moving?'—':signed(value)}</text>
    ${perPlane?stroke([tx,y-5],[tx,y+5],'#587571',1.25):''}
    ${reference&&perPlane?`<circle cx="${tx+cases[comparator].k[i]*61}" cy="${y}" r="7" fill="none" stroke="#607b71" stroke-width="2"/>`:''}`;
  }).join('');
  const beads=list.flatMap(([i,j],l)=>s.view==='ricci'||s.view==='scalar'?[particle(l,i),particle(l,j)]:[particle(l,i)]).join('');
  const [rd,rr,rs]=dimensions(n);
  const referenceName=s.model==='sphere'?'参照は球面 × 球面':'参照は四次元球面';
  const other=comparator?sectional(n,cases[comparator].k,a,b):0;
  const svg=`<defs>
    <linearGradient id="cc-plate" x2="1" y2="1"><stop stop-color="#e6efda" stop-opacity=".42"/><stop offset=".43" stop-color="#8cac9b" stop-opacity=".70"/><stop offset="1" stop-color="#536e86" stop-opacity=".70"/></linearGradient>
    <linearGradient id="cc-loop" x2="1" y2="1"><stop stop-color="#f7e4ae"/><stop offset="1" stop-color="#a47036"/></linearGradient>
    <marker id="cc-tip" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L8 4 0 8Z" fill="#233f49"/></marker></defs>
    <text x="34" y="50">閉路の平面と運ぶ矢印</text>
    <text x="34" y="76" class="small">${name}</text>
    ${n>2?stroke(project([0,0,-1.35]),project([0,0,1.35]),'#839899',1.3,'stroke-dasharray="4 5"'):''}
    ${lens(a,b,'cc-plate')}${path([[0,0],[.55,0],[.55,.55],[0,.55],[0,0]].map(([u,v])=>project(add(mul(a,u),mul(b,v)),81)),
      'fill="url(#cc-loop)" stroke="#906125" stroke-width="2" fill-opacity=".62"')}
    ${stroke(center,vec,'#aa782f',2.5)}${stroke(center,transported,'#233f49',3.1,'marker-end="url(#cc-tip)"')}
    ${stroke(vec,transported,'#47796c',2,'stroke-dasharray="4 4"')}
    ${handle('plane-a',...choose,'平面の第一の方向を回す','diamond')}
    ${n>2?handle('plane-b',...side,'平面の第二の方向を回す','diamond'):''}
    ${handle('vector',...vec,'運ぶ矢印を独立して回す')}
    <text x="34" y="347" class="small">金は出発時、黒は変化を拡大</text>
    <text x="34" y="376" class="small">${reference?`この断面 ${signed(selectedK)} · 参照 ${signed(other)}`:`選んだ断面曲率 ${signed(selectedK)}`}</text>
    <text x="365" y="50">${names[s.view]}</text><text x="365" y="76" class="small">${reference?referenceName:'丸は正、ひし形は負、小点は零'}</text>
    ${guideRows}${beads}
    ${s.view==='ricci'?ric.map((_,i)=>handle('axis'+i,388,yFor(i),'観測方向 '+baseNames[i],'diamond')).join(''):''}
    ${s.view==='sections'&&s.model==='local'?k.map((value,i)=>handle('section'+i,tx+value*61,yFor(i),'断面 '+headings[i][0]+' の曲率を調整')).join(''):''}
    <text x="365" y="358" class="small">成分数　R ${rd}　Ric ${rr}　Scal ${rs}</text>
    <text x="365" y="386" class="small">${n>=4?`Weyl：${weyl.some(x=>Math.abs(x)>1e-8)?'縮約で失う成分あり':'この例では零'}`:'Ric から R が決まる'}</text>`;
  return {svg,reading:s.view==='ricci'?`方向 ${s.axis+1}　Ric ${signed(ric[s.axis])}`:s.view==='scalar'? `スカラー ${signed(scalar)}`:
    s.view==='sections'?`断面 ${signed(selectedK)}`:`作用の長さ ${Math.hypot(...rz).toFixed(3)}`,
    data:{section:selectedK,ric:ric.join(','),scalar,model:s.model,view:s.view,action:rz.join(','),weyl:weyl.join(','),axis:s.axis}};
}
export async function mount(root) {
  return instrument(root,{initial,title:'閉路に対する作用と曲率の縮約',
    legend:'「観測」を切り替え、右の粒がどの行に集まるかを追います。',
    choices:[{key:'model',label:'空間',values:Object.fromEntries(Object.entries(cases).map(([id,c])=>[id,c.name]))},
      {key:'view',label:'観測',values:names}],drawing:pose,edit,audition:show});
}

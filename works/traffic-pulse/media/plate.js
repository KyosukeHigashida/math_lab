import { N, mod, continuingQueues } from '../model.js';

const TAU = 2 * Math.PI;
const angle = cell => TAU * cell / N - Math.PI / 2;
export const roadGeometry = (w,h) => ({ x:w/2, y:h/2, radius:Math.min(w/2-25,h/2-27) });
export const timeGeometry = (w,h,rows) => ({ x:16, y:19, dx:(w-32)/N, dy:(h-46)/rows });
const colors = {
  guide:'#858777', rule:'#d1c6b2', paper:'#eadfca', move:'#274a4a', slow:'#6b8177',
  stop:'#56473c', track:'#2464a3', jam:'#b9612e', warm:'#d79b5e', brake:'#a04238',
  inspect:'#6c568c', ink:'#304744', density:'#376259',
};
const point = (g,cell,r=g.radius) => [g.x+r*Math.cos(angle(cell)),g.y+r*Math.sin(angle(cell))];
const font = (size,weight=400) => `${weight} ${size}px system-ui, sans-serif`;
const carColor = (v,limit) => v===0 ? colors.stop : v<limit ? colors.slow : colors.move;

function line(ctx,a,b,color,width=1) {
  ctx.strokeStyle=color; ctx.lineWidth=width;
  ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
}
function arc(ctx,g,r,color,width,start=0,span=N) {
  ctx.strokeStyle=color; ctx.lineWidth=width;
  ctx.beginPath(); ctx.arc(g.x,g.y,r,angle(start),angle(start+span)); ctx.stroke();
}
function caption(ctx,text,x,y,color=colors.ink,size=11,alignment='left') {
  ctx.fillStyle=color; ctx.font=font(size,500); ctx.textAlign=alignment; ctx.textBaseline='middle';
  ctx.fillText(text,x,y);
}
function triangle(ctx,x,y,angle,r,color) {
  ctx.save(); ctx.translate(x,y); ctx.rotate(angle);
  ctx.beginPath(); ctx.moveTo(r,0); ctx.lineTo(-r*.7,-r*.62); ctx.lineTo(-r*.7,r*.62); ctx.closePath();
  ctx.fillStyle=color; ctx.fill(); ctx.restore();
}
function ringCar(ctx,g,car,limit,position,selected,held,ghost=false) {
  const [x,y]=point(g,position);
  const unit=TAU*g.radius/N;
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle(position)+Math.PI/2);
  const w=unit*.78, h=car.v===0 ? 12 : 15;
  if (ghost) ctx.globalAlpha=.55;
  ctx.fillStyle=carColor(car.v,limit);
  ctx.fillRect(-w/2,-h/2,w,h);
  if (car.v===0) {
    ctx.strokeStyle='#e4cba7';
    ctx.lineWidth=.85;
    ctx.beginPath(); ctx.moveTo(-.6,-4); ctx.lineTo(-.6,4); ctx.stroke();
  }
  if (selected) {
    ctx.strokeStyle=colors.track; ctx.lineWidth=1.8;
    ctx.beginPath(); ctx.ellipse(0,0,Math.max(7.5,w*.68),11.5,0,0,TAU); ctx.stroke();
  }
  if (held) {
    ctx.strokeStyle=colors.brake; ctx.lineWidth=1.7;
    ctx.strokeRect(-3.6,-24,7.2,7.2);
  }
  ctx.restore();
}

function road(ctx,w,h,{record,activePlan,progress,tracked,cursor,drawCursor,drag}) {
  const g=roadGeometry(w,h), state=record.state;
  arc(ctx,g,g.radius,colors.paper,26);
  arc(ctx,g,g.radius+13,colors.rule,1);
  arc(ctx,g,g.radius-13,colors.rule,1);
  for (let cell=0;cell<N;cell++) {
    const major=cell%5===0;
    line(ctx,point(g,cell,g.radius+14),point(g,cell,g.radius+(major?20:16)),colors.guide,cell===0?1.2:.55);
    const amount=record.density[cell];
    if (amount) {
      ctx.globalAlpha=.13+amount*.63;
      arc(ctx,g,g.radius-18,colors.density,2,cell-.45,.9);
      ctx.globalAlpha=1;
    }
  }
  for (const group of record.groups) {
    const tail=group.tail ?? 0;
    ctx.globalAlpha=.30;
    arc(ctx,g,g.radius+11,colors.warm,9,tail-.5,group.span);
    ctx.globalAlpha=1;
    arc(ctx,g,g.radius+16,colors.jam,1.45,tail-.5,group.span);
    if(group.tail!==null) triangle(ctx,...point(g,tail,g.radius+22),angle(tail)-Math.PI/2,4.4,colors.jam);
  }
  const holds=new Set((activePlan?.holds ?? state.holds).map(hold=>hold.id));
  // The departure snapshot remains the reference until the beat lands.
  // Added cars have no pre-boundary track, and removed cars stay in that
  // snapshot up to the boundary. Existing cars interpolate by their ID.
  for(const car of state.cars) {
    if (drag?.id===car.id) continue;
    const move=activePlan?.moves.get(car.id);
    const drawn=move ? {...car,v:progress>0?move.v:car.v} : car;
    const pos=move ? move.from+move.v*progress : car.x;
    ringCar(ctx,g,drawn,state.maxSpeed,pos,car.id===tracked,holds.has(car.id));
  }
  if (drag?.target!=null) ringCar(ctx,g,{v:0},state.maxSpeed,drag.target,true,false,true);
  if (drawCursor) {
    const [x,y]=point(g,cursor,g.radius-29);
    ctx.fillStyle=colors.track;
    ctx.beginPath(); ctx.arc(x,y,2.35,0,TAU); ctx.fill();
  }
  // Position 0 is shared by the ring and the left edge of the unfolded plot.
  const origin=point(g,0,g.radius+23);
  ctx.fillStyle=colors.ink;ctx.beginPath();ctx.arc(...origin,2.2,0,TAU);ctx.fill();
  const forward=2.1;
  triangle(ctx,...point(g,forward,g.radius+22),angle(forward)+Math.PI/2,3.25,colors.guide);
}

function history(ctx,w,h,{records,rows,tracked,probe}) {
  const g=timeGeometry(w,h,rows), y0=g.y+(rows-records.length)*g.dy;
  const cx=cell=>g.x+(cell+.5)*g.dx;
  const cy=i=>y0+(i+.5)*g.dy;
  const end=g.x+N*g.dx, floor=g.y+rows*g.dy;
  ctx.strokeStyle=colors.rule; ctx.lineWidth=.7;
  ctx.strokeRect(g.x,g.y,N*g.dx,rows*g.dy);
  for (const cell of [0,15,30,45,60]) {
    let x=g.x+cell*g.dx;
    line(ctx,[x,g.y],[x,floor],colors.rule,.65);
    caption(ctx,String(cell===N?'0':cell),x,floor+11,colors.ink,11,'center');
  }
  caption(ctx,'過去',g.x,g.y-9,colors.ink,11);
  caption(ctx,probe?'紫の行を表示中':'↓ 時間',end,g.y-9,colors.ink,11,'right');
  caption(ctx,'進行方向 →',end-12,h-7,colors.ink,11,'right');
  if (!records.length) return;
  ctx.save(); ctx.beginPath(); ctx.rect(g.x,g.y,N*g.dx,rows*g.dy); ctx.clip();
  for(const [i,row] of records.entries()) {
    const y=cy(i), {state,groups}=row;
    for(const [cell,amount] of row.density.entries()) if (amount) {
      ctx.globalAlpha=amount*.16;
      ctx.fillStyle=colors.density;
      ctx.fillRect(g.x+cell*g.dx,y-g.dy/2,g.dx+.05,g.dy);
    }
    ctx.globalAlpha=.25;
    ctx.fillStyle=colors.warm;
    for(const {tail,span} of groups) {
      const start=tail ?? 0, first=Math.min(span,N-start);
      ctx.fillRect(g.x+start*g.dx,y-g.dy*.48,first*g.dx,g.dy*.96);
      if(span>first)ctx.fillRect(g.x,y-g.dy*.48,(span-first)*g.dx,g.dy*.96);
    }
    ctx.globalAlpha=1;
    for(const car of state.cars) {
      ctx.fillStyle=carColor(car.v,state.maxSpeed);
      const span=car.v===0?.74:.60;
      ctx.fillRect(cx(car.x)-g.dx*span/2,y-g.dy*.27,g.dx*span,Math.max(1.15,g.dy*.54));
    }
    for(const item of state.events) {
      if (item.kind==='density' || item.kind==='probability' || item.kind==='edit') {
        const color=item.kind==='probability'?colors.inspect:colors.brake;
        ctx.setLineDash([3,3]);
        line(ctx,[g.x,y-g.dy/2+.5],[end,y-g.dy/2+.5],color,.85);
        ctx.setLineDash([]);
        ctx.fillStyle=color; ctx.fillRect(g.x,y-g.dy*.45,4,Math.max(2,g.dy*.88));
      }
      if((item.kind==='brake'||item.kind==='release') && item.cell!=null){
        ctx.strokeStyle=colors.brake;ctx.lineWidth=1.1;
        if(item.kind==='release')ctx.setLineDash([1.5,1.5]);
        ctx.strokeRect(cx(item.cell)-3,y-3,6,6);
        ctx.setLineDash([]);
      }
    }
  }
  for(const [i,row] of records.entries()) {
    const y=cy(i);
    const previous=records[i-1];
    const masked=row.state.events.some(event=>event.kind==='density'||event.kind==='edit');
    for(const {tail} of row.groups) {
      if(tail!==null)triangle(ctx,cx(tail),y,Math.PI,Math.min(3.45,g.dx*.52),colors.jam);
    }
    if(previous && !masked){
      for(const [a,b] of continuingQueues(previous.groups,row.groups)){
        const diff=mod(b.tail-a.tail+N/2,N)-N/2;
        // An overlap says the group persists, but a large boundary change
        // has no reliable local interpolation.
        if(a.tail+diff===b.tail && Math.abs(diff)<=3){
          line(ctx,[cx(a.tail),cy(i-1)],[cx(b.tail),y],colors.jam,1.1);
        }
      }
    }
    if(tracked!==null) {
      const car=row.state.cars.find(car=>car.id===tracked);
      if(!car)continue;
      const earlier=previous?.state.cars.find(item=>item.id===tracked);
      const move=row.state.moves.get(tracked);
      if(earlier && move && earlier.x===move.from && move.to===car.x && car.x>=earlier.x &&
        !row.state.events.some(event=>event.kind==='edit'&&event.id===tracked)){
        line(ctx,[cx(earlier.x),cy(i-1)],[cx(car.x),y],colors.track,1.65);
      }
      ctx.fillStyle=colors.track;
      ctx.beginPath();ctx.arc(cx(car.x),y,Math.max(1.15,Math.min(g.dx*.34,g.dy*.30)),0,TAU);ctx.fill();
    }
  }
  if(probe && records.some(row=>row.state.tick===probe.tick)){
    const i=records.findIndex(row=>row.state.tick===probe.tick);
    const y=cy(i);
    line(ctx,[g.x,y],[end,y],colors.inspect,.95);
    ctx.strokeStyle=colors.inspect;ctx.lineWidth=1.2;
    ctx.strokeRect(g.x+probe.cell*g.dx,y-g.dy*.47,g.dx,g.dy*.94);
  }
  ctx.restore();
  ctx.fillStyle=colors.ink;
  // Match the dot at the top of the ring without covering the zero label.
  ctx.beginPath();ctx.arc(g.x-8,floor+11,2.2,0,TAU);ctx.fill();
}

export function createPlate(roadCanvas,historyCanvas) {
  const canvases=[roadCanvas,historyCanvas];
  let data=[], lastHistory;
  function resize(){
    data=canvases.map(canvas=>{
      const {width:w,height:h}=canvas.getBoundingClientRect();
      const ratio=Math.min(2,devicePixelRatio||1);
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
      const ctx=canvas.getContext('2d');
      ctx.setTransform(ratio,0,0,ratio,0,0);
      return {ctx,w,h};
    });
    lastHistory=null;
  }
  function paint(scene){
    if(!data.length)resize();
    const [ring,plot]=data;
    ring.ctx.clearRect(0,0,ring.w,ring.h);
    road(ring.ctx,ring.w,ring.h,scene);
    const stamp=[scene.records[0],scene.records.at(-1),scene.tracked,scene.rows,scene.probe];
    if(!lastHistory||stamp.some((value,i)=>value!==lastHistory[i])){
      plot.ctx.clearRect(0,0,plot.w,plot.h);
      history(plot.ctx,plot.w,plot.h,scene);
      lastHistory=stamp;
    }
  }
  return { resize,paint };
}

export function flowPaths(history,rule184) {
  const circle=({density,flow},radius,className='')=>{
    const x=(22+236*density).toFixed(2);
    const y=(83-71*flow).toFixed(2);
    return `<circle class="${className}" cx="${x}" cy="${y}" r="${radius}"/>`;
  };
  const data=history.slice(-80).filter(({state})=>state.flow!==null)
    .map(({state})=>({density:state.cars.length/state.length,flow:state.flow}));
  const last=data.at(-1);
  const theory=rule184?'M22 83L140 47.5L258 83':'';
  return `<path class="flow-axis" d="M22 12V83H258M18 47.5H22"/><path class="flow-theory" d="${theory}"/>
    <g class="flow-points">${data.map(item=>circle(item,1.4)).join('')}</g>${last?circle(last,3,'flow-latest'):''}
    <text x="10" y="22">J</text><text x="1" y="51">.5</text><text x="246" y="101">密度</text><text x="13" y="100">0</text>`;
}

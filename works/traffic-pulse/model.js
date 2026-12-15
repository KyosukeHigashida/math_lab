export const N=60;
export function initial(count=22){
 const order=Array.from({length:N},(_,i)=>i);let s=91;
 for(let i=N-1;i>0;i--){s=(1664525*s+1013904223)>>>0;const j=s%(i+1);[order[i],order[j]]=[order[j],order[i]];}
 return Array.from({length:N},(_,i)=>Number(order.slice(0,count).includes(i)));
}
export function step(row){
 const n=row.length,next=Array(n).fill(0);let moves=0;
 row.forEach((v,i)=>{if(v){const j=(i+1)%n;if(!row[j]){next[j]=1;moves++;}else next[i]=1;}});
 return {row:next,moves};
}
export const density=row=>row.reduce((a,b)=>a+b,0)/row.length;
export const limitingFlow=rho=>Math.min(rho,1-rho);

// Material position, unlike the position of a cluster tail.
export function carDestination(row, from) {
  if (!row[from]) return null;
  const next = (from + 1) % row.length;
  return row[next] ? from : next;
}

export function jamTails(row) {
  const n = row.length;
  return row.flatMap((car, index) => car && !row[(index + n - 1) % n] && row[(index + 1) % n] ? [index] : []);
}

// History is newest first; one genuine predecessor must exist for every
// car in every earlier row of this unedited, synchronous trajectory.
export function carTrail(history, current) {
  const trail = [current];
  for (const row of history.slice(1)) {
    const now = trail.at(-1);
    const previous = (now + row.length - 1) % row.length;
    trail.push(carDestination(row, previous) === now ? previous : now);
  }
  return trail;
}

// Trace a material car selected in a recorded row up to the present.
// The car's successors stay unique even when the selected site is a jam tail.
export function presentCar(history, age, cell) {
  let index = history[age]?.[cell] ? cell : null;
  for (let t = age; index !== null && t > 0; t--) index = carDestination(history[t], index);
  return index;
}

// The interactive experiment uses this named cell count. The binary API
// above is kept for Rule 184 callers and for the original regression tests.
export const HISTORY_LIMIT = 512;
export const BRAKE_BEATS = 3;
export const WINDOW = 12;
export const mod = (value,length) => ((value % length) + length) % length;
const sorted = cars => [...cars].sort((a,b)=>a.x-b.x);
const gap = (a,b,length) => mod(b.x-a.x-1,length);

export const experiments = Object.freeze({
  free: { label:'自由走行 · 12台', count:12, model:'nasch', maxSpeed:3, probability:0, seed:91 },
  near: { label:'容量の境目 · 15台', count:15, model:'nasch', maxSpeed:3, probability:0, seed:91 },
  dense: { label:'高密度 · 22台', count:22, model:'nasch', maxSpeed:3, probability:0, seed:91 },
  noise: { label:'自然な揺らぎ · 22台', count:22, model:'nasch', maxSpeed:3, probability:.15, seed:91 },
  legacy: { label:'大きな車列 · Rule 184', count:19, model:'rule184', maxSpeed:1, probability:0, seed:91, cluster:true },
});
export function startExperiment(options=experiments.free, length=N) {
  const { count, model, maxSpeed, probability, seed, cluster } = options;
  const positions = cluster
    ? [...Array.from({length:14},(_,i)=>12+i),3,6,35,45,54]
    : Array.from({length:count},(_,i)=>Math.floor(i*length/count));
  const cars = sorted(positions.map((x,i)=>({ id:i+1,x,v:0 })));
  const limit = model==='rule184' ? 1 : maxSpeed;
  const withSpeed = cars.map((car,i)=>({...car,v:Math.min(limit,gap(car,cars[(i+1)%cars.length],length))}));
  return { length, tick:0, cars:withSpeed, nextId:cars.length+1, model, maxSpeed:limit,
    probability:model==='rule184'?0:probability, rng:seed>>>0, holds:[], events:[], moves:new Map(), flow:null };
}

function resizePopulation(cars,target,length,nextId) {
  const next=[...cars];
  while(next.length<target) {
    let x=0;
    if (next.length) {
      const room = next.map((car,i)=>gap(car,next[(i+1)%next.length],length));
      const most = Math.max(...room);
      x=mod(next[room.indexOf(most)].x+Math.ceil((most+1)/2),length);
    }
    next.push({ id:nextId++,x,v:0 });
    next.sort((a,b)=>a.x-b.x);
  }
  while(next.length>target) {
    const room=next.map((car,i)=>gap(car,next[(i+1)%next.length],length));
    const spacing=room.map((n,i)=>n+room[mod(i-1,next.length)]);
    next.splice(spacing.indexOf(Math.min(...spacing)),1);
  }
  return { cars:next,nextId };
}

export function editPosition(state,{ id, cell, remove=false }) {
  const old=state.cars.find(car=>car.id===id);
  if (remove ? !old : state.cars.some(car=>car.x===cell) || !Number.isInteger(cell) || cell<0 || cell>=state.length) return state;
  const cars=state.cars.filter(car=>car.id!==id);
  if (!remove) cars.push({ id:old?.id ?? state.nextId,x:cell,v:0 });
  const action={ kind:'edit',id:old?.id ?? state.nextId,cell:old?.x ?? cell };
  return { ...state,cars:sorted(cars),nextId:old?state.nextId:state.nextId+1,
    holds:remove?state.holds.filter(hold=>hold.id!==id):state.holds,
    events:[...state.events,action] };
}

// A beat consumes an explicit list of queued boundary operations. RNG state
// is stored here, never advanced by a render or a time-control action.
export function advanceTraffic(state,commands=[]) {
  const { length, model, maxSpeed } = state;
  const tick=state.tick+1;
  let { cars,nextId,probability,rng } = state;
  let holds=[...state.holds];
  const events=[];
  for (const hold of holds) if (tick===hold.end) events.push({kind:'release',id:hold.id,cell:cars.find(car=>car.id===hold.id)?.x});
  holds=holds.filter(hold=>tick<hold.end);
  for (const command of commands) {
    if (command.kind==='density') {
      const target=Math.min(length,Math.max(0,Math.round(command.count)));
      if (target===cars.length) continue;
      events.push({kind:'density',from:cars.length,to:target});
      ({cars,nextId}=resizePopulation(cars,target,length,nextId));
      const ids=new Set(cars.map(car=>car.id));
      holds=holds.filter(hold=>ids.has(hold.id));
    } else if (command.kind==='probability' && model==='nasch' && command.value!==probability) {
      probability=command.value;
      events.push({kind:'probability',value:probability});
    } else if (command.kind==='brake') {
      const car=cars.find(car=>car.id===command.id);
      if (!car) continue;
      const end=tick+(command.beats ?? BRAKE_BEATS);
      holds=[...holds.filter(item=>item.id!==car.id),{id:car.id,start:tick,end}];
      events.push({kind:'brake',id:car.id,cell:car.x,end});
    } else if (command.kind==='release') {
      if (!holds.some(hold=>hold.id===command.id)) continue;
      holds=holds.filter(hold=>hold.id!==command.id);
      events.push({kind:'release',id:command.id,cell:cars.find(car=>car.id===command.id)?.x});
    }
  }
  const active = new Set(holds.map(hold=>hold.id));
  const moves = new Map();
  let distance=0;
  const updated=cars.map((car,i)=>{
    const room = gap(car,cars[(i+1)%cars.length],length);
    let v=model==='rule184' ? Math.min(1,room) : Math.min(car.v+1,maxSpeed,room);
    if (model==='nasch' && probability>0) {
      rng=(Math.imul(1664525,rng)+1013904223)>>>0;
      if (rng/4294967296<probability) v=Math.max(0,v-1);
    }
    if (active.has(car.id)) v=0;
    const x=mod(car.x+v,length);
    distance+=v;
    moves.set(car.id,{from:car.x,to:x,v});
    return {id:car.id,x,v};
  });
  return { ...state,tick,cars:sorted(updated),nextId,probability,rng,holds,events,moves,flow:distance/length };
}

// A group is a maximal run of close pairs in cyclic order. A lone stopped
// car can be sampled as a car, but never enters this group detector.
export function congestion(state) {
  const {cars,length,model}=state, count=cars.length;
  if (!count) return [];
  if (count===length) return [{tail:null,span:length,ids:cars.map(car=>car.id)}];
  if (count===1) return [];
  const close=cars.map((car,i)=>{
    const next=cars[(i+1)%count], room=gap(car,next,length);
    return model==='rule184' ? room===0 : room<=1 && car.v<=1 && next.v<=1;
  });
  if (close.every(Boolean)) return [{tail:null,span:length,ids:cars.map(car=>car.id)}];
  const groups=[];
  for(let i=0;i<count;i++) {
    if (!close[i] || close[mod(i-1,count)]) continue;
    const ids=[cars[i].id];
    let j=i;
    while(close[j]) {
      j=(j+1)%count;
      ids.push(cars[j].id);
    }
    groups.push({ tail:cars[i].x,span:mod(cars[j].x-cars[i].x,length)+1,ids });
  }
  return groups;
}

export function observations(state,groups=congestion(state)) {
  const {length,cars,flow}=state;
  return { density:cars.length/length,flow,speed:cars.length ? cars.reduce((n,c)=>n+c.v,0)/cars.length : null,
    stopped:cars.filter(car=>car.v===0).length,
    slowRate:cars.length ? cars.filter(car=>car.v<=(state.model==='rule184'?0:1)).length/cars.length : null,
    jamCars:groups.reduce((n,g)=>n+g.ids.length,0), jamCount:groups.length };
}

export function localDensity(state,radius=2) {
  const {length,cars}=state;
  const occupied=new Set(cars.map(car=>car.x));
  return Array.from({length},(_,cell)=>{
    let count=0;
    for(let i=-radius;i<=radius;i++) count+=Number(occupied.has(mod(cell+i,length)));
    return count/(2*radius+1);
  });
}

// Only one-to-one overlap can continue a boundary. At a split or merge
// every implicated line stops; each subsequent branch starts afresh.
export function continuingQueues(previous,current) {
  const overlaps=previous.map(a=>current.flatMap((b,i)=>a.ids.some(id=>b.ids.includes(id))?[i]:[]));
  return overlaps.flatMap((indices,i)=>{
    if (indices.length!==1) return [];
    const j=indices[0];
    return overlaps.filter(list=>list.includes(j)).length===1 && previous[i].tail!==null && current[j].tail!==null
      ? [[previous[i],current[j]]] : [];
  });
}

export function appendRecord(history,state) {
  const record={ state,groups:congestion(state),density:localDensity(state) };
  if (history.at(-1)?.state.tick===state.tick) history[history.length-1]=record;
  else history.push(record);
  if (history.length>HISTORY_LIMIT) history.shift();
  return record;
}

export const carInRecord = (record,cell) => record?.state.cars.find(car=>car.x===cell);
export const carTrack = (history,id) => history.map(({state})=>{
  const car=state.cars.find(car=>car.id===id);
  return car ? {tick:state.tick,cell:car.x,v:car.v} : null;
});

export function brakeTrial(count) {
  let state=startExperiment({...experiments.free,count});
  return Array.from({length:24},(_,i)=>{
    state=advanceTraffic(state,i===0?[{kind:'brake',id:1}]:[]);
    return observations(state);
  });
}

// The phase describes the displayed beat, including when scrubbing history.
export function describeTraffic(history) {
  const {state,groups}=history.at(-1);
  if (!state.cars.length) return '車なし';
  if (state.cars.length===state.length) return '全面停止';
  if (groups.length) return '混雑あり';
  if (state.cars.every(car=>car.v===state.maxSpeed)) return '自由走行';
  return '車列なし';
}

export function queueTrend(history) {
  if (history.length<4) return '観察中';
  const counts=history.slice(-4).map(({groups})=>groups.reduce((sum,g)=>sum+g.ids.length,0));
  if (counts.every(n=>n===counts[0])) return '変化なし';
  if (counts.every((n,i)=>!i||n<=counts[i-1])) return '縮小傾向';
  if (counts.every((n,i)=>!i||n>=counts[i-1])) return '拡大傾向';
  return '増減あり';
}

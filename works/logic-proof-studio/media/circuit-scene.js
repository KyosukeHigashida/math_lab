import { ground, goal, input, output } from './circuit.js';
import { terminalLabel } from './circuit-layout.js';

const padding = 14;
export const right = r => r.x + r.width;
export const bottom = r => r.y + r.height;
const shift = (p, dx, dy) => ({ ...p, x: p.x + dx, y: p.y + dy });
export const inflate = (r, n) => ({x:r.x-n,y:r.y-n,width:r.width+2*n,height:r.height+2*n});
export function union(a, b) {
  if (!a) return b;
  if (!b) return a;
  const x = Math.min(a.x,b.x), y = Math.min(a.y,b.y);
  return {x,y,width:Math.max(right(a),right(b))-x,height:Math.max(bottom(a),bottom(b))-y};
}
export const overlaps = (a,b,margin=0) => right(a)>b.x+margin && right(b)>a.x+margin &&
  bottom(a)>b.y+margin && bottom(b)>a.y+margin;

export function nodeBox(node) {
  return node.frame ?? {x:node.x-node.boxWidth/2,y:node.y-20,width:node.boxWidth,height:40};
}

export function terminalBox(point,label,port) {
  return union(label,{x:point.x-9,y:point.y-9,width:18,height:port.binder?29:18});
}

// All placements are in world coordinates. Only the first placement of an
// object uses the natural layout. A room's boundary is never its origin.
export function placeScene({board,available}, natural, places) {
  const positions={}, coordinates=new Map(), labels=new Map(), scopes=new Map(), nodes=[];
  const byScope=Map.groupBy(natural.nodes,n=>n.scope);
  const roomPorts=Map.groupBy([...natural.coordinates],([id])=>available.get(id).scope);
  const branchConflicts=new Map();

  function placePort(id, seed, dx, dy) {
    if (coordinates.has(id)) return;
    const port=available.get(id);
    const saved=places[id];
    const p=saved ? {...seed,x:saved.x,y:saved.y} : shift(seed,dx,dy);
    positions[id]={x:p.x,y:p.y};
    coordinates.set(id,p);
    labels.set(id,terminalLabel(p,port,id===goal||Boolean(board.scopes[id])));
    return terminalBox(p,labels.get(id),port);
  }

  function walk(id, dx, dy) {
    const local=byScope.get(id)??[];
    const entries=roomPorts.get(id)??[];
    const portFootprint=(key,p)=>{
      const port=available.get(key);
      return terminalBox(p,terminalLabel(p,port,key===goal||Boolean(board.scopes[key])),port);
    };
    const occupied=local.filter(n=>places[n.id]&&!places[n.id].draft).map(n=>{
      const p=places[n.id];
      return p.frame??nodeBox({...n,...p,frame:null});
    });
    for(const [key,p] of entries) {
      const saved=places[key];
      if(saved || available.get(key).binder || key===goal) occupied.push(portFootprint(key,saved?{...p,...saved}:shift(p,dx,dy)));
    }
    let content=null;
    const include=rect=>{content=union(content,rect);};
    for (const [key,p] of entries) {
      const port=available.get(key);
      if (port.binder || key===goal) include(placePort(key,p,dx,dy));
      if (key===goal && content) include({x:coordinates.get(goal).x,y:coordinates.get(goal).y,width:1,height:75});
    }
    for (const seed of local) {
      const saved=places[seed.id];
      const portIDs=entries.filter(([key])=>available.get(key).node===seed.id && !board.scopes[key] && !available.get(key).binder);
      const footprint=portIDs.reduce((box,[key,p])=>union(box,portFootprint(key,p)),nodeBox(seed));
      let x=saved?.x??seed.x+dx, y=saved?.y??seed.y+dy;
      if (!saved || saved.draft) {
        const preferred={x,y};
        const test=()=>occupied.some(box=>overlaps(inflate(shift(footprint,x-seed.x,y-seed.y),14),box));
        const owner=board.blocks[board.scopes[id].owner];
        const away=owner?.rule==='orE' && id===input(owner.id,2)?1:-1;
        const lanes=owner?.rule==='orE'?[[away,0],[0,1],[away,1],[0,-1]]:
          [[-1,0],[1,0],[0,1],[0,-1],[-1,1],[1,1]];
        for(let i=0;test();i++) {
          const [a,b]=lanes[i%lanes.length];
          const distance=Math.floor(i/lanes.length)+1;
          x=preferred.x+a*distance*(footprint.width+24);
          y=preferred.y+b*distance*(footprint.height+24);
        }
        occupied.push(shift(footprint,x-seed.x,y-seed.y));
      }
      const sx=x-seed.x, sy=y-seed.y;
      const node={...seed,x,y,handle:{x,y}};
      const placement={x,y};
      for(const [key,p] of portIDs) include(placePort(key,p,sx,sy));
      if (seed.frame) {
        const roomNeeds=seed.rooms.map(room=>walk(room,sx,sy));
        const header=Math.max(35,seed.symbol.height+16);
        const minimumRooms=Object.fromEntries(seed.rooms.map((room,i)=>[room,inflate(roomNeeds[i],padding)]));
        const two=seed.rooms.length===2;
        const rooms=Object.fromEntries(seed.rooms.map(room=>[room,union(saved?.rooms?.[room],minimumRooms[room])]));
        const [a,b]=seed.rooms;
        if(two) branchConflicts.set(node.id,Math.max(0,right(rooms[a])+6-rooms[b].x));
        const needed=Object.values(rooms).reduce(union);
        const minimum={x:needed.x-padding,y:needed.y-header,width:needed.width+2*padding,height:needed.height+header+padding};
        const frame=union(saved?.frame??shift(seed.frame,sx,sy),minimum);
        if(two) for(const [room,box] of Object.entries(rooms)) scopes.set(room,box);
        else scopes.set(a,{x:frame.x+padding,y:frame.y+header,width:frame.width-2*padding,height:frame.height-header-padding});
        Object.assign(node,{frame,minimum,handle:{x:frame.x+padding+seed.symbol.width/2,y:frame.y+8+seed.symbol.height/2}});
        Object.assign(placement,{frame,...(two?{rooms}:{})});
      }
      positions[node.id]=placement;
      nodes.push(node);
      include(nodeBox(node));
      if (!saved) occupied.push(nodeBox(node));
    }
    if(id!==ground) {
      const p=natural.coordinates.get(id);
      const y=places[id]?dy:Math.max(dy, (content?bottom(content)+28:p.y+dy)-p.y);
      include(placePort(id,p,dx,y));
    }
    scopes.set(id,content);
    return content;
  }
  const content=walk(ground,0,0);
  const design={x:0,y:0,width:natural.width,height:natural.height};
  const bounds=union(design,content&&inflate(content,24));
  scopes.set(ground,bounds);
  return {...natural,coordinates,labels,nodes,scopes,positions,branchConflicts,branchCollision:[...branchConflicts.values()].some(Boolean),bounds,
    width:bounds.width,height:bounds.height,origin:{x:0,y:0}};
}

export function sceneFromLegacy(plan) {
  const {x,y}=plan.origin;
  return Object.fromEntries([
    ...[...plan.coordinates].map(([id,p])=>[id,{x:p.x-x,y:p.y-y}]),
    ...plan.nodes.map(n=>[n.id,{x:n.x-x,y:n.y-y,...(n.frame?{frame:shift(n.frame,-x,-y)}:{})}])
  ]);
}

export function translatedPlace(place, dx, dy) {
  return {...shift(place,dx,dy),...(place.frame?{frame:shift(place.frame,dx,dy)}:{}),
    ...(place.rooms?{rooms:Object.fromEntries(Object.entries(place.rooms).map(([id,box])=>[id,shift(box,dx,dy)]))}:{})};
}

export function resizedPlace(place, minimum, sides, dx, dy) {
  const {frame}=place;
  const x=sides.includes('w')?Math.min(minimum.x,frame.x+dx):frame.x;
  const y=sides.includes('n')?Math.min(minimum.y,frame.y+dy):frame.y;
  const e=sides.includes('e')?Math.max(right(minimum),right(frame)+dx):right(frame);
  const s=sides.includes('s')?Math.max(bottom(minimum),bottom(frame)+dy):bottom(frame);
  return {...place,frame:{x,y,width:e-x,height:s-y}};
}

// A fifth-edition save can already contain intersecting case branches. At
// first load only, separate the right subtree by the existing overlap.
export function migrateScene(state, natural, legacy) {
  let scene=placeScene(state,natural,sceneFromLegacy(legacy));
  const {board,available}=state;
  const inside=(scope,room)=>{
    for(let id=scope;id;id=board.scopes[id].parent) if(id===room) return true;
    return false;
  };
  for(const [owner] of scene.branchConflicts) {
    const distance=scene.branchConflicts.get(owner);
    if(!distance) continue;
    const branch=input(owner,2);
    const positions={...scene.positions};
    for(const [id,place] of Object.entries(positions)) {
      const scope=board.blocks[id]?.scope??available.get(id)?.scope;
      if(inside(scope,branch)) positions[id]=translatedPlace(place,distance,0);
    }
    const place=positions[owner];
    positions[owner]={...place,rooms:{...place.rooms,[branch]:shift(place.rooms[branch],distance,0)}};
    scene=placeScene(state,natural,positions);
  }
  return scene;
}

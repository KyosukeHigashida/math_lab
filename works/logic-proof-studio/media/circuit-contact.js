import { bottom, nodeBox, overlaps, placeScene, resizedPlace, right, terminalBox, translatedPlace } from './circuit-scene.js';

const epsilon = .0001;
const sweep = 6;
const branchGap = 6;
const far = (box,axis) => axis==='x'?right(box):bottom(box);

function inside(board, scope, room) {
  for(let at=scope;at;at=board.scopes[at]?.parent) if(at===room) return true;
  return false;
}

// A branch occupies its own ordered slot. All other exclusions compare
// neighbours of the same lexical parent. Containment is solved bottom-up by
// placeScene before each exclusion pass, so an enlarged frame is a collider.
function contactShapes(state, scene) {
  const groups = new Map(), byId = new Map();
  const insert = (scope, item) => {
    const group=groups.get(scope)??[];
    group.push(item);
    groups.set(scope,group);
    byId.set(item.id,item);
  };
  for(const node of scene.nodes) {
    insert(node.scope,{id:node.id,box:nodeBox(node),frame:Boolean(node.frame)});
    if(node.rooms.length===2) {
      for(const room of node.rooms) insert('branches/'+node.id,{
        id:'branch/'+room, room, owner:node.id, box:scene.scopes.get(room)
      });
    }
  }
  for(const [id, point] of scene.coordinates) {
    const port=state.available.get(id);
    // The output and input stems of a rule may touch their own engraving.
    // Local conclusions belong to their lexical room, with no stem exemption.
    const owner=state.board.scopes[id]?null:port.node;
    const label=scene.labels.get(id);
    insert(port.scope,{id,owner,point,label,direction:port.direction,box:terminalBox(point,label,port)});
  }
  return {groups, byId};
}

function stemTouches(node,terminal) {
  if(node.id!==terminal.owner||!terminal.point) return false;
  if(overlaps(node.box,terminal.label,epsilon)) return false;
  return terminal.direction==='in'?terminal.point.y<=node.box.y+epsilon:
    terminal.point.y>=bottom(node.box)-epsilon;
}

function collisions({groups}) {
  const pairs=[];
  for(const group of groups.values()) {
    if(group[0]?.room) {
      const [a,b]=group;
      if(right(a.box)+branchGap>b.box.x+epsilon) pairs.push({a,b,ordered:true});
      continue;
    }
    const ordered=group.toSorted((a,b)=>a.box.x-b.box.x);
    for(let i=0;i<ordered.length;i++) {
      const a=ordered[i];
      for(let j=i+1;j<ordered.length&&ordered[j].box.x<right(a.box)-epsilon;j++) {
        const b=ordered[j];
        if(!stemTouches(a,b)&&!stemTouches(b,a)&&overlaps(a.box,b.box,epsilon)) {
          pairs.push({a,b,ordered:false});
        }
      }
    }
  }
  return pairs;
}

export function sceneConflicts(state,scene) {
  return collisions(contactShapes(state,scene)).map(({a,b})=>[a.id,b.id]);
}

export function rigidMembers(state, ids) {
  const roots=new Set(ids);
  const hasOwner = scope => {
    for(let room=state.board.scopes[scope];room?.owner;room=state.board.scopes[room.parent]) {
      if(roots.has(room.owner)) return true;
    }
    return false;
  };
  const members=new Set(ids);
  for(const node of Object.values(state.board.blocks)) if(hasOwner(node.scope)) members.add(node.id);
  for(const [id, port] of state.available) {
    if(!id.includes('|')&&(members.has(port.node)||hasOwner(port.scope))) members.add(id);
  }
  return [...members];
}

function areaMembers(state, room) {
  return [
    ...Object.values(state.board.blocks).filter(node=>inside(state.board,node.scope,room)).map(node=>node.id),
    ...[...state.available].filter(([id,port])=>!id.includes('|')&&inside(state.board,port.scope,room)).map(([id])=>id)
  ];
}

function displace(places, members, axis, amount) {
  const dx=axis==='x'?amount:0, dy=axis==='y'?amount:0;
  for(const id of members) if(places[id]) places[id]=translatedPlace(places[id],dx,dy);
}

function motionMembers(state, item) {
  if(item.room) return areaMembers(state,item.room);
  return state.board.blocks[item.id]?rigidMembers(state,[item.id]):[item.id];
}

function shiftBody(places, item, members, axis, amount) {
  displace(places,members,axis,amount);
  if(item.room) {
    const owner=places[item.owner];
    const room=translatedPlace(owner.rooms[item.room],axis==='x'?amount:0,axis==='y'?amount:0);
    places[item.owner]={...owner,rooms:{...owner.rooms,[item.room]:room}};
  }
}

function separation(source, target, axis, sign, gap=0) {
  return sign>0?far(source.box,axis)-target.box[axis]+gap:
    source.box[axis]-far(target.box,axis)-gap;
}

// Resolve one signed displacement. Fronts can only advance along the
// chosen axis. Body footprints are regenerated from translations and edge
// growth, so an expanding ancestor participates in the same contact queue.
function propagate(state,natural,before,proposal,axis,sign,drivers) {
  let current=proposal;
  let shapes=contactShapes(state,current);
  let pairs=collisions(shapes);
  const contacts=[];
  if(!pairs.length) return {scene:current,contacts};
  const baseline=contactShapes(state,before).byId;
  const front=box=>sign>0?far(box,axis):-box[axis];
  const back=box=>sign>0?box[axis]:-far(box,axis);
  const advancing=item=>front(item.box)>front(baseline.get(item.id).box)+epsilon;
  // Geometry and a proof scope stay intact even when the contact belongs
  // to a terminal that must act independently of its owner.
  const groups=new Map();
  const members=item=>{
    if(!groups.has(item.id)) groups.set(item.id,motionMembers(state,item));
    return groups.get(item.id);
  };
  const limit=baseline.size*4+8;
  for(let i=0;i<limit;i++) {
    if(!pairs.length) return {scene:current,contacts};
    let next;
    for(const {a,b,ordered} of pairs) {
      if(ordered&&axis!=='x') continue;
      const oriented=ordered?(sign>0?[[a,b]]:[[b,a]]):[[a,b],[b,a]];
      oriented.sort(([a],[b])=>front(a.box)-front(b.box));
      for(const [source,target] of oriented) {
        if(!advancing(source)) continue;
        // Faces that were already past the target can slide tangentially.
        if(!ordered&&back(baseline.get(target.id).box)<front(baseline.get(source.id).box)-epsilon&&
            front(baseline.get(target.id).box)<front(baseline.get(source.id).box)-epsilon) continue;
        const group=members(target);
        const ownsSource=source.owner===target.id;
        // When the moving port meets its own body's face, carry the body
        // and its other members. This port is the contact driver for this
        // constraint, and its requested position has already been applied.
        const shifted=ownsSource?group.filter(id=>id!==source.id):group;
        if(shifted.some(id=>drivers.has(id))) continue;
        const gap=ordered?branchGap:0;
        const amount=separation(source,target,axis,sign,gap);
        const places={...current.positions};
        shiftBody(places,target,shifted,axis,amount);
        next=placeScene(state,natural,places);
        contacts.push({from:source.id,to:target.id,axis,amount});
        break;
      }
      if(next) break;
    }
    if(!next) return {scene:before,contacts:[],reason:'blocked-contact'};
    current=next;
    shapes=contactShapes(state,current);
    pairs=collisions(shapes);
  }
  return {scene:before,contacts:[],reason:'contact-limit'};
}

// The pointer and keyboard submit the same transaction. Rejecting one axis
// retains the last valid snapshot and leaves the other axis free to slide.
export function sweepScene(state,natural,initial,movers,dx,dy,resize) {
  let scene=initial,x=0,y=0;
  const drivers=new Set(movers),contacts=[],constraints=new Set();
  const steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/sweep));
  if(steps>240) constraints.add('sweep-limit');
  for(let i=0;i<Math.min(steps,240);i++) {
    for(const [axis,delta] of [['x',dx/steps],['y',dy/steps]]) {
      if(Math.abs(delta)<epsilon) continue;
      const move=amount=>{
        if(Math.abs(amount)<epsilon) return {scene,contacts:[],reason:'blocked-contact'};
        const places={...scene.positions};
        if(resize) {
          const id=movers[0],node=scene.nodes.find(node=>node.id===id);
          places[id]=resizedPlace(places[id],node.minimum,resize,axis==='x'?amount:0,axis==='y'?amount:0);
        } else displace(places,movers,axis,amount);
        return propagate(state,natural,scene,placeScene(state,natural,places),axis,Math.sign(amount),drivers);
      };
      let transaction=move(delta),amount=delta;
      if(transaction.reason) {
        constraints.add(transaction.reason);
        let low=0,high=1;
        for(let trial=0;trial<7;trial++) {
          const half=(low+high)/2, attempt=move(delta*half);
          if(attempt.reason) high=half;
          else {low=half;transaction=attempt;}
        }
        amount=delta*low;
      }
      scene=transaction.scene;
      contacts.push(...transaction.contacts);
      if(axis==='x') x+=amount;
      else y+=amount;
    }
  }
  return {scene,x,y,contacts,constraints:[...constraints]};
}

// A saved position or newly measured formula can require a small correction.
// Branch order is a structural constraint, independently of collision depth.
export function resolveScene(state,natural,initial) {
  const start=contactShapes(state,initial);
  if(!collisions(start).length) return {scene:initial,moved:[]};
  const rank=new Map();
  const body=item=>item.point&&item.owner?item.owner:item.id;
  for(const group of start.groups.values()) {
    const representatives=[...new Set(group.map(body))];
    representatives.sort((a,b)=>start.byId.get(a).box.x-start.byId.get(b).box.x||a.localeCompare(b));
    representatives.forEach((id,i)=>rank.set(id,i));
  }
  function repair(orderedOnly, limit) {
    let scene=initial;
    const moved=new Set();
    for(let i=0;i<limit;i++) {
      const [pair]=collisions(contactShapes(state,scene));
      if(!pair) return {scene,moved:[...moved]};
      const {a,b,ordered}=pair;
      let choices;
      if(ordered) choices=[[a,b,'x',1]];
      else if(b.owner===a.id) choices=[[a,b,'y',b.direction==='in'?-1:1]];
      else if(a.owner===b.id) choices=[[b,a,'y',a.direction==='in'?-1:1]];
      else if(orderedOnly) choices=[rank.get(body(a))<rank.get(body(b))?[a,b,'x',1]:[b,a,'x',1]];
      else {
        choices=[['x',1],['x',-1],['y',1],['y',-1]].map(([axis,sign])=>[a,b,axis,sign]);
        choices.sort(([a,b,x,s],[c,d,y,t])=>Math.abs(separation(a,b,x,s))-Math.abs(separation(c,d,y,t)));
      }
      const [source,target,axis,sign]=choices[0];
      const places={...scene.positions};
      const gap=ordered?branchGap:.01;
      const movedItem=orderedOnly&&axis==='x'&&!ordered?{...target,id:body(target)}:target;
      shiftBody(places,movedItem,motionMembers(state,movedItem),axis,separation(source,target,axis,sign,gap));
      moved.add(target.id);
      scene=placeScene(state,natural,places);
    }
    return null;
  }
  // Resolve a local overlap first. A stable left-to-right order prevents a
  // cycle between two expanding containers when the shortest move recurs.
  return repair(false,Math.min(72,start.byId.size*3))??
    repair(true,Math.min(1800,start.byId.size**2+20))??
    {scene:initial,moved:[],unresolved:true};
}

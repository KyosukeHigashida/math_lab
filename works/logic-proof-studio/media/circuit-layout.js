import { ground, goal, input, output } from './circuit.js';
import { signature } from './connection.js';

const spacing = 26;
const padding = 25;

// Pack each lexical region independently, then compose its coordinates with
// those of its owner. A dependency only raises the rows below that dependency.
export function layoutCircuit(state, measure, minimumWidth, minimumHeight = 360) {
  const { board, available } = state;
  const byScope = new Map(Object.keys(board.scopes).map(id => [id,[]]));
  for (const node of Object.values(board.blocks)) byScope.get(node.scope).push(node);
  const widest = ids => Math.max(48, ...ids.map(id=>measure(available.get(id))+20));
  const rowWidth = entries => entries.reduce((sum,item)=>sum+item.width,0) + Math.max(0,entries.length-1)*spacing;
  const terminalSize = ids => ids.map(id=>({id,width:Math.max(48,measure(available.get(id))+14)}));
  const rootRefs = board.context.map(item=>'h/'+item.id);

  function region(id) {
    const local = byScope.get(id);
    const entries = new Map(local.map(node=>[node.id,{ node, prerequisites:new Set() }]));
    const owner = port => {
      let node = port.node && board.blocks[port.node];
      while (node && node.scope !== id) node = board.blocks[board.scopes[node.scope].owner];
      return node?.id;
    };
    for (const [target,source] of Object.entries(board.edges)) {
      const from = owner(available.get(source));
      const to = owner(available.get(target));
      if (from && to && from!==to) entries.get(to)?.prerequisites.add(from);
    }
    const ranks = new Map();
    const rank = key => {
      if (!ranks.has(key)) ranks.set(key,Math.max(-1,...[...entries.get(key).prerequisites].map(rank))+1);
      return ranks.get(key);
    };
    const rows = [];
    for (const {node} of entries.values()) {
      const shape = signature(node.id,node.rule);
      const inputs = shape.inputs.flatMap((port,i)=>port.assumption?[]:[input(node.id,i)]);
      const children = shape.inputs.flatMap((port,i)=>port.assumption?[region(input(node.id,i))]:[]);
      const innerWidth = rowWidth(children);
      const innerHeight = Math.max(0,...children.map(child=>child.height));
      const regular = terminalSize(inputs);
      const head = inputs.length ? 53 : 24;
      const width=Math.max(widest([output(node.id)]),rowWidth(regular)+12,innerWidth+(children.length?44:0),58);
      const boxWidth=children.length?width-6:Math.max(45,rowWidth(regular)+12);
      const height = children.length ? head+innerHeight+53 : 104;
      (rows[rank(node.id)] ??= []).push({node,regular,children,width,height,head,boxWidth});
    }
    const refs = terminalSize(id===ground?rootRefs:[board.scopes[id].binder]);
    const target = id===ground?goal:id;
    const tail = available.has(target)? [target]:[];
    const width = Math.max(id===ground?minimumWidth:142, rowWidth(refs)+2*padding,widest(tail)+2*padding,
      ...rows.map(row=>rowWidth(row)+2*padding));
    const header = refs.length ? 71 : id===ground ? 24 : 49;
    const height = Math.max(id===ground?minimumHeight:140,header+rows.reduce((sum,row)=>sum+Math.max(...row.map(item=>item.height))+16,0)+53);
    return { id,refs,tail,rows,header,width,height };
  }

  const root = region(ground);
  const coordinates = new Map(), nodes = [], scopes = new Map();
  function distribute(entries, x, total, visit) {
    let left = x + (total-rowWidth(entries))/2;
    for (const item of entries) {
      visit(item,left);
      left += item.width+spacing;
    }
  }
  function place(region,x,y,height=region.height) {
    const {width,id,rows,refs,tail,header} = region;
    scopes.set(id,{x,y,width,height});
    distribute(refs,x,width,(ref,left)=>coordinates.set(ref.id,{x:left+ref.width/2,y:y+40}));
    for (const port of tail) coordinates.set(port,{x:x+width/2,y:y+height-42});
    let top = y+header;
    for (const row of rows) {
      distribute(row,x,width,(item,left)=>{
        const {node,regular,children,width,height,head,boxWidth} = item;
        const upper=top;
        const cx = left+width/2;
        const frame = children.length ? {x:left+3,y:upper+head-14,width:width-6,height:height-head+1} : null;
        const itemNode = { ...node,x:cx,y:upper+43,boxWidth, frame, rooms:children.map(child=>child.id) };
        nodes.push(itemNode);
        distribute(regular,left,width,(port,l)=>coordinates.set(port.id,{x:l+port.width/2,y:upper+9}));
        coordinates.set(output(node.id),{x:cx,y:upper+(frame?height-7:78)});
        const branchHeight = Math.max(0,...children.map(child=>child.height));
        distribute(children,left,width,(child,l)=>place(child,l,upper+head,branchHeight));
      });
      top += Math.max(...row.map(item=>item.height))+16;
    }
  }
  place(root,0,0);
  return { width:root.width,height:root.height,coordinates,nodes,scopes };
}

// Only topology-equivalent frames are interpolated. Resize the drawing to the
// destination once, then carry boundary rectangles and wire endpoints together.
export function interpolateCircuit(before, after, progress) {
  const mix = (a,b) => a+(b-a)*progress;
  const point = (a,b) => ({...b,x:mix(a.x,b.x),y:mix(a.y,b.y)});
  const box = (a,b) => ({...point(a,b),width:mix(a.width,b.width),height:mix(a.height,b.height)});
  const earlierNodes = new Map(before.nodes.map(node=>[node.id,node]));
  return {
    ...after,
    coordinates:new Map([...after.coordinates].map(([id,p])=>[id,point(before.coordinates.get(id),p)])),
    scopes:new Map([...after.scopes].map(([id,rect])=>[id,box(before.scopes.get(id),rect)])),
    nodes:after.nodes.map(node=>{
      const earlier=earlierNodes.get(node.id);
      return {...point(earlier,node),frame:node.frame ? box(earlier.frame,node.frame):null,handle:point(earlier.handle,node.handle)};
    })
  };
}
// A placement is the handle centre relative to the lexical region's origin.
// Bounds may grow in any direction, but growing a boundary never moves its origin.
export function placeCircuit(state, natural, placements, gutter = 28) {
  const coordinates=new Map(), scopes=new Map(), scopeOrigins=new Map(), positions={}, nodes=[];
  const {board,available}=state;
  const byScope=new Map(Object.keys(board.scopes).map(id=>[id,[]]));
  for(const node of natural.nodes) byScope.get(node.scope).push(node);
  const ports=new Map(Object.keys(board.scopes).map(id=>[id,[]]));
  for(const [id,p] of natural.coordinates) ports.get(available.get(id).scope).push([id,p]);
  const add=(p,dx,dy)=>({...p,x:p.x+dx,y:p.y+dy});
  const right=r=>r.x+r.width, bottom=r=>r.y+r.height;
  const union=(a,b,pad=0)=>{
    const x=Math.min(a.x,b.x-pad),y=Math.min(a.y,b.y-pad);
    return {x,y,width:Math.max(right(a),right(b)+pad)-x,height:Math.max(bottom(a),bottom(b)+pad)-y};
  };
  function walk(id,dx,dy) {
    const seed=natural.scopes.get(id);
    let bounds=add(seed,dx,dy);
    scopeOrigins.set(id,{x:bounds.x,y:bounds.y});
    let content=null;
    const shifts=new Map();
    const localNodes=byScope.get(id);
    const occupied=localNodes.flatMap(node=>placements[node.id]?[{...placements[node.id],width:node.frame?.width??node.boxWidth,height:node.frame?.height??56}]:[]);
    for(const node of localNodes) {
      const width=node.frame?.width??node.boxWidth,height=node.frame?.height??56;
      const estimate={x:node.x-seed.x,y:node.y-seed.y};
      let local=placements[node.id]??estimate;
      if(!placements[node.id]) {
        const free=p=>!occupied.some(other=>Math.abs(p.x-other.x)<(width+other.width)/2+15 &&
          p.y<other.y+other.height+14 && p.y+height+14>other.y);
        for(let i=0;!free(local);i++) {
          const lane=Math.floor(i/2)+1;
          local={x:estimate.x+(i%2?1:-1)*lane*(width+30),y:estimate.y};
        }
        occupied.push({...local,width,height});
      }
      positions[node.id]=local;
      const mx=dx+local.x-(node.x-seed.x),my=dy+local.y-(node.y-seed.y);
      const shifted={...add(node,mx,my),frame:node.frame&&add(node.frame,mx,my)};
      const baseOut=add(natural.coordinates.get(output(node.id)),mx,my);
      let outputPoint=baseOut;
      if(shifted.frame) {
        for(const room of node.rooms) shifted.frame=union(shifted.frame,walk(room,mx,my),13);
        const inset=local.resize??{};
        const minimum=shifted.frame;
        const left=Math.min(minimum.x,minimum.x+(inset.w??0));
        const top=Math.min(minimum.y,minimum.y+(inset.n??0));
        shifted.minimum=minimum;
        shifted.frame={x:left,y:top,width:right(minimum)+Math.max(0,inset.e??0)-left,
          height:bottom(minimum)+Math.max(0,inset.s??0)-top};
        outputPoint={x:shifted.frame.x+shifted.frame.width/2,y:Math.max(baseOut.y,bottom(shifted.frame)+12)};
      }
      // Retain the handle position when an enclosing rectangle grows.
      shifted.handle=node.frame ? add({x:node.frame.x+23,y:node.frame.y+19},mx,my) : {x:shifted.x,y:shifted.y};
      nodes.push(shifted);
      coordinates.set(output(node.id),outputPoint);
      shifts.set(node.id,[mx,my]);
      const footprint=shifted.frame
        ? union(shifted.frame,{x:outputPoint.x-36,y:outputPoint.y,width:72,height:22})
        : {x:shifted.x-node.boxWidth/2,y:shifted.y-42,width:node.boxWidth,height:108};
      content=content?union(content,footprint):footprint;
      bounds=union(bounds,footprint,14);
    }
    const target=id===ground?goal:id;
    for(const [key,p] of ports.get(id)) {
      if(coordinates.has(key)) continue;
      const port=available.get(key);
      if(port.binder && placements[key]) {
        const local=placements[key];
        positions[key]=local;
        const p={x:seed.x+dx+local.x,y:seed.y+dy+local.y};
        coordinates.set(key,p);
        bounds=union(bounds,{x:p.x-55,y:p.y-45,width:110,height:66},12);
      } else if(key===target && content && bottom(content)+29>p.y+dy) {
        const terminal=add(p,dx,bottom(content)+29-p.y);
        coordinates.set(key,terminal);
        bounds=union(bounds,{x:terminal.x-30,y:terminal.y,width:60,height:26},12);
      } else {
        coordinates.set(key,add(p,...(shifts.get(port.node)??[dx,dy])));
        if(port.binder) positions[key]={x:p.x-seed.x,y:p.y-seed.y};
      }
    }
    scopes.set(id,bounds);
    return bounds;
  }

  const bounds=walk(ground,0,0);
  const x=bounds.x<0 ? -bounds.x+gutter : 0, y=bounds.y<0 ? -bounds.y+gutter : 0;
  for(const [id,p] of coordinates) coordinates.set(id,add(p,x,y));
  for(const [id,box] of scopes) scopes.set(id,add(box,x,y));
  return {
    ...natural,coordinates,scopes,scopeOrigins,positions,origin:{x,y},
    width:Math.ceil(Math.max(natural.width,right(bounds)+x+(right(bounds)>natural.width?gutter:0))),
    height:Math.ceil(Math.max(natural.height,bottom(bounds)+y+(bottom(bounds)>natural.height?gutter:0))),
    nodes:nodes.map(node=>({...add(node,x,y),handle:add(node.handle,x,y),frame:node.frame&&add(node.frame,x,y)}))
  };
}

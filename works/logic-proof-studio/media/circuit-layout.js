import { ground, goal, input, output } from './circuit.js';
import { signature } from './connection.js';

const spacing = 26;
const padding = 25;

// Pack each lexical region independently, then compose its coordinates with
// those of its owner. A dependency only raises the rows below that dependency.
export function layoutCircuit(state, measure, minimumWidth, offsets) {
  const { board, available } = state;
  const byScope = new Map(Object.keys(board.scopes).map(id => [id,[]]));
  for (const node of Object.values(board.blocks)) byScope.get(node.scope).push(node);
  const widest = ids => Math.max(88, ...ids.map(id=>measure(available.get(id))+20));
  const rowWidth = entries => entries.reduce((sum,item)=>sum+item.width,0) + Math.max(0,entries.length-1)*spacing;
  const totalSlack = (width,scopeWidth,row) => row.length===1 ? Math.max(11,(scopeWidth-width)/2-padding) : 11;
  const terminalSize = ids => ids.map(id=>({id,width:Math.max(55,measure(available.get(id))+18)}));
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
      const width = Math.max(widest([output(node.id)]),rowWidth(regular)+16,innerWidth+(children.length?44:0),97);
      const shift=Math.max(0,Math.min(180,offsets[node.id]?.dy ?? 0));
      const height = (children.length ? head+innerHeight+53 : 104)+shift;
      (rows[rank(node.id)] ??= []).push({node,regular,children,width,height,head,shift});
    }
    const refs = terminalSize(id===ground?rootRefs:[board.scopes[id].binder]);
    const target = id===ground?goal:id;
    const tail = available.has(target)? [target]:[];
    const width = Math.max(id===ground?minimumWidth:142, rowWidth(refs)+2*padding,widest(tail)+2*padding,
      ...rows.map(row=>rowWidth(row)+2*padding));
    const header = refs.length ? 71 : id===ground ? 24 : 49;
    const height = Math.max(id===ground?360:140,header+rows.reduce((sum,row)=>sum+Math.max(...row.map(item=>item.height))+16,0)+53);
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
        const {node,regular,children,width,height,head,shift} = item;
        // User offsets are constrained to the allocated lane, so a moved box
        // cannot place its contents outside the lexical region that owns it.
        const offset = offsets[node.id] ?? {dx:0,dy:0};
        const slack=totalSlack(width,region.width,row);
        left += Math.max(-slack, Math.min(slack, offset.dx ?? 0));
        const upper = top + shift;
        const cx = left+width/2;
        const frame = children.length ? {x:left+3,y:upper+head-14,width:width-6,height:height-shift-head+1} : null;
        const itemNode = { ...node,x:cx,y:upper+43, frame, rooms:children.map(child=>child.id) };
        nodes.push(itemNode);
        distribute(regular,left,width,(port,l)=>coordinates.set(port.id,{x:l+port.width/2,y:upper+9}));
        coordinates.set(output(node.id),{x:cx,y:upper+height-shift-7});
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
      return {...point(earlier,node),frame:node.frame ? box(earlier.frame,node.frame):null};
    })
  };
}

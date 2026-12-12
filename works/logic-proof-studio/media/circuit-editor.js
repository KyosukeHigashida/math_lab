import { parse } from "../model.js";
import { addNode, circuit, input, output, removeNode, solveCircuit, terminals } from './circuit.js';
import { translatedPlace } from './circuit-scene.js';
import { concrete, detachPin, placeExpression, signature, specifiedSlots, substitute, variable } from './connection.js';

export function selectionRoots(board, ids) {
  const chosen=new Set(ids);
  return [...chosen].filter(id=>{
    const node=board.blocks[id];
    if(!node) return false;
    for(let scope=board.scopes[node.scope];scope?.owner;scope=board.scopes[scope.parent]) {
      if(chosen.has(scope.owner)) return false;
    }
    return true;
  });
}

export function selectionContents(board, ids) {
  const result=new Set(selectionRoots(board,ids));
  for(const node of Object.values(board.blocks)) {
    for(let scope=board.scopes[node.scope];scope?.owner;scope=board.scopes[scope.parent]) {
      if(result.has(scope.owner)) {result.add(node.id);break;}
    }
  }
  return result;
}

export function duplicateNodes(board, ids, positions, newPositions, offset={x:150,y:45}, world=false) {
  const originals=structuredClone(board);
  const chosen=selectionContents(originals,ids);
  const roots=new Set(selectionRoots(originals,ids));
  const nodes=new Map(), scopes=new Map(), ports=new Map();
  const substitutions=new Map();
  const bindings=solveCircuit(originals);
  function fresh(type) {
    if(type.meta) {
      if(!substitutions.has(type.meta)) substitutions.set(type.meta,'f'+board.next+++'/X');
      return {meta:substitutions.get(type.meta)};
    }
    return type.left?{op:type.op,left:fresh(type.left),right:fresh(type.right)}:{op:type.op};
  }
  for(const node of Object.values(originals.blocks)) {
    if(!chosen.has(node.id)) continue;
    const id=addNode(board,node.rule,scopes.get(node.scope)??node.scope);
    nodes.set(node.id,id);
    ports.set(output(node.id),output(id));
    signature(node.id,node.rule).inputs.forEach((socket,i)=>{
      const before=input(node.id,i),after=input(id,i);
      ports.set(before,after);
      if(socket.assumption) {
        scopes.set(before,after);
        ports.set(originals.scopes[before].binder,board.scopes[after].binder);
        if(positions[originals.scopes[before].binder]) newPositions[board.scopes[after].binder]=positions[originals.scopes[before].binder];
      }
    });
    if(positions[node.id]) {
      const delta=world||roots.has(node.id)?offset:{x:0,y:0};
      const copy=translatedPlace(positions[node.id],delta.x,delta.y);
      if(copy.rooms) copy.rooms=Object.fromEntries(Object.entries(copy.rooms).map(([room,box])=>[scopes.get(room),box]));
      newPositions[id]=copy;
    }
  }
  if(world) for(const [before,after] of ports) {
    if(positions[before]) newPositions[after]=translatedPlace(positions[before],offset.x,offset.y);
  }
  for(const [target,source] of Object.entries(originals.edges)) {
    if(!ports.has(target)) continue;
    const [scope,origin]=source.includes('|')?source.split('|'):[null,source];
    const mapped=ports.get(origin)??origin;
    board.edges[ports.get(target)]=scope?(scopes.get(scope)??scope)+'|'+mapped:mapped;
  }
  for(const [source,id] of nodes) {
    for(const key of specifiedSlots(originals,originals.blocks[source])) {
      const current=originals.pins[key];
      const instantiated=substitute(variable(key),bindings);
      if(current || concrete(instantiated)) board.pins[id+key.slice(source.length)]=fresh(current??instantiated);
    }
  }
  return [...roots].map(id=>nodes.get(id));
}

export function discard(board, nodes, expression) {
  for(const id of selectionRoots(board,nodes)) removeNode(board,id);
  if(!expression) return;
  if(expression.startsWith('pin:')) {
    const {scrap}=detachPin(board,expression.slice(4));
    board.scraps=board.scraps.filter(part=>part.id!==scrap);
  } else if(expression.startsWith('given:') && board.task==='free') {
    const id=expression.slice(6);
    board.context=board.context.filter(item=>item.id!==id);
    const available=terminals(board);
    for(const [target,source] of Object.entries(board.edges)) if(!available.has(source)) delete board.edges[target];
  } else if(expression.startsWith('scrap:')) {
    const [id,path]=expression.slice(6).split(':');
    if(path) {
      const {scrap}=placeExpression(board,expression,'tray');
      board.scraps=board.scraps.filter(part=>part.id!==scrap);
    } else board.scraps=board.scraps.filter(part=>part.id!==id);
  }
}

const validID=/^(?:n|f|given)[0-9]+$/;
const metaID=/^f[0-9]+\/X$/;
const atom=/^(?:[A-Z][A-Za-z0-9]{0,63}|⊥|⊤)$/;
function validType(type,metas=false,depth=0) {
  if(!type || typeof type!=='object' || depth>96) return false;
  if(metas && metaID.test(type.meta??'')) return true;
  if(atom.test(type.op??'')) return !type.left && !type.right;
  return ['∧','∨','→'].includes(type.op) && validType(type.left,metas,depth+1) && validType(type.right,metas,depth+1);
}
function check(ok) { if(!ok) throw new Error('保存データの形式が異なります。'); }

export function restoreWorkspace(data) {
  check([1,2].includes(data?.version) && data.board && data.places);
  const {board,places}=data;
  check(typeof board.task==='string' && typeof board.classical==='boolean' &&
    ['intro','implication','compound','free',...Array.from({length:11},(_,i)=>String(i)),...Object.keys(lessons)].includes(board.task));
  check(Number.isSafeInteger(board.next) && board.next>0);
  check(board.goal===null || validType(board.goal));
  check(Array.isArray(board.context) && board.context.length<=128 &&
    board.context.every(item=>/^given[0-9]+$/.test(item.id) && validType(item.type)) &&
    new Set(board.context.map(item=>item.id)).size===board.context.length);
  const starter=starterCircuit(board.task,board.classical);
  if(board.task!=='free') {
    const key=type=>type&&[type.op,key(type.left),key(type.right)];
    check(JSON.stringify(key(starter.goal))===JSON.stringify(key(board.goal)));
    check(JSON.stringify(starter.context.map(p=>[p.id,key(p.type)]))===JSON.stringify(board.context.map(p=>[p.id,key(p.type)])));
  }
  const clean={...starter,goal:board.goal,context:board.context};
  const list=Object.values(board.blocks);
  check(list.length<=1000);
  for(const node of list) {
    check(/^n[0-9]+$/.test(node.id) && Number(node.id.slice(1))<board.next &&
      !Object.hasOwn(clean.blocks,node.id) && Object.hasOwn(clean.scopes,node.scope));
    clean.next=Number(node.id.slice(1));
    addNode(clean,node.rule,node.scope);
  }
  clean.next=board.next;
  check(Array.isArray(board.scraps) && board.scraps.length<=1000);
  const scrapIDs=new Set();
  clean.scraps=board.scraps.map(({id,type})=>{
    check(/^f[0-9]+$/.test(id) && Number(id.slice(1))<board.next && !scrapIDs.has(id) && validType(type,true));
    scrapIDs.add(id);
    return {id,type};
  });
  for(const [key,type] of Object.entries(board.pins)) {
    const node=clean.blocks[key.split('/')[0]];
    check(node && specifiedSlots(clean,node).has(key) && validType(type,true));
    clean.pins[key]=type;
  }
  for(const [id,source] of Object.entries(board.edges)) {
    check(typeof source==='string' && /^(?:goal|n[0-9]+:[0-9]+)$/.test(id));
    clean.edges[id]=source;
  }
  for(const item of clean.context) check(validID.test(item.id) && Number(item.id.slice(5))<Math.max(clean.next,starter.context.length));
  const available=terminals(clean);
  const bindings=solveCircuit(clean,available);
  const safePlaces={};
  for(const [id,point] of Object.entries(places)) {
    if(data.version===2 && id.startsWith('gate|')) {
      const [,target,room]=id.split('|');
      check(clean.edges[target] && clean.scopes[room] && ['n','s','e','w'].includes(point.side) && point.t>=0 && point.t<=1);
      safePlaces[id]={side:point.side,t:point.t};
      continue;
    }
    const coordinate=n=>Number.isFinite(n) && Math.abs(n)<1e6;
    check((Object.hasOwn(clean.blocks,id) || (data.version===1?available.get(id)?.binder:available.has(id)&&!id.includes('|'))) &&
      [point.x,point.y].every(coordinate));
    if(data.version===2) {
      const {x,y,frame,rooms}=point;
      const box=rect=>{
        check(rect && [rect.x,rect.y,rect.width,rect.height].every(coordinate) && rect.width>0 && rect.height>0);
        return {x:rect.x,y:rect.y,width:rect.width,height:rect.height};
      };
      const safeRooms={};
      for(const [room,rect] of Object.entries(rooms??{})) {
        check(frame && clean.scopes[room]?.owner===id);
        safeRooms[room]=box(rect);
      }
      safePlaces[id]={x,y,...(frame?{frame:box(frame)}:{}),...(rooms?{rooms:safeRooms}:{})};
      if(frame) check(clean.blocks[id]);
      continue;
    }
    const resize={};
    for(const [side,value] of Object.entries(point.resize??{})) {
      check(['n','e','s','w'].includes(side) && Number.isFinite(value) && Math.abs(value)<1e6 && clean.blocks[id]);
      resize[side]=value;
    }
    safePlaces[id]={x:point.x,y:point.y,...(Object.keys(resize).length?{resize}:{})};
  }
  const geometryRepair=Array.isArray(data.geometryRepair)?
    data.geometryRepair.filter(id=>typeof id==='string'&&id.length<=40).slice(0,160):[];
  return {board:clean,available,bindings,places:safePlaces,geometryRepair,...(data.version===1?{legacyPlaces:true}:{})};
}

export const lessons={
  'lesson-id':{label:'恒等',goal:'A→A'},
  'lesson-pair':{label:'連言の導入',goal:'A∧B',given:['A','B'],rules:['andI']},
  'lesson-projection':{label:'連言の除去',goal:'A',given:['A∧B'],rules:['andL']},
  'lesson-branch':{label:'分岐',goal:'A∧A',given:['A'],rules:['andI']},
  'lesson-application':{label:'含意の適用',goal:'B',given:['A→B','A'],rules:['arrowE']},
  'lesson-enclosure':{label:'封入',goal:'A→(B→A)'},
  'lesson-cases':{label:'場合分け',goal:'B∨A',given:['A∨B']}
};

export function starterCircuit(example,classical) {
  const initial=circuit(example,classical);
  const lesson=lessons[example];
  if(!lesson) return initial;
  initial.goal=parse(lesson.goal);
  initial.context=(lesson.given??[]).map((text,i)=>({id:'given'+i,type:parse(text)}));
  return initial;
}

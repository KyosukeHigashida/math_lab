import { layoutCircuit, placeCircuit } from './circuit-layout.js';
import { placeScene, sceneFromLegacy } from './circuit-scene.js';
import { resolveScene } from './circuit-contact.js';

export const validGate=(id,board)=>{
  const [kind,target,scope]=id.split('|');
  return kind==='gate'&&Boolean(board.edges[target]&&board.scopes[scope]);
};

// History stores this snapshot. A scene is derived once per snapshot and is
// never serialized. Pointer previews may supply a previously solved scene.
export function geometrySnapshot(state, natural, requested, repaired=[], accepted, legacy=false) {
  const {available,board}=state;
  const gates=Object.fromEntries(Object.entries(requested).filter(([id])=>validGate(id,board)));
  const positions=Object.fromEntries(Object.entries(requested).filter(([id])=>
    board.blocks[id]||(available.has(id)&&!id.includes('|'))));
  const coordinates=legacy?sceneFromLegacy(placeCircuit(state,natural,positions)):positions;
  const raw=accepted??placeScene(state,natural,coordinates);
  const resolved=accepted?{scene:accepted,moved:[]}:resolveScene(state,natural,raw);
  if(resolved.unresolved) return null;
  return {places:{...resolved.scene.positions,...gates},
    repaired:[...new Set([...repaired,...resolved.moved])].slice(0,160), scene:resolved.scene};
}

export function measureLayout(state, measures, width, height) {
  return layoutCircuit(state,measures.port,width,height,measures.rule);
}

export function workspaceHistory() {
  let entries=[], cursor=0;
  return {
    current:()=>entries[cursor],
    previous:()=>entries[cursor-1],
    reset(entry) { entries=[entry];cursor=0; },
    append(entry) { entries.splice(++cursor,entries.length,entry); },
    move(direction) { cursor=Math.max(0,Math.min(entries.length-1,cursor+direction)); },
    atStart:()=>cursor===0,
    atEnd:()=>cursor===entries.length-1
  };
}

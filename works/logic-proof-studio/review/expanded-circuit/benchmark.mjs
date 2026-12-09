// Run from the repository root. The optional argument is the earlier checkout.
import { performance } from 'node:perf_hooks';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as current from '../../media/circuit.js';

function graph(api, depth) {
  return api.editCircuit(api.circuit(),board=>{
    let source='h/given0';
    for(let i=0;i<depth;i++) {
      const pair=api.addNode(board,'andI');
      const projection=api.addNode(board,'andL');
      api.wire(board,source,api.input(pair,0));
      api.wire(board,source,api.input(pair,1));
      api.wire(board,api.output(pair),api.input(projection,0));
      source=api.output(projection);
    }
    return source;
  });
}

function measure(api, depth, passes) {
  const state=graph(api,depth);
  const ids=[...state.available.values()].filter(port=>port.direction==='out').map(port=>port.id);
  const samples=[];
  for(let trial=0;trial<7;trial++) {
    const fresh=api.editCircuit(state.board,()=>{});
    const start=performance.now();
    for(let pass=0;pass<passes;pass++) for(const id of ids) api.derivation(fresh,id);
    samples.push(performance.now()-start);
  }
  const median=samples.sort((a,b)=>a-b)[Math.floor(samples.length/2)];
  return { depth,ports:ids.length,queries:ids.length*passes,medianMs:Number(median.toFixed(2)) };
}

for(const [depth,passes] of [[1,10],[10,24]]) {
  if (process.argv[2]) {
    const url=pathToFileURL(resolve(process.argv[2],'works/logic-proof-studio/media/circuit.js'));
    const earlier=await import(url);
    console.log('earlier',measure(earlier,depth,passes));
  }
  console.log('expanded',measure(current,depth,passes));
}

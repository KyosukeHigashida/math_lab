const assert=require('node:assert/strict'),make=require('./model.js');
const run=(s,n)=>{while(n--)s.step()};
for(let n=0;n<=250;n++){
 const s=make();s.press();run(s,n);s.lift();run(s,2000);
 assert.equal(s.latched,n>=156,'duration '+n);
 assert.equal(s.still,n<155);
 if(n===155){const v=[];for(let i=0;i<604;i++){s.step();v.push(+s.q)}assert.equal(v.slice(0,151).reduce((a,b)=>a+b),138);assert.deepEqual(v.slice(151),v.slice(0,-151))}
 s.clear();run(s,220);assert(s.still);
}
// Independent calculation on complete histories, no ring buffers.
let x=723;
const s=make(),input=[],flow=[];let pressure=0;
for(let t=0;t<20000;t++){
 x=(1664525*x+1013904223)>>>0;
 if(x%331===0)s.clear();else if(x%47===0)s.held?s.lift():s.press();
 input.push(s.held);
 const wet=Number(!!input[t-60])+2*Number(!!flow[t-145]);
 pressure=Math.max(0,Math.min(30,pressure+(wet?1:-1)));
 flow.push(!s.cut&&pressure>=24);
 s.step();assert.equal(s.source,wet);assert.equal(s.pressure,pressure);assert.equal(s.q,flow[t]);assert.equal(!!s.drop,!!flow[t-86]);
}
console.log('251 pulse widths, clear and 20000 delayed-state comparisons passed');
for(let n=154;n<=156;n++){
 const s=make(),edges=[];s.press();
 for(let t=0;t<1800;t++){
  if(t===n)s.lift();const was=s.q;s.step();if(was!==s.q)edges.push(t)
 }
 assert.deepEqual(edges.slice(0,7),n===154?[83,220,235,371,388,522,543]:n===155?[83,221,234,372,385,523,536]:[83,222,233,373,382,524,529]);
}

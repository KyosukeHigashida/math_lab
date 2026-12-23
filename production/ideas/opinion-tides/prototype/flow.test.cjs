// Exercise the real flow scheduler with a deterministic clock and a
// no-op Canvas. Visual smoke tests cover the separate rendering path.
const fs=require('node:fs'),assert=require('node:assert/strict');
const source=fs.readFileSync(__dirname+'/dist/view.js','utf8');
const scheduler=source.slice(source.indexOf('let stream=null'),source.indexOf('let traceCache'));
const run=Function('assert',`
let mode='wave',reduced=false,origin=null,phase={dragging:false},W=400,H=200,L=13,R=386,N=40,T=0,dpr=1;
let base={canvas:{width:W,height:H}};
const document={createElement(){return {getContext(){return {setTransform(){}}}}}};
const wave=()=>({});
`+scheduler+`
let seen=[];
paintStream=s=>seen.push(s);
function step(t){flowTime=t*transit;seen=[];currents();return seen}
const a=step(0)[0];
step(2);cutSupply();
assert.deepEqual(step(2.5),[a]);
cutSupply(); // another selection while the source is off
assert.deepEqual(step(2.95),[a]);
const b=step(3.04)[1];
assert(b&&b!==a);
step(3.08);cutSupply(); // new stream already visible, prior tail still present
assert.deepEqual(step(3.1),[a,b]);
assert.deepEqual(step(3.6),[b]);
const c=step(4.12)[1];assert(c);
assert.deepEqual(step(4.4),[c]);
mode='line';cutSupply();assert.deepEqual(step(5),[c]);assert.deepEqual(step(6),[]);
mode='wave';reduced=true;step(7);cutSupply();assert.equal(step(7.1).length,1);
`);
run(assert);
console.log('Flow handover tests passed');

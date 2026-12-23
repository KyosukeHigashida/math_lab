const fs=require('fs'),vm=require('vm'),assert=require('assert');
const context={console,assert,document:{getElementById(){return null}},window:{},Math};vm.createContext(context);
let code=fs.readFileSync('dist/memory.js','utf8').split("const nav=$('nav')")[0];
code+=`
function make(builder){const s=builder();for(const p of s.pipes){const pts=p.d.match(/-?\\d+(?:\\.\\d+)?/g).map(Number);let len=0;for(let i=2;i<pts.length;i+=2)len+=Math.hypot(pts[i]-pts[i-2],pts[i+1]-pts[i-1]);p.len=Math.max(10,len);}return s}
function run(s,sec){for(let i=0;i<Math.ceil(sec*100);i++)s.step(.01)}
let s=make(hold);run(s,3);assert(!s.model.out.out);s.model.go();run(s,9);console.log('hold',s.result,s.model.m);assert(s.model.out.out);assert(s.model.m.start===0);run(s,15);assert(s.model.out.out);s.model.reset();run(s,10);console.log('reset',s.result,s.model.m);assert(!s.model.out.out);s.model.go();run(s,10);assert(s.model.out.out);
s=make(nandLatch);run(s,3);assert.equal(s.result,'Q 0　Q̅ 1');s.model.pulse(0);run(s,13);console.log('nand',s.result);assert.equal(s.result,'Q 1　Q̅ 0');run(s,12);assert.equal(s.result,'Q 1　Q̅ 0');s.model.pulse(1);run(s,13);assert.equal(s.result,'Q 0　Q̅ 1');
s=make(reservoir);s.controls[0].fn();run(s,5);assert(s.model.t.v>.99);s.controls[1].fn();run(s,4);assert(s.model.readout.out);assert(s.model.t.v>.99);s.controls[2].fn();run(s,5);assert(s.model.t.v<.01);assert(!s.model.readout.out);
s=make(glyph);s.model.toggle(2);s.model.toggle(4);run(s,4);assert.equal(s.model.tanks.filter(t=>t.v>.99).length,2);s.model.toggle(2);run(s,3);assert.equal(s.model.tanks[2].v,0);assert(s.model.tanks[4].v>.99);s.controls[0].fn();run(s,3);assert(s.model.tanks.every(t=>t.v<.01));
s=make(records);s.controls[1].fn();s.controls[3].fn();s.controls[4].fn();run(s,5);assert(s.model.cells[3].v>.99);assert.equal(s.model.cells.filter(t=>t.v>0).length,1);s.controls[0].fn();s.controls[2].fn();s.controls[4].fn();run(s,5);assert(s.model.cells[0].v>.99);s.handlers.erase3();run(s,4);assert.equal(s.model.cells[3].v,0);assert(s.model.cells[0].v>.99);
s=make(()=>counter(false));for(let i=1;i<=9;i++){s.model.send();run(s,12);console.log('counter',i,s.result);assert.equal(s.model.stages.reduce((v,a,j)=>v+a.bit*(1<<j),0),i%8);assert(!s.model.busy());}
s=make(()=>counter(true));run(s,28);console.log('clock',s.result,s.model.m.count);assert(s.model.m.count>=3);
s=make(shift);s.model.m.input=0;s.model.feed();run(s,13);assert.deepEqual(s.model.tanks.map(t=>Math.round(t.v)),[0,1,0,1]);s.model.m.input=1;s.model.feed();run(s,13);assert.deepEqual(s.model.tanks.map(t=>Math.round(t.v)),[1,0,1,0]);
s=make(lock);run(s,3);assert(!s.model.last.out);s.model.m.v=[1,0,1,1];run(s,5);assert(s.model.last.out);s.model.m.v[2]=0;run(s,4);assert(!s.model.last.out);
console.log('All 9 mechanisms passed');
`;vm.runInContext(code,context);

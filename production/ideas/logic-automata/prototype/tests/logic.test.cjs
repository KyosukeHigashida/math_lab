const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const html=fs.readFileSync(path.resolve(__dirname,'../dist/index.html'),'utf8'),code=html.match(/<script>([\s\S]*)<\/script>/)[1];
const elements=new Map();const make=()=>({style:{},getAttribute(){return null},innerHTML:'',textContent:'',classList:{toggle(){},remove(){}},setAttribute(){},querySelectorAll(){return[]},onclick:null});const document={getElementById:id=>{if(!elements.has(id))elements.set(id,make());return elements.get(id)},body:make(),addEventListener(){}};const ctx={document,window:{innerWidth:1100},console,requestAnimationFrame(){return 1},cancelAnimationFrame(){}};vm.createContext(ctx);vm.runInContext(code,ctx);const api=ctx.window.LogicAutomata;let gates=0,networks=0,regressions=0,transitions=0;
const expected=(g,a,b)=>g==='AND'?a&b:g==='OR'?a|b:g==='NOT'?1-a:1-(a&b);
for(const m of ['air','water','relay','cmos','mech'])for(const g of ['AND','OR','NOT','NAND'])for(let a=0;a<2;a++)for(let b=0;b<2;b++){assert.equal(api.evaluate(m,g,a,b),expected(g,a,b));gates++;if(m==='cmos')continue;const model=api.physicalModel(g,a,b);assert.equal(model.out,expected(g,a,b));for(const p of model.paths){assert.equal(p.complete,p.valves.every(v=>v.on));for(const seg of p.segments){assert.equal(seg.flow,p.complete);if(seg.flow)assert(seg.supply&&seg.outlet&&seg.wet)}for(const v of p.valves){if(v.flow)assert(v.on&&v.wet&&p.complete);if(!v.on)assert(!v.wet&&!v.flow)}regressions++}const rendered=vm.runInContext(`renderGate('${m}','${g}',${a},${b})`,ctx);assert(!rendered.svg.includes('NaN'));assert(!rendered.svg.includes('Infinity'));for(let pa=0;pa<2;pa++)for(let pb=0;pb<2;pb++){const moved=vm.runInContext(`renderGate('${m}','${g}',${a},${b},{previousInputs:[${pa},${pb}]})`,ctx);assert.equal(moved.out,expected(g,a,b));assert(!moved.svg.includes('NaN'));transitions++}}
// Explicit counterexamples: open valve without water, stagnant wet dead-end, closed parallel branch.
let p=api.physicalModel('AND',0,1).paths[0];assert(p.valves[1].on&&!p.valves[1].wet&&!p.valves[1].flow);assert(p.segments[0].wet&&!p.segments[0].flow);
p=api.physicalModel('AND',1,0).paths[0];assert(p.valves[0].on&&p.valves[0].wet&&!p.valves[0].flow);assert(!p.segments[2].wet);
let branches=api.physicalModel('OR',1,0).paths;assert(branches[0].complete&&!branches[1].complete);assert(branches[1].segments[1].wet&&!branches[1].segments[1].flow);assert(!branches[1].valves[0].wet);
for(const m of ['air','water'])for(const g of ['AND','OR','NOT','NAND'])for(let a=0;a<2;a++)for(let b=0;b<2;b++){const r=vm.runInContext(`renderGate('${m}','${g}',${a},${b})`,ctx);if(!expected(g,a,b)){assert(!r.svg.includes('class="fluid-stream'),'zero output must not animate main flow');assert(!r.svg.includes('data-flow="1"'));}}
for(const g of ['NOT','AND','OR','XOR','半加算器','全加算器'])for(let a=0;a<2;a++)for(let b=0;b<2;b++)for(let c=0;c<2;c++){const o=api.evaluateNetwork(g,a,b,c);if(g==='半加算器'||g==='全加算器')assert.equal(a+b+(g==='全加算器'?c:0),2*o.C+o.S);else assert.equal(o.Y,g==='XOR'?a^b:expected(g,a,b));networks++}
console.log({gates,networks,branchCases:regressions,transitions,explicitFlowRegressions:3});
// Test a sequence of connected chambers independently of the truth-table evaluator.
let cascades=0;
for (const inverse of [false,true]) for(let mask=0;mask<8;mask++)for(let start=0;start<4;start++){
 const [a,b,c]=[mask&1,(mask>>1)&1,(mask>>2)&1],t={inverse,feeds:[a,b,c],pressure:[start&1,(start>>1)&1]};
 for(let tick=0;tick<400;tick++){
  const {aperture,flow}=ctx.advance(t,.02);
  assert(flow.every(q=>q>=0&&q<=1));
  assert.equal(flow[1],aperture[0]*b);assert.equal(flow[2],aperture[1]*c);
 }
 const {flow}=ctx.readTrain(t);assert.equal(flow[1],a&b);
 assert.equal(flow[2],c & ((a&b)^Number(inverse)));cascades++;
}
let train={feeds:[1,1,1],pressure:[0,0],inverse:false};
let onset=[0,0,0];
for(let i=1;i<=180;i++)ctx.advance(train,1/60).flow.forEach((q,k)=>{if(!onset[k]&&q>0)onset[k]=i});
assert(onset[0]<onset[1]&&onset[1]<onset[2]);
train.feeds[1]=0;
assert.deepEqual([...ctx.advance(train,.01).flow],[1,0,1]);
for(let i=0;i<220;i++)ctx.advance(train,.02);
assert.deepEqual([...ctx.readTrain(train).aperture],[1,0]);
for(const m of ['air','water'])for(const narrow of [false,true]){
 const svg=ctx.trainMachine(m,narrow);assert(!/NaN|undefined|Infinity/.test(svg));
 assert.equal((svg.match(/data-feed=/g)||[]).length,3);
 assert.equal((svg.match(/data-valve=/g)||[]).length,2);
 assert(svg.lastIndexOf('data-valve=')>svg.lastIndexOf('data-feed='));
}
console.log({cascades,onset});
// Follow the hydraulic mechanism through every change of the input pattern.
let hydraulic=0;
for (const full of [false,true]){
 const count=full?8:4, bits=n=>[(n>>1)&1,n&1,(n>>2)&1];
 for(let start=0;start<count;start++)for(let next=0;next<count;next++){
  const p=[0,0,0,0],pattern=bits(next),[a,b,c]=pattern;
  let v=api.waterStep(bits(start),p,full,2);
  assert(v.settled);
  for(let i=0;i<100;i++){
   v=api.waterStep(pattern,p,full,.02);
   for(const r of v.rows){
    assert(!(r.inner&&r.outer));
    assert(r.outer+r.inner<=r.head+1e-8);
   }
  }
  assert(v.settled);assert.equal(2*v.carry+v.sum,a+b+c);
  assert.equal(v.one.inner,a^b);assert.equal(v.one.outer,a&b);
  if(full){
   assert.equal(v.rows[2].head,v.one.inner);
   assert.equal(v.rows[3].pilot,v.one.inner);
   assert(!(v.one.outer&&v.two.outer));
  }
  hydraulic++;
 }

}
console.log({hydraulic});
let tests=0;
for(const mode of [0,1,4]){
 const all=api.liquidEngine(mode,true);
 assert(!/NaN|undefined|Infinity|linearGradient|class="turn"/.test(all.markup));
 assert.equal(all.handles.length,mode===4?8:mode===1?3:2);
 assert.equal(all.pumps.length,mode===4?5:2);
 assert.equal(all.moving.filter(m=>m.type==='piston').length,mode===4?16:mode===1?4:2);
 const inputs=mode===4?16:2;
 let m=api.liquidEngine(mode,false);
 for(let a=0;a<inputs;a++)for(let b=0;b<inputs;b++)for(let c=0;c<(mode===1?2:1);c++){
  let view;
  for(let j=0;j<800;j++){view=m.tick(.02,a,b,c);if(!view.busy)break}
  assert(!view.busy);assert.equal(view.value,a+b+c);
  if(mode===4)for(let j=0;j<4;j++){
    const mask=(2<<j)-1;
    assert.equal(m.stages[j].carry.v,Number((a&mask)+(b&mask)>mask))
  }
  tests++;
 }
}
const trial=api.liquidEngine(4,false),arrival=[];
for(let j=0;j<1200;j++){
 const v=trial.tick(.01,15,1,0);
 for(let i=0;i<4;i++){
   if(i>0&&trial.stages[i].two.valves[0].v>0)assert.equal(trial.stages[i-1].carry.v,1);
   if(trial.stages[i].carry.v===1&&arrival[i]===undefined)arrival[i]=j/100;
 }
 if(!v.busy){assert.equal(v.value,16);console.log({steps:j,arrival,tests});break}
}
assert.equal(arrival.length,4);for(let i=1;i<4;i++)assert(arrival[i]>arrival[i-1]);

// Closing the inlet sends both boundaries downstream, even for short pulses.
const pulse=ctx.stream(),json=v=>JSON.parse(JSON.stringify(v));
ctx.transport(pulse,true,.25);
ctx.transport(pulse,false,.125);
assert.deepEqual(json(pulse.spans),[[.125,.375]]);
ctx.transport(pulse,true,.125);
assert.deepEqual(json(pulse.spans),[[0,.125],[.25,.5]]);
ctx.transport(pulse,false,.5);
assert.deepEqual(json(pulse.spans),[[.5,.625],[.75,1]]);
assert.equal(pulse.v,1);
const attrs={},el={getAttribute:k=>attrs[k],setAttribute:(k,v)=>attrs[k]=String(v)};
ctx.paintWater(el,pulse);
assert.equal(attrs['stroke-dashoffset'],'-500');
assert.equal(attrs['stroke-dasharray'],'125 125 250 1100');
ctx.transport(pulse,false,.25);
assert.equal(pulse.v,.875);
ctx.transport(pulse,false,.25);
ctx.paintWater(el,pulse);
assert.equal(attrs.opacity,'0');
assert.equal(ctx.inTransit(pulse,false),false);
for(const mode of [0,1,4]){
 const model=api.liquidEngine(mode);
 assert(!/data-ball|data-knot|rivet|undefined|NaN/.test(model.markup));
 const tick=(x,delta=.01)=>model.tick(delta,mode===4?15*x:x,x,mode===1?x:0);
 for(let i=0;i<1500&&tick(1).busy;i++){}
 assert(!tick(1).busy);
 const initial=json(model.pipes.map(p=>p.spans));
 assert(tick(0,0).busy);
 assert.deepEqual(json(model.pipes.map(p=>p.spans)),initial);
 let t=0,order=[],view;
 const inlet=model.pipes[0],pilot=model.stages[0].one.pilots[1];
 for(;t<1500;t++){
  view=tick(0);
  for(const [i,p] of [inlet,pilot].entries())if(order[i]===undefined&&p.v===0)order[i]=t;
  if(!view.busy)break;
 }
 assert(order[0]<order[1]);
 assert(!view.busy&&view.value===0&&model.pipes.every(p=>!p.spans.length||p.blocked&&p.shut()&&!ctx.movingWater(p)));
 console.log({mode,settledAt:t/100,order});
}
const cascade={feeds:[1,1,1],pressure:[0,0],travel:[0,0,0,0,0],streams:Array.from({length:8},ctx.stream),inverse:false};
for(let i=0;i<900;i++)ctx.advance(cascade,.01);
assert.deepEqual(json(ctx.readTrain(cascade).flow),[1,1,1]);
cascade.feeds.fill(0);
assert.deepEqual(json(ctx.advance(cascade,.1).flow),[1,1,1]);
assert(cascade.streams[0].spans[0][0]>0);
for(let i=0;i<900;i++)ctx.advance(cascade,.01);
assert(cascade.streams.every(p=>!p.spans.length));
assert.deepEqual(json(ctx.readTrain(cascade).flow),[0,0,0]);

// A closed seat is a storage boundary, not an outlet.
const trapped=Object.assign(ctx.stream(),{blocked:true});
ctx.transport(trapped,true,1);
assert.equal(ctx.movingWater(trapped),false);
for(let i=0;i<60;i++)assert.equal(ctx.transport(trapped,false,.02),false);
assert.deepEqual(json(trapped.spans),[[0,1]]);
trapped.blocked=false;
ctx.transport(trapped,false,.25);
assert.equal(ctx.movingWater(trapped),true);
assert.deepEqual(json(trapped.spans),[[.25,1]]);
const slug=Object.assign(ctx.stream(),{blocked:true});
ctx.transport(slug,true,.125);
ctx.transport(slug,false,1);
assert.deepEqual(json(slug.spans),[[.875,1]]);
assert(!ctx.movingWater(slug));
// Branches have opposite behaviour despite both being full.
const forkModel=api.liquidEngine(0,false);
for(let i=0;i<500;i++)forkModel.tick(.01,1,0,0);
const forks=forkModel.pipes.filter(p=>p.shut&&p.v===1);
assert.equal(forks.filter(p=>p.blocked).length,1);
assert(forks.some(p=>ctx.movingWater(p)));
const still=forks.find(p=>p.blocked);
for(let i=0;i<500;i++)forkModel.tick(.01,0,0,0);
assert.deepEqual(json(still.spans),[[0,1]]);
assert(forkModel.pipes.every(p=>!ctx.movingWater(p)));
assert(forkModel.pipes.filter(p=>p.fall).every(p=>!p.fall.air.spans.length&&!p.fall.splash));
for(let i=0;i<500;i++)forkModel.tick(.01,0,1,0);
assert(!still.blocked&&!still.spans.length);
assert.equal(forkModel.tick(0,0,1,0).value,1);
// The head of a jet takes time to hit the tray. After cutoff, the detached
// tail falls in the same direction, and splash stops only after impact.
const jet=ctx.freeJet(0,0,35,4);
ctx.fallStep(jet,true,.06);assert(jet.air.v>0&&jet.air.v<1&&!jet.splash);
ctx.fallStep(jet,true,.20);assert.equal(jet.splash,1);
ctx.fallStep(jet,false,.10);assert(jet.air.spans[0][0]>0&&jet.splash===1);
ctx.fallStep(jet,false,.14);assert(!jet.air.spans.length&&jet.splash>0);
assert.equal(ctx.fallStep(jet,false,.3),false);
console.log('Flow, isolation, release and free discharge passed');

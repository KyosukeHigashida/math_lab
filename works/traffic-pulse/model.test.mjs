import test from 'node:test';import assert from 'node:assert/strict';import {step,initial,density,limitingFlow} from './model.js';
test('交通：全8セル配置の同時更新・保存、全密度の定常流量',()=>{
 for(let mask=0;mask<256;mask++){const row=Array.from({length:8},(_,i)=>(mask>>i)&1),r=step(row);assert.equal(density(r.row),density(row));assert(r.row.every(x=>x===0||x===1));assert.equal(r.moves,row.filter((v,i)=>v&&!row[(i+1)%8]).length);assert.deepEqual(r.row,row.map((v,i)=>v*row[(i+1)%8]+row[(i+7)%8]*(1-v)));}
 for(let count=0;count<=60;count++){let row=initial(count),r;for(let t=0;t<120;t++){r=step(row);row=r.row;}assert(Math.abs(r.moves/60-limitingFlow(count/60))<1e-12);assert.equal(row.reduce((a,b)=>a+b,0),count);}
});

test('individual car traces follow the forward rule, while jam tails can move back', async () => {
  const { carDestination, carTrail, jamTails } = await import('./model.js');
  const source = [0, 1, 0, 1, 1, 1, 0, 0];
  const current = step(source).row;
  assert.deepEqual(jamTails(source), [3]);
  assert.deepEqual(jamTails(current), [2]);
  for (const [index, car] of source.entries()) if (car) {
    const next = carDestination(source, index);
    assert(current[next]);
    assert.deepEqual(carTrail([current, source], next), [next, index]);
  }
  const wrap = [0, 0, 1, 1];
  assert.equal(carDestination(wrap, 3), 0);
  assert.deepEqual(carTrail([step(wrap).row, wrap], 0), [0, 3]);
  assert.deepEqual(jamTails([1, 1, 1, 1]), []);
});

test('a car selected in a historical snapshot follows its own route to the present', async () => {
  const { presentCar, carTrail, jamTails } = await import('./model.js');
  const older = [0, 1, 0, 1, 1, 1, 0, 0];
  const middle = step(older).row;
  const newest = step(middle).row;
  const history = [newest, middle, older];
  for (const old of [1, 3, 4, 5]) {
    const current = presentCar(history, 2, old);
    assert(newest[current]);
    assert.equal(carTrail(history, current).at(-1), old);
  }
  assert.equal(presentCar(history, 2, 2), null);
  assert.notEqual(presentCar(history, 2, jamTails(older)[0]), jamTails(middle)[0]);
});

import { startExperiment, experiments, advanceTraffic, congestion, continuingQueues, observations,
  appendRecord, HISTORY_LIMIT, editPosition, carInRecord, carTrack, localDensity, mod, brakeTrial, describeTraffic, queueTrend } from './model.js';

test('NaSch with V=1 and p=0 is the same as the independent Rule 184 equation',()=>{
  for(let mask=0;mask<256;mask++) {
    const row=Array.from({length:8},(_,i)=>(mask>>i)&1);
    const model=startExperiment({...experiments.free,count:0,maxSpeed:1},8);
    model.cars=row.flatMap((occupied,x)=>occupied?[{id:x+1,x,v:x%2}]:[]);
    const updated=advanceTraffic(model);
    assert.deepEqual(row.map((_,x)=>Number(updated.cars.some(car=>car.x===x))),step(row).row);
    assert.equal(updated.flow,step(row).moves/8);
  }
});

test('all presets preserve IDs, gaps, cyclic order and nonnegative speed, and record wrap',()=>{
  const cycle=ids=>{const i=ids.indexOf(Math.min(...ids));return ids.slice(i).concat(ids.slice(0,i));};
  let wraps=0;
  for (const options of Object.values(experiments)) {
    let state=startExperiment(options);
    const initial=cycle(state.cars.map(car=>car.id));
    for(let i=0;i<410;i++) {
      const before=state;
      state=advanceTraffic(before);
      assert.deepEqual(cycle(state.cars.map(car=>car.id)),initial);
      assert.equal(new Set(state.cars.map(car=>car.x)).size,options.count);
      for(const [j,car] of before.cars.entries()) {
        const move=state.moves.get(car.id), next=before.cars[(j+1)%before.cars.length];
        const gap=mod(next.x-car.x-1,before.length);
        assert(move.v>=0&&move.v<=state.maxSpeed&&move.v<=gap);
        assert.equal(move.from,car.x);
        assert.equal(move.to,mod(car.x+move.v,state.length));
        if(move.to<move.from) wraps++;
      }
    }
  }
  assert(wraps>0);
});

test('density reaches both endpoints exactly and preserves originals until movement',()=>{
  let state=startExperiment(experiments.free);
  const original=state.cars;
  state=advanceTraffic(state,[{kind:'density',count:60}]);
  assert.equal(state.cars.length,60);
  assert.equal(state.flow,0);
  assert.deepEqual(congestion(state).map(g=>[g.span,g.tail]),[[60,null]]);
  assert(original.every(car=>state.moves.get(car.id).from===car.x));
  state=advanceTraffic(state,[{kind:'density',count:0}]);
  assert.deepEqual(state.cars,[]);
  assert.equal(observations(state).speed,null);
  assert.equal(state.flow,0);
  state=advanceTraffic(state,[{kind:'density',count:60}]);
  assert(state.cars.every(car=>car.id>60));
});

test('seed is deterministic across playback schedules and probability changes',()=>{
  const run=seed=>{
    let state=startExperiment({...experiments.noise,seed});
    const history=[];
    for(let t=1;t<=45;t++){
      const events=t===12?[{kind:'probability',value:.32}]:t===31?[{kind:'probability',value:0}]:[];
      state=advanceTraffic(state,events);
      history.push(state);
    }
    return history;
  };
  assert.deepEqual(run(91),run(91));
  assert.notDeepEqual(run(91)[0].cars,run(12)[0].cars);
  assert.equal(run(91)[11].events[0].kind,'probability');
});

test('a queued brake starts on the next beat, lasts three, and can be released early',()=>{
  let state=startExperiment(experiments.free);
  state=advanceTraffic(state,[{kind:'brake',id:1}]);
  assert.deepEqual(state.holds,[{id:1,start:1,end:4}]);
  for(let i=1;i<=3;i++){
    assert.equal(state.tick,i);
    assert.equal(state.moves.get(1).v,0);
    state=advanceTraffic(state);
  }
  assert.deepEqual(state.holds,[]);
  assert.equal(state.events[0].kind,'release');
  assert.equal(state.moves.get(1).v,1);
  state=advanceTraffic(state,[{kind:'brake',id:1}]);
  state=advanceTraffic(state,[{kind:'release',id:1}]);
  assert.equal(state.moves.get(1).v,1);
  assert.equal(state.holds.length,0);
});

test('bounded history traces deleted cars up to the removal and edits preserve earlier beats',()=>{
  const history=[];
  let state=startExperiment(experiments.free);
  appendRecord(history,state);
  for(let t=1;t<=8;t++) {
    state=advanceTraffic(state);
    appendRecord(history,state);
  }
  const oldest=history[0], selected=carInRecord(oldest,0);
  state=editPosition(state,{id:selected.id,remove:true});
  appendRecord(history,state);
  assert.equal(history.length,9);
  assert.equal(history[0],oldest);
  assert.equal(carTrack(history,selected.id).findLast(point=>point!==null).tick,7);
  state=advanceTraffic(state,[{kind:'density',count:0}]);
  appendRecord(history,state);
  assert.equal(carTrack(history,selected.id).at(-1),null);
  for(let t=0;t<550;t++)appendRecord(history,state=advanceTraffic(state));
  assert.equal(history.length,HISTORY_LIMIT);
  assert.equal(history[0].state.tick,state.tick-HISTORY_LIMIT+1);
});

test('queue geometry wraps, measured density is separate, and merge/split stays discontinuous',()=>{
  const state={...startExperiment(experiments.free),cars:[{id:3,x:0,v:1},{id:4,x:4,v:2},{id:2,x:58,v:0}]};
  assert.deepEqual(congestion(state),[{tail:58,span:3,ids:[2,3]}]);
  assert.equal(localDensity(state)[0],2/5);
  const a={tail:0,ids:[1,2]}, b={tail:1,ids:[3,4]}, combined={tail:0,ids:[1,2,3,4]};
  assert.deepEqual(continuingQueues([a,b],[combined]),[]);
  assert.deepEqual(continuingQueues([combined],[a,b]),[]);
  assert.deepEqual(continuingQueues([a],[combined]),[[a,combined]]);
});

test('A and B: a three-beat brake creates distinct, transient waves at 12 and 15 cars',()=>{
  for(const [count,last,maxStopped,backsteps] of [[12,10,2,6],[15,17,3,13],[5,0,1,0]]) {
    let state=startExperiment({...experiments.free,count});
    const trial=brakeTrial(count);
    assert(state.cars.every(car=>car.v===3));
    assert.equal(trial.findLastIndex(row=>row.jamCount)+1,last);
    assert.equal(Math.max(...trial.map(row=>row.stopped)),maxStopped);
    let previous=[],backward=0;
    for(let i=0;i<24;i++){
      state=advanceTraffic(state,i===0?[{kind:'brake',id:1}]:[]);
      const next=congestion(state);
      backward+=continuingQueues(previous,next).filter(([a,b])=>mod(b.tail-a.tail+30,60)-30<0).length;
      previous=next;
    }
    assert.equal(backward,backsteps);
    assert.deepEqual(previous,[]);
  }
});

test('C: seeded backwards waves and measured recovery after reducing density',()=>{
  let state=startExperiment(experiments.noise), control=state, previous=[], backward=0;
  for(let time=1;time<=70;time++){
    state=advanceTraffic(state,time===35?[{kind:'density',count:10}]:[]);
    control=advanceTraffic(control);
    const next=congestion(state);
    if(time<35) backward+=continuingQueues(previous,next).filter(([a,b])=>mod(b.tail-a.tail+30,60)-30<0).length;
    if(time===34) assert.deepEqual([observations(state).stopped,observations(state).jamCars],[6,10]);
    if(time>=35) assert.equal(next.length,0);
    if([35,43,70].includes(time)) assert(observations(control).jamCars>=10);
    previous=next;
  }
  assert(backward>10);
});

test('the displayed phase follows the current beat independently of the four-beat queue trend',()=>{
  const records=[];
  let state=startExperiment();
  appendRecord(records,state);
  assert.equal(describeTraffic(records),'自由走行');
  for (let beat=1;beat<=11;beat++) {
    state=advanceTraffic(state,beat===1?[{kind:'brake',id:1}]:[]);
    appendRecord(records,state);
    assert.equal(describeTraffic(records),beat>=2 && beat<=10?'混雑あり':'車列なし');
    if (beat<3) assert.equal(queueTrend(records),'観察中');
    if (beat===3) assert.equal(queueTrend(records),'拡大傾向');
    if (beat===11) assert.equal(queueTrend(records),'縮小傾向');
  }
  for (const [count,label] of [[0,'車なし'],[60,'全面停止']]) {
    const history=[];
    appendRecord(history,startExperiment({...experiments.free,count}));
    assert.equal(describeTraffic(history),label);
  }
});

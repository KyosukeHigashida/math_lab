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

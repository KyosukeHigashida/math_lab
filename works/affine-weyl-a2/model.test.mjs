import assert from 'node:assert/strict';
import test from 'node:test';
import { origin, reflect, key, walk, wallCounts, galleryLength, orientation, shortestWord, trace } from './model.js';

test('A2 mirrors fix their labelled edge, preserve the unit sides and invert twice', () => {
  for (const tile of [origin, walk([0,1,2,0,2,1]), walk([2,0,2,1,0])]) {
    for (let side=0;side<3;side++) {
      const next=reflect(tile,side);
      assert.deepEqual(reflect(next,side),tile);
      assert.equal(orientation(next),-orientation(tile));
      for(let v=0;v<3;v++) {
        if(v!==side) assert.deepEqual(next[v],tile[v]);
        for (const coordinate of next[v]) assert(Number.isInteger(coordinate));
        const [u, w]=next[v].map((coordinate,axis)=>coordinate-next[(v+1)%3][axis]);
        assert.equal(u*u+u*w+w*w,1);
      }
    }
  }
});

test('Every pair of the three transported mirrors satisfies the braid', () => {
  for (const start of [origin,walk([0,2,1,0]),walk([1,0,2,0,1,2,0])]) {
    for(let a=0;a<3;a++)for(let b=a+1;b<3;b++) {
      const first=walk([a,b,a],start), second=walk([b,a,b],start);
      assert.deepEqual(first,second);
    }
  }
});

test('Wall length agrees with independent breadth-first gallery search, including revisits', () => {
  const start={tile:origin,depth:0};
  const queue=[start], found=new Map([[key(origin),start]]);
  let checkedRepeated=0;
  for(let i=0;i<queue.length;i++) {
    const {tile,depth}=queue[i];
    assert.equal(galleryLength(tile),depth);
    const witness=shortestWord(tile);
    assert.equal(witness.length,depth);
    const traced=trace(witness);
    assert.deepEqual(traced.at(-1),tile);
    assert.deepEqual(traced.map(galleryLength),Array.from({length:depth+1},(_,k)=>k));
    if(depth===12) continue;
    for(let side=0;side<3;side++) {
      const next=reflect(tile,side), id=key(next), earlier=found.get(id);
      if(earlier) {
        assert.deepEqual(earlier.tile,next,'the same alcove must have the same labelled vertices');
        checkedRepeated++;
      } else {
        const entry={tile:next,depth:depth+1};
        queue.push(entry);
        found.set(id,entry);
      }
    }
  }
  assert(found.size>200);
  assert(checkedRepeated>200);
  assert.deepEqual(wallCounts(walk([0,0,1,1,2,2])),[0,0,0]);
  assert.equal(galleryLength(walk([2,2,1])),1);
});

test('A saved braid stays intact when an independent walk is rewound and branched', () => {
  const a=trace([0,1,0]);
  const b=trace([1,0,1]);
  assert.deepEqual(a.at(-1),b.at(-1));
  assert.notDeepEqual(a[1],b[1]);
  const branch=[...b.slice(0,3),reflect(b[2],0)];
  assert.deepEqual(branch.at(-1),b[1]);
  assert.equal(galleryLength(a.at(-1)),3);
  assert.deepEqual(a,trace([0,1,0]));
});

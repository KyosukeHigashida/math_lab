import assert from 'node:assert/strict';
import { test } from 'node:test';
import { center, createModel, edge, key, orientation, seededRandom, sides } from './model.js';

const alternation = (i,j,n) => Array.from({length:n},(_,k)=>k%2 ? j : i);
const pairs = [[0,1],[0,2],[1,2]];
const anglesByType = { A2:[3,3,3], B2:[2,4,4], G2:[2,6,3] };
const frozenOrigin = model => structuredClone(model.origin);

for (const [type,angles] of Object.entries(anglesByType)) {
  const model = createModel(type);
  const origin = frozenOrigin(model);
  const home = model.shells(origin,20);
  const dot = (a,b) => a.reduce((sum,n,i)=>sum+n*b[i],0);
  const minus = (a,b) => a.map((n,i)=>n-b[i]);

  test(`${type}: actual Euclidean reflections fix the typed wall`,()=>{
    for (const tile of home.slice(0,8).flat()) for (const side of sides) {
      const next=model.reflect(tile,side);
      assert(next.flat().every(Number.isInteger));
      assert.deepEqual(edge(next,side),edge(tile,side));
      assert.deepEqual(model.reflect(next,side),tile);
      assert.notEqual(orientation(next),orientation(tile));
      const [p,q]=edge(tile,side).map(model.plane);
      const [a,b]=[tile[side],next[side]].map(model.plane);
      const midpoint=a.map((n,i)=>(n+b[i])/2);
      const d=minus(q,p);
      assert(Math.abs(dot(minus(a,b),d))<1e-10,'normal displacement');
      assert(Math.abs(d[0]*(midpoint[1]-p[1])-d[1]*(midpoint[0]-p[0]))<1e-10,'midpoint on the wall');
    }
  });
  test(`${type}: Coxeter relations and the exact number of alcoves around each typed vertex`,()=>{
    for (const start of [origin,...home[4].slice(0,3)]) for (const [i,j] of pairs) {
      const vertex=3-i-j;
      const m=model.coxeter[i][j];
      assert.equal(m,angles[vertex]);
      const a=model.walk(alternation(i,j,m),start), b=model.walk(alternation(j,i,m),start);
      assert.deepEqual(a,b,'same endpoint, typed vertices and motif');
      const circle=[start];
      for(const side of alternation(i,j,2*m)) circle.push(model.reflect(circle.at(-1),side));
      assert.equal(new Set(circle.slice(0,-1).map(key)).size,2*m);
      assert(circle.every(tile=>key([tile[vertex]])===key([start[vertex]])));
      assert.deepEqual(circle.at(-1),start);
    }
  });
  test(`${type}: separating affine walls match BFS from several starting alcoves`,()=>{
    for (const start of [origin,...home[4].slice(0,4),home[9].at(-1)]) {
      model.shells(start,14).forEach((shell,distance)=>{
        for (const end of shell) {
          const walls = model.separatingWalls(start,end);
          assert.equal(model.distance(start,end),distance);
          assert.equal(model.distance(end,start),distance);
          assert.equal(walls.length,distance);
          const [p,q]=[center(start),center(end)];
          for(const [a,b,c] of walls) {
            assert((p[0]*a+p[1]*b-c)*(q[0]*a+q[1]*b-c)<0);
          }
        }
      });
    }
  });
  test(`${type}: goal distance shells, seeded randomness and decreasing shortest routes`,()=>{
    const start=home[4][1], range=[5,11];
    const targets=Array.from({length:12},(_,seed)=>model.chooseTarget(start,range,seededRandom(seed)));
    assert(new Set(targets.map(key)).size>3);
    for (const [seed,end] of targets.entries()) {
      assert.deepEqual(model.chooseTarget(start,range,seededRandom(seed)),end);
      const initial=model.distance(start,end);
      assert(initial>=range[0] && initial<=range[1]);
      const {path,word}=model.shortestRoute(start,end,seededRandom(seed));
      assert.equal(word.length,initial);
      assert.deepEqual(model.walk(word,start),end);
      for (const [i,tile] of path.entries()) assert.equal(model.distance(tile,end),initial-i);
    }
    const m=model.coxeter[0][1];
    const braided=model.walk(alternation(0,1,m),start);
    const words=Array.from({length:20},(_,i)=>model.shortestRoute(start,braided,seededRandom(i)).word.join(''));
    assert(words.includes(alternation(0,1,m).join('')));
    assert(words.includes(alternation(1,0,m).join('')));
  });
  test(`${type}: frontier methods fill the same balls with unique reflected children and reproducible order`,()=>{
    const balls=model.shells(origin,100);
    function grow(method,seed) {
      const grown=new Set([key(origin)]), history=[];
      const frontier=model.growth(seededRandom(seed),method);
      for(const radius of [2,4,8,13,18,60,100]) {
        let last=0;
        for(let event; (event=frontier.next(radius));) {
          const {parent,tile,side}=event, id=key(tile);
          assert(grown.has(key(parent)));
          assert(!grown.has(id));
          assert.deepEqual(model.reflect(parent,side),tile);
          const distance=model.distance(tile);
          assert(distance<=radius);
          if (method==='ripple') assert(distance>=last);
          last=distance;
          history.push(id);
          grown.add(id);
        }
        assert.deepEqual(grown,new Set(balls.slice(0,radius+1).flat().map(key)));
      }
      return history;
    }
    for (const method of ['frontier','ripple','branch']) {
      const sequence=grow(method,173);
      assert.deepEqual(grow(method,173),sequence);
      assert.notDeepEqual(grow(method,31),sequence);
    }
  });
}

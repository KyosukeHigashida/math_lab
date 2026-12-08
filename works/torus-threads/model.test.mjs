import { flatThread } from './model.js';
import test from 'node:test';import assert from 'node:assert/strict';import {winding,point,TAU} from './model.js';
const close=(a,b)=>assert(Math.abs(a-b)<1e-8);
test('all winding pairs: primitive closed components on the torus',()=>{for(let p=1;p<=8;p++)for(let q=1;q<=8;q++){const w=winding(p,q);assert.equal(w.count*w.longitude,p);assert.equal(w.count*w.meridian,q);for(let k=0;k<w.count;k++){const a=point(p,q,k,0),b=point(p,q,k,TAU);for(const axis of ['x','y','z'])close(a[axis],b[axis]);for(let j=0;j<31;j++){const v=point(p,q,k,j*.71);close((Math.hypot(v.x,v.y)-2)**2+v.z**2,.72**2);close(w.meridian*v.u-w.longitude*v.v,-TAU*k/w.count);}}}});
test('components distinguished by level, minimal winding and known links',()=>{for(let p=1;p<=8;p++)for(let q=1;q<=8;q++){const w=winding(p,q);for(let i=2;i<=8;i++)assert(w.longitude%i!==0||w.meridian%i!==0);const levels=Array.from({length:w.count},(_,k)=>{const s=point(p,q,k,.567);return ((w.meridian*s.u-w.longitude*s.v)%TAU+TAU)%TAU;});for(let i=0;i<levels.length;i++)for(let j=i+1;j<levels.length;j++)assert(Math.abs(levels[i]-levels[j])>1e-7);}assert.equal(winding(2,3).count,1);assert.equal(winding(2,4).count,2);assert.equal(winding(3,6).count,3);});


test('flat square pieces preserve winding and connect on the identified boundaries', () => {
  const near = (a,b) => assert(Math.abs(a-b)<1e-10);
  for(let p=1;p<=8;p++)for(let q=1;q<=8;q++){
    const w = winding(p,q);
    for(let k=0;k<w.count;k++){
      const path=flatThread(p,q,k);
      near(path[0].start,0);near(path.at(-1).end,1);
      let dx=0,dy=0;
      for(let i=0;i<path.length;i++){
        const {a,b}=path[i], next=path[(i+1)%path.length];
        assert([...a,...b].every(x=>x>=-1e-10&&x<=1+1e-10));
        b.forEach((x,j)=>near(x-next.a[j],Math.round(x-next.a[j])));
        dx+=b[0]-a[0];dy+=b[1]-a[1];
      }
      near(dx,w.longitude);near(dy,w.meridian);
    }
  }
});


test('Seam representatives identify the same point on the torus',async()=>{
  const {threadSeams,flatThread,point,TAU}=await import('./model.js');
  const surface=([u,v])=>[(2+.72*Math.cos(v*TAU))*Math.cos(u*TAU),
    (2+.72*Math.cos(v*TAU))*Math.sin(u*TAU), .72*Math.sin(v*TAU)];
  for(let p=1;p<=8;p++) for(let q=1;q<=8;q++){
    for(let k=0;k<winding(p,q).count;k++){
      const seams=threadSeams(flatThread(p,q,k));
      assert(seams.length>0);
      for(const {phase,from,to,axes} of seams){
        assert(axes.length>0);
        const {x,y,z}=point(p,q,k,TAU*phase);
        for(const endpoint of [from,to]){
          assert(surface(endpoint).every((value,i)=>Math.abs(value-[x,y,z][i])<1e-10));
        }
      }
    }
  }
});

test('The torus surface occludes the farther point of the same projection', async () => {
  const {project,torusSurface,visibleOnTorus}=await import('./model.js');
  const depth=torusSurface(0,0);
  const near=project({x:0,y:2.72,z:0},0,0);
  const far=project({x:0,y:-2.72,z:0},0,0);
  assert.equal(near.x,far.x);
  assert.equal(near.y,far.y);
  assert(visibleOnTorus(depth,near));
  assert(!visibleOnTorus(depth,far));
  const overhead=torusSurface(Math.PI/2,0);
  assert.equal(overhead.depth[(270/2)*300+300/2],-Infinity,'The centre hole must stay empty');
});

// Discrete detours fade together at their common endpoints. Geometry stays
// deterministic; this display state is absent from hit tests and exports.
import {distance,mixPoint} from './circuit-curve.js';

function samples(points) {
  const lengths=[0];
  for(let i=1;i<points.length;i++) lengths.push(lengths[i-1]+distance(points[i-1],points[i]));
  let index=1;
  return [.25,.5,.75].map(ratio=>{
    const target=ratio*lengths.at(-1);
    while(index<lengths.length-1&&lengths[index]<target) index++;
    const delta=lengths[index]-lengths[index-1];
    return delta?mixPoint(points[index-1],points[index],(target-lengths[index-1])/delta):points[0];
  });
}

function needsFade(previous,next,scale) {
  const upcoming=samples(next.points);
  return samples(previous.points).some((p,i)=>distance(p,upcoming[i])*scale>18);
}

export function routeMotion(surface) {
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const displayed=new Map(), trails=new Map();

  function finish(id) {
    const trail=trails.get(id);
    if(!trail) return;
    trail.element.remove();
    trail.enter.cancel();
    trails.delete(id);
  }

  function moveTrail(trail,start,end) {
    const a=trail.start,b=trail.end;
    const u=b.x-a.x,v=b.y-a.y,L=u*u+v*v;
    if(L<4) return false;
    const dx=end.x-start.x,dy=end.y-start.y;
    const c=(dx*u+dy*v)/L,s=(dy*u-dx*v)/L;
    if(c*c+s*s<.15||c*c+s*s>5) return false;
    const x=start.x-c*a.x+s*a.y,y=start.y-s*a.x-c*a.y;
    trail.element.setAttribute('transform',`matrix(${c} ${s} ${-s} ${c} ${x} ${y})`);
    return true;
  }

  return {
    display(id,element,route,start,end,moving,scale) {
      const prior=displayed.get(id);
      displayed.set(id,{start,end,route});
      if(reduced.matches) {finish(id);return;}
      const activeBefore=trails.get(id);
      const origin=activeBefore&&activeBefore.enter.effect.getComputedTiming().progress<.5?activeBefore:prior;
      if(moving&&origin&&prior.route.variant!==route.variant&&origin.route.variant!==route.variant&&
          needsFade(origin.route,route,scale)) {
        finish(id);
        const ghost=element.cloneNode(false);
        for(const key of ghost.getAttributeNames()) if(key!=='class') ghost.removeAttribute(key);
        ghost.dataset.routeTrail='';
        ghost.setAttribute('aria-hidden','true');
        ghost.style.pointerEvents='none';
        ghost.setAttribute('d',origin.route.d);
        if(element.dataset.verified==='false') ghost.dataset.verified='false';
        if(element.dataset.route==='true') ghost.dataset.route='true';
        const trail={element:ghost,start:origin.start,end:origin.end,route:origin.route};
        if(moveTrail(trail,start,end)) {
          surface.insertBefore(ghost,element);
          const timing={duration:150,easing:'ease-in-out'};
          const clock=document.timeline.currentTime;
          trail.enter=element.animate([{opacity:0},{opacity:1}],timing);
          const exit=ghost.animate([{opacity:1},{opacity:0}],timing);
          trail.enter.startTime=exit.startTime=clock;
          trails.set(id,trail);
          exit.onfinish=()=>{if(trails.get(id)===trail) finish(id);};
        }
      }
      const active=trails.get(id);
      if(active&&!moveTrail(active,start,end)) finish(id);
    },
    prune(ids) {
      for(const id of displayed.keys()) if(!ids.has(id)) {
        displayed.delete(id);
        finish(id);
      }
    }
  };
}

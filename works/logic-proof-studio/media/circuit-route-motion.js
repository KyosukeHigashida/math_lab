// A change of obstacle side is discrete. Keep a brief, endpoint-aligned
// impression of the previous stroke while the new route is already in use.
// This paint-only state is absent from hit tests, exports and undo entries.
export function routeMotion(surface) {
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const displayed=new Map(), trails=new Map();

  function finish(id) {
    trails.get(id)?.element.remove();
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
    display(id,element,route,start,end,moving) {
      const prior=displayed.get(id);
      displayed.set(id,{start,end,route});
      if(reduced.matches) {finish(id);return;}
      if(moving&&prior&&prior.route.variant!==route.variant) {
        finish(id);
        const ghost=element.cloneNode(false);
        for(const key of ghost.getAttributeNames()) if(key!=='class') ghost.removeAttribute(key);
        ghost.dataset.routeTrail='';
        ghost.setAttribute('aria-hidden','true');
        ghost.style.pointerEvents='none';
        ghost.setAttribute('d',prior.route.d);
        if(element.dataset.verified==='false') ghost.dataset.verified='false';
        const trail={element:ghost,start:prior.start,end:prior.end};
        if(moveTrail(trail,start,end)) {
          trails.set(id,trail);
          surface.insertBefore(ghost,element);
          ghost.animate([{opacity:.42},{opacity:0}],{duration:105,easing:'ease-out'}).onfinish=()=>{
            if(trails.get(id)===trail) finish(id);
          };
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

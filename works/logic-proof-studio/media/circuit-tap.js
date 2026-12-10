export const doubleInterval = 310;

// The caller owns visual/transaction state. The recognizer only decides
// whether a later activation continues the same spatial gesture.
export function tapSequence() {
  let previous;
  let pending;
  function clear() {
    clearTimeout(pending);
    pending=undefined;
    previous=undefined;
  }
  function tap(key, event, handlers, waitForPair=false) {
    if(!event.detail) {
      clear();
      handlers.single();
      return;
    }
    const next={key,x:event.clientX,y:event.clientY,time:event.timeStamp};
    const near=event.pointerType==='touch'?24:14;
    const double=previous?.key===key && next.time-previous.time<=doubleInterval &&
      Math.hypot(previous.x-next.x,previous.y-next.y)<=near;
    clear();
    if(double) {
      handlers.double();
      return;
    }
    previous=next;
    if(waitForPair) pending=setTimeout(()=>{pending=undefined; handlers.single();},doubleInterval+12);
    else handlers.single();
  }
  return {tap,clear};
}

function segmentDistance(p,a,b) {
  const dx=b.x-a.x,dy=b.y-a.y;
  const length=dx*dx+dy*dy;
  const t=length?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/length)):0;
  return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);
}

export function wireAt(routes,p,zoom,touch) {
  const radius=touch?17:11;
  const candidates=[];
  for(const route of routes) {
    const distance=Math.min(...route.points.slice(1).map((end,i)=>segmentDistance(p,route.points[i],end)))*zoom;
    if(distance<=radius) candidates.push({route,distance});
  }
  candidates.sort((a,b)=>a.distance-b.distance);
  const [first,second]=candidates;
  if(!first) return null;
  if(second && second.distance-first.distance<=4) return {ambiguous:[first.route,second.route],distance:first.distance};
  return {...first.route,distance:first.distance};
}

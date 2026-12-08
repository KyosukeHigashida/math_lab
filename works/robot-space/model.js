export const room = Object.freeze({ width: 6, height: 5 });
export const obstacles = Object.freeze([
  Object.freeze({ x: 1.8, y: 1.4, width: 1.1, height: 2.2 }),
  Object.freeze({ x: 4.2, y: 2.9, width: 1, height: 1.2 }),
]);
export const initial = Object.freeze({ x: 0.8, y: 1, r: 0.4 });
export function distanceToRectangle(x, y, rect) {
  return Math.hypot(
    Math.max(rect.x - x, 0, x - rect.x - rect.width),
    Math.max(rect.y - y, 0, y - rect.y - rect.height),
  );
}
export function isAllowed({ x, y, r }, barriers = obstacles) {
  // A tolerance of 1e-10 treats floating-point representations of contact as contact.
  return (
    Math.min(x, y, room.width - x, room.height - y) > r + 1e-10 &&
    barriers.every((o) => distanceToRectangle(x, y, o) > r + 1e-10)
  );
}
export function forbiddenGeometry(r, barriers = obstacles) {
  return {
    inset: r,
    rounded: barriers.map((o) => ({
      x: o.x - r,
      y: o.y - r,
      width: o.width + 2 * r,
      height: o.height + 2 * r,
      radius: r,
    })),
  };
}

function pointToSegment(x, y, a, b) {
  const dx = b.x-a.x, dy = b.y-a.y;
  const lengthSquared = dx*dx + dy*dy;
  if (lengthSquared === 0) return Math.hypot(x-a.x,y-a.y);
  const t = Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/lengthSquared));
  return Math.hypot(x-a.x-t*dx,y-a.y-t*dy);
}

function segmentHitsRectangle(a, b, rect) {
  let enter = 0, leave = 1;
  for (const [axis, size] of [['x','width'],['y','height']]) {
    const velocity = b[axis]-a[axis];
    const low = rect[axis], high = rect[axis] + rect[size];
    if (velocity === 0) {
      if (a[axis]<low || a[axis]>high) return false;
      continue;
    }
    const t0=(low-a[axis])/velocity, t1=(high-a[axis])/velocity;
    enter=Math.max(enter,Math.min(t0,t1));
    leave=Math.min(leave,Math.max(t0,t1));
    if (enter>leave) return false;
  }
  return true;
}

export function segmentAllowed(a, b, r, barriers = obstacles) {
  if (!isAllowed({...a,r},barriers) || !isAllowed({...b,r},barriers)) return false;
  // Inset room is convex. For rectangles, the nearest disjoint features
  // occur at a segment endpoint or rectangle vertex.
  return barriers.every(rect => {
    if (segmentHitsRectangle(a,b,rect)) return false;
    return [rect.x,rect.x+rect.width].every(x => [rect.y,rect.y+rect.height]
      .every(y => pointToSegment(x,y,a,b)>r+1e-10));
  });
}

export function findRoute(start, goal, r, barriers = obstacles, spacing = .2) {
  const empty = {path:[], scanned:[]};
  if (!isAllowed({...start,r},barriers) || !isAllowed({...goal,r},barriers)) return empty;
  if (segmentAllowed(start,goal,r,barriers)) return {path:[start,goal],scanned:[start]};
  const cols=Math.round(room.width/spacing), rows=Math.round(room.height/spacing);
  const at = index => ({ x:(index%cols+.5)*spacing, y:(Math.floor(index/cols)+.5)*spacing });
  const neighborSteps = [[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[-1,-1],[1,-1]];
  const parents=new Map(), queue=[];
  for(let index=0;index<cols*rows;index++) {
    const p=at(index);
    if (Math.hypot(p.x-start.x,p.y-start.y) <= 2*spacing && segmentAllowed(start,p,r,barriers)) {
      parents.set(index,-1);
      queue.push(index);
    }
  }
  const scanned=[];
  for(let i=0;i<queue.length;i++) {
    const index=queue[i], p=at(index);
    scanned.push(p);
    if (Math.hypot(p.x-goal.x,p.y-goal.y) <= 2*spacing && segmentAllowed(p,goal,r,barriers)) {
      const path=[goal];
      for(let step=index;step!==-1;step=parents.get(step)) path.push(at(step));
      path.push(start);
      return {path:path.reverse(),scanned};
    }
    for(const [dx,dy] of neighborSteps) {
      const col=index%cols+dx,row=Math.floor(index/cols)+dy;
      if (col<0||col>=cols||row<0||row>=rows) continue;
      const next=row*cols+col;
      if (!parents.has(next)&&segmentAllowed(p,at(next),r,barriers)) {
        parents.set(next,index);
        queue.push(next);
      }
    }
  }
  return {path:[],scanned};
}

// The witness pairs a nearest point of a physical obstacle with the
// clearance of a circle of radius r centered at the given coordinates.
export function clearanceWitness({ x, y, r }, barriers = obstacles) {
  const candidates = [
    { x: 0, y, boundary: '左の壁' },
    { x: room.width, y, boundary: '右の壁' },
    { x, y: 0, boundary: '下の壁' },
    { x, y: room.height, boundary: '上の壁' },
    ...barriers.map((rect) => ({
      x: Math.min(rect.x + rect.width, Math.max(rect.x, x)),
      y: Math.min(rect.y + rect.height, Math.max(rect.y, y)),
      boundary: '障害物',
    })),
  ];
  let nearest = null;
  for (const point of candidates) {
    const distance = Math.hypot(point.x - x, point.y - y);
    if (!nearest || distance < nearest.distance) nearest = { point, distance };
  }
  return { ...nearest, margin: nearest.distance - r };
}

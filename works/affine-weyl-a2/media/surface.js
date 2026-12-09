import { edge } from '../model.js';
import { euclideanMarks, patterns, triangle } from './patterns.js';

const outline = new Path2D(triangle);
const matrix = ([[x,y],[b,c],[d,e]]) => [b-x,c-y,d-x,e-y,x,y];

export function createSurface(canvas) {
  const backing = document.createElement('canvas');
  const field = backing.getContext('2d'), display = canvas.getContext('2d');
  let cache, bitmap, revision, paintedRevision;

  function setSize(width,height,dpr) {
    const w = Math.round(width*dpr), h = Math.round(height*dpr);
    if (canvas.width === w && canvas.height === h) return;
    canvas.width = backing.width = w;
    canvas.height = backing.height = h;
    cache = null;
  }

  function stamp(points) {
    const { detail, pattern, marks, camera } = cache;
    const [x,y] = points[0];
    if (points.every(p=>p[0]<-1) || points.every(p=>p[0]>cache.width+1)
      || points.every(p=>p[1]<-1) || points.every(p=>p[1]>cache.height+1)) return;
    const transform = matrix(points);
    field.transform(...transform);
    field.fillStyle = pattern.base;
    field.fill(outline);
    for (const { color, path, stroke } of marks) {
      if (stroke) {
        field.strokeStyle = color;
        field.lineWidth = .55 / (camera.s * cache.span);
        field.stroke(path);
      } else {
        field.fillStyle = color;
        field.fill(path);
      }
    }
    field.setTransform(cache.dpr,0,0,cache.dpr,0,0);
    field.beginPath();
    field.moveTo(x,y);
    field.lineTo(...points[1]);
    field.lineTo(...points[2]);
    field.closePath();
    field.strokeStyle = pattern.border;
    field.lineWidth = detail ? .54 : .34;
    field.stroke();
  }

  function raster(model, tiles, art, camera, width, height, dpr) {
    const design = patterns[art], again = cache?.model===model && cache.art===art;
    const group = euclideanMarks(model, design);
    const marks = again ? cache.fullMarks : [
      ...design.marks.map(([color,shape,stroke])=>({color, path:new Path2D(shape),stroke})),
      ...((group?.marks ?? []).map(([color,shape])=>{
        const path = new Path2D();
        path.addPath(new Path2D(shape),new DOMMatrix(group.transform));
        return {color,path};
      })),
    ];
    const project = ([x,y])=>[width/2+(x-camera.x)*camera.s,height/2+(y-camera.y)*camera.s];
    const detail = camera.s*model.span >= 12;
    cache = { model, tiles, iterator:tiles.values(), count:0, camera, width, height, span:model.span, art, dpr,
      pattern:design, fullMarks:marks, marks:detail ? marks : design.sample.map(index=>marks[index]), detail,
      project:tile=>tile.map(vertex=>project(model.plane(vertex))) };
    field.setTransform(dpr,0,0,dpr,0,0);
    field.clearRect(0,0,width,height);
    revision = {};
  }

  function paint(model, scene, camera, width, height) {
    canvas.hidden = false;
    const { tiles, art, cameraMoving, fresh } = scene;
    const dpr = Math.min(devicePixelRatio || 1,2);
    setSize(width,height,dpr);
    const compatible = cache?.model===model && cache.tiles===tiles && cache.art===art;
    const reuseZoom = compatible && cameraMoving && cache.count===tiles.size;
    if (!compatible || !reuseZoom && cache.camera!==camera) raster(model,tiles,art,camera,width,height,dpr);
    while (cache.count < tiles.size) {
      stamp(cache.project(cache.iterator.next().value));
      cache.count++;
      revision = {};
    }
    if (bitmap===camera && paintedRevision===revision && !fresh?.length) return;
    bitmap = camera;
    paintedRevision = fresh?.length ? null : revision;
    const zoom = camera.s/cache.camera.s;
    const left = width/2 + (cache.camera.x-camera.x)*camera.s - width*zoom/2;
    const top = height/2 + (cache.camera.y-camera.y)*camera.s - height*zoom/2;
    display.setTransform(dpr,0,0,dpr,0,0);
    display.clearRect(0,0,width,height);
    display.drawImage(backing,left,top,width*zoom,height*zoom);
    if (!fresh?.length || scene.quiet) return;
    // Tan segments are the actual mirrors crossed by the most recent batch.
    display.beginPath();
    for (const move of fresh) {
      const points = cache.project(move.parent).map(([x,y])=>[left+x*zoom, top+y*zoom]);
      const [a,b] = edge(points,move.side);
      display.moveTo(...a);
      display.lineTo(...b);
    }
    display.strokeStyle = '#8e4937';
    display.globalAlpha = .55 * scene.freshOpacity;
    display.lineWidth = 1;
    display.stroke();
    display.globalAlpha = 1;
  }
  function hide() {
    canvas.hidden = true;
    cache = bitmap = revision = paintedRevision = null;
    canvas.width = canvas.height = backing.width = backing.height = 1;
  }
  return { paint, hide };
}

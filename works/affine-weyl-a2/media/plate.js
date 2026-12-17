import { euclideanMarks, patterns, triangle } from './patterns.js';
import { createSurface } from './surface.js';
import { center, edge, key } from '../model.js';

export const timing = {
  fold: 490, solveFold: 400, solveRest: 140, camera: 260,
  growth: [
    { radius: 2, fold: 640, rest: 130, batch: 1 },
    { radius: 4, fold: 340, rest: 65, batch: 2 },
    { radius: 8, fold: 220, rest: 35, batch: 5 },
    { radius: 13, fold: 170, rest: 12, batch: 10 },
    { radius: 18, fold: 125, rest: 0, batch: 17 },
    { radius: 30, fold: 0, rest: 60, batch: 76 },
    { radius: 45, fold: 0, rest: 45, batch: 122 },
    { radius: 60, fold: 0, rest: 39, batch: 175 },
    { radius: 75, fold: 0, rest: 32, batch: 240 },
    { radius: 88, fold: 0, rest: 32, batch: 310 },
    { radius: 100, fold: 0, rest: 32, batch: 420 },
  ],
};

const interpolate = (a, b, t) => a.map((n, i) => n + (b[i] - n) * t);
const point = ([x, y]) => `${x.toFixed(3)} ${y.toFixed(3)}`;
const linePath = (a, b) => `M${point(a)}L${point(b)}`;
const line = (a, b, className) => `<path class="${className}" d="${linePath(a,b)}"/>`;
const shape = (p, className, type, radius = 4) => {
  const [x,y] = p;
  if (type === 0) return `<circle class="${className}" cx="${x}" cy="${y}" r="${radius}"/>`;
  if (type === 1) return `<path class="${className}" d="M${x} ${y-radius}l${radius} ${radius} -${radius} ${radius} -${radius} -${radius}Z"/>`;
  return `<rect class="${className}" x="${x-radius*.76}" y="${y-radius*.76}" width="${radius*1.52}" height="${radius*1.52}"/>`;
};
let nextPlate = 0;

export function createPlate(svg, canvas) {
  const surface = createSurface(canvas);
  const id = `weyl-plate-${nextPlate++}`;
  svg.innerHTML = `
    <defs>
      <radialGradient id="${id}-fade">
        <stop offset=".42" stop-color="white"/><stop offset="1" stop-color="#555"/>
      </radialGradient>
      <mask id="${id}-grid-mask"><rect width="100%" height="100%" fill="url(#${id}-fade)"/></mask>
      <g id="${id}"></g></defs>
    <g data-engraving aria-hidden="true">
      <path data-grid class="plate-grid" mask="url(#${id}-grid-mask)"/><g data-inlay/><g data-walls/><g data-routes/>
      <g data-marks/><g data-fold/><g data-fixed/><g data-locator aria-hidden="true"/>
    </g>
    <g data-mirrors>${[0,1,2].map(i=>`<g data-mirror="${i}" role="button" tabindex="0" aria-label="鏡 ${i+1} で反射">
      <path class="plate-hit"/><path class="plate-edge"/><g class="plate-edge-mark"/>
    </g>`).join('')}</g>`;
  const find = name => svg.querySelector(`[data-${name}]`);
  let size, project, lines, lastCamera, lastModel;
  const layers = Object.fromEntries(['grid','inlay','walls','routes','marks','fold','fixed','locator','mirrors'].map(name=>[name,find(name)]));
  const mirrors = [...layers.mirrors.children];
  const markup = new WeakMap();
  const set = (layer, value) => {
    if (markup.get(layer) === value) return;
    markup.set(layer,value);
    layer.innerHTML = value;
  };
  const motif = svg.querySelector(`#${id}`);
  let priorArt, priorType;
  function artwork(model, name) {
    if (name === priorArt && model === priorType) return;
    priorArt = name;
    priorType = model;
    const design = patterns[name], group = euclideanMarks(model,design);
    const paths = marks => marks.map(([color,d,stroke]) => stroke
      ? `<path fill="none" stroke="${color}" stroke-width=".55" vector-effect="non-scaling-stroke" d="${d}"/>`
      : `<path fill="${color}" d="${d}"/>`).join('');
    set(motif,`<path fill="var(--plate-base,${design.base})" d="${triangle}"/>`
      + paths(design.marks)
      + (group ? `<g transform="matrix(${group.transform.join(' ')})">${paths(group.marks)}</g>` : '')
      + `<path fill="none" stroke="${design.border}" stroke-width=".55" vector-effect="non-scaling-stroke" d="${triangle}"/>`);
    svg.style.setProperty('--plate-base', design.base);
  }
  let priorGrid;
  function configure(model, camera, width, height, grid) {
    if (grid === priorGrid && camera === lastCamera && model === lastModel && size?.width === width && size?.height === height) return;
    priorGrid = grid;
    lastCamera = camera;
    lastModel = model;
    size = { width, height };
    project = ([x,y]) => [width / 2 + (x - camera.x) * camera.s, height / 2 + (y - camera.y) * camera.s];
    if (!grid) {
      layers.grid.setAttribute('d','');
      return;
    }
    const corners = [[0,0],[width,0],[width,height],[0,height]].map(([x,y]) =>
      model.lattice([(x-width/2) / camera.s + camera.x, (y-height/2) / camera.s + camera.y]));
    lines = ([a,b,c]) => {
      const base = b ? [0,c/b] : [c/a,0];
      const vector = [b,-a];
      const parameters = corners.map(([u,v]) => ((u-base[0])*b-(v-base[1])*a)/(a*a+b*b));
      const p = t => project(model.plane(base.map((n,i)=>n+t*vector[i])));
      return linePath(p(Math.min(...parameters)-1), p(Math.max(...parameters)+1));
    };
    const path = model.families.flatMap(([a,b,step]) => {
      const extent = corners.map(([u,v]) => (a*u+b*v)/step);
      const first = Math.ceil(Math.min(...extent)), last = Math.floor(Math.max(...extent));
      return Array.from({ length: Math.max(0,last-first+1) }, (_,i)=>lines([a,b,(first+i)*step]));
    }).join('');
    layers.grid.setAttribute('d',path);
  }
  const projected = (model, tile) => tile.map(p => project(model.plane(p)));
  const cent = (model,tile) => project(model.plane(center(tile)));
  const tilePath = points => `M${points.map(point).join('L')}Z`;
  function tileMarkup(points, className='') {
    const [[a,b],[c,d],[u,v]] = points;
    const matrix = [c-a,d-b,u-a,v-b,a,b].map(n => n.toFixed(3)).join(' ');
    return `<use href="#${id}" class="${className}" transform="matrix(${matrix})"/>`;
  }
  let priorInlay;
  function paint(model, scene, camera, width, height) {
    const raster = scene.mode==='growth';
    configure(model,camera,width,height,!raster || !scene.bulk);
    artwork(model,scene.art);
    if (raster) surface.paint(model,scene,camera,width,height);
    else if (!canvas.hidden) surface.hide();
    const { tiles, current, start, target, route, saved, shortest, walls, moves, t, foldFocus, inspect } = scene;
    const currentKey = key(current);
    const growing = scene.mode === 'growth';
    const stamp=[model,camera,width,height,raster ? null : tiles,raster ? 0 : tiles.size,currentKey,growing,Boolean(moves.length)];
    if (!priorInlay || stamp.some((value,i)=>value!==priorInlay[i])) {
      let inlay = '';
      for (const tile of raster ? [] : tiles.values()) {
        const points = projected(model,tile);
        if ([0,1].some(axis=>points.every(p=>p[axis]<-2)||points.every(p=>p[axis]>[width,height][axis]+2))) continue;
        const active = !growing && currentKey === key(tile);
        inlay += tileMarkup(points,active ? (moves.length?'plate-source':'plate-current') : 'plate-past');
      }
      set(layers.inlay,inlay);
      priorInlay=stamp;
    }
    const path = (tiles,className) => tiles?.length > 1
      ? `<path class="${className}" d="M${tiles.map(tile=>point(cent(model,tile))).join('L')}"/>` : '';
    set(layers.routes,growing ? '' : path(saved?.path,'plate-route-a')+path(route,'plate-route-b')+path(shortest,'plate-shortest'));
    if (walls) {
      const remaining = new Set(model.separatingWalls(current,target ?? start).map(w=>w.join(',')));
      set(layers.walls,walls.map(w=>`<path class="${remaining.has(w.join(','))?'plate-wall':'plate-wall-crossed'}" d="${lines(w)}"/>`).join(''));
    } else set(layers.walls,'');
    const hero = projected(model,current);
    const emitLandmark = (tile, className) => tile ? `<path class="${className}" d="${tilePath(projected(model,tile))}"/>` : '';
    const joined = saved && key(saved.path.at(-1)) === currentKey;
    const atStart = key(start) === currentKey;
    let marks = growing ? '' : emitLandmark(target,'plate-target');
    if (!growing) {
      if (target) marks += shape(cent(model,target),'plate-destination',1,6);
      if (!atStart) marks += shape(cent(model,start),'plate-start',0,4.5);
      if (saved) marks += shape(cent(model,saved.path.at(-1)),'plate-saved',2,4);
      if (!moves.length) {
        marks += emitLandmark(current,joined?'plate-joined':'plate-outline');
        const midpoint = cent(model,current);
        marks += hero.map((p,i) => shape(interpolate(p,midpoint,.15),'plate-type',i,joined?4.1:3)).join('');
      }
    }
    set(layers.marks,marks);
    let folding = '', fixed = '';
    for (const move of moves) {
      const from = projected(model,move.parent), to = projected(model,move.tile);
      const folded = from.map((p,i)=>interpolate(p,to[i],t));
      const [b,c] = edge(from,move.side);
      folding += tileMarkup(folded,'plate-fold');
      fixed += line(b,c,'plate-fixed');
      if (foldFocus) folding += shape(interpolate(folded[move.side],folded.reduce((c,p)=>c.map((n,i)=>n+p[i]/3),[0,0]),.13),'plate-moving-tip',move.side,3.5);
    }
    set(layers.fold,folding);
    set(layers.fixed,fixed);
    if (scene.locate && target) {
      const pts = [start,target,current].map(tile=>model.plane(center(tile)));
      const x=pts.map(p=>p[0]),y=pts.map(p=>p[1]);
      const minX=Math.min(...x), minY=Math.min(...y), sx=Math.max(...x)-minX, sy=Math.max(...y)-minY;
      const scale=Math.min(70/(sx||1),38/(sy||1));
      const [a,b,c]=pts.map(([u,v])=>[width-62+(u-minX-sx/2)*scale,34+(v-minY-sy/2)*scale]);
      set(layers.locator,line(a,b,'plate-wall-crossed')+shape(a,'plate-start',0,3.6)
        +shape(b,'plate-destination',1,5)+shape(c,'plate-locator-current',0,2.8));
    } else set(layers.locator,'');
    const active = !growing && !inspect && !moves.length && !scene.blocked;
    layers.mirrors.classList.toggle('plate-muted', !active);
    mirrors.forEach((node,i)=>{
      node.setAttribute('tabindex',growing||inspect ? '-1' : '0');
      node.setAttribute('aria-disabled',String(!active));
      if (!active) return;
      const [b,c] = edge(hero,i);
      const edgePath = linePath(b,c);
      node.querySelector('.plate-hit').setAttribute('d',edgePath);
      node.querySelector('.plate-edge').setAttribute('d',edgePath);
      set(node.querySelector('.plate-edge-mark'),shape(interpolate(b,c,.5),'plate-handle',i,5.6));
    });
  }
  return { paint, motifHref:`#${id}` };
}

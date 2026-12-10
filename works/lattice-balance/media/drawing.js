import { FREE_GRID, gridPoints } from "../model.js";

export const board = { width:36*(FREE_GRID.width+1), height:36*(FREE_GRID.height+1), left:18, bottom:18+36*FREE_GRID.height, step:36 };
export const sx = x => board.left + board.step * x;
export const sy = y => board.bottom - board.step * y;
export const at = p => `${sx(p.x)},${sy(p.y)}`;
export const vertices = face => face.map(at).join(" ");
export const path = face => `M${face.map(at).join("L")}Z`;
export const grid = Array.from({length:FREE_GRID.width+1},(_,x)=>`M${sx(x)} ${sy(0)}V${sy(FREE_GRID.height)}`).join("")
  + Array.from({length:FREE_GRID.height+1},(_,y)=>`M${sx(0)} ${sy(y)}H${sx(FREE_GRID.width)}`).join("");
export const plot = (id,label) => `<svg data-lb-plot="${id}" viewBox="0 0 ${board.width} ${board.height}" role="img" aria-label="${label}"></svg>`;
export const gridPath = `<path class="lbs-grid" d="${grid}"/>`;
export const metricRow = (pairs, name) => `<dl class="lbs-metrics" aria-label="${name}">${pairs.map(([label,key])=>
  `<div><dt>${label}</dt><dd><output data-out="${key}"></output></dd></div>`).join("")}</dl>`;

export function write(scope,key,value) {
  const output = scope.querySelector(`[data-out="${key}"]`);
  const next = String(value);
  if (output.textContent !== next) output.textContent = next;
}

export function coordinate(event, svg) {
  return new DOMPoint(event.clientX,event.clientY).matrixTransform(svg.getScreenCTM().inverse());
}

export const lattice = gridPoints(FREE_GRID);

export function attributes(node, values) {
  for (const [name,value] of Object.entries(values)) {
    if (node.getAttribute(name) !== String(value)) node.setAttribute(name,value);
  }
  return node;
}

export function svgNode(group, tag, values = {}) {
  const node = document.createElementNS("http://www.w3.org/2000/svg",tag);
  group.append(node);
  return attributes(node,values);
}

export function pointLayer(group, points = lattice, project = p=>[sx(p.x),sy(p.y)]) {
  return new Map(points.map(p=>{
    const [cx,cy] = project(p);
    const key = `${p.x},${p.y}`;
    return [key, svgNode(group,"circle",{ class:"lbs-dot",cx,cy,r:3.3,"data-point":key,"data-kind":"outside" })];
  }));
}

export function classify(layer, points) {
  const kinds = new Map(points.map(p=>[`${p.x},${p.y}`,p.kind]));
  for (const [key,node] of layer) attributes(node,{"data-kind":kinds.get(key) || "outside"});
}

export function titleRow(index,title,reading) {
  return `<header class="lbs-heading"><span class="lbs-folio">${String(index).padStart(2,"0")} / 05</span>
    <h2>${title}</h2><output class="lbs-hero" data-out="${reading}"></output></header>`;
}

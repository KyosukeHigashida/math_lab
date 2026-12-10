export const board = { width: 396, height: 252, left: 18, bottom: 234, step:36 };
export const sx = x => board.left + board.step * x;
export const sy = y => board.bottom - board.step * y;
export const at = p => `${sx(p.x)},${sy(p.y)}`;
export const vertices = face => face.map(at).join(" ");
export const path = face => `M${face.map(at).join("L")}Z`;
export const grid = Array.from({length:11},(_,x)=>`M${sx(x)} ${sy(0)}V${sy(6)}`).join("")
  + Array.from({length:7},(_,y)=>`M${sx(0)} ${sy(y)}H${sx(10)}`).join("");
export const plot = (id,label) => `<svg data-lb-plot="${id}" viewBox="0 0 ${board.width} ${board.height}" role="img" aria-label="${label}"></svg>`;
export const gridPath = `<path class="lbs-grid" d="${grid}"/>`;
export const marks = points => points.map(p=>`<circle class="lbs-dot" data-kind="${p.kind}" cx="${sx(p.x)}" cy="${sy(p.y)}" r="3.3"/>`).join("");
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

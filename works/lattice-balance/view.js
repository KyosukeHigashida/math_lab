import { BASE, GRID, LIMITS, START, measureTriangle, snapApex } from "./model.js";

const FRAME = { width: 536, height: 288, left: 48, bottom: 258, step: 44 };
const xAt = x => FRAME.left + x * FRAME.step;
const yAt = y => FRAME.bottom - y * FRAME.step;
const guidePath = y => `M${xAt(0)} ${yAt(y)}H${xAt(GRID.width)}`;
const maxWeight = (BASE[1].x - BASE[0].x) * LIMITS.top / 2 + 1;
const pointList = measureTriangle(START).points;

export async function mount(root, { math = window.SiteMath } = {}) {
  root.innerHTML = `
    <div class="lb-art">
      <div class="lb-stage" data-dragging="false">
        <svg class="lb-figure" viewBox="0 0 ${FRAME.width} ${FRAME.height}" aria-hidden="true">
          <path class="lb-grid" d="${Array.from({ length: GRID.width + 1 }, (_, x) =>
            `M${xAt(x)} ${yAt(0)}V${yAt(GRID.height)}`).join(" ")} ${Array.from({ length: GRID.height + 1 }, (_, y) => guidePath(y)).join(" ")}"/>
          <path class="lb-guide"/>
          <polygon class="lb-triangle"/>
          <path class="lb-base" d="M${xAt(BASE[0].x)} ${yAt(0)}H${xAt(BASE[1].x)}"/>
          <g class="lb-points">${pointList.map(({ x, y, kind }) =>
            `<circle class="lb-point" cx="${xAt(x)}" cy="${yAt(y)}" r="5.3" data-kind="${kind}"/>`).join("")}</g>
        </svg>
        <button type="button" class="lb-apex" aria-label="三角形の頂点"></button>
      </div>
      <div class="lb-measures">
        <div class="lb-readings">
          <span class="lb-reading"><i class="lb-chip lb-chip-interior"></i>内 <output aria-live="off" aria-label="内点の数" data-reading="interior"></output></span>
          <span class="lb-reading"><i class="lb-chip lb-chip-boundary"></i>縁 <output aria-live="off" aria-label="境界点の数" data-reading="boundary"></output></span>
          <span class="lb-reading"><i class="lb-chip lb-chip-area"></i>面積 <output aria-live="off" aria-label="面積" data-reading="area"></output></span>
        </div>
        <div class="lb-ruler" aria-hidden="true">
          <span>点の重み</span>
          <div class="lb-track"><i class="lb-segment lb-fill-interior"></i><i class="lb-segment lb-fill-boundary"></i></div>
          <span data-tex="\\text{面積}+1"></span>
          <div class="lb-track"><i class="lb-segment lb-fill-area"></i><i class="lb-segment lb-fill-offset"></i></div>
        </div>
        <div class="lb-weight-key" data-revealed="false">
          <span><i class="lb-chip lb-chip-interior"></i>内の一点 <span data-tex="1"></span></span>
          <span><i class="lb-chip lb-chip-boundary"></i>縁の一点 <span data-tex="\\tfrac{1}{2}"></span></span>
        </div>
        <div class="lb-tools" data-control-strip>
          <button type="button" class="lb-reset" data-control="quiet">はじめに戻す</button>
          <span class="lb-live" role="status"></span>
        </div>
      </div>
    </div>`;

  const find = selector => root.querySelector(selector);
  const stage = find(".lb-stage");
  const handle = find(".lb-apex");
  const triangle = find(".lb-triangle");
  const guide = find(".lb-guide");
  const pointMarks = [...root.querySelectorAll(".lb-point")];
  const measures = find(".lb-measures");
  const outputs = [...root.querySelectorAll("[data-reading]")];
  const weightKey = find(".lb-weight-key");
  const live = find(".lb-live");
  const events = new AbortController();
  const on = (element, type, handler) => element.addEventListener(type, handler, { signal: events.signal });
  let apex = START;
  let gesture;
  let measurement;

  function render() {
    measurement = measureTriangle(apex);
    const { area, boundary, interior, points } = measurement;
    triangle.setAttribute("points", [...BASE, apex].map(({ x, y }) => `${xAt(x)},${yAt(y)}`).join(" "));
    guide.setAttribute("d", guidePath(apex.y));
    handle.style.left = `${100 * xAt(apex.x) / FRAME.width}%`;
    handle.style.top = `${100 * yAt(apex.y) / FRAME.height}%`;
    stage.dataset.x = apex.x;
    stage.dataset.y = apex.y;
    for (const [i, { kind }] of points.entries()) {
      if (pointMarks[i].dataset.kind !== kind) pointMarks[i].dataset.kind = kind;
    }
    for (const output of outputs) output.value = measurement[output.dataset.reading];
    for (const [key, value] of Object.entries({ area, boundary: boundary / 2, interior })) {
      measures.style.setProperty(`--lb-${key}`, `${value * 100 / maxWeight}%`);
    }
    measures.style.setProperty("--lb-offset", `${100 / maxWeight}%`);
  }

  function setPoint(next) {
    if (next.x === apex.x && next.y === apex.y) return false;
    apex = next;
    render();
    return true;
  }

  function announce(previous) {
    const { interior, boundary, area } = measurement;
    const reveal = previous?.y === apex.y && previous.x !== apex.x && weightKey.dataset.revealed === "false";
    if (reveal) weightKey.dataset.revealed = "true";
    const counts = `内側 ${interior}、境界 ${boundary}、面積 ${area}`;
    live.textContent = reveal ? `${counts}。点の重みは内側の一点を1、境界の一点を半分とします。` : counts;
  }

  on(handle, "pointerdown", event => {
    if (event.button !== 0 || gesture) return;
    gesture = { id: event.pointerId, from: apex, x: event.clientX, y: event.clientY };
    handle.setPointerCapture(event.pointerId);
    stage.dataset.dragging = "true";
  });

  on(handle, "pointermove", event => {
    if (gesture?.id !== event.pointerId) return;
    const pixelsPerStep = stage.getBoundingClientRect().width * FRAME.step / FRAME.width;
    setPoint(snapApex(
      gesture.from.x + (event.clientX - gesture.x) / pixelsPerStep,
      gesture.from.y - (event.clientY - gesture.y) / pixelsPerStep,
    ));
  });

  function finish(event) {
    if (gesture?.id !== event.pointerId) return;
    const from = gesture.from;
    gesture = undefined;
    stage.dataset.dragging = "false";
    if (event.type === "pointercancel") setPoint(from);
    if (apex.x !== from.x || apex.y !== from.y) announce(from);
  }

  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) on(handle, type, finish);
  on(handle, "keydown", event => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[event.key];
    if (!step || gesture) return;
    event.preventDefault();
    const previous = apex;
    if (setPoint(snapApex(apex.x + step[0], apex.y + step[1]))) announce(previous);
  });
  on(find(".lb-reset"), "click", () => {
    if (gesture) return;
    weightKey.dataset.revealed = "false";
    if (setPoint(START)) announce();
  });

  await math.ready;
  await math.render(root);
  render();
  root.dataset.ready = "true";
  return {
    destroy() {
      events.abort();
      if (gesture && handle.hasPointerCapture(gesture.id)) handle.releasePointerCapture(gesture.id);
      root.replaceChildren();
      delete root.dataset.ready;
    },
  };
}

import { mountStudio } from "./media/studio.js";
import { BASE, OBSERVATION_GRID, LIMITS, START, measureTriangle, snapApex, gridPoints } from "./model.js";
import { crossSection } from "./media/geometry.js";

const FRAME = { width:96+44*OBSERVATION_GRID.width, height:68+44*OBSERVATION_GRID.height, left:48, bottom:38+44*OBSERVATION_GRID.height, step:44 };
const xAt = x => FRAME.left + x * FRAME.step;
const yAt = y => FRAME.bottom - y * FRAME.step;
const guidePath = y => `M${xAt(0)} ${yAt(y)}H${xAt(OBSERVATION_GRID.width)}`;
const measurements=gridPoints(OBSERVATION_GRID).filter(p=>p.y>=LIMITS.bottom).map(measureTriangle);
const maxWeight=Math.max(...measurements.map(({interior,boundary,area})=>Math.max(interior+boundary/2,area+1)));
const maxCount=Math.max(...measurements.map(({interior,boundary,area})=>Math.max(interior+boundary,area)));
const pointList = measureTriangle(START).points;

export async function mount(root, { math = window.SiteMath } = {}) {
  root.innerHTML = `
    <div class="lb-art">
      <div class="lb-stage" data-dragging="false">
        <svg class="lb-figure" viewBox="0 0 ${FRAME.width} ${FRAME.height}" aria-hidden="true">
          <path class="lb-grid" d="${Array.from({ length: OBSERVATION_GRID.width + 1 }, (_, x) =>
            `M${xAt(x)} ${yAt(0)}V${yAt(OBSERVATION_GRID.height)}`).join(" ")} ${Array.from({ length: OBSERVATION_GRID.height + 1 }, (_, y) => guidePath(y)).join(" ")}"/>
          <path class="lb-guide"/>
          <polygon class="lb-previous"/>
          <polygon class="lb-triangle"/>
          <path class="lb-base" d="M${xAt(BASE[0].x)} ${yAt(0)}H${xAt(BASE[1].x)}"/>
          <text class="lb-fixed-base" x="${xAt(5)}" y="${yAt(0)+22}" text-anchor="middle">固定した底辺</text>
          <g class="lb-points">${pointList.map(({ x, y, kind }) =>
            `<circle data-operable="${y>0}" class="lb-point" cx="${xAt(x)}" cy="${yAt(y)}" r="5.3" data-kind="${kind}"/>`).join("")}</g>
          <g class="lb-traces">${pointList.map(({ x,y })=>
            `<circle cx="${xAt(x)}" cy="${yAt(y)}" r="7"/>`).join("")}</g>
          <g class="lb-sections" visibility="hidden">
            <path class="lb-section-reference"/><path class="lb-section-current"/>
          </g>
        </svg>
        <button type="button" class="lb-apex" aria-label="三角形の頂点"></button>
        <button type="button" class="lb-section-grip" role="slider" aria-label="水平断面の高さ" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50" hidden></button>
      </div>
      <div class="lb-measures">
        <div class="lb-readings">
          <span class="lb-reading"><i class="lb-chip lb-chip-interior"></i>内点 <output aria-live="off" aria-label="内点の数" data-reading="interior"></output></span>
          <span class="lb-reading"><i class="lb-chip lb-chip-boundary"></i>境界点 <output aria-live="off" aria-label="境界点の数" data-reading="boundary"></output></span>
          <span class="lb-reading"><i class="lb-chip lb-chip-area"></i>面積 <output aria-live="off" aria-label="面積" data-reading="area"></output></span>
        </div>
        <div class="lb-ruler" aria-hidden="true">
          <span class="lb-count-label">点の総数</span>
          <div class="lb-track"><i class="lb-segment lb-fill-interior"></i><i class="lb-segment lb-fill-boundary"></i></div>
          <span class="lb-area-label">面積</span>
          <div class="lb-track"><i class="lb-segment lb-fill-area"></i><i class="lb-segment lb-fill-offset"></i></div>
        </div>
        <div class="lb-weight-key" data-revealed="false">
          <span><i class="lb-chip lb-chip-interior"></i>内の一点 <span data-tex="1"></span></span>
          <span><i class="lb-chip lb-chip-boundary"></i>縁の一点 <span data-tex="\\tfrac{1}{2}"></span></span>
        </div>
        <div class="lb-tools" data-control-strip>
          <button type="button" class="lb-section-toggle" aria-pressed="false">水平断面</button>
          <span class="lb-section-read" aria-hidden="true"></span>
          <button type="button" class="lb-reset" data-control="quiet">はじめに戻す</button>
          <span class="lb-live" role="status"></span>
        </div>
        <details class="lbs-lesson-note"><summary>横に動かしても面積が同じなのはなぜ？</summary>
          <p>底辺を固定すると、横に動かしても底辺から頂点までの高さは同じです。面積は底辺と高さを掛けて半分にするので変わりません。</p>
          <p>「水平断面」を選ぶと、動かす前を破線、今の位置を実線で比べられます。同じ高さの切り口は、場所が横へずれても同じ長さです。底辺から頂点まで、どの高さでも長さが等しいので、二つの三角形の面積は等しくなります。</p>
        </details>
      </div>
    </div>`;

  const find = selector => root.querySelector(selector);
  const stage = find(".lb-stage");
  const handle = find(".lb-apex");
  const triangle = find(".lb-triangle");
  const guide = find(".lb-guide");
  const pointMarks = [...root.querySelectorAll(".lb-point")];
  const traces = [...find(".lb-traces").children];
  const measures = find(".lb-measures");
  const outputs = [...root.querySelectorAll("[data-reading]")];
  const weightKey = find(".lb-weight-key");
  const live = find(".lb-live");
  const events = new AbortController();
  const on = (element, type, handler) => element.addEventListener(type, handler, { signal: events.signal });
  let apex = START;
  let gesture;
  let measurement;
  let prior = START, horizontalReference = START.x, height = .5;
  let enabled = false, sectionPointer;
  const outline = peak=>[...BASE,peak].map(({x,y})=>`${xAt(x)},${yAt(y)}`).join(" ");
  const previous = find(".lb-previous");
  const sectionGrip = find(".lb-section-grip");
  const sectionToggle = find(".lb-section-toggle");
  const sectionRead = find(".lb-section-read");
  const sectionInk = find(".lb-sections");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const ghost = (node, opacity) => {
    if (reduced.matches) return;
    node.getAnimations().filter(animation=>animation.id==="afterimage").forEach(animation=>animation.cancel());
    const animation=node.animate([{opacity},{opacity:0}],{duration:260,easing:"ease-out"});
    animation.id="afterimage";
  };

  function renderSection() {
    if (!enabled) return;
    const line = (peak, offset)=> {
      const {y,left,right} = crossSection(peak,height);
      return `M${xAt(left)} ${yAt(y)+offset}H${xAt(right)}`;
    };
    find(".lb-section-reference").setAttribute("d",line({x:horizontalReference,y:apex.y},-3));
    find(".lb-section-current").setAttribute("d",line(apex,3));
    sectionGrip.style.top=`${100*yAt(height*apex.y)/FRAME.height}%`;
    sectionGrip.setAttribute("aria-valuenow",String(Math.round(height*100)));
    const length=Number((6*(1-height)).toFixed(2));
    sectionRead.textContent=`${length} = ${length}`;
    sectionGrip.setAttribute("aria-valuetext",`高さ ${Math.round(height*100)} パーセント、二つの長さ ${length}`);
  }

  function render() {
    measurement = measureTriangle(apex);
    const { area, boundary, interior, points } = measurement;
    triangle.setAttribute("points", outline(apex));
    guide.setAttribute("d", guidePath(apex.y));
    handle.style.left = `${100 * xAt(apex.x) / FRAME.width}%`;
    handle.style.top = `${100 * yAt(apex.y) / FRAME.height}%`;
    stage.dataset.x = apex.x;
    stage.dataset.y = apex.y;
    handle.setAttribute("aria-description", `頂点の座標 ${apex.x}、${apex.y}。矢印キーでも移動できます。`);
    for (const [i, { kind }] of points.entries()) {
      if (pointMarks[i].dataset.kind !== kind) {
        traces[i].dataset.kind=pointMarks[i].dataset.kind;
        ghost(traces[i],.52);
        pointMarks[i].dataset.kind = kind;
      }
    }
    for (const output of outputs) output.value = measurement[output.dataset.reading];
    const discovered = measures.hasAttribute("data-discovered");
    for (const [key, value] of Object.entries({ area, boundary: boundary / (discovered ? 2 : 1), interior })) {
      measures.style.setProperty(`--lb-${key}`, `${value * 100 / (discovered ? maxWeight : maxCount)}%`);
    }
    measures.style.setProperty("--lb-offset", `${100 / maxWeight}%`);
    const hero=find('[data-out="observed-area"]');
    if (hero) hero.value=area;
    renderSection();
  }

  function setPoint(next) {
    if (next.x === apex.x && next.y === apex.y) return false;
    prior = apex;
    if (apex.y===next.y) horizontalReference=apex.x;
    apex = next;
    previous.setAttribute("points",outline(prior));
    ghost(previous,.65);
    render();
    return true;
  }

  function announce() {
    const { interior, boundary, area } = measurement;
    live.textContent = `内側 ${interior}、境界 ${boundary}、面積 ${area}`;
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
    if (apex.x !== from.x || apex.y !== from.y) announce();
  }

  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) on(handle, type, finish);
  on(handle, "keydown", event => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[event.key];
    if (!step || gesture) return;
    event.preventDefault();
    if (setPoint(snapApex(apex.x + step[0], apex.y + step[1]))) announce();
  });
  on(find(".lb-reset"), "click", () => {
    if (gesture) return;
    if (setPoint(START)) announce();
  });
  on(sectionToggle,"click",()=>{
    enabled=!enabled;
    sectionToggle.setAttribute("aria-pressed",String(enabled));
    sectionGrip.hidden=!enabled;
    sectionInk.setAttribute("visibility",enabled ? "visible" : "hidden");
    sectionRead.textContent="";
    renderSection();
  });
  function setHeight(event) {
    const rect=stage.getBoundingClientRect();
    height=Math.max(0,Math.min(1,Math.round((FRAME.bottom-(event.clientY-rect.top)*FRAME.width/rect.width)/(FRAME.step*apex.y)*100)/100));
    renderSection();
  }
  on(stage,"pointerdown",event=>{
    if (!enabled || event.button!==0 || handle.contains(event.target) || sectionPointer!==undefined) return;
    sectionPointer=event.pointerId;
    stage.setPointerCapture(event.pointerId);
    setHeight(event);
  });
  on(stage,"pointermove",event=>{ if (event.pointerId===sectionPointer) setHeight(event); });
  on(stage,"lostpointercapture",()=>{ sectionPointer=undefined; });
  on(sectionGrip,"keydown",event=>{
    const step={ArrowUp:.05,ArrowRight:.05,ArrowDown:-.05,ArrowLeft:-.05}[event.key];
    if (!step) return;
    event.preventDefault();
    height=Math.max(0,Math.min(1,height+step));
    renderSection();
  });

  await math.ready;
  await math.render(root);
  render();
  const studio = mountStudio(root, { math, events, reveal() {
    weightKey.dataset.revealed = "true";
    measures.dataset.discovered = "true";
    find(".lb-count-label").textContent = "点の重み";
    find(".lb-area-label").textContent = "面積 + 1";
    render();
  } });
  render();
  await math.render(root);
  root.dataset.ready = "true";
  return {
    destroy() {
      events.abort();
      studio.destroy();
      if (gesture && handle.hasPointerCapture(gesture.id)) handle.releasePointerCapture(gesture.id);
      root.replaceChildren();
      delete root.dataset.ready;
    },
  };
}

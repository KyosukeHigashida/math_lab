import { GRID, START } from "../model.js";
import {
  crossSection, deleteVertex, insertVertex, measurePolygon, meshStatistics, moveVertex, openings, outer,
  outlines, pointWeight, rectilinearMesh, weightSamples,
} from "./geometry.js";
import { at, board, coordinate, gridPath, marks, metricRow, path, plot, sx, sy, vertices, write } from "./drawing.js";
import { proofMarkup, setupProof } from "./proof-view.js";

const titles = ["観察","重みの発見","自由実験","証明","位相的拡張"];
const metrics = [["面積 A","area"],["内点 I","interior"],["境界点 B","boundary"]];
const steps = { ArrowLeft:[-1,0], ArrowRight:[1,0], ArrowUp:[0,1], ArrowDown:[0,-1] };
const percent = n => `${n / 24 * 100}%`;
const number = value => Number(value.toFixed(2));

function observationMarkup() {
  return `<div class="lbs-slice">
    <details data-sections><summary>同じ高さの水平断面を比べる</summary>
      ${plot("slice","初期の横位置と現在の横位置の水平断面")}
      <label class="lbs-slider">底辺からの高さの割合 <input type="range" min="0" max="100" value="50" data-fraction></label>
      <p class="lbs-support">初期の横位置を破線、現在の位置を実線で表示します。二つの頂点の高さをそろえて、断面の長さを比べます。</p>
      ${metricRow([["断面の高さ","level"],["破線の長さ","left"],["実線の長さ","right"]],"水平断面の計測")}
    </details>
  </div>`;
}

function weightMarkup() {
  return `<div class="lbs-heading"><h2>同じ面積になる重みを探す</h2></div>
    <div class="lbs-comparison">${weightSamples.map((_,i)=>`<div>
      <h3>配置 ${i+1}</h3>${plot(`weight${i}`,`配置 ${i+1} の三角形`)}
      ${metricRow(metrics.map(([label,key])=>[label,key+i]),`配置 ${i+1} の数値`)}
      <div class="lbs-scale"><span>点から</span><div class="lbs-track"><i data-point-bar="${i}"></i></div><output data-out="weight${i}"></output></div>
      <div class="lbs-scale"><span>面積から</span><div class="lbs-track"><i data-area-bar="${i}"></i></div><output data-out="corrected${i}"></output></div>
    </div>`).join("")}</div>
    <div class="lbs-weight-task">
      <label class="lbs-slider">境界点一つの重み <input type="range" min="0" max="1.2" step=".05" value="1" data-weight><output data-out="weight-input"></output></label>
      <button type="button" data-match-weight>点から測った値を比較</button>
      <label class="lbs-slider">面積側に加える補正 <input type="range" min="0" max="3" step=".25" value="0" data-offset disabled><output data-out="offset-input"></output></label>
      <button type="button" data-match-offset disabled>点と面積の値を比較</button>
    </div>
    <p class="lbs-support lbs-measure-cue" role="status" data-weight-cue>同じ底辺・同じ高さ。縁の点の重みを変えて、点から測った二つの値をそろえます。</p>`;
}

function freeMarkup() {
  return `<div class="lbs-heading"><h2>輪郭をつくる</h2></div>
    <div class="lbs-free-plane">${plot("free","移動できる格子多角形。黒い丸が頂点です。")}<div class="lbs-vertices"></div></div>
    ${metricRow(metrics,"多角形の三つの計測")}
    <div class="lbs-tools">
      <label>初期の輪郭 <select data-outline><option value="concave">凹多角形</option><option value="convex">凸多角形</option><option value="triangle">三角形</option></select></label>
      <button type="button" data-vertex-add>選択した頂点の次に追加</button>
      <button type="button" data-vertex-remove>選択した頂点を削除</button>
    </div>
    <p class="lbs-support lbs-measure-cue" role="status" data-free-cue>どの頂点も格子上へ動かせます。交差する輪郭は確定しません。</p>`;
}

function holesMarkup() {
  return `<div class="lbs-heading"><h2>穴の分だけ補正が変わる</h2></div>
    <div class="lbs-hole-plane">${plot("holes","穴を開閉できる多角形と最小三角形の分割")}
      ${openings.map((h,i)=>`<button type="button" data-hole="${i}" aria-pressed="false"
        style="--x:${sx(h[0].x+1)/3.96}%;--y:${sy(3)/2.52}%">穴 ${i+1}</button>`).join("")}
    </div>
    ${metricRow([...metrics,["穴 h","holes"],["差 χ","chi"]],"穴のある領域の計測")}
    ${metricRow([["頂点 V","v"],["辺 E","e"],["三角形 T","t"]],"穴のある分割")}
    <div class="lbs-formulas"><div data-tex="\\chi=V-E+T=1-h" data-display="true"></div>
      <div data-tex="A=I+\\frac B2-\\chi" data-display="true"></div></div>
    <p class="lbs-support">穴の内側の点は数えず、その輪郭の点は境界に含めます。面として数えるのは領域内の三角形だけです。</p>`;
}

export function mountStudio(root, { math, events, reveal }) {
  const observation = root.querySelector(".lb-art");
  const stage = observation.querySelector(".lb-stage");
  const studio = document.createElement("div");
  studio.className = "lb-studio";
  studio.innerHTML = `<nav class="lbs-tabs" aria-label="実験の段階">${titles.map((title,i)=>
    `<button type="button" data-stage="${i}" aria-pressed="${i===0}">${title}</button>`).join("")}</nav>
    ${[observationMarkup(),weightMarkup(),freeMarkup(),proofMarkup(),holesMarkup()].map((markup,i)=>
      `<section class="lbs-panel" data-panel="${i}" aria-label="${titles[i]}" ${i ? "hidden" : ""}>${markup}</section>`).join("")}`;
  root.prepend(studio);
  studio.querySelector("[data-panel='0']").prepend(observation);
  const find = selector => studio.querySelector(selector);
  const on = (element,type,handler) => element.addEventListener(type,handler,{ signal:events.signal });
  const panel = n => find(`[data-panel="${n}"]`);
  let selected = 0, outline = outlines.concave;
  let activeVertex = 0, gesture, discoveredWeight = false, discoveredOffset = false;
  const proof = setupProof(panel(3), { math,on,getOutline:()=>outline });

  const slice = find('[data-lb-plot="slice"]');
  const sectionControl = find("[data-sections]");
  function drawSlice() {
    if (!sectionControl.open) return;
    const apex = { x:Number(stage.dataset.x), y:Number(stage.dataset.y) };
    const ref = { x:START.x,y:apex.y };
    const fraction = Number(find("[data-fraction]").value)/100;
    const a = crossSection(ref,fraction), b = crossSection(apex,fraction);
    slice.innerHTML = gridPath
      + `<polygon class="lbs-outline lbs-reference" points="${vertices([{x:2,y:0},{x:8,y:0},ref])}"/>`
      + `<polygon class="lbs-outline" points="${vertices([{x:2,y:0},{x:8,y:0},apex])}"/>`
      + `<path class="lbs-section-guide" d="M${sx(0)} ${sy(a.y)}H${sx(10)}"/>`
      + `<path class="lbs-section-ref" d="M${sx(a.left)} ${sy(a.y)-3}H${sx(a.right)}"/>`
      + `<path class="lbs-section-current" d="M${sx(b.left)} ${sy(b.y)+3}H${sx(b.right)}"/>`;
    write(panel(0),"level",number(a.y));
    write(panel(0),"left",number(a.right-a.left));
    write(panel(0),"right",number(b.right-b.left));
  }
  const watch = new MutationObserver(drawSlice);
  watch.observe(stage,{attributes:true,attributeFilter:["data-x","data-y"]});
  on(sectionControl,"toggle",drawSlice);
  on(find("[data-fraction]"),"input",drawSlice);

  for (const [i,sample] of weightSamples.entries()) {
    find(`[data-lb-plot="weight${i}"]`).innerHTML = gridPath
      + `<polygon class="lbs-face" points="${vertices([{x:2,y:0},{x:8,y:0},sample.apex])}"/>` + marks(sample.points.filter(p=>p.kind!=="outside"));
    for (const [,key] of metrics) write(panel(1),key+i,sample[key]);
  }
  const weight = find("[data-weight]"), offset = find("[data-offset]");
  const weightCue = find("[data-weight-cue]");
  function drawWeight() {
    for (const [i,sample] of weightSamples.entries()) {
      const measure = pointWeight(sample,Number(weight.value));
      const area = sample.area + Number(offset.value);
      find(`[data-point-bar="${i}"]`).style.width = percent(measure);
      find(`[data-area-bar="${i}"]`).style.width = percent(area);
      write(panel(1),`weight${i}`,number(measure));
      write(panel(1),`corrected${i}`,number(area));
    }
    write(panel(1),"weight-input",number(Number(weight.value)));
    write(panel(1),"offset-input",number(Number(offset.value)));
  }
  on(weight,"input",drawWeight);
  on(offset,"input",drawWeight);
  on(find("[data-match-weight]"),"click",()=>{
    const delta = pointWeight(weightSamples[0],Number(weight.value))-pointWeight(weightSamples[1],Number(weight.value));
    if (Math.abs(delta) > 1e-9) {
      weightCue.textContent = delta > 0 ? "配置1の点の帯が長い。縁の重みを小さくします。" : "配置2の点の帯が長い。縁の重みを大きくします。";
      return;
    }
    discoveredWeight = true;
    offset.disabled = false;
    find("[data-match-offset]").disabled = false;
    weightCue.textContent = "内点+2と境界点−4が、縁の重み 1/2 で釣り合います。次は、面積の帯に足りない長さを探します。";
  });
  on(find("[data-match-offset]"),"click",()=>{
    if (!discoveredWeight) return;
    const delta = pointWeight(weightSamples[0],Number(weight.value))-(weightSamples[0].area+Number(offset.value));
    if (Math.abs(Number(weight.value)-.5) > 1e-9) {
      weightCue.textContent = "まず二つの点の帯を同じ長さに戻します。";
    } else if (Math.abs(delta) > 1e-9) {
      weightCue.textContent = delta > 0 ? "面積の帯はまだ短い。補正を大きくします。" : "面積の帯が長すぎます。補正を小さくします。";
    } else {
      discoveredOffset = true;
      weightCue.textContent = "補正 1 で両方の帯が一致。点の重みの和から1を引くと面積になります。";
      reveal();
    }
  });
  drawWeight();

  const freeBoard = find('[data-lb-plot="free"]');
  const handles = find(".lbs-vertices");
  const freeCue = find("[data-free-cue]");
  const vertexButtons = () => [...handles.querySelectorAll("[data-vertex]")];
  function drawFree(preview) {
    const data = measurePolygon(outline);
    freeBoard.innerHTML = gridPath + `<polygon class="lbs-face" points="${vertices(outline)}"/>` + marks(data.points)
      + (preview ? `<path class="lbs-proposed" d="M${at(outline[activeVertex])}L${at(preview)}"/>` : "");
    if (vertexButtons().length !== outline.length) {
      handles.innerHTML = outline.map((_,i)=>`<button type="button" data-vertex="${i}"></button>`).join("");
    }
    for (const [i,button] of vertexButtons().entries()) {
      const p = outline[i];
      button.style.setProperty("--x",`${sx(p.x)/board.width*100}%`);
      button.style.setProperty("--y",`${sy(p.y)/board.height*100}%`);
      button.setAttribute("aria-label",`頂点 ${i+1}、座標 ${p.x}、${p.y}`);
      button.setAttribute("aria-pressed",String(i===activeVertex));
    }
    for (const [,key] of metrics) write(panel(2),key,data[key]);
    find("[data-vertex-remove]").disabled = outline.length<=3;
    find("[data-vertex-add]").disabled = outline.length>=(GRID.width+1)*(GRID.height+1);
  }
  function move(index,next) {
    const prior = outline;
    outline = moveVertex(outline,index,next);
    drawFree(outline===prior ? next : undefined);
    return outline!==prior;
  }
  on(handles,"keydown",event=>{
    const button = event.target.closest("[data-vertex]");
    if(!button || !steps[event.key]) return;
    event.preventDefault();
    activeVertex = Number(button.dataset.vertex);
    const p = outline[activeVertex], [dx,dy] = steps[event.key];
    if (move(activeVertex,{x:p.x+dx,y:p.y+dy})) freeCue.textContent = "頂点を格子上で移動しました。";
    else { drawFree(); freeCue.textContent = "この位置には頂点を置けません。"; }
  });
  // A grip is a drag surface, so suppress its compatibility mouse gesture.
  // The Pointer Events above still handle motion; nearby controls keep native taps.
  handles.addEventListener("touchstart",event=>{
    if (event.target.closest("[data-vertex]")) event.preventDefault();
  },{ passive:false,signal:events.signal });
  on(handles,"pointerdown",event=>{
    const button = event.target.closest("[data-vertex]");
    if (!button || event.button !== 0 || gesture) return;
    activeVertex = Number(button.dataset.vertex);
    button.focus({ preventScroll:true });
    gesture = { id:event.pointerId, before:outline };
    handles.setPointerCapture(event.pointerId);
    drawFree();
  });
  on(handles,"pointermove",event=>{
    if(gesture?.id!==event.pointerId) return;
    const p = coordinate(event,freeBoard);
    const x = Math.max(0,Math.min(GRID.width,Math.round((p.x-board.left)/board.step)));
    const y = Math.max(0,Math.min(GRID.height,Math.round((board.bottom-p.y)/board.step)));
    move(activeVertex,{x,y});
  });
  for (const type of ["pointerup","pointercancel","lostpointercapture"]) on(handles,type,event=>{
    if(gesture?.id!==event.pointerId) return;
    if (type !== "pointerup") outline = gesture.before;
    const moved = outline!==gesture.before;
    gesture = undefined;
    drawFree();
    if (moved) freeCue.textContent = "頂点を格子上で移動しました。";
  });
  on(handles,"click",event=>{
    const button = event.target.closest("[data-vertex]");
    if (button) { activeVertex = Number(button.dataset.vertex); drawFree(); }
  });
  on(find("[data-outline]"),"change",event=>{
    outline = outlines[event.target.value];
    activeVertex = 0;
    drawFree();
  });
  on(find("[data-vertex-add]"),"click",()=>{
    const next = insertVertex(outline,activeVertex);
    if (next===outline) { freeCue.textContent = "この辺の近くに頂点を増やせません。"; return; }
    outline = next;
    activeVertex++;
    drawFree();
    vertexButtons()[activeVertex].focus();
    freeCue.textContent = "新しい頂点を選択しました。そのまま移動できます。";
  });
  on(find("[data-vertex-remove]"),"click",()=>{
    const next = deleteVertex(outline,activeVertex);
    if(next===outline) { freeCue.textContent = "この頂点を外すと単純な輪郭になりません。"; return; }
    outline = next;
    activeVertex = Math.min(activeVertex,outline.length-1);
    drawFree();
    vertexButtons()[activeVertex].focus();
    freeCue.textContent = "頂点を一つ削除しました。";
  });
  drawFree();

  const opened = new Set();
  function drawHoles() {
    const holes = openings.filter((_,i)=>opened.has(i));
    const faces = rectilinearMesh(holes);
    const data = measurePolygon(outer,holes);
    const stats = meshStatistics(faces);
    find('[data-lb-plot="holes"]').innerHTML = gridPath
      + `<path class="lbs-face" fill-rule="evenodd" d="${[outer,...holes].map(path).join("")}"/>`
      + stats.edges.map(({a,b,count})=>`<path class="lbs-edge" data-count="${count}" d="M${at(a)}L${at(b)}"/>`).join("")
      + marks(data.points);
    for(const [key,value] of Object.entries({
      area:data.area,interior:data.interior,boundary:data.boundary,holes:holes.length,chi:stats.chi,
      v:stats.vertices.length,e:stats.edges.length,t:stats.triangles,
    })) write(panel(4),key,value);
  }
  for(const button of studio.querySelectorAll("[data-hole]")) on(button,"click",()=>{
    const i = Number(button.dataset.hole);
    if (opened.has(i)) opened.delete(i); else opened.add(i);
    button.setAttribute("aria-pressed",String(opened.has(i)));
    drawHoles();
  });
  drawHoles();

  const tabs = [...studio.querySelectorAll("[data-stage]")];
  for(const tab of tabs) on(tab,"click",()=>{
    const next = Number(tab.dataset.stage);
    if (selected===next) return;
    if (selected===3) proof.stop();
    panel(selected).hidden = true;
    tabs[selected].setAttribute("aria-pressed","false");
    selected = next;
    if(next===3) proof.sync();
    panel(next).hidden = false;
    tab.setAttribute("aria-pressed","true");
    if (next===0) {
      if (discoveredOffset) reveal();
      drawSlice();
    }
    void math.render(panel(next));
  });

  return { destroy() { watch.disconnect(); proof.stop(); } };
}

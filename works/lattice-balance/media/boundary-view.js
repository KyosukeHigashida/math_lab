import { boundaryState, location, openings, pointKey } from "./geometry.js";
import { at, attributes, board, gridPath, metricRow, path, plot, pointLayer, svgNode, sx, sy, titleRow, write } from "./drawing.js";

export function boundaryMarkup() {
  return `${titleRow(5,"境界と定数","hero-chi")}
    <div class="lbs-boundary-plane">
      ${plot("boundary","領域と余白を朱の色面と藍の境界で示す平面図")}
      ${openings.map((region,i)=>`<button type="button" data-region="${i}" aria-label="${i ? "右" : "左"}の区画を領域に含める" aria-pressed="false" style="--x:${sx(region[0].x+1)/board.width*100}%;--y:${sy(3)/board.height*100}%"></button>`).join("")}
    </div>
    ${metricRow([["境界成分 b","components"],["オイラー標数 χ","chi"],["補正項","correction"]],"境界成分の計測")}
    <div class="lbs-tools lbs-topology-tools">
      <label><input type="checkbox" data-mesh-overlay> 分割線を重ねる</label>
      <div data-tex="\\chi=2-b,\\quad A=I+\\frac B2-\\chi"></div>
    </div>
    <p class="lbs-support">中央の二つの区画を選ぶと領域への所属が変わります。閉じた線を外周から数えてみてください。</p>
    <details class="lbs-topology-detail"><summary>面積と格子点の計測</summary>
      ${metricRow([["内点 I","interior"],["境界点 B","boundary"],["面積 A","area"]],"領域の内点、境界点、面積")}
    </details>`;
}

export function setupBoundary(panel,{on}) {
  const find=selector=>panel.querySelector(selector);
  const surface=find("[data-lb-plot=boundary]");
  const reduce=matchMedia("(prefers-reduced-motion: reduce)");
  const excluded=new Set([0,1]);
  const sheet=(x,y,w,h,kind)=>`<rect x="${sx(x)}" y="${sy(y+h)}" width="${w*board.step}" height="${h*board.step}" ${kind}/>`;
  surface.innerHTML=gridPath+`<defs><mask id="lattice-membership" maskUnits="userSpaceOnUse" x="0" y="0" width="${board.width}" height="${board.height}">
    ${sheet(0,0,10,6,'fill="white"')}
    ${openings.map((p,i)=>sheet(p[0].x,2,2,2,`fill="black" data-ink-region="${i}"`)).join("")}</mask></defs>
    ${sheet(0,0,10,6,'class="lbs-ink-plane" mask="url(#lattice-membership)"')}
    <g data-topology-mesh></g>${openings.map((p,i)=>`<path class="lbs-region-loop" data-loop="${i}" d="${path(p)}"/>`).join("")}
    <g data-topology-points></g>`;
  const points=pointLayer(find("[data-topology-points]"));
  const edges=find("[data-topology-mesh]");
  const edgeNodes=new Map();
  const overlay=find("[data-mesh-overlay]");
  let classifyTimer, readTimer;
  for (const edge of boundaryState(new Set()).mesh.edges) {
    const node=svgNode(edges,"path",{class:"lbs-topology-edge",d:`M${at(edge.a)}L${at(edge.b)}`});
    edgeNodes.set(edge.id,node);
  }
  function settled(data) {
    for (const [key,node] of points) {
      const point=pointLocations.get(key);
      const loop=Array.from(excluded).some(i=>location(openings[i],point)==="boundary");
      const kind=loop ? "boundary" : overlay.checked ? dataKinds.get(key) || "outside" : "silent";
      attributes(node,{"data-kind":kind,"data-loop-point":loop});
    }
    const remaining=new Set(data.mesh.edges.map(edge=>edge.id));
    for (const [key,node] of edgeNodes) attributes(node,{"data-visible":overlay.checked && remaining.has(key)});
  }
  function read(data) {
    for (const key of ["area","boundary","interior","components"]) write(panel,key,data[key]);
    const signed=n=>n>0 ? `+${n}` : n<0 ? `−${-n}` : "0";
    write(panel,"chi",data.chi<0 ? "−1" : data.chi);
    write(panel,"hero-chi",data.chi<0 ? "−1" : data.chi);
    write(panel,"correction",signed(data.correction));
  }
  const pointLocations=new Map([...points.keys()].map(key=>{
    const [x,y]=key.split(",").map(Number);
    return [key,{x,y}];
  }));
  let dataKinds;
  function update(animate) {
    clearTimeout(classifyTimer); clearTimeout(readTimer);
    const data=boundaryState(excluded);
    dataKinds=new Map(data.points.map(p=>[pointKey(p),p.kind]));
    for (const [i] of openings.entries()) {
      const member=!excluded.has(i), button=find(`[data-region="${i}"]`);
      attributes(find(`[data-ink-region="${i}"]`),{"data-member":member});
      attributes(find(`[data-loop="${i}"]`),{"data-member":member});
      attributes(button,{"aria-pressed":member,"aria-label":`${i ? "右" : "左"}の区画を領域${member ? "から外す" : "に含める"}`});
    }
    if (!animate || reduce.matches) { settled(data); read(data); return; }
    classifyTimer=setTimeout(()=>settled(data),125);
    readTimer=setTimeout(()=>read(data),260);
  }
  for (const [i] of openings.entries()) {
    const button=find(`[data-region="${i}"]`);
    const preview=active=>find(`[data-loop="${i}"]`).toggleAttribute("data-preview",active);
    on(button,"pointerenter",()=>preview(true)); on(button,"pointerleave",()=>preview(false));
    on(button,"focus",()=>preview(true)); on(button,"blur",()=>preview(false));
    on(button,"click",()=>{
      if (excluded.has(i)) excluded.delete(i); else excluded.add(i);
      update(true);
    });
  }
  on(overlay,"change",()=>update(false));
  update(false);
  return { destroy(){clearTimeout(classifyTimer);clearTimeout(readTimer);} };
}

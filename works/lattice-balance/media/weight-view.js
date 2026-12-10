import { plot, gridPath, metricRow, titleRow, vertices, write } from "./drawing.js";
import { BASE, measureTriangle } from "../model.js";

const comparisons = [
  [{x:4,y:4},{x:5,y:4}],
  [{x:3,y:4},{x:6,y:4}],
  [{x:5,y:3},{x:4,y:5}],
];
const rulerMax = 24;
const family = ["A","B"];
const percent = count=>`${count / rulerMax * 100}%`;
const rounded = n=>Number(n.toFixed(2));

export function weightMarkup() {
  return `${titleRow(2,"重みの発見","weight-input")}
    <p class="lbs-support lbs-instruction">赤い区画一つは内点1個、青い区画一つは境界点1個です。A と B は同じ底辺を持ちます。初めの組では高さも同じです。赤の幅を1に固定し、青の幅だけを変えて二本の帯が揃う値を探します。</p>
    <div class="lbs-weight-composition">
      ${family.map((label,i)=>`<div class="lbs-weight-pair">
        <figure><figcaption>配置 ${label}</figcaption>${plot(`weight${i}`,`配置 ${label} の三角形と格子点`)}</figure>
        <div><div class="lbs-bandline"><b>${label}</b><div class="lbs-band" data-band="${i}"></div></div>
        <div class="lbs-bandline lbs-pair-area"><b>面積</b><div class="lbs-band" data-pair-area="${i}"><i></i><i></i></div></div></div>
      </div>`).join("")}
      <div class="lbs-band-connector"></div>
      <div class="lbs-bandline lbs-area-reserve"><b>面積</b><div class="lbs-band" data-area-band><i></i><i></i></div></div>
      <div class="lbs-weight-scale" aria-hidden="true">${Array.from({length:rulerMax+1},(_,i)=>
        `<i style="left:${percent(i)}" data-major="${i%4===0}">${i%4===0 ? `<span>${i}</span>` : ""}</i>`).join("")}</div>
    </div>
    ${metricRow([["配置 A","weight0"],["配置 B","weight1"],["長さの差","weight-gap"]],"帯の長さ")}
    <div class="lbs-weight-task">
      <label class="lbs-slider">境界点の重み <input type="range" aria-label="境界点の重み" min="0" max="1" step=".05" value="1" data-weight></label>
      <label class="lbs-slider" data-offset-control>面積に足す補正 <input type="range" min="0" max="2" step=".05" value="0" data-offset disabled><output data-out="offset-input"></output></label>
    </div>
    <p class="lbs-support lbs-measure-cue" role="status" data-weight-cue></p>
    <div class="lbs-tools lbs-transfer"><label>比較する配置 <select data-weight-pair disabled><option value="0">同じ高さ、横に一目盛</option><option value="1">同じ高さ、横に三目盛</option><option value="2">高さ3と5、それぞれの面積との差</option></select></label></div>
    <details class="lbs-lesson-note"><summary>帯を比べる理由</summary>
      <p>面積が同じ二つの三角形で、A から B に移ると内点が2個増え、境界点が4個減ります。青い区画を赤の半分の幅にすると、増えた分と減った分が釣り合い、どちらの帯も13になります。面積は12なので、面積の帯に1を足すと両方に届きます。点の重みから面積を出すときは、この1を引きます。</p>
      <p>高さが違う組では面積も違います。二配置の帯同士より、各配置で点の帯と面積の帯の間にどれだけ差があるかを比べます。</p>
    </details>`;
}

export function setupWeight(panel,{on,reveal}) {
  const find=selector=>panel.querySelector(selector);
  const composition=find(".lbs-weight-composition");
  const weight=find("[data-weight]"), offset=find("[data-offset]"), pair=find("[data-weight-pair]");
  const cue=find("[data-weight-cue]");
  const connector=find(".lbs-band-connector");
  const bands=[find('[data-band="0"]'),find('[data-band="1"]')];
  let discovered=false, offsetDiscovered=false, samples, focused, marker=0;
  function sizeConnector() {
    const host=composition.getBoundingClientRect(), [a,b]=bands.map(node=>node.getBoundingClientRect());
    connector.style.left=`${a.x-host.x+a.width*marker}px`;
    connector.style.top=`${a.bottom-host.y}px`;
    connector.style.height=`${Math.max(0,b.y-a.bottom)}px`;
  }
  const resize=new ResizeObserver(sizeConnector);
  resize.observe(composition);

  function highlight(key) {
    if (focused) for (const node of panel.querySelectorAll(`[data-unit="${focused}"]`)) node.removeAttribute("data-highlight");
    focused=key;
    if (key) for (const node of panel.querySelectorAll(`[data-unit="${key}"]`)) node.setAttribute("data-highlight","");
  }
  function drawPair() {
    highlight();
    samples=comparisons[Number(pair.value)].map(apex=>({apex,...measureTriangle(apex)}));
    for (const [i,sample] of samples.entries()) {
      const points=sample.points.filter(p=>p.kind!=="outside").sort((a,b)=>Number(a.kind==="boundary")-Number(b.kind==="boundary"));
      find(`[data-band="${i}"]`).innerHTML=points.map((p,j)=>
        `<button type="button" class="lbs-unit" data-kind="${p.kind}" data-unit="${i}-${j}" aria-label="配置 ${family[i]} の${p.kind==="interior" ? "内点" : "境界点"} ${p.x}、${p.y}" tabindex="${j===0 ? 0 : -1}"></button>`).join("");
      find(`[data-lb-plot="weight${i}"]`).innerHTML=gridPath
        + `<polygon class="lbs-free-outline" points="${vertices([...BASE,sample.apex])}"/>`
        + points.map((p,j)=>`<circle class="lbs-dot" data-unit="${i}-${j}" data-kind="${p.kind}" cx="${18+36*p.x}" cy="${234-36*p.y}" r="4.3"/>`).join("");
    }
  }
  function draw(commit=false) {
    const w=Number(weight.value), c=Number(offset.value);
    const values=samples.map(({interior,boundary})=>rounded(interior+w*boundary));
    const different=samples[0].area!==samples[1].area;
    const gap=rounded(Math.abs(values[0]-values[1]));
    const differences=values.map((value,i)=>rounded(value-samples[i].area));
    const aligned=!different && gap===0 && samples[0].boundary!==samples[1].boundary;
    const corrected=differences.every(value=>value===c);
    if (commit && Number(pair.value)===0 && aligned) discovered=true;
    if (commit && discovered && aligned && w===.5 && corrected && !offsetDiscovered) {
      offsetDiscovered=true;
      reveal();
    }
    offset.disabled=!discovered;
    pair.disabled=!offsetDiscovered;
    composition.style.setProperty("--weight",w);
    marker=values[0]/rulerMax;
    sizeConnector();
    composition.style.setProperty("--area",percent(samples[0].area));
    composition.style.setProperty("--correction",percent(c));
    composition.dataset.aligned=String(aligned && (commit || discovered));
    composition.dataset.discovered=String(discovered);
    composition.dataset.different=String(different);
    composition.dataset.corrected=String(discovered && corrected && (aligned || different));
    for (const [i,sample] of samples.entries()) {
      find(`[data-pair-area="${i}"]`).style.setProperty("--pair-area",percent(sample.area));
    }
    write(panel,"weight-input",w.toFixed(2));
    write(panel,"offset-input",c.toFixed(2));
    write(panel,"weight0",values[0]); write(panel,"weight1",values[1]);
    write(panel,"weight-gap",different ? differences.join(" / ") : gap);
    find('[data-out="weight-gap"]').closest("div").querySelector("dt").textContent=different ? "各配置の点 − 面積" : "長さの差";
    const text=different ? "高さ3と5では面積が異なります。各配置で点から測った値と面積との差を比べます。"
      : discovered
      ? aligned
        ? corrected ? `重み ${w}、補正 ${c}。三本の帯がそろいました。`
          : "点の帯が揃いました。次は黒い面積の帯に足す値を調べます。"
        : "二本の帯の終端がずれています。青の区画の幅を変えて比べます。"
      : "同じ面積の三角形です。赤い幅は1です。青い幅を変えて二本の帯の終端を見ます。";
    if (commit || !cue.textContent) cue.textContent=text;
  }
  for (const control of [weight,offset]) {
    on(control,"input",()=>draw());
    on(control,"change",()=>draw(true));
  }
  on(pair,"change",()=>{drawPair();draw(true);});
  on(panel,"pointerover",event=>{ const node=event.target.closest("[data-unit]"); if (node) highlight(node.dataset.unit); });
  on(panel,"pointerleave",()=>highlight());
  on(panel,"click",event=>{const node=event.target.closest("[data-unit]"); if (node) highlight(node.dataset.unit);});
  on(panel,"focusin",event=>{ if (event.target.dataset.unit) highlight(event.target.dataset.unit); });
  on(panel,"keydown",event=>{
    const node=event.target.closest(".lbs-unit");
    if (!node || !["ArrowRight","ArrowLeft"].includes(event.key)) return;
    const adjacent=event.key==="ArrowRight" ? node.nextElementSibling : node.previousElementSibling;
    if (!adjacent) return;
    event.preventDefault();
    node.tabIndex=-1; adjacent.tabIndex=0; adjacent.focus({preventScroll:true});
  });
  drawPair(); draw();
  return {destroy(){resize.disconnect();}};
}

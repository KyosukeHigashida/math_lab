import {
  edgeKey, initialMesh, lemmaCases, measurePolygon, meshChoices, meshStatistics, parallelogram, refineMesh, pointKey,
} from "./geometry.js";
import { at, gridPath, metricRow, plot, sx, sy, vertices, write } from "./drawing.js";

const facesLabel = ["最小三角形", "三角形分割", "辺の数え方", "オイラー標数", "等式を組み合わせる", "面積に戻す"];
const notes = [
  "余分な点が対角線の外なら、中心について点対称に移すと三角形に入ります。",
  "頂点を選んで耳を切るか、格子点を選んで周囲の三角形を分けます。面積はそのままです。",
  "内側の辺は両側の三角形が数え、外周の辺は内側の一枚だけが数えます。",
  "頂点・辺・面の増え方を確かめます。穴のない一枚では、どの分割でも差は1です。",
  "格子点をすべて頂点に使ったので V = I + B。境界の一区間は隣り合う格子点の間の辺で、外周を一周すると区間数は B です。",
  "全格子点を頂点に使うと各三角形は最小です。一枚が半分なので、枚数の半分が面積になります。",
];
const formulas = [
  [], [],
  ["3T=2(E-B)+B", "E=\\frac{3T+B}{2}"],
  ["\\chi=V-E+F=1"],
  ["\\chi=(I+B)-\\frac{3T+B}{2}+T", "\\chi=I+\\frac B2-\\frac T2"],
  ["A=\\frac T2", "A=I+\\frac B2-\\chi"],
];
const proofMetrics = [["頂点 V","v"],["辺 E","e"],["面 F","f"],["差 χ","chi"]];

export function proofMarkup() {
  return `<div class="lbs-heading"><h2 data-proof-title></h2><span class="lbs-counter" data-proof-index></span></div>
    <p class="lbs-support" data-proof-note></p>
    <div class="lbs-lemma" data-lemma>
      ${plot("lemma","最小格子三角形と半開の平行四辺形")}
      <div class="lbs-tools">
        <label>三角形 <select data-lemma-case><option value="extra">格子点を含む</option><option value="primitive">最小</option></select></label>
        <button type="button" data-reflect>点を対称移動</button>
      </div>
      <p class="lbs-support" role="status" data-lemma-result></p>
      <details><summary>最小三角形の面積が半分になる理由</summary>
        <p>二辺が作る半開平行四辺形に原点以外の格子点があるとします。点は元の三角形に含まれるか、中心に関する点対称移動で三角形に入ります。どちらの場合も頂点以外に格子点があり、最小ではありません。</p>
        <p>逆に半開領域に原点しかなければ、任意の整数格子点から二辺の整数倍を引いた余りは原点です。標準の二方向も二辺の整数結合で書けるので、二辺を列にした整数行列とその逆行列の行列式はともに整数です。したがって行列式の絶対値、つまり平行四辺形の面積は1。三角形はその半分です。</p>
      </details>
    </div>
    <div data-mesh hidden>
      <div class="lbs-mesh-plane">${plot("mesh","分割された格子多角形。候補は下の操作と図中の点から選べます。")}<div class="lbs-mesh-targets"></div></div>
      ${metricRow(proofMetrics,"分割の頂点・辺・面")}
      <div class="lbs-mesh-counts"><button type="button" data-edge-case="2" aria-pressed="true">内辺 <output data-out="internal"></output> × 2</button><button type="button" data-edge-case="1" aria-pressed="false">境界辺 <output data-out="boundary"></output> × 1</button><span>辺の数え上げ <output data-out="incidence"></output></span></div>
      <div class="lbs-tools" data-mesh-tools>
        <label>切る頂点・加える点 <select data-mesh-choice></select></label>
        <button type="button" data-mesh-step>一手</button>
        <button type="button" data-mesh-auto aria-pressed="false">自動で分割</button>
        <button type="button" data-mesh-reset>分割を戻す</button>
      </div>
      <p class="lbs-support lbs-mesh-status" role="status" data-mesh-status></p>
      <div class="lbs-formulas" aria-label="段階ごとの等式" data-proof-formulas><div data-display="true"></div><div data-display="true"></div></div>
    </div>
    <div class="lbs-tools lbs-proof-nav">
      <button type="button" data-proof-prev>前へ</button>
      <button type="button" data-proof-next>次へ</button>
    </div>`;
}

export function setupProof(panel, { math, on, getOutline }) {
  const find = selector => panel.querySelector(selector);
  const lemma = find('[data-lemma]'), lemmaBoard = find('[data-lb-plot="lemma"]');
  lemmaBoard.setAttribute("viewBox","0 108 193 144");
  const mesh = find('[data-mesh]'), meshBoard = find('[data-lb-plot="mesh"]');
  const targets = find(".lbs-mesh-targets");
  const choicesInput = find("[data-mesh-choice]");
  const auto = find("[data-mesh-auto]");
  const reflect = find("[data-reflect]");
  let step = 0, lastOutline, faces, pts, choices = [], chosen, timer = 0, running = false, reflected = false;
  let change = "", edgeCase = 2, trace = [];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");

  function drawLemma() {
    const {o,u,v,sum,determinant,representatives,outside,reflected:mirror} =
      parallelogram(lemmaCases[find("[data-lemma-case]").value]);
    lemmaBoard.innerHTML = gridPath
      + `<polygon class="lbs-lemma-parallel" points="${vertices([o,u,sum,v])}"/><polygon class="lbs-face" points="${vertices([o,u,v])}"/>`
      + representatives.map(p=>`<circle class="lbs-representative" cx="${sx(p.x)}" cy="${sy(p.y)}" r="4"/>`).join("")
      + (outside ? `<circle class="lbs-lemma-origin" cx="${sx(outside.x)}" cy="${sy(outside.y)}" r="7"/>` : "")
      + (mirror && reflected ? `<path class="lbs-lemma-route" d="M${at(outside)}L${at(mirror)}"/><circle class="lbs-lemma-point" cx="${sx(mirror.x)}" cy="${sy(mirror.y)}" r="7" style="--dx:${sx(outside.x)-sx(mirror.x)}px;--dy:${sy(outside.y)-sy(mirror.y)}px"/>` : "");
    reflect.disabled = !outside || reflected;
    find("[data-lemma-result]").textContent = `平行四辺形の面積 ${determinant} ／ 三角形の面積 ${determinant / 2}`
      + (reflected ? "。点対称の像も格子点です。" : "");
  }

  function updateMesh() {
    const stats = meshStatistics(faces);
    choices = meshChoices(faces,pts);
    if (!choices.some(choice=>choice.id === chosen)) chosen = choices[0]?.id;
    const outline = lastOutline;
    const track = choices.find(choice=>choice.id===chosen);
    const countEdges = step === 2;
    const example = countEdges && stats.edges.find(edge=>edge.count===edgeCase);
    const adjacentToExample = face => Boolean(example && [example.a,example.b].every(end=>face.some(p=>pointKey(p)===pointKey(end))));
    meshBoard.innerHTML = gridPath
      + faces.map(face=>`<polygon class="lbs-face" data-edge-owner="${Boolean(adjacentToExample(face))}" points="${vertices(face)}"/>`).join("")
      + stats.edges.map(({a,b,count}) =>
        `<path class="lbs-edge" data-count="${count}" d="M${at(a)}L${at(b)}"/>`).join("")
      + (example ? `<path class="lbs-edge-example" d="M${at(example.a)}L${at(example.b)}"/>`
        + `<text class="lbs-edge-count" x="${(sx(example.a.x)+sx(example.b.x))/2}" y="${(sy(example.a.y)+sy(example.b.y))/2-3}">${edgeCase}</text>` : "")
      + ((step === 1 || step === 3) ? trace.map(({a,b})=>`<path class="lbs-edge-trace" d="M${at(a)}L${at(b)}"/>`).join("") : "")
      + `<polygon class="lbs-outline" points="${vertices(outline)}"/>`
      + stats.vertices.map(p=>`<circle class="lbs-mesh-dot" cx="${sx(p.x)}" cy="${sy(p.y)}" r="2.9"/>`).join("")
      + (track?.diagonal && step === 1
        ? `<path class="lbs-proposed" d="M${at(track.diagonal[0])}L${at(track.diagonal[1])}"/>` : "");
    meshBoard.dataset.edgeCount = String(countEdges);
    targets.innerHTML = step === 1 ? choices.map(choice =>
      `<button type="button" class="lbs-mesh-hit" tabindex="-1" data-mesh-point="${choice.id}"
       aria-label="${choice.kind === "ear" ? "頂点で切る" : "格子点を加える"} (${choice.point.x}, ${choice.point.y})"
       data-active="${choice.id === chosen}" style="--x:${sx(choice.point.x) / 3.96}%;--y:${sy(choice.point.y) / 2.52}%"></button>`).join("") : "";
    const list = choices.map(choice=>`<option value="${choice.id}">${choice.kind === "ear" ? "頂点" : "格子点"} (${choice.id})</option>`).join("");
    if (choicesInput.dataset.options !== list) {
      choicesInput.innerHTML = list || "<option>分割済み</option>";
      choicesInput.dataset.options = list;
    }
    if (chosen) choicesInput.value = chosen;
    const canEdit = step === 1 || step === 3;
    choicesInput.disabled = !choices.length || !canEdit;
    find("[data-mesh-step]").disabled = !choices.length || !canEdit;
    auto.disabled = !choices.length || !canEdit;
    find("[data-mesh-reset]").disabled = !canEdit;
    for (const [key,value] of Object.entries({
      v:stats.vertices.length,e:stats.edges.length,f:stats.faceCount,chi:stats.chi,
      internal:stats.internalEdges,boundary:stats.boundaryEdges,
      incidence:2*stats.internalEdges+stats.boundaryEdges,
    })) write(panel,key,value);
    const status = find("[data-mesh-status]");
    const text = change || (choices.length
      ? `まだ分割できます。面積は ${measurePolygon(lastOutline).area}。`
      : `最小三角形 ${stats.triangles} 枚。面積は ${measurePolygon(lastOutline).area}。`);
    if (status.textContent !== text) status.textContent = text;
  }

  function stop() {
    clearTimeout(timer);
    timer = 0;
    running = false;
    auto.setAttribute("aria-pressed","false");
    auto.textContent = "自動で分割";
  }

  function take(id = chosen) {
    const choice = choices.find(item=>item.id===id);
    if (!choice) return;
    const before = meshStatistics(faces);
    faces = refineMesh(faces,choice);
    const after = meshStatistics(faces);
    const oldEdges = new Set(before.edges.map(({a,b})=>edgeKey(a,b)));
    trace = after.edges.filter(({a,b})=>!oldEdges.has(edgeKey(a,b)));
    const delta = (a,b) => a===b ? "±0" : `${a>b ? "+" : "−"}${Math.abs(a-b)}`;
    if (!running) change = `頂点 ${delta(after.vertices.length,before.vertices.length)} ／ 辺 ${delta(after.edges.length,before.edges.length)} ／ 面 ${delta(after.faceCount,before.faceCount)}。差は ${after.chi}。`;
    if (!meshChoices(faces,pts).length) { stop(); change = ""; }
    updateMesh();
  }

  function automatic(then) {
    stop();
    running = true;
    change = "自動分割中。頂点・辺・面の差を比べます。";
    auto.setAttribute("aria-pressed","true");
    auto.textContent = "自動を止める";
    function advance() {
      if (!running) return;
      take();
      if (running) timer = setTimeout(advance,reduce.matches ? 38 : 180);
      else if (then) then();
    }
    advance();
  }

  function show() {
    find("[data-proof-title]").textContent = facesLabel[step];
    find("[data-proof-index]").textContent = `${step+1} / ${facesLabel.length}`;
    find("[data-proof-note]").textContent = notes[step];
    lemma.hidden = step !== 0;
    mesh.hidden = step === 0;
    find("[data-mesh-tools]").hidden = step !== 1 && step !== 3;
    find(".lbs-mesh-counts").hidden = step !== 2;
    find("[data-proof-prev]").disabled = step === 0;
    find("[data-proof-next]").disabled = step === facesLabel.length-1;
    if (step === 0) drawLemma(); else updateMesh();
    for (const [i,line] of [...find("[data-proof-formulas]").children].entries()) {
      line.hidden = !formulas[step][i];
      if (formulas[step][i] && line.dataset.tex !== formulas[step][i]) line.dataset.tex = formulas[step][i];
      if (!formulas[step][i]) delete line.dataset.tex;
    }
    void math.render(panel);
  }

  function start(outline) {
    if (outline === lastOutline) return;
    stop();
    lastOutline = outline;
    faces = initialMesh(outline);
    pts = measurePolygon(outline).points;
    chosen = undefined;
    change = "";
    trace = [];
    step = 0;
    show();
  }

  function navigate(next) {
    if ([2,4,5].includes(next) && choices.length) {
      automatic(()=>{ step = next; show(); });
      return;
    }
    stop();
    step = next;
    show();
  }
  on(find("[data-proof-prev]"),"click",()=>navigate(step-1));
  on(find("[data-proof-next]"),"click",()=>navigate(step+1));
  for (const button of panel.querySelectorAll("[data-edge-case]")) on(button,"click",()=>{
    edgeCase = Number(button.dataset.edgeCase);
    for (const item of panel.querySelectorAll("[data-edge-case]")) item.setAttribute("aria-pressed",String(item===button));
    updateMesh();
  });
  on(find("[data-lemma-case]"),"change",()=>{ reflected = false; drawLemma(); });
  on(reflect,"click",()=>{ reflected = true; drawLemma(); });
  on(choicesInput,"change",()=>{ chosen=choicesInput.value; updateMesh(); });
  on(find("[data-mesh-step]"),"click",()=>{ stop(); take(); });
  on(auto,"click",()=>{ if(running) stop(); else automatic(); });
  on(find("[data-mesh-reset]"),"click",()=>{
    stop(); faces=initialMesh(lastOutline); change=""; trace=[]; chosen=undefined; updateMesh();
  });
  on(targets,"click",event=>{
    const button=event.target.closest("[data-mesh-point]");
    if (button) { stop(); take(button.dataset.meshPoint); }
  });

  start(getOutline());
  return { sync:()=>start(getOutline()), stop };
}

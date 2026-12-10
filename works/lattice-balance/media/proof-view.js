import { at, attributes, gridPath, metricRow, plot, svgNode, titleRow, vertices, write } from "./drawing.js";
import { cross, edgeKey, initialMesh, measurePolygon, meshChoices, meshImprovements, meshStatistics, pointKey, preferredMeshChoice, refineMesh } from "./geometry.js";
import { lemmaMarkup, setupLemma } from "./lemma-view.js";

const chapters=["最小三角形","分割と標数","辺の計数","式の変形"];
const labels=[["頂点 V","v"],["辺 E","e"],["面 F","f"],["標数 χ","chi"]];
const faceKey=face=>face.map(pointKey).sort().join("/");
const term=(id,tex,link=id)=>({id,tex,link});
const incidence=[
  term("faces","3T"),term("equals","=","none"),term("internal","2E_{\\mathrm{int}}"),term("plus","+","none"),term("boundary","B"),
];
const formulas=[
  [term("chi","\\chi"),term("equals","=","none"),term("i","I"),term("plusI","+","none"),term("boundary","B"),term("minus","-","none"),term("incidence","\\frac{3T+B}{2}","edges"),term("plusT","+","none"),term("faces","T")],
  [term("chi","\\chi"),term("equals","=","none"),term("i","I"),term("plusI","+","none"),term("boundary","B"),term("minus","-","none"),term("incidence","\\frac{3T}{2}","faces"),term("minusB","-","none"),term("cancelB","\\frac B2","boundary"),term("plusT","+","none"),term("faces","T")],
  [term("chi","\\chi"),term("equals","=","none"),term("i","I"),term("plusI","+","none"),term("boundary","\\frac B2"),term("minus","-","none"),term("faces","\\frac T2")],
  [term("faces","A","area"),term("equals","=","none"),term("i","I"),term("plusI","+","none"),term("boundary","\\frac B2"),term("minus","-","none"),term("chi","\\chi")],
];
const formulaNotes=[
  "オイラー標数は頂点数から辺数を引き、三角形の枚数を足した値です。頂点数を内点と境界点の合計に、辺数を三角形と境界から求めた式に置き換えました。",
  "辺数の分数を、三角形から来た部分と境界点から来た部分に分けます。引く符号は両方にかかります。同じ色の項を見比べます。",
  "境界点は全部から半分を引いて半分が残ります。三角形は一枚分ずつ足し、一枚半ずつ引くので、半分の枚数に負の符号がつきます。",
  "三角形は一枚の面積が半分です。枚数の半分を面積に置き換え、式の両側に面積を足して標数を引きます。外周だけの図形では標数が1なので、点の重みから1を引けば面積になります。",
];
const shortLabel={
  faces:"三角形",edges:"辺",internal:"内辺",boundary:"境界",i:"内点",chi:"オイラー標数",area:"面積",
};

export function proofMarkup() {
  return `${titleRow(4,"証明","proof-hero")}
    <div class="lbs-proof-tabs" aria-label="証明の段階">${chapters.map((label,i)=>
      `<button type="button" data-proof-tab="${i}" aria-pressed="${i===0}" ${i>1 ? "disabled" : ""}>${label}</button>`).join("")}</div>
    <div data-proof-lemma>${lemmaMarkup()}</div>
    <div class="lbs-proof-mesh" data-proof-mesh hidden>
      <p class="lbs-support lbs-instruction" data-proof-purpose="1">内側と輪郭にある格子点をすべて使い、面積が半分の三角形に分けます。一手ずつ進め、頂点・辺・面が何個ずつ増えるか見てください。</p>
      <p class="lbs-support lbs-instruction" data-proof-purpose="2" hidden>小三角形には一枚に三辺あります。共有する辺は両側から二度、外周の辺は一度数えます。図の辺を選び、何枚の三角形が接しているか確かめてください。</p>
      <p class="lbs-support lbs-instruction" data-proof-purpose="3" hidden>面積は小三角形の枚数の半分です。頂点と辺の二つの数え方を組み合わせ、点の数から面積を求めます。</p>
      <div class="lbs-mesh-plane">${plot("mesh","分割の各面、辺、格子点を選べます。")}</div>
      ${metricRow(labels,"頂点・辺・面・オイラー標数")}
      <div class="lbs-proof-area-cue" data-lesson>
        <div class="lbs-mesh-edition" data-mesh-edition>
          <div class="lbs-tools lbs-mesh-choices"><label>分け方・加える点 <select data-mesh-choice></select></label></div>
          <div class="lbs-proof-transport"><button type="button" data-mesh-prev>一手戻る</button><button type="button" data-mesh-step>一手進む</button>
            <button type="button" aria-pressed="false" data-mesh-auto>再生</button><label>速度 <select data-mesh-speed><option value="slow">ゆっくり</option><option value="fast">速く</option></select></label></div>
          <p class="lbs-support lbs-symbols">V は頂点数、E は辺数、F は途中の面の数（分ける前の多角形も一面）です。頂点数から辺数を引いて面数を足した値をオイラー標数 χ と呼びます。</p>
          <div class="lbs-mesh-statement"><span data-tex="\\chi=V-E+F=1"></span><output data-history aria-label="分割の履歴"></output></div>
          <p class="lbs-support lbs-mesh-status" data-mesh-status aria-live="polite"></p>
          <details class="lbs-lesson-note"><summary>どの一手でも標数が変わらない理由</summary>
            <p>分ける前は頂点と辺が同じ数で、面は一つです。対角線を引くと頂点はそのまま、辺と面が一本・一枚ずつ増えるので、足し引きは打ち消し合います。</p>
            <p>面に点を加えると頂点が一つ、辺が三本、面が二枚増えます。境界辺に加えると一つ・二本・一枚、内部辺に加えると両側が分かれて一つ・三本・二枚です。いずれも頂点と面の増加の合計が、辺の増加と等しくなります。分割後の対角線の入れ替えは三つの個数を保ちます。</p>
          </details>
        </div>
        <div data-incidence hidden>
          <p class="lbs-support lbs-symbols">T は完成した小三角形の枚数、E<sub>int</sub> は内部辺の本数、B は境界点の数です。格子点をすべて使った外周では、隣り合う点の間が一本の辺なので、ひと巡りすると境界辺の本数も B になります。</p>
          <div class="lbs-linked-formula" data-incidence-formula aria-label="各項を選べる辺の式"></div>
          <p class="lbs-edge-tally">内辺 <output data-out="internal"></output> × 2　 境界辺 <output data-out="boundary-edges"></output> × 1　 合計 <output data-out="incidence"></output></p>
          <div class="lbs-tools"><label>辺を選ぶ <select data-edge-choice></select></label>
            <label>小三角形を選ぶ <select data-face-choice></select></label></div>
          <p class="lbs-support lbs-measure-cue" data-edge-description>図の辺を選ぶと、隣り合う三角形が分かります。</p>
        </div>
        <div data-algebra hidden>
          <p class="lbs-support lbs-symbols">A は面積、I は内点数、B は境界点数。格子点をすべて使ったので V は I と B の合計です。E は辺数、T は小三角形の枚数、χ はオイラー標数です。</p>
          <div class="lbs-identity" data-tex="V=I+B,\\quad 3T=2E-B,\\quad V-E+T=1,\\quad A=T/2"></div>
          <div class="lbs-linked-formula" data-proof-formulas aria-label="各項を選べる面積の式"></div>
          <div class="lbs-proof-transport lbs-algebra-transport"><button type="button" data-algebra-prev>式を戻す</button><button type="button" data-algebra-next>式を進める</button><output data-algebra-index></output></div>
          <p class="lbs-support lbs-measure-cue" data-formula-note></p>
        </div>
      </div>
    </div>`;
}

export function setupProof(panel,{math,on,getOutline}) {
  const find=selector=>panel.querySelector(selector);
  setupLemma(find("[data-proof-lemma]"),{on});
  const board=find('[data-lb-plot="mesh"]');
  board.innerHTML=gridPath+`<g data-faces></g><g data-edges></g>
    <polygon class="lbs-outline" data-mesh-outline/><g data-edge-targets></g><g data-mesh-vertices></g><g data-mesh-targets></g>`;
  const faceLayer=find("[data-faces]"), edgeLayer=find("[data-edges]"), vertexLayer=find("[data-mesh-vertices]");
  const edgeTargets=find("[data-edge-targets]"), targets=find("[data-mesh-targets]");
  const auto=find("[data-mesh-auto]"), previous=find("[data-mesh-prev]"), next=find("[data-mesh-step]");
  const choicesInput=find("[data-mesh-choice]"), edgeInput=find("[data-edge-choice]"), faceInput=find("[data-face-choice]");
  const status=find("[data-mesh-status]");
  const reduce=matchMedia("(prefers-reduced-motion: reduce)");
  const tabs=[...panel.querySelectorAll("[data-proof-tab]")];
  const faceNodes=new Map(), edgeNodes=new Map(), vertexNodes=new Map();
  let outline, lattice, chapter=0, algebraStep=0, history=[], cursor=0, desiredChoice, explicitChoice, edgeId, link, delta, selectedFace;
  let choices=[], running=false, pending, timer;
  const motion=()=>reduce.matches ? 0 : 260;
  const frame=()=>history[cursor];
  const complete=()=>Boolean(frame()?.complete);
  const activeStats=()=>frame()?.stats;

  function addFrame(faces,choice) {
    const stats=meshStatistics(faces);
    const complete=stats.vertices.length===lattice.length
      && faces.every(face=>face.length===3 && Math.abs(cross(...face))===1);
    return {faces,stats,choice,complete,available:complete ? meshImprovements(faces) : meshChoices(faces,lattice)};
  }
  function toggleGroup(nodes, active, create, delay=0) {
    const time=motion() ? 174 : 0;
    for (const [key,node] of nodes) {
      if (!active.has(key) && !node.hasAttribute("data-exit")) {
        node.setAttribute("data-exit","");
        node.setAttribute("data-edge-owner","false");
        if (!time) {node.remove();nodes.delete(key);continue;}
        const animation=node.animate([{opacity:getComputedStyle(node).opacity},{opacity:0}],{duration:time,fill:"forwards"});
        animation.onfinish=()=>{ if(node.hasAttribute("data-exit")) {node.remove();nodes.delete(key);} };
      }
    }
    for (const [key,value] of active) {
      let node=nodes.get(key);
      if (!node) {
        node=create(value);
        nodes.set(key,node);
        if (time) node.animate([{opacity:0},{opacity:1}],{duration:time-delay,delay,fill:"backwards",easing:"ease-out"});
      } else if (node.hasAttribute("data-exit")) {
        node.removeAttribute("data-exit");
        node.getAnimations().forEach(animation=>animation.cancel());
      }
    }
  }

  function paint(entry,animated=true) {
    const {faces,stats}=entry;
    const byEdge=new Map(stats.edges.map(edge=>[edge.id,edge]));
    const selected=byEdge.get(edgeId);
    const outlinePoints=new Set(lattice.filter(p=>p.kind==="boundary").map(pointKey));
    toggleGroup(faceNodes,new Map(faces.map(face=>[faceKey(face),face])),face=>{
      const sample=face[0].x+face[1].y;
      return svgNode(faceLayer,"polygon",{class:"lbs-mesh-face",points:vertices(face),"data-face-key":faceKey(face),"data-accent":face.length===3 && Math.abs(sample%5)===0});
    },animated && motion() ? 45 : 0);
    toggleGroup(edgeNodes,byEdge,edge=>{
      const node=svgNode(edgeLayer,"path",{class:"lbs-mesh-line",d:`M${at(edge.a)}L${at(edge.b)}`,pathLength:1});
      if (animated && motion()) node.animate([{strokeDasharray:"1",strokeDashoffset:1},{strokeDasharray:"1",strokeDashoffset:0}],{duration:174,easing:"ease-out"});
      return node;
    });
    toggleGroup(vertexNodes,new Map(stats.vertices.map(p=>[pointKey(p),p])),p=>{
      const [cx,cy]=at(p).split(",");
      return svgNode(vertexLayer,"circle",{cx,cy,r:3,class:"lbs-mesh-vertex","data-kind":outlinePoints.has(pointKey(p)) ? "boundary" : "interior","data-vertex-leaf":pointKey(p)});
    });
    for (const [key,edge] of byEdge) {
      const active=key===edgeId || link==="edges" || (link==="boundary" && edge.count===1) || (link==="internal" && edge.count===2);
      attributes(edgeNodes.get(key),{"data-highlight":active,"data-count":edge.count});
    }
    for (const face of faces) {
      const owner=selected && face.some((p,i)=>edgeKey(p,face[(i+1)%face.length])===edgeId);
      attributes(faceNodes.get(faceKey(face)),{"data-edge-owner":Boolean(owner),"data-highlight":link==="area" || link==="faces","data-single-face":selectedFace===faceKey(face)});
    }
    for (const [key,node] of vertexNodes) attributes(node,{"data-highlight":link==="i" && !outlinePoints.has(key)});
    board.dataset.link=link || "";
    targets.hidden=chapter!==1;
    edgeTargets.hidden=chapter!==2 && chapter!==3;
    edgeTargets.style.display=chapter===2 || chapter===3 ? "" : "none";
    targets.style.display=chapter===1 ? "" : "none";
  }

  function syncTargets() {
    const {stats,available,faces}=frame();
    choices=available;
    if (!choices.some(choice=>choice.id===desiredChoice)) desiredChoice=choices[0]?.id;
    const targetIds=new Set(choices.map(choice=>choice.id));
    for (const node of [...targets.children]) if (!targetIds.has(node.dataset.choice)) node.remove();
    const existing=new Map([...targets.children].map(node=>[node.dataset.choice,node]));
    for (const choice of choices) {
      const [cx,cy]=at(choice.point).split(",");
      const node=existing.get(choice.id) || svgNode(targets,"circle",{class:"lbs-mesh-choice",r:7,"data-choice":choice.id});
      attributes(node,{cx,cy,"data-selected":choice.id===desiredChoice});
    }
    choicesInput.replaceChildren(...choices.map(choice=>new Option(
      choice.kind==="flip" ? "対角線を短くする" : `${choice.kind==="ear" ? "分ける角" : "加える格子点"} (${choice.id})`,choice.id)));
    if (!choices.length) choicesInput.add(new Option("分割済み",""));
    choicesInput.value=desiredChoice || "";
    choicesInput.disabled=!choices.length;
    if (complete()) {
      const ids=new Set(stats.edges.map(edge=>edge.id));
      for (const node of [...edgeTargets.children]) if (!ids.has(node.dataset.edge)) node.remove();
      const previous=new Set([...edgeTargets.children].map(node=>node.dataset.edge));
      for (const edge of stats.edges) if (!previous.has(edge.id)) {
        svgNode(edgeTargets,"path",{d:`M${at(edge.a)}L${at(edge.b)}`,"data-edge":edge.id,class:"lbs-edge-hit"});
      }
      edgeInput.replaceChildren(...stats.edges.map(edge=>new Option(
        `(${pointKey(edge.a)})–(${pointKey(edge.b)}) ${edge.count===1 ? "境界" : "内辺"}`,edge.id)));
      edgeInput.value=edgeId || "";
      faceInput.replaceChildren(new Option("三角形の一覧",""),...faces.map((face,i)=>new Option(`三角形 ${i+1}`,faceKey(face))));
      faceInput.value=selectedFace || "";
    }
  }
  const signed=n=>n===0 ? "±0" : n>0 ? `+${n}` : `−${-n}`;
  function read() {
    const {stats}=frame();
    for (const [key,value] of Object.entries({v:stats.vertices.length,e:stats.edges.length,f:stats.faceCount,chi:stats.chi})) write(panel,key,value);
    write(panel,"internal",stats.internalEdges);
    write(panel,"boundary-edges",stats.boundaryEdges);
    write(panel,"incidence",2*stats.internalEdges+stats.boundaryEdges);
    find("[data-history]").textContent=`${cursor} 手`;
    const message=delta ? `頂点 ${signed(delta[0])} ／ 辺 ${signed(delta[1])} ／ 面 ${signed(delta[2])}。差は ${stats.chi}。`
      : "一つの面から始めます。図の丸で分け方を選ぶか、「一手進む」を押します。";
    status.textContent=complete() ? `${message} 最小三角形 ${stats.triangles} 枚。${choices.length ? " 対角線を短くできます。" : ""}`
      : choices.length ? message : "分割候補がありません。前の手に戻って別の候補を選べます。";
    previous.disabled=cursor===0;
    next.disabled=!choices.length;
    auto.disabled=!choices.length && !running;
    for (const index of [2,3]) tabs[index].disabled=!complete();
  }

  function settle() {
    if (!pending) return;
    clearTimeout(pending.lines); clearTimeout(pending.reading);
    pending=null;
    board.removeAttribute("data-before-cut");
    paint(frame());
    syncTargets();
    read();
  }
  function moveTo(index,animate) {
    const before=frame();
    const forward=index>cursor;
    cursor=index;
    const {stats,choice}=frame();
    const op=forward ? choice : before.choice;
    delta=[stats.vertices.length-before.stats.vertices.length,stats.edges.length-before.stats.edges.length,stats.faceCount-before.stats.faceCount];
    if (!animate || !motion()) { paint(frame(),false); syncTargets(); read(); return; }
    // Preview the chosen vertex while the old faces remain, then draw the edge and settle the count.
    board.dataset.beforeCut=op?.id || "";
    for (const node of targets.children) attributes(node,{"data-pending":node.dataset.choice===op?.id});
    pending={ lines:setTimeout(()=>paint(frame()),86),reading:setTimeout(settle,260) };
  }
  function take(id,automatic=false) {
    settle();
    if (!choices.length) return;
    const past=history[cursor+1];
    explicitChoice=undefined;
    if (past && (!id || past.choice.id===id)) { moveTo(cursor+1,true);return; }
    const choice=automatic ? preferredMeshChoice(frame().faces,choices)
      : choices.find(item=>item.id===(id || desiredChoice)) || choices[0];
    if (!choice) return;
    history.splice(cursor+1);
    history.push(addFrame(refineMesh(frame().faces,choice),choice));
    moveTo(cursor+1,true);
  }
  function stop() {
    running=false;
    clearTimeout(timer);
    auto.textContent="再生";
    auto.setAttribute("aria-pressed","false");
    settle();
    if (frame()) read();
  }
  function play() {
    if (running) {stop();return;}
    running=true;
    auto.textContent="停止";
    auto.setAttribute("aria-pressed","true");
    function tick() {
      if (!running) return;
      take(undefined,true);
      if (!frame().available.length) {timer=setTimeout(stop,motion());return;}
      timer=setTimeout(tick,find("[data-mesh-speed]").value==="fast" ? (reduce.matches ? 55 : 300) : 780);
    }
    tick();
  }

  function drawTerms(host,tokens) {
    const old=new Map([...host.querySelectorAll("[data-term]")].map(node=>[node.dataset.term,node]));
    const before=new Map([...old].map(([id,node])=>[id,node.getBoundingClientRect()]));
    for (const item of tokens) {
      const node=old.get(item.id) || document.createElement(item.link==="none" ? "span" : "button");
      if (node.tagName==="BUTTON") {
        node.type="button";
        node.setAttribute("aria-label",shortLabel[item.link]);
      }
      node.dataset.term=item.id;
      node.dataset.link=item.link;
      if (node.dataset.tex!==item.tex) node.dataset.tex=item.tex;
      host.append(node);
      old.delete(item.id);
    }
    for (const [id,node] of old) {
      if (motion()) {
        const ghost=node.cloneNode(true), box=before.get(id), parent=host.getBoundingClientRect();
        ghost.removeAttribute("data-term"); ghost.removeAttribute("data-link"); ghost.removeAttribute("data-tex");
        ghost.tabIndex=-1; ghost.setAttribute("aria-hidden","true");
        ghost.style.cssText=`position:absolute;left:${box.x-parent.x}px;top:${box.y-parent.y}px;pointer-events:none`;
        host.append(ghost);
        const other=id.endsWith("B") ? host.querySelector('[data-term="boundary"]') : host.querySelector('[data-term="faces"]');
        const end=other?.getBoundingClientRect();
        ghost.animate([{opacity:1},{opacity:0,transform:`translate(${end ? end.x-box.x : 0}px, -5px)`}],
          {duration:motion(),easing:"ease-in"}).onfinish=()=>ghost.remove();
      }
      node.remove();
    }
    const targetHost=host;
    const localStep=algebraStep;
    void math.render(host).then(()=>{
      if (reduce.matches || localStep!==algebraStep || targetHost.closest("[hidden]")) return;
      for (const node of targetHost.querySelectorAll("[data-term]")) {
        const prior=before.get(node.dataset.term), position=node.getBoundingClientRect();
        if (prior) node.animate([{translate:`${prior.x-position.x}px ${prior.y-position.y}px`},{translate:"0 0"}],{duration:260,easing:"ease-out"});
        else node.animate([{opacity:0},{opacity:1}],{duration:260,easing:"ease-out"});
      }
    });
  }
  function highlight(nextLink,nextEdge,face) {
    selectedFace=face;
    link=nextLink;
    edgeId=nextEdge;
    for (const node of panel.querySelectorAll("button[data-link]")) {
      const kind=node.dataset.link;
      node.setAttribute("aria-pressed",String(kind===link || link==="area" && kind==="faces" || link==="internal" && kind==="edges"));
    }
    if (chapter>0) paint(frame(),false);
    if (chapter===2) {
      edgeInput.value=edgeId || "";
      faceInput.value=selectedFace || "";
      const count=activeStats().edges.find(edge=>edge.id===edgeId)?.count;
      find("[data-edge-description]").textContent=count
        ? count===1 ? "境界辺を共有する三角形は一枚です。" : "内辺を共有する三角形は二枚です。"
        : selectedFace ? "囲った小三角形は、元の格子一マスの半分の面積です。"
          : "図の辺を選ぶと、隣り合う三角形が分かります。";
    }
  }
  function algebra(value) {
    algebraStep=value;
    drawTerms(find("[data-proof-formulas]"),formulas[value]);
    find("[data-algebra-prev]").disabled=value===0;
    find("[data-algebra-next]").disabled=value===formulas.length-1;
    find("[data-algebra-index]").textContent=`${value+1} / ${formulas.length}`;
    find("[data-formula-note]").textContent=formulaNotes[value];
    highlight();
  }
  function show(index) {
    settle();
    stop();
    chapter=index;
    for (const [i,tab] of tabs.entries()) tab.setAttribute("aria-pressed",String(i===index));
    find("[data-proof-lemma]").hidden=index!==0;
    find("[data-proof-mesh]").hidden=index===0;
    for(const note of panel.querySelectorAll("[data-proof-purpose]")) note.hidden=Number(note.dataset.proofPurpose)!==index;
    find("[data-mesh-edition]").hidden=index!==1;
    find("[data-incidence]").hidden=index!==2;
    find("[data-algebra]").hidden=index!==3;
    const triangleArea=find('[data-out="triangle-area"]').textContent;
    write(panel,"proof-hero",index===0 ? triangleArea==="0.5" ? "½" : triangleArea : activeStats().chi);
    if (index===2) drawTerms(find("[data-incidence-formula]"),incidence);
    if (index===3) algebra(algebraStep);
    highlight();
    void math.render(panel);
  }

  for (const [i,tab] of tabs.entries()) on(tab,"click",()=>show(i));
  on(auto,"click",play);
  on(previous,"click",()=>{stop();if(cursor>0) moveTo(cursor-1,true);});
  on(next,"click",()=>{stop();take(explicitChoice);});
  on(choicesInput,"change",event=>{
    desiredChoice=event.target.value;
    explicitChoice=desiredChoice;
    for (const node of targets.children) attributes(node,{"data-selected":node.dataset.choice===desiredChoice});
  });
  on(board,"click",event=>{
    const {choice,edge,vertexLeaf}=event.target.dataset;
    if (chapter===1 && choice) {stop();take(choice);return;}
    if (chapter>1 && edge) {
      const selected=activeStats().edges.find(item=>item.id===edge);
      highlight(selected.count===1 ? "boundary" : "internal",edge);
    } else if (chapter>1 && vertexLeaf) highlight(event.target.dataset.kind==="boundary" ? "boundary" : "i");
    else if (chapter>1 && event.target.dataset.faceKey) highlight("faces",undefined,event.target.dataset.faceKey);
  });
  on(edgeInput,"change",()=>{
    const edge=activeStats().edges.find(item=>item.id===edgeInput.value);
    if (edge) highlight(edge.count===1 ? "boundary" : "internal",edge.id);
  });
  on(faceInput,"change",()=>highlight(faceInput.value ? "faces" : undefined,undefined,faceInput.value));
  for (const [selector,delta] of [["[data-algebra-prev]",-1],["[data-algebra-next]",1]]) on(find(selector),"click",()=>algebra(algebraStep+delta));
  on(panel,"click",event=>{
    const selected=event.target.closest("button[data-link]");
    if (!selected) return;
    highlight(selected.dataset.link===link ? undefined : selected.dataset.link);
  });
  function sync() {
    const nextOutline=getOutline();
    if (outline===nextOutline) return;
    stop();
    outline=nextOutline;
    lattice=measurePolygon(outline).points;
    cursor=0; history=[]; desiredChoice=undefined; explicitChoice=undefined; edgeId=undefined; delta=undefined; algebraStep=0;
    history.push(addFrame(initialMesh(outline)));
    attributes(find("[data-mesh-outline]"),{points:vertices(outline)});
    syncTargets(); read(); show(0); paint(frame(),false);
  }
  return {sync,stop};
}

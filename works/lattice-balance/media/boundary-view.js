import { boundaryGrid, boardPoints, initialBoundary, maxInner, measureBoundary, triangulateBoundary } from "./boundary-model.js";
import { attributes, metricRow, svgNode, titleRow, write } from "./drawing.js";
import { pointKey } from "./geometry.js";
import { setupBoundaryEditor } from "./boundary-editor.js";

export const boundaryFrame={ width:380,height:284,step:24,margin:22 };
const xAt=x=>boundaryFrame.margin+x*boundaryFrame.step;
const yAt=y=>boundaryFrame.margin+(boundaryGrid.height-y)*boundaryFrame.step;
const plotPoint=p=>[xAt(p.x),yAt(p.y)];
const pointsOf=path=>path.map(p=>plotPoint(p).join(",")).join(" ");
const edgePath=(a,b)=>`M${plotPoint(a).join(",")}L${plotPoint(b).join(",")}`;
const grid=boardPoints.map(p=>`M${plotPoint(p).join(",")}h.01`).join("");
const percentage=n=>`${n/boardPoints.length*100}%`;
const signed=n=>n===0 ? "0" : `${n>0 ? "+" : "−"}${Math.abs(n)}`;
const primary=[["境界成分 b","components"],["標数 χ","chi"],["補正項","correction"]];
const physical=[["内点 I","interior"],["境界点 B","boundary"],["面積 A","area"]];

export function boundaryMarkup() {
  return `${titleRow(5,"境界と定数","hero-chi")}
    <div class="lbs-boundary-editor">
      <svg data-lb-plot="boundary" role="group" aria-label="外周と内周を編集する格子。盤面にフォーカスすると矢印キーで位置を選べます。"
        tabindex="0" viewBox="0 0 ${boundaryFrame.width} ${boundaryFrame.height}"></svg>
      <button type="button" class="lbs-return-loop" data-remove-loop aria-label="選択した内周を領域に戻す" title="選択した内周を領域に戻す">×</button>
    </div>
    ${metricRow(primary,"境界と補正")}
    <div class="lbs-region-bands" aria-label="同じ尺度の点からの計測と面積">
      <div class="lbs-region-band"><span>点 M</span><div class="lbs-region-track">
        <i data-track="i"></i><i data-track="b"></i><i data-track="point-correction"></i><i data-track="point-end"></i></div><output data-out="sum"></output></div>
      <div class="lbs-region-band"><span>面積 A</span><div class="lbs-region-track">
        <i data-track="area"></i><i data-track="area-correction"></i><i data-track="area-end"></i></div><output data-out="band-area"></output></div>
      <div class="lbs-region-ruler" aria-hidden="true">${[0,40,80,120,160].map(n=>`<span style="left:${percentage(n)}">${n}</span>`).join("")}</div>
    </div>
    ${metricRow(physical,"領域の独立計測")}
    <div class="lbs-region-math" aria-label="点と面積の数式">
      <button type="button" data-region-term="m" aria-pressed="false" aria-label="点による計測"><span data-tex="M=I+\\frac B2"></span></button>
      <button type="button" data-region-term="chi" aria-pressed="false" aria-label="境界成分と標数"><span data-tex="M-A=\\chi"></span></button>
      <button type="button" data-region-term="a" aria-pressed="false" aria-label="面積"><span data-tex="A=M-\\chi"></span></button>
      <span class="lbs-region-formula-terms"><button type="button" data-region-term="i" aria-pressed="false" aria-label="内点"><span data-tex="I"></span></button>
      <button type="button" data-region-term="b" aria-pressed="false" aria-label="境界点"><span data-tex="B"></span></button></span>
    </div>
    <div class="lbs-tools lbs-region-tools">
      <label>表示 <select data-region-mode><option value="field">領域</option><option value="line">境界線</option></select></label>
      <label><input type="checkbox" data-region-points> 格子点</label>
      <label><input type="checkbox" data-mesh-overlay> 三角形分割</label>
    </div>
    <div class="lbs-region-history">
      <button type="button" data-region-undo>元に戻す</button><button type="button" data-region-redo>やり直す</button>
      <button type="button" data-region-reset>初期形に戻す</button>
    </div>
    <p class="lbs-support">頂点で形を、内周の辺で位置を変えます。辺を軽く選ぶと頂点の候補、色面の空いている所を選ぶと新しい境界を予告します。</p>
    <p class="lbs-support lbs-region-cue" data-region-status role="status"></p>
    <details class="lbs-topology-detail"><summary>キーボード操作と分割の計測</summary>
      <p>図にフォーカスし、矢印キーと Enter で生成候補を選びます。頂点には Tab で移動できます。矢印キーで頂点を移動、Shift と矢印キーで内周を移動、E で次の辺に追加、Delete で頂点を削除、Shift と Delete で内周を領域に戻します。</p>
      <p>頂点を二度タップすると頂点を外し、内周の余白を二度タップすると閉じた境界全体を領域に戻します。</p>
      <p>閉じた境界を一つ増やすと、連結な平面領域のオイラー標数は1下がります。補正項は標数の符号を反転した値です。</p>
      ${metricRow([["頂点 V","mesh-v"],["辺 E","mesh-e"],["最小三角形 T","mesh-t"]],"分割の計測")}
    </details>`;
}

export function setupBoundary(panel,{on}) {
  const find=selector=>panel.querySelector(selector);
  const board=find("[data-lb-plot=boundary]");
  const meshToggle=find("[data-mesh-overlay]");
  const reduce=matchMedia("(prefers-reduced-motion: reduce)");
  board.innerHTML=`<defs><mask id="lbs-region-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="${boundaryFrame.width}" height="${boundaryFrame.height}"><g data-masks></g></mask></defs>
    <path class="lbs-region-grid" d="${grid}"/>
    <rect class="lbs-region-sheet" x="0" y="0" width="${boundaryFrame.width}" height="${boundaryFrame.height}" mask="url(#lbs-region-mask)"/>
    <g data-region-mesh></g><g data-boundary-points></g><g data-contours></g>
    <g data-edge-grips></g><g data-vertex-grips></g><g data-candidate-grips></g>
    <polygon class="lbs-region-ghost" data-preview-loop/><polygon class="lbs-region-ghost is-rejected" data-rejected-loop/>
    <g class="lbs-region-cursor" visibility="hidden"><path d="M-8 0H8M0-8V8"/><circle r="3"/></g>`;
  const masks=find("[data-masks]"), outlines=find("[data-contours]");
  const vertices=find("[data-vertex-grips]"), edges=find("[data-edge-grips]"), proposals=find("[data-candidate-grips]");
  const marker=find(".lbs-region-cursor"), meshGroup=find("[data-region-mesh]");
  const maskNodes=new Map(), contourNodes=new Map(), vertexNodes=new Map(), edgeNodes=new Map(), meshNodes=new Map();
  const lattice=new Map(boardPoints.map(p=>{
    const [cx,cy]=plotPoint(p);
    const node=svgNode(find("[data-boundary-points]"),"circle",{cx,cy,r:3.2,class:"lbs-region-point","data-point":pointKey(p)});
    return [pointKey(p),node];
  }));
  const cache=new WeakMap();
  let lastMeasure, current=initialBoundary, selected=0, focusVertex, shaped=new Map();
  let frame, pointTimer, readTimer, meshTimer, highlight, geometryUntil=0;
  const readout=find("[data-region-status]");
  const announce=text=>{if(readout.textContent!==text) readout.textContent=text;};
  let meshNotice="";
  const stamp=()=>board.dataset.revision=String((Number(board.dataset.revision)||0)+1);
  const label=n=>n===0 ? "外周" : `内周 ${n}`;

  function scheduleMesh(loops,measure,dragged) {
    clearTimeout(meshTimer);
    board.dataset.meshState=meshToggle.checked ? "pending" : "hidden";
    for (const key of ["v","e","t"]) write(panel,`mesh-${key}`,"—");
    if (!meshToggle.checked || dragged) return;
    meshTimer=setTimeout(()=>{
      if (current!==loops || !meshToggle.checked) return;
      try {
        const state=cache.get(loops) ?? triangulateBoundary(loops,measure);
        cache.set(loops,state);
        const keys=new Set(state.edges.map(edge=>edge.id));
        for (const [key,node] of meshNodes) if(!keys.has(key)) {node.remove();meshNodes.delete(key);}
        for (const {id,a,b,count} of state.edges) {
          let node=meshNodes.get(id);
          if (!node) {
            node=svgNode(meshGroup,"path",{d:edgePath(a,b),class:"lbs-region-edge","data-edge":id});
            meshNodes.set(id,node);
          }
          attributes(node,{"data-count":count});
        }
        write(panel,"mesh-v",state.vertices);write(panel,"mesh-e",state.edges.length);write(panel,"mesh-t",state.faces.length);
        board.dataset.meshState="ready";
        meshNotice="";
      } catch {
        board.dataset.meshState="error";
        meshNotice="この輪郭の分割を表示できません。";
        announce(meshNotice);
      }
    },Math.max(36,geometryUntil-performance.now()));
  }

  function pointClasses(measure) {
    for (const p of measure.points) attributes(lattice.get(pointKey(p)),{"data-kind":p.kind});
  }
  function readings(measure) {
    const {area,boundary,interior,chi,sum,components,correction}=measure;
    const number=chi<0 ? `−${-chi}` : chi;
    for(const [key,value] of Object.entries({area,boundary,interior,chi:number,components,
      correction:signed(correction),sum,"hero-chi":number,"band-area":area})) write(panel,key,value);
    const bands=find(".lbs-region-bands");
    for (const [key,value] of Object.entries({i:interior,b:boundary/2,area,sum,
      "point-correction":Math.max(0,-chi),"area-correction":Math.max(0,chi)})) {
      bands.style.setProperty(`--band-${key}`,percentage(value));
    }
    bands.dataset.sign=String(Math.sign(chi));
    bands.setAttribute("aria-label",`点 ${sum}、面積 ${area}、差 ${number}`);
  }

  function ghost(path,rejected=false,persist=false) {
    const node=find(rejected ? "[data-rejected-loop]" : "[data-preview-loop]");
    node.getAnimations().forEach(animation=>animation.cancel());
    attributes(node,{points:pointsOf(path || [])});
    if (path && rejected && !persist && !reduce.matches) {
      const fade=node.animate([{opacity:.8},{opacity:0}],{duration:260});
      fade.onfinish=()=>attributes(node,{points:""});
    }
  }

  function paintContours(loops,animation) {
    cancelAnimationFrame(frame);
    const ids=new Set(loops.map(loop=>loop.id));
    for (const [id,node] of contourNodes) {
      if(ids.has(id) || node.hasAttribute("data-removing")) continue;
      const mask=maskNodes.get(id);
      node.setAttribute("data-removing","");
      node.removeAttribute("data-loop-outline");
      if (animation && !reduce.matches) {
        mask.animate([{opacity:1},{opacity:0}],{duration:260,fill:"forwards",easing:"ease-out"});
        node.animate([{opacity:1},{opacity:0}],{duration:260,fill:"forwards"}).onfinish=()=>{
          if (node.hasAttribute("data-removing")) {
            mask.remove();node.remove();maskNodes.delete(id);contourNodes.delete(id);
          }
        };
      } else {
        mask.remove();node.remove();maskNodes.delete(id);contourNodes.delete(id);
      }
    }
    for (const [i,{id,points}] of loops.entries()) {
      if (!contourNodes.has(id)) {
        const outline=svgNode(outlines,"polygon",{class:"lbs-region-outline",points:pointsOf(points)});
        const mask=svgNode(masks,"polygon",{fill:i===0 ? "white" : "black",points:pointsOf(points)});
        contourNodes.set(id,outline);maskNodes.set(id,mask);
        if (animation && i>0 && !reduce.matches) {
          for (const node of [outline,mask]) node.animate([{opacity:0},{opacity:1}],{duration:260,easing:"ease-out"});
        }
      }
      const outline=contourNodes.get(id),mask=maskNodes.get(id);
      if(outline.hasAttribute("data-removing")) {
        outline.removeAttribute("data-removing");
        for(const node of [outline,mask]) node.getAnimations().forEach(effect=>effect.cancel());
      }
      attributes(outline,{"data-loop-outline":i,"data-selected":i===selected});
    }
    const starts=shaped,begun=performance.now();
    function paint(now) {
      const ratio=animation && !reduce.matches ? Math.min(1,(now-begun)/260) : 1;
      const t=1-(1-ratio)**3;
      shaped=new Map();
      for(const {id,points} of loops) {
        const start=starts.get(id);
        const draw=ratio===1 || !start || start.length!==points.length ? points
          : points.map((p,i)=>({x:start[i].x+(p.x-start[i].x)*t,y:start[i].y+(p.y-start[i].y)*t}));
        shaped.set(id,draw);
        for(const node of [contourNodes.get(id),maskNodes.get(id)]) attributes(node,{points:pointsOf(draw)});
      }
      if(ratio<1) frame=requestAnimationFrame(paint);
    }
    paint(begun);
  }

  function grips(loops) {
    const vertexKeys=new Set(), edgeKeys=new Set();
    for (const [i,{id,points}] of loops.entries()) for (const [j,p] of points.entries()) {
      const q=points[(j+1)%points.length];
      const edgeId=`${id}/${p.id}/${q.id}`;
      edgeKeys.add(edgeId);
      let line=edgeNodes.get(edgeId);
      if(!line) {
        line=svgNode(edges,"path",{class:"lbs-region-hit-edge"});
        edgeNodes.set(edgeId,line);
      }
      attributes(line,{d:edgePath(p,q),"data-edge-loop":i,"data-edge-index":j});
      vertexKeys.add(p.id);
      let mark=vertexNodes.get(p.id);
      if (!mark) {
        mark=svgNode(vertices,"circle",{class:"lbs-region-grip",role:"button",tabindex:0,r:7});
        vertexNodes.set(p.id,mark);
      }
      const [cx,cy]=plotPoint(p);
      attributes(mark,{cx,cy,"data-vertex-loop":i,"data-vertex-index":j,"data-vertex-key":p.id,
        "data-selected":i===selected,"data-active":p.id===focusVertex,
        "aria-label":`${label(i)}の頂点 ${j+1}、座標 ${p.x}、${p.y}`});
    }
    for(const [id,node] of vertexNodes) if(!vertexKeys.has(id)) {node.remove();vertexNodes.delete(id);}
    for(const [id,node] of edgeNodes) if(!edgeKeys.has(id)) {node.remove();edgeNodes.delete(id);}
  }

  function render(loops,{shape=true,drag=false,topology=false}={}) {
    const continued=current===loops && shaped.size>0;
    current=loops;
    const measure=measureBoundary(loops);
    lastMeasure=measure;
    if (!continued) {
      clearTimeout(pointTimer);clearTimeout(readTimer);
      geometryUntil=shape && !reduce.matches ? performance.now()+260 : 0;
      paintContours(loops,shape);
    }
    grips(loops);
    stamp();
    if (!continued) {
      if (shape && !reduce.matches) {
        pointTimer=setTimeout(()=>pointClasses(measure),topology ? 115 : 24);
        readTimer=setTimeout(()=>readings(measure),topology ? 245 : 58);
      } else {
        pointClasses(measure);
        readings(measure);
      }
    }
    scheduleMesh(loops,measure,drag);
  }

  function select(index,point) {
    selected=index;focusVertex=point;
    for(const [i,loop] of current.entries()) {
      attributes(contourNodes.get(loop.id),{"data-selected":i===index});
    }
    grips(current);
    const remove=find("[data-remove-loop]");
    remove.disabled=index===0;
    if(index>0) {
      const points=current[index].points;
      const right=points.reduce((a,b)=>a.x>=b.x ? a : b);
      remove.style.setProperty("--remove-x",`${Math.min(94,100*xAt(right.x)/boundaryFrame.width+4.5)}%`);
      remove.style.setProperty("--remove-y",`${100*yAt(right.y)/boundaryFrame.height}%`);
    }
  }
  function propose(options,outline) {
    proposals.replaceChildren();
    ghost(outline);
    for (const [i,p] of options.entries()) {
      const [cx,cy]=plotPoint(p);
      svgNode(proposals,"circle",{cx,cy,r:8,class:"lbs-region-candidate",tabindex:0,role:"button",
        "aria-label":p.name || `頂点を ${p.x}、${p.y} に追加`,"data-candidate-index":i});
    }
  }
  function cursor(p,shown) {
    const [x,y]=plotPoint(p);
    attributes(marker,{transform:`translate(${x} ${y})`,visibility:shown ? "visible" : "hidden"});
  }

  function link(term,direct=false) {
    highlight=direct || highlight!==term ? term : undefined;
    board.dataset.highlight=highlight || "";
    for(const button of panel.querySelectorAll("[data-region-term]")) {
      button.setAttribute("aria-pressed",String(button.dataset.regionTerm===highlight));
    }
    find(".lbs-region-bands").dataset.highlight=highlight || "";
  }

  for(const button of panel.querySelectorAll("[data-region-term]")) on(button,"click",()=>link(button.dataset.regionTerm));
  on(find("[data-region-mode]"),"change",event=>{board.dataset.mode=event.target.value;});
  on(find("[data-region-points]"),"change",event=>{board.dataset.showPoints=String(event.target.checked);});
  on(meshToggle,"change",()=>scheduleMesh(current,lastMeasure,false));
  board.dataset.mode="field";
  setupBoundaryEditor({board,on,find,render,select,propose,ghost,cursor,link,announce,
    coordinate:p=>({x:(p.x-boundaryFrame.margin)/boundaryFrame.step,y:boundaryGrid.height-(p.y-boundaryFrame.margin)/boundaryFrame.step}),
    focus:id=>vertexNodes.get(id)?.focus({preventScroll:true})});
  return {destroy(){clearTimeout(meshTimer);clearTimeout(pointTimer);clearTimeout(readTimer);cancelAnimationFrame(frame);}};
}

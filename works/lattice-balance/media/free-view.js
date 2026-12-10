import { FREE_GRID } from "../model.js";
import { boundaryByEdges, deleteVertex, insertionCandidates, insertVertex, measurePolygon, moveVertex, outlineIssue, outlines, pointKey } from "./geometry.js";
import { at, attributes, board, classify, coordinate, gridPath, metricRow, plot, pointLayer, svgNode, sx, sy, titleRow, vertices, write } from "./drawing.js";

const steps={ ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1] };
const labels=[["内点 I","interior"],["境界点 B","boundary"],["面積 A","area"]];
const defaultCue="頂点はドラッグ、角の間の辺を選ぶと頂点を追加できます。";

export function freeMarkup() {
  return `${titleRow(3,"自由実験","free-area")}
    <p class="lbs-support lbs-instruction">三角形で見つけた関係が複雑な図形でも成り立つか試します。頂点を動かし、内点・境界点・面積を見比べます。</p>
    <div class="lbs-free-plane">${plot("free","格子多角形。頂点と辺を直接操作できます。")}
      <div class="lbs-vertices"></div><div class="lbs-free-candidates"></div>
    </div>
    ${metricRow(labels,"多角形の計測")}
    <div class="lbs-free-ruler" aria-hidden="true">${labels.map(([,key])=>`<i data-measure="${key}"></i>`).join("")}</div>
    <div class="lbs-tools lbs-free-tools">
      <label>輪郭 <select data-outline><option value="concave">へこみのある形</option><option value="convex">へこみのない形</option><option value="triangle">三角形</option></select></label>
      <button type="button" data-vertex-add>次の辺に頂点を追加</button>
      <button type="button" data-vertex-remove>選んだ頂点を削除</button>
    </div>
    <p class="lbs-support lbs-measure-cue" role="status" data-free-cue>${defaultCue}</p>
    <details class="lbs-lesson-note"><summary>輪郭を変えて調べること</summary>
      <p>内点を1、境界点を半分として足し、面積より1大きいか確かめます。輪郭の途中に点を加えるだけなら、囲む範囲も計測値も変わりません。辺の外に新しい頂点を置く場合は、変わった輪郭を点線で予告します。</p>
    </details>`;
}

export function setupFree(panel,{on}) {
  const find=selector=>panel.querySelector(selector);
  const surface=find("[data-lb-plot=free]"), handles=find(".lbs-vertices"), candidateControls=find(".lbs-free-candidates");
  const cue=find("[data-free-cue]"), add=find("[data-vertex-add]"), remove=find("[data-vertex-remove]");
  surface.innerHTML=gridPath+`<polygon class="lbs-free-outline"/><g data-free-points></g><polygon class="lbs-free-ghost"/><g data-free-edges></g>`;
  const polygon=find(".lbs-free-outline"), ghost=find(".lbs-free-ghost"), edges=find("[data-free-edges]");
  const layer=pointLayer(find("[data-free-points]"));
  const reduce=matchMedia("(prefers-reduced-motion: reduce)");
  let outline=outlines.concave, selected=0, nextId=0, gripNodes=[], edgeNodes=[], gesture, cancelledCandidate, animation, shown, previousTap;
  let edgeIndex, choices=[];
  const gripPosition=(node,p)=>{
    node.style.setProperty("--x",`${sx(p.x)/board.width*100}%`);
    node.style.setProperty("--y",`${sy(p.y)/board.height*100}%`);
  };

  function makeGrip() {
    const node=document.createElement("button");
    node.type="button";
    node.dataset.grip=String(nextId++);
    handles.append(node);
    return node;
  }
  function paintOutline(points) {
    attributes(polygon,{points:vertices(points)});
    for(const [i,p] of points.entries()) {
      gripPosition(gripNodes[i],p);
      attributes(edgeNodes[i],{d:`M${at(p)}L${at(points[(i+1)%points.length])}`});
    }
  }
  function displayOutline() {
    cancelAnimationFrame(animation);
    if (shown===outline) {paintOutline(shown);return;}
    if (!shown || shown.length!==outline.length || reduce.matches) {
      shown=outline;
      paintOutline(outline);
      return;
    }
    const start=shown, end=outline, begun=performance.now();
    function frame(now) {
      const ratio=Math.min(1,(now-begun)/260), t=1-(1-ratio)**3;
      shown=end.map((p,i)=>({x:start[i].x+(p.x-start[i].x)*t,y:start[i].y+(p.y-start[i].y)*t}));
      paintOutline(shown);
      if (ratio<1) animation=requestAnimationFrame(frame);
      else shown=end;
    }
    animation=requestAnimationFrame(frame);
  }

  function render() {
    const data=measurePolygon(outline);
    classify(layer,data.points);
    while(edgeNodes.length<outline.length) edgeNodes.push(svgNode(edges,"path",{class:"lbs-free-edge"}));
    while(edgeNodes.length>outline.length) edgeNodes.pop().remove();
    for (const [i,p] of outline.entries()) {
      const node=gripNodes[i];
      attributes(node,{"data-vertex":i,"aria-label":`頂点 ${i+1}、座標 ${p.x}、${p.y}`,"aria-pressed":i===selected});
      attributes(edgeNodes[i],{"data-edit-edge":i,"data-active":edgeIndex===i});
    }
    displayOutline();
    for (const [,key] of labels) {
      write(panel,key,data[key]);
      find(`[data-measure="${key}"]`).style.width=`${data[key]/((FREE_GRID.width+1)*(FREE_GRID.height+1))*100}%`;
    }
    write(panel,"free-area",data.area);
    remove.disabled=outline.length<=3;
    add.disabled=outline.length>=FREE_GRID.width*FREE_GRID.height+FREE_GRID.width+FREE_GRID.height+1;
  }

  function clearCandidate() {
    edgeIndex=undefined;
    choices=[];
    candidateControls.replaceChildren();
    attributes(ghost,{points:""});
  }
  function chooseEdge(index,keyboard=false) {
    clearCandidate();
    selected=index;
    edgeIndex=index;
    choices=insertionCandidates(outline,index);
    choices.forEach((p,i)=>{
      const node=document.createElement("button");
      node.type="button";
      node.dataset.candidate=String(i);
      node.setAttribute("aria-label",`座標 ${p.x}、${p.y} に頂点を追加`);
      gripPosition(node,p);
      candidateControls.append(node);
    });
    const next=choices.length ? insertVertex(outline,index,choices[0]) : outline;
    const area=measurePolygon(outline).area, after=measurePolygon(next).area;
    if (area!==after) attributes(ghost,{points:vertices(next)});
    cue.textContent=!choices.length ? "この辺の近くには追加できません。"
      : after===area ? "青い候補を選びます。辺の上では面積が変わりません。"
      : `青い候補を選ぶと輪郭が変わり、面積は ${area} から ${after} になります。`;
    render();
    if (keyboard) candidateControls.firstElementChild?.focus({preventScroll:true});
  }

  function move(index,p) {
    if (pointKey(p)===pointKey(outline[index])) {
      attributes(ghost,{points:""});
      cancelledCandidate=undefined;
      return;
    }
    const next=moveVertex(outline,index,p);
    const valid=next!==outline;
    attributes(ghost,{points:valid ? "" : vertices(outline.with(index,p))});
    if (!valid) {
      cancelledCandidate=outlineIssue(outline.with(index,p)) || "表示された格子の範囲を外れます。";
      return;
    }
    cancelledCandidate=undefined;
    outline=next;
    render();
  }

  function drop(index) {
    const next=deleteVertex(outline,index);
    if (next===outline) {
      cue.textContent="この頂点を外すと単純な輪郭を保てません。";
      return;
    }
    clearCandidate();
    gripNodes.splice(index,1)[0].remove();
    outline=next;
    selected=Math.min(index,outline.length-1);
    render();
    gripNodes[selected].focus({preventScroll:true});
    cue.textContent="頂点を一つ外しました。";
  }

  on(surface,"click",event=>{
    const edge=event.target.closest("[data-edit-edge]");
    if (edge) chooseEdge(Number(edge.dataset.editEdge));
  });
  on(candidateControls,"click",event=>{
    const target=event.target.closest("[data-candidate]");
    if (!target) return;
    const next=insertVertex(outline,edgeIndex,choices[Number(target.dataset.candidate)]);
    if (next===outline) return;
    selected=edgeIndex+1;
    gripNodes.splice(selected,0,makeGrip());
    outline=next;
    clearCandidate(); render();
    cue.textContent="頂点を追加しました。";
    gripNodes[selected].focus({preventScroll:true});
  });
  on(handles,"keydown",event=>{
    const button=event.target.closest("[data-vertex]");
    if (!button) return;
    selected=Number(button.dataset.vertex);
    const step=steps[event.key];
    if (step) {
      event.preventDefault();
      clearCandidate();
      const p=outline[selected];
      move(selected,{x:p.x+step[0],y:p.y+step[1]});
      if (cancelledCandidate) cue.textContent=cancelledCandidate;
      return;
    }
    if (event.key==="Delete" || event.key==="Backspace") { event.preventDefault(); drop(selected); }
    if (event.key.toLowerCase()==="e") { event.preventDefault(); chooseEdge(selected,true); }
  });
  // Cancellation of compatibility mouse events leaves the following native touch tap available.
  handles.addEventListener("touchstart",event=>{
    if (event.target.closest("[data-vertex]")) event.preventDefault();
  },{passive:false});
  on(handles,"pointerdown",event=>{
    const button=event.target.closest("[data-vertex]");
    if (!button || event.button!==0 || gesture) return;
    clearCandidate();
    selected=Number(button.dataset.vertex);
    button.focus({preventScroll:true});
    gesture={id:event.pointerId,before:outline,pointerX:event.clientX,pointerY:event.clientY};
    cancelledCandidate=undefined;
    handles.setPointerCapture(event.pointerId);
    render();
  });
  on(handles,"pointermove",event=>{
    if (gesture?.id!==event.pointerId) return;
    const p=coordinate(event,surface);
    const x=Math.max(0,Math.min(FREE_GRID.width,Math.round((p.x-board.left)/board.step)));
    const y=Math.max(0,Math.min(FREE_GRID.height,Math.round((board.bottom-p.y)/board.step)));
    move(selected,{x,y});
  });
  for (const type of ["pointerup","pointercancel","lostpointercapture"]) on(handles,type,event=>{
    if (gesture?.id!==event.pointerId) return;
    if (type!=="pointerup") outline=gesture.before;
    const moved=outline!==gesture.before;
    const tap=type==="pointerup" && !moved && Math.hypot(event.clientX-gesture.pointerX,event.clientY-gesture.pointerY)<9;
    gesture=undefined;
    attributes(ghost,{points:""});
    if (cancelledCandidate) cue.textContent=`${cancelledCandidate}最後に置けた位置を残しました。`;
    else if (moved) cue.textContent=defaultCue;
    render();
    if (tap && previousTap?.index===selected && performance.now()-previousTap.time<360) {
      previousTap=undefined;
      drop(selected);
    } else previousTap=tap ? { index:selected,time:performance.now() } : undefined;
  });
  on(find("[data-outline]"),"change",event=>{
    outline=outlines[event.target.value];
    selected=0;
    gripNodes.forEach(node=>node.remove());
    gripNodes=outline.map(makeGrip);
    clearCandidate(); render();
  });
  on(add,"click",()=>chooseEdge(selected,true));
  on(remove,"click",()=>drop(selected));
  gripNodes=outline.map(makeGrip);
  render();
  return { getOutline:()=>outline, destroy(){cancelAnimationFrame(animation);} };
}

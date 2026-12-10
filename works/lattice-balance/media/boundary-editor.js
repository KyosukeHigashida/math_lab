import {
  boundaryGrid, boundaryIssue, componentCandidate, edgeCandidates, initialBoundary, maxInner, translatedCandidate, validBoundary,
  vertexCandidate, withVertex, withoutVertex,
} from "./boundary-model.js";
import { coordinate as svgCoordinate } from "./drawing.js";
import { location, pointKey } from "./geometry.js";

const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,-1],ArrowUp:[0,1]};
const signature=loops=>loops.map(({id,points})=>`${id}=${points.map(pointKey).join(";")}`).join("/");
const center=points=>({x:points.reduce((sum,p)=>sum+p.x/points.length,0),y:points.reduce((sum,p)=>sum+p.y/points.length,0)});

export function setupBoundaryEditor({board,on,find,render,select,propose,ghost,cursor,link,announce,coordinate,focus}) {
  const previous=find("[data-region-undo]"), next=find("[data-region-redo]"), reset=find("[data-region-reset]");
  let history=[initialBoundary], index=0, active=0, cursorPoint={x:9.5,y:6.5};
  let gesture, selection, lastTap, nextId=2;
  const committed=()=>history[index];

  function ensureSelection(loops) {
    active=Math.min(active,loops.length-1);
    select(active);
    board.dataset.activeLoop=String(active);
  }
  function selectLoop(loop,point) {
    active=loop;
    select(active,point);
    board.dataset.activeLoop=String(active);
  }
  function syncControls() {
    previous.disabled=index===0;
    next.disabled=index===history.length-1;
    reset.disabled=signature(committed())===signature(initialBoundary);
    board.dataset.history=String(index);
  }
  function clear() {
    selection=undefined;
    propose([]);
    ghost(undefined,true);
  }
  function update(loops,{previousState,animate=true}={}) {
    render(loops,{shape:animate,topology:previousState && previousState.length!==loops.length});
    ensureSelection(loops);
    syncControls();
  }
  function commit(loops,message) {
    const previousState=committed();
    if (!validBoundary(loops)) return false;
    if (signature(loops)!==signature(previousState)) {
      history=history.slice(0,index+1);
      history.push(loops);
      index++;
    }
    clear();
    update(loops,{previousState});
    announce(message);
    return true;
  }
  function seek(to) {
    const previousState=committed();
    index=to;
    clear();lastTap=undefined;
    update(committed(),{previousState});
    announce("履歴の輪郭と計測を表示しました。");
  }
  function drop(loop) {
    if (!loop) return;
    active=0;
    commit(committed().toSpliced(loop,1),"境界成分が一つ減り、補正項が一つ小さくなりました。");
  }
  function dropVertex(loop,vertex) {
    if (!commit(withoutVertex(committed(),loop,vertex),"頂点を一つ減らしました。境界成分数は同じです。")) {
      const path=committed()[loop].points.toSpliced(vertex,1);
      ghost(path,true);
      announce("この頂点を外すと有効な輪郭を保てません。");
    } else focus(committed()[loop].points[Math.min(vertex,committed()[loop].points.length-1)].id);
  }
  function handleProposal(proposalIndex) {
    if (!selection) return;
    if (selection.type==="component") {
      const id=nextId++;
      const points=selection.outline.map((p,i)=>({...p,id:`${id}:${i}`}));
      const candidate=[...committed(),{id,points}];
      active=candidate.length-1;
      if (commit(candidate,"境界成分が一つ増え、補正項が一つ大きくなりました。")) focus(points[0].id);
      return;
    }
    const {loop,edge,options}=selection;
    const p=options[proposalIndex];
    if (!p) return;
    const id=`v:${nextId++}`;
    if (commit(withVertex(committed(),loop,edge,{...p,id}),"頂点を一つ追加しました。境界成分数は同じです。")) focus(id);
  }
  function prepareEdge(loop,edge,keyboard=false) {
    clear();
    selectLoop(loop);
    const options=edgeCandidates(committed(),loop,edge);
    if (!options.length) { announce("この辺付近に有効な追加候補はありません。");return; }
    const current=committed()[loop].points;
    const [p]=options;
    const a=current[edge], b=current[(edge+1)%current.length];
    const changes=(b.x-a.x)*(p.y-a.y)!==(b.y-a.y)*(p.x-a.x);
    const candidates=changes ? options.slice(0,1) : options;
    selection={type:"edge",loop,edge,options:candidates};
    propose(candidates,changes ? current.toSpliced(edge+1,0,p) : undefined);
    announce(changes ? "輪郭が変わる候補です。青い点を選ぶと確定します。" : "辺上の青い点を選びます。面積は変わりません。");
    if(keyboard) board.querySelector("[data-candidate-index]")?.focus({preventScroll:true});
  }
  function prepareCell(p) {
    if (selection?.type==="component" && location(selection.outline,p)!=="outside") {
      handleProposal(0);
      return;
    }
    if (selection) {
      clear();
      announce("候補を取り消しました。");
      return;
    }
    if (committed().length>maxInner) {
      announce("この盤面では内周を二つまで作れます。");
      return;
    }
    const outline=componentCandidate(committed(),p);
    if(!outline) {announce("ここでは新しい境界を収められません。");return;}
    selection={type:"component",outline};
    propose([{...center(outline),name:"予告した境界成分を生成"}],outline);
    announce("破線で予告しました。同じ区画をもう一度選ぶと確定します。");
  }
  function actionAt(event) {
    const node=event.target;
    const {vertexLoop,vertexIndex,edgeLoop,edgeIndex,candidateIndex,point}=node.dataset;
    if(candidateIndex!==undefined) return {type:"proposed",candidate:Number(candidateIndex)};
    if(vertexLoop!==undefined) return {type:"vertex",loop:Number(vertexLoop),vertex:Number(vertexIndex)};
    if(edgeLoop!==undefined) return {type:"edge",loop:Number(edgeLoop),edge:Number(edgeIndex)};
    const p=coordinate(svgCoordinate(event,board));
    const index=committed().findIndex(({points},i)=>i>0 && location(points,p)==="interior");
    if(index>0) return {type:"inner",loop:index};
    return {type:"cell",p,point:point && node.dataset.kind};
  }
  function touchAction(action) {
    const marker=`${action.type}/${action.loop}/${action.vertex}/${action.edge}`;
    const double=marker===lastTap?.marker && performance.now()-lastTap.time<395;
    lastTap={marker,time:performance.now()};
    if (action.type==="proposed") {handleProposal(action.candidate);return;}
    if (action.type==="vertex") {
      const p=committed()[action.loop].points[action.vertex];
      selectLoop(action.loop,p.id);
      if (double) {lastTap=undefined;dropVertex(action.loop,action.vertex);}
      else link("b",true);
    } else if (action.type==="edge") {
      prepareEdge(action.loop,action.edge);
    } else if (action.type==="inner") {
      if (double) {lastTap=undefined;drop(action.loop);}
      else {clear();selectLoop(action.loop);announce("内周を選びました。位置は辺をつかんで動かせます。");}
    } else {
      if (!selection && board.dataset.showPoints==="true" && ["interior","boundary"].includes(action.point)) {
        link(action.point==="interior" ? "i" : "b",true);
        return;
      }
      prepareCell(action.p);
    }
  }

  on(board,"pointerdown",event=>{
    if(event.button!==0 || gesture) return;
    const action=actionAt(event);
    gesture={id:event.pointerId,action,p:coordinate(svgCoordinate(event,board)),x:event.clientX,y:event.clientY,draft:committed()};
    board.setPointerCapture(event.pointerId);
    if(action.type==="vertex" || action.type==="edge") {
      selectLoop(action.loop,action.type==="vertex" ? committed()[action.loop].points[action.vertex].id : undefined);
    }
  });
  on(board,"pointermove",event=>{
    if(gesture?.id!==event.pointerId) return;
    const {action,p,x,y}=gesture;
    if (!gesture.moved && Math.hypot(event.clientX-x,event.clientY-y)<5) return;
    gesture.moved=true;
    const translate=action.type==="edge" && action.loop>0;
    if(action.type!=="vertex" && !translate) return;
    if(board.dataset.dragging!=="true") {
      lastTap=undefined;clear();
      board.dataset.dragging="true";
    }
    const sample=coordinate(svgCoordinate(event,board));
    const dx=Math.round(sample.x-p.x),dy=Math.round(sample.y-p.y);
    const key=`${dx},${dy}`;
    if(gesture.last===key) return;
    gesture.last=key;
    const from=committed();
    let trial;
    if(translate) {
      trial=translatedCandidate(from,action.loop,{x:dx,y:dy});
    } else {
      const original=from[action.loop].points[action.vertex];
      trial=vertexCandidate(from,action.loop,action.vertex,{x:original.x+dx,y:original.y+dy});
    }
    const issue=boundaryIssue(trial);
    if (issue) {
      gesture.rejected={points:trial[action.loop].points,issue};
      ghost(gesture.rejected.points,true,true);
      return;
    }
    gesture.rejected=undefined;
    ghost(undefined,true);
    if (signature(trial)===signature(gesture.draft)) return;
    gesture.draft=trial;
    render(trial,{drag:true});
  });
  function finish(event,complete) {
    if(gesture?.id!==event.pointerId) return;
    const {action,draft,moved,rejected}=gesture;
    gesture=undefined;
    board.dataset.dragging="false";
    if (!complete) {
      clear();update(committed());
      return;
    }
    if(!moved) {touchAction(action);return;}
    lastTap=undefined;
    if (action.type==="vertex" || action.type==="edge" && action.loop>0) {
      const message=rejected ? `${rejected.issue}直前の有効な輪郭を残しました。`
        : action.type==="vertex" ? "輪郭が変わりました。境界成分数と補正項は一定です。"
          : "内周を平行移動しました。格子点数・面積・補正項は一定です。";
      commit(draft,message);
      if (rejected) ghost(rejected.points,true);
    }
  }
  on(board,"pointerup",event=>finish(event,true));
  on(board,"pointercancel",event=>finish(event,false));
  on(board,"lostpointercapture",event=>finish(event,false));

  on(board,"focus",()=>cursor(cursorPoint,true));
  on(board,"blur",()=>cursor(cursorPoint,false));
  on(board,"keydown",event=>{
    const node=event.target;
    if (event.key==="Escape") {clear();return;}
    const delta=directions[event.key];
    if (node.dataset.candidateIndex!==undefined && ["Enter"," "].includes(event.key)) {
      event.preventDefault();handleProposal(Number(node.dataset.candidateIndex));return;
    }
    if(node===board) {
      if(delta) {
        event.preventDefault();
        const [dx,dy]=delta;
        cursorPoint={x:Math.max(.5,Math.min(boundaryGrid.width-.5,cursorPoint.x+dx)),
          y:Math.max(.5,Math.min(boundaryGrid.height-.5,cursorPoint.y+dy))};
        cursor(cursorPoint,true);
      }
      if(event.key==="Enter") {event.preventDefault();prepareCell(cursorPoint);}
      return;
    }
    if (node.dataset.vertexLoop===undefined) return;
    const loop=Number(node.dataset.vertexLoop), index=Number(node.dataset.vertexIndex);
    const point=committed()[loop].points[index];
    selectLoop(loop,point.id);
    if(delta) {
      event.preventDefault();
      const [x,y]=delta;
      const moving=event.shiftKey && loop>0;
      const trial=moving ? translatedCandidate(committed(),loop,{x,y})
        : vertexCandidate(committed(),loop,index,{x:point.x+x,y:point.y+y});
      if(!commit(trial,moving ? "内周を平行移動しました。" : "頂点を移動しました。補正項は一定です。")) {
        ghost(trial[loop].points,true);
        announce(boundaryIssue(trial));
      }
    } else if(event.key.toLowerCase()==="e") {
      event.preventDefault();prepareEdge(loop,index,true);
    } else if(event.key==="Delete" || event.key==="Backspace") {
      event.preventDefault();
      if(event.shiftKey && loop) drop(loop); else dropVertex(loop,index);
    } else if(event.key==="Enter" || event.key===" ") {event.preventDefault();link("b",true);}
  });
  on(previous,"click",()=>seek(index-1));
  on(next,"click",()=>seek(index+1));
  on(reset,"click",()=>{active=0;commit(initialBoundary,"初期の輪郭と計測に戻りました。");});
  on(find("[data-remove-loop]"),"click",()=>drop(active));
  update(committed(),{animate:false});
}

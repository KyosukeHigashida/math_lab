import { cross, lemmaCases, parallelogram, pointKey } from "./geometry.js";
import { attributes, coordinate, metricRow, svgNode, write } from "./drawing.js";

const radius=4;
const unit=29;
const xy=p=>[p.x*unit,-p.y*unit];
const polygon=points=>points.map(p=>xy(p).join(",")).join(" ");
const keySteps={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]};
const origin={x:0,y:0};
const gridPoints=Array.from({length:289},(_,i)=>({x:i%17-8,y:Math.floor(i/17)-8}));

export function lemmaMarkup() {
  return `<div class="lbs-lemma">
    <svg class="lbs-lemma-board" viewBox="-247 -247 494 494" aria-label="二つの整数ベクトルと半開平行四辺形"></svg>
    ${metricRow([["平行四辺形の面積","det"],["半開領域の格子点","representatives"],["三角形の面積","triangle-area"]],"最小三角形の計測")}
    <div class="lbs-tools lbs-lemma-tools">
      <label>配置 <select data-lemma-case><option value="extra">余分な点を含む</option><option value="primitive">最小三角形</option></select></label>
      <button type="button" data-copy aria-pressed="false">対称な三角形を重ねる</button>
    </div>
    <p class="lbs-support lbs-measure-cue" role="status" data-lemma-cue>二つの端点を動かし、原点と二辺がつくる三角形を変えます。</p>
    <details class="lbs-lemma-details"><summary>面積が半分になる理由</summary>
      <p>二辺が張る半開平行四辺形には、各点の係数がそれぞれ 0 以上 1 未満の部分を採ります。原点以外の格子点が三角形の外側なら、平行四辺形の中心について点対称に移すと、元の三角形の内側か辺に入ります。</p>
      <p>半開領域に原点しかなければ、格子の標準基底それぞれから二辺の整数倍を引いた余りは原点になります。したがって二辺を列とする整数行列の逆行列も整数です。行列式と逆行列式がともに整数で、その積は1なので、平行四辺形の面積は1、三角形の面積は半分です。</p>
    </details>
    <details class="lbs-lemma-details" data-residue><summary>部分格子と余りの対応</summary>
      <p>薄い平行四辺形は二辺の整数倍による平行移動です。図の格子点を選ぶと、係数の整数部分を引いて基本領域に戻します。</p>
      <output data-residue-result></output>
    </details>
  </div>`;
}

export function setupLemma(panel,{on}) {
  const find=key=>panel.querySelector(key);
  const board=find(".lbs-lemma-board"), message=find("[data-lemma-cue]"), copyButton=find("[data-copy]");
  const reduce=matchMedia("(prefers-reduced-motion: reduce)");
  const details=find("[data-residue]");
  board.innerHTML=`<g data-lattice-copies></g><g data-lemma-grid></g>
    <polygon class="lbs-lemma-outline lbs-lemma-parallel"/><polygon class="lbs-lemma-outline lbs-lemma-source"/>
    <polygon class="lbs-lemma-outline lbs-lemma-copy"/><g data-representatives></g>
    <path class="lbs-lemma-route" visibility="hidden"/><circle class="lbs-lemma-moving" r="5" visibility="hidden"/>
    <g class="lbs-lemma-handle" tabindex="0" role="button" data-vector="u"><circle r="20"/><text x="12" y="-8">u</text></g>
    <g class="lbs-lemma-handle" tabindex="0" role="button" data-vector="v"><circle r="20"/><text x="12" y="-8">v</text></g>`;
  const lattice=find("[data-lemma-grid]"), copies=find("[data-lattice-copies]"), moving=find(".lbs-lemma-moving");
  const trail=find(".lbs-lemma-route");
  for (const p of gridPoints) {
    const [cx,cy]=xy(p);
    svgNode(lattice,"circle",{cx,cy,r:1.7,"data-remainder":pointKey(p)});
  }
  const marks=new Map(), copiesNodes=Array.from({length:8},()=>svgNode(copies,"polygon",{class:"lbs-lattice-cell"}));
  const broad={ u:{x:4,y:2},v:{x:-2,y:3} };
  let vectors=broad, state, drag, copied=false;
  function clearMove() {
    moving.getAnimations().forEach(animation=>animation.cancel());
    attributes(moving,{visibility:"hidden"});
    attributes(trail,{visibility:"hidden"});
  }

  function render() {
    state=parallelogram(vectors);
    const {o,u,v,sum,determinant,representatives}=state;
    attributes(find(".lbs-lemma-source"),{points:polygon([o,u,v])});
    attributes(find(".lbs-lemma-parallel"),{points:polygon([o,u,sum,v]),"data-active":copied});
    attributes(find(".lbs-lemma-copy"),{points:polygon([u,sum,v]),"data-active":copied});
    for (const [i,key] of ["u","v"].entries()) {
      const p=[u,v][i];
      const [x,y]=xy(p);
      attributes(find(`[data-vector="${key}"]`),{transform:`translate(${x},${y})`,"aria-label":`ベクトル ${key}、${p.x}、${p.y}。矢印キーで移動`});
    }
    for (const node of marks.values()) attributes(node,{visibility:"hidden",tabindex:-1});
    for (const p of representatives) {
      const key=pointKey(p), [cx,cy]=xy(p);
      if (!marks.has(key)) marks.set(key,svgNode(find("[data-representatives]"),"circle",
        {cx,cy,r:5,role:"button","data-representative":key,"aria-label":`代表点 ${p.x}、${p.y}`}));
      attributes(marks.get(key),{visibility:"visible",tabindex:key==="0,0" ? -1 : 0});
    }
    const shifts=Array.from({length:9},(_,i)=>[i%3-1,Math.floor(i/3)-1]).filter(([a,b])=>a||b);
    for (const [i,[a,b]] of shifts.entries()) {
      attributes(copiesNodes[i],{points:polygon([o,u,sum,v].map(p=>({x:p.x+a*u.x+b*v.x,y:p.y+a*u.y+b*v.y})))});
    }
    write(panel,"det",determinant);
    write(panel,"representatives",representatives.length);
    write(panel,"triangle-area",determinant/2);
    write(panel.closest("[data-panel]"),"proof-hero",determinant===1 ? "½" : determinant/2);
  }
  function reflect(from,to) {
    clearMove();
    const [x,y]=xy(from), [tx,ty]=xy(to);
    attributes(trail,{d:`M${x} ${y}L${tx} ${ty}`,visibility:"visible"});
    attributes(moving,{cx:tx,cy:ty,visibility:"visible"});
    if (!reduce.matches) moving.animate([{transform:`translate(${x-tx}px,${y-ty}px)`},{transform:"none"}],{duration:260,easing:"ease-out"});
  }
  function setCopy(next) {
    if (next===copied) return;
    copied=next;
    copyButton.setAttribute("aria-pressed",String(copied));
    render();
    if (copied && !reduce.matches) {
      const [x,y]=xy(state.sum);
      find(".lbs-lemma-copy").animate(
        [{transform:`translate(${x}px,${y}px) rotate(180deg)`,opacity:.38},{transform:"none",opacity:1}],
        {duration:260,easing:"ease-out"});
    }
    if (!copied) clearMove();
  }
  function select(key) {
    const p=state.representatives.find(q=>pointKey(q)===key);
    if (!p || key==="0,0") return;
    setCopy(true);
    const sign=Math.sign(cross(state.o,state.u,state.v));
    const outside=cross(state.u,state.v,p)*sign<0;
    const to=outside ? {x:state.sum.x-p.x,y:state.sum.y-p.y} : p;
    reflect(p,to);
    message.textContent=outside ? "対称な位置へ移すと、元の三角形に点が入ります。" : "この点はすでに元の三角形の内側か辺にあります。";
  }
  function setVector(key,next) {
    const bounded=p=>Math.min(radius,Math.max(-radius,p));
    const candidate={...vectors,[key]:{x:bounded(next.x),y:bounded(next.y)}};
    if (!cross(origin,candidate.u,candidate.v)) {
      message.textContent="二辺が同一直線になる配置は選べません。";
      return;
    }
    if (pointKey(candidate[key])===pointKey(vectors[key])) return;
    vectors=candidate;
    clearMove();
    render();
  }
  on(board,"pointerdown",event=>{
    const grip=event.target.closest("[data-vector]");
    if (!grip || event.button!==0 || drag) return;
    drag={id:event.pointerId,key:grip.dataset.vector};
    grip.focus({preventScroll:true});
    board.setPointerCapture(drag.id);
  });
  on(board,"pointermove",event=>{
    if (drag?.id!==event.pointerId) return;
    const p=coordinate(event,board);
    setVector(drag.key,{x:Math.round(p.x/unit),y:Math.round(-p.y/unit)});
  });
  on(board,"lostpointercapture",()=>{drag=undefined;});
  on(board,"click",event=>{
    const point=event.target.dataset.representative;
    if (point) {select(point);return;}
    if (!details.open || !event.target.dataset.remainder) return;
    const [x,y]=event.target.dataset.remainder.split(",").map(Number);
    const {u,v}=vectors, det=cross(origin,u,v);
    const a=Math.floor((x*v.y-y*v.x)/det), b=Math.floor((u.x*y-u.y*x)/det);
    const target={x:x-a*u.x-b*v.x,y:y-a*u.y-b*v.y};
    reflect({x,y},target);
    find("[data-residue-result]").textContent=`(${x}, ${y}) → (${target.x}, ${target.y})`;
  });
  on(board,"keydown",event=>{
    const grip=event.target.closest("[data-vector]"), delta=keySteps[event.key];
    if (grip && delta) {
      event.preventDefault();
      const key=grip.dataset.vector, p=vectors[key];
      setVector(key,{x:p.x+delta[0],y:p.y+delta[1]});
    } else if (event.target.dataset.representative && ["Enter"," "].includes(event.key)) {
      event.preventDefault(); select(event.target.dataset.representative);
    }
  });
  on(details,"toggle",()=>board.toggleAttribute("data-lattice-tiling",details.open));
  on(copyButton,"click",()=>setCopy(!copied));
  on(find("[data-lemma-case]"),"change",event=>{
    vectors=event.target.value==="extra" ? broad : lemmaCases.primitive;
    clearMove();
    render();
    message.textContent=event.target.value==="primitive"
      ? "余分な格子点がなく、面積は半分です。" : "原点以外の赤い点を選んで位置を比べられます。";
  });
  render();
}

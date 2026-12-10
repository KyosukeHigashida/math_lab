import { LEMMA_RANGES, gridPoints, snapLemma } from "../model.js";
import { cross, lemmaCases, parallelogram, pointKey } from "./geometry.js";
import { attributes, coordinate, metricRow, svgNode, write } from "./drawing.js";

const unit=29;
const xy=p=>[p.x*unit,-p.y*unit];
const polygon=points=>points.map(p=>xy(p).join(",")).join(" ");
const keySteps={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]};
const origin={x:0,y:0};
const [near,wide]=LEMMA_RANGES;
const latticePoints=gridPoints({width:wide*2,height:wide*2}).map(p=>({x:p.x-wide,y:p.y-wide}));
const frame=radius=>{const edge=radius*unit+15;return `-${edge} -${edge} ${2*edge} ${2*edge}`;};

export function lemmaMarkup() {
  return `<div class="lbs-lemma">
    <p class="lbs-support lbs-instruction">面積を枚数で求めるには、一枚ずつが同じ面積である必要があります。原点と二つの端点で三角形を作り、もう一枚を合わせて、三角形に加えられる格子点があるか調べます。</p>
    <svg class="lbs-lemma-board" viewBox="${frame(near)}" aria-label="原点と二つの端点から作る三角形。端点は矢印キーでも移動できます。"></svg>
    <p class="lbs-line-legend" aria-label="平行四辺形の二種類の辺"><span>実線の二辺を含む</span><span>破線の二辺を除く</span></p>
    ${metricRow([["平行四辺形の面積","det"],["数えた格子点","representatives"],["三角形の面積","triangle-area"]],"最小三角形の計測")}
    <div class="lbs-tools lbs-lemma-tools">
      <label>配置 <select data-lemma-case><option value="extra">余分な点を含む</option><option value="primitive">最小三角形</option></select></label>
      <button type="button" data-copy aria-pressed="false">合同な三角形を合わせる</button>
      <label>端点の操作範囲 <select data-lemma-range><option value="${near}">−${near} から ${near}</option><option value="${wide}">−${wide} から ${wide}</option></select></label>
    </div>
    <p class="lbs-support">動かせる端点は黒い丸です。平行四辺形を作ったら、原点以外の朱の点を選んで元の三角形に入るか確かめます。<span>広く見るには操作範囲を切り替えます。図の外に延びた部分は補助図で見られます。</span></p>
    <p class="lbs-support lbs-measure-cue" role="status" data-lemma-cue></p>
    <details class="lbs-lemma-details" data-lemma-overview><summary>平行四辺形の全体を見る（補助図）</summary>
      <p>補助図では端点を移動しません。端まで見渡し、朱の点を選ぶと点対称の対応を確かめられます。</p>
      <svg class="lbs-lemma-overview" viewBox="${frame(2*wide)}" aria-label="平行四辺形全体の補助図"></svg>
    </details>
    <details class="lbs-lemma-details"><summary>平行四辺形を作る理由と、面積が半分になる理由</summary>
      <p>同じ三角形をもう一枚合わせると、二組の平行な辺ができ、平行四辺形になります。この形は同じ向きで敷き詰められるため、三角形の上に隠れている格子点を、敷き詰めの一枚分に集めて比較できます。二辺を座標で表して求める行列式の絶対値が平行四辺形の面積です。三角形はその二等分なので、図の二つの面積も常に2対1になります。</p>
      <p>敷き詰めでは隣の平行四辺形と共有する点があるので、原点につながる実線の二辺は含め、向かい側の破線の二辺は除きます。実線と破線が出会う角も除きます。これを半開平行四辺形と呼びます。同じ境目の点を二度数えないための約束です。</p>
      <p>原点以外の点が元の三角形にあれば、その点を加えて分けられます。対角線の向こうにあっても、平行四辺形の中心に対して反対側に移せば、元の三角形の内側か辺に来ます。反対側も格子点です。従って、これ以上点を加えられない三角形では、数えた範囲に原点しかありません。</p>
      <p>半開の一枚に原点しかないと、敷き詰めた各枚でも格子点は原点に対応する一つだけです。面積1の格子の一マスにも、右と上の辺を除けば格子点が一つです。広い正方形で数えるほど、境目にかかる枚数の割合は小さくなります。面積あたりの点の数を比べれば、一点を受け持つ平行四辺形も面積が1だと分かります。三角形はその半分です。整数の座標を用いた厳密な証明はページ下の「数学的な背景」で読めます。</p>
    </details>
    <details class="lbs-lemma-details" data-residue><summary>部分格子と余りの対応</summary>
      <p>薄い平行四辺形は二辺の整数倍による平行移動です。図の格子点を選ぶと、係数の整数部分を引いて基本領域に戻します。</p>
      <output data-residue-result></output>
    </details>
  </div>`;
}

export function setupLemma(panel,{on}) {
  const find=key=>panel.querySelector(key);
  const board=find(".lbs-lemma-board"), overview=find(".lbs-lemma-overview"), message=find("[data-lemma-cue]"), copyButton=find("[data-copy]");
  const rangeControl=find("[data-lemma-range]");
  const reduce=matchMedia("(prefers-reduced-motion: reduce)");
  const details=find("[data-residue]");
  const guide='<path class="lbs-lemma-included"/><path class="lbs-lemma-excluded"/>';
  overview.innerHTML=`<polygon class="lbs-lemma-source"/><polygon class="lbs-lemma-copy"/>${guide}<g data-overview-marks></g><path class="lbs-lemma-route" visibility="hidden"/><circle class="lbs-lemma-moving" r="5" visibility="hidden"/>`;
  board.innerHTML=`<g data-lattice-copies></g><g data-lemma-grid></g>
    ${guide}<polygon class="lbs-lemma-outline lbs-lemma-source"/>
    <polygon class="lbs-lemma-outline lbs-lemma-copy"/><g data-representatives></g>
    <path class="lbs-lemma-route" visibility="hidden"/><circle class="lbs-lemma-moving" r="5" visibility="hidden"/>
    <text class="lbs-lemma-origin-label" x="-5" y="17" text-anchor="end">原点</text>
    <g class="lbs-lemma-handle" tabindex="0" role="button" data-vector="u"><circle class="lbs-lemma-grab" r="13"/><circle class="lbs-lemma-tip" r="5"/><text x="12" y="-8">u</text></g>
    <g class="lbs-lemma-handle" tabindex="0" role="button" data-vector="v"><circle class="lbs-lemma-grab" r="13"/><circle class="lbs-lemma-tip" r="5"/><text x="12" y="-8">v</text></g>`;
  const lattice=find("[data-lemma-grid]"), copies=find("[data-lattice-copies]");
  const grid=new Map();
  for (const p of latticePoints) {
    const [cx,cy]=xy(p);
    grid.set(p,svgNode(lattice,"circle",{cx,cy,r:1.7,"data-remainder":pointKey(p)}));
  }
  const overviewMarks=overview.querySelector("[data-overview-marks]");
  const marks=new Map(), auxiliaryMarks=new Map();
  const copiesNodes=Array.from({length:8},()=>svgNode(copies,"polygon",{class:"lbs-lattice-cell"}));
  const broad={ u:{x:2,y:0},v:{x:1,y:1} };
  let vectors=broad, state, drag, copied=false, radius=near;
  const inside=p=>Math.abs(p.x)<=radius && Math.abs(p.y)<=radius;
  function showGrid(){
    board.setAttribute("viewBox",frame(radius));
    board.dataset.radius=radius;
    for(const [p,node] of grid) attributes(node,{visibility:inside(p) ? "visible" : "hidden"});
  }
  showGrid();
  function clearMove() {
    for(const node of panel.querySelectorAll(".lbs-lemma-moving,.lbs-lemma-route")) {
      node.getAnimations().forEach(animation=>animation.cancel());
      attributes(node,{visibility:"hidden"});
    }
  }

  function render() {
    state=parallelogram(vectors);
    const {o,u,v,sum,determinant,representatives}=state;
    attributes(find(".lbs-lemma-source"),{points:polygon([o,u,v])});
    for(const surface of [board,overview]) {
      const line=(a,b,c)=>`M${xy(a).join()}L${xy(b).join()}L${xy(c).join()}`;
      attributes(surface.querySelector(".lbs-lemma-included"),{d:line(u,o,v),visibility:copied ? "visible" : "hidden"});
      attributes(surface.querySelector(".lbs-lemma-excluded"),{d:line(u,sum,v),visibility:copied ? "visible" : "hidden"});
    }
    attributes(overview.querySelector(".lbs-lemma-source"),{points:polygon([o,u,v])});
    attributes(overview.querySelector(".lbs-lemma-copy"),{points:polygon([u,sum,v]),"data-active":copied});
    rangeControl.options[0].disabled=[u,v].some(p=>Math.abs(p.x)>near || Math.abs(p.y)>near);
    board.dataset.sum=pointKey(sum);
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
      attributes(marks.get(key),{visibility:inside(p) ? "visible" : "hidden",tabindex:key==="0,0" || !inside(p) ? -1 : 0});
    }
    for(const node of auxiliaryMarks.values()) attributes(node,{visibility:"hidden",tabindex:-1});
    for(const p of representatives) {
      const [cx,cy]=xy(p),key=pointKey(p);
      if(!auxiliaryMarks.has(key)) auxiliaryMarks.set(key,svgNode(overviewMarks,"circle",
        {cx,cy,r:5,"data-overview-point":key,fill:key==="0,0" ? "var(--ink)" : "var(--signal)",
          role:"button","aria-label":`格子点 ${p.x}、${p.y}`}));
      attributes(auxiliaryMarks.get(key),{visibility:"visible",tabindex:key==="0,0" ? -1 : 0});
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
    for(const surface of [board,overview]) {
      const moving=surface.querySelector(".lbs-lemma-moving");
      attributes(surface.querySelector(".lbs-lemma-route"),{d:`M${x} ${y}L${tx} ${ty}`,visibility:"visible"});
      attributes(moving,{cx:tx,cy:ty,visibility:"visible"});
      if (!reduce.matches) moving.animate([{transform:`translate(${x-tx}px,${y-ty}px)`},{transform:"none"}],{duration:260,easing:"ease-out"});
    }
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
    const candidate={...vectors,[key]:snapLemma(next,radius)};
    if (!cross(origin,candidate.u,candidate.v)) {
      if(!drag) message.textContent="原点と二つの端点が一直線に並ぶと面積が0になるので、ここには置けません。";
      else drag.rejected=true;
      return;
    }
    if (pointKey(candidate[key])===pointKey(vectors[key])) return;
    if(drag) drag.rejected=false;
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
  on(board,"lostpointercapture",()=>{
    if(drag?.rejected) message.textContent="三角形の面積が0になる位置を避け、最後に置けた端点を残しました。";
    drag=undefined;
  });
  on(rangeControl,"change",()=>{
    radius=Number(rangeControl.value);
    showGrid();clearMove();render();
  });
  on(overview,"click",event=>{if(event.target.dataset.overviewPoint)select(event.target.dataset.overviewPoint);});
  on(overview,"keydown",event=>{
    if(event.target.dataset.overviewPoint && ["Enter"," "].includes(event.key)){
      event.preventDefault();select(event.target.dataset.overviewPoint);
    }
  });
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

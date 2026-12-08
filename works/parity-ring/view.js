import { initial, parity, defects, flip, toggleEdge, minimumRepair, puzzle } from "./model.js";

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController();
  const { signal } = events;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const points = Array.from({length:6}, (_,i) => {
    const angle = -Math.PI / 2 + i * Math.PI / 3;
    return [180 + 137 * Math.cos(angle), 180 + 137 * Math.sin(angle)];
  });
  let state = initial(), gesture, pulse;
  let searching = false, index = 0, turns = 0, target = 0, hint = null;
  const middle = i => points[i].map((x,k)=>(x+points[(i+1)%6][k])/2);
  root.classList.add("pr-lab");
  root.innerHTML = '<svg viewBox="0 0 360 360" aria-label="輪の六つの点と接続">' +
    points.map(([x,y],i)=>{
      const [u,v]=points[(i+1)%6], [a,b]=middle(i);
      const coords=' x1="'+x+'" y1="'+y+'" x2="'+u+'" y2="'+v+'"';
      return '<line data-wire="'+i+'"'+coords+'/>' +
        '<line data-edge="'+i+'" tabindex="0" role="button"'+coords+'/>' +
        '<path data-twist-index="'+i+'" d="M'+a+' '+(b-6)+'l6 6-6 6-6-6z"/>';
    }).join("") + points.map(([x,y],i)=>'<circle data-node="'+i+'" cx="'+x+'" cy="'+y+'" r="16" tabindex="0" role="button"/>').join("") +
    '<circle data-spark r="7" opacity="0"/></svg>' +
    '<p data-outcome role="status"></p><div class="pr-controls">' +
    '<label>実験 <select data-mode><option value="free">自由に編集</option><option value="repair">最短で二色に塗る</option></select></label>' +
    '<button type="button" data-reset>初期状態に戻す</button>' +
    '<button type="button" data-help-move hidden>一手のヒント</button><button type="button" data-next hidden>次の配置</button></div>' +
    '<details><summary>なぜ違反が残る？</summary><p>白・緑は点の二状態。ひし形の辺は両端が逆であることを要求します。印のない辺は一致を要求します。条件が合わない辺は橙の破線で示します。</p><p>違反のある辺に接する点を裏返すと、違反が隣へ移るか、二つの違反が消えます。どの点を裏返しても違反数の偶奇は変わりません。</p><p data-tex="x_i\\oplus x_{i+1}=e_i" data-display="true"></p><p>輪全体の条件を足すと各点が二度現れて相殺されます。「逆」の辺が奇数本なら解はありません。</p></details>';
  const get = selector => root.querySelector(selector);
  const svg = get("svg");
  function draw() {
    const bad=defects(state), count=bad.filter(Boolean).length;
    root.dataset.parity=String(parity(state.edges));
    root.dataset.defects=String(count);
    state.bits.forEach((value,i)=>{
      const node=get('[data-node="'+i+'"]');
      node.dataset.bit=String(value);
      node.dataset.hint=String(i === hint);
      node.setAttribute("aria-label","点 "+(i+1)+"、"+(value?"緑":"白")+(i === hint ? "。次の候補" : "")+"。裏返す");
    });
    state.edges.forEach((value,i)=>{
      const edge=get('[data-edge="'+i+'"]');
      get('[data-wire="'+i+'"]').dataset.bad=String(bad[i]);
      get('[data-twist-index="'+i+'"]').dataset.twist=String(value);
      edge.setAttribute("aria-label","接続 "+(i+1)+"、"+(value?"逆":"同じ")+"、"+(bad[i]?"違反":"成立")+(searching?"。固定。":"。条件を変える"));
      edge.setAttribute("tabindex",searching ? "-1" : "0");
      edge.setAttribute("aria-disabled",String(searching));
    });
    get("[data-outcome]").textContent = count
      ? "違反 "+count+" 本。"+(count%2 ? "点を裏返しても、違反は奇数のまま。" : "点を裏返して、違反を二つずつ消せます。")
      : "すべて成立。全ての点を裏返した配置も解です。";
    if (searching) get("[data-outcome]").textContent = count
      ? "辺の条件は固定。"+turns+" 手 · 違反 "+count+" 本"+(hint === null ? "" : " · 金色の点を裏返せます。")
      : turns+" 手ですべて成立。初期配置からの最短は "+target+" 手。";
    root.dataset.turns = String(turns);
    get("[data-help-move]").hidden = get("[data-next]").hidden = !searching;
    get("[data-help-move]").disabled = !count;
  }
  function change(node) {
    if (searching && !node.hasAttribute("data-node")) return;
    hint = null;
    pulse?.cancel();
    if (node.hasAttribute("data-node")) {
      const i=Number(node.dataset.node), previous=(i+5)%6;
      const before=defects(state);
      state=flip(state,i);
      turns++;
      if (before[previous]!==before[i] && !reduced.matches) {
        const from=before[i]?i:previous;
        const to=from===i?previous:i;
        pulse=get("[data-spark]").animate([middle(from),points[i],middle(to)].map(([x,y],k)=>({
          transform:"translate("+x+"px,"+y+"px)", opacity:k===2?0:1,
        })),{duration:420});
      }
    } else state=toggleEdge(state,Number(node.dataset.edge));
    draw();
  }
  const targetAt = e => document.elementFromPoint(e.clientX,e.clientY)?.closest("[data-node],[data-edge]");
  svg.addEventListener("pointerdown", e=>{
    const node=targetAt(e);
    if (!node||!svg.contains(node)||gesture) return;
    if (searching && node.hasAttribute("data-edge")) return;
    node.focus();
    svg.setPointerCapture(e.pointerId);
    gesture={id:e.pointerId,last:node,tracing:node.hasAttribute("data-node")};
    change(node);
  },{signal});
  svg.addEventListener("pointermove", e=>{
    if (gesture?.id!==e.pointerId||!gesture.tracing) return;
    const node=targetAt(e);
    if(node?.hasAttribute("data-node")&&svg.contains(node)&&node!==gesture.last){
      gesture.last=node;
      change(node);
    }
  },{signal});
  svg.addEventListener("lostpointercapture",()=>{gesture=null;},{signal});
  svg.addEventListener("keydown", e=>{
    if(![" ","Enter"].includes(e.key)||!e.target.matches("[data-node],[data-edge]")) return;
    e.preventDefault();
    change(e.target);
  },{signal});
  function reset() {
    pulse?.cancel();
    state = searching ? puzzle(index) : initial();
    target = minimumRepair(state)?.cost ?? 0;
    hint = null;
    turns = 0;
    draw();
  }
  get("[data-mode]").addEventListener("change", event => {
    searching = event.target.value === "repair";
    reset();
  }, {signal});
  get("[data-reset]").addEventListener("click", reset, {signal});
  get("[data-next]").addEventListener("click", () => { index++; reset(); }, {signal});
  get("[data-help-move]").addEventListener("click", () => { hint = minimumRepair(state)?.next[0] ?? null; draw(); }, {signal});
  reduced.addEventListener("change",()=>{if(reduced.matches)pulse?.cancel();},{signal});
  draw();
  await math.render(root);
  root.dataset.ready="true";
  return {destroy(){events.abort();pulse?.cancel();root.replaceChildren();delete root.dataset.ready;}};
}

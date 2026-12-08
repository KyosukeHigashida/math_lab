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
  let state = initial(), gesture;
  let pulses = [], marks = [], changedBy = "";
  let guess = "";
  let attempts = [];
  let narration = "";
  let searching = false, index = 0, turns = 0, target = 0, hint = null;
  const middle = i => points[i].map((x,k)=>(x+points[(i+1)%6][k])/2);
  root.classList.add("pr-lab");
  root.innerHTML = '<svg viewBox="0 0 360 360" aria-label="輪の六つの点と接続">' +
    points.map(([x,y],i)=>{
      const [u,v]=points[(i+1)%6], [a,b]=middle(i);
      const coords=' x1="'+x+'" y1="'+y+'" x2="'+u+'" y2="'+v+'"';
      return '<line data-wire="'+i+'"'+coords+'/>' +
        '<line data-edge="'+i+'" tabindex="0" role="button"'+coords+'/>' +
        '<path data-twist-index="'+i+'" d="M'+a+' '+(b-6)+'l6 6-6 6-6-6z"/>' +
        '<circle data-defect-mark="'+i+'" cx="'+a+'" cy="'+b+'" r="12"/>';
    }).join("") + points.map(([x,y],i)=>'<circle data-node="'+i+'" cx="'+x+'" cy="'+y+'" r="16" tabindex="0" role="button"/>').join("") +
    '<text data-figure-count x="180" y="170" text-anchor="middle"></text>' +
    '<text data-figure-note x="180" y="199" text-anchor="middle"></text><g data-history aria-hidden="true"></g>' +
    '<g data-pair-changes aria-hidden="true"></g><circle data-spark="0" r="7" opacity="0"/><circle data-spark="1" r="7" opacity="0"/></svg>' +
    '<p data-cause aria-live="polite"></p>' +
    '<p data-outcome role="status"></p><div class="pr-controls">' +
    '<label>実験 <select data-mode><option value="free">自由に編集</option><option value="repair">最短で二色に塗る</option></select></label>' +
    '<button type="button" data-reset>初期状態に戻す</button>' +
    '<label data-guess-controls hidden>最短の予想 <select data-guess><option value="">選ばない</option><option value="1">1 手</option><option value="2">2 手</option><option value="3">3 手</option></select></label>' +
    '<button type="button" data-undo hidden>一手戻す</button><button type="button" data-help-move hidden>一手のヒント</button><button type="button" data-next hidden>次の配置</button></div>' +
    '<details><summary>なぜ違反が残る？</summary><p>白・緑は点の二状態。ひし形の辺は両端が逆であることを要求します。印のない辺は一致を要求します。条件が合わない辺は橙の破線と輪印で示します。輪印の移動、二つの合流、二つへの分岐は、裏返した点に接する二辺の変化です。</p><p>違反のある辺に接する点を裏返すと、違反が隣へ移るか、二つの違反が消えます。どの点を裏返しても違反数の偶奇は変わりません。最短修復の ＋ と − は、解までの残り最短手数が一手減ったか増えたかを示します。</p><p data-tex="x_i\\oplus x_{i+1}=e_i" data-display="true"></p><p>輪全体の条件を足すと各点が二度現れて相殺されます。「逆」の辺が奇数本なら解はありません。</p></details>';
  const get = selector => root.querySelector(selector);
  const svg = get("svg");
  function draw() {
    const bad=defects(state), count=bad.filter(Boolean).length;
    root.dataset.parity=String(parity(state.edges));
    root.dataset.defects=String(count);
    get("[data-pair-changes]").innerHTML = marks.map(({edge,added}) => {
      const [x,y] = middle(edge), px = x + (180-x) * .24, py = y + (180-y) * .24;
      const shape = changedBy === "node" ? '<circle r="10"/>' : '<rect x="-9" y="-9" width="18" height="18" rx="1"/>';
      return '<g class="pr-change" data-edge-change="'+(added?'added':'removed')+'" data-changed-edge="'+edge+'" transform="translate('+px+' '+py+')">'+shape+
        '<text text-anchor="middle" y="5">'+(added?'＋':'−')+'</text></g>';
    }).join("");
    root.dataset.changedBy = changedBy;
    state.bits.forEach((value,i)=>{
      const node=get('[data-node="'+i+'"]');
      node.dataset.bit=String(value);
      node.dataset.hint=String(i === hint);
      node.setAttribute("aria-label","点 "+(i+1)+"、"+(value?"緑":"白")+(i === hint ? "。次の候補" : "")+"。裏返す");
    });
    state.edges.forEach((value,i)=>{
      const edge=get('[data-edge="'+i+'"]');
      get('[data-wire="'+i+'"]').dataset.bad=String(bad[i]);
      get(`[data-defect-mark="${i}"]`).dataset.bad=String(bad[i]);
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
      : turns+" 手ですべて成立。初期配置からの最短は "+target+" 手。" +
        (guess ? ` 予想は ${guess} 手。${Number(guess) === target ? '的中。' : '試した手順と比べよう。'}` : '');
    get("[data-figure-count]").textContent = searching ? `${turns} 手` : `違反 ${count} 本`;
    get("[data-figure-note]").textContent = searching
      ? !count ? `最短は ${target} 手` : guess ? `予想 ${guess} 手` : '何手で直せる？'
      : `違反の数は ${count % 2 ? '奇数' : '偶数'}`;
    const recent = attempts.slice(-7);
    get("[data-history]").innerHTML = recent.map(({ improvement }, i) => {
      const x = 180 + (i - (recent.length - 1) / 2) * 21;
      return `<circle cx="${x}" cy="220" r="8" data-nearer="${improvement}"/>
        <text x="${x}" y="224" text-anchor="middle">${improvement ? '+' : '−'}</text>`;
    }).join("");
    get("[data-cause]").textContent = narration || "点を裏返して、橙の輪印の動きを見る。";
    root.dataset.turns = String(turns);
    get("[data-help-move]").hidden = get("[data-next]").hidden = !searching;
    get("[data-help-move]").disabled = !count;
    get("[data-guess-controls]").hidden = get("[data-undo]").hidden = !searching;
    get("[data-undo]").disabled = attempts.length === 0;
    get("[data-guess]").disabled = attempts.length > 0;
  }
  function stopPulses() {
    for (const pulse of pulses) pulse.cancel();
    pulses = [];
  }
  function animateDefects(tracks) {
    if (reduced.matches) return;
    pulses = tracks.map((track, index) => get(`[data-spark="${index}"]`).animate(
      track.map(({ position: [x, y], opacity }) => ({ transform: `translate(${x}px, ${y}px)`, opacity })),
      { duration: 530, easing: "ease-in-out" },
    ));
  }
  function change(node) {
    if (searching && !node.hasAttribute("data-node")) return;
    hint = null;
    stopPulses();
    const beforeMove = defects(state);
    changedBy = node.hasAttribute("data-node") ? "node" : "condition";
    if (node.hasAttribute("data-node")) {
      const i = Number(node.dataset.node), previous = (i + 5) % 6;
      const before = defects(state);
      const previousState = state;
      state = flip(state, i);
      if (searching) attempts.push({ previousState, improvement: minimumRepair(state).cost < minimumRepair(previousState).cost });
      turns++;
      if (before[previous] !== before[i]) {
        const from = before[i] ? i : previous;
        const to = from === i ? previous : i;
        narration = "違反が、裏返した点を通って隣の辺へ移った。";
        animateDefects([[{ position: middle(from), opacity: 1 }, { position: points[i], opacity: 1 }, { position: middle(to), opacity: 0 }]]);
      } else if (before[i]) {
        narration = "二つの違反が、裏返した点で出会って消えた。";
        animateDefects([i, previous].map(edge => [{ position: middle(edge), opacity: 1 }, { position: points[i], opacity: 0 }]));
      } else {
        narration = "裏返した点から、両隣に違反が一つずつ現れた。";
        animateDefects([i, previous].map(edge => [{ position: points[i], opacity: 1 }, { position: middle(edge), opacity: 0 }]));
      }
    } else {
      state = toggleEdge(state, Number(node.dataset.edge));
      narration = "辺の条件を変えたので、輪全体の偶奇も変わった。";
    }
    marks = defects(state).flatMap((value,edge) => value === beforeMove[edge] ? [] : [{edge,added:value}]);
    if (searching) narration += attempts.at(-1).improvement ? ' 解に一手近づいた。' : ' 解から一手遠ざかった。';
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
    stopPulses();
    narration = "";
    marks = []; changedBy = "";
    state = searching ? puzzle(index) : initial();
    target = minimumRepair(state)?.cost ?? 0;
    hint = null;
    turns = 0;
    attempts = [];
    draw();
  }
  get("[data-mode]").addEventListener("change", event => {
    searching = event.target.value === "repair";
    guess = get("[data-guess]").value = "";
    reset();
  }, {signal});
  get("[data-reset]").addEventListener("click", reset, {signal});
  get("[data-next]").addEventListener("click", () => { index++; guess = get("[data-guess]").value = ""; reset(); }, {signal});
  get("[data-guess]").addEventListener("change", event => { guess = event.target.value; draw(); }, {signal});
  get("[data-undo]").addEventListener("click", () => {
    if (!attempts.length) return;
    state = attempts.pop().previousState;
    turns--;
    hint = null;
    stopPulses();
    marks = []; changedBy = "";
    narration = "一手戻した。別の点を試せます。";
    draw();
  }, {signal});
  get("[data-help-move]").addEventListener("click", () => { hint = minimumRepair(state)?.next[0] ?? null; draw(); }, {signal});
  reduced.addEventListener("change",()=>{if(reduced.matches)stopPulses();},{signal});
  draw();
  await math.render(root);
  root.dataset.ready="true";
  return {destroy(){events.abort();stopPulses();root.replaceChildren();delete root.dataset.ready;}};
}

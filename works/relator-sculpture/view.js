import { playbackControl } from "../../assets/playback-control.js";
import { planFold } from "./media/fold-motion.js";
import { graphFrom, key, normal, tex, wordTex, equal, inverse, quotientClasses } from "./model.js";

const worlds = {
  free: ["自由な道", "F(a,b)"],
  abelian: ["交換を許す", "ab=ba"],
  torus: ["交換と三周期", "ab=ba,\\quad a^3=b^3=e"],
  product: ["三回転と折り返し", "a^3=b^2=e"],
  s3: ["交互二回で閉じる", "a^3=b^2=(ab)^2=e"],
};
const nextWorlds = { free: ["abelian", "product"], abelian: ["torus"], product: ["s3"], torus: [], s3: [] };
const startWords = () => [["a", "b"], ["b", "a"]];
const labels = { a: "a", A: "a⁻¹", b: "b", B: "b⁻¹" };
const radius = 3;
const centre = 246;
const span = centre * 2;
const closeSpan = 280;
const finite = mode => mode === "torus" || mode === "s3";
let mountId = 0;

function makeMap(mode, origin = []) {
  const data = graphFrom(origin, mode, radius);
  const [originX, originY] = mode === "abelian" ? normal(origin, mode) : [0, 0];
  const byKey = new Map(data.nodes.map((node, index) => [node.key, index]));
  const edges = data.nodes.map(() => new Map());
  data.edges.forEach(edge => edges[edge.from].set(edge.letter, edge));
  const pos = data.nodes.map((node) => {
    if (mode === "abelian" || mode === "torus") {
      const [x, y] = normal(node.word, mode);
      return mode === "torus"
        ? [centre + (x - 1) * 114, centre - (y - 1) * 114]
        : [centre + (x - originX) * 66, centre - (y - originY) * 66];
    }
    if (mode === "s3") {
      const left = [[], ["a"], ["a", "a"]].findIndex(word => key(word, mode) === node.key);
      const right = [["b"], ["b", "a"], ["b", "a", "a"]].findIndex(word => key(word, mode) === node.key);
      const angle = ((left >= 0 ? left : right) * 2 * Math.PI) / 3 - Math.PI / 2;
      return [(left >= 0 ? 124 : 368) + 88 * Math.cos(angle), centre + 124 * Math.sin(angle)];
    }
    if (!node.distance) return [centre, centre];
    const first = ["a", "b", "A", "B"].indexOf(node.walk[0]);
    let angle = -Math.PI / 2 + first * Math.PI / 2;
    node.walk.slice(1).forEach((letter, index) => {
      const allowed = ["a", "b", "A", "B"].filter(c => c !== inverse([node.walk[index]])[0]);
      angle += (allowed.indexOf(letter) - 1) * (index ? 0.16 : 0.5);
    });
    const length = [0, 85, 153, 216][node.distance];
    return [centre + length * Math.cos(angle), centre + length * Math.sin(angle)];
  });
  return { ...data, pos, byKey, edgesFrom: edges, mode, origin: [...origin] };
}

function curve(map, edge, positions = map.pos) {
  const from = positions[edge.from], to = positions[edge.to];
  const dx = to[0] - from[0], dy = to[1] - from[1];
  const length = Math.hypot(dx, dy) || 1;
  const wrap = map.mode === "torus" && length > 150;
  const bend = wrap ? (edge.letter === edge.letter.toLowerCase() ? 69 : -69) : 0;
  const mid = [(from[0] + to[0]) / 2 + dy / length * bend, (from[1] + to[1]) / 2 - dx / length * bend];
  return {
    path: `M${from}Q${mid} ${to}`,
    point(t) {
      return from.map((value, i) => (1 - t)**2 * value + 2 * t * (1 - t) * mid[i] + t*t*to[i]);
    },
  };
}
const segment = (...args) => curve(...args).path;

async function mountWalk(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController(), signal = events.signal;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const markerId = `rs-tip-${++mountId}`;
  let map = makeMap("free"), words = startWords(), selected = 0, reviewed = null;
  let fold = null, ghost = null, frame = 0, speed = 1, paused = false, lastTime, disposed = false;
  let queue = Promise.resolve(), drag = null, fresh = null, cameraMoved = false;
  let cameraMode = "overview", camera = [centre, centre], pan = null;
  root.innerHTML = `
    <div class="rs-stage">
      <div class="rs-caption">
        <span data-window-caption></span><span class="world-title" data-world-title></span>
        <span class="rs-legend"><span class="step-a" data-tex="a"></span><span class="step-b" data-tex="b"></span><span>点線は逆向き</span></span>
        <ol class="rs-phases" aria-label="同一視の段階" hidden>
          <li data-fold-stage="group">点の対応</li><li data-fold-stage="edges">辺の対応</li><li data-fold-stage="merge">融合</li>
        </ol>
      </div>
      <svg viewBox="0 0 492 492" data-work-surface="ケイリーグラフの描画面" tabindex="0" aria-label="ケイリーグラフ。道の先端から光る辺を選びます。" aria-describedby="${markerId}-keys">
        <defs>${["a", "b"].map(letter => `<marker id="${markerId}-${letter}" orient="auto" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" refX="8" refY="5"><path class="ink-${letter}" d="M0,1 L9,5 L0,9Z"/></marker>`).join("")}</defs>
        <g data-art></g>
      </svg>
      <div class="rs-camera" data-control-strip aria-label="地図の見方">
        <button type="button" data-control="quiet" data-camera="overview">窓の全景</button>
        <button type="button" data-control="quiet" data-camera="local">先端に寄る</button>
      </div>
      <div class="rs-routes" aria-label="編集する道">
        <button data-route="0"><span>青緑の道</span><span data-word="0"></span></button>
        <button data-route="1"><span>琥珀の道</span><span data-word="1"></span></button>
      </div>
      <div class="rs-walk"><div data-walk aria-label="選んだ道の全経路"></div></div>
    </div>
    <p class="rs-feedback" role="status"></p>
    <div class="rs-settings" data-control-strip>
      <label>関係式 <select data-control="outline" aria-label="関係式を加える"></select></label>
      <button data-control="quiet" data-clear>選択中の道を消す</button>
      <button data-control="quiet" data-reset>最初に戻る</button>
      <span class="rs-playback" data-control-strip>
        <button data-control="outline" data-pause>一時停止</button>
        <label>速さ <select data-speed aria-label="同一視の速さ"><option value=".5">ゆっくり</option><option value="1" selected>通常</option><option value="2">速く</option></select></label>
      </span>
    </div>
    <details><summary>操作の補足</summary><p id="${markerId}-keys">道の名前か色付きの先端で編集する道を選べます。図にフォーカスし、A / B で進み、Shift + A / B で逆向きへ。Backspace は一歩戻る。1 / 2 で道を切り替えます。「先端に寄る」と、図の空いた場所をドラッグして見回せます。キーボードは + / − で拡大と全景、Shift + 矢印キーで視点を移します。履歴の一歩を選ぶとその地点へ視点が戻ります。図にフォーカスして左右キーで経路を追い、Escape で先端へ戻れます。</p></details>
    <details><summary>現在の関係式と二本の道</summary>
      <p data-relation></p><p data-image="0"></p><p data-image="1"></p>
    </details>`;
  const svg = root.querySelector(".rs-stage > svg"), art = svg.querySelector("[data-art]");
  const feedback = root.querySelector(".rs-feedback"), condition = root.querySelector(".rs-settings select");
  const pause = root.querySelector("[data-pause]"), speedControl = root.querySelector("[data-speed]");
  const clear = root.querySelector("[data-clear]");

  const indexOf = (m, word) => m.byKey.get(key(word, m.mode));
  function refocus(word, force = false) {
    if (finite(map.mode)) return;
    const index = indexOf(map, word);
    if (force || index === undefined || map.nodes[index].distance >= radius) {
      map = makeMap(map.mode, word);
      cameraMoved = true;
      fresh = null;
      ghost = null;
    }
  }
  const cameraButtons = [...root.querySelectorAll("[data-camera]")];
  function setCamera(nextMode, focusTip = true) {
    cameraMode = finite(map.mode) ? "overview" : nextMode;
    if (focusTip && cameraMode === "local") {
      const word = reviewed === null ? words[selected] : words[selected].slice(0, reviewed);
      camera = map.pos[indexOf(map, word)] ?? [centre, centre];
    } else if (cameraMode === "overview") camera = [centre, centre];
    drawCamera();
  }
  function drawCamera() {
    const localView = !fold && cameraMode === "local";
    const width = localView ? closeSpan : span;
    const limit = value => Math.max(width / 2, Math.min(span - width / 2, value));
    const [x, y] = camera.map(limit);
    if (localView) camera = [x, y];
    svg.setAttribute("viewBox", `${x-width/2} ${y-width/2} ${width} ${width}`);
    root.dataset.camera = localView ? "local" : "overview";
    for (const button of cameraButtons) {
      button.disabled = Boolean(fold) || finite(map.mode);
      button.setAttribute("aria-pressed", String(button.dataset.camera === root.dataset.camera));
    }
    cameraButtons[0].textContent = finite(map.mode) ? "全体図" : "窓の全景";
  }
  function shiftCamera(dx, dy) {
    camera = [camera[0] + dx, camera[1] + dy];
    drawCamera();
  }
  function route(m, word, positions, identifier) {
    let markup = "";
    for (let i = 0; i < word.length; i++) {
      const from = indexOf(m, word.slice(0, i));
      const edge = m.edgesFrom[from]?.get(word[i]);
      if (edge) {
        const inspecting = identifier === selected && reviewed === i + 1;
        const geometry = curve(m, edge, positions);
        markup += `<path class="${inspecting ? "inspecting" : ""}" d="${geometry.path}"/>`;
        if (inspecting) {
          const generator = edge.letter.toLowerCase();
          markup += `<path class="inspect-arrow generator-${generator}" d="M${geometry.point(.44)}L${geometry.point(.62)}" marker-end="url(#${markerId}-${generator})"/>`;
        }
      }
    }
    return markup;
  }

  function drawArt() {
    const current = fold?.old ?? map;
    const { pos } = current;
    const displayed = fold?.positions ?? pos;
    const stage = fold?.phase ?? "ready";
    const active = indexOf(current, words[selected]);
    const ambient = current.edges.filter(({ letter }) => letter === letter.toLowerCase())
      .filter((edge) => !(edge.letter === "b" && ["product", "s3"].includes(current.mode) && edge.from > edge.to));
    const endpoint = (i, word) => {
      const [x, y] = displayed[indexOf(current, word)] ?? [];
      if (x === undefined) return "";
      const other = indexOf(current, words[1 - i]);
      const samePlace = other === indexOf(current, word);
      const r = (samePlace ? 10 + i * 7 : 12) + (i === selected ? 3 : 0);
      const label = i ? "琥珀" : "青緑";
      const selectedHere = i === selected && !fold && reviewed === null;
      return `${selectedHere ? `<circle class="tip-halo route-${i}" cx="${x}" cy="${y}" r="${r + 6}"/>` : ""}<circle class="cursor route-${i}" data-endpoint="${i}" cx="${x}" cy="${y}" r="${r}"><title>${label}の道の先端</title></circle>`;
    };
    const pair = fold?.firstPair?.map(i => displayed[i]);
    const trailMarks = stage === "merge" && pair ? fold.firstPair.map((index, i) => {
      const [x, y] = pos[index], [u, v] = displayed[index];
      return `<g class="rs-origin-trail route-${i}" data-trace="${index}"><circle cx="${x}" cy="${y}" r="12"/><path d="M${x},${y}L${u},${v}"/></g>`;
    }).join("") : "";
    const pairMarks = pair && stage !== "merge" ? `<g data-first-pair aria-hidden="true"><path d="M${pair[0]}L${pair[1]}"/>${pair.map(([x,y]) => `<circle cx="${x}" cy="${y}" r="21"/>`).join("")}</g>` : "";
    const rendezvous = fold?.othersShown && stage === "group"
      ? fold.visibleGroups.flatMap(group => group.slice(1).map(i => {
          const [a, b] = displayed[group[0]], [x, y] = displayed[i];
          return `<path class="seam" d="M${a},${b}L${x},${y}"/>`;
        })).join("")
      : "";
    const outgoing = fold || reviewed !== null ? [] : [...(current.edgesFrom[active]?.values() ?? [])];
    const edgeSeams = fold && stage !== "group" ? fold.visibleEdges.flatMap(group => {
      const anchor = curve(current, group[0], displayed).point(.5);
      const generator = group[0].letter;
      return group.map(edge => {
        const geometry = curve(current, edge, displayed);
        return `${stage === "edges" ? `<path class="edge-seam generator-${generator}" d="M${anchor}L${geometry.point(.5)}"/>` : ""}<path class="edge-match generator-${generator}" d="${geometry.path}"/><path class="match-arrow generator-${generator}" d="M${geometry.point(.45)}L${geometry.point(.61)}" marker-end="url(#${markerId}-${generator})"/>`;
      });
    }).join("") : "";
    const examined = reviewed !== null && indexOf(current, words[selected].slice(0, reviewed));
    svg.dataset.stage = stage;
    art.innerHTML = `
      ${ghost ? `<g class="former">${ghost.pos.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6"/>`).join("")}
        ${words.map(w => route(ghost, w, ghost.pos)).join("")}</g>` : ""}
      ${cameraMoved && !fold ? `<circle class="window-anchor" cx="${pos[0][0]}" cy="${pos[0][1]}" r="23"/>` : ""}
      <g class="base-edges">${ambient.map(edge => `<path class="generator-${edge.letter} ${Math.max(current.nodes[edge.from].distance, current.nodes[edge.to].distance) === radius ? "peripheral" : ""}" d="${segment(current, edge, displayed)}"/>`).join("")}</g>
      ${rendezvous}
      ${edgeSeams}
      ${words.map((w, i) => `<g class="trail route-${i} ${selected === i ? "active-trail" : ""}">${route(current, w, displayed, i)}</g>`).join("")}
      ${fresh && !fold && !reduced.matches ? `<path class="arrival route-${selected}" pathLength="1" d="${segment(current, fresh)}"/><circle class="walking-dot route-${selected}" r="6"><animateMotion dur=".32s" path="${segment(current, fresh)}"/></circle>` : ""}
      ${displayed.map(([x, y], i) => `<circle class="station ${current.nodes[i].key === key([], current.mode) ? "origin" : ""}" data-station="${i}" cx="${x}" cy="${y}" r="${i ? 5.5 : 8}"/>`).join("")}
      <g class="options">${outgoing.map(edge => {
        const geometry = curve(current, edge);
        const generator = edge.letter.toLowerCase();
        const sameReverse = generator === "b" && ["product", "s3"].includes(current.mode);
        const fraction = sameReverse ? (edge.letter === "B" ? .68 : .40) : .65;
        const base = geometry.point(fraction - .07), tip = geometry.point(fraction + .08);
        const [px,py] = geometry.point(fraction);
        const dx = tip[0] - base[0], dy = tip[1] - base[1], len = Math.hypot(dx, dy) || 1;
        const side = sameReverse && edge.letter === "B" ? -1 : 1;
        const labelX = px + side * dy / len * 11, labelY = py - side * dx / len * 11;
        return `<g data-step="${edge.letter}" data-next="${edge.to}" data-inverse="${edge.letter !== generator}"><title>${labels[edge.letter]} の辺をたどる</title>
          <path class="option-line generator-${generator}" d="${geometry.path}"/>
          <path class="option-tip generator-${generator}" d="M${base}L${tip}" marker-end="url(#${markerId}-${generator})"/>
          <text class="option-text ink-${generator}" x="${labelX}" y="${labelY+4}">${labels[edge.letter]}</text>
          <path class="edge-hit" d="${geometry.path}"/><circle class="edge-hit-label" cx="${labelX}" cy="${labelY}" r="12"/>
        </g>`;
      }).join("")}</g>
      ${examined !== false && examined !== undefined ? `<circle class="examined" cx="${displayed[examined][0]}" cy="${displayed[examined][1]}" r="17"/>` : ""}
      ${words.map((w, i) => endpoint(i, w)).join("")}
      ${trailMarks}
      ${pairMarks}
      ${fold?.othersShown && stage === "group" ? fold.visibleGroups.flatMap((group, ordinal) => group.map(i => `<text class="class-number" x="${displayed[i][0]}" y="${displayed[i][1] - 13}">${ordinal + 1}</text>`)).join("") : ""}
      ${drag?.point ? `<path class="rubber route-${selected}" d="M${pos[active]}L${drag.point}"/>` : ""}
    `;
  }

  function drawWalk() {
    const trail = root.querySelector("[data-walk]");
    const previous = document.activeElement?.dataset.walkIndex;
    const ex = reviewed ?? words[selected].length;
    const signature = `${selected}:${words[selected].join("")}:${ex}:${Boolean(fold)}`;
    if (trail.dataset.signature === signature) return;
    trail.dataset.signature = signature;
    trail.innerHTML = [null, ...words[selected]].map((letter, i) =>
      `<button class="${letter ? "step-" + letter.toLowerCase() : ""}" data-walk-index="${i}" aria-current="${i === ex ? "step" : "false"}" aria-label="${letter ? i + " 歩目 " + labels[letter] : "出発点"}" ${fold ? "disabled" : ""}><span data-tex="${letter ? wordTex([letter]) : "e"}"></span></button>`
    ).join("");
    if (previous !== undefined) trail.querySelector(`[data-walk-index="${previous}"]`)?.focus({preventScroll:true});
    if (trail.scrollWidth > trail.clientWidth) {
      const item = trail.querySelector('[aria-current="step"]');
      trail.scrollLeft = item.offsetLeft - trail.clientWidth / 2 + item.offsetWidth / 2;
    }
  }
  function updatePlayback() {
    const label = fold && reduced.matches
      ? (fold.phase === "group" ? "重なる辺を見る" : "合流結果を見る")
      : paused && fold ? "再開" : "一時停止";
    playbackControl(pause, label, Boolean(fold));
    speedControl.disabled = !fold || reduced.matches;
  }

  function draw() {
    drawArt();
    drawWalk();
    drawCamera();
    const caption = root.querySelector("[data-window-caption]");
    const shown = fold?.old ?? map;
    const scope = finite(shown.mode) ? `有限群の全 ${shown.nodes.length} 点` : "無限群の観察窓 · 半径3";
    const selectedStep = reviewed === null ? "" : ` · ${reviewed}歩目`;
    caption.textContent = scope + selectedStep;
    const title = root.querySelector("[data-world-title]");
    title.textContent = fold ? `${worlds[fold.old.mode][0]} → ${worlds[map.mode][0]}` : worlds[map.mode][0];
    root.querySelector(".rs-legend").hidden = Boolean(fold);
    root.querySelector(".rs-phases").hidden = !fold;
    for (const item of root.querySelectorAll("[data-fold-stage]")) {
      if (item.dataset.foldStage === fold?.phase) item.setAttribute("aria-current", "step");
      else item.removeAttribute("aria-current");
    }
    root.dataset.window = key(map.origin, map.mode);
    root.dataset.mode = map.mode;
    root.dataset.equal = String(equal(...words, map.mode));
    root.dataset.phase = fold?.phase ?? "ready";
    root.dataset.activeRoute = String(selected);
    root.dataset.words = words.map(word => word.join("")).join("|");
    root.querySelectorAll("[data-route]").forEach((b, i) => { b.disabled = Boolean(fold); b.setAttribute("aria-pressed", String(i === selected)); });
    root.querySelectorAll("[data-word]").forEach((node, i) => { node.dataset.tex = wordTex(words[i]); });
    root.querySelectorAll("[data-image]").forEach((node, i) => { node.dataset.tex = `${wordTex(words[i])}\\mapsto ${tex(words[i], map.mode)}`; });
    root.querySelector("[data-relation]").dataset.tex = worlds[map.mode][1];
    const options = nextWorlds[map.mode];
    if (condition.dataset.mode !== map.mode) {
      condition.dataset.mode = map.mode;
      condition.replaceChildren(new Option(worlds[map.mode][0], ""));
      for (const mode of options) condition.add(new Option(worlds[mode][0], mode));
    }
    condition.disabled = Boolean(fold) || !options.length;
    clear.disabled = Boolean(fold) || !words[selected].length;
    updatePlayback();
    const message = fold
      ? {
          group: fold.visibleGroups.length ? "重なる点の例を、同じ番号と糸で示しています。" : "この窓には、同じ場所に重なる点がありません。",
          edges: fold.visibleEdges.length ? "同じ始点と生成元をもつ辺が、一つの矢印になります。" : "この窓には、同じ矢印に重なる辺がありません。",
          merge: "点が合流し、対応する矢印が一つの辺に重なります。",
        }[fold.phase]
      : reviewed !== null ? `${reviewed}歩目を観察中。歩行を続けるには最後の文字を選んでください。`
      : root.dataset.equal === "true" ? "二つの道は同じ場所に着きます。" : "二つの道は別の場所に着きます。";
    if ((!fold || reduced.matches) && feedback.textContent !== message) feedback.textContent = message;
    queue = queue.then(() => disposed ? undefined : math.render(root));
  }

  function cancelAnimation() {
    cancelAnimationFrame(frame);
    frame = 0;
    lastTime = undefined;
  }
  function endFold() {
    cancelAnimation();
    if (!fold) return;
    ghost = fold.old;
    fold = null;
    paused = false;
    setCamera(cameraMode);
    draw();
  }
  function tick(now) {
    if (disposed || !fold || paused) return;
    fold.elapsed += lastTime === undefined ? 0 : Math.min(now - lastTime, 40) * speed;
    lastTime = now;
    if (fold.elapsed >= fold.plan.end) { endFold(); return; }
    if (fold.elapsed >= fold.plan.start) {
      fold.positions = fold.plan.positions(fold.elapsed);
      if (fold.phase !== "merge") {
        fold.phase = "merge";
        draw();
      } else drawArt();
    } else if (fold.elapsed >= fold.plan.points && fold.phase === "group") {
      fold.phase = "edges";
      draw();
    }
    if (fold.phase === "group" && !fold.othersShown && fold.elapsed >= fold.plan.reveal) {
      fold.othersShown = true;
      drawArt();
    }
    frame = requestAnimationFrame(tick);
  }
  function addCondition(mode) {
    if (fold || !nextWorlds[map.mode].includes(mode)) return;
    const old = map;
    map = makeMap(mode, old.origin);
    const targets = old.nodes.map(node => indexOf(map, node.word));
    const { vertices: groups, edges: edgeGroups } = quotientClasses(old, mode);
    // Only spotlight a few classes at once. All classes still participate in the merge.
    const [x, y] = old.pos[indexOf(old, words[selected])] ?? [centre, centre];
    const distanceToTip = index => Math.hypot(x - old.pos[index][0], y - old.pos[index][1]);
    const score = group => Math.min(...group.map(distanceToTip));
    const visibleGroups = groups.sort((a, b) => score(a) - score(b)).slice(0, 3);
    const edgeScore = group => score(group.flatMap(edge => [edge.from, edge.to]));
    const visibleEdges = ["a", "b"].flatMap(generator =>
      edgeGroups.filter(group => group[0].letter === generator)
        .sort((a, b) => edgeScore(a) - edgeScore(b)).slice(0, 1),
    );
    fresh = null;
    reviewed = null;
    const [tipA, tipB] = words.map(word => indexOf(old, word));
    const firstPair = tipA !== undefined && tipB !== undefined && tipA !== tipB
      && targets[tipA] === targets[tipB] ? [tipA, tipB] : null;
    const plan = planFold(root.dataset.artwork, old.pos, targets.map(index => map.pos[index]), firstPair);
    fold = { old, targets, visibleGroups, visibleEdges, firstPair, plan, othersShown: !firstPair || reduced.matches, elapsed: 0, phase: "group" };
    draw();
    if (!reduced.matches) frame = requestAnimationFrame(tick);
  }
  function step(letter) {
    if (fold || reviewed !== null || words[selected].length >= 24) return;
    const index = indexOf(map, words[selected]), edge = map.edgesFrom[index]?.get(letter);
    if (!edge) return;
    cameraMoved = false;
    const previous = [...words[selected]];
    words[selected].push(letter);
    refocus(words[selected]);
    fresh = map.edgesFrom[indexOf(map, previous)]?.get(letter);
    setCamera(cameraMode);
    draw();
  }
  function choose(i, follow = true) {
    if (fold) return;
    selected = i;
    cameraMoved = false;
    reviewed = null;
    fresh = null;
    if (!fold) {
      refocus(words[selected]);
      if (follow) setCamera(cameraMode);
    }
    draw();
  }
  function inspectStep(index) {
    if (fold) return;
    cameraMoved = false;
    reviewed = index >= words[selected].length ? null : index;
    fresh = null;
    const prefix = words[selected].slice(0, index);
    if (reviewed === null) refocus(prefix);
    else if (indexOf(map, prefix) === undefined || (index > 0 && indexOf(map, prefix.slice(0, -1)) === undefined)) refocus(prefix, true);
    setCamera(cameraMode);
    draw();
  }
  function local(event) {
    const matrix = svg.getScreenCTM();
    if (!matrix) return null;
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    return [p.x, p.y];
  }
  svg.addEventListener("pointerdown", event => {
    const node = event.target.closest("[data-endpoint]");
    const start = local(event);
    if (!start || fold || event.button !== 0) return;
    if (!node) {
      if (cameraMode !== "local" || event.target.closest("[data-step]")) return;
      pan = { id: event.pointerId, x: event.clientX, y: event.clientY };
      svg.setPointerCapture(event.pointerId);
      return;
    }
    choose(Number(node.dataset.endpoint), false);
    drag = { id: event.pointerId, start, point: null };
    svg.setPointerCapture(event.pointerId);
    event.preventDefault();
  }, { signal });
  svg.addEventListener("pointermove", event => {
    if (pan?.id === event.pointerId) {
      const gain = closeSpan / svg.getBoundingClientRect().width;
      shiftCamera((pan.x - event.clientX) * gain, (pan.y - event.clientY) * gain);
      pan.x = event.clientX;
      pan.y = event.clientY;
      return;
    }
    if (drag?.id !== event.pointerId) return;
    drag.point = local(event);
    drawArt();
  }, { signal });
  svg.addEventListener("pointerup", event => {
    if (pan?.id === event.pointerId) pan = null;
    if (drag?.id !== event.pointerId) return;
    const end = local(event), start = drag.start;
    drag = null;
    if (end && Math.hypot(end[0] - start[0], end[1] - start[1]) > 14) {
      const index = indexOf(map, words[selected]);
      const choices = [...(map.edgesFrom[index]?.values() ?? [])];
      const distanceTo = edge => Math.hypot(map.pos[edge.to][0] - end[0], map.pos[edge.to][1] - end[1]);
      choices.sort((a,b) => distanceTo(a) - distanceTo(b));
      const edge = choices.find(option => distanceTo(option) < 25);
      if (edge) { step(edge.letter); return; }
    }
    drawArt();
  }, { signal });
  svg.addEventListener("pointercancel", () => { drag = null; pan = null; drawArt(); }, { signal });
  svg.addEventListener("click", event => {
    const edge = event.target.closest("[data-step]");
    if (edge) step(edge.dataset.step);
  }, { signal });
  svg.addEventListener("keydown", event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (!fold && (event.key === "+" || event.key === "=" || event.key === "-")) {
      setCamera(event.key === "-" ? "overview" : "local");
      event.preventDefault();
      return;
    }
    const arrows = { ArrowLeft: [-24,0], ArrowRight: [24,0], ArrowUp: [0,-24], ArrowDown: [0,24] };
    if (!fold && cameraMode === "local" && event.shiftKey && event.key in arrows) {
      shiftCamera(...arrows[event.key]);
      event.preventDefault();
      return;
    }
    if (event.key in labels) step(event.key);
    else if (event.key === "1" || event.key === "2") choose(Number(event.key) - 1);
    else if (event.key === "ArrowLeft") inspectStep(Math.max(0, (reviewed ?? words[selected].length) - 1));
    else if (event.key === "ArrowRight") inspectStep(Math.min(words[selected].length, (reviewed ?? words[selected].length) + 1));
    else if (event.key === "Escape") inspectStep(words[selected].length);
    else if (event.key === "Backspace" && !fold && reviewed === null) {
      words[selected].pop();
      refocus(words[selected]);
      setCamera(cameraMode);
      fresh = null;
      draw();
    } else return;
    event.preventDefault();
  }, { signal });
  condition.addEventListener("change", () => addCondition(condition.value), { signal });
  root.querySelector("[data-speed]").addEventListener("change", event => { speed = Number(event.target.value); }, { signal });
  root.addEventListener("click", event => {
    const b = event.target.closest("button");
    if (!b) return;
    if (b.hasAttribute("data-camera")) setCamera(b.dataset.camera);
    if (b.hasAttribute("data-walk-index")) inspectStep(Number(b.dataset.walkIndex));
    if (b.hasAttribute("data-route")) choose(Number(b.dataset.route));
    if (b.hasAttribute("data-clear") && !fold) { words[selected] = []; reviewed = null; refocus([]); setCamera(cameraMode); fresh = null; draw(); }
    if (b.hasAttribute("data-reset")) {
      cancelAnimation();
      map = makeMap("free");
      words = startWords();
      cameraMoved = false;
      selected = 0;
      reviewed = null;
      fold = null;
      ghost = null;
      drag = null;
      pan = null;
      setCamera("overview");
      fresh = null;
      paused = false;
      draw();
    }
    if (b.hasAttribute("data-pause") && fold) {
      if (reduced.matches) {
        if (fold.phase === "group") { fold.phase = "edges"; draw(); }
        else endFold();
        return;
      }
      paused = !paused;
      if (paused) cancelAnimation();
      else frame = requestAnimationFrame(tick);
      updatePlayback();
    }
  }, { signal });
  reduced.addEventListener("change", () => {
    if (fold && reduced.matches) {
      cancelAnimation();
      paused = true;
    }
    updatePlayback();
  }, { signal });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && fold && !reduced.matches) {
      paused = true;
      cancelAnimation();
      updatePlayback();
    }
  }, { signal });

  draw();
  await queue;
  root.dataset.ready = "true";
  return {
    destroy() {
      disposed = true;
      cancelAnimation();
      events.abort();
      root.replaceChildren();
      delete root.dataset.ready;
    },
  };
}

import { mountStars } from "./media/constellation.js";

export async function mount(root, options) {
  const compare = document.querySelector("[data-art-comparison]");
  const walk = new URL(location.href).searchParams.get("mode") === "walk";
  let instance, stars, disposed = false;
  if (!compare) {
    const link = document.createElement("a");
    link.className = "rs-switch";
    link.href = walk ? "./" : "?mode=walk";
    link.textContent = walk ? "星座に戻る" : "別の関係式を探る";
    root.after(link);
    if (walk) {
      root.dataset.artwork = "traced";
      document.querySelector(".work-action").textContent = "青緑か琥珀の点をつかんで、光る辺に沿って隣の点へ進もう。";
    }
  }
  async function show() {
    const next = root.dataset.artwork === "constellation";
    if (disposed || stars === next) return;
    instance?.destroy();
    stars = next;
    instance = next ? mountStars(root) : await mountWalk(root, options);
  }
  await show();
  let queue = Promise.resolve();
  const observer = new MutationObserver(() => { queue = queue.then(show); });
  if (compare) observer.observe(root, {attributes:true, attributeFilter:["data-artwork"]});
  return { destroy() {
    disposed = true;
    observer.disconnect();
    instance?.destroy();
    root.parentElement?.querySelector(".rs-switch")?.remove();
  }};
}

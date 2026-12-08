import { graph, key, normal, tex, wordTex, equal, inverse } from "./model.js";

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
let mountId = 0;

function makeMap(mode) {
  const data = graph(mode, radius);
  const byKey = new Map(data.nodes.map((node, index) => [node.key, index]));
  const edges = data.nodes.map(() => new Map());
  data.edges.forEach(edge => edges[edge.from].set(edge.letter, edge));
  const pos = data.nodes.map((node) => {
    if (mode === "abelian" || mode === "torus") {
      const [x, y] = normal(node.word, mode);
      return mode === "torus"
        ? [centre + (x - 1) * 114, centre - (y - 1) * 114]
        : [centre + x * 66, centre - y * 66];
    }
    if (mode === "s3") {
      const left = [[], ["a"], ["a", "a"]].findIndex(word => key(word, mode) === node.key);
      const right = [["b"], ["b", "a"], ["b", "a", "a"]].findIndex(word => key(word, mode) === node.key);
      const angle = ((left >= 0 ? left : right) * 2 * Math.PI) / 3 - Math.PI / 2;
      return [(left >= 0 ? 124 : 368) + 88 * Math.cos(angle), centre + 124 * Math.sin(angle)];
    }
    if (!node.distance) return [centre, centre];
    const first = ["a", "b", "A", "B"].indexOf(node.word[0]);
    let angle = -Math.PI / 2 + first * Math.PI / 2;
    node.word.slice(1).forEach((letter, index) => {
      const allowed = ["a", "b", "A", "B"].filter(c => c !== inverse([node.word[index]])[0]);
      angle += (allowed.indexOf(letter) - 1) * (index ? 0.16 : 0.5);
    });
    const length = [0, 85, 153, 216][node.distance];
    return [centre + length * Math.cos(angle), centre + length * Math.sin(angle)];
  });
  return { ...data, pos, byKey, edgesFrom: edges, mode };
}

function segment(map, edge, positions = map.pos) {
  const [x, y] = positions[edge.from], [u, v] = positions[edge.to];
  const len = Math.hypot(u - x, v - y);
  if (len < 0.1) return `M${x},${y}h.01`;
  const wrap = map.mode === "torus" && len > 150;
  const bend = wrap ? (edge.letter === edge.letter.toLowerCase() ? 69 : -69) : 0;
  return `M${x},${y}Q${(x + u) / 2 + (v - y) / len * bend},${(y + v) / 2 - (u - x) / len * bend} ${u},${v}`;
}

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController(), signal = events.signal;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const markerId = `rs-tip-${++mountId}`;
  let map = makeMap("free"), words = startWords(), selected = 0;
  let fold = null, ghost = null, frame = 0, speed = 1, paused = false, lastTime, disposed = false;
  let queue = Promise.resolve(), drag = null, fresh = null;
  root.innerHTML = `
    <div class="rs-stage">
      <svg viewBox="0 0 492 492" tabindex="0" aria-label="ケイリーグラフ。道の先端から光る辺を選びます。" aria-describedby="${markerId}-keys">
        <defs><marker id="${markerId}" orient="auto" markerUnits="userSpaceOnUse" markerWidth="8" markerHeight="8" refX="6" refY="4"><path d="M0,0 L8,4 L0,8Z" fill="#f4e2af"/></marker></defs>
        <g data-art></g>
      </svg>
      <div class="rs-routes" aria-label="編集する道">
        <button data-route="0"><span>青緑の道</span><span data-word="0"></span></button>
        <button data-route="1"><span>琥珀の道</span><span data-word="1"></span></button>
      </div>
    </div>
    <p class="rs-feedback" role="status"></p>
    <div class="rs-settings">
      <label>関係式 <select aria-label="関係式を加える"></select></label>
      <button data-clear>選択中の道を消す</button>
      <button data-reset>最初に戻る</button>
      <span class="rs-playback" hidden>
        <button data-pause>一時停止</button>
        <label>速さ <select data-speed aria-label="同一視の速さ"><option value=".5">ゆっくり</option><option value="1" selected>通常</option><option value="2">速く</option></select></label>
      </span>
    </div>
    <details><summary>操作の補足</summary><p id="${markerId}-keys">道の名前か色付きの先端で編集する道を選べます。図にフォーカスし、A / B で進み、Shift + A / B で逆向きへ。Backspace は一歩戻る。1 / 2 で道を切り替えます。表示外へ続く辺があります。</p></details>
    <details><summary>数学の解説</summary>
      <p data-relation></p><p data-image="0"></p><p data-image="1"></p>
      <p>ケイリーグラフの辺は、右から生成元を掛ける一歩です。関係式を加えると、同じ像をもつ点が合流します。色のついた二本の道は同じ語をたどります。点線の輪郭は直前の場所です。</p>
      <p>無限の群は語長半径三だけを表示します。語の判定は自由簡約、指数和、剰余、自由積の正規形、置換の積を使います。一般の任意関係式の語問題は扱いません。</p>
    </details>`;
  const svg = root.querySelector("svg"), art = svg.querySelector("[data-art]");
  const feedback = root.querySelector(".rs-feedback"), condition = root.querySelector(".rs-settings select");
  const playback = root.querySelector(".rs-playback"), pause = root.querySelector("[data-pause]");
  const clear = root.querySelector("[data-clear]");

  const indexOf = (m, word) => m.byKey.get(key(word, m.mode));
  function route(m, word, positions) {
    let markup = "";
    for (let i = 0; i < word.length; i++) {
      const from = indexOf(m, word.slice(0, i));
      const edge = m.edgesFrom[from]?.get(word[i]);
      if (edge) markup += `<path d="${segment(m, edge, positions)}"/>`;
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
      return `<circle class="cursor route-${i}" data-endpoint="${i}" cx="${x}" cy="${y}" r="${(samePlace ? 10 + i * 6 : 12) + (i === selected ? 2 : 0)}"><title>${i ? "琥珀" : "青緑"}の道の先端</title></circle>`;
    };
    const rendezvous = fold
      ? fold.groups.flatMap(group => group.slice(1).map(i => {
          const [a, b] = displayed[group[0]], [x, y] = displayed[i];
          return `<path class="seam" d="M${a},${b}L${x},${y}"/>`;
        })).join("")
      : "";
    const outgoing = fold ? [] : [...(current.edgesFrom[active]?.values() ?? [])];
    art.innerHTML = `
      ${ghost ? `<g class="former">${ghost.pos.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6"/>`).join("")}
        ${words.map(w => route(ghost, w, ghost.pos)).join("")}</g>` : ""}
      <g class="base-edges">${ambient.map(edge => `<path class="generator-${edge.letter}" d="${segment(current, edge, displayed)}"/>`).join("")}</g>
      ${rendezvous}
      ${words.map((w, i) => `<g class="trail route-${i}">${route(current, w, displayed)}</g>`).join("")}
      ${fresh && !fold ? `<path class="arrival route-${selected}" pathLength="1" d="${segment(current, fresh)}"/>` : ""}
      ${displayed.map(([x, y], i) => `<circle class="station ${i === 0 ? "origin" : ""}" data-station="${i}" cx="${x}" cy="${y}" r="${i ? 5.5 : 8}"/>`).join("")}
      <g class="options">${outgoing.map(edge => {
        const d = segment(current, edge);
        const [x, y] = pos[edge.from], [u, v] = pos[edge.to];
        const dx = u - x, dy = v - y, len = Math.hypot(dx, dy);
        const fraction = edge.letter === "B" && ["product", "s3"].includes(current.mode) ? 0.66 : 0.42;
        const wrap = current.mode === "torus" && len > 150;
        const bend = wrap ? 2 * fraction * (1 - fraction) * (edge.letter === edge.letter.toLowerCase() ? 69 : -69) : 0;
        const px = x + fraction * dx + dy / len * (bend + (fraction > .5 ? -11 : 11));
        const py = y + fraction * dy - dx / len * (bend + (fraction > .5 ? -11 : 11));
        return `<g data-step="${edge.letter}" data-next="${edge.to}"><title>${labels[edge.letter]} の辺をたどる</title>
          <path class="option-line" d="${d}"/>
          <path class="option-tip" d="M${px - dx / len * 8},${py - dy / len * 8}L${px + dx / len * 3},${py + dy / len * 3}" marker-end="url(#${markerId})"/>
          <text class="option-text" x="${px + dy / len * 9}" y="${py - dx / len * 9}">${labels[edge.letter]}</text>
          <path class="edge-hit" d="${d}"/><circle class="edge-hit-label" cx="${px}" cy="${py}" r="12"/>
        </g>`;
      }).join("")}</g>
      ${words.map((w, i) => endpoint(i, w)).join("")}
      ${fold && stage === "group" ? fold.groups.flatMap((group, ordinal) => group.map(i => `<text class="class-number" x="${displayed[i][0]}" y="${displayed[i][1] - 13}">${ordinal + 1}</text>`)).join("") : ""}
      ${drag?.point ? `<path class="rubber route-${selected}" d="M${pos[active]}L${drag.point}"/>` : ""}
    `;
  }

  function draw() {
    drawArt();
    root.dataset.mode = map.mode;
    root.dataset.equal = String(equal(...words, map.mode));
    root.dataset.phase = fold?.phase ?? "ready";
    root.dataset.activeRoute = String(selected);
    root.dataset.words = words.map(word => word.join("")).join("|");
    root.querySelectorAll("[data-route]").forEach((b, i) => b.setAttribute("aria-pressed", String(i === selected)));
    root.querySelectorAll("[data-word]").forEach((node, i) => { node.dataset.tex = wordTex(words[i]); });
    root.querySelectorAll("[data-image]").forEach((node, i) => { node.dataset.tex = `${wordTex(words[i])}\\mapsto ${tex(words[i], map.mode)}`; });
    root.querySelector("[data-relation]").dataset.tex = worlds[map.mode][1];
    const options = nextWorlds[map.mode];
    condition.replaceChildren(new Option(worlds[map.mode][0], ""));
    for (const mode of options) condition.add(new Option(worlds[mode][0], mode));
    condition.disabled = Boolean(fold) || !options.length;
    clear.disabled = Boolean(fold) || !words[selected].length;
    playback.hidden = !fold;
    playback.querySelector("label").hidden = reduced.matches;
    pause.textContent = reduced.matches ? "合流結果を見る" : paused ? "再開" : "一時停止";
    feedback.textContent = fold
      ? fold.phase === "group" ? "同じ番号の点を糸で結びました。" : "糸で結ばれた点が、同じ場所に合流します。"
      : root.dataset.equal === "true" ? "二つの道は同じ場所に着きます。" : "二つの道は別の場所に着きます。";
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
    draw();
  }
  function tick(now) {
    if (disposed || !fold || paused) return;
    fold.elapsed += lastTime === undefined ? 0 : Math.min(now - lastTime, 40) * speed;
    lastTime = now;
    if (fold.elapsed >= 2200) { endFold(); return; }
    if (fold.elapsed >= 1150) {
      const t = (fold.elapsed - 1150) / 1050;
      const eased = t * t * (3 - 2 * t);
      fold.positions = fold.old.pos.map(([x, y], i) => {
        const [u, v] = map.pos[fold.targets[i]];
        return [x + (u - x) * eased, y + (v - y) * eased];
      });
      if (fold.phase !== "merge") {
        fold.phase = "merge";
        draw();
      } else drawArt();
    }
    frame = requestAnimationFrame(tick);
  }
  function addCondition(mode) {
    if (fold || !nextWorlds[map.mode].includes(mode)) return;
    const old = map, grouping = new Map();
    map = makeMap(mode);
    const targets = old.nodes.map((node, i) => {
      const target = indexOf(map, node.word);
      if (!grouping.has(target)) grouping.set(target, []);
      grouping.get(target).push(i);
      return target;
    });
    const groups = [...grouping.values()].filter(group => group.length > 1);
    fresh = null;
    fold = { old, targets, groups, elapsed: 0, phase: "group" };
    draw();
    if (!reduced.matches) frame = requestAnimationFrame(tick);
  }
  function step(letter) {
    if (fold || words[selected].length >= 24) return;
    const index = indexOf(map, words[selected]), edge = map.edgesFrom[index]?.get(letter);
    if (!edge) return;
    words[selected].push(letter);
    fresh = edge;
    draw();
  }
  function choose(i) {
    selected = i;
    fresh = null;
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
    if (!node || !start || fold || event.button !== 0) return;
    choose(Number(node.dataset.endpoint));
    drag = { id: event.pointerId, start, point: null };
    svg.setPointerCapture(event.pointerId);
    event.preventDefault();
  }, { signal });
  svg.addEventListener("pointermove", event => {
    if (drag?.id !== event.pointerId) return;
    drag.point = local(event);
    drawArt();
  }, { signal });
  svg.addEventListener("pointerup", event => {
    if (drag?.id !== event.pointerId) return;
    const end = local(event), start = drag.start;
    drag = null;
    if (end && Math.hypot(end[0] - start[0], end[1] - start[1]) > 14) {
      const index = indexOf(map, words[selected]);
      const edge = [...map.edgesFrom[index].values()].find(({ to }) => {
        const [x, y] = map.pos[to];
        return Math.hypot(x - end[0], y - end[1]) < 25;
      });
      if (edge) { step(edge.letter); return; }
    }
    drawArt();
  }, { signal });
  svg.addEventListener("pointercancel", () => { drag = null; drawArt(); }, { signal });
  svg.addEventListener("click", event => {
    const edge = event.target.closest("[data-step]");
    if (edge) step(edge.dataset.step);
  }, { signal });
  svg.addEventListener("keydown", event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key in labels) step(event.key);
    else if (event.key === "1" || event.key === "2") choose(Number(event.key) - 1);
    else if (event.key === "Backspace" && !fold) {
      words[selected].pop();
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
    if (b.hasAttribute("data-route")) choose(Number(b.dataset.route));
    if (b.hasAttribute("data-clear") && !fold) { words[selected] = []; fresh = null; draw(); }
    if (b.hasAttribute("data-reset")) {
      cancelAnimation();
      map = makeMap("free");
      words = startWords();
      selected = 0;
      fold = null;
      ghost = null;
      drag = null;
      fresh = null;
      paused = false;
      draw();
    }
    if (b.hasAttribute("data-pause") && fold) {
      if (reduced.matches) { endFold(); return; }
      paused = !paused;
      if (paused) cancelAnimation();
      else frame = requestAnimationFrame(tick);
      pause.textContent = paused ? "再開" : "一時停止";
    }
  }, { signal });
  reduced.addEventListener("change", () => {
    if (fold && reduced.matches) {
      cancelAnimation();
      paused = true;
      pause.textContent = "合流結果を見る";
    } else if (fold && paused) {
      pause.textContent = "再開";
    }
    playback.querySelector("label").hidden = reduced.matches;
  }, { signal });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && fold && !reduced.matches) {
      paused = true;
      cancelAnimation();
      pause.textContent = "再開";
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

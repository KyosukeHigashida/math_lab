import {
  rotateView,
  blendView,
  viewMatrix,
  decodeGeometry,
  makeGenus,
  pose,
  edgeInfo,
  pairCount,
  pairEdge,
  edgePoint,
  pointCopies,
} from "./model.js";
async function load(g) {
  const response = await fetch(new URL(`./media/genus-${g}.bin`, import.meta.url));
  if (!response.ok) throw Error("Surface geometry " + response.status);
  const stream = response.body.pipeThrough(new DecompressionStream("gzip"));
  return [g, decodeGeometry(await new Response(stream).arrayBuffer())];
}
export async function mount(root, { math = window.SiteMath } = {}) {
  const events = new AbortController();
  let tickId;
  const [source] = await Promise.all([Promise.all([2, 3, 4].map(load)).then(Object.fromEntries), math.ready]);
  root.innerHTML = /* HTML */ `<div class="sheet">
      <div class="top">
        <div class="palette" role="group" aria-label="曲面と展開図の模様">
          <button data-art="1" aria-pressed="false">
            <canvas
              class="sample"
              data-work-surface="各模様の円形の見本"
              aria-hidden="true"
              width="112"
              height="112"
            ></canvas
            >白磁</button
          ><button data-art="4" aria-pressed="false">
            <canvas
              class="sample"
              data-work-surface="各模様の円形の見本"
              aria-hidden="true"
              width="112"
              height="112"
            ></canvas
            >色の分割</button
          ><button data-art="9" aria-pressed="false">
            <canvas
              class="sample"
              data-work-surface="各模様の円形の見本"
              aria-hidden="true"
              width="112"
              height="112"
            ></canvas
            >墨の流れ
          </button>
        </div>
        <nav aria-label="表示と解説">
          <button id="cutMenu" aria-label="切り口" aria-haspopup="dialog">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M2 7h9m4 0h7M2 17h4m4 0h12M15 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM10 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z"
              /></svg
            ><span>切り口</span></button
          ><button id="reset" title="今の種数でやり直す" aria-label="リセット">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4v6h6M3 10a9 9 0 1 1 2.5 8" /></svg
            ><span>リセット</span></button
          ><button id="info" aria-label="操作のヒント" aria-haspopup="dialog">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14" /></svg
            ><span>ヒント</span>
          </button>
        </nav>
      </div>
      <div class="tools">
        <div class="genus">
          <span>種数 <i data-tex="g"></i></span>
          <div class="nums" role="group" aria-label="種数を選ぶ"></div>
        </div>
        <div class="note" id="note" aria-live="polite"></div>
        <div class="order" role="group" aria-label="貼り合わせ方">
          <button id="allMode" aria-pressed="true">一斉に</button
          ><button id="pairMode" aria-pressed="false">一組ずつ</button>
        </div>
      </div>
      <div class="scene">
        <div class="figure">
          <canvas id="surface" aria-hidden="true"></canvas
          ><canvas
            tabindex="0"
            id="solid"
            aria-label="曲面。点をドラッグして移動。ほかの場所をドラッグするか矢印キーで回転。Enterで視点を戻す。タップで点を移動。"
          ></canvas>
          <div class="caption">
            <b id="cur">曲面</b><span>ドラッグで回す</span
            ><button class="zoom" data-view="solid" aria-label="曲面を拡大" aria-pressed="false">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5" />
              </svg>
            </button>
          </div>
        </div>
        <div class="figure">
          <canvas
            tabindex="0"
            id="map"
            aria-label="展開図。ドラッグか矢印キーで点を動かす。Enterキーで各辺を選択。"
          ></canvas>
          <div class="caption">
            <b id="poly">八角形</b><span>ドラッグで点を動かす</span
            ><button class="zoom" data-view="map" aria-label="展開図を拡大" aria-pressed="false">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5" />
              </svg>
            </button>
          </div>
        </div>
      </div>
      <div id="pairRow" hidden>
        <button id="backPair" aria-label="一組貼る">
          <svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" /></svg>貼る
        </button>
        <div id="stepStatus" role="status" aria-live="polite" aria-atomic="true">
          <div id="pairCount"></div>
          <i id="pairName"></i>
          <div id="pairAction"></div>
        </div>
        <button id="nextPair" aria-label="一組ひらく">
          ひらく<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" /></svg>
        </button>
      </div>
      <div class="bar">
        <button id="fold"></button>
        <div class="slide">
          <button id="close">曲面</button
          ><input
            type="range"
            id="openness"
            min="0"
            max="1000"
            value="0"
            aria-label="切り開く度合い"
          /><button id="open">展開図</button>
        </div>
        <button id="walk"></button>
      </div>
    </div>
    <dialog id="cutDialog" aria-labelledby="cutDialogTitle">
      <div class="dialogHead">
        <h2 id="cutDialogTitle">切り口の描き方</h2>
        <button id="cutDialogClose" aria-label="閉じる" autofocus>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" /></svg><span></span>
        </button>
      </div>
      <div class="cuts" role="group" aria-label="切り口の線を選ぶ">
        <button data-cut="line" aria-pressed="false">
          <span>細線</span><small>細い一本の線</small
          ><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 12l5 5 11-11" /></svg></button
        ><button data-cut="score" aria-pressed="false">
          <span>刻線</span><small>切れ目のリズム</small
          ><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 12l5 5 11-11" /></svg></button
        ><button data-cut="silk" aria-pressed="false">
          <span>光糸</span><small>流れる光の束</small
          ><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 12l5 5 11-11" /></svg></button
        ><button data-cut="foil" aria-pressed="false">
          <span>金箔</span><small>金の帯と斜めの刻み</small
          ><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 12l5 5 11-11" /></svg></button
        ><button data-cut="ink" aria-pressed="false">
          <span>飛白</span><small>墨のかすれと色の印</small
          ><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 12l5 5 11-11" /></svg></button
        ><button data-cut="art" aria-pressed="false">
          <span>筆致</span><small>太い側から細い側へ</small
          ><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 12l5 5 11-11" /></svg></button
        ><button data-cut="study" aria-pressed="false">
          <span>教材</span><small>すべての辺に文字と矢印</small
          ><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 12l5 5 11-11" /></svg>
        </button>
      </div>
    </dialog>
    <dialog id="read" aria-labelledby="readTitle">
      <div class="dialogHead">
        <h2 id="readTitle">操作のヒント</h2>
        <button id="readClose" aria-label="閉じる" autofocus>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" /></svg><span></span>
        </button>
      </div>
      <article>
        <h3>点を動かす</h3>
        <p>展開図の辺をなぞってみましょう。曲面でも点をつかんで動かせます。薄く見える点は裏側にあります。</p>
        <p id="explain"></p>
        <h3>切りひらく、貼り合わせる</h3>
        <p>
          曲面が切りひらかれるところから始まります。平らになったら、同じボタンで元の形に戻せます。「一組ずつ」を選ぶと、「ひらく」「貼る」で一組ずつ止められます。「切り口」から「教材」を選ぶと、辺の名前と向きをすべて表示します。
        </p>
        <h3>キーボードで触る</h3>
        <p>
          曲面では矢印キーで回転し、Enterで視点だけを元に戻せます。展開図では矢印キーで点を移動し、Enterで次の辺を選べます。数字の1〜3で模様を替えられます。
        </p>
      </article>
    </dialog>`;
  await math.render(root);

  const $ = (id) => root.querySelector("#" + id),
    S = $("solid"),
    M = $("map"),
    R = $("openness"),
    PI = Math.PI,
    TAU = PI * 2,
    { cos, sin, hypot, min, max, abs, sqrt, floor, round } = Math,
    clamp = (v, L = 0, H = 1) => min(H, max(L, v)),
    ease = (t) => t * t * (3 - 2 * t),
    mix = (a, b, t) => a + (b - a) * t;
  // A drawing in the polygon's coordinates. The mesh transports its ink.
  const works = {
    1: ["白磁", "", "#e9e8e3", "#192635", "#364d59", "#fefdf7", 0.26, 1],
    4: ["色の分割", "", "#f5f2e9", "#191d21", "#1e344b", "#ede2c6", 0.08, 1],
    9: ["墨の流れ", "", "#f1eee6", "#202122", "#33322e", "#efede3", 0.06, 1],
  };
  const editions = [1, 4, 9];
  function initialArt() {
    let pool = editions;
    try {
      const previous = Number(sessionStorage.getItem("quivarium.surfaces.lastLaunch"));
      pool = editions.filter((i) => i !== previous);
    } catch {}
    const id = pool[floor(Math.random() * pool.length)];
    try {
      sessionStorage.setItem("quivarium.surfaces.lastLaunch", String(id));
    } catch {}
    return id;
  }
  const inks = ["#c12e1d", "#006f69", "#7639a4", "#9b5500", "#1655b0", "#a22160", "#496609", "#4c4296"];
  const luminous = ["#ff6548", "#00e3c3", "#d79bff", "#ffb238", "#5eb8ff", "#ff73a9", "#b5e966", "#a6a2ff"];
  let edition = initialArt(),
    art = works[edition],
    colors,
    bright,
    outline,
    netInk,
    artImage,
    texels = null,
    inspecting = false;
  const book = new Map();
  function printPlate(index, size = 1024) {
    if (size === 1024 && book.has(index)) return book.get(index);
    const paper = document.createElement("canvas");
    paper.width = paper.height = size;
    const c = paper.getContext("2d");
    c.scale(size / 1000, size / 1000);
    function box(x, y, w, h, fill) {
      c.fillStyle = fill;
      c.fillRect(x, y, w, h);
    }
    function circle(x, y, r, color, line = 0) {
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      if (line) {
        c.strokeStyle = color;
        c.lineWidth = line;
        c.stroke();
      } else {
        c.fillStyle = color;
        c.fill();
      }
    }
    function form(col, ...p) {
      c.fillStyle = col;
      c.beginPath();
      for (let j = 0; j < p.length; j += 2) c.lineTo(p[j], p[j + 1]);
      c.closePath();
      c.fill();
    }
    box(0, 0, 1000, 1000, works[index][5]);
    switch (index) {
      case 1:
        break;
      case 4:
        box(0, 0, 557, 446, "#254abc");
        box(557, 0, 443, 446, "#f3bb3e");
        box(557, 446, 443, 554, "#e64927");
        c.save();
        c.beginPath();
        c.rect(0, 0, 557, 446);
        c.clip();
        circle(557, 446, 322, "#f2e6cb");
        c.restore();
        c.save();
        c.beginPath();
        c.rect(557, 446, 443, 554);
        c.clip();
        circle(557, 446, 322, "#262935");
        c.restore();
        box(260, 446, 74, 554, "#252835");
        break;
      case 9:
        for (let i = -4; i < 11; i++) {
          const x = i * 137;
          c.fillStyle = "#25272b";
          c.beginPath();
          c.moveTo(x - 75, -10);
          c.bezierCurveTo(x + 275, 340, x - 219, 609, x + 80, 1010);
          c.lineTo(x + 151, 1010);
          c.bezierCurveTo(x - 197, 590, x + 392, 360, x - 29, -10);
          c.closePath();
          c.fill();
        }
        break;
    }
    if (size !== 1024) return paper;
    if (book.size >= 3) book.delete(book.keys().next().value);
    book.set(index, paper);
    return paper;
  }
  function material(i, mini = false) {
    edition = i;
    art = works[i];
    artImage = printPlate(i, mini ? 512 : 1024);
    texels = null;
    colors = i === 3 || i === 7 ? luminous : inks;
    bright = i === 6 ? ["#ff8678", ...luminous.slice(1)] : art[7] ? inks : luminous;
    outline = art[7] ? "#fffdf4ee" : "#0b122eee";
    netInk = art[7] ? "#22334a" : "#f0f7ff";
  }
  material(edition);
  const names = ["球面", "トーラス", "二つ穴", "三つ穴", "四つ穴"],
    shapes = ["二角形", "正方形", "八角形", "十二角形", "十六角形"];
  let g,
    geo,
    pos,
    flat,
    point,
    trail = [],
    walk,
    clock = 0,
    anim,
    open = 0,
    drag,
    dirty = true,
    refresh = true,
    manualView = null,
    active = -1,
    hover = -1;
  let skin = document.createElement("canvas"),
    paper = document.createElement("canvas"),
    vis,
    cache,
    chart,
    ratio = 1;
  const noMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Each block a b a⁻¹ b⁻¹ has its own bending path. The stored frames are
  // constrained solves on the original triangles, with earlier pairs welded.
  // No interpolation crosses a seam event, even while scrubbing backwards.
  let resumeStep = null,
    sequential = false,
    stage = 0,
    way = -1, // -1 cuts the surface open, 1 glues the net
    guide = false,
    guideKey = -1,
    focusPair = -1;
  const totalPairs = () => pairCount(g);
  // At rest this is the pair that was just cut or glued.
  const pairIndex = () => clamp(way < 0 ? floor(stage) : Math.ceil(stage) - 1, 0, totalPairs() - 1);
  function selectedCut() {
    if (!sequential) return hover >= 0 ? hover : active;
    if (!anim && hover >= 0) return hover;
    if (!anim && !guide && active >= 0 && (drag || walk)) return active;
    return focusPair;
  }
  const stagePose = (p) => pose(geo, g, stage, p);
  function guidePair(k) {
    focusPair = k;
    if (!guide || guideKey === k) return;
    guideKey = k;
    const i = pairEdge(k),
      length = geo.sides[i].length - 1;
    const x = length * (g === 0 ? 0.44 : k % 2 ? 0.4 : 0.57);
    follow(onEdge(i, floor(x), x % 1));
    panel = null;
  }
  function pairText(k, done) {
    if (way < 0) {
      if (!g) return done ? "一枚の二角形になった" : "極から極へ切りひらく";
      if (k % 2) return done ? "筒になった" : g > 1 ? "取っ手を輪切りにする" : "うきわを輪切りにする";
      if (!done) return "筒を縦に切りひらく";
      return k ? "穴がひとつほどけた" : "一枚の" + shapes[g] + "になった";
    }
    if (!g) return done ? "球面が完成" : "二つの弧を合わせる";
    if (k % 2) return done ? 1 + (k >> 1) + "つ目の穴ができた" : "筒の両端をつなぐ";
    return done ? "筒ができた" : "辺を合わせて筒をつくる";
  }
  function pairNote(k, done) {
    if (way < 0) {
      if (stage === 0)
        return g
          ? "一枚の" + shapes[g] + "になりました。同じ文字の二辺は、もとは一本の切り口です。"
          : "一本の切り口が、二つの弧に分かれました。";
      if (!g) return "両端の極を残して、一本の切り口をひらきます。";
      return done && k % 2
        ? "次は、筒を縦に切りひらきます。"
        : "切り口の両側に、同じ文字の辺が一本ずつ現れます。";
    }
    if (stage === totalPairs())
      return g
        ? "すべての辺を貼り合わせました。取っ手は全部で " + g + " つです。"
        : "二本の弧が一本に重なりました。";
    if (!g) return "二つの弧が重なって、球面になります。";
    return done && k % 2 === 0
      ? "次は、筒の両端にある二つの縁をつなぎます。"
      : "同じ文字の二辺を、矢印の向きに合わせて貼ります。";
  }
  function stepUI() {
    const k = focusPair < 0 ? pairIndex() : focusPair,
      n = totalPairs(),
      done = way < 0 ? stage <= k : stage >= k + 1;
    const label = sideInfo(pairEdge(k)).name,
      text = pairText(k, done);
    const count = (way < 0 ? n - k : k + 1) + " / " + n;
    if ($("pairCount").textContent !== count) $("pairCount").textContent = count;
    if ($("pairName").textContent !== label) $("pairName").textContent = label;
    if ($("pairAction").textContent !== text) $("pairAction").textContent = text;
    $("backPair").disabled = stage === n && !anim;
    $("nextPair").disabled = stage === 0 && !anim;
    const last = stage === n;
    $("cur").textContent = last ? (g < 2 ? names[g] : "曲面") : stage === 0 ? "展開図" : "変形中";
    $("fold").innerHTML = anim
      ? icon(false) + "一時停止"
      : icon(true) +
        (resumeStep !== null
          ? "再開する"
          : last
            ? "順にひらく"
            : stage === 0
              ? "順に貼る"
              : way < 0
                ? "続きをひらく"
                : "続きを貼る");
    const note = pairNote(k, done);
    if ($("note").textContent !== note) $("note").textContent = note;
    R.setAttribute("aria-valuetext", n - Math.ceil(stage) + " 組を切り開き済み、全 " + n + " 組");
  }
  function stageAt(x, k = null) {
    const n = totalPairs();
    x = clamp(x, 0, n);
    if (abs(x - round(x)) < 1e-9) x = round(x);
    const oldKey = focusPair,
      oldDone = floor(stage),
      wasStart = stage === 0;
    stage = x;
    setOpen(1 - x / n);
    guidePair(k ?? pairIndex());
    if (oldKey !== focusPair || oldDone !== floor(stage) || wasStart !== (stage === 0)) stepUI();
  }
  function stepTo(dest, delay = 0) {
    resumeStep = null;
    dest = clamp(dest, 0, totalPairs());
    walk = false;
    pausedTarget = null;
    hover = -1;
    trail = [];
    if (stage === dest) {
      anim = null;
      guidePair(pairIndex());
      dirty = true;
      ui();
      draw();
      return;
    }
    const dir = dest > stage ? 1 : -1,
      k = dir > 0 ? floor(stage) : Math.ceil(stage) - 1,
      end = dir > 0 ? k + 1 : k;
    way = dir;
    const duration = noMotion ? 0.24 : g === 0 ? 2.8 : g === 1 ? 2.35 : k === 0 ? 4.85 : k % 2 ? 1.85 : 3.08;
    anim = {
      steps: true,
      from: stage,
      to: 1 - dest / totalPairs(),
      dest,
      end,
      k,
      delay,
      elapsed: 0,
      duration: max(0.16, duration * abs(end - stage)),
    };
    last = performance.now();
    guidePair(k);
    ui();
    dirty = true;
    draw();
  }
  function runStage(dt) {
    const a = anim;
    a.elapsed += dt;
    if (a.elapsed < a.delay) return false;
    const r = clamp((a.elapsed - a.delay) / a.duration);
    if (!a.landed) {
      stageAt(r === 1 ? a.end : mix(a.from, a.end, r), a.k);
      if (r < 1) return true;
      a.landed = true;
      if (a.end === a.dest) {
        anim = null;
        guidePair(pairIndex());
        dirty = true;
        ui();
      } else stepUI();
      return true;
    }
    if (a.elapsed >= a.delay + a.duration + (noMotion ? 0.04 : 0.86)) stepTo(a.dest, noMotion ? 0 : 0.44);
    return false;
  }
  function initSequence(play) {
    resumeStep = null;
    stage = totalPairs();
    way = -1;
    guide = true;
    guideKey = focusPair = -1;
    hover = active = -1;
    trail = [];
    anim = drag = pausedTarget = null;
    walk = false;
    clock = 0;
    stageAt(stage);
    ui();
    draw();
    if (play && !noMotion) stepTo(0, 0.9);
  }
  function arrangement(on, play = true) {
    if (on === sequential) return;
    opening = null;
    sequential = on;
    app.dataset.order = on ? "pairs" : "all";
    $("pairMode").setAttribute("aria-pressed", String(on));
    $("allMode").setAttribute("aria-pressed", String(!on));
    $("pairRow").hidden = !on;
    R.setAttribute("aria-label", on ? "切り開いた組の進み具合" : "切り開く度合い");
    R.removeAttribute("aria-valuetext");
    R.max = on ? String(totalPairs() * 200) : "1000";
    R.style.setProperty("--interval", 100 / totalPairs() + "%");
    resize();
    if (on) initSequence(play);
    else {
      walk = false;
      anim = drag = pausedTarget = null;
      guide = false;
      hover = active = -1;
      trail = [];
      clock = 0;
      stage = 0;
      focusPair = guideKey = -1;
      setOpen(open === 1 ? 1 : 0);
      ui();
      draw();
    }
  }
  function pauseSequence() {
    if (sequential && anim) {
      resumeStep = anim.dest;
      anim = null;
      dirty = true;
      ui();
    }
  }
  // 1 opens the next pair, -1 glues it back.
  function advancePair(dir) {
    if (!sequential) return;
    const goal = dir === 1 ? Math.ceil(stage) - 1 : floor(stage) + 1;
    if (walk) {
      guide = true;
      guideKey = -1;
    }
    stepTo(goal, noMotion ? 0 : 0.18);
  }

  const sideInfo = (i) => edgeInfo(g, i);
  const at = (P, i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]],
    lerp = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
  function val(P, p) {
    const { a, b, c, u, v } = p,
      i = a * 3,
      j = b * 3,
      k = c * 3,
      w = 1 - u - v;
    return [
      P[i] * w + P[j] * u + P[k] * v,
      P[i + 1] * w + P[j + 1] * u + P[k + 1] * v,
      P[i + 2] * w + P[j + 2] * u + P[k + 2] * v,
    ];
  }
  const onEdge = (i, j, t) => edgePoint(geo, i, j, t),
    copies = (p) => pointCopies(geo, g, p);
  function findTri(P, x, y, depth = false) {
    let best = null,
      z = -1e9,
      F = geo.f;
    for (let l = 0; l < F.length; l += 3) {
      const a = F[l],
        b = F[l + 1],
        c = F[l + 2],
        i = 3 * a,
        j = 3 * b,
        k = 3 * c,
        dx = x - P[i],
        dy = y - P[i + 1],
        bx = P[j] - P[i],
        by = P[j + 1] - P[i + 1],
        cx = P[k] - P[i],
        cy = P[k + 1] - P[i + 1],
        d = bx * cy - cx * by;
      if (abs(d) < 1e-11) continue;
      let u = (dx * cy - dy * cx) / d,
        v = (dy * bx - dx * by) / d;
      if (u < -0.000001 || v < -0.000001 || u + v > 1.000001) continue;
      let h = P[i + 2] * (1 - u - v) + P[j + 2] * u + P[k + 2] * v;
      if (h > z) {
        best = { a, b, c, u, v };
        z = h;
        if (!depth) return best;
      }
    }
    return best;
  }
  function nearest(P, x, y, front = false) {
    let best = Infinity,
      p;
    geo.sides.forEach((l, i) => {
      for (let j = 0; j < l.length - 1; j++) {
        let u = at(P, l[j]),
          v = at(P, l[j + 1]),
          a = v[0] - u[0],
          b = v[1] - u[1],
          t = clamp(((x - u[0]) * a + (y - u[1]) * b) / (a * a + b * b || 1));
        const q = lerp(u, v, t),
          d = hypot(x - q[0], y - q[1]);
        if (d < best && (!front || vis(q))) {
          best = d;
          p = onEdge(i, j, t);
        }
      }
    });
    return { best, p };
  }
  function resize() {
    ratio = clamp(devicePixelRatio || 1, 1.33, 1.8);
    for (const [c, buf] of [
      [S, skin],
      [M, paper],
    ]) {
      let b = c.getBoundingClientRect();
      if (!b.width || !b.height) continue;
      const w = round(b.width * ratio),
        h = round(b.height * ratio);
      if (c.width !== w || buf.width !== w) c.width = buf.width = w;
      if (c.height !== h || buf.height !== h) c.height = buf.height = h;
    }
    if (surface.width !== S.width) surface.width = S.width;
    if (surface.height !== S.height) surface.height = S.height;
    panel = null;
    cache = skin.getContext("2d", { willReadFrequently: true });
    chart = paper.getContext("2d");
    dirty = refresh = true;
  }
  // The projected mesh is shared by the hardware renderer, fallback and picking.
  // Only the overlay needs a few depth queries. Bin triangles instead of reading
  // pixels back from the GPU or rebuilding a full CPU depth image.
  const surface = $("surface");
  let panel = null,
    hardware = null;
  const pool = {};
  function array(name, n, Type = Float32Array) {
    if (!pool[name] || pool[name].length < n) pool[name] = new Type(n);
    return pool[name];
  }
  // All profiles live on a directed edge coordinate, before projection.
  // The partner uses the reverse coordinate. Width is in screen units and
  // foreshortens near a silhouette. Runs are clipped by the mesh depth pass.
  let mode = "line";
  // A constant-width hairline. No offset paths or expansion of the stroke.
  // Engraved intervals are measured BEFORE projection. The orientation of the
  // second bank is reversed, even when part of the first one is out of sight.
  const simpleCut = () => mode === "line" || mode === "score";
  const iron = ["#18202a", "#be3522", "#164dc1", "#007564", "#793477", "#8d5500", "#536313", "#a82359"];
  const ivory = ["#fff9e4", "#ff9674", "#85eaff", "#d6f77f", "#ffaacc", "#ffcc65", "#c5b7ff", "#77ffd4"];
  const vermilion = ["#d82c1a", "#124f87", "#a11c43", "#006052", "#493784", "#744111", "#71551c", "#2d664a"];
  function needle(P, L, i, runs, front) {
    const full = front || new Path2D(),
      n = L.length - 1;
    if (!front) {
      full.moveTo(P[L[0] * 3], P[L[0] * 3 + 1]);
      for (let j = 1; j <= n; j++) full.lineTo(P[L[j] * 3], P[L[j] * 3 + 1]);
    }
    if (mode === "line") return { full };
    const cut = new Path2D(),
      mark = new Path2D(),
      { k, rev } = sideInfo(i);
    // One long note and one to four short ones, separated by breathing room.
    function part(path, from, to) {
      const p = n * (rev ? 1 - to : from),
        q = n * (rev ? 1 - from : to);
      for (let z = 0; z < runs.length; z += 2) {
        const low = max(p, runs[z]),
          high = min(q, runs[z + 1]);
        if (high <= low) continue;
        let h = low;
        for (;;) {
          const j = min(n - 1, floor(h)),
            a = L[j] * 3,
            b = L[j + 1] * 3;
          const x = mix(P[a], P[b], h - j),
            y = mix(P[a + 1], P[b + 1], h - j);
          if (h === low) path.moveTo(x, y);
          else path.lineTo(x, y);
          if (h >= high) break;
          h = min(high, j + 1);
        }
      }
    }
    const group = (k >> 1) + 1,
      at = k % 2 ? 0.443 : 0.14;
    const gap = g > 2 ? 0.038 : 0.023,
      unit = g > 2 ? 0.04 : 0.026;
    part(cut, 0, at - gap);
    part(mark, at, at + 0.173);
    let h = at + 0.173 + gap;
    for (let m = 0; m < group; m++) {
      part(cut, h, h + unit);
      h += unit + gap;
    }
    part(cut, h, 1);
    return { full, cut, mark };
  }
  function drawNeedles(c, P, map) {
    const sel = selectedCut(),
      paths = map ? mapCuts : seams;
    const small = min(S.width, S.height) / ratio < 410;
    const mono = mode === "score",
      white = !art[7],
      multicolor = [2, 4, 9].includes(edition),
      onPaper = map && (edition === 0 || edition === 6);
    const palette = white ? ivory : iron;
    const key = white ? "#151528" : "#fffdf7",
      fg = white ? "#fffcf1" : "#171922";
    const base = (small ? 1.38 : 1.56) + (onPaper ? 0.24 : 0);
    c.save();
    c.lineJoin = "round";
    c.lineCap = "butt";
    function trace(path, col, w, opacity) {
      c.lineWidth = w * ratio;
      c.strokeStyle = col;
      c.globalAlpha = opacity;
      c.stroke(path);
    }
    if (!map && sel >= 0) {
      c.setLineDash([3 * ratio, 4 * ratio]);
      for (let i = 0; i < paths.length; i++)
        if (!joined(i) && sideInfo(i).k === sel) trace(paths[i].back, palette[sel], 1.06, 0.69);
      c.setLineDash([]);
    }
    for (let pass = 0; pass <= (sel < 0 ? 0 : 1); pass++) {
      for (let i = 0; i < paths.length; i++) {
        if (!map && joined(i)) continue;
        const { k, name } = sideInfo(i),
          lit = sel === k;
        if (lit !== (pass === 1)) continue;
        const a = paths[i],
          color = palette[k],
          alpha = sel < 0 || lit ? 1 : 0.4;
        const w = base + (lit ? 0.84 : 0);
        // A tiny ground only on the prints with overlapping light and dark fields.
        if (multicolor || onPaper)
          trace(mono ? a.cut : a.full, key, w + (onPaper ? 0.85 : 1.25), 0.9 * alpha);
        if (mono) {
          trace(a.cut, lit ? color : fg, w, alpha);
          if (multicolor || onPaper) trace(a.mark, key, w + (onPaper ? 0.85 : 1.25), 0.9 * alpha);
          trace(a.mark, white ? ivory[(k + 1) % 8] : vermilion[k], w + 0.37, alpha);
        } else trace(a.full, color, w, alpha);
        if (lit && map) {
          const p = middle(P, i, 0.5),
            x = p[0] - M.width * 0.5,
            y = p[1] - M.height * 0.5;
          const sm = min(M.width, M.height) / ratio < 410,
            d = ((sm ? 15 : 19) * ratio) / (hypot(x, y) || 1);
          c.globalAlpha = 1;
          c.fillStyle = (edition === 3 || edition === 7 ? ivory : iron)[k];
          c.font = "italic " + (sm ? 18 : 22) * ratio + "px Georgia,serif";
          c.textBaseline = "middle";
          c.textAlign = "center";
          c.fillText(name, p[0] + x * d, p[1] + y * d);
        }
      }
    }
    c.restore();
  }

  function ribbon(P, L, i, runs, map, front) {
    if (simpleCut()) return needle(P, L, i, runs, front);
    if (mode === "art") return makeBlade(P, L, i, runs, map);
    const { k, rev } = sideInfo(i),
      sign = rev ? -1 : 1,
      n = L.length - 1;
    const silk = mode === "silk",
      foil = mode === "foil";
    const scale = (map ? scale2 : scale3) / ratio;
    const size =
      ratio * clamp(scale / 275, 0.72, 1.4) * (g >= 3 ? (g === 3 ? 0.84 : 0.76) : 1) * (map ? 0.88 : 1);
    const paths = Array.from({ length: silk ? 9 : foil ? 7 : 10 }, () => new Path2D());
    const xy = array("nib", (n + 3) * 24);
    // Two contours of a closed stroke can share a single tangent evaluation.
    function band(index, m, a, b) {
      const path = paths[index];
      path.moveTo(xy[a], xy[a + 1]);
      for (let h = 1; h < m; h++) path.lineTo(xy[h * 24 + a], xy[h * 24 + a + 1]);
      if (b != null) {
        for (let h = m - 1; h >= 0; h--) path.lineTo(xy[h * 24 + b], xy[h * 24 + b + 1]);
        path.closePath();
      }
    }
    let l, x, y, nx, ny;
    function set(j, w) {
      xy[l + j] = x + nx * w;
      xy[l + j + 1] = y + ny * w;
    }
    for (let z = 0; z < runs.length; z += 2) {
      const start = runs[z],
        end = runs[z + 1];
      if (end - start < 0.0001) continue;
      let m = 0,
        q = start;
      for (;;) {
        const j = min(n - 1, floor(q)),
          a = 3 * L[j],
          b = 3 * L[j + 1],
          f = q - j;
        x = mix(P[a], P[b], f);
        y = mix(P[a + 1], P[b + 1], f);
        const lo = 3 * L[max(0, j - 1)],
          hi = 3 * L[min(n, j + 2)];
        const dx = mix(P[b] - P[lo], P[hi] - P[a], f),
          dy = mix(P[b + 1] - P[lo + 1], P[hi + 1] - P[a + 1], f);
        const len = sqrt(dx * dx + dy * dy),
          dz = mix(P[b + 2] - P[lo + 2], P[hi + 2] - P[a + 2], f);
        const sc = sign * size * min(1 / max(len, 0.00001), 2.45 / max(sqrt(len * len + dz * dz), 0.0001));
        // Pull offset filaments in as they disappear behind the surface.
        const fade = map
          ? 1
          : min(start > 0 ? clamp((q - start) / 3) : 1, end < n ? clamp((end - q) / 3) : 1);
        nx = -dy * sc * (0.18 + 0.82 * fade);
        ny = dx * sc * (0.18 + 0.82 * fade);
        const t = rev ? 1 - q / n : q / n,
          u = 1 - t,
          B = 4 * t * u,
          D = 6.75 * t * u * u;
        l = m * 24;
        set(0, 0);
        if (silk) {
          // Fanned fibres reconverge on the same seam at two unequal intervals.
          const a = sin(TAU * (t * (1.23 + 0.06 * (k >> 1)) + 0.08 * (k % 2))) * B;
          const b = sin(TAU * (t * 1.39 - 0.18)) * B;
          const sweep = 12.5 * a + 1.7 * D,
            returning = -8.8 * b;
          const w = 1 + 1.42 * D;
          set(2, -w * 0.78);
          set(4, w * 0.78);
          set(6, sweep);
          set(8, 0.69 * sweep);
          set(10, 0.39 * sweep);
          set(12, returning);
          set(14, 0.59 * returning);
          set(16, -w * 0.65 + returning * 0.42);
          set(18, -w * 0.65 + returning * 0.42 + B * 1.7);
          set(20, w * 0.64 + sweep * 0.16);
          set(22, w * 0.64 + sweep * 0.16 + B * 1.25);
        } else if (foil) {
          // Each incision is folded along an asymmetric ridge. A group of
          // oblique inlays identifies the handle even without relying on hue.
          const v = sin(t * PI),
            w = 1.18 + 2.5 * D + 0.5 * v,
            spine = (0.8 - 1.52 * t) * v * 2.2;
          set(2, -w * 0.91);
          set(4, w);
          set(6, spine);
          set(8, w - 1.1 * D);
          set(10, -w * 0.91 + 0.8 * D);
          set(12, -w * 0.91 - 3.6 * B * (1 - t));
          set(14, w + 2.9 * D);
        } else {
          // A broad pressure stroke, with dry fibres and a second, fine pass.
          // Deterministic edge noise stays locked to the ink as the paper moves.
          const v = t * n,
            r1 = sin(1.83 * v + k * 2) * sin(0.47 * v + 1),
            r2 = sin(2.42 * v) * cos(0.79 * v + 2);
          const attack = ease(clamp((t - 0.032) / 0.026)),
            dry = ease(clamp((t - 0.19) * 3.6));
          const pressure = attack * (1 - t) * (1 - t) * (0.87 + 0.15 * cos(13 * t - 2));
          const top = 0.67 + (9.8 + r1 * 0.45) * pressure + 0.55 * B;
          const low = -0.66 - (4.6 + r2 * 0.36) * pressure - 1.15 * B;
          const drift = sin(t * 6.3 + 0.33) * D;
          set(2, low);
          set(4, top);
          set(6, top + (0.45 + 0.26 * r1) * D + dry * B * 2.5);
          set(8, top + (1.12 + 0.46 * r1) * D + dry * B * 3.2);
          set(10, low - 2.24 * D + 0.11 * r1 * B);
          set(12, low - 3.85 * D + 0.12 * r2 * D);
          set(14, top - 1.23 * D + 0.34 * r2 * D);
          set(16, top - (1.87 + 0.84 * r1) * D);
          set(18, -1.4 * drift + low * 0.66);
          set(20, low - 7.4 * B * (1 - t));
          set(22, low - 11.5 * B * (1 - t));
        }
        m++;
        if (q === end) break;
        q = min(end, floor(q) + 1);
      }
      band(0, m, 2, 4);
      band(1, m, 0);
      if (silk) {
        band(2, m, 6);
        band(3, m, 8);
        band(4, m, 10);
        band(5, m, 12);
        band(6, m, 14);
        band(7, m, 16, 18);
        band(8, m, 20, 22);
      } else if (foil) {
        band(2, m, 2, 6);
        band(3, m, 8, 4);
        band(4, m, 2, 10);
        band(5, m, 12);
        band(6, m, 14);
      } else {
        band(2, m, 6, 8);
        band(3, m, 10);
        band(4, m, 12);
        band(5, m, 14, 16);
        band(6, m, 18);
        band(7, m, 20, 22);
        band(8, m, 6);
        band(9, m, 22);
      }
    }
    const marks = new Path2D();
    if (!silk) {
      const count = 1 + (k >> 1);
      for (let h = 0; h < count; h++) {
        let t = (foil ? 0.225 : 0.62) + h * (g > 2 ? 0.069 : 0.049) + (k % 2) * 0.068;
        const q = (rev ? 1 - t : t) * n;
        let visible = false;
        for (let z = 0; z < runs.length; z += 2)
          if (runs[z] <= q - 0.65 && q + 0.65 <= runs[z + 1]) visible = true;
        if (!visible) continue;
        const j = floor(q),
          a = L[j] * 3,
          b = L[j + 1] * 3;
        const dx = P[b] - P[a],
          dy = P[b + 1] - P[a + 1],
          dz = P[b + 2] - P[a + 2];
        if (hypot(dx, dy) < 0.52 * abs(dz)) continue;
        const s = (sign * size) / max(0.0001, hypot(dx, dy)),
          tx = dx * s,
          ty = dy * s;
        x = mix(P[a], P[b], q - j);
        y = mix(P[a + 1], P[b + 1], q - j);
        const pt = (u, v, move = false) => {
          let X = x + tx * u - ty * v,
            Y = y + ty * u + tx * v;
          move ? marks.moveTo(X, Y) : marks.lineTo(X, Y);
        };
        if (foil) {
          pt(-2.6, 3.9, true);
          pt(0.25, 3.9);
          pt(2.8, -3.6);
          pt(-0.05, -3.6);
        } else {
          pt(-2.2, 3.8, true);
          pt(2.2, 3.8);
          pt(2.2, -3.8);
          pt(-2.2, -3.8);
        }
        marks.closePath();
      }
    }
    return { full: paths[0], paths, marks, size, runs };
  }
  const glowPal = ["#ff673c", "#32e2ef", "#ff9edc", "#bafb53", "#ffca45", "#878bff", "#67ffc2", "#ef7290"];
  const silkDeep = ["#e42a1a", "#008081", "#8913b0", "#1e45cd", "#ba5700", "#617100", "#bd1768", "#4e318d"];
  const glints = ["#ffce75", "#9affc4", "#d09bff", "#6af9fa", "#fff8d2", "#ffaafa", "#ffff97", "#ffa15e"];
  const shadowInks = ["#751128", "#092d56", "#29135c", "#052847", "#6a2002", "#193b13", "#600a36", "#30204f"];
  const metal = ["#ffdbc1", "#58d4ca", "#f68b60", "#b9c8f9", "#a8d960", "#dc9ad8", "#f2ebc7", "#78bff1"];
  const tarnish = ["#7a4114", "#00585e", "#ae330c", "#2449a5", "#3c681a", "#7f2d80", "#605332", "#104f89"];
  function leaf(c, map) {
    const W = map ? M.width : S.width,
      H = map ? M.height : S.height;
    const m = viewMatrix(currentView());
    const a = map ? 0 : -m[2] * 0.73 - m[5] * 0.42 + sin(open * PI) * 0.71;
    const shift = 0.14 * sin(a * 2.5);
    const g = c.createLinearGradient(W * (shift - 0.21), H * 0.78, W * (shift + 1.2), H * 0.22);
    const stops = [
      "#835329",
      "#ffe496",
      "#ca872e",
      "#fff6bd",
      "#be721c",
      "#f4bb46",
      "#fff7cc",
      "#bc7529",
      "#f4bb38",
      "#ffedaa",
      "#aa5b09",
      "#fff4b8",
      "#b8701b",
      "#ffdd84",
      "#fff8d7",
      "#c67908",
      "#f3b641",
      "#ffefb9",
      "#b5600b",
    ];
    for (let j = 0; j < stops.length; j++) g.addColorStop(j / (stops.length - 1), stops[j]);
    return g;
  }
  function paintRibbon(c, a, k, alpha, lit, light, gold) {
    const p = a.paths,
      s = a.size,
      silk = mode === "silk",
      foil = mode === "foil";
    const main = light ? silkDeep[k] : glowPal[k],
      second = light ? shadowInks[k] : glints[k];
    const paper = light ? "#fffdf3" : "#0a0b16",
      dark = light ? "#0d0e14" : "#fff8e9";
    const inlay = light ? tarnish[k] : metal[k];
    function fill(path, ink, w = 1) {
      c.globalAlpha = alpha * w;
      c.fillStyle = ink;
      c.fill(path);
    }
    function line(path, ink, width, w = 1) {
      c.globalAlpha = alpha * w;
      c.strokeStyle = ink;
      c.lineWidth = width;
      c.stroke(path);
    }
    c.lineCap = "butt";
    c.lineJoin = "round";
    if (silk) {
      line(p[1], main, s * 10, 0.092);
      line(p[1], main, s * 6, 0.14);
      line(p[0], paper, 1.58 * ratio, 0.87);
      fill(p[0], main);
      line(p[2], main, 1.11 * ratio, 0.98);
      line(p[3], second, 0.84 * ratio, 0.95);
      line(p[4], main, 0.76 * ratio, 0.84);
      line(p[5], second, 1.04 * ratio, 0.95);
      line(p[6], main, 0.78 * ratio, 0.9);
      fill(p[7], main, 0.91);
      fill(p[8], second, 0.97);
      line(p[1], light ? second : "#fffcf3", ratio * (lit ? 1.45 : 0.78), 0.98);
    } else if (foil) {
      line(p[0], "#271507", 1.74 * ratio, 0.94);
      fill(p[0], gold);
      fill(p[2], inlay, 0.94);
      fill(p[3], "#fff2b0");
      fill(p[4], "#391907", 0.8);
      line(p[5], inlay, 1.3 * ratio, 0.96);
      line(p[6], light ? "#744305" : "#ffe098", 0.85 * ratio, 0.95);
      line(a.marks, "#241207", 1.11 * ratio, 0.96);
      fill(a.marks, "#fff3ae");
    } else {
      line(p[0], paper, 1.55 * ratio, 0.92);
      fill(p[0], dark);
      fill(p[2], dark, 0.93);
      line(p[3], dark, 0.9 * ratio, 0.91);
      line(p[4], dark, 0.76 * ratio, 0.8);
      fill(p[5], paper, 0.78);
      line(p[6], paper, 0.56 * ratio, 0.62);
      fill(p[7], main);
      line(p[9], main, 0.89 * ratio);
      line(p[8], dark, 0.49 * ratio, 0.69);
      line(a.marks, paper, 1.4 * ratio);
      fill(a.marks, main);
    }
    if (lit) {
      const ink = foil ? inlay : main;
      line(p[1], paper, ratio * 3.3);
      line(p[1], ink, ratio * 2.25);
    }
  }

  // Travelling highlights use the same phase on both banks. The short tail
  // is only drawn within the visible runs, never across the back of a handle.
  // Cache the map's static print during playback. Only the reflected
  // highlights and moving point have to be redrawn on top of the plate.
  const proofLayer = document.createElement("canvas");
  let phase = 0,
    proofKey = null;
  function silkMap(c) {
    if (proofKey !== mapCuts) {
      proofLayer.width = M.width;
      proofLayer.height = M.height;
      const ctx = proofLayer.getContext("2d");
      ctx.drawImage(paper, 0, 0);
      artCuts(ctx, flat, true, true);
      proofKey = mapCuts;
    }
    c.drawImage(proofLayer, 0, 0);
    if (noMotion) return;
    c.save();
    for (let i = 0; i < mapCuts.length; i++) shimmer(c, flat, i, mapCuts[i], false, art[7]);
    c.restore();
  }
  function shimmer(c, P, i, a, lit, light) {
    const { k, rev } = sideInfo(i),
      L = geo.sides[i],
      n = L.length - 1;
    const live = phase + open * 0.68;
    const head = ((live + 0.274 * k) % 1) * 1.225;
    const tail = max(0, head - 0.216),
      tip = min(1, head);
    if (tip <= tail) return;
    const from = n * (rev ? 1 - tip : tail),
      to = n * (rev ? 1 - tail : tip);
    const runs = a.runs;
    c.lineCap = "butt";
    for (let z = 0; z < runs.length; z += 2) {
      const b = max(from, runs[z]),
        e = min(to, runs[z + 1]);
      if (e - b < 0.05) continue;
      c.lineJoin = "round";
      for (let pass = 0; pass < 3; pass++) {
        const r = pass === 0 ? 0.216 : pass === 1 ? 0.116 : 0.052;
        const l = rev ? b : max(b, (head - r) * n),
          h = rev ? min(e, (1 - head + r) * n) : e;
        if (h <= l) continue;
        c.beginPath();
        const count = max(2, Math.ceil(h - l));
        for (let step = 0; step <= count; step++) {
          const t = mix(l, h, step / count),
            j = min(n - 1, floor(t)),
            a = L[j] * 3,
            d = L[j + 1] * 3;
          const X = mix(P[a], P[d], t - j),
            Y = mix(P[a + 1], P[d + 1], t - j);
          if (step) c.lineTo(X, Y);
          else c.moveTo(X, Y);
        }
        c.globalAlpha =
          (pass === 0 ? 0.2 : pass === 1 ? 0.48 : 0.99) * clamp(tip * 10) * clamp((1.216 - head) * 8);
        c.lineWidth = (pass === 0 ? 5.9 : pass === 1 ? 3.5 : 2.24) * a.size * (lit ? 1.2 : 1);
        c.strokeStyle = pass === 0 ? (light ? silkDeep : glowPal)[k] : "#fffff5";
        c.stroke();
      }
    }
  }

  // A split nib. The same intrinsic coordinate, reversed for the partner edge,
  // drives the thickness and the long rising accent on both copies.
  let fine = mode !== "study",
    mapCuts = [];
  const threadInks = [
    ["#ff643f", "#7ffff2", "#f7f1cf", "#e3fa47", "#ffa2da", "#ffb33c", "#9eb7ff", "#9cf882"],
    ["#ed351c", "#0b6e6a", "#141923", "#364de1", "#ae2e77", "#9c540d", "#526611", "#6633ae"],
    ["#151419", "#00726a", "#cf3317", "#173eab", "#8f286d", "#8d4600", "#4d6a22", "#6535b4"],
    ["#ff7653", "#6dffca", "#fff3d9", "#b6e850", "#ff91bc", "#f5bf67", "#8ec5ff", "#c1a6ff"],
    ["#17171b", "#057460", "#d22e16", "#1736b0", "#8a336c", "#874900", "#546c14", "#6c3cba"],
    ["#e62d23", "#047768", "#092953", "#4050d4", "#a4216b", "#864604", "#4f6b17", "#603796"],
    ["#fff2bc", "#8cffe7", "#ffcc65", "#c6ecff", "#b4ff68", "#ecb3ff", "#ff9fbb", "#c4c4ff"],
    ["#ff704a", "#65f6dc", "#fcfaeb", "#c5ed64", "#ff8bb0", "#f5be53", "#93cfff", "#b5a9ff"],
    ["#cf2c1a", "#035654", "#281437", "#3041ba", "#94255b", "#83451b", "#495f0e", "#682fa0"],
    ["#e5391a", "#036764", "#181824", "#1743c8", "#a72274", "#975310", "#55600f", "#6237ae"],
  ];
  // The labels sit on the paper outside the print.
  const marginInk = {
    0: ["#b93714", "#006a67", "#5f501b", "#526300", "#a1286c", "#8a4707", "#2c439e", "#167043"],
    6: ["#674706", "#076862", "#995009", "#305f86", "#496200", "#75369b", "#a42956", "#443ba2"],
  };
  function makeBlade(P, L, i, runs, map) {
    const full = new Path2D(),
      filament = new Path2D(),
      slit = new Path2D(),
      shine = new Path2D();
    const rev = sideInfo(i).rev,
      dir = rev ? -1 : 1,
      n = L.length - 1;
    const px = ratio * clamp((map ? scale2 : scale3) / ratio / 290, 0.8, 1.34) * (g > 2 ? 0.89 : 1);
    // An offset never extends the centreline past its own visible end.
    const xy = array("blade", 12 * (n + 2));
    function band(path, m, a, b) {
      path.moveTo(xy[a], xy[a + 1]);
      for (let k = 1; k < m; k++) path.lineTo(xy[k * 12 + a], xy[k * 12 + a + 1]);
      for (let k = m - 1; k >= 0; k--) path.lineTo(xy[k * 12 + b], xy[k * 12 + b + 1]);
      path.closePath();
    }
    for (let z = 0; z < runs.length; z += 2) {
      const start = runs[z],
        end = runs[z + 1];
      if (end - start < 0.0001) continue;
      let m = 0,
        q = start;
      for (;;) {
        const j = min(n - 1, floor(q)),
          a = 3 * L[j],
          b = 3 * L[j + 1],
          f = q - j;
        const x = mix(P[a], P[b], f),
          y = mix(P[a + 1], P[b + 1], f);
        const lo = 3 * L[max(0, j - 1)],
          hi = 3 * L[min(n, j + 2)];
        const dx = mix(P[b] - P[lo], P[hi] - P[a], f),
          dy = mix(P[b + 1] - P[lo + 1], P[hi + 1] - P[a + 1], f);
        const len = sqrt(dx * dx + dy * dy),
          dz = mix(P[b + 2] - P[lo + 2], P[hi + 2] - P[a + 2], f);
        const k = dir * px * min(1 / max(len, 0.00001), 2.5 / max(sqrt(len * len + dz * dz), 0.0001));
        const nx = -dy * k,
          ny = dx * k;
        const t = rev ? 1 - q / n : q / n;
        // Convex heel, elongated point and one hairline separated by negative space.
        const bell = 6.75 * t * (1 - t) * (1 - t),
          tail = clamp((1 - t) * 4),
          entry = clamp(t * 13);
        const shape = entry * tail,
          crest = bell * (0.6 + 0.4 * entry);
        const upper = 0.52 + 2.08 * crest,
          lower = -0.52 - 1.5 * crest;
        const lift = clamp((t - 0.035) / 0.64),
          cut = lift * (1 - lift) * 4;
        const edge = upper + cut * 2.7;
        const heel = lower + (0.42 + 0.46 * crest) * shape;
        const l = m * 12;
        xy[l] = x + nx * lower;
        xy[l + 1] = y + ny * lower;
        xy[l + 2] = x + nx * upper;
        xy[l + 3] = y + ny * upper;
        xy[l + 4] = x + nx * edge;
        xy[l + 5] = y + ny * edge;
        xy[l + 6] = x + nx * (edge - cut * 1.1);
        xy[l + 7] = y + ny * (edge - cut * 1.1);
        xy[l + 8] = x + nx * heel;
        xy[l + 9] = y + ny * heel;
        xy[l + 10] = x + nx * (upper + 0.36 * shape);
        xy[l + 11] = y + ny * (upper + 0.36 * shape);
        m++;
        if (q === end) break;
        q = min(end, floor(q) + 1);
      }
      band(full, m, 0, 2);
      band(filament, m, 4, 6);
      band(slit, m, 2, 10);
      band(shine, m, 0, 8);
    }
    return { full, filament, slit, shine };
  }
  function artCuts(c, P, map, staticPrint = false) {
    const sel = selectedCut(),
      sm = min(M.width, M.height) / ratio < 410;
    const paths = map ? mapCuts : seams,
      swatch = threadInks[edition];
    const light = art[7],
      key = light ? "#fffdf0" : "#0d1221";
    const multi = edition === 2 || edition === 4 || edition === 9;
    const gold = mode === "foil" ? leaf(c, map) : null;
    const colors = mode === "art" ? swatch : gold ? (light ? tarnish : metal) : light ? silkDeep : glowPal;
    c.save();
    c.lineJoin = "round";
    c.lineCap = "butt";
    if (!map && sel >= 0) {
      c.setLineDash([6 * ratio, 4 * ratio]);
      c.globalAlpha = 0.58;
      for (let i = 0; i < paths.length; i++) {
        if (!joined(i) && sideInfo(i).k === sel) ink(c, paths[i].back, colors[sel], 1.15);
      }
      c.setLineDash([]);
    }
    for (let pass = 0; pass <= (sel >= 0 ? 1 : 0); pass++) {
      for (let i = 0; i < paths.length; i++) {
        if (!map && joined(i)) continue;
        const { k, name } = sideInfo(i),
          lit = sel === k;
        if (lit !== (pass === 1)) continue;
        const a = paths[i],
          col = colors[k];
        const alpha = sel < 0 || lit ? 1 : mode === "art" ? 0.39 : 0.31;
        if (mode !== "art") {
          paintRibbon(c, a, k, alpha, lit, light, gold);
          if (!staticPrint && mode === "silk" && !noMotion && !inspecting && (sel < 0 || lit))
            shimmer(c, P, i, a, lit, light);
        } else {
          c.lineCap = "butt";
          c.strokeStyle = key;
          c.lineWidth = ratio * (multi ? 1.85 : 1.28);
          c.globalAlpha = alpha * (multi ? 0.92 : 0.67);
          c.stroke(a.full);
          c.globalAlpha = alpha;
          c.fillStyle = col;
          c.fill(a.full);
          if (lit) {
            c.strokeStyle = col;
            c.lineWidth = ratio * 1.2;
            c.stroke(a.full);
          }
          c.fillStyle = key;
          c.globalAlpha = alpha * (multi ? 0.9 : 0.51);
          c.fill(a.slit);
          c.globalAlpha = alpha;
          c.fillStyle = col;
          c.fill(a.filament);
          c.globalAlpha = alpha * (light ? 0.23 : 0.46);
          c.fillStyle = light ? "#100f1f" : "#ffffff";
          c.fill(a.shine);
        }
        if (lit && map) {
          const p = middle(P, i, 0.5),
            x = p[0] - M.width * 0.5,
            y = p[1] - M.height * 0.5,
            r = ((sm ? 16 : 20) * ratio) / (hypot(x, y) || 1);
          c.globalAlpha = 1;
          c.fillStyle =
            mode === "art"
              ? (marginInk[edition] || colors)[k]
              : edition === 3 || edition === 7
                ? colors[k]
                : (gold ? tarnish : silkDeep)[k];
          c.font = "italic " + (sm ? 18 : 22) * ratio + "px Georgia,serif";
          c.textBaseline = "middle";
          c.textAlign = "center";
          c.fillText(name, p[0] + x * r, p[1] + y * r);
        }
      }
    }
    // Leave the polygon corners bare. The one common junction has a small cut facet.
    if (!map && open === 0 && g) {
      const p = at(P, geo.sides[0][0]);
      if (vis(p)) {
        c.globalAlpha = 1;
        c.translate(p[0], p[1]);
        c.scale(ratio, ratio);
        c.beginPath();
        c.moveTo(0, -5.5);
        c.lineTo(3.4, 0);
        c.lineTo(0, 5.5);
        c.lineTo(-3.4, 0);
        c.closePath();
        c.fillStyle = light ? "#161824" : "#fffbea";
        c.fill();
        c.strokeStyle = key;
        c.lineWidth = 1.25;
        c.stroke();
      }
    }
    c.restore();
  }

  let seams = [];
  function joined(i) {
    const { k, rev } = sideInfo(i);
    if (sequential) return rev && stage >= k + 1;
    return rev && (open === 0 || (g === 1 && open <= 0.5 && k === 0));
  }
  function ink(c, path, color, width) {
    c.lineWidth = width * ratio;
    c.strokeStyle = color;
    c.lineCap = c.lineJoin = "round";
    c.stroke(path);
  }
  function depthIndex(P, W, H) {
    const F = geo.f,
      bin = Math.max(9, round(Math.min(W, H) / 48)),
      cols = Math.ceil(W / bin),
      rows = Math.ceil(H / bin);
    const heads = array("heads", cols * rows, Int32Array);
    heads.fill(-1);
    let link = array("links", F.length * 4, Int32Array),
      count = 0;
    for (let i = 0; i < F.length; i += 3) {
      const a = F[i] * 3,
        b = F[i + 1] * 3,
        c = F[i + 2] * 3;
      const l = floor(min(P[a], P[b], P[c]) / bin),
        r = floor(max(P[a], P[b], P[c]) / bin);
      const lo = floor(min(P[a + 1], P[b + 1], P[c + 1]) / bin),
        hi = floor(max(P[a + 1], P[b + 1], P[c + 1]) / bin);
      if (count + 2 * (hi - lo + 1) * (r - l + 1) > link.length) {
        const prev = link;
        link = array("links", link.length * 2 + 2 * (hi - lo + 1) * (r - l + 1), Int32Array);
        link.set(prev);
      }
      for (let y = lo; y <= hi; y++)
        for (let x = l; x <= r; x++) {
          let h = x + y * cols;
          link[count] = i;
          link[count + 1] = heads[h];
          heads[h] = count;
          count += 2;
        }
    }
    // Clip each boundary edge to the visible subintervals of its projection.
    // All four constraints (three barycentrics and relative depth) are affine.
    // Reuse the paths for both strokes and when only the point moves.
    const tested = array("tested", F.length, Int32Array);
    tested.fill(0);
    let serial = 0;
    const low = [],
      high = [];
    seams = geo.sides.map((indices, index) => {
      const front = new Path2D(),
        back = new Path2D();
      if (joined(index)) return { front, back };
      let state = 0;
      const runs = [];
      function span(t1, t2) {
        if (!fine) return;
        if (runs.length && t1 - runs[runs.length - 1] < 1e-6) runs[runs.length - 1] = t2;
        else runs.push(t1, t2);
      }
      for (let j = 1; j < indices.length; j++) {
        const ia = indices[j - 1] * 3,
          ib = indices[j] * 3;
        const x = P[ia],
          y = P[ia + 1],
          z = P[ia + 2],
          u = P[ib],
          v = P[ib + 1],
          w = P[ib + 2];
        const left = min(x, u),
          right = max(x, u),
          top = min(y, v),
          bottom = max(y, v),
          near = min(z, w);
        const x0 = floor(left / bin),
          x1 = floor(right / bin),
          y0 = floor(top / bin),
          y1 = floor(bottom / bin);
        let count = 0;
        serial++;
        cells: for (let row = y0; row <= y1; row++)
          for (let col = x0; col <= x1; col++) {
            for (let e = heads[row * cols + col]; e >= 0; e = link[e + 1]) {
              const k = link[e];
              if (tested[k] === serial) continue;
              tested[k] = serial;
              const a = F[k] * 3,
                b = F[k + 1] * 3,
                c = F[k + 2] * 3;
              const ax = P[a],
                ay = P[a + 1],
                az = P[a + 2];
              if (max(az, P[b + 2], P[c + 2]) <= near) continue;
              if (
                max(ax, P[b], P[c]) < left ||
                min(ax, P[b], P[c]) > right ||
                max(ay, P[b + 1], P[c + 1]) < top ||
                min(ay, P[b + 1], P[c + 1]) > bottom
              )
                continue;
              const bx = P[b] - ax,
                by = P[b + 1] - ay,
                cx = P[c] - ax,
                cy = P[c + 1] - ay,
                det = bx * cy - cx * by;
              if (abs(det) < 1e-9) continue;
              const s0 = ((x - ax) * cy - (y - ay) * cx) / det,
                s1 = ((u - ax) * cy - (v - ay) * cx) / det;
              if (s0 < 0 && s1 < 0) continue;
              const t0 = (bx * (y - ay) - by * (x - ax)) / det,
                t1 = (bx * (v - ay) - by * (u - ax)) / det;
              if (t0 < 0 && t1 < 0) continue;
              const r0 = 1 - s0 - t0,
                r1 = 1 - s1 - t1;
              if (r0 < 0 && r1 < 0) continue;
              const h0 = az * r0 + P[b + 2] * s0 + P[c + 2] * t0 - z - 0.012 * ratio;
              const h1 = az * r1 + P[b + 2] * s1 + P[c + 2] * t1 - w - 0.012 * ratio;
              if (h0 <= 0 && h1 <= 0) continue;
              const lo = max(
                s0 < 0 ? s0 / (s0 - s1) : 0,
                t0 < 0 ? t0 / (t0 - t1) : 0,
                r0 < 0 ? r0 / (r0 - r1) : 0,
                h0 < 0 ? h0 / (h0 - h1) : 0,
              );
              const hi = min(
                s1 < 0 ? s0 / (s0 - s1) : 1,
                t1 < 0 ? t0 / (t0 - t1) : 1,
                r1 < 0 ? r0 / (r0 - r1) : 1,
                h1 < 0 ? h0 / (h0 - h1) : 1,
              );
              if (hi <= lo + 1e-8) continue;
              if (lo === 0 && hi === 1) {
                low[0] = 0;
                high[0] = 1;
                count = 1;
                break cells;
              }
              let q = count++;
              while (q > 0 && low[q - 1] > lo) {
                low[q] = low[q - 1];
                high[q] = high[q - 1];
                q--;
              }
              low[q] = lo;
              high[q] = hi;
            }
          }
        let start = 0;
        for (let q = 0; q < count; q++) {
          if (high[q] <= start) continue;
          if (low[q] > start + 1e-7) {
            span(j - 1 + start, j - 1 + low[q]);
            if (state !== 1) front.moveTo(mix(x, u, start), mix(y, v, start));
            front.lineTo(mix(x, u, low[q]), mix(y, v, low[q]));
            state = 1;
            start = low[q];
          }
          if (state !== 2) back.moveTo(mix(x, u, start), mix(y, v, start));
          start = high[q];
          back.lineTo(mix(x, u, start), mix(y, v, start));
          state = 2;
        }
        if (start < 1 - 1e-7) {
          span(j - 1 + start, j);
          if (state !== 1) front.moveTo(mix(x, u, start), mix(y, v, start));
          front.lineTo(u, v);
          state = 1;
        }
      }
      return fine
        ? Object.assign({ front, back }, ribbon(P, indices, index, runs, false, front))
        : { front, back };
    });
    pointBins = { bin, cols, rows, heads, link };
    vis = ([x, y, z]) => {
      if (x < 0 || x >= W || y < 0 || y >= H) return false;
      const allowed = z + 0.012 * ratio;
      for (let j = heads[floor(x / bin) + floor(y / bin) * cols]; j >= 0; j = link[j + 1]) {
        const i = link[j],
          a = F[i] * 3,
          b = F[i + 1] * 3,
          c = F[i + 2] * 3;
        if (P[a + 2] <= allowed && P[b + 2] <= allowed && P[c + 2] <= allowed) continue;
        const dx = x - P[a],
          dy = y - P[a + 1],
          bx = P[b] - P[a],
          by = P[b + 1] - P[a + 1],
          cx = P[c] - P[a],
          cy = P[c + 1] - P[a + 1];
        const d = bx * cy - cx * by;
        if (abs(d) < 1e-8) continue;
        const u = (dx * cy - dy * cx) / d,
          v = (dy * bx - dx * by) / d;
        if (u >= 0 && v >= 0 && u + v <= 1 && P[a + 2] * (1 - u - v) + P[b + 2] * u + P[c + 2] * v > allowed)
          return false;
      }
      return true;
    };
  }
  function graphics() {
    const gl = surface.getContext("webgl", {
      alpha: true,
      antialias: true,
      depth: true,
      powerPreference: "low-power",
      preserveDrawingBuffer: false,
    });
    if (!gl) return null;
    function shader(type, code) {
      const s = gl.createShader(type);
      gl.shaderSource(s, code);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
      return s;
    }
    const program = gl.createProgram();
    gl.attachShader(
      program,
      shader(
        gl.VERTEX_SHADER,
        `
 attribute vec3 p,n,uv;
 varying mediump vec2 coords;
 uniform vec3 viewport;
 varying mediump vec3 normal;
 varying mediump float elevation;
 void main(){
  elevation=p.z/viewport.z;
  gl_Position=vec4(p.x*2.0/viewport.x-1.0,1.0-2.0*p.y/viewport.y,-.4*elevation,1.);
  normal=n;coords=uv.xy*.5+.5;
 }`,
      ),
    );
    gl.attachShader(
      program,
      shader(
        gl.FRAGMENT_SHADER,
        `
 precision mediump float;
 varying vec3 normal;
 varying float elevation;
 varying mediump vec2 coords;
 uniform sampler2D plate;
 uniform vec4 lattice;
 uniform float grid;
 void main(){
  if(grid>0.){gl_FragColor=lattice;return;}
  vec3 m=gl_FrontFacing?-normal:normal;
  float lam=clamp(.41+dot(m,vec3(-.30,-.48,.47)),0.,1.);
  float shine=max(0.,dot(m,vec3(-.26,-.46,.849)));
  float s2=shine*shine,s4=s2*s2,r=s4*s4*s4;
  float t=1.-abs(m.z),edge=t*t*t;
  vec3 albedo=texture2D(plate,coords).rgb;
  float shade=clamp(.41+.59*lam+.15*elevation, .27,1.);
  vec3 light=albedo*shade+vec3(.75,.88,1.)*(r*.105+edge*.125);
  gl_FragColor=vec4(light,1.);
 }`,
      ),
    );
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const view = gl.getUniformLocation(program, "viewport"),
      grid = gl.getUniformLocation(program, "grid");
    const vb = gl.createBuffer(),
      nb = gl.createBuffer(),
      ib = gl.createBuffer(),
      net = gl.createBuffer();
    function attr(name, buffer) {
      const id = gl.getAttribLocation(program, name);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(id);
      gl.vertexAttribPointer(id, 3, gl.FLOAT, false, 0, 0);
    }
    const ub = gl.createBuffer(),
      texture = gl.createTexture(),
      lattice = gl.getUniformLocation(program, "lattice");
    attr("p", vb);
    attr("n", nb);
    attr("uv", ub);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    for (let key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    let printed = null;
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.clearColor(0, 0, 0, 0);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    let current = null;
    return (P, N, W, H, T) => {
      if (current !== geo) {
        for (const [buffer, d] of [
          [ib, geo.f],
          [net, geo.net],
        ]) {
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
          gl.bufferData(
            gl.ELEMENT_ARRAY_BUFFER,
            d instanceof Uint16Array ? d : new Uint16Array(d),
            gl.STATIC_DRAW,
          );
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, ub);
        gl.bufferData(gl.ARRAY_BUFFER, geo.uv, gl.STATIC_DRAW);
        current = geo;
      }
      if (printed !== artImage) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, artImage);
        gl.generateMipmap(gl.TEXTURE_2D);
        printed = artImage;
      }
      if (art[7])
        gl.uniform4f(lattice, 0.11, 0.21, 0.31, art[6] * ratio * (fine ? (mode === "art" ? 0.32 : 0.11) : 1));
      else gl.uniform4f(lattice, 0.97, 0.99, 1, art[6] * ratio * (fine ? (mode === "art" ? 0.32 : 0.11) : 1));
      gl.viewport(0, 0, W, H);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform3f(view, W, H, T);
      gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      gl.bufferData(gl.ARRAY_BUFFER, P, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, nb);
      gl.bufferData(gl.ARRAY_BUFFER, N, gl.DYNAMIC_DRAW);
      gl.uniform1f(grid, 0);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1, 1);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      gl.drawElements(gl.TRIANGLES, geo.f.length, gl.UNSIGNED_SHORT, 0);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      gl.uniform1f(grid, 0.23 * ratio);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, net);
      gl.drawElements(gl.LINES, geo.net.length, gl.UNSIGNED_SHORT, 0);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    };
  }
  function setupRenderer() {
    try {
      hardware = graphics();
    } catch {
      hardware = null;
    }
    surface.hidden = !hardware;
    dirty = true;
  }
  surface.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    hardware = null;
    surface.hidden = true;
    dirty = true;
  });
  surface.addEventListener("webglcontextrestored", setupRenderer);
  setupRenderer();
  // A corner can belong to several welded pairs. Use the equivalence classes
  // of the completed pairs so lighting is independent of the order of summation.
  function cornerClasses(sides) {
    const ids = sides.map((_, i) => i);
    function join(a, b) {
      const from = ids[b % ids.length],
        to = ids[a];
      for (let j = 0; j < ids.length; j++) if (ids[j] === from) ids[j] = to;
    }
    return Array.from({ length: sides.length / 2 + 1 }, (_, count) => {
      if (count) {
        const i = pairEdge(count - 1);
        join(i, i + 3);
        join(i + 1, i + 2);
      }
      return ids.slice();
    });
  }
  let cornerIds;
  function blendCorners(N) {
    const count = totalPairs();
    const done = sequential ? floor(stage) : 0;
    const weight = sequential ? ease(clamp((stage - done - 0.86) / 0.14)) : 1 - open / 0.09;
    const before = cornerIds[done],
      after = cornerIds[sequential ? min(count, done + 1) : count];
    const sides = geo.sides;
    const sums = array("cornerSums", 2 * sides.length);
    for (let axis = 0; axis < 3; axis++) {
      sums.fill(0);
      for (let i = 0; i < sides.length; i++) {
        const value = N[3 * sides[i][0] + axis];
        sums[2 * before[i]] += value;
        sums[2 * after[i] + 1] += value;
      }
      for (let i = 0; i < sides.length; i++) {
        N[3 * sides[i][0] + axis] = mix(sums[2 * before[i]], sums[2 * after[i] + 1], weight);
      }
    }
  }
  function normals(P) {
    const { f: F, n } = geo,
      N = array("normals", n * 3).subarray(0, n * 3);
    N.fill(0);
    for (let l = 0; l < F.length; l += 3) {
      let i = 3 * F[l],
        j = 3 * F[l + 1],
        k = 3 * F[l + 2],
        x = P[j] - P[i],
        y = P[j + 1] - P[i + 1],
        z = P[j + 2] - P[i + 2],
        a = P[k] - P[i],
        b = P[k + 1] - P[i + 1],
        c = P[k + 2] - P[i + 2],
        X = y * c - z * b,
        Y = z * a - x * c,
        V = x * b - y * a;
      for (let m = l; m < l + 3; m++) {
        let p = 3 * F[m];
        N[p] += X;
        N[p + 1] += Y;
        N[p + 2] += V;
      }
    }
    if (sequential || open < 0.09) {
      if (cornerIds) blendCorners(N);
      for (let i = 0; i < geo.sides.length; i++) {
        let { rev, mate, k: pair } = sideInfo(i);
        if (rev) continue;
        const join = sequential ? ease(clamp((stage - pair - 0.86) / 0.14)) : 1 - open / 0.09;
        if (join <= 0) continue;
        let p = geo.sides[i],
          q = geo.sides[mate];
        for (let j = 1; j < p.length - 1; j++) {
          let a = p[j] * 3,
            b = q[q.length - j - 1] * 3;
          for (let k = 0; k < 3; k++) {
            let x = N[a + k],
              y = N[b + k];
            N[a + k] += y * join;
            N[b + k] += x * join;
          }
        }
      }
    }
    for (let i = 0; i < N.length; i += 3) {
      const r = 1 / (sqrt(N[i] * N[i] + N[i + 1] * N[i + 1] + N[i + 2] * N[i + 2]) || 1);
      N[i] *= r;
      N[i + 1] *= r;
      N[i + 2] *= r;
    }

    return N;
  }
  // Software path for browsers without WebGL. Interpolate pre-lit vertex colors
  // across spans. Reuse all large buffers and limit resolution during motion.
  const layer = document.createElement("canvas"),
    ctx = layer.getContext("2d", { willReadFrequently: true });
  let frame = null,
    pixels = null,
    fast = false;
  function paintCPU(P, N, W, H, T, target = cache, tiny = 0) {
    const F = geo.f,
      moving = !!(anim || drag || sliding);
    const scale =
      tiny || (moving ? min(1, 1 / ratio, sqrt(142000 / (W * H))) : min(1, sqrt(850000 / (W * H))));
    const w = round(W * scale),
      h = round(H * scale);
    if (layer.width !== w || layer.height !== h || !frame) {
      layer.width = w;
      layer.height = h;
      frame = ctx.createImageData(w, h);
      pixels = new Uint32Array(frame.data.buffer);
    }
    if (!tiny) fast = moving;
    pixels.fill(0);
    const Z = array("z", w * h);
    Z.fill(-1e7);
    const width = artImage.width,
      half = width / 2;
    if (!texels) texels = artImage.getContext("2d").getImageData(0, 0, width, width).data;
    const rgb = array("rgb", P.length * 2),
      UV = geo.uv;
    for (let s = -1, k = 0; s <= 1; s += 2)
      for (let j = 0; j < P.length; j += 3) {
        const A = N[j] * s,
          B = N[j + 1] * s,
          C = N[j + 2] * s,
          z = P[j + 2];
        const lam = min(1, max(0, 0.41 - 0.3 * A - 0.48 * B + 0.47 * C)),
          shine = max(0, -0.26 * A - 0.46 * B + 0.849 * C),
          s2 = shine * shine,
          s4 = s2 * s2,
          r = s4 * s4 * s4,
          t = 1 - abs(C),
          edge = t * t * t;
        rgb[k++] = clamp(0.41 + 0.59 * lam + (0.15 * z) / T, 0.27, 1);
        rgb[k++] = r * 26.77 + edge * 31.87;
        k++;
      }
    for (let l = 0; l < F.length; l += 3) {
      let a = 3 * F[l],
        b = 3 * F[l + 1],
        c = 3 * F[l + 2],
        x = P[a] * scale,
        y = P[a + 1] * scale,
        z = P[a + 2],
        u = P[b] * scale - x,
        v = P[b + 1] * scale - y,
        m = P[c] * scale - x,
        n = P[c + 1] * scale - y,
        d = u * n - v * m;
      if (abs(d) < 1e-7) continue;
      const x0 = max(0, Math.ceil(x + min(0, u, m) - 0.50001)),
        x1 = min(w - 1, floor(x + max(0, u, m) - 0.49999)),
        y0 = max(0, Math.ceil(y + min(0, v, n) - 0.50001)),
        y1 = min(h - 1, floor(y + max(0, v, n) - 0.49999));
      const du = n / d,
        dv = -v / d,
        zu = P[b + 2] - z,
        zv = P[c + 2] - z;
      const tx = (UV[a] + 1) * half,
        ty = (UV[a + 1] + 1) * half,
        tu = (UV[b] - UV[a]) * half,
        tv = (UV[c] - UV[a]) * half,
        uu = (UV[b + 1] - UV[a + 1]) * half,
        vv = (UV[c + 1] - UV[a + 1]) * half;
      if (d > 0) {
        a += P.length;
        b += P.length;
        c += P.length;
      }
      const red = rgb[a],
        green = rgb[a + 1],
        blue = rgb[a + 2],
        ru = rgb[b] - red,
        rv = rgb[c] - red,
        gu = rgb[b + 1] - green,
        gv = rgb[c + 1] - green,
        bu = rgb[b + 2] - blue,
        bv = rgb[c + 2] - blue;
      for (let j = y0; j <= y1; j++) {
        let U = (x0 + 0.5 - x) * du - ((j + 0.5 - y) * m) / d,
          V = (x0 + 0.5 - x) * dv + ((j + 0.5 - y) * u) / d;
        for (let i = x0, k = j * w + x0; i <= x1; i++, k++, U += du, V += dv) {
          if (U < -0.00001 || V < -0.00001 || U + V > 1.00001) continue;
          let depth = z + zu * U + zv * V;
          if (depth <= Z[k]) continue;
          Z[k] = depth;
          const offset =
            4 *
            ((min(width - 1, max(0, ty + U * uu + V * vv)) | 0) * width +
              (min(width - 1, max(0, tx + tu * U + tv * V)) | 0));
          const shade = red + ru * U + rv * V,
            highlight = green + gu * U + gv * V;
          pixels[k] =
            0xff000000 |
            (min(255, texels[offset + 2] * shade + highlight) << 16) |
            (min(255, texels[offset + 1] * shade + highlight * 0.88) << 8) |
            min(255, texels[offset] * shade + highlight * 0.75);
        }
      }
    }
    ctx.putImageData(frame, 0, 0);
    if (!tiny) target.clearRect(0, 0, W, H);
    target.drawImage(layer, 0, 0, W, H);
    target.globalAlpha = art[6] * (fine ? (mode === "art" ? 0.32 : 0.11) : 1);
    stroke(target, P, geo.net, netInk, 0.82, true, true);
    target.globalAlpha = 1;
  }
  function stroke(c, P, L, color, width, depth, net = false, hidden = false) {
    c.beginPath();
    c.lineWidth = width * ratio;
    c.strokeStyle = color;
    c.lineJoin = c.lineCap = "round";
    let pen = false;
    for (let i = 0; i < L.length - 1; i += net ? 2 : 1) {
      let a = L[i] * 3,
        b = L[i + 1] * 3,
        x = P[a],
        y = P[a + 1],
        z = P[a + 2],
        dx = P[b] - x,
        dy = P[b + 1] - y,
        dz = P[b + 2] - z;
      if (net) pen = false;
      let n = depth ? max(1, Math.ceil((abs(dx) + abs(dy)) / (ratio * (net ? 7 : 2)))) : 1;
      for (let j = 0; j < n; j++) {
        let t = (j + 0.5) / n;
        if (!depth || vis([x + t * dx, y + t * dy, z + t * dz]) !== hidden) {
          if (!pen) c.moveTo(x + (dx * j) / n, y + (dy * j) / n);
          c.lineTo(x + (dx * (j + 1)) / n, y + (dy * (j + 1)) / n);
          pen = true;
        } else pen = false;
      }
    }
    c.stroke();
  }
  let scale3, scale2;
  function project() {
    let W = S.width,
      H = S.height;
    if (sequential) stagePose(pos);
    else geo.at(open, pos);
    const m = viewMatrix(currentView());
    let T;
    let maxY = 0.0001,
      maxX = 0.0001;
    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i],
        y = pos[i + 1],
        z = pos[i + 2];
      pos[i] = m[0] * x + m[1] * y + m[2] * z;
      pos[i + 1] = m[3] * x + m[4] * y + m[5] * z;
      pos[i + 2] = m[6] * x + m[7] * y + m[8] * z;
      maxY = max(abs(pos[i + 1]), maxY);
      maxX = max(abs(pos[i]), maxX);
    }
    // Keep a small margin for markers. Use a smooth minimum so fitting
    // changes continuously when the long axis changes during rotation.
    const padding = min(15 * ratio, min(W, H) * 0.063),
      sx = (W * 0.5 - padding) / maxX,
      sy = (H * 0.5 - padding) / maxY;
    const cap = min(sx, sy),
      r = cap / max(sx, sy);
    T = cap / Math.pow(1 + Math.pow(r, 18), 1 / 18);
    for (let i = 0; i < pos.length; i += 3) {
      pos[i] = pos[i] * T + W / 2;
      pos[i + 1] = pos[i + 1] * T + H / 2;
      pos[i + 2] *= T;
    }
    scale3 = T;
    depthIndex(pos, W, H);
    const N = normals(pos);
    surfaceNormals = N;
    if (hardware) hardware(pos, N, W, H, T);
    else paintCPU(pos, N, W, H, T);
  }
  function mapBase() {
    proofKey = null;
    panel = null;
    let W = M.width,
      H = M.height,
      pad = (min(W, H) / ratio < 410 ? 24 : 31) * ratio,
      extent = g ? cos(PI / (4 * g)) : 1,
      r = min((W / 2 - pad) / (g ? extent : 0.77), (H / 2 - pad) / extent);
    scale2 = r;
    geo.at(1, flat);
    for (let i = 0; i < flat.length; i += 3) {
      flat[i] = flat[i] * r + W / 2;
      flat[i + 1] = flat[i + 1] * r + H / 2;
    }
    if (fine) mapCuts = geo.sides.map((L, i) => ribbon(flat, L, i, [0, L.length - 1], true));
    chart.clearRect(0, 0, W, H);
    chart.beginPath();
    for (let p of geo.sides) for (let i of p) chart.lineTo(flat[3 * i], flat[3 * i + 1]);
    chart.closePath();
    chart.save();
    chart.clip();
    chart.drawImage(artImage, W / 2 - r, H / 2 - r, 2 * r, 2 * r);
    chart.globalAlpha = (art[6] + 0.04) * (fine ? (mode === "art" ? 0.32 : 0.11) : 1);
    stroke(chart, flat, geo.net, netInk, 0.85, false, true);
    chart.restore();
  }
  function dot(c, p, r, fill, border, width = 1.5) {
    c.beginPath();
    c.arc(p[0], p[1], r * ratio, 0, TAU);
    c.fillStyle = fill;
    c.fill();
    if (border) {
      c.lineWidth = ratio * width;
      c.strokeStyle = border;
      c.stroke();
    }
  }
  function arrow(c, p, q, col, scale) {
    c.save();
    c.translate(p[0], p[1]);
    c.rotate(Math.atan2(q[1], q[0]));
    c.scale(ratio * scale, ratio * scale);
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(7, 0);
    c.lineTo(-5, -5.5);
    c.lineTo(-3.5, 0);
    c.lineTo(-5, 5.5);
    c.closePath();
    c.strokeStyle = outline;
    c.lineWidth = 2.6;
    c.stroke();
    c.fill();
    c.restore();
  }
  function middle(P, i, t) {
    const L = geo.sides[i],
      j = min(L.length - 2, floor(t * (L.length - 1)));
    return lerp(at(P, L[j]), at(P, L[j + 1]), t * (L.length - 1) - j);
  }
  function pairDirection(c, P, map) {
    if (!sequential || !fine) return;
    const k = selectedCut();
    if (k < 0) return;
    const i = pairEdge(k);
    const color = (map ? edition === 3 || edition === 7 : !art[7]) ? ivory[k] : iron[k];
    c.save();
    c.lineJoin = "round";
    c.lineCap = "round";
    for (const edge of [i, sideInfo(i).mate]) {
      if (!map && joined(edge)) continue;
      const sign = sideInfo(edge).rev ? -1 : 1;
      const h = k % 2 ? 0.7 : 0.29,
        t = sign < 0 ? 1 - h : h;
      const p = middle(P, edge, t),
        a = middle(P, edge, t - sign * 0.024),
        b = middle(P, edge, t + sign * 0.024);
      const x = b[0] - a[0],
        y = b[1] - a[1],
        len = hypot(x, y);
      if (len < 1e-5 || (!map && (!vis(p) || len < ratio * 1.7))) continue;
      const f = (ratio * (map && g >= 3 ? 3.2 : 4.25)) / len;
      c.beginPath();
      c.moveTo(p[0] - f * (x * 0.65 - y * 0.85), p[1] - f * (y * 0.65 + x * 0.85));
      c.lineTo(p[0] + f * x * 0.63, p[1] + f * y * 0.63);
      c.lineTo(p[0] - f * (x * 0.65 + y * 0.85), p[1] - f * (y * 0.65 - x * 0.85));
      c.globalAlpha = 0.94;
      c.strokeStyle = outline;
      c.lineWidth = 3.7 * ratio;
      c.stroke();
      c.strokeStyle = color;
      c.lineWidth = 1.9 * ratio;
      c.stroke();
    }
    c.restore();
  }
  function decorate(c, P, map) {
    if (simpleCut()) return drawNeedles(c, P, map);
    if (fine) return artCuts(c, P, map);
    const sel = selectedCut(),
      sm = M.width / ratio < 440 || M.height / ratio < 330;
    // Hidden pieces sit below all the visible seams, even at a crossing.
    if (!map) {
      c.setLineDash([2 * ratio, 4.8 * ratio]);
      for (let i = 0; i < seams.length; i++) {
        if (joined(i)) continue;
        const { k } = sideInfo(i),
          lit = k === sel;
        c.globalAlpha = lit ? 0.84 : (sel >= 0 ? 0.52 : 1) * mix(0.5, 0.11, ease(clamp(open * 5)));
        ink(c, seams[i].back, bright[k], lit ? 2 : 1.45);
      }
      c.setLineDash([]);
    }
    for (let i = 0; i < geo.sides.length; i++) {
      let l = geo.sides[i],
        { k, rev, name } = sideInfo(i),
        lit = sel === k;
      if (!map && joined(i)) continue;
      const col = bright[k];
      c.globalAlpha = sel < 0 || lit ? 1 : map ? 0.61 : 0.58;
      if (map) {
        stroke(c, P, l, outline, lit ? 7.5 : 5.9, false);
        stroke(c, P, l, col, lit ? 4.7 : 3.5, false);
      } else {
        ink(c, seams[i].front, outline, lit ? 6.7 : 4.8);
        ink(c, seams[i].front, col, lit ? 4.6 : 2.95);
      }
      const t = map ? 0.5 : rev ? 0.61 : 0.39,
        p = middle(P, i, t),
        v = middle(P, i, t - 0.012),
        u = middle(P, i, t + 0.012),
        d = rev ? -1 : 1;
      if (map || (vis(p) && vis(v) && vis(u) && hypot(u[0] - v[0], u[1] - v[1]) > 2 * ratio))
        arrow(c, p, [(u[0] - v[0]) * d, (u[1] - v[1]) * d], col, (lit ? 1.25 : 1) * (map ? 1 : 0.81));
      if (map) {
        let x = p[0] - M.width * 0.5,
          y = p[1] - M.height * 0.5,
          h = hypot(x, y) || 1;
        let offset = (sm ? 15.5 : 19) * ratio;
        c.fillStyle = colors[k];
        c.font = "italic bold " + (sm ? 19 : 23) * ratio + "px Georgia,serif";
        c.textBaseline = "middle";
        c.textAlign = "center";
        c.fillText(name, p[0] + (x / h) * offset, p[1] + (y / h) * offset);
      }
    }
    c.globalAlpha = 1;
    for (let l of geo.sides) {
      let p = at(P, l[0]);
      if (map || vis(p)) dot(c, p, map ? 3.5 : 4.2, "#162349", "#fff", 1.35);
      if (g && !map && open === 0) break;
    }
  }
  // The same small object is printed in both views, the index and the play control.
  // Shape and pigment depend on the work, never on whether the point is selected.
  function kind() {
    if (mode === "silk" || (mode === "art" && edition === 7)) return "light";
    if (mode === "foil" || mode === "score") return "gold";
    return "seal";
  }
  function pigment() {
    if (kind() === "gold") return art[7] ? "#946017" : "#ffe39a";
    if (kind() === "light") return art[7] ? "#a71a24" : "#ffecb8";
    return art[7] ? "#e9321c" : edition === 6 ? "#fff5ce" : "#ffc557";
  }
  function seedPalette(ui = false) {
    const light = ui ? edition !== 3 && edition !== 7 : !!art[7],
      type = kind();
    const warm = type === "gold",
      spark = type === "light";
    const print = edition === 4;
    let lit, shade;
    if (spark) {
      lit = light ? "#ff5026" : "#fffde3";
      shade = light ? "#ae1327" : "#ffbc37";
    } else if (warm) {
      lit = light ? "#efaa18" : "#fff4ac";
      shade = light ? "#884007" : "#f69a0e";
    } else if (light) {
      lit = print ? "#ffa699" : "#ff3919";
      shade = print ? "#670429" : "#a50d26";
    } else {
      lit = edition === 6 ? "#fffbdc" : "#ffea90";
      shade = edition === 6 ? "#ffbb26" : "#ff9921";
    }
    return { lit, shade, angle: spark ? -1.48 : warm ? -1.375 : -1.07 };
  }
  function drawSeed(c, p, scale, ui = false) {
    const { lit, shade, angle } = seedPalette(ui);
    c.save();
    c.translate(p[0], p[1]);
    c.scale(scale, scale);
    c.globalAlpha = 1;
    function disk(from, to, color) {
      c.beginPath();
      c.arc(0, 0, 5.5, from, to);
      c.closePath();
      c.fillStyle = color;
      c.fill();
    }
    disk(0, TAU, shade);
    disk(angle - PI, angle, lit);
    c.restore();
  }

  // Resolve the surface in a small supersampled tile. Reuse the projected
  // triangle bins, so moving the point needs neither a mesh redraw nor a GPU readback.
  const tileSize = 56,
    midTile = (tileSize - 1) / 2,
    unit = 18;
  const stamp = document.createElement("canvas");
  stamp.width = stamp.height = tileSize;
  const stampCtx = stamp.getContext("2d"),
    tile = stampCtx.createImageData(tileSize, tileSize);
  const localDepth = new Float32Array(tileSize * tileSize);
  let pointBins,
    surfaceNormals,
    stampPass = 0;
  function pointDepth(q, r) {
    const P = pos,
      F = geo.f,
      { bin, cols, rows, heads, link } = pointBins;
    const s = unit / r,
      half = (tileSize * 0.5) / s;
    const left = max(0, floor((q[0] - half) / bin)),
      right = min(cols - 1, floor((q[0] + half) / bin));
    const top = max(0, floor((q[1] - half) / bin)),
      bottom = min(rows - 1, floor((q[1] + half) / bin));
    const marks = array("stampMarks", F.length / 3, Uint32Array);
    if (++stampPass > 4294967295) {
      marks.fill(0);
      stampPass = 1;
    }
    localDepth.fill(-Infinity);
    for (let y = top; y <= bottom; y++)
      for (let x = left; x <= right; x++) {
        for (let e = heads[y * cols + x]; e >= 0; e = link[e + 1]) {
          const k = link[e];
          if (marks[k / 3] === stampPass) continue;
          marks[k / 3] = stampPass;
          const a = 3 * F[k],
            b = 3 * F[k + 1],
            c = 3 * F[k + 2];
          if (max(P[a + 2], P[b + 2], P[c + 2]) < q[2] - 1.6 * r) continue;
          const ax = (P[a] - q[0]) * s + midTile,
            ay = (P[a + 1] - q[1]) * s + midTile;
          const bx = (P[b] - q[0]) * s + midTile,
            by = (P[b + 1] - q[1]) * s + midTile;
          const cx = (P[c] - q[0]) * s + midTile,
            cy = (P[c + 1] - q[1]) * s + midTile;
          const l = max(0, Math.ceil(min(ax, bx, cx))),
            h = min(tileSize - 1, floor(max(ax, bx, cx)));
          const t = max(0, Math.ceil(min(ay, by, cy))),
            d = min(tileSize - 1, floor(max(ay, by, cy)));
          if (h < l || d < t) continue;
          const ux = bx - ax,
            uy = by - ay,
            vx = cx - ax,
            vy = cy - ay,
            det = ux * vy - uy * vx;
          if (abs(det) < 1e-9) continue;
          const az = (P[a + 2] - q[2]) / r,
            uz = (P[b + 2] - P[a + 2]) / r,
            vz = (P[c + 2] - P[a + 2]) / r;
          for (let j = t; j <= d; j++)
            for (let i = l; i <= h; i++) {
              const u = ((i - ax) * vy - (j - ay) * vx) / det,
                v = ((j - ay) * ux - (i - ax) * uy) / det;
              if (u >= -1e-6 && v >= -1e-6 && u + v <= 1.000001) {
                const index = j * tileSize + i;
                localDepth[index] = max(localDepth[index], az + u * uz + v * vz);
              }
            }
        }
      }
  }
  function drawMounted(c, v, q, scale) {
    const r = scale * 5.5;
    pointDepth(q, r);
    const n = val(surfaceNormals, v),
      len = hypot(...n);
    if (len < 1e-6) {
      n[0] = n[1] = 0;
      n[2] = 1;
    }
    const sign = (n[2] < 0 ? -1 : 1) / (len < 1e-6 ? 1 : len);
    const nx = n[0] * sign,
      ny = n[1] * sign,
      nz = n[2] * sign;
    // A shallow round lens sits in the tangent plane. Both sides of the
    // opened sheet are usable. Fade the offset to zero at grazing incidence.
    const lift = 0.09 * min(1, 3 * nz),
      h = 1 / (0.38 * 0.38) - 1,
      A = 1 + h * nz * nz;
    const { lit, shade, angle } = seedPalette(),
      sa = sin(angle),
      ca = cos(angle);
    const hi = parseInt(lit.slice(1), 16),
      lo = parseInt(shade.slice(1), 16);
    const red = lo >> 16,
      green = (lo >> 8) & 255,
      blue = lo & 255;
    const dr = (hi >> 16) - red,
      dg = ((hi >> 8) & 255) - green,
      db = (hi & 255) - blue;
    const pixels = tile.data;
    pixels.fill(0);
    let visible = 0;
    for (let j = 0, k = 0; j < tileSize; j++)
      for (let i = 0; i < tileSize; i++, k++) {
        const x = (i - midTile) / unit,
          y = (j - midTile) / unit,
          surfaceZ = localDepth[k],
          idx = k * 4;
        const dx = x - lift * nx,
          dy = y - lift * ny,
          p = nx * dx + ny * dy;
        // Intersect a viewing ray with |d|² + h (n·d)² = 1.
        const B = h * nz * p,
          D = B * B - A * (dx * dx + dy * dy + h * p * p - 1);
        if (D >= 0) {
          const dz = (sqrt(D) - B) / A;
          // Keep a single silhouette through occlusion. Only the opacity changes.
          const front = dz + lift * nz >= surfaceZ - 0.002;
          const height = p + nz * dz;
          const gx = dx + h * nx * height,
            gy = dy + h * ny * height,
            gz = dz + h * nz * height;
          const inv = 1 / sqrt(gx * gx + gy * gy + gz * gz);
          const lam = clamp(0.41 + (-0.3 * gx - 0.48 * gy + 0.47 * gz) * inv);
          const tone = clamp(0.5 + 3.6 * (sa * dx - ca * dy) + 0.28 * (lam - 0.75));
          const gain = 0.68 + 0.32 * lam,
            glint = max(0, (-0.26 * gx - 0.46 * gy + 0.849 * gz) * inv);
          const f = glint * glint,
            g = f * f,
            shine = 18 * g * g * g;
          pixels[idx] = (red + dr * tone) * gain + shine;
          pixels[idx + 1] = (green + dg * tone) * gain + shine;
          pixels[idx + 2] = (blue + db * tone) * gain + shine;
          pixels[idx + 3] = front ? 255 : art[7] ? 101 : 111;
          if (front) visible++;
          continue;
        }
        // Contact shade is restricted to nearby material, never the background
        // or a sheet passing in front of the point.
        if (abs(surfaceZ) > 1.55) continue;
        const off = x * nx + y * ny + surfaceZ * nz;
        if (abs(off) > 0.28) continue;
        const dist = (x - 0.105) ** 2 + (y - 0.17) ** 2 + surfaceZ * surfaceZ;
        if (dist < 1.94) {
          pixels[idx] = 26;
          pixels[idx + 1] = 11;
          pixels[idx + 2] = 21;
          pixels[idx + 3] = 100 * ease(clamp((1.94 - dist) / 1.26)) * (1 - abs(off) / 0.28);
        }
      }
    const size = (tileSize * r) / unit;
    stampCtx.putImageData(tile, 0, 0);
    c.save();
    c.globalAlpha = 1;
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "high";
    c.drawImage(stamp, q[0] - size / 2, q[1] - size / 2, size, size);
    c.restore();
    return visible > 4;
  }
  function playToken() {
    const c = $("playToken")?.getContext("2d");
    if (!c) return;
    c.clearRect(0, 0, 54, 54);
    drawSeed(c, [27, 27], 2.63, true);
  }
  const visiblePoints = [];
  function drawPoint(c, P, map, canvas) {
    if (!map) visiblePoints.length = 0;
    const pts = copies(point),
      held = !!drag && (drag.point || drag.c === M);
    const size =
      (min(canvas.width, canvas.height) / ratio < 410 ? 0.97 : 1.06) *
      (pts.length > 2 ? 0.84 : 1) *
      (held ? 1.23 : 1);
    const prior = [];
    c.save();
    c.lineCap = "round";
    const len = min(trail.length, 31);
    if (walk || held) {
      let prev;
      for (let j = 0; j < len; j++) {
        const q = val(P, trail[trail.length - len + j]),
          t = (j + 1) / len;
        if (!map && !vis(q)) {
          prev = null;
          continue;
        }
        if (prev && hypot(q[0] - prev[0], q[1] - prev[1]) < canvas.height * 0.12) {
          c.strokeStyle = pigment();
          c.lineWidth = (0.42 + 0.92 * t) * ratio;
          c.globalAlpha = t * t * 0.81;
          c.beginPath();
          c.moveTo(prev[0], prev[1]);
          c.lineTo(q[0], q[1]);
          c.stroke();
        }
        prev = q;
      }
    }
    for (const v of pts) {
      const q = val(P, v);
      if (
        !map &&
        prior.some((r) => hypot(q[0] - r[0], q[1] - r[1]) < ratio * 0.75 && abs(q[2] - r[2]) < 0.1 * ratio)
      )
        continue;
      prior.push(q);
      if (map) drawSeed(c, q, ratio * size);
      else if (drawMounted(c, v, q, ratio * size)) {
        visiblePoints.push(q);
      }
    }
    c.restore();
  }
  function hitPoint(P, x, y, touch) {
    // The net always moves the point. On the surface leave room to rotate beside it.
    const radius = P === flat ? (touch ? 24 : 16) : touch ? 17 : 10;
    let r = radius * ratio,
      hit = null;
    // Even a partially visible point can be picked when its centre is occluded.
    const targets = P === flat ? copies(point).map((v) => val(P, v)) : visiblePoints;
    for (const q of targets) {
      const d = hypot(q[0] - x, q[1] - y);
      if (d < r) {
        hit = q;
        r = d;
      }
    }
    return hit;
  }

  function draw() {
    const count = String(copies(point).length);
    if (root.dataset.copies !== count) root.dataset.copies = count;
    if (refresh) {
      mapBase();
      refresh = false;
    }
    if (dirty && zoomed !== "map") {
      project();
      dirty = false;
    } else if (zoomed === "map") dirty = false;
    for (const [canvas, P, bg] of [
      [S, pos, skin],
      [M, flat, paper],
    ]) {
      let c = canvas.getContext("2d"),
        map = canvas === M;
      if (map && zoomed === "solid") continue;
      if (!map && zoomed === "map") continue;
      if (map) {
        const key = selectedCut();
        if (
          !(mode === "silk" && !noMotion && (walk || anim || panel?.open !== open)) &&
          panel &&
          panel.key === key &&
          panel.point === point &&
          panel.drag === drag &&
          panel.walk === walk &&
          panel.count === trail.length
        )
          continue;
        panel = { key, point, count: trail.length, open, drag, walk };
      }
      c.clearRect(0, 0, canvas.width, canvas.height);
      if (map && mode === "silk" && selectedCut() < 0) silkMap(c);
      else {
        if (map || !hardware) c.drawImage(bg, 0, 0);
        decorate(c, P, map);
      }
      pairDirection(c, P, map);
      drawPoint(c, P, map, canvas);
    }
  }
  const icon = (play) =>
    '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="' +
    (play ? "M3 1L15 8 3 15Z" : "M3 2h3.5v12H3zM9.5 2H13v12H9.5z") +
    '"/></svg>';
  function ui() {
    $("fold").innerHTML = anim
      ? icon(false) + "一時停止"
      : icon(true) +
        (pausedTarget === 0
          ? "続きをたたむ"
          : open === 1
            ? "折りたたむ"
            : open > 0
              ? "続きをひらく"
              : "切りひらく");
    if ($("walk").dataset.state !== String(walk)) {
      $("walk").dataset.state = String(walk);
      $("walk").innerHTML =
        '<canvas id="playToken" width="54" height="54" aria-hidden="true"></canvas>' +
        (walk ? "点を止める" : "点を動かす") +
        icon(!walk);
      playToken();
    }
    $("walk").setAttribute("aria-pressed", String(!!walk));
    $("cur").textContent =
      open === 1 ? "展開図" : open === 0 && !anim ? (g < 2 ? names[g] : "曲面") : "展開中";
    if (sequential) {
      stepUI();
      return;
    }
    let n = copies(point).length;
    let txt =
      anim?.to === 1
        ? !g
          ? "両端の極を残して、一本の切り口をひらきます。"
          : g === 1
            ? "うきわを輪切りにすると筒に、筒を縦に切ると一枚の正方形になります。"
            : "取っ手を切りひらいて、一枚の" + shapes[g] + "にしていきます。"
        : walk && n === 2
          ? "切り口に着きました。もう一方の辺から、同じ点が動き出します。"
          : n > 2
            ? "すべての角は、曲面の上で同じ一点に集まります。"
            : n === 2
              ? "対になる二辺の点は、閉じると一つに重なります。"
              : !g
                ? "両端の極を残して、一本の切り口をひらきます。"
                : "曲面と展開図で、点の動きを見比べてみましょう。";
    if ($("note").textContent !== txt) $("note").textContent = txt;
  }
  function setOpen(x) {
    open = clamp(x);
    R.value = round(open * (sequential ? totalPairs() * 200 : 1000));
    R.style.setProperty("--fill", open * 100 + "%");
    dirty = true;
  }
  // Only the automatic view follows the fold. A manual view is absolute
  // and survives scrubbing, replay, and switching between folding modes.
  function currentView() {
    if (manualView) return manualView;
    const weight = sequential ? ease(clamp(stage / (g >= 2 ? 1.1 : totalPairs()))) : 1 - open;
    const roll = [0, -0.22, -0.16, -0.17, -0.2][g] / 2,
      tilt = [0.15, 0.71, 0.63, 0.54, 0.47][g],
      tilted = rotateView([cos(roll), 0, 0, sin(roll)], 0, -tilt),
      home = g ? tilted : rotateView(tilted, -0.43, 0);
    return blendView([1, 0, 0, 0], home, weight);
  }
  function choose(k) {
    last = performance.now();
    g = k;
    app.dataset.g = k;
    resize();
    geo = makeGenus(k, source[k]);
    cornerIds = k >= 3 ? cornerClasses(geo.sides) : null;
    pos = new Float32Array(geo.n * 3);
    flat = new Float32Array(pos.length);
    geo.uv = new Float32Array(pos.length);
    geo.at(1, geo.uv);
    manualView = null;
    stage = 0;
    walk = !noMotion;
    opening = noMotion || sequential ? null : 1.7;
    anim = pausedTarget = null;
    sliding = false;
    hover = active = -1;
    trail = [];
    clock = 0;
    journey = 0;
    drag = null;
    setOpen(0);
    root.dataset.genus = k;
    $("poly").textContent = shapes[k];
    $("explain").textContent = g
      ? "いま選んでいる曲面には穴が" +
        g +
        "つあります。切り口となる" +
        2 * g +
        "本の輪は、すべて同じ一点を通ります。その点を切り離すと、" +
        shapes[g] +
        "の" +
        4 * g +
        "個の角に分かれます。「一斉に」で角に点を置き、曲面をひらくと、その様子を追えます。"
      : "穴がない球面では、北極から南極までを切りました。一本の切り口が二本の弧になり、北極と南極はそれぞれ一つずつ残ります。このように二辺で囲まれた形を二角形と呼びます。";
    for (let [i, b] of [...root.querySelectorAll(".nums button")].entries())
      b.setAttribute("aria-pressed", i === g);
    mapBase();
    refresh = false;
    project();
    dirty = false;
    point = home();
    if (sequential) {
      R.style.setProperty("--interval", 100 / totalPairs() + "%");
      R.max = String(totalPairs() * 200);
      initSequence(true);
    } else {
      ui();
      draw();
    }
  }
  function home() {
    let best = 1e9,
      p;
    for (let i = 0; i < geo.f.length; i += 3) {
      let v = { a: geo.f[i], b: geo.f[i + 1], c: geo.f[i + 2], u: 0.33, v: 0.33 },
        q = val(pos, v);
      if (!vis(q)) continue;
      let e = hypot(q[0] - S.width * (g === 2 ? 0.69 : 0.56), q[1] - S.height * (g === 2 ? 0.61 : 0.72));
      if (e < best) {
        best = e;
        p = v;
      }
    }
    return p || findTri(flat, M.width / 2, M.height / 2);
  }
  function follow(p, keep = false) {
    if (!p) return;
    if (!keep) trail = [];
    else {
      trail.push(point);
      if (trail.length > 56) trail.shift();
    }
    point = p;
    active = p.i == null || copies(p).length > 2 ? -1 : sideInfo(p.i).k;
  }
  let journey = 0;
  function plan() {
    const start = val(flat, point),
      n = geo.sides.length;
    let i = g ? (1 + journey * (g === 1 ? 1 : 3)) % n : journey % 2;
    if (point.i === i) i = (i + 1) % n;
    let l = geo.sides[i],
      f = (0.44 + 0.16 * Math.sin(2.8 * journey + 0.4)) * (l.length - 1),
      end = onEdge(i, floor(f), f % 1);
    const dest = val(flat, end),
      cx = M.width * 0.5,
      cy = M.height * 0.5;
    const base = new Float32Array(pos.length);
    geo.at(0, base);
    const nodes = [point],
      lengths = [0];
    let dist = 0,
      prev = val(base, point),
      prev2 = start;
    for (let j = 1; j <= 112; j++) {
      let t = j / 112,
        u = 1 - t,
        x = u * u * start[0] + 2 * u * t * cx + t * t * dest[0],
        y = u * u * start[1] + 2 * u * t * cy + t * t * dest[1];
      let p = j === 112 ? end : findTri(flat, x, y);
      if (!p) continue;
      let next = val(base, p);
      dist +=
        hypot(next[0] - prev[0], next[1] - prev[1], next[2] - prev[2]) +
        (3 * hypot(x - prev2[0], y - prev2[1])) / M.height;
      nodes.push(p);
      lengths.push(dist);
      prev = next;
      prev2 = [x, y];
    }
    return { nodes, lengths, dist, end, time: clamp(dist * 1.11, 3.6, 8.7), hold: false };
  }
  function travel(dt) {
    if (!route || clock === 0) route = plan();
    let { nodes, lengths, dist, time, end } = route;
    clock += dt;
    if (clock >= time) {
      if (!route.hold) {
        follow(end, true);
        route.hold = true;
        ui();
      }
      if (clock > time + 1.25) {
        point = copies(end)[1];
        journey++;
        clock = 0;
        active = -1;
        trail = [];
      }
      return;
    }
    let k = clock / time,
      q = dist * (0.54 * k + 0.46 * ease(k)),
      j = 1;
    while (lengths[j] < q && j < lengths.length - 1) j++;
    let a = val(flat, nodes[j - 1]),
      b = val(flat, nodes[j]),
      p = lerp(a, b, (q - lengths[j - 1]) / (lengths[j] - lengths[j - 1] || 1));
    follow(findTri(flat, p[0], p[1]) || nodes[j], true);
    if (nodes[j - 1].i != null && $("note").textContent.includes("切り口に着き")) ui();
  }
  function motion(target, seconds = 3.65, keepWalk = false) {
    pausedTarget = opening = null;
    if (walk && !keepWalk) {
      walk = false;
      trail = [];
    }
    if (target === open) {
      anim = null;
      ui();
      draw();
      return;
    }
    anim = {
      from: open,
      to: target,
      began: performance.now(),
      duration: noMotion ? 0.28 : max(0.42, abs(target - open) * seconds),
    };
    ui();
  }
  let last = 0,
    route = null,
    sliding = false,
    pausedTarget = null,
    // Seconds left before the closed surface opens by itself. Any touch cancels it.
    opening = null,
    onScreen = false;
  function tick(t) {
    tickId = requestAnimationFrame(tick);
    if (inspecting || document.hidden) return;
    const dt = min(anim?.steps ? 0.4 : 0.12, max(0, (t - last) / 1000));
    if (!dirty && !refresh && !anim && (!walk || dt < 0.015)) return;
    last = t;
    let change = dirty || refresh;
    if (walk && !anim && !drag) phase = (phase + dt * 0.201) % 1;
    if (anim?.steps) {
      change = runStage(dt) || change;
    } else if (anim) {
      const a = anim;
      let k = ease(clamp((t - a.began) / (1000 * a.duration)));
      setOpen(mix(a.from, a.to, k));
      change = true;
      if (k === 1) {
        setOpen(a.to);
        anim = null;
        ui();
      }
    }
    if (opening !== null && walk && !anim && !drag && onScreen && zoomed !== "map") {
      opening -= dt;
      // The travelling point waits on the surface and moves on once it is flat.
      if (opening <= 0) motion(1, 5.6, true);
    }
    if (walk && !drag && !anim) {
      travel(dt);
      change = true;
    }
    if (change) draw();
  }
  function selectMap(x, y, keep) {
    let { best, p } = nearest(flat, x, y);
    if (p) {
      let l = geo.sides[p.i],
        u = at(flat, l[0]),
        v = at(flat, l[l.length - 1]);
      const snap = (drag?.touch ? 16 : 12) * ratio;
      if (hypot(x - u[0], y - u[1]) < snap) p = onEdge(p.i, 0, 0);
      else if (hypot(x - v[0], y - v[1]) < snap) p = onEdge(p.i, l.length - 2, 1);
      else if (best > snap * 0.75) p = findTri(flat, x, y) || p;
    }
    follow(p, keep);
    ui();
    draw();
  }
  function pick3(x, y, keep) {
    if (sequential) guide = false;
    let { best, p } = nearest(pos, x, y, true);
    let q = best < ratio * 8 ? p : findTri(pos, x, y, true);
    if (q) {
      if (q.i != null) {
        let l = geo.sides[q.i],
          a = at(pos, l[0]),
          b = at(pos, l[l.length - 1]);
        if (hypot(x - a[0], y - a[1]) < ratio * 9) q = onEdge(q.i, 0, 0);
        else if (hypot(x - b[0], y - b[1]) < ratio * 9) q = onEdge(q.i, l.length - 2, 1);
      }
      follow(q, keep);
      ui();
      draw();
    }
  }
  // Keep the fallback local to touches that began on the canvas. A swipe
  // starting in the caption or margins must still scroll the document.
  S.addEventListener(
    "touchmove",
    (e) => {
      if (e.cancelable) e.preventDefault();
    },
    { passive: false, signal: events.signal },
  );
  for (const c of [S, M]) {
    let coords = (e) => {
      let b = c.getBoundingClientRect();
      return [(e.clientX - b.left) * ratio, (e.clientY - b.top) * ratio];
    };
    c.onpointerdown = (e) => {
      if (drag || !e.isPrimary || e.button !== 0) return;
      e.preventDefault();
      if (e.pointerType !== "touch") c.focus({ preventScroll: true });
      let [x, y] = coords(e);
      c.setPointerCapture(e.pointerId);
      const touch = e.pointerType !== "mouse",
        hit = hitPoint(c === M ? flat : pos, x, y, touch);
      drag = {
        c,
        x: e.clientX,
        y: e.clientY,
        gain: clamp(2.5 / min(c.clientWidth, c.clientHeight), 0.008, 0.015),
        id: e.pointerId,
        touch,
        moved: false,
        point: !!hit,
        ox: hit ? hit[0] - x : 0,
        oy: hit ? hit[1] - y : 0,
      };
      hover = -1;
      if (sequential) {
        pauseSequence();
        if (c === M || hit) guide = false;
      }
      walk = false;
      trail = [];
      if (c === M && !hit) selectMap(x, y, false);
      else {
        if (c === S) {
          if (anim) pausedTarget = anim.to;
          anim = null;
        }
        ui();
        draw();
      }
    };
    function movePointer(e) {
      let [x, y] = coords(e);
      if (!drag) {
        if (e.pointerType !== "mouse") return;
        c.style.cursor = hitPoint(c === M ? flat : pos, x, y, false)
          ? "grab"
          : c === M
            ? "crosshair"
            : "grab";
        let { p, best } = nearest(c === M ? flat : pos, x, y, c === S),
          a = p && best < ratio * 11 ? sideInfo(p.i).k : -1;
        if (a !== hover) {
          hover = a;
          draw();
        }
        return;
      }
      if (e.pointerId !== drag.id || drag.c !== c) return;
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y;
      if (!drag.moved && hypot(dx, dy) < (drag.touch ? 5 : 3)) return;
      drag.moved = true;
      drag.x = e.clientX;
      drag.y = e.clientY;
      if (c === M) selectMap(x + drag.ox, y + drag.oy, true);
      else if (drag.point) {
        walk = false;
        pick3(x + drag.ox, y + drag.oy, true);
      } else {
        manualView = rotateView(currentView(), dx * drag.gain, dy * drag.gain);
        dirty = true;
      }
    }
    c.onpointermove = movePointer;
    c.onpointerleave = () => {
      hover = -1;
      draw();
    };
    c.onlostpointercapture =
      c.onpointerup =
      c.onpointercancel =
        (e) => {
          if (!drag || drag.id !== e.pointerId || drag.c !== c) return;
          if (e.type === "pointerup" && (drag.x !== e.clientX || drag.y !== e.clientY)) movePointer(e);
          if (!drag.moved && !drag.point && c === S && e.type === "pointerup") {
            walk = false;
            pick3(...coords(e), false);
          }
          drag = null;
          trail = [];
          if (!hardware && fast) dirty = true;
          ui();
          draw();
        };
    c.onkeydown = (e) => {
      const a = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
      if (!a && e.key !== "Enter") return;
      e.preventDefault();
      if (sequential) {
        pauseSequence();
        if (c === M) guide = false;
      }
      if (c === S) {
        if (anim) pausedTarget = anim.to;
        manualView = a ? rotateView(currentView(), a[0] * 0.18, a[1] * 0.18) : null;
        dirty = true;
        anim = null;
      } else {
        walk = false;
        if (a) {
          let q = val(flat, point);
          selectMap(q[0] + a[0] * ratio * 12, q[1] + a[1] * ratio * 12, true);
        } else {
          let i = ((point.i ?? -1) + 1) % geo.sides.length;
          follow(onEdge(i, floor((geo.sides[i].length - 1) / 2), 0));
        }
      }
      ui();
      draw();
    };
  }
  for (let i = 0; i < 5; i++) {
    let b = document.createElement("button");
    b.textContent = i;
    b.setAttribute("aria-label", "種数 " + i);
    b.onclick = () => choose(i);
    root.querySelector(".nums").append(b);
  }
  $("pairMode").onclick = () => arrangement(true);
  $("allMode").onclick = () => arrangement(false);
  $("backPair").onclick = () => advancePair(-1);
  $("nextPair").onclick = () => advancePair(1);
  $("fold").onclick = () => {
    if (sequential) {
      if (anim) {
        pauseSequence();
        draw();
      } else if (resumeStep !== null) stepTo(resumeStep);
      else {
        if (walk) {
          guide = true;
          guideKey = -1;
        }
        const goal = stage === totalPairs() ? 0 : stage === 0 || way > 0 ? totalPairs() : 0;
        stepTo(goal, noMotion ? 0 : 0.35);
      }
      return;
    }
    if (anim) {
      pausedTarget = anim.to;
      anim = null;
      walk = false;
      dirty = true;
      ui();
      draw();
    } else motion(pausedTarget ?? (open === 1 ? 0 : 1));
  };
  $("close").onclick = () => (sequential ? stepTo(totalPairs()) : motion(0));
  $("open").onclick = () => (sequential ? stepTo(0) : motion(1));
  $("walk").onclick = () => {
    if (sequential) {
      pauseSequence();
      guide = false;
    } else if (anim) {
      pausedTarget = anim.to;
      anim = null;
      dirty = true;
    }
    walk = !walk;
    clock = 0;
    if (walk) {
      active = -1;
      trail = [];
      journey = 0;
      last = performance.now();
    }
    ui();
    draw();
  };
  $("reset").onclick = () => choose(g);
  R.onpointerdown = () => {
    sliding = true;
  };
  R.onpointerup =
    R.onpointercancel =
    R.onchange =
      () => {
        sliding = false;
        if (!hardware && fast) dirty = true;
      };
  R.oninput = () => {
    walk = false;
    anim = pausedTarget = null;
    if (sequential) {
      resumeStep = null;
      hover = -1;
      const p = totalPairs() - +R.value / 200;
      if (p !== stage) way = p < stage ? -1 : 1;
      stageAt(sliding && abs(round(p) - p) < 0.042 ? round(p) : p);
      ui();
      return;
    }
    setOpen(+R.value / 1000);
    ui();
  };
  let zoomed = "";
  const app = root.querySelector(".sheet");
  const expandPath = "M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5";
  const shrinkPath = "M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5";
  function focusView(id) {
    zoomed = id;
    app.dataset.show = id;
    if (id === "map" && anim) {
      if (sequential) pauseSequence();
      else {
        pausedTarget = anim.to;
        anim = null;
        ui();
      }
    }
    app.classList.toggle("enlarged", !!id);
    for (const z of root.querySelectorAll(".zoom")) {
      const on = id === z.dataset.view;
      z.closest(".figure").classList.toggle("focus", on);
      z.setAttribute("aria-pressed", String(on));
      z.setAttribute(
        "aria-label",
        on ? "二つの図に戻す" : (z.dataset.view === "map" ? "展開図" : "曲面") + "を拡大",
      );
      z.querySelector("path").setAttribute("d", on ? shrinkPath : expandPath);
    }
    hover = -1;
    drag = null;
    resize();
    draw();
  }
  for (const z of root.querySelectorAll(".zoom")) z.onclick = () => focusView(zoomed ? "" : z.dataset.view);
  root.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape" && zoomed && !inspecting) focusView("");
    },
    { signal: events.signal },
  );
  const cutButtons = [...root.querySelectorAll("[data-cut]")];
  function switchCuts(next) {
    if (mode === next) return;
    mode = next;
    fine = mode !== "study";
    if (mode !== "silk") proofLayer.width = proofLayer.height = 1;
    cutButtons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.cut === mode)));
    dirty = refresh = true;
    panel = null;
    playToken();
    draw();
  }
  cutButtons.forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.cut === mode));
    b.onclick = () => {
      switchCuts(b.dataset.cut);
      $("cutDialog").close();
    };
  });
  const swatches = [...root.querySelectorAll("[data-art]")];
  function present(i) {
    if (!editions.includes(i)) return;
    if (edition !== i) material(i);
    const style = root.style;
    root.dataset.artwork = { 1: "porcelain", 4: "division", 9: "ink" }[edition];
    for (const [k, x] of Object.entries({
      paper: art[2],
      ink: art[3],
      blue: art[4],
      sub: art[3] + "c4",
      hair: art[3] + "38",
    }))
      style.setProperty("--" + k, x);
    for (const button of swatches)
      button.setAttribute("aria-pressed", String(+button.dataset.art === edition));
    playToken();
    dirty = refresh = true;
    panel = null;
  }
  function selectArt(i) {
    if (!editions.includes(i) || i === edition) return;
    present(i);
    draw();
  }
  for (const b of swatches) {
    const i = +b.dataset.art,
      c = b.querySelector("canvas").getContext("2d");
    c.drawImage(printPlate(i, 224), 0, 0, 112, 112);
    if (i === 1) {
      const shade = c.createRadialGradient(35, 20, 12, 50, 52, 67);
      shade.addColorStop(0, "#fff");
      shade.addColorStop(0.64, "#f9f9f5");
      shade.addColorStop(1, "#9a9a96");
      c.fillStyle = shade;
      c.fillRect(0, 0, 112, 112);
    }
    b.onclick = () => selectArt(i);
  }
  let frozenAt = null;
  function freezeClock() {
    if (inspecting || document.hidden) {
      if (frozenAt === null) frozenAt = performance.now();
    } else if (frozenAt !== null) {
      last = performance.now();
      if (anim && !anim.steps) anim.began += last - frozenAt;
      frozenAt = null;
      dirty = true;
    }
  }
  document.addEventListener("visibilitychange", freezeClock, { signal: events.signal });
  for (const [trigger, id] of [
    ["info", "read"],
    ["cutMenu", "cutDialog"],
  ]) {
    const box = $(id);
    $(trigger).onclick = () => {
      inspecting = true;
      freezeClock();
      box.showModal();
      box.scrollTop = 0;
      if (id === "cutDialog") box.querySelector("[aria-pressed=true]")?.focus();
    };
    $(id + "Close").onclick = () => box.close();
    box.addEventListener("close", () => {
      inspecting = false;
      freezeClock();
    });
    box.addEventListener("click", (e) => {
      if (e.target !== box) return;
      const r = box.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) box.close();
    });
  }
  root.addEventListener(
    "keydown",
    (e) => {
      if (e.metaKey || e.altKey || e.ctrlKey || inspecting || [S, M, R].includes(e.target)) return;
      if (/^[1-3]$/.test(e.key)) selectArt(editions[Number(e.key) - 1]);
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        const dir = e.key === "ArrowLeft" ? -1 : 1;
        if (e.target?.dataset?.art) {
          const next = swatches[(swatches.indexOf(e.target) + dir + 3) % 3];
          e.preventDefault();
          next.focus();
          next.click();
        } else if (sequential) {
          e.preventDefault();
          advancePair(dir);
        }
      }
    },
    { signal: events.signal },
  );
  for (const type of ["pointerdown", "keydown"])
    app.addEventListener(
      type,
      (e) => {
        if (e.key !== "Tab" && !e.target.closest(".palette")) opening = null;
      },
      { capture: true, signal: events.signal },
    );
  present(edition);
  choose(1);
  const sight = new IntersectionObserver(([entry]) => (onScreen = entry.isIntersecting), { threshold: 0.7 });
  sight.observe(S);
  const ro = new ResizeObserver(resize);
  ro.observe(S);
  ro.observe(M);
  tickId = requestAnimationFrame(tick);

  root.dataset.ready = "true";
  return {
    destroy() {
      cancelAnimationFrame(tickId);
      ro.disconnect();
      sight.disconnect();
      events.abort();
      root.replaceChildren();
      for (const key of ["genus", "ready", "copies", "artwork"]) delete root.dataset[key];
      for (const key of ["paper", "ink", "blue", "sub", "hair"]) root.style.removeProperty("--" + key);
    },
  };
}

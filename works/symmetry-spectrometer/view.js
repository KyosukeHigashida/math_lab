import {
  types,
  act,
  project,
  decompose,
  sum,
  mirrorParts,
  editComponent,
} from "./model.js";
const labels = {
  A1: "動かない成分",
  A2: "鏡だけで符号反転",
  B1: "軸方向の交代",
  B2: "対角方向の交代",
  E: "二次元型",
};
export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController();
  let source = [1, 0, -0.5, 0, 0.5, 0, 0, 0, 0],
    parts = decompose(source),
    stage = 0,
    brush = 1,
    enabled = new Set(types),
    disposed = false,
    queue = Promise.resolve(),
    painting = false,
    last = "";
  root.innerHTML = `<div class="toolbar"><span>筆</span><button data-brush="1" aria-pressed="true">正の濃度</button><button data-brush="-1">負の濃度</button><button data-brush="0">消す</button><button data-clear>白紙にする</button><button data-reset>リセット</button></div><div class="panels" data-main></div><div class="toolbar"><button data-next>鏡の偶奇に分ける</button><button data-rotate>全体を四分の一回転</button><button data-reflect>全体を鏡に映す</button></div><div class="stage"><div data-components class="components"></div></div><div class="status" aria-live="polite"></div><p class="note">青緑は正、赤茶は負、白は零。同じ濃度は全パネルで同じ色です。セルを押す／なぞると描けます。キーボードでもセルを選べます。</p><details><summary>操作のあとで：対称性を分ける</summary><p>各カードは回転と鏡映で自分の空間の中を動きます。二次元型は一本の固有ベクトルではなく、ここでは二つの同型な既約表現を含む四次元の等型成分です。零のカードも、欠落ではなくこの格子の表現の性質です。</p><p data-tex="P_\\chi=\\frac{d_\\chi}{8}\\sum_{g\\in D_4}\\chi(g^{-1})\\rho(g)"></p><p data-tex="\\dim(A_1,A_2,B_1,B_2,E)=(3,0,1,1,4)"></p><p>成分カードへの描画は、選んだセルへの筆をその成分へ射影して加えます。筆の影響が他のセルにも現れることを観察してください。表示の色は絶対値一で飽和し、それ以上は数値で区別します。</p></details>`;
  function color(v) {
    const c = v >= 0 ? [43, 111, 103] : [177, 84, 57],
      a = Math.min(1, Math.abs(v));
    return `rgb(${c.map((x) => Math.round(250 + (x - 250) * a)).join(",")})`;
  }
  function grid(v, target, editable) {
    return `<div class="pixels" role="group" aria-label="${target === "source" ? "原画" : target === "result" ? "再合成" : target}の格子">${v.map((x, i) => `<button class="pixel" style="background:${color(x)};color:${Math.abs(x) > 0.65 ? "#fff" : "#243e35"}" data-cell="${target},${i}" aria-label="${target} 行${Math.floor(i / 3) + 1} 列${(i % 3) + 1} 濃度${x}" ${!editable ? "disabled" : ""}><span data-tex="${Math.abs(x) < 1e-10 ? "0" : +x.toFixed(3)}"></span></button>`).join("")}</div>`;
  }
  function draw() {
    if (disposed) return;
    const focus = document.activeElement?.dataset.cell,
      result = sum(types.filter((t) => enabled.has(t)).map((t) => parts[t]));
    root.querySelector("[data-main]").innerHTML =
      `<section class="panel"><h3>原画：ここに描く</h3>${grid(source, "source", true)}</section><section class="panel"><h3>再合成：抜いた成分を比べる</h3>${grid(result, "result", false)}</section>`;
    let content = "";
    if (stage === 1) {
      const p = mirrorParts(source);
      content = `<section class="panel"><h3>鏡の偶成分</h3>${grid(p.even, "even", false)}</section><section class="panel"><h3>鏡の奇成分</h3>${grid(p.odd, "odd", false)}</section>`;
    }
    if (stage === 2)
      content = types
        .map(
          (t) =>
            `<section class="panel"><h3><span data-tex="${t[0]}${t.length > 1 ? "_" + t[1] : ""}"></span> · ${labels[t]}</h3>${grid(parts[t], t, t !== "A2")}<button data-toggle="${t}" aria-pressed="${enabled.has(t)}">${enabled.has(t) ? "取り外す" : "戻す"}</button><p class="legend">${t === "A2" ? "この格子では零成分。" : t === "E" ? "四次元：二次元既約型が二組。" : "セルへの筆をこの成分に射影。"}</p></section>`,
        )
        .join("");
    root.querySelector("[data-components]").innerHTML = content;
    const error = Math.max(...source.map((x, i) => Math.abs(x - result[i])));
    root.dataset.error = error.toFixed(8);
    root.dataset.stage = stage;
    root.querySelector(".status").textContent =
      stage === 0
        ? "まず非対称な絵を描いて、回転や鏡映で比べてみよう。"
        : `原画と再合成の最大差：${+error.toFixed(6)}。${enabled.size === 5 ? "すべて戻すと同じ絵になります。" : "外したカードの模様だけが失われます。"}`;
    const next = root.querySelector("[data-next]");
    next.disabled = stage === 2;
    next.textContent =
      stage === 0
        ? "鏡の偶奇に分ける"
        : stage === 1
          ? "回転も含めて分解する"
          : "全成分を表示中";
    root
      .querySelectorAll("[data-brush]")
      .forEach((b) =>
        b.setAttribute("aria-pressed", String(+b.dataset.brush === brush)),
      );
    if (focus) root.querySelector(`[data-cell="${focus}"]`)?.focus();
    queue = queue.then(() => (disposed ? undefined : math.render(root)));
  }
  function paint(cell) {
    const [target, index] = cell.split(","),
      i = +index;
    if (target === "source") {
      source = [...source];
      source[i] = brush;
      parts = decompose(source);
    } else if (types.includes(target) && target !== "A2") {
      const e = Array(9).fill(0);
      e[i] = 1;
      const diagonal = project(e, target)[i];
      parts = editComponent(
        parts,
        target,
        i,
        brush === 0 ? -parts[target][i] / diagonal : brush * 0.25,
      );
      source = sum(types.map((t) => parts[t]));
    } else return;
    draw();
  }
  root.addEventListener(
    "pointerdown",
    (e) => {
      const b = e.target.closest("[data-cell]");
      if (!b || b.disabled) return;
      painting = true;
      root.setPointerCapture(e.pointerId);
      last = b.dataset.cell;
      paint(last);
      e.preventDefault();
    },
    { signal: events.signal },
  );
  root.addEventListener(
    "pointermove",
    (e) => {
      if (!painting) return;
      const b = document
        .elementFromPoint(e.clientX, e.clientY)
        ?.closest("[data-cell]");
      if (b && root.contains(b) && !b.disabled && b.dataset.cell !== last) {
        last = b.dataset.cell;
        paint(last);
      }
    },
    { signal: events.signal },
  );
  window.addEventListener(
    "pointerup",
    () => {
      painting = false;
      last = "";
    },
    { signal: events.signal },
  );
  window.addEventListener(
    "pointercancel",
    () => {
      painting = false;
    },
    { signal: events.signal },
  );
  root.addEventListener(
    "click",
    (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.cell) {
        if (e.detail === 0) paint(b.dataset.cell);
        return;
      }
      if (b.dataset.brush !== undefined) brush = +b.dataset.brush;
      else if (b.hasAttribute("data-next")) stage = Math.min(2, stage + 1);
      else if (b.dataset.toggle) {
        enabled.has(b.dataset.toggle)
          ? enabled.delete(b.dataset.toggle)
          : enabled.add(b.dataset.toggle);
      } else if (
        b.hasAttribute("data-rotate") ||
        b.hasAttribute("data-reflect")
      ) {
        const g = {
          k: b.hasAttribute("data-rotate") ? 1 : 0,
          s: b.hasAttribute("data-reflect"),
        };
        source = act(source, g);
        parts = Object.fromEntries(types.map((t) => [t, act(parts[t], g)]));
      } else if (b.hasAttribute("data-clear")) {
        source = Array(9).fill(0);
        parts = decompose(source);
      } else if (b.hasAttribute("data-reset")) {
        source = [1, 0, -0.5, 0, 0.5, 0, 0, 0, 0];
        parts = decompose(source);
        stage = 0;
        enabled = new Set(types);
        brush = 1;
      } else return;
      draw();
    },
    { signal: events.signal },
  );
  draw();
  await queue;
  root.dataset.ready = "true";
  return {
    destroy() {
      disposed = true;
      events.abort();
      root.replaceChildren();
      delete root.dataset.ready;
    },
  };
}

import { initial, mod, turn, defects, analyze } from "./model.js";
const colors = ["#ca955a", "#568c83", "#7f79b4"];
export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController();
  let s = initial(),
    gauge = false,
    cycle = 0,
    walk = 0,
    revealed = false,
    prediction = null,
    disposed = false,
    queue = Promise.resolve();
  root.innerHTML = `<div class="toolbar"><button data-preset="tree">木から始める</button><button data-close>輪を閉じる</button><button data-preset="triangle">三角形</button><button data-preset="double">二つの閉路</button><button data-preset="disconnected">離れた世界</button><button data-reset>リセット</button></div><div class="stage"><svg viewBox="0 0 640 400" aria-label="三色の回転盤と向き付きの縫い目"></svg><p class="legend">回転盤を押すと一目盛り回転。辺の札を押すと遷移が変化。終点の二つの小丸は要求色と実際の色。実線 ✓ は整合、破線 × は不整合。</p></div><div class="status" aria-live="polite"></div><div class="panels"><section class="panel"><h3>閉路を測る</h3><label>歩く閉路 <select data-cycle aria-label="歩く閉路"></select></label><p>一周すると何目盛りずれる？</p><div class="actions">${[0, 1, 2].map((n) => `<button data-predict="${n}">${n}目盛り</button>`).join("")}<button data-measure>歩いて測る</button></div><div data-walk class="formula"></div></section><section class="panel"><h3>つなぎ方を変える</h3><div data-edges class="grid"></div><button data-gauge aria-pressed="false">座標の付け替えモード</button><p class="legend">このモードでは盤と隣の辺の数値を同時に変更。実際の縫い合わせは変えません。</p></section></div><details><summary>操作のあとで：局所から全体へ</summary><p>一つの不整合を別の辺へ移しても、輪のずれは消えません。木では根から合わせられます。輪を持つ場合は、独立な閉路をすべて測る必要があります。</p><p data-tex="x_v-x_u=t_{uv}\\pmod 3"></p><p data-tex="x'_v=x_v+a_v,\\quad t'_{uv}=t_{uv}+a_v-a_u"></p><p>有限グラフ上の局所系の切断を試すモデルです。一般の層の理論すべてを表すものではありません。</p><p data-solutions></p></details>`;
  function draw() {
    if (disposed) return;
    const focus = root.contains(document.activeElement)
      ? document.activeElement.dataset.key
      : null;
    const a = analyze(s.n, s.edges),
      bad = defects(s);
    cycle = Math.min(cycle, Math.max(0, a.cycles.length - 1));
    const points =
      s.n === 3
        ? [
            [160, 95],
            [480, 95],
            [320, 320],
          ]
        : [
            [150, 90],
            [490, 90],
            [490, 310],
            [150, 310],
          ];
    let lines = "";
    s.edges.forEach(([u, v, t], i) => {
      const [x, y] = points[u],
        [xx, yy] = points[v],
        dx = xx - x,
        dy = yy - y,
        len = Math.hypot(dx, dy),
        ux = dx / len,
        uy = dy / len;
      const bx = (x + xx) / 2,
        by = (y + yy) / 2;
      const selected = a.cycles[cycle]?.steps.some((c) => c.edge === i);
      lines += `<circle cx="${xx - ux * 72 - uy * 12}" cy="${yy - uy * 72 + ux * 12}" r="9" fill="${colors[mod(s.x[u] + t)]}"/><circle cx="${xx - ux * 72 + uy * 12}" cy="${yy - uy * 72 - ux * 12}" r="9" fill="${colors[s.x[v]]}"/><path d="M${x + ux * 47},${y + uy * 47}L${xx - ux * 47},${yy - uy * 47}" stroke="${bad[i] ? "#a65142" : "#42786c"}" stroke-width="${a.cycles[cycle]?.steps[walk - 1]?.edge === i ? 8 : selected ? 4 : 2}" ${bad[i] ? 'stroke-dasharray="7 6"' : ""}/><path d="M${xx - ux * 56 - uy * 6},${yy - uy * 56 + ux * 6}L${xx - ux * 45},${yy - uy * 45}L${xx - ux * 56 + uy * 6},${yy - uy * 56 - ux * 6}" fill="none" stroke="#314c41"/><g role="button" tabindex="0" data-edge="${i}" data-key="edge-${i}" aria-label="部屋${u + 1}から${v + 1}への遷移 ${t}。押して変更"><rect x="${bx - 25}" y="${by - 22}" width="50" height="44" rx="10" fill="#fffefa" stroke="#73897a"/><g data-tex="${t}" data-x="${bx - 5}" data-y="${by + 6}" data-size="18"></g></g><text x="${bx + 30}" y="${by + 5}" fill="${bad[i] ? "#a65142" : "#42786c"}">${bad[i] ? "×" : "✓"}</text>`;
    });
    root.querySelector("svg").innerHTML =
      lines +
      points
        .map(
          ([x, y], v) =>
            `<g role="button" tabindex="0" data-node="${v}" data-key="node-${v}" aria-label="部屋${v + 1}、色 ${s.x[v]}。押して回転" transform="translate(${x} ${y})"><circle r="45" fill="#fffefa" stroke="#405f52" stroke-width="2"/>${[
              0, 1, 2,
            ]
              .map((k) => {
                const a = ((k - s.x[v]) * Math.PI * 2) / 3 - Math.PI / 2;
                return `<circle cx="${Math.cos(a) * 27}" cy="${Math.sin(a) * 27}" r="12" fill="${colors[k]}"/><g data-tex="${k}" data-x="${Math.cos(a) * 27 - 4}" data-y="${Math.sin(a) * 27 + 4}" data-size="13"></g>`;
              })
              .join(
                "",
              )}<path d="M-7 -52L0 -43L7 -52" fill="#273f35"/><text y="65" text-anchor="middle" font-size="14">部屋${v + 1}</text></g>`,
        )
        .join("");
    root.querySelector(".status").textContent =
      `${s.edges.length - bad.filter(Boolean).length} / ${s.edges.length} 本が整合。${gauge ? "座標を付け替え中：不整合は同じ場所に残ります。" : "盤を回して、つなぎ目を合わせてください。"}`;
    const select = root.querySelector("[data-cycle]");
    select.innerHTML = a.cycles.length
      ? a.cycles
          .map((_, i) => `<option value="${i}">閉路 ${i + 1}</option>`)
          .join("")
      : "<option>閉路はまだありません</option>";
    if (a.cycles.length) select.value = String(cycle);
    select.disabled = !a.cycles.length;
    root.querySelector("[data-measure]").disabled = !a.cycles.length;
    const cumulative = [0];
    if (a.cycles[cycle])
      for (const c of a.cycles[cycle].steps.slice(0, walk))
        cumulative.push(mod(cumulative.at(-1) + c.sign * s.edges[c.edge][2]));
    root.querySelector("[data-walk]").innerHTML =
      revealed && a.cycles.length
        ? `<p data-tex="${a.cycles[cycle].steps.map((c) => `(${c.sign * s.edges[c.edge][2]})`).join("+")}\\equiv ${a.cycles[cycle].sum}\\pmod3"></p><p>${prediction === null ? "予想してから比べてみよう。" : prediction === a.cycles[cycle].sum ? "予想と一致。" : "予想と違いました。辺を追ってみよう。"}</p>`
        : `<p>予想を選んでから、一辺ずつ歩こう。</p><p data-tex="${cumulative.join("\\to")}"></p>`;
    root
      .querySelectorAll("[data-predict]")
      .forEach((b) =>
        b.setAttribute(
          "aria-pressed",
          String(+b.dataset.predict === prediction),
        ),
      );
    root
      .querySelector("[data-gauge]")
      .setAttribute("aria-pressed", String(gauge));
    root.querySelector("[data-edges]").innerHTML = Array.from(
      { length: s.n },
      (_, u) =>
        Array.from({ length: s.n - u - 1 }, (_, k) => {
          const v = u + k + 1,
            exists = s.edges.some(
              (e) => (e[0] === u && e[1] === v) || (e[0] === v && e[1] === u),
            );
          return `<button data-toggle="${u},${v}" aria-pressed="${exists}">部屋${u + 1}–${v + 1} ${exists ? "外す" : "つなぐ"}</button>`;
        }).join(""),
    ).join("");
    root.querySelector("[data-solutions]").textContent = revealed
      ? `独立閉路すべての判定：${a.valid ? "整合できる" : "整合できない"}。整合する割当は${a.solutions}通り。連結成分は${a.components}個。`
      : "";
    root.dataset.defects = bad.filter(Boolean).length;
    root.dataset.solutions = a.solutions;
    root.dataset.gauge = String(gauge);
    if (focus) root.querySelector(`[data-key="${focus}"]`)?.focus();
    queue = queue.then(() => (disposed ? undefined : math.render(root)));
  }
  function act(e) {
    if (e.type === "keydown" && !["Enter", " "].includes(e.key)) return;
    const b = e.target.closest("button,[data-node],[data-edge]");
    if (!b) return;
    if (e.type === "keydown" && b.tagName === "BUTTON") return;
    if (e.type === "keydown") e.preventDefault();
    if (b.dataset.node !== undefined) s = turn(s, +b.dataset.node, gauge);
    else if (b.dataset.edge !== undefined) {
      s.edges[+b.dataset.edge][2] = mod(s.edges[+b.dataset.edge][2] + 1);
      revealed = false;
      walk = 0;
    } else if (b.dataset.preset) {
      s = initial(b.dataset.preset);
      revealed = false;
      walk = 0;
      prediction = null;
      cycle = 0;
    } else if (b.hasAttribute("data-reset")) {
      s = initial();
      gauge = false;
      revealed = false;
      walk = 0;
      prediction = null;
    } else if (b.hasAttribute("data-close")) {
      if (
        !s.edges.some(([u, v]) => (u === 2 && v === 0) || (u === 0 && v === 2))
      )
        s.edges.push([2, 0, 0]);
      revealed = false;
      walk = 0;
    } else if (b.dataset.toggle) {
      const [u, v] = b.dataset.toggle.split(",").map(Number),
        i = s.edges.findIndex(
          (e) => (e[0] === u && e[1] === v) || (e[0] === v && e[1] === u),
        );
      if (i < 0) s.edges.push([u, v, 0]);
      else s.edges.splice(i, 1);
      revealed = false;
      walk = 0;
    } else if (b.hasAttribute("data-gauge")) gauge = !gauge;
    else if (b.dataset.predict !== undefined) {
      prediction = +b.dataset.predict;
      revealed = false;
      walk = 0;
    } else if (b.hasAttribute("data-measure")) {
      const c = analyze(s.n, s.edges).cycles[cycle];
      walk = Math.min(walk + 1, c.steps.length);
      revealed = walk === c.steps.length;
    } else return;
    draw();
  }
  root.addEventListener("click", act, { signal: events.signal });
  root.addEventListener("keydown", act, { signal: events.signal });
  root.querySelector("[data-cycle]").addEventListener(
    "change",
    (e) => {
      cycle = +e.target.value;
      revealed = false;
      walk = 0;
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

import { letters, normal, key, equal, graph, tex, wordTex } from "./model.js";
const titles = {
  free: "自由な道",
  abelian: "可換な世界",
  torus: "九つの場所",
  product: "三回転と折り返し",
  s3: "六つの場所",
};
export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController();
  let mode = "free",
    words = [
      ["a", "b"],
      ["b", "a"],
    ],
    locked = [false, false],
    prediction = null,
    old = null,
    fold = false,
    disposed = false,
    queue = Promise.resolve();
  root.innerHTML = `<div class="toolbar"><button data-mode="abelian">交換の関係を加える</button><button data-mode="torus">三周期を加える</button><button data-mode="product">別の枝：三回転と折り返し</button><button data-mode="s3">交互二回の関係を加える</button><button data-reset>最初に戻る</button></div><div class="panels" data-builders></div><div class="toolbar"><span>関係を加えたら二つの道の終点は？</span><button data-predict="same">同じ</button><button data-predict="different">違う</button><button data-layout>同一視のあとで配置を整える</button></div><div class="stage"><svg viewBox="0 0 640 430" role="img" aria-label="語の道と関係式による同一視"></svg><p class="legend" data-legend></p></div><div class="status" aria-live="polite"></div><div class="formula" data-relation></div><details><summary>道を試したあとで：関係式と商</summary><p>関係式は、その場の一つの道だけでなく、どの道の途中に挟んでも同じ場所へ戻れるという約束です。輪郭の点線は直前の場所。まず同じ像を番号で示し、それから配置を整えます。</p><p>無限の群は半径二の範囲だけを表示します。外へ続く道を群の端とは呼びません。語は八文字まで作れ、描画範囲外でも判定は正確です。一般の任意関係式の語問題は扱いません。</p></details>`;
  function position(g, m) {
    if (m === "abelian" || m === "torus")
      return g.nodes.map((n) => {
        const [x, y] = normal(n.word, m);
        return [
          320 + (m === "torus" ? x - 1 : x) * 85,
          210 + (m === "torus" ? y - 1 : y) * 85,
        ];
      });
    if (m === "s3")
      return g.nodes.map((_, i) => [
        320 + 155 * Math.cos((i * Math.PI) / 3),
        210 + 155 * Math.sin((i * Math.PI) / 3),
      ]);
    const counts = {};
    g.nodes.forEach(
      (n) => (counts[n.distance] = (counts[n.distance] || 0) + 1),
    );
    const used = {};
    return g.nodes.map((n) => {
      if (!n.distance) return [320, 210];
      const j = used[n.distance] || 0;
      used[n.distance] = j + 1;
      const a = (2 * Math.PI * j) / counts[n.distance] - 0.5 * Math.PI;
      return [
        320 + n.distance * 85 * Math.cos(a),
        210 + n.distance * 85 * Math.sin(a),
      ];
    });
  }
  function draw() {
    if (disposed) return;
    const focus = document.activeElement?.dataset.focus;
    const g = fold ? old.g : graph(mode),
      pos = fold ? old.pos : position(g, mode);
    function mini(w, j) {
      let d = "",
        last = -1;
      for (let i = 0; i <= w.length; i++) {
        const k = key(w.slice(0, i), fold ? old.mode : mode),
          idx = g.nodes.findIndex((n) => n.key === k);
        if (idx < 0) {
          last = -1;
          continue;
        }
        d += `${last < 0 ? "M" : "L"}${pos[idx]}`;
        last = idx;
      }
      return `<svg viewBox="0 0 640 430" aria-label="道${j + 1}の軌跡">${g.nodes.map((n, i) => `<circle cx="${pos[i][0]}" cy="${pos[i][1]}" r="7" fill="#bccabd"/>`).join("")}<path d="${d}" fill="none" stroke="${j ? "#b26383" : "#256f70"}" stroke-width="7" ${j ? 'stroke-dasharray="10 6"' : ""}/></svg>`;
    }
    root.querySelector("[data-builders]").innerHTML = words
      .map(
        (w, i) =>
          `<section class="panel"><h3>道 ${i + 1}</h3><div class="actions">${letters.map((c) => `<button data-add="${i},${c}" data-focus="${i}-${c}" ${locked[i] || w.length >= 8 ? "disabled" : ""}><span data-tex="${wordTex([c])}"></span></button>`).join("")}<button data-back="${i}" ${locked[i] ? "disabled" : ""}>一歩戻す</button><button data-pin="${i}" aria-pressed="${locked[i]}">ピン留め</button></div><div data-tex="${wordTex(w)}\\mapsto ${tex(w, mode)}" class="formula"></div>${mini(w, i)}</section>`,
      )
      .join("");
    const groupKeys = [...new Set(g.nodes.map((n) => key(n.word, mode)))];
    const palette = [
      "#537e72",
      "#ad7952",
      "#7d70a2",
      "#497f9e",
      "#968436",
      "#a55e76",
      "#6b8d49",
      "#6a7c91",
      "#926448",
    ];
    let drawing = "";
    if (old && !fold)
      drawing += old.pos
        .map(
          ([x, y]) =>
            `<circle cx="${x}" cy="${y}" r="13" fill="none" stroke="#b9c5bb" stroke-dasharray="3 4"/>`,
        )
        .join("");
    function edgePath(from, to) {
      const p = pos[from],
        q = pos[to],
        dx = q[0] - p[0],
        dy = q[1] - p[1],
        bend = !fold && mode === "torus" && Math.hypot(dx, dy) > 100 ? 38 : 0;
      return `M${p}Q${(p[0] + q[0]) / 2 + (dy ? bend : 0)},${(p[1] + q[1]) / 2 + (dx ? bend : 0)} ${q}`;
    }
    if (old && !fold)
      for (const w of old.words) {
        let path = "";
        for (let i = 0; i <= w.length; i++) {
          const idx = old.g.nodes.findIndex(
            (n) => n.key === key(w.slice(0, i), old.mode),
          );
          if (idx < 0) break;
          path += `${i ? "L" : "M"}${old.pos[idx]}`;
        }
        drawing += `<path d="${path}" fill="none" stroke="#a5b4a8" stroke-width="3" stroke-dasharray="4 6"/>`;
      }
    drawing += g.edges
      .filter((e) => e.letter === e.letter.toLowerCase())
      .map((e) => {
        const p = pos[e.from],
          q = pos[e.to],
          dx = q[0] - p[0],
          dy = q[1] - p[1],
          len = Math.hypot(dx, dy) || 1;
        return `<path d="${edgePath(e.from, e.to)}" fill="none" stroke="${e.letter === "a" ? "#93b4a8" : "#cfb396"}" stroke-width="2"/><path d="M${q[0] - (dx / len) * 20 - (dy / len) * 4},${q[1] - (dy / len) * 20 + (dx / len) * 4}L${q[0] - (dx / len) * 13},${q[1] - (dy / len) * 13}L${q[0] - (dx / len) * 20 + (dy / len) * 4},${q[1] - (dy / len) * 20 - (dx / len) * 4}" fill="none" stroke="#6a887a"/>`;
      })
      .join("");
    words.forEach((w, j) => {
      let last = 0;
      w.forEach((_, i) => {
        const idx = g.nodes.findIndex(
          (n) => n.key === key(w.slice(0, i + 1), fold ? old.mode : mode),
        );
        if (idx >= 0 && last >= 0)
          drawing += `<path d="${edgePath(last, idx)}" stroke="${j ? "#b26383" : "#256f70"}" stroke-width="${j ? 3 : 6}" ${j ? 'stroke-dasharray="7 4"' : ""} fill="none"/>`;
        last = idx;
      });
    });
    drawing += g.nodes
      .map(
        (n, i) =>
          `<circle cx="${pos[i][0]}" cy="${pos[i][1]}" r="${i ? 11 : 16}" fill="${palette[groupKeys.indexOf(key(n.word, mode)) % palette.length]}" stroke="#fffefa" stroke-width="2"/><text x="${pos[i][0]}" y="${pos[i][1] + 4}" text-anchor="middle" font-size="11" fill="white">${groupKeys.indexOf(key(n.word, mode)) + 1}</text>`,
      )
      .join("");
    root.querySelector(".stage>svg").innerHTML = drawing;
    root.querySelector("[data-legend]").textContent =
      `${titles[mode]}。青緑の実線：道1、赤紫の破線：道2。${fold ? "同じ番号は新しい世界で同じ元。位置はまだ元のまま。" : "薄い青緑の辺は最初の生成元、茶色は二つ目。無限例は半径二まで。"}`;
    const same = equal(...words, mode);
    root.dataset.equal = String(same);
    root.dataset.mode = mode;
    root.querySelector(".status").textContent =
      `二つの道の終点は${same ? "同じ" : "異なる"}場所です。${prediction ? ((prediction === "same") === same ? "予想と一致しました。" : "予想と違いました。逆元や関係式を試してみよう。") : ""}`;
    root.querySelector("[data-layout]").disabled = !fold;
    root.querySelectorAll("[data-mode]").forEach((b) => {
      b.disabled =
        fold ||
        !{
          abelian: ["free"],
          torus: ["abelian"],
          product: ["free"],
          s3: ["product"],
        }[b.dataset.mode].includes(mode);
    });
    root
      .querySelectorAll("[data-predict]")
      .forEach((b) =>
        b.setAttribute(
          "aria-pressed",
          String(b.dataset.predict === prediction),
        ),
      );
    root.querySelector("[data-relation]").dataset.tex = {
      free: "F(a,b)",
      abelian: "ab=ba",
      torus: "ab=ba,\\quad a^3=b^3=e",
      product: "a^3=b^2=e",
      s3: "a^3=b^2=(ab)^2=e",
    }[mode];
    if (focus) root.querySelector(`[data-focus="${focus}"]`)?.focus();
    queue = queue.then(() => (disposed ? undefined : math.render(root)));
  }
  root.addEventListener(
    "click",
    (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.add) {
        const [i, c] = b.dataset.add.split(",");
        words[+i].push(c);
      } else if (b.dataset.back !== undefined) words[+b.dataset.back].pop();
      else if (b.dataset.pin !== undefined)
        locked[+b.dataset.pin] = !locked[+b.dataset.pin];
      else if (b.dataset.mode) {
        const g = graph(mode);
        old = {
          g,
          pos: position(g, mode),
          mode,
          words: words.map((w) => [...w]),
        };
        mode = b.dataset.mode;
        fold = true;
      } else if (b.dataset.predict) {
        prediction = b.dataset.predict;
      } else if (b.hasAttribute("data-layout")) fold = false;
      else if (b.hasAttribute("data-reset")) {
        mode = "free";
        words = [
          ["a", "b"],
          ["b", "a"],
        ];
        locked = [false, false];
        old = null;
        fold = false;
        prediction = null;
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

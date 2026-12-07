import {
  examples,
  tokens,
  planInfo,
  optimum,
  dual,
  certificate,
  distance,
} from "./model.js";
export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController();
  let state = structuredClone(examples.greedy),
    assignment = [null, null],
    saved = null,
    compare = false,
    showDual = false,
    f = Array(4).fill(0),
    selected = [],
    edit = false,
    disposed = false,
    queue = Promise.resolve(),
    drag = null,
    notice = "";
  root.innerHTML = `<div class="toolbar"><button data-example="greedy">直線の配達</button><button data-example="garden">庭の配達</button><button data-edit aria-pressed="false">点の位置を編集</button><button data-reset>リセット</button></div><div class="stage"><svg viewBox="0 0 660 420" aria-label="荷物を届け先へ運ぶ共通の座標空間"></svg><p class="legend">丸：供給 ／ 四角：需要。丸から四角へドラッグ。位置編集では点そのものを動かせます。弧は割当の案内線で、費用は点間の直線距離。実線は自分、破線は最適計画。</p></div><div class="status" aria-live="polite"></div><div class="panels"><section class="panel"><h3>自分の配達計画</h3><div data-list></div><div class="actions"><button data-swap>選んだ二本の行先を交換</button><button data-save>計画を保存</button><button data-restore>保存した計画へ戻す</button></div><label>荷物 <select data-token aria-label="運ぶ荷物"></select></label><label>届け先 <select data-destination aria-label="届け先"></select></label><button data-assign>届ける</button><div class="actions"><button data-compare>最適計画と比較する</button></div><p data-saved class="legend"></p></section><section class="panel"><h3>位置を動かす・下界を作る</h3><label>点 <select data-point aria-label="編集する点"></select></label><div class="actions"><button data-move="left">左へ</button><button data-move="right">右へ</button><button data-move="up">上へ</button><button data-move="down">下へ</button></div><button data-dual>費用の下界を作る</button><div data-dual-panel hidden><p>各点の高さを変え、傾きの制約を保つと下界になります。</p><div data-potentials></div><button data-certificate>最適性の証明例を試す</button><p data-dual-status></p></div></section></div><div data-result class="formula"></div><details><summary>運んだあとで：確率と輸送</summary><p>完成した計画だけを比較します。近い届け先から選ぶと、残りの荷物が遠回りすることがあります。二本の行先を交換して比べてください。線が交差するだけで非最適とは断定できません。</p><p data-tex="W_1(\\mu,\\nu)=\\min_{\\pi}\\sum_{ij}d_{ij}\\pi_{ij}"></p><p data-tex="|f_i-f_j|\\le d_{ij},\\qquad\\sum_i f_i(\\mu_i-\\nu_i)\\le W_1"></p><p>荷物一個の質量は全荷物数の逆数。費用の総和をその個数で割り、確率分布の輸送費に正規化します。最適解は複数あることもあります。</p></details>`;
  const svg = root.querySelector("svg");
  svg.style.touchAction = "none";
  const pos = (p) => [80 + p[0] * 80, 380 - p[1] * 80];
  function draw() {
    if (disposed) return;
    const src = tokens(state.supply),
      info = planInfo(state, assignment),
      best = optimum(state),
      d = dual(state, f);
    let drawing = "";
    for (let i = 0; i <= 6; i++)
      drawing += `<path d="M${80 + i * 80} 25V365" stroke="#e0e4d9"/>`;
    function lines(a, ghost) {
      const groups = new Map();
      a.forEach((j, i) => {
        if (j !== null) {
          const k = src[i] + "," + j;
          groups.set(k, (groups.get(k) || 0) + 1);
        }
      });
      return [...groups]
        .map(([k, n]) => {
          const [i, j] = k.split(",").map(Number),
            p = pos(state.points[i]),
            q = pos(state.points[j]);
          const bend = (ghost ? 1 : -1) * (48 + 12 * i),
            c = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + bend],
            dx = q[0] - p[0],
            dy = q[1] - p[1],
            len = Math.hypot(dx, dy) || 1,
            m = [(p[0] + 2 * c[0] + q[0]) / 4, (p[1] + 2 * c[1] + q[1]) / 4];
          return `<path d="M${p}Q${c} ${q}" fill="none" stroke="${ghost ? "#b66a47" : "#307c71"}" stroke-width="${(8 * n) / src.length}" ${ghost ? 'stroke-dasharray="7 6"' : ""}/><path d="M${m[0] - (dx / len) * 8 - (dy / len) * 5},${m[1] - (dy / len) * 8 + (dx / len) * 5}L${m[0]},${m[1]}L${m[0] - (dx / len) * 8 + (dy / len) * 5},${m[1] - (dy / len) * 8 - (dx / len) * 5}" fill="none" stroke="${ghost ? "#b66a47" : "#307c71"}" stroke-width="2"/>`;
        })
        .join("");
    }
    if (compare) drawing += lines(best.assignment, true);
    drawing += lines(assignment, false);
    if (showDual)
      for (let i = 0; i < f.length; i++)
        for (let j = 0; j < i; j++)
          if (
            Math.abs(f[i] - f[j]) >
            distance(state.points[i], state.points[j]) + 1e-8
          )
            drawing += `<path d="M${pos(state.points[i])}L${pos(state.points[j])}" stroke="#bd4b3d" stroke-width="2" stroke-dasharray="2 3"/>`;
    state.points.forEach((p, i) => {
      const [x, y] = pos(p),
        supply = state.supply[i] > 0,
        remaining = supply
          ? src.filter((u, k) => u === i && assignment[k] === null).length
          : state.demand[i] - info.used[i];
      drawing += `<g data-point-node="${i}" role="button" tabindex="0" aria-label="${supply ? "供給" : "需要"}点${i + 1}、残り${remaining}">${supply ? `<circle cx="${x}" cy="${y}" r="24" fill="#d5e6db" stroke="#286759" stroke-width="2"/>` : `<rect x="${x - 24}" y="${y - 24}" width="48" height="48" rx="5" fill="#f1ddbf" stroke="#9e7034" stroke-width="2"/>`}<text x="${x}" y="${y + 5}" text-anchor="middle" font-size="15">${remaining}</text><text x="${x}" y="${y - 32}" text-anchor="middle" font-size="13">点${i + 1}</text></g>`;
    });
    if (drag && !edit && drag.source !== undefined)
      drawing += `<path d="M${pos(state.points[drag.source])}L${drag.x},${drag.y}" stroke="#34766c" stroke-width="4" stroke-dasharray="4 4"/>`;
    svg.innerHTML = drawing;
    root.querySelector(".status").textContent =
      `${assignment.filter((x) => x !== null).length}/${src.length}個を配達。${info.complete ? "計画が完成しました。別の割当と比べてみよう。" : "まだ途中です。これは完成した分布間の距離ではありません。"} ${notice}`;
    root.dataset.complete = String(info.complete);
    root.dataset.cost = info.cost;
    root.dataset.optimum = best.cost;
    root.querySelector("[data-list]").innerHTML = assignment
      .map(
        (j, i) =>
          `<div class="actions"><button data-select="${i}" aria-pressed="${selected.includes(i)}">荷物${i + 1}：点${src[i] + 1} → ${j === null ? "未配達" : "点" + (j + 1)}</button><button data-remove="${i}" ${j === null ? "disabled" : ""}>割当解除</button></div>`,
      )
      .join("");
    const keepToken = root.querySelector("[data-token]").value,
      keepDest = root.querySelector("[data-destination]").value,
      keepPoint = root.querySelector("[data-point]").value;
    root.querySelector("[data-token]").innerHTML = src
      .map((p, i) => `<option value="${i}">荷物${i + 1}（点${p + 1}）</option>`)
      .join("");
    root.querySelector("[data-destination]").innerHTML = state.demand
      .flatMap((n, i) =>
        n ? [`<option value="${i}">点${i + 1}</option>`] : [],
      )
      .join("");
    root.querySelector("[data-point]").innerHTML = state.points
      .map((_, i) => `<option value="${i}">点${i + 1}</option>`)
      .join("");
    if (keepToken !== "" && src[+keepToken] !== undefined)
      root.querySelector("[data-token]").value = keepToken;
    if (state.demand[+keepDest])
      root.querySelector("[data-destination]").value = keepDest;
    if (keepPoint !== "" && state.points[+keepPoint])
      root.querySelector("[data-point]").value = keepPoint;
    root.querySelector("[data-save]").disabled = !info.complete;
    root.querySelector("[data-restore]").disabled = !saved;
    root.querySelector("[data-compare]").disabled = !info.complete;
    root.querySelector("[data-swap]").disabled =
      selected.length !== 2 || selected.some((i) => assignment[i] === null);
    root.querySelector("[data-dual]").disabled = !compare;
    root.querySelector("[data-dual-panel]").hidden = !showDual;
    root
      .querySelector("[data-edit]")
      .setAttribute("aria-pressed", String(edit));
    root.querySelector("[data-saved]").textContent = saved
      ? `保存した計画の費用総和：${planInfo(state, saved).cost.toFixed(3)}。今の計画と同じ座標で比較。`
      : "";
    root.querySelector("[data-potentials]").innerHTML = f
      .map(
        (v, i) =>
          `<div class="actions"><span>点${i + 1}：${v.toFixed(2)}</span><button data-f="${i},-0.25" aria-label="点${i + 1}の高さを下げる">−</button><button data-f="${i},0.25" aria-label="点${i + 1}の高さを上げる">＋</button></div>`,
      )
      .join("");
    root.querySelector("[data-dual-status]").textContent = d.feasible
      ? `制約を満たしています。下界 ${d.value.toFixed(4)}${Math.abs(d.value - best.normalized) < 1e-7 ? " は最適費用と一致。これで証明できました。" : ""}`
      : `制約違反 ${d.violation.toFixed(4)}：赤い点線の二点の高低差が大きすぎます。下界として使えません。`;
    const tex = `\\text{費用総和}=${info.cost.toFixed(2)},\\quad\\text{正規化費用}=${info.normalized.toFixed(2)}${compare ? `\\quad W_1=${best.normalized.toFixed(2)}` : ""}`;
    queue = queue.then(async () => {
      if (disposed) return;
      await math.setTex(root.querySelector("[data-result]"), tex);
      if (!disposed) await math.render(root);
    });
  }
  function assign(i, j) {
    const next = [...assignment];
    next[i] = j;
    if (planInfo(state, next).valid) {
      assignment = next;
      notice = "";
    } else notice = "届け先の必要量を超えています。先の割当を解除してみよう。";
  }
  function changed() {
    compare = false;
    showDual = false;
    f = Array(state.points.length).fill(0);
    notice = "座標を変更。保存した計画も同じ座標で再計算します。";
  }
  svg.addEventListener(
    "pointerdown",
    (e) => {
      const b = e.target.closest("[data-point-node]");
      if (!b) return;
      const i = +b.dataset.pointNode;
      if (edit) drag = { point: i };
      else {
        const k = tokens(state.supply).findIndex(
          (s, k) => s === i && assignment[k] === null,
        );
        if (k < 0) return;
        const p = pos(state.points[i]);
        drag = { source: i, token: k, x: p[0], y: p[1] };
      }
      svg.setPointerCapture(e.pointerId);
    },
    { signal: events.signal },
  );
  svg.addEventListener(
    "pointermove",
    (e) => {
      if (!drag) return;
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
        svg.getScreenCTM().inverse(),
      );
      if (edit) {
        state.points[drag.point] = [
          Math.max(0, Math.min(6, (p.x - 80) / 80)),
          Math.max(0, Math.min(4.3, (380 - p.y) / 80)),
        ];
        changed();
      } else {
        drag.x = p.x;
        drag.y = p.y;
      }
      draw();
    },
    { signal: events.signal },
  );
  svg.addEventListener(
    "pointerup",
    (e) => {
      if (drag && !edit) {
        const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
            svg.getScreenCTM().inverse(),
          ),
          i = state.points.findIndex(
            (q, j) =>
              state.demand[j] > 0 &&
              Math.hypot(pos(q)[0] - p.x, pos(q)[1] - p.y) < 32,
          );
        if (i >= 0) assign(drag.token, i);
      }
      drag = null;
      draw();
    },
    { signal: events.signal },
  );
  svg.addEventListener(
    "pointercancel",
    () => {
      drag = null;
      draw();
    },
    { signal: events.signal },
  );
  root.addEventListener(
    "click",
    (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.example || b.hasAttribute("data-reset")) {
        state = structuredClone(examples[b.dataset.example || "greedy"]);
        assignment = tokens(state.supply).map(() => null);
        saved = null;
        compare = false;
        showDual = false;
        f = state.points.map(() => 0);
        selected = [];
        edit = false;
        notice = "";
      } else if (b.hasAttribute("data-edit")) edit = !edit;
      else if (b.dataset.remove !== undefined)
        assignment[+b.dataset.remove] = null;
      else if (b.dataset.select !== undefined) {
        const i = +b.dataset.select;
        selected = selected.includes(i)
          ? selected.filter((j) => j !== i)
          : [...selected.slice(-1), i];
      } else if (b.hasAttribute("data-swap")) {
        const [i, j] = selected;
        [assignment[i], assignment[j]] = [assignment[j], assignment[i]];
      } else if (b.hasAttribute("data-save")) saved = [...assignment];
      else if (b.hasAttribute("data-restore")) assignment = [...saved];
      else if (b.hasAttribute("data-assign"))
        assign(
          +root.querySelector("[data-token]").value,
          +root.querySelector("[data-destination]").value,
        );
      else if (b.hasAttribute("data-compare")) compare = true;
      else if (b.hasAttribute("data-dual")) showDual = true;
      else if (b.dataset.f) {
        const [i, d] = b.dataset.f.split(",").map(Number);
        f[i] += d;
      } else if (b.hasAttribute("data-certificate")) f = certificate(state);
      else if (b.dataset.move) {
        const i = +root.querySelector("[data-point]").value,
          d = {
            left: [-0.15, 0],
            right: [0.15, 0],
            up: [0, 0.15],
            down: [0, -0.15],
          }[b.dataset.move];
        state.points[i] = state.points[i].map((x, j) =>
          Math.max(0, Math.min(j ? 4.3 : 6, x + d[j])),
        );
        changed();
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

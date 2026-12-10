import {
  densityPoint, entropy, isotropic, macMahon, maxEntropy, nearestGroup,
  pointDensity, size, specimenCatalog, surface, windowRadius, windowVertices,
} from "./model.js";

const svgNamespace = "http://www.w3.org/2000/svg";
const triangle = [[44, 218], [276, 218], [160, 218 - 116 * Math.sqrt(3)]];
const primarySpecimen = 499;
const planeStep = 41;
const fractions = new Intl.NumberFormat("ja", { style: "percent", maximumFractionDigits: 0 });
const shape = points => points.map(([x, y]) => `${x.toFixed(4)},${y.toFixed(4)}`).join(" ");
const latticePoint = ([u, v]) => [160 + (v - u) * planeStep * Math.sqrt(3) / 2, 124 + (v + u) * planeStep / 2];
const outline = radius => shape(windowVertices(radius).map(latticePoint));
const shades = [0.23, 0.49, 0.72, 0.89];

function svgNode(tag, attributes) {
  const node = document.createElementNS(svgNamespace, tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  return node;
}

// Sample one triangular mesh both for the tint and for the isolines. The
// markers on top represent the actual, discrete slopes of the current window.
function drawEntropyPlate(plate, lines) {
  const faces = document.createDocumentFragment();
  const paths = shades.map(() => []);
  const divide = 25;
  const node = (i, j) => {
    const density = [i / divide, j / divide, 1 - (i + j) / divide];
    return { point: densityPoint(density, triangle), height: entropy(density) / maxEntropy, density };
  };
  const rows = Array.from({ length: divide + 1 }, (_, i) =>
    Array.from({ length: divide - i + 1 }, (_, j) => node(i, j)));

  function drawFace(corners) {
    const average = key => corners.reduce((sum, cell) => sum + key(cell), 0) / 3;
    const [a, b, c] = [0, 1, 2].map(axis => average(cell => cell.density[axis]));
    const strength = 0.58 + 0.42 * average(cell => cell.height);
    faces.append(svgNode("polygon", {
      points: shape(corners.map(cell => cell.point)),
      style: `--lse-mix:${a + b < 1e-10 ? 50 : 100 * b / (a + b)}%;--lse-top:${100 * c}%;--lse-shade:${100 * strength}%`,
    }));
    shades.forEach((level, i) => {
      const crossings = [];
      for (let edge = 0; edge < 3; edge++) {
        const from = corners[edge];
        const to = corners[(edge + 1) % 3];
        if ((level < from.height) === (level < to.height)) continue;
        const t = (level - from.height) / (to.height - from.height);
        crossings.push(from.point.map((value, xy) => value + t * (to.point[xy] - value)));
      }
      if (crossings.length === 2) paths[i].push(`M${crossings[0].join(",")}L${crossings[1].join(",")}`);
    });
  }

  for (let i = 0; i < divide; i++) {
    for (let j = 0; i + j < divide; j++) {
      drawFace([rows[i][j], rows[i + 1][j], rows[i][j + 1]]);
      if (i + j + 1 < divide) drawFace([rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]]);
    }
  }
  plate.append(faces);
  paths.forEach(path => lines.append(svgNode("path", { d: path.join(" ") })));
}

export async function mount(root, { math = window.SiteMath } = {}) {
  await math?.ready;
  const total = macMahon();
  const catalog = specimenCatalog();
  const directions = ["右下がり", "左下がり", "水平"];
  root.innerHTML = `
    <div class="lse-studio" data-palette="mineral">
      <div class="lse-plates">
        <figure class="lse-plate">
          <figcaption>局所の傾き</figcaption>
          <svg class="lse-slope" viewBox="0 0 320 248">
            <g class="lse-tints" data-work-surface="傾きの単体とエントロピーの濃淡"></g>
            <polygon class="lse-outline" points="${shape(triangle)}"></polygon>
            <g class="lse-contours" aria-hidden="true"></g>
            <g class="lse-nodes" aria-hidden="true"></g>
            ${triangle.map(([x, y], axis) => `<polygon class="lse-corner lse-axis-${axis}" points="${shape([[x - 7, y + (axis === 2 ? -12 : 16)], [x, y + (axis === 2 ? -16 : 12)], [x + 7, y + (axis === 2 ? -12 : 16)], [x, y + (axis === 2 ? -8 : 20)]])}"><title>${directions[axis]}</title></polygon>`).join("")}
            <polygon class="lse-hit lse-slope-hit" points="${shape(triangle)}" tabindex="0" role="group"
              aria-label="傾きを探る。矢印キーで移動、Homeキーで中央へ" aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight Home"></polygon>
            <line class="lse-connector"></line>
            <path class="lse-observed" d="M0,-6 6,0 0,6 -6,0 Z"></path>
            <circle class="lse-target" r="8.5"></circle>
          </svg>
          <div class="lse-measure">
            <span>エントロピー</span>
            <output aria-live="off" data-entropy></output>
            <span class="lse-entropy-track" aria-hidden="true"><i></i></span>
          </div>
        </figure>
        <figure class="lse-plate">
          <figcaption>境界を固定した標本</figcaption>
          <svg class="lse-specimen" viewBox="0 0 320 248" role="img" aria-label="三方向の菱形で敷き詰めた六角形。破線が観察窓">
            <g class="lse-tiles" data-work-surface="箱の境界内の菱形"></g>
            <polygon class="lse-outline" points="${outline(size)}"></polygon>
            <polygon class="lse-window"></polygon>
            <polygon class="lse-hit lse-specimen-hit" points="${outline(size)}" aria-hidden="true"></polygon>
          </svg>
          <div class="lse-measure">
            <span>同じ窓の傾き</span>
            <output aria-live="off" data-count></output>
            <span class="lse-denominator">／${total} 通り</span>
          </div>
        </figure>
      </div>
      <div class="lse-controls" data-control-strip>
        <div class="lse-window-controls" role="group" aria-label="観察窓">
          <span>観察窓</span>
          <button type="button" data-radius="1" data-control="quiet" aria-pressed="true">中央</button>
          <button type="button" data-radius="2" data-control="quiet" aria-pressed="false">広め</button>
          <button type="button" data-radius="3" data-control="quiet" aria-pressed="false">全体</button>
        </div>
        <button type="button" data-next data-control="quiet">別の標本</button>
        <button type="button" data-reset data-control="quiet">戻す</button>
        <label class="lse-palette">配色
          <select aria-label="配色"><option value="mineral">Mineral</option><option value="obsidian">Obsidian</option><option value="botanical">Botanical</option></select>
        </label>
      </div>
      <div class="lse-frequencies" aria-label="観察窓に占める方向別の面積">
        ${directions.map((name, axis) => `<span><i class="lse-key lse-axis-${axis}" aria-hidden="true"></i>${name} <output aria-live="off" data-fraction="${axis}"></output></span>`).join("")}
      </div>
      <p class="lse-sr" aria-live="polite"></p>
    </div>`;

  const get = selector => root.querySelector(selector);
  const studio = get(".lse-studio");
  const slope = get(".lse-slope");
  const hit = get(".lse-slope-hit");
  const observed = get(".lse-observed");
  const dot = get(".lse-target");
  const connector = get(".lse-connector");
  const tiles = get(".lse-tiles");
  const counts = get("[data-count]");
  const energy = get("[data-entropy]");
  const energyBar = get(".lse-entropy-track i");
  const selectedWindow = get(".lse-window");
  const fractionsOut = [...root.querySelectorAll("[data-fraction]")];
  const radiusButtons = [...root.querySelectorAll("[data-radius]")];
  const announcement = get(".lse-sr");
  const palette = get(".lse-palette select");
  const listeners = new AbortController();
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const activeAnimations = new Set();
  let target = [...isotropic];
  let radius = windowRadius;
  let group;
  let specimen = null;
  let pointer = null;
  let pending = null;
  let frame = 0;
  const activeTiles = new Map();

  drawEntropyPlate(get(".lse-tints"), get(".lse-contours"));

  function repaintTiles(next, animate) {
    const current = surface(next.heights);
    const keep = new Set(current.map(tile => tile.id));
    for (const [id, old] of activeTiles) {
      if (!keep.has(id)) {
        old.remove();
        activeTiles.delete(id);
      }
    }
    // Keep each unchanged tile in its original DOM element. A short tint on
    // arriving tiles makes a change visible without moving the boundary.
    for (const tile of current) {
      if (activeTiles.has(tile.id)) continue;
      const node = svgNode("polygon", {
        class: `lse-tile lse-axis-${tile.axis}`,
        points: shape(tile.vertices.map(latticePoint)),
        "data-tile": tile.id,
      });
      tiles.append(node);
      activeTiles.set(tile.id, node);
      if (animate && !motion.matches) {
        const active = node.animate([{ fillOpacity: 0.45 }, { fillOpacity: 1 }], { duration: 220, easing: "ease-out" });
        activeAnimations.add(active);
        active.finished.then(() => activeAnimations.delete(active), () => activeAnimations.delete(active));
      }
    }
    root.dataset.specimen = String(next.id);
  }

  function displayTarget() {
    const [x, y] = densityPoint(target, triangle);
    dot.setAttribute("cx", x);
    dot.setAttribute("cy", y);
    connector.setAttribute("x1", x);
    connector.setAttribute("y1", y);
    const value = entropy(target);
    const label = value.toFixed(3);
    if (energy.textContent !== label) energy.textContent = label;
    energyBar.style.transform = `scaleX(${value / maxEntropy})`;
    root.dataset.target = target.map(value => value.toFixed(4)).join(",");
  }

  function displayGroup(next, animate) {
    group = next;
    if (!group.specimens.includes(specimen)) {
      const heights = specimen?.heights;
      if (heights) {
        const difference = candidate => candidate.heights.reduce((sum, height, i) => sum + Math.abs(height - heights[i]), 0);
        specimen = group.specimens.reduce((best, candidate) => difference(candidate) < difference(best) ? candidate : best);
      } else {
        specimen = group.specimens.find(candidate => candidate.id === primarySpecimen) ?? group.specimens[0];
      }
      repaintTiles(specimen, animate);
    }
    const [x, y] = densityPoint(group.density, triangle);
    observed.setAttribute("transform", `translate(${x} ${y})`);
    connector.setAttribute("x2", x);
    connector.setAttribute("y2", y);
    const position = densityPoint(target, triangle);
    const offset = Math.hypot(x - position[0], y - position[1]);
    studio.dataset.separated = String(offset > 6);
    root.dataset.observed = group.counts.join(",");
    const countText = String(group.specimens.length);
    if (counts.textContent !== countText) counts.textContent = countText;
    fractionsOut.forEach((element, i) => {
      const value = fractions.format(group.density[i]);
      if (element.textContent !== value) element.textContent = value;
    });
  }

  function updateSelection(animate) {
    displayTarget();
    displayGroup(nearestGroup(catalog[radius - 1], target), animate);
  }

  function setRadius(value, animate = false) {
    radius = value;
    root.dataset.radius = value;
    radiusButtons.forEach(button => button.setAttribute("aria-pressed", String(+button.dataset.radius === radius)));
    selectedWindow.setAttribute("points", outline(value));
    const positions = catalog[value - 1].map(({ density }) => {
      const [x, y] = densityPoint(density, triangle);
      return svgNode("circle", { cx: x, cy: y, r: 2.25 });
    });
    get(".lse-nodes").replaceChildren(...positions);
    updateSelection(animate);
  }

  function announce() {
    announcement.textContent = `窓の中は${directions.map((name, i) => `${name}${fractions.format(group.density[i])}`).join("、")}。一致する標本は${group.specimens.length}通り。`;
  }

  function changeTarget(point, animate = false) {
    target = pointDensity(point, triangle);
    updateSelection(animate);
  }

  function changeSpecimen() {
    const next = (group.specimens.indexOf(specimen) + 1) % group.specimens.length;
    specimen = group.specimens[next];
    repaintTiles(specimen, true);
    announcement.textContent = "窓の傾きが同じ別の標本に替えました。";
  }

  const listen = (element, event, callback) => element.addEventListener(event, callback, { signal: listeners.signal });
  function localPoint(event) {
    const inverse = slope.getScreenCTM().inverse();
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(inverse);
    return [point.x, point.y];
  }
  function release(event) {
    if (event.pointerId !== pointer) return;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    pending = null;
    pointer = null;
    if (event.type === "pointerup") changeTarget(localPoint(event));
    announce();
  }

  listen(hit, "pointerdown", event => {
    if (pointer !== null || event.button !== 0) return;
    pointer = event.pointerId;
    hit.setPointerCapture(pointer);
    changeTarget(localPoint(event));
  });
  listen(hit, "pointermove", event => {
    if (event.pointerId !== pointer) return;
    pending = localPoint(event);
    if (!frame) frame = requestAnimationFrame(() => {
      frame = 0;
      changeTarget(pending);
    });
  });
  listen(hit, "pointerup", release);
  listen(hit, "pointercancel", release);
  listen(hit, "lostpointercapture", release);
  listen(hit, "keydown", event => {
    const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!move && event.key !== "Home") return;
    event.preventDefault();
    const point = densityPoint(event.key === "Home" ? isotropic : target, triangle);
    changeTarget(move ? point.map((value, axis) => value + move[axis] * (event.shiftKey ? 23 : 8)) : point, true);
    if (!event.repeat) announce();
  });
  listen(get(".lse-specimen-hit"), "click", changeSpecimen);
  listen(get("[data-next]"), "click", changeSpecimen);
  radiusButtons.forEach(button => listen(button, "click", () => {
    setRadius(+button.dataset.radius, true);
    announce();
  }));
  listen(palette, "change", () => { studio.dataset.palette = palette.value; });
  listen(get("[data-reset]"), "click", () => {
    target = [...isotropic];
    if (frame) cancelAnimationFrame(frame);
    if (pointer !== null && hit.hasPointerCapture(pointer)) hit.releasePointerCapture(pointer);
    frame = 0;
    pending = null;
    pointer = null;
    specimen = null;
    activeAnimations.forEach(animation => animation.cancel());
    setRadius(windowRadius);
    announce();
  });
  setRadius(windowRadius);
  root.dataset.ready = "true";

  return {
    destroy() {
      listeners.abort();
      if (frame) cancelAnimationFrame(frame);
      activeAnimations.forEach(animation => animation.cancel());
      root.replaceChildren();
    },
  };
}

import { INITIAL_RESISTANCE, SETTINGS, SUPPLY, solveBridge } from "./model.js";

const resistors = [
  { side: "左上", x: 142, y: 96 },
  { side: "左下", x: 142, y: 218 },
  { side: "右上", x: 418, y: 96 },
  { side: "右下", x: 418, y: 218 },
];

const outerPaths = [
  "M280 32H142V156",
  "M142 156V280H280",
  "M280 32H418V156",
  "M418 156V280H280",
];
const arrowPositions = [[198, 32, 180], [187, 280, 0], [362, 32, 0], [373, 280, 180]];
const arrow = "M-8 -5L0 0L-8 5";

export async function mount(root, { math = window.SiteMath } = {}) {
  root.innerHTML = `
    <div class="rb-art">
      <div class="rb-diagram">
        <svg viewBox="0 0 560 312" class="rb-circuit" aria-hidden="true">
          <g class="rb-wire">
            ${outerPaths.map(d => `<path d="${d}"/>`).join("")}
            <path class="rb-joined" d="M142 156H418"/>
            <path class="rb-broken" d="M142 156H258m44 0H418m-160 0 31-17"/>
            <circle cx="258" cy="156" r="3" class="rb-broken"/>
            <circle cx="302" cy="156" r="3" class="rb-broken"/>
          </g>
          <g class="rb-contacts">
            <circle cx="280" cy="32" r="5"/><circle cx="280" cy="280" r="5"/>
          </g>
          <g class="rb-flows">
            ${outerPaths.map((d, index) => {
              const [x, y, angle] = arrowPositions[index];
              return `<g class="rb-branch" data-branch="${index}">
                <path class="rb-route" d="${d}"/>
                <path class="rb-arrow" d="${arrow}" transform="translate(${x} ${y}) rotate(${angle})"/>
                ${'<circle class="rb-particle" r="2.7"/>'.repeat(3)}
              </g>`;
            }).join("")}
            <g class="rb-middle"><path class="rb-route" d="M142 156H418"/>
              <path class="rb-middle-line" d="M200 156H360"/>
              <path class="rb-arrow rb-east" d="${arrow}" transform="translate(356 156) scale(1.15)"/>
              <path class="rb-arrow rb-west" d="${arrow}" transform="translate(204 156) rotate(180) scale(1.15)"/>
              ${'<circle class="rb-particle" r="3.1"/>'.repeat(3)}
              <circle class="rb-equilibrium" cx="280" cy="156" r="7"/>
            </g>
          </g>
          <circle class="rb-left-mark" cx="142" cy="156" r="7"/>
          <path class="rb-right-mark" d="M418 147l9 9-9 9-9-9z"/>
        </svg>
        <span class="rb-terminal rb-supply" data-tex="10\\,\\mathrm{V}"></span>
        <span class="rb-terminal rb-ground" data-tex="0\\,\\mathrm{V}"></span>
        ${resistors.map(({ side, x, y }, index) => `
          <button type="button" class="rb-resistor" data-resistor="${index}"
            style="--x:${x / 5.6}%;--y:${y / 3.12}%;" aria-label="${side}の抵抗"></button>`).join("")}
        <button type="button" class="rb-switch" aria-pressed="true">中央の接続</button>
      </div>
      <div class="rb-readout">
        <div class="rb-scale-name">二点の電位</div>
        <div class="rb-levels">
          <svg viewBox="0 0 560 105" class="rb-meter" aria-hidden="true">
            <g class="rb-ruling"><path d="M92 16H468M92 50H468M92 84H468"/><path d="M280 16V84"/></g>
            <path class="rb-link"/>
            <g class="rb-left-level"><path d="M98 0H239"/><circle class="rb-left-mark" cx="142" cy="0" r="6"/></g>
            <g class="rb-right-level"><path d="M321 0H462"/><path class="rb-right-mark" d="M418 -7l7 7-7 7-7-7z"/></g>
          </svg>
          <span class="rb-scale-cap rb-ceiling">10</span><span class="rb-scale-cap rb-floor">0</span>
        </div>
        <div class="rb-values">
          <div class="rb-value rb-value-left">左 <output aria-label="左の電位"></output></div>
          <span class="rb-unit" data-tex="\\mathrm{V}"></span>
          <div class="rb-value rb-value-right">右 <output aria-label="右の電位"></output></div>
        </div>
      </div>
      <div class="rb-tools" data-control-strip>
        <button type="button" data-control="quiet" class="rb-motion" aria-pressed="true" data-playback-control>粒を動かす</button>
        <button type="button" data-control="quiet" class="rb-reset">はじめに戻す</button>
        <span class="rb-status" role="status"></span>
      </div>
    </div>`;

  const find = selector => root.querySelector(selector);
  const diagram = find(".rb-diagram");
  const switchButton = find(".rb-switch");
  const motion = find(".rb-motion");
  const reset = find(".rb-reset");
  const status = find(".rb-status");
  const buttons = [...root.querySelectorAll("[data-resistor]")];
  const meter = {
    left: find(".rb-left-level"), right: find(".rb-right-level"), link: find(".rb-link"),
    leftValue: find(".rb-value-left output"), rightValue: find(".rb-value-right output"),
  };
  const tracks = [...root.querySelectorAll(".rb-branch, .rb-middle")].map(group => {
    const path = group.querySelector(".rb-route");
    return { path, length: path.getTotalLength(), particles: [...group.querySelectorAll(".rb-particle")], phase: 0 };
  });
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const listeners = new AbortController();
  const on = (element, type, action) => element.addEventListener(type, action, { signal: listeners.signal });
  const duration = 720;
  let resistances = [...INITIAL_RESISTANCE];
  let closed = true;
  let moving = !reducedMotion.matches;
  let target = solveBridge(resistances, closed);
  let displayed = target;
  let transition;
  let raf = 0;
  let lastTime = 0;
  let visible = true;

  function draw(state, delta = 0) {
    const current = state.current[4];
    const direction = closed ? current === 0 ? "balanced" : current > 0 ? "right" : "left" : "open";
    diagram.dataset.flow = direction;
    const left = 84 - state.left * 68 / SUPPLY;
    const right = 84 - state.right * 68 / SUPPLY;
    meter.left.setAttribute("transform", `translate(0 ${left})`);
    meter.right.setAttribute("transform", `translate(0 ${right})`);
    meter.link.setAttribute("d", `M142 ${left}L418 ${right}`);

    for (const [index, track] of tracks.entries()) {
      const speed = state.current[index];
      const active = moving && (index !== 4 || closed) && speed !== 0;
      track.phase = (track.phase + Math.sign(speed) * (26 + 12 * Math.abs(speed)) * delta / 1000 + track.length) % track.length;
      track.particles.forEach((particle, index) => {
        particle.style.visibility = active ? "visible" : "hidden";
        if (!active) return;
        const point = track.path.getPointAtLength((track.phase + index * track.length / 3) % track.length);
        particle.setAttribute("cx", point.x);
        particle.setAttribute("cy", point.y);
      });
    }
  }

  function announce() {
    meter.leftValue.value = target.left.toFixed(2);
    meter.rightValue.value = target.right.toFixed(2);
    status.textContent = {
      open: "中央は開放",
      balanced: "中央の電流は零",
      right: "中央は右へ",
      left: "中央は左へ",
    }[diagram.dataset.flow];
    root.dataset.settled = "true";
  }

  function requestFrame() {
    if (!raf && (transition || (visible && moving))) raf = requestAnimationFrame(frame);
  }

  function frame(now) {
    raf = 0;
    const delta = lastTime ? Math.min(now - lastTime, 40) : 0;
    lastTime = now;
    if (transition) {
      const elapsed = Math.min(1, (now - transition.start) / duration);
      const t = 1 - (1 - Math.max(0, elapsed)) ** 3;
      const lerp = (a, b) => a + (b - a) * t;
      displayed = elapsed === 1 ? target : {
        left: lerp(transition.from.left, target.left),
        right: lerp(transition.from.right, target.right),
        current: transition.from.current.map((value, index) => lerp(value, target.current[index])),
      };
      if (elapsed === 1) {
        transition = undefined;
        draw(displayed, delta);
        announce();
        requestFrame();
        return;
      }
    }
    draw(displayed, delta);
    requestFrame();
  }

  function update(animate = true) {
    target = solveBridge(resistances, closed);
    for (const [index, button] of buttons.entries()) {
      const value = resistances[index];
      button.textContent = value;
      button.setAttribute("aria-label", `${resistors[index].side}の抵抗 ${value} オーム`);
    }
    switchButton.setAttribute("aria-pressed", String(closed));
    root.dataset.settled = "false";
    if (animate && !reducedMotion.matches) {
      transition = { from: displayed, start: performance.now() };
    } else {
      transition = undefined;
      displayed = target;
      draw(displayed);
      announce();
    }
    requestFrame();
  }

  function step(index, increment, wrap) {
    const current = SETTINGS.indexOf(resistances[index]);
    const next = current + increment;
    const position = wrap
      ? (next + SETTINGS.length) % SETTINGS.length
      : Math.max(0, Math.min(next, SETTINGS.length - 1));
    if (position === current) return;
    resistances[index] = SETTINGS[position];
    update();
  }

  await math.ready;
  await math.render(root);

  for (const [index, button] of buttons.entries()) {
    on(button, "click", () => step(index, 1, true));
    on(button, "keydown", event => {
      if (["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"].includes(event.key)) {
        event.preventDefault();
        step(index, ["ArrowUp", "ArrowRight"].includes(event.key) ? 1 : -1, false);
      }
    });
  }
  on(switchButton, "click", () => {
    closed = !closed;
    update(false);
  });
  on(reset, "click", () => {
    resistances = [...INITIAL_RESISTANCE];
    closed = true;
    update(false);
  });
  on(motion, "click", () => {
    moving = !moving;
    motion.setAttribute("aria-pressed", String(moving));
    draw(displayed);
    requestFrame();
  });
  on(reducedMotion, "change", () => {
    moving = !reducedMotion.matches;
    motion.setAttribute("aria-pressed", String(moving));
    update(false);
  });

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    lastTime = 0;
    requestFrame();
  });
  observer.observe(diagram);
  motion.setAttribute("aria-pressed", String(moving));
  update(false);
  root.dataset.ready = "true";

  return {
    destroy() {
      listeners.abort();
      observer.disconnect();
      cancelAnimationFrame(raf);
      delete root.dataset.ready;
      delete root.dataset.settled;
      root.replaceChildren();
    },
  };
}

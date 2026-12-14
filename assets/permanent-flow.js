// A slowly travelling ribbon, twisted locally without moving the gallery.
(() => {
  const canvas = document.querySelector("#kyokusui");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const colors = ["#367a95", "#4987ac", "#44998e", "#788cab", "#b69c69"];
  let w, h, scale, narrow, frame, last = 0, time = 0;
  let x = 0, y = 0, targetX = 0, targetY = 0, twist = 0, impulse = 0;
  let interval = 1000 / 24;

  function draw() {
    ctx.clearRect(0, 0, w, h);
    const radius = Math.min(245, w * .4, h * .31);
    const r2 = radius * radius;
    const phase = time * .19;
    const amplitude = Math.min(86, h * .079);
    const step = twist > .04 ? 3 : 7;
    const count = narrow ? 30 : 48;
    // The upper tributary and widely spaced middle strands leave the text quiet.
    for (let i = -14; i < count; i++) {
      const u = i < 0 ? (i + 14) / 14 : i / count;
      const main = i >= 0;
      const color = (i + 15) % 5;
      ctx.strokeStyle = colors[color];
      ctx.globalAlpha = (main ? (narrow ? .22 : .48) : .24) * (color === 4 ? .6 : 1);
      ctx.lineWidth = main ? .72 : .62;
      ctx.beginPath();
      for (let a = -radius; a <= w + radius; a += step) {
        const s = a / w;
        const wave = Math.sin(s * 6.3 - phase + u * .94);
        const bend = Math.sin(s * 3.6 + phase * .7 - u * 1.2);
        let b = main
          ? h * .844 + amplitude * (1.62 * (u - .5) - .86 * wave + .21 * bend
              + .17 * Math.sin(s * 10 - phase * 1.4 + u * 3))
          : h * (.02 + .56 * u ** 3) + amplitude * (.72 * wave + .65 * bend);
        let px = a;
        if (twist > .001) {
          const dx = a - x, dy = b - y;
          const weight = 1 - (dx * dx + dy * dy) / r2;
          if (weight > 0) {
            // Radius-preserving rotation with zero slope at the outer edge.
            const angle = twist * weight ** 3;
            const c = Math.cos(angle), d = Math.sin(angle);
            px = x + dx * c - dy * d;
            b = y + dx * d + dy * c;
          }
        }
        ctx.lineTo(px, b);
      }
      ctx.stroke();
    }
  }

  function tick(now) {
    frame = requestAnimationFrame(tick);
    if (now - last < interval - 1) return;
    const dt = Math.min(.09, (now - last) / 1000);
    last = now;
    time += dt;
    const follow = 1 - Math.exp(-dt * 10);
    x += (targetX - x) * follow;
    y += (targetY - y) * follow;
    twist += (impulse - twist) * follow;
    impulse *= Math.exp(-dt * 1.26);
    const start = performance.now();
    draw();
    if (performance.now() - start > 12) interval = 1000 / 15;
  }

  function reset() {
    cancelAnimationFrame(frame);
    if (document.hidden) return;
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    narrow = w <= 760;
    scale = Math.min(devicePixelRatio, 1.75, Math.sqrt(2400000 / (w * h)));
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    twist = impulse = 0;
    last = performance.now();
    draw();
    if (!reduced.matches) frame = requestAnimationFrame(tick);
  }

  function stir(event) {
    if (reduced.matches || !event.isPrimary) return;
    targetX = event.clientX;
    targetY = event.clientY;
    if (twist < .04) { x = targetX; y = targetY; }
    const speed = Math.hypot(event.movementX, event.movementY);
    impulse = event.type === "pointerdown" ? 5.8 : Math.max(impulse, Math.min(5, 2.7 + speed * .1));
  }

  addEventListener("pointermove", stir, { passive: true });
  addEventListener("pointerdown", stir, { passive: true });
  addEventListener("resize", reset);
  document.addEventListener("visibilitychange", reset);
  reduced.addEventListener("change", reset);
  reset();
})();

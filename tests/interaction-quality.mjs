// Playwright only. No application hooks or runtime imports are required.
// Use a CSS selector for exactly one logical marker, not all dots in a scene.
export async function observeInteraction(page, action, { marker, expected = 1 } = {}) {
  const monitor = await page.evaluateHandle(({ marker, expected }) => {
    const intervals = [], response = [];
    let previous = performance.now(), firstInput, raf, mismatch, frames = 0;
    function input() { firstInput ??= performance.now(); }
    const events = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'input', 'keydown', 'wheel'];
    for (const name of events) window.addEventListener(name, input, { capture: true, passive: true });
    function tick() {
      const now = performance.now();
      if (firstInput !== undefined) {
        response.push(now - firstInput);
        firstInput = undefined;
      }
      intervals.push(now - previous);
      previous = now;
      frames++;
      if (marker && !mismatch) {
        const count = document.querySelectorAll(marker).length;
        if (count !== expected) mismatch = { frame: frames, count, expected };
      }
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
    return async () => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      cancelAnimationFrame(raf);
      for (const name of events) window.removeEventListener(name, input, true);
      return { intervals, response, mismatch };
    };
  }, { marker, expected });
  let samples;
  try {
    await action();
    samples = await monitor.evaluate(stop => stop());
  } finally {
    if (!samples) await monitor.evaluate(stop => stop()).catch(() => {});
    await monitor.dispose();
  }
  return summarizeInteraction(samples);
}

export function summarizeInteraction({ intervals, response, mismatch }) {
  if (mismatch) throw Error('marker count mismatch ' + JSON.stringify(mismatch));
  const stats = values => {
    if (!values.length) return { count: 0, p95: null, max: null, over100: 0 };
    const sorted = [...values].sort((a, b) => a - b);
    return { count: values.length, p95: Math.round(sorted[Math.ceil(sorted.length * .95) - 1]),
      max: Math.round(sorted.at(-1)), over100: sorted.filter(ms => ms >= 100).length };
  };
  // A scheduling diagnostic, not display latency. CI hardware varies.
  return { frameMs: stats(intervals), inputToRafMs: stats(response),
    review: intervals.filter(ms => ms >= 100).length >= 2 || response.some(ms => ms >= 100) };
}

// One ordered, open, smooth span in model space. Split at intentional corners.
// For planar simple arcs also check strict crossings of non-neighbouring segments.
export function checkBoundary(points, { maxTurnDeg, simple2D = false }) {
  const dim = points[0]?.length;
  if (points.length < 3 || ![2, 3].includes(dim) || (simple2D && dim !== 2) ||
      !(maxTurnDeg > 0 && maxTurnDeg <= 180)) throw Error('invalid boundary parameters');
  const orient = (a, b, c) => (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0]);
  let last;
  for (let i = 0; i < points.length; i++) {
    const b = points[i];
    if (b.length !== dim || !b.every(Number.isFinite)) throw Error('invalid point ' + i);
    if (i === 0) continue;
    const a = points[i-1], v = Array.from(b, (x, j) => x - a[j]);
    const length = Math.hypot(...v);
    if (!length) throw Error('collapsed edge ' + i);
    const unit = v.map(x => x / length);
    if (last && unit.reduce((sum, x, j) => sum + x * last[j], 0) < Math.cos(maxTurnDeg * Math.PI / 180) - 1e-12)
      throw Error('sharp turn at ' + (i-1));
    if (simple2D) for (let j = 1; j < i-1; j++) {
      const c = points[j-1], d = points[j];
      if (orient(a,b,c)*orient(a,b,d) < 0 && orient(c,d,a)*orient(c,d,b) < 0)
        throw Error('crossing at edges ' + j + ', ' + i);
    }
    last = unit;
  }
}

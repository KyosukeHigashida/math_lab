// Playwright only. No application hooks or runtime imports are required.
// Use a CSS selector for exactly one logical marker, not all dots in a scene.
export async function observeInteraction(page, action, { marker, expected = 1 } = {}) {
  const monitor = await page.evaluateHandle(installSampler, { marker, expected });
  try {
    await action();
    const samples = await monitor.evaluate(async sampler => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return sampler.take();
    });
    return summarizeInteraction(samples);
  } finally {
    await monitor.evaluate(sampler => sampler.stop()).catch(() => {});
    await monitor.dispose();
  }
}

// Install before page scripts in the suite so reloads start a fresh sample.
// Standalone calls get a private handle for just one uninterrupted gesture.
export function installSampler({ marker, expected, suite } = {}) {
  if (suite && (window !== window.top || !location.pathname.includes('/works/'))) return;
  const nowMs = performance.now.bind(performance);
  const next = window.requestAnimationFrame.bind(window);
  const cancel = window.cancelAnimationFrame.bind(window);
  const intervals = [], response = [];
  let previous = nowMs(), firstInput, raf, mismatch, frames = 0;
  function input() { firstInput ??= nowMs(); }
  const events = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'input', 'keydown', 'wheel'];
  for (const name of events) window.addEventListener(name, input, { capture: true, passive: true });
  function tick() {
    const now = nowMs();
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
    raf = next(tick);
  }
  raf = next(tick);
  const sampler = {
    take() {
      firstInput = undefined;
      previous = nowMs();
      return { intervals: intervals.splice(0), response: response.splice(0), mismatch };
    },
    stop() {
      cancel(raf);
      for (const name of events) window.removeEventListener(name, input, true);
    },
  };
  if (suite) window[Symbol.for('quivarium.test.sampler')] = sampler;
  else return sampler;
}

export function readScenarioTiming() {
  return window[Symbol.for('quivarium.test.sampler')].take();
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

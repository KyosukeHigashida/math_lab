import { phaseAt, smoothStep, stepSample, wrap } from '../model.js';

const TAU = 2 * Math.PI;
const ink = '#211d19';

export function buildPlate(canvas) {
  const context = canvas.getContext('2d');
  let width, height, density, radius, length, paper;

  function resize(n) {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    density = Math.min(devicePixelRatio, 2.5);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    const span = Math.min(width, height);
    const spread = Math.min(1, Math.max(0, (n - 12) / 30));
    radius = span * (.277 + .038 * spread);
    length = span * (.166 - .043 * spread);
    paper = getComputedStyle(document.body).backgroundColor;
  }

  function base(n, site) {
    const theta = TAU * site / n;
    return [width / 2 + radius * Math.sin(theta), height / 2 - radius * Math.cos(theta)];
  }

  function scene({ n, k, steps, mode, motion, transition }) {
    return Array.from({ length: n }, (_, j) => {
      const sample = stepSample(n, k, steps, j, mode, motion?.direction ?? 0, motion?.progress ?? 0);
      const p = base(n, sample.site);
      let a = sample.angle;
      if (transition) {
        const from = transition.from[j];
        a = from + smoothStep(transition.progress) * Math.atan2(Math.sin(a - from), Math.cos(a - from));
      }
      return { p, a, turn: sample.turn, q: [p[0] + length * Math.cos(a), p[1] - length * Math.sin(a)] };
    });
  }

  function triangle(p, q, r, color, opacity = 1) {
    context.globalAlpha = opacity;
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(...p);
    context.lineTo(...q);
    context.lineTo(...r);
    context.closePath();
    context.fill();
    context.globalAlpha = 1;
  }

  function dot(p, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(...p, r, 0, TAU);
    context.fill();
  }

  function arrow({ p, q, a }, n, lineWidth) {
    context.beginPath();
    context.moveTo(...p);
    context.lineTo(...q);
    context.strokeStyle = ink;
    context.lineWidth = lineWidth;
    context.stroke();
    const l = Math.min(n > 32 ? 6 : 10, length * .17);
    const tip = b => [q[0] - l * Math.cos(b), q[1] + l * Math.sin(b)];
    triangle(q, tip(a - .33), tip(a + .33), ink);
  }

  function draw(state) {
    const { n, k, steps, mode, motion, focus, alpha } = state;
    const values = scene(state);
    const rotating = mode === 'rotate';
    const strength = alpha * Math.min(1, (14 / n) ** .55);
    const pointSize = Math.max(1.5, Math.min(3.15, 34 / n));
    context.setTransform(density, 0, 0, density, 0, 0);
    context.clearRect(0, 0, width, height);
    if (strength > 0) {
      context.globalCompositeOperation = 'multiply';
      for (const [j, {p, q}] of values.entries()) {
        const next = values[(j + 1) % n];
        triangle(p, q, next.q, '#ff3908', .95 * strength);
        triangle(p, next.p, next.q, '#77746e', .37 * strength);
      }
    }
    context.globalCompositeOperation = 'source-over';
    for (const [j, {p, a, turn}] of values.entries()) {
      if (motion && !rotating) dot(base(n, j), pointSize, '#211d1855');
      if (motion && rotating && turn) {
        context.beginPath();
        context.arc(...p, Math.min(length * .33, radius * Math.PI / n * .68), -phaseAt(n, k, steps, j), -a, turn > 0);
        context.lineWidth = .9;
        context.strokeStyle = '#291c18a0';
        context.stroke();
      }
      if (!motion && focus === j) {
        context.beginPath();
        context.arc(...p, length, 0, TAU);
        context.moveTo(...p);
        context.lineTo(p[0] + length, p[1]);
        context.strokeStyle = '#352c2560';
        context.lineWidth = .8;
        context.stroke();
      }
    }
    for (const value of values) {
      arrow(value, n, n > 32 ? .8 : 1.1);
      dot(value.p, pointSize, '#191613');
    }
    const selected = values[motion ? (rotating ? 0 : wrap(steps, n)) : focus];
    if (selected) {
      arrow(selected, n, 1.85);
      dot(selected.p, pointSize + 2, paper);
      dot(selected.p, pointSize + .3, '#191511');
      dot(selected.q, 5, paper);
      dot(selected.q, 3.25, '#ed390c');
    }
  }

  function hit(state, x, y) {
    let nearest = Math.max(16, length * .25), index = -1;
    for (const [j, {p, q}] of scene(state).entries()) {
      for (const [px, py] of [p, q]) {
        const distance = Math.hypot(x - px, y - py);
        if (distance < nearest) { nearest = distance; index = j; }
      }
    }
    return index;
  }
  return { resize, draw, scene, hit };
}

const { min, max, sin, cos, floor, PI } = Math,
  clamp = (x) => min(1, max(0, x)),
  ease = (t) => t * t * (3 - 2 * t),
  mix = (a, b, t) => a + (b - a) * t;
// The package starts with a padded JSON header followed by four little-endian arrays.
export function decodeGeometry(buffer) {
  const size = new DataView(buffer).getUint32(0, true);
  const data = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size)));
  let start = 4 + size;
  const [f, net, a, poses] = data.bytes.map((bytes, i) => {
    const ArrayType = i < 2 ? Uint16Array : Int16Array;
    const values = new ArrayType(buffer, start, bytes / 2);
    start += bytes;
    return values;
  });
  if (start !== buffer.byteLength) throw Error("Invalid surface data");
  return { ...data, f, net, a, seq: { ...data.seq, poses } };
}
export const pairCount = (g) => max(1, 2 * g);
export const pairEdge = (k) => 4 * floor(k / 2) + (k % 2);
export function makeGenus(g, d) {
  if (g > 1) {
    const a = d.a,
      n = a.length / (3 * d.count),
      kk = d.s.length,
      top = d.count - 1,
      warp = d.warp;
    const sides = Array.from({ length: kk }, (_, i) => d.s[(i + kk - 1) % kk]);
    return {
      seq: d.seq,
      f: d.f,
      net: d.net,
      sides,
      n,
      at(t, p) {
        // Keyframes jointly fair the paired boundaries and their surrounding mesh.
        // One arclength clock drives every vertex in both directions.
        const h = t * (warp.length - 1),
          j0 = min(floor(h), warp.length - 2);
        const x = mix(warp[j0], warp[j0 + 1], h - j0),
          i = min(top - 1, floor(x)),
          r = x - i,
          b = r * r,
          c = b * r,
          A = 2 * c - 3 * b + 1,
          B = 3 * b - 2 * c,
          C = c - 2 * b + r,
          D = c - b;
        for (let k = 0, j = i * p.length; k < p.length; k++, j++) {
          let u = a[j],
            v = a[j + p.length];
          p[k] =
            (A * u +
              B * v +
              C * (i ? (v - a[j - p.length]) * 0.5 : v - u) +
              D * (i < top - 1 ? (a[j + 2 * p.length] - u) * 0.5 : v - u)) /
            30000;
        }
      },
    };
  }
  const h = g ? 60 : 66,
    w = 100,
    f = [],
    net = [],
    get = (i, j) => (!g && (j === 0 || j === h) ? j * (w + 1) : i + j * (w + 1));
  for (let i = 0; i <= w; i++)
    for (let j = 0; j <= h; j++) {
      let a = get(i, j),
        b = get(i + 1, j),
        c = get(i, j + 1),
        d = get(i + 1, j + 1);
      if (i < w && j < h) {
        if (a !== b) f.push(a, b, c);
        if (c !== d) f.push(b, d, c);
      }
      if (i < w && j % 6 === 0) net.push(a, b);
      if (j < h && i % 5 === 0) net.push(a, c);
    }
  const seq = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i));
  let sides = g
    ? [
        seq(w, (i) => get(i, 0)),
        seq(h, (j) => get(w, j)),
        seq(w, (i) => get(w - i, h)),
        seq(h, (j) => get(0, h - j)),
      ]
    : [seq(h, (j) => get(w, j)), seq(h, (j) => get(0, h - j))];
  return {
    n: (w + 1) * (h + 1),
    f,
    net,
    sides,
    at(t, p) {
      const k = 1 - ease(clamp(t / 0.5)),
        l = 1 - ease(clamp((t - 0.5) / 0.5)),
        scale = mix(1 / 1.44, 0.86 / PI, 1 - k),
        e = ease(1 - l);
      for (let j = 0; j <= h; j++)
        for (let i = 0; i <= w; i++) {
          const u = ((i / w) * 2 - 1) * PI,
            v = ((j / h) * 2 - 1) * PI;
          let x, y, z;
          if (g) {
            const a = u * k,
              b = v * l,
              r = 0.44;
            const offset = (l ? (r * sin(b)) / l : r * v) * mix(1, 1 / r, e);
            const z0 = l ? (r * (1 - cos(b))) / l : 0;
            x = (k ? sin(a) / k : u) - offset * sin(a);
            y = (k ? (1 - cos(a)) / k : 0) - (k ? (1 - cos(PI * k)) / (2 * k) : 0) + offset * cos(a);
            z = z0 - r * l;
            const sc = mix(scale, Math.SQRT1_2 / PI, e);
            x *= sc;
            y *= sc;
            z *= sc;
          } else {
            const q = 1 - t,
              c = cos(v / 2),
              a = u * q;
            x = c * mix(q ? sin(a) / (q * PI) : u / PI, sin(a), q) * mix(0.77, 1, q);
            y = sin(v / 2);
            z = -c * cos(a) * q;
          }
          const m = (j * (w + 1) + i) * 3;
          p[m] = x;
          p[m + 1] = y;
          p[m + 2] = z;
        }
    },
  };
}
export function edgeInfo(g, i) {
  const k = !g ? 0 : floor(i / 4) * 2 + (i % 2),
    rev = g ? i % 4 >= 2 : i === 1;
  return {
    k,
    rev,
    name: !g ? "a" : (k % 2 ? "b" : "a") + (g > 1 ? "₁₂₃₄"[floor(k / 2)] : ""),
    mate: g ? i ^ 2 : 1 - i,
  };
}
export function pose(geo, g, stage, p) {
  const open = 1 - stage / pairCount(g);
  if (g < 2 || open === 0 || open === 1) {
    geo.at(open, p);
    return;
  }
  const d = geo.seq;
  const k = min(pairCount(g) - 1, floor(stage)),
    i = k >> 1;
  const len = d.length,
    n = p.length;
  let u = stage - k;
  if (k === 0) {
    const lead = 0.39;
    if (u < lead) {
      geo.at(1 - (1 - d.join) * ease(u / lead), p);
      return;
    }
    u = (u - lead) / (1 - lead);
  }
  const raw = d.poses;
  const a = i * len,
    b = a + len - 2;
  let j,
    r,
    cubic = false;
  if (k % 2) {
    j = b + 1;
    r = ease(u);
  } else if (u >= 0.686) {
    j = b;
    r = ease((u - 0.686) / 0.314);
  } else {
    const clock = d.clock[i],
      h = (clock.length - 1) * ease(u / 0.686);
    const m = min(clock.length - 2, floor(h)),
      x = mix(clock[m], clock[m + 1], h - m);
    j = a + min(len - 3, floor(x));
    r = a + x - j;
    cubic = true;
  }
  const h = j * n;
  if (!cubic || r === 0) {
    for (let q = 0; q < n; q++) p[q] = mix(raw[h + q], raw[h + q + n], r) / 30000;
    return;
  }
  const w = ease(r),
    left = j === a ? 0 : 0.5 * r * (1 - r) * (1 - r),
    right = j + 1 === b ? 0 : 0.5 * r * r * (r - 1);
  for (let q = 0, t = h; q < n; q++, t++) {
    let x = raw[t],
      y = raw[t + n];
    p[q] =
      (mix(x, y, w) + (left ? left * (y - raw[t - n]) : 0) + (right ? right * (raw[t + n * 2] - x) : 0)) /
      30000;
  }
}
export function edgePoint(geo, i, j, t) {
  const l = geo.sides[i],
    a = l[j],
    b = l[j + 1];
  return { a, b, c: a, u: t, v: 0, i, j, t };
}
export function pointCopies(geo, g, p) {
  if (p.i == null) return [p];
  const { i, j, t } = p,
    m = edgeInfo(g, i).mate,
    n = geo.sides[i].length - 1;
  if (j + t < 0.0001 || j + t > n - 0.0001) return g ? geo.sides.map((l, k) => edgePoint(geo, k, 0, 0)) : [p];
  return [p, edgePoint(geo, m, n - 1 - j, 1 - t)];
}

// Unit quaternions [w,x,y,z]. Left multiplication keeps the drag axes fixed
// to the screen even after turning the surface upside down.
function unit(q) {
  const length = Math.hypot(...q);
  return q.map((a) => a / length);
}
export function rotateView([w, x, y, z], dx, dy) {
  const angle = Math.hypot(dx, dy);
  if (!angle) return [w, x, y, z];
  const c = cos(angle / 2),
    s = sin(angle / 2) / angle,
    a = -dy * s,
    b = dx * s;
  return unit([c * w - a * x - b * y, c * x + a * w + b * z, c * y + b * w - a * z, c * z + a * y - b * x]);
}
export function blendView(from, to, t) {
  // q and -q describe the same view. Take the shorter path back to the net.
  const dot = from.reduce((sum, a, i) => sum + a * to[i], 0);
  const sign = dot < 0 ? -1 : 1;
  return unit(from.map((a, i) => mix(a, sign * to[i], t)));
}
export function viewMatrix([w, x, y, z]) {
  return [
    1 - 2 * (y * y + z * z),
    2 * (x * y - w * z),
    2 * (x * z + w * y),
    2 * (x * y + w * z),
    1 - 2 * (x * x + z * z),
    2 * (y * z - w * x),
    2 * (x * z - w * y),
    2 * (y * z + w * x),
    1 - 2 * (x * x + y * y),
  ];
}

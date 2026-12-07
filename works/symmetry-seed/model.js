export function orbit(n, mirror, radius, angle) {
  if (!Number.isInteger(n) || n < 2 || n > 12 || !Number.isFinite(radius) || radius < 0 || !Number.isFinite(angle)) throw new RangeError("Invalid seed");
  const images = [];
  for (const sign of mirror ? [1, -1] : [1]) for (let k = 0; k < n; k++) {
    const a = sign * angle + 2 * Math.PI * k / n;
    const point = { x: radius * Math.cos(a), y: radius * Math.sin(a), k, reflected: sign < 0, multiplicity: 1 };
    const same = images.find(p => Math.hypot(p.x - point.x, p.y - point.y) < 1e-7);
    if (same) same.multiplicity++; else images.push(point);
  }
  return { images, order: n * (mirror ? 2 : 1), stabilizer: images[0].multiplicity };
}
export function petal({x,y}) {
  return `M 0 0 Q ${x*.5-y*.24} ${y*.5+x*.24} ${x} ${y} Q ${x*.5+y*.24} ${y*.5-x*.24} 0 0 Z`;
}

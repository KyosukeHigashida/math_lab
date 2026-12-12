export const maxParticles = 1200;

export function crystallize(count, base) {
  if (!Number.isInteger(count) || count < 0 || count > maxParticles ||
      !Number.isInteger(base) || base < 2 || base > 10) {
    throw new RangeError('粒の数は0〜1200、底は2〜10の整数です。');
  }

  const particles = Array.from({ length: count }, (_, index) => ({
    id: 'p' + index, level: 0, children: []
  }));
  const stages = [];
  let active = particles;
  for (let level = 0; ; level++) {
    const quotient = Math.floor(active.length / base);
    const groups = Array.from({ length: quotient }, (_, index) => {
      const children = active.slice(index * base, (index + 1) * base);
      return { id: `b${base}-${level + 1}-${children[0].id}`, level: level + 1, children };
    });
    const remainder = active.slice(quotient * base);
    stages.push({ level, weight: base ** level, quantity: active.length, quotient, groups, remainder });
    if (!quotient) break;
    active = groups;
  }

  const columns = stages.toReversed();
  return { count, base, particles, stages, columns, digits: columns.map(stage => stage.remainder.length).join('') };
}

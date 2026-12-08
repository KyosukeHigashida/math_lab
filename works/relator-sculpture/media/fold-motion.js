// Times and paths belong to the exhibition, not to the quotient.
const profiles = {
  traced: { points: 900, edges: 800, travel: 1050, delay: 190, bend: 34, reveal: 380 },
  direct: { points: 900, edges: 1000, travel: 950, delay: 0, bend: 0, reveal: 380 },
};

export function planFold(variant, from, to, pair) {
  const profile = profiles[variant] ?? profiles.traced;
  const start = profile.points + profile.edges;
  const paths = from.map((point, i) => {
    const end = to[i];
    const [dx, dy] = end.map((value, axis) => value - point[axis]);
    const length = Math.hypot(dx, dy);
    const lead = pair?.indexOf(i) ?? -1;
    const bend = lead === -1 ? 0 : Math.min(length / 3, profile.bend) * (lead ? 1 : -1);
    const mid = [(point[0] + end[0]) / 2, (point[1] + end[1]) / 2];
    if (length) {
      mid[0] -= dy / length * bend;
      mid[1] += dx / length * bend;
    }
    return { point, end, mid, delay: lead === -1 && pair ? profile.delay : 0 };
  });
  return {
    points: profile.points,
    reveal: profile.reveal,
    start,
    end: start + profile.travel + (pair ? profile.delay : 0),
    positions(elapsed) {
      return paths.map(({ point, end, mid, delay }) => {
        const t = Math.max(0, Math.min(1, (elapsed - start - delay) / profile.travel));
        const u = t * t * (3 - 2 * t);
        return point.map((value, axis) => (1 - u) ** 2 * value + 2 * u * (1 - u) * mid[axis] + u ** 2 * end[axis]);
      });
    },
  };
}

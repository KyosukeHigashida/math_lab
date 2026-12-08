export const motions = Object.freeze(
  [
    { id: "f_1", name: "一定の速さ", tex: "f_1(t)=t", value: (t) => t },
    { id: "f_2", name: "加速する", tex: "f_2(t)=t^2", value: (t) => t * t },
    {
      id: "f_3",
      name: "途中で止まる",
      tex: "f_3(t)=\\min(2t,1)",
      value: (t) => Math.min(2 * t, 1),
    },
    {
      id: "f_4",
      name: "出発点に戻る",
      tex: "f_4(t)=4t(1-t)",
      value: (t) => 4 * t * (1 - t),
    },
  ].map(Object.freeze),
);
export function sample(motion, steps = 80) {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    return [t, motion.value(t)];
  });
}

// Equal-duration segments. Position is piecewise linear and velocity is
// constant in each open segment, with a possible jump at an interior knot.
export const initialTrack = () => [0, 0.27, 0.79, 0.54, 0.82];

export function segmentVelocities(positions) {
  const duration = 1 / (positions.length - 1);
  return positions.slice(1).map((value, i) => (value - positions[i]) / duration);
}

export function positionAt(positions, time) {
  const u = Math.max(0, Math.min(1, time)) * (positions.length - 1);
  const i = Math.min(positions.length - 2, Math.floor(u));
  return positions[i] + (positions[i + 1] - positions[i]) * (u - i);
}

export function changeVelocity(positions, i, velocity) {
  const offsets = positions.slice(i + 1);
  const desired = velocity / (positions.length - 1) - (positions[i + 1] - positions[i]);
  // Translate the whole suffix to preserve the velocities of later segments.
  const shift = Math.max(-1 - Math.min(...offsets), Math.min(1 - Math.max(...offsets), desired));
  return positions.map((x, k) => k <= i ? x : x + shift);
}

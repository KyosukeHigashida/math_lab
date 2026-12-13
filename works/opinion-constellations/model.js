export const POPULATION = 60;
export const DEFAULT_EPSILON = 0.30;
export const REFERENCE_EPSILON = 0.15;
export const LIMIT = 120;
export const CONVERGENCE = 1e-6;

export function initialOpinions(preset, seed = 40721) {
  let state = seed >>> 0;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };

  return Array.from({ length: POPULATION }, (_, i) => {
    const sample = (i + 0.16 + 0.68 * random()) / POPULATION;
    if (preset === "polar") return sample < 0.5 ? 0.05 + 0.42 * sample : 0.53 + 0.42 * sample;
    if (preset === "skew") return 0.04 + 0.92 * sample ** 2.4;
    return 0.04 + 0.92 * sample;
  });
}

export function neighborhood(opinions, index, epsilon) {
  const center = opinions[index];
  return opinions.flatMap((value, i) => Math.abs(value - center) <= epsilon ? [i] : []);
}

export function updateOpinions(opinions, epsilon) {
  const next = opinions.map((_, index) => {
    const neighbors = neighborhood(opinions, index, epsilon);
    const total = neighbors.reduce((sum, neighbor) => sum + opinions[neighbor], 0);
    return total / neighbors.length;
  });
  const displacement = next.reduce((largest, value, i) =>
    Math.max(largest, Math.abs(value - opinions[i])), 0);
  return { next, displacement, settled: displacement <= CONVERGENCE };
}

export function collectOpinions(opinions, tolerance = CONVERGENCE) {
  const order = opinions.map((value, index) => ({ value, index })).sort((a, b) => a.value - b.value);
  const groups = [];
  for (const { value, index } of order) {
    const latest = groups.at(-1);
    if (latest && value - latest.min <= tolerance) latest.members.push(index);
    else groups.push({ min: value, members: [index] });
  }
  return groups.map(({ min, members }) => ({ value: min, count: members.length, members }));
}

export function opinionHistory(initial, epsilon) {
  const history = [initial.slice()];
  let settled = false;
  for (let step = 0; step < LIMIT && !settled; step++) {
    const update = updateOpinions(history.at(-1), epsilon);
    history.push(update.next);
    settled = update.settled;
  }
  return { history, settled };
}

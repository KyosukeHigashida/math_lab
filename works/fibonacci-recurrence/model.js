export const limit = 8;

export function initial() {
  return { pair: [1, 1], history: [1, 1] };
}

export function combine(state) {
  if (state.history.length >= limit) return null;
  const [previous, last] = state.pair;
  const combined = previous + last;
  return { pair: [last, combined], history: [...state.history, combined] };
}

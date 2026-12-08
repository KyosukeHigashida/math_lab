export const limit = 8;
export const seedMin = 1;
export const seedMax = 5;

export function initial(a = 1, b = 1) {
  const pair = [a,b];
  if (pair.some(value => !Number.isInteger(value) || value < seedMin || value > seedMax)) {
    throw new RangeError("Each starting rod needs one to five pieces");
  }
  return { pair, history: [...pair] };
}

export function combine(state) {
  if (state.history.length >= limit) return null;
  const [previous, last] = state.pair;
  const combined = previous + last;
  return { pair: [last, combined], history: [...state.history, combined] };
}

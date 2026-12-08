export const primes = [5, 7, 11, 13];

export function squareMap(prime) {
  if (!primes.includes(prime)) throw new RangeError('Choose a supported odd prime');
  const fibers = Array.from({length: prime}, () => []);
  const images = fibers.map((_, x) => x * x % prime);
  for (const [x, y] of images.entries()) fibers[y].push(x);
  return { images, fibers };
}

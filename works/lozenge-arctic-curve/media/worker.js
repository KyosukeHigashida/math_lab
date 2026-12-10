import { sample } from '../model.js';

self.onmessage = ({ data: {size, seed, limit} }) => {
  const start = performance.now();
  const result = sample(size, seed, limit);
  const message = { ...result, size, seed, milliseconds: performance.now() - start };
  self.postMessage(message, result.heights ? [result.heights.buffer] : []);
};

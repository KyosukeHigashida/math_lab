import { trace } from '../model.js';

self.onmessage = ({ data: { n, seed } }) => {
  const start = performance.now();
  const rows = trace(n, seed);
  self.postMessage({ n, seed, rows, milliseconds: performance.now() - start }, [rows.buffer]);
};

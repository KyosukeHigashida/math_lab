import { solve } from './solve.js';

self.onmessage = ({ data }) => {
  try { self.postMessage({ path: solve(data) }); }
  catch { self.postMessage({ error: true }); }
};

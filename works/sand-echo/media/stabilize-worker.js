import { stabilizeBatched } from '../model.js';

self.addEventListener('message', ({ data }) => {
  const { board, side } = data;
  const result = stabilizeBatched(board, side);
  self.postMessage(result, [result.board.buffer, result.counts.buffer]);
});

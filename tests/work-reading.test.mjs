import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWorkReading } from '../scripts/work-metadata.mjs';

const reading = {
  introduction: '大きさの違う円盤を並べて、移れる場所を見比べます。',
  interpretation: ['円盤の配置を点に置き換えると、一手の移動を線で表せます。'],
  mathematicalBackground: [{ heading: '配置の数', paragraphs: ['各円盤に三つの棒の選択があります。', { tex: '3^n' }] }],
};

test('reading metadata accepts prose and structured TeX', () => {
  assert.deepEqual(validateWorkReading(reading, 'sample'), []);
});

test('reading metadata identifies missing and invalid required fields', () => {
  assert.deepEqual(validateWorkReading({ introduction: reading.introduction }, 'old', { allowMissing: true }),
    ['interpretation', 'mathematicalBackground']);
  assert.throws(() => validateWorkReading({}, 'new'), /new:.*introduction.*interpretation.*mathematicalBackground/);
  for (const [key, value] of [
    ['introduction', ' '], ['interpretation', []], ['interpretation', [' ']],
    ['mathematicalBackground', []], ['mathematicalBackground', [{ heading: '数式', paragraphs: [{ tex: 'x' }] }]],
    ['mathematicalBackground', [{ heading: '数式', paragraphs: ['説明', { tex: '' }] }]],
    ['mathematicalBackground', [{ heading: '数式', paragraphs: ['説明', { html: '<p>生のHTML</p>' }] }]],
  ]) assert.throws(() => validateWorkReading({ ...reading, [key]: value }, 'sample', { allowMissing: true }),
    new RegExp(`sample: ${key}`));
});

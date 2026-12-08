import assert from 'node:assert/strict';
import { test } from 'node:test';
import { themes, selectedTheme, validateArtDirection } from '../scripts/art-direction.mjs';

const baseline = 'a'.repeat(40);
const archive = { id: 'archive', title: '旧案', note: '元の図', baseline };
const view = { id: 'field-notes', title: '図版', note: '線と点の階層を整理', baseline, concept: 'scientific' };
const concept = { concept: 'graphic', rationale: '面を追って変化が読める' };

test('gallery retains both exhibition themes', () => {
  assert(themes.has(selectedTheme));
  assert(themes.has('legacy'));
});
test('old work, a single concept and restorable variants are valid', () => {
  validateArtDirection(undefined, 'old');
  validateArtDirection(concept, 'one');
  validateArtDirection({ ...concept, artworks: [archive, view], adopted: archive.id }, 'two');
});
test('artwork IDs, provenance and selected variant are validated', () => {
  for (const art of [
    { ...concept, concept: 'unknown' },
    { ...concept, artworks: [archive, view], adopted: 'missing' },
    { ...concept, artworks: [archive, archive], adopted: archive.id },
    { ...concept, artworks: [archive, { ...view, baseline: 'main' }], adopted: archive.id },
  ]) assert.throws(() => validateArtDirection(art, 'broken'), /broken: artDirection/);
});

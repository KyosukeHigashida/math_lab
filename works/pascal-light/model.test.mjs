import test from 'node:test';import assert from 'node:assert/strict';import {rows,lucasNonzero} from './model.js';
test('剰余三角形：独立の整数二項係数、Lucasの非零数、冪の段',()=>{
 for(const mod of [2,3,5]){const data=rows(81,mod);for(let n=0;n<=80;n++){let c=1n;for(let k=0;k<=n;k++){assert.equal(data[n][k],Number(c%BigInt(mod)));c=c*BigInt(n-k)/BigInt(k+1);}assert.equal(data[n].filter(Boolean).length,lucasNonzero(n,mod));assert.deepEqual(data[n],[...data[n]].reverse());}for(let p=mod;p<=80;p*=mod)assert.equal(data[p].filter(Boolean).length,2);}
});

test('ancestor layers retain shared-parent edges, clip the sides, and reach row zero', async () => {
  const { parentCells, ancestryLayers } = await import('./model.js');
  assert.deepEqual(parentCells(27, 0), [{ row: 26, column: 0 }]);
  assert.deepEqual(parentCells(27, 27), [{ row: 26, column: 26 }]);
  assert.deepEqual(ancestryLayers(2, 1, 5).map((layer) => layer.length), [2, 2]);
  const layers = ancestryLayers(255, 127, 4);
  assert.deepEqual(layers.map((layer) => layer.length), [2, 4, 6, 8]);
  const model = rows(256, 3);
  for (const { child, parent } of layers.flat()) {
    assert.equal(parent.row, child.row - 1);
    assert(parent.column === child.column || parent.column === child.column - 1);
    assert.ok(model[parent.row][parent.column] >= 0);
  }
});

test('Lucas digit factors match Pascal residues across all 256 displayed rows', async () => {
  const { lucasFactors, lucasBlock } = await import('./model.js');
  for (const prime of [2, 3, 5]) {
    const data = rows(256, prime);
    for (let n = 0; n < data.length; n++) {
      for (let k = 0; k <= n; k++) {
        const factors = lucasFactors(n, k, prime);
        assert.equal(factors.reduce((product, factor) => product * factor.value % prime, 1), data[n][k]);
        for (let place = 0; place < factors.length; place++) {
          const block = lucasBlock(n, k, prime, place);
          const motif = data[n - block.rowStart][k - block.columnStart] ?? 0;
          assert.equal(block.multiplier * motif % prime, data[n][k]);
        }
      }
    }
  }
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eigenvalues, hermitian, matrixTime, normalStream, scaleEdge, SIZES, STEPS, trace, unscaleEdge, update } from './model.js';
import { initial } from './media/initial.js';

function close(a,b,tolerance = 1e-9) {
  assert(Math.abs(a-b) <= tolerance, `${a} vs ${b}`);
}

test('a two-by-two complex Hermitian block gives the analytic square-root eigenvalues', () => {
  const matrix = hermitian(2);
  matrix.real.set([3,1,1,1]);
  matrix.imaginary.set([0,2,-2,0]);
  const [lo,hi] = eigenvalues(matrix);
  close(lo,2 - Math.sqrt(6));
  close(hi,2 + Math.sqrt(6));
  const zero = eigenvalues(hermitian(6));
  assert(zero.every(value => value === 0));
});

test('OU transition applies the exact stationary diagonal and off-diagonal scales', () => {
  const diagonal = 1 / Math.sqrt(2);
  const offDiagonal = 1 / 2;
  const matrix = hermitian(2);
  const normals = [1,2,-3,4];
  update(matrix,Infinity,(() => { let index = 0; return () => normals[index++]; })());
  close(matrix.real[0],diagonal);
  close(matrix.real[1],2 * offDiagonal);
  close(matrix.imaginary[1],-3 * offDiagonal);
  close(matrix.real[3],4 * diagonal);
  assert.equal(matrix.imaginary[1],-matrix.imaginary[2]);
  assert.equal(matrix.real[1],matrix.real[2]);
  const saved = matrix.real.slice();
  const times = .45;
  update(matrix,times,()=>1);
  const factor = Math.exp(-times/2);
  const noise = Math.sqrt(1 - Math.exp(-times));
  close(matrix.real[0],factor * saved[0] + diagonal * noise);
  close(matrix.real[1],factor * saved[1] + offDiagonal * noise);
});

test('ordered eigenvalues preserve independent trace and squared-norm invariants', () => {
  for (const n of SIZES) {
    const matrix = hermitian(n);
    const normal = normalStream(8249);
    for (const time of [Infinity,.0003,.47,1.23]) {
      update(matrix,time,normal);
      const values = eigenvalues(matrix);
      assert.equal(values.length,n);
      assert(values.every((x,i) => i === 0 || x >= values[i-1]));
      const diagonal = matrix.real.filter((_,i) => i % (n+1) === 0);
      close(values.reduce((sum,x) => sum + x,0),diagonal.reduce((sum,x) => sum + x,0));
      const square = matrix.real.reduce((sum,re,i) => sum + re*re + matrix.imaginary[i]**2,0);
      close(values.reduce((sum,x) => sum + x*x,0),square);
    }
  }
});

test('edge space and time units preserve the same observations', () => {
  for (const n of SIZES) {
    close(scaleEdge(2,n),0);
    close(scaleEdge(2 - n**(-2/3),n),-1);
    close(unscaleEdge(scaleEdge(1.52,n),n),1.52);
    close(matrixTime(1,n) * n**(1/3),2);
  }
});

test('fixed-seed trace can regenerate the initial GUE sample', () => {
  const {n,seed,rows} = initial;
  const actual = trace(n,seed);
  assert.equal(rows.length,(STEPS+1)*n);
  assert(actual.every((x,i) => Math.abs(x-rows[i]) < 5.01e-11));
  assert.deepEqual(trace(6,seed,8),trace(6,seed,8));
  assert.notDeepEqual(trace(6,seed,8),trace(6,seed+1,8));
});

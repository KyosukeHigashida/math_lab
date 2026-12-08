export default async function ({ page, work, assert }) {
  const main = work.getByRole('application', { name: '観察盤のスピン格子' });
  const reference = work.getByRole('application', { name: '比較盤のスピン格子' });
  const snapshot = target => target.evaluate(node => node.toDataURL());
  assert.equal(await work.getAttribute('data-mode'), 'one');
  assert.equal(await reference.count(), 0);
  const initial = await snapshot(main);
  const singleWidth = (await main.boundingBox()).width;

  await work.getByRole('radio', { name: '二盤を比較' }).check();
  assert.equal(await snapshot(reference), initial);
  assert((await main.boundingBox()).width < singleWidth);
  await work.getByRole('slider', { name: '観察盤の温度' }).fill('3.8');
  await main.press('.');
  assert.equal(await work.getAttribute('data-result'), String(112 ** 2));
  assert.equal(await snapshot(main), await snapshot(reference));

  await work.getByRole('radio', { name: '拡大', exact: true }).check();
  assert.equal(await main.getAttribute('width'), String(15 * 24));
  const map = work.getByRole('application', { name: '拡大位置の見取り図' });
  const beforePan = await snapshot(main);
  await map.press('ArrowRight');
  assert.notEqual(await snapshot(main), beforePan);
  const observation = work.locator('.spin-observation');
  await work.getByRole('button', { name: '次の局所提案' }).click();
  const candidate = await work.getAttribute('data-candidate');
  assert.notEqual(candidate, '');
  assert.equal(await work.getAttribute('data-phase'), 'proposal');
  assert.match(await observation.textContent(), /同じ向きの隣/);
  assert.equal(await work.locator('.spin-decision[data-verdict=candidate]:visible').count(), 2);
  await work.getByRole('radio', { name: '一盤を観察' }).check();
  assert.equal(await work.getAttribute('data-candidate'), candidate);
  await work.getByRole('radio', { name: '二盤を比較' }).check();
  assert.equal(await work.getAttribute('data-phase'), 'proposal');
  const beforeResult = Number(await work.getAttribute('data-result'));
  await work.getByRole('button', { name: '結果を見る' }).click();
  assert.equal(await work.getAttribute('data-phase'), 'result');
  assert.equal(await work.getAttribute('data-candidate'), candidate);
  assert.equal(Number(await work.getAttribute('data-result')), beforeResult + 1);
  assert.match(await observation.textContent(), /反転|そのまま/);
  assert.equal(await snapshot(main), await snapshot(reference));
  assert.equal(await work.locator('.spin-decision[data-verdict=candidate]:visible').count(), 0);

  await work.getByRole('radio', { name: '一盤を観察' }).check();
  await map.press('ArrowLeft');
  const pixels = async () => main.evaluate(canvas => {
    const context = canvas.getContext('2d');
    return Array.from({ length: 225 }, (_, index) => context.getImageData((index % 15) * 24 + 9, Math.floor(index / 15) * 24 + 9, 1, 1).data[0]);
  });
  const beforePaint = await pixels();
  const box = await main.boundingBox();
  await main.click({ position: { x: box.width / 2, y: box.height / 2 } });
  const painted = await pixels();
  assert.equal(painted.filter((pixel, i) => pixel !== beforePaint[i]).length, 1);
  assert.equal(Number(await work.getAttribute('data-result')), beforeResult + 1);
  await main.press('ArrowRight');
  await main.press('Space');
  assert.equal((await pixels()).filter((pixel, i) => pixel !== painted[i]).length, 1);

  await work.getByRole('radio', { name: '全体', exact: true }).check();
  assert.equal(await main.getAttribute('width'), '112');
  await work.getByRole('button', { name: '再生' }).click();
  await page.waitForFunction(previous => Number(document.querySelector('[data-example]').dataset.result) > previous, beforeResult + 1);
  await work.getByRole('button', { name: '一時停止' }).click();
  const stopped = await work.getAttribute('data-result');
  await page.waitForTimeout(180);
  assert.equal(await work.getAttribute('data-result'), stopped);
  await work.getByRole('button', { name: '初期状態へ' }).click();
  assert.equal(await work.getAttribute('data-result'), '0');
  assert.equal(await snapshot(main), initial);
}

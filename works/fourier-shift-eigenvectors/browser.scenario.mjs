import { readFile } from 'node:fs/promises';
import { checkWorkBackground } from '../../tests/work-background.mjs';

export default async function ({ page, work, width, browserName, assert }) {
  const canvas = work.locator('canvas');
  const controls = work.locator('.fs-foot');
  const click = selector => work.locator(selector).click();
  const state = () => work.evaluate(node => {
    const { n, k, steps, mode } = node.dataset;
    return [Number(n), Number(k), Number(steps), mode];
  });
  const pixels = () => canvas.evaluate(node => node.toDataURL());
  const finish = step => page.waitForFunction(value => {
    const work = document.querySelector('.fs-b');
    return Number(work.dataset.steps) === value && !work.hasAttribute('data-motion');
  }, step);
  const controlPositions = () => work.evaluate(node => [...node.querySelectorAll(
    '.fs-top,.fs-formula,canvas,.fs-identity,.fs-modes button,.fs-actions button,.fs-meta,.fs-keys'
  )].map(el => {
    const { x, y, width, height } = el.getBoundingClientRect();
    return [x, y + scrollY, width, height];
  }));
  assert.deepEqual(await state(), [12, 3, 0, 'shift']);
  await checkWorkBackground(work);
  assert.equal(await canvas.evaluate(el=>el.getBoundingClientRect().width),await page.evaluate(()=>document.documentElement.clientWidth));

  // Keep the actual reference isolated from the production page and its styles.
  const reference = await page.context().browser().newPage({
    viewport: page.viewportSize(),
    deviceScaleFactor: await page.evaluate(() => devicePixelRatio),
  });
  const source = new URL('../../production/ideas/2026-12-11-fourier-gallery/SHIFT-B.html', import.meta.url);
  try {
    await reference.setContent(await readFile(source, 'utf8'));
    const readyCanvas = async (tab, selector) => {
      await tab.evaluate(() => document.fonts.ready.then(() => {}));
      await tab.waitForFunction(selector => {
        const image = document.querySelector(selector);
        const density = Math.min(devicePixelRatio, 2.5);
        return image.width === Math.round(image.clientWidth * density) &&
          image.height === Math.round(image.clientHeight * density);
      }, selector);
    };
    await Promise.all([readyCanvas(page, '.fs-b canvas'), readyCanvas(reference, 'canvas')]);
    const referenceCanvas = reference.locator('canvas');
    const coverage = target => target.evaluate(surface => {
      const {width, height} = surface;
      const pixels = surface.getContext('2d').getImageData(0, 0, width, height).data;
      const mask = [];
      for (let y=0; y<height; y+=4) for (let x=0; x<width; x+=4) mask.push(pixels[(y*width+x)*4+3]>40);
      return {width,height,mask};
    });
    await reference.waitForFunction(() => {
      const art = document.querySelector('canvas');
      return art.getContext('2d').getImageData(0,0,art.width,art.height).data.some((v,i)=>i%4===3 && v>100);
    });
    const compareReference = async () => {
      const [ref, actual] = await Promise.all([coverage(referenceCanvas), coverage(canvas)]);
      assert.equal(actual.width,ref.width);
      assert(Math.abs(actual.height-ref.height)<=1, `canvas heights ${actual.height} / ${ref.height}`);
      assert(ref.mask.length>100 && ref.mask.some(v=>v));
      const filled=ref.mask.filter(Boolean).length;
      const differences=ref.mask.filter((value,i)=>value!==actual.mask[i]).length;
      assert(differences/filled<.04, `reference drawing mismatch ${differences}/${filled}`);
    };
    await compareReference();
    await reference.locator('#face').click();
    await click('[data-face]');
    await reference.waitForTimeout(650);
    await compareReference();
    await click('[data-face]');
    await page.waitForTimeout(650);
  } finally {
    await reference.close();
  }

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await controls.scrollIntoViewIfNeeded();
  const positions = await controlPositions();
  const initial = await pixels();
  await click('[data-next]');
  await page.waitForFunction(() => document.querySelector('.fs-b').dataset.motion === 'shift');
  await page.waitForFunction(initial => document.querySelector('.fs-b canvas').toDataURL() !== initial, initial);
  const shiftMiddle = await pixels();
  assert.deepEqual(await controlPositions(), positions);
  assert.deepEqual(await state(), [12, 3, 0, 'shift']);
  await click('[data-next]');
  await finish(1);
  const landing = await pixels();
  assert.notEqual(landing, shiftMiddle);
  assert.notEqual(landing, initial);
  await click('[data-reset]');
  await click('[data-mode=rotate]');
  await click('[data-next]');
  await page.waitForFunction(() => document.querySelector('.fs-b').dataset.motion === 'rotate');
  await page.waitForFunction(initial => document.querySelector('.fs-b canvas').toDataURL() !== initial, initial);
  assert.notEqual(await pixels(), shiftMiddle);
  assert.deepEqual(await controlPositions(), positions);
  await finish(1);
  assert.equal(await pixels(), landing, 'both ways of making the same step settle to the same drawing');

  await click('[data-back]');
  await click('[data-mode=shift]');
  assert.deepEqual(await state(), [12, 3, 1, 'shift']);
  await click('[data-play]');
  await page.waitForFunction(() => document.querySelector('.fs-b').dataset.motion === 'shift');
  await click('[data-play]');
  await finish(2);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [k, period] of [[3,4],[4,3],[6,2],[0,1]]) {
    await click(`.fs-keys button[value="${k}"]`);
    await click('[data-reset]');
    const starting = await pixels();
    for (let i = 0; i < period; i++) await click('[data-next]');
    assert.equal(await pixels(), starting, `k=${k} repeats after ${period} steps`);
    await click('[data-back]');
    await click('[data-next]');
    assert.equal(await pixels(), starting);
  }
  const covered = await pixels();
  await click('[data-face]');
  await page.waitForFunction(covered => document.querySelector('.fs-b canvas').toDataURL() !== covered, covered);
  assert.equal(await work.locator('[data-face]').getAttribute('aria-pressed'), 'false');
  await checkWorkBackground(work);

  await canvas.scrollIntoViewIfNeeded();
  const box = await canvas.boundingBox();
  const x = box.x + box.width * .25, y = box.y + box.height / 2;
  if (browserName === 'chromium' && width === 390) {
    const session = await page.context().newCDPSession(page);
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+box.width/6,y}]});
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await session.detach();
  } else {
    await page.mouse.move(x,y);
    await page.mouse.down();
    await page.mouse.move(x+box.width/6,y);
    await page.mouse.up();
  }
  assert.deepEqual(await state(), [12, 2, 0, 'shift']);
  await canvas.press('ArrowLeft');
  await finish(-1);
  await canvas.press('ArrowUp');
  assert.deepEqual(await state(), [13, 2, 0, 'shift']);
  for (let n = 13; n < 64; n++) await canvas.press('ArrowUp');
  assert(await work.locator('[data-plus]').isDisabled());
  const range = work.getByRole('slider', {name:'周波数'});
  await range.press('End');
  assert.deepEqual(await state(), [64, 63, 0, 'shift']);
  await canvas.press('ArrowDown');
  assert.deepEqual(await state(), [63, 0, 0, 'shift']);
  for (let n = 63; n > 2; n--) await canvas.press('ArrowDown');
  assert(await work.locator('[data-minus]').isDisabled());
  assert.deepEqual(await state(), [2, 0, 0, 'shift']);
  // A full swipe reaches the far end, a short drag can still pick one integer.
  const numbers = work.getByRole('slider', { name:'点数' });
  const swipe = async (row, dx) => {
    await row.scrollIntoViewIfNeeded();
    const b = await row.boundingBox();
    const x = b.x + b.width / 2, y = b.y + b.height / 2;
    if (browserName === 'chromium' && width === 390) {
      const session = await page.context().newCDPSession(page);
      await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
      await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx,y}]});
      await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await session.detach();
    } else {
      await page.mouse.move(x,y);
      await page.mouse.down();
      await page.mouse.move(x+dx,y,{steps:8});
      await page.mouse.up();
    }
  };
  await swipe(numbers, -200);
  assert.deepEqual(await state(), [64, 0, 0, 'shift']);
  await swipe(numbers, 15);
  assert.deepEqual(await state(), [63, 0, 0, 'shift']);
  await swipe(range, -45);
  assert.deepEqual(await state(), [63, 3, 0, 'shift']);
  await numbers.press('Home');
  assert.deepEqual(await state(), [2, 1, 0, 'shift']);
  await numbers.press('PageUp');
  await click('.fs-keys button[value="3"]');
  assert.deepEqual(await state(), [12, 3, 0, 'shift']);
  await page.waitForFunction(() => [...document.querySelectorAll('.fs-b [data-tex]')]
    .every(el => el.dataset.mathState === 'ready' && el.dataset.tex === el.dataset.renderedTex));
  assert(await page.evaluate(() => document.documentElement.scrollWidth === document.documentElement.clientWidth));
}

import { checkWorkBackground } from '../../tests/work-background.mjs';

export default async function ({ page, work, assert }) {
  const attr = name => work.getAttribute(`data-${name}`);
  const plot = work.locator('.airy-plot');
  const tracks = work.locator('.airy-edge');
  const view = work.locator('[data-transform]');
  const dot = work.locator('[data-dot]');
  const button = name => work.getByRole('button',{name,exact:true});
  const zoom = button('上端の拡大');
  const play = button('再生・停止');
  const slider = work.getByRole('slider',{name:'観察する時刻'});
  const reset = button('リセット');
  const stable = () => work.evaluate(root => {
    const rect = el => {
      const {x,y,width,height} = el.getBoundingClientRect();
      return [x+scrollX,y+scrollY,width,height];
    };
    return [root,...root.querySelectorAll('.airy-controls > *, .airy-caption,.airy-plot'),document.querySelector('.work-interpretation')].map(rect);
  });
  const assertStable = async expected => {
    const actual = await stable();
    assert.equal(actual.length,expected.length);
    actual.forEach((rect,index) => rect.forEach((value,dimension) => {
      assert(Math.abs(value - expected[index][dimension]) < .25, `layout changed for item ${index}, dimension ${dimension}`);
    }));
  };
  const waitFor = (name, value) => page.waitForSelector(`[data-example="arctic-edge-airy"][data-${name}="${value}"]`);

  await checkWorkBackground(work);
  assert.equal(await attr('n'),'16');
  assert.equal(await attr('frame'),'0');
  assert.equal(await attr('zoom'),'full');
  await plot.scrollIntoViewIfNeeded();
  const bounds = await stable();
  const before = await tracks.getAttribute('d');
  const base = await view.getAttribute('transform');

  await slider.focus();
  for (let step = 0; step < 3; step++) await slider.press('ArrowRight');
  assert.equal(await attr('frame'),'3');
  const sameX = await dot.getAttribute('cx');
  await page.emulateMedia({ reducedMotion:'no-preference' });
  await zoom.click();
  await waitFor('zooming','true');
  await page.waitForFunction(old => document.querySelector('.airy [data-transform]').getAttribute('transform') !== old,base);
  assert.equal(await attr('frame'),'3');
  assert.equal(await dot.getAttribute('cx'),sameX);
  await assertStable(bounds);
  assert.equal(await tracks.getAttribute('d'),before);
  await waitFor('zooming','false');
  assert.equal(await attr('zoom'),'edge');
  assert.equal(await dot.getAttribute('cx'),sameX);
  assert.match(await work.locator('[data-units]').textContent(),/τ/);
  assert.equal(await zoom.getAttribute('aria-pressed'),'true');

  await play.focus();
  await play.press('Space');
  await page.waitForFunction(() => Number(document.querySelector('.airy').dataset.frame) > 4);
  await play.press('Space');
  const paused = await attr('frame');
  assert.equal(await attr('playing'),'false');
  assert(await play.evaluate(el => el === document.activeElement));
  await assertStable(bounds);
  await page.waitForTimeout(80);
  assert.equal(await attr('frame'),paused);

  await slider.focus();
  await slider.press('End');
  assert.equal(await attr('frame'),'96');
  await slider.press('ArrowLeft');
  await play.click();
  await waitFor('frame','96');
  await waitFor('playing','false');
  assert.equal(await play.getAttribute('aria-pressed'),'false');
  await assertStable(bounds);

  await reset.click();
  assert.equal(await attr('frame'),'0');
  await page.emulateMedia({ reducedMotion:'reduce' });
  const plotBox = await plot.boundingBox();
  const boxY = plotBox.y + plotBox.height * .50;
  await page.mouse.move(plotBox.x + plotBox.width * .21,boxY);
  await page.mouse.down();
  await page.mouse.move(plotBox.x + plotBox.width * .7,boxY,{steps:6});
  await page.mouse.up();
  assert(Number(await attr('frame')) > 60);
  assert.equal(await attr('zoom'),'full');

  const size = work.getByRole('combobox',{name:'粒子数'});
  await size.selectOption('32');
  await waitFor('n','32');
  assert.equal(await attr('seed'),'721');
  assert.notEqual(await tracks.getAttribute('d'),before);
  await assertStable(bounds);
  await button('別の軌跡').click();
  await waitFor('seed','722');
  await reset.click();
  assert.equal(await tracks.getAttribute('d'),before);
  assert.equal(await attr('n'),'16');
  assert.equal(await attr('frame'),'0');
  assert.equal(await attr('zoom'),'full');
  await assertStable(bounds);

  const touch = await page.context().browser().newContext({
    viewport:{width:375,height:812}, hasTouch:true, reducedMotion:'reduce',
  });
  try {
    const phone = await touch.newPage();
    phone.setDefaultTimeout(5000);
    await phone.goto(page.url());
    const small = phone.locator('.airy-plot');
    await small.scrollIntoViewIfNeeded();
    const point = await phone.locator('.airy-dot').evaluate(element=>{
      const svg = element.ownerSVGElement;
      const box = svg.getBoundingClientRect();
      const center = new DOMPoint(element.cx.baseVal.value,element.cy.baseVal.value).matrixTransform(svg.getScreenCTM());
      return { x:center.x-box.x,y:center.y-box.y };
    });
    await small.tap({position:point});
    await phone.waitForSelector('.airy[data-zoom="edge"][data-zooming="false"]');
    assert(await phone.evaluate(() => document.documentElement.scrollWidth === innerWidth));
  } finally {
    await touch.close();
  }
  await checkWorkBackground(work);
}

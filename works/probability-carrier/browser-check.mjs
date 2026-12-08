import assert from "node:assert/strict";

function mid(box) {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}
async function dragTo(page, a, b) {
  await a.scrollIntoViewIfNeeded();
  const start = mid(await a.boundingBox());
  const end = mid(await b.boundingBox());
  await page.mouse.move(start.x,start.y);
  await page.mouse.down();
  await page.mouse.move(end.x,end.y,{steps:8});
  await page.mouse.up();
}
export async function check(page, r) {
  const parcel = i => r.locator(`[data-parcel="${i}"]`);
  const station = i => r.locator(`[data-station="${i}"]`);
  const route = i => r.locator(`[data-route="${i}"]`);
  const cost = () => r.getAttribute("data-cost");
  const reset = () => r.locator("[data-reset]").click();

  assert.equal(await r.locator('.pc-lab').isHidden(), true);

  await dragTo(page,parcel(1),station(2));
  assert.equal(await cost(), "1");
  await parcel(0).press("Enter");
  await station(3).press("Enter");
  assert.equal(await cost(),"6");
  await r.locator('.pc-storage summary').click();
  await r.locator('[data-save]').click();
  await r.locator('[data-compare]').check();
  await r.locator('[data-time]').fill('500');
  assert.equal(await r.getAttribute('data-transport-time'), '0.500');
  assert.equal(await r.locator('.pc-reference-mass').count(), 2);
  assert.equal(await r.locator('.pc-reference-trail').count(), 2);
  assert.equal(await r.locator('.pc-travelled').count(), 2);
  assert.match(await r.locator('[data-frame-caption]').textContent(), /同じ時刻・同じ縮尺/);
  assert(await r.locator('.pc-distributions').isVisible());
  assert.equal(await r.locator('[data-own-cost]').textContent(), '1.50');
  assert.equal(await r.locator('[data-reference-cost]').textContent(), '1.00');
  await r.locator('[data-compare-layout]').selectOption('overlay');
  assert(await r.locator('.pc-map').isVisible());
  assert.equal(await r.getAttribute('data-transport-time'), '0.500');
  assert.match(await r.locator('[data-frame-caption]').textContent(), /1\.50.*1\.00/);
  await r.locator('[data-edit-plan]').click();
  await route(0).press("Enter");
  assert.equal(await route(0).getAttribute('aria-pressed'), 'true');
  assert.equal(await route(0).locator('.pc-route-end:visible').count(), 2);
  await route(1).press("Enter");
  assert.equal(await cost(),"4");
  await r.locator('[data-saved-reference]').check();
  await r.locator('[data-time]').fill('500');
  assert.match(await r.locator('[data-frame-caption]').textContent(), /1\.00.*1\.50/);
  await r.locator('[data-mode-choice]').selectOption("dual");
  assert.equal(await r.locator('.pc-lab').isHidden(), true);
  assert.equal(await r.locator('.pc-height-controls').isVisible(), true);
  const height = r.locator('[data-height="1"]');
  const pt = mid(await height.boundingBox());
  await height.scrollIntoViewIfNeeded();
  const start = mid(await height.boundingBox());
  await page.mouse.move(start.x,start.y);
  await page.mouse.down();
  await page.mouse.move(start.x,start.y - Math.max(30,pt.y*0.12),{steps:6});
  await page.mouse.up();
  assert.equal(await r.getAttribute("data-dual-feasible"),"false");
  assert((await r.locator(".pc-feedback").textContent()).includes("超えています"));
  await r.locator("[data-certificate]").click();
  assert.equal(await r.getAttribute("data-dual-optimal"),"true");

  await r.locator('[data-mode-choice]').selectOption("position");
  await station(1).press("ArrowUp");
  assert.notEqual(await cost(),"4");
  await reset();
  await r.locator("[data-scenario]").selectOption("garden");
  assert.equal(await parcel(3).count(),1);
  await dragTo(page,parcel(3),station(5));
  assert.notEqual(await cost(),"0");
  for (const [index, target] of [[0,3],[1,4],[2,4]]) {
    await parcel(index).press('Enter');
    await station(target).press('Enter');
  }
  await r.locator('[data-compare]').check();
  await r.locator('[data-time]').fill('1000');
  assert.equal(await r.locator('[data-own-atoms] [data-mass-count="2"]').count(), 1);
  assert.equal(await r.locator('[data-reference-atoms] [data-mass-count="2"]').count(), 1);
  await r.locator("[data-scenario]").selectOption("greedy");
  assert.equal(await cost(),"0");
}

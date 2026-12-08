export default async function ({ page, work, assert }) {
  const vertex = work.locator("[data-node='3']");
  const box = await vertex.boundingBox();
  await page.mouse.click(box.x + box.width/2, box.y + box.height/2);
  assert.equal(await work.getAttribute("data-defects"), "1");
  assert.equal(await work.locator("[data-wire='3']").getAttribute("data-bad"), "true");
  const next = await work.locator("[data-node='4']").boundingBox();
  const third = await work.locator("[data-node='5']").boundingBox();
  await page.mouse.move(next.x + next.width / 2, next.y + next.height / 2);
  await page.mouse.down();
  await page.mouse.move(third.x + third.width / 2, third.y + third.height / 2, { steps: 12 });
  await page.mouse.up();
  assert.equal(await work.locator("[data-wire='5']").getAttribute("data-bad"), "true");
  await work.locator("[data-edge='5']").press("Enter");
  assert.equal(await work.getAttribute("data-defects"), "0");
  assert.equal(await work.getAttribute("data-parity"), "0");
  await work.getByRole("button", {name:"初期状態に戻す"}).click();
  assert.equal(await work.getAttribute("data-parity"), "1");
}

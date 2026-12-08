export default async function ({ page, work, assert }) {
  const vertex = work.locator("[data-node='3']");
  const box = await vertex.boundingBox();
  await page.mouse.click(box.x + box.width/2, box.y + box.height/2);
  assert.equal(await work.getAttribute("data-defects"), "1");
  assert.equal(await work.locator("[data-wire='3']").getAttribute("data-bad"), "true");
  await work.locator("[data-edge='3']").press("Enter");
  assert.equal(await work.getAttribute("data-defects"), "0");
  assert.equal(await work.getAttribute("data-parity"), "0");
  await work.getByRole("button", {name:"初期状態に戻す"}).click();
  assert.equal(await work.getAttribute("data-parity"), "1");
}

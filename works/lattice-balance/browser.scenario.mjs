import { checkPlayback, observePlayback } from "../../tests/playback-observation.mjs";
import { checkWorkBackground } from "../../tests/work-background.mjs";

export default async function ({ page, work, width, browserName, assert, settle }) {
  const stage = work.locator(".lb-stage");
  const handle = work.getByRole("button", { name: "三角形の頂点" });
  const reset = work.getByRole("button", { name: "はじめに戻す" });
  const key = work.locator(".lb-weight-key");
  const read = async () => (await work.locator("[data-reading]").allTextContents()).map(Number);
  const panel = index => work.locator(`[data-panel="${index}"]`);
  const go = index => work.locator(`[data-stage="${index}"]`).click();
  const output = (index,name) => panel(index).locator(`[data-out="${name}"]`).textContent();
  const set = (input,value) => input.evaluate((el,next)=>{
    el.value = next;
    el.dispatchEvent(new Event("input"));
  },String(value));
  const idle = () => work.locator(".lb-fill-interior").evaluate(async segment => {
    await new Promise(resolve => requestAnimationFrame(resolve));
    await Promise.all(segment.getAnimations().map(animation => animation.finished));
  });

  await page.emulateMedia({ reducedMotion:"reduce" });
  assert.deepEqual(await read(), [7, 12, 12]);
  assert(await key.isHidden());
  assert.deepEqual(await work.locator("[data-reading]").evaluateAll(outputs =>
    outputs.map(output => output.getAttribute("aria-live"))), ["off", "off", "off"]);
  await handle.press("ArrowRight");
  assert.deepEqual(await read(), [9, 8, 12]);
  assert(await key.isHidden());
  await handle.press("ArrowUp");
  assert.deepEqual(await read(), [12,8,15]);
  assert.equal(await stage.getAttribute("data-y"), "5");
  await reset.click();
  assert.deepEqual(await read(), [7,12,12]);

  await page.emulateMedia({ reducedMotion:"no-preference" });
  const motion = await work.locator(".lb-fill-interior").evaluate(el=>getComputedStyle(el).transitionDuration);
  assert.equal(motion,"0.26s, 0.26s");
  assert.equal((await work.locator(".lb-point").first().evaluate(el=>getComputedStyle(el).transitionDuration))
    .split(", ").join(" "), "0.26s 0.26s 0.26s");
  await observePlayback(work, [".lb-reset"], [".lb-stage",".lb-measures",".lb-ruler",".lb-weight-key"], [".lb-live"]);
  await handle.scrollIntoViewIfNeeded();
  const grip = await handle.boundingBox();
  const board = await stage.boundingBox();
  const x = grip.x+grip.width/2, y = grip.y+grip.height/2, unit = board.width*44/536;
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x+unit/4,y,{steps:2});
  assert.deepEqual(await read(),[7,12,12]);
  await page.mouse.move(x+unit,y,{steps:4});
  assert.equal(await stage.getAttribute("data-dragging"),"true");
  assert.deepEqual(await read(),[9,8,12]);
  await checkWorkBackground(work);
  await page.mouse.up();
  assert.equal(await stage.getAttribute("data-dragging"),"false");
  await idle();
  const sampled = await checkPlayback(page,assert);
  assert.deepEqual(sampled.text,["内側 9、境界 8、面積 12"]);
  await reset.click();
  await idle();

  if (width === 390 && browserName === "chromium") {
    const touch = await page.context().newCDPSession(page);
    await handle.scrollIntoViewIfNeeded();
    const ball = await handle.boundingBox();
    const position = { x:ball.x+ball.width/2,y:ball.y+ball.height/2 };
    await touch.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[position]});
    await touch.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{...position,x:position.x+unit}]});
    await touch.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    await touch.detach();
    assert.deepEqual(await read(),[9,8,12]);
  } else await handle.press("ArrowRight");

  await panel(0).locator("summary").click();
  await page.waitForFunction(()=>document.querySelector("[data-out=level]").textContent==="2");
  assert.equal(await output(0,"left"),"3");
  assert.equal(await output(0,"right"),"3");
  await set(panel(0).locator("[data-fraction]"),25);
  assert.equal(await output(0,"left"),"4.5");
  assert.equal(await output(0,"right"),"4.5");

  const viewport = page.viewportSize();
  if (width === 390) await page.setViewportSize({...viewport,width:320});
  await page.emulateMedia({reducedMotion:"reduce"});
  await go(1);
  const first = panel(1).locator("[data-match-weight]");
  const afterWeights = panel(1).locator("[data-match-offset]");
  assert(await afterWeights.isDisabled());
  await first.click();
  assert.match(await panel(1).locator("[data-weight-cue]").textContent(),/配置1/);
  await set(panel(1).locator("[data-weight]"),.5);
  assert.equal(await output(1,"weight0"),"13");
  assert.equal(await output(1,"weight1"),"13");
  const box = await panel(1).locator(".lbs-measure-cue").boundingBox();
  await first.click();
  assert.match(await panel(1).locator("[data-weight-cue]").textContent(),/1\/2/);
  assert((await panel(1).locator(".lbs-measure-cue").boundingBox()).height <= box.height+1);
  await set(panel(1).locator("[data-offset]"),1);
  await afterWeights.click();
  assert.match(await panel(1).locator("[data-weight-cue]").textContent(),/補正 1/);
  assert.equal(await output(1,"corrected0"),"13");
  await checkWorkBackground(work);
  await go(0);
  assert(await key.isVisible());

  await go(2);
  assert.deepEqual(await Promise.all(["area","interior","boundary"].map(name=>output(2,name))),["17","13","10"]);
  const vertex = panel(2).locator("[data-vertex='0']");
  await vertex.press("ArrowDown");
  assert.match(await vertex.getAttribute("aria-label"),/1、0$/);
  await panel(2).locator("[data-vertex-add]").click();
  assert.equal(await panel(2).locator("[data-vertex]").count(),6);
  await panel(2).locator("[data-vertex-remove]").click();
  assert.equal(await panel(2).locator("[data-vertex]").count(),5);
  await panel(2).locator("[data-outline]").selectOption("triangle");
  await checkWorkBackground(work);

  await go(3);
  const proof = panel(3);
  const next = proof.locator("[data-proof-next]"), previous = proof.locator("[data-proof-prev]");
  await proof.locator("[data-reflect]").click();
  assert(await proof.locator(".lbs-lemma-point").isVisible());
  await proof.locator("[data-lemma-case]").selectOption("primitive");
  assert.match(await proof.locator("[data-lemma-result]").textContent(),/0\.5/);
  await next.click();
  const priorFaces = Number(await output(3,"f"));
  await proof.locator("[data-mesh-step]").click();
  assert(Number(await output(3,"f"))>priorFaces);
  assert.equal(await output(3,"chi"),"1");
  const auto = proof.locator("[data-mesh-auto]");
  const toolbarPositions = () => proof.locator("[data-mesh-choice], [data-mesh-auto], [data-mesh-reset]").evaluateAll(controls =>
    controls.map(control => {
      const { x, y, width } = control.getBoundingClientRect();
      return [x, y + window.scrollY, width];
    }));
  const beforeSubdivision = await toolbarPositions();
  await auto.click();
  await page.waitForFunction(()=>document.querySelector("[data-mesh-auto]").disabled);
  assert.deepEqual(await toolbarPositions(),beforeSubdivision);
  assert.equal(await output(3,"f"),"24");
  assert.equal(await output(3,"chi"),"1");
  await next.click();
  assert.equal(await proof.locator(".lbs-face[data-edge-owner=true]").count(),2);
  assert.equal(await output(3,"incidence"),"72");
  await proof.locator("[data-edge-case='1']").click();
  assert.equal(await proof.locator(".lbs-face[data-edge-owner=true]").count(),1);
  await next.click();
  await proof.locator("[data-mesh-reset]").click();
  const correction = proof.locator("[data-proof-formulas] [data-tex]");
  assert.equal(await correction.count(),1);
  assert.equal(await output(3,"chi"),"1");
  assert.equal(await output(3,"f"),"1");
  await next.click();
  await page.waitForFunction(()=>document.querySelector("[data-proof-index]").textContent==="5 / 6");
  await settle();
  await next.click();
  await settle();
  assert.equal(await correction.last().getAttribute("data-tex"),"A=I+\\frac B2-\\chi");
  await previous.click();
  assert.equal(await proof.locator("[data-proof-index]").textContent(),"5 / 6");
  await checkWorkBackground(work);

  await go(4);
  assert.deepEqual(await Promise.all(["area","interior","boundary","chi"].map(name=>output(4,name))),["60","45","32","1"]);
  await panel(4).locator("[data-hole='0']").click();
  assert.deepEqual(await Promise.all(["area","interior","boundary","chi"].map(name=>output(4,name))),["56","36","40","0"]);
  await panel(4).locator("[data-hole='1']").click();
  assert.deepEqual(await Promise.all(["area","interior","boundary","chi"].map(name=>output(4,name))),["52","27","48","-1"]);
  await panel(4).locator("[data-hole='0']").click();
  assert.equal(await output(4,"chi"),"0");
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  const widths = await panel(4).locator("[data-tex]").evaluateAll(list=>list.map(el=>el.scrollWidth-el.clientWidth));
  assert(widths.every(overflow=>overflow<=1),`formula overflow: ${widths}`);
  await checkWorkBackground(work);

  await go(0);
  await reset.click();
  assert.deepEqual(await read(),[7,12,12]);
  if (width === 390) await page.setViewportSize(viewport);
}

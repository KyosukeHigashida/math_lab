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
  const dragTo=async(grip,svg,local)=>{
    await svg.scrollIntoViewIfNeeded();
    const rect=await grip.boundingBox();
    const start={x:rect.x+rect.width/2,y:rect.y+rect.height/2};
    const end=await svg.evaluate((node,point)=>{
      const p=new DOMPoint(...point).matrixTransform(node.getScreenCTM());
      return {x:p.x,y:p.y};
    },local);
    if(width===390 && browserName==="chromium") {
      const touch=await page.context().newCDPSession(page);
      await touch.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[start]});
      await touch.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[end]});
      await touch.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
      await touch.detach();
    } else {
      await page.mouse.move(start.x,start.y);
      await page.mouse.down();
      await page.mouse.move(end.x,end.y);
      await page.mouse.up();
    }
  };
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

  await work.locator(".lb-section-toggle").click();
  const section = work.getByRole("slider",{name:"水平断面の高さ"});
  assert.equal(await section.getAttribute("aria-valuenow"),"50");
  await section.press("ArrowDown");
  assert.equal(await section.getAttribute("aria-valuenow"),"45");
  assert.equal(await work.locator(".lb-section-read").textContent(),"3.3 = 3.3");
  await work.locator(".lb-section-toggle").click();

  const viewport = page.viewportSize();
  if (width===390) await page.setViewportSize({...viewport,width:320});
  await page.emulateMedia({reducedMotion:"reduce"});
  const picture=stage.locator("svg");
  for(const [x,y] of [[0,1],[10,1],[0,5],[10,5]]) {
    await reset.click();
    await dragTo(handle,picture,[48+44*x,258-44*y]);
    assert.equal(await stage.getAttribute("data-x"),String(x));
    assert.equal(await stage.getAttribute("data-y"),String(y));
  }
  await handle.press("ArrowRight");
  assert.equal(await stage.getAttribute("data-x"),"10");
  await reset.click();
  await go(1);
  const weight = panel(1).getByRole("slider",{name:"境界点の重み"});
  const offset = panel(1).getByRole("slider",{name:"面積に足す補正",includeHidden:true});
  assert(await offset.isDisabled());
  assert.equal(await output(1,"weight-input"),"1.00");
  assert.equal(await output(1,"weight-gap"),"2");
  for(let i=0;i<10;i++) await weight.press("ArrowLeft");
  assert.equal(await output(1,"weight0"),"13");
  assert.equal(await output(1,"weight1"),"13");
  assert.equal(await output(1,"weight-gap"),"0");
  assert(await offset.isEnabled());
  const band=panel(1).locator(".lbs-weight-composition");
  assert.equal(await band.getAttribute("data-aligned"),"true");
  const bandUnit=panel(1).locator("button[data-unit='0-0']");
  await bandUnit.focus();
  assert(await panel(1).locator("circle[data-unit='0-0']").getAttribute("data-highlight")!==null);
  for(let i=0;i<20;i++) await offset.press("ArrowRight");
  assert.equal(await band.getAttribute("data-corrected"),"true");
  await weight.press("ArrowRight");
  assert.equal(await band.getAttribute("data-corrected"),"false");
  assert(await offset.isEnabled());
  await weight.press("ArrowLeft");
  await panel(1).locator("[data-weight-pair]").selectOption("2");
  assert.equal(await output(1,"weight0"),"10");
  assert.equal(await output(1,"weight1"),"16");
  assert.equal(await output(1,"weight-gap"),"1 / 1");
  await checkWorkBackground(work);
  await go(0);
  assert(await key.isVisible());

  await go(2);
  const free=panel(2);
  assert.deepEqual(await Promise.all(["area","interior","boundary"].map(name=>output(2,name))),["17","13","10"]);
  const testPoint=await free.locator('[data-point="1,1"]').elementHandle();
  const vertex=free.locator("[data-vertex='0']");
  await vertex.press("e");
  assert(await free.locator("[data-candidate]").count()>1);
  const oldArea=await output(2,"area");
  await free.locator("[data-candidate]").first().click();
  assert.equal(await output(2,"area"),oldArea);
  assert.equal(await free.locator("[data-vertex]").count(),6);
  await free.locator("[data-vertex='1']").press("Delete");
  assert.equal(await free.locator("[data-vertex]").count(),5);
  await vertex.press("ArrowDown");
  assert.match(await vertex.getAttribute("aria-label"),/1、0$/);
  assert(await testPoint.evaluate(el=>el===document.querySelector('[data-point="1,1"]')));
  await free.locator("[data-outline]").selectOption("triangle");
  await checkWorkBackground(work);

  for(const x of [0,10]) {
    await free.locator("[data-outline]").selectOption("convex");
    await free.locator("[data-outline]").selectOption("triangle");
    await dragTo(free.locator("[data-vertex='2']"),free.locator("svg"),[18+36*x,18]);
    assert.match(await free.locator("[data-vertex='2']").getAttribute("aria-label"),new RegExp(`${x}、6$`));
  }
  await free.locator("[data-outline]").selectOption("convex");
  await free.locator("[data-outline]").selectOption("triangle");
  await go(3);
  const proof=panel(3);
  const proofTab=i=>proof.locator(`[data-proof-tab="${i}"]`);
  await proof.locator("[data-copy]").click();
  assert.equal(await proof.locator("[data-copy]").getAttribute("aria-pressed"),"true");
  await proof.locator("[data-lemma-case]").selectOption("primitive");
  assert.equal(await output(3,"triangle-area"),"0.5");
  await proof.locator("[data-vector=v]").press("ArrowLeft");
  await proof.locator("[data-vector=v]").press("ArrowLeft");
  assert.match(await proof.locator("[data-vector=v]").getAttribute("aria-label"),/−1、1|-1、1/);
  assert.equal(await output(3,"triangle-area"),"1.5");
  await proof.locator("[data-lemma-case]").selectOption("extra");
  await proof.locator("[data-lemma-case]").selectOption("primitive");
  await proof.locator("[data-vector=v]").press("ArrowDown");
  const lemmaBoard=proof.locator(".lbs-lemma-board");
  for(const radius of [3,8]) {
    await proof.locator("[data-lemma-range]").selectOption(String(radius));
    const initialView=await lemmaBoard.getAttribute("viewBox");
    for(const [x,y] of [[-radius,radius],[radius,radius],[radius,-radius],[-radius,-radius]]) {
      await dragTo(proof.locator("[data-vector=u] .lbs-lemma-grab"),lemmaBoard,[29*x,-29*y]);
      assert.equal(await proof.locator("[data-vector=u]").getAttribute("transform"),`translate(${29*x},${-29*y})`);
      assert.equal(await lemmaBoard.getAttribute("viewBox"),initialView);
      assert.equal(Number(await output(3,"det")),Math.abs(y));
    }
  }
  assert(await proofTab(2).isDisabled());
  await proofTab(1).click();
  assert.deepEqual(await Promise.all(["v","e","f","chi"].map(name=>output(3,name))),["3","3","1","1"]);
  await proof.locator("[data-mesh-step]").click();
  assert(Number(await output(3,"f"))>1);
  await proof.locator("[data-mesh-prev]").click();
  assert.equal(await output(3,"f"),"1");
  assert.match(await proof.locator("[data-mesh-status]").textContent(),/面 −[12]/);
  await proof.locator("[data-mesh-step]").click();
  assert(Number(await output(3,"f"))>1);
  await proof.locator("[data-mesh-speed]").selectOption("fast");
  const auto=proof.locator("[data-mesh-auto]");
  const toolbar=proof.locator("[data-mesh-edition] .lbs-proof-transport");
  const before=await toolbar.boundingBox();
  await auto.click();
  await page.waitForFunction(()=>document.querySelector("[data-mesh-auto]").disabled);
  assert.equal((await toolbar.boundingBox()).width,before.width);
  assert.equal(await output(3,"f"),"24");
  assert.equal(await output(3,"chi"),"1");
  assert.equal(await proofTab(1).getAttribute("aria-pressed"),"true");
  await proofTab(2).click();
  assert.equal(await output(3,"incidence"),"72");
  await proof.locator("[data-face-choice]").selectOption({index:1});
  assert.equal(await proof.locator('[data-single-face="true"]').count(),1);
  const edge=proof.locator("[data-edge-choice]");
  const selectKind=kind=>edge.evaluate((el,end)=>[...el.options].find(option=>option.textContent.endsWith(end)).value,kind);
  await edge.selectOption(await selectKind("内辺"));
  assert.equal(await proof.locator(".lbs-mesh-face[data-edge-owner=true]").count(),2);
  assert.equal(await proof.locator('[data-incidence-formula] [data-link=internal]').getAttribute("aria-pressed"),"true");
  await edge.selectOption(await selectKind("境界"));
  assert.equal(await proof.locator(".lbs-mesh-face[data-edge-owner=true]").count(),1);
  await proof.locator('[data-incidence-formula] [data-link=internal]').click();
  assert.equal(await proof.locator('[data-lb-plot="mesh"]').getAttribute("data-link"),"internal");
  await proofTab(3).click();
  const algebra=proof.locator("[data-algebra-next]");
  for(let i=0;i<3;i++) await algebra.click();
  await settle();
  assert.equal(await proof.locator("[data-algebra-index]").textContent(),"4 / 4");
  assert.deepEqual(await proof.locator("[data-proof-formulas] [data-tex]").evaluateAll(nodes=>nodes.map(node=>node.dataset.tex)),["A","=","I","+","\\frac B2","-","\\chi"]);
  await proof.locator("[data-algebra-prev]").click();
  assert.equal(await proof.locator("[data-algebra-index]").textContent(),"3 / 4");
  await checkWorkBackground(work);

  await go(4);
  const region=panel(4);
  const plot=region.locator("[data-lb-plot=boundary]");
  const vertexOn=(loop,index)=>region.locator(`[data-vertex-loop="${loop}"][data-vertex-index="${index}"]`);
  const regionCounts=()=>Promise.all(["components","chi","correction","area","interior","boundary","sum"].map(name=>output(4,name)));
  const snap=await regionCounts();
  assert.deepEqual(snap.slice(0,3),["2","0","0"]);
  const expectedSigns=async(b,chi,correction)=>{
    const [count,sign,adjustment,area,,,sum]=await regionCounts();
    assert.deepEqual([count,sign,adjustment],[String(b),chi,correction]);
    assert.equal(Number(sum)-Number(area),2-b);
    const widths=await region.locator(".lbs-region-band").evaluateAll(rows=>rows.map(row=>{
      const track=row.querySelector(".lbs-region-track"), units=Array.from(track.children);
      return Math.max(...units.slice(0,-1).map(node=>node.getBoundingClientRect().right))-track.getBoundingClientRect().left;
    }));
    assert(Math.abs(widths[0]-widths[1])<1,`corrected ends ${widths}`);
  };
  const worldPoint=async(x,y)=>plot.evaluate((svg,[x,y])=>{
    const p=new DOMPoint(22+24*x,22+24*(10-y)).matrixTransform(svg.getScreenCTM());
    return {x:p.x,y:p.y};
  },[x,y]);
  const useTouch=width===390 && browserName==="chromium";
  const drag=async(x,y,dx,dy,steps=4)=>{
    await plot.scrollIntoViewIfNeeded();
    const a=await worldPoint(x,y), b=await worldPoint(x+dx,y+dy);
    if(useTouch){
      const session=await page.context().newCDPSession(page);
      await session.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[a]});
      await session.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[b]});
      await session.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
      await session.detach();
    }else{
      await page.mouse.move(a.x,a.y);
      await page.mouse.down();
      await page.mouse.move(b.x,b.y,{steps});
      await page.mouse.up();
    }
  };
  const clickCell=async(x,y)=>{
    const p=await worldPoint(x,y);
    if(useTouch){
      const session=await page.context().newCDPSession(page);
      await session.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[p]});
      await session.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
      await session.detach();
    } else await page.mouse.click(p.x,p.y);
  };
  const loopPart=async()=>region.locator('[data-loop-outline="1"]').getAttribute("points");
  const mesh=region.locator("[data-mesh-overlay]");
  const meshReady=()=>page.waitForFunction(()=>document.querySelector('[data-lb-plot=boundary]').dataset.meshState==="ready");
  const meshCount=()=>region.locator(".lbs-region-edge").count();
  await mesh.check(); await meshReady();
  const oldMesh=await meshCount();
  assert(oldMesh>30);
  await drag(0,10,1,0);
  const exterior=await regionCounts();
  assert.notEqual(exterior[3],snap[3]);
  assert.match(await vertexOn(0,7).getAttribute("aria-label"),/1、10$/);
  await expectedSigns(2,"0","0");
  await meshReady();
  assert.notEqual(await meshCount(),oldMesh);

  await drag(4,5,1,0);
  assert.match(await vertexOn(1,2).getAttribute("aria-label"),/5、5$/);
  const reshaped=await regionCounts(), shape=await loopPart();
  assert.notEqual(reshaped[3],exterior[3]);
  await drag(3.5,2,1,1);
  assert.notEqual(await loopPart(),shape);
  assert.deepEqual(await regionCounts(),reshaped);
  assert.match(await vertexOn(1,0).getAttribute("aria-label"),/3、3$/);
  assert.equal(await plot.getAttribute("data-history"),"3");
  await expectedSigns(2,"0","0");
  await meshReady();

  const translated=await loopPart();
  await drag(4.5,3,-4,0,1);
  assert.equal(await loopPart(),translated);
  assert.equal(await plot.getAttribute("data-history"),"3");
  assert.match(await region.locator("[data-region-status]").textContent(),/有効/);
  assert.deepEqual(await regionCounts(),reshaped);

  await region.locator("[data-region-mode]").selectOption("line");
  assert.equal(await plot.getAttribute("data-mode"),"line");
  await vertexOn(1,0).press("e");
  const option=region.locator("[data-candidate-index]").first();
  await option.press("Enter");
  assert.equal(await region.locator('[data-vertex-loop="1"]').count(),5);
  assert.deepEqual(await regionCounts(),reshaped);
  await vertexOn(1,1).press("Delete");
  assert.equal(await region.locator('[data-vertex-loop="1"]').count(),4);
  assert.deepEqual(await regionCounts(),reshaped);
  await vertexOn(1,0).press("Shift+ArrowRight");
  assert.deepEqual(await regionCounts(),reshaped);

  await plot.scrollIntoViewIfNeeded();
  await clickCell(10.5,5.5);
  assert.equal(await region.locator("[data-candidate-index]").count(),1);
  await clickCell(10.5,5.5);
  await expectedSigns(3,"−1","+1");
  await meshReady();
  const generated=await regionCounts();
  const generatedMesh=await meshCount();
  await region.locator("[data-region-undo]").click();
  await expectedSigns(2,"0","0");
  await region.locator("[data-region-redo]").click();
  assert.deepEqual(await regionCounts(),generated);
  await meshReady();
  assert.equal(await meshCount(),generatedMesh);
  await vertexOn(2,0).press("Shift+Delete");
  await expectedSigns(2,"0","0");
  await vertexOn(1,0).press("Shift+Delete");
  await expectedSigns(1,"1","−1");
  await region.locator("[data-region-reset]").click();
  assert.deepEqual(await regionCounts(),snap);
  await meshReady();
  assert.equal(await meshCount(),oldMesh);
  await region.locator('[data-region-term="b"]').click();
  assert.equal(await plot.getAttribute("data-highlight"),"b");
  await region.locator("[data-region-points]").check();
  assert.equal(await plot.getAttribute("data-show-points"),"true");
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await checkWorkBackground(work);
  await go(0);
  await reset.click();
  assert.deepEqual(await read(),[7,12,12]);
  if (width===390) await page.setViewportSize(viewport);
}

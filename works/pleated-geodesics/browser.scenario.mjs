export default async function({work,page,assert}){
 const bend=work.locator('[aria-label="道の曲がり方"]'),verdict=work.locator('.p-edges strong');
 const lengths=async()=>(await work.locator('.p-edges output').allTextContents()).map(Number);
 const pixels=()=>work.locator('.p-in canvas').evaluate(c=>c.toDataURL());
 const play=work.locator('[data-play]');
 if(await play.getAttribute('aria-label')==='一時停止')await play.click();
 const boxes=()=>work.locator('.p-shell,.p-in>canvas,.p-disc>canvas,.p-steer,.p-edges,.p-tools').evaluateAll(a=>a.map(e=>{const r=e.getBoundingClientRect();return [r.x,r.width,r.height]}).flat());
 const before=await boxes();
 let [l,r]=await lengths();assert.equal(l,r);
 // Turning the sculpture leaves the traveller's own view alone.
 await page.waitForTimeout(120);
 const solid=()=>work.locator('.p-shell canvas').evaluate(c=>c.toDataURL());
 const chart=()=>work.locator('.p-disc canvas').evaluate(c=>c.toDataURL());
 const view=await pixels(),was=await solid(),flat=await chart();
 await work.locator('.p-shell canvas').press('ArrowRight');await page.waitForTimeout(120);
 assert.ok(await solid()!==was,'立体が回らない');assert.ok(await pixels()===view,'本人の景色が視点の回転で変わった');assert.ok(await chart()===flat,'円盤が視点の回転で変わった');
 // Pulling the ride to the left bends the road left: the left edge is the inner, shorter one.
 const box=await work.locator('.p-in canvas').boundingBox();
 await page.mouse.move(box.x+box.width*.6,box.y+box.height*.6);await page.mouse.down();
 await page.mouse.move(box.x+box.width*.25,box.y+box.height*.6,{steps:6});await page.mouse.up();
 const run=async()=>{await play.click();await page.waitForTimeout(1200);await play.click();await page.waitForTimeout(120);return lengths()};
 [l,r]=await run();assert.ok(await chart()!==flat,'円盤の道が進まない');
 assert.ok(Number(await bend.inputValue())<0&&l<r);assert.equal(await verdict.textContent(),'右が長い');
 await work.locator('[data-line]').click();[l,r]=await run();
 assert.ok(l>0);assert.equal(l,r);assert.equal(await verdict.textContent(),'左右とも同じ');
 const after=await boxes();before.forEach((v,i)=>assert.ok(Math.abs(v-after[i])<1));
 await work.locator('[data-reset]').click();
}

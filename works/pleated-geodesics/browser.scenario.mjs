export default async function({work,page,assert}){
 const map=work.locator('.p-map canvas'),bend=work.locator('[aria-label="曲がり方"]');
 const rect=await map.boundingBox();
 await map.click({position:{x:rect.width/2,y:rect.height*.15}});
 assert.ok(Number(await bend.inputValue())<0);
 await work.locator('[data-line]').click();
 assert.equal(await bend.inputValue(),'0');
 await work.locator('.p-shell canvas').last().press('ArrowRight');
 await work.locator('[data-play]').click();
 await page.waitForTimeout(300);
 await work.locator('[data-play]').click();
 assert.ok(Math.abs((await map.boundingBox()).height-rect.height)<0.01);
}

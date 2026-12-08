export default async function ({ page, work, assert, browserName, width, settle }) {
  const spring=work.locator('[data-drag=spring]');
  const bob=work.locator('[data-drag=pendulum]');
  const pin=work.locator('[data-drag=phase]');
  const read=async key=>Number(await work.getAttribute('data-'+key));
  const near=(actual,expected)=>assert(Math.abs(actual-expected)<1e-4,`${actual} differs from ${expected}`);
  async function dragTo(part,fractionX,fractionY,useTouch=false) {
    await part.scrollIntoViewIfNeeded();
    const stage=part.locator('xpath=ancestor::*[local-name()="svg"]');
    const shape=await part.boundingBox(), diagram=await stage.boundingBox();
    const start={x:shape.x+shape.width/2,y:shape.y+shape.height/2};
    const end={x:diagram.x+diagram.width*fractionX,y:diagram.y+diagram.height*fractionY};
    if(useTouch) {
      const client=await page.context().newCDPSession(page);
      try {
        await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[start]});
        for(let n=1;n<=8;n++)await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{
          x:start.x+(end.x-start.x)*n/8,y:start.y+(end.y-start.y)*n/8,
        }]});
        await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      }finally{await client.detach();}
    }else{
      await page.mouse.move(start.x,start.y);
      await page.mouse.down();
      await page.mouse.move(end.x,end.y,{steps:8});
      await page.mouse.up();
    }
  }
  async function synchronized() {
    const q=await read('q'), v=await read('v');
    near(Number(await spring.getAttribute('x'))+23,130+61*q);
    near(Number(await bob.getAttribute('cx')),130+122*Math.sin(.2*q));
    near(Number(await pin.getAttribute('cx')),130+63*q);
    near(Number(await pin.getAttribute('cy')),89-63*v);
    near(Number(await work.locator('[data-now-position]').getAttribute('cy')),87-58*q);
  }

  await dragTo(spring,.36,.51,browserName==='chromium'&&width===390);
  assert(await read('q')<-.4);
  near(await read('v'),0);
  near(await read('time'),0);
  await synchronized();

  await dragTo(bob,.56,.80);
  assert(await read('q')>.35);
  near(await read('v'),0);
  await dragTo(pin,.43,.72);
  assert(await read('q')<-.15);
  assert(await read('v')<-.4);
  await synchronized();
  const old=await read('q');
  await pin.press('ArrowRight');
  assert.notEqual(await read('q'),old);
  await bob.press('ArrowLeft');
  near(await read('v'),0);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await work.locator('[data-play]').click();
  await page.waitForFunction(()=>Number(document.querySelector('[data-example]').dataset.time)>.25);
  await work.locator('[data-play]').click();
  const stopped=await read('time');
  await page.waitForTimeout(160);
  near(await read('time'),stopped);
  await synchronized();
  await work.locator('[data-play]').click();
  await work.locator('[data-reset]').click();
  await page.waitForTimeout(160);
  near(await read('time'),0);
  near(await read('q'),.82);
  near(await read('v'),0);
  await page.emulateMedia({reducedMotion:'reduce'});
  await work.locator('[data-play]').click();
  await page.waitForFunction(()=>Number(document.querySelector('[data-example]').dataset.time)>.2);
  await work.locator('[data-play]').click();
  await work.locator('summary').click();
  await settle();
  const inlineMathFits=await work.locator('details [data-tex] svg').evaluateAll(nodes=>
    nodes.every(node=>node.getBoundingClientRect().height<45),
  );
  assert(inlineMathFits,'Inline equations should stay at text scale');
}

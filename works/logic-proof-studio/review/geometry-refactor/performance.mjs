import {chromium} from 'playwright';
import {addNode,circuit,editCircuit,input,output,wireAcross} from '../../media/circuit.js';

const url=process.argv[2]??'http://127.0.0.1:4391/works/logic-proof-studio/';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
function workspace(count) {
  const places={};
  const {board}=editCircuit(circuit('free'),draft=>{
    for(let i=0;i<count/2;i++) {
      const a=addNode(draft,'andL'),b=addNode(draft,'orL');
      const x=150+(i%6)*170, y=100+Math.floor(i/6)*280;
      for(const [id,offset] of [[a,0],[b,130]]) {
        places[id]={x,y:y+offset};
        places[input(id,0)]={x,y:y+offset-46};
        places[output(id)]={x,y:y+offset+35};
      }
      wireAcross(draft,output(a),input(b,0));
    }
  });
  return {version:2,board,places};
}
const stat=list=>{
  const values=list.toSorted((a,b)=>a-b);
  const rounded=q=>+values[Math.floor((values.length-1)*q)].toFixed(2);
  return {count:values.length,median:rounded(.5),p95:rounded(.95),max:rounded(1)};
};
try {
  for(const count of [20,50,100]) {
    const page=await browser.newPage({viewport:{width:1360,height:960},reducedMotion:'reduce'});
    await page.addInitScript(save=>localStorage.setItem('quivarium:proof-studio:editor:v1',JSON.stringify(save)),workspace(count));
    await page.goto(url);
    await page.locator('[data-example=logic-proof-studio][data-ready=true]').waitFor();
    const node=page.locator('[data-node=n1]');
    await node.scrollIntoViewIfNeeded();
    const rect=await node.boundingBox();
    const x=rect.x+rect.width/2,y=rect.y+rect.height/2;
    await page.evaluate(()=>{
      const events=[],frames=[];
      window.studioTiming={events,frames,record:false};
      let start=0,previous;
      window.addEventListener('pointermove',()=>{
        if(window.studioTiming.record) start=performance.now();
      },true);
      window.addEventListener('pointermove',()=>{
        if(window.studioTiming.record) events.push(performance.now()-start);
      });
      function frame(time) {
        if(window.studioTiming.record&&previous!==undefined) frames.push(time-previous);
        previous=time;
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
    await page.mouse.move(x,y);
    await page.mouse.down();
    await page.evaluate(()=>{window.studioTiming.record=true;});
    for(let i=1;i<=32;i++) {
      await page.mouse.move(x+i*10,y+(i%8)*2);
      await page.waitForTimeout(7);
    }
    await page.evaluate(()=>{window.studioTiming.record=false;});
    await page.mouse.up();
    const report=await page.evaluate(()=>({events:window.studioTiming.events,frames:window.studioTiming.frames,
      boxes:document.querySelectorAll('[data-node]').length, wires:document.querySelectorAll('[data-edge]').length}));
    console.log(JSON.stringify({boxes:report.boxes,wires:report.wires,inputMs:stat(report.events),frameMs:stat(report.frames)}));
    await page.close();
  }
} finally {await browser.close();}

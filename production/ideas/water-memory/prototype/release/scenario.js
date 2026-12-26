// Temporary instrumentation, embedded by test.cjs only.
const log=msg=>parent.document.querySelector('pre').textContent=msg;
const clickPulse=n=>document.querySelector('[data-n="'+n+'"]').click();
const rect=()=>document.querySelector('.presets').getBoundingClientRect();
let base=rect().y,shift=0,peak=0;
const drawFrame=draw;
draw=()=>{const a=performance.now();drawFrame();peak=Math.max(peak,performance.now()-a)};
const sampler=installSampler({marker:'#plunger',expected:1});
const key=(type)=>startKey.dispatchEvent(new KeyboardEvent(type,{key:' ',bubbles:true}));
function check(ok,msg){if(!ok){log('FAIL '+msg);throw Error(msg)}}
function testStep(i){
 if(i===0)key('keydown');
 if(i===1){check(s.held,'press');key('keyup');check(!s.held,'key release')}
 if(i===2){
 startKey.setPointerCapture=()=>{};
 const ev=type=>startKey.dispatchEvent(new PointerEvent(type,{isPrimary:true,pointerId:9,bubbles:true,pointerType:'touch',clientX:100,clientY:60}));
 ev('pointerdown');check(s.held,'down');ev('pointermove');check(s.held,'move');ev('pointercancel');check(!s.held,'cancel');
 ev('pointerdown');ev('lostpointercapture');check(!s.held,'capture');delete startKey.setPointerCapture;
 }
 if(i>=3&&i<10)clickPulse(154+i%3);
 if(i===10)clickPulse(155);
 if(i>=10&&i<30)for(let j=0;j<32;j++)tick();
 if(i===25){$('pause').click();check(paused,'pause');$('pause').click()}
 if(i===30){check(s.age===155&&!s.held&&!s.still&&!s.latched&&periodic,'cycle');clearFlow();for(let j=0;j<230;j++)tick();check(s.still,'reset')}
 if(i===31){clickPulse(156);for(let j=0;j<700;j++)tick();check(s.latched,'stable')}
 if(i===32){clickPulse(154);for(let j=0;j<2000;j++)tick();check(s.still,'decay')}
 if(i===33){clickPulse(155);for(let j=0;j<330;j++)tick()}
 if(i<34){
 document.dispatchEvent(new Event('input'));draw();
 shift=Math.max(shift,Math.abs(rect().y-base));
 if(i%2===0)testStep(i+1);else requestAnimationFrame(()=>testStep(i+1));
 }else{
 const result=summarizeInteraction(sampler.take());sampler.stop();
 log('OK '+JSON.stringify({width:innerWidth,height:innerHeight,bottom:Math.ceil(rect().bottom),shift,peak,overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,scrollY,...result}))
 }
}
if(parent.location.search.includes('test'))requestAnimationFrame(()=>testStep(0));
else log('ready '+JSON.stringify([innerWidth,innerHeight,rect().bottom,document.documentElement.scrollWidth]));

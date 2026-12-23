import { bit, N, bool, contacts, physicalModel, graphs, calcGraph, readTrain, carries } from './model.js';

// Everything that outlives a frame is registered here, so destroy() leaves
// no animation, observer, worker or listener behind.
function lifetime() {
  const controller = new AbortController(), frames = new Set(), release = [];
  return {
    signal: controller.signal,
    onEnd: callback => release.push(callback),
    requestAnimationFrame(callback) {
      if (controller.signal.aborted) return 0;
      const id = window.requestAnimationFrame(time => { frames.delete(id); callback(time); });
      frames.add(id);
      return id;
    },
    cancelAnimationFrame(id) { frames.delete(id); window.cancelAnimationFrame(id); },
    end() {
      controller.abort();
      frames.forEach(id => window.cancelAnimationFrame(id));
      frames.clear();
      release.splice(0).forEach(callback => callback());
    },
  };
}

async function openStage(root, reason, markup) {
  const host = document.createElement('div');
  host.dataset.workSurface = reason;
  root.replaceChildren(host);
  const stage = host.attachShadow({ mode: 'open' });
  const sheet = document.createElement('link');
  sheet.rel = 'stylesheet';
  sheet.href = new URL('./media/stage.css', import.meta.url);
  const loaded = new Promise((resolve, reject) => {
    sheet.onload = resolve;
    sheet.onerror = () => reject(Error('Could not load ' + sheet.href));
  });
  const body = document.createElement('div');
  body.className = 'body';
  body.innerHTML = markup;
  stage.append(sheet, body);
  await loaded;
  return { host, stage, body };
}

const markup = `<div class="machine"><nav class="tabs" aria-label="展示"><button id="millTab" aria-selected="true">水の加算器</button><button id="chainTab" aria-selected="true">流れの連動</button><button id="basicTab" aria-selected="true">物理ゲート</button><button id="nandTab" aria-selected="false">NANDの工房</button></nav>
<div class="bar"><div id="millModes" class="strip"><button id="fourBit">4ビット</button><button id="millHalf">半加算器</button><button id="millFull">全加算器</button></div><div class="strip" id="mediaStrip" aria-label="機構"></div><div class="badge-line"><button class="subcontrol" id="replay6">再演</button><button class="subcontrol" id="millAuto" aria-pressed="false">全パターン</button><button class="subcontrol" id="millSlow" aria-pressed="false">低速</button><button class="subcontrol" id="zoomBtn" aria-pressed="false">拡大</button><button class="subcontrol" id="pauseBtn" aria-pressed="false">Ⅱ 停止</button><button class="subcontrol" id="compareBtn" aria-pressed="false">5方式比較</button></div></div>
<section id="millView">
<div id="valueSet"><div class="op6"><small>A</small><button aria-label="Aを減らす" data-op="a" data-delta="-1">−</button><strong id="number-a"></strong><button aria-label="Aを増やす" data-op="a" data-delta="1">＋</button></div><span>＋</span><div class="op6"><small>B</small><button aria-label="Bを減らす" data-op="b" data-delta="-1">−</button><strong id="number-b"></strong><button aria-label="Bを増やす" data-op="b" data-delta="1">＋</button></div><div id="thirdOp"><span>＋</span><div class="op6"><small>Cin</small><button aria-label="Cinを減らす" data-op="cin" data-delta="-1">−</button><strong id="number-cin"></strong><button aria-label="Cinを増やす" data-op="cin" data-delta="1">＋</button></div></div><span>＝</span><strong id="answer6" aria-live="polite">…</strong><div id="hydStatus"></div></div>
<div id="millPanel"></div>
<div class="meter6"><span>水位　<b id="level6"></b></span><span id="pumpText"></span></div>
<div class="strip" id="millCases" aria-label="給水例"></div>
<p class="hint6" id="millHint" aria-live="polite">赤茶のレバーを倒して給水。分かれた二本の管で、水の動きを見比べてください。</p>
</section>
<section id="chainView">
<div class="bar"><div class="guide">左の A・B・C で給水・加圧</div><div class="badge-line"><span class="guide">第２弁</span><div class="strip" aria-label="第２弁"><button id="straight">押すと開く</button><button id="reverse">押すと閉じる</button></div><button class="subcontrol" id="slow">低速</button><button class="subcontrol" id="replay">↻ 再演</button></div></div>
<div class="stage"><div id="chainPanel" class="panel"></div></div>
<div class="statusrow"><span id="chainStory" aria-live="polite"></span><span id="chainRule"></span></div></section>
<section id="basicView"><div class="bar"><div class="strip gate-strip" id="gateStrip" aria-label="論理演算"></div><div id="compareInputs" class="input-buttons"></div></div><div id="single" class="stage"><div id="gatePanel" class="panel"></div></div><div id="comparison" class="comparison"><div class="compare-grid" id="compareGrid"></div></div><div class="statusrow"><div class="truth" id="truth" aria-label="入力の全組合せ"></div><div class="hint" id="gateNote"></div><div class="output">出力 Y <span class="indicator" id="outVal">0</span></div></div><p class="medium-legend" id="mediumLegend"></p></section>
<section id="nandView" class="hidden"><div class="bar"><div id="targetStrip" class="strip gate-strip" aria-label="NANDの構成"></div><div id="nandInputs" class="input-buttons"></div></div><div class="workbench"><div class="stage"><div class="panel" id="networkPanel"></div></div><div class="statusrow"><div class="formula" id="networkFormula"></div><div class="output" id="networkOutput"></div></div><div class="workbench-inspect"><div class="inspecttitle"><b id="inspectLabel">NANDの内部</b><span class="small" id="inspectVals"></span></div><div class="inspect-body"><div class="stage"><div id="inspectPanel" class="panel"></div></div></div></div></div></section>
<div id="announce" class="screenreader" aria-live="polite"></div></div>`;

export async function mount(root) {
const life=lifetime(),{requestAnimationFrame,cancelAnimationFrame}=life;
const {host,stage,body}=await openStage(root,'水路と弁を組み込んだ機械の盤',markup);
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
const listen=(type,handler)=>stage.addEventListener(type,handler,{signal:life.signal});
const watchWidth=callback=>{
 const observer=new ResizeObserver(callback);
 observer.observe(host);life.onEnd(()=>observer.disconnect());
};
const $=id=>stage.getElementById(id);
const media=[{id:'air',name:'空気圧',sub:'圧縮空気',hue:'#a2e8d1',description:'細い制御管の空気圧がピストンを押し上げ、下の太い管の弁を動かします。圧力を抜くとばねが戻ります。'},{id:'water',name:'水流',sub:'水路と水門',hue:'#8fdbf5',description:'細い制御管の水圧がピストンを押し上げ、別の水路の弁を動かします。静止した青は水があるだけの区間です。'},{id:'relay',name:'リレー',sub:'電磁接点',hue:'#f3cd86',description:'入力回路の電流 → 電磁石 → 可動鉄片 → 絶縁棒 → 接点。出力回路は入力回路と独立。'},{id:'cmos',name:'トランジスタ',sub:'CMOS',hue:'#a6e1d0',description:'絶縁膜を挟んだゲート電圧で半導体にチャネルができる。pMOSは入力0、nMOSは入力1で導通する理想モデル。同じ A/B 端子は同じ電位。'},{id:'mech',name:'機械式',sub:'クラッチと軸',hue:'#e5ca95',description:'レバー → フォーク → 摺動スリーブ → 爪のかみ合い。並列側には逆駆動を防ぐ一方向クラッチ。'}];
const gates=['AND','OR','NOT','NAND'];
const targets=['NOT','AND','OR','XOR','半加算器','全加算器'];
let state={medium:'water',gate:'AND',tab:'mill',a:1,b:0,c:1,compare:false,paused:false,target:'XOR',selected:null};
let sequence=0;
const currentMedia=()=>media.find(m=>m.id===state.medium);
const note={AND:'二つの関門が直列。両方を通れるときだけ出力が生まれる。',OR:'二つの関門が並列。どちらかの道を通れれば出力が生まれる。',NOT:'入力がないときは通れる。入力すると通路が閉じる。',NAND:'反転した関門を並列につなぐ。両方を入力したときだけ出力が消える。'};
let svgId=0;
const tag=(x,y,s,cls='mach-text',anchor='middle',extra='')=>{const value=cls.includes('value'),tiny=cls.includes('tiny'),bright=cls.includes('engrave-light');const fill=value?(cls.includes('on')?'#b7f5d7':'#e4dac2'):bright?'#e5dac0':cls.includes('engrave')?'#b4b198':'#c6ba9f';const size=value?23:tiny?11:bright?15:cls.includes('engrave')?13:14;return `<text x="${x}" y="${y}" class="svgtext ${cls}" fill="${fill}" font-size="${size}" font-family="${value?'Georgia,serif':'sans-serif'}" text-anchor="${anchor}" ${extra}>${s}</text>`};
const circle=(x,y,r,fill,stroke='none',sw=1,extra='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" ${extra}/>`;
const rect=(x,y,w,h,fill,stroke='none',sw=1,r=0,extra='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" ${extra}/>`;
const line=(d,stroke,width=2,extra='')=>`<path d="${d}" fill="none" stroke="${stroke.startsWith('url(#')?(stroke.endsWith('steel)')?'#a8b3a5':'#c7ab7b'):stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const metal=(id,type='brass')=>'url(#'+id+type+')';
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const group=(x,y,z,attrs='')=>`<g transform="translate(${x} ${y})" ${attrs}>${z}</g>`;
const rotate=(a,body)=>`<g transform="rotate(${a})">${body}</g>`;
const ellipse=(x,y,rx,ry,fill,attr='')=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${attr}/>`;
const shape=(d,fill,stroke='none',sw=1)=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
function defs(id,hue){
 const grad=(key,cols,dir='y')=>{
  const matte={brass:'ac9161',goldX:'94774e',steel:'768783',chrome:'96a49b',copper:'9d6144',coil:'a7694e',rim:'826844',dark:'253333',ball:'ac8062',ruby:'be704c',tank:'27514e',water:'74c2c3',air:'79b7a7',face:'d8c49c',ceramic:'d7c9a4'};
  if(matte[key])cols=matte[key]+' '+matte[key];
  const stops=cols.split(' ').map((s,i,a)=>{let [c,o]=s.split('/');return '<stop offset="'+(o||i/(a.length-1))+'" stop-color="#'+c+'"/>'}).join('');
  if(dir==='r')return `<radialGradient id="${id+key}" cx=".32" cy=".21" r=".83">${stops}</radialGradient>`;
  return `<linearGradient id="${id+key}" x2="${dir==='y'?0:1}" y2="${dir==='x'?0:1}">${stops}</linearGradient>`
 };
 const gold='573015 bb8040/.09 ffe9a4/.2 fff8d7/.24 e2a656/.33 a36523/.54 673616/.68 3a2011/.78 b27734/.91 f1cb83';
 const steel='28313a 79929c/.12 f8ffff/.24 c5d3d8/.34 87999e/.48 455258/.64 182129/.77 a7bdc6/.93 e2ebe8';
 const copper='3b160b a34920/.1 f79555/.19 ffd3a0/.29 cd592a/.43 7a3014/.61 3b170e/.77 a74b21/.88 ffa465';
 const rim='75451b e3ad60/.12 fff3bf/.23 b6874b/.31 53301a/.49 8e5526/.61 f9d287/.77 754720/.9 321c11';
 return '<defs>'+grad('brass',gold)+grad('goldX',gold,'x')+grad('steel',steel)+grad('chrome',steel,'x')+grad('copper',copper)+grad('coil',copper,'x')+grad('rim',rim,'d')+grad('dark','535453 202628 0e1416 292e30 111718','d')+grad('face','fffadf e6d6aa b19567','r')+grad('ball','fff6da fbd49c/.08 b76832/.26 77351d/.55 2a130c/.88 996340','r')+grad('ruby','ffdcc2 f37643/.13 b52d16/.38 581109/.64 1e0a07/.88 913e24','r')+grad('water','a2f7ff 289acd/.1 096b9f/.36 07385a/.86 0688a9')+grad('air','194a48 65c4b1 295e5a 0a252a 378b80')+grad('tank','1c2e32 50867a 1f574f 123331 071718 20514c','x')+grad('silicon','0b323f 346070 122d49 183c41 0e1b29','d')+grad('light','fffbd3 ffcc72 f28a25 77300d','r')+grad('ceramic','927f60 efe4c8 fffdf2 dfcfad 847663 403d36 908673','x')+
 `<radialGradient id="${id}glow"><stop stop-color="#ffdb82" stop-opacity=".94"/><stop offset=".4" stop-color="#ff9f2e" stop-opacity=".38"/><stop offset="1" stop-color="#ff7425" stop-opacity="0"/></radialGradient>
 <linearGradient id="${id}glass"><stop stop-color="#bbdaca" stop-opacity=".07"/></linearGradient>
 <pattern id="${id}grid" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="14" cy="14" r=".8" fill="#e1d9ab" opacity=".12"/></pattern>
 <pattern id="${id}brush" width="32" height="9" patternUnits="userSpaceOnUse"><path d="M1 1h19M14 4h15M4 7h24" stroke="#fff" stroke-width=".5" opacity=".3"/><path d="M3 2h10M18 6h12" stroke="#000" stroke-width=".6" opacity=".45"/></pattern>
 </defs>`;
}
function screw(id,x,y,r=5){
 return group(x,y,circle(.5,1,r+1,'#070807')+circle(0,0,r,metal(id,'rim'),'#291b11',.65)+circle(0,0,r*.76,metal(id,'brass'))+rotate((Math.round(x+y)%9)*21,line('M-'+r*.62+' 0H'+r*.62,'#312012',r*.29)));
}
function bezel(id,x,y,r){
 return group(x,y,circle(1,3,r+2,'#080907','#070706',1)+circle(0,0,r,metal(id,'rim'),'#38200c',1)+circle(0,0,r-2,'none','#ffeaad',.65)+circle(0,0,r-4,'#211810','#613918',1.6)+circle(0,0,r-6,metal(id,'rim'))+circle(0,0,r-8,'#111b1d','#150d08',1));
}
function ball(id,x,y,r){return circle(x+1.4,y+2,r+1,'#090b0a')+circle(x,y,r,metal(id,'ruby'),'#512514',1.2)+ellipse(x-r*.24,y-r*.47,r*.23,r*.13,'#ffe6d4','opacity=".76"')}
function spring(x,y,w,h,n=5){
 return group(x,y,repeat(n,i=>{const dy=h/n;return line(`M${w} ${(i-.45)*dy}L${-w} ${i*dy}`,'#555858',2.5)+line(`M${-w} ${i*dy}L${w} ${(i+.55)*dy}`,'#101618',3.3)+line(`M${-w} ${i*dy}L${w} ${(i+.55)*dy}`,'#dfd8c0',1.75)}));
}
function shaftGear(id,x,y,r,spin){
 const t=metal(id),rim=metal(id,'rim'),hub=metal(id,'steel');
 let teeth=repeat(24,i=>rotate(i*15,shape('M-4 -32L-3 -39H3L4 -32Z',t,'#4b2d10',.8)));
 const wheel=teeth+circle(0,0,34,rim,'#6a401a',1)+circle(0,0,28,'#101718','#392211',1.5)+repeat(6,i=>rotate(i*60,shape('M-6 -6L-3 -27L3 -27L6 -6Z',rim,'#916533',1)+circle(0,-30,1.3,'#271a0c')))+circle(0,0,12,t,'#30200d',2)+circle(0,0,7,hub,'#4d3423',1)+rect(-2,-7,4,6,'#211b11');
 return group(x,y,`<g transform="scale(${r/34})"><g ${spin?'class="turn"':''}>${wheel}</g></g>`);
}
function wheelMount(id,x,y,spin){
 return group(x,y,bezel(id,0,0,58)+shaftGear(id,0,0,42,spin)+screw(id,0,0,5)+repeat(4,i=>rotate(i*90+45,screw(id,0,-54,3.4))));
}
function gauge(id,x,y){
 let face=bezel(id,0,0,42)+circle(0,0,33,metal(id,'face'),'#59421f',1.5);
 face+=repeat(33,i=>rotate(-126+i*7.875,line('M0 -30V'+(i%4?-27:-23),i>26?'#ac321c':'#211c14',i%4?.75:1.5)));
 face+=shape('M-6 6L17 -19L1 3Z','#9e2814')+circle(0,0,3,'#251913')+'<text y="18" fill="#372e22" font-family="Georgia" text-anchor="middle" font-size="12">P</text>'+shape('M-31 -4A32 32 0 0 1 31 -7Q1 -19 -31 -4','#ffffff32');
 return group(x,y,face);
}
function reservoir(id,x,y,top){
 const h=y+54-top,lev=top+27;
 let z=rect(x-50,top,100,h,'#081923','#7cb7c9',1.7,12)+rect(x-47,lev,94,h-30,metal(id,'water'),'none',0,5)+ellipse(x,lev,47,5,'#86dced','stroke="#cdfcff" stroke-width="1.4"');
 z+=repeat(16,i=>{const xx=x-33+(i*127%67),yy=lev+10+(i*17%(h-50));return circle(xx,yy,1+(i%4)/2,'none','#c3ffff',.65,'opacity=".52"')});
 z+=rect(x-49,top+2,98,h-4,metal(id,'glass'),'none',0,9)+repeat(Math.floor((h-21)/8),i=>line(`M${x+30} ${top+13+i*8}h${i%5?6:11}`,'#e3f5ee',1))+rect(x-55,top-4,110,12,metal(id),'#644727',1,3)+rect(x-55,y+46,110,13,metal(id),'#644727',1,3);
 return z+partLabel(x,y+82,'貯水槽');
}
function sourceDevice(id,med,x,y,hue){
 if(med==='air'){
  return group(x,y,rect(-46,-69,92,139,metal(id,'tank'),'#10100a',2,35)+rect(-44,-66,88,133,metal(id,'brush'),'none',0,34)+rect(-43,-51,86,10,metal(id),'#472d12',1,3)+rect(-44,40,88,10,metal(id),'#472d12',1,3)+rect(-20,-76,40,11,metal(id),'#543819',1,2)+gauge(id,0,-3)+partLabel(0,91,'供給'));
 }
 if(med==='water')return reservoir(id,x,y,y-64);
 if(med==='relay')return group(x,y,rect(-39,-54,78,109,metal(id,'dark'),'#9e7750',2,8)+rect(-32,-47,64,94,metal(id,'coil'),'#1b110d',2,4)+rect(-29,-20,58,40,'#2a1913','#da9954',1,2)+tag(0,5,'DC','engrave-light')+repeat(2,i=>circle(0,i?32:-32,10,metal(id,'rim'),'#271413',1)+line('M-5 '+(i?32:-32)+'h10'+(i?'':'M0 -37v10'),'#211108',2))+partLabel(0,80,'電源'));
 return wheelMount(id,x,y,true)+partLabel(x,y+85,'駆動軸');
}
function outputDevice(id,med,x,y,out,hue){
 let z='';
 if(med==='water'){
  z+=bezel(id,0,0,55)+circle(0,0,45,out?metal(id,'water'):'#12232b')+`<g ${out?'class="turn"':''}>`+repeat(12,i=>rotate(i*30,shape('M-2 -9L-5 -36L-11 -39L-10 -43L4 -40L3 -9Z',metal(id,'rim'),'#1f160e',1)))+circle(0,0,29,'none','#b08042',2)+'</g>'+circle(0,0,13,metal(id,'brass'),'#593716',2)+line('M0 52V75','#563f26',16)+line('M0 52V75','#101f2b',10)+catcher(0,99,41);
 }else if(med==='air'){
  let pos=out?-28:12;
  z+=rect(-34,-60,68,119,metal(id,'goldX'),'#2d1a0d',2,10)+rect(-24,-53,48,103,'#102626','#90856d',1,4)+rect(-22,pos+8,44,40-pos,out?metal(id,'air'):'#162727')+spring(0,-49,15,pos+44,5)+rect(-6,pos-60,12,60,metal(id,'chrome'),'#302f25',1,2)+rect(-28,pos-64,56,10,metal(id),'#37200c',1,3)+rect(-22,pos-5,44,14,metal(id,'steel'),'#2a3434',1,2)+rect(-24,-53,48,103,metal(id,'glass'),'none',0,4)+rect(-36,51,72,12,metal(id),'#503620',1,3)+line('M31 31q18 0 18 16v18','#937246',8)+line('M31 31q18 0 18 16v18','#152827',4)+partLabel(45,86,'排気');
 }else if(med==='relay'){
  z+=bezel(id,0,0,54)+circle(0,0,45,'#181511')+(out?circle(0,0,85,metal(id,'glow')):'')+circle(0,-3,35,out?'#ffd27455':'#a6b8bd19','#bbad8b',1.5)+line('M-9 32L-14 -8M9 32L14 -8','#aa9575',2)+line('M-14 -8l5 -5 5 10 5 -10 5 10 8 -5',out?'#fffdd3':'#977e68',2.8,'class="'+(out?'lit':'')+'"')+line('M-27 -12Q-23 -26 -10 -29','#fff9d8',3,'opacity=".74"')+rect(-14,26,28,13,metal(id,'steel'),'#433926',1,3)+partLabel(0,80,'ランプ');
 }else z+=wheelMount(id,0,0,!!out)+partLabel(0,83,'出力軸');
 z+=rect(-40,112,80,41,metal(id,'rim'),'#120f0b',1,5)+rect(-37,115,74,35,'#101819','#4f3217',1,4)+tag(-16,138,'Y','engrave-light')+tag(15,140,String(out),'value '+(out?'on':''));
 return group(x,y,z);
}
// Steady, idealized connectivity. A filled or pressurized dead-end is NOT a flowing branch.
const palette={frame:'#9e8a61',bore:'#152520',dry:'#273831',air:'#80cbb0',water:'#74c2c3',off:'#556557',bright:'#e0d9bd'};
function channel(id,d,med,wet=false,flow=false,delay=false,width=22){
 const h=media.find(x=>x.id===med).hue,attr=`data-channel="${med}" data-wet="${+wet}" data-flow="${+flow}"`;
 const v=d.includes('V')&&!d.includes('H'), shift=n=>'transform="translate('+(v?n:0)+' '+(v?0:n)+')"';
 const energized=delay?'after-motion':'';
 let z='';
 if(med==='water'||med==='air'){
  const t=med==='water';
  z+=line(d,'#0006',width+6,shift(3))+line(d,t?'#7f9ba3':'#987346',width+3)+line(d,'#0c1c21',width);
  if(wet)z+=line(d,t?'#74c2c3':'#275e59',width-2,t&&delay?'pathLength="1000" class="fill6"':'class="'+energized+'"')+(t?'':line(d,'#97ebcc',width*.62,shift(-1)+' opacity=".37"'));
  z+=line(d,'#d4f7ff',2.1,shift(-7)+' opacity=".55"')+line(d,'#fff',1,shift(-4)+' opacity=".24"')+line(d,t?'#a4ddff':'#abf7d9',1.7,shift(8)+' opacity=".26"');
  if(flow)z+=line(d,t?'#c8f8ff':'#c9ffea',3.1,`class="fluid-stream ${energized}" stroke-dasharray="8 22"`);
 }else if(med==='relay'){
  z+=line(d,'#130906',7)+line(d,'#ae552b',5)+line(d,'#fbb274',1.4,shift(-1.1));
  if(flow)z+=line(d,'#ffeca5',2.8,`class="fluid-stream ${energized}" stroke-dasharray="3 12"`);
 }else{
  z+=line(d,'#080706',18)+line(d,'#647379',15)+line(d,'#bbc8ce',8,shift(-2))+line(d,'#f1f5ed',2,shift(-4))+line(d,'#26282b',3,shift(4));
  if(wet)z+=line(d,'#f9d37c',3.7,`class="shaft-motion ${energized}" stroke-dasharray="5 10"`);
 }
 return '<g '+attr+'>'+z+'</g>';
}
function coupling(id,x,y,mat='brass'){
 return group(x,y,rect(-8,-16,16,32,metal(id,mat),'#271a10',1,3)+rect(-5,-16,10,32,metal(id,'brush'))+rect(-6,-16,2,32,'#1a0f0a88')+rect(3,-16,2,32,'#1b1613a0'));
}
function mounting(id,x,y,w,h,type){
 const fill=type==='cmos'?'silicon':'dark';
 return group(x,y,rect(1,3,w+1,h+1,'#06090ad9','none',0,9)+rect(0,0,w,h,metal(id,fill),'#876c44',1.5,8)+rect(2,2,w-4,h-4,metal(id,'brush'),'#161a1b',1,6,'opacity=".45"')+(type==='water'?'':repeat(4,i=>screw(id,i%2?w-8:8,i<2?8:h-8,3.3))));
}
function board(id,w,h,med){
 let z=rect(0,0,w,h,metal(id,'grid'))+rect(9,9,w-18,h-18,'none','#d1b98644',.8,7);
 if(med!=='water')z+=repeat(4,i=>screw(id,i%2?w-17:17,i<2?17:h-17,6));
 if(med==='cmos')z+=repeat(5,i=>group(0,i*7,line('M0 45H38L80 87V250L43 287V336H0','#90cfa0',1.4,'opacity=".17"')+line('M1020 392H952L917 427V456H861','#98b378',1.4,'opacity=".27"')+circle(861,456,2,'#9f905e')+circle(43,336,2,'#99a789')));
 return z;
}
function moveY(from,to,body){return `<g transform="translate(0 ${to})">${from!==to?`<animateTransform attributeName="transform" type="translate" from="0 ${from}" to="0 ${to}" dur=".24s" fill="freeze"/>`:''}${body}</g>`}
function moveX(from,to,body){return `<g transform="translate(${to} 0)">${from!==to?`<animateTransform attributeName="transform" type="translate" from="${from} 0" to="${to} 0" dur=".24s" fill="freeze"/>`:''}${body}</g>`}
function turnTo(x,y,from,to,body){return `<g transform="rotate(${to} ${x} ${y})">${from!==to?`<animateTransform attributeName="transform" type="rotate" from="${from} ${x} ${y}" to="${to} ${x} ${y}" dur=".24s" fill="freeze"/>`:''}${body}</g>`}
function localHit(key,v,interactive,body){return `<g ${interactive?`class="input-hit" role="button" tabindex="0" data-input="${key}" aria-label="入力 ${key} ${v}" aria-pressed="${!!v}"`:'aria-hidden="true"'}>${body}</g>`}
function inputPlaque(id,x,y,s){return rect(x-33,y-17,66,35,metal(id,'rim'),'#1a1209',1,6)+rect(x-30,y-14,60,29,'#132120','#4c3921',1.2,4,'class="input-ring"')+tag(x-15,y+5,s.key,'engrave-light')+tag(x+14,y+8,String(s.input),`value ${s.input?'on':''}`)}
function partLabel(x,y,t,anchor='middle'){return tag(x,y,t,'engrave',anchor)}
function bolt(id,x,y){return circle(x,y,5,metal(id),'#5d4f37',1)+circle(x,y,1.5,'#3c4538')}
// Sliding gate; A=1 raises the plate by 28 px. Its hole is drilled at one of two heights.
// The same upward actuator motion opens a direct passage, or shuts an inverted passage.
function slideGate(id,x,y,s,med,prev){
 const d=s.input?-28:0,d0=prev.input?-28:0;
 const hole=y+(s.nc?0:28),top=y-39,bottom=y+48;
 const delay=s.flow&&!prev.flow;
 let z=med==='water'?rect(x-62,y-13,124,26,wall)+rect(x-63,y-11,126,22,voidPipe):mounting(id,x-60,y-31,120,62,med)+rect(x-61,y-21,122,42,metal(id,med==='air'?'brass':'copper'),'#50361d',1.4,5)+rect(x-59,y-20,118,40,metal(id,'brush'))+rect(x-54,y-11,108,22,palette.bore,'#907952',.9,3);
 // The two half-bores are wetted independently; the central aperture is drawn separately.
 const left=med==='water'||med==='air'?s.left.wet:false,right=s.right.wet;
 const col=med==='water'?palette.water:palette.air;
 if(med==='water'){
  if(left||prev.left.wet)z+=line('M'+(x-64)+' '+y+'h52',lake,20,'style="stroke-linecap:butt"'+(left===prev.left.wet?'':' pathLength="1000" class="'+(left?'fill6':'drain7')+'"'));
  if(right||prev.right.wet)z+=line('M'+(x+12)+' '+y+'h52',lake,20,'style="stroke-linecap:butt"'+(right===prev.right.wet?'':' pathLength="1000" class="'+(right?'fill6':'drain7')+'"'));
 }else{
 if(left)z+=line(`M${x-54} ${y}H${x-13}`,col,12,`opacity=".78" ${s.left.wet&&!prev.left.wet?'class="after-motion"':''}`);
 if(right)z+=line(`M${x+13} ${y}H${x+54}`,col,12,`opacity=".78" ${s.right.wet&&!prev.right.wet?'class="after-motion"':''}`);
 }
 z+=rect(x-21,y-69,42,126,metal(id,'goldX'),'#211a10',1,6)+rect(x-16,y-66,32,120,'#111c1f','#b19f7b',1,4)+rect(x-24,y-72,48,9,metal(id),'#302113',1,2)+rect(x-24,y+49,48,10,metal(id),'#312213',1,3);
 // Aperture is a literal void between upper and lower pieces, moving with the rod.
 const plate=rect(x-12,top,24,hole-9-top,metal(id,'chrome'),'#b7b59b',1,2)+rect(x-12,hole+9,24,bottom-(hole+9),metal(id,'chrome'),'#b7b59b',1,2)+rect(x-12,hole-9,3,18,metal(id,'steel'))+rect(x+9,hole-9,3,18,metal(id,'steel'));
 const stem=rect(x-4.5,y-78,9,40,metal(id,'chrome'))+plate;
 z+=rect(x-16,y-9,32,18,palette.bore);
 if(left)z+=rect(x-22,y-6,10,12,col);
 if(right)z+=rect(x+12,y-6,10,12,col);
 z+=moveY(d0,d,stem);
 // The actual aperture is lit only when reachable; movement only on through-flow.
 if(med==='water'&&s.wet)z+=rect(x-15,y-9,30,18,lake);
 else if(s.wet)z+=line(`M${x-11} ${y}H${x+11}`,col,12,`opacity=".9" ${s.wet&&!prev.wet?'class="after-motion"':''}`);
 if(s.flow&&med==='water')z+=line('M'+(x-61)+' '+y+'h122',lake,16,'opacity="0" data-current="1"');
 if(s.flow&&med!=='water')z+=line(`M${x-54} ${y}H${x+54}`,media.find(m=>m.id===med).hue,3,`class="fluid-stream ${delay?'after-motion':''}" stroke-dasharray="8 22"`);
 z+=line(`M${x-19} ${y-13}H${x-13} M${x+13} ${y-13}H${x+19} M${x-19} ${y+13}H${x-13} M${x+13} ${y+13}H${x+19}`,'#d1c7a5',3);
 if(med==='air')z+=coupling(id,x-56,y)+coupling(id,x+56,y);
 z+=partLabel(x,y+77,`${s.nc?'入力0で開く':'入力1で開く'} · ${s.on?'開':'閉'}`);
 z+=tag(x,y+97,s.flow?'流れる':s.wet||s.left.wet||s.right.wet?'流れなし':'供給なし','engrave-light');
 return z;
}
function pilotActuator(id,x,y,s,prev,interactive,med){
 const water=med==='water',v=s.input,from=prev.input?-28:0,to=v?-28:0;
 const hue=water?'#99eaff':'#aeffdb',c=water?'#74c2c3':'#418e7e',drain=water?'排水':'排気';
 const route=water?'M-89 -150H-59q12 0 12 12v32q0 12 12 12H-16':'M-115 -150H-47V-94H-16';
 let z=line(route,'#a99470',14)+line(route,'#101e23',11)+line(route,v||water&&prev.input?c:'#16272a',9,water&&!!v!==!!prev.input?'pathLength="1000" class="'+(v?'fill6':'drain7')+'"':'');
 if(water&&v)z+=line('M-63 -150H-59q12 0 12 12v32q0 12 12 12H-26',c,8,'opacity="0" data-current="1"');
 const relief='M16 -94H52v21';
 z+=line(relief,'#be9863',8)+line(relief,'#0a1a1c',6)+line(relief,v||water&&prev.input?c:'#1e2829',4,water&&(v||prev.input)?spillAttrs(20,v,prev.input):'');
 if(v)z+=line(route,hue,2.8,'class="pilot-motion" stroke-dasharray="6 9"')+line(relief,hue,2,'class="pilot-motion" stroke-dasharray="4 11"');
 z+=water?catcher(52,-53,31):rect(45,-76,14,7,metal(id),'#423419',1,1)+partLabel(52,-50,drain);
 let source=water?rect(-140,-176,51,51,'#102332','#d1c7a5',1,6)+rect(-138,-162,47,35,metal(id,'water'))+ellipse(-114,-162,23,3,'#ace8f2')+rect(-140,-176,51,51,metal(id,'glass'))+rect(-144,-180,59,8,metal(id))+rect(-144,-130,59,8,metal(id)):'<g transform="translate(-115 -150) scale(.78)">'+gauge(id,0,0)+'</g>';
 z+=localHit(s.key,v,interactive,rect(-162,-226,124,129,'transparent')+'<g opacity="'+(v?1:.57)+'">'+source+'</g>'+(water?group(-77,-150,littleTap(v)):'')+inputPlaque(id,-115,-205,s));
 z+=partLabel(-115,-98,water?'制御水':'制御空気');
 z+=rect(-26,-190,52,112,metal(id,'goldX'),'#38230d',1.5,7)+rect(-18,-183,36,100,'#101c20','#9eaf95',1,4);
 if(v)z+=rect(-17,-141,34,57,c,'none',0,2,'opacity=".84"')+line('M-27 -94H27',hue,2,'class="pilot-motion" stroke-dasharray="6 9"')+(water?'':shape('M-13 -111v-16h-4l6 -8 6 8h-4v16Z',hue));
 z+=spring(0,-180,9,52+to,6);
 z+=moveY(from,to,rect(-17,-127,34,14,metal(id,'steel'),'#c4bda4',1.2,2)+rect(-4.5,-113,9,37,metal(id,'chrome')));
 z+=rect(-18,-183,36,99,metal(id,'glass'),'none',0,5)+rect(-29,-195,58,12,metal(id),'#482b13',1,3)+rect(-29,-86,58,10,metal(id),'#482b13',1,3);
 z+=partLabel(34,-164,'復帰ばね','start')+partLabel(34,-138,'ピストン','start')+partLabel(34,-112,v?'加圧':'低圧','start');
 return group(x,y,z);
}

function relayActuator(id,x,y,s,prev,interactive){
 const v=s.input,p=prev.input,dy=v?-27:0,dy0=p?-27:0,cx=x-110,cy=y-165;
 let z='';const coilTop=y-167,coilBottom=y-122,armY=y-88;
 // Closed low-voltage control loop, separate from the output circuit.
 const controlColor=v?'#f4c883':'#8d8058';
 z+=line(`M${cx-22} ${cy+49}V${cy+4}H${cx-12}`,controlColor,3)+line(`M${cx+14} ${cy+4}H${x-37}V${coilTop+10}`,controlColor,3)+line(`M${x+37} ${coilTop+10}H${x+53}V${cy+68}H${cx-22}V${cy+58}`,controlColor,3);
 // battery and hinged switch are explicit in the loop.
 z+=line(`M${cx-33} ${cy+49}h22 M${cx-28} ${cy+58}h12`, '#d9c394',3)+partLabel(cx-42,cy+89,'電池','start');
 z+=localHit(s.key,v,interactive,rect(cx-48,cy-33,100,70,'transparent','none',0,5)+circle(cx-12,cy+4,4,metal(id),'#c6ae83',1)+circle(cx+14,cy+4,4,metal(id),'#c6ae83',1)+turnTo(cx-12,cy+4,p?0:-35,v?0:-35,line(`M${cx-12} ${cy+4}H${cx+14}`,metal(id),5)+ball(id,cx+14,cy+4,6))+inputPlaque(id,cx-4,cy-35,s));
 z+=rect(x-21,coilTop-6,42,63,metal(id,'steel'),'#687967',1.2,5)+rect(x-35,coilTop,70,45,'#514b36','#ab9469',1.1,5)+rect(x-11,coilTop-6,22,63,metal(id,'steel'),'#778675',1,2);
 z+=rect(x-39,coilTop-7,78,10,metal(id,'steel'),'#261711',1,2)+rect(x-39,coilTop+42,78,10,metal(id,'steel'),'#261711',1,2);
 z+=repeat(10,j=>rect(x-35,coilTop+2+j*4,70,4,metal(id,'coil'),'#4a1b0c',.65,1.9)+line(`M${x-30} ${coilTop+3+j*4}h60`,'#ffdbad',.6,'opacity=".55"'));
 if(v)z+=rect(x-35,coilTop+2,70,40,'#ff92281d');
 if(v)z+=line(`M${x-15} ${coilBottom+6}C${x-53} ${coilBottom+18} ${x-50} ${coilBottom-50} ${x-12} ${coilTop-5} M${x+15} ${coilBottom+6}C${x+53} ${coilBottom+18} ${x+50} ${coilBottom-50} ${x+12} ${coilTop-5}`,'#e7c282',1.6,'stroke-dasharray="3 5" opacity=".9"');
 // Armature travels upward and pulls an insulated rod. NO/NC differ in bridge mounting height.
 const bridgeRest=y+(s.nc?0:27);
 z+=spring(x+34,y-113,6,Math.max(5,armY+dy-(y-113)),4)+line(`M${x+34} ${y-113}h14`, '#8f8060',3);
 z+=moveY(dy0,dy,rect(x-25,armY-5,50,12,metal(id,'steel'),'#c1c2a6',1,2)+line(`M${x} ${armY+7}V${bridgeRest-8}`,'#d5d0ad',6)+rect(x-5,bridgeRest-16,10,16,metal(id,'ceramic'),'#957d57',1,2)+rect(x-36,bridgeRest-4,72,8,metal(id,'copper'),'#432a19',1,3)+circle(x-35,bridgeRest,5,metal(id),'#e1c48d',1.3)+circle(x+35,bridgeRest,5,metal(id),'#e1c48d',1.3));
 z+=rect(x-65,y-4,29,8,metal(id,'copper'))+rect(x+36,y-4,29,8,metal(id,'copper'))+circle(x-36,y,5,metal(id),'#e0c38c',1.2)+circle(x+36,y,5,metal(id),'#e0c38c',1.2);
 if(s.flow)z+=line(`M${x-61} ${y}H${x+61}`,'#f4d58d',2,`class="fluid-stream ${!prev.flow?'after-motion':''}" stroke-dasharray="3 18"`);
 z+=partLabel(x+44,coilTop-12,'電磁石','start')+partLabel(x+43,armY+10,'可動鉄片','start')+partLabel(x+12,y-45,'絶縁棒','start')+partLabel(x,y+56,`${s.nc?'入力0で接続':'入力1で接続'} · ${s.on?'接続':'切断'}`)+partLabel(x,y+76,s.flow?'電流あり':'電流なし');return z;
}
function mechActuator(id,x,y,s,prev,interactive){
 const q=s.on?1:0,p=prev.on?1:0,slide=q?23:0,old=p?23:0;let z='';
 z+=mounting(id,x-69,y-34,138,68,'mech');
 // Split drive / driven shafts, splines and dog teeth. Collar slides axially along the drive shaft.
 z+=line(`M${x-64} ${y}H${x-4} M${x+13} ${y}H${x+64}`,metal(id,'steel'),12)+rect(x-51,y-13,49,26,metal(id,'steel'),'#b7b59a',1,3)+rect(x+12,y-18,38,36,metal(id,'steel'),'#a7aa95',1,3);
 for(let k=0;k<3;k++){let yy=y-9+k*9;z+=line(`M${x-47} ${yy}H${x-5} M${x+11} ${yy}H${x+25}`,'#5c6656',2.2)}
 const collar=rect(x-41,y-24,37,48,metal(id),'#c0a873',1.3,4)+rect(x-28,y-24,7,48,'#594d35','#b99b65',1,2)+rect(x-5,y-15,7,7,metal(id),'#be9f6d',.8,1)+rect(x-5,y+8,7,7,metal(id),'#be9f6d',.8,1);
 z+=moveX(old,slide,collar);
 // Fork sits in circumferential groove; pivot turns and its pin slides vertically in the fork slot.
 const px=x-25,py=y-98,angle=q?-Math.asin(23/72)*180/Math.PI:0,oldAngle=p?-Math.asin(23/72)*180/Math.PI:0;
 z+=line(`M${px-23} ${py}H${px+23}`,'#968361',5)+bolt(id,px,py);
 z+=moveX(old,slide,line(`M${x-25} ${y-25}V${y-51}`,metal(id,'steel'),6)+rect(x-32,y-55,14,25,metal(id,'steel'),'#a7a58a',1.1,4)+circle(x-25,y-46,4,'#223129','#aaa484',1));
 z+=bezel(id,px,py,18);
 const lever=rect(px-5,py-43,10,118,metal(id,'goldX'),'#513721',1,3)+ball(id,px,py-43,13)+circle(px,py+72,5,metal(id),'#927c51',1);
 z+=localHit(s.key,s.input,interactive,rect(px-42,py-62,109,82,'transparent','none',0,8)+turnTo(px,py,oldAngle,angle,lever)+inputPlaque(id,px-77,py-30,s));
 z+=bolt(id,px,py)+partLabel(x+27,y-54,'フォーク','start')+partLabel(x,y+70,`${s.nc?'入力0で連結':'入力1で連結'} · ${s.on?'連結':'離脱'}`)+partLabel(x,y+90,s.drive&&s.on?'回転を伝える':'回転は伝わらない');
 // End-on rotation witnesses: left shaft follows upstream; right only when coupled.
 z+=shaftGear(id,x-46,y+42,11,!!s.drive)+shaftGear(id,x+46,y+42,11,!!(s.drive&&s.on));return z;
}
function oneWay(id,x,y,operating){return `<g>${circle(x,y,14,'#2b3328','#b3a27a',1.5)}${line(`M${x-5} ${y-6}L${x+5} ${y}L${x-5} ${y+6}`,operating?'#f5d99e':'#7e816b',2.2)}${line(`M${x+8} ${y-7}v14`,'#c5b790',1.7)}</g>`}
function physicalModule(id,x,y,s,p,med,interactive){
 let z=`<g data-module="${s.key}" data-open="${Number(s.on)}" data-flow="${Number(s.flow)}" data-wet="${Number(s.wet)}">`;
 if(med==='air'||med==='water'){z+=pilotActuator(id,x,y,s,p,interactive,med)+slideGate(id,x,y,s,med,p)}else if(med==='relay')z+=relayActuator(id,x,y,s,p,interactive);else z+=mechActuator(id,x,y,s,p,interactive);
 return z+'</g>';
}
function renderPhysical(medium,g,a,b,{interactive=true,compact=false,previousInputs=null}={}){
 const id='p'+(++svgId),m=media.find(x=>x.id===medium),hue=m.hue,model=physicalModel(g,a,b),old=previousInputs?physicalModel(g,...previousInputs):model,out=model.out,parallel=model.paths.length===2;
 const W=1020,H=parallel?734:454,sy=parallel?420:258,src=93,split=180,join=839,ox=916,ys=parallel?[262,606]:[sy];const xxs=g==='AND'?[380,650]:[510];
 let html=defs(id,hue)+board(id,W,H,medium)+tag(36,28,m.sub,'engrave-light','start')+tag(W-36,28,g,'engrave-light','end');
 const connected=!!out;
 const waterPaths=['','',''];
 const beforePipes=html.length;
 const segment=(d,wet,flow,oldWet=wet,oldFlow=flow,w=22)=>{
  if(medium==='water'){
   waterPaths[0]+=line(d,wall,w+4);
   waterPaths[1]+=line(d,voidPipe,w);
   if(wet||oldWet)waterPaths[2]+=line(d,lake,w-2,'data-channel="water" data-wet="'+Number(wet)+'" data-flow="'+Number(flow)+'" '+(wet===oldWet?'':'pathLength="1000" class="'+(wet?'fill6':'drain7')+'"'));
   return '';
  }
  return channel(id,d,medium,wet,flow,wet&&!oldWet||flow&&!oldFlow,w);
 };
 html+=segment(`M${medium==='relay'?src+35:src+50} ${sy}H${split}`,true,connected,true,!!old.out);
 if(parallel){model.paths.forEach((p,i)=>{html+=segment(`M${split} ${sy}V${ys[i]}`,true,p.complete,true,old.paths[i].complete)})}
 model.paths.forEach((path,i)=>{
  let yy=ys[i],from=split;const oldPath=old.paths[i];path.valves.forEach((s,j)=>{
    let x=xxs[j],left=path.segments[j],right=path.segments[j+1],ol=oldPath.segments[j],orr=oldPath.segments[j+1];
    html+=segment(`M${from} ${yy}H${x-61}`,medium==='mech'?left.drive:left.wet,left.flow,medium==='mech'?ol.drive:ol.wet,ol.flow);
    html+=physicalModule(id,x,yy,{...s,left,right},{...oldPath.valves[j],left:ol,right:orr},medium,interactive);from=x+61;
  });const z=path.segments.at(-1),oz=oldPath.segments.at(-1);
  html+=segment(`M${from} ${yy}H${join}`,medium==='mech'?z.drive:z.wet,z.flow,medium==='mech'?oz.drive:oz.wet,oz.flow);
  if(parallel){html+=segment(`M${join} ${yy}V${sy}`,medium==='mech'?path.complete:z.wet,path.complete,medium==='mech'?oldPath.complete:oz.wet,oldPath.complete);if(medium==='mech')html+=oneWay(id,join-80,yy,path.complete)}
 });
 html+=segment(`M${join} ${sy}H${medium==='relay'?ox-44:medium==='air'?ox-35:ox-48}`,connected,connected,!!old.out,!!old.out);
 if(medium==='water')html=html.slice(0,beforePipes)+waterPaths.join('')+html.slice(beforePipes);
 if(parallel&&medium!=='water'){html+=circle(split,sy,medium==='relay'?4:8,medium==='relay'?'#c4b289':metal(id),'#a58c61',1);html+=circle(join,sy,medium==='relay'?4:8,medium==='relay'?'#c4b289':metal(id),'#a58c61',1)}
 if(medium==='water'&&parallel)html+=reservoir(id,src,sy,ys[0]-84);else html+=sourceDevice(id,medium,src,sy,hue);
 if(medium==='air')html+=coupling(id,src+52,sy)+coupling(id,ox-(medium==='air'?36:52),sy);
 html+=outputDevice(id,medium,ox,sy,out,hue).replace('class="turn"',out&&!old.out?'class="turn delayed-turn"':'class="turn"');
 if(medium==='water'){
   // Flow has a real source and sink. Blue static water is never animated in an isolated branch.
   html+=tag(src,parallel?ys[0]-94:sy-82,'高い水面','engrave')+partLabel(ox,sy-73,'低圧側');
   html+=line('M'+ox+' '+(sy+49)+'v29',out||old.out?lake:voidPipe,8,out||old.out?spillAttrs(21,out,old.out):'');
 }else if(medium==='air'){
   // Supply pressure drives cylinder, continuous flow is possible through an explicit bleed at the outlet.
   html+=tag(src,sy-89,'供給圧 P','engrave')+partLabel(ox,sy-106,'出力シリンダ')+line(`M${ox-35} ${sy}H${ox-22}`,out?palette.air:palette.bore,7);
   if(out)html+=line(`M${ox+35} ${sy+31}q14 0 14 16v18`,hue,2.5,'class="fluid-stream" stroke-dasharray="4 9"');
 }else if(medium==='relay'){
   const ret=H-29;html+=channel(id,`M${ox+18} ${sy+46}H${ox+62}V${ret}H${src-60}V${sy+51}H${src-18}`,medium,false,!!out,!!out&&!old.out,10);
 }else if(parallel){html+=partLabel(join-83,sy-20,'逆駆動防止');}
 return {out,svg:`<svg class="${medium}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="${m.name} ${g} ゲート">${html}</svg>`};
}
// MOS cross-section stylization; the gate electrode is isolated from the source/drain channel.
// A/B terminal tags are the same electrical nodes throughout the drawing.
function mos(id,x,y,type,key,input,active,hue,interactive){
 const closed=type==='p'?!input:!!input,voltage=input?'#a8e9c9':'#9aa597',diff=type==='p'?'#c4a177':'#8ab1a0';
 let z=`<g data-mos="${type}${key}" data-open="${Number(closed)}">`;
 z+=rect(x-23,y-29,56,58,metal(id,'rim'),'#181718',1,4)+rect(x-21,y-27,52,54,metal(id,'silicon'),'#123637',1,3)+repeat(5,j=>line(`M${x+10+j*4} ${y-10}v20`,'#8faeba',.7,'opacity=".38"'));
 z+=rect(x-6,y-23,32,12,metal(id,type==='p'?'copper':'steel'),'#b3b198',.9,2)+rect(x-6,y+11,32,12,metal(id,type==='p'?'copper':'steel'),'#b3b198',.9,2);
 z+=line(`M${x+5} ${y-31}V${y-17} M${x+5} ${y+17}V${y+31}`,metal(id,'steel'),3.5);
 z+=rect(x-5,y-10,8,20,closed?(active?hue:diff):'#28372e','none',0,2);
 // Gap / oxide strip: even with channel formation the input is not electrically joined to it.
 z+=rect(x-15,y-14,4,28,'#e3dcca','#a5a185',.6,1)+rect(x-24,y-14,8,28,metal(id,'goldX'),'#8f7d55',.8,1);
 z+=line(`M${x-49} ${y}H${x-25}`,voltage,3);
 if(closed)for(let j of [-7,0,7])z+=line(`M${x-10} ${y+j}h5`,'#d1efd2',1.2,'opacity=".85"');
 const plaque=rect(x-100,y-15,48,30,'#26352c','#9e8962',1.1,4,'class="input-ring"')+tag(x-88,y+4,key,'engrave-light')+tag(x-65,y+7,String(input),`value ${input?'on':''}`);
 z+=key==='Z'?plaque:localHit(key,input,interactive,plaque);
 z+=tag(x+37,y-5,type==='p'?'pMOS':'nMOS','engrave','start')+partLabel(x+37,y+13,closed?'導通':'遮断','start');
 return z+'</g>';
}
function cmosStage(id,cx,gate,inputs,hue,inputNames=['A','B'],interactive=true){
 const inv=gate==='NOT',isNand=gate==='NAND',a=inputs[0],b=inputs[1];
 const p=inv?[[[inputNames[0],a]]]:isNand?[[['A',a]],[['B',b]]]:[[['A',a],['B',b]]];const n=inv?[[[inputNames[0],a]]]:isNand?[[['A',a],['B',b]]]:[[['A',a]],[['B',b]]];
 const pull=p.some(row=>row.every(s=>!s[1])),down=n.some(row=>row.every(s=>s[1]));if(pull===down)throw Error('CMOS network invariant');const out=bit(pull),G='#74816e',low='#aab3ac',topY=100,midY=281,botY=465;
 let svg=line(`M${cx-103} ${topY}H${cx+103}`,'#adc9a5',4)+line(`M${cx-103} ${botY}H${cx+103}`,'#9da99a',4)+tag(cx,88,'VDD','engrave-light')+tag(cx,485,'GND','engrave-light');
 function bank(rows,type,top,bottom){let res='';rows.forEach((row,i)=>{
   const x=cx+(rows.length===2?(i===0?-103:103):0),reachable=row.every(s=>type==='p'?!s[1]:!!s[1]),col=type==='p'?hue:low,color=reachable?col:G;
   const yy=row.length===2?[top+45,bottom-45]:[(top+bottom)/2];
   res+=line(`M${cx} ${top}H${x+5}V${yy[0]-31}`,color,3.5);
   row.forEach((s,j)=>{res+=mos(id,x,yy[j],type,s[0],s[1],reachable,col,interactive);if(j<row.length-1)res+=line(`M${x+5} ${yy[j]+31}V${yy[j+1]-31}`,color,3.5);});
   res+=line(`M${x+5} ${yy.at(-1)+31}V${bottom}H${cx}`,color,3.5);
 });return res;}
 svg+=bank(p,'p',topY,midY)+bank(n,'n',midY,botY)+circle(cx,midY,5,out?hue:low,'#abb8a3',1.3);return {svg,out};
}
function renderCMOS(g,a,b,{interactive=true,compact=false}={}){
 const id='c'+(++svgId),hue=media[3].hue,hasInv=g==='AND'||g==='OR',base=g==='AND'?'NAND':g==='OR'?'NOR':g,x=hasInv?329:485;
 const first=cmosStage(id,x,base,[a,b],hue,['A','B'],interactive);let out=first.out;
 let svg=defs(id,hue)+board(id,1020,520,'cmos')+tag(36,29,'CMOS · 電圧で導通を制御','engrave-light','start')+tag(984,29,g,'engrave-light','end');
 svg+=first.svg+tag(x,59,base,'engrave-light');
 if(hasInv){
   // Output Z drives both insulated gates of the second stage. Wire routing uses the named node Z.
   const sx=755;const second=cmosStage(id,sx,'NOT',[out,0],hue,['Z'],false);
   svg+=line(`M${x} 281H${sx-139}V190H${sx-100} M${sx-139} 281V373H${sx-100}`,out?hue:'#aab3ac',2.8)+circle(sx-139,281,4,out?hue:'#aab3ac')+tag(sx-139,266,'Z='+out,'engrave');
   svg+=second.svg+tag(sx,59,'NOT','engrave-light');out=second.out;svg+=line(`M${sx} 281H929`,out?hue:'#aab3ac',4);
 }else svg+=line(`M${x} 281H929`,out?hue:'#aab3ac',4);
 svg+=rect(916,253,85,56,'#203029','#87977b',1.5,7)+tag(934,280,'Y','engrave-light')+tag(975,290,String(out),`value ${out?'on':''}`)+partLabel(955,330,out?'VDD':'GND');
 // A small material key follows the cross-section geometry; named A/B contacts all share the same voltage.
 svg+=rect(19,416,12,16,metal(id),'#a68e65',.8,1)+partLabel(38,429,'ゲート電極','start')+rect(19,441,12,16,'#e3dcca','#a5a185',.7,1)+partLabel(38,454,'絶縁膜','start')+rect(19,466,12,16,hue,'none',0,1)+partLabel(38,479,'導通チャネル','start');
 svg+=tag(36,507,'同じ A / B は同じ電位。色は電位への接続で、定常電流ではない。','engrave','start');
 return {out,svg:`<svg class="cmos" viewBox="0 0 1020 520" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="CMOS ${g} ゲート">${svg}</svg>`};
}
function renderGate(m,g,a,b,opts={}){return m==='cmos'?renderCMOS(g,a,b,opts):renderPhysical(m,g,a,b,opts)}
// NAND circuits are data-flow DAGs. Every displayed internal value is generated by this evaluator.
// Explicit positions avoid overlapping gates and make the two adder carries clearly traceable.
const coords={
 NOT:{A:[100,230],n1:[460,230],Y:[820,230]},
 AND:{A:[100,155],B:[100,305],n1:[365,230],n2:[605,230],Y:[840,230]},
 OR:{A:[100,145],B:[100,315],n1:[355,145],n2:[355,315],n3:[640,230],Y:[840,230]},
 XOR:{A:[77,150],B:[77,310],n1:[270,230],n2:[475,135],n3:[475,325],n4:[680,230],Y:[850,230]},
 '半加算器':{A:[77,135],B:[77,325],n1:[238,230],n2:[430,100],n3:[430,300],n4:[650,182],n5:[650,410],S:[850,182],C:[850,410]},
 '全加算器':{A:[55,105],B:[55,265],I:[55,425],n1:[188,185],n2:[326,75],n3:[326,290],n4:[470,185],n5:[600,345],n6:[720,110],n7:[720,300],n8:[861,200],n9:[861,423],S:[1020,200],C:[1020,423]}
};
function graphSVG(target,a,b,c,selected){const {g,v}=calcGraph(target,a,b,c),pos=coords[target],big=target==='全加算器',W=big?1100:920,H=480,id='g'+(++svgId),hue=currentMedia().hue;let svg=defs(id,hue)+rect(0,0,W,H,`url(#${id}grid)`);let links=[];const isInput=k=>g.input.includes(k);const val=k=>v[k];const wires=[];
 function endpoint(k){let [x,y]=pos[k];return [x+(isInput(k)?27:48),y]};
 function route(from,to,pin,idx){const [x,y]=endpoint(from),[tx,ty]=pos[to],endX=tx-48,endY=ty+(pin===0?-13:13);let mid=x+(endX-x)*.48;let d=`M${x} ${y}H${mid}V${endY}H${endX}`;
 // Long carry branches use the lower bus so they don't pass through the XOR blocks.
 if(target==='全加算器'&&from==='n1'&&to==='n9'){d=`M${x} ${y}H${x+12}V462H${endX-17}V${endY}H${endX}`;}else if(target==='全加算器'&&from==='I'&&(to==='n5'||to==='n7')){let bus=468+(to==='n7'?5:-3);d=`M${x} ${y}H${x+27}V${bus}H${endX-22}V${endY}H${endX}`;}else if(target==='半加算器'&&from==='n1'&&to==='n5'){d=`M${x} ${y}H${x+13}V455H${endX-24}V${endY}H${endX}`;}return d}
 g.nodes.forEach(([k,l,r])=>{[l,r].forEach((from,i)=>{const d=route(from,k,i,0);wires.push({d,on:val(from),from,to:k});});});g.outputs.forEach(([name,from])=>{const [x,y]=endpoint(from),[tx,ty]=pos[name];wires.push({d:`M${x} ${y}H${tx-28}`,on:val(from),from,to:name});});
 // First draw dark path underlays. Active voltage tracks are drawn on top; crossings don't imply a junction.
 wires.forEach(w=>{svg+=line(w.d,'#181e17',8)+line(w.d,'#68705a',3)});wires.forEach(w=>{if(w.on)svg+=line(w.d,hue,3,'opacity=".9"')+line(w.d,'#eaf4ce',1.7,'stroke-dasharray="2 18" class="wirePulse"');});
 g.input.forEach(k=>{let [x,y]=pos[k];svg+=`<g class="input-hit" role="button" tabindex="0" data-input="${k}" aria-pressed="${!!v[k]}" aria-label="入力 ${k} ${v[k]}">${rect(x-27,y-29,54,58,'#2b3529','#9d825a',1.8,7,'class="input-ring"')}${tag(x,y-8,k==='I'?'Cin':k,'engrave')}${tag(x,y+20,String(v[k]),`value ${v[k]?'on':''}`)}</g>`});
 g.nodes.forEach(([k,l,r],i)=>{const [x,y]=pos[k],sel=k===selected; const a=v[l],b=v[r],q=v[k];svg+=`<g class="gate-hit" role="button" tabindex="0" data-node="${k}" aria-label="NAND ${i+1}、入力 ${a} ${b}、出力 ${q}">${rect(x-48,y-31,96,62,sel?'#475341':metal(id,'dark'),sel?'#b6dfbd':'#8d815e',sel?2.2:1.3,6,'class="gate-outline"')}${screw(id,x-40,y-23,3)}${screw(id,x+39,y+23,3)}${circle(x-48,y-13,3.5,a?hue:'#58644f','#a29876',.7)}${circle(x-48,y+13,3.5,b?hue:'#58644f','#a29876',.7)}${line(`M${x-31} ${y-13}H${x-13}M${x-31} ${y+13}H${x-13}`,'#a39a75',2)}${rect(x-12,y-15,31,30,metal(id,'silicon'),'#b3a078',1,4)}${line(`M${x-6} ${y-8}V${y+8}M${x+7} ${y-8}V${y+8}`,'#c6af85',2)}${circle(x+15,y,3.5,q?hue:'#504f40','#c2aa78',.8)}${line(`M${x+19} ${y}H${x+48}`,q?hue:'#6d755e',2)}${tag(x+32,y-7,String(q),`value ${q?'on':''}`)}${tag(x,y-39,'N'+(i+1)+' · NAND','engrave')}${tag(x-30,y-19,String(a),'tiny engrave')}${tag(x-30,y+26,String(b),'tiny engrave')}</g>`});
 g.outputs.forEach(([name,from])=>{const [x,y]=pos[name],q=v[from];svg+=rect(x-28,y-31,56,62,'#26352a','#917c58',1.5,6)+tag(x,y-9,name==='C'?'Carry':name==='S'?'Sum':name,'tiny engrave')+tag(x,y+18,String(q),`value ${q?'on':''}`)});svg+=tag(20,24,'NAND × '+g.nodes.length,'engrave-light','start')+tag(W-18,25,'各部品を選ぶと内部が見える','engrave','end');return {svg:`<svg class="network" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="NANDで構成した${target}">${svg}</svg>`,g,v}}
// UI: render only on a deliberate input/mode change. All idle animations are browser-native CSS.
// Two separate pilot chambers. Each feeds a restricted bleed; only the membrane
// and rod carry force across the boundary. Values describe a normalized cutaway.
const train={feeds:[1,1,1],pressure:[0,0],inverse:false,slow:false};
function trainInput(t,k,aperture){
 if(k<3)return t.feeds[k];
 if(k<5)return t.travel[k-2]===1&&aperture[k-3]>0;
 return k===7?t.travel[4]===1:t.pressure[k-5]>.005;
}
function advance(t,dt){
 if(t.travel){
  const a=readTrain(t).aperture;
  for(let k=0;k<t.streams.length;k++){
   if(k===1||k===2)t.streams[k].blocked=a[k-1]===0;
   transport(t.streams[k],trainInput(t,k,a),dt*(k<5?3.1:4.5));
   if(k<5)t.travel[k]=t.streams[k].v;
   const p=t.streams[k];
   if(p.fall)fallStep(p.fall,p.v===1,dt);
  }
 }
 for(let j=0;j<2;j++){
  let q=readTrain(t).flow[j],p=t.pressure[j];
  let v=p+(q-p)*(1-Math.exp(-dt/(q>p?.62:.49)));
  t.pressure[j]=Math.abs(v-q)<.002?q:v;
 }
 return readTrain(t);
}
function ink(x,y,str,size=17,anchor='middle',color='#f6e5c4',attrs=''){
 return '<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" font-size="'+size+'" font-family="system-ui,sans-serif" fill="'+color+'" '+attrs+'>'+str+'</text>';
}
function littleTap(open,attrs=''){
 const arm=line('M-12 0H12',lake,7)+line('M7 -7L22 -22',brass,6)+circle(22,-22,9,rust,inkBlack,1.5);
 return circle(0,0,14,'#152729',brass,2)+'<g transform="rotate('+(open?0:-90)+')" '+attrs+'>'+arm+'</g>';
}
function trainSupply(id,med,i,x,y,hue){
 const k='ABC'[i], water=med==='water';
 const art=water?rect(-33,-32,66,64,'#091c2a','#aac5c7',1.4,7)+rect(-31,-18,62,48,metal(id,'water'),'none',0,4)+ellipse(0,-18,31,3,'#95e9ff')+rect(-32,-33,64,65,metal(id,'glass'),'none',0,5)+repeat(5,j=>line('M20 '+(j*8-14)+'h7','#d6fafc',1.3))+rect(-37,-36,74,9,metal(id),'#231204',1,2)+rect(-37,27,74,9,metal(id),'#231204',1,2):bezel(id,0,0,41)+circle(0,0,32,metal(id,'face'))+repeat(21,j=>rotate(-115+j*11.5,line('M0 -29V'+(j%5?-25:-21),'#362417',j%5?1:2)))+group(0,0,shape('M-2 6L0 -23L2 6Z','#ae2416'),'id="needle'+i+'"')+circle(0,0,4,'#432f16')+ink(0,19,'P',13,'middle','#3c2814');
 return group(x,y,mounting(id,-47,-47,94,105,med)+art+(water?group(43,0,littleTap(train.feeds[i],'id="chainTap'+i+'"')):'')+
 rect(-45,-45,90,101,'none',hue,1.6,8,'class="input-ring"')+
 rect(-39,34,78,32,metal(id,'rim'),'#150d07',1,5)+rect(-36,37,72,26,'#0c1518','none',0,4)+ink(-18,57,k,20)+ink(14,57,'1',21,'middle',hue,'id="feedValue'+i+'" font-weight="600"')+
 rect(-51,-54,102,125,'transparent'), 'id="feed'+i+'" class="input-hit" role="button" tabindex="0" data-feed="'+i+'" aria-label="供給 '+k+'"');
}
function trainMachine(med,narrow){
 const water=med==='water',id='train-',hue=water?'#98e9ff':'#aaffe2',tint=water?'#74c2c3':'#3f9985',exit=water?'排水':'排気';
 const W=narrow?564:910,H=water?588:554,source=narrow?68:90,xx=narrow?[203,366]:[318,591],wheel=W-(narrow?69:95),pitch=178,ys=[79,257,435];
 let z=defs(id,hue)+board(id,W,H,med),valves='';
 const pipe=(d,key,w=23)=>water?line(d,wall,w+4)+line(d,voidPipe,w)+line(d,lake,w-2,'pathLength="1000" opacity="0" data-fill="'+key+'"'):line(d,'#050c10',w+7)+line(d,'#9b916e',w+4)+line(d,'#0a191c',w)+line(d,tint,w-2,'data-fill="'+key+'"')+line(d,hue,w*.47,'data-fill="'+key+'" stroke-opacity=".35"')+line(d,'#fff',1.8,'transform="translate(0 -'+(w*.36)+')" opacity=".48"')+line(d,'#fff',w*.15,'data-run="'+key.slice(-1)+'" stroke-dasharray="9 21" class="fluid-stream"');
 for(let i=0;i<3;i++){
  const y=ys[i],end=i===2?wheel-36:xx[i]-49;
  if(i===0)z+=pipe('M'+(source+47)+' '+y+'H'+end,'f0');
  else {
   let x=xx[i-1];
   z+=pipe('M'+(source+47)+' '+y+'H'+(x-41),'s'+i)+pipe('M'+(x+41)+' '+y+'H'+end,'f'+i);
  }
  if(i<2){
   const x=xx[i],u=x+(narrow?90:129);
   if(water)z+=pipe('M'+(x+46)+' '+y+'H'+(u-10)+'q10 0 10 10v14','d'+i,8)+catcher(u,y+54,36);
   else {
   z+=line('M'+(x+46)+' '+y+'H'+u+'v24','#9c885e',11)+line('M'+(x+46)+' '+y+'H'+u+'v24','#0b191b',7)+line('M'+(x+46)+' '+y+'H'+u+'v24',tint,6,'data-bleed="'+i+'"')+line('M'+(x+46)+' '+y+'H'+u+'v24',hue,2.5,'class="fluid-stream" stroke-dasharray="4 11" data-bleed="'+i+'"')+rect(u-9,y+18,18,8,metal(id),'#4c3920',1,1)+ink(u,y+49,exit,narrow?17:15,'middle','#d8ccb1');
   z+=rect(x+60,y-8,10,16,metal(id,'goldX'),'#31210d',1,2);
   }
   valves+=trainValve(id,i,x,y,med,narrow,hue,tint);
  }
  z+=trainSupply(id,med,i,source,y,hue);
  if(!narrow)z+=ink(source+78,y-27,[water?'制御水':'制御空気','第１流路','第２流路'][i],16,'start',hue);
 }
 z+=valves;
 const y=ys[2];
 z+=group(wheel,y,(water?pipe('M0 42v33','d2',13):line('M0 42v33','#887654',19)+line('M0 42v33','#0c1919',13)+line('M0 42v33',hue,4,'class="fluid-stream" stroke-dasharray="6 9" data-run="2"'))+bezel(id,0,0,49)+circle(0,0,40,'#0e1a1d')+circle(0,0,40,metal(id,med),'none',0,'data-fill="f2"')+'<g id="rotor" class="turn">'+repeat(water?12:8,k=>rotate(k*(water?30:45),shape(water?'M-3 -7L-5 -33L-12 -36L4 -37L3 -7Z':'M-2 -8Q-18 -28 1 -37Q14 -37 3 -7Z',metal(id,water?'rim':'steel'),'#26190e',1)))+'</g>'+bezel(id,0,0,12)+(water?'':screw(id,0,0,7))+ink(0,-65,'Y',23,'middle',hue,'id="trainY"')+(water?catcher(0,111,44):ink(0,93,exit,15)));
 if(!narrow)z+=ink(W-43,51,water?'水圧':'空気圧',21,'end')+ink(W-43,78,'A  →  X  →  Y',16,'end',hue);
 return '<svg class="'+med+'" viewBox="0 0 '+W+' '+H+'" role="group" aria-label="圧力で二つの弁を順に動かす" xmlns="http://www.w3.org/2000/svg">'+z+'</svg>';
}
function trainValve(id,i,x,y,med,narrow,hue,tint){
 const inv=i===1&&train.inverse;
 let z=rect(-53,-31,106,90,metal(id,'goldX'),'#382211',2,9)+rect(-45,-23,90,76,'#131f22','#e0dcb4',1,6)+rect(-56,-33,112,12,metal(id),'#36220f',1,3)+(med==='water'?'':screw(id,-46,-27,4)+screw(id,46,-27,4));
 z+=rect(-54,-10,108,20,'#0e2428')+rect(-55,-10,110,20,tint,'none',0,0,'data-fill="f'+i+'"');
 z+='<path id="pocket'+i+'" fill="'+tint+'"/>'+line('M-53 0H52',hue,3.4,'data-run="'+i+'" class="fluid-stream" stroke-dasharray="9 21"');
 z+=rect(-45,-20,90,72,metal(id,'glass'),'none',0,4)+rect(-37,51,74,10,metal(id),'#3c240f',1,2);
 z+=rect(-25,62,50,68,'#091215','#987a48',2,4)+rect(-28,120,56,10,metal(id),'#4c3115',1,3);
 if(med==='water'){
  z+=rect(-48,164.5,96,27,wall)+rect(-49,166.5,98,23,voidPipe)+rect(-22,131,44,33,iron)+rect(-22,192,44,33,iron)+
   rect(-50,167.5,36,21,tint,'none',0,0,'data-fill="s'+(i+1)+'"')+rect(14,167.5,36,21,tint,'none',0,0,'data-fill="g'+(i+1)+'"');
 }else{
 z+=rect(-47,156,94,44,metal(id,'copper'),'#372412',1,4)+rect(-47,166,94,24,'#0b191c','#cda55d',1,2)+rect(-47,168,33,20,tint,'none',0,0,'data-fill="s'+(i+1)+'"')+rect(14,168,33,20,tint,'none',0,0,'data-fill="f'+(i+1)+'"');
 z+=line('M-47 178h33M14 178h33',hue,3,'data-run="'+(i+1)+'" class="fluid-stream" stroke-dasharray="9 21"')+coupling(id,-49,178)+coupling(id,49,178)+rect(-21,131,42,95,metal(id,'goldX'),'#321c09',1,4)+rect(-16,134,32,88,'#0d1616')+rect(-21,168,42,20,'#0b171b')+rect(-20,168,6,20,tint,'none',0,0,'data-fill="s'+(i+1)+'"')+rect(14,168,6,20,tint,'none',0,0,'data-fill="f'+(i+1)+'"');
 }
 z+='<clipPath id="port'+i+'"><rect x="-16" y="168" width="32" height="20"/></clipPath><g clip-path="url(#port'+i+')">'+rect(-16,168,32,20,tint,'none',0,0,'data-fill="'+(med==='water'?'g':'f')+(i+1)+'"')+line('M-16 178H16',hue,3.5,'data-run="'+(i+1)+'" stroke-dasharray="9 21" class="fluid-stream"')+'</g>';
 const hole=inv?178:146;
 z+='<g id="rod'+i+'">'+rect(-6,14,12,119,metal(id,'chrome'),'#1d170d',.8)+rect(-18,11,36,8,metal(id),'#211509',1,2)+rect(-22,62,44,8,metal(id,'steel'),'#30220f',1,2)+rect(-14,103,28,hole-113,metal(id,'chrome'),'#131a1b',1,2)+rect(-14,hole+10,28,193-hole-10+6,metal(id,'chrome'),'#131a1b',1,1)+(med==='water'?'':rect(-14,hole-10,3,20,metal(id,'steel'))+rect(11,hole-10,3,20,metal(id,'steel')))+'</g>';
 z+='<g transform="translate(0 72)"><g id="coil'+i+'">'+spring(0,1,15,51,6)+'</g></g>';
 z+='<path id="rubber'+i+'" stroke="#ffce88" stroke-width="5" fill="none"/>'+(med==='water'?'':screw(id,-45,13,4)+screw(id,45,13,4))+repeat(2,j=>line('M'+(j?23:-23)+' 65v53','#d1b175',3));
 z+=rect(-25,125,50,10,metal(id),'#231209',1,2)+rect(-23,222,46,9,metal(id),'#231209',1,2);
 if(med!=='water')z+='<g id="push'+i+'" fill="'+hue+'">'+repeat(3,j=>group((j-1)*22,0,shape('M-2 -9H2V0H7L0 8L-7 0H-2Z',hue)))+'</g>';
 z+=ink(0,-45,i?'X':'A',narrow?21:17,'middle',hue,'id="pressure'+i+'"')+ink(41,96,'',narrow?20:18,'start','#fff0c5','id="valve'+i+'"');
 if(!narrow)z+=line('M-46 16h-26l-20 16h-23','#bead82',1.3)+ink(-103,51,'膜',16)+ink(-48,106,'ばね',15,'end','#d9caa7')+ink(42,119,inv?'圧力で閉じる':'圧力で開く',15,'start','#ddcbac');
 return group(x,y,z,'data-valve="'+i+'"');
}
let lastTime=0,frame=0,lastSize=null,rack=null;
function paintTrain(){
 wakeWater();
 const {flow,stroke,aperture}=readTrain(train),[a,b,c]=train.feeds;
 const set=(el,k,v)=>{if(el&&el.getAttribute(k)!==String(v))el.setAttribute(k,v)};
 const txt=(id,t)=>{if($(id).textContent!==t)$(id).textContent=t};
 for(let i=0;i<3;i++){
  let v=train.feeds[i];
  set($('feed'+i),'aria-pressed',!!v);set($('feed'+i),'opacity',v?1:.59);
  set($('needle'+i),'transform','rotate('+(v?60:-110)+')');txt('feedValue'+i,String(v));set($('chainTap'+i),'transform','rotate('+(v?0:-90)+')');
  if(i===2)break;
  const p=train.pressure[i],d=stroke[i]*32,y=13+d;
  const curve='M-45 13C-34 13 -33 '+y+' -16 '+y+'H16C33 '+y+' 34 13 45 13';
  set($('rubber'+i),'d',curve);set($('pocket'+i),'d',curve+'V-20H-45Z');set($('pocket'+i),'opacity',p*.92);
  set($('rod'+i),'transform','translate(0 '+d+')');
  set($('coil'+i),'transform','translate(0 '+d+') scale(1 '+(1-d/48)+')');
  set($('push'+i),'transform','translate(0 '+(d*.79)+')');set($('push'+i),'opacity',p);
  txt('pressure'+i,(i?'X':'A')+'  '+(p>=.89?'加圧':p<=.11?'低圧':p<flow[i]?'圧力 ↑':'圧力 ↓'));
  txt('valve'+i,aperture[i]===0?'閉':aperture[i]>.999?'開':'一部開');
 }
 for(const el of rack.fills){
  const k=el.dataset.fill,j=+k[1],src=k[0]==='s',t=train.travel;
  if(t&&el.tagName==='path'){
   paintWater(el,train.streams[k[0]==='d'?j+5:src||!j?j:j+2]);
  }else if(t&&k[0]==='g')set(el,'opacity',Number(t[j]===1&&aperture[j-1]>0));
  else set(el,'opacity',src?(t?Number(t[j]===1):train.feeds[j]):flow[j]);
 }
 for(const el of rack.runs){let q=flow[+el.dataset.run];set(el,'opacity',q);if(el.style.animationPlayState!==(q?'running':'paused'))el.style.animationPlayState=q?'running':'paused'}
 for(const el of rack.bleeds)set(el,'opacity',train.pressure[+el.dataset.bleed]);
 const spin=flow[2]?'running':'paused';if($('rotor').style.animationPlayState!==spin)$('rotor').style.animationPlayState=spin;
 txt('trainY','Y   '+Number(flow[2]>0));
 const moving=train.pressure.some((v,i)=>Math.abs(v-flow[i])>.002)||!!train.streams?.some((p,k)=>inTransit(p,trainInput(train,k,aperture))||p.fall&&p.v!==1&&(p.fall.splash||p.fall.air.spans.length));
 let msg=!a?'A の圧力が抜け、ばねが第１弁を閉じます。':!b?'第１弁は開いても、B の供給がないので X は 0 です。':!c?'第２弁に圧力が届いても、C の供給がないので出口には流れません。':train.inverse?'X の圧力が第２弁を閉じ、C の流れを止めます。':'中段の流れ X が、次の膜を押して C の流路を開きます。';
 if(moving)msg=stroke[0]<1&&a&&aperture[0]===0?'A の圧力で膜がたわみ、第１弁の穴が B の管に近づきます。':flow[1]&&stroke[1]<1&&b?'B から出た流れ X が、次の膜を押しています。':msg;
 if(!b&&stroke[1]>0)msg='B が止まり、第２弁の膜を押す圧力が抜けています。';
 if(!flow[1]&&stroke[0]===0&&stroke[1]>0&&!a)msg='第１弁が閉じ、次の膜から圧力が抜けています。';
 if(!flow[1]&&stroke[1]===0&&train.inverse&&c&&(!a||!b))msg='X の圧力が抜け、ばねが第２弁を開くので C が流れます。';
 if(train.streams?.some((p,i)=>movingWater(p)&&!trainInput(train,i,aperture)))msg='管に残った水が下流へ抜けています。';
 txt('chainStory',msg);txt('chainRule','X = A ∧ B　　Y = '+(train.inverse?'¬X':'X')+' ∧ C');
 return moving;
}
function animateTrain(time){
 frame=0;if(state.tab!=='chain'||state.paused)return;
 const dt=lastTime?Math.max(0,Math.min(.36,(time-lastTime)/1000)):0;lastTime=time;
 const steps=Math.max(1,Math.ceil(dt*60));
 for(let j=0;j<steps;j++)advance(train,dt*(train.slow?.32:1)/steps);
 if(paintTrain())frame=requestAnimationFrame(animateTrain);else lastTime=0;
}
function driveTrain(){
 if(frame)cancelAnimationFrame(frame);frame=0;lastTime=0;
 if(state.tab==='chain'&&paintTrain()&&!state.paused)frame=requestAnimationFrame(animateTrain);
}
function mountTrain(){
 clearWater();
 lastSize=host.clientWidth<700;
 train.travel=state.medium==='water'?[0,0,0,0,0]:null;
 train.streams=train.travel?Array.from({length:8},stream):null;
 const panel=$('chainPanel');panel.innerHTML=trainMachine(state.medium,lastSize);
 if(train.travel&&panel.querySelector)addWater(panel.querySelector('svg'));
 rack={fills:panel.querySelectorAll('[data-fill]'),runs:panel.querySelectorAll('[data-run]'),bleeds:panel.querySelectorAll('[data-bleed]')};
 $('reverse').setAttribute('aria-pressed',String(train.inverse));$('straight').setAttribute('aria-pressed',String(!train.inverse));
 $('slow').setAttribute('aria-pressed',String(train.slow));driveTrain();
}
function supplyChange(el){
 const i=+el.dataset.feed;train.feeds[i]=1-train.feeds[i];driveTrain();
}


// A physical pair of slides. A feed sends pressure to the OTHER slide.
// The aperture travels between two outlets. Merges are ideal one-way junctions.
// No truth-table or arithmetic lookup is used to select a path.

// Intervals are ordered from the inlet (0) to the outlet (1). A cutoff
// releases the tail. Reopening can introduce a second, separate body of water.
// The colour field follows arc length. Bake one tile of refracted, uneven
// light, then slide it around the bends of each open waterway.
let sheenTile,waterFrame=0,waterSurfaces=[],waterClock=0,waterLast=0;
function refraction(){
 if(sheenTile)return sheenTile;
 const tile=document.createElement('canvas'),w=512,h=24;
 tile.width=2*w;tile.height=h;
 const c=tile.getContext('2d'),img=c.createImageData(w,h);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const u=i*2*Math.PI/w,v=(j+.5)/h,idx=4*(j*w+i);
  const r=u+.022*Math.sin(u*7+v*3)+.013*Math.sin(11*u-v*4)+.009*Math.sin(5*v+2*u);
  const a=Math.sin(6*r+v*2)+.58*Math.sin(11*r-3*v)+.36*Math.sin(17*r+4*v);
  const fold=Math.sin(7*v+Math.sin(5*r)*1.5+Math.sin(8*r-2*v)+.4*Math.sin(19*r));
  const m=.54*a+.19*fold+.65*Math.pow(.5+.5*fold,8)-.2;
  const bright=m>0;
  img.data[idx]=bright?215:11;img.data[idx+1]=bright?252:86;img.data[idx+2]=bright?244:103;
  img.data[idx+3]=Math.min(153,Math.abs(m)*127)*Math.min(1,12*v,12*(1-v));
 }
 c.putImageData(img,0,0);c.putImageData(img,w,0);
 return sheenTile=tile;
}
// Sample once per mounting. Long straight runs share a single transform.
function bendMap(el,svg,p,bridges){
 const len=el.getTotalLength(),width=+el.getAttribute('stroke-width')*.95;
 if(!len||!width)return;
 const map=svg.getCTM().inverse().multiply(el.getCTM());
 const pt=s=>el.getPointAtLength(s).matrixTransform(map);
 const strips=[],count=Math.ceil(len/4),start=p.trimStart||0,stop=len-(p.trimEnd||0);
 let a=pt(0),prev=null;
 for(let i=1;i<=count;i++){
  const b=pt(len*i/count),x=(b.x+a.x)*.5,y=(b.y+a.y)*.5;
  const s0=len*(i-1)/count,s1=len*i/count;
  const hidden=bridges.some(box=>p.bridge!==box&&x>box[0]&&x<box[0]+box[2]&&y>box[1]&&y<box[1]+box[3]);
  if(!hidden&&s1>start&&s0<stop){
   const dx=(b.x-a.x)/(s1-s0),dy=(b.y-a.y)/(s1-s0);
   if(prev&&Math.abs(dx-prev.dx)+Math.abs(dy-prev.dy)<.004&&s1-prev.s0<220)prev.s1=Math.min(stop,s1);
   else{
    prev={x:a.x,y:a.y,dx,dy,s0,s1:Math.min(stop,s1)};
    strips.push(prev);
   }
  }else prev=null;
  a=b;
 }
 return {p,len,width,strips,start,from:pt(0),to:pt(len),phase:(a.x+1.37*a.y)%512};
}
function waterLight(ctx,tile,run,scale,dt){
 const {p,len,width,strips,start}=run;
 if(!movingWater(p)||p.mask?.())return false;
 const parent=run.parents.find(u=>u.p.v===1&&movingWater(u.p));
 run.phase=parent?(parent.phase-parent.len+1024)%512:(run.phase+dt*(width<6?56:83))%512;
 for(const [a,b] of p.spans){
  const lo=Math.max(a*len,start),hi=b*len;
  for(const r of strips){
   if(r.s1<=lo||r.s0>=hi)continue;
   const x=Math.max(lo,r.s0),n=Math.min(hi,r.s1)-x;
   if(n<=0)continue;
   ctx.setTransform(scale*r.dx,scale*r.dy,-scale*r.dy,scale*r.dx,scale*r.x,scale*r.y);
   ctx.drawImage(tile,((x-run.phase)%512+512)%512,0,n,24,x-r.s0,-width/2,n+.28,width);
  }
 }
 return true;
}
// A sheet detaches from the nozzle when its tail arrives. The falling end
// accelerates, necks down and strikes the surface before the ripples die.
function freeJet(x,y,h,w){
 return {x,y,h,w,air:stream(),splash:0};
}
function fallStep(f,out,dt){
 const h=f.h;
 const tFall=.13+.0027*h;
 transport(f.air,out,dt/tFall);
 if(f.air.v===1)f.splash=1;
 else f.splash=Math.max(0,f.splash-dt*4.7);
 return f.splash>0||f.air.spans.length>0;
}
function pour(ctx,f,t){
 const {x,y,w,h}=f;
 if(!f.air.spans.length&&!f.splash)return false;
 ctx.save();ctx.translate(x,y);
 const z=t*12+x*.33;
 for(const [a,b] of f.air.spans){
  const low=h*(.28*a+.72*a*a),high=h*(.28*b+.72*b*b);
  if(high-low<.01)continue;
  ctx.beginPath();
  for(let side=-1;side<2;side+=2){
   for(let j=0;j<=9;j++){
    const q=(side===-1?j:9-j)/9,v=low+(high-low)*q,k=v/h;
    const r=w*(.51-.23*k+.05*Math.sin(z-6*k)+.035*Math.sin(2*z-11*k));
    const dx=.54*k*Math.sin(z*.65-3*k)+side*r;
    if(!j&&side<0)ctx.moveTo(dx,v);
    else ctx.lineTo(dx,v);
   }
  }
  ctx.closePath();ctx.fillStyle=lake;ctx.fill();
  ctx.beginPath();ctx.moveTo(-w*.2,low);ctx.quadraticCurveTo(-w*.34+.64*Math.sin(z),(low+high)*.5,-.4,high);
  ctx.lineWidth=.94;ctx.strokeStyle='#c3f3e4';ctx.stroke();
  if(a>0||b<1){
   ctx.fillStyle='#93d8ce';ctx.beginPath();ctx.ellipse(0,high,w*.42,w*.56,0,0,2*Math.PI);ctx.fill();
  }
 }
 if(f.splash>0){
  const m=f.splash;
  ctx.globalAlpha=m;
  ctx.fillStyle='#95ded2';ctx.beginPath();ctx.ellipse(0,h,4.4+1.3*Math.sin(z),1.55,0,0,2*Math.PI);ctx.fill();
  for(let i=0;i<3;i++){
   const q=(t*3.7+i*.35+x*.74)%1,dir=i===1?1:-1;
   ctx.beginPath();ctx.ellipse(dir*(1+6*q),h-4*q*(1-q)*(3.8+i*.8),.8,1.08,q,0,2*Math.PI);ctx.fill();
  }
  const k=(t*3+x)%1;
  ctx.globalAlpha=(1-k)*m;ctx.lineWidth=1.1;ctx.strokeStyle='#a2ded7';
  ctx.beginPath();ctx.ellipse(0,h,3+k*6,.65+k*.95,0,0,Math.PI*2);ctx.stroke();
 }
 ctx.restore();return true;
}
function clearWater(){
 if(waterFrame)cancelAnimationFrame(waterFrame);
 waterFrame=0;waterLast=0;waterClock=0;
 for(const surface of waterSurfaces){surface.observer?.disconnect();surface.canvas.remove()}
 waterSurfaces=[];
}
function addWater(svg,model){
 if(!svg||!svg.getCTM())return;
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 if(!ctx)return;
 const {width,height}=svg.viewBox.baseVal;
 let scale=1;
 canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);
 canvas.className='liquidSkin';canvas.setAttribute('aria-hidden','true');
 const box=document.createElement('div');box.className='liquidFrame';
 svg.replaceWith(box);box.append(svg,canvas);
 const size=()=>{
  const cw=svg.clientWidth,ch=svg.clientHeight;
  canvas.style.width=cw+'px';canvas.style.height=ch+'px';
  if(!cw||!ch)return;
  const next=Math.min(width>1050?1.35:1.65,Math.max(.55,cw/width*Math.max(1.35,window.devicePixelRatio||1)));
  if(Math.abs(next-scale)<.01||state.paused)return;
  scale=next;
  canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);
 };
 size();
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(size):null;
 observer?.observe(svg);
 const runs=[],falls=[],bridges=model?.pipes.map(p=>p.bridge).filter(Boolean)||[];
 function add(el,p){
  const r=bendMap(el,svg,p,bridges);
  if(r){
   r.parents=runs.filter(u=>Math.abs(u.to.x-r.from.x)<2&&Math.abs(u.to.y-r.from.y)<2);
   runs.push(r);
  }
  if(p.fall)falls.push(p.fall);
 }
 if(model){
  for(const p of model.pipes){
   const el=p.parts.find(q=>q[1]==='motion')?.[0];
   if(el)add(el,p);
  }
 }else if(state.tab==='chain'){
  for(const el of svg.querySelectorAll('path[data-fill]')){
   const key=el.dataset.fill,j=+key[1],k=key[0]==='d'?5+j:key[0]==='s'||!j?j:j+2,p=train.streams[k];
   if(k>=5){
    const end=el.getPointAtLength(el.getTotalLength()).matrixTransform(svg.getCTM().inverse().multiply(el.getCTM()));
    p.fall=freeJet(end.x,end.y,j===2?36:30,j===2?8:5);
   }
   if(k===4)p.trimEnd=13;
   if(k<3)p.trimStart=10;
   add(el,p);
  }
 }else{
  for(const el of svg.querySelectorAll('path[data-channel="water"][data-flow="1"],path[data-current]')){
   const p={spans:[[0,1]],v:1,delay:el.classList.contains('fill6')?.36:Number(el.dataset.wait||0),until:el.dataset.closing?.36:Infinity};
   if(el.dataset.closing){p.spans=[];p.v=0}
   if(el.dataset.spill){
    const end=el.getPointAtLength(el.getTotalLength()).matrixTransform(svg.getCTM().inverse().multiply(el.getCTM()));
    p.fall=freeJet(end.x,end.y,+el.dataset.spill,Math.min(+el.getAttribute('stroke-width'),7));
    p.fall.gate=p;
   }
   add(el,p);
  }
 }
 waterSurfaces.push({canvas,ctx,observer,get scale(){return scale},runs,falls});
}
function wakeWater(){
 if(!waterFrame&&!state.paused&&waterSurfaces.length)waterFrame=requestAnimationFrame(drawWater);
}
function drawWater(stamp){
 waterFrame=0;
 if(state.paused||!waterSurfaces.length){waterLast=0;return}
 if(waterLast&&stamp-waterLast<25){wakeWater();return}
 const dt=waterLast?Math.min(.12,(stamp-waterLast)/1000):.016;
 waterLast=stamp;
 const d=dt*((state.tab==='mill'&&machine.slow||state.tab==='chain'&&train.slow)?.4:1);
 waterClock+=d;
 const tile=refraction();
 let running=false;
 for(const {canvas,ctx,scale,runs,falls} of waterSurfaces){
  ctx.resetTransform();ctx.clearRect(0,0,canvas.width,canvas.height);
  for(const r of runs){
   if(r.p.delay>waterClock){running=true;continue}
   if(waterLight(ctx,tile,r,scale,d))running=true;
  }
  ctx.setTransform(scale,0,0,scale,0,0);
  for(const f of falls){
   if(f.gate){
    const active=f.gate.delay<=waterClock&&waterClock<f.gate.until;
    fallStep(f,active,d);
   }
   if(pour(ctx,f,waterClock))running=true;
  }
 }
 if(running)wakeWater();else waterLast=0;
}

function stream(){
 return {spans:[],revision:0,v:0};
}
function movingWater(p){
 return p.spans.length>0 && (!p.blocked || p.v<1);
}
function inTransit(p,on){
 if(p.blocked&&p.v===1&&!on&&p.spans.length===1)return false;
 return on ? !(p.spans.length===1 && p.spans[0][0]===0 && p.spans[0][1]===1) : p.spans.length>0;
}
function transport(p,on,step){
 if(!inTransit(p,on))return false;
 if(step<=0)return true;
 if(p.blocked){
  // Place arrivals against the closed end. They wait there until it opens.
  const s=p.spans;
  let stop=1;
  for(let i=s.length-1;i>=0;i--){
   const a=s[i],d=Math.min(step,stop-a[1]);
   if(i||!on||a[0]>0)a[0]+=d;
   a[1]=Math.min(stop,a[1]+step);
   if(i+1<s.length&&a[1]>=stop){a[1]=s[i+1][1];s.splice(i+1,1)}
   stop=a[0];
  }
  if(on&&stop>0){
   if(s.length&&stop<=step)s[0][0]=0;
   else s.unshift([0,Math.min(1,step)]);
  }
  p.v=s.length?s.at(-1)[1]:0;
  p.revision++;
  return true;
 }
 const spans=p.spans,attached=on&&spans.length&&spans[0][0]===0;
 for(let i=spans.length-1;i>=0;i--){
  const s=spans[i];
  if(i!==0||!attached)s[0]+=step;
  s[1]=Math.min(1,s[1]+step);
  if(s[0]>=1)spans.pop();
 }
 if(on&&!attached)spans.unshift([0,Math.min(step,1)]);
 p.v=spans.length?spans.at(-1)[1]:0;
 p.revision++;
 return true;
}
// One solid stroke per occupied interval. The terminal gap exceeds the path.
function paintWater(el,p){
 const spans=p.spans;
 set6(el,'opacity',spans.length?1:0);
 if(!spans.length)return;
 const lengths=[];
 for(let i=0;i<spans.length;i++){
  const [a,b]=spans[i];
  lengths.push((b-a)*1000,i+1===spans.length?1100:(spans[i+1][0]-b)*1000);
 }
 set6(el,'stroke-dashoffset',-1000*spans[0][0]);
 set6(el,'stroke-dasharray',lengths.join(' '));
}
const lake='#74c2c3', inkBlack='#101f22',rust='#d37e54',brass='#b79a69',paper='#eadcc0',wall='#415558',voidPipe='#0e2024',iron='#74847e';
const machine={mode:4,a:15,b:1,cin:1,paused:false,slow:false,auto:false,time:0,frame:0,clock:null,model:null,view:null,step:0};
const inscription=(x,y,t,size=18,c=paper,extra='')=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" text-anchor="middle" fill="'+c+'" '+extra+'>'+t+'</text>';
function spillAttrs(h,on,previous){
 return 'data-current="1" data-spill="'+h+'" '+(on?(previous?'':'pathLength="1000" class="fill6"'):'pathLength="1000" class="drain7" data-closing="1"');
}
function catcher(x,y,w){
 return group(x,y,shape('M'+(-w/2)+' 0h'+w+'l-4 7h-'+(w-8)+'Z','#304849')+
  line('M'+(-w/2)+' 0h'+w,brass,1.8)+ellipse(0,-.6,w*.47,1.9,'#101f22'));
}
function liquidEngine(mode,draw=true){
 const four=mode===4,half=mode===0,n=four?4:1,drop=half?314:0,base=half?904:1218,height=four?1176:478,pitch=248;
 const nozzle=920-drop,spine=1036-drop,gaugeX=1100-drop,zero=height-101,unit=(zero-90)/(four?30:3);
 let artwork='',under='',front='',moving=[],stages=[],pumps=[],handles=[],bits=[],pipes=[],ops=[],state={a:0,b:0,cin:0};
 const add=z=>{if(draw)artwork+=z};
 function mover(source,speed,type,key,start=0){
  const m={v:start,source,speed,type,key,id:moving.length,prev:-1};
  moving.push(m);ops.push(m);return m;
 }
 const full=m=>m.v===1;
 // Paint the entire pipe network in passes. No end cap can cross a bore.
 const layers=['','','',''];
 let crossings='',bridgeWater='';
 function tube(d,size,water,bridge,id){
  const strokes=[line(d,inkBlack,size+6),line(d,wall,size+3),line(d,voidPipe,size),water];
  for(let i=0;i<3;i++)layers[i]+=strokes[i];
  if(!bridge)layers[3]+=water;
  else bridgeWater+=water;
  if(bridge){
   const [x,y,w,h]=bridge;
   crossings+='<clipPath id="bridge'+id+'"><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'"/></clipPath><g clip-path="url(#bridge'+id+')">'+strokes.slice(0,3).join('')+'</g>';
  }
 }
 const pipe=(d,len,source,size=11,name='',bridge=null)=>{
  const m=Object.assign(mover(source,Math.min(13,680/len),'pipe',name),stream());
  m.bridge=bridge;pipes.push(m);
  if(draw)tube(d,size,line(d,lake,size-2,'data-motion="'+m.id+'" pathLength="1000" opacity="0"'),bridge,m.id);
  return m;
 };
 function fixed(d,w=5){
  tube(d,w+2,line(d,lake,w));
  return '';
 }
 function supply(x,y,key,i,caption){
  const m=mover(()=>!!(state[key]&(1<<i)),5.5,'lever',key+i);
  handles.push(m);
  if(draw){
   const label=key==='cin'?'Cin':key.toUpperCase(),name=label+(four?' '+(1<<i)+'の位':'');
   let fixture=rect(-91,-19,79,38,'#243b3d','#647574',1,6)+rect(-87,-12,74,24,lake,'none',0,2)+rect(-80,-9,68,18,lake)+
    rect(-88,-16,45,32,'#234349','none',0,3)+inscription(-65,6,label,19,paper,'font-weight="600"')+
    rect(-44,-20,6,40,brass,inkBlack,1,1)+line('M-29 0H-10',lake,9)+circle(0,0,19,'#384546',brass,1.7)+circle(0,0,14,inkBlack)+
    '<g data-motion="'+m.id+'">'+line('M-14 0H15',lake,9,'data-tap="'+m.id+'"')+line('M8 -8L26 -26',inkBlack,10)+line('M8 -8L26 -26',brass,6)+circle(26,-26,11,rust,inkBlack,2)+circle(26,-26,4,'#9b4d33')+'</g>'+
    rect(-98,-53,149,106,'transparent','none',0,12,'class="leverTouch"');
   front+=group(x,y,fixture,'role="button" tabindex="0" class="lever" data-key="'+key+'" data-place="'+i+'" data-act="'+m.id+'" aria-label="'+name+' の給水レバー"');
  }
  return m;
 }
 // Each piston is actuated by a separate tube from the opposite input.
 function twin(x,y,inputs,stage){
  const name=stage,upper=inputs[0],lower=inputs[1];
  const pilots=[
   pipe('M'+(x-83)+' '+(y+58)+'V'+(y+3)+'Q'+(x-83)+' '+(y-10)+' '+(x-70)+' '+(y-10)+'H'+(x-10),137,()=>full(lower),7,name+'P0'),
   pipe('M'+(x-115)+' '+(y-58)+'V'+(y-1)+'q0 11 11 11h10c1 -12 21 -12 22 0H'+(x-10),180,()=>full(upper),7,name+'P1',[x-96,y-5,30,22])
  ];
  const valves=[],inner=[],outer=[];
  for(let j=0;j<2;j++){
   const dir=j?-1:1,Y=y-dir*58,port=inputs[j],a=x-(j?83:115);
   const stem=mover(()=>full(pilots[j]),4.4,'piston',name+j);valves.push(stem);
   const inlet=pipe('M'+a+' '+Y+'H'+(x-54),x-54-a+12,()=>full(port),11);
   inlet.shut=()=>stem.v!==0&&stem.v!==1;
   for(const s of [-1,1]){
    const yy=Y+dir*s*12;
    const fork=pipe('M'+(x-54)+' '+Y+'q0 '+(dir*s*12)+' 12 '+(dir*s*12)+'H'+(x-9),55,()=>full(inlet),11);
    fork.shut=()=>s>0?stem.v!==0:stem.v!==1;
    const aligned=()=>full(fork)&&!fork.blocked;
    const hole=pipe('M'+(x-10)+' '+yy+'h20',21,aligned,11,name+(s>0?'S':'C')+j);
    hole.mask=()=>!aligned();
    if(s>0){
     const leg=pipe('M'+(x+9)+' '+yy+'H'+(x+49)+'q13 0 13 '+dir*13+'V'+(y-dir*10)+'q0 '+dir*10+' 10 '+dir*10+'h6',115,()=>full(hole),11);
     inner.push(leg);
    }else{
     const leg=pipe('M'+(x+9)+' '+yy+'H'+(x+105)+(j?'h12':'q12 0 12 12'),110,()=>full(hole),11);
     outer.push(leg);
    }
   }
   const drain=pipe('M'+(x+10)+' '+(Y+dir*48)+(j?'h8q5 0 5 5':'h26q6 0 6 6v2'),62,()=>stem.v>0,6,name+'drain'+j);
   drain.fall=freeJet(x+(j?23:42),Y+dir*48+(j?5:8),j?13:30,4);
   if(draw&&j)front+=catcher(x+32,y+28,37);
   if(draw){
    let cut=line('M-14 -53V-21M14 -53V-21M-14 21V43M14 21V43','#8f846a',1.5)+rect(-16,-56,32,5,brass,inkBlack,1,1)+rect(-16,50,32,5,brass,inkBlack,1,1)+
    rect(-12,19,24,31,'#1a3032')+rect(-11,47,22,3,lake,'none',0,0,'data-cell="'+stem.id+'"')+
    '<g transform="translate(0 -50)"><g data-coil="'+stem.id+'">'+line('M0 0L-8 3L8 6L-8 9L8 12L-8 15L8 18L-8 21L8 24L0 27','#cdb990',1.7)+'</g></g>'+
    '<g data-motion="'+stem.id+'">'+rect(-10,-23,20,30,iron,inkBlack,1,1)+rect(-10,17,20,26,iron,inkBlack,1,1)+rect(-11,41,22,5,brass,inkBlack,1,1)+'</g>';
    front+=group(x,Y,'<g transform="scale(1 '+dir+')">'+cut+'</g>');
   }
  }
  const down=pipe('M'+(x+117)+' '+(y-58)+'v128',128,()=>full(outer[0]),11,name+'join');
  const c=pipe('M'+(x+117)+' '+(y+70)+'v'+(half?54:42),half?54:42,()=>full(down)||full(outer[1]),11,name+'C');
  const sum=pipe('M'+(x+78)+' '+y+'h26c2 -19 24 -19 26 0h12',87,()=>full(inner[0])||full(inner[1]),11,name+'X',[x+103,y-24,28,34]);
  return {sum,c,valves,inner,outer,pilots};
 }
 // Separate measuring circuit: one plunger displaces exactly one unit of liquid.
 function pump(y,weight,signal){
  const piston=mover(()=>full(signal),2.5,'pump',String(weight));pumps.push(piston);
  const spacing=weight>8?10:weight>2?14:21,w=weight*spacing,span=Math.max(48,w+12);
  const spout=nozzle+span/2+12;
  const drain=pipe('M'+(nozzle+span/2-3)+' '+(y+32)+'h7q8 0 8 8v5',82,()=>piston.v>0,8,'drain'+weight);
  drain.fall=freeJet(spout,y+45,35,6);
  signal.trimEnd=span/2;
  if(draw)front+=catcher(spout-3,y+80,33);
  if(!draw)return;
  under+=fixed('M'+nozzle+' '+(y-40)+'H'+spine,5);
  let u=rect(-span/2,-43,span,82,'#16282a','#9b8564',1.5,4)+rect(-span/2+3,-41,span-2,6,lake)+rect(-span/2-3,-47,span+6,5,brass)+
   rect(-span/2-3,36,span+6,6,brass)+rect(-span/2-1,30,span+2,5,lake,'none',0,0,'data-port="'+signal.id+'"')+
   rect(-span/2+3,32,span-6,2,lake,'none',0,0,'data-pressure="'+piston.id+'"')+
   repeat(weight,j=>rect(-w/2+j*spacing+1,-35,spacing-2,31,lake,'none',0,1,'data-volume="'+piston.id+'"'))+
   '<g data-motion="'+piston.id+'">'+repeat(weight,j=>rect(-w/2+j*spacing+1,-4,spacing-2,6,brass,inkBlack,.7)+rect(-w/2+(j+.5)*spacing-1.5,1,3,24,iron))+
   rect(-span/2+2,24,span-4,6,brass,inkBlack,1)+'</g>'+inscription(0,-60,String(weight),23,paper,'class="ratio"');
  front+=group(nozzle,y,u,'data-weight="'+weight+'"');
 }
 const lastY=height-105;
 let cin=null;
 if(draw){
  under=rect(1,1,base-2,height-2,'#18292b','#655940',2,13)+rect(10,10,base-20,height-20,'none','#535747',1,7)+
    fixed('M'+spine+' '+(four?92:102)+'V'+(zero-12)+'q0 12 12 12H'+gaugeX,5);
 }
 for(let i=0;i<n;i++){
  const y=(four?132:142)+i*pitch;
  if(draw){
   if(four)under+=inscription(65,y+6,(1<<i)+' の位',18,'#c3ad83','class="rank"');
  }
  const a=supply(116,y-58,'a',i),b=supply(116,y+58,'b',i);
  const ia=pipe('M130 '+(y-58)+'H170',55,()=>full(a)),ib=pipe('M130 '+(y+58)+'H202',82,()=>full(b));
  const one=twin(285,y,[ia,ib],i+'a');
  let two=null,out=one.sum,carry=one.c;
  if(!half){
   const ci=cin;
   let inc;
   if(i===0&&!four){
    const tap=supply(498,y+58,'cin',0);
    inc=pipe('M512 '+(y+58)+'H581',78,()=>full(tap),11,'directCin');
   }else if(i===0){
    inc=pipe('M558 '+(y+58)+'H581',23,()=>false);
    add(rect(554,y+49,6,18,brass)+inscription(545,y+64,'0',17,'#9a9d85'));
   }else{
    inc=pipe('M481 '+(y-pitch+124)+'V'+(y+46)+'q0 12 12 12H581',305,()=>full(ci),11,'ripple'+i);
    if(draw)front+=inscription(515,y-103,'+'+(1<<i),19,paper,'data-carry="'+inc.id+'"');
   }
   const xIn=pipe('M427 '+y+'h14q10 0 10 -10v-38q0 -10 10 -10'+(i?'h7c1 -19 25 -19 26 0':'')+'H549',194,()=>full(one.sum),11,'X'+i,i?[467,y-82,28,33]:null);
   two=twin(664,y,[xIn,inc],i+'b');
   const c1=pipe('M402 '+(y+112)+'q0 12 12 12H481',85,()=>full(one.c)),c2=pipe('M781 '+(y+112)+'q0 12 -12 12H481',306,()=>full(two.c));
   carry=mover(()=>full(c1)||full(c2),0,'merge','carry'+i);
   cin=carry;out=two.sum;
  }
  const meterIn=pipe('M'+(half?427:806)+' '+y+'h15q8 0 8 8v15q0 9 9 9H'+nozzle,half?220:146,()=>full(out),11,'out'+i);
  pump(y,1<<i,meterIn);
  stages.push({one,two,out,carry,meterIn});
 }
 const final=stages.at(-1).carry;
 const top=pipe('M'+(half?402:481)+' '+((four?132:142)+(n-1)*pitch+124)+'V'+(lastY+18)+'q0 14 14 14H'+nozzle,570,()=>full(final),11,'overflow');
 pump(lastY,four?16:2,top);
 if(draw){
  const rightX=gaugeX;
  front+=group(rightX,0,rect(-26,61,52,zero-45,'#112125','#8f846a',2,5)+rect(-20,68,40,zero-57,'#263c3f')+rect(-20,zero,40,11,lake,'none',0,1,'id="columnWater"')+
   rect(-31,56,62,10,brass,inkBlack,1,2)+rect(-31,zero+10,62,10,brass,inkBlack,1,2)+
   repeat((four?30:3)+1,j=>line('M-20 '+(zero-j*unit)+'h'+(j%5?10:20)+' M20 '+(zero-j*unit)+'h'+(j%5?-10:-20),'#101e20',2)+
   line('M28 '+(zero-j*unit)+'h'+(j%5?8:15),'#baa47e',1.6)+((j%5===0||!four)?inscription(67,zero-j*unit+6,String(j),20,'#e0d2b4'):''))+
   '<g id="floatBar">'+rect(-22,-5,44,8,rust,inkBlack,1.5,2)+shape('M30 0l12 -7v14Z',rust)+rect(39,-20,63,40,'#18292b',rust,1.5,5)+inscription(70,10,'0',31,paper,'id="readFloat"')+'</g>'+inscription(0,42,'水  位',17,brass));
 }
 function tick(dt,a,b,cin){
  state.a=a;state.b=b;state.cin=cin;let busy=false;
  for(const m of ops){
   let target=m.source()?1:0;
   if(m.type==='merge'){m.v=target;continue}
   if(m.type==='pipe'){
    if(m.shut)m.blocked=m.shut();
    if(transport(m,target,dt*m.speed))busy=true;
    if(m.fall&&fallStep(m.fall,m.v===1,dt)&&m.v!==1)busy=true;
   }else if(target!==m.v){
    const delta=dt*m.speed;
    m.v=target?Math.min(1,m.v+delta):Math.max(0,m.v-delta);
    busy=true;
   }
  }
  const value=pumps.reduce((sum,p)=>sum+Number(p.key)*p.v,0);
  return {busy,value};
 }
 return {tick,stages,pumps,moving,handles,pipes,unit,zero,markup:draw?'<svg class="hydro" role="group" aria-label="水の'+(four?'4ビット加算器':half?'半加算器':'全加算器')+'" viewBox="0 0 '+base+' '+height+'" xmlns="http://www.w3.org/2000/svg">'+under+artwork+layers.join('')+crossings+bridgeWater+front+'</svg>':''};
}

const set6=(e,k,v)=>{if(e&&e.getAttribute(k)!==String(v))e.setAttribute(k,v)};
const say6=(k,t)=>{if($(k).textContent!==String(t))$(k).textContent=t};
function mountMill(){
 clearWater();
 const m=machine;
 if(m.frame)cancelAnimationFrame(m.frame);
 m.frame=0;m.clock=null;m.time=0;
 const model=m.model=liquidEngine(m.mode),panel=$('millPanel');
 panel.innerHTML=model.markup;
 const all=k=>[...panel.querySelectorAll('[data-'+k+']')];
 model.moving.forEach(t=>t.parts=[]);
 for(const k of ['motion','coil','cell','pressure','volume','tap','port','carry','act']){
  for(const el of all(k))model.moving[+el.dataset[k]].parts.push([el,k]);
 }
 if(panel.querySelector)addWater(panel.querySelector('svg'),model);
 $('millView').classList.toggle('one',m.mode!==4);
 for(const [id,mode] of [['millHalf',0],['millFull',1],['fourBit',4]])set6($(id),'aria-pressed',m.mode===mode);
 $('thirdOp').classList.toggle('hidden',m.mode!==1);
 $('millCases').innerHTML=(m.mode===4?[[15,1],[7,6],[9,12],[15,15],[0,0]]:Array.from({length:m.mode===1?8:4},(_,i)=>[i>>1&1,i&1,...(m.mode===1?[i>>2]:[])])).map(a=>'<button data-sum="'+a.join('')+'" data-numbers="'+a.join(',')+'">'+a.join(' + ')+'</button>').join('');
 say6('millAuto',m.mode===4?'例を巡る':'全パターン');
 runMill();
}
function paintMill(view){
 wakeWater();
 const m=machine,model=m.model;
 for(const item of model.moving){
  const v=item.v;
  const stamp=item.type==='pipe'?item.revision:v;
  if(stamp===item.prev)continue;
  item.prev=stamp;
  for(const [el,role] of item.parts){
   if(role==='motion'){
    if(item.type==='pipe')paintWater(el,item);
    else if(item.type==='lever')set6(el,'transform','rotate('+(-90*(1-v))+')');
    else set6(el,'transform','translate(0 '+(-v*(item.type==='pump'?30:24))+')');
   }else if(role==='coil')set6(el,'transform','scale(1 '+((27-v*24)/27)+')');
   else if(role==='cell'){set6(el,'y',46-24*v);set6(el,'height',4+24*v);set6(el,'opacity',v)}
   else if(role==='pressure'){set6(el,'y',33-30*v);set6(el,'height',1+30*v);set6(el,'opacity',Math.min(1,v*5))}
   else if(role==='volume')set6(el,'height',31-30*v);
   else if(role==='tap')set6(el,'stroke',v===1?lake:wall);
   else if(role==='port')set6(el,'opacity',v===1?1:0);
   else if(role==='carry')set6(el,'fill',v>0?lake:'#998c72');
  }
 }
 const h=view.value*model.unit;
 set6($('columnWater'),'y',model.zero-h);set6($('columnWater'),'height',h+11);
 set6($('floatBar'),'transform','translate(0 '+(model.zero-h)+')');
 const advancing=model.pipes.filter(t=>t.key.startsWith('ripple')&&t.v>0&&t.v<1&&t.spans[0][0]===0).at(-1);
 const draining=!m.a&&!m.b&&(m.mode!==1||!m.cin);
 let status=view.busy?(draining?'排水中':advancing?((1<<(+advancing.key.slice(-1)-1))+' の位から '+(1<< +advancing.key.slice(-1))+' の位へ'):'水が移動中'):'計算完了';
 if(state.paused)status='一時停止';
 say6('hydStatus',status);say6('answer6',view.busy?'…':Math.round(view.value));
 say6('level6',Math.floor(view.value+.0001));say6('readFloat',Math.floor(view.value+.0001));
 if(!view.busy)say6('millHint',reply(m));
 say6('pumpText',view.busy?'計量中':model.pumps.filter(t=>t.v===1).map(t=>t.key).join(' ＋ ')||'0');
}
// Answer each finished sum with the distance its carry travelled.
function reply(m){
 if(m.mode!==4)return '二本に分かれた管を見比べてください。水が出るのは、どちらか一方だけです。';
 const n=carries(m.a,m.b),sum=m.a+'＋'+m.b;
 root.dataset.carries=n;
 if(!m.a&&!m.b)return 'レバーを倒すと水が流れます。水を一番下の段まで走らせられますか。';
 if(!n)return sum+'は、桁上がりなし。あと一本レバーを倒して、下の段まで水を走らせられますか。';
 if(n===4)return sum+'は、桁上がりが4回。水が一番下の段まで届きました。';
 return sum+'は、桁上がりが'+n+'回。4回続く組み合わせはあるでしょうか。';
}
function tickMill(time){
 const m=machine;
 m.frame=0;
 if(state.paused||state.tab!=='mill')return;
 let delta=m.clock==null?0:Math.min(.8,Math.max(0,(time-m.clock)/1000))*(m.slow?.4:1);
 m.clock=time;
 const steps=Math.max(1,Math.ceil(delta*100));
 let result;
 for(let i=0;i<steps;i++)result=m.model.tick(delta/steps,m.a,m.b,m.cin);
 paintMill(result);
 if(!result.busy&&m.auto&&(m.time+=delta)>1.65){
  const cases=[...$('millCases').querySelectorAll('button')];
  const i=cases.findIndex(e=>e.getAttribute('aria-pressed')==='true');
  setExample(cases[(i+1)%cases.length].dataset.numbers,true);return;
 }
 if(result.busy||m.auto)m.frame=requestAnimationFrame(tickMill);
}
function runMill(){
 const m=machine;
 if(!m.model||state.tab!=='mill')return;
 if(m.frame)cancelAnimationFrame(m.frame);
 m.frame=0;m.clock=null;m.time=0;
 for(const k of ['a','b','cin'])say6('number-'+k,m[k]);
 for(const el of $('millPanel').querySelectorAll('[data-act]'))set6(el,'aria-pressed',!!(m[el.dataset.key]&(1<<+el.dataset.place)));
 for(const el of $('millCases').querySelectorAll('button'))set6(el,'aria-pressed',el.dataset.numbers===[m.a,m.b,...(m.mode===1?[m.cin]:[])].join(','));
 for(const el of $('valueSet').querySelectorAll('button')){
  const x=el.dataset.op;el.disabled=m[x]+Number(el.dataset.delta)<0||m[x]+Number(el.dataset.delta)>(m.mode===4?15:1);
 }
 set6($('millAuto'),'aria-pressed',m.auto);set6($('millSlow'),'aria-pressed',m.slow);
 set6($('pauseBtn'),'aria-pressed',state.paused);say6('pauseBtn',state.paused?'再開':'停止');
 let r=m.model.tick(0,m.a,m.b,m.cin);
 if(reduced.matches&&!m.auto)for(let i=0;r.busy&&i<4000;i++)r=m.model.tick(.02,m.a,m.b,m.cin);
 paintMill(r);
 if(!state.paused&&(r.busy||m.auto))m.frame=requestAnimationFrame(tickMill);
}
function setExample(str,auto=false){
 const m=machine;[m.a,m.b,m.cin=0]=str.split(',').map(Number);
 state.paused=false;m.auto=auto;
 body.classList.remove('paused');runMill();
}
function selectHyd(mode,linked=false){
 const m=machine;
 if(mode!==m.mode||linked){
  m.mode=mode;m.a=linked?state.a:mode===4?15:1;m.b=linked?state.b:1;m.cin=linked?state.c:1;
 }
 m.auto=false;state.medium='water';state.tab='mill';state.paused=false;renderAll();
}
function chooseMill(full){selectHyd(full?1:0,true)}
function moveHandle(el,value){
 const m=machine,k=el.dataset.key,mask=1<<Number(el.dataset.place);
 const open=value===undefined?!(m[k]&mask):value;
 m[k]=open?m[k]|mask:m[k]&~mask;m.auto=false;state.paused=false;body.classList.remove('paused');runMill();
}
let hand=null,releaseAt=-1;
listen('pointerdown',e=>{
 const el=e.target.closest('.lever');if(!el||e.button!==0)return;
 hand={el,id:e.pointerId,x:e.clientX,drag:false,side:0};
 el.setPointerCapture(e.pointerId);
});
listen('pointermove',e=>{
 if(!hand||e.pointerId!==hand.id)return;
 const d=e.clientX-hand.x;
 if(Math.abs(d)>6&&hand.side!==Math.sign(d)){
  hand.drag=true;hand.side=Math.sign(d);moveHandle(hand.el,d>0);
 }
});
listen('pointerup',e=>{
 if(!hand||hand.id!==e.pointerId)return;
 if(!hand.drag)moveHandle(hand.el);
 releaseAt=e.timeStamp;hand=null;
});
listen('pointercancel',()=>{hand=null});
listen('click',e=>{
 const el=e.target.closest('[data-numbers],[data-op],.lever');if(!el)return;
 if(el.dataset.numbers)setExample(el.dataset.numbers);
 else if(el.dataset.op){
  const m=machine,k=el.dataset.op;
  m[k]=Math.max(0,Math.min(m.mode===4?15:1,m[k]+Number(el.dataset.delta)));
  m.auto=false;state.paused=false;body.classList.remove('paused');runMill();
 }else if(e.timeStamp-releaseAt>500||e.detail===0)moveHandle(el);
});
$('fourBit').onclick=()=>selectHyd(4);
$('millHalf').onclick=()=>selectHyd(0);
$('millFull').onclick=()=>selectHyd(1);
$('millTab').onclick=()=>selectHyd(machine.mode);
$('millAuto').onclick=()=>{machine.auto=!machine.auto;state.paused=false;body.classList.remove('paused');runMill();machine.time=1.5};
$('millSlow').onclick=()=>{machine.slow=!machine.slow;runMill()};
$('replay6').onclick=()=>{state.paused=false;machine.auto=false;body.classList.remove('paused');mountMill()};


function buildStrip(id,values,active,act,label){$(id).innerHTML=values.map(v=>`<button type="button" data-${act}="${v}" class="${v===active?'active':''}" aria-pressed="${v===active}">${label?label(v):v}</button>`).join('')}
function inputsHTML(keys){return keys.map(k=>{let v=state[k==='I'?'c':k.toLowerCase()];return `<button type="button" data-input="${k}" aria-pressed="${!!v}" aria-label="入力 ${k==='I'?'Cin':k} ${v}">${k==='I'?'Cin':k}<b>${v}</b></button>`}).join('')}
function relayMath(g,a,b){return g==='NOT'?bit(!a):g==='AND'?bit(a&&b):g==='OR'?bit(a||b):bit(!a||!b)}
function truthHTML(){const {gate:g,a,b}=state;let combos=g==='NOT'?[[0,0],[1,0]]:[[0,0],[0,1],[1,0],[1,1]];return combos.map(([x,y])=>`<button data-truth="${x}${y}" class="${x===a&&(g==='NOT'||y===b)?'active':''}" aria-pressed="${x===a&&(g==='NOT'||y===b)}" aria-label="入力 ${x}${g==='NOT'?'':', '+y}">${x}${g==='NOT'?'':y} <span>→ ${bool(g,x,y)}</span></button>`).join('')}
function activateStrip(id,attr,active){for(const e of $(id).querySelectorAll('button')){let on=e.getAttribute('data-'+attr)===active;e.classList.toggle('active',on);e.setAttribute('aria-pressed',String(on));}}
function init(){buildStrip('mediaStrip',media.map(m=>m.id),state.medium,'medium',id=>media.find(m=>m.id===id).name);buildStrip('gateStrip',gates,state.gate,'gate');buildStrip('targetStrip',targets,state.target,'target');renderAll()}
function updateBasic(){const {medium,gate,a,b,compare}=state;activateStrip('gateStrip','gate',gate);$('single').classList.toggle('hidden',compare);$('comparison').classList.toggle('active',compare);$('compareInputs').classList.remove('hidden');$('compareInputs').innerHTML=inputsHTML(gate==='NOT'?['A']:['A','B']);let previousInputs=state.previousInputs;let res=renderGate(medium,gate,a,b,{interactive:true,previousInputs});if(compare){$('compareGrid').innerHTML=media.map(m=>{const result=renderGate(m.id,gate,a,b,{interactive:true,compact:true,previousInputs});return `<div class="unit"><div class="compare-title"><strong>${m.name}</strong><span>Y = ${result.out}</span></div><div class="stage"><div class="panel">${result.svg}</div></div></div>`}).join('');}else{$('gatePanel').innerHTML=res.svg;$('compareGrid').innerHTML='';}$('truth').innerHTML=truthHTML();$('outVal').textContent=res.out;$('outVal').classList.toggle('on',!!res.out);$('gateNote').textContent=medium==='cmos'&&!compare?(gate==='AND'||gate==='OR'?'反転ゲートとインバータの2段構成。':'pMOSとnMOSは互いに反対の入力で導通。'):note[gate];$('mediumLegend').textContent=compare?'すべて同じ入力。各機構のスイッチまたは入力の組合せを選ぶ。':currentMedia().description;$('announce').textContent=`${gate} の出力 ${res.out}`;}
function updateNand(){const {medium,target,a,b,c}=state,g=graphs[target];activateStrip('targetStrip','target',target);$('nandInputs').innerHTML=inputsHTML(g.input);if(!g.nodes.some(n=>n[0]===state.selected))state.selected=g.nodes[g.nodes.length-1][0];const res=graphSVG(target,a,b,c,state.selected);$('networkPanel').innerHTML=res.svg;$('networkFormula').textContent=g.formula;$('networkOutput').innerHTML=g.outputs.map(([name,k])=>`${name==='S'?'Sum':name==='C'?'Carry':'Y'} <span class="indicator ${res.v[k]?'on':''}">${res.v[k]}</span>`).join(' &nbsp; ');let n=g.nodes.find(n=>n[0]===state.selected);let i=g.nodes.indexOf(n);let prev=state.previousInputs?calcGraph(target,...state.previousInputs).v:null;let q=renderGate(medium,'NAND',res.v[n[1]],res.v[n[2]],{interactive:false,compact:true,previousInputs:prev?[prev[n[1]],prev[n[2]]]:null});$('inspectLabel').textContent=`N${i+1} の内部 · ${currentMedia().name}`;$('inspectVals').textContent=`${res.v[n[1]]} , ${res.v[n[2]]} → ${res.v[n[0]]}`;$('inspectPanel').innerHTML=q.svg;$('announce').textContent=g.outputs.map(([name,k])=>`${name} ${res.v[k]}`).join('、');}
function renderAll(){
 clearWater();
 const adding=state.tab==='mill';
 body.classList.toggle('mill',adding);$('millView').classList.toggle('hidden',!adding);
 $('millTab').setAttribute('aria-selected',String(adding));
 if(adding)mountMill();else if(machine.model){if(machine.frame)cancelAnimationFrame(machine.frame);machine.frame=0;$('millPanel').innerHTML='';machine.model=null;}
 const chain=state.tab==='chain';body.classList.toggle('chain',chain);
 $('chainView').classList.toggle('hidden',!chain);$('chainTab').setAttribute('aria-selected',String(chain));
 if(chain)mountTrain();else if(rack){$('chainPanel').innerHTML='';rack=null;if(frame)cancelAnimationFrame(frame);frame=0;}
 activateStrip('mediaStrip','medium',state.medium);$('basicTab').setAttribute('aria-selected',String(state.tab==='basic'));$('nandTab').setAttribute('aria-selected',String(state.tab==='nand'));$('basicView').classList.toggle('hidden',state.tab!=='basic');$('nandView').classList.toggle('hidden',state.tab!=='nand');$('compareBtn').classList.toggle('hidden',state.tab!=='basic');$('compareBtn').setAttribute('aria-pressed',String(state.compare));$('pauseBtn').setAttribute('aria-pressed',String(state.paused));$('pauseBtn').textContent=state.paused?'再開':'停止';body.classList.toggle('paused',state.paused);if(adding)say6('pauseBtn',state.paused?'再開':'停止');if(!chain&&!adding)state.tab==='basic'?updateBasic():updateNand();
 if(!chain&&!adding&&stage.querySelectorAll){
  for(const svg of stage.querySelectorAll(state.tab==='basic'?(state.compare?'#compareGrid svg.water':'#gatePanel svg.water'):'#inspectPanel svg.water'))addWater(svg);
  wakeWater();
 }
 state.previousInputs=null}
function applyAction(el){if(!el)return;let ds=el.dataset;if('act'in ds)return moveHandle(el);if('feed'in ds)return supplyChange(el);if('input'in ds){state.previousInputs=[state.a,state.b,state.c];const key=ds.input==='I'?'c':ds.input.toLowerCase();state[key]=1-state[key];}else if('medium'in ds){state.medium=ds.medium;if(state.tab==='chain')train.pressure=[0,0];}else if('gate'in ds){state.gate=ds.gate;}else if('target'in ds){state.target=ds.target;state.selected=null;}else if('truth'in ds){state.previousInputs=[state.a,state.b,state.c];state.a=+ds.truth[0];if(state.gate!=='NOT')state.b=+ds.truth[1];}else if('node'in ds){state.selected=ds.node;}else return;if(state.tab==='nand'&&state.medium==='water'&&state.target.endsWith('加算器')){let full=state.target==='全加算器';state.target='XOR';return chooseMill(full)}const focused=stage.activeElement===el;const match=Object.entries(ds).find(([k,v])=>['input','medium','gate','target','truth','node'].includes(k));renderAll();if(focused&&match){let [k,v]=match;let candidates=[...stage.querySelectorAll(`[data-${k}]`)].filter(e=>e.getAttribute(`data-${k}`)===v&&!e.closest('.hidden'));let same=candidates.find(e=>e.tagName===el.tagName)||candidates[0];if(same)same.focus({preventScroll:true});}}
listen('click',e=>{const el=e.target.closest('[data-pattern],[data-tank],[data-feed],[data-input],[data-medium],[data-gate],[data-target],[data-truth],[data-node]');if(el)applyAction(el)});listen('keydown',e=>{let el=e.target.closest('svg [role="button"]');if(el&&(e.key==='Enter'||e.key===' ')){e.preventDefault();applyAction(el)}});
$('chainTab').onclick=()=>{state.tab='chain';if(!['water','air'].includes(state.medium))state.medium='water';train.pressure=[0,0];renderAll()};
 $('replay').onclick=()=>{state.paused=false;train.pressure=[0,0];train.feeds=[1,1,1];renderAll()};
 $('reverse').onclick=$('straight').onclick=e=>{train.inverse=e.currentTarget.id==='reverse';mountTrain()};
 $('slow').onclick=()=>{train.slow=!train.slow;$('slow').setAttribute('aria-pressed',String(train.slow))};
 watchWidth(()=>{if(state.tab==='chain'&&lastSize!==(host.clientWidth<700))mountTrain()});
 $('zoomBtn').onclick=()=>{let on=body.classList.toggle('zoomed');$('zoomBtn').setAttribute('aria-pressed',String(on));$('zoomBtn').textContent=on?'全体':'拡大'};$('basicTab').onclick=()=>{state.tab='basic';renderAll()};$('nandTab').onclick=()=>{state.tab='nand';if(state.medium==='water'&&state.target.endsWith('加算器'))state.target='XOR';renderAll()};$('pauseBtn').onclick=()=>{state.paused=!state.paused;waterLast=0;wakeWater();if(state.tab==='chain')driveTrain();if(state.tab==='mill')runMill();body.classList.toggle('paused',state.paused);$('pauseBtn').setAttribute('aria-pressed',String(state.paused));$('pauseBtn').textContent=state.paused?'再開':'停止'};$('compareBtn').onclick=()=>{state.compare=!state.compare;renderAll()};
init();
root.dataset.ready='true';
return {destroy(){life.end();root.replaceChildren();delete root.dataset.ready}};
}

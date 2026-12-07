import * as M from './model.js';
export async function mount(root, {math=window.SiteMath}={}) {
 await math.ready;
 const events=new AbortController();let disposed=false,queue=Promise.resolve(),revision=0;
 let count=38,board=M.initial(count),history=[board],time=0,moves=0;
 root.classList.add('traffic-pulse');root.innerHTML="<div class=\"ph-controls\"><button data-act=\"play\" aria-pressed=\"false\">再生</button><label>再生速度<select name=\"speed\" aria-label=\"再生速度\"><option value=\"0.5\">ゆっくり</option><option value=\"1\" selected>標準</option><option value=\"2\">速く</option></select></label><label>車の台数<input name=\"count\" aria-label=\"車の台数\" type=\"range\" min=\"0\" max=\"60\" value=\"38\"></label><button data-act=\"step\">一拍進める</button><button data-act=\"batch\">60拍進める</button><button data-act=\"reset\">最初に戻す</button></div><p data-playback role=\"status\">停止中</p><canvas width=\"1440\" height=\"900\" role=\"img\" aria-label=\"渋滞は後ろへ歩くの状態図\"></canvas><p class=\"ph-legend\">青緑：車 ／ 白：空き。上が過去、下が現在。右端から左端へつながる環状道路です。</p><p class=\"ph-status\" role=\"status\"></p><div class=\"ph-formula\" data-display=\"true\"></div><details><summary>局所規則と、見えている現象</summary><p>全車が同時に、右隣が空いていれば一マス進みます。車の数は保存されます。横軸は道路の位置、縦軸は時間です。空きが後ろへ移るため、混雑の帯は車と逆向きに進みます。車を増やしても流れが増えるとは限りません。式の値は十分時間が経ったときの流量で、現在の一拍の流量とは区別しています。台数を変えると時刻を最初に戻します。</p><div data-tex=\"J_\\infty=\\min(\\rho,1-\\rho)\" data-display=\"true\"></div></details>";
 const canvas=root.querySelector('canvas'),ctx=canvas.getContext('2d'),status=root.querySelector('.ph-status');
 const label=(text,x,y)=>{ctx.fillStyle='#4d5b50';ctx.font=(root.clientWidth<520?'25px':'14px')+' system-ui';ctx.fillText(text,x,y);};
 async function draw(){
  if(disposed)return;ctx.setTransform(2,0,0,2,0,0);ctx.fillStyle='#fffefa';ctx.fillRect(0,0,720,450);let formula='';

label('車は右へ →',60,24);label('時間は下へ ↓',60,430);
const ox=60,oy=40,w=10,h=5.5;ctx.fillStyle='#ecebe4';ctx.fillRect(ox,oy,600,352);
history.forEach((row,t)=>row.forEach((v,i)=>{ctx.fillStyle=v?'#32624f':'#fffefa';ctx.fillRect(ox+i*w,oy+t*h,w-1,h-1);}));
ctx.strokeStyle='#b7663c';ctx.lineWidth=2;ctx.strokeRect(ox-2,oy+(history.length-1)*h-1,604,h+2);
root.dataset.result=String(time);const rho=count/60;
status.textContent=`${time} 拍 · 車 ${count} 台（保存） · 今回動いた車 ${moves} 台`;
formula=String.raw`\rho=${rho.toFixed(2)}\quad J=${(moves/60).toFixed(2)}\quad J_\infty=${M.limitingFlow(rho).toFixed(2)}`;

  canvas.setAttribute('aria-label',"渋滞は後ろへ歩く"+'。'+status.textContent);
  await math.setTex(root.querySelector('.ph-formula'),formula);
  if(!disposed)root.dataset.revision=String(++revision);
 }
 function enqueue(action='',name='',value='',token=null){
  if(token===null)pause();
  if(action==='reset'){speed=1;root.querySelector('[name=speed]').value='1';}
  queue=queue.then(async()=>{if(disposed||(token!==null&&(!playing||token!==generation)))return;
   if(action==='reset')count=38;if(name==='count')count=Number(value);if(action==='reset'||name==='count'){board=M.initial(count);history=[board];time=0;moves=0;}if(action==='step'||action==='batch'){for(let k=0;k<(action==='batch'?60:1);k++){const r=M.step(board);board=r.row;moves=r.moves;time++;history.push(board);if(history.length>64)history.shift();}}root.querySelector('[name=count]').value=count;
   await draw();
  }).catch(error=>{if(!disposed){pause('描画エラーで停止');root.dataset.ready='error';status.textContent='描画に失敗しました。再読み込みしてください。';console.error(error);}});
  return queue;
 }

 // Schedule only after the preceding model step and math rendering finish.
 // A generation token cancels even an animation step still waiting in the queue.
 let playing=false,timer=null,generation=0,speed=1;
 const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
 const playButton=root.querySelector('[data-act=play]');
 function pause(message='停止中 — 一手ずつ操作できます'){
  playing=false;generation++;clearTimeout(timer);timer=null;
  root.dataset.playing='false';
  playButton.textContent='再生';playButton.setAttribute('aria-pressed','false');
  status.setAttribute('aria-live','polite');
  root.querySelector('[data-playback]').textContent=message;
 }
 function schedule(token){
  timer=setTimeout(async()=>{
   if(disposed||!playing||generation!==token)return;
   await enqueue('step','','',token);
   if(disposed||!playing||generation!==token)return;

   schedule(token);
  },250/speed);
 }
 function play(){
  if(disposed||document.hidden)return;
  pause();playing=true;const token=generation;
  root.dataset.playing='true';playButton.textContent='一時停止';
  playButton.setAttribute('aria-pressed','true');status.setAttribute('aria-live','off');
  root.querySelector('[data-playback]').textContent='再生中 — パラメータ変更・手動操作で停止します';
  schedule(token);
 }
 root.addEventListener('click',e=>{
  const b=e.target.closest('button[data-act]');if(!b||!root.contains(b))return;
  if(b.dataset.act==='play'){playing?pause():play();return;}
  enqueue(b.dataset.act);
 },{signal:events.signal});
 root.addEventListener('input',e=>{
  if(!e.target.matches('input,select'))return;
  if(e.target.name==='speed'){
   const resume=playing;pause();speed=Number(e.target.value);if(resume)play();return;
  }
  enqueue('',e.target.name,e.target.value);
 },{signal:events.signal});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause('画面が非表示になったため停止');},{signal:events.signal});
 motion.addEventListener('change',()=>{if(motion.matches)pause('動きを減らす設定に合わせて停止');},{signal:events.signal});
 await math.render(root);await draw();root.dataset.ready='true';
 pause(motion.matches?'動きを減らす設定：自動再生はオフ。再生ボタンで開始できます。':'停止中');
 if(!motion.matches&&!document.hidden)play();
 return {destroy(){if(disposed)return;pause();disposed=true;events.abort();root.replaceChildren();delete root.dataset.ready;}};
}

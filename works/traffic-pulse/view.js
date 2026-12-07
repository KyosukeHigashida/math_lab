import * as M from './model.js';
export async function mount(root, {math=window.SiteMath}={}) {
 await math.ready;
 const events=new AbortController();let disposed=false,queue=Promise.resolve(),revision=0;
 let count=38,board=M.initial(count),history=[board],time=0,moves=0;
 root.classList.add('traffic-pulse');root.innerHTML="<div class=\"ph-controls\"><label>車の台数<input name=\"count\" aria-label=\"車の台数\" type=\"range\" min=\"0\" max=\"60\" value=\"38\"></label><button data-act=\"step\">一拍進める</button><button data-act=\"batch\">60拍進める</button><button data-act=\"reset\">最初に戻す</button></div><canvas width=\"1440\" height=\"900\" role=\"img\" aria-label=\"渋滞は後ろへ歩くの状態図\"></canvas><p class=\"ph-legend\">青緑：車 ／ 白：空き。上が過去、下が現在。右端から左端へつながる環状道路です。</p><p class=\"ph-status\" role=\"status\"></p><div class=\"ph-formula\" data-display=\"true\"></div><details><summary>局所規則と、見えている現象</summary><p>全車が同時に、右隣が空いていれば一マス進みます。車の数は保存されます。横軸は道路の位置、縦軸は時間です。空きが後ろへ移るため、混雑の帯は車と逆向きに進みます。車を増やしても流れが増えるとは限りません。式の値は十分時間が経ったときの流量で、現在の一拍の流量とは区別しています。台数を変えると時刻を最初に戻します。</p><div data-tex=\"J_\\infty=\\min(\\rho,1-\\rho)\" data-display=\"true\"></div></details>";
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
 function enqueue(action='',name='',value=''){
  queue=queue.then(async()=>{if(disposed)return;
   if(action==='reset')count=38;if(name==='count')count=Number(value);if(action==='reset'||name==='count'){board=M.initial(count);history=[board];time=0;moves=0;}if(action==='step'||action==='batch'){for(let k=0;k<(action==='batch'?60:1);k++){const r=M.step(board);board=r.row;moves=r.moves;time++;history.push(board);if(history.length>64)history.shift();}}root.querySelector('[name=count]').value=count;
   await draw();
  }).catch(error=>{if(!disposed){root.dataset.ready='error';status.textContent='描画に失敗しました。再読み込みしてください。';console.error(error);}});
 }
 root.addEventListener('click',e=>{const b=e.target.closest('button[data-act]');if(b&&root.contains(b))enqueue(b.dataset.act);},{signal:events.signal});
 root.addEventListener('input',e=>{if(e.target.matches('input,select'))enqueue('',e.target.name,e.target.value);},{signal:events.signal});
 await math.render(root);await draw();root.dataset.ready='true';
 return {destroy(){disposed=true;events.abort();root.replaceChildren();delete root.dataset.ready;}};
}

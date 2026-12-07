import * as M from './model.js';
export async function mount(root, {math=window.SiteMath}={}) {
 await math.ready;
 const events=new AbortController();let disposed=false,queue=Promise.resolve(),revision=0;
 let temp=1,left=M.initial(),right=M.initial(),rngL=M.random(),rngR=M.random(),time=0;
 root.classList.add('spin-domains');root.innerHTML="<div class=\"ph-controls\"><button data-act=\"play\" aria-pressed=\"false\">再生</button><label>再生速度<select name=\"speed\" aria-label=\"再生速度\"><option value=\"0.5\">ゆっくり</option><option value=\"1\" selected>標準</option><option value=\"2\">速く</option></select></label><label>左の温度<input name=\"temp\" aria-label=\"左の温度\" type=\"range\" min=\"0\" max=\"5\" step=\"0.1\" value=\"1\"></label><button data-act=\"step\">一掃進める</button><button data-act=\"batch\">40掃進める</button><button data-act=\"reset\">最初に戻す</button></div><p data-playback role=\"status\">停止中</p><canvas width=\"1440\" height=\"900\" role=\"img\" aria-label=\"温度と、そろいたい隣人の状態図\"></canvas><p class=\"ph-legend\">墨と白：二つの向き。左右の端・上下の端はつながっています。両盤に同じ場所・同じ乱数の提案を与えます。</p><p class=\"ph-status\" role=\"status\"></p><div class=\"ph-formula\" data-display=\"true\"></div><details><summary>局所規則と、見えている現象</summary><p>隣と同じ向きほどエネルギーが下がるイジング模型です。ランダムな一点を反転する提案を、エネルギーが下がるなら採用し、上がるなら温度に応じた確率で採用します。一掃はマス数と同じ576回の提案で、各点を必ず一回選ぶ意味ではありません。温度0ではエネルギーが上がる提案をすべて拒否します。右の温度は4に固定。温度の変更では時間と両盤をリセットします。有限盤・有限時間なので、模様だけから相転移や平衡到達を断定できません。</p><div data-tex=\"P(\\text{採用})=\\min(1,e^{-\\Delta E/T})\" data-display=\"true\"></div></details>";
 const canvas=root.querySelector('canvas'),ctx=canvas.getContext('2d'),status=root.querySelector('.ph-status');
 const label=(text,x,y)=>{ctx.fillStyle='#4d5b50';ctx.font=(root.clientWidth<520?'25px':'14px')+' system-ui';ctx.fillText(text,x,y);};
 async function draw(){
  if(disposed)return;const narrow=root.clientWidth<520;canvas.height=narrow?2640:900;ctx.setTransform(2,0,0,2,0,0);ctx.fillStyle='#fffefa';ctx.fillRect(0,0,720,narrow?1320:450);let formula='';

const size=narrow?20:12;
const positions=narrow?[[120,70],[120,720]]:[[50,62],[382,62]];
[left,right].forEach((board,b)=>{const [ox,oy]=positions[b];label(b?'右の模型：温度 4.0':`左の模型：温度 ${temp.toFixed(1)}`,ox,oy-24);board.forEach((v,i)=>{ctx.fillStyle=v>0?'#315b50':'#f0e8d8';ctx.fillRect(ox+i%24*size,oy+Math.floor(i/24)*size,size-1,size-1);});label(`磁化 ${M.magnetization(board).toFixed(2)}`,ox,oy+24*size+32);});
root.dataset.result=String(time);status.textContent=`${time} 掃 · 左のエネルギー ${M.energy(left)} ／ 右 ${M.energy(right)}（各盤576点）`;
formula=String.raw`T_{\text{左}}=${temp.toFixed(1)}\quad T_{\text{右}}=4\quad E=-\sum_{\langle i,j\rangle}s_i s_j`;

  canvas.setAttribute('aria-label',"温度と、そろいたい隣人"+'。'+status.textContent);
  await math.setTex(root.querySelector('.ph-formula'),formula);
  if(!disposed)root.dataset.revision=String(++revision);
 }
 function enqueue(action='',name='',value='',token=null){
  if(token===null)pause();
  if(action==='reset'){speed=1;root.querySelector('[name=speed]').value='1';}
  queue=queue.then(async()=>{if(disposed||(token!==null&&(!playing||token!==generation)))return;
   if(action==='reset')temp=1;if(name==='temp')temp=Number(value);if(action==='reset'||name==='temp'){left=M.initial();right=M.initial();rngL=M.random();rngR=M.random();time=0;}if(action==='step'||action==='batch'){for(let k=0;k<(action==='batch'?40:1);k++){left=M.sweep(left,temp,rngL).board;right=M.sweep(right,4,rngR).board;time++;}}root.querySelector('[name=temp]').value=temp;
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

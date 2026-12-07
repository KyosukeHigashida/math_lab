import * as M from './model.js';
export async function mount(root, {math=window.SiteMath}={}) {
 await math.ready;
 const events=new AbortController();let disposed=false,queue=Promise.resolve(),revision=0;
 let alpha=.5,x=.67,seed=M.initial(),points=seed,history=[points],time=0;
 root.classList.add('midpoint-loom');root.innerHTML="<div class=\"ph-controls\"><button data-act=\"play\" aria-pressed=\"false\">再生</button><label>再生速度<select name=\"speed\" aria-label=\"再生速度\"><option value=\"0.5\">ゆっくり</option><option value=\"1\" selected>標準</option><option value=\"2\">速く</option></select></label><label>隣へ寄せる割合<input name=\"alpha\" aria-label=\"隣へ寄せる割合\" type=\"range\" min=\"0\" max=\"1\" step=\"0.05\" value=\"0.5\"></label><label>上の頂点の横位置<input name=\"x\" aria-label=\"上の頂点の横位置\" type=\"range\" min=\"0.2\" max=\"0.85\" step=\"0.01\" value=\"0.67\"></label><button data-act=\"step\">一回寄せる</button><button data-act=\"batch\">20回寄せる</button><button data-act=\"reset\">最初に戻す</button></div><p data-playback role=\"status\">停止中</p><canvas width=\"1440\" height=\"900\" role=\"img\" aria-label=\"隣へ寄せる織り目の状態図\"></canvas><p class=\"ph-legend\">薄線：過去の輪郭 ／ 濃線：現在 ／ 色付きの線：各頂点の軌跡、丸：初期位置、点：現在位置 ／ 十字：頂点の平均位置。</p><p class=\"ph-status\" role=\"status\"></p><div class=\"ph-formula\" data-display=\"true\"></div><details><summary>局所規則と、見えている現象</summary><p>全頂点を同時に、次の頂点へ一定割合だけ寄せます。頂点の平均位置は変わりません。割合が0と1の間なら、この五角形では全点が平均位置へ近づきます。1なら場所を交換するだけ、0なら動きません。十字は面積の重心ではなく、五つの頂点を同じ重さとした平均です。パラメータや初期頂点の位置を変えると履歴をリセットします。</p><div data-tex=\"v_i^{\\prime}=(1-a)v_i+a v_{i+1}\" data-display=\"true\"></div></details>";
 const canvas=root.querySelector('canvas'),ctx=canvas.getContext('2d'),status=root.querySelector('.ph-status');
 const label=(text,x,y)=>{ctx.fillStyle='#4d5b50';ctx.font=(root.clientWidth<520?'25px':'14px')+' system-ui';ctx.fillText(text,x,y);};
 async function draw(){
  if(disposed)return;ctx.setTransform(2,0,0,2,0,0);ctx.fillStyle='#fffefa';ctx.fillRect(0,0,720,450);let formula='';

const X=p=>70+p[0]*580,Y=p=>35+p[1]*365;
function polygon(ps,color,width){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ps.forEach((p,i)=>i?ctx.lineTo(X(p),Y(p)):ctx.moveTo(X(p),Y(p)));ctx.closePath();ctx.stroke();}
history.forEach(p=>polygon(p,'#d3ddd0',1));polygon(points,'#32624f',2.5);
const colors=['#a64833','#315f9b','#937124','#75569a','#226e60'];
seed.forEach((p,i)=>{ctx.strokeStyle=colors[i];ctx.lineWidth=1;ctx.beginPath();history.forEach((ps,k)=>k?ctx.lineTo(X(ps[i]),Y(ps[i])):ctx.moveTo(X(ps[i]),Y(ps[i])));ctx.stroke();ctx.beginPath();ctx.arc(X(p),Y(p),4,0,Math.PI*2);ctx.stroke();});
points.forEach((p,i)=>{ctx.fillStyle=colors[i];ctx.beginPath();ctx.arc(X(p),Y(p),5,0,Math.PI*2);ctx.fill();});
const c=M.centroid(seed);ctx.strokeStyle='#252e27';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(X(c)-8,Y(c));ctx.lineTo(X(c)+8,Y(c));ctx.moveTo(X(c),Y(c)-8);ctx.lineTo(X(c),Y(c)+8);ctx.stroke();
root.dataset.result=String(time);status.textContent=`${time} 回 · 広がり ${M.spread(points).toFixed(5)} · ${alpha===1?'位置を交換するだけ':alpha===0?'動かない境界条件':'平均位置へ近づく'}`;
formula=String.raw`a=${alpha.toFixed(2)}\quad \bar v=(${c[0].toFixed(2)},${c[1].toFixed(2)})`;

  canvas.setAttribute('aria-label',"隣へ寄せる織り目"+'。'+status.textContent);
  await math.setTex(root.querySelector('.ph-formula'),formula);
  if(!disposed)root.dataset.revision=String(++revision);
 }
 function enqueue(action='',name='',value='',token=null){
  if(token===null)pause();
  if(action==='reset'){speed=1;root.querySelector('[name=speed]').value='1';}
  queue=queue.then(async()=>{if(disposed||(token!==null&&(!playing||token!==generation)))return;
   if(action==='reset'){alpha=.5;x=.67;}if(name==='alpha')alpha=Number(value);if(name==='x')x=Number(value);if(action==='reset'||name){seed=M.initial();seed[1][0]=x;points=seed;history=[points];time=0;}if(action==='step'||action==='batch'){for(let k=0;k<(action==='batch'?20:1);k++){points=M.step(points,alpha);history.push(points);if(history.length>60)history.shift();time++;}}root.querySelector('[name=alpha]').value=alpha;root.querySelector('[name=x]').value=x;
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
   if(alpha===0||M.spread(points)<1e-8){pause('形の変化が小さくなったため停止');return;}
   if(time>=200){pause('200回に達したため停止。リセットして再探索できます。');return;}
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

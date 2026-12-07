import * as M from './model.js';
export async function mount(root, {math=window.SiteMath}={}) {
 await math.ready;
 const events=new AbortController();let disposed=false,queue=Promise.resolve(),revision=0;
 let seed=71,p=.55,values=M.thresholds(),edge=M.threshold(values);
 root.classList.add('rain-connect');root.innerHTML="<div class=\"ph-controls\"><label>開く確率<input name=\"p\" aria-label=\"開く確率\" type=\"range\" min=\"0\" max=\"1\" step=\"0.005\" value=\"0.55\"></label><button data-act=\"edge\">つながる直前</button><button data-act=\"next\">別の地形</button><button data-act=\"reset\">最初に戻す</button></div><canvas width=\"1440\" height=\"900\" role=\"img\" aria-label=\"水路がつながる瞬間の状態図\"></canvas><p class=\"ph-legend\">灰：閉じた場所 ／ 淡青：開いた場所 ／ 青緑：上から届く水 ／ 橙の線：貫通経路。上下・左右だけが隣です。</p><p class=\"ph-status\" role=\"status\"></p><div class=\"ph-formula\" data-display=\"true\"></div><details><summary>局所規則と、見えている現象</summary><p>各マスに固定した一様乱数を割り当て、確率より小さいマスだけ開きます。スライダーを戻しても同じマスが同じ順で開くので、水路の誕生を繰り返し観察できます。橙の経路は上端から下端への経路の一例です。表示される境目はこの有限の地形固有の値で、無限格子の臨界確率の推定ではありません。</p><div data-tex=\"\\text{開く条件}:\\ U_{ij}<p\" data-display=\"true\"></div></details>";
 const canvas=root.querySelector('canvas'),ctx=canvas.getContext('2d'),status=root.querySelector('.ph-status');
 const label=(text,x,y)=>{ctx.fillStyle='#4d5b50';ctx.font=(root.clientWidth<520?'25px':'14px')+' system-ui';ctx.fillText(text,x,y);};
 async function draw(){
  if(disposed)return;ctx.setTransform(2,0,0,2,0,0);ctx.fillStyle='#fffefa';ctx.fillRect(0,0,720,450);let formula='';

const n=24,r=M.flood(values,p,n),s=15,ox=180,oy=40;
label('水の入口',ox,24);label('下端まで届く？',ox,430);
for(let i=0;i<n*n;i++){ctx.fillStyle=r.wet[i]?'#326f70':r.open[i]?'#d2e5e9':'#e9e6dd';ctx.fillRect(ox+i%n*s,oy+Math.floor(i/n)*s,s-1,s-1);}
if(r.spans){ctx.strokeStyle='#c76a39';ctx.lineWidth=3;ctx.beginPath();r.path.forEach((i,k)=>{const x=ox+i%n*s+s/2,y=oy+Math.floor(i/n)*s+s/2;k?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.stroke();}
root.dataset.result=String(r.spans);
status.textContent=`${r.spans?'貫通しました':'まだ貫通していません'} · 開く確率 ${p.toFixed(3)} · 水が届くマス ${r.wet.filter(Boolean).length} / 576`;
formula=String.raw`p=${p.toFixed(3)}\quad p_{\text{この地形}}\approx ${edge.toFixed(4)}`;

  canvas.setAttribute('aria-label',"水路がつながる瞬間"+'。'+status.textContent);
  await math.setTex(root.querySelector('.ph-formula'),formula);
  if(!disposed)root.dataset.revision=String(++revision);
 }
 function enqueue(action='',name='',value=''){
  queue=queue.then(async()=>{if(disposed)return;
   if(action==='reset'){seed=71;p=.55;} if(action==='next')seed++; if(action==='edge')p=Math.floor(edge*200)/200; if(name==='p')p=Number(value); if(action==='reset'||action==='next'){values=M.thresholds(24,seed);edge=M.threshold(values);} root.querySelector('[name=p]').value=p;
   await draw();
  }).catch(error=>{if(!disposed){root.dataset.ready='error';status.textContent='描画に失敗しました。再読み込みしてください。';console.error(error);}});
 }
 root.addEventListener('click',e=>{const b=e.target.closest('button[data-act]');if(b&&root.contains(b))enqueue(b.dataset.act);},{signal:events.signal});
 root.addEventListener('input',e=>{if(e.target.matches('input,select'))enqueue('',e.target.name,e.target.value);},{signal:events.signal});
 await math.render(root);await draw();root.dataset.ready='true';
 return {destroy(){disposed=true;events.abort();root.replaceChildren();delete root.dataset.ready;}};
}

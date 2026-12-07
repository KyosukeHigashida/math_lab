import * as M from './model.js';
export async function mount(root, {math=window.SiteMath}={}) {
 await math.ready;
 const events=new AbortController();let disposed=false,queue=Promise.resolve(),revision=0;
 let mod=2,row=32;
 root.classList.add('pascal-light');root.innerHTML="<div class=\"ph-controls\"><label>割る数<select name=\"mod\" aria-label=\"割る数\"><option>2</option><option>3</option><option>5</option></select></label><label>観察する段<input name=\"row\" aria-label=\"観察する段\" type=\"range\" min=\"1\" max=\"80\" value=\"32\"></label><button data-act=\"next\">次の段</button><button data-act=\"power\">次の冪の段</button><button data-act=\"reset\">最初に戻す</button></div><canvas width=\"1440\" height=\"900\" role=\"img\" aria-label=\"足し算が彫る三角形の状態図\"></canvas><p class=\"ph-legend\">白：余り0 ／ 緑：1 ／ 黄：2 ／ 青：3 ／ 赤：4（割る数未満だけ使用）。橙の線：観察中の段。最上段を第0段と数えます。</p><p class=\"ph-status\" role=\"status\"></p><div class=\"ph-formula\" data-display=\"true\"></div><details><summary>局所規則と、見えている現象</summary><p>両端を1として、直上の二つの数を足した余りを置きます。素数で割ると、大きい三角形の中に同じ構造が現れます。観察段を素数の冪に合わせると、両端だけが残ります。その一段前とも比べてください。下の式は段番号を割る数の進法で書いた桁と、ゼロでないマスの数の関係（Lucasの定理）を示します。選べる割る数は素数だけです。</p><div data-tex=\"\\binom{n}{k}=\\binom{n-1}{k-1}+\\binom{n-1}{k}\" data-display=\"true\"></div><p>非零マス数を <span data-tex=\"N\"></span>、段番号の各桁を <span data-tex=\"n_i\"></span> とすると：</p><div data-tex=\"N=\\prod_i(n_i+1)\" data-display=\"true\"></div></details>";
 const canvas=root.querySelector('canvas'),ctx=canvas.getContext('2d'),status=root.querySelector('.ph-status');
 const label=(text,x,y)=>{ctx.fillStyle='#4d5b50';ctx.font=(root.clientWidth<520?'25px':'14px')+' system-ui';ctx.fillText(text,x,y);};
 async function draw(){
  if(disposed)return;ctx.setTransform(2,0,0,2,0,0);ctx.fillStyle='#fffefa';ctx.fillRect(0,0,720,450);let formula='';

const data=M.rows(81,mod),colors=['#fffefa','#32624f','#c38a46','#6e789b','#95645d'],s=7,dy=4.7;
data.forEach((r,n)=>r.forEach((v,k)=>{ctx.fillStyle=colors[v];ctx.fillRect(360+(k-n/2)*s-s/2,20+n*dy,s-.4,dy-.3);}));
ctx.strokeStyle='#bb6137';ctx.lineWidth=1.2;ctx.strokeRect(360-row*s/2-s/2-2,20+row*dy-1,(row+1)*s+4,dy+2);
const digits=row.toString(mod),count=data[row].filter(Boolean).length;let nextPower=mod;while(nextPower<=row)nextPower*=mod;root.querySelector('[data-act=power]').textContent=nextPower<=80?'次の冪の段':'最初の冪へ';
label(`観察段の進法表示：${digits}（${mod}進法）`,55,432);
root.dataset.result=String(row);status.textContent=`第 ${row} 段 · ゼロでないマス ${count} / ${row+1} · 直上の二数の和を ${mod} で割った余り`;
formula=String.raw`n=(${digits})_{${mod}}\quad N=${M.lucasNonzero(row,mod)}`;

  canvas.setAttribute('aria-label',"足し算が彫る三角形"+'。'+status.textContent);
  await math.setTex(root.querySelector('.ph-formula'),formula);
  if(!disposed)root.dataset.revision=String(++revision);
 }
 function enqueue(action='',name='',value=''){
  queue=queue.then(async()=>{if(disposed)return;
   if(action==='reset'){mod=2;row=32;}if(name==='mod')mod=Number(value);if(name==='row')row=Number(value);if(action==='next')row=Math.min(80,row+1);if(action==='power'){let p=mod;while(p<=row)p*=mod;row=p<=80?p:mod;}root.querySelector('[name=mod]').value=mod;root.querySelector('[name=row]').value=row;
   await draw();
  }).catch(error=>{if(!disposed){root.dataset.ready='error';status.textContent='描画に失敗しました。再読み込みしてください。';console.error(error);}});
 }
 root.addEventListener('click',e=>{const b=e.target.closest('button[data-act]');if(b&&root.contains(b))enqueue(b.dataset.act);},{signal:events.signal});
 root.addEventListener('input',e=>{if(e.target.matches('input,select'))enqueue('',e.target.name,e.target.value);},{signal:events.signal});
 await math.render(root);await draw();root.dataset.ready='true';
 return {destroy(){disposed=true;events.abort();root.replaceChildren();delete root.dataset.ready;}};
}

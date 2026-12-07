import { orbit, petal } from './model.js';
export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController(); let disposed=false, queue=Promise.resolve();
  let n=6, fraction=45, radius=205, mirror=true;
  root.innerHTML=`<div class="art-toolbar"><button data-mirror aria-pressed="true">鏡映を加える</button><button data-axis>対称軸に置く</button><button data-center>中心に置く</button><button data-reset>リセット</button></div><div class="art-stage"><svg viewBox="0 0 600 600" tabindex="0" role="group" aria-label="種の紋様。矢印の左右で角度、上下で半径を調整"><g data-drawing transform="translate(300 300) scale(1 -1)"></g></svg><div class="art-legend">金：元の種と花弁 ／ 青緑：回転像 ／ 紫：鏡映からの像</div></div><div class="art-controls"><label>回転の分割数<input data-n type="range" min="2" max="12" value="6"></label><label>種の半径<input data-radius type="range" min="0" max="245" value="205"></label><label>種の角度（隣り合う対称軸の間）<input data-angle type="range" min="0" max="100" value="45"></label></div><p class="art-note">金色の点をドラッグできます。図にフォーカスして矢印キーでも操作できます。中心や点線の上に置くと、いくつの像が重なるでしょう。</p><div class="art-result"><div data-formula data-display="true"></div><p data-status class="art-status" aria-live="polite"></p></div><details><summary>紋様の中の数学</summary><p>花弁は種と原点を結ぶ左右対称なレンズ形です。色は由来の目印で、対称性は輪郭で比較します。点線は鏡映の軸。像の個数は、種を固定する操作が増えるほど減ります。中心では全操作が種を固定します。数えるのは点の軌道で、紋様全体の対称性の数ではありません。</p><p data-tex="|Gx|\\,|G_x|=|G|"></p></details>`;
  const svg=root.querySelector('svg');
  function draw() {
    if(disposed)return;
    const angle=fraction/100*Math.PI/n, {images,order,stabilizer}=orbit(n,mirror,radius,angle);
    root.dataset.orbit=images.length; root.dataset.stabilizer=stabilizer;
    root.querySelector('[data-n]').value=n;root.querySelector('[data-radius]').value=radius;root.querySelector('[data-angle]').value=fraction;
    root.querySelector('[data-mirror]').setAttribute('aria-pressed',String(mirror));
    const axes=mirror?Array.from({length:n},(_,k)=>{const a=k*Math.PI/n;return `<path d="M ${-270*Math.cos(a)} ${-270*Math.sin(a)} L ${270*Math.cos(a)} ${270*Math.sin(a)}" stroke="#b9c5bc" stroke-dasharray="3 7"/>`;}).join(''):'';
    root.querySelector('[data-drawing]').innerHTML=`<circle r="250" fill="none" stroke="#d7ddd3"/>${axes}${[...images].reverse().map(p=>`<path d="${petal(p)}" fill="${p.k===0&&!p.reflected?'#ce9947':p.reflected?'#917393':'#44877d'}" fill-opacity=".18" stroke="${p.k===0&&!p.reflected?'#a76d1e':p.reflected?'#79577e':'#326c64'}" stroke-width="1.8"/><circle cx="${p.x}" cy="${p.y}" r="${p.k===0&&!p.reflected?8:3}" fill="${p.k===0&&!p.reflected?'#ac751e':'#326c64'}"/>`).join('')}<circle r="3" fill="#233e38"/>`;
    root.querySelector('[data-status]').textContent=radius===0?'中心ではすべての像が重なっています。':stabilizer>1?'対称軸上で、回転像と鏡映像が重なりました。':'種から生まれた像を、一つずつ区別できます。';
    const tex=`${mirror?'D':'C'}_{${n}}:\\quad ${images.length}\\times ${stabilizer}=${order}\\qquad r=${radius}`;
    queue=queue.then(()=>disposed?undefined:math.setTex(root.querySelector('[data-formula]'),tex));
  }
  root.addEventListener('input',e=>{if(e.target.matches('[data-n]'))n=+e.target.value;if(e.target.matches('[data-radius]'))radius=+e.target.value;if(e.target.matches('[data-angle]'))fraction=+e.target.value;draw();},{signal:events.signal});
  root.addEventListener('click',e=>{if(e.target.closest('[data-mirror]'))mirror=!mirror;else if(e.target.closest('[data-axis]'))fraction=0;else if(e.target.closest('[data-center]'))radius=0;else if(e.target.closest('[data-reset]')){n=6;fraction=45;radius=205;mirror=true;}else return;draw();},{signal:events.signal});
  svg.addEventListener('keydown',e=>{if(!e.key.startsWith('Arrow'))return;e.preventDefault();if(e.key==='ArrowLeft')fraction=Math.max(0,fraction-1);if(e.key==='ArrowRight')fraction=Math.min(100,fraction+1);if(e.key==='ArrowUp')radius=Math.min(245,radius+5);if(e.key==='ArrowDown')radius=Math.max(0,radius-5);draw();},{signal:events.signal});
  let dragging=false;
  function move(e){const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());const x=p.x-300,y=300-p.y;radius=Math.round(Math.min(245,Math.hypot(x,y)));fraction=Math.round(Math.max(0,Math.min(1,Math.atan2(y,x)/(Math.PI/n)))*100);draw();}
  svg.style.touchAction='none';svg.addEventListener('pointerdown',e=>{dragging=true;svg.setPointerCapture(e.pointerId);move(e);},{signal:events.signal});svg.addEventListener('pointermove',e=>{if(dragging)move(e);},{signal:events.signal});for(const type of ['pointerup','pointercancel'])svg.addEventListener(type,()=>{dragging=false;},{signal:events.signal});
  await math.render(root);draw();await queue;root.dataset.ready='true';
  return {destroy(){disposed=true;events.abort();root.replaceChildren();delete root.dataset.ready;}};
}

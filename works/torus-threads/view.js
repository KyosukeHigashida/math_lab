import { winding, segments, project, TAU } from './model.js';
const colors=['#23766c','#c66b44','#7865a3','#9a7524','#407da1','#a54f73','#56743b','#626778'];
export async function mount(root,{math=window.SiteMath}={}) {
  await math.ready;const events=new AbortController();let disposed=false,queue=Promise.resolve(),p=2,q=3,tilt=36,selected=-1;
  root.innerHTML=`<div class="art-toolbar"><button data-preset="2,3">三葉結び目</button><button data-preset="2,4">二本の輪</button><button data-preset="3,6">三本の輪</button><button data-reset>リセット</button></div><div class="art-stage"><svg viewBox="0 0 600 500" role="img" aria-label="トーラス上を閉じて巡る糸。色ごとに独立した一つの輪"></svg><div class="art-legend">色ごとに一つの閉じた輪。交差の切れ目は、奥を通る糸。</div></div><div class="art-controls"><label>大回りの巻き数<input data-p type="range" min="1" max="8" value="2"></label><label>小回りの巻き数<input data-q type="range" min="1" max="8" value="3"></label><label>眺める角度（糸の形は不変）<input data-tilt type="range" min="15" max="80" value="36"></label><label>一本を追う<select data-select aria-label="追う糸"></select></label></div><div class="art-result"><div data-formula data-display="true"></div><p data-status aria-live="polite"></p></div><details><summary>巻き数から輪の本数へ</summary><p>全体の巻き数を最大公約数で割った回数だけ、各糸は大回り・小回りして閉じます。互いに素なら一本。巻き数の変更は、糸を切らずに変形する操作ではありません。見方の角度だけを変える操作とは区別してください。</p><p data-tex="d=\\gcd(p,q),\\quad (u,v)=\\left(\\frac p d t,\\frac q d t+\\frac{2\\pi k}{p}\\right)"></p><p>パラメータは一周分、成分番号は零から本数未満。トーラスの大半径は小半径より大きく、糸は曲面上で交わりません。</p></details>`;
  const svg=root.querySelector('svg'),select=root.querySelector('select');
  function draw(){if(disposed)return;const w=winding(p,q);if(selected>=w.count)selected=-1;root.dataset.components=w.count;root.dataset.windings=`${p},${q}`;
    root.querySelector('[data-p]').value=p;root.querySelector('[data-q]').value=q;root.querySelector('[data-tilt]').value=tilt;
    select.innerHTML='<option value="-1">すべての糸</option>'+Array.from({length:w.count},(_,k)=>`<option value="${k}">糸 ${k+1}</option>`).join('');select.value=selected;
    const angle=tilt*Math.PI/180;
    let guide='';for(let j=0;j<8;j++){let path='';for(let i=0;i<=160;i++){const u=TAU*i/160,v=TAU*j/8,a=project({x:(2+.72*Math.cos(v))*Math.cos(u),y:(2+.72*Math.cos(v))*Math.sin(u),z:.72*Math.sin(v)},angle);path+=`${i?'L':'M'}${a.x},${a.y}`;}guide+=`<path d="${path}" fill="none" stroke="#d5ddd6" stroke-width=".7"/>`;}
    svg.innerHTML=guide+segments(p,q,angle,selected).map(({a,b,k,dim})=>`<path d="M${a.x},${a.y}L${b.x},${b.y}" fill="none" stroke="#f4f3eb" stroke-width="9" stroke-linecap="butt"/><path d="M${a.x},${a.y}L${b.x},${b.y}" fill="none" stroke="${dim?'#c6cec9':colors[k]}" stroke-width="5" stroke-linecap="round"/>`).join('');
    root.querySelector('[data-status]').textContent=`${w.count}本の閉じた輪。各糸は大回り${w.longitude}周・小回り${w.meridian}周で戻ります。`;
    const tex=`p=${p},\\ q=${q}\\quad\\Longrightarrow\\quad d=\\gcd(${p},${q})=${w.count}`;
    queue=queue.then(()=>disposed?undefined:math.setTex(root.querySelector('[data-formula]'),tex));
  }
  root.addEventListener('input',e=>{if(e.target.matches('[data-p]'))p=+e.target.value;else if(e.target.matches('[data-q]'))q=+e.target.value;else if(e.target.matches('[data-tilt]'))tilt=+e.target.value;else if(e.target===select)selected=+select.value;else return;draw();},{signal:events.signal});
  root.addEventListener('click',e=>{const b=e.target.closest('[data-preset]');if(b){[p,q]=b.dataset.preset.split(',').map(Number);selected=-1;}else if(e.target.closest('[data-reset]')){p=2;q=3;tilt=36;selected=-1;}else return;draw();},{signal:events.signal});
  await math.render(root);draw();await queue;root.dataset.ready='true';return {destroy(){disposed=true;events.abort();root.replaceChildren();delete root.dataset.ready;}};
}

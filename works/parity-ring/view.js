import { initial, parity, defects, flip, toggleEdge, propagate, walk } from './model.js';
export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  let state = initial(), disposed = false, queue = Promise.resolve();
  const events = new AbortController();
  const points = Array.from({length:6},(_,i)=>[50+36*Math.cos(-Math.PI/2+i*Math.PI/3),50+36*Math.sin(-Math.PI/2+i*Math.PI/3)]);
  root.classList.add('parity-ring');
  root.innerHTML = `<div class="pr-intro"><span>局所から大域へ · 貼り合わせ</span><p>点を裏返して、すべての接続を満たせますか？</p></div>
  <div class="pr-stage"><svg viewBox="0 0 100 100" aria-hidden="true">${points.map(([x,y],i)=>{const [u,v]=points[(i+1)%6];return `<line data-line="${i}" x1="${x}" y1="${y}" x2="${u}" y2="${v}"/>`;}).join('')}</svg>
  ${points.map(([x,y],i)=>`<button class="pr-node" data-node="${i}" style="left:${x}%;top:${y}%" aria-label="点${i+1}を裏返す"></button>`).join('')}
  ${points.map(([x,y],i)=>{const [u,v]=points[(i+1)%6];return `<button class="pr-edge" data-edge="${i}" style="left:${(x+u)/2}%;top:${(y+v)/2}%" aria-label="接続${i+1}の条件を変える"></button>`;}).join('')}</div>
  <p class="pr-key">点：白／墨の二状態　接続：同じ／逆<br>橙の破線は、いま満たされていない接続。</p>
  <div class="pr-actions"><button data-action="propagate">上の点から順に合わせる</button><button data-action="reset">最初に戻す</button></div>
  <p class="pr-status" role="status"></p>
  <section class="pr-loop"><h4>条件をたどって、一周する</h4><div class="pr-trace">${Array.from({length:7},(_,i)=>`<span data-trace="${i}"></span>${i<6?'<b aria-hidden="true">→</b>':''}`).join('')}</div><p>白から出発。最後の点が白なら、輪を閉じられる。</p></section>
  <div class="pr-formula" data-display="true"></div>
  <details><summary>どうして矛盾が消えない？</summary><p>各接続は、両端が同じなら「同じ」、異なるなら「逆」を要求します。点を裏返すと隣の二本の成否が同時に変わるので、違反の偶奇は変わりません。「逆」の接続自体を一つ変えると、輪を閉じられるかどうかが変わります。</p><p>白を <span data-tex="0"></span>、墨を <span data-tex="1"></span> とし、接続条件を <span data-tex="e_i"></span> と置くと、<span data-tex="x_i\\oplus x_{i+1}=e_i"></span>。添字は一周で戻ります。全条件の排他的論理和を取ると左辺は消えます。</p><p>これは円周上の二値の貼り合わせの模型です。矛盾なしなら全点を一斉に裏返した二つの解があり、矛盾ありなら解はありません。</p></details>`;
  async function draw() {
    if (disposed) return;
    const bad=defects(state), odd=parity(state.edges);
    root.dataset.parity=String(odd); root.dataset.defects=String(bad.filter(Boolean).length);
    state.bits.forEach((v,i)=>{const node=root.querySelector(`[data-node="${i}"]`);node.dataset.bit=String(v);node.setAttribute('aria-pressed',String(Boolean(v)));node.setAttribute('aria-label',`点${i+1}：${v?'墨':'白'}。裏返す`);});
    state.edges.forEach((v,i)=>{const edge=root.querySelector(`[data-edge="${i}"]`);edge.textContent=v?'逆':'同じ';edge.setAttribute('aria-pressed',String(Boolean(v)));edge.setAttribute('aria-label',`接続${i+1}：${v?'逆':'同じ'}、${bad[i]?'違反':'成立'}。条件を変える`);root.querySelector(`[data-line="${i}"]`).dataset.bad=String(bad[i]);});
    walk(state.edges).forEach((v,i)=>{root.querySelector(`[data-trace="${i}"]`).dataset.bit=String(v);});
    root.querySelector('.pr-trace').setAttribute('aria-label',`白から一周すると${odd?'墨':'白'}に戻る`);
    root.querySelector('.pr-status').textContent=bad.some(Boolean)?(odd?'解なし：点を何度裏返しても、違反が残ります。接続の条件を一つ変えてみよう。':'解あり：点の裏返しだけで、すべての条件を満たせます。'):'すべて成立。もう一つの解は、すべての点を裏返した配置です。';
    await math.setTex(root.querySelector('.pr-formula'),`\\bigoplus_{i=1}^{6}e_i=${odd}\\qquad ${odd?'\\text{貼り合わせ不可}':'\\text{貼り合わせ可能}'}`);
  }
  await math.render(root); await draw();
  root.addEventListener('click',e=>{
    const button=e.target.closest('button'); if(!button || !root.contains(button))return;
    queue=queue.then(async()=>{if(disposed)return;
      if(button.hasAttribute('data-node'))state=flip(state,Number(button.dataset.node));
      else if(button.hasAttribute('data-edge'))state=toggleEdge(state,Number(button.dataset.edge));
      else if(button.dataset.action==='propagate')state=propagate(state);
      else if(button.dataset.action==='reset')state=initial();
      await draw();
    }).catch(()=>{root.dataset.ready='error';});
  },{signal:events.signal});
  root.dataset.ready='true';
  return {destroy(){disposed=true;events.abort();root.replaceChildren();delete root.dataset.ready;}};
}

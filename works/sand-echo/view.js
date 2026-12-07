import { initial, unstable, topple, stabilize } from './model.js';
export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events=new AbortController();
  let seed=initial(), board=[...seed], counts=Array(9).fill(0), lost=0, disposed=false, queue=Promise.resolve(), started=false, last=-1;
  root.classList.add('sand-echo');
  root.innerHTML=`<p class="se-intro">砂を置く。崩す場所を選ぶ。違う道順の「余韻」を比べる。</p><div class="se-actions"><button data-action="mode" aria-pressed="false">砂を追加する</button><button data-action="step">一手だけ崩す</button><button data-action="finish">最後まで崩す</button><button data-action="reset">最初に戻す</button></div>
  <p class="se-hint">枠が二重のマスを押すと、上下左右へ一粒ずつ渡します。</p>
  <div class="se-pair"><section><h4>あなたの道順</h4><div class="se-grid" data-grid="live">${Array.from({length:9},(_,i)=>`<button data-cell="${i}"><span data-value="${i}"></span><small data-count="${i}"></small></button>`).join('')}</div><p data-live-summary></p></section><section><h4>別の道順の終点</h4><div class="se-grid se-reference">${Array.from({length:9},(_,i)=>`<div><span data-ref="${i}"></span><small data-ref-count="${i}"></small></div>`).join('')}</div><p>右下の不安定なマスを優先して計算。</p></section></div>
  <p class="se-legend">大きい数：砂の粒数 ／ 下の数：崩した回数<br>青緑の濃さも、崩した回数を表します。内側の線は最後に崩した場所。</p><p class="se-status" role="status"></p><div class="se-equation" data-display="true"></div>
  <details><summary>なぜ道順が違っても一致する？</summary><p>一つのマスに四粒以上あれば崩せます。四粒を取り、上下左右に一粒ずつ渡します。盤の外へ出た砂は戻りません。角では二粒、辺では一粒が流出します。</p><p>崩す操作は足し算として交換できます。ただし、四粒未満のマスを崩してはいけません。この有限の盤では砂が外へ逃げられるので安定化は終わり、合法な順序なら最終配置も各マスの崩壊回数も同じになります。</p><p>粒数を合わせるだけでなく、下に残る回数も比べてください。これはアーベル砂山の「オドメーター」です。砂の追加は崩し始める前だけ可能です。</p></details>`;
  let adding=false;
  async function draw(){
    if(disposed)return;
    const target=stabilize(seed,true), active=unstable(board), done=!active.length;
    root.dataset.stable=String(done);root.dataset.lost=String(lost);root.dataset.mode=adding?'add':'topple';
    const jobs=[];
    for(let i=0;i<9;i++){
      const cell=root.querySelector(`[data-cell="${i}"]`), ref=root.querySelector(`[data-ref="${i}"]`).parentElement;
      cell.dataset.unstable=String(board[i]>=4);cell.style.background=`rgba(50,98,79,${Math.min(.36,counts[i]*.045)})`;ref.style.background=`rgba(50,98,79,${Math.min(.36,target.counts[i]*.045)})`;
      cell.setAttribute('aria-label',`${Math.floor(i/3)+1}行${i%3+1}列：砂${board[i]}粒、崩壊${counts[i]}回${adding?'。一粒追加':board[i]>=4?'。崩す':'。まだ崩せません'}`);
      cell.setAttribute('aria-disabled',String(adding ? seed.reduce((a,b)=>a+b,0)>=100 : board[i]<4));
      cell.dataset.last=String(i===last);
      for(const [selector,tex] of [[`[data-value="${i}"]`,`${board[i]}`],[`[data-count="${i}"]`,`\\text{回数 }${counts[i]}`],[`[data-ref="${i}"]`,`${target.board[i]}`],[`[data-ref-count="${i}"]`,`\\text{回数 }${target.counts[i]}`]])jobs.push(math.setTex(root.querySelector(selector),tex));
    }
    root.querySelector('[data-action="mode"]').disabled=started;
    root.querySelector('[data-action="mode"]').setAttribute('aria-pressed',String(adding));
    root.querySelector('[data-action="step"]').disabled=done||adding;
    root.querySelector('[data-action="finish"]').disabled=done||adding;
    root.querySelector('.se-hint').textContent=adding?(seed.reduce((a,b)=>a+b,0)>=100?'上限の100粒です。「砂を追加する」を解除して崩してみよう。':'好きなマスを押して一粒追加（合計100粒まで）。もう一度「砂を追加する」を押すと崩せます。'):'枠が二重のマスを押すと、上下左右へ一粒ずつ渡します。';
    root.querySelector('[data-live-summary]').textContent=`流出 ${lost} 粒 · 崩壊 ${counts.reduce((a,b)=>a+b,0)} 回`;
    root.querySelector('.se-status').textContent=done?'到着。砂の配置も、各マスの崩壊回数も一致しました。':adding?'初期状態を編集中。右の終点も、いま置いた砂に対応します。':'途中は違っていても大丈夫。押す順番を自分で選んでみよう。';
    jobs.push(math.setTex(root.querySelector('.se-equation'),`${seed.reduce((a,b)=>a+b,0)}=${board.reduce((a,b)=>a+b,0)}+${lost}\\quad\\text{（盤内＋流出）}`));
    await Promise.all(jobs);
  }
  function step(i){const result=topple(board,i);board=result.board;lost+=result.lost;counts[i]++;started=true;last=i;}
  await math.render(root);await draw();
  root.addEventListener('click',e=>{const button=e.target.closest('button');if(!button||!root.contains(button))return;
    queue=queue.then(async()=>{if(disposed)return;
      const action=button.dataset.action;
      if(action==='reset'){seed=initial();board=[...seed];counts=Array(9).fill(0);lost=0;started=false;adding=false;last=-1;}
      else if(action==='mode'&&!started)adding=!adding;
      else if(button.hasAttribute('data-cell')){const i=Number(button.dataset.cell);if(adding){if(seed.reduce((a,b)=>a+b,0)<100){seed[i]++;board=[...seed];}}else if(board[i]>=4)step(i);}
      else if(!adding&&action==='step'&&unstable(board).length)step(unstable(board)[0]);
      else if(!adding&&action==='finish'){const end=stabilize(board);board=end.board;lost+=end.lost;counts=counts.map((n,i)=>n+end.counts[i]);started=true;last=end.history.at(-1)??last;}
      await draw();
    }).catch(()=>{root.dataset.ready='error';});
  },{signal:events.signal});
  root.dataset.ready='true';
  return {destroy(){disposed=true;events.abort();root.replaceChildren();delete root.dataset.ready;}};
}

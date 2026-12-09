import { alphaKey, children, examples, identify, isRedex, redexes, reduce, tex, typeOf, typeTex } from './model.js';

const symbols = { pair: '\\langle\u00a0,\u00a0\\rangle', apply: '\\cdot' };
const messages = ['簡約箇所と残す証明', '使用箇所と束縛を確認', '差し替えの位置', '不要な部品を除去して整列', '簡約完了'];
const finished = messages.length - 1;
const duration = 850;

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController();
  let current = 0;
  let term = identify(examples[0].term);
  let plan = null;
  let phase = 0;
  let timer;
  let playing = false;
  let revision = 0;
  let order = [];
  let comparison = null;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  root.innerHTML = `
    <div data-control-strip>
      <select aria-label="収録例">${examples.map((example, i) => `<option value="${i}">${example.title}</option>`).join('')}</select>
      <button data-reset data-control="quiet">リセット</button>
      <button data-compare data-control="quiet">この順序を保存して比較</button>
    </div>
    <div class="pr-stage" tabindex="0" aria-label="証明の構造"></div>
    <div data-control-strip>
      <button data-step="-1" data-control="quiet">前の段階</button>
      <button data-play data-control="outline">再生 / 停止</button>
      <button data-step="1" data-control="quiet">次の段階</button>
    </div>
    <div class="pr-readout">
      <div class="pr-formula"><span data-expression></span></div>
      <p role="status"></p>
      <p data-comparison></p>
    </div>`;
  const stage = root.querySelector('.pr-stage');

  function tree(node, path = '', bindings = new Map()) {
    const active = Boolean(plan && phase < finished);
    const redex = !active && isRedex(node);
    const binding = node.kind === 'variable' ? bindings.get(node.name) : undefined;
    const highlighted = active && (node.id === plan.redex.id || node.id === plan.kept.id
      || (phase > 0 && plan.uses.includes(node.id)));
    const rename = phase > 0 && phase < 2 && plan?.renames.find(item => item.id === node.id);
    const caption = node.kind === 'lambda' ? '\\lambda ' + tex({ kind: 'variable', name: rename?.name ?? node.name })
      : node.kind === 'project' ? '\\pi_{' + (node.index + 1) + '}'
      : symbols[node.kind] ?? tex(node);
    const scope = node.kind === 'lambda' ? new Map([...bindings, [node.name, node.id]]) : bindings;
    const attribute = `data-node="${node.id}" data-origin="${node.origin}" data-mark="${Boolean(highlighted)}" data-bound="${binding !== undefined}"`;
    const label = `<span data-tex="${caption}"></span>`;
    return `<li data-kind="${node.kind}">${redex ? `<button data-path="${path}" aria-label="簡約 ${path || '全体'}" ${attribute}>${label}</button>` : `<span class="pr-node" ${attribute}>${label}</span>`}
      ${children(node).length ? `<ul>${children(node).map((child, i) => tree(child, path + i, scope)).join('')}</ul>` : ''}</li>`;
  }

  function setMessage(selector, value) {
    const element = root.querySelector(selector);
    if (value !== element.textContent) element.textContent = value;
  }

  async function draw() {
    const here = ++revision;
    const pending = plan && phase < finished;
    const focusPath = document.activeElement?.dataset.path;
    const offset = [stage.scrollLeft, stage.scrollTop];
    const prior = new Map([...stage.querySelectorAll('[data-node]')].map(element =>
      [element.dataset.node, element.getBoundingClientRect()]));
    const display = plan && phase >= 3 ? plan.term : plan && phase === 2 ? plan.preview : term;
    stage.dataset.phase = plan ? phase : 'idle';
    stage.innerHTML = `<ul>${tree(display)}</ul>`;
    stage.scrollTo(...offset);
    if (plan && (phase === 2 || phase === 3) && !reducedMotion.matches) {
      for (const element of stage.querySelectorAll('[data-node]')) {
        const source = [...stage.querySelectorAll('[data-node]')]
          .find(candidate => candidate.dataset.origin === element.dataset.origin && prior.has(candidate.dataset.node));
        const origin = prior.get(element.dataset.node) ?? prior.get(source?.dataset.node) ?? prior.get(String(plan.kept.id));
        if (!origin) continue;
        const position = element.getBoundingClientRect();
        element.animate([
          { transform: `translate(${origin.x - position.x}px, ${origin.y - position.y}px)`, opacity: .6 },
          { transform: 'translate(0, 0)', opacity: 1 }
        ], { duration: 430, easing: 'ease-out' });
      }
    }
    if (focusPath !== undefined) stage.querySelector(`[data-path="${focusPath}"]`)?.focus({ preventScroll: true });
    const type = typeOf(term, examples[current].context);
    const context = Object.entries(examples[current].context).map(([name, value]) => name + ':' + typeTex(value)).join(',');
    root.querySelector('[data-expression]').dataset.tex = context + '\\;\\vdash\\;' + tex(phase === 2 && plan ? term : display) + '\\;:\\;' + typeTex(type);
    const normal = !redexes(term).length;
    setMessage('[role=status]', plan ? messages[phase] + (pending ? '（演出中）' : normal ? '・正規形' : '') : normal ? '正規形' : '輪郭のある部分を選ぶ');
    setMessage('[data-comparison]', comparison
      ? normal && !pending ? `保存 ${comparison.steps} 手 ／ 今回 ${order.length} 手・${comparison.key === JSON.stringify(alphaKey(term)) ? '同じ正規形' : '異なる正規形'}`
        : `保存した経路 ${comparison.order || "簡約なし"}`
      : '');
    root.querySelector('[data-compare]').disabled = Boolean(pending) || !normal;
    root.querySelector('[data-step="-1"]').disabled = !pending || phase === 0;
    root.querySelector('[data-step="1"]').disabled = !pending;
    root.querySelector('[data-play]').disabled = !pending;
    root.querySelector('[data-play]').setAttribute('aria-pressed', String(playing));
    await math.render(root);
    if (here === revision && !events.signal.aborted) root.dataset.revision = here;
  }

  function stop() {
    clearTimeout(timer);
    playing = false;
  }

  function advance(step) {
    if (!plan || phase === finished) return;
    phase = Math.max(0, phase + step);
    if (phase === finished) {
      term = plan.term;
      order.push(plan.path);
      stop();
    }
    void draw();
    if (playing) timer = setTimeout(() => advance(1), duration);
  }

  function reset(keepComparison = false) {
    stop();
    term = identify(examples[current].term);
    order = [];
    plan = null;
    phase = 0;
    if (!keepComparison) comparison = null;
    void draw();
  }

  const options = { signal: events.signal };
  root.addEventListener('change', event => {
    if (!event.target.matches('select')) return;
    current = Number(event.target.value);
    reset();
  }, options);
  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    const data = button.dataset;
    if (data.path !== undefined && (!plan || phase === finished)) {
      plan = { ...reduce(term, data.path), path: data.path };
      phase = 0;
      playing = !reducedMotion.matches;
      if (playing) timer = setTimeout(() => advance(1), duration);
      stage.focus({ preventScroll: true });
      void draw();
    }
    if (data.step) {
      stop();
      advance(Number(data.step));
    }
    if (data.play !== undefined) {
      if (playing) stop();
      else {
        playing = true;
        timer = setTimeout(() => advance(1), duration);
      }
      void draw();
    }
    if (data.reset !== undefined) reset();
    if (data.compare !== undefined) {
      comparison = { order: order.map(path => path || '全体').join(' → '), steps: order.length, key: JSON.stringify(alphaKey(term)) };
      reset(true);
    }
  }, options);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playing) {
      stop();
      void draw();
    }
  }, options);
  await draw();
  root.dataset.ready = 'true';
  return { destroy() { stop(); events.abort(); root.replaceChildren(); } };
}

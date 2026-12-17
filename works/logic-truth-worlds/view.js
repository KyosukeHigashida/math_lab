import { bit, dnf, entailment, evaluate, parse, tex, variables, worlds } from './model.js';

const initial = 'P→Q';
const views = [['tiles', '並べる'], ['venn', 'ベン図'], ['table', '表'], ['tree', '式の木']];
const positions = {
  2: [[14, 76], [74, 48], [26, 48], [50, 49]],
  3: [[13, 79], [50, 79], [75, 37], [68, 62], [25, 37], [32, 62], [50, 27], [50, 49]]
};

const shapes = [
  '<circle cx="12" cy="12" r="10"/>',
  '<path d="M12 1.8 23 21H1Z"/>',
  '<rect x="3" y="3" width="18" height="18"/>',
  '<path d="M12 1Q13 11 23 12Q13 13 12 23Q11 13 1 12Q11 11 12 1Z"/>'
];

function figure(index, value = 1) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" data-bit="${value}" data-variable="${index}">${shapes[index]}</svg>`;
}

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController();
  let count = 2;
  let view = 'tiles';
  let conclusion = parse(initial);
  let part = null;
  let assumptions = [];
  let paint = null;
  let revision = 0;
  root.innerHTML = `
    <div class="tw-bar" data-control-strip>
      <select aria-label="文の数">${[1, 2, 3, 4].map(n => `<option value="${n}" ${n === 2 ? 'selected' : ''}>文 ${n}つ</option>`).join('')}</select>
      ${views.map(([id, label]) => `<button type="button" data-view="${id}" data-control="quiet">${label}</button>`).join('')}
      <button type="button" data-reset data-control="quiet">リセット</button>
    </div>
    <div class="tw-key"></div>
    <div class="tw-stage" tabindex="0" aria-label="文と世界の組み合わせ"></div>
    <div class="tw-readout">
      <div class="tw-formula"><span data-formula data-tex=""></span></div>
      <p role="status"></p>
    </div>
    <div class="tw-bar" data-control-strip>
      <button type="button" data-paint data-control="outline">自分で塗る</button>
      <button type="button" data-previous data-control="quiet">前の部分</button>
      <button type="button" data-next data-control="quiet">次の部分</button>
    </div>
    <details>
      <summary>式と仮定を編集</summary>
      <form><label>結論 <input name="conclusion" value="${initial}" required></label><button data-control="outline">適用</button></form>
      <form><label>仮定 <input name="assumption" placeholder="例  P" required></label><button data-control="outline">追加</button></form>
      <div class="tw-assumptions"></div>
      <div class="tw-symbols" aria-label="式の部品"></div>
    </details>`;
  const stage = root.querySelector('.tw-stage');
  const status = root.querySelector('[role=status]');
  const editor = root.querySelector('[name=conclusion]');
  let input = editor;

  function parts(node, path = '', items = []) {
    node.children.forEach((child, index) => parts(child, path + index, items));
    items.push([path, node]);
    return items;
  }

  function drawTree(node, path = '') {
    return `<li><button type="button" data-part="${path}" aria-pressed="${part === path}"><span data-tex="${tex({ ...node, children: [] })}"></span></button>
      ${node.children.length ? `<ul>${node.children.map((child, i) => drawTree(child, path + i)).join('')}</ul>` : ''}</li>`;
  }

  async function draw() {
    if (events.signal.aborted) return;
    const here = ++revision;
    const focus = document.activeElement;
    const focusedWorld = focus?.dataset.world;
    const focusedPart = focus?.dataset.part;
    const stageScroll = [stage.scrollLeft, stage.scrollTop];
    const nodes = parts(conclusion);
    const expression = nodes.find(([path]) => path === part)?.[1] ?? conclusion;
    const { allowed } = entailment(assumptions, conclusion, count);
    const truth = id => paint ? paint.has(id) : evaluate(expression, id, count);
    const ids = worlds(count);
    const membership = id => variables.slice(0, count).map((_, index) => Number(bit(id, index, count))).join('');
    const label = id => [...membership(id)].map((value, i) => variables[i] + (value === '1' ? 'あり' : 'なし')).join('、')
      + (truth(id) ? '、式に合う' : '、式に合わない') + (!paint && !allowed.includes(id) ? '、仮定で除外' : '');
    const marker = id => `<span class="tw-bits" aria-hidden="true">${[...membership(id)].map((v, i) => figure(i, v)).join('')}</span>`;
    const cell = (id, style = '') => `<button type="button" class="tw-world" data-world="${id}" data-truth="${truth(id)}" data-excluded="${!paint && !allowed.includes(id)}" data-counter="${!paint && allowed.includes(id) && !truth(id)}" aria-label="${label(id)}" ${paint ? `aria-pressed="${truth(id)}"` : ''} ${style}>${marker(id)}</button>`;
    if (view === 'tree') {
      stage.innerHTML = `<div class="tw-tree"><ul>${drawTree(conclusion)}</ul></div><div class="tw-miniworlds">${ids.map(id => cell(id)).join('')}</div>`;
    } else if (view === 'table') {
      stage.innerHTML = `<table><thead><tr>${variables.slice(0, count).map(v => `<th scope="col"><span data-tex="${v}"></span></th>`).join('')}<th scope="col">世界</th></tr></thead><tbody>${ids.map(id => `<tr>${[...membership(id)].map(b => `<td><span data-tex="${b}"></span></td>`).join('')}<td>${cell(id)}</td></tr>`).join('')}</tbody></table>`;
    } else if (view === 'venn') {
      stage.innerHTML = `<div class="tw-venn" data-work-surface="集合の境界と付値の位置">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><circle cx="38" cy="${count === 2 ? 48 : 40}" r="27"/><circle cx="62" cy="${count === 2 ? 48 : 40}" r="27"/>${count === 3 ? '<circle cx="50" cy="63" r="27"/>' : ''}</svg>
        ${ids.map(id => { const [x, y] = positions[count][id]; return cell(id, `style="left:${x}%;top:${y}%"`); }).join('')}
      </div>`;
    } else {
      stage.innerHTML = `<div class="tw-tiles" data-count="${count}">${ids.map(id => cell(id)).join('')}</div>`;
    }
    stage.scrollTo(...stageScroll);
    if (focusedWorld !== undefined) stage.querySelector(`[data-world="${focusedWorld}"]`)?.focus({ preventScroll: true });
    if (focusedPart !== undefined) stage.querySelector(`[data-part="${focusedPart}"]`)?.focus({ preventScroll: true });
    root.querySelectorAll('[data-view]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.view === view));
      button.disabled = button.dataset.view === 'venn' && !positions[count];
    });
    root.querySelector('[data-paint]').textContent = paint ? '式にする' : '自分で塗る';
    root.querySelector('[data-paint]').setAttribute('aria-pressed', String(Boolean(paint)));
    const index = nodes.findIndex(([path]) => path === part);
    root.querySelector('[data-previous]').disabled = Boolean(paint) || index === 0;
    root.querySelector('[data-next]').disabled = Boolean(paint) || index === nodes.length - 1 || index < 0;
    root.querySelector('[data-formula]').dataset.tex = tex(paint ? parse(dnf(paint, count), count) : expression);
    const hits = allowed.filter(truth).length;
    const message = paint ? `${ids.length}通りのうち ${paint.size}通りを選びました`
      : !allowed.length ? 'すべての仮定を満たす世界がありません。'
      : `${assumptions.length ? '仮定に合う' : ''}${allowed.length}通りのうち ${hits}通りが式に合います`;
    if (status.textContent !== message) status.textContent = message;
    const shelf = root.querySelector('.tw-assumptions');
    if (shelf.dataset.length !== String(assumptions.length) || shelf.dataset.dirty === 'true') {
      shelf.dataset.length = assumptions.length;
      shelf.dataset.dirty = 'false';
      shelf.innerHTML = assumptions.map((node, index) => `<button type="button" data-remove="${index}" aria-label="仮定 ${index + 1} を外す"><span data-tex="${tex(node)}"></span> ×</button>`).join('');
    }
    await math.render(root);
    if (here === revision && !events.signal.aborted) root.dataset.revision = here;
  }

  function reset(nextCount = 2) {
    count = nextCount;
    view = 'tiles';
    conclusion = parse(count === 1 ? 'P' : initial, count);
    editor.value = count === 1 ? 'P' : initial;
    root.querySelector('.tw-key').innerHTML = variables.slice(0, count).map((v, i) =>
      `<span>${figure(i)}<span data-tex="${v}"></span></span>`).join('') +
      '<small>塗りつぶした形は、その文が成り立つ印です</small>';
    editor.setCustomValidity('');
    const assumption = root.querySelector('[name=assumption]');
    assumption.value = '';
    assumption.setCustomValidity('');
    root.querySelector('select').value = count;
    assumptions = [];
    paint = null;
    part = null;
    stage.scrollTo(0, 0);
    root.querySelector('.tw-symbols').innerHTML = [...variables.slice(0, count), '¬', '∧', '∨', '→', '↔', '⊤', '⊥', '(', ')'].map(value => `<button type="button" data-insert="${value}"><span data-tex="${value === '(' || value === ')' ? value : tex({ op: value, children: [] })}"></span></button>`).join('');
  }

  const options = { signal: events.signal };
  root.addEventListener('focusin', event => {
    if (event.target.matches('input')) input = event.target;
  }, options);
  root.addEventListener('input', event => event.target.setCustomValidity?.(''), options);
  root.addEventListener('change', event => {
    if (!event.target.matches('select')) return;
    reset(Number(event.target.value));
    void draw();
  }, options);
  root.addEventListener('submit', event => {
    event.preventDefault();
    const field = event.target.querySelector('input');
    try {
      const node = parse(field.value, count);
      if (field === editor) {
        conclusion = node;
        part = null;
      } else {
        assumptions.push(node);
        field.value = '';
      }
      paint = null;
      void draw();
    } catch (error) {
      field.setCustomValidity(error.message);
      field.reportValidity();
    }
  }, options);
  root.addEventListener('click', event => {
    const button = event.target.closest('button[type=button]');
    if (!button) return;
    const data = button.dataset;
    if (data.insert !== undefined) {
      input.setRangeText(data.insert, input.selectionStart, input.selectionEnd, 'end');
      input.setCustomValidity('');
      input.focus();
      return;
    }
    if (data.reset !== undefined) reset();
    if (data.view) view = data.view;
    if (data.remove !== undefined) {
      assumptions.splice(Number(data.remove), 1);
      root.querySelector('.tw-assumptions').dataset.dirty = 'true';
    }
    if (data.paint !== undefined) {
      if (paint) {
        editor.value = dnf(paint, count);
        conclusion = parse(editor.value, count);
        part = null;
        paint = null;
      } else {
        paint = new Set();
      }
    }
    if (data.world !== undefined) {
      if (!paint) paint = new Set();
      const id = Number(data.world);
      if (paint.has(id)) paint.delete(id);
      else paint.add(id);
    }
    if (data.part !== undefined) {
      paint = null;
      part = data.part;
    }
    if (data.previous !== undefined || data.next !== undefined) {
      const nodes = parts(conclusion);
      const index = nodes.findIndex(([path]) => path === part);
      part = nodes[Math.max(0, Math.min(nodes.length - 1, (index < 0 ? nodes.length : index) +
        (data.previous !== undefined ? -1 : 1)))][0];
    }
    void draw();
  }, options);

  reset();
  await draw();
  root.dataset.ready = 'true';
  return { destroy() { events.abort(); root.replaceChildren(); } };
}

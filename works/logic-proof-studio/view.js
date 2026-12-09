import { compose, equal, format, forward, freshen, hole, inspect, labels, parse, place, ports, tasks, validate } from './model.js';

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController();
  let next = 0;
  let cursor = 0;
  let history = [];
  let task = '0';
  let classical = false;
  let selected = '';
  let revision = 0;
  let picked = [];
  let direction = 'back';
  const allocate = () => next++;
  const stamp = formula => `<span data-tex="${format(formula, true)}"></span>`;
  root.innerHTML = `
    <div data-control-strip>
      <select aria-label="課題">${tasks.map((_, i) => `<option value="${i}">課題 ${i + 1}</option>`).join('')}<option value="free">自由制作</option></select>
      <label><input type="checkbox" data-classical> 古典</label>
      <button data-undo data-control="quiet">戻す</button><button data-redo data-control="quiet">やり直す</button>
      <button data-reset data-control="quiet">リセット</button>
    </div>
    <div class="ps-stage" tabindex="0" aria-label="証明の組み木">
      <div class="ps-tree"></div>
    </div>
    <div class="ps-shelf">
      <div class="ps-source" aria-label="接続できる証明"></div>
      <div class="ps-rules" aria-label="推論の部品"></div>
    </div>
    <div data-control-strip>
      <button data-direction data-control="outline">規則で目標を分ける</button>
      <label>補助式 <input data-parameter placeholder="例  A∧B"></label>
    </div>
    <p class="ps-status" role="status"></p>
    <details><summary>自由制作の式</summary><form>
      <label>仮定 <input name="assumptions" placeholder="式を読点で区切る"></label>
      <label>目標 <input name="goal" required value="A→A"></label>
      <button data-control="outline">新しい証明</button>
    </form></details>`;
  const stage = root.querySelector('.ps-stage');
  const tree = root.querySelector('.ps-tree');
  const status = root.querySelector('[role=status]');
  let baseGoal = tasks[0];
  let baseAssumptions = [];

  const active = () => history[cursor];
  const location = () => inspect(active().proof, baseAssumptions).find(item => item.path === selected);
  const parameter = () => {
    const value = root.querySelector('[data-parameter]').value.trim();
    return value ? parse(value) : undefined;
  };
  function sources() {
    const loc = location();
    if (!loc) return [];
    return [
      ...loc.scope.map(item => ({ proof: { formula: item.formula, rule: 'assumption', assumption: item.id, children: [] }, caption: '仮定 ' + (item.id + 1) })),
      ...active().shelf.filter(proof => validate(proof, proof.formula, loc.scope, classical)).map(proof => ({ proof, caption: '作った部品' }))
    ];
  }

  function node(proof, path = '') {
    const attributes = `data-port="${path}" aria-pressed="${selected === path}"`;
    const name = proof.rule ? labels[proof.rule] : '接続口';
    return `<div class="ps-node">
      <button ${attributes} data-hole="${!proof.rule}">${stamp(proof.formula)}<small>${name}</small></button>
      ${proof.children.length ? `<div class="ps-branches">${proof.children.map(({ proof: child, opened }, i) => `
        <div ${opened ? 'class="ps-room"' : ''}>
          ${opened ? `<div class="ps-binding">仮定 ${opened.id + 1} ${stamp(opened.formula)}</div>` : ''}
          ${node(child, path + i)}
        </div>`).join('')}</div>` : ''}
    </div>`;
  }

  function draw(message) {
    const here = ++revision;
    const loc = location();
    const focus = document.activeElement?.dataset;
    const offset = [stage.scrollLeft, stage.scrollTop];
    tree.innerHTML = node(active().proof);
    stage.scrollTo(...offset);
    if (focus?.port !== undefined) tree.querySelector(`[data-port="${focus.port}"]`)?.focus({ preventScroll: true });
    const shelf = root.querySelector('.ps-source');
    const pieces = sources();
    shelf.innerHTML = pieces.map(({ proof, caption }, index) => `<button draggable="true" data-source="${index}" aria-pressed="${picked.includes(index)}" data-fits="${Boolean(loc && !loc.proof.rule && equal(proof.formula, loc.proof.formula))}">${stamp(proof.formula)}<small>${caption}</small></button>`).join('');
    if (focus?.source !== undefined) shelf.querySelector(`[data-source="${focus.source}"]`)?.focus({ preventScroll: true });
    const rules = root.querySelector('.ps-rules');
    if (!rules.children.length) {
      rules.innerHTML = Object.entries(labels).filter(([id]) => id !== 'assumption')
        .map(([id, label]) => `<button draggable="true" data-rule="${id}" data-control="quiet">${label}</button>`).join('');
    }
    rules.querySelector('[data-rule=dne]').disabled = !classical;
    const directionButton = root.querySelector('[data-direction]');
    directionButton.setAttribute('aria-pressed', String(direction === 'forward'));
    directionButton.textContent = direction === 'back' ? '規則で目標を分ける' : '規則で部品を組む';
    root.querySelector('[data-undo]').disabled = cursor === 0;
    root.querySelector('[data-redo]').disabled = cursor === history.length - 1;
    const solved = validate(active().proof, baseGoal, baseAssumptions, classical);
    stage.dataset.solved = solved;
    const text = message ?? (solved ? '証明が完成しました。' : direction === 'back'
      ? '接続口を選び、部品か規則をつなぎます。' : '仮定や部品を順に選び、規則で組みます。');
    if (status.textContent !== text) status.textContent = text;
    return math.render(root).then(() => {
      if (here === revision && !events.signal.aborted) root.dataset.revision = here;
    });
  }

  function reset() {
    selected = '';
    picked = [];
    cursor = 0;
    history = [{ proof: hole(baseGoal), shelf: [] }];
    return draw();
  }

  function update(proof, shelf = active().shelf) {
    if (!validate(proof, baseGoal, baseAssumptions, classical, false)) throw new Error('この部屋には持ち込めない証明です。');
    history.splice(cursor + 1, history.length, { proof, shelf });
    cursor++;
    picked = [];
    if (location()?.proof.rule) {
      const nextHole = inspect(proof, baseAssumptions).find(item => !item.proof.rule);
      if (nextHole) selected = nextHole.path;
    }
    void draw();
  }

  function connect(kind, value, path = selected) {
    const pieces = sources();
    try {
      if (direction === 'forward' && kind === 'source' && path === selected) {
        const index = Number(value);
        if (pieces[index]) picked = [...picked, index];
        void draw();
        return;
      }
      if (direction === 'forward' && kind === 'rule' && path === selected) {
        const selectedSources = picked.map(index => freshen(pieces[index].proof, allocate));
        const built = forward(value, selectedSources, parameter(), classical, allocate);
        if (!validate(built, built.formula, location().scope, classical)) throw new Error('部品の接続を確認してください。');
        update(active().proof, [...active().shelf, built]);
        return;
      }
      const dest = inspect(active().proof, baseAssumptions).find(item => item.path === path);
      if (!dest || dest.proof.rule) throw new Error('空の接続口を選んでください。');
      const replacement = kind === 'rule' ? compose(value, dest.proof.formula, parameter(), classical, allocate)
        : freshen(pieces[Number(value)].proof, allocate);
      selected = path;
      update(place(active().proof, path, replacement));
    } catch (error) {
      picked = [];
      void draw(error.message);
    }
  }

  const options = { signal: events.signal };
  root.addEventListener('dragstart', event => {
    const button = event.target.closest('[draggable=true]');
    if (!button) return;
    const kind = button.dataset.rule ? 'rule' : 'source';
    event.dataTransfer.setData('text/plain', kind + ':' + button.dataset[kind]);
    event.dataTransfer.effectAllowed = 'copy';
    root.dataset.dragKind = kind;
    root.dataset.dragValue = button.dataset[kind];
  }, options);
  function dragTarget(event) {
    const button = event.target.closest('[data-hole=true]');
    const loc = button && inspect(active().proof, baseAssumptions).find(item => item.path === button.dataset.port);
    if (!loc) return null;
    const { dragKind: kind, dragValue: value } = root.dataset;
    try {
      if (kind === 'rule') ports(value, loc.proof.formula, parameter(), classical);
      else if (kind !== 'source' || !validate(sources()[Number(value)]?.proof, loc.proof.formula, loc.scope, classical)) return null;
      return button;
    } catch { return null; }
  }
  root.addEventListener('dragover', event => {
    const button = dragTarget(event);
    root.querySelector('[data-over]')?.removeAttribute('data-over');
    if (button) {
      event.preventDefault();
      button.dataset.over = '';
    }
  }, options);
  root.addEventListener('dragend', () => {
    delete root.dataset.dragKind;
    delete root.dataset.dragValue;
    root.querySelector('[data-over]')?.removeAttribute('data-over');
  }, options);
  root.addEventListener('drop', event => {
    const button = dragTarget(event);
    if (!button) return;
    event.preventDefault();
    const { dragKind: kind, dragValue: value } = root.dataset;
    direction = 'back';
    connect(kind, value, button.dataset.port);
  }, options);
  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    const data = button.dataset;
    if (data.rule) return connect('rule', data.rule);
    if (data.source !== undefined) return connect('source', data.source);
    if (data.port !== undefined) selected = data.port;
    if (data.direction !== undefined) direction = direction === 'back' ? 'forward' : 'back';
    if (data.reset !== undefined) return void reset();
    if (data.undo !== undefined || data.redo !== undefined) {
      cursor += data.undo !== undefined ? -1 : 1;
      selected = inspect(active().proof, baseAssumptions).find(item => !item.proof.rule)?.path ?? '';
    }
    picked = [];
    if (button.type === 'button' || !button.closest('form')) void draw();
  }, options);
  root.addEventListener('change', event => {
    if (event.target.matches('select')) {
      task = event.target.value;
      if (task !== 'free') {
        baseGoal = tasks[Number(task)];
        baseAssumptions = [];
        void reset();
      } else root.querySelector('details').open = true;
    }
    if (event.target.matches('[data-classical]')) {
      classical = event.target.checked;
      if (!validate(active().proof, baseGoal, baseAssumptions, classical, false) || !classical) void reset();
      else void draw();
    }
  }, options);
  root.addEventListener('submit', event => {
    event.preventDefault();
    try {
      const form = new FormData(event.target);
      const goal = parse(form.get('goal'));
      const assumptions = form.get('assumptions').split(/[,、]/).filter(text => text.trim()).map(text => ({ id: allocate(), formula: parse(text) }));
      baseGoal = goal;
      baseAssumptions = assumptions;
      root.querySelector('select').value = 'free';
      void reset();
    } catch (error) { void draw(error.message); }
  }, options);
  await reset();
  root.dataset.ready = 'true';
  return { destroy() { events.abort(); root.replaceChildren(); } };
}

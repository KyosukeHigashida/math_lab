import { operators, field, initial, implication, evaluate, deMorganRules } from './model.js';

const objectName = object => `${object.red ? '赤' : '青'}い${object.circle ? '円' : '四角'}`;
const wrap = (negative, tex) => negative ? `\\neg ${tex}` : tex;
const specimens = [...field].sort((a,b) => Math.floor(a.id/4)-Math.floor(b.id/4)
  || (2*Number(!a.red)+Number(!a.circle))-(2*Number(!b.red)+Number(!b.circle)));
const options = Object.entries(operators).map(([key,item]) =>
  `<option value="${key}">${item.word}</option>`).join('');

function sentence(index) {
  const editable = index === 0;
  const tex = part => `<span data-tex-part="${part}" data-tex></span>`;
  const observed = part => `<button type="button" data-form-part="${part}" aria-pressed="false">${tex(part)}</button>`;
  const word = part => editable
    ? `<button type="button" data-edit="${part}" data-word="${part}"></button>`
    : `<span data-word="${part}"></span>`;
  const operatorSelect = lang => `<select data-operator="${lang}" aria-label="文のつなぎ方">${options}</select>`;
  const connector = (lang, syntacticContent) => `<label class="cx-connector">${syntacticContent}${editable ? operatorSelect(lang) : ''}</label>`;
  return `<div class="cx-statement" data-statement="${index}">
    <div class="cx-line cx-words" data-script="words" aria-label="ことば">
      <span class="cx-punctuation">「</span>
      ${word('left')}
      ${connector('words', '<span data-word="operator"></span>')}
      ${word('right')}
      <span class="cx-punctuation">」</span>
      ${word('whole')}
    </div>
    <div class="cx-line cx-formula" data-script="math" aria-label="論理式">
      ${tex('opening')}
      ${observed('left')}
      ${observed('whole')}
      ${observed('right')}
      ${tex('closing')}
    </div>
    <div class="cx-truth"><span>${index === 0 ? '文全体' : '下の文'}</span><output data-total></output></div>
  </div>`;
}

export async function mount(root, {math=window.SiteMath}={}) {
  await math.ready;
  const events = new AbortController();
  const { signal } = events;
  let rule = { ...initial };
  let part = null;
  let current = 0;
  let experiment = 'combine';
  let observation = 0;
  const rendered = [null, null];
  const scopeOperators = { left:'左の性質', right:'右の性質', whole:'全体' };

  root.innerHTML = `<section class="cx" data-experiment="combine" data-notation-mode="words">
    <fieldset class="cx-experiments">
      <legend class="cx-sr">実験</legend>
      <button type="button" data-mode="combine">組み合わせ</button>
      <button type="button" data-mode="implication">ならば</button>
      <button type="button" data-mode="morgan">二つの言い方</button>
    </fieldset>
    <div class="cx-board" role="group" aria-label="図形を選んで文と見比べる">
      ${specimens.map(object=>`<button type="button" data-object="${object.id}" data-red="${object.red}" data-circle="${object.circle}">
        <i class="cx-shape" aria-hidden="true"></i>
      </button>`).join('')}
    </div>
    <div class="cx-toolbar">
      <label>表示 <select data-notation aria-label="表示"><option value="words">ことば</option><option value="both">式と見比べる</option></select></label>
      <div class="cx-assignment"><span class="cx-assignment-mark" aria-hidden="true"></span><span data-assignment></span></div>
      <button type="button" data-reset>初めから</button>
    </div>
    <div class="cx-reading">
      ${sentence(0)}
      ${sentence(1)}
    </div>
    <div class="cx-inspection" aria-label="部分の観察">
      <div class="cx-inspection-controls">
        <span>部分を見る</span>
        <button type="button" data-probe="left">左</button>
        <button type="button" data-probe="right">右</button>
      </div>
      <div class="cx-inspection-value"><span data-part-context>—</span><output data-part-value></output></div>
    </div>
    <div class="cx-equivalence" data-equivalence></div>
    <details class="cx-key">
      <summary>輪郭と記号の見方</summary>
      <p>外側の線は文に合う図形を囲みます。白い縁があるのが今選んでいる図形です。左右の語を調べると、内側の点線がその語に合う図形を示します。「二つの言い方」では、下の文に合う図形を外側の破線で囲みます。</p>
      <p><span data-tex="R(x)"></span> は図形が赤いこと、<span data-tex="C(x)"></span> は円であること。<span data-tex="\\lor"></span> は「または」で、両方が成り立つ場合も含みます。左右の語を押すと、その条件を否定できます。「である」を押すと文全体を否定できます。</p>
      <p>「両方同じ」では、左右の条件に両方とも合うか、両方とも合わない図形を囲みます。「赤いならば円」と食い違うのは赤い四角です。青い図形の形について、この文は何も求めていません。</p>
    </details>
  </section>`;

  const q = selector => root.querySelector(selector);
  const statements = [...root.querySelectorAll('[data-statement]')];
  const objects = [...root.querySelectorAll('[data-object]')];
  const stage = q('.cx');
  const notation = q('[data-notation]');

  function setText(element, value) {
    if (element.textContent !== value) element.textContent = value;
  }

  function writeSentence(node, value, index) {
    const {left,right,whole,operator} = value;
    const key = `${Number(left)}${Number(right)}${Number(whole)}${operator}`;
    if (rendered[index] === key) return false;
    rendered[index] = key;
    const red = left ? '赤くない' : '赤い';
    const words = {left:red, right:right?'円でない':'円',
      operator:operator==='iff'?'と':operators[operator].word, whole:operator==='iff'?(whole?'が異なる':'が一致'):whole?'ではない':'である'};
    const tex = { left:wrap(left, 'R(x)'), right:wrap(right, 'C(x)'),
      operator:operators[operator].tex, whole:operators[operator].tex,
      opening:whole?'\\neg (':'(', closing:')' };
    for (const element of node.querySelectorAll('[data-word]')) {
      setText(element, words[element.dataset.word]);
    }
    for (const element of node.querySelectorAll('[data-tex-part]')) {
      element.dataset.tex = tex[element.dataset.texPart];
    }
    for (const select of node.querySelectorAll('[data-operator]')) select.value = operator;
    for (const button of node.querySelectorAll('[data-edit]')) {
      const term = button.dataset.edit;
      const subject = term === 'whole' ? '文全体' : term === 'left' ? '赤い条件' : '円の条件';
      button.setAttribute('aria-label', `${subject}の否定を切り替え`);
      button.setAttribute('aria-pressed', String(value[term]));
    }
    for (const button of node.querySelectorAll('[data-form-part]')) {
      button.setAttribute('aria-label', `${index + 1}式目の${scopeOperators[button.dataset.formPart]}を観察`);
    }
    return true;
  }

  function draw() {
    const active = field[current];
    const comparing = experiment === 'morgan';
    const first = comparing ? deMorganRules[0] : rule;
    const second = deMorganRules[1];
    const rules = [first, second];
    const full = object => evaluate(object, first);
    stage.dataset.experiment = experiment;
    stage.dataset.notationMode = notation.value;
    const refreshFirst = writeSentence(statements[0], first, 0);
    const refreshSecond = writeSentence(statements[1], second, 1);
    if (refreshFirst || refreshSecond) void math.render(root);
    for (const button of root.querySelectorAll('[data-mode]')) {
      button.setAttribute('aria-pressed', String(button.dataset.mode === experiment));
    }
    for (const element of statements[0].querySelectorAll('[data-edit],[data-operator]')) element.disabled = comparing;
    for (const el of root.querySelectorAll('[data-word],[data-form-part],[data-tex-part=opening]')) {
      const key = el.dataset.word || el.dataset.formPart || 'opening';
      const role = el.dataset.formPart === 'whole' ? 'operator' : key;
      const negated = rules[Number(el.closest('[data-statement]').dataset.statement)].whole;
      const visible = !['opening','whole'].includes(role) || negated;
      if (notation.value === 'both' && visible) {
        el.dataset.pair = {left:'red',right:'blue',operator:'gold',whole:'green',opening:'green'}[role];
      } else delete el.dataset.pair;
    }
    statements[1].hidden = !comparing;
    for (const [index,node] of statements.entries()) {
      setText(node.querySelector('.cx-truth > span'), comparing ? (index === 0 ? '上の文' : '下の文') : '文全体');
      setText(node.querySelector('[data-total]'), evaluate(active, rules[index]) ? '合う' : '違う');
      node.querySelector('[data-total]').dataset.value = evaluate(active,rules[index]);
      const highlighted = observation === index ? part : null;
      node.dataset.observed = highlighted || '';
      for (const button of node.querySelectorAll('[data-form-part]')) {
        button.setAttribute('aria-pressed', String(button.dataset.formPart === highlighted));
      }
    }
    for (const button of root.querySelectorAll('[data-probe]')) {
      button.setAttribute('aria-pressed', String(button.dataset.probe === part && observation === 0));
      const left = button.dataset.probe === 'left';
      setText(button, left ? '左' : '右');
    }
    for (const button of objects) {
      const object = field[Number(button.dataset.object)];
      const completeValue = full(object);
      const partValue = part !== null && evaluate(object, rules[observation], part);
      Object.assign(button.dataset, {
        match:completeValue, focus:object.id === current, part:partValue,
        compare:comparing && evaluate(object, second)
      });
      button.setAttribute('aria-pressed', String(object.id === current));
      button.setAttribute('aria-label', `${objectName(object)}、${object.id + 1}番。${completeValue ? '文全体に合う' : '文全体に合わない'}`);
    }
    setText(q('[data-assignment]'), objectName(active));
    const chip = q('.cx-assignment-mark');
    chip.style.background = active.red ? 'var(--cx-red)' : 'var(--cx-blue)';
    chip.style.borderRadius = active.circle ? '50%' : '0';
    const component = q('[data-part-context]');
    const result = q('[data-part-value]');
    if (part) {
      const side = part === 'left' ? '左' : '右';
      const scope = `${comparing ? `${observation + 1}文目・` : ''}${side}の条件`;
      setText(component, scope);
      result.setAttribute('aria-label', `${objectName(active)}と${scope}が合うか`);
      setText(result, evaluate(active, rules[observation], part) ? '合う' : '違う');
    } else {
      const cue = active.red ? '赤い図形です' : '赤くない図形です';
      setText(component, experiment === 'implication' ? cue : '左右の条件を比べられます');
      setText(result, '');
      result.removeAttribute('aria-label');
    }
    const equivalence = q('[data-equivalence]');
    equivalence.hidden = !comparing;
    if (comparing) {
      const agree = field.every(object => full(object) === evaluate(object, second));
      setText(equivalence, agree ? 'どの図形でも二つの文は同じ答えになります。' : '二つの文で答えが変わる図形があります。');
    }
  }

  function selectPart(index, next) {
    part = next === 'whole' || (part === next && observation === index) ? null : next;
    observation = index;
  }

  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || !root.contains(button)) return;
    if (button.dataset.object !== undefined) {
      current = Number(button.dataset.object);
    } else if (button.dataset.mode) {
      experiment = button.dataset.mode;
      if (experiment === 'implication') rule = { ...implication };
      part = null;
      observation = 0;
    } else if (button.dataset.edit) {
      rule[button.dataset.edit] = !rule[button.dataset.edit];
      if (experiment === 'implication') experiment = 'combine';
    } else if (button.dataset.formPart) {
      selectPart(Number(button.closest('[data-statement]').dataset.statement), button.dataset.formPart);
    } else if (button.dataset.probe) {
      selectPart(0, button.dataset.probe);
    } else if (button.hasAttribute('data-reset')) {
      rule = { ...initial };
      current = 0;
      experiment = 'combine';
      part = null;
      observation = 0;
    }
    draw();
  }, { signal });

  root.addEventListener('change', event => {
    if (event.target.matches('[data-operator]')) {
      rule.operator = event.target.value;
      if (experiment === 'implication') experiment = 'combine';
    }
    draw();
  }, { signal });

  draw();
  await math.render(root);
  root.dataset.ready = 'true';
  return {destroy() { events.abort(); root.replaceChildren(); }};
}

import { formulaTex, proofNodes } from './derivation.js';

const escape = value => String(value).replace(/[&"'<>]/g, char =>
  ({'&':'&amp;','"':'&quot;',"'":'&#39;','<':'&lt;','>':'&gt;'})[char]);

function picture(type) {
  if (typeof type === 'string') return `<i class="pr-atom" data-shape="${escape(type)}"></i>`;
  const arrow = type.kind === 'arrow';
  const link = arrow ? '<i class="pr-arrow"></i>' : '';
  return `<span class="pr-group" data-kind="${type.kind}">${picture(type.left)}${link}${picture(type.right)}</span>`;
}

// Reserve the larger dimension on each axis for both readings. Every moving
// copy then uses the same anchor even if the reading changes mid-step.
export function formulaShell(tex, item) {
  const math = `<span class="pr-math" data-tex="${escape(tex)}"></span>`;
  if (!item) return math;
  const mark = item.mark ? `<sup>${escape(item.mark)}</sup>` : '';
  return `<span class="pr-reading">${math}<span class="pr-pieces" aria-hidden="true">${picture(item.type)}${mark}</span></span>`;
}

export async function measureMath(root, math, expressions, cache) {
  const missing = [...expressions.keys()].filter(tex => !cache.has(tex));
  if (!missing.length) return;
  const probe = document.createElement('div');
  probe.className = 'pr-measure';
  probe.setAttribute('aria-hidden','true');
  probe.innerHTML = missing.map(tex => formulaShell(tex, expressions.get(tex))).join('');
  root.append(probe);
  try {
    await math.render(probe);
    for (const [i, node] of [...probe.children].entries()) {
      const rect = node.getBoundingClientRect();
      cache.set(missing[i], { html:node.outerHTML, width:Math.ceil(rect.width), height:Math.ceil(rect.height) });
    }
  } finally {
    probe.remove();
  }
}

export function scene(layout, canvas, cache, { include, omit, marks = new Map(), guides = [], copy = null } = {}) {
  const { width,height,cx,cy } = canvas;
  const selected = id => (!include || include.has(id)) && !omit?.has(id);
  const ink = copy ? [`<rect class="pr-copy-paper" x="${copy.left+cx-5}" y="${copy.top+cy-5}"
    width="${copy.right-copy.left+10}" height="${copy.bottom-copy.top+10}"/>`] : [];
  const labels = [];
  const visible = (tex, x, y, attrs = '', classes = '') =>
    `<span class="pr-label ${classes}" style="left:${x+cx}px;top:${y+cy}px" ${attrs}>${cache.get(tex).html}</span>`;
  for (const [id,box] of layout.boxes) {
    if (!selected(id)) continue;
    ink.push(`<rect class="pr-scope" data-boundary="${copy ? '' : box.reference}" data-mark="${marks.get(id) ?? ''}" x="${box.x+cx}" y="${box.y+cy}" width="${box.width}" height="${box.height}"/>`);
    labels.push(visible(box.tex,box.labelX,box.labelY,copy ? '' : `data-declaration="${box.reference}"`,'pr-declaration'));
  }
  for (const [id,line] of layout.lines) {
    if (!selected(id)) continue;
    ink.push(`<line class="pr-inference" ${copy ? '' : `data-rule-line="${id}"`} data-mark="${marks.get(id) ?? ''}"
      x1="${line.left+cx}" x2="${line.right+cx}" y1="${line.y+cy}" y2="${line.y+cy}"/>`);
    labels.push(visible(line.symbol,line.labelX,line.y,copy ? '' : `data-rule-label="${id}"`,'pr-rule-label'));
  }
  for (const [id,item] of layout.nodes) {
    if (!selected(id)) continue;
    const {node} = item;
    const attrs = copy ? '' : `data-node="${id}" data-inference="${node.rule}"
      data-mark="${marks.get(id) ?? ''}" ${node.reference ? `data-reference="${node.reference.id}"` : ''}`;
    labels.push(visible(formulaTex(node),item.x,item.y,attrs,'pr-proposition'));
  }
  for (const {a,b} of guides) {
    ink.push(`<path class="pr-guide" d="M${a.x+cx},${a.y+cy} Q${(a.x+b.x)/2+cx},${Math.min(a.y,b.y)+cy-16} ${b.x+cx},${b.y+cy}"/>`);
  }
  return `<svg class="pr-ink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true">${ink.join('')}</svg>
    ${labels.join('')}`;
}

export function actions(model, layout, canvas) {
  return proofNodes(model.proof).filter(node => node.reducible).map(node => {
    const bar = layout.lines.get(node.id);
    const carry = layout.nodes.get(node.premises[1]?.id);
    const start = bar.left + canvas.cx - Math.max(0,52-(bar.right-bar.left))/2;
    const top = bar.y + canvas.cy + 4;
    const hit = Math.max(52,bar.right-bar.left);
    return `<button type="button" class="pr-redex" data-path="${node.path}"
      style="left:${start}px;top:${top}px;width:${hit}px"
      aria-label="${carry ? '含意の導入と除去をほどく' : '連言の導入と除去をほどく'}"></button>
      ${carry ? `<button type="button" data-carry="${node.path}" class="pr-carry"
        style="left:${carry.x+canvas.cx}px;top:${carry.y+canvas.cy}px;width:${Math.max(44,carry.width+16)}px"
        aria-label="この部分証明を仮定の箱へ運ぶ"></button>`
        : ''}`;
  }).join('');
}

export function movingGroup(layer, layout, canvas, cache, proof, id) {
  const group = document.createElement('div');
  group.className = 'pr-moving';
  group.dataset.copy = id;
  group.setAttribute('aria-hidden','true');
  const include = new Set(proofNodes(proof).map(node=>node.id));
  group.innerHTML = scene(layout,canvas,cache,{include,copy:layout.bounds.get(proof.id)});
  layer.append(group);
  return group;
}

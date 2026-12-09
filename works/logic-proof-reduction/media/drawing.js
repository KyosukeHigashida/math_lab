import { binderTex, formulaTex, proofNodes } from './derivation.js';

const escape = value => String(value).replace(/[&"'<>]/g, char =>
  ({'&':'&amp;','"':'&quot;',"'":'&#39;','<':'&lt;','>':'&gt;'})[char]);

export const formulaShell = tex => `<span class="pr-math" data-tex="${escape(tex)}"></span>`;

export async function measureMath(root, math, expressions, cache) {
  const missing = [...expressions].filter(tex => !cache.has(tex));
  if (!missing.length) return;
  const probe = document.createElement('div');
  probe.className = 'pr-measure';
  probe.setAttribute('aria-hidden','true');
  probe.innerHTML = missing.map(formulaShell).join('');
  root.append(probe);
  try {
    await math.render(probe);
    for (const node of probe.children) {
      const rect = node.getBoundingClientRect();
      cache.set(node.dataset.tex, { html:node.outerHTML, width:Math.ceil(rect.width), height:Math.ceil(rect.height) });
    }
  } finally {
    probe.remove();
  }
}

export function scene(layout, canvas, cache, { include, omit, marks = new Map(), guides = [], copy = false } = {}) {
  const { width,height,cx,cy } = canvas;
  const selected = id => (!include || include.has(id)) && !omit?.has(id);
  const ink = [];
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
    const first = layout.nodes.get(node.premises[0].id);
    const carry = layout.nodes.get(node.premises[1]?.id);
    const start = bar.left + canvas.cx;
    const top = bar.y + canvas.cy - 17;
    const hit = Math.max(52,bar.right-bar.left);
    return `<button type="button" class="pr-redex" data-path="${node.path}"
      style="left:${start}px;top:${top}px;width:${hit}px"
      aria-label="${carry ? '含意の導入と除去をほどく' : '連言の導入と除去をほどく'}"><span aria-hidden="true">⌄</span></button>
      ${carry ? `<button type="button" data-carry="${node.path}" class="pr-carry"
        style="left:${carry.x+canvas.cx}px;top:${carry.y+canvas.cy}px;width:${Math.max(44,carry.width+16)}px"
        aria-label="この部分証明を仮定の箱へ運ぶ"></button>`
        : `<span class="pr-pair-mark" aria-hidden="true" style="left:${first.x+canvas.cx}px;top:${first.y+canvas.cy-12}px"></span>`}`;
  }).join('');
}

export function movingGroup(layer, layout, canvas, cache, proof, id) {
  const group = document.createElement('div');
  group.className = 'pr-moving';
  group.dataset.copy = id;
  group.setAttribute('aria-hidden','true');
  const include = new Set(proofNodes(proof).map(node=>node.id));
  const area = layout.bounds.get(proof.id);
  group.innerHTML = `<div class="pr-copy-paper" style="left:${area.left+canvas.cx-5}px;top:${area.top+canvas.cy-5}px;width:${area.right-area.left+10}px;height:${area.bottom-area.top+10}px"></div>`+
    scene(layout,canvas,cache,{include,copy:true});
  layer.append(group);
  return group;
}

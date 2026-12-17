import { binderTex, formulaTex, ruleLabels } from './derivation.js';

// Coordinates share the baseline of the final conclusion. Subtrees reserve their
// full width, including rule symbols and the boundaries of discharged assumptions.
export function layoutProof(proof, measure) {
  const nodes = new Map();
  const boxes = new Map();
  const bounds = new Map();
  const lines = new Map();
  const gap = 23;
  const row = 82;

  function pack(node) {
    const branches = node.premises.map(pack);
    const formula = measure(formulaTex(node));
    const symbol = ruleLabels[node.rule];
    const label = symbol && measure(symbol);
    const branchWidth = branches.reduce((total, child) => total + child.width, 0) +
      Math.max(0, branches.length-1)*gap;
    const declaration = node.discharge && measure(binderTex(node.discharge));
    const width = Math.max(formula.width + 13, branchWidth, declaration ? declaration.width+22 : 0);
    const reserved = label ? label.width+18 : 0;
    return { node, branches, formula, symbol, label, declaration, branchWidth,
      span: width, width: width + reserved };
  }

  function place(part, left, y) {
    const { node, branches, formula, span, branchWidth, label, declaration } = part;
    const center = left + span/2;
    let start = center - branchWidth/2;
    const children = branches.map(branch => {
      const placed = place(branch,start,y-row);
      start += branch.width+gap;
      return placed;
    });
    const item = { id:node.id, x:center, y, width:formula.width, height:formula.height, node };
    nodes.set(node.id,item);
    let top = y-formula.height/2;
    if (children.length) {
      const minimum = Math.min(center-formula.width/2, ...children.map(child => child.item.x-child.item.width/2));
      const maximum = Math.max(center+formula.width/2, ...children.map(child => child.item.x+child.item.width/2));
      const barY = y - formula.height/2 - 15;
      lines.set(node.id,{ left:minimum-7, right:maximum+7, y:barY,
        symbol:part.symbol, labelX:maximum+14+label.width/2, labelWidth:label.width, labelHeight:label.height });
      top = Math.min(...children.map(child => child.area.top));
      if (declaration) {
        const child = children[0].area;
        const x = Math.min(child.left-6,center-declaration.width/2-9);
        const right = Math.max(child.right+6,center+declaration.width/2+9);
        const box = { x, y:child.top-declaration.height-13, width:right-x,
          height:child.bottom+8-(child.top-declaration.height-13),
          labelX:x+8+declaration.width/2, labelY:child.top-declaration.height/2-8,
          labelWidth:declaration.width,labelHeight:declaration.height,tex:binderTex(node.discharge),
          reference:node.discharge.id };
        boxes.set(node.id,box);
        top = box.y;
      }
    }
    const line = lines.get(node.id);
    const box = boxes.get(node.id);
    const area = {
      left: Math.min(center-formula.width/2, line?.left ?? Infinity, box?.x ?? Infinity,
        ...children.map(child => child.area.left)),
      right: Math.max(center+formula.width/2,line ? line.labelX+line.labelWidth/2 : -Infinity,
        box ? box.x+box.width : -Infinity,...children.map(child => child.area.right)),
      top,bottom:y+formula.height/2
    };
    bounds.set(node.id,area);
    return { item,area };
  }

  const packed = pack(proof);
  const { item,area } = place(packed,0,0);
  return { nodes,boxes,bounds,lines,area,root:item, width:area.right-area.left };
}

export function expressionSet(items) {
  const result = new Map(Object.values(ruleLabels).map(tex => [tex, null]));
  function visit(node) {
    result.set(formulaTex(node), { type:node.type, mark:node.reference?.mark });
    if (node.discharge) result.set(binderTex(node.discharge), node.discharge);
    node.premises.forEach(visit);
  }
  for (const item of items) visit(item.proof);
  return result;
}

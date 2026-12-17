export const colors = ['赤', '青', '黄'];
export const shapes = ['円', '四角', '三角'];
export const columns = 4;
export const rows = 3;
export const initial = [
  { id:'a', color:0, shape:0, size:1, x:0, y:0 },
  { id:'b', color:1, shape:0, size:0, x:2, y:0 },
  { id:'c', color:0, shape:1, size:1, x:1, y:1 },
  { id:'d', color:2, shape:2, size:1, x:3, y:1 },
  { id:'e', color:2, shape:1, size:0, x:0, y:2 },
  { id:'f', color:1, shape:2, size:1, x:2, y:2 },
];

const red = o => o.color === 0;
const circle = o => o.shape === 0;
const square = o => o.shape === 1;
const large = o => o.size === 1;
const left = o => o.x < columns / 2;
const included = o => o.active;
const byId = id => o => o.id === id;

// mathord retains a TeXAtom in SiteMath's SVG output. These atoms identify the
// corresponding phrases without splitting, re-typesetting or duplicating a formula.
const atom = tex => `\\mathord{${tex}}`;
const variable = (key, label, test) => ({ key, label, test, term:'x' });
const named = (key, label, test, term) => ({ key, label, test, term });
const reference = key => ({ key, label:`図形 ${key}`, term:key });
const r = variable('red', '赤い', red);
const c = variable('circle', '円である', circle);
const s = variable('square', '四角である', square);
const b = variable('large', '大きい', large);
const l = variable('left', '左半分にある', left);
const d = variable('included', '範囲に含まれる', included);
const forAll = atom('\\forall x') + '\\,';
const exists = atom('\\exists x') + '\\,';
const redX = atom('R(x)');
const circX = atom('C(x)');
const inclX = atom('D(x)');

export const statements = [
  {
    words: [['a','a'], 'は', ['red','赤い']], reading:'R に定数 a', tex:`${atom('R')}(${atom('a')})`,
    parts:[reference('a'), named('red','赤い',red,'a')], atoms:['red','a'],
    scope:byId('a'), filter:red, how:'some',
  },
  {
    words: [['a','a'], 'は', ['circle','円'], 'だ'], reading:'C に定数 a', tex:`${atom('C')}(${atom('a')})`,
    parts:[reference('a'), named('circle','円である',circle,'a')], atoms:['circle','a'],
    scope:byId('a'), filter:circle, how:'some',
  },
  {
    words: [['red','赤い'], ['circle','円'], ['quantity','がある']], reading:'ある x について R(x) かつ C(x)', tex:`${exists}(${redX}\\land${circX})`,
    parts:[r,c], quantity:'一つでも見つかれば、文に合います。', atoms:['quantity','red','circle'], filter:o=>red(o) && circle(o), how:'some',
  },
  {
    words: [['quantity','すべての'], ['circle','円'], 'は', ['red','赤い']], reading:'すべての x について C(x) ならば R(x)', tex:`${forAll}(${circX}\\to${redX})`,
    parts:[c,r], quantity:'どの円も一つずつ確かめます。', atoms:['quantity','circle','red'], scope:circle, filter:red, how:'all',
  },
  {
    words: [['red','赤い'], ['square','四角'], 'は', ['not','ない']], reading:'ある x について R(x) かつ S(x)、の否定',
    tex:`${atom('\\neg')}\\exists x\\,(${redX}\\land${atom('S(x)')})`,
    parts:[{ key:'not', label:'赤い四角がある', sentence:true },r,s],
    atoms:['not','red','square'], filter:o=>red(o) && square(o), how:'none',
  },
  {
    words: [['large','大きな'], '図形が', ['left','左半分'], ['quantity','にある']], reading:'ある x について B(x) かつ L(x)',
    tex:`${exists}(${atom('B(x)')}\\land${atom('L(x)')})`,
    parts:[b,l], quantity:'一つでも見つかれば、文に合います。', atoms:['quantity','large','left'], filter:o=>large(o) && left(o), how:'some', modes:['size','position'],
  },
  {
    words: [['b','b'], 'は', ['left','左半分'], 'にある'], reading:'L に定数 b', tex:`${atom('L')}(${atom('b')})`,
    parts:[reference('b'), named('left','左半分にある',left,'b')], atoms:['left','b'],
    scope:byId('b'), filter:left, how:'some', modes:['position'],
  },
  {
    words: [['included','置いた図形'], 'は', ['quantity','すべて'], ['red','赤い']], reading:'すべての x について D(x) ならば R(x)',
    tex:`${forAll}(${inclX}\\to${redX})`,
    parts:[d,r], quantity:'置いた図形を一つずつ確かめます。', atoms:['quantity','included','red'], scope:included, filter:red, how:'all', modes:['free'],
  },
  {
    words: [['red','赤い'], ['included','図形'], ['quantity','が置いてある']], reading:'ある x について D(x) かつ R(x)',
    tex:`${exists}(${inclX}\\land${redX})`,
    parts:[d,r], quantity:'一つでも見つかれば、文に合います。', atoms:['quantity','included','red'], scope:included, filter:red, how:'some', modes:['free'],
  },
];

export function visibleStatements(mode) {
  return statements.flatMap((statement, index) =>
    (statement.modes ? statement.modes.includes(mode) : mode !== 'free') ? [index] : []);
}

export function evaluate(world, index) {
  const { how, scope, filter } = statements[index];
  const candidates = scope ? world.filter(scope) : world;
  const matching = candidates.filter(filter);
  const value = how === 'all' ? matching.length === candidates.length
    : how === 'none' ? matching.length === 0 : matching.length > 0;
  const marks = Object.fromEntries(candidates.map(object => [object.id,
    how === 'all' ? (filter(object) ? 'for' : 'against')
      : filter(object) ? (how === 'none' ? 'against' : 'for') : 'checked']));
  return { value, marks };
}

export function inspect(world, index, key, assigned) {
  const statement = statements[index];
  const part = statement.parts.find(candidate => candidate.key === key);
  if (!part) return null;
  if (part.sentence) {
    return { label:part.label, value:!evaluate(world,index).value, scope:'文の否定の内側', object:null };
  }
  const object = world.find(item => item.id === (part.term === 'x' ? assigned : part.term));
  return {
    label:part.label,
    value:object && part.test ? part.test(object) : null,
    scope:part.term === 'x' ? '変数 x の割当て' : `定数 ${part.term} の参照`,
    object,
  };
}

export function validCell({ x, y }) {
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && x < columns && y >= 0 && y < rows;
}

export function edit(world, id, mode, next) {
  const object = world.find(item => item.id === id);
  if (!object) return world;
  if (mode === 'position' && (!next || !validCell(next) || (next.x === object.x && next.y === object.y))) return world;
  const update = mode === 'color' ? {color:(object.color+1)%3}
    : mode === 'shape' ? {shape:(object.shape+1)%3}
    : mode === 'size' ? {size:1-object.size} : mode === 'position' ? next : null;
  if (!update) return world;
  return world.map(item => item === object ? {...item,...update}
    : mode === 'position' && item.x === next.x && item.y === next.y ? {...item,x:object.x,y:object.y} : item);
}

export function newFreeWorld() {
  // D selects the displayed members of a fixed 12-element domain.
  return Array.from({ length:columns*rows }, (_,i) => ({
    id:`slot-${i}`, x:i%columns, y:Math.floor(i/columns), active:[0,5,10].includes(i),
    color:i%3, shape:i%3, size:1,
  }));
}

export function editFree(world, action, value) {
  const target = action === 'add' ? world.find(o => !o.active) : world.find(o => o.id === value && o.active);
  if (!target || !['add','remove'].includes(action)) return world;
  if (action === 'add' && (!Number.isInteger(value) || value < 0 || value >= shapes.length)) return world;
  return world.map(o => o !== target ? o : action === 'add'
    ? {...o,active:true,color:value,shape:value} : {...o,active:false});
}

export const colors = ['赤', '青', '黄'];
export const adjectives = ['赤い', '青い', '黄色い'];
export const initial = [1, 2, 0, 0, 2, 1];
export const cells = ['a', 'b', 'c', 'd', 'e', 'f'];
const ids = [0, 1, 2, 3, 4, 5], circles = ids.slice(0, 3), squares = ids.slice(3);
const pigment = ['R', 'B', 'Y'];
const is = (board, index, color) => board[index] === color;

const word = (text, key) => ({ text, key });
const part = (label, inspect, kind) => ({ label, inspect, kind });
const group = tex => `\\mathord{${tex}}`;
const result = (value, marks) => ({ value, marks });
function clue(segments, tex, check, parts = [], displayTex = tex) {
  return { words: segments.map(s => s.text).join(''), segments, tex, check, parts, displayTex };
}

const atom = (id, color) => {
  const tex = `${pigment[color]}(${cells[id]})`;
  return clue([word(`${cells[id]} は${adjectives[color]}`)], tex,
    board => result(is(board, id, color), [id]), [],
  );
};

function scopeOf(row) {
  return [
    { indices: circles, noun: '円', predicate: 'C' },
    { indices: squares, noun: '四角', predicate: 'S' },
    { indices: ids, noun: '図形', predicate: null },
  ][row];
}

function colorPart(indices, noun, color) {
  return part(`${noun}に対する色の判定`, board => {
    const marks = indices.filter(i => is(board, i, color));
    return { marks, label: `${noun} ${indices.length}個中 ${marks.length}個` };
  });
}

const any = (row, color, size) => {
  const { indices: scope, noun, predicate } = scopeOf(row);
  const indices = size ? scope.filter(i => i < size) : scope;
  const term = `${pigment[color]}(x)`;
  const formula = r => `\\exists x\\,(${predicate ? `${predicate}(x)\\land ` : ''}${r})`;
  return clue([word(adjectives[color], 0), word(`${noun}がある`)], formula(term),
    board => {
      const matches = indices.filter(i => is(board, i, color));
      return result(matches.length > 0, matches.length ? matches : indices);
    }, [colorPart(indices, noun, color)], formula(group(term)));
};

const all = (row, color) => {
  const { indices, noun, predicate } = scopeOf(row);
  const term = `${pigment[color]}(x)`;
  const formula = r => `\\forall x\\,(${predicate}(x)\\to ${r})`;
  return clue([word(`${noun}はすべて`), word(adjectives[color], 0)], formula(term),
    board => {
      const failures = indices.filter(i => !is(board, i, color));
      return result(failures.length === 0, failures.length ? failures : indices);
    }, [colorPart(indices, noun, color)], formula(group(term)));
};

const exactly = (n, row, color) => {
  const { indices, noun, predicate } = scopeOf(row);
  const term = `${pigment[color]}(x)`;
  const formula = r => `\\#\\{x\\mid ${predicate ? `${predicate}(x)\\land ` : ''}${r}\\}=${n}`;
  return clue([word(adjectives[color], 0), word(`${noun}はちょうど${n}個`)], formula(term),
    board => {
      const matches = indices.filter(i => is(board, i, color));
      return result(matches.length === n, matches.length ? matches : indices);
    }, [colorPart(indices, noun, color)], formula(group(term)));
};

const and = (a, b) => combine(a, b, '、かつ ', '\\land', (x, y) => x && y);
const or = (a, b) => combine(a, b, '、または ', '\\lor', (x, y) => x || y);
const implies = (a, b) => combine(a, b, ' ならば ', '\\to', (x, y) => !x || y);
function combine(a, b, join, operator, truth) {
  return clue([word(a.words, 0), word(join), word(b.words, 1)], `(${a.tex})${operator}(${b.tex})`, board => {
    const left = a.check(board), right = b.check(board);
    return result(truth(left.value, right.value), [...left.marks, ...right.marks]);
  }, [part('左の文', a.check), part('右の文', b.check)], `(${group(a.tex)})${operator}(${group(b.tex)})`);
}

const column = (i, j) => i % 3 === j % 3;
const neighbor = (i, j) => Math.floor(i / 3) === Math.floor(j / 3) && j === i + 1;
const relation = (i, j, relates, predicate, position, color) => {
  const left = `${predicate}(${cells[i]},${cells[j]})`, right = `${pigment[color]}(${cells[j]})`;
  return clue([word(`${cells[j]} は `), word(`${cells[i]} ${position === '同じ列' ? 'と' : 'の'}${position}`, 0), word('で'), word(adjectives[color], 1)],
    `${left}\\land ${right}`, board => result(relates(i, j) && is(board, j, color), [i, j]),
    [part(`図形 ${cells[i]} と ${cells[j]}`, () => result(relates(i, j), [i, j])),
      part(`図形 ${cells[j]}`, board => result(is(board, j, color), [j]))], `${group(left)}\\land ${group(right)}`);
};

const linked = (left, right, relation, predicate, together, position) => {
  const sources = board => ids.filter(i => is(board, i, left));
  const targets = board => ids.filter(i => is(board, i, right));
  const formula = r => together
    ? `\\exists y\\,(${pigment[right]}(y)\\land\\forall x\\,(${pigment[left]}(x)\\to ${r}))`
    : `\\forall x\\,(${pigment[left]}(x)\\to\\exists y\\,(${r}\\land ${pigment[right]}(y)))`;
  const words = together
    ? [word(`${adjectives[left]}図形すべてと`), word(position, 0), word(`にある${adjectives[right]}図形を選べる`)]
    : [word(`${adjectives[left]}図形それぞれ${position === '同じ列' ? 'と' : 'の'}`), word(position, 0), word(`に${adjectives[right]}図形がある`)];
  const term = `${predicate}(x,y)`;
  return clue(words, formula(term), board => {
    const from = sources(board), to = targets(board);
    if (together) {
      const witness = to.find(j => from.every(i => relation(i, j)));
      return result(witness !== undefined, witness === undefined ? [...from, ...to] : [...from, witness]);
    }
    const failing = from.filter(i => !to.some(j => relation(i, j)));
    return result(failing.length === 0, failing.length ? failing : [...from, ...to.filter(j => from.some(i => relation(i, j)))]);
  }, [part('色で範囲を定めた組', board => {
    const from = sources(board), to = targets(board);
    const branches = together ? to.map(id => {
      const matches = from.filter(i => relation(i, id));
      return { id, matches, passes: matches.length === from.length };
    }) : from.map(id => {
      const matches = to.filter(j => relation(id, j));
      return { id, matches, passes: matches.length > 0 };
    });
    const pairCount = branches.reduce((total, branch) => total + branch.matches.length, 0);
    return {
      marks: branches.flatMap(({ id, matches }) => matches.length ? [id, ...matches] : []),
      label: `対象の組 ${from.length * to.length}組中 ${pairCount}組`,
      binding: { together, from, to, branches, fromColor: adjectives[left], toColor: adjectives[right] },
    };
  }, 'binding')], formula(group(term)));
};

export const chapters=['属性','結合子','量化','個数','位置関係','入れ子の量化','矛盾と冗長'];
export const levels=[
  [atom(0,0),atom(4,1)],[atom(1,2),atom(3,1),atom(5,0)],[atom(0,2),atom(2,1),atom(4,0)],
  [and(atom(0,0),atom(4,1)),or(atom(2,2),atom(5,2))],
  [implies(atom(1,1),atom(4,0)),atom(1,1),or(atom(2,2),atom(3,2))],
  [or(atom(0,2),atom(2,2)),and(atom(1,0),atom(5,1))],
  [any(0,0),all(1,1),any(0,2)],[all(0,2),any(1,0),any(1,1)],
  [any(2,2),any(0,1),exactly(2,1,2),any(0,0)],
  [exactly(1,0,0),all(1,1),any(2,2),any(0,1)],
  [exactly(2,1,0),exactly(1,2,2),any(0,1)],
  [exactly(1,2,0),exactly(2,2,1),any(1,2)],
  [relation(0,1,neighbor,'N','すぐ右',0),relation(2,5,column,'K','同じ列',2),atom(0,1)],
  [relation(1,4,column,'K','同じ列',0),relation(4,5,neighbor,'N','すぐ右',1),atom(1,2)],
  [relation(3,4,neighbor,'N','すぐ右',2),relation(0,3,column,'K','同じ列',1),all(0,0)],
  [linked(0,1,neighbor,'N',false,'すぐ右'),exactly(2,2,0)],
  [linked(0,2,column,'K',true,'同じ列'),exactly(1,2,0)],
  [linked(1,0,column,'K',false,'同じ列'),any(0,1),any(1,1),exactly(3,2,0)],
  [all(0,0),atom(2,1),any(1,2)],
  [exactly(0,2,2),any(0,2),any(1,0)],
  [all(1,1),any(1,1),any(0,0)],
].map((clues,index)=>({clues,kind:index===18||index===19?'conflict':index===20?'redundant':'build'}));


export const positionNames = ['朱の円 a', '群青の三角 b', '黄土の四角 c', '墨のひし形 d'];
export const positionSlots = ['左上', '右上', '左下', '右下'];
export const positionStart = [1, 0, 2, 3];
export const sourceNames = ['円 a', '円 b', '円 c'];
export const targetNames = ['四角 d', '四角 e', '四角 f'];
export const sieveGoal = [0, 1, 1];

export function swapSlots(state, from, to) {
  const next = [...state];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

export function toggleLink(mask, from, to) {
  return mask ^ (1 << (3 * from + to));
}

export function hasLink(mask, from, to) {
  return (mask & (1 << (3 * from + to))) !== 0;
}

function positionClue(from, to, text, name, test) {
  return clue([word(text)], `${name}(${cells[from]},${cells[to]})`, state => result(
    test(state.indexOf(from), state.indexOf(to)), [from, to],
  ));
}

const placement = [
  positionClue(0, 1, '朱の円は群青の三角より左にある', 'L', (i, j) => i % 2 < j % 2),
  positionClue(2, 1, '黄土の四角は群青の三角の真上にある', 'U', (i, j) => j === i + 2),
];

const incoming = (mask, to) => [0, 1, 2].filter(from => hasLink(mask, from, to));
const outgoing = (mask, from) => [0, 1, 2].filter(to => hasLink(mask, from, to));

const connections = [
  clue([word('どの円からも四角への線が出ている')],
    '\\forall x\\,(C(x)\\to\\exists y\\,(S(y)\\land E(x,y)))', mask => {
      const missing = [0, 1, 2].filter(from => !outgoing(mask, from).length);
      return result(missing.length === 0, missing.length ? missing : [0, 1, 2]);
    }),
  clue([word('どの四角にも線がちょうど一本入る')],
    '\\forall y\\,(S(y)\\to\\#\\{x\\mid E(x,y)\\}=1)', mask => {
      const failing = [0, 1, 2].filter(to => incoming(mask, to).length !== 1).map(to => to + 3);
      return result(failing.length === 0, failing.length ? failing : [3, 4, 5]);
    }),
  clue([word('円 a と四角 f の間には線がない')], '\\neg E(a,f)',
    mask => result(!hasLink(mask, 0, 2), [0, 5])),
];

const sameColor = (i, j) => clue([word(`${cells[i]} と ${cells[j]} は同じ色`)], `H(${cells[i]},${cells[j]})`,
  state => result(state[i] === state[j], [i, j]));

export const puzzles = [
  ...levels.map(item => ({ ...item, scene: item.kind === 'build' ? 'color' : 'atlas' })),
  { scene: 'color', kind: 'build', label: '六つの色面をそろえる',
    clues: [sameColor(0, 4), exactly(1, 0, 2), any(1, 1)] },
  { scene: 'position', kind: 'build', label: '四つの場所に置く', clues: placement },
  { scene: 'connection', kind: 'build', label: '円と四角を結ぶ', clues: connections },
  { scene: 'atlas', kind: 'sieve', label: '見本だけを残す',
    clues: [atom(0, 0), sameColor(1, 2), atom(1, 1), any(2, 1, 3)] },
];

export function worldId(board) {
  return board.reduce((code, color, i) => code + color * 3 ** i, 0);
}

export function decodeWorld(id, size = 6) {
  return Array.from({ length: size }, (_, i) => Math.floor(id / 3 ** i) % 3);
}

export function* worlds(size = 6) {
  for (let code = 0; code < 3 ** size; code++) yield decodeWorld(code, size);
}

function* placements(tokens) {
  if (!tokens.length) yield [];
  else for (const token of tokens) {
    for (const rest of placements(tokens.filter(t => t !== token))) yield [token, ...rest];
  }
}

export function* domain(scene, kind) {
  if (scene === 'position') yield* placements([0, 1, 2, 3]);
  else if (scene === 'connection') for (let mask = 0; mask < 2 ** 9; mask++) yield mask;
  else yield* worlds(kind === 'sieve' ? 3 : 6);
}

export function judgeWorld(level, state) {
  return puzzles[level].clues.every(item => item.check(state).value);
}

export function solutions(level, exclude = []) {
  const { clues, scene, kind } = puzzles[level];
  return [...domain(scene, kind)].filter(state => clues.every((item, i) => exclude.includes(i) || item.check(state).value));
}

export function candidateIds(level, active) {
  const { clues, kind } = puzzles[level];
  const selected = active.map(i => clues[i]);
  return [...worlds(kind === 'sieve' ? 3 : 6)].flatMap((board, id) =>
    selected.every(item => item.check(board).value) ? [id] : []);
}

export function analyze(level, selected) {
  const { kind } = puzzles[level];
  if (kind === 'conflict') {
    return candidateIds(level, selected).length === 0 &&
      selected.every(drop => candidateIds(level, selected.filter(index => index !== drop)).length > 0);
  }
  if (kind === 'redundant') {
    return selected.length === 1 && solutions(level).length === solutions(level, selected).length;
  }
  if (kind === 'sieve') {
    const ids = candidateIds(level, selected);
    return ids.length === 1 && ids[0] === worldId(sieveGoal);
  }
  return false;
}

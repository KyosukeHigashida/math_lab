export const colors = ['赤', '青', '黄'];
export const shapes = ['円', '四角', '三角'];
export const initial = [
  { id:'a', color:0, shape:0, size:1, x:0, y:0 },
  { id:'b', color:1, shape:0, size:0, x:2, y:0 },
  { id:'c', color:0, shape:1, size:1, x:1, y:1 },
  { id:'d', color:2, shape:2, size:1, x:3, y:1 },
  { id:'e', color:2, shape:1, size:0, x:0, y:2 },
  { id:'f', color:1, shape:2, size:1, x:2, y:2 },
];
const red = object => object.color === 0;
const circle = object => object.shape === 0;
const square = object => object.shape === 1;
export const statements = [
  { words:'a は赤い', tex:'R(a)', part:['赤い','R'], filter: object=>object.id==='a' && red(object), scope:object=>object.id==='a', how:'some' },
  { words:'a は円だ', tex:'C(a)', part:['円','C'], filter: object=>object.id==='a' && circle(object), scope:object=>object.id==='a', how:'some' },
  { words:'赤い円がある', tex:'\\exists x\\,(R(x)\\land C(x))', part:['赤く、円である','R(x)\\land C(x)'], filter:object=>red(object)&&circle(object), how:'some' },
  { words:'すべての円は赤い', tex:'\\forall x\\,(C(x)\\to R(x))', part:['円ならば赤い','C(x)\\to R(x)'], scope:circle, filter:red, how:'all' },
  { words:'赤い四角はない', tex:'\\neg\\exists x\\,(R(x)\\land S(x))', part:['赤い四角がある','\\exists x\\,(R(x)\\land S(x))'], filter:object=>red(object)&&square(object), how:'none' },
  { words:'大きな図形が左半分にある', tex:'\\exists x\\,(B(x)\\land L(x))', part:['大きく、左半分にある','B(x)\\land L(x)'], filter:object=>object.size===1 && object.x<2, how:'some', detail:true },
];
export function evaluate(world, index, part = false) {
  const { how, scope, filter } = statements[index];
  const candidates = scope ? world.filter(scope) : world;
  const matching = candidates.filter(filter);
  const contrary = candidates.filter(object=>!filter(object));
  if (part && how==='all') {
    const bad = world.filter(object=>circle(object)&&!red(object));
    return { value:null, marks:Object.fromEntries(world.map(object=>[object.id,bad.includes(object)?'against':'for'])) };
  }
  const value = how==='all' ? contrary.length===0 : how==='none' && !part ? matching.length===0 : matching.length>0;
  const marks = Object.fromEntries(candidates.map(object=>[object.id,
    how==='all' ? (filter(object)?'for':'against') : filter(object)?(how==='none'&&!part?'against':'for'):'checked']));
  return { value,marks };
}
export function edit(world,id,mode,next) {
  const object=world.find(item=>item.id===id);
  if (!object) return world;
  const update = mode==='color' ? {color:(object.color+1)%3} :
    mode==='shape' ? {shape:(object.shape+1)%3} :
    mode==='size' ? {size:1-object.size} : next;
  return world.map(item=>item===object ? {...item,...update} :
    mode==='position' && item.x===next.x && item.y===next.y ? {...item,x:object.x,y:object.y} : item);
}

export const columns = 6;
export const rows = 4;
export const fullBounds = Object.freeze({left:0, top:0, right:columns, bottom:rows});
export const initial = Array.from({length:columns*rows},(_,id)=>({id,red:id!==14,included:true}));

// The plus and minus markers divide the original sentence into its selectable
// scope and predicate. The natural-language scope can surround the predicate.
export const sentences = [
  { words:['すべて','赤い',''], limited:['範囲の中はすべて','赤い',''], symbol:'\\forall x', body:'R(x)', all:true, red:true },
  { words:['','赤い','ものがある'], limited:['範囲の中に','赤い','ものがある'], symbol:'\\exists x', body:'R(x)', all:false, red:true },
  { words:['','赤くない','ものがある'], limited:['範囲の中に','赤くない','ものがある'], symbol:'\\exists x', body:'\\neg R(x)', all:false, red:false },
  { words:['すべてが','赤い','わけではない'], limited:['範囲の中がすべて','赤い','わけではない'], symbol:'\\neg\\forall x', body:'R(x)', all:true, red:true, negate:true },
];

export function moveCorner(bounds,corner,x,y) {
  const clamp = (value,min,max) => Math.max(min,Math.min(max,Math.round(value)));
  if (corner==='start') {
    return {...bounds,left:clamp(x,0,bounds.right),top:clamp(y,0,bounds.bottom)};
  }
  return {...bounds,right:clamp(x,bounds.left,columns),bottom:clamp(y,bounds.top,rows)};
}

// Row and column indices refer to whole cells, with the far edges excluded.
export function inBounds(id,{left,top,right,bottom}) {
  const column=id%columns,row=Math.floor(id/columns);
  return left<=column&&column<right&&top<=row&&row<bottom;
}

export function evaluate(objects,index,limited,bounds=null) {
  const statement=sentences[index];
  const domain=objects.filter(object=>!limited||(bounds?inBounds(object.id,bounds):object.included));
  const matching=domain.filter(object=>object.red===statement.red);
  const failing=domain.filter(object=>object.red!==statement.red);
  const result=statement.all?failing.length===0:matching.length!==0;
  const value=Boolean(statement.negate)!==result;
  const focus=statement.all?failing[0]:matching[0];
  return {
    value,domain,matching,failing,focus,
    mark:focus?(statement.all&&!statement.negate?'反例':'証人'):'',
  };
}

export function searchOrder({domain,focus}) {
  const last=focus?domain.indexOf(focus):domain.length-1;
  return domain.slice(0,last+1);
}

export function formula(index,limited) {
  const {symbol,body,all}=sentences[index];
  return limited?`{${symbol}}\\,({D(x)${all?'\\to':'\\land'}}{${body}})`:`{${symbol}}\\,{${body}}`;
}

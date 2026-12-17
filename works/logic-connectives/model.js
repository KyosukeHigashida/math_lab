export const operators = {
  and:{word:'かつ',tex:'\\land'}, or:{word:'または',tex:'\\lor'},
  implies:{word:'ならば',tex:'\\to'}, iff:{word:'両方同じ',tex:'\\leftrightarrow'},
};
export const field = [
  {id:0,red:true,circle:true}, {id:1,red:false,circle:false}, {id:2,red:true,circle:false},
  {id:3,red:false,circle:true}, {id:4,red:true,circle:false}, {id:5,red:true,circle:true},
  {id:6,red:false,circle:true}, {id:7,red:false,circle:false}, {id:8,red:true,circle:true},
  {id:9,red:true,circle:false}, {id:10,red:false,circle:true}, {id:11,red:false,circle:false},
];
export const initial={operator:'and',left:false,right:false,whole:false};
export const implication = { ...initial, operator:'implies' };
export function evaluate(object, rule, part='whole') {
  const left=object.red!==rule.left, right=object.circle!==rule.right;
  if(part==='left') return left;
  if(part==='right') return right;
  const result={and:left&&right,or:left||right,implies:!left||right,iff:left===right}[rule.operator];
  return result!==rule.whole;
}
export const deMorganRules = [
  { ...initial, whole:true }, { operator:'or', left:true, right:true, whole:false },
];

export const initial = Array.from({length:24},(_,id)=>({ id, red:id!==14, included:true }));
export const sentences = [
  { words:'すべて赤い', limited:'範囲の中はすべて赤い', symbol:'\\forall x', body:'R(x)', all:true, red:true },
  { words:'赤いものがある', limited:'範囲の中に赤いものがある', symbol:'\\exists x', body:'R(x)', all:false, red:true },
  { words:'赤くないものがある', limited:'範囲の中に赤くないものがある', symbol:'\\exists x', body:'\\neg R(x)', all:false, red:false },
  { words:'すべてが赤いわけではない', limited:'範囲の中はすべてが赤いわけではない', symbol:'\\neg\\forall x', body:'R(x)', all:true, red:true, negate:true },
];
export function evaluate(objects,index,limited) {
  const statement=sentences[index];
  const domain=objects.filter(object=>!limited||object.included);
  const matching=domain.filter(object=>object.red===statement.red);
  const failing=domain.filter(object=>object.red!==statement.red);
  const result=statement.all?failing.length===0:matching.length!==0;
  const value=Boolean(statement.negate)!==result;
  const focus=statement.all?failing[0]:matching[0];
  return {value,domain,matching,failing,focus,
    mark:focus?(statement.all&&!statement.negate?'counter':'witness'):'',
    note:domain.length===0?'範囲の中に一枚もありません。'
      :focus ? (focus.red?'赤い一枚が見つかりました。':'青い一枚が見つかりました。')
      :statement.all?'調べたものはすべて赤です。'
      :statement.red?'赤いものはありません。':'赤くないものはありません。'};
}
export function formula(index,limited) {
  const {symbol,body,all}=sentences[index];
  return limited?`${symbol}\\,(D(x)${all?'\\to':'\\land'} ${body})`:`${symbol}\\,${body}`;
}

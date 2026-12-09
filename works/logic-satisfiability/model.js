export const colors=['赤','青','黄'];
export const initial=[1,2,0,0,2,1];
export const cells=['a','b','c','d','e','f'];
const ids=[0,1,2,3,4,5], circles=ids.slice(0,3), squares=ids.slice(3);
const pigment=['R','B','Y'];
const is=(board,index,color)=>board[index]===color;
const clue=(words,tex,part,expression,check)=>({words,tex,part,expression,check});
const atom=(id,color)=>clue(`${cells[id]} は${colors[color]}`,`${pigment[color]}(${cells[id]})`,
  `${colors[color]}い`,pigment[color], board=>({value:is(board,id,color),marks:[id]}));
const any=(row,color)=>{
  const scope=row===0?circles:row===1?squares:ids, noun=row===0?'円':row===1?'四角':'図形';
  const pred=row===0?'C':row===1?'S':null, body=pred?`${pred}(x)\\land ${pigment[color]}(x)`:`${pigment[color]}(x)`;
  return clue(`${colors[color]}い${noun}がある`,`\\exists x\\,(${body})`,`${colors[color]}い${noun}`,body,board=>{
    const matches=scope.filter(i=>is(board,i,color));return {value:matches.length>0,marks:matches.length?matches:scope};
  });
};
const all=(row,color)=>{
  const scope=row===0?circles:squares,pred=row===0?'C':'S',noun=row===0?'円':'四角';
  const body=`${pred}(x)\\to ${pigment[color]}(x)`;
  return clue(`${noun}はすべて${colors[color]}`,`\\forall x\\,(${body})`,`${noun}なら${colors[color]}`,body,board=>{
    const failures=scope.filter(i=>!is(board,i,color));return {value:failures.length===0,marks:failures.length?failures:scope};
  });
};
const exactly=(n,row,color)=>{
  const scope=row===0?circles:row===1?squares:ids, pred=row===0?'C':row===1?'S':null;
  const body=pred?`${pred}(x)\\land ${pigment[color]}(x)`:`${pigment[color]}(x)`;
  const noun=row===0?'円':row===1?'四角':'図形';
  return clue(`${colors[color]}い${noun}はちょうど${n}個`,`\\#\\{x\\mid ${body}\\}=${n}`,`${colors[color]}い${noun}`,body,board=>{
    const matches=scope.filter(i=>is(board,i,color));return {value:matches.length===n,marks:matches.length?matches:scope};
  });
};
const and=(a,b)=>combine(a,b,'かつ','\\land',(x,y)=>x&&y);
const or=(a,b)=>combine(a,b,'または','\\lor',(x,y)=>x||y);
const implies=(a,b)=>combine(a,b,'ならば','\\to',(x,y)=>!x||y);
function combine(a,b,join,operator,truth){
  return clue(`${a.words} ${join} ${b.words}`,`(${a.tex})${operator}(${b.tex})`,a.words,a.tex,(board,part)=>{
    const left=a.check(board),right=b.check(board),value=truth(left.value,right.value);
    return {value,marks:part?left.marks:[...left.marks,...right.marks]};
  });
}
const column=(i,j)=>i%3===j%3;
const neighbor=(i,j)=>Math.floor(i/3)===Math.floor(j/3)&&j===i+1;
const relation=(i,j,relation,predicate,word,color)=>clue(
  `${cells[j]} は ${cells[i]} の${word}で${colors[color]}`,
  `${predicate}(${cells[i]},${cells[j]})\\land ${pigment[color]}(${cells[j]})`,
  `${cells[i]} との位置関係`,`${predicate}(${cells[i]},${cells[j]})`,
  board=>({value:relation(i,j)&&is(board,j,color),marks:[i,j]}));
const linked=(left,right,relation,predicate,together,word)=>{
  const guard=`R(x)\\to\\exists y\\,( ${predicate}(x,y)\\land ${pigment[right]}(y))`.replace('R(x)',`${pigment[left]}(x)`);
  const tail=`\\forall x\\,(${pigment[left]}(x)\\to ${predicate}(x,y))`;
  return clue(together?`すべての${colors[left]}に対して${word}にいる同じ${colors[right]}がある`:
    `${colors[left]}い図形それぞれの${word}に${colors[right]}がある`,
  together?`\\exists y\\,(${pigment[right]}(y)\\land ${tail})`:`\\forall x\\,(${guard})`,
  together?'各図形と同じ相手を照合':'それぞれの相手を探す',together?tail:guard,board=>{
    const sources=ids.filter(i=>is(board,i,left)), targets=ids.filter(i=>is(board,i,right));
    if(together){
      const witness=targets.find(j=>sources.every(i=>relation(i,j)));
      return {value:witness!==undefined,marks:witness===undefined?[...sources,...targets]:[...sources,witness]};
    }
    const failing=sources.filter(i=>!targets.some(j=>relation(i,j)));
    return {value:failing.length===0,marks:failing.length?failing:[...sources,...targets.filter(j=>sources.some(i=>relation(i,j)))]};
  });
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

export function* worlds(){
  for(let code=0;code<3**cells.length;code++){
    yield ids.map(i=>Math.floor(code/3**i)%3);
  }
}
export function solutions(level,exclude=[]){
  const question=levels[level];
  return [...worlds()].filter(board=>question.clues.every((item,index)=>exclude.includes(index)||item.check(board).value));
}
export function analyze(level,selected){
  const question=levels[level], chosen=question.clues.filter((_,index)=>selected.includes(index));
  const matching=[...worlds()].filter(board=>chosen.every(item=>item.check(board).value));
  if (question.kind==='conflict') return matching.length===0&&chosen.every(drop=>[...worlds()].some(board=>chosen.every(item=>item===drop||item.check(board).value)));
  if (question.kind==='redundant') {
    return selected.length===1&&solutions(level).length===solutions(level,selected).length;
  }
  return false;
}

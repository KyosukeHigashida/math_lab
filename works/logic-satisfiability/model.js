export const colors=['赤','青','黄'];
export const initial=[1,2,0,0,2,1];
export const cells=['a','b','c','d','e','f'];
const ids=[0,1,2,3,4,5], circles=ids.slice(0,3), squares=ids.slice(3);
const pigment=['R','B','Y'];
const is=(board,index,color)=>board[index]===color;
export const places=['左上','上の中央','右上','左下','下の中央','右下'];
// Parts are keyed by their meaning. Each reading has its own order.
function clue(parts,wordOrder,mathOrder,check) {
  const read=(order,side)=>order.map(k=>typeof k==='number'?parts[k][side]:k).join('');
  return {parts,wordOrder,mathOrder,words:read(wordOrder,0),tex:read(mathOrder,1),check};
}
const atom=(id,color)=>clue([[places[id],cells[id]],[colors[color],pigment[color]]],
  [0,'は',1],[1,'(',0,')'],board=>({value:is(board,id,color),marks:[id]}));
const adjective=color=>['赤い','青い','黄色い'][color];
const any=(row,color)=>{
  const scope=row===0?circles:row===1?squares:ids, noun=row===0?'円':row===1?'四角':'図形';
  const pred=row===0?'C':row===1?'S':null, body=pred?`${pred}(x)\\land ${pigment[color]}(x)`:`${pigment[color]}(x)`;
  return clue([[`${adjective(color)}${noun}`,body],['がある','\\exists x']],
    [0,1],[1,'\\,(',0,')'],board=>{
    const matches=scope.filter(i=>is(board,i,color));return {value:matches.length>0,marks:matches.length?matches:scope};
  });
};
const all=(row,color)=>{
  const scope=row===0?circles:squares,pred=row===0?'C':'S',noun=row===0?'円':'四角';
  return clue([[noun,`${pred}(x)`],['すべて','\\forall x'],[colors[color],`${pigment[color]}(x)`]],
    [0,'は',1,2],[1,'\\,(',0,'\\to ',2,')'],board=>{
    const failures=scope.filter(i=>!is(board,i,color));return {value:failures.length===0,marks:failures.length?failures:scope};
  });
};
const exactly=(n,row,color)=>{
  const scope=row===0?circles:row===1?squares:ids, pred=row===0?'C':row===1?'S':null;
  const body=pred?`${pred}(x)\\land ${pigment[color]}(x)`:`${pigment[color]}(x)`;
  const noun=row===0?'円':row===1?'四角':'図形';
  return clue([[`${adjective(color)}${noun}`,body],[`ちょうど${n}個`,`=${n}`]],
    [0,'は',1],['\\#\\{x\\mid ',0,'\\}',1],board=>{
    const matches=scope.filter(i=>is(board,i,color));return {value:matches.length===n,marks:matches.length?matches:scope};
  });
};
const and=(a,b)=>combine(a,b,'かつ','\\land',(x,y)=>x&&y);
const or=(a,b)=>combine(a,b,'または','\\lor',(x,y)=>x||y);
const implies=(a,b)=>combine(a,b,'ならば','\\to',(x,y)=>!x||y);
function combine(a,b,join,operator,truth){
  return clue([[a.words,a.tex],[join,operator],[b.words,b.tex]],
    [0,' ',1,' ',2],['(',0,')',1,'(',2,')'],(board,part)=>{
      const left=a.check(board),right=b.check(board),value=truth(left.value,right.value);
      const marks=part===0?left.marks:part===2?right.marks:[...left.marks,...right.marks];
      return {value,marks};
    });
}
const column=(i,j)=>i%3===j%3;
const neighbor=(i,j)=>Math.floor(i/3)===Math.floor(j/3)&&j===i+1;
const relation=(i,j,relation,predicate,word,color)=>clue(
  [[`${places[j]}は${places[i]}${word==='同じ列'?'と':'の'}${word}`,`${predicate}(${cells[i]},${cells[j]})`],
   [colors[color],`${pigment[color]}(${cells[j]})`]],
  [0,'で',1],[0,'\\land ',1],
  (board,part)=>({value:relation(i,j)&&is(board,j,color),marks:part===1?[j]:[i,j]}));
const linked=(left,right,relation,predicate,together,word)=>{
  const tail=`\\forall x\\,(${pigment[left]}(x)\\to ${predicate}(x,y))`;
  const each=[[`どの${colors[left]}も`,`\\forall x\\, (${pigment[left]}(x)\\to`],
    [`${word}に`,`${predicate}(x,y)`],[`${colors[right]}がある`,`${pigment[right]}(y)`]];
  const shared=[[`どの${colors[left]}とも${word}の`,tail],
    [`${colors[right]}が一つはある`,`\\exists y\\,(${pigment[right]}(y)`]];
  return clue(together?shared:each,together?[0,1]:[0,1,2],together?[1,'\\land ',0,')']:[0,'\\exists y\\,(',1,'\\land ',2,'))'],board=>{
    const sources=ids.filter(i=>is(board,i,left)), targets=ids.filter(i=>is(board,i,right));
    if(together){
      const witness=targets.find(j=>sources.every(i=>relation(i,j)));
      return {value:witness!==undefined,marks:witness===undefined?[...sources,...targets]:[...sources,witness]};
    }
    const failing=sources.filter(i=>!targets.some(j=>relation(i,j)));
    return {value:failing.length===0,marks:failing.length?failing:[...sources,...targets.filter(j=>sources.some(i=>relation(i,j)))]};
  });
};

export const chapters=['場所と色','文をつなぐ','すべてと、ある','いくつある？','となりと列','相手を探す','条件を見直す'];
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

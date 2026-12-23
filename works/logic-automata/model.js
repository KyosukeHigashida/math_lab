// Logical and hydraulic models. No DOM access.
// "Water" is a switch-level model: a branch carries water only when its slide
// uncovers it. No truth table is consulted to choose a path.
export const bit=v=>v?1:0;
export const N=(a,b)=>bit(!(a&&b));
export const bool=(g,a,b)=>g==='AND'?bit(a&&b):g==='OR'?bit(a||b):g==='NOT'?bit(!a):N(a,b);
export const pathSpecs=g=>g==='AND'?[[{key:'A',nc:false},{key:'B',nc:false}]]:g==='OR'?[[{key:'A',nc:false}],[{key:'B',nc:false}]]:g==='NOT'?[[{key:'A',nc:true}]]:[[{key:'A',nc:true}],[{key:'B',nc:true}]];
export function contacts(g,a,b){let paths=pathSpecs(g).map(p=>p.map(s=>({...s,on:s.nc?!({A:a,B:b}[s.key]):!!({A:a,B:b}[s.key])})));return {paths,out:bit(paths.some(p=>p.every(s=>s.on)))}}
export function physicalModel(g,a,b){
 const base=contacts(g,a,b),out=base.out;
 const paths=base.paths.map(row=>{
   const complete=row.every(s=>s.on);
   const segments=Array.from({length:row.length+1},(_,j)=>{
     const supply=row.slice(0,j).every(s=>s.on);
     const outlet=row.slice(j).every(s=>s.on);
     return {supply,outlet,wet:supply||Boolean(out&&outlet),flow:complete,drive:supply};
   });
   return {complete,segments,valves:row.map((s,j)=>({...s,input:s.key==='A'?a:b,wet:s.on&&(segments[j].wet||segments[j+1].wet),flow:s.on&&complete,drive:segments[j].drive}))};
 });
 return {out,paths};
}
export const graphs={
 'NOT':{input:['A'],nodes:[['n1','A','A']],outputs:[['Y','n1']],formula:'¬A = N(A,A)'},
 'AND':{input:['A','B'],nodes:[['n1','A','B'],['n2','n1','n1']],outputs:[['Y','n2']],formula:'A ∧ B = N(N(A,B), N(A,B))'},
 'OR':{input:['A','B'],nodes:[['n1','A','A'],['n2','B','B'],['n3','n1','n2']],outputs:[['Y','n3']],formula:'A ∨ B = N(N(A,A), N(B,B))'},
 'XOR':{input:['A','B'],nodes:[['n1','A','B'],['n2','A','n1'],['n3','B','n1'],['n4','n2','n3']],outputs:[['Y','n4']],formula:'4 NAND → 排他的論理和'},
 '半加算器':{input:['A','B'],nodes:[['n1','A','B'],['n2','A','n1'],['n3','B','n1'],['n4','n2','n3'],['n5','n1','n1']],outputs:[['S','n4'],['C','n5']],formula:'A + B = 2C + S'},
 '全加算器':{input:['A','B','I'],nodes:[['n1','A','B'],['n2','A','n1'],['n3','B','n1'],['n4','n2','n3'],['n5','n4','I'],['n6','n4','n5'],['n7','I','n5'],['n8','n6','n7'],['n9','n1','n5']],outputs:[['S','n8'],['C','n9']],formula:'A + B + I = 2C + S'}
};
export function calcGraph(target,a,b,c){const g=graphs[target],v={A:bit(a),B:bit(b),I:bit(c)};g.nodes.forEach(([k,l,r])=>{v[k]=N(v[l],v[r])});return {g,v}}
export const limit=x=>Math.min(1,Math.max(0,x));
export function readTrain(t){
 const [a,b,c]=t.feeds, stroke=t.pressure.map(p=>limit((p-.11)/.78));
 // With a 32-unit travel and a 20-unit bore the two openings overlap only at the end.
 const aperture=stroke.map((d,i)=>limit(1-32*(i&&t.inverse?d:1-d)/20));
 const flow=[a,b*aperture[0],c*aperture[1]];
 if(t.travel){
  for(let i=0;i<3;i++)flow[i]=Number(t.travel[i?i+2:0]===1);
 }
 return {stroke,aperture,flow};
}
export function waterPair(a,b,p,q){
 const branch=(head,pos,pilot)=>{
  const inner=head*limit(1-pos*52/16),outer=head*limit(1-(1-pos)*52/16);
  return {head,pos,pilot,inner,outer};
 };
 let rows=[branch(a,p,b),branch(b,q,a)];
 return {rows,inner:Math.max(rows[0].inner,rows[1].inner),outer:Math.max(rows[0].outer,rows[1].outer)};
}
export function waterLogic(bits,p,full){
 const [a,b,i]=bits,one=waterPair(a,b,p[0],p[1]);
 const two=full?waterPair(one.inner,i,p[2],p[3]):null;
 const rows=two?[...one.rows,...two.rows]:one.rows;
 const carry=Math.max(one.outer,two?.outer||0),sum=(two||one).inner;
 const settled=rows.every(r=>r.pos===r.pilot);
 return {one,two,rows,carry,sum,settled};
}
export function waterStep(bits,p,full,dt){
 const steps=Math.max(1,Math.ceil(dt*90));
 for(let j=0;j<steps;j++){
  const {rows}=waterLogic(bits,p,full);
  rows.forEach((r,k)=>{
   const d=r.pilot-r.pos;
   p[k]=Math.abs(d)<=dt*1.85/steps?r.pilot:r.pos+Math.sign(d)*dt*1.85/steps;
  });
 }
 return waterLogic(bits,p,full);
}
// How far a sum travels: one carry for every 1 that disappears.
export function carries(a,b){
 const ones=n=>n.toString(2).split('1').length-1;
 return ones(a)+ones(b)-ones(a+b);
}

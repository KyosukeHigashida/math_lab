// Geometry lives in the existing editor. These glyphs only describe proof types
// and local operations; they never contribute constraints or create edges.
import {input} from './circuit.js';
import {escape} from './pieces.js';

export const captions={
  andI:'まとめる',andL:'左を取る',andR:'右を取る',arrowI:'機械を作る',arrowE:'機械を使う',
  orL:'左に入れる',orR:'右に入れる',orE:'場合分け',bottom:'不可能な入力',top:'空の組',dne:'二重否定を外す',
};
const path=d=>`<path d="${d}"/>`;
const move=(x,y,s,body)=>`<g transform="translate(${x} ${y}) scale(${s})">${body}</g>`;
const svg=(w,h,body)=>`<svg aria-hidden="true" class="sd-art" viewBox="${-w/2} ${-h/2} ${w} ${h}" fill="none" stroke="currentColor" stroke-width="1.55">${body}</svg>`;

// Trace just the constructor information retained by direct pairing, projection
// and injection. A type alone, even A∨A, never determines the chosen side.
export function provenance({board,available},key,depth=0){
  if(depth>12)return;
  const source=available.get(board.edges[key]??key);
  if(!source?.node||source.direction!=='out')return;
  const n=source.node,child=i=>provenance({board,available},input(n,i),depth+1);
  switch(board.blocks[n].rule){
    case 'orL':return {side:0,left:child(0)};
    case 'orR':return {side:1,right:child(0)};
    case 'andI':return {left:child(0),right:child(1)};
    case 'andL':return child(0)?.left;
    case 'andR':return child(0)?.right;
  }
}
// Reserve each child's natural span along the composition axis. A long
// chain then grows one operand at a time instead of doubling at each level.
export const nestedArrow=t=>t.op==='→' && (t.left.op==='→'||t.right.op==='→');

function compose(left,right,t){
  const {op}=t;
  const scale=.87;
  const a=left.w*scale,b=right.w*scale,c=left.h*scale,d=right.h*scale;
  if(op==='→'){
    // Leave visible paper between the ends of consecutive brackets.
    const nested=nestedArrow(t);
    const gap=nested?9:4, inset=nested?8:4;
    return {w:Math.max(a,b)+(nested?32:20),h:c+d+gap+2*inset,scale,
      first:[0,-(d+gap)/2],second:[0,(c+gap)/2]};
  }
  const sum=op==='∨',gap=sum?12:4;
  return {w:a+b+gap+(sum?22:14),h:Math.max(c,d)+(sum?14:10),scale,
    first:[-(b+gap)/2,0],second:[(a+gap)/2,0],joint:(a-b)/2};
}

// Draw the surround at its final dimensions so corners and line weights
// stay consistent across wide products and tall implications.
function surround({w,h,joint},op,orbit){
  const x=w/2-2,y=h/2-2;
  if(op==='∨'){
    const half=side=>{
      const end=joint+side*4, tip=side*x, bend=tip-side*10;
      if(orbit)return path(`M${end} ${-y+3} Q${tip} ${-y-6} ${tip} 0 T${end} ${y-3}`);
      return path(`M${end} ${-y} H${bend} L${tip} 0 L${bend} ${y} H${end}`);
    };
    return half(-1)+half(1);
  }
  const cap=op==='→'?Math.min(14,x*.52):7;
  const half=side=>{
    const end=side*(x-cap), edge=side*x;
    return path(orbit
      ? `M${end} ${-y} Q${edge} ${-y} ${edge} ${8-y} V${y-8} Q${edge} ${y} ${end} ${y}`
      : `M${end} ${-y} H${edge} V${y} H${end}`);
  };
  return half(-1)+half(1);
}
export function pieceSize(t){
  if(!t.left)return {w:30,h:30};
  const {w,h}=compose(pieceSize(t.left),pieceSize(t.right),t);
  return {w,h};
}

export function artwork(orbit){
  const colors=orbit?['#f5ed28','#ff7061','#76d5ff','#e4a9ff']:['#ed3816','#1638dc','#087d69','#92279c'];
  const arc=orbit?'M-38 -10A39 31 0 0 0 38 -10M-43 -9A44 35 0 0 0 -17 23':'M-38 -11C-38 29 38 29 38 -11';
  const pair=orbit?'M-24 -17A18 18 0 0 0 -24 17M24 -17A18 18 0 0 1 24 17':'M-24 -17H-32V17H-24M24 -17H32V17H24';
  const choice=orbit?'M-2 -17C-50 -40 -50 40 -2 17M2 -17C50 -40 50 40 2 17':'M-4 -22L-41 0L-4 22M4 -22L41 0L4 22';
  const frame=orbit?'M-7 -24C-32 -22 -32 22 -7 24M7 -24C32 -22 32 22 7 24':'M-10 -24H-21V24H-10M10 -24H21V24H10';
  function atom(t,hollow){
    if(t.op==='⊥')return path('M-9 -9L9 9M-9 9L9 -9');
    if(t.op==='⊤')return move(0,0,.52,path(pair));
    const i=t.meta?['X','Y','Z'].indexOf(t.meta.split('/').pop()):['A','B','C','D','P','Q','R'].indexOf(t.op);
    if(i<0)return `<text fill="currentColor" stroke="none" text-anchor="middle" y="6" font-size="18">${escape(t.op)}</text>`;
    const shape=['<circle r="11"/>',path('M0 -13L12 9H-12Z'),path('M-10 -10H10V10H-10Z'),path('M0 -13L5 -5L13 0L5 5L0 13L-5 5L-13 0L-5 -5Z'),
      path('M-12 0L-6 -11H6L12 0L6 11H-6Z'),path('M-12 -9H12L0 13Z'),path('M-12 0L0 -13L12 0L0 13Z')][i];
    const color=t.meta?'currentColor':colors[i%4];
    return `<g stroke="${color}" fill="${hollow||t.meta?'none':color}" ${t.meta?'stroke-dasharray="4 3"':''}>${shape}</g>`;
  }
  function draw(t,tag,hollow=false){
    if(!t.left)return {w:30,h:30,body:atom(t,hollow)};
    const either=t.op==='∨';
    const left=draw(t.left,tag?.left,hollow||(either&&tag?.side!==0));
    const right=draw(t.right,tag?.right,hollow||(either&&tag?.side!==1));
    const layout=compose(left,right,t);
    const {w,h,first,second,scale,joint}=layout;
    const border=surround(layout,t.op,orbit);
    const inside=move(...first,scale,left.body)+move(...second,scale,right.body);
    const chosen=either&&tag?.side!=null&&[t.left,t.right][tag.side].left;
    const branch=chosen? `<ellipse cx="${tag.side?second[0]:first[0]}" rx="${(tag.side?right:left).w*scale/2}" ry="${h/2-5}" fill="currentColor" opacity=".16"/>` : '';
    const unknown=either&&tag?.side==null&&!hollow?`<circle cx="${joint}" r="2.4" fill="currentColor"/>`:'';
    return {w,h,body:border+branch+inside+unknown};
  }
  function type(t,tag){
    const g=draw(t,tag);
    return svg(g.w,g.h,g.body);
  }
  function rule(id,x={op:'A'},y={op:'B'},z={op:'C'}){
    const token=(t,u,v,h=false,r=20)=>{
      const g=draw(t,null,h);
      return move(u,v,r/Math.max(g.w,g.h),g.body);
    };

    const left=id==='andL'||id==='orL';
    const side=left?-1:1;
    let body;
    switch(id){
      case 'andI':
        body=path(arc+'M-27 -12Q-27 1 -7 5M27 -12Q27 1 7 5')+token(x,-27,-19)+token(y,27,-19)+move(0,9,.53,path(pair))+token(x,-8,9,false,13)+token(y,8,9,false,13);break;
      case 'andL':case 'andR':
        body=path(arc)+token(x,-17,-7,!left,26)+token(y,17,-7,left,26)+path('M'+side*17+' 5Q'+side*17+' 15 0 26');break;
      case 'orL':case 'orR':
        body=path(choice)+token(x,-15,0,!left)+token(y,15,0,left)+path('M0 -27Q'+side*15+' -25 '+side*15+' -11');break;
      case 'orE':
        body=path('M0 -26L-21 -12M0 -26L21 -12M-21 14L0 26L21 14');
        for(const s of [-1,1])body+=move(21*s,0,.62,path(frame))+token(s<0?x:y,21*s,-8,false,13)+token(z,21*s,8,false,13);
        break;
      case 'arrowI':body=path(frame)+token(x,0,-13)+token(y,0,13)+path('M0 -4V4');break;
      case 'arrowE':body=move(-20,-6,.73,path(frame))+token(x,-20,-15,false,13)+token(y,-20,3,false,13)+token(x,22,-15)+path('M21 -5Q21 3 -5 3M-20 12Q-20 21 -9 21')+token(y,1,20,false,15);break;
      case 'top':body=path(pair)+'<circle r="4"/>';break;
      case 'bottom':body=path(orbit?'M-32 -5Q0 9 32 -5M-25 3Q0 13 25 3':'M-30 -3H30M-20 3H20')+token({op:'⊥'},0,-16)+token(x,0,17,true);break;
      case 'dne':body=path(frame)+move(0,-9,.55,path(frame))+token(x,0,-15,false,12)+token({op:'⊥'},0,-3,false,12)+token({op:'⊥'},0,14);break;
    }
    return svg(id==='arrowI'?64:96,60,body);
  }
  return {type,rule};
}

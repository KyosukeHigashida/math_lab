export const svg=(v,c)=>`<svg viewBox="${v}" aria-hidden="true">${c}</svg>`
const group=(tr,content,cls='')=>`<g transform="${tr}" ><g class="${cls}">${content}</g></g>`
const paint=(d,fill='none',stroke='none',width=2)=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`
const disk=(x,y,r,c,ry=r,stroke='none',width=2)=>`<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${ry}" fill="${c}" stroke="${stroke}" stroke-width="${width}"/>`
const cardAt=(x,y,r=0,scale=1)=>group(`translate(${x} ${y}) rotate(${r}) scale(${scale})`,'<g class="handcard"></g>')
const paperCuts=[
 'M-23.2-29.4 L5-30.1 22.6-29.6 23.4 19 22.8 30.1 -4 29.5 -22.7 30.4 -23.5 2Z',
 'M-22.6-30.1 L-10-29.6 23.5-30.3 22.8-4 23 29.5 -9 30.4 -23.4 29.6 -23 14Z'
]
function paperDisc(x,y,r,col,lean=0){
 const d='M-.02-1C.59-1.02 .99-.59 1-.08Q1.045.45.69.73C.33 1.08-.33 1.1-.71.71C-1 .46-1.06-.16-.935-.4Q-.73-.965-.02-1Z'
 return group(`translate(${x} ${y}) rotate(${lean}) scale(${r})`,paint(d,col))
}

const l='#194fbb', r='#ec4028', accent='#ffbf24'
export const sun = svg('-40 -40 80 80',paperDisc(-4,0,32,accent,35)+paint('M-30 12 24 26 6 33-12 31Z',r))
export const marker = svg('-21 -21 42 42','<path fill="currentColor" d="M-2-16Q0-21 2-16L6-7L16-6Q21-5 17-1L10 6L12 16Q13 20 8 18L0 13L-8 18Q-13 20-12 16L-10 6L-17-1Q-21-5-16-6L-6-7Z"/>')

function printSymbol(c){
 const star=c==='S'
  // Offset the second pass by the width of a sliver of red.
  if(star){
   const starCut='M-1-20 5.8-7.3 20-5.5 9.6 4.9 12 18-1 11.9-13 18.6-10.4 4.4-20-5.9-6.2-7.7Z'
   return group('translate(-.3 .8)',paint(starCut,'#eb4424'))+group('translate(.8 -.5)',paint(starCut,'#ffb710'))
  }
  return paint('M8-18C-4-23-20-14-19 1S-1 25 12 15L19 7C.4 13-6-11 8-18Z','#184cb2')

}

// The same die, corner cuts and two-colour registration at every scale.
export function card(c,side){
 let art=paint(paperCuts[side],'#fffdf5','#c8bfad',1.1)
 art+=group(`translate(${side ? .6 : -.5} ${side ? .15 : -.55}) rotate(${side?2.7:-3.2}) scale(.94)`,printSymbol(c))
  art+=paint('M-23-29.5-10-30-23-17Z',l)+paint('M23 18 23 30 10 29.7Z',r)

 return `<g class="cut-card" data-symbol="${c}">${art}</g>`
}
export function printIcon(c,side=0){
 const detail=group(`rotate(${side?2.4:-2})`,card(c,side))
 return `<svg data-icon="${c}" data-side="${side}" viewBox="-26 -33 52 66" aria-hidden="true">${detail}</svg>`
}
function eyesCut(x,y,d,fill,tilt=2){
 return group('',paperDisc(x-d,y+tilt,6.2,fill,12)+paperDisc(x+d,y-tilt,5.5,fill,65),'eyes')
}

function largeHand(i){
 const [x,y,angle]=[[145,188,6],[95,188,-8]][i]
 const tone='#1c1c19'
 const paws=paperDisc(-35,10,10,tone,41)+paperDisc(35,5,9,tone,107)
 return group(`translate(${x} ${y}) rotate(${angle})`,cardAt(0,0,0,1.49)+paws)
}

export function actor(i){
 const ink='#191a18',ivory='#fffdf2'
 let head='',body=''
  // A sloping ear, one folded corner, and two passes of vermilion.
  if(!i){
   body=paint('M39 232Q48 158 89 142L151 136 193 225 151 232 112 229Z',l)+paint('M42 211 64 175 55 211Z',accent)
   head=paint('M67 91 35 35Q29 17 47 13L58 15 99 69ZM120 79 138 11 155 3 169 11 166 32 148 86Z',ink)+
   paint('M34 119C31 83 64 56 89 51L125 49C165 52 191 81 188 115L181 140Q155 178 104 171L71 162 47 143Z',ink)+eyesCut(128,103,28,ivory,3)+
   paint('M123 125 137 122 132 130Z',ivory)+paperDisc(74,129,9,r,-31)
  }else{
   body=paint('M36 229 112 108 177 234 83 230Z',r)+paint('M151 232Q216 172 225 153L228 191 218 214 194 227Z',ink)
   head=paint('M22 37 94 79 125 89 211 25 204 122 115 163 30 105Z',r)+
    paint('M20 32 54 54 25 67ZM212 20 206 63 183 48Z',ink)+
    paint('M28 105 93 119 111 116 205 108 119 170Z',ivory)+eyesCut(105,98,32,ink,-3)+
    paint('M94 126 114 123 104 136Z',ink)+paint('M191 118 221 111 197 120Z',r)
  }

 return svg('0 0 240 246',group('',body+group('',head,'head')+largeHand(i),'body'))
}

const cream='#fff2d6',red='#bd3919',blue='#204188',ochre='#ee9f07',ink='#231e19',aqua='#97f9db',colors=[red,blue,ochre,ink],keyX=[154,449,744,1039],keyPts=keyX.map(x=>[x,674]),doorPts=keyX.map(x=>[x,288])
const surface=['#ffe8c5','#f3e4cb','#05081a','#1d484b','#ffecd5','#e81902','#011719','#b0c9b0','#fcf9f4','#dccfbf']
let c,t,small
function style(f,s,w=1){if(f){c.fillStyle=f;c.fill()}if(s){c.lineWidth=w;c.strokeStyle=s;c.stroke()}}
function circ(x,y,r,f,s,w){c.beginPath();c.arc(x,y,r,0,TAU);style(f,s,w)}
function line(points,s,w=1,f){c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));if(f)c.closePath();style(f,s,w)}
function rect(x,y,w,h,f){c.fillStyle=f;c.fillRect(x,y,w,h)}
function txt(v,x,y,size,f,align='center'){c.font=size+'px Georgia,"Yu Mincho","Noto Serif CJK JP",serif';c.textAlign=align;c.fillStyle=f;c.fillText(v,x,y)}
function halo(x,y,r,col){let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');circ(x,y,r,g)}
function shadow(b=0,y=0,x=0,s='#150e0066'){c.shadowBlur=b*c.canvas.width/1200;c.shadowOffsetY=y*c.canvas.width/1200;c.shadowOffsetX=x*c.canvas.width/1200;c.shadowColor=s}
function marker(p,r,col='#fffdfa'){if(!p)return;circ(...p,r,null,'#231f2144',6);circ(...p,r,null,col,3)}
function trace(g,k,draw){
 const q=spec(g)[0]
 c.save();c.setLineDash(q[k]===q[0]?[]:[12,10]);draw();c.restore()
}
function pennant(x,y,col){
 const w=3*Math.sin(t*2+x)
 line([[x,y],[x,y-55]],ink,3)
 line([[x,y-55],[x+37,y-50+w],[x+24,y-40+w],[x+36,y-31+w],[x,y-33]],cream,1.6,col)
}
function flare(x,y,s=1,col='#ffe9aa'){
 c.save();c.translate(x,y);c.scale(s,s)
 halo(0,0,88,col+'99')
 let r=53+5*Math.sin(t*2.5)
 line([[0,-r],[7,-8],[r*.75,0],[7,8],[0,r],[-7,8],[-r*.75,0],[-7,-8]],col,1,cream)
 c.restore()
}
function skiff(x,y,k=1){
 c.save();c.translate(x,y+3*Math.sin(t*2));c.scale(k,k);c.rotate(.045*Math.sin(t*2))
 line([[-48,17],[22,17]],'#fffbdfbb',2);line([[-33,23],[7,23]],'#fffddba0',2)
 shadow(7,5,2)
 line([[-41,-5],[43,-7],[23,10],[-27,10]],'#71341a',2,'#c64817');shadow()
 line([[-41,-5],[8,0],[23,10],[-27,10]],null,0,'#f88231')
 line([[-5,-56],[-5,-9],[-33,-9]],'#6d5028',1.4,'#fff9e0')
 line([[0,-46],[28,-11],[0,-9]],'#6d5028',1.4,'#ffde88');c.restore()
}
function random(seed){return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)}
let paper
function grain(ctx){
 let layer=document.createElement('canvas');layer.width=layer.height=400;let v=layer.getContext('2d'),im=v.createImageData(400,400),r=random(98)
 for(let i=0;i<im.data.length;i+=4){let a=r()*255;im.data.set([a,a,a,255],i)}
 v.putImageData(im,0,0);return layer
}
function emblem(i,x,y,k,col){
 c.save();c.translate(x,y);c.scale(k,k)
 if(i===0)circ(0,0,67,col)
 if(i===1)line([[-77,57],[0,-75],[77,57]],null,0,col)
 if(i===2)line([[-66,65],[-66,20],[-22,20],[-22,-24],[22,-24],[22,-68],[66,-68],[66,65]],null,0,col)
 if(i===3){rect(-65,-22,130,44,col);rect(-22,-65,44,130,col)}c.restore()
}
function keys(g,h,drag){
 let di=h[+g.rev],ki=h[+!g.rev]
 rect(0,390,1200,84,'#f6dbaa');rect(0,474,1200,49,'#d1aa7e')
 keyX.forEach((x,i)=>{
 let lift=di===i?-16:0,opened=di===i&&ki===i&&!small&&!g.ghost
 c.save();c.translate(x,110+lift)
 line([[-109,345],[101,345],[247,280],[0,280]],null,1,'#60320455')
 if(opened){rect(-109,0,205,345,'#402915');rect(-101,6,191,339,'#ffd98d');halo(0,170,120,'#fffadd');c.translate(-65,0);c.transform(.4,-.095,0,1,0,2)}
 line([[95,0],[123,-12],[123,318],[95,345]],null,1,colors[i]);line([[95,0],[123,-12],[123,318],[95,345]],null,1,'#12060065')
 rect(-109,0,205,345,colors[i]);line([[-109,0],[-82,-12],[123,-12],[95,0]],null,0,colors[i]);line([[-109,0],[-82,-12],[123,-12],[95,0]],null,0,'#ffffff55')
 emblem(i,-4,180,1,'#392415aa');emblem(i,2,174,.93,'#ffe8c5')
 if(di===i)trace(g,+g.rev,()=>{c.strokeStyle=cream;c.lineWidth=5;c.strokeRect(-101,8,188,328)})
 c.restore()
 })
 keyX.forEach((x,i)=>{
 if(g.alt&&i===2)return
 let picked=ki===i, y=picked?591+4*Math.sin(t*2):674+6*Math.sin(t*1.6+i)
 if(drag?.key===i){x=drag.p[0];y=drag.p[1]}
 c.save();c.translate(x,y)
 if(picked){halo(0,0,138,'#fff7cdcc');trace(g,+!g.rev,()=>line([[-94,63],[108,63]],colors[i],4))}
 shadow(6,picked?26:12,8)
 let f=colors[i];rect(-31,-12,141,24,f);rect(88,0,22,32,f);rect(56,0,17,24,f)
 emblem(i,-53,0,.69,f);shadow();if(i===2){c.save();c.translate(-53,0);line([[-33,33],[-33,24],[-4,24],[-4,-5],[26,-5],[26,-35],[35,-35],[35,33]],null,0,'#ffe8c5');c.restore()}else emblem(i,-53,0,.38,'#ffe8c5');c.restore()
 })
}
function garden(g,h){
 let dot=h[+g.rev],sh=h[+!g.rev]
 c.save();c.globalCompositeOperation='multiply'
 shapes.forEach((d,i)=>{c.globalAlpha=sh==null||i===sh?.86:.39;c.fillStyle=['#ff6741','#ffcc35','#95c7bc'][i];c.fill(new Path2D(d))})
 c.restore()
 if(sh!=null)trace(g,+!g.rev,()=>{c.lineWidth=5;c.strokeStyle='#fffbe7';shadow(4,1,0);c.stroke(new Path2D(shapes[sh]))})
 points(g).forEach((p,i)=>{circ(...p,14,ink);if(dot===i){
 trace(g,+g.rev,()=>marker(p,25))
 c.save();c.translate(...p);c.rotate(.07*Math.sin(t*1.7))
 line([[0,-7],[0,-44]],ink,3)
 for(let d of [-1,1]){c.save();c.translate(0,d<0?-30:-41);c.scale(d,1)
 c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(1,-26,34,-25);c.quadraticCurveTo(26,-1,0,0);style(ink);c.restore()}
 c.restore()
 }})
}
function star(p,col,i){
 let [x,y]=p,r=20+3*Math.sin(t+i)
 halo(x,y,r*2,col+'50');halo(x,y,r,col+'ac')
 for(let j=0;j<4;j++){c.save();c.translate(x,y);c.rotate(j*Math.PI/4);let s=j%2?r*.66:r*1.62;line([[-s,0],[0,-1.2],[s,0],[0,1.2]],null,0,col+'90');c.restore()}
 circ(x,y,6.5,col)
}
function stars(g,h){
 let rand=random(800),l=h[+g.rev],r=h[+!g.rev]
 for(let i=0;i<570;i++)circ(rand()*1200,rand()*800,rand()**4+.25,'#dce5ff88')
 for(let [i,list] of strands(g).entries())for(let j of list){
 let lit=(l===i&&r===j)||((g.woven||{})[i]===j&&l!==i),near=(l===i||r===j)&&h.length===1
 let u=white[i],v=gold[j]
 line([u,v],near?'#f5dcabbb':'#e8edff80',near?1.9:1.4);if(lit)trace(g,1,()=>line([u,v],'#ffdc91',3.5))
 if(lit||near){let z=(t*.4+i*.26)%1;if(g.rev)z=1-z;halo(u[0]+z*(v[0]-u[0]),u[1]+z*(v[1]-u[1]),9,'#ffe6a6')}
 }
 white.forEach((p,i)=>star(p,'#fff9e8',i));gold.forEach((p,i)=>star(p,'#ffdb8d',6+i));for(let [k,p] of [[+g.rev,white[l]],[+!g.rev,gold[r]]])if(p){flare(...p,1,k===+g.rev?'#ecfaff':'#ffce67');trace(g,k,()=>marker(p,41))}
}
function sea(g,h){
 let [x,y]=h[0]||[459,400],r=small?338:radius(g),rand=random(222)
 circ(x,y,r,'#ffdf804b','#ffe890',3);halo(x,y,r,'#f4db7e88');halo(x,y,88+6*Math.sin(t*2),'#ffe888')
 for(let i=0;i<62;i++){let a=rand()*1200+6*Math.sin(t+i),b=rand()*800;line([[a,b],[a+rand()**3*98,b]],'#fee7ba88',1.2)}
 if(h.length){
 c.save();c.translate(x,y);c.rotate(h[1]==null?t*.34:Math.atan2(ships[h[1]][1]-y,ships[h[1]][0]-x))
 c.beginPath();c.moveTo(0,0);c.arc(0,0,r,-.19,.19);c.closePath();style('#ffe5884f');c.restore()
 if(h[1]!=null)trace(g,1,()=>line([[x,y],ships[h[1]]],cream,3))
 }
 ships.forEach(([a,b],i)=>{
 b+=Math.sin(t*1.4+i)*3
 line([[a-19,b-4],[a+17,b-4],[a+13,b],[a-14,b]],null,0,cream)
 line([[a-2,b-36],[a-2,b-7],[a-16,b-7]],null,0,'#ffe6af');line([[a+1,b-39],[a+13,b-7],[a+1,b-7]],null,0,cream)
 line([[a-45,b+5],[a+34,b+5]],'#ffefc877')
 circ(a,ships[i][1],2.9,cream);if(i===h[1]){pennant(a,b-25,'#dc5a27');trace(g,1,()=>marker([a,b-14],35))}
 })
 c.save();c.translate(x,y+18);let dark='#102f32'
 line([[-66,71],[-28,58],[-14,52],[-9,-9],[9,-9],[14,52],[37,56],[63,71]],null,0,dark)
 rect(-13,-12,26,4,dark);rect(-10,-26,20,14,dark);rect(-8,-24,16,10,'#ffec9e');rect(-1,-25,2,12,dark)
 line([[-14,-26],[0,-39],[14,-26]],null,0,dark);rect(-2,4,4,9,cream);c.restore()
}
let topo
function forts(g,h){
 if(!topo){
 topo=document.createElement('canvas');topo.width=1200;topo.height=800
 let v=topo.getContext('2d'),im=v.createImageData(1200,800)
 let z=(x,y)=>7*Math.sin(x/132+Math.sin(y/87))+4*Math.cos(y/83+x/120)+2*Math.sin(x/40-y/48)+Math.cos(x/25+y/36)+.2*Math.cos(x/11-y/9)+.052*Math.sin(x/4+y/3)
 for(let y=0;y<800;y++)for(let x=0;x<1200;x++){let a=z(x,y),b=Math.abs(a-Math.round(a));if(b<.2)im.data.set([190,79,33,Math.max(0,120-b*820)],4*(y*1200+x))}
 v.putImageData(im,0,0)
 }
 c.globalAlpha=.39;c.drawImage(topo,0,0);c.globalAlpha=1;let [v,f]=fort(g,h),ps=[h[0]||[390,392],h[1]||[805,392]]
 ps.forEach(([x,y],i)=>circ(x,y,rescue(g),'#92cce157',i===f?'#2059c9':i<h.length?'#4e96c0':'#699caf60',2))
 if(v!=null&&f!=null){trace(g,3-g.mode,()=>line([ps[f],villages[v]],'#1959c6',4))}
 ps.forEach(([x,y],i)=>{c.save();if(!h[i])c.globalAlpha=.55+.1*Math.sin(t);rect(x-16,y-16,32,32,'#1364e3');for(let a of [-1,1])for(let b of [-1,1])rect(x+a*16-5,y+b*16-5,10,10,'#1364e3');c.restore()})
 villages.forEach(([x,y])=>rect(x-7,y-7,14,14,'#ed481f'));if(g.ghost&&h.length<=2){
 let [x,y]=h.at(-1)
 halo(x,y,75,'#edfdfc99')
 trace(g,h.length-1,()=>{c.strokeStyle='#1253a5';c.lineWidth=4;c.strokeRect(x-29,y-29,58,58)})
 }
 if(v!=null){pennant(...villages[v],red);trace(g,2+g.mode,()=>marker(villages[v],23,'#d54d1b'))}
 if(f!=null){pennant(...ps[f],blue);trace(g,3-g.mode,()=>marker(ps[f],35,'#1364e3'))}
}
function network(g,h){
 let [a,b,d]=path3(g,h)
 roads(g).forEach(([i,j])=>line([nodes[i],nodes[j]],'#5d1007',5))
 for(let i of [a,d])if(b!=null&&i!=null&&adj(g,i,b)){
 trace(g,2,()=>line([nodes[i],nodes[b]],'#fff4da',9))
 }
 nodes.forEach(([x,y],i)=>{
 let chosen=[a,b,d].includes(i)
 circ(x,y,chosen?55:16+(i*11%18)+1.6*Math.sin(i+t*2),i===a?'#150703':i===d?'#ffd414':'#ffeed6')
 if(a===i&&a===d)circ(x,y,23,'#ffd414')
 if(a===i||d===i)trace(g,i===a?g.mode:1-g.mode,()=>circ(x,y,63,null,cream,4))
 if(a===d&&a===i)trace(g,1-g.mode,()=>circ(x,y,31,null,cream,4))
 if(i===b)trace(g,2,()=>line([[x,y-42],[x+40,y],[x,y+42],[x-40,y],[x,y-42]],i===a?cream:ink,5,'#ef3615'))
 })
}
const goalPts=range(4).map(k=>[target(k)*1200,553]),lens=range(7).map(i=>[600+48*(i-3),254])
function water(g,h){
 let a=h[0]??1,x=target(a)*1200,w=eps(g,h),b=frac(g,h)
 let fs=fractions(g,h.length?h:[a]),scale=48*fs[0][1],origin=ratio(fs[3]),mid=600+(target(a)-origin)*scale
 let accent='#ff9077',rand=random(1)
 if(notation&&(g.alt||g.mode))txt('n / 100',600,738,31,cream)
 line([[0,553],[1200,553]],aqua,1)
 for(let i=0;i<145;i++){let p=rand()*1200,r=rand()**4*6+1;halo(p,553,r*3,aqua+'48');circ(p,553,r,aqua)}
 goalPts.forEach((p,i)=>{circ(...p,10,aqua);if(h.length===0||a===i)marker(p,19+2*Math.sin(t+i),accent)})
 if(h.length)line([[x-14,613],[x,578],[x+14,613]],null,0,accent)
 rect(x-w*1200,518,2400*w,70,'#ff937822')
 for(let n of [-1,1]){let u=x+n*w*1200;rect(u-1,516,2,74,accent);line([[u,515],[600+n*125,410]],accent)}
 c.save();circ(600,254,202,'#09272b','#d5f2eb',1.8);c.clip()
 if(h[1+g.mode]!=null){rect(mid-w*scale,30,2*w*scale,450,'#ff78684f');for(let n of [-1,1])trace(g,1+g.mode,()=>line([[mid+n*w*scale,35],[mid+n*w*scale,485]],accent,3))}
 line([[395,254],[807,254]],'#cae9d9');rect(mid-2,202,4,104,accent)
 lens.forEach(([u,v],i)=>{halo(u,v,30,aqua+'80');circ(u,v,i%3?7:12,aqua);if(b&&ratio(fs[i])===ratio(b))trace(g,2-g.mode,()=>line([[u,v-25],[u+18,v],[u,v+25],[u-18,v],[u,v-25]],cream,3,aqua))})
 c.restore()
 if(!notation&&h.length&&!small){
  line([[mid-10,174],[mid,190],[mid+10,174]],null,0,accent)
  if(h[1+g.mode]!=null){
   // Compare the two distances using the same scale, even for very small errors.
   let delta=b?ratio(b)-target(a):0,unit=275/Math.max(w,Math.abs(delta))
   rect(600-w*unit,669,2*w*unit,50,'#ff937849')
   line([[305,694],[895,694]],'#d5f2eb66',2)
   for(let sign of [-1,1])line([[600+sign*w*unit,669],[600+sign*w*unit,719]],accent,3)
   rect(598,661,4,66,accent)
   if(b){let u=600+delta*unit;line([[u,676],[u+12,694],[u,712],[u-12,694]],cream,2,aqua)}
  }
 }
 if(notation)txt('√'+['2 / 5','3 / 4','2 / 2','3 / 2'][a],mid,163,24,accent)
 if(notation&&b)txt(b.join(' / '),600,353,26,cream)
 if(notation&&h[1+g.mode]!=null)txt('ε ≈ '+Number(w.toPrecision(3)),600,680,34,accent)
}
function forest(g,h){
 let rand=random(882),brown='#4b3624',lit='#d7570b'
 for(let j=0;j<3;j++)pathsFor(g)[j].forEach((dest,i)=>dest.forEach(k=>{
 let u=islands[j][i],v=islands[j+1][k],sel=h[j]===i&&h[j+1]===k
 line([u,v],sel?lit:brown,10);line([u,v],sel?'#ffa844':'#ceb394',4);if(sel)trace(g,j+1,()=>line([u,v],'#fff8d6',5))
 let steps=Math.floor(dist(u,v)/26)
 for(let n=1;n<steps;n++){let x=u[0]+(v[0]-u[0])*n/steps,y=u[1]+(v[1]-u[1])*n/steps;line([[x,y+4],[x,y-7]],sel?lit:brown,2.5)}
 }))
 islands.forEach((col,j)=>col.forEach(([x,y],i)=>{
 c.save();c.translate(x,y);c.rotate(-.28+rand()*.3);shadow(14,19,8)
 let ps=range(64).map(n=>{let b=n*TAU/64,k=.97+rand()*.06+.05*Math.cos(b*3+i);return [66*k*Math.cos(b),52*k*Math.sin(b)]})
 line(ps,'#f9efce',2,'#faeacf');shadow()
 if(h[j]===i)trace(g,j,()=>line(ps,lit,5))
 c.restore()
 if(j===3&&onTree(g,i))for(let a of [-1,1]){
 let u=x+12*a,b=y+5*a;shadow(8,4,6);rect(u-2,b-18,4,23,brown)
 line([[u-1,b-9],[u-9,b-29],[u-6,b-54],[u,b-79+a*15],[u+7,b-47],[u+9,b-17]],null,0,'#394725');shadow()
 }else{circ(x+17,y+8,6,'#b4aa7c');circ(x+11,y+6,5,'#8d905b')}
 }))
 if(h.length&&!small){let [x,y]=islands[h.length-1][h.at(-1)];skiff(x-45,y+49)}
 if(!g.ghost&&h.length>0&&h.length<4)options(g,h).forEach(i=>marker(islands[h.length][i],40+Math.sin(t*3)*3,'#c25c28'))
}
function curve(g,h){
 let [a=74,b=37,x]=h
 rect(0,440-a,1200,2*a,'#ffef9db0');rect(420-b,0,2*b,800,'#ff81a74d')
 for(let n of [-1,1]){trace(g,0,()=>line([[0,440+a*n],[1200,440+a*n]],'#bb911a',h.length?3:1));trace(g,1,()=>line([[420+b*n,0],[420+b*n,800]],'#d35d7d',h.length>1?3:1))
 for(let u of [19,1181])rect(u-6,434+a*n,12,12,'#af8712')
 for(let y of [19,781])rect(414+b*n,y-6,12,12,'#da6c88')}
 for(let [l,r] of g.mode?[[0,420],[420.01,1200]]:[[0,1200]])line(range(401).map(i=>{let u=l+(r-l)*i/400;return [u,fx(g,u)]}),'#1427eb',4.5)
 if(g.mode)circ(420,325,8,'#fff','#1427eb',3)
 circ(420,440,9,ink)
 let p=x??420+b*Math.sin(t*1.25)*.9
 if(x!=null){let y=fx(g,p);line([[p,y],[p+14,y-47],[p+39,y-22]],'#fff9f1',2,'#d9321e');line([[p,y],[p+17,y-17]],cream,2)}
 circ(p,fx(g,p),9,'#f21a12')
}
function chase(g,h){
 let blacks=black(g,h);circ(600,399,4,"#8c311b")
 circ(600,399,322,null,'#554b40',2)
 if(blacks.length>=2)line([...blacks,blacks[0]].map(i=>stonePlaces(g)[i]),'#b1391f',2.5)
 stonePlaces(g).forEach(([x,y],i)=>{
 let dark=blacks.includes(i),has=h.includes(i),r=has?27:16
 let last=h.at(-1)===i
 if(last&&g.ghost){circ(x,y,12,'#867766');y-=23+4*Math.sin(t*2)}
 let gr=c.createRadialGradient(x-10,y-15,1,x,y,r+6)
 gr.addColorStop(0,has?dark?'#58514a':'#fffdf5':'#726554');gr.addColorStop(.64,has?dark?'#241f1a':'#f5ebdb':'#c6b7a4');gr.addColorStop(1,has?dark?'#0e0c0c':'#bfae95':'#fff9eb')
 if(has)shadow(14,18,10,'#21150488')
 circ(x,y,r,gr,has?'#61514266':'#f5eddf',1);shadow()
 if(has)trace(g,h.indexOf(i),()=>circ(x,y,36,null,last?'#a73919':'#6f5e49',last?4:2.6))
 })
}
const painters=[keys,garden,stars,sea,forts,network,water,forest,curve,chase]
function paint(canvas,g,time=0,drag=null,aim=null,thumb=false){
 c=canvas.getContext('2d');t=time;small=thumb
 let k=canvas.width/1200;c.setTransform(k,0,0,k,0,0);c.lineCap='round';c.lineJoin='round'
 rect(0,0,1200,800,surface[g.id]);painters[g.id](g,g.h,drag)
 if(!paper)paper=grain()
 c.save();c.globalCompositeOperation='overlay';c.globalAlpha=[.24,.18,.05,.10,.14,.03,.03,.17,.025,.2][g.id];c.fillStyle=c.createPattern(paper,'repeat');c.fillRect(0,0,1200,800);c.restore()

}

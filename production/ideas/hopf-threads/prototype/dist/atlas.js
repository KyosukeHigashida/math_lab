import {clamp,add,mul,frame,pi,tau,sin,cos,abs,sqrt,hypot,base,lift,section,unit,angle} from './model.js'
import {mint,gold,white,violet,color,css,path,point} from './render.js'
const sky=[107,191,255],ink=[7,14,25],dim=[161,186,209]
function circle(ctx,x,y,r,col,w=1){
 ctx.beginPath();ctx.arc(x,y,Math.max(0,r),0,tau);ctx.strokeStyle=col;ctx.lineWidth=w;ctx.stroke()
}
function text(ctx,x,y,txt,col=dim,size=14){
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=size+'px system-ui, sans-serif';ctx.fillStyle=css(col);ctx.fillText(txt,x,y)
}
function lamp(ctx,[x,y],col,R=5){
 point(ctx,x,y,R+1.8,ink);point(ctx,x,y,R,col,1,5.5*R);point(ctx,x,y,R*.58,white)
}
function glass(ctx,x,y,r,col,alpha=1){
 if(r<1)return
 const g=ctx.createRadialGradient(x-.33*r,y-.42*r,.04*r,x,y,r)
 for(const [u,a] of [[0,.112],[.67,.04],[.92,.07],[.99,.16],[1,.22]])g.addColorStop(u,css(col,a*alpha))
 ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();circle(ctx,x,y,r,css(col,.5*alpha),1)
}
function pos(cam,x,y,r){
 const [A,B,C]=[cam.x,cam.y,cam.z]
 return (a,b,c)=>[x+r*(a*A[0]+b*A[1]+c*A[2]),y-r*(a*B[0]+b*B[1]+c*B[2]),a*C[0]+b*C[1]+c*C[2]]
}
// Vary the longitude and elevation *of the section* independently from the Hopf base.
function shell(ctx,cam,x,y,r,v,dense=true){
 const P=pos(cam,x,y,r)
 if(r<2){lamp(ctx,[x,y],v>0?gold:mint);return}
 const N=dense?39:7,M=dense?24:6
 const curves=[]
 for(let j=1;j<N;j++){
 const a=pi*(j/N-.5),z=sin(a),k=cos(a),pts=[]
 for(let i=0;i<=112;i++){let b=tau*i/112;pts.push(P(k*cos(b),k*sin(b),z))}
 curves.push([pts,color(a*1.56+v*.74+.5),1.16])
 }
 for(let i=0;i<M;i++){
 let a=pi*i/M,pts=[]
 for(let k=0;k<=128;k++){
 let b=tau*k/128
 pts.push(P(cos(a)*cos(b),sin(a)*cos(b),sin(b)))
 }
 curves.push([pts,color(a*2-.32),.7])
 }
 glass(ctx,x,y,r,v>=0?gold:mint,dense?.74:.42)
 for(let front of [false,true]){
 for(const [pts,col,width] of curves){
 ctx.beginPath();let prev=false
 for(const [a,b,z] of pts){
 if((z>=0)===front){if(prev)ctx.lineTo(a,b);else ctx.moveTo(a,b);prev=true}else prev=false
 }
 ctx.lineWidth=width*(dense?clamp(r/154,.74,1.48):1)
 ctx.strokeStyle=css(col,(front?(width>1?.92:.54):.18)*(dense?1:.42));ctx.stroke()
 }}
}
export function sliceView(ctx,w,h,s,cam){
 let v=sin(s.elevation),k=cos(s.elevation),R=Math.min(w*.442,h*.401)*s.zoom
 const x=w/2,y=h*.428,r=R*k,compact=w<520
 const col=v<0?mint:gold
 if(k<.997){ctx.setLineDash([2,6]);circle(ctx,x,y,R,css(dim,.44));ctx.setLineDash([])}
 shell(ctx,cam,x,y,r,v)
 let P=pos(cam,x,y,r),a=P(...s.direction)
 if(r>2){
 path(ctx,[[x,y],a],css(white,.59),1.25);point(ctx,x,y,2,dim)
 lamp(ctx,a,white,compact?4:5)
 }
 // A sequence of equally spaced heights, from pole to pole.
 const Y=h*.927,L=Math.min(w*.412,h*.735),H=Math.min(h*.044,L/12.2)
 const n=12
 for(let j=0;j<=n;j++){
 const u=2*j/n-1,b=x+L*u,r0=H*sqrt(1-u*u)
 let c=u<0?mint:gold
 if(j===0||j===n){point(ctx,b,Y,2.4,c);continue}
 circle(ctx,b,Y,r0,css(c,.52))
 ctx.beginPath();ctx.ellipse(b,Y,r0,r0*.35,-.25,0,tau);ctx.strokeStyle=css(c,.38);ctx.lineWidth=.8;ctx.stroke()
 }
 const u=x+L*v
 path(ctx,[[u,Y-H-4],[u,Y+H+4]],css(white,.85),1.2);lamp(ctx,[u,Y],white,3.6)
 return {x,y,r,R,L,Y,cam,v}
}
export function chooseSlice(q,x,y){
 const {x:a,y:b,r,cam}=q
 if(r<1)return cam.z
 let i=(x-a)/r,j=(b-y)/r
 return unit(add(add(mul(cam.x,i),cam.y,j),cam.z,sqrt(Math.max(0,1-i*i-j*j))))
}
export function sectionExample(ctx,G,v){
 let r=sqrt(Math.max(0,1-v*v)),col=v<0?mint:gold
 const {pos:P}=G
 let pts=[]
 for(let i=0;i<=128;i++){const a=i*tau/128;pts.push(P([r*cos(a),r*sin(a),v]))}
 path(ctx,pts,css(col,.09),1,true)
 for(let i=1;i<=128;i++)path(ctx,[pts[i-1],pts[i]],css(col,pts[i][2]>.001?1:.55),2.25)
 const p=P([0,0,v])
 point(ctx,p[0],p[1],2.5,col)
 lamp(ctx,P([r*G.rot.x[0],r*G.rot.x[1],v]),white,4.3)
}
const halves=[-1,1]
function halfCurve(P,l,p,sign,n=96){
 let c=cos(pi*.25-l*.5),s=sin(pi*.25-l*.5),x=cos(p),y=sin(p)
 let pts=[]
 for(let j=0;j<=n;j++){
 let t=pi*j*sign/n,a=cos(t),b=sin(t)
 pts.push(P(c*(a*x-b*y),c*(a*y+b*x),s*a))
 }
 return pts
}
export function pairView(ctx,w,h,s,cam){
 const small=w<545,y=h*.475,R=Math.min(w*.218,h*.365)*s.zoom
 const D=Math.min(w*.253,h*.46),centers=[w/2-D,w/2+D]
 let q=lift(s.l,s.p,s.t),v=q[3],hit=[],u=abs(v),t=angle(s.t)
 let same=abs(cos(s.l))<1e-8&&s.l>0
 // Both boundary copies use the same orientation. Their corresponding points coincide in S³.
 const a=lift(s.l,s.p,0),b=lift(s.l,s.p,pi)
 for(let j=0;j<2;j++){
 let side=halves[j],x=centers[j],col=side<0?mint:gold,P=pos(cam,x,y,R)
 const selected=side*v>=-1e-8
 glass(ctx,x,y,R,col,selected?1.0:.55)
 const spread=s.l< -1.25||s.l>1.25?.15:s.l
 let n=small?22:38
 if(s.field)for(let k=0;k<n;k++){
 let p=s.p+tau*(k+.45)/n,pts=halfCurve(P,spread,p,side,76)
 let c=color(p),weight=selected?.64:.43
 path(ctx,pts,css(c,weight),small?.9:1.22)
 }
 if(!s.field){
 for(let k=1;k<9;k++){
 let z=k*.2-1,m=sqrt(1-z*z),pts=[]
 for(let a=0;a<=96;a++)pts.push(P(m*cos(tau*a/96),m*sin(tau*a/96),z))
 path(ctx,pts,css(col,.14),.85)
 }}
 if(selected&&u>.0001){
 let r=R*sqrt(Math.max(0,1-v*v))
 ctx.setLineDash([2.5,4]);circle(ctx,x,y,r,css(col,.58));ctx.setLineDash([])
 }
 const pts=halfCurve(P,s.l,s.p,side,180)
 if(same)pts.push(...halfCurve(P,s.l,s.p,-side,180).reverse())
 path(ctx,pts,css(ink,.84),small?4.6:6.5)
 path(ctx,pts,css(white,selected?1:.79),small?2.35:3.5)
 hit.push({x,y,R,P,side,pts})
 let A=P(...a),B=P(...b)
 for(let [pos,label,c] of [[A,'A',mint],[B,'B',gold]]){
 const [xx,yy]=pos
 let d=hypot(xx-x,yy-y)||1
 let tx=xx+(small?12:17)*(xx-x)/d,ty=yy+(small?12:17)*(yy-y)/d
 point(ctx,xx,yy,small?3:4,c,1,11)
 ctx.save();ctx.shadowColor='#030711';ctx.shadowBlur=4
 text(ctx,tx,ty,label,c,small?12:15);ctx.restore()
 }
 const seam=Math.max(0,1-abs(sin(t))*6)
 if(!same&&seam>0){
 let [xx,yy]=cos(t)>0?A:B
 circle(ctx,xx,yy,7+8*(1-seam),css(white,.8*seam),1.4)
 }
 if(selected)lamp(ctx,P(...q),col,small?5:6.6)
 const label=side<0?'高さが負の半分':'高さが正の半分'
 text(ctx,x,y+Math.min(R,h*.365)+23,label,selected?col:dim,small?12:15)
 }
 return {hit,v}
}
export function pickArc(geo,x,y,last){
 let best=Infinity,res
 for(let {pts,side} of geo.hit)for(let i=0;i<pts.length;i++){
 const [a,b]=pts[i],d=hypot(a-x,b-y),t=i<=180?pi*side*i/180:-pi*side*(361-i)/180
 const score=d+abs(angle(t-last))*.55
 if(score<best){best=score;res={t,d}}
 }
 return res
}

// Carry the selected two-sphere and the point on it between the charts.
export function unfold(ctx,w,h,s,cam,fraction){
 const f=clamp(fraction,0,1),blend=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
 const t=blend(f/.74),a=blend((f-.32)/.65)
 const v=sin(s.elevation),r=cos(s.elevation),R0=Math.min(w*.442,h*.401),R1=Math.min(w*.218,h*.365)
 const D=Math.min(w*.253,h*.46),R=R0*(1-t)+R1*t,Y=h*(.428+.047*t)
 const X=w/2
 ctx.save()
 ctx.globalAlpha=blend((f-.35)/.65)
 pairView(ctx,w,h,s,cam)
 ctx.restore()
 const sides=abs(v)<1e-8?[-1,1]:[Math.sign(v)]
 for(const sign of sides){
 let x=X+sign*D*t
 ctx.save()
 ctx.globalAlpha=1-blend((f-.71)/.29)
 circle(ctx,x,Y,R,css(dim,.3))
 shell(ctx,cam,x,Y,r*R,v)
 let dot=pos(cam,x,Y,r*R)(...s.direction)
 path(ctx,[[x,Y],dot],css(white,.62),1)
 lamp(ctx,dot,white)
 ctx.restore()
 }
 // Heights are not additional axes on screen. Each small sphere slides into its half.
 if(f<.95)for(let j=0;j<=12;j++){
 let u=j/6-1,sign=j<6?-1:1
 const k=blend((f-.07*abs(u))/.7)
 let z=Math.min(h*.044,Math.min(w*.412,h*.735)/12.2)
 let x=X+(1-k)*u*Math.min(w*.412,h*.735)+k*sign*D,y=(1-k)*h*.927+k*h*.475
 let rr=(z*(1-k)+R1*k)*sqrt(1-u*u),c=sign<0?mint:gold
 const opacity=(1-a)*(.44-.19*k)
 circle(ctx,x,y,Math.max(rr,1.2),css(c,opacity))
 if(j===6)circle(ctx,2*X-x,y,rr,css(mint,opacity*k))
 }
}

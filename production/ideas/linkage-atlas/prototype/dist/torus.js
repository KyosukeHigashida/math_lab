// Duplicate seam vertices so each triangle interpolates the angles locally.
import {tau} from './model.js'
const N=120,M=56
export const id=(i,j)=>i*(M+1)+j
const count=id(N+1,0),tri=[],at=[],xyz=new Float32Array(3*count),weld=[]
for(let i=0;i<=N;i++)for(let j=0;j<=M;j++){
 const u=tau*i/N,v=tau*j/M,r=.674+.256*Math.cos(v)
 const a=id(i,j),b=id(i+1,j)
 at.push([u,v])
 xyz.set([r*Math.cos(u),r*Math.sin(u),.256*Math.sin(v)],3*a)
 if(i<N&&j<M)tri.push(a,b,b+1,a,b+1,a+1)
}
for(let i=0;i<=N;i++)weld.push([id(i,0),id(i,M)])
for(let j=0;j<=M;j++)weld.push([id(0,j),id(N,j)])
export const ringMesh={count,tri,at,xyz,weld,sheets:1,N,M}
const wrap=(v,n)=>((v/tau%1+1)%1)*n
export function onRing([u,v]){
 const x=wrap(u,N),y=wrap(v,M),i=Math.floor(x),j=Math.floor(y),f=x-i,h=y-j
 const a=id(i,j),b=id(i+1,j)
 return f>=h?{ids:[a,b,b+1],weights:[1-f,f-h,h]}:{ids:[a,b+1,a+1],weights:[1-h,f,h-f]}
}

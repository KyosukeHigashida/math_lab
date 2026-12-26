'use strict';
// Material coordinates: radius r and arc length u along the unit rim.
const Paper=(()=>{
const tau=2*Math.PI,cos=Math.cos,sin=Math.sin,clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x));
function smooth(x,a=0,b=1){x=clamp((x-a)/(b-a));return x*x*(3-2*x)}
function roll(angle,r,u){
 const x=r*cos(u),y=r*sin(u);
 return angle<1e-6?[x,y,0]:[sin(x*angle)/angle,y,(1-cos(x*angle))/angle];
}
// A cone over a closed spherical curve. Arc length parametrisation gives
// |Xr|=1, |Xu|=r, Xr.Xu=0 including while the slit is opening.
const N=1024,step=tau/N,table=new Float64Array(N+1),s2=[],c2=[],cache=new Map();
for(let i=0;i<N;i++){s2[i]=sin(2*(i+.5)*step);c2[i]=cos(2*(i+.5)*step)}
function length(a){
 let s=0;
 for(let i=0;i<N;i++){
   const z=2*a*s2[i],c=cos(a*c2[i]);
   table[i+1]=s+=Math.sqrt(z*z+c*c)*step;
 }
 return s;
}
function solve(d){
 if(!cache.has(d)){
   let a=0,b=1.15;
   for(let i=0;i<35;i++){const m=(a+b)/2;if(length(m)>tau+d)b=m;else a=m}
   cache.set(d,(a+b)/2);
 }
 return cache.get(d);
}
function wave(d,t){
 const a=solve(d)*t,total=length(a),arc=table.slice();
 return u=>{
   let l=0,h=N,v=((u%total)+total)%total;
   while(h-l>1){let m=(l+h)>>1;if(arc[m]<v)l=m;else h=m}
   const p=step*(l+(v-arc[l])/(arc[h]-arc[l])),z=a*cos(2*p);
   return [cos(p)*cos(z),sin(p)*cos(z),sin(z)];
 };
}
function shape(mode,d,f){
 if(mode===0)return u=>roll(1.56*f,1,u);
 if(mode===1){
   let h=Math.sqrt(1-(1-d/tau)**2)*f,k=Math.sqrt(1-h*h);
   return u=>[k*cos((u-Math.PI)/k+Math.PI),k*sin((u-Math.PI)/k+Math.PI),-h]
 }
 let w=wave(d,f);
 return u=>w(u-tau-d/2);
}
function phases(ch,m,p){
 if(ch===2)return {fold:1,out:0,ink:1,glass:0};
 if(ch===1)return {fold:1-smooth(p,.13,.93),out:m===1?1:0,ink:1,glass:smooth(p,0,.22)};
 if(m===0)return {fold:smooth(p),out:0,ink:0,glass:0};
 return m===1?{fold:smooth(p,.42,.97),out:smooth(p,.09,.39)+.45*smooth(p,.43,.96),ink:smooth(p,0,.1),glass:0}:
 {fold:smooth(p,.08,.65),out:1-smooth(p,.58,.96),ink:1,glass:0};
}
function measure(m,d,r){let a=tau+[0,-d,d][m];return [a*r,a*r*r/2]}
return {shape,roll,measure,phases,tau,smooth,clamp};
})();
if(typeof module!=='undefined')module.exports=Paper;

const logo = document.getElementById('brand');
const wave = logo.querySelector('path#wave');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const delay=.72, period=.86, omega=2*Math.PI/period, decay=1.55;
const ease=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)};
let value=0, target=0, last=null,clock=0,held=null,start=0;
let gain=1,ring=null,returnAt=Infinity;
// Uniform cubic B-spline. The three controls around each endpoint are
// collinear and constant. The zigzag has the same first and second jets.
function pathFor(t,g){
  const a=-10+43*g,b=-6+67*g,c=-2+33*g;
  const p=[-250/3,-50,-50/3,a,b,c,-c,-b,-a,50/3,50,250/3];
  const zig=[-50,50,-50,50];
  function point(i,j,y){
    const u=(3*i+j)/27, k=Math.floor(i/3),f=3*u-k;
    const z=zig[k]+f*(zig[k+1]-zig[k]);
    const fixed=i===0&&j<3||i===8&&j>0;
    return (811+194*u)+' '+(716+(fixed?z:z+t*(y-z)));
  }
  let path='M811 666';
  for(let i=0;i<9;i++){
    const q=p[i+1],r=p[i+2];
    path+=' C'+point(i,1,(2*q+r)/3)+' '+point(i,2,(q+2*r)/3)+' '+point(i,3,(q+4*r+p[i+3])/6);
  }
  return path;
}
function choose(v){
  target=v;returnAt=Infinity;ring=null;
  if(last===null){
    last=performance.now();
    requestAnimationFrame(loop);
  }
}
function press(e){
  if(held!==null)return;
  held=e.pointerId??'key';start=clock;
  choose(1);
  if(e.pointerId!=null)logo.setPointerCapture?.(e.pointerId);
}
function release(e){
  if(held===null || (e.pointerId!=null && held!==e.pointerId))return;
  held=null;
  if(clock-start>=delay&&!reduced.matches)ring={time:clock,angle:omega*(clock-start-delay)};
  else returnAt=clock+.6;
}
// Match displacement and velocity of the driven mode at release.
function free(angle,t){
  const a=Math.cos(angle),b=decay/omega*a-Math.sin(angle);
  return Math.exp(-decay*t)*(a*Math.cos(omega*t)+b*Math.sin(omega*t));
}
function loop(now){
  const dt=last===null?0:Math.min(.1,(now-last)/1000);last=now;clock+=dt;
  if(clock>=returnAt)choose(0);
  value+=(target-value)*(1-Math.exp(-dt/.16));
  if(Math.abs(value-target)<.0001)value=target;
  gain+=(1-gain)*(1-Math.exp(-dt/.12));
  if(held!==null&&clock-start>=delay&&!reduced.matches){
    value=1;gain=Math.cos(omega*(clock-start-delay));
  }
  if(ring){
    const age=clock-ring.time,back=ease((age-2.15)/.95);
    gain=(1-back)*free(ring.angle,age)+back;
    value=1-back;
    if(back===1){ring=null;target=0}
  }
  wave.setAttribute('d',pathFor(value,gain));
  if(held!==null||ring||returnAt!==Infinity||value!==target)requestAnimationFrame(loop);
  else last=null;
}
logo.onpointerenter=e=>{if(e.pointerType==='mouse'&&held===null&&!ring)choose(1)};
logo.onpointerleave=e=>{if(e.pointerType==='mouse'&&held===null&&!ring&&returnAt===Infinity)choose(0)};
logo.onpointerdown=press;
logo.onpointerup=logo.onpointercancel=logo.onlostpointercapture=release;
logo.oncontextmenu=e=>e.preventDefault();
logo.onkeydown=e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();press(e)}};
logo.onkeyup=e=>{if(held==='key')release(e)};
logo.onblur=()=>release({});
window.addEventListener('blur',()=>release({}));

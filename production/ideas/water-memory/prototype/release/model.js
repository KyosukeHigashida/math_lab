// A tick is 10 ms. The four channels store actual pulses, including gaps.
// 1 = starting water, 2 = feedback. The common line may carry both.
function circuit(){
 const line=n=>({a:new Uint8Array(n),i:0,count:0});
 const prime=line(45),pilot=line(15),run=line(40),back=line(90),exit=line(46);
 function send(p,v){
  const last=p.a[p.i];
  p.count+=Number(!!v)-Number(!!last);
  p.a[p.i]=v;p.i=(p.i+1)%p.a.length;
  return last;
 }
 const s={prime,pilot,run,back,exit,t:0,pressure:0,cut:0,held:false,age:0,source:0,q:false,drop:0,
  press(){if(!s.cut&&!s.held){s.held=true;s.age=0}},
  lift(){s.held=false},
  clear(){s.lift();s.cut=220},
  step(){
   if(s.held)s.age++;
   const fresh=send(prime,+s.held);
   const old=back.a[back.i];
   s.source=send(pilot,fresh|old);
   s.pressure=Math.min(30,Math.max(0,s.pressure+(s.source?1:-1)));
   s.q=!s.cut&&s.pressure>=24;
   const branch=send(run,+s.q);
   send(back,branch*2);
   s.drop=send(exit,branch);
   if(s.cut)s.cut--;
   s.t++;
  },
  get still(){return !s.held&&!s.cut&&!s.pressure&&!s.drop&&![prime,pilot,run,back,exit].some(p=>p.count)},
  get latched(){return !s.cut&&s.q&&s.pressure===30&&run.count===40&&back.count===90&&pilot.count===15&&s.source===2&&!prime.count}
 };
 return s;
}
if(typeof module!=='undefined')module.exports=circuit;

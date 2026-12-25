const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const js=fs.readFileSync(__dirname+'/index.html','utf8').split('<script>')[1].split('// One scene')[0];
const hold=vm.runInNewContext(js+';hold',{document:{getElementById:()=>null}});
for(const dt of [.005,.016,.025]){
 const s=hold(),{m,go,reset,prime,pilot,fb,out}=s.model;
 // Orthogonal path lengths less rounded corners, within 2 units.
 s.pipes.forEach((p,i)=>p.len=[302,54,273,200,169,521,107][i]);
 const advance=t=>{for(let j=0;j<t/dt;j++){
  const prev=m.pressure,wet=pilot.out;
  s.step(dt);
  assert(Math.abs(m.pressure-Math.min(1,Math.max(0,prev+(wet?1:-1)*2.9*dt)))<1e-8);
  for(const p of s.pipes)for(const [a,b] of p.spans)assert(a>=0&&a<=b&&b<=1);
 }};
 // The ideal fixed points are the two bits with supply on, only zero without it.
 const check=q=>{assert.equal(+out.out,q);assert.equal(+fb.out,q);assert.equal(m.pressure,q);assert(!prime.out&&m.start===0)};
 advance(1);check(0);go();advance(.25);assert(!pilot.out);advance(1.6);assert(out.out&&!fb.out);
 advance(1);assert(!m.start&&prime.out&&fb.out);advance(12);check(1);
 reset();advance(.1);go();assert(!m.start);advance(6);check(0);
 go();advance(.3);reset();advance(7);check(0);
 go();advance(8);check(1);
}
console.log('feedback, overlap, residual, reset, interruption and restart passed');

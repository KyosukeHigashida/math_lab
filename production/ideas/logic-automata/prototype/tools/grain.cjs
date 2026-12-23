// Tileable multiscale grain. The surface is baked once to avoid live SVG noise filters.
const fs=require('node:fs'),zlib=require('node:zlib');
let seed=971;const rand=()=>((seed=1664525*seed+1013904223>>>0)/4294967296)-.5
function field(w,h){
 const grid=Float32Array.from({length:w*h},rand)
 return (x,y)=>{x=(x+4)%1*w;y=(y+4)%1*h;const u=x|0,v=y|0,a=x-u,b=y-v;
 const at=(i,j)=>grid[(j%h)*w+i%w];return (1-b)*((1-a)*at(u,v)+a*at(u+1,v))+b*((1-a)*at(u,v+1)+a*at(u+1,v+1))}
}
const u32=x=>{const b=Buffer.alloc(4);b.writeUInt32BE(x>>>0);return b}
function chunk(t,b){const p=Buffer.concat([Buffer.from(t),b]);let c=-1;for(const x of p){c^=x;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1}return Buffer.concat([u32(b.length),p,u32(~c)])}
function png(name,size,shade){
 const b=Buffer.alloc(size*(size+1));for(let i=0;i<size**2;i++){const u=i%size,v=i/size|0;b[i+v+1]=Math.max(0,Math.min(255,Math.round(shade(u/size,v/size))))}
 fs.writeFileSync('dist/'+name+'.png',Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.concat([u32(size),u32(size),Buffer.from([8,0,0,0,0])])),chunk('IDAT',zlib.deflateSync(b)),chunk('IEND',Buffer.alloc(0))]))
}
const f=[3,8,22,72,150].map(s=>field(s,s)),grain=field(12,320),wood=field(6,110),warp=field(5,4)
png('enamel',384,(x,y)=>214+f.reduce((v,q,i)=>v+q(x,y)*[36,21,12,12,15][i],0)+rand()*53);
png('walnut',512,(x,y)=>{let t=y+.014*warp(x,y)+.004*f[1](x,y);return 122+wood(x,t)*85+Math.sin(t*220)*14+grain(x,t)*53+rand()*36+f[0](x,y)*62});

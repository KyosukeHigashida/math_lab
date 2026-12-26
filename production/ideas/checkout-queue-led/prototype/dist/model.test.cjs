const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm'), path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
class Node{constructor(name,id=''){this.name=name;this.map={};this.children=[];this.id=id;}setAttribute(k,v){this.map[k]=v;}removeAttribute(k){delete this.map[k];} append(c){this.children.push(c);} querySelector(k){this[k]??=new Node('path');return this[k];}
get markup(){let h=this.innerHTML.replace(/class="(leg|basket)"/g,(_,k)=> 'class="'+k+'" '+Object.entries(this['.'+k].map).map(([a,b])=>a+'="'+b+'"').join(' '));return '<g '+Object.entries(this.map).map(([a,b])=>a+'="'+b+'"').join(' ')+'>'+h+'</g>';}}
const nodes={};const doc={querySelector:k=>nodes[k]??=new Node('',k),createElementNS:(_,k)=>new Node(k),body:{classList:{add(){}}},addEventListener(){}};
const ctx={document:doc,location:{search:'?screen=1&still=1'},URLSearchParams,matchMedia:()=>({matches:false}),requestAnimationFrame:()=>0,cancelAnimationFrame(){},window:{}};
vm.runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1],ctx);
const q=ctx.window.queuePreview, rows=JSON.parse(JSON.stringify(q.trace));
assert.equal(rows.length,14);
for(let k=1;k<rows.length;k++){assert.equal(new Set(rows[k]).size,12);for(let i=0;i<12;i++){assert.equal(rows[k][i]-rows[k-1][i],rows[k-1].includes(rows[k-1][i]+1)?0:1);}assert.equal(rows[k].findIndex((x,i)=>x>i),Math.max(0,12-k));}
const sampleSVG=(t,c)=>{q.frameAt(t,c);return html.match(/<svg id="art"[\s\S]*?<\/svg>/)[0].replace('viewBox="0 0 1600 100"','width="1600" height="100" viewBox="0 0 1600 100"').replace('<g id="scene">','<g id="scene" opacity="'+nodes['#scene'].map.opacity+'">').replace('<g id="people"></g>','<g id="people">'+nodes['#people'].children.map(x=>x.markup).join('')+'</g>').replace(/(id="lamp"[^>]*fill=")[^"]+/, '$1'+nodes['#lamp'].map.fill);};
for(const t of [0,1.8,4.25,8,12,14.99]){const a=sampleSVG(t,'A'),b=sampleSVG(t,'B');assert.equal(a.replace('M14 62H26L24 72H16Z','M14 62H26L24 72H16Z'),b.replace('M14 62 Q20 56 26 62 L22 73 L18 73 Z','M14 62H26L24 72H16Z'));assert.equal((b.match(/Q20 56 26/g)||[]).length,1);}
for(let i=1;i<450;i++){const a=q.sample((i-1)/30),b=q.sample(i/30);assert(a.every(([x],k)=>b[k][0]>=x-1e-9));}
if(process.argv[2]==='frames')for(const c of ['A','B']){fs.mkdirSync(path.join(__dirname,c),{recursive:true});for(let i=0;i<450;i++)fs.writeFileSync(path.join(__dirname,c,String(i).padStart(4,'0')+'.svg'),sampleSVG(i/30,c));}
console.log('PASS: motion trace, no overlap/backtracking, A/B differ only in one basket');

const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const src=read('../dist/memory.js');
const core=src.slice(0,src.indexOf('function nandLatch(')).replace(/(const modes=\[\s*\['自己保持'.*?\n)[\s\S]*?\n\];/,'$1];')
 .replace("this.svg.addEventListener('click'", "if(false)this.svg.addEventListener('click'")
 .replace("this.svg.addEventListener('keydown'", "if(false)this.svg.addEventListener('keydown'")
 .replace("t-last<30","t-last<14");
if(!core.includes('function hold()')||core.includes('function nandLatch'))throw Error('Review upstream source');
const html=read('frame.html').replace('/*scene*/',()=>core+'\n'+read('trace.js'));
fs.writeFileSync(path.join(process.argv[2]||__dirname,'index.html'),html);

// node test.cjs <temporary web root> [sampler path]. Do not deploy check.html.
const fs=require('node:fs'),path=require('node:path');
const run=fs.readFileSync(process.argv[3]||path.join(__dirname,'../../../../../tests/interaction-quality.mjs'),'utf8').replace(/^export /gm,'')+'\n'+fs.readFileSync(path.join(__dirname,'scenario.js'),'utf8');
fs.writeFileSync(path.join(process.argv[2],'check.html'),`<style>body{margin:0}iframe{border:0}pre{position:fixed;bottom:0;right:0;background:white;pointer-events:none;max-width:300px;white-space:pre-wrap}</style>
<iframe></iframe><pre>testing</pre><script>
const frame=document.querySelector("iframe");[frame.width,frame.height]=location.search.slice(1).split('x');
frame.onload=()=>{const d=frame.contentDocument,s=d.createElement('script');s.textContent=${JSON.stringify(run)};d.body.append(s)};frame.src='index.html';
</script>`);

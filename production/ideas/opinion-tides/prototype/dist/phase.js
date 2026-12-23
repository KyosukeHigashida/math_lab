'use strict';
function phaseMap(){
  const map=$('map'),field=$('field'),ctx=field.getContext('2d');
  const raster=document.createElement('canvas');
  let key='',worker,timer,ready=false,active=null,box;
  const available=()=>1000-sum(S.a);
  function size(){
    const w=map.clientWidth,h=map.clientHeight;
    if(!w||!h)return;
    const d=Math.min(devicePixelRatio,2);
    field.width=Math.round(w*d);field.height=Math.round(h*d);
    ctx.setTransform(d,0,0,d,0,0);
    box={w,h,left:46,bottom:h-26,width:w-66,height:h-40};
    paint();position();
  }
  function paint(){
    if(!box)return;
    const {w,h,left:l,bottom:d,width:w0,height:h0}=box;
    ctx.clearRect(0,0,w,h);
    const f=available(),r=l+w0,u=d-h0;
    if(!f){
      label(ctx,'全員が固定支持者です',w/2,h/2,'#ccdce1','center',15);
      return;
    }
    ctx.save();
    ctx.beginPath();ctx.moveTo(l,d);ctx.lineTo(l,u);ctx.lineTo(r,d);ctx.closePath();
    ctx.fillStyle='#213544';ctx.fill();ctx.clip();
    if(ready)ctx.drawImage(raster,l,u,w0,h0);
    for(let j=1;j<4;j++){
      const x=l+w0*j/4,y=d-h0*j/4;
      line(ctx,[[x,d],[x,u]],'#fff',1,.2);
      line(ctx,[[l,y],[r,y]],'#fff',1,.2);
    }
    ctx.restore();
    line(ctx,[[l,d],[l,u],[r,d],[l,d]],'#cfedf4',1,.75);
    label(ctx,'0',l-9,d+11);
    const count=f<4?1:f%4===0?4:f%2===0?2:1;
    for(let j=1;j<=count;j++){
      const v=fmt(f*j/count)+'%';
      label(ctx,v,l-8,d-h0*j/count,'#b5cbd6','right');
      label(ctx,v,l+w0*j/count,d+15,'#b5cbd6');
    }
  }
  function position(){
    if(!box)return;
    const {left,bottom,width,height}=box,f=available()||1;
    $('marker').style.left=(left+width*S.c/f)+'px';
    $('marker').style.top=(bottom-height*S.b/f)+'px';
    $('hint').textContent=available()?'色は最終回の首位、灰色は同率。白い輪を動かすと、世論の推移が変わります。':'「人の割合」で固定支持者を減らすと、白い輪を動かせます。';
    $('bval').textContent=fmt(S.b)+'%';$('cval').textContent=fmt(S.c)+'%';
    $('free').textContent='日和見 '+fmt(available()-S.b-S.c)+'%';
    $('endLabel').textContent=N+'回後の首位';
  }
  function update(){
    if(tab!=='phase')return;
    const next=JSON.stringify([S.p,S.a,S.perm,N]);
    if(next===key){position();return}
    key=next;ready=false;clearTimeout(timer);worker?.terminate();
    if(!box)size();
    paint();position();
    if(!available())return;
    const query={key,p:S.p.slice(),a:S.a.slice(),perm:S.perm,N,colors:cols};
    timer=setTimeout(()=>{
      worker=new Worker('phase-worker.js');
      worker.onmessage=({data})=>{
        if(data.key!==key)return;
        raster.width=raster.height=data.size;
        raster.getContext('2d').putImageData(new ImageData(data.pixels,data.size),0,0);
        ready=true;paint();
      };
      worker.postMessage(query);
    },45);
  }
  function report(p){
    if(tab!=='phase')return;
    const {first,index}=resultOf(p);
    const leaders=p.map((v,i)=>first-v<1e-10?names[i]:'').filter(Boolean);
    $('winner').classList.toggle('tied',index<0&&leaders.length>=3);
    $('winner').textContent=index<0?(leaders.length===p.length?'全派':leaders.join('・'))+' 同率':names[index]+' 派';
    $('winner').style.color=cols[index]||'#dee7ed';
    $('finalShare').textContent=(100*first).toFixed(1)+'%';
    map.setAttribute('aria-label','天邪鬼 '+fmt(S.c)+'%、バランサー '+fmt(S.b)+'%。左右・上下キーで調整');
  }
  function set(c,b){
    if(S.c===c&&S.b===b)return;
    S.c=c;S.b=b;change();
  }
  function move(e){
    if(active!==e.pointerId||!box)return;
    const rect=map.getBoundingClientRect(),f=available();
    const {c,b}=phasePoint((e.clientX-rect.left-box.left)*f/box.width,
      (box.bottom-e.clientY+rect.top)*f/box.height,f);
    set(c,b);
  }
  map.onpointerdown=e=>{
    if(e.button!==0||active!==null||!available())return;
    active=e.pointerId;map.setPointerCapture(active);move(e);
  };
  map.onpointermove=move;
  map.onpointercancel=map.onlostpointercapture=map.onpointerup=e=>{
    if(e.pointerId!==active)return;
    active=null;dirty=repaint=true;
  };
  map.onkeydown=e=>{
    const d=e.shiftKey?1:10,f=available();
    const offsets={ArrowUp:[0,d],ArrowDown:[0,-d],ArrowRight:[d,0],ArrowLeft:[-d,0]};
    if(!offsets[e.key])return;
    e.preventDefault();
    const [x,y]=offsets[e.key];
    set(clamp(S.c+x,0,f-S.b),clamp(S.b+y,0,f-S.c));
  };
  new ResizeObserver(size).observe(map);
  return {update,report,get dragging(){return active!==null}};
}

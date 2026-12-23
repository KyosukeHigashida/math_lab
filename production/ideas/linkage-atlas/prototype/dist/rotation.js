// The scene is still projected by sculpture.js. Only rasterization changes while
// dragging. Use a single context for both views, never read pixels back from it.
const vertex=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in float frontTone;
layout(location=2) in float backTone;
layout(location=3) in float level;
uniform vec3 extent;
uniform int count;
out vec3 shade;
out float depth;
flat out int sheet;
void main(){
  vec2 p=(position.xy+0.5)/extent.xy;
  gl_Position=vec4(2.*p.x-1.,1.-2.*p.y,-position.z/extent.z,1.);
  shade=vec3(frontTone,backTone,level);
  depth=position.z;
  sheet=gl_VertexID/count;
}`
const color=`#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D palette;
uniform vec3 extent;
uniform vec4 marker;
uniform float ratio,fade;
uniform bool live,bands,tinted;
in vec3 shade;
in float depth;
flat in int sheet;
out vec4 pixel;
void main(){
  vec2 pos=vec2(gl_FragCoord.x,extent.y-gl_FragCoord.y)-0.5;
  float tone=gl_FrontFacing?shade.y:shade.x;
  float w=length(vec2(dFdx(shade.z),dFdy(shade.z)))*ratio*.37;
  float contour=floor(shade.z+.5);
  if(live){
    if(bands && w>.001 && w<.38){
      float density=clamp(1.4-w*4.,0.,1.)*min(1.,w*130.);
      tone+=density*(mod(contour,4.)==0.?31.:18.)*clamp(1.25-abs(shade.z-contour)/w,0.,1.);
    }
    uint ix=uint(pos.y)*uint(extent.x)+uint(pos.x);
    tone+=(float(((ix^(ix>>9u))*0x27d4eb2du)>>24u)-128.)*.044;
    if(tinted) tone+=((sheet&1)==1?6.:-6.)+((sheet&4)==4?3.:-3.);
  }
  int i=int(clamp(tone,0.,255.));
  vec3 ink=texelFetch(palette,ivec2(i,8),0).rgb;
  if(!live) ink=mix(texelFetch(palette,ivec2(i,sheet),0).rgb,ink,fade);
  if(marker.w>0.){
    float d=distance(vec3(pos,depth),marker.xyz)/marker.w;
    if(d<2.){
      float edge=clamp((d-.76)*marker.w,0.,1.), light=max(0.,1.-d*1.42);
      float alpha=clamp(max((1.075-d)*marker.w,.26*(2.-d)*(2.-d)),0.,1.);
      ink=mix(ink,vec3(255.,60.+light*91.+edge*166.,25.+light*36.+edge*139.)/255.,alpha);
    }
  }
  pixel=vec4(ink,1.);
}`
// Screen-space ribbons with the same depth bias as the 2D seam/guide strokes.
const lineVertex=`#version 300 es
layout(location=0) in vec3 a;
layout(location=1) in vec3 b;
layout(location=2) in vec4 rgba;
layout(location=3) in vec2 style;
uniform vec3 extent;
out vec4 tint;
out float depth;
void main(){
  vec2 dir=b.xy-a.xy;
  dir/=max(length(dir),.0001);
  vec3 p=gl_VertexID<2?a:b;
  vec2 side=vec2(-dir.y,dir.x)*((gl_VertexID&1)==0?-1.:1.);
  vec2 q=(p.xy+.5+(side*style.x*.5+dir*(gl_VertexID<2?-.35:.35)))/extent.xy;
  gl_Position=vec4(2.*q.x-1.,1.-2.*q.y,-(p.z+style.y)/extent.z,1.);
  depth=p.z;tint=rgba;
}`
const lineFragment=`#version 300 es
precision highp float;
uniform vec4 marker;
uniform vec3 extent;
in vec4 tint;
in float depth;
out vec4 pixel;
void main(){
  vec2 p=vec2(gl_FragCoord.x,extent.y-gl_FragCoord.y)-.5;
  if(distance(vec3(p,depth),marker.xyz)<marker.w)discard;
  pixel=tint;
}`
function create(ink,tables){
 const surface=document.createElement('canvas')
 if(typeof surface.addEventListener!=='function')return null
 const gl=surface.getContext('webgl2',{alpha:true,antialias:true,depth:true,preserveDrawingBuffer:false})
 if(!gl)return null
 surface.addEventListener('webglcontextlost',()=>{render=null})
 function program(v,f){
  const p=gl.createProgram()
  for(const [kind,code] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
   const shader=gl.createShader(kind)
   gl.shaderSource(shader,code);gl.compileShader(shader)
   gl.attachShader(p,shader);gl.deleteShader(shader)
  }
  gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
  const loc={}
  for(const name of ['extent','marker','ratio','fade','count','live','bands','tinted'])loc[name]=gl.getUniformLocation(p,name)
  return {p,loc}
 }
 const main=program(vertex,color),line=program(lineVertex,lineFragment)
 const tex=gl.createTexture()
 gl.bindTexture(gl.TEXTURE_2D,tex)
 const lookup=new Uint32Array(256*9)
 ;[...tables,ink].forEach((row,i)=>lookup.set(row,256*i))
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,9,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(lookup.buffer))
 for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.NEAREST)
 const vao=gl.createVertexArray(),stroke=gl.createVertexArray()
 const vertices=gl.createBuffer(),tones=gl.createBuffer(),levels=gl.createBuffer(),indices=gl.createBuffer(),segments=gl.createBuffer()
 let lastTri,number
 function attribute(i,buffer,width,offset=0,stride=0){
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
  gl.enableVertexAttribArray(i)
  gl.vertexAttribPointer(i,width,gl.FLOAT,false,stride*4,offset*4)
  if(stride)gl.vertexAttribDivisor(i,1)
 }
 gl.bindVertexArray(stroke)
 attribute(0,segments,3,0,12);attribute(1,segments,3,3,12)
 attribute(2,segments,4,6,12);attribute(3,segments,2,10,12)
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL)
 gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
 function upload(buffer,data){
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
  gl.bufferData(gl.ARRAY_BUFFER,data,gl.STREAM_DRAW)
 }
 let data=new Float32Array(2048*12),cursor
 function segment(x,y,z,x1,y1,z1,rgb,alpha,width,bias){
  if(cursor===data.length){
   const old=data;data=new Float32Array(old.length*2);data.set(old)
  }
  data[cursor++]=x;data[cursor++]=y;data[cursor++]=z
  data[cursor++]=x1;data[cursor++]=y1;data[cursor++]=z1
  data[cursor++]=(rgb>>16)/255;data[cursor++]=((rgb>>8)&255)/255;data[cursor++]=(rgb&255)/255
  data[cursor++]=alpha;data[cursor++]=width;data[cursor++]=bias
 }
 return (ctx,W,H,ratio,verts,lum,level,tri,count,sheets,live,bands,tinted,fade,marker,lines)=>{
  if(gl.isContextLost())return false
  if(surface.width!==W||surface.height!==H){
   surface.width=W;surface.height=H;gl.viewport(0,0,W,H)
  }
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  gl.bindVertexArray(vao)
  if(tri!==lastTri){
   const index=new Uint16Array(tri.length*sheets)
   for(let k=0;k<sheets;k++)for(let i=0;i<tri.length;i++)index[k*tri.length+i]=tri[i]+k*count
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,index,gl.STATIC_DRAW)
   attribute(0,vertices,3);attribute(1,tones,1);attribute(2,tones,1,count*sheets);attribute(3,levels,1)
   number=index.length;lastTri=tri
  }
  upload(vertices,verts);upload(tones,lum);upload(levels,level)
  function use({p,loc}){
   gl.useProgram(p)
   gl.uniform3f(loc.extent,W,H,4*Math.max(W,H))
   gl.uniform4fv(loc.marker,marker)
  }
  use(main)
  const u=main.loc
  gl.uniform1i(u.count,count);gl.uniform1f(u.ratio,ratio);gl.uniform1f(u.fade,fade)
  gl.uniform1i(u.live,live);gl.uniform1i(u.bands,bands);gl.uniform1i(u.tinted,tinted)
  gl.drawElements(gl.TRIANGLES,number,gl.UNSIGNED_SHORT,0)
  cursor=0;lines(segment)
  if(cursor){
   use(line);gl.bindVertexArray(stroke)
   upload(segments,data.subarray(0,cursor))
   gl.depthMask(false);gl.enable(gl.BLEND)
   gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,cursor/12)
   gl.disable(gl.BLEND);gl.depthMask(true)
  }
  if(gl.isContextLost())return false
  ctx.globalCompositeOperation='copy'
  try{ctx.drawImage(surface,0,0)}
  catch{render=null;return false}
  finally{ctx.globalCompositeOperation='source-over'}
  return true
 }
}
let render
export function prepareRotation(ink,tables){
 if(render===undefined){
  try{render=create(ink,tables)}catch{render=null}
 }
 return render
}

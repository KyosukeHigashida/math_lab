import {tau,cos,sin,add,mul,clamp,wrap,abs} from './model.js'
export const white=[251,254,243],mint=[88,247,222],gold=[255,167,94],violet=[172,149,255]
const palette=[[93,242,218],[42,191,225],[88,136,250],[166,133,248],[235,124,185],[255,150,103],[255,215,142],[118,236,185]]
export function color(p){
 let t=wrap(p+.2)/tau*palette.length,i=Math.floor(t),u=t-i
 return add(mul(palette[i],1-u),palette[(i+1)%palette.length],u)
}
export const css=(rgb,a=1)=>'rgba('+rgb.map(x=>Math.round(x)).join(',')+','+a+')'
export function fit(canvas){
 const w=canvas.clientWidth,h=canvas.clientHeight,d=clamp(devicePixelRatio,1.5,2.4)
 if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
 canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
 }
 return {w,h,d}
}
export function clear(canvas){
 const {w,h,d}=fit(canvas),ctx=canvas.getContext('2d')
 ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h)
 return {w,h,d,ctx}
}
export function point(ctx,x,y,r,col,a=1,halo=0){
 if(!Number.isFinite(x+y)||r<=0)return
 if(halo){
 let g=ctx.createRadialGradient(x,y,0,x,y,halo)
 g.addColorStop(0,css(col,.7*a));g.addColorStop(.32,css(col,.22*a));g.addColorStop(1,css(col,0))
 ctx.fillStyle=g;ctx.fillRect(x-halo,y-halo,halo*2,halo*2)
 }
 ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fillStyle=css(col,a);ctx.fill()
}
export function path(ctx,pts,col,width=1,fill=false){
 ctx.beginPath()
 for(let p of pts)ctx.lineTo(...p.slice(0,2))
 if(fill){ctx.fillStyle=col;ctx.fill()}else{ctx.strokeStyle=col;ctx.lineWidth=width;ctx.stroke()}
}
export function renderer(canvas){
 const gl=canvas.getContext('webgl2',{antialias:true,alpha:true,premultipliedAlpha:true})
 if(!gl)return cpu(canvas)
 const program=gl.createProgram()
 function shader(type,src){
 let sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh)
 if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
 gl.attachShader(program,sh)
 }
 shader(gl.VERTEX_SHADER,`#version 300 es
 precision highp float;
 layout(location=0) in vec3 center;
 layout(location=1) in vec3 e1;
 layout(location=2) in vec3 e2;
 layout(location=3) in vec3 tint;
 layout(location=4) in vec3 attr;
 uniform vec2 size;
 uniform float depth;
 uniform float time;
 uniform int count;
 out vec3 rgb;
 out float side;
 void main(){
 int j=gl_VertexID/2;
 float a=6.2831853*float(j)/float(count);
 vec3 q=cos(a)*e1+sin(a)*e2;
 vec3 tangent=-sin(a)*e1+cos(a)*e2;
 vec3 p=center+q;
 vec2 n=normalize(vec2(-tangent.y,tangent.x)+vec2(0.00001));
 side=2.*float(gl_VertexID%2)-1.;
 float near=clamp(.5+.56*p.z/depth,0.,1.);
 float w=attr.x*(.76+.34*near);
 vec2 offset=n*side*(w+.55);
 gl_Position=vec4(2.*(p.xy+offset)/size,-.12*p.z/depth,1.);
 float gleam=pow(max(0.,cos(a-time-attr.y)),34.);
 float light=.38+.62*near+.14*sin(a-.65)+.34*gleam;
 rgb=(tint*light+vec3(.24,.24,.20)*gleam)*attr.z;
 }`)
 shader(gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;
 in vec3 rgb;
 in float side;
 out vec4 outColor;
 void main(){
 float u=abs(side);
 float a=1.-smoothstep(.48,1.,u);
 vec3 c=rgb*(1.-.36*u)+max(rgb-.52,0.)*.34*exp(-16.*pow(abs(side-.15),2.));
 outColor=vec4(c*a,a);
 }`)
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program);let buf=gl.createBuffer()
 gl.bindBuffer(gl.ARRAY_BUFFER,buf)
 for(let i=0;i<5;i++){
 gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,60,12*i);gl.vertexAttribDivisor(i,1)
 }
 let loc=s=>gl.getUniformLocation(program,s)
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL)
 return (rings,w,h,depth,time)=>{
 fit(canvas);gl.viewport(0,0,canvas.width,canvas.height)
 gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
 if(!rings.length)return
 gl.uniform2f(loc('size'),w,h);gl.uniform1f(loc('depth'),depth);gl.uniform1f(loc('time'),time)
 let n=rings.length<6?512:224
 gl.uniform1i(loc('count'),n)
 let data=new Float32Array(rings.flatMap(x=>[...x.o,...x.u,...x.v,...mul(x.col,1/255),x.width,.43*sin(x.f.p),x.light]))
 gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW)
 gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,(n+1)*2,rings.length)
 }
}
// CPU fallback also handles devices where the preview has disabled WebGL.
function cpu(canvas){
 return (rings,w,h,depth,time)=>{
 const {ctx}=clear(canvas);ctx.translate(w/2,h/2);ctx.scale(1,-1);ctx.lineCap='round'
 const groups=Array.from({length:96},()=>[])
 for(const b of rings){
 const n=rings.length>8?112:288
 let q=add(b.o,b.u)
 for(let j=1;j<=n;j++){
 let t=tau*j/n,p=add(add(b.o,b.u,cos(t)),b.v,sin(t)),z=clamp(.5+.53*(p[2]+q[2])/2/depth,0,1)
 groups[Math.floor(95*z)].push([q,p,b,z,t]);q=p
 }}
 for(let g of groups)for(let [q,p,b,z,t] of g){
 let k=.38+.62*z+.14*sin(t-.65)+.34*Math.max(0,cos(t-time-.43*sin(b.f.p)))**34
 ctx.strokeStyle=css(mul(b.col,b.light*k));ctx.lineWidth=2*b.width*(.76+.34*z)
 ctx.beginPath();ctx.moveTo(q[0],q[1]);ctx.lineTo(p[0],p[1]);ctx.stroke()
 }
 }
}

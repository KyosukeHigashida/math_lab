// WebGL drawing of the same road twice: painted on the pleated surface, and on
// the ground as measured from the traveller (the exponential map at their feet).
import {openness} from './occlusion.js';
const {PI,cos,sin,cosh,sinh,hypot}=Math;

export const look={
 roadHalf:.13,       // half-width of the road, in the surface's own length unit
 markEvery:.5,       // spacing of the marks along the road
 ridge:[.975,.93,.85],valley:[.27,.56,.57],back:[.085,.24,.29],backLift:[.16,.39,.43],
 road:[.93,.275,.14],mark:[1,.985,.94],ink:[.07,.15,.18],
 wheel:.125,tyre:.024, // wheel radius and half-thickness; the wheels run on the road's two edges
 cameraDistance:15,cameraScale:.338,
};
const v3=a=>`vec3(${a.map(x=>x.toFixed(4))})`;

const paint=`#version 300 es
precision highp float;
uniform vec3 P,T,L;       // the traveller's frame on the hyperboloid
uniform float k,from,to,radius,ghost;
float lor(vec3 a,vec3 b){return a.z*b.z-a.x*b.x-a.y*b.y;}
float edge(float d,float w){return clamp(.5-d/w,0.,1.);}
vec3 cloth(float r,float t){
 float fold=.5+.5*sin(8.*t)*smoothstep(0.,1.5,r);
 return mix(${v3(look.valley)},${v3(look.ridge)},fold);
}
// Rings at equal distances from the centre, faded where they crowd together.
float ring(float r){
 float x=r*2.,w=fwidth(x)*.9;
 return edge(abs(x-round(x))-w*.35,w)*clamp(1.4-3.*w,0.,1.)*step(.3,r);
}
vec3 way(vec3 q,vec3 base,float strength){
 // Distance to the road and arc length along it, in closed form.
 float m=sqrt(1.-k*k),d=lor(P*k+L,q)-k;
 float s=atanh(clamp(-lor(T,q)/lor((P+k*L)/m,q),-.999999,.999999))/m;
 float w=max(fwidth(d),1e-5);
 vec3 c=base;
 if(ghost>0.){
  float g=lor(L,q),u=atanh(clamp(-lor(T,q)/lor(P,q),-.999999,.999999)),gw=max(fwidth(g),1e-5);
  float dash=step(.45,fract(u*5.));
  c=mix(c,${v3(look.ink)},ghost*dash*edge(abs(g)-max(.012,gw*.9),gw));
 }
 float body=edge(abs(d)-${look.roadHalf.toFixed(3)},w);
 float gone=edge(s,max(fwidth(s),1e-5));
 vec3 ahead=mix(c,${v3(look.road)},.46);
 ahead=mix(ahead,${v3(look.road)},edge(${(look.roadHalf*.80).toFixed(3)}-abs(d),w)*.9);
 vec3 road=mix(ahead,${v3(look.road)},gone);
 float n=(s-from)/${look.markEvery.toFixed(2)},near=abs(n-round(n))*${look.markEvery.toFixed(2)};
 float fs=max(fwidth(s),1e-5);
 float dot=edge(length(vec2(near,d))-.036,max(w,fs));
 road=mix(road,${v3(look.mark)},dot*step(.5,round(n)));
 return mix(c,road,body*strength);
}
`;
const clothVertex=`#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec3 h;layout(location=3) in vec2 open;
uniform mat3 turn;uniform vec3 lens;
out vec3 N,Q,E;out vec2 O;
void main(){
 vec3 v=turn*p;N=turn*n;Q=h;O=open;E=vec3(0,0,lens.z)-v;
 float w=1.-v.z/lens.z;
 gl_Position=vec4(v.xy*lens.xy,-v.z*.12,w);
}`;
const clothFragment=paint+`
in vec3 N,Q,E;in vec2 O;out vec4 color;
void main(){
 vec3 q=Q/sqrt(max(lor(Q,Q),1e-6));
 float r=acosh(max(q.z,1.)),t=atan(q.y,q.x);
 vec3 e=normalize(E),n=normalize(N);
 float side=gl_FrontFacing?1.:0.;n*=side*2.-1.;
 float open=side>.5?O.x:O.y;
 float lift=.5+.5*sin(8.*t)*smoothstep(0.,1.5,r);
 vec3 c=cloth(r,t);
 // At a fold's outline the mesh lets slivers of the far face through; let them
 // take the near face's colour instead of flickering dark.
 if(side<.5)c=mix(c,mix(${v3(look.backLift)},${v3(look.back)},lift),smoothstep(.03,.2,dot(n,e)));
 c=mix(c,side>.5?vec3(.16,.36,.38):vec3(.45,.68,.68),ring(r)*(side>.5?.30:.22));
 c=way(q,c,side>.5?1.:.62);
 float sun=max(0.,dot(n,normalize(vec3(-.46,.72,.62))));
 float fill=.5+.5*n.y;
 float shade=mix(.42,1.,open)*(.62+.16*fill)+.42*sun*smoothstep(.10,.7,open);
 float rim=pow(1.-max(0.,dot(n,e)),3.);
 // Shadows deepen the cloth's own colour, so that the pale folds do not turn grey.
 float dim=1.-clamp(shade,0.,1.);
 c=pow(c,vec3(1.+1.3*dim)*vec3(1.03,1.,1.05))*(1.-.42*dim)*max(1.,shade);
 c+=rim*open*(side>.5?.10:.13)*vec3(.9,1.,1.);
 vec3 half_=normalize(normalize(vec3(-.46,.72,.62))+e);
 c+=.10*pow(max(0.,dot(n,half_)),36.)*open;
 float w=min(fwidth(r),.03);
 c=mix(c,vec3(.99,.97,.91),edge(radius-r-.018,max(w,.004))*.9);
 color=vec4(c,1);
}`;
// The whole ground in one quad; every pixel is a direction and a distance.
const groundVertex=`#version 300 es
layout(location=0) in vec3 p;out vec2 uv;void main(){uv=p.xy;gl_Position=vec4(p.xy,.999,1);}`;
const groundFragment=paint+`
in vec2 uv;uniform vec4 eye;uniform float aspect;out vec4 color; // height, back, pitch, zoom
void main(){
 vec3 ray=vec3(uv.x*aspect,uv.y,eye.w);
 float fall=ray.y*cos(eye.z)-ray.z*sin(eye.z),ahead=ray.z*cos(eye.z)+ray.y*sin(eye.z);
 float far=eye.x/max(-fall,1e-4);
 vec2 g=vec2(ahead*far-eye.y,-ray.x*far);
 float rho=max(length(g),1e-5);
 float z=min(rho,7.);
 vec3 q=cosh(z)*P+sinh(z)/rho*(g.x*T+g.y*L);
 float r=acosh(max(q.z,1.)),t=atan(q.y,q.x);
 float w=max(fwidth(r),1e-5);
 vec3 c=cloth(r,t);
 c=mix(c,vec3(.16,.36,.38),ring(r)*.34);
 c=way(q,c,1.);
 c=mix(c,vec3(.99,.97,.91),edge(radius-r-.03,w)*.9);
 float a=edge(r-radius,w)*smoothstep(-.0,-.09,fall)*(1.-smoothstep(4.2,6.4,rho));
 if(fall>0.)a=0.;
 c*=mix(.86,1.,smoothstep(0.,1.6,rho));
 color=vec4(c*a,a);
}`;
const plainVertex=`#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec3 c;
uniform mat4 place;uniform mat3 face;uniform float size,grow;out vec3 N,C;
void main(){N=face*n;C=c;gl_Position=place*vec4(p+n*grow,1);gl_PointSize=size;}`;
const plainFragment=`#version 300 es
precision highp float;in vec3 N,C;uniform vec4 tint;uniform float lit,round_;out vec4 color;
void main(){
 float a=tint.a;if(round_>.5){a*=clamp((.5-length(gl_PointCoord-.5))*8.,0.,1.);if(a<.01)discard;}
 float l=lit>.5?.62+.48*max(0.,dot(normalize(N),normalize(vec3(-.4,.75,.55)))):1.;
 vec3 c=lit>.5?C:tint.rgb;
 color=vec4(c*l*a,a);
}`;

function program(gl,vs,fs){
 const p=gl.createProgram();
 for(const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
  const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  gl.attachShader(p,s);
 }
 gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
 const at={};
 for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
  const {name}=gl.getActiveUniform(p,i);at[name]=gl.getUniformLocation(p,name);
 }
 return {p,at};
}
function buffer(gl,sizes,data,index){
 const vao=gl.createVertexArray();gl.bindVertexArray(vao);
 const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW);
 const stride=sizes.reduce((a,x)=>a+x)*4;let o=0;
 sizes.forEach((n,i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,stride,o);o+=4*n});
 if(index){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(index),gl.STATIC_DRAW)}
 return {vao,b,count:index?index.length:data.length*4/stride};
}
function context(canvas){
 const gl=canvas.getContext('webgl2',{antialias:true,alpha:true,premultipliedAlpha:true,preserveDrawingBuffer:true});
 if(!gl)throw Error('この端末では立体を描けません（WebGL 2 が必要です）');
 return gl;
}
function roadUniforms(gl,{at},f){
 gl.uniform3fv(at.P,f.here.q);gl.uniform3fv(at.T,f.here.T);gl.uniform3fv(at.L,f.here.L);
 gl.uniform1f(at.k,f.k);gl.uniform1f(at.from,f.from);gl.uniform1f(at.to,f.to);
 gl.uniform1f(at.radius,f.radius);gl.uniform1f(at.ghost,f.ghost);
}
// Closed shapes as triangles of position, normal, colour.
const paper=look.mark,ink=look.ink,road=look.road;
function blob(size,centre,colour,taper=0){
 const out=[],n=20,m=12;
 const at=(i,j)=>{
  const a=2*PI*i/n,b=PI*j/m-PI/2,round_=x=>Math.sign(x)*Math.abs(x)**.8;
  const x=round_(cos(b)*cos(a)),y=round_(cos(b)*sin(a)),z=round_(sin(b)),w=1-taper*(x+1)/2;
  const v=[x/size[0],y/size[1]/w,z/size[2]],l=hypot(...v);
  return [x*size[0]+centre[0],y*size[1]*w+centre[1],z*size[2]*(1-taper*.5*(x+1)/2)+centre[2],...v.map(q=>q/l),...colour];
 };
 for(let i=0;i<n;i++)for(let j=0;j<m;j++){
  const a=at(i,j),b=at(i+1,j),c=at(i+1,j+1),d=at(i,j+1);out.push(...a,...b,...c,...a,...c,...d);
 }
 return out;
}
// A wheel around the y axis: eight pale lugs on the tread, one of them vermilion,
// so that the turns of the two wheels can be compared.
function wheel(){
 const out=[],n=48,R=look.wheel,h=look.tyre;
 const ring=(r0,y0,r1,y1,normal,colour)=>{
  for(let i=0;i<n;i++){
   const at=(j,r,y)=>{const a=2*PI*j/n,q=normal(a);return [r*cos(a),y,r*sin(a),...q,...colour(i)]};
   const a=at(i,r0,y0),b=at(i+1,r0,y0),c=at(i+1,r1,y1),d=at(i,r1,y1);out.push(...a,...b,...c,...a,...c,...d);
  }
 };
 const lug=i=>i%6<2?(i<2?road:paper):ink,side=s=>()=>[0,s,0];
 ring(R,-h,R,h,a=>[cos(a),0,sin(a)],lug);
 for(const s of [-1,1]){
  ring(R,s*h,R*.74,s*h*1.25,side(s),i=>i<2?road:ink);
  ring(R*.74,s*h*1.25,R*.22,s*h*1.05,side(s),i=>i%12<2?ink:paper);
  ring(R*.22,s*h*1.05,0,s*h*1.05,side(s),()=>ink);
 }
 return out;
}
function vehicle(gl){
 const body=[...blob([.155,.074,.058],[.035,0,.012],paper,.42),...blob([.072,.050,.050],[-.015,0,.058],ink)];
 const axle=blob([.016,look.roadHalf,.016],[0,0,0],ink);
 const hull=buffer(gl,[3,3,3],[...body,...axle]),tyre=buffer(gl,[3,3,3],wheel());
 // pose: hub centres in space and the axes forward, left, up.
 return (at,{hubs,F,U,Lft,turns,size},place,face,ghost)=>{
  const part=(shape,o,f,l,u)=>{
   const k=v=>v.map(x=>x*size);
   gl.uniformMatrix4fv(at.place,false,place(o,k(f),k(l),k(u)));gl.uniformMatrix3fv(at.face,false,face(f,l,u));
   gl.bindVertexArray(shape.vao);gl.drawArrays(gl.TRIANGLES,0,shape.count);
  };
  const middle=hubs[0].map((v,i)=>(v+hubs[1][i])/2);
  const all=()=>{
   part(hull,middle,F,Lft,U);
   hubs.forEach((o,i)=>{
    const c=cos(turns[i]),q=sin(turns[i]);
    part(tyre,middle.map((v,j)=>v+(o[j]-v)*size),F.map((v,j)=>v*c-U[j]*q),Lft,U.map((v,j)=>v*c+F[j]*q));
   });
  };
  gl.uniform1f(at.round_,0);gl.uniform1f(at.lit,0);
  if(ghost){gl.uniform1f(at.grow,0);gl.uniform4f(at.tint,...paper,.4);return all()}
  gl.uniform1f(at.grow,.011);gl.uniform4f(at.tint,...ink,1);
  gl.depthMask(false);part(hull,middle,F,Lft,U);gl.depthMask(true);
  gl.uniform1f(at.grow,0);gl.uniform1f(at.lit,1);all();
 };
}
const mat=(...c)=>new Float32Array(c.flat());

export function outside(canvas,sample,radius){
 const gl=context(canvas),cols=640,rows=80,data=[],index=[];
 for(let i=0;i<=rows;i++)for(let j=0;j<cols;j++){
  const r=radius*i/rows,t=(j+.5)*2*PI/cols,{p,N}=sample(r,t),a=i*cols+j,b=i*cols+(j+1)%cols;
  data.push(...p,...N,sinh(r)*cos(t),sinh(r)*sin(t),cosh(r),openness(r,t,radius,0),openness(r,t,radius,1));
  if(i)index.push(a-cols,a,b,a-cols,b,b-cols);
 }
 const cloth=program(gl,clothVertex,clothFragment),plain=program(gl,plainVertex,plainFragment);
 const mesh=buffer(gl,[3,3,3,2],data,index),car=vehicle(gl);
 const dots=buffer(gl,[3,3],[0,0,0,0,0,0]);
 gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 const D=look.cameraDistance;
 let A,B,C,S,sx,sy;
 const rotate=([x,y,z])=>[A*x-B*y,S*(B*x+A*y)+C*z,-C*(B*x+A*y)+S*z];
 function aim(yaw,pitch){
  A=cos(yaw);B=sin(yaw);C=cos(pitch);S=sin(pitch);
  const w=canvas.width,h=canvas.height,u=look.cameraScale*Math.min(w/1.08,h);
  sx=u/w;sy=u/h;
 }
 // Model placement (columns: forward, left, up, origin) to clip space.
 function clip(o,f,l,n){
  const col=(v,w)=>{const [x,y,z]=rotate(v);return [x*sx,y*sy,-z*.12,w-z/D]};
  return mat(col(f,0),col(l,0),col(n,0),col(o,1));
 }
 return {
  project(p){
   const [x,y,z]=rotate(p),w=1-z/D;
   return [(x*sx/w+1)/2*canvas.clientWidth,(1-y*sy/w)/2*canvas.clientHeight,z];
  },
  aim,
  draw(f){
   gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   gl.useProgram(cloth.p);roadUniforms(gl,cloth,f);
   gl.uniformMatrix3fv(cloth.at.turn,false,mat(rotate([1,0,0]),rotate([0,1,0]),rotate([0,0,1])));
   gl.uniform3f(cloth.at.lens,sx,sy,D);
   gl.bindVertexArray(mesh.vao);gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_INT,0);
   gl.useProgram(plain.p);
   const face=(...v)=>mat(...v.map(rotate));
   gl.depthFunc(gl.GREATER);gl.depthMask(false);
   car(plain.at,f.car,clip,face,true);
   gl.uniform1f(plain.at.lit,0);
   // The hidden part of the road, as dots seen through the cloth.
   gl.bindVertexArray(dots.vao);gl.bindBuffer(gl.ARRAY_BUFFER,dots.b);
   gl.bufferData(gl.ARRAY_BUFFER,f.trail,gl.DYNAMIC_DRAW);
   // Pulled toward the viewer, so that the road on the visible face adds no dots.
   const near=clip([0,0,0],[1,0,0],[0,1,0],[0,0,1]);near[14]-=.012;
   gl.uniformMatrix4fv(plain.at.place,false,near);
   gl.uniform1f(plain.at.round_,1);gl.uniform1f(plain.at.size,3.2*f.ratio);
   gl.uniform4f(plain.at.tint,...look.road,.95);
   gl.drawArrays(gl.POINTS,0,f.trail.length/6);
   gl.depthFunc(gl.LESS);gl.depthMask(true);
   car(plain.at,f.car,clip,face,false);
  },
  destroy(){gl.getExtension('WEBGL_lose_context')?.loseContext()},
 };
}

export function inside(canvas){
 const gl=context(canvas),ground=program(gl,groundVertex,groundFragment),plain=program(gl,plainVertex,plainFragment);
 const quad=buffer(gl,[3],[-1,-1,0,3,-1,0,-1,3,0]),car=vehicle(gl);
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 const height=.84,back=1.28,pitch=.60,zoom=1.5;
 return {
  draw(f){
   const w=canvas.width,h=canvas.height,aspect=w/h;
   gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.disable(gl.DEPTH_TEST);
   gl.useProgram(ground.p);roadUniforms(gl,ground,f);
   gl.uniform4f(ground.at.eye,height,back,pitch,zoom);gl.uniform1f(ground.at.aspect,aspect);
   gl.bindVertexArray(quad.vao);gl.drawArrays(gl.TRIANGLES,0,3);
   gl.enable(gl.DEPTH_TEST);
   // Camera axes: x forward, y left, z up on the ground.
   const c=cos(pitch),s=sin(pitch);
   const col=([x,y,u],o)=>{
    const X=x+(o?back:0),U=u-(o?height:0),depth=X*c-U*s,up=X*s+U*c;
    return [-y*zoom/aspect,up*zoom,depth*1.0-(o?.2:0),depth];
   };
   gl.useProgram(plain.p);
   const place=(o,a,b,u)=>mat(col(a),col(b),col(u),col(o,1));
   // The light stays fixed to the picture: right, up, toward the viewer.
   const face=(...v)=>mat(...v.map(([x,y,u])=>[-y,u*.97+x*.25,-x*.97+u*.25]));
   const w0=look.roadHalf,R=look.wheel;
   car(plain.at,{hubs:[[0,w0,R],[0,-w0,R]],F:[1,0,0],Lft:[0,1,0],U:[0,0,1],turns:f.car.turns,size:f.car.size},place,face,false);
  },
  destroy(){gl.getExtension('WEBGL_lose_context')?.loseContext()},
 };
}

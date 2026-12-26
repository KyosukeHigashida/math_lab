// 二つの WebGL の絵。地図(円盤)とドーナツ。
import { HUES } from "./model.js";
const v3 = a => `vec3(${a.map(v => v.toFixed(3))})`;
export function program(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const o = gl.createShader(t); gl.shaderSource(o, `#version 300 es\nprecision highp float;precision highp int;\n${s}`); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o));
    gl.attachShader(p, o);
  }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
  const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
  return { p, u };
}

export const mapVS = `out vec2 z;void main(){z=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;gl_Position=vec4(z,0,1);}`;
// 画素ごとに、その場所の τ を代表に直して色を決める。model.js の tint と同じ式
export const mapFS = `
in vec2 z;out vec4 o;uniform vec4 M;uniform vec2 me;uniform float px,lamps;
float ds(vec2 a,vec2 b){vec2 d=a-b;return acosh(max(1.,1.+dot(d,d)/(2.*a.y*b.y)));}
float e(float v){v=clamp(v,0.,1.);return v*v*(3.-2.*v);}
void main(){
  float r2=dot(z,z);if(r2>1.){o=vec4(0);return;}
  float n=(1.-z.y)*(1.-z.y)+z.x*z.x;vec2 t=vec2(2.*z.x,1.-r2)/n;
  vec2 u=vec2(M.z*t.x+M.w,M.z*t.y),v=vec2(M.x*t.x+M.y,M.x*t.y);
  t=vec2(dot(v,u),t.y)/dot(u,u);
  for(int i=0;i<40;i++){t.x-=round(t.x);float q=dot(t,t);if(q>=1.)break;t=vec2(-t.x,t.y)/q;}
  float s=sign(t.x),x=abs(t.x),y=t.y;vec2 f=vec2(x,y);
  float a=ds(f,vec2(0,1)),b=ds(f,vec2(.5,.8660254));
  float w=1.+s*2.4*x*(1.-2.*x)*max(0.,1.-1./(x*x+y*y));
  vec3 thin=${v3(HUES.thin)},c=mix(mix(${v3(HUES.square)},${v3(HUES.hex)},e(a/(a+b+1e-6))),thin,e(log(y)/1.7))*w;
  float foot=2.*px/(1.-r2);                       // 1画素が覆う、空間の中での長さ
  float wall=asinh(x/y),line=1.-smoothstep(.5,1.5,wall/foot);
  c=mix(c,vec3(1.,.97,.9),line*.55*exp(-foot*9.));
  c=mix(c,vec3(.77,.45,.36),smoothstep(.25,1.6,foot)); // 細かすぎる所は平均の色へ
  if(lamps>0.){
    c=mix(c,c*.42,lamps);float d=9.;
    for(int i=-1;i<2;i++){vec2 g=vec2(t.x+float(i),t.y);d=min(d,min(ds(g,me),ds(vec2(-g.x,g.y)/dot(g,g),me)));}
    c+=lamps*(vec3(1.,.95,.8)*(1.-smoothstep(.085-foot,.085+foot,d))+vec3(1.,.8,.45)*.8*exp(-d*7.));
  }
  float edge=clamp((1.-sqrt(r2))/px,0.,1.);o=vec4(min(c,1.)*edge,edge);
}`;

export const ringVS = `
layout(location=0)in vec4 P;layout(location=1)in vec3 N;layout(location=2)in vec2 C;
uniform mat3 R;uniform vec4 view;out vec3 n,q;out vec2 c;out float k;
void main(){q=R*P.xyz*view.z;n=R*N;c=C;k=P.w*view.z;float w=5.2-q.z;gl_Position=vec4(q.x*view.x*5.2,q.y*view.y*5.2+view.w*w,(q.z*-.2)*w,w);}`;
export const ringFS = `
in vec3 n,q;in vec2 c;in float k;out vec4 o;uniform vec3 ink;uniform vec4 Q;uniform vec2 tau;uniform float cord;
// 糸までの距離。平らな格子で測り、拡大率 k で立体の長さに直す
float grad(vec2 a){return sqrt(max(1e-9,a.x*a.x*dot(tau,tau)-2.*a.x*a.y*tau.x+a.y*a.y))/tau.y;}
float off(vec2 a,out float w,out float f){float g=6.2832*k/grad(a),t=dot(a,c);w=min(.03,.17*g);f=fwidth(t)*g*.8;return (t-round(t))*g;}
void main(){
  vec3 N=normalize(n),V=normalize(vec3(0,0,5.2)-q);if(dot(N,V)<0.)N=-N;
  vec3 c0=ink;float gloss=1.;
  float wb,ww,fb,fh,b=off(Q.xy,wb,fb),h=off(Q.zw,ww,fh);
  vec3 L=normalize(vec3(-.45,.8,.65));
  if(cord>0.){
    {float s=smoothstep(wb*2.2,wb*.9,abs(b));c0*=1.-.35*s*cord;c0=mix(c0,vec3(.045,.05,.07),cord*(1.-smoothstep(wb-fb,wb+fb,abs(b))));}
    {float s=smoothstep(ww*2.2,ww*.9,abs(h));c0*=1.-.35*s*cord*step(ww,abs(h));c0=mix(c0,vec3(1.,.985,.94),cord*(1.-smoothstep(ww-fh,ww+fh,abs(h))));}
  }
  float d=dot(N,L),sky=.5+.5*N.y,rim=pow(1.-max(dot(N,V),0.),3.);
  vec3 col=c0*(.38+.30*sky+.55*max(d,0.));
  vec3 H=normalize(L+V);col+=vec3(1.,.97,.92)*(.42*pow(max(dot(N,H),0.),70.)+.10*pow(max(dot(N,H),0.),9.))+rim*vec3(.30,.28,.30)*(.4+.6*sky);
  o=vec4(pow(min(col,1.),vec3(.92)),1);
}`;

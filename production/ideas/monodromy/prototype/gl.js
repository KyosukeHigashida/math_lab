// 曲面 y² = p(x) と輪を描く。四次元の中の曲面を (x の実部, x の虚部, y の一方向への影) で三次元に落とす。
const COMMON = `#version 300 es
precision highp float; precision highp int;
uniform mat4 M; uniform vec2 B[5]; uniform int N; uniform float K, RAD, CX, REACH[5]; uniform vec2 TURN;
vec2 mul(vec2 a, vec2 b){return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x);} vec2 cj(vec2 a){return vec2(a.x,-a.y);}
vec2 root(vec2 a){float r=length(a);return vec2(sqrt(max(0.,(r+a.x)*.5)),(a.y<0.?-1.:1.)*sqrt(max(0.,(r-a.x)*.5)));}
vec2 P(vec2 x){vec2 r=vec2(1,0);for(int i=0;i<N;i++)r=mul(r,x-B[i]);return r;}
vec2 dP(vec2 x){vec2 s=vec2(0);for(int i=0;i<N;i++){vec2 r=vec2(1,0);for(int j=0;j<N;j++)if(j!=i)r=mul(r,x-B[j]);s+=r;}return s;}
float height(vec2 y){return .62*mul(TURN,y).x/sqrt(1.+dot(y,y)/(K*K))/K;}
vec3 place(vec2 x,vec2 y){return vec3((x-vec2(CX,0))/RAD,height(y));}
`;
const SURF_V = COMMON + `
layout(location=0) in vec2 a; layout(location=1) in vec2 mid; uniform int PATCH; uniform float SIGN;
out vec2 vx,vy; out vec3 vn,vp;
void main(){ vec2 x,y;
 if(PATCH<0){ x=a*RAD+vec2(CX,0); vec2 r=root(P(mid*RAD+vec2(CX,0))); y=root(P(x)); if(dot(y,r)<0.)y=-y; y*=SIGN; }
 else { vec2 b=B[PATCH],w=a*sqrt(REACH[PATCH]*1.07); /* 継ぎ目があかないよう少し重ねる */ x=b+mul(w,w); vec2 q=vec2(1,0),q0=q; for(int j=0;j<N;j++)if(j!=PATCH){q=mul(q,x-B[j]);q0=mul(q0,b-B[j]);} vec2 r=root(q0); q=root(q); if(dot(q,r)<0.)q=-q; y=mul(w,q); }
 // 法線。y=0 で傾きが無限大になるので |y| を掛けておく
 float s=dot(y,y),g=1./sqrt(1.+s/(K*K)),ly=max(sqrt(s),1e-5); vec2 D=mul(dP(x)*.5,cj(y)/ly); vec2 e=mul(TURN,y);
 vec2 D2=vec2(-D.y,D.x); float gp=-.5*g*g*g/(K*K);
 float h1=g*mul(TURN,D).x+gp*2.*dot(y,D)*e.x,h2=g*mul(TURN,D2).x+gp*2.*dot(y,D2)*e.x;
 vn=vec3(-h1*.62/K*RAD,-h2*.62/K*RAD,ly); vx=x; vy=y; vp=place(x,y); gl_Position=M*vec4(vp,1); }`;
const SURF_F = COMMON + `
in vec2 vx,vy; in vec3 vn,vp; uniform int PATCH, BACK; uniform vec3 EYE; out vec4 o;
void main(){ if(PATCH<0)for(int i=0;i<N;i++)if(distance(vx,B[i])<REACH[i])discard;
 vec3 n=normalize(vn),v=normalize(EYE-vp); if(dot(n,v)<0.)n=-n;
 float a=atan(vy.y,vy.x),f=pow(1.-abs(dot(n,v)),2.4),r=length(vx-vec2(CX,0))/RAD;
 vec3 pearl=mix(vec3(.90,.84,.88),.62+.38*cos(a+vec3(.3,2.3,4.3)),.46);
 vec3 L=normalize(vec3(-.4,.5,1.)),H=normalize(L+v); float d=.42+.58*abs(dot(n,L)),sp=pow(max(dot(n,H),0.),46.);
 float w=sin(6.*a),lw=6.*length(fwidth(vy))/max(length(vy),1e-4); float line=lw<1.2?1.-smoothstep(0.,1.3,abs(w)/max(lw,1e-4)):0.; line*=smoothstep(0.,.25,length(vy));
 vec3 c=pearl*d+sp*.5+f*vec3(.30,.20,.30)-line*.13;
 float edge=1.-smoothstep(.965,1.,r); float al=BACK==1?.20:mix(.70,.93,f);
 o=vec4(c,1)*al*mix(.25,1.,edge); }`;
const CORD_V = COMMON + `
layout(location=0) in vec3 p; layout(location=1) in vec3 d; layout(location=2) in vec2 q; uniform vec2 PX; uniform float WIDE,LIFT; out float side,along;
void main(){ vec4 c=M*vec4(p,1),e=M*vec4(p+d*.01,1); vec2 t=(e.xy/e.w-c.xy/c.w)*PX; float l=length(t); t=l<1e-6?vec2(1,0):t/l; c.xy+=vec2(-t.y,t.x)*q.x*WIDE/PX*c.w; c.z-=LIFT*c.w; side=q.x; along=q.y; gl_Position=c; }`;
const CORD_F = COMMON + `
in float side,along; uniform vec4 COL; uniform float TIME,FLAT; out vec4 o;
void main(){ float z=sqrt(max(0.,1.-side*side)),e=1.-smoothstep(.82,1.,abs(side)); vec3 c=COL.rgb;
 if(FLAT<.5){ c*=.45+.62*z; c+=.45*pow(max(0.,1.-length(vec2(side+.35,0.))*1.3),3.); float k=fract(along-TIME); c=mix(c,vec3(1),smoothstep(.10,.0,abs(k-.5))*.75*smoothstep(1.,.3,abs(side))); }
 o=vec4(c,1)*COL.a*e; }`;
const DOT_V = COMMON + `layout(location=0) in vec3 p; uniform float SIZE,LIFT; void main(){gl_Position=M*vec4(p,1);gl_Position.z-=LIFT*gl_Position.w;gl_PointSize=SIZE;}`;
const DOT_F = COMMON + `uniform vec4 COL; out vec4 o; void main(){vec2 q=gl_PointCoord*2.-1.;float r=length(q);float a=1.-smoothstep(.8,1.,r);o=vec4(COL.rgb*(1.-.35*r*r),1)*COL.a*a;}`;

export function stage(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: false }); if (!gl) return null;
  const prog = (v, f) => { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); const U = {}; return { p, u: n => U[n] ??= gl.getUniformLocation(p, n) }; };
  let S, C, D, sheet, disc, cord, dots, floorRing;
  const vao = (data, parts) => { const v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); if (data) gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); const w = parts.reduce((a, c) => a + c, 0) * 4; let o = 0; parts.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, w, o); o += n * 4; }); return { v, b, n: data ? data.length * 4 / w : 0 }; };
  const polar = (rings, seg) => { const out = []; const P = (i, j) => { const r = Math.max(i / rings, 1e-4), h = 2 * Math.PI * (j + (i % 2) / 2) / seg; return [r * Math.cos(h), r * Math.sin(h)]; };
    const tri = (...t) => { const m = [(t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][1] + t[1][1] + t[2][1]) / 3]; for (const p of t) out.push(...p, ...m); };
    for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1); if (i % 2) { tri(a, b, c); tri(a, c, d); } else { tri(a, b, d); tri(b, c, d); } } return new Float32Array(out); };
  const setup = () => { S = prog(SURF_V, SURF_F); C = prog(CORD_V, CORD_F); D = prog(DOT_V, DOT_F); sheet = vao(polar(56, 150), [2, 2]); disc = vao(polar(12, 56), [2, 2]); cord = vao(null, [3, 3, 2]); dots = vao(null, [3]); };
  setup(); let lost = false;
  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); lost = true; }); canvas.addEventListener("webglcontextrestored", () => { setup(); lost = false; });
  let w = 0, h = 0, dpr = 1; const FLOOR = -.86;
  const matrix = (yaw, pitch) => { const asp = w / h, f = 1 / Math.tan(.5 * .62), dist = Math.max(3.85, 4.0 / Math.min(asp, 1.25)) * (1 + .3 * Math.max(0, Math.sin(pitch) - .5) / .5), cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const eye = [dist * cp * sy, -dist * cp * cy, dist * sp], r = [cy, sy, 0], u = [-sp * sy, sp * cy, cp], b = [cp * sy, -cp * cy, sp], up = -.2 * Math.cos(pitch), n = 1, z = 9, A = (z + n) / (n - z), Q = 2 * z * n / (n - z);
    const V = [r, u, b].map((q, i) => [...q, -(q[0] * eye[0] + q[1] * eye[1] + q[2] * (eye[2]))]); V[1][3] -= up;
    const R = [V[0].map(q => q * f / asp), V[1].map(q => q * f), V[2].map(q => q * A), V[2].map(q => -q)]; R[2][3] += Q; const m = []; for (let c = 0; c < 4; c++) for (let q = 0; q < 4; q++) m.push(R[q][c]); return { m: new Float32Array(m), eye }; };
  return {
    size() { const r = canvas.getBoundingClientRect(); dpr = Math.min(devicePixelRatio || 1, 2); const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr); if (W !== w || H !== h) { canvas.width = w = W; canvas.height = h = H; } },
    // f: Family, cords: [{arc, color, alpha, ghost}], view: {yaw, pitch}, time
    draw(f, colors, view, time, ghosts) {
      if (lost || !w || !h) return; const s = f.s, n = f.n, roots = f.roots, turn = [Math.SQRT1_2, Math.SQRT1_2], reach = roots.map((_, i) => Math.min(.42 * f.gap(i), .55)); while (reach.length < 5) reach.push(0);
      const { m, eye } = matrix(view.yaw, view.pitch), flat = new Float32Array(10); roots.forEach((r, i) => flat.set(r, 2 * i));
      const use = q => { gl.useProgram(q.p); gl.uniformMatrix4fv(q.u("M"), false, m); gl.uniform2fv(q.u("B"), flat); gl.uniform1i(q.u("N"), n); gl.uniform1f(q.u("K"), s.k); gl.uniform1f(q.u("RAD"), s.R); gl.uniform1f(q.u("CX"), s.center); gl.uniform1fv(q.u("REACH"), reach); gl.uniform2fv(q.u("TURN"), turn); };
      const z = (x, y, a, b) => .62 * (turn[0] * a - turn[1] * b) / Math.sqrt(1 + (a * a + b * b) / (s.k * s.k)) / s.k;
      gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.colorMask(true, true, true, true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      // 線を帯の頂点にする
      const buf = [], runs = []; const strip = (pts, meta) => { const q = pts.length, first = buf.length / 8; let len = 0; for (let i = 0; i < q; i++) { const a = pts[i ? i - 1 : meta.loop ? q - 2 : 0], b = pts[i < q - 1 ? i + 1 : meta.loop ? 1 : q - 1]; let d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l = Math.hypot(...d) + 1e-9; d = d.map(v => v / l); if (i) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]); for (const e of [-1, 1]) buf.push(...pts[i], ...d, e, len); } const reps = Math.max(1, Math.round(len / 1.6)); for (let i = first; i < buf.length / 8; i++) buf[i * 8 + 7] *= reps / (len + 1e-9); runs.push({ first, count: 2 * q, ...meta }); };
      const lift = (a, meta) => { const q = a.x.length / 2, up = []; for (let i = 0; i < q; i++) up.push([(a.x[2 * i] - s.center) / s.R, a.x[2 * i + 1] / s.R, z(0, 0, a.y[2 * i], a.y[2 * i + 1])]); const all = [...up]; for (let i = q - 2; i >= 0; i--) all.push([up[i][0], up[i][1], -up[i][2]]); strip(all, { loop: true, ...meta }); };
      ghosts?.forEach(a => lift(a, { ghost: true })); f.arcs.forEach((a, i) => lift(a, { col: colors[i] }));
      f.arcs.forEach((a, i) => { const q = []; for (let k = 0; k < a.x.length; k += 2) q.push([(a.x[k] - s.center) / s.R, a.x[k + 1] / s.R, FLOOR]); strip(q, { floor: true, col: colors[i] }); });
      { const q = []; for (let i = 0; i <= 120; i++) q.push([Math.cos(i * Math.PI / 60), Math.sin(i * Math.PI / 60), FLOOR]); strip(q, { floor: true, ring: true, loop: true, col: [1, .9, .95] }); }
      gl.bindVertexArray(cord.v); gl.bindBuffer(gl.ARRAY_BUFFER, cord.b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(buf), gl.DYNAMIC_DRAW);
      const cords = (pick, wide, alpha, flatShade, raise) => { use(C); gl.bindVertexArray(cord.v); gl.uniform2f(C.u("PX"), w / 2, h / 2); gl.uniform1f(C.u("TIME"), time); gl.uniform1f(C.u("FLAT"), flatShade); gl.uniform1f(C.u("LIFT"), raise); for (const r of runs) if (pick(r)) { const c = r.ghost ? [1, 1, 1] : r.col; gl.uniform1f(C.u("WIDE"), (r.ring ? .6 : wide) * dpr); gl.uniform4f(C.u("COL"), ...c, r.ring ? .25 : alpha); gl.drawArrays(gl.TRIANGLE_STRIP, r.first, r.count); } };
      const points = (list, size, col, raise) => { use(D); gl.bindVertexArray(dots.v); gl.bindBuffer(gl.ARRAY_BUFFER, dots.b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list.flat()), gl.DYNAMIC_DRAW); gl.uniform1f(D.u("SIZE"), size * dpr); gl.uniform4f(D.u("COL"), ...col); gl.uniform1f(D.u("LIFT"), raise); gl.drawArrays(gl.POINTS, 0, list.length); };
      const surface = back => { use(S); gl.uniform3f(S.u("EYE"), ...eye); gl.uniform1i(S.u("BACK"), back); gl.uniform1i(S.u("PATCH"), -1); gl.bindVertexArray(sheet.v); for (const e of [1, -1]) { gl.uniform1f(S.u("SIGN"), e); gl.drawArrays(gl.TRIANGLES, 0, sheet.n); } gl.bindVertexArray(disc.v); for (let i = 0; i < n; i++) { gl.uniform1i(S.u("PATCH"), i); gl.drawArrays(gl.TRIANGLES, 0, disc.n); } };
      const place = zz => roots.map(r => [(r[0] - s.center) / s.R, r[1] / s.R, zz]);
      gl.disable(gl.DEPTH_TEST); cords(r => r.floor, 2.2, .75, 1, 0); points(place(FLOOR), 9, [1, .93, .96, .9], 0);
      surface(1); cords(r => !r.floor && !r.ghost, 3.6, .5, 0, 0); // 奥の面と、面の向こうの輪
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.colorMask(false, false, false, false); surface(0); gl.colorMask(true, true, true, true); gl.depthMask(false); surface(0);
      cords(r => r.ghost, 1.5, .85, 1, .006); gl.depthMask(true); cords(r => !r.floor && !r.ghost, 4.6, 1, 0, .008); points(place(0), 11, [1, .97, .98, 1], .012); gl.depthMask(false);
      gl.depthMask(true);
    },
  };
}

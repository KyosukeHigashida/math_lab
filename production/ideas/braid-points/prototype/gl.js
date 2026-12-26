// 立体の描画。糸と玉と、模様の浮かぶ盤。数学の計算はしない。
const H = 2.15, R = .05, BALL = .082, SIDES = 12;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const VS = `#version 300 es
in vec3 p;in vec3 n;in vec2 t;uniform mat4 M;uniform vec3 at;uniform float size;out vec3 N;out vec2 T;out vec3 P;
void main(){P=p*size+at;N=n;T=t;gl_Position=M*vec4(P,1.);}`;
const FS = `#version 300 es
precision highp float;in vec3 N;in vec2 T;in vec3 P;uniform vec3 col;uniform vec3 eye;uniform float kind;uniform float alpha;uniform sampler2D tex;out vec4 o;
void main(){
 if(kind>1.5){ if(kind>2.5){vec3 n=normalize(N);float l=.55+.45*max(0.,dot(n,normalize(vec3(-.5,-.8,.5))));o=vec4(col*l,1.);return;} vec4 c=texture(tex,T);float r=length(P.xy),e=1.-smoothstep(1.-fwidth(r)*1.5,1.,r);o=vec4(c.rgb*e,e);return;}
 vec3 n=normalize(N),v=normalize(eye-P),L=normalize(vec3(-.55,-.75,1.05));vec3 c=col;float gloss=60.,k=.55;
 if(kind<.5){float a=T.y*6.2831853,s=T.x*46.+a*2.;float ply=abs(sin(s*.5));float fib=.5+.5*sin(T.x*150.-a*7.);c*=mix(.62,1.06,smoothstep(0.,.42,ply))*(.93+.1*fib);n=normalize(n+.35*cos(s*.5)*sign(sin(s*.5))*vec3(0.,0.,1.));gloss=16.;k=.3;}
 float d=max(0.,dot(n,L)),h=pow(max(0.,dot(n,normalize(L+v))),gloss),rim=pow(1.-max(0.,dot(n,v)),3.);
 vec3 q=c*(.5+.62*d)+vec3(1.,.96,.92)*h*k+c*rim*.18;float shade=smoothstep(-.02,.22,P.z);q*=mix(.82,1.,shade);o=vec4(q*alpha,alpha);}`;
export function stage(canvas) {
  const g = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true }); if (!g) return null;
  const pr = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, FS]]) { const h = g.createShader(t); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(h)); g.attachShader(pr, h); }
  ["p", "n", "t"].forEach((a, i) => g.bindAttribLocation(pr, i, a)); g.linkProgram(pr); g.useProgram(pr);
  const U = Object.fromEntries(["M", "at", "size", "col", "eye", "kind", "alpha", "tex"].map(k => [k, g.getUniformLocation(pr, k)]));
  const mesh = (data, idx, how = g.STATIC_DRAW) => { const vao = g.createVertexArray(), b = g.createBuffer(), e = g.createBuffer(); g.bindVertexArray(vao); g.bindBuffer(g.ARRAY_BUFFER, b); if (data) g.bufferData(g.ARRAY_BUFFER, data, how); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, e); if (idx) g.bufferData(g.ELEMENT_ARRAY_BUFFER, idx, how); [[3, 0], [3, 12], [2, 24]].forEach(([c, o], i) => { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, c, g.FLOAT, false, 32, o); }); return { vao, b, e, n: idx?.length ?? 0 }; };
  const grid = (a, b, f) => { const v = [], x = []; for (let i = 0; i <= a; i++) for (let j = 0; j <= b; j++) v.push(...f(i / a, j / b)); for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { const k = i * (b + 1) + j; x.push(k, k + 1, k + b + 1, k + 1, k + b + 2, k + b + 1); } return mesh(new Float32Array(v), new Uint32Array(x)); };
  const ball = grid(20, 32, (u, v) => { const a = Math.PI * u, b = 2 * Math.PI * v, q = [Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a)]; return [...q, ...q, 0, 0]; });
  const wall = grid(1, 96, (u, v) => { const b = 2 * Math.PI * v, c = Math.cos(b), s = Math.sin(b); return [c, s, -.09 * u, c, s, 0, 0, 0]; });
  const bar = grid(1, 24, (u, v) => { const b = 2 * Math.PI * v; return [(u - .5) * 1.72, .055 * Math.cos(b), .055 * Math.sin(b), 0, Math.cos(b), Math.sin(b), 0, 0]; });
  const top = mesh(new Float32Array([[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([x, y]) => [x, y, 0, 0, 0, 1, x / 2 + .5, .5 - y / 2])), new Uint32Array([0, 1, 2, 0, 2, 3]));
  const tubes = [0, 1, 2, 3].map(() => mesh(null, null)), tex = g.createTexture(); g.bindTexture(g.TEXTURE_2D, tex); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
  const an = g.getExtension("EXT_texture_filter_anisotropic"); if (an) g.texParameterf(g.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  // 糸の筒。輪切りの向きを少しずつ送って、ねじれが飛ばないようにする
  function tube(m, s, k, h) {
    const n = s.length, step = Math.max(1, Math.floor(n / 220)), P = []; for (let i = 0; i < n; i += step) P.push([s[i][2 * k], s[i][2 * k + 1], BALL + (h - BALL) * (1 - i / (n - 1))]); if ((n - 1) % step) P.push([s[n - 1][2 * k], s[n - 1][2 * k + 1], BALL]);
    const V = new Float32Array(P.length * (SIDES + 1) * 8), X = new Uint32Array((P.length - 1) * SIDES * 6); let a = [1, 0, 0], len = 0, v = 0, x = 0;
    P.forEach((p, i) => { const t = unit(sub(P[Math.min(P.length - 1, i + 1)], P[Math.max(0, i - 1)])), d = dot(a, t); a = unit([a[0] - d * t[0], a[1] - d * t[1], a[2] - d * t[2]]); const b = cross(t, a); if (i) len += Math.hypot(...sub(p, P[i - 1]));
      for (let j = 0; j <= SIDES; j++) { const q = 2 * Math.PI * j / SIDES, c = Math.cos(q), e = Math.sin(q); for (let z = 0; z < 3; z++) { const nn = a[z] * c + b[z] * e; V[v + z] = p[z] + R * nn; V[v + 3 + z] = nn; } V[v + 6] = len; V[v + 7] = j / SIDES; v += 8; }
      if (i) for (let j = 0; j < SIDES; j++) { const c = (i - 1) * (SIDES + 1) + j; X.set([c, c + 1, c + SIDES + 1, c + 1, c + SIDES + 2, c + SIDES + 1], x); x += 6; } });
    g.bindVertexArray(m.vao); g.bindBuffer(g.ARRAY_BUFFER, m.b); g.bufferData(g.ARRAY_BUFFER, V, g.DYNAMIC_DRAW); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, m.e); g.bufferData(g.ELEMENT_ARRAY_BUFFER, X, g.DYNAMIC_DRAW); m.n = X.length;
  }
  let M, eye, w = 1, h = 1, dirs;
  // 盤と糸の全体が、いつもちょうど収まるように遠さを決める。top=1 で真上から
  function camera(yaw, top) {
    const r = canvas.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1); w = Math.max(1, r.width); h = Math.max(1, r.height); const W = Math.round(w * k), Y = Math.round(h * k); if (canvas.width !== W || canvas.height !== Y) { canvas.width = W; canvas.height = Y; }
    const p = .62 + (1.5 - .62) * top, c = Math.cos(p), s = Math.sin(p), F = 5.2, asp = w / h, up = [Math.sin(yaw) * -s, s * Math.cos(yaw), c], back = [Math.sin(yaw) * c, -Math.cos(yaw) * c, s], right = [Math.cos(yaw), Math.sin(yaw), 0];
    const keys = Array.from({ length: 24 }, (_, i) => [Math.cos(i * Math.PI / 12), Math.sin(i * Math.PI / 12), i > 11 ? -.09 : 0]); if (top < 1) for (const x of [-.86, .86]) keys.push([x * (1 - top), 0, (H + .06) * (1 - top)]);
    let mid = 0, dist = 9, n, f; for (let k = 0; k < 6; k++) { let lo = 9, hi = -9, wide = 0; eye = [0, 1, 2].map(i => up[i] * mid + back[i] * dist); for (const q of keys) { const v = sub(q, eye), z = -dot(v, back), y = dot(v, up) * F / z; lo = Math.min(lo, y); hi = Math.max(hi, y); wide = Math.max(wide, Math.abs(dot(v, right)) * F / z); } mid += (hi + lo) / 2 * dist / F; dist *= Math.max((hi - lo) / 1.96, wide / asp / .98); }
    eye = [0, 1, 2].map(i => up[i] * mid + back[i] * dist); dirs = { up, back, right, F, asp }; n = dist - 3.4; f = dist + 3.4;
    const a = F / asp, z1 = (f + n) / (n - f), z2 = 2 * f * n / (n - f), row = (d, q) => [d[0] * q, d[1] * q, d[2] * q, -dot(d, eye) * q], A = row(right, a), B = row(up, F), C = row(back, 1), D = row(back, -1);
    M = new Float32Array(16); for (let i = 0; i < 4; i++) { M[4 * i] = A[i]; M[4 * i + 1] = B[i]; M[4 * i + 2] = C[i] * z1 + (i === 3 ? z2 : 0); M[4 * i + 3] = D[i]; }
  }
  const project = q => { const v = [0, 1, 2, 3].map(r => M[r] * q[0] + M[4 + r] * q[1] + M[8 + r] * q[2] + M[12 + r]); return [(v[0] / v[3] + 1) / 2 * w, (1 - v[1] / v[3]) / 2 * h]; };
  const pick = (x, y, z = 0) => { const a = (2 * x / w - 1) * dirs.asp / dirs.F, b = (1 - 2 * y / h) / dirs.F, d = [0, 1, 2].map(i => dirs.right[i] * a + dirs.up[i] * b - dirs.back[i]), t = (z - eye[2]) / d[2]; return [eye[0] + d[0] * t, eye[1] + d[1] * t]; };
  const put = (m, kind, col, at = [0, 0, 0], size = 1, alpha = 1) => { g.uniform1f(U.kind, kind); g.uniform3fv(U.col, col); g.uniform3fv(U.at, at); g.uniform1f(U.size, size); g.uniform1f(U.alpha, alpha); g.bindVertexArray(m.vao); g.drawElements(g.TRIANGLES, m.n, g.UNSIGNED_INT, 0); };
  function draw({ threads, pos, cols, sheet, fresh, top, wallCol, barCol, held }) {
    g.viewport(0, 0, canvas.width, canvas.height); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.enable(g.DEPTH_TEST); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    g.uniformMatrix4fv(U.M, false, M); g.uniform3fv(U.eye, eye);
    if (fresh) { g.bindTexture(g.TEXTURE_2D, tex); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, sheet); g.generateMipmap(g.TEXTURE_2D); }
    put(wall, 3, wallCol); put(top_, 2, [0, 0, 0]);
    threads.ids.forEach(id => put(ball, 1, cols[id], [...pos[id], BALL], BALL * (held.has(id) ? 1.14 : 1)));
    const a = 1 - top; if (a > .01) { threads.ids.forEach((id, k) => { tube(tubes[k], threads.s, k, H); put(tubes[k], 0, cols[id], [0, 0, 0], 1, a); }); put(bar, 1, barCol, [0, 0, H], 1, a); }
  }
  const top_ = top;
  return { camera, project, pick, draw, BALL };
}

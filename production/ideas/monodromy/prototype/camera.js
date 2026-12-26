export const FLOOR = -.86; // 床の高さ
export const TURN = [Math.SQRT1_2, Math.SQRT1_2]; // y のどの向きへの影を高さにするか
export const heightOf = (s, a, b) => .62 * (TURN[0] * a - TURN[1] * b) / Math.sqrt(1 + (a * a + b * b) / (s.k * s.k)) / s.k;
// 視点。WebGL と平面の描き方で共通
export const matrix = (yaw, pitch, asp) => { const f = 1 / Math.tan(.5 * .62), dist = Math.max(3.85, 4.0 / Math.min(asp, 1.25)) * (1 + .3 * Math.max(0, Math.sin(pitch) - .5) / .5), cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const eye = [dist * cp * sy, -dist * cp * cy, dist * sp], r = [cy, sy, 0], u = [-sp * sy, sp * cy, cp], b = [cp * sy, -cp * cy, sp], up = -.2 * Math.cos(pitch), n = 1, z = 9, A = (z + n) / (n - z), Q = 2 * z * n / (n - z);
    const V = [r, u, b].map((q, i) => [...q, -(q[0] * eye[0] + q[1] * eye[1] + q[2] * (eye[2]))]); V[1][3] -= up;
    const R = [V[0].map(q => q * f / asp), V[1].map(q => q * f), V[2].map(q => q * A), V[2].map(q => -q)]; R[2][3] += Q; const m = []; for (let c = 0; c < 4; c++) for (let q = 0; q < 4; q++) m.push(R[q][c]); return { m: new Float32Array(m), eye }; };

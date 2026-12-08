export const cycle = 2 * Math.PI;
export const maxAngle = 0.20;
export const initial = Object.freeze({ q: .82, v: 0 });

export function at(state, tau) {
  const cosine = Math.cos(tau), sine = Math.sin(tau);
  return { q: state.q*cosine + state.v*sine, v: state.v*cosine - state.q*sine };
}

export function limitState(q, v) {
  const scale = Math.max(1, Math.hypot(q,v));
  return { q: q/scale, v: v/scale };
}
export const releaseFrom = q => limitState(q,0);
export const amplitude = ({q,v}) => Math.hypot(q,v);
export const phase = ({q,v}) => q===0 && v===0 ? null : Math.atan2(-v,q);
export const pendulumAngle = ({q}) => maxAngle*q;

// All marks live inside one typed triangle. Reflection reuses the artwork
// with the same vertex order for every alcove, including at a mirror.
export const triangle = 'M0 0H1L0 1Z';
const inlay = [
  ['#639589','M0 .135C.30 .08 .57 .196 .71 .29C.58 .343 .49 .43 .43 .57C.29 .467 .22 .267 0 .249Z'],
  ['#abc0a7','M0 .135C.3 .08 .57 .196 .71 .29C.50 .234 .39 .269 .29 .342C.19 .28 .12 .252 0 .249Z'],
  ['#536783','M.472 0H.643C.564 .107 .485 .204 .325 .246C.35 .163 .389 .073 .472 0Z'],
  ['#ba7057','M.096 .508Q.162 .561 .176 .651L.119 .681Q.11 .591 .047 .553Z'],
  ['#f6e8c1','M0 .192C.295 .125 .451 .449 .43 .57M.554 0Q.459 .159 .325 .246',true],
];
const circle = (x,y,r) => `M${x-r} ${y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0Z`;
const construct = [
  ['#1d2831','M0 0H.72L0 .18Z'],
  ['#a53629','M0 .24L.88 0H1L.63 .37L0 .63Z'],
  ['#c1a083','M0 .73L.42 .58L.28 .72L0 .87Z'],
];
export const patterns = {
  ground: { label:'素地', base:'#eee8db', border:'#776e60', sample:[], marks:[['#d8cbb3','M.04 .035H.23L.04 .11Z']] },
  bauhaus: { label:'バウハウス', base:'#f4e9d2', border:'#87764f', sample:[0,2], marks:[
    ['#e8ae35','M0 .64L.27 .73L0 1Z'],
    ['#214a78','M0 0H.45L.33 .14H0Z'],
  ], euclidean:(r)=>[
    ['#b9342d',circle(-.09*r,.08*r,.68*r)],
    ['#222730',circle(.77*r,-.18*r,.16*r)],
  ] },
  abstract: { label:'抽象構成', base:'#e7e4eb', border:'#78798a', sample:[0,2], marks:[
    ['#544267','M.54 .08L.66 .12L.1 .84L.04 .83Z'],
    ['#9b675b','M.25 .09L.48 .17L.16 .31Z'],
  ], euclidean:(r)=>[
    ['#485a76',circle(.28*r,-.07*r,.57*r)],
    ['#ded0a5',circle(-.38*r,.36*r,.46*r)],
    ['#a75b7b',circle(-.58*r,-.46*r,.12*r)],
  ] },
  construct: { label:'構成主義', base:'#e9d8b9', border:'#574f4a', sample:[0,1], marks:construct },
  inlay: { label:'象嵌', base:'#eee9d9', border:'#86958a', sample:[0,2], marks:inlay },
  playful: { label:'遊戯', base:'#eadcd9', border:'#7c676d', sample:[2,3], marks:[
    ['#95625e','M0 .6Q.14 .63 .21 .79L0 1Z'],
    ['#b68345','M.62 0H.92L.75 .12Z'],
  ], euclidean:(r)=>[
    ['#4a537e',circle(-.21*r,-.17*r,.65*r)],
    ['#fff0c7',circle(-.42*r,-.35*r,.13*r)+circle(.05*r,-.25*r,.19*r)],
    ['#fff0c7',`M${-.5*r} ${.09*r}Q0 ${.65*r} ${.25*r} 0Q0 ${.27*r} ${-.5*r} ${.09*r}Z`],
    ['#528275',circle(.61*r,.51*r,.23*r)],
  ] },
};

export function euclideanMarks(model, pattern) {
  if (!pattern.euclidean) return null;
  const [[x,y],[b,c],[d,e]] = model.origin.map(model.plane);
  const u=b-x, v=c-y, w=d-x, z=e-y;
  const a=Math.hypot(b-d,c-e), l=Math.hypot(w,z), m=Math.hypot(u,v);
  const perimeter=a+l+m, det=u*z-v*w;
  // The incenter and inradius give circular marks the same visual clearance
  // in the equilateral alcove and both narrow right triangles.
  return {
    transform:[z/det,-v/det,-w/det,u/det,l/perimeter,m/perimeter],
    marks:pattern.euclidean(Math.abs(det)/perimeter),
  };
}

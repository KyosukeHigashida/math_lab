export const initial=()=>[[.12,.22],[.67,.09],[.91,.49],[.7,.88],[.16,.77]];
export const centroid=p=>[0,1].map(k=>p.reduce((s,v)=>s+v[k],0)/p.length);
export const step=(p,a=.5)=>p.map((v,i)=>v.map((x,k)=>(1-a)*x+a*p[(i+1)%p.length][k]));
export const spread=p=>{const c=centroid(p);return p.reduce((s,v)=>s+(v[0]-c[0])**2+(v[1]-c[1])**2,0);};

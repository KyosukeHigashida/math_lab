// Incremental rotation around two screen axes. Decompose back into ZXZ so the
// visibility search can continue to work with the same two view angles.
export function orbit(yaw,pitch,roll,dx,dy,base=.15,tilt=.30){
 const a=yaw+base,b=pitch+tilt
 const ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b)
 const cr=Math.cos(roll),sr=Math.sin(roll)
 const h=Math.cos(dx),k=Math.sin(dx),u=Math.cos(dy),v=Math.sin(dy)
 function spin(x,y,z){
  const X=x*cr-y*sr,Y=x*sr+y*cr,U=u*Y-v*z,V=v*Y+u*z
  return [h*X+k*V,U,h*V-k*X]
 }
 const x=spin(ca,sa*cb,sa*sb),y=spin(-sa,ca*cb,ca*sb),z=spin(0,-sb,cb)
 const r=Math.hypot(z[0],z[1])
 if(r<1e-7)return [yaw,pitch,roll]
 return [Math.atan2(x[2],y[2])-base,Math.atan2(r,z[2])-tilt,Math.atan2(z[0],-z[1])]
}

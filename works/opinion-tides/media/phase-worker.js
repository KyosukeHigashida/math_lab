import { experiment, resultOf, sum } from '../model.js';

self.onmessage=({data:{p,a,perm,N,key,colors}})=>{
  const free=(1000-sum(a))/1000;
  const run=experiment(p.map(v=>v/1000),a.map(v=>v/1000),perm,N);
  const palette=colors.map(hex=>[1,3,5].map(j=>parseInt(hex.slice(j,j+2),16)));
  // Refine the same square lattice in the background. Each diagonal cell
  // samples the feasible boundary, never a negative share of followers.
  for(const size of [48,224]){
    const pixels=new Uint8ClampedArray(size*size*4);
    for(let y=0;y<size;y++)for(let x=0;x<=y;x++){
      const {index,lead}=resultOf(run(free*(x+.5)/size,free*(size-y-.5)/size));
      const rgb=index===-1?[157,173,191]:palette[index];
      const brightness=index===-1?.64:.5+.49*Math.sqrt(lead);
      const k=(y*size+x)*4;
      for(let j=0;j<3;j++)pixels[k+j]=rgb[j]*brightness;
      pixels[k+3]=255;
    }
    self.postMessage({key,size,pixels},[pixels.buffer]);
  }
};

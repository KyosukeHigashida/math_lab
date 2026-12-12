const worldOrigin=3200000;

export function circuitCamera(surface,viewport) {
  let scale=1;
  function paint() {
    surface.style.transform=`translate(${worldOrigin}px,${worldOrigin}px) scale(${scale})`;
    surface.style.setProperty('--sd-zoom',scale);
  }
  function point(x,y) {
    const rect=surface.getBoundingClientRect();
    return {x:(x-rect.left)/scale,y:(y-rect.top)/scale};
  }
  return {
    get scale() { return scale; },
    paint,
    point,
    reset() {
      scale=1;
      paint();
      viewport.scrollTo(worldOrigin,worldOrigin);
    },
    fit({x,y,width,height}) {
      scale=Math.min(1,viewport.clientWidth/width,viewport.clientHeight/height);
      viewport.scrollTo(worldOrigin+x*scale,worldOrigin+y*scale);
      paint();
    },
    zoom(next,x,y,afterX,afterY) {
      const local=point(x,y);
      scale=Math.max(.14,Math.min(3,next));
      paint();
      const rect=surface.getBoundingClientRect();
      viewport.scrollBy(rect.left+local.x*scale-afterX,rect.top+local.y*scale-afterY);
    }
  };
}

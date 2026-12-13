const svgNS='http://www.w3.org/2000/svg';

export function diagramImage(board,geometry,scale) {
  const {view,art}=board.closest('.sd-editor').dataset;
  const result=document.createElementNS(svgNS,'svg');
  const {x,y}=geometry.bounds;
  result.setAttribute('viewBox',`${x} ${y} ${geometry.width} ${geometry.height}`);
  result.setAttribute('width',geometry.width);
  result.setAttribute('height',geometry.height);
  const styles=document.createElementNS(svgNS,'style');
  styles.textContent=`
    svg {color:#263d37} svg > path:not(.sd-art > path) {fill:none;stroke:#456b60;stroke-width:1.5}
    .sd-wire[data-verified="false"],.sd-gate,.sd-region {stroke-dasharray:4 4}
    .sd-wire[data-route="true"] {stroke:#216a53;stroke-width:2}
    .sd-enclosure {fill:#ecf1e9;stroke:#78978b}.sd-region {fill:none;stroke:#91a59b}
    .sd-crossing {fill:#e6ede4;stroke:#426e60}.sd-branch {fill:#345d51}
    .sd-symbol {fill:#edf1eb;stroke:#78978b}
    .sd-port-shape {stroke:#426e60;stroke-width:1.3;fill:#f5f4ee}
    .sd-port-shape[data-proven="true"] {fill:#426e60}
    .sd-math-image path {fill:currentColor;stroke:none}
    text {font:10px sans-serif;fill:#426e60}
  `;
  if(art==='orbit') styles.textContent+=`
    svg {color:#bbf1d5} .sd-wire,.sd-wire[data-route=true],.sd-stem,.sd-enclosure,.sd-region,.sd-gate,.sd-port-shape,.sd-symbol {stroke:#bbf1d5}
    .sd-symbol,.sd-enclosure,.sd-port-shape {fill:#072e2a}
    .sd-port-shape[data-proven=true],.sd-branch {fill:#bbf1d5}`;
  result.append(styles);
  const base=board.getBoundingClientRect();
  const background=document.createElementNS(svgNS,'rect');
  background.setAttribute('x',x);
  background.setAttribute('y',y);
  background.setAttribute('width',geometry.width);
  background.setAttribute('height',geometry.height);
  background.setAttribute('fill',art==='orbit'?'#072e2a':'#f5f4ee');
  result.append(background);
  for(const element of board.querySelector('.sd-ink').children) {
    if(element.matches('[data-route-trail],[data-playback]')) continue;
    const copy=element.cloneNode(true);
    for(const grip of copy.querySelectorAll('.sd-crossing-grip')) grip.remove();
    for(const name of ['data-source','data-edge','data-wire','tabindex','role','aria-label','data-move-box','data-inspect','data-new','data-discard']) copy.removeAttribute(name);
    result.append(copy);
  }
  function area(element) {
    const rect=element.getBoundingClientRect();
    return { x:(rect.left-base.left)/scale, y:(rect.top-base.top)/scale, width:rect.width/scale,height:rect.height/scale };
  }
  function shape(tag,rect,className) {
    const vector=document.createElementNS(svgNS,tag);
    vector.setAttribute('class',className);
    for(const [key,value] of Object.entries(rect)) vector.setAttribute(key,value);
    result.append(vector);
    return vector;
  }
  if(view!=='puzzle') for(const node of board.querySelectorAll('.sd-node:not(.sd-box-handle)')) shape('rect',area(node),'sd-symbol');
  for(const marker of board.querySelectorAll('.sd-terminal i')) {
    const a=area(marker);
    const terminal=marker.parentElement;
    const element=terminal.dataset.direction==='in'
      ? shape('circle',{cx:a.x+a.width/2,cy:a.y+a.height/2,r:8},'sd-port-shape')
      : shape('rect',{x:a.x+a.width/2-6,y:a.y+a.height/2-6,width:12,height:12},'sd-port-shape');
    if(terminal.dataset.direction==='out' && terminal.dataset.reference!=='true') {
      element.setAttribute('transform',`rotate(45 ${a.x+a.width/2} ${a.y+a.height/2})`);
    }
    element.dataset.proven=terminal.dataset.proven;
  }
  for(const glyph of board.querySelectorAll('.sd-node svg,.sd-type svg')) {
    const image=glyph.cloneNode(true);
    for(const [key,value] of Object.entries(area(glyph))) image.setAttribute(key,value);
    image.removeAttribute('style');
    if(!glyph.classList.contains('sd-art'))image.classList.add('sd-math-image');
    result.append(image);
  }
  for(const mark of board.querySelectorAll('.sd-type strong')) {
    const a=area(mark);
    const text=shape('text',{x:a.x,y:a.y+a.height*.82},'');
    text.textContent=mark.textContent;
  }
  return new Blob([new XMLSerializer().serializeToString(result)],{type:'image/svg+xml;charset=utf-8'});
}

export function downloadDiagram(blob) {
  const url=URL.createObjectURL(blob);
  const link=document.createElement('a');
  link.href=url;
  link.download='proof-circuit.svg';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}

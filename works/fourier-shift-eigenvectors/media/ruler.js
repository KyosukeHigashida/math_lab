// Short lists fit on one line. Long lists move behind a fixed central mark.
export function ruler(node, label, change, on) {
  let value, min, max, sliding, drag;
  const clamp = v => Math.min(max, Math.max(min, v));
  const track = document.createElement('div');
  track.className = 'fs-track';
  node.append(track);
  function render(low, high, selected) {
    const rebuild = min !== low || max !== high;
    min = low;
    max = high;
    value = selected;
    sliding = high - low + 1 > 18;
    track.classList.toggle('fs-glide', !rebuild);
    if (rebuild) {
      node.classList.toggle('fs-window', sliding);
      node.setAttribute('role', sliding ? 'slider' : 'group');
      node.setAttribute('aria-label', label);
      if (sliding) {
        node.tabIndex = 0;
        node.setAttribute('aria-valuemin', min);
        node.setAttribute('aria-valuemax', max);
      } else {
        for (const attr of ['tabindex','aria-valuemin','aria-valuemax','aria-valuenow']) node.removeAttribute(attr);
      }
      track.replaceChildren();
      for (let i = min; i <= max; i++) {
        const item = document.createElement(sliding ? 'span' : 'button');
        item.textContent = String(i);
        item.dataset.number = i;
        if (!sliding) {
          item.type = 'button';
          item.value = i;
          item.setAttribute('aria-label', label + ' ' + i);
        }
        track.append(item);
      }
    }
    if (sliding) {
      node.setAttribute('aria-valuenow', value);
      track.style.transform = 'translateX(' + (min - value - .5) * 100 + '%)';
    } else track.style.transform = '';
    for (const item of track.children) {
      const current = Number(item.dataset.number) === value;
      item.classList.toggle('fs-current', current);
      if (!sliding) item.setAttribute('aria-pressed', String(current));
    }
  }
  on(node, 'keydown', e => {
    if (!sliding) return;
    const key = { ArrowLeft:value-1, ArrowDown:value-1, ArrowRight:value+1, ArrowUp:value+1,
      PageUp:value+10, PageDown:value-10, Home:min, End:max }[e.key];
    if (Number.isFinite(key)) { e.preventDefault(); change(clamp(key)); }
  });
  on(node, 'pointerdown', e => {
    if (e.button !== 0 || drag) return;
    drag = { id:e.pointerId, x:e.clientX, start:value, moved:false, item:e.target.dataset.number };
    node.setPointerCapture(e.pointerId);
  });
  on(node, 'pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < 5) return;
    drag.moved = true;
    const box = node.getBoundingClientRect();
    // Fine increments near the anchor, a full sweep in one long swipe.
    const distance = Math.abs(dx);
    const travel = Math.max(84, Math.min(200, (dx > 0 ? innerWidth - drag.x : drag.x) - 10));
    const ramp = Math.max(0, distance - 45) / (travel - 45);
    const steps = distance / 15 + ramp ** 2 * (63 - travel / 15);
    const next = sliding ? drag.start - Math.sign(dx) * Math.round(steps)
      : min + Math.floor((e.clientX - box.left) / box.width * (max - min + 1));
    if (clamp(next) !== value) change(clamp(next));
  });
  on(node, 'pointerup', e => {
    if (drag?.id !== e.pointerId) return;
    const { item, moved } = drag;
    drag = null;
    if (!moved && item !== undefined) change(Number(item));
  });
  on(node, 'lostpointercapture', () => { drag = null; });
  on(node, 'click', e => {
    if (e.detail === 0 && e.target.dataset.number !== undefined) change(Number(e.target.dataset.number));
  });
  return render;
}

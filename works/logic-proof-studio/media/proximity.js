// Client coordinates for both the painted silhouette and the interactive geometry.
export function visibleBounds(node) {
  const rect = node.getBoundingClientRect();
  const box = { left: Math.max(rect.left, 0), top: Math.max(rect.top, 0),
    right: Math.min(rect.right, innerWidth), bottom: Math.min(rect.bottom, innerHeight) };
  for (let parent = node.parentElement; parent; parent = parent.parentElement) {
    const style = getComputedStyle(parent);
    if (style.overflowX === 'visible' && style.overflowY === 'visible') continue;
    const outer = parent.getBoundingClientRect();
    const zoomX = outer.width / (parent.offsetWidth || outer.width || 1);
    const zoomY = outer.height / (parent.offsetHeight || outer.height || 1);
    if (style.overflowX !== 'visible') {
      box.left = Math.max(box.left, outer.left + parent.clientLeft * zoomX);
      box.right = Math.min(box.right, outer.left + (parent.clientLeft + parent.clientWidth) * zoomX);
    }
    if (style.overflowY !== 'visible') {
      box.top = Math.max(box.top, outer.top + parent.clientTop * zoomY);
      box.bottom = Math.min(box.bottom, outer.top + (parent.clientTop + parent.clientHeight) * zoomY);
    }
  }
  return box.left < box.right && box.top < box.bottom ? box : null;
}

const midpoint = (a, b) => (a + b) / 2;
const gap = (a, b) => Math.hypot(Math.max(0, a.left - b.right, b.left - a.right),
  Math.max(0, a.top - b.bottom, b.top - a.bottom));

export function proximity(anchor, body, target, radius) {
  const distance = gap(anchor, target);
  const bodyGap = gap(body, target);
  if (distance > radius && bodyGap > 0) return Infinity;
  const center = Math.hypot(midpoint(anchor.left, anchor.right) - midpoint(target.left, target.right),
    midpoint(anchor.top, anchor.bottom) - midpoint(target.top, target.bottom));
  // Body overlap can start a connection, while the terminal's position disambiguates nearby sockets.
  return Math.min(distance, bodyGap + radius * .8) + center * .29;
}

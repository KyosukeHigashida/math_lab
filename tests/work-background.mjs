import assert from "node:assert/strict";

export async function checkWorkBackground(work) {
  const problems = await work.evaluate(root => {
    const outerWidth = root.getBoundingClientRect().width;
    const issues = [];
    const isTransparent = color => color === "transparent" || /^rgba\(.+, 0\)$/.test(color);
    const paints = style => !isTransparent(style.backgroundColor) ||
      style.backgroundImage !== "none" || style.boxShadow !== "none";
    const frames = style => ["Top", "Right", "Bottom", "Left"].filter(side =>
      parseFloat(style[`border${side}Width`]) > 0 &&
      !isTransparent(style[`border${side}Color`])).length >= 3;
    const hasPanel = element => paints(getComputedStyle(element)) || frames(getComputedStyle(element)) ||
      ["::before", "::after"].some(pseudo => {
        const style = getComputedStyle(element, pseudo);
        return style.content !== "none" && style.content !== "normal" && (paints(style) || frames(style));
      });
    const pixelProbe = document.createElement("canvas");
    pixelProbe.width = pixelProbe.height = 12;
    const pixels = pixelProbe.getContext("2d", { willReadFrequently: true });

    for (const element of [root.parentElement, root, ...root.querySelectorAll("*")]) {
      const { width, height } = element.getBoundingClientRect();
      if (!width || !height || getComputedStyle(element).visibility !== "visible") continue;
      const outer = element === root || element === root.parentElement;
      const drawing = element.matches("canvas, iframe, svg") && !element.ownerSVGElement;
      const surface = element.getAttribute("data-work-surface");
      const broad = width >= outerWidth * .75 && height >= 48 &&
        !element.matches("button, select, input, textarea, meter, progress") &&
        !element.ownerSVGElement;
      const name = element.localName + (element.classList.length ? "." + [...element.classList].join(".") : "");
      if (surface !== null) {
        if (outer || !surface.trim()) issues.push(`${name}: a drawing surface must be local and have a reason`);
        // A local board marks only its own element. Its children are checked separately.
        if (!outer && surface.trim()) continue;
      }
      if ((outer || broad || drawing) && hasPanel(element)) issues.push(`${name}: painted background or frame`);
      if (!drawing) continue;
      if (element.matches("iframe")) {
        issues.push(`${name}: an embedded drawing needs a local surface and its own background check`);
      } else if (element.matches("canvas")) {
        pixels.clearRect(0, 0, 12, 12);
        pixels.drawImage(element, 0, 0, 12, 12);
        const data = pixels.getImageData(0, 0, 12, 12).data;
        const opaque = Array.from({ length: 144 }, (_, i) => data[i * 4 + 3] > 16).filter(Boolean).length;
        if (opaque > 136) issues.push(`${name}: canvas paints its entire drawing rectangle`);
      } else {
        for (const rect of element.querySelectorAll("rect")) {
          if (rect.closest("defs, clipPath, mask, pattern, marker, symbol")) continue;
          const style = getComputedStyle(rect);
          if (style.fill === "none" || isTransparent(style.fill) || +style.fillOpacity === 0 ||
              +style.opacity === 0 || style.visibility !== "visible") continue;
          const box = rect.getBoundingClientRect();
          const viewport = element.getBoundingClientRect();
          if (box.left <= viewport.left + width * .04 && box.right >= viewport.right - width * .04 &&
              box.top <= viewport.top + height * .04 && box.bottom >= viewport.bottom - height * .04) {
            issues.push(`${name}: SVG rectangle paints the entire drawing area`);
            break;
          }
        }
      }
    }
    return issues;
  });
  assert.deepEqual(problems, [], "The exhibition background must show through the work's outer area");
}

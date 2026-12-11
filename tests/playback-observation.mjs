// Visibility and layout are distinct: a reserved rectangle can contain a hidden button.
export async function observePlayback(work, controls, layout = [], messages = []) {
  await work.evaluate(async (root, { controls, layout, messages }) => {
    await document.fonts.ready;
    const unique = selectors => [...new Set(selectors.flatMap(selector => [...root.querySelectorAll(selector)]))];
    const buttons = unique(controls);
    if (buttons.length === 0) throw Error("No playback controls found");
    const prose = [...document.querySelectorAll(".work-introduction,.work-interpretation")];
    const measured = [...new Set([...buttons, root, ...unique(layout), ...prose])];
    const names = measured.map(node => node.id || node.classList[0] || node.tagName.toLowerCase());
    const announcements = unique(messages);
    const lineages = buttons.map(button => {
      const ancestors = [];
      for (let node = button; node; node = node.parentElement) ancestors.push(node);
      return ancestors;
    });
    const box = node => {
      const rect = node.getBoundingClientRect();
      // Page coordinates are invariant under deliberate scrolling to a control.
      return [rect.x + scrollX, rect.y + scrollY, rect.width, rect.height];
    };
    const baseline = measured.map(box);
    const visibility = [], shifts = [], labels = [], text = [], proseChanges = [];
    let frames = 0, frame;
    const push = (list, event) => { if (list.length < 20) list.push(event); };
    function sample() {
      buttons.forEach((button, i) => {
        if (!button.isConnected || !button.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) {
          push(visibility, { i, error: "not painted" });
        }
        const animation = lineages[i].some(node => node.getAnimations().some(effect =>
          effect.effect?.getKeyframes?.().some(key => "opacity" in key || "visibility" in key || "display" in key),
        ));
        if (animation) push(visibility, { i, error: "visibility animation" });
      });
      measured.forEach((node, i) => {
        const delta = box(node).map((v, axis) => v - baseline[i][axis]);
        if (delta.some(v => Math.abs(v) > 1)) push(shifts, { element: names[i], delta });
      });
    }
    const observer = new MutationObserver(records => {
      for (const record of records) {
        for (const [i, ancestors] of lineages.entries()) {
          if (record.attributeName === "hidden" && ancestors.includes(record.target)) {
            // An add/remove within one JS task can evade frame sampling.
            push(visibility, { i, error: "hidden changed" });
          }
          if (record.attributeName === "style" && ancestors.includes(record.target) &&
              /(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(?:\s*[;!]|$))/i.test(record.oldValue ?? "")) {
            push(visibility, { i, error: "transient hidden style" });
          }
          for (const removed of record.removedNodes) {
            if (ancestors.includes(removed) || removed.contains(buttons[i])) {
              push(visibility, { i, error: "control detached" });
            }
          }
          if (buttons[i].contains(record.target) && ["childList", "characterData"].includes(record.type)) {
            push(labels, { i, label: buttons[i].textContent });
          }
        }
        if (announcements.some(node => node.contains(record.target)) && ["childList", "characterData"].includes(record.type)) {
          push(text, record.target.textContent);
        }
      }
      sample();
    });
    observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeOldValue: true,
      attributeFilter: ["hidden", "style", "class"] });
    // Intro and interpretation are outside the work root. Observe their text separately.
    const proseObserver = new MutationObserver(records => {
      for (const record of records) push(proseChanges, record.type);
    });
    for (const node of prose) {
      proseObserver.observe(node, { subtree: true, childList: true, characterData: true });
    }
    const next = () => {
      frames++;
      sample();
      frame = requestAnimationFrame(next);
    };
    sample();
    frame = requestAnimationFrame(next);
    window.playbackObservationReady = () => frames >= 5;
    window.finishPlaybackObservation = () => {
      observer.disconnect();
      proseObserver.disconnect();
      cancelAnimationFrame(frame);
      sample();
      delete window.playbackObservationReady;
      delete window.finishPlaybackObservation;
      return { visibility, shifts, labels, text, proseChanges, frames };
    };
  }, { controls, layout, messages });
}

export async function checkPlayback(page, assert) {
  // Instant edits still need post-operation frames. Scenarios with playback
  // explicitly wait for intermediate states before collecting the observation.
  await page.waitForFunction(() => window.playbackObservationReady());
  const result = await page.evaluate(() => window.finishPlaybackObservation());
  assert.deepEqual(result.visibility, [], "controls stay painted and retain their DOM identity");
  assert.deepEqual(result.shifts, [], "controls, artwork and surrounding copy stay in place");
  assert.deepEqual(result.proseChanges, [], "introduction and interpretation text stay stable");
  assert(result.frames > 4, "sampled at least five animation frames");
  return result;
}

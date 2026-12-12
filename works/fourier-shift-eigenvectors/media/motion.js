export function timeline(paint, { reduced, visible = () => !document.hidden }) {
  let frame = 0;
  let task = null;
  let paused = false;

  function run(now) {
    if (!task || paused || !visible()) return;
    const present = task;
    if (present.last !== null) present.elapsed += Math.min(55, now - present.last);
    present.last = now;
    const fraction = Math.min(1, present.elapsed / present.duration);
    present.fraction = fraction;
    present.update(reduced() ? (fraction === 1 ? 1 : 0) : fraction);
    paint();
    if (fraction === 1) {
      task = null;
      present.done();
      paint();
    } else frame = requestAnimationFrame(run);
  }

  function wake() {
    cancelAnimationFrame(frame);
    if (task && !paused && visible()) {
      task.last = null;
      frame = requestAnimationFrame(run);
    }
  }

  return {
    get busy() { return Boolean(task); },
    get fraction() { return task?.fraction ?? 0; },
    start(duration, update, done, dwell = false) {
      cancelAnimationFrame(frame);
      task = null;
      if (reduced() && !dwell) {
        update(1);
        done();
        paint();
        return;
      }
      task = { duration: reduced() ? Math.min(500, duration) : duration, update, done, elapsed: 0, last: null, fraction: 0 };
      update(0);
      paint();
      wake();
    },
    pause(value) { paused = value; wake(); },
    wake,
    stop() { cancelAnimationFrame(frame); task = null; paused = false; },
  };
}

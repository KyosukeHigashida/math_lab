// The score advances only while the artwork is visible and explicitly playing.
export function contemplation(root, signal, reduced, score, enter, paint, interrupt) {
  const button = root.querySelector('[data-watch]');
  const duration = score.reduce((sum, phase) => sum + phase[1], 0);
  let time = 0, last, pending, current = -1, progress = -1, lap = 0;
  let playing = false, engaged = false, dead = false;
  const present = () => {
    root.dataset.watching = String(playing);
    button.setAttribute('aria-pressed', String(playing));
    button.setAttribute('aria-label', reduced.matches ? '鑑賞の次の場面' : playing ? '自動鑑賞を一時停止' : '自動鑑賞を再生');
    button.querySelector('span').textContent = reduced.matches ? '→' : playing ? 'Ⅱ' : '▷';
  };
  function seek(t, still = false) {
    let start = 0, index = 0;
    while (index < score.length - 1 && t >= start + score[index][1]) start += score[index++][1];
    const [name, length, hold] = score[index];
    const amount = still || hold ? 1 : Math.min(1, (t - start) / length);
    root.dataset.tourTime = String(Math.round(t));
    root.dataset.tourLap = String(lap);
    if (index === current && amount === progress) return;
    const changed = index !== current;
    current = index;
    progress = amount;
    root.dataset.tourStage = name;
    paint(name, amount, changed);
  }
  function sleep() {
    cancelAnimationFrame(pending);
    pending = undefined;
    last = undefined;
  }
  function frame(now) {
    if (!playing || document.hidden || dead) return;
    if (last !== undefined) time += now - last;
    last = now;
    if (time >= duration) {
      lap += Math.floor(time / duration);
      time %= duration;
    }
    seek(time);
    pending = requestAnimationFrame(frame);
  }
  function begin() {
    if (engaged) return;
    enter();
    engaged = true;
    time = lap = 0;
    current = -1;
  }
  button.addEventListener('click', () => {
    begin();
    if (reduced.matches) {
      const index = (current + 1) % score.length;
      if (index === 0 && current >= 0) lap++;
      time = score.slice(0, index).reduce((sum, phase) => sum + phase[1], 0);
      seek(time, true);
    } else {
      playing = !playing;
      if (playing && !document.hidden) pending = requestAnimationFrame(frame);
      else sleep();
    }
    present();
  }, { signal });
  document.addEventListener('visibilitychange', () => {
    sleep();
    if (playing && !document.hidden) pending = requestAnimationFrame(frame);
  }, { signal });
  reduced.addEventListener('change', () => {
    if (reduced.matches) {
      playing = false;
      sleep();
    }
    present();
  }, { signal });
  signal.addEventListener('abort', () => { dead = true; sleep(); }, { once: true });
  present();
  return {
    edit() {
      if (!engaged) return;
      playing = engaged = false;
      sleep();
      present();
      delete root.dataset.tourStage;
      interrupt();
    }
  };
}

(() => {
  const gate = document.querySelector('dialog.sky-gate');
  if (!gate?.showModal) return;
  const home = gate.id === 'site-splash';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const enter = gate.querySelector('.gate-enter'),
    skip = gate.querySelector('.gate-skip');
  const entryKey = 'timothydo-entered';
  const arrivalTime = 5.25,
    passageTime = 2.85;
  let worldReady = home,
    frame,
    fade,
    replayButton,
    generation = 0,
    paint;

  function close() {
    if (!gate.open) return;
    generation++;
    cancelAnimationFrame(frame);
    gate.close();
    fade?.cancel();
    fade = undefined;
    if (home) {
      try {
        sessionStorage.setItem(entryKey, 'yes');
      } catch {
        /* Storage is optional. */
      }
    }
    const target = home
      ? replayButton || document.querySelector('.title-menu a')
      : document.querySelector('#world-stage canvas, #world-menu summary');
    target?.focus({ preventScroll: true });
  }

  function revealSite() {
    if (!gate.open || gate.dataset.stage !== 'inside' || !worldReady || fade) return;
    if (reduced.matches || !gate.animate) {
      close();
      return;
    }
    fade = gate.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 850, fill: 'forwards' });
    fade.onfinish = close;
  }

  function land() {
    cancelAnimationFrame(frame);
    gate.dataset.stage = 'landing';
    paint?.(arrivalTime, 0);
    skip.hidden = true;
    enter.hidden = false;
    enter.focus({ preventScroll: true });
  }

  function travel(duration, draw, done) {
    let start;
    function tick(now) {
      start ??= now;
      const t = Math.min(duration, (now - start) / 1000);
      draw(t);
      if (t < duration) frame = requestAnimationFrame(tick);
      else done();
    }
    frame = requestAnimationFrame(tick);
  }

  function enterSite() {
    if (gate.dataset.stage !== 'landing') return;
    gate.dataset.stage = 'opening';
    enter.hidden = true;
    gate.querySelector('h2').focus({ preventScroll: true });
    function inside() {
      gate.dataset.stage = 'inside';
      revealSite();
    }
    if (!paint || reduced.matches) inside();
    else travel(passageTime, (t) => paint(arrivalTime, t), inside);
  }

  async function open(button) {
    if (gate.open) return;
    replayButton = button;
    const run = ++generation;
    paint = undefined;
    gate.dataset.stage = 'approach';
    enter.hidden = true;
    skip.hidden = false;
    gate.showModal();
    if (reduced.matches) land();
    try {
      const { createGateScene } = await import('./sky-gate-scene.js');
      if (generation !== run) return;
      const render = await createGateScene(gate.querySelector('canvas'));
      if (generation !== run) return;
      paint = render;
    } catch {
      if (generation === run && gate.dataset.stage === 'approach') land();
      return;
    }
    if (gate.dataset.stage === 'landing') paint(arrivalTime, 0);
    else if (gate.dataset.stage === 'approach') travel(arrivalTime, (t) => paint(t, 0), land);
  }

  skip.addEventListener('click', land);
  enter.addEventListener('click', enterSite);
  gate.addEventListener('cancel', (event) => {
    event.preventDefault();
    if (gate.dataset.stage === 'approach') land();
    else if (gate.dataset.stage === 'landing') enterSite();
  });
  gate.addEventListener('keydown', (event) => event.stopPropagation());
  window.addEventListener('resize', () => {
    if (gate.open && gate.dataset.stage === 'landing') paint?.(arrivalTime, 0);
  });
  reduced.addEventListener('change', () => {
    if (!gate.open || !reduced.matches) return;
    if (gate.dataset.stage === 'approach') land();
    else if (gate.dataset.stage === 'opening') {
      cancelAnimationFrame(frame);
      gate.dataset.stage = 'inside';
      revealSite();
    }
  });
  if (home) {
    document.addEventListener(
      'DOMContentLoaded',
      () => {
        for (const button of document.querySelectorAll('[data-splash-replay]')) {
          button.hidden = false;
          button.addEventListener('click', () => open(button));
        }
      },
      { once: true },
    );
    let visited = false;
    try {
      visited = sessionStorage.getItem(entryKey) === 'yes';
    } catch {
      /* Storage is optional. */
    }
    if (!visited && !location.hash && new URLSearchParams(location.search).get('view') !== '3d') open();
  } else if (new URLSearchParams(location.search).get('from') === '2d') {
    window.addEventListener(
      'explore-rendered',
      () => {
        worldReady = true;
        revealSite();
      },
      { once: true },
    );
    window.addEventListener('explore-unavailable', close, { once: true });
    open();
  }
})();

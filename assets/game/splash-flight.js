(() => {
  const splash = document.querySelector('dialog.space-intro');
  if (!splash?.showModal) return;
  const home = splash.id === 'site-splash';
  const skipIntro = matchMedia('(prefers-reduced-motion: reduce), (max-width: 768px)');
  const canvas = splash.querySelector('canvas');
  const entryKey = 'timothydo-entered';
  let worldReady = home, finishedFlight = false, frame, fade, replayButton;

  function close() {
    if (!splash.open) return;
    cancelAnimationFrame(frame);
    splash.close();
    fade?.cancel();
    fade = undefined;
    if (home) {
      try { sessionStorage.setItem(entryKey, 'yes'); } catch { /* Storage is optional. */ }
    }
    const target = home ? replayButton || document.querySelector('.title-menu a')
      : document.querySelector('#world-stage canvas, #world-menu summary');
    target?.focus({ preventScroll: true });
  }

  function finishWhenReady() {
    if (!splash.open || !finishedFlight || !worldReady || fade) return;
    fade = splash.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, fill: 'forwards' });
    fade.onfinish = close;
  }

  function open(button) {
    if (splash.open || skipIntro.matches) return;
    replayButton = button;
    finishedFlight = false;
    splash.showModal();

    const ctx = canvas.getContext('2d');
    const stars = Array.from({ length: 1200 }, () => ({
      x: Math.random() * 2 - 1, y: Math.random() * 2 - 1,
      z: .02 + Math.random(), cyan: Math.random() < .2,
    }));
    let previous, start;
    function draw(now) {
      start ??= now;
      const t = (now - start) / 1000;
      const dt = Math.min(.05, (now - (previous ?? now)) / 1000);
      previous = now;
      if (ctx) {
        const w = canvas.clientWidth, h = canvas.clientHeight;
        const dpr = Math.min(1.5, devicePixelRatio || 1);
        const width = Math.round(w * dpr), height = Math.round(h * dpr);
        if (width !== canvas.width || height !== canvas.height) { canvas.width = width; canvas.height = height; }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
        const intensity = Math.min(1, Math.max(0, (t - .18) * 1.7));
        const boost = Math.min(1, Math.max(0, (t - .75) / 2.25)) ** 3;
        const speed = .035 + 1.15 * boost;
        if (boost > 0) {
          const glow = ctx.createRadialGradient(w/2, h/2, 0, w/2, h/2, w*.28);
          glow.addColorStop(0, 'rgba(100,235,255,' + .19*boost + ')');
          glow.addColorStop(1, 'rgba(0,120,170,0)');
          ctx.fillStyle = glow;
          ctx.fillRect(0, 0, w, h);
        }
        const focal = Math.min(w, h) * .9;
        for (const star of stars) {
          star.z -= speed * dt;
          if (star.z < .015) star.z += 1;
          const scale = focal / star.z;
          const x = w/2 + star.x*scale, y = h/2 + star.y*scale;
          if (x < 0 || x > w || y < 0 || y > h) continue;
          const tail = focal / (star.z + .0007 + speed*.04);
          ctx.strokeStyle = star.cyan ? '#55e9fa' : '#fff';
          ctx.globalAlpha = intensity * (.18 + .82*(1 - Math.min(1, star.z)));
          ctx.lineWidth = .7 + .85*(1 - star.z);
          ctx.beginPath();
          ctx.moveTo(w/2 + star.x*tail, h/2 + star.y*tail);
          ctx.lineTo(x+.35, y+.35);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      if (t < 4.25) frame = requestAnimationFrame(draw);
      else { finishedFlight = true; finishWhenReady(); }
    }
    frame = requestAnimationFrame(draw);
  }

  splash.querySelector('button').addEventListener('click', close);
  splash.addEventListener('cancel', event => { event.preventDefault(); close(); });
  splash.addEventListener('keydown', event => event.stopPropagation());
  function updateReplay() {
    if (skipIntro.matches) close();
    document.querySelectorAll('[data-splash-replay]').forEach(button => { button.hidden = skipIntro.matches; });
  }
  skipIntro.addEventListener('change', updateReplay);
  if (home) {
    document.addEventListener('DOMContentLoaded', () => {
      updateReplay();
      document.querySelectorAll('[data-splash-replay]').forEach(button =>
        button.addEventListener('click', () => open(button)));
    }, { once: true });
    let visited = false;
    try { visited = sessionStorage.getItem(entryKey) === 'yes'; } catch { /* Storage is optional. */ }
    if (!visited && !location.hash && new URLSearchParams(location.search).get('view') !== '3d') open();
  } else if (new URLSearchParams(location.search).get('from') === '2d') {
    window.addEventListener('explore-rendered', () => { worldReady = true; finishWhenReady(); }, { once: true });
    window.addEventListener('explore-unavailable', close, { once: true });
    open();
  }
})();

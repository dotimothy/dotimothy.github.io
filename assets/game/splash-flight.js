(() => {
  'use strict';

  function animateStarflight(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let width, height;
    function resize() {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      const scale = Math.min(devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
    }
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    const stars = Array.from({length: 160}, () => {
      const angle = Math.random() * 2 * Math.PI;
      return {
        x: Math.cos(angle), y: Math.sin(angle), depth: Math.random(),
        speed: .65 + Math.random() * .7, size: .55 + Math.random(),
        color: Math.random() < .18 ? '#ffe4b6' : '#cbdfff',
      };
    });

    let previous = performance.now(), speed = .045, frame;
    function draw(now) {
      const dt = Math.min(.05, (now - previous) / 1000);
      previous = now;
      const targetSpeed = splash.classList.contains('is-opening') ? .88 : .045;
      speed += (targetSpeed - speed) * (1 - Math.exp(-3 * dt));
      const cx = width / 2, cy = height * .47, reach = Math.hypot(cx, height - cy);
      ctx.clearRect(0, 0, width, height);
      ctx.lineCap = 'round';
      for (const star of stars) {
        star.depth = (star.depth + speed * dt * star.speed) % 1;
        const radius = star.depth ** 2 * reach;
        const tail = Math.max(0, radius - Math.max(.8, reach * .10 * speed * star.depth ** 2));
        ctx.globalAlpha = Math.min(.9, star.depth * 1.8);
        ctx.strokeStyle = star.color;
        ctx.lineWidth = star.size;
        ctx.beginPath();
        ctx.moveTo(cx + star.x * tail, cy + star.y * tail);
        ctx.lineTo(cx + star.x * radius, cy + star.y * radius);
        ctx.stroke();
      }
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); };
  }

  const splash = document.querySelector('#site-splash');
  const entryKey = 'timothydo-entered';
  let hasEntered = false;
  try {
    hasEntered = sessionStorage.getItem(entryKey) === 'yes';
  } catch {
    // The splash still works when storage is blocked.
  }

  if (typeof splash.showModal === 'function') {
    let replayButton;
    let stopFlight;
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    function syncFlight() {
      stopFlight?.();
      stopFlight = undefined;
      if (splash.open && !reducedMotion.matches) {
        stopFlight = animateStarflight(splash.querySelector('.splash-flight canvas'));
      }
    }
    reducedMotion.addEventListener('change', syncFlight);
    function openSplash(button) {
      replayButton = button;
      splash.classList.remove('is-opening');
      splash.showModal();
      syncFlight();
    }

    // Replay controls are parsed after this script and the splash dialog.
    document.addEventListener('DOMContentLoaded', () => {
      for (const button of document.querySelectorAll('[data-splash-replay]')) {
        button.hidden = false;
        button.addEventListener('click', () => openSplash(button));
      }
    }, { once: true });
    splash.addEventListener('keydown', (event) => event.stopPropagation());
    if (!hasEntered && !location.hash && new URLSearchParams(location.search).get('view') !== '3d') openSplash();
    const rememberEntry = () => {
      try {
        sessionStorage.setItem(entryKey, 'yes');
      } catch {
        // Private browsing settings can block storage.
      }
    };
    splash.querySelector('form').addEventListener('submit', async (event) => {
      event.preventDefault();
      if (splash.classList.contains('is-opening')) return;
      rememberEntry();
      splash.classList.add('is-opening');
      if (!reducedMotion.matches && typeof splash.getAnimations === 'function') {
        const animations = splash.getAnimations({ subtree: true })
          .filter((animation) => Number.isFinite(animation.effect?.getComputedTiming().endTime));
        await Promise.allSettled(animations.map((animation) => animation.finished));
      }
      if (splash.open) splash.close();
    });
    splash.addEventListener('cancel', (event) => {
      if (splash.classList.contains('is-opening')) event.preventDefault();
      else rememberEntry();
    });
    splash.addEventListener('close', () => {
      syncFlight();
      (replayButton || document.querySelector('.title-menu a'))?.focus({ preventScroll: true });
    });
  }
})();

// Run before the world modules so a slow import still has an entrance screen.
(() => {
  const splash = document.querySelector('#explore-splash');
  const params = new URLSearchParams(location.search);
  if (params.get('from') !== '2d' || !splash.showModal) return;
  const back = splash.querySelector('a');
  if (splash.dataset.trail !== undefined && params.has('park')) {
    const url = new URL(back.href);
    url.searchParams.set('park', params.get('park'));
    back.href = url.href;
  }
  splash.addEventListener('keydown', event => event.stopPropagation());
  splash.showModal();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let pageTransition;
  window.addEventListener('pagereveal', event => { pageTransition = event.viewTransition; }, {once:true});
  const entrance = new Promise(resolve => requestAnimationFrame(async () => {
    const start = performance.now();
    if (splash.open && !reduced.matches) {
      if (pageTransition) await pageTransition.finished;
      else {
        splash.classList.add('slide-in');
        await Promise.allSettled(splash.getAnimations().map(animation => animation.finished));
        splash.classList.remove('slide-in');
      }
    }
    resolve(start);
  }));
  window.addEventListener('explore-rendered', async () => {
    if (!reduced.matches) {
      const paintedAt = await entrance;
      await new Promise(resolve => setTimeout(resolve, Math.max(0, paintedAt + 700 - performance.now())));
      if (!splash.open) return;
      const leaves = splash.querySelectorAll('.vault-leaf');
      if (leaves.length) {
        await splash.querySelector('.explore-door').animate([{opacity:1},{opacity:0}], {duration:180, fill:'forwards'}).finished;
        if (!splash.open) return;
        await Promise.all(Array.from(leaves, (leaf, i) => {
          const sign = i ? 1 : -1;
          return leaf.animate([
            {transform:'none'},
            {transform:`translateX(${sign * 2}%) rotateY(${-sign * 6}deg)`, offset:.20},
            {transform:`translateX(${sign * 112}%) rotateY(${-sign * 28}deg)`}
          ], {duration:900, easing:'cubic-bezier(.46,.03,.18,1)', fill:'forwards'}).finished;
        }));
      } else {
        await splash.animate([{opacity:1},{opacity:0}], {duration:240, fill:'forwards'}).finished;
      }
    }
    if (splash.open) {
      splash.close();
      document.querySelector('#terrain canvas, #world-stage canvas')?.focus({preventScroll:true});
    }
  }, {once:true});
  window.addEventListener('explore-unavailable', () => splash.close(), {once:true});
})();

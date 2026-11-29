if(location.hash==='#journal')location.replace('journal.html');
const title = document.querySelector('#typed-title');
const fullTitle = title.textContent;
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  title.textContent = '';
  title.classList.add('typing');
  const started = performance.now();
  function type(now) {
    const count = Math.floor((now - started) / 95);
    title.textContent = fullTitle.slice(0, count);
    if (count < fullTitle.length) requestAnimationFrame(type);
    else title.classList.remove('typing');
  }
  requestAnimationFrame(type);
}

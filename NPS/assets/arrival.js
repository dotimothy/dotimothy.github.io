if(location.hash==='#journal')location.replace('journal.html');
const title = document.querySelector('#typed-title');
const fullTitle = title.textContent;
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  title.textContent = '';
  title.classList.add('typing');
  let nextLetterAt = 0;
  let count = 0;
  function type(now) {
    if (now >= nextLetterAt) {
      title.textContent = fullTitle.slice(0, ++count);
      nextLetterAt = now + 95;
    }
    if (count < fullTitle.length) requestAnimationFrame(type);
    else title.classList.remove('typing');
  }
  requestAnimationFrame(type);
}

const viewer = document.querySelector('.postcard-viewer');
const cards = [...document.querySelectorAll('.wall .card')];
const scan = viewer.querySelector('img');
const journal = viewer.querySelector('#card-journal');
let current = 0;

function display(index) {
  current = (index + cards.length) % cards.length;
  const card = cards[current];
  const name = card.querySelector('h3 a');
  const original = card.querySelector('img');
  viewer.querySelector('h2').textContent = name.textContent;
  scan.alt = original.alt;
  scan.src = original.src;
  journal.hidden = !name.getAttribute('href').startsWith('blogs/');
  if (!journal.hidden) journal.href = name.href;
}

cards.forEach((card, index) => {
  const photo = card.querySelector('a');
  for (const link of card.querySelectorAll('a')) {
    if (link.href !== photo.href) continue;
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      display(index);
      viewer.showModal();
    });
  }
});
viewer.querySelector('#prev-card').onclick = () => display(current - 1);
viewer.querySelector('#next-card').onclick = () => display(current + 1);
viewer.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    display(current + (event.key === 'ArrowLeft' ? -1 : 1));
  }
});

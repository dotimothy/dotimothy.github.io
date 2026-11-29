const filters = document.querySelector('.habitat-filters');
const buttons = [...filters.querySelectorAll('button')];
const entries = [...document.querySelectorAll('#journal article')];
const caption = document.querySelector('#habitat-caption');
const allCaption = caption.textContent;

function displayHabitat() {
  const selection = new URL(location.href).searchParams.get('habitat');
  const button = buttons.find(item => item.dataset.filter === selection) || buttons[0];
  const habitat = button.dataset.filter;
  document.body.dataset.habitat = habitat;
  for (const item of buttons) item.setAttribute('aria-pressed', String(item === button));
  const matches = entries.filter(entry => habitat === 'all' || entry.dataset.habitat === habitat);
  for (const entry of entries) entry.hidden = !matches.includes(entry);
  caption.textContent = habitat === 'all' ? allCaption :
    matches.length + (matches.length === 1 ? ' field journal' : ' field journals') + ' · ' + button.textContent;
}

for (const button of buttons) button.addEventListener('click', () => {
  if (button.getAttribute('aria-pressed') === 'true') return;
  const url = new URL(location.href);
  if (button.dataset.filter === 'all') url.searchParams.delete('habitat');
  else url.searchParams.set('habitat', button.dataset.filter);
  history.pushState(null, '', url);
  displayHabitat();
});
window.addEventListener('popstate', displayHabitat);
caption.setAttribute('aria-live', 'polite');
displayHabitat();
filters.hidden = false;

// When the journal is served on its own, parent links resolve to the public portfolio.
const scriptURL = new URL(document.currentScript.src);
if (scriptURL.pathname === '/assets/portfolio-links.js') {
  for (const link of document.querySelectorAll('a[data-portfolio]')) {
    link.href = new URL(link.dataset.portfolio, 'https://timothydo.me/').href;
  }
}

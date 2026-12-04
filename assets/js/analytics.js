const site = 'https://dotimothy.goatcounter.com';
const pagePath = location.pathname.replace(/\/index\.html$/, '/');

if (location.origin === 'https://timothydo.me') {
  const tracker = document.createElement('script');
  tracker.src = 'https://gc.zgo.at/count.js';
  tracker.async = true;
  tracker.referrerPolicy = 'no-referrer';
  tracker.dataset.goatcounter = `${site}/count`;
  tracker.dataset.goatcounterSettings = JSON.stringify({
    path: pagePath,
    referrer: document.referrer ? new URL(document.referrer).origin : '',
    no_events: true,
  });
  document.head.append(tracker);
}

const counter = document.querySelector('.linktree-count');
if (counter) {
  try {
    const response = await fetch(`${site}/counter/${encodeURIComponent(pagePath)}.json`, {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(5000),
    });
    // GoatCounter returns a JSON count of zero with 404 for unrecorded pages.
    if (response.ok || response.status === 404) {
      const { count } = await response.json();
      if (typeof count === 'string' && count.trim() && (response.ok || count === '0')) {
        counter.querySelector('[data-visit-count]').textContent = count;
        counter.hidden = false;
      }
    }
  } catch {
    // Leave the counter hidden if its public data is unavailable.
  }
}

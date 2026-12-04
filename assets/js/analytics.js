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

const trigger = document.querySelector('.linktree-stats-trigger');
if (trigger) {
  const dialog = document.querySelector('#linktree-stats');
  const countStatus = dialog.querySelector('.linktree-stats-count');
  dialog.querySelector('[data-analytics-dashboard]').href = site;
  trigger.hidden = false;

  const showStats = async () => {
    dialog.showModal();
    countStatus.textContent = 'Loading visit count…';
    try {
      const response = await fetch(`${site}/counter/${encodeURIComponent(pagePath)}.json`, {
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) throw new Error(`Counter returned ${response.status}`);
      const { count } = await response.json();
      if (typeof count !== 'string' || !count.trim()) throw new Error('Invalid visit count');
      countStatus.textContent = `${count} recorded ${count === '1' ? 'visit' : 'visits'}`;
    } catch {
      countStatus.textContent = 'Visit count unavailable. Check the dashboard for details.';
    }
  };

  trigger.addEventListener('click', showStats);
}

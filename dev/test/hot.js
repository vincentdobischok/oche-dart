const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ locale: 'de-DE', viewport: { width: 390, height: 844 } });
  const errs=[]; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { const d = sessionStorage.getItem('hot'); window.claude = { hot: { ready: cb => setTimeout(() => cb(d ? JSON.parse(d) : {}), 10), snapshot: fn => { window.__snap = fn; } } }; });
  await p.goto((await require('./env').serve()).url); await p.waitForTimeout(400);
  await p.click('[data-act="openLevel"]'); await p.click('[data-act="startLevel"]'); await p.waitForTimeout(200);
  await p.click('[data-act="g.mode"][data-arg="dart"]'); await p.click('[data-act="g.num"][data-arg="20"]');
  const snap = await p.evaluate(() => window.__snap());
  console.log('snapshot events:', snap.game.events.length);
  await p.evaluate((s) => { sessionStorage.setItem('hot', JSON.stringify(s)); localStorage.removeItem('oche.v1.game'); }, snap);
  await p.reload(); await p.waitForTimeout(500);
  console.log('restored hero:', (await p.textContent('.visit .total')).trim(), 'errors:', errs.length);
  await b.close();
})();

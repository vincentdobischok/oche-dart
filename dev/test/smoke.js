const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ locale: 'de-DE', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const errs = [];
  p.on('console', m => { if (m.type() === 'error' || m.type()==='warning') errs.push(m.type()+': '+m.text()); });
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.goto((await require('./env').serve()).url); await p.waitForTimeout(800);
  const S=require('./env').out('smoke');
  await p.screenshot({ path: S+'home.png' });
  await p.click('.hero-card [data-act="nav"][data-arg="path"]');   // Phase C: Pfad über „Ganzer Pfad“ auf dem Start-Screen
  await p.waitForTimeout(400);
  await p.screenshot({ path: S+'path.png' });
  await p.click('#node-1 button.hit'); await p.waitForTimeout(500);
  await p.screenshot({ path: S+'sheet.png' });
  await p.click('[data-act=startLevel]'); await p.waitForTimeout(400);
  await p.screenshot({ path: S+'game1.png' });
  console.log(errs.join('\n') || 'no errors');
  await b.close();
})();

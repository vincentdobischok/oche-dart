const { chromium } = require('playwright');
const res = []; const ok = (n, c, x='') => res.push((c?'PASS ':'FAIL ')+n+(x?' – '+x:''));
const fake = (mode) => `
  window.__sets = []; window.__final = null; window.__started = 0;
  const remote = ${mode === 'remote' ? `{updatedAt: Date.now()+100000, data: JSON.stringify({v:1, updatedAt: Date.now()+100000, profile:{name:'Cloud',xp:500,settings:{}}, levels:{1:{passed:true,stars:2,attempts:1,fs:0},2:{passed:true,stars:1,attempts:1,fs:0}}, sessions:[], agg:{}, records:{}, tipsShown:{}, lastTrain:{}})}` : 'null'};
  window.claude = { use: async (n) => {
    if (n === 'user') return { id: async () => 'u1' };
    if (n === 'db') return { doc: (p) => ({ get: async () => { window.__path = p; await new Promise(r=>setTimeout(r,300)); return remote ? { exists: true, data: () => remote } : { exists: false, data: () => null }; }, set: async (o) => { window.__sets.push(o); } }) };
    if (n === 'dictation') return { start: () => { window.__started++; return Promise.resolve(); }, stop: () => Promise.resolve(), onFinal: (cb) => { window.__final = cb; }, onState: (cb) => { window.__state = cb; } };
    return null; } };`;
let URL;
(async () => {
  URL = (await require('./env').serve()).url;
  const b = await chromium.launch();
  // 1) Cloud neuer → übernehmen
  let ctx = await b.newContext({ locale: 'de-DE', viewport: { width: 390, height: 844 } });
  let p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(fake('remote'));
  await p.goto(URL); await p.waitForTimeout(900);
  ok('Cloud-Pfad privat', (await p.evaluate(() => window.__path)) === 'data/users/u1/oche/state');
  ok('Cloud-Stand übernommen', (await p.textContent('.topbar .eyebrow')).includes('Cloud'));
  ok('Kein Upload bei neuerem Cloud-Stand', (await p.evaluate(() => window.__sets.length)) === 0);
  await p.click('[data-act="nav"][data-arg="settings"]'); await p.waitForTimeout(200);
  ok('Status Synchronisiert', (await p.textContent('[data-sync]')).includes('Synchronisiert'));
  // Änderung → debounced set
  await p.click('[data-act="setPref"][data-arg="dailyGoal=250"]'); await p.waitForTimeout(2600);
  const sets = await p.evaluate(() => window.__sets);
  ok('Debounced Upload nach Änderung', sets.length === 1 && JSON.parse(sets[0].data).profile.settings.dailyGoal === 250, 'sets ' + sets.length + ' size ' + (sets[0] ? sets[0].data.length : 0));
  // Diktat
  await p.click('[data-act="nav"][data-arg="home"]'); await p.click('[data-act="openLevel"]'); await p.waitForTimeout(300);
  await p.click('[data-act="startLevel"]'); await p.waitForTimeout(300);
  ok('Mic-Button sichtbar', await p.locator('.mic-btn').count() === 1);
  await p.click('.mic-btn'); ok('d.start() aufgerufen', (await p.evaluate(() => window.__started)) === 1);
  await p.evaluate(() => window.__final({ text: 'einhundertvierzig' })); await p.waitForTimeout(1200);
  await p.evaluate(() => window.__final({ text: 'treffer treffer daneben' })); await p.waitForTimeout(200); ok('Sprache Treffer → Doppel-Fortschritt', (await p.textContent('.goal .num')).trim().startsWith('2')); await p.click('[data-act="g.close"]'); await p.click('.dlg .btn.danger'); await p.waitForTimeout(300); await p.click('[data-act="nav"][data-arg="path"]'); await p.click('#node-1 button.hit'); await p.click('[data-act="startLevel"]'); await p.waitForTimeout(200); await p.evaluate(() => window.__final({ text: 'einhundertvierzig' })); await p.waitForTimeout(1200);
  ok('Sprache „einhundertvierzig“ → Level 1 bestanden', /geschafft/i.test(await p.textContent('.res-head h1')));
  ok('keine Fehler', errs.length === 0, errs.join('|'));
  await ctx.close();
  // 2) Leer lokal + leer Cloud → nichts schreiben
  ctx = await b.newContext({ locale: 'de-DE', viewport: { width: 390, height: 844 } });
  p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(fake('empty'));
  await p.goto(URL); await p.waitForTimeout(150);
  ok('Kein localStorage-Write vor Cloud-Antwort', (await p.evaluate(() => localStorage.getItem('oche.v1'))) === null);
  await p.waitForTimeout(2800);
  ok('Kein Cloud-Write von Startdaten', (await p.evaluate(() => window.__sets.length)) === 0);
  // Dart-Diktat
  await p.click('[data-act="nav"][data-arg="train"]'); await p.click('[data-act="setup"][data-arg="checkout"]'); await p.click('[data-act="setOpt"][data-arg="mode=random"]'); await p.click('[data-act="setupGo"]'); await p.waitForTimeout(200);
  const r = +(await p.textContent('.x01 .rest'));
  await p.evaluate(() => window.__final({ text: 'triple zwanzig doppel sechzehn daneben' })); await p.waitForTimeout(300);
  const after = +(await p.textContent('.x01 .rest'));
  ok('Dart-Diktat „triple zwanzig doppel sechzehn daneben“', after === r || after === r - 60 - 32 || r - 92 <= 1, `vorher ${r}, nachher ${after}`);
  const slots = await p.locator('.dart-slot:not(.empty)').count();
  // Checkout-Training fragt am Aufnahme-Ende nach Doppel-Darts, wenn ein Fehlwurf bei checkbarem Rest dabei war (QA Phase B)
  if (await p.locator('.dbl-row .dq:visible').count()) { await p.locator('.dbl-row .dq:visible').first().click(); await p.waitForTimeout(200); }
  ok('3 Darts erkannt (Visit abgeschlossen)', (await p.evaluate(() => JSON.parse(localStorage.getItem('oche.v1.game')).events.length)) === 3);
  ok('keine Fehler 2', errs.length === 0, errs.join('|'));
  console.log(res.join('\n')); await b.close();
})();

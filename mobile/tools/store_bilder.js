/* Bilder für die Store-Einträge aus der nativen Fassung mit einem Demo-Stand. Vorher: npm run bereit
   Aufruf: node mobile/tools/store_bilder.js   →  dev/qa/out/store/<größe>/<sprache>/1-start.png … (nicht im Repo) */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { out } = require('../../dev/test/env');
const { testHtml } = require('../../dev/qa/harness');
const { geraet } = require('../../dev/test/native_bridge');
const DEMO = require('../../dev/qa/demo');
// Größen in Bildpunkten: [Breite, Höhe, Dichte, Plattform]
const GR = { 'iphone-6.9': [1320, 2868, 3, 'ios'], 'ipad-13': [2064, 2752, 2, 'ios'], 'android-handy': [1080, 2160, 2.5, 'android'] };
(async () => {
  const url = await testHtml(['dispatch', 'finishGame', 'closeLayer', 'go'], path.join(__dirname, '../www/index.html')), b = await chromium.launch();
  for (const [name, [w, h, d, platform]] of Object.entries(GR)) for (const locale of ['de-DE', 'en-US']) {
    const c = await b.newContext({ locale, viewport: { width: w / d, height: h / d }, deviceScaleFactor: d, colorScheme: 'dark', hasTouch: true, isMobile: true, reducedMotion: 'reduce' }), p = await c.newPage(), D = geraet({ platform });
    await D.attach(p); await p.goto(url); await p.waitForTimeout(400); await p.evaluate(DEMO, { days: 40 }); await p.reload(); await p.waitForTimeout(700);
    const dir = out(`store/${name}/${locale.slice(0, 2)}`), bild = async n => { await p.evaluate(() => { document.querySelectorAll('.toast').forEach(t => t.remove()); if (window.T.getRoute() !== 'game') document.querySelector('#view').scrollTop = 0; }); await p.waitForTimeout(350); await p.screenshot({ path: `${dir}${n}.png` }); };
    await bild('1-start');
    await p.evaluate(() => { T.startGame(T.freeCfg('x01', { start: 501 })); for (const s of [140, 100, 140]) T.dispatch({ k: 'visit', s }); }); await p.waitForTimeout(3200); await bild('2-spiel');
    await p.evaluate(() => { T.finishGame(true); T.closeLayer(); T.go('path'); }); await p.waitForTimeout(300); await p.screenshot({ path: dir + '3-pfad.png' });
    await p.evaluate(() => T.go('play')); await bild('4-spiele'); await p.evaluate(() => T.go('stats')); await bild('5-statistik'); await p.evaluate(() => T.go('train')); await bild('6-training');
    await c.close();
  }
  await b.close(); console.log('Bilder in ' + out('store')); process.exit(0);
})();

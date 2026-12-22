const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ locale: 'de-DE' });
  await p.goto((await require('./serve')()).url); await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    const out = {};
    out.has = typeof window.suggestion + ' ' + typeof window.judgeQuiz + ' ' + typeof window.mkState;
    for (const n of [170,167,164,161,160,141,121,100,99,61,50,41,40,3,2,1,159,162,163,165,166,168,169,171,180,250]) out[n] = JSON.stringify(suggestion(n,3)) + ' |2: ' + JSON.stringify(suggestion(n,2)) + ' |1: ' + JSON.stringify(suggestion(n,1));
    return out;
  });
  console.log(JSON.stringify(r, null, 1));
  await b.close();
})();

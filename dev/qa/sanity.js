// Engine-Robustheit: rohe Events, die die UI nie schickt, dürfen weder werfen noch den Rest verfälschen.
const { chromium } = require('playwright'); const { testHtml } = require('./harness');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ locale: 'de-DE' }); await p.goto(await testHtml()); await p.waitForTimeout(300);
  const out = await p.evaluate(() => { const T = window.T, out = [];
    const c = T.freeCfg('x01', { start: 501 });
    for (const ev of [{ k: 'visit', s: 200 }, { k: 'visit', s: -20 }, { k: 'visit', s: 179 }, { k: 'visit', s: 'abc' }, { k: 'dart', seg: 'T25' }, { k: 'visit', s: 1e9 }]) {
      const st = T.mkState(c); let exc = null; try { T.applyEv(st, ev, c); } catch (e) { exc = e.message; }
      // cleanEvents muss alle diese Events beim Wiederherstellen verwerfen
      const kept = T.cleanEvents([ev], c).length;
      out.push({ ev: JSON.stringify(ev), exc, rem: st.rem, kept }); }
    return out; });
  const R = [];
  for (const o of out) {
    R.push((!o.exc ? 'PASS ' : 'FAIL ') + o.ev + ' wirft nicht' + (o.exc ? ' – ' + o.exc : ''));
    R.push((Number.isInteger(o.rem) && o.rem >= 0 && o.rem <= 501 ? 'PASS ' : 'FAIL ') + o.ev + ' Rest plausibel (' + o.rem + ')');
    R.push((o.kept === 0 ? 'PASS ' : 'FAIL ') + o.ev + ' von cleanEvents verworfen');
  }
  console.log(R.join('\n')); await b.close();
  process.exit(R.some(x => x.startsWith('FAIL')) ? 1 : 0);
})();

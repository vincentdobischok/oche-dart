// QA Runde 3: kleine Höhen – wird im Spielbereich (x01 / Match) etwas abgeschnitten oder vom Tastenfeld verdeckt?
const { chromium } = require('playwright'); const serve = require('./serve'); const SHOTS = require('../test/env').out('fit3');
const R = []; const ok = (n, c, x = '') => R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' ? ' – ' + x : ''));
(async () => { const srv = await serve(); const b = await chromium.launch();
  for (const [w, h] of [[375, 667], [360, 640], [360, 740], [390, 664], [390, 844], [430, 932]]) {
    const ctx = await b.newContext({ locale: 'de-DE', viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }); const p = await ctx.newPage();
    await p.addInitScript(() => { window.__ocheBotDelay = 5; if (!localStorage.getItem('oche.v1')) localStorage.setItem('oche.v1', JSON.stringify({ v: 1, profile: { name: 'WWWWWWWWWWWWWWWWWWWW', settings: { theme: 'dark' } } })); });
    await p.goto(srv.url); await p.waitForTimeout(500);
    const a = async (x, y) => {
      const s = `[data-act="${x}"]${y != null ? `[data-arg="${y}"]` : ''}:visible`;
      // Phase B: Schnelltasten personalisiert/Finish-Werte – fehlt der Wert als Chip, über das Tastenfeld eingeben
      // Phase B (UX-10): Eingabe-Art gilt pro Spieler – steht der Spieler auf Dart für Dart, für die Summen-Eingabe umschalten
      if (x === 'g.chip' && !(await p.locator(s).count()) && await p.locator('.mult-row').count()) await a('g.mode', 'visit');
      if (x === 'g.chip' && !(await p.locator(s).count())) { for (const d of String(y)) await a('g.digit', d); await a('g.ok'); await p.waitForTimeout(300); return; }
      await p.locator(s).first().tap(); await p.waitForTimeout(x === 'g.chip' ? 450 : 150);
    };
    const probe = async tag => {
      const r = await p.evaluate(() => {
        const z = document.querySelector('.mzone, .x01, .botzone'); const d = document.querySelector('.deck'); if (!z) return { err: 'keine Zone' };
        const zr = z.getBoundingClientRect(), dr = d ? d.getBoundingClientRect() : { top: innerHeight };
        const bad = [];
        z.querySelectorAll('*').forEach(e => { const r = e.getBoundingClientRect(); if (!r.height || getComputedStyle(e).visibility === 'hidden' || e.closest('.flashable') && 0) return;
          if (r.top < zr.top - 1 || r.bottom > zr.bottom + 1 || r.bottom > dr.top + 1) bad.push(e.className + '[' + Math.round(r.top) + '-' + Math.round(r.bottom) + ']'); });
        document.querySelectorAll('.pcard').forEach(c => { const cr = c.getBoundingClientRect(); c.querySelectorAll('*').forEach(e => { const r = e.getBoundingClientRect(); if (r.height && (r.bottom > cr.bottom + 1)) bad.push('card>' + e.className); }); });
        return { zone: [Math.round(zr.top), Math.round(zr.bottom)], deckTop: Math.round(dr.top), deckBottom: Math.round(d ? d.getBoundingClientRect().bottom : 0), bad: [...new Set(bad)].slice(0, 5) };
      });
      ok(`[${w}x${h}] ${tag}: nichts verdeckt/abgeschnitten`, !r.err && !r.bad.length && r.deckBottom <= h + 1, JSON.stringify(r));
      await p.screenshot({ path: SHOTS + `fit-${w}x${h}-${tag}.png` });
    };
    const quit = async () => { await a('g.close'); await p.locator('.dlg .btn.danger').tap(); await p.waitForTimeout(500); if (await p.locator('[data-act="nav"][data-arg="home"]:visible').count()) await a('nav', 'home'); };
    const vis = async () => { if (await p.locator('.mult-row').count()) await a('g.mode', 'visit'); };
    // Solo X01
    await a('nav', 'train'); await a('setup', 'x01'); await p.waitForTimeout(200); await a('setOpt', 'input=visit'); await a('setupGo'); await p.waitForTimeout(300);
    for (const v of ['180', '180']) await a('g.chip', v); await a('g.digit', '1'); await a('g.digit', '0'); await a('g.ok'); await p.waitForTimeout(200);
    await probe('solo-visit'); await a('g.mode', 'dart'); await probe('solo-dart'); await quit();
    // Duo
    const mp = async (names, bots) => { if (!(await p.locator('[data-act="nav"][data-arg="home"]:visible').count())) await a('nav', 'train'); await a('nav', 'home'); await a('setup', 'mp');   /* Phase C: Match-Setup über Start */ await p.waitForTimeout(250);
      for (const n of names) { await p.fill('#mpName', n); await a('mp.add'); }
      for (let i = 0; i < bots; i++) { await a('mp.botSheet', '-1'); await p.waitForTimeout(250); await a('mp.preset', '45'); await a('mp.botOk'); }
      await a('mp.opt', 'startMode=fix'); await a('mp.start'); await p.waitForTimeout(400); await vis(); };
    await mp(['Maximilian-Alexander'], 0);
    for (const v of ['180', '180', '180']) await a('g.chip', v);  // ich 141, Gast 321 → Gast dran? nein: ich 321→141? Reihenfolge: ich 180, Gast 180, ich 180
    await a('g.chip', '100');
    await probe('duo-visit'); await a('g.mode', 'dart'); await probe('duo-dart'); await quit();
    await mp([], 1); await probe('bot-visit'); await p.evaluate(() => { window.__ocheBotDelay = 5000; }); await a('g.chip', '60'); await p.waitForTimeout(700); await probe('bot-turn'); await p.evaluate(() => { window.__ocheBotDelay = 5; }); await quit();
    await mp(['Maximilian-Alexander', 'Bruder'], 0); for (const v of ['180', '180']) await a('g.chip', v); await probe('three-visit'); await a('g.mode', 'dart'); await probe('three-dart'); await quit();
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(R.filter(r => !r.startsWith('PASS')).join('\n')); const f = R.filter(r => r.startsWith('FAIL')).length; console.log(f ? f + ' FAIL von ' + R.length : 'ALLE PASS (' + R.length + ')'); process.exit(f ? 1 : 0);
})();

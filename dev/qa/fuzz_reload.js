// Reload-Fuzz: zufällig spielen, dann Seite neu laden → Spiel muss identisch weiterlaufen (Events, Rest, Spieler am Zug).
const { chromium } = require('playwright'); const { testHtml } = require('./harness');
(async () => {
  const URL = await testHtml(['partyCfg', 'PARTY_MODES', 'VS_MODES']);
  const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'de-DE', viewport: { width: 390, height: 844 } }); const p = await ctx.newPage();
  await p.addInitScript(() => { let x = 123456789; Math.random = () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; }; });   // deterministischer Zufall
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL); await p.waitForTimeout(400);
  const finds = []; let seed = 1, asks = 0, botExtra = 0, party = 0;
  for (let round = 0; round < 40; round++) {
    const before = await p.evaluate(async (seed) => {
      const T = window.T, R = T.mulberry32(seed), ri = n => Math.floor(R() * n);
      const pty = seed % 6 === 0, back = seed % 6 === 3 && T.getG() && T.getG().cfg.type === 'party';
      if (!T.getG() || T.getRoute() !== 'game' || pty || back) {
        const r0 = R(), r = pty ? .4 : back ? (r0 < .5 ? .1 : .7) : r0; let cfg;   // jede 6. Runde: neues Spiel in einem Spielmodus (Phase D)
        if (r < .3) cfg = T.freeCfg('x01', { start: 501 });
        else if (r < .5) { const cb = T.calibrateBot(55, null); cfg = T.partyCfg(T.PARTY_MODES.concat(T.VS_MODES)[ri(T.PARTY_MODES.length + T.VS_MODES.length)], [{ nm: 'Du', k: 'me' }, { nm: 'Bot', k: 'bot', avg: 55, sig: cb.sig, sigD: cb.sigD }, { nm: 'Anna', k: 'guest' }], { first: ri(3) }); }   // Phase D
        else if (r < .8) cfg = T.cleanMatchCfg({ mode: 'mp', players: [{ nm: 'Du', k: 'me' }, { nm: 'Bot', k: 'bot', avg: 60 }, { nm: 'Anna', k: 'guest' }], params: { start: 301, dOut: true, fmt: 'bo', legs: 3, sets: 0, first: ri(3) } });
        else cfg = T.levelCfg(1 + ri(300));
        T.startGame(cfg);
      }
      const n = 3 + ri(25);
      for (let i = 0; i < n; i++) {
        const dlg = document.querySelector('#layer .dlg'), row = document.querySelector('.deck .dbl-row'); let cs;
        if (dlg) cs = Array.from(dlg.querySelectorAll('button:not(:disabled)')).filter(b => !b.hasAttribute('data-back'));
        else if (row && R() < .5) break;                                  // offene Doppel-Abfrage: so neu laden – sie muss den Reload überstehen
        else if (row) cs = Array.from(row.querySelectorAll('button:not(:disabled)'));
        else cs = Array.from(document.querySelectorAll('#view [data-act]:not(:disabled)')).filter(e => e.offsetParent && !/g\.close|g\.mic|nav/.test(e.dataset.act));
        if (!cs.length) { await new Promise(r => setTimeout(r, 150)); continue; }
        cs[ri(cs.length)].click(); await new Promise(r => setTimeout(r, R() < .3 ? 400 : 20));
      }
      const G = T.getG(); if (!G || T.getRoute() !== 'game' || T.isDone(G.st, G.cfg)) return null;   // beendet → nach Reload korrekt das Ergebnis
      const a = T.active(G.st, G.cfg);
      const row = document.querySelector('.deck .dbl-row');
      return { nev: G.events.length, rem: a.st.rem, cur: G.st.cur, ev: JSON.stringify(G.events), type: G.cfg.type, hold: !!G.ui.hold, ask: row ? row.innerText : '' };
    }, seed++);
    await p.reload(); await p.waitForTimeout(500);
    const after = await p.evaluate(() => { const T = window.T, G = T.getG(); if (!G) return { route: T.getRoute() }; const a = T.active(G.st, G.cfg), row = document.querySelector('.deck .dbl-row'); return { nev: G.events.length, rem: a.st.rem, cur: G.st.cur, ev: JSON.stringify(G.events), route: T.getRoute(), ask: row ? row.innerText : '' }; });
    if (before && before.ask) asks++;
    if (before && before.type === 'party') party++;
    // Bot-Timer kann zwischen Messung und Reload (bzw. direkt nach dem Reload) regulär weiterwerfen: dann sind nur
    // zusätzliche Bot-Darts hinten angehängt (keine Änderung/Verdopplung der vorhandenen Ereignisse). Das ist korrekt.
    let botOnly = false;
    if (before && after.ev && after.ev !== before.ev && (before.type === 'match' || before.type === 'party') && after.ev.startsWith(before.ev.slice(0, -1))) {
      const A = JSON.parse(before.ev), B = JSON.parse(after.ev);
      botOnly = B.length > A.length && A.every((e, j) => JSON.stringify(e) === JSON.stringify(B[j])) && B.slice(A.length).every(e => e.bot);
      if (botOnly) botExtra++;
    }
    if (before && ((after.ev !== before.ev && !botOnly) || after.route !== 'game' || (after.ask !== before.ask && !botOnly))) {
      let diff = after.ask !== before.ask ? 'Doppel-Abfrage: ' + JSON.stringify(before.ask) + ' → ' + JSON.stringify(after.ask) : "kein Spiel nach Reload"; if (after.ev) { const A = JSON.parse(before.ev), B = JSON.parse(after.ev); const i = A.findIndex((e, j) => JSON.stringify(e) !== JSON.stringify(B[j])); diff = i < 0 ? diff : JSON.stringify(A[i]) + " → " + JSON.stringify(B[i]); }
      finds.push({ round, type: before.type, hold: before.hold, diff, remBefore: before.rem, remAfter: after.rem, route: after.route });
    }
    await p.waitForTimeout(300);
  }
  console.log('Funde:', finds.length); finds.slice(0, 10).forEach(x => console.log(JSON.stringify(x)));
  console.log('pageerrors', errs.length, [...new Set(errs)].slice(0, 5));
  await b.close();
  console.log('Spielmodi (Phase D) neu geladen:', party, '· offene Doppel-Abfragen beim Reload:', asks, '· Bot warf über den Reload weiter:', botExtra);
  if (!party) finds.push({ diff: 'nie in einem Spielmodus neu geladen' });
  if (!asks) finds.push({ diff: 'nie mit offener Doppel-Abfrage neu geladen' });
  const bad = finds.length + errs.length;
  console.log(bad ? 'FAIL Reload-Fuzz' : 'PASS Reload-Fuzz (40 Runden, ' + asks + '× offene Doppel-Abfrage)');
  process.exit(bad ? 1 : 0);
})();

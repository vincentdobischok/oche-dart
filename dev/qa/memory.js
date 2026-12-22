// Speicherwachstum: 200 simulierte Sessions (Worst-Case: Dart-für-Dart, 33 Aufnahmen) → State < 400 KB
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ locale: 'de-DE' });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(await require('./harness').testHtml()); await p.waitForTimeout(400);
  const r = await p.evaluate(() => {
    const { mkState, applyEv, summarize, compact, getS, migrate } = window.T;
    const S = getS();
    const segs = ['T20','S20','S5','S1','T5','T1','D20','S20','MISS'];
    const t0 = Date.now() - 200 * 864e5;
    for (let i = 0; i < 200; i++) {
      const c = { type: 'score100', params: { visits: 33 } };
      const st = mkState(c);
      for (let d = 0; d < 99; d++) applyEv(st, { k: 'dart', seg: segs[(d * 7 + i) % segs.length] }, c);
      const sm = summarize(st.log);
      S.sessions.push({ id: 'x' + i, ts: t0 + i * 864e5, mode: 'score100', n: null, t: '99 Darts auf die 20', sm, tg: '20',
        v: st.log.sv.map(v => ({ s: v.s, d: v.d, g: v.g })), res: { value: 50, stars: null, passed: null, label: '50,0 Ø', ab: 0 } });
      compact();
    }
    // zusätzlich 200 Multiplayer-Matches mit 8 Spielern (je 60 Aufnahmen pro Spieler)
    for (let i = 0; i < 200; i++) {
      const mp = Array.from({ length: 8 }, (_, j) => ({ nm: 'Spieler Nummer ' + j, k: j ? 'guest' : 'me', w: j ? 0 : 1, legs: 1, sets: 0, avg: 55.5, f9: 60.1, dq: 33.3, h100: 3, h140: 1, h180: 0, hf: 81, da: 9, dh: 3, d: 180, v: Array.from({ length: 60 }, (_, k) => (k * 37 + j) % 181) }));
      S.sessions.push({ id: 'm' + i, ts: t0 + i * 864e5 + 1000, mode: 'mp', n: null, t: '501 · 8 Spieler', mf: 'Best of 5 Sets · je Best of 5 Legs', sm: summarize({ darts: 180, sv: [], dbl: [], coL: 0, coD: 0, coC: 0, legs: [], fin: [] }), v: [], mp, res: { value: 55, stars: null, passed: true, label: 'Sieg (8 Spieler)', ab: 0 } });
      compact();
    }
    for (let n = 1; n <= 300; n++) S.levels[n] = { stars: 3, best: 100, attempts: 20, fs: 0, passed: true, passedAt: Date.now() };
    compact();
    const size = JSON.stringify(S).length;
    const back = migrate(JSON.parse(JSON.stringify(S)));
    return { size, sessions: S.sessions.length, agg: Object.keys(S.agg).length, same: JSON.stringify(back).length === size };
  });
  const pass = r.size < 400 * 1024 && errs.length === 0;
  console.log((pass ? 'PASS' : 'FAIL') + ' State nach 200 Sessions: ' + (r.size / 1024).toFixed(1) + ' KB, ' + r.sessions + ' Roh-Sessions, ' + r.agg + ' Tage verdichtet');
  console.log((r.same ? 'PASS' : 'FAIL') + ' migrate() erhält gültige Daten verlustfrei');
  await b.close(); process.exitCode = pass && r.same ? 0 : 1;
})();

// QA Phase B: Regressionen aus der unabhängigen Prüfung.
// - Checkout-Training: bewusster Setup-Dart bei checkbarem Rest (Rest 40, S20) zählt nicht mehr automatisch als Doppelversuch,
//   sondern läuft über dieselbe Doppel-Abfrage wie im Leg (inkl. Reload, Undo, „Nur Checkout“/„Aus“); alte Spielstände unverändert.
// - 501 Summe: Rest 40, 20 geworfen → Abfrage 0–3 ohne Vorauswahl, 0 → keine Doppelversuche.
// - Rest-Knopf (Großanzeige) auch bei 360×640 ≥ 44 px (3 Spieler, Finish Dart für Dart).
// - Artifact-Build enthält keinen Mikrofon-/Aufnahme-Code (nur PWA), kein alert/confirm/prompt, Datei-Download nur über claude.use('downloads').
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { APP_HTML } = require('./env');
const { testHtml } = require('../qa/harness');
const R = []; const ok = (n, c, x = '') => R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' ? ' – ' + x : ''));
const wait = (p, ms = 160) => p.waitForTimeout(ms);

(async () => {
  // ---------- statisch: Artifact vs. PWA ----------
  const art = fs.readFileSync(APP_HTML, 'utf8'), pwa = fs.readFileSync(path.join(path.dirname(APP_HTML), 'pwa-src.html'), 'utf8');
  ok('Artifact: kein getUserMedia/new MediaRecorder', !/getUserMedia|new MediaRecorder/.test(art));
  ok('PWA: eigene Aufnahmen enthalten', /getUserMedia/.test(pwa) && /new MediaRecorder/.test(pwa));
  ok('Artifact: kein alert/confirm/prompt', !/\b(alert|confirm|prompt)\(/.test(art));
  ok('Artifact: kein a.download / Blob-Download', !/\.download\s*=/.test(art));

  const URL = await testHtml([]);
  const b = await chromium.launch();
  const page = async (w = 390, h = 844, touch = false) => {
    const ctx = await b.newContext({ locale: 'de-DE', viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch });
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.addInitScript(() => { window.__ocheBotDelay = 5; });
    await p.goto(URL); await wait(p, 400);
    return { ctx, p };
  };
  const sel = (a, arg) => (arg != null ? `[data-act="${a}"][data-arg="${arg}"]` : `[data-act="${a}"]`) + ':visible';
  const act = async (p, a, arg) => { await p.locator(sel(a, arg)).first().click({ timeout: 5000 }); await wait(p, a === 'g.chip' ? 260 : 140); };
  const S = p => p.evaluate(() => { const G = T.getG(), a = T.active(G.st, G.cfg); return { rem: a.st.rem, vd: a.st.vd, coD: a.st.log.coD, coL: a.st.log.coL, coU: a.st.log.coU, dbl: JSON.stringify(a.st.log.dbl), ask: !!G.ui.ask, keys: [...document.querySelectorAll('.dbl-row .dq')].map(e => e.textContent.trim()).join(','), pressed: document.querySelectorAll('.dbl-row [aria-pressed="true"]').length, route: (document.querySelector('.co-chips') || {}).textContent || '' }; });
  const startCo = (p, starts) => p.evaluate(starts => { const c = T.freeCfg('random', { range: [40, 40] }); c.params.starts = starts; T.startGame(c); }, starts).then(() => wait(p, 300));

  // ---------- Checkout-Training ----------
  {
    const { ctx, p } = await page();
    await startCo(p, [40, 40, 32]);
    await act(p, 'g.num', '20');
    let s = await S(p);
    ok('CO: Rest 40, S20 → Rest 20, noch kein Doppelversuch', s.rem === 20 && s.coD === 0 && !s.ask, JSON.stringify(s));
    ok('CO: Profi-Weg für den aktuellen Rest (D10)', /D10/.test(s.route), s.route);
    await act(p, 'g.mult', 'D'); await act(p, 'g.num', '10');
    s = await S(p);
    ok('CO: Treffer D10 nach S20 → Abfrage 1–2, keine Vorauswahl', s.ask && s.keys === '1,2' && !s.pressed, JSON.stringify(s));
    await act(p, 'g.dd', '1');
    s = await S(p);
    ok('CO: „1“ (nur der Treffer) → S20 zählt nicht als Doppelversuch', s.coD === 1 && s.coL === 1 && s.dbl === '[["D10",true]]', JSON.stringify(s));
    await act(p, 'g.num', '20'); await act(p, 'g.num', '10'); await act(p, 'g.num', '5');
    s = await S(p);
    ok('CO: drei Fehlwürfe → Abfrage 0–3', s.ask && s.keys === '0,1,2,3', JSON.stringify(s));
    await p.reload(); await wait(p, 500);
    s = await S(p);
    ok('CO: Abfrage übersteht Reload', s.ask && s.keys === '0,1,2,3' && s.rem === 10 && s.vd === 2, JSON.stringify(s));
    await act(p, 'g.dd', '0');
    s = await S(p);
    ok('CO: 0 → keine Doppelversuche', s.coD === 1 && s.rem === 5, JSON.stringify(s));
    await act(p, 'g.undo');
    s = await S(p);
    ok('CO: Undo nimmt den letzten Dart zurück', s.rem === 10 && s.vd === 2 && s.coD === 1 && !s.ask, JSON.stringify(s));
    await act(p, 'g.num', '5'); await act(p, 'g.dd', '2');
    s = await S(p);
    ok('CO: 2 → die letzten beiden Fehlwürfe zählen', s.coD === 3 && s.dbl === '[["D10",true],["D10",false],["D5",false]]', JSON.stringify(s));
    // Modus „Aus“: nichts erfassen, Checkout als ungezählt
    await p.evaluate(() => { T.getS().profile.settings.dblMode = 'off'; T.commit(); });
    await startCo(p, [40]);
    await act(p, 'g.num', '20'); await act(p, 'g.mult', 'D'); await act(p, 'g.num', '10');
    s = await S(p);
    ok('CO „Aus“: keine Abfrage, keine Doppelversuche, Checkout ungezählt', !s.ask && s.coD === 0 && s.coL === 0 && s.coU === 1, JSON.stringify(s));
    ok('CO: keine Seitenfehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }
  // ---------- Engine: alte Spielstände (ohne dd) zählen wie bisher alle Darts mit checkbarem Rest ----------
  {
    const { ctx, p } = await page();
    const r = await p.evaluate(() => {
      const c = T.freeCfg('random', { range: [40, 40] }); c.params.starts = [40];
      const st = T.mkState(c);
      for (const seg of ['S20', 'S10', 'D5']) T.applyEv(st, { k: 'dart', seg }, c);
      return { coD: st.log.coD, coL: st.log.coL, dbl: JSON.stringify(st.log.dbl) };
    });
    ok('CO-Engine: Ereignisse ohne Antwort → alle Darts mit checkbarem Rest (wie vorher)', r.coD === 3 && r.coL === 1, JSON.stringify(r));
    await ctx.close();
  }
  // ---------- 501 Summe: Rest 40, 20 geworfen ----------
  {
    const { ctx, p } = await page();
    await p.evaluate(() => { const s = T.getS().profile.settings; s.defaultInput = 'visit'; s.autoDart = false; T.startGame(T.freeCfg('x01', { start: 501 })); });
    await wait(p, 300);
    await act(p, 'g.chip', '180'); await act(p, 'g.chip', '180');
    for (const d of '101') await act(p, 'g.digit', d);
    await act(p, 'g.ok'); await act(p, 'g.dd', '0');
    for (const d of '20') await act(p, 'g.digit', d);
    await act(p, 'g.ok');
    let s = await S(p);
    ok('501: Rest 40, 20 → Abfrage 0–3 ohne Vorauswahl', s.ask && s.keys === '0,1,2,3' && !s.pressed, JSON.stringify(s));
    await act(p, 'g.dd', '0');
    s = await S(p);
    ok('501: 0 → kein Doppelversuch, Rest 20', s.coD === 0 && s.rem === 20, JSON.stringify(s));
    await ctx.close();
  }
  // ---------- Rest-Knopf ≥ 44 px bei 360×640 ----------
  {
    const { ctx, p } = await page(360, 640, true);
    await p.evaluate(() => T.startGame(T.cleanMatchCfg({ mode: 'mp', players: [{ k: 'me', nm: 'A' }, { k: 'guest', nm: 'B' }, { k: 'guest', nm: 'C' }], params: { start: 501, dOut: true, dIn: false, fmt: 'bo', legs: 1, sets: 0, first: 0 } })));
    await wait(p, 1600);
    const hs = await p.evaluate(() => [...document.querySelectorAll('[data-act="g.big"]')].filter(e => e.getBoundingClientRect().width).map(e => { const r = e.getBoundingClientRect(); return Math.round(r.width) + 'x' + Math.round(r.height); }));
    ok('360×640, 3 Spieler: Rest-Knöpfe ≥ 44 px', hs.length && hs.every(x => x.split('x').every(v => +v >= 44)), hs.join(' '));
    const v = await p.evaluate(() => { const e = document.querySelector('#view'); return Math.max(document.documentElement.scrollWidth - innerWidth, e.scrollHeight - e.clientHeight); });
    ok('360×640, 3 Spieler: kein Overflow/Scrollen', v <= 1, String(v));
    await ctx.close();
  }
  await b.close();
  console.log(R.filter(r => !r.startsWith('PASS')).join('\n'));
  const f = R.filter(r => r.startsWith('FAIL')).length; console.log(f ? f + ' FAIL von ' + R.length : 'ALLE PASS (' + R.length + ')'); process.exit(f ? 1 : 0);
})().catch(e => { console.log('ABBRUCH ' + e.message); process.exit(1); });

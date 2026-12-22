const { chromium } = require('playwright');
const env = require('./env');
const SH = env.out('full');
let URL;
const results = [];
const ok = (name, cond, extra='') => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (extra ? ' – ' + extra : '')); };
async function run(w, h, tag) {
  const b = await chromium.launch();
  const ctx = await b.newContext({ locale: 'de-DE', viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  const wait = (ms=250) => p.waitForTimeout(ms);
  const act = async (a, arg) => { if (a === 'nav' && arg === 'path' && !(await p.locator(`[data-act="nav"][data-arg="path"]:visible`).count())) { await p.locator('#nav [data-arg="home"]').click(); await p.waitForTimeout(150); }   /* Phase C: Pfad ist über den Start-Screen erreichbar */ const sel = arg != null ? `[data-act="${a}"][data-arg="${arg}"]` : `[data-act="${a}"]`; await p.locator(sel + ":visible").first().click(); await wait(120); };
  const overflow = async () => p.evaluate(() => { const v = document.querySelector('#view'); return Math.max(document.documentElement.scrollWidth - innerWidth, v.scrollWidth - v.clientWidth); });
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('oche.v1') || 'null'));
  const shot = async n => { await p.screenshot({ path: SH + tag + '-' + n + '.png' }); const o = await overflow(); ok(`[${tag}] kein Overflow ${n}`, o <= 0, 'px ' + o); };
  const dbl = async (dd, cd) => { if (cd != null) { await p.locator(`.dbl-row [data-cd="${cd}"]`).click(); await p.waitForTimeout(120); if (!(await p.locator('.dbl-row [data-dd]').count())) { ok('Doppel-Abfrage Stufe 2 nur übersprungen, wenn eindeutig 1', dd === 1, 'erwartet dd ' + dd); return; } } await p.locator(`.dbl-row [data-dd="${dd}"]`).click(); await p.waitForTimeout(150); };

  await p.goto(URL); await wait(700);
  await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  await shot('home');
  // Level 1 bestehen
  await act('nav', 'path'); await wait(300); await shot('path');
  await p.locator('#node-1 button.hit').click(); await wait(400); await shot('sheet');
  await act('startLevel', '1'); await wait(200); await shot('game-sum');
  await act('g.digit', '4'); await act('g.digit', '5'); await shot('game-entry');
  await act('g.ok'); await wait(1200);
  ok(`[${tag}] Level 1 Ergebnis-Screen`, (await p.textContent('.res-head h1')).includes('Geschafft'));
  await shot('result-pass');
  let s = await state();
  ok(`[${tag}] Level 1 bestanden + Sterne`, s.levels[1].passed && s.levels[1].stars === 2, JSON.stringify(s.levels[1]));   // Phase E: 45 Punkte = 2 Sterne (Schwellen 26, 39, 56)
  await act('res.next'); await wait(500);
  ok(`[${tag}] Level 2 freigeschaltet (Sheet offen)`, await p.locator('.sheet [data-act=startLevel][data-arg="2"]').count() === 1);
  // Level 2 nicht bestehen (9 Darts daneben)
  await act('startLevel', '2'); await wait(200);
  await act('g.hit', 'S'); await shot('game-hit');
  await act('g.undo');
  for (let i = 0; i < 9; i++) await act('g.hit', 'MISS');
  await wait(1100);
  ok(`[${tag}] Level-Fail`, (await p.textContent('.res-head h1')).includes('Knapp'));
  await shot('result-fail');
  s = await state();
  ok(`[${tag}] Fail zählt Versuch`, s.levels[2].attempts === 1 && !s.levels[2].passed);
  // Level 3 Dart-Modus testen? Level 4 score_streak mit Dart-für-Dart
  await act('nav', 'path'); await wait(200);
  // 501 komplett: Bust + Checkout
  await act('nav', 'train'); await wait(200); await shot('train');
  await act('setup', 'x01'); await wait(300); await shot('setup-x01');
  await act('setOpt', 'input=visit');
  await act('setupGo'); await wait(300); await shot('x01-start');
  for (const v of ['180', '140', '100']) await act('g.chip', v);
  ok(`[${tag}] 501 Rest 81`, (await p.textContent('.x01 .rest')).trim() === '81');
  await shot('x01-81');
  // Phase B: im Finish zeigen die Schnelltasten Rest/Setup-Werte (keine Bust-Werte) → 85 über das Tastenfeld
  await act('g.digit','8'); await act('g.digit','5'); await act('g.ok'); await wait(200); // Bust (85 > 81)
  ok(`[${tag}] Bust fragt Doppel 0..2`, (await p.locator('.dbl-row [data-dd]').allTextContents()).join() === '0,1,2');
  await dbl(0);
  ok(`[${tag}] 501 Bust → Rest bleibt 81`, (await p.textContent('.x01 .rest')).trim() === '81');
  await act('g.digit','4'); await act('g.digit','1'); await act('g.ok'); await wait(200); // Rest 40 → Dart-Modus
  ok(`[${tag}] 41 von 81 fragt 0..1`, (await p.locator('.dbl-row [data-dd]').allTextContents()).join() === '0,1');
  await dbl(0); await wait(150);
  ok(`[${tag}] Auto-Wechsel Dart für Dart bei Rest 40`, await p.locator('.mult-row').count() === 1);
  await shot('x01-40-dart');
  await act('g.num', '20'); // S20 → 20
  await act('g.mult', 'D'); await act('g.num', '10'); await wait(200);
  ok(`[${tag}] Dart-Modus Checkout fragt 1..2`, (await p.locator('.dbl-row [data-dd]').allTextContents()).join() === '1,2');
  await dbl(2); await wait(1200);
  ok(`[${tag}] 501 Checkout → Ergebnis`, (await p.textContent('.res-head h1')).includes('Fertig'));
  await shot('x01-result');
  s = await state();
  const last = s.sessions[s.sessions.length - 1];
  ok(`[${tag}] 501 Leg Darts`, last.sm.legs === 1 && last.sm.legD === 17, JSON.stringify({legs:last.sm.legs, d:last.sm.legD, hf:last.sm.hf, bu:last.sm.bu}));
  ok(`[${tag}] Höchstes Finish 40`, last.sm.hf === 40);
  // zweites Leg: Summe-Checkout mit Dialog
  await act('res.again'); await wait(300);
  for (const v of ['180', '180']) await act('g.chip', v);
  await act('g.digit','1'); await act('g.digit','4'); await act('g.digit','1'); await act('g.ok'); await wait(300);
  await shot('x01-dialog');
  // Phase B: 141 geht nur mit 3 Darts und genau 1 Dart aufs Doppel → beide Stufen eindeutig, keine Abfrage
  ok(`[${tag}] Checkout 141: eindeutig (3 Darts, 1 aufs Doppel) → keine Abfrage`, (await p.locator('.dbl-row').count()) === 0);
  await wait(1200);
  ok(`[${tag}] 9-Darter per Summe gecheckt`, (await p.textContent('.res-head h1')).includes('Fertig'));
  s = await state();
  ok(`[${tag}] Rekord kürzestes Leg 9`, s.records.fewest501 && s.records.fewest501.v === 9, JSON.stringify(s.records.fewest501));
  // Doppel-Training (ATC)
  await act('nav', 'train'); await wait(200);
  await act('setup', 'doubles'); await wait(200);
  await act('setupGo'); await wait(300); await shot('atc');
  for (let i = 0; i < 21; i++) { await act('g.hit', 'MISS'); await act('g.hit', 'HIT'); }
  await wait(1100);
  ok(`[${tag}] Doppel-Runde fertig`, (await p.textContent('.res-head h1')).includes('Fertig'));
  await shot('atc-result');
  s = await state();
  ok(`[${tag}] ATC-Rekord 42 Darts`, s.records.atcDarts && s.records.atcDarts.v === 42);
  // Bob's 27
  await act('nav', 'train'); await act('setup', 'bobs'); await act('setupGo'); await wait(200);
  await act('g.hpr', '1'); await shot('bobs');
  for (let i = 0; i < 20; i++) await act('g.hpr', '2');
  await wait(1100);
  ok(`[${tag}] Bob's 27 Ergebnis`, await p.locator('.res-head').count() === 1);
  // Quiz
  await act('nav', 'train'); await act('setup', 'quiz'); await act('setOpt', 'range=2-60'); await act('setupGo'); await wait(200);
  await shot('quiz');
  for (let q = 0; q < 10; q++) {
    const n = +(await p.textContent('.visit .total'));
    const route = await p.evaluate(n => { return null; }, n);
    // gültiger Weg: bei gerader Zahl ≤ 40 D(n/2), sonst S(n-40)+D20 bzw. S(n-32) D16, 50 = Bull
    let toks;
    if (n === 50) toks = [['tok','BULL']];
    else if (n % 2 === 0 && n <= 40) toks = [['D', n/2]];
    else if (n > 40) toks = [['S', n-40], ['D', 20]];
    else toks = [['S', 1], ['D', (n-1)/2]];
    for (const [m, v] of toks) { if (m === 'tok') await act('g.tok', v); else { if (m !== 'S') await act('g.mult', m); await act('g.num', String(v)); } }
    await act('g.qcheck');
    if (q === 0) await shot('quiz-fb');
    await act('g.qnext'); await wait(150);
  }
  await wait(600);
  s = await state();
  const qs = s.sessions[s.sessions.length - 1];
  ok(`[${tag}] Quiz 10/10 (jeder gültige Weg)`, qs.res.value === 10, JSON.stringify(qs.res));
  // Checkout-Trainer (121-Leiter) kurz: 9 Miss → Ziel bleibt 121
  await act('nav', 'train'); await act('setup', 'checkout'); await act('setupGo'); await wait(200);
  await act('g.mult','T'); await act('g.num','20'); await shot('ladder');
  await act('g.close'); await wait(200); await shot('abort-dialog');
  await p.locator('.dlg .btn.danger').click(); await wait(500);
  ok(`[${tag}] Abbrechen mit In-Page-Dialog`, await p.locator('.res-head').count() === 1);
  // Level-Spiel mitten drin neu laden
  await act('nav', 'train'); await act('nav', 'path'); await wait(200);
  await p.locator('#node-2 button.hit').click(); await act('startLevel', '2');
  await act('g.hit', 'T'); await act('g.hit', 'S');
  await p.reload(); await wait(800);
  ok(`[${tag}] Reload stellt laufendes Spiel wieder her`, (await p.textContent('.goal .num')).trim().startsWith('4'));
  for (let i = 0; i < 7; i++) await act('g.hit', 'S');
  await wait(1100);
  ok(`[${tag}] Level 2 bestanden nach Reload`, (await p.textContent('.res-head h1')).includes('Geschafft'));
  // Reload behält Fortschritt
  await p.reload(); await wait(700);
  await act('nav', 'path'); await wait(300);
  ok(`[${tag}] Fortschritt nach Reload: Level 3 aktuell`, await p.locator('#node-3.current').count() === 1);
  // Level 4 (score_streak) im Dart-Modus
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('oche.v1')); s.levels[3] = {passed:true, stars:1, attempts:1, fs:0}; localStorage.setItem('oche.v1', JSON.stringify(s)); });
  await p.reload(); await wait(600);
  await act('nav','path'); await p.locator('#node-4 button.hit').click(); await act('startLevel','4'); await wait(200);
  await act('g.mode','dart'); await act('g.num','20'); await act('g.mult','T'); await act('g.num','20');
  await shot('game-dart');
  await act('g.num','5'); await wait(200);
  for (let i=0;i<4;i++){ for (const n of ['20','20','20']) await act('g.num', n); }
  await wait(1200);
  ok(`[${tag}] Level 4 per Dart-für-Dart bestanden`, (await p.textContent('.res-head h1')).includes('Geschafft'));
  // Statistik
  await act('res.next'); await wait(400); await p.keyboard.press('Escape'); await wait(200); await act('nav', 'stats'); await wait(500);
  const kpiAvg = await p.textContent('.kpis .tile .v');
  ok(`[${tag}] Statistik zeigt Ø`, /\d/.test(kpiAvg), kpiAvg);
  await shot('stats');
  await p.locator('#view').evaluate(v => v.scrollTop = 900); await wait(200); await shot('stats-2');
  await p.locator('#view').evaluate(v => v.scrollTop = 99999); await wait(200); await shot('stats-3');
  await act('statsPeriod', 'all'); await wait(300);
  // Einstellungen
  await act('nav', 'home'); await wait(200); await shot('home-data');
  await act('nav', 'settings'); await wait(300); await shot('settings');
  await act('exportToggle'); await wait(200);
  ok(`[${tag}] Export-Text vorhanden`, (await p.inputValue('#exportTa')).length > 100);
  // Light-Theme
  await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
  await act('nav', 'home'); await wait(200); await shot('light-home');
  await act('nav', 'stats'); await wait(400); await shot('light-stats');
  await act('nav','path'); await wait(300); await shot('light-path');
  await p.evaluate(() => document.documentElement.removeAttribute('data-theme'));
  await act('nav','train'); await wait(200); await shot('notheme-train');
  // Reset
  await act('nav', 'home'); await act('nav', 'settings'); await act('resetData'); await wait(200); await shot('reset-dialog');
  await p.locator('.dlg .btn.danger').click(); await wait(300);
  s = await state();
  ok(`[${tag}] Reset`, Object.keys(s.levels).length === 0);
  ok(`[${tag}] keine Konsolenfehler`, errs.length === 0, errs.join(' | '));
  await b.close();
}
(async () => {
  URL = (await env.serve()).url;
  await run(390, 844, 'w390');
  await run(360, 740, 'w360');
  console.log(results.join('\n'));
})();

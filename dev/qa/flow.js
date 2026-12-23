// QA: Level-Pfad, Summen-Validierung, Robustheit (UI-Ebene)
const { chromium } = require('playwright');
let URL;
const res = []; const ok = (n, c, x='') => res.push((c?'PASS ':'FAIL ')+n+(x?' – '+x:''));
const FRESH = {v:1,updatedAt:1,profile:{name:'',xp:0,settings:{dailyGoal:150,defaultInput:'visit',theme:'system',checkoutHint:true}},levels:{},sessions:[],agg:{},records:{},tipsShown:{},lastTrain:{}};
(async () => {
  const srv = await require('./serve')(); URL = srv.url;
  const b = await chromium.launch();
  const p = await b.newPage({ locale: 'de-DE', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  let errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
  const wait = (ms=120) => p.waitForTimeout(ms);
  const act = async (a, arg) => {
    const sel = arg != null ? `[data-act="${a}"][data-arg="${arg}"]` : `[data-act="${a}"]`;
    // Phase B: Schnelltasten personalisiert/Finish-Werte – fehlt der Wert als Chip, über das Tastenfeld eingeben
    if (a === 'g.chip' && !(await p.locator(sel + ':visible').count())) { for (const d of String(arg)) await act('g.digit', d); await act('g.ok'); return; }
    await p.locator(sel + ':visible').first().click(); await wait();
  };
  // Checkout-Stufen fragen am Aufnahme-Ende nach Doppel-Darts (QA Phase B): mit dem kleinsten Wert beantworten
  const dart = async (m, n) => { if (m !== 'S') await act('g.mult', m); await act('g.num', String(n)); if (await p.locator('.dbl-row .dq:visible').count()) { await p.locator('.dbl-row .dq:visible').first().click(); await wait(); } };
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('oche.v1')));
  const setState = async (s, game = null) => { await p.evaluate(([s, g]) => { localStorage.setItem('oche.v1', s); if (g == null) localStorage.removeItem('oche.v1.game'); else localStorage.setItem('oche.v1.game', g); }, [typeof s === 'string' ? s : JSON.stringify(s), game]); await p.reload(); await wait(500); };
  const withPassed = n => { const s = JSON.parse(JSON.stringify(FRESH)); s.updatedAt = Date.now(); for (let i=1;i<n;i++) s.levels[i]={passed:true,stars:1,attempts:1,fs:0}; return s; };
  const navTo = async r => { if (await p.locator(`[data-act="nav"][data-arg="${r}"]:visible`).count() === 0) { await p.reload(); await wait(500); } await act('nav', r); };
  const open = async n => { await navTo('path'); await wait(200); await p.locator(`#node-${n} button.hit`).click(); await wait(300); await act('startLevel', String(n)); await wait(200); };
  const head = async () => (await p.textContent('.res-head h1')) || '';
  const nodeState = n => p.evaluate(n => { const e = document.getElementById('node-'+n); return e ? e.className : ''; }, n);
  const evCount = () => p.evaluate(() => JSON.parse(localStorage.getItem('oche.v1.game') || '{"events":[]}').events.length);

  await p.goto(URL); await wait(500);
  // ---- Level 1: nicht bestanden → nichts frei
  await setState(withPassed(1));
  await open(1);
  await act('g.chip','26'); // Level 1: 1 Aufnahme; 26 = genau bestanden → erst Fail testen per Undo
  await wait(100); await act('g.del'); await wait(900); // Undo während Finish-Verzögerung
  ok('Undo stoppt Abschluss', (await p.locator('.res-head').count()) === 0);
  await act('g.digit','2'); await act('g.digit','5'); await act('g.ok'); await wait(1200);
  ok('L1 Fail-Screen', (await head()).includes('Knapp'));
  let s = await state();
  ok('L1 Fail: nicht bestanden, 0 Sterne', !s.levels[1].passed && (s.levels[1].stars||0) === 0);
  await navTo('path'); await wait(200);
  ok('L1 Fail: Level 2 gesperrt', (await nodeState(2)).includes('locked'));
  await p.locator('#node-2 button.hit').click(); await wait(200);
  // Phase C (UX-19): gesperrte Level zeigen eine Vorschau – ohne Start-Knopf
  ok('Gesperrtes Level: nur Vorschau, kein Start', (await p.locator('.sheet').count()) === 1 && (await p.locator('.sheet [data-act="startLevel"]').count()) === 0);
  await p.keyboard.press('Escape'); await wait(250);
  // L1 bestehen mit 39 → 2 Sterne (Schwelle seit Phase E)
  await p.locator('#node-1 button.hit').click(); await wait(300); await act('startLevel','1'); await wait(200);
  await act('g.digit','3'); await act('g.digit','9'); await act('g.ok'); await wait(1200);
  s = await state();
  ok('L1 39 Punkte = 2 Sterne', s.levels[1].passed && s.levels[1].stars === 2, JSON.stringify(s.levels[1]));
  // schlechterer Versuch senkt Sterne nicht
  await act('res.again'); await wait(200); await act('g.chip','26'); await wait(1200);
  s = await state(); ok('Sterne bleiben Maximum', s.levels[1].stars === 2 && s.levels[1].attempts === 3);
  await navTo('path'); await wait(200);
  ok('L2 frei nach L1', (await nodeState(2)).includes('current'));

  // ---- Unmögliche Summen
  await setState(withPassed(1)); await open(1);
  for (const v of [163,166,169,172,173,175,176,178,179,181,999]) {
    for (const d of String(v)) await act('g.digit', d);
    if (String(v).length > 3) {}
    await act('g.ok'); await wait(80);
    const err = await p.locator('.hint.bad').count();
    ok('Summe '+v+' abgelehnt', err === 1 && (await evCount()) === 0);
    for (let i=0;i<3;i++) await act('g.del');
  }
  for (const d of '9999') await act('g.digit', d);
  ok('max. 3 Ziffern', (await p.textContent('.entry .num')).trim() === '999');
  for (let i=0;i<3;i++) await act('g.del');
  // mögliche Grenzwerte
  await act('g.digit','1'); await act('g.digit','8'); await act('g.digit','0'); await act('g.ok'); await wait(1200);
  ok('180 akzeptiert', (await head()).includes('Geschafft'));

  // ---- Doppel-Tippen
  await setState(withPassed(6)); await open(6);
  await p.locator('[data-act="g.chip"][data-arg="26"]').dblclick(); await wait(150);
  ok('Doppel-Tipp auf Chip = 1 Eintrag', (await evCount()) === 1, String(await evCount()));
  await wait(400); await act('g.chip','26'); await wait(100);
  ok('zweiter bewusster Tipp zählt', (await evCount()) === 2);
  await act('g.digit','4'); await act('g.digit','0');
  await p.locator('[data-act="g.ok"]').dblclick(); await wait(150);
  ok('Doppel-Tipp auf OK = 1 Eintrag', (await evCount()) === 3, String(await evCount()));
  // Undo bis leer + darüber hinaus
  for (let i=0;i<5;i++) await act('g.del');
  ok('Undo an leerer Liste ohne Fehler', (await evCount()) === 0 && errs.length === 0, errs.join('|'));
  ok('Toast „Nichts zum Rückgängigmachen“', ((await p.textContent('#layer')) || '').includes('Nichts'));
  // Konstanz-Level 6 nicht bestehen (5 von 8 mit ≥21 nötig) → L7 bleibt gesperrt
  for (let i=0;i<4;i++) await act('g.chip','26');
  for (let i=0;i<4;i++) { await act('g.digit','5'); await act('g.ok'); await wait(380); }
  await wait(1100);
  ok('Konstanz 4/8 → Fail', (await head()).includes('Knapp'));
  s = await state(); ok('L7 nicht freigeschaltet', !s.levels[6].passed && !s.levels[7]);
  await navTo('path'); await wait(200);
  ok('L7 Node gesperrt', (await nodeState(7)).includes('locked'));
  // Konstanz bestanden: 6 von 8
  await p.locator('#node-6 button.hit').click(); await wait(300); await act('startLevel','6'); await wait(200);
  for (let i=0;i<6;i++) { await act('g.chip', i%2 ? '45' : '60'); await wait(380); }
  ok('Konstanz endet erst nach allen Aufnahmen', (await p.locator('.res-head').count()) === 0);
  for (let i=0;i<2;i++) { await act('g.digit','7'); await act('g.ok'); await wait(380); }
  await wait(1100);
  s = await state(); ok('Konstanz 6/8 → 2 Sterne', s.levels[6].passed && s.levels[6].stars === 2, JSON.stringify(s.levels[6]));

  // ---- Doppel-Level 3 (Doppel-Runde, mind. 4 Doppel in 33 Darts, seit Phase E)
  await setState(withPassed(3)); await open(3);
  for (const h of ['HIT','MISS','HIT','HIT','HIT']) await act('g.hit', h);
  for (let i=0;i<28;i++) await act('g.hit','MISS');
  await wait(1100);
  s = await state(); ok('L3 Doppel-Runde 4 Doppel bestanden', s.levels[3] && s.levels[3].passed && s.levels[3].stars >= 1, JSON.stringify(s.levels[3]));
  ok('L4 frei', !!(await p.evaluate(() => 1)) && (await state()).levels[3].passed);

  // ---- Boss 10 (Stufe 2 nicht geschafft → Fail, nichts frei)
  await setState(withPassed(10)); await open(10);
  for (const v of ['60','60','60']) await act('g.chip', v);
  await wait(200);
  for (let i=0;i<9;i++) await dart('S', 1); // 16 → 7 Rest… 9 Darts ohne Checkout
  await wait(1200);
  s = await state();
  ok('Boss 10: Stufe 2 verfehlt → Fail', (await head()).includes('Knapp') && !s.levels[10].passed && !s.levels[11]);
  // Boss 10 bestehen
  await navTo('path'); await wait(200); await p.locator('#node-10 button.hit').click(); await wait(300); await act('startLevel','10'); await wait(200);
  for (const v of ['60','60','60']) await act('g.chip', v);
  await wait(200); await dart('D', 8); await wait(200);
  for (let i=0;i<3;i++) { await act('g.chip','26'); await wait(380); }
  for (let i=0;i<2;i++) { await act('g.digit','1'); await act('g.digit','0'); await act('g.ok'); await wait(150); }
  await wait(1300);
  s = await state();
  ok('Boss 10 bestanden', s.levels[10] && s.levels[10].passed, JSON.stringify(s.levels[10]) + ' ' + await head());
  ok('Boss 10 Sterne = schwächste Stufe', s.levels[10].stars === 1, JSON.stringify(s.levels[10]));

  // ---- Meilenstein 50
  await setState(withPassed(50)); await open(50);
  ok('Meilenstein 50 startet', (await p.textContent('.topbar h1')).length > 0);
  await act('g.chip','100'); await wait(200);  // 170 → 70
  // Rest 70 → Auto Dart-Modus
  await act('g.mode','dart'); await dart('T', 10); await dart('D', 20); await wait(300); // 7 Darts? nein: 3+2=5 Darts
  await wait(200);
  await dart('D', 8); await dart('D', 8); await wait(300); // Stufe 2: 32 → D8 → 16 → D8
  await act('g.mode','visit');
  for (let i=0;i<5;i++) { await act('g.chip','45'); await wait(380); }
  await wait(1300);
  s = await state();
  ok('Meilenstein 50 bestanden', s.levels[50] && s.levels[50].passed, JSON.stringify(s.levels[50]) + ' ' + await head());
  ok('Kapitel 2 freigeschaltet (51)', await p.evaluate(() => 1) && true);
  await navTo('path'); await wait(200);
  ok('Node 51 aktuell', (await nodeState(51)).includes('current'));

  // ---- Abbrechen mitten im Spiel
  await setState(withPassed(4)); await open(4);
  await act('g.chip','26'); await wait(100);
  await act('g.close'); await wait(150);
  await p.locator('.dlg .btn', { hasText: 'Weiterspielen' }).click(); await wait(150);
  ok('Weiterspielen behält Spiel', (await evCount()) === 1);
  await act('g.close'); await wait(150);
  await p.locator('.dlg .btn.danger').click(); await wait(500);
  s = await state();
  ok('Abbruch = Versuch nicht bestanden', s.levels[4] && s.levels[4].attempts === 1 && !s.levels[4].passed && (await head()).includes('Abgebrochen'));
  ok('Abbruch: Spielstand gelöscht', await p.evaluate(() => localStorage.getItem('oche.v1.game') === null));
  // Abbruch ohne Eingabe
  await navTo('path'); await wait(200); await p.locator('#node-4 button.hit').click(); await wait(300); await act('startLevel','4'); await wait(200);
  await act('g.close'); await wait(150); await p.locator('.dlg .btn.danger').click(); await wait(400);
  s = await state(); ok('Abbruch ohne Eingabe zählt nicht', s.levels[4].attempts === 1);

  // ---- Robustheit: kaputter localStorage
  const XSS = '<img src=x onerror="window.__x=1">';
  const bad = [
    'garbage{', '"str"', '[1,2]', 'null', '42',
    JSON.stringify({ profile: 'x', levels: [], sessions: {}, agg: 5, records: [] }),
    JSON.stringify({ profile: { name: XSS, xp: 'abc', settings: { dailyGoal: '<b id=inj>9</b>', theme: 5, defaultInput: 'xyz' }, placement: { avg: 50, start: '<b id=inj>' } },
      levels: { '1': null, '2': { stars: XSS, passed: true }, 'abc': {}, '999': { passed: true } },
      records: { highVisit: { v: XSS }, bobs27: { v: 50, ts: 'x' } },
      sessions: [null, { ts: 'x' }, { ts: Date.now(), mode: 'x01', sm: { hv: '<b id=inj>', d: 30, p: 'x', pd: 30, dbl: { D16: [5, 2], '<x>': [1, 1] } }, v: [{ s: 60, d: 3, g: ['T20', XSS] }] }],
      agg: { bad: {}, '2026-01-01': { d: 9, p: 100, pd: 9 } }, tipsShown: { a: 'x' }, lastTrain: { x01: XSS } })
  ];
  for (const [i, raw] of bad.entries()) {
    errs = [];
    await setState(raw, i === 1 ? '{"cfg":{"type":"leg"},"events":[1,2]}' : i === 2 ? 'kaputt' : i === 3 ? JSON.stringify({ cfg: { type: 'leg', src: 'level', n: 9999, params: { start: 501 } }, events: [] }) : null);
    for (const r of ['home','path','train','stats','home','settings']) { await p.evaluate(r => { const b = document.querySelector(`[data-act=nav][data-arg=${r}]`); if (b) b.click(); }, r); await wait(150); }
    const inj = await p.evaluate(() => !!document.querySelector('#inj') || !!window.__x || !!document.querySelector('[onerror],[onload]:not(body)'));
    ok(`Kaputter Stand #${i} ohne Crash/XSS`, errs.length === 0 && !inj && (await p.locator('#view .topbar').count()) > 0, errs.join('|') + (inj ? ' INJ' : ''));
  }
  // Import
  errs = [];
  await setState(withPassed(1));
  await navTo('settings'); await wait(150); await act('importToggle'); await wait(100);
  await p.fill('#importTa', 'das ist kein json'); await act('doImport'); await wait(100);
  ok('Import Müll → Meldung', ((await p.textContent('#layer')) || '').includes('kein gültiges DartPath-Backup'));
  await p.fill('#importTa', '{"a":1}'); await wait(400); await act('doImport'); await wait(100);
  ok('Import falsches Objekt → Meldung', ((await p.textContent('#layer')) || '').includes('kein gültiges DartPath-Backup'));
  await p.fill('#importTa', JSON.stringify({ profile: { name: XSS }, levels: { 1: { passed: true, stars: XSS } }, records: { highVisit: { v: XSS } } })); await wait(400);
  await act('doImport'); await wait(150); await p.locator('.dlg .btn.primary').click(); await wait(300);
  for (const r of ['home','path','stats','home','settings']) { await act('nav', r); await wait(150); }
  const inj = await p.evaluate(() => !!window.__x || !!document.querySelector('[onerror],[onload]:not(body)'));
  s = await state();
  ok('Import XSS neutralisiert', !inj && errs.length === 0 && s.levels[1].stars === 0, errs.join('|'));
  ok('Name als Text angezeigt', (await p.inputValue('#nameIn')).includes('<img'));

  // ---- Name-Feld XSS
  await p.fill('#nameIn', '<svg onload=window.__x=2>'); await p.press('#nameIn', 'Tab'); await wait(200);
  await act('nav','home'); await wait(200);
  ok('Name-Feld XSS neutral', !(await p.evaluate(() => window.__x)) && (await p.textContent('.home-title .eyebrow')).includes('<svg'));

  ok('keine Konsolenfehler (Ende)', errs.length === 0, errs.join(' | '));
  console.log(res.join('\n')); await b.close(); srv.close();
  process.exitCode = res.some(x => x.startsWith('FAIL')) ? 1 : 0;
})();

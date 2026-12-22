// QA Runde 3: Long-Press per echtem Touch (CDP), Klick-Durchschlag in den Doppel-Dialog, Sondertasten, schnelles Tippen
const { chromium } = require('playwright');
const serve = require('./serve');
const R = []; const ok = (n, c, x = '') => R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' ? ' – ' + x : ''));
(async () => {
  const srv = await serve();
  const b = await chromium.launch();
  const ctx = await b.newContext({ locale: 'de-DE', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  await p.addInitScript(() => { if (!localStorage.getItem('oche.v1')) localStorage.setItem('oche.v1', JSON.stringify({ v: 1, profile: { name: 'QA', settings: { theme: 'dark' } } })); });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const cdp = await ctx.newCDPSession(p);
  const wait = (ms = 150) => p.waitForTimeout(ms);
  const sel = (a, arg) => (arg != null ? `[data-act="${a}"][data-arg="${arg}"]` : `[data-act="${a}"]`) + ':visible';
  const center = async s => { const r = await p.locator(s).first().boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const tapXY = async (x, y, ms = 40) => { await touch('touchStart', x, y); await wait(ms); await touch('touchEnd'); };
  const holdSel = async (s, ms) => { const c = await center(s); await touch('touchStart', c.x, c.y); await wait(ms); await touch('touchEnd'); await wait(400); };
  const tap = async (a, arg) => { await p.locator(sel(a, arg)).first().tap(); await wait(a === 'g.chip' ? 450 : 130); };
  const evs = () => p.evaluate(() => T.G().events.map(e => e.seg || (e.k + ':' + e.s)).join(','));
  await p.goto(srv.url.replace('index.html', 'index.html')); await wait(600);
  await p.evaluate(() => { window.T = { G: () => G }; }).catch(() => {});
  const hasG = await p.evaluate(() => { try { return typeof G !== 'undefined'; } catch (e) { return false; } });
  // G ist im Block-Scope: über die Testkopie mit T-Export prüfen wir nur die Oberfläche
  const newX01 = async input => { await tap('nav', 'train'); await wait(200); await tap('setup', 'x01'); await wait(250); await tap('setOpt', 'input=' + input); await tap('setupGo'); await wait(300); };
  const rest = async () => +(await p.textContent('.x01 .rest')).trim();
  const slots = async () => (await p.locator('.dart-slot').allTextContents()).map(s => s.trim()).join(',');
  await newX01('dart');
  // Rest 501 → schnell auf 40 bringen: T20 T20 T20 (je Long-Press) …
  for (let i = 0; i < 3; i++) await holdSel(sel('g.num', 20), 420);
  ok('3× Halten 20 → Rest 321', await rest() === 321, String(await rest()));
  // schnelles Tippen verschiedener Tasten (60 ms Abstand)
  for (const n of [1, 2, 3]) { const c = await center(sel('g.num', n)); await tapXY(c.x, c.y, 30); await wait(60); }
  await wait(300);
  ok('schnell 1,2,3 → Rest 315', await rest() === 315, String(await rest()));
  // Sondertasten lang halten
  const before = await rest();
  const tokSel = t => `[data-act="g.tok"][data-arg="${t}"]:visible`;
  for (const t of ['25', 'BULL', 'MISS']) if (await p.locator(tokSel(t)).count()) await holdSel(tokSel(t), 500);
  ok('Halten 25/Bull/Miss → je genau ein Eintrag (315−75 = 240)', await rest() === before - 75, String(await rest()));
  // Undo lang halten: genau ein Undo
  if (await p.locator(sel('g.undo')).count()) { await holdSel(sel('g.undo'), 500); ok('Halten Undo → genau ein Undo (Rest 240)', await rest() === 240, String(await rest())); }
  // auf 40 stellen: T20 T20 = 120 → 120, dann S20 S20 S20... einfacher: T20,T20, S20 → 60? 240-60-60-20=100; T20 → 40
  for (const s of [20, 20]) await holdSel(sel('g.num', s), 420);
  await p.locator(sel('g.num', 20)).first().tap(); await wait(150);   // 240-120-20 = 100
  await holdSel(sel('g.num', 20), 420);                               // 40
  ok('Rest 40', await rest() === 40, String(await rest()));
  // Klick-Durchschlag: S20 (Rest 20, D10 möglich), S10 (Rest 10), dann 3. Dart per Long-Press auf jede Zahl → Dialog
  // Prüfen für alle Zahlen 1–20: liegt im Dialog unter dem Finger ein Knopf? Dann darf der Klick ihn NICHT auslösen.
  await p.locator(sel('g.num', 10)).first().tap(); await wait(150);   // 30
  await p.locator(sel('g.num', 10)).first().tap(); await wait(150);   // 20
  // 3. Dart: Long-Press auf 7 → T7 = 21 > 20 → Bust → Dialog mit 0..2 (beide Darts standen auf Doppel)
  const keysUnder = [];
  const c7 = await center(sel('g.num', 7));
  await touch('touchStart', c7.x, c7.y); await wait(420);
  const dlgOpen = await p.locator('.dbl-row').count();
  const under = await p.evaluate(({ x, y }) => { const e = document.elementFromPoint(x, y); const b = e && e.closest('button'); return b ? b.outerHTML.slice(0, 80) : (e ? e.className : ''); }, c7);
  await touch('touchEnd'); await wait(400);
  // iOS: nach kurzem Halten (< ~500 ms) folgt ein click am Fingerpunkt → simulieren
  await p.mouse.click(c7.x, c7.y).catch(() => {}); await wait(200);
  ok('Long-Press 3. Dart (Bust) öffnet Doppel-Dialog', dlgOpen === 1, 'unter Finger: ' + under);
  ok('Klick nach Long-Press beantwortet Dialog NICHT', await p.locator('.dbl-row').count() === 1, 'Rest ' + (await p.locator('.x01 .rest').count() ? await rest() : '?'));
  await p.screenshot({ path: require('../test/env').out('touch3') + 'touch-bust-dialog.png' });
  // Zurück → Zustand wie vorher (Rest 20, zwei Darts S10,S10 in der Aufnahme)
  await p.locator('.deck [data-back]').tap(); await wait(250);
  ok('Zurück: Rest 20, Aufnahme S10,S10 unverändert', await rest() === 20 && /10,10/.test(await slots()), (await rest()) + ' ' + await slots());
  // Long-Press 10 als 3. Dart: T10=30 → Bust → Dialog, Antwort 2
  await holdSel(sel('g.num', 10), 420);
  ok('Bust-Dialog nach Long-Press 10 bietet 0..3 (40, 30, 20 checkbar)', (await p.locator('.dbl-row [data-dd]').allTextContents()).join() === '0,1,2,3', (await p.locator('.dbl-row [data-dd]').allTextContents()).join());
  await p.locator('.dbl-row [data-dd="2"]').tap(); await wait(300);
  ok('nach Bust Rest 40', await rest() === 40, String(await rest()));
  // iOS-Klick nach dem Loslassen landet auf einem Dialog-Knopf → darf nicht antworten
  await p.locator(sel('g.num', 10)).first().tap(); await wait(150);   // 30
  await p.locator(sel('g.num', 10)).first().tap(); await wait(150);   // 20
  await p.evaluate(() => { window.__clicks = 0; document.addEventListener('click', () => window.__clicks++, true); });
  { const c = await center(sel('g.num', 10)); await touch('touchStart', c.x, c.y); await wait(420);
    // Dialog so verschieben, dass „1“ genau unter dem Finger liegt (wie auf kleinen Displays möglich)
    await p.evaluate(({ x, y }) => { const d = document.querySelector('.dbl-row'), k = d.querySelector('[data-dd="1"]'), r = k.getBoundingClientRect();
      d.style.transform = (getComputedStyle(d).transform === 'none' ? '' : getComputedStyle(d).transform) + ` translate(${x - (r.left + r.width / 2)}px, ${y - (r.top + r.height / 2)}px)`; }, c);
    const hit = await p.evaluate(({ x, y }) => { const e = document.elementFromPoint(x, y); return e && e.closest('[data-dd]') ? e.closest('[data-dd]').dataset.dd : null; }, c);
    R.push('INFO unter Finger: dd=' + hit);
    await touch('touchEnd'); }
  await wait(300);
  const nat = await p.evaluate(() => window.__clicks);
  await p.evaluate(() => { document.querySelector('.dbl-row').style.transform = ''; });
  ok('Klick auf Dialog-Knopf direkt nach Long-Press wird verworfen', await p.locator('.dbl-row').count() === 1, 'native Klicks: ' + nat);
  await p.locator('.dbl-row [data-dd="1"]').tap(); await wait(300);
  ok('danach normales Antippen beantwortet (Rest 40)', await p.locator('.dbl-row').count() === 0 && await rest() === 40, String(await rest()));
  // „Zurück“ stellt auch den S/D/T-Umschalter wieder her (Rest 40: S10, S10, dann D-Umschalter + 10 → D10 = 20 > 20? nein: Rest 20 → D10 checkt)
  await p.locator(sel('g.num', 10)).first().tap(); await wait(150);   // 30
  await p.locator(sel('g.num', 5)).first().tap(); await wait(150);    // 25
  await p.locator(sel('g.mult', 'D')).first().tap(); await wait(120);
  await p.locator(sel('g.num', 20)).first().tap(); await wait(250);   // D20 = 40 > 25 → Bust → Dialog
  ok('D20 aus 25 → Bust-Dialog', await p.locator('.dbl-row').count() === 1);
  await p.locator('.deck [data-back]').tap(); await wait(250);
  const multNow = await p.evaluate(() => { const b = document.querySelector('.mult-row [aria-pressed="true"]'); return b ? b.textContent.trim() : ''; });
  ok('Zurück: Umschalter wieder auf Double, Rest 25', /double/i.test(multNow) && await rest() === 25, multNow + ' ' + await rest());
  await p.locator(sel('g.num', 10)).first().tap(); await wait(250);   // D10 = 20 → Rest 5, Aufnahme fertig (40 D, 30 D, 25 nein) → Dialog 0..2
  ok('danach D10 eingetragen → Dialog 0..2', (await p.locator('.dbl-row [data-dd]').allTextContents()).join() === '0,1,2', (await p.locator('.dbl-row [data-dd]').allTextContents()).join());
  await p.locator('.dbl-row [data-dd="2"]').tap(); await wait(250);
  ok('Rest 5', await rest() === 5, String(await rest()));
  // Sprach-Eingabe über Aufnahme-Ende mit Doppel-Frage hinweg: restliche Darts warten auf die Antwort
  await p.locator(sel('g.close')).first().tap(); await wait(250); await p.locator('.dlg .btn.danger').tap(); await wait(500);
  await newX01('dart');
  const seq = ['T20', 'T20', 'T20', 'T20', 'T20', 'T20', 'T20', 'S1', 'S20', 'S1', 'S19'];
  for (const t of seq) { if (t[0] === 'T') await p.locator(sel('g.mult', 'T')).first().tap(); await p.locator(sel('g.num', t.slice(1))).first().tap(); await wait(130); }
  ok('Vorbereitung Rest 40 nach 2 Darts', await rest() === 40, String(await rest()));
  const hasSpeech = await p.evaluate(() => typeof onSpeech === 'function');
  if (hasSpeech) {
    await p.evaluate(() => onSpeech('zehn fünf'));
    await wait(250);
    ok('Sprache „zehn fünf“: Doppel-Frage nach S10', (await p.locator('.dbl-row [data-dd]').allTextContents()).join() === '0,1');
    await p.locator('.dbl-row [data-dd="1"]').tap(); await wait(300);
    ok('… danach S5 in der nächsten Aufnahme (Rest 25)', await rest() === 25, String(await rest()));
    await p.evaluate(() => onSpeech('fünf fünf fünf'));   // 25 → 20, dann 15 = 3. Dart der Aufnahme (30 und 20 standen) → Frage; 3. Token wartet
    await wait(250);
    if (await p.locator('.dbl-row').count()) { await p.locator('.deck [data-back]').tap(); await wait(250); }
    ok('„Zurück“ bei Sprache: abgebrochener und folgender Dart nicht eingetragen (Rest 20)', await rest() === 20, String(await rest()));
  } else R.push('INFO onSpeech nicht global – Sprachtest übersprungen');
  ok('keine Konsolenfehler', !errs.length, errs.join(' | '));
  await b.close(); srv.close();
  console.log(R.join('\n')); const f = R.filter(r => r.startsWith('FAIL')).length; console.log(f ? f + ' FAIL' : 'ALLE PASS (' + R.length + ')'); process.exit(f ? 1 : 0);
})().catch(e => { console.log(R.join('\n')); console.error('ABBRUCH', e.message.slice(0, 400)); process.exit(1); });

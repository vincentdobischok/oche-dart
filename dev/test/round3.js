// Runde 3: Long-Press = Triple (echte Touch-Events), Doppel-Frage, zwei Checkout-Wege, 2-Spieler-Karten, alte Stände
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs');
const SH = require('./env').out('round3');
const env = require('./env');
let URL;
const results = [];
const ok = (name, cond, extra = '') => results.push((cond ? 'PASS ' : 'FAIL ') + name + (extra !== '' ? ' – ' + extra : ''));
const DAY = 864e5;
function round2Save(theme) {
  // Stand aus Runde 2: ohne bullFinish, Sessions ohne xa/xh
  const now = Date.now();
  return { v: 1, updatedAt: now - DAY, profile: { name: 'Max', xp: 900, settings: { dailyGoal: 150, defaultInput: 'visit', theme, checkoutHint: true }, placement: null },
    levels: { 1: { stars: 3, best: 60, attempts: 1, fs: 0, passed: true } },
    sessions: [{ id: 'r2', ts: now - DAY, mode: 'x01', n: null, t: '501', sm: { d: 45, p: 501, pd: 45, f9p: 300, f9n: 9, sv: 15, legs: 1, legD: 45, coL: 1, coD: 3, hf: 40, h100: 1, h140: 0, h180: 0, hv: 100, dbl: { D20: [3, 1] } },
      v: [{ s: 60, d: 3 }], res: { value: null, stars: null, passed: null, label: '33,4 Ø', ab: 0 } }],
    agg: {}, records: {}, tipsShown: {}, lastTrain: {}, vs: { bots: {}, guests: {} } };
}
async function run(w, h, theme, tag) {
  const b = await chromium.launch();
  const ctx = await b.newContext({ locale: 'de-DE', viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  await p.addInitScript(({ save }) => { window.__ocheBotDelay = 5; if (!localStorage.getItem('oche.v1')) localStorage.setItem('oche.v1', JSON.stringify(save)); }, { save: round2Save(theme) });
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  const cdp = await ctx.newCDPSession(p);
  const wait = (ms = 150) => p.waitForTimeout(ms);
  const sel = (a, arg) => (arg != null ? `[data-act="${a}"][data-arg="${arg}"]` : `[data-act="${a}"]`) + ':visible';
  const tap = async (a, arg) => { await p.locator(sel(a, arg)).first().tap(); await wait(a === 'g.chip' ? 450 : 120); };   // Doppel-Tipp-Schutz der App
  const center = async s => { const r = await p.locator(s).first().boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const hold = async (n, ms, moveBy = 0) => {
    const c = await center(sel('g.num', n));
    await touch('touchStart', c.x, c.y);
    if (moveBy) { await wait(60); await touch('touchMove', c.x + moveBy, c.y); await touch('touchMove', c.x + moveBy * 2, c.y); }
    await wait(ms);
    const fb = await p.evaluate(() => { const k = document.querySelector('.key.lp-t'); return k ? k.dataset.lp : null; });
    await touch('touchEnd');
    await wait(350);
    return fb;
  };
  const rest = async () => +(await p.textContent('.x01 .rest')).trim();
  const ddKeys = () => p.locator('.dbl-row [data-dd]').allTextContents().then(a => a.join());
  const dbl = async (dd, cd) => { if (cd != null) { await p.locator(`.dbl-row [data-cd="${cd}"]`).tap(); await wait(120); if (!(await p.locator('.dbl-row [data-dd]').count())) { ok('Doppel-Abfrage Stufe 2 nur übersprungen, wenn eindeutig 1', dd === 1, 'erwartet dd ' + dd); return; } } await p.locator(`.dbl-row [data-dd="${dd}"]`).tap(); await wait(200); };
  const overflow = () => p.evaluate(() => { const v = document.querySelector('#view'); return Math.max(document.documentElement.scrollWidth - innerWidth, v.scrollWidth - v.clientWidth); });
  const small = () => p.evaluate(() => Array.from(document.querySelectorAll('#view button, #layer button')).filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && r.height < 43.5; }).map(e => (e.dataset.act || e.textContent.trim()) + ':' + Math.round(e.getBoundingClientRect().height)));
  const shot = async n => { await p.screenshot({ path: SH + tag + '-' + n + '.png' }); const o = await overflow(); ok(`[${tag}] kein Overflow ${n}`, o <= 0, 'px ' + o); const s = await small(); ok(`[${tag}] Touch ≥44 ${n}`, !s.length, s.join(' ')); };
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('oche.v1')));
  const digits = async v => { for (const d of String(v)) await tap('g.digit', d); await tap('g.ok'); await wait(150); };
  const newX01 = async input => { await tap('nav', 'train'); await wait(200); await tap('setup', 'x01'); await wait(250); await tap('setOpt', 'input=' + input); await tap('setupGo'); await wait(300); };
  const quit = async () => { await tap('g.close'); await wait(250); await p.locator('.dlg .btn.danger').tap(); await wait(400); };

  await p.goto(URL); await wait(700);
  // ---- Alter Stand (Runde 2) lädt ----
  let s = await state();
  ok(`[${tag}] Runde-2-Stand geladen, bullFinish ergänzt`, s.profile.name === 'Max' && s.sessions.length === 1 && s.profile.settings.bullFinish === 'normal', JSON.stringify(s.profile.settings));
  await tap('nav', 'stats'); await wait(250);
  ok(`[${tag}] Statistik mit altem Stand: Doppel 33 %`, /33\s*%/.test(await p.textContent('#view')));

  // ---- 1) Long-Press = Triple ----
  await newX01('dart');
  ok(`[${tag}] Tastenfeld: kein Callout/Textauswahl`, await p.evaluate(() => { const k = getComputedStyle(document.querySelector('.keys')); return k.userSelect === 'none' && k.touchAction === 'manipulation'; }));
  const fb = await hold(20, 450);
  ok(`[${tag}] Halten 20 → Feedback „T20“`, fb === 'T20', String(fb));
  ok(`[${tag}] Halten 20 → genau ein T20 (Rest 441)`, await rest() === 441, String(await rest()));
  await p.screenshot({ path: SH + tag + '-longpress-after.png' });
  await tap('g.num', '5');
  ok(`[${tag}] kurzes Tippen 5 → Single (Rest 436)`, await rest() === 436, String(await rest()));
  await hold(19, 450, 12);
  ok(`[${tag}] Halten + Wischen 19 → nichts`, await rest() === 436, String(await rest()));
  await tap('g.mult', 'D');
  await hold(18, 450);
  ok(`[${tag}] Halten bei Double-Umschalter → T18 (Rest 382)`, await rest() === 382, String(await rest()));
  await hold(1, 200);
  ok(`[${tag}] zu kurz gehalten → Single 1 (Rest 381)`, await rest() === 381, String(await rest()));
  // Feedback-Screenshot: während des Haltens
  { const c = await center(sel('g.num', 20)); await touch('touchStart', c.x, c.y); await wait(420); await p.screenshot({ path: SH + tag + '-longpress.png' }); await touch('touchEnd'); await wait(350); }
  ok(`[${tag}] Screenshot-Halten zählt genau einmal (Rest 321)`, await rest() === 321, String(await rest()));
  await quit();

  // ---- 2) Zwei Wege + Bull vermeiden ----
  await newX01('visit');
  for (const v of ['180', '180']) await tap('g.chip', v);
  await digits(31);                                    // Rest 110
  ok(`[${tag}] 31 von 141: keine Doppel-Frage`, await p.locator('.dbl-row').count() === 0);
  let co = (await p.textContent('.co-chips')).replace(/\s+/g, ' ').trim(), alt = (await p.textContent('.co-alt')).replace(/\s+/g, ' ').trim();
  ok(`[${tag}] 110: Haupt T20 Bull, oder T20 18 D16`, co.replace(/\s/g, '') === 'T20Bull' && alt.replace(/\s/g, '') === 'oder:T2018D16', co + ' | ' + alt);
  await shot('routes');
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('oche.v1')); s.profile.settings.bullFinish = 'avoid'; s.updatedAt = Date.now(); localStorage.setItem('oche.v1', JSON.stringify(s)); });
  await p.reload(); await wait(600);
  co = (await p.textContent('.co-chips')).replace(/\s+/g, ' ').trim(); alt = (await p.textContent('.co-alt')).replace(/\s+/g, ' ').trim();
  ok(`[${tag}] Bull vermeiden: Wege getauscht`, co.replace(/\s/g, '') === 'T2018D16' && /oder.*Bull/.test(alt), co + ' | ' + alt);
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('oche.v1')); s.profile.settings.bullFinish = 'normal'; s.updatedAt = Date.now(); localStorage.setItem('oche.v1', JSON.stringify(s)); });
  await p.reload(); await wait(600);

  // ---- 3) Doppel-Frage ----
  await digits(70);                                    // 110 → 40: T20 → 50 (Bull) möglich → 0..2
  ok(`[${tag}] 70 von 110 fragt 0..2`, await ddKeys() === '0,1,2', await ddKeys());
  await dbl(0);
  ok(`[${tag}] Rest 40 → automatisch Dart für Dart`, await p.locator('.mult-row').count() === 1);
  await tap('g.mode', 'visit');
  await digits(20);                                    // 40 → 20: drei Darts aufs Doppel möglich
  ok(`[${tag}] 20 von 40 fragt 0..3`, await ddKeys() === '0,1,2,3', await ddKeys());
  await shot('dbl-dialog');
  const dlgBox = await p.locator('.dbl-row [data-dd="0"]').boundingBox();
  ok(`[${tag}] Doppel-Tasten ≥56 px`, dlgBox.height >= 56 && dlgBox.width >= 56, JSON.stringify(dlgBox));
  await p.locator('.deck [data-back]').tap(); await wait(200);
  ok(`[${tag}] Zurück: Aufnahme verworfen (Rest 40)`, await rest() === 40 && await p.locator('.dbl-row').count() === 0, String(await rest()));
  ok(`[${tag}] Zurück: Eingabe 20 bleibt zum Korrigieren`, (await p.textContent('.entry .num')).trim() === '20');
  await tap('g.ok'); await wait(150); await dbl(3);
  ok(`[${tag}] Rest 20 nach Antwort`, await rest() === 20);
  // Dart-Modus: S10 (aus 20), MISS (aus 10), D5 → 1..3
  await tap('g.mode', 'dart');   // nach manuellem Wechsel auf Summe bleibt die Wahl bestehen
  await tap('g.num', '10'); await tap('g.tok', 'MISS');
  ok(`[${tag}] Dart-Modus fragt erst am Ende`, await p.locator('.dbl-row').count() === 0);
  await tap('g.mult', 'D'); await tap('g.num', '5'); await wait(200);
  ok(`[${tag}] S10 · Miss · D5 fragt 1..3`, await ddKeys() === '1,2,3', await ddKeys());
  await shot('dbl-dart');
  await dbl(2); await wait(1300);
  ok(`[${tag}] Leg beendet`, (await p.textContent('.res-head h1')).includes('Fertig'));
  s = await state();
  let sm = s.sessions[s.sessions.length - 1].sm;
  const att = Object.values(sm.dbl || {}).reduce((a, v) => a + v[0], 0) + (sm.xa || 0), hit = Object.values(sm.dbl || {}).reduce((a, v) => a + v[1], 0) + (sm.xh || 0);
  ok(`[${tag}] Doppelquote: 3 + 2 Versuche, 1 Treffer (D5)`, att === 5 && hit === 1 && sm.dbl.D5 && sm.dbl.D5[1] === 1 && sm.xa === 3, JSON.stringify({ dbl: sm.dbl, xa: sm.xa, xh: sm.xh }));
  // Summen-Checkout mit Wahl der Dartzahl
  await tap('res.again'); await wait(300);
  if (await p.locator('.mult-row').count()) await tap('g.mode', 'visit');
  for (const v of ['180', '180']) await tap('g.chip', v); await digits(80);      // Rest 61
  await digits(61);
  ok(`[${tag}] Checkout 61: 2 oder 3 Darts`, (await p.locator('.dbl-row [data-cd]').allTextContents()).join() === '2 Darts,3 Darts');
  ok(`[${tag}] Erst Dartzahl wählen`, await p.locator('.dbl-row [data-dd]').count() === 0);
  await p.locator('.dbl-row [data-cd="3"]').tap(); await wait(150);
  ok(`[${tag}] 3 Darts → 1..2 aufs Doppel`, await ddKeys() === '1,2', await ddKeys());
  await shot('co-dialog');
  await dbl(1); await wait(1300);
  s = await state(); const last = s.sessions[s.sessions.length - 1];
  ok(`[${tag}] Checkout 61 in 12 Darts`, last.sm.legD === 12 && last.sm.hf === 61, JSON.stringify({ legD: last.sm.legD, hf: last.sm.hf }));

  // ---- 4) 2 Spieler: große Karten ----
  if (!(await p.locator('[data-act="nav"][data-arg="home"]:visible').count())) await tap('nav', 'train'); await tap('nav', 'home'); await wait(200); await tap('setup', 'mp');   /* Phase C: Match-Setup über Start */ await wait(300);
  await p.fill('#mpName', 'Bruder'); await tap('mp.add');
  await tap('mp.opt', 'legs=1'); await tap('mp.opt', 'startMode=fix');
  await tap('mp.start'); await wait(400);
  ok(`[${tag}] 2 große Karten`, await p.locator('.pstrip.duo .pcard.big').count() === 2);
  for (const v of ['180', '140', '180', '100']) await tap('g.chip', v);  // ich 141, Bruder 261
  const info = await p.evaluate(() => Array.from(document.querySelectorAll('.pcard.big')).map(c => ({ fs: parseFloat(getComputedStyle(c.querySelector('.pr')).fontSize), num: getComputedStyle(c.querySelector('.pr')).fontVariantNumeric, txt: c.textContent.replace(/\s+/g, ' '), on: c.classList.contains('on') })));
  ok(`[${tag}] Rest ≥56 px, tabular`, info.every(i => i.fs >= 56 && /tabular/.test(i.num)), JSON.stringify(info.map(i => i.fs)));
  ok(`[${tag}] Route in Karte (141 → T20 T19 D12)`, /T20T19D12oderT20T15D18/.test(info[0].txt.replace(/\s/g, "")), info[0].txt);
  ok(`[${tag}] aktive Karte = ich`, info[0].on && !info[1].on);
  const fit = await p.evaluate(() => { const k = Array.from(document.querySelectorAll('#view button')).filter(b => b.offsetParent); const bottom = Math.max(...k.map(b => b.getBoundingClientRect().bottom)); return { bottom, h: innerHeight, sh: document.scrollingElement.scrollHeight }; });
  ok(`[${tag}] passt ohne Scrollen`, fit.bottom <= fit.h + 0.5 && fit.sh <= fit.h + 0.5, JSON.stringify(fit));
  await shot('duo');
  await tap('g.mode', 'dart'); await wait(200);
  const fit2 = await p.evaluate(() => { const k = Array.from(document.querySelectorAll('#view button')).filter(b => b.offsetParent); return { bottom: Math.max(...k.map(b => b.getBoundingClientRect().bottom)), h: innerHeight }; });
  ok(`[${tag}] Dart-Modus passt ohne Scrollen`, fit2.bottom <= fit2.h + 0.5, JSON.stringify(fit2));
  await shot('duo-dart');
  ok(`[${tag}] keine Konsolenfehler`, errs.length === 0, errs.join(' | '));
  await b.close();
}
(async () => {
  URL = (await env.serve()).url;
  for (const [w, h, th, tag] of (process.env.ONE ? [[390, 844, 'dark', 'w390-dark']] : [[390, 844, 'dark', 'w390-dark'], [360, 740, 'light', 'w360-light'], [390, 844, 'light', 'w390-light'], [360, 740, 'dark', 'w360-dark']])) {
    try { await run(w, h, th, tag); } catch (e) { if (process.env.ONE) console.error(e.message.slice(0, 600)); results.push(`FAIL [${tag}] Abbruch – ` + e.message.split('\n')[0]); }
  }
  console.log(results.join('\n'));
  const f = results.filter(r => r.startsWith('FAIL')).length;
  console.log(f ? f + ' FAIL' : 'ALLE PASS (' + results.length + ')');
  process.exit(f ? 1 : 0);
})();

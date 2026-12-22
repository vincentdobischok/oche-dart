// Feature-Runde 2: Statistik pro Modus, Multiplayer, Bots, alte Spielstände
const { chromium } = require('playwright');
const SH = require('./env').out('match');
// Über http statt file:// – Chromium verliert bei file:// unter Last localStorage-Schreibvorgänge über einen Reload
const http = require('http'), fs = require('fs');
const env = require('./env');
let URL;
const results = [];
const ok = (name, cond, extra = '') => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (extra ? ' – ' + extra : '')); };
const DAY = 864e5;
function oldSave(theme) {
  // Stand aus Version 1: ohne vs, alte Tages-Aggregate ohne Modus, Sessions ohne mp/bk
  const now = Date.now(), sessions = [];
  for (let i = 0; i < 5; i++) sessions.push({ id: 's' + i, ts: now - (i + 1) * DAY, mode: 'x01', n: null, t: '501',
    sm: { d: 300, p: 4730, pd: 300, f9p: 300, f9n: 2, sv: 80, legs: 2, legD: 60, coL: 2, coD: 6, hf: 81, h100: 3, h140: 1, h180: 0, hv: 140, dbl: { D16: [100, 31] } },
    v: [{ s: 60, d: 3 }, { s: 140, d: 3 }, { s: 0, d: 3, b: 1, r: 40 }], res: { value: null, stars: null, passed: null, label: '47,3 Ø', ab: 0 } });
  sessions.push({ id: 'b1', ts: now - 2 * DAY, mode: 'bobs', n: null, t: "Bob's 27", sm: { d: 63, dbl: { D1: [3, 1] } }, v: [], res: { value: 120, stars: null, passed: null, label: '120 Pkt', ab: 0 } });
  return { v: 1, updatedAt: now - DAY, profile: { name: 'Max', xp: 500, settings: { dailyGoal: 150, defaultInput: 'visit', theme, checkoutHint: true }, placement: null },
    levels: { 1: { stars: 3, best: 60, attempts: 1, fs: 0, passed: true } }, sessions,
    agg: { '2025-01-05': { d: 99, p: 1200, pd: 99, dbl: { D20: [10, 2] } }, '2025-01-06|bobs': { d: 63, x: { n: 1, vs: 200, vn: 1, vmax: 200, vmin: 200, w: 0, l: 0 } } },
    records: {}, tipsShown: {}, lastTrain: {} };
}
async function run(w, h, theme, tag) {
  const b = await chromium.launch();
  const ctx = await b.newContext({ locale: 'de-DE', viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  await p.addInitScript(({ save }) => { window.__ocheBotDelay = 5; if (!localStorage.getItem('oche.v1')) localStorage.setItem('oche.v1', JSON.stringify(save)); }, { save: oldSave(theme) });
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  const wait = (ms = 200) => p.waitForTimeout(ms);
  const act = async (a, arg) => { const sel = arg != null ? `[data-act="${a}"][data-arg="${arg}"]` : `[data-act="${a}"]`; await p.locator(sel + ':visible').first().click(); await wait(120); };
  const overflow = async () => p.evaluate(() => { const v = document.querySelector('#view'); return Math.max(document.documentElement.scrollWidth - innerWidth, v.scrollWidth - v.clientWidth); });
  const small = async () => p.evaluate(() => Array.from(document.querySelectorAll('#view button, #view input, #layer button, #layer input')).filter(e => {
    const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && r.height < 43.5;
  }).map(e => (e.dataset.act || e.id || e.tagName) + ':' + Math.round(e.getBoundingClientRect().height)));
  const shot = async n => { await p.screenshot({ path: SH + tag + '-' + n + '.png' }); const o = await overflow(); ok(`[${tag}] kein Overflow ${n}`, o <= 0, 'px ' + o); const s = await small(); ok(`[${tag}] Touch ≥44 px ${n}`, !s.length, s.join(' ')); };
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('oche.v1') || 'null'));
  const dbl = async (dd, cd) => { if (cd != null) { await p.locator(`.dbl-row [data-cd="${cd}"]`).click(); await p.waitForTimeout(120); if (!(await p.locator('.dbl-row [data-dd]').count())) { ok('Doppel-Abfrage Stufe 2 nur übersprungen, wenn eindeutig 1', dd === 1, 'erwartet dd ' + dd); return; } } await p.locator(`.dbl-row [data-dd="${dd}"]`).click(); await p.waitForTimeout(150); };
  // Phase B: Schnelltasten sind personalisiert – fehlt der Wert als Chip, über das Tastenfeld eingeben
  const visit = async v => { if (await p.locator(`[data-act="g.chip"][data-arg="${v}"]:visible`).count()) await act('g.chip', v); else { for (const d of String(v)) await act('g.digit', d); await act('g.ok'); } await wait(80); };
  const digits = async v => { for (const d of String(v)) await act('g.digit', d); await act('g.ok'); await wait(80); };
  const rems = () => p.$$eval('.pcard .pr', els => els.map(e => +e.textContent));
  const curName = () => p.textContent('.pcard.on .pn');

  await p.goto(URL); await wait(700);
  // --- Alter Spielstand lädt ---
  ok(`[${tag}] alter Spielstand lädt (Home)`, (await p.textContent('.home-title .eyebrow')).includes('Max'));
  ok(`[${tag}] Theme ${theme} aktiv`, await p.evaluate(() => document.documentElement.getAttribute('data-theme')) === theme);
  ok(`[${tag}] Schnellstart Multiplayer + Bot`, await p.locator('.quick [data-arg="mp"]').count() === 1 && await p.locator('.quick [data-arg="bot"]').count() === 1);
  await shot('home');
  // --- Statistik: Karriere / Pro Modus / Spiele ---
  await act('nav', 'stats'); await wait(300);
  const career = await p.textContent('.career');
  ok(`[${tag}] Karriere zeigt Werte`, /3-Dart-Ø gesamt/.test(career) && /Legs gewonnen\s*10/.test(career.replace(/\s+/g, ' ')), career.replace(/\s+/g, ' ').slice(0, 160));
  await shot('stats-career');
  await act('statsTab', 'modes'); await wait(200);
  ok(`[${tag}] Modus-Chips x01 + Bob's`, await p.locator('[data-act="statsMode"][data-arg="x01"]').count() === 1 && await p.locator('[data-act="statsMode"][data-arg="bobs"]').count() === 1);
  await act('statsMode', 'x01');
  let tiles = (await p.textContent('.tiles')).replace(/\s+/g, ' ');
  ok(`[${tag}] 501-Statistik Ø 47,3 · Doppel 31 %`, tiles.includes('47,3') && tiles.includes('31'), tiles.slice(0, 160));
  await shot('stats-modes');
  await act('statsMode', 'bobs');
  tiles = (await p.textContent('.tiles')).replace(/\s+/g, ' ');
  ok(`[${tag}] Bob's: Bester 200 (aus Aggregat), Ø 160`, tiles.includes('200') && tiles.includes('160'), tiles);
  await act('statsTab', 'games'); await wait(200);
  await p.locator('[data-act="gameDetail"]').first().click(); await wait(400);
  ok(`[${tag}] Spiel-Detail mit Aufnahmen`, await p.locator('.sheet .vchips span').count() >= 1);
  await shot('stats-detail');
  await p.keyboard.press('Escape'); await wait(300);

  // --- Bot auf meinem Level ---
  await act('nav', 'home'); await wait(200);
  await p.locator('.quick [data-arg="bot"]').click(); await wait(300);
  ok(`[${tag}] Gegen-Bot-Setup offen`, (await p.textContent('.vs-seg [aria-pressed="true"]')).includes('Gegen Bot'));   // Phase C: Titel „Spielen“, Umschalter zeigt den Gegner
  await shot('bot-setup');
  await act('mp.botSheet', '1'); await wait(400);
  await act('mp.myLevel'); await wait(200);
  const info = (await p.textContent('.my-info')).replace(/\s+/g, ' ');
  ok(`[${tag}] Auf meinem Level: Ø 47,3 · Doppel 31 %`, info.includes('Ø 47,3') && info.includes('31 %'), info);
  await shot('bot-sheet');
  // Weltklasse für ein schnelles Leg
  await act('mp.preset', '105'); await act('mp.botOk'); await wait(200);
  ok(`[${tag}] Bot Weltklasse im Setup`, (await p.textContent('.plist')).includes('Weltklasse'));
  await act('mp.opt', 'legs=1'); await act('mp.opt', 'startMode=fix');
  await act('mp.start'); await wait(900);
  ok(`[${tag}] vs Bot gestartet`, await p.locator('.pstrip .pcard').count() === 2);
  let botShot = false, guard = 0;
  while (guard++ < 400 && await p.locator('.result').count() === 0) {
    if (await p.locator('.dbl-row').count()) await dbl(0);
    else if (await p.locator('[data-act="g.chip"][data-arg="26"]:visible').count()) await visit(26);
    else {
      if (!botShot && await p.locator('.mzone.bot .mini-board .mark').count() >= 2) { botShot = true; await shot('game-bot'); }
      await wait(30);
    }
  }
  await wait(600);
  const rh = await p.textContent('.res-head h1');
  ok(`[${tag}] Bot-Leg zu Ende, Bot gewinnt`, /gewinnt/i.test(rh), rh);
  ok(`[${tag}] Bot-Darts als Marker gesehen`, botShot);
  await shot('result-bot');
  let s = await state();
  let last = s.sessions[s.sessions.length - 1];
  ok(`[${tag}] Session vs Bot gespeichert`, last.mode === 'bot' && last.bk === 105 && last.res.passed === false && last.mp.length === 2, JSON.stringify({ m: last.mode, bk: last.bk }));
  ok(`[${tag}] Bot-Bilanz 0:1 bei Ø 105`, s.vs && s.vs.bots['105'] && s.vs.bots['105'].l === 1);
  ok(`[${tag}] nur eigene Würfe in Statistik`, last.sm.d === last.mp.find(m => m.k === 'me').d, `${last.sm.d} vs ${last.mp.find(m => m.k === 'me').d}`);

  // --- Multiplayer mit 3 Spielern ---
  await act('mp.new'); await wait(300);
  if (!(await p.locator('[data-act="nav"][data-arg="home"]:visible').count())) await act('nav', 'train'); await act('nav', 'home'); await wait(200);   // Phase C: Multiplayer über Start/„Spielen“
  await act('setup', 'mp'); await wait(300);
  ok(`[${tag}] Multiplayer-Setup offen`, (await p.locator('.vs-seg [data-arg="mp"][aria-pressed="true"]').count()) === 1);   // Phase C: Setup „Spielen“ mit Gegner-Umschalter
  await p.fill('#mpName', 'Anna'); await act('mp.add');
  await p.fill('#mpName', '<img src=x>Ben'); await p.keyboard.press('Enter'); await wait(200);
  ok(`[${tag}] Gastname neutralisiert`, await p.locator('.plist img').count() === 0 && (await p.textContent('.plist')).includes('Ben'));
  await act('mp.opt', 'start=301'); await act('mp.opt', 'legs=1'); await act('mp.opt', 'startMode=fix');
  // Reihenfolge: Ben nach oben und wieder zurück
  await act('mp.move', '2:-1'); await act('mp.move', '1:1');
  await shot('mp-setup');
  await act('mp.start'); await wait(500);
  ok(`[${tag}] 3 Spielerkarten`, await p.locator('.pcard').count() === 3);
  ok(`[${tag}] Jetzt wirft: Max`, (await p.textContent('.now-throw')).includes('Max'));
  await visit(100); await visit(60); await visit(60);
  ok(`[${tag}] Runde 1 Reste`, JSON.stringify(await rems()) === '[201,241,241]', JSON.stringify(await rems()));
  // Reload mitten im Match
  await p.reload(); await p.waitForSelector('.pcard', { timeout: 5000 }).catch(() => {}); await wait(400);
  { const rr = JSON.stringify(await rems()), cn = await p.locator('.pcard.on .pn').count() ? await curName() : 'none'; ok(`[${tag}] Reload: Match läuft weiter`, rr === '[201,241,241]' && cn.includes('Max'), rr + ' ' + cn + ' ' + errs.join('|')); }
  await visit(140);                       // Max → 61
  await act('g.bust'); await wait(100);   // Anna überworfen
  ok(`[${tag}] Bust: Rest bleibt`, (await rems())[1] === 241);
  await visit(60);                        // Ben → 181
  ok(`[${tag}] wieder Max dran`, (await curName()).includes('Max'));
  await shot('mp-game');
  await act('g.mode', 'dart'); await shot('mp-game-dart'); await act('g.mode', 'visit');
  await act('g.digit', '4'); await shot('mp-game-entry'); await act('g.del');
  await act('g.del'); await wait(150);   // Undo über Spielerwechsel
  ok(`[${tag}] Undo über Spielerwechsel → Ben`, (await curName()).includes('Ben') && (await rems())[2] === 241, JSON.stringify(await rems()));
  await visit(45);                        // Ben → 196
  await digits(61);                       // Max checkt 61
  await wait(200);
  ok(`[${tag}] Checkout 61: Darts 2 oder 3`, (await p.locator('.dbl-row [data-cd]').allTextContents()).join() === '2 Darts,3 Darts');
  await dbl(1, 2);
  await wait(1200);
  ok(`[${tag}] Match-Ende: Gewonnen`, (await p.textContent('.res-head h1')).includes('Gewonnen'));
  ok(`[${tag}] Match-Tabelle 3 Spieler`, await p.locator('.mtable tbody tr').count() === 3);
  ok(`[${tag}] Tabelle ohne HTML-Injektion`, await p.locator('.mtable img').count() === 0);
  await shot('mp-result');
  s = await state();
  last = s.sessions[s.sessions.length - 1];
  ok(`[${tag}] MP-Session gespeichert (Sieg)`, last.mode === 'mp' && last.res.passed === true && last.mp.length === 3);
  ok(`[${tag}] Gast-Statistik Anna`, s.vs.guests.Anna && s.vs.guests.Anna.n === 1 && s.vs.guests.Anna.hw === 1, JSON.stringify(s.vs.guests.Anna));
  ok(`[${tag}] Max: Finish 61 in Statistik`, last.sm.hf === 61 && last.sm.legs === 1);
  // Revanche + Modus-Statistik Multiplayer
  await act('mp.rematch'); await wait(400);
  ok(`[${tag}] Revanche: Anwurf wechselt (Anna)`, (await curName()).includes('Anna'));
  await act('g.close'); await wait(300);
  await p.locator('.dlg .btn.danger').click(); await wait(500);
  await act('nav', 'stats'); await wait(200); await act('statsTab', 'modes'); await act('statsMode', 'mp');
  tiles = (await p.textContent('.page')).replace(/\s+/g, ' ');
  ok(`[${tag}] Modus Multiplayer: Bilanz + Gäste`, tiles.includes('Anna') && /Bilanz\s*1\s*:\s*0/.test(tiles), tiles.slice(0, 200));
  await shot('stats-mp');
  await act('statsMode', 'bot');
  tiles = (await p.textContent('.page')).replace(/\s+/g, ' ');
  ok(`[${tag}] Modus Bot: Bilanz pro Stärke`, tiles.includes('Ø 105') && tiles.includes('Weltklasse'));
  ok(`[${tag}] keine Konsolenfehler`, errs.length === 0, errs.join(' | '));
  await b.close();
}
(async () => {
  URL = (await env.serve()).url;
  try { await run(390, 844, 'dark', 'w390-dark');
  await run(360, 740, 'light', 'w360-light'); } catch (e) { results.push('FAIL Abbruch – ' + e.message.split('\n').slice(0, 3).join(' ')); }
  console.log(results.join('\n'));
  const f = results.filter(r => r.startsWith('FAIL')).length;
  console.log(f ? f + ' FAIL' : 'ALLE PASS (' + results.length + ')');
  process.exit(f ? 1 : 0);
})();

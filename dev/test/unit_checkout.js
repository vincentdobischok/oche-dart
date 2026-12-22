// Phase A1: Checkout-Hilfe zeigt immer den Profi-Weg für den aktuellen Rest; werfbare Darts „jetzt“, Rest „nächste Aufnahme“.
// Logik (alle Reste × 1–3 Darts) + UI an allen Stellen: 501, Multiplayer-Karten, Bot-Match, Checkout-Drill, Level.
const { chromium } = require('playwright');
const env = require('./env');
const SH = env.out('a1');
const R = []; const ok = (n, c, x = '') => R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' ? ' – ' + x : ''));
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ locale: 'de-DE', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(await require('../qa/harness').testHtml()); await p.waitForTimeout(300);

  // ---- Logik
  const L = await p.evaluate(() => {
    const { suggestion, CHECKOUTS, segVal, isDbl, BOGEYS } = window.T;
    const bad = [];
    for (let r = 2; r <= 200; r++) for (const k of [1, 2, 3]) {
      const s = suggestion(r, k), pro = CHECKOUTS[r];
      if (pro) {
        if (!s.route || s.route.join(' ') !== pro) bad.push(`${r}/${k}: Weg ${JSON.stringify(s)} statt ${pro}`);
        if (s.now !== k) bad.push(`${r}/${k}: now ${s.now}`);
        if (s.alt) {
          const sum = s.alt.reduce((a, t) => a + segVal(t), 0);
          if (sum !== r || !isDbl(s.alt[s.alt.length - 1])) bad.push(`${r}/${k}: Alternative ungültig ${s.alt}`);
          if (s.alt.join(' ') === pro) bad.push(`${r}/${k}: Alternative = Profi-Weg`);
          if (s.route.length <= k && s.alt.length > k && !s.route.includes('BULL')) bad.push(`${r}/${k}: Profi jetzt checkbar, Alternative nicht`);
        }
      } else if (s.route) bad.push(`${r}/${k}: Weg ohne Profi-Weg ${s.route}`);
      else if (BOGEYS.includes(r) && !/Bogey/.test(s.note)) bad.push(`${r}/${k}: Bogey-Hinweis fehlt`);
    }
    return { bad, s81: suggestion(81, 1), s40: suggestion(40, 1), s100: suggestion(100, 2), s121: suggestion(121, 1), s50: suggestion(50, 1) };
  });
  ok('alle Reste 2–200 × 1–3 Darts: immer Profi-Weg, now = übrige Darts, Alternativen gültig', L.bad.length === 0, L.bad.slice(0, 5).join(' | '));
  ok('Rest 81, 1 Dart (nach 2 Darts): T19 D12, T19 jetzt', L.s81.route.join(' ') === 'T19 D12' && L.s81.now === 1, JSON.stringify(L.s81));
  ok('Rest 81, 1 Dart: Alternative T15 D18 bleibt', L.s81.alt && L.s81.alt.join(' ') === 'T15 D18', JSON.stringify(L.s81.alt));
  ok('Rest 40, 1 Dart: D20 jetzt, keine Alternative mit 2 Darts', L.s40.route.join(' ') === 'D20' && L.s40.now === 1 && !L.s40.alt, JSON.stringify(L.s40));
  ok('Rest 100, 2 Darts: T20 D20, keine 3-Dart-Alternative', L.s100.route.join(' ') === 'T20 D20' && !L.s100.alt, JSON.stringify(L.s100));
  ok('Rest 121, 1 Dart: T20 T11 D14 (kein Setup-Ersatzweg)', L.s121.route.join(' ') === 'T20 T11 D14' && !L.s121.note, JSON.stringify(L.s121));
  ok('Rest 50, 1 Dart: Bull', L.s50.route.join(' ') === 'BULL', JSON.stringify(L.s50));

  // ---- UI
  const chips = sel => p.evaluate(sel => Array.from(document.querySelectorAll(sel + ' span')).filter(e => !e.matches(':first-child') || !e.closest('.co-alt')).map(e => (e.classList.contains('nx') ? '~' : '') + e.textContent.trim()), sel);
  const labels = () => p.evaluate(() => Array.from(document.querySelectorAll('.co-chips em.co-l')).map(e => e.textContent.trim()));
  const load = async (snap, settings = {}) => {
    await p.evaluate(({ snap, settings }) => {
      localStorage.setItem('oche.v1', JSON.stringify({ v: 1, updatedAt: Date.now(), profile: { name: 'QA', settings: { theme: 'dark', ...settings } } }));
      localStorage.setItem('oche.v1.game', JSON.stringify(snap));
    }, { snap, settings });
    await p.reload(); await p.waitForTimeout(400);
  };
  const x01 = { src: 'free', mode: 'x01', type: 'leg', params: { start: 501 } };
  await load({ ver: 1, cfg: x01, events: [{ k: 'visit', s: 180 }, { k: 'visit', s: 180 }, { k: 'dart', seg: 'S20' }, { k: 'dart', seg: 'D20' }], mode: 'dart', manual: true });
  ok('501: Rest 81 nach 2 Darts', (await p.textContent('.x01 .rest')).trim() === '81');
  let c = await chips('.co-chips');
  ok('501: Hauptweg T19 jetzt, D12 nächste Aufnahme', JSON.stringify(c) === JSON.stringify(['T19', '~D12']), JSON.stringify(c));
  ok('501: Beschriftung jetzt/nächste', JSON.stringify(await labels()) === JSON.stringify(['jetzt', 'nächste']), JSON.stringify(await labels()));
  c = await chips('.co-alt');
  ok('501: Alternative T15 jetzt, D18 gedimmt', JSON.stringify(c) === JSON.stringify(['T15', '~D18']), JSON.stringify(c));
  ok('501: Favoriten-Taste 19 (jetzt)', await p.locator('[data-act="g.num"][data-arg="19"].fav').count() === 1 && await p.locator('[data-act="g.num"][data-arg="12"].fav').count() === 0);
  await p.screenshot({ path: SH + 'x01-81-1dart.png' });

  await load({ ver: 1, cfg: x01, events: [{ k: 'visit', s: 180 }, { k: 'visit', s: 180 }, { k: 'visit', s: 61 }, { k: 'dart', seg: 'S20' }, { k: 'dart', seg: 'S20' }], mode: 'dart', manual: true });
  c = await chips('.co-chips');
  ok('501: Rest 40 mit 1 Dart → D20 jetzt', (await p.textContent('.x01 .rest')).trim() === '40' && JSON.stringify(c) === JSON.stringify(['D20']), JSON.stringify(c));
  ok('501: Rest 40 mit 1 Dart → keine Alternative, keine Beschriftung', await p.locator('.co-alt').count() === 0 && (await labels()).length === 0);
  await p.screenshot({ path: SH + 'x01-40-1dart.png' });

  // Summen-Modus: immer 3 Darts → alles „jetzt“
  await load({ ver: 1, cfg: x01, events: [{ k: 'visit', s: 180 }, { k: 'visit', s: 180 }], mode: 'visit', manual: true });
  c = await chips('.co-chips');
  ok('501 Summe: Rest 141 T20 T19 D12 alles jetzt', JSON.stringify(c) === JSON.stringify(['T20', 'T19', 'D12']), JSON.stringify(c));

  // Bull vermeiden: Alternative wird Hauptweg, auch mit Darts für die nächste Aufnahme
  await load({ ver: 1, cfg: x01, events: [{ k: 'visit', s: 180 }, { k: 'visit', s: 180 }, { k: 'visit', s: 9 }, { k: 'dart', seg: 'D11' }], mode: 'dart', manual: true }, { bullFinish: 'avoid' });
  c = await chips('.co-chips');
  ok('Bull vermeiden: Rest 110 mit 2 Darts → Weg ohne Bull zuerst, 3. Dart gedimmt', (await p.textContent('.x01 .rest')).trim() === '110' && c.length === 3 && !c.some(x => x.includes('Bull')) && c[2].startsWith('~'), JSON.stringify(c));

  // Multiplayer 2 Spieler (große Karten)
  const mp = { type: 'match', mode: 'mp', src: 'free', title: '501 · 2 Spieler', players: [{ nm: 'QA', k: 'me' }, { nm: 'Anna', k: 'guest' }], params: { start: 501, dOut: true, fmt: 'bo', legs: 3, sets: 0, first: 0 } };
  await load({ ver: 1, cfg: mp, events: [{ k: 'visit', s: 180 }, { k: 'visit', s: 100 }, { k: 'visit', s: 180 }, { k: 'visit', s: 60 }, { k: 'dart', seg: 'S20' }, { k: 'dart', seg: 'D20' }], mode: 'dart', manual: true });
  const cards = await p.evaluate(() => Array.from(document.querySelectorAll('.pcard')).map(cd => Array.from(cd.querySelectorAll('.pco:not(.alt) span')).map(e => (e.classList.contains('nx') ? '~' : '') + e.textContent.trim())));
  ok('Multiplayer: Karte am Zug Rest 81 → T19 jetzt, D12 gedimmt', JSON.stringify(cards[0]) === JSON.stringify(['T19', '~D12']), JSON.stringify(cards));
  ok('Multiplayer: Gegner (Rest 341) ohne Weg', cards[1].length === 0, JSON.stringify(cards[1]));
  await p.screenshot({ path: SH + 'mp-duo-81.png' });
  // Gegner mit Rest 81: volle Aufnahme → alles jetzt
  await load({ ver: 1, cfg: mp, events: [{ k: 'visit', s: 180 }, { k: 'visit', s: 180 }, { k: 'visit', s: 100 }, { k: 'visit', s: 180 }, { k: 'visit', s: 60 }], mode: 'visit', manual: true });
  const cards2 = await p.evaluate(() => Array.from(document.querySelectorAll('.pcard')).map(cd => Array.from(cd.querySelectorAll('.pco:not(.alt) span')).map(e => (e.classList.contains('nx') ? '~' : '') + e.textContent.trim())));
  ok('Multiplayer: wartender Spieler Rest 141 → T20 T19 D12 alles jetzt', JSON.stringify(cards2[1]) === JSON.stringify(['T20', 'T19', 'D12']), JSON.stringify(cards2));

  // 3 Spieler (kleine Karten)
  const mp3 = { ...mp, players: [{ nm: 'QA', k: 'me' }, { nm: 'Anna', k: 'guest' }, { nm: 'Ben', k: 'guest' }] };
  await load({ ver: 1, cfg: mp3, events: [{ k: 'visit', s: 180 }, { k: 'visit', s: 0 }, { k: 'visit', s: 0 }, { k: 'visit', s: 180 }, { k: 'visit', s: 0 }, { k: 'visit', s: 0 }, { k: 'dart', seg: 'S20' }, { k: 'dart', seg: 'D20' }], mode: 'dart', manual: true });
  const c3 = await p.evaluate(() => Array.from(document.querySelector('.pcard.on').querySelectorAll('.pco span')).map(e => (e.classList.contains('nx') ? '~' : '') + e.textContent.trim()));
  ok('3 Spieler: Karte am Zug T19 jetzt, D12 gedimmt', JSON.stringify(c3) === JSON.stringify(['T19', '~D12']), JSON.stringify(c3));
  const co3 = await chips('.mzone .co-chips');
  ok('3 Spieler: Anzeige über der Tastatur gleich', JSON.stringify(co3) === JSON.stringify(['T19', '~D12']), JSON.stringify(co3));

  // Bot-Match: wenn ich dran bin
  const bot = { type: 'match', mode: 'bot', src: 'free', title: '501 · gegen Bot', players: [{ nm: 'QA', k: 'me' }, { nm: 'Bot', k: 'bot', avg: 30 }], params: { start: 501, dOut: true, fmt: 'bo', legs: 1, sets: 0, first: 0 } };
  await p.addInitScript(() => { window.__ocheBotDelay = 100000; });
  await load({ ver: 1, cfg: bot, events: [{ k: 'visit', s: 180 }, { k: 'dart', seg: 'MISS', bot: 1 }, { k: 'dart', seg: 'MISS', bot: 1 }, { k: 'dart', seg: 'MISS', bot: 1 }, { k: 'visit', s: 180 }, { k: 'dart', seg: 'MISS', bot: 1 }, { k: 'dart', seg: 'MISS', bot: 1 }, { k: 'dart', seg: 'MISS', bot: 1 }, { k: 'dart', seg: 'S20' }, { k: 'dart', seg: 'D20' }], mode: 'dart', manual: true });
  const cb = await p.evaluate(() => Array.from(document.querySelector('.pcard.on').querySelectorAll('.pco:not(.alt) span')).map(e => (e.classList.contains('nx') ? '~' : '') + e.textContent.trim()));
  ok('Bot-Match: meine Karte T19 jetzt, D12 gedimmt', JSON.stringify(cb) === JSON.stringify(['T19', '~D12']), JSON.stringify(cb));
  await p.screenshot({ path: SH + 'bot-81.png' });

  // Checkout-Drill (121-Leiter): T20 → 61 (2 Darts: T15 D8 jetzt), S1 → 60 (1 Dart: S20 jetzt, D20 gedimmt)
  const lad = { src: 'free', mode: 'ladder', type: 'checkout', params: {} };
  await load({ ver: 1, cfg: lad, events: [{ k: 'dart', seg: 'T20' }], mode: 'dart' });
  c = await chips('.co-chips');
  ok('Checkout-Drill: Rest 61 mit 2 Darts → T15 D8 jetzt', JSON.stringify(c) === JSON.stringify(['T15', 'D8']), JSON.stringify(c));
  await load({ ver: 1, cfg: lad, events: [{ k: 'dart', seg: 'T20' }, { k: 'dart', seg: 'S1' }], mode: 'dart' });
  c = await chips('.co-chips');
  ok('Checkout-Drill: Rest 60 mit 1 Dart → S20 jetzt, D20 gedimmt', JSON.stringify(c) === JSON.stringify(['20', '~D20']), JSON.stringify(c));
  await p.screenshot({ path: SH + 'ladder-60-1dart.png' });

  // Level vom Typ Leg / Checkout
  const lvN = await p.evaluate(() => { const L = window.T.LEVELS; return { leg: L.findIndex(l => l.type === 'leg') + 1, co: L.findIndex(l => l.type === 'checkout') + 1 }; });
  await load({ ver: 1, cfg: { src: 'level', n: lvN.co }, events: [], mode: 'dart' });
  const coStart = +(await p.textContent('.x01 .rest'));
  c = await chips('.co-chips');
  const pro = await p.evaluate(r => window.T.CHECKOUTS[r], coStart);
  ok(`Level ${lvN.co} (Checkout): Profi-Weg zu ${coStart}`, c.map(x => x.replace('~', '')).join(' ') === String(pro).split(' ').map(x => x === 'BULL' ? 'Bull' : x[0] === 'S' ? x.slice(1) : x).join(' '), JSON.stringify(c) + ' vs ' + pro);

  ok('keine Konsolenfehler', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(R.join('\n'));
  const f = R.filter(r => r.startsWith('FAIL')).length;
  console.log(f ? f + ' FAIL' : 'ALLE PASS (' + R.length + ')');
  process.exit(f ? 1 : 0);
})();

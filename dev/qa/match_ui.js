// QA Runde 2 (UI): Bot-Timer, Reload im Bot-Zug, mehrere Bots, Toast-Position, Statistik-Trennung, „Auf meinem Level“, XSS/Prototyp
const { chromium } = require('playwright');
const res = []; const ok = (n, c, x = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (x ? ' – ' + x : ''));
const DAY = 864e5;
(async () => {
  const srv = await require('./serve')();
  const b = await chromium.launch();
  const p = await b.newPage({ locale: 'de-DE', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  await p.addInitScript(() => { const d = sessionStorage.getItem('botDelay'); window.__ocheBotDelay = d ? +d : 5; });
  let errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const wait = (ms = 120) => p.waitForTimeout(ms);
  const act = async (a, arg) => { const sel = arg != null ? `[data-act="${a}"][data-arg="${arg}"]` : `[data-act="${a}"]`; await p.locator(sel + ':visible').first().click(); await wait(); };
  const game = () => p.evaluate(() => JSON.parse(localStorage.getItem('oche.v1.game') || 'null'));
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('oche.v1') || 'null'));
  const setState = async (s, delay = 5) => { await p.evaluate(([s, d]) => { localStorage.clear(); if (s) localStorage.setItem('oche.v1', JSON.stringify(s)); sessionStorage.setItem('botDelay', d); }, [s, delay]); await p.reload(); await wait(500); };
  const base = (o = {}) => ({ v: 1, updatedAt: Date.now(), profile: { name: 'Ich', xp: 0, settings: { dailyGoal: 150, defaultInput: 'visit', theme: 'dark', checkoutHint: true } }, levels: {}, sessions: [], agg: {}, records: {}, tipsShown: {}, lastTrain: {}, ...o });
  const toMp = async vs => { if (!(await p.locator('[data-act="nav"][data-arg="home"]:visible').count())) await act('nav', 'train'); await act('nav', 'home'); await act('setup', vs);   /* Phase C: Match-Setup über Start */ await wait(250); };
  const addBots = async n => { for (let i = 0; i < n; i++) { await act('mp.botSheet', '-1'); await wait(250); await act('mp.preset', '45'); await act('mp.botOk'); await wait(150); } };
  const botEvents = async () => ((await game()) || { events: [] }).events.filter(e => e.bot).length;

  await p.goto(srv.url); await wait(400);
  // ---------- Bot zuerst, langsam: Abbrechen-Dialog pausiert, Weiterspielen setzt fort, Beenden stoppt ----------
  await setState(base(), 350);
  await toMp('bot'); await act('mp.move', '1:-1'); await act('mp.opt', 'startMode=fix'); await act('mp.opt', 'legs=1');
  const t0 = Date.now(); await act('mp.start'); await p.waitForSelector('.pcard'); const startMs = Date.now() - t0;
  ok('Matchstart mit Bot ohne Hänger', startMs < 600, startMs + ' ms (inkl. Klick-Wartezeit)');
  await p.waitForFunction(() => (JSON.parse(localStorage.getItem('oche.v1.game')).events || []).some(e => e.bot), null, { timeout: 5000 });
  await act('g.close'); await wait(100);
  const n1 = await botEvents(); await wait(1500); const n2 = await botEvents();
  ok('Bot pausiert bei offenem Dialog', n1 === n2, n1 + '→' + n2);
  await p.locator('.dlg .btn', { hasText: 'Weiterspielen' }).click(); await wait(2500);
  ok('Bot macht nach „Weiterspielen“ weiter', (await botEvents()) > n2, String(await botEvents()));
  // Reload mitten im Bot-Zug (falls Bot gerade wirft)
  await setState(base(), 300);
  await toMp('bot'); await act('mp.move', '1:-1'); await act('mp.opt', 'startMode=fix'); await act('mp.opt', 'legs=1'); await act('mp.start');
  await p.waitForFunction(() => (JSON.parse(localStorage.getItem('oche.v1.game')).events || []).filter(e => e.bot).length === 1, null, { timeout: 5000 });
  await p.reload(); await wait(300);
  await p.waitForSelector('[data-act="g.chip"]:visible', { timeout: 8000 }).catch(() => {});
  let g = await game();
  ok('Reload im Bot-Zug: Bot beendet genau seine Aufnahme', g && g.events.filter(e => e.bot).length === 3 && g.events.length === 3, JSON.stringify(g && g.events.map(e => e.seg)));
  const tr = await p.evaluate(() => { const t = document.querySelector('#layer .toast'); if (!t) return null; const a = t.getBoundingClientRect(); const hit = sel => [...document.querySelectorAll(sel)].some(e => { const r = e.getBoundingClientRect(); return r.width && !(r.right < a.left || r.left > a.right || r.bottom < a.top || r.top > a.bottom); }); return { txt: t.textContent, deck: hit('.deck'), rest: hit('.mzone .rest, .mzone .mentry, .entry, .x01 .rest, .visit .total'), btn: hit('#view button') }; });
  ok('Toast „fortgesetzt“ verdeckt nichts Bedienbares', tr && /fortgesetzt/.test(tr.txt) && !tr.deck && !tr.rest && !tr.btn, JSON.stringify(tr));
  // Matchende mit Abbruch mitten im Bot-Zug → keine weiteren Würfe/Fehler
  await act('g.chip', '26'); await wait(400);
  await act('g.close'); await p.locator('.dlg .btn.danger').click(); await wait(1500);
  ok('Abbruch im Bot-Zug: Timer aufgeräumt', (await game()) === null && errs.length === 0, errs.join('|'));
  // ---------- Mehrere Bots hintereinander ----------
  await setState(base(), 5);
  await toMp('mp'); await addBots(3); await act('mp.opt', 'startMode=fix'); await act('mp.opt', 'start=701');
  ok('4 Spieler im Setup', await p.locator('.plist .prow').count() === 4);
  await act('mp.start'); await wait(300);
  await act('g.chip', '60');
  await p.waitForSelector('[data-act="g.chip"]:visible', { timeout: 15000 }); await wait(300);
  g = await game();
  const bev = g.events.filter(e => e.bot);
  ok('3 Bots nacheinander je 3 Darts, dann wieder ich', g.events.length === 10 && bev.length === 9 && (await p.textContent('.now-throw')).includes('Ich'), g.events.length + ' Events');
  // Undo über alle Bot-Züge zurück zu meiner Aufnahme
  await act('g.del'); await wait(300);
  g = await game(); ok('Undo nimmt Bot-Züge + meine Aufnahme zurück', g.events.length === 0 && (await p.textContent('.now-throw')).includes('Ich'), String(g.events.length));
  await act('g.close'); await p.locator('.dlg .btn.danger').click(); await wait(300);

  // ---------- „Auf meinem Level“: 0 / wenig / viele Daten ----------
  const lvlInfo = async s => { await setState(s); await toMp('bot'); await act('mp.botSheet', '1'); await wait(250); await act('mp.myLevel'); await wait(150); return (await p.textContent('.my-info')).replace(/\s+/g, ' '); };
  let info = await lvlInfo(base());
  ok('Mein Level ohne Daten: Standardwert Ø 40', /Ø 40,0/.test(info) && /Standardwert/.test(info), info);
  const sess = (ts, o) => ({ id: 'x' + ts, ts, mode: 'x01', n: null, t: '501', sm: o, v: [], res: { value: null, stars: null, passed: null, label: '', ab: 0 } });
  info = await lvlInfo(base({ sessions: [sess(Date.now() - DAY, { d: 45, p: 750, pd: 45 })] }));
  ok('Mein Level mit wenig Daten: alle Daten, Ø 50', /Ø 50,0/.test(info) && /alle Daten/.test(info), info);
  const many = []; for (let i = 0; i < 10; i++) many.push(sess(Date.now() - i * DAY, { d: 60, p: 1100, pd: 60, legs: 1, ll: 1, dbl: { D16: [10, 3] } }));
  info = await lvlInfo(base({ sessions: many }));
  ok('Mein Level mit vielen Daten: Ø 55, Doppel 30 %', /Ø 55,0/.test(info) && /30 %/.test(info) && /30 Tage/.test(info), info);
  await p.keyboard.press('Escape'); await wait(200);

  // ---------- Statistik: Gäste/Bot-Würfe zählen nicht ----------
  const mpSess = { id: 'm1', ts: Date.now() - 2 * DAY, mode: 'mp', n: null, t: '501 · 3 Spieler', mf: 'Best of 1 Leg',
    sm: { d: 30, p: 501, pd: 30, legs: 1, ll: 0, coL: 1, coD: 2, dbl: { D20: [2, 1] }, hf: 40, h100: 1 },
    v: [{ s: 100, d: 3 }], res: { value: 50.1, stars: null, passed: true, label: 'Sieg', ab: 0 },
    mp: [{ nm: 'Ich', k: 'me', w: 1, legs: 1, sets: 0, avg: 50.1, d: 30, da: 2, dh: 1, h100: 1, h140: 0, h180: 0, hf: 40 },
         { nm: 'Profi', k: 'guest', w: 0, legs: 0, sets: 0, avg: 99, d: 27, da: 9, dh: 9, h100: 9, h140: 9, h180: 5, hf: 170 }] };
  const botSess = { ...mpSess, id: 'b1', mode: 'bot', bk: 105, t: '501 · gegen Bot', sm: { d: 24, p: 300, pd: 24, legs: 0, ll: 1, dbl: { D10: [4, 0] } }, res: { value: 37.5, stars: null, passed: false, label: 'Niederlage', ab: 0 },
    mp: [{ ...mpSess.mp[0], w: 0, legs: 0, avg: 37.5 }, { nm: 'Bot · Weltklasse', k: 'bot', w: 1, legs: 1, sets: 0, avg: 105, ba: 105, d: 15, da: 3, dh: 3, h100: 4, h140: 3, h180: 2, hf: 121 }] };
  await setState(base({ sessions: [mpSess, botSess], vs: { bots: { '105': { w: 0, l: 1 } }, guests: { Profi: { n: 1, w: 0, p: 501, d: 15, hw: 1, hl: 0, ts: 1 } } } }));
  await act('nav', 'stats'); await wait(200);
  const car = (await p.textContent('.career')).replace(/\s+/g, '');
  // eigene Würfe: (501 + 300) / 54 * 3 = 44,5; Doppel 1/6 = 17 %; 180er 0; HF 40
  ok('Karriere = nur eigene Würfe (Ø 44,5 · 17 % · HF 40 · 180 0)', /44,53-Dart/.test(car) && /17%Doppel/.test(car) && /HöchstesFinish40/.test(car) && /1800Legs/.test(car), car.slice(0, 220));
  await act('statsTab', 'modes'); await act('statsMode', 'mp'); await wait(150);
  let t = (await p.textContent('.tiles')).replace(/\s+/g, '');
  ok('Modus Multiplayer: Dein Ø 50,1, Bilanz 1:0, 100+/140+/180 1/0/0', /DeinØ50,1/.test(t) && /Bilanz1:0/.test(t) && /1801\/0\/0/.test(t) && /Doppelquote50%/.test(t), t);
  await act('statsMode', 'bot'); await wait(150);
  t = (await p.textContent('.tiles')).replace(/\s+/g, '');
  ok('Modus Bot: Dein Ø 37,5, Bilanz 0:1, Doppel 0 %', /DeinØ37,5/.test(t) && /Bilanz0:1/.test(t) && /Doppelquote0%/.test(t) && /1800\/0\/0/.test(t), t);

  // ---------- XSS + Prototyp-Namen ----------
  errs = [];
  await setState(base(), 5);
  await toMp('mp');
  for (const nm of ['__proto__', 'toString', 'a"b&c\'d', '<img src=x onerror=window.__x=1>']) { await p.fill('#mpName', nm); await act('mp.add'); }
  ok('Gäste mit Sondernamen hinzugefügt', await p.locator('.plist .prow').count() === 5, String(await p.locator('.plist .prow').count()));
  await act('mp.opt', 'start=301'); await act('mp.opt', 'legs=1'); await act('mp.opt', 'startMode=fix');
  await act('mp.start'); await wait(200);
  await act('g.chip', '180'); for (let i = 0; i < 4; i++) await act('g.chip', '26');
  await act('g.digit', '1'); await act('g.digit', '2'); await act('g.digit', '1'); await act('g.ok'); await wait(200);
  /* Phase B: 121 geht nur mit 3 Darts und genau 1 Dart aufs Doppel → beide Stufen eindeutig, keine Abfrage */ if (await p.locator('.dbl-row').count()) throw new Error('121: eindeutiger Checkout darf nicht fragen'); await wait(1200);
  let s = await state();
  const proto = await p.evaluate(() => ({ ts: ({}).ts, n: ({}).n, hw: Object.prototype.hasOwnProperty('hw') }));
  const rawG = await p.evaluate(() => { const g = JSON.parse(localStorage.getItem('oche.v1')).vs.guests; return Object.prototype.hasOwnProperty.call(g, '__proto__') ? g['__proto__'].n : -1; });
  ok('Gast „__proto__“/„toString“ normal gespeichert, kein Prototyp-Schaden', rawG === 1 && s.vs.guests.toString && s.vs.guests.toString.n === 1 && proto.ts === undefined && proto.n === undefined && !proto.hw, JSON.stringify({ g: Object.keys(s.vs.guests), proto }));
  await p.reload(); await wait(400);
  await act('nav', 'stats'); await act('statsTab', 'modes'); await act('statsMode', 'mp'); await wait(200);
  ok('Gäste-Tabelle zeigt Sondernamen als Text', (await p.textContent('.page')).includes('a"b&c\'d') && (await p.textContent('.page')).includes('__proto__'));
  await act('statsTab', 'games'); await p.locator('[data-act="gameDetail"]').first().click(); await wait(300);
  const inj = await p.evaluate(() => !!window.__x || !!document.querySelector('[onerror],[onload]:not(body),#layer img,#view img'));
  ok('XSS über Spielernamen neutral', !inj && errs.length === 0, errs.join('|'));
  // Import mit HTML-Namen
  await p.keyboard.press('Escape');
  const evil = '<img src=x onerror=window.__x=2>';
  await setState(base({ profile: { name: evil, xp: 0, settings: {} }, sessions: [{ ...mpSess, mp: [{ ...mpSess.mp[0], nm: evil }, { ...mpSess.mp[1], nm: evil + '2' }] }],
    vs: { guests: { [evil]: { n: 1, w: 1, p: 100, d: 9, hw: 0, hl: 1, ts: 5 }, '__proto__': { n: 1 } }, bots: { '<b>': { w: 1 } } } }));
  for (const [a, arg] of [['nav', 'stats'], ['statsTab', 'modes'], ['statsMode', 'mp'], ['statsTab', 'games']]) await act(a, arg);
  await p.locator('[data-act="gameDetail"]').first().click(); await wait(300);
  await p.keyboard.press('Escape'); if (!(await p.locator('[data-act="nav"][data-arg="home"]:visible').count())) await act('nav', 'train'); await act('nav', 'home'); await act('setup', 'mp')   /* Phase C: Match-Setup über Start/„Spielen“ */; await wait(200);
  const inj2 = await p.evaluate(() => !!window.__x || !!document.querySelector('[onerror],[onload]:not(body),#layer img,#view img'));
  ok('Import mit HTML-Namen neutral', !inj2 && errs.length === 0, errs.join('|'));
  ok('keine Konsolenfehler', errs.length === 0, errs.join(' | '));
  console.log(res.join('\n')); await b.close(); srv.close();
  process.exitCode = res.some(x => x.startsWith('FAIL')) ? 1 : 0;
})();

// QA Phase F: gleicher Stand bei DE und EN (alter Bestand, Umschalten beim Spielen, alle Modi), gekürzte Verlaufstexte,
// Namen wie Übersetzungswörter, Import/Cloud/Profile mit Sprachwahl, Bot-Zug, unabhängige Sprachtabelle, Querformat/Tablet auf Englisch.
const { chromium } = require('playwright');
const { out } = require('./env');
const { testHtml } = require('../qa/harness');
const { TOUR, TOUR_INIT, TOUR_NAMES } = require('./tour');
const DEMO = require('../qa/demo');
const SHOT = out('qa_phase_f');
const PHB = require('./fixtures/phaseb_state.json'), FIX = JSON.stringify(PHB.state);
const R = []; const ok = (n, c, x = '') => R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' ? ' – ' + String(x).slice(0, 700) : ''));
const EXTRA = TOUR_NAMES.concat(['I18N', 't', 'loc', 'pn', 'stored', 'lvl', 'partyVariant', 'partyTitle', 'parseNum', 'parseDarts', 'onSpeech', 'importText', 'modeData', 'periodSm', 'streakInfo', 'totalStars', 'curProf', 'cleanMatchCfg']);
const DE = /[äöüßÄÖÜ„]|\b(der|die|das|und|oder|mit|auf|von|nicht|kein|Aufnahme|Aufnahmen|Doppel|Punkte|Pkt|Runde|Runden|Spieler|Treffer|Sieg|Niederlage|Stufe|Leben|raus|je|mind|Einzel|gecheckt|Folge|bis|gewinnt|gewinnen)\b|Ø/;
const wait = (p, ms = 150) => p.waitForTimeout(ms);
/* Matches und Party-Modi ohne Bot (deren Takt hängt an der Uhr) mit echten Tasten zu Ende spielen; sw = dabei die Sprache umschalten */
const DRIVE = async ([part, sw]) => {
  const T = window.T, $ = s => document.querySelector(s), sleep = ms => new Promise(r => setTimeout(r, ms)), R = T.mulberry32(5), pick = a => a[Math.floor(R() * a.length)];
  const me = { nm: 'Alt', k: 'me' }, g1 = { nm: 'Doppel', k: 'guest' }, g2 = { nm: 'Bull', k: 'guest' };
  const games = part === 'match'
    ? [[[me, g1], { legs: 2, fmt: 'ft' }], [[g1, me], { legs: 1, fmt: 'bo' }], [[me, g1, g2], { legs: 1, fmt: 'ft', sets: 3 }]].map(([players, q]) => T.cleanMatchCfg({ mode: 'mp', title: '301 · ' + players.length + ' Spieler', players, params: { start: 301, dOut: true, first: 0, ...q } }))
    : T.PARTY_MODES.flatMap(m => [2, 3, 1].filter(n => n >= T.PM_MIN[m] && n <= T.pmMax(m)).map(n => T.partyCfg(m, [me, g1, g2].slice(0, n), { first: 0, rounds: 5, n: 3, fmt: 'rounds', maxD: 6, skip: n === 2, bull: true, order: 'rnd' })));
  for (const c of games) {
    T.startGame(c); await sleep(60);
    for (let i = 0; i < 400 && T.getRoute() === 'game'; i++) {
      const G = T.getG(); if (G && (G.finishing || G.ui.hold)) { await sleep(5); i--; continue; }   // Pause vor dem Ergebnis: keine Zufallszahl verbrauchen, sonst hängt der weitere Ablauf vom Takt ab
      if (sw && i % 9 === 4) T.ACT['set.lang'](i % 2 ? 'de' : 'en');
      const dlg = $('#layer .dlg'), row = $('.deck .dbl-row');
      let b = [...(dlg || row || $('.deck')).querySelectorAll('button:not(:disabled)')].filter(e => dlg || row || e.dataset.act && !/^(g\.(mic|undo|del|big|close|digit|ok|mode|mult|bust)|p\.inp|mp\.fast)$/.test(e.dataset.act));
      const chk = b.filter(e => /check/.test(e.className)); if (chk.length) b = chk;
      if (!b.length) { if ($('[data-act="g.digit"]:not(:disabled)')) { T.ACT['g.digit']('2'); T.ACT['g.digit']('6'); T.ACT['g.ok'](); } await sleep(5); continue; }
      const e = pick(b); if (e.dataset.act && T.ACT[e.dataset.act]) T.ACT[e.dataset.act](e.dataset.arg); else e.click();
      await sleep(3);
    }
    if (T.getRoute() === 'game') { T.ACT['g.close'](); await sleep(30); const d = $('#layer .dlg .btn.danger'); if (d) d.click(); }
    await sleep(150); T.closeLayer(); T.go('home'); await sleep(20);
  }
};

(async () => {
  const URL = await testHtml(EXTRA), URL_I = await testHtml(EXTRA, undefined, { intro: true });
  const b = await chromium.launch();
  const open = async (locale, { url = URL, init, arg, ...o } = {}) => {
    const ctx = await b.newContext({ locale, viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, ...o });
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.addInitScript(TOUR_INIT);
    if (init) await p.addInitScript(init, arg);
    await p.goto(url); await wait(p, 300);
    return { ctx, p };
  };
  const nav = p => p.evaluate(() => document.documentElement.lang);

  /* ---------- 1. Gleiche Eingaben auf DE und auf EN (mit Umschalten und Neuladen) → gleicher Stand ---------- */
  {
    const run = async (loc, sw) => {
      const { ctx, p } = await open(loc);
      await p.evaluate(s => localStorage.setItem('oche.v1', s), FIX); await p.reload(); await wait(p, 400);
      const start = await p.evaluate(() => JSON.stringify(T.getS().sessions));
      for (const [i, part] of ['free', 'levels', 'match', 'party'].entries()) {
        if (sw) { await p.evaluate(l => T.ACT['set.lang'](l), ['de', 'en', 'auto', 'en'][i]); }
        if (i < 2) await p.evaluate(TOUR, { parts: [part], seed: 11 + i }); else await p.evaluate(DRIVE, [part, sw]);
        await p.reload(); await wait(p, 300);
      }
      if (sw) await p.evaluate(() => T.ACT['set.lang']('en'));   // DRIVE schaltet bis zum Ergebnis um: Welche Sprache zuletzt galt, hing sonst vom Takt ab
      const r = await p.evaluate(() => {
        const S = JSON.parse(JSON.stringify(T.getS())), set = S.profile.settings;
        delete S.updatedAt; delete set.lang; delete set.langTs;
        const no = (k, v) => k === 'id' || k === 'ts' || k === 'at' || k === 'passedAt' ? undefined : typeof v === 'number' && v > 1.6e12 ? 1 : v;
        const x = {}; for (const k in S) x[k] = JSON.stringify(S[k], no);
        x['Sterne/Streak'] = JSON.stringify([T.totalStars(), T.streakInfo()]);
        return x;
      });
      // Modus-Filter: gleiche Modi, gleiche Zahlen (ohne Text)
      await p.evaluate(() => { T.go('stats'); T.ACT.statsTab('modes'); });
      r['Statistik je Modus'] = JSON.stringify(await p.evaluate(async () => { const o = []; for (const m of [...document.querySelectorAll('[data-act="statsMode"]')].map(e => e.dataset.arg)) { T.ACT.statsMode(m); o.push(m + ':' + [...document.querySelectorAll('#view .tile b, #view .tile .num')].map(e => e.textContent.replace(/\D/g, '')).join()); } return o; }));
      const L = await p.evaluate(() => [...new Set(T.getS().sessions.flatMap(s => [s.t, s.res && s.res.label, s.mf, ...(s.pg ? [s.pg.v, ...s.pg.pl.map(x => x.l)] : [])]).concat(Object.values(T.getS().lastTrain)).filter(Boolean))].map(x => T.loc(x)));
      const e = p.errs.slice(); await ctx.close(); return { r, L, e, start };
    };
    const [d, e] = await Promise.all([run('de-DE', false), run('en-GB', true)]);
    ok('Phase-B-Bestand: Update auf EN lässt den Verlauf gleich', d.start === e.start && JSON.parse(d.start).length >= 30, JSON.parse(d.start).length + ' Spiele');
    const df = Object.keys(d.r).filter(k => d.r[k] !== e.r[k]).map(k => { let i = 0; while (d.r[k][i] === (e.r[k] || '')[i]) i++; return `${k}: …${d.r[k].slice(Math.max(0, i - 40), i + 50)} ≠ …${(e.r[k] || '').slice(Math.max(0, i - 40), i + 50)}`; });
    ok('Alle Spielarten: Stand, XP, Sterne, Rekorde, Verlauf, Statistik auf EN (mit Umschalten) wie auf DE', !df.length, df.join(' | ') || Object.keys(d.r).length + ' Bereiche');
    const bad = e.L.filter(x => DE.test(x.replace(/(· |& )(Doppel|Bull)(?= (wins?|&))/g, '')));
    ok('Alle gespeicherten Texte erscheinen auf EN ohne Deutsch', e.L.length > 50 && !bad.length, bad.join(' | ') || e.L.length + ' Texte');
    ok('keine Fehler (Vergleich)', !d.e.length && !e.e.length, d.e.concat(e.e).join(' | '));
  }

  /* ---------- 2. Titelarten, gekürzte Texte, Namen ---------- */
  {
    const { ctx, p } = await open('en-GB');
    const r = await p.evaluate(() => {
      const o = [], add = s => o.push([s, T.loc(s)]);
      for (let n = 1; n <= 400; n++) { const L = n <= 300 ? T.LEVELS[n - 1] : T.lvl(n); if (L) for (const x of [L, ...((L.params && L.params.stages) || [])]) { add(x.title); if (x.desc) add(x.desc); } }
      for (const v of ['any', 'single', 'double', 'triple']) for (const order of ['up', 'down', 'rnd']) for (const bull of [0, 1]) for (const skip of [0, 1]) add(T.stored(() => T.partyVariant({ mode: 'clock', params: { v, order, bull, skip } })).slice(0, 40));
      for (const fmt of ['ft', 'n']) for (const n of [1, 3, 10]) for (const maxD of [3, 12]) { const c = { mode: 'konter', params: { fmt, n, maxD } }; add(T.stored(() => T.partyVariant(c)).slice(0, 40)); add(T.stored(() => T.partyTitle('konter', c.params))); }
      return o;
    });
    const bad = r.filter(x => DE.test(x[1]));
    ok('Titel, Beschreibungen und Varianten vollständig übersetzbar (auch auf 40 Zeichen gekürzt)', r.length > 900 && !bad.length, bad.slice(0, 5).map(x => x.join(' → ')).join(' | ') || r.length + ' Texte');
    const N = { 'Sieg Doppel': 'Doppel won', 'Sieg Bull': 'Bull won', 'Niederlage · Einstufung gewinnt': 'Lost · Einstufung wins', 'Niederlage · Doppel & Bull gewinnen': 'Lost · Doppel & Bull win', 'Niederlage · Treffer · Pkt gewinnt': 'Lost · Treffer · Pkt wins',
      ['Niederlage · Maximilian Müllermann gewinnt'.slice(0, 40)]: 'Lost · Maximilian Müllermann wins', ['Niederlage · Robin & Alexander der Zweite gewinnen'.slice(0, 40)]: 'Lost · Robin & Alexander der Zweit win' };
    const nb = (await p.evaluate(N => Object.keys(N).map(k => [k, T.loc(k)]), N)).filter(([k, v]) => v !== N[k]);
    ok('Namen, die wie App-Wörter aussehen, bleiben in Ergebnissen stehen', !nb.length, nb.map(x => x.join(' → ')).join(' | '));
    // im Spiel, im Ergebnis und im Verlauf
    const seen = await p.evaluate(async () => {
      T.getS().profile.ob = 1; const o = [];
      T.startGame(T.cleanMatchCfg({ mode: 'mp', players: [{ nm: 'Du', k: 'me' }, { nm: 'Doppel', k: 'guest' }, { nm: 'Einstufung', k: 'guest' }], params: { start: 301, dOut: true, legs: 1, fmt: 'ft', sets: 0, first: 1 } }));
      await new Promise(r => setTimeout(r, 200)); o.push(document.querySelector('#view').innerText); return o;
    });
    ok('Gäste „Doppel“ und „Einstufung“ im Spiel unverändert, „Du“ als You', /Doppel/i.test(seen[0]) && /Einstufung/i.test(seen[0]) && /\bYou\b/i.test(seen[0]), seen[0].slice(0, 200));
    await ctx.close();
  }

  {
    const { ctx, p } = await open('en-GB');
    const x = await p.evaluate(() => [T.t('ck.prog', { a: 1, length: 21, b: 1 }), T.t('ck.prog', { a: 1, length: 21, b: 11 }), T.t('cal.day', { day: 'Mon', d: 1, lv: 1 }), T.t('cal.day', { day: 'Mon', d: 21, lv: 0 }), T.t('car.nVisits', { a: 'Alex', length: 1 }), T.t('share.week', { range: 'x', d: 9, days: 1, avg: 5, co: 1 })].join('|'));
    ok('EN: Einzahl auch bei mehreren Zahlen im Text', x === '1/21 · 1 dart|1/21 · 11 darts|Mon: 1 dart · 1 level|Mon: 21 darts · 0 levels|Alex · 1 visit|My week in darts x: 9 darts on 1 day · average 5 · checkout 1', x);
    await ctx.close();
  }

  /* ---------- 3. Import, Cloud, Profile, Onboarding ---------- */
  {
    const { ctx, p } = await open('de-DE');
    await p.evaluate(s => localStorage.setItem('oche.v1', s), FIX); await p.reload(); await wait(p, 300);
    await p.evaluate(() => T.ACT['set.lang']('de'));
    const exp = await p.evaluate(() => JSON.stringify(T.getS()));
    const imp = async (q, txt) => { q.evaluate(t => { T.importText(t); }, txt); await wait(q, 250); await q.locator('.dlg .btn.primary').click(); await wait(q, 300); };
    await wait(p, 20); await p.evaluate(() => T.ACT['set.lang']('en'));
    await imp(p, exp);
    ok('Import eines deutschen Backups: später gewähltes Englisch bleibt', await nav(p) === 'en');
    ok('Import: Verlauf und Level identisch', await p.evaluate(x => { const a = JSON.parse(x), c = T.getS(); return JSON.stringify(a.sessions) === JSON.stringify(c.sessions) && JSON.stringify(a.levels) === JSON.stringify(c.levels) && JSON.stringify(a.records) === JSON.stringify(c.records); }, exp));
    await imp(p, FIX);
    ok('Import eines alten Backups ohne Sprachfeld: Englisch bleibt', await nav(p) === 'en');
    await p.reload(); await wait(p, 300);
    ok('… auch nach dem Neuladen', await nav(p) === 'en');
    await ctx.close();
    const E = await open('en-GB'); await imp(E.p, exp);
    ok('Import auf Gerät ohne eigene Wahl: übernimmt die Wahl aus dem Backup', await nav(E.p) === 'de'); await E.ctx.close();
    const C = await open('en-GB');
    ok('Cloud-Merge DE + EN: Spiele vereinigt, Texte unverändert deutsch', await C.p.evaluate(x => {
      const a = JSON.parse(x), c = JSON.parse(x); a.sessions = a.sessions.slice(0, 40); c.sessions = c.sessions.slice(20); c.profile.settings.lang = 'en'; c.profile.settings.langTs = 9e12; c.updatedAt -= 5;
      const m = T.mergeStates(a, c), f = JSON.parse(x).sessions, s = l => l.map(y => y.id + y.t + (y.res && y.res.label)).sort().join();
      return s(m.sessions) === s(f) && m.profile.settings.lang === 'en';
    }, exp));
    await C.ctx.close();
    const O = await open('en-US', { url: URL_I });
    ok('Onboarding: übersprungene Level enden vor dem Startlevel (DE und EN)', await O.p.evaluate(() => T.t('ob.start.rec.sub', { n: 100 }).startsWith('Levels 1–100 will')) && await (async () => {
      await O.p.evaluate(() => T.ACT['set.lang']('de')); await O.p.evaluate(() => T.ACT['ob.goal'] && T.ACT['ob.goal']('train')); await wait(O.p);
      for (let i = 0; i < 6 && !/werden übersprungen/.test(await O.p.innerText('#view')); i++) { const h = O.p.locator('[data-act="ob.lvl"][data-arg="liga"]'); if (await h.count()) await h.click(); else await O.p.locator('#view .btn.primary').click(); await wait(O.p); }
      const x = await O.p.innerText('#view'), a = /Ab Level (\d+)/i.exec(x), z = /Level 1 bis (\d+) werden/.exec(x); return !!a && !!z && +a[1] === +z[1] + 1;
    })(), (await O.p.innerText('#view')).slice(0, 300));
    await O.ctx.close();
  }

  /* ---------- 4. Umschalten mitten im Bot-Zug und im Cricket ---------- */
  {
    const { ctx, p } = await open('de-DE', { init: () => { window.__ocheBotDelay = 60; } });
    const play = async sw => p.evaluate(async sw => {
      T.getS().profile.ob = 1; let x = 42; Math.random = () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; };
      const c = T.calibrateBot(50, null);
      T.startGame(T.cleanMatchCfg({ mode: 'bot', players: [{ nm: 'Du', k: 'me' }, { nm: 'Bot · Liga', k: 'bot', avg: 50, sig: c.sig, sigD: c.sigD }], params: { start: 501, dOut: true, legs: 1, fmt: 'ft', sets: 0, first: 1 } }));
      for (let i = 0; i < 40; i++) { if (sw) T.ACT['set.lang'](i % 2 ? 'en' : 'de'); await new Promise(r => setTimeout(r, 25)); }
      const G = T.getG(); return JSON.stringify([G.events, G.st.cur, G.st.pl.map(y => y.rem)]);
    }, sw);
    const a = await play(true); await p.evaluate(() => { T.ACT['set.lang']('de'); }); await p.reload(); await wait(p, 300);
    const bev = JSON.parse(a);
    ok('Bot-Zug: Umschalten während der Würfe – genau eine Aufnahme, dann bin ich dran', bev[1] === 0 && bev[2][0] === 501 && bev[2][1] < 501 && bev[0].filter(e => e.bot || e.k === 'dart').length <= 3, a.slice(0, 300));
    const cr = await p.evaluate(async () => {
      T.startGame(T.partyCfg('cricket', [{ nm: 'Du', k: 'me' }, { nm: 'Bull', k: 'guest' }], { first: 0, rounds: 0 })); await new Promise(r => setTimeout(r, 100));
      T.ACT['p.seg']('T20'); T.ACT['p.seg']('S20'); const s = () => JSON.stringify([T.getG().events, T.getG().st.pts, T.getG().st.mk]); const a = s();
      T.ACT['set.lang']('en'); const b1 = s(); T.ACT['set.lang']('de'); T.ACT['set.lang']('en'); return [a === b1 && a === s(), document.querySelector('#view').innerText];
    });
    ok('Cricket mitten in der Aufnahme: Stand bleibt, Gast „Bull“ bleibt', cr[0] && /Bull/i.test(cr[1]) && !DE.test(cr[1]), cr[1].slice(0, 200));
    ok('keine Fehler (Bot/Cricket)', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ---------- 5. Englische Spracheingabe, eigene Tabelle ---------- */
  {
    const { ctx, p } = await open('en-GB');
    const N = { 'one hundred eighty': 180, 'One hundred and eighty!': 180, 'a hundred and eighty': 180, 'ton eighty': 180, 'ton': 100, 'tonne': 100, 'ton two': 102, 'ton to': 102, 'ton too': 102, 'ton for': 104, 'one hundred and to': 102, 'one hundred and for': 104, 'forty two': 42, 'forty to': 42, 'forty too': 42, 'sixty four': 64, 'sixty for': 64, 'two': 2, 'too': 2, 'four': 4, 'fourteen': 14, 'forty': 40, 'thirteen': 13, 'thirty': 30, 'fifty': 50, 'fifteen': 15, 'one fifteen': 115, 'one fifty': 150, 'one thirteen': 113, 'one thirty': 130, 'one seventy one': 171, 'one hundred and seventy-seven': 177, 'one oh one': 101, 'eleven': 11, 'no score': 0,
      'one hundred seventy nine': 179, 'two hundred': 200, 'one ninety': 190, 'bust': null, 'treble twenty': null, 'treble 20 single 5 double 16': null, 'one hundred one hundred': null, 'twenty thirty': null, 'eighty hundred': null, 'one five': null, 'ton ton': null, 'fifty eleven': null, 'three in a bed': null, 'undo': null };
    const nb = (await p.evaluate(N => Object.keys(N).map(k => [k, T.parseNum(k)]), N)).filter(([k, v]) => v !== N[k]);
    ok('EN-Zahlen: unabhängige Tabelle, ' + Object.keys(N).length + ' Fälle', !nb.length, nb.map(x => `${x[0]} → ${x[1]} statt ${N[x[0]]}`).join(' | '));
    const D = { 'treble 20 single 5 double 16': 'T20,S5,D16', 'Treble 20, single 5, double 16.': 'T20,S5,D16', 'treble twenty five double sixteen': 'T20,S5,D16', 'twenty, five, one': 'S20,S5,S1', 'twenty five': '25', 'double two': 'D2', 'double to': 'D2', 'double too': 'D2', 'double four': 'D4', 'double for': 'D4', 'treble four treble fourteen': 'T4,T14', 'single one single eleven': 'S1,S11', 'five to double four': 'S5,D4', 'treble nineteen, treble nineteen, bullseye': 'T19,T19,BULL', 'outer bull, bull': '25,BULL', 'treble 21': '', 'miss miss miss': 'MISS,MISS,MISS' };
    const db = (await p.evaluate(D => Object.keys(D).map(k => [k, T.parseDarts(k).join()]), D)).filter(([k, v]) => v !== D[k]);
    ok('EN-Darts: unabhängige Tabelle, ' + Object.keys(D).length + ' Fälle', !db.length, db.map(x => `${x[0]} → ${x[1]} statt ${D[x[0]]}`).join(' | '));
    await p.evaluate(() => { T.getS().profile.ob = 1; T.startGame(T.freeCfg('x01', { start: 501 })); }); await wait(p, 200);
    if (await p.locator('.mult-row').count()) await p.evaluate(() => T.ACT['g.mode']('visit'));
    const rem = () => p.evaluate(() => T.active(T.getG().st, T.getG().cfg).st.rem);
    const rej = []; for (const s of ['one hundred seventy nine', '178', 'one seventy six', '173', '172', '169', '166', '163', '181', 'two hundred', 'bust']) { await p.evaluate(s => T.onSpeech(s), s); await wait(p, 60); if (await rem() !== 501) rej.push(s); }
    ok('Unmögliche Werte (179, 178, 169 …) werden im Spiel abgelehnt', !rej.length, rej.join());
    await p.evaluate(() => { T.getG().ui.entry = ''; T.onSpeech('one hundred eighty'); }); await wait(p, 200);
    ok('„one hundred eighty“ zählt danach', await rem() === 321, await rem());
    await ctx.close();
  }

  /* ---------- 6. Englisch im Querformat und auf dem Tablet ---------- */
  await Promise.all([[667, 375, 1], [844, 390, 1], [768, 1024, 1], [1024, 768, 1]].map(async ([w, h]) => {
    const { ctx, p } = await open('en-GB', { viewport: { width: w, height: h }, hasTouch: true, isMobile: w < 900 });
    await p.exposeFunction('__shot', async n => { await wait(p, 200); await p.screenshot({ path: SHOT + `${w}x${h}-${n.replace(/[^\w-]+/g, '_')}.png` }); });
    await p.evaluate(DEMO, {}); await p.reload(); await wait(p, 400);
    const r = await p.evaluate(TOUR, { layout: true, seed: w });
    const lay = new Map(); for (const x of r) for (const f of x.f) if (!lay.has(f)) lay.set(f, x.n);
    ok(`EN ${w}x${h}: ${r.length} Ansichten ohne Overflow, zu kleine oder abgeschnittene Tasten`, r.length > 700 && !lay.size, [...lay].slice(0, 12).map(x => x[1] + ': ' + x[0]).join(' | '));
    if (w === 667) {
      await p.evaluate(() => { T.closeLayer(); T.startGame(T.cleanMatchCfg({ mode: 'mp', players: [{ nm: 'You', k: 'me' }, { nm: 'Robin', k: 'guest' }], params: { start: 501, dOut: true, legs: 1, fmt: 'ft', sets: 0, first: 0 } })); }); await wait(p, 500);
      ok('EN 667x375: Name des Werfers nicht abgeschnitten', await p.evaluate(() => { const e = document.querySelector('.pcard.big.on .pn-t'); return !!e && e.scrollWidth <= e.clientWidth; }));
    }
    ok(`EN ${w}x${h}: keine Fehler`, !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }));

  await b.close();
  console.log(R.join('\n'));
  const f = R.filter(x => x.startsWith('FAIL')).length;
  console.log(`\n${R.length - f}/${R.length} bestanden`);
  process.exit(f ? 1 : 0);
})().catch(e => { console.log(R.join('\n')); console.log('ABBRUCH', e.stack); process.exit(1); });

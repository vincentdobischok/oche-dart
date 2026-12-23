// Phase G: Trainingsspiele (Bob's 27, Doppel-Drill, Doppel-Runde, 121-Leiter, Zufalls-Checkouts, Scoring-Drill) gegen Freunde oder Bot.
// Regeln und Sieger inkl. Unentschieden/Ausscheiden, 2 und 8 Spieler, Bots (Stärke monoton), UI-Flows (Setup, Eingabe, Doppel-Abfrage,
// Undo, Reload mitten im Spiel und im Bot-Zug, Korrektur, Revanche), Daten (nur eigene Würfe, Rekorde, Profile, Siegerbilanz, migrate/merge),
// Solo unverändert, Fuzz und Ansichten in DE/EN ohne Overflow.
const { chromium } = require('playwright');
const { out } = require('./env');
const { testHtml } = require('../qa/harness');
const DEMO = require('../qa/demo');
const R = []; const ok = (n, c, x = '') => R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' ? ' – ' + x : ''));
const SHOT = out('phase_g');
const wait = (p, ms = 150) => p.waitForTimeout(ms);
const EXTRA = ['partyCfg', 'partyParams', 'PR', 'VS_MODES', 'PARTY_MODES', 'pmMax', 'cleanGameCfg', 'partyAccepts', 'isParty', 'pDispatch', 'partyQP', 'NEWS_VER', 'newLog', 'finishGame', 'replay', 'pUndo', 'gameSnap', 'restoreGame',
  'dispatch', 'dartToken', 'loc', 'pn', 'I18N', 'srTurn', 'loadLang', 'setLang', 'applyLang', 'vsLine', 'isVs', 'pBotTick', 'curProf', 'mkBotPlayer', 'dayMap', 'ladderTop'];
const MODES = ['bobs', 'drill', 'atc', 'ladder', 'random', 'score100'];

(async () => {
  const URL = await testHtml(EXTRA);
  const b = await chromium.launch();
  const newPage = async (opts = {}, delay = 5) => {
    const ctx = await b.newContext({ locale: 'de-DE', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, ...opts });
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') p.errs.push(m.text()); });
    await p.addInitScript(d => { window.__ocheBotDelay = d; }, delay);
    await p.goto(URL); await wait(p, 350);
    return { ctx, p };
  };
  const sel = (a, arg) => (arg != null ? `[data-act="${a}"][data-arg="${arg}"]` : `[data-act="${a}"]`) + ':not(.scrim):visible';
  const act = async (p, a, arg) => { try { await p.locator(sel(a, arg)).first().click({ timeout: 6000 }); } catch (e) { await p.screenshot({ path: SHOT + 'FEHLER.png' }); throw e; } await wait(p, a === 'nav' || a === 'mp.gm' ? 320 : 110); };   // nach dem Wechsel außerhalb des Doppel-Tipp-Schutzes (300 ms) tippen
  const route = p => p.evaluate(() => T.getRoute());
  const S = p => p.evaluate(() => T.getS());
  const demo = async (p, o = {}) => { await p.evaluate(DEMO, o); await p.reload(); await wait(p, 450); };
  const waitRoute = async (p, r, ms = 9000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await route(p) === r) return true; await wait(p, 80); } return false; };

  /* ================= Engine: Regeln, Sieger, Unentschieden ================= */
  {
    const { ctx, p } = await newPage();
    const E = await p.evaluate(() => {
      const T = window.T, res = [], ck = (n, c, x = '') => res.push([n, !!c, String(x)]);
      const pl = n => [{ nm: 'Ich', k: 'me' }].concat(Array.from({ length: n - 1 }, (_, i) => ({ nm: 'G' + (i + 1), k: 'guest' })));
      const mk = (mode, n, P = {}) => { const c = T.partyCfg(mode, pl(n), { first: 0, ...P }); return { c, st: T.mkState(c) }; };
      const ev = (g, e) => T.applyEv(g.st, e, g.c);
      const H = (g, ...hs) => { hs.forEach(h => ev(g, { k: 'hpr', h })); return g; };
      const M = (g, s) => { for (const x of s) ev(g, { k: 'hit', v: x === 'x' ? 'HIT' : 'MISS' }); return g; };
      const D = (g, ...ds) => { ds.forEach(d => ev(g, { k: 'dart', seg: d })); return g; };
      const W = g => g.st.done ? g.st.win.join() : 'offen';

      // ---- Bob's 27
      let g = mk('bobs', 2);
      H(g, 1); ck('Bobs: Treffer +2 (D1), Wechsel nach einer Runde', g.st.subs[0].score === 29 && g.st.cur === 1 && g.st.rnd === 1, g.st.subs[0].score);
      H(g, 0); ck('Bobs: kein Treffer zieht den Wert ab, gleiche Runde fertig', g.st.subs[1].score === 25 && g.st.cur === 0 && g.st.rnd === 2);
      g = mk('bobs', 2);
      for (let r = 0; r < 21; r++) H(g, 1, 2);
      ck('Bobs: 21 Runden, höchste Punktzahl gewinnt', W(g) === '1' && g.st.rnd === 21 && g.st.subs[0].score === 27 + 420 + 50, W(g) + ' ' + g.st.subs.map(s => s.score));
      ck('Bobs: value = Solo-Ergebnis für alle, die fertig sind', T.PR.bobs.value(g.st, g.c, 0) === 497);
      g = mk('bobs', 2); for (let r = 0; r < 21; r++) H(g, 1, 1);
      ck('Bobs: gleiche Punktzahl → Unentschieden', W(g) === '0,1');
      // Ich falle nach D1–D5 ohne Treffer: 27−2−4−6−8−10 = −3 in Runde 5
      g = mk('bobs', 2); for (let r = 0; r < 4; r++) H(g, 0, 1);
      H(g, 0); ck('Bobs: raus, aber Runde wird zu Ende gespielt', g.st.out[0] && !g.st.done && g.st.cur === 1);
      H(g, 1); ck('Bobs: letzter Verbliebener gewinnt am Rundenende', W(g) === '1' && g.st.rnd === 5 && g.st.pd.join() === '15,15', W(g) + ' ' + g.st.pd);
      ck('Bobs: vorzeitig beendet → Sieger ohne Kennzahl (kein Rekord)', T.PR.bobs.value(g.st, g.c, 1) === null && T.PR.bobs.value(g.st, g.c, 0) === 0);
      g = mk('bobs', 3); for (let r = 0; r < 4; r++) H(g, 0, 0, 0); H(g, 0, 0, 0);
      ck('Bobs: alle in derselben Runde raus → Unentschieden zwischen allen', W(g) === '0,1,2');
      g = mk('bobs', 3); for (let r = 0; r < 4; r++) H(g, 0, 1, 1); H(g, 0, 1, 1);          // 0 raus in Runde 5
      ck('Bobs: Ausgeschiedener wird übersprungen', !g.st.done && g.st.cur === 1 && g.st.rnd === 6);
      { let k = 0; while (!g.st.done && k++ < 60) H(g, 0); }
      ck('Bobs: spätere Verbliebene gemeinsam raus → Unentschieden nur zwischen ihnen', W(g) === '1,2' && g.st.out.every(Boolean), W(g));
      g = mk('bobs', 2, { first: 1 }); H(g, 0); ck('Bobs: Anwurf wird beachtet', g.st.subs[1].hist.length === 1 && g.st.cur === 0);
      ev(g, { k: 'hpr', h: 4 }); ev(g, { k: 'hpr', h: 1.5 }); ev(g, { k: 'dart', seg: 'D1' }); ev(g, { k: 'visit', s: 26 }); ev(g, { k: 'hit', v: 'HIT' });
      ck('Bobs: fremde oder unmögliche Eingaben zählen nicht', g.st.cur === 0 && g.st.subs[0].hist.length === 0);

      // ---- Doppel-Drill
      g = mk('drill', 2, { target: 'D16', darts: 15 });
      M(g, 'x--'); ck('Drill: 3 Darts, dann Wechsel', g.st.cur === 1 && g.st.subs[0].throws.length === 3);
      M(g, 'xx-'); for (let r = 1; r < 5; r++) M(g, '------');
      ck('Drill: meiste Treffer gewinnen', W(g) === '1' && g.st.pd.join() === '15,15', W(g));
      ck('Drill: Kennzahl = Quote wie solo', Math.abs(T.PR.drill.value(g.st, g.c, 1) - 2 / 15 * 100) < 1e-9);
      g = mk('drill', 3, { target: 'D16', darts: 15 }); M(g, 'x--x-----'); for (let r = 1; r < 5; r++) M(g, '---------');
      ck('Drill: Gleichstand → Unentschieden der Besten', W(g) === '0,1');

      // ---- Doppel-Runde (atc)
      g = mk('atc', 2); for (let r = 0; r < 6; r++) M(g, 'xxx---');
      M(g, 'xxx'); ck('ATC: fertig, aber Runde läuft weiter', !g.st.done && g.st.cur === 1 && g.st.subs[0].prog === 21);
      M(g, '---'); ck('ATC: wer zuerst fertig ist, gewinnt', W(g) === '0' && T.PR.atc.value(g.st, g.c, 0) === 21 && T.PR.atc.value(g.st, g.c, 1) === null);
      g = mk('atc', 2); M(g, '--x' + 'x--'); for (let r = 0; r < 6; r++) M(g, 'xxxxxx'); M(g, 'xx'); 
      ck('ATC: Zug endet mit dem letzten Treffer (kein leerer Dart)', g.st.cur === 1 && g.st.subs[0].n === 23, g.st.subs[0].n);
      M(g, 'xx'); ck('ATC: gleiche Runde und gleiche Darts → Unentschieden', W(g) === '0,1');
      g = mk('atc', 2); M(g, 'x--' + 'xx-'); for (let r = 0; r < 6; r++) M(g, 'xxxxxx'); M(g, 'xx' + 'x');
      ck('ATC: gleiche Runde, weniger Darts gewinnt (auch als Zweiter)', W(g) === '1' && g.st.subs[1].n === 22, W(g));

      // ---- 121-Leiter: 121 = T20 T11 D14, 122 = T18 T18 D7
      const CO = n => T.CHECKOUTS[n].split(' '), miss = ['MISS', 'MISS', 'MISS'];
      g = mk('ladder', 2); D(g, ...CO(121));
      ck('Leiter: gecheckt → wartet auf die anderen, eigene Leiter +1', g.st.cur === 1 && g.st.subs[0].starts.join() === '121,122' && g.st.rnd === 1);
      D(g, ...miss); ck('Leiter: wer fertig ist, wird in der Runde übersprungen', g.st.cur === 1 && g.st.rnd === 1);
      D(g, ...miss, ...miss); ck('Leiter: nach 9 Darts nächste Runde beim Anwerfer', g.st.cur === 0 && g.st.rnd === 2 && g.st.subs[1].rem === 121);
      const ladder = (oks0, oks1) => { const q = mk('ladder', 2); let k = 0; while (!q.st.done && k++ < 200) { const i = q.st.cur, s = q.st.subs[i]; if ([oks0, oks1][i].includes(s.i) && s.vd === 0) D(q, ...CO(s.rem)); else D(q, ...miss); } return q; };
      g = ladder([0, 1, 2], [0, 2]);
      ck('Leiter: höchster geschaffter Checkout gewinnt', W(g) === '0' && T.PR.ladder.value(g.st, g.c, 0) === 123 && g.st.subs.every(s => s.res.length === 10), W(g));
      g = ladder([0], [0, 2]);           // beide höchstens 121 → mehr Checkouts
      ck('Leiter: gleicher Höchstwert → mehr Checkouts', W(g) === '1' && T.ladderTop(g.st.subs[0]) === 121 && T.ladderTop(g.st.subs[1]) === 121, W(g));
      ck('Leiter: gleich → Unentschieden', W(ladder([0], [0])) === '0,1');
      ck('Leiter: keiner checkt → Unentschieden', W(ladder([], [])) === '0,1');
      g = mk('ladder', 2); D(g, 'T20', 'T20'); ck('Leiter: Bust beendet die Aufnahme und setzt zurück', g.st.cur === 1 && g.st.subs[0].rem === 121 && g.st.subs[0].used === 3 && g.st.lastV.b);

      // ---- Zufalls-Checkouts
      const starts = Array(10).fill(40);
      g = mk('random', 2, { range: [2, 40], starts });
      ck('Zufall: alle bekommen dieselben Zahlen', g.st.subs[0].starts.join() === starts.join() && g.st.subs[1].starts.join() === starts.join());
      const rnd = (a, bb) => { const q = mk('random', 2, { range: [2, 40], starts }); let k = 0; while (!q.st.done && k++ < 200) { const i = q.st.cur, s = q.st.subs[i], how = [a, bb][i][s.i]; if (how === 1) D(q, 'D20'); else if (how === 2) D(q, 'MISS', 'D20'); else D(q, ...miss); } return q; };
      ck('Zufall: meiste Checkouts', W(rnd([1, 1, 0], [1, 0, 0])) === '0');
      g = rnd([2, 1], [1, 1]); ck('Zufall: gleich viele → weniger Darts in den geschafften', W(g) === '1' && T.PR.random.value(g.st, g.c, 0) === 2, W(g));
      ck('Zufall: gleich → Unentschieden', W(rnd([1, 1], [1, 1])) === '0,1');

      // ---- Scoring-Drill
      const V = (q, ...s) => { s.forEach(x => ev(q, { k: 'visit', s: x })); return q; };
      g = mk('score100', 2, { visits: 10 }); for (let i = 0; i < 10; i++) V(g, 60, i ? 60 : 100);
      ck('Scoring: meiste Punkte', W(g) === '1' && g.st.pd.join() === '30,30' && T.PR.score100.value(g.st, g.c, 0) === 60);
      g = mk('score100', 2, { visits: 10 }); for (let i = 0; i < 10; i++) { D(g, 'S20', 'S20', 'S20'); V(g, 60); }
      ck('Scoring: Summe und Dart für Dart gemischt, Gleichstand', W(g) === '0,1' && g.st.log.sv.length === 10 && !!g.st.log.sv[0].g);
      g = mk('score100', 2, { visits: 10 }); D(g, 'T20'); V(g, 60); ck('Scoring: keine Summe mitten in der Aufnahme', g.st.vis.length === 1 && g.st.cur === 0);
      V(g, 179); ck('Scoring: unmögliche Summe zählt nicht', g.st.cur === 0);

      // ---- 8 Spieler, Wiederabspielen, Konfiguration, nur eigene Würfe
      const rng = T.mulberry32(3), ri = n => Math.floor(rng() * n), segs = ['MISS', 'S20', 'T20', 'S1', 'D20', 'D16', 'T19', 'BULL'];
      const rndEv = (st, c) => {
        const bot = c.players[st.cur].k === 'bot', a = T.active(st, c), t = a.st.rem != null ? T.dblTarget(a.st.rem) : null;
        if (bot) return { k: 'dart', seg: rng() < .5 ? T.PR[c.mode].aim(st, c, st.cur, c.players[st.cur]) : segs[ri(8)], bot: 1 };
        if (c.mode === 'bobs') return { k: 'hpr', h: ri(4) };
        if (c.mode === 'drill' || c.mode === 'atc') return { k: 'hit', v: rng() < .5 ? 'HIT' : 'MISS' };
        if (c.mode === 'score100' && !st.vis.length && rng() < .5) return { k: 'visit', s: [0, 26, 41, 60, 85, 100, 140, 180][ri(8)] };
        return { k: 'dart', seg: t && rng() < .5 ? t : segs[ri(8)] };
      };
      for (const m of T.VS_MODES) {
        ck(`${m}: bis 8 Spieler`, T.pmMax(m) === 8);
        for (const n of [2, 5, 8]) {
          const players = pl(n).map((x, i) => i && i % 2 ? { nm: 'Bot' + i, k: 'bot', avg: 50, dq: 20, sig: 20, sigD: 15 } : x);
          const c = T.partyCfg(m, players, { first: ri(n), visits: 10, darts: 15 }), st = T.mkState(c), evs = []; let k = 0;
          while (!st.done && k++ < 6000) { const e = rndEv(st, c); if (!T.partyAccepts(st, e, c)) { ck(m + ' Eingabe abgelehnt', false, JSON.stringify(e)); break; } evs.push(e); T.applyEv(st, e, c); }
          ck(`${m} (${n} Spieler): endet mit gültigem Sieger`, st.done && st.win.length >= 1 && st.win.every(i => i >= 0 && i < n) && new Set(st.win).size === st.win.length, k);
          const c2 = T.cleanGameCfg(JSON.parse(JSON.stringify(c))), st2 = T.mkState(c2); evs.forEach(e => T.applyEv(st2, e, c2));
          ck(`${m} (${n}): Konfiguration und Verlauf aus dem Speicher identisch`, JSON.stringify(st2) === JSON.stringify(st) && c2.title === c.title, c2.title);
          // Eigener Log = Solo-Spiel mit denselben eigenen Eingaben (nichts von Gast oder Bot)
          const solo = T.freeCfg(m, c.params); if (m === 'random') solo.params.starts = c.params.starts.slice();
          const ss = T.mkState(solo), mine = T.mkState(c); evs.forEach(e => { if (mine.cur === 0) T.applyEv(ss, e, solo); T.applyEv(mine, e, c); });
          ck(`${m} (${n}): eigene Statistik = Solo mit denselben Würfen`, JSON.stringify(ss.log) === JSON.stringify(st.log) && T.isDone(ss, solo) === (T.PR[m].value(st, c, 0) != null) && (T.PR[m].value(st, c, 0) == null || T.metricOf(ss, solo) === T.metricOf(st, c)));
          const q = T.partyQP(st, c, 0, false); ck(`${m} (${n}): Zähler gültig`, Object.keys(q).every(x => /^[a-z0-9_]{1,24}$/.test(x) && q[x] > 0), JSON.stringify(q));
        }
        ck(`${m}: allein keine Party-Konfiguration`, T.cleanGameCfg({ type: 'party', mode: m, players: pl(1), params: {} }) === null);
        const bad = T.cleanGameCfg({ type: 'party', mode: m, players: pl(2), params: { target: '<x>', darts: 1e9, visits: -3, range: [1, 999], starts: ['a'], first: 77 } });
        ck(`${m}: kaputte Parameter → gültige Standardwerte`, bad && bad.params.first === 1 && !/x>|999|1000000/.test(JSON.stringify(bad)), JSON.stringify(bad.params));
      }
      return res;
    });
    E.forEach(([n, c, x]) => ok('A ' + n, c, x));

    /* Bot-Stärke: stärkerer Bot gewinnt monoton häufiger (gegen denselben Ø-55-Bot) */
    const B = await p.evaluate(() => {
      const T = window.T, rnd = T.mulberry32(42), out = {};
      const bot = a => { const c = T.calibrateBot(a, null); return { nm: 'B' + a, k: 'bot', avg: a, dq: 20, sig: c.sig, sigD: c.sigD }; };
      const N = { bobs: 400, drill: 400, atc: 150, ladder: 250, random: 300, score100: 200 };
      for (const m of T.VS_MODES) out[m] = [30, 55, 80, 105].map(a => {
        let w = 0;
        for (let i = 0; i < N[m]; i++) {
          const pl = [{ nm: 'x', k: 'me' }, bot(55)]; pl[0] = { ...bot(a) };
          const c = T.partyCfg(m, pl, { first: i % 2, visits: 10, darts: 30, target: 'D16' }), st = T.mkState(c); let k = 0;
          while (!st.done && k++ < 9000) { const q = pl[st.cur]; T.applyEv(st, { k: 'dart', seg: T.botThrow(T.PR[m].aim(st, c, st.cur, q), q, rnd).seg, bot: 1 }, c); }
          w += !st.done ? NaN : st.win.length > 1 ? .5 : st.win[0] === 0 ? 1 : 0;
        }
        return Math.round(w / N[m] * 1000) / 10;
      });
      return out;
    });
    for (const m of MODES) { const x = B[m]; ok(`B Bot-Stärke ${m}: Siegquote steigt mit dem Ø`, x[0] < x[1] - 3 && x[1] < x[2] - 3 && x[2] < x[3] + (x[2] > 95 ? 2 : -1) && x[1] > 40 && x[1] < 60, 'Ø 30/55/80/105 gegen Ø 55: ' + x.join(' / ') + ' %'); }
    ok('A keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ================= UI: Setup, Eingabe, Doppel-Abfrage, Undo, Reload, Ergebnis, Revanche, Korrektur ================= */
  const startVs = async (p, mode, { opts = [], names = ['Anna'], bot = false } = {}) => {
    await p.evaluate(b => { T.ACT.setup(b ? 'bot' : 'mp'); }, bot); await wait(p, 250);
    await act(p, 'play.pick'); await act(p, 'mp.gm', mode);   // Phase I: Spielauswahl ist Schritt 1
    for (const o of opts) await act(p, 'pm.opt', o);
    for (const n of names) if (!bot) { await p.fill('#mpName', n); await act(p, 'mp.add'); }
    await act(p, 'mp.opt', 'startMode=fix'); await act(p, 'mp.start'); await wait(p, 200);
  };
  {
    const { ctx, p } = await newPage();
    await demo(p);
    // Voreinstellung allein: Setup startet das unveränderte Solo-Spiel
    for (const [id, vs] of [['bobs', 'bobs'], ['doubles', 'atc'], ['checkout', 'ladder'], ['score100', 'score100']]) {
      await p.evaluate(i => T.ACT.setup(i), id); await wait(p, 200);
      ok(`C Setup ${id}: Gegnerauswahl da, Voreinstellung allein`, await p.locator('.sheet [data-arg="vs=solo"][aria-pressed="true"]').count() === 1 && await p.locator('.sheet [data-arg^="vs="]').count() === 3);
      await act(p, 'setupGo'); await wait(p, 200);
      const c = await p.evaluate(() => { const G = T.getG(); return { t: G.cfg.type, m: G.cfg.mode, pl: G.cfg.players }; });
      ok(`C Setup ${id}: startet solo`, c.t !== 'party' && c.m === vs && !c.pl, JSON.stringify(c));
      await p.evaluate(() => { T.finishGame(true); }); await wait(p, 150);
    }
    for (const id of ['quiz', 'warmup', 'placement', 'x01']) { await p.evaluate(i => T.ACT.setup(i), id); await wait(p, 120); ok(`C ${id} bleibt solo (keine Gegnerauswahl)`, await p.locator('.sheet [data-arg^="vs="]').count() === 0); await act(p, 'closeSheet'); }
    // Aus dem Setup gegen Freunde: Optionen kommen mit
    await p.evaluate(() => T.ACT.setup('doubles')); await wait(p, 200);
    await act(p, 'setOpt', 'mode=drill'); await act(p, 'setOpt', 'target=D8'); await act(p, 'setOpt', 'darts=15'); await act(p, 'setOpt', 'vs=mp'); await act(p, 'setupGo'); await wait(p, 250);
    ok('C gewähltes Spiel oben im Setup sichtbar', await p.evaluate(() => { const r = document.querySelector('.gm-bar[data-gm="drill"]').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }));
    ok('C Setup → Spielen mit gleichen Optionen', await route(p) === 'play' && await p.locator('[data-act="pm.opt"][data-arg="target=D8"][aria-pressed="true"]').count() === 1 && await p.locator('[data-act="pm.opt"][data-arg="darts=15"][aria-pressed="true"]').count() === 1);
    await p.fill('#mpName', 'Anna'); await act(p, 'mp.add'); await act(p, 'mp.opt', 'startMode=fix'); await act(p, 'mp.start'); await wait(p, 200);
    const S0 = await S(p);
    await act(p, 'g.hit', 'HIT'); await act(p, 'g.hit', 'MISS'); await act(p, 'g.hit', 'MISS');
    let v = await p.locator('#view').innerText();
    ok('C Drill: sichtbar, wer dran ist und wie es steht', await p.locator('.pcard.on').innerText().then(x => /Anna/.test(x)) && /D8/.test(v) && /JETZT WIRFT/i.test(v));
    await act(p, 'g.undo'); ok('C Undo über den Spielerwechsel', await p.evaluate(() => { const g = T.getG(); return g.st.cur === 0 && g.st.vis.length === 2; }));
    await p.reload(); await wait(p, 450);
    ok('C Reload mitten in der Aufnahme', await p.evaluate(() => { const g = T.getG(); return g && g.cfg.mode === 'drill' && g.cfg.params.target === 'D8' && g.st.cur === 0 && g.st.vis.length === 2; }));
    await act(p, 'g.hit', 'MISS');
    for (let i = 0; i < 27; i++) await p.evaluate(() => T.dispatch({ k: 'hit', v: T.getG().st.cur === 0 && T.getG().st.subs[0].throws.length === 5 ? 'HIT' : 'MISS' }));
    ok('C Drill endet', await waitRoute(p, 'result'));
    let s = await S(p), x = s.sessions[s.sessions.length - 1];
    ok('C Sieg: nur eigene Darts in der Statistik', x.mode === 'drill' && x.res.passed === true && x.sm.d === 15 && x.sm.dbl.D8 && x.sm.dbl.D8.join() === '15,2' && x.sm.q.vd_w === 1 && x.sm.q.vd_n === 1, JSON.stringify(x.sm));
    ok('C Bilanz gegen Gast 1:0, X01-Bilanz unberührt', JSON.stringify(s.vsg.guests.Anna.m) === '{"drill":[1,0,0]}' && JSON.stringify(s.vs) === JSON.stringify(S0.vs), JSON.stringify(s.vsg));
    v = await p.locator('#view').innerText();
    ok('C Ergebnis: Rangliste und Bilanz', /Gewonnen/i.test(v) && /2\/15/.test(v) && /0\/15/.test(v) && /Du gegen Anna 1:0/.test(v), v.replace(/\s+/g, ' ').slice(0, 200));
    await p.screenshot({ path: SHOT + 'result-drill.png', fullPage: true });
    // Korrektur nimmt Partie und Bilanz zurück
    await act(p, 'res.fix'); await wait(p, 250); s = await S(p);
    ok('C Letzte Eingabe korrigieren: Spiel wieder offen, Bilanz und Verlauf zurück', await route(p) === 'game' && !s.vsg.guests.Anna && !s.sessions.some(q => q.id === x.id) && await p.evaluate(() => T.getG().st.subs[1].throws.length === 14));
    await act(p, 'g.hit', 'HIT'); await waitRoute(p, 'result');
    await act(p, 'p.again'); ok('C Revanche: gleiche Spieler, Anwurf wechselt', await p.evaluate(() => { const c = T.getG().cfg; return c.mode === 'drill' && c.params.target === 'D8' && c.params.first === 1 && c.players.length === 2; }));
    await p.evaluate(() => T.finishGame(true)); await wait(p, 200); s = await S(p);
    ok('C Abbruch ohne Eingabe: nichts gezählt', s.sessions[s.sessions.length - 1].mode === 'drill' && s.vsg.guests.Anna.m.drill.join() === '1,0,0');

    // Checkout: Pro-Weg, Doppel-Abfrage (Rest 40, bewusst S20 ist kein Doppelversuch), Gast „nicht fragen“, Undo der Abfrage, Reload mit offener Abfrage
    await p.evaluate(() => { T.getS().profile.settings.dblMode = 'exact'; T.getS().profile.settings.askGuests = false; T.commit(); });
    const start40 = () => p.evaluate(() => { const st = Array(10).fill(40); T.startGame(T.partyCfg('random', [{ nm: 'Alex', k: 'me' }, { nm: 'Anna', k: 'guest' }], { range: [2, 40], starts: st })); });
    await start40(); await wait(p, 200);
    ok('C Zufall: Pro-Weg für den aktuellen Rest', /D20/.test(await p.locator('.pzone .co-chips').innerText()) && /40/.test(await p.locator('.pzone .rest-n').innerText()));
    await act(p, 'g.num', '20'); ok('C Weg folgt dem Rest', /D10/.test(await p.locator('.pzone .co-chips').innerText()));
    await act(p, 'g.tok', 'MISS'); await act(p, 'g.tok', 'MISS');
    ok('C Doppel-Abfrage erscheint', await p.locator('.dbl-row').count() === 1);
    await p.reload(); await wait(p, 450);
    ok('C offene Doppel-Abfrage übersteht den Reload', await p.locator('.dbl-row').count() === 1);
    await act(p, 'g.undo'); ok('C Zurück schließt die Abfrage, Aufnahme bleibt offen', await p.locator('.dbl-row').count() === 0 && await p.evaluate(() => T.getG().st.vis.length === 2));
    await act(p, 'g.tok', 'MISS'); await act(p, 'g.dd', '2');
    ok('C S20 bei Rest 40: kein Doppelversuch, 2 echte gezählt', await p.evaluate(() => { const l = T.getG().st.log; return l.dbl.length === 2 && l.dbl.every(d => d[0] === 'D10' && !d[1]) && T.getG().st.cur === 1; }));
    for (const t of ['MISS', 'MISS', 'MISS']) await act(p, 'g.tok', t);
    ok('C Gast wird bei „nicht fragen“ nicht gefragt', await p.evaluate(() => { const g = T.getG(); return g.st.cur === 0 && !g.ui.ask && g.st.logs[1].dbl.length === 0; }));
    await act(p, 'g.undo'); ok('C Undo beim Gast', await p.evaluate(() => T.getG().st.cur === 1 && T.getG().st.vis.length === 2));
    await p.evaluate(() => T.finishGame(true)); await wait(p, 200); s = await S(p); x = s.sessions[s.sessions.length - 1];
    ok('C Abbruch: eigene Würfe zählen, aber kein Ergebnis', x.res.ab === 1 && x.sm.d === 3 && x.res.value === null && !x.sm.q.vr_n && !s.vsg.guests.Anna.m.random, JSON.stringify(x.res));

    // Scoring: Summe, Unentschieden, Eingabe-Art je Spieler
    await p.evaluate(() => { T.getS().vsg.guests = Object.create(null); });
    await startVs(p, 'score100', { opts: ['visits=10'], names: ['Ben'] });
    for (const d of '60') await act(p, 'g.digit', d); await act(p, 'g.ok');
    ok('C Scoring: Summe eingetragen, Gast dran', await p.evaluate(() => T.getG().st.subs[0].visits.join() === '60' && T.getG().st.cur === 1));
    await act(p, 'g.mode', 'dart'); for (let i = 0; i < 3; i++) await act(p, 'g.num', '20');
    ok('C Scoring: Gast wirft Dart für Dart, meine Eingabe bleibt Summe', await p.evaluate(() => T.getG().st.cur === 0) && await p.locator('[data-act="g.digit"]').count() === 10);
    ok('C Ansage für Screenreader', await p.locator('#srlive').textContent().then(q => /Ben/.test(q) && /Alex ist dran/.test(q)), await p.locator('#srlive').textContent());
    await p.keyboard.type('60'); await p.keyboard.press('Enter'); await wait(p);
    ok('C Tastatur: Summe', await p.evaluate(() => T.getG().st.subs[0].visits.length === 2));
    await p.evaluate(() => { let k = 0; while (!T.getG().st.done && k++ < 40) T.dispatch({ k: 'visit', s: 60 }); });
    await waitRoute(p, 'result'); s = await S(p); x = s.sessions[s.sessions.length - 1];
    ok('C Unentschieden: Ergebnis, Verlauf, Bilanz', /Unentschieden/i.test(await p.locator('.res-head').innerText()) && x.res.passed === null && x.res.label === 'Unentschieden' && x.pg.dr === 1 && s.vsg.guests.Ben.m.score100.join() === '0,0,1' && x.tg === '20' && x.v.length === 10, JSON.stringify(x.res));
    ok('C 10 Aufnahmen: kein Scoring-Rekord (wie solo)', !s.records.score100_20 || s.records.score100_20.v !== 60);
    await act(p, 'nav', 'home'); await p.evaluate(() => { T.setRoute('stats'); T.ACT.statsTab('modes'); T.ACT.statsMode('score100'); }); await wait(p, 200);
    ok('C Statistik: Bilanz-Tabelle', /Bilanz gegen/i.test(await p.locator('#view').innerText()) && /Ben/.test(await p.locator('#view').innerText()));
    await p.screenshot({ path: SHOT + 'stats.png', fullPage: true });
    await p.evaluate(i => T.ACT.gameDetail(i), x.id); await wait(p); ok('C Verlaufs-Detail mit Rangliste', /Ben/.test(await p.locator('.sheet').innerText()) && await p.locator('.sheet .vchips span').count() === 10); await act(p, 'closeSheet');

    // Rekorde: gemeinsam mit solo, vorzeitig beendet zählt nicht
    await p.evaluate(() => { delete T.getS().records.bobs27; delete T.getS().records.atcDarts; delete T.getS().records.ladder121; T.commit(); });
    await p.evaluate(() => T.startGame(T.partyCfg('bobs', [{ nm: 'Alex', k: 'me' }, { nm: 'Ben', k: 'guest' }], {})));
    for (let i = 0; i < 5; i++) { await act(p, 'g.hpr', '1'); await act(p, 'g.hpr', '0'); }
    await waitRoute(p, 'result'); s = await S(p); x = s.sessions[s.sessions.length - 1];
    ok('C Bobs: Sieg durch Ausscheiden des anderen, kein Rekord aus der verkürzten Partie', x.res.passed === true && x.res.value === null && !s.records.bobs27 && x.sm.d === 15, JSON.stringify(x.res));
    await p.evaluate(() => { T.startGame(T.partyCfg('bobs', [{ nm: 'Alex', k: 'me' }, { nm: 'Ben', k: 'guest' }], {})); for (let i = 0; i < 21; i++) { T.dispatch({ k: 'hpr', h: 1 }); T.dispatch({ k: 'hpr', h: 2 }); } });
    await waitRoute(p, 'result'); s = await S(p);
    ok('C Bobs: ganz gespielt → eigener Wert als Rekord, nie der des Gasts', s.records.bobs27 && s.records.bobs27.v === 497, JSON.stringify(s.records.bobs27));
    ok('C Niederlage in Verlauf und Bilanz', s.sessions[s.sessions.length - 1].res.label === 'Niederlage · Ben gewinnt' && s.vsg.guests.Ben.m.bobs.join() === '1,1,0');
    await p.evaluate(() => { T.startGame(T.partyCfg('atc', [{ nm: 'Alex', k: 'me' }, { nm: 'Ben', k: 'guest' }], {})); let k = 0; while (!T.getG().st.done && k++ < 200) T.dispatch({ k: 'hit', v: T.getG().st.cur === 1 ? 'HIT' : 'MISS' }); });
    await waitRoute(p, 'result'); s = await S(p); x = s.sessions[s.sessions.length - 1];
    ok('C ATC: verloren und nicht fertig → kein Rekord', !s.records.atcDarts && x.res.value === null && x.res.passed === false);
    ok('C keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ================= Bot: Zug, Reload mitten im Bot-Zug, Undo über Bot-Züge, „Auf meinem Level“ ================= */
  {
    const { ctx, p } = await newPage({}, 120);
    await demo(p);
    for (const m of MODES) {
      await startVs(p, m, { bot: true, opts: m === 'score100' ? ['visits=10'] : m === 'drill' ? ['darts=15'] : [] });
      const mine = () => p.evaluate(m => { if (m === 'bobs') T.dispatch({ k: 'hpr', h: 1 }); else if (m === 'score100') T.dispatch({ k: 'visit', s: 60 }); else for (let i = 0; i < 3; i++) T.dispatch(m === 'drill' || m === 'atc' ? { k: 'hit', v: 'MISS' } : { k: 'dart', seg: 'MISS' }); }, m);
      await mine(); await wait(p, 330);
      ok(`D ${m}: menschliche Eingabe im Bot-Zug wirkt nicht`, await p.evaluate(() => { const G = T.getG(), n = G.events.filter(e => !e.bot).length; T.dispatch({ k: 'hpr', h: 3 }); T.dispatch({ k: 'hit', v: 'HIT' }); T.dispatch({ k: 'visit', s: 180 }); T.dartToken('T20'); return G.events.filter(e => !e.bot).length === n; }));
      const before = await p.evaluate(() => { const g = T.getG(); return { n: g.events.length, bot: g.events.filter(e => e.bot).length, e: JSON.stringify(g.events) }; });
      await p.reload(); await wait(p, 250);
      const after = await p.evaluate(() => JSON.stringify(T.getG().events));
      ok(`D ${m}: Reload im Bot-Zug (${before.bot} Bot-Darts) – nichts doppelt oder verloren`, before.bot >= 1 && after.startsWith(before.e.slice(0, -1)));
      const t0 = Date.now(); while (Date.now() - t0 < 6000 && !(await p.evaluate(() => { const g = T.getG(); return g.st.cur === 0 && !g.ui.hold && g.st.hist.length >= 2; }))) await wait(p, 60);
      ok(`D ${m}: Bot wirft fertig, ich bin wieder dran`, await p.evaluate(() => { const g = T.getG(); return g.st.cur === 0 && g.events.filter(e => e.bot).length === g.st.pd[1] && g.st.logs[1].darts === g.st.pd[1] && g.st.pd[0] === 3; }));
      if (m === 'bobs') await p.screenshot({ path: SHOT + 'bobs-bot.png' });
      await act(p, m === 'score100' ? 'g.del' : 'g.undo');
      ok(`D ${m}: Undo nimmt Bot-Zug und meine letzte Eingabe zurück`, await p.evaluate(() => { const g = T.getG(); return g.st.cur === 0 && !g.events.some(e => e.bot) && g.st.pd[1] === 0 && g.st.hist.length === 0; }));
      await p.evaluate(() => T.finishGame(true)); await wait(p, 150);
    }
    // ganze Partie gegen Bot bis zum Ergebnis + Bilanz gegen Bot
    await p.evaluate(() => { window.__ocheBotDelay = 1; });
    await startVs(p, 'drill', { bot: true, opts: ['darts=15'] });
    const t0 = Date.now(); while (await route(p) === 'game' && Date.now() - t0 < 40000) { await p.evaluate(() => { const g = T.getG(); if (g && g.st.cur === 0 && !g.ui.hold && !g.finishing) T.dispatch({ k: 'hit', v: 'HIT' }); else if (g) g.ui.fast = true; }); await wait(p, 40); }
    let s = await S(p); const key = Object.keys(s.vsg.bots)[0];
    ok('D Partie gegen Bot: Bilanz je Bot-Stärke', await route(p) === 'result' && /^\d+$/.test(key || '') && s.vsg.bots[key].m.drill.join() === '1,0,0' && s.sessions[s.sessions.length - 1].sm.d === 15, JSON.stringify(s.vsg.bots));
    await act(p, 'res.fix'); await wait(p, 300);
    ok('D Korrektur nach Bot-Schluss: Bot-Darts mit zurück', await p.evaluate(() => { const g = T.getG(); return g && g.st.cur === 0 && !g.st.done && g.events.filter(e => !e.bot).length === 14; }));
    await p.evaluate(() => T.finishGame(true)); await wait(p, 150);
    // Auf meinem Level
    await p.evaluate(() => T.ACT.setup('bot')); await wait(p, 200); await act(p, 'play.pick'); await act(p, 'mp.gm', 'bobs'); await p.locator('.card-h [data-act="mp.botSheet"]').click(); await wait(p); await act(p, 'mp.myLevel'); await act(p, 'mp.botOk'); await act(p, 'mp.start'); await wait(p, 200);
    ok('D „Auf meinem Level“ als Gegner', await p.evaluate(() => T.getG().cfg.players.some(x => x.k === 'bot' && x.my && x.sig > 0)));
    ok('D keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ================= Profile, Daten: migrate, merge, Texte ================= */
  {
    const { ctx, p } = await newPage();
    await demo(p);
    await act(p, 'prof.open'); await act(p, 'prof.new'); await p.fill('#profName', 'Kim'); await act(p, 'prof.create'); await wait(p, 400);
    await act(p, 'prof.open'); await act(p, 'prof.switch', 'main'); await wait(p, 400);
    const kid = await p.evaluate(() => JSON.parse(localStorage.getItem('oche.profiles')).list.find(x => x.nm === 'Kim').id);
    const before = await S(p);
    await p.evaluate(k => { T.startGame(T.partyCfg('bobs', [{ nm: 'Alex', k: 'me' }, { nm: 'Kim', k: 'prof', pid: k }], {})); for (let i = 0; i < 21; i++) { T.dispatch({ k: 'hpr', h: 1 }); T.dispatch({ k: 'hpr', h: 2 }); } }, kid);
    await waitRoute(p, 'result');
    let k = await p.evaluate(k => JSON.parse(localStorage.getItem('oche.v1.p.' + k)), kid), me = await S(p);
    const ks = k.sessions.filter(x => x.mode === 'bobs');
    ok('E Profil bekommt genau seine Würfe, Ergebnis und Rekord', ks.length === 1 && ks[0].res.passed === true && ks[0].res.value === 967 && ks[0].sm.d === 63 && ks[0].sm.dbl.D1.join() === '3,2' && k.records.bobs27.v === 967 && ks[0].pg.pl.find(x => x.k === 'me').nm === 'Kim', JSON.stringify(ks.map(x => x.res)));
    ok('E eigene Doppelquote ohne Kims Würfe', me.sessions[me.sessions.length - 1].sm.dbl.D1.join() === '3,1' && Object.keys(me.vsg.guests).length === 0);
    await act(p, 'res.fix'); await wait(p, 200); k = await p.evaluate(k => JSON.parse(localStorage.getItem('oche.v1.p.' + k)), kid);
    ok('E Korrektur nimmt auch Kims Eintrag zurück', !k.sessions.some(x => x.mode === 'bobs'));
    await p.evaluate(() => T.dispatch({ k: 'hpr', h: 0 })); await waitRoute(p, 'result'); k = await p.evaluate(k => JSON.parse(localStorage.getItem('oche.v1.p.' + k)), kid);
    ok('E nach der Korrektur wieder genau ein Eintrag', k.sessions.filter(x => x.mode === 'bobs').length === 1);
    const X = await p.evaluate(before => {
      const T = window.T, out = [], ck = (n, c, x = '') => out.push([n, !!c, String(x)]);
      ck('Stand ohne vsg: bekommt leere Bilanz, sonst unverändert', (() => { const d = JSON.parse(JSON.stringify(before)); delete d.vsg; const m = T.migrate(d); return JSON.stringify(m.vsg) === '{"bots":{},"guests":{}}' && JSON.stringify(m.sessions) === JSON.stringify(before.sessions) && JSON.stringify(m.records) === JSON.stringify(before.records) && JSON.stringify(m.vs) === JSON.stringify(before.vs); })());
      const g = { Anna: { m: { bobs: [2, 1, 1] }, ts: 5 } };
      const m = T.migrate({ ...before, vsg: { guests: { ...g, Böse: { m: { x01: [1, 1, 1], bobs: 'x', drill: [-4, 1e99, 'a'] } }, leer: { m: {} }, toString: { m: { atc: [1, 0, 0] } } }, bots: { 55: { m: { atc: [1, 2, 0] }, ts: 1 }, abc: { m: { atc: [1, 0, 0] } } } } });
      ck('migrate streng', m.vsg.guests.Anna.m.bobs.join() === '2,1,1' && (!m.vsg.guests['Böse'] || (Object.keys(m.vsg.guests['Böse'].m).join() === 'drill' && m.vsg.guests['Böse'].m.drill.every(v => v >= 0 && isFinite(v)))) && !m.vsg.guests.leer && m.vsg.guests.toString.m && Object.keys(m.vsg.bots).join() === '55', JSON.stringify(m.vsg));
      ck('migrate verlustfrei und idempotent', JSON.stringify(T.migrate(JSON.parse(JSON.stringify(m)))) === JSON.stringify(m));
      const many = {}; for (let i = 0; i < 60; i++) many['G' + i] = { m: { bobs: [1, 0, 0] }, ts: i };
      const mm = T.migrate({ ...before, vsg: { guests: many, bots: {} } }); ck('höchstens 40 Gäste, die jüngsten bleiben', Object.keys(mm.vsg.guests).length === 40 && mm.vsg.guests.G59 && !mm.vsg.guests.G0);
      const A = T.migrate({ ...before, updatedAt: 10, vsg: { guests: { Anna: { m: { bobs: [2, 1, 0] }, ts: 5 } }, bots: {} } }), B = T.migrate({ ...before, updatedAt: 20, vsg: { guests: { Anna: { m: { bobs: [1, 3, 0], atc: [1, 0, 0] }, ts: 9 }, Ben: { m: { drill: [0, 1, 0] }, ts: 2 } }, bots: { 60: { m: { atc: [0, 1, 0] }, ts: 1 } } } });
      for (const [n, r] of [['A+B', T.mergeStates(JSON.parse(JSON.stringify(A)), JSON.parse(JSON.stringify(B)))], ['B+A', T.mergeStates(JSON.parse(JSON.stringify(B)), JSON.parse(JSON.stringify(A)))]])
        ck('Cloud-Merge ' + n, r.vsg.guests.Anna.m.bobs.join() === '2,3,0' && r.vsg.guests.Anna.m.atc.join() === '1,0,0' && r.vsg.guests.Anna.ts === 9 && r.vsg.guests.Ben && r.vsg.bots['60'], JSON.stringify(r.vsg));
      ck('Ansage: „Du bist dran“', T.srTurn({ k: 'me', nm: 'Du' }) === 'Du bist dran' && T.srTurn({ k: 'guest', nm: 'Anna' }) === 'Anna ist dran');
      return out;
    }, before);
    X.forEach(([n, c, x]) => ok('E ' + n, c, x));
    ok('E keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ================= Fuzz: zufällige Tipps, Rückgängig, Reload ================= */
  {
    const { ctx, p } = await newPage();
    await demo(p);
    let games = 0, bad = [], reloads = 0;
    for (let seed = 1; seed <= 36; seed++) {
      const r = await p.evaluate(async ({ seed, MODES }) => {
        const T = window.T, R = T.mulberry32(seed * 77), ri = n => Math.floor(R() * n), bad = [];
        const m = MODES[seed % 6];
        if (!T.getG() || T.getRoute() !== 'game' || seed % 2) {
          const n = 2 + ri(4), players = Array.from({ length: n }, (_, i) => { if (!i) return { nm: 'Alex', k: 'me' }; if (R() < .4) { const c = T.calibrateBot(60, null); return { nm: 'Bot ' + i, k: 'bot', avg: 60, dq: 25, sig: c.sig, sigD: c.sigD }; } return { nm: 'Gast' + i, k: 'guest' }; });
          T.startGame(T.partyCfg(m, players, { first: ri(n), visits: 10, darts: 15 }));
        }
        for (let i = 0; i < 90; i++) {
          if (T.getRoute() !== 'game') break;
          const row = document.querySelector('.deck .dbl-row');
          let cs = Array.from((row || document.querySelector('#view')).querySelectorAll('[data-act]:not(:disabled)')).filter(e => e.offsetParent && !/g\.close|nav|help/.test(e.dataset.act));
          if (row && R() < .15) cs = Array.from(document.querySelectorAll('[data-back]'));
          const und = cs.filter(e => e.dataset.act === 'g.undo');
          if (cs.length) (und.length && R() < .1 ? und[0] : cs[ri(cs.length)]).click();
          await new Promise(q => setTimeout(q, R() < .2 ? 30 : 0));
          const txt = document.querySelector('#view').innerText;
          if (/\bNaN\b|undefined|\[object|vs\.[a-z]/i.test(txt)) bad.push(m + ': ' + txt.match(/.{0,30}(NaN|undefined|\[object|vs\.).{0,20}/i)[0]);
          const G = T.getG();
          if (G && T.isParty() && T.getRoute() === 'game') {
            const st = T.mkState(G.cfg); G.events.forEach(e => T.applyEv(st, e, G.cfg));
            if (JSON.stringify(st) !== JSON.stringify(G.st)) bad.push(m + ': Wiederabspielen weicht ab');
            if (!st.done && (st.out[st.cur] || st.cur < 0 || st.cur >= st.n)) bad.push(m + ': Zug bei Ausgeschiedenem');
            if (st.pd.some((d, i) => d !== st.logs[i].darts)) bad.push(m + ': Darts');
          }
        }
        const G = T.getG(); if (!G || T.getRoute() !== 'game' || G.st.done) return { bad };
        return { bad, ev: JSON.stringify(G.events), ask: !!G.ui.ask, st: JSON.stringify(G.st.logs[0]) };
      }, { seed, MODES });
      games++; bad.push(...r.bad);
      await p.reload(); await wait(p, 250);
      if (r.ev) {
        const a = await p.evaluate(() => { const G = T.getG(); return G ? { ev: JSON.stringify(G.events), ask: !!G.ui.ask } : null; }); reloads++;
        const extra = a && a.ev !== r.ev ? (a.ev.startsWith(r.ev.slice(0, -1)) && JSON.parse(a.ev).slice(JSON.parse(r.ev).length).every(e => e.bot)) : true;
        if (!a || !extra || (a.ev === r.ev && a.ask !== r.ask)) bad.push('Reload: ' + (a ? 'Verlauf/Abfrage anders' : 'Spiel weg') + ' (Seed ' + seed + ')');
      }
    }
    ok(`F Fuzz: ${games} Läufe, ${reloads} Reloads mitten im Spiel`, !bad.length && reloads >= 15, [...new Set(bad)].slice(0, 5).join(' | '));
    ok('F keine Fehler', !p.errs.length, [...new Set(p.errs)].slice(0, 3).join(' | '));
    await ctx.close();
  }

  /* ================= Ansichten: DE/EN × Größen × Themes ================= */
  const SIZES = [[360, 640, 'dark', 'de'], [360, 640, 'light', 'en'], [390, 844, 'light', 'de'], [390, 844, 'dark', 'en'], [768, 1024, 'dark', 'de'], [768, 1024, 'light', 'en'], [844, 390, 'light', 'de'], [844, 390, 'dark', 'en'], [667, 375, 'dark', 'de'], [1024, 768, 'light', 'en']];
  for (const [w, h, theme, lang] of SIZES) {
    const tag = `${w}x${h}-${theme}-${lang}`, mobile = Math.min(w, h) < 500;
    const { ctx, p } = await newPage({ viewport: { width: w, height: h }, colorScheme: theme, hasTouch: mobile, isMobile: mobile, locale: lang === 'en' ? 'en-GB' : 'de-DE' });
    await p.evaluate(l => { window.__l = l; }, lang);
    await demo(p, { theme, name: 'WWWWWWWWWWWWWWWWWWWW' });
    const bad = [];
    const check = async n => {
      await wait(p, 120);
      if (w < 700 || h < 500) await p.screenshot({ path: SHOT + tag + '-' + n + '.png' });
      const r = await p.evaluate(isGame => {
        const v = document.querySelector('#view'), o = [], vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
        const over = Math.max(document.documentElement.scrollWidth - innerWidth, v.scrollWidth - v.clientWidth); if (over > 0) o.push('Overflow ' + over);
        document.querySelectorAll('#view button, #layer button').forEach(e => { if (!vis(e)) return; const r = e.getBoundingClientRect(); if (r.height < 43.5 || r.width < 43.5) o.push('Touch ' + (e.dataset.act || e.className) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); });
        document.querySelectorAll('.pcard, .gm-bar, .key, .tile, .p-target, .seg button').forEach(c => { if (!vis(c)) return; const cr = c.getBoundingClientRect(); c.querySelectorAll('*').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && r.height && (r.left < cr.left - 1 || r.right > cr.right + 1)) o.push('abgeschnitten ' + c.className + ' „' + e.textContent.trim().slice(0, 14) + '“'); }); if (c.matches('.seg button, .tile') && c.scrollWidth > c.clientWidth + 1) o.push('Text zu breit „' + c.textContent.trim().slice(0, 20) + '“'); });
        if (isGame) {
          document.querySelectorAll('.deck button').forEach(e => { if (vis(e) && e.getBoundingClientRect().bottom > innerHeight + 1) o.push('Taste unter dem Rand'); });
          const z = document.querySelector('.pzone'), zr = z.getBoundingClientRect();
          Array.from(z.children).forEach(e => { if (!vis(e) || e.matches('.last-visit:empty')) return; const r = e.getBoundingClientRect(); if (r.top < zr.top - 1 || r.bottom > zr.bottom + 1) o.push('Zone ' + e.className.slice(0, 24) + ' ragt ' + Math.round(Math.max(zr.top - r.top, r.bottom - zr.bottom)) + 'px heraus'); });
        }
        return [...new Set(o)];
      }, /^game/.test(n));
      r.forEach(x => bad.push(n + ': ' + x));
    };
    const MM = 'MMMMMMMMMMMMMMMMMMMM';
    for (const id of ['doubles', 'checkout', 'score100']) { await p.evaluate(i => T.ACT.setup(i), id); await wait(p, 260); if (id === 'doubles') await p.evaluate(() => T.ACT.setOpt('mode=drill')); await check('sheet-' + id); await p.evaluate(() => T.ACT.closeSheet()); }
    await p.evaluate(() => T.ACT.setup('mp')); await wait(p, 200); await p.fill('#mpName', MM); await act(p, 'mp.add');
    for (const m of MODES) { await act(p, 'play.pick'); await act(p, 'mp.gm', m); await check('setup-' + m); }
    for (const m of MODES) for (const n of [2, 5]) {
      await p.evaluate(({ m, n, MM }) => { const c = T.calibrateBot(60, null);
        T.startGame(T.partyCfg(m, Array.from({ length: n }, (_, i) => i ? i === 3 ? { nm: 'Bot · Ø 60', k: 'bot', avg: 60, sig: c.sig, sigD: c.sigD } : { nm: MM.slice(0, 20 - i) + i, k: 'guest' } : { nm: 'WWWWWWWWWWWWWWWWWWWW', k: 'me' }), { first: 0, range: [101, 170] }));
        const D = { bobs: { k: 'hpr', h: 1 }, drill: { k: 'hit', v: 'HIT' }, atc: { k: 'hit', v: 'HIT' }, ladder: { k: 'dart', seg: 'MISS' }, random: { k: 'dart', seg: 'S20' }, score100: { k: 'visit', s: 100 } }[m];
        for (let i = 0; i < (m === 'bobs' || m === 'score100' ? 1 : 3); i++) T.dispatch(D); }, { m, n, MM });
      await check(`game-${m}-${n}`);
      if (m === 'score100' && n === 2) { await act(p, 'g.mode', 'dart'); await check('game-score100-dart'); }
      if (m === 'random' && n === 2) { await p.evaluate(() => { const G = T.getG(); const a = T.active(G.st, G.cfg).st; a.rem = 40; a.vStart = 40; T.render(); }); await p.evaluate(() => { T.dartToken('MISS'); T.dartToken('MISS'); T.dartToken('MISS'); }); await check('game-random-frage'); }
    }
    for (const m of ['bobs', 'random', 'ladder', 'score100']) {
      await p.evaluate(({ m, MM }) => { T.startGame(T.partyCfg(m, [{ nm: 'WWWWWWWWWWWWWWWWWWWW', k: 'me' }, { nm: MM, k: 'guest' }], { visits: 10, range: [2, 40], starts: Array(10).fill(40) })); let k = 0; const co = T.CHECKOUTS;
        while (!T.getG().st.done && k++ < 400) { const G = T.getG(), s = T.active(G.st, G.cfg).st; T.dispatch(m === 'bobs' ? { k: 'hpr', h: G.st.cur ? 1 : 2 } : m === 'score100' ? { k: 'visit', s: 100 } : { k: 'dart', seg: co[s.rem] ? co[s.rem].split(' ')[0] : 'MISS' }); } }, { m, MM });
      await waitRoute(p, 'result'); await check('result-' + m);
    }
    await p.evaluate(() => { T.setRoute('stats'); T.ACT.statsTab('modes'); T.ACT.statsMode('random'); }); await check('stats');
    if (lang === 'en') {
      const de = await p.evaluate(() => document.querySelector('#view').innerText);
      if (/Bilanz|Sieg|gecheckt|Remis|Niederl/.test(de)) bad.push('stats: deutscher Text');
      const l = await p.evaluate(() => [T.loc('raus · Runde 5'), T.loc('bis 124 · 3 gecheckt'), T.loc('7/10 in 21 Darts'), T.loc('D16 · 30 Darts'), T.loc('1.234 Pkt'), T.loc('Niederlage · Spieler gewinnt'), T.pn({ k: 'guest', nm: 'Spieler' }), T.srTurn({ k: 'me', nm: 'Du' })]);
      if (/raus|Runde|bis|gecheckt|Darts|Pkt|Niederlage/.test(l.join('|')) || l[6] !== 'Spieler') bad.push('Verlaufstexte: ' + l.join(' | '));
      ok(`G [${tag}] Verlaufstexte englisch`, !bad.some(x => /Verlaufstexte|deutscher/.test(x)), l.join(' | '));
    }
    ok(`G [${tag}] Ansichten ohne Overflow, Touch ≥ 44 px`, !bad.length, [...new Set(bad)].slice(0, 14).join(' | '));
    ok(`G [${tag}] keine Fehler`, !p.errs.length, [...new Set(p.errs)].join(' | '));
    await ctx.close();
  }

  await b.close();
  const fails = R.filter(r => r.startsWith('FAIL'));
  console.log(R.join('\n'));
  console.log(`\n${R.length - fails.length}/${R.length} bestanden`);
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.log(R.filter(r => r.startsWith('FAIL')).join('\n')); console.log('ABBRUCH ' + (e && e.stack || e)); process.exit(1); });

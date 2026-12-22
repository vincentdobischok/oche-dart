// QA Phase G (unabhängige Prüfung): eigene Nachrechnung der Regeln, Daten-Randfälle, Reload/Korrektur an den Kanten, Bedienung und Layout.
// Ergänzt phase_g.js, wiederholt es nicht.
const { chromium } = require('playwright');
const { out } = require('./env');
const { testHtml } = require('../qa/harness');
const DEMO = require('../qa/demo');
const R = []; const ok = (n, c, x = '') => R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' ? ' – ' + x : ''));
const SHOT = out('qa_phase_g');
const wait = (p, ms = 150) => p.waitForTimeout(ms);
const EXTRA = ['partyCfg', 'PR', 'VS_MODES', 'dispatch', 'dartToken', 'finishGame', 'replay', 'pUndo', 'undo', 'gameSnap', 'restoreGame', 'NEWS_VER', 'pn', 'loc', 'mkBotPlayer', 'PROF', 'weakestDouble', 'overallAvg', 'cleanGameCfg', 'botDqFor'];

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

  /* ================= A. Regeln: unabhängige Nachrechnung gegen die Engine ================= */
  {
    const { ctx, p } = await newPage();
    const r = await p.evaluate(() => {
      const T = window.T, rnd = T.mulberry32(4711), ri = n => Math.floor(rnd() * n), bad = [], seen = {};
      const DBL = Array.from({ length: 20 }, (_, i) => 2 * (i + 1)).concat(50), nmD = v => v === 50 ? 'BULL' : 'D' + v / 2;
      const val = s => s === 'MISS' ? 0 : s === 'BULL' ? 50 : s === '25' ? 25 : +s.slice(1) * { S: 1, D: 2, T: 3 }[s[0]];
      const isD = s => s === 'BULL' || s[0] === 'D', dblOf = x => x === 50 || (x > 1 && x <= 40 && x % 2 === 0);
      const best = (ix, ...f) => { for (const g of f) { const m = Math.max(...ix.map(g)); ix = ix.filter(i => g(i) === m); } return ix; };
      const game = (mode, n, P, first) => { const c = T.partyCfg(mode, Array.from({ length: n }, (_, i) => i ? { nm: 'G' + i, k: 'guest' } : { nm: 'Ich', k: 'me' }), { first, ...P });
        const st = T.mkState(c); return { c, st, ev: (pi, e) => { if (st.done) throw Error('zu früh fertig'); if (st.cur !== pi) throw Error('falscher Spieler ' + st.cur + ' statt ' + pi); T.applyEv(st, e, c); } }; };
      const SEGS = ['MISS', '25', 'BULL'].concat(...Array.from({ length: 20 }, (_, i) => ['S' + (i + 1), 'D' + (i + 1), 'T' + (i + 1)]));
      const run = {
        bobs(n, f, ord, lvl) {
          const g = game('bobs', n, {}, f), sc = Array(n).fill(27), alive = new Set(ord); let W = null;
          for (let r = 0; r < 21 && !W; r++) {
            const start = [...alive];
            for (const i of ord) if (alive.has(i)) { const h = rnd() < lvl ? 0 : 1 + ri(2); g.ev(i, { k: 'hpr', h }); sc[i] += h ? h * DBL[r] : -DBL[r]; if (sc[i] <= 0) alive.delete(i); }
            if (!alive.size) W = start; else if (alive.size === 1) W = [...alive]; else if (r === 20) W = best([...alive], i => sc[i]);
          }
          return [g, W];
        },
        drill(n, f, ord) {
          const darts = [15, 30, 60][ri(3)], g = game('drill', n, { target: 'D8', darts }, f), h = Array(n).fill(0);
          for (let v = 0; v < darts / 3; v++) for (const i of ord) for (let d = 0; d < 3; d++) { const x = rnd() < .3; g.ev(i, { k: 'hit', v: x ? 'HIT' : 'MISS' }); if (x) h[i]++; }
          return [g, best(ord, i => h[i])];
        },
        atc(n, f, ord) {
          const g = game('atc', n, {}, f), pr = Array(n).fill(0), d = Array(n).fill(0); let fin = [];
          while (!fin.length) for (const i of ord) for (let k = 0; k < 3 && pr[i] < 21; k++) { const x = rnd() < .8; g.ev(i, { k: 'hit', v: x ? 'HIT' : 'MISS' }); d[i]++; if (x && ++pr[i] === 21) fin.push(i); }
          return [g, best(fin, i => -d[i])];
        },
        score100(n, f, ord) {
          const g = game('score100', n, { target: '20', visits: 10 }, f), s = Array(n).fill(0);
          for (let v = 0; v < 10; v++) for (const i of ord) if (rnd() < .5) { const x = [0, 26, 60][ri(3)]; g.ev(i, { k: 'visit', s: x }); s[i] += x; } else for (let k = 0; k < 3; k++) { const x = ['S20', 'S20', 'MISS'][ri(3)]; g.ev(i, { k: 'dart', seg: x }); s[i] += val(x); }
          return [g, best(ord, i => s[i])];
        },
        co(mode, n, f, ord, lvl) {
          const lad = mode === 'ladder', max = lad ? 9 : 6, starts = Array.from({ length: 10 }, () => [2, 4, 8, 32, 36, 40][ri(6)]);
          const g = game(mode, n, lad ? {} : { range: [2, 40], starts }, f), tg = Array(n).fill(121), res = ord.map(() => []), dbl = Array(n).fill(0);
          for (let r = 0; r < 10; r++) {
            const s = ord.map(() => null); ord.forEach(i => { s[i] = { rem: lad ? tg[i] : starts[r], u: 0, over: false }; });
            while (s.some(x => !x.over)) for (const i of ord) { const x = s[i]; if (x.over) continue; const v0 = x.rem; let k = 0, att = 0, hit = 0;
              for (; k < 3; ) { const pro = T.CHECKOUTS[x.rem], seg = pro && rnd() < lvl ? pro.split(' ')[0] : SEGS[ri(SEGS.length)], nr = x.rem - val(seg); k++;
                const on = dblOf(x.rem), end = nr === 0 && isD(seg) ? 'co' : nr < 2 ? 'b' : k === 3 ? 'v' : ''; if (on && end !== 'co') att++; if (end === 'co') hit = 1;
                const dd = end && att ? ri(att + 1) : null; g.ev(i, { k: 'dart', seg, ...(dd != null ? { dd } : {}) });
                if (end) { dbl[i] += hit + (dd || 0); x.u += end === 'b' ? 3 : k; if (end === 'co') { x.over = true; res[i].push([v0 && (lad ? tg[i] : starts[r]), x.u]); } else { x.rem = end === 'b' ? v0 : nr; if (x.u >= max) x.over = true; } if (lad && x.over) tg[i] = end === 'co' ? tg[i] + 1 : Math.max(121, tg[i] - 1); break; }
                x.rem = nr; } }
          }
          ord.forEach(i => { if (g.st.logs[i].dbl.length !== dbl[i]) bad.push(mode + ' Doppelversuche ' + g.st.logs[i].dbl.length + '≠' + dbl[i]); });
          const cnt = i => res[i].length;
          return [g, lad ? best(ord, i => Math.max(0, ...res[i].map(x => x[0])), cnt) : best(ord, cnt, i => -res[i].reduce((a, x) => a + x[1], 0))];
        }
      };
      for (let k = 0; k < 2400; k++) {
        const mode = T.VS_MODES[k % 6], n = 2 + ri(7), f = ri(n), ord = Array.from({ length: n }, (_, i) => (f + i) % n), lvl = [.2, .5, .9][ri(3)];
        try {
          const [g, W] = mode === 'ladder' || mode === 'random' ? run.co(mode, n, f, ord, lvl) : run[mode](n, f, ord, lvl);
          const a = g.st.done ? g.st.win.slice().sort().join() : 'offen', e = W.slice().sort().join();
          if (a !== e) bad.push(`${mode} n=${n} first=${f}: ${a} statt ${e}`);
          const s = seen[mode] || (seen[mode] = { n: 0, remis: 0, last: 0 }); s.n++; if (W.length > 1) s.remis++; if (W.length === 1 && W[0] === ord[n - 1]) s.last++;
        } catch (e) { bad.push(`${mode} n=${n}: ${e.message}`); }
      }
      return { bad: [...new Set(bad)], seen };
    });
    ok('A 2400 Zufallspartien (2–8 Spieler): Reihenfolge, Ende, Sieger und Doppelversuche wie unabhängig nachgerechnet', !r.bad.length, r.bad.slice(0, 6).join(' | ') || JSON.stringify(r.seen));
    ok('A Unentschieden und Sieg des letzten Werfers kamen in jedem Spiel vor', Object.keys(r.seen).length === 6 && Object.values(r.seen).every(x => x.remis && x.last));
    await ctx.close();
  }

  const act = async (p, a, arg) => { await p.locator((arg != null ? `[data-act="${a}"][data-arg="${arg}"]` : `[data-act="${a}"]`) + ':not(.scrim):visible').first().click({ timeout: 6000 }); await wait(p, 110); };
  const route = p => p.evaluate(() => T.getRoute());
  const waitFor = async (p, fn, arg, ms = 15000) => { try { await p.waitForFunction(fn, arg, { timeout: ms, polling: 40 }); return true; } catch (e) { return false; } };
  const demo = async (p, o = {}) => { await p.evaluate(DEMO, o); await p.reload(); await wait(p, 450); };
  const KIM = 'oche.v1.p.kimm';
  const kim = p => p.evaluate(k => { const r = localStorage.getItem(k); try { return r && T.migrate(JSON.parse(r)); } catch (e) { return r; } }, KIM);
  // Spiel starten: Spieler-Kürzel me | g:Name | kim | bot:Ø
  const start = (p, mode, who, P = {}) => p.evaluate(({ mode, who, P }) => {
    T.startGame(T.partyCfg(mode, who.map(w => { if (w === 'me') return { nm: 'Alex', k: 'me' }; if (w === 'kim') return { nm: 'Kim', k: 'prof', pid: 'kimm' };
      const k = w[0], v = w.slice(w.indexOf(':') + 1); if (k === 'g') return { nm: v, k: 'guest' }; const c = T.calibrateBot(+v, null); return { nm: 'Bot · Ø ' + v, k: 'bot', avg: +v, dq: 20, sig: c.sig, sigD: c.sigD }; }), { first: 0, ...P }));
  }, { mode, who, P });
  const send = (p, ...evs) => p.evaluate(evs => evs.forEach(e => T.dispatch(e)), evs);
  const H = (...h) => h.map(x => ({ k: 'hpr', h: x })), V = (...s) => s.map(x => ({ k: 'visit', s: x })), HM = s => [...s].map(x => ({ k: 'hit', v: x === 'x' ? 'HIT' : 'MISS' }));

  /* ================= B. Profile als Mitspieler: genau einmal, auch über Undo, Korrektur, Revanche, Reload ================= */
  {
    const { ctx, p } = await newPage();
    await p.evaluate(DEMO, { days: 8, skipToday: true });
    await p.evaluate(k => { localStorage.setItem('oche.profiles', JSON.stringify({ cur: 'main', list: [{ id: 'main', nm: '', c: 1, ts: 1 }, { id: 'kimm', nm: 'Kim', c: 3, ts: 2 }] })); }, KIM);
    await p.reload(); await wait(p, 450);
    const has = await p.evaluate(() => T.PROF.list.some(x => x.id === 'kimm')); if (!has) throw new Error('Profil Kim fehlt');
    const fresh = await p.evaluate(() => { const s = T.freshState(); s.profile.name = 'Kim'; s.profile.ob = 1; return JSON.stringify(s); });
    await p.evaluate(([k, s]) => localStorage.setItem(k, s), [KIM, fresh]);
    const me0 = await p.evaluate(() => ({ n: T.getS().sessions.length, xp: T.getS().profile.xp, dq: T.dblPct(T.periodSm('all')) }));
    // Ich 100/60, Kim 140/60, Gast 180/180 über 10 Aufnahmen; Gast gewinnt
    const rounds = 9; await start(p, 'score100', ['me', 'kim', 'g:Zoe'], { visits: 10 });
    for (let i = 0; i < rounds; i++) await send(p, ...V(100, 140, 180));
    await p.evaluate(() => { T.undo(); T.undo(); }); await send(p, ...V(140, 180), ...V(60, 60, 180));
    ok('B Reload im Ergebnis-Übergang (letzter Wurf gefallen, Ergebnis noch nicht da)', await p.evaluate(() => T.getG().st.done && T.getRoute() === 'game'));
    await p.reload(); await waitFor(p, () => T.getRoute() === 'result');
    let k = await kim(p), s = await p.evaluate(() => T.getS()), l = s.sessions[s.sessions.length - 1];
    ok('B … genau ein Eintrag je Person mit den eigenen Würfen', s.sessions.length === me0.n + 1 && l.sm.d === 30 && l.sm.p === 960 && l.sm.hv === 100 && l.sm.h180 === 0 && k.sessions.length === 1 && k.sessions[0].sm.d === 30 && k.sessions[0].sm.p === 1320 && k.sessions[0].sm.hv === 140 && k.profile.xp === 30, JSON.stringify([s.sessions.length - me0.n, l.sm.p, k.sessions.length, k.profile.xp]));
    ok('B 180 des Gasts in keiner Statistik und keinem Rekord', !k.records.most180 && k.records.highVisit.v === 140 && !k.sessions[0].sm.h180 && !(s.records.most180 && s.records.most180.ts >= l.ts - 5000));
    await p.reload(); await wait(p, 500);
    k = await kim(p); s = await p.evaluate(() => T.getS());
    ok('B Reload am Ergebnis: nichts doppelt', k.sessions.length === 1 && s.sessions.length === me0.n + 1 && s.vsg.guests.Zoe.m.score100.join() === '0,1,0' && !(await p.evaluate(() => T.getG())));
    // kaputter Profil-Stand: Partie nicht verlieren, Rohdaten sichern, Korrektur zweimal
    await p.evaluate(k => localStorage.setItem(k, '{kaputt'), KIM);
    await start(p, 'drill', ['me', 'kim'], { target: 'D8', darts: 15 });
    await send(p, ...HM('xoo'.repeat(2).repeat(4)), ...HM('xooxx'), ...HM('x'));
    await waitFor(p, () => T.getRoute() === 'result');
    k = await kim(p);
    ok('B korruptes Mitspieler-Profil: Partie landet, Rohdaten gesichert', k.sessions && k.sessions.length === 1 && k.sessions[0].sm.dbl.D8.join() === '15,7' && await p.evaluate(k => localStorage.getItem(k + '.corrupt'), KIM) === '{kaputt', JSON.stringify(k.sessions && k.sessions.map(x => x.sm.dbl)));
    for (let i = 0; i < 2; i++) { await act(p, 'res.fix'); await send(p, ...HM(i ? 'x' : 'o')); await waitFor(p, () => T.getRoute() === 'result'); }
    k = await kim(p); s = await p.evaluate(() => T.getS());
    ok('B zweimal korrigiert: je ein Eintrag, letzter Stand gilt', k.sessions && k.sessions.length === 1 && s.sessions.filter(x => x.mode === 'drill' && x.pg).length === 1, JSON.stringify(k.sessions && k.sessions.length));
    await act(p, 'p.again'); const who = await p.evaluate(() => T.getG().st.cur);
    ok('B Revanche: Kim wirft an', who === 1);
    await send(p, ...HM('ooo'.repeat(10))); await waitFor(p, () => T.getRoute() === 'result');
    k = await kim(p); s = await p.evaluate(() => T.getS());
    ok('B Revanche: zweiter Eintrag, Unentschieden ohne Sieg-XP', k.sessions.length === 2 && s.sessions.filter(x => x.mode === 'drill' && x.pg).length === 2 && k.sessions[1].res.passed === null && k.profile.xp === 15 + 15 + 25 * (k.sessions[0].res.passed ? 1 : 0), k.profile.xp + ' ' + k.sessions[0].res.passed);
    // Abbruch: Kim bekommt nichts Halbes als Ergebnis
    const rec0 = JSON.stringify(s.records);
    await start(p, 'bobs', ['me', 'kim']); await send(p, ...H(3, 3, 3, 3, 3)); await p.evaluate(() => T.finishGame(true)); await wait(p);
    s = await p.evaluate(() => T.getS()); l = s.sessions[s.sessions.length - 1]; k = await kim(p);
    ok('B Abbruch: kein Rekord, kein Ergebnis, keine Bilanz', l.res.ab === 1 && l.res.value === null && !s.records.bobs27 && JSON.stringify(s.records) === rec0 && !k.records.bobs27, l.res.label);
    // Kim ist aktives Profil, ich (Hauptprofil) spiele als Mitspieler
    await p.evaluate(() => { const o = JSON.parse(localStorage.getItem('oche.profiles')); o.cur = 'kimm'; localStorage.setItem('oche.profiles', JSON.stringify(o)); }); await p.reload(); await wait(p, 450);
    await p.evaluate(() => T.startGame(T.partyCfg('atc', [{ nm: 'Kim', k: 'me' }, { nm: 'Alex', k: 'prof', pid: 'main' }], { first: 0 })));
    await p.evaluate(() => { let n = 0; while (!T.getG().st.done && n++ < 200) T.dispatch({ k: 'hit', v: T.getG().st.cur ? 'HIT' : 'MISS' }); }); await waitFor(p, () => T.getRoute() === 'result');
    const mn = await p.evaluate(() => T.migrate(JSON.parse(localStorage.getItem('oche.v1'))));
    const ml = mn.sessions[mn.sessions.length - 1], kk = await p.evaluate(() => T.getS());
    ok('B Hauptprofil als Mitspieler: eigener Rekord (21 Darts), Kims Niederlage bei Kim', ml.mode === 'atc' && ml.res.passed === true && ml.res.value === 21 && mn.records.atcDarts.v === 21 && !kk.records.atcDarts && kk.sessions[kk.sessions.length - 1].res.passed === false && kk.sessions[kk.sessions.length - 1].sm.d === 21, JSON.stringify([ml.res, kk.sessions[kk.sessions.length - 1].res]));
    ok('B keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ================= C. Bots und Kanten: Undo im Bot-Zug, Korrektur nach Bot-Schluss, Doppel-Frage, Gastname __proto__ ================= */
  {
    const { ctx, p } = await newPage({}, 25);
    await demo(p, { days: 8, skipToday: true });
    // Bot wirft an, ich bin letzter Werfer → meine letzte Eingabe beendet das Spiel
    for (const m of ['bobs', 'drill', 'atc', 'ladder', 'random', 'score100']) {
      const n0 = await p.evaluate(() => T.getS().sessions.length);
      await start(p, m, ['me', 'bot:40', 'bot:90'], { first: 1, darts: 15, visits: 10, range: [2, 40] });
      let steps = 0, undone = 0;
      while (steps++ < 260) {
        if (!await waitFor(p, () => T.getRoute() === 'result' || (T.getG() && !T.getG().ui.hold && (T.getG().st.done || T.getG().cfg.players[T.getG().st.cur].k === 'me')))) break;
        if (await p.evaluate(() => T.getRoute() === 'result' || (T.getG() && T.getG().st.done))) { await waitFor(p, () => T.getRoute() === 'result'); break; }
        await p.evaluate(m => { const G = T.getG(); if (!G || G.st.done) return; const a = T.active(G.st, G.cfg).st;
          if (m === 'bobs') T.dispatch({ k: 'hpr', h: 1 }); else if (m === 'drill' || m === 'atc') T.dispatch({ k: 'hit', v: 'HIT' }); else if (m === 'score100') T.dispatch({ k: 'visit', s: 60 });
          else T.dispatch({ k: 'dart', seg: 'MISS', dd: 0 }); }, m);
        if (steps === 4 || steps === 9) { await wait(p, 60); const before = await p.evaluate(() => T.getG() ? T.getG().events.filter(e => !e.bot).length : 0); await p.evaluate(() => { if (T.getG()) T.undo(); }); undone += await p.evaluate(b => T.getG() && T.getG().events.filter(e => !e.bot).length === b - 1 ? 1 : 0, before); }
        if (steps === 6) { await p.reload(); await wait(p, 300); }
        await p.evaluate(() => { window.__ocheBotDelay = 1; });
      }
      const s = await p.evaluate(() => T.getS()), l = s.sessions[s.sessions.length - 1];
      const R1 = await p.evaluate(() => { const R = T.getRES(); return R && { own: R.st.logs[0].darts, me: R.st.pd[0], ev: R.game.events.filter(e => !e.bot).length }; });
      ok(`C ${m}: ganze Partie gegen zwei Bots mit Undo und Reload, genau ein Eintrag mit eigenen Darts`, await route(p) === 'result' && s.sessions.length === n0 + 1 && l.sm.d === R1.own && R1.own === R1.me && undone === 2, JSON.stringify([s.sessions.length - n0, l.sm.d, R1, undone, steps]));
      await act(p, 'res.fix'); const f = await p.evaluate(() => { const G = T.getG(); return { cur: G.st.cur, done: G.st.done, ev: G.events.filter(e => !e.bot).length }; });
      ok(`C ${m}: Korrektur nimmt genau meine letzte Eingabe zurück`, f.cur === 0 && !f.done && f.ev === R1.ev - 1, JSON.stringify([f, R1]));
      await p.evaluate(() => { T.finishGame(true); }); await wait(p, 60);
      ok(`C ${m}: Korrektur, dann Abbruch: nur noch der abgebrochene Eintrag`, await p.evaluate(n => T.getS().sessions.length === n + 1 && T.getS().sessions[n].res.ab === 1, n0));
      await p.evaluate(() => { window.__ocheBotDelay = 25; });
    }
    // Doppel-Frage als letzter Dart vor dem Bot; Rest 40, bewusst S20 → kein Doppelversuch
    await p.evaluate(() => { T.getS().profile.settings.dblMode = 'exact'; });
    await start(p, 'random', ['me', 'bot:60'], { range: [2, 40] }); await p.evaluate(() => { const G = T.getG(); G.cfg.params.starts = Array(10).fill(40); T.replay(); T.render(); });
    await p.evaluate(async () => { await T.dartToken('S20'); await T.dartToken('MISS'); T.dartToken('S4'); }); await wait(p);
    ok('C Doppel-Frage offen: der Bot wirft noch nicht', await p.evaluate(() => !!T.getG().ui.ask && T.getG().st.cur === 0 && !T.getG().events.some(e => e.bot)));
    await p.reload(); await wait(p, 400);
    ok('C Doppel-Frage nach Reload wieder da, Bot wartet', await p.evaluate(() => !!T.getG().ui.ask && !T.getG().events.some(e => e.bot)));
    await act(p, 'g.dd', '2');
    const lg = await p.evaluate(() => T.getG().st.logs[0].dbl);
    ok('C S20 bei Rest 40 zählt nicht als Doppelversuch', lg.length === 2 && lg.every(d => !d[1]), JSON.stringify(lg));
    await p.evaluate(() => T.finishGame(true));
    // Gastname __proto__: Bilanz, Export/Import, Merge
    await p.evaluate(() => T.setS(T.migrate(T.getS())));
    await start(p, 'drill', ['me', 'g:__proto__'], { target: 'D8', darts: 15 }); await send(p, ...HM('xxxooo'.repeat(5))); await waitFor(p, () => T.getRoute() === 'result');
    const pr = await p.evaluate(() => { const S = T.getS(), j = JSON.parse(JSON.stringify(S)), m = T.migrate(j), g = T.mergeStates(m, T.freshState()); const f = s => Object.keys(s.vsg.guests).includes('__proto__') && s.vsg.guests['__proto__'].m.drill.join(); return [f(S), f(m), f(g), ({}).m === undefined, /__proto__/.test(document.querySelector('#view').innerText)]; });
    ok('C Gast „__proto__“: Bilanz übersteht Export/Import und Merge', pr.join() === '1,0,0,1,0,0,1,0,0,true,true', pr.join(' '));
    ok('C keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ================= D. Layout: 2, 4, 8 Spieler – wer wirft, Stand, Ziel/Rest, Pro-Weg und Eingabe sichtbar und unverdeckt ================= */
  const LN = ['Maximiliane-Charlott', 'Bartholomäus Krüger', 'Anna', 'WWWWWWWWWWWWWWWWWWWW', 'Jo', 'Friedrich-Wilhelm II', 'Zoe', 'Konstantin Oberhuber'];
  await Promise.all([[360, 640, 'dark', 'de'], [390, 844, 'light', 'en'], [667, 375, 'light', 'de'], [768, 1024, 'dark', 'en']].map(async ([w, h, theme, lang]) => {
    const tag = `${w}x${h}-${theme}-${lang}`, small = Math.min(w, h) < 500, bad = [];
    const { ctx, p } = await newPage({ viewport: { width: w, height: h }, colorScheme: theme, hasTouch: small, isMobile: small, locale: lang === 'en' ? 'en-GB' : 'de-DE' }, 60000);
    await demo(p, { days: 8, skipToday: true, theme, name: LN[0] });
    const look = async (n, need) => {
      await wait(p, 330); await p.screenshot({ path: SHOT + tag + '-' + n + '.png' });
      (await p.evaluate(need => {
        const o = [], s0 = e => e.matches('.now-throw b') && !e.getClientRects().length, hit = (e, l) => { const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; if (s0(e)) return; if (r.width < 2 || r.top < -1 || r.left < -1 || r.bottom > innerHeight + 1 || r.right > innerWidth + 1) { o.push(l + ' außerhalb ' + [r.left, r.top, r.right, r.bottom].map(Math.round)); return; } const t = document.elementFromPoint(x, y); if (!t || !(e.contains(t) || t.contains(e))) o.push(l + ' verdeckt von ' + (t && t.className)); };
        for (const s of ['.pcard.on .pn', '.pcard.on .pr', '.now-throw b', ...need]) { const e = document.querySelectorAll(s); if (!e.length) o.push(s + ' fehlt'); e.forEach(x => hit(x, s)); }
        document.querySelectorAll('.deck button').forEach(e => hit(e, 'Taste ' + (e.dataset.act || '') + ' ' + (e.dataset.arg || '')));
        const z = document.querySelector('.pzone'), k = z && Array.from(z.children).filter(e => e.getBoundingClientRect().height > 0 && getComputedStyle(e).position !== 'absolute'); 
        if (k) for (let i = 1; i < k.length; i++) { const a = k[i - 1].getBoundingClientRect(), b = k[i].getBoundingClientRect(); if (a.bottom > b.top + 1.5 && a.right > b.left + 1.5 && b.right > a.left + 1.5) o.push(k[i - 1].className + ' überlappt ' + k[i].className); }
        document.querySelectorAll('.co-chips, .co-chips *').forEach(e => { if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible') o.push('Pro-Weg abgeschnitten'); });
        return o;
      }, need)).forEach(x => bad.push(n + ': ' + x));
    };
    for (const n of [2, 4, 8]) {
      const who = ['me', ...LN.slice(1, n).map((x, i) => i === 2 ? 'bot:60' : 'g:' + x)];
      await start(p, 'bobs', who); await send(p, ...H(1, 2)); await look('bobs-' + n, ['.p-target b', '.last-visit']);
      await start(p, 'drill', who, { target: 'BULL', darts: 60 }); await send(p, ...HM('xoxx')); await look('drill-' + n, ['.p-target b', '.last-visit']);
      await start(p, 'atc', who); await send(p, ...HM('xoxxx')); await look('atc-' + n, ['.p-target b']);
      await start(p, 'ladder', who); await p.evaluate(async () => { for (const x of ['T20', 'S1', 'S1', 'T20']) await T.dartToken(x); }); await look('ladder-' + n, ['.rest-n', '.co-chips']);
      await start(p, 'random', who, { range: [101, 170] }); await p.evaluate(() => { T.getG().cfg.params.starts = Array(10).fill(170); T.replay(); T.render(); }); await look('random-' + n, ['.rest-n', '.co-chips']);
      await p.evaluate(() => { T.getG().cfg.params.starts = Array(10).fill(40); T.replay(); T.render(); }); await p.evaluate(async () => { await T.dartToken('S20'); await T.dartToken('MISS'); T.dartToken('S4'); }); await look('frage-' + n, ['.dbl-row', '.rest-n']);
      await p.evaluate(() => T.undo());
      await start(p, 'score100', who); await send(p, ...V(180)); await p.evaluate(() => document.querySelectorAll('.moment, #moment').forEach(e => e.remove())); await look('score-' + n, ['.vs-sc']);
      if (n > 2) { await start(p, 'random', who, { first: 3, range: [2, 40] }); await look('bot-' + n, ['.mini-board']); }
    }
    ok(`D [${tag}] 2/4/8 Spieler: Werfer, Stand, Ziel, Pro-Weg und Tasten sichtbar, nichts verdeckt`, !bad.length, [...new Set(bad)].slice(0, 14).join(' | '));
    ok(`D [${tag}] keine Fehler`, !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }));

  /* ================= E. Bedienung: Setup → Spiel, „Auf meinem Level“ ohne Daten, keine Altlasten, Abbruch-Dialog, Einzahl ================= */
  {
    const { ctx, p } = await newPage({ viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true }, 60000);
    await p.evaluate(() => { const s = T.freshState(); s.profile.name = 'Neu'; s.profile.ob = 1; s.profile.news = T.NEWS_VER; localStorage.setItem('oche.v1', JSON.stringify(s)); }); await p.reload(); await wait(p, 400);
    const cfg = () => p.evaluate(() => T.getG().cfg);
    const setup = async (id, ...o) => { await p.evaluate(i => T.ACT.setup(i), id); await wait(p, 250); for (const x of o) await act(p, 'setOpt', x); await act(p, 'setupGo'); };
    await setup('doubles', 'mode=drill', 'target=D3', 'darts=60', 'vs=bot');
    await act(p, 'mp.botSheet'); await wait(p, 250); await act(p, 'mp.myLevel'); await act(p, 'mp.botOk'); await wait(p, 250);
    ok('E Startleiste auf 360×640 deckt den Inhalt darunter ab', await p.evaluate(() => { const f = document.querySelector('.play-foot'), s = f.querySelector('.pf-sum'); return s.getBoundingClientRect().top - f.getBoundingClientRect().top >= 16; }));
    await act(p, 'mp.start'); let c = await cfg();
    ok('E Bot „auf meinem Level“ ohne eigene Daten: spielbarer Standard', c.type === 'party' && c.mode === 'drill' && c.params.target === 'D3' && c.params.darts === 60 && c.players[1].my && c.players[1].avg === 40 && c.players[1].sig > 0 && c.players[1].sigD > 0, JSON.stringify(c.players[1]));
    await p.evaluate(() => { const G = T.getG(); G.st.cur = 0; }); await p.evaluate(() => { T.replay(); T.render(); });
    await p.evaluate(() => T.finishGame(true)); await wait(p);
    ok('E Abbruch ohne Wurf: kein Eintrag', await p.evaluate(() => T.getS().sessions.length === 0));
    // danach wieder solo: Voreinstellung allein, eigene Optionen
    await setup('doubles', 'mode=drill', 'target=D7', 'darts=15'); c = await cfg();
    ok('E danach allein: Solo-Spiel mit den neuen Optionen', c.type === 'double_hits' && !c.players && c.params.target === 'D7' && c.params.darts === 15, JSON.stringify(c.params));
    await p.evaluate(() => T.finishGame(true));
    await setup('checkout', 'mode=random', 'range=101-170', 'vs=mp'); await p.fill('#mpName', 'Anna'); await act(p, 'mp.add'); await act(p, 'mp.start'); c = await cfg();
    ok('E Bereich kommt an, zehn gleiche Zahlen für alle', c.params.range.join() === '101,170' && c.params.starts.length === 10 && c.params.starts.every(v => v >= 101 && v <= 170) && c.players.map(x => x.nm).join() === 'Neu,Anna');
    // Doppel-Frage offen und Schließen-Dialog: Weiterspielen verliert nichts
    await start(p, 'random', ['me', 'g:Anna'], { range: [2, 40] }); await p.evaluate(() => { T.getG().cfg.params.starts = Array(10).fill(40); T.replay(); T.render(); });
    await p.evaluate(async () => { await T.dartToken('MISS'); await T.dartToken('MISS'); T.dartToken('MISS'); }); await act(p, 'g.close'); await wait(p, 200);
    const btn = await p.locator('#layer .dlg button').allInnerTexts(); await p.locator('#layer .dlg button', { hasText: /weiter/i }).first().click(); await wait(p, 200);
    ok('E Schließen → Weiterspielen: Doppel-Frage noch offen', await p.evaluate(() => !!T.getG() && !!T.getG().ui.ask && T.getG().events.length === 2), btn.join(' / '));
    await start(p, 'drill', ['me', 'g:Anna'], { target: 'D8', darts: 15 }); await send(p, ...HM('x'));
    const one = await p.locator('.pcard.on .pm').innerText(); await start(p, 'atc', ['me', 'g:Anna']); await send(p, ...HM('x')); const two = await p.locator('.pcard.on .pm').innerText();
    ok('E Einzahl: „1 Dart“', one === '1 Dart' && two === '1/21 · 1 Dart', one + ' | ' + two);
    ok('E keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  await b.close();
  const fails = R.filter(r => r.startsWith('FAIL'));
  console.log(R.join('\n'));
  console.log(`\n${R.length - fails.length}/${R.length} bestanden`);
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.log(R.join('\n')); console.log('ABBRUCH ' + (e && e.stack || e)); process.exit(1); });

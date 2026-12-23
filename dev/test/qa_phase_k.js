// QA Phase K (unabhängige Prüfung, ergänzt phase_k.js): Texte nachgerechnet (Übung = Text = Tasten, DE = EN), Zeichnungen geometrisch geprüft,
// Doppel-Tipp und Blätterposition, Neuladen, XP ohne Schlupfloch, Zurücksetzen/Import, Abmelden, fremde/alte App-Version, PWA offline, Tastatur.
const { chromium } = require('playwright');
const { spawnSync } = require('child_process');
const fs = require('fs'), path = require('path');
const { DEV, REPO, out, serveDir, serve } = require('./env');
const { testHtml } = require('../qa/harness');
const { mock } = require('./mock_supabase');
const R = []; const ok = (n, c, x = '') => { R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' && x != null ? ' – ' + x : '')); if (process.env.V) console.log(R[R.length - 1]); };
const SHOT = out('qa_phase_k'), wait = (p, ms = 150) => p.waitForTimeout(ms), js = JSON.stringify;
const EXTRA = ['LESSONS', 'LESSON_IDS', 'FAULTS', 'schFig', 'schOpen', 'schDepth', 'cleanTech', 'mergeTech', 'mergeFirst', 'merge3', 'migrate', 'dispatch', 'undo', 'finishGame', 'go', 'closeLayer', 'bkDepth', 'BK', 'chooseLang', 'I18N', 'BOARD', 'CHECKOUTS',
  'loc', 'importText', 'resetAll', 'acDirty', 'gameDetailHtml', 'streakInfo', 'dayKey'];

(async () => {
  const M = await mock(), b = await chromium.launch(), cfg = path.join(SHOT, 'cfg.json'), PWA = path.join(SHOT, 'pwa-src.html');
  fs.writeFileSync(cfg, js({ url: M.url, key: M.key }));
  const r0 = spawnSync('python3', [path.join(DEV, 'tools/build.py'), '--out', path.join(SHOT, 'artifact.html')], { env: { ...process.env, OCHE_ACCT_CONFIG: cfg }, encoding: 'utf8' });
  ok('Build', r0.status === 0, r0.stderr.trim().slice(0, 200));
  const URL_A = await testHtml(EXTRA), URL_P = await testHtml(EXTRA, PWA);
  const dev = async (o = {}) => {
    const ctx = await b.newContext({ locale: o.locale || 'de-DE', viewport: o.vp || { width: 390, height: 844 }, colorScheme: 'dark', reducedMotion: o.motion || 'reduce' }), p = await ctx.newPage();
    p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('dialog', d => { p.errs.push('Dialog'); d.dismiss(); });
    await p.goto(o.url || URL_A); await wait(p, 250);
    await p.evaluate(x => { const s = T.freshState(); s.profile.ob = 1; s.profile.lvl = 'beg'; s.profile.wk = '2999-01-01'; if (x) s.profile.tech = x; localStorage.setItem('oche.v1', JSON.stringify(s)); }, o.tech || null);
    await p.reload(); await wait(p, 350); return p;
  };
  const sel = (a, arg) => `[data-act="${a}"]${arg != null ? `[data-arg="${arg}"]` : ''}:not(.scrim):visible`;
  const cl = async (p, a, arg) => { await p.locator(sel(a, arg)).first().click({ timeout: 6000 }); await wait(p, 330); };
  const nav = async (p, r) => { await p.locator(`#nav [data-arg="${r}"]`).click(); await wait(p, 330); };
  const h1 = p => p.evaluate(() => (document.querySelector('#view h1') || {}).textContent), route = p => p.evaluate(() => T.getRoute());

  /* ================= 1. Texte: gerechnet statt gelesen ================= */
  {
    const p = await dev(), x = await p.evaluate(() => {
      const bad = [], D = T.I18N.de, E = T.I18N.en, ks = o => Object.keys(o).filter(k => /^(sch|sf|help\.school|news\.school)/.test(k)), nums = s => (s.replace(/\(\d+ ft[^)]*\)/g, '').match(/\d+(?:[.,]\d+)?/g) || []).map(n => n.replace(',', '.')).sort().join();
      if (ks(D).sort().join() !== ks(E).sort().join()) bad.push('Schlüssel verschieden');
      const vars = s => (s.match(/\{\w+\}/g) || []).sort().join();
      for (const k of ks(D)) { if (nums(D[k]) !== nums(E[k]) && k !== 'sch.stance.s') bad.push(`${k}: Zahlen ${nums(D[k])} / ${nums(E[k])}`); if (vars(D[k]) !== vars(E[k])) bad.push(k + ': Platzhalter'); if (D[k] === E[k] && D[k].length > 12) bad.push(k + ': nicht übersetzt'); if (/ {2}|[<>]/.test(D[k] + E[k])) bad.push(k + ': Zeichen'); }
      // Übungstext = Aufbau der Übung
      const N = { D16: ['Doppel 16', 'double 16'], BULL: ['Bull', 'bull'] };
      for (const l of T.LESSONS) for (const [L, o] of [['de', D], ['en', E]]) {
        const s = o['sch.' + l.id + '.x'], tot = l.ex.reduce((a, e) => a + e[1], 0);
        if (+(/^\d+/.exec(s) || [])[0] !== tot) bad.push(`${l.id} ${L}: Text ${s.slice(0, 12)} statt ${tot}`);
        if (l.ex.length > 1 && !new RegExp((L === 'de' ? 'je ' : '') + l.ex[0][1] + (L === 'en' ? ' each' : '') + '\\b').test(s)) bad.push(`${l.id} ${L}: je Ziel`);
        for (const [d] of l.ex) if (!(N[d] ? s.includes(N[d][L === 'de' ? 0 : 1]) : new RegExp('\\b' + d.replace('D', '') + '\\b').test(s))) bad.push(`${l.id} ${L}: Ziel ${d} fehlt`);
      }
      // Punkte, Halbieren, Lage auf der Scheibe
      const ang = n => T.BOARD.order.indexOf(n) * 18, S = D['sch.switch.p2'], P = D['sch.double.p3'];
      if (!S.includes(String(19 * 3)) || !S.includes(String(18 * 3)) || !(ang(19) > 180 && ang(19) < 270) || !(ang(18) > 0 && ang(18) < 90)) bad.push('19/18');
      if (32 - 16 !== 16 || 16 / 2 !== 8 || !/bleibt 16, also Doppel 8/.test(P) || !/4, 2 und 1/.test(P)) bad.push('Halbieren');
      if (Math.hypot(1.73, 2.37).toFixed(2) !== '2.93') bad.push('Diagonale');
      const cm = (ft, i) => (ft * 12 + i) * 2.54; if (Math.abs(cm(5, 8) - 173) > .6 || Math.abs(cm(7, 9.25) - 237) > .6 || Math.abs(cm(8, 0) - 244) > .6) bad.push('Fuß/Zoll');
      // Belege: nicht mehr behaupten als die Quellenliste
      for (const o of [D, E]) for (const k of ks(o)) if (/garantier|bewiesen|immer treffen|sicher treffen|guarantee|proven to|fast alle anleitungen|almost every guide/i.test(o[k])) bad.push(k + ': zu starke Aussage');
      for (const o of [D, E]) for (const l of T.LESSONS) { const q = o['sch.' + l.id + '.q']; if (!/Trainererfahrung|Coaching experience|coaching experience|Feste Regel|Fixed rule/.test(q)) bad.push(l.id + ': Art des Belegs fehlt'); }
      return bad;
    });
    ok('Texte: DE = EN (Zahlen, Platzhalter), Übungstexte = Übungen, Punkte/Maße/Scheibe stimmen, keine zu starken Aussagen', !x.length, x.join(' | '));
    await p.context().close();
  }

  for (const locale of ['de-DE', 'en-GB']) {
    const p = await dev({ locale }), x = await p.evaluate(de => {
      const bad = [], turn = de ? /Körper dreht sich/ : /body turns/, dir = d => de ? 'nach ' + (d === 'left' ? 'links' : 'rechts') : 'to the ' + d;
      for (const h of ['r', 'l']) for (const d of ['left', 'right']) { T.getS().profile.tech.hand = h; T.go('train'); T.schOpen('fault', d, true); const c = [...document.querySelectorAll('.sf-cause')].map(e => e.textContent), m = c.filter(t => turn.test(t)), cross = (d === 'left') === (h === 'r'); if (m.length !== (cross ? 1 : 0) || (cross && !m[0].includes(dir(d)))) bad.push(h + d); }
      T.schOpen('fault', 'pain', true); const li = [...document.querySelectorAll('.sf-pain li')].map(e => e.textContent); if (li.length !== 4 || !/112/.test(li[3]) || /112/.test(li[2]) || !(de ? /verformt.*Fieber/ : /out of shape.*feverish/).test(li[2])) bad.push('Schmerzen ' + li.length);
      return bad;
    }, locale === 'de-DE');
    ok(`${locale}: „Körper dreht mit“ nur zur Gegenseite der Wurfhand, Notruf als eigener Punkt`, !x.length && !p.errs.length, x.concat(p.errs).join(' | ')); await p.context().close();
  }

  /* ================= 2. Zeichnungen: Geometrie ================= */
  {
    const p = await dev(), x = await p.evaluate(() => {
      const bad = [], box = document.createElement('div'); document.body.append(box);
      const seg = (px, py) => T.BOARD.order[Math.round(((Math.atan2(px, -py) * 180 / Math.PI) + 360) % 360 / 18) % 20], S = h => { T.getS().profile.tech.hand = h; };
      S('r');
      // Wechselpfeile enden im genannten Feld, dicht am Triple
      box.innerHTML = T.schFig('switch'); const tips = [...box.querySelectorAll('svg svg path.sf-goldb')].map(e => { const m = [...e.getAttribute('d').matchAll(/L(-?[\d.]+) (-?[\d.]+)L/g)].pop(); return [+m[1], +m[2]]; });
      const f = tips.map(t => seg(...t)); if (f.join() !== '19,18') bad.push('Pfeile zeigen auf ' + f.join()); if (tips.some(t => Math.abs(Math.hypot(...t) - 103) > 22)) bad.push('Pfeile enden nicht am Triple');
      // D16: ein Dart außerhalb des Doppelrings, einer im einfachen Feld 16
      box.innerHTML = T.schFig('double'); const ds = [...box.querySelectorAll('.sf-stuck')].map(e => /translate\((\S+) (\S+)\)/.exec(e.getAttribute('transform')).slice(1).map(Number)), r = ds.map(d => Math.hypot(...d));
      if (!(r[0] > 170) || !(r[1] > 107 && r[1] < 162 && seg(...ds[1]) === 16)) bad.push('D16 ' + JSON.stringify([ds, r])); if (!/Rest 32/.test(box.textContent) || !/Rest 16/.test(box.textContent)) bad.push('Rest fehlt');
      // enge Gruppe enger als die verstreute, beide neben dem Ziel
      box.innerHTML = T.schFig('group'); const g = [...box.querySelectorAll('.sf-stuck')].map(e => /translate\((\S+) (\S+)\)/.exec(e.getAttribute('transform')).slice(1).map(Number)), sp = a => Math.max(...a.map(p => Math.max(...a.map(q => Math.hypot(p[0] - q[0], p[1] - q[1]))))); if (sp(g.slice(0, 3)) > 25 || sp(g.slice(3)) < 60) bad.push('Gruppen');
      // maßstäblich
      box.innerHTML = T.schFig('setup'); const bd = box.querySelector('.sf-red'), gold = [...box.querySelectorAll('path.sf-gold')].map(e => e.getAttribute('d')); if (!gold.some(d => /^M83\.5 /.test(d)) || Math.abs(206 - (+bd.getAttribute('y') + 3) - 173) > .5 || 319 - 82 !== 237) bad.push('Maßstab');
      // Flugbahnen: früh über, spät unter der Mitte; der Dart liegt auf seiner Bahn
      box.innerHTML = T.schFig('release'); const cv = [...box.querySelectorAll('path.sf-badl, path.sf-okl')].filter(e => /Q/.test(e.getAttribute('d'))), end = cv.map(e => e.getPointAtLength(e.getTotalLength()).y); if (!(end[0] < end[1] && end[1] < end[2])) bad.push('Bahnen');
      [...box.querySelectorAll('.sf-dart')].slice(-3).forEach((e, i) => { const [, dx, dy] = /translate\((\S+) (\S+)\)/.exec(e.getAttribute('transform')), c = cv[i], n = c.getTotalLength(); let m = 99; for (let s = 0; s < n; s += 1) { const q = c.getPointAtLength(s); m = Math.min(m, Math.hypot(q.x - dx, q.y - dy)); } if (m > 1.5) bad.push('Dart neben der Bahn ' + m.toFixed(1)); });
      // Linkshänder: Scheiben und ihre Zahlen bleiben gleich, die Person steht gegenüber
      for (const id of T.LESSON_IDS) { const bo = h => { S(h); box.innerHTML = T.schFig(id); for (const e of box.querySelectorAll('.sf-board')) for (let q = e; q && q !== box; q = q.parentElement) if (/scale\(-/.test(q.getAttribute('transform') || '')) bad.push(id + ': Scheibe gespiegelt'); return [...box.querySelectorAll('.sf-num')].map(e => e.textContent + e.getAttribute('x')).join(); }; if (bo('r') !== bo('l')) bad.push(id + ': Scheibe verschieden'); }
      // Füße: vorn (gold, an der Linie) ist die Wurfseite, auch im kleinen Bild der Routine
      for (const h of ['r', 'l']) { S(h); for (const id of ['stance', 'routine']) { box.innerHTML = '<div style="width:320px">' + T.schFig(id) + '</div>'; const hot = box.querySelector('path.sf-hot').getBoundingClientRect(), oth = [...box.querySelectorAll('path.sf-body2, path.sf-shoe2')][0].getBoundingClientRect(); if (!(hot.top < oth.top) || (h === 'r') !== (hot.left > oth.left)) bad.push(id + h + ': Füße'); } }
      box.remove(); S('r'); return bad;
    });
    ok('Zeichnungen: Pfeile, Fehlwürfe, Gruppen, Maßstab, Flugbahnen, Füße und Scheiben je Wurfhand', !x.length, x.join(' | ')); await p.context().close();
  }

  /* ================= 3. Bedienung ================= */
  {
    const p = await dev();
    await nav(p, 'train'); const dbl = async (a, arg) => { const q = await p.locator(sel(a, arg)).first().boundingBox(); await p.mouse.click(q.x + q.width / 2, q.y + q.height / 2, { clickCount: 1 }); await p.mouse.click(q.x + q.width / 2, q.y + q.height / 2, { clickCount: 1, delay: 5 }); await wait(p, 420); };
    await dbl('sch.faults'); ok('Doppel-Tipp auf „Fehlerhilfe“ öffnet nur die Auswahl', await h1(p) === 'Was passiert bei dir?', await h1(p));
    await cl(p, 'sch.fault', 'spread'); await dbl('sch.back'); ok('Doppel-Tipp auf „Zurück“ geht eine Seite', await h1(p) === 'Was passiert bei dir?', await h1(p));
    await cl(p, 'sch.back'); await dbl('sch.open'); ok('Doppel-Tipp auf „Technik-Schule“ bleibt in der Übersicht', await h1(p) === 'Technik-Schule' && await p.evaluate(() => T.getS().profile.tech.handTs === 0));
    // Blätterposition der Übersicht bleibt, auch nach „Weiter“
    await p.locator(sel('sch.lesson', 'group')).scrollIntoViewIfNeeded(); const y0 = await p.evaluate(() => document.querySelector('#view').scrollTop); await cl(p, 'sch.lesson', 'group'); await p.locator(sel('sch.nextL')).scrollIntoViewIfNeeded(); await cl(p, 'sch.nextL'); const top = await p.evaluate(() => document.querySelector('#view').scrollTop); await cl(p, 'sch.back'); const y1 = await p.evaluate(() => document.querySelector('#view').scrollTop);
    ok('„Weiter“ beginnt oben, danach steht die Übersicht wie vorher', top === 0 && y0 > 100 && Math.abs(y1 - y0) < 3, `${y0} → ${y1}`);
    // Doppel-Tipp auf „Übung starten“ trägt nichts ein; Doppel-Tipp auf Beenden/Zur Lektion löst dort nichts aus
    await cl(p, 'sch.lesson', 'grip'); await p.locator(sel('sch.start')).scrollIntoViewIfNeeded(); await dbl('sch.start'); ok('Doppel-Tipp auf „Übung starten“: kein Dart', await p.evaluate(() => T.getRoute() === 'game' && !T.getG().events.length));
    await p.evaluate(() => { for (let i = 0; i < 3; i++) T.dispatch({ k: 'hit', v: 'S' }); T.finishGame(true); }); await wait(p, 200); const d0 = await p.evaluate(() => JSON.stringify(T.getS().profile.tech)); await dbl('sch.ret'); ok('Doppel-Tipp auf „Zur Lektion“', await h1(p) === 'Der Griff' && await p.evaluate(x => JSON.stringify(T.getS().profile.tech) === x, d0));
    // Tastatur
    await nav(p, 'train'); await p.locator(sel('sch.open')).focus(); await p.keyboard.press('Enter'); await wait(p, 200); const f1 = await p.evaluate(() => document.activeElement.tagName); await p.keyboard.press('Tab'); await p.keyboard.press('Shift+Tab'); await p.locator(sel('sch.hand', 'l')).focus(); await p.keyboard.press('Enter'); await wait(p, 150);
    ok('Tastatur: Fokus auf Überschrift, nach dem Umschalten auf der gewählten Hand', f1 === 'H1' && await p.evaluate(() => document.activeElement.dataset.arg === 'l' && document.activeElement.getAttribute('aria-pressed') === 'true' && T.getS().profile.tech.hand === 'l'));
    ok('Alle Knöpfe benannt, Überschriften ohne Sprung', !(await p.evaluate(() => { const bad = []; for (const [v, id] of [['list'], ['faults'], ...T.LESSON_IDS.map(i => ['lesson', i]), ...T.FAULTS.map(f => ['fault', f[0]])]) { T.go('train'); T.schOpen(v, id, true); for (const e of document.querySelectorAll('#view button, #view summary')) if (!(e.getAttribute('aria-label') || e.textContent).trim()) bad.push(v + id); const hs = [...document.querySelectorAll('#view h1, #view h2, #view h3')].map(e => +e.tagName[1]); if (hs[0] !== 1 || hs.filter(x => x === 1).length !== 1 || hs.some((x, i) => i && x > hs[i - 1] + 1)) bad.push(v + id + hs); } return bad; })).length);
    ok('Bedienung: keine Fehler', !p.errs.length, p.errs.join(' | ')); await p.context().close();
    for (const locale of ['de-DE', 'en-GB']) { const q = await dev({ vp: { width: 320, height: 568 }, locale }), cut = await q.evaluate(() => { const bad = []; for (const [v, id] of [['list'], ['faults'], ...T.LESSON_IDS.map(i => ['lesson', i]), ...T.FAULTS.map(f => ['fault', f[0]])]) { T.go('train'); T.schOpen(v, id, true); const h = document.querySelector('#view h1'); if (h.scrollWidth > h.clientWidth + 1) bad.push(h.textContent); } return bad; }); ok(`320 px ${locale}: Überschriften ganz zu lesen`, !cut.length, cut.join(' | ')); if (locale === 'de-DE') { await q.evaluate(() => { T.go('train'); T.schOpen('fault', 'stick', true); }); await q.screenshot({ path: SHOT + 'titel-320.png' }); } await q.context().close(); }
  }

  /* ================= 4. XP, Tagesziel, Serie: kein Schlupfloch ================= */
  {
    const p = await dev(), x = await p.evaluate(() => {
      const bad = [], z = () => { const s = T.getS(); return JSON.stringify([s.profile.xp, s.sessions.length, T.careerGames(), T.streakInfo().cur, T.periodSm(null).d, s.records]); }, sess = () => T.getS().sessions.slice(-1)[0], a = z();
      for (let i = 0; i < 5; i++) { T.startGame(T.freeCfg('tech', { k: 'grip' })); T.finishGame(true); } if (z() !== a) bad.push('Starten/Abbrechen ' + z());
      T.startGame(T.freeCfg('tech', { k: 'grip' })); for (let i = 0; i < 6; i++) T.dispatch({ k: 'hit', v: 'T' }); for (let i = 0; i < 6; i++) T.undo(); if (T.getG().events.length) bad.push('Rückgängig'); T.finishGame(true); if (z() !== a) bad.push('Werfen/Rückgängig/Abbrechen ' + z());
      // unbekannte Eingaben zählen nicht
      T.startGame(T.freeCfg('tech', { k: 'grip' })); const d0 = T.getG().st.log.darts; for (const e of [{ k: 'visit', s: 180 }, { k: 'visit', s: 0 }, { k: 'nix' }]) { try { T.dispatch(e); } catch (err) { /* abgewiesen */ } } if (T.getG() && T.getG().st.log.darts > d0) bad.push('fremde Eingabe zählt'); if (T.getG()) T.finishGame(true);
      // gleiche Darts, gleiche XP wie beim Aufwärmen, auch bei Abbruch und auf Doppel
      const run = (cfg, n, v) => { const x0 = T.getS().profile.xp; T.startGame(cfg); for (let i = 0; i < n; i++) T.dispatch({ k: 'hit', v }); T.finishGame(true); return T.getS().profile.xp - x0; };
      const t = [run(T.freeCfg('tech', { k: 'group' }), 7, 'T'), run(T.freeCfg('warmup'), 7, 'T')], u = run(T.freeCfg('tech', { k: 'double' }), 5, 'HIT'); if (t.join() !== '7,7' || u !== 5) bad.push('XP ' + t + ' ' + u);
      const s = sess(); if (s.sm.p || s.sm.pd || s.sm.da || s.sm.dh || Object.keys(s.sm.dbl || {}).length || s.res.value != null) bad.push('Kennzahlen ' + JSON.stringify(s.sm));
      if (!s.res.ab || !/^5\/5$/.test(s.res.label)) bad.push('Abbruch im Verlauf ' + JSON.stringify(s.res));
      return bad;
    });
    ok('XP/Tagesziel/Serie: Abbrechen und Rückgängig bringen nichts, sonst wie Aufwärmen', !x.length, x.join(' | '));
    // Verlauf und Statistik zeichnen, in beiden Sprachen; Schritt-Titel übersetzt
    const v = await p.evaluate(() => { const bad = []; for (const L of ['de', 'en']) { T.chooseLang(L); T.go('stats'); const tx = document.querySelector('#view').innerText; if (/NaN|undefined|sch\./.test(tx)) bad.push(L + ' Statistik'); for (const s of T.getS().sessions) if (/NaN|undefined/.test(T.gameDetailHtml(s))) bad.push(L + ' Verlauf'); T.startGame(T.freeCfg('tech', { k: 'practice' })); const g = document.querySelector('#view').innerText; if (L === 'en' ? /Ziel|Technik:/.test(g) || !/Target 20/i.test(g) : !/Ziel 20/i.test(g)) bad.push(L + ' Spiel ' + g.slice(0, 90)); T.finishGame(true); } return bad; });
    ok('Verlauf, Statistik und Schritte in DE und EN', !v.length && !p.errs.length, v.concat(p.errs).join(' | ')); await p.context().close();
  }

  /* ================= 5. Daten ================= */
  {
    const p = await dev({ url: URL_P }), x = await p.evaluate(async () => {
      const bad = [], J = JSON.stringify, mig = t => T.migrate({ v: 1, profile: { ob: 1, tech: t } }).profile.tech, twice = t => { const a = mig(t); if (J(mig(a)) !== J(a)) bad.push('nicht stabil ' + J(t)); return a; };
      twice({ done: { aim: .3, grip: 5.6, throw: -7.4 }, handTs: 1.5 }); twice({ hand: 'L', done: { aim: 8e15, grip: 7.9e15, AIM: 5, 'a-b': 5 }, off: 1e300 }); twice({ hand: ['l'], handTs: [5], off: true, done: { aim: '5', grip: [5], setup: true } });
      for (const t of [{ hand: ['l'] }, { hand: { toString: 'l' } }, { hand: '<img src=x onerror=alert(1)>' }]) if (mig(t).hand !== 'r') bad.push('Hand ' + J(t));
      const m = T.mergeTech(T.cleanTech(null), T.cleanTech(JSON.parse('{"done":{"constructor":7,"aim":9}}'))), n = T.mergeTech(T.cleanTech(JSON.parse('{"done":{"constructor":7,"aim":9}}')), T.cleanTech(null)); if (J(m) !== J(n) || m.done.constructor !== 7) bad.push('Prototyp-Name geht verloren ' + J(m)); if ({}.aim !== undefined) bad.push('Prototyp verändert');
      // Zeit weit in der Zukunft: umschalten bleibt über Neuladen erhalten
      const S = T.getS(); S.profile.tech = T.cleanTech({ hand: 'r', handTs: 7999999999999999, done: { aim: 7999999999999999 } }); T.ACT['sch.done']('aim'); if (!(mig(T.getS().profile.tech).done.aim < 0)) bad.push('Zukunft: wieder offen ' + J(mig(T.getS().profile.tech))); T.ACT['sch.done']('aim'); if (!(mig(T.getS().profile.tech).done.aim > 0)) bad.push('Zukunft: erledigt'); T.ACT['sch.hand']('l'); const h = mig(T.getS().profile.tech); if (h.hand !== 'l' || !h.handTs) bad.push('Zukunft: Hand ' + J(h));
      // erster Abgleich mit Partien auf beiden Seiten
      const mk = (tech, id) => { const s = T.freshState(); s.profile.ob = 1; s.updatedAt = 100; s.profile.tech = T.cleanTech(tech); if (id) s.sessions.push({ id, ts: Date.now() - 1e6 - id.length, mode: 'tech', n: null, t: 'Technik: Der Griff', sm: { d: 15 }, v: [], res: { value: null, stars: null, passed: null, label: '3/15', ab: 0 } }); return T.migrate(JSON.parse(J(s))); };
      const f = T.mergeFirst(mk({ hand: 'l', handTs: 9, done: { aim: 5 } }, 'a'), mk({ done: { grip: 6, aim: -4 } }, 'bb')); if (f.profile.tech.hand !== 'l' || f.profile.tech.done.aim !== 5 || f.profile.tech.done.grip !== 6 || f.sessions.length !== 2 || f.sessions.some(s => s.mode !== 'tech')) bad.push('erster Abgleich ' + J(f.profile.tech) + f.sessions.length);
      return bad;
    });
    ok('Manipulierte Werte, Zukunft, erster Abgleich', !x.length, x.join(' | '));
    ok('Abmelden: nur Lektionen erledigt gilt auch als „noch nicht gesichert“', await p.evaluate(() => { const s = T.freshState(); s.profile.ob = 1; T.setS(s); const a = T.acDirty(); T.ACT['sch.done']('aim'); return !a && T.acDirty(); }));
    // Zurücksetzen, rückgängig, Import
    const dlg = async (f, yes) => { await p.evaluate(f); await wait(p, 200); await p.locator('.dlg .btn.' + yes).click(); await wait(p, 300); }, done = () => p.evaluate(() => Object.keys(T.getS().profile.tech.done).join());
    const save = await p.evaluate(() => JSON.stringify(T.getS())); await dlg(() => { T.resetAll(); }, 'danger'); const a = await done(); await p.reload(); await wait(p, 350); const a2 = await done(); await p.evaluate(s => { window.__s = s; }, save); await dlg(() => { T.importText(window.__s); }, 'primary'); ok('Zurücksetzen leert, Import bringt den Fortschritt zurück', a === '' && a2 === '' && await done() === 'aim', js([a, a2, await done()]));
    ok('Daten: keine Fehler', !p.errs.length, p.errs.join(' | ')); await p.context().close();
    // Ältere App-Version (Stand vor Phase K) mit einem Stand dieser Version: zeichnet Start, Training und Statistik, behält die Partien
    const g = spawnSync('git', ['-C', REPO, 'show', '0e8cfa5:index.html'], { encoding: 'utf8', maxBuffer: 1e8 });
    if (g.status === 0 && g.stdout.length > 1e5) {
      const old = path.join(SHOT, 'alt.html'); fs.writeFileSync(old, g.stdout); const q = await dev({ url: URL_A }), raw = await q.evaluate(() => { T.ACT['sch.done']('grip'); for (const k of ['grip', 'double']) { T.startGame(T.freeCfg('tech', { k })); for (let i = 0; i < 4; i++) T.dispatch({ k: 'hit', v: k === 'grip' ? 'T' : 'HIT' }); T.finishGame(true); } return JSON.stringify(T.getS()); }); await q.context().close();
      const ctx = await b.newContext({ locale: 'de-DE', viewport: { width: 390, height: 844 } }), o = await ctx.newPage(), errs = []; o.on('pageerror', e => errs.push(e.message)); const u = (await testHtml([], old)); await o.goto(u); await o.evaluate(s => localStorage.setItem('oche.v1', s), raw); await o.reload(); await wait(o, 400);
      const tx = []; for (const r of ['train', 'stats', 'home']) { await o.locator(`#nav [data-arg="${r}"]`).click(); await wait(o, 300); tx.push(await o.locator('#view').innerText()); } const st = await o.evaluate(() => { T.commit(); return { n: T.getS().sessions.map(s => s.mode).join(), xp: T.getS().profile.xp, raw: JSON.stringify(T.getS()) }; });
      ok('Ältere App-Version kommt mit Übungen im Verlauf klar', !errs.length && st.n === 'tech,tech' && st.xp === 8 && !tx.some(t => /NaN|undefined/.test(t)), js([errs, st.n, st.xp]));
      const w = await dev({ url: URL_P }); ok('… und ihr Rückschrieb löscht nichts', await w.evaluate(([a, o]) => { const A = T.migrate(JSON.parse(a)), O = T.migrate(JSON.parse(o)); O.updatedAt = A.updatedAt + 5; const m = T.merge3(A, O, A); return m.profile.tech.done.grip > 0 && m.sessions.length === 2 && m.profile.xp === 8; }, [raw, st.raw])); await w.context().close(); await ctx.close();
    } else console.log('ÜBERSPRUNGEN: ältere App-Version nicht im Verlauf (flacher Klon)');
  }

  /* ================= 6. PWA: Neuladen in der Lektion, offline ================= */
  {
    const p = await dev({ url: URL_P }), st = () => p.evaluate(() => ({ r: T.getRoute(), i: history.state && history.state.oche, d: T.bkDepth() })), back = async () => { await p.evaluate(() => history.back()); await wait(p, 300); };
    await nav(p, 'train'); await cl(p, 'sch.open'); await cl(p, 'sch.lesson', 'aim'); await p.reload(); await wait(p, 700); let s = await st(); ok('Neuladen in der Lektion: App startet, Verlauf passt zur Seite', s.i === s.d && (await p.locator('#view').innerText()).length > 50, js(s));
    await nav(p, 'train'); await cl(p, 'sch.faults'); await cl(p, 'sch.fault', 'left'); await cl(p, 'sch.lesson', 'follow'); await cl(p, 'sch.nextL'); await back(); ok('Nach „Weiter“: ein Schritt zurück zum Fehlerbild', await h1(p) === 'Zu weit links', await h1(p));
    await cl(p, 'sch.lesson', 'aim'); await cl(p, 'sch.list'); s = await st(); ok('„Alle Lektionen“ aus der Fehlerhilfe: Übersicht, Verlauf passt', await h1(p) === 'Technik-Schule' && s.i === s.d, js(s)); await back(); s = await st(); ok('… ein Schritt zurück zum Training', s.r === 'train' && s.i === s.d, js(s));
    ok('PWA: keine Fehler', !p.errs.length, p.errs.join(' | ')); await p.context().close();
    const srv = await serveDir(REPO), ctx = await b.newContext({ locale: 'de-DE', viewport: { width: 390, height: 844 } }), o = await ctx.newPage(), errs = []; o.on('pageerror', e => errs.push(e.message)); await o.goto(srv.url); await o.evaluate(() => navigator.serviceWorker.ready); await wait(o, 600);
    await o.reload(); await wait(o, 500); await ctx.setOffline(true); srv.close(); await o.reload(); await wait(o, 600); await o.locator('#nav [data-arg="train"]').click(); await wait(o, 300); await cl(o, 'sch.open'); await cl(o, 'sch.lesson', 'switch'); const has = await o.locator('.sf').count(); await cl(o, 'sch.start'); await o.locator('.deck [data-act="g.hit"]').first().click(); await wait(o, 150);
    ok('Offline (gebaute PWA): Lektion mit Zeichnung und Übung', has === 1 && /Dart 2/i.test(await o.locator('#view').innerText()) && !errs.length, errs.join(' | ')); await ctx.close();
  }
  await b.close(); M.close && M.close();
  console.log(R.join('\n')); const bad = R.filter(x => x.startsWith('FAIL')).length; console.log(`${R.length - bad} von ${R.length} Prüfungen bestanden`); process.exit(bad ? 1 : 0);
})().catch(e => { console.log(R.join('\n')); console.log('ABBRUCH ' + e.stack); process.exit(1); });

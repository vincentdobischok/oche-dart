// Phase K: Technik-Schule und Fehlerhilfe – alle Lektionen und Fehlerbilder in DE/EN für Rechts- und Linkshänder, jede Übung (Start, Ende, Statistik unverändert),
// Fortschritt (Neuladen, Profilwechsel, Abgleich, ältere App-Version, manipulierte Daten), Zurück-Taste (PWA), Einstiege, Neuigkeiten, Layouts und Kontrast.
const { chromium } = require('playwright');
const { spawnSync } = require('child_process');
const fs = require('fs'), path = require('path');
const { DEV, out } = require('./env');
const { testHtml } = require('../qa/harness');
const { mock } = require('./mock_supabase');
const DEMO = require('../qa/demo');
const R = []; const ok = (n, c, x = '') => { R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' && x != null ? ' – ' + x : '')); if (process.env.V) console.log(R[R.length - 1]); };
const SHOT = out('phase_k'), wait = (p, ms = 150) => p.waitForTimeout(ms), js = JSON.stringify;
const EXTRA = ['LESSONS', 'LESSON_IDS', 'FAULTS', 'FIG', 'schFig', 'schCauses', 'schOpen', 'schDepth', 'cleanTech', 'mergeTech', 'merge3', 'canon', 'migrate', 'NEWS_VER', 'PROF', 'createProfile', 'switchProfile', 'finishGame', 'dispatch', 'go',
  'closeLayer', 'bkDepth', 'BK', 'chooseLang', 'I18N', 'loc', 'periodSm', 'dblPct', 'lastPlay', 'currentLevel', 'totalStars', 'cleanGameCfg', 'planToday', 'AC', 'acOn', 'acSync', 'acBases', 'gameDetailHtml', 'streakInfo', 'passedCount', 'homeTipInfo', 'pickTips'];

(async () => {
  const M = await mock(), b = await chromium.launch(), all = [];
  const cfg = path.join(SHOT, 'cfg.json'); fs.writeFileSync(cfg, js({ url: M.url, key: M.key }));
  const r0 = spawnSync('python3', [path.join(DEV, 'tools/build.py'), '--out', path.join(SHOT, 'artifact.html')], { env: { ...process.env, OCHE_ACCT_CONFIG: cfg }, encoding: 'utf8' });
  ok('Build', r0.status === 0, r0.stderr.trim().slice(0, 200));
  const PWA = path.join(SHOT, 'pwa-src.html'), URL_P = await testHtml(EXTRA, PWA), URL_PI = await testHtml(EXTRA, PWA, { intro: true }), URL_A = await testHtml(EXTRA), URL_AI = await testHtml(EXTRA, undefined, { intro: true });
  const dev = async (o = {}) => {
    const ctx = await b.newContext({ locale: o.locale || 'de-DE', viewport: o.vp || { width: 390, height: 844 }, colorScheme: o.scheme || 'dark', reducedMotion: 'reduce' }), p = await ctx.newPage();
    p.errs = []; p.ext = []; all.push(p); p.on('pageerror', e => p.errs.push(e.message)); p.on('dialog', d => { p.errs.push('Dialog'); d.dismiss(); }); p.on('request', q => { if (!/^(http:\/\/127\.0\.0\.1|data:|blob:|about:|https:\/\/fonts\.(googleapis|gstatic)\.com\/)/.test(q.url())) p.ext.push(q.url()); });
    await p.addInitScript(() => { window.__ocheSyncDelay = 120; window.__ocheSyncRetry = 400; window.__ocheBotDelay = 100000; });
    await p.goto(o.url || URL_A); await wait(p, 250);
    if (o.seed) await p.evaluate(DEMO, o.seed); else await p.evaluate(() => { const s = T.freshState(); s.profile.ob = 1; s.profile.lvl = 'beg'; s.profile.wk = '2999-01-01'; localStorage.setItem('oche.v1', JSON.stringify(s)); });
    await p.reload(); await wait(p, 350);
    return p;
  };
  const cl = async (p, a, arg) => { await p.locator(`[data-act="${a}"]${arg != null ? `[data-arg="${arg}"]` : ''}:not(.scrim):visible`).first().click({ timeout: 6000 }); await wait(p, 330); };
  const nav = async (p, r) => { await p.locator(`#nav [data-arg="${r}"]`).click(); await wait(p, 330); };
  const h1 = p => p.locator('#view h1').innerText(), route = p => p.evaluate(() => T.getRoute());
  const until = async (p, f, arg, ms = 8000) => { try { await p.waitForFunction(f, arg, { timeout: ms, polling: 40 }); return true; } catch (e) { return false; } };
  // Übung zu Ende werfen: über die echten Tasten, abwechselnd Treffer und daneben
  const play = async p => { for (let i = 0; i < 40; i++) { const n = await p.evaluate(() => { const G = T.getG(); if (!G || G.finishing || G.st.done) return 0; const bs = [...document.querySelectorAll('.deck [data-act="g.hit"]:not([disabled])')]; if (!bs.length) return -1; bs[G.events.length % 2 ? 0 : 1].click(); return 1; }); if (n < 1) { if (n < 0) return false; break; } await wait(p, 12); } return until(p, () => T.getRoute() === 'result'); };

  /* ================= 1. Inhalte: alle Lektionen und Fehlerbilder ================= */
  for (const loc of ['de-DE', 'en-GB']) {
    const p = await dev({ locale: loc }), L = loc.slice(0, 2);
    const x = await p.evaluate(() => {
      const bad = [], $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], res = {};
      const chk = (n, w) => { const tx = $('#view').textContent + $$('#view [aria-label]').map(e => e.getAttribute('aria-label')).join(' '); if (/\{\w+\}|undefined|NaN|\bsch\.|\bsf\.|\|/.test(tx)) bad.push(n + ': Platzhalter ' + (/\{\w+\}|undefined|NaN|\bsch\.\S*|\bsf\.\S*|\|/.exec(tx) || [])[0]); const ids = $$('#view [id]').map(e => e.id); if (new Set(ids).size !== ids.length) bad.push(n + ': doppelte id'); if (w && tx.length < w) bad.push(n + ': leer'); };
      for (const hand of ['r', 'l']) {
        T.getS().profile.tech.hand = hand;
        for (const l of T.LESSONS) {
          T.go('train'); T.schOpen('lesson', l.id, true); chk(l.id + hand, 500);
          const svg = $('#view .sf'), n = $$('.sch-watch li').length, st = $$('.sch-steps li').length, words = $('#view').textContent.split(/\s+/).length;
          if (!svg || svg.getAttribute('role') !== 'img' || (svg.getAttribute('aria-label') || '').length < 40) bad.push(l.id + ': Zeichnung ohne Beschreibung');
          if (n !== 3 || st < 3 || st > 5) bad.push(l.id + ': Aufbau ' + n + '/' + st);
          if (words > 330) bad.push(l.id + ': zu lang ' + words);
          if (!$('[data-act="sch.start"]') || !$('.sch-err') || !$('.sch-src') || !$('[data-act="sch.done"]')) bad.push(l.id + ': Teil fehlt');
          (res[l.id] = res[l.id] || {})[hand] = svg.outerHTML; res.t = Object.assign(res.t || {}, { [l.id + hand]: $('#view').textContent });
          // Schrift und Maße in der Zeichnung dürfen nicht gespiegelt sein
          for (const t of svg.querySelectorAll('text')) for (let e = t; e && e !== svg; e = e.parentElement) if (/scale\(-/.test(e.getAttribute('transform') || '')) bad.push(l.id + ': Schrift gespiegelt');
        }
        for (const [f] of T.FAULTS) { T.go('train'); T.schOpen('fault', f, true); chk('sf.' + f + hand, 200); if (f !== 'pain' && ($$('.sf-cause').length !== (f + hand === 'leftr' || f + hand === 'rightl' ? 4 : 3) || $$('.sf-cause .try').length !== $$('.sf-cause').length || !$('[data-act="sch.start"]') || !$('[data-act="sch.lesson"]'))) bad.push(f + ': Aufbau'); res.t[f + hand] = $('#view').textContent; if (f === 'pain') res.pain = !$('[data-act="sch.start"], [data-act="sch.lesson"], .sf-cause'); }
      }
      const same = T.LESSONS.filter(l => (res[l.id].r !== res[l.id].l) !== !!l.f).map(l => l.id);
      return { bad, same, t: res.t, pain: res.pain, n: T.LESSONS.length, f: T.FAULTS.length, g: [1, 2, 3].map(g => T.LESSONS.filter(l => l.g === g).length) };
    });
    ok(`${L}: 12 Lektionen in 3 Stufen, 10 Fehlerbilder`, x.n === 12 && x.f === 10 && x.g.join() === '4,5,3', js(x.g)); ok(`${L}: Inhalte vollständig`, !x.bad.length, x.bad.join(' | '));
    ok(`${L}: Zeichnungen spiegeln genau bei den handabhängigen Lektionen`, !x.same.length, x.same.join()); ok(`${L}: Schmerzen ohne Übung und Lektion`, x.pain);
    const de = L === 'de', S = x.t;
    ok(`${L}: Fußstellung je Wurfhand`, (de ? /Der rechte Fuß steht vorn/ : /Your right foot goes in front/).test(S.stancer) && (de ? /Der linke Fuß steht vorn/ : /Your left foot goes in front/).test(S.stancel));
    const across = de ? /quer vor den Körper/ : /across your body/, away = de ? /Ellenbogen weicht nach außen/ : /elbow drifts outwards/;
    ok(`${L}: Links/Rechts-Ursachen je Wurfhand`, across.test(S.leftr) && away.test(S.rightr) && away.test(S.leftl) && across.test(S.rightl) && !away.test(S.leftr) && !across.test(S.rightr));
    ok(`${L}: Gegenrichtung beim Stand`, (de ? /Stück nach rechts/ : /to the right\./).test(S.leftr) && (de ? /Stück nach links/ : /to the left\./).test(S.rightl));
    ok(`${L}: „App kann den Wurf nicht sehen“ auf jeder Ergebnisseite, ärztlicher Rat bei Schmerzen`, ['low', 'high', 'left', 'right', 'spread', 'stick', 'wobble', 'third', 'dbl'].every(f => (de ? /kann deinen Wurf nicht sehen/ : /cannot see your throw/).test(S[f + 'r'])) && (de ? /Ärztin oder einem Arzt/ : /see a doctor/).test(S.painr) && /112/.test(S.painr));
    ok(`${L}: Maße`, (de ? ['1,73 m', '2,37 m', '2,93 m', '2,44 m'] : ['1.73 m', '2.37 m', '2.93 m', '2.44 m']).every(m => S.setupr.includes(m)));
    ok(`${L}: keine Fehler, keine fremden Anfragen`, !p.errs.length && !p.ext.length, p.errs.concat(p.ext).join(' | ')); await p.context().close();
  }

  /* ================= 2. Übungen: starten, spielen, Statistik unverändert ================= */
  {
    const p = await dev({ seed: {} });
    const snap = () => p.evaluate(() => { const s = T.getS(), sm = T.periodSm(null), P = s.profile; return { fix: JSON.stringify([T.avgOf(sm), T.dblPct(sm), sm.dbl, sm.p, sm.pd, sm.hv, sm.h180, { ...s.records, longestStreak: 0 }, s.lastTrain, s.levels, P.lastGame, P.lastMatch, P.lad, P.plan, s.tipsShown, T.totalStars(), T.currentLevel()]), xp: P.xp, d: sm.d, n: T.careerGames() }; });
    await nav(p, 'train'); await cl(p, 'sch.open'); const bad = [], s0 = await snap();
    for (const id of await p.evaluate(() => T.LESSON_IDS)) {
      await cl(p, 'sch.lesson', id); const a = await snap(); await cl(p, 'sch.start', id);
      const g = await p.evaluate(() => { const G = T.getG(); return G && { m: G.cfg.mode, k: G.cfg.params.k, tx: document.querySelector('#view').innerText, save: !!localStorage.getItem('oche.v1.game'), hi: document.querySelectorAll('#mini-board .hl, #mini-board [class*="hi"]').length, n: G.cfg.type === 'multi' ? G.cfg.params.stages.reduce((x, y) => x + y.params.darts, 0) : G.cfg.params.darts }; });
      if (!g || g.m !== 'tech' || g.k !== id || !g.save || /Triple zählt|undefined|\{/.test(g.tx)) { bad.push(id + ' Start ' + js(g)); break; }
      if (!await play(p)) { bad.push(id + ' nicht spielbar'); break; }
      const z = await snap(), res = await p.locator('#view').innerText(), ss = await p.evaluate(() => { const s = T.getS().sessions.slice(-1)[0]; return { m: s.mode, l: s.res.label, t: s.t, v: (s.v || []).length }; });
      if (z.fix !== a.fix) bad.push(id + ': Statistik verändert ' + JSON.parse(a.fix).map((x, i) => js(x) === js(JSON.parse(z.fix)[i]) ? '' : i + js(x).slice(0, 200) + '→' + js(JSON.parse(z.fix)[i]).slice(0, 200)).join('')); if (z.d - a.d !== g.n || z.xp - a.xp !== g.n || z.n !== a.n + 1) bad.push(`${id}: Darts ${z.d - a.d} XP ${z.xp - a.xp} von ${g.n}`);
      if (ss.m !== 'tech' || ss.l !== Math.ceil(g.n / 2) + '/' + g.n || !/^Technik: /.test(ss.t) || ss.v) bad.push(id + ' ' + js(ss)); if (/NaN|undefined|Coach/.test(res)) bad.push(id + ' Ergebnis');
      if (id === 'double' || id === 'grip') await p.screenshot({ path: SHOT + `ergebnis-${id}.png` });
      await cl(p, 'sch.ret'); if (await route(p) !== 'school' || !(await p.locator('[data-act="sch.done"]').count())) bad.push(id + ' Rückweg'); await cl(p, 'sch.back');
    }
    ok('Alle 12 Übungen: starten, spielbar, 1 XP je Dart, Average/Doppelquote/Rekorde/Level/„zuletzt“ unverändert', !bad.length, bad.join(' | ')); const s1 = await snap(); ok('Darts zählen für das Tagesziel', s1.d > s0.d + 150, s1.d - s0.d);
    // Nochmal, letzte Eingabe korrigieren, Abbruch
    await cl(p, 'sch.lesson', 'group'); await cl(p, 'sch.start'); await play(p); const x0 = await snap(); await cl(p, 'res.fix'); ok('Letzte Eingabe korrigieren: Partie zurückgenommen', await route(p) === 'game' && (await snap()).n === x0.n - 1 && (await snap()).xp === x0.xp - 18);
    await play(p); await cl(p, 'res.again'); ok('Nochmal startet dieselbe Übung', await p.evaluate(() => T.getG().cfg.params.k === 'group' && !T.getG().events.length));
    await cl(p, 'g.close'); await p.locator('.dlg .btn.danger').click(); await wait(p, 300); ok('Abbruch ohne Wurf: zurück zur Lektion, nichts gespeichert', await route(p) === 'school' && (await h1(p)).toLowerCase() === 'erst eng, dann genau' && (await snap()).n === x0.n);
    await cl(p, 'sch.start'); await p.locator('.deck [data-act="g.hit"]').first().click(); await wait(p, 100); await cl(p, 'g.close'); ok('Abbruch-Hinweis stimmt', /nicht für Average/.test(await p.locator('.dlg').innerText())); await p.locator('.dlg .btn.danger').click(); await wait(p, 300); const x1 = await snap();
    ok('Abbruch mit Wurf: Darts gespeichert, Statistik unverändert', x1.d === x0.d + 1 && x1.fix === x0.fix, x1.d - x0.d);
    // Verlauf und Einzelansicht in Englisch: gespeicherter Titel wird übersetzt
    const en = await p.evaluate(() => { T.chooseLang('en'); const s = T.getS().sessions.filter(x => x.mode === 'tech').slice(-1)[0]; return T.loc(s.t) + '|' + T.gameDetailHtml(s).length; }); ok('Verlauf übersetzt', /^Technique: Tight first, then exact\|/.test(en), en);
    await p.evaluate(() => T.go('stats')); await wait(p, 100);
    // Neuladen mitten in der Übung, manipulierter Spielstand
    await p.evaluate(() => { T.chooseLang('de'); T.startGame(T.freeCfg('tech', { k: 'double' })); T.dispatch({ k: 'hit', v: 'HIT' }); }); await p.reload(); await wait(p, 500); if (await route(p) !== 'game') { const r = p.locator('[data-act="resume"], .toast button, .dlg .btn.primary').first(); if (await r.count()) await r.click(); await wait(p, 200); }
    ok('Neuladen in der Übung: geht weiter', await p.evaluate(() => { const G = T.getG(); return !!G && G.cfg.mode === 'tech' && G.cfg.params.k === 'double' && G.events.length === 1; }));
    ok('Manipulierter Spielstand: nur bekannte Übungen, Aufbau kommt nie aus dem Speicher', await p.evaluate(() => { const c = k => T.cleanGameCfg({ src: 'free', mode: 'tech', type: 'multi', params: { k, stages: [{ type: 'score100' }], darts: 9999 } }, true); return c('nix') === null && c('__proto__') === null && c('toString') === null && c(null) === null && JSON.stringify(c('grip')) === JSON.stringify(T.freeCfg('tech', { k: 'grip' })); }));
    await p.evaluate(() => { T.finishGame(true); }); await wait(p, 200); await cl(p, 'sch.ret'); ok('Nach dem Neuladen führt „Zur Lektion“ zur Lektion', (await h1(p)).toLowerCase() === 'doppel unter druck');
    ok('Übungen: keine Fehler', !p.errs.length && !p.ext.length, p.errs.concat(p.ext).join(' | ')); await p.context().close();
  }

  /* ================= 3. Fortschritt, Wurfhand, Einstiege ================= */
  {
    const p = await dev(), T0 = () => p.evaluate(() => T.getS().profile.tech);
    ok('Start: Hinweis für Anfänger', /Neu beim Dart/.test(await p.locator('.sch-home').innerText())); await cl(p, 'sch.start1'); ok('Hinweis öffnet die erste Lektion', (await h1(p)).toLowerCase() === 'abstand und höhe'); ok('Fokus auf der Überschrift', await p.evaluate(() => document.activeElement === document.querySelector('#view h1')));
    await cl(p, 'sch.back'); ok('Zurück führt zu Start', await route(p) === 'home'); await nav(p, 'train'); ok('Karten stehen im Training ganz oben, Tab-Leiste unverändert', await p.evaluate(() => document.querySelector('.train-item').dataset.act === 'sch.open' && [...document.querySelectorAll('#nav button')].map(b => b.dataset.arg).join() === 'home,path,play,train,stats'));
    await cl(p, 'sch.open'); ok('Tab Training bleibt markiert', await p.locator('#nav [aria-current="page"]').getAttribute('data-arg') === 'train'); await cl(p, 'sch.lesson', 'aim'); await cl(p, 'sch.done'); ok('Erledigt markiert, ohne vorherige Lektionen (keine Sperre)', await p.locator('[data-act="sch.done"]').getAttribute('aria-pressed') === 'true' && (await T0()).done.aim > 0);
    await cl(p, 'sch.nextL'); await cl(p, 'sch.back'); ok('Weiter ersetzt die Lektion: Zurück zur Übersicht', /1 von 12/.test(await p.locator('.sch-prog').innerText()));
    await cl(p, 'sch.hand', 'l'); await p.reload(); await wait(p, 350); const a = await T0(); ok('Neuladen: Fortschritt und Wurfhand bleiben', a.hand === 'l' && a.done.aim > 0);
    await nav(p, 'train'); ok('Fortschritt im Training', /1\/12/.test(await p.locator('[data-act="sch.open"]').innerText())); await cl(p, 'sch.open'); await cl(p, 'sch.lesson', 'grip'); ok('Linkshänder in der Lektion', /Linkshänder/.test(await p.locator('.sch-cap').innerText())); await cl(p, 'sch.hand'); ok('Umschalten in der Lektion', /Rechtshänder/.test(await p.locator('.sch-cap').innerText()) && (await T0()).hand === 'r'); await cl(p, 'sch.hand', 'l');
    await cl(p, 'sch.done'); await wait(p, 150); await cl(p, 'sch.done'); ok('Wieder offen: als negative Zeit gemerkt', (await T0()).done.grip < 0 && await p.locator('[data-act="sch.done"]').getAttribute('aria-pressed') === 'false');
    const xp = await p.evaluate(() => T.getS().profile.xp); ok('Abhaken gibt keine XP', xp === 0, xp);
    // Profile
    const pid = await p.evaluate(() => { const id = T.createProfile('Zwei'); T.switchProfile(id); return id; }); await wait(p, 300); const t2 = await T0(); ok('Anderes Profil: eigener, leerer Fortschritt', await p.evaluate(id => T.PROF.cur === id, pid) && t2.hand === 'r' && !Object.keys(t2.done).length, js(t2)); await p.evaluate(() => { T.closeLayer(); T.switchProfile('main'); }); await wait(p, 300); ok('Zurück im ersten Profil: alles da', (await T0()).done.aim > 0 && (await T0()).hand === 'l');
    // Alle erledigt; Hinweis verschwindet
    await p.evaluate(() => { T.closeLayer(); T.LESSONS.filter(l => l.g === 1).forEach(l => { T.getS().profile.tech.done[l.id] = Date.now(); }); T.commit(); T.go('home'); }); ok('Hinweis weg, sobald Stufe 1 erledigt ist', !await p.locator('.sch-home').count());
    await p.evaluate(() => { T.getS().profile.tech.done = {}; T.commit(); T.go('home'); }); await cl(p, 'sch.off'); await p.reload(); await wait(p, 350); ok('Hinweis ausgeblendet bleibt aus', !await p.locator('.sch-home').count());
    ok('Hinweis nicht für Fortgeschrittene', await p.evaluate(() => { const P = T.getS().profile; P.tech.off = 0; return ['hob', 'liga', 'pro'].every(l => { P.lvl = l; T.go('home'); return !document.querySelector('.sch-home'); }); }));
    // Hilfe
    await p.evaluate(() => T.go('settings')); await cl(p, 'help', 'school'); ok('Hilfe nennt Schule und Fehlerhilfe', /12 kurze Lektionen/.test(await p.locator('.sheet').innerText())); await p.locator('.sheet [data-act="sch.faults"]').click(); await wait(p, 300); ok('Aus der Hilfe zur Fehlerhilfe, Blatt zu', await route(p) === 'school' && !await p.locator('#layer .sheet').count() && await p.locator('.sf-pick').count() === 10); await cl(p, 'sch.back'); ok('… und zurück zu den Einstellungen', await route(p) === 'settings');
    ok('Fortschritt: keine Fehler', !p.errs.length, p.errs.join(' | ')); await p.context().close();
  }

  /* ================= 4. Daten: Prüfung und Abgleich ================= */
  {
    const p = await dev({ url: URL_P });
    const r = await p.evaluate(() => {
      const bad = [], mig = t => T.migrate({ v: 1, profile: { ob: 1, tech: t } }).profile.tech, J = JSON.stringify, E = J({ hand: 'r', handTs: 0, done: {}, off: 0 });
      for (const x of [undefined, null, 5, 'x', [], { hand: '<b>', handTs: 'x', done: [], off: {} }, { done: { 'A B': 5, '<img>': 5, aim: 'x', grip: NaN, throw: 1e300, x: 5 } }, { done: { aim: 0, stance: null } }]) if (J(mig(x)) !== E) bad.push(J(x) + ' → ' + J(mig(x)));
      const pr = mig(JSON.parse('{"done":{"__proto__":5,"constructor":7,"aim":9}}')); if (J(pr.done) !== '{"constructor":7,"aim":9}' && J(pr.done) !== '{"aim":9,"constructor":7}') bad.push('proto ' + J(pr.done));
      const many = {}; for (let i = 0; i < 90; i++) many['l' + i] = 1000 + i; const m = mig({ done: many }); if (Object.keys(m.done).length !== 40 || !m.done.l89 || m.done.l0) bad.push('Begrenzung');
      if (J(mig({ hand: 'l', handTs: 5, done: { aim: 7, neu99: -3 }, off: 4 })) !== J({ hand: 'l', handTs: 5, done: { aim: 7, neu99: -3 }, off: 4 })) bad.push('gültig bleibt');
      const mk = (tech, reset = 0, at = 100) => { const s = T.freshState(); s.profile.ob = 1; s.resetAt = reset; s.updatedAt = at; if (tech) s.profile.tech = T.cleanTech(tech); return s; }, old = s => { const o = JSON.parse(J(s)); delete o.profile.tech; return o; };
      const eq = (n, g, w) => { const f = t => J([t.hand, Object.keys(t.done).sort().map(k => [k, t.done[k]]), t.off]); if (f(g.profile.tech) !== f(T.cleanTech(w))) bad.push(n + ' ' + J(g.profile.tech)); };
      const A = mk({ done: { setup: 10 } }), a = { hand: 'l', handTs: 50, done: { setup: 10, grip: 50 }, off: 0 }, c = { done: { setup: 10, aim: 60 }, off: 70 }, u = { hand: 'l', handTs: 50, done: { setup: 10, grip: 50, aim: 60 }, off: 70 };
      eq('Vereinigung 3', T.merge3(mk(a), mk(c), A), u); eq('Vereinigung 2', T.mergeStates(mk(a), mk(c, 0, 200)), u); eq('Vereinigung 2 umgekehrt', T.mergeStates(mk(c, 0, 200), mk(a)), u);
      eq('alte Version am Server löscht nichts', T.merge3(mk(a), old(mk(c)), A), a); eq('alte Version lokal', T.merge3(old(mk(a)), mk(c), A), c); eq('alte Version 2', T.mergeStates(old(mk(a, 0, 300)), mk(c)), c); eq('beide alt', T.merge3(old(mk()), old(mk()), old(mk())), {});
      eq('zurückgenommen gewinnt, wenn später', T.merge3(mk({ done: { setup: -90 } }), mk({ done: { setup: 10 } }), A), { done: { setup: -90 } }); eq('erneut erledigt gewinnt', T.merge3(mk({ done: { setup: -90 } }), mk({ done: { setup: 120 } }), A), { done: { setup: 120 } });
      eq('Zurücksetzen löscht den alten Fortschritt', T.merge3(mk(null, 80, 200), mk({ done: { setup: 10 } }), A), {}); eq('… Neues der anderen Seite bleibt', T.merge3(mk(null, 80, 200), mk({ done: { setup: 10, aim: 60 } }), A), { done: { aim: 60 } });
      eq('… auch umgekehrt', T.merge3(mk({ done: { setup: 10, aim: 60 } }), mk(null, 80, 200), A), { done: { aim: 60 } }); eq('beide zurückgesetzt: späterer Stand', T.merge3(mk({ done: { grip: 5 } }, 80, 200), mk({ done: { aim: 6 } }, 90, 200), A), { done: { aim: 6 } });
      const n = s => T.canon({ ...s, updatedAt: 0, sv: 0 }), one = T.merge3(mk(a), mk(c), A), two = T.merge3(mk(c), mk(a), A); if (n(one) !== n(two)) bad.push('nicht symmetrisch'); if (n(T.merge3(one, one, one)) !== n(one)) bad.push('nicht stabil');
      return bad;
    });
    ok('Prüfen und Zusammenführen (auch ältere App-Version, Zurücksetzen, Prototyp-Namen)', !r.length, r.join(' | '));
    ok('Falsch gehende Uhr: letzter Tipp gilt', await p.evaluate(() => { const D = T.getS().profile.tech.done; D.aim = Date.now() + 9e8; T.ACT['sch.done']('aim'); const x = D.aim; T.ACT['sch.done']('aim'); return x < 0 && D.aim > 0 && D.aim > -x; }));
    await p.context().close();
    // zwei Geräte über den (nachgestellten) Konto-Server
    const dv = async () => dev({ url: URL_P }), login = async (q, name) => { await q.evaluate(() => { T.closeLayer(); T.go('settings'); }); await cl(q, 'ac.open'); await q.fill('#acMail', 'k@example.com'); await cl(q, 'ac.send'); await until(q, () => T.AC.step === 'code' && !T.AC.busy); await q.fill('#acCode', M.codes['k@example.com'].c); await cl(q, 'ac.verify'); if (name) { await until(q, () => T.AC.step === 'name' && !T.AC.busy); await q.fill('#acName', name); await cl(q, 'ac.setname'); } await until(q, () => T.acOn() && T.AC.step === 'me'); };
    const synced = q => until(q, () => T.AC.st === 'ok' && !T.AC.run && !T.AC.timer && T.acBases('main').b.some(x => x.v === T.getS().sv && x.s.updatedAt === T.getS().updatedAt)), mark = (q, id) => q.evaluate(id => { T.ACT['sch.done'](id); }, id), pull = q => q.evaluate(() => { T.acSync({ pull: true }); });
    const g1 = await dv(), g2 = await dv(); await mark(g1, 'setup'); await mark(g2, 'aim'); await login(g1, 'SchuleK'); const s1 = await synced(g1); await login(g2); await synced(g2); await pull(g1); await wait(g1, 500); await synced(g1);
    await g1.evaluate(() => { T.closeLayer(); T.go('train'); }); await g2.evaluate(() => { T.closeLayer(); T.go('train'); }); await mark(g1, 'grip'); await mark(g2, 'stance'); await synced(g1); await synced(g2); await pull(g1); await wait(g1, 500); await pull(g2); await wait(g2, 500); await synced(g1); await synced(g2);
    const k = q => q.evaluate(() => Object.keys(T.getS().profile.tech.done).filter(x => T.getS().profile.tech.done[x] > 0).sort().join()); const k1 = await k(g1), k2 = await k(g2); ok('Konto: erledigte Lektionen zweier Geräte vereinigt', s1 && k1 === 'aim,grip,setup,stance' && k2 === k1, k1 + ' / ' + k2);
    ok('Konto: keine Fehler', !g1.errs.length && !g2.errs.length, g1.errs.concat(g2.errs).join(' | ')); await g1.context().close(); await g2.context().close();
  }

  /* ================= 5. Zurück-Taste (PWA) ================= */
  {
    const p = await dev({ url: URL_P }), back = async () => { await p.evaluate(() => history.back()); await wait(p, 260); }, st = () => p.evaluate(() => ({ r: T.getRoute(), h: (document.querySelector('#view h1') || {}).textContent, l: document.querySelectorAll('#layer > .sheet, #layer > .dlg').length, i: history.state && history.state.oche, d: T.bkDepth(), to: T.BK.to }));
    const is = (s, r, h, l = 0) => s.r === r && (!h || s.h === h) && s.l === l && s.i === s.d && s.to === null; let s;
    await nav(p, 'train'); await cl(p, 'sch.open'); await cl(p, 'sch.lesson', 'grip'); s = await st(); ok('Lektion: Tiefe 3', is(s, 'school', 'Der Griff') && s.i === 3, js(s));
    await back(); s = await st(); ok('Lektion → Übersicht', is(s, 'school', 'Technik-Schule'), js(s)); await back(); s = await st(); ok('Übersicht → Training', is(s, 'train'), js(s)); await back(); s = await st(); ok('Training → Start', is(s, 'home') && s.i === 0, js(s));
    await nav(p, 'train'); await cl(p, 'sch.faults'); await cl(p, 'sch.fault', 'low'); await cl(p, 'sch.lesson', 'follow'); await cl(p, 'sch.start'); s = await st(); ok('Übung aus der Fehlerhilfe: Tiefe 5', is(s, 'game') && s.i === 5, js(s));
    await back(); s = await st(); ok('Übung: Zurück fragt nach', s.r === 'game' && s.l === 1, js(s)); await p.keyboard.press('Shift'); await wait(p, 80); await back(); s = await st(); ok('… nochmal Zurück: weiterspielen', s.r === 'game' && s.l === 0, js(s));
    await play(p); s = await st(); ok('Ergebnis: gleiche Tiefe wie die Übung', s.r === 'result' && s.d === 5, js(s)); await p.keyboard.press('Shift'); await wait(p, 80); await back(); s = await st(); ok('Ergebnis → Lektion', is(s, 'school', 'Das Nachschwingen'), js(s)); await back(); s = await st(); ok('Lektion → Fehlerbild', is(s, 'school', 'Zu tief'), js(s)); await back(); s = await st(); ok('Fehlerbild → Auswahl', is(s, 'school', 'Was passiert bei dir?'), js(s)); await back(); s = await st(); ok('Auswahl → Training', is(s, 'train'), js(s));
    await nav(p, 'home'); await cl(p, 'sch.start1'); s = await st(); ok('Vom Start aus: Tiefe 1', is(s, 'school') && s.i === 1, js(s)); await back(); s = await st(); ok('… ein Schritt zurück zu Start', is(s, 'home') && s.i === 0, js(s));
    // Neuladen in der Übung, dann Beenden und Zurück
    await nav(p, 'train'); await cl(p, 'sch.open'); await cl(p, 'sch.lesson', 'aim'); await cl(p, 'sch.start'); await p.locator('.deck [data-act="g.hit"]').first().click(); await wait(p, 100); await p.reload(); await wait(p, 500); await p.keyboard.press('Shift'); await wait(p, 120); s = await st(); ok('Neuladen in der Übung: Verlauf passt', is(s, 'game') && s.i === 4, js(s));
    await play(p); await p.keyboard.press('Shift'); await wait(p, 80); await back(); s = await st(); ok('… Ergebnis → Lektion', is(s, 'school', 'Blick und Zielen'), js(s)); await back(); s = await st(); ok('… Lektion → Übersicht', is(s, 'school', 'Technik-Schule'), js(s));
    // Tab-Leiste und Hilfe
    await cl(p, 'sch.lesson', 'grip'); await nav(p, 'stats'); s = await st(); ok('Tab aus der Lektion: Tiefe 1', is(s, 'stats') && s.i === 1, js(s)); await back(); s = await st(); ok('… Zurück zu Start', is(s, 'home') && s.i === 0, js(s)); await nav(p, 'train'); await cl(p, 'sch.open'); s = await st(); ok('Danach beginnt die Schule wieder bei der Übersicht', is(s, 'school', 'Technik-Schule') && s.i === 2, js(s));
    ok('Zurück: keine Fehler', !p.errs.length, p.errs.join(' | ')); await p.context().close();
  }

  /* ================= 6. Neuigkeiten ================= */
  for (const [nm, url] of [['Artifact', URL_AI], ['PWA', URL_PI]]) for (const locale of ['de-DE', 'en-GB']) {
    const p = await dev({ url, locale }); await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('oche.v1')); s.profile.news = 10; localStorage.setItem('oche.v1', JSON.stringify(s)); }); await p.reload(); await wait(p, 450);
    const n = await p.locator('.news-list li').count(), x = n ? await p.locator('.news-list').innerText() : ''; ok(`Neu ab Stand 10 (${nm}, ${locale}): neuer Name und Technik-Schule`, n === 2 && /DartPath/.test(x) && /Technik-Schule|Technique school/.test(x), n + ' ' + x.slice(0, 60)); await cl(p, 'closeSheet'); await p.reload(); await wait(p, 400);
    ok(`Neu (${nm}, ${locale}): genau einmal`, !await p.locator('.news-list').count() && await p.evaluate(() => T.getS().profile.news === 12 && T.NEWS_VER === 12)); await p.context().close();
  }
  ok('Artifact ohne PWA-Teile, ohne alert/confirm/prompt in der Schule', (() => { const a = fs.readFileSync(path.join(DEV, 'src/school.js'), 'utf8') + fs.readFileSync(path.join(DEV, 'src/school_fig.js'), 'utf8'); return !/\b(alert|confirm|prompt)\(|download|<a |https?:|getUserMedia|supabase/i.test(a); })());

  /* ================= 7. Layout und Kontrast ================= */
  const src = fs.readFileSync(path.join(DEV, 'qa/contrast.js'), 'utf8'), measure = 'window.__cr = ' + src.slice(src.indexOf('() => {'), src.indexOf('\n(async')).trim().replace(/;$/, '');
  for (const [w, h, scheme, locale] of [[320, 568, 'dark', 'de-DE'], [320, 568, 'light', 'en-GB'], [360, 740, 'light', 'de-DE'], [390, 844, 'dark', 'en-GB'], [667, 375, 'dark', 'de-DE'], [844, 390, 'light', 'en-GB'], [768, 1024, 'light', 'de-DE'], [1180, 820, 'dark', 'de-DE']]) {
    const p = await dev({ vp: { width: w, height: h }, scheme, locale }), bad = []; await p.evaluate(measure);
    const look = async (n, shot) => {
      const x = await p.evaluate(() => {
        const v = document.querySelector('#view'), f = [], W = innerWidth, vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
        if (document.documentElement.scrollWidth > W || v.scrollWidth > v.clientWidth + 1) f.push('Überlauf');
        for (const e of v.querySelectorAll('button, summary')) if (vis(e)) { const r = e.getBoundingClientRect(); if (r.height < 43.5 || r.width < 43.5) f.push(`klein ${Math.round(r.width)}×${Math.round(r.height)} ${e.dataset.act || e.className}`); if (e.scrollWidth > e.clientWidth + 1) f.push('Text breiter ' + e.textContent.trim().slice(0, 20)); }
        for (const c of v.querySelectorAll('.card, .sf-pick, .train-item, .btn')) { const a = c.getBoundingClientRect(); if (vis(c)) for (const e of c.querySelectorAll('p, b, h2, span, dd, svg.sf')) { const r = e.getBoundingClientRect(); if (r.width && !e.closest('.sr') && (r.right > a.right + 1 || r.left < a.left - 1)) { f.push('ragt heraus ' + e.textContent.trim().slice(0, 20)); break; } } }
        const s = v.querySelector('svg.sf'); if (s) { const r = s.getBoundingClientRect(); if (r.height > innerHeight * .8 || r.width < 180) f.push(`Zeichnung ${Math.round(r.width)}×${Math.round(r.height)}`); const V = s.viewBox.baseVal; for (const e of s.querySelectorAll(':scope > text')) { const q = e.getBBox(); if (q.x < 0 || q.x + q.width > V.width || q.y < 0 || q.y + q.height > V.height) f.push('Beschriftung abgeschnitten ' + e.textContent); } }
        const d = v.querySelector(':scope > .deck'); if (d && d.getBoundingClientRect().bottom > innerHeight + 1) f.push('Tasten unter dem Rand');
        return f.concat(window.__cr().map(c => 'Kontrast ' + c));
      });
      if (x.length) bad.push(n + ': ' + x.join(', ')); if (shot) await p.screenshot({ path: SHOT + `${n}-${w}x${h}-${scheme}-${locale.slice(0, 2)}.png` });
    };
    await look('start'); await p.evaluate(() => T.go('train')); await look('training', 1); await p.evaluate(() => T.schOpen('list', undefined, true)); await look('liste', 1);
    for (const hand of ['r', 'l']) { await p.evaluate(x => { T.getS().profile.tech.hand = x; }, hand); for (const id of await p.evaluate(() => T.LESSON_IDS)) { await p.evaluate(id => { T.go('train'); T.schOpen('lesson', id, true); document.querySelector('.sch-src').open = true; }, id); await look(id + hand, hand === 'r'); } }
    await p.evaluate(() => { T.go('train'); T.schOpen('faults', undefined, true); }); await look('auswahl', 1); for (const id of await p.evaluate(() => T.FAULTS.map(f => f[0]))) { await p.evaluate(id => T.schOpen('fault', id), id); await look('f-' + id, id === 'left' || id === 'pain'); await p.evaluate(() => T.ACT['sch.back']()); }
    for (const id of ['setup', 'aim', 'double', 'practice']) { await p.evaluate(id => T.startGame(T.freeCfg('tech', { k: id })), id); await wait(p, 60); await look('spiel-' + id, id === 'double'); } await play(p); await wait(p, 100); await look('ergebnis', 1);
    ok(`Layout ${w}×${h} ${scheme} ${locale}`, !bad.length && !p.errs.length, bad.concat(p.errs).slice(0, 8).join(' | ')); await p.context().close();
  }
  await b.close(); M.close && M.close();
  console.log(R.join('\n')); const bad = R.filter(x => x.startsWith('FAIL')).length; console.log(`${R.length - bad} von ${R.length} Prüfungen bestanden`); process.exit(bad ? 1 : 0);
})().catch(e => { console.log(R.join('\n')); console.log('ABBRUCH ' + e.stack); process.exit(1); });

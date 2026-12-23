// QA Phase I (unabhängige Prüfung), ergänzt phase_i.js: alle 15 Spiele über die neue Auswahl mit denselben Konfigurationen wie vor Phase I
// (test/fixtures/phase_i_cfgs.json, aufgezeichnet mit Commit 857e271), durchgespielt bis Ergebnis, Statistik, Revanche; Doppel-Tipps, Fokus, Neuladen,
// „Nochmal wie zuletzt“ in Randfällen, Update alter Stände (mit und ohne Konto), Artifact-Inhalt, Darstellung mit 360×640 und 130 % Schrift.
const { chromium } = require('playwright');
const { spawnSync } = require('child_process');
const fs = require('fs'), path = require('path');
const { DEV, APP_HTML, out } = require('./env');
const { testHtml } = require('../qa/harness');
const { mock } = require('./mock_supabase');
const DEMO = require('../qa/demo');
const FIX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/phase_i_cfgs.json'), 'utf8'));
const R = []; const ok = (n, c, x = '') => { R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' && x != null ? ' – ' + x : '')); if (process.env.V) console.log(R[R.length - 1]); };
const SHOT = out('qa_phase_i');
const wait = (p, ms = 120) => p.waitForTimeout(ms);
const EXTRA = ['PR', 'GM_LIST', 'dartToken', 'dispatch', 'NEWS_VER', 'PROF', 'go', 'switchProfile', 'careerGames', 'closeLayer', 'AC', 'acSync', 'acBases'];
const GAMES = ['x01', 'cricket', 'botlad', 'killer', 'halveit', 'shanghai', 'konter', 'clock', 'atc', 'drill', 'bobs', 'droute', 'ladder', 'random', 'score100'];
const NOSOLO = ['x01', 'cricket', 'killer', 'konter'];

/* Spielt das laufende Spiel im Browser zu Ende (Bots über die App, Menschen über dieselben Eingänge wie die Tasten) */
const AUTOPLAY = async () => {
  const rnd = T.mulberry32(5), tick = () => new Promise(r => setTimeout(r, 0)); let n = 0;
  while (T.getRoute() === 'game' && n++ < 8000) {
    const G = T.getG(); if (!G) break;
    if (G.finishing) { await new Promise(r => setTimeout(r, 20)); continue; }
    const c = G.cfg, k = G.ui.ask;
    if (k) { const cd = k.cds && k.cd == null; T.ACT[cd ? 'g.cd' : 'g.dd'](String((cd ? k.cds : k.dds || [1])[0])); await tick(); continue; }
    if (G.ui.hold) { T.ACT['mp.fast'](); await tick(); continue; }
    if (c.players && c.players[G.st.cur].k === 'bot') { await tick(); continue; }
    const a = T.active(G.st, c), hit = rnd() < .6, dart = s => { T.dartToken(s); };
    if (c.type === 'party') {
      if (c.mode === 'bobs') T.dispatch({ k: 'hpr', h: Math.floor(rnd() * 3) });
      else if (c.mode === 'drill' || c.mode === 'atc') T.dispatch({ k: 'hit', v: hit ? 'HIT' : 'MISS' });
      else dart(hit ? T.PR[c.mode].aim(G.st, c, G.st.cur) || 'S20' : 'S1');
    } else if (a.c.type === 'bobs27') T.dispatch({ k: 'hpr', h: 1 });
    else if (/^hit_miss/.test(a.c.params.input)) T.dispatch({ k: 'hit', v: hit ? 'HIT' : 'MISS' });
    else {
      const rem = a.st.rem, co = rem && T.CHECKOUTS[rem];
      if (c.type === 'match') T.dispatch(co && hit ? { k: 'visit', s: rem, cd: co.split(' ').length, dd: 1 } : { k: 'visit', s: rem > 120 ? 60 : rem > 20 ? 1 : 0, dd: 0 });
      else dart(co && hit ? co.split(' ')[0] : rem == null || rem > 60 ? 'T20' : 'S1');
    }
    await tick();
  }
  const s = T.getS().sessions;
  return { route: T.getRoute(), n: s.length, mode: s.length ? s[s.length - 1].mode : '', d: s.length ? s[s.length - 1].sm.d : 0, career: T.careerGames() };
};

(async () => {
  const URL = await testHtml(EXTRA), URL_I = await testHtml(EXTRA, undefined, { intro: true });
  const b = await chromium.launch();
  const open = async (opts = {}, seed, url = URL, delay = 0) => {
    const ctx = await b.newContext({ locale: 'de-DE', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, ...opts });
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.addInitScript(d => { window.__ocheBotDelay = d; }, delay);
    await p.goto(url); await wait(p, 250);
    if (seed) { await p.evaluate(DEMO, seed); await p.reload(); await wait(p, 300); }
    return p;
  };
  const sel = (a, arg) => `[data-act="${a}"]${arg != null ? `[data-arg="${arg}"]` : ''}:not(.scrim):visible`;
  const cl = async (p, a, arg) => { await p.locator(sel(a, arg)).first().click({ timeout: 6000 }); await wait(p, 60); };
  const tab = async (p, r) => { await p.locator(`#nav [data-arg="${r}"]`).click({ timeout: 6000 }); await wait(p, 60); };
  const st = p => p.evaluate(() => { const q = s => document.querySelector(s), G = T.getG(); return { r: T.getRoute(), gm: (q('.gm-bar') || { dataset: {} }).dataset.gm || '', pick: !!q('.play-pick'), pl: [...document.querySelectorAll('.plist .pnm b')].map(x => x.textContent.trim()).join(), vs: (q('.vs-seg [aria-pressed="true"]') || { dataset: {} }).dataset.arg || '', lay: document.querySelectorAll('#layer .sheet, #layer .dlg').length, G: G ? (G.cfg.players || []).map(x => x.k + ':' + x.nm).join() || 'solo' : '', cur: [...document.querySelectorAll('#nav [aria-current="page"]')].map(e => e.dataset.arg).join() }; });
  const quit = async p => { await p.evaluate(() => { T.ACT['g.close'](); }); await wait(p, 100); const d = p.locator('.dlg .btn.danger'); if (await d.count()) await d.click(); await wait(p, 200); await p.evaluate(() => { if (T.getRoute() === 'result') T.go('home'); }); };
  const guest = async (p, nm) => { await p.fill('#mpName', nm); await cl(p, 'mp.add'); };

  /* ---------- 1. Alle Spiele: gleiche Konfiguration wie vor Phase I, spielbar bis Ergebnis, Statistik, Revanche ---------- */
  await Promise.all([0, 1, 2, 3].map(async w => {
    for (const m of GAMES.filter((_, i) => i % 4 === w)) for (const line of m === 'botlad' ? ['x'] : ['solo', 'gast', 'bot', 'gast+bot']) {
      const p = await open(), id = `${m}/${line}`;
      await tab(p, 'play'); await cl(p, 'mp.gm', m); await wait(p, 320);   // außerhalb des Doppel-Tipp-Schutzes (300 ms): bei „100 Darts“ liegt „Start“ direkt unter der Karte
      if (line === 'bot') await cl(p, 'mp.vs', 'bot');
      if (line.startsWith('gast')) { await guest(p, 'Robin'); if (line === 'gast+bot') { await cl(p, 'mp.botSheet', '-1'); await cl(p, 'mp.botOk'); } }
      if (m === 'x01') await cl(p, 'mp.opt', 'legs=2');
      if (line === 'solo' && NOSOLO.includes(m)) { ok(`${id}: allein gesperrt mit Grund`, await p.locator(sel('mp.start')).isDisabled() && (await p.locator('#pfWhy').innerText()).length > 5); await p.context().close(); continue; }
      if (!['solo', 'x'].includes(line)) await cl(p, 'mp.opt', 'startMode=fix');
      await p.evaluate(() => { Math.random = T.mulberry32(77); });
      if (m === 'botlad') await cl(p, 'lad.go', '0'); else await cl(p, 'mp.start');
      const c = await p.evaluate(() => JSON.stringify(T.getG().cfg)); ok(`${id}: Konfiguration wie vor Phase I`, c === FIX[id], c === FIX[id] ? '' : c.slice(0, 200));
      const r = await p.evaluate(AUTOPLAY); ok(`${id}: bis zum Ergebnis gespielt, zählt einmal in der Statistik`, r.route === 'result' && r.n === 1 && r.career === 1 && r.d > 0, JSON.stringify(r));
      if (r.route === 'result') {
        const a = await p.evaluate(() => ['mp.rematch', 'p.again', 'res.again'].find(a => document.querySelector(`[data-act="${a}"]`))); await cl(p, a);
        const same = await p.evaluate(j => { const a = JSON.parse(j), g = T.getG(); if (!g) return 'kein Spiel'; const c = JSON.parse(JSON.stringify(g.cfg)), n = (a.players || []).length; if (n > 1 && c.params.first !== (a.params.first + 1) % n) return 'Anwurf ' + c.params.first; for (const x of [a, c]) for (const k of ['first', 'seq', 'nums', 'starts']) delete x.params[k]; return JSON.stringify(a) === JSON.stringify(c) ? '' : JSON.stringify(c).slice(0, 200); }, c);
        ok(`${id}: Revanche mit denselben Regeln, Anwurf wechselt`, same === '', same);
      }
      if (p.errs.length) ok(`${id}: keine Fehler`, false, p.errs.join(' | ')); await p.context().close();
    }
  }));

  /* ---------- 2. Doppel-Tipp: der zweite Tipp darf nicht schon den neuen Bildschirm bedienen ---------- */
  for (const [touch, w, h] of [[true, 390, 844], [true, 360, 640], [false, 844, 390]]) {
    const p = await open({ hasTouch: touch, isMobile: touch, viewport: { width: w, height: h } }, {}, URL, 100000), bad = [];
    const dbl = async (loc, fx = .7) => { await loc.scrollIntoViewIfNeeded(); await wait(p, 60); const q = await loc.boundingBox(), x = q.x + q.width * fx, y = q.y + q.height / 2; if (touch) { await p.touchscreen.tap(x, y); await wait(p, 90); await p.touchscreen.tap(x, y); } else await p.mouse.dblclick(x, y, { delay: 20 }); await wait(p, 350); };
    await tab(p, 'play'); await cl(p, 'mp.gm', 'x01'); await guest(p, 'Robin');
    for (const m of GAMES) {
      await wait(p, 320); await tab(p, 'play'); await dbl(p.locator(`.play-pick [data-act="mp.gm"][data-arg="${m}"]`));
      const s = await st(p); if (s.r !== 'play' || s.gm !== m || s.lay || s.G || (m !== 'botlad' && (s.pl !== 'Alex,Robin' || s.vs !== 'mp'))) { bad.push(m + ' ' + JSON.stringify(s)); break; }
    }
    ok(`Doppel-Tipp auf jedes Spiel (${w}×${h}): nur das Spiel gewählt, Spieler bleiben`, !bad.length, bad.join());
    await wait(p, 320); await dbl(p.locator('.gm-bar'), .5); ok(`Doppel-Tipp auf „Anderes Spiel“ (${w}×${h}): Auswahl offen`, (await st(p)).pick, JSON.stringify(await st(p)));
    // zwei Tipps mit Abstand bleiben zwei Tipps
    await cl(p, 'mp.gm', 'cricket'); await wait(p, 320); await cl(p, 'mp.vs', 'bot'); ok(`Bewusster zweiter Tipp wirkt (${w}×${h})`, (await st(p)).vs === 'bot'); await cl(p, 'mp.vs', 'mp');
    await p.evaluate(() => { T.getS().profile.lastMatch = { vs: 'mp', players: [{ k: 'me', nm: 'Alex' }, { k: 'guest', nm: 'Robin' }], start: 501, dOut: 'on', dIn: 'off', fmt: 'ft', legs: 3, sets: 0, startMode: 'fix', ts: 1 }; T.commit(); });
    await wait(p, 320); await tab(p, 'play'); await dbl(p.locator('[data-act="play.last"]')); const g = await p.evaluate(() => ({ e: T.getG() && T.getG().events.length, big: T.getG() && T.getG().ui.big, l: document.querySelectorAll('#layer .dlg, #layer .sheet').length }));
    ok(`Doppel-Tipp auf „Nochmal wie zuletzt“ (${w}×${h}): ein Match, nichts eingegeben`, g.e === 0 && !g.big && !g.l, JSON.stringify(g));
    ok(`2 keine Fehler (${w}×${h})`, !p.errs.length, p.errs.join(' | ')); await p.context().close();
  }

  /* ---------- 3. Tastatur, Neuladen, Tab-Wechsel, Profile, „Nochmal wie zuletzt“ ---------- */
  {
    const p = await open({}, {}, URL, 100000), foc = () => p.evaluate(() => document.activeElement.className + '|' + (document.activeElement.dataset.act || ''));
    await p.locator('#nav [data-arg="play"]').focus(); await p.keyboard.press('Enter'); await p.locator('[data-act="mp.gm"][data-arg="killer"]').focus(); await p.keyboard.press('Enter'); await wait(p);
    ok('Tastatur: Fokus steht nach der Wahl auf dem gewählten Spiel', /gm-bar/.test(await foc()) && (await st(p)).gm === 'killer', await foc());
    await p.keyboard.press('Enter'); await wait(p); ok('Tastatur: Enter führt zurück, Fokus auf dem Spiel', await p.evaluate(() => document.activeElement.dataset.arg) === 'killer' && (await st(p)).pick);
    await cl(p, 'mp.gm', 'cricket'); await guest(p, 'Robin'); await p.reload(); await wait(p, 300); ok('Neuladen im Setup: Start ohne Fehler', (await st(p)).r === 'home' && (await st(p)).cur === 'home');
    await tab(p, 'play'); await cl(p, 'mp.gm', 'cricket'); await guest(p, 'Robin'); await cl(p, 'pm.opt', 'v=ct'); await cl(p, 'mp.opt', 'startMode=fix'); await cl(p, 'mp.start');
    await p.evaluate(() => { T.dartToken('T20'); }); const g0 = await p.evaluate(() => JSON.stringify([T.getG().cfg, T.getG().events])); ok('Im Spiel ist die Leiste weg', !(await p.locator('#nav').isVisible()));
    await p.reload(); await wait(p, 350); ok('Neuladen im Spiel: gleiches Spiel, gleicher Stand', await p.evaluate(() => T.getG() && JSON.stringify([T.getG().cfg, T.getG().events])) === g0); await quit(p);
    // Regeln und Spieler je Spiel
    await tab(p, 'play'); await cl(p, 'mp.gm', 'shanghai'); await cl(p, 'pm.opt', 'rounds=20'); await guest(p, 'Kim'); await cl(p, 'play.pick'); await cl(p, 'mp.gm', 'clock'); await cl(p, 'pm.opt', 'v=double'); await tab(p, 'stats'); await tab(p, 'play'); await cl(p, 'mp.gm', 'shanghai');
    ok('Regeln und Spieler überstehen Spiel- und Tab-Wechsel', (await st(p)).pl === 'Alex,Kim' && await p.locator('[data-arg="rounds=20"][aria-pressed="true"]').count() === 1); await cl(p, 'play.pick'); await cl(p, 'mp.gm', 'clock'); ok('… je Spiel getrennt', await p.locator('[data-arg="v=double"][aria-pressed="true"]').count() === 1);
    // „Nochmal“ mit Bot
    await tab(p, 'home'); await cl(p, 'setup', 'bot'); await cl(p, 'mp.opt', 'startMode=fix'); await cl(p, 'mp.start'); const c0 = await p.evaluate(() => JSON.stringify(T.getG().cfg)); await quit(p);
    await tab(p, 'play'); await cl(p, 'mp.gm', 'killer'); await tab(p, 'play'); await cl(p, 'play.last'); ok('„Nochmal“ mit Bot: gleiche Stärke, gleiche Regeln', await p.evaluate(() => JSON.stringify(T.getG().cfg)) === c0); await quit(p);
    // eigener Name wie ein Gast
    await p.evaluate(() => { const S = T.getS(); S.profile.lastMatch = { ...S.profile.lastMatch, vs: 'mp', players: [{ k: 'me', nm: 'Alex' }, { k: 'guest', nm: 'Robin' }] }; S.profile.name = 'Robin'; T.commit(); }); await tab(p, 'play'); await cl(p, 'play.last');
    ok('„Nochmal“, wenn man inzwischen wie der Gast heißt: Setup mit Hinweis', (await st(p)).r === 'play' && !(await st(p)).G && (await st(p)).pl === 'Robin' && await p.locator('.toast').count() === 1, JSON.stringify(await st(p))); await p.evaluate(() => { T.getS().profile.name = 'Alex'; T.commit(); });
    // Ausbullen abbrechen
    await p.evaluate(() => { T.getS().profile.lastMatch.startMode = 'bull'; T.commit(); }); await tab(p, 'play'); await cl(p, 'play.last'); await p.keyboard.press('Escape'); await wait(p); const s1 = await st(p); ok('Ausbullen abgebrochen: kein Spiel, Auswahl bleibt', s1.pick && !s1.G && !s1.lay, JSON.stringify(s1));
    // Profilwechsel hin und zurück
    await tab(p, 'home'); await cl(p, 'prof.open'); await cl(p, 'prof.new'); await p.fill('#profName', 'Kim'); await cl(p, 'prof.create'); await wait(p, 300); ok('Neues Profil: kein fremdes „Nochmal“, keine Sitzungen', await p.evaluate(() => !T.getS().profile.lastMatch && T.careerGames() === 0));
    await p.evaluate(() => T.switchProfile('main')); await wait(p, 300); await tab(p, 'play'); await p.evaluate(() => { T.getS().profile.lastMatch.startMode = 'fix'; T.commit(); }); await cl(p, 'play.last'); ok('Zurück im Hauptprofil: „Nochmal“ startet wieder', (await st(p)).G === 'me:Alex,guest:Robin', (await st(p)).G); await quit(p);
    ok('Start: Knopf „Nochmal“ heißt wie auf „Spielen“', await (async () => { await tab(p, 'home'); return /^nochmal$/i.test((await p.locator('.quick-play [data-act="play.last"]').innerText()).trim()); })());
    ok('3 keine Fehler', !p.errs.length, p.errs.join(' | ')); await p.context().close();
  }

  /* ---------- 4. Update alter Stände: nur die Versionsnummer der Neuigkeiten ändert sich, mit und ohne Konto ---------- */
  const M = await mock(), cfg = path.join(SHOT, 'cfg.json'); fs.writeFileSync(cfg, JSON.stringify({ url: M.url, key: M.key }));
  { const r = spawnSync('python3', [path.join(DEV, 'tools/build.py'), '--out', path.join(SHOT, 'artifact.html')], { env: { ...process.env, OCHE_ACCT_CONFIG: cfg }, encoding: 'utf8' }); if (r.status) throw new Error(r.stderr); }
  const URL_K = await testHtml(EXTRA, path.join(SHOT, 'pwa-src.html'), { intro: true });
  for (const [name, url] of [['Artifact', URL_I], ['PWA mit Konto', URL_K]]) for (const news of [6, 7, 8]) {
    const p = await open({}, null, url); await p.evaluate(DEMO, {}); await p.reload(); await wait(p, 450);   // einmal laden: gespeicherter Stand wie bei echten Nutzern (verdichtet)
    const raw = await p.evaluate(v => { const s = JSON.parse(localStorage.getItem('oche.v1')); s.profile.news = v; s.profile.wk = '2999-01-01'; const r = JSON.stringify(s); localStorage.setItem('oche.v1', r); return r; }, news);
    await p.reload(); await wait(p, 450); const li = await p.locator('.news-list li').count(), txt = li ? await p.locator('.news-list').innerText() : '';
    const same = await p.evaluate(raw => { const a = JSON.parse(raw), b = JSON.parse(localStorage.getItem('oche.v1')); for (const x of [a, b]) { delete x.updatedAt; delete x.profile.news; } const k = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k])); return k.join(); }, raw);
    ok(`${name}, Stand ${news}: Daten unverändert`, same === '', same); ok(`${name}, Stand ${news}: Neuigkeiten passen`, li === (name === 'Artifact' ? 1 : 2) + 3 + (news < 7 ? 1 : 0) + (name !== 'Artifact' && news < 8 ? 1 : 0) && /Konto – freiwillig/.test(txt) === (name !== 'Artifact' && news < 8), li);
    await cl(p, 'closeSheet'); await p.reload(); await wait(p, 400); ok(`${name}, Stand ${news}: genau einmal`, await p.locator('.news-list').count() === 0); await p.context().close();
  }
  {
    // zwei Geräte: Gerät B ist noch nicht aktualisiert (news 8) – die Neuigkeit darf auf A nicht wiederkommen, Partien bleiben
    const mk = async u => { const p = await open({}, null, u); await p.evaluate(() => { window.__ocheSyncDelay = 100; const s = T.freshState(); s.profile.ob = 1; s.profile.news = 8; s.profile.wk = '2999-01-01'; localStorage.setItem('oche.v1', JSON.stringify(s)); }); await p.reload(); await wait(p, 350); await p.keyboard.press('Escape'); return p; };
    const until = async (p, f, arg) => { try { await p.waitForFunction(f, arg, { timeout: 9000, polling: 40 }); return true; } catch (e) { return false; } };
    const synced = p => until(p, () => T.AC.st === 'ok' && !T.AC.run && !T.AC.timer && T.acBases(T.PROF.cur).b.some(x => x.v === T.getS().sv && x.s.updatedAt === T.getS().updatedAt));
    const login = async (p, name) => { await p.evaluate(() => { T.closeLayer(); T.go('settings'); }); await cl(p, 'ac.open'); await p.fill('#acMail', 'i@example.com'); await cl(p, 'ac.send'); await until(p, () => T.AC.step === 'code' && !T.AC.busy); await p.fill('#acCode', M.codes['i@example.com'].c); await cl(p, 'ac.verify'); if (name) { await until(p, () => T.AC.step === 'name' && !T.AC.busy); await p.fill('#acName', name); await cl(p, 'ac.setname'); } await until(p, () => T.AC.step === 'me'); await synced(p); await p.evaluate(() => T.closeLayer()); };
    const play = p => p.evaluate(() => { const s = T.getS(), sm = T.emptySm(); sm.d = 9; sm.p = 100; sm.pd = 9; s.sessions.push({ id: 'q' + Math.random().toString(36).slice(2), ts: Date.now(), mode: 'x01', n: null, t: 'x', sm, v: [], res: {} }); T.commit(); });
    const a = await mk(URL_K); await login(a, 'QaTest'); await play(a); await synced(a); const c = await mk(await testHtml(EXTRA, path.join(SHOT, 'pwa-src.html'))); ok('Gerät B steht noch auf 8', await c.evaluate(() => T.getS().profile.news) === 8); await login(c); await play(c); await synced(c); await a.evaluate(() => { T.acSync({ pull: true }); }); await synced(a);
    ok('Konto-Abgleich: Partien beider Geräte da, Neuigkeit bleibt gesehen', await a.evaluate(() => T.careerGames() === 2 && T.getS().profile.news === 10), await a.evaluate(() => T.careerGames() + '/' + T.getS().profile.news));
    await tab(a, 'play'); await cl(a, 'mp.gm', 'cricket'); await guest(a, 'Robin'); await play(c); await synced(c); await a.evaluate(() => { T.acSync({ pull: true }); }); await synced(a); const s = await st(a); ok('Abgleich während des Setups: Spiel und Spieler bleiben', s.gm === 'cricket' && /Robin/.test(s.pl), JSON.stringify(s));
    ok('4 keine Fehler', !a.errs.length && !c.errs.length, a.errs.concat(c.errs).join(' | ')); await a.context().close(); await c.context().close();
  }

  /* ---------- 5. Artifact-Inhalt ---------- */
  { const m = fs.readFileSync(APP_HTML, 'utf8').match(/supabase|sb_publishable|acSync|ACCT_|oche\.acct|SpeechRecognition|getUserMedia|\b(?:alert|confirm|prompt)\(|<a [^>]*\bdownload\b|\.download\b/i); ok('Artifact: kein Konto-, Mikrofon-, Dialog- oder Download-Code', !m, m && m[0]); }

  /* ---------- 6. Darstellung: 360×640 und 130 % Schrift, volle Aufstellung, lange Namen ---------- */
  const look = p => p.evaluate(() => {
    const v = document.querySelector('#view'), o = [];
    if (v.scrollWidth > v.clientWidth || document.documentElement.scrollWidth > innerWidth) o.push('zu breit ' + [...document.querySelectorAll('#view *')].filter(e => e.getBoundingClientRect().right > v.getBoundingClientRect().right + 1 && !e.closest('svg, .gm-hero')).slice(0, 4).map(e => e.tagName + '.' + e.className + ' ' + e.textContent.trim().slice(0, 30)).join(', '));
    for (const e of document.querySelectorAll('#view button, #view input, #nav button')) {
      const r = e.getBoundingClientRect(); if (!r.width) continue; const nm = (e.dataset.act || e.id) + ' ' + (e.dataset.arg || '');
      if (e.offsetHeight < 44 || e.offsetWidth < 44) o.push(`klein ${nm} ${e.offsetWidth}×${e.offsetHeight}`);
      if (!(e.getAttribute('aria-label') || e.textContent || e.placeholder || '').trim()) o.push('ohne Namen ' + nm);
      for (const c of e.querySelectorAll('b, small, span')) { const q = c.getBoundingClientRect(); if (q.width && (q.left < r.left - 1 || q.right > r.right + 1 || q.bottom > r.bottom + 1 || q.top < r.top - 1)) o.push('ragt heraus ' + nm + ' „' + c.textContent.trim().slice(0, 20) + '“'); }
    }
    return o;
  });

  const NM = 'WWWWWWWWWWWWWWWWWWWW';
  await Promise.all([[320, 568, 'de-DE', 'light'], [360, 640, 'de-DE', 'dark'], [360, 640, 'en-GB', 'light'], [844, 390, 'de-DE', 'light'], [820, 1180, 'en-GB', 'dark']].map(async ([w, h, loc, theme]) => {
    for (const big of [false, true]) {
      const p = await open({ locale: loc, viewport: { width: w, height: h } }, { theme, name: NM }, URL, 100000), bad = [];
      await p.evaluate(() => { const S = T.getS(); S.profile.placement = { avg: 95, start: 250, ts: 1 }; S.profile.lastMatch = { vs: 'mp', players: [{ k: 'me', nm: 'W' }, { k: 'guest', nm: 'MMMMMMMMMMMMMMMMMMMM' }], start: 701, dOut: 'on', dIn: 'on', fmt: 'ft', legs: 5, sets: 3, startMode: 'rnd', ts: 1 }; for (const m of ['shanghai', 'halveit', 'droute', 'clock']) S.lastTrain[m] = '1.260 Punkte'; T.commit(); });
      const chk = async n => {
        await wait(p, 260);
        if (big) await p.evaluate(() => { if (document.querySelector('#view [data-gross]')) return; document.querySelector('#view').firstElementChild.dataset.gross = 1; const E = [...document.querySelectorAll('#view *, #nav *')].filter(e => !e.closest('svg')), F = E.map(e => parseFloat(getComputedStyle(e).fontSize)); E.forEach((e, i) => { e.style.fontSize = F[i] * 1.3 + 'px'; }); });
        (await look(p)).forEach(x => bad.push(n + ': ' + x)); await p.screenshot({ path: `${SHOT}${w}x${h}-${loc.slice(0, 2)}-${theme}${big ? '-gross' : ''}-${n}.png` });
        if (big) await p.evaluate(() => document.querySelectorAll('#nav *').forEach(e => { e.style.fontSize = ''; }));   // die Leiste wird nicht neu gezeichnet
      };
      await tab(p, 'play'); await chk('auswahl'); await p.evaluate(() => { document.querySelector('#view').scrollTop = 1e5; }); await chk('auswahl-unten');
      await tab(p, 'play'); await cl(p, 'mp.gm', 'x01'); await guest(p, 'MMMMMMMMMMMMMMMMMMMM'); await cl(p, 'mp.botSheet', '-1'); await cl(p, 'mp.botOk');
      for (const m of ['x01', 'konter', 'clock', 'droute', 'botlad']) { await tab(p, 'play'); await cl(p, 'mp.gm', m); await chk('setup-' + m); }
      await tab(p, 'train'); await chk('training'); await p.evaluate(() => { document.querySelector('#view').scrollTop = 1e5; }); await chk('training-unten');
      ok(`[${w}×${h} ${loc} ${theme}${big ? ' 130 %' : ''}] Auswahl, Setup, Training sauber`, !bad.length, bad.length + ': ' + bad.slice(0, 8).join(' | ')); if (p.errs.length) ok('6 keine Fehler', false, p.errs.join(' | ')); await p.context().close();
    }
  }));

  await b.close();
  console.log(R.join('\n'));
  const f = R.filter(x => x.startsWith('FAIL')).length;
  console.log(f ? `FAIL ${f} von ${R.length}` : `ALLE ${R.length} BESTANDEN`);
  process.exit(f ? 1 : 0);
})().catch(e => { console.log(R.filter(x => x.startsWith('FAIL')).join('\n')); console.log('ABBRUCH', e); process.exit(1); });

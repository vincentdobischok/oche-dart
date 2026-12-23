// Phase I: fünf Tabs mit Pfad, „Spielen“ in zwei Schritten (Auswahl → Spieler und Regeln), „Nochmal wie zuletzt“, Training nach Ziel,
// „Was ist neu“ genau einmal, Ansichten in DE/EN, hell/dunkel, 320 px bis Tablet und quer.
const { chromium } = require('playwright');
const { out } = require('./env');
const { testHtml } = require('../qa/harness');
const DEMO = require('../qa/demo');
const R = []; const ok = (n, c, x = '') => R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' ? ' – ' + x : ''));
const SHOT = out('phase_i');
const wait = (p, ms = 150) => p.waitForTimeout(ms);
const EXTRA = ['go', 'finishGame', 'NEWS_VER', 'GM_LIST', 'openLevel', 'switchProfile', 'chooseLang', 'dispatch', 'partyCfg', 'PROF'];
const GROUPS = { classic: ['x01', 'cricket', 'botlad'], party: ['killer', 'halveit', 'shanghai', 'konter'], duel: ['clock', 'atc', 'drill', 'bobs', 'droute', 'ladder', 'random', 'score100'] };

(async () => {
  const URL = await testHtml(EXTRA), URL_I = await testHtml(EXTRA, undefined, { intro: true });
  const b = await chromium.launch();
  const open = async (url = URL, opts = {}, seed = {}) => {
    const ctx = await b.newContext({ locale: 'de-DE', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, ...opts });
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') p.errs.push(m.text()); });
    await p.addInitScript(() => { window.__ocheBotDelay = 100000; });
    await p.goto(url); await wait(p, 300);
    if (seed) { await p.evaluate(DEMO, seed); await p.reload(); await wait(p, 400); }
    return { ctx, p };
  };
  const sel = (a, arg) => (arg != null ? `[data-act="${a}"][data-arg="${arg}"]` : `[data-act="${a}"]`) + ':not(.scrim):visible';
  const act = async (p, a, arg) => { try { await p.locator(sel(a, arg)).first().click({ timeout: 6000 }); } catch (e) { await p.screenshot({ path: SHOT + 'FEHLER.png' }); throw e; } await wait(p, 120); };
  const tab = async (p, r) => { await p.locator(`#nav [data-arg="${r}"]`).click(); await wait(p, 120); };
  const route = p => p.evaluate(() => T.getRoute());
  const cur = p => p.evaluate(() => [...document.querySelectorAll('#nav [aria-current="page"]')].map(e => e.dataset.arg).join());
  const isPick = p => p.locator('.play-pick').count().then(n => n === 1);
  const gm = p => p.evaluate(() => (document.querySelector('.gm-bar') || { dataset: {} }).dataset.gm || '');
  const names = p => p.$$eval('.plist .pnm b', e => e.map(x => x.textContent.trim()).join(','));
  const quit = async p => { await p.evaluate(() => { T.ACT['g.close'](); }); await wait(p, 150); const d = p.locator('.dlg .btn.danger'); if (await d.count()) await d.click(); await wait(p, 250); };
  const game = p => p.evaluate(() => { const g = T.getG(); return g ? { t: g.cfg.type, m: g.cfg.mode, pl: (g.cfg.players || []).map(x => x.k + ':' + x.nm).join(), s: g.cfg.params.start, f: g.cfg.params.fmt, l: g.cfg.params.legs } : null; });

  /* ---------- 1. Tabs und Pfad ---------- */
  {
    const { ctx, p } = await open();
    ok('Tabs: Start · Pfad · Spielen · Training · Statistik', (await p.$$eval('#nav button', e => e.map(x => x.dataset.arg + ':' + x.innerText.trim()).join())) === 'home:Start,path:Pfad,play:Spielen,train:Training,stats:Statistik');
    for (const r of ['path', 'play', 'train', 'stats', 'home']) { await tab(p, r); ok(`Tab ${r}: öffnet und ist allein markiert`, await route(p) === r && await cur(p) === r); }
    ok('Start behält die Pfad-Karte', await p.locator('.hero-card [data-act="nav"][data-arg="path"]').count() === 1);
    await tab(p, 'path'); ok('Pfad: kein Zurück-Pfeil in der Kopfzeile', await p.locator('.topbar .icon-btn').count() === 0);
    const n = await p.evaluate(() => +document.querySelector('.node.current, [id^="node-"] .hit[data-act="openLevel"]').closest('[id^="node-"]').id.slice(5));
    await p.evaluate(n => T.openLevel(n), n); await act(p, 'startLevel'); ok('Level startet aus dem Pfad', await route(p) === 'game' && !(await p.locator('#nav').isVisible()));
    await quit(p); ok('Level sofort beendet: zurück im Pfad', await route(p) === 'path' && await cur(p) === 'path', await route(p));
    await p.evaluate(n => { T.startGame(T.levelCfg(n)); T.dispatch({ k: T.getG().cfg.params.input === 'visit' ? 'visit' : 'hit', s: 60, v: 'MISS' }); T.finishGame(true); }, n); await wait(p, 250);
    ok('Level-Ergebnis → „Zum Pfad“', await p.locator(sel('nav', 'path')).count() === 1); await act(p, 'nav', 'path'); ok('Rücksprung aus dem Ergebnis markiert den Pfad-Tab', await route(p) === 'path' && await cur(p) === 'path');
    await tab(p, 'home'); await act(p, 'nav', 'settings'); ok('Einstellungen: Tab „Start“ markiert', await cur(p) === 'home');
    ok('1 keine Fehler', !p.errs.length, p.errs.join(' | ')); await ctx.close();
  }

  /* ---------- 2. Spielauswahl → Setup ---------- */
  {
    const { ctx, p } = await open();
    await tab(p, 'play');
    ok('Schritt 1: Auswahl ohne Spieler, Regeln und Start-Knopf', await isPick(p) && await p.locator('.plist, .play-foot, .po-card, .vs-seg').count() === 0);
    ok('Horizontale Modus-Leiste entfällt', await p.locator('.gm-row').count() === 0);
    const g = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.gm-g')].map(s => [s.id.slice(3), [...s.querySelectorAll('[data-act="mp.gm"]')].map(e => e.dataset.arg)])));
    ok('Gruppen Klassiker, Party, Trainingsduelle', JSON.stringify(g) === JSON.stringify(GROUPS), JSON.stringify(g));
    ok('Alle bisherigen Spiele erreichbar', await p.evaluate(() => { const a = [...document.querySelectorAll('[data-act="mp.gm"]')].map(e => e.dataset.arg); return a.length === T.GM_LIST.length && T.GM_LIST.every(m => a.includes(m)); }));
    ok('Karten: Symbol, Name, Erklärung', await p.evaluate(() => [...document.querySelectorAll('[data-act="mp.gm"]')].every(e => { const u = e.querySelector('use'); return u && document.querySelector(u.getAttribute('href')) && e.querySelector('b').textContent.trim() && e.querySelector('small').textContent.trim().length > 5; })));
    ok('Ohne letztes Match kein „Nochmal wie zuletzt“', await p.locator('[data-act="play.last"]').count() === 0);
    await act(p, 'mp.gm', 'x01'); await p.fill('#mpName', 'Robin'); await act(p, 'mp.add'); await act(p, 'mp.botSheet', '-1'); await act(p, 'mp.botOk');
    const who = await names(p); ok('Schritt 2: Spieler gewählt', who.split(',').length === 3 && who.includes('Robin'), who);
    const bad = [];
    for (const m of Object.values(GROUPS).flat()) {
      await act(p, 'play.pick'); if (!(await isPick(p))) bad.push(m + ': keine Auswahl');
      ok(`${m}: Fokus und Blick bleiben beim letzten Spiel`, await p.evaluate(() => { const e = document.activeElement, r = e.getBoundingClientRect(), v = document.querySelector('#view').getBoundingClientRect(); return e.dataset.act === 'mp.gm' && r.top >= v.top - 1 && r.bottom <= v.bottom + 1; }));
      await act(p, 'mp.gm', m);
      if (await gm(p) !== m || await cur(p) !== 'play') bad.push(m + ': ' + await gm(p));
      if (m === 'botlad') { if (!(await p.locator('.lad-card').count()) || await p.locator('.plist, .vs-seg').count()) bad.push('botlad: Ansicht'); }
      else if (await names(p) !== who) bad.push(m + ': Spieler ' + await names(p));
    }
    ok('Alle Spiele: Auswahl → Setup → zurück, Spieler bleiben erhalten (auch nach der Bot-Leiter)', !bad.length, bad.join(' | '));
    ok('Setup nennt Regeln und Zusammenfassung', await p.locator('.po-card').count() === 1 && await p.locator('.play-foot [data-act="mp.start"]').isEnabled());
    ok('Zurück ist doppelt da: Pfeil und „Anderes Spiel“', await p.locator('[data-act="play.pick"]').count() === 2 && (await p.locator('.topbar [data-act="play.pick"]').getAttribute('aria-label')) === 'Zurück zur Spielauswahl' && /anderes Spiel/.test(await p.locator('.gm-bar').getAttribute('aria-label')));
    await tab(p, 'play'); ok('Tab „Spielen“ im Setup führt zur Auswahl', await isPick(p));
    await tab(p, 'home'); await tab(p, 'play'); await act(p, 'mp.gm', 'killer'); ok('Entwurf übersteht Tab-Wechsel', await names(p) === who);
    await p.evaluate(() => T.chooseLang('en')); await wait(p); ok('Sprachwechsel bleibt im Setup', await gm(p) === 'killer' && /Change game/.test(await p.locator('.gm-bar').innerText())); await p.evaluate(() => T.chooseLang('de')); await wait(p);
    await act(p, 'mp.start'); ok('Start aus Schritt 2', (await game(p)).m === 'killer' && (await game(p)).pl.split(',').length === 3); await quit(p);
    await tab(p, 'play'); await act(p, 'mp.gm', 'cricket'); await p.locator('[data-act="mp.del"]').last().click(); await wait(p); await p.locator('[data-act="mp.del"]').last().click(); await wait(p);
    ok('Cricket allein: gesperrt, ohne „Allein spielen“', await p.locator('[data-act="mp.start"]').isDisabled() && !/allein/i.test(await p.locator('.play-foot').innerText()));
    await act(p, 'play.pick'); await act(p, 'mp.gm', 'bobs'); ok('Bob’s 27 allein: „Allein spielen“', /allein spielen/i.test(await p.locator('[data-act="mp.start"]').innerText())); await act(p, 'mp.start'); ok('… startet solo', (await game(p)).m === 'bobs' && !(await game(p)).pl); await quit(p);
    ok('2 keine Fehler', !p.errs.length, p.errs.join(' | ')); await ctx.close();
  }

  /* ---------- 3. Nochmal wie zuletzt ---------- */
  {
    const { ctx, p } = await open();
    await act(p, 'prof.open'); await act(p, 'prof.new'); await p.fill('#profName', 'Kim'); await act(p, 'prof.create'); await wait(p, 300);
    await act(p, 'prof.open'); await act(p, 'prof.switch', 'main'); await wait(p, 300);
    const kid = await p.evaluate(() => T.PROF.list.find(x => x.nm === 'Kim').id);
    await tab(p, 'play'); await act(p, 'mp.gm', 'x01'); await act(p, 'mp.addProf', kid); await p.fill('#mpName', 'Robin'); await act(p, 'mp.add');
    await act(p, 'mp.opt', 'start=301'); await act(p, 'mp.opt', 'fmt=bo'); await act(p, 'mp.opt', 'legs=5'); await act(p, 'mp.opt', 'startMode=fix'); await act(p, 'mp.start');
    const G0 = JSON.stringify(await game(p)); await quit(p); await tab(p, 'home');
    await tab(p, 'play'); await act(p, 'mp.gm', 'shanghai'); await act(p, 'play.pick');   // anderes Spiel im Entwurf darf nicht stören
    const top = await p.evaluate(() => { const f = document.querySelector('.play-pick').firstElementChild; return f.dataset.act + '|' + f.innerText.replace(/\s+/g, ' '); });
    ok('„Nochmal wie zuletzt“ ganz oben mit Spiel und Spielern', /^play\.last\|.*X01 · 301 · Best of 5 Legs .*Kim · Robin/i.test(top), top);
    await act(p, 'play.last'); ok('… startet mit einem Tipp dasselbe Match', JSON.stringify(await game(p)) === G0, G0); await quit(p);
    // Gast ohne gespeicherte Bilanz: Match startet trotzdem gleich
    await p.evaluate(() => { T.getS().vs.guests = {}; T.commit(); }); await tab(p, 'play'); await act(p, 'play.last'); ok('… auch mit entferntem Gast', JSON.stringify(await game(p)) === G0); await quit(p);
    // Ausbullen
    await p.evaluate(() => { T.getS().profile.lastMatch.startMode = 'bull'; T.commit(); }); await tab(p, 'play'); await act(p, 'play.last');
    ok('… mit Ausbullen: Frage kommt über der Auswahl', await p.locator('.sheet .bull-row').count() === 3); await act(p, 'mp.bull', '1'); ok('… danach startet es', (await game(p)).pl === JSON.parse(G0).pl); await quit(p);
    // Entwurf enthält Kim, dann wird das Profil gelöscht
    await tab(p, 'play'); await act(p, 'mp.gm', 'x01'); const before = await names(p);
    await tab(p, 'home'); await act(p, 'prof.open'); await act(p, 'prof.del', kid); await p.locator('.dlg .btn.danger').click(); await wait(p, 300); await p.keyboard.press('Escape'); await wait(p, 200);
    await tab(p, 'play'); await act(p, 'mp.gm', 'x01'); ok('Gelöschtes Profil verschwindet aus dem Entwurf', before.includes('Kim') && await names(p) === 'Alex,Robin', before + ' → ' + await names(p));
    await tab(p, 'play'); await act(p, 'play.last'); ok('Gelöschtes Profil: kein stiller Start, Spieler prüfen', await route(p) === 'play' && await gm(p) === 'x01' && await names(p) === 'Alex,Robin' && /prüfen/.test(await p.locator('.toast').innerText()) && await p.locator('[data-arg="start=301"][aria-pressed="true"]').count() === 1, await names(p));
    await p.screenshot({ path: SHOT + 'last-geloescht.png' });
    await act(p, 'mp.opt', 'startMode=fix'); await act(p, 'mp.start'); await quit(p); await tab(p, 'play'); await act(p, 'play.last'); ok('… nach neuem Start wieder ein Tipp', (await game(p)).pl === 'me:Alex,guest:Robin'); await quit(p);
    // Profilwechsel verwirft den Entwurf
    await tab(p, 'home'); await act(p, 'prof.open'); await act(p, 'prof.new'); await p.fill('#profName', 'Lu'); await act(p, 'prof.create'); await wait(p, 300);
    await tab(p, 'play'); ok('Anderes Profil: kein fremdes letztes Match', await p.locator('[data-act="play.last"]').count() === 0); await act(p, 'mp.gm', 'x01'); ok('Anderes Profil: Entwurf beginnt mit ihm allein', await names(p) === 'Lu', await names(p));
    ok('3 keine Fehler', !p.errs.length, p.errs.join(' | ')); await ctx.close();
  }

  /* ---------- 4. Direkteinstiege, Revanche, Training ---------- */
  {
    const { ctx, p } = await open();
    await act(p, 'setup', 'cricket'); ok('Start-Kachel Cricket → Setup', await gm(p) === 'cricket');
    await tab(p, 'home'); await act(p, 'setup', 'mp'); ok('Start-Kachel Multiplayer → X01-Setup (auch nach Cricket)', await gm(p) === 'x01' && await p.locator('.play-foot').count() === 1 && await p.locator('[data-act="mp.vs"][data-arg="mp"][aria-pressed="true"]').count() === 1);
    await tab(p, 'home'); await act(p, 'setup', 'bot'); ok('Start-Kachel Gegen Bot → X01 mit Bot', await gm(p) === 'x01' && /Bot/i.test(await names(p)) && await p.locator('[data-act="mp.start"]').isEnabled());
    await tab(p, 'home'); await act(p, 'setup', 'botlad'); ok('Start-Kachel Bot-Leiter → Leiter', await gm(p) === 'botlad' && await p.locator('.lad-card').count() === 1);
    await tab(p, 'home'); await act(p, 'setup', 'party'); ok('Start-Kachel Party → Auswahl beim Abschnitt Party', await isPick(p) && await p.evaluate(() => { const r = document.querySelector('#gm-party').getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight / 2; }));
    await tab(p, 'train');
    const tr = await p.evaluate(() => [...document.querySelectorAll('.train-g')].map(s => s.querySelector('h2').textContent + ':' + [...s.querySelectorAll('.train-item')].map(e => e.dataset.arg).join('+')).join('|'));
    ok('Training gruppiert', tr === 'Technik:school+|Vorbereiten:warmup+placement|Scoring:score100|Doppel:doubles+bobs+droute|Checkout:checkout+quiz|Treffsicherheit:clock+shanghai+halveit|Matchpraxis:x01', tr);
    ok('Training ohne Pfad-Karte und ohne „Spielmodi solo“', await p.locator('#view [data-arg="path"]').count() === 0 && !/Spielmodi/i.test(await p.locator('#view').innerText()));
    for (const id of ['warmup', 'placement', 'score100', 'doubles', 'bobs', 'checkout', 'quiz', 'x01']) { await tab(p, 'train'); await act(p, 'setup', id); ok(`Training ${id}: Setup-Sheet`, await p.locator('.sheet [data-act="setupGo"]').count() === 1); await act(p, 'closeSheet'); }
    for (const m of ['droute', 'clock', 'shanghai', 'halveit']) { await tab(p, 'train'); await act(p, 'p.solo', m); ok(`Training ${m}: Setup allein, startbereit`, await gm(p) === m && await names(p) === 'Alex' && await p.locator('[data-act="mp.start"]').isEnabled()); }
    await tab(p, 'train'); await act(p, 'setup', 'checkout'); await act(p, 'setOpt', 'mode=random'); await act(p, 'setOpt', 'range=2-40'); await act(p, 'setOpt', 'vs=bot'); await act(p, 'setupGo'); await wait(p);
    ok('Training gegen Bot: gleiche Regeln im Setup', await gm(p) === 'random' && await p.locator('[data-act="pm.opt"][data-arg="range=2-40"][aria-pressed="true"]').count() === 1 && /Bot/i.test(await names(p)));
    // Ergebnis → Revanche / Neues Spiel
    await p.evaluate(() => { const c = T.partyCfg('shanghai', [{ nm: 'Alex', k: 'me' }, { nm: 'Robin', k: 'guest' }], { first: 0, rounds: 7 }); T.startGame(c); T.finishGame(true); }); await wait(p, 200);
    if (await route(p) !== 'result') await p.evaluate(() => { const c = T.partyCfg('shanghai', [{ nm: 'Alex', k: 'me' }, { nm: 'Robin', k: 'guest' }], { first: 0, rounds: 7 }); T.startGame(c); for (const s of ['S1', 'D1', 'T1']) T.ACT['p.seg'](s); }); await wait(p, 1600);
    ok('Shanghai-Ergebnis', await route(p) === 'result', await route(p)); await act(p, 'p.new'); ok('„Neues Spiel“ → Setup mit Spiel und Spielern', await gm(p) === 'shanghai' && await names(p) === 'Alex,Robin');
    await p.evaluate(() => { T.startGame({ src: 'free', mode: 'mp', type: 'match', free: true, title: 'x', players: [{ nm: 'Alex', k: 'me' }, { nm: 'Robin', k: 'guest' }], params: { start: 301, dOut: true, dIn: false, fmt: 'ft', legs: 2, sets: 0, first: 0, input: 'visit' } }); T.dispatch({ k: 'visit', s: 60 }); T.finishGame(true); }); await wait(p, 300);
    ok('X01-Ergebnis', await route(p) === 'result', await route(p)); await act(p, 'mp.new'); ok('X01 „Neues Spiel“ → X01-Setup, auch wenn zuvor Shanghai gewählt war', await gm(p) === 'x01' && await names(p) === 'Alex,Robin' && await p.locator('[data-arg="start=301"][aria-pressed="true"]').count() === 1, await gm(p));
    await tab(p, 'home'); await act(p, 'nav', 'settings'); await act(p, 'help', 'nav'); ok('Hilfe erklärt die fünf Bereiche', await p.locator('.sheet .help-text p').count() === 5);
    ok('4 keine Fehler', !p.errs.length, p.errs.join(' | ')); await ctx.close();
  }

  /* ---------- 5. Was ist neu ---------- */
  for (const [from, n] of [[7, 6], [8, 6], [6, 7]]) {
    const { ctx, p } = await open(URL_I);
    await p.evaluate(v => { const s = JSON.parse(localStorage.getItem('oche.v1')); s.profile.news = v; s.profile.wk = '2999-01-01'; localStorage.setItem('oche.v1', JSON.stringify(s)); }, from); await p.reload(); await wait(p, 500);
    const li = await p.locator('.news-list li').count(), tx = li ? await p.locator('.news-list').innerText() : '';
    ok(`Stand ${from}: Neuigkeiten der Phase I`, li === n && /Pfad in der Leiste/.test(tx) && /zwei Schritten/.test(tx) && !/Konto/.test(tx), li + ' ' + tx.slice(0, 60)); if (from === 7) await p.screenshot({ path: SHOT + 'neu.png' });
    await act(p, 'closeSheet'); await tab(p, 'path'); await tab(p, 'home'); await p.reload(); await wait(p, 500);
    ok(`Stand ${from}: genau einmal`, await p.locator('.news-list').count() === 0 && await p.evaluate(() => T.getS().profile.news === 12 && T.NEWS_VER === 12)); await ctx.close();
  }

  /* ---------- 6. Ansichten ---------- */
  const look = p => p.evaluate(() => {
    const v = document.querySelector('#view'), o = [], vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    if (v.scrollWidth > v.clientWidth) o.push('Overflow ' + (v.scrollWidth - v.clientWidth));
    if (document.documentElement.scrollWidth > innerWidth) o.push('Seite zu breit');
    for (const e of [...document.querySelectorAll('#view button, #view summary, #nav button')].filter(vis)) {
      const r = e.getBoundingClientRect(), nm = (e.dataset.act || '') + ' ' + (e.dataset.arg || '');
      if (e.offsetHeight < 44 || e.offsetWidth < 44) o.push(`klein ${nm} ${e.offsetWidth}x${e.offsetHeight}`);
      if (!(e.getAttribute('aria-label') || e.textContent).trim()) o.push('ohne Namen ' + nm);
      for (const c of e.querySelectorAll('b, small, span')) { const q = c.getBoundingClientRect(); if (q.width && (q.left < r.left - 1 || q.right > r.right + 1)) o.push('ragt heraus ' + nm + ' ' + c.textContent.trim().slice(0, 20)); if (c.matches('b') && c.scrollWidth > c.clientWidth + 1 && getComputedStyle(c).overflow === 'visible' && getComputedStyle(c).display === 'block') o.push('Name zu lang ' + nm); }
    }
    for (const e of document.querySelectorAll('#nav span')) if (e.scrollWidth > e.clientWidth) o.push('Leiste gekürzt ' + e.textContent);
    const nav = document.querySelector('#nav').getBoundingClientRect(); if (nav.bottom > innerHeight + 1) o.push('Leiste unter dem Rand');
    return o;
  });
  for (const [w, h] of [[320, 568], [360, 740], [390, 844], [820, 1180], [568, 320], [844, 390]]) for (const [loc, theme] of [['de-DE', 'dark'], ['en-GB', 'light']]) {
    const { ctx, p } = await open(URL, { locale: loc, viewport: { width: w, height: h } }, { theme, name: 'WWWWWWWWWWWWWWWWWWWW' });
    await p.evaluate(() => { const S = T.getS(); S.profile.placement = { avg: 95, start: 250, ts: 1 }; S.profile.lastMatch = { vs: 'mp', players: [{ k: 'me', nm: 'WWW' }, { k: 'guest', nm: 'MMMMMMMMMMMMMMMMMMMM' }, { k: 'guest', nm: 'WWWWWWWWWWWWWWWWWWWW' }], start: 501, dOut: 'on', dIn: 'off', fmt: 'ft', legs: 3, sets: 3, startMode: 'rnd', ts: 1 };
      Object.assign(S.lastTrain, { shanghai: '1.260 Punkte', halveit: '1.260 Punkte' }); T.commit(); });
    const bad = [], chk = async n => { await wait(p, 250); (await look(p)).forEach(x => bad.push(n + ': ' + x)); await p.screenshot({ path: `${SHOT}${w}x${h}-${loc.slice(0, 2)}-${theme}-${n}.png` }); };
    await tab(p, 'home'); await chk('start'); await tab(p, 'path'); await chk('pfad'); await tab(p, 'play'); await chk('auswahl');
    for (const m of Object.values(GROUPS).flat()) { await act(p, 'mp.gm', m); await chk('setup-' + m); await act(p, 'play.pick'); }
    await tab(p, 'train'); await chk('training'); await tab(p, 'stats'); await chk('statistik');
    // große Schrift (Android-Schriftgröße „groß“): Leiste mit 130 %
    await p.addStyleTag({ content: '#nav button{ font-size:15.6px !important }' }); await wait(p, 80);
    const big = await p.evaluate(() => [...document.querySelectorAll('#nav button')].some(e => { const r = e.getBoundingClientRect(); return [...e.children].some(c => { const q = c.getBoundingClientRect(); return q.left < r.left - 1 || q.right > r.right + 1 || q.top < r.top - 1 || q.bottom > r.bottom + 1; }); }) || document.documentElement.scrollWidth > innerWidth);
    ok(`[${w}x${h} ${loc} ${theme}] Ansichten sauber`, !bad.length, bad.slice(0, 8).join(' | ')); ok(`[${w}x${h} ${loc}] Leiste mit großer Schrift hält`, !big); ok(`[${w}x${h} ${loc} ${theme}] keine Fehler`, !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  await b.close();
  console.log(R.join('\n'));
  const f = R.filter(x => x.startsWith('FAIL')).length;
  console.log(f ? `FAIL ${f} von ${R.length}` : `ALLE ${R.length} BESTANDEN`);
  process.exit(f ? 1 : 0);
})().catch(e => { console.log(R.filter(x => x.startsWith('FAIL')).join('\n')); console.log('ABBRUCH', e); process.exit(1); });

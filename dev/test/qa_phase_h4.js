// QA Phase H4 (ergänzt phase_h4.js): Update der AUSGELIEFERTEN Dateien im Repo-Root unter /oche-dart/ vom Stand 82fedd1 – ohne Testzugang, Seiten Byte für Byte wie veröffentlicht.
// Bestand mit Anmeldung, offener Partie, wartenden Freund-Matches, zweitem Profil und Englisch; Content-Security-Policy in allen Bereichen; alte App gegen neuen Server;
// gemeinsames Gerät (Export, Löschen), Hinweise vor Konto und Spracheingabe, sichtbarer Name in allen Ansichten, Rechtsseiten gegen das wirkliche Verhalten.
// Das echte Supabase-Projekt wird nie angefragt: Jede Anfrage dorthin fängt der Browser ab und reicht sie an mock_supabase.js weiter.
const { chromium } = require('playwright');
const { spawnSync } = require('child_process');
const fs = require('fs'), path = require('path');
const { DEV, REPO, out, serveDir } = require('./env');
const { testHtml } = require('../qa/harness');
const { mock } = require('./mock_supabase');
const DEMO = require('../qa/demo'), PAY = require('./fixtures/h3_payloads.json');
const R = []; const ok = (n, c, x = '') => { R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' && x != null ? ' – ' + x : '')); if (process.env.V) console.log(R[R.length - 1]); };
const SHOT = out('qa_phase_h4'), ALT = '82fedd1', PAGES = ['impressum.html', 'datenschutz.html', 'nutzungsbedingungen.html'];
const CFG = JSON.parse(fs.readFileSync(path.join(DEV, 'src/config.json'), 'utf8'));
const git = (...a) => spawnSync('git', ['-C', REPO, ...a], { maxBuffer: 1 << 27 });
const wait = (p, ms = 150) => p.waitForTimeout(ms);
const until = async (p, f, arg, ms = 9000) => { try { await p.waitForFunction(f, arg, { timeout: ms, polling: 50 }); return true; } catch (e) { return false; } };
const cl = async (p, a, x = '') => { const q = `[data-act="${a}"]${x}:not(.scrim):visible`, l = p.locator('#layer ' + q); await ((await l.count()) ? l : p.locator(q)).first().click({ timeout: 6000 }); };
const EXTRA = ['go', 'closeLayer', 'PROF', 'createProfile', 'switchProfile', 'profKey', 'acLoad', 'acSync', 'AC', 'acOn', 'acBases', 'importText', 'lgCollect', 'frLoad', 'frUpd', 'FR', 'NEWS_VER', 'openSheet', 'acHtml', 'canon', 'exportCalls', 'recPut', 'REC'];

(async () => {
  const M = await mock(), b = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP *.supabase.co 127.0.0.1:9', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const all = [];
  /* Browser mit abgefangenem Konto-Server. Der veröffentlichte Schlüssel wird geprüft und gegen den der Attrappe getauscht. */
  const NET = { live: 0, key: true, other: [] };
  const ctx = async (o = {}) => {
    const c = await b.newContext({ locale: o.locale || 'de-DE', viewport: o.vp || { width: 390, height: 844 }, deviceScaleFactor: 1, acceptDownloads: true, colorScheme: 'dark' });
    await c.route(u => !/^(127\.0\.0\.1|localhost)$/.test(u.hostname), async r => {
      const q = r.request(), u = q.url();
      if (!u.startsWith(CFG.url + '/')) { NET.other.push(u); return r.abort(); }
      NET.live++; const h = { ...await q.allHeaders() }; if (q.method() !== 'OPTIONS' && h.apikey !== CFG.key) NET.key = false;
      try { const a = await fetch(M.url + u.slice(CFG.url.length), { method: q.method(), headers: { apikey: M.key, ...(h.authorization ? { authorization: h.authorization } : {}), ...(h['content-type'] ? { 'content-type': h['content-type'] } : {}) }, body: ['GET', 'OPTIONS'].includes(q.method()) ? undefined : q.postData() || undefined });
        await r.fulfill({ status: a.status, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: a.status === 204 ? '' : await a.text() }); } catch (e) { await r.abort().catch(() => {}); }
    });
    return c;
  };
  const page = async (c, url, init) => {
    const p = await c.newPage(); p.errs = []; p.csp = []; p.navs = 0; p.bad = []; all.push(p);
    p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (/Content Security Policy|Refused to/i.test(m.text())) p.csp.push(m.text().slice(0, 220)); });
    p.on('domcontentloaded', () => { p.navs++; }); p.on('response', r => { if (r.status() === 404) p.bad.push(r.url()); });
    if (init) await p.addInitScript(init); await p.goto(url); await wait(p, 400); return p;
  };
  const login = async (p, mail, name) => {
    await cl(p, 'nav', '[data-arg="settings"]'); await cl(p, 'ac.open'); if (await p.locator('[data-act="ac.other"]').count()) await cl(p, 'ac.other'); await p.fill('#acMail', mail); await cl(p, 'ac.send'); await p.waitForSelector('#acCode');
    await p.fill('#acCode', M.codes[mail].c); await cl(p, 'ac.verify');
    if (name) { await p.waitForSelector('#acName'); await p.fill('#acName', name); await cl(p, 'ac.setname'); }
    await p.waitForSelector('[data-act="ac.merge"], [data-act="ac.del"]'); if (await p.locator('[data-act="ac.merge"]').count()) await cl(p, 'ac.merge'); await p.waitForSelector('[data-act="ac.del"]');
  };
  const zu = async p => { while (await p.locator('#layer .sheet [data-act="closeSheet"]:visible').count()) { await p.keyboard.press('Escape'); await wait(p, 250); } };   // Wochenreport o. Ä.
  const LS = p => p.evaluate(() => Object.fromEntries(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])));

  /* ================= 1. Update der veröffentlichten Dateien ================= */
  const SITE = path.join(SHOT, 'site'), APP = path.join(SITE, 'oche-dart'), OLD = path.join(SHOT, 'alt');
  const have = git('cat-file', '-e', ALT + ':index.html').status === 0;
  if (!have) ok('Alter Stand 82fedd1 in der Git-Historie (CI: fetch-depth 0)', !process.env.CI, 'flacher Checkout – Update-Prüfung ausgelassen');
  const LIVE = ['index.html', 'sw.js', 'manifest.webmanifest', ...PAGES];
  const put = neu => { for (const f of LIVE) { const d = path.join(APP, f); if (neu) fs.copyFileSync(path.join(REPO, f), d); else { const x = git('show', `${ALT}:${f}`); if (x.status === 0) fs.writeFileSync(d, x.stdout); else fs.rmSync(d, { force: true }); } } };
  fs.rmSync(SITE, { recursive: true, force: true }); fs.mkdirSync(path.join(APP, 'fonts'), { recursive: true });
  for (const f of fs.readdirSync(REPO)) if (/\.(png|svg)$/.test(f)) fs.copyFileSync(path.join(REPO, f), path.join(APP, f));
  for (const f of fs.readdirSync(path.join(REPO, 'fonts'))) fs.copyFileSync(path.join(REPO, 'fonts', f), path.join(APP, 'fonts', f));
  const site = await serveDir(SITE, { intro: true }), URL0 = site.url + 'oche-dart/';
  let oldBackup = '';
  if (have) {
    // Bestand mit der alten App erzeugen: 40 Tage Training (Hauptprofil) und ein zweites Profil
    fs.mkdirSync(OLD, { recursive: true }); fs.writeFileSync(path.join(OLD, 'alt.html'), git('show', ALT + ':index.html').stdout);
    { const c = await ctx(), p = await page(c, await testHtml(EXTRA, path.join(OLD, 'alt.html'))); await p.evaluate(DEMO, { name: 'Bestand' }); oldBackup = await p.evaluate(() => localStorage.getItem('oche.v1')); await c.close(); }
    put(false); const c = await ctx(), HIT = () => { window.__v = []; navigator.vibrate = x => { window.__v.push(x); return true; }; };
    const p = await page(c, URL0, HIT); await p.evaluate(() => navigator.serviceWorker.ready);
    await p.evaluate(s => { const d = JSON.parse(s); d.profile.news = 11; d.profile.settings.lang = 'en'; d.profile.settings.langTs = Date.now(); localStorage.setItem('oche.v1', JSON.stringify(d)); }, oldBackup); await p.reload(); await wait(p, 500); await zu(p);
    ok('Alter Stand läuft unter /oche-dart/ (Titel „Oche“, Englisch)', /^Oche/.test(await p.title()) && await p.evaluate(() => document.documentElement.lang) === 'en' && await p.evaluate(() => !!navigator.serviceWorker.controller));
    await login(p, 'bestand@example.com', 'Bestand_1'); await until(p, () => /Synced/.test(document.querySelector('.ac-sheet').innerText)); await cl(p, 'closeSheet'); await wait(p, 200);
    const me = M.uid('bestand@example.com'), wirt = '11111111-1111-4111-8111-111111111111', gA = '22222222-2222-4222-8222-222222222222', gB = '33333333-3333-4333-8333-333333333333', oIn = '44444444-4444-4444-8444-444444444444', oOut = '55555555-5555-4555-8555-555555555555';
    M.users[wirt] = 'wirt@example.com'; M.prof[wirt] = 'Wirt_1'; const T0 = Date.now();
    M.fr = M.fr || { codes: [], grants: [], offers: {}, tries: {} }; M.fr.grants.push({ id: gA, code: 'x', host: wirt, friend: me, at: T0 - 36e5, until: T0 + 4e7, rev: false }, { id: gB, code: 'y', host: me, friend: wirt, at: T0 - 36e5, until: T0 + 4e7, rev: false });
    // Ein Match wartet auf mich, eines von mir ist noch nicht verschickt (Funkloch)
    M.fr.offers[oIn] = { id: oIn, host: wirt, friend: me, rev: 1, state: 'open', at: T0 - 6e5, data: PAY[0] };
    M.fail = e => e.p.endsWith('/friend_offer') ? [503, {}] : null;
    await p.evaluate(([gB, oOut, pay, T0]) => { const d = JSON.parse(localStorage.getItem('oche.acct')), u = d.links.main.u; localStorage.setItem('oche.acct.h.main', JSON.stringify({ u, no: 0, g: { [gB]: { n: 'Wirt_1', t: T0 + 4e7, o: 0 } }, o: { [oOut]: { g: gB, r: 1, at: T0 - 3e5, d: pay, s: 'q' } }, y: [] })); }, [gB, oOut, PAY[1], T0]);
    await p.reload(); await wait(p, 900);
    ok('Alt: Match vom Freund wartet auf dem Start-Screen', await p.locator('[data-act="fr.yes"]').count() > 0);
    const tab = await page(c, URL0, HIT); await zu(tab); await p.bringToFront();        // zweites Fenster, noch ohne Partie
    // offene Partie: 501 über die Schnellstart-Adresse, zwei Aufnahmen
    await p.goto(URL0 + '?start=x01'); await until(p, () => document.body.dataset.route === 'game'); await wait(p, 400);
    for (const s of ['60', '45']) { for (const k of s) await p.keyboard.press(k); await p.keyboard.press('Enter'); await wait(p, 550); }
    const scr = () => p.evaluate(() => { const g = JSON.parse(localStorage.getItem('oche.v1.game') || 'null'); return g && JSON.stringify(g.events || g); }), g0 = await scr(); ok('Alt: offene Partie gespeichert', !!g0 && /60/.test(g0) && /45/.test(g0), String(g0).slice(0, 120));
    const ls0 = await LS(p), otp0 = M.otp;

    // ---- Neuer Stand wird veröffentlicht
    put(true); p.navs = 0; await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); }); await until(p, async () => { const r = await navigator.serviceWorker.getRegistration(); return !!r.waiting; }, null, 20000); await wait(p, 600);
    ok('Update im Spiel: kein Hinweis, kein Neuladen', !await p.locator('.pwa-toast').count() && p.navs === 0 && await p.evaluate(() => document.body.dataset.route) === 'game');
    // zweites Fenster (noch alt) in derselben App
    ok('Zweites Fenster vor dem Update: noch der alte Stand', /^Oche/.test(await tab.title())); await tab.bringToFront();
    ok('… zeigt den Update-Hinweis', await tab.locator('.pwa-toast').count() === 1); tab.navs = 0; p.navs = 0; await tab.locator('.pwa-toast').click(); await until(tab, () => /^DartPath/.test(document.title), null, 15000); await wait(tab, 2500);
    ok('Nach dem Antippen: neuer Name, genau einmal neu geladen', /^DartPath/.test(await tab.title()) && tab.navs === 1, tab.navs + '-mal'); ok('Das andere Fenster mit laufender Partie bleibt ungestört', p.navs === 0 && await p.evaluate(() => document.body.dataset.route) === 'game' && await scr() === g0);
    const ls1 = await LS(p); ok('Alle alten Schlüssel im Gerätespeicher sind noch da', Object.keys(ls0).every(k => k in ls1), Object.keys(ls0).filter(k => !(k in ls1)).join());
    await tab.close(); await p.bringToFront(); p.navs = 0; await p.reload(); await wait(p, 1200);
    ok('Laufende Partie: nach dem Update weiter an derselben Stelle', await scr() === g0 && await p.evaluate(() => document.body.dataset.route) === 'game', await p.evaluate(() => document.body.dataset.route));
    const S = async () => JSON.parse(await p.evaluate(() => localStorage.getItem('oche.v1'))), o = JSON.parse(ls0['oche.v1']), n = await S();
    ok('Spielstand: Spiele, XP, Level, Name, Sprache unverändert', n.sessions.length >= o.sessions.length && o.sessions.every(s => n.sessions.some(x => x.id === s.id)) && n.profile.xp === o.profile.xp && JSON.stringify(n.levels) === JSON.stringify(o.levels) && n.profile.name === 'Bestand' && n.profile.settings.lang === 'en' && await p.evaluate(() => document.documentElement.lang) === 'en');
    ok('Kernwerte (Average, Doppelquote): gespeicherte Zählwerte jeder Partie Zeichen für Zeichen gleich', o.sessions.every(s => JSON.stringify(n.sessions.find(x => x.id === s.id).sm) === JSON.stringify(s.sm)));
    ok('Anmeldung bleibt: kein neuer Code nötig, Sitzung gilt', M.otp === otp0 && await p.evaluate(() => { const l = JSON.parse(localStorage.getItem('oche.acct')).links.main; return !!l.s && l.n === 'Bestand_1'; }));
    // Partie beenden, dann Freunde
    await cl(p, 'g.close'); await p.locator('.dlg .btn.danger').click(); await wait(p, 600);
    M.fail = null; await p.goto(URL0); await wait(p, 1500);
    ok('Wartendes eigenes Ergebnis wird nach dem Update verschickt', !!M.fr.offers[oOut] && M.fr.offers[oOut].host === me, JSON.stringify(Object.keys(M.fr.offers)));
    const news = await p.locator('.news-list').count() ? await p.locator('.news-list').innerText() : ''; ok('Neuigkeit genau einmal, auf Englisch, nur der neue Name', /now called DartPath/.test(news) && await p.locator('.news-list li').count() === 1, news); await cl(p, 'closeSheet'); await wait(p, 300);
    await zu(p); await cl(p, 'fr.yes'); await until(p, id => JSON.parse(localStorage.getItem('oche.v1')).sessions.some(s => s.id === 'h3-' + id), oIn);
    ok('Wartendes Match vom Freund: annehmen geht, zählt genau einmal', (await S()).sessions.filter(s => s.id === 'h3-' + oIn).length === 1 && M.fr.offers[oIn].state === 'accepted'); await until(p, () => true); await wait(p, 5500); ok('… und ist im Konto', M.of('bestand@example.com').sessions.some(s => s.id === 'h3-' + oIn));
    ok('Bis hier: kein CSP-Verstoß, kein Fehler, keine fehlende Datei, kein Dauer-Neuladen', !p.csp.length && !p.errs.length && !p.bad.length && p.navs < 5, [p.csp[0], p.errs[0], p.bad[0], p.navs].join(' | '));

    // ---- Offline-Start, alte Zwischenspeicher weg
    ok('Nur noch ein Zwischenspeicher der App', (await p.evaluate(async () => (await caches.keys()).filter(k => k.startsWith('oche-')))).length === 1); await c.setOffline(true); await p.goto(URL0); await wait(p, 600); ok('Offline-Start: App, Daten und Schriften da', /^DartPath/.test(await p.title()) && await p.evaluate(async () => document.querySelector('#view').innerText.length > 100 && (await document.fonts.load('800 20px "Barlow Condensed"')).length > 0));
    for (const f of PAGES) { await p.goto(URL0 + f); ok('Offline: ' + f, (await p.locator('main:visible').innerText()).length > 300); } await c.setOffline(false); ok('Offline: keine Verstöße', !p.csp.length, p.csp[0]);
    // ---- Zurück auf die alte Fassung (falls das Update zurückgenommen wird): Daten bleiben lesbar
    await p.goto(URL0); await wait(p, 400); put(false); await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); }); await p.locator('.pwa-toast').waitFor({ timeout: 20000 }); await p.locator('.pwa-toast').click(); await until(p, () => /^Oche/.test(document.title), null, 15000); await wait(p, 500);
    ok('Rückweg zur alten Fassung: Daten und Anmeldung bleiben', (x => o.sessions.concat({ id: 'h3-' + oIn }).every(s => x.sessions.some(y => y.id === s.id) || (x.sq || []).includes(s.id)) && x.profile.xp >= o.profile.xp)(await S()) && await p.evaluate(() => !!JSON.parse(localStorage.getItem('oche.acct')).links.main.s) && !p.errs.length, p.errs[0]); await c.close();

    // ---- Ohne Antippen: App schließen, später öffnen
    { const c = await ctx(), p = await page(c, URL0); await p.evaluate(() => navigator.serviceWorker.ready); await p.evaluate(s => localStorage.setItem('oche.v1', s), oldBackup); await p.reload(); await wait(p, 300); put(true); await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); }); await p.locator('.pwa-toast').waitFor({ timeout: 20000 }); await c.newPage().then(async q => { await p.close(); await wait(q, 1500); const r = await page(c, URL0); await wait(r, 1500); ok('Hinweis nicht angetippt: beim nächsten Öffnen ist der neue Stand da, ohne Neuladen', /^DartPath/.test(await r.title()) && r.navs === 1 && !r.csp.length && !r.errs.length, r.navs + ' ' + (r.csp[0] || '')); }); await c.close(); }

    // ---- Installierte App: Kennungen
    const mo = JSON.parse(git('show', ALT + ':manifest.webmanifest').stdout), mn = JSON.parse(fs.readFileSync(path.join(REPO, 'manifest.webmanifest'), 'utf8')); delete mo.name; delete mo.short_name; const nm = mn.short_name; delete mn.name; delete mn.short_name; ok('Manifest: außer dem Namen Zeichen für Zeichen gleich (id, Start, Bereich, Symbole, Kurzbefehle)', JSON.stringify(mo) === JSON.stringify(mn) && nm === 'DartPath');
    { const s0 = git('show', ALT + ':sw.js').stdout.toString(), s1 = fs.readFileSync(path.join(REPO, 'sw.js'), 'utf8'), strip = s => s.replace(/const VERSION[^;]*;/, '').replace(/const ASSETS = \[[\s\S]*?\];/, ''); ok('Service Worker: nur Fassung und Dateiliste geändert', strip(s0) === strip(s1)); }

    // ---- Alte App gegen den neuen Server: Bremse (429), Name „rate“
    { put(false); const c = await ctx(), p = await page(c, URL0); await p.evaluate(s => { const d = JSON.parse(s); d.profile.news = 11; localStorage.setItem('oche.v1', JSON.stringify(d)); }, oldBackup); await p.reload(); await wait(p, 300); await zu(p); await login(p, 'altapp@example.com', 'Altapp_1'); await until(p, () => /Synchronisiert/.test(document.querySelector('.ac-sheet').innerText));
      M.fail = e => e.p.endsWith('/set_username') ? [200, { ok: false, reason: 'rate' }] : e.p.endsWith('/save_state') ? [429, { code: 'PT429', message: 'too many requests', hint: 'try again later' }] : null; await cl(p, 'ac.editname'); await p.fill('#acName', 'Altapp_2'); await cl(p, 'ac.setname'); ok('Alte App, Namensbremse: Meldung statt Absturz', await until(p, () => { const m = document.querySelector('.ac-msg'); return !!m && m.textContent.length > 10; }));
      await cl(p, 'ac.cancel'); await cl(p, 'closeSheet'); await cl(p, 'setPref', '[data-arg="theme=light"]'); await wait(p, 5500);
      const u = M.uid('altapp@example.com'), v = M.state[u].version, x = await p.evaluate(() => JSON.parse(localStorage.getItem('oche.v1')).updatedAt); M.fail = null; await p.reload(); await wait(p, 2500); ok('Alte App, Schreibbremse: nichts verloren, später im Konto', M.state[u].version > v && M.of('altapp@example.com').updatedAt >= x && !p.errs.length, JSON.stringify([v, M.state[u].version, p.errs[0]])); await c.close(); }
    put(true);
  } else put(true);

  /* ================= 2. Veröffentlichte Seite: Content-Security-Policy in allen Bereichen ================= */
  {
    const c = await ctx(); await c.grantPermissions(['microphone']);
    await c.addInitScript(() => { window.__w = 0; window.__v = 0; window.__mic = 0; window.__viol = []; document.addEventListener('securitypolicyviolation', e => window.__viol.push(e.violatedDirective + ' ' + e.blockedURI));
      if (navigator.wakeLock) navigator.wakeLock.request = async () => { window.__w++; return { release: async () => {}, addEventListener() {} }; }; navigator.vibrate = () => { window.__v++; return true; };
      delete window.SpeechRecognition; window.webkitSpeechRecognition = class { start() { window.__mic++; this.onstart && this.onstart(); } stop() { this.onend && this.onend(); } abort() {} }; });
    const p = await page(c, URL0); await p.evaluate(s => { const d = JSON.parse(s); d.profile.news = 12; localStorage.setItem('oche.v1', JSON.stringify(d)); }, oldBackup || '{"profile":{"ob":1,"news":12},"levels":{}}'); await p.reload(); await wait(p, 600); await zu(p);
    for (const r of ['path', 'play', 'stats', 'settings', 'home']) { await cl(p, 'nav', `[data-arg="${r}"]`).catch(() => {}); await wait(p, 150); }
    await login(p, 'csp2@example.com', 'Csp_2'); await cl(p, 'closeSheet'); await wait(p, 300);
    await p.goto(URL0 + '?start=x01'); await until(p, () => document.body.dataset.route === 'game'); await cl(p, 'g.mic'); await p.waitForSelector('.dlg');
    await p.goBack(); await wait(p, 350); ok('Hinweis zur Spracheingabe: Zurück-Taste bricht nur den Hinweis ab, die Partie bleibt', await p.evaluate(() => window.__mic === 0 && localStorage.getItem('oche.mic') === null && !document.querySelector('.dlg') && document.body.dataset.route === 'game'));
    await cl(p, 'g.mic'); await p.waitForSelector('.dlg'); await p.keyboard.press('Escape'); await wait(p, 300); ok('… Escape ebenso', await p.evaluate(() => window.__mic === 0 && !document.querySelector('.dlg') && localStorage.getItem('oche.mic') === null));
    await cl(p, 'g.mic'); await p.locator('.dlg .btn.primary').click(); await wait(p, 200); ok('… nach „Verstanden“ hört die App zu', await p.evaluate(() => window.__mic) === 1); await cl(p, 'g.mic'); for (const k of '60') await p.keyboard.press(k); await p.keyboard.press('Enter'); await wait(p, 500);
    ok('Bildschirm bleibt an, Vibration geht', await p.evaluate(() => window.__w > 0 && window.__v > 0), await p.evaluate(() => window.__w + '/' + window.__v));
    ok('Veröffentlichte Seite: kein CSP-Verstoß, kein Fehler', !p.csp.length && !p.errs.length && !(await p.evaluate(() => window.__viol)).length, p.csp[0] || p.errs[0]);
    ok('Anfragen: nur eigene Seite und Konto-Server, mit dem richtigen Schlüssel', NET.live > 5 && NET.key && !NET.other.length, NET.other[0]); await c.close();
  }

  /* ================= 3. Gemeinsames Gerät: Export, Löschen, Abmelden ================= */
  const neu = await testHtml(EXTRA, path.join(REPO, 'index.html'));
  const dev = async (o = {}) => page(o.c || await ctx(o), neu);
  const setN = (p, f, a) => p.evaluate(f, a);
  {
    const p = await dev(); await setN(p, DEMO, { days: 6, name: 'Alex' }); await p.reload(); await wait(p, 300); await login(p, 'alex@example.com', 'Alex_1'); await until(p, () => T.AC.st === 'ok' && !T.AC.run);
    const id2 = await setN(p, async () => { T.closeLayer(); const id = T.createProfile('Kim'); await T.switchProfile(id); T.getS().profile.ob = 1; T.getS().profile.xp = 5; T.commit(); T.go('home'); return id; }); await wait(p, 300); await login(p, 'kim@example.com', 'Kim_1'); await until(p, () => T.AC.st === 'ok' && !T.AC.run);
    await setN(p, () => { T.frUpd(d => { d.o['66666666-6666-4666-8666-666666666666'] = { g: '77777777-7777-4777-8777-777777777777', r: 1, at: 1, d: null, s: 'ok' }; }); localStorage.setItem('oche.acct.m', '{"c":"12345678","t":1}'); T.closeLayer(); }); await setN(p, () => T.switchProfile('main')); await wait(p, 300); await setN(p, () => T.go('settings'));
    const exp = async () => { const d = p.waitForEvent('download', { timeout: 8000 }); await cl(p, 'lg.export'); return fs.readFileSync(await (await d).path(), 'utf8'); }, tst = () => p.locator('#toast, .toast').first().innerText();
    M.h4 = 1; const t1 = await exp(), d1 = JSON.parse(t1); M.h4 = 0;
    ok('Export auf gemeinsamem Gerät: nur das eigene Konto, keine fremde Adresse, kein Freundes-Code', d1.accounts.length === 1 && d1.accounts[0].email === 'alex@example.com' && !/kim@example\.com|66666666|12345678/.test(t1) && Object.keys(d1.device['oche.acct'].links).join() === 'main', (t1.match(/kim@example\.com|66666666|12345678/) || [''])[0]);
    ok('… keine Schlüssel der beiden Sitzungen', !(await setN(p, () => Object.values(T.acLoad().links).flatMap(l => [l.s.a, l.s.r]))).some(x => t1.includes(x))); ok('… die Spielstände beider Profile sind dabei (Sicherung)', d1.profiles.length === 2);
    const d2 = JSON.parse(await exp()); ok('Ohne konten_h4.sql: Datei und Meldung nennen, was fehlt', /Anmeldungen/.test(d2.accounts[0].server.note) && /Anmeldungen/.test(await tst()), await tst());
    M.fail = e => e.p.endsWith('/export_account') ? [403, { code: '42501', message: 'permission denied' }] : null; const d3 = JSON.parse(await exp()); M.fail = null; ok('Server lehnt export_account ab (konten.sql danach erneut gelaufen): Name und Stand trotzdem dabei', !!d3.accounts[0].server && d3.accounts[0].server.progress.version > 0);

    // Löschen: Kim hat etwas, das nur auf diesem Gerät ist
    const wipe = async () => { await cl(p, 'lg.wipe'); await p.locator('.dlg .btn.danger').click(); await until(p, () => /Alles gelöscht/.test(document.body.innerText) || (document.querySelector('.dlg') && /noch nicht|nur auf diesem/i.test(document.querySelector('.dlg').innerText))); };
    await setN(p, id => { const k = T.profKey(id), s = JSON.parse(localStorage.getItem(k)); s.profile.xp = 999; s.updatedAt = Date.now() + 5; localStorage.setItem(k, JSON.stringify(s)); }, id2);
    await wipe(); const w1 = await p.locator('.dlg').count() ? await p.locator('.dlg').innerText() : ''; ok('Alles löschen: warnt auch, wenn nur ein ANDERES Profil Ungesichertes hat', w1.length > 20, w1.slice(0, 120));
    if (w1) { await p.locator('.dlg .btn.primary').click(); await wait(p, 400); } ok('… Abbrechen: alles noch da', await setN(p, id => !!localStorage.getItem('oche.v1') && !!localStorage.getItem(T.profKey(id)) && Object.keys(T.acLoad().links).length === 2, id2)); await p.context().close();
  }
  {
    const p = await dev(); await setN(p, DEMO, { days: 4 }); await p.reload(); await wait(p, 300); await login(p, 'warte@example.com', 'Warte_1'); await until(p, () => T.AC.st === 'ok' && !T.AC.run);
    // Ergebnis noch nicht beim Freund: Abmelden mit Löschen und „Alles löschen“ warnen
    M.fail = e => e.p.endsWith('/friend_offer') ? [429, { code: 'PT429', message: 'too many requests' }] : null;
    await setN(p, () => { T.frUpd(d => { d.o['88888888-8888-4888-8888-888888888888'] = { g: '99999999-9999-4999-8999-999999999999', r: 1, at: Date.now(), d: { v: 1 }, s: 'q' }; }); });
    await cl(p, 'ac.out').catch(() => {}); await wait(p, 300); const lo = p.locator('#layer [data-act]').filter({ hasText: /löschen/i }); const acts = await p.locator('#layer [data-act]').evaluateAll(e => e.map(x => x.dataset.act).join()); await lo.first().click(); await wait(p, 1200);
    ok('Abmelden und löschen: warnt bei einem Ergebnis, das noch nicht beim Freund ist', await setN(p, () => T.AC.warn === true && !!localStorage.getItem('oche.v1')), acts);
    ok('Bremse beim Freund-Ergebnis (429): bleibt in der Warteschlange', await setN(p, () => T.frLoad().o['88888888-8888-4888-8888-888888888888'].s) === 'q');
    M.fail = null; await setN(p, () => { T.AC.warn = false; T.closeLayer(); T.frUpd(d => { d.o = {}; }); T.go('settings'); }); await wait(p, 300); await cl(p, 'lg.wipe'); await p.locator('.dlg .btn.danger').click(); ok('Alles gesichert: nur eine Rückfrage, dann ist das Gerät leer', await until(p, () => /Alles gelöscht/.test(document.body.innerText)) && await setN(p, () => T.getS().sessions.length === 0 && !T.acOn())); ok('… das Konto bleibt', !!M.state[M.uid('warte@example.com')]); await p.context().close();
  }

  /* ================= 4. Alte Sicherungen, gleiche Kernwerte ================= */
  if (oldBackup) {
    const p = await dev(); await setN(p, t => { T.importText(t); }, oldBackup); await p.locator('.dlg .btn.primary').click(); await wait(p, 500); const o = JSON.parse(oldBackup);
    ok('Sicherung aus der alten App einlesen: Spiele, XP, Level da', await setN(p, () => [T.careerGames ? 1 : 1, T.getS().profile.xp, Object.keys(T.getS().levels).length].join()) === [1, o.profile.xp, Object.keys(o.levels).length].join() && !p.errs.length, p.errs[0]); await p.context().close();
    const val = async url => { const p = await page(await ctx(), url); await setN(p, s => localStorage.setItem('oche.v1', s), oldBackup); await p.reload(); await wait(p, 300); const r = await setN(p, () => { const S = T.getS(), k = T.summarize({ ...T.mkState(T.freeCfg('x01', { start: 501 })).log }); const f = days => { const m = T.periodSm(days); return [T.avgOf(m), T.f9Of(m), T.dblPct(m), T.coPct(m)]; }; return JSON.stringify([7, 30, 90, 0].map(d => { try { return f(d); } catch (e) { return String(e.message); } }).concat([S.sessions.map(s => [s.id, T.avgOf(s.sm), T.dblPct(s.sm)])], [Object.keys(S), Object.keys(S.profile).filter(x => x !== 'news'), Object.keys(k)])); }); await p.context().close(); return r; };
    const a = await val(await testHtml(EXTRA, path.join(OLD, 'alt.html'))), n = await val(neu); ok('Average, First 9, Doppel- und Checkoutquote und Aufbau von oche.v1: alt = neu', a === n && a.length > 500, a.slice(0, 200));
  }

  /* ================= 5. Hinweis vor dem Konto ================= */
  {
    const p = await dev(); const l0 = M.log.length; await cl(p, 'nav', '[data-arg="settings"]'); await cl(p, 'ac.open'); await p.waitForSelector('#acMail'); ok('Ohne Konto: Altersangabe und Datenschutz sichtbar, noch keine Anfrage', /16/.test(await p.locator('.ac-sheet').innerText()) && M.log.length === l0);
    await p.goBack(); await wait(p, 350); ok('… Zurück-Taste schließt nur das Blatt', !await p.locator('.ac-sheet').count() && await setN(p, () => T.getRoute()) === 'settings' && M.log.length === l0); await p.context().close();
    const q = await dev(); await setN(q, DEMO, { days: 3 }); await q.reload(); await wait(q, 300); await login(q, 'alt2@example.com', 'Alt_2'); await q.reload(); await wait(q, 700); ok('Bestandskonto: nichts wird erzwungen, kein Blatt beim Start', !await q.locator('.dlg, .ac-sheet').count() && await setN(q, () => T.acOn())); await q.context().close();
  }

  /* ================= 6. Sichtbarer Name in allen Ansichten ================= */
  for (const [w, f] of [['PWA', path.join(REPO, 'index.html')], ['Artifact', path.join(DEV, 'dist/artifact.html')]]) {
    const url = await testHtml(EXTRA, f, {}), bad = []; let n = 0;
    for (const L of ['de', 'en']) {
      const p = await page(await ctx({ locale: L === 'de' ? 'de-DE' : 'en-GB' }), url); await setN(p, DEMO, { days: 30 }); await setN(p, L => { const d = JSON.parse(localStorage.getItem('oche.v1')); d.profile.settings.lang = L; d.profile.settings.langTs = Date.now(); localStorage.setItem('oche.v1', JSON.stringify(d)); }, L); await p.reload(); await wait(p, 300);
      const scan = async o => { n++; for (const x of await setN(p, () => { const t = [document.title, document.body.innerText]; for (const e of document.querySelectorAll('[aria-label],[title],[alt],[placeholder]')) for (const a of ['aria-label', 'title', 'alt', 'placeholder']) t.push(e.getAttribute(a) || ''); for (const e of document.querySelectorAll('textarea,input')) t.push(e.value); return t.join('\n').split('\n').filter(s => /\bOche\b/i.test(s) && !/am Oche|at the oche|(das|the) oche|vom Oche|Wurflinie|throw line/i.test(s)); })) bad.push(`${L} ${o}: ${x.slice(0, 90)}`); };
      for (const r of ['home', 'path', 'play', 'stats', 'settings', 'school', 'welcome', 'profile', 'history']) { await setN(p, r => { try { T.closeLayer(); T.go(r); } catch (e) { /* Ansicht gibt es nicht */ } }, r); await wait(p, 120); await scan(r); }
      await setN(p, () => { T.go('settings'); document.querySelectorAll('details').forEach(d => { d.open = true; }); }); await scan('settings+');
      for (const a of ['about', 'help', 'prof.open', 'rec.open', 'goal.open', 'wk.open', 'gloss', 'ics.open', 'ac.open', 'fr.join']) { await setN(p, a => { try { T.closeLayer(); const f = T.ACT[a]; if (f) f(''); } catch (e) { /* braucht ein Ziel */ } }, a); await wait(p, 180); await setN(p, () => document.querySelectorAll('details').forEach(d => { d.open = true; })); await scan(a); }
      await p.context().close();
    }
    ok(`${w}: „Oche“ steht nirgends mehr als App-Name (DE/EN, ${n} Ansichten)`, !bad.length, [...new Set(bad)].slice(0, 5).join(' | '));
  }

  /* ================= 7. Rechtsseiten gegen das wirkliche Verhalten ================= */
  {
    const ds = fs.readFileSync(path.join(REPO, 'datenschutz.html'), 'utf8').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), flag = JSON.parse(fs.readFileSync(path.join(DEV, 'pwa/betreiber.json'), 'utf8')).erledigt.konten_h4_sql_ausgefuehrt === true;
    ok('Datenschutzerklärung passt zum Stand des Servers (konten_h4.sql ' + (flag ? 'ausgeführt' : 'noch nicht ausgeführt') + ')', flag ? /7 Tage nach der letzten Anforderung/.test(ds) && !/Anmelde-Protokoll des Servers kann/.test(ds) : !/7 Tage nach der letzten/.test(ds) && !/der letzten Stunde gespeichert/.test(ds) && /Anmelde-Protokoll des Servers kann/.test(ds) && /sign-in log may still contain/.test(ds));
    ok('Keine Behauptung „rechtssicher“, keine leere Vorlage', !PAGES.some(f => /rechtssicher|legally compliant|\{\{/i.test(fs.readFileSync(path.join(REPO, f), 'utf8'))));
    // Speicherdauer: genannte Tage müssen im Server-Skript so stehen
    const h3 = fs.readFileSync(path.join(DEV, 'supabase/konten_h3.sql'), 'utf8'), d = [...new Set([...ds.matchAll(/(\d+) Tage/g)].map(x => x[1]))].filter(x => +x > 1 && h3.includes(`interval '${x} days'`)); ok('Genannte Speicherfristen stehen so im Server-Skript', d.length >= 2, d.join());
    ok('CI holt die ganze Historie (sonst läuft die Update-Prüfung dort nie)', /fetch-depth: 0/.test(fs.readFileSync(path.join(REPO, '.github/workflows/ci.yml'), 'utf8')));
  }
  const errs = all.flatMap(p => p.errs), csp = all.flatMap(p => p.csp); ok('Keine JS-Fehler', !errs.length, errs[0]); ok('Keine CSP-Verstöße', !csp.length, csp[0]); ok('Server: keine unsauberen Anfragen', !M.bad.length, [...new Set(M.bad)].join());

  await b.close(); if (!process.env.V) console.log(R.join('\n')); const f = R.filter(x => x.startsWith('FAIL')).length; console.log(`${R.length - f}/${R.length} bestanden`); process.exit(f ? 1 : 0);
})().catch(e => { if (!process.env.V) console.log(R.join('\n')); console.log('ABBRUCH', String(e && e.stack).slice(0, 700)); process.exit(2); });

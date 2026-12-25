// Phase M: die App für Google Play und den App Store. Läuft hier im Browser mit einer Attrappe der Brücke (native_bridge.js) und prüft: zweite Sicherung
// (löschen, älter, neuer, kaputt, unlesbar), Zurück, Teilen/Export/Import, Ton, Spracheingabe, Links, Rechtsseiten, Abstände, offline je Hauptbereich,
// keine Reste der Web-App, Angaben im Android- und iOS-Projekt; dazu PWA und Artifact ohne nativen Code.
const { chromium } = require('playwright');
const { spawnSync } = require('child_process');
const fs = require('fs'), path = require('path');
const { DEV, REPO, out } = require('./env');
const { testHtml } = require('../qa/harness');
const { mock } = require('./mock_supabase');
const { geraet } = require('./native_bridge');
const DEMO = require('../qa/demo');
const R = []; const ok = (n, c, x = '') => { R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' && x != null ? ' – ' + x : '')); if (process.env.V) console.log(R[R.length - 1]); };
const SHOT = out('phase_m'), wait = (p, ms = 150) => p.waitForTimeout(ms), js = JSON.stringify, rd = f => fs.readFileSync(path.join(REPO, f), 'utf8');
const EXTRA = ['NV', 'NV_PAGES', 'APP_VER', 'APP_WEB', 'BK', 'bkDepth', 'PROF', 'AC', 'FR', 'REC', 'AUD', 'DICT', 'I18N', 'acT', 'go', 'closeLayer', 'openSheet', 'finishGame', 'dispatch', 'createProfile', 'switchProfile', 'nvUrl', 'nvBack', 'nvHash', 'nvSave', 'frLinkCode', 'speak', 'vib', 'recPut', 'recGet', 'recInit', 'wakeSync', 'schOpen', 'LESSONS', 'startMatchFromSetup',
  'openPick', 'installHintDue', 'NEWS_VER', 'chooseLang', 'importText', 'logError', 'getErrLog', 'saveLocal', 'acOpen', 'acSync', 'acOn', 'frJoinOpen', 'openLevel', 'safeStr', 'saveFile', 'currentLevel', 'APP_BUILD'];

(async () => {
  // Warten per evaluate: waitForFunction braucht in älteren Playwright-Versionen eval, das verbietet die Content-Security-Policy der App
  const wff = async (p, f, arg, ms) => { const end = Date.now() + ms; for (;;) { try { const v = await p.evaluate(f, arg); if (v) return v; } catch (e) { if (!/navigat|context was destroyed/i.test(e.message)) throw e; } if (Date.now() > end) throw new Error('Zeit abgelaufen: ' + f); await wait(p, 40); } };
  const M = await mock(), b = await chromium.launch(), all = [], cfg = path.join(SHOT, 'cfg.json'), WWW = path.join(SHOT, 'www');
  fs.writeFileSync(cfg, js({ url: M.url, key: M.key }));
  const env = { ...process.env, OCHE_ACCT_CONFIG: cfg };
  const r0 = spawnSync('python3', [path.join(DEV, 'tools/build_native.py'), '--out', WWW], { env, encoding: 'utf8' });
  ok('Build der nativen Fassung', r0.status === 0, r0.stderr.trim().slice(0, 300));
  const r1 = spawnSync('python3', [path.join(DEV, 'tools/build.py'), '--out', path.join(SHOT, 'artifact.html')], { env, encoding: 'utf8' });
  ok('Build Artifact und PWA', r1.status === 0, r1.stderr.trim().slice(0, 300));
  const HTML = path.join(WWW, 'index.html'), URL_N = await testHtml(EXTRA, HTML), URL_NI = await testHtml(EXTRA, HTML, { intro: true }), URL_P = await testHtml(EXTRA, path.join(SHOT, 'pwa-src.html')), URL_A = await testHtml(EXTRA);
  /* Ein Handy: D = Attrappe (Dateien überleben), p = Seite */
  const dev = async (o = {}) => {
    const D = o.D || geraet({ platform: o.platform, ...o.g });
    const ctx = await b.newContext({ locale: o.locale || 'de-DE', viewport: o.vp || { width: 390, height: 844 }, colorScheme: o.scheme || 'dark', reducedMotion: 'reduce', hasTouch: true, isMobile: true, userAgent: o.ua }), p = await ctx.newPage();
    p.errs = []; p.ext = []; p.D = D; all.push(p); p.on('pageerror', e => p.errs.push(e.message)); p.on('dialog', d => { p.errs.push('Dialog'); d.dismiss(); });
    p.on('console', m => { if (/Content Security Policy/.test(m.text()) && !/127\.0\.0\.1.*index\.html|frame-ancestors/.test(m.text())) p.errs.push('CSP: ' + m.text().slice(0, 160)); });
    p.on('request', q => { if (!/^(http:\/\/127\.0\.0\.1|data:|blob:|about:)/.test(q.url())) p.ext.push(q.url()); });
    await p.addInitScript(() => { window.__ocheSyncDelay = 120; window.__ocheSyncRetry = 400; window.__ocheBotDelay = 60; window.__ocheFriendPoll = 150; });
    if (!o.web) await D.attach(p);
    await p.goto(o.url || URL_N); await wff(p, () => document.body && document.body.dataset.route, null, 15000); await wait(p, 250);
    if (o.seed !== false) { await p.evaluate(DEMO, { days: 12, ...o.seed }); if (!o.web) await p.evaluate(() => T.NV.id && 1); await re(p); }
    return p;
  };
  const re = async p => { await p.reload(); await wff(p, () => document.body && document.body.dataset.route, null, 15000); await wait(p, 350); };
  const until = async (p, f, arg, ms = 8000) => { try { await wff(p, f, arg, ms); return true; } catch (e) { return false; } };
  const node = async (f, ms = 8000) => { for (let i = 0; i < ms / 40; i++) { if (f()) return true; await new Promise(r => setTimeout(r, 40)); } return false; };
  const cl = async (p, a, arg) => { await p.locator(`[data-act="${a}"]${arg != null ? `[data-arg="${arg}"]` : ''}:not(.scrim):visible`).first().click({ timeout: 6000 }); await wait(p, 330); };
  const nav = async (p, r) => { await p.locator(`#nav [data-arg="${r}"]`).click(); await wait(p, 330); };
  const set = async p => { await p.evaluate(() => { T.closeLayer(); T.go('settings'); }); await wait(p, 200); };
  const flush = async p => { await p.evaluate(() => T.nvSave()); await wait(p, 60); };
  const txt = (p, s = '#view') => p.locator(s).first().innerText(), toast = p => p.locator('.toast').allInnerTexts().then(x => x.join(' | '));
  const login = async (p, mail, name) => {
    await set(p); await cl(p, 'ac.open'); if (!await p.locator('#acMail').count()) await p.locator('.ac-sheet .btn.primary').first().click(); await p.waitForSelector('#acMail, #acCode');
    if (await p.locator('#acMail').count()) { await p.fill('#acMail', mail); await cl(p, 'ac.send'); }
    await p.waitForSelector('#acCode'); await p.fill('#acCode', M.codes[mail].c); await cl(p, 'ac.verify');
    if (name) { await p.waitForSelector('#acName'); await p.fill('#acName', name); await cl(p, 'ac.setname'); }
    await p.waitForSelector('[data-act="ac.merge"], [data-act="ac.del"]'); if (await p.locator('[data-act="ac.merge"]').count()) await cl(p, 'ac.merge');
    await until(p, () => T.AC.st === 'ok' && !T.AC.run);
  };
  const num = p => p.evaluate(() => T.getS().sessions.length), fire = (p, k, d) => p.evaluate(([k, d]) => window.__fire(k, d), [k, d]);

  /* ================= 1. Zweite Sicherung ================= */
  {
    const p = await dev(), D = p.D, n0 = await num(p); await flush(p);
    ok('Sicherung liegt nach dem Start als Datei', D.stand() && D.stand().app === 'oche-stand' && JSON.parse(D.stand().k['oche.v1']).sessions.length === n0);
    ok('Android: Ordner stand/ im Dateibereich der App', [...D.files.keys()].every(k => k.startsWith('DATA/stand/')), [...D.files.keys()].join(' '));
    const s0 = D.stand().n; await p.evaluate(() => { T.getS().profile.name = 'Neu'; T.commit(); });
    ok('Änderung kommt von selbst in die Datei', await node(() => D.stand() && D.stand().n > s0 && JSON.parse(D.stand().k['oche.v1']).profile.name === 'Neu', 5000));
    ok('Stand davor bleibt als alt.json', D.files.has('DATA/stand/alt.json') && !D.files.has('DATA/stand/neu.json'));
    const w0 = D.names('Filesystem.writeFile').length; await p.evaluate(() => T.saveLocal()); await flush(p); ok('Nichts geändert: keine neue Datei', D.names('Filesystem.writeFile').length === w0);
    // Wechsel in den Hintergrund: sofort
    await p.evaluate(() => { T.getS().profile.name = 'Pause'; T.commit(); window.__fire('App:pause'); }); ok('Wechsel in den Hintergrund sichert sofort', await node(() => D.stand() && /"name":"Pause"/.test(D.stand().k['oche.v1']), 800));
    // Web-Speicher weg
    await p.evaluate(() => { T.createProfile('Zweit'); }); await flush(p); await p.evaluate(() => { T.NV.off = true; localStorage.clear(); }); await re(p);
    ok('Web-Speicher geleert: alles wieder da', await num(p) === n0 && await p.evaluate(() => T.getS().profile.name === 'Pause' && JSON.parse(localStorage.getItem('oche.profiles')).list.length === 2 && document.querySelector('.topbar, #view')), await num(p) + '/' + n0);
    ok('… mit Meldung', /wiederhergestellt/.test(await toast(p)), await toast(p)); await flush(p); await re(p); ok('… und nur einmal', !/wiederhergestellt/.test(await toast(p)));
    // Laufendes Spiel
    await p.evaluate(() => { T.startGame(T.freeCfg('x01', { start: 501 })); T.dispatch({ k: 'visit', s: 60 }); T.dispatch({ k: 'visit', s: 45 }); }); await flush(p);
    await p.evaluate(() => { T.NV.off = true; localStorage.clear(); }); await re(p); ok('Web-Speicher geleert: laufendes Spiel kommt mit', await p.evaluate(() => { const g = JSON.parse(localStorage.getItem('oche.v1.game') || 'null'); return !!g && g.events.length === 2; }));
    await p.evaluate(() => { if (T.getG()) T.finishGame(true); T.go('home'); }); await flush(p);
    // Datei älter als der Web-Speicher (gleiche Linie): Web gilt, auch wenn die Datei einmal nicht geschrieben wurde
    const alt = D.files.get('DATA/stand/stand.json'); await p.evaluate(() => { T.getS().profile.name = 'Neuer'; T.commit(); T.NV.off = true; }); D.files.set('DATA/stand/stand.json', alt); D.files.delete('DATA/stand/neu.json'); await re(p);
    ok('Ältere Datei überschreibt nie den neueren Web-Speicher', await p.evaluate(() => T.getS().profile.name) === 'Neuer'); await flush(p);
    // Datei neuer (Web-Speicher auf altem Stand, z. B. hart beendet)
    const web = await p.evaluate(() => Object.fromEntries(Object.entries(localStorage))); await p.evaluate(() => { T.getS().profile.name = 'Datei neuer'; T.commit(); }); await flush(p);
    await p.evaluate(w => { T.NV.off = true; localStorage.clear(); for (const k in w) localStorage.setItem(k, w[k]); }, web); await re(p);
    ok('Neuere Datei holt den verlorenen Schritt zurück', await p.evaluate(() => T.getS().profile.name) === 'Datei neuer');
    // Speicher weg und schon neu gespielt (andere Linie): zusammenführen
    await flush(p); await p.evaluate(() => { T.NV.off = true; const s = T.freshState(); s.profile.ob = 1; s.profile.wk = '2999-01-01'; s.sessions.push({ id: 'neu1', ts: Date.now(), mode: 'x01', t: '501', sm: T.emptySm ? T.emptySm() : {}, v: [], res: {} }); s.updatedAt = Date.now(); localStorage.clear(); localStorage.setItem('oche.v1', JSON.stringify(s)); }); await re(p);
    ok('Andere Linie: beide Stände vereint', await p.evaluate(() => T.getS().sessions.some(x => x.id === 'neu1')) && await num(p) > n0 - 1, await num(p) + '/' + n0);
    // Kaputt
    await flush(p); await p.evaluate(() => { T.getS().profile.name = 'Letzter'; T.commit(); }); await flush(p); const n1 = await num(p);
    D.files.set('DATA/stand/stand.json', D.files.get('DATA/stand/stand.json').slice(0, 900)); await p.evaluate(() => { T.NV.off = true; localStorage.clear(); }); await re(p);
    ok('stand.json abgeschnitten: alt.json springt ein', await num(p) === n1); await flush(p);
    { const d = D.stand(); d.k['oche.v1'] = d.k['oche.v1'].replace('Pause', 'Fremd').replace(/"xp":\d+/, '"xp":999999'); D.files.set('DATA/stand/stand.json', js(d)); D.files.delete('DATA/stand/alt.json'); }
    await p.evaluate(() => { T.NV.off = true; localStorage.clear(); }); await re(p); ok('Prüfsumme falsch, nichts anderes da: App startet, Meldung', await p.evaluate(() => T.getS().sessions.length) === 0 && /beschädigt/.test(await toast(p)), await toast(p));
    ok('Keine Fehler', !p.errs.length, p.errs[0]);
  }
  { // Abbruch zwischen Schreiben und Umbenennen
    const p = await dev(), D = p.D; await flush(p); D.fail['Filesystem.rename'] = 'I/O error'; await p.evaluate(() => { T.getS().profile.name = 'Mitten'; T.commit(); }); await flush(p); D.fail = {};
    ok('Abbruch beim Umbenennen: neu.json ist da', D.files.has('DATA/stand/neu.json')); await p.evaluate(() => { T.NV.off = true; localStorage.clear(); }); await re(p); ok('… und wird benutzt', await p.evaluate(() => T.getS().profile.name) === 'Mitten');
    // Schreiben scheitert: App läuft weiter, nächster Versuch klappt
    D.fail['Filesystem.writeFile'] = 'No space left'; await p.evaluate(() => { T.getS().profile.name = 'Voll'; T.commit(); }); await flush(p); ok('Schreiben scheitert: App läuft, bleibt vorgemerkt', await p.evaluate(() => T.NV.dirty)); D.fail = {}; await flush(p); ok('… nächster Versuch klappt', /"name":"Voll"/.test(D.stand().k['oche.v1']));
    ok('Keine Fehler', !p.errs.length, p.errs[0]);
  }
  { // Lesen scheitert: nie blind überschreiben
    const p = await dev(), D = p.D, n = await num(p); await flush(p); const gut = D.files.get('DATA/stand/stand.json'); await p.evaluate(() => { T.NV.off = true; localStorage.clear(); }); D.fail['Filesystem.readFile'] = 'Permission denied'; await re(p);
    ok('Sicherung unlesbar: App startet trotzdem', !!await p.evaluate(() => T.getRoute())); await flush(p); ok('… und überschreibt sie nicht', D.files.get('DATA/stand/stand.json') === gut); D.fail = {};
    const nl = p.waitForNavigation({ timeout: 8000 }).catch(() => null); await p.evaluate(() => { T.NV.dirty = true; T.nvSave(); }); await nl; await wait(p, 900); ok('… sobald lesbar, ist der Stand wieder da', await num(p) === n, await num(p) + '/' + n);
    await flush(p); D.slow['Filesystem.readFile'] = 1500; await p.addInitScript(() => { window.__ocheNvRead = 300; }); await re(p); ok('Lesen hängt: Start wartet nicht ewig, Stand aus dem Web-Speicher', await num(p) === n); ok('Keine Fehler', !p.errs.length, p.errs[0]);
  }
  { // iPhone: anderer Ort; Konto: keine Schlüssel in der Datei, danach „bitte neu anmelden“
    const p = await dev({ platform: 'ios' }), D = p.D; await flush(p); ok('iPhone: Datei in Library (in der iCloud-Sicherung)', D.files.has('LIBRARY/stand/stand.json'));
    await login(p, 'phone@example.com', 'Phone_1');
    ok('Konto: Anmelden und Abgleich in der nativen Fassung', await until(p, () => T.AC.st === 'ok' && !T.AC.run)); await p.evaluate(() => T.closeLayer()); await flush(p);
    const s = await p.evaluate(() => { const l = JSON.parse(localStorage.getItem('oche.acct')).links, x = Object.values(l)[0]; return [x.s.a, x.s.r].filter(Boolean); }), F = [...D.files.values()].join(''); ok('Datei enthält keine Anmelde-Schlüssel und keine Basis-Stände', s.length > 0 && s.every(x => !F.includes(x)) && !/oche\.acct\.b\./.test(F), s.length);
    const n = await num(p); await p.evaluate(() => { T.NV.off = true; localStorage.clear(); }); await re(p); await set(p); ok('Nach Verlust: Stand da, Konto bittet um neue Anmeldung', await num(p) === n && /neu an/i.test(await txt(p)), (await txt(p)).slice(0, 200));
    await login(p, 'phone@example.com');
    ok('… danach zählt nichts doppelt', await until(p, () => T.AC.st === 'ok' && !T.AC.run) && await num(p) === n, await num(p) + '/' + n); ok('Keine Fehler', !p.errs.length, p.errs[0]);
    await p.context().setOffline(true);
  }
  { // Alles löschen
    const p = await dev(), D = p.D; await flush(p); D.files.set('DATA/ansagen/go.json', '{}'); D.fail['Filesystem.rmdir'] = 'busy'; await set(p); await cl(p, 'lg.wipe'); await p.locator('.dlg .btn.danger').click(); await wait(p, 600); ok('Löschen: Datei lässt sich nicht löschen → Meldung, nichts verloren', await num(p) > 0 && D.stand() !== null);
    D.fail = {}; await cl(p, 'lg.wipe'); await p.locator('.dlg .btn.danger').click(); await until(p, () => T.getRoute() === 'welcome' || !T.getS().sessions.length); await wait(p, 700); ok('Löschen: auch Dateien und Aufnahmen sind weg, nichts kommt zurück', await num(p) === 0 && !D.files.has('DATA/ansagen/go.json') && !(D.stand() && /"sessions":\[\{/.test(D.stand().k['oche.v1'] || '')));
  }

  /* ================= 2. Zurück ================= */
  {
    const p = await dev(), D = p.D, back = async () => { await fire(p, 'App:backButton', { canGoBack: false }); await wait(p, 250); }, at = () => p.evaluate(() => [T.getRoute(), document.querySelectorAll('#layer > .sheet, #layer > .dlg').length].join());
    ok('Kein Browser-Verlauf in der Hülle', await p.evaluate(() => !T.BK.on && history.length <= 3 && !(history.state && history.state.oche)));
    await nav(p, 'play'); await cl(p, 'mp.gm', 'x01'); await cl(p, 'mp.botSheet'); ok('Blatt offen', await at() === 'play,1'); await back(); ok('Zurück schließt das Blatt', await at() === 'play,0'); await back(); ok('Zurück: Spielauswahl', await p.locator('.play-pick').count() === 1); await back(); ok('Zurück: Start', await at() === 'home,0');
    ok('Vorher nicht verlassen', !D.names('App.minimizeApp').length); await back(); ok('Zurück auf „Start“: App in den Hintergrund', D.names('App.minimizeApp').length === 1);
    await p.evaluate(() => { T.startGame(T.freeCfg('x01', { start: 501 })); T.dispatch({ k: 'visit', s: 60 }); }); await back(); ok('Zurück im Spiel fragt nach', await at() === 'game,1'); await back(); ok('… und noch einmal spielt weiter', await at() === 'game,0');
    await p.evaluate(() => { T.finishGame(true); T.closeLayer(); T.go('home'); }); await set(p); await p.locator('.lg-foot a').nth(1).click(); await wait(p, 200); ok('Rechtsseite offen', await p.locator('.nv-doc').count() === 1); await back(); ok('Zurück schließt nur die Rechtsseite', await p.locator('.nv-doc').count() === 0 && await at() === 'settings,0'); ok('Hilfe erklärt Zurück für Android', /Zurück-Taste oder -Geste/.test(await p.evaluate(() => T.acT('help.back')))); ok('Keine Fehler', !p.errs.length, p.errs[0]);
  }
  {
    const p = await dev({ platform: 'ios' }), sw = async (x0, dx, dy = 0) => p.evaluate(async ([x0, dx, dy]) => { const el = document.elementFromPoint(x0, 400), t = (x, y) => [new Touch({ identifier: 1, target: el, clientX: x, clientY: y })], f = (n, x, y) => el.dispatchEvent(new TouchEvent(n, { bubbles: true, cancelable: true, touches: n === 'touchend' ? [] : t(x, y), changedTouches: t(x, y) })); f('touchstart', x0, 400); for (let i = 1; i <= 8; i++) { f('touchmove', x0 + dx * i / 8, 400 + dy * i / 8); await new Promise(r => setTimeout(r, 8)); } const s = !!document.querySelector('.nv-swipe'); f('touchend', x0 + dx, 400 + dy); await new Promise(r => setTimeout(r, 250)); return s; }, [x0, dx, dy]), rt = () => p.evaluate(() => T.getRoute());
    await nav(p, 'stats'); ok('iPhone: Wischen in der Mitte ist kein Zurück', !await sw(150, 200) && await rt() === 'stats'); await sw(8, 40); ok('iPhone: kurzes Wischen am Rand: nichts', await rt() === 'stats'); await sw(8, 90, 200); ok('iPhone: schräg nach unten: nichts', await rt() === 'stats');
    ok('iPhone: Wischen vom linken Rand geht zurück, Pfeil sichtbar', await sw(8, 150) && await rt() === 'home' && await p.locator('.nv-swipe').count() === 0); ok('iPhone: auf „Start“ passiert nichts', !await sw(8, 150) && await rt() === 'home' && !p.D.names('App.minimizeApp').length);
    await p.evaluate(() => { T.startGame(T.freeCfg('x01', { start: 501 })); T.dispatch({ k: 'visit', s: 60 }); }); await wait(p); await sw(6, 160); ok('iPhone: im Spiel fragt das Wischen nach', await p.locator('#layer > .dlg').count() === 1 && await rt() === 'game'); ok('Hilfe erklärt Wischen', /Wische vom linken Rand/.test(await p.evaluate(() => T.acT('help.back')))); ok('Keine Fehler', !p.errs.length, p.errs[0]);
  }

  /* ================= 3. Export, Import, Teilen, Ton, Vibration, Bildschirm ================= */
  for (const pf of ['android', 'ios']) {
    const p = await dev({ platform: pf }), D = p.D, n = await num(p); await set(p); await cl(p, 'lg.export'); await node(() => D.names('Share.share').length === 1);
    const a = D.names('Share.share')[0], f = [...D.files.keys()].find(k => /teilen\/dartpath-alle-daten-.*\.json$/.test(k)); ok(`${pf}: Export öffnet das Teilen-Menü mit Datei`, a && a.files && a.files.length === 1 && a.files[0].startsWith('file:///CACHE/teilen/') && !!f, js(a));
    const inh = f && Buffer.from(D.files.get(f), 'base64').toString('utf8'); ok(`${pf}: Datei ist vollständig (Umlaute, Spielstand)`, !!inh && JSON.parse(inh).profiles[0].state.sessions.length === n);
    D.share = 'cancel'; await wait(p, 200); await cl(p, 'lg.export'); await wait(p, 300); ok(`${pf}: Teilen abgebrochen: kein Fehler`, !p.errs.length && !/nicht|Fehler/.test((await toast(p)).split('|').pop()), await toast(p)); D.share = 'fail'; ok(`${pf}: Teilen scheitert: ehrliche Meldung`, await p.evaluate(() => T.saveFile('a.json', '{}', 'x')) === false); D.share = '';
    // Import: Umzug von der Web-App mit genau dieser Datei auf ein leeres Gerät
    const q = await dev({ platform: pf, seed: false }); await q.evaluate(() => { T.getS().profile.ob = 1; T.commit(); T.go('settings'); }); await wait(q, 200); 
    const [fc] = await Promise.all([q.waitForEvent('filechooser'), q.locator('[data-act="backupFile"]').click()]); const acc = await fc.element().getAttribute('accept'); await fc.setFiles({ name: 'dartpath-alle-daten.json', mimeType: 'application/json', buffer: Buffer.from(inh) }); await wait(q, 400); if (await q.locator('.dlg .btn').count()) { await q.locator('.dlg .btn.primary, .dlg .btn.danger').last().click(); await wait(q, 400); }
    ok(`${pf}: Umzug: Datei der Web-App einlesen`, await num(q) === n, await num(q) + '/' + n); ok(`${pf}: Dateiauswahl ohne zu engen Filter`, pf === 'ios' ? /json/.test(acc || '') : acc === null, acc); await flush(q); ok(`${pf}: … und sofort gesichert`, JSON.parse(q.D.stand().k['oche.v1']).sessions.length === n);
    // Vibration, Bildschirm, Ansage
    await p.evaluate(() => { T.vib(8); T.vib(20); T.vib(60); T.vib([30, 40, 80]); }); await wait(p, 100); ok(`${pf}: Vibration nativ`, D.names('Haptics.impact').map(x => x.style).join() === 'LIGHT,MEDIUM,HEAVY' && D.names('Haptics.notification').length === 1, js(D.names('Haptics.impact')));
    await p.evaluate(() => { T.getS().profile.settings.caller = 'score'; T.commit(); T.speak('Hundertachtzig'); }); await wait(p, 150); const sp = D.names('TextToSpeech.speak').pop(); ok(`${pf}: Ansager über die Stimme des Systems`, sp && sp.text === 'Hundertachtzig' && /^de/.test(sp.lang) && sp.voice === undefined, js(sp));
    D.ttsFail = true; await p.evaluate(() => T.speak('Eins')); await wait(p, 200); ok(`${pf}: Stimme fehlt: Hinweis statt Stille`, /fehlt eine Stimme/.test(await toast(p))); D.ttsFail = false;
    await p.evaluate(() => { T.closeLayer(); T.startGame(T.freeCfg('x01', { start: 501 })); }); await wait(p, 300); ok(`${pf}: Bildschirm bleibt im Spiel an`, D.names('KeepAwake.keepAwake').length >= 1); await p.evaluate(() => { T.finishGame(true); T.go('home'); }); await wait(p, 300); ok(`${pf}: danach wieder normal`, D.names('KeepAwake.allowSleep').length >= 1);
    ok(`${pf}: Kopieren`, await p.evaluate(async () => { let x = ''; document.addEventListener('copy', e => { x = document.getSelection().toString() || document.activeElement.value; }); try { await navigator.clipboard.writeText('abc'); return true; } catch (e) { return false; } })); ok(`${pf}: Keine Fehler`, !p.errs.length && !q.errs.length, p.errs[0] || q.errs[0]);
  }
  { // Eigene Ansagen: Datei und Wiederherstellung
    const p = await dev({ platform: 'ios' }), D = p.D; await p.evaluate(async () => { await T.recInit(); await T.recPut('180', { blob: new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'audio/mp4' }), type: 'audio/mp4', ts: 5 }); }); await wait(p, 100); const k = [...D.files.keys()].find(x => /ansagen\/180\.json/.test(x)); ok('Eigene Ansage zusätzlich als Datei, ohne iCloud', k === 'LIBRARY_NO_CLOUD/ansagen/180.json', k);
    await p.evaluate(() => new Promise(r => { T.REC.db.close(); const q = indexedDB.deleteDatabase('oche-calls'); q.onsuccess = q.onerror = q.onblocked = r; })); await re(p); await wait(p, 300); ok('IndexedDB geleert: Aufnahme kommt zurück', await p.evaluate(async () => { const r = await T.recGet('180'); return !!r && r.blob.size === 4 && r.blob.type === 'audio/mp4'; })); ok('Keine Fehler', !p.errs.length, p.errs[0]);
  }

  /* ================= 4. Spracheingabe ================= */
  for (const pf of ['android', 'ios']) {
    const g = async o => { const p = await dev({ platform: pf, url: URL_NI, g: o }); await p.evaluate(() => { T.getS().profile.wk = '2999-01-01'; T.closeLayer(); T.startGame(T.freeCfg('x01', { start: 501 })); }); await wait(p, 300); return p; }, rest = p => p.evaluate(() => T.active(T.getG().st, T.getG().cfg).st.rem);
    let p = await g({}); const D = p.D, mic = p.locator('.mic-btn'); ok(`${pf}: Mikrofon-Knopf da, noch keine Berechtigung gefragt`, await mic.count() === 1 && !D.names('SpeechRecognition.requestPermissions').length);
    await mic.click(); await wait(p, 300); const h = await txt(p, '.dlg'); ok(`${pf}: Hinweis nennt den richtigen Dienst`, (pf === 'ios' ? /Apple/ : /Google/).test(h) && !/Browser/.test(h) && !D.names('SpeechRecognition.requestPermissions').length, h.slice(0, 160));
    await p.locator('.dlg .btn.primary').click(); await node(() => D.names('SpeechRecognition.start').length === 1); const so = D.names('SpeechRecognition.start')[0]; ok(`${pf}: Berechtigung erst jetzt, dann hören`, D.names('SpeechRecognition.requestPermissions').length === 1 && so && /^de/.test(so.language) && so.partialResults === (pf === 'ios'), js(so));
    if (pf === 'ios') { await wait(p, 80); await fire(p, 'SpeechRecognition:partialResults', { matches: ['einhundert'] }); await wait(p, 300); await fire(p, 'SpeechRecognition:partialResults', { matches: ['einhundertvierzig', '140'] }); await node(() => D.names('SpeechRecognition.stop').length); await fire(p, 'SpeechRecognition:listeningState', { status: 'stopped' }); }
    ok(`${pf}: „einhundertvierzig“ wird eingetragen`, await until(p, () => { const G = T.getG(); return T.active(G.st, G.cfg).st.rem === 361; }), await rest(p));
    await p.evaluate(() => window.__fire('App:pause')); ok(`${pf}: Keine Fehler`, !p.errs.length, p.errs[0]);
    p = await g({ grant: false }); await p.locator('.mic-btn').click(); await wait(p, 300); await p.locator('.dlg .btn.primary').click(); await wait(p, 500); ok(`${pf}: Verweigert: Hinweis auf die Handy-Einstellungen, Punkte gehen von Hand`, /Einstellungen deines Handys/.test(await toast(p)) && await rest(p) === 501, await toast(p));
    p = await g({ avail: false }); await p.locator('.mic-btn').click(); await wait(p, 300); await p.locator('.dlg .btn.primary').click(); await wait(p, 500); ok(`${pf}: Kein Sprachdienst: Meldung statt Absturz`, (await toast(p)).length > 5 && !p.errs.length, await toast(p));
    if (pf === 'android') { p = await g({ perm: 'granted', speech: 'No match' }); await p.locator('.mic-btn').click(); await wait(p, 300); await p.locator('.dlg .btn.primary').click(); await wait(p, 500); ok('android: Nichts verstanden: Meldung', (await toast(p)).length > 5 && await rest(p) === 501, await toast(p)); }
  }

  /* ================= 5. Links, Rechtsseiten, keine Web-Reste ================= */
  {
    const H = await dev();
    await login(H, 'gast@example.com', 'Gast_1'); await login(await dev(), 'x@example.com', 'X_1');
    const W = await dev({ platform: 'ios' }); await login(W, 'wirt@example.com', 'Wirt_1'); for (const x of [H, W]) await x.evaluate(() => T.closeLayer()); 
    await nav(W, 'play'); await cl(W, 'mp.gm', 'x01'); await W.locator('button:has-text("Freund mit Konto")').first().click(); await W.waitForSelector('.fr-num b'); const c = (await W.locator('.fr-num b').innerText()).replace(/\D/g, ''); ok('Freund: Code mit 8 Ziffern', /^\d{8}$/.test(c), c);
    ok('QR-Bild zeigt auf die öffentliche Adresse, nicht auf die App', await W.evaluate(() => /^https:\/\/.+\/$/.test(T.APP_WEB)) && /location\.href/.test(fs.readFileSync(HTML, 'utf8')) && /APP_WEB \|\| /.test(fs.readFileSync(HTML, 'utf8')));
    for (const x of ['dartpath://', 'dartpath://m/', 'dartpath://m/123', 'dartpath://m/123456789', 'dartpath://m/12345678/../x', 'dartpath://m/<img src=x onerror=alert(1)>', 'https://evil.example/#m=12345678', 'dartpath://x/12345678', 'dartpath://m/1234567８', null, 5, '']) await fire(H, 'App:appUrlOpen', { url: x });
    ok('dartpath:// mit Unsinn: nichts passiert', !await H.locator('.sheet').count() && !H.errs.length && await H.evaluate(() => !T.frLinkCode()), H.errs[0]);
    await fire(H, 'App:appUrlOpen', { url: 'dartpath://m/' + c }); ok('dartpath://m/<Code>: Nachfrage mit dem Namen des Gastgebers', await until(H, () => { const s = document.querySelector('.sheet'); return s && /Wirt_1/.test(s.innerText); })); ok('In der App kein Knopf „In der App öffnen“', !await H.locator('.fr-app').count()); await cl(H, 'fr.ok'); ok('… und mitspielen', await until(W, () => /Gast_1/.test(document.body.innerText)));
    // Kaltstart mit Link, danach Neuladen: nur einmal
    const K = await dev(); K.D.launch = 'dartpath://m/87654321'; await re(K); await until(K, () => document.querySelector('.sheet')); const s1 = await K.locator('.sheet').count(); await K.evaluate(() => T.closeLayer()); await re(K); ok('Kaltstart über den Link öffnet „Mitspielen“ genau einmal', s1 === 1 && !await K.locator('.sheet').count());
    // Während eines Spiels
    await H.evaluate(() => { T.closeLayer(); T.startGame(T.freeCfg('x01', { start: 501 })); }); await wait(H, 200); await fire(H, 'App:appUrlOpen', { url: 'dartpath://m/11112222' }); await wait(H, 300); ok('Link mitten im Spiel stört nicht', await H.evaluate(() => T.getRoute() === 'game') && !H.errs.length, H.errs[0]);
    // Webseite hinter dem QR-Bild
    const A = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'; const Q = await dev({ web: true, url: URL_P + '#m=12345678', ua: A, seed: false }); await Q.evaluate(() => { T.getS().profile.ob = 1; T.commit(); }); await wait(Q, 200); if (!await Q.locator('.fr-app').count()) { await Q.goto('about:blank'); await Q.goto(URL_P + '#m=12345678'); await wait(Q, 500); }
    ok('Webseite am Handy: „In der App öffnen“ und Code', await Q.locator('.fr-app').getAttribute('href') === 'dartpath://m/12345678' && /1234 ?5678/.test(await txt(Q, '.sheet')) && await Q.locator('.sheet .btn.primary').count() >= 1, await txt(Q, '.sheet')); await Q.screenshot({ path: SHOT + 'web_link.png' });
    const E = await dev({ web: true, url: URL_P, seed: { days: 3 } }); await E.goto('about:blank'); await E.goto(URL_P + '#m=12345678'); await wait(E, 500); ok('Webseite am Computer: ohne den Knopf', !await E.locator('.fr-app').count() && await E.locator('.sheet').count() === 1);
  }
  for (const [pf, loc] of [['android', 'de-DE'], ['ios', 'en-GB']]) {
    const p = await dev({ platform: pf, locale: loc }), en = loc[0] === 'e'; await set(p); await p.waitForTimeout(200); const tx = await txt(p);
    ok(`${pf}/${loc}: Einstellungen nennen App-Version und Baunummer`, /1\.2\.3 \(45\)/.test(tx)); ok(`${pf}/${loc}: Einstellungen ohne Browser, Installieren, Webseite`, !/Browser|installier|Home-Bildschirm|website|home screen|\binstall/i.test(tx), (/.{30}(Browser|installier|Home-Bildschirm|website|home screen|\binstall).{30}/i.exec(tx) || [])[0]);
    ok(`${pf}/${loc}: Zeile zur Sicherung`, (en ? /extra copy saved/ : /zusätzlich gesichert um/).test(tx), await txt(p, '#storeInfo'));
    await cl(p, 'about'); const ab = await txt(p, '.about'); ok(`${pf}/${loc}: „Über“ passt zur App`, /1\.2\.3/.test(ab) && /Apple/.test(ab) && !/GitHub|deines Browsers|your browser/i.test(ab), ab.slice(0, 200)); await p.locator('.about a[href="lizenzen"]').click(); await wait(p, 150); ok(`${pf}/${loc}: Lizenzen in der App`, /Capacitor|capacitor/.test(await txt(p, '.nv-text')) && /Apache License/.test(await txt(p, '.nv-text'))); await p.keyboard.press('Escape'); ok('… Escape schließt nur sie', !await p.locator('.nv-doc').count() && await p.locator('.about').count() === 1); await p.evaluate(() => T.closeLayer());
    await p.context().setOffline(true);
    for (const [i, w] of [[0, en ? 'Legal notice' : 'Impressum'], [1, en ? 'Privacy policy' : 'Datenschutzerklärung'], [2, en ? 'Terms of use' : 'Nutzungsbedingungen']]) { await p.locator('.lg-foot a').nth(i).click(); await wait(p, 150); const s = await p.evaluate(() => { const e = document.querySelector('.nv-text'), r = document.querySelector('.nv-doc').getBoundingClientRect(); return { h: document.querySelector('.nv-doc h1').textContent, n: e.innerText.length, wide: e.scrollWidth > e.clientWidth + 1, w: r.width, raw: /\{\{|\[\[|undefined/.test(e.innerText) }; }); ok(`${pf}/${loc}: ${w} offline in der App`, s.h === w && s.n > 300 && !s.wide && !s.raw, js(s)); if (i === 1) await p.screenshot({ path: `${SHOT}recht_${pf}.png` }); await p.locator('.nv-doc button').click(); }
    await p.locator('.lg-foot a').nth(1).click(); await p.locator('.nv-text a[href="konto-loeschen.html"]').click(); await wait(p, 100); ok(`${pf}/${loc}: Verweis auf „Konto löschen“ öffnet in der App`, (en ? 'Delete account' : 'Konto löschen') === await p.locator('.nv-doc h1').textContent()); await p.locator('.nv-doc button').click();
    const hl = await p.evaluate(() => ({ ids: [...document.querySelectorAll('[data-act="help"]')].map(x => x.dataset.arg) })); await p.locator('[data-act="help"][data-arg="move"]').click(); await wait(p, 250); ok(`${pf}/${loc}: Hilfe zum Umzug`, (en ? /Save to Files/ : /In Dateien sichern/).test(await txt(p, '.sheet')), hl.ids.join());
    ok(`${pf}/${loc}: keine Installations-Hinweise`, await p.evaluate(() => { try { return !T.installHintDue(); } catch (e) { return false; } })); ok(`${pf}/${loc}: Keine Fehler, keine fremden Aufrufe`, !p.errs.length && !p.ext.length, p.errs[0] || p.ext[0]);
  }
  { // Texte der nativen Fassung: jeder benutzte Schlüssel da, DE und EN vollständig
    const p = await dev({ seed: false }), used = [...fs.readdirSync(path.join(DEV, 'src')).filter(f => /\.js$/.test(f)).map(f => fs.readFileSync(path.join(DEV, 'src', f), 'utf8')).join('\n').matchAll(/nvT\((?:NV\.hold \? )?'([\w.]+)'(?: : '([\w.]+)')?|NV\.note = 'nv\.(\w+)'/g)].flatMap(m => [m[1], m[2], m[3]]).filter(Boolean);
    const I = await p.evaluate(() => { const o = {}; for (const l of ['de', 'en']) o[l] = Object.fromEntries(Object.entries(T.I18N[l]).filter(([k]) => /^(nv|ac)\.|^help\.move/.test(k))); return o; }), kd = Object.keys(I.de).sort(), ke = Object.keys(I.en).sort();
    ok('Texte der App: alle benutzten Schlüssel da, DE = EN', used.length >= 8 && used.every(k => I.de['nv.' + k] && I.en['nv.' + k]) && kd.join() === ke.join() && kd.every(k => I.de[k] && I.en[k]), used.filter(k => !I.de['nv.' + k]).join() || used.length + ' / ' + kd.length);
  }
  {
    const h = fs.readFileSync(HTML, 'utf8'); ok('Native Fassung: kein Service Worker, Manifest, Aktualisieren-Hinweis', !/serviceWorker|manifest\.webmanifest|pwa-toast|rel="manifest"|SKIP_WAITING|googleapis/.test(h)); ok('Native Fassung: strenge CSP', /default-src 'none'; script-src 'sha256-/.test(h) && !/unsafe-eval|script-src[^;]*unsafe-inline/.test(h) && /worker-src 'none'/.test(h)); ok('Native Fassung: kein Werbe- oder Analyse-Baustein', !/admob|googleads|google-analytics|gtag|firebase|crashlytics|adservices/i.test(h.replace(/NV_PAGES = .*/, '')));
    ok('Native Fassung: nur eigene Dateien', fs.readdirSync(WWW).sort().join() === 'alt.html,fonts,index.html', fs.readdirSync(WWW).join());
    for (const [n, f] of [['Artifact', path.join(DEV, 'dist/artifact.html')], ['PWA', path.join(REPO, 'index.html')]]) { const x = fs.readFileSync(f, 'utf8'); ok(`${n}: kein nativer Code`, !/nvBoot|NV_PAGES|Capacitor|NvSpeech|nv-doc|--safe-area-inset|<native>/.test(x)); }
    const P = await dev({ web: true, url: URL_P }), X = await dev({ web: true, url: URL_A }); ok('PWA und Artifact starten wie bisher', await P.evaluate(() => T.getRoute()) === 'home' && await X.evaluate(() => T.getRoute()) === 'home' && await P.evaluate(() => T.BK.on) && !P.errs.length && !X.errs.length, P.errs[0] || X.errs[0]);
    const N = await dev({ web: true, url: URL_N }); ok('Native Fassung ohne Brücke (im Browser): startet trotzdem', await num(N) > 0 && !N.errs.length, N.errs[0]);
  }

  /* ================= 6. Abstände, Schrift, Start ================= */
  for (const pf of ['android', 'ios']) for (const [vn, vp, ins] of [['hoch', { width: 390, height: 844 }, [59, 0, 34, 0]], ['quer', { width: 844, height: 390 }, [0, 59, 21, 59]]]) {
    const p = await dev({ platform: pf, vp, scheme: vn === 'hoch' ? 'light' : 'dark' }); await p.evaluate(([t, r, b, l]) => { const s = document.documentElement.style; s.setProperty('--safe-area-inset-top', t + 'px'); s.setProperty('--safe-area-inset-right', r + 'px'); s.setProperty('--safe-area-inset-bottom', b + 'px'); s.setProperty('--safe-area-inset-left', l + 'px'); }, ins); await wait(p, 100);
    // Kein Knopf, kein Text unter Statusleiste, Kerbe oder Gestenleiste
    const chk = () => p.evaluate(([t, r, b, l]) => { const bad = []; for (const e of document.querySelectorAll('#app button, #app h1, #app a, #layer button, .nv-doc button, .nv-doc h1')) { const q = e.getBoundingClientRect(), st = getComputedStyle(e); const v = e.closest('#view, .sheet'); if (!q.width || st.visibility === 'hidden' || (v && q.bottom <= t)) continue; if (v && e.closest('.deck, .topbar, .bottom-nav') == null) { if (q.left < l - 1 || q.right > innerWidth - r + 1) bad.push(e.textContent.trim().slice(0, 20) + ' seitlich'); continue; } if (q.top < t - 1 || q.left < l - 1 || q.right > innerWidth - r + 1 || q.bottom > innerHeight - b + 1) bad.push(`${e.textContent.trim().slice(0, 20)} ${[q.left, q.top, q.right, q.bottom].map(Math.round)}`); } return bad.concat(document.documentElement.scrollWidth > innerWidth ? ['zu breit'] : []); }, ins);
    const bad = []; for (const r of ['home', 'path', 'train', 'stats', 'settings']) { await p.evaluate(r => T.go(r), r); await wait(p, 120); for (const x of await chk()) bad.push(r + ': ' + x); } await p.evaluate(() => T.startGame(T.freeCfg('x01', { start: 501 }))); await wait(p, 200); for (const x of await chk()) bad.push('Spiel: ' + x); await p.screenshot({ path: `${SHOT}spiel_${pf}_${vn}.png` }); await p.evaluate(() => { T.finishGame(true); T.closeLayer(); T.go('settings'); }); await p.locator('.lg-foot a').first().click(); await wait(p, 120); for (const x of await chk()) bad.push('Recht: ' + x); await p.locator('.nv-doc button').click();
    ok(`${pf} ${vn}: nichts liegt unter Statusleiste, Kerbe oder Gestenleiste`, !bad.length, bad.slice(0, 4).join(' | '));
    ok(`${pf} ${vn}: Statusleiste passt zum Aussehen`, p.D.names('SystemBars.setStyle').pop().style === (vn === 'hoch' ? 'LIGHT' : 'DARK')); if (vn === 'hoch') { await p.evaluate(() => { T.closeLayer(); T.go('settings'); }); await cl(p, 'setPref', 'theme=dark'); ok(`${pf}: Umschalten auf dunkel färbt die Leiste um`, p.D.names('SystemBars.setStyle').pop().style === 'DARK'); ok(`${pf}: kein Text markierbar, in Feldern schon`, await p.evaluate(() => { const i = document.createElement('input'); document.body.appendChild(i); const r = getComputedStyle(document.querySelector('h1')).userSelect === 'none' && getComputedStyle(i).userSelect !== 'none'; i.remove(); return r; })); }
    ok(`${pf} ${vn}: Startbild geht erst nach dem ersten Bild weg`, (() => { const c = p.D.calls.map(x => x[0]); return c.includes('SplashScreen.hide') && c.indexOf('SplashScreen.hide') > c.indexOf('App.getInfo'); })()); ok(`${pf} ${vn}: Keine Fehler`, !p.errs.length, p.errs[0]);
  }

  /* ================= 7. Offline: jeder Hauptbereich ================= */
  for (const [pf, loc] of [['ios', 'de-DE'], ['android', 'en-GB']]) {
    const p = await dev({ platform: pf, locale: loc }), L = `${pf} offline: `; p.setDefaultTimeout(8000); await p.context().setOffline(true); const en = loc[0] === 'e', rt = () => p.evaluate(() => T.getRoute()), ok2 = (n, c, x) => ok(L + n, c && !p.errs.length, p.errs[0] || x);
    for (const r of ['home', 'path', 'play', 'train', 'stats']) { await nav(p, r); ok2(r, await rt() === r && (await txt(p)).length > 80); }
    const spiel = async (cfg, ev) => p.evaluate(([cfg, ev]) => { const c = cfg.l ? T.levelCfg(cfg.l) : T.freeCfg(cfg.m, cfg.o || {}), n = T.getS().sessions.length; T.startGame(c); for (let i = 0; i < 400 && T.getG() && !T.getG().st.done && T.getRoute() === 'game'; i++) { const G = T.getG(); if (G.finishing) break; const a = T.active(G.st, G.cfg), s = a.st; let e; if (a.c.type === 'leg') e = s.rem > 170 ? { k: 'visit', s: 100 } : T.CHECKOUTS[s.rem] ? { k: 'visit', s: s.rem, cd: 3, dd: 1 } : { k: 'visit', s: 1 }; else if (a.c.type === 'bobs27') e = { k: 'hpr', h: 1 }; else if (a.c.params.input === 'hit_miss') e = { k: 'hit', v: i % 2 ? 'HIT' : 'MISS' }; else if (a.c.params.input === 'hit_sdt') e = { k: 'hit', v: i % 2 ? 'S' : 'T' }; else if (a.c.params.input === 'hit_bull') e = { k: 'hit', v: i % 2 ? '25' : 'BULL' }; else if (a.c.type === 'quiz') e = { k: 'ans', path: ['T20', 'D20'] }; else e = { k: 'dart', seg: T.dblTarget(s.rem) || 'S20' }; T.dispatch(e); } return n; }, [cfg, ev]);
    let n = await spiel({ m: 'x01', o: { start: 301 } }); await until(p, () => T.getRoute() === 'result'); ok2('301 zu Ende spielen, Ergebnis gespeichert', await rt() === 'result' && await num(p) === n + 1, await rt());
    n = await spiel({ m: 'drill' }); await until(p, () => T.getRoute() === 'result'); ok2('Training: Doppel-Drill', await num(p) === n + 1); n = await spiel({ l: await p.evaluate(() => T.levelCfg(1).n) }); await until(p, () => T.getRoute() === 'result'); ok2('Level auf dem Pfad', await num(p) === n + 1);
    // Match gegen den Bot
    await p.evaluate(() => { T.closeLayer(); T.go('home'); }); await nav(p, 'play'); await cl(p, 'mp.gm', 'x01'); await p.evaluate(() => { const m = T.getMPS(); if (m) m.start = 301; }); await cl(p, 'mp.botSheet'); await cl(p, 'mp.botOk'); await cl(p, 'mp.start'); await wait(p, 400); ok2('Match-Aufstellung startet ein Spiel', await rt() === 'game', await rt());
    await p.evaluate(() => { const G = T.getG(); if (G) T.finishGame(true); T.closeLayer(); T.go('home'); });
    await p.evaluate(() => { T.schOpen('lesson', T.LESSONS[0].id, true); }); await wait(p, 150); ok2('Technik-Schule', await p.locator('.sf').count() >= 1); await p.evaluate(() => T.go('settings')); await cl(p, 'lg.export'); await node(() => p.D.names('Share.share').length); ok2('Daten exportieren', p.D.names('Share.share').length === 1);
    await p.evaluate(() => T.speak('180')); await wait(p, 80); ok2('Ansager', p.D.names('TextToSpeech.speak').length >= 1);
    const n1 = await num(p); await re2(p); async function re2(p) { await flush(p); await p.context().setOffline(false); await re(p); await p.context().setOffline(true); } ok2('Neustart: Stand da', await num(p) === n1, await num(p) + '/' + n1);
    await set(p); await cl(p, 'ac.open'); await p.fill('#acMail', 'offline@example.com'); await cl(p, 'ac.send'); await wait(p, 300); ok2('Konto ohne Netz: verständliche Meldung', (en ? /You are offline/ : /Du bist offline/).test(await txt(p, '.sheet')), (await txt(p, '.sheet')).slice(0, 120)); await p.evaluate(() => T.closeLayer());
    ok(L + 'kein einziger Aufruf nach außen', !p.ext.length, p.ext[0]);
  }

  /* ================= Der Rauchtest für echte Geräte (mobile/test) läuft auch gegen die Attrappe ================= */
  for (const pf of ['android', 'ios']) {
    const D = geraet({ platform: pf }), c = await b.newContext({ locale: 'en-US', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), { ablauf, SEITE } = await import('file://' + path.join(REPO, 'mobile/test/pruefen.mjs')), URL_R = await testHtml([], HTML, { intro: true }); let p; const log = console.log, zeilen = [];
    const auf = async () => { p = await c.newPage(); await D.attach(p); await p.goto(URL_R); await wait(p, 400); }; await auf();
    const g = { schnell: true, js: async x => { const t = await p.evaluate(`(${SEITE.replace(/^\/\*[\s\S]*?\*\/\s*/, '')})(${js(x)})`); return JSON.parse(t); }, bild: async () => {}, neustart: async () => { await p.close({ runBeforeUnload: false }); await auf(); }, ...(pf === 'android' ? { zurueck: async () => { await fire(p, 'App:backButton', {}); await wait(p, 300); }, vorn: async () => !D.names('App.minimizeApp').length, link: async u => fire(p, 'App:appUrlOpen', { url: u }) } : {}) };
    let f = -1; console.log = x => zeilen.push(x); try { f = await ablauf(g, pf); } catch (e) { zeilen.push(e.message); } finally { console.log = log; } ok(`${pf}: Rauchtest-Ablauf`, f === 0, zeilen.filter(x => !/^PASS|^Gerät|GRÜN/.test(x)).join(' | '));
  }

  /* ================= 8. Projekte für Android und iOS ================= */
  {
    const app = JSON.parse(rd('mobile/app.json')), name = JSON.parse(rd('dev/app-name.json')).name, pk = JSON.parse(rd('mobile/package.json')), lock = JSON.parse(rd('mobile/package-lock.json')).packages, man = rd('mobile/android/app/src/main/AndroidManifest.xml').replace(/<!--[\s\S]*?-->/g, ''), gr = rd('mobile/android/app/build.gradle'), va = rd('mobile/android/variables.gradle'), pl = rd('mobile/ios/App/App/Info.plist'), pr = rd('mobile/ios/App/App.xcodeproj/project.pbxproj'), xc = rd('mobile/ios/App/App/App.xcconfig'), cap = rd('mobile/capacitor.config.js').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
    ok('App-ID zentral, Testfassung mit .test', /^[a-z]+(\.[a-z]+)+$/.test(app.id) && /applicationIdSuffix '\.test'/.test(gr) && xc.includes('APP_ID = ' + app.id) && xc.includes('APP_NAME = ' + name) && xc.includes('MARKETING_VERSION = ' + app.version) && /"\$\(APP_ID\)\.test"/.test(pr) && !gr.includes(`"${app.id}"\n        minSdk`));
    ok('Bausteine: feste Versionen, Lockfile passt', Object.entries({ ...pk.dependencies, ...pk.devDependencies }).every(([k, v]) => /^\d+\.\d+\.\d+$/.test(v) && lock['node_modules/' + k].version === v)); ok('Lizenzliste vollständig', Object.keys(pk.dependencies).filter(k => k !== '@capacitor/core').every(k => rd('mobile/lizenzen.json').includes(`"${k} ${pk.dependencies[k]}"`)));
    ok('Keine Server-Adresse in der Hülle', !/\burl:|cleartext|allowNavigation/.test(cap)); ok('Android: nur nötige Berechtigungen', [...man.matchAll(/uses-permission android:name="android\.permission\.(\w+)"(?! tools:node="remove")/g)].map(m => m[1]).sort().join() === 'INTERNET,MODIFY_AUDIO_SETTINGS,RECORD_AUDIO,VIBRATE'); ok('Android: aktuelle Ziel-Version (mindestens 36)', +/targetSdkVersion = (\d+)/.exec(va)[1] >= 36 && /targetSdkVersion rootProject\.ext\.targetSdkVersion/.test(gr));
    ok('Android: Sicherung nur mit dem Ordner stand/', /<cloud-backup>\s*<include domain="file" path="stand\/" \/>\s*<\/cloud-backup>/.test(rd('mobile/android/app/src/main/res/xml/sicherung.xml')) && !/sharedpref|domain="root"|app_webview/.test(rd('mobile/android/app/src/main/res/xml/sicherung_alt.xml')));
    ok('iOS: Begründungen DE/EN, Verschlüsselung, Schema', /NSMicrophoneUsageDescription/.test(pl) && /NSSpeechRecognitionUsageDescription/.test(pl) && /ITSAppUsesNonExemptEncryption<\/key>\s*<false\/>/.test(pl) && /<string>dartpath<\/string>/.test(pl) && ['de', 'en'].every(l => (rd(`mobile/ios/App/App/${l}.lproj/InfoPlist.strings`).match(/^NS\w+ = ".+";$/gm) || []).length === 2)); ok('iOS: Privacy-Manifest ohne Tracking, im Projekt', /NSPrivacyTracking<\/key>\s*<false\/>/.test(rd('mobile/ios/App/App/PrivacyInfo.xcprivacy')) && /PrivacyInfo\.xcprivacy in Resources/.test(pr) && /InfoPlist\.strings in Resources/.test(pr));
    const g = spawnSync('git', ['ls-files', '-co', '--exclude-standard', 'mobile'], { cwd: REPO, encoding: 'utf8' }).stdout.split('\n').filter(Boolean); if (g.length) ok('Repo: keine Bausteine, Ausgaben oder Schlüssel', !g.some(f => /node_modules|\/build\/|\.apk$|\.aab$|\.p8$|\.p12$|\.jks$|mobileprovision|local\.properties|mobile\/www\//.test(f)) && g.filter(f => /\.keystore$/.test(f)).join() === 'mobile/android/app/probe.keystore');
    const k = rd('konto-loeschen.html'); ok('konto-loeschen.html: DE/EN, Weg in der App und per E-Mail', /<main lang="de">[\s\S]*„Konto löschen“[\s\S]*per E-Mail[\s\S]*<main lang="en">[\s\S]*Delete account[\s\S]*by email/.test(k) && k.includes(name));
    ok('store.md ist da und nennt die wichtigsten Schritte', ['TestFlight', '12 Tester', 'Datensicherheit', 'Altersfreigabe', 'Kurzbeschreibung'].every(x => rd('dev/docs/store.md').includes(x)));
  }
  // Fehler im Offline-Betrieb und beim absichtlichen Ausfall zählt jede Gruppe selbst
  await b.close(); M.close && M.close();
  console.log(R.join('\n')); const f = R.filter(x => x.startsWith('FAIL')).length; console.log(`${R.length - f}/${R.length} PASS`); process.exit(f ? 1 : 0);
})().catch(e => { console.log(R.join('\n')); console.log('ABBRUCH', e.stack); process.exit(1); });

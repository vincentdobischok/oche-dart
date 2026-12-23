// Phase A: Wake Lock (T3), Fehler-Handler (T9), Wiederherstellen (T16), andere Tabs (T19), Speicher-Warnung (T6),
// Backup/Import/Reset mit Rückgängig (T7), Erinnerung, Safari-Hinweis (T8), Über Oche (T13), Theme-Farbe (T21), Shortcuts (T22).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { out } = require('./env');
const { testHtml } = require('../qa/harness');
const R = []; const ok = (n, c, x = '') => R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' ? ' – ' + x : ''));
const SHOT = out('phase_a');
const wait = (p, ms = 200) => p.waitForTimeout(ms);
const sess = (id, ts, d = 30) => ({ id, ts, mode: 'x01', n: null, t: '501', sm: { d, p: d * 10, pd: d }, v: [], res: { value: 50, stars: null, passed: null, label: 'x', ab: 0 } });
const FAKE_CLAUDE = () => { window.claude = { use: async n => n === 'user' ? { id: async () => null } : null }; };

(async () => {
  const URL = await testHtml(['wakeSync', 'otherTab', 'errLog', 'IS_ARTIFACT', 'APP_BUILD']);
  // Phase B: Datei-Download steckt nur noch in der PWA-Variante (B8) → Backup-Datei-Tests gegen dist/pwa-src.html
  const URL_PWA = await testHtml(['wakeSync', 'otherTab', 'errLog', 'IS_ARTIFACT', 'APP_BUILD'], path.join(__dirname, '..', 'dist', 'pwa-src.html'));
  const b = await chromium.launch();
  const newPage = async (opts = {}, init) => {
    const ctx = await b.newContext({ locale: 'de-DE', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, ...opts });
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    if (init) await p.addInitScript(init.fn || init, init.arg);
    return { ctx, p };
  };
  const act = async (p, a, arg) => { await p.locator(`[data-act="${a}"]${arg != null ? `[data-arg="${arg}"]` : ''}:visible`).first().click(); await wait(p, 180); };

  /* ---------- T3: Wake Lock ---------- */
  {
    const { ctx, p } = await newPage({}, () => {
      window.__wl = { req: 0, rel: 0, active: 0 };
      Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => { __wl.req++; __wl.active++;
        const s = { released: false, release: async () => { if (!s.released) { s.released = true; __wl.rel++; __wl.active--; } }, addEventListener() {} }; return s; } } });
    });
    await p.goto(URL); await wait(p, 300);
    ok('Wake: auf der Startseite nicht aktiv', (await p.evaluate(() => __wl.req)) === 0);
    await p.evaluate(() => T.startGame(T.freeCfg('x01', { start: 501 }))); await wait(p, 300);
    ok('Wake: im Spiel angefordert', (await p.evaluate(() => __wl.active)) === 1);
    await act(p, 'g.close'); await p.locator('.dlg .btn.danger').click(); await wait(p, 400);
    ok('Wake: nach dem Spiel freigegeben', (await p.evaluate(() => __wl.active)) === 0, JSON.stringify(await p.evaluate(() => __wl)));
    await p.evaluate(() => { T.getS().profile.settings.wake = false; T.commit(); T.startGame(T.freeCfg('x01', { start: 501 })); }); await wait(p, 300);
    ok('Wake: Einstellung „Aus“ wird beachtet', (await p.evaluate(() => __wl.active)) === 0);
    await p.evaluate(() => { T.getS().profile.settings.wake = true; T.commit(); T.wakeSync(); }); await wait(p, 200);
    ok('Wake: wieder an → angefordert', (await p.evaluate(() => __wl.active)) === 1);
    ok('Wake: keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ---------- T9: globaler Fehler-Handler ---------- */
  {
    const { ctx, p } = await newPage();
    await p.goto(URL); await wait(p, 300);
    await p.evaluate(() => setTimeout(() => { throw new Error('Testfehler'); }, 0)); await wait(p, 300);
    ok('Fehler: Hinweis-Karte statt weißem Bildschirm', await p.locator('#layer .err-card').isVisible());
    const log = await p.evaluate(() => JSON.parse(localStorage.getItem('oche.errlog') || '[]'));
    ok('Fehler: lokal protokolliert', log.length === 1 && /Testfehler/.test(log[0].m), JSON.stringify(log).slice(0, 120));
    await p.screenshot({ path: SHOT + 'error-card.png' });
    await p.locator('#layer .err-card .btn.primary').click(); await wait(p, 300);
    ok('Fehler: „Weiter“ schließt die Karte', !(await p.locator('#layer .err-card').count()) && (await p.locator('#view').innerText()).length > 50);
    await act(p, 'nav', 'settings');
    ok('Fehler: Protokoll kopierbar in den Einstellungen', await p.locator('[data-act="copyErrlog"]').isVisible());
    await ctx.close();
  }

  /* ---------- T16: Spielstand wiederherstellen ---------- */
  {
    const snapOld = { cfg: { mode: 'x01', type: 'leg', src: 'free', title: '501', params: { start: 501, maxDarts: 0, doubleOut: true, input: 'visit' } }, events: [{ k: 'visit', s: 60 }, { k: 'visit', s: 100 }], mode: 'visit', t0: Date.now() };
    for (const [name, snap, expect] of [
      ['alter Spielstand ohne Version lädt', snapOld, 341],
      ['Spielstand mit Version 1 lädt', { ...snapOld, ver: 1 }, 341],
      ['ungültige Events werden verworfen', { ...snapOld, events: [{ k: 'visit', s: 60 }, { k: 'visit', s: 999 }, { k: 'visit', s: 'x' }, { k: 'dart', seg: 'T25' }, { k: 'visit', s: 179 }] }, 441],
      ['fremde Version → sauber verworfen', { ...snapOld, ver: 99 }, null],
      ['kaputte Konfiguration → sauber verworfen', { ...snapOld, cfg: { mode: 'x01', type: 'gibtsnicht', params: {} } }, null],
      ['Konfiguration wird neu gebaut (keine fremden Felder)', { ...snapOld, cfg: { ...snapOld.cfg, title: '<img src=x onerror=alert(1)>', params: { ...snapOld.cfg.params, start: 99999 } } }, 341],
    ]) {
      const { ctx, p } = await newPage({}, { fn: s => { if (!sessionStorage.getItem('x')) { localStorage.setItem('oche.v1.game', JSON.stringify(s)); sessionStorage.setItem('x', 1); } }, arg: snap });
      await p.goto(URL); await wait(p, 500);
      const r = await p.evaluate(() => { const G = T.getG(); return { route: T.getRoute(), rem: G ? T.active(G.st, G.cfg).st.rem : null, title: G ? G.cfg.title : '', toast: (document.querySelector('.toast') || {}).textContent || '', stored: localStorage.getItem('oche.v1.game') }; });
      if (expect == null) ok('Restore: ' + name, r.route === 'home' && /nicht wiederhergestellt|konnte/i.test(r.toast) && !r.stored, JSON.stringify(r).slice(0, 160));
      else ok('Restore: ' + name, r.route === 'game' && r.rem === expect && !/</.test(r.title), JSON.stringify({ route: r.route, rem: r.rem, title: r.title }));
      ok('Restore: ' + name + ' – keine Fehler', !p.errs.length, p.errs.join(' | '));
      await ctx.close();
    }
  }

  /* ---------- T19: Änderungen aus anderen Tabs ---------- */
  {
    const ctx = await b.newContext({ locale: 'de-DE', viewport: { width: 390, height: 844 } });
    const p1 = await ctx.newPage(), p2 = await ctx.newPage(); const errs = []; p1.on('pageerror', e => errs.push(e.message));
    await p1.goto(URL); await p2.goto(URL); await wait(p1, 400);
    await p2.evaluate(() => { T.getS().profile.name = 'ZweiterTab'; T.commit(); }); await wait(p1, 300);
    ok('Tabs: Startseite übernimmt Stand aus anderem Tab', (await p1.evaluate(() => T.getS().profile.name)) === 'ZweiterTab' && /zweitertab/i.test(await p1.locator('#view').innerText()));
    await p1.evaluate(() => T.startGame(T.freeCfg('x01', { start: 501 }))); await wait(p1, 300);
    await p2.evaluate(() => { const S = T.getS(); S.sessions.push({ id: 'tab2', ts: Date.now() - 1000, mode: 'x01', n: null, t: '501', sm: { d: 9, p: 90, pd: 9 }, v: [], res: { value: 1, stars: null, passed: null, label: 'x', ab: 0 } }); T.commit(); }); await wait(p1, 300);
    const mid = await p1.evaluate(() => ({ route: T.getRoute(), has: T.getS().sessions.some(s => s.id === 'tab2'), toast: (document.querySelector('.toast') || {}).textContent || '' }));
    ok('Tabs: im Spiel kein Austausch, nur Hinweis', mid.route === 'game' && !mid.has && mid.toast.length > 0, JSON.stringify(mid));
    await p1.locator('[data-act="g.chip"][data-arg="60"]:visible').first().click(); await p1.evaluate(() => T.commit()); await wait(p1, 300);   // nächstes Speichern (z. B. Spielende)
    const after = await p1.evaluate(() => { const st = JSON.parse(localStorage.getItem('oche.v1')); return { has: T.getS().sessions.some(s => s.id === 'tab2'), stored: st.sessions.some(s => s.id === 'tab2'), name: st.profile.name }; });
    ok('Tabs: beim nächsten Speichern zusammengeführt', after.has && after.stored && after.name === 'ZweiterTab', JSON.stringify(after));
    ok('Tabs: keine Fehler', !errs.length, errs.join(' | '));
    await ctx.close();
  }

  /* ---------- T6: Speicher-Warnung ---------- */
  {
    const { ctx, p } = await newPage({}, () => {
      const orig = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) { if (window.__full && k === 'oche.v1') throw new DOMException('voll', 'QuotaExceededError'); return orig.call(this, k, v); };
    });
    await p.goto(URL); await wait(p, 300);
    ok('Speicher: normal kein Banner', !(await p.locator('#store-banner').count()));
    await p.evaluate(() => { window.__full = true; T.getS().profile.name = 'X'; T.commit(); }); await wait(p, 200);
    ok('Speicher: Schreibfehler → sichtbare Warnung', await p.locator('#store-banner[role="alert"]').isVisible() && (await p.evaluate(() => T.getStore())) === 'broken');
    ok('Speicher: Warnung bietet Backup an', await p.locator('#store-banner [data-act="backupExport"]').isVisible());
    await p.screenshot({ path: SHOT + 'store-banner.png' });
    await p.evaluate(() => { window.__full = false; T.commit(); }); await wait(p, 200);
    ok('Speicher: nach Erfolg verschwindet die Warnung', !(await p.locator('#store-banner').count()));
    await ctx.close();
    const n = await newPage({}, () => { Storage.prototype.setItem = function () { throw new DOMException('nein', 'SecurityError'); }; });
    await n.p.goto(URL); await wait(n.p, 300);
    ok('Speicher: gar nicht nutzbar → Hinweis beim Start', await n.p.locator('#store-banner').isVisible() && (await n.p.evaluate(() => T.getStore())) === 'none');
    ok('Speicher: keine Fehler', !n.p.errs.length, n.p.errs.join(' | '));
    await n.ctx.close();
  }

  /* ---------- T7: Backup als Datei, Import per Datei, Rückgängig ---------- */
  {
    const now = Date.now();
    const st = { v: 1, updatedAt: now - 5000, profile: { name: 'Bak', xp: 100, settings: {} }, levels: {}, sessions: Array.from({ length: 12 }, (_, i) => sess('s' + i, now - 40 * 864e5 + i * 1000)), agg: {}, records: {}, tipsShown: {}, lastTrain: {} };
    const { ctx, p } = await newPage({ acceptDownloads: true }, { fn: s => { if (!sessionStorage.getItem('x')) { localStorage.setItem('oche.v1', JSON.stringify(s)); sessionStorage.setItem('x', 1); } }, arg: st });
    await p.goto(URL_PWA); await wait(p, 400);
    ok('Backup: Erinnerung auf der Startseite (≥ 10 Spiele, nie gesichert)', await p.locator('.bk-card').isVisible());
    await p.screenshot({ path: SHOT + 'home-backup-card.png' });
    await act(p, 'backupLater');
    ok('Backup: „Später“ blendet die Erinnerung aus', !(await p.locator('.bk-card').count()));
    await act(p, 'nav', 'settings');
    await p.screenshot({ path: SHOT + 'settings.png' });
    await p.evaluate(() => { const v = document.querySelector('#view'); v.scrollTop = v.scrollHeight; }); await wait(p, 150);
    await p.screenshot({ path: SHOT + 'settings-data.png' });
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }), p.locator('[data-act="backupExport"]:visible').first().click()]);
    const file = path.join(SHOT, 'backup.json'); await dl.saveAs(file);
    const bak = JSON.parse(fs.readFileSync(file, 'utf8'));
    ok('Backup: Download als Datei (ohne Teilen-Menü)', /^dartpath-backup-\d{4}-\d{2}-\d{2}\.json$/.test(dl.suggestedFilename()) && bak.profile.name === 'Bak' && bak.sessions.length === 12, dl.suggestedFilename());
    await wait(p, 300);
    ok('Backup: Datum der letzten Sicherung gespeichert', (await p.evaluate(() => T.getS().profile.lastBackupAt)) > now);
    // Import per Datei
    const imp = { ...bak, profile: { ...bak.profile, name: 'Importiert' }, sessions: bak.sessions.slice(0, 3) };
    const impFile = path.join(SHOT, 'import.json'); fs.writeFileSync(impFile, JSON.stringify(imp));
    const [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 5000 }), p.locator('[data-act="backupFile"]:visible').click()]);
    await fc.setFiles(impFile); await wait(p, 300);
    ok('Import: Rückfrage vor dem Ersetzen', await p.locator('.dlg').isVisible());
    await p.locator('.dlg .btn.primary').click(); await wait(p, 300);
    const r1 = await p.evaluate(() => ({ name: T.getS().profile.name, n: T.getS().sessions.length, toastBtn: !!document.querySelector('.toast button') }));
    ok('Import: Datei übernommen + „Rückgängig“ angeboten', r1.name === 'Importiert' && r1.n === 3 && r1.toastBtn, JSON.stringify(r1));
    await p.locator('.toast button').click(); await wait(p, 300);
    const r2 = await p.evaluate(() => ({ name: T.getS().profile.name, n: T.getS().sessions.length, stored: JSON.parse(localStorage.getItem('oche.v1')).profile.name }));
    ok('Import: Rückgängig stellt den alten Stand her', r2.name === 'Bak' && r2.n === 12 && r2.stored === 'Bak', JSON.stringify(r2));
    // Ungültige Datei
    fs.writeFileSync(impFile, '{kaputt');
    const [fc2] = await Promise.all([p.waitForEvent('filechooser'), p.locator('[data-act="backupFile"]:visible').click()]);
    await fc2.setFiles(impFile); await wait(p, 300);
    ok('Import: ungültige Datei → Hinweis, Stand bleibt', (await p.evaluate(() => T.getS().profile.name)) === 'Bak' && (await p.locator('.toast').count()) === 1);
    // Zurücksetzen + Rückgängig
    await act(p, 'resetData'); await p.locator('.dlg .btn.danger').click(); await wait(p, 400);
    const r3 = await p.evaluate(() => ({ route: T.getRoute(), n: T.getS().sessions.length, resetAt: T.getS().resetAt }));
    ok('Reset: Daten gelöscht, resetAt gesetzt', r3.route === 'home' && r3.n === 0 && r3.resetAt > now, JSON.stringify(r3));
    await p.screenshot({ path: SHOT + 'reset-undo-toast.png' });
    await p.locator('.toast button').click(); await wait(p, 300);
    ok('Reset: Rückgängig stellt alles wieder her', (await p.evaluate(() => T.getS().sessions.length)) === 12);
    const tb = await p.evaluate(() => { const r = document.querySelector('.toast button'); return r ? r.getBoundingClientRect().height : 44; });
    ok('Toast-Button ≥ 44 px', tb >= 44, tb);
    ok('Backup: keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ---------- Artifact: Backup über die Zwischenablage, keine Datei-Funktionen ---------- */
  {
    const { ctx, p } = await newPage({ permissions: ['clipboard-read', 'clipboard-write'] }, FAKE_CLAUDE);
    await p.goto(URL); await wait(p, 400);
    ok('Artifact: erkannt', await p.evaluate(() => T.IS_ARTIFACT));
    await act(p, 'nav', 'settings');
    ok('Artifact: kein Datei-Import, keine Speicher-Anzeige', !(await p.locator('[data-act="backupFile"]').count()) && !(await p.locator('#storeInfo').count()));
    await act(p, 'backupExport'); await wait(p, 300);
    const clip = await p.evaluate(() => navigator.clipboard.readText());
    ok('Artifact: Backup in der Zwischenablage', JSON.parse(clip).v === 1);
    await act(p, 'about');
    ok('Artifact: Über Oche ohne Datei-Link', await p.locator('.about').isVisible() && !(await p.locator('.about a').count()));
    ok('Artifact: keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ---------- T8: Safari-Hinweis, T13: Über Oche, T21: Theme-Farbe ---------- */
  {
    const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
    const { ctx, p } = await newPage({ userAgent: UA, isMobile: true, hasTouch: true });
    await p.goto(URL); await wait(p, 400);
    ok('Safari-Tab: Hinweis „Zum Home-Bildschirm“', await p.locator('.inst-card').isVisible());
    await p.screenshot({ path: SHOT + 'home-safari.png' });
    await p.locator('[data-act="installOk"]').tap(); await wait(p, 200);
    ok('Safari-Tab: Hinweis lässt sich dauerhaft schließen', !(await p.locator('.inst-card').count()) && (await p.evaluate(() => T.getS().profile.hintInstall)) > 0);
    await p.locator('[data-act="nav"][data-arg="settings"]:visible').first().tap(); await wait(p, 300);
    await p.locator('[data-act="about"]').tap(); await wait(p, 300);
    const ab = await p.evaluate(() => ({ txt: document.querySelector('.about').innerText, href: (document.querySelector('.about a') || {}).getAttribute?.call(document.querySelector('.about a'), 'href') }));
    ok('Über Oche: Version, Datenschutz, Lizenzen', ab.txt.includes(await p.evaluate(() => T.APP_BUILD)) && /Datenschutz/i.test(ab.txt) && /Lizenz/i.test(ab.txt), ab.txt.slice(0, 80));
    ok('Über Oche: Link auf fonts/OFL.txt', ab.href === 'fonts/OFL.txt' && fs.existsSync(path.join(__dirname, '..', '..', 'fonts', 'OFL.txt')));
    await p.screenshot({ path: SHOT + 'about.png' });
    await p.locator('.about ~ .stack [data-act="closeSheet"]').tap(); await wait(p, 300);
    ok('Safari/Über/Theme: keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ---------- T22: Shortcuts ---------- */
  for (const [q, check] of [['x01', r => r.route === 'game' && r.title === '501'], ['level', r => r.route === 'path' && r.sheet], ['doubles', r => r.route === 'train' && r.sheet]]) {
    const { ctx, p } = await newPage();
    await p.goto(URL.replace('index.html', 'index.html?start=' + q)); await wait(p, 600);
    const r = await p.evaluate(() => ({ route: T.getRoute(), title: T.getG() ? T.getG().cfg.title : '', sheet: !!document.querySelector('#layer .sheet'), search: location.search }));
    ok('Shortcut ?start=' + q, check(r) && r.search === '', JSON.stringify(r));
    ok('Shortcut ?start=' + q + ' – keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  await b.close();
  console.log(R.join('\n'));
  const f = R.filter(x => x.startsWith('FAIL')).length;
  console.log(f ? `FEHLER: ${f}` : `ALLE PASS (${R.length})`);
  process.exit(f ? 1 : 0);
})();

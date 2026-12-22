// PWA (Repo-Root): Service Worker cache-first (T4), offline, Update-Hinweis nicht im Spiel (T11), Manifest-Shortcuts (T22),
// Statusleiste/Theme-Farbe (T21), läuft ohne window.claude.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { REPO, out, serveDir } = require('./env');
const R = []; const ok = (n, c, x = '') => R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' ? ' – ' + x : ''));
const SHOT = out('pwa');

/* Kopie des Root-Ordners, damit der Test sw.js verändern kann */
function copyRoot(dst) {
  fs.rmSync(dst, { recursive: true, force: true }); fs.mkdirSync(path.join(dst, 'fonts'), { recursive: true });
  const sw = fs.readFileSync(path.join(REPO, 'sw.js'), 'utf8');
  const assets = JSON.parse('[' + sw.match(/const ASSETS = \[([\s\S]*?)\];/)[1].replace(/'/g, '"') + ']');
  for (const a of assets.concat(['./sw.js', './fonts/OFL.txt'])) if (a !== './') fs.copyFileSync(path.join(REPO, a), path.join(dst, a));
  return assets;
}
const pngSize = f => { const b = fs.readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

(async () => {
  const ROOT = path.join(SHOT, 'root');
  const assets = copyRoot(ROOT);
  let slow = 0;
  const srv = await serveDir(ROOT, { delay: u => (slow && (u === '/' || u === '/index.html') ? slow : 0) });
  const b = await chromium.launch();
  const ctx = await b.newContext({ locale: 'de-DE', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(srv.url); await p.waitForTimeout(400);
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.reload(); await p.waitForTimeout(500);
  const info = await p.evaluate(async () => ({
    claude: 'claude' in window, ctrl: !!navigator.serviceWorker.controller,
    status: (document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]') || {}).content,
    manifest: await (await fetch(document.querySelector('link[rel="manifest"]').href)).json(),
    cached: (await (await caches.open((await caches.keys()).find(k => k.startsWith('oche-')))).keys()).length,
    view: document.querySelector('#view').innerText.length }));
  ok('PWA: läuft ohne window.claude', !info.claude && info.view > 50);
  ok('PWA: Service Worker steuert die Seite', info.ctrl);
  ok('PWA: alle Assets im Precache', info.cached === assets.length, info.cached + ' / ' + assets.length);
  ok('PWA: Statusleiste black-translucent', info.status === 'black-translucent', info.status);
  const sc = info.manifest.shortcuts || [];
  ok('Manifest: drei Shortcuts', sc.length === 3 && sc.map(s => s.url).join() === './?start=x01,./?start=doubles,./?start=level');
  const shots = info.manifest.screenshots || [];
  ok('Manifest: Screenshots vorhanden (390×844)', shots.length === 3 && shots.every(s => fs.existsSync(path.join(REPO, s.src)) && pngSize(path.join(REPO, s.src)).join('x') === s.sizes), shots.map(s => s.src).join());
  ok('Manifest: Icons klein', ['icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'].every(f => fs.statSync(path.join(REPO, f)).size < 60 * 1024));

  // T4: Navigation cache-first – langsamer Server bremst den Start nicht
  slow = 6000;
  let t = Date.now(); await p.reload({ waitUntil: 'domcontentloaded' }); const ms = Date.now() - t;
  ok('SW: Start bei langsamem Netz aus dem Cache', ms < 2000, ms + ' ms');
  slow = 0;
  await ctx.setOffline(true);
  await p.reload(); await p.waitForTimeout(400);
  ok('SW: startet offline', (await p.locator('#view').innerText()).length > 50);
  await p.goto(srv.url + '?start=x01'); await p.waitForTimeout(600);
  ok('SW: Shortcut-URL offline aus dem Cache', (await p.evaluate(() => document.body.dataset.route)) === 'game');
  await ctx.setOffline(false);

  // T21: Theme-Farbe folgt dem In-App-Theme
  await p.locator('[data-act="g.close"]').click(); await p.locator('.dlg .btn.danger').click(); await p.waitForTimeout(300);
  await p.goto(srv.url); await p.waitForTimeout(400);
  await p.locator('[data-act="nav"][data-arg="settings"]:visible').first().click(); await p.waitForTimeout(200);
  const tc = () => p.evaluate(() => [...document.querySelectorAll('meta[name="theme-color"]')].map(m => m.content).concat(getComputedStyle(document.documentElement).backgroundColor));
  await p.locator('[data-act="setPref"][data-arg="theme=light"]').click(); await p.waitForTimeout(200); const light = await tc();
  await p.locator('[data-act="setPref"][data-arg="theme=dark"]').click(); await p.waitForTimeout(200); const dark = await tc();
  ok('Theme-Farbe folgt dem In-App-Theme', new Set(light).size === 1 && new Set(dark).size === 1 && light[0] !== dark[0], JSON.stringify({ light, dark }));

  // T11: Update-Hinweis erscheint nicht im Spiel, sondern danach – oben
  await p.goto(srv.url + '?start=x01'); await p.waitForTimeout(600);
  ok('Update: Spiel läuft', (await p.evaluate(() => document.body.dataset.route)) === 'game');
  const swf = path.join(ROOT, 'sw.js');
  fs.writeFileSync(swf, fs.readFileSync(swf, 'utf8').replace(/const VERSION = '[^']*'/, "const VERSION = 'test-update'"));
  await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
  await p.waitForFunction(async () => { const r = await navigator.serviceWorker.getRegistration(); return !!r.waiting; }, null, { timeout: 15000 });
  await p.waitForTimeout(500);
  ok('Update: kein Hinweis während des Spiels', !(await p.locator('.pwa-toast').count()));
  await p.locator('[data-act="g.close"]').click(); await p.locator('.dlg .btn.danger').click(); await p.waitForTimeout(800);
  const toast = p.locator('.pwa-toast.show');
  ok('Update: Hinweis nach dem Spiel', await toast.isVisible());
  const box = await toast.boundingBox();
  ok('Update: Hinweis oben', box && box.y < 100, JSON.stringify(box));
  await p.screenshot({ path: SHOT + 'update-toast.png' });
  ok('PWA: keine Fehler', !errs.length, errs.join(' | '));
  await b.close(); srv.close();
  console.log(R.join('\n'));
  const f = R.filter(x => x.startsWith('FAIL')).length;
  console.log(f ? `FEHLER: ${f}` : `ALLE PASS (${R.length})`);
  process.exit(f ? 1 : 0);
})();

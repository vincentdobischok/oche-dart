// Phase B: UX-Matrix Quer/Tablet (B1) – 844×390, 932×430, 667×375, 1024×768, 768×1024, 1366×1024 (+ 390×844 Referenz) × dark/light.
// Prüft je Zustand: kein Overflow, kein Scrollen in der Spielfläche, Rest/Checkout-Weg/Spielerkarten/alle Tasten vollständig sichtbar,
// Touch ≥ 44 px, nichts abgeschnitten, keine Konsolenfehler. Screenshots: qa/out/ux_b/.
const { chromium } = require('playwright');
const serve = require('./serve');
const SH = require('../test/env').out('ux_b');
const R = []; const ok = (n, c, x = '') => R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' ? ' – ' + x : ''));
async function run(url, w, h, theme, tag) {
  const b = await chromium.launch();
  const mobile = Math.min(w, h) < 500;
  const ctx = await b.newContext({ locale: 'de-DE', viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: mobile, isMobile: mobile, colorScheme: theme });
  const p = await ctx.newPage();
  await p.addInitScript(th => { window.__ocheBotDelay = 5; if (!localStorage.getItem('oche.v1')) localStorage.setItem('oche.v1', JSON.stringify({ v: 1, profile: { name: 'WWWWWWWWWWWWWWWWWWWW', settings: { theme: th } } })); }, theme);
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const wait = (ms = 150) => p.waitForTimeout(ms);
  const sel = (a, arg) => (arg != null ? `[data-act="${a}"][data-arg="${arg}"]` : `[data-act="${a}"]`) + ':visible';
  const tapL = async l => { mobile ? await l.tap() : await l.click(); };
  const act = async (a, arg) => { try { await tapL(p.locator(sel(a, arg)).first()); } catch (e) { await p.screenshot({ path: SH + tag + '-FEHLER.png' }); throw e; } await wait(a === 'g.chip' ? 450 : 140); };
  const digits = async v => { for (const d of String(v)) await act('g.digit', d); await act('g.ok'); await wait(250); };
  const check = async (n, { game = true } = {}) => {
    await wait(120);
    await p.screenshot({ path: SH + tag + '-' + n + '.png' });
    const r = await p.evaluate(game => {
      const v = document.querySelector('#view'), W = innerWidth, H = innerHeight;
      const over = Math.max(document.documentElement.scrollWidth - W, v ? v.scrollWidth - v.clientWidth : 0);
      const vscroll = game && v ? v.scrollHeight - v.clientHeight : 0;
      const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
      const small = Array.from(document.querySelectorAll('#view button, #layer button')).filter(e => { if (!vis(e)) return false; const r = e.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5; })
        .map(e => (e.dataset.act || e.textContent.trim()).slice(0, 20) + ':' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height));
      // vollständig sichtbar: Tasten, Rest, Checkout-Weg, Spielerkarten liegen ganz im Fenster und werden nicht von einem Scroll-Container beschnitten
      const out = [];
      const need = game ? '.deck button, .rest, .pcard, .pcard .pr, .co-chips span, .pco span, .bv-rest, .dbl-row, .entry, .dart-slot' : '';
      if (need) document.querySelectorAll(need).forEach(e => {
        if (!vis(e) || e.closest('.pstrip.many')) return;     // 3+ Spieler: Kartenleiste scrollt seitlich (aktive Karte wird eingeblendet)
        const r = e.getBoundingClientRect();
        if (r.left < -0.5 || r.top < -0.5 || r.right > W + 0.5 || r.bottom > H + 0.5) { out.push('außerhalb ' + (e.dataset.act || e.className) + ' ' + e.textContent.trim().slice(0, 10)); return; }
        let a = e.parentElement;
        while (a && a !== document.body) {
          const cs = getComputedStyle(a);
          if (cs.overflow !== 'visible') {
            const ar = a.getBoundingClientRect();
            if (r.top < ar.top - 0.5 || r.bottom > ar.bottom + 0.5 || r.left < ar.left - 0.5 || r.right > ar.right + 0.5) { out.push('beschnitten ' + (e.dataset.act || e.className).slice(0, 30) + ' in ' + a.className.slice(0, 20)); return; }
          }
          a = a.parentElement;
        }
      });
      const clip = [];
      document.querySelectorAll('.pcard, .co-chips, .co-alt, .pco, .dbl-row, .chips, .bigview, .finish-card, .set-row').forEach(c => {
        const cr = c.getBoundingClientRect();
        c.querySelectorAll('*').forEach(e => {
          const r = e.getBoundingClientRect(); if (!r.width || !r.height) return;
          if (e.closest('.pn-t')) return;
          if (r.left < cr.left - 0.5 || r.right > cr.right + 0.5) clip.push((c.className + ' > ' + e.tagName + '.' + e.className + ' "' + e.textContent.trim().slice(0, 15) + '"').slice(0, 90));
          if (e.children.length === 0 && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible' && getComputedStyle(e).textOverflow !== 'ellipsis') clip.push('überlauf ' + e.className + ' "' + e.textContent.trim().slice(0, 15) + '"');
        });
      });
      return { over, vscroll, small, out: [...new Set(out)], clip: [...new Set(clip)] };
    }, game);
    ok(`[${tag}] ${n}: kein Overflow`, r.over <= 0, String(r.over));
    if (game) ok(`[${tag}] ${n}: Spielfläche ohne Scrollen`, r.vscroll <= 1, String(r.vscroll));
    ok(`[${tag}] ${n}: Touch ≥ 44 px`, !r.small.length, r.small.slice(0, 6).join(' '));
    if (game) ok(`[${tag}] ${n}: alles vollständig sichtbar`, !r.out.length, r.out.slice(0, 5).join(' | '));
    ok(`[${tag}] ${n}: nichts abgeschnitten`, !r.clip.length, r.clip.slice(0, 4).join(' | '));
  };
  const quit = async () => { await act('g.close'); await wait(250); await p.locator('.dlg .btn.danger').click(); await wait(500); if (await p.locator(sel('nav', 'home')).count()) { await act('nav', 'home'); await wait(300); } };
  await p.goto(url); await wait(700);
  // --- Einzel-501: Summe, Doppel-Abfrage inline, Finish Dart für Dart, Checkout-Abfrage, Großanzeige ---
  await act('nav', 'train'); await wait(200); await act('setup', 'x01'); await wait(250); await act('setOpt', 'input=visit'); await act('setupGo'); await wait(300);
  const twoCol = await p.evaluate(() => { const d = document.querySelector('#view.play > .deck'), m = document.querySelector('#view.play > .play-main'); return !!d && !!m && d.getBoundingClientRect().left >= m.getBoundingClientRect().right - 1; });
  ok(`[${tag}] Layout ${w > h || w >= 768 ? 'zweispaltig' : 'einspaltig'}`, twoCol === (w > h ? w / h >= 4 / 3 : w >= 768 && h >= 600) || (w >= 768 && h >= 600 && twoCol), String(twoCol));
  await check('x01-start');
  for (const v of ['180', '180']) await act('g.chip', v);
  await digits(81);
  await check('x01-rest60');
  await digits(20);
  ok(`[${tag}] Doppel-Abfrage als Inline-Zeile`, await p.locator('.deck .dbl-row').isVisible());
  await check('ask-row');
  await tapL(p.locator('.dbl-row [data-dd="1"]').first()); await wait(250);
  ok(`[${tag}] Finish: automatisch Dart für Dart`, await p.locator('.deck .mult-row').isVisible());
  await check('finish-dart');
  await act('g.mode', 'visit');
  await digits(40);
  await check('co-row');
  await act('g.undo'); await wait(200);
  await tapL(p.locator('.rest').first()); await wait(250);
  ok(`[${tag}] Großanzeige offen`, await p.locator('.bigview .bv-rest').isVisible());
  await check('big');
  await tapL(p.locator('.bigview')); await wait(250);
  await quit();
  // --- 2 Spieler ---
  const mp = async (names, bots = 0) => {
    if (!(await p.locator('[data-act="nav"][data-arg="home"]:visible').count())) await act('nav', 'train'); await act('nav', 'home'); await wait(200); await act('setup', 'mp')   /* Phase C: Match-Setup über Start/„Spielen“ */; await wait(300);
    for (const nm of names) { await p.fill('#mpName', nm); await act('mp.add'); }
    for (let i = 0; i < bots; i++) { await act('mp.botSheet', '-1'); await wait(250); await wait(200); await act('mp.preset', '45'); await wait(300); await act('mp.botOk'); await wait(300); }
    await act('mp.opt', 'legs=1'); await act('mp.opt', 'startMode=fix'); await act('mp.start'); await wait(400);
    if (await p.locator('.mult-row').count()) await act('g.mode', 'visit');
  };
  await mp(['Maximilian-Alexander']);
  for (const v of ['180', '100', '180', '100']) await act('g.chip', v);
  await digits(29);
  await act('g.chip', '140');
  await check('duo-route');
  await act('g.mode', 'dart'); await wait(200);
  await check('duo-dart');
  await tapL(p.locator('.pcard.on .pr')); await wait(250);
  await check('duo-big');
  await tapL(p.locator('.bigview')); await wait(250);
  await quit();
  await mp([], 1);
  await check('bot-duo');
  await quit();
  await mp(['Maximilian-Alexander', 'WWWWWWWWWWWWWWWWWWW2', 'Gast 3']);
  for (const v of ['180', '100', '140', '180']) await act('g.chip', v);
  await check('four');
  await quit();
  // --- Einstellungen (normale Seite, darf scrollen) ---
  await act('nav', 'settings'); await wait(300);
  await check('settings', { game: false });
  ok(`[${tag}] keine Konsolenfehler`, !errs.length, errs.join(' | '));
  await b.close();
}
(async () => {
  const srv = await serve();
  const M = process.env.ONE ? [[844, 390]] : [[844, 390], [932, 430], [667, 375], [1024, 768], [768, 1024], [1366, 1024], [390, 844]];
  for (const [w, h] of M) for (const th of (process.env.ONE ? ['dark'] : ['dark', 'light'])) {
    const tag = `${w}x${h}-${th}`;
    try { await run(srv.url, w, h, th, tag); } catch (e) { R.push(`FAIL [${tag}] Abbruch – ` + e.message.split('\n').slice(0, 3).join(' ')); }
  }
  srv.close();
  console.log(R.filter(r => !r.startsWith('PASS')).join('\n'));
  const f = R.filter(r => r.startsWith('FAIL')).length; console.log(f ? f + ' FAIL von ' + R.length : 'ALLE PASS (' + R.length + ')'); process.exit(f ? 1 : 0);
})();

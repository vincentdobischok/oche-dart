// QA Runde 3: UX-Matrix (360/390/430/1280 × dark/light/system) – Doppel-/Checkout-Dialog, 2-Spieler-Karten, 3+ Spieler, Bot
const { chromium } = require('playwright');
const serve = require('./serve');
const SH = require('../test/env').out('ux3');
const R = []; const ok = (n, c, x = '') => R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' ? ' – ' + x : ''));
async function run(url, w, h, theme, tag) {
  const b = await chromium.launch();
  const mobile = w < 800;
  const ctx = await b.newContext({ locale: 'de-DE', viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: mobile, isMobile: mobile, colorScheme: theme === 'system' ? 'light' : 'dark' });
  const p = await ctx.newPage();
  await p.addInitScript(th => { window.__ocheBotDelay = 5; if (!localStorage.getItem('oche.v1')) localStorage.setItem('oche.v1', JSON.stringify({ v: 1, profile: { name: 'WWWWWWWWWWWWWWWWWWWW', settings: { theme: th } } })); }, theme);
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const wait = (ms = 150) => p.waitForTimeout(ms);
  const sel = (a, arg) => (arg != null ? `[data-act="${a}"][data-arg="${arg}"]` : `[data-act="${a}"]`) + ':visible';
  const act = async (a, arg) => { const l = p.locator(sel(a, arg)).first(); mobile ? await l.tap() : await l.click(); await wait(a === 'g.chip' ? 450 : 140); };
  const digits = async v => { for (const d of String(v)) await act('g.digit', d); await act('g.ok'); await wait(200); };
  const check = async (n, root = 'body') => {
    await p.screenshot({ path: SH + tag + '-' + n + '.png' });
    const r = await p.evaluate(root => {
      const v = document.querySelector('#view');
      const over = Math.max(document.documentElement.scrollWidth - innerWidth, v ? v.scrollWidth - v.clientWidth : 0);
      const small = Array.from(document.querySelectorAll('#view button, #layer button')).filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && (r.height < 43.5 || r.width < 43.5); }).map(e => (e.dataset.act || e.textContent.trim()).slice(0, 20) + ':' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height));
      // Abgeschnittenes: Text-Elemente, deren Inhalt breiter als die Box ist (außer gewollte Ellipsis bei Namen), oder Kinder außerhalb der Karte
      const clip = [];
      document.querySelectorAll('.pcard, .dlg, .co-chips, .co-alt, .pco').forEach(c => {
        const cr = c.getBoundingClientRect();
        c.querySelectorAll('*').forEach(e => {
          const r = e.getBoundingClientRect(); if (!r.width || !r.height) return;
          if (e.closest('.pn-t')) return;
          if (r.left < cr.left - 0.5 || r.right > cr.right + 0.5) clip.push((c.className + ' > ' + e.tagName + '.' + e.className + ' "' + e.textContent.trim().slice(0, 15) + '"').slice(0, 90));
          if (e.children.length === 0 && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible') clip.push('überlauf ' + e.className + ' "' + e.textContent.trim().slice(0, 15) + '"');
        });
      });
      return { over, small, clip: [...new Set(clip)] };
    }, root);
    ok(`[${tag}] ${n}: kein Overflow`, r.over <= 0, String(r.over));
    ok(`[${tag}] ${n}: Touch ≥ 44 px`, !r.small.length, r.small.join(' '));
    ok(`[${tag}] ${n}: nichts abgeschnitten`, !r.clip.length, r.clip.slice(0, 4).join(' | '));
  };
  await p.goto(url); await wait(700);
  // --- Einzel-X01: Doppel-Dialog + Checkout-Dialog ---
  await act('nav', 'train'); await wait(200); await act('setup', 'x01'); await wait(250); await act('setOpt', 'input=visit'); await act('setupGo'); await wait(300);
  for (const v of ['180', '180']) await act('g.chip', v);
  await digits(81);                         // 141 → 60
  await check('x01-rest60-routes');
  await digits(20);                         // 60 → 40: fragt (S20 D20 Weg)
  await check('dbl-dialog');
  await p.locator('.dbl-row [data-dd="1"]').first().click(); await wait(250);
  if (await p.locator('.mult-row').count()) await act('g.mode', 'visit');
  await digits(40);
  await check('co-dialog-1');
  const cds = await p.locator('.dbl-row [data-cd]').count();
  if (cds > 1) { await p.locator('.dbl-row [data-cd="3"]').click(); await wait(150); await check('co-dialog-3'); }
  await p.locator('.deck [data-back]').click(); await wait(200);
  await act('g.close'); await wait(250); await p.locator('.dlg .btn.danger').click(); await wait(400);
  // --- 2 Spieler mit langen Namen ---
  const mp = async (names, bots = 0) => {
    if (!(await p.locator('[data-act="nav"][data-arg="home"]:visible').count())) await act('nav', 'train'); await act('nav', 'home'); await wait(200); await act('setup', 'mp')   /* Phase C: Match-Setup über Start/„Spielen“ */; await wait(300);
    for (const nm of names) { await p.fill('#mpName', nm); await act('mp.add'); }
    for (let i = 0; i < bots; i++) { await act('mp.botSheet', '-1'); await wait(250); await act('mp.preset', '45'); await act('mp.botOk'); await wait(150); }
    await act('mp.opt', 'legs=1'); await act('mp.opt', 'startMode=fix'); await act('mp.start'); await wait(400);
    if (await p.locator('.mult-row').count()) await act('g.mode', 'visit');
  };
  const quit = async () => { await act('g.close'); await wait(250); await p.locator('.dlg .btn.danger').click(); await wait(500); if (await p.locator(sel('nav', 'home')).count()) { await act('nav', 'home'); await wait(300); } };
  await mp(['Maximilian-Alexander']);
  await check('duo-501');
  for (const v of ['180', '100', '180']) await act('g.chip', v);     // ich 141 (3 Darts), Gast 401
  await check('duo-141');
  await act('g.chip', '100');                                       // Gast 301, ich dran
  await digits(29);                                                 // ich 112 (T20 12 D20 / …)
  await act('g.chip', '140');                                       // Gast 161 → T20 T17 Bull
  await check('duo-route3');
  await act('g.mode', 'dart'); await wait(200);
  await check('duo-dart');
  await quit();
  // --- 1 vs Bot ---
  await mp([], 1);
  await check('bot-duo');
  await quit();
  // --- 3 Spieler ---
  await mp(['Maximilian-Alexander', 'WWWWWWWWWWWWWWWWWWW2']);
  for (const v of ['180', '100', '140', '180']) await act('g.chip', v);
  await check('three');
  await quit();
  ok(`[${tag}] keine Konsolenfehler`, !errs.length, errs.join(' | '));
  await b.close();
}
(async () => {
  const srv = await serve();
  const M = process.env.ONE ? [[390, 844]] : [[360, 740], [390, 844], [430, 932], [1280, 800]];
  for (const [w, h] of M) for (const th of (process.env.ONE ? ['dark'] : ['dark', 'light', 'system'])) {
    const tag = `w${w}-${th}`;
    try { await run(srv.url, w, h, th, tag); } catch (e) { R.push(`FAIL [${tag}] Abbruch – ` + e.message.split('\n').slice(0,3).join(' ')); }
  }
  srv.close();
  console.log(R.filter(r => !r.startsWith('PASS')).join('\n'));
  const f = R.filter(r => r.startsWith('FAIL')).length; console.log(f ? f + ' FAIL von ' + R.length : 'ALLE PASS (' + R.length + ')'); process.exit(f ? 1 : 0);
})();

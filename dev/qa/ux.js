// UX-Check: Screens × Viewports × Themes → Screenshots, Overflow, Touch-Ziele, abgeschnittene Texte, Konsolenfehler
const { chromium } = require('playwright');
const SH = require('../test/env').out('ux');
const VPS = [[360, 740], [390, 844], [430, 932], [1280, 800]];
const THEMES = ['dark', 'light', null];
const res = []; const ok = (n, c, x='') => res.push((c?'PASS ':'FAIL ')+n+(x?' – '+x:''));
const ONLY = process.argv[2];
(async () => {
  const srv = await require('./serve')();
  const b = await chromium.launch();
  for (const [w, h] of VPS) for (const th of THEMES) {
    const tag = `${w}x${h}-${th || 'none'}`;
    if (ONLY && !tag.includes(ONLY)) continue;
    const ctx = await b.newContext({ locale: 'de-DE', viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: th === null ? 'light' : 'dark' });
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    const wait = (ms=150) => p.waitForTimeout(ms);
    const act = async (a, arg) => { if (a === 'nav' && arg === 'path' && !(await p.locator(`[data-act="nav"][data-arg="path"]:visible`).count())) { await p.locator('#nav [data-arg="home"]').click(); await p.waitForTimeout(150); }   /* Phase C: Pfad ist über den Start-Screen erreichbar */ const sel = arg != null ? `[data-act="${a}"][data-arg="${arg}"]` : `[data-act="${a}"]`; await p.locator(sel + ':visible').first().click(); await wait(); };
    await p.goto(srv.url); await wait(300);
    // Demo-Daten
    await p.evaluate(th => {
      const s = { v:1, updatedAt: Date.now(), profile:{ name:'Maximilian-Alexander', xp: 4200, settings:{ dailyGoal:150, defaultInput:'visit', theme: th || 'system', checkoutHint:true } }, levels:{}, sessions:[], agg:{}, records:{ highVisit:{v:140,ts:Date.now()}, best501Avg:{v:48.3,ts:Date.now()}, highFinish:{v:121,ts:Date.now()} }, tipsShown:{}, lastTrain:{ x01:'48,3 Ø', atc:'92 Darts' } };
      for (let n=1;n<=37;n++) s.levels[n] = { passed:true, stars:1+n%3, attempts:2, fs:0, best:1 };
      const day = 864e5;
      for (let i=0;i<40;i++) { const k = new Date(Date.now()-i*day); const key = k.getFullYear()+'-'+String(k.getMonth()+1).padStart(2,'0')+'-'+String(k.getDate()).padStart(2,'0');
        const dbl = {}; ['D16','D20','D8','D10','BULL','D18'].forEach((t,j)=>dbl[t]=[12+j,3+(i+j)%6]);
        s.agg[key] = { d:120, p: 1500+i*13%300, pd:90, f9p: 150, f9n: 3, sv: 25, lo: 4, n26: 2, b:[3,5,6,5,3,2,1,0], h60: 8, h100: 2, h140: 1, h180: 0, hv: 140, coL: 2, coD: 9, coC: 4, legs: 2, legD: 50, hf: 81, bu: 1, near: 5, dbl, lv: 1, avgS: 1500, avgSd: 90 }; }
      localStorage.setItem('oche.v1', JSON.stringify(s)); localStorage.removeItem('oche.v1.game');
    }, th);
    await p.reload(); await wait(500);
    if (th) await p.evaluate(th => document.documentElement.setAttribute('data-theme', th), th);
    else await p.evaluate(() => document.documentElement.removeAttribute('data-theme'));
    const fresh = async () => { await p.reload(); await wait(400); if (th) await p.evaluate(th => document.documentElement.setAttribute('data-theme', th), th); };
    const check = async (name, shot = true) => {
      await wait(250);
      if (shot) await p.screenshot({ path: `${SH}${tag}-${name}.png` });
      const r = await p.evaluate(() => {
        const vis = el => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
        const v = document.querySelector('#view');
        const over = Math.max(document.documentElement.scrollWidth - innerWidth, v.scrollWidth - v.clientWidth);
        const small = [];
        for (const el of document.querySelectorAll('#view button, #nav button, #layer button, input, textarea')) {
          if (!vis(el) || el.closest('.node')) continue;  // Pfad-Knoten haben eigene Hit-Fläche
          const r = el.getBoundingClientRect();
          if (r.width < 44 || r.height < 44) small.push((el.dataset.act || el.className || el.tagName) + (el.dataset.arg ? '=' + el.dataset.arg : '') + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
        }
        const cut = [];
        for (const el of document.querySelectorAll('#view *, #layer *')) {
          if (!vis(el) || el.children.length || !el.textContent.trim()) continue;
          if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'visible') cut.push(el.className + ':' + el.textContent.trim().slice(0, 20));
          const r = el.getBoundingClientRect();
          if (r.right > innerWidth + 1 || r.left < -1) cut.push('offscreen ' + el.className + ':' + el.textContent.trim().slice(0, 20));
        }
        let clip = 0;
        if (v.classList.contains('play')) { const hs = [...v.children].reduce((s, c) => s + c.getBoundingClientRect().height, 0); clip = Math.round(v.scrollHeight - v.clientHeight); }
        const app = document.querySelector('#app').getBoundingClientRect();
        return { over, small, cut: [...new Set(cut)].slice(0, 6), clip, appW: Math.round(app.width) };
      });
      ok(`[${tag}] ${name} kein Overflow`, r.over <= 0, r.over);
      ok(`[${tag}] ${name} Touch-Ziele ≥44`, r.small.length === 0, r.small.slice(0, 8).join(', '));
      ok(`[${tag}] ${name} nichts abgeschnitten`, r.cut.length === 0 && r.clip <= 0, r.cut.join(' | ') + (r.clip > 0 ? ' Spielscreen abgeschnitten ' + r.clip + 'px' : ''));
      if (name === 'home') ok(`[${tag}] App-Breite ≤ 520`, r.appW <= 520, r.appW);
    };
    await check('home');
    await act('nav', 'path'); await check('path');
    await act('nav', 'train'); await check('train');
    await act('nav', 'stats'); await check('stats');
    await act('nav', 'home'); await act('nav', 'settings'); await check('settings');
    await act('nav', 'home');
    await act('openLevel'); await check('sheet');
    await act('startLevel'); await check('game-level');
    await act('g.close'); await check('dialog-abort', true); await p.locator('.dlg .btn.danger').click(); await wait(300);
    // Level 1 Summen-Modus
    await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('oche.v1')); s.levels = {}; localStorage.setItem('oche.v1', JSON.stringify(s)); }); await p.reload(); await wait(400);
    if (th) await p.evaluate(th => document.documentElement.setAttribute('data-theme', th), th);
    await act('openLevel'); await act('startLevel'); await check('game-sum');
    await act('g.digit', '4'); await act('g.digit', '5'); await act('g.ok'); await wait(1100); await check('result');
    // 501 Summe + Dart
    await fresh(); await act('nav', 'train'); await act('setup', 'x01'); await check('setup-x01'); await act('setOpt', 'input=visit'); await act('setupGo'); await check('x01-sum');
    // Phase B: Schnelltasten personalisiert – fehlender Wert über das Tastenfeld
    for (const v of ['180', '140', '140']) { if (await p.locator(`[data-act="g.chip"][data-arg="${v}"]:visible`).count()) await act('g.chip', v); else { for (const d of v) await act('g.digit', d); await act('g.ok'); } }
    await check('x01-41-dart');
    await act('g.mode', 'visit'); await act('g.digit', '4'); await act('g.digit', '1'); await act('g.ok'); await wait(200); await check('x01-checkout-dlg');
    await p.keyboard.press('Escape'); await wait(150);
    await act('g.close'); await p.locator('.dlg .btn.danger').click(); await wait(500); await check('x01-result');
    // Drills
    await fresh(); await act('nav', 'train'); await act('setup', 'doubles'); await act('setupGo'); await act('g.hit', 'HIT'); await check('atc');
    await act('g.close'); await p.locator('.dlg .btn.danger').click(); await wait(400);
    await fresh(); await act('nav', 'train'); await act('setup', 'bobs'); await act('setupGo'); await check('bobs');
    await act('g.close'); await p.locator('.dlg .btn.danger').click(); await wait(400);
    await fresh(); await act('nav', 'train'); await act('setup', 'quiz'); await act('setupGo'); await check('quiz');
    await act('g.close'); await p.locator('.dlg .btn.danger').click(); await wait(400);
    await fresh(); await act('nav', 'train'); await act('setup', 'score100'); await act('setupGo'); await check('score100');
    ok(`[${tag}] keine Konsolenfehler`, errs.length === 0, errs.join(' | '));
    await ctx.close();
  }
  await b.close(); srv.close();
  const fails = res.filter(x => x.startsWith('FAIL'));
  console.log(fails.join('\n')); console.log(`${res.length - fails.length}/${res.length} PASS`);
  process.exitCode = fails.length ? 1 : 0;
})();

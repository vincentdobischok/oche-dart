// UX Runde 2: Multiplayer-Setup, Spiele mit 2/4/8 Spielern (lange Namen), Bot-Spiel, Siegerscreen, Statistik-Tabs
const { chromium } = require('playwright');
const SH = require('../test/env').out('ux2');
const VPS = [[360, 740], [390, 844], [430, 932], [1280, 800]];
const THEMES = ['dark', 'light', null];
const NAMES = ['Maximilian-Alexander', 'Bartholomäus Schmid', 'Anna-Lena Wüstenrot', 'Ö', 'Jean-Baptiste Kowal', 'Wolfgang Amadeus M', 'X'];
const res = []; const ok = (n, c, x = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (x ? ' – ' + x : ''));
const ONLY = process.argv[2];
(async () => {
  const srv = await require('./serve')();
  const b = await chromium.launch();
  for (const [w, h] of VPS) for (const th of THEMES) {
    const tag = `${w}x${h}-${th || 'none'}`;
    if (ONLY && !tag.includes(ONLY)) continue;
    const ctx = await b.newContext({ locale: 'de-DE', viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: th === null ? 'light' : 'dark' });
    const p = await ctx.newPage();
    await p.addInitScript(() => { const d = sessionStorage.getItem('botDelay'); window.__ocheBotDelay = d ? +d : 5; });
    const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    const wait = (ms = 120) => p.waitForTimeout(ms);
    const act = async (a, arg) => { const sel = arg != null ? `[data-act="${a}"][data-arg="${arg}"]` : `[data-act="${a}"]`; await p.locator(sel + ':visible').first().click(); await wait(); };
    const setTheme = async () => { if (th) await p.evaluate(th => document.documentElement.setAttribute('data-theme', th), th); else await p.evaluate(() => document.documentElement.removeAttribute('data-theme')); };
    await p.goto(srv.url); await wait(300);
    await p.evaluate(th => { localStorage.clear(); sessionStorage.setItem('botDelay', '5'); localStorage.setItem('oche.v1', JSON.stringify({ v: 1, updatedAt: Date.now(), profile: { name: 'Konstantin Müller-L', xp: 900, settings: { dailyGoal: 150, defaultInput: 'visit', theme: th || 'system', checkoutHint: true } }, levels: {}, sessions: [], agg: {}, records: {}, tipsShown: {}, lastTrain: {} })); }, th);
    await p.reload(); await wait(400); await setTheme();
    const check = async (name) => {
      await wait(250);
      await p.screenshot({ path: `${SH}${tag}-${name}.png` });
      const r = await p.evaluate(() => {
        const vis = el => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
        const v = document.querySelector('#view');
        const over = Math.max(document.documentElement.scrollWidth - innerWidth, v.scrollWidth - v.clientWidth);
        const small = [];
        for (const el of document.querySelectorAll('#view button, #nav button, #layer button, #view input:not([type=range]), textarea')) {
          if (!vis(el) || el.closest('.node')) continue;
          const r = el.getBoundingClientRect();
          if (r.width < 44 || r.height < 43.5) small.push((el.dataset.act || el.className || el.tagName) + (el.dataset.arg ? '=' + el.dataset.arg : '') + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
        }
        const cut = [];
        for (const el of document.querySelectorAll('#view *, #layer *')) {
          if (!vis(el) || el.children.length || !el.textContent.trim()) continue;
          const cs = getComputedStyle(el), scroller = el.closest('.pstrip, .mtable-wrap, .mode-chips, .gm-row');
          if (el.scrollWidth > el.clientWidth + 1 && cs.overflow !== 'visible' && cs.textOverflow !== 'ellipsis') cut.push(el.className + ':' + el.textContent.trim().slice(0, 20));
          const r = el.getBoundingClientRect();
          if (!scroller && (r.right > innerWidth + 1 || r.left < -1)) cut.push('offscreen ' + el.className + ':' + el.textContent.trim().slice(0, 20));
        }
        let clip = 0;
        if (v.classList.contains('play')) clip = Math.round(v.scrollHeight - v.clientHeight);
        // Namen in Spielerkarten: lesbar (mind. 4 Zeichen sichtbar, sonst Ellipse ok)
        const names = [...document.querySelectorAll('.pcard .pn')].map(e => e.getBoundingClientRect().width).filter(x => x < 30);
        return { over, small, cut: [...new Set(cut)].slice(0, 6), clip, names: names.length };
      });
      ok(`[${tag}] ${name} kein Overflow`, r.over <= 0, r.over);
      ok(`[${tag}] ${name} Touch ≥44`, r.small.length === 0, r.small.slice(0, 8).join(', '));
      ok(`[${tag}] ${name} nichts abgeschnitten`, r.cut.length === 0 && r.clip <= 0 && r.names === 0, r.cut.join(' | ') + (r.clip > 0 ? ' Spielscreen abgeschnitten ' + r.clip + 'px' : '') + (r.names ? ' Namen zu schmal' : ''));
    };
    const mpWith = async (n, legs = 1) => {
      if (!(await p.locator('[data-act="nav"][data-arg="home"]:visible').count())) { if (await p.locator('[data-act="nav"][data-arg="train"]:visible').count()) await act('nav', 'train'); else await act('mp.new'); } await act('nav', 'home'); await act('setup', 'mp')   /* Phase C: Match-Setup über Start/„Spielen“ */; await wait(200);
      for (let i = 0; i < n - 1; i++) { await p.fill('#mpName', NAMES[i]); await act('mp.add'); }
      await act('mp.opt', 'legs=' + legs); await act('mp.opt', 'startMode=fix');
    };
    const abort = async () => { await act('g.close'); await p.locator('.dlg .btn.danger').click(); await wait(400); await p.reload(); await wait(300); await setTheme(); };
    // Setup mit 8 Spielern
    await mpWith(8, 3); if (!(await p.locator('[data-act="mp.opt"][data-arg="sets=3"]:visible').count())) await act('mp.more');   /* Phase C: Sets unter „Mehr Optionen“ */ await act('mp.opt', 'sets=3');
    await check('mp-setup-8');
    await p.evaluate(() => document.querySelector('#view').scrollTo(0, 99999)); await check('mp-setup-8-bottom');
    await act('mp.start'); await wait(300); await check('game-8');
    await act('g.chip', '60'); await act('g.chip', '100'); await check('game-8-next');
    await abort();
    await mpWith(4); await act('mp.start'); await wait(300); await check('game-4');
    await act('g.mode', 'dart'); await check('game-4-dart'); await act('g.mode', 'visit'); await abort();
    await mpWith(2); if (!(await p.locator('[data-act="mp.opt"][data-arg="dIn=on"]:visible').count())) await act('mp.more'); await act('mp.opt', 'dIn=on'); await act('mp.start'); await wait(300); await check('game-2');
    // 2 Spieler zu Ende spielen (301 nicht nötig: Gast wirft 0)
    await abort();
    if (!(await p.locator('[data-act="nav"][data-arg="home"]:visible').count())) { if (await p.locator('[data-act="nav"][data-arg="train"]:visible').count()) await act('nav', 'train'); else await act('mp.new'); } await act('nav', 'home'); await act('setup', 'mp')   /* Phase C: Match-Setup über Start/„Spielen“ */; await wait(200); await p.fill('#mpName', NAMES[0]); await act('mp.add');
    await act('mp.opt', 'start=301'); await act('mp.opt', 'legs=1'); if (!(await p.locator('[data-act="mp.opt"][data-arg="sets=0"]:visible').count())) await act('mp.more'); await act('mp.opt', 'sets=0'); await act('mp.opt', 'dIn=off');   /* Phase C: Setup übernimmt die letzten Regeln */ await act('mp.opt', 'startMode=fix'); await act('mp.start'); await wait(200);
    await act('g.chip', '180'); await act('g.chip', '26');
    await act('g.digit', '1'); await act('g.digit', '2'); await act('g.digit', '1'); await act('g.ok'); await wait(200); await check('checkout-dialog');
    /* Phase B: 121 geht nur mit 3 Darts und genau 1 Dart aufs Doppel → beide Stufen eindeutig, keine Abfrage */ if (await p.locator('.dbl-row').count()) throw new Error('121: eindeutiger Checkout darf nicht fragen'); await wait(1200);
    await check('result-win');
    // Bot-Spiel: Bot-Zug anzeigen (langsam)
    await p.evaluate(() => sessionStorage.setItem('botDelay', '400')); await p.reload(); await wait(300); await setTheme();
    if (!(await p.locator('[data-act="nav"][data-arg="home"]:visible').count())) { if (await p.locator('[data-act="nav"][data-arg="train"]:visible').count()) await act('nav', 'train'); else await act('mp.new'); } await act('nav', 'home'); await act('setup', 'bot')   /* Phase C: Match-Setup über Start/„Spielen“ */; await wait(200); await check('bot-setup');
    await act('mp.botSheet', '1'); await wait(300); await act('mp.myLevel'); await check('bot-sheet'); await act('mp.botOk'); await wait(200);
    await act('mp.move', '1:-1'); await act('mp.opt', 'startMode=fix'); await act('mp.start');
    await p.waitForSelector('.mzone.bot .mini-board .mark', { timeout: 6000 }).catch(() => {}); await check('game-bot');
    await abort();
    // Bot gewinnt (schnell)
    await p.evaluate(() => sessionStorage.setItem('botDelay', '5')); await p.reload(); await wait(300); await setTheme();
    if (!(await p.locator('[data-act="nav"][data-arg="home"]:visible').count())) { if (await p.locator('[data-act="nav"][data-arg="train"]:visible').count()) await act('nav', 'train'); else await act('mp.new'); } await act('nav', 'home'); await act('setup', 'bot')   /* Phase C: Match-Setup über Start/„Spielen“ */; await wait(200); await act('mp.botSheet', '1'); await wait(250); await act('mp.preset', '105'); await act('mp.botOk'); await wait(150);
    await act('mp.opt', 'legs=1'); await act('mp.opt', 'startMode=fix'); await act('mp.start'); await wait(200);
    for (let i = 0; i < 400 && !(await p.locator('.result').count()); i++) { if (await p.locator('[data-act="g.chip"][data-arg="26"]:visible').count()) await act('g.chip', '26'); else await wait(80); }
    await wait(900); await check('result-bot');
    // Statistik-Tabs
    await act('nav', 'home'); await act('nav', 'stats'); await check('stats-over');
    await act('statsTab', 'modes'); await check('stats-modes'); await act('statsMode', 'bot'); await check('stats-modes-bot');
    await act('statsTab', 'games'); await check('stats-games');
    await p.locator('[data-act="gameDetail"]').nth(1).click(); await wait(300); await check('stats-detail');
    ok(`[${tag}] keine Konsolenfehler`, errs.length === 0, errs.join(' | '));
    await ctx.close();
  }
  await b.close(); srv.close();
  const fails = res.filter(x => x.startsWith('FAIL'));
  console.log(fails.join('\n')); console.log(`${res.length - fails.length}/${res.length} PASS`);
  process.exitCode = fails.length ? 1 : 0;
})();

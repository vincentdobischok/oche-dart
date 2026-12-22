const { chromium } = require('playwright');
const env = require('./env');
const SH = env.out('levels');
const res = []; const ok = (n, c, x='') => res.push((c?'PASS ':'FAIL ')+n+(x?' – '+x:''));
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ locale: 'de-DE', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
  const wait = (ms=120) => p.waitForTimeout(ms);
  const act = async (a, arg) => { if (a === 'nav' && arg === 'path' && !(await p.locator(`[data-act="nav"][data-arg="path"]:visible`).count())) { await p.locator('#nav [data-arg="home"]').click(); await p.waitForTimeout(150); }   /* Phase C: Pfad ist über den Start-Screen erreichbar */ const sel = arg != null ? `[data-act="${a}"][data-arg="${arg}"]` : `[data-act="${a}"]`; await p.locator(sel + ':visible').first().click(); await wait(); };
  const dart = async (m, n) => { if (m !== 'S') await act('g.mult', m); await act('g.num', String(n)); };
  const dbl = async (dd, cd) => { if (cd != null) { await p.locator(`.dbl-row [data-cd="${cd}"]`).click(); await p.waitForTimeout(120); if (!(await p.locator('.dbl-row [data-dd]').count())) { ok('Doppel-Abfrage Stufe 2 nur übersprungen, wenn eindeutig 1', dd === 1, 'erwartet dd ' + dd); return; } } await p.locator(`.dbl-row [data-dd="${dd}"]`).click(); await p.waitForTimeout(150); };
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('oche.v1')));
  const startLvl = async n => {
    await p.evaluate(n => { const s = JSON.parse(localStorage.getItem('oche.v1') || 'null') || {v:1,updatedAt:1,profile:{name:'',xp:0,settings:{dailyGoal:150,defaultInput:'visit',theme:'system',checkoutHint:true}},levels:{},sessions:[],agg:{},records:{},tipsShown:{},lastTrain:{}};
      for (let i=1;i<n;i++) if(!s.levels[i]||!s.levels[i].passed) s.levels[i]={passed:true,stars:1,attempts:1,fs:0}; s.updatedAt=Date.now(); localStorage.setItem('oche.v1', JSON.stringify(s)); localStorage.removeItem('oche.v1.game'); }, n);
    await p.reload(); await wait(500);
    await act('nav','path'); await wait(200); await p.locator(`#node-${n} button.hit`).click(); await wait(300); await act('startLevel', String(n)); await wait(200);
  };
  const passed = async (n) => { await wait(1100); const s = await state(); return s.levels[n] && s.levels[n].passed ? s.levels[n].stars : 0; };
  await p.goto((await env.serve()).url); await wait(500);
  // L5 Checkout 36, 42, 31, 33 (Zahlen seit der Kalibrierung in Phase E)
  await startLvl(5);
  await dart('D', 18); await p.screenshot({ path: SH + 'lv5.png' });
  await dart('S', 10); await dart('D', 16);
  await dart('S', 15); await dart('D', 8);
  await dart('S', 1); await dart('D', 16);
  ok('L5 Checkout 4/4', await passed(5) === 3);
  // L6 Konstanz
  await startLvl(6);
  for (let i=0;i<8;i++) await act('g.chip','26');
  ok('L6 Konstanz', await passed(6) === 3);
  // L7 Bull
  await startLvl(7);
  for (let i=0;i<12;i++) await act('g.hit', i<4?'BULL':'MISS');
  ok('L7 Bull marks 8', await passed(7) === 3);
  // L8 Leg 170 in 23
  await startLvl(8);
  await act('g.chip','60'); await act('g.chip','60'); await wait(200);
  ok('L8 60 von 110 fragt 0..2 (T20 → 50 Bull)', (await p.locator('.dbl-row [data-dd]').allTextContents()).join() === '0,1,2');
  await dbl(0);
  await p.screenshot({ path: SH + 'lv8-dd.png' });
  await act('g.digit','5'); await act('g.digit','0'); await act('g.ok'); await wait(200);
  await dbl(1, 1);
  ok('L8 Leg 170 in 7 Darts', await passed(8) === 3);
  let s = await state(); const ls = s.sessions[s.sessions.length-1];
  ok('L8 Checkout-Statistik', ls.sm.coL === 1 && ls.sm.coD === 1 && ls.sm.dbl.BULL[1] === 1, JSON.stringify({coL:ls.sm.coL,coD:ls.sm.coD,dbl:ls.sm.dbl}));
  // L9 Bob's 27
  await startLvl(9);
  for (let i=0;i<10;i++) await act('g.hpr','1');
  ok("L9 Bob's 27", await passed(9) === 3);
  // L10 Boss
  await startLvl(10);
  for (const v of ['45','45','45']) await act('g.chip', v);
  await wait(200); await p.screenshot({ path: SH + 'lv10-stage2.png' });
  await dart('D', 8); await wait(200);
  await p.screenshot({ path: SH + 'lv10-stage3.png' });
  for (let i=0;i<5;i++) await act('g.chip','60');
  ok('L10 Boss bestanden', await passed(10) === 3);
  await p.screenshot({ path: SH + 'lv10-result.png' });
  // Boss scheitern (Stufe 1 zu wenig)
  await startLvl(20);
  await act('g.chip','26'); await act('g.chip','26'); await act('g.digit','2'); await act('g.digit','0'); await act('g.ok');   // 72 von 74 nötigen
  await wait(1100);
  s = await state();
  ok('L20 Boss gescheitert nach Stufe 1', s.levels[20] && !s.levels[20].passed && s.levels[20].attempts === 1);
  // Level 50 (Kapitel-Boss) Pfad-Screenshot
  await startLvl(50); await p.screenshot({ path: SH + 'lv50-game.png' });
  await act('g.close'); await p.locator('.dlg .btn.danger').click(); await wait(400);
  // Undo im Dart-Modus über Visit-Grenze
  await startLvl(11);
  await act('g.mode','dart');
  await dart('S',20); await dart('S',20); await dart('S',20); await act('g.undo'); await act('g.undo');
  const tot = await p.textContent('.visit .total');
  ok('Undo über Darts', tot.trim().startsWith('20'), tot);
  // Einstufungstest
  await act('g.close'); await p.locator('.dlg .btn.danger').click(); await wait(400);
  await act('nav','path'); await act('nav','train'); await act('setup','placement'); await act('setupGo'); await wait(200); await act('g.mode','visit');
  for (const v of ['60','60','60','60','60','60','45']) await act('g.chip', v);
  await wait(200);
  // Rest 96 → dart mode? 96 > 40 → visit: 56 → Rest 40, dann D20
  await act('g.digit','5'); await act('g.digit','6'); await act('g.ok'); await wait(200);
  ok('Einstufung fragt 56 von 96 → 0..1', (await p.locator('.dbl-row [data-dd]').allTextContents()).join() === '0,1');
  await dbl(0);
  await act('g.mode','dart'); await dart('D', 20); await wait(300);
  // Phase E: zweites Leg, dann 15 Darts aufs Lieblingsdoppel
  await act('g.mode','visit');
  for (const v of ['60','60','60','60','60','60','45']) await act('g.chip', v);
  await wait(200); await act('g.digit','5'); await act('g.digit','6'); await act('g.ok'); await wait(200); await dbl(0);
  await act('g.mode','dart'); await dart('D', 20); await wait(300);
  await p.screenshot({ path: SH + 'placement-d16.png' });
  for (let i=0;i<15;i++) await act('g.hit', i<3?'HIT':'MISS');
  await wait(1200);
  await p.screenshot({ path: SH + 'placement-result.png' });
  s = await state();
  ok('Einstufung gespeichert', s.profile.placement && s.profile.placement.start > 1 && s.profile.placement.dq === 20, JSON.stringify(s.profile.placement));
  await act('skipToRes', String(s.profile.placement.start)); await wait(500);
  s = await state();
  ok('Überspringen bis Startlevel', s.levels[s.profile.placement.start-1].passed);
  await p.screenshot({ path: SH + 'path-after-skip.png' });
  // Warmup + Scoring-Drill + Zufalls-Checkouts + Doppel-Drill
  await act('nav','train'); await act('setup','warmup'); await act('setupGo');
  for (let i=0;i<18;i++) await act('g.hit','S'); for (let i=0;i<12;i++) await act('g.hit','HIT'); for (let i=0;i<3;i++) await act('g.hit','25');
  await wait(1100); ok('Aufwärmen fertig', (await p.textContent('.res-head h1')).includes('Fertig'));
  await act('nav','train'); await act('setup','score100'); await act('setOpt','visits=10'); await act('setupGo'); await act('g.mode','visit');
  for (let i=0;i<10;i++) await act('g.chip', i%2?'26':'60'); await wait(1100);
  ok('Scoring-Drill Ø 43', (await p.textContent('.tiles')).includes('43,0'));
  await act('nav','train'); await act('setup','checkout'); await act('setOpt','mode=random'); await act('setOpt','range=2-40'); await act('setupGo'); await wait(200);
  await p.screenshot({ path: SH + 'random-co.png' });
  for (let k=0;k<10;k++){ const r = +(await p.textContent('.x01 .rest')); if (r%2===0) await dart('D', r/2); else { await dart('S',1); await dart('D',(r-1)/2); } }
  await wait(1100); ok('Zufalls-Checkouts 10/10', (await p.textContent('.tiles')).includes('10'));
  await act('nav','train'); await act('setup','doubles'); await act('setOpt','mode=drill'); await act('setOpt','target=D8'); await act('setOpt','darts=15'); await p.screenshot({ path: SH + 'setup-drill.png' }); await act('setupGo');
  for (let i=0;i<15;i++) await act('g.hit', i%3?'MISS':'HIT'); await wait(1100);
  ok('Doppel-Drill 33 %', (await p.textContent('.tiles')).includes('33'));
  await act('nav','train'); await act('nav','stats'); await wait(400); await p.locator('#view').evaluate(v=>v.scrollTop=700); await wait(200);
  await p.locator('#heat-board [data-seg="D8"]').first().click(); await wait(100);
  ok('Heatmap Tooltip', (await p.textContent('#heat-info')).includes('D8'), await p.textContent('#heat-info'));
  await p.screenshot({ path: SH + 'stats-heat.png' });
  ok('keine Konsolenfehler', errs.length === 0, errs.join(' | '));
  console.log(res.join('\n')); await b.close();
})();

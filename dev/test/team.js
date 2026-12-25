// 2 gegen 2 (X01 und Cricket): gemeinsamer Punktestand mit eigenem Zähler nachgerechnet, Sieger, Statistik je Spieler, Rückgängig, Neuladen, Oberfläche.
const { chromium } = require('playwright');
const path = require('path');
const { out } = require('./env');
const { testHtml } = require('../qa/harness');
const R = []; const ok = (n, c, x = '') => { R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' && x != null ? ' – ' + x : '')); };
const SHOT = out('team'), EXTRA = ['freshState', 'migrate', 'dispatch', 'undo', 'finishGame', 'closeLayer', 'go', 'partyCfg', 'openMatchSetup', 'startMatchFromSetup', 'createProfile', 'PROF', 'profKey', 'periodSm', 'avgOf', 'mulberry32', 'calibrateBot', 'loc', 'I18N', 'playLast', 'matchLabelFor', 'botAim'];
(async () => {
  const URL = await testHtml(EXTRA), b = await chromium.launch(), errs = [];
  const open = async (vp = { width: 390, height: 844 }, locale = 'de-DE') => { const c = await b.newContext({ viewport: vp, locale, hasTouch: true, isMobile: true, reducedMotion: 'reduce' }), p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.addInitScript(() => { window.__ocheBotDelay = 20; window.__cn = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(q => [q, x[q]])) : x); }); await p.goto(URL); await p.waitForTimeout(400); await p.evaluate(() => { const S = T.getS(); S.profile.ob = 1; S.profile.name = 'Anna'; S.profile.coachTips = 9; T.commit(); T.closeLayer(); T.go('home'); }); return p; };
  const p = await open();
  /* ---------- Regeln gegen eigenen Zähler ---------- */
  const x01 = await p.evaluate(() => { const bad = []; let N = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const rnd = T.mulberry32(seed), legs = 1 + seed % 3, sets = seed % 5 === 0 ? 3 : 0, start = [301, 501][seed % 2], first = seed % 4, dIn = seed % 7 === 0;
      T.setS(T.freshState()); T.getS().profile.ob = 1; T.getS().profile.name = 'A';
      T.startGame({ src: 'free', mode: 'mp', type: 'match', free: true, title: 'x', players: ['A', 'B', 'C', 'D'].map((nm, i) => ({ nm, k: i === seed % 4 ? 'me' : 'guest' })), params: { start, dOut: true, dIn, fmt: 'ft', legs, sets, first, input: 'visit', team: 1 } });
      let rem = [start, start], op = [!dIn, !dIn], cur = first, st0 = first, set0 = first, lw = [0, 0], sw = [0, 0], tot = [0, 0], pts = [0, 0, 0, 0], d = [0, 0, 0, 0], win = -1;
      const val = s => s === 'MISS' ? 0 : s === '25' ? 25 : s === 'BULL' ? 50 : { S: 1, D: 2, T: 3 }[s[0]] * +s.slice(1);
      for (let k = 0; k < 4000 && win < 0; k++) {
        const G = T.getG(); if (G.st.cur !== cur) { bad.push(seed + ' Reihenfolge'); break; } const tm = cur % 2; if (G.st.pl[cur].rem !== rem[tm] || G.st.pl[(cur + 2) % 4].rem !== rem[tm]) { bad.push(seed + ' Rest ' + G.st.pl[cur].rem + '≠' + rem[tm]); break; }
        const pre = rem[tm]; let r = pre, o = op[tm], co = false, bust = false, n = 0; const ev = [];
        while (n < 3 && !co && !bust) { let s; if (!o) s = rnd() < .5 ? 'D16' : 'S8'; else if (r <= 40 && r % 2 === 0) s = rnd() < .4 ? 'D' + r / 2 : rnd() < .7 ? 'MISS' : 'S20'; else if (r < 60) s = 'S' + (r % 2 ? 1 : 2); else s = rnd() < .4 ? 'T20' : 'S20'; n++; ev.push(s); if (!o) { if (s[0] !== 'D') continue; o = true; } r -= val(s); if (r === 0 && (s[0] === 'D' || s === 'BULL')) co = true; else if (r <= 1) bust = true; }
        const last = [...ev]; for (const s of last) T.applyEv(T.getG().st, { k: 'dart', seg: s, dd: 0 }, T.getG().cfg);
        d[cur] += n; pts[cur] += bust ? 0 : pre - r; op[tm] = o; rem[tm] = bust ? pre : r;
        if (!co) { cur = (cur + 1) % 4; continue; }
        tot[tm]++; lw[tm]++; rem = [start, start]; op = [!dIn, !dIn]; if (lw[tm] >= legs) { if (!sets) { win = tm; break; } sw[tm]++; if (sw[tm] >= 2) { win = tm; break; } lw = [0, 0]; set0 = (set0 + 1) % 4; st0 = set0; } else st0 = (st0 + 1) % 4; cur = st0;
      }
      const G = T.getG(); if (win < 0 || !G.st.done || G.st.winner % 2 !== win) { bad.push(seed + ' Sieger'); continue; }
      T.finishGame(false); N++; const S = T.getS(), s = S.sessions[0], me = seed % 4, sm = T.periodSm(null);
      if (s.mp.some((m, i) => m.w !== (i % 2 === win ? 1 : 0) || m.legs !== tot[i % 2] || m.d !== d[i])) bad.push(seed + ' Tabelle ' + JSON.stringify(s.mp.map(m => [m.w, m.legs, m.d])));
      if (s.res.passed !== (me % 2 === win) || sm.d !== d[me] || Math.abs(T.avgOf(sm) - pts[me] / d[me] * 3) > 1e-6) bad.push(`${seed} eigene Statistik ${sm.d}/${d[me]} ${T.avgOf(sm)}/${pts[me] / d[me] * 3}`);
      if (S.records.fewest501 || S.records.best501Avg || S.records.bestF9) bad.push(seed + ' Leg-Rekord aus Teamspiel');
      if (window.__cn(T.migrate(JSON.parse(JSON.stringify(S))).sessions) !== window.__cn(S.sessions)) bad.push(seed + ' nach dem Laden anders');
      for (const [nm, g] of Object.entries(S.vs.guests)) { const i = 'ABCD'.indexOf(nm); const mate = i % 2 === me % 2; if (g.w !== (i % 2 === win ? 1 : 0) || (mate && (g.hw || g.hl)) || (!mate && g.hw + g.hl !== 1)) bad.push(seed + ' Bilanz ' + nm); }
    } return { N, bad }; });
  ok(`X01: ${x01.N} Matches wie der eigene Zähler`, x01.N === 60 && !x01.bad.length, x01.bad.slice(0, 5).join(' | '));
  const cr = await p.evaluate(() => { const bad = []; let N = 0, dr = 0; const Z = [20, 19, 18, 17, 16, 15, 25];
    for (let seed = 1; seed <= 80; seed++) {
      const rnd = T.mulberry32(900 + seed), ct = seed % 2 === 0, rounds = [0, 15, 20][seed % 3], first = seed % 4, me = (seed >> 1) % 4; T.setS(T.freshState()); T.getS().profile.ob = 1; T.getS().profile.name = 'A';
      T.startGame(T.partyCfg('cricket', ['A', 'B', 'C', 'D'].map((nm, i) => ({ nm, k: i === me ? 'me' : 'guest' })), { v: ct ? 'ct' : 'std', rounds, first, team: 1 }));
      const mk = [0, 1].map(() => Object.fromEntries(Z.map(z => [z, 0]))), pts = [0, 0]; let cur = first, win = null, rd = 1;
      for (let k = 0; k < 3000 && win === null; k++) {
        const G = T.getG(); if (G.st.cur !== cur) { bad.push(seed + ' Reihenfolge'); break; } const tm = cur % 2, ot = 1 - tm;
        for (let n = 0; n < 3 && win === null; n++) { const z = Z[Math.floor(rnd() * 7)], m = z === 25 ? 1 + Math.floor(rnd() * 2) : 1 + Math.floor(rnd() * 3), hit = rnd() < .7, seg = !hit ? 'MISS' : z === 25 ? (m === 2 ? 'BULL' : '25') : 'SDT'[m - 1] + z; T.applyEv(G.st, { k: 'dart', seg }, G.cfg);
          if (hit) { const e = Math.max(0, mk[tm][z] + m - 3); mk[tm][z] = Math.min(3, mk[tm][z] + m); if (e && mk[ot][z] < 3) pts[ct ? ot : tm] += e * z; }
          for (const x of [tm, ot]) if (win === null && Z.every(q => mk[x][q] === 3) && (ct ? pts[x] <= pts[1 - x] : pts[x] >= pts[1 - x])) win = x; }
        const st = G.st; if ([0, 1, 2, 3].some(i => st.pts[i] !== pts[i % 2] || Z.some(z => st.mk[i][z] !== mk[i % 2][z]))) { bad.push(seed + ' Stand'); break; }
        cur = (cur + 1) % 4; if (win === null && cur === first) { if (rounds && rd === rounds) { const ms = mk.map(o => Z.reduce((a, z) => a + o[z], 0)), c = (ct ? pts[1] - pts[0] : pts[0] - pts[1]) || ms[0] - ms[1]; win = c > 0 ? 0 : c < 0 ? 1 : 2; } rd++; }
      }
      const st = T.getG().st; if (!st.done || (win === 2 ? st.win.length !== 4 : st.win.length !== 1 || st.win[0] % 2 !== win)) { bad.push(seed + ' Sieger ' + win + ' ' + JSON.stringify(st.win)); continue; } if (win === 2) dr++;
      T.finishGame(false); N++; const s = T.getS().sessions[0]; if (s.res.passed !== (win === 2 ? null : me % 2 === win) || s.pg.pl.some((x, i) => x.w !== (win !== 2 && i % 2 === win ? 1 : 0))) bad.push(seed + ' Verlauf ' + s.res.passed);
      if (window.__cn(T.migrate(JSON.parse(JSON.stringify(T.getS()))).sessions) !== window.__cn(T.getS().sessions)) bad.push(seed + ' nach dem Laden anders');
    } return { N, dr, bad }; });
  ok(`Cricket: ${cr.N} Spiele wie der eigene Zähler (${cr.dr} unentschieden)`, cr.N === 80 && !cr.bad.length, cr.bad.slice(0, 5).join(' | '));
  await p.context().close();
  /* ---------- Oberfläche ---------- */
  for (const [w, h, loc] of [[390, 844, 'de-DE'], [360, 640, 'de-DE'], [320, 568, 'en-GB'], [844, 390, 'de-DE'], [1024, 768, 'en-GB']]) {
    const q = await open({ width: w, height: h }, loc), L = `${w}×${h}`, shot = n => q.screenshot({ path: path.join(SHOT, `${w}x${h}-${n}.png`) }), tap = async s => { await q.locator(s).first().click({ timeout: 5000 }); await q.waitForTimeout(120); };
    const eng = async (what, sel) => { const o = await q.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1 || r.bottom > innerHeight + 1); }).map(e => e.className + ':' + e.textContent.slice(0, 20)), sel); ok(`${L}: ${what} passt`, !o.length && await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth), o.join(' | ')); };
    await q.evaluate(() => T.openMatchSetup('mp')); await q.waitForTimeout(200); await tap('[data-act="mp.opt"][data-arg="team=1"]');
    ok(`${L}: zu wenige Spieler: Start gesperrt, Grund steht da`, await q.locator('[data-act="mp.start"]').isDisabled() && /4/.test(await q.locator('#pfWhy').innerText()));
    for (const n of ['Bernadette', 'Christopher', 'Dominik']) { await q.fill('#mpName', n); await tap('[data-act="mp.add"]'); } await tap('[data-act="mp.opt"][data-arg="startMode=fix"]');
    ok(`${L}: Teams an den Spielern`, (await q.locator('.team-tag').allInnerTexts()).join() === 'Team 1,Team 2,Team 1,Team 2' ); await q.evaluate(() => { const e = document.querySelector('.team-field'); e.scrollIntoView({ block: 'start' }); }); await shot('auswahl');
    await tap('[data-act="mp.start"]'); await q.waitForTimeout(250); await q.evaluate(() => T.dispatch({ k: 'visit', s: 60 })); await q.waitForTimeout(200);
    const k1 = await q.locator('.pstrip .pcard').allInnerTexts(); ok(`${L}: X01 zeigt zwei Teams, 441 und 501`, k1.length === 2 && /441/.test(k1[0]) && /501/.test(k1[1]) && /Christopher & Anna/.test(k1[0]) && /Bernadette & Dominik/.test(k1[1]), k1.join(' | ').replace(/\n/g, ' ')); await eng('X01', '.pcard, .deck .key, .mentry, .now-throw'); { const o = await q.evaluate(() => { const r = x => document.querySelector(x).getBoundingClientRect(), f = r('.mentry'), k = r('.pcard'), d = r('.deck'); return innerWidth > innerHeight || (f.top >= k.bottom - 1 && f.bottom <= d.top + 1) ? '' : [k.bottom, f.top, f.bottom, d.top].map(Math.round).join(); }); ok(`${L}: Eingabefeld frei zwischen Karten und Tasten`, !o, o); } await shot('x01');
    await q.evaluate(() => [45, 100, 26].forEach(s => T.dispatch({ k: 'visit', s }))); const r = () => q.evaluate(() => T.getG().st.pl.map(x => x.rem).join()); ok(`${L}: gemeinsamer Rest`, await r() === '341,430,341,430', await r());
    await shot('vor-undo'); await q.evaluate(() => T.undo()); await q.waitForTimeout(150); ok(`${L}: Rückgängig`, await r() === '341,456,341,456' && await q.evaluate(() => T.getG().st.cur) === 3, await r()); await q.reload(); await q.waitForTimeout(500); if (!await q.evaluate(() => !!T.getG() && document.body.dataset.route === 'game')) await q.evaluate(() => { const b = document.querySelector('[data-act="resume"]'); if (b) b.click(); }); await q.waitForTimeout(250);
    ok(`${L}: Neuladen: Teams und Stand bleiben`, await r() === '341,456,341,456' && await q.evaluate(() => T.getG().cfg.params.team) === 1, await r());
    await q.evaluate(() => { T.getG().cfg.params.legs = 1; for (const s of [0, 180, 0, 121, 0, 0, 0]) T.dispatch({ k: 'visit', s }); T.dispatch({ k: 'visit', s: 40, cd: 1, dd: 1 }); });
    await q.waitForFunction(() => document.body.dataset.route === 'result', null, { timeout: 8000 }).catch(() => {}); const rt = await q.locator('#view').innerText(); ok(`${L}: Ergebnis: das Team gewinnt, auch wenn der Partner auscheckt`, /Gewonnen!|You won!/i.test(rt) && /Anna & Christopher – Bernadette & Dominik/.test(rt) && /1\s*:\s*0/.test(rt), rt.slice(0, 200).replace(/\n/g, ' ')); await shot('ergebnis');
    const ses = await q.evaluate(() => { const s = T.getS().sessions[0]; return [T.loc(s.t), T.loc(s.res.label)]; }); ok(`${L}: Verlauf in der richtigen Sprache`, loc[0] === 'd' ? ses[0] === '501 · 2 gegen 2' : ses[0] === '501 · 2 v 2', ses.join(' / '));
    await q.evaluate(() => T.playLast()); await q.waitForTimeout(250); ok(`${L}: Nochmal wie zuletzt: wieder 2 gegen 2`, await q.evaluate(() => T.getG().cfg.params.team === 1 && T.getG().cfg.players.length === 4)); await q.evaluate(() => T.finishGame(true));
    await q.evaluate(() => { T.openMatchSetup('mp'); }); await q.waitForTimeout(150); ok(`${L}: neues Spiel: wieder jeder für sich`, await q.locator('[data-act="mp.opt"][data-arg="team=0"]').getAttribute('aria-pressed') === 'true');
    await q.evaluate(() => { const A = T.ACT; A['mp.gm']('cricket'); A['mp.opt']('team=1'); ['Bernadette', 'Christopher', 'Dominik'].forEach(n => A['mp.addGuest'](n)); A['mp.opt']('startMode=fix'); A['mp.start'](); }); await q.waitForTimeout(250);
    await q.evaluate(() => { for (const s of ['T20', 'T20', 'S19', 'T19']) T.dispatch({ k: 'dart', seg: s }); }); await q.waitForTimeout(150); const cs = await q.locator('.pstrip .pcard').allInnerTexts(); ok(`${L}: Cricket: zwei Karten, zwei Spalten, 60 Punkte fürs Team`, cs.length === 2 && /60/.test(cs[0]) && await q.locator('.cr-tbl thead th').count() === 3, cs.join(' | ').replace(/\n/g, ' ')); await eng('Cricket', '.pcard, .deck .key, .cr-tbl'); await shot('cricket');
    await q.reload(); await q.waitForTimeout(500); ok(`${L}: Cricket nach Neuladen`, await q.evaluate(() => { const g = T.getG(); return !!g && g.cfg.params.team === 1 && g.st.pts.join() === '60,0,60,0'; })); await q.context().close();
  }
  // Mit Bots: ein Bot als Partner und einer im anderen Team spielen allein weiter
  const q = await open(); await q.evaluate(() => { const c = T.calibrateBot(90, 45), B = nm => ({ nm, k: 'bot', avg: 90, dq: 45, my: false, ...c }); T.startGame({ src: 'free', mode: 'mp', type: 'match', free: true, title: '301', players: [{ nm: 'Anna', k: 'me' }, B('Bot 1'), B('Bot 2'), B('Bot 3')], params: { start: 301, dOut: true, dIn: false, fmt: 'ft', legs: 1, sets: 0, first: 0, input: 'visit', team: 1 } }); });
  for (let k = 0; k < 400 && await q.evaluate(() => document.body.dataset.route === 'game'); k++) { await q.evaluate(() => { const g = T.getG(); if (g && !g.finishing && !g.ui.hold && g.st.cur === 0 && !g.st.done) T.dispatch({ k: 'visit', s: 0 }); }); await q.waitForTimeout(100); }
  ok('Mit Bots: Match läuft bis zum Ergebnis', await q.evaluate(() => document.body.dataset.route === 'result')); await q.context().close();
  ok('Keine Fehler', !errs.length, errs.slice(0, 3).join(' | ')); await b.close();
  console.log(R.join('\n')); const f = R.filter(x => x.startsWith('FAIL')).length; console.log(`${R.length - f}/${R.length} PASS`); process.exit(f ? 1 : 0);
})().catch(e => { console.log(R.join('\n')); console.log('ABBRUCH', e.stack); process.exit(1); });

// QA Phase A: Checkout-Wege in kleinen Spielerkarten (3–4 Spieler, 360 px) nie abgeschnitten,
// Aufnahmeliste im 501 ohne halbe Zeile, „Rückgängig“ nach Import auch bei vollem Speicher, Quota-Verdichtung ohne Verlust.
const { chromium } = require('playwright');
const { testHtml } = require('../qa/harness');
const env = require('./env');
const SH = env.out('qa_a');
const R = []; const ok = (n, c, x = '') => R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' ? ' – ' + x : ''));
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ locale: 'de-DE', viewport: { width: 360, height: 740 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(await testHtml(['routeChips', 'coHtml', 'fitVlist', 'importText', 'stashBackup'])); await p.waitForTimeout(300);
  const load = async (snap, settings = {}) => {
    await p.evaluate(({ snap, settings }) => {
      localStorage.clear();
      localStorage.setItem('oche.v1', JSON.stringify({ v: 1, updatedAt: Date.now(), profile: { name: 'QA', settings: { theme: 'dark', ...settings } } }));
      if (snap) localStorage.setItem('oche.v1.game', JSON.stringify(snap));
    }, { snap, settings });
    await p.reload(); await p.waitForTimeout(400);
  };
  /* Alle Wege (2–170 × 1–3 Darts, Bull normal/vermeiden) in die Karte am Zug rendern und auf Abschneiden prüfen */
  const clipCheck = sel => p.evaluate(sel => {
    const { suggestion, getS, routeChips } = window.T;
    const host = document.querySelector(sel); if (!host) return ['fehlt: ' + sel];
    const bad = [];
    for (const bf of ['normal', 'avoid']) {
      getS().profile.settings.bullFinish = bf;
      for (let r = 2; r <= 170; r++) for (const k of [1, 2, 3]) {
        const s = suggestion(r, k); if (!s.route) continue;
        host.innerHTML = routeChips(s.route, s.now);
        const hb = host.getBoundingClientRect();
        for (const e of host.children) { const rb = e.getBoundingClientRect(); if (rb.width && (rb.right > hb.right + 0.5 || rb.left < hb.left - 0.5)) { bad.push(`${bf} ${r}/${k} ${e.textContent}`); break; } }
      }
    }
    getS().profile.settings.bullFinish = 'normal';
    return bad;
  }, sel);
  const mp = n => ({ type: 'match', mode: 'mp', src: 'free', title: '501', players: ['QA', 'Anna', 'Ben', 'Carla'].slice(0, n).map((nm, i) => ({ nm, k: i ? 'guest' : 'me' })), params: { start: 501, dOut: true, fmt: 'bo', legs: 3, sets: 0, first: 0 } });
  const ev = n => { const e = []; for (let i = 0; i < 2 * n; i++) e.push({ k: 'visit', s: 180 }); e.push({ k: 'dart', seg: 'S20' }); return e; };
  for (const n of [3, 4]) {
    await load({ ver: 1, cfg: mp(n), events: ev(n), mode: 'dart', manual: true });
    const c = await p.evaluate(() => Array.from(document.querySelectorAll('.pcard.on .pco span')).map(e => e.textContent));
    ok(`${n} Spieler: Karte am Zug zeigt Weg (Rest 121, 2 Darts)`, c.join(' ') === 'T20 T11 D14', c.join(' '));
    await p.screenshot({ path: SH + `mp${n}-360.png` });
    const bad = await clipCheck('.pcard.on .pco');
    ok(`${n} Spieler, 360 px: kein Weg in der kleinen Karte abgeschnitten`, !bad.length, bad.length + ': ' + bad.slice(0, 4).join(' | '));
  }

  /* 501: Aufnahmeliste zeigt nur ganze Zeilen */
  for (const [w, h] of [[360, 640], [360, 740], [390, 844], [412, 915]]) {
    await p.setViewportSize({ width: w, height: h });
    const vis = [60, 85, 100, 45, 26, 41, 81, 60];
    await load({ ver: 1, cfg: { src: 'free', mode: 'x01', type: 'leg', params: { start: 501 } }, events: vis.map(s => ({ k: 'visit', s })), mode: 'visit', manual: true });
    const r = await p.evaluate(() => {
      const vl = document.querySelector('.x01 .vlist'); if (!vl) return { none: true };
      const vb = vl.getBoundingClientRect();
      const part = Array.from(vl.children).filter(d => { const b = d.getBoundingClientRect(); return b.bottom > vb.top + 0.5 && b.top < vb.top - 0.5; }).length;
      const deck = document.querySelector('.deck').getBoundingClientRect().top;
      return { part, over: vb.bottom > deck + 0.5, rows: Array.from(vl.children).filter(d => { const b = d.getBoundingClientRect(); return b.top >= vb.top - 0.5 && b.bottom <= vb.bottom + 0.5; }).length };
    });
    ok(`501 ${w}×${h}: Aufnahmeliste ohne halb abgeschnittene Zeile`, r.none || (!r.part && !r.over), JSON.stringify(r));
  }
  await p.screenshot({ path: SH + 'x01-vlist.png' });
  await p.setViewportSize({ width: 360, height: 740 });

  /* Import, wenn die Sicherung nicht geschrieben werden kann: „Rückgängig“ holt den Stand direkt vor dem Import, keine ältere Sicherung */
  await load(null);
  const u = await p.evaluate(async () => {
    const T = window.T;
    localStorage.setItem('oche.v1.bak', JSON.stringify({ ...T.getS(), profile: { ...T.getS().profile, name: 'UraltSicherung' } }));
    T.getS().profile.name = 'VorImport'; T.commit();
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'oche.v1.bak') { const e = new Error('voll'); e.name = 'QuotaExceededError'; throw e; } return orig.call(this, k, v); };
    const imp = JSON.stringify({ ...T.getS(), profile: { ...T.getS().profile, name: 'Importiert' } });
    const pr = T.importText(imp);
    await new Promise(r => setTimeout(r, 200));
    document.querySelector('.dlg .btn.primary').click();
    await pr;
    Storage.prototype.setItem = orig;
    const afterImport = T.getS().profile.name;
    const btn = document.querySelector('.toast button'); if (btn) btn.click();
    await new Promise(r => setTimeout(r, 100));
    return { afterImport, afterUndo: T.getS().profile.name, staleBak: localStorage.getItem('oche.v1.bak') };
  });
  ok('Import: übernommen', u.afterImport === 'Importiert', JSON.stringify(u));
  ok('Import bei vollem Speicher: Rückgängig stellt den Stand vor dem Import her (nicht eine alte Sicherung)', u.afterUndo === 'VorImport', u.afterUndo);

  /* Quota: Verdichtung nur, wenn das Schreiben danach klappt – sonst bleiben alle Rohsessions im Speicher */
  const q = await p.evaluate(() => {
    const T = window.T, S = T.getS();
    for (let i = 0; i < 40; i++) S.sessions.push({ id: 'q' + i, ts: Date.now() - i * 1000, mode: 'x01', n: null, t: '501', sm: { d: 15, p: 150, pd: 15 }, v: [], res: { value: 30, stars: null, passed: null, label: 'x', ab: 0 } });
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function () { const e = new Error('voll'); e.name = 'QuotaExceededError'; throw e; };
    T.commit();
    const n1 = T.getS().sessions.length, banner = !!document.querySelector('#store-banner');
    Storage.prototype.setItem = orig; T.commit();
    return { n1, banner, n2: JSON.parse(localStorage.getItem('oche.v1')).sessions.length, gone: !document.querySelector('#store-banner') };
  });
  ok('Quota: Schreiben scheitert → alle Sessions bleiben, Banner sichtbar', q.n1 === 40 && q.banner, JSON.stringify(q));
  ok('Quota: danach gespeichert, Banner weg', q.n2 === 40 && q.gone, JSON.stringify(q));

  /* Unlesbarer Stand wird vor dem Überschreiben aufgehoben */
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('oche.v1', '{kaputt'); });
  await p.reload(); await p.waitForTimeout(400);
  ok('Kaputter Stand: Rohdaten unter oche.v1.corrupt aufgehoben', await p.evaluate(() => localStorage.getItem('oche.v1.corrupt') === '{kaputt'));

  ok('keine Seitenfehler', !errs.length, errs.join(' | '));
  await b.close();
  console.log(R.join('\n'));
  const f = R.filter(r => r.startsWith('FAIL')).length;
  console.log(f ? f + ' FAIL' : 'ALLE PASS (' + R.length + ')');
  process.exit(f ? 1 : 0);
})();

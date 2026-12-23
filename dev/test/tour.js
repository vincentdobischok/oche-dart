// Rundgang durch alle Ansichten (läuft im Browser über page.evaluate; braucht window.T aus qa/harness.js mit TOUR_NAMES).
// Sammelt je Ansicht sichtbare Texte (mit aria-label/title/placeholder) und Layout-Befunde. Der Zufall ist fest, der Ablauf damit wiederholbar.
const TOUR_NAMES = ['go', 'partyCfg', 'PARTY_MODES', 'VS_MODES', 'PM_MIN', 'pmMax', 'isParty', 'openLevel', 'finishGame', 'closeLayer', 'NEWS_VER', 'bridgeCfg', 'closeSheet', 'toast', 'RES', 'curProf', 'mkBotPlayer', 'startMatchFromSetup'];
/* Vor dem Laden: fester Zufall, schnelle Bots */
const TOUR_INIT = () => {
  let x = 123456789; Math.random = () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; };
  window.__ocheBotDelay = 5;
};
const TOUR = async function (opts = {}) {
  const T = window.T, out = [], sleep = ms => new Promise(r => setTimeout(r, ms));
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  const texts = () => {
    const a = [document.title];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) { const n = w.currentNode, p = n.parentElement; if (!p || p.closest('script,style,noscript,textarea,[lang]') && p.closest('script,style,noscript,textarea,[lang]') !== document.documentElement) continue; const s = n.nodeValue.replace(/\s+/g, ' ').trim(); if (s) a.push(s); }
    for (const e of $$('body *')) for (const k of ['aria-label', 'title', 'placeholder', 'alt', 'aria-valuetext', 'aria-description']) if (e.hasAttribute(k) && e.getAttribute(k)) a.push(e.getAttribute(k));
    return a;
  };
  const layout = () => {
    const v = $('#view'), W = innerWidth, over = Math.max(document.documentElement.scrollWidth - W, v ? v.scrollWidth - v.clientWidth : 0), f = [];
    if (over > 0) f.push('Overflow ' + over);
    for (const e of $$('#view button, #layer button, #view summary, .bottom-nav button').filter(vis)) {
      const r = e.getBoundingClientRect(), nm = (e.dataset.act || e.className) + ' „' + e.textContent.trim().slice(0, 18) + '“';
      if (e.offsetHeight < 43.5 || e.offsetWidth < 43.5) f.push('klein ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' ' + nm);
      if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === 'visible') f.push('Text breiter als Taste ' + nm);
    }
    for (const s of $$('#layer .sheet, #layer .dlg')) if (s.scrollWidth > s.clientWidth + 1) f.push('Sheet-Overflow');
    if (T.getRoute() === 'game' && !$('#layer .sheet') && !$('#layer .dlg')) {
      const d = $('#view > .deck'); if (d && d.getBoundingClientRect().bottom > innerHeight + 1) f.push('Deck unter dem Rand');
      for (const e of $$('#view .play-main > *')) { if (vis(e) && e.getBoundingClientRect().right > W + 1) f.push('rechts raus ' + e.className); }
    }
    for (const c of $$('.mode-tile, .plan-row, .ob-opt, .prof-pick, .last-btn, .gm-bar, .gm-line, .train-item, .tile, .chapter, .help-row, .wk-list li, .goal-row, .set-row, .pcard, .dlg, .co-chips, .btn, .seg button').filter(vis)) {
      const cr = c.getBoundingClientRect();
      for (const e of $$('*', c)) { const r = e.getBoundingClientRect(); if (r.width && r.height && !e.closest('.pn-t') && (r.left < cr.left - 1 || r.right > cr.right + 1)) { f.push('ragt heraus ' + c.className + ' „' + e.textContent.trim().slice(0, 16) + '“'); break; } }
    }
    return [...new Set(f)];
  };
  const snap = async (n, shot) => {
    $$('#layer .toast').forEach(t => { if (!opts.toasts) t.remove(); });
    out.push({ n, t: texts(), f: opts.layout ? layout() : [] });
    if (shot && window.__shot) await window.__shot(n);
  };
  const A = async (a, arg, ms = 30) => { if (!T.ACT[a]) throw new Error('ACT fehlt: ' + a); const x = T.ACT[a](arg); if (x && x.catch) x.catch(() => {}); await sleep(ms); };
  const close = async () => { for (let i = 0; i < 4 && $('#layer .sheet, #layer .dlg'); i++) { const d = $('#layer .dlg .btn.ghost, #layer .dlg .btn.secondary'); if (d) d.click(); else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(260); if ($('#layer .sheet')) T.closeLayer(); await sleep(20); } };
  const R = T.mulberry32(opts.seed || 7), pick = a => a[Math.floor(R() * a.length)];
  /* Ein Spiel mit echten Tasten spielen; jede neue Ansicht erfassen */
  const play = async (n, max = 40, shots) => {
    await sleep(420); await snap(n + ' Start', shots);
    for (let i = 0; i < max && T.getRoute() === 'game'; i++) {
      const dlg = $('#layer .dlg'); if (dlg) { await snap(n + ' Dialog'); pick($$('button', dlg)).click(); await sleep(30); continue; }
      if ($('#layer .sheet')) { await snap(n + ' Sheet'); await close(); continue; }
      const row = $('.deck .dbl-row');
      let b = row ? $$('button:not(:disabled)', row) : $$('.deck [data-act]:not(:disabled)').filter(e => vis(e) && !/^(g\.(mic|undo|del|big|close|digit|ok|mode|mult)|p\.inp|mp\.fast)$/.test(e.dataset.act) && !(max > 8 && e.dataset.act === 'g.bust'));
      const chk = b.filter(e => /check/.test(e.className)); if (chk.length) b = chk;
      if (!b.length) { const G = T.getG(); if ($('[data-act="g.digit"]:not(:disabled)')) { for (const d of '26') await A('g.digit', d, 1); await A('g.ok', undefined, 5); } else await sleep(40); if (G && i % 7 === 6) await snap(n + ' Zug ' + i); continue; }
      pick(b).click(); await sleep(8);
      if (i < 4 || i % 5 === 0 || $('.deck .dbl-row')) await snap(n + ' Zug ' + i, shots && i === 3);
    }
    if (T.getRoute() === 'game') {
      await A('g.close'); await snap(n + ' Abbruch');
      const d = $('#layer .dlg .btn.danger'); if (d) { d.click(); await sleep(60); }
      await sleep(250);
    }
    await snap(n + ' Ende', shots); await close();
  };
  const G = { FREE: [['x01', { start: 301 }], ['atc'], ['drill', { target: 'D16', darts: 15 }], ['bobs'], ['ladder'], ['random', { range: [2, 40] }], ['score100', { target: '19', visits: 10 }], ['quiz', { range: [2, 60] }], ['warmup'], ['placement', { target: 'D16' }]] };
  const P = opts.parts || ['views', 'free', 'levels', 'match', 'party'];
  if (P.includes('views')) {
    for (const r of ['home', 'play', 'train', 'stats', 'path', 'settings']) { T.go(r); await sleep(60); await snap(r, 1); }
    T.go('home');
    await A('prof.open'); await snap('Profile', 1); await A('prof.new'); await snap('Profil neu', 1); await close();
    await A('goal.open'); await snap('Ziel', 1); for (const k of ['dbl', 'co', 'lvl']) { await A('goal.k', k); await snap('Ziel ' + k); } await A('goal.save'); await close(); await snap('home mit Ziel');
    await A('wk.open'); await snap('Woche', 1); for (const b of $$('[data-act="wk.week"]')) { await A('wk.week', b.dataset.arg); await snap('Woche ' + (b.getAttribute('aria-pressed') || '')); } await close();
    for (const k of ['streak', 'stars', 'today', 'xp', 'avg', 'f9', 'dq', 'co', 'chance', 'h180', 'hf', 'ton', 'mpr']) { await A('info', k); await snap('Info ' + k); await close(); }
    for (const k of ['x01', 'dq', 'match', 'cricket', 'clock', 'halveit', 'shanghai', 'killer', 'konter', 'droute', 'botlad', 'ranks', 'gloss']) { await A('help', k); await snap('Hilfe ' + k, k === 'konter'); await close(); }
    await A('about'); await snap('Über', 1); await close();
    if ($('[data-act="ics.open"]') || T.IS_ARTIFACT === false) { await A('ics.open'); await snap('ICS', 1); await close(); }
    for (const [id, os] of [['x01', []], ['doubles', ['mode=drill', 'mode=atc']], ['bobs', []], ['checkout', ['mode=random', 'mode=ladder']], ['score100', []], ['quiz', []], ['warmup', []], ['placement', []]]) { await A('setup', id); await snap('Setup ' + id); for (const o of os) { await A('setOpt', o); await snap('Setup ' + id + ' ' + o); } await close(); }
    T.go('stats'); for (const pe of $$('[data-act="statsPeriod"]').map(e => e.dataset.arg)) { await A('statsPeriod', pe); await snap('Statistik ' + pe); }
    for (const tb of $$('[data-act="statsTab"]').map(e => e.dataset.arg)) { await A('statsTab', tb); await snap('Statistik ' + tb, 1); for (const m of $$('[data-act="statsMode"]').map(e => e.dataset.arg)) { await A('statsMode', m); await snap('Statistik ' + tb + ' ' + m); } const gd = $$('[data-act="gameDetail"]').slice(0, 14).map(e => e.dataset.arg); for (const id of gd) { await A('gameDetail', id); await snap('Spiel-Detail'); await close(); } }
    await A('avgTable'); await snap('Statistik Tabelle');
    T.go('path'); for (const c of $$('[data-act="path.chap"]').map(e => e.dataset.arg)) await A('path.chap', c, 5); await snap('path offen');
    for (const n of [3, 47, 120, 200, 260, 300]) { await A('openLevel', n); await snap('Level ' + n); await close(); } await A('lockedLevel', 299); await snap('Level gesperrt'); await close();
    T.go('settings'); for (const o of ['dblMode=co', 'dblMode=off', 'dblMode=exact', 'caller=rest']) { await A('setPref', o); await snap('settings ' + o); } if ($('[data-act="rec.open"]')) { await A('rec.open', undefined, 120); await snap('Eigene Ansagen', 1); await close(); } await A('importToggle'); await A('exportToggle'); await snap('settings Daten'); await A('importToggle'); await A('exportToggle');
    await A('resetData', undefined, 60); await snap('Zurücksetzen'); await close();
    T.go('home'); await A('setup', 'mp', 80); await A('mp.addGuest', 'Robin'); await A('mp.botSheet', -1); await snap('Bot-Sheet', 1); await A('mp.myLevel'); await snap('Bot mein Niveau'); await A('mp.preset', '60'); await A('mp.botOk'); await A('mp.more'); if ($('details.more')) $('details.more').open = true; await snap('Match-Setup', 1);
    for (const o of ['fmt=bo', 'fmt=ft', 'startMode=fix', 'startMode=rnd', 'startMode=bull']) { await A('mp.opt', o); await snap('Match-Setup ' + o); }
    await A('play.pick'); await snap('Spielauswahl', 1); const gms = $$('[data-act="mp.gm"]').map(e => e.dataset.arg); if (gms.length !== 15) throw new Error('Spielauswahl: ' + gms.length);
    for (const m of gms) { await A('play.pick'); await A('mp.gm', m); await snap('Setup-Modus ' + m, 1); if (m === 'droute') { await A('pm.opt', 'tpl=own'); await snap('Setup Route eigen'); } if (m === 'clock') { await A('pm.opt', 'v=double'); await snap('Setup Clock'); } if (m === 'konter') { await A('pm.opt', 'fmt=ft'); await snap('Setup Konter ft'); } }
    await A('play.pick'); await A('mp.gm', 'x01');
  }
  if (P.includes('free')) for (const [m, pa] of G.FREE) { T.startGame(T.freeCfg(m, pa || {})); await play('Frei ' + m, m === 'placement' ? 30 : 45, m === 'x01'); }
  if (P.includes('levels')) {
    const seen = {}; T.LEVELS.forEach((l, i) => { const k = l.type || l[0]; (seen[k] = seen[k] || []).push(i + 1); });
    const ns = [...new Set(Object.values(seen).flatMap(a => [a[0], a[a.length - 1]]).concat([10, 25, 50]))];
    for (const n of ns) { T.startGame(T.levelCfg(n)); await play('Level ' + n, 26, n === 10); }
    const bc = T.bridgeCfg && T.bridgeCfg(40); if (bc) { T.startGame(bc); await play('Brücke', 40); }
  }
  const me = { nm: 'Du', k: 'me' }, guest = { nm: 'Robin', k: 'guest' }, bot = () => { const c = T.calibrateBot(50, null); return { nm: 'Bot · Liga', k: 'bot', avg: 50, sig: c.sig, sigD: c.sigD }; };
  if (P.includes('match')) for (const [nm, pl, pa] of [['Bot', [me, bot()], { legs: 2, fmt: 'ft' }], ['Gast', [me, guest], { legs: 1, fmt: 'bo' }], ['Vier', [me, guest, { nm: 'Kim', k: 'guest' }, bot()], { legs: 1, fmt: 'ft', sets: 2 }]]) {
    T.startGame(T.cleanMatchCfg({ mode: pl.length === 2 && nm === 'Bot' ? 'bot' : 'mp', players: pl, params: { start: 301, dOut: true, dIn: false, sets: 0, first: 0, ...pa } })); await play('Match ' + nm, 90, 1);
  }
  if (P.includes('party')) {
    for (const m of T.PARTY_MODES.concat(T.VS_MODES)) { T.startGame(T.partyCfg(m, [me, guest, bot()].slice(0, Math.max(2, Math.min(3, T.pmMax(m)))), { first: 0, rounds: 5, n: 3, fmt: 'rounds', maxD: 6, visits: 10, darts: 15 })); await play('Modus ' + m, 110, 1); if (T.PM_MIN[m] === 1) { T.startGame(T.partyCfg(m, [me], { first: 0, rounds: 5, n: 3, fmt: 'rounds', maxD: 6 })); await play('Solo ' + m, 70); } }
    T.ACT['lad.go'](0); await play('Bot-Leiter', 30);
  }
  T.go('stats'); await A('statsTab', 'games'); await snap('Statistik zum Schluss', 1);
  for (const m of $$('[data-act="statsMode"]').map(e => e.dataset.arg)) { await A('statsMode', m); await snap('Statistik Schluss ' + m); }
  for (const tb of $$('[data-act="statsTab"]').map(e => e.dataset.arg)) { await A('statsTab', tb); await snap('Statistik Schluss ' + tb); for (const id of $$('[data-act="gameDetail"]').slice(0, 45).map(e => e.dataset.arg)) { await A('gameDetail', id, 5); await snap('Detail'); T.closeLayer(); await sleep(5); } }
  T.go('home'); await sleep(50); await snap('home zum Schluss'); await A('prof.open'); await close();
  return out;
};
module.exports = { TOUR, TOUR_INIT, TOUR_NAMES };

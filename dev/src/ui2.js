/* =========================================================
   SPIEL: START, SPEICHERN, WIEDERHERSTELLEN
   ========================================================= */
function replay() {
  G.st = mkState(G.cfg);
  for (const e of G.events) applyEv(G.st, e, G.cfg);
}
/* Spielstand-Snapshot. ver: Schema-Version (T16); Stände ohne ver stammen aus älteren Versionen und sind kompatibel. */
const GAME_VER = 1;
function gameSnap() {
  if (!G) return null;
  const o = { ver: GAME_VER, cfg: G.cfg, events: G.events, mode: G.ui.mode, manual: G.ui.manual, t0: G.t0 };
  // Phase B: Eingabe-Art pro Spieler (pm), offene Doppel-Abfrage (ask: noch nicht eingetragenes Event), Großanzeige
  if (Object.keys(G.ui.pm).length) o.pm = G.ui.pm;
  o.def0 = G.ui.def0;
  if (G.ui.ask) o.ask = { ev: G.ui.ask.ev, cd: G.ui.ask.cd, entry: G.ui.ask.entry || '', pm: G.ui.ask.prevMult || 'S' };
  if (G.ui.big) o.big = 1;
  if (PROF.cur !== 'main') o.pid = PROF.cur;
  return JSON.parse(JSON.stringify(o));
}
function saveGame() {
  try { localStorage.setItem(GAME_KEY, JSON.stringify(gameSnap())); }
  catch (e) { /*<pwa>*/if (acFree()) return saveGame();/*</pwa>*/ setStoreState('broken'); }
}
function clearGame() { try { localStorage.removeItem(GAME_KEY); } catch (e) { /* nichts zu tun */ } }
function newUi(mode) { return { mode: mode || S.profile.settings.defaultInput || 'visit', entry: '', mult: 'S', qpath: [], fb: null, manual: false, flash: null, err: '', pm: {}, ask: null, big: false, tf: null, def0: S.profile.settings.defaultInput === 'dart' ? 'dart' : 'visit' }; }
function startGame(cfg) {
  if (G && G.finishing) finishGame(false);                   // eben fertig gewordenes Spiel erst speichern, sonst beendet sein Timer das neue
  closeLayer();
  /*<pwa>*/cfg = frFresh(cfg);/*</pwa>*/
  G = { cfg, events: [], ui: newUi(), t0: Date.now(), finishing: null };
  replay(); saveGame();
  go('game');
}
/* Konfiguration eines gespeicherten Spiels aus vertrauenswürdigen Quellen neu aufbauen (Level-Tabelle, freeCfg) */
function cleanGameCfg(c, begun = false) {
  const r = cleanGameCfg0(c, begun);
  if (r && r.src === 'free' && isObj(c.br)) r.br = cleanBridge(c.br, r);
  return r;
}
/* Angefangenes Level aus einer Version mit anderen Schwellen: wie begonnen zu Ende spielen. Sonst würden die Eingaben auf andere
   Checkout-Zahlen, Doppel oder Dart-Limits nachgespielt. Nur geprüfte Zahlen übernehmen; passt etwas nicht, gilt die Tabelle (null). */
const LV_NUM = { visits: [1, 20], darts: [1, 200], min: [0, 180], run: [1, 20], maxVisits: [1, 40], dartsEach: [3, 30], start: [2, 1001], maxDarts: [3, 200] };
function begunLevel(c, cur) {
  const part = (x, y, type) => {
    if (!isObj(x) || !isObj(x.params) || !isObj(x.pass) || x.type !== type) return null;
    const p = { ...y.params }, X = x.params;
    if (y.params.stages) {
      if (!Array.isArray(X.stages) || X.stages.length !== y.params.stages.length) return null;
      p.stages = X.stages.map((s, i) => part(s, y.params.stages[i], y.params.stages[i].type));
      if (p.stages.some(s => !s)) return null;
    }
    for (const k in LV_NUM) if (k in p) { if (!Number.isInteger(X[k]) || X[k] < LV_NUM[k][0] || X[k] > LV_NUM[k][1]) return null; p[k] = X[k]; }
    const list = (k, ok) => { if (!(k in p)) return true; if (!Array.isArray(X[k]) || !X[k].length || X[k].length > 21 || !X[k].every(ok)) return false; p[k] = X[k].slice(); return true; };
    if (!list('starts', v => Number.isInteger(v) && !!CHECKOUTS[v]) || !list('doubles', v => ALL_DOUBLES.includes(v))) return null;
    const s = x.pass.stars, min = y.pass.op === '<=';
    if (x.pass.op !== y.pass.op || x.pass.metric !== y.pass.metric || !Array.isArray(s) || s.length !== 3 || !s.every(v => Number.isInteger(v) && v > 0) || (min ? s[0] < s[1] || s[1] < s[2] : s[0] > s[1] || s[1] > s[2])) return null;
    const txt = (v, d) => str(v, 200).replace(/[<>&]/g, '') || d;
    return { ...y, title: txt(x.title, y.title), ...(y.desc != null ? { desc: txt(x.desc, y.desc) } : {}), params: p, pass: { ...y.pass, stars: s.slice() } };
  };
  return part(c, cur, cur.type);
}
function cleanGameCfg0(c, begun) {
  if (!isObj(c)) return null;
  if (c.type === 'match') return cleanMatchCfg(c);
  if (c.type === 'party') return cleanPartyCfg(c);
  if (c.src === 'level') {
    const n = c.n;
    return Number.isInteger(n) && n >= 1 && n <= LEVEL_MAX ? (begun && begunLevel(c, levelCfg(n))) || levelCfg(n) : null;
  }
  if (c.src !== 'free' || typeof c.mode !== 'string' || !Object.prototype.hasOwnProperty.call(FREE_META, c.mode)) return null;
  const P = isObj(c.params) ? c.params : {};
  const range = (r, lo, hi) => Array.isArray(r) && r.length === 2 && r.every(Number.isInteger) && r[0] >= lo && r[1] <= hi && r[0] <= r[1] ? r : null;
  const coList = a => Array.isArray(a) && a.length >= 1 && a.length <= 20 && a.every(v => Number.isInteger(v) && CHECKOUTS[v]) ? a.slice() : null;
  switch (c.mode) {
    case 'x01': return freeCfg('x01', { start: [301, 501].includes(P.start) ? P.start : 501 });
    case 'drill': return freeCfg('drill', { target: ALL_DOUBLES.includes(P.target) ? P.target : 'D16', darts: clamp(Math.round(num(P.darts, 30)), 1, 200) });
    case 'score100': return freeCfg('score100', { target: P.target === '19' ? '19' : '20', visits: clamp(Math.round(num(P.visits, 33)), 1, 100) });
    case 'random': case 'quiz': {
      const r = range(P.range, 2, 170), list = coList(c.mode === 'random' ? P.starts : P.nums);
      if (!r || !list) return null;
      const cfg = freeCfg(c.mode, { range: r });
      cfg.params[c.mode === 'random' ? 'starts' : 'nums'] = list;
      return cfg;
    }
    case 'tech': return lessonOf(P.k) ? freeCfg('tech', { k: P.k }) : null;
    case 'placement': return freeCfg('placement', Array.isArray(P.stages) && P.stages.length === 2 ? { legacy: true } : { target: P.target });
    default: return freeCfg(c.mode);
  }
}
let restoreFailed = false;
function restoreGame(snap) {
  if (!isObj(snap) || !Array.isArray(snap.events)) { restoreFailed = snap != null; return false; }
  if (snap.ver != null && snap.ver !== GAME_VER) { restoreFailed = true; return false; }
  const cfg = cleanGameCfg(snap.cfg, snap.events.length > 0);
  if (!cfg || !TYPES[cfg.type]) { restoreFailed = true; return false; }
  try {
    G = { cfg, events: cleanEvents(snap.events), ui: newUi(snap.mode === 'dart' || snap.mode === 'visit' ? snap.mode : null), t0: num(snap.t0, Date.now()), finishing: null };
    G.ui.manual = !!snap.manual;
    const okMode = m => m === 'dart' || m === 'visit';
    if (okMode(snap.def0)) G.ui.def0 = snap.def0;
    if (isObj(snap.pm)) { for (const k in snap.pm) if (/^(s|[0-7])$/.test(k) && okMode(snap.pm[k])) G.ui.pm[k] = snap.pm[k]; }
    else if (snap.manual && okMode(snap.mode)) {
      // Stand aus Phase A: eine manuelle Wahl galt für alle Spieler
      if (cfg.type === 'match') cfg.players.forEach((p, i) => { G.ui.pm[i] = snap.mode; }); else G.ui.pm.s = snap.mode;
    }
    G.ui.big = !!snap.big;
    replay();
    if (isObj(snap.ask)) restoreAsk(snap.ask);
    if (cfg.mode === 'tech') schStack(cfg.params.k);
    return true;
  } catch (e) { G = null; restoreFailed = true; return false; }
}

/* =========================================================
   SPIEL-SCREEN
   ========================================================= */
function inputOf(ac, as) {
  const i = ac.params.input;
  if (ac.type === 'quiz') return 'quiz';
  if (i === 'visit') return curMode(ac, as) === 'dart' ? 'dart' : 'visit';
  if (i === 'hits_per_round' || ac.type === 'bobs27') return 'hpr';
  return i || 'visit';
}
function eyebrowOf(c) {
  if (c.src === 'level') return c.boss ? t('lvl.eb.boss', { n: c.n }) : t('lvl.eb', { a: c.n, b: isMaster(c.n) ? t('master.name') : t('lvl.chapter', { n: chapterOf(c.n) + 1 }) });
  if (c.br) return t('br.eyebrow', { n: c.br.n, goal: bridgeGoal(c) });
  if (c.mode === 'x01') return t('g.x01.eb', { start: c.params.start, a: todayLegs() + 1 });
  if (c.mode === 'tech') return t('sch.title');
  return t('train.title');
}
function todayLegs() {
  const t = dayKey();
  return S.sessions.filter(s => s.mode === 'x01' && dayKey(s.ts) === t).length;
}
/* Eingabe-Art des aktiven Spielers (UX-10): manuell gewählt (pro Spieler) > Finish-Automatik > Standard */
const modeKey = () => (isMatch() || isParty() ? String(G.st.cur) : 's');
function finishAuto(ac, as) {
  return ac.type === 'leg' && ac.params.input === 'visit' && ac.params.doubleOut !== false && as.opened !== false && as.rem <= 40 && !as.checked;
}
function curMode(ac, as) {
  const man = G.ui.pm[modeKey()];
  if (man) return man;
  // ohne eigene Wahl gilt der Standard vom Spielstart (wird mit dem Spielstand gesichert)
  const def = G.ui.def0 === 'dart' ? 'dart' : 'visit';
  if (def === 'visit' && S.profile.settings.autoDart !== false && as && finishAuto(ac, as)) return 'dart';
  return def;
}
/* Beim ersten automatischen Wechsel ins Finish einmal erklären (mit „Immer Summe“) */
function autoDartHint(ac, as) {
  if (S.profile.hintAutoDart || G.ui.pm[modeKey()] || G.ui.def0 === 'dart' || S.profile.settings.autoDart === false || !finishAuto(ac, as)) return;
  if (isMatch() && G.cfg.players[G.st.cur].k === 'bot') return;
  S.profile.hintAutoDart = Date.now(); commit();
  setTimeout(() => toast(esc(t('auto.hint')), { label: t('auto.always'), fn: () => { S.profile.settings.autoDart = false; commit(); if (G) render(); } }, 6000), 0);
}
function viewGame() {
  if (G.cfg.type === 'match') return viewMatch();
  if (G.cfg.type === 'party') return viewParty();
  const c = G.cfg, a = active(G.st, c), ac = a.c, as = a.st;
  const kind = inputOf(ac, as);
  G.ui.mode = kind === 'dart' ? 'dart' : kind === 'visit' ? 'visit' : G.ui.mode;
  autoDartHint(ac, as);
  if (G.ui.big && (ac.type === 'leg' || ac.type === 'checkout')) return bigView(c, a);
  const title = c.src === 'level' && !c.boss ? TYPE_NAMES[c.ltype] : loc(c.title);
  const mic = DICT ? `<button class="icon-btn mic-btn ${dictOn ? 'on' : ''}" data-act="g.mic" aria-label="${t('g.mic')}" aria-pressed="${dictOn}">${icon('mic')}</button>` : '';
  let zone = '';
  if (ac.type === 'leg') zone = zoneX01(as, ac, c, kind);
  else if (ac.type === 'checkout') zone = zoneCheckout(as, ac, kind);
  else if (ac.type === 'quiz') zone = zoneQuiz(as, ac);
  else if (ac.type === 'bobs27') zone = zoneBobs(as, ac);
  else if (['target_hits', 'doubles_atc', 'double_hits'].includes(ac.type)) zone = zoneTarget(as, ac);
  else zone = zoneVisit(as, ac, kind);
  const showTask = !(c.mode === 'x01');
  const html = `
  <header class="topbar ${modeCls(cfgMode(c))}">
    <button class="icon-btn" data-act="g.close" aria-label="${t('g.quit')}">${icon('close')}</button>
    <div class="title"><span class="eyebrow ${c.boss ? 'boss' : ''}">${esc(eyebrowOf(c))}</span><h1>${esc(title)}</h1></div>
    ${mic}
  </header>
  ${showTask ? taskCard(c, a) : ''}
  ${zone}
  ${deckHtml(kind, ac, as)}`;
  G.ui.flash = null;
  return html;
}
AFTER.game = () => {
  coachTour();
  if (isParty()) { pAfter(); return; }
  if (isMatch()) { mpAfter(); const t = $('.flashable'); if (t) { t.classList.remove('pop'); void t.offsetWidth; t.classList.add('pop'); } return; }
  const mb = $('#mini-board');
  if (mb && G) {
    const { c: ac, st: as } = active(G.st, G.cfg);
    drawBoard(mb, { highlight: boardTarget(ac, as), numbers: true });
  }
  const t = $('.flashable');
  if (t) { t.classList.remove('pop'); void t.offsetWidth; t.classList.add('pop'); }
  fitVlist();
};
/* Aufnahmeliste (501): Höhe auf ganze Zeilen kürzen, damit oben keine halb abgeschnittene Zeile steht */
function fitVlist() {
  const vl = $('.x01 .vlist');
  if (!vl || !vl.firstElementChild) return;
  vl.style.flex = ''; vl.style.height = ''; vl.style.marginTop = '';
  const gap = parseFloat(getComputedStyle(vl).rowGap) || 0, h = vl.getBoundingClientRect().height;   // exakt (Bruchteil-Pixel)
  // column-reverse: erstes Kind steht unten; Zeilen sind unterschiedlich hoch (.last mit Rahmen) → von unten aufsummieren
  let used = 0;
  for (const c of vl.children) { const ch = c.getBoundingClientRect().height, nx = used + (used ? gap : 0) + ch; if (nx > h + 0.01) break; used = nx; }
  vl.style.flex = 'none'; vl.style.marginTop = 'auto';
  vl.style.height = used + 'px';
}
function boardTarget(ac, as) {
  if (ac.type === 'doubles_atc') { const t = ac.params.sequence[Math.min(as.prog, ac.params.sequence.length - 1)]; return t === 'BULL' ? ['OB', 'BULL'] : [t]; }
  if (ac.type === 'double_hits') return ac.params.target === 'BULL' ? ['BULL'] : [ac.params.target];
  if (ac.type === 'bobs27') { const t = ac.params.doubles[Math.min(as.r, ac.params.doubles.length - 1)]; return t === 'BULL' ? ['BULL'] : [t]; }
  const t = ac.params.target;
  if (t === 'BULL') return ['OB', 'BULL'];
  if (/^[DT]/.test(t)) return [t];
  return ['S' + t, 'D' + t, 'T' + t];
}
function turnsHtml(cells, dense) { return `<div class="turns ${dense || cells.length > 14 ? 'dense' : ''}" aria-hidden="true">${cells.map(x => `<i class="${x}"></i>`).join('')}</div>`; }
function perVisitCells(arr, total, okFn) {
  const cells = [];
  const vis = Math.ceil(total / 3);
  for (let i = 0; i < vis; i++) {
    const chunk = arr.slice(i * 3, i * 3 + 3);
    if (chunk.length === 3 || (chunk.length && i * 3 + chunk.length >= total)) cells.push(okFn(chunk) ? 'ok' : 'bad');
    else if (i === Math.floor(arr.length / 3)) cells.push('now');
    else cells.push('');
  }
  return cells;
}
function taskCard(c, a) {
  const ac = a.c, as = a.st, p = ac.params, pass = ac.pass, s1 = pass ? pass.stars[0] : null;
  let txt = '', gl = '', gv = '', cells = [], ml = '', mr = '', bar = '';
  const lpv = c.src === 'level' ? lp(c.n) : null;
  const bestR = lpv && lpv.best != null && !c.boss ? t('task.best', { n: esc(metricLabel(c.pass, lpv.best)) }) : '';
  switch (ac.type) {
    case 'score_total': {
      const cur = sum(as.visits);
      txt = t('task.score', { s1, a: p.visits * 3 });
      gl = t('w.points'); gv = `${cur}<small> / ${s1}</small>`;
      for (let i = 0; i < p.visits; i++) cells.push(i < as.visits.length ? (as.visits[i] >= s1 / p.visits ? 'ok' : 'bad') : i === as.visits.length ? 'now' : '');
      ml = t('task.visitOf', { a: Math.min(as.visits.length + 1, p.visits), visits: p.visits }); mr = bestR || t('task.left', { n: Math.max(0, s1 - cur) });
      if (pass && pass.stars.length === 3) bar = ptsBar(cur, pass.stars);
      break;
    }
    case 'score_streak': {
      const r = runs(as.visits, p.min);
      txt = t('task.streak', { run: p.run, min: p.min });
      gl = t('w.target'); gv = `≥ ${p.min}`;
      for (let i = 0; i < p.maxVisits; i++) cells.push(i < as.visits.length ? (as.visits[i] >= p.min ? 'ok' : 'bad') : i === as.visits.length ? 'now' : '');
      ml = t('task.run', { cur: r.cur, run: p.run, a: r.best > r.cur ? ` ${t('task.run.best', { n: r.best })}` : '' }); mr = t('task.visitsLeft', { n: p.maxVisits - as.visits.length });
      break;
    }
    case 'konstanz_count': {
      const cnt = as.visits.filter(s => s >= p.min).length;
      txt = t('task.konst', { s1, visits: p.visits, min: p.min });
      gl = t('w.hits'); gv = `${cnt}<small> / ${s1}</small>`;
      for (let i = 0; i < p.visits; i++) cells.push(i < as.visits.length ? (as.visits[i] >= p.min ? 'ok' : 'bad') : i === as.visits.length ? 'now' : '');
      ml = t('task.visitOf', { a: Math.min(as.visits.length + 1, p.visits), visits: p.visits }); mr = t('task.min', { n: p.min });
      break;
    }
    case 'score100': {
      const avg = as.visits.length ? sum(as.visits) / as.visits.length : null;
      txt = t('task.s100', { visits: p.visits, target: p.target });
      gl = t('u.o'); gv = fmt(avg);
      for (let i = 0; i < p.visits; i++) cells.push(i < as.visits.length ? (as.visits[i] >= 26 ? 'ok' : 'bad') : i === as.visits.length ? 'now' : '');
      ml = t('task.visitOf', { a: Math.min(as.visits.length + 1, p.visits), visits: p.visits });
      mr = `60+ <b>${as.visits.filter(s => s >= 60).length}</b> · &lt;26 <b>${as.visits.filter(s => s < 26).length}</b>`;
      break;
    }
    case 'target_hits': {
      const m = metricOf(as, ac), tl = p.target === 'BULL' ? 'Bull' : p.target;
      if (c.mode === 'tech') txt = t('task.at', { darts: p.darts, a: p.target[0] === 'D' ? p.target : onTarget(p.target) }) + ' ' + esc(t('sch.' + c.params.k + '.c'));
      else if (p.scoring === 'hits') txt = t(s1 != null ? 'task.hits.min' : 'task.hits', { s1, tl, darts: p.darts });
      else txt = s1 != null ? t('task.marks', { s1, darts: p.darts, a: onTarget(p.target) }) : t('task.at', { darts: p.darts, a: onTarget(p.target) });
      gl = p.scoring === 'hits' || c.mode === 'tech' ? t('w.hits') : t('w.marks'); gv = c.mode === 'tech' ? String(as.throws.filter(v => markVal(v, p) > 0).length) : s1 != null ? `${m}<small> / ${s1}</small>` : `${m}`;
      cells = perVisitCells(as.throws, p.darts, ch => ch.some(v => markVal(v, p) > 0));
      ml = t('task.dartOf', { a: Math.min(as.throws.length + 1, p.darts), darts: p.darts }); mr = bestR;
      break;
    }
    case 'doubles_atc': {
      const seq = p.sequence, cur = seq[Math.min(as.prog, seq.length - 1)];
      if (c.free) {
        txt = t('task.atc.free');
        gl = t('w.dbl'); gv = `${as.prog}<small> / ${seq.length}</small>`;
        cells = seq.map((_, i) => i < as.prog ? 'ok' : i === as.prog ? 'now' : '');
        ml = t('task.darts', { n: as.n }); mr = t('task.target', { n: cur === 'BULL' ? 'Bull' : cur });
      } else {
        txt = t('task.atc', { s1, darts: p.darts });
        gl = t('w.dbl'); gv = `${as.prog}<small> / ${s1}</small>`;
        cells = perVisitCells(as.throws, p.darts, ch => ch.some(Boolean));
        ml = t('task.dartOf', { a: Math.min(as.n + 1, p.darts), darts: p.darts }); mr = t('task.target', { n: cur === 'BULL' ? 'Bull' : cur });
      }
      break;
    }
    case 'double_hits': {
      const h = sum(as.throws);
      txt = s1 != null && !c.free ? t('task.dbl', { s1, target: p.target, darts: p.darts }) : t('task.dbl.free', { darts: p.darts, target: p.target });
      gl = t('w.hits'); gv = s1 != null && !c.free ? `${h}<small> / ${s1}</small>` : `${h}`;
      cells = perVisitCells(as.throws, p.darts, ch => ch.some(Boolean));
      ml = t('task.dartOf', { a: Math.min(as.throws.length + 1, p.darts), darts: p.darts });
      mr = as.throws.length ? t('task.rate', { n: fmt(h / as.throws.length * 100, 0) }) : bestR;
      break;
    }
    case 'checkout': {
      const okN = as.res.filter(r => r.ok).length;
      if (p.ladder) {
        txt = t('task.ladder', { rounds: p.rounds, dartsEach: p.dartsEach });
        gl = t('w.target'); gv = `${as.starts[Math.min(as.i, as.starts.length - 1)]}`;
        for (let i = 0; i < p.rounds; i++) cells.push(i < as.res.length ? (as.res[i].ok ? 'ok' : 'bad') : i === as.res.length ? 'now' : '');
        ml = t('task.roundOf', { a: Math.min(as.i + 1, p.rounds), rounds: p.rounds });
      } else {
        txt = c.src === 'level' || c.boss ? t('task.co', { a: p.starts.join(', '), dartsEach: p.dartsEach }) : t('task.random', { length: p.starts.length, a: p.range[0], b: p.range[1], dartsEach: p.dartsEach });
        gl = t('w.checked'); gv = `${okN}<small> / ${s1 != null && !c.free ? s1 : p.starts.length}</small>`;
        for (let i = 0; i < p.starts.length; i++) cells.push(i < as.res.length ? (as.res[i].ok ? 'ok' : 'bad') : i === as.res.length ? 'now' : '');
        ml = t('task.numOf', { a: Math.min(as.i + 1, p.starts.length), length: p.starts.length });
      }
      mr = t('task.dartsUsed', { used: as.used, dartsEach: p.dartsEach });
      break;
    }
    case 'leg': {
      if (p.maxDarts > 0) {
        txt = t('task.leg', { start: p.start, maxDarts: p.maxDarts });
        gl = t('w.darts'); gv = `${as.darts}<small> / ${p.maxDarts}</small>`;
        const nv = Math.ceil(p.maxDarts / 3);
        for (let i = 0; i < nv; i++) cells.push(i < as.visits.length ? (as.visits[i].b ? 'bad' : 'ok') : i === as.visits.length ? 'now' : '');
        ml = t('task.visit', { n: as.visits.length + 1 }); mr = t('task.dartsLeft', { n: Math.max(0, p.maxDarts - as.darts) });
      } else {
        txt = t('task.leg.free', { n: p.start });
        gl = t('u.o'); gv = as.darts ? fmt((p.start - as.rem) / as.darts * 3) : '–';
        ml = t('task.darts', { n: as.darts }); mr = '';
      }
      break;
    }
    case 'bobs27': {
      const L = p.doubles.length, d = p.doubles[Math.min(as.r, L - 1)];
      txt = t('task.bobs', { n: pass ? ` ${t('task.bobs.goal', { n: critText(pass, 0) })}` : '' });
      gl = t('w.score'); gv = `${as.score}`;
      for (let i = 0; i < L; i++) cells.push(i < as.hist.length ? (as.hist[i] > 0 ? 'ok' : 'bad') : i === as.hist.length ? 'now' : '');
      ml = t('task.roundOf2', { a: Math.min(as.r + 1, L), b: L }); mr = t('task.cur', { n: d === 'BULL' ? 'Bull' : d });
      break;
    }
    case 'quiz': {
      const okN = as.answers.filter(x => x.ok).length;
      txt = t('task.quiz');
      gl = t('w.correct'); gv = `${okN}<small> / ${as.answers.length}</small>`;
      cells = p.nums.map((_, i) => i < as.answers.length ? (as.answers[i].ok ? 'ok' : 'bad') : i === as.answers.length ? 'now' : '');
      ml = t('task.qOf', { a: Math.min(as.answers.length + 1, p.nums.length), length: p.nums.length });
      mr = t('task.pro', { n: as.answers.filter(x => x.pro).length });
      break;
    }
  }
  let stageLine = '';
  if (c.type === 'multi') {
    const n = c.params.stages.length;
    stageLine = `<div class="turns-meta" style="margin:0 0 8px"><span>${t('task.stage', { a: c.boss ? t('w.stage') : t('w.step'), b: a.stage + 1, c: n, d: esc(loc(ac.title)) })}</span><span>${G.st.stg.map(s => s.stars == null ? icon('check') : '★'.repeat(s.stars)).join(' ')}</span></div>`;
  }
  return `<section class="task">${stageLine}
    <div class="row"><p>${txt}</p><div class="goal"><span class="eyebrow">${gl}</span><span class="num">${gv}</span></div></div>
    ${bar}${cells.length ? turnsHtml(cells) : ''}
    <div class="turns-meta"><span>${ml}</span><span>${mr}</span></div>
  </section>`;
}
/* Punkte-Balken mit Stern-Marken (UX-18) */
function ptsBar(cur, stars) {
  const max = Math.max(1, Math.round(stars[2] * 1.12)), pc = v => Math.min(100, v / max * 100).toFixed(1);
  return `<div class="pts-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${stars[2]}" aria-valuenow="${cur}" aria-label="${esc(t('ux18.bar', { cur, a: stars[0], b: stars[1], c: stars[2] }))}">
    <i class="fill" style="width:${pc(cur)}%"></i>${stars.map((v, k) => `<span class="mark ${cur >= v ? 'hit' : ''}" style="left:${pc(v)}%">${starSvg(cur >= v)}<small class="num">${v}</small></span>`).join('')}</div>`;
}
function visitThreshold(ac) {
  switch (ac.type) {
    case 'score_streak': case 'konstanz_count': return ac.params.min;
    case 'score_total': return ac.pass ? ac.pass.stars[0] / ac.params.visits : null;
    case 'score100': return 26;
  }
  return null;
}
function slotsHtml(pend, last) {
  let h = `<div class="darts" aria-label="${t('g.darts.aria')}">`;
  for (let i = 0; i < 3; i++) {
    const t = pend[i];
    if (t) h += segHtml(t);
    else h += `<div class="dart-slot empty ${i === pend.length ? 'active' : ''}">–</div>`;
  }
  return h + '</div>';
}
function entryHtml(small) {
  const e = G.ui.entry;
  return `<div class="entry ${G.ui.err ? 'shake' : ''}" ${small ? 'style="gap:6px"' : ''} aria-live="polite"><span class="num ${e ? '' : 'ph'}" ${small ? 'style="font-size:56px"' : ''}>${e || '0'}</span><span class="caret" ${small ? 'style="height:40px"' : ''}></span></div>`;
}
function zoneVisit(as, ac, kind) {
  const thr = visitThreshold(ac);
  const fl = G.ui.flash ? 'flash-' + G.ui.flash : '';
  if (kind === 'visit') {
    const prev = as.visits.slice(-3);
    const tally = prev.map(s => {
      const cls = thr == null ? 'neutral' : s >= thr ? 'ok' : 'bad';
      return `<li class="${cls}"><span class="num">${s}</span>${icon(cls === 'bad' ? 'close' : 'check')}</li>`;
    }).join('') + `<li class="now"><span class="num">${G.ui.entry || '–'}</span><span class="lbl">${esc(t('co.now'))}</span></li>`;
    return `<div class="visit sumv ${G.ui.err ? 'err' : ''}">${entryHtml()}<ol class="tally" aria-label="${t('g.visits.aria')}">${tally}</ol>
      ${G.ui.err ? `<div class="hint bad">${esc(G.ui.err)}</div>` : `<div class="hint">${icon('info')}${t('g.hint.sum')}</div>`}</div>`;
  }
  const pend = as.pend;
  let total = sum(pend.map(segVal)), dim = false, lastNote = '';
  if (!pend.length && as.last) { total = as.last.s; dim = true; lastNote = t('g.lastVisit', { n: as.last.s }); }
  return `<div class="visit"><div class="total num flashable ${dim ? 'dim' : ''} ${fl}">${total}<small>${t('g.pts')}</small></div>
    ${slotsHtml(pend)}
    <div class="hint">${icon('info')}${t('g.hint.hold', { n: lastNote ? esc(lastNote) + ' · ' : '' })}</div></div>`;
}
/* Großanzeige (UX-09): nur Rest + Checkout-Weg in 40-px-Chips, Tastatur fährt ein; ein Tipp irgendwo holt sie zurück.
   Der Profi-Weg behält die Markierung „jetzt“/„nächste Aufnahme“. */
function bigView(c, a) {
  const as = a.st, ac = a.c;
  const sug = ac.type === 'checkout' || S.profile.settings.checkoutHint ? suggestion(as.rem, 3 - as.vd) : null;
  return bigHtml({ title: c.src === 'level' && !c.boss ? TYPE_NAMES[c.ltype] : loc(c.title), eyebrow: eyebrowOf(c), rem: as.rem, sug });
}
function bigHtml(o) {
  const sug = o.sug;
  let co = '', aria = t('big.rest', { n: o.rem });
  if (sug && sug.route) {
    co = `<span class="co-chips bv-co">${routeChips(sug.route, sug.now, true)}</span>${sug.alt ? `<span class="co-alt bv-alt"><span>${esc(t('co.or'))}</span>${routeChips(sug.alt, sug.now)}</span>` : ''}`;
    aria += '. ' + coAria(sug.route, sug.now);
  } else if (sug && sug.note) co = `<span class="co-chips bv-co"><span class="note">${esc(sug.note)}</span></span>`;
  return `
  <header class="topbar">
    <button class="icon-btn" data-act="g.close" aria-label="${isMatch() ? t('g.quitMatch') : t('g.quit')}">${icon('close')}</button>
    <div class="title"><span class="eyebrow">${esc(o.eyebrow)}</span><h1>${esc(o.title)}</h1></div>
  </header>
  <button class="bigview" data-act="g.big" aria-label="${esc(aria + '. ' + t('big.close'))}">
    ${o.name ? `<span class="bv-name"><span class="eyebrow">${esc(t('big.throws'))}</span><b>${esc(o.name)}</b></span>` : ''}
    <span class="bv-rest num">${o.rem}</span>
    ${co}
    ${o.opp ? `<span class="bv-opp"><span>${esc(pn(o.opp))}</span><b class="num">${o.opp.rem}</b></span>` : ''}
    <span class="bv-hint">${icon('info')}${esc(t('big.hint'))}</span>
  </button>`;
}
/* Rest als Knopf: ein Tipp schaltet die Großanzeige (UX-09) */
function restBtn(v, cls, who) {
  return `<button class="rest num flashable ${cls}" data-act="g.big" aria-label="${esc(t(who ? 'big.restOf' : 'big.rest', { n: v, name: who || '' }))}">${v}</button>`;
}
/* Gerade geworfener Wert groß einblenden (UX-08): „−100“ fliegt in den Rest. Läuft beim Neuzeichnen weiter (negativer Versatz). */
const TF_MS = 1400;
const tfEl = pi => { const f = G.ui.tf; if (!f || f.pi !== pi) return -1; const el = performance.now() - f.t; return el < TF_MS ? Math.round(el) : -1; };
const tfAttr = pi => { const el = tfEl(pi); return el < 0 ? '' : ` tf" style="--tfd:-${el}ms`; };
function tflashHtml(pi) {
  const el = tfEl(pi), f = G.ui.tf;
  if (el < 0) return '';
  return `<div class="tflash ${f.cls}" style="animation-delay:-${el}ms" aria-hidden="true">${esc(f.txt)}</div>`;
}
function zoneX01(as, ac, c, kind) {
  const p = ac.params, compact = c.mode !== 'x01';
  const dartsLeft = 3 - as.vd;
  const sug = S.profile.settings.checkoutHint ? suggestion(as.rem, dartsLeft) : null;
  const pts = p.start - (as.vd ? as.vStart : as.rem);
  const avg = as.darts - as.vd > 0 ? pts / (as.darts - as.vd) * 3 : null;
  const hi = as.visits.reduce((m, v) => Math.max(m, v.s), 0);
  const list = as.visits.map((v, i) => `<div class="${i === as.visits.length - 1 ? 'last' : ''}"><span>#${i + 1} · <b class="${v.b ? 'b' : v.co ? 'c' : ''}">${v.b ? t('w.bust') : v.s}</b>${v.g ? ' · ' + esc(v.g.map(t => t === 'BULL' ? 'Bull' : t === 'MISS' ? '0' : t[0] === 'S' ? t.slice(1) : t).join(' ')) : ''}</span><span>${t('g.rest', { n: v.b ? v.pre : v.co ? 0 : v.pre - v.s })}</span></div>`).reverse().join('');
  const mid = kind === 'visit' ? entryHtml(true) : slotsHtml(as.cur);
  return `<div class="x01 ${compact ? 'compact' : ''} ${kind === 'dart' ? 'dart' : ''}">
    <div class="rest-wrap${tfAttr(0)}">${restBtn(as.rem, G.ui.flash ? 'flash-' + G.ui.flash : '')}${tflashHtml(0)}</div>
    ${coHtml(sug)}
    ${mid}
    ${G.ui.err ? `<div class="hint bad">${esc(G.ui.err)}</div>` : ''}
    ${compact ? '' : `<div class="live"><div><b>${fmt(avg)}</b><span class="eyebrow">${t('g.avg3')}</span></div><div><b>${as.darts}</b><span class="eyebrow">${t('w.darts')}</span></div><div><b>${hi || '–'}</b><span class="eyebrow">${t('g.high')}</span></div></div>`}
    <div class="vlist" aria-label="${t('w.visits')}">${list}</div>
  </div>`;
}
function zoneCheckout(as, ac, kind) {
  const dartsLeft = 3 - as.vd;
  const sug = suggestion(as.rem, dartsLeft);
  const last = !as.vd && as.last ? `<div class="hint ${as.last.b ? 'bad' : ''}">${icon('info')}${as.last.b ? t('g.bustBack', { n: as.rem }) : as.last.co ? t('g.checked') : `${t('g.lastVisit2')} ` + esc(as.last.g.join(' '))}</div>` : `<div class="hint">${icon('info')}${t('g.hint.bust')}</div>`;
  return `<div class="x01 compact">
    <span class="eyebrow" style="margin-top:6px">${t('g.remaining')}</span>
    ${restBtn(as.rem, '')}
    ${coHtml(sug)}
    ${slotsHtml(as.cur)}
    ${last}
  </div>`;
}
function zoneQuiz(as, ac) {
  const n = ac.params.nums[Math.min(as.answers.length, ac.params.nums.length - 1)];
  const fb = G.ui.fb;
  if (fb) {
    const rec = CHECKOUTS[fb.n];
    return `<div class="visit"><span class="eyebrow">${t('w.number')}</span><div class="total num">${fb.n}</div>
      <div class="darts">${[0, 1, 2].map(i => fb.path[i] ? segHtml(fb.path[i]) : '').join('')}</div>
      <div class="quiz-fb ${fb.ok ? 'ok' : 'bad'}"><b>${fb.ok ? (fb.pro ? t('quiz.pro') : t('w.correct')) : t('quiz.wrong')}</b>
      <span class="muted">${fb.ok ? (fb.pro ? t('quiz.std') : esc(fb.note || t('quiz.valid'))) : t('quiz.sum', { total: fb.total, a: fb.path.length && !isDbl(fb.path[fb.path.length - 1]) ? t('quiz.dbl') : '' })}</span>
      <span class="co-chips">${rec && !fb.pro ? `<span class="note">${t('quiz.stdIs')}</span>${routeChips(rec.split(' '))}` : ''}</span></div></div>`;
  }
  return `<div class="visit"><span class="eyebrow">${t('quiz.check')}</span><div class="total num flashable">${n}</div>
    ${slotsHtml(G.ui.qpath)}
    <div class="hint">${icon('info')}${t('quiz.left', { n: n - sum(G.ui.qpath.map(segVal)) })}</div></div>`;
}
function zoneTarget(as, ac) {
  const p = ac.params;
  let big = '', throws = [];
  if (ac.type === 'doubles_atc') { const t = p.sequence[Math.min(as.prog, p.sequence.length - 1)]; big = t; throws = as.throws.map(h => h ? 'y' : ''); }
  else if (ac.type === 'double_hits') { big = p.target; throws = as.throws.map(h => h ? 'y' : ''); }
  else { big = p.target; throws = as.throws.map(v => markVal(v, p) > 0 ? (v === 'T' ? 't' : 'y') : ''); }
  const bigHtml = big === 'BULL' ? 'Bull' : /^[DT]/.test(big) ? `<span class="mult ${big[0].toLowerCase()}">${big[0]}</span>${big.slice(1)}` : big;
  const lab = ac.type === 'target_hits' ? as.throws : (ac.type === 'doubles_atc' ? as.throws : as.throws);
  const chips = lab.slice(-12).map((v, i, arr) => {
    const cls = throws[throws.length - arr.length + i];
    const txt = typeof v === 'number' ? (v ? t('w.hit') : '–') : (v === 'MISS' ? '–' : v === 'HIT' ? t('w.hit') : v);
    return `<span class="${cls}">${esc(txt)}</span>`;
  }).join('');
  return `<div class="visit"><div class="target-zone"><svg class="mini-board" id="mini-board" aria-hidden="true"></svg>
    <div class="tz-info"><span class="eyebrow">${t('w.target')}</span><div class="tz-big num flashable">${bigHtml}</div></div></div>
    <div class="last-throws" aria-label="${t('g.throws.aria')}">${chips}</div></div>`;
}
function zoneBobs(as, ac) {
  const d = ac.params.doubles[Math.min(as.r, ac.params.doubles.length - 1)];
  return `<div class="visit"><div class="target-zone"><svg class="mini-board" id="mini-board" aria-hidden="true"></svg>
    <div class="tz-info"><span class="eyebrow">${t('w.score')}</span><div class="tz-big num flashable ${G.ui.flash ? 'flash-' + G.ui.flash : ''}">${as.score}</div>
    <span class="muted">${t('g.bobs.val', { a: d === 'BULL' ? 'Bull' : d, b: dblValue(d) })}</span></div></div>
    <div class="hint">${icon('info')}${t('g.hint.bobs')}</div></div>`;
}

/* Eingabe-Deck */
function favNums(ac, as) {
  if (['score_total', 'score_streak', 'konstanz_count'].includes(ac.type)) return [5, 20, 1];
  if (ac.type === 'score100') { const i = NUM_ORDER.indexOf(+ac.params.target); return [NUM_ORDER[(i + 19) % 20], +ac.params.target, NUM_ORDER[(i + 1) % 20]]; }
  if (ac.type === 'leg' || ac.type === 'checkout') {
    if (as.rem > 170) return [5, 20, 1];
    if (ac.params.doubleOut === false) return [20, 19];   // Straight-Out (Match ohne Double-Out): keine Doppel-Wege
    const s = suggestion(as.rem, 3 - as.vd);
    return s.route ? s.route.slice(0, s.now).map(segNum).filter(Boolean) : [20, 19];
  }
  return [];
}
/* Schnelltasten (UX-14): die häufigsten eigenen Aufnahmen der letzten 30 Tage, Start-Set nach Spielstärke.
   Im Finish (Rest ≤ 170, checkbar): „Rest checken“ + Setup-Werte des Profi-Wegs, aufgefüllt mit den eigenen Werten. */
const CHIP_SETS = { low: [5, 9, 12, 15, 20, 26, 30, 40, 45, 60], mid: [20, 26, 30, 40, 41, 45, 60, 81, 85, 100], high: SUM_CHIPS };
function startChips() {
  const all = periodSm(null), pl = S.profile.placement;
  const avg = all.pd >= 90 ? avgOf(all) : pl ? pl.avg : null;
  return avg == null || avg >= 55 ? CHIP_SETS.high : avg >= 35 ? CHIP_SETS.mid : CHIP_SETS.low;
}
function personalChips(n) { return memoGet('chipsS' + n, () => personalRank(n).slice().sort((a, b) => a - b)); }
/* Eigene Werte nach Häufigkeit (bei zu wenig Daten: Start-Set), unsortiert */
function personalRank(n) {
  return memoGet('chips' + n, () => {
    const since = Date.now() - 30 * 864e5, cnt = {};
    let tot = 0;
    for (const s of S.sessions) {
      if (s.ts < since) continue;
      for (const v of s.v || []) { if (v.d !== 3 || v.b || (v.r != null && v.r <= 170)) continue; cnt[v.s] = (cnt[v.s] || 0) + 1; tot++; }
    }
    const base = n === 9 ? startChips().filter(v => v !== 40) : startChips();   // 9 Plätze (x01, daneben Bust): ohne die 40
    let list = [];
    if (tot >= 30) list = Object.keys(cnt).map(Number).sort((a, b) => cnt[b] - cnt[a] || b - a).slice(0, n);
    for (const v of base) { if (list.length >= n) break; if (!list.includes(v)) list.push(v); }
    return list.slice(0, n);
  });
}
function finishChips(rem, n) {
  const out = [{ v: rem, cls: 'co', sub: t('chip.check') }], seen = new Set([rem]);
  const leave = l => l === 50 ? 'Bull' : l <= 40 && l % 2 === 0 ? 'D' + l / 2 : String(l);
  const add = (v, cls) => {
    if (out.length >= n || seen.has(v) || v < 0 || v > 180 || v > rem - 2 || IMPOSSIBLE_VISITS.includes(v)) return;
    seen.add(v); out.push({ v, cls, sub: cls === 'setup' ? leave(rem - v) : '' });
  };
  const r = coRoute(rem);
  if (r && r.length > 1) { let acc = 0; for (let i = 0; i < r.length - 1; i++) { acc += segVal(r[i]); add(acc, 'setup'); } }
  for (const d of [40, 32, 16]) add(rem - d, 'setup');
  const fill = [];
  for (const v of personalRank(n)) { const k = out.length; add(v, ''); if (out.length > k) fill.push(out.pop()); }
  fill.slice(0, n - out.length).sort((a, b) => a.v - b.v).forEach(c => out.push(c));
  // kleiner Rest: weitere Setup-Werte (jedes Doppel), damit die Leiste voll bleibt
  for (let d = 40; d >= 2 && out.length < n; d -= 2) add(rem - d, 'setup');
  return out;
}
function quickChips(ac, as, n) {
  if (ac.type === 'leg' && ac.params.doubleOut !== false && as.opened !== false && as.rem <= 170 && CHECKOUTS[as.rem]) return finishChips(as.rem, n);
  return personalChips(n).map(v => ({ v, cls: '', sub: '' }));
}
/* Text der zuletzt eingetragenen eigenen Eingabe (für die Undo-Taste und den Wiederherstellen-Toast) */
function evLabel(ev) {
  if (!ev) return '';
  if (ev.k === 'visit') return ev.b ? t('undo.bust') : String(ev.s);
  if (ev.k === 'dart') return tokLabel(ev.seg);
  return '';
}
function lastOwnEvent() { for (let i = G.events.length - 1; i >= 0; i--) if (!G.events[i].bot) return G.events[i]; return null; }
/* Inline-Doppel-Abfrage (B2) anstelle der Schnelltasten bzw. der S/D/T-Leiste */
function askRange(q) { return q.cds ? [1, q.maxFor(q.cd)] : [q.min, q.max]; }
function askRowHtml(q) {
  const stage1 = q.cds && q.cd == null;
  let title, sub = q.sub && q.sub(), keys, n;
  if (stage1) {
    title = q.title(); n = q.cds.length;
    keys = q.cds.map(v => `<button class="key dq cd" data-act="g.cd" data-arg="${v}" data-cd="${v}" aria-keyshortcuts="${v}">${esc(t(v === 1 ? 'dq.dart1' : 'dq.darts', { n: v }))}</button>`).join('');
  } else {
    const [min, max] = askRange(q);
    title = q.cds ? t('dq.ofThem') : q.title();
    if (q.cds) sub = t('dq.coSub', { n: q.cd, pre: q.pre });
    n = max - min + 1;
    keys = Array.from({ length: n }, (_, i) => min + i).map(v => `<button class="key dq" data-act="g.dd" data-arg="${v}" data-dd="${v}" aria-keyshortcuts="${v}">${v}</button>`).join('');
  }
  const darts = q.darts ? `<span class="dq-darts">${q.darts.map(x => `<i class="${x.c}">${esc(tokLabel(x.g))}</i>`).join('')}</span>` : '';
  return `<div class="dbl-row" role="group" aria-label="${esc(title)}">
    <div class="dq-h"><b>${esc(title)}</b>${darts || `<span>${esc(sub || '')}</span>`}</div>
    <div class="dq-keys" style="--n:${n}">${keys}</div></div>`;
}
function deckHtml(kind, ac, as) {
  const q = G.ui.ask, lock = !!q && (kind === 'visit' || kind === 'dart');
  const dis = lock ? ' disabled' : '';
  const toggle = ac.params.input === 'visit'
    ? `<div class="seg" role="group" aria-label="${t('g.mode.aria')}"><button aria-pressed="${kind === 'visit'}" data-act="g.mode" data-arg="visit"${dis}>${t('w.sum')}</button><button aria-pressed="${kind === 'dart'}" data-act="g.mode" data-arg="dart"${dis}>${t('w.dartbydart')}</button></div>` : '';
  const undoKey = `<button class="key ghost wide" data-act="g.undo" aria-label="${t('w.undo')}">${icon('undo')} ${t('w.undo.key')}</button>`;
  const backKey = cls => `<button class="key ghost back ${cls}" data-act="g.undo" data-back aria-label="${esc(t('dq.back.aria'))}" aria-keyshortcuts="Backspace">${icon('undo')}<span class="ul">${esc(t('dq.back'))}</span></button>`;
  const lockHint = lock ? `<div class="lock-hint" aria-hidden="true">${icon('lock')}${esc(t('dq.locked'))}</div>` : '';
  if (kind === 'visit') {
    const x01 = ac.type === 'leg';
    const chips = quickChips(ac, as, x01 ? 9 : 10).map(c => `<button class="${c.cls}${c.sub ? ' sub' : ''}" data-act="g.chip" data-arg="${c.v}" aria-label="${esc(c.cls === 'co' ? t('chip.check.aria', { n: c.v }) : c.sub ? t('chip.setup.aria', { n: c.v, leave: c.sub }) : String(c.v))}">${c.v}${c.sub ? `<small>${esc(c.sub)}</small>` : ''}</button>`).join('') + (x01 ? `<button class="bust" data-act="g.bust">${t('tf.bust')}</button>` : '');
    const last = lastOwnEvent(), ll = evLabel(last);
    const del = lock ? backKey('')
      : G.ui.entry ? `<button class="key ghost del" data-act="g.del" aria-label="${t('g.del')}" aria-keyshortcuts="Backspace">${icon('backspace')}</button>`
      : `<button class="key ghost del" data-act="g.del" aria-label="${esc(ll ? t('undo.aria', { what: ll }) : t('w.undo'))}" aria-keyshortcuts="Backspace">${icon('undo')}${ll ? `<span class="ul">${esc(ll)}</span>` : ''}</button>`;
    return `<div class="deck${lock ? ' asking' : ''}">${toggle}${lock ? askRowHtml(q) : `<div class="chips" aria-label="${t('g.chips')}">${chips}</div>`}
      <div class="pad${lock ? ' locked' : ''}">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => `<button class="key n" data-act="g.digit" data-arg="${d}" aria-keyshortcuts="${d}"${dis}>${d}</button>`).join('')}
      ${del}
      <button class="key n" data-act="g.digit" data-arg="0" aria-keyshortcuts="0"${dis}>0</button>
      <button class="key ok" data-act="g.ok" aria-label="${t('g.ok')}" aria-keyshortcuts="Enter"${dis}>${icon('check')}</button>${lockHint}</div></div>`;
  }
  if (kind === 'dart' || kind === 'quiz') {
    const m = G.ui.mult, fav = kind === 'quiz' || lock ? [] : favNums(ac, as);
    const lt = G.ui.lpT && G.ui.lpT.until > performance.now() ? G.ui.lpT.n : 0;   // Long-Press-Feedback übersteht Neuzeichnen
    const keys = Array.from({ length: 20 }, (_, i) => i + 1).map(n => `<button class="key n ${fav.includes(n) ? 'fav' : ''}${n === lt ? ' lp-t" data-lp="T' + n : ''}" data-act="g.num" data-arg="${n}"${dis}>${n}</button>`).join('');
    const last = kind === 'quiz'
      ? (G.ui.fb ? `<button class="key ghost" data-act="g.undo" aria-label="${t('w.undo')}">${icon('undo')}</button><button class="key ok" style="grid-column:span 4" data-act="g.qnext">${as.answers.length >= ac.params.nums.length ? t('w.result') : t('w.next')}</button>`
        : `<button class="key" data-act="g.tok" data-arg="25">25</button><button class="key" data-act="g.tok" data-arg="BULL">Bull</button><button class="key ghost" data-act="g.undo" aria-label="${t('w.undo')}">${icon('undo')}</button><button class="key ok wide" data-act="g.qcheck">${t('quiz.go')}</button>`)
      : `<button class="key" data-act="g.tok" data-arg="25"${dis}>25</button><button class="key" data-act="g.tok" data-arg="BULL"${dis}>Bull</button><button class="key ghost miss" data-act="g.tok" data-arg="MISS"${dis}>${t('w.miss')}</button>${lock ? backKey('wide') : undoKey}`;
    const multRow = `<div class="mult-row" role="group" aria-label="${t('g.mult')}">
        <button class="s" aria-pressed="${m === 'S'}" data-act="g.mult" data-arg="S" aria-keyshortcuts="S">${t('w.single')}</button>
        <button class="d" aria-pressed="${m === 'D'}" data-act="g.mult" data-arg="D" aria-keyshortcuts="D">${t('w.double')}</button>
        <button class="t" aria-pressed="${m === 'T'}" data-act="g.mult" data-arg="T" aria-keyshortcuts="T">${t('w.triple')}</button>
      </div>`;
    return `<div class="deck${lock ? ' asking' : ''}">${toggle}
      ${lock ? askRowHtml(q) : multRow}
      <div class="keys${lock ? ' locked' : ''}" data-mult="${m}">${keys}${last}${lockHint}</div></div>`;
  }
  const big = (cols, btns) => `<div class="deck"><div class="big-keys" style="--cols:${cols}">${btns}</div><div class="undo-row">${undoKey.replace(' wide', '')}</div></div>`;
  if (kind === 'hit_sdt') return big(4, `<button class="key k-miss" data-act="g.hit" data-arg="MISS">0<small>${t('w.missed')}</small></button><button class="key" data-act="g.hit" data-arg="S">S<small>${t('w.single')}</small></button><button class="key k-d" data-act="g.hit" data-arg="D">D<small>${t('w.double')}</small></button><button class="key k-t" data-act="g.hit" data-arg="T">T<small>${t('w.triple')}</small></button>`);
  if (kind === 'hit_bull') return big(3, `<button class="key k-miss" data-act="g.hit" data-arg="MISS">0<small>${t('w.missed')}</small></button><button class="key" data-act="g.hit" data-arg="25">25<small>${t('w.outer')}</small></button><button class="key k-hit" data-act="g.hit" data-arg="BULL">50<small>Bull</small></button>`);
  if (kind === 'hit_miss') return big(2, `<button class="key k-miss" data-act="g.hit" data-arg="MISS">${icon('close')}<small>${t('w.missed')}</small></button><button class="key k-hit" data-act="g.hit" data-arg="HIT">${icon('check')}<small>${t('w.hits')}</small></button>`);
  if (kind === 'hpr') return big(4, [0, 1, 2, 3].map(h => `<button class="key ${h ? 'k-hit' : 'k-miss'}" data-act="g.hpr" data-arg="${h}">${h}<small>${t('w.hits')}</small></button>`).join(''));
  return '';
}

/* =========================================================
   SPIEL: EINGABE
   ========================================================= */
function dispatch(ev) {
  if (!G || G.finishing) return;
  if (G.cfg.type === 'party') { pDispatch(ev); return; }
  if (G.ui.ask && !ev.bot) return;          // offene Doppel-Abfrage: erst beantworten
  const mt = G.cfg.type === 'match';
  if (mt && !ev.bot && (G.ui.hold || G.cfg.players[G.st.cur].k === 'bot')) return;
  const before = G.cfg.type === 'multi' ? G.st.si : null;
  const lastBefore = mt ? G.st.lastV : active(G.st, G.cfg).st.last;
  const piBefore = mt ? G.st.cur : 0;
  G.events.push(ev);
  applyEv(G.st, ev, G.cfg);
  G.ui.err = '';
  G.redo = null;                            // neue Eingabe: „Wiederherstellen“ verfällt
  const a = active(G.st, G.cfg);
  const lastAfter = mt ? G.st.lastV : a.st.last;
  if (lastAfter && lastAfter !== lastBefore && lastAfter.s != null) {
    const thr = visitThreshold(a.c);
    G.ui.flash = lastAfter.b ? 'bad' : thr != null ? (lastAfter.s >= thr ? 'ok' : 'bad') : null;
    if (lastAfter.s === 180) vib([20, 40, 20]); else vib(10);
    onVisitDone(lastAfter, mt ? lastAfter.pi : piBefore, ev);
  } else vib(10);
  if (ev.k === 'hit' || ev.k === 'hpr') G.ui.flash = null;
  saveGame();
  if (before != null && G.st.si !== before && !isDone(G.st, G.cfg)) {
    const s = G.st.stg[G.st.stg.length - 1];
    toast(t(G.cfg.boss ? 'toast.stage' : 'toast.step', { n: before + 1 }) + (s.stars != null ? ' · ' + '★'.repeat(s.stars) : ''));
  }
  if (isDone(G.st, G.cfg) && G.cfg.type !== 'quiz') {
    render();
    G.finishing = setTimeout(() => finishGame(false), 700);
    return;
  }
  render();
}
/* Nach jeder vollständigen Aufnahme: Wert einblenden (UX-08), Erfolgs-Moment (UX-07), Caller (F01), Screenreader (T20) */
function onVisitDone(v, pi, ev) {
  const c = G.cfg, mt = c.type === 'match', ac = active(G.st, c).c;
  const legType = mt || (ac && (ac.type === 'leg'));
  const p = mt ? c.players[pi] : { k: 'me', nm: '' };
  const mk = p.k !== 'bot' && !ev.bot ? moment(v, legType, mt ? pn(p) : '') : null;
  // Wert einblenden – außer ein Moment (180, Ton+, High Finish) zeigt ihn schon
  if (legType) G.ui.tf = mk ? null : { pi: mt ? pi : 0, t: performance.now(), txt: v.b ? t('tf.bust') : v.co ? t('tf.check') : (v.s ? '−' + v.s : '0'), cls: v.b ? 'b' : v.co ? 'c' : v.s >= 100 ? 'hi' : '' };
  callVisit(v, pi, legType);
  srAnnounce();
}
function undo() {
  if (!G) return;
  if (G.ui.ask) { cancelAsk(); return; }
  if (G.cfg.type === 'party') { pUndo(); return; }
  if (G.cfg.type === 'match') { if (G.finishing) { clearTimeout(G.finishing); G.finishing = null; } matchUndo(); return; }
  if (G.finishing) { clearTimeout(G.finishing); G.finishing = null; }
  if (G.cfg.type === 'quiz' && !G.ui.fb && G.ui.qpath.length) { G.ui.qpath.pop(); render(); return; }
  if (G.ui.entry) { G.ui.entry = G.ui.entry.slice(0, -1); render(); return; }
  if (!G.events.length) { toast(t('g.nothing')); return; }
  const ev = G.events.pop();
  if (ev.k === 'ans') G.ui.fb = null;
  replay(); saveGame(); vib(10);
  render();
  if (ev.k !== 'ans') redoToast([ev]);
}
/* UX-06: zurückgenommene Aufnahme per Toast wiederherstellen (5 s), solange danach nichts eingetragen wurde */
function redoToast(evs) {
  const own = evs.filter(e => !e.bot), lbl = evLabel(own[own.length - 1]);
  G.redo = { evs, n: G.events.length, g: G };
  const what = own.length && own[own.length - 1].k === 'visit' ? t('undo.visit', { what: lbl }) : lbl ? t('undo.dart', { what: lbl }) : t('undo.input');
  toast(esc(t('undo.done', { what })), { label: t('undo.restore'), fn: redo }, 5000);
}
function redo() {
  const r = G && G.redo;
  if (!r || r.g !== G || G.events.length !== r.n || G.ui.ask || G.finishing) return;
  G.redo = null;
  if (isMatch() || isParty()) { clearBotTimers(); G.ui.hold = null; G.ui.aim = null; G.ui.fast = false; }
  G.events.push(...r.evs);
  replay(); saveGame(); vib(10);
  toast(esc(t('undo.restored')));
  if (isDone(G.st, G.cfg) && G.cfg.type !== 'quiz') { render(); G.finishing = setTimeout(() => finishGame(false), 700); return; }
  render();
}
function entryError(msg) { G.ui.err = msg; vib([30, 30, 30]); render(); setTimeout(() => { if (G && G.ui.err === msg) { G.ui.err = ''; } }, 1600); }
/* Darts, mit denen sich s im Single-Out werfen lässt */
function canScore(s, k) {
  if (k >= 3) return s <= 180 && !IMPOSSIBLE_VISITS.includes(s);
  const vals = [...new Set(ALL_SEGS.map(segVal))];
  if (k === 1) return vals.includes(s);
  return vals.some(a => vals.includes(s - a));
}
/* Doppel-Abfrage-Modus des Spielers am Zug (B2): Bots nie fragen; Gäste je nach Einstellung */
function dblModeFor() {
  const set = S.profile.settings, mode = ['exact', 'co', 'off'].includes(set.dblMode) ? set.dblMode : 'exact';
  if (isMatch() || isParty()) { const p = G.cfg.players[G.st.cur]; if (p.k === 'guest' && set.askGuests === false) return 'off'; }
  return mode;
}
/* Was muss zu einem Eingabe-Event gefragt werden? → { ev, q }; q = null: direkt eintragen.
   Regeln wie bisher (exaktes Maximum über dblMaxFor); neu: Stufe entfällt, wenn eindeutig; „Nur Checkout“/„Aus“
   markieren nicht gefragte Doppel-Darts mit nd (fließen nicht in Doppel- und Checkout-Quote). */
function planDbl(ev0) {
  const a = active(G.st, G.cfg), st = a.st, c = a.c, mode = dblModeFor(), ev = { ...ev0 };
  const dOut = c.params.doubleOut !== false, pre = st.rem, opened = st.opened !== false;
  if (ev.k === 'visit') {
    if (!dOut) {
      if (ev.b || ev.s !== pre) return { ev, q: null };
      const cds = [1, 2, 3].filter(k => canScore(pre, k));
      if (cds.length === 1) { ev.cd = cds[0]; return { ev, q: null }; }
      return { ev, q: { cds, cd: null, noDd: true, pre, title: () => t('dq.co.title'), sub: () => t('dq.co.sub', { pre }) } };
    }
    if (ev.b) {
      const max = dblMaxFor({ pre, bust: true, opened });
      if (max < 1) return { ev, q: null };
      if (mode !== 'exact') { ev.nd = 1; return { ev, q: null }; }
      return { ev, q: { min: 0, max, pre, title: () => t('dq.bust.title'), sub: () => t('dq.bust.sub', { pre }) } };
    }
    if (ev.s === pre) {
      const cds = coDartOptions(pre), noDd = mode === 'off';
      const maxFor = cd => dblMaxFor({ pre, co: true, cd });
      if (cds.length === 1) {
        ev.cd = cds[0];
        if (noDd) { ev.nd = 1; return { ev, q: null }; }
        const m = maxFor(ev.cd);
        if (m <= 1) { ev.dd = 1; return { ev, q: null }; }
        return { ev, q: { cds: null, min: 1, max: m, pre, title: () => t('dq.ofThem'), sub: () => t('dq.coSub', { n: ev.cd, pre }) } };
      }
      return { ev, q: { cds, cd: null, maxFor, noDd, pre, title: () => t('dq.co.title'), sub: () => t('dq.co.sub', { pre }) } };
    }
    const max = dblMaxFor({ pre, s: ev.s, opened });
    if (max < 1) return { ev, q: null };
    if (mode !== 'exact') { ev.nd = 1; return { ev, q: null }; }
    return { ev, q: { min: 0, max, pre, title: () => t('dq.title'), sub: () => t('dq.sub', { pre, s: ev.s }) } };
  }
  // Dart für Dart: nur fragen, wenn mehrdeutig (wie bisher); „Aus“: Aufnahmen mit Doppel-Bezug nicht erfassen
  const pv = x01DartPreview(st, ev.seg, c);
  if (!pv.ends || !dOut) return { ev, q: null };
  if (mode === 'off' && (pv.cand >= 1 || pv.hit)) { ev.nd = 1; return { ev, q: null }; }
  if (pv.cand < 1) return { ev, q: null };
  if (mode === 'co' && !pv.hit) { ev.nd = 1; return { ev, q: null }; }
  const h = pv.hit ? 1 : 0;
  const darts = pv.darts.map((x, i) => ({ g: x.g, c: pv.hit && i === pv.darts.length - 1 ? 'h' : x.t ? 'c' : '' }));   // grün: Doppel stand, voll: Treffer
  return { ev, q: { min: h, max: h + pv.cand, offset: h, pre, darts, title: () => t(pv.hit ? 'dq.hit.title' : pv.bust ? 'dq.bust.title' : 'dq.title') } };
}
function runPlan(ev, back) {
  const { ev: e2, q } = planDbl(ev);
  if (!q) {
    if (e2.k === 'visit') G.ui.entry = '';
    if (e2.k === 'visit' && e2.b) toast(t('g.bustRest', { n: active(G.st, G.cfg).st.rem }));
    dispatch(e2);
    return Promise.resolve(true);
  }
  return new Promise(res => {
    G.ui.ask = { ...q, ev: e2, cd: q.cd ?? null, entry: back.entry || '', prevMult: back.prevMult || null, done: res };
    if (e2.k === 'visit') G.ui.entry = '';
    saveGame(); vib(8); render();
    focusAsk();
  });
}
function focusAsk() { setTimeout(() => { const f = $('.dbl-row .key'); if (f && document.activeElement && document.activeElement.closest && document.activeElement.closest('.deck')) f.focus({ preventScroll: true }); }, 0); }
function askAnswer(kind, v) {
  const q = G && G.ui.ask;
  if (!q) return;
  if (kind === 'cd') {
    if (!q.cds || q.cd != null || !q.cds.includes(v)) return;
    q.cd = v;
    if (q.noDd) { finishAsk({ cd: v, nd: 1 }); return; }
    if (q.maxFor(v) <= 1) { finishAsk({ cd: v, dd: 1 }); return; }
    vib(8); saveGame(); render(); focusAsk();
    return;
  }
  if (q.cds && q.cd == null) return;
  const [min, max] = askRange(q);
  if (!(v >= min && v <= max)) return;
  finishAsk(q.cds ? { cd: q.cd, dd: v } : { dd: v - (q.offset || 0) });
}
function finishAsk(patch) {
  const q = G.ui.ask, ev = { ...q.ev, ...patch };
  G.ui.ask = null;
  dispatch(ev);
  if (q.done) q.done(true);
}
/* „Zurück“: Stufe 2 → Stufe 1; sonst Aufnahme zurücknehmen (Eingabe bzw. S/D/T-Umschalter wie vorher) */
function cancelAsk() {
  const q = G.ui.ask;
  if (q.cds && q.cd != null) { q.cd = null; saveGame(); render(); focusAsk(); return; }
  G.ui.ask = null;
  if (q.ev.k === 'visit') G.ui.entry = q.entry || '';
  if (q.prevMult) G.ui.mult = q.prevMult;
  saveGame(); vib(8); render();
  if (q.done) q.done(false);
}
/* Offene Abfrage nach Reload/Hot-Reload wiederherstellen: Event neu planen (gleiche Regeln), sonst verwerfen */
function restoreAsk(o) {
  const evs = cleanEvents([o.ev]);
  if (evs.length !== 1 || evs[0].bot || (evs[0].k !== 'visit' && evs[0].k !== 'dart')) return;
  const ev = evs[0];
  delete ev.dd; delete ev.nd; delete ev.cd;
  const a = active(G.st, G.cfg);
  if ((a.c.type !== 'leg' && a.c.type !== 'checkout') || a.st.checked || isDone(G.st, G.cfg)) return;
  if ((isMatch() || isParty()) && G.cfg.players[G.st.cur].k === 'bot') return;
  if (ev.k === 'visit' && a.st.vd > 0) return;
  const { ev: e2, q } = planDbl(ev);
  if (!q) return;
  const cd = q.cds && q.cds.includes(o.cd) ? o.cd : (q.cd ?? null);
  G.ui.ask = { ...q, ev: e2, cd, entry: typeof o.entry === 'string' && /^\d{0,3}$/.test(o.entry) ? o.entry : '', prevMult: ['S', 'D', 'T'].includes(o.pm) ? o.pm : null, done: null };
}
function submitVisit(s, bustFlag = false) {
  if (!G || G.finishing) return Promise.resolve(false);
  if (G.ui.ask) { toast(esc(t('dq.first'))); return Promise.resolve(false); }
  const entry0 = G.ui.entry;
  if (!bustFlag && (isNaN(s) || G.ui.entry === '' && s == null)) { entryError(t('err.num')); return Promise.resolve(false); }
  if (s > 180 || IMPOSSIBLE_VISITS.includes(s)) { entryError(t('err.imp', { n: s })); return Promise.resolve(false); }
  const a = active(G.st, G.cfg);
  if (a.c.type !== 'leg') { G.ui.entry = ''; dispatch({ k: 'visit', s }); return Promise.resolve(true); }
  const pre = a.st.rem, opened = a.st.opened !== false, dOut = a.c.params.doubleOut !== false;
  const ev = { k: 'visit', s };
  if (bustFlag || s > pre || (dOut && pre - s === 1)) { ev.b = true; ev.s = 0; }
  else if (dOut && s === pre && !(CHECKOUTS[pre] && opened && coDartOptions(pre).length)) { entryError(t('err.noco', { n: pre })); return Promise.resolve(false); }
  return runPlan(ev, { entry: entry0 });
}
function dartToken(tok, prevMult) {
  // → Promise<true>, wenn der Dart eingetragen wurde (false: ignoriert oder in der Doppel-Abfrage „Zurück“)
  if (!G || G.finishing || $('#layer .dlg') || G.ui.ask) return Promise.resolve(false);
  if (isParty() && (G.ui.hold || G.cfg.players[G.st.cur].k === 'bot')) return Promise.resolve(false);
  const a = active(G.st, G.cfg);
  if (a.c.type === 'quiz') {
    if (G.ui.fb) return Promise.resolve(false);
    if (tok === 'MISS') return Promise.resolve(false);
    if (G.ui.qpath.length >= 3) { toast(t('err.max3')); return Promise.resolve(false); }
    G.ui.qpath.push(tok); vib(10); render(); return Promise.resolve(true);
  }
  if (a.c.type === 'leg' && !a.st.checked) {
    if (isMatch() && (G.ui.hold || G.cfg.players[G.st.cur].k === 'bot')) return Promise.resolve(false);
    return runPlan({ k: 'dart', seg: tok }, { prevMult });
  }
  // Checkout-Training: Doppel-Abfrage wie im Leg (Rest 40, bewusst S20 → kein Doppelversuch)
  if (a.c.type === 'checkout' && !isDone(G.st, G.cfg)) return runPlan({ k: 'dart', seg: tok }, { prevMult });
  dispatch({ k: 'dart', seg: tok });
  return Promise.resolve(true);
}
function pressNum(n, forceMult) {
  const prev = G.ui.mult, m = forceMult || prev;
  G.ui.mult = 'S';
  return dartToken(m + n, prev);
}
function quizCheck() {
  if (!G.ui.qpath.length) { toast(t('err.route')); return; }
  const path = G.ui.qpath.slice();
  G.ui.qpath = [];
  G.events.push({ k: 'ans', path });
  applyEv(G.st, G.events[G.events.length - 1], G.cfg);
  const ans = G.st.answers[G.st.answers.length - 1];
  G.ui.fb = ans;
  vib(ans.ok ? [20, 40, 20] : [40]);
  saveGame(); render();
}
function quizNext() {
  G.ui.fb = null;
  if (isDone(G.st, G.cfg)) { finishGame(false); return; }
  render();
}
async function askAbort() {
  if (!G || G.finishing) return;                             // letzter Dart ist gefallen: Das Ergebnis kommt gleich von selbst
  const lvlGame = G.cfg.src === 'level', mt = G.cfg.type === 'match' || (G.cfg.type === 'party' && G.cfg.players.length > 1);
  const has = G.events.length > 0;
  const r = await ask(mt ? {
    title: t('ab.match'),
    text: has ? t('ab.match.t') : t('ab.none'),
    buttons: [{ label: t('ab.keep'), value: false, kind: 'primary' }, { label: t('ab.match.ok'), value: true, kind: 'danger' }]
  } : {
    title: lvlGame ? t('ab.level') : t('ab.train'),
    text: lvlGame ? (has ? t('ab.level.t') : t('ab.level.none')) : (!has ? t('ab.train.none') : t(G.cfg.mode === 'tech' ? 'sch.ab.t' : 'ab.train.t')),
    buttons: [{ label: t('ab.keep'), value: false, kind: 'primary' }, { label: lvlGame ? t('cancel') : (has ? t('ab.save') : t('ab.end')), value: true, kind: 'danger' }]
  });
  if (r) finishGame(true);
}

/* =========================================================
   SPIEL BEENDEN → ERGEBNIS
   ========================================================= */
const clockRuleName = r => { const [v, m] = r.split('_'); return `${t('ck.r.' + v)}, ${t('ck.r.' + m)}`; };
const RECORDS = {
  highVisit: { get label() { return t('rec.hv'); }, f: v => fmtI(v) },
  best501Avg: { get label() { return t('rec.avg'); }, f: v => fmt(v) },
  bestF9: { get label() { return t('rec.f9'); }, f: v => fmt(v) },
  fewest501: { get label() { return t('rec.few'); }, f: v => t('u.darts', { n: v }), min: true },
  highFinish: { get label() { return t('w.hf'); }, f: v => fmtI(v) },
  most180: { get label() { return t('rec.180'); }, f: v => fmtI(v) },
  bobs27: { get label() { return t('rec.bobs'); }, f: v => fmtI(v) },
  atcDarts: { get label() { return t('rec.atc'); }, f: v => t('u.darts', { n: v }), min: true },
  ladder121: { get label() { return t('rec.ladder'); }, f: v => fmtI(v) },
  score100_20: { get label() { return t('rec.s20'); }, f: v => fmt(v) },
  score100_19: { get label() { return t('rec.s19'); }, f: v => fmt(v) },
  quiz: { get label() { return t('st.quiz'); }, f: v => v + '/10' },
  longestStreak: { get label() { return t('rec.streak'); }, f: v => t('u.days', { n: v }) },
  // Phase D
  // clk_a … clk_t: Bestwerte aus Phase D (mit/ohne Bull gemischt) – bleiben stehen; neue Werte je Regel-Satz unter clk_<Regel>
  ...Object.fromEntries(['a', 's', 'd', 't'].map(v => ['clk_' + v, { get label() { return t('rec.clk.old', { v: t('ck.r.' + v) }); }, f: x => t('u.darts', { n: x }), min: true }])),
  ...Object.fromEntries(CLOCK_RULES.map(r => ['clk_' + r, { get label() { return t('rec.clk', { v: clockRuleName(r) }); }, f: x => t('u.darts', { n: x }), min: true }])),
  crMpr: { get label() { return t('rec.mpr'); }, f: v => fmt(v, 2) },
  halveit: { get label() { return t('rec.halve'); }, f: v => fmtI(v) }
};
function setRecord(R, key, v) {
  if (v == null || !isFinite(v) || v <= 0) return;
  const cur = S.records[key], min = RECORDS[key].min;
  if (!cur || (min ? v < cur.v : v > cur.v)) {
    if (cur) R.newRecords.push({ key, v, prev: cur.v });
    S.records[key] = { v, ts: Date.now(), prev: cur ? cur.v : null };
  }
}
const sessV = log => log.sv.map(v => { const o = { s: v.s, d: v.d }; if (v.r != null) o.r = v.r; if (v.b) o.b = 1; if (v.g) o.g = v.g; return o; });
/* Rekord-Schlüssel eines freien Trainingsspiels – solo und (Phase G) gegeneinander gleich, weil die Regeln gleich sind */
function freeRecKey(c, value) {
  if (value == null) return null;
  if (c.mode === 'score100') return c.params.visits >= 33 ? 'score100_' + c.params.target : null;
  return { bobs: 'bobs27', atc: 'atcDarts', ladder: 'ladder121', quiz: 'quiz' }[c.mode] || null;
}
function finishGame(aborted) {
  if (!G) return;
  clearTimeout(G.finishing); G.finishing = null;
  if (G.cfg.type === 'match' || G.cfg.type === 'party') clearBotTimers();
  const c = G.cfg, st = G.st, log = st.log;
  if (aborted && (G.events.length === 0 || ((c.type === 'match' || c.type === 'party') && log.darts === 0 && !st.hist.length))) { clearGame(); G = null; if (c.mode === 'tech') schReturn(c.params.k); else go(c.src === 'level' ? 'path' : 'train'); return; }
  // Stand aus einem anderen Tab vor der Sicherung einmischen, sonst ginge er bei „Letzte Eingabe korrigieren“ verloren
  takeOtherTab();
  const snapshot = JSON.stringify(S);
  const value = aborted ? null : metricOf(st, c);
  const now = Date.now();
  const R = { cfg: c, aborted, value, snapshot, game: gameSnap(), newRecords: [], tips: [], xp: 0, st };
  let stars = null, passed = null;
  if (c.src === 'level') { stars = aborted ? 0 : starsFor(c.pass, value); passed = stars > 0; }
  if (c.type === 'match') { finishMatch(R, aborted); passed = R.passedMatch; }
  if (c.type === 'party') { finishParty(R, aborted); passed = R.passedMatch; }
  R.stars = stars; R.passed = c.type === 'match' || c.type === 'party' ? null : passed;
  const sm = summarize(log, { lv: passed && c.src === 'level' ? 1 : 0 });
  if (c.type === 'party' && R.partyQ && Object.keys(R.partyQ).length) sm.q = R.partyQ;   // Phase D: nur Modus-Zähler, nie X01-Kennzahlen
  R.sm = sm;
  let xp = log.darts + ((c.type === 'match' || c.type === 'party') && passed ? 25 : 0);
  if (c.src === 'level') {
    const p = S.levels[c.n] || (S.levels[c.n] = { stars: 0, best: null, attempts: 0, fs: 0 });
    R.prevBest = p.best; R.prevStars = p.stars || 0; R.wasPassed = !!p.passed && !p.skipped;
    p.attempts = (p.attempts || 0) + 1;
    if (passed) {
      xp += 20 * Math.max(0, stars - (p.stars || 0));
      if (c.boss && !R.wasPassed) xp += 50;
      p.stars = Math.max(p.stars || 0, stars);
      if (!p.passed || p.skipped) p.passedAt = now;
      p.passed = true; p.skipped = false; p.fs = 0;
    } else p.fs = (p.fs || 0) + 1;
    if (!aborted && value != null && (p.best == null || (c.pass.op === '<=' ? value < p.best : value > p.best))) { R.newBest = p.best != null; p.best = value; }
    R.best = p.best; R.fs = p.fs;
  }
  // Rekorde
  if (sm.hv) setRecord(R, 'highVisit', sm.hv);
  if (sm.hf) setRecord(R, 'highFinish', sm.hf);
  if (sm.h180) setRecord(R, 'most180', sm.h180);
  for (const L of log.legs) {
    if (L.start === 501 && L.checked) {
      setRecord(R, 'best501Avg', 501 / L.darts * 3);
      setRecord(R, 'fewest501', L.darts);
    }
    if (L.start === 501 && L.f9n >= 3) setRecord(R, 'bestF9', L.f9 / 3);
  }
  if (!aborted) {
    const rk = freeRecKey(c, value);
    if (rk) setRecord(R, rk, value);
  }
  xp += 25 * R.newRecords.length;
  S.profile.xp = (S.profile.xp || 0) + xp; R.xp = xp;
  const label = stored(() => resultLabel(c, st, value, aborted));
  R.label = label;
  const sess = { id: uid(), ts: now, mode: c.src === 'level' ? 'level' : c.mode, n: c.n || null, t: c.title, sm,
    v: sessV(log),
    res: { value, stars, passed, label, ab: aborted ? 1 : 0 } };
  if (c.mode === 'score100') sess.tg = c.params.target;
  if (c.src === 'level') sess.lt = c.ltype;
  if (c.type === 'party') { const meI = c.players.findIndex(p => p.k === 'me'); sess.res.passed = passed; sess.pg = partyPg(c, st, meI, aborted); }
  if (c.type === 'match') {
    const me = R.match.find(m => m.k === 'me');
    sess.res.value = aborted || !me ? null : me.avg;
    sess.res.passed = passed;
    sess.mf = stored(() => formatText(c.params)).slice(0, 40);
    sess.mp = R.match.map((m, i) => {
      const o = { nm: m.nm, k: m.k, w: m.w ? 1 : 0, legs: m.legs, sets: m.sets, h100: m.h100, h140: m.h140, h180: m.h180, hf: m.hf, da: m.da, dh: m.dh, d: m.d, v: m.v };
      for (const k of ['avg', 'f9', 'dq']) if (m[k] != null) o[k] = Math.round(m[k] * 100) / 100;
      if (m.k === 'bot') o.ba = c.players[i].avg;
      return o;
    });
    const b = c.players.find(p => p.k === 'bot');
    if (c.mode === 'bot' && b) sess.bk = Math.round(b.avg);
  }
  S.sessions.push(sess);
  if (c.src === 'free' && !aborted && c.mode !== 'tech') S.lastTrain[c.mode] = label;
  if (c.mode === 'placement' && !aborted) {
    // Ø über alle Legs des Tests (Punkte ÷ Darts), Doppelquote auf das gewählte Doppel
    const legs = st.subs.filter(x => x.visits), dh = st.subs.find(x => x.throws), tg = c.params.target || 'D16';
    const ld = sum(legs.map(x => x.darts)), avg = ld ? sum(legs.map(x => 501 - x.rem)) / ld * 3 : 0;
    const dq = dh && dh.throws.length ? sum(dh.throws) / dh.throws.length * 100 : null;
    S.profile.placement = { avg, d16: tg === 'D16' ? dq : null, dbl: tg, dq, start: placementLevel(avg), ts: now };
    R.placement = S.profile.placement;
  }
  R.tips = c.mode === 'tech' ? [] : pickTips(c, R, sess);
  commit();
  R.undo = [sess.id, S.updatedAt];
  const si = streakInfo();
  const tmp = { newRecords: [] };
  setRecord(tmp, 'longestStreak', si.best);
  if (tmp.newRecords.length) { R.newRecords.push(...tmp.newRecords); }
  commit();
  R.streak = si;
  clearGame();
  G = null; RES = R;
  /*<pwa>*/frFinish(R, aborted);/*</pwa>*/
  if (passed) vib([20, 40, 20]);
  go('result');
}
function resultLabel(c, st, v, aborted) {
  if (c.src === 'level') return aborted ? t('pl.ab') : metricLabel(c.pass, v);
  if (c.type === 'match') return matchLabel(c, st, aborted);
  if (c.type === 'party') return partyLabelFor(c, st, c.players.findIndex(p => p.k === 'me'), aborted);
  const log = st.log;
  switch (c.mode) {
    case 'x01': { const s = summarize(log); return avgOf(s) != null ? t('u.avg', { n: fmt(avgOf(s)) }) : '–'; }
    case 'atc': return v != null ? t('u.darts', { n: v }) : t('u.progress', { n: st.prog });
    case 'drill': return v != null ? fmtP(v) : '–';
    case 'bobs': return t('u.pts', { n: fmtI(v ?? st.score) });
    case 'ladder': return v ? t('u.upto', { n: v }) : '–';
    case 'random': return (v ?? st.res.filter(r => r.ok).length) + '/' + c.params.starts.length;
    case 'score100': return v != null ? t('u.avg', { n: fmt(v) }) : '–';
    case 'quiz': return (v ?? st.answers.filter(a => a.ok).length) + '/10';
    case 'warmup': return t('u.darts', { n: log.darts });
    case 'tech': return techLabel(c, st);
    case 'placement': return S.profile.placement ? t('cp.lvl', { n: S.profile.placement.start }) : '–';
  }
  return '';
}
function roundStat(R) {
  const sm = R.sm;
  const a = avgOf(sm);
  if (a != null) return { v: fmt(a), l: t('res.avg') };
  const dp = dblPct(sm);
  if (dp) return { v: fmt(dp.p, 0) + '<small>%</small>', l: t('w.dq2') };
  return { v: fmtI(sm.d), l: t('w.darts') };
}
function tile(l, v, pill = '') { return `<div class="tile"><span class="eyebrow">${l}${pill}</span><span class="v num">${v}</span></div>`; }
function resultTiles(R) {
  const c = R.cfg, st = R.st, sm = R.sm, log = st.log;
  if (c.src === 'level') {
    const rs = roundStat(R);
    const goal = c.pass.metric === 'allStages' ? '1 ★' : (c.pass.op === '<=' ? '≤ ' : '≥ ') + c.pass.stars[0];
    return tile(t('res.val'), esc(R.aborted ? '–' : metricLabel(c.pass, R.value))) + tile(t('w.target'), esc(goal)) + tile(rs.l, rs.v) +
      tile(t('w.best'), esc(R.best != null ? metricLabel(c.pass, R.best) : '–'), R.newBest ? `<span class="pill brass">${t('res.new')}</span>` : '');
  }
  const dp = dblPct(sm);
  const rec = k => S.records[k] ? RECORDS[k].f(S.records[k].v) : '–';
  switch (c.mode) {
    case 'x01': {
      const L = st.checked;
      return tile(t('w.darts'), st.darts) + tile(t('w.avg3'), fmt(avgOf(sm))) + tile(t('gl.f9'), st.nv >= 3 ? fmt(st.f9 / 3) : '–') + (cs => tile(cs.l, cs.v != null ? fmt(cs.v, 0) + '<small>%</small>' : (L ? '–' : t('res.open'))))(coStat(sm));
    }
    case 'atc': return tile(t('w.darts'), st.n) + tile(t('w.dbl'), `${st.prog}<small>/21</small>`) + tile(t('w.rate'), dp ? fmt(dp.p, 0) + '<small>%</small>' : '–') + tile(t('w.best'), esc(rec('atcDarts')));
    case 'drill': return tile(t('w.hits'), `${sum(st.throws)}<small>/${st.throws.length}</small>`) + tile(t('w.rate'), R.value != null ? fmt(R.value, 0) + '<small>%</small>' : '–') + tile(t('w.dbl'), esc(c.params.target)) + tile(t('res.total'), esc(dblTotal(c.params.target)));
    case 'bobs': return tile(t('res.end'), fmtI(st.out ? 0 : st.score)) + tile(t('w.rounds'), `${st.rounds}<small>/21</small>`) + tile(t('w.dq2'), dp ? fmt(dp.p, 0) + '<small>%</small>' : '–') + tile(t('w.highscore'), esc(rec('bobs27')));
    case 'ladder': return tile(t('w.highTarget'), R.value || '–') + tile(t('w.checked'), `${st.res.filter(r => r.ok).length}<small>/${st.res.length}</small>`) + tile(t('w.dq2'), dp ? fmt(dp.p, 0) + '<small>%</small>' : '–') + tile(t('w.rec'), esc(rec('ladder121')));
    case 'random': return tile(t('w.checked'), `${st.res.filter(r => r.ok).length}<small>/${st.res.length}</small>`) + tile(t('w.darts'), st.log.darts) + tile(t('w.dq2'), dp ? fmt(dp.p, 0) + '<small>%</small>' : '–') + tile(t('w.range'), `${c.params.range[0]}–${c.params.range[1]}`);
    case 'score100': {
      const v = st.visits;
      return tile(t('w.avg3'), fmt(R.value)) + tile('60+', v.filter(s => s >= 60).length) + tile('100+', v.filter(s => s >= 100).length) + tile(t('res.low'), v.filter(s => s < 26).length);
    }
    case 'quiz': return tile(t('w.correct'), `${st.answers.filter(a => a.ok).length}<small>/${st.answers.length}</small>`) + tile(t('w.proRoutes'), st.answers.filter(a => a.pro).length) + tile(t('w.range'), `${c.params.range[0]}–${c.params.range[1]}`) + tile(t('w.rec'), esc(rec('quiz')));
    case 'tech': return techTiles(c, st);
    case 'warmup': {
      const m = i => st.stg[i] ? st.stg[i].v : '–';
      return tile(t('res.m20'), m(0)) + tile(t('res.m19'), m(1)) + tile('D16 / D20', `${m(2)}<small> / </small>${m(3)}`) + tile(t('res.mb'), m(4));
    }
    case 'placement': {
      const p = R.placement;
      return p ? tile(t('w.avg3'), fmt(p.avg)) + tile(t('res.rateOf', { d: p.dbl === 'BULL' ? 'Bull' : p.dbl || 'D16' }), plDq(p) != null ? fmt(plDq(p), 0) + '<small>%</small>' : '–') + tile(t('res.start'), p.start) + tile(t('w.darts'), log.darts) : tile(t('w.darts'), log.darts);
    }
  }
  return tile(t('w.darts'), log.darts);
}
function dblTotal(t) { const a = periodSm(null).dbl[t]; return a && a[0] ? `${fmtP(a[1] / a[0] * 100)} (${a[0]})` : '–'; }
/* Finish-Karte im Ergebnis: „Checkout 121 · T20 T11 D14 · 3 Darts“ (Darts nur bei Dart-für-Dart bekannt) */
function finishCard(v, who) {
  if (!v || !v.co) return '';
  const g = Array.isArray(v.g) && v.g.length ? v.g : null;
  return `<section class="card finish-card"><span class="eyebrow">${icon('target')}${esc(t('res.finish'))}${who ? ' · ' + esc(who) : ''}</span>
    <div class="fc-row"><span class="fc-num num">${v.pre}</span>
      ${g ? `<span class="fc-darts">${g.map(x => `<b class="${isDbl(x) ? 'd' : ''}">${esc(tokLabel(x))}</b>`).join('')}</span>` : ''}
      <span class="fc-n">${esc(t('res.finish.darts', { n: v.d }))}</span></div></section>`;
}
function viewResult() {
  if (RES.cfg.type === 'match') return viewMatchResult();
  if (RES.cfg.type === 'party') return viewPartyResult();
  const R = RES, c = R.cfg, level = c.src === 'level';
  let ic = 'check', cls = '', h = t('res.done'), sub = esc(loc(c.title));
  if (level) {
    if (R.passed) { h = R.wasPassed ? t('res.again') : t('res.passed'); }
    else { ic = 'close'; cls = 'bad'; h = R.aborted ? t('res.aborted') : t('res.close'); }
    sub = t('lvl.eb', { a: c.n, b: esc(loc(c.title)) });
  } else { cls = 'neutral'; ic = R.aborted ? 'close' : 'trophy'; h = R.aborted ? t('res.ended') : t('res.done'); }
  const recs = R.newRecords.map(r => `<div>${icon('trophy')}<span>${RECORDS[r.key].label}</span><div style="border:0;padding:0;display:block;text-align:right"><b>${esc(RECORDS[r.key].f(r.v))}</b><small>${t('res.prev', { n: esc(RECORDS[r.key].f(r.prev)) })}</small></div></div>`).join('');
  const tips = R.tips.map(x => `<section class="card tip-card coach">${icon('info')}<div><span class="t">${t('res.coach')}</span><p>${esc(x.text)}</p>${tipBtn(x.id)}</div></section>`).join('');
  const next = level && R.passed && c.n < LEVEL_MAX;
  const pl = R.placement;
  const plCard = pl ? `<section class="card"><span class="eyebrow">${t('w.placement')}</span><p style="font-size:15px;margin-bottom:12px">${t('res.pl', { a: fmt(pl.avg), start: pl.start })}</p>
    ${pl.start > 1 ? `<button class="btn secondary small" data-act="skipToRes" data-arg="${pl.start}">${icon('skip')}${t('skip.to', { n: pl.start - 1 })}</button>` : `<p class="muted" style="font-size:14px">${t('res.pl.one')}</p>`}</section>` : '';
  let actions;
  if (level) {
    actions = R.passed
      ? `<div class="btn-row"><button class="btn secondary" data-act="res.again">${icon('refresh')}${t('res.retry')}</button>${next ? `<button class="btn primary" data-act="res.next">${t('res.next', { n: icon('chev') })}</button>` : `<button class="btn primary" data-act="nav" data-arg="path">${t('res.path')}</button>`}</div>`
      : `<div class="btn-row"><button class="btn secondary" data-act="nav" data-arg="path">${t('res.path')}</button><button class="btn primary" data-act="res.again">${icon('refresh')}${t('res.retry')}</button></div>`;
  } else {
    actions = `<div class="btn-row">${c.mode === 'tech' ? `<button class="btn secondary" data-act="sch.ret" data-arg="${esc(c.params.k)}">${esc(techBack())}</button>` : `<button class="btn secondary" data-act="nav" data-arg="${c.mode === 'placement' ? 'home' : 'train'}">${t('rec.done')}</button>`}<button class="btn primary" data-act="res.again">${icon('refresh')}${c.mode === 'x01' ? t('res.nextLeg') : t('res.retry')}</button></div>`;
  }
  const fix = !R.aborted && R.game && R.game.events.length ? `<button class="btn ghost" data-act="res.fix">${icon('undo')}${t('res.fix')}</button>` : '';
  const vals = R.st && R.st.log && Array.isArray(R.st.log.sv) ? R.st.log.sv.map(v => v.b ? -1 : v.s) : [];
  const showV = !R.aborted && vals.length >= 3 && (c.type === 'leg' || c.type === 'score_total');
  const share = R.aborted ? '' : (typeof shareBtn === 'function' ? shareBtn('res') : `<button class="btn ghost" data-act="share.copy" data-arg="res">${icon('copy')}${esc(t('share.copy'))}</button>`);
  return `<div class="result ${modeCls(cfgMode(c))}">
    <div class="res-head">
      <div class="res-icon ${cls}">${icon(ic)}</div>
      <h1>${h}</h1><p>${sub}</p>
      ${level ? `<div class="big-stars" aria-label="${t('res.stars', { n: R.stars })}">${starSvg(R.stars >= 1)}${starSvg(R.stars >= 2)}${starSvg(R.stars >= 3)}</div>` : ''}
      <button class="pill brass" data-act="info" data-arg="xp">${t('res.xp', { a: fmtI(R.xp), b: esc(rankInfo(S.profile.xp).name) })}</button>
    </div>
    <div class="tiles">${resultTiles(R)}</div>
    ${showV ? visitBars(vals) + coachLineHtml(coachLine(vals, c.type === 'leg')) : ''}
    ${c.mode === 'x01' || c.type === 'leg' ? finishCard(R.st && R.st.checked ? R.st.last : null) : ''}
    ${recs ? `<section class="card"><span class="eyebrow">${t('res.rec')}</span><div class="rec-list">${recs}</div></section>` : ''}
    ${plCard}
    ${phaseEResult(R)}
    ${c.mode === 'tech' ? techCard(c.params.k) : ''}
    ${tips}
    <div class="res-actions">${actions}${share}${fix}</div>
  </div>`;
}
function resultFix() {
  const R = RES;
  if (!R || !R.game) return;
  /*<pwa>*/frUndo(R);/*</pwa>*/
  const ladGain = R.ladUp ? [S.profile.lad, S.profile.ladTs] : null;
  const at = S.updatedAt;
  S = keepSv(migrate(JSON.parse(R.snapshot)), S);
  // Zurückgenommene Partie merken: Cloud-Stand und andere Tabs dürfen sie beim Zusammenführen nicht zurückholen
  if (R.undo) S.undone = S.undone.concat([R.undo], at !== R.undo[1] ? [[R.undo[0], at]] : []).slice(-UNDONE_KEEP);
  if (ladGain) S.profile.ladU = ladGain;   // zurückgenommene Stufe: der Cloud-Stand darf genau diesen Gewinn nicht zurückbringen
  commit();
  for (const [k, raw] of (R.profUndo || [])) { try { if (raw == null) localStorage.removeItem(k); else localStorage.setItem(k, raw); } catch (e) { /* bleibt */ } }
  restoreGame(R.game);
  if (G.cfg.type === 'party') while (G.events.length > 1 && G.events[G.events.length - 1].bot) G.events.pop();   // Bot-Darts mit zurücknehmen
  G.events.pop();
  replay(); saveGame();
  RES = null;
  go('game');
  toast(t('res.fixed'));
}

/* =========================================================
   COACH-TIPPS (regelbasiert)
   ========================================================= */
function coachRules() {
  const out = [];
  const all = periodSm(null);
  const sess = S.sessions;
  const allVisits = sess.flatMap(s => s.v || []);
  const scoring = allVisits.filter(v => (v.r == null || v.r > 100) && v.d === 3 && !v.b).slice(-100);
  // Darts aufs 20er-Feld (dart-Eingabe, Scoring-Phase)
  const darts20 = sess.filter(s => s.mode === 'x01' || (s.mode === 'level' && ['score_total', 'score_streak', 'konstanz_count', 'boss', 'leg'].includes(s.lt)) || (s.mode === 'score100' && s.tg === '20'))
    .flatMap(s => (s.v || []).filter(v => v.g && (v.r == null || v.r > 100)).flatMap(v => v.g));
  const share = n => darts20.length ? darts20.filter(t => segNum(t) === n).length / darts20.length : 0;
  // t_26
  if ((scoring.length >= 50 && scoring.filter(v => v.s === 26).length / scoring.length >= 0.06) || (darts20.length >= 90 && share(1) + share(5) >= 0.35)) {
    out.push({ id: 't_26', text: t('coach.26') });
  }
  if (darts20.length >= 90) {
    const s1 = share(1), s5 = share(5);
    if (s5 >= 0.08 && s5 >= 2 * s1) out.push({ id: 't_left_right', text: t('coach.left', { a: fmt(s5 * 100, 0), b: fmt(s1 * 100, 0) }) });
    else if (s1 >= 0.08 && s1 >= 2 * s5) out.push({ id: 't_left_right', text: t('coach.right', { a: fmt(s1 * 100, 0), b: fmt(s5 * 100, 0) }) });
  }
  // t_switch19
  const s100 = t => sess.filter(s => s.mode === 'score100' && s.tg === t && s.res && s.res.value != null).map(s => s.res.value);
  const a19 = s100('19'), a20 = s100('20');
  if (a19.length >= 2 && a20.length >= 2) {
    const d = sum(a19) / a19.length - sum(a20) / a20.length;
    if (d > 3) out.push({ id: 't_switch19', text: t('coach.19', { n: fmt(d) }) });
  }
  // t_fav_double
  const dbls = Object.entries(all.dbl).filter(([, a]) => a[0] >= 20).map(([t, a]) => ({ t, p: a[1] / a[0] * 100 })).sort((x, y) => y.p - x.p);
  if (dbls.length >= 3) {
    const b = dbls[0], w = dbls[dbls.length - 1];
    out.push({ id: 't_fav_double', text: t('coach.fav', { a: b.t, b: fmt(b.p, 0), c: w.t, d: fmt(w.p, 0) }) });
  }
  const avg = avgOf(all), co = coPct(all);
  if (avg != null && co != null && all.coD >= 30 && co < avg / 2) out.push({ id: 't_double_weak', text: t('coach.dblweak', { a: fmt(co, 0), b: fmt(avg) }) });
  if (avg != null && co != null && all.coD >= 30 && all.pd >= 150 && co >= 30 && avg < 45) out.push({ id: 't_scoring_weak', text: t('coach.scweak') });
  // t_first9_drop
  const f9 = f9Of(all);
  if (all.f9n >= 5 && f9 != null && avg != null && f9 - avg >= 12) out.push({ id: 't_first9_drop', text: t('coach.f9', { a: fmt(f9), b: fmt(avg) }) });
  // t_odd_left (dart-Eingabe, Checkout-Situationen)
  let sit = 0, odd = 0;
  for (const v of allVisits) {
    if (!v.g || v.r == null || v.r > 60) continue;
    sit++;
    let r = v.r, isOdd = false;
    for (let i = 0; i < v.g.length - 1; i++) { r -= segVal(v.g[i]); if (r > 0 && r <= 40 && r % 2 === 1) isOdd = true; }
    if (isOdd) odd++;
  }
  if (sit >= 20 && odd / sit >= 0.3) out.push({ id: 't_odd_left', text: t('coach.odd') });
  // t_bogey
  const legSess = sess.filter(s => s.mode === 'x01' || s.lt === 'leg').slice(-10);
  const bog = legSess.flatMap(s => s.v || []).filter(v => v.r != null && !v.b && BOGEYS.includes(v.r - v.s)).length;
  if (bog >= 3) out.push({ id: 't_bogey', text: t('coach.bogey') });
  // t_bust
  const near = allVisits.filter(v => v.r != null && v.r <= 40);
  if (near.length >= 15 && near.filter(v => v.b).length / near.length >= 0.2) out.push({ id: 't_bust', text: t('coach.bust') });
  // t_consistency
  if (all.sv >= 50 && all.lo / all.sv >= 0.25) out.push({ id: 't_consistency', text: t('coach.lo') });
  return out;
}
function pickTips(c, R, sess) {
  const res = [];
  const now = Date.now();
  if (c.src === 'level' && !R.passed && R.fs >= 5) res.push({ id: 't_level_stuck', text: levelTip(c.n) });
  // Kontext dieser Runde: viele 26er / 1-5
  const vs = (sess.v || []).filter(v => v.d === 3 && !v.b && (v.r == null || v.r > 100));
  if (vs.length >= 3 && vs.filter(v => v.s === 26 || (v.g && v.g.some(t => segNum(t) === 1 || segNum(t) === 5))).length / vs.length >= 0.4) {
    res.push({ id: 'ctx26', text: t('coach.ctx26') });
  }
  for (const r of coachRules()) {
    if (res.length >= 2) break;
    if (S.tipsShown[r.id] && now - S.tipsShown[r.id] < 7 * 864e5) continue;
    if (r.id === 't_26') { const k = res.findIndex(x => x.id === 'ctx26'); if (k >= 0) res.splice(k, 1); }
    S.tipsShown[r.id] = now;
    if (!noIntro()) tipRefSet(r.id);   // F13: nach 14–21 Tagen nachfragen, ob es geholfen hat
    res.push(r);
  }
  if (!res.length && c.src === 'level' && !R.passed && !R.aborted) res.push({ id: 'type', text: TYPE_TIPS[c.ltype] });
  return res.slice(0, 2);
}
function homeTip() {
  const la = lastActiveDays();
  if (la != null && la >= 3 && S.records.longestStreak && S.records.longestStreak.v >= 5) return t('tip.comeback');
  const r = coachRules();
  if (r.length) return r[0].text;
  const d = Math.floor(Date.now() / 864e5);
  return t('fact.' + (d % FACT_N + 1));
}

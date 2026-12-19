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
  return G ? JSON.parse(JSON.stringify({ ver: GAME_VER, cfg: G.cfg, events: G.events, mode: G.ui.mode, manual: G.ui.manual, t0: G.t0 })) : null;
}
function saveGame() { try { localStorage.setItem(GAME_KEY, JSON.stringify(gameSnap())); } catch (e) { setStoreState('broken'); } }
function clearGame() { try { localStorage.removeItem(GAME_KEY); } catch (e) { /* nichts zu tun */ } }
function newUi(mode) { return { mode: mode || S.profile.settings.defaultInput || 'visit', entry: '', mult: 'S', qpath: [], fb: null, manual: false, flash: null, err: '' }; }
function startGame(cfg) {
  closeLayer();
  G = { cfg, events: [], ui: newUi(), t0: Date.now(), finishing: null };
  replay(); saveGame();
  go('game');
}
/* Konfiguration eines gespeicherten Spiels aus vertrauenswürdigen Quellen neu aufbauen (Level-Tabelle, freeCfg) */
function cleanGameCfg(c) {
  if (!isObj(c)) return null;
  if (c.type === 'match') return cleanMatchCfg(c);
  if (c.src === 'level') {
    const n = c.n;
    return Number.isInteger(n) && n >= 1 && n <= LEVELS.length ? levelCfg(n) : null;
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
    default: return freeCfg(c.mode);
  }
}
let restoreFailed = false;
function restoreGame(snap) {
  if (!isObj(snap) || !Array.isArray(snap.events)) { restoreFailed = snap != null; return false; }
  if (snap.ver != null && snap.ver !== GAME_VER) { restoreFailed = true; return false; }
  const cfg = cleanGameCfg(snap.cfg);
  if (!cfg || !TYPES[cfg.type]) { restoreFailed = true; return false; }
  try {
    G = { cfg, events: cleanEvents(snap.events), ui: newUi(snap.mode === 'dart' || snap.mode === 'visit' ? snap.mode : null), t0: num(snap.t0, Date.now()), finishing: null };
    G.ui.manual = !!snap.manual;
    replay();
    return true;
  } catch (e) { G = null; restoreFailed = true; return false; }
}

/* =========================================================
   SPIEL-SCREEN
   ========================================================= */
function inputOf(ac) {
  const i = ac.params.input;
  if (ac.type === 'quiz') return 'quiz';
  if (i === 'visit') return G.ui.mode === 'dart' ? 'dart' : 'visit';
  if (i === 'hits_per_round' || ac.type === 'bobs27') return 'hpr';
  return i || 'visit';
}
function eyebrowOf(c) {
  if (c.src === 'level') return c.boss ? `Level ${c.n} · Boss` : `Level ${c.n} · Kapitel ${chapterOf(c.n) + 1}`;
  if (c.mode === 'x01') return `${c.params.start} · Leg ${todayLegs() + 1}`;
  return 'Training';
}
function todayLegs() {
  const t = dayKey();
  return S.sessions.filter(s => s.mode === 'x01' && dayKey(s.ts) === t).length;
}
function viewGame() {
  if (G.cfg.type === 'match') return viewMatch();
  const c = G.cfg, a = active(G.st, c), ac = a.c, as = a.st;
  // Finish-Bereich: automatisch auf Dart für Dart (solange nicht manuell umgestellt)
  if (ac.type === 'leg' && ac.params.input === 'visit' && !G.ui.manual && G.ui.mode === 'visit' && as.rem <= 40 && !as.checked) G.ui.mode = 'dart';
  const kind = inputOf(ac);
  const title = c.src === 'level' ? (c.boss ? c.title : TYPE_NAMES[c.ltype]) : c.title;
  const mic = DICT ? `<button class="icon-btn mic-btn ${dictOn ? 'on' : ''}" data-act="g.mic" aria-label="Spracheingabe" aria-pressed="${dictOn}">${icon('mic')}</button>` : '';
  let zone = '';
  if (ac.type === 'leg') zone = zoneX01(as, ac, c, kind);
  else if (ac.type === 'checkout') zone = zoneCheckout(as, ac, kind);
  else if (ac.type === 'quiz') zone = zoneQuiz(as, ac);
  else if (ac.type === 'bobs27') zone = zoneBobs(as, ac);
  else if (['target_hits', 'doubles_atc', 'double_hits'].includes(ac.type)) zone = zoneTarget(as, ac);
  else zone = zoneVisit(as, ac, kind);
  const showTask = !(c.mode === 'x01');
  const html = `
  <header class="topbar">
    <button class="icon-btn" data-act="g.close" aria-label="Spiel abbrechen">${icon('close')}</button>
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
  const gap = parseFloat(getComputedStyle(vl).rowGap) || 0, rh = vl.firstElementChild.offsetHeight, h = vl.clientHeight;
  if (!rh) return;
  const n = Math.max(0, Math.floor((h + gap) / (rh + gap)));
  vl.style.flex = 'none'; vl.style.marginTop = 'auto';
  vl.style.height = (n ? n * (rh + gap) - gap : 0) + 'px';
}
function boardTarget(ac, as) {
  if (ac.type === 'doubles_atc') { const t = ac.params.sequence[Math.min(as.prog, ac.params.sequence.length - 1)]; return t === 'BULL' ? ['OB', 'BULL'] : [t]; }
  if (ac.type === 'double_hits') return ac.params.target === 'BULL' ? ['BULL'] : [ac.params.target];
  if (ac.type === 'bobs27') { const t = ac.params.doubles[Math.min(as.r, ac.params.doubles.length - 1)]; return t === 'BULL' ? ['BULL'] : [t]; }
  const t = ac.params.target;
  if (t === 'BULL') return ['OB', 'BULL'];
  if (/^T/.test(t)) return [t];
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
  let txt = '', gl = '', gv = '', cells = [], ml = '', mr = '';
  const lpv = c.src === 'level' ? lp(c.n) : null;
  const bestR = lpv && lpv.best != null && !c.boss ? `Bestwert <b>${esc(metricLabel(c.pass, lpv.best))}</b>` : '';
  switch (ac.type) {
    case 'score_total': {
      const cur = sum(as.visits);
      txt = `<b>${s1} Punkte</b> mit ${p.visits * 3} Darts auf die 20.`;
      gl = 'Punkte'; gv = `${cur}<small> / ${s1}</small>`;
      for (let i = 0; i < p.visits; i++) cells.push(i < as.visits.length ? (as.visits[i] >= s1 / p.visits ? 'ok' : 'bad') : i === as.visits.length ? 'now' : '');
      ml = `Aufnahme <b>${Math.min(as.visits.length + 1, p.visits)}</b> von ${p.visits}`; mr = bestR || `Noch <b>${Math.max(0, s1 - cur)}</b>`;
      break;
    }
    case 'score_streak': {
      const r = runs(as.visits, p.min);
      txt = `<b>${p.run}× in Folge</b> mindestens ${p.min} Punkte werfen.`;
      gl = 'Ziel'; gv = `≥ ${p.min}`;
      for (let i = 0; i < p.maxVisits; i++) cells.push(i < as.visits.length ? (as.visits[i] >= p.min ? 'ok' : 'bad') : i === as.visits.length ? 'now' : '');
      ml = `Serie <b>${r.cur}</b> / ${p.run}${r.best > r.cur ? ` · beste ${r.best}` : ''}`; mr = `Aufnahmen übrig <b>${p.maxVisits - as.visits.length}</b>`;
      break;
    }
    case 'konstanz_count': {
      const cnt = as.visits.filter(s => s >= p.min).length;
      txt = `<b>${s1} von ${p.visits}</b> Aufnahmen mit mind. ${p.min} Punkten.`;
      gl = 'Treffer'; gv = `${cnt}<small> / ${s1}</small>`;
      for (let i = 0; i < p.visits; i++) cells.push(i < as.visits.length ? (as.visits[i] >= p.min ? 'ok' : 'bad') : i === as.visits.length ? 'now' : '');
      ml = `Aufnahme <b>${Math.min(as.visits.length + 1, p.visits)}</b> von ${p.visits}`; mr = `Ziel <b>≥ ${p.min}</b>`;
      break;
    }
    case 'score100': {
      const avg = as.visits.length ? sum(as.visits) / as.visits.length : null;
      txt = `<b>${p.visits} Aufnahmen</b> auf die ${p.target}. Jede Aufnahme eintragen.`;
      gl = 'Ø'; gv = fmt(avg);
      for (let i = 0; i < p.visits; i++) cells.push(i < as.visits.length ? (as.visits[i] >= 26 ? 'ok' : 'bad') : i === as.visits.length ? 'now' : '');
      ml = `Aufnahme <b>${Math.min(as.visits.length + 1, p.visits)}</b> von ${p.visits}`;
      mr = `60+ <b>${as.visits.filter(s => s >= 60).length}</b> · &lt;26 <b>${as.visits.filter(s => s < 26).length}</b>`;
      break;
    }
    case 'target_hits': {
      const m = metricOf(as, ac), tl = p.target === 'BULL' ? 'Bull' : p.target;
      if (p.scoring === 'hits') txt = `Triff <b>${s1 != null ? `mind. ${s1}× ` : ''}${tl}</b> mit ${p.darts} Darts. Nur Triple zählt.`;
      else txt = s1 != null ? `<b>${s1} Marks</b> mit ${p.darts} Darts auf ${p.target === 'BULL' ? 'das Bull' : 'die ' + tl}.` : `<b>${p.darts} Darts</b> auf ${p.target === 'BULL' ? 'das Bull' : 'die ' + tl}.`;
      gl = p.scoring === 'hits' ? 'Treffer' : 'Marks'; gv = s1 != null ? `${m}<small> / ${s1}</small>` : `${m}`;
      cells = perVisitCells(as.throws, p.darts, ch => ch.some(v => markVal(v, p) > 0));
      ml = `Dart <b>${Math.min(as.throws.length + 1, p.darts)}</b> von ${p.darts}`; mr = bestR;
      break;
    }
    case 'doubles_atc': {
      const seq = p.sequence, cur = seq[Math.min(as.prog, seq.length - 1)];
      if (c.free) {
        txt = `Alle Doppel <b>D1 bis Bull</b> der Reihe nach – so wenige Darts wie möglich.`;
        gl = 'Doppel'; gv = `${as.prog}<small> / ${seq.length}</small>`;
        cells = seq.map((_, i) => i < as.prog ? 'ok' : i === as.prog ? 'now' : '');
        ml = `Darts <b>${as.n}</b>`; mr = `Ziel <b>${cur === 'BULL' ? 'Bull' : cur}</b>`;
      } else {
        txt = `Ab D1 der Reihe nach – <b>mind. ${s1} Doppel</b> in ${p.darts} Darts.`;
        gl = 'Doppel'; gv = `${as.prog}<small> / ${s1}</small>`;
        cells = perVisitCells(as.throws, p.darts, ch => ch.some(Boolean));
        ml = `Dart <b>${Math.min(as.n + 1, p.darts)}</b> von ${p.darts}`; mr = `Ziel <b>${cur === 'BULL' ? 'Bull' : cur}</b>`;
      }
      break;
    }
    case 'double_hits': {
      const h = sum(as.throws);
      txt = s1 != null && !c.free ? `Triff <b>mind. ${s1}× ${p.target}</b> mit ${p.darts} Darts.` : `<b>${p.darts} Darts</b> auf ${p.target}. Gewertet wird die Quote.`;
      gl = 'Treffer'; gv = s1 != null && !c.free ? `${h}<small> / ${s1}</small>` : `${h}`;
      cells = perVisitCells(as.throws, p.darts, ch => ch.some(Boolean));
      ml = `Dart <b>${Math.min(as.throws.length + 1, p.darts)}</b> von ${p.darts}`;
      mr = as.throws.length ? `Quote <b>${fmt(h / as.throws.length * 100, 0)} %</b>` : bestR;
      break;
    }
    case 'checkout': {
      const okN = as.res.filter(r => r.ok).length;
      if (p.ladder) {
        txt = `Geschafft → <b>Ziel +1</b>, nicht geschafft → Ziel −1. ${p.rounds} Runden à ${p.dartsEach} Darts.`;
        gl = 'Ziel'; gv = `${as.starts[Math.min(as.i, as.starts.length - 1)]}`;
        for (let i = 0; i < p.rounds; i++) cells.push(i < as.res.length ? (as.res[i].ok ? 'ok' : 'bad') : i === as.res.length ? 'now' : '');
        ml = `Runde <b>${Math.min(as.i + 1, p.rounds)}</b> von ${p.rounds}`;
      } else {
        txt = c.src === 'level' || c.boss ? `Checke <b>${p.starts.join(', ')}</b> Double-Out. Je ${p.dartsEach} Darts.` : `<b>${p.starts.length} Reste</b> von ${p.range[0]} bis ${p.range[1]}. Je ${p.dartsEach} Darts.`;
        gl = 'Gecheckt'; gv = `${okN}<small> / ${s1 != null && !c.free ? s1 : p.starts.length}</small>`;
        for (let i = 0; i < p.starts.length; i++) cells.push(i < as.res.length ? (as.res[i].ok ? 'ok' : 'bad') : i === as.res.length ? 'now' : '');
        ml = `Zahl <b>${Math.min(as.i + 1, p.starts.length)}</b> von ${p.starts.length}`;
      }
      mr = `Darts <b>${as.used}</b> / ${p.dartsEach}`;
      break;
    }
    case 'leg': {
      if (p.maxDarts > 0) {
        txt = `<b>${p.start}</b> Double-Out in <b>max. ${p.maxDarts} Darts</b>.`;
        gl = 'Darts'; gv = `${as.darts}<small> / ${p.maxDarts}</small>`;
        const nv = Math.ceil(p.maxDarts / 3);
        for (let i = 0; i < nv; i++) cells.push(i < as.visits.length ? (as.visits[i].b ? 'bad' : 'ok') : i === as.visits.length ? 'now' : '');
        ml = `Aufnahme <b>${as.visits.length + 1}</b>`; mr = `Übrig <b>${Math.max(0, p.maxDarts - as.darts)}</b> Darts`;
      } else {
        txt = `Ein Leg <b>${p.start}</b> Double-Out – spiel ganz normal.`;
        gl = 'Ø'; gv = as.darts ? fmt((p.start - as.rem) / as.darts * 3) : '–';
        ml = `Darts <b>${as.darts}</b>`; mr = '';
      }
      break;
    }
    case 'bobs27': {
      const L = p.doubles.length, d = p.doubles[Math.min(as.r, L - 1)];
      txt = `Start 27. Pro Doppel 3 Darts: Treffer <b>+Wert</b>, kein Treffer <b>−Wert</b>.${pass ? ` Ziel: <b>${critText(pass, 0)}</b>.` : ''}`;
      gl = 'Score'; gv = `${as.score}`;
      for (let i = 0; i < L; i++) cells.push(i < as.hist.length ? (as.hist[i] > 0 ? 'ok' : 'bad') : i === as.hist.length ? 'now' : '');
      ml = `Runde <b>${Math.min(as.r + 1, L)}</b> von ${L}`; mr = `Aktuell <b>${d === 'BULL' ? 'Bull' : d}</b>`;
      break;
    }
    case 'quiz': {
      const okN = as.answers.filter(x => x.ok).length;
      txt = `Wie checkst du diese Zahl? <b>Tippe deinen Weg</b> (max. 3 Darts).`;
      gl = 'Richtig'; gv = `${okN}<small> / ${as.answers.length}</small>`;
      cells = p.nums.map((_, i) => i < as.answers.length ? (as.answers[i].ok ? 'ok' : 'bad') : i === as.answers.length ? 'now' : '');
      ml = `Frage <b>${Math.min(as.answers.length + 1, p.nums.length)}</b> von ${p.nums.length}`;
      mr = `Profi-Wege <b>${as.answers.filter(x => x.pro).length}</b>`;
      break;
    }
  }
  let stageLine = '';
  if (c.type === 'multi') {
    const n = c.params.stages.length;
    stageLine = `<div class="turns-meta" style="margin:0 0 8px"><span>${c.boss ? 'Stufe' : 'Schritt'} <b>${a.stage + 1}</b> von ${n} · ${esc(ac.title)}</span><span>${G.st.stg.map(s => s.stars == null ? icon('check') : '★'.repeat(s.stars)).join(' ')}</span></div>`;
  }
  return `<section class="task">${stageLine}
    <div class="row"><p>${txt}</p><div class="goal"><span class="eyebrow">${gl}</span><span class="num">${gv}</span></div></div>
    ${cells.length ? turnsHtml(cells) : ''}
    <div class="turns-meta"><span>${ml}</span><span>${mr}</span></div>
  </section>`;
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
  let h = '<div class="darts" aria-label="Darts dieser Aufnahme">';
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
    }).join('') + `<li class="now"><span class="num">${G.ui.entry || '–'}</span><span class="lbl">jetzt</span></li>`;
    return `<div class="visit">${entryHtml()}<ol class="tally" aria-label="Bisherige Aufnahmen">${tally}</ol>
      ${G.ui.err ? `<div class="hint bad">${esc(G.ui.err)}</div>` : `<div class="hint">${icon('info')}Summe der Aufnahme eintippen oder Schnelltaste</div>`}</div>`;
  }
  const pend = as.pend;
  let total = sum(pend.map(segVal)), dim = false, lastNote = '';
  if (!pend.length && as.last) { total = as.last.s; dim = true; lastNote = `Letzte Aufnahme: ${as.last.s}`; }
  return `<div class="visit"><div class="total num flashable ${dim ? 'dim' : ''} ${fl}">${total}<small>PKT</small></div>
    ${slotsHtml(pend)}
    <div class="hint">${icon('info')}${lastNote ? esc(lastNote) + ' · ' : ''}Lange halten auf einer Zahl = Triple</div></div>`;
}
function zoneX01(as, ac, c, kind) {
  const p = ac.params, compact = c.mode !== 'x01';
  const dartsLeft = 3 - as.vd;
  const sug = S.profile.settings.checkoutHint ? suggestion(as.rem, dartsLeft) : null;
  const pts = p.start - (as.vd ? as.vStart : as.rem);
  const avg = as.darts - as.vd > 0 ? pts / (as.darts - as.vd) * 3 : null;
  const hi = as.visits.reduce((m, v) => Math.max(m, v.s), 0);
  const list = as.visits.map((v, i) => `<div class="${i === as.visits.length - 1 ? 'last' : ''}"><span>#${i + 1} · <b class="${v.b ? 'b' : v.co ? 'c' : ''}">${v.b ? 'Überworfen' : v.s}</b>${v.g ? ' · ' + esc(v.g.map(t => t === 'BULL' ? 'Bull' : t === 'MISS' ? '0' : t[0] === 'S' ? t.slice(1) : t).join(' ')) : ''}</span><span>Rest ${v.b ? v.pre : v.co ? 0 : v.pre - v.s}</span></div>`).reverse().join('');
  const mid = kind === 'visit' ? entryHtml(true) : slotsHtml(as.cur);
  return `<div class="x01 ${compact ? 'compact' : ''} ${kind === 'dart' ? 'dart' : ''}">
    <div class="rest num flashable ${G.ui.flash ? 'flash-' + G.ui.flash : ''}" aria-label="Rest">${as.rem}</div>
    ${coHtml(sug)}
    ${mid}
    ${G.ui.err ? `<div class="hint bad">${esc(G.ui.err)}</div>` : ''}
    ${compact ? '' : `<div class="live"><div><b>${fmt(avg)}</b><span class="eyebrow">Ø 3-Dart</span></div><div><b>${as.darts}</b><span class="eyebrow">Darts</span></div><div><b>${hi || '–'}</b><span class="eyebrow">Höchste</span></div></div>`}
    <div class="vlist" aria-label="Aufnahmen">${list}</div>
  </div>`;
}
function zoneCheckout(as, ac, kind) {
  const dartsLeft = 3 - as.vd;
  const sug = suggestion(as.rem, dartsLeft);
  const last = !as.vd && as.last ? `<div class="hint ${as.last.b ? 'bad' : ''}">${icon('info')}${as.last.b ? `Überworfen – zurück auf ${as.rem}` : as.last.co ? 'Gecheckt!' : 'Letzte Aufnahme: ' + esc(as.last.g.join(' '))}</div>` : `<div class="hint">${icon('info')}Bust setzt auf den Stand vor der Aufnahme zurück</div>`;
  return `<div class="x01 compact">
    <span class="eyebrow" style="margin-top:6px">Rest</span>
    <div class="rest num flashable">${as.rem}</div>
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
    return `<div class="visit"><span class="eyebrow">Zahl</span><div class="total num">${fb.n}</div>
      <div class="darts">${[0, 1, 2].map(i => fb.path[i] ? segHtml(fb.path[i]) : '').join('')}</div>
      <div class="quiz-fb ${fb.ok ? 'ok' : 'bad'}"><b>${fb.ok ? (fb.pro ? 'Profi-Weg!' : 'Richtig') : 'Leider falsch'}</b>
      <span class="muted">${fb.ok ? (fb.pro ? 'Genau der Standard-Weg.' : esc(fb.note || 'Gültiger Weg.')) : `Deine Summe: ${fb.total}${fb.path.length && !isDbl(fb.path[fb.path.length - 1]) ? ', letzter Dart muss ein Doppel sein' : ''}.`}</span>
      <span class="co-chips">${rec && !fb.pro ? `<span class="note">Standard:</span>${routeChips(rec.split(' '))}` : ''}</span></div></div>`;
  }
  return `<div class="visit"><span class="eyebrow">Checke</span><div class="total num flashable">${n}</div>
    ${slotsHtml(G.ui.qpath)}
    <div class="hint">${icon('info')}Rest nach deinem Weg: ${n - sum(G.ui.qpath.map(segVal))}</div></div>`;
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
    const txt = typeof v === 'number' ? (v ? 'Hit' : '–') : (v === 'MISS' ? '–' : v === 'HIT' ? 'Hit' : v);
    return `<span class="${cls}">${esc(txt)}</span>`;
  }).join('');
  return `<div class="visit"><div class="target-zone"><svg class="mini-board" id="mini-board" aria-hidden="true"></svg>
    <div class="tz-info"><span class="eyebrow">Ziel</span><div class="tz-big num flashable">${bigHtml}</div></div></div>
    <div class="last-throws" aria-label="Letzte Würfe">${chips}</div></div>`;
}
function zoneBobs(as, ac) {
  const d = ac.params.doubles[Math.min(as.r, ac.params.doubles.length - 1)];
  return `<div class="visit"><div class="target-zone"><svg class="mini-board" id="mini-board" aria-hidden="true"></svg>
    <div class="tz-info"><span class="eyebrow">Score</span><div class="tz-big num flashable ${G.ui.flash ? 'flash-' + G.ui.flash : ''}">${as.score}</div>
    <span class="muted">${d === 'BULL' ? 'Bull' : d} · Wert ${dblValue(d)}</span></div></div>
    <div class="hint">${icon('info')}Treffer dieser Runde eintippen (3 Darts)</div></div>`;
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
function deckHtml(kind, ac, as) {
  const toggle = ac.params.input === 'visit'
    ? `<div class="seg" role="group" aria-label="Eingabemodus"><button aria-pressed="${kind === 'visit'}" data-act="g.mode" data-arg="visit">Summe</button><button aria-pressed="${kind === 'dart'}" data-act="g.mode" data-arg="dart">Dart für Dart</button></div>` : '';
  const undoKey = `<button class="key ghost wide" data-act="g.undo" aria-label="Rückgängig">${icon('undo')} Undo</button>`;
  if (kind === 'visit') {
    const x01 = ac.type === 'leg';
    const chips = (x01 ? SUM_CHIPS_X01 : SUM_CHIPS).map(v => `<button class="${HOT_CHIPS.includes(v) ? 'hot' : ''}" data-act="g.chip" data-arg="${v}">${v}</button>`).join('') + (x01 ? `<button class="bust" data-act="g.bust">Bust</button>` : '');
    return `<div class="deck">${toggle}<div class="chips" aria-label="Schnelltasten">${chips}</div>
      <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => `<button class="key n" data-act="g.digit" data-arg="${d}">${d}</button>`).join('')}
      <button class="key ghost" data-act="g.del" aria-label="${G.ui.entry ? 'Ziffer löschen' : 'Letzte Aufnahme rückgängig'}">${icon('undo')}</button>
      <button class="key n" data-act="g.digit" data-arg="0">0</button>
      <button class="key ok" data-act="g.ok" aria-label="Aufnahme bestätigen">${icon('check')}</button></div></div>`;
  }
  if (kind === 'dart' || kind === 'quiz') {
    const m = G.ui.mult, fav = kind === 'quiz' ? [] : favNums(ac, as);
    const lt = G.ui.lpT && G.ui.lpT.until > performance.now() ? G.ui.lpT.n : 0;   // Long-Press-Feedback übersteht Neuzeichnen
    const keys = Array.from({ length: 20 }, (_, i) => i + 1).map(n => `<button class="key n ${fav.includes(n) ? 'fav' : ''}${n === lt ? ' lp-t" data-lp="T' + n : ''}" data-act="g.num" data-arg="${n}">${n}</button>`).join('');
    const last = kind === 'quiz'
      ? (G.ui.fb ? `<button class="key ghost" data-act="g.undo" aria-label="Rückgängig">${icon('undo')}</button><button class="key ok" style="grid-column:span 4" data-act="g.qnext">${as.answers.length >= ac.params.nums.length ? 'Ergebnis' : 'Weiter'}</button>`
        : `<button class="key" data-act="g.tok" data-arg="25">25</button><button class="key" data-act="g.tok" data-arg="BULL">Bull</button><button class="key ghost" data-act="g.undo" aria-label="Rückgängig">${icon('undo')}</button><button class="key ok wide" data-act="g.qcheck">Prüfen</button>`)
      : `<button class="key" data-act="g.tok" data-arg="25">25</button><button class="key" data-act="g.tok" data-arg="BULL">Bull</button><button class="key ghost miss" data-act="g.tok" data-arg="MISS">Miss</button>${undoKey}`;
    return `<div class="deck">${toggle}
      <div class="mult-row" role="group" aria-label="Multiplikator">
        <button class="s" aria-pressed="${m === 'S'}" data-act="g.mult" data-arg="S">Single</button>
        <button class="d" aria-pressed="${m === 'D'}" data-act="g.mult" data-arg="D">Double</button>
        <button class="t" aria-pressed="${m === 'T'}" data-act="g.mult" data-arg="T">Triple</button>
      </div>
      <div class="keys" data-mult="${m}">${keys}${last}</div></div>`;
  }
  const big = (cols, btns) => `<div class="deck"><div class="big-keys" style="--cols:${cols}">${btns}</div><div class="undo-row">${undoKey.replace(' wide', '')}</div></div>`;
  if (kind === 'hit_sdt') return big(4, `<button class="key k-miss" data-act="g.hit" data-arg="MISS">0<small>Daneben</small></button><button class="key" data-act="g.hit" data-arg="S">S<small>Single</small></button><button class="key k-d" data-act="g.hit" data-arg="D">D<small>Double</small></button><button class="key k-t" data-act="g.hit" data-arg="T">T<small>Triple</small></button>`);
  if (kind === 'hit_bull') return big(3, `<button class="key k-miss" data-act="g.hit" data-arg="MISS">0<small>Daneben</small></button><button class="key" data-act="g.hit" data-arg="25">25<small>Single Bull</small></button><button class="key k-hit" data-act="g.hit" data-arg="BULL">50<small>Bull</small></button>`);
  if (kind === 'hit_miss') return big(2, `<button class="key k-miss" data-act="g.hit" data-arg="MISS">${icon('close')}<small>Daneben</small></button><button class="key k-hit" data-act="g.hit" data-arg="HIT">${icon('check')}<small>Treffer</small></button>`);
  if (kind === 'hpr') return big(4, [0, 1, 2, 3].map(h => `<button class="key ${h ? 'k-hit' : 'k-miss'}" data-act="g.hpr" data-arg="${h}">${h}<small>Treffer</small></button>`).join(''));
  return '';
}

/* =========================================================
   SPIEL: EINGABE
   ========================================================= */
function dispatch(ev) {
  if (!G || G.finishing) return;
  const mt = G.cfg.type === 'match';
  if (mt && !ev.bot && (G.ui.hold || G.cfg.players[G.st.cur].k === 'bot')) return;
  const before = G.cfg.type === 'multi' ? G.st.si : null;
  const lastBefore = mt ? G.st.lastV : active(G.st, G.cfg).st.last;
  G.events.push(ev);
  applyEv(G.st, ev, G.cfg);
  G.ui.err = '';
  const a = active(G.st, G.cfg);
  const lastAfter = mt ? G.st.lastV : a.st.last;
  if (lastAfter && lastAfter !== lastBefore && lastAfter.s != null) {
    const thr = visitThreshold(a.c);
    G.ui.flash = lastAfter.b ? 'bad' : thr != null ? (lastAfter.s >= thr ? 'ok' : 'bad') : null;
    if (lastAfter.s === 180) vib([20, 40, 20]); else vib(10);
  } else vib(10);
  if (ev.k === 'hit' || ev.k === 'hpr') G.ui.flash = null;
  saveGame();
  if (before != null && G.st.si !== before && !isDone(G.st, G.cfg)) {
    const s = G.st.stg[G.st.stg.length - 1];
    toast(`${G.cfg.boss ? 'Stufe' : 'Schritt'} ${before + 1} geschafft${s.stars != null ? ' · ' + '★'.repeat(s.stars) : ''}`);
  }
  if (isDone(G.st, G.cfg) && G.cfg.type !== 'quiz') {
    render();
    G.finishing = setTimeout(() => finishGame(false), 700);
    return;
  }
  render();
}
function undo() {
  if (!G) return;
  if (G.cfg.type === 'match') { if (G.finishing) { clearTimeout(G.finishing); G.finishing = null; } matchUndo(); return; }
  if (G.finishing) { clearTimeout(G.finishing); G.finishing = null; }
  if (G.cfg.type === 'quiz' && !G.ui.fb && G.ui.qpath.length) { G.ui.qpath.pop(); render(); return; }
  if (G.ui.entry) { G.ui.entry = G.ui.entry.slice(0, -1); render(); return; }
  if (!G.events.length) { toast('Nichts zum Rückgängigmachen'); return; }
  const ev = G.events.pop();
  if (ev.k === 'ans') G.ui.fb = null;
  replay(); saveGame(); vib(10);
  render();
}
function entryError(msg) { G.ui.err = msg; vib([30, 30, 30]); render(); setTimeout(() => { if (G && G.ui.err === msg) { G.ui.err = ''; } }, 1600); }
async function submitVisit(s, bustFlag = false) {
  if (!G || G.finishing) return;
  if (!bustFlag && (isNaN(s) || G.ui.entry === '' && s == null)) return entryError('Zahl eingeben');
  if (s > 180 || IMPOSSIBLE_VISITS.includes(s)) return entryError(`${s} ist mit 3 Darts nicht möglich`);
  const a = active(G.st, G.cfg);
  if (a.c.type === 'leg' && a.c.params.doubleOut === false) {
    const pre = a.st.rem;
    const ev = { k: 'visit', s };
    if (bustFlag || s > pre) { ev.b = true; ev.s = 0; if (!bustFlag) toast(`Überworfen – Rest bleibt ${pre}`); }
    else if (s === pre) {
      const cd = await ask({ title: 'Gecheckt!', text: `${pre} ausgemacht. Mit welchem Dart?`, opts: [1, 2, 3].map(v => ({ label: `Dart ${v}`, value: v })), cols: 3, buttons: [{ label: 'Abbrechen', value: null, kind: 'ghost' }] });
      if (cd == null) return;
      ev.cd = cd;
    }
    G.ui.entry = '';
    dispatch(ev);
    return;
  }
  if (a.c.type === 'leg') {
    const pre = a.st.rem, opened = a.st.opened !== false;
    const ev = { k: 'visit', s };
    let bust = !!bustFlag;
    if (!bust && (s > pre || pre - s === 1)) bust = true;
    if (bust) {
      ev.b = true; ev.s = 0;
      const max = dblMaxFor({ pre, bust: true, opened });
      if (max >= 1) {
        const r = await askDbl({ title: 'Überworfen', text: `Rest bleibt ${pre}. Wie viele Darts gingen aufs Doppel?`, max });
        if (!r) return;
        ev.dd = r.dd;
      } else toast(`Überworfen – Rest bleibt ${pre}`);
    } else if (s === pre) {
      const cds = CHECKOUTS[pre] && opened ? coDartOptions(pre) : [];
      if (!cds.length) return entryError(`${pre} ist nicht checkbar`);
      const r = await askDbl({ title: 'Gecheckt!', text: `${pre} ausgemacht.`, cds, maxFor: cd => dblMaxFor({ pre, co: true, cd }) });
      if (!r) return;
      ev.cd = r.cd; ev.dd = r.dd;
    } else {
      const max = dblMaxFor({ pre, s, opened });
      if (max >= 1) {
        const r = await askDbl({ title: 'Darts aufs Doppel?', text: `Rest war ${pre}, geworfen ${s}. Wie viele Darts gingen aufs Doppel?`, max });
        if (!r) return;
        ev.dd = r.dd;
      }
    }
    G.ui.entry = '';
    dispatch(ev);
    return;
  }
  G.ui.entry = '';
  dispatch({ k: 'visit', s });
}
/* Doppel-Abfrage: große Tasten, ein Tipp bestätigt. Beim Checkout zusätzlich die Dartzahl (im selben Dialog).
   o = { title, text, max, min, cds, maxFor, darts }  →  { cd, dd } | null (Zurück) */
function askDbl(o) {
  closeLayer();
  return new Promise(resolve => {
    dlgResolve = resolve;
    const layer = $('#layer');
    const scrim = document.createElement('div'); scrim.className = 'scrim';
    const d = document.createElement('div');
    d.className = 'dlg dbl-dlg'; d.setAttribute('role', 'alertdialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', o.title);
    let cd = o.cds ? (o.cds.length === 1 ? o.cds[0] : null) : null;
    const keys = () => {
      if (o.cds && cd == null) return '<p class="dbl-wait">Erst die Dartzahl wählen</p>';
      const max = o.cds ? o.maxFor(cd) : o.max, min = o.cds ? 1 : (o.min || 0);
      let h = '';
      for (let v = min; v <= max; v++) h += `<button class="key dkey" data-dd="${v}">${v}</button>`;
      return `<div class="dbl-keys" style="--n:${max - min + 1}">${h}</div>`;
    };
    const draw = () => {
      d.innerHTML = `<h2>${esc(o.title)}</h2>${o.text ? `<p>${esc(o.text)}</p>` : ''}${o.darts ? `<div class="dbl-darts">${o.darts}</div>` : ''}
        ${o.cds ? `<span class="eyebrow">Darts für den Checkout</span><div class="dbl-keys cd" style="--n:${o.cds.length}">${o.cds.map(v => `<button class="key ckey" data-cd="${v}" aria-pressed="${cd === v}">${v} ${v === 1 ? 'Dart' : 'Darts'}</button>`).join('')}</div>
        <span class="eyebrow">davon aufs Doppel</span>` : '<span class="eyebrow">Darts aufs Doppel</span>'}
        ${keys()}
        <div class="acts"><button class="btn ghost" data-back>${icon('undo')}Zurück</button></div>`;
      const f = d.querySelector('[data-dd]') || d.querySelector('[data-cd]');
      if (f) setTimeout(() => f.focus({ preventScroll: true }), 30);
    };
    d.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.cd) { cd = +b.dataset.cd; vib(8); draw(); return; }
      if (b.dataset.dd != null) { done({ cd, dd: +b.dataset.dd }); return; }
      if (b.hasAttribute('data-back')) done(null);
    });
    function done(v) {
      if (dlgResolve !== resolve) return;
      dlgResolve = null; scrim.remove(); d.remove(); resolve(v);
    }
    draw();
    layer.append(scrim, d);
  });
}
async function dartToken(tok, prevMult) {
  // → true, wenn der Dart eingetragen wurde (false: ignoriert oder im Doppel-Dialog „Zurück“)
  if (!G || G.finishing || $('#layer .dlg')) return false;
  const a = active(G.st, G.cfg);
  if (a.c.type === 'quiz') {
    if (G.ui.fb) return false;
    if (tok === 'MISS') return false;
    if (G.ui.qpath.length >= 3) { toast('Maximal 3 Darts'); return false; }
    G.ui.qpath.push(tok); vib(10); render(); return true;
  }
  if (a.c.type === 'leg' && !a.st.checked) {
    if (isMatch() && (G.ui.hold || G.cfg.players[G.st.cur].k === 'bot')) return false;
    const pv = x01DartPreview(a.st, tok, a.c);
    if (pv.ends && pv.cand >= 1) {
      const g0 = G;
      const h = pv.hit ? 1 : 0;
      const darts = pv.darts.map((x, i) => `<span class="${pv.hit && i === pv.darts.length - 1 ? 'h' : x.t ? 'c' : ''}">${esc(tokLabel(x.g))}</span>`).join('');   // grün: Doppel stand, voll: Treffer
      const r = await askDbl({ title: pv.hit ? 'Gecheckt!' : pv.bust ? 'Überworfen' : 'Darts aufs Doppel?',
        text: pv.hit ? 'Wie viele Darts gingen insgesamt aufs Doppel (inkl. Treffer)?' : 'Wie viele Darts gingen aufs Doppel?', darts, min: h, max: h + pv.cand });
      if (!r || G !== g0) {
        if (G && G === g0 && prevMult) G.ui.mult = prevMult;    // „Zurück“: exakt wie vorher, auch der S/D/T-Umschalter
        if (G) render();
        return false;
      }
      dispatch({ k: 'dart', seg: tok, dd: r.dd - h });
      return true;
    }
  }
  dispatch({ k: 'dart', seg: tok });
  return true;
}
function pressNum(n, forceMult) {
  const prev = G.ui.mult, m = forceMult || prev;
  G.ui.mult = 'S';
  dartToken(m + n, prev);
}
function quizCheck() {
  if (!G.ui.qpath.length) { toast('Erst einen Weg eintippen'); return; }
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
  if (!G) return;
  const lvlGame = G.cfg.src === 'level', mt = G.cfg.type === 'match';
  const has = G.events.length > 0;
  const r = await ask(mt ? {
    title: 'Match abbrechen?',
    text: has ? 'Das Match wird ohne Sieger beendet. Deine eigenen Würfe zählen trotzdem für die Statistik.' : 'Es wurde noch nichts geworfen.',
    buttons: [{ label: 'Weiterspielen', value: false, kind: 'primary' }, { label: 'Match beenden', value: true, kind: 'danger' }]
  } : {
    title: lvlGame ? 'Level abbrechen?' : 'Training beenden?',
    text: lvlGame ? (has ? 'Der Versuch zählt als nicht bestanden. Deine geworfenen Darts zählen trotzdem fürs Tagesziel.' : 'Du hast noch nichts eingetragen – es wird nichts gezählt.') : (has ? 'Deine bisherigen Würfe werden gespeichert und fließen in die Statistik ein.' : 'Es wurde noch nichts eingetragen.'),
    buttons: [{ label: 'Weiterspielen', value: false, kind: 'primary' }, { label: lvlGame ? 'Abbrechen' : (has ? 'Beenden & speichern' : 'Beenden'), value: true, kind: 'danger' }]
  });
  if (r) finishGame(true);
}

/* =========================================================
   SPIEL BEENDEN → ERGEBNIS
   ========================================================= */
const RECORDS = {
  highVisit: { label: 'Höchste Aufnahme', f: v => fmtI(v) },
  best501Avg: { label: 'Bester Ø (501-Leg)', f: v => fmt(v) },
  bestF9: { label: 'Bester First-9-Ø', f: v => fmt(v) },
  fewest501: { label: 'Kürzestes 501-Leg', f: v => v + ' Darts', min: true },
  highFinish: { label: 'Höchstes Finish', f: v => fmtI(v) },
  most180: { label: 'Meiste 180er pro Session', f: v => fmtI(v) },
  bobs27: { label: "Bob's 27 Highscore", f: v => fmtI(v) },
  atcDarts: { label: 'Doppel-Runde (wenigste Darts)', f: v => v + ' Darts', min: true },
  ladder121: { label: '121-Leiter: höchstes Ziel', f: v => fmtI(v) },
  score100_20: { label: 'Scoring-Drill 20 (Ø)', f: v => fmt(v) },
  score100_19: { label: 'Scoring-Drill 19 (Ø)', f: v => fmt(v) },
  quiz: { label: 'Checkout-Quiz', f: v => v + '/10' },
  longestStreak: { label: 'Längster Streak', f: v => v + ' Tage' }
};
function setRecord(R, key, v) {
  if (v == null || !isFinite(v) || v <= 0) return;
  const cur = S.records[key], min = RECORDS[key].min;
  if (!cur || (min ? v < cur.v : v > cur.v)) {
    if (cur) R.newRecords.push({ key, v, prev: cur.v });
    S.records[key] = { v, ts: Date.now(), prev: cur ? cur.v : null };
  }
}
function finishGame(aborted) {
  if (!G) return;
  clearTimeout(G.finishing); G.finishing = null;
  if (G.cfg.type === 'match') clearBotTimers();
  const c = G.cfg, st = G.st, log = st.log;
  if (aborted && (G.events.length === 0 || (c.type === 'match' && log.darts === 0 && !st.hist.length))) { clearGame(); G = null; go(c.src === 'level' ? 'path' : 'train'); return; }
  const snapshot = JSON.stringify(S);
  const value = aborted ? null : metricOf(st, c);
  const now = Date.now();
  const R = { cfg: c, aborted, value, snapshot, game: gameSnap(), newRecords: [], tips: [], xp: 0, st };
  let stars = null, passed = null;
  if (c.src === 'level') { stars = aborted ? 0 : starsFor(c.pass, value); passed = stars > 0; }
  if (c.type === 'match') { finishMatch(R, aborted); passed = R.passedMatch; }
  R.stars = stars; R.passed = c.type === 'match' ? null : passed;
  const sm = summarize(log, { lv: passed && c.src === 'level' ? 1 : 0 });
  R.sm = sm;
  let xp = log.darts + (c.type === 'match' && passed ? 25 : 0);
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
    if (c.mode === 'bobs') setRecord(R, 'bobs27', value);
    if (c.mode === 'atc') setRecord(R, 'atcDarts', value);
    if (c.mode === 'ladder') setRecord(R, 'ladder121', value);
    if (c.mode === 'score100' && c.params.visits >= 33) setRecord(R, 'score100_' + c.params.target, value);
    if (c.mode === 'quiz') setRecord(R, 'quiz', value);
  }
  xp += 25 * R.newRecords.length;
  S.profile.xp = (S.profile.xp || 0) + xp; R.xp = xp;
  const label = resultLabel(c, st, value, aborted);
  R.label = label;
  const sess = { id: uid(), ts: now, mode: c.src === 'level' ? 'level' : c.mode, n: c.n || null, t: c.title, sm,
    v: log.sv.map(v => { const o = { s: v.s, d: v.d }; if (v.r != null) o.r = v.r; if (v.b) o.b = 1; if (v.g) o.g = v.g; return o; }),
    res: { value, stars, passed, label, ab: aborted ? 1 : 0 } };
  if (c.mode === 'score100') sess.tg = c.params.target;
  if (c.src === 'level') sess.lt = c.ltype;
  if (c.type === 'match') {
    const me = R.match.find(m => m.k === 'me');
    sess.res.value = aborted || !me ? null : me.avg;
    sess.res.passed = passed;
    sess.mf = formatText(c.params).slice(0, 40);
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
  if (c.src === 'free' && !aborted) S.lastTrain[c.mode] = label;
  if (c.mode === 'placement' && !aborted) {
    const leg = st.subs[0], dh = st.subs[1];
    const avg = leg.darts ? (501 - leg.rem) / leg.darts * 3 : 0;
    const d16 = dh && dh.throws.length ? sum(dh.throws) / dh.throws.length * 100 : null;
    S.profile.placement = { avg, d16, start: placementLevel(avg), ts: now };
    R.placement = S.profile.placement;
  }
  R.tips = pickTips(c, R, sess);
  commit();
  const si = streakInfo();
  const tmp = { newRecords: [] };
  setRecord(tmp, 'longestStreak', si.best);
  if (tmp.newRecords.length) { R.newRecords.push(...tmp.newRecords); }
  commit();
  R.streak = si;
  clearGame();
  G = null; RES = R;
  if (passed) vib([20, 40, 20]);
  go('result');
}
function resultLabel(c, st, v, aborted) {
  if (c.src === 'level') return aborted ? 'abgebrochen' : metricLabel(c.pass, v);
  if (c.type === 'match') return matchLabel(c, st, aborted);
  const log = st.log;
  switch (c.mode) {
    case 'x01': { const s = summarize(log); return avgOf(s) != null ? fmt(avgOf(s)) + ' Ø' : '–'; }
    case 'atc': return v != null ? v + ' Darts' : st.prog + ' Doppel';
    case 'drill': return v != null ? fmt(v, 0) + ' %' : '–';
    case 'bobs': return fmtI(v ?? st.score) + ' Pkt';
    case 'ladder': return v ? 'bis ' + v : '–';
    case 'random': return (v ?? st.res.filter(r => r.ok).length) + '/' + c.params.starts.length;
    case 'score100': return v != null ? fmt(v) + ' Ø' : '–';
    case 'quiz': return (v ?? st.answers.filter(a => a.ok).length) + '/10';
    case 'warmup': return log.darts + ' Darts';
    case 'placement': return S.profile.placement ? 'Level ' + S.profile.placement.start : '–';
  }
  return '';
}
function roundStat(R) {
  const sm = R.sm;
  const a = avgOf(sm);
  if (a != null) return { v: fmt(a), l: 'Ø dieser Runde' };
  const dp = dblPct(sm);
  if (dp) return { v: fmt(dp.p, 0) + '<small>%</small>', l: 'Doppel-Quote' };
  return { v: fmtI(sm.d), l: 'Darts' };
}
function tile(l, v, pill = '') { return `<div class="tile"><span class="eyebrow">${l}${pill}</span><span class="v num">${v}</span></div>`; }
function resultTiles(R) {
  const c = R.cfg, st = R.st, sm = R.sm, log = st.log;
  if (c.src === 'level') {
    const rs = roundStat(R);
    const goal = c.pass.metric === 'allStages' ? '1 ★' : (c.pass.op === '<=' ? '≤ ' : '≥ ') + c.pass.stars[0];
    return tile('Dein Wert', esc(R.aborted ? '–' : metricLabel(c.pass, R.value))) + tile('Ziel', esc(goal)) + tile(rs.l, rs.v) +
      tile('Bestwert', esc(R.best != null ? metricLabel(c.pass, R.best) : '–'), R.newBest ? '<span class="pill brass">Neu</span>' : '');
  }
  const dp = dblPct(sm);
  const rec = k => S.records[k] ? RECORDS[k].f(S.records[k].v) : '–';
  switch (c.mode) {
    case 'x01': {
      const L = st.checked;
      return tile('Darts', st.darts) + tile('3-Dart-Ø', fmt(avgOf(sm))) + tile('First 9', st.nv >= 3 ? fmt(st.f9 / 3) : '–') + tile('Checkout', coPct(sm) != null ? fmt(coPct(sm), 0) + '<small>%</small>' : (L ? '–' : 'offen'));
    }
    case 'atc': return tile('Darts', st.n) + tile('Doppel', `${st.prog}<small>/21</small>`) + tile('Quote', dp ? fmt(dp.p, 0) + '<small>%</small>' : '–') + tile('Bestwert', esc(rec('atcDarts')));
    case 'drill': return tile('Treffer', `${sum(st.throws)}<small>/${st.throws.length}</small>`) + tile('Quote', R.value != null ? fmt(R.value, 0) + '<small>%</small>' : '–') + tile('Doppel', esc(c.params.target)) + tile('Gesamt-Quote', esc(dblTotal(c.params.target)));
    case 'bobs': return tile('Endscore', fmtI(st.out ? 0 : st.score)) + tile('Runden', `${st.rounds}<small>/21</small>`) + tile('Doppel-Quote', dp ? fmt(dp.p, 0) + '<small>%</small>' : '–') + tile('Highscore', esc(rec('bobs27')));
    case 'ladder': return tile('Höchstes Ziel', R.value || '–') + tile('Gecheckt', `${st.res.filter(r => r.ok).length}<small>/${st.res.length}</small>`) + tile('Doppel-Quote', dp ? fmt(dp.p, 0) + '<small>%</small>' : '–') + tile('Rekord', esc(rec('ladder121')));
    case 'random': return tile('Gecheckt', `${st.res.filter(r => r.ok).length}<small>/${st.res.length}</small>`) + tile('Darts', st.log.darts) + tile('Doppel-Quote', dp ? fmt(dp.p, 0) + '<small>%</small>' : '–') + tile('Bereich', `${c.params.range[0]}–${c.params.range[1]}`);
    case 'score100': {
      const v = st.visits;
      return tile('3-Dart-Ø', fmt(R.value)) + tile('60+', v.filter(s => s >= 60).length) + tile('100+', v.filter(s => s >= 100).length) + tile('Ausrutscher &lt;26', v.filter(s => s < 26).length);
    }
    case 'quiz': return tile('Richtig', `${st.answers.filter(a => a.ok).length}<small>/${st.answers.length}</small>`) + tile('Profi-Wege', st.answers.filter(a => a.pro).length) + tile('Bereich', `${c.params.range[0]}–${c.params.range[1]}`) + tile('Rekord', esc(rec('quiz')));
    case 'warmup': {
      const m = i => st.stg[i] ? st.stg[i].v : '–';
      return tile('Marks 20', m(0)) + tile('Marks 19', m(1)) + tile('D16 / D20', `${m(2)}<small> / </small>${m(3)}`) + tile('Bull-Marks', m(4));
    }
    case 'placement': {
      const p = R.placement;
      return p ? tile('3-Dart-Ø', fmt(p.avg)) + tile('D16-Quote', p.d16 != null ? fmt(p.d16, 0) + '<small>%</small>' : '–') + tile('Startlevel', p.start) + tile('Darts', log.darts) : tile('Darts', log.darts);
    }
  }
  return tile('Darts', log.darts);
}
function dblTotal(t) { const a = periodSm(null).dbl[t]; return a && a[0] ? `${fmt(a[1] / a[0] * 100, 0)} % (${a[0]})` : '–'; }
function viewResult() {
  if (RES.cfg.type === 'match') return viewMatchResult();
  const R = RES, c = R.cfg, level = c.src === 'level';
  let ic = 'check', cls = '', h = 'Fertig!', sub = esc(c.title);
  if (level) {
    if (R.passed) { h = R.wasPassed ? 'Wieder geschafft!' : 'Geschafft!'; }
    else { ic = 'close'; cls = 'bad'; h = R.aborted ? 'Abgebrochen' : 'Knapp daneben'; }
    sub = `Level ${c.n} · ${esc(c.title)}`;
  } else { cls = 'neutral'; ic = R.aborted ? 'close' : 'trophy'; h = R.aborted ? 'Beendet' : 'Fertig!'; }
  const recs = R.newRecords.map(r => `<div>${icon('trophy')}<span>${RECORDS[r.key].label}</span><div style="border:0;padding:0;display:block;text-align:right"><b>${esc(RECORDS[r.key].f(r.v))}</b><small>vorher ${esc(RECORDS[r.key].f(r.prev))}</small></div></div>`).join('');
  const tips = R.tips.map(t => `<section class="card tip-card coach">${icon('info')}<div><span class="t">Coach</span><p>${esc(t.text)}</p></div></section>`).join('');
  const next = level && R.passed && c.n < LEVELS.length;
  const pl = R.placement;
  const plCard = pl ? `<section class="card"><span class="eyebrow">Einstufung</span><p style="font-size:15px;margin-bottom:12px">Mit Ø ${fmt(pl.avg)} passt dein Niveau zu <b>Level ${pl.start}</b>. Der Pfad startet trotzdem bei 1 – du kannst die leichteren Level überspringen.</p>
    ${pl.start > 1 ? `<button class="btn secondary small" data-act="skipToRes" data-arg="${pl.start}">${icon('skip')}Level 1–${pl.start - 1} überspringen</button>` : '<p class="muted" style="font-size:14px">Starte am besten bei Level 1.</p>'}</section>` : '';
  let actions;
  if (level) {
    actions = R.passed
      ? `<div class="btn-row"><button class="btn secondary" data-act="res.again">${icon('refresh')}Nochmal</button>${next ? `<button class="btn primary" data-act="res.next">Weiter${icon('chev')}</button>` : `<button class="btn primary" data-act="nav" data-arg="path">Zum Pfad</button>`}</div>`
      : `<div class="btn-row"><button class="btn secondary" data-act="nav" data-arg="path">Zum Pfad</button><button class="btn primary" data-act="res.again">${icon('refresh')}Nochmal</button></div>`;
  } else {
    actions = `<div class="btn-row"><button class="btn secondary" data-act="nav" data-arg="${c.mode === 'placement' ? 'home' : 'train'}">Fertig</button><button class="btn primary" data-act="res.again">${icon('refresh')}${c.mode === 'x01' ? 'Nächstes Leg' : 'Nochmal'}</button></div>`;
  }
  const fix = !R.aborted && R.game && R.game.events.length ? `<button class="btn ghost" data-act="res.fix">${icon('undo')}Letzte Eingabe korrigieren</button>` : '';
  return `<div class="result">
    <div class="res-head">
      <div class="res-icon ${cls}">${icon(ic)}</div>
      <h1>${h}</h1><p>${sub}</p>
      ${level ? `<div class="big-stars" aria-label="${R.stars} von 3 Sternen">${starSvg(R.stars >= 1)}${starSvg(R.stars >= 2)}${starSvg(R.stars >= 3)}</div>` : ''}
      <span class="pill brass">+${fmtI(R.xp)} XP · Rang ${rank(S.profile.xp)}</span>
    </div>
    <div class="tiles">${resultTiles(R)}</div>
    ${recs ? `<section class="card"><span class="eyebrow">Neuer Rekord</span><div class="rec-list">${recs}</div></section>` : ''}
    ${plCard}
    ${tips}
    <div class="res-actions">${actions}${fix}</div>
  </div>`;
}
function resultFix() {
  const R = RES;
  if (!R || !R.game) return;
  S = migrate(JSON.parse(R.snapshot));
  commit();
  restoreGame(R.game);
  G.events.pop();
  replay(); saveGame();
  RES = null;
  go('game');
  toast('Letzte Eingabe entfernt');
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
    out.push({ id: 't_26', text: 'Viele Darts landen auf 1 und 5. Das ist normal – die 20 ist schmal. Teste eine Session auf die 19 (Nachbarn 7 und 3 kosten weniger). Wenn dein 19er-Schnitt mindestens so gut ist, nimm die 19 als Ausweich-Ziel.' });
  }
  if (darts20.length >= 90) {
    const s1 = share(1), s5 = share(5);
    if (s5 >= 0.08 && s5 >= 2 * s1) out.push({ id: 't_left_right', text: `Du streust deutlich nach links (5: ${fmt(s5 * 100, 0)} %, 1: ${fmt(s1 * 100, 0)} %). Prüf deine Stand-Position und ob der Ellbogen gerade nach vorn geht.` });
    else if (s1 >= 0.08 && s1 >= 2 * s5) out.push({ id: 't_left_right', text: `Du streust deutlich nach rechts (1: ${fmt(s1 * 100, 0)} %, 5: ${fmt(s5 * 100, 0)} %). Prüf deine Stand-Position und ob der Ellbogen gerade nach vorn geht.` });
  }
  // t_switch19
  const s100 = t => sess.filter(s => s.mode === 'score100' && s.tg === t && s.res && s.res.value != null).map(s => s.res.value);
  const a19 = s100('19'), a20 = s100('20');
  if (a19.length >= 2 && a20.length >= 2) {
    const d = sum(a19) / a19.length - sum(a20) / a20.length;
    if (d > 3) out.push({ id: 't_switch19', text: `Auf die 19 scorst du im Schnitt ${fmt(d)} Punkte mehr als auf die 20. Probier sie im Match.` });
  }
  // t_fav_double
  const dbls = Object.entries(all.dbl).filter(([, a]) => a[0] >= 20).map(([t, a]) => ({ t, p: a[1] / a[0] * 100 })).sort((x, y) => y.p - x.p);
  if (dbls.length >= 3) {
    const b = dbls[0], w = dbls[dbls.length - 1];
    out.push({ id: 't_fav_double', text: `Dein bestes Doppel ist ${b.t} (${fmt(b.p, 0)} %). Plane Checkouts so, dass du dort landest. Schwächstes Doppel: ${w.t} (${fmt(w.p, 0)} %) – dafür lohnt sich ein Doppel-Drill.` });
  }
  const avg = avgOf(all), co = coPct(all);
  if (avg != null && co != null && all.coD >= 30 && co < avg / 2) out.push({ id: 't_double_weak', text: `Deine Doppel bremsen dich mehr als dein Scoring (Checkout ${fmt(co, 0)} % bei Ø ${fmt(avg)}). Mach heute Bob's 27 statt Scoring.` });
  if (avg != null && co != null && all.coD >= 30 && all.pd >= 150 && co >= 30 && avg < 45) out.push({ id: 't_scoring_weak', text: 'Deine Doppel sind solide – mehr Punkte bringt jetzt Scoring: der Scoring-Drill auf die 20.' });
  // t_first9_drop
  const f9 = f9Of(all);
  if (all.f9n >= 5 && f9 != null && avg != null && f9 - avg >= 12) out.push({ id: 't_first9_drop', text: `Start stark (First 9: ${fmt(f9)}), dann Einbruch (Ø ${fmt(avg)}). Achte im Leg auf die gleiche Routine pro Aufnahme: atmen, gleicher Stand.` });
  // t_odd_left (dart-Eingabe, Checkout-Situationen)
  let sit = 0, odd = 0;
  for (const v of allVisits) {
    if (!v.g || v.r == null || v.r > 60) continue;
    sit++;
    let r = v.r, isOdd = false;
    for (let i = 0; i < v.g.length - 1; i++) { r -= segVal(v.g[i]); if (r > 0 && r <= 40 && r % 2 === 1) isOdd = true; }
    if (isOdd) odd++;
  }
  if (sit >= 20 && odd / sit >= 0.3) out.push({ id: 't_odd_left', text: 'Du lässt oft ungerade Reste stehen. Wähle den Setup-Dart so, dass ein gerades Doppel bleibt (z. B. 32, 40, 16).' });
  // t_bogey
  const legSess = sess.filter(s => s.mode === 'x01' || s.lt === 'leg').slice(-10);
  const bog = legSess.flatMap(s => s.v || []).filter(v => v.r != null && !v.b && BOGEYS.includes(v.r - v.s)).length;
  if (bog >= 3) out.push({ id: 't_bogey', text: '159, 162, 163, 165, 166, 168 und 169 sind nicht checkbar. Spiel im 170er-Bereich vorher auf einen checkbaren Rest (z. B. 19 statt 20).' });
  // t_bust
  const near = allVisits.filter(v => v.r != null && v.r <= 40);
  if (near.length >= 15 && near.filter(v => v.b).length / near.length >= 0.2) out.push({ id: 't_bust', text: 'Viele Busts im Finish: Bei ungeradem Rest erst mit einem Single auf ein Doppel stellen, nicht direkt aufs Doppel gehen.' });
  // t_consistency
  if (all.sv >= 50 && all.lo / all.sv >= 0.25) out.push({ id: 't_consistency', text: 'Jede vierte Aufnahme liegt unter 26. Ziel: weniger Tiefschläge statt mehr 100er – Konstanz-Level wiederholen.' });
  return out;
}
function pickTips(c, R, sess) {
  const res = [];
  const now = Date.now();
  if (c.src === 'level' && !R.passed && R.fs >= 5) res.push({ id: 't_level_stuck', text: levelTip(c.n) });
  // Kontext dieser Runde: viele 26er / 1-5
  const vs = (sess.v || []).filter(v => v.d === 3 && !v.b && (v.r == null || v.r > 100));
  if (vs.length >= 3 && vs.filter(v => v.s === 26 || (v.g && v.g.some(t => segNum(t) === 1 || segNum(t) === 5))).length / vs.length >= 0.4) {
    res.push({ id: 'ctx26', text: 'Die 20 ist nur ca. 3 cm breit – 1 und 5 sind normal. Halte die Wurfhand ruhig und zähl die 26 als solide Aufnahme.' });
  }
  for (const r of coachRules()) {
    if (res.length >= 2) break;
    if (S.tipsShown[r.id] && now - S.tipsShown[r.id] < 7 * 864e5) continue;
    S.tipsShown[r.id] = now;
    res.push(r);
  }
  if (!res.length && c.src === 'level' && !R.passed && !R.aborted) res.push({ id: 'type', text: TYPE_TIPS[c.ltype] });
  return res.slice(0, 2);
}
function homeTip() {
  const la = lastActiveDays();
  if (la != null && la >= 3 && S.records.longestStreak && S.records.longestStreak.v >= 5) return 'Kurz-Session reicht: 5 Minuten Aufwärm-Routine halten den Rhythmus.';
  const r = coachRules();
  if (r.length) return r[0].text;
  const d = Math.floor(Date.now() / 864e5);
  return FACTS[d % FACTS.length];
}

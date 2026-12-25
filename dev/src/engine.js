/* =========================================================
   SPIEL-ENGINE
   Jeder Spieltyp ist ein Reducer über eine Liste von Eingabe-Events.
   Undo = letztes Event entfernen + neu abspielen (deterministisch).
   Events: {k:'visit', s, dd?, cd?, b?, nd?} | {k:'dart', seg, dd?, nd?} | {k:'hit', v} | {k:'hpr', h} | {k:'ans', path}
   nd = 1: Doppel-Darts dieser Aufnahme nicht erfasst (Doppelquote „Nur Checkout“/„Aus“, Gäste ohne Abfrage).
   Dann fließt die Aufnahme weder in Doppel- noch in Checkout-Quote; ein Checkout zählt nur als Chance genutzt (coU).
   ========================================================= */
function newLog() { return { darts: 0, sv: [], dbl: [], coL: 0, coD: 0, coC: 0, coU: 0, legs: [], fin: [] }; }
const TYPES = {};
function mkState(cfg, log) {
  const st = { log: log || newLog(), pend: [], last: null };
  Object.assign(st, TYPES[cfg.type].init(cfg, st));
  return st;
}
const applyEv = (st, ev, cfg) => TYPES[cfg.type].apply(st, ev, cfg);
const isDone = (st, cfg) => TYPES[cfg.type].done(st, cfg);
const metricOf = (st, cfg) => TYPES[cfg.type].metric(st, cfg);

/* Aufnahme aus Summe ODER aus 3 Einzeldarts */
function takeVisit(st, ev) {
  if (ev.k === 'visit') { st.log.darts += 3; return { s: clamp(ev.s | 0, 0, 180), d: 3 }; }
  if (ev.k === 'dart') {
    st.pend.push(ev.seg); st.log.darts++;
    if (st.pend.length === 3) { const g = st.pend; st.pend = []; return { s: sum(g.map(segVal)), d: 3, g }; }
  }
  return null;
}
function logVisit(st, v) { st.log.sv.push({ s: v.s, d: v.d, r: null, b: false, g: v.g }); st.last = v; }
function runs(visits, min) {
  let cur = 0, best = 0;
  for (const s of visits) { if (s >= min) { cur++; best = Math.max(best, cur); } else cur = 0; }
  return { cur, best };
}
const visitType = (extra) => Object.assign({
  init: () => ({ visits: [] }),
  apply(st, ev) { const v = takeVisit(st, ev); if (v) { st.visits.push(v.s); logVisit(st, v); } }
}, extra);

TYPES.score_total = visitType({
  done: (st, c) => st.visits.length >= c.params.visits,
  metric: st => sum(st.visits)
});
TYPES.score_streak = visitType({
  done(st, c) {
    const p = c.params, { cur, best } = runs(st.visits, p.min), left = p.maxVisits - st.visits.length;
    if (left <= 0 || best >= p.run + 2) return true;
    if (best < p.run && left < p.run - cur) return true;          // rechnerisch unmöglich
    if (best >= p.run && cur + left <= best) return true;         // keine Verbesserung mehr möglich
    return false;
  },
  metric: (st, c) => runs(st.visits, c.params.min).best
});
TYPES.konstanz_count = visitType({
  done(st, c) {
    const p = c.params, cnt = st.visits.filter(s => s >= p.min).length, left = p.visits - st.visits.length;
    return left <= 0 || (c.pass && cnt + left < c.pass.stars[0]);
  },
  metric: (st, c) => st.visits.filter(s => s >= c.params.min).length
});
TYPES.score100 = visitType({
  done: (st, c) => st.visits.length >= c.params.visits,
  metric: st => st.visits.length ? sum(st.visits) / st.visits.length : null
});

function markVal(v, p) {
  if (p.scoring === 'hits') return v === 'HIT' ? 1 : 0;
  if (p.target === 'BULL') return v === 'BULL' ? 2 : v === '25' ? 1 : 0;
  return { S: 1, D: 2, T: 3 }[v] || 0;
}
TYPES.target_hits = {
  init: () => ({ throws: [] }),
  apply(st, ev) { if (ev.k !== 'hit') return; st.throws.push(ev.v); st.log.darts++; },
  done: (st, c) => st.throws.length >= c.params.darts,
  metric: (st, c) => sum(st.throws.map(v => markVal(v, c.params)))
};
TYPES.doubles_atc = {
  init: () => ({ prog: 0, n: 0, throws: [] }),
  apply(st, ev, c) {
    if (ev.k !== 'hit') return;
    const t = c.params.sequence[st.prog], h = ev.v === 'HIT';
    st.log.dbl.push([t, h]); st.log.darts++; st.n++; st.throws.push(h ? 1 : 0);
    if (h) st.prog++;
  },
  done: (st, c) => st.prog >= c.params.sequence.length || (c.params.darts > 0 && st.n >= c.params.darts),
  metric: (st, c) => c.free ? (st.prog >= c.params.sequence.length ? st.n : null) : st.prog
};
TYPES.double_hits = {
  init: () => ({ throws: [] }),
  apply(st, ev, c) {
    if (ev.k !== 'hit') return;
    const h = ev.v === 'HIT';
    st.throws.push(h ? 1 : 0); st.log.dbl.push([c.params.target, h]); st.log.darts++;
  },
  done: (st, c) => st.throws.length >= c.params.darts,
  metric: (st, c) => c.free ? (st.throws.length ? sum(st.throws) / st.throws.length * 100 : null) : sum(st.throws)
};

/* Checkout-Training: Level-Typ, 121-Leiter, Zufalls-Checkouts */
TYPES.checkout = {
  init(c) {
    const st = { i: 0, starts: c.params.starts.slice(), used: 0, vd: 0, cur: [], res: [] };
    st.rem = st.starts[0]; st.vStart = st.rem;
    return st;
  },
  apply(st, ev, c) {
    if (ev.k !== 'dart' || st.i >= st.starts.length) return;
    const seg = ev.seg, pre = st.rem;
    if (st.vd === 0) { st.vStart = pre; st.cur = []; st.curChk = []; if (CHECKOUTS[pre]) st.log.coC++; }
    if (!st.curChk) st.curChk = [];
    st.cur.push(seg); st.vd++; st.used++; st.log.darts++;
    // Doppel-Versuche wie im x01-Leg: Treffer sofort, Fehlwürfe mit checkbarem Rest erst am Ende der Aufnahme
    // nach der Antwort ev.dd (fehlt sie: alter Spielstand → alle wie bisher); ev.nd → nicht erfasst.
    const tgt = dblTarget(pre), hit = !!tgt && seg === tgt, nd = !!ev.nd;
    st.curChk.push(tgt && !hit ? tgt : null);
    if (hit && !nd) { st.log.coD++; st.log.dbl.push([tgt, true]); }
    const take = () => {
      const cand = st.curChk.filter(Boolean);
      const n = nd ? 0 : ev.dd == null ? cand.length : clamp(ev.dd | 0, 0, cand.length);
      for (const t of cand.slice(cand.length - n)) { st.log.coD++; st.log.dbl.push([t, false]); }
      st.curChk = [];
    };
    const nr = pre - segVal(seg);
    if (nr === 0 && isDbl(seg)) {
      take();
      if (nd) st.log.coU++; else st.log.coL++;
      st.log.fin.push(st.vStart);
      st.last = { g: st.cur, co: true }; st.vd = 0;
      coFinishTarget(st, true, c);
      return;
    }
    if (nr < 0 || nr <= 1) {                       // Bust: Rest zurück, Rest-Darts der Aufnahme verfallen
      take();
      st.rem = st.vStart; st.used += 3 - st.vd;
      st.last = { g: st.cur, b: true }; st.vd = 0;
    } else {
      st.rem = nr;
      if (st.vd === 3) { take(); st.last = { g: st.cur }; st.vd = 0; }
    }
    if (st.used >= c.params.dartsEach) { if (st.curChk.length) take(); st.vd = 0; coFinishTarget(st, false, c); }
  },
  done: st => st.i >= st.starts.length,
  metric: (st, c) => c.params.ladder ? st.res.filter(r => r.ok).reduce((m, r) => Math.max(m, r.start), 0) : st.res.filter(r => r.ok).length
};
function coFinishTarget(st, ok, c) {
  st.res.push({ start: st.starts[st.i], ok, darts: st.used });
  st.i++; st.used = 0; st.vd = 0; st.cur = [];
  if (c.params.ladder && st.res.length < c.params.rounds) {
    const prev = st.starts[st.i - 1];
    st.starts.push(ok ? prev + 1 : Math.max(c.params.start, prev - 1));
  }
  if (st.i < st.starts.length) { st.rem = st.starts[st.i]; st.vStart = st.rem; }
}

/* x01-Leg (Level-Typ "leg" und freies 501/301) */
TYPES.leg = {
  init: c => ({ rem: c.params.start, darts: 0, visits: [], vd: 0, cur: [], curChk: [], vStart: c.params.start, checked: false, f9: 0, nv: 0, opened: !c.params.doubleIn }),
  apply(st, ev, c) {
    if (st.checked) return;
    if (ev.k === 'visit') x01Visit(st, ev, c);
    else if (ev.k === 'dart') x01Dart(st, ev.seg, c, ev);
  },
  done: (st, c) => st.checked || (c.params.maxDarts > 0 && st.darts >= c.params.maxDarts && st.vd === 0),
  metric: st => st.checked ? st.darts : null
};
function x01Visit(st, ev, c) {
  if (st.vd > 0) return;
  const pre = st.rem;
  if (CHECKOUTS[pre]) st.log.coC++;
  let s = clamp(ev.s | 0, 0, 180);   // rohe Events nie außerhalb 0–180
  const dOut = c.params.doubleOut !== false;
  const wasOpen = st.opened;
  if (!st.opened && s > 0) st.opened = true;
  const bust = !!ev.b || s > pre || (dOut && pre - s === 1);
  const co = !bust && s === pre;
  const d = co ? clamp(ev.cd || 3, 1, 3) : 3;
  const nd = !!ev.nd && dOut;
  const dd = dOut && !nd ? clamp(ev.dd || 0, co ? 1 : 0, d) : 0;
  st.log.coD += dd;
  // Ziel-Doppel nur eintragen, wenn es eindeutig ist (sonst nur Quote, nicht Heatmap)
  const known = dblTarget(pre) && wasOpen && ((co && d === 1) || (!co && !bust && s === 0)) ? dblTarget(pre) : null;
  for (let i = 0; i < dd; i++) st.log.dbl.push([known, co && i === dd - 1]);
  if (bust) s = 0;
  st.darts += d; st.log.darts += d;
  commitX01(st, { s, d, b: bust, co, pre, nd }, c);
}
function x01Dart(st, seg, c, ev = {}) {
  const pre = st.rem;
  if (st.vd === 0) { st.vStart = pre; st.cur = []; st.curChk = []; if (CHECKOUTS[pre]) st.log.coC++; }
  st.cur.push(seg); st.vd++; st.darts++; st.log.darts++;
  const dOut = c.params.doubleOut !== false;
  const tgt = dOut && st.opened ? dblTarget(pre) : null;
  let val = segVal(seg);
  if (!st.opened) { if (isDbl(seg)) st.opened = true; else val = 0; }
  const nr = pre - val;
  const hit = !!tgt && nr === 0 && seg === tgt;
  st.curChk.push(tgt && !hit ? tgt : null);
  const nd = !!ev.nd && dOut;
  if (hit && !nd) { st.log.coD++; st.log.dbl.push([tgt, true]); }
  const take = () => {
    // Darts mit checkbarem Rest, die nicht trafen: wie viele davon gingen aufs Doppel?
    // ev.dd = Antwort des Spielers (nur Fehlwürfe), fehlt sie (Bot, alter Spielstand) → alle. ev.nd → nicht erfasst.
    const cand = [];
    st.curChk.forEach(t => { if (t) cand.push(t); });
    const n = nd ? 0 : ev.dd == null ? cand.length : clamp(ev.dd | 0, 0, cand.length);
    for (const t of cand.slice(cand.length - n)) { st.log.coD++; st.log.dbl.push([t, false]); }
    const g = st.cur; st.vd = 0; st.cur = []; st.curChk = []; return g;
  };
  if (nr === 0 && (isDbl(seg) || !dOut)) { const g = take(); commitX01(st, { s: st.vStart, d: g.length, b: false, co: true, pre: st.vStart, g, nd }, c); return; }
  if (nr < 0 || (dOut && nr <= 1)) { const g = take(); commitX01(st, { s: 0, d: g.length, b: true, co: false, pre: st.vStart, g }, c); return; }
  st.rem = nr;
  if (st.vd === 3) { const g = take(); commitX01(st, { s: st.vStart - nr, d: 3, b: false, co: false, pre: st.vStart, g }, c); }
}
/* ---------------------------------------------------------
   Doppel-Abfrage: wie viele Darts einer Aufnahme KÖNNEN aufs Doppel gegangen sein?
   Brute-Force über alle Dart-Folgen (Miss, S/D/T 1–20, 25, Bull), die zur Eingabe passen.
   Ein Dart zählt, wenn der Rest VOR ihm mit einem Dart checkbar war (gerade ≤ 40 oder 50).
   o = { pre, s, bust, co, cd, dOut, opened, k }  →  Maximum, −1 = keine passende Folge.
   --------------------------------------------------------- */
const ALL_SEGS = ['MISS', '25', 'BULL'].concat(...Array.from({ length: 20 }, (_, i) => ['S' + (i + 1), 'D' + (i + 1), 'T' + (i + 1)]));
function dblMaxFor(o) {
  const pre = o.pre, s = o.s || 0, bust = !!o.bust, co = !!o.co, k = clamp(o.k || 3, 1, 3), cd = co ? clamp(o.cd || 3, 1, k) : k;
  if (o.dOut === false) return 0;
  let best = -1;
  const rec = (rem, op, i, cnt, sc) => {
    if (best >= k) return;
    if (i === k) { if (!bust && !co && sc === s) best = Math.max(best, cnt); return; }
    const c2 = cnt + (op && dblTarget(rem) ? 1 : 0);
    for (const seg of ALL_SEGS) {
      let v = segVal(seg), op2 = op;
      if (!op2) { if (isDbl(seg)) op2 = true; else v = 0; }
      const nr = rem - v;
      if (nr === 0 && isDbl(seg) && op2) { if (co && i + 1 === cd) best = Math.max(best, c2); continue; }
      if (nr <= 1) { if (bust) best = Math.max(best, c2); continue; }
      if (co && i + 1 >= cd) continue;
      if (!bust && !co && sc + v > s) continue;
      rec(nr, op2, i + 1, c2, sc + v);
    }
  };
  rec(pre, o.opened !== false, 0, 0, 0);
  return best;
}
/* Mögliche Dartzahlen für einen Checkout von pre (Summen-Eingabe) */
const coDartOptions = (pre, o = {}) => [1, 2, 3].filter(cd => dblMaxFor({ ...o, pre, co: true, cd }) >= 1);
/* Dart-für-Dart: Vorschau, was der nächste Dart auslöst (für die Doppel-Frage VOR dem Eintragen) */
function x01DartPreview(st, seg, c) {
  const dOut = c.params.doubleOut !== false, pre = st.rem;
  const tgt = dOut && st.opened !== false ? dblTarget(pre) : null;   // Checkout-Training: kein opened → offen
  let val = segVal(seg), op = st.opened !== false;
  if (!op) { if (isDbl(seg)) op = true; else val = 0; }
  const nr = pre - val;
  const co = nr === 0 && (isDbl(seg) || !dOut);
  const bust = !co && (nr < 0 || (dOut && nr <= 1));
  const ends = co || bust || st.vd + 1 >= 3 || (c.type === 'checkout' && st.used + 1 >= c.params.dartsEach);
  const hit = !!tgt && co && seg === tgt;
  const darts = (st.vd ? st.cur.map((g, i) => ({ g, t: st.curChk[i] })) : []).concat([{ g: seg, t: tgt && !hit ? tgt : null }]);
  const cand = darts.filter(d => d.t);
  return { ends, co, bust, hit, cand: cand.length, darts };
}
function commitX01(st, v, c) {
  st.log.sv.push({ s: v.s, d: v.d, r: v.pre, b: v.b, g: v.g });
  if (st.nv < 3) st.f9 += v.s;
  st.nv++;
  st.visits.push(v);
  st.last = v;
  if (v.co) { st.rem = 0; st.checked = true; if (v.nd) st.log.coU++; else st.log.coL++; st.log.fin.push(v.pre); }
  else st.rem = v.b ? v.pre : v.pre - v.s;
  if (!c.params.team && (st.checked || (c.params.maxDarts > 0 && st.darts >= c.params.maxDarts))) {      // 2 gegen 2: Ein Leg gehört beiden, also keine Leg-Kennzahlen und -Rekorde
    st.log.legs.push({ start: c.params.start, darts: st.darts, checked: st.checked, f9: st.f9, f9n: st.nv });
  }
}

/* Bob's 27 */
const dblValue = d => d === 'BULL' ? 50 : 2 * +d.slice(1);
TYPES.bobs27 = {
  init: c => ({ score: c.params.start, r: 0, rounds: 0, out: false, hist: [] }),
  apply(st, ev, c) {
    if (ev.k !== 'hpr' || st.out || st.r >= c.params.doubles.length) return;
    const d = c.params.doubles[st.r], w = dblValue(d), h = clamp(ev.h, 0, 3);
    st.score += h ? h * w : -w;
    st.log.darts += 3;
    for (let i = 0; i < 3; i++) st.log.dbl.push([d, i < h]);
    st.hist.push(h);
    st.r++;
    if (st.score <= 0) st.out = true; else st.rounds++;
  },
  done: (st, c) => st.out || st.r >= c.params.doubles.length,
  metric: (st, c) => (c.pass && c.pass.metric === 'roundsSurvived') ? st.rounds : (st.out ? 0 : st.score)
};

/* Checkout-Quiz */
const COMMON_DOUBLES = ['D20', 'D16', 'D8', 'D10', 'D18', 'D12', 'D4', 'BULL'];
function judgeQuiz(n, path) {
  const toks = (path || []).filter(validToken).filter(t => t !== 'MISS').slice(0, 3);
  const total = sum(toks.map(segVal));
  const ok = toks.length >= 1 && total === n && isDbl(toks[toks.length - 1]);
  const pro = ok && toks.join(' ') === CHECKOUTS[n];
  let note = '';
  if (ok && !pro) {
    const r = coRoute(n);
    if (r && toks.length > r.length) note = t('quiz.fewer');
    else if (!COMMON_DOUBLES.includes(toks[toks.length - 1])) note = t('quiz.common');
  }
  return { n, path: toks, ok, pro, total, note };
}
TYPES.quiz = {
  init: () => ({ answers: [] }),
  apply(st, ev, c) { if (ev.k !== 'ans') return; const n = c.params.nums[st.answers.length]; if (n == null) return; st.answers.push(judgeQuiz(n, ev.path)); },
  done: (st, c) => st.answers.length >= c.params.nums.length,
  metric: st => st.answers.filter(a => a.ok).length
};

/* Mehrstufig: Boss, Aufwärmen, Einstufung */
TYPES.multi = {
  init: (c, st) => ({ si: 0, subs: [mkState(c.params.stages[0], st.log)], stg: [], failed: false }),
  apply(st, ev, c) {
    const stages = c.params.stages;
    if (st.failed || st.si >= stages.length) return;
    const sc = stages[st.si], sub = st.subs[st.si];
    applyEv(sub, ev, sc);
    if (isDone(sub, sc)) {
      const v = metricOf(sub, sc);
      const stars = sc.pass ? starsFor(sc.pass, v) : null;
      st.stg.push({ v, stars });
      if (c.boss && stars === 0) { st.failed = true; return; }
      st.si++;
      if (st.si < stages.length) st.subs.push(mkState(stages[st.si], st.log));
    }
  },
  done: (st, c) => st.failed || st.si >= c.params.stages.length,
  metric: (st) => st.failed ? 0 : (st.stg.length ? Math.min(...st.stg.map(s => s.stars == null ? 3 : s.stars)) : 0)
};
/* Match: 2–8 Spieler (Du, Gäste, Bots), Legs/Sets, Anwurf wechselt pro Leg.
   Der Log des Hauptspielers ist st.log → nur seine Würfe fließen in die Statistik. */
const matchLegCfg = c => ({ type: 'leg', params: { start: c.params.start, maxDarts: 0, doubleOut: c.params.dOut !== false, doubleIn: !!c.params.dIn, input: 'visit', ...(c.params.team ? { team: 1 } : {}) } });
/* 2 gegen 2 (params.team, X01 und Cricket): Spieler 1 und 3 gegen 2 und 4, jedes Team teilt sich den Punktestand. Würfe, Schnitt und Doppel zählen weiter je Spieler. */
const isTeam = c => !!(c.params && c.params.team);
const sameSide = (c, a, b) => a === b || (isTeam(c) && a >= 0 && b >= 0 && a % 2 === b % 2);
const sideName = (c, i, f = p => p.nm) => isTeam(c) ? [i % 2, i % 2 + 2].map(k => f(c.players[k])).join(' & ') : f(c.players[i]);
const legsNeed = p => p.fmt === 'ft' ? p.legs : Math.ceil(p.legs / 2);
const setsNeed = p => p.sets > 0 ? Math.ceil(p.sets / 2) : 0;
TYPES.match = {
  init(c, st) {
    const n = c.players.length, lc = matchLegCfg(c);
    const logs = c.players.map(p => p.k === 'me' ? st.log : newLog());
    const first = clamp(c.params.first | 0, 0, n - 1);
    return { lc, logs, n, pl: logs.map(l => mkState(lc, l)), legW: Array(n).fill(0), setW: Array(n).fill(0),
      legStarter: first, setStarter: first, cur: first, legNo: 1, setNo: 1, hist: [], done: false, winner: null, lastV: null, legWins: [] };
  },
  apply(st, ev, c) {
    if (st.done || (ev.k !== 'visit' && ev.k !== 'dart')) return;
    const i = st.cur, ls = st.pl[i], nv = ls.visits.length;
    TYPES.leg.apply(ls, ev, st.lc);
    if (ls.visits.length === nv) return;
    const v = ls.visits[ls.visits.length - 1];
    st.lastV = { pi: i, s: v.s, b: v.b, co: v.co, pre: v.pre, g: v.g, d: v.d };
    st.hist.push({ pi: i, s: v.s, b: !!v.b, co: !!v.co, pre: v.pre, d: v.d, g: v.g, leg: st.legNo, set: st.setNo });
    if (isTeam(c)) st.pl.forEach((p, j) => { if (j !== i && sameSide(c, i, j)) { p.rem = ls.rem; p.opened = ls.opened; } });
    if (!ls.checked) { st.cur = (i + 1) % st.n; return; }
    // Leg gewonnen
    st.legWins.push(i);
    if (!isTeam(c)) st.pl.forEach((p, j) => { if (j !== i) st.logs[j].legs.push({ start: c.params.start, darts: p.darts, checked: false, f9: p.f9, f9n: p.nv }); });
    const mine = a => a.forEach((x, j) => { if (sameSide(c, i, j)) a[j]++; });
    mine(st.legW);
    const P = c.params;
    if (P.sets > 0) {
      if (st.legW[i] >= legsNeed(P)) {
        mine(st.setW);
        if (st.setW[i] >= setsNeed(P)) { st.done = true; st.winner = i; return; }
        st.legW = st.legW.map(() => 0); st.setNo++;
        // neues Set: Anwurf hat der Nächste nach dem Anwerfer des letzten Sets
        st.setStarter = (st.setStarter + 1) % st.n;
        st.legStarter = (st.setStarter + st.n - 1) % st.n;
      }
    } else if (st.legW[i] >= legsNeed(P)) { st.done = true; st.winner = i; return; }
    st.legNo++;
    st.legStarter = (st.legStarter + 1) % st.n;
    st.cur = st.legStarter;
    st.pl = st.logs.map(l => mkState(st.lc, l));
  },
  done: st => st.done,
  metric: st => st.winner
};
/* Match-Statistik pro Spieler aus der Aufnahmen-Historie */
function matchStats(st, c) {
  return c.players.map((p, i) => {
    const h = st.hist.filter(x => x.pi === i);
    let pts = 0, d = 0, f9 = 0, f9n = 0, h100 = 0, h140 = 0, h180 = 0, hf = 0;
    const perLeg = {};
    for (const x of h) {
      pts += x.co ? x.pre : x.s; d += x.d;
      const k = x.leg; perLeg[k] = (perLeg[k] || 0) + 1;
      if (perLeg[k] <= 3) { f9 += x.co ? x.pre : x.s; f9n += x.d; }
      if (x.s >= 100) h100++; if (x.s >= 140) h140++; if (x.s === 180) h180++;
      if (x.co && x.pre > hf) hf = x.pre;
    }
    // laufendes Leg: angefangene Aufnahme nicht mitzählen
    let da = 0, dh = 0;
    for (const [, hit] of st.logs[i].dbl) { da++; if (hit) dh++; }
    return { nm: p.nm, k: p.k, avg: d ? pts / d * 3 : null, f9: f9n ? f9 / f9n * 3 : null, dq: da ? dh / da * 100 : null, da, dh,
      h100, h140, h180, hf, legs: st.legWins.filter(w => sameSide(c, w, i)).length, sets: st.setW[i], pts, d, w: st.winner != null && sameSide(c, st.winner, i), v: h.map(x => x.b ? -1 : x.s) };
  });
}
/* aktiver (innerster) Zustand + Konfiguration */
function active(st, c) {
  if (c.type === 'match') return { st: st.pl[st.cur], c: st.lc, stage: null, pi: st.cur };
  if (c.type === 'multi') {
    const i = Math.min(st.si, c.params.stages.length - 1);
    return { st: st.subs[i], c: c.params.stages[i], stage: i };
  }
  if (c.type === 'party' && st.subs) return { st: st.subs[st.cur], c: st.sc, stage: null, pi: st.cur };   // Phase G: Solo-Zustand des Spielers am Zug
  return { st, c, stage: null };
}

/* =========================================================
   KONFIGURATIONEN
   ========================================================= */
function levelCfg(n) {
  const L = lvl(n);
  return { src: 'level', n, type: L.type === 'boss' ? 'multi' : L.type, ltype: L.type, boss: L.type === 'boss',
    title: L.title, desc: L.desc, params: L.params, pass: L.pass };
}
function randCheckouts(lo, hi, count) {
  const pool = [];
  for (let v = lo; v <= hi; v++) if (CHECKOUTS[v]) pool.push(v);
  const out = [];
  for (let i = 0; i < count; i++) out.push(pool[Math.floor(Math.random() * pool.length)]);
  return out;
}
const FREE_META = {
  x01: { get name() { return t('st.x01'); }, icon: 'target' },
  atc: { get name() { return t('st.atc'); }, icon: 'ring' },
  drill: { get name() { return t('st.drill'); }, icon: 'ring' },
  bobs: { get name() { return t('st.bobs'); }, icon: 'trophy' },
  ladder: { get name() { return t('st.ladder'); }, icon: 'bolt' },
  random: { get name() { return t('st.random'); }, icon: 'bolt' },
  score100: { get name() { return t('st.score'); }, icon: 'chart' },
  quiz: { get name() { return t('st.quiz'); }, icon: 'brain' },
  warmup: { get name() { return t('st.warmup'); }, icon: 'flame' },
  placement: { get name() { return t('st.place'); }, icon: 'scale' },
  tech: { get name() { return t('sch.title'); }, icon: 'flag' }   // Phase K: Übungen der Technik-Schule
};
/* Titel stehen auch in Verlauf und laufendem Spiel: immer in der kanonischen Fassung (stored), Anzeige über loc() */
function freeCfg(mode, o = {}) { return stored(() => freeCfgOf(mode, o)); }
function freeCfgOf(mode, o) {
  const base = { src: 'free', mode, free: true, title: FREE_META[mode].name };
  switch (mode) {
    case 'x01': return { ...base, type: 'leg', title: String(o.start || 501), params: { start: o.start || 501, maxDarts: 0, doubleOut: true, input: 'visit' } };
    case 'atc': return { ...base, type: 'doubles_atc', title: t('st.atc.t'), params: { darts: 0, sequence: ALL_DOUBLES.slice(), input: 'hit_miss' } };
    case 'drill': return { ...base, type: 'double_hits', title: t('st.drill.t', { n: o.target || 'D16' }), params: { target: o.target || 'D16', darts: o.darts || 30, input: 'hit_miss' } };
    case 'bobs': return { ...base, type: 'bobs27', title: t('st.bobs'), params: { doubles: ALL_DOUBLES.slice(), start: 27, input: 'hits_per_round' } };
    case 'ladder': return { ...base, type: 'checkout', title: t('st.ladder'), params: { starts: [121], start: 121, dartsEach: 9, rounds: 10, ladder: true, input: 'dart' } };
    case 'random': {
      const [lo, hi] = o.range || [61, 100];
      return { ...base, type: 'checkout', title: t('st.random.t', { lo, hi }), params: { starts: randCheckouts(lo, hi, 10), dartsEach: 6, range: [lo, hi], input: 'dart' } };
    }
    case 'score100': {
      const t = o.target || '20', v = o.visits || 33;
      return { ...base, type: 'score100', title: tx('st.score.t', { a: v * 3, b: t }), params: { target: t, visits: v, input: 'visit' } };
    }
    case 'quiz': {
      const [lo, hi] = o.range || [2, 170];
      return { ...base, type: 'quiz', title: t('st.quiz.t', { lo, hi }), params: { nums: randCheckouts(lo, hi, 10), range: [lo, hi], input: 'dart' } };
    }
    case 'warmup': return { ...base, type: 'multi', title: t('st.warmup'), params: { stages: [
      { type: 'target_hits', title: t('st.wu.20'), params: { target: '20', darts: 9, scoring: 'marks', input: 'hit_sdt' } },
      { type: 'target_hits', title: t('st.wu.19'), params: { target: '19', darts: 9, scoring: 'marks', input: 'hit_sdt' } },
      { type: 'double_hits', title: t('st.wu.d16'), params: { target: 'D16', darts: 6, input: 'hit_miss' } },
      { type: 'double_hits', title: t('st.wu.d20'), params: { target: 'D20', darts: 6, input: 'hit_miss' } },
      { type: 'target_hits', title: t('st.wu.bull'), params: { target: 'BULL', darts: 3, scoring: 'marks', input: 'hit_bull' } }
    ] } };
    case 'tech': return techCfg(base, o.k);
    case 'placement': {
      const leg = title => ({ type: 'leg', title, params: { start: 501, maxDarts: 0, doubleOut: true, input: 'visit' } });
      // legacy: laufender Test aus älteren Versionen (1 Leg + 10 Darts auf D16) wird unverändert zu Ende gespielt
      if (o.legacy) return { ...base, type: 'multi', title: t('st.place'), params: { stages: [leg(t('st.leg1')), { type: 'double_hits', title: t('st.d16'), params: { target: 'D16', darts: 10, input: 'hit_miss' } }] } };
      const d = ALL_DOUBLES.includes(o.target) ? o.target : 'D16', dn = d === 'BULL' ? 'Bull' : d;
      return { ...base, type: 'multi', title: t('st.place'), params: { target: d, stages: [leg(t('pt.leg', { i: 1 })), leg(t('pt.leg', { i: 2 })),
        { type: 'double_hits', title: t('pt.dbl', { d: dn }), params: { target: d, darts: 15, input: 'hit_miss' } }] } };
    }
  }
  return null;
}
/* Einstufung: größtes n mit A(n) ≤ Avg·0,95, abgerundet auf Zehnerblock+1 (auch in den Meister-Modus, dort ist ab Level 520 Ø 95 erreicht) */
const levelForAvg = avg => { let best = 1; for (let n = 1; n <= 520; n++) if (levelAvg(n) <= avg) best = n; return best; };
function placementLevel(avg) {
  const best = levelForAvg(avg * 0.95);
  return Math.max(1, Math.floor((best - 1) / 10) * 10 + 1);
}

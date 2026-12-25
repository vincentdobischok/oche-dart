/* =========================================================
   PHASE D – SPIELMODI (Engine)
   Ein gemeinsamer Spieltyp TYPES.party für alle rundenbasierten Modi mit 1–8 Spielern
   (Du, Gäste, Profile, Bots). Regeln je Modus in PR[mode]. Wie alle Typen ein Reducer über Events:
   {k:'dart', seg, bot?, x?, y?} und (nur Konter-Check, Scoring-Aufnahme) {k:'visit', s}.
   Wichtig: Diese Modi schreiben NIE in log.sv / log.dbl / log.co* – 3-Dart-Ø, Doppel- und Checkout-Quote
   der X01-Statistik bleiben unverfälscht. Gezählt werden nur die Darts (Tagesziel, XP);
   modusspezifische Kennzahlen landen als additive Zähler in sm.q (siehe partyQ).
   ========================================================= */
const PARTY_MODES = ['cricket', 'clock', 'halveit', 'shanghai', 'killer', 'konter', 'droute'];
const PM_MIN = { cricket: 2, clock: 1, halveit: 1, shanghai: 1, killer: 2, konter: 2, droute: 1 };
const PM_MAX = { konter: 4 };
const pmMax = m => PM_MAX[m] || 8;
/* Phase G: Trainingsspiele gegeneinander. Eigene Liste, weil sie (anders als PARTY_MODES) die Solo-Regeln der Engine
   je Spieler nutzen und die eigenen Würfe wie im Solo-Spiel in Doppelquote, Aufnahmen und Rekorde zählen.
   Allein laufen sie unverändert als Solo-Typ (freeCfg); als Party-Typ erst ab 2 Spielern. */
const VS_MODES = ['bobs', 'drill', 'atc', 'ladder', 'random', 'score100'];
const isVs = m => VS_MODES.includes(m);
VS_MODES.forEach(m => { PM_MIN[m] = 2; });
const CR_T = [20, 19, 18, 17, 16, 15, 25];
const HALVE_T = ['15', '16', 'D', '17', '18', 'T', '19', '20', 'B'];
const KONTER_B = [[2, 40], [41, 80], [81, 120], [121, 170]];
/* Doppel-Route: Vorlagen (Standard: Runde A D20→D10→D5, Runde B D16→D8→D4, abwechselnd) */
const ROUTE_TPL = { std: [['D20', 'D10', 'D5'], ['D16', 'D8', 'D4']], d18: [['D18', 'D9']], d12: [['D12', 'D6', 'D3']], d20: [['D20', 'D10', 'D5']], d16: [['D16', 'D8', 'D4']] };
const ROUTE_MAX = 6;

/* Segment → { n: 1–20 | 25, m: 1–3 }, MISS → null */
function segNM(seg) {
  if (seg === 'BULL') return { n: 25, m: 2 };
  if (seg === '25') return { n: 25, m: 1 };
  const m = /^([SDT])(\d{1,2})$/.exec(seg || '');
  if (!m) return null;
  return { n: +m[2], m: { S: 1, D: 2, T: 3 }[m[1]] };
}
const nmVal = p => p ? p.n * p.m : 0;
const qk = s => String(s).toLowerCase().replace(/[^a-z0-9_]/g, '');
const pAlive = (st, i) => !st.out[i];
/* Konter-Check: Score auf den nächsten checkbaren Wert ≤ 170 kappen (unter 2 → 2) */
function konterCap(s) {
  let v = clamp(Math.round(s) || 0, 2, 170);
  while (v > 2 && !CHECKOUTS[v]) v--;
  return v;
}
const konterBucket = v => KONTER_B.findIndex(([a, b]) => v >= a && v <= b);

/* ---------- Gemeinsamer Ablauf ---------- */
TYPES.party = {
  init(c, st) {
    const n = c.players.length, R = PR[c.mode];
    const first = clamp(c.params.first | 0, 0, n - 1);
    const o = { n, first, cur: first, logs: c.players.map(p => p.k === 'me' ? st.log : newLog()), vis: [], rnd: 1, done: false, win: null,
      hist: [], lastV: null, out: Array(n).fill(false), pd: Array(n).fill(0), nv: Array(n).fill(0) };
    Object.assign(o, R.init(c, o));
    return o;
  },
  apply(st, ev, c) {
    if (st.done || !partyAccepts(st, ev, c)) return;
    const R = PR[c.mode], pi = st.cur;
    if (st.vis.length === 0) st.nv[pi]++;
    if (R.ev) {   // Phase G: Solo-Reducer des Spielers zählt selbst (Darts, Doppel, Aufnahmen)
      const end = R.ev(st, c, pi, st.subs[pi], ev);
      st.pd[pi] = st.logs[pi].darts;
      if (end) endTurn(st, c, pi, {});
      return;
    }
    if (ev.k === 'visit') {
      const s = ev.s;
      st.logs[pi].darts += 3; st.pd[pi] += 3;
      R.visit(st, c, pi, s);
      endTurn(st, c, pi, { s });
      return;
    }
    st.vis.push(ev.seg); st.logs[pi].darts++; st.pd[pi]++;
    const end = R.dart(st, c, pi, ev.seg, st.vis.length - 1);
    if (st.done || end || st.vis.length >= R.dpv(st, c, pi)) endTurn(st, c, pi, {});
  },
  done: st => st.done,
  metric(st, c) {
    const i = c.players.findIndex(p => p.k === 'me');
    return i < 0 ? null : PR[c.mode].value(st, c, i);
  }
};
/* Darf dieses Event jetzt eingetragen werden? (UI und Replay nutzen dieselbe Regel) */
function partyAccepts(st, ev, c) {
  if (st.done) return false;
  if (PR[c.mode].accept) return PR[c.mode].accept(st, ev, c);
  if (ev.k === 'dart') return typeof ev.seg === 'string' && validToken(ev.seg);
  if (ev.k === 'visit') return Number.isInteger(ev.s) && ev.s >= 0 && ev.s <= 180 && !IMPOSSIBLE_VISITS.includes(ev.s)
    && !!PR[c.mode].visitOk && st.vis.length === 0 && PR[c.mode].visitOk(st, c, st.cur);
  return false;
}
function endTurn(st, c, pi, extra) {
  const R = PR[c.mode];
  const h = Object.assign({ pi, g: st.vis.slice(), rnd: st.rnd }, extra, R.endVisit ? R.endVisit(st, c, pi) || {} : {});
  st.hist.push(h); st.lastV = h; st.vis = [];
  if (st.done) return;
  if (R.next) { R.next(st, c, pi); return; }
  // Nächster aktiver Spieler; Rundenwechsel, wenn die Reihenfolge (ab Anwerfer) wieder vorne beginnt
  const rel = i => (i - st.first + st.n) % st.n;
  let nx = pi;
  for (let k = 1; k <= st.n; k++) { const j = (pi + k) % st.n; if (pAlive(st, j)) { nx = j; break; } }
  if (rel(nx) <= rel(pi)) {
    if (R.endRound) R.endRound(st, c);
    if (st.done) return;
    st.rnd++;
  }
  st.cur = nx;
}
/* Sieger mit dem höchsten (bzw. niedrigsten) Wert; Gleichstand → mehrere (Unentschieden) */
function bestOf(st, vals, low) {
  const idx = vals.map((v, i) => i).filter(i => pAlive(st, i));
  const best = low ? Math.min(...idx.map(i => vals[i])) : Math.max(...idx.map(i => vals[i]));
  return idx.filter(i => vals[i] === best);
}
const finishWith = (st, win) => { st.done = true; st.win = win; };

/* ---------- Regeln je Modus ---------- */
const PR = {};

/* Cricket: 15–20 + Bull, 3 Marks schließen. Standard: Überschuss-Marks punkten für einen selbst
   (solange ein Gegner offen hat), Cut-Throat: für jeden Gegner, der noch offen hat. */
PR.cricket = {
  init: c => {
    const n = c.players.length, z = () => { const o = {}; CR_T.forEach(t => { o[t] = 0; }); return o; };
    const mk = Array.from({ length: n }, z);
    if (isTeam(c)) { mk[2] = mk[0]; mk[3] = mk[1]; }      // 2 gegen 2: gemeinsame Marks
    return { mk, pts: Array(n).fill(0), eff: Array(n).fill(0), raw: Array(n).fill(0) };
  },
  dpv: () => 3,
  dart(st, c, pi, seg) {
    const p = segNM(seg);
    if (!p || !CR_T.includes(p.n)) return false;
    const have = st.mk[pi][p.n], used = Math.min(p.m, Math.max(0, 3 - have)), extra = p.m - used;
    st.raw[pi] += p.m;
    st.mk[pi][p.n] = Math.min(3, have + p.m);
    st.eff[pi] += used;
    if (extra > 0) {
      const open = [];
      for (let j = 0; j < st.n; j++) if (!sameSide(c, pi, j) && st.mk[j][p.n] < 3) open.push(j);
      if (open.length) {
        st.eff[pi] += extra;
        if (c.params.v === 'ct') open.forEach(j => { st.pts[j] += extra * p.n; });
        else st.pts.forEach((x, j) => { if (sameSide(c, pi, j)) st.pts[j] += extra * p.n; });
      }
    }
    return PR.cricket.check(st, c, pi);
  },
  // Zuerst der Werfer, dann die anderen: Beim Cut-Throat kann ein Wurf auch einen Gegner zum Sieger machen,
  // der schon alles geschlossen hat (weil jemand anders Punkte bekommt)
  check(st, c, pi) {
    const ct = c.params.v === 'ct';
    for (let k = 0; k < st.n; k++) {
      const i = (pi + k) % st.n;
      if (!CR_T.every(t => st.mk[i][t] >= 3)) continue;
      if (st.pts.every((v, j) => j === i || (ct ? st.pts[i] <= v : st.pts[i] >= v))) { finishWith(st, [i]); return true; }
    }
    return false;
  },
  endRound(st, c) {
    if (!(c.params.rounds > 0) || st.rnd < c.params.rounds) return;
    // Rundenlimit: Punkte entscheiden (Cut-Throat: wenigste), dann mehr Marks; sonst Unentschieden
    let w = bestOf(st, st.pts, c.params.v === 'ct');
    if (w.length > 1) { const mk = st.mk.map(o => sum(CR_T.map(t => o[t]))); const top = Math.max(...w.map(i => mk[i])); w = w.filter(i => mk[i] === top); }
    finishWith(st, w.every(i => sameSide(c, w[0], i)) ? w.slice(0, 1) : w);
  },
  value: (st, c, i) => st.nv[i] ? Math.round(st.eff[i] / st.nv[i] * 100) / 100 : null,
  q(st, c, i) { const v = c.params.v === 'ct' ? 'ct' : 'std'; return { ['mk_' + v]: st.eff[i], ['rd_' + v]: st.nv[i] }; },
  aim(st, c, pi) {
    const me = st.mk[pi], ct = c.params.v === 'ct';
    const opp = []; for (let j = 0; j < st.n; j++) if (!sameSide(c, pi, j)) opp.push(j);
    const openFor = t => opp.some(j => st.mk[j][t] < 3);
    const tok = t => t === 25 ? 'BULL' : 'T' + t;
    const others = opp.map(j => st.pts[j]);
    const leading = ct ? others.every(v => st.pts[pi] <= v) : others.every(v => st.pts[pi] >= v);
    // Cut-Throat: lieber auf Zahlen punkten, die ein Gegner mit weniger Punkten noch offen hat
    const scoreT = (ct && CR_T.find(t => me[t] >= 3 && opp.some(j => st.mk[j][t] < 3 && st.pts[j] < st.pts[pi]))) || CR_T.find(t => me[t] >= 3 && openFor(t));
    if (!leading && scoreT) return tok(scoreT);
    const close = CR_T.find(t => me[t] < 3 && openFor(t)) || CR_T.find(t => me[t] < 3);
    if (close) return tok(close);
    return scoreT ? tok(scoreT) : 'T20';
  }
};

/* Around the Clock: Varianten Einzel (S/D/T), nur Single, Doppel, Triple; Reihenfolge in params.seq (Bull = 25 am Ende);
   „Treffer überspringen“ (nur Einzel): D/T zählt 2/3 Felder weiter, nie über das Bull hinaus. Wer zuerst durch ist, gewinnt. */
const CLOCK_V = { any: 'a', single: 's', double: 'd', triple: 't' };
/* Regel-Satz für vergleichbare Bestwerte: Feld-Modus + mit (b) / ohne (n) Bull + s = Treffer überspringen */
const clockRule = P => (CLOCK_V[P.v] || 'a') + '_' + (P.bull !== false ? 'b' : 'n') + (P.v === 'any' && P.skip ? 's' : '');
const CLOCK_RULES = ['a_b', 'a_n', 'a_bs', 'a_ns', 's_b', 's_n', 'd_b', 'd_n', 't_b', 't_n'];
function clockHit(v, tgt, seg) {
  const p = segNM(seg);
  if (!p || p.n !== tgt) return false;
  if (tgt === 25) return v === 'double' || v === 'triple' ? p.m === 2 : true;
  return v === 'any' ? true : v === 'single' ? p.m === 1 : v === 'double' ? p.m === 2 : p.m === 3;
}
const clockTok = (v, t) => t === 25 ? (v === 'double' || v === 'triple' ? 'BULL' : 'Bull') : ({ any: '', single: 'S', double: 'D', triple: 'T' }[v] + t);
PR.clock = {
  init: c => { const n = c.players.length; return { prog: Array(n).fill(0), fin: Array(n).fill(null), ta: Array.from({ length: n }, () => ({})) }; },
  dpv: () => 3,
  dart(st, c, pi, seg) {
    const P = c.params, seq = P.seq, tgt = seq[st.prog[pi]];
    const a = st.ta[pi][tgt] || (st.ta[pi][tgt] = [0, 0]);
    a[0]++;
    if (!clockHit(P.v, tgt, seg)) return false;
    a[1]++;
    let step = 1;
    if (P.skip && P.v === 'any' && tgt !== 25) step = segNM(seg).m;
    let np = st.prog[pi] + step;
    if (step > 1 && P.bull && np > seq.length - 1) np = seq.length - 1;   // nie übers Bull springen
    st.prog[pi] = Math.min(np, seq.length);
    if (st.prog[pi] >= seq.length) {
      st.fin[pi] = st.pd[pi];
      finishWith(st, [pi]);
      return true;
    }
    return false;
  },
  value: (st, c, i) => st.fin[i],
  q(st, c, i) {
    // _a/_s/_d/_t: alle Regeln zusammen (wie bisher), dazu dieselben Zähler je Regel-Satz (z. B. f_a_bs)
    const v = CLOCK_V[c.params.v] || 'a', r = clockRule(c.params), o = { ['n_' + v]: 1, ['n_' + r]: 1 };
    if (st.fin[i] != null) { o['f_' + v] = o['f_' + r] = 1; o['fd_' + v] = o['fd_' + r] = st.fin[i]; }
    for (const t in st.ta[i]) { o[`x_${v}_${t}_a`] = st.ta[i][t][0]; o[`x_${v}_${t}_h`] = st.ta[i][t][1]; }
    return o;
  },
  aim(st, c, pi, bot) {
    const v = c.params.v, t = c.params.seq[st.prog[pi]];
    if (t === 25) return 'BULL';
    if (c.params.skip && v === 'any' && bot && bot.avg >= 55) return 'T' + t;   // Überspringen: Triple bringt 3 Felder, die Single daneben zählt trotzdem
    return (v === 'double' ? 'D' : v === 'triple' ? 'T' : 'S') + t;
  }
};

/* Halve-It: Ziele 15, 16, beliebiges Doppel, 17, 18, beliebiges Triple, 19, 20, Bull.
   Treffer zählen mit Wert (D/T mehrfach), kein Treffer in der Aufnahme halbiert den Stand (aufgerundet). */
function halveVal(tg, seg) {
  const p = segNM(seg);
  if (!p) return 0;
  if (tg === 'D') return p.m === 2 ? nmVal(p) : 0;
  if (tg === 'T') return p.m === 3 ? nmVal(p) : 0;
  if (tg === 'B') return p.n === 25 ? nmVal(p) : 0;
  return p.n === +tg ? nmVal(p) : 0;
}
PR.halveit = {
  init: c => { const n = c.players.length; return { sc: Array(n).fill(0), vs: 0, hr: Array.from({ length: n }, () => ({})) }; },
  dpv: () => 3,
  tgt: (st, c) => HALVE_T[Math.min(st.rnd, HALVE_T.length) - 1],
  dart(st, c, pi, seg) {
    if (st.vis.length === 1) st.vs = 0;
    const v = halveVal(PR.halveit.tgt(st, c), seg);
    st.vs += v; st.sc[pi] += v;
    return false;
  },
  endVisit(st, c, pi) {
    const tg = PR.halveit.tgt(st, c), hit = st.vs > 0, before = st.sc[pi];
    const r = st.hr[pi][tg] || (st.hr[pi][tg] = [0, 0]);
    r[0]++; if (hit) r[1]++;
    if (!hit) st.sc[pi] = Math.ceil(st.sc[pi] / 2);
    const o = { tg, pts: st.vs, half: !hit && before > 0, sc: st.sc[pi] };
    st.vs = 0;
    return o;
  },
  endRound(st) { if (st.rnd >= HALVE_T.length) finishWith(st, bestOf(st, st.sc)); },
  value: (st, c, i) => st.sc[i],
  q(st, c, i) { const o = { sc: st.sc[i] }; for (const t in st.hr[i]) { o[`r_${qk(t)}_a`] = st.hr[i][t][0]; o[`r_${qk(t)}_h`] = st.hr[i][t][1]; } return o; },
  aim(st, c, pi, bot) {
    const tg = PR.halveit.tgt(st, c), strong = bot && bot.avg >= 55;
    if (tg === 'D') return 'D20';
    if (tg === 'T') return 'T20';
    if (tg === 'B') return 'BULL';
    return (strong ? 'T' : 'S') + tg;
  }
};

/* Shanghai: Runde n zielt auf die Zahl n (S/D/T zählen Wert × Faktor). Single + Double + Triple der Zahl
   in einer Aufnahme = Shanghai = Sofortsieg. Nach der letzten Runde gewinnt der höchste Stand. */
PR.shanghai = {
  init: c => { const n = c.players.length; return { sc: Array(n).fill(0), sh: Array(n).fill(0), ht: Array(n).fill(0) }; },
  dpv: () => 3,
  dart(st, c, pi, seg) {
    const p = segNM(seg);
    if (p && p.n === st.rnd) { st.sc[pi] += nmVal(p); st.ht[pi]++; }
    if (st.vis.length === 3) {
      const ms = new Set(st.vis.map(segNM).filter(x => x && x.n === st.rnd).map(x => x.m));
      if (ms.size === 3) { st.sh[pi]++; finishWith(st, [pi]); return true; }
    }
    return false;
  },
  endRound(st, c) { if (st.rnd >= c.params.rounds) finishWith(st, bestOf(st, st.sc)); },
  value: (st, c, i) => st.sc[i],
  q(st, c, i) { const r = c.params.rounds; return { ['g_' + r]: 1, ['sc_' + r]: st.sc[i], ['ht_' + r]: st.ht[i], ['da_' + r]: st.pd[i], sh: st.sh[i] }; },
  aim: (st, c, pi, bot) => (bot && bot.avg >= 50 ? 'T' : 'S') + Math.min(st.rnd, 20)
};

/* Killer: Jeder hat eine Zahl (params.nums) und N Leben. Eigenes Doppel → Killer.
   Killer treffen Doppel der Gegner: −1 Leben. Eigenes Doppel als Killer: −1 Leben. 0 Leben = raus. Letzter gewinnt. */
PR.killer = {
  init: c => { const n = c.players.length; return { lv: Array(n).fill(c.params.lives), kil: Array(n).fill(false), kd: Array(n).fill(null), kills: Array(n).fill(0), self: Array(n).fill(0) }; },
  dpv: () => 3,
  dart(st, c, pi, seg) {
    const p = segNM(seg);
    if (!p || p.m !== 2 || p.n === 25) return false;
    const owner = c.params.nums.indexOf(p.n);
    if (owner < 0 || st.out[owner]) return false;
    if (owner === pi) {
      if (!st.kil[pi]) { st.kil[pi] = true; st.kd[pi] = st.pd[pi]; return false; }
      st.lv[pi]--; st.self[pi]++;
      if (st.lv[pi] <= 0) st.out[pi] = true;
    } else if (st.kil[pi]) {
      st.lv[owner]--; st.kills[pi]++;
      if (st.lv[owner] <= 0) st.out[owner] = true;
    } else return false;
    const alive = st.out.map((o, i) => o ? -1 : i).filter(i => i >= 0);
    if (alive.length <= 1) { finishWith(st, alive); return true; }
    return st.out[pi];
  },
  value: (st, c, i) => st.lv[i],
  q(st, c, i) { const o = { kl: st.kills[i], sf: st.self[i] }; if (st.kd[i] != null) { o.kn = 1; o.kd = st.kd[i]; } return o; },
  aim(st, c, pi) {
    const nums = c.params.nums;
    if (!st.kil[pi]) return 'D' + nums[pi];
    let best = -1;
    for (let j = 0; j < st.n; j++) {
      if (j === pi || st.out[j]) continue;
      if (best < 0 || (st.kil[j] && !st.kil[best]) || (st.kil[j] === st.kil[best] && st.lv[j] < st.lv[best])) best = j;
    }
    return 'D' + nums[best < 0 ? pi : best];
  }
};

/* Konter-Check: Runde = jeder 1 Scoring-Aufnahme, danach checkt jeder den (gekappten) Score seines Nachfolgers
   (Spieler 1 den von Spieler 2 …, der Letzte den von Spieler 1) mit Double-Out, Aufnahme um Aufnahme.
   Nach jedem vollen Durchgang: Wer gecheckt hat, mit den wenigsten Darts, bekommt 1 Punkt (Gleichstand: alle).
   Bust: Rest wie vor der Aufnahme. Höchstens params.maxD Darts je Checkout. */
PR.konter = {
  init(c, o) {
    const n = c.players.length;
    return { ph: 'score', pts: Array(n).fill(0), ss: Array(n).fill(0), tg: Array(n).fill(0), rem: Array(n).fill(0), vst: Array(n).fill(0),
      cd: Array(n).fill(0), ok: Array(n).fill(null), rs: o.first, qu: Array.from({ length: n - 1 }, (_, k) => (o.first + 1 + k) % n),
      s1: Array(n).fill(0), ca: Array.from({ length: n }, () => [0, 0, 0, 0]), ch: Array.from({ length: n }, () => [0, 0, 0, 0]), cdS: Array(n).fill(0), rres: [] };
  },
  dpv: (st, c, pi) => st.ph === 'check' ? Math.min(3, c.params.maxD - st.cd[pi] + st.vis.length) : 3,
  visitOk: st => st.ph === 'score',
  visit(st, c, pi, s) { st.ss[pi] = s; st.s1[pi] += s; },
  dart(st, c, pi, seg) {
    if (st.ph === 'score') {
      if (st.vis.length === 3) { const s = sum(st.vis.map(segVal)); st.ss[pi] = s; st.s1[pi] += s; }
      return false;
    }
    if (st.vis.length === 1) st.vst[pi] = st.rem[pi];
    st.cd[pi]++;
    const nr = st.rem[pi] - segVal(seg);
    if (nr === 0 && isDbl(seg)) { st.rem[pi] = 0; st.ok[pi] = st.cd[pi]; return true; }
    // Bust (unter 0, 1, oder 0 ohne Doppel): Rest zurück, die Aufnahme zählt als volle 3 Darts (früher Bust ist kein Vorteil)
    if (nr < 2) { st.rem[pi] = st.vst[pi]; st.cd[pi] += 3 - st.vis.length; return true; }
    st.rem[pi] = nr;
    return st.cd[pi] >= c.params.maxD;
  },
  endVisit(st, c, pi) {
    if (st.ph === 'score') return { ph: 'score', s: st.ss[pi] };
    return { ph: 'check', tg: st.tg[pi], rem: st.rem[pi], ok: st.ok[pi] != null };
  },
  next(st, c) {
    const n = st.n;
    if (st.qu.length) { st.cur = st.qu.shift(); return; }
    if (st.ph === 'score') {
      // Ziele: Spieler i checkt den Score von Spieler i+1 (bei 2 Spielern über Kreuz)
      for (let i = 0; i < n; i++) { st.tg[i] = konterCap(st.ss[(i + 1) % n]); st.rem[i] = st.tg[i]; st.vst[i] = st.tg[i]; st.cd[i] = 0; st.ok[i] = null; }
      st.ph = 'check';
      PR.konter.cycle(st, c);
      return;
    }
    const anyOk = st.ok.some(v => v != null), left = st.ok.some((v, i) => v == null && st.cd[i] < c.params.maxD);
    if (!anyOk && left) { PR.konter.cycle(st, c); return; }
    // Durchgang aus: Punkt(e) vergeben, Statistik, nächste Runde
    const done = st.ok.map((v, i) => v == null ? -1 : i).filter(i => i >= 0);
    const m = done.length ? Math.min(...done.map(i => st.ok[i])) : 0;
    const winners = done.filter(i => st.ok[i] === m);
    winners.forEach(i => { st.pts[i]++; });
    for (let i = 0; i < n; i++) {
      const b = konterBucket(st.tg[i]);
      if (b >= 0) { st.ca[i][b]++; if (st.ok[i] != null) { st.ch[i][b]++; st.cdS[i] += st.ok[i]; } }
    }
    st.rres.push({ rnd: st.rnd, tg: st.tg.slice(), ok: st.ok.slice(), w: winners });
    const P = c.params;
    if (P.fmt === 'ft' ? st.pts.some(v => v >= P.n) : st.rnd >= P.n) { finishWith(st, bestOf(st, st.pts)); return; }
    st.rnd++;
    st.rs = (st.rs + 1) % n;
    st.ph = 'score';
    st.cur = st.rs;
    st.qu = Array.from({ length: n - 1 }, (_, k) => (st.rs + 1 + k) % n);
  },
  cycle(st, c) {
    const order = Array.from({ length: st.n }, (_, k) => (st.rs + k) % st.n).filter(i => st.ok[i] == null && st.cd[i] < c.params.maxD);
    st.cur = order.shift(); st.qu = order;
  },
  value: (st, c, i) => st.pts[i],
  q(st, c, i) {
    const o = { pt: st.pts[i], s1s: st.s1[i], s1n: st.hist.filter(h => h.pi === i && h.ph === 'score').length, cds: st.cdS[i] };
    for (let b = 0; b < 4; b++) { o['a' + b] = st.ca[i][b]; o['h' + b] = st.ch[i][b]; }
    return o;
  },
  aim(st, c, pi) {
    if (st.ph === 'score') return 'T20';
    return botAim(st.rem[pi], Math.min(3 - st.vis.length, c.params.maxD - st.cd[pi]), { dOut: true, opened: true });
  }
};

/* Doppel-Route: je Aufnahme ein Dart pro Doppel der Route (params.routes, Runde für Runde abwechselnd), Treffer = 1 Punkt. */
PR.droute = {
  init: c => { const n = c.players.length; return { sc: Array(n).fill(0), ta: Array.from({ length: n }, () => ({})) }; },
  route: (st, c) => c.params.routes[(st.rnd - 1) % c.params.routes.length],
  dpv: (st, c) => PR.droute.route(st, c).length,
  dart(st, c, pi, seg, j) {
    const tg = PR.droute.route(st, c)[j], p = segNM(seg), tp = segNM(tg);
    const a = st.ta[pi][tg] || (st.ta[pi][tg] = [0, 0, 0]);
    a[0]++;
    if (seg === tg) { a[1]++; st.sc[pi]++; }
    else if (p && tp && p.n === tp.n && p.m === 1) a[2]++;   // Single der Zahl („knapp“)
    return false;
  },
  endRound(st, c) { if (st.rnd >= c.params.rounds) finishWith(st, bestOf(st, st.sc)); },
  value: (st, c, i) => st.sc[i],
  q(st, c, i) {
    const o = { sc: st.sc[i] };
    for (const t in st.ta[i]) { const k = qk(t); o[k + '_a'] = st.ta[i][t][0]; o[k + '_h'] = st.ta[i][t][1]; o[k + '_s'] = st.ta[i][t][2]; }
    return o;
  },
  aim: (st, c, pi) => PR.droute.route(st, c)[st.vis.length]
};

/* ---------- Phase G: Solo-Spiele gegeneinander ----------
   st.subs[i] ist der unveränderte Solo-Zustand von Spieler i (gleiche Reducer, gleiche Kennzahl), st.sc die gemeinsame Solo-Konfiguration.
   Menschen geben ein wie solo (hpr/hit/visit/dart mit Doppel-Abfrage), Bots werfen einzelne Darts. */
function vsSub(c) {
  const cfg = freeCfg(c.mode, c.params);
  if (c.mode === 'random') cfg.params.starts = c.params.starts.slice();
  return cfg;
}
const vsDone = (st, i) => isDone(st.subs[i], st.sc);
const vsOks = s => s.res.filter(r => r.ok);
const isInt = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
const botAt = (st, c) => c.players[st.cur].k === 'bot';
function vsRules(R) {
  return {
    dpv: () => 3,
    init: (c, o) => { const sc = vsSub(c); return Object.assign({ sc, subs: o.logs.map(l => mkState(sc, l)) }, R.more ? R.more(c) : {}); },
    // Kennzahl wie solo – nur, wenn der Spieler sein Spiel wirklich beendet hat (sonst null: kein Rekord, kein Ø)
    value: (st, c, i) => vsDone(st, i) ? metricOf(st.subs[i], st.sc) : null,
    q: () => ({}),
    ...R
  };
}
const vsDart = ev => ev.k === 'dart' && typeof ev.seg === 'string' && validToken(ev.seg);
/* Sieger über mehrere Kriterien (jeweils höher = besser), sonst Unentschieden */
function vsBest(st, keys, idx) {
  let w = idx || st.subs.map((s, i) => i);
  for (const f of keys) { const top = Math.max(...w.map(i => f(st.subs[i]))); w = w.filter(i => f(st.subs[i]) === top); }
  return w;
}
const vsCmp = (st, keys, a, b) => { for (const f of keys) { const d = f(st.subs[b]) - f(st.subs[a]); if (d) return d; } return 0; };

/* Bob's 27: Mensch gibt die Treffer der Runde ein, der Bot wirft 3 Darts aufs Doppel */
PR.bobs = vsRules({
  more: c => ({ or: c.players.map(() => 0) }),
  accept: (st, ev, c) => botAt(st, c) ? vsDart(ev) : ev.k === 'hpr' && isInt(ev.h, 0, 3),
  tgt: (st, i) => st.sc.params.doubles[Math.min(st.subs[i].r, st.sc.params.doubles.length - 1)],
  ev(st, c, pi, sub, ev) {
    let h = ev.h;
    if (ev.k === 'dart') { st.vis.push(ev.seg); if (st.vis.length < 3) return false; const d = PR.bobs.tgt(st, pi); h = st.vis.filter(x => x === d).length; }
    st.b0 = sub.score;
    applyEv(sub, { k: 'hpr', h }, st.sc);
    return true;
  },
  endVisit(st, c, pi) {
    const s = st.subs[pi];
    if (s.out) { st.out[pi] = true; st.or[pi] = st.rnd; }
    return { h: s.hist[s.hist.length - 1], dl: s.score - st.b0, sc: s.score };
  },
  endRound(st) {
    const al = st.subs.map((s, i) => i).filter(i => !st.out[i]);
    if (!al.length) finishWith(st, st.or.map((r, i) => r === st.rnd ? i : -1).filter(i => i >= 0));   // alle Verbliebenen in derselben Runde raus
    else if (al.length === 1) finishWith(st, al);
    else if (st.rnd >= st.sc.params.doubles.length) finishWith(st, vsBest(st, [s => s.score], al));
  },
  cmp: (st, c, a, b) => (st.out[a] ? 1 : 0) - (st.out[b] ? 1 : 0) || st.or[b] - st.or[a] || st.subs[b].score - st.subs[a].score,
  aim: (st, c, pi) => PR.bobs.tgt(st, pi)
});

/* Doppel-Drill und Doppel-Runde: Mensch gibt Treffer/daneben je Dart ein */
const vsHit = tgt => ({
  accept: (st, ev, c) => botAt(st, c) ? vsDart(ev) : ev.k === 'hit' && (ev.v === 'HIT' || ev.v === 'MISS'),
  tgt,
  ev(st, c, pi, sub, ev) {
    const d = tgt(st, pi), hit = ev.k === 'hit' ? ev.v === 'HIT' : ev.seg === d;
    st.vis.push(hit ? d : ev.k === 'hit' ? 'MISS' : ev.seg);
    st.vh = (st.vis.length === 1 ? 0 : st.vh) + (hit ? 1 : 0);
    applyEv(sub, { k: 'hit', v: hit ? 'HIT' : 'MISS' }, st.sc);
    return isDone(sub, st.sc) || st.vis.length >= 3;
  },
  endVisit: st => ({ h: st.vh }),
  aim: (st, c, pi) => tgt(st, pi)
});
const drillHits = s => sum(s.throws);
PR.drill = vsRules({
  ...vsHit(st => st.sc.params.target),
  endRound(st) { if (st.subs.every((s, i) => vsDone(st, i))) finishWith(st, vsBest(st, [drillHits])); },
  cmp: (st, c, a, b) => vsCmp(st, [drillHits], a, b)
});
PR.atc = vsRules({
  ...vsHit((st, i) => st.sc.params.sequence[Math.min(st.subs[i].prog, st.sc.params.sequence.length - 1)]),
  endRound(st) { const f = st.subs.map((s, i) => i).filter(i => vsDone(st, i)); if (f.length) finishWith(st, vsBest(st, [s => -s.n], f)); },
  cmp: (st, c, a, b) => vsCmp(st, [s => s.prog, s => -s.n], a, b)
});

/* Checkout-Leiter und Zufalls-Checkouts: Runde n = n-te Zahl; Aufnahme um Aufnahme, bis alle mit ihrer Zahl durch sind */
const vsCheckout = keys => ({
  accept: (st, ev) => vsDart(ev),
  ev(st, c, pi, sub, ev) {
    if (!st.vis.length) st.t0 = sub.starts[sub.i];
    st.vis.push(ev.seg);
    applyEv(sub, ev, st.sc);
    return sub.vd === 0;      // Aufnahme voll, Bust oder Zahl beendet
  },
  endVisit(st, c, pi) {
    const s = st.subs[pi], end = s.i >= st.rnd, r = end ? s.res[s.res.length - 1] : null;
    return { tg: st.t0, end, ok: !!(r && r.ok), b: !!(s.last && s.last.b), rem: s.rem };
  },
  next(st, c, pi) {
    for (let k = 1; k <= st.n; k++) { const j = (pi + k) % st.n; if (st.subs[j].i < st.rnd) { st.cur = j; return; } }
    if (st.subs.every((s, i) => vsDone(st, i))) { finishWith(st, vsBest(st, keys)); return; }
    st.rnd++; st.cur = st.first;
  },
  cmp: (st, c, a, b) => vsCmp(st, keys, a, b),
  aim: (st, c, pi) => botAim(st.subs[pi].rem, 3 - st.subs[pi].vd, { dOut: true, opened: true })
});
const ladderTop = s => vsOks(s).reduce((m, r) => Math.max(m, r.start), 0);
const okDarts = s => sum(vsOks(s).map(r => r.darts));
PR.ladder = vsRules(vsCheckout([ladderTop, s => vsOks(s).length]));
PR.random = vsRules(vsCheckout([s => vsOks(s).length, s => -okDarts(s)]));

/* 100 Darts Scoring: Aufnahmen als Summe oder Dart für Dart */
const visSum = s => sum(s.visits);
PR.score100 = vsRules({
  accept: (st, ev) => ev.k === 'visit' ? st.vis.length === 0 && isInt(ev.s, 0, 180) && !IMPOSSIBLE_VISITS.includes(ev.s) : vsDart(ev),
  ev(st, c, pi, sub, ev) {
    if (ev.k === 'dart') st.vis.push(ev.seg);
    applyEv(sub, ev, st.sc);
    return sub.pend.length === 0;
  },
  endVisit: (st, c, pi) => ({ s: st.subs[pi].visits[st.subs[pi].visits.length - 1] }),
  endRound(st) { if (st.subs.every((s, i) => vsDone(st, i))) finishWith(st, vsBest(st, [visSum])); },
  cmp: (st, c, a, b) => vsCmp(st, [visSum], a, b),
  aim: st => 'T' + st.sc.params.target
});

/* Kennzahlen eines Spielers (additiv, landen in sm.q): Spiele, Siege, Unentschieden, Darts + modusspezifisch */
function partyQ(st, c, i, aborted) {
  const o = { n: 1, d: st.pd[i] };
  if (!aborted && st.win) { if (st.win.length === 1 && sameSide(c, st.win[0], i)) o.w = 1; else if (st.win.includes(i)) o.dr = 1; }
  if (aborted) o.ab = 1;
  const extra = PR[c.mode].q(st, c, i);
  for (const k in extra) { const v = extra[k]; if (typeof v === 'number' && isFinite(v) && v) o[qk(k)] = v; }
  return o;
}

/* ---------- Konfigurationen ---------- */
const PARTY_META = {
  cricket: { icon: 'grid', mc: 'cricket' }, clock: { icon: 'clock', mc: 'atc' }, halveit: { icon: 'half', mc: 'party' }, shanghai: { icon: 'layers', mc: 'party' },
  killer: { icon: 'cross', mc: 'party' }, konter: { icon: 'swap', mc: 'konter' }, droute: { icon: 'route', mc: 'route' },
  ...Object.fromEntries(VS_MODES.map(m => [m, { icon: FREE_META[m].icon, mc: 'atc' }]))
};
const CO_RANGES = [[2, 40], [41, 80], [61, 100], [101, 170]];
function shuffleArr(a, rnd = Math.random) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }
function clockSeq(order, bull) {
  let s = Array.from({ length: 20 }, (_, i) => i + 1);
  if (order === 'down') s.reverse(); else if (order === 'rnd') s = shuffleArr(s);
  return bull ? s.concat([25]) : s;
}
/* Parameter normalisieren – gilt für Setup und Wiederherstellung (strikt, nie ungeprüft übernehmen) */
function partyParams(mode, P, n) {
  P = isObj(P) ? P : {};
  const o = { first: clamp(Math.round(num(P.first)), 0, n - 1), input: 'party' };
  const pick = (v, arr, d) => arr.includes(v) ? v : d;
  switch (mode) {
    case 'cricket': o.v = pick(P.v, ['std', 'ct'], 'std'); o.rounds = pick(P.rounds, [0, 15, 20, 25], 20); if (P.team && n === 4) o.team = 1; break;
    case 'clock': {
      o.v = pick(P.v, ['any', 'single', 'double', 'triple'], 'any'); o.order = pick(P.order, ['up', 'down', 'rnd'], 'up');
      o.bull = P.bull !== false; o.skip = o.v === 'any' && !!P.skip;
      const seq = Array.isArray(P.seq) ? P.seq : null;
      const nums = seq && seq.filter(x => x !== 25);
      const okSeq = seq && nums.length === 20 && new Set(nums).size === 20 && nums.every(x => Number.isInteger(x) && x >= 1 && x <= 20) && seq.length === (o.bull ? 21 : 20) && (!o.bull || seq[20] === 25);
      o.seq = okSeq ? seq.slice() : clockSeq(o.order, o.bull);
      break;
    }
    case 'halveit': break;
    case 'shanghai': o.rounds = pick(P.rounds, [7, 10, 20], 7); break;
    case 'killer': {
      o.lives = pick(P.lives, [3, 5], 3);
      const nums = Array.isArray(P.nums) ? P.nums : null;
      o.nums = nums && nums.length === n && new Set(nums).size === n && nums.every(x => Number.isInteger(x) && x >= 1 && x <= 20) ? nums.slice() : shuffleArr(Array.from({ length: 20 }, (_, i) => i + 1)).slice(0, n);
      break;
    }
    case 'konter': o.fmt = pick(P.fmt, ['rounds', 'ft'], 'rounds'); o.n = o.fmt === 'ft' ? pick(P.n, [3, 5, 7], 5) : pick(P.n, [5, 10, 15], 10); o.maxD = pick(P.maxD, [6, 9, 12], 9); break;
    case 'droute': {
      o.rounds = pick(P.rounds, [5, 10, 20], 10);
      o.tpl = pick(P.tpl, Object.keys(ROUTE_TPL).concat(['own']), 'std');
      const okR = r => Array.isArray(r) && r.length >= 1 && r.length <= ROUTE_MAX && r.every(x => ALL_DOUBLES.includes(x));
      // Eigene Route nur, wenn vollständig gültig – sonst Standard (nichts erfinden oder halb übernehmen)
      if (o.tpl === 'own' && !(Array.isArray(P.routes) && P.routes.length >= 1 && P.routes.length <= 2 && P.routes.every(okR))) o.tpl = 'std';
      o.routes = o.tpl === 'own' ? P.routes.map(r => r.slice()) : ROUTE_TPL[o.tpl].map(r => r.slice());
      break;
    }
    case 'drill': o.target = pick(P.target, ALL_DOUBLES, 'D16'); o.darts = pick(P.darts, [15, 30, 60], 30); break;
    case 'score100': o.target = String(P.target) === '19' ? '19' : '20'; o.visits = pick(P.visits, [10, 33], 33); break;
    case 'random': {
      const r = P.range;
      o.range = (CO_RANGES.find(([a, b]) => Array.isArray(r) && r.length === 2 && r[0] === a && r[1] === b) || CO_RANGES[2]).slice();
      const st = P.starts;   // gleiche Zahlen für alle: gehören zum Spielstand
      o.starts = Array.isArray(st) && st.length === 10 && st.every(v => isInt(v, o.range[0], o.range[1]) && !!CHECKOUTS[v]) ? st.slice() : randCheckouts(o.range[0], o.range[1], 10);
      break;
    }
  }
  return o;
}
function partyCfg(mode, players, P) {
  const params = partyParams(mode, P, players.length);
  return { src: 'free', mode, type: 'party', free: true, title: stored(() => partyTitle(mode, params)), players, params };
}

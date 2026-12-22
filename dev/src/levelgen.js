/* =========================================================
   PHASE E – LEVEL-GENERATOR UND LEVEL-SIMULATION
   genLevel(n, k) baut ein Level aus der Rotation (Position im Zehnerblock) und den kalibrierten Werten k.
   Level 1–300 liegen fertig in data/levels.json, die Meister-Level ab 301 nur als k-Werte in data/master.json
   (beides erzeugt von tools/calib_levels.js – nicht von Hand ändern).
   simLevel(cfg, bot, rnd) spielt ein Level mit dem Bot-Modell durch die echte Engine
   (Kalibrierung im Build und „Deine Chance“ im Level-Sheet).
   ========================================================= */
Object.assign(I18N.de, {
  'lv.score1': '{s} Punkte mit 3 Darts', 'lv.score1.d': 'Eine Aufnahme (3 Darts) auf die 20: mind. {s} Punkte.',
  'lv.score': '{s} Punkte mit {d} Darts', 'lv.score.d': 'Wirf {v} Aufnahmen auf die 20. Zusammen mind. {s} Punkte.', 'lv.score.boss': '{v} Aufnahmen, zusammen mind. {s}.',
  'lv.marks': '{s} Marks auf die {t}', 'lv.marks.d': '{d} Darts auf die {t}. Single=1, Double=2, Triple=3 Marks. Nebensegmente zählen nicht.',
  'lv.atc': 'Doppel-Runde: {s} Doppel', 'lv.atc.d': 'Doppel der Reihe nach ab D1. Pro Treffer zum nächsten. {d} Darts, schaffe mind. D{s}.',
  'lv.dbl': '{s}x {t} in {d} Darts', 'lv.dbl.d': '{d} Darts auf {t}. Triff mind. {s}-mal.',
  'lv.streak': '{r}x in Folge mind. {m}', 'lv.streak.d': 'Bis zu {v} Aufnahmen. Schaffe {r} Aufnahmen hintereinander mit mind. {m} Punkten.',
  'lv.co': 'Checkout bis {r}', 'lv.co.n': '{k}x Checkout bis {r}', 'lv.co.d': 'Checke {list} (Double-Out). Je {d} Darts pro Zahl.', 'lv.co.nd': 'Checke mind. {k} von {of}: {list} (Double-Out). Je {d} Darts pro Zahl.',
  'lv.konst': 'Konstanz: {s} von {v} ≥ {m}', 'lv.konst.d': '{v} Aufnahmen. Mind. {s} davon mit {m}+ Punkten.',
  'lv.bull': 'Bull: {s} Marks', 'lv.bull1': 'Bull: 1 Mark', 'lv.bull.d': '{d} Darts aufs Bull. 25=1 Mark, Bull=2 Marks.',
  'lv.tri': '{s}x {t} in {d} Darts', 'lv.tri.d': '{d} Darts auf {t}. Nur Triple zählt.',
  'lv.leg': '{a} in {m} Darts', 'lv.leg.d': 'Spiel {a} Double-Out. Fertig in max. {m} Darts.',
  'lv.bobs.r': "Bob's 27 ({a}–{b}): {s} Runden", 'lv.bobs.rd': 'Start 27. Je 3 Darts pro Doppel: Treffer +Doppelwert, kein Treffer −Doppelwert. Überlebe {s} Runden.',
  'lv.bobs.e': "Bob's 27 ({a}–{b}): {s} Punkte", 'lv.bobs.ed': 'Start 27. Je 3 Darts pro Doppel. Überleben und mind. {s} Punkte am Ende.',
  'lv.boss': 'Boss {i}', 'lv.boss50': 'Meilenstein-Boss {i}', 'lv.boss.d': 'Alle Stufen am Stück bestehen. Sterne = schwächste Stufe.'
});
const LV_DBL = ['D20', 'D16', 'D8', 'D18', 'D10', 'D12', 'D4', 'D14', 'D6', 'D2'];
const LV_POS = ['score', 'marks', 'dbl', 'streak', 'co', 'konst', 'prec', 'leg', 'bobs', 'boss'];
/* fester Rahmen eines Levels (hängt nur von n ab); variabel sind nur die kalibrierten Werte */
function lvFrame(n) {
  const a = levelAvg(n), blk = Math.floor((n - 1) / 10);
  return { a, blk, pos: LV_POS[(n - 1) % 10], visits: [n > 300 ? 3 : 1, 3, 5][blk % 3], num: ['20', '19', '20', '18'][blk % 4], atc: blk % 2 === 0, dbl: LV_DBL[Math.floor(blk / 2) % 10],
    run: Math.min(5, 3 + Math.floor(blk / 8)), prec: ['BULL', 'T20', 'T19'][blk % 3], start: a < 35 ? 170 : a < 50 ? 301 : 501, mile: n % 50 === 0 };
}
/* kalibrierte Werte k: score [s1,s2,s3] · marks/dbl/prec [darts,s1,s2,s3] · streak [min, Aufnahmen] · konst [min, nötige Aufnahmen] · co [darts je Zahl, nötig, Startzahlen …]
   leg [d1,d2,d3] · bobs [erstes, letztes Doppel, Endscore?, s1,s2,s3] · boss [k Stufe 1, k Checkout, k Serie] */
function genStage(kind, f, k, boss) {
  const P = (metric, op, stars) => ({ metric, op, stars });
  switch (kind) {
    case 'score': {
      const v = boss ? 3 : f.visits, o = { s: k[0], v, d: v * 3 };
      return { type: 'score_total', title: t(v === 1 ? 'lv.score1' : 'lv.score', o), desc: t(boss ? 'lv.score.boss' : v === 1 ? 'lv.score1.d' : 'lv.score.d', o), params: { visits: v, input: 'visit' }, pass: P('sum', '>=', k.slice()) };
    }
    case 'marks': {
      const o = { s: k[1], t: f.num, d: k[0] };
      return { type: 'target_hits', title: t('lv.marks', o), desc: t('lv.marks.d', o), params: { target: f.num, darts: k[0], scoring: 'marks', input: 'hit_sdt' }, pass: P('marks', '>=', k.slice(1)) };
    }
    case 'dbl': {
      const o = { s: k[1], t: f.dbl, d: k[0] };
      if (f.atc) return { type: 'doubles_atc', title: t('lv.atc', o), desc: t('lv.atc.d', o), params: { darts: k[0], sequence: ALL_DOUBLES.slice(), input: 'hit_miss' }, pass: P('progress', '>=', k.slice(1)) };
      return { type: 'double_hits', title: t('lv.dbl', o), desc: t('lv.dbl.d', o), params: { target: f.dbl, darts: k[0], input: 'hit_miss' }, pass: P('hits', '>=', k.slice(1)) };
    }
    case 'streak': {
      const v = boss ? 8 : k[1] || 10, o = { r: f.run, m: k[0], v };
      return { type: 'score_streak', title: t('lv.streak', o), desc: t('lv.streak.d', o), params: { min: k[0], run: f.run, maxVisits: v, input: 'visit' }, pass: P('longestRun', '>=', [f.run, f.run + 1, f.run + 2]) };
    }
    case 'co': {
      const starts = k.slice(2), need = k[1], o = { r: Math.max(...starts), k: need, of: starts.length, list: starts.join(', '), d: k[0] };
      return { type: 'checkout', title: t(need > 1 ? 'lv.co.n' : 'lv.co', o), desc: t(need > 1 ? 'lv.co.nd' : 'lv.co.d', o), params: { starts, dartsEach: k[0], input: 'dart' },
        pass: P('checkouts', '>=', boss ? [1, 1, 1] : [need, need + 1, need + 2]) };
    }
    case 'konst': {
      const s = k[1] || 5, o = { v: 8, m: k[0], s };
      return { type: 'konstanz_count', title: t('lv.konst', o), desc: t('lv.konst.d', o), params: { visits: 8, min: k[0], input: 'visit' }, pass: P('countAtLeast', '>=', [s, s + 1, s + 2]) };
    }
    case 'prec': {
      const o = { s: k[1], t: f.prec, d: k[0] };
      if (f.prec === 'BULL') return { type: 'target_hits', title: t(k[1] === 1 ? 'lv.bull1' : 'lv.bull', o), desc: t('lv.bull.d', o), params: { target: 'BULL', darts: k[0], scoring: 'marks', input: 'hit_bull' }, pass: P('marks', '>=', k.slice(1)) };
      return { type: 'target_hits', title: t('lv.tri', o), desc: t('lv.tri.d', o), params: { target: f.prec, darts: k[0], scoring: 'hits', input: 'hit_miss' }, pass: P('hits', '>=', k.slice(1)) };
    }
    case 'leg': {
      const o = { a: f.start, m: k[0] };
      return { type: 'leg', title: t('lv.leg', o), desc: t('lv.leg.d', o), params: { start: f.start, maxDarts: k[0], doubleOut: true, input: 'visit' }, pass: P('darts', '<=', k.slice()) };
    }
    case 'bobs': {
      const doubles = []; for (let d = k[0]; d <= k[1]; d++) doubles.push('D' + d);
      const o = { a: doubles[0], b: doubles[doubles.length - 1], s: k[3] };
      return { type: 'bobs27', title: t(k[2] ? 'lv.bobs.e' : 'lv.bobs.r', o), desc: t(k[2] ? 'lv.bobs.ed' : 'lv.bobs.rd', o), params: { doubles, start: 27, input: 'hits_per_round' }, pass: P(k[2] ? 'endScore' : 'roundsSurvived', '>=', k.slice(3)) };
    }
  }
  return null;
}
function genLevel(n, k) {
  const f = lvFrame(n);
  if (f.pos !== 'boss') return { n, ...genStage(f.pos, f, k, false) };
  const kinds = [f.mile ? 'leg' : 'score', 'co', 'streak'];
  const stages = kinds.map((x, i) => { const g = genStage(x, f, k[i], true); return { type: g.type, title: g.title, params: g.params, pass: g.pass }; });
  return { n, type: 'boss', title: f.mile ? t('lv.boss50', { i: n / 50 }) : t('lv.boss', { i: n / 10 }), desc: t('lv.boss.d'), params: { stages }, pass: { metric: 'allStages', op: 'min_stars', stars: [1, 2, 3] } };
}

/* Nächste Eingabe des Bots für den aktuellen Zustand (Dart, Treffer oder Bob's-Runde) */
function simEvent(st, c, bot, rnd) {
  const a = active(st, c), s = a.st, p = a.c.params;
  switch (a.c.type) {
    case 'score_total': case 'score_streak': case 'konstanz_count': case 'score100':
      return { k: 'dart', seg: botThrow('T' + (p.target || '20'), bot, rnd).seg };
    case 'target_hits': {
      const tg = p.target, aim = tg === 'BULL' || /^T/.test(tg) ? tg : 'T' + tg, seg = botThrow(aim, bot, rnd).seg;
      if (tg === 'BULL') return { k: 'hit', v: seg === 'BULL' || seg === '25' ? seg : 'MISS' };
      if (p.scoring === 'hits') return { k: 'hit', v: seg === tg ? 'HIT' : 'MISS' };
      return { k: 'hit', v: segNum(seg) === +tg ? seg[0] : 'MISS' };
    }
    case 'doubles_atc': { const tg = p.sequence[s.prog]; return { k: 'hit', v: botThrow(tg, bot, rnd).seg === tg ? 'HIT' : 'MISS' }; }
    case 'double_hits': return { k: 'hit', v: botThrow(p.target, bot, rnd).seg === p.target ? 'HIT' : 'MISS' };
    case 'checkout': return { k: 'dart', seg: botThrow(botAim(s.rem, 3 - s.vd), bot, rnd).seg };
    case 'leg': return { k: 'dart', seg: botThrow(botAim(s.rem, 3 - s.vd, { dOut: p.doubleOut !== false, dIn: p.doubleIn, opened: s.opened }), bot, rnd).seg };
    case 'bobs27': { const d = p.doubles[s.r]; let h = 0; for (let i = 0; i < 3; i++) if (botThrow(d, bot, rnd).seg === d) h++; return { k: 'hpr', h }; }
  }
  return null;
}
/* Eine komplette Runde simulieren → Messwert wie im Spiel */
function simLevel(cfg, bot, rnd) {
  const st = mkState(cfg);
  for (let i = 0; i < 2000 && !isDone(st, cfg); i++) { const ev = simEvent(st, cfg, bot, rnd); if (!ev) break; applyEv(st, ev, cfg); }
  return metricOf(st, cfg);
}
/* Anteil der Runden mit ≥ 1, 2, 3 Sternen */
function simChance(cfg, bot, runs, seed = 1) {
  const rnd = mulberry32(seed), c = [0, 0, 0];
  for (let i = 0; i < runs; i++) { const s = starsFor(cfg.pass, simLevel(cfg, bot, rnd)); for (let j = 0; j < s; j++) c[j]++; }
  return c.map(x => x / runs);
}
const lvBot = a => calibrateBot(a, botDqFor(a));

/* COMP_TABLE:START – generiert von tools/calib_levels.js: [Leg-Ø, Scoring-Ø auf die 20, Triple-%, Bull-Marks je Dart, Checkout-Chancen-%] */
const COMP_T = [[20,25.5,0.56,0.249,7.3],[25,30.7,1.1,0.294,10.3],[30,36,2.32,0.344,13.6],[35,40.7,4.23,0.397,16.3],[40,46.3,6.67,0.444,19.6],[45,52.6,9.47,0.493,21.3],[50,57.5,11.61,0.546,24.3],[55,63.1,14.2,0.598,26.4],[60,69,17.03,0.653,28.5],[65,75.2,20.13,0.713,30.8],[70,82.9,24.49,0.77,34.9],[75,88.8,27.98,0.831,36.5],[80,93.2,30.78,0.889,37.5],[85,101.5,36.25,0.947,40.8],[90,106.9,40.11,1.001,42.5],[95,112.1,43.97,1.051,44.3],[100,119.9,50.08,1.104,47.7],[105,126.2,55.27,1.143,49.7],[110,134.6,62.21,1.192,53.8]];
/* COMP_TABLE:END */

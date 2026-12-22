// Kalibriert alle Level mit dem Bot-Modell (Phase E1/E3) und schreibt data/levels.json (1–300), data/master.json (301–580),
// die Kompetenz-Tabelle in src/levelgen.js und den Report docs/level-kalibrierung.{md,csv}.
// Ziel: Ein Bot mit Ø A(n) schafft 1 Stern in 50–65 % der Versuche, Boss-Level in 35–50 %.
// Rahmen je Level (Typ, Messwert, Startwert, Aufnahmen) bleibt gleich, damit alte Bestwerte lesbar bleiben.
// Aufruf: node dev/tools/calib_levels.js [--old PFAD]   (--old: alte levels.json für den Vorher-Vergleich)
const fs = require('fs'), path = require('path');
const { load } = require('./lvenv');
const DEV = path.join(__dirname, '..');
const T = load();
const N_PATH = 300, N_ALL = 580, RUNS = 2000, SAMPLES = 12000;
const oldArg = process.argv.indexOf('--old');
const OLD = oldArg > 0 ? JSON.parse(fs.readFileSync(process.argv[oldArg + 1], 'utf8')) : null;
const GOAL = .575, WIN = [.53, .62], G2 = .30, G3 = .12;
const BOSS = .425, B2 = .52, B3 = .30;
const sum = a => a.reduce((x, y) => x + y, 0);
const inWin = p => p >= WIN[0] && p <= WIN[1];

/* ---------- Verteilungen ---------- */
const pGe = (arr, v) => { let c = 0; for (const x of arr) if (x >= v) c++; return c / arr.length; };
/* Schwelle (≥) mit P möglichst nah am Ziel, ab lo in Schritten st */
function thr(arr, goal, lo = 1, st = 1, hi = Math.max(...arr) + 1) {
  let best = lo, bd = 9;
  for (let v = lo; v <= hi; v += st) { const d = Math.abs(pGe(arr, v) - goal); if (d < bd - 1e-9) { bd = d; best = v; } }
  return best;
}
const stars3 = (arr, s1, g2 = G2, g3 = G3, st = 1) => { const s2 = Math.max(s1 + st, thr(arr, g2, s1 + st, st)); return [s1, s2, Math.max(s2 + st, thr(arr, g3, s2 + st, st))]; };
const sample = (n, f) => Array.from({ length: n }, f);
/* Aufnahmen (3 Darts auf T20) als große Stichprobe je Bot */
const visitsOf = (bot, rnd, n) => sample(n, () => { let s = 0; for (let i = 0; i < 3; i++) s += T.segVal(T.botThrow('T20', bot, rnd).seg); return s; });
const bestRun = (v, min) => { let c = 0, b = 0; for (const s of v) { if (s >= min) { c++; if (c > b) b = c; } else c = 0; } return b; };
/* Treffer-Level: kleinste Dartzahl (ab d0), bei der eine Schwelle ins Zielfenster passt */
function hitsFit(value, d0, dMax) {
  const runs = sample(SAMPLES, () => sample(dMax, value));
  let best = null;
  for (let d = d0; d <= dMax; d += 3) {
    const arr = runs.map(r => { let s = 0; for (let i = 0; i < d; i++) s += r[i]; return s; });
    const s1 = thr(arr, GOAL), p = pGe(arr, s1), e = Math.abs(p - GOAL);
    if (!best || e < best.e - .01) best = { e, k: [d, ...stars3(arr, s1)] };
    if (inWin(p)) return [d, ...stars3(arr, s1)];
  }
  return best.k;
}
const BOGEY = [159, 162, 163, 165, 166, 168, 169];
function coProb(start, de, bot, seed, n = 2500) {
  const cfg = { type: 'checkout', params: { starts: [start], dartsEach: de }, pass: { op: '>=', stars: [1, 1, 1] } };
  return T.simChance(cfg, bot, n, seed)[0];
}
function atLeast(ps, need) { let d = [1]; for (const p of ps) { const e = Array(d.length + 1).fill(0); d.forEach((x, i) => { e[i] += x * (1 - p); e[i + 1] += x * p; }); d = e; } return sum(d.slice(need)); }

/* ---------- je Typ ---------- */
function calib(n, prevBobs) {
  const f = T.lvFrame(n), bot = T.lvBot(f.a), rnd = T.mulberry32(4711);
  const cr = v => T.mulberry32(v);
  const R = Math.round(n <= 300 ? Math.max(40, Math.min(150, 40 + (f.a - 26) * 2.4)) : Math.min(170, 150 + (f.a - 73)));
  const cache = {}, cp = (v, de) => cache[v + '|' + de] ?? (cache[v + '|' + de] = coProb(v, de, bot, 99));
  switch (f.pos) {
    case 'score': { const v = visitsOf(bot, rnd, SAMPLES * f.visits), a = sample(SAMPLES, (_, i) => sum(v.slice(i * f.visits, (i + 1) * f.visits))); return stars3(a, thr(a, GOAL)); }
    case 'marks': return hitsFit(() => { const g = T.botThrow('T' + f.num, bot, rnd).seg; return T.segNum(g) === +f.num ? { S: 1, D: 2, T: 3 }[g[0]] : 0; }, 9, 21);
    case 'dbl': return hitsFit(() => (T.botThrow('D16', bot, rnd).seg === 'D16' ? 1 : 0), f.atc ? 30 : 15, f.atc ? 45 : 33);
    case 'prec':
      if (f.prec === 'BULL') return hitsFit(() => { const g = T.botThrow('BULL', bot, rnd).seg; return g === 'BULL' ? 2 : g === '25' ? 1 : 0; }, 12, 21);
      return hitsFit(() => (T.botThrow(f.prec, bot, rnd).seg === f.prec ? 1 : 0), 12, 45);
    case 'streak': case 'konst': {
      // Aufnahmen haben oft dieselben Punktzahlen (41, 60, 61 …): passt keine Mindestpunktzahl, hilft eine andere Höchstzahl Aufnahmen (Serie)
      // bzw. 3, 4 oder 6 statt 5 nötige Aufnahmen (Konstanz)
      const st = f.pos === 'streak', m = st ? 14 : 8, v = visitsOf(bot, rnd, SAMPLES * m), rs = sample(SAMPLES, (_, i) => v.slice(i * m, (i + 1) * m));
      const pr = (min, x) => rs.filter(r => (st ? bestRun(r.slice(0, x), min) >= f.run : r.filter(s => s >= min).length >= x)).length / SAMPLES;
      let best = null;
      for (const x of st ? [10, 11, 12, 13, 14, 9, 8] : [5, 4, 6, 3]) {
        for (let min = 5; min <= 180; min++) { const p = pr(min, x), e = Math.abs(p - GOAL); if (!best || e < best.e - 1e-9) best = { e, k: [min, x] }; if (p < .3) break; }
        if (best.e < .045) return best.k;
      }
      return best.k;
    }
    case 'leg': {
      const d = sample(SAMPLES / 3, () => T.simLevel({ type: 'leg', params: { start: f.start, maxDarts: 0, doubleOut: true } }, bot, rnd));
      const q = (g, hi) => { let b = 9, bd = 9; for (let m = 6; m <= hi; m += 3) { const e = Math.abs(d.filter(x => x <= m).length / d.length - g); if (e < bd) { bd = e; b = m; } } return b; };
      const pq = m => d.filter(x => x <= m).length / d.length;
      let m1 = q(GOAL, 300);
      // ganze Aufnahmen bevorzugt; liegt das Raster daneben, zählt das Limit auf den Dart genau
      if (!inWin(pq(m1))) for (const m of [m1 - 2, m1 - 1, m1 + 1, m1 + 2]) if (Math.abs(pq(m) - GOAL) < Math.abs(pq(m1) - GOAL)) m1 = m;
      const m2 = q(G2, m1 - 2); return [m1, m2, q(G3, m2 - 2)];
    }
    case 'co': {
      const de0 = n > 150 ? 6 : 9, lo = Math.max(2, Math.round(R * .6)), r = cr(n * 7919);
      let best = null;
      for (const [de, need] of [[de0, 1], [de0, 2], [15 - de0, 1], [15 - de0, 2], [6, 3], [9, 3]]) {
        for (let i = 0; i < 40; i++) {
          const st = []; let guard = 0;
          while (st.length < need + 2 && guard++ < 500) { const v = lo + Math.floor(r() * (R - lo + 1)); if (!BOGEY.includes(v) && !st.includes(v)) st.push(v); }
          const p = atLeast(st.map(v => cp(v, de)), need), e = Math.abs(p - GOAL);
          if (e < .025) return [de, need, ...st];
          if (!best || e < best.e) best = { e, k: [de, need, ...st] };
        }
        if (best.e < .045) return best.k;
      }
      return best.k;
    }
    case 'bobs': {
      const wantEnd = prevBobs === 'endScore';
      const cand = [];
      const part = Math.floor((n - 1) / 10) % 2 === 1 && f.a >= 45;
      if (wantEnd) for (let s = part ? 11 : 1; s >= 1; s--) cand.push([s, s + 9]);
      else for (let e = 10; e <= 20; e++) cand.push([1, e]);
      let best = null;
      const hr = sample(SAMPLES, () => sample(20, () => { let h = 0; for (let i = 0; i < 3; i++) if (T.botThrow('D16', bot, rnd).seg === 'D16') h++; return h; }));
      for (const [a, b] of cand) {
        const arr = hr.map(h => { let s = 27, rd = 0; for (let d = a; d <= b; d++) { s += h[d - 1] ? h[d - 1] * 2 * d : -2 * d; if (s <= 0) return wantEnd ? 0 : rd; rd++; } return wantEnd ? s : rd; });
        const L = b - a + 1, s1 = wantEnd ? thr(arr, GOAL, 5, 5) : thr(arr, GOAL, 2, 1, L - 2), p = pGe(arr, s1), e = Math.abs(p - GOAL);
        let st3 = wantEnd ? stars3(arr, s1, G2, G3, 5) : [s1, Math.min(L - 1, Math.max(s1 + 1, thr(arr, G2, s1 + 1, 1, L - 1))), L];
        if (!best || e < best.e - .01) best = { e, k: [a, b, wantEnd ? 1 : 0, ...st3] };
        if (inWin(p)) return [a, b, wantEnd ? 1 : 0, ...st3];
      }
      return best.k;
    }
    case 'boss': {
      const r = cr(n * 7919);
      // Checkout-Stufe: höchster Startwert bis R mit rund 70 % Chance
      let co = null;
      for (const de of n > 150 ? [6, 9] : [9, 6]) {
        const c = []; for (let v = R; v >= Math.max(8, Math.round(R * .35)); v--) if (!BOGEY.includes(v)) c.push(v);
        const ok = c.filter(v => Math.abs(cp(v, de) - .7) < .035);
        if (ok.length) { co = [de, 1, ok[Math.floor(r() * Math.min(5, ok.length))]]; break; }
        const nb = c.reduce((x, v) => (Math.abs(cp(v, de) - .7) < Math.abs(cp(x, de) - .7) ? v : x), c[0]);
        if (!co || Math.abs(cp(nb, de) - .7) < Math.abs(cp(co[2], co[0]) - .7)) co = [de, 1, nb];
      }
      const pc = coProb(co[2], co[0], bot, 7, 6000);
      const v = visitsOf(bot, rnd, SAMPLES * 8), rs = sample(SAMPLES, (_, i) => v.slice(i * 8, (i + 1) * 8));
      const pm = []; for (let m = 5; m <= 120; m++) pm.push([m, rs.filter(x => bestRun(x, m) >= f.run).length / SAMPLES]);
      let first, d;
      if (f.mile) { d = sample(SAMPLES / 3, () => T.simLevel({ type: 'leg', params: { start: f.start, maxDarts: 0, doubleOut: true } }, bot, rnd)); first = []; for (let m = 6; m <= 240; m += 3) first.push([m, d.filter(x => x <= m).length / d.length]); }
      else { d = sample(SAMPLES, (_, i) => sum(rs[i].slice(0, 3))); first = []; for (let s = 10; s <= 420; s++) first.push([s, pGe(d, s)]); }
      const want = Math.sqrt(BOSS / pc); let best = null;
      // Leg-Limits gehen in Schritten von 3 Darts: bei hohem Ø ist das Raster grob, dann gleicht die Serie aus
      for (const tol of [.12, .25, 1]) if (!best) for (const [s, p1] of first) { if (Math.abs(p1 - want) > tol) continue; for (const [m, p3] of pm) { if (Math.abs(p3 - want) > tol) continue; const e = Math.abs(p1 * p3 * pc - BOSS) + .15 * Math.abs(p1 - p3); if (!best || e < best.e) best = { e, s, m }; } }
      let k1;
      if (f.mile) { const q = (g, hi) => first.filter(x => x[0] <= hi).reduce((x, y) => (Math.abs(y[1] - g) < Math.abs(x[1] - g) ? y : x))[0]; const m2 = q(B2, best.s - 3); k1 = [best.s, m2, q(B3, m2 - 3)]; }
      else k1 = stars3(d, best.s, B2, B3);
      return [k1, co, [best.m]];
    }
  }
}

/* ---------- Lauf (auf alle Kerne verteilt) ---------- */
const cfgOf = L => ({ src: 'level', n: L.n, type: L.type === 'boss' ? 'multi' : L.type, boss: L.type === 'boss', params: L.params, pass: L.pass });
/* unabhängige Prüfung: 2 000 Runden mit anderem Zufall durch die echte Engine, dazu „benötigter Ø“ (P = Ziel) */
function check(L) {
  const c = cfgOf(L), a = T.levelAvg(L.n), p = T.simChance(c, T.lvBot(a), RUNS, 90210 + L.n), g = L.type === 'boss' ? BOSS : GOAL;
  // benötigter Ø: wo die Kurve P(Ø) das Ziel kreuzt (Stützstellen mit gleichem Zufall)
  const xs = [-16, -12, -8, -4, 0, 4, 8, 12, 16].map(d => Math.max(20, Math.min(110, a + d))), ps = xs.map(x => T.simChance(c, T.lvBot(x), 600, 5 + L.n)[0]);
  let eff = ps[0] >= g ? xs[0] : xs[xs.length - 1];
  for (let i = 0; i < xs.length - 1; i++) if (ps[i] < g && ps[i + 1] >= g) { eff = xs[i] + (xs[i + 1] - xs[i]) * (g - ps[i]) / (ps[i + 1] - ps[i]); break; }
  return { n: L.n, type: L.type, title: L.title, a, p, eff };
}
const prev = T.LEVELS, W = require('worker_threads');
if (!W.isMainThread) {
  W.parentPort.on('message', n => {
    const k = calib(n, n <= N_PATH ? prev[n - 1].pass.metric : 'endScore'), L = T.genLevel(n, k);
    W.parentPort.postMessage({ n, k, L, after: check(L), before: OLD && OLD[n - 1] ? check(OLD[n - 1]) : null });
  });
} else {
  const t0 = Date.now(), res = []; let next = 1, got = 0;
  for (let i = 0; i < Math.min(16, require('os').cpus().length); i++) {
    const w = new W.Worker(__filename, { argv: process.argv.slice(2) });
    w.on('error', e => { console.error(e); process.exit(1); });
    const give = () => (next <= N_ALL ? w.postMessage(next++) : w.terminate());
    w.on('message', r => { res[r.n] = r; if (++got % 100 === 0) console.error(got, ((Date.now() - t0) / 1000).toFixed(0) + ' s'); if (got === N_ALL) finish(res.slice(1), t0); give(); });
    give();
  }
}

function finish(res, t0) {
const K = [null, ...res.map(r => r.k)], lv = res.map(r => r.L), after = res.map(r => r.after), before = OLD ? res.map(r => r.before).filter(Boolean) : null;

fs.writeFileSync(DEV + '/data/levels.json', JSON.stringify(lv.slice(0, N_PATH)));
fs.writeFileSync(DEV + '/data/master.json', JSON.stringify(K.slice(N_PATH + 1)));
/* Kompetenz-Tabelle: was ein Bot je Ø im Schnitt schafft (Scoring-Ø, Triple-%, Bull-Marks je Dart, Checkout-Chancen-%) */
const CT = [];
for (let a = 20; a <= 110; a += 5) {
  const bot = T.lvBot(a), r = T.mulberry32(77); let s = 0, t3 = 0, bm = 0; const N = 40000;
  for (let i = 0; i < N; i++) { const g = T.botThrow('T20', bot, r).seg; s += T.segVal(g); if (g === 'T20') t3++; const b = T.botThrow('BULL', bot, r).seg; bm += b === 'BULL' ? 2 : b === '25' ? 1 : 0; }
  let c = 0, l = 0; const cfg = { type: 'leg', params: { start: 501, maxDarts: 0, doubleOut: true } };
  for (let i = 0; i < 1500; i++) { const st = T.mkState(cfg); while (!T.isDone(st, cfg)) T.applyEv(st, T.simEvent(st, cfg, bot, r), cfg); c += st.log.coC; l += st.log.coL; }
  CT.push([a, +(s / N * 3).toFixed(1), +(t3 / N * 100).toFixed(2), +(bm / N).toFixed(3), +(l / c * 100).toFixed(1)]);
}
const src = DEV + '/src/levelgen.js', code = fs.readFileSync(src, 'utf8'), re = /\/\* COMP_TABLE:START[\s\S]*?COMP_TABLE:END \*\//;
if (!re.test(code)) throw new Error('Marker fehlt');
fs.writeFileSync(src, code.replace(re, `/* COMP_TABLE:START – generiert von tools/calib_levels.js: [Leg-Ø, Scoring-Ø auf die 20, Triple-%, Bull-Marks je Dart, Checkout-Chancen-%] */
const COMP_T = ${JSON.stringify(CT)};
/* COMP_TABLE:END */`));

/* ---------- Report ---------- */
const pc = x => Math.round(x * 100) + ' %', f1 = x => x.toFixed(1).replace('.', ',');
const stat = (rows, boss) => {
  const r = rows.filter(x => (x.type === 'boss') === boss), lo = boss ? .35 : .5, hi = boss ? .5 : .65, p = r.map(x => x.p[0]);
  return { n: r.length, ok: p.filter(x => x >= lo && x <= hi).length, min: Math.min(...p), max: Math.max(...p), avg: sum(p) / p.length };
};
const dev = rows => { const d = rows.map(x => x.eff - x.a); return { rms: Math.sqrt(sum(d.map(x => x * x)) / d.length), max: Math.max(...d.map(Math.abs)) }; };
const jump = rows => { const r = rows.filter(x => x.type !== 'boss'); let m = 0; for (let i = 1; i < r.length; i++) m = Math.max(m, Math.abs(r[i].eff - r[i - 1].eff)); return m; };
const P1 = after.slice(0, N_PATH), PM = after.slice(N_PATH);
const line = (name, rows) => { const a = stat(rows, false), b = stat(rows, true), d = dev(rows); return `| ${name} | ${a.ok}/${a.n} (${pc(a.min)}–${pc(a.max)}, Ø ${pc(a.avg)}) | ${b.ok}/${b.n} (${pc(b.min)}–${pc(b.max)}, Ø ${pc(b.avg)}) | ${f1(d.rms)} | ${f1(jump(rows))} |`; };
const types = [...new Set(P1.map(x => x.type))];
const md = `# Level-Kalibrierung (Phase E1/E3)

Erzeugt von \`dev/tools/calib_levels.js\` (nicht von Hand ändern). Jedes Level wurde ${RUNS.toLocaleString('de-DE')}× mit dem Bot-Modell auf Ø A(n) durch die echte Spiel-Engine gespielt, mit anderem Zufall als bei der Kalibrierung. A(n) = 26 … 73 für Level 1–300, im Meister-Modus 73 + 0,1·(n − 300) bis 95.

**Ziel:** 1 Stern in 50–65 % der Versuche, Boss 35–50 %. „Benötigter Ø“ ist der Schnitt, bei dem ein Bot genau die Ziel-Chance hat (57,5 %, Boss 42,5 %); er sollte A(n) folgen.

| | Level im Ziel (Spanne, Mittel) | Boss im Ziel | Abweichung benötigter Ø zu A(n), RMS | größter Sprung zum Nachbarlevel (Ø, ohne Boss) |
|---|---|---|---|---|
${before ? line('vorher 1–300', before) + '\n' : ''}${line('neu 1–300', P1)}
${line('Meister 301–580', PM)}

## Je Typ (Level 1–300)

| Typ | ${before ? 'vorher: 1 Stern | ' : ''}neu: 1 Stern | neu: 2 Sterne (Mittel) | neu: 3 Sterne (Mittel) |
|---|${before ? '---|' : ''}---|---|---|
${types.map(ty => { const a = P1.filter(x => x.type === ty), b = before && before.filter(x => x.type === ty), rg = r => pc(Math.min(...r.map(x => x.p[0]))) + '–' + pc(Math.max(...r.map(x => x.p[0]))); const m = i => pc(sum(a.map(x => x.p[i])) / a.length); return `| ${ty} | ${b ? rg(b) + ' | ' : ''}${rg(a)} | ${m(1)} | ${m(2)} |`; }).join('\n')}

## Außerhalb des Zielbereichs

${after.filter(x => { const b = x.type === 'boss'; return x.p[0] < (b ? .35 : .5) || x.p[0] > (b ? .5 : .65); }).map(x => `- Level ${x.n} „${x.title}“: ${pc(x.p[0])}`).join('\n') || 'Keines.'}

## Was sich geändert hat

- Typ, Messwert, Startwert (170/301/501) und Ziel je Level sind gleich geblieben, damit alte Bestwerte vergleichbar bleiben. Bereits erspielte Sterne, freigeschaltete Level, XP und Rekorde werden nicht neu berechnet.
- Angepasst sind Schwellen, Mindestpunkte (Serie, Konstanz), nötige Aufnahmen (Konstanz: 3–6 statt immer 5 von 8), Höchstzahl Aufnahmen (Serie: 8–14 statt 10), Dart-Limits, Checkout-Zahlen und bei Bob's 27 die Doppel-Auswahl.
- Passt bei Treffer-Leveln keine Schwelle, hat das Level mehr Darts (z. B. T20/T19 am Anfang), nie weniger als vorher.

## Grenzen

- Das Bot-Modell streut gleichmäßig um den Zielpunkt. Echte Spieler haben Vorlieben, Tagesform und Wurfgruppen; die Doppelquote je Ø ist ein Erfahrungswert (\`botDqFor\`). Die Werte sind Schätzungen, keine Messung an Menschen.
- Einzelwerte aus ${RUNS} Runden streuen um rund ±2 Prozentpunkte.

Alle Level einzeln: \`level-kalibrierung.csv\`.
`;
fs.writeFileSync(DEV + '/docs/level-kalibrierung.md', md);
fs.writeFileSync(DEV + '/docs/level-kalibrierung.csv', 'level;typ;titel;ziel_avg;p1;p2;p3;benoetigter_avg' + (before ? ';p1_vorher' : '') + '\n' + after.map((x, i) => [x.n, x.type, '"' + x.title.replace(/"/g, '""') + '"', x.a.toFixed(1), ...x.p.map(v => (v * 100).toFixed(1)), x.eff.toFixed(1), ...(before ? [before[i] ? (before[i].p[0] * 100).toFixed(1) : ''] : [])].join(';')).join('\n') + '\n');
console.log(md);
console.error(((Date.now() - t0) / 1000).toFixed(0) + ' s');
}

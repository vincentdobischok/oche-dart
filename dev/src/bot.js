/* =========================================================
   BOTS: Dart-für-Dart-Simulation auf echter Board-Geometrie
   Treffer = 2D-Normalverteilung um den Zielpunkt (mm).
   sig  = Streuung beim Scoren/Setup, sigD = Streuung auf Doppel/Bull.
   Beide werden per Monte-Carlo + Bisektion auf Ziel-Ø und Doppelquote kalibriert.
   ========================================================= */
const BOT_PRESETS = [
  { id: 'kneipe', get name() { return t('bot.kneipe'); }, avg: 30 },
  { id: 'verein', get name() { return t('bot.verein'); }, avg: 45 },
  { id: 'liga', get name() { return t('bot.liga'); }, avg: 60 },
  { id: 'semi', get name() { return t('bot.semi'); }, avg: 75 },
  { id: 'profi', get name() { return t('bot.profi'); }, avg: 95 },
  { id: 'welt', get name() { return t('bot.welt'); }, avg: 105 }
];

/* typische Doppelquote zu einem Schnitt (Erfahrungswerte Amateur → Profi) */
const botDqFor = avg => clamp(4 + 0.33 * avg, 5, 45);
function botPresetName(avg) {
  const p = BOT_PRESETS.find(x => Math.abs(x.avg - avg) < 0.5);
  return p ? p.name : null;
}
/* deterministischer Zufall für die Kalibrierung */
function mulberry32(a) {
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function gauss2(rnd) {
  let u = 0; while (u === 0) u = rnd();
  const v = rnd(), m = Math.sqrt(-2 * Math.log(u));
  return [m * Math.cos(2 * Math.PI * v), m * Math.sin(2 * Math.PI * v)];
}
/* Segment an Punkt (x, y) in mm, Ursprung Bull, y nach unten */
function segAt(x, y) {
  const R = BOARD.r, r = Math.hypot(x, y);
  if (r <= R.bull) return 'BULL';
  if (r <= R.outerBull) return '25';
  if (r > R.doubleOut) return 'MISS';
  const ang = (Math.atan2(x, -y) * 180 / Math.PI + 369) % 360;
  const n = BOARD.order[Math.floor(ang / 18) % 20];
  if (r >= R.doubleIn) return 'D' + n;
  if (r >= R.tripleIn && r <= R.tripleOut) return 'T' + n;
  return 'S' + n;
}
/* Zielpunkt eines Felds */
function aimPoint(tok) {
  if (tok === 'BULL' || tok === '25') return [0, 0];
  const n = +tok.slice(1), i = BOARD.order.indexOf(n), a = i * 18 * Math.PI / 180;
  const r = tok[0] === 'T' ? 103 : tok[0] === 'D' ? 166 : 134;
  return [r * Math.sin(a), -r * Math.cos(a)];
}
const botIsDblAim = tok => tok === 'BULL' || tok[0] === 'D';
function botThrow(tok, bot, rnd) {
  const [ax, ay] = aimPoint(tok);
  const s = botIsDblAim(tok) ? bot.sigD : bot.sig;
  const [gx, gy] = gauss2(rnd);
  const x = ax + gx * s, y = ay + gy * s;
  return { seg: segAt(x, y), x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
}
/* Wohin zielt der Bot? rem = Rest, k = Darts übrig in der Aufnahme */
const BOT_SETUP = Array.from({ length: 20 }, (_, i) => 'S' + (20 - i)).concat(['25'], Array.from({ length: 11 }, (_, i) => 'T' + (20 - i)));
const NICE_LEAVES = [32, 40, 16, 24, 36, 20, 8];
function botAim(rem, k, o = {}) {
  const dOut = o.dOut !== false;
  if (o.dIn && !o.opened) return 'D20';
  if (!dOut) {
    if (rem <= 20) return 'S' + rem;
    if (rem === 25) return '25';
    if (rem === 50) return 'BULL';
    if (rem <= 60 && rem % 3 === 0) return 'T' + rem / 3;
    if (rem <= 40 && rem % 2 === 0) return 'D' + rem / 2;
    if (rem <= 60) return 'T' + Math.ceil((rem - 20) / 3);
    return 'T20';
  }
  const route = coRoute(rem);
  if (route && route.length <= k) return route[0];
  if (rem > 170) {
    // Bogey-Rest vermeiden, wenn es billig geht
    if (rem <= 230 && BOGEYS.includes(rem - 60) && !BOGEYS.includes(rem - 57)) return 'T19';
    return 'T20';
  }
  // Setup: Dart wählen, der den besten Rest stehen lässt
  let best = 'T20', bs = -1e9;
  for (const c of BOT_SETUP) {
    const left = rem - segVal(c);
    if (left < 2) continue;
    const rt = coRoute(left);
    let s = rt ? 40 - 10 * rt.length : (left > 170 ? -20 : -40);
    if (rt && rt.length <= k - 1) s += 100;
    if (dblTarget(left)) s += 15 + (NICE_LEAVES.includes(left) ? 10 : 0);
    if (c[0] === 'S' || c === '25') s += 6;            // Singles sind sicherer
    s += segVal(c) / 100;
    if (s > bs) { bs = s; best = c; }
  }
  return best;
}
/* Ein Solo-Leg simulieren (für Kalibrierung + Test) */
function botSimLeg(bot, rnd, start = 501, o = {}) {
  let rem = start, darts = 0, att = 0, hit = 0, opened = !o.dIn;
  const dOut = o.dOut !== false;
  while (darts < 600) {
    const vStart = rem;
    let done = false;
    for (let k = 3; k >= 1; k--) {
      const aim = botAim(rem, k, { dOut, dIn: o.dIn, opened });
      const { seg } = botThrow(aim, bot, rnd);
      darts++;
      const tgt = dOut ? dblTarget(rem) : null;
      if (tgt) { att++; if (seg === tgt) hit++; }
      let val = segVal(seg);
      if (!opened) { if (isDbl(seg)) opened = true; else val = 0; }
      const nr = rem - val;
      if (nr === 0 && (isDbl(seg) || !dOut)) { return { darts, att, hit }; }
      if (nr < 0 || (dOut && nr <= 1)) { rem = vStart; done = true; break; }
      rem = nr;
    }
    if (done) continue;
  }
  return { darts, att, hit };
}
function botSimStats(bot, legs, seed = 1, start = 501, o = {}) {
  const rnd = mulberry32(seed);
  let d = 0, a = 0, h = 0;
  for (let i = 0; i < legs; i++) { const r = botSimLeg(bot, rnd, start, o); d += r.darts; a += r.att; h += r.hit; }
  return { avg: start * legs / d * 3, dq: a ? h / a * 100 : 0, darts: d };
}
/* Trefferquote auf ein Doppel bei Streuung s (Monte-Carlo, alle Doppel geometrisch gleich) */
function botDblRate(s, n = 6000, seed = 7) {
  const rnd = mulberry32(seed);
  let h = 0;
  for (let i = 0; i < n; i++) {
    const t = i % 10 === 9 ? 'D8' : i % 2 ? 'D16' : 'D20';
    const [ax, ay] = aimPoint(t), [gx, gy] = gauss2(rnd);
    if (segAt(ax + gx * s, ay + gy * s) === t) h++;
  }
  return h / n * 100;
}
const BOT_CACHE = new Map();
/* Exakte Kalibrierung (Monte-Carlo, ~0,3–0,5 s) – nur noch zum Erzeugen der Lookup-Tabelle */
function calibrateExact(avg, dq, legs = 160) {
  avg = clamp(avg, BOT_MIN_AVG, BOT_MAX_AVG);
  dq = clamp(dq == null ? botDqFor(avg) : dq, 3, 60);
  // 1) Doppel-Streuung: Quote fällt monoton mit s
  let lo = 1, hi = 200;
  for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (botDblRate(m) > dq) lo = m; else hi = m; }
  const sigD = (lo + hi) / 2;
  // 2) Scoring-Streuung: Ø fällt monoton mit s (gleiche Zufallszahlen in jedem Schritt)
  lo = 1; hi = 400;
  for (let i = 0; i < 16; i++) {
    const m = (lo + hi) / 2;
    if (botSimStats({ sig: m, sigD }, legs, 11).avg > avg) lo = m; else hi = m;
  }
  return { sig: Math.round((lo + hi) / 2 * 100) / 100, sigD: Math.round(sigD * 100) / 100 };
}
/* BOT_TABLE:START – generiert von qa/gen_bottable.js (nicht von Hand ändern) */
const BOT_T_AVG = [20,25,30,35,40,45,50,55,60,65,70,75,80,85,90,95,100,105,110];
const BOT_T_DQ = [5,10,15,20,25,30,35,40,45,50,55,60];
const BOT_T_SIG = [[69.99,83.93,93.37,98.68,102.35,103.82,109.67,111.46,112.1,114.04,115.64,115.95],[35.7,54.72,66.04,70.65,76.69,75.73,79.71,82.79,85.36,86.01,87.7,87.87],[19.97,35.96,43.43,50.16,52.25,54.61,57.93,56.67,59.83,61.83,62.63,62.6],[16.34,23.27,30.34,33.14,35.09,37.7,39.21,40.1,40.35,42.44,42.98,43.37],[12.51,18.58,22.98,24.72,26.13,26.98,27.98,28.88,29.47,30.31,30.77,30.88],[8.5,14.61,18.29,19.93,20.74,21.83,22.65,23.3,23.85,23.77,24.07,24.63],[4.61,11.68,16.12,17.36,18.03,18.65,19.4,19.83,20.31,20.45,20.45,20.45],[1,10.26,13.38,15.11,16.03,16.77,17.14,17.73,17.73,18.1,18.05,18.32],[1,7.57,11.41,13.17,14.09,14.43,14.85,15.41,15.89,16.07,16.39,16.56],[1,5.89,9.37,10.35,12.36,13.11,13.36,13.68,13.96,14.12,14.16,14.33],[1,2.54,8.03,9.58,10.48,11.61,12.23,12.54,12.66,12.63,13.08,13.14],[1,2.19,7.07,8.15,9.35,10.19,10.6,11.38,11.52,11.79,11.79,12],[1,1,5.2,6.87,8.35,9.25,9.6,9.95,10.29,10.46,10.74,10.81],[1,1,4.16,5.49,6.83,8.02,8.13,8.61,9.23,9.47,9.94,9.99],[1,1,3.06,5,6,6.76,7.52,7.94,8.06,8.44,8.56,8.97],[1,1,2.57,4.04,5.26,5.7,6.66,7.04,7.33,7.54,7.54,7.61],[1,1,1.76,2.88,4.16,5.15,5.62,6.18,6.24,6.84,6.97,7.07],[1,1,1,2.78,4.05,4.39,4.92,5.34,5.39,5.86,6.12,6.17],[1,1,1,2.18,2.85,3.88,4.16,4.47,5.05,5.35,5.5,5.61]];
const BOT_T_SIGD = [41.31,37.11,33.18,30.88,28.07,26.23,25.06,23.73,22.69,21.4,20.24,19.19,18.12,17.39,16.68,16.04,15.38,14.74,14.27,13.76,13.27,12.79,12.31,11.84,11.45,11.01,10.64,10.27,9.92,9.61,9.3,9.03,8.77,8.51,8.26,8.09,7.86,7.62,7.4,7.2,7.06,6.84,6.63,6.5,6.35,6.16,5.99,5.86,5.72,5.6,5.49,5.37,5.28,5.15,5.04,4.92,4.84,4.75];   // Doppelquote 3 … 60 %
/* BOT_TABLE:END */
/* lineare Interpolation in einem sortierten Raster */
function lerpIdx(arr, v) {
  v = clamp(v, arr[0], arr[arr.length - 1]);
  let i = 0; while (i < arr.length - 2 && v > arr[i + 1]) i++;
  return [i, (v - arr[i]) / (arr[i + 1] - arr[i])];
}
/* Sofortige Kalibrierung über die eingebettete Tabelle (bilinear) – blockiert die UI nicht */
function calibrateBot(avg, dq) {
  avg = clamp(avg, BOT_MIN_AVG, BOT_MAX_AVG);
  dq = clamp(dq == null ? botDqFor(avg) : dq, 3, 60);
  const key = avg.toFixed(1) + '|' + dq.toFixed(1);
  if (BOT_CACHE.has(key)) return BOT_CACHE.get(key);
  if (typeof BOT_T_SIG === 'undefined') { const r = calibrateExact(avg, dq); BOT_CACHE.set(key, r); return r; }
  const [i, fa] = lerpIdx(BOT_T_AVG, avg), [j, fd] = lerpIdx(BOT_T_DQ, dq);
  const g = (a, b) => BOT_T_SIG[a][b];
  const sig = (1 - fa) * ((1 - fd) * g(i, j) + fd * g(i, j + 1)) + fa * ((1 - fd) * g(i + 1, j) + fd * g(i + 1, j + 1));
  const k = clamp(dq - 3, 0, BOT_T_SIGD.length - 1), k0 = Math.floor(k), k1 = Math.min(k0 + 1, BOT_T_SIGD.length - 1);
  const sigD = BOT_T_SIGD[k0] + (BOT_T_SIGD[k1] - BOT_T_SIGD[k0]) * (k - k0);
  const res = { sig: Math.round(sig * 100) / 100, sigD: Math.round(sigD * 100) / 100 };
  BOT_CACHE.set(key, res);
  return res;
}

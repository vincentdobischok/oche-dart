// Bot-Kalibrierung prüfen: pro Preset 2000 Legs simulieren, Ø + Doppelquote ausgeben
const fs = require('fs'), vm = require('vm'), path = require('path');
const T = path.join(__dirname, '..');
const core = fs.readFileSync(T + '/src/core.js', 'utf8');
const head = core.slice(0, core.indexOf('ZUSTAND & PERSISTENZ'));
const code = 'const CHECKOUTS = ' + fs.readFileSync(T + '/data/checkouts.json', 'utf8') + ';\n' +
  fs.readFileSync(T + '/src/board.js', 'utf8') + '\n' + fs.readFileSync(T + '/src/i18n.js', 'utf8') + '\n' + head.replace(/\/\*[=\s]*$/, '') + '\n' +
  fs.readFileSync(T + '/src/bot.js', 'utf8') + '\nthis.API = { BOT_PRESETS, calibrateBot, botSimStats, botDqFor, segAt, botAim };';
const ctx = { console, Math, Date, Intl }; vm.createContext(ctx); vm.runInContext(code, ctx);
const A = ctx.API;
// Geometrie-Stichproben
const chk = [[0, -103, 'T20'], [0, -166, 'D20'], [103, 0, 'T6'], [0, 0, 'BULL'], [0, 10, '25'], [0, -180, 'MISS'], [0, -60, 'S20']];
let fail = 0;
for (const [x, y, e] of chk) if (A.segAt(x, y) !== e) { console.log('FAIL segAt', x, y, A.segAt(x, y), e); fail++; }
const extra = [[47.3, 31]];
const rows = A.BOT_PRESETS.map(p => [p.name, p.avg, A.botDqFor(p.avg)]).concat(extra.map(([a, d]) => ['Mein Level', a, d]));
for (const [name, avg, dq] of rows) {
  const t0 = Date.now();
  const b = A.calibrateBot(avg, dq);
  const ms = Date.now() - t0;
  const r = A.botSimStats(b, 2000, 4242);
  const ok = Math.abs(r.avg - avg) <= 3 && Math.abs(r.dq - dq) <= 3;
  if (!ok) fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name.padEnd(15)} Ziel Ø ${avg.toFixed(1)} → ${r.avg.toFixed(1)} | Doppel ${dq.toFixed(1)} % → ${r.dq.toFixed(1)} % | sig ${b.sig} mm, sigD ${b.sigD} mm | Kalibrierung ${ms} ms`);
}
process.exit(fail ? 1 : 0);

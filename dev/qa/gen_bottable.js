// Erzeugt die eingebettete Lookup-Tabelle Ø × Doppelquote → Streuung (sig, sigD) für src/bot.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const T = path.join(__dirname, '..');
const core = fs.readFileSync(T + '/src/core.js', 'utf8');
const head = core.slice(0, core.indexOf('ZUSTAND & PERSISTENZ'));
let bot = fs.readFileSync(T + '/src/bot.js', 'utf8');
const code = 'const CHECKOUTS = ' + fs.readFileSync(T + '/data/checkouts.json', 'utf8') + ';\n' +
  fs.readFileSync(T + '/src/board.js', 'utf8') + '\n' + fs.readFileSync(T + '/src/i18n.js', 'utf8') + '\n' + head.replace(/\/\*[=\s]*$/, '') + '\n' + bot +
  '\nthis.API = { calibrateExact: typeof calibrateExact === "function" ? calibrateExact : calibrateBot, botDblRate };';
const ctx = { console, Math, Date, Intl }; vm.createContext(ctx); vm.runInContext(code, ctx);
const A = ctx.API;
const AV = [], DQ = [];
for (let a = 20; a <= 110; a += 5) AV.push(a);
for (let d = 5; d <= 60; d += 5) DQ.push(d);
const t0 = Date.now();
const sig = AV.map(a => DQ.map(d => A.calibrateExact(a, d).sig));
// sigD hängt nur von der Doppelquote ab: 1-%-Raster 3–60
const SD = []; for (let d = 3; d <= 60; d++) SD.push(A.calibrateExact(60, d).sigD);
console.error('Tabelle in', ((Date.now() - t0) / 1000).toFixed(0), 's');
const out = `/* BOT_TABLE:START – generiert von qa/gen_bottable.js (nicht von Hand ändern) */
const BOT_T_AVG = ${JSON.stringify(AV)};
const BOT_T_DQ = ${JSON.stringify(DQ)};
const BOT_T_SIG = ${JSON.stringify(sig)};
const BOT_T_SIGD = ${JSON.stringify(SD)};   // Doppelquote 3 … 60 %
/* BOT_TABLE:END */`;
const re = /\/\* BOT_TABLE:START[\s\S]*?BOT_TABLE:END \*\//;
if (!re.test(bot)) throw new Error('Marker fehlt in bot.js');
fs.writeFileSync(T + '/src/bot.js', bot.replace(re, out));
console.log('ok');

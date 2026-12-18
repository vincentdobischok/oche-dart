const fs = require('fs'), vm = require('vm'), path = require('path');
const T = path.join(__dirname, '..');
const core = fs.readFileSync(T + '/src/core.js', 'utf8');
const code = 'const CHECKOUTS = ' + fs.readFileSync(T + '/data/checkouts.json', 'utf8') + ';\nconst LEVELS = [];\n' +
  core.slice(0, core.indexOf('ZUSTAND & PERSISTENZ')).replace(/\/\*[=\s]*$/, '') + '\nfunction emptySm(){return {dbl:{}}}\n' +
  fs.readFileSync(T + '/src/engine.js', 'utf8') + '\nthis.API = { dblMaxFor, coDartOptions };';
const ctx = { console, Math, Date }; vm.createContext(ctx); vm.runInContext(code, ctx);
const { dblMaxFor } = ctx.API;
for (let i=0;i<3;i++) dblMaxFor({pre:300,s:100});
let worst = [0];
const IMP = [163, 166, 169, 172, 173, 175, 176, 178, 179];
for (const pre of [41, 60, 80, 100, 120, 141, 170, 171, 200, 240, 301, 501]) for (const s of [0, 1, 20, 60, 100, 140, 177, 180]) for (const op of [true, false]) {
  if (IMP.includes(s) || s >= pre) continue;
  const t = process.hrtime.bigint(); dblMaxFor({ pre, s, opened: op }); const ms = Number(process.hrtime.bigint() - t) / 1e6;
  if (ms > worst[0]) worst = [ms, pre, s, op];
}
for (const pre of [41, 100, 170, 501]) { const t = process.hrtime.bigint(); dblMaxFor({ pre, bust: true }); const ms = Number(process.hrtime.bigint() - t) / 1e6; if (ms > worst[0]) worst = [ms, pre, 'bust']; }
console.log('worst ms', worst);

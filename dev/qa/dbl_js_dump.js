// Gibt dblMaxFor (App-Implementierung) für alle Kombinationen als TSV aus: mode pre s k cd opened → wert
const fs = require('fs'), vm = require('vm'), path = require('path');
const T = path.join(__dirname, '..');
const core = fs.readFileSync(T + '/src/core.js', 'utf8');
const code = 'const CHECKOUTS = ' + fs.readFileSync(T + '/data/checkouts.json', 'utf8') + ';\nconst LEVELS = [];\n' +
  core.slice(0, core.indexOf('ZUSTAND & PERSISTENZ')).replace(/\/\*[=\s]*$/, '') + '\nfunction emptySm(){return {dbl:{}}}\n' +
  fs.readFileSync(T + '/src/engine.js', 'utf8') + '\nthis.API = { dblMaxFor };';
const ctx = { console, Math, Date }; vm.createContext(ctx); vm.runInContext(code, ctx);
const { dblMaxFor } = ctx.API;
const [lo, hi] = (process.argv[2] || '2-501').split('-').map(Number);
const out = [];
const t0 = Date.now();
for (let pre = lo; pre <= hi; pre++) for (const op of [1, 0]) for (let k = 1; k <= 3; k++) {
  for (let s = 0; s <= 180; s++) out.push(`n\t${pre}\t${s}\t${k}\t0\t${op}\t${dblMaxFor({ pre, s, k, opened: !!op })}`);
  out.push(`b\t${pre}\t0\t${k}\t0\t${op}\t${dblMaxFor({ pre, bust: true, k, opened: !!op })}`);
  for (let cd = 1; cd <= k; cd++) out.push(`c\t${pre}\t0\t${k}\t${cd}\t${op}\t${dblMaxFor({ pre, co: true, k, cd, opened: !!op })}`);
}
process.stdout.write(out.join('\n') + '\n');
console.error('js', lo, hi, Date.now() - t0, 'ms');

// Unit-Tests: Doppel-Abfrage (dblMaxFor, coDartOptions, x01DartPreview, Logging)
const fs = require('fs'), vm = require('vm'), path = require('path');
const T = path.join(__dirname, '..');
const core = fs.readFileSync(T + '/src/core.js', 'utf8');
const code = 'const CHECKOUTS = ' + fs.readFileSync(T + '/data/checkouts.json', 'utf8') + ';\nconst LEVELS = [];\n' +
  core.slice(0, core.indexOf('ZUSTAND & PERSISTENZ')).replace(/\/\*[=\s]*$/, '') + '\n' +
  'function emptySm(){return {xa:0,xh:0,dbl:{}}}\n' +
  fs.readFileSync(T + '/src/engine.js', 'utf8') + '\nthis.API = { dblMaxFor, coDartOptions, x01DartPreview, mkState, applyEv };';
const ctx = { console, Math, Date }; vm.createContext(ctx); vm.runInContext(code, ctx);
const { dblMaxFor, coDartOptions, x01DartPreview, mkState, applyEv } = ctx.API;
let fail = 0, n = 0;
const eq = (name, got, exp) => { n++; const ok = JSON.stringify(got) === JSON.stringify(exp); if (!ok) fail++; console.log((ok ? 'PASS ' : 'FAIL ') + name + ' → ' + JSON.stringify(got) + (ok ? '' : ' (erwartet ' + JSON.stringify(exp) + ')')); };
const M = o => dblMaxFor(o);
// Beispiele aus der Aufgabe
eq('Rest 27, 3 Punkte', M({ pre: 27, s: 3 }), 2);
eq('Rest 73, 41 Punkte', M({ pre: 73, s: 41 }), 2);
eq('Rest 40, 0 Punkte', M({ pre: 40, s: 0 }), 3);
eq('Rest 40, 20 Punkte', M({ pre: 40, s: 20 }), 3);
eq('Rest 100, 60 Punkte (Bull → 50 → 10 → 40)', M({ pre: 100, s: 60 }), 2);
eq('Bust von 32', M({ pre: 32, bust: true }), 3);
// weitere Fälle
eq('Rest 501, 60 Punkte', M({ pre: 501, s: 60 }), 0);
eq('Rest 170, 100 Punkte (→ 70)', M({ pre: 170, s: 100 }), 0);
eq('Rest 101, 61 Punkte (T17 → 50, Bull verfehlt 0, S10)', M({ pre: 101, s: 61 }), 2);
eq('Rest 41, 1 Punkt (S1 → 40, zwei Darts aufs Doppel)', M({ pre: 41, s: 1 }), 2);
eq('Rest 41, 0 Punkte (ungerade, nie checkbar)', M({ pre: 41, s: 0 }), 0);
eq('Rest 50, 0 Punkte (Bull-Finish möglich)', M({ pre: 50, s: 0 }), 3);
eq('Rest 52, 12 Punkte (S12 → 40, dann 0, 0)', M({ pre: 52, s: 12 }), 2);
eq('Rest 60, 60 → Checkout? nein: 60 nicht 1 Dart, 3 Darts S20 S20 D10', M({ pre: 60, co: true, cd: 3 }), 2);
eq('Checkout 40 mit 1 Dart', M({ pre: 40, co: true, cd: 1 }), 1);
eq('Checkout 40 mit 3 Darts', M({ pre: 40, co: true, cd: 3 }), 3);
eq('Checkout 50 (Bull) mit 1 Dart', M({ pre: 50, co: true, cd: 1 }), 1);
eq('Checkout 170 mit 3 Darts (nur Bull am Ende checkbar)', M({ pre: 170, co: true, cd: 3 }), 1);
eq('Checkout 170 mit 2 Darts unmöglich', M({ pre: 170, co: true, cd: 2 }), -1);
eq('Checkout-Optionen 170', coDartOptions(170), [3]);
eq('Checkout-Optionen 100', coDartOptions(100), [2, 3]);
eq('Checkout-Optionen 32', coDartOptions(32), [1, 2, 3]);
eq('Checkout-Optionen 3', coDartOptions(3), [2, 3]);
eq('Checkout 3 mit 2 Darts (S1 → D1)', M({ pre: 3, co: true, cd: 2 }), 1);
eq('Bust von 2 (S2 → 0 ohne Doppel)', M({ pre: 2, bust: true }), 3);
eq('Bust von 171 (nie checkbar vor Bust? T19 → 114 …)', M({ pre: 171, bust: true }) >= 0, true);
eq('Double-In nicht eröffnet, Rest 40, 0 Punkte', M({ pre: 40, s: 0, opened: false }), 0);
eq('Double-In nicht eröffnet, 501, 40 Punkte (D20 eröffnet)', M({ pre: 501, s: 40, opened: false }), 0);
eq('1 Dart übrig, Rest 40, 0 Punkte', M({ pre: 40, s: 0, k: 1 }), 1);
eq('2 Darts übrig, Rest 40, 20 Punkte', M({ pre: 40, s: 20, k: 2 }), 2);
eq('2 Darts übrig, Rest 73, 41 Punkte', M({ pre: 73, s: 41, k: 2 }), 1);
eq('Double-Out aus', M({ pre: 40, s: 0, dOut: false }), 0);
eq('Unmögliche Summe 179 von 501', M({ pre: 501, s: 179 }), -1);
eq('Rest 36, 18 Punkte (S18 → 18 → D9)', M({ pre: 36, s: 18 }), 3);
// Dart-für-Dart: 40 → S20 (Setup) → D10 verfehlt (Miss) → D10 Treffer
const cfg = { type: 'leg', params: { start: 40, maxDarts: 0, doubleOut: true, input: 'visit' } };
let st = mkState(cfg);
applyEv(st, { k: 'dart', seg: 'S20' }, cfg);
applyEv(st, { k: 'dart', seg: 'MISS' }, cfg);
const pv = x01DartPreview(st, 'D10', cfg);
eq('Vorschau 40: S20, Miss, D10 → Ende, Treffer, 2 Kandidaten', [pv.ends, pv.hit, pv.cand], [true, true, 2]);
applyEv(st, { k: 'dart', seg: 'D10', dd: 1 }, cfg);
eq('Log: S20 nicht gezählt, D10 verfehlt + D10 Treffer', st.log.dbl, [['D10', true], ['D10', false]]);
eq('Checkout gezählt', [st.checked, st.log.coD, st.log.coL], [true, 2, 1]);
// Summen-Eingabe: Checkout 32 mit 3 Darts, 2 aufs Doppel → Ziel unbekannt (nur Quote)
st = mkState({ ...cfg, params: { ...cfg.params, start: 32 } });
applyEv(st, { k: 'visit', s: 32, cd: 3, dd: 2 }, { ...cfg, params: { ...cfg.params, start: 32 } });
eq('Summe 32 gecheckt (3 Darts, 2 aufs Doppel)', st.log.dbl, [[null, false], [null, true]]);
// Summe 0 von 40 mit 3 Darts aufs Doppel → Ziel eindeutig D20
st = mkState(cfg); applyEv(st, { k: 'visit', s: 0, dd: 3 }, cfg);
eq('Summe 0 von 40, 3 aufs Doppel → D20', st.log.dbl, [['D20', false], ['D20', false], ['D20', false]]);
// Bot-Dart ohne dd → alle Kandidaten
st = mkState(cfg); ['MISS', 'MISS', 'MISS'].forEach(g => applyEv(st, { k: 'dart', seg: g, bot: 1 }, cfg));
eq('Bot ohne Antwort: alle 3 Darts zählen', st.log.dbl.length, 3);
const t0 = Date.now(); for (let i = 0; i < 50; i++) M({ pre: 100 + i, s: 60 }); const ms = (Date.now() - t0) / 50;
eq('Laufzeit < 60 ms pro Aufruf', ms < 60, true);
console.log(fail ? fail + ' FAIL' : `ALLE PASS (${n})`);
process.exit(fail ? 1 : 0);

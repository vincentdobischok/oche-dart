// Fachlogik-Tests direkt gegen die gebaute App (Funktionen sind global sichtbar)
const { chromium } = require('playwright');
const results = []; const ok = (n, c, x='') => results.push((c ? 'PASS ' : 'FAIL ') + n + (x ? ' – ' + x : ''));
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ locale: 'de-DE' });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
  await p.goto(await require('./harness').testHtml()); await p.waitForTimeout(400);
  const r = await p.evaluate(() => { const {isDbl,segVal,validToken,sum,CHECKOUTS,BOGEYS,suggestion,mkState,applyEv,metricOf,summarize,avgOf,f9Of,ALL_DOUBLES,judgeQuiz} = window.T;
    const R = {};
    // Checkout-Tabelle: Summe, Doppel am Ende, minimale Dartzahl
    const singles = []; for (let n=1;n<=20;n++) singles.push('S'+n,'D'+n,'T'+n); singles.push('25','BULL');
    const one = new Set(), oneD = new Set(singles.filter(isDbl).map(segVal));
    const anyV = [...new Set(singles.map(segVal))];
    const minDarts = n => { if (oneD.has(n)) return 1; for (const a of anyV) if (oneD.has(n-a)) return 2; for (const a of anyV) for (const c of anyV) if (oneD.has(n-a-c)) return 3; return null; };
    const bad = [];
    for (let n=2;n<=170;n++) {
      const m = minDarts(n), r = CHECKOUTS[n];
      if (m == null) { if (r) bad.push(n+': Bogey hat Weg'); continue; }
      if (!r) { bad.push(n+': fehlt'); continue; }
      const t = r.split(' ');
      if (sum(t.map(segVal)) !== n || !isDbl(t[t.length-1]) || !t.every(validToken)) bad.push(n+': ungültig '+r);
      if (t.length !== m) bad.push(n+': nicht minimal '+r+' (min '+m+')');
    }
    R.table = bad;
    R.bogeys = BOGEYS.filter(n => minDarts(n) == null).length === 7 && [159,162,163,165,166,168,169].every(n => !CHECKOUTS[n]);
    R.sug = {}; for (const n of [170,167,160,141,121,100,99,61,50,41,3,2]) R.sug[n] = (suggestion(n,3).route||[]).join(' ');
    R.sugBogey = BOGEYS.map(n => !!suggestion(n,3).route);
    R.sug1 = {}; for (const n of [3, 41, 99, 61, 121]) R.sug1[n] = suggestion(n,1);
    // x01 Bust-Regeln (Dart-Modus)
    const leg = (start, segs) => { const c = { type:'leg', params:{ start, maxDarts:0, doubleOut:true } }; const st = mkState(c); for (const s of segs) applyEv(st, {k:'dart', seg:s}, c); return st; };
    R.bust1 = leg(41, ['S20','S20']).rem;        // Rest 1 → Bust, zurück auf 41
    R.bustNeg = leg(41, ['T20']).rem;            // unter 0 → 41
    R.bustNoD = leg(40, ['S20','S20']).rem;      // Rest 0 ohne Doppel → 40
    R.bullOut = leg(50, ['BULL']).checked;       // Bull = Doppel
    R.d20 = leg(40, ['D20']).checked;
    R.s25no = leg(25, ['25']).rem;               // 25 ist kein Doppel → Bust
    // Summen-Modus
    const legV = (start, evs) => { const c = { type:'leg', params:{ start, maxDarts:0, doubleOut:true } }; const st = mkState(c); for (const e of evs) applyEv(st, e, c); return st; };
    R.vBust1 = legV(61, [{k:'visit',s:60}]).rem;
    R.vBustOver = legV(61, [{k:'visit',s:100}]).rem;
    const st9 = legV(501, [{k:'visit',s:180},{k:'visit',s:180},{k:'visit',s:141,cd:3,dd:1}]);
    R.nine = [st9.checked, st9.darts, st9.f9];
    // Schnitt + First 9 per summarize
    const st2 = legV(501, [{k:'visit',s:60},{k:'visit',s:45},{k:'visit',s:100},{k:'visit',s:0,b:true},{k:'visit',s:96},{k:'visit',s:100},{k:'visit',s:60},{k:'visit',s:40,cd:2,dd:2}]);
    const sm = summarize(st2.log);
    R.avg = avgOf(sm); R.f9 = f9Of(sm); R.darts = st2.darts;
    // Bob's 27
    const c27 = { type:'bobs27', params:{ doubles: ALL_DOUBLES.slice(), start:27 } };
    const b = mkState(c27); for (const h of [1,0,2,0]) applyEv(b, {k:'hpr',h}, c27);
    R.bobs = b.score;  // 27+2-4+12-8 = 29
    const b2 = mkState(c27); for (const h of [0,0,0,0,0]) applyEv(b2, {k:'hpr',h}, c27);
    R.bobsOut = [b2.out, b2.rounds, metricOf(b2, c27)];
    // Quiz
    R.q = [
      judgeQuiz(170, ['T20','T20','BULL']).pro,
      judgeQuiz(100, ['T20','D20']).ok, judgeQuiz(100, ['S20','S20','S20','D20']).ok,
      judgeQuiz(100, ['T18','D23']).ok, judgeQuiz(100, ['T20','S20','S20']).ok,
      judgeQuiz(81, ['T19','D12']).ok,
      judgeQuiz(81, ['S20','S20','S20','D3','D9']).ok,
      judgeQuiz(50, ['25','25']).ok, judgeQuiz(50, ['S10','D20']).ok,
      judgeQuiz(40, ['MISS','D20']).ok,
      judgeQuiz(41, ['S9','D16','MISS']).ok,
      judgeQuiz(2, ['D1']).pro, judgeQuiz(36, ['X99']).ok
    ];
    return R;
  });
  ok('Checkout-Tabelle 2–170 gültig & minimal', r.table.length === 0, r.table.slice(0,8).join('; '));
  ok('Bogeys ohne Weg', r.bogeys);
  const exp = {170:'T20 T20 BULL',167:'T20 T19 BULL',160:'T20 T20 D20',141:'T20 T19 D12',100:'T20 D20',99:'T19 S10 D16',50:'BULL',41:'S9 D16',3:'S1 D1',2:'D1'};
  for (const k in exp) ok('Vorschlag '+k, r.sug[k] === exp[k], r.sug[k]);
  ok('Vorschlag 121 3-Dart', r.sug[121].split(' ').length === 3, r.sug[121]);
  ok('Vorschlag 61 2-Dart', r.sug[61].split(' ').length === 2, r.sug[61]);
  ok('Bogeys kein Vorschlag', r.sugBogey.every(x => !x));
  // Phase A1: auch mit 1 Dart immer der Profi-Weg, erster Dart „jetzt“
  ok('1 Dart übrig: 3 → Profi-Weg S1 D1, S1 jetzt', (r.sug1[3].route || []).join(' ') === 'S1 D1' && r.sug1[3].now === 1, JSON.stringify(r.sug1[3]));
  ok('1 Dart übrig: 99 → Profi-Weg T19 S10 D16', (r.sug1[99].route || []).join(' ') === 'T19 S10 D16' && r.sug1[99].now === 1, JSON.stringify(r.sug1[99]));
  ok('Bust Rest 1', r.bust1 === 41); ok('Bust < 0', r.bustNeg === 41); ok('Bust 0 ohne Doppel', r.bustNoD === 40);
  ok('Bull-Checkout', r.bullOut); ok('D20-Checkout', r.d20); ok('25 ist kein Doppel', r.s25no === 25);
  ok('Summe: Rest 1 Bust', r.vBust1 === 61); ok('Summe: überworfen', r.vBustOver === 61);
  ok('9-Darter', r.nine[0] && r.nine[1] === 9 && r.nine[2] === 501, JSON.stringify(r.nine));
  // 501 = 60+45+100+0+96+100+60+40, Darts 7*3+2 = 23 → Ø 501/23*3 = 65.35; F9 = 205/3 = 68.33
  ok('Schnitt', Math.abs(r.avg - 501/23*3) < 1e-9, r.avg + ' darts ' + r.darts);
  ok('First 9', Math.abs(r.f9 - 205/3) < 1e-9, r.f9);
  ok("Bob's 27 Rechnung", r.bobs === 29, r.bobs);
  ok("Bob's 27 raus", r.bobsOut[0] === true && r.bobsOut[1] === 4 && r.bobsOut[2] === 0, JSON.stringify(r.bobsOut));
  const qe = [true,true,false,false,false,true,false,false,true,true,true,true,false];
  r.q.forEach((v,i) => ok('Quiz #'+i, v === qe[i], String(v)));
  ok('keine Fehler', errs.length === 0, errs.join(' | '));
  console.log(results.join('\n')); await b.close();
  process.exitCode = results.some(x => x.startsWith('FAIL')) ? 1 : 0;
})();

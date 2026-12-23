// Lädt die gebaute App mit einem Test-Export der block-lokalen Konstanten (ohne Produktivcode zu ändern)
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { APP_HTML, out, serve } = require('../test/env');
const NAMES = ['isDbl','segVal','validToken','sum','CHECKOUTS','BOGEYS','IMPOSSIBLE_VISITS','suggestion','mkState','applyEv','isDone','metricOf','summarize','avgOf','f9Of','ALL_DOUBLES','judgeQuiz','migrate','freshState','LEVELS','levelCfg','starsFor','compact','emptySm','dayKey','streakInfo','totalStars','matchStats','botAim','botThrow','calibrateBot','cleanMatchCfg','cleanEvents','mulberry32','CHECKOUTS','dblTarget','myLevelData','periodSm','dblPct','modeData','sessX','mergeX','f9Of','coPct','cleanName',
  'active','freeCfg','dblMaxFor','coDartOptions','startGame','ACT','render','commit','dayMap','mergeStates','streakDays','sparseSm','mergeAgg','careerGames','storeState'];
/* async: liefert eine http-URL (nicht file://) auf eine Kopie der App mit window.T */
async function testHtml(extra = [], file = APP_HTML, opts = {}) {
  let h = fs.readFileSync(file, 'utf8');
  const i = h.lastIndexOf('}\n</script>');
  const exp = 'window.T = {' + NAMES.concat(extra).map(n => `${n}: (() => { try { return ${n}; } catch (e) { return undefined; } })()`).join(',') + ', getS: () => S, setS: v => { S = v; }, getG: () => G, getRoute: () => route, setRoute: r => { route = r; }, getRES: () => RES, getMPS: () => MPS, getStore: () => storeState };\n';
  // Gebaute PWA: Die Content-Security-Policy erlaubt nur genau diese Skripte. Die Prüfsumme des erweiterten Skripts eintragen, sonst bleibt alles so streng wie ausgeliefert.
  const a = h.lastIndexOf('<script>', i) + 8, sha = s => "'sha256-" + crypto.createHash('sha256').update(s).digest('base64') + "'", alt = sha(h.slice(a, i + 2));
  h = h.slice(0, i) + exp + h.slice(i);
  h = h.replace(alt, () => sha(h.slice(a, h.lastIndexOf('}\n</script>') + 2)));
  const f = path.join(out(), '_test_' + process.pid + (file === APP_HTML ? '' : '_' + path.basename(file, '.html')) + (testHtml.n++ ? '_' + testHtml.n : '') + '.html');
  fs.writeFileSync(f, h);
  return (await serve(f, opts)).url;
}
testHtml.n = 0;
module.exports = { testHtml };

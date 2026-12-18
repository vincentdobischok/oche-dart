// Lädt die gebaute App mit einem Test-Export der block-lokalen Konstanten (ohne Produktivcode zu ändern)
const fs = require('fs');
const NAMES = ['isDbl','segVal','validToken','sum','CHECKOUTS','BOGEYS','IMPOSSIBLE_VISITS','suggestion','mkState','applyEv','isDone','metricOf','summarize','avgOf','f9Of','ALL_DOUBLES','judgeQuiz','migrate','freshState','LEVELS','levelCfg','starsFor','compact','emptySm','dayKey','streakInfo','totalStars','matchStats','botAim','botThrow','calibrateBot','cleanMatchCfg','cleanEvents','mulberry32','CHECKOUTS','dblTarget','myLevelData','periodSm','dblPct','modeData','sessX','mergeX','f9Of','coPct','cleanName'];
function testHtml() {
  let h = fs.readFileSync('/home/user/dartapp/index.html', 'utf8');
  const i = h.lastIndexOf('}\n</script>');
  const exp = 'window.T = {' + NAMES.map(n => `${n}: (() => { try { return ${n}; } catch (e) { return undefined; } })()`).join(',') + ', getS: () => S, setS: v => { S = v; } };\n';
  h = h.slice(0, i) + exp + h.slice(i);
  const f = '/tmp/claude-0/s/054306745619/scratchpad/team/qa/_test.html';
  fs.writeFileSync(f, h); return 'file://' + f;
}
module.exports = { testHtml };

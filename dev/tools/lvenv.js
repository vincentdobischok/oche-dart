// Lädt Engine, Bot-Modell und Level-Generator ohne Browser (für calib_levels.js und Tests)
const fs = require('fs'), vm = require('vm'), path = require('path');
const T = path.join(__dirname, '..');
function load(o = {}) {
  const rd = f => fs.readFileSync(path.join(T, f), 'utf8');
  const core = rd('src/core.js');
  const lvPart = core.slice(core.indexOf('LEVEL-FORTSCHRITT') + 17).replace(/^[^\n]*\n[^\n]*\*\//, '');
  const master = fs.existsSync(path.join(T, 'data/master.json')) ? rd('data/master.json') : '[]';
  const code = 'const CHECKOUTS = ' + rd('data/checkouts.json') + ';\nconst LEVELS = ' + (o.levels || rd('data/levels.json')) + ';\nconst MASTER_K = ' + master + ';\n' +
    'let S = { levels: {}, sessions: [] };\nfunction emptySm() { return { xa: 0, xh: 0, dbl: {} }; }\n' +
    [rd('src/board.js'), rd('src/i18n.js'), core.slice(0, core.indexOf('ZUSTAND & PERSISTENZ')).replace(/\/\*[=\s]*$/, ''), '/*' + lvPart.replace(/^/, '*/'), rd('src/engine.js'), rd('src/bot.js'), rd('src/levelgen.js')].join('\n') +
    '\nthis.API = { genLevel, genStage, lvFrame, simLevel, simChance, simEvent, lvBot, levelAvg, botDqFor, calibrateBot, botThrow, botAim, botSimStats, mulberry32, segVal, segNum, mkState, applyEv, isDone, metricOf, starsFor, levelCfg, freeCfg, placementLevel, CHECKOUTS, LEVELS, lvl, BOT_T_SIGD };';
  const ctx = { console, Math, Date, Intl }; vm.createContext(ctx); vm.runInContext(code, ctx, { filename: 'oche-core' });
  return ctx.API;
}
module.exports = { load };

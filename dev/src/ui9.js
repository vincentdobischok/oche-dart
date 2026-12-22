/* =========================================================
   PHASE E – TRAININGSQUALITÄT (Oberfläche)
   Kompetenzprofil je Kategorie, „Deine Chance“, Brücken-Übung, Block überspringen, laufende Re-Einstufung,
   Texte für Meister-Modus und Einstufungstest.
   Alle Werte sind Schätzungen aus den eigenen letzten 30 Tagen und dem Bot-Modell (levelgen.js).
   ========================================================= */
Object.assign(I18N.de, {
  'master.name': 'Meister-Modus', 'master.sub': 'Endlos weiter, bis Ø 95', 'master.start': 'Alle 300 Level geschafft – ab hier geht es endlos weiter.',
  'pt.leg': '501 – Leg {i} von 2', 'pt.dbl': '15 Darts auf {d}', 'pt.fav': 'Dein Lieblingsdoppel',
  'pt.desc': 'Zwei Legs 501 ganz normal spielen, danach 15 Darts auf dein Lieblingsdoppel. Aus dem Schnitt beider Legs ergibt sich ein empfohlenes Startlevel. Der Pfad beginnt trotzdem bei 1 – du kannst danach Level überspringen.',
  'cp.title': 'Dein Kompetenzprofil', 'cp.sub': 'Letzte 30 Tage · welchem Level dein Können je Bereich etwa entspricht (Schätzung)',
  'cp.sc': 'Scoring', 'cp.dq': 'Doppel', 'cp.tri': 'Triple', 'cp.bull': 'Bull', 'cp.co': 'Checkout',
  'cp.sc.v': 'Ø {v} über Rest 100', 'cp.dq.v': '{v} % Trefferquote', 'cp.tri.v': '{v} % auf T20/T19', 'cp.bull.v': '{v} Marks je Dart', 'cp.co.v': '{v} % der Chancen genutzt',
  'cp.lvl': 'Level {n}', 'cp.few': 'noch zu wenig Daten', 'cp.weak': 'Baustelle', 'cp.go': '{k} üben',
  'ch.line': 'Deine Chance ≈ {p}', 'ch.lt': 'unter 5 %', 'ch.gt': 'über 95 %', 'ch.pct': '{v} %',
  'ch.sub': 'Schätzung für 1 Stern: {src} aus deinen letzten 30 Tagen, mit dem Bot-Modell durchgespielt. Tagesform zählt nicht mit.',
  'ch.sc': 'Scoring-Ø {v}', 'ch.dq': 'Doppelquote {v} %',
  'br.eyebrow': 'Brücke zu Level {n} · Ziel {goal}', 'br.title': 'Brücken-Übung', 'br.offer': '{f} Versuche ohne Stern. Übe erst gezielt: {name}, Ziel {goal}. Danach Level {n} noch einmal – die Schwelle bleibt gleich.',
  'br.go': 'Brücken-Übung starten', 'br.ok': 'Brücke geschafft!', 'br.no': 'Noch nicht ganz', 'br.res': 'Ziel {goal}, du hast {v}.', 'br.back': 'Level {n} versuchen',
  'br.hits': '{n} Treffer', 'br.avg': 'Ø {n}', 'br.co': '{n} Checkouts', 'br.co.one': '{n} Checkout',
  'bs.title': 'Zu leicht?', 'bs.text': 'Drei Level hintereinander beim ersten Versuch mit 3 Sternen. Du kannst den Rest dieses Blocks samt Boss überspringen; Sterne lassen sich später nachholen.',
  'bs.go': 'Level {a}–{b} überspringen', 'bs.go1': 'Level {a} überspringen',
  'skip.done': 'Level {a}–{b} übersprungen. Sterne kannst du jederzeit nachholen.', 'skip.done1': 'Level {a} übersprungen. Sterne kannst du jederzeit nachholen.',
  're.text': 'Dein Scoring liegt etwa bei Level {sc}, deine Doppel bei Level {dq}.', 're.go': 'Level {a}–{b} überspringen', 're.no': 'Nicht jetzt',
  'mic.none': 'Nichts gehört – nochmal tippen und sprechen', 'mic.net': 'Spracheingabe braucht eine Internetverbindung', 'mic.denied': 'Mikrofon ist nicht erlaubt – in den Browser-Einstellungen freigeben',
  'mic.service': 'Spracheingabe geht hier nicht. Auf dem iPhone muss Siri/Diktat aktiv sein.', 'mic.fail': 'Spracheingabe nicht verfügbar',
  'news.calib': 'Fairere Level', 'news.calib.sub': ' – alle 300 Level neu kalibriert, die Schwierigkeit steigt gleichmäßig. Deine Sterne und freigeschalteten Level bleiben.',
  'news.comp': 'Kompetenzprofil & Chance', 'news.comp.sub': ' – die Statistik zeigt deine Baustelle, vor dem Level steht deine geschätzte Chance, und wenn es hakt, hilft eine Brücken-Übung.',
  'news.master': 'Meister-Modus', 'news.master.sub': ' – nach Level 300 geht es endlos weiter, bis Ø 95. Der Einstufungstest umfasst jetzt 2 Legs und dein Lieblingsdoppel.'
});
const plDq = p => p.dq != null ? p.dq : p.d16;   // Doppelquote aus dem Einstufungstest (alt: D16)
const tokBull = d => d === 'BULL' ? 'Bull' : d;

/* ---------- Kompetenzprofil (E2) ---------- */
const COMP_KEYS = ['sc', 'dq', 'tri', 'bull', 'co'];
const COMP_MIN = { sc: 20, dq: 30, tri: 60, bull: 24, co: 15 };   // Mindestmenge: Aufnahmen, Doppel-Darts, Darts, Darts, Chancen
/* Tabellenspalte → Leg-Ø (linear, außerhalb gekappt); COMP_T wächst in jeder Spalte mit dem Ø */
function compAvg(col, v) {
  const x = COMP_T.map(r => r[col]);
  if (v <= x[0]) return COMP_T[0][0];
  for (let i = 1; i < x.length; i++) if (v <= x[i]) return COMP_T[i - 1][0] + (COMP_T[i][0] - COMP_T[i - 1][0]) * (x[i] > x[i - 1] ? (v - x[i - 1]) / (x[i] - x[i - 1]) : 1);
  return COMP_T[COMP_T.length - 1][0];
}
function compAt(col, a) {
  const [i, f] = lerpIdx(COMP_T.map(r => r[0]), a);
  return COMP_T[i][col] + (COMP_T[i + 1][col] - COMP_T[i][col]) * f;
}
/* Werte der letzten 30 Tage. Scoring und Doppel aus allen Daten (auch verdichtet), Triple/Bull/Checkout aus den letzten Einzel-Spielen */
function compProfile() {
  return memoGet('comp', () => {
    const from = addDays(dayKey(), -29), sm = periodSm(from), dp = dblPct(sm);
    const raw = { sc: sm.avgSd ? [sm.avgS / sm.avgSd * 3, sm.sv] : [null, 0], dq: dp ? [dp.p, dp.a] : [null, 0] };
    let ta = 0, th = 0, ba = 0, bh = 0, ca = 0, ch = 0;
    for (const s of S.sessions) {
      if (dayKey(s.ts) < from) continue;
      if (s.mode === 'level' && s.lt === 'target_hits' && s.n && s.res && !s.res.ab && s.res.value != null) {
        const tg = lvl(s.n).params.target;
        if (tg === 'T20' || tg === 'T19') { ta += s.sm.d; th += s.res.value; } else if (tg === 'BULL') { ba += s.sm.d; bh += s.res.value; }
      }
      for (const v of s.v || []) if (v.g && v.g.length === 3 && !v.b && (v.r == null || v.r > 170)) { ta += 3; th += v.g.filter(x => x === 'T20' || x === 'T19').length; }
      if (['x01', 'mp', 'bot'].includes(s.mode)) { ca += s.sm.coC || 0; ch += (s.sm.coL || 0) + (s.sm.coU || 0); }
    }
    raw.tri = [ta ? th / ta * 100 : null, ta]; raw.bull = [ba ? bh / ba : null, ba]; raw.co = [ca ? ch / ca * 100 : null, ca];
    const out = {};
    for (const k of COMP_KEYS) {
      const [v, n] = raw[k];
      if (v == null || n < COMP_MIN[k]) { out[k] = { k, cnt: n, ok: false }; continue; }
      const a = k === 'dq' ? clamp((v - 4) / 0.33, 20, 110) : compAvg({ sc: 1, tri: 2, bull: 3, co: 4 }[k], v);
      out[k] = { k, v, cnt: n, ok: true, a, n: levelForAvg(a) };
    }
    return out;
  });
}
function compWeakest(c = compProfile()) {
  const l = COMP_KEYS.map(k => c[k]).filter(x => x.ok);
  return l.length >= 2 ? l.reduce((a, b) => b.n < a.n ? b : a) : null;
}
function compCard() {
  const c = compProfile();
  if (!COMP_KEYS.some(k => c[k].ok)) return '';
  const w = compWeakest(c), max = Math.max(LEVELS.length, ...COMP_KEYS.map(k => c[k].n || 0));
  const rows = COMP_KEYS.map(k => {
    const x = c[k];
    if (!x.ok) return `<li class="few"><span class="cp-k">${esc(t('cp.' + k))}</span><span class="cp-v">${esc(t('cp.few'))}</span></li>`;
    const v = k === 'bull' ? fmt(x.v, 2) : fmt(x.v, k === 'sc' ? 1 : 0);
    return `<li class="${w && w.k === k ? 'weak' : ''}"><span class="cp-k">${esc(t('cp.' + k))}${w && w.k === k ? `<em>${esc(t('cp.weak'))}</em>` : ''}</span><b class="num">≈ ${esc(t('cp.lvl', { n: x.n }))}</b>
      <span class="cp-bar"><i style="width:${Math.max(2, x.n / max * 100).toFixed(0)}%"></i></span><span class="cp-v">${esc(t(`cp.${k}.v`, { v }))}</span></li>`;
  }).join('');
  return `<section class="card comp-card m-train"><span class="eyebrow">${esc(t('cp.title'))}</span><p class="faint cp-sub">${esc(t('cp.sub'))}</p><ul class="cp-list">${rows}</ul>
    ${w ? `<button class="btn secondary small" data-act="comp.go" data-arg="${w.k}">${icon('play')}${esc(t('cp.go', { k: t('cp.' + w.k) }))}</button>` : ''}</section>`;
}
const compDrill = k => k === 'dq' ? freeCfg('drill', { target: weakestDouble(), darts: 30 }) : k === 'bull' ? freeCfg('drill', { target: 'BULL', darts: 30 }) : k === 'co' ? freeCfg('random', { range: [41, 80] }) : freeCfg('score100', { target: '20', visits: 10 });

/* ---------- „Deine Chance“ (E2): Bot mit den eigenen Werten spielt das Level durch ---------- */
const CHANCE_RUNS = 240;
const CH_SC = ['score_total', 'score_streak', 'konstanz_count', 'target_hits'], CH_DQ = ['doubles_atc', 'double_hits', 'bobs27'];
function levelNeeds(L) {
  if (L.type === 'target_hits' && L.params.target === 'BULL' || CH_DQ.includes(L.type)) return ['dq'];
  return CH_SC.includes(L.type) ? ['sc'] : ['sc', 'dq'];
}
function levelChance(n) {
  return memoGet('chance' + n, () => {
    const c = compProfile(), L = lvl(n), need = levelNeeds(L);
    if (need.some(k => !c[k].ok)) return null;
    const sig = c.sc.ok ? lvBot(c.sc.a).sig : 30, sigD = c.dq.ok ? calibrateBot(50, c.dq.v).sigD : 20;
    return { p: simChance(levelCfg(n), { sig, sigD }, CHANCE_RUNS, 31 + n)[0], need, c };
  });
}
function chanceHtml(n) {
  const x = levelChance(n);
  if (!x) return '';
  const r = Math.round(x.p * 20) * 5, p = x.p < .05 ? t('ch.lt') : x.p > .95 ? t('ch.gt') : t('ch.pct', { v: r });
  const src = x.need.map(k => t('ch.' + k, { v: fmt(x.c[k].v, k === 'sc' ? 1 : 0) })).join(' + ');
  return `<div class="chance"><div class="ch-row"><b>${esc(t('ch.line', { p }))}</b><span class="cp-bar"><i style="width:${Math.round(clamp(x.p, .02, 1) * 100)}%"></i></span></div><small>${esc(t('ch.sub', { src }))}</small></div>`;
}

/* ---------- Brücken-Übung (E2): nach 6 Fehlversuchen eine passende Übung mit eigenem Ziel; die Level-Schwelle bleibt ---------- */
const BRIDGE_FS = 6;
function bridgeCfg(n) {
  const L = lvl(n), a = levelAvg(n), bot = lvBot(a), P = L.params;
  const dbl = d => {
    const c = freeCfg('drill', { target: d, darts: 30 }), q = d === 'BULL' ? 1 - Math.exp(-0.5 * (BOARD.r.bull / bot.sigD) ** 2) : botDqFor(a) / 100;
    return [c, Math.max(1, Math.floor(30 * q))];
  };
  const score = tg => [freeCfg('score100', { target: tg, visits: 10 }), Math.floor(compAt(1, a) * 0.95)];
  const co = starts => {
    const hi = Math.max(...starts), lo = Math.min(Math.min(...starts), hi - 10), c = freeCfg('random', { range: [Math.max(2, lo), hi] });
    const probe = { ...c, params: { ...c.params, starts: Array.from({ length: 10 }, (_, i) => { let v = Math.round(Math.max(2, lo) + (hi - Math.max(2, lo)) * i / 9); while (!CHECKOUTS[v]) v--; return v; }) } };
    const rnd = mulberry32(n); let s = 0; for (let i = 0; i < 40; i++) s += simLevel(probe, bot, rnd);
    return [c, clamp(Math.floor(s / 40), 1, 10)];
  };
  const weakDbl = () => { const c = compProfile(); return !(c.sc.ok && c.dq.ok) || c.dq.n <= c.sc.n; };
  let r;
  switch (L.type) {
    case 'double_hits': r = dbl(P.target); break;
    case 'doubles_atc': case 'bobs27': r = dbl(weakestDouble()); break;
    case 'target_hits': r = P.target === 'BULL' ? dbl('BULL') : score(/19$/.test(P.target) ? '19' : '20'); break;
    case 'checkout': r = co(P.starts); break;
    case 'leg': r = weakDbl() ? dbl(weakestDouble()) : score('20'); break;
    case 'boss': r = weakDbl() ? co(P.stages.find(s => s.type === 'checkout').params.starts) : score('20'); break;
    default: r = score('20');
  }
  return { ...r[0], br: { n, goal: r[1] } };
}
/* Aus einem gespeicherten Spiel: nur gültige Level und Ziele, nur für die Übungen der Brücke */
function cleanBridge(b, cfg) {
  if (!['drill', 'score100', 'random'].includes(cfg.mode) || !Number.isInteger(b.n) || b.n < 1 || b.n > LEVEL_MAX) return undefined;
  return { n: b.n, goal: clamp(Math.round(num(b.goal, 1)), 1, 180) };
}
const brUnit = c => c.mode === 'drill' ? 'br.hits' : c.mode === 'random' ? 'br.co' : 'br.avg';
const bridgeGoal = c => '≥ ' + t(brUnit(c), { n: c.br.goal });
const bridgeName = c => c.mode === 'drill' ? t('st.br.drill', { darts: c.params.darts, a: tokBull(c.params.target) }) : c.mode === 'random' ? `10 ${loc(c.title)}` : loc(c.title);
let bridgePend = null;   // gezeigte Übung: gestartet wird genau die, die auf der Karte steht
function bridgeCard(n) {
  const c = bridgePend && bridgePend.br.n === n && bridgePend.pk === PKEY ? bridgePend : (bridgePend = { ...bridgeCfg(n), pk: PKEY });
  return `<div class="card bridge-card m-train">${icon('route')}<div><b>${esc(t('br.title'))}</b><p>${esc(t('br.offer', { f: (lp(n) || {}).fs || BRIDGE_FS, name: bridgeName(c), goal: bridgeGoal(c), n }))}</p>
    <button class="btn secondary small" data-act="bridge.go" data-arg="${n}">${icon('play')}${esc(t('br.go'))}</button></div></div>`;
}

/* ---------- Ergebnis-Karten: Brücke, Block überspringen ---------- */
function blockSkipStart(R) {
  const c = R.cfg, n = c.n, end = Math.ceil(n / 10) * 10;
  if (R.stars !== 3 || R.wasPassed || n >= end || (n - 1) % 10 < 2) return 0;
  for (let i = n - 2; i <= n; i++) { const L = S.levels[i]; if (!L || L.stars !== 3 || L.attempts !== 1 || L.skipped) return 0; }
  for (let i = n + 1; i <= end; i++) if (!isPassed(i)) return end + 1;
  return 0;
}
function phaseEResult(R) {
  const c = R.cfg;
  if (c.br && !R.aborted) {
    const v = c.mode === 'drill' ? sum(R.st.throws) : R.value, ok = v != null && v >= c.br.goal;
    return `<section class="card bridge-card ${ok ? 'ok' : ''} m-train">${icon(ok ? 'check' : 'route')}<div><b>${esc(t(ok ? 'br.ok' : 'br.no'))}</b><p>${esc(t('br.res', { goal: bridgeGoal(c), v: t(brUnit(c), { n: c.mode === 'score100' ? fmt(v) : v }) }))}</p>
      <button class="btn ${ok ? 'primary' : 'secondary'} small" data-act="startLevel" data-arg="${c.br.n}">${icon('play')}${esc(t('br.back', { n: c.br.n }))}</button></div></section>`;
  }
  if (c.src !== 'level' || R.aborted) return '';
  if (!R.passed && !isPassed(c.n) && (R.fs || 0) >= BRIDGE_FS) return bridgeCard(c.n);
  const st = R.passed ? blockSkipStart(R) : 0;
  if (!st) return '';
  const a = c.n + 1, b = st - 1;
  return `<section class="card bridge-card m-train">${icon('skip')}<div><b>${esc(t('bs.title'))}</b><p>${esc(t('bs.text'))}</p>
    <button class="btn secondary small" data-act="skipToRes" data-arg="${st}">${icon('skip')}${esc(a === b ? t('bs.go1', { a }) : t('bs.go', { a, b }))}</button></div></section>`;
}

/* ---------- Laufende Re-Einstufung (E4): Scoring UND Doppel liegen klar über dem aktuellen Level ---------- */
const RERATE_GAP = 20, RERATE_SNOOZE = 14 * 864e5;
function rerateStart() {
  const c = compProfile();
  if (!c.sc.ok || !c.dq.ok || Date.now() - (S.profile.reAt || 0) < RERATE_SNOOZE) return 0;
  const start = placementLevel(Math.min(c.sc.a, c.dq.a));
  return start >= currentLevel() + RERATE_GAP ? start : 0;
}
function rerateHtml() {
  const st = rerateStart();
  if (!st) return '';
  const c = compProfile();
  return `<div class="rerate"><p>${esc(t('re.text', { sc: c.sc.n, dq: c.dq.n }))}</p><div class="btn-row"><button class="btn ghost small" data-act="rerate.no">${esc(t('re.no'))}</button><button class="btn secondary small" data-act="skipTo" data-arg="${st}">${icon('skip')}${esc(t('re.go', { a: currentLevel(), b: st - 1 }))}</button></div></div>`;
}
/* Vorauswahl im Einstufungstest: letztes Testdoppel, sonst das meistgeworfene, sonst D16 */
function favDouble() {
  const pl = S.profile.placement;
  if (pl && ALL_DOUBLES.includes(pl.dbl)) return pl.dbl;
  const d = periodSm(null).dbl;
  let b = 'D16', n = 9;
  for (const k in d) if (d[k][0] > n && ALL_DOUBLES.includes(k)) { n = d[k][0]; b = k; }
  return b;
}
const E_ACT = {
  'comp.go': k => { if (COMP_KEYS.includes(k)) startGame(compDrill(k)); },
  'bridge.go': n => { n = +n; const c = bridgePend && bridgePend.br.n === n && bridgePend.pk === PKEY ? bridgePend : bridgeCfg(n); bridgePend = null; const { pk, ...cfg } = c; startGame(cfg); },
  'rerate.no': () => { S.profile.reAt = Date.now(); commit(); render(); }
};

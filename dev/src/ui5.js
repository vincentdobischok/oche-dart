/* =========================================================
   STATISTIK: KARRIERE, PRO MODUS, SPIELVERLAUF
   ========================================================= */
let statsTab = 'over';
let statsMode = null;
const MODE_NAMES = { x01: '501 / 301', level: 'Level', atc: 'Doppel-Runde', drill: 'Doppel-Drill', bobs: "Bob's 27", ladder: '121-Leiter', random: 'Checkout-Trainer',
  score100: 'Scoring-Drill', quiz: 'Checkout-Quiz', warmup: 'Aufwärmen', placement: 'Einstufung', mp: 'Multiplayer', bot: 'Gegen Bot',
  cricket: 'Cricket', clock: 'Around the Clock', halveit: 'Halve-It', shanghai: 'Shanghai', killer: 'Killer', konter: 'Konter-Check', droute: 'Doppel-Route' };
const pctS = (v, d = 0) => v == null ? '–' : fmt(v, d) + '<small>%</small>';
function statsTabs() {
  return `<div class="seg three tabs" role="tablist" aria-label="Statistik-Bereich">${[['over', 'Überblick'], ['modes', 'Pro Modus'], ['games', 'Spiele']].map(([k, l]) => `<button role="tab" aria-selected="${statsTab === k}" aria-pressed="${statsTab === k}" data-act="statsTab" data-arg="${k}">${l}</button>`).join('')}</div>`;
}
/* Daten eines Modus (oder mehrerer): verdichtete Tage + Sessions */
function modeData(modes) {
  const sm = emptySm();
  let x = null;
  for (const k in S.agg) {
    const m = aggMode(k);
    if (m && modes.includes(m)) { mergeSm(sm, S.agg[k]); x = mergeX(x, S.agg[k].x || null); }
  }
  const sess = S.sessions.filter(s => modes.includes(s.mode));
  for (const s of sess) { mergeSm(sm, s.sm); x = mergeX(x, sessX(s)); }
  return { sm, x: x || { n: 0, vs: 0, vn: 0, vmax: null, vmin: null, w: 0, l: 0 }, sess };
}
const xAvg = x => x.vn ? x.vs / x.vn : null;
function careerCard() {
  const sm = periodSm(null);
  const dp = dblPct(sm);
  const games = S.sessions.length + Object.values(S.agg).reduce((a, g) => a + ((g.x && g.x.n) || 0), 0);
  const it = (l, v) => `<div><span class="eyebrow">${l}</span><b class="num">${v}</b></div>`;
  return `<details class="card career">
    <summary><span class="card-h"><span class="eyebrow">${icon('trophy')}Karriere · alle Spiele</span><span class="pill brass">${fmtI(sm.d)} Darts</span>${icon('down')}</span></summary>
    <div class="career-top"><div><span class="big num">${fmt(avgOf(sm))}</span><span class="eyebrow">3-Dart-Ø gesamt</span></div>
      <div><span class="big num">${dp ? fmt(dp.p, 0) + '<small>%</small>' : '–'}</span><span class="eyebrow">Doppelquote</span></div></div>
    <div class="career-grid">
      ${it('First 9', fmt(f9Of(sm)))}
      ${(cs => it(cs.l, cs.v != null ? fmt(cs.v, 0) + '<small>%</small>' : '–'))(coStat(sm))}
      ${it('Höchstes Finish', sm.hf || '–')}
      ${it('100+', fmtI(sm.h100))}
      ${it('140+', fmtI(sm.h140))}
      ${it('180', fmtI(sm.h180))}
      ${it('Legs gespielt', fmtI(sm.legs + sm.ll))}
      ${it('Legs gewonnen', fmtI(sm.legs))}
      ${it('Spiele', fmtI(games))}
    </div>
  </details>`;
}
const MODE_GROUPS = [
  { id: 'x01', name: '501 / 301', modes: ['x01'], tiles: d => {
    const s = d.sm, dp = dblPct(s), r = S.records.fewest501;
    return [['Legs', fmtI(s.legs + s.ll)], ['3-Dart-Ø', fmt(avgOf(s))], ['First 9', fmt(f9Of(s))], [coStat(s).l, pctS(coStat(s).v)], ['Doppelquote', pctS(dp && dp.p)],
      ['Bestes Leg', r ? r.v + '<small>Darts</small>' : '–'], ['Höchstes Finish', s.hf || '–'], ['100+ / 140+ / 180', `${s.h100}/${s.h140}/${s.h180}`]];
  } },
  { id: 'level', name: 'Level-Pfad', modes: ['level'], tiles: d => [['Versuche', fmtI(d.x.n)], ['Bestanden', fmtI(d.x.w)], ['Erfolgsquote', pctS(d.x.n ? d.x.w / d.x.n * 100 : null)],
    ['Level geschafft', `${passedCount()}<small>/${LEVELS.length}</small>`], ['Sterne', `${totalStars()}<small>/${LEVELS.length * 3}</small>`], ['3-Dart-Ø', fmt(avgOf(d.sm))]] },
  { id: 'dbl', name: 'Doppel-Training', modes: ['atc', 'drill'], tiles: d => {
    const dp = dblPct(d.sm), atc = d.sess.filter(s => s.mode === 'atc' && s.res.value != null);
    return [['Runden', fmtI(d.x.n)], ['Doppelquote', pctS(dp && dp.p)], ['Darts aufs Doppel', fmtI(dp ? dp.a : 0)], ['Treffer', fmtI(dp ? dp.h : 0)],
      ['D1–Bull Bestzeit', S.records.atcDarts ? S.records.atcDarts.v + '<small>Darts</small>' : '–'], ['D1–Bull Ø', atc.length ? fmt(sum(atc.map(s => s.res.value)) / atc.length, 0) + '<small>Darts</small>' : '–']];
  } },
  { id: 'bobs', name: "Bob's 27", modes: ['bobs'], tiles: d => [['Spiele', fmtI(d.x.n)], ['Bester Score', d.x.vmax != null ? fmtI(d.x.vmax) : '–'], ['Ø Score', fmt(xAvg(d.x), 0)],
    ['Doppelquote', pctS(dblPct(d.sm) && dblPct(d.sm).p)]] },
  { id: 'ladder', name: '121-Leiter', modes: ['ladder'], tiles: d => [['Spiele', fmtI(d.x.n)], ['Höchstes Ziel', d.x.vmax ? fmtI(d.x.vmax) : '–'], ['Ø Ziel', fmt(xAvg(d.x), 0)],
    ['Checkout-Quote', pctS(coPct(d.sm))]] },
  { id: 'random', name: 'Checkout-Trainer', modes: ['random'], tiles: d => [['Runden', fmtI(d.x.n)], ['Gecheckt', pctS(d.x.vn ? d.x.vs / (d.x.vn * 10) * 100 : null)],
    ['Beste Runde', d.x.vmax != null ? d.x.vmax + '<small>/10</small>' : '–'], ['Doppelquote', pctS(dblPct(d.sm) && dblPct(d.sm).p)]] },
  { id: 'score100', name: 'Scoring-Drill', modes: ['score100'], tiles: d => [['Runden', fmtI(d.x.n)], ['3-Dart-Ø', fmt(avgOf(d.sm))], ['Bester Ø', fmt(d.x.vmax)],
    ['Ausrutscher <26', pctS(d.sm.sv ? d.sm.lo / d.sm.sv * 100 : null)], ['100+', fmtI(d.sm.h100)], ['180', fmtI(d.sm.h180)]] },
  { id: 'quiz', name: 'Checkout-Quiz', modes: ['quiz'], tiles: d => [['Runden', fmtI(d.x.n)], ['Trefferquote', pctS(d.x.vn ? d.x.vs / (d.x.vn * 10) * 100 : null)],
    ['Bestwert', d.x.vmax != null ? d.x.vmax + '<small>/10</small>' : '–'], ['Ø richtig', d.x.vn ? fmt(d.x.vs / d.x.vn) + '<small>/10</small>' : '–']] },
  { id: 'mp', name: 'Multiplayer', modes: ['mp'], tiles: d => matchTiles(d) },
  { id: 'bot', name: 'Gegen Bot', modes: ['bot'], tiles: d => matchTiles(d) },
  { id: 'other', name: 'Aufwärmen & Test', modes: ['warmup', 'placement'], tiles: d => [['Runden', fmtI(d.x.n)], ['Darts', fmtI(d.sm.d)],
    ['Einstufung', S.profile.placement ? 'Level ' + S.profile.placement.start : '–'], ['Einstufungs-Ø', S.profile.placement ? fmt(S.profile.placement.avg) : '–']] }
];
function matchTiles(d) {
  const dp = dblPct(d.sm), s = d.sm, n = d.x.w + d.x.l;
  return [['Matches', fmtI(d.x.n)], ['Bilanz', `${d.x.w}<small>:</small>${d.x.l}`], ['Siegquote', pctS(n ? d.x.w / n * 100 : null)], ['Dein Ø', fmt(avgOf(s))],
    ['First 9', fmt(f9Of(s))], ['Doppelquote', pctS(dp && dp.p)], ['Legs gewonnen', `${s.legs}<small>/${s.legs + s.ll}</small>`], ['100+ / 140+ / 180', `${s.h100}/${s.h140}/${s.h180}`]];
}
function viewStatsModes() {
  const data = MODE_GROUPS.concat(pGroups()).map(g => ({ g, d: modeData(g.modes) }));
  const has = data.filter(x => x.d.x.n > 0 || x.d.sm.d > 0);
  if (!has.length) return `<div class="page">${emptyState('Noch keine Spiele. Sobald du trainierst, ein Level oder ein Match spielst, erscheint hier jeder Modus mit eigenen Zahlen.', t('empty.stats.btn'), 'setup', 'x01')}</div>`;
  if (!statsMode || !has.some(x => x.g.id === statsMode)) statsMode = has[0].g.id;
  const cur = has.find(x => x.g.id === statsMode);
  const chips = `<div class="mode-chips" role="group" aria-label="Spielmodus">${has.map(x => `<button aria-pressed="${x.g.id === statsMode}" data-act="statsMode" data-arg="${x.g.id}">${x.g.name}<small>${x.d.x.n}</small></button>`).join('')}</div>`;
  const tiles = cur.g.tiles(cur.d).map(([l, v]) => tile(l, v)).join('');
  let extra = '';
  if (cur.g.id === 'bot') {
    const keys = Object.keys(S.vs.bots).sort((a, b) => a - b);
    extra = keys.length ? `<section class="card"><span class="eyebrow">Bilanz pro Bot-Stärke</span><table class="tbl"><thead><tr><th>Bot</th><th>Siege</th><th>Niederl.</th></tr></thead><tbody>${keys.map(k => `<tr><td>Ø ${esc(k)}${botPresetName(+k) ? ' · ' + esc(botPresetName(+k)) : ''}</td><td>${S.vs.bots[k].w}</td><td>${S.vs.bots[k].l}</td></tr>`).join('')}</tbody></table></section>` : '';
  }
  if (cur.g.id === 'mp') {
    const g = guestList();
    extra = g.length ? `<section class="card"><span class="eyebrow">Gäste · Du gegen …</span><table class="tbl"><thead><tr><th>Gast</th><th>Ø</th><th>Siege</th><th>Du</th></tr></thead><tbody>${g.map(nm => { const x = S.vs.guests[nm]; return `<tr><td>${esc(nm)}</td><td>${x.d ? fmt(x.p / x.d * 3) : '–'}</td><td>${x.w}/${x.n}</td><td>${x.hw}:${x.hl}</td></tr>`; }).join('')}</tbody></table></section>` : '';
  }
  if (cur.g.extra) extra = cur.g.extra(cur.d) + extra;
  if (cur.g.id === 'bot') extra += `<section class="card"><span class="eyebrow">${icon('ladder')}${esc(t('lad.title'))}</span><p class="muted" style="font-size:15px">${esc(t('lad.progress', { n: S.profile.lad || 0 }))}</p><button class="link-btn" data-act="lad.open">${icon('chev')}${esc(t('lad.toLadder'))}</button></section>`;
  const recent = cur.d.sess.slice(-8).reverse();
  return `<div class="page">${chips}
    <div class="tiles">${tiles}</div>
    ${extra}
    ${recent.length ? `<section class="card"><span class="eyebrow">Letzte Spiele</span>${gameList(recent)}</section>` : ''}
    <p class="faint" style="font-size:13px">Alle Werte über die gesamte Zeit. Bei Matches zählen nur deine eigenen Würfe, nicht die von Gästen oder Bots.</p>
  </div>`;
}
function gameList(list) {
  return `<ul class="game-list">${list.map(s => `<li><button data-act="gameDetail" data-arg="${esc(s.id)}">
    <span class="gl-date">${fmtDate(s.ts)}</span>
    <span class="gl-body"><b>${esc(MODE_NAMES[s.mode] || 'Training')}${s.mode === 'level' && s.n ? ' ' + s.n : ''}</b><small>${esc(s.t)}</small></span>
    <span class="gl-res ${s.res.passed === true ? 'ok' : s.res.passed === false ? 'bad' : ''}">${esc(s.res.label || '–')}</span>${icon('chev')}</button></li>`).join('')}</ul>`;
}
function viewStatsGames() {
  const list = S.sessions.slice().reverse();
  if (!list.length) return `<div class="page">${emptyState(t('empty.games'), t('empty.stats.btn'), 'setup', 'x01')}</div>`;
  const older = Object.keys(S.agg).length;
  return `<div class="page"><section class="card"><span class="eyebrow">Letzte ${list.length} Spiele · antippen für Details</span>${gameList(list)}</section>
    ${older ? '<p class="faint" style="font-size:13px">Ältere Spiele sind zu Tages- bzw. Monatswerten zusammengefasst und zählen weiter in Karriere und „Pro Modus“.</p>' : ''}</div>`;
}
function visitChips(v) {
  return `<div class="vchips">${v.map(x => { const s = typeof x === 'number' ? x : (x.b ? -1 : x.s); return `<span class="${s < 0 ? 'b' : s >= 100 ? 'hi' : ''}">${s < 0 ? 'B' : s}</span>`; }).join('')}</div>`;
}
function gameDetailHtml(s) {
  if (s.pg) return partyDetailHtml(s);
  const sm = s.sm, dp = dblPct(sm);
  const tiles = [['Ergebnis', esc(s.res.label || '–')], ['Darts', fmtI(sm.d)], ['3-Dart-Ø', fmt(avgOf(sm))], ['Doppelquote', dp ? `${fmt(dp.p, 0)}<small>% (${dp.h}/${dp.a})</small>` : '–']];
  if (sm.hf) tiles.push(['Finish', sm.hf]);
  if (sm.h100) tiles.push(['100+ / 140+ / 180', `${sm.h100}/${sm.h140}/${sm.h180}`]);
  let match = '';
  if (s.mp) {
    match = `<span class="eyebrow" style="margin-top:14px;display:block">${esc(s.mf || 'Match')}</span>
      <div class="mtable-wrap"><table class="tbl mtable"><thead><tr><th>Spieler</th><th>Legs</th><th>Ø</th><th>F9</th><th>Dop.</th><th>HF</th></tr></thead><tbody>${s.mp.map(p => `<tr class="${p.w ? 'win' : ''}"><th scope="row"><span class="mt-nm">${p.w ? icon('crown') : ''}${esc(p.nm)}</span><small>100+ ${p.h100} · 140+ ${p.h140} · 180 ${p.h180}</small></th><td>${s.mp.some(q => q.sets) ? p.sets + '/' : ''}${p.legs}</td><td>${fmt(p.avg)}</td><td>${fmt(p.f9)}</td><td>${p.dq != null ? fmt(p.dq, 0) + ' %' : '–'}</td><td>${p.hf || '–'}</td></tr>`).join('')}</tbody></table></div>
      ${s.mp.map(p => p.v && p.v.length ? `<div class="vblock"><span class="eyebrow">${esc(p.nm)} · ${p.v.length} Aufnahmen</span>${visitChips(p.v)}</div>` : '').join('')}`;
  }
  const vis = !s.mp && s.v.length ? `<div class="vblock"><span class="eyebrow">Alle Aufnahmen (${s.v.length})</span>${visitChips(s.v)}</div>` : '';
  return `<span class="eyebrow">${esc(MODE_NAMES[s.mode] || 'Training')} · ${fmtDate(s.ts)} ${new Date(s.ts).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}</span>
    <h2>${esc(s.t || MODE_NAMES[s.mode] || 'Spiel')}</h2>
    <div class="tiles">${tiles.map(([l, v]) => tile(l, v)).join('')}</div>
    ${match}${vis}
    <div class="stack" style="margin-top:16px"><button class="btn ghost" data-act="closeSheet">Schließen</button></div>`;
}
const STATS_ACT = {
  statsTab: t => { statsTab = t; const v = $('#view'); v.scrollTop = 0; render(); },
  statsMode: m => { statsMode = m; render(); },
  gameDetail: id => { const s = S.sessions.find(x => x.id === id); if (s) openSheet(gameDetailHtml(s), 'Spieldetails'); }
};

/* =========================================================
   STATISTIK: KARRIERE, PRO MODUS, SPIELVERLAUF
   ========================================================= */
let statsTab = 'over';
let statsMode = null;
const MODE_NAMES = { x01: '501 / 301', get level() { return t('w.level'); }, get atc() { return t('st.atc'); }, get drill() { return t('st.drill'); }, get bobs() { return t('st.bobs'); }, get ladder() { return t('st.ladder'); }, get random() { return t('tr.co'); },
  get score100() { return t('st.score'); }, get quiz() { return t('st.quiz'); }, get warmup() { return t('st.warmup'); }, get placement() { return t('w.placement'); }, get tech() { return t('sch.title'); }, get mp() { return t('w.mp'); }, get bot() { return t('play.bot'); },
  get cricket() { return t('pm.cricket'); }, get clock() { return t('pm.clock'); }, get halveit() { return t('pm.halveit'); }, get shanghai() { return t('pm.shanghai'); }, get killer() { return t('pm.killer'); }, get konter() { return t('pm.konter'); }, get droute() { return t('pm.droute'); } };
const pctS = (v, d = 0) => v == null ? '–' : fmt(v, d) + '<small>%</small>';
function statsTabs() {
  return `<div class="seg three tabs" role="tablist" aria-label="${t('stat.tabs')}">${[['over', t('stat.over')], ['modes', t('stat.modes')], ['games', t('stat.games')]].map(([k, l]) => `<button role="tab" aria-selected="${statsTab === k}" aria-pressed="${statsTab === k}" data-act="statsTab" data-arg="${k}">${l}</button>`).join('')}</div>`;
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
    <summary><span class="card-h"><span class="eyebrow">${icon('trophy')}${t('car.title')}</span><span class="pill brass">${t('u.darts', { n: fmtI(sm.d) })}</span>${icon('down')}</span></summary>
    <div class="career-top"><div><span class="big num">${fmt(avgOf(sm))}</span><span class="eyebrow">${t('car.avg')}</span></div>
      <div><span class="big num">${dp ? fmt(dp.p, 0) + '<small>%</small>' : '–'}</span><span class="eyebrow">${t('gl.dq')}</span></div></div>
    <div class="career-grid">
      ${it(t('gl.f9'), fmt(f9Of(sm)))}
      ${(cs => it(cs.l, cs.v != null ? fmt(cs.v, 0) + '<small>%</small>' : '–'))(coStat(sm))}
      ${it(t('w.hf'), sm.hf || '–')}
      ${it('100+', fmtI(sm.h100))}
      ${it('140+', fmtI(sm.h140))}
      ${it('180', fmtI(sm.h180))}
      ${it(t('car.played'), fmtI(sm.legs + sm.ll))}
      ${it(t('car.won'), fmtI(sm.legs))}
      ${it(t('stat.games'), fmtI(games))}
    </div>
  </details>`;
}
const MODE_GROUPS = [
  { id: 'x01', name: '501 / 301', modes: ['x01'], tiles: d => {
    const s = d.sm, dp = dblPct(s), r = S.records.fewest501;
    return [[t('w.legs'), fmtI(s.legs + s.ll)], [t('w.avg3'), fmt(avgOf(s))], [t('gl.f9'), fmt(f9Of(s))], [coStat(s).l, pctS(coStat(s).v)], [t('gl.dq'), pctS(dp && dp.p)],
      [t('car.bestLeg'), r ? r.v + `<small>${t('w.darts')}</small>` : '–'], [t('w.hf'), s.hf || '–'], ['100+ / 140+ / 180', `${s.h100}/${s.h140}/${s.h180}`]];
  } },
  { id: 'level', get name() { return t('path.title'); }, modes: ['level'], tiles: d => [[t('w.tries'), fmtI(d.x.n)], [t('car.passed'), fmtI(d.x.w)], [t('car.rate'), pctS(d.x.n ? d.x.w / d.x.n * 100 : null)],
    [t('stat.levels'), `${passedCount()}<small>/${LEVELS.length}</small>`], [t('w.stars'), `${totalStars()}<small>/${LEVELS.length * 3}</small>`], [t('w.avg3'), fmt(avgOf(d.sm))]] },
  { id: 'dbl', get name() { return t('tr.doubles'); }, modes: ['atc', 'drill'], tiles: d => {
    const dp = dblPct(d.sm), atc = d.sess.filter(s => s.mode === 'atc' && s.res.value != null);
    return [[t('w.rounds'), fmtI(d.x.n)], [t('gl.dq'), pctS(dp && dp.p)], [t('car.atDbl'), fmtI(dp ? dp.a : 0)], [t('w.hits'), fmtI(dp ? dp.h : 0)],
      [t('car.atcBest'), S.records.atcDarts ? S.records.atcDarts.v + `<small>${t('w.darts')}</small>` : '–'], [t('car.atcAvg'), atc.length ? fmt(sum(atc.map(s => s.res.value)) / atc.length, 0) + `<small>${t('w.darts')}</small>` : '–']];
  } },
  { id: 'bobs', get name() { return t('st.bobs'); }, modes: ['bobs'], tiles: d => [[t('stat.games'), fmtI(d.x.n)], [t('car.bestScore'), d.x.vmax != null ? fmtI(d.x.vmax) : '–'], [t('car.avgScore'), fmt(xAvg(d.x), 0)],
    [t('gl.dq'), pctS(dblPct(d.sm) && dblPct(d.sm).p)]] },
  { id: 'ladder', get name() { return t('st.ladder'); }, modes: ['ladder'], tiles: d => [[t('stat.games'), fmtI(d.x.n)], [t('w.highTarget'), d.x.vmax ? fmtI(d.x.vmax) : '–'], [t('car.avgTarget'), fmt(xAvg(d.x), 0)],
    [t('gl.co'), pctS(coPct(d.sm))]] },
  { id: 'random', get name() { return t('tr.co'); }, modes: ['random'], tiles: d => [[t('w.rounds'), fmtI(d.x.n)], [t('w.checked'), pctS(d.x.vn ? d.x.vs / (d.x.vn * 10) * 100 : null)],
    [t('car.bestRound'), d.x.vmax != null ? d.x.vmax + '<small>/10</small>' : '–'], [t('gl.dq'), pctS(dblPct(d.sm) && dblPct(d.sm).p)]] },
  { id: 'score100', get name() { return t('st.score'); }, modes: ['score100'], tiles: d => [[t('w.rounds'), fmtI(d.x.n)], [t('w.avg3'), fmt(avgOf(d.sm))], [t('w.bestAvg'), fmt(d.x.vmax)],
    [t('car.low'), pctS(d.sm.sv ? d.sm.lo / d.sm.sv * 100 : null)], ['100+', fmtI(d.sm.h100)], ['180', fmtI(d.sm.h180)]] },
  { id: 'quiz', get name() { return t('st.quiz'); }, modes: ['quiz'], tiles: d => [[t('w.rounds'), fmtI(d.x.n)], [t('pl.rate'), pctS(d.x.vn ? d.x.vs / (d.x.vn * 10) * 100 : null)],
    [t('w.best'), d.x.vmax != null ? d.x.vmax + '<small>/10</small>' : '–'], [t('car.avgRight'), d.x.vn ? fmt(d.x.vs / d.x.vn) + '<small>/10</small>' : '–']] },
  { id: 'mp', get name() { return t('w.mp'); }, modes: ['mp'], tiles: d => matchTiles(d) },
  { id: 'bot', get name() { return t('play.bot'); }, modes: ['bot'], tiles: d => matchTiles(d) },
  { id: 'other', get name() { return t('car.other'); }, modes: ['warmup', 'placement', 'tech'], tiles: d => [[t('w.rounds'), fmtI(d.x.n)], [t('w.darts'), fmtI(d.sm.d)],
    [t('w.placement'), S.profile.placement ? `${t('w.level')} ` + S.profile.placement.start : '–'], [t('car.plAvg'), S.profile.placement ? fmt(S.profile.placement.avg) : '–']] }
];
function matchTiles(d) {
  const dp = dblPct(d.sm), s = d.sm, n = d.x.w + d.x.l;
  return [[t('car.matches'), fmtI(d.x.n)], [t('w.record'), `${d.x.w}<small>:</small>${d.x.l}`], [t('pl.winRate'), pctS(n ? d.x.w / n * 100 : null)], [t('car.yourAvg'), fmt(avgOf(s))],
    [t('gl.f9'), fmt(f9Of(s))], [t('gl.dq'), pctS(dp && dp.p)], [t('car.won'), `${s.legs}<small>/${s.legs + s.ll}</small>`], ['100+ / 140+ / 180', `${s.h100}/${s.h140}/${s.h180}`]];
}
function viewStatsModes() {
  const data = MODE_GROUPS.concat(pGroups()).map(g => ({ g, d: modeData(g.modes) }));
  const has = data.filter(x => x.d.x.n > 0 || x.d.sm.d > 0);
  if (!has.length) return `<div class="page">${emptyState(t('car.none'), t('empty.stats.btn'), 'setup', 'x01')}</div>`;
  if (!statsMode || !has.some(x => x.g.id === statsMode)) statsMode = has[0].g.id;
  const cur = has.find(x => x.g.id === statsMode);
  const chips = `<div class="mode-chips" role="group" aria-label="${t('pm.mode')}">${has.map(x => `<button aria-pressed="${x.g.id === statsMode}" data-act="statsMode" data-arg="${x.g.id}">${x.g.name}<small>${x.d.x.n}</small></button>`).join('')}</div>`;
  const tiles = cur.g.tiles(cur.d).map(([l, v]) => tile(l, v)).join('');
  let extra = '';
  if (cur.g.id === 'bot') {
    const keys = Object.keys(S.vs.bots).sort((a, b) => a - b);
    extra = keys.length ? `<section class="card"><span class="eyebrow">${t('car.bots')}</span><table class="tbl"><thead><tr><th>${t('w.bot')}</th><th>${t('car.wins')}</th><th>${t('car.losses')}</th></tr></thead><tbody>${keys.map(k => `<tr><td>${esc(avgT(k))}${botPresetName(+k) ? ' · ' + esc(botPresetName(+k)) : ''}</td><td>${S.vs.bots[k].w}</td><td>${S.vs.bots[k].l}</td></tr>`).join('')}</tbody></table></section>` : '';
  }
  if (cur.g.id === 'mp') {
    const g = guestList();
    extra = g.length ? `<section class="card"><span class="eyebrow">${t('car.guests')}</span><table class="tbl"><thead><tr><th>${t('mp.guest')}</th><th>${t('u.o')}</th><th>${t('car.wins')}</th><th>${t('st.me')}</th></tr></thead><tbody>${g.map(nm => { const x = S.vs.guests[nm]; return `<tr><td>${esc(nm)}</td><td>${x.d ? fmt(x.p / x.d * 3) : '–'}</td><td>${x.w}/${x.n}</td><td>${x.hw}:${x.hl}</td></tr>`; }).join('')}</tbody></table></section>` : '';
  }
  if (cur.g.modes.some(isVs)) extra += vsExtra(cur.g.modes);
  if (cur.g.extra) extra = cur.g.extra(cur.d) + extra;
  if (cur.g.id === 'bot') extra += `<section class="card"><span class="eyebrow">${icon('ladder')}${esc(t('lad.title'))}</span><p class="muted" style="font-size:15px">${esc(t('lad.progress', { n: S.profile.lad || 0 }))}</p><button class="link-btn" data-act="lad.open">${icon('chev')}${esc(t('lad.toLadder'))}</button></section>`;
  const recent = cur.d.sess.slice(-8).reverse();
  return `<div class="page">${chips}
    <div class="tiles">${tiles}</div>
    ${extra}
    ${recent.length ? `<section class="card"><span class="eyebrow">${t('car.recent')}</span>${gameList(recent)}</section>` : ''}
    <p class="faint" style="font-size:13px">${t('car.note')}</p>
  </div>`;
}
function gameList(list) {
  return `<ul class="game-list">${list.map(s => `<li><button data-act="gameDetail" data-arg="${esc(s.id)}">
    <span class="gl-date">${fmtDate(s.ts)}</span>
    <span class="gl-body"><b>${esc(MODE_NAMES[s.mode] || t('train.title'))}${s.mode === 'level' && s.n ? ' ' + s.n : ''}</b><small>${esc(loc(s.t))}</small></span>
    <span class="gl-res ${s.res.passed === true ? 'ok' : s.res.passed === false ? 'bad' : ''}">${esc(loc(s.res.label) || '–')}</span>${icon('chev')}</button></li>`).join('')}</ul>`;
}
function viewStatsGames() {
  const list = S.sessions.slice().reverse();
  if (!list.length) return `<div class="page">${emptyState(t('empty.games'), t('empty.stats.btn'), 'setup', 'x01')}</div>`;
  const older = Object.keys(S.agg).length;
  return `<div class="page"><section class="card"><span class="eyebrow">${t('car.last', { n: list.length })}</span>${gameList(list)}</section>
    ${older ? `<p class="faint" style="font-size:13px">${t('car.older')}</p>` : ''}</div>`;
}
function visitChips(v) {
  return `<div class="vchips">${v.map(x => { const s = typeof x === 'number' ? x : (x.b ? -1 : x.s); return `<span class="${s < 0 ? 'b' : s >= 100 ? 'hi' : ''}">${s < 0 ? 'B' : s}</span>`; }).join('')}</div>`;
}
function gameDetailHtml(s) {
  if (s.pg) return partyDetailHtml(s);
  const sm = s.sm, dp = dblPct(sm);
  const tiles = [[t('w.result'), esc(loc(s.res.label) || '–')], [t('w.darts'), fmtI(sm.d)], [t('w.avg3'), fmt(avgOf(sm))], [t('gl.dq'), dp ? `${fmt(dp.p, 0)}<small>% (${dp.h}/${dp.a})</small>` : '–']];
  if (sm.hf) tiles.push([t('res.finish'), sm.hf]);
  if (sm.h100) tiles.push(['100+ / 140+ / 180', `${sm.h100}/${sm.h140}/${sm.h180}`]);
  let match = '';
  if (s.mp) {
    match = `<span class="eyebrow" style="margin-top:14px;display:block">${esc(loc(s.mf) || t('st.match'))}</span>
      <div class="mtable-wrap"><table class="tbl mtable"><thead><tr><th>${esc(t('name.player'))}</th><th>${t('w.legs')}</th><th>${t('u.o')}</th><th>F9</th><th>${t('mr.dq')}</th><th>${t('mr.hf')}</th></tr></thead><tbody>${s.mp.map(p => `<tr class="${p.w ? 'win' : ''}"><th scope="row"><span class="mt-nm">${p.w ? icon('crown') : ''}${esc(pn(p))}</span>${p.d ? `<small>100+ ${p.h100} · 140+ ${p.h140} · 180 ${p.h180}</small>` : ''}</th><td>${s.mp.some(q => q.sets) ? p.sets + '/' : ''}${p.legs}</td><td>${fmt(p.avg)}</td><td>${fmt(p.f9)}</td><td>${p.dq != null ? fmtP(p.dq) : '–'}</td><td>${p.hf || '–'}</td></tr>`).join('')}</tbody></table></div>
      ${s.mp.map(p => p.v && p.v.length ? `<div class="vblock"><span class="eyebrow">${t('car.nVisits', { a: esc(pn(p)), length: p.v.length })}</span>${visitChips(p.v)}</div>` : '').join('')}`;
  }
  const vis = !s.mp && s.v.length ? `<div class="vblock"><span class="eyebrow">${t('car.allVisits', { n: s.v.length })}</span>${visitChips(s.v)}</div>` : '';
  return `<span class="eyebrow">${esc(MODE_NAMES[s.mode] || t('train.title'))} · ${fmtDate(s.ts)} ${new Date(s.ts).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' })}</span>
    <h2>${esc(loc(s.t) || MODE_NAMES[s.mode] || t('car.game'))}</h2>
    <div class="tiles">${tiles.map(([l, v]) => tile(l, v)).join('')}</div>
    ${match}${vis}
    <div class="stack" style="margin-top:16px"><button class="btn ghost" data-act="closeSheet">${t('close')}</button></div>`;
}
const STATS_ACT = {
  statsTab: t => { statsTab = t; const v = $('#view'); v.scrollTop = 0; render(); },
  statsMode: m => { statsMode = m; render(); },
  gameDetail: id => { const s = S.sessions.find(x => x.id === id); if (s) openSheet(gameDetailHtml(s), t('car.details')); }
};

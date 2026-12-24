/* =========================================================
   STATISTIK
   ========================================================= */
function chartW() { return Math.max(260, Math.min(480, $('#app').clientWidth || 390) - 32 - 34); }
function niceRange(min, max) {
  if (min === max) { min -= 5; max += 5; }
  const step = (max - min) > 40 ? 10 : 5;
  return [Math.floor(min / step) * step, Math.ceil(max / step) * step, step];
}
let chartSeq = 0;
/* Linienchart: pts [{k (YYYY-MM-DD), v}] – x nach Datum */
function lineChart(pts, { h = 200, goal = null, fmtV = v => fmt(v) } = {}) {
  const W = chartW(), pl = 34, pr = 44, pt = 14, pb = 26;
  if (!pts.length) return '';
  const id = 'lc' + (++chartSeq);
  const t0 = keyToDate(pts[0].k).getTime(), t1 = keyToDate(pts[pts.length - 1].k).getTime();
  const span = Math.max(1, t1 - t0);
  const vals = pts.map(p => p.v).concat(goal != null ? [goal] : []);
  const [lo, hi, step] = niceRange(Math.min(...vals), Math.max(...vals));
  const X = p => pts.length === 1 ? pl + (W - pl - pr) / 2 : pl + (keyToDate(p.k).getTime() - t0) / span * (W - pl - pr);
  const Y = v => pt + (h - pt - pb) * (1 - (v - lo) / (hi - lo));
  let grid = '';
  for (let v = lo; v <= hi + 0.001; v += step) {
    if ((hi - lo) / step > 5 && ((v - lo) / step) % 2) continue;
    grid += `<line class="grid" x1="${pl}" x2="${W - pr + 8}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/><text class="ax" x="${pl - 6}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end">${v}</text>`;
  }
  const xy = pts.map(p => [X(p), Y(p.v)]);
  const d = xy.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('');
  const area = pts.length > 1 ? `<path d="${d}L${xy[xy.length - 1][0].toFixed(1)} ${h - pb}L${xy[0][0].toFixed(1)} ${h - pb}Z" fill="url(#${id})"/>` : '';
  const last = xy[xy.length - 1];
  const goalLine = goal != null ? `<line class="goal-line" x1="${pl}" x2="${W - pr}" y1="${Y(goal)}" y2="${Y(goal)}"/><text class="ax" x="${W - pr + 4}" y="${Y(goal) + 4}">${t('stat.goal', { n: goal })}</text>` : '';
  const lab = p => p.lbl || fmtDayShort(p.k);
  const xl = `<text class="ax" x="${pl}" y="${h - 6}">${esc(lab(pts[0]))}</text>${pts.length > 1 ? `<text class="ax" x="${W - pr}" y="${h - 6}" text-anchor="end">${esc(lab(pts[pts.length - 1]))}</text>` : ''}`;
  const data = esc(JSON.stringify(pts.map((p, i) => [xy[i][0], xy[i][1], lab(p), fmtV(p.v)])));
  return `<div class="chart-wrap"><svg viewBox="0 0 ${W} ${h}" height="${h}" role="img" aria-label="${t('stat.trend.aria')}" data-line="${data}">
    <defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--brass)" stop-opacity=".18"/><stop offset="1" stop-color="var(--brass)" stop-opacity="0"/></linearGradient></defs>
    ${grid}${goalLine}${area}${pts.length > 1 ? `<path class="ln" d="${d}"/>` : ''}
    <circle class="dot" cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="4"/><text class="lbl" x="${(last[0] + 8).toFixed(1)}" y="${(last[1] + 4).toFixed(1)}">${fmtV(pts[pts.length - 1].v)}</text>
    ${xl}<line class="xh" y1="${pt}" y2="${h - pb}" x1="-10" x2="-10" style="display:none"/>
  </svg></div>`;
}
/* Balkenchart: data [{l, v, tip}] */
function barChart(data, { h = 150, fmtV = v => fmtI(v), labelEvery = 1, showVals = false, alt = null } = {}) {
  const W = chartW(), pl = 30, pr = 6, pt = showVals ? 18 : 10, pb = 22;
  const max = Math.max(1, ...data.map(d => d.v));
  const [, hi] = niceRange(0, max);
  const top = max <= 5 ? Math.max(1, max) : hi;
  const bw = (W - pl - pr) / data.length, gap = Math.min(6, bw * 0.25);
  const Y = v => pt + (h - pt - pb) * (1 - v / top);
  let s = `<line class="grid" x1="${pl}" x2="${W - pr}" y1="${Y(0)}" y2="${Y(0)}"/><line class="grid" x1="${pl}" x2="${W - pr}" y1="${Y(top)}" y2="${Y(top)}"/>
    <text class="ax" x="${pl - 6}" y="${Y(top) + 4}" text-anchor="end">${fmtV(top)}</text><text class="ax" x="${pl - 6}" y="${Y(0) + 4}" text-anchor="end">0</text>`;
  data.forEach((d, i) => {
    const x = pl + i * bw + gap / 2, y = Y(d.v), hh = Math.max(d.v > 0 ? 2 : 0, Y(0) - y);
    s += `<rect class="bar ${alt && alt(d, i) ? 'alt' : ''}" x="${x.toFixed(1)}" y="${(Y(0) - hh).toFixed(1)}" width="${(bw - gap).toFixed(1)}" height="${hh.toFixed(1)}" rx="3" data-tip="${esc(d.tip || (d.l + ': ' + fmtV(d.v)))}"><title>${esc(d.tip || (d.l + ': ' + fmtV(d.v)))}</title></rect>`;
    if (showVals && d.v > 0) s += `<text class="ax" x="${(x + (bw - gap) / 2).toFixed(1)}" y="${(Y(0) - hh - 5).toFixed(1)}" text-anchor="middle">${fmtV(d.v)}</text>`;
    if (i % labelEvery === 0) s += `<text class="ax" x="${(x + (bw - gap) / 2).toFixed(1)}" y="${h - 6}" text-anchor="middle">${esc(d.l)}</text>`;
  });
  return `<div class="chart-wrap"><svg viewBox="0 0 ${W} ${h}" height="${h}" role="img">${s}</svg></div>`;
}
function kpi(l, v, delta, goodUp = true, d = 1, unit = '', gk = '', cls = '') {
  let pill = '';
  if (delta != null && isFinite(delta) && Math.abs(delta) >= 0.05) {
    const good = goodUp ? delta > 0 : delta < 0;
    pill = `<span class="pill ${good ? 'up' : 'down'}">${icon(delta > 0 ? 'up' : 'down')}${fmt(Math.abs(delta), d)}</span>`;
  }
  return `<div class="tile ${cls}"><span class="eyebrow">${l}${gk ? glossBtn(gk) : ''}</span><span class="v num">${v}${unit ? `<small>${unit}</small>` : ''}${pill}</span></div>`;
}
function viewStats() {
  const today = dayKey();
  const N = statsPeriod === '7' ? 7 : statsPeriod === '30' ? 30 : null;
  const from = N ? addDays(today, -(N - 1)) : null;
  const sm = periodSm(from);
  const prev = N ? periodSm(addDays(from, -N), addDays(from, -1)) : null;
  const dd = (f) => prev && f(sm) != null && f(prev) != null ? f(sm) - f(prev) : null;
  const dp = dblPct(sm), dpp = prev ? dblPct(prev) : null;
  const lvls = S.sessions.filter(s => s.mode === 'level' && s.res && s.res.passed && (!from || dayKey(s.ts) >= from)).length + (from ? 0 : 0);
  const hasData = sm.d > 0;
  const seg = `<div class="seg three" role="group" aria-label="${t('stat.period')}">${[['7', t('stat.7')], ['30', t('stat.30')], ['all', t('stat.all')]].map(([k, l]) => `<button aria-pressed="${statsPeriod === k}" data-act="statsPeriod" data-arg="${k}">${l}</button>`).join('')}</div>`;
  const head = `<header class="topbar"><div class="title"><span class="eyebrow">${t('stat.eyebrow')}</span><h1>${t('nav.stats')}</h1></div></header>
    <div class="pad-x">${statsTabs()}</div>`;
  if (statsTab === 'modes') return head + viewStatsModes();
  if (statsTab === 'games') return head + viewStatsGames();
  if (!hasData) {
    const none = !S.sessions.length;
    return `${head}<div class="page">${seg}${emptyState(none ? t('empty.stats') : t('empty.statsPeriod'), none ? t('empty.stats.btn') : '', 'setup', 'x01')}${calendarCard()}${none ? '' : careerCard()}${recordsCard()}${levelStarsCard()}</div>`;
  }
  // Verlauf
  const dm = dayMap(), mm = N ? {} : monthMap();
  // „Alles“: ältere, verdichtete Zeit als Monatspunkte (Mitte des Monats), danach Tage
  const pts = Object.keys(mm).filter(k => mm[k].pd > 0).map(k => ({ k: k + '-15', v: mm[k].p / mm[k].pd * 3, n: mm[k].pd, lbl: fmtMonth(k) }))
    .concat(Object.keys(dm).filter(k => (!from || k >= from) && dm[k].pd > 0).map(k => ({ k, v: dm[k].p / dm[k].pd * 3, n: dm[k].pd })))
    .sort((a, b) => a.k < b.k ? -1 : a.k > b.k ? 1 : 0);
  const a = avgOf(sm);
  const goal = Math.round(levelAvg(currentLevel()));
  const table = showAvgTable ? `<table class="tbl"><thead><tr><th>${t('stat.day')}</th><th>${t('w.darts')}</th><th>${t('u.o')}</th></tr></thead><tbody>${pts.slice().reverse().map(q => `<tr><td>${esc(q.lbl || fmtDayShort(q.k))}</td><td>${fmtI(q.n)}</td><td>${fmt(q.v)}</td></tr>`).join('')}</tbody></table>` : '';
  // Checkout-% pro Woche
  const weeks = [];
  const nW = N === 7 ? 4 : N === 30 ? 8 : 12;
  for (let w = nW - 1; w >= 0; w--) {
    const to = addDays(today, -7 * w), fr = addDays(to, -6);
    const s = periodSm(fr, to);
    weeks.push({ l: fmtDayShort(fr), v: s.coD ? s.coL / s.coD * 100 : 0, tip: t('stat.weekFrom', { a: fmtDayShort(fr), b: s.coD ? fmtP(s.coL / s.coD * 100) + ' (' + s.coL + '/' + s.coD + ')' : t('stat.noDbl') }) });
  }
  // Darts pro Tag (30 Tage)
  const vol = [];
  for (let i = 29; i >= 0; i--) { const k = addDays(today, -i); vol.push({ l: fmtDayShort(k), v: (dm[k] && dm[k].d) || 0 }); }
  // Verteilung
  const buckets = BUCKETS.map((b, i) => ({ l: b[2].replace('–', '-'), v: sm.b[i], tip: t('stat.bucket', { a: b[2], b: sm.b[i] }) }));
  const cs = coStat(sm), pHf = prev ? prev.hf : null;
  return `${head}<div class="page">
    ${seg}
    <section class="card chart-card">
      <div class="card-h"><span class="eyebrow">${t('stat.trend')}</span><button class="link-btn" data-act="avgTable" aria-pressed="${showAvgTable}">${icon('table')}${showAvgTable ? t('stat.chart') : t('stat.table')}</button></div>
      ${pts.length ? (showAvgTable ? table : lineChart(pts, { goal })) : `<p class="empty-note">${esc(t('empty.chart'))}</p>`}
      <p class="faint" style="font-size:13px;margin-top:8px">${t('stat.trend.note', { goal, lo: sm.sv ? fmtP(sm.lo / sm.sv * 100) : '–', q26: sm.sv ? fmtP(sm.n26 / sm.sv * 100) : '–', hv: sm.hv || '–' })}</p>
    </section>
    <div class="kpis main">
      ${kpi(t('w.avg3'), fmt(a), dd(avgOf), true, 1, '', 'avg', 'k-avg')}
      ${kpi(t('gl.dq'), dp ? fmt(dp.p, 0) : '–', dp && dpp ? dp.p - dpp.p : null, true, 0, dp ? '%' : '', 'dq', 'k-dq')}
      ${kpi(t('stat.180s'), fmtI(sm.h180), prev ? sm.h180 - prev.h180 : null, true, 0, '', 'h180', 'k-180')}
      ${kpi(t('w.hf'), sm.hf || '–', pHf && sm.hf ? sm.hf - pHf : null, true, 0, '', 'hf', 'k-hf')}
    </div>
    <div class="kpis small">
      ${kpi(t('stat.f9'), fmt(f9Of(sm)), dd(f9Of), true, 1, '', 'f9')}
      ${kpi(cs.ch ? t('stat.chance') + '*' : t('gl.co'), cs.v != null ? fmt(cs.v, 0) : '–', dd(cs.ch ? chancePct : coPct), true, 0, cs.v != null ? '%' : '', cs.ch ? 'chance' : 'co')}
      ${kpi('100+', fmtI(sm.h100), null)}
      ${kpi('140+', fmtI(sm.h140), null)}
      ${kpi(t('stat.levels'), fmtI(N ? lvls : passedCount()), null)}
      <button class="tile wk-tile" data-act="wk.open">${icon('calendar')}<span><b>${esc(t('wk.btn'))}</b><small>${esc(t('wk.btn.sub'))}</small></span></button>
    </div>
    ${chanceNote()}
    ${compCard()}
    <section class="card chart-card">
      <div class="card-h"><span class="eyebrow">${t('stat.heat')}</span>${heatSeg()}</div>
      <svg class="heat-board" id="heat-board" role="img" aria-label="${t('stat.heat.aria')}"></svg>
      <div class="legend">${fmtP(0)}${['#4A3A22', '#6E5020', '#A0701F', '#D69A2A', '#F5C451'].map((c, i) => `<i style="background:${isLight() ? HEAT_LIGHT[i] : c}"></i>`).join('')}${fmtP(100)}<i class="nod"></i>${t('stat.lt10')}</div>
      <div class="heat-info" id="heat-info" aria-live="polite">${t('stat.tapDbl')}</div>
      ${dblListsHtml(statsHeat === 'train' ? { dbl: routeTrainSm(sm) } : sm)}
      ${trainNote(sm)}
    </section>
    ${calendarCard()}
    <section class="card chart-card"><span class="eyebrow">${t('stat.coWeek')}</span>${barChart(weeks, { fmtV: v => fmt(v, 0), labelEvery: nW > 8 ? 3 : 2 })}</section>
    <section class="card chart-card"><span class="eyebrow">${t('stat.dist')}</span>${barChart(buckets, { showVals: true, alt: d => d.l === '0-25' })}</section>
    <section class="card chart-card"><span class="eyebrow">${t('stat.vol')}</span>${barChart(vol, { labelEvery: 7 })}</section>
    ${careerCard()}
    ${levelStarsCard()}
    ${recordsCard()}
  </div>`;
}
const HEAT_LIGHT = ['#F3E3C0', '#E6C17A', '#C99434', '#9C6A12', '#6B4508'];
function heatData(sm) {
  const heat = {};
  for (const t of ALL_DOUBLES) { const a = sm.dbl[t]; if (a && a[0] >= 10) heat[t] = a[1] / a[0]; }
  return heat;
}
function dblListsHtml(sm) {
  const arr = ALL_DOUBLES.filter(t => sm.dbl[t] && sm.dbl[t][0] >= 10).map(t => ({ t, p: sm.dbl[t][1] / sm.dbl[t][0] * 100, a: sm.dbl[t][0] })).sort((x, y) => y.p - x.p);
  if (!arr.length) return `<p class="empty-note" style="text-align:center;margin-top:8px">${t('stat.dbl.min')}</p>`;
  const li = x => `<li><span>${x.t === 'BULL' ? 'Bull' : x.t}</span><span>${fmtP(x.p)} <span class="faint">(${x.a})</span></span></li>`;
  const k = Math.min(3, Math.ceil(arr.length / 2));
  const best = arr.slice(0, k), worst = arr.slice(k).slice(-3).reverse();
  return `<div class="dbl-lists"><div><span class="eyebrow">${t('stat.dbl.best')}</span><ol>${best.map(li).join('')}</ol></div><div><span class="eyebrow">${t('stat.dbl.worst')}</span><ol>${worst.length ? worst.map(li).join('') : `<li class="faint">${t('stat.dbl.more')}</li>`}</ol></div></div>`;
}
function levelStarsCard() {
  const data = [];
  for (let b = 0; b < 30; b++) { let s = 0; for (let n = b * 10 + 1; n <= b * 10 + 10; n++) s += (S.levels[n] && S.levels[n].stars) || 0; data.push({ l: String(b * 10 + 1), v: s, tip: t('stat.stars.tip', { a: b * 10 + 1, b: b * 10 + 10, c: s }) }); }
  return `<section class="card chart-card"><div class="card-h"><span class="eyebrow">${t('stat.stars')}</span><span class="pill brass">${totalStars()}/900</span></div>${barChart(data, { labelEvery: 5, h: 130 })}</section>`;
}
function recordsCard() {
  const keys = Object.keys(RECORDS).filter(k => S.records[k]);
  return `<section class="card"><span class="eyebrow">${t('stat.records')}</span>${keys.length ? `<div class="rec-list">${keys.map(k => `<div>${icon('trophy')}<span>${RECORDS[k].label}</span><div style="border:0;padding:0;display:block;text-align:right"><b>${esc(RECORDS[k].f(S.records[k].v))}</b><small>${fmtDate(S.records[k].ts)}</small></div></div>`).join('')}</div>` : `<p class="empty-note">${t('stat.records.none')}</p>`}</section>`;
}
AFTER.stats = () => {
  pHeatAfter();
  const cal = $('#cal');
  if (cal) cal.addEventListener('click', e => {
    const c = e.target.closest('i[data-k]');
    if (!c || c.classList.contains('lf')) return;
    $$('#cal i.sel').forEach(x => x.classList.toggle('sel', false));
    c.classList.add('sel');
    $('#calInfo').textContent = calInfo(c.dataset.k);
  });
  const hb = $('#heat-board');
  if (hb) {
    const N = statsPeriod === '7' ? 7 : statsPeriod === '30' ? 30 : null;
    const sm0 = periodSm(N ? addDays(dayKey(), -(N - 1)) : null);
    // Phase D: „Training“ zeigt die Doppel-Route-Quote je Doppel – getrennt von der Match-Doppelquote
    const sm = statsHeat === 'train' ? { dbl: routeTrainSm(sm0) } : sm0;
    const light = isLight();
    drawBoard(hb, {
      mode: 'heatmap', geometry: 'schematic', heat: heatData(sm),
      heatRamp: light ? (v => HEAT_LIGHT[Math.min(4, Math.floor(v * 5))]) : null,
      colors: light ? { noData: '#E3DDD0', noDataAlt: '#D8D1C2', rim: '#EFEAE0', numbers: '#1A1F1D', wire: '#B9B1A1', rimLine: '#D3CCBE' } : {},
      onSelect: id => {
        const t = /^[SDT]\d+$/.test(id) ? 'D' + id.slice(1) : (id === 'OB' || id === 'BULL') ? 'BULL' : id;
        const a = sm.dbl[t];
        $('#heat-info').textContent = `${t === 'BULL' ? 'Bull' : t}: ${a ? `${fmtP(a[1] / a[0] * 100)} (${a[1]}/${a[0]})` : tx('stat.heat.none')}${a && a[0] < 10 ? ` ${tx('stat.heat.few')}` : ''}`;
      }
    });
  }
  // Crosshair + Tooltip für Linienchart, Tooltip für Balken
  $$('.chart-wrap').forEach(wrap => {
    const svg = wrap.querySelector('svg');
    let tip = null;
    const show = (x, y, html) => {
      if (!tip) { tip = document.createElement('div'); tip.className = 'tooltip'; wrap.appendChild(tip); }
      const r = svg.getBoundingClientRect(), sx = r.width / svg.viewBox.baseVal.width;
      tip.style.left = clamp(x * sx, 50, r.width - 50) + 'px'; tip.style.top = (y * sx) + 'px'; tip.innerHTML = html; tip.style.display = '';
    };
    const hide = () => { if (tip) tip.style.display = 'none'; const xh = svg.querySelector('.xh'); if (xh) xh.style.display = 'none'; };
    if (svg.dataset.line) {
      const pts = JSON.parse(svg.dataset.line);
      const xh = svg.querySelector('.xh');
      svg.addEventListener('pointermove', e => {
        const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * svg.viewBox.baseVal.width;
        let best = pts[0];
        for (const p of pts) if (Math.abs(p[0] - x) < Math.abs(best[0] - x)) best = p;
        xh.setAttribute('x1', best[0]); xh.setAttribute('x2', best[0]); xh.style.display = '';
        show(best[0], best[1] - 6, `${esc(best[2])} · <b>${esc(best[3])}</b>`);
      });
      svg.addEventListener('pointerleave', hide);
    } else {
      svg.addEventListener('pointerover', e => {
        const b = e.target.closest('rect[data-tip]'); if (!b) return;
        show(+b.getAttribute('x') + +b.getAttribute('width') / 2, +b.getAttribute('y') - 4, esc(b.dataset.tip));
      });
      svg.addEventListener('click', e => {
        const b = e.target.closest('rect[data-tip]'); if (!b) { hide(); return; }
        show(+b.getAttribute('x') + +b.getAttribute('width') / 2, +b.getAttribute('y') - 4, esc(b.dataset.tip));
      });
      svg.addEventListener('pointerleave', hide);
    }
  });
};

/* =========================================================
   SPRACHEINGABE (optional)
   ========================================================= */
let DICT = null, dictOn = false;
const W_UNITS = { ein: 1, eins: 1, eine: 1, zwei: 2, zwo: 2, drei: 3, vier: 4, fünf: 5, fuenf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9 };
const W_TEENS = { zehn: 10, elf: 11, zwölf: 12, zwoelf: 12, dreizehn: 13, vierzehn: 14, fünfzehn: 15, fuenfzehn: 15, sechzehn: 16, siebzehn: 17, achtzehn: 18, neunzehn: 19 };
const W_TENS = { zwanzig: 20, dreissig: 30, vierzig: 40, fünfzig: 50, fuenfzig: 50, sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90 };
function below100(r) {
  if (r === 'null' || r === 'zero') return 0;
  if (W_TEENS[r] != null) return W_TEENS[r];
  if (W_TENS[r] != null) return W_TENS[r];
  if (W_UNITS[r] != null) return W_UNITS[r];
  const m = /^(.+?)und(.+)$/.exec(r);
  if (m && W_UNITS[m[1]] != null && W_TENS[m[2]] != null) return W_UNITS[m[1]] + W_TENS[m[2]];
  return null;
}
/* Deutsche Zahlwörter → Zahl ("einhundertvierzig", "hundertachtzig", "fünfundvierzig", "140") */
function parseNumDE(str) {
  let s = String(str).toLowerCase().replace(/ß/g, 'ss').replace(/punkte?|pkt/g, '').replace(/[^a-z0-9äöü]/g, '');
  if (!s) return null;
  if (/^\d+$/.test(s)) return +s;
  let total = 0;
  const m = /^(ein|eins|zwei|eine)?hundert(und)?/.exec(s);
  if (m) { total = (m[1] === 'zwei' ? 2 : 1) * 100; s = s.slice(m[0].length); if (!s) return total; }
  const v = below100(s);
  return v == null ? null : total + v;
}
/* Sprache → Dart-Tokens ("triple zwanzig", "doppel sechzehn", "bull", "daneben") */
function parseDartsDE(text) {
  const words = String(text).toLowerCase().replace(/ß/g, 'ss').replace(/[,.;!?]/g, ' ').split(/\s+/).filter(Boolean);
  const out = [];
  let mult = 'S';
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const short = /^([sdt])(\d{1,2})$/.exec(w);
    if (short) { const n = +short[2]; if (n >= 1 && n <= 20) out.push(short[1].toUpperCase() + n); mult = 'S'; continue; }
    if (/^(triple|treble|dreifach|tripel)$/.test(w)) { mult = 'T'; continue; }
    if (/^(doppel|double|doppelt|dabbel)$/.test(w)) { mult = 'D'; continue; }
    if (/^(single|einfach|einzel)$/.test(w)) { mult = 'S'; continue; }
    if (/^(bull|bulls|bullseye|bullauge)$/.test(w)) { out.push(mult === 'S' && words[i - 1] === 'single' ? '25' : 'BULL'); mult = 'S'; continue; }
    if (/^(daneben|miss|vorbei|nix|nichts|null)$/.test(w)) { out.push('MISS'); mult = 'S'; continue; }
    const n = parseNumDE(w);
    if (n != null) {
      if (n === 25) out.push(mult === 'D' ? 'BULL' : '25');
      else if (n === 50) out.push('BULL');
      else if (n >= 1 && n <= 20) out.push(mult + n);
      mult = 'S';
    }
  }
  return out;
}
/* ---------- Englisch ---------- */
const EN_UNITS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 };
const EN_TEENS = { ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const EN_TENS = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const EN_SOUND = { won: 1, to: 2, too: 2, tree: 3, for: 4, fore: 4, sex: 6, ate: 8, tenth: 10 };   // häufige Verhörer der Erkennung
const enWords = str => String(str).toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
/* Rest unter 100 ganz verbrauchen: „twenty six“, „sixteen“, „oh five“, „26“ */
function enBelow100(w) {
  if (w.length === 1) {
    const x = w[0], v = /^\d{1,2}$/.test(x) ? +x : EN_TEENS[x] ?? EN_TENS[x] ?? EN_UNITS[x] ?? EN_SOUND[x];
    return v ?? null;
  }
  if (w.length !== 2) return null;
  const u = EN_UNITS[w[1]] ?? EN_SOUND[w[1]] ?? (/^[1-9]$/.test(w[1]) ? +w[1] : null);
  if (u == null) return null;
  if (w[0] === 'oh' || w[0] === 'o') return u;
  const z = EN_TENS[w[0]] ?? (/^[2-9]0$/.test(w[0]) ? +w[0] : null);
  return z == null ? null : z + u;
}
/* Englische Aufnahme → Zahl ("one hundred and forty", "ton forty", "one eighty", "twenty-six", "no score", "140") */
function parseNumEN(str) {
  let w = enWords(str).filter(x => !/^(and|plus|points?|scored?|a|thats|is|just|only)$/.test(x) || x === 'score');
  const all = w.join(' ');
  if (/^(no score|zero|nil|nothing|none|nought|naught|no)$/.test(all)) return 0;
  if (/^(maximum|the maximum)$/.test(all)) return 180;
  w = w.filter(x => x !== 'score');
  if (!w.length) return null;
  if (w.length === 1 && /^\d+$/.test(w[0])) return +w[0];
  const rest = (base, r) => { if (!r.length) return base; const v = enBelow100(r); return v == null ? null : base + v; };
  const i = w.findIndex(x => /^(hundred|ton|tonne|100)$/.test(x));
  if (i === 0) return rest(100, w.slice(1));
  if (i === 1 && w[1] === 'hundred') { const h = EN_UNITS[w[0]] ?? EN_SOUND[w[0]] ?? (/^[1-9]$/.test(w[0]) ? +w[0] : null); return h == null ? null : rest(h * 100, w.slice(2)); }
  if (i >= 0) return null;
  const v = enBelow100(w);
  if (v != null) return v;
  // „one eighty“, „one twenty six“, „one oh five“
  if (/^(one|won|1)$/.test(w[0]) && w.length > 1) { const r = enBelow100(w.slice(1)); return r != null && (r >= 10 || w[1] === 'oh' || w[1] === 'o') ? 100 + r : null; }
  return null;
}
/* Englisch → Dart-Tokens ("treble twenty", "double sixteen", "tops", "outer bull", "bullseye", "miss") */
function parseDartsEN(text) {
  const w = enWords(enWords(String(text).replace(/[,;]/g, ' and ')).join(' ').replace(/\b(outer|single|green|half) (bullseye|bulls eye|bull)\b/g, 'outer').replace(/\b(inner|red|double) (bullseye|bulls eye|bull)\b/g, 'bull')
    .replace(/\bbulls eye\b/g, 'bull').replace(/\bdouble top\b/g, 'tops').replace(/\bno score\b/g, 'miss').replace(/\b((?:treble|triple|tripple|trouble) )?twenty five\b/g, (m, tr) => tr ? m : '25'));   // „treble twenty five“ = T20, 5
  const out = [];
  let mult = '';
  for (const x of w) {
    const short = /^([sdt])(\d{1,2})$/.exec(x);
    if (short) { const n = +short[2]; if (n >= 1 && n <= 20) out.push(short[1].toUpperCase() + n); mult = ''; continue; }
    if (/^(treble|trebles|triple|triples|tripple|trouble)$/.test(x)) { mult = 'T'; continue; }
    if (/^(double|doubles)$/.test(x)) { mult = 'D'; continue; }
    if (/^(single|singles|big|fat)$/.test(x)) { mult = 'S'; continue; }
    if (/^(tops|top)$/.test(x)) { out.push('D20'); mult = ''; continue; }
    if (x === 'madhouse') { out.push('D1'); mult = ''; continue; }
    if (/^(bull|bulls|bullseye)$/.test(x)) { out.push('BULL'); mult = ''; continue; }
    if (x === 'outer') { out.push('25'); mult = ''; continue; }
    if (/^(miss|missed|misses|nothing|zero|nil|outside|wide|0)$/.test(x)) { out.push('MISS'); mult = ''; continue; }
    if (/^(20){2,3}$/.test(x)) { for (let i = 0; i < x.length; i += 2) out.push((i ? 'S' : mult || 'S') + '20'); mult = ''; continue; }
    const n = /^\d{1,2}$/.test(x) ? +x : EN_TEENS[x] ?? EN_TENS[x] ?? EN_UNITS[x] ?? (mult ? EN_SOUND[x] : null);
    if (n == null) continue;
    if (n === 25) out.push(mult === 'D' ? 'BULL' : '25');
    else if (n === 50) out.push('BULL');
    else if (n >= 1 && n <= 20) out.push((mult || 'S') + n);
    mult = '';
  }
  return out;
}
/* Parser und Treffer-Wörter der App-Sprache */
const parseNum = s => LANG === 'en' ? parseNumEN(s) : parseNumDE(s);
const parseDarts = s => LANG === 'en' ? parseDartsEN(s) : parseDartsDE(s);
const HIT_WORDS = {
  de: { none: /^(kein|keiner|daneben)$/, miss: /^(daneben|miss|vorbei|nein|null|nix)$/, hit: /^(treffer|hit|ja|drin|getroffen)$/, bull: /^(bull|bullseye)$/, outer: /^(25|fünfundzwanzig|fuenfundzwanzig|single)$/,
    m: { single: 'S', einfach: 'S', double: 'D', doppel: 'D', triple: 'T', treble: 'T', dreifach: 'T' }, words: s => String(s).toLowerCase().replace(/ß/g, 'ss').split(/[\s,.;!?]+/).filter(Boolean) },
  en: { none: /^(no|none|nil|miss|missed|nothing)$/, miss: /^(miss|missed|no|nope|zero|nil|nothing|outside|wide)$/, hit: /^(hit|yes|yeah|yep|in|got|good)$/, bull: /^(bull|bulls|bullseye)$/, outer: /^(25|outer|single)$/,
    m: { single: 'S', double: 'D', triple: 'T', treble: 'T', trouble: 'T' },
    words: s => enWords(enWords(s).join(' ').replace(/\b(outer|single|green) (bullseye|bulls eye|bull)\b/g, 'outer').replace(/\bbulls eye\b/g, 'bull').replace(/\btwenty five\b/g, '25')) }
};
function onSpeech(text) {
  if (route !== 'game' || !G || !text) return;
  const a = active(G.st, G.cfg), kind = inputOf(a.c, a.st);
  if (kind === 'visit') {
    const n = parseNum(text);
    if (n == null || n > 180) { toast(t('mic.unknown', { n: esc(text) })); return; }
    G.ui.entry = String(n);
    const before = G.events.length;
    submitVisit(n).then(() => {
      if (G && G.events.length > before) toast(t('mic.heard', { n }), { label: t('w.undo'), fn: undo });
    });
    return;
  }
  if (kind === 'hit_miss' || kind === 'hit_sdt' || kind === 'hit_bull' || kind === 'hpr') {
    const H = HIT_WORDS[LANG], words = H.words(text);
    const evs = [];
    for (const w of words) {
      if (kind === 'hpr') { const n = parseNum(w); if (n != null && n >= 0 && n <= 3) evs.push({ k: 'hpr', h: n }); else if (H.none.test(w)) evs.push({ k: 'hpr', h: 0 }); continue; }
      if (H.miss.test(w)) { evs.push({ k: 'hit', v: 'MISS' }); continue; }
      if (kind === 'hit_miss' && H.hit.test(w)) { evs.push({ k: 'hit', v: 'HIT' }); continue; }
      if (kind === 'hit_sdt') { const m = H.m[w]; if (m) evs.push({ k: 'hit', v: m }); continue; }
      if (kind === 'hit_bull') { if (H.bull.test(w)) evs.push({ k: 'hit', v: 'BULL' }); else if (H.outer.test(w)) evs.push({ k: 'hit', v: '25' }); }
    }
    if (!evs.length) { toast(t('mic.unknown', { n: esc(text) })); return; }
    const n = Math.min(3, evs.length);
    for (const ev of evs.slice(0, n)) dispatch(ev);
    toast(t('mic.n', { n }), { label: t('w.undo'), fn: () => { for (let i = 0; i < n; i++) undo(); } });
    return;
  }
  if (kind === 'dart' || kind === 'quiz') {
    const toks = parseDarts(text);
    if (!toks.length) { toast(t('mic.unknown', { n: esc(text) })); return; }
    // nacheinander: beendet ein Dart die Aufnahme mit Doppel-Frage, warten die übrigen auf die Antwort; „Zurück“ stoppt
    const tk = toks.slice(0, 3);
    (async () => {
      let n = 0;
      for (const t of tk) { if (!(await dartToken(t))) break; n++; }
      if (n) toast(t('mic.heard', { n: esc(tk.slice(0, n).map(t => t === 'BULL' ? 'Bull' : t === 'MISS' ? tx('w.miss') : t).join(' · ')) }), { label: t('w.undo'), fn: () => { for (let i = 0; i < n; i++) undo(); } });
    })();
  }
}
/*<pwa>*/
/* PWA (E5): Spracherkennung des Browsers, wenn die Plattform-Diktierfunktion fehlt. Gleiche Schnittstelle wie DICT.
   iOS/Safari kennt nur webkitSpeechRecognition und braucht dafür Siri/Diktat; meldet der Dienst „nicht erlaubt“, verschwindet die Taste. */
const MIC_MAX_MS = 20000, MIC_END_MS = 3000;   // Sicherheits-Timeout: längste Aufnahme bzw. Wartezeit auf das Ende nach Ergebnis/Stopp
function webDictation() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (typeof SR !== 'function') return;
  let rec = null, guard = null, arm = () => {};
  const set = on => { dictOn = on; const b = $('.mic-btn'); if (b) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); } };
  DICT = {
    web: true,
    start() {
      if (rec) return;
      try { window.speechSynthesis?.cancel(); } catch (e) { /* Caller stumm, damit er nicht mitgehört wird */ }
      const r = rec = new SR();
      r.lang = LANG === 'de' ? 'de-DE' : /^en-[A-Z]{2}$/i.test(deviceTag()) ? deviceTag() : 'en-GB'; r.continuous = false; r.interimResults = false; r.maxAlternatives = 4;
      const end = () => { if (rec === r) { clearTimeout(guard); rec = null; set(false); } };
      // Manche Browser melden das Ende nie: Aufnahme abbrechen und die Taste in jedem Fall freigeben
      arm = ms => { clearTimeout(guard); guard = setTimeout(() => { if (rec !== r) return; end(); try { r.abort(); } catch (e) { /* schon beendet */ } }, ms); };
      r.onresult = e => {
        const x = e.results && e.results[e.results.length - 1], alt = [];
        for (let i = 0; x && i < x.length; i++) if (x[i] && x[i].transcript) alt.push(x[i].transcript);
        if (rec !== r) return;
        arm(MIC_END_MS);
        if (alt.length) onSpeech(alt.find(speechOk) || alt[0]);
      };
      r.onerror = e => {
        const k = e && e.error;
        end();
        if (k === 'aborted') return;
        toast(esc(t(k === 'no-speech' ? 'mic.none' : k === 'network' ? 'mic.net' : k === 'not-allowed' ? 'mic.denied' : k === 'service-not-allowed' || k === 'language-not-supported' ? 'mic.service' : 'mic.fail')));
        if (k === 'service-not-allowed' || k === 'language-not-supported') { DICT = null; if (route === 'game') render(); }
      };
      r.onend = end;
      arm(MIC_MAX_MS);
      try { r.start(); } catch (e) { end(); throw e; }
    },
    stop() { if (!rec) return; arm(MIC_END_MS); try { rec.stop(); } catch (e) { /* schon beendet */ } }
  };
  if (route === 'game') render();
}
/* Passt der erkannte Text zur aktuellen Eingabe? (zum Auswählen unter mehreren Vorschlägen) */
function speechOk(text) {
  if (!G) return false;
  const a = active(G.st, G.cfg), k = inputOf(a.c, a.st);
  if (k === 'visit') { const n = parseNum(text); return n != null && n <= 180; }
  return k === 'dart' || k === 'quiz' ? parseDarts(text).length > 0 : true;
}
/*</pwa>*/
async function initDictation() {
  try {
    const d = await window.claude?.use?.('dictation');
    /*<pwa>*/
    if (!d) { webDictation(); return; }
    /*</pwa>*/
    if (!d) return;
    DICT = d;
    d.onFinal?.((e) => onSpeech(e && (e.text ?? e)));
    d.onState?.((s) => {
      dictOn = typeof s === 'string' ? /listen|record|start|activ|on/i.test(s) && !/stop|idle|off|end/i.test(s) : !!(s && (s.listening || s.active || s.recording || s.state === 'listening'));
      const b = $('.mic-btn'); if (b) { b.classList.toggle('on', dictOn); b.setAttribute('aria-pressed', String(dictOn)); }
    });
    if (route === 'game') render();
  } catch (e) { DICT = null; }
}
/*<pwa>*/
/* Vor der ersten Spracheingabe: sagen, wer die Stimme verarbeitet (Phase H4). Gemerkt nur auf diesem Gerät; Einstellungen → Daten nimmt es zurück. */
const MIC_KEY = 'oche.mic';
let micOk = false;
function micAsked() { try { return micOk || localStorage.getItem(MIC_KEY) === '1'; } catch (e) { return micOk; } }
async function micAsk() {
  if (!await ask({ title: acT('mic.h'), text: acT('mic.p'), buttons: [{ label: t('cancel'), value: false, kind: 'secondary' }, { label: acT('mic.go'), value: true, kind: 'primary' }] })) return;
  micOk = true;
  try { localStorage.setItem(MIC_KEY, '1'); } catch (e) { /* dann fragt die App beim nächsten Start noch einmal */ }
  if (route === 'game' && !dictOn) micClick();
}
function micForget() { micOk = false; try { localStorage.removeItem(MIC_KEY); } catch (e) { /* egal */ } render(); toast(esc(acT('mic.off'))); }
/*</pwa>*/
function micClick() {
  if (!DICT) return;
  if (dictOn) { try { const p = DICT.stop?.(); p?.catch?.(() => {}); } catch (e) { /* egal */ } dictOn = false; render(); return; }
  /*<pwa>*/
  if (DICT.web && !window.__ocheNoIntro && !micAsked()) { micAsk(); return; }
  /*</pwa>*/
  try {
    const p = DICT.start();   // direkt im Click-Handler, nichts davor awaiten
    dictOn = true;
    const b = $('.mic-btn'); if (b) b.classList.add('on');
    p?.catch?.(() => { dictOn = false; toast(t('mic.fail')); const bb = $('.mic-btn'); if (bb) bb.classList.remove('on'); });
  } catch (e) { toast(t('mic.fail')); }
}

/* =========================================================
   AKTIONEN (Event-Delegation)
   ========================================================= */
const ACT = {
  nav: r => { if (r === 'game' && !G) r = 'home'; if (r === 'play') openPick(); else go(r); },
  openLevel: n => openLevel(n),
  lockedLevel: n => {
    const el = $('#node-' + n); if (el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
    vib(20); previewLevel(n);
  },
  startLevel: n => startGame(levelCfg(+n)),
  closeSheet: () => closeLayer(),
  setup: id => openSetup(id),
  setOpt: kv => { const [k, v] = kv.split('='); SETUP[k] = v; sheetBody(setupHtml()); },
  setupGo: () => setupGo(),
  statsPeriod: p => { statsPeriod = p; render(); },
  avgTable: () => { showAvgTable = !showAvgTable; render(); },
  setPref: kv => {
    const [k, raw] = kv.split('=');
    const v = raw === 'true' ? true : raw === 'false' ? false : /^\d+$/.test(raw) ? +raw : raw;
    S.profile.settings[k] = v; commit();
    if (k === 'theme' || k === 'cb') applyTheme();
    if (k === 'caller' || k === 'sfx') AUD.unlocked = false;   // nächste Geste gibt Audio frei
    render();
  },
  skipTo: n => { skipTo(n); render(); },
  skipToRes: n => { skipTo(n); go('path'); },
  exportToggle: () => { exportOpen = !exportOpen; render(); },
  importToggle: () => { importOpen = !importOpen; render(); },
  copyExport: () => {
    const ta = $('#exportTa'), txt = ta ? ta.value : JSON.stringify(S);
    const fallback = () => { if (ta) { ta.focus(); ta.select(); } toast(t('data.copyFail')); };
    try {
      const p = navigator.clipboard?.writeText(txt);
      if (p) p.then(() => toast(t('data.clip')), fallback); else fallback();
    } catch (e) { fallback(); }
  },
  doImport: () => { const ta = $('#importTa'); if (!ta || !ta.value.trim()) { toast(t('data.pasteFirst')); return; } importText(ta.value); },
  resetData: () => resetAll(),
  // Spiel
  'g.digit': d => { if (G.ui.entry.length >= 3) return; G.ui.entry = (G.ui.entry === '0' ? '' : G.ui.entry) + d; G.ui.err = ''; vib(8); render(); },
  'g.del': () => undo(),
  'g.ok': () => { if (G.ui.entry === '') { entryError(t('err.points')); return; } submitVisit(parseInt(G.ui.entry, 10)); },
  'g.chip': v => { G.ui.entry = ''; submitVisit(+v); },
  'g.bust': () => { G.ui.entry = ''; submitVisit(0, true); },
  'g.mode': m => {
    if (G.ui.ask || (m !== 'visit' && m !== 'dart')) return;
    const a = active(G.st, G.cfg);
    if (m === 'visit' && (a.st.pend && a.st.pend.length || a.st.vd > 0)) { toast(t('err.pending')); return; }
    // Wahl pro Spieler merken (UX-10); der eigene Standard folgt nur der eigenen Wahl
    G.ui.pm[modeKey()] = m; G.ui.mode = m; G.ui.manual = true; G.ui.entry = '';
    const me = !(isMatch() || isParty()) || G.cfg.players[G.st.cur].k === 'me';
    if (me) { S.profile.settings.defaultInput = m; commit(); } else saveGame();
    render();
  },
  'g.cd': v => askAnswer('cd', +v),
  'g.dd': v => askAnswer('dd', +v),
  'g.big': () => { if (G.ui.ask && !G.ui.big) return; G.ui.big = !G.ui.big; vib(8); saveGame(); render(); if (!G.ui.big) { const r = $('#view .rest, #view .pcard.on .pr'); if (r) r.focus({ preventScroll: true }); } else { const b = $('.bigview'); if (b) b.focus({ preventScroll: true }); } },
  'g.mult': m => { G.ui.mult = G.ui.mult === m ? 'S' : m; vib(8); render(); },
  'g.num': n => pressNum(+n),
  'g.tok': t => { if (t === '25' && G.ui.mult === 'D') t = 'BULL'; G.ui.mult = 'S'; dartToken(t); },
  'g.hit': v => dispatch({ k: 'hit', v }),
  'g.hpr': h => dispatch({ k: 'hpr', h: +h }),
  'g.undo': () => undo(),
  'g.close': () => askAbort(),
  'g.mic': () => micClick(),
  'set.lang': l => chooseLang(l),
  'g.qcheck': () => quizCheck(),
  'g.qnext': () => quizNext(),
  'res.again': () => { const c = RES.cfg; startGame(c.br ? bridgeCfg(c.br.n) : c.mode === 'placement' ? freeCfg('placement', { target: c.params.target }) : c.src === 'level' ? levelCfg(c.n) : freeCfg(c.mode, c.mode === 'random' ? { range: c.params.range } : c.mode === 'quiz' ? { range: c.params.range } : c.mode === 'drill' ? { target: c.params.target, darts: c.params.darts } : c.mode === 'score100' ? { target: c.params.target, visits: c.params.visits } : c.mode === 'x01' ? { start: c.params.start } : c.mode === 'tech' ? { k: c.params.k } : {})); },
  'res.next': () => { const n = RES.cfg.n + 1; go('path'); setTimeout(() => openLevel(n), 60); },
  'res.fix': () => resultFix()
};
Object.assign(ACT, MP_ACT, STATS_ACT, SYS_ACT, AUDIO_ACT, PROF_ACT, C_ACT, D_ACT, E_ACT, SCH_ACT/*<pwa>*/, AC_ACT, FR_ACT, LG_ACT/*</pwa>*/);   // ui3.js wird zuletzt eingebunden (siehe dev/tools/build.py)
/* Long-Press-Zustand (Triple per Halten) */
const LP_MS = 350, LP_MOVE = 10;
let lpS = null, lpSuppress = 0;
/* Abschicken-Aktionen: versehentliches Doppel-Tippen (Doppelklick bzw. < 100 ms) nur einmal werten */
const ONCE_ACTS = new Set(['g.chip', 'g.ok', 'g.bust', 'g.qcheck', 'g.qnext', 'startLevel', 'setupGo', 'res.again', 'res.next', 'res.fix', 'sch.start', 'sch.done', 'sch.nextL', 'doImport', 'resetData', 'backupExport', 'backupFile', 'mp.start', 'mp.rematch', 'mp.botOk', 'mp.add', 'mp.bull', 'play.last', 'prof.create', 'plan.go', 'tip.go', 'goal.save', 'ob.finish', 'share.go', 'ics.save'/*<pwa>*/, 'fr.ok', 'fr.yes', 'fr.no', 'fr.code'/*</pwa>*/]);
let lastOnce = { k: '', t: 0 }, tapXY = { x: -99, y: -99 };
/* Klick direkt nach einem Long-Press (oder nach Wischen) verwerfen – egal wohin er fällt:
   öffnet der Long-Press als 3. Dart den Doppel-Dialog, darf der Klick beim Loslassen dort nichts auswählen. */
document.addEventListener('click', e => {
  if (lpSuppress && performance.now() < lpSuppress) { lpSuppress = 0; e.preventDefault(); e.stopPropagation(); }
}, true);
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  // Spielen in zwei Schritten: der zweite Tipp eines Doppel-Tipps träfe schon den nächsten Schritt (z. B. „Gegen Bot“ unter der X01-Karte) → verwerfen
  if (e.detail > 0) {
    if (performance.now() - goT < 300 && Math.hypot(e.clientX - tapXY.x, e.clientY - tapXY.y) < 24) return;
    tapXY = { x: e.clientX, y: e.clientY };
  }
  if (ONCE_ACTS.has(b.dataset.act)) {
    const k = b.dataset.act + '|' + (b.dataset.arg || ''), t = performance.now();
    if (e.detail > 1 || (k === lastOnce.k && t - lastOnce.t < 100)) return;
    lastOnce = { k, t };
  }
  const fn = ACT[b.dataset.act];
  if (fn) { if (b.dataset.act.startsWith('g.') && !G) return; fn(b.dataset.arg, b, e); }
});
/* Long-Press auf Zahl 1–20 = Triple (unabhängig vom S/D/T-Umschalter).
   Genau EIN Eintrag: nach dem Auslösen wird der folgende click verworfen.
   Finger > 10 px bewegt oder pointercancel (Scrollen) → kein Eintrag. */
const LP_SHOW = 500;
function lpFeedback(n) {
  if (G) G.ui.lpT = { n, until: performance.now() + LP_SHOW };   // wird beim Neuzeichnen übernommen
  const el = $(`[data-act="g.num"][data-arg="${n}"]`);
  if (el) { el.dataset.lp = 'T' + n; el.classList.add('lp-t'); }
  setTimeout(() => {
    if (G && G.ui.lpT && G.ui.lpT.n === n && G.ui.lpT.until <= performance.now() + 20) G.ui.lpT = null;
    document.querySelectorAll('.key.lp-t').forEach(k => k.classList.remove('lp-t'));
  }, LP_SHOW);
}
function lpCancel(suppressClick) {
  if (!lpS) return;
  clearTimeout(lpS.timer);
  if (suppressClick && !lpS.fired) lpSuppress = performance.now() + 600;
  lpS = null;
}
document.addEventListener('pointerdown', e => {
  const b = e.target.closest('[data-act="g.num"]');
  lpCancel(false);
  lpSuppress = 0;                               // neue Geste: alte Click-Sperre verfällt
  if (!b || b.disabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
  const st = { b, id: e.pointerId, x: e.clientX, y: e.clientY, fired: false };
  st.timer = setTimeout(() => {
    if (lpS !== st || !G) return;
    st.fired = true;
    lpSuppress = performance.now() + 1500;     // den nachfolgenden click verwerfen
    const n = +b.dataset.arg;
    vib(35);
    lpFeedback(n);
    pressNum(n, 'T');
  }, LP_MS);
  lpS = st;
}, { passive: true });
document.addEventListener('pointermove', e => {
  if (lpS && !lpS.fired && e.pointerId === lpS.id && Math.hypot(e.clientX - lpS.x, e.clientY - lpS.y) > LP_MOVE) lpCancel(true);
}, { passive: true });
document.addEventListener('pointerup', e => {
  if (!lpS || e.pointerId !== lpS.id) return;
  if (lpS.fired) { lpSuppress = performance.now() + 700; lpS = null; return; }
  lpCancel(false);                              // kurzes Tippen: normaler click = Single (bzw. gewählter Multiplikator)
}, true);
document.addEventListener('pointercancel', e => { if (lpS && e.pointerId === lpS.id) { const f = lpS.fired; lpCancel(true); if (f) lpSuppress = performance.now() + 600; } }, true);
document.addEventListener('contextmenu', e => { if (e.target.closest('.key, .keys, .deck')) e.preventDefault(); });
/* Hardware-Tastatur (Desktop) */
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if ($('#layer .sheet, #layer .dlg')) { closeLayer(); e.preventDefault(); }
    else if (route === 'game' && G && G.ui.big) { ACT['g.big'](); e.preventDefault(); }
    else if (route === 'game' && G && G.ui.ask) { cancelAsk(); e.preventDefault(); }   // wie „Zurück“
    return;
  }
  if (route !== 'game' || !G || $('#layer .dlg, #layer .sheet')) return;
  if (e.target.closest('input, textarea, select')) return;
  if (G.ui.ask) {
    // Inline-Doppel-Abfrage: Ziffer beantwortet, Backspace = Zurück
    if (/^\d$/.test(e.key)) { askAnswer(G.ui.ask.cds && G.ui.ask.cd == null ? 'cd' : 'dd', +e.key); e.preventDefault(); }
    else if (e.key === 'Backspace') { cancelAsk(); e.preventDefault(); }
    return;
  }
  if (isParty()) { pKey(e); return; }
  if (isMatch() && (G.ui.hold || G.cfg.players[G.st.cur].k === 'bot')) return;
  const a = active(G.st, G.cfg);
  soloKey(e, inputOf(a.c, a.st));
});
/* Tasten je Eingabe-Art – auch für die Solo-Spiele gegeneinander (Phase G) */
function soloKey(e, kind) {
  if (kind === 'visit') {
    if (/^\d$/.test(e.key)) { ACT['g.digit'](e.key); e.preventDefault(); }
    else if (e.key === 'Enter') { ACT['g.ok'](); e.preventDefault(); }
    else if (e.key === 'Backspace') { undo(); e.preventDefault(); }
  } else if (kind === 'dart' || kind === 'quiz') {
    if (/^[sdt]$/i.test(e.key)) { ACT['g.mult'](e.key.toUpperCase()); e.preventDefault(); }
    else if (e.key === 'Backspace') { undo(); e.preventDefault(); }
    else if (e.key === 'Enter' && kind === 'quiz') { G.ui.fb ? quizNext() : quizCheck(); e.preventDefault(); }
  } else if (kind === 'hit_miss') {
    if (e.key === '0' || e.key === 'ArrowLeft') dispatch({ k: 'hit', v: 'MISS' });
    else if (e.key === '1' || e.key === 'ArrowRight' || e.key === 'Enter') dispatch({ k: 'hit', v: 'HIT' });
    else if (e.key === 'Backspace') undo();
  } else if (kind === 'hpr' && /^[0-3]$/.test(e.key)) dispatch({ k: 'hpr', h: +e.key });
  else if (e.key === 'Backspace') undo();
}
let resizeT = null;
window.addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => { if (route === 'path' || route === 'stats') { const v = $('#view'), y = v.scrollTop; render(); v.scrollTop = y; } else if (route === 'game') fitVlist(); }, 250); });
if (window.matchMedia) matchMedia('(prefers-color-scheme: light)').addEventListener?.('change', () => { if (route === 'stats') render(); });

/* =========================================================
   START
   ========================================================= */
function start(hotData) {
  /*<pwa>*/bkStart();/*</pwa>*/   // vor dem ersten Zeichnen; angeglichen wird erst am Ende von start()
  if (!probeStorage()) setStoreState('none');
  const snap = (hotData && hotData.game) || (() => { try { return JSON.parse(localStorage.getItem(GAME_KEY) || 'null'); } catch (e) { return null; } })();
  loadProfiles();
  // Laufendes Spiel gehört zu einem Profil: dieses Profil zuerst aktivieren
  // (ohne pid = Hauptprofil, auch wenn ein anderer Tab inzwischen ein anderes Profil gewählt hat; gelöschtes Profil → Spiel nicht in fremdes Profil übernehmen)
  let snapOk = true;
  if (isObj(snap) && isObj(snap.cfg)) {
    const gp = typeof snap.pid === 'string' ? snap.pid : 'main';
    if (!profById(gp)) { snapOk = false; restoreFailed = true; }
    else if (gp !== PROF.cur) { PROF.cur = gp; PKEY = profKey(gp); saveProfiles(); }
  }
  loadLocal();
  if (!S.profile.ob && noIntro()) S.profile.ob = 1;
  applyTheme();
  let restored = false;
  if (!S.profile.ob) route = 'welcome';
  if (snap && snapOk && restoreGame(snap)) {
    restored = true;
    route = 'game';
  }
  if (restored) {
    try { renderView(); routeChanged(); } catch (e) {
      // Defekter Spielstand darf die App nicht blockieren
      logError(e && e.message, e && e.stack);
      G = null; clearGame(); restored = false; restoreFailed = true; route = 'home'; render();
    }
  } else render();
  if (restored) {
    if (isDone(G.st, G.cfg) && G.cfg.type !== 'quiz') finishGame(false);
    else toast(t('g.resumed'));
  } else if (snap && restoreFailed) {
    clearGame();
    toast(t('game.restoreFail'));
  }
  window.claude?.hot?.snapshot?.(() => (G ? { game: gameSnap() } : {}));
  initCloud();
  initDictation();
  initDownloads();
  recInit();
  startShortcut();
  /*<pwa>*/lgStart(); acStart();/*</pwa>*/
}
/*<native>*/if (NV) nvBoot(); else /*</native>*/if (window.claude?.hot?.ready) window.claude.hot.ready(start);
else start(window.claude?.hot?.data ?? {});

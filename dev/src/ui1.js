/* =========================================================
   ROUTING & GRUNDGERÜST
   ========================================================= */
let route = 'home';
let G = null;        // laufendes Spiel
let RES = null;      // letztes Ergebnis
let statsPeriod = '30';
let trainFilter = 'all';
let showAvgTable = false;
const ORIG_THEME = document.documentElement.getAttribute('data-theme');

function applyTheme() {
  const t = S.profile.settings.theme, root = document.documentElement;
  if (t === 'light' || t === 'dark') root.setAttribute('data-theme', t);
  else if (ORIG_THEME) root.setAttribute('data-theme', ORIG_THEME);
  else root.removeAttribute('data-theme');
  if (S.profile.settings.cb) root.setAttribute('data-cb', '1'); else root.removeAttribute('data-cb');   // Farbenblind-Modus (UX-16)
  syncThemeColor();
}
function isLight() {
  const t = document.documentElement.getAttribute('data-theme');
  if (t === 'light') return true;
  if (t === 'dark') return false;
  return window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches;
}
function go(r, opts = {}) {
  closeLayer();
  route = r;
  const v = $('#view');
  if (!opts.keepScroll) v.scrollTop = 0;
  render();
  v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter');
}
function render() {
  try { renderView(); }
  catch (e) {
    // Fehler beim Zeichnen: protokollieren, auf die Startseite ausweichen und eine Karte zeigen (T9)
    logError(e && e.message, e && e.stack);
    if (route !== 'home') { route = 'home'; try { renderView(); } catch (e2) { /* Startseite selbst defekt */ } }
    showErrorCard(true);
  }
  routeChanged();
}
/* Route für die PWA-Hülle (Update-Toast nicht im Spiel, T11) und Wake Lock (T3) */
function routeChanged() {
  if (document.body.getAttribute('data-route') !== route) {
    document.body.setAttribute('data-route', route);
    try { window.dispatchEvent(new CustomEvent('oche:route', { detail: route })); } catch (e) { /* alte Browser */ }
  }
  wakeSync();
}
function renderView() {
  const v = $('#view'), nav = $('#nav');
  const focus = route === 'game' || route === 'result';
  nav.hidden = focus;
  v.className = route === 'game' ? 'play' : '';
  let html = '';
  switch (route) {
    case 'home': html = viewHome(); break;
    case 'path': html = viewPath(); break;
    case 'train': html = viewTrain(); break;
    case 'stats': html = viewStats(); break;
    case 'settings': html = viewSettings(); break;
    case 'mpsetup': html = viewMpSetup(); break;
    case 'game': html = G ? viewGame() : viewHome(); break;
    case 'result': html = RES ? viewResult() : viewHome(); break;
  }
  v.innerHTML = html;
  $('#app').classList.toggle('playing', route === 'game');
  if (route === 'game') {
    // Anzeige und Eingabe-Deck trennen: im Quer-/Tablet-Layout stehen sie nebeneinander (B1)
    const d = v.querySelector(':scope > .deck');
    const m = document.createElement('div'); m.className = 'play-main';
    [...v.childNodes].forEach(n => n !== d && m.appendChild(n)); v.insertBefore(m, d);
  }
  $$('#nav button').forEach(b => b.dataset.arg === (route === 'mpsetup' ? 'train' : route) ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  const after = AFTER[route];
  if (after) after();
}
const AFTER = {};

/* =========================================================
   LAYER: TOAST, SHEET, DIALOG
   ========================================================= */
let toastTimer = null;
function toast(msg, action, ms) {
  const layer = $('#layer');
  $$('.toast', layer).forEach(t => t.remove());
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status');
  const deck = $('.deck'), bar = route === 'game' ? $('#view .topbar') : null;
  if (bar) {
    // Im Spiel oben unter der Kopfzeile: verdeckt weder Eingabe-Deck noch Anzeige des Rests
    t.classList.add('top');
    const br = bar.getBoundingClientRect(), mt = !!$('#view .pstrip');
    // Match: Karten mit antippbarem Rest direkt unter der Kopfzeile → Toast in die Kopfzeile, zwischen die Knöpfe
    t.style.setProperty('--toast-t', Math.round(mt ? br.top + 6 : br.bottom + 6) + 'px');
    t.style.left = Math.round(br.left + br.width / 2) + 'px';             // Quer/Tablet: über der Anzeige-Spalte, nicht über dem Deck
    t.style.maxWidth = Math.round(Math.min(440, br.width - (mt ? 140 : 24))) + 'px';
  } else {
    const b = deck ? deck.getBoundingClientRect().height + 12 : ($('#nav').hidden ? 24 : 96);
    t.style.setProperty('--toast-b', Math.round(b) + 'px');
  }
  t.innerHTML = `<span>${msg}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ''}`;
  if (action) t.querySelector('button').addEventListener('click', () => { t.remove(); action.fn(); });
  layer.appendChild(t);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.remove(), ms || (action ? 4000 : 2500));
}
let lastFocus = null;   // Fokus vor dem Öffnen eines Dialogs/Sheets – wird beim Schließen zurückgegeben (T20)
function closeLayer() {
  const had = $$('#layer > .sheet, #layer > .dlg').length > 0;
  $$('#layer > :not(.toast):not(.moment)').forEach(e => e.remove());
  if (dlgResolve) { const r = dlgResolve; dlgResolve = null; r(null); }
  const lf = lastFocus; lastFocus = null;
  if (had && lf && document.contains(lf)) { try { lf.focus({ preventScroll: true }); } catch (e) { /* egal */ } }
}
/* Fokus-Trap: Tab/Shift+Tab bleiben im offenen Dialog bzw. Sheet (T20) */
document.addEventListener('keydown', e => {
  if (e.key !== 'Tab') return;
  const box = $('#layer .dlg') || $('#layer .sheet');
  if (!box) return;
  const f = $$('button:not(:disabled), input:not(:disabled), select, textarea, [tabindex]:not([tabindex="-1"])', box).filter(x => x.offsetParent !== null);
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (!box.contains(document.activeElement)) { first.focus(); e.preventDefault(); }
  else if (e.shiftKey && document.activeElement === first) { last.focus(); e.preventDefault(); }
  else if (!e.shiftKey && document.activeElement === last) { first.focus(); e.preventDefault(); }
});
function openSheet(html, label = 'Details') {
  const lf = document.activeElement;
  closeLayer();
  lastFocus = lf && lf !== document.body && !lf.closest('#layer') ? lf : null;
  const layer = $('#layer');
  const scrim = document.createElement('div');
  scrim.className = 'scrim'; scrim.dataset.act = 'closeSheet';
  const sh = document.createElement('div');
  sh.className = 'sheet'; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); sh.setAttribute('aria-label', label);
  sh.innerHTML = `<div class="grip-zone"><div class="grip"></div></div><div class="sheet-body">${html}</div>`;
  layer.append(scrim, sh);
  // Swipe nach unten schließt
  let y0 = null, dy = 0;
  const gz = sh.querySelector('.grip-zone');
  gz.addEventListener('pointerdown', e => { y0 = e.clientY; dy = 0; gz.setPointerCapture(e.pointerId); });
  gz.addEventListener('pointermove', e => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); sh.style.transform = `translate(-50%, ${dy}px)`; });
  const end = () => { if (y0 == null) return; y0 = null; if (dy > 80) closeLayer(); else sh.style.transform = ''; };
  gz.addEventListener('pointerup', end); gz.addEventListener('pointercancel', end);
  setTimeout(() => { const f = sh.querySelector('button.primary') || sh.querySelector('button'); f && f.focus({ preventScroll: true }); }, 50);
  return sh;
}
function sheetBody(html) { const b = $('#layer .sheet-body'); if (b) b.innerHTML = html; }
let dlgResolve = null;
/* Eigener In-Page-Dialog (statt confirm) */
function ask({ title, text = '', html = '', buttons = [], opts = null, cols = 2 }) {
  const lf = document.activeElement;
  closeLayer();
  lastFocus = lf && lf !== document.body && !lf.closest('#layer') ? lf : null;
  return new Promise(resolve => {
    dlgResolve = resolve;
    const layer = $('#layer');
    const scrim = document.createElement('div');
    scrim.className = 'scrim';
    scrim.addEventListener('click', () => done(null));
    const d = document.createElement('div');
    d.className = 'dlg'; d.setAttribute('role', 'alertdialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', title);
    d.innerHTML = `<h2>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ''}${html}
      ${opts ? `<div class="opts" style="--n:${cols}">${opts.map((o, i) => `<button class="key" data-i="o${i}" ${o.disabled ? 'disabled' : ''}>${esc(o.label)}</button>`).join('')}</div>` : ''}
      <div class="acts">${buttons.map((b, i) => `<button class="btn ${b.kind || 'secondary'}" data-i="b${i}">${esc(b.label)}</button>`).join('')}</div>`;
    d.addEventListener('click', e => {
      const b = e.target.closest('[data-i]'); if (!b) return;
      const id = b.dataset.i;
      done(id[0] === 'o' ? opts[+id.slice(1)].value : buttons[+id.slice(1)].value);
    });
    function done(v) {
      if (dlgResolve !== resolve) return;
      dlgResolve = null; scrim.remove(); d.remove(); resolve(v);
    }
    layer.append(scrim, d);
    setTimeout(() => { const f = d.querySelector('.btn.primary') || d.querySelector('.opts .key:not(:disabled)') || d.querySelector('button'); f && f.focus({ preventScroll: true }); }, 30);
  });
}

/* =========================================================
   HOME
   ========================================================= */
function ringSvg(p) {
  const C = 2 * Math.PI * 8;
  return `<svg class="ring" viewBox="0 0 20 20" aria-hidden="true"><circle class="bgc" cx="10" cy="10" r="8"/><circle class="fg" cx="10" cy="10" r="8" stroke-dasharray="${C.toFixed(2)}" stroke-dashoffset="${(C * (1 - p)).toFixed(2)}"/></svg>`;
}
function dailyAvgSeries(days) {
  const dm = dayMap(), out = [], today = dayKey();
  for (let i = days - 1; i >= 0; i--) {
    const k = addDays(today, -i), sm = dm[k];
    if (sm && sm.pd > 0) out.push({ k, v: sm.p / sm.pd * 3, n: sm.pd });
  }
  return out;
}
function sparkline(pts) {
  if (pts.length < 2) return '';
  const W = 300, H = 64, min = Math.min(...pts.map(p => p.v)), max = Math.max(...pts.map(p => p.v));
  const rng = Math.max(1, max - min);
  const xy = pts.map((p, i) => [8 + i * (W - 16) / (pts.length - 1), 8 + (H - 16) * (1 - (p.v - min) / rng)]);
  const d = xy.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('');
  const l = xy[xy.length - 1];
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="var(--brass)" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>
    <div style="position:relative;height:0"><span style="position:absolute;right:${((W - l[0]) / W * 100).toFixed(1)}%;top:${-(H - l[1]) - 4}px;width:8px;height:8px;margin-right:-4px;border-radius:50%;background:var(--brass)"></span></div>`;
}
function viewHome() {
  const h = new Date().getHours();
  const greet = (h < 11 ? 'Guten Morgen' : h < 18 ? 'Guten Tag' : 'Guten Abend') + (S.profile.name ? ', ' + S.profile.name : '');
  const si = streakInfo(), ts = todaySm(), goal = S.profile.settings.dailyGoal;
  const prog = si.todayMet ? 1 : Math.min(1, (ts.d || 0) / goal);
  const n = currentLevel(), L = lvl(n), allDone = passedCount() >= LEVELS.length;
  const ch = chapterOf(n);
  const boss = L.type === 'boss';
  const today = dayKey();
  const cur = periodSm(addDays(today, -29)), prev = periodSm(addDays(today, -59), addDays(today, -30));
  const a = avgOf(cur), pa = avgOf(prev);
  const delta = a != null && pa != null ? a - pa : null;
  const series = dailyAvgSeries(30);
  const showPlacement = !S.profile.placement && passedCount() === 0;
  const q = (mode, ic, name, last) => `<button data-act="setup" data-arg="${mode}">${icon(ic)}<b>${name}</b><small>${last ? 'zuletzt: ' + esc(last) : 'noch nicht gespielt'}</small></button>`;
  const tip = homeTip();
  return `
  <header class="topbar">
    <div class="title home-title"><span class="eyebrow">${esc(greet)}</span><h1>Oche</h1></div>
    <button class="icon-btn" data-act="nav" data-arg="settings" aria-label="Einstellungen">${icon('settings')}</button>
  </header>
  <div class="page">
    <div class="chip-row">
      <span class="stat-chip streak ${si.cur ? '' : 'cold'}" title="Streak">${icon('flame')}${si.cur} ${si.cur === 1 ? 'Tag' : 'Tage'}</span>
      <span class="stat-chip stars">${icon('star')}<span class="num" style="font-size:17px">${totalStars()}/${LEVELS.length * 3}</span></span>
      <span class="stat-chip ${si.todayMet ? 'done' : ''}" title="Tagesziel">${ringSvg(prog)}Heute ${si.todayMet ? icon('check') : `<span class="num" style="font-size:17px">${ts.d || 0}/${goal}</span>`}</span>
    </div>
    <section class="card hero-card">
      <div class="lvl-badge ${boss ? 'boss' : ''}">${boss ? icon('crown') : n}</div>
      <span class="eyebrow">${allDone ? 'Alle Level geschafft' : `Nächstes Level · Kapitel ${ch + 1}`}</span>
      <h2>${allDone ? 'Bühnenreif' : `${n} · ${esc(boss ? L.title : TYPE_NAMES[L.type])}`}</h2>
      <p>${allDone ? 'Hol dir die fehlenden Sterne oder spiel freies Training.' : esc(L.desc)}</p>
      <button class="btn primary" data-act="openLevel" data-arg="${n}">${icon('play')}${passedCount() ? 'Weiter spielen' : 'Los geht\u2019s'}</button>
    </section>
    ${installCard()}${backupCard()}
    ${showPlacement ? `<section class="card tip-card">${icon('scale')}<div><p><b style="color:var(--chalk)">Schon erfahren?</b> Ein kurzer Einstufungstest (1 Leg 501 + 10 Darts auf D16) zeigt, ab welchem Level du einsteigen kannst.</p><button class="link-btn" data-act="setup" data-arg="placement">Einstufung starten ${icon('chev')}</button></div></section>` : ''}
    <section class="card">
      <span class="eyebrow">3-Dart-Schnitt · 30 Tage</span>
      ${a != null ? `<div class="trend-row"><span class="big num">${fmt(a)}</span>${delta != null ? `<span class="pill ${delta >= 0 ? 'up' : 'down'}">${icon(delta >= 0 ? 'up' : 'down')}${delta >= 0 ? '+' : '−'}${fmt(Math.abs(delta))} ggü. Vormonat</span>` : ''}</div>${sparkline(series)}`
        : `<p class="empty-note">Noch keine Aufnahmen. Sobald du Scoring-Level oder 501 spielst, siehst du hier deinen Schnitt.</p>`}
    </section>
    <div class="section-h"><h2>Schnellstart</h2></div>
    <div class="quick">
      ${q('x01', 'target', '501', S.lastTrain.x01)}
      ${q('doubles', 'ring', 'Doppel-Training', S.lastTrain.atc || S.lastTrain.drill)}
      ${q('checkout', 'bolt', 'Checkout-Trainer', S.lastTrain.ladder || S.lastTrain.random)}
      ${q('score100', 'chart', 'Scoring-Drill', S.lastTrain.score100)}
      ${q('mp', 'users', 'Multiplayer', S.lastTrain.mp)}
      ${q('bot', 'cpu', 'Gegen Bot', S.lastTrain.bot)}
    </div>
    <section class="card tip-card">${icon('info')}<p>${esc(tip)}</p></section>
  </div>`;
}

/* =========================================================
   LEVEL-PFAD
   ========================================================= */
const STEP = 104;
function nodeX(n, W) { const amp = Math.min(88, W / 2 - 64); return W / 2 + Math.sin(n * 1.05 + 0.4) * amp; }
function viewPath() {
  const W = Math.min(480, $('#app').clientWidth || 390);
  const cur = currentLevel();
  const a = avgOf(periodSm(addDays(dayKey(), -29)));
  const si = streakInfo();
  let html = `
  <header class="topbar"><div class="title"><span class="eyebrow">Dein Weg</span><h1>Level-Pfad</h1></div></header>
  <div class="path-head">
    <span class="stat-chip streak ${si.cur ? '' : 'cold'}">${icon('flame')}${si.cur} ${si.cur === 1 ? 'Tag' : 'Tage'}</span>
    <span class="stat-chip stars">${icon('star')}<span class="num" style="font-size:17px">${totalStars()} / ${LEVELS.length * 3}</span></span>
    <span class="stat-chip">${icon('target', 'faint')}Ø&nbsp;<span class="num" style="font-size:17px">${a != null ? fmt(a) : '–'}</span></span>
  </div>`;
  for (let c = 0; c < 6; c++) {
    const from = c * 50 + 1, to = from + 49;
    let passed = 0;
    for (let n = from; n <= to; n++) if (isPassed(n)) passed++;
    const H = 50 * STEP + 40;
    const pos = [];
    for (let i = 0; i < 50; i++) { const n = from + i; pos.push({ n, x: nodeX(n, W), y: 60 + i * STEP }); }
    const seg = (p, q) => `M${p.x.toFixed(1)} ${p.y} C${p.x.toFixed(1)} ${p.y + STEP * .55} ${q.x.toFixed(1)} ${q.y - STEP * .55} ${q.x.toFixed(1)} ${q.y}`;
    let trail = '';
    for (let i = 0; i < 49; i++) trail += `<path class="${isPassed(pos[i].n) ? 'done' : 'todo'}" d="${seg(pos[i], pos[i + 1])}"/>`;
    let nodes = '';
    for (const p of pos) nodes += nodeHtml(p, cur, W);
    html += `<section class="chap-wrap">
      <div class="chapter" style="--p:${(passed / 50 * 100).toFixed(0)}%">
        <span class="ch-no num">${String(c + 1).padStart(2, '0')}</span>
        <div><h2>${CHAPTERS[c].name}</h2><p>${CHAPTERS[c].sub}</p></div>
        <div class="ch-meta"><b class="num">${passed}/50</b>Level</div>
      </div>
      <div class="path" style="height:${H}px"><svg class="trail" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${trail}</svg>${nodes}</div>
    </section>`;
  }
  html += `<p class="path-end">Level 300 ist das Ende des Pfads – danach zählen nur noch Sterne und Rekorde.</p>`;
  return html;
}
function nodeHtml(p, cur, W) {
  const n = p.n, L = lvl(n), boss = L.type === 'boss', big = n % 50 === 0;
  const state = n === cur && !isPassed(n) ? 'current' : isPassed(n) ? 'passed' : 'locked';
  const st = (lp(n) || {}).stars || 0;
  const cls = `node ${state}${boss ? ' boss' : ''}${big ? ' big' : ''}${p.x > W / 2 ? ' cta-left' : ''}`;
  const stars = `<div class="stars">${starSvg(st >= 1)}${starSvg(st >= 2)}${starSvg(st >= 3)}</div>`;
  const label = `Level ${n}: ${L.title}${state === 'locked' ? ' (gesperrt)' : state === 'passed' ? ` (${st} Sterne)` : ' (aktuell)'}`;
  let inner;
  if (boss) {
    inner = `${state === 'current' ? '<span class="spot"></span><span class="cta">Starten</span>' : ''}<div class="disc"><div class="boss-inner">${icon(state === 'locked' ? 'lock' : 'crown')}<span>${n}</span></div></div>${state === 'passed' ? stars : `<span class="tag">${big ? 'Kapitel-Boss' : 'Boss'}</span>`}`;
  } else if (state === 'locked') inner = `<div class="disc">${icon('lock')}</div><span class="lvl">${n}</span>`;
  else if (state === 'current') inner = `<span class="spot"></span><span class="cta">Starten</span><div class="disc">${n}</div>`;
  else inner = `<div class="disc">${n}</div>${stars}`;
  return `<div class="${cls}" id="node-${n}" style="left:${p.x.toFixed(1)}px;top:${p.y}px">${inner}<button class="hit" data-act="${state === 'locked' ? 'lockedLevel' : 'openLevel'}" data-arg="${n}" aria-label="${esc(label)}"></button></div>`;
}
AFTER.path = () => {
  const el = $('#node-' + currentLevel());
  if (el) {
    const v = $('#view');
    const top = el.getBoundingClientRect().top - v.getBoundingClientRect().top + v.scrollTop;
    v.scrollTop = Math.max(0, top - v.clientHeight / 2);
  }
};

/* =========================================================
   LEVEL-SHEET
   ========================================================= */
const METRIC_UNIT = { sum: 'Punkte', marks: 'Marks', hits: 'Treffer', progress: 'Doppel', longestRun: '× in Folge', countAtLeast: 'Aufnahmen',
  checkouts: 'gecheckt', darts: 'Darts', roundsSurvived: 'Runden', endScore: 'Punkte', allStages: 'Sterne' };
function metricLabel(pass, v) {
  if (v == null) return '–';
  if (pass.metric === 'allStages') return `${v} ★`;
  if (pass.metric === 'longestRun') return `${v}× in Folge`;
  return `${v} ${METRIC_UNIT[pass.metric] || ''}`;
}
function critText(pass, i) {
  const s = pass.stars[i];
  if (pass.metric === 'allStages') return `Schwächste Stufe mit ${s} Stern${s > 1 ? 'en' : ''}`;
  if (pass.op === '<=') return `Fertig in max. ${s} Darts`;
  if (pass.metric === 'longestRun') return `${s}× in Folge`;
  return `mind. ${s} ${METRIC_UNIT[pass.metric] || ''}`;
}
function levelTip(n) {
  const L = lvl(n), p = lp(n) || {};
  if ((p.fs || 0) >= 5 && L.type === 'checkout') {
    return 'Hängst du hier fest? Die Standard-Wege: ' + L.params.starts.map(s => `${s} → ${CHECKOUTS[s] || '–'}`).join(', ') + '.';
  }
  if ((p.fs || 0) >= 5) return 'Hängst du hier fest? ' + TYPE_TIPS[L.type];
  return TYPE_TIPS[L.type];
}
function levelSheetHtml(n) {
  const L = lvl(n), p = lp(n) || {}, boss = L.type === 'boss', ch = chapterOf(n);
  const stars = p.stars || 0;
  const stagesHtml = boss ? `<ol class="crit" style="margin-bottom:12px">${L.params.stages.map((s, i) => `<li>${icon(s.type === 'leg' ? 'target' : s.type === 'checkout' ? 'bolt' : 'chart')}<span>Stufe ${i + 1}: ${esc(s.title)}</span></li>`).join('')}</ol>` : '';
  return `
    <span class="eyebrow ${boss ? 'boss' : ''}">${boss ? 'Boss-Level · ' : ''}Level ${n} · Kapitel ${ch + 1}</span>
    <h2>${esc(L.title)}</h2>
    <div class="task-box">${icon('target')}<p>${esc(L.desc)}</p></div>
    ${stagesHtml}
    <div class="info3">
      <div><b class="num">${esc(p.best != null ? metricLabel(L.pass, p.best) : '–')}</b><span class="eyebrow">Bestwert</span></div>
      <div><b class="num">${p.attempts || 0}</b><span class="eyebrow">Versuche</span></div>
      <div><b class="num">${stars}/3</b><span class="eyebrow">Sterne</span></div>
    </div>
    <ul class="crit">${[0, 1, 2].map(i => `<li class="${stars > i ? 'got' : ''}"><span class="st">${starSvg(true)}${starSvg(i >= 1)}${starSvg(i >= 2)}</span>${esc(critText(L.pass, i))}${i === 0 ? ' · bestanden' : ''}</li>`).join('')}</ul>
    <div class="tip-card" style="margin-bottom:16px">${icon('info')}<p>${esc(levelTip(n))}</p></div>
    <div class="stack">
      <button class="btn primary" data-act="startLevel" data-arg="${n}">${icon('play')}${p.passed ? 'Nochmal spielen' : 'Starten'}</button>
      <button class="btn ghost" data-act="closeSheet">Schließen</button>
    </div>`;
}
function openLevel(n) {
  n = +n;
  if (!isUnlocked(n)) return;
  openSheet(levelSheetHtml(n), 'Level ' + n);
}

/* =========================================================
   TRAINING-HUB & SETUP
   ========================================================= */
const TRAIN = [
  { id: 'mp', cat: 'match', name: 'Multiplayer', desc: '2–8 Spieler an einem Handy, auch mit Bots', icon: 'users', best: () => '' },
  { id: 'bot', cat: 'match', name: 'Gegen Bot', desc: 'Stärke Ø 20–110 oder auf deinem Level', icon: 'cpu', best: () => botBest() },
  { id: 'x01', cat: 'scoring', name: '501-Training', desc: 'Double-Out, mit Checkout-Hilfe', icon: 'target', best: () => recVal('best501Avg', v => fmt(v), 'Bester Ø') },
  { id: 'doubles', cat: 'finish', name: 'Doppel-Training', desc: 'Alle Doppel D1–D20 + Bull', icon: 'ring', best: () => recVal('atcDarts', v => v + ' D', 'Bestzeit') },
  { id: 'bobs', cat: 'finish', name: "Bob's 27", desc: 'Start 27 Punkte, Doppel 1 bis Bull', icon: 'trophy', best: () => recVal('bobs27', v => fmtI(v), 'Highscore') },
  { id: 'checkout', cat: 'finish', name: 'Checkout-Trainer', desc: '121-Leiter oder zufällige Reste', icon: 'bolt', best: () => recVal('ladder121', v => fmtI(v), '121-Leiter') },
  { id: 'score100', cat: 'scoring', name: 'Scoring-Drill', desc: 'Aufnahmen auf die 20 oder 19', icon: 'chart', best: () => recVal('score100_20', v => fmt(v), 'Bester Ø') },
  { id: 'quiz', cat: 'finish', name: 'Checkout-Quiz', desc: 'Wege kennen ohne Werfen', icon: 'brain', best: () => recVal('quiz', v => v + '/10', 'Bestwert') },
  { id: 'warmup', cat: 'scoring', name: 'Aufwärmen', desc: '5 Minuten: 20, 19, Doppel, Bull', icon: 'flame', best: () => '' },
  { id: 'placement', cat: 'scoring', name: 'Einstufungstest', desc: 'Ein Leg 501 + 10 Darts auf D16', icon: 'scale', best: () => S.profile.placement ? `<span>Lvl ${S.profile.placement.start}</span><em>Empfehlung</em>` : '' }
];
function botBest() {
  let w = 0, l = 0;
  for (const k in S.vs.bots) { w += S.vs.bots[k].w; l += S.vs.bots[k].l; }
  return w + l ? `<span>${w}:${l}</span><em>Bilanz</em>` : '';
}
function recVal(key, f, lbl) { const r = S.records[key]; return r ? `<span>${esc(f(r.v))}</span><em>${lbl}</em>` : ''; }
function viewTrain() {
  const list = TRAIN.filter(t => trainFilter === 'all' || t.cat === trainFilter || (trainFilter === 'scoring' && t.cat === 'match'));
  return `
  <header class="topbar"><div class="title"><span class="eyebrow">Freies Spiel ohne Level-Druck</span><h1>Training</h1></div></header>
  <div class="page">
    <div class="seg three" role="group" aria-label="Filter">
      ${[['all', 'Alle'], ['scoring', 'Scoring'], ['finish', 'Finishing']].map(([k, l]) => `<button aria-pressed="${trainFilter === k}" data-act="trainFilter" data-arg="${k}">${l}</button>`).join('')}
    </div>
    <div class="train-list">
      ${list.map(t => `<button class="train-item" data-act="setup" data-arg="${t.id}">
        <span class="ti-icon">${icon(t.icon)}</span>
        <span class="ti-body"><b>${t.name}</b><small>${t.desc}</small></span>
        <span class="ti-best"><span style="display:block">${t.best()}</span>${icon('chev')}</span>
      </button>`).join('')}
    </div>
  </div>`;
}
let SETUP = null;
function weakestDouble() {
  const sm = periodSm(null);
  let worst = null;
  for (const t in sm.dbl) { const [a, h] = sm.dbl[t]; if (a >= 10 && (!worst || h / a < worst.r)) worst = { t, r: h / a }; }
  return worst ? worst.t : 'D16';
}
function openSetup(id) {
  if (id === 'mp' || id === 'bot') { openMatchSetup(id); return; }
  const defaults = {
    x01: { start: 501, input: S.profile.settings.defaultInput },
    doubles: { mode: 'atc', target: weakestDouble(), darts: 30 },
    bobs: {}, checkout: { mode: 'ladder', range: '61-100' }, score100: { target: '20', visits: 33 },
    quiz: { range: '2-170' }, warmup: {}, placement: {}
  };
  SETUP = { id, ...defaults[id] };
  openSheet(setupHtml(), 'Training einrichten');
}
function segOpt(key, options) {
  return `<div class="seg ${options.length === 3 ? 'three' : options.length === 4 ? 'four' : ''} big" role="group">${options.map(([v, l]) => `<button aria-pressed="${String(SETUP[key]) === String(v)}" data-act="setOpt" data-arg="${key}=${v}">${l}</button>`).join('')}</div>`;
}
function setupHtml() {
  const s = SETUP;
  let title = '', desc = '', fields = '';
  switch (s.id) {
    case 'x01':
      title = '501-Training'; desc = 'Double-Out. Bei Rest ≤ 170 zeigt die App den Standard-Weg. War in einer Aufnahme ein Doppel möglich, fragt die App, wie viele Darts wirklich aufs Doppel gingen – so stimmt die Doppelquote.';
      fields = `<div class="field"><span class="eyebrow">Startwert</span>${segOpt('start', [[501, '501'], [301, '301']])}</div>
        <div class="field"><span class="eyebrow">Eingabe</span>${segOpt('input', [['visit', 'Summe'], ['dart', 'Dart für Dart']])}</div>`;
      break;
    case 'doubles':
      title = 'Doppel-Training'; desc = s.mode === 'atc' ? 'D1 bis D20 und Bull der Reihe nach. Treffer → nächstes Doppel. Gewertet werden die benötigten Darts.' : 'Ein Doppel, feste Anzahl Darts. Gewertet wird die Trefferquote. Vorausgewählt ist dein schwächstes Doppel.';
      fields = `<div class="field"><span class="eyebrow">Modus</span>${segOpt('mode', [['atc', 'Doppel-Runde'], ['drill', 'Ein Doppel']])}</div>
        ${s.mode === 'drill' ? `<div class="field"><span class="eyebrow">Doppel</span><div class="dbl-grid">${ALL_DOUBLES.map(d => `<button aria-pressed="${s.target === d}" data-act="setOpt" data-arg="target=${d}">${d === 'BULL' ? 'Bull' : d.slice(1)}</button>`).join('')}</div></div>
        <div class="field"><span class="eyebrow">Darts</span>${segOpt('darts', [[15, '15'], [30, '30'], [60, '60']])}</div>` : ''}`;
      break;
    case 'bobs':
      title = "Bob's 27"; desc = 'Start mit 27 Punkten. Pro Doppel (D1 bis Bull) 3 Darts: jeder Treffer gibt den Doppelwert, kein Treffer zieht ihn ab. Bei 0 oder weniger ist Schluss.';
      break;
    case 'checkout':
      title = 'Checkout-Trainer'; desc = s.mode === 'ladder' ? '121-Leiter: 9 Darts pro Ziel. Gecheckt → Ziel +1, nicht gecheckt → Ziel −1 (mind. 121). 10 Runden.' : '10 zufällige Reste aus dem Bereich, je 6 Darts. Bust setzt die Aufnahme zurück.';
      fields = `<div class="field"><span class="eyebrow">Modus</span>${segOpt('mode', [['ladder', '121-Leiter'], ['random', 'Zufällige Reste']])}</div>
        ${s.mode === 'random' ? `<div class="field"><span class="eyebrow">Bereich</span>${segOpt('range', [['2-40', '2–40'], ['41-80', '41–80'], ['61-100', '61–100'], ['101-170', '101–170']])}</div>` : ''}`;
      break;
    case 'score100':
      title = 'Scoring-Drill'; desc = 'Nur Scoring: alle Darts auf ein Feld. Ergebnis ist dein 3-Dart-Schnitt, dazu Ausrutscher (< 26) und 60+/100+.';
      fields = `<div class="field"><span class="eyebrow">Ziel</span>${segOpt('target', [['20', 'Die 20'], ['19', 'Die 19']])}</div>
        <div class="field"><span class="eyebrow">Länge</span>${segOpt('visits', [[10, '10 Aufnahmen'], [33, '33 Aufnahmen (99 Darts)']])}</div>`;
      break;
    case 'quiz':
      title = 'Checkout-Quiz'; desc = '10 Zahlen. Tippe deinen Weg mit max. 3 Darts. Jeder gültige Weg zählt, der Standard-Weg gibt den Profi-Haken.';
      fields = `<div class="field"><span class="eyebrow">Bereich</span>${segOpt('range', [['2-60', '2–60'], ['61-110', '61–110'], ['111-170', '111–170'], ['2-170', 'Alle']])}</div>`;
      break;
    case 'warmup':
      title = 'Aufwärmen'; desc = '9 Darts auf die 20, 9 auf die 19, je 6 auf D16 und D20, 3 aufs Bull. Kein Bestehen – zählt fürs Tagesziel.';
      break;
    case 'placement':
      title = 'Einstufungstest'; desc = 'Ein Leg 501 ganz normal spielen, danach 10 Darts auf D16. Aus deinem Schnitt ergibt sich ein empfohlenes Startlevel. Der Pfad beginnt trotzdem bei 1 – du kannst danach Level überspringen.';
      break;
  }
  return `<span class="eyebrow">Training</span><h2>${title}</h2><p class="muted" style="margin-bottom:16px;font-size:15px">${desc}</p>${fields}
    <div class="stack"><button class="btn primary" data-act="setupGo">${icon('play')}Starten</button><button class="btn ghost" data-act="closeSheet">Abbrechen</button></div>`;
}
function setupGo() {
  const s = SETUP;
  let cfg = null;
  const rng = r => r.split('-').map(Number);
  switch (s.id) {
    case 'x01': cfg = freeCfg('x01', { start: +s.start }); S.profile.settings.defaultInput = s.input; break;
    case 'doubles': cfg = s.mode === 'atc' ? freeCfg('atc') : freeCfg('drill', { target: s.target, darts: +s.darts }); break;
    case 'bobs': cfg = freeCfg('bobs'); break;
    case 'checkout': cfg = s.mode === 'ladder' ? freeCfg('ladder') : freeCfg('random', { range: rng(s.range) }); break;
    case 'score100': cfg = freeCfg('score100', { target: s.target, visits: +s.visits }); break;
    case 'quiz': cfg = freeCfg('quiz', { range: rng(s.range) }); break;
    case 'warmup': cfg = freeCfg('warmup'); break;
    case 'placement': cfg = freeCfg('placement'); break;
  }
  if (cfg) startGame(cfg);
}

/* =========================================================
   EINSTELLUNGEN
   ========================================================= */
let exportOpen = false, importOpen = false;
function viewSettings() {
  const st = S.profile.settings, pl = S.profile.placement;
  const segS = (key, options) => `<div class="seg ${options.length === 3 ? 'three' : ''}" role="group">${options.map(([v, l]) => `<button aria-pressed="${String(st[key]) === String(v)}" data-act="setPref" data-arg="${key}=${v}">${l}</button>`).join('')}</div>`;
  const canSkip = pl && pl.start > 1 && !isPassed(pl.start - 1);
  return `
  <header class="topbar">
    <button class="icon-btn" data-act="nav" data-arg="home" aria-label="Zurück">${icon('back')}</button>
    <div class="title"><span class="eyebrow">Profil</span><h1>Einstellungen</h1></div>
  </header>
  <div class="page">
    <section class="card">
      <label class="eyebrow" for="nameIn">Name (optional)</label>
      <input id="nameIn" type="text" maxlength="30" autocomplete="nickname" value="${esc(S.profile.name)}" placeholder="Wie soll dich die App nennen?">
      <div class="set-row" style="margin-top:8px"><span>Rang</span><b class="num" style="font-size:20px">${rank(S.profile.xp)} · ${fmtI(S.profile.xp)} XP</b></div>
      <div class="set-row"><span>Speicher</span>${syncBadge()}</div>
      ${IS_ARTIFACT ? '' : `<div class="set-row"><span>${esc(t('about.storage'))}</span><span class="store-info" id="storeInfo">…</span></div>`}
    </section>
    <section class="card set-card">
      <span class="eyebrow">${esc(t('set.game'))}</span>
      <div class="set-row"><span>${esc(t('set.input'))}</span>${segS('defaultInput', [['visit', 'Summe'], ['dart', 'Dart']])}</div>
      <div class="set-row"><span>${esc(t('set.autoDart'))}<small class="set-sub">${esc(t('set.autoDart.sub'))}</small></span>${segS('autoDart', [[true, t('set.on')], [false, t('set.off')]])}</div>
      <div class="set-row col"><span>${esc(t('set.dbl'))}<small class="set-sub">${esc(t('set.dbl.sub.' + (st.dblMode || 'exact')))}</small></span>${segS('dblMode', [['exact', t('set.dbl.exact')], ['co', t('set.dbl.co')], ['off', t('set.dbl.off')]])}</div>
      <div class="set-row"><span>${esc(t('set.guests'))}<small class="set-sub">${esc(t('set.guests.sub'))}</small></span>${segS('askGuests', [[true, t('set.on')], [false, t('set.off')]])}</div>
      <div class="set-row"><span>Checkout-Hilfe</span>${segS('checkoutHint', [[true, 'An'], [false, 'Aus']])}</div>
      <div class="set-row"><span>Bull im Finish<small class="set-sub">„Vermeiden“ zeigt zuerst den Weg ohne Bull</small></span>${segS('bullFinish', [['normal', 'Normal'], ['avoid', 'Vermeiden']])}</div>
    </section>
    <section class="card set-card">
      <span class="eyebrow">${esc(t('set.sound'))}</span>
      ${hasTTS() ? `<div class="set-row col"><span>${esc(t('set.caller'))}<small class="set-sub">${esc(t('set.caller.sub'))}</small></span>${segS('caller', [['off', t('set.caller.off')], ['score', t('set.caller.score')], ['rest', t('set.caller.rest')]])}</div>
      ${st.caller !== 'off' ? `<div class="set-row"><span>${esc(t('set.callerLang'))}</span>${segS('callerLang', [['de', 'Deutsch'], ['en', 'English']])}</div>
      <div class="set-row voice-row"><label for="callerVoice">${esc(t('set.voice'))}</label><div class="voice-ctl">${voiceSelect(st)}<button class="btn secondary small" data-act="caller.test">${icon('play')}${esc(t('set.test'))}</button></div></div>` : ''}`
      : `<div class="set-row"><span>${esc(t('set.caller'))}<small class="set-sub">${esc(t('set.caller.na'))}</small></span></div>`}
      ${REC.on ? `<div class="set-row"><span>${esc(t('set.rec'))}<small class="set-sub">${esc(t('set.rec.sub', { n: REC.keys.size }))}</small></span><button class="btn secondary small" data-act="rec.open">${icon('mic')}${esc(t('rec.title'))}</button></div>` : ''}
      <div class="set-row"><span>${esc(t('set.moments'))}<small class="set-sub">${esc(t('set.moments.sub'))}</small></span>${segS('moments', [[true, t('set.on')], [false, t('set.off')]])}</div>
      <div class="set-row"><span>${esc(t('set.sfx'))}<small class="set-sub">${esc(t('set.sfx.sub'))}</small></span>${segS('sfx', [[true, t('set.on')], [false, t('set.off')]])}</div>
    </section>
    <section class="card set-card">
      <span class="eyebrow">${esc(t('set.look'))}</span>
      <div class="set-row"><span>Darstellung</span>${segS('theme', [['system', 'System'], ['light', 'Hell'], ['dark', 'Dunkel']])}</div>
      <div class="set-row"><span>${esc(t('set.cb'))}<small class="set-sub">${esc(t('set.cb.sub'))}</small></span>${segS('cb', [[true, t('set.on')], [false, t('set.off')]])}</div>
      <div class="set-row"><span>Tagesziel (Darts)</span>${segS('dailyGoal', [[100, '100'], [150, '150'], [250, '250']])}</div>
      <div class="set-row"><span>${esc(t('set.wake'))}<small class="set-sub">${esc(wakeSupported() ? t('set.wake.sub') : t('set.wake.na'))}</small></span>${segS('wake', [[true, t('set.on')], [false, t('set.off')]])}</div>
    </section>
    <section class="card">
      <span class="eyebrow">Einstufung</span>
      ${pl ? `<p class="muted" style="font-size:15px;margin-bottom:12px">Test vom ${fmtDate(pl.ts)}: Ø ${fmt(pl.avg)}, D16 ${pl.d16 != null ? fmt(pl.d16, 0) + ' %' : '–'} → empfohlen ab Level ${pl.start}.</p>` : `<p class="muted" style="font-size:15px;margin-bottom:12px">Noch kein Einstufungstest gemacht.</p>`}
      <div class="stack">
        ${canSkip ? `<button class="btn secondary small" data-act="skipTo" data-arg="${pl.start}">${icon('skip')}Level 1–${pl.start - 1} überspringen</button>` : ''}
        <button class="btn ghost" data-act="setup" data-arg="placement">${pl ? 'Test wiederholen' : 'Einstufungstest starten'}</button>
      </div>
    </section>
    <section class="card">
      <span class="eyebrow">${esc(t('data.title'))}</span>
      <div class="stack">
        <button class="btn secondary small" data-act="backupExport">${icon('copy')}${esc(t(IS_ARTIFACT && !DL ? 'data.copyBtn' : 'data.export'))}</button>
        <p class="faint bk-last">${esc(S.profile.lastBackupAt ? t('data.lastBackup', { date: fmtDate(S.profile.lastBackupAt) }) : t('data.noBackup'))}</p>
        <div class="btn-row">${IS_ARTIFACT ? '' : `<button class="btn secondary small" data-act="backupFile">${esc(t('data.import.file'))}</button>`}<button class="btn secondary small" data-act="importToggle" aria-pressed="${importOpen}">${esc(t('data.import.paste'))}</button></div>
        ${importOpen ? `<textarea id="importTa" aria-label="Daten zum Importieren" placeholder="Exportierten Text hier einfügen"></textarea><button class="btn primary small" data-act="doImport">${esc(t('data.importAsk.ok'))}</button>` : ''}
        <button class="btn ghost small" data-act="exportToggle" aria-pressed="${exportOpen}">${esc(t('data.copyText'))}</button>
        ${exportOpen ? `<textarea id="exportTa" readonly aria-label="Exportierte Daten">${esc(JSON.stringify(S))}</textarea><button class="btn primary small" data-act="copyExport">Kopieren</button>` : ''}
        <button class="btn danger small" data-act="resetData">${esc(t('data.reset'))}</button>
      </div>
    </section>
    <section class="card">
      <div class="stack">
        <button class="btn ghost small" data-act="about">${icon('info')}${esc(t('about.title'))}</button>
        ${errLog().length ? `<button class="btn ghost small" data-act="copyErrlog">${esc(t('err.copy'))}</button>` : ''}
      </div>
    </section>
    <p class="faint" style="font-size:13px;text-align:center">Oche · persönliches Dart-Training · ${LEVELS.length} Level · ${esc(APP_BUILD)}</p>
  </div>`;
}
/* Stimmen der gewählten Sprache (speechSynthesis.getVoices); leer → „Automatisch“ */
function voiceSelect(st) {
  let vs = [];
  try { vs = speechSynthesis.getVoices() || []; } catch (e) { vs = []; }
  const lang = st.callerLang === 'en' ? 'en' : 'de';
  vs = vs.filter(v => (v.lang || '').toLowerCase().startsWith(lang));
  return `<select id="callerVoice"><option value="">${esc(t('set.voice.auto'))}</option>${vs.map(v => `<option value="${esc(v.voiceURI)}" ${v.voiceURI === st.callerVoice ? 'selected' : ''}>${esc(v.name)} (${esc(v.lang)})</option>`).join('')}</select>`;
}
AFTER.settings = () => {
  fillStorageInfo();
  const vs = $('#callerVoice');
  if (vs) vs.addEventListener('change', () => { S.profile.settings.callerVoice = vs.value.slice(0, 200); commit(); });
  const n = $('#nameIn');
  if (n) n.addEventListener('change', () => { S.profile.name = n.value.trim().slice(0, 30); commit(); toast('Name gespeichert'); });
};
function skipTo(start) {
  start = +start;
  const now = Date.now();
  for (let n = 1; n < start; n++) if (!isPassed(n)) S.levels[n] = { ...(S.levels[n] || { stars: 0, best: null, attempts: 0, fs: 0 }), passed: true, skipped: true, passedAt: now };
  commit();
  toast(`Level 1–${start - 1} übersprungen. Sterne kannst du jederzeit nachholen.`);
}

/* =========================================================
   ROUTING & GRUNDGERÜST
   ========================================================= */
let route = 'home';
let playStep = 'pick';   // Phase I: „Spielen“ in zwei Schritten – 'pick' = Spielauswahl, 'setup' = Spieler und Regeln
let goT = -1e4;      // letzter Wechsel zu, in oder von „Spielen“ (Doppel-Tipp, siehe ui3.js)
let G = null;        // laufendes Spiel
let RES = null;      // letztes Ergebnis
let statsPeriod = '30';
let trainFilter = 'all';
let showAvgTable = false;
const ORIG_THEME = document.documentElement.getAttribute('data-theme');

/* Sprache aus der Einstellung setzen (auto = Gerätesprache). Zeichnet nicht neu; feste Texte aus body.html kommen hier nach. */
function applyLang() {
  const l = S.profile.settings.lang;
  setLang(l === 'de' || l === 'en' ? l : deviceLang());
  document.documentElement.lang = LANG;
  document.title = t('app.title');
  const nav = $('#nav');
  if (nav) {
    nav.setAttribute('aria-label', t('nav.main'));
    $$('[data-t]', nav).forEach(e => { e.textContent = t(e.dataset.t); });
  }
}
/* Neuer Stand (Profil, Zurücksetzen) behält die gewählte Sprache */
function keepLang(st, from = S) { const a = from.profile.settings, b = st.profile.settings; b.lang = a.lang; b.langTs = a.langTs; return st; }
/* Sprache wählen: wirkt sofort; laufendes Spiel (G), Entwürfe und Eingaben bleiben stehen */
function chooseLang(l) {
  if (!LANGS.includes(l)) return;
  const set = S.profile.settings;
  set.lang = l; set.langTs = Date.now();
  if (S.profile.ob) commit();   // im Onboarding speichert erst dessen Abschluss (sonst gälte der leere Stand als neuer als die Cloud)
  applyLang();
  if (dictOn) { try { DICT?.stop?.(); } catch (e) { /* egal */ } }
  if (!DICT) initDictation();   // Gerät kannte die bisherige Sprache evtl. nicht
  const v = $('#view'), y = v.scrollTop, inp = $$('input[id], textarea[id]:not([readonly])', v).map(e => [e.id, e.value]);
  render();
  for (const [id, val] of inp) { const e = document.getElementById(id); if (e && e.value !== val) e.value = val; }   // Angefangene Eingaben bleiben
  v.scrollTop = y;
}
const langSeg = () => `<div class="seg three" role="group" aria-label="${esc(t('set.lang'))}">${[['auto', t('set.lang.auto')], ['de', 'Deutsch'], ['en', 'English']].map(([v, l]) => `<button aria-pressed="${S.profile.settings.lang === v}" data-act="set.lang" data-arg="${v}"${v === 'auto' ? '' : ` lang="${v}"`}>${l}</button>`).join('')}</div>`;
function applyTheme() {
  applyLang();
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
  if (r === 'mpsetup') r = 'play';
  if (r === 'play') playStep = opts.pick ? 'pick' : 'setup';   // Direkteinstiege landen beim gewählten Spiel, der Tab bei der Auswahl
  if (r === 'play' || route === 'play') goT = performance.now();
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
  /*<pwa>*/bkSync();/*</pwa>*/
}
function renderView() {
  const v = $('#view'), nav = $('#nav');
  if (route === 'mpsetup') route = 'play';
  const focus = route === 'game' || route === 'result' || route === 'welcome';
  nav.hidden = focus;
  v.className = route === 'game' ? 'play' : '';
  let html = '';
  switch (route) {
    case 'home': html = viewHome(); break;
    case 'path': html = viewPath(); break;
    case 'train': html = viewTrain(); break;
    case 'stats': html = viewStats(); break;
    case 'settings': html = viewSettings(); break;
    case 'school': html = viewSchool(); break;
    case 'play': html = playStep === 'pick' ? viewPlayPick() : viewMpSetup(); break;
    case 'welcome': html = viewWelcome(); break;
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
  const tab = route === 'settings' ? 'home' : route === 'school' ? 'train' : route;
  $$('#nav button').forEach(b => b.dataset.arg === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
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
/* Start-Screen (UX-03/04, C9): Heute-Karte mit Tagesplan, nächstes Level + Pfad, Ziel, Modi als farbige Kacheln, Trend, Coach */
function viewHome() {
  const h = new Date().getHours();
  const greet = (h < 11 ? t('home.morning') : h < 18 ? t('home.day') : t('home.evening')) + (S.profile.name ? ', ' + S.profile.name : '');
  const si = streakInfo(), ts = todaySm(), goal = S.profile.settings.dailyGoal;
  const prog = si.todayMet ? 1 : Math.min(1, (ts.d || 0) / goal);
  const today = dayKey();
  const cur = periodSm(addDays(today, -29)), prev = periodSm(addDays(today, -59), addDays(today, -30));
  const a = avgOf(cur), pa = avgOf(prev);
  const delta = a != null && pa != null ? a - pa : null;
  const play = S.profile.goal === 'play' || S.profile.goal === 'bot';
  const danger = h >= 18 && si.cur > 0 && !si.todayMet;
  const tip = homeTipInfo();
  const prof = curProf();
  return `
  <header class="topbar">
    <button class="icon-btn avatar-btn" data-act="prof.open" aria-label="${esc(t('prof.aria', { name: profName(prof) }))}">${avatarHtml(prof)}</button>
    <div class="title home-title"><span class="eyebrow">${esc(greet)}</span><h1>Oche</h1></div>
    <button class="icon-btn" data-act="nav" data-arg="settings" aria-label="${esc(t('nav.settings'))}">${icon('settings')}</button>
  </header>
  <div class="page home">
    <div class="chip-row">
      <button class="stat-chip streak ${si.cur ? '' : 'cold'}" data-act="info" data-arg="streak" aria-label="${esc(t('chip.streak.aria', { n: si.cur }))}">${icon('flame')}${esc(t('chip.streak', { n: si.cur }))}</button>
      <button class="stat-chip stars" data-act="info" data-arg="stars" aria-label="${esc(t('chip.stars.aria', { n: totalStars(), max: LEVELS.length * 3 }))}">${icon('star')}<span class="num">${totalStars()}</span></button>
      <button class="stat-chip ${si.todayMet ? 'done' : ''}" data-act="info" data-arg="today" aria-label="${esc(t('chip.today.aria', { n: ts.d || 0, goal }))}">${ringSvg(prog)}<span>${esc(t('chip.today'))} ${si.todayMet ? icon('check') : `<span class="num">${ts.d || 0}/${goal}</span>`}</span></button>
    </div>
    ${/*<pwa>*/`<div class="fr-slot">${frCard()}</div>` + /*</pwa>*/''}
    ${danger ? `<section class="card danger-card" role="status">${icon('flame')}<div><b>${esc(t('danger.title', { n: si.cur }))}</b><p>${esc(t('danger.text', { n: Math.max(0, goal - (ts.d || 0)) }))}</p></div></section>` : ''}
    ${play ? quickPlayCard() : ''}
    ${planCard()}
    ${schHome()}
    ${installCard()}${backupCard()}${/*<pwa>*/acHint() + /*</pwa>*/''}
    ${levelCard()}
    ${goalCard()}
    <div class="section-h"><h2>${esc(t('home.modes'))}</h2></div>
    <div class="quick">
      ${modeTile('x01', 'x01', 'target', t('mode.x01'), S.lastTrain.x01, t('mode.x01.sub'))}
      ${modeTile('mp', 'x01', 'users', t('mode.mp'), S.lastTrain.mp, t('mode.mp.sub'))}
      ${modeTile('bot', 'x01', 'cpu', t('mode.bot'), S.lastTrain.bot, t('mode.bot.sub'))}
      ${modeTile('doubles', 'atc', 'ring', t('mode.doubles'), S.lastTrain.atc || S.lastTrain.drill, t('mode.doubles.sub'))}
      ${modeTile('checkout', 'atc', 'bolt', t('mode.checkout'), S.lastTrain.ladder || S.lastTrain.random, t('mode.checkout.sub'))}
      ${modeTile('score100', 'train', 'chart', t('mode.score'), S.lastTrain.score100, t('mode.score.sub'))}
      ${modeTile('cricket', 'cricket', 'grid', t('pm.cricket'), S.lastTrain.cricket, t('pm.cricket.sub'))}
      ${modeTile('clock', 'atc', 'clock', t('pm.clock'), S.lastTrain.clock, t('pm.clock.sub'))}
      ${modeTile('party', 'party', 'layers', t('pm.party'), S.lastTrain.halveit || S.lastTrain.shanghai || S.lastTrain.killer, t('pm.party.sub'))}
      ${modeTile('botlad', 'x01', 'ladder', t('pm.botlad'), (S.profile.lad || 0) ? t('lad.progress', { n: S.profile.lad }) : '', t('pm.botlad.sub'))}
    </div>
    ${!play ? quickPlayCard(true) : ''}
    <section class="card trend-card">
      <div class="card-h"><span class="eyebrow">${esc(t('home.trend'))}</span>${glossBtn('avg')}</div>
      ${a != null ? `<div class="trend-row"><span class="big num">${fmt(a)}</span>${delta != null ? `<span class="pill ${delta >= 0 ? 'up' : 'down'}">${icon(delta >= 0 ? 'up' : 'down')}${delta >= 0 ? '+' : '−'}${fmt(Math.abs(delta))} ${esc(t('home.vsPrev'))}</span>` : ''}</div>${sparkline(dailyAvgSeries(30))}`
        : `<div class="empty-inline">${chalkBoard()}<p class="empty-note">${esc(t('empty.trend'))}</p><button class="btn secondary small" data-act="setup" data-arg="x01">${icon('play')}${esc(t('empty.trend.btn'))}</button></div>`}
    </section>
    ${tip ? `<section class="card tip-card ${tip.fu ? 'coach fu' : ''}">${icon('info')}<div>${tip.fu ? `<span class="t">${esc(t('fu.title'))}</span>` : ''}<p>${esc(tip.text)}</p>${tip.fu ? `<button class="link-btn" data-act="tip.ok" data-arg="${esc(tip.id)}">${icon('check')}${esc(t('fu.ok'))}</button>` : tipBtn(tip.id)}</div></section>` : ''}${/*<pwa>*/lgFoot() + /*</pwa>*/''}
  </div>`;
}
function modeTile(arg, mc, ic, name, last, sub) {
  return `<button class="mode-tile m-${mc}" data-act="setup" data-arg="${arg}"><span class="mt-ic">${icon(ic)}</span><b>${esc(name)}</b><small>${last ? esc(t('home.last', { v: loc(last) })) : esc(sub)}</small></button>`;
}
/* Nächstes Level (der Pfad ist Teil des Start-Screens, UX-04) */
function levelCard() {
  const n = currentLevel(), L = lvl(n), boss = L.type === 'boss', ms = isMaster(n);
  const p = lp(n) || {}, st = p.stars || 0;
  const showPlacement = !S.profile.placement && passedCount() === 0;
  return `<section class="card hero-card m-train">
    <div class="lvl-badge ${boss ? 'boss' : ''}">${boss ? icon('crown') : n}</div>
    <span class="eyebrow">${esc(ms ? t('home.next.master') : t('home.next', { c: chapterOf(n) + 1, name: chapterInfo(chapterOf(n)).name }))}</span>
    <h2>${n} · ${esc(boss ? loc(L.title) : TYPE_NAMES[L.type])}</h2>
    <p>${n === LEVELS.length + 1 && !p.attempts ? esc(t('master.start')) + ' ' : ''}${esc(loc(L.desc))}</p>
    ${p.attempts ? `<div class="mini-stars" aria-label="${esc(t('home.starsAria', { n: st }))}">${starSvg(st >= 1)}${starSvg(st >= 2)}${starSvg(st >= 3)}<span class="faint">${esc(t('home.tries', { n: p.attempts }))}</span></div>` : ''}
    <div class="btn-row hero-acts"><button class="btn primary" data-act="openLevel" data-arg="${n}">${icon('play')}${esc(passedCount() ? t('home.cont') : t('home.go'))}</button><button class="btn secondary" data-act="nav" data-arg="path">${icon('path')}${esc(t('home.path'))}</button></div>
    ${showPlacement ? `<button class="link-btn" data-act="setup" data-arg="placement">${icon('scale')}${esc(t('home.placement'))}</button>` : ''}${rerateHtml()}
  </section>`;
}
/* „Schnell spielen“ (UX-04): letztes Spiel mit einem Tipp wiederholen */
function quickPlayCard(compact) {
  const g = lastInfo();
  if (compact && !g) return '';
  return `<section class="card quick-play ${g ? g.cls : 'm-x01'}">
    <div class="card-h"><span class="eyebrow">${icon('users')}${esc(t('qp.eyebrow'))}</span></div>
    ${g ? `<p class="qp-line"><b>${esc(g.name)}</b>${g.rules ? ` · ${esc(g.rules)}` : ''}</p><p class="qp-who">${esc(g.who)}</p>` : `<p class="qp-who">${esc(t('qp.none'))}</p>`}
    <div class="btn-row">${g ? `<button class="btn primary" data-act="play.last">${icon('refresh')}${esc(t('qp.again'))}</button>` : ''}<button class="btn secondary" data-act="nav" data-arg="play" ${g ? '' : 'style="grid-column:1/-1"'}>${icon('users')}${esc(g ? t('qp.other') : t('qp.setup'))}</button></div>
  </section>`;
}
AFTER.home = () => {
  if (noIntro()) return;
  const tip = homeTipInfo();
  if (tip && !tip.fu && tipRefSet(tip.id)) commit();
  homeIntro();
};

/* =========================================================
   LEVEL-PFAD
   ========================================================= */
const STEP = 104;
/* Pfad-Kapitel einklappbar (UX-19): offen ist das Kapitel des aktuellen Levels plus die selbst geöffneten */
const pathOpen = new Set();
let pathOpenFor = null;
function nodeX(n, W) { const amp = Math.min(88, W / 2 - 64); return W / 2 + Math.sin(n * 1.05 + 0.4) * amp; }
function viewPath() {
  const W = Math.min(480, $('#app').clientWidth || 390);
  const cur = currentLevel(), curCh = chapterOf(cur);
  if (pathOpenFor !== PKEY + cur) { pathOpenFor = PKEY + cur; pathOpen.clear(); pathOpen.add(curCh); }
  const a = avgOf(periodSm(addDays(dayKey(), -29)));
  const si = streakInfo();
  let html = `
  <header class="topbar"><div class="title"><span class="eyebrow">${esc(t('path.eyebrow'))}</span><h1>${esc(t('path.title'))}</h1></div></header>
  <div class="path-head">
    <button class="stat-chip streak ${si.cur ? '' : 'cold'}" data-act="info" data-arg="streak">${icon('flame')}${esc(t('chip.streak', { n: si.cur }))}</button>
    <button class="stat-chip stars" data-act="info" data-arg="stars">${icon('star')}<span class="num">${totalStars()} / ${LEVELS.length * 3}</span></button>
    <span class="stat-chip">${icon('target', 'faint')}${t('u.o')}&nbsp;<span class="num">${a != null ? fmt(a) : '–'}</span></span>
  </div>`;
  const lastCh = Math.max(CHAPTERS.length, curCh);   // danach Meister-Modus: Abschnitte bis zum aktuellen Level
  for (let c = 0; c <= lastCh; c++) {
    const from = c * 50 + 1, to = from + 49, open = pathOpen.has(c);
    let passed = 0;
    for (let n = from; n <= to; n++) if (isPassed(n)) passed++;
    const head = `<button class="chapter ${open ? 'open' : ''} ${c === curCh ? 'cur' : ''}" style="--p:${(passed / 50 * 100).toFixed(0)}%" data-act="path.chap" data-arg="${c}" aria-expanded="${open}">
        <span class="ch-no num">${String(c + 1).padStart(2, '0')}</span>
        <span class="ch-tx"><b>${esc(chapterInfo(c).name)}</b><small>${esc(chapterInfo(c).sub)}</small><small class="ch-rec">${esc(t('path.rec', { a: Math.round(levelAvg(from)), from, to }))}</small></span>
        <span class="ch-meta"><b class="num">${passed}/50</b>${c >= CHAPTERS.length && curCh < CHAPTERS.length ? icon('lock') : ''}${icon(open ? 'up' : 'down')}</span>
      </button>`;
    if (!open) { html += `<section class="chap-wrap closed">${head}</section>`; continue; }
    const H = 50 * STEP + 40;
    const pos = [];
    for (let i = 0; i < 50; i++) { const n = from + i; pos.push({ n, x: nodeX(n, W), y: 60 + i * STEP }); }
    const seg = (p, q) => `M${p.x.toFixed(1)} ${p.y} C${p.x.toFixed(1)} ${p.y + STEP * .55} ${q.x.toFixed(1)} ${q.y - STEP * .55} ${q.x.toFixed(1)} ${q.y}`;
    let trail = '';
    for (let i = 0; i < 49; i++) trail += `<path class="${isPassed(pos[i].n) ? 'done' : 'todo'}" d="${seg(pos[i], pos[i + 1])}"/>`;
    let nodes = '';
    for (const p of pos) nodes += nodeHtml(p, cur, W);
    html += `<section class="chap-wrap">${head}
      <div class="path" style="height:${H}px"><svg class="trail" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${trail}</svg>${nodes}</div>
    </section>`;
  }
  html += `<p class="path-end">${esc(t('path.end'))}</p>
  <button class="mine-btn" data-act="path.mine">${icon('target')}${esc(t('path.mine'))}</button>`;
  return html;
}
function nodeHtml(p, cur, W) {
  const n = p.n, L = lvl(n), boss = L.type === 'boss', big = n % 50 === 0;
  const state = n === cur && !isPassed(n) ? 'current' : isPassed(n) ? 'passed' : 'locked';
  const st = (lp(n) || {}).stars || 0;
  const cls = `node ${state}${boss ? ' boss' : ''}${big ? ' big' : ''}${p.x > W / 2 ? ' cta-left' : ''}`;
  const stars = `<div class="stars">${starSvg(st >= 1)}${starSvg(st >= 2)}${starSvg(st >= 3)}</div>`;
  const label = `Level ${n}: ${loc(L.title)}${state === 'locked' ? ` (${t('path.locked.s')})` : state === 'passed' ? ` ${t('path.node.stars', { n: st })}` : ` (${t('path.cur.s')})`}`;
  let inner;
  if (boss) {
    inner = `${state === 'current' ? `<span class="spot"></span><span class="cta">${t('w.start')}</span>` : ''}<div class="disc"><div class="boss-inner">${icon(state === 'locked' ? 'lock' : 'crown')}<span>${n}</span></div></div>${state === 'passed' ? stars : `<span class="tag">${big ? t('path.bossch') : t('w.boss')}</span>`}`;
  } else if (state === 'locked') inner = `<div class="disc">${icon('lock')}</div><span class="lvl">${n}</span>`;
  else if (state === 'current') inner = `<span class="spot"></span><span class="cta">${t('w.start')}</span><div class="disc">${n}</div>`;
  else inner = `<div class="disc">${n}</div>${stars}`;
  return `<div class="${cls}" id="node-${n}" style="left:${p.x.toFixed(1)}px;top:${p.y}px">${inner}<button class="hit" data-act="${state === 'locked' ? 'lockedLevel' : 'openLevel'}" data-arg="${n}" aria-label="${esc(label)}"></button></div>`;
}
function scrollToNode(n, smooth) {
  const el = $('#node-' + n);
  if (!el) return;
  const v = $('#view');
  const top = el.getBoundingClientRect().top - v.getBoundingClientRect().top + v.scrollTop;
  v.scrollTo({ top: Math.max(0, top - v.clientHeight / 2), behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto' });
}
AFTER.path = () => scrollToNode(currentLevel());

/* =========================================================
   LEVEL-SHEET
   ========================================================= */
function metricLabel(pass, v) {
  if (v == null) return '–';
  if (pass.metric === 'allStages') return `${v} ★`;
  return ('u.' + pass.metric) in I18N.de ? t('u.' + pass.metric, { n: v }) : String(v);
}
function critText(pass, i) {
  const s = pass.stars[i];
  if (pass.metric === 'allStages') return t('crit.stage', { n: s });
  if (pass.op === '<=') return t('crit.max', { n: s });
  return pass.metric === 'longestRun' ? metricLabel(pass, s) : t('crit.min', { v: metricLabel(pass, s) });
}
function levelTip(n) {
  const L = lvl(n), p = lp(n) || {};
  if ((p.fs || 0) >= 5 && L.type === 'checkout') {
    return `${t('tip.stuck.co')} ` + L.params.starts.map(s => `${s} → ${CHECKOUTS[s] || '–'}`).join(', ') + '.';
  }
  if ((p.fs || 0) >= 5) return `${t('tip.stuck')} ` + TYPE_TIPS[L.type];
  return TYPE_TIPS[L.type];
}
function levelSheetHtml(n) {
  const L = lvl(n), p = lp(n) || {}, boss = L.type === 'boss', ch = chapterOf(n);
  const stars = p.stars || 0;
  const stagesHtml = boss ? `<ol class="crit" style="margin-bottom:12px">${L.params.stages.map((s, i) => `<li>${icon(s.type === 'leg' ? 'target' : s.type === 'checkout' ? 'bolt' : 'chart')}<span>${t('lvl.stage', { a: i + 1, b: esc(loc(s.title)) })}</span></li>`).join('')}</ol>` : '';
  return `
    <span class="eyebrow ${boss ? 'boss' : ''}">${t('lvl.eyebrow', { a: boss ? `${t('lvl.boss')} ` : '', b: n, c: isMaster(n) ? esc(t('master.name')) : t('lvl.chapter', { n: ch + 1 }) })}</span>
    <h2>${esc(loc(L.title))}</h2>
    <div class="task-box">${icon('target')}<p>${esc(loc(L.desc))}</p></div>
    ${stagesHtml}
    <div class="info3">
      <div><b class="num">${esc(p.best != null ? metricLabel(L.pass, p.best) : '–')}</b><span class="eyebrow">${t('w.best')}</span></div>
      <div><b class="num">${p.attempts || 0}</b><span class="eyebrow">${t('w.tries')}</span></div>
      <div><b class="num">${stars}/3</b><span class="eyebrow">${t('w.stars')}</span></div>
    </div>
    <ul class="crit">${[0, 1, 2].map(i => `<li class="${stars > i ? 'got' : ''}"><span class="st">${starSvg(true)}${starSvg(i >= 1)}${starSvg(i >= 2)}</span>${esc(critText(L.pass, i))}${i === 0 ? ` ${t('lvl.pass')}` : ''}</li>`).join('')}</ul>
    ${chanceHtml(n)}
    <div class="tip-card" style="margin-bottom:16px">${icon('info')}<p>${esc(levelTip(n))}</p></div>
    ${isUnlocked(n) && !p.passed && (p.fs || 0) >= BRIDGE_FS ? bridgeCard(n) : ''}
    <div class="stack">
      ${isUnlocked(n) ? `<button class="btn primary" data-act="startLevel" data-arg="${n}">${icon('play')}${p.passed ? t('lvl.replay') : t('w.start')}</button>`
        : `<p class="lock-note">${icon('lock')}${esc(t('path.locked', { n: currentLevel() }))}</p>`}
      <button class="btn ghost" data-act="closeSheet">${t('close')}</button>
    </div>`;
}
function openLevel(n) {
  n = +n;
  if (!isUnlocked(n)) return;
  openSheet(levelSheetHtml(n), `${t('w.level')} ` + n);
}
/* Gesperrtes Level: Vorschau statt nur Hinweis (UX-19) */
function previewLevel(n) {
  n = +n;
  if (!Number.isInteger(n) || n < 1 || n > LEVEL_MAX) return;
  openSheet(levelSheetHtml(n), t('path.preview', { n }));
}

/* =========================================================
   TRAINING-HUB & SETUP
   ========================================================= */
const TRAIN = [
  { id: 'mp', cat: 'match', get name() { return t('w.mp'); }, get desc() { return t('tr.mp.d'); }, icon: 'users', best: () => '' },
  { id: 'bot', cat: 'match', get name() { return t('play.bot'); }, get desc() { return t('tr.bot.d'); }, icon: 'cpu', best: () => botBest() },
  { id: 'x01', cat: 'scoring', get name() { return t('st.x01'); }, get desc() { return t('tr.x01.d'); }, icon: 'target', best: () => recVal('best501Avg', v => fmt(v), t('w.bestAvg')) },
  { id: 'doubles', cat: 'finish', get name() { return t('tr.doubles'); }, get desc() { return t('tr.doubles.d'); }, icon: 'ring', best: () => recVal('atcDarts', v => t('u.dshort', { n: v }), t('w.fewest')) },
  { id: 'bobs', cat: 'finish', get name() { return t('st.bobs'); }, get desc() { return t('tr.bobs.d'); }, icon: 'trophy', best: () => recVal('bobs27', v => fmtI(v), t('w.highscore')) },
  { id: 'checkout', cat: 'finish', get name() { return t('tr.co'); }, get desc() { return t('tr.co.d'); }, icon: 'bolt', best: () => recVal('ladder121', v => fmtI(v), t('st.ladder')) },
  { id: 'score100', cat: 'scoring', get name() { return t('st.score'); }, get desc() { return t('tr.score.d'); }, icon: 'chart', best: () => recVal('score100_20', v => fmt(v), t('w.bestAvg')) },
  { id: 'quiz', cat: 'finish', get name() { return t('st.quiz'); }, get desc() { return t('tr.quiz.d'); }, icon: 'brain', best: () => recVal('quiz', v => v + '/10', t('w.best')) },
  { id: 'warmup', cat: 'scoring', get name() { return t('st.warmup'); }, get desc() { return t('tr.wu.d'); }, icon: 'flame', best: () => '' },
  { id: 'placement', cat: 'scoring', get name() { return t('st.place'); }, get desc() { return t('tr.pl.d'); }, icon: 'scale', best: () => S.profile.placement ? `<span>${t('tr.pl.lvl', { n: S.profile.placement.start })}</span><em>${t('tr.pl.rec')}</em>` : '' }
];
function botBest() {
  let w = 0, l = 0;
  for (const k in S.vs.bots) { w += S.vs.bots[k].w; l += S.vs.bots[k].l; }
  return w + l ? `<span>${w}:${l}</span><em>${t('w.record')}</em>` : '';
}
function recVal(key, f, lbl) { const r = S.records[key]; return r ? `<span>${esc(f(r.v))}</span><em>${lbl}</em>` : ''; }
/* Training (Phase I): nach dem, was man verbessern will. Ein Eintrag je Übung: aus TRAIN (Setup-Sheet) oder,
   mit „p:“, ein Spielmodus allein (Setup auf dem Spielen-Screen) */
const TRAIN_GROUPS = [['prep', ['warmup', 'placement']], ['scoring', ['score100']], ['dbl', ['doubles', 'bobs', 'p:droute']], ['co', ['checkout', 'quiz']],
  ['acc', ['p:clock', 'p:shanghai', 'p:halveit']], ['match', ['x01']]];
function trainItem(id) {
  const solo = id.startsWith('p:'), m = solo ? id.slice(2) : id, x = solo ? null : TRAIN.find(q => q.id === id);
  const best = solo ? soloLast(m) : x.best();
  return `<button class="train-item ${modeCls(m)}" data-act="${solo ? 'p.solo' : 'setup'}" data-arg="${m}">
        <span class="ti-icon">${icon(solo ? PARTY_META[m].icon : x.icon)}</span>
        <span class="ti-body"><b>${esc(solo ? pmName(m) : x.name)}</b><small>${esc(solo ? t('pm.' + m + '.sub') : x.desc)}</small></span>
        <span class="ti-best"><span style="display:block">${best}</span>${icon('chev')}</span>
      </button>`;
}
function viewTrain() {
  return `
  <header class="topbar"><div class="title"><span class="eyebrow">${esc(t('train.eyebrow'))}</span><h1>${esc(t('train.title'))}</h1></div></header>
  <div class="page">
    ${schTrain()}
    ${TRAIN_GROUPS.map(([g, ids]) => `<section class="train-g ${g}" aria-labelledby="tg-${g}"><div class="section-h"><h2 id="tg-${g}">${esc(t('train.g.' + g))}</h2></div>
    <div class="train-list">${ids.map(trainItem).join('')}</div></section>`).join('')}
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
  if (id === 'mp' || id === 'bot') { openMatchSetup(id, true); MPS.gm = 'x01'; go('play'); return; }
  if (id === 'party') { openPick('party'); return; }
  if (PARTY_MODES.includes(id) || id === 'botlad') { openPartySetup(id); return; }
  if (!TRAIN.some(x => x.id === id)) return;
  const defaults = {
    x01: { start: 501, input: S.profile.settings.defaultInput },
    doubles: { mode: 'atc', target: weakestDouble(), darts: 30 },
    bobs: {}, checkout: { mode: 'ladder', range: '61-100' }, score100: { target: '20', visits: 33 },
    quiz: { range: '2-170' }, warmup: {}, placement: { target: favDouble() }
  };
  SETUP = { id, vs: 'solo', ...defaults[id] };
  openSheet(setupHtml(), t('setup.aria'));
}
function segOpt(key, options) {
  return `<div class="seg ${options.length === 3 ? 'three' : options.length === 4 ? 'four' : ''} big" role="group">${options.map(([v, l]) => `<button aria-pressed="${String(SETUP[key]) === String(v)}" data-act="setOpt" data-arg="${key}=${v}">${l}</button>`).join('')}</div>`;
}
/* Phase G: diese Trainingsspiele gehen auch gegen Freunde oder Bot (Voreinstellung: allein) */
const VS_SETUP = ['doubles', 'bobs', 'checkout', 'score100'];
function setupHtml() {
  const s = SETUP;
  let title = '', desc = '', fields = '';
  switch (s.id) {
    case 'x01':
      title = t('st.x01'); desc = t('setup.x01.d');
      fields = `<div class="field"><span class="eyebrow">${t('setup.start')}</span>${segOpt('start', [[501, '501'], [301, '301']])}</div>
        <div class="field"><span class="eyebrow">${t('setup.input')}</span>${segOpt('input', [['visit', t('w.sum')], ['dart', t('w.dartbydart')]])}</div>`;
      break;
    case 'doubles':
      title = t('tr.doubles'); desc = s.mode === 'atc' ? t('setup.atc.d') : t('setup.drill.d');
      fields = `<div class="field"><span class="eyebrow">${t('setup.mode')}</span>${segOpt('mode', [['atc', t('st.atc')], ['drill', t('setup.one')]])}</div>
        ${s.mode === 'drill' ? `<div class="field"><span class="eyebrow">${t('w.dbl')}</span><div class="dbl-grid">${ALL_DOUBLES.map(d => `<button aria-pressed="${s.target === d}" data-act="setOpt" data-arg="target=${d}">${d === 'BULL' ? 'Bull' : d.slice(1)}</button>`).join('')}</div></div>
        <div class="field"><span class="eyebrow">${t('w.darts')}</span>${segOpt('darts', [[15, '15'], [30, '30'], [60, '60']])}</div>` : ''}`;
      break;
    case 'bobs':
      title = t('st.bobs'); desc = t('setup.bobs.d');
      break;
    case 'checkout':
      title = t('tr.co'); desc = s.mode === 'ladder' ? t('setup.ladder.d') : t('setup.random.d');
      fields = `<div class="field"><span class="eyebrow">${t('setup.mode')}</span>${segOpt('mode', [['ladder', t('st.ladder')], ['random', t('setup.random')]])}</div>
        ${s.mode === 'random' ? `<div class="field"><span class="eyebrow">${t('w.range')}</span>${segOpt('range', [['2-40', '2–40'], ['41-80', '41–80'], ['61-100', '61–100'], ['101-170', '101–170']])}</div>` : ''}`;
      break;
    case 'score100':
      title = t('st.score'); desc = t('setup.score.d');
      fields = `<div class="field"><span class="eyebrow">${t('w.target')}</span>${segOpt('target', [['20', t('setup.t20')], ['19', t('setup.t19')]])}</div>
        <div class="field"><span class="eyebrow">${t('setup.len')}</span>${segOpt('visits', [[10, t('setup.v10')], [33, t('setup.v33')]])}</div>`;
      break;
    case 'quiz':
      title = t('st.quiz'); desc = t('setup.quiz.d');
      fields = `<div class="field"><span class="eyebrow">${t('w.range')}</span>${segOpt('range', [['2-60', '2–60'], ['61-110', '61–110'], ['111-170', '111–170'], ['2-170', t('setup.all')]])}</div>`;
      break;
    case 'warmup':
      title = t('st.warmup'); desc = t('setup.wu.d');
      break;
    case 'placement':
      title = t('st.place'); desc = t('pt.desc');
      fields = `<div class="field"><span class="eyebrow">${esc(t('pt.fav'))}</span><div class="dbl-grid">${ALL_DOUBLES.map(d => `<button aria-pressed="${s.target === d}" data-act="setOpt" data-arg="target=${d}">${d === 'BULL' ? 'Bull' : d.slice(1)}</button>`).join('')}</div></div>`;
      break;
  }
  const vsOk = VS_SETUP.includes(s.id), next = vsOk && s.vs !== 'solo';
  if (vsOk) fields += `<div class="field"><span class="eyebrow">${esc(t('play.vs'))}</span>${segOpt('vs', [['solo', t('setup.vs.solo')], ['mp', t('setup.vs.mp')], ['bot', t('w.bot')]])}</div>`;
  return `<span class="eyebrow">${t('train.title')}</span><h2>${title}</h2><p class="muted" style="margin-bottom:16px;font-size:15px">${desc}</p>${fields}
    <div class="stack"><button class="btn primary" data-act="setupGo">${icon(next ? 'users' : 'play')}${esc(t(next ? 'setup.vs.hint' : 'w.start'))}</button><button class="btn ghost" data-act="closeSheet">${t('cancel')}</button></div>`;
}
function setupGo() {
  const s = SETUP;
  let cfg = null;
  const rng = r => r.split('-').map(Number);
  if (VS_SETUP.includes(s.id) && (s.vs === 'mp' || s.vs === 'bot')) {
    const gm = s.id === 'doubles' || s.id === 'checkout' ? s.mode : s.id;
    openVsSetup(gm, s.vs, { drill: { target: s.target, darts: +s.darts }, random: { range: s.range }, score100: { target: +s.target, visits: +s.visits } }[gm]);
    return;
  }
  switch (s.id) {
    case 'x01': cfg = freeCfg('x01', { start: +s.start }); S.profile.settings.defaultInput = s.input; break;
    case 'doubles': cfg = s.mode === 'atc' ? freeCfg('atc') : freeCfg('drill', { target: s.target, darts: +s.darts }); break;
    case 'bobs': cfg = freeCfg('bobs'); break;
    case 'checkout': cfg = s.mode === 'ladder' ? freeCfg('ladder') : freeCfg('random', { range: rng(s.range) }); break;
    case 'score100': cfg = freeCfg('score100', { target: s.target, visits: +s.visits }); break;
    case 'quiz': cfg = freeCfg('quiz', { range: rng(s.range) }); break;
    case 'warmup': cfg = freeCfg('warmup'); break;
    case 'placement': cfg = freeCfg('placement', { target: s.target }); break;
  }
  // „Nochmal wie zuletzt“: Spiele ja; Quiz, Aufwärmen und Einstufung sind keine
  if (cfg && s.id === 'x01') noteLast('x01', { start: +s.start });
  else if (cfg && VS_SETUP.includes(s.id)) noteLast(cfg.mode, { drill: { target: s.target, darts: +s.darts }, random: { range: s.range }, score100: { target: +s.target, visits: +s.visits } }[cfg.mode] || {});
  if (cfg) { commit(); startGame(cfg); }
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
    <button class="icon-btn" data-act="nav" data-arg="home" aria-label="${t('back')}">${icon('back')}</button>
    <div class="title"><span class="eyebrow">${esc(t('set.eyebrow'))}</span><h1>${t('nav.settings')}</h1></div>
  </header>
  <div class="page settings">
    <div class="set-group-h"><h2>${esc(t('set.g.profile'))}</h2></div>
    <section class="card">
      <label class="eyebrow" for="nameIn">${t('set.name')}</label>
      <input id="nameIn" type="text" maxlength="30" autocomplete="nickname" value="${esc(S.profile.name)}" placeholder="${t('set.name.ph')}">
      <div class="set-rank">${rankBar(S.profile.xp)}<span class="faint num">${t('w.xp', { n: fmtI(S.profile.xp) })}</span></div>
      <div class="set-row"><span>${esc(t('prof.title'))}<small class="set-sub">${esc(hasProfiles() ? t('prof.count', { n: PROF.list.length, name: profName(curProf()) }) : t('prof.none'))}</small></span><button class="btn secondary small" data-act="prof.open">${avatarHtml(curProf(), 'sm')}${esc(t('prof.manage'))}</button></div>
      <div class="set-row"><span>${t('set.storage', { n: PKEY !== STORE_KEY/*<pwa>*/ && !acOn()/*</pwa>*/ ? `<small class="set-sub">${esc(t('prof.noCloud'))}</small>` : '' })}</span>${syncBadge()}</div>
      ${/*<pwa>*/acRow() + /*</pwa>*/''}
      ${IS_ARTIFACT ? '' : `<div class="set-row"><span>${esc(t('about.storage'))}</span><span class="store-info" id="storeInfo">…</span></div>`}
    </section>
    <section class="card">
      <span class="eyebrow">${t('w.placement')}</span>
      ${pl ? `<p class="muted" style="font-size:15px;margin-bottom:12px">${t('set.pl.done', { a: fmtDate(pl.ts), b: fmt(pl.avg), c: pl.dbl === 'BULL' ? 'Bull' : pl.dbl || 'D16', d: plDq(pl) != null ? fmtP(plDq(pl)) : '–', start: pl.start })}</p>` : `<p class="muted" style="font-size:15px;margin-bottom:12px">${t('set.pl.none')}</p>`}
      <div class="stack">
        ${canSkip ? `<button class="btn secondary small" data-act="skipTo" data-arg="${pl.start}">${icon('skip')}${t('skip.to', { n: pl.start - 1 })}</button>` : ''}
        <button class="btn ghost" data-act="setup" data-arg="placement">${pl ? t('set.pl.again') : t('set.pl.start')}</button>
      </div>
    </section>
    <section class="card">
      <span class="eyebrow">${esc(t('data.title'))}</span>
      <div class="stack">
        <button class="btn secondary small" data-act="backupExport">${icon('copy')}${esc(t(IS_ARTIFACT && !DL ? 'data.copyBtn' : 'data.export'))}</button>
        <p class="faint bk-last">${esc(S.profile.lastBackupAt ? t('data.lastBackup', { date: fmtDate(S.profile.lastBackupAt) }) : t('data.noBackup'))}</p>
        <div class="btn-row">${IS_ARTIFACT ? '' : `<button class="btn secondary small" data-act="backupFile">${esc(t('data.import.file'))}</button>`}<button class="btn secondary small" data-act="importToggle" aria-pressed="${importOpen}">${esc(t('data.import.paste'))}</button></div>
        ${importOpen ? `<textarea id="importTa" aria-label="${t('data.import.aria')}" placeholder="${t('data.import.ph')}"></textarea><button class="btn primary small" data-act="doImport">${esc(t('data.importAsk.ok'))}</button>` : ''}
        <button class="btn ghost small" data-act="exportToggle" aria-pressed="${exportOpen}">${esc(t('data.copyText'))}</button>
        ${exportOpen ? `<textarea id="exportTa" readonly aria-label="${t('data.export.aria')}">${esc(JSON.stringify(S))}</textarea><button class="btn primary small" data-act="copyExport">${t('w.copy')}</button>` : ''}
        <button class="btn danger small" data-act="resetData">${esc(t('data.reset'))}</button>${/*<pwa>*/lgData() + /*</pwa>*/''}
      </div>
    </section>
    <div class="set-group-h"><h2>${esc(t('set.game'))}</h2></div>
    <section class="card set-card">
      <div class="set-row"><span>${esc(t('set.input'))}</span>${segS('defaultInput', [['visit', t('w.sum')], ['dart', t('w.dart')]])}</div>
      <div class="set-row"><span>${esc(t('set.autoDart'))}<small class="set-sub">${esc(t('set.autoDart.sub'))}</small></span>${segS('autoDart', [[true, t('set.on')], [false, t('set.off')]])}</div>
      <div class="set-row col"><span>${esc(t('set.dbl'))}<small class="set-sub">${esc(t('set.dbl.sub.' + (st.dblMode || 'exact')))}</small></span>${segS('dblMode', [['exact', t('set.dbl.exact')], ['co', t('set.dbl.co')], ['off', t('set.dbl.off')]])}</div>
      <div class="set-row"><span>${esc(t('set.guests'))}<small class="set-sub">${esc(t('set.guests.sub'))}</small></span>${segS('askGuests', [[true, t('set.on')], [false, t('set.off')]])}</div>
      <div class="set-row"><span>${t('set.hint')}</span>${segS('checkoutHint', [[true, t('set.on')], [false, t('set.off')]])}</div>
      <div class="set-row"><span>${t('set.bull')}<small class="set-sub">${t('set.bull.sub')}</small></span>${segS('bullFinish', [['normal', t('set.bull.normal')], ['avoid', t('set.bull.avoid')]])}</div>
    </section>
    <div class="set-group-h"><h2>${esc(t('set.g.sound'))}</h2></div>
    <section class="card set-card">
      ${hasTTS() ? `<div class="set-row col"><span>${esc(t('set.caller'))}<small class="set-sub">${esc(t('set.caller.sub'))}</small></span>${segS('caller', [['off', t('set.caller.off')], ['score', t('set.caller.score')], ['rest', t('set.caller.rest')]])}</div>
      ${st.caller !== 'off' ? `<div class="set-row"><span>${esc(t('set.callerLang'))}</span>${segS('callerLang', [['auto', t('set.callerLang.auto')], ['de', 'Deutsch'], ['en', 'English']])}</div>
      <div class="set-row voice-row"><label for="callerVoice">${esc(t('set.voice'))}</label><div class="voice-ctl">${voiceSelect(st)}<button class="btn secondary small" data-act="caller.test">${icon('play')}${esc(t('set.test'))}</button></div></div>` : ''}`
      : `<div class="set-row"><span>${esc(t('set.caller'))}<small class="set-sub">${esc(t('set.caller.na'))}</small></span></div>`}
      ${REC.on ? `<div class="set-row"><span>${esc(t('set.rec'))}<small class="set-sub">${esc(t('set.rec.sub', { n: REC.keys.size }))}</small></span><button class="btn secondary small" data-act="rec.open">${icon('mic')}${esc(t('rec.title'))}</button></div>` : ''}
      <div class="set-row"><span>${esc(t('set.moments'))}<small class="set-sub">${esc(t('set.moments.sub'))}</small></span>${segS('moments', [[true, t('set.on')], [false, t('set.off')]])}</div>
      <div class="set-row"><span>${esc(t('set.sfx'))}<small class="set-sub">${esc(t('set.sfx.sub'))}</small></span>${segS('sfx', [[true, t('set.on')], [false, t('set.off')]])}</div>
      <div class="set-row"><span>${esc(t('set.wake'))}<small class="set-sub">${esc(wakeSupported() ? t('set.wake.sub') : t('set.wake.na'))}</small></span>${segS('wake', [[true, t('set.on')], [false, t('set.off')]])}</div>
      ${typeof reminderRow === 'function' ? reminderRow() : ''}
    </section>
    <div class="set-group-h"><h2>${esc(t('set.look'))}</h2></div>
    <section class="card set-card">
      <div class="set-row col"><span>${esc(t('set.lang'))}<small class="set-sub">${esc(t('set.lang.sub'))}</small></span>${langSeg()}</div>
      <div class="set-row"><span>${t('set.theme')}</span>${segS('theme', [['system', t('set.theme.sys')], ['light', t('set.theme.light')], ['dark', t('set.theme.dark')]])}</div>
      <div class="set-row"><span>${esc(t('set.cb'))}<small class="set-sub">${esc(t('set.cb.sub'))}</small></span>${segS('cb', [[true, t('set.on')], [false, t('set.off')]])}</div>
      <div class="set-row"><span>${t('set.goal')}</span>${segS('dailyGoal', [[100, '100'], [150, '150'], [250, '250']])}</div>
    </section>
    <div class="set-group-h"><h2>${esc(t('set.g.help'))}</h2></div>
    <section class="card help-card">
      <div class="help-list">
        ${[['nav', 'home'],/*<native>*/ ['move', 'copy'],/*</native>*/ ['school', 'flag'], ['x01', 'target'], ['dq', 'ring'], ['match', 'users'], ['cricket', 'grid'], ['clock', 'clock'], ['halveit', 'half'], ['shanghai', 'layers'], ['killer', 'cross'], ['konter', 'swap'], ['droute', 'route'], ...VS_MODES.map(m => [m, PARTY_META[m].icon]), ['botlad', 'ladder'], ['ranks', 'trophy'], ['gloss', 'info']].map(([k, ic]) => `<button class="help-row" data-act="help" data-arg="${k}">${icon(ic)}<span>${esc(t(k === 'gloss' ? 'help.gloss' : 'help.' + k))}</span>${icon('chev')}</button>`).join('')}
      </div>
      <div class="stack" style="margin-top:10px">
        <button class="btn ghost small" data-act="about">${icon('info')}${esc(t('about.title'))}</button>
        ${errLog().length ? `<button class="btn ghost small" data-act="copyErrlog">${esc(t('err.copy'))}</button>` : ''}
      </div>${/*<pwa>*/lgFoot() + /*</pwa>*/''}
    </section>
    <p class="faint" style="font-size:13px;text-align:center">${t('set.foot', { length: LEVELS.length, a: /*<native>*/esc(nvVer()) + ' · ' + /*</native>*/esc(APP_BUILD) })}</p>
  </div>`;
}
/* Stimmen der gewählten Sprache (speechSynthesis.getVoices); leer → „Automatisch“ */
function voiceSelect(st) {
  let vs = [];
  try { vs = speechSynthesis.getVoices() || []; } catch (e) { vs = []; }
  const lang = callLang();
  vs = vs.filter(v => (v.lang || '').toLowerCase().startsWith(lang));
  return `<select id="callerVoice"><option value="">${esc(t('set.voice.auto'))}</option>${vs.map(v => `<option value="${esc(v.voiceURI)}" ${v.voiceURI === st.callerVoice ? 'selected' : ''}>${esc(v.name)} (${esc(v.lang)})</option>`).join('')}</select>`;
}
AFTER.settings = () => {
  fillStorageInfo();
  const vs = $('#callerVoice');
  if (vs) vs.addEventListener('change', () => { S.profile.settings.callerVoice = vs.value.slice(0, 200); commit(); });
  const n = $('#nameIn');
  if (n) n.addEventListener('change', () => { S.profile.name = n.value.trim().slice(0, 30); commit(); syncProfName(); toast(t('set.name.saved')); });
};
function skipTo(start) {
  start = +start;
  const now = Date.now(), a = Math.min(currentLevel(), start - 1);
  for (let n = 1; n < start; n++) if (!isPassed(n)) S.levels[n] = { ...(S.levels[n] || { stars: 0, best: null, attempts: 0, fs: 0 }), passed: true, skipped: true, passedAt: now };
  commit();
  toast(esc(t(a === start - 1 ? 'skip.done1' : 'skip.done', { a, b: start - 1 })));
}

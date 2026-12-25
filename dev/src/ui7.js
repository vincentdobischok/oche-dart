/* =========================================================
   PHASE C: Onboarding & „Was ist neu“ (C1), Infos/Glossar/Hilfe (UX-12, F17, UX-20),
   Tagesplan (F05), Tipp-Follow-up (F13), eigene Ziele (F14), „Serie in Gefahr“ (F18),
   Wochenreport (F06), Trainingskalender (F20), Ergebnis-Chart + Coach-Satz (UX-15), Teilen (F07),
   Leer-Zustände (UX-22), Modus- und Spielerfarben (C9).
   Tests: window.__ocheNoIntro unterdrückt Onboarding, Neuigkeiten, Wochenreport und Coach-Hinweise
   (wird nur von der Test-Umgebung gesetzt).
   ========================================================= */
const noIntro = () => !!window.__ocheNoIntro;

/* ---------- Modusfarben (C9) ---------- */
const MODE_COLOR = { x01: 'x01', mp: 'x01', bot: 'x01', match: 'x01', level: 'train', score100: 'train', warmup: 'train', tech: 'train', placement: 'train', quiz: 'train',
  checkout: 'atc', ladder: 'atc', random: 'atc', doubles: 'atc', atc: 'atc', drill: 'atc', bobs: 'atc', cricket: 'cricket',
  clock: 'atc', halveit: 'party', shanghai: 'party', killer: 'party', party: 'party', konter: 'konter', droute: 'route', botlad: 'x01' };
const modeCls = m => 'm-' + (MODE_COLOR[m] || 'train');
function cfgMode(c) { return c.type === 'match' ? 'x01' : c.src === 'level' ? 'level' : c.mode; }

/* ---------- Leer-Zustand mit Kreide-Board (UX-22) ---------- */
function chalkBoard() {
  let sp = '';
  for (let i = 0; i < 20; i++) { const a = (i * 18 - 9) * Math.PI / 180; sp += `<line x1="${(50 + 9 * Math.sin(a)).toFixed(1)}" y1="${(50 - 9 * Math.cos(a)).toFixed(1)}" x2="${(50 + 40 * Math.sin(a)).toFixed(1)}" y2="${(50 - 40 * Math.cos(a)).toFixed(1)}"/>`; }
  return `<svg class="chalk-board" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46"/><circle cx="50" cy="50" r="40"/><circle cx="50" cy="50" r="36"/><circle cx="50" cy="50" r="25"/><circle cx="50" cy="50" r="21"/>${sp}<circle cx="50" cy="50" r="9"/><circle cx="50" cy="50" r="3.5" class="bull"/></svg>`;
}
function emptyState(text, btn, act, arg) {
  return `<section class="card empty-card">${chalkBoard()}<p>${esc(text)}</p>${btn ? `<button class="btn secondary small" data-act="${act}"${arg != null ? ` data-arg="${esc(arg)}"` : ''}>${icon('play')}${esc(btn)}</button>` : ''}</section>`;
}

/* =========================================================
   C1: ONBOARDING (Route „welcome“) UND „WAS IST NEU“
   ========================================================= */
let OB = null;
const OB_LVLS = { beg: { avg: 25, bot: 30 }, hob: { avg: 30, bot: 45 }, liga: { avg: 44, bot: 60 }, pro: { avg: 62, bot: 75 } };   // avg: unteres Ende der Spanne → eher zu früh als zu spät starten
function obInit() {
  const st = S.profile.settings;
  OB = { step: 0, goal: S.profile.goal || '', lvl: S.profile.lvl || '', start: 'rec', dbl: st.dblMode || 'exact', name: S.profile.name || '', input: st.defaultInput || 'visit' };
}
/* Empfohlenes Startlevel: vorsichtig von der Untergrenze der gewählten Spielstärke aus (Einstufung ist genauer) */
const obRecLevel = lvl => lvl && lvl !== 'beg' ? placementLevel(OB_LVLS[lvl].avg) : 1;
function obOpt(act, val, cur, ic, title, sub) {
  return `<button class="ob-opt" data-act="${act}" data-arg="${val}" aria-pressed="${cur === val}"><span class="ob-ic">${icon(ic)}</span><span class="ob-tx"><b>${esc(title)}</b><small>${esc(sub)}</small></span>${cur === val ? icon('check', 'ob-ok') : ''}</button>`;
}
function obSeg(key, opts) {
  return `<div class="seg ${opts.length === 3 ? 'three' : ''}" role="group">${opts.map(([v, l]) => `<button aria-pressed="${OB[key] === v}" data-act="ob.set" data-arg="${key}=${v}">${esc(l)}</button>`).join('')}</div>`;
}
function viewWelcome() {
  if (!OB) obInit();
  const s = OB.step;
  const dots = [0, 1, 2].map(i => `<i class="${i <= s ? 'on' : ''}"></i>`).join('');
  const head = `<header class="topbar ob-top">
      ${s > 0 ? `<button class="icon-btn" data-act="ob.back" aria-label="${esc(t('back'))}">${icon('back')}</button>` : '<span class="icon-sp"></span>'}
      <div class="ob-dots" role="img" aria-label="${esc(t('ob.step', { n: s + 1 }))}">${dots}</div>
      <button class="link-btn" data-act="ob.skip">${esc(t('ob.skip'))}</button>
    </header>`;
  let body = '';
  if (s === 0) {
    body = `<div class="ob-hero">${chalkBoard()}<h1>${esc(t('ob.hello'))}</h1><p>${esc(t('ob.hello.sub'))}</p></div>
      <div class="ob-lang">${langSeg()}</div>${/*<pwa>*/acWelcome() + /*</pwa>*/''}${/*<native>*/`<button class="link-btn nv-move" data-act="help" data-arg="move">${esc(nvT('move'))}</button>` + /*</native>*/''}
      <h2 class="ob-q">${esc(t('ob.q1'))}</h2>
      <div class="ob-opts">
        ${obOpt('ob.goal', 'train', OB.goal, 'path', t('ob.goal.train'), t('ob.goal.train.sub'))}
        ${obOpt('ob.goal', 'play', OB.goal, 'users', t('ob.goal.play'), t('ob.goal.play.sub'))}
        ${obOpt('ob.goal', 'bot', OB.goal, 'cpu', t('ob.goal.bot'), t('ob.goal.bot.sub'))}
      </div>${/*<pwa>*/lgFoot() + /*</pwa>*/''}`;
  } else if (s === 1) {
    const rec = obRecLevel(OB.lvl), bot = OB.lvl ? OB_LVLS[OB.lvl].bot : null;
    body = `<h2 class="ob-q">${esc(t('ob.q2'))}</h2><p class="ob-sub">${esc(t('ob.q2.sub'))}</p>
      <div class="ob-opts">
        ${obOpt('ob.lvl', 'beg', OB.lvl, 'target', t('ob.lvl.beg'), t('ob.lvl.beg.sub'))}
        ${obOpt('ob.lvl', 'hob', OB.lvl, 'chart', t('ob.lvl.hob'), t('ob.lvl.hob.sub'))}
        ${obOpt('ob.lvl', 'liga', OB.lvl, 'trophy', t('ob.lvl.liga'), t('ob.lvl.liga.sub'))}
        ${obOpt('ob.lvl', 'pro', OB.lvl, 'crown', t('ob.lvl.pro'), t('ob.lvl.pro.sub'))}
      </div>
      ${OB.lvl ? `<section class="card ob-detail">
        ${rec > 1 ? `<span class="eyebrow">${esc(t('ob.start'))}</span>${obSeg('start', [['rec', t('ob.start.rec', { n: rec })], ['one', t('ob.start.one')], ['test', t('ob.start.test')]])}
          <p class="faint ob-note">${esc(OB.start === 'rec' ? t('ob.start.rec.sub', { n: rec - 1 }) : OB.start === 'test' ? t('ob.start.test.sub') : t('ob.start.one.sub'))}</p>` : `<p class="muted ob-note">${esc(t('ob.start.beg'))}</p>`}
        <div class="set-row"><span>${esc(t('ob.bot'))}</span><b>${esc(botPresetName(bot) || '')} · ${avgT(bot)}</b></div>
        <span class="eyebrow" style="margin-top:12px">${esc(t('set.dbl'))}</span>
        ${obSeg('dbl', [['exact', t('set.dbl.exact')], ['co', t('set.dbl.co')], ['off', t('set.dbl.off')]])}
        <p class="faint ob-note">${esc(t('set.dbl.sub.' + OB.dbl))}</p>
      </section>` : ''}
      <button class="btn primary ob-next" data-act="ob.next" ${OB.lvl ? '' : 'disabled'}>${esc(t('ob.next'))}${icon('chev')}</button>`;
  } else {
    body = `<h2 class="ob-q">${esc(t('ob.q3'))}</h2>
      <label class="eyebrow" for="obName">${esc(t('ob.name'))}</label>
      <input id="obName" type="text" maxlength="20" autocomplete="nickname" enterkeyhint="done" value="${esc(OB.name)}" placeholder="${esc(t('ob.name.ph'))}">
      <span class="eyebrow" style="display:block;margin:18px 0 8px">${esc(t('ob.input'))}</span>
      ${obSeg('input', [['visit', t('ob.input.visit')], ['dart', t('ob.input.dart')]])}
      <div class="ob-demo ${OB.input}" aria-hidden="true">${OB.input === 'visit'
        ? `<div class="od-disp num"><span>6</span><span>0</span></div><div class="od-keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<i class="${n === 6 ? 'hit' : ''}">${n}</i>`).join('')}<i></i><i class="hit">0</i><i class="ok">${icon('check')}</i></div>`
        : `<div class="od-disp num"><span class="t">T20</span><span>S20</span><span class="d">D10</span></div><div class="od-keys">${[20, 1, 18, 4, 13, 6].map(n => `<i class="${n === 20 ? 'hold' : ''}">${n}</i>`).join('')}</div>`}</div>
      <p class="faint ob-note">${esc(t(OB.input === 'visit' ? 'ob.input.visit.sub' : 'ob.input.dart.sub'))}</p>
      <button class="btn primary ob-next" data-act="ob.finish">${icon('play')}${esc(t('ob.go'))}</button>`;
  }
  return `${head}<div class="page ob">${body}</div>`;
}
AFTER.welcome = () => {
  const n = $('#obName');
  if (n) {
    n.addEventListener('input', () => { if (OB) OB.name = n.value; });
    n.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); n.blur(); } });
  }
};
function obFinish(skip) {
  const P = S.profile, o = OB || {};
  P.ob = 1; P.news = NEWS_VER; P.coachTips = P.coachTips || 1;
  let start = 'one';
  if (!skip) {
    if (o.goal) P.goal = o.goal;
    if (o.lvl) { P.lvl = o.lvl; P.botAvg = OB_LVLS[o.lvl].bot; start = o.lvl !== 'beg' ? o.start : 'one'; }
    if (['exact', 'co', 'off'].includes(o.dbl)) P.settings.dblMode = o.dbl;
    if (o.input === 'visit' || o.input === 'dart') P.settings.defaultInput = o.input;
    const nm = cleanName(o.name);
    if (nm) P.name = nm;
  }
  OB = null;
  commit(); syncProfName();
  if (start === 'rec' && obRecLevel(P.lvl) > 1) skipTo(obRecLevel(P.lvl));
  if (start === 'test') { startGame(freeCfg('placement')); return; }
  if (!skip && P.goal === 'play') { openMatchSetup('mp'); return; }
  if (!skip && P.goal === 'bot') { openMatchSetup('bot'); return; }
  go('home');
}
/* Coach-Hinweise beim ersten Spiel (C1): nicht modal, über der Anzeige, das Deck bleibt bedienbar */
let coachStep = 0;
function coachTour() {
  if (noIntro() || S.profile.coachTips !== 1 || route !== 'game' || !G) return;
  const da = $('#layer .coach-tour'); if (da) { da.place(); return; }
  const steps = ['coach.t1', 'coach.t2', 'coach.t3'];
  const el = document.createElement('div');
  el.className = 'coach-tour'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', t('coach.title'));
  const draw = () => {
    el.innerHTML = `<span class="eyebrow">${icon('info')}${esc(t('coach.title'))} · ${coachStep + 1}/${steps.length}</span><p>${esc(t(steps[coachStep]))}</p>
      <div class="ct-acts"><button class="btn ghost small" data-ct="end">${esc(t('coach.skip'))}</button>${coachStep < steps.length - 1 ? `<button class="btn secondary small" data-ct="next">${esc(t('ob.next'))}</button>` : `<button class="btn secondary small" data-ct="end">${esc(t('coach.ok'))}</button>`}</div>`;
  };
  draw();
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-ct]'); if (!b) return;
    if (b.dataset.ct === 'next') { coachStep++; draw(); el.place(); return; }
    el.remove(); coachStep = 0; S.profile.coachTips = 2; commit();
  });
  // Schritt 1 erklärt die Restpunkte oben und steht darum unter ihnen, direkt über den Tasten. Die übrigen Schritte erklären die Tasten und stehen oben, damit die Eingabe sichtbar bleibt.
  // Neu messen, sobald sich die Ansicht ändert: Beim Kaltstart auf dem iPhone kommt der Abstand zur Kamera-Insel erst nach dem ersten Zeichnen, auch Drehen verschiebt alles.
  el.place = () => {
    const bar = $('#view .topbar'), main = $('#view .play-main'); if (!bar) return;
    const r = bar.getBoundingClientRect(), up = Math.round(r.bottom + 6);
    el.style.left = Math.round(r.left + r.width / 2) + 'px'; el.style.maxWidth = Math.round(Math.min(440, r.width - 24)) + 'px';   // erst die Breite, sie bestimmt die Höhe
    const low = main && !coachStep ? Math.round(Math.min(main.getBoundingClientRect().bottom, innerHeight - 6) - el.offsetHeight - 6) : 0;
    el.style.top = Math.max(up, low) + 'px';
  };
  $('#layer').appendChild(el); el.place();
  if (window.ResizeObserver) { const ro = new ResizeObserver(() => { if (el.isConnected) el.place(); else ro.disconnect(); }); ro.observe($('#view')); ro.observe(el); }
}
/* „Was ist neu“ (einmal für bestehende Nutzer) */
function newsHtml(prev) {
  const it = (ic, k) => `<li>${icon(ic)}<span><b>${esc(t('news.' + k))}</b>${esc(t('news.' + k + '.sub'))}</span></li>`;
  // Neuer Name immer; Phase K bis 10; Phase J bis 10; Phase I bis 8; Konto (nur PWA) bis 7, G bis 6; F, E, D und C nur für alle, die sie noch nicht gesehen haben (news < 6, < 5, < 4 bzw. < 3)
  const k11 = it('info', 'name') + ((prev || 0) < 11 ? it('flag', 'school') : '');
  let j = it('refresh', 'again');
  /*<pwa>*/j = it('back', BK.on ? 'back' : 'again') + (ACCT_ON ? it('users', 'friend') : '');/*</pwa>*/
  if ((prev || 0) >= 10) j = '';
  const i = (prev || 0) < 9 ? it('path', 'tab') + it('target', 'pick') + it('dumbbell', 'groups') : '';
  const g = (prev || 0) < 7 ? it('users', 'vs') : '';
  let h = '';
  /*<pwa>*/if (ACCT_ON && (prev || 0) < 8) h = it('refresh', 'acct');/*</pwa>*/
  const f = (prev || 0) < 6 ? it('info', 'lang') : '';
  const e = (prev || 0) < 5 ? it('scale', 'calib') + it('target', 'comp') + it('crown', 'master') : '';
  const d = (prev || 0) < 4 ? it('grid', 'modes') + it('swap', 'train') + it('ladder', 'lad') : '';
  const c = (prev || 0) < 3 ? it('home', 'nav') + it('calendar', 'plan') + it('users', 'prof') + it('chart', 'stats') + it('flag', 'goal') + it('sun', 'look') : '';
  return `<span class="eyebrow">${esc(t('news.eyebrow'))}</span><h2>${esc(t('news.title'))}</h2>
    <ul class="news-list">${k11}${j}${i}${h}${g}${f}${e}${d}${c}</ul>
    <div class="stack"><button class="btn primary" data-act="closeSheet">${esc(t('news.ok'))}</button></div>`;
}
/* Nach dem Zeichnen des Start-Screens: höchstens ein Sheet (Neuigkeiten vor Wochenreport) */
function homeIntro() {
  if (noIntro() || route !== 'home' || G || $('#layer .sheet, #layer .dlg')) return;
  const P = S.profile;
  if (!P.ob) return;
  if ((P.news || 0) < NEWS_VER) { const prev = P.news || 0; P.news = NEWS_VER; commit(); openSheet(newsHtml(prev), t('news.title')); return; }
  const wk = weekStart(dayKey());
  if (P.wk !== wk) {
    P.wk = wk; commit();
    const prev = addDays(wk, -7);
    if (periodSm(prev, addDays(prev, 6)).d > 0) openWeekly(prev);
  }
}

/* =========================================================
   UX-12: ERKLÄRUNGEN (Pills, Ränge) · F17: GLOSSAR · UX-20: HILFE & REGELN
   ========================================================= */
function rankBar(xp, small) {
  const r = rankInfo(xp);
  return `<div class="rank ${small ? 'small' : ''}"><div class="rank-h"><b>${esc(r.name)}</b><span class="faint">${r.next ? esc(t('rank.toNext', { have: fmtI(r.have), need: fmtI(r.need), next: r.next })) : esc(t('rank.max'))}</span></div>
    <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(r.p * 100)}" aria-label="${esc(t('rank.aria', { name: r.name }))}"><i style="width:${(r.p * 100).toFixed(1)}%"></i></div></div>`;
}
const GLOSS = ['avg', 'f9', 'dq', 'co', 'chance', 'h180', 'hf', 'ton', 'mpr', 'streak', 'stars', 'today', 'xp'];
function glossItem(k) {
  return `<div class="gloss-item"><h3>${esc(t('gl.' + k))}</h3><p>${esc(t('gl.' + k + '.d'))}</p>${('gl.' + k + '.r') in I18N.de ? `<p class="faint gl-r">${icon('info')}${esc(t('gl.' + k + '.r'))}</p>` : ''}</div>`;
}
function infoHtml(k) {
  const si = streakInfo(), ts = todaySm(), goal = S.profile.settings.dailyGoal;
  let extra = '';
  if (k === 'streak') extra = `<div class="info3"><div><b class="num">${si.cur}</b><span class="eyebrow">${esc(t('info.now'))}</span></div><div><b class="num">${si.best}</b><span class="eyebrow">${esc(t('info.best'))}</span></div><div><b class="num">${si.jokers}</b><span class="eyebrow">${esc(t('info.jokers'))}</span></div></div>`;
  if (k === 'today') extra = `<div class="info3"><div><b class="num">${fmtI(ts.d || 0)}</b><span class="eyebrow">${esc(t('info.darts'))}</span></div><div><b class="num">${goal}</b><span class="eyebrow">${esc(t('info.goal'))}</span></div><div><b class="num">${fmtI(ts.lv || 0)}</b><span class="eyebrow">${esc(t('info.levels'))}</span></div></div>`;
  if (k === 'stars') extra = `<div class="info3"><div><b class="num">${totalStars()}</b><span class="eyebrow">${esc(t('info.stars'))}</span></div><div><b class="num">${passedCount()}</b><span class="eyebrow">${esc(t('info.passed'))}</span></div><div><b class="num">${LEVELS.length * 3}</b><span class="eyebrow">${esc(t('info.max'))}</span></div></div>`;
  if (k === 'xp') extra = rankBar(S.profile.xp);
  return `<span class="eyebrow">${esc(t('info.eyebrow'))}</span><h2>${esc(t('gl.' + k))}</h2>${extra}
    <p class="info-p">${esc(t('gl.' + k + '.d'))}</p>${('gl.' + k + '.r') in I18N.de ? `<p class="faint gl-r">${icon('info')}${esc(t('gl.' + k + '.r'))}</p>` : ''}
    ${k === 'today' ? `<button class="btn secondary small" data-act="nav" data-arg="settings">${icon('settings')}${esc(t('info.changeGoal'))}</button>` : ''}
    <div class="stack" style="margin-top:12px"><button class="btn ghost" data-act="closeSheet">${esc(t('close'))}</button></div>`;
}
function helpHtml(k) {
  if (k === 'gloss') return `<span class="eyebrow">${esc(t('help.eyebrow'))}</span><h2>${esc(t('help.gloss'))}</h2><div class="gloss">${GLOSS.map(glossItem).join('')}</div>
    <div class="stack"><button class="btn ghost" data-act="closeSheet">${esc(t('close'))}</button></div>`;
  let tx = ('help.' + k + '.p') in I18N.de ? t('help.' + k + '.p') : '';
  /*<pwa>*/if (k === 'nav' && (/*<native>*/NV.on || /*</native>*/BK.on)) tx += '\n' + acT('help.back');/*</pwa>*/
  const paras = tx.split('\n').filter(Boolean).map(p => `<p>${esc(p)}</p>`).join('');
  return `<span class="eyebrow">${esc(t('help.eyebrow'))}</span><h2>${esc(t('help.' + k))}</h2><div class="help-text">${paras}</div>
    <div class="stack">${k === 'school' ? `<button class="btn primary" data-act="sch.open">${icon('flag')}${esc(t('help.school.go'))}</button><button class="btn secondary" data-act="sch.faults">${icon('info')}${esc(t('help.school.f'))}</button>` : ''}<button class="btn ghost" data-act="closeSheet">${esc(t('close'))}</button></div>`;
}
const glossBtn = k => `<button class="gl-btn" data-act="gloss" data-arg="${k}" aria-label="${esc(t('gl.aria', { name: t('gl.' + k) }))}">${icon('info')}</button>`;

/* =========================================================
   F05: TAGESPLAN · F13: TIPP-AKTIONEN UND FOLLOW-UP
   ========================================================= */
let PLAN_CACHE = null;
const PLAN_DARTS = m => m >= 15 ? 60 : m >= 10 ? 30 : 15;
/* Schwerpunkt aus Coach-Regeln bzw. Daten */
function planFocus() {
  const ids = coachRules().map(r => r.id);
  const has = id => ids.includes(id);
  if (has('t_double_weak') || has('t_fav_double')) return { m: 'drill', t: weakestDouble(), why: 'dbl' };
  if (has('t_bust') || has('t_odd_left')) return { m: 'random', r: [2, 40], why: 'finish' };
  if (has('t_bogey')) return { m: 'random', r: [101, 170], why: 'bogey' };
  if (has('t_switch19')) return { m: 'score100', tg: '19', why: 'nineteen' };
  if (has('t_26') || has('t_left_right') || has('t_consistency') || has('t_scoring_weak') || has('t_first9_drop')) return { m: 'score100', tg: '20', why: 'scoring' };
  const sm = periodSm(addDays(dayKey(), -29)), dp = dblPct(sm), a = avgOf(sm);
  if (dp && dp.a >= 20 && a != null && dp.p < a / 2) return { m: 'drill', t: weakestDouble(), why: 'dbl' };
  return dp && dp.a >= 20 && dp.p >= 30 ? { m: 'score100', tg: '20', why: 'scoring' } : { m: 'drill', t: weakestDouble(), why: 'dbl' };
}
function buildPlan(len) {
  const f = planFocus();
  const lvlB = min => ({ m: 'level', min });   // nach Level 300 geht es im Meister-Modus weiter
  const focus = min => { const o = { ...f, min }; if (o.m === 'drill') o.n = PLAN_DARTS(min); if (o.m === 'score100') o.n = min >= 15 ? 33 : 10; return o; };
  if (len === 10) return [focus(5), lvlB(5)];
  if (len === 40) return [{ m: 'warmup', min: 5 }, focus(15), { m: 'x01', min: 10 }, lvlB(10)];
  return [{ m: 'warmup', min: 5 }, focus(10), lvlB(5)];
}
/* Plan des Tages: stabil über den Tag (wird beim ersten Anzeigen erzeugt und gespeichert) */
function planToday() {
  const today = dayKey(), p = S.profile.plan;
  if (p && p.day === today) return p;
  if (PLAN_CACHE && PLAN_CACHE.day === today && PLAN_CACHE.pk === PKEY) return PLAN_CACHE;
  const len = p && [10, 20, 40].includes(p.len) ? p.len : 20;
  PLAN_CACHE = { day: today, len, ts: keyToDate(today).getTime(), b: buildPlan(len), pk: PKEY };
  return PLAN_CACHE;
}
function persistPlan() {
  const p = planToday();
  if (S.profile.plan === p) return;
  S.profile.plan = { day: p.day, len: p.len, ts: p.ts, b: p.b.map(x => ({ ...x })) };
  PLAN_CACHE = null; commit();
}
const PLAN_SESS = { level: s => s.mode === 'level', warmup: s => s.mode === 'warmup', drill: s => s.mode === 'drill' || s.mode === 'atc', score100: s => s.mode === 'score100',
  random: s => s.mode === 'random' || s.mode === 'ladder', x01: s => s.mode === 'x01' || s.mode === 'mp' || s.mode === 'bot', atc: s => s.mode === 'atc', bobs: s => s.mode === 'bobs', ladder: s => s.mode === 'ladder' };
/* Erledigt: je Block eine nicht abgebrochene Session des passenden Modus seit Planbeginn (jede Session zählt nur einmal) */
function planDone(p) {
  const today = dayKey(), used = new Set();
  const sess = S.sessions.filter(s => dayKey(s.ts) === today && s.ts >= p.ts - 1 && !(s.res && s.res.ab));
  return p.b.map(b => {
    const s = sess.find(x => !used.has(x.id) && (PLAN_SESS[b.m] || (() => false))(x));
    if (s) { used.add(s.id); return true; }
    return false;
  });
}
function planLabel(b) {
  switch (b.m) {
    case 'level': { const n = currentLevel(), L = lvl(n); return { ic: 'path', t: t('plan.level', { n, name: L.type === 'boss' ? loc(L.title) : TYPE_NAMES[L.type] }), s: t('plan.level.sub') }; }
    case 'warmup': return { ic: 'flame', t: t('plan.warmup'), s: t('plan.warmup.sub') };
    case 'drill': return { ic: 'ring', t: t('plan.drill', { d: b.t === 'BULL' ? 'Bull' : b.t, n: b.n }), s: t('plan.why.' + (b.why || 'dbl')) };
    case 'score100': return { ic: 'chart', t: t('plan.score', { tg: b.tg, n: b.n }), s: t('plan.why.' + (b.why || 'scoring')) };
    case 'random': return { ic: 'bolt', t: t('plan.random', { a: b.r[0], b: b.r[1] }), s: t('plan.why.' + (b.why || 'finish')) };
    case 'x01': return { ic: 'target', t: t('plan.x01'), s: t('plan.x01.sub') };
  }
  return { ic: 'target', t: b.m, s: '' };
}
function planCfg(b) {
  switch (b.m) {
    case 'level': return levelCfg(currentLevel());
    case 'warmup': return freeCfg('warmup');
    case 'drill': return freeCfg('drill', { target: b.t || 'D16', darts: b.n || 30 });
    case 'score100': return freeCfg('score100', { target: b.tg || '20', visits: b.n || 10 });
    case 'random': return freeCfg('random', { range: b.r || [2, 40] });
    default: return freeCfg('x01', { start: 501 });
  }
}
function planCard() {
  const p = planToday(), done = planDone(p), si = streakInfo(), ts = todaySm(), goal = S.profile.settings.dailyGoal;
  const open = done.indexOf(false), all = open < 0;
  const mins = sum(p.b.map(b => b.min));
  const rows = p.b.map((b, i) => {
    const L = planLabel(b);
    return `<li><button class="plan-row ${modeCls(b.m === 'drill' ? 'drill' : b.m)} ${done[i] ? 'done' : ''}" data-act="plan.go" data-arg="${i}">
      <span class="pr-ic">${icon(done[i] ? 'check' : L.ic)}</span><span class="pr-tx"><b>${esc(L.t)}</b><small>${esc(L.s)} · ${t('plan.min', { n: b.min })}</small></span>${done[i] ? `<span class="sr">${esc(t('plan.doneSr'))}</span>` : icon('chev')}</button></li>`;
  }).join('');
  const left = Math.max(0, goal - (ts.d || 0));
  return `<section class="card today-card">
    <div class="card-h"><span class="eyebrow">${icon('calendar')}${esc(t('plan.eyebrow', { n: mins }))}</span>
      <div class="seg mini" role="group" aria-label="${esc(t('plan.len'))}">${[10, 20, 40].map(n => `<button aria-pressed="${p.len === n}" data-act="plan.len" data-arg="${n}" aria-label="${esc(t('plan.lenAria', { n }))}">${n}′</button>`).join('')}</div></div>
    <h2>${esc(all ? t('plan.allDone') : t('plan.title'))}</h2>
    <p class="today-meta">${icon('flame')}<span>${esc(si.cur ? t('plan.streak', { n: si.cur }) : t('plan.streak0'))}</span><span class="dotsep">·</span><span>${esc(si.todayMet ? t('plan.goalMet') : t('plan.goalLeft', { n: left }))}</span></p>
    <ol class="plan-list">${rows}</ol>
    <button class="btn primary big-go" data-act="plan.go" data-arg="${all ? -1 : open}">${icon('play')}${esc(all ? t('plan.more') : t('plan.start'))}</button>
  </section>`;
}
/* Tipp → passende Übung („Jetzt üben“) */
const TIP_ACT = { t_26: { m: 'score100', tg: '19', n: 10 }, t_left_right: { m: 'score100', tg: '19', n: 10 }, t_switch19: { m: 'score100', tg: '19', n: 10 },
  t_fav_double: { m: 'drill', n: 30 }, t_double_weak: { m: 'bobs' }, t_scoring_weak: { m: 'score100', tg: '20', n: 33 }, t_first9_drop: { m: 'x01' },
  t_odd_left: { m: 'random', r: [2, 40] }, t_bogey: { m: 'random', r: [101, 170] }, t_bust: { m: 'random', r: [2, 40] }, t_consistency: { m: 'score100', tg: '20', n: 10 },
  ctx26: { m: 'score100', tg: '20', n: 10 }, t_level_stuck: { m: 'level' } };
function tipCfg(id) {
  const a = TIP_ACT[id];
  if (!a) return null;
  if (a.m === 'bobs') return freeCfg('bobs');
  if (a.m === 'drill') return freeCfg('drill', { target: weakestDouble(), darts: a.n });
  if (a.m === 'level') return levelCfg(currentLevel());
  return planCfg(a);
}
function tipBtn(id) { return TIP_ACT[id] ? `<button class="link-btn" data-act="tip.go" data-arg="${esc(id)}">${icon('play')}${esc(t('tip.go'))}</button>` : ''; }
/* F13: Bezugswert je Tipp, Follow-up nach 14 Tagen */
const TIP_METRIC = {
  t_26: { l: 'fu.26', f: sm => sm.sv >= 20 ? sm.n26 / sm.sv * 100 : null, pct: true, down: true },
  t_consistency: { l: 'fu.lo', f: sm => sm.sv >= 20 ? sm.lo / sm.sv * 100 : null, pct: true, down: true },
  t_double_weak: { l: 'fu.co', f: sm => sm.coD >= 10 ? sm.coL / sm.coD * 100 : null, pct: true },
  t_scoring_weak: { l: 'fu.avg', f: sm => sm.pd >= 90 ? avgOf(sm) : null },
  t_first9_drop: { l: 'fu.f9', f: sm => sm.f9n >= 3 && sm.pd >= 90 ? f9Of(sm) - avgOf(sm) : null, down: true },
  t_bust: { l: 'fu.bust', f: sm => sm.near >= 10 ? sm.bu / sm.near * 100 : null, pct: true, down: true },
  t_fav_double: { l: 'fu.dq', f: sm => { const d = dblPct(sm); return d && d.a >= 20 ? d.p : null; }, pct: true }
};
function tipRefSet(id) {
  const m = TIP_METRIC[id], now = Date.now(), r = S.tipRef[id];
  if (!m || (r && now - r[0] < 30 * 864e5)) return false;
  const v = m.f(periodSm(addDays(dayKey(), -29)));
  if (v == null || !isFinite(v)) return false;
  S.tipRef[id] = [now, Math.round(v * 10) / 10, 0];
  return true;
}
function tipFollowUp() {
  const now = Date.now();
  for (const id in S.tipRef) {
    const [ts, v, done] = S.tipRef[id], m = TIP_METRIC[id];
    if (done || !m || now - ts < 14 * 864e5 || now - ts > 21 * 864e5) continue;   // 14 Tage nach dem Tipp, eine Woche lang
    const cur = m.f(periodSm(addDays(dayKey(), -13)));
    if (cur == null || !isFinite(cur)) continue;
    const f = x => m.pct ? fmtP(x) : fmt(x);
    const better = m.down ? cur < v - 0.5 : cur > v + 0.5;
    const worse = m.down ? cur > v + 0.5 : cur < v - 0.5;
    const days = Math.round((now - ts) / 864e5);
    return { id, text: t(better ? 'fu.better' : worse ? 'fu.worse' : 'fu.same', { days, what: t(m.l), a: f(v), b: f(cur) }) };
  }
  return null;
}
/* Tipp für den Start-Screen: {id, text} (Follow-up hat Vorrang) */
function homeTipInfo() {
  const fu = tipFollowUp();
  if (fu) return { ...fu, fu: true };
  const la = lastActiveDays();
  if (la != null && la >= 3 && S.records.longestStreak && S.records.longestStreak.v >= 5) return { id: 'warm', text: t('tip.comeback') };
  const r = coachRules();
  if (r.length) return r[0];
  const d = Math.floor(Date.now() / 864e5);
  return { id: 'fact', text: t('fact.' + (d % FACT_N + 1)) };
}

/* =========================================================
   F14: EIGENE ZIELE MIT PROGNOSE
   ========================================================= */
const TGT_KINDS = ['avg', 'dbl', 'co', 'lvl'];
const tgtSm = () => periodSm(addDays(dayKey(), -29));
function tgtValue(k, sm) {
  if (k === 'lvl') return currentLevel();
  if (k === 'avg') return sm.pd >= 30 ? avgOf(sm) : null;
  if (k === 'co') return sm.coD >= 5 ? coPct(sm) : null;
  const d = dblPct(sm); return d && d.a >= 10 ? d.p : null;
}
const tgtFmt = (k, v) => v == null ? '–' : k === 'lvl' ? String(Math.round(v)) : k === 'avg' ? fmt(v) : fmtP(v);
/* Prognose: lineare Regression der Wochenwerte (letzte 6 Wochen) bzw. Level pro Woche (letzte 4 Wochen) */
function tgtForecast(tg) {
  const cur = tgtValue(tg.k, tgtSm());
  if (cur == null) return { cur, txt: t('goal.fc.nodata') };
  if (cur >= tg.v) return { cur, reached: true, txt: t('goal.fc.reached') };
  let slope = null;
  if (tg.k === 'lvl') {
    const since = Date.now() - 28 * 864e5;
    let n = 0; for (const k in S.levels) if (S.levels[k].passed && !S.levels[k].skipped && (S.levels[k].passedAt || 0) >= since) n++;
    slope = n / 4;
  } else {
    const pts = [];
    for (let w = 5; w >= 0; w--) {
      const to = addDays(dayKey(), -7 * w), sm = periodSm(addDays(to, -6), to), v = tgtValue(tg.k, sm);
      if (v != null) pts.push([5 - w, v]);
    }
    if (pts.length >= 3) {
      const mx = sum(pts.map(p => p[0])) / pts.length, my = sum(pts.map(p => p[1])) / pts.length;
      const sxx = sum(pts.map(p => (p[0] - mx) ** 2));
      slope = sxx > 0 ? sum(pts.map(p => (p[0] - mx) * (p[1] - my))) / sxx : null;
    }
  }
  if (slope == null) return { cur, txt: t('goal.fc.nodata') };
  if (slope <= 0.05) return { cur, txt: t('goal.fc.flat') };
  const weeks = (tg.v - cur) / slope;
  if (weeks > 104) return { cur, txt: t('goal.fc.flat') };
  const d = new Date(Date.now() + weeks * 7 * 864e5);
  const when = d.toLocaleDateString(LOCALE, { month: 'long', year: 'numeric' });
  const late = tg.by && dayKey(d.getTime()) > tg.by;
  return { cur, txt: late ? t('goal.fc.late', { when, by: fmtDate(keyToDate(tg.by).getTime()) }) : t('goal.fc.when', { when }) };
}
function goalCard() {
  const tg = S.profile.target;
  if (!tg) return `<button class="card goal-add" data-act="goal.open">${icon('flag')}<span><b>${esc(t('goal.add'))}</b><small>${esc(t('goal.add.sub'))}</small></span>${icon('chev')}</button>`;
  const fc = tgtForecast(tg), cur = fc.cur;
  const base = tg.base != null ? tg.base : cur;
  const p = cur == null ? 0 : fc.reached ? 1 : tg.v > base ? clamp((cur - base) / (tg.v - base), 0, 1) : 0;
  return `<section class="card goal-card ${fc.reached ? 'reached' : ''}">
    <div class="card-h"><span class="eyebrow">${icon('flag')}${esc(t('goal.eyebrow'))}</span><button class="link-btn" data-act="goal.open">${esc(t('goal.edit'))}</button></div>
    <div class="goal-row"><b class="num">${esc(t('goal.k.' + tg.k))} ${esc(tgtFmt(tg.k, tg.v))}</b>${tg.by ? `<span class="faint">${esc(t('goal.by', { date: fmtDate(keyToDate(tg.by).getTime()) }))}</span>` : ''}</div>
    <div class="bar goal-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(p * 100)}" aria-label="${esc(t('goal.aria'))}"><i style="width:${(p * 100).toFixed(1)}%"></i></div>
    <p class="goal-meta"><span>${esc(t('goal.now', { v: tgtFmt(tg.k, cur) }))}</span><span class="faint">${esc(fc.txt)}</span></p>
  </section>`;
}
let GOALD = null;
function goalSheetHtml() {
  const g = GOALD, cur = tgtValue(g.k, tgtSm());
  const step = g.k === 'lvl' ? 5 : 1;
  return `<span class="eyebrow">${esc(t('goal.eyebrow'))}</span><h2>${esc(t('goal.title'))}</h2>
    <div class="field"><span class="eyebrow">${esc(t('goal.kind'))}</span><div class="seg four" role="group">${TGT_KINDS.map(k => `<button aria-pressed="${g.k === k}" data-act="goal.k" data-arg="${k}">${esc(t('goal.k.' + k))}</button>`).join('')}</div></div>
    <div class="field"><span class="eyebrow">${esc(t('goal.value'))}</span>
      <div class="stepper"><button class="icon-btn" data-act="goal.step" data-arg="-${step}" aria-label="${esc(t('goal.less'))}">${icon('down')}</button><b class="num" id="goalVal">${esc(tgtFmt(g.k, g.v))}</b><button class="icon-btn" data-act="goal.step" data-arg="${step}" aria-label="${esc(t('goal.more'))}">${icon('up')}</button></div>
      <p class="faint" style="font-size:13px;margin-top:6px">${esc(t('goal.cur', { v: tgtFmt(g.k, cur) }))}</p></div>
    <div class="field"><label class="eyebrow" for="goalBy">${esc(t('goal.date'))}</label><input id="goalBy" type="date" value="${esc(g.by)}" min="${dayKey()}"></div>
    <div class="stack"><button class="btn primary" data-act="goal.save">${icon('check')}${esc(t('goal.save'))}</button>
      ${S.profile.target ? `<button class="btn danger small" data-act="goal.del">${esc(t('goal.del'))}</button>` : ''}
      <button class="btn ghost" data-act="closeSheet">${esc(t('cancel'))}</button></div>`;
}
function goalDefault(k) {
  const cur = tgtValue(k, tgtSm());
  if (k === 'lvl') return clamp(Math.ceil(((cur || 1) + 20) / 10) * 10, 2, LEVEL_MAX);
  if (k === 'avg') return clamp(Math.ceil(((cur || 35) + 5) / 5) * 5, 10, 120);
  return clamp(Math.ceil(((cur || 20) + 5) / 5) * 5, 1, 100);
}
function openGoal() {
  const tg = S.profile.target;
  GOALD = tg ? { k: tg.k, v: tg.v, by: tg.by } : { k: 'avg', v: goalDefault('avg'), by: '' };
  openSheet(goalSheetHtml(), t('goal.title'));
}
function goalRedraw() { const d = $('#goalBy'); if (d && GOALD) GOALD.by = d.value; sheetBody(goalSheetHtml()); }

/* =========================================================
   F06: WOCHENREPORT · F20: TRAININGSKALENDER
   ========================================================= */
/* Montag der Woche (lokale Zeit) */
function weekStart(k) { const d = keyToDate(k), wd = (d.getDay() + 6) % 7; return addDays(k, -wd); }
function weekData(mon) {
  const sun = addDays(mon, 6), sm = periodSm(mon, sun), sd = streakDays();
  let days = 0; for (let i = 0; i < 7; i++) { const x = sd[addDays(mon, i)]; if (x && x.d > 0) days++; }
  const t0 = keyToDate(mon).getTime(), t1 = keyToDate(addDays(sun, 1)).getTime();
  let lv = 0; for (const k in S.levels) { const L = S.levels[k]; if (L.passed && !L.skipped && L.passedAt >= t0 && L.passedAt < t1) lv++; }
  const recs = Object.keys(S.records).filter(k => RECORDS[k] && S.records[k].ts >= t0 && S.records[k].ts < t1);
  const dbls = ALL_DOUBLES.filter(x => sm.dbl[x] && sm.dbl[x][0] >= 5).map(x => ({ x, p: sm.dbl[x][1] / sm.dbl[x][0] * 100, a: sm.dbl[x][0] })).sort((a, b) => b.p - a.p);
  return { mon, sun, sm, days, lv, recs, dbls };
}
let WEEK = null;
function weeklyHtml() {
  const mon = WEEK, A = weekData(mon), B = weekData(addDays(mon, -7));
  const cs = coStat(A.sm), csB = coStat(B.sm), dp = dblPct(A.sm), dpB = dblPct(B.sm);
  const row = (k, v, pv, d = 1, unit = '', goodUp = true) => {
    const dl = v != null && pv != null ? v - pv : null;
    const pill = dl != null && Math.abs(dl) >= (d ? 0.05 : 0.5) ? `<span class="pill ${(goodUp ? dl > 0 : dl < 0) ? 'up' : 'down'}">${icon(dl > 0 ? 'up' : 'down')}${dl > 0 ? '+' : '−'}${fmt(Math.abs(dl), d)}${unit}</span>` : `<span class="pill">±0</span>`;
    return `<li><span>${esc(t('wk.' + k))}</span><b class="num">${v == null ? '–' : fmt(v, d) + unit}</b>${pv == null || v == null ? '<span></span>' : pill}<small>${esc(t('wk.' + k + '.x'))}</small></li>`;
  };
  const thisWeek = weekStart(dayKey());
  const first = Object.keys(streakDays()).filter(k => streakDays()[k].d > 0).sort()[0];
  let since = '';
  if (first) {
    const f30 = periodSm(first, addDays(first, 29)), l30 = periodSm(addDays(dayKey(), -29));
    if (addDays(first, 29) < addDays(dayKey(), -29) && f30.pd >= 90 && l30.pd >= 90) {
      const d = avgOf(l30) - avgOf(f30);
      since = `<section class="since"><span class="eyebrow">${esc(t('wk.since'))}</span><b class="num ${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '+' : '−'}${fmt(Math.abs(d))}</b><span>${esc(t('wk.since.sub', { a: fmt(avgOf(f30)), b: fmt(avgOf(l30)) }))}</span></section>`;
    }
  }
  return `<span class="eyebrow">${esc(t('wk.eyebrow'))}</span><h2>${esc(t('wk.title'))}</h2>
    <div class="seg" role="group" aria-label="${esc(t('wk.which'))}"><button aria-pressed="${mon !== thisWeek}" data-act="wk.week" data-arg="${addDays(thisWeek, -7)}">${esc(t('wk.last'))}</button><button aria-pressed="${mon === thisWeek}" data-act="wk.week" data-arg="${thisWeek}">${esc(t('wk.this'))}</button></div>
    <p class="faint wk-range">${esc(fmtDayShort(A.mon))} – ${esc(fmtDayShort(A.sun))} · ${esc(t('wk.vs'))}</p>
    <ul class="wk-list">
      ${row('darts', A.sm.d, B.sm.d, 0)}
      ${row('days', A.days, B.days, 0)}
      ${row('avg', avgOf(A.sm), avgOf(B.sm))}
      ${row(cs.ch ? 'chance' : 'co', cs.v, csB.v, 0, t('u.pct', { n: '' }))}
      ${row('dq', dp && dp.p, dpB && dpB.p, 0, t('u.pct', { n: '' }))}
      ${row('lv', A.lv, B.lv, 0)}
    </ul>
    ${A.dbls.length ? `<p class="wk-dbl">${esc(t('wk.dbl', { best: A.dbls[0].x, bp: fmt(A.dbls[0].p, 0), worst: A.dbls[A.dbls.length - 1].x, wp: fmt(A.dbls[A.dbls.length - 1].p, 0) }))}</p>` : ''}
    ${A.recs.length ? `<p class="wk-rec">${icon('trophy')}${esc(t('wk.recs', { list: A.recs.map(k => RECORDS[k].label).join(', ') }))}</p>` : ''}
    ${since}
    <div class="stack" style="margin-top:12px">${typeof shareBtn === 'function' ? shareBtn('week') : ''}<button class="btn ghost" data-act="closeSheet">${esc(t('close'))}</button></div>`;
}
function openWeekly(mon) { WEEK = mon || addDays(weekStart(dayKey()), -7); openSheet(weeklyHtml(), t('wk.title')); }
/* Kalender: 12 Wochen, Spalten = Wochen, Zeilen = Mo–So; Farbe nach Darts pro Tag */
const CAL_LV = d => d <= 0 ? 0 : d < 50 ? 1 : d < 150 ? 2 : d < 300 ? 3 : 4;
function calendarCard() {
  const sd = streakDays(), today = dayKey(), start = addDays(weekStart(today), -77);
  let cells = '', days = 0, darts = 0;
  for (let w = 0; w < 12; w++) for (let d = 0; d < 7; d++) {
    const k = addDays(start, w * 7 + d), x = sd[k], n = x ? x.d : 0, fut = k > today;
    if (n > 0 && !fut) { days++; darts += n; }
    cells += `<i class="l${fut ? 'f' : CAL_LV(n)}${k === today ? ' now' : ''}" style="grid-column:${w + 2};grid-row:${d + 1}" data-k="${k}"></i>`;
  }
  const lbl = ['mo', '', 'we', '', 'fr', '', 'su'].map(k => k && t('wd.' + k)).map((l, i) => `<em style="grid-row:${i + 1}">${l}</em>`).join('');
  return `<section class="card chart-card cal-card"><div class="card-h"><span class="eyebrow">${icon('calendar')}${esc(t('cal.title'))}</span><span class="pill">${esc(t('cal.sum', { n: days }))}</span></div>
    <div class="cal" id="cal" role="img" aria-label="${esc(t('cal.aria', { d: days, n: fmtI(darts) }))}">${lbl}${cells}</div>
    <div class="cal-legend" aria-hidden="true">${esc(t('cal.less'))}<i class="l0"></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i>${esc(t('cal.more'))}</div>
    <p class="cal-info faint" id="calInfo" aria-live="polite">${esc(t('cal.tap'))}</p></section>`;
}
function calInfo(k) {
  const x = streakDays()[k] || { d: 0, lv: 0 }, d = keyToDate(k);
  const wd = d.toLocaleDateString(LOCALE, { weekday: 'short' });
  return t('cal.day', { day: wd + ' ' + fmtDayShort(k), d: fmtI(x.d), lv: x.lv || 0 });
}

/* =========================================================
   UX-15: AUFNAHME-CHART UND COACH-SATZ IM ERGEBNIS
   ========================================================= */
function visitBars(vals) {
  if (!vals || vals.length < 2) return '';
  const W = 320, H = 92, n = vals.length, bw = W / n, gap = Math.min(4, bw * 0.25);
  const bars = vals.map((v, i) => {
    const b = v < 0, s = b ? 0 : v, h = b ? 6 : Math.max(3, s / 180 * (H - 18));
    const cls = b ? 'b' : s === 180 ? 'c180' : s >= 140 ? 'c140' : s >= 100 ? 'c100' : '';
    return `<rect class="${cls}" x="${(i * bw + gap / 2).toFixed(1)}" y="${(H - h).toFixed(1)}" width="${(bw - gap).toFixed(1)}" height="${h.toFixed(1)}" rx="2"/>`;
  }).join('');
  const grid = [60, 100, 140].map(v => `<line x1="0" x2="${W}" y1="${(H - v / 180 * (H - 18)).toFixed(1)}" y2="${(H - v / 180 * (H - 18)).toFixed(1)}"/>`).join('');
  const sc = vals.filter(v => v >= 0);
  return `<section class="card visits-card"><div class="card-h"><span class="eyebrow">${icon('chart')}${esc(t('res.visits', { n: vals.length }))}</span><span class="vleg" aria-hidden="true"><i class="c100"></i>100+<i class="c140"></i>140+<i class="c180"></i>180</span></div>
    <svg class="vbars" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(t('res.visits.aria', { n: vals.length, max: sc.length ? Math.max(...sc) : 0 }))}"><g class="vgrid">${grid}</g>${bars}</svg></section>`;
}
/* Ein Satz Coach-Feedback aus dieser Runde (Zahlen statt Lob) + passende Übung */
function coachLine(vals, legType) {
  const v = (vals || []).filter(x => x >= 0), n = v.length;
  if (n < 4) return null;
  const busts = vals.filter(x => x < 0).length;
  const f9 = n >= 6 ? sum(v.slice(0, 3)) / 3 : null, rest = n >= 6 ? sum(v.slice(3)) / (n - 3) : null;
  const lo = v.filter(x => x < 26).length / n;
  const a = sum(v) / n, a30 = avgOf(periodSm(addDays(dayKey(), -29)));
  if (legType && busts >= 2) return { id: 't_bust', text: t('cl.bust', { n: busts }) };
  if (f9 != null && f9 - rest >= 12) return { id: 't_first9_drop', text: t('cl.f9', { a: fmt(f9), b: fmt(rest) }) };
  if (lo >= 0.3) return { id: 't_consistency', text: t('cl.lo', { p: fmt(lo * 100, 0) }) };
  if (a30 != null && a >= a30 + 3) return { id: '', text: t('cl.up', { a: fmt(a), b: fmt(a30) }) };
  if (a30 != null && a <= a30 - 5) return { id: 't_scoring_weak', text: t('cl.down', { a: fmt(a), b: fmt(a30) }) };
  return { id: '', text: t('cl.solid', { a: fmt(a) }) };
}
function coachLineHtml(cl) {
  if (!cl) return '';
  return `<section class="card tip-card coach cl-card">${icon('info')}<div><span class="t">${esc(t('res.coach'))}</span><p>${esc(cl.text)}</p>${cl.id ? tipBtn(cl.id) : ''}</div></section>`;
}

/* =========================================================
   F07: ERGEBNIS TEILEN – Text (überall) und Bild (nur PWA, Canvas → Teilen-Menü)
   ========================================================= */
function shareText(kind) {
  if (kind === 'week') {
    const A = weekData(WEEK || weekStart(dayKey())), cs = coStat(A.sm);
    return t('share.week', { range: fmtDayShort(A.mon) + '–' + fmtDayShort(A.sun), d: fmtI(A.sm.d), days: A.days, avg: fmt(avgOf(A.sm)), co: cs.v != null ? fmtP(cs.v) : '–' });
  }
  const R = RES;
  if (!R) return '';
  if (R.cfg.type === 'match') {
    const ms = R.match || [];
    return t('share.match', { title: loc(R.cfg.title), fmt: formatText(R.cfg.params), line: ms.map(m => `${pn(m)}${m.w ? ' ★' : ''} ${avgT(fmt(m.avg))} · ${m.legs}`).join(' | ') });
  }
  const a = avgOf(R.sm);
  return t('share.solo', { title: R.cfg.src === 'level' ? t('lvl.eb', { a: R.cfg.n, b: loc(R.cfg.title) }) : loc(R.cfg.title), res: loc(R.label) || '', avg: a != null ? ' · ' + avgT(fmt(a)) : '', d: R.sm.d });
}
async function copyShareText(kind) {
  const txt = shareText(kind) + '\n' + t('share.tag');
  try { await navigator.clipboard.writeText(txt); toast(esc(t('share.copied'))); }
  catch (e) { openSheet(`<span class="eyebrow">${esc(t('share.copy'))}</span><textarea readonly aria-label="${esc(t('share.copy'))}">${esc(txt)}</textarea><div class="stack" style="margin-top:12px"><button class="btn ghost" data-act="closeSheet">${esc(t('close'))}</button></div>`, t('share.copy')); }
}
/*<pwa>*/
/* Teilen-Knopf (PWA): Bild über das Teilen-Menü, sonst Text teilen, sonst Text kopieren */
function shareBtn(kind) {
  if (IS_ARTIFACT) return '';
  return `<button class="btn secondary small" data-act="share.go" data-arg="${kind}">${icon('share')}${esc(t('share.btn'))}</button>`;
}
function shareCanvas(kind) {
  const W = 1080, H = 1350, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  if (!g) return null;
  const bg = g.createRadialGradient(W / 2, -100, 40, W / 2, 200, 900);
  bg.addColorStop(0, '#2A2A1E'); bg.addColorStop(1, '#0D1110');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const F = (w, s) => `${w} ${s}px 'Barlow Condensed', 'Arial Narrow', sans-serif`;
  g.fillStyle = '#E9B44C'; g.font = F(800, 64); g.fillText('OCHE', 80, 130);
  g.fillStyle = '#8A918A'; g.font = F(600, 34); g.fillText(fmtDate(Date.now()), W - 80 - g.measureText(fmtDate(Date.now())).width, 130);
  const R = RES, lines = [];
  let title = '', big = '', bigL = '';
  if (kind === 'week') {
    const A = weekData(WEEK || weekStart(dayKey())), cs = coStat(A.sm), dp = dblPct(A.sm);
    title = t('wk.title'); big = fmt(avgOf(A.sm)); bigL = t('gl.avg');
    lines.push([t('wk.darts'), fmtI(A.sm.d)], [t('wk.days'), String(A.days)], [cs.l, cs.v != null ? fmtP(cs.v) : '–'], [t('wk.dq'), dp ? fmtP(dp.p) : '–']);
  } else if (R && R.cfg.type === 'match') {
    title = loc(R.cfg.title); const me = (R.match || []).find(m => m.k === 'me') || (R.match || [])[0] || {};
    big = R.aborted ? '–' : loc(R.label) || ''; bigL = formatText(R.cfg.params);
    for (const m of (R.match || []).slice(0, 4)) lines.push([pn(m) + (m.w ? ' ★' : ''), `${avgT(fmt(m.avg))} · ${m.legs}`]);
    if (me.hf) lines.push([t('gl.hf'), String(me.hf)]);
  } else if (R) {
    title = R.cfg.src === 'level' ? t('lvl.eb', { a: R.cfg.n, b: loc(R.cfg.title) }) : loc(R.cfg.title);
    big = loc(R.label) || '–'; bigL = R.cfg.src === 'level' ? '★'.repeat(R.stars || 0) : '';
    const sm = R.sm, a = avgOf(sm), dp = dblPct(sm);
    lines.push([t('info.darts'), fmtI(sm.d)]);
    if (a != null) lines.push([t('gl.avg'), fmt(a)]);
    if (dp) lines.push([t('gl.dq'), fmtP(dp.p)]);
    if (sm.hf) lines.push([t('gl.hf'), String(sm.hf)]);
  }
  g.fillStyle = '#EEE9DD'; g.font = F(700, 60);
  g.fillText(String(title).toUpperCase().slice(0, 28), 80, 300);
  g.fillStyle = '#E9B44C'; g.font = F(800, 200); g.fillText(String(big).slice(0, 14), 72, 540);
  g.fillStyle = '#B3B7AE'; g.font = F(600, 44); g.fillText(String(bigL).slice(0, 40), 80, 610);
  lines.slice(0, 5).forEach(([l, v], i) => {
    const y = 760 + i * 110;
    g.fillStyle = '#151A18'; g.fillRect(80, y - 70, W - 160, 92);
    g.fillStyle = '#8A918A'; g.font = F(600, 40); g.fillText(String(l).toUpperCase().slice(0, 26), 110, y - 10);
    g.fillStyle = '#EEE9DD'; g.font = F(800, 56); const vw = g.measureText(v).width; g.fillText(v, W - 110 - vw, y - 6);
  });
  g.fillStyle = '#44C487'; g.fillRect(80, H - 120, 60, 8);
  g.fillStyle = '#8A918A'; g.font = F(600, 34); g.fillText(t('share.tag'), 160, H - 106);
  return cv;
}
async function shareGo(kind) {
  const txt = shareText(kind) + '\n' + t('share.tag');
  try {
    const cv = shareCanvas(kind);
    const blob = cv && await new Promise(r => cv.toBlob(r, 'image/png'));
    if (blob && typeof File === 'function' && navigator.canShare && navigator.share) {
      const f = new File([blob], 'oche-' + dayKey() + '.png', { type: 'image/png' });
      if (navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], text: txt }); return 'image'; }
    }
    if (navigator.share) { await navigator.share({ text: txt }); return 'text'; }
  } catch (e) { if (e && e.name === 'AbortError') return 'abort'; }
  await copyShareText(kind);
  return 'copy';
}
/* F18: festen Trainingstermin als Kalender-Datei (.ics) teilen bzw. speichern */
const ICS = { days: ['MO', 'WE', 'FR'], time: '19:00' };
function reminderRow() {
  if (IS_ARTIFACT) return '';
  return `<div class="set-row"><span>${esc(t('ics.row'))}<small class="set-sub">${esc(t('ics.row.sub'))}</small></span><button class="btn secondary small" data-act="ics.open">${icon('calendar')}${esc(t('ics.btn'))}</button></div>`;
}
function icsSheetHtml() {
  const D = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'].map(k => [k, t('wd.' + k.toLowerCase())]);
  return `<span class="eyebrow">${esc(t('ics.eyebrow'))}</span><h2>${esc(t('ics.title'))}</h2><p class="muted sheet-intro">${esc(t('ics.intro'))}</p>
    <div class="field"><span class="eyebrow">${esc(t('ics.days'))}</span><div class="day-pick" role="group">${D.map(([k, l]) => `<button aria-pressed="${ICS.days.includes(k)}" data-act="ics.day" data-arg="${k}">${l}</button>`).join('')}</div></div>
    <div class="field"><label class="eyebrow" for="icsTime">${esc(t('ics.time'))}</label><input id="icsTime" type="time" value="${esc(ICS.time)}"></div>
    <div class="stack"><button class="btn primary" data-act="ics.save" ${ICS.days.length ? '' : 'disabled'}>${icon('calendar')}${esc(t('ics.save'))}</button><button class="btn ghost" data-act="closeSheet">${esc(t('cancel'))}</button></div>`;
}
function icsText() {
  const [hh, mm] = (/^\d{2}:\d{2}$/.test(ICS.time) ? ICS.time : '19:00').split(':').map(Number);
  const d = new Date(); d.setHours(hh, mm, 0, 0);
  const p2 = n => String(n).padStart(2, '0');
  const loc = x => `${x.getFullYear()}${p2(x.getMonth() + 1)}${p2(x.getDate())}T${p2(x.getHours())}${p2(x.getMinutes())}00`;
  const end = new Date(d.getTime() + 30 * 6e4), now = new Date();
  const utc = x => `${x.getUTCFullYear()}${p2(x.getUTCMonth() + 1)}${p2(x.getUTCDate())}T${p2(x.getUTCHours())}${p2(x.getUTCMinutes())}${p2(x.getUTCSeconds())}Z`;
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Oche//Dart-Training//DE', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    'UID:oche-' + uid() + '@oche.local', 'DTSTAMP:' + utc(now), 'DTSTART:' + loc(d), 'DTEND:' + loc(end),
    'RRULE:FREQ=WEEKLY;BYDAY=' + ICS.days.join(','), 'SUMMARY:' + t('ics.summary'), 'DESCRIPTION:' + t('ics.desc'),
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + t('ics.summary'), 'TRIGGER:-PT10M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n') + '\r\n';
}
/*</pwa>*/

/* =========================================================
   AKTIONEN
   ========================================================= */
const C_ACT = {
  'ob.goal': g => { if (!OB) obInit(); OB.goal = g; OB.step = 1; render(); },
  'ob.lvl': l => { if (!OB) obInit(); OB.lvl = l; render(); },
  'ob.set': kv => { const [k, v] = kv.split('='); if (OB && ['start', 'dbl', 'input'].includes(k)) { OB[k] = v; const n = $('#obName'); if (n) OB.name = n.value; render(); } },
  'ob.next': () => { if (!OB) obInit(); if (OB.step === 1 && !OB.lvl) return; OB.step = Math.min(2, OB.step + 1); $('#view').scrollTop = 0; render(); },
  'ob.back': () => { if (!OB) obInit(); const n = $('#obName'); if (n) OB.name = n.value; OB.step = Math.max(0, OB.step - 1); render(); },
  'ob.skip': () => obFinish(true),
  'ob.finish': () => { const n = $('#obName'); if (n && OB) OB.name = n.value; obFinish(false); },
  info: k => openSheet(infoHtml(k), t('gl.' + k)),
  gloss: k => openSheet(infoHtml(k), t('gl.' + k)),
  help: k => openSheet(helpHtml(k), t(k === 'gloss' ? 'help.gloss' : 'help.' + k)),
  'plan.go': i => {
    persistPlan();
    const p = planToday();
    i = +i;
    const b = i >= 0 ? p.b[i] : null;
    startGame(b ? planCfg(b) : levelCfg(currentLevel()));
  },
  'plan.len': n => {
    n = +n; if (![10, 20, 40].includes(n)) return;
    const old = planToday();
    S.profile.plan = { day: dayKey(), len: n, ts: old.ts, b: buildPlan(n) }; PLAN_CACHE = null; commit(); render();
  },
  'tip.go': id => { const c = tipCfg(id); if (c) startGame(c); },
  'tip.ok': id => { if (S.tipRef[id]) { S.tipRef[id][2] = 1; commit(); render(); } },
  'goal.open': () => openGoal(),
  'goal.k': k => { if (!GOALD || !TGT_KINDS.includes(k)) return; GOALD.k = k; GOALD.v = goalDefault(k); goalRedraw(); },
  'goal.step': d => {
    if (!GOALD) return;
    const lim = { avg: [10, 120], co: [1, 100], dbl: [1, 100], lvl: [2, LEVEL_MAX] }[GOALD.k];
    GOALD.v = clamp(Math.round((GOALD.v + +d) * 10) / 10, lim[0], lim[1]); goalRedraw();
  },
  'goal.save': () => {
    if (!GOALD) return;
    const d = $('#goalBy'), by = d && DAY_RE.test(d.value) && d.value >= dayKey() ? d.value : '';
    const tg = cleanTarget({ k: GOALD.k, v: GOALD.v, by, ts: Date.now(), base: tgtValue(GOALD.k, tgtSm()) });
    if (!tg) return;
    S.profile.target = tg; commit(); closeLayer(); render(); toast(esc(t('goal.saved')));
  },
  'goal.del': () => { S.profile.target = null; commit(); closeLayer(); render(); },
  'wk.open': () => openWeekly(),
  'wk.week': w => { if (!DAY_RE.test(w)) return; WEEK = w; sheetBody(weeklyHtml()); },
  'share.copy': k => copyShareText(k),
  'share.go': k => { if (typeof shareGo === 'function') shareGo(k); else copyShareText(k); },
  'ics.open': () => { if (typeof icsSheetHtml === 'function') openSheet(icsSheetHtml(), t('ics.title')); },
  'ics.day': k => { if (typeof icsSheetHtml !== 'function') return; const tm = $('#icsTime'); if (tm) ICS.time = tm.value; ICS.days = ICS.days.includes(k) ? ICS.days.filter(x => x !== k) : ICS.days.concat(k); sheetBody(icsSheetHtml()); },
  'ics.save': async () => {
    if (typeof icsText !== 'function') return;
    const tm = $('#icsTime'); if (tm && /^\d{2}:\d{2}$/.test(tm.value)) ICS.time = tm.value;
    if (!ICS.days.length) return;
    const r = await saveFile('oche-training.ics', icsText(), t('ics.title'), 'text/calendar');
    if (r && r !== 'abort') { closeLayer(); toast(esc(t('ics.done'))); }
  },
  'path.chap': c => { c = +c; if (pathOpen.has(c)) pathOpen.delete(c); else pathOpen.add(c); const v = $('#view'), y = v.scrollTop; render(); v.scrollTop = y; },
  'path.mine': () => { const n = currentLevel(); pathOpen.add(chapterOf(n)); render(); scrollToNode(n, true); },
  'play.last': () => { playLast(); if (G) goT = performance.now(); }   // zweiter Tipp eines Doppel-Tipps darf im Spiel keinen Dart eintragen
};

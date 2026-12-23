/* =========================================================
   TECHNIK-SCHULE UND FEHLERHILFE (Phase K)
   Route „school“ mit eigenem Stapel SCH: jede Seite {v, id, y} (Übersicht, Lektion, Auswahl der Fehlerhilfe, Fehlerbild); „Zurück“ nimmt genau
   eine Seite weg, unter der ersten liegt schFrom. Texte: i18n_school.js, Belege: dev/docs/technik-quellen.md.
   Übungen sind ein eigener Modus „tech“ aus vorhandenen Bausteinen (Zielwurf wie beim Aufwärmen). Er schreibt nie Punkte oder Doppel-Versuche ins
   Protokoll: Average, Doppelquote, Rekorde, Coach-Tipps und Tagesplan bleiben unberührt; Darts zählen wie im Training (1 XP je Dart, Tagesziel).
   ========================================================= */
/* f = Zeichnung hängt von der Wurfhand ab; ex = Übung: [Ziel, Darts], mehrere = Etappen */
const LESSONS = [
  { id: 'setup', g: 1, ic: 'flag', f: 1, ex: [['20', 9]] },
  { id: 'stance', g: 1, ic: 'users', f: 1, ex: [['20', 15]] },
  { id: 'grip', g: 1, ic: 'dart', f: 1, ex: [['19', 15]] },
  { id: 'throw', g: 1, ic: 'route', f: 1, ex: [['20', 15]] },
  { id: 'release', g: 2, ic: 'clock', f: 1, ex: [['20', 15]] },
  { id: 'follow', g: 2, ic: 'swap', f: 1, ex: [['20', 15]] },
  { id: 'aim', g: 2, ic: 'target', f: 1, ex: [['BULL', 15]] },
  { id: 'routine', g: 2, ic: 'refresh', f: 1, ex: [['20', 6], ['19', 6], ['18', 6]] },
  { id: 'group', g: 2, ic: 'layers', ex: [['20', 18]] },
  { id: 'switch', g: 3, ic: 'grid', ex: [['20', 6], ['19', 6], ['18', 6]] },
  { id: 'double', g: 3, ic: 'ring', ex: [['D16', 6], ['D8', 6], ['D4', 6]] },
  { id: 'practice', g: 3, ic: 'calendar', ex: [['20', 6], ['D16', 6], ['19', 6], ['BULL', 6]] }
];
const LESSON_IDS = LESSONS.map(l => l.id);
const lessonOf = id => LESSONS.find(l => l.id === id) || null;
/* Fehlerbilder: l = passende Lektionen, die Übung gehört zur ersten. Seiten hängen von der Wurfhand ab (schCauses). */
const FAULTS = [['low', ['follow', 'release']], ['high', ['release', 'throw']], ['left', ['follow', 'aim']], ['right', ['follow', 'aim']], ['spread', ['group', 'grip']],
  ['stick', ['throw']], ['wobble', ['grip', 'release']], ['third', ['routine', 'switch']], ['dbl', ['double', 'routine']], ['pain', []]];
const faultOf = id => FAULTS.find(f => f[0] === id) || null;

/* ---------- Daten: profile.tech = { hand, handTs, done: {Lektion: ±Zeit}, off } ----------
   done: positiv = erledigt, negativ = wieder geöffnet; je Lektion gilt der spätere Eintrag. Unbekannte Kennungen bleiben erhalten (neuere App-Version). */
const techOf = () => S.profile.tech;
const schIsDone = id => (techOf().done[id] || 0) > 0;
const schCount = () => LESSON_IDS.filter(schIsDone).length;
const schNext = () => LESSONS.find(l => !schIsDone(l.id)) || null;
const schHand = () => techOf().hand;
function schToggle(id) {
  const d = techOf().done, old = d[id] || 0;
  d[id] = (old > 0 ? -1 : 1) * Math.min(Math.max(Date.now(), Math.abs(old) + 1), 8e15 - 1);   // auch bei falsch gehender Uhr eines anderen Geräts gilt der letzte Tipp
  commit();
}
/* Platzhalter für Seitenangaben */
function schVars(x) {
  const l = schHand() === 'l', side = left => t('sch.hand.' + (left ? 'l' : 'r')), adj = left => t('sch.hand.' + (left ? 'la' : 'ra'));
  const o = { w: side(l), g: side(!l), wa: adj(l), ga: adj(!l) };
  return x === 'left' || x === 'right' ? { ...o, d: side(x === 'left'), o: side(x !== 'left') } : o;
}

/* ---------- Seiten ---------- */
let SCH = [], schFrom = 'train';
const schTop = () => SCH[SCH.length - 1] || null;
const schDepth = () => (schFrom === 'home' ? 0 : 1) + (SCH.length || 1);   // Tiefe für back.js
function schShow(y = 0) {
  go('school'); $('#view').scrollTop = y; goT = performance.now();   // goT: der zweite Tipp eines Doppel-Tipps löst auf der neuen Seite nichts aus
  const h = $('#view h1'); if (h) h.focus({ preventScroll: true });   // Vorlesen beginnt auf der neuen Seite
}
/* Seite öffnen. fresh = Einstieg von außerhalb der Schule */
function schOpen(v, id, fresh) {
  if (route !== 'school') { if (fresh) { SCH = []; schFrom = ['home', 'train', 'settings'].includes(route) ? route : 'train'; } }
  else if (schTop()) schTop().y = $('#view').scrollTop;
  const at = SCH.findIndex(p => p.v === v && p.id === id);   // schon offen: dorthin zurück, statt den Stapel wachsen zu lassen
  if (at >= 0) SCH.length = at + 1; else SCH.push({ v, id, y: 0 });
  schShow();
}
function schBack() {
  SCH.pop();
  if (!SCH.length) { go(schFrom); goT = performance.now(); return; }
  schShow(schTop().y || 0);
}
/* Nach der Übung: dorthin, wo sie gestartet wurde; nach einem Neuladen zur Lektion */
function schStack(k) { if (!SCH.length) { schFrom = 'train'; SCH = [{ v: 'list', y: 0 }, { v: 'lesson', id: lessonOf(k) ? k : 'setup', y: 0 }]; } }
function schReturn(k) {
  schStack(k);
  schShow(schTop().y || 0);
}

/* ---------- Ansichten ---------- */
const schT = (id, k) => t('sch.' + id + '.' + k, schVars());
const schSplit = s => { const i = s.indexOf('|'); return [s.slice(0, i), s.slice(i + 1)]; };
const schHead = (eb, h, act = 'sch.back') => `<header class="topbar m-train sch-top"><button class="icon-btn" data-act="${act}" aria-label="${esc(t('back'))}">${icon('back')}</button><div class="title"><span class="eyebrow">${esc(eb)}</span><h1 tabindex="-1">${esc(h)}</h1></div></header>`;
const schHandSeg = () => `<div class="sch-hand"><span id="schHand">${esc(t('sch.hand'))}</span><div class="seg" role="group" aria-labelledby="schHand">${['l', 'r'].map(h => `<button aria-pressed="${schHand() === h}" data-act="sch.hand" data-arg="${h}">${esc(t('sch.hand.' + h))}</button>`).join('')}</div></div>`;
const schSrc = txt => `<details class="more sch-src"><summary>${esc(t('sch.src'))}${icon('down')}</summary><p>${esc(txt)}</p></details>`;
function schRow(l) {
  const d = schIsDone(l.id), nx = schNext();
  return `<button class="train-item m-train sch-row ${d ? 'done' : ''}" data-act="sch.lesson" data-arg="${l.id}"><span class="ti-icon">${icon(d ? 'check' : l.ic)}</span>
    <span class="ti-body"><b>${esc(schT(l.id, 't'))}</b><small>${esc(schT(l.id, 's'))}</small>${d ? `<span class="sr">${esc(t('sch.done'))}</span>` : nx === l ? `<span class="pill brass">${esc(t('sch.next'))}</span>` : ''}</span><span class="ti-best">${icon('chev')}</span></button>`;
}
const schFaultBtn = () => `<button class="train-item m-party" data-act="sch.faults"><span class="ti-icon">${icon('info')}</span><span class="ti-body"><b>${esc(t('sf.title'))}</b><small>${esc(t('sf.train'))}</small></span><span class="ti-best">${icon('chev')}</span></button>`;
function schList() {
  const n = schCount(), N = LESSONS.length;
  return `${schHead(t('sch.eyebrow'), t('sch.title'))}
  <div class="page sch">
    <section class="card"><p>${esc(t(n === N ? 'sch.allDone' : 'sch.intro'))}</p>
      <div class="sch-prog"><b>${esc(t('sch.prog', { a: n, b: N }))}</b><div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="${N}" aria-valuenow="${n}" aria-label="${esc(t('sch.title'))}"><i style="width:${(n / N * 100).toFixed(1)}%"></i></div></div>
      ${schHandSeg()}</section>
    <div class="train-g"><div class="train-list">${schFaultBtn()}</div></div>
    ${[1, 2, 3].map(g => `<section class="train-g" aria-labelledby="sg-${g}"><div class="section-h"><h2 id="sg-${g}">${esc(t('sch.stage', { n: String(g) }) + ' · ' + t('sch.g' + g))}</h2></div><div class="train-list">${LESSONS.filter(l => l.g === g).map(schRow).join('')}</div></section>`).join('')}
    <p class="faint sch-note">${esc(t('sch.note'))}</p>
  </div>`;
}
function schExCard(l, more = '') {
  return `<section class="card sch-ex"><span class="eyebrow">${icon('target')}${esc(t('sch.ex'))}</span><p>${esc(schT(l.id, 'x'))}</p>
    <button class="btn primary" data-act="sch.start" data-arg="${l.id}">${icon('play')}${esc(t('sch.ex.go'))}</button><p class="faint sch-small">${esc(t('sch.ex.note'))}</p>${more}</section>`;
}
function schLesson(id) {
  const l = lessonOf(id), d = schIsDone(id), nx = LESSONS[LESSONS.indexOf(l) + 1];
  const steps = [1, 2, 3, 4, 5].filter(i => 'sch.' + id + '.p' + i in I18N.de).map(i => schSplit(schT(id, 'p' + i)));
  return `${schHead(t('sch.stage', { n: String(l.g) }) + ' · ' + t('sch.g' + l.g), schT(id, 't'))}
  <div class="page sch">
    <p class="sch-lead">${esc(schT(id, 's'))}</p>
    <section class="card sch-figc">${schFig(id)}${l.f ? `<div class="sch-cap"><span class="faint">${esc(t('sch.fig.' + schHand()))}</span><button class="link-btn" data-act="sch.hand" data-arg="${schHand() === 'l' ? 'r' : 'l'}">${icon('swap')}${esc(t('sch.fig.sw'))}</button></div>` : ''}</section>
    <section class="card"><h2 class="eyebrow">${esc(t('sch.steps'))}</h2><ol class="sch-steps">${steps.map(([h, x]) => `<li><b>${esc(h)}</b><p>${esc(x)}</p></li>`).join('')}</ol></section>
    <section class="card"><h2 class="eyebrow">${esc(t('sch.watch'))}</h2><ul class="sch-watch">${[1, 2, 3].map(i => `<li>${icon('check')}<span>${esc(schT(id, 'w' + i))}</span></li>`).join('')}</ul></section>
    <section class="card sch-err">${icon('close')}<div><h2 class="eyebrow">${esc(t('sch.err'))}</h2><p>${esc(schT(id, 'e'))}</p></div></section>
    ${schExCard(l)}
    <button class="btn secondary sch-mark ${d ? 'on' : ''}" data-act="sch.done" data-arg="${id}" aria-pressed="${d}">${icon('check')}${esc(t(d ? 'sch.done' : 'sch.mark'))}</button>
    ${schSrc(schT(id, 'q'))}
    <div class="stack">${nx ? `<button class="btn ghost" data-act="sch.nextL" data-arg="${nx.id}">${esc(t('sch.nextL', { name: schT(nx.id, 't') }))}${icon('chev')}</button>` : ''}<button class="btn ghost" data-act="sch.list">${icon('layers')}${esc(t('sch.all'))}</button></div>
  </div>`;
}
function schFaults() {
  return `${schHead(t('sf.title'), t('sf.q'))}
  <div class="page sch"><p class="sch-lead">${esc(t('sf.sub'))}</p>
    <div class="sf-grid">${FAULTS.map(([id]) => `<button class="sf-pick" data-act="sch.fault" data-arg="${id}">${faultIcon(id)}<b>${esc(t('sf.' + id + '.t'))}</b></button>`).join('')}</div>
    <section class="card sch-hint">${icon('info')}<p>${esc(t('sf.note'))}</p></section>
    <section class="card">${schHandSeg()}</section>
  </div>`;
}
/* Ursachen eines Fehlerbilds als Textschlüssel; links/rechts je nach Wurfhand: zur Körpermitte (quer) oder nach außen */
function schCauses(id) {
  if (id === 'left' || id === 'right') return [...((id === 'left') === (schHand() === 'r') ? ['across.1', 'turn.1'] : ['away.1']), 'side.2', 'side.3'];
  return [1, 2, 3].map(i => id + '.' + i);
}
function schFault(id) {
  const [, ls] = faultOf(id), v = schVars(id), head = schHead(t('sf.title'), t('sf.' + id + '.t'));
  if (id === 'pain') return `${head}
  <div class="page sch"><section class="card sf-pain" role="note"><p class="sch-lead">${esc(t('sf.pain.i'))}</p><ol class="sch-steps">${[1, 2, 3, 4].map(i => schSplit(t('sf.pain.' + i))).map(([h, x]) => `<li><b>${esc(h)}</b><p>${esc(x)}</p></li>`).join('')}</ol></section>
    <section class="card sch-hint">${icon('info')}<p>${esc(t('sf.pain.n'))}</p></section>${schSrc(t('sf.pain.src'))}
    <button class="btn ghost" data-act="sch.back">${icon('back')}${esc(t('sf.other'))}</button></div>`;
  const side = id === 'left' || id === 'right';
  return `${head}
  <div class="page sch"><p class="sch-lead">${esc(t(side ? 'sf.side.i' : 'sf.' + id + '.i', v))}</p>
    <section class="card sch-hint">${icon('info')}<p>${esc(t('sf.note'))}</p></section>
    ${schCauses(id).map((k, i) => `<section class="card sf-cause"><span class="eyebrow">${esc(t('sf.may', { n: String(i + 1) }))}</span><h2>${esc(t('sf.' + k + '.c', v))}</h2>
      <dl><dt>${esc(t('sf.see'))}</dt><dd>${esc(t('sf.' + k + '.s', v))}</dd><dt>${esc(t('sf.try'))}</dt><dd class="try">${esc(t('sf.' + k + '.v', v))}</dd></dl></section>`).join('')}
    <p class="faint sch-note">${esc(t('sf.tip'))}</p>
    <section class="train-g" aria-labelledby="sfL"><div class="section-h"><h2 id="sfL">${esc(t('sf.lesson'))}</h2></div><div class="train-list">${ls.map(x => schRow(lessonOf(x))).join('')}</div></section>
    ${schExCard(lessonOf(ls[0]))}
    ${side ? `<section class="card">${schHandSeg()}</section>` : ''}
    ${schSrc(t('sf.src'))}
    <button class="btn ghost" data-act="sch.faults">${icon('back')}${esc(t('sf.other'))}</button>
  </div>`;
}
function viewSchool() {
  if (!SCH.length) SCH = [{ v: 'list', y: 0 }];
  const p = schTop();
  return p.v === 'lesson' && lessonOf(p.id) ? schLesson(p.id) : p.v === 'faults' ? schFaults() : p.v === 'fault' && faultOf(p.id) ? schFault(p.id) : schList();
}

/* ---------- Einstiege: Training, Start (nur für Anfänger, ausblendbar) ---------- */
function schTrain() {
  const n = schCount();
  return `<section class="train-g tech" aria-labelledby="tg-tech"><div class="section-h"><h2 id="tg-tech">${esc(t('sch.train'))}</h2></div><div class="train-list">
    <button class="train-item m-train" data-act="sch.open" data-arg="school"><span class="ti-icon">${icon('flag')}</span><span class="ti-body"><b>${esc(t('sch.title'))}</b><small>${esc(t('sch.sub'))}</small></span><span class="ti-best"><span style="display:block">${n ? `<span class="num">${esc(t('sch.short', { a: n, b: LESSONS.length }))}</span>` : ''}</span>${icon('chev')}</span></button>
    ${schFaultBtn()}</div></section>`;
}
function schHome() {
  const P = S.profile, l = schNext();
  if (!l || l.g > 1 || P.tech.off || !(P.lvl === 'beg' || (!P.lvl && !P.placement && passedCount() < 5 && careerGames() < 10))) return '';
  return `<section class="card sch-home">${icon('flag')}<div><b>${esc(t('sch.home'))}</b><p>${esc(t('sch.title'))}: ${esc(schT(l.id, 't'))}</p><button class="link-btn" data-act="sch.start1" data-arg="${l.id}">${esc(t('sch.home.go'))}${icon('chev')}</button></div>
    <button class="icon-btn sm" data-act="sch.off" aria-label="${esc(t('sch.home.off'))}">${icon('close')}</button></section>`;
}

/* ---------- Übung: Modus „tech“, nur aus der Lektion abgeleitet ---------- */
function techCfg(base, k) {
  const l = lessonOf(k) || LESSONS[0];
  const stg = ([d, n]) => ({ type: 'target_hits', title: t('sch.tgt', { d: d === 'BULL' ? 'Bull' : d }),
    params: { target: d, darts: n, scoring: d[0] === 'D' ? 'hits' : 'marks', input: d === 'BULL' ? 'hit_bull' : d[0] === 'D' ? 'hit_miss' : 'hit_sdt' } });
  const st = l.ex.map(stg), b = { ...base, title: t('sch.exT', { name: t('sch.' + l.id + '.t') }) };
  return st.length > 1 ? { ...b, type: 'multi', params: { k: l.id, stages: st } } : { ...b, type: 'target_hits', params: { ...st[0].params, k: l.id } };
}
/* Je Etappe [Ziel, getroffen, geworfen, Triple] */
function techHits(c, st) {
  const subs = c.type === 'multi' ? st.subs : [st], cs = c.type === 'multi' ? c.params.stages : [c];
  return subs.map((s, i) => [cs[i].params.target, s.throws.filter(v => markVal(v, cs[i].params) > 0).length, s.throws.length, s.throws.filter(v => v === 'T').length]);
}
function techLabel(c, st) { const h = techHits(c, st); return sum(h.map(x => x[1])) + '/' + sum(h.map(x => x[2])); }
function techTiles(c, st) {
  const h = techHits(c, st), one = (a, b) => `${a}<small>/${b}</small>`;
  if (h.length > 1) return h.map(x => tile(x[0] === 'BULL' ? 'Bull' : esc(x[0]), one(x[1], x[2]))).join('');
  const sdt = c.params.input === 'hit_sdt';
  return tile(esc(t('sch.hits')), one(h[0][1], h[0][2])) + (sdt ? tile(esc(t('sch.tri')), h[0][3]) : tile(t('w.darts'), h[0][2]));
}
const techCard = k => `<section class="card sch-hint">${icon('info')}<div><h2 class="eyebrow">${esc(t('sch.res.cue'))}</h2><p>${esc(schT(k, 'c'))}</p></div></section>`;
const techBack = () => t(schTop() && schTop().v === 'fault' ? 'sch.res.fault' : 'sch.res.back');

/* Nach dem Neuzeichnen denselben Knopf wieder fokussieren (Tastatur, Screenreader) */
function schRedraw(act) {
  const v = $('#view'), y = v.scrollTop; render(); v.scrollTop = y;
  const b = act && $(`#view [data-act="${act}"][aria-pressed="true"]`) || act && $(`#view [data-act="${act}"]`); if (b) b.focus({ preventScroll: true });
}
const SCH_ACT = {
  'sch.open': () => schOpen('list', undefined, true),
  'sch.list': () => { const at = SCH.findIndex(p => p.v === 'list'); if (at < 0) SCH = []; schOpen('list'); },
  'sch.lesson': id => { if (lessonOf(id)) schOpen('lesson', id); },
  'sch.start1': id => { if (lessonOf(id)) schOpen('lesson', id, true); },
  'sch.nextL': id => { if (!lessonOf(id)) return; SCH[Math.max(0, SCH.length - 1)] = { v: 'lesson', id, y: 0 }; schShow(); },   // ersetzt die Lektion: „Zurück“ führt nicht durch alle gelesenen
  'sch.faults': () => schOpen('faults', undefined, route !== 'school'),
  'sch.fault': id => { if (faultOf(id)) schOpen('fault', id); },
  'sch.back': () => schBack(),
  'sch.hand': h => { if (h !== 'r' && h !== 'l') return; const T = techOf(); if (T.hand !== h) { T.hand = h; T.handTs = Math.min(Math.max(Date.now(), T.handTs + 1), 8e15 - 1); commit(); } schRedraw('sch.hand'); },
  'sch.done': id => { if (!lessonOf(id)) return; schToggle(id); vib(10); schRedraw('sch.done'); },
  'sch.start': k => { if (!lessonOf(k)) return; if (schTop()) schTop().y = $('#view').scrollTop; startGame(freeCfg('tech', { k })); goT = performance.now(); },   // goT: der zweite Tipp eines Doppel-Tipps trägt keinen Dart ein
  'sch.ret': k => schReturn(k),
  'sch.off': () => { techOf().off = Date.now(); commit(); render(); goT = performance.now(); const h = $('#view'); h.focus({ preventScroll: true }); }
};

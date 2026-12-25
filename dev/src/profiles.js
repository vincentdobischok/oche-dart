/* =========================================================
   LOKALE PROFILE (Phase C, C3 / F03)
   Jedes Profil hat seinen eigenen Stand unter eigenem Schlüssel:
   Hauptprofil = 'oche.v1' (bleibt unverändert), weitere = 'oche.v1.p.<id>'.
   Die Liste steht in 'oche.profiles' ({cur, list:[{id, nm, c}]}); fehlt sie, gibt es nur das Hauptprofil.
   Cloud-Sync gilt nur für das Hauptprofil (siehe cloudProfile() in core.js).
   ========================================================= */
const PROF_KEY = 'oche.profiles';
const PROF_ID_RE = /^[a-z0-9]{4,12}$/;
const PROF_MAX = 8;
let PROF = { cur: 'main', list: [{ id: 'main', nm: '', c: 0 }] };
const profKey = id => id === 'main' ? STORE_KEY : STORE_KEY + '.p.' + id;
/* Liste laden (streng geprüft). keepCur: aktives Profil dieses Tabs behalten (Änderung aus anderem Tab). */
function loadProfiles(keepCur) {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(PROF_KEY) || 'null'); } catch (e) { d = null; }
  const list = [{ id: 'main', nm: '', c: 0 }];
  if (isObj(d) && Array.isArray(d.list)) for (const p of d.list.slice(0, PROF_MAX + 2)) {
    if (!isObj(p)) continue;
    const c = clamp(Math.round(num(p.c)), 0, 7);
    if (p.id === 'main') { list[0].nm = cleanName(p.nm); list[0].c = c; continue; }
    if (typeof p.id !== 'string' || !PROF_ID_RE.test(p.id) || list.some(q => q.id === p.id) || list.length >= PROF_MAX) continue;
    list.push({ id: p.id, nm: cleanName(p.nm), c });
  }
  // Liste verloren oder unvollständig: vorhandene Profil-Stände trotzdem wiederfinden
  try {
    for (let i = 0; i < localStorage.length && list.length < PROF_MAX; i++) {
      const m = /^oche\.v1\.p\.([a-z0-9]{4,12})$/.exec(localStorage.key(i) || '');
      if (!m || list.some(q => q.id === m[1])) continue;
      let nm = '';
      try { nm = cleanName(JSON.parse(localStorage.getItem(m[0])).profile.name); } catch (e) { nm = ''; }
      list.push({ id: m[1], nm, c: list.length % 8 });
    }
  } catch (e) { /* localStorage nicht lesbar */ }
  const want = keepCur ? PROF.cur : (isObj(d) ? d.cur : 'main');
  PROF = { cur: list.some(q => q.id === want) ? want : 'main', list };
  PKEY = profKey(PROF.cur);
}
function saveProfiles() {
  try { localStorage.setItem(PROF_KEY, JSON.stringify(PROF)); return true; } catch (e) { return false; }
}
const curProf = () => PROF.list.find(p => p.id === PROF.cur) || PROF.list[0];
const profById = id => PROF.list.find(p => p.id === id) || null;
const hasProfiles = () => PROF.list.length > 1;
/* Anzeigename eines Profils (aktives Profil: Name aus dem eigenen Stand) */
function profName(p) {
  const nm = p.id === PROF.cur ? (S.profile.name || p.nm) : p.nm;
  return nm || (p.id === 'main' ? t('prof.main') : t('prof.unnamed'));
}
/* Name des aktiven Profils in der Liste nachziehen (nur wenn es eine Liste gibt) */
function syncProfName() {
  const p = curProf(), nm = cleanName(S.profile.name);
  if (p.nm === nm) return;
  p.nm = nm;
  if (hasProfiles()) saveProfiles();
}
const profInitial = p => (profName(p).trim()[0] || '?').toUpperCase();
function avatarHtml(p, cls = '') { return `<span class="avatar pc${(p.c % 8) + 1} ${cls}" aria-hidden="true">${esc(profInitial(p))}</span>`; }

/* Profil wechseln: nie während eines Spiels. Ausstehender Cloud-Push des Hauptprofils wird vorher erledigt. */
async function switchProfile(id) {
  if (G || !profById(id) || id === PROF.cur) return false;
  if (pushTimer && cloudProfile()) { clearTimeout(pushTimer); pushTimer = null; try { await pushCloud(); } catch (e) { /* lokal ist gesichert */ } }
  /*<pwa>*/await acFlush(); if (G || !profById(id)) return false;/*</pwa>*/
  PROF.cur = id; PKEY = profKey(id);
  saveProfiles();
  S = freshState(); hadLocal = false; dirty = false; memo = { key: null }; otherTab = null;
  statsMode = null; PLAN_CACHE = null; MPS = null; SCH = []; schFrom = 'train';   // Match-Entwurf gehört zum bisherigen Profil
  loadLocal();
  if (!hadLocal) { S.profile.ob = 0; S.profile.name = cleanName(curProf().nm); }
  if (!S.profile.ob && noIntro()) S.profile.ob = 1; // Test-Hook wie in start()
  applyTheme();
  if (cloudProfile()) { if (!cloud.ready) { cloud.retry = true; retryCloud(); } else setSync('synced'); }
  else setSync('local');
  go(S.profile.ob ? 'home' : 'welcome');
  toast(esc(t('prof.switched', { name: profName(curProf()) })));
  /*<pwa>*/acProfile();/*</pwa>*/
  return true;
}
function newProfileId() {
  let id;
  do { id = (Date.now().toString(36) + Math.random().toString(36).slice(2, 6)).slice(-8).replace(/[^a-z0-9]/g, 'a'); } while (profById(id) || id.length < 4);
  return id;
}
/* Neues Profil anlegen (eigener Stand, Onboarding beim ersten Öffnen) */
function createProfile(nm, c) {
  nm = cleanName(nm);
  if (!nm) { toast(esc(t('prof.needName'))); return false; }
  if (PROF.list.length >= PROF_MAX) { toast(esc(t('prof.max', { n: PROF_MAX }))); return false; }
  if (PROF.list.some(p => profName(p).toLowerCase() === nm.toLowerCase())) { toast(esc(t('prof.exists'))); return false; }
  const id = newProfileId();
  const st = keepLang(freshState());
  st.profile.name = nm; st.profile.ob = 0; st.updatedAt = Date.now();
  try { localStorage.setItem(profKey(id), JSON.stringify(st)); } catch (e) { toast(esc(t('prof.saveFail'))); return false; }
  // Hauptprofil bekommt seinen Namen in die Liste, damit der Wechsel ihn zeigt
  curProf().nm = cleanName(S.profile.name);
  PROF.list.push({ id, nm, c: clamp(Math.round(num(c, PROF.list.length)), 0, 7) });
  if (!saveProfiles()) { try { localStorage.removeItem(profKey(id)); } catch (e) { /* egal */ } PROF.list.pop(); toast(esc(t('prof.saveFail'))); return false; }
  return id;
}
async function deleteProfile(id) {
  const p = profById(id);
  if (!p || id === 'main' || id === PROF.cur) return;
  const ok = await ask({ title: t('prof.del.title', { name: profName(p) }), text: t('prof.del.text'), buttons: [{ label: t('cancel'), value: false, kind: 'primary' }, { label: t('prof.del.ok'), value: true, kind: 'danger' }] });
  if (!ok) return;
  for (const k of [profKey(id), profKey(id) + '.bak', profKey(id) + '.corrupt']) { try { localStorage.removeItem(k); } catch (e) { /* egal */ } }
  /*<pwa>*/acForget(id);/*</pwa>*/
  PROF.list = PROF.list.filter(q => q.id !== id);
  saveProfiles();
  toast(esc(t('prof.deleted', { name: profName(p) })));
  openProfileSheet();
}
let PROFD = null;   // Entwurf „Neues Profil“ im Sheet
function profileSheetHtml() {
  const rows = PROF.list.map(p => {
    const on = p.id === PROF.cur;
    return `<li class="prof-row ${on ? 'on' : ''}">
      <button class="prof-pick" data-act="prof.switch" data-arg="${p.id}" ${on ? 'aria-current="true"' : ''}>${avatarHtml(p)}<span><b>${esc(profName(p))}</b><small>${esc(/*<pwa>*/acSub(p.id, on) || (/*</pwa>*/on ? t('prof.active') : p.id === 'main' ? t('prof.mainSub') : t('prof.sub')/*<pwa>*/)/*</pwa>*/)}</small></span>${on ? icon('check') : icon('chev')}</button>
      ${p.id !== 'main' && !on ? `<button class="icon-btn sm" data-act="prof.del" data-arg="${p.id}" aria-label="${esc(t('prof.del.aria', { name: profName(p) }))}">${icon('close')}</button>` : ''}
    </li>`;
  }).join('');
  const form = PROFD ? `<div class="prof-new">
      <label class="eyebrow" for="profName">${esc(t('prof.new.name'))}</label>
      <input id="profName" maxlength="20" autocomplete="off" enterkeyhint="done" value="${esc(PROFD.nm)}" placeholder="${esc(t('prof.new.ph'))}">
      <span class="eyebrow" style="display:block;margin:12px 0 8px">${esc(t('prof.new.color'))}</span>
      <div class="color-pick" role="group" aria-label="${esc(t('prof.new.color'))}">${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<button class="pc${i + 1}" aria-pressed="${PROFD.c === i}" data-act="prof.color" data-arg="${i}" aria-label="${esc(t('pcolor.' + i))}"><i></i></button>`).join('')}</div>
      <div class="btn-row" style="margin-top:14px"><button class="btn ghost" data-act="prof.cancel">${esc(t('cancel'))}</button><button class="btn primary" data-act="prof.create">${icon('check')}${esc(t('prof.new.ok'))}</button></div>
    </div>` : (PROF.list.length < PROF_MAX ? `<button class="btn secondary small" data-act="prof.new">${icon('plus')}${esc(t('prof.new'))}</button>` : '');
  return `<span class="eyebrow">${esc(t('prof.eyebrow'))}</span><h2>${esc(t('prof.title'))}</h2>
    <p class="muted sheet-intro">${esc(/*<pwa>*/ACCT_ON ? acT('profIntro') : /*</pwa>*/t('prof.intro'))}</p>
    <ul class="prof-list">${rows}</ul>
    ${form}
    <div class="stack" style="margin-top:12px"><button class="btn ghost" data-act="closeSheet">${esc(t('close'))}</button></div>`;
}
function openProfileSheet() { PROFD = null; openSheet(profileSheetHtml(), t('prof.title')); }
function profRender() { if ($('#layer .sheet')) { const nm = $('#profName'); if (nm && PROFD) PROFD.nm = nm.value; sheetBody(profileSheetHtml()); } }

/* Rekord im Stand eines mitspielenden Profils setzen */
const profRec = (T2, now) => (k, v) => {
  if (v == null || !isFinite(v) || v <= 0) return;
  const cur = T2.records[k], min = RECORDS[k].min;
  if (!cur || (min ? v < cur.v : v > cur.v)) T2.records[k] = { v, ts: now, prev: cur ? cur.v : null };
};
/* Match mit Profil-Spielern (C3): deren Würfe landen in ihrem eigenen Stand – wie ein eigenes Match aus ihrer Sicht. */
function recordProfileMatch(R, i) {
  const c = R.cfg, st = R.st, p = c.players[i];
  if (!p || p.k !== 'prof' || !profById(p.pid) || p.pid === PROF.cur) return false;
  const key = profKey(p.pid);
  let T2 = null, raw = null;
  try { raw = localStorage.getItem(key); T2 = raw ? migrate(JSON.parse(raw)) : null; }
  catch (e) {
    // Unlesbarer Profil-Stand: Rohdaten aufheben (wie loadLocal), bevor der neue Stand ihn ersetzt
    T2 = null;
    if (raw) { try { localStorage.setItem(key + '.corrupt', raw); } catch (e2) { /* egal */ } }
  }
  // Für „Letzte Eingabe korrigieren“: alten Stand merken, damit nichts doppelt gezählt wird
  (R.profUndo || (R.profUndo = [])).push([key, raw]);
  if (!T2) { T2 = freshState(); T2.profile.name = cleanName(p.nm); T2.profile.ob = 0; }
  const ms = R.match, m = ms[i], log = st.logs[i], now = Date.now(), won = sameSide(c, st.winner, i);
  const sm = summarize(log);
  const label = stored(() => matchLabelFor(c, st, i));
  const sess = { id: uid(), ts: now, mode: c.mode, n: null, t: c.title, sm,
    v: sessV(log),
    res: { value: m.avg != null ? Math.round(m.avg * 100) / 100 : null, stars: null, passed: won, label, ab: 0 }, mf: stored(() => formatText(c.params)).slice(0, 40),
    mp: ms.map((x, j) => {
      const o = { nm: x.nm, k: j === i ? 'me' : x.k === 'me' ? 'prof' : x.k, w: x.w ? 1 : 0, legs: x.legs, sets: x.sets, h100: x.h100, h140: x.h140, h180: x.h180, hf: x.hf, da: x.da, dh: x.dh, d: x.d, v: x.v };
      for (const k of ['avg', 'f9', 'dq']) if (x[k] != null) o[k] = Math.round(x[k] * 100) / 100;
      if (x.k === 'bot') o.ba = c.players[j].avg;
      return o;
    }) };
  T2.sessions.push(sess);
  T2.profile.xp = (T2.profile.xp || 0) + log.darts + (won ? 25 : 0);
  const rec = profRec(T2, now);
  if (sm.hv) rec('highVisit', sm.hv);
  if (sm.hf) rec('highFinish', sm.hf);
  if (sm.h180) rec('most180', sm.h180);
  for (const L of log.legs) {
    if (L.start === 501 && L.checked) { rec('best501Avg', 501 / L.darts * 3); rec('fewest501', L.darts); }
    if (L.start === 501 && L.f9n >= 3) rec('bestF9', L.f9 / 3);
  }
  T2.lastTrain[c.mode] = label;
  T2.updatedAt = now;
  compact(T2);
  try { localStorage.setItem(key, JSON.stringify(T2)); return true; }
  catch (e) {
    // Speicher voll: wie saveLocal stärker verdichten (Kennzahlen bleiben in den Aggregaten) und erneut versuchen
    try { compact(T2, { keep: 15 }); localStorage.setItem(key, JSON.stringify(T2)); return true; }
    catch (e2) { toast(esc(t('prof.recordFail', { name: pn(p) }))); return false; }
  }
}

const PROF_ACT = {
  'prof.open': () => openProfileSheet(),
  'prof.switch': id => { if (id === PROF.cur) { closeLayer(); return; } closeLayer(); switchProfile(id); },
  'prof.new': () => { PROFD = { nm: '', c: PROF.list.length % 8 }; profRender(); setTimeout(() => { const n = $('#profName'); if (n) n.focus(); }, 30); },
  'prof.color': i => { if (!PROFD) return; const nm = $('#profName'); if (nm) PROFD.nm = nm.value; PROFD.c = clamp(+i, 0, 7); sheetBody(profileSheetHtml()); },
  'prof.cancel': () => { PROFD = null; profRender(); },
  'prof.create': () => {
    const nm = $('#profName'); if (nm && PROFD) PROFD.nm = nm.value;
    if (!PROFD) return;
    const id = createProfile(PROFD.nm, PROFD.c);
    if (!id) return;
    PROFD = null; closeLayer(); switchProfile(id);
  },
  'prof.del': id => deleteProfile(id)
};

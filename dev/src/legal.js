/*<pwa>*/
/* =========================================================
   RECHTLICHES UND EIGENE DATEN (Phase H4, nur PWA)
   Impressum, Datenschutzerklärung und Nutzungsbedingungen sind eigene Seiten neben index.html (Vorlagen in dev/pwa/recht/, Bau in build-pwa.py). Sie öffnen im selben
   Fenster, damit auch die installierte App ohne Browser-Tab auskommt. Vorher merkt sich die App in sessionStorage „oche.ret“, wo man war;
   beim Zurückkommen (Knopf auf der Seite oder Zurück-Taste) steht man wieder dort. Eine eingetippte E-Mail-Adresse bleibt nur in diesem Fenster.
   „Alle meine Daten“: alles, was Oche auf dem Gerät und im Konto über einen speichert, in einer Datei. Anmelde-Schlüssel sind nie dabei.
   ========================================================= */
const LG_RET = 'oche.ret', LG_WIPE = 'oche.wipe', LG_APP = 'oche-daten';
function lgLink(page) {
  const th = S.profile.settings.theme;
  return `<a href="${page}.html?lang=${LANG === 'en' ? 'en' : 'de'}${th === 'light' || th === 'dark' ? '&amp;theme=' + th : ''}" data-act="lg.go">${esc(acT('lg.' + page))}</a>`;
}
const lgFoot = () => `<nav class="lg-foot" aria-label="${esc(acT('lg.aria'))}">${lgLink('impressum')}${lgLink('datenschutz')}${lgLink('nutzungsbedingungen')}</nav>`;
/* Einstellungen → Daten */
const lgData = () => `
        <div class="lg-data"><button class="btn secondary small" data-act="lg.export">${icon('copy')}${esc(acT('lg.all'))}</button><p class="faint ac-small">${esc(acT(ACCT_ON ? 'lg.all.s' : 'lg.all.s0'))}</p>
        <button class="btn danger small" data-act="lg.wipe">${esc(acT('lg.wipe'))}</button><p class="faint ac-small">${esc(acT('lg.wipe.s') + (ACCT_ON ? ' ' + acT('lg.wipe.s1') : ''))}</p>${micAsked() ? `
        <div class="set-row"><span>${esc(acT('mic.l'))}<small class="set-sub">${esc(acT('mic.s'))}</small></span><button class="btn secondary small" data-act="mic.forget">${esc(acT('mic.undo'))}</button></div>` : ''}</div>`;
function lgGo(arg, b, e) {
  if (e && (e.ctrlKey || e.metaKey || e.shiftKey)) return;      // eigener Tab: hier bleibt alles stehen
  const ac = acSheetOpen();
  if (ac) acReadInputs();
  try { sessionStorage.setItem(LG_RET, JSON.stringify({ r: route, s: ac ? 'ac' : $('#layer .about') ? 'about' : '', m: ac ? AC.mail : '', y: $('#view').scrollTop })); } catch (e2) { /* dann eben zurück auf den Start-Screen */ }
}
function lgStart() {
  window.addEventListener('pageshow', e => { if (e.persisted) try { sessionStorage.removeItem(LG_RET); } catch (e2) { /* egal */ } });
  let r = null;
  try { r = JSON.parse(sessionStorage.getItem(LG_RET) || 'null'); sessionStorage.removeItem(LG_RET); } catch (e) { r = null; }
  if (!isObj(r) || G) return;
  if (r.w) { toast(esc(acT('lg.wiped')), null, 5000); return; }
  if (S.profile.ob && r.r === 'settings') go('settings');
  if (r.s === 'about') ACT.about();
  else if (r.s === 'ac' && ACCT_ON) { AC.mail = str(r.m, 254); acOpen(); }
  $('#view').scrollTop = num(r.y);
}

/* ---------- Alle Daten exportieren ---------- */
const lgParse = x => { try { return JSON.parse(x); } catch (e) { return x; } };
const lgNoKeys = v => Array.isArray(v) ? v.map(lgNoKeys) : isObj(v) ? Object.fromEntries(Object.entries(v).filter(([k]) => k !== 's').map(([k, x]) => [k, lgNoKeys(x)])) : v;
/* Auf einem gemeinsamen Gerät kann jedes Profil ein eigenes Konto haben: Mit in die Datei kommt nur das Konto des aktiven Profils, nicht Adresse, Anmeldungen und Freunde der anderen */
const lgForeign = k => [AC_BASE, FR_KEY].some(x => k.startsWith(x) && k !== x + PROF.cur);
const lgOwn = v => isObj(v) && isObj(v.links) ? { ...v, links: own(v.links, PROF.cur) ? { [PROF.cur]: v.links[PROF.cur] } : {} } : v;
async function lgServer(id) {
  const r = await acRest(id, 'POST', 'rpc/export_account', {});
  if (r.ok && isObj(r.j) && r.j.ok) { delete r.j.ok; return r.j; }
  if (r.st !== 404 && r.st !== 403) return null;
  // Server ohne konten_h4.sql (oder nach einem neuen Lauf von konten.sql gesperrt): Name und Spielstand einzeln holen; offene Matches kommen aus friend_sync
  const u = acLink(id).u, p = await acRest(id, 'GET', 'profiles?select=username&id=eq.' + u), g = await acRest(id, 'GET', 'game_states?select=version,data&version=gt.0');
  if (!p.ok || !g.ok || !Array.isArray(p.j) || !Array.isArray(g.j)) return null;
  const f = await acRest(id, 'POST', 'rpc/friend_sync', {});
  return { username: p.j[0] || null, progress: g.j[0] || null, friends: f.ok ? f.j : null, note: acT('lg.old') };
}
async function lgCollect() {
  const all = { app: LG_APP, v: 1, created: new Date().toISOString(), build: APP_BUILD, info: acT('lg.file'), profiles: [], device: {}, recordings: null, accounts: [] };
  if (!otherTab) saveLocal();
  const keys = new Set(PROF.list.map(p => profKey(p.id)));
  for (const p of PROF.list) {
    let st = p.id === PROF.cur ? S : null;
    if (!st) try { st = lgParse(localStorage.getItem(profKey(p.id))); } catch (e) { st = null; }
    all.profiles.push({ id: p.id, name: profName(p), active: p.id === PROF.cur, state: st });
  }
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith('oche.') || keys.has(k) || k === FR_CODE || lgForeign(k)) continue;
      const v = lgParse(localStorage.getItem(k));
      all.device[k] = k === AC_KEY ? lgOwn(lgNoKeys(v)) : v;
    }
  } catch (e) { /* Speicher gesperrt: dann liegt dort auch nichts */ }
  if (REC.on && REC.keys.size) {
    const items = [];
    for (const id of REC.keys) { const r = await recGet(id); if (r && r.blob) items.push({ id, type: r.blob.type || r.type || '', data: b64(await r.blob.arrayBuffer()) }); }
    all.recordings = { app: 'oche-calls', v: 1, items };
  }
  let miss = '';
  const id = PROF.cur, l = acLink();
  if (l) {
    const sv = l.s ? await lgServer(id) : null;
    miss = !sv ? 'lg.part' : sv.note ? 'lg.old' : '';
    all.accounts.push({ profile: id, email: l.e, username: l.n, server: sv, ...(sv ? {} : { error: acT('lg.miss') }) });
  }
  return { all, miss };
}
let lgBusy = false;
async function lgExport() {
  if (lgBusy) return;
  lgBusy = true;
  try {
    if (acOn()) toast(esc(acT('lg.load')));
    const { all, miss } = await lgCollect();
    const r = await saveFile(`oche-alle-daten-${dayKey()}.json`, JSON.stringify(all), acT('lg.all'));
    if (r === 'abort') return;
    toast(esc(acT(!r ? 'lg.fail' : miss || 'lg.saved')), null, miss ? 8000 : 4000);
  } catch (e) { logError(e && e.message, e && e.stack); toast(esc(acT('lg.fail'))); }
  finally { lgBusy = false; }
}

/* ---------- … und wieder einlesen (z. B. nach dem Umzug auf eine neue Adresse) ---------- */
const lgOk = p => isObj(p) && isObj(p.state) && isObj(p.state.profile) && isObj(p.state.levels);
function lgSplit(d) {
  if (!isObj(d) || d.app !== LG_APP || !Array.isArray(d.profiles)) return null;
  const ps = d.profiles.slice(0, PROF_MAX).filter(lgOk), cur = ps.find(p => p.active === true) || ps[0];
  return cur ? { cur: cur.state, rest: ps.filter(p => p !== cur), rec: d.recordings } : null;
}
async function lgRest(a) {
  for (const p of a.rest) {
    const st = migrate(p.state); st.sv = 0; compact(st);
    const base = cleanName(p.name) || t('prof.unnamed');
    let nm = base, same = false;
    for (const q of PROF.list) {
      let x = null;
      try { x = q.id === PROF.cur ? S : lgParse(localStorage.getItem(profKey(q.id))); } catch (e) { x = null; }
      if (isObj(x) && x.updatedAt === st.updatedAt && st.updatedAt) same = true;      // schon einmal eingelesen
    }
    if (same) continue;
    const has = n => PROF.list.some(q => profName(q).toLowerCase() === n.toLowerCase());
    for (let i = 2; has(nm) && i < 20; i++) nm = base.slice(0, 17) + ' ' + i;
    const id = createProfile(nm);
    if (!id) break;                                             // Grund steht in der Meldung (Speicher voll, zu viele Profile)
    st.profile.name = nm;
    try { localStorage.setItem(profKey(id), JSON.stringify(st)); }
    catch (e) { try { localStorage.removeItem(profKey(id)); } catch (e2) { /* egal */ } PROF.list = PROF.list.filter(q => q.id !== id); saveProfiles(); toast(esc(t('prof.saveFail'))); break; }
  }
  const r = a.rec;
  if (REC.on && isObj(r) && Array.isArray(r.items)) for (const it of r.items.slice(0, CALL_IDS.length)) {
    if (!isObj(it) || !CALL_IDS.includes(it.id) || REC.keys.has(it.id) || typeof it.data !== 'string' || it.data.length > 2e6) continue;
    try {
      const type = typeof it.type === 'string' && /^audio\/[\w.+-]+(;[\w=.+-]+)?$/.test(it.type) ? it.type : 'audio/webm';
      await recPut(it.id, { blob: new Blob([Uint8Array.from(atob(it.data), c => c.charCodeAt(0))], { type }), type, ts: Date.now() });
    } catch (e) { /* einzelne Aufnahme unlesbar */ }
  }
  if (route === 'settings') render();
}

/* ---------- Alles von diesem Gerät löschen ---------- */
/* Liegt in einem Profil mit Konto noch etwas, das nur dieses Gerät hat? Nicht hochgeladener Stand, nicht verschickte oder nicht eingerechnete Matches mit Freunden */
function lgOnlyHere(id) {
  const l = acLink(id);
  if (!l) return false;
  const f = frLoad(id);
  if (f.y.length || Object.values(f.o).some(x => x.s === 'q')) return true;
  if (id === PROF.cur) return acDirty();
  let st = null;
  try { st = lgParse(localStorage.getItem(profKey(id))); } catch (e) { st = null; }
  if (!isObj(st)) return false;
  const m = migrate(st), b = acBases(id).b.find(x => x.v === m.sv && x.u === l.u);
  return acHasData(m) && !(b && b.s.updatedAt === m.updatedAt);
}
async function lgWipe() {
  if (lgBusy) return;
  const L = () => ACCT_ON ? Object.values(acLoad().links).filter(l => l.s) : [], no = { label: t('cancel'), value: false, kind: 'primary' };
  if (!await ask({ title: acT('lg.wipe.h'), text: acT(L().length ? 'lg.wipe.acct' : 'lg.wipe.p'), buttons: [no, { label: acT('lg.wipe.go'), value: true, kind: 'danger' }] })) return;
  lgBusy = true;
  try {
    const here = () => PROF.list.some(p => lgOnlyHere(p.id));
    if (ACCT_ON && here()) {
      await withTimeout(Promise.all([acSync(), frSend()]), 6000);
      if (here() && !await ask({ title: acT('lg.wipe.h'), text: acT('out.dirty'), buttons: [no, { label: acT('out.wipe2'), value: true, kind: 'danger' }] })) return;
    }
    clearTimeout(AC.timer);
    await withTimeout(Promise.all(L().map(l => acHttp('POST', '/auth/v1/logout?scope=local', { tok: l.s.a, ms: 3000 }))), 3000);
    if (REC.on) try { await withTimeout(recTx('readwrite', st => { st.clear(); }), 3000); REC.db.close(); indexedDB.deleteDatabase('oche-calls'); } catch (e) { /* Aufnahmen gab es nicht */ }
    /*<native>*/await nvWipe();/*</native>*/
    AC.mem = null; AC.bm = {}; FR.mem = {};                                   // auch das, was wegen vollem Speicher nur in der App lag
    for (const st of [localStorage, sessionStorage]) for (const k of Object.keys(st)) if (k.startsWith('oche.')) st.removeItem(k);
    localStorage.setItem(LG_WIPE, '1'); localStorage.removeItem(LG_WIPE);      // andere offene Fenster: neu laden, statt den alten Stand zurückzuschreiben
    sessionStorage.setItem(LG_RET, '{"w":1}');
    location.reload();
  } catch (e) { logError(e && e.message, e && e.stack); toast(esc(acT('lg.fail'))); }
  finally { lgBusy = false; }
}
const LG_ACT = { 'lg.go': lgGo, 'lg.export': () => lgExport(), 'lg.wipe': () => lgWipe(), 'mic.forget': () => micForget() };
/*</pwa>*/

/* =========================================================
   SYSTEM: Fehler, Speicher, Wake Lock, Backup, andere Tabs, Über Oche
   (Phase A: T3, T6, T7, T8, T9, T13, T19, T21, T22)
   Alles mit Feature-Detection: Artifact (window.claude) und PWA nutzen dieselbe Datei.
   ========================================================= */
const IS_ARTIFACT = !!window.claude;
const isStandalone = () => { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { return false; } };

/* ---------- T9: globaler Fehler-Handler ---------- */
const ERR_KEY = 'oche.errlog';
let errCardAt = 0;
function errLog() { try { const a = JSON.parse(localStorage.getItem(ERR_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
function logError(msg, stack) {
  try {
    const a = errLog();
    a.push({ m: String(msg || t('w.error')).slice(0, 300), s: String(stack || '').split('\n').slice(0, 4).join('\n').slice(0, 600), r: route, v: APP_BUILD, ts: Date.now() });
    localStorage.setItem(ERR_KEY, JSON.stringify(a.slice(-20)));
  } catch (e) { /* Speicher voll: Fehler nicht protokollierbar */ }
}
function showErrorCard(goHome) {
  const now = Date.now();
  if (now - errCardAt < 3000 || $('#layer .err-card')) return;   // Mehrfach-Meldungen drosseln
  errCardAt = now;
  try { closeLayer(); } catch (e) { /* egal */ }
  const layer = $('#layer');
  const scrim = document.createElement('div'); scrim.className = 'scrim';
  const d = document.createElement('div');
  d.className = 'dlg err-card'; d.setAttribute('role', 'alertdialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', t('err.title'));
  d.innerHTML = `<h2>${esc(t('err.title'))}</h2><p>${esc(t('err.text'))}</p>
    <div class="acts"><button class="btn primary" data-e="go">${esc(t('err.continue'))}</button><button class="btn ghost" data-e="reload">${icon('refresh')}${esc(t('err.reload'))}</button></div>`;
  d.addEventListener('click', e => {
    const b = e.target.closest('[data-e]'); if (!b) return;
    if (b.dataset.e === 'reload') { location.reload(); return; }
    scrim.remove(); d.remove();
    if (goHome || !$('#view').innerHTML.trim()) route = 'home';
    try { render(); } catch (err) { route = 'home'; try { render(); } catch (e2) { /* nichts mehr zu retten */ } }
  });
  layer.append(scrim, d);
  setTimeout(() => { const f = d.querySelector('.btn.primary'); f && f.focus({ preventScroll: true }); }, 30);
}
window.addEventListener('error', e => {
  if (!e || (!e.error && !e.message)) return;                      // Ladefehler von Ressourcen o. ä.
  logError(e.message || (e.error && e.error.message), e.error && e.error.stack);
  showErrorCard(false);
});
window.addEventListener('unhandledrejection', e => {
  const r = e && e.reason;
  logError(r && r.message ? r.message : String(r), r && r.stack);
  showErrorCard(false);
});
async function copyErrlog() {
  const a = errLog();
  if (!a.length) { toast(t('err.none')); return; }
  const txt = `Oche ${/*<native>*/nvVer() + ' ' + /*</native>*/APP_BUILD} · ${navigator.userAgent}\n` + a.map(x => `${new Date(x.ts).toISOString()} [${x.r}] ${x.m}\n${x.s}`).join('\n\n');
  try { await navigator.clipboard.writeText(txt); toast(t('err.copied')); }
  catch (e) { openSheet(`<span class="eyebrow">${esc(t('err.copy'))}</span><textarea readonly aria-label="${esc(t('err.copy'))}">${esc(txt)}</textarea>`, t('err.copy')); }
}

/* ---------- T6: Speicher-Warnung ---------- */
function storeBanner() {
  let el = $('#store-banner');
  if (storeState === 'ok') { if (el) el.remove(); return; }
  if (!el) {
    el = document.createElement('div');
    el.id = 'store-banner'; el.className = 'sbanner'; el.setAttribute('role', 'alert');
    $('#app').insertBefore(el, $('#view'));
  }
  el.innerHTML = storeState === 'none'
    ? `${icon('info')}<span>${esc(t('store.unavailable'))}</span>`
    : `${icon('info')}<span>${esc(t('store.broken'))}</span><button type="button" data-act="backupExport">${esc(t('store.broken.btn'))}</button>`;
}

/* ---------- T3: Bildschirm im Spiel anlassen ---------- */
const wakeSupported = () => !!(navigator.wakeLock && typeof navigator.wakeLock.request === 'function');
let wakeLock = null, wakeBusy = false;
const wakeWanted = () => route === 'game' && !!G && S.profile.settings.wake !== false && document.visibilityState === 'visible';
async function wakeSync() {
  if (!wakeSupported()) return;
  if (!wakeWanted()) {
    if (wakeLock) { const w = wakeLock; wakeLock = null; try { await w.release(); } catch (e) { /* schon frei */ } }
    return;
  }
  if (wakeLock || wakeBusy) return;
  wakeBusy = true;
  try {
    const w = await navigator.wakeLock.request('screen');     // im Artifact-iframe ggf. per Permissions-Policy blockiert
    if (!wakeWanted()) { try { await w.release(); } catch (e) { /* egal */ } }
    else { wakeLock = w; w.addEventListener?.('release', () => { if (wakeLock === w) wakeLock = null; }); }
  } catch (e) { wakeLock = null; }
  finally { wakeBusy = false; }
}

/* ---------- T19: Änderungen aus anderen Tabs ---------- */
window.addEventListener('storage', e => {
  if (e.key === PROF_KEY) {   // Profil-Liste in einem anderen Tab geändert: Liste nachladen, eigenes Profil bleibt
    loadProfiles(true);
    if (!G && route !== 'game' && route !== 'result') render();
    return;
  }
  /*<pwa>*/if (e.key === AC_KEY) { acOtherTab(); return; } if (e.key === LG_WIPE) { if (e.newValue) location.reload(); return; }/*</pwa>*/
  if (e.key !== PKEY || e.newValue == null) return;
  let d;
  try { d = migrate(JSON.parse(e.newValue)); } catch (err) { return; }
  if (G || route === 'game' || route === 'result') {
    // Im Spiel nichts austauschen; beim nächsten Speichern zusammenführen
    otherTab = otherTab ? keepSv(mergeStates(otherTab, d), d) : d;
    toast(t('store.other.game'));
    return;
  }
  /*<pwa>*/if (ACCT_ON && d.updatedAt === S.updatedAt && S.updatedAt) { S = d; return; }/*</pwa>*/   // nur der Konto-Abgleich hat gespeichert
  S = d; hadLocal = true;   // außerhalb des Spiels: Stand des anderen Tabs übernehmen (dort wurde zuletzt gespeichert)
  applyTheme(); render(); toast(t('store.other'));
});

/* ---------- Sichtbarkeit / Netz ---------- */
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { wakeSync(); retryCloud(); }
});
window.addEventListener('online', () => retryCloud());

/* ---------- T21: Theme-Farbe folgt dem In-App-Theme ---------- */
function syncThemeColor() {
  try {
    const metas = $$('meta[name="theme-color"]');
    if (!metas.length) return;
    const bg = getComputedStyle(document.documentElement).backgroundColor;
    if (bg) metas.forEach(m => m.setAttribute('content', bg));
  } catch (e) { /* egal */ }
}

/* ---------- T7: Backup ---------- */
const BAK_KEY = 'oche.v1.bak';   // Hauptprofil; weitere Profile: <Profil-Schlüssel>.bak
const bakKey = () => PKEY + '.bak';
const careerGames = () => S.sessions.length + Object.values(S.agg).reduce((a, g) => a + ((g.x && g.x.n) || 0), 0);
function backupDone(msg) {
  S.profile.lastBackupAt = Date.now(); S.profile.backupN = careerGames();
  commit(); toast(msg);
  if (route === 'settings' || route === 'home') render();
}
/* Datei speichern (PWA): ① Teilen-Menü mit Datei, ② Download über Blob-URL. → true | 'abort' | false
   Der Download-Code wird nur in die PWA-Variante gebaut (build.py entfernt die pwa-Marker im Artifact). */
async function saveFile(name, txt, title, mime = 'application/json') {
  /*<pwa>*/
  if (!IS_ARTIFACT) {
    try {
      if (typeof File === 'function' && navigator.canShare && navigator.share) {
        const file = new File([txt], name, { type: mime });
        if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title }); return 'shared'; }
      }
    } catch (e) { if (e && e.name === 'AbortError') return 'abort'; /* NotAllowedError u. a.: nächsten Weg probieren */ }
    try {
      if ('download' in HTMLAnchorElement.prototype && window.URL && URL.createObjectURL) {
        const url = URL.createObjectURL(new Blob([txt], { type: mime }));
        const a = document.createElement('a');
        a.href = url; a.download = name; a.style.display = 'none';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        return 'saved';
      }
    } catch (e) { /* weiter */ }
  }
  /*</pwa>*/
  return false;
}
/* B8: Artifact-Backup als Datei über die Plattform-Funktion „downloads“ (null → nur Zwischenablage) */
let DL = null;
async function initDownloads() {
  if (!IS_ARTIFACT) return;
  try { DL = (await window.claude?.use?.('downloads')) || null; } catch (e) { DL = null; }
  if (DL && route === 'settings') render();
}
async function exportBackup() {
  const txt = JSON.stringify(S), name = `oche-backup-${dayKey()}.json`;
  if (IS_ARTIFACT && DL && typeof DL.save === 'function') {
    try { await DL.save({ filename: name, data: txt }); backupDone(t('data.saved')); return; }
    catch (e) { toast(esc(t('data.dlFail'))); return; }   // abgelehnt oder fehlgeschlagen: nichts gesichert
  }
  const r = await saveFile(name, txt, t('data.backupTitle'));
  if (r === 'abort') return;
  if (r === 'shared') { backupDone(t('data.shared')); return; }
  if (r === 'saved') { backupDone(t('data.saved')); return; }
  // ③ Zwischenablage (Artifact ohne downloads)
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(txt); backupDone(t('data.copied')); return; }
  } catch (e) { /* Fallback: Text markieren */ }
  exportOpen = true; route === 'settings' ? render() : go('settings');
  const ta = $('#exportTa'); if (ta) { ta.focus(); ta.select(); }
  toast(t('data.copyFail'));
}
/* Sicherung vor Import/Reset → Toast „Rückgängig“ */
let bakMem = null;   // Sicherung auch im Speicher: klappt das Schreiben nicht, darf „Rückgängig“ keinen älteren Stand holen
function stashBackup() {
  bakMem = JSON.stringify(S);
  try { localStorage.setItem(bakKey(), bakMem); return true; }
  catch (e) { try { localStorage.removeItem(bakKey()); } catch (e2) { /* egal */ } return false; }
}
function undoToast(msg) {
  /*<pwa>*/const post = ACCT_ON && acOn() ? copyState(S) : null;/*</pwa>*/
  toast(esc(msg), { label: t('data.undo'), fn: () => {
    let d = null;
    try { d = JSON.parse(bakMem || localStorage.getItem(bakKey()) || 'null'); } catch (e) { d = null; }
    if (!d) return;
    let u = migrate(d); const prev = S.resetAt;
    /*<pwa>*/if (post && S.updatedAt !== post.updatedAt) u = acSince(u, S, post);/*</pwa>*/   // inzwischen von einem anderen Gerät Dazugekommenes behalten
    S = keepSv(u, S); compact(); S.resetAt = resetNow(prev); commit(); applyTheme(); render(); toast(t('data.undone'));
  } }, 8000);
}
async function importText(raw) {
  let d;
  try { d = JSON.parse(String(raw || '').trim()); } catch (e) { toast(t('data.invalid')); return; }
  /*<pwa>*/const all = lgSplit(d); if (all) d = all.cur;/*</pwa>*/
  if (!isObj(d) || !isObj(d.profile) || !isObj(d.levels)) { toast(t('data.invalid')); return; }
  const ok = await ask({ title: t('data.importAsk.title'), text: t('data.importAsk.text'), buttons: [{ label: t('data.importAsk.ok'), value: true, kind: 'primary' }, { label: t('cancel'), value: false, kind: 'ghost' }] });
  if (!ok) return;
  stashBackup();
  const pre = S;
  S = keepSv(migrate(d), pre);
  if (pre.profile.settings.langTs > S.profile.settings.langTs) keepLang(S, pre);   // zuletzt gewählte Sprache gilt, wie beim Zusammenführen
  compact(); S.resetAt = resetNow(Math.max(pre.resetAt, S.resetAt)); importOpen = false; commit(); applyTheme(); render();
  /*<pwa>*/if (all) await lgRest(all);/*</pwa>*/
  undoToast(t('data.imported'));
}
function pickBackupFile() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'application/json,.json,text/plain'; inp.style.display = 'none';/*<native>*/ if (!NV.ios) inp.removeAttribute('accept');   // Die Dateiauswahl von Android graut .json sonst je nach Quelle aus/*</native>*/
  inp.addEventListener('change', () => {
    const f = inp.files && inp.files[0];
    inp.remove();
    if (!f) return;
    const r = new FileReader();
    r.onload = () => importText(r.result);
    r.onerror = () => toast(t('data.invalid'));
    r.readAsText(f);
  });
  document.body.appendChild(inp);
  inp.click();
}
async function resetAll() {
  const ok = await ask({ title: t('data.reset.title'), text: hasCloud()/*<pwa>*/ || acOn()/*</pwa>*/ ? t('data.reset.text.cloud') : t('data.reset.text'), buttons: [{ label: t('cancel'), value: false, kind: 'primary' }, { label: t('data.reset.ok'), value: true, kind: 'danger' }] });
  if (!ok) return;
  stashBackup();
  const prev = S.resetAt;
  S = keepSv(keepLang(freshState()), S); S.profile.ob = 1; S.resetAt = resetNow(prev); commit(); clearGame(); G = null; applyTheme(); go('home');
  undoToast(t('data.resetDone'));
}
/* Erinnerung (nur PWA ohne Cloud): > 14 Tage und ≥ 10 Sessions seit dem letzten Backup */
function backupDue() {
  if (hasCloud()/*<pwa>*/ || acOn()/*</pwa>*/ || storeState === 'none') return 0;
  const n = careerGames() - (S.profile.backupN || 0);
  const since = Date.now() - Math.max(S.profile.lastBackupAt || 0, S.profile.backupSnooze || 0);
  return n >= 10 && since > 14 * 864e5 ? n : 0;
}
function backupCard() {
  const n = backupDue();
  if (!n) return '';
  return `<section class="card tip-card bk-card">${icon('copy')}<div><p>${esc(t('data.reminder', { n }))}</p>
    <div class="btn-row"><button class="btn secondary small" data-act="backupExport">${esc(t('data.reminder.btn'))}</button><button class="btn ghost small" data-act="backupLater">${esc(t('data.reminder.later'))}</button></div></div></section>`;
}

/* ---------- T8: Hinweis im Safari-Tab + Speicherstatus ---------- */
function installHintDue() {
  if (IS_ARTIFACT || isStandalone() || S.profile.hintInstall) return false;
  const ua = navigator.userAgent || '';
  return /Safari\//.test(ua) && !/Chrome|CriOS|Chromium|Edg|Android|FxiOS|Firefox/.test(ua);
}
function installCard() {
  if (!installHintDue()) return '';
  return `<section class="card tip-card inst-card">${icon('info')}<div><p><b style="color:var(--chalk)">${esc(t('install.title'))}</b> ${esc(t('install.text'))}</p>
    <button class="link-btn" data-act="installOk">${esc(t('install.ok'))} ${icon('check')}</button></div></section>`;
}
const fmtBytes = b => b >= 1048576 ? fmt(b / 1048576, 1) + ' MB' : fmtI(Math.max(1, b / 1024)) + ' KB';
async function fillStorageInfo() {
  const el = $('#storeInfo');
  if (!el) return;
  const st = navigator.storage;
  let p = null, used = null;
  try { if (st && st.persisted) p = await st.persisted(); } catch (e) { p = null; }
  try { if (st && st.estimate) { const e = await st.estimate(); used = e && e.usage; } } catch (e) { used = null; }
  if (!document.body.contains(el)) return;
  const parts = [];
  if (p != null) parts.push(p ? t('set.persist.yes') : t('set.persist.no'));
  if (used != null) parts.push(t('set.persist.used', { size: fmtBytes(used) }));
  el.innerHTML = parts.length ? `${p ? icon('check') : ''}${esc(parts.join(' · '))}` : '–';
}

/* ---------- T13: Über Oche ---------- */
function aboutHtml() {
  return `<span class="eyebrow">Oche</span><h2>${esc(t('about.title'))}</h2>
    <div class="about">
      <div class="set-row"><span>${esc(t('about.version'))}</span><b class="num">${/*<native>*/esc(nvVer()) + ' · ' + /*</native>*/esc(APP_BUILD)}</b></div>
      <h3>${esc(t('about.privacy'))}</h3><p>${esc(IS_ARTIFACT ? t('about.privacy.artifact') : /*<pwa>*/ACCT_ON ? acT('privacy') : /*</pwa>*/t('about.privacy.pwa'))}</p>${/*<pwa>*/lgFoot() + /*</pwa>*/''}
      <h3>${esc(t('about.licenses'))}</h3><p>${esc(t('about.licenses.text'))}${IS_ARTIFACT ? '' : ` <a href="fonts/OFL.txt" target="_blank" rel="noopener">${esc(t('about.ofl'))}</a>`}</p>${/*<native>*/`<p>${esc(t('nv.oss'))} <a href="lizenzen">${esc(t('nv.oss.a'))}</a></p>` + /*</native>*/''}
    </div>
    <div class="stack"><button class="btn ghost" data-act="closeSheet">${esc(t('about.close'))}</button></div>`;
}

/* ---------- T22: Shortcuts aus dem Manifest (?start=x01 | doubles | level) ---------- */
function startShortcut() {
  let p = null;
  try { p = new URLSearchParams(location.search).get('start'); } catch (e) { p = null; }
  if (!p) return;
  try { history.replaceState(history.state, '', location.pathname + location.hash); } catch (e) { /* egal */ }
  if (G) return;                                   // laufendes Spiel geht vor
  if (p === 'x01') startGame(freeCfg('x01', { start: 501 }));
  else if (p === 'doubles') { go('train'); openSetup('doubles'); }
  else if (p === 'level') { go('path'); setTimeout(() => openLevel(currentLevel()), 60); }
}

const SYS_ACT = {
  backupExport: () => exportBackup(),
  backupFile: () => pickBackupFile(),
  backupLater: () => { S.profile.backupSnooze = Date.now(); commit(); render(); },
  installOk: () => { S.profile.hintInstall = Date.now(); commit(); render(); },
  about: () => openSheet(aboutHtml(), t('about.title')),
  copyErrlog: () => copyErrlog()
};

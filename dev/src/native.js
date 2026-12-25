/*<native>*/
/* =========================================================
   HÜLLE FÜR ANDROID UND iOS (Phase M, nur Bauziel „native“)
   Diese Datei steht als erste im Bündel. Sie bildet die Schnittstellen, die der übrige Code vom Browser kennt, auf die Plugins von Capacitor ab
   (Teilen, Vorlesen, Spracheingabe, Vibration, Bildschirm anlassen). Der Code der App bleibt dadurch derselbe wie in der PWA.
   Funktionen, die in der Hülle anders arbeiten, werden hier ersetzt: Zurück, Datei speichern, Hinweise der Web-App, Rechtsseiten.
   Fehlt die Brücke (Seite in einem Browser geöffnet), startet die App ohne sie.

   Zweite Sicherung: iOS darf den Web-Speicher bei Platzmangel leeren. Deshalb liegt derselbe Stand zusätzlich als Datei im Bereich der App:
     stand/stand.json (aktuell), stand/neu.json (wird gerade geschrieben), stand/alt.json (Stand davor)
     { app, v, id: Kennung dieser Linie, n: laufende Nummer, ts, h: Prüfsumme, k: { oche.…: Text } }
   Erst wird neu.json ganz geschrieben, dann umbenannt. Bricht die App mittendrin ab, ist immer mindestens eine Datei heil.
   Im Web-Speicher steht unter oche.nativ {id, n} die Nummer der letzten Sicherung. Daran erkennt der Start, wer neuer ist:
     gleiche Linie, Nummer erreicht → Web-Speicher gilt; Datei weiter → je Profil der spätere Stand; andere Linie (Speicher war weg, es wurde
     schon neu gespielt) → mergeStates() wie bei zwei Geräten. Neueres wird nie durch Älteres ersetzt.
   Nicht in der Datei: Anmelde-Schlüssel, Basis-Stände des Kontos, Fehlerprotokoll. Nach einer Wiederherstellung meldet man sich neu an.
   ========================================================= */
const CAP = window.Capacitor || { Plugins: {} };
const NV = { on: !!(CAP.Plugins && CAP.Plugins.App && CAP.Plugins.Filesystem), ios: !!(CAP.getPlatform && CAP.getPlatform() === 'ios'), ver: null, id: '', n: 0, off: false, hold: false, dirty: false, t: null, due: 0, run: null, purge: false, at: 0, last: '', note: '', doc: null, style: '' };
const NV_MARK = 'oche.nativ', NV_URL = 'oche.url', NV_DIR = 'stand/', NV_RECS = 'ansagen/', NV_OUT = 'teilen';
const NV_SKIP = /^oche\.(probe$|wipe$|nativ$|url$|errlog$|mic$|ret$|acct\.m$|acct\.b\.)|\.(bak|corrupt|prelink)$/;
const NV_STATE = /^oche\.v1(\.p\.[a-z0-9]{4,12})?$/;
const nvStore = () => NV.ios ? 'LIBRARY' : 'DATA', nvRecStore = () => NV.ios ? 'LIBRARY_NO_CLOUD' : 'DATA';
/* Plugin aufrufen; liefert immer ein Promise */
function nvCall(plugin, fn, o) {
  const p = CAP.Plugins && CAP.Plugins[plugin];
  if (!p || typeof p[fn] !== 'function') return Promise.reject(new Error(plugin + '.' + fn + ' fehlt'));
  try { return Promise.resolve(p[fn](o || {})); } catch (e) { return Promise.reject(e); }
}
const nvQuiet = (...a) => nvCall(...a).catch(() => null);
function nvOn(plugin, ev, fn) { try { const p = CAP.Plugins[plugin], h = p && p.addListener && p.addListener(ev, fn); if (h && h.catch) h.catch(() => {}); } catch (e) { /* ohne dieses Ereignis weiter */ } }
const nvWithin = (p, ms) => Promise.race([p, new Promise((r, j) => setTimeout(() => j(Object.assign(new Error('Zeit abgelaufen'), { late: true })), ms))]);
const nvJson = x => { try { return JSON.parse(x); } catch (e) { return null; } };
const nvRand = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), x => (x % 36).toString(36)).join('');

/* ---------- Zweite Sicherung: schreiben ---------- */
function nvHash(s) {
  let a = 0x811c9dc5, b = 5381;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b, 33) ^ c; }
  return (a >>> 0).toString(36) + '.' + (b >>> 0).toString(36) + '.' + s.length.toString(36);
}
/* Verknüpfungen mit dem Konto ohne Anmelde-Schlüssel */
function nvLinks(raw) {
  const d = nvJson(raw), o = { hint: 0, pl: null, t: null, links: {} };
  if (!isObj(d)) return '';
  o.hint = num(d.hint);
  if (isObj(d.links)) for (const id in d.links) { const l = d.links[id]; if (isObj(l)) o.links[id] = { u: l.u, e: l.e, n: l.n }; }
  return JSON.stringify(o);
}
function nvKeys() {
  const k = {};
  for (const x of Object.keys(localStorage).sort()) {
    if (!x.startsWith('oche.') || NV_SKIP.test(x)) continue;
    const v = x === AC_KEY ? nvLinks(localStorage.getItem(x)) : localStorage.getItem(x);
    if (v) k[x] = v;
  }
  return k;
}
function nvDirty(key, gone) {
  if (!NV.on || NV.off || !String(key).startsWith('oche.') || NV_SKIP.test(key)) return;
  NV.dirty = true;
  if (gone && NV_STATE.test(key)) NV.purge = true;                 // Stand bewusst gelöscht: sofort schreiben und auch den Stand davor entfernen
  const due = Date.now() + (NV.purge ? 0 : key === GAME_KEY ? 4000 : 1500);      // während eines Spiels seltener; beim Wechsel in den Hintergrund sofort
  if (NV.t && NV.due <= due) return;
  clearTimeout(NV.t); NV.due = due; NV.t = setTimeout(nvSave, due - Date.now());
}
function nvSave() {
  clearTimeout(NV.t); NV.t = null;
  if (!NV.on || NV.off || !NV.dirty) return NV.run || Promise.resolve();
  if (NV.run) return NV.run.then(nvSave);
  NV.run = nvWrite().catch(e => {
    NV.dirty = true; logError('Sicherung: ' + (e && e.message));
    if (!NV.off) { clearTimeout(NV.t); NV.due = Date.now() + 30000; NV.t = setTimeout(nvSave, 30000); }
  }).then(() => { NV.run = null; });
  return NV.run;
}
async function nvWrite() {
  if (NV.hold && !await nvRelease()) throw new Error('sicherung-unlesbar');
  const purge = NV.purge; NV.dirty = NV.purge = false;
  const k = nvKeys(), h = nvHash(JSON.stringify(k));
  if (h === NV.last && !purge) return;
  const n = NV.n + 1, f = (path, o) => ({ path: NV_DIR + path, directory: nvStore(), ...o });
  try { await nvCall('Filesystem', 'writeFile', f('neu.json', { data: JSON.stringify({ app: 'oche-stand', v: 1, id: NV.id, n, ts: Date.now(), h, k }), encoding: 'utf8', recursive: true })); } catch (e) { NV.purge = NV.purge || purge; throw e; }
  // Ab hier ist der Stand sicher; das Umbenennen räumt nur auf
  NV.n = n; NV.last = h; NV.at = Date.now();
  if (NV.off) return;
  try { localStorage.setItem(NV_MARK, JSON.stringify({ id: NV.id, n })); } catch (e) { /* Web-Speicher voll: Die Datei ist trotzdem da */ }
  const mv = (from, to) => ({ from: NV_DIR + from, to: NV_DIR + to, directory: nvStore(), toDirectory: nvStore() });
  await nvQuiet('Filesystem', 'deleteFile', f('alt.json'));
  await nvQuiet('Filesystem', 'rename', mv('stand.json', 'alt.json'));
  try { await nvCall('Filesystem', 'rename', mv('neu.json', 'stand.json')); } catch (e) { NV.last = ''; NV.purge = NV.purge || purge; throw e; }      // nächster Versuch schreibt wieder ganz
  if (purge) await nvQuiet('Filesystem', 'deleteFile', f('alt.json'));
  if (route === 'settings') fillStorageInfo();
}
/* Jede Änderung am Web-Speicher merken – an einer Stelle statt an jeder, die speichert */
if (NV.on) try {
  const P = Storage.prototype, set0 = P.setItem, rem0 = P.removeItem, ls = window.localStorage;
  P.setItem = function (k, v) { set0.call(this, k, v); if (this === ls) nvDirty(k); };
  P.removeItem = function (k) { rem0.call(this, k); if (this === ls) nvDirty(k, true); };
} catch (e) { /* Web-Speicher gesperrt: Die App warnt selbst */ }

/* ---------- Zweite Sicherung: lesen und zusammenführen ---------- */
const nvMissing = e => /OS-PLUG-FILE-0008|not exist|no such file/i.test(String(e && e.code || '') + ' ' + String(e && e.message));
/* → { f: beste heile Sicherung | null, bad: beschädigte gefunden, err: nicht lesbar (nichts überschreiben!) } */
async function nvRead() {
  const o = { f: null, bad: false, err: false };
  for (const p of ['stand.json', 'neu.json', 'alt.json']) {
    let r;
    try { r = await nvWithin(nvCall('Filesystem', 'readFile', { path: NV_DIR + p, directory: nvStore(), encoding: 'utf8' }), window.__ocheNvRead || 6000); }
    catch (e) {
      if (nvMissing(e)) continue;
      if (e && e.late) { o.err = true; break; }                    // Dateisystem antwortet nicht: Start nicht weiter aufhalten
      // iOS verweigert Text, der mitten in einem Umlaut abgeschnitten ist. Lässt sich die Datei roh lesen, ist sie beschädigt, nicht unlesbar.
      try { await nvWithin(nvCall('Filesystem', 'readFile', { path: NV_DIR + p, directory: nvStore() }), window.__ocheNvRead || 6000); o.bad = true; } catch (e2) { if (!nvMissing(e2)) o.err = true; }
      continue;
    }
    const d = nvJson(r && r.data);
    if (!isObj(d) || d.app !== 'oche-stand' || d.v !== 1 || !isObj(d.k) || typeof d.id !== 'string' || d.h !== nvHash(JSON.stringify(d.k))) { o.bad = true; continue; }
    if (!o.f || (d.id === o.f.id ? d.n > o.f.n : d.ts > o.f.ts)) o.f = d;
  }
  return o;
}
const nvMark = () => { const m = nvJson(localStorage.getItem(NV_MARK)); return isObj(m) && typeof m.id === 'string' ? m : null; };
/* Sicherung in den Web-Speicher holen. → '' nichts geändert | 'all' alles wiederhergestellt | 'part' ergänzt */
function nvMerge(F) {
  const m = nvMark(), same = !!m && m.id === F.id, done = same && num(m.n) >= F.n, get = k => localStorage.getItem(k), put = (k, v) => localStorage.setItem(k, v);
  let mine = Object.keys(localStorage).filter(k => NV_STATE.test(k));
  const theirs = Object.keys(F.k).filter(k => NV_STATE.test(k) && isObj(nvJson(F.k[k])));
  if (done) {      // Der Web-Speicher kennt diese Sicherung schon: nur Unlesbares und Verlorenes ersetzen. Ein Profil, das auch in der Liste fehlt, hat der Nutzer gelöscht.
    const l = nvJson(get(PROF_KEY)), inList = k => k === STORE_KEY || (isObj(l) && Array.isArray(l.list) && l.list.some(p => isObj(p) && 'oche.v1.p.' + p.id === k));
    const bad = theirs.filter(k => get(k) != null ? !isObj(nvJson(get(k))) : inList(k));
    bad.forEach(k => put(k, F.k[k])); return bad.length ? 'part' : '';
  }
  // Konto: neue Gerätekennung und „abgemeldet“. Ohne Basis-Stand führt der Abgleich nach dem Anmelden vorsichtig zusammen, nichts zählt doppelt.
  const links = () => {
    const d = nvJson(F.k[AC_KEY]); if (!isObj(d) || !isObj(d.links)) return;
    for (const id in d.links) d.links[id] = { ...d.links[id], d: nvRand(8), q: 0, f: 0, s: null, lost: 1 };
    put(AC_KEY, JSON.stringify(d));
  };
  let hit = '', took = false, older = false;
  // Die Sicherung ist weiter und kennt ein Profil nicht mehr: Es wurde gelöscht, nur der Web-Speicher ist zurückgefallen.
  const gone = !same ? [] : mine.filter(k => k !== STORE_KEY && !(k in F.k) && num((nvJson(get(k)) || {}).updatedAt) <= num(F.ts));
  for (const k of gone) { for (const x of ['', '.bak', '.corrupt']) localStorage.removeItem(k + x); hit = 'part'; }
  mine = mine.filter(k => !gone.includes(k));
  if (!mine.length && !gone.length) {
    if (!theirs.length) return '';
    for (const k in F.k) if (k.startsWith('oche.') && k !== AC_KEY && !NV_SKIP.test(k)) put(k, F.k[k]);
    links(); return 'all';
  }
  for (const k of theirs) {
    const raw = get(k), a = nvJson(raw), b = nvJson(F.k[k]);
    if (raw === F.k[k]) continue;
    if (!isObj(a) || (same && (num(b.updatedAt) > num(a.updatedAt) || num(b.resetAt) > num(a.resetAt)))) { put(k, F.k[k]); took = true; }
    else { put(k, JSON.stringify(mergeStates(migrate(a), migrate(b)))); older = older || same; }      // andere Linie, oder die Uhr wurde zurückgestellt: nichts verwerfen
    hit = 'part';
  }
  // Profil-Liste ergänzen: Profile, die nur in der Sicherung stehen, kamen eben dazu
  const la = nvJson(get(PROF_KEY)), lb = nvJson(F.k[PROF_KEY]), lost = p => gone.includes('oche.v1.p.' + (p && p.id));
  if ((isObj(lb) && Array.isArray(lb.list)) || (gone.length && isObj(la) && Array.isArray(la.list))) {
    const L = isObj(la) && Array.isArray(la.list) ? la : { cur: 'main', list: [{ id: 'main', nm: '', c: 0 }] }, keep = L.list.filter(p => !lost(p));
    const add = (isObj(lb) && Array.isArray(lb.list) ? lb.list : []).filter(p => isObj(p) && !keep.some(q => isObj(q) && q.id === p.id));
    if (add.length || keep.length < L.list.length || !isObj(la)) put(PROF_KEY, JSON.stringify({ ...L, cur: lost({ id: L.cur }) ? 'main' : L.cur, list: keep.concat(add) }));
  }
  // Laufendes Spiel: bei gleicher Linie gilt das der Sicherung, denn sie ist weiter
  const ga = nvJson(get(GAME_KEY)), gb = nvJson(F.k[GAME_KEY]), ev = g => isObj(g) && Array.isArray(g.events) ? g.events.length : -1;
  if (isObj(gb) && !older && (!ga || (same && (ga.t0 !== gb.t0 || ev(gb) > ev(ga))))) { put(GAME_KEY, F.k[GAME_KEY]); hit = hit || 'part'; }
  else if (ga && !isObj(gb) && same && took) localStorage.removeItem(GAME_KEY);      // in der Sicherung war das Spiel schon beendet und eingerechnet
  if (!nvJson(get(AC_KEY))) links();
  for (const k in F.k) if (k.startsWith(FR_KEY) && !get(k)) put(k, F.k[k]);
  return hit;
}
function nvLine(F) {
  NV.id = F ? F.id : nvRand(10); NV.n = F ? F.n : 0; NV.last = '';
  try { localStorage.setItem(NV_MARK, JSON.stringify({ id: NV.id, n: NV.n })); } catch (e) { /* egal */ }
}
async function nvRestore() {
  let r;
  try { r = await nvRead(); } catch (e) { r = { f: null, bad: false, err: true }; }
  try {
    if (r.f) { if (nvMerge(r.f)) NV.note = 'nv.back'; nvLine(r.f); NV.hold = r.err; }      // eine der Dateien war nicht lesbar: vor dem ersten Schreiben noch einmal nachsehen
    else if (r.err) NV.hold = true;                              // vielleicht liegt dort ein Stand: nie blind überschreiben
    else { const has = Object.keys(localStorage).some(k => NV_STATE.test(k)); nvLine(null); if (r.bad && !has) NV.note = 'nv.bad'; }
  } catch (e) { logError('Wiederherstellen: ' + (e && e.message), e && e.stack); NV.hold = true; }
  NV.dirty = true;
}
/* Beim Start war die Sicherung nicht lesbar: später noch einmal versuchen, erst danach schreiben */
async function nvRelease() {
  const r = await nvRead();
  if (!r.f) { if (r.err) return false; nvLine(null); NV.hold = false; return true; }
  if (G || route === 'game') return false;
  const x = nvMerge(r.f); nvLine(r.f); NV.hold = false;
  if (x) { NV.off = true; location.reload(); return false; }
  return true;
}
/* „Alles von diesem Gerät löschen“: zuerst die Dateien. Klappt das nicht, bricht das Löschen mit Meldung ab. */
async function nvWipe() {
  if (!NV.on) return;
  NV.off = true; clearTimeout(NV.t);
  if (NV.run) await nvWithin(NV.run, 5000).catch(() => {});
  const del = async (path, directory) => { try { await nvCall('Filesystem', 'rmdir', { path, directory, recursive: true }); } catch (e) { if (!nvMissing(e)) { NV.off = false; NV.last = ''; nvDirty(STORE_KEY); throw e; } } };
  await del('stand', nvStore()); await del('ansagen', nvRecStore()); await nvQuiet('Filesystem', 'rmdir', { path: NV_OUT, directory: 'CACHE', recursive: true });
}

/* ---------- Eigene Ansagen: jede Aufnahme zusätzlich als Datei, ohne Cloud-Sicherung ---------- */
const nvRecPath = id => ({ path: NV_RECS + id + '.json', directory: nvRecStore() });
async function nvRecPut(id, v) {
  if (!NV.on || !v || !v.blob) return;
  try { await nvCall('Filesystem', 'writeFile', { ...nvRecPath(id), data: JSON.stringify({ type: v.blob.type || v.type || '', ts: v.ts || 0, data: b64(await v.blob.arrayBuffer()) }), encoding: 'utf8', recursive: true }); }
  catch (e) { logError('recPut: ' + (e && e.message)); }
}
const nvRecDel = id => NV.on ? nvQuiet('Filesystem', 'deleteFile', nvRecPath(id)) : null;
async function nvRecRestore() {
  if (!NV.on || !REC.on) return;
  const d = await nvQuiet('Filesystem', 'readdir', { path: 'ansagen', directory: nvRecStore() });
  let n = 0;
  for (const f of (d && d.files) || []) {
    const id = String(f && f.name || f).replace(/\.json$/, '');
    if (!CALL_IDS.includes(id) || REC.keys.has(id)) continue;
    const r = await nvQuiet('Filesystem', 'readFile', { ...nvRecPath(id), encoding: 'utf8' }), x = nvJson(r && r.data);
    if (!isObj(x) || typeof x.data !== 'string' || !/^audio\/[\w.+-]+(;[\w=.+-]+)?$/.test(x.type)) continue;
    try { await recTx('readwrite', st => st.put({ blob: new Blob([Uint8Array.from(atob(x.data), c => c.charCodeAt(0))], { type: x.type }), type: x.type, ts: num(x.ts) }, id)); REC.keys.add(id); n++; } catch (e) { /* einzelne Datei unlesbar */ }
  }
  if (n && route === 'settings') render();
}
const webRecInit = recInit;
recInit = async () => { await webRecInit(); await nvRecRestore(); };

/* ---------- Schnittstellen des Browsers auf Plugins abbilden ---------- */
const nvDef = (o, k, v) => { try { Object.defineProperty(o, k, { value: v, configurable: true, writable: true }); } catch (e) { /* bleibt, wie es ist */ } };
const nvAbort = () => { const e = new Error('abgebrochen'); e.name = 'AbortError'; return e; };
async function nvShare({ files, title, text, url } = {}) {
  const uris = [];
  if (files && files.length) {
    await nvQuiet('Filesystem', 'rmdir', { path: NV_OUT, directory: 'CACHE', recursive: true });
    for (const f of files) uris.push((await nvCall('Filesystem', 'writeFile', { path: NV_OUT + '/' + f.name, directory: 'CACHE', data: b64(await f.arrayBuffer()), recursive: true })).uri);
  }
  try { await nvCall('Share', 'share', { ...(title ? { title, dialogTitle: title } : {}), ...(text ? { text } : {}), ...(url ? { url } : {}), ...(uris.length ? { files: uris } : {}) }); }
  catch (e) { throw /cancel/i.test(String(e && e.message)) ? nvAbort() : e; }
}
if (NV.on) {
  nvDef(navigator, 'share', nvShare);
  nvDef(navigator, 'canShare', d => !(d && d.files) || Array.from(d.files).every(f => f instanceof File));
  saveFile = async (name, txt, title, mime = 'application/json') => {
    try { await nvShare({ files: [new File([txt], name, { type: mime })], title }); return 'shared'; }
    catch (e) { if (e && e.name === 'AbortError') return 'abort'; logError('Teilen: ' + (e && e.message)); return false; }
  };
  nvDef(navigator, 'vibrate', p => {
    if (Array.isArray(p)) nvQuiet('Haptics', 'notification', { type: p[0] === p[1] && p[1] === p[2] ? 'ERROR' : 'SUCCESS' });
    else if (p > 0) nvQuiet('Haptics', 'impact', { style: p <= 12 ? 'LIGHT' : p <= 25 ? 'MEDIUM' : 'HEAVY' });
    return true;
  });
  nvDef(navigator, 'wakeLock', { request: async () => { await nvCall('KeepAwake', 'keepAwake'); return { release: () => nvCall('KeepAwake', 'allowSleep'), addEventListener() {} }; } });
}

/* Kopieren: Manche WebViews verweigern navigator.clipboard; dann auf dem alten Weg */
if (NV.on) {
  const web = navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText.bind(navigator.clipboard) : () => Promise.reject(new Error('fehlt'));
  const old = txt => { const el = document.createElement('textarea'); el.value = txt; el.readOnly = true; el.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.appendChild(el); el.select(); el.setSelectionRange(0, txt.length); const ok = document.execCommand('copy'); el.remove(); if (!ok) throw new Error('copy'); };
  nvDef(navigator, 'clipboard', { writeText: txt => web(txt).catch(() => old(String(txt))) });
}

/* Vorlesen: Stimmen des Systems. Ohne eigene Wahl nimmt das System seine Standardstimme für die Sprache. */
const nvTts = {
  list: [], ls: [], told: false, busy: false, late: null,
  getVoices() { return this.list; },
  cancel() { this.late = null; if (!this.busy) nvQuiet('TextToSpeech', 'stop'); },
  speak(u) {
    if (!u || !String(u.text).trim() || u.volume === 0) return;
    if (this.busy) { this.late = { u, at: Date.now() }; return; }      // iPhone: Solange iOS die Stimmen lädt, hielte jede Ansage auch die Sicherung auf
    const i = u.voice && u.voice.voiceURI === S.profile.settings.callerVoice ? this.list.indexOf(u.voice) : -1;
    nvCall('TextToSpeech', 'speak', { text: u.text, lang: (u.lang || 'de-DE').replace('_', '-'), rate: u.rate || 1, pitch: u.pitch || 1, volume: 1, queueStrategy: 1, ...(i >= 0 ? { voice: i } : {}) })
      .catch(() => { if (!this.told) { this.told = true; toast(esc(nvT('tts')), null, 6000); } });
  },
  addEventListener(ev, f) { if (ev === 'voiceschanged') this.ls.push(f); },
  async load(tries = 4) {
    const own = NV.ios && !!CAP.Plugins.Stimmen; this.busy = own;          // eigener Baustein (CapacitorView.swift), blockiert die anderen nicht
    const r = own ? await nvQuiet('Stimmen', 'liste') : await nvQuiet('TextToSpeech', 'getSupportedVoices'), l = this.late; this.busy = false; this.late = null;
    if (l && Date.now() - l.at < 2500) this.speak(l.u);
    const v = r && Array.isArray(r.voices) ? r.voices : [];
    if (v.length) { this.list = v.map(x => ({ voiceURI: String(x.voiceURI || x.name), name: String(x.name || x.voiceURI), lang: String(x.lang || '') })); this.ls.forEach(f => f()); }
    else if (tries > 1) setTimeout(() => this.load(tries - 1), 1500);          // Android: Der Sprachdienst startet erst
  }
};
if (NV.on) { nvDef(window, 'speechSynthesis', nvTts); nvDef(window, 'SpeechSynthesisUtterance', function (x) { this.text = x; this.lang = ''; this.voice = null; this.rate = 1; this.pitch = 1; this.volume = 1; }); }

/* Spracheingabe mit der Schnittstelle des Browsers. Berechtigung erst hier, also beim ersten Antippen nach dem Hinweis der App.
   Android liefert das Ergebnis nach der Sprechpause von selbst. iOS hört von selbst nicht auf: Zwischenergebnisse, und nach kurzer Stille ist Schluss. */
class NvSpeech {
  constructor() { this.lang = 'de-DE'; this.maxAlternatives = 4; this.done = false; this.last = null; this.hs = []; }
  start() { this.go().catch(e => this.fail(e)); }
  async go() {
    const a = await nvCall('SpeechRecognition', 'available');
    if (!a || !a.available) throw { k: NV.ios ? 'network' : 'service-not-allowed' };
    let p = await nvCall('SpeechRecognition', 'checkPermissions');
    if (!p || p.speechRecognition !== 'granted') p = await nvCall('SpeechRecognition', 'requestPermissions');
    if (!p || p.speechRecognition !== 'granted') throw { k: 'not-allowed' };
    if (this.done) return;
    const o = { language: this.lang, maxResults: this.maxAlternatives, popup: false };
    if (!NV.ios) { const r = await nvCall('SpeechRecognition', 'start', { ...o, partialResults: false }); this.give(r && r.matches); return; }
    await this.listen('partialResults', r => { if (r && Array.isArray(r.matches) && r.matches.length) { this.last = r.matches; this.wait(1200); } });
    await this.listen('listeningState', r => { if (r && r.status === 'stopped' && !this.done) this.wait(500, true); });
    await nvCall('SpeechRecognition', 'start', { ...o, partialResults: true });
    if (this.done) nvQuiet('SpeechRecognition', 'stop'); else if (!this.tm) this.wait(6000);
  }
  async listen(ev, f) { this.hs.push(await CAP.Plugins.SpeechRecognition.addListener(ev, f)); }
  wait(ms, end) { if (this.ending && !end) return; this.ending = !!end; clearTimeout(this.tm); this.tm = setTimeout(() => { if (this.ending) this.give(this.last); else this.stop(); }, ms); }
  give(m) {
    if (this.done) return;
    if (!Array.isArray(m) || !m.length) { this.fail({ k: 'no-speech' }); return; }
    this.close(); if (this.onresult) this.onresult({ results: [m.map(s => ({ transcript: String(s) }))] }); if (this.onend) this.onend();
  }
  fail(e) {
    if (this.done) return;
    const s = String(e && e.message), k = e && e.k || (/no match|no speech/i.test(s) ? 'no-speech' : /network|server/i.test(s) ? 'network' : /permission|denied/i.test(s) ? 'not-allowed' : 'audio-capture');
    this.close(); if (this.onerror) this.onerror({ error: k }); if (this.onend) this.onend();
  }
  close() { this.done = true; clearTimeout(this.tm); for (const h of this.hs) try { const p = h && h.remove && h.remove(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* egal */ } this.hs = []; }
  stop() { if (this.done) return; nvQuiet('SpeechRecognition', 'stop'); if (NV.ios) this.wait(900, true); }
  abort() { const d = this.done; this.close(); nvQuiet('SpeechRecognition', 'stop'); if (!d && this.onend) this.onend(); }
}
if (NV.on) nvDef(window, 'SpeechRecognition', CAP.Plugins.SpeechRecognition ? NvSpeech : undefined);

/* ---------- Ton: nach einem Anruf weiter, Aufnahme am iPhone ---------- */
const webUnlock = audioUnlock, webRecToggle = recToggle;
audioUnlock = () => {
  if (REC.mr) return;                                            // während der Aufnahme die Ton-Art nicht umstellen
  if (AUD.unlocked && AUD.ctx && AUD.ctx.state !== 'running') try { const p = AUD.ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* nächster Tipp */ }
  webUnlock();
};
recToggle = async () => {
  try { if (!REC.mr && navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch (e) { /* nicht unterstützt */ }
  await webRecToggle();
  AUD.unlocked = false;                                          // nächster Tipp stellt wieder auf Wiedergabe
};

/* ---------- Zurück: Android-Taste und -Geste, iPhone vom linken Rand wischen ---------- */
function nvBack() {
  if (NV.doc) { nvDocClose(); return; }
  if (bkDepth() > 0) bkStep(); else if (!NV.ios) nvQuiet('App', 'minimizeApp');
}
bkStart = () => {
  BK.on = false;                                                 // kein Browser-Verlauf in der Hülle
  if (!NV.on) return;
  if (!NV.ios) { nvOn('App', 'backButton', nvBack); return; }
  let s = null;
  const tip = () => { let e = $('.nv-swipe'); if (!e) { e = document.createElement('div'); e.className = 'nv-swipe'; e.setAttribute('aria-hidden', 'true'); e.innerHTML = icon('back'); document.body.appendChild(e); } return e; };
  const end = () => { s = null; const e = $('.nv-swipe'); if (e) e.remove(); };
  const on = (ev, f) => document.addEventListener(ev, f, { passive: true, capture: true });
  on('touchstart', e => { const p = e.touches[0]; s = e.touches.length === 1 && p.clientX <= 24 && (NV.doc || bkDepth() > 0) ? { x: p.clientX, y: p.clientY, d: 0 } : null; });
  on('touchmove', e => {
    if (!s) return;
    const p = e.touches[0], dx = p.clientX - s.x, dy = Math.abs(p.clientY - s.y);
    if (e.touches.length > 1 || (dy > 24 && dy > dx)) { end(); return; }
    s.d = dx;
    if (dx > 12) { lpCancel(true); const el = tip(); el.style.top = s.y + 'px'; el.style.setProperty('--p', String(Math.min(1, dx / 80))); el.classList.toggle('go', dx >= 80); }
  });
  on('touchend', () => { const yes = s && s.d >= 80; end(); if (yes) nvBack(); });
  on('touchcancel', end);
};

/* ---------- Rechtsseiten und Lizenzen: liegen in der App, öffnen als eigene Ansicht über allem ---------- */
function nvDoc(k) {
  const d = own(NV_PAGES, k); if (!d) return;
  const from = NV.doc ? NV.doc.lf : document.activeElement;
  if (NV.doc) nvDocClose();
  const en = LANG === 'en' ? 1 : 0, el = document.createElement('div');
  el.className = 'nv-doc'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', d.t[en]);
  el.innerHTML = `<header class="topbar"><button class="icon-btn" aria-label="${esc(t('back'))}">${icon('back')}</button><div class="title"><h1>${esc(d.t[en])}</h1></div></header><div class="nv-text" tabindex="0">${d.h[en]}</div>`;
  el.querySelector('button').addEventListener('click', nvDocClose);
  NV.doc = { el, lf: from };
  for (const x of ['#app', '#layer']) $(x).inert = true;
  document.body.appendChild(el);
  el.querySelector('button').focus({ preventScroll: true });
}
function nvDocClose() {
  if (!NV.doc) return;
  const { el, lf } = NV.doc; NV.doc = null; el.remove();
  for (const x of ['#app', '#layer']) $(x).inert = false;
  if (lf && document.contains(lf)) try { lf.focus({ preventScroll: true }); } catch (e) { /* egal */ }
}
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
  const m = /^(?:(impressum|datenschutz|nutzungsbedingungen|konto-loeschen)\.html|fonts\/(OFL)\.txt|(lizenzen))(?:[?#].*)?$/.exec(a.getAttribute('href'));
  if (!m) return;                                                // https:// und mailto: öffnet die Hülle außerhalb der App
  e.preventDefault(); e.stopPropagation(); nvDoc(m[1] || m[2] || m[3]);
}, true);
document.addEventListener('keydown', e => { if (NV.doc && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); nvDocClose(); } }, true);

/* ---------- Was es nur im Browser gibt ---------- */
installHintDue = () => false;
fillStorageInfo = async () => { const el = $('#storeInfo'); if (el) el.innerHTML = NV.on && NV.at ? icon('check') + esc(nvT('saved', { time: new Date(NV.at).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' }) })) : esc(nvT(NV.hold ? 'hold' : 'wait')); };
const nvVer = () => { const v = NV.ver && NV.ver.version ? NV.ver : APP_VER; return `${v.version} (${v.build})`; };
const nvHide = () => nvQuiet('SplashScreen', 'hide', { fadeOutDuration: 180 });
/* Statusleiste und Tastatur folgen dem Aussehen der App, nicht dem des Systems */
syncThemeColor = () => { const style = isLight() ? 'LIGHT' : 'DARK'; if (NV.style === style) return; NV.style = style; nvQuiet('SystemBars', 'setStyle', { style }); if (NV.ios) nvQuiet('Keyboard', 'setStyle', { style }); };
/* iPhone: Schriftgröße des Systems übernehmen, begrenzt, damit die Tasten im Spiel passen. Android macht das selbst (Grenze in MainActivity). */
function nvFont() {
  if (!NV.ios) return;
  const e = document.createElement('span'); e.style.cssText = 'position:absolute;visibility:hidden;font:-apple-system-body'; e.textContent = 'x'; document.body.appendChild(e);
  const f = clamp(parseFloat(getComputedStyle(e).fontSize) / 17 || 1, 1, 1.3); e.remove();
  document.documentElement.style.setProperty('-webkit-text-size-adjust', Math.round(f * 100) + '%');
}
/* Die Regeln für kleine Höhen rechnen mit dem ganzen Fenster. In der App liegen Statusleiste, Kerbe und Gestenleiste darin, und große Schrift braucht
   mehr Platz: Grenzen entsprechend verschieben, damit Eingabe und Darts über den Tasten immer zu sehen sind. */
const nvMq = [];
let nvProbe = null;
function nvHeights() {
  if (!nvMq.length) { const walk = l => { for (const r of l) { if (r.media && /-height:/.test(r.media.mediaText)) nvMq.push([r.media, r.media.mediaText]); if (r.cssRules) walk(r.cssRules); } }; for (const s of document.styleSheets) try { walk(s.cssRules); } catch (e) { /* fremdes Blatt */ } }
  if (!nvProbe) {      // unsichtbares Maß: Ränder plus eine Zeile Text; ändert sich eines davon, meldet es sich
    nvProbe = document.createElement('div'); nvProbe.setAttribute('aria-hidden', 'true'); nvProbe.textContent = '0';
    nvProbe.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;font-size:100px;line-height:1;padding:var(--safe-t) 0 var(--safe-b)'; document.body.appendChild(nvProbe);
    if (window.ResizeObserver) new ResizeObserver(nvHeights).observe(nvProbe, { box: 'border-box' });
  }
  const c = getComputedStyle(nvProbe), ins = (parseFloat(c.paddingTop) || 0) + (parseFloat(c.paddingBottom) || 0), f = clamp((nvProbe.offsetHeight - ins) / 100 || 1, 1, 1.3);
  for (const [m, t0] of nvMq) { const t1 = t0.replace(/((?:max|min)-height:\s*)([\d.]+)px/g, (x, a, n) => a + Math.round(n * f + ins) + 'px'); if (m.mediaText !== t1) m.mediaText = t1; }
}
/* dartpath://m/12345678 – der Code eines Freundes. Alles andere wird nicht beachtet. */
function nvUrl(u) {
  const m = /^dartpath:\/\/m\/(\d{8})\/?$/i.exec(typeof u === 'string' ? u.slice(0, 200) : '');
  if (!m || !ACCT_ON) return false;
  try { localStorage.setItem(NV_URL, m[1]); } catch (e) { /* egal */ }
  if (NV.doc) nvDocClose();
  frLink(m[1]); return true;
}
const NV_TKEY = 'nv.', nvT = (k, o) => t(NV_TKEY + k, o);
/* Texte: i18n_native.js */

/* ---------- Start: erst die Sicherung prüfen, dann die App wie gewohnt starten ---------- */
async function nvBoot() {
  nvTexts();
  document.documentElement.setAttribute('data-nv', NV.ios ? 'ios' : 'android');
  window.addEventListener('error', nvHide);
  if (NV.on) {
    nvOn('App', 'pause', () => { nvSave(); recStop(); if (dictOn && DICT) try { DICT.stop(); } catch (e) { /* egal */ } });
    nvOn('App', 'resume', () => { nvFont(); nvHeights(); });
    window.addEventListener('resize', nvHeights);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') nvSave(); });
    nvOn('Keyboard', 'keyboardDidShow', () => { const f = document.activeElement; if (f && f.matches && f.matches('input, textarea')) f.scrollIntoView({ block: 'center' }); });
    if (window.matchMedia) matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => syncThemeColor());
    await nvRestore();
    NV.ver = await nvWithin(nvCall('App', 'getInfo'), 2000).catch(() => null);
  }
  try { nvFont(); nvHeights(); start({}); } finally { setTimeout(nvHide, 60); }
  if (!NV.on) return;
  if (NV.note) toast(esc(t(NV.note)), null, 6000);
  nvTts.load(); nvSave();
  nvQuiet('Filesystem', 'rmdir', { path: NV_OUT, directory: 'CACHE', recursive: true });      // geteilte Dateien vom letzten Mal
  nvOn('App', 'appUrlOpen', e => nvUrl(e && e.url));
  // Kaltstart über dartpath://… Android meldet denselben Link nach jedem Neuladen wieder: nur einmal beachten
  const l = await nvQuiet('App', 'getLaunchUrl'), u = String(l && l.url || ''), c = /(\d{8})\/?$/.exec(u);
  if (c && localStorage.getItem(NV_URL) !== c[1]) nvUrl(u);
}
/*</native>*/

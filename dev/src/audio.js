/* =========================================================
   TON, CALLER, ERFOLGS-MOMENTE (Phase B: B6, T17, F01, UX-07) + Screenreader-Ansage (T20)
   - Audio-Freigabe erst nach einer Nutzergeste (iOS): AudioContext + speechSynthesis im ersten pointerdown/keydown.
     navigator.audioSession.type = 'playback' nur per Feature-Detection (Stummschalter, Safari 17+).
   - Caller Stufe 1: speechSynthesis (Aus / Score / Score + Rest), Stimme wählbar, Deutsch oder Englisch.
   - Caller Stufe 2 (nur PWA): eigene Aufnahmen pro Ansage per MediaRecorder in IndexedDB; fehlt eine, spricht TTS.
     Keine fremden Stimmen oder Audiodateien.
   Alles mit Feature-Detection; im Artifact gibt es kein Mikrofon (Aufnahme ausgeblendet).
   ========================================================= */
const AUD = { ctx: null, unlocked: false };
const hasTTS = () => typeof window.speechSynthesis === 'object' && !!window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function';
function audioCtx() {
  if (AUD.ctx) return AUD.ctx;
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return null;
  try { AUD.ctx = new C(); } catch (e) { AUD.ctx = null; }
  return AUD.ctx;
}
/* Erste Geste: Audio freigeben (nur wenn Ton, Caller oder Aufnahmen überhaupt genutzt werden) */
function audioUnlock() {
  const set = S.profile.settings, want = set.sfx || set.caller !== 'off' || REC.keys.size > 0;
  if (!want || AUD.unlocked) return;
  AUD.unlocked = true;
  try { if (navigator.audioSession && 'type' in navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* nicht unterstützt */ }
  const c = audioCtx();
  if (c && c.state === 'suspended') { try { const p = c.resume(); p && p.catch && p.catch(() => {}); } catch (e) { /* egal */ } }
  if (set.caller !== 'off' && hasTTS()) {
    try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch (e) { /* egal */ }
  }
}
document.addEventListener('pointerdown', audioUnlock, true);
document.addEventListener('keydown', audioUnlock, true);

/* ---------- Kurze Töne (WebAudio, synthetisch) ---------- */
function sfx(kind) {
  if (!S.profile.settings.sfx) return;
  const c = audioCtx();
  if (!c || c.state !== 'running') return;
  const notes = kind === '180' ? [523.25, 659.25, 783.99, 1046.5] : kind === 'hf' ? [587.33, 739.99, 880] : [659.25, 880];
  const t0 = c.currentTime + 0.01;
  notes.forEach((f, i) => {
    const o = c.createOscillator(), g = c.createGain(), at = t0 + i * 0.09;
    o.type = 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.16, at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.55);
    o.connect(g); g.connect(c.destination);
    o.start(at); o.stop(at + 0.6);
  });
}

/* ---------- Erfolgs-Momente (UX-07): 180, Ton+, High Finish ---------- */
const MO_MS = { '180': 1900, hf: 2200, ton: 1200 };
let moTimer = null;
function moment(v, legType, name) {
  if (S.profile.settings.moments === false || v.b) return null;
  let kind = null;
  if (v.co && legType && v.pre >= 100) kind = 'hf';
  else if (v.s === 180 && !v.co) kind = '180';
  else if (legType && !v.co && v.s >= 100) kind = 'ton';
  if (!kind) return null;
  sfx(kind);
  closeMoment();
  const el = document.createElement('div');
  el.className = 'moment m-' + kind;
  el.setAttribute('aria-hidden', 'true');
  const num = kind === 'hf' ? v.pre : v.s;
  const route = kind === 'hf' && v.g ? `<span class="mo-route">${v.g.map(x => `<i class="${x[0] === 'T' ? 't' : x[0] === 'D' || x === 'BULL' ? 'd' : ''}">${esc(tokLabel(x))}</i>`).join('')}</span>` : '';
  el.innerHTML = `<div class="mo-band"><span class="mo-ey">${esc(t('mo.' + kind))}</span><span class="mo-num num">${num}</span>${route}${name ? `<span class="mo-sub">${esc(name)}</span>` : ''}</div>`;
  const pm = $('#view .play-main');                 // Quer/Tablet: über der Anzeige, das Deck bleibt frei
  if (pm) { const r = pm.getBoundingClientRect(); el.style.left = Math.round(r.left) + 'px'; el.style.width = Math.round(r.width) + 'px'; el.style.right = 'auto'; }
  $('#layer').appendChild(el);
  moTimer = setTimeout(closeMoment, MO_MS[kind]);
  return kind;
}
function closeMoment() { clearTimeout(moTimer); moTimer = null; $$('#layer .moment').forEach(m => m.remove()); }
// Blockiert nie: das Overlay lässt Klicks durch (pointer-events: none); jede Geste schließt es sofort.
document.addEventListener('pointerdown', () => { if (moTimer) closeMoment(); }, true);
document.addEventListener('keydown', () => { if (moTimer) closeMoment(); }, true);

/* ---------- Screenreader: Rest nach jeder Aufnahme ansagen (T20) ---------- */
const srTurn = p => t(isDu(p) ? 'sr.turn.me' : 'sr.turn', { name: pn(p) });
function srAnnounce() {
  const el = $('#srlive');
  if (!el || !G) return;
  const a = active(G.st, G.cfg);
  if (a.c.type !== 'leg') return;
  const rem = a.st.rem;
  const sug = S.profile.settings.checkoutHint && rem <= 170 && a.c.params.doubleOut !== false ? suggestion(rem, 3 - a.st.vd) : null;
  let txt = t('sr.rest', { n: rem });
  if (sug && sug.route) txt += '. ' + t('sr.sug', { route: sug.route.map(tokName).join(' ') });
  if (isMatch()) {
    const lv = G.st.lastV, P = G.cfg.players;
    if (lv) txt = `${pn(P[lv.pi])}: ${lv.b ? t('tf.bust') : lv.co ? t('tf.check') + ' ' + lv.pre : lv.s}. ` + (G.st.done ? '' : srTurn(P[G.st.cur]) + ', ' + txt);
  }
  el.textContent = txt;
}

/* ---------- Caller ---------- */
const CALL = { token: 0 };
/* Sprache der Ansage: „wie App“ oder fest gewählt */
function callLang() { const l = S.profile.settings.callerLang; return l === 'de' || l === 'en' ? l : LANG; }
const callName = p => p.k === 'me' ? p.nm : pn(p);
function callT(key, vars) {
  const lang = callLang();
  let s = (I18N[lang] && I18N[lang][key]) ?? I18N.de[key] ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, v) => (v in vars ? String(vars[v]) : m));
  return s;
}
function callScoreText(s) { return s === 0 ? callT('call.noscore') : s === 180 ? callT('call.180') : String(s); }
/* Ansage nach einer Aufnahme: Score (bzw. Bust/Game shot), bei „Score + Rest“ danach „Du brauchst …“ für den Nächsten */
function callVisit(v, pi, legType) {
  const mode = S.profile.settings.caller;
  if (mode !== 'score' && mode !== 'rest') return;
  const parts = [];
  if (v.b) parts.push({ id: 'bust', text: callT('call.bust') });
  else if (v.co && legType) {
    const mt = isMatch();
    parts.push({ id: 'gameshot', text: callT(mt && G.st.done ? 'call.gameshot.match' : mt ? 'call.gameshot.leg' : 'call.gameshot'), emph: true });
  } else parts.push({ id: String(v.s), text: callScoreText(v.s), emph: v.s === 180 });
  if (mode === 'rest' && legType && !(isMatch() && G.st.done)) {
    const a = active(G.st, G.cfg), rem = a.st.rem;
    if (!a.st.checked && rem <= 170 && CHECKOUTS[rem] && a.c.params.doubleOut !== false && a.st.opened !== false) {
      const nm = isMatch() ? callName(G.cfg.players[G.st.cur]) : '';
      const named = nm && !ME_NAMES.includes(nm.toLowerCase()) && G.cfg.players.length > 1;
      parts.push({ id: 'need', num: rem, text: named ? callT('call.needName', { name: nm, n: rem }) : callT('call.need', { n: rem }) });
    }
  }
  sayParts(parts);
}
function pickVoice() {
  if (!hasTTS()) return null;
  let vs = [];
  try { vs = speechSynthesis.getVoices() || []; } catch (e) { vs = []; }
  const set = S.profile.settings, lang = callLang();
  const of = tag => vs.find(v => (v.lang || '').toLowerCase().replace('_', '-').startsWith(tag)) || null;
  return vs.find(v => v.voiceURI === set.callerVoice && (v.lang || '').toLowerCase().startsWith(lang)) || (lang === 'en' && of('en-gb')) || of(lang);
}
function speak(text, emph) {
  if (!hasTTS() || !text) return;
  try {
    const u = new SpeechSynthesisUtterance(text);
    const v = pickVoice();
    u.lang = (v && v.lang) || (callLang() === 'en' ? 'en-GB' : 'de-DE');
    if (v) u.voice = v;
    u.rate = emph ? 0.92 : 1.02; u.pitch = emph ? 1.12 : 1;
    speechSynthesis.speak(u);
  } catch (e) { /* TTS nicht verfügbar */ }
}
/* Teile nacheinander: eigene Aufnahme, wenn vorhanden (PWA), sonst TTS. Eine neue Ansage bricht die alte ab. */
async function sayParts(parts) {
  const tok = ++CALL.token;
  try { if (hasTTS()) speechSynthesis.cancel(); } catch (e) { /* egal */ }
  stopClip();
  for (const p of parts) {
    if (tok !== CALL.token) return;
    const ids = p.id === 'need' ? ['need', String(p.num)] : [p.id];
    if (REC.on && ids.every(id => REC.keys.has(id))) {
      let ok = true;
      for (const id of ids) { if (tok !== CALL.token) return; ok = (await playClip(id)) && ok; }
      if (ok) continue;
    }
    speak(p.text, p.emph);
  }
}

/* ---------- Eigene Aufnahmen (nur PWA): IndexedDB „oche-calls“, Store „calls“, Key = Ansage ---------- */
const REC = { keys: new Set(), on: false, db: null, cur: '180', busy: false, mr: null, stream: null, timer: null, audio: null, src: null };
let recSupported = () => false;   // Artifact: kein Mikrofon (Code dafür nur in der PWA-Variante)
/*<pwa>*/
recSupported = () => !IS_ARTIFACT && !!(navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function') && typeof window.MediaRecorder === 'function' && !!window.indexedDB;
/*</pwa>*/
/* Reihenfolge des Assistenten: häufige Scores zuerst, dann Sondertexte, dann alle übrigen Zahlen */
const CALL_IDS = (() => {
  const first = [180, 140, 100, 60, 45, 41, 26, 85, 81, 121, 0].map(String).concat(['gameshot', 'bust', 'need']);
  const rest = [];
  for (let n = 1; n <= 180; n++) if (!IMPOSSIBLE_VISITS.includes(n) && !first.includes(String(n))) rest.push(String(n));
  return first.concat(rest);
})();
const callLabel = id => id === 'gameshot' ? t('rec.gameshot') : id === 'bust' ? t('rec.bust') : id === 'need' ? t('rec.need') : id === '0' ? t('rec.zero') : id;
function recDb() {
  if (REC.db) return Promise.resolve(REC.db);
  return new Promise((res, rej) => {
    let rq;
    try { rq = indexedDB.open('oche-calls', 1); } catch (e) { rej(e); return; }
    rq.onupgradeneeded = () => { if (!rq.result.objectStoreNames.contains('calls')) rq.result.createObjectStore('calls'); };
    rq.onsuccess = () => { REC.db = rq.result; res(REC.db); };
    rq.onerror = () => rej(rq.error);
  });
}
function recTx(mode, fn) {
  return recDb().then(db => new Promise((res, rej) => {
    const tx = db.transaction('calls', mode), st = tx.objectStore('calls');
    let out;
    const r = fn(st);
    if (r) r.onsuccess = () => { out = r.result; };
    tx.oncomplete = () => res(out);
    tx.onerror = () => rej(tx.error);
    tx.onabort = () => rej(tx.error);
  }));
}
const recGet = id => recTx('readonly', st => st.get(id));
const recPut = (id, val) => recTx('readwrite', st => st.put(val, id)).then(() => { REC.keys.add(id);/*<native>*/ return nvRecPut(id, val);/*</native>*/ });
const recDel = id => recTx('readwrite', st => st.delete(id)).then(() => { REC.keys.delete(id);/*<native>*/ return nvRecDel(id);/*</native>*/ });
async function recInit() {
  if (!recSupported()) return;
  REC.on = true;
  try { const keys = await recTx('readonly', st => st.getAllKeys()); (keys || []).forEach(k => typeof k === 'string' && REC.keys.add(k)); }
  catch (e) { REC.on = false; }
  if (route === 'settings') render();
}
function stopClip() {
  if (REC.audio) { try { REC.audio.pause(); } catch (e) { /* egal */ } REC.audio = null; }
  if (REC.src) { try { REC.src.stop(); } catch (e) { /* egal */ } REC.src = null; }
}
/* Aufnahme abspielen: über den freigegebenen AudioContext, sonst <audio>. → true, wenn abgespielt */
async function playClip(id) {
  let rec;
  try { rec = await recGet(id); } catch (e) { return false; }
  if (!rec || !rec.blob) return false;
  const c = audioCtx();
  if (c && c.state === 'running' && rec.blob.arrayBuffer) {
    try {
      const buf = await c.decodeAudioData(await rec.blob.arrayBuffer());
      return await new Promise(res => { const s = c.createBufferSource(); s.buffer = buf; s.connect(c.destination); s.onended = () => res(true); REC.src = s; s.start(); });
    } catch (e) { /* Format nicht dekodierbar → <audio> */ }
  }
  try {
    const url = URL.createObjectURL(rec.blob), a = new Audio(url);
    REC.audio = a;
    return await new Promise(res => {
      const end = ok => { URL.revokeObjectURL(url); res(ok); };
      a.onended = () => end(true); a.onerror = () => end(false);
      const p = a.play(); if (p && p.catch) p.catch(() => end(false));
    });
  } catch (e) { return false; }
}
/*<pwa>*/
function recMime() {
  const MR = window.MediaRecorder;
  for (const m of ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus']) {
    try { if (MR.isTypeSupported && MR.isTypeSupported(m)) return m; } catch (e) { /* weiter */ }
  }
  return '';
}
async function recToggle() {
  if (REC.mr) { recStop(); return; }
  if (REC.busy) return;
  REC.busy = true;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });   // direkt nach dem Klick
    const mime = recMime(), mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
    const chunks = [], id = REC.cur;
    REC.mr = mr; REC.stream = stream;
    mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    mr.onstop = async () => {
      stream.getTracks().forEach(tr => tr.stop());
      REC.mr = null; REC.stream = null; clearTimeout(REC.timer);
      const blob = new Blob(chunks, { type: mr.mimeType || mime || 'audio/webm' });
      if (blob.size) {
        try { await recPut(id, { blob, type: blob.type, ts: Date.now() }); toast(esc(t('rec.saved', { what: callLabel(id) }))); REC.cur = recNextMissing(id) || id; }
        catch (e) { toast(esc(t('rec.fail'))); }
      }
      recRender();
    };
    mr.start();
    REC.timer = setTimeout(recStop, 3000);   // Ansagen sind kurz: nach 3 s automatisch stoppen
  } catch (e) { toast(esc(t('rec.denied'))); }
  finally { REC.busy = false; recRender(); }
}
/*</pwa>*/
function recStop() { clearTimeout(REC.timer); if (REC.mr && REC.mr.state !== 'inactive') { try { REC.mr.stop(); } catch (e) { /* egal */ } } }
function recNextMissing(from) {
  const i = CALL_IDS.indexOf(from);
  for (let k = 1; k <= CALL_IDS.length; k++) { const id = CALL_IDS[(i + k) % CALL_IDS.length]; if (!REC.keys.has(id)) return id; }
  return null;
}
function recSheetHtml() {
  const id = REC.cur, has = REC.keys.has(id), n = REC.keys.size, recording = !!REC.mr;
  return `<span class="eyebrow">${esc(t('rec.eyebrow'))}</span><h2>${esc(t('rec.title'))}</h2>
    <p class="muted rec-intro">${esc(t('rec.intro'))}</p>
    <div class="rec-now ${recording ? 'on' : ''}">
      <span class="eyebrow">${esc(t('rec.now'))}</span>
      <b class="num">${esc(callLabel(id))}</b>
      <span class="faint">${esc(t('rec.say', { text: id === 'need' ? callT('call.need', { n: '…' }).replace(' …', '') : id === 'gameshot' ? callT('call.gameshot') : id === 'bust' ? callT('call.bust') : callScoreText(+id) }))}</span>
      <button class="btn primary rec-btn" data-act="rec.toggle" aria-pressed="${recording}">${icon(recording ? 'close' : 'mic')}${esc(t(recording ? 'rec.stop' : 'rec.start'))}</button>
      <div class="btn-row"><button class="btn secondary small" data-act="rec.play" ${has ? '' : 'disabled'}>${icon('play')}${esc(t('rec.play'))}</button><button class="btn secondary small" data-act="rec.del" ${has ? '' : 'disabled'}>${icon('close')}${esc(t('rec.del'))}</button></div>
      <button class="link-btn" data-act="rec.next">${esc(t('rec.next'))}${icon('chev')}</button>
    </div>
    <div class="card-h"><span class="eyebrow">${esc(t('rec.count', { n, total: CALL_IDS.length }))}</span></div>
    <div class="rec-grid">${CALL_IDS.map(k => `<button data-act="rec.pick" data-arg="${k}" class="${REC.keys.has(k) ? 'has' : ''}" aria-pressed="${k === id}" aria-label="${esc(callLabel(k) + (REC.keys.has(k) ? ' – ' + t('rec.has') : ''))}">${esc(k === 'gameshot' ? 'GS' : k === 'bust' ? 'B' : k === 'need' ? '…' : k)}</button>`).join('')}</div>
    <div class="btn-row" style="margin-top:14px"><button class="btn secondary small" data-act="rec.export" ${n ? '' : 'disabled'}>${esc(t('rec.export'))}</button><button class="btn secondary small" data-act="rec.import">${esc(t('rec.import'))}</button></div>
    <div class="stack" style="margin-top:12px"><button class="btn ghost" data-act="closeSheet">${esc(t('rec.done'))}</button></div>`;
}
function recRender() { if ($('#layer .rec-sheet')) sheetBody(recSheetHtml()); }
function openRecSheet() {
  if (!REC.on) return;
  REC.cur = REC.keys.has(REC.cur) ? (recNextMissing(REC.cur) || REC.cur) : REC.cur;
  const sh = openSheet(recSheetHtml(), t('rec.title'));
  sh.classList.add('rec-sheet');
}
const b64 = buf => { let s = ''; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); };
async function recExport() {
  const items = [];
  for (const id of CALL_IDS) {
    if (!REC.keys.has(id)) continue;
    const r = await recGet(id);
    if (r && r.blob) items.push({ id, type: r.blob.type || r.type || '', data: b64(await r.blob.arrayBuffer()) });
  }
  const txt = JSON.stringify({ app: 'oche-calls', v: 1, items });
  if (await saveFile(t('rec.file', { d: dayKey() }), txt, t('rec.shareTitle'))) toast(esc(t('rec.exported', { n: items.length })));
  else toast(esc(t('rec.exportFail')));
}
function recImport() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.json,application/json';/*<native>*/ if (!NV.ios) inp.removeAttribute('accept');/*</native>*/
  inp.addEventListener('change', async () => {
    const f = inp.files && inp.files[0];
    if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      if (!d || d.app !== 'oche-calls' || !Array.isArray(d.items)) throw new Error('fmt');
      let n = 0;
      for (const it of d.items) {
        if (!it || !CALL_IDS.includes(it.id) || typeof it.data !== 'string' || it.data.length > 2e6) continue;
        const bin = atob(it.data), u = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
        const type = typeof it.type === 'string' && /^audio\/[\w.+-]+(;[\w=.+-]+)?$/.test(it.type) ? it.type : 'audio/webm';
        await recPut(it.id, { blob: new Blob([u], { type }), type, ts: Date.now() }); n++;
      }
      toast(esc(t('rec.imported', { n }))); recRender();
    } catch (e) { toast(esc(t('rec.importFail'))); }
  });
  inp.click();
}
const AUDIO_ACT = {
  'rec.open': () => openRecSheet(),
  'rec.toggle': () => { if (REC.on && typeof recToggle === 'function') recToggle(); },
  'rec.play': () => { if (REC.keys.has(REC.cur)) { audioUnlock(); playClip(REC.cur); } },
  'rec.del': async () => { const id = REC.cur; try { await recDel(id); toast(esc(t('rec.deleted', { what: callLabel(id) }))); } catch (e) { toast(esc(t('rec.fail'))); } recRender(); },
  'rec.next': () => { REC.cur = recNextMissing(REC.cur) || CALL_IDS[(CALL_IDS.indexOf(REC.cur) + 1) % CALL_IDS.length]; recRender(); },
  'rec.pick': id => { if (CALL_IDS.includes(id) && !REC.mr) { REC.cur = id; recRender(); } },
  'rec.export': () => recExport(),
  'rec.import': () => recImport(),
  'caller.test': () => { AUD.unlocked = false; audioUnlock(); sayParts([{ id: '180', text: callScoreText(180), emph: true }]); }
};
/* Stimmen laden asynchron (Chrome): Einstellungen dann neu zeichnen */
if (hasTTS()) { try { speechSynthesis.addEventListener?.('voiceschanged', () => { if (route === 'settings') render(); }); } catch (e) { /* egal */ } }

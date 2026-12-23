/*<pwa>*/
/* =========================================================
   KONTO (Phase H, nur PWA): Anmelden per E-Mail-Code, Benutzername, Abgleich des Spielstands
   Zugang: ACCT_CFG/ACCT_ON aus dev/src/config.json (build.py). Leer → alles hier ist unsichtbar und es gibt keinen Netzwerkaufruf.
   Server: Supabase (Auth-REST und Data API), Tabellen und Funktionen in dev/supabase/konten.sql.

   Speicher auf dem Gerät (nie im Spielstand, nie im Export, nie im Fehlerbericht):
     oche.acct         { hint, pl: {e, t} offene Anmeldung, t: Sitzung ohne Profil, links: { Profil-ID: {u, e, n, d, q, f, s, lost} } }
                       u = Konto-ID, e = E-Mail, n = Benutzername, d = Gerätekennung dieser Verknüpfung, q = letzte Schreibnummer,
                       f = 1 bis zum ersten Abgleich, s = Sitzung {a: Zugriffs-, r: Erneuerungs-Token, x: Ablauf}
     oche.acct.h.<id>  Mit Freunden spielen (Phase H3), siehe friend.js
     oche.acct.b.<id>  { b: Basis-Stände [{v, u, q, vv, s}], p: abgeschickter, noch unbestätigter Stand {u, q, s} }
   Ein Konto gehört zu genau einem lokalen Profil. Abgeglichen wird nur das aktive Profil.

   Abgleich: S.sv = Version des Konto-Stands, die in S steckt. Geschrieben wird nur auf genau diese Version (optimistische Sperre);
   sonst neu laden, mit merge3() zusammenführen, erneut schreiben. vv = {Gerätekennung: [Schreibnummer, Tag]} im Server-Dokument sagt,
   welcher Schreibvorgang dieses Geräts schon enthalten ist – so zählt nichts doppelt, wenn nur die Antwort verloren ging.
   ========================================================= */
const AC_KEY = 'oche.acct', AC_BASE = 'oche.acct.b.';
const AC_UID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, AC_DEV = /^[a-z0-9]{6,16}$/;
const AC_NAME = /^(?=.*[A-Za-z0-9])[A-Za-z0-9_.-]{3,20}$/;
const AC_WAIT = 60, AC_MAX_UP = 900 * 1024, AC_MAX_DOWN = 4e6;    // Sekunden bis „erneut senden“; Bytes (die Datenbank erlaubt 1,5 MB)
const AC_LOST = ['refresh_token_not_found', 'refresh_token_already_used', 'session_not_found', 'session_expired', 'user_not_found', 'user_banned', 'invalid_grant', 'validation_failed', 'invalid_request'];
const AC_TKEY = 'ac.';
const acT = (k, v) => t(AC_TKEY + k, v);
const AC = { mem: null, step: 'mail', mail: '', code: '', name: '', msg: '', note: '', busy: false, edit: false, warn: false, back: '',
  st: 'pending', run: null, again: 0, want: false, timer: null, tick: null, fail: 0, seen: 0, told: false, bm: {} };

/* ---------- Gerätespeicher ---------- */
const acSess = s => isObj(s) && typeof s.a === 'string' && typeof s.r === 'string' && s.a && s.r && s.a.length < 9000 && s.r.length < 3000 ? { a: s.a, r: s.r, x: num(s.x) } : null;
function acId(o) {
  if (!isObj(o) || typeof o.u !== 'string' || !AC_UID.test(o.u)) return null;
  return { u: o.u.toLowerCase(), e: str(o.e, 254), n: typeof o.n === 'string' && AC_NAME.test(o.n) ? o.n : '' };
}
function acLoad() {
  if (AC.mem) return AC.mem;
  let d = null;
  try { d = JSON.parse(localStorage.getItem(AC_KEY) || 'null'); } catch (e) { d = null; }
  const o = { hint: 0, pl: null, t: null, links: {} };
  if (!isObj(d)) return o;
  o.hint = num(d.hint);
  if (isObj(d.pl) && typeof d.pl.e === 'string') o.pl = { e: d.pl.e.slice(0, 254), t: num(d.pl.t) };
  const ti = acId(d.t), ts = ti && acSess(d.t.s);
  if (ts) o.t = { ...ti, s: ts };
  if (isObj(d.links)) for (const id in d.links) {
    const l = d.links[id], i = acId(l);
    if (!i || (id !== 'main' && !PROF_ID_RE.test(id)) || !AC_DEV.test(l.d)) continue;
    o.links[id] = { ...i, d: l.d, q: cnt(l.q), f: l.f ? 1 : 0, s: acSess(l.s), lost: l.lost ? 1 : 0 };
  }
  return o;
}
/* Lesen, ändern, schreiben in einem Zug. Klappt das Schreiben nicht, gilt der Stand bis zum Neuladen im Speicher (sonst ginge ein neuer Token verloren). */
function acUpd(fn, d0) {
  const d = d0 || acLoad(); if (!d0) fn(d);
  try { localStorage.setItem(AC_KEY, JSON.stringify(d)); AC.mem = null; } catch (e) { if (acFree()) return acUpd(fn, d); AC.mem = d; }
  return d;
}
const acLink = (id = PROF.cur) => ACCT_ON ? own(acLoad().links, id) || null : null;
const acOn = () => { const l = acLink(); return !!(l && l.s); };
function acBases(id) {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(AC_BASE + id) || 'null'); } catch (e) { d = null; }
  if (!d && own(AC.bm, id)) return AC.bm[id];
  const good = x => isObj(x) && isObj(x.s) && typeof x.u === 'string';
  return { b: isObj(d) && Array.isArray(d.b) ? d.b.filter(good) : [], p: isObj(d) && good(d.p) ? d.p : null };
}
/* Ohne Platz für die Basis bleibt sie im Speicher der App; nach einem Neuladen führt der Abgleich dann vorsichtig zusammen (größerer Wert statt Summe) */
function acSetBases(id, b, p) {
  try { localStorage.setItem(AC_BASE + id, JSON.stringify({ b, p })); delete AC.bm[id]; }
  catch (e) { acDropBases(id); AC.bm[id] = { b, p }; }
}
function acDropBases(id) { delete AC.bm[id]; try { localStorage.removeItem(AC_BASE + id); } catch (e) { /* egal */ } }
/* Speicher voll: Entbehrliches des Kontos löschen, bevor der Spielstand selbst verdichtet wird. Je Aufruf ein Eintrag:
   erst Sicherungen von vor dem Verbinden (nur nach geglücktem Abgleich), dann Basis-Stände (bleiben im Speicher der App). */
function acFree() {
  if (!ACCT_ON) return false;
  try {
    const L = acLoad().links, ids = Object.keys(L).sort((a, b) => (a === PROF.cur) - (b === PROF.cur));
    for (const id of ids) { const k = profKey(id) + '.prelink'; if (!L[id].f && localStorage.getItem(k) != null) { localStorage.removeItem(k); return true; } }
    for (const id of ids) if (localStorage.getItem(AC_BASE + id) != null) { const B = acBases(id); localStorage.removeItem(AC_BASE + id); AC.bm[id] = B; return true; }
  } catch (e) { /* Speicher nicht nutzbar */ }
  return false;
}
const acPreKey = () => PKEY + '.prelink';
/* Verknüpfung eines Profils auf diesem Gerät vergessen */
function acForget(id) {
  if (!ACCT_ON) return;
  const l = acLink(id);
  if (l && l.s) acHttp('POST', '/auth/v1/logout?scope=local', { tok: l.s.a, ms: 5000 });
  acUpd(d => { delete d.links[id]; });
  acDropBases(id); frForget(id);
  try { localStorage.removeItem(profKey(id) + '.prelink'); } catch (e) { /* egal */ }
}

/* ---------- Netz ---------- */
/* Wirft nie. → {st, j} mit st 0 bei Netzfehler; err: 'off' | 'net' */
async function acHttp(method, path, { body, tok, ms = 15000 } = {}) {
  if (!ACCT_ON) return { st: 0, j: null, err: 'net' };
  const c = new AbortController(), tm = setTimeout(() => c.abort(), ms);
  try {
    const headers = { apikey: ACCT_CFG.key };
    if (tok) headers.Authorization = 'Bearer ' + tok;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const r = await fetch(ACCT_CFG.url + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined, signal: c.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (+r.headers.get('content-length') > AC_MAX_DOWN) { c.abort(); return { st: 0, j: null, err: 'net' }; }
    const txt = await r.text();
    let j = null;
    if (txt.length <= AC_MAX_DOWN) { try { j = JSON.parse(txt); } catch (e) { j = null; } }
    return { st: r.status, j, ok: r.ok };
  } catch (e) { return { st: 0, j: null, err: navigator.onLine === false ? 'off' : 'net' }; }
  finally { clearTimeout(tm); }
}
const acCode = r => isObj(r.j) ? String(r.j.error_code || r.j.code || r.j.error || '') : '';
/* Fehlermeldung (Textschlüssel) zu einer Antwort */
function acErr(r) {
  if (r.err) return 'e.' + r.err;
  const c = acCode(r);
  if (r.st === 429) return c === 'over_email_send_rate_limit' ? 'e.mailrate' : 'e.rate';
  if (r.st >= 500) return 'e.net';
  if (c === 'otp_expired') return 'e.code';
  if (c === 'email_address_invalid' || c === 'validation_failed') return 'e.mail';
  if (c === 'email_address_not_authorized') return 'e.notauth';
  if (c === 'signup_disabled' || c === 'otp_disabled' || c === 'email_provider_disabled') return 'e.closed';
  return 'e.unknown';
}
/* Nur ein Tab gleichzeitig (Web Locks); ohne Web Locks schützen die 10 s Toleranz des Servers bzw. die Versionsprüfung */
const acLock = (name, fn) => navigator.locks && navigator.locks.request ? navigator.locks.request('oche-' + name, fn) : fn();
const acWho = (d, w) => w === 't' ? d.t : own(d.links, w);
/* Gültiger Zugriffs-Token für w ('t' = Sitzung ohne Profil, sonst Profil-ID). bad = Token, den der Server abgelehnt hat. */
function acToken(w, bad) {
  const fresh = s => s.a !== bad && s.x - Date.now() > 60000;
  const o0 = acWho(acLoad(), w);
  if (o0 && o0.s && fresh(o0.s)) return Promise.resolve({ tok: o0.s.a });
  return acLock('auth', async () => {
    const o = acWho(acLoad(), w);
    if (!o || !o.s) return { err: 'lost' };
    if (fresh(o.s)) return { tok: o.s.a };                       // ein anderer Tab war schneller
    const old = o.s.r, r = await acHttp('POST', '/auth/v1/token?grant_type=refresh_token', { body: { refresh_token: old } });
    const s = r.ok ? acMkSess(r.j) : null, now = acWho(acLoad(), w);
    if (!now || !now.s) return { err: 'lost' };                  // inzwischen abgemeldet
    if (now.s.r !== old) return { tok: now.s.a };                // inzwischen von einem anderen Tab erneuert
    if (s) { acUpd(d => { acWho(d, w).s = s; }); return { tok: s.a }; }
    if (r.st >= 400 && r.st < 500 && AC_LOST.includes(acCode(r))) {
      acUpd(d => { if (w === 't') d.t = null; else { d.links[w].s = null; d.links[w].lost = 1; } });
      return { err: 'lost' };
    }
    return { err: r.err || (r.st === 429 ? 'rate' : 'net') };
  });
}
function acMkSess(j) {
  if (!isObj(j)) return null;
  return acSess({ a: j.access_token, r: j.refresh_token, x: Date.now() + clamp(num(j.expires_in, 3600), 60, 604800) * 1000 });   // eigene Uhr, nicht expires_at: die Geräteuhr kann falsch gehen
}
/* Data API mit Anmeldung; abgelehnter Token → einmal erneuern */
async function acRest(w, method, path, body) {
  let bad = null, r = null;
  const who = () => (acWho(acLoad(), w) || {}).u, u = who();
  for (let i = 0; i < 2; i++) {
    const k = await acToken(w, bad);
    if (who() !== u) return { st: 0, j: null, err: 'lost' };     // inzwischen anderes Konto: diese Anfrage nie mit dessen Anmeldung senden
    if (k.err) return { st: 0, j: null, err: k.err };
    r = await acHttp(method, '/rest/v1/' + path, { body, tok: k.tok, ms: 25000 });
    if (r.st !== 401) return r;
    bad = k.tok;
  }
  return r;
}

/* ---------- Abgleich ---------- */
const acHasData = (st = S) => st.sessions.length > 0 || st.profile.xp > 0 || Object.keys(st.levels).length > 0 || Object.keys(st.agg).length > 0;
/* Halbe Emojis und Nullzeichen lehnt die Datenbank ab */
function acClean(x) {
  if (typeof x === 'string') return x.replace(/[\ud800-\udfff]/gu, '').split('\u0000').join('');
  if (Array.isArray(x)) return x.map(acClean);
  if (x && typeof x === 'object') { const o = {}; for (const k in x) o[acClean(k)] = acClean(x[k]); return o; }
  return x;
}
function acPayload() {
  const size = p => new TextEncoder().encode(JSON.stringify(p)).length;
  let p = acClean(JSON.parse(JSON.stringify(S)));
  delete p.sv;
  if (size(p) > AC_MAX_UP) { const c = copyState(S); compact(c, { keep: 15 }); p = acClean(JSON.parse(JSON.stringify(c))); delete p.sv; if (size(p) > AC_MAX_UP) return null; }
  return p;
}
function acVv(x) {
  const o = {};
  if (isObj(x)) for (const k of Object.keys(x).slice(0, 60)) if (AC_DEV.test(k) && Array.isArray(x[k])) o[k] = [cnt(x[k][0]), cnt(x[k][1])];
  const ks = Object.keys(o);
  if (ks.length > 30) ks.sort((a, b) => o[a][1] - o[b][1]).slice(0, ks.length - 30).forEach(k => delete o[k]);
  return o;
}
/* Darf der Stand jetzt ausgetauscht werden? Nie im Spiel/Ergebnis und nicht, während jemand tippt oder ein Dialog offen ist. */
function acCanApply() {
  if (G || otherTab || route === 'game' || route === 'result') return false;
  if ($('#layer .dlg') || $('#layer .sheet:not(.ac-sheet):not(.fr-sheet)')) return false;
  return !$$('#view input, #view textarea, #view select').some(e => e === document.activeElement || (e.value !== undefined && e.tagName !== 'SELECT' && !e.readOnly && e.value !== e.defaultValue));
}
function acStatus(st) {
  AC.st = st;
  if (st === 'ok') AC.fail = 0;
  $$('[data-sync]').forEach(el => { el.outerHTML = syncBadge(); });
}
function acBadge() {
  if (!ACCT_ON) return '';
  const l = acLink();
  if (!l) return '';
  const st = l.s ? AC.st : l.lost ? 'lost' : '';
  if (!st) return '';
  return `<span class="sync ${st === 'ok' ? 'ok' : st === 'pending' ? 'pending' : ''}" data-sync><i></i>${esc(acT('st.' + st))}</span>`;
}
function acPlan(ms, o) {
  clearTimeout(AC.timer);
  AC.timer = setTimeout(() => { AC.timer = null; acSync(o); }, ms);
}
/* Nach jeder Änderung (commit) */
function acTouch() { if (ACCT_ON && acOn()) { if (AC.st === 'ok') acStatus('pending'); acPlan(window.__ocheSyncDelay || 4000); } }
function acFailed(r) {
  if (r.err === 'lost') { acLostNow(); return; }
  const slow = r.st === 429;                           // Schreibbremse des Servers (konten_h4.sql): nichts verloren, nur später
  AC.fail = slow ? Math.max(AC.fail + 1, 3) : AC.fail + 1;
  acStatus(slow ? 'slow' : r.err === 'off' || navigator.onLine === false ? 'off' : 'err');
  acPlan(window.__ocheSyncRetry || [8000, 20000, 60000, 300000][Math.min(AC.fail - 1, 3)], { pull: true });
}
function acLostNow() {
  clearTimeout(AC.timer);
  acStatus('lost');
  if (!AC.told) { AC.told = true; if (route !== 'game') toast(esc(acT('lost')), { label: acT('login'), fn: () => acOpen() }, 6000); }
  if (route === 'settings') render();
}
/* Abgleich starten; läuft schon einer, folgt danach noch einer. o.pull: zuerst nachsehen, ob es Neues gibt */
function acSync(o = {}) {
  if (!ACCT_ON || !acOn()) return Promise.resolve();
  if (AC.run) { AC.again = Math.max(AC.again, o.pull ? 2 : 1); return AC.run; }
  clearTimeout(AC.timer); AC.timer = null;
  AC.run = Promise.resolve(acLock('sync', () => acSyncRun(o))).catch(e => { logError(e && e.message, e && e.stack); AC.fail++; acStatus('err'); })
    .then(() => { AC.run = null; const g = AC.again; AC.again = 0; if (g && !['err', 'off', 'slow'].includes(AC.st)) acPlan(300, { pull: g > 1 }); });
  return AC.run;
}
async function acSyncRun(o) {
  const id = PROF.cur, key = PKEY, L = acLink(id);
  if (!L || !L.s) return;
  const alive = () => { const l = acLink(); return PROF.cur === id && PKEY === key && !!l && l.d === L.d && l.u === L.u; };
  // Neues vom Server kann gerade nicht eingesetzt werden: im Spiel bis zum Verlassen warten (Ereignis oche:route), sonst gleich noch einmal
  const later = () => { AC.want = true; acStatus('pending'); if (route !== 'game' && route !== 'result') acPlan(5000, { pull: true }); };
  let pull = !!o.pull, must = false, skipped = false, done = false;
  for (let i = 0; i < 8; i++) {
    if (otherTab) {                                    // erst den Stand des anderen Tabs einmischen (im Spiel macht das finishGame)
      if (G || route === 'game' || route === 'result') { later(); return; }
      commit(); if (acCanApply()) render();
    }
    const B = acBases(id), slot = B.b.find(x => x.v === S.sv && x.u === L.u) || null;
    if ((pull || !slot || B.p) && !acCanApply()) {
      if (!slot || B.p || must) { later(); return; }
      pull = false; skipped = true;                    // nur nachsehen wäre schön, aber nicht nötig: Eigenes trotzdem hochladen
    }
    if (pull || !slot || B.p) {
      const r = await acRest(id, 'GET', 'game_states?select=version,data&version=gt.' + (slot ? S.sv : 0));
      if (!alive()) return;
      if (!r.ok || !Array.isArray(r.j)) { acFailed(r); return; }
      AC.seen = Date.now(); pull = must = false;
      const row = r.j[0];
      if (row) {
        if (!acCanApply()) { later(); return; }
        const a = acApply(id, L, row, acBases(id));
        if (a === 'newer') { acStatus('upd'); return; }
        continue;
      }
      if (B.p) acSetBases(id, B.b, null);              // der offene Schreibvorgang ist nie angekommen
    }
    if (slot && slot.s.updatedAt === S.updatedAt) { done = true; break; }
    if (!S.profile.ob) { done = true; break; }                          // Onboarding offen: noch nichts zu sichern
    acStatus('pending');
    const P = acPayload();
    if (!P) { acStatus('big'); return; }
    const q = acUpd(d => { if (own(d.links, id)) d.links[id].q++; }).links[id].q;
    const vv = { ...(slot ? slot.vv : {}), [L.d]: [q, Math.floor(Date.now() / 864e5)] };
    acSetBases(id, B.b, { u: L.u, q, s: P });
    const r = await acRest(id, 'POST', 'rpc/save_state', { p_expected: slot ? slot.v : 0, p_data: { v: 1, s: P, vv: acVv(vv) } });
    if (!alive()) return;                              // Antwort gehört zu einem anderen Profil: klärt sich beim nächsten Abgleich über vv
    if (r.st === 409) { acFailed(acCode(r) === '23503' ? { err: 'lost' } : r); return; }   // Konto existiert nicht mehr
    if (acCode(r) === '23514') { acSetBases(id, B.b, null); acStatus('big'); return; }
    if (!r.ok || !isObj(r.j)) { acFailed(r); return; }
    const ver = cnt(r.j.version);
    if (r.j.ok && ver) {
      const nb = { v: ver, u: L.u, q, vv, s: P };
      acSetBases(id, [nb].concat(slot ? [slot] : []), null);
      S.sv = ver;
      if (!otherTab) { saveLocal(); if (storeState === 'ok') acSetBases(id, [nb], null); }
      acUpd(d => { if (own(d.links, id)) d.links[id].f = 0; });
      continue;
    }
    if (slot && ver < slot.v) acSetBases(id, [], null);   // Server steht auf einem älteren Stand (z. B. Wiederherstellung): vorsichtig zusammenführen
    pull = must = true;
  }
  if (!alive()) return;
  if (!done) { acFailed({ err: 'net' }); return; }     // andere Geräte schreiben ständig dazwischen: später weiter
  AC.want = skipped; AC.told = false;
  acStatus('ok');
}
/* Was seit dem Stand A dazukam (S − A), auf den Stand U übertragen */
function acSince(U, now, A) { const z = x => { const c = copyState(x); c.resetAt = 0; return c; }; return merge3(z(U), z(now), z(A)); }
const acGames = st => st.sessions.length + Object.values(st.agg).reduce((n, g) => n + ((g.x && g.x.n) || 0), 0);
/* x ist leer, obwohl der gemeinsame Stand a Daten hatte und niemand zurückgesetzt oder die letzte Partie zurückgenommen hat: Speicher weg oder defekt, keine Löschung */
const acGone = (x, a) => !acHasData(x) && acHasData(a) && x.resetAt <= a.resetAt && !x.undone.some(u => !a.undone.some(w => w[0] === u[0]));
/* Konto-Stand übernehmen bzw. mit dem lokalen zusammenführen */
function acApply(id, L, row, B) {
  const ver = cnt(row.version), doc = isObj(row.data) ? row.data : {};
  if (num(doc.v) > 1) return 'newer';
  let good = isObj(doc.s) && isObj(doc.s.profile) && isObj(doc.s.levels) && Array.isArray(doc.s.sessions);
  const R = migrate(good ? doc.s : null), vv = acVv(doc.vv), acc = own(vv, L.d) ? vv[L.d][0] : 0;
  R.sv = 0; compact(R);
  const slot = B.b.find(x => x.v === S.sv && x.u === L.u), l = acLink(id), first = !!(l && l.f);
  const A = slot && slot.q === acc ? slot.s : B.p && B.p.u === L.u && B.p.q === acc ? B.p.s : null;
  if (A && acGone(R, migrate(A))) good = false;
  let N, reset = false;
  if (!good) N = copyState(S);                                   // unlesbar: eigenen Stand behalten und neu schreiben
  else if (first && !acHasData()) {
    N = copyState(R);
    if (S.profile.settings.langTs > N.profile.settings.langTs) keepLang(N, S);   // im Onboarding schon gewählt
    if (!N.profile.name) N.profile.name = S.profile.name;
    N.profile.tech = mergeTech(N.profile.tech, S.profile.tech);   // Lektionen lassen sich auch ohne eine einzige Partie erledigen
  } else if (A && !acGone(S, migrate(A))) {
    const a = migrate(A);
    N = merge3(S, R, a);
    reset = (R.resetAt > a.resetAt && R.resetAt > S.resetAt) || acGames(N) < acGames(S) - R.undone.length;   // deutlich weniger als vorher: immer mit Sicherung und „Rückgängig“
  }
  else N = first ? mergeFirst(S, R) : mergeStates(S, R);
  const cmp = x => canon({ ...x, sv: 0, updatedAt: 0 });
  N.updatedAt = cmp(N) === cmp(R) ? R.updatedAt : Math.max(Date.now(), R.updatedAt + 1);
  N.sv = ver;
  if (reset && acHasData()) stashBackup(); else reset = false;
  const nb = { v: ver, u: L.u, q: acc, vv, s: JSON.parse(JSON.stringify(R)) };
  acSetBases(id, [nb].concat(slot ? [slot] : []), B.p);
  S = N; hadLocal = true; dirty = true; memo = { key: null }; PLAN_CACHE = null;
  saveLocal();
  acSetBases(id, storeState === 'ok' || !slot ? [nb] : [nb, slot], null);
  acUpd(d => { if (own(d.links, id)) d.links[id].f = 0; });
  if (route === 'welcome' && S.profile.ob) route = 'home';
  syncProfName(); applyTheme();
  const v = $('#view'), y = v.scrollTop; render(); v.scrollTop = y;
  if (reset) undoToast(acT('reset'));
  return 'ok';
}
/* Vor dem Profilwechsel: Offenes noch schnell hochladen (höchstens 3 s) */
async function acFlush() {
  if (!ACCT_ON || !acOn() || navigator.onLine === false || AC.st === 'ok') return;
  await withTimeout(acSync(), 3000);
}
function acProfile() {
  if (!ACCT_ON) return;
  clearTimeout(AC.timer); AC.fail = 0; AC.want = false; AC.told = false; AC.st = 'pending';
  $$('[data-sync]').forEach(el => { el.outerHTML = syncBadge(); });
  if (acOn()) { if (AC.run) AC.again = 2; else acSync({ pull: true }); }
  frProfile();
}
/* Ein anderer Tab hat Anmeldung oder Verknüpfung geändert */
function acOtherTab() {
  if (!ACCT_ON) return;
  AC.mem = null;
  if (route === 'settings' && acCanApply()) render();
  if (!acOn()) clearTimeout(AC.timer);
}
function acWake() { frWake(); if (acOn() && (AC.st !== 'ok' || Date.now() - AC.seen > 30000)) acSync({ pull: true }); }
function acStart() {
  if (!ACCT_ON) return;
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') acWake(); });
  window.addEventListener('online', () => { AC.fail = 0; acWake(); });
  window.addEventListener('oche:route', () => { if (AC.want && route !== 'game' && route !== 'result') acPlan(400, { pull: true }); });
  if (acOn()) acSync({ pull: true });
  frStart();
  // Anmeldung war mitten im Gang (iOS lädt die App neu, während man den Code in der Mail-App nachsieht): dort weitermachen
  const d = acLoad();
  if ((d.t || (d.pl && Date.now() - d.pl.t < 15 * 60000)) && (route === 'home' || route === 'welcome')) setTimeout(() => { if (!G && !$('#layer .sheet, #layer .dlg')) acOpen(); }, 300);
}

/* ---------- Oberfläche ---------- */
const acName = l => l && l.n ? l.n : acT('noname');
function acRow() {
  if (!ACCT_ON) return '';
  const l = acLink(), sub = !l ? acT('row.none') : l.s ? acName(l) : acT(l.lost ? 'row.lost' : 'row.out');
  return `<div class="set-row ac-row"><span>${esc(acT('title'))}<small class="set-sub">${esc(sub)}</small></span><button class="btn secondary small" data-act="ac.open">${esc(l && l.s ? acT('manage') : acT('login'))}</button></div>`;
}
function acSub(id, on) { const l = acLink(id); return l ? acT(on ? 'sub.on' : 'sub', { name: acName(l) }) : ACCT_ON && id === 'main' && !on ? t('prof.sub') : ''; }
function acWelcome() { return ACCT_ON && !acLink() ? `<div class="ac-welcome"><button class="link-btn" data-act="ac.open">${esc(acT('welcome'))}</button></div>` : ''; }
/* Dezenter Hinweis: erst nach ein paar Spielen, einmal weggetippt für immer weg */
function acHint() {
  if (!ACCT_ON || acLink() || careerGames() < 5 || acLoad().hint || backupDue() || installHintDue()) return '';
  return `<section class="card tip-card ac-hint">${icon('refresh')}<div><p><b>${esc(acT('hint.title'))}</b> ${esc(acT('hint.text'))}</p>
    <div class="btn-row"><button class="btn secondary small" data-act="ac.open">${esc(acT('hint.go'))}</button><button class="btn ghost small" data-act="ac.nohint">${esc(acT('hint.no'))}</button></div></div></section>`;
}
function acField(id, label, val, attrs) {
  return `<label class="eyebrow" for="${id}">${esc(label)}</label><input id="${id}" value="${esc(val)}" ${attrs} ${AC.msg ? 'aria-invalid="true" aria-describedby="acMsg"' : ''}>`;
}
const acBtn = (kind, act, label, x = '') => `<button class="btn ${kind}" data-act="${act}" ${AC.busy ? 'disabled' : ''} ${x}>${esc(label)}</button>`;
const acLeft = () => { const p = acLoad().pl; return p ? Math.max(0, Math.ceil((p.t + AC_WAIT * 1000 - Date.now()) / 1000)) : 0; };
const acAgainTxt = n => n > 0 ? acT('code.wait', { n }) : acT('code.again');
function acHtml() {
  const l = acLink(), msg = AC.msg ? `<p class="ac-msg" id="acMsg" role="alert">${esc(acT(AC.msg))}</p>` : AC.note ? `<p class="ac-note" role="status">${esc(acT(AC.note))}</p>` : '';
  const head = k => `<span class="eyebrow">${esc(acT('eyebrow'))}</span><h2>${esc(acT(k))}</h2>`;
  const p = (k, v) => `<p class="muted sheet-intro">${esc(acT(k, v))}</p>`;
  const close = `<button class="btn ghost" data-act="closeSheet">${esc(acT('close'))}</button>`;
  const cancel = acBtn('ghost', 'ac.cancel', acT('cancel')), back = acOn() ? acBtn('ghost', 'ac.back', acT('cancel')) : '';
  switch (AC.step) {
    case 'mail': return `${head('mail.h')}${p('mail.p')}${acField('acMail', acT('mail.l'), AC.mail, `type="email" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false" maxlength="254" enterkeyhint="send" placeholder="${esc(acT('mail.ph'))}"`)}
      ${msg}<p class="ac-small ac-age">${esc(acT('mail.age'))}</p><p class="faint ac-small">${esc(acT('mail.note'))}</p><p class="ac-small ac-age">${esc(acT('mail.terms'))}</p>${lgFoot()}<div class="stack">${acBtn('primary', 'ac.send', acT('mail.go'))}${back || close}</div>`;
    case 'code': { const n = acLeft(); return `${head('code.h')}${p('code.p', { mail: (acLoad().pl || {}).e || AC.mail })}${acField('acCode', acT('code.l'), AC.code, 'type="text" class="ac-code num" inputmode="numeric" autocomplete="one-time-code" maxlength="24" enterkeyhint="go"')}
      ${msg}<div class="stack">${acBtn('primary', 'ac.verify', acT('code.go'))}<button class="btn secondary" id="acAgain" data-act="ac.again" ${n || AC.busy ? 'disabled' : ''} aria-label="${esc(acT('code.again'))}"><span aria-hidden="true">${esc(acAgainTxt(n))}</span></button><span class="sr" id="acAgainSr" role="status"></span>${acBtn('ghost', 'ac.othermail', acT('code.mail'))}${back}</div>`; }
    case 'name': return `${head('name.h')}${p('name.p')}${acField('acName', acT('name.l'), AC.name, 'type="text" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="20" enterkeyhint="done"')}
      <p class="faint ac-small">${esc(acT('name.rule'))}</p>${msg}<div class="stack">${acBtn('primary', 'ac.setname', acT('name.go'))}${cancel}</div>`;
    case 'data': { const own1 = l ? `<p class="ac-msg">${esc(acT('data.warn', { name: acName(l) }))}</p>` : '';
      const yes = `<button class="btn ${l ? 'secondary' : 'primary'}" data-act="ac.merge" ${AC.busy ? 'disabled' : ''}>${esc(acT('data.yes'))}</button><p class="faint ac-small">${esc(acT('data.yes.s'))}</p>`;
      const no = `<button class="btn ${l ? 'primary' : 'secondary'}" data-act="ac.newprof" ${AC.busy ? 'disabled' : ''}>${esc(acT('data.no'))}</button><p class="faint ac-small">${esc(acT('data.no.s'))}</p>`;
      return `${head('data.h')}${p('data.p', { prof: profName(curProf()), n: careerGames() })}${own1}${msg}<div class="stack">${l ? no + yes : yes + no}${cancel}</div>`; }
    case 'else': { const pr = profById(AC.other); return `${head('else.h')}${p('else.p', { prof: pr ? profName(pr) : '' })}${msg}<div class="stack">${acBtn('primary', 'ac.toprof', acT('else.go'))}${cancel}</div>`; }
    case 'wait': return `${head('title')}${p('wait')}<div class="stack">${close}</div>`;
    case 'fail': return `${head('fail.h')}${msg}<div class="stack">${acBtn('primary', 'ac.resume', acT('retry'))}${cancel}</div>`;
    case 'out': return `${head('out.h')}${p('out.p')}${AC.warn ? `<p class="ac-msg" role="alert">${esc(acT('out.dirty'))}</p>` : ''}<div class="stack">${acBtn('primary', 'ac.outkeep', acT('out.keep'))}${acBtn('danger', 'ac.outwipe', acT(AC.warn ? 'out.wipe2' : 'out.wipe'))}${acBtn('ghost', 'ac.me', acT('cancel'))}</div>`;
    case 'del': return `${head('del.h')}${p('del.p')}${msg}<div class="stack">${acBtn('secondary', 'lg.export', acT('me.export'))}${acBtn('danger', 'ac.dodel', acT('del.go'))}${acBtn('ghost', 'ac.me', acT('cancel'))}</div>`;
  }
  let pre = null;
  try { pre = localStorage.getItem(acPreKey()); } catch (e) { pre = null; }
  return `${head('title')}
    <div class="ac-me"><div class="set-row"><span>${esc(acT('me.name'))}<small class="set-sub">${esc(l ? acName(l) : '')}</small></span><button class="btn secondary small" data-act="ac.editname">${esc(acT('me.change'))}</button></div>
    <div class="set-row"><span class="ac-mail">${esc(acT('me.mail'))}<small class="set-sub">${esc(l ? l.e : '')}</small></span></div>
    <div class="set-row"><span>${esc(acT('me.sync'))}</span>${syncBadge()}</div></div>${msg}
    <div class="stack"><button class="btn secondary" data-act="fr.open">${icon('users')}${esc(acT('fr.eyebrow'))}</button><button class="btn secondary" data-act="ac.sync">${icon('refresh')}${esc(acT('me.now'))}</button><button class="btn secondary" data-act="lg.export">${esc(acT('me.export'))}</button>
    ${pre ? `<button class="btn ghost" data-act="ac.pre">${esc(acT('me.pre'))}</button>` : ''}
    <button class="btn secondary" data-act="ac.other">${esc(acT('me.other'))}</button><button class="btn secondary" data-act="ac.out">${esc(acT('me.out'))}</button><button class="btn danger" data-act="ac.del">${esc(acT('me.del'))}</button>${close}</div>${lgFoot()}`;
}
const acSheetOpen = () => !!$('#layer .ac-sheet');
function acReadInputs() { for (const [k, id] of [['mail', 'acMail'], ['code', 'acCode'], ['name', 'acName']]) { const e = $('#' + id); if (e) AC[k] = e.value; } }
/* Schritt zeigen. Ist das Blatt inzwischen geschlossen, nichts aufdrängen. */
function acShow(step, o = {}) {
  acReadInputs();
  const same = AC.step === step;
  AC.step = step; AC.msg = o.msg || ''; AC.note = o.note || ''; AC.busy = !!o.busy;
  if (step !== 'out') AC.warn = false;
  if (!acSheetOpen()) return;
  sheetBody(acHtml());
  acWire(!same || !!o.msg);
}
function acWire(focus) {
  const go1 = { acMail: 'ac.send', acCode: 'ac.verify', acName: 'ac.setname' };
  const f = $('#layer .ac-sheet input');
  if (f) f.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (!AC.busy) ACT[go1[f.id]](); } });
  if (focus && !AC.busy) setTimeout(() => { const x = $('#layer .ac-sheet input') || $('#layer .ac-sheet .btn'); if (x) x.focus({ preventScroll: true }); }, 60);
  clearInterval(AC.tick);
  if (AC.step === 'code') AC.tick = setInterval(() => {
    const b = $('#acAgain'); if (!b) { clearInterval(AC.tick); return; }
    // Der sichtbare Countdown ist für Screenreader ausgeblendet, der Knopf heißt immer gleich; am Ende genau eine Meldung
    const n = acLeft(), tx = acAgainTxt(n), s = b.firstElementChild, off = n > 0 || AC.busy;
    if (s.textContent !== tx) s.textContent = tx;
    if (b.disabled !== off) b.disabled = off;
    if (!n) { clearInterval(AC.tick); $('#acAgainSr').textContent = acT('code.ready'); }
  }, 500);
}
function acOpen() {
  if (!ACCT_ON || G) return;
  const d = acLoad(), l = acLink();
  AC.msg = AC.note = ''; AC.busy = false; AC.code = ''; AC.edit = false; AC.warn = false;
  AC.step = d.t ? 'wait' : d.pl && Date.now() - d.pl.t < (l && l.s ? 15 : 60) * 60000 ? 'code' : l && l.s ? 'me' : 'mail';
  if (!AC.mail) AC.mail = (d.pl && d.pl.e) || (l && l.e) || '';
  openSheet(acHtml(), acT('title')).classList.add('ac-sheet');
  acWire(true);
  if (d.t) acResume();
  else if (AC.step === 'me') acRefreshName();
}
/* Auf einem anderen Gerät umbenannt? */
async function acRefreshName() {
  const id = PROF.cur, l = acLink(), r = await acRest(id, 'GET', 'profiles?select=username&id=eq.' + l.u);
  const n = r.ok && Array.isArray(r.j) && isObj(r.j[0]) ? r.j[0].username : '';
  if (typeof n !== 'string' || !AC_NAME.test(n) || n === l.n) return;
  acUpd(d => { if (own(d.links, id)) d.links[id].n = n; });
  if (AC.step === 'me' && PROF.cur === id) acShow('me');
}
async function acSend(again) {
  acReadInputs();
  const pl = acLoad().pl, m = again && pl ? pl.e : AC.mail.trim().toLowerCase();
  if (AC.busy || (again && acLeft())) return;
  if (!/^[^\s@"<>]+@[^\s@"<>]+\.[^\s@"<>]{2,}$/.test(m) || m.length > 254) { acShow('mail', { msg: 'e.mail' }); return; }
  AC.mail = m;
  // Gleiche Adresse, Code gerade erst verschickt: nicht noch einmal anfordern
  if (!again && pl && pl.e === m && acLeft()) { AC.code = ''; acShow('code'); return; }
  acShow(AC.step, { busy: true });
  const r = await acHttp('POST', '/auth/v1/otp', { body: { email: m, create_user: true } });
  if (r.ok) { acUpd(d => { d.pl = { e: m, t: Date.now() }; }); AC.code = ''; acShow('code', { note: again ? 'code.sent' : '' }); if ($('#acCode')) $('#acCode').value = ''; return; }
  if (again && r.st === 429) acUpd(d => { if (d.pl) d.pl.t = Date.now(); });
  acShow(AC.step, { msg: r.st >= 500 && ['unexpected_failure', 'request_timeout'].includes(acCode(r)) ? 'e.send' : acErr(r) });   // meist: E-Mail-Versand (SMTP) falsch eingestellt
}
async function acVerify() {
  acReadInputs();
  const pl = acLoad().pl, code = AC.code.replace(/[\s-]/g, '');
  if (AC.busy) return;
  if (!pl) { acShow('mail'); return; }
  if (!/^\d{6,10}$/.test(code)) { acShow('code', { msg: 'e.codefmt' }); return; }
  acShow('code', { busy: true });
  const r = await acHttp('POST', '/auth/v1/verify', { body: { type: 'email', email: pl.e, token: code } });
  const s = r.ok ? acMkSess(r.j) : null, id = r.ok && isObj(r.j) && isObj(r.j.user) ? acId({ u: r.j.user.id, e: pl.e }) : null;
  if (!s || !id) { acShow('code', { msg: acErr(r) }); return; }
  AC.code = ''; if ($('#acCode')) $('#acCode').value = '';
  acUpd(d => { d.pl = null; d.t = { ...id, s }; });
  await acResume();
}
/* Angemeldet, aber noch keinem Profil zugeordnet: Benutzername holen, dann entscheiden */
async function acResume() {
  const me = acLoad().t;
  if (!me) { acShow('mail'); return; }
  acShow(AC.step, { busy: true });
  const r = await acRest('t', 'GET', 'profiles?select=username&id=eq.' + me.u);
  if (r.err === 'lost') { acShow('mail', { msg: 'e.lost' }); return; }
  if (!r.ok || !Array.isArray(r.j)) { acShow('fail', { msg: acErr(r) }); return; }
  const n = isObj(r.j[0]) && typeof r.j[0].username === 'string' && AC_NAME.test(r.j[0].username) ? r.j[0].username : '';
  if (!n) { AC.edit = false; acShow('name'); return; }
  acUpd(d => { if (d.t) d.t.n = n; });
  acDecide();
}
async function acSetName() {
  acReadInputs();
  const n = AC.name.trim(), w = AC.edit ? PROF.cur : 't';
  if (AC.busy) return;
  if (!AC_NAME.test(n)) { acShow('name', { msg: 'e.invalid' }); return; }
  acShow('name', { busy: true });
  const r = await acRest(w, 'POST', 'rpc/set_username', { p_name: n });
  if (r.err === 'lost') { acShow('mail', { msg: 'e.lost' }); return; }
  if (!r.ok || !isObj(r.j)) { acShow('name', { msg: acErr(r) }); return; }
  if (!r.j.ok) { acShow('name', { msg: ['taken', 'reserved', 'invalid', 'rate'].includes(r.j.reason) ? 'e.' + r.j.reason : 'e.unknown' }); return; }
  acUpd(d => { const o = acWho(d, w); if (o) o.n = n; });
  if (AC.edit) { AC.edit = false; acShow('me', { note: 'name.ok' }); if (route === 'settings') render(); return; }
  acDecide();
}
/* Welchem Profil gehört das Konto? Nie still vermischen. */
function acDecide() {
  const d = acLoad(), me = d.t;
  if (!me) { acShow('mail'); return; }
  const at = Object.keys(d.links).find(id => d.links[id].u === me.u && profById(id)), l = acLink();
  if (at && at !== PROF.cur) { AC.other = at; acShow('else'); return; }
  if (at) { acAttach(at); return; }
  if (!acHasData()) { acAttach(PROF.cur); return; }
  acShow('data');
}
/* Sitzung einem Profil zuordnen. Neue Verknüpfung → neue Gerätekennung und erster Abgleich ohne gemeinsamen Stand. */
function acAttach(id) {
  const me = acLoad().t, old = acLink(id);
  if (!me) return;
  const again = old && old.u === me.u;
  if (!again) {
    if (old && old.s) acHttp('POST', '/auth/v1/logout?scope=local', { tok: old.s.a, ms: 5000 });
    acDropBases(id);
    if (id === PROF.cur && S.sv) { S.sv = 0; saveLocal(); }
  }
  acUpd(d => {
    for (const k in d.links) if (k !== id && d.links[k].u === me.u) delete d.links[k];
    d.links[id] = again ? { ...d.links[id], e: me.e, n: me.n, s: me.s, lost: 0 } : { u: me.u, e: me.e, n: me.n, d: acDevId(), q: 0, f: 1, s: me.s, lost: 0 };
    d.t = null; d.hint = d.hint || Date.now();
  });
  AC.told = false; AC.name = '';
  if (id !== PROF.cur) return;
  acProfile();
  toast(esc(acT('linked', { name: acName(acLink()) })));
  acShow('me');
  if (route === 'settings' || route === 'home' || route === 'welcome') { if (acCanApply()) render(); }
}
function acDevId() {
  const b = new Uint8Array(12); crypto.getRandomValues(b);
  return Array.from(b, x => (x % 36).toString(36)).join('');
}
function acMerge() {
  if (AC.busy) return;
  // Sicherung zuerst; ohne sie wird nichts zusammengeführt
  try { localStorage.setItem(acPreKey(), JSON.stringify({ ...S, sv: 0 })); } catch (e) { acShow('data', { msg: 'e.store' }); return; }
  acAttach(PROF.cur);
}
async function acNewProf() {
  const me = acLoad().t;
  if (AC.busy || !me) return;
  const has = n => PROF.list.some(p => profName(p).toLowerCase() === n.toLowerCase());
  let nm = cleanName(me.n);
  for (let i = 2; has(nm) && i < 20; i++) nm = me.n.slice(0, 17) + ' ' + i;
  const id = createProfile(nm);
  if (!id) return;                                     // Meldung kommt aus createProfile
  acAttach(id);
  closeLayer();
  await switchProfile(id);
}
/* Abbrechen nach dem Code: Sitzung wieder beenden */
function acCancel() {
  if (AC.edit) { AC.edit = false; acShow('me'); return; }
  const me = acLoad().t;
  if (me) { acHttp('POST', '/auth/v1/logout?scope=local', { tok: me.s.a, ms: 5000 }); acUpd(d => { d.t = null; }); }
  closeLayer();
}
const acDirty = () => { const b = acBases(PROF.cur).b.find(x => x.v === S.sv); return (acHasData() || Object.keys(S.profile.tech.done).length > 0) && !(b && b.s.updatedAt === S.updatedAt); };
async function acLogout(wipe) {
  if (AC.busy) return;
  const id = PROF.cur, l = acLink();
  if (!l) return;
  const open = () => acDirty() || (wipe && lgOnlyHere(id));   // beim Löschen zählen auch Matches, die noch nicht beim Freund sind
  if (open() && !AC.warn) {
    acShow('out', { busy: true });
    await withTimeout(Promise.all([acSync(), frSend()]), 6000);
    AC.busy = false;
    if (PROF.cur !== id) return;
    if (wipe && open()) { AC.warn = true; acShow('out'); return; }
  }
  clearTimeout(AC.timer);
  const s = (acLink(id) || {}).s;
  if (s) acHttp('POST', '/auth/v1/logout?scope=local', { tok: s.a, ms: 5000 });
  acUpd(d => { if (own(d.links, id)) { d.links[id].s = null; d.links[id].lost = 0; } });
  if (wipe) { await acWipe(id); toast(esc(acT('out.done'))); return; }
  closeLayer(); render(); toast(esc(acT('out.done')));
}
/* Daten des Profils von diesem Gerät löschen (im Konto bleiben sie) */
async function acWipe(id) {
  acForget(id);
  const drop = () => { for (const k of ['', '.bak', '.corrupt']) { try { localStorage.removeItem(profKey(id) + k); } catch (e) { /* egal */ } } };
  bakMem = null; RES = null; clearGame();
  if (id !== 'main') {
    closeLayer();
    await switchProfile('main');
    PROF.list = PROF.list.filter(p => p.id !== id); saveProfiles(); drop(); render();
    return;
  }
  S = keepLang(freshState()); hadLocal = false; dirty = false; memo = { key: null }; PLAN_CACHE = null; otherTab = null;
  drop(); syncProfName();
  if (noIntro()) S.profile.ob = 1;
  applyTheme(); go(S.profile.ob ? 'home' : 'welcome');
}
async function acDelete() {
  if (AC.busy || !acOn()) return;
  const id = PROF.cur;
  acShow('del', { busy: true });
  clearTimeout(AC.timer);
  const r = await acRest(id, 'POST', 'rpc/delete_account', {});
  if (r.err === 'lost') { acShow('mail', { msg: 'e.lost' }); return; }
  if (!r.ok || !isObj(r.j) || !r.j.ok) { acShow('del', { msg: acErr(r) }); return; }
  acUpd(d => { delete d.links[id]; });
  acDropBases(id); frForget(id);
  if (PROF.cur === id) { S.sv = 0; if (!otherTab) saveLocal(); }
  AC.mail = '';
  closeLayer(); render(); toast(esc(acT('del.done')), null, 5000);
}
async function acSavePre() {
  let x = null;
  try { x = localStorage.getItem(acPreKey()); } catch (e) { x = null; }
  if (!x) return;
  const r = await saveFile(`oche-backup-${dayKey()}-alt.json`, x, t('data.backupTitle'));
  if (r === 'shared' || r === 'saved') toast(t('data.saved'));
}
const AC_ACT = {
  'ac.open': () => acOpen(),
  'ac.nohint': () => { acUpd(d => { d.hint = Date.now(); }); render(); },
  'ac.send': () => acSend(false),
  'ac.again': () => acSend(true),
  'ac.othermail': () => acShow('mail'),   // offene Anmeldung bleibt: Wer dieselbe Adresse noch einmal eingibt, kommt zum schon verschickten Code zurück
  'ac.other': () => { AC.mail = ''; acShow('mail'); },   // z. B. ein Freund auf diesem Gerät: bekommt sein eigenes Profil
  'ac.back': () => { acUpd(d => { d.pl = null; }); acShow('me'); },
  'ac.verify': () => acVerify(),
  'ac.setname': () => acSetName(),
  'ac.merge': () => acMerge(),
  'ac.newprof': () => acNewProf(),
  'ac.toprof': () => { const id = AC.other; if (!profById(id)) return; acAttach(id); closeLayer(); switchProfile(id); },
  'ac.resume': () => acResume(),
  'ac.cancel': () => acCancel(),
  'ac.me': () => acShow('me'),
  'ac.editname': () => { AC.edit = true; const l = acLink(); AC.name = l ? l.n : ''; acShow('name'); },
  'ac.sync': () => { AC.fail = 0; acSync({ pull: true }); },
  'ac.pre': () => acSavePre(),
  'ac.out': () => acShow('out'),
  'ac.outkeep': () => acLogout(false),
  'ac.outwipe': () => acLogout(true),
  'ac.del': () => acShow('del'),
  'ac.dodel': () => acDelete()
};
/*</pwa>*/

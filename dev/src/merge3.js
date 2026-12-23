/*<pwa>*/
/* =========================================================
   DREI-WEGE-ABGLEICH (Phase H2, nur PWA)
   mergeStates() (core.js) kennt nur zwei Stände und nimmt bei Zählern den größeren Wert: Spielen zwei Geräte parallel, geht eine Seite
   verloren. Mit Konto ist zusätzlich der letzte gemeinsame Stand A bekannt (Basis). Damit sind Zähler exakt: L + R − A – für XP, Bilanzen
   (vs, vsg), Versuche je Level, Aggregate und Tageskarte. Zurückgenommene Partien ergeben einen negativen Zuwachs und kommen nicht zurück.
   Alles andere: Hat nur eine Seite geändert, gilt diese; haben beide geändert, entscheidet mergeStates().
   Das Format des Spielstands bleibt gleich, alte Stände brauchen keine Umrechnung.
   ========================================================= */
/* Vergleich unabhängig von der Reihenfolge der Schlüssel (jsonb sortiert sie um) */
function canon(x) {
  if (Array.isArray(x)) return '[' + x.map(v => canon(v === undefined ? null : v)).join(',') + ']';
  if (x && typeof x === 'object') return '{' + Object.keys(x).filter(k => x[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canon(x[k])).join(',') + '}';
  return x === undefined ? 'undefined' : JSON.stringify(x);
}
const eqv = (a, b) => canon(a) === canon(b);
const copyState = x => { const c = migrate(JSON.parse(JSON.stringify(x))); compact(c); return c; };
const own = (o, k) => o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined;
/* b mit Vorzeichen auf a rechnen (Zähler jeder Tiefe); Höchstwerte nur beim Dazuzählen */
const MAX_F = ['hv', 'hf', 'vmax'], MIN_F = ['vmin'];
function addTree(a, b, sign) {
  for (const k in b) {
    const v = b[k];
    if (v == null) { if (!(k in a)) a[k] = v; continue; }
    if (typeof v === 'object') { a[k] = addTree(a[k] || (Array.isArray(v) ? [] : {}), v, sign); continue; }
    if (MAX_F.includes(k)) { if (sign > 0) a[k] = a[k] == null ? v : Math.max(a[k], v); }
    else if (MIN_F.includes(k)) { if (sign > 0) a[k] = a[k] == null ? v : Math.min(a[k], v); }
    else a[k] = (a[k] || 0) + sign * v;
  }
  return a;
}
const cloneJ = x => x === undefined ? undefined : JSON.parse(JSON.stringify(x));
const empt = v => Array.isArray(v) ? [] : {};
/* Zähler-Eintrag: L + R − A (unveränderte Seite exakt übernehmen, damit keine Rundungsreste entstehen) */
function sum3(l, r, a) {
  if (eqv(l, a)) return cloneJ(r);
  if (eqv(r, a)) return cloneJ(l);
  const o = empt(l || r);
  if (l) addTree(o, l, 1);
  if (r) addTree(o, r, 1);
  if (a) addTree(o, a, -1);
  return o;
}
const num3 = (l, r, a) => Math.max(0, (l || 0) + (r || 0) - (a || 0));
/* Tabelle Schlüssel → Eintrag */
function map3(L, R, A, both) {
  const o = Object.create(null);
  for (const k of new Set([...Object.keys(L), ...Object.keys(R)])) {
    const l = own(L, k), r = own(R, k), a = own(A, k);
    const v = eqv(l, a) ? r : eqv(r, a) ? l : both(l, r, a, k);
    if (v !== undefined) o[k] = cloneJ(v);
  }
  return o;
}
const PROF_SPECIAL = ['xp', 'settings', 'lad', 'ladTs', 'ladU', 'ob', 'news', 'coachTips', 'lastGame', 'tech'];
/* „Nochmal wie zuletzt“ (Phase J): Ältere App-Versionen mit demselben Konto kennen lastGame nicht und schreiben den Stand ohne das Feld zurück.
   Ein fehlender Eintrag löscht deshalb nie, das später gestartete Spiel gilt. Nur Zurücksetzen/Import löscht: Dann zählt von der anderen Seite
   nur ein Spiel, das nach dem letzten gemeinsamen Stand begonnen hat. */
function lastGame3(L, R, A) {
  const rl = L.resetAt > A.resetAt, rr = R.resetAt > A.resetAt, l = L.profile.lastGame, r = R.profile.lastGame, at = A.profile.lastGame ? A.profile.lastGame.ts : 0;
  if (rl && rr) return L.resetAt >= R.resetAt ? l : r;
  const fresh = x => x && x.ts > at ? x : null;
  return laterOf(rl ? l : rr ? fresh(l) : l, rr ? r : rl ? fresh(r) : r);
}
/* Technik-Schule (Phase K), gleiche Regel: Fehlt der Fortschritt auf einer Seite (ältere App-Version), löscht das nichts. Nach Zurücksetzen/Import
   auf einer Seite kommt von der anderen nur dazu, was dort seit dem gemeinsamen Stand geändert wurde. */
function tech3(L, R, A) {
  const rl = L.resetAt > A.resetAt, rr = R.resetAt > A.resetAt, l = L.profile.tech, r = R.profile.tech, a = A.profile.tech;
  if (rl && rr) return L.resetAt >= R.resetAt ? l : r;
  const fresh = x => {
    const o = cleanTech(null);
    if (x.handTs > a.handTs) { o.hand = x.hand; o.handTs = x.handTs; }
    if (x.off > a.off) o.off = x.off;
    for (const k in x.done) if (Math.abs(x.done[k]) > Math.abs(a.done[k] || 0)) o.done[k] = x.done[k];
    return o;
  };
  return mergeTech(rr ? fresh(l) : l, rl ? fresh(r) : r);
}
/* L = lokal, R = Server, A = letzter gemeinsamer Stand. Alle drei bleiben unverändert. */
function merge3(L0, R0, A0) {
  const three = [copyState(L0), copyState(R0), copyState(A0)], lg = lastGame3(...three), te = tech3(...three), o = merge3All(L0, R0, A0);
  o.profile.tech = te;
  o.profile.lastGame = lg ? JSON.parse(JSON.stringify(lg)) : null;
  return o;
}
function merge3All(L0, R0, A0) {
  const L = copyState(L0), R = copyState(R0), A = copyState(A0);
  // Seit A auf beiden Seiten zurückgesetzt/importiert: der spätere Stand gilt allein. Nur auf einer Seite: Dieser Stand gilt, dazu kommt,
  // was die andere Seite seit A neu gespielt hat (rst = Seite, die zurückgesetzt hat; was dort seit A fehlt, ist gelöscht).
  const rl = L.resetAt > A.resetAt, rr = R.resetAt > A.resetAt, resetAt = Math.max(L.resetAt, R.resetAt), rst = rl ? 0 : rr ? 1 : -1;
  if (rl && rr) return L.resetAt >= R.resetAt ? L : R;
  // Nur eine Seite hat etwas geändert: unverändert übernehmen (sonst schrieben zwei Geräte abwechselnd nur neu sortierte Listen)
  const bare = x => canon({ ...x, sv: 0, updatedAt: 0 }), ca = bare(A);
  if (bare(L) === ca) return R;
  if (bare(R) === ca) return L;
  L.resetAt = R.resetAt = 0;                // mergeStates() soll keine Seite verwerfen
  const o = mergeStates(L, R);
  // Profil und Einstellungen: nur einseitig geändert → diese Seite; sonst die Entscheidung von mergeStates
  const pick = (dst, l, r, a, keys) => { for (const k of keys) { if (eqv(l[k], a[k])) dst[k] = cloneJ(r[k]); else if (eqv(r[k], a[k])) dst[k] = cloneJ(l[k]); } };
  const lp = L.profile, rp = R.profile, ap = A.profile;
  pick(o.profile, lp, rp, ap, Object.keys(o.profile).filter(k => !PROF_SPECIAL.includes(k)));
  pick(o.profile.settings, lp.settings, rp.settings, ap.settings, Object.keys(o.profile.settings).filter(k => k !== 'lang' && k !== 'langTs'));
  const lad = p => [p.lad, p.ladTs, p.ladU], ls = eqv(lad(lp), lad(ap)) ? rp : eqv(lad(rp), lad(ap)) ? lp : null;
  if (ls) { o.profile.lad = ls.lad; o.profile.ladTs = ls.ladTs; o.profile.ladU = cloneJ(ls.ladU); }
  for (const k of ['ob', 'news', 'coachTips']) o.profile[k] = Math.max(lp[k] || 0, rp[k] || 0);
  o.profile.xp = num3(lp.xp, rp.xp, ap.xp);
  o.levels = map3(L.levels, R.levels, A.levels, (l, r, a, k) => ({ ...(l && r ? o.levels[k] || r : l || r), attempts: num3(l && l.attempts, r && r.attempts, a && a.attempts) }));
  o.records = map3(L.records, R.records, A.records, (l, r, a, k) => l && r ? o.records[k] || r : l || r);
  for (const f of ['tipsShown', 'tipRef', 'lastTrain']) o[f] = map3(L[f], R[f], A[f], (l, r, a, k) => l !== undefined && r !== undefined ? (own(o[f], k) ?? r) : l ?? r);
  // Bilanzen: Zähler addieren, Zeitpunkt = der spätere
  const bal = (l, r, a) => { const x = sum3(l, r, a); if (isObj(x) && ((l && l.ts) || (r && r.ts))) x.ts = Math.max((l && l.ts) || 0, (r && r.ts) || 0); return x; };
  for (const side of ['bots', 'guests']) {
    o.vs[side] = map3(L.vs[side], R.vs[side], A.vs[side], bal);
    o.vsg[side] = map3(L.vsg[side], R.vsg[side], A.vsg[side], bal);
  }
  // Partien: je ID zählen, wie oft sie in L + R − A schon in den Aggregaten steckt (m), und auf genau einmal (oder gar nicht) bringen
  o.agg = map3(L.agg, R.agg, A.agg, sum3);
  o.days = map3(L.days, R.days, A.days, sum3);
  const raw = [L, R, A].map(s => new Map(s.sessions.map(x => [x.id, x]))), sq = [L, R, A].map(s => new Set(s.sq)), un = [L, R].map(s => new Set(s.undone.map(u => u[0])));
  const all = new Map([...raw[2], ...raw[1], ...raw[0]]), keep = [], isDel = id => rst >= 0 && (raw[2].has(id) || sq[2].has(id)) && !raw[rst].has(id) && !sq[rst].has(id);   // isDel: durch Zurücksetzen/Import gelöscht
  const cut = addDays(dayKey(), -ROLL_DAYS);
  for (const [id, s] of all) {
    const inA = raw[2].has(id) || sq[2].has(id), del = isDel(id), gone = un[0].has(id) || un[1].has(id) || del;
    const a = !raw[2].has(id) && sq[2].has(id) ? 1 : 0;
    const [l, r] = [0, 1].map(i => raw[i].has(id) ? 0 : un[i].has(id) || (del && i === rst) ? 0 : inA || sq[i].has(id) ? 1 : 0);
    const m = l + r - a, stay = !gone && m <= 0 && (raw[0].has(id) || raw[1].has(id));
    if (stay) keep.push(cloneJ(s));
    let d = (gone || stay ? 0 : 1) - m;
    const day = dayKey(s.ts), old = day < cut, md = MODE_RE.test(s.mode) ? '|' + s.mode : '', k = (old ? day.slice(0, 7) : day) + md;
    for (; d; d += d > 0 ? -1 : 1) {
      const sg = d > 0 ? 1 : -1, e = { ...sparseSm(s.sm) }, x = sessX(s);
      if (x) e.x = x;
      if (!o.agg[k] && sg < 0) break;
      addTree(o.agg[k] || (o.agg[k] = {}), e, sg);
      if (old) { const dv = o.days[day] || (o.days[day] = [0, 0]); dv[0] += sg * cnt(s.sm.d); dv[1] += sg * cnt(s.sm.lv); }
    }
  }
  for (const k in o.agg) { const e = o.agg[k]; if (!((e.x && e.x.n) > 0) && !(e.d > 0)) delete o.agg[k]; }
  o.sessions = keep.sort((x, y) => x.ts - y.ts);
  const kept = new Set(keep.map(s => s.id));
  o.sq = Array.from(new Set([...R.sq, ...L.sq, ...Array.from(all.keys())])).filter(id => !kept.has(id) && !isDel(id) && !un[0].has(id) && !un[1].has(id)).slice(-SQ_KEEP);
  const U = [...L.undone, ...R.undone];
  o.undone = U.filter((u, i) => U.findIndex(w => w[0] === u[0] && w[1] === u[1]) === i).sort((x, y) => x[1] - y[1]).slice(-UNDONE_KEEP);
  o.resetAt = resetAt;
  o.updatedAt = Math.max(L.updatedAt, R.updatedAt);
  return copyState(o);   // begrenzt, bereinigt und verdichtet
}
/* Erstes Verbinden: Es gibt keinen gemeinsamen Stand. Sind die Partien beider Seiten nachweislich verschieden (getrennt gespielt), wird alles addiert.
   Ist das nicht sicher (z. B. ein eingespieltes Backup desselben Stands), nimmt mergeStates() je Zähler den größeren Wert – lieber nicht doppelt zählen. */
function independent(L, R) {
  const info = s => {
    let n = 0, known = true;
    for (const k in s.agg) { const x = s.agg[k].x; if (x && x.n) n += x.n; else known = false; }
    const games = s.sessions.length + n;
    return { ids: new Set([...s.sessions.map(x => x.id), ...s.sq]), full: known && n <= s.sq.length && !(s.profile.xp > 0 && !games), raw: !Object.keys(s.agg).length && !(s.profile.xp > 0 && !games) };
  };
  const a = info(L), b = info(R);
  for (const id of a.ids) if (b.ids.has(id)) return false;
  if (a.full && b.full) return true;
  // X hat alle Partien noch einzeln: Y enthält keine davon, wenn Y sie noch einzeln haben müsste oder an dem Tag/Monat in diesem Modus nichts verdichtet hat
  const none = (X, Y) => X.sessions.every(s => (Y.sessions.length && s.ts >= Y.sessions[0].ts)
    || !['', '|' + s.mode].some(m => own(Y.agg, dayKey(s.ts) + m) || own(Y.agg, dayKey(s.ts).slice(0, 7) + m)));
  return (a.raw && none(L, R)) || (b.raw && none(R, L));
}
function mergeFirst(L0, R0) {
  const L = copyState(L0), R = copyState(R0), rs = R.resetAt;
  L.resetAt = 0; R.resetAt = 0;             // ein früherer Import/Reset auf einer Seite darf hier nichts verwerfen
  const A = freshState(); A.updatedAt = 0;
  A.profile.news = 0;
  const o = independent(L, R) ? merge3(L, R, A) : mergeStates(L, R);
  o.resetAt = rs;
  return o;
}
/*</pwa>*/

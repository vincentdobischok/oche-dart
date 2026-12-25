/*<pwa>*/
/* =========================================================
   MIT FREUNDEN AUF EINEM HANDY (Phase H3, nur PWA)
   Ein Freund mit eigenem Konto spielt auf dem Handy des Gastgebers mit; das Match zählt danach auch in der Statistik des Freundes.
   Server: Funktionen friend_* in dev/supabase/konten_h3.sql. Fehlen sie, ist die Funktion ruhig aus (frGone).

   Gastgeber: Code holen → Freund bestätigt → Freigabe (12 h). Im Spiel ist der Freund ein Gast (k: 'guest') mit zwei Zusatzfeldern:
     fr = Kennung der Freigabe, fo = Kennung des Angebots für genau dieses Match (startGame vergibt sie neu). Ältere Versionen sehen einen normalen Gast.
   Nach dem Match geht nur das Wurfprotokoll des Freundes als Angebot auf den Server; eine Korrektur ersetzt es (höhere Fassung r).
   Freund: sieht das Angebot, nimmt es an oder lehnt ab. Alle Kennzahlen rechnet seine App selbst aus dem Protokoll (frRead) und
   verwirft Unmögliches. Die Partie bekommt die feste Kennung 'h3-' + Angebot: Auch mehrere Geräte zählen sie nur einmal (merge3).
   0 XP: Die Zahlen trägt jemand anders ein, und XP werden beim Abgleich addiert (zwei Geräte gleichzeitig → doppelt).

   Speicher auf dem Gerät, je Profil: oche.acct.h.<Profil-ID>  { u: Konto-ID, no: Zeitpunkt „Server kennt H3 nicht“,
     g: { Freigabe: { n: Name, t: gültig bis (Geräteuhr), o: Serveruhr − Geräteuhr } },
     o: { Angebot: { g, r: Fassung, at: Zeitpunkt (Serveruhr), d: Daten | null = zurücknehmen, s: 'q' wartet | 'ok' | Grund } },
     y: [{ i: Angebot, r: Fassung }] angenommen, aber noch nicht eingerechnet }
   Offener Code aus einem Link: oche.acct.m { c, t }
   ========================================================= */
const FR_KEY = 'oche.acct.h.', FR_CODE = 'oche.acct.m', FR_VISITS = 33;
const FR_BAD = /[\u0000-\u001f\u007f-\u009f<>]/g;
const FR = { mem: {}, offers: [], n: 0, in: [], out: [], at: 0, run: null, send: null, view: '', code: null, host: '', note: '', busy: false, tick: null, poll: null, playing: false, dt: 0 };
const frT = (k, v) => acT('fr.' + k, v);

/* ---------- Gerätespeicher ---------- */
function frLoad(id = PROF.cur) {
  const l = acLink(id), u = l ? l.u : '';
  let d = own(FR.mem, id);
  if (!d) { try { d = JSON.parse(localStorage.getItem(FR_KEY + id) || 'null'); } catch (e) { d = null; } }
  const o = { u, no: 0, g: {}, o: {}, y: [] };
  if (!u || !isObj(d) || d.u !== u) return o;
  o.no = num(d.no);
  if (isObj(d.g)) for (const k in d.g) { const x = d.g[k]; if (AC_UID.test(k) && isObj(x) && AC_NAME.test(x.n)) o.g[k] = { n: x.n, t: num(x.t), o: num(x.o) }; }
  if (isObj(d.o)) for (const k in d.o) { const x = d.o[k]; if (AC_UID.test(k) && isObj(x) && AC_UID.test(x.g)) o.o[k] = { g: x.g, r: cnt(x.r), at: num(x.at), d: isObj(x.d) ? x.d : null, s: str(x.s, 12) }; }
  if (Array.isArray(d.y)) o.y = d.y.filter(x => isObj(x) && AC_UID.test(x.i)).map(x => ({ i: x.i, r: cnt(x.r) })).slice(0, 50);
  return o;
}
function frUpd(fn, id = PROF.cur) {
  const d = frLoad(id); if (!d.u) return d;
  fn(d);
  const now = Date.now();
  // Abgelaufene Freigaben: 90 Tage nur für den Hinweis bei „Nochmal wie zuletzt“ (frLastOff), die 40 neuesten
  Object.keys(d.g).sort((a, b) => d.g[b].t - d.g[a].t).forEach((k, i) => { if (d.g[k].t < now - 90 * 864e5 || (i >= 40 && d.g[k].t < now)) delete d.g[k]; });
  const ks = Object.keys(d.o).sort((a, b) => d.o[b].at - d.o[a].at);
  ks.forEach((k, i) => { if (d.o[k].at < now - 14 * 864e5 || i >= 60) delete d.o[k]; });
  try { localStorage.setItem(FR_KEY + id, JSON.stringify(d)); delete FR.mem[id]; }
  catch (e) { if (acFree()) return frUpd(fn, id); FR.mem[id] = d; }
  return d;
}
function frForget(id) { delete FR.mem[id]; try { localStorage.removeItem(FR_KEY + id); } catch (e) { /* egal */ } if (id === PROF.cur) frReset(); }
function frReset() { FR.offers = []; FR.n = 0; FR.in = []; FR.out = []; FR.at = 0; FR.host = ''; }
/* Der Server kennt die Funktionen nicht (konten_h3.sql fehlt): 12 Stunden nicht von selbst nachfragen */
const frMissing = r => r.st === 404 || (r.st === 403 && acCode(r) === '42501');
const frOff = () => Date.now() - frLoad().no < 12 * 36e5;
async function frCall(fn, body) {
  const id = PROF.cur, r = await acRest(id, 'POST', 'rpc/friend_' + fn, body || {});
  if (frMissing(r)) { frUpd(d => { d.no = Date.now(); }, id); return { ...r, gone: true, ok: false }; }
  if (r.ok && isObj(r.j)) { if (frLoad(id).no) frUpd(d => { d.no = 0; }, id); return r; }
  return { ...r, ok: false };
}
/* Meldung (Textschlüssel ohne 'ac.') zu einer Antwort */
function frErr(r) {
  if (r.gone) return 'fr.e.gone';
  if (r.err === 'lost') return 'e.lost';
  if (r.err === 'off') return 'fr.e.off';
  if (r.ok && isObj(r.j) && !r.j.ok) return ['code', 'self', 'rate', 'noname', 'full'].includes(r.j.reason) ? 'fr.e.' + r.j.reason : 'e.unknown';
  return acErr(r);
}

/* ---------- Gastgeber: Freunde im Match ---------- */
const frTime = ts => new Date(ts).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });
/* Gültige Freigabe? */
const frOk = g => { const x = ACCT_ON && acOn() && typeof g === 'string' ? own(frLoad().g, g) : null; return x && x.t > Date.now() ? x : null; };
/* Freigaben, die gerade gelten: [Kennung, Name], neueste zuerst */
function frLive() { if (!ACCT_ON || !acOn()) return []; const g = frLoad().g, now = Date.now(); return Object.keys(g).filter(k => g[k].t > now).sort((a, b) => g[b].t - g[a].t).map(k => [k, g[k].n]); }
/* Name, unter dem ein Freund mitspielt; heißt der Gastgeber genauso, mit Zusatz */
function frNick(n) { return n.toLowerCase() === meName().toLowerCase() || ME_NAMES.includes(n.toLowerCase()) ? n.slice(0, 16) + ' (2)' : n; }
const frBy = nm => { const x = frLive().find(([, n]) => frNick(n).toLowerCase() === nm.toLowerCase()); return x ? { fr: x[0] } : {}; };
/* Zusatzfelder eines Spielers beim Kopieren und Prüfen einer Konfiguration behalten */
const frKeep = p => ACCT_ON && p && p.k === 'guest' && typeof p.fr === 'string' && AC_UID.test(p.fr) ? { fr: p.fr, ...(typeof p.fo === 'string' && AC_UID.test(p.fo) ? { fo: p.fo } : {}) } : {};
/* „Nochmal wie zuletzt“: Mitspieler, deren Freigabe beim letzten Spiel noch galt und inzwischen abgelaufen oder beendet ist. Nur aus dem Gerätespeicher –
   der Spielstand kennt bloß den Namen. Wer danach schon einmal bewusst als Gast gestartet ist, wird nicht wieder gefragt. */
function frLastOff(g) {
  if (!ACCT_ON || !acOn()) return [];
  const gr = Object.values(frLoad().g), same = (x, p) => [x.n, frNick(x.n)].some(n => n.toLowerCase() === p.nm.toLowerCase());
  return g.players.filter(p => p.k === 'guest' && !frBy(p.nm).fr && gr.some(x => same(x, p) && x.t > g.ts)).map(p => p.nm);
}
function frSub(p) { return !p.fr ? '' : frOk(p.fr) ? frT('tag') : frT('tag.off'); }
function frAdd(g) {
  const x = frOk(g);
  if (!x || !MPS) return false;
  const nm = frNick(x.n), i = MPS.players.findIndex(p => p.k === 'guest' && p.nm.toLowerCase() === nm.toLowerCase());
  if (i >= 0) { MPS.players[i] = { nm, k: 'guest', fr: g }; return true; }
  if (MPS.players.some(p => p.nm.toLowerCase() === nm.toLowerCase())) { toast(esc(t('prof.exists'))); return false; }
  if (MPS.players.length >= 8) { toast(t('mp.max8')); return false; }
  MPS.players.push({ nm, k: 'guest', fr: g });
  return true;
}
const frChips = used => frLive().filter(([, n]) => !used.has(frNick(n).toLowerCase())).map(([g, n]) => `<button data-act="fr.add" data-arg="${g}">${icon('plus')}${esc(frNick(n))}<small>${esc(frT('short'))}</small></button>`).join('');
const frSetupBtn = full => ACCT_ON ? `<button class="btn ghost" data-act="fr.host" ${full ? 'disabled' : ''}>${icon('users')}${esc(frT('btn'))}</button>` : '';
/* Neues Match: jede Freigabe prüfen und eine neue Angebots-Kennung vergeben (auch bei „Revanche“) */
function frFresh(cfg) {
  if (!ACCT_ON || !Array.isArray(cfg.players) || !cfg.players.some(p => p.fr)) return cfg;
  return { ...cfg, players: cfg.players.map(p => { if (!p.fr) return p; const { fr, fo, ...q } = p; return frOk(fr) ? { ...q, fr, fo: frUuid() } : q; }) };
}
function frUuid() {
  const b = new Uint8Array(16); crypto.getRandomValues(b); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  const h = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join('-');
}
const frTxt = (s, n) => String(s || '').replace(FR_BAD, ' ').slice(0, n);
/* Was der Freund bekommt: sein Wurfprotokoll und das Ergebnis. Von den anderen nur Name, Art und Legs – keine Würfe, keine Schnitte. */
function frPayload(R, i) {
  const c = R.cfg, st = R.st, log = st.logs[i], x01 = c.type === 'match', ln = [];
  if (x01) { let n = 0; for (const h of st.hist) { if (h.pi === i) n++; if (h.co) { ln.push(n); n = 0; } } }
  const legs = x01 ? st.legWins : [], long = log.sv.length > 900;
  const o = { v: 1, m: x01 ? 'mp' : c.mode, t: frTxt(c.title, 80) || 'Match', f: frTxt(stored(() => x01 ? formatText(c.params) : partyVariant(c)), 40), r: x01 ? '' : frTxt(stored(() => pMainLabel(c, st, i)), 40),
    val: x01 ? null : PR[c.mode].value(st, c, i) ?? null, w: x01 ? [st.winner] : (st.win || []).slice(), me: i,
    pl: c.players.map((p, j) => ({ nm: frTxt(p.nm, 20).trim() || 'Spieler', k: j === i ? 'me' : p.k === 'me' ? 'host' : p.k === 'bot' ? 'bot' : 'guest',
      ...(x01 ? { l: legs.filter(w => w === j).length, ...(c.params.sets ? { s: st.setW[j] } : {}) } : {}), ...(p.k === 'bot' ? { a: clamp(Math.round(p.avg * 10) / 10, 1, 120) } : {}) })),
    d: log.darts, sv: log.sv.map(v => [v.s, v.d, v.r == null ? null : v.r, v.b ? 1 : 0].concat(Array.isArray(v.g) && v.g.length && !long ? [v.g] : [])), ln,
    dbl: log.dbl.map(([a, h]) => [a || '', h ? 1 : 0]), co: [log.coL, log.coD, log.coC, log.coU || 0], fin: log.fin.slice(), q: x01 ? {} : partyQP(st, c, i, false) };
  if (x01) o.st = c.params.start;
  if (c.mode === 'score100') o.tg = +c.params.target;
  return acClean(o);
}
const frMine = R => ACCT_ON && R && R.cfg && Array.isArray(R.cfg.players) ? R.cfg.players.map((p, i) => ({ p, i })).filter(x => x.p.fr && x.p.fo) : [];
const FR_END = ['accepted', 'declined'];
/* Match zu Ende: Angebote vormerken (überlebt Neuladen und Funkloch), dann senden */
function frFinish(R, aborted) {
  const F = aborted ? [] : frMine(R);
  if (!F.length || !frLoad().u) return;
  frUpd(d => { for (const { p, i } of F) {
    const g = own(d.g, p.fr), old = own(d.o, p.fo);
    if (!g || (old && FR_END.includes(old.s))) continue;
    d.o[p.fo] = { g: p.fr, r: Math.min(1000, (old ? old.r : 0) + 1), at: Date.now() + g.o, d: frPayload(R, i), s: 'q' };
  } });
  frSend();
}
/* „Letzte Eingabe korrigieren“: Angebot zurücknehmen, bis das Match neu zu Ende ist */
function frUndo(R) {
  const F = frMine(R).filter(({ p }) => own(frLoad().o, p.fo));
  if (!F.length) return;
  frUpd(d => { for (const { p } of F) { const x = d.o[p.fo]; if (!FR_END.includes(x.s)) { x.r = Math.min(1000, x.r + 1); x.d = null; x.s = 'q'; } } });
  frSend();
}
/* Warteschlange abarbeiten. Dasselbe noch einmal zu senden ist harmlos: Der Server erkennt Kennung und Fassung. */
function frSend() {
  if (!ACCT_ON || !acOn() || !frWaiting()) return Promise.resolve();
  if (!FR.send) FR.send = Promise.resolve(acLock('friend', frSendRun)).catch(e => logError(e && e.message, e && e.stack)).then(() => { FR.send = null; frLines(); });
  return FR.send;
}
const frWaiting = () => { const o = frLoad().o; return Object.keys(o).some(k => o[k].s === 'q'); };
async function frSendRun() {
  const id = PROF.cur;
  for (let n = 0; n < 80; n++) {
    const L = frLoad(id).o, k = Object.keys(L).filter(x => L[x].s === 'q').sort((a, b) => L[a].at - L[b].at)[0];
    if (!k || PROF.cur !== id) return;
    const x = L[k], r = await frCall('offer', { p_id: k, p_grant: x.g, p_rev: x.r, p_at: Math.round(x.at), p_data: x.d });
    const bad = r.st === 400 || r.st === 413;            // nimmt der Server so nie an: nicht endlos wiederholen
    if (!r.ok && !bad) return;                           // offline, abgemeldet, Server weg: beim nächsten Öffnen weiter
    const s = bad ? 'bad' : r.j.ok ? 'ok' : str(r.j.reason, 12) || 'bad';
    frUpd(d => { const y = own(d.o, k); if (y && y.r === x.r) { y.s = s === 'ok' && !x.d ? 'back' : s; y.d = null; } }, id);
    if (PROF.cur === id && !x.d && s === 'accepted') toast(esc(frT('late')), null, 6000);
  }
}
/* Zeile auf dem Ergebnis: Was ist mit dem Ergebnis des Freundes? */
function frLine(R) {
  const F = frMine(R);
  if (!F.length) return '';
  if (R.aborted) return `<p class="fr-line faint">${esc(frT('l.ab'))}</p>`;
  const o = frLoad().o;
  return `<div class="fr-line" role="status" data-fr>${F.map(({ p }) => { const x = own(o, p.fo), s = !x ? 'bad' : x.s === 'q' ? (frOff() ? 'gone' : navigator.onLine === false || !acOn() ? 'wait' : 'q') : ['ok', 'accepted', 'declined', 'revoked', 'expired', 'full'].includes(x.s) ? x.s : 'bad';
    return `<p>${icon(s === 'ok' || s === 'accepted' ? 'check' : s === 'q' || s === 'wait' ? 'refresh' : 'info')}<span>${esc(frT('l.' + s, { name: pn(p) }))}</span></p>`; }).join('')}</div>`;
}
function frLines() { const e = $('#view [data-fr]'); if (e && RES) { const h = frLine(RES); if (h !== e.outerHTML) e.outerHTML = h; } }

/* ---------- Freund: Angebot lesen und einrechnen ---------- */
const frInt = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
/* Streng prüfen, nichts übernehmen, was nicht aus den Würfen folgt. null = unbrauchbar */
function frRead(d, host) { try { return frRead0(d, host); } catch (e) { return null; } }
function frRead0(d, host) {
  if (!isObj(d) || d.v !== 1 || !(d.m === 'mp' || PARTY_MODES.includes(d.m) || isVs(d.m)) || !AC_NAME.test(host)) return null;
  const x01 = d.m === 'mp', chk = d.m === 'ladder' || d.m === 'random', no = [];
  for (const k of ['pl', 'w', 'sv', 'ln', 'dbl', 'co', 'fin']) if (!Array.isArray(d[k])) return null;
  const n = d.pl.length;
  if (n < 2 || n > 8 || !frInt(d.me, 0, n - 1) || !frInt(d.d, 0, 9000)) return null;
  const pl = d.pl.map(p => isObj(p) ? { k: p.k, nm: p.k === 'me' ? meName() : p.k === 'host' ? host : cleanName(p.nm) || 'Spieler', l: p.l, s: p.s, a: p.a } : no);
  if (pl.some(p => !['me', 'host', 'guest', 'bot'].includes(p.k)) || pl[d.me].k !== 'me' || pl.filter(p => p.k === 'me').length !== 1 || pl.filter(p => p.k === 'host').length !== 1) return null;
  const w = Array.from(new Set(d.w));
  if (!w.every(i => frInt(i, 0, n - 1)) || (x01 && w.length !== 1)) return null;
  const won = w.length === 1 && w[0] === d.me, log = newLog();
  log.darts = d.d;
  // Aufnahmen
  if (d.sv.length && !x01 && d.m !== 'score100') return null;
  for (const v of d.sv) {
    if (!Array.isArray(v) || !frInt(v[0], 0, 180) || !frInt(v[1], 1, 3) || v[0] > 60 * v[1] || IMPOSSIBLE_VISITS.includes(v[0]) || (v[3] !== 0 && v[3] !== 1) || (v[3] && v[0])) return null;
    if (x01 ? !frInt(v[2], 1, d.st) : v[2] !== null) return null;
    const o = { s: v[0], d: v[1], r: v[2], b: !!v[3] };
    if (v[4] !== undefined) { if (!Array.isArray(v[4]) || v[4].length !== v[1] || !v[4].every(s => typeof s === 'string' && validToken(s)) || (!v[3] && v[0] > sum(v[4].map(segVal)))) return null; o.g = v[4].slice(); }
    log.sv.push(o);
  }
  if ((x01 || d.m === 'score100') && sum(log.sv.map(v => v.d)) !== d.d) return null;
  // Doppel-Darts und Checkouts
  if (d.co.length !== 4 || !d.co.every(v => frInt(v, 0, 6000)) || d.dbl.length > d.d) return null;
  const vsD = ['bobs', 'drill', 'atc'].includes(d.m);
  if (d.dbl.length && !(x01 || chk || vsD)) return null;
  for (const x of d.dbl) { if (!Array.isArray(x) || !(x[0] === '' || DBL_RE.test(x[0])) || (x[1] !== 0 && x[1] !== 1)) return null; log.dbl.push([x[0] || null, !!x[1]]); }
  const [coL, coD, coC, coU] = d.co, hits = log.dbl.filter(x => x[1]).length;
  if (!d.fin.every(v => frInt(v, 1, x01 ? 180 : 170))) return null;
  if (x01 || chk) { if (coD !== log.dbl.length || (coD ? hits !== coL : hits) || d.fin.length !== coL + coU || coL + coU > d.d) return null; }
  else if (coL || coD || coC || coU || d.fin.length) return null;
  Object.assign(log, { coL, coD, coC, coU, fin: d.fin.slice() });
  let mp = null, label = '', ms = null;
  if (x01) {
    // Legs nachrechnen: Rest für Rest, wie an der Tafel
    if (![301, 501, 701].includes(d.st) || !d.ln.length || d.ln.length > 99 || !d.ln.every(v => frInt(v, 0, 999)) || sum(d.ln) !== d.sv.length) return null;
    const hist = [], fin = []; let k = 0;
    d.ln.forEach((cntV, leg) => {
      let rem = d.st, darts = 0, f9 = 0, done = false;
      for (let j = 0; j < cntV; j++) {
        const v = log.sv[k++];
        if (done || v.r !== rem) throw 0;
        const co = !v.b && v.s === rem;
        darts += v.d; if (j < 3) f9 += v.s;
        if (!v.b) rem -= v.s;
        if (co) { done = true; fin.push(v.r); } else if (v.d !== 3 && !v.b) throw 0;
        hist.push({ pi: 0, s: v.s, b: v.b, co, pre: v.r, d: v.d, leg });
      }
      log.legs.push({ start: d.st, darts, checked: done, f9, f9n: cntV });
    });
    const sets = pl.some(p => p.s != null), wins = log.legs.filter(L => L.checked).length;
    if (canon(fin) !== canon(d.fin) || coC !== log.sv.filter(v => CHECKOUTS[v.r]).length || !pl.every(p => frInt(p.l, 0, 99) && (!sets || frInt(p.s, 0, 5)))) return null;
    if (pl[d.me].l !== wins || sum(pl.map(p => p.l)) !== d.ln.length || log.legs[d.ln.length - 1].checked !== won) return null;
    const sc = pl.map(p => sets ? p.s : p.l);
    if (sc.some((v, i) => i !== w[0] && v >= sc[w[0]])) return null;
    ms = matchStats({ hist, logs: [log], legWins: Array(wins).fill(0), setW: [sets ? pl[d.me].s : 0], winner: won ? 0 : 1 }, { players: [{ nm: meName(), k: 'me' }] })[0];
    label = stored(() => n === 2 ? t(won ? 'st.r.win' : 'st.r.loss', { a: sc[d.me], b: sc[1 - d.me] }) : won ? t('st.r.winN', { n }) : t('st.r.lostTo', { name: pl[w[0]].nm }));
    mp = pl.map((p, i) => {
      const o = { nm: p.nm, k: p.k === 'host' ? 'guest' : p.k, w: i === w[0] ? 1 : 0, legs: p.l, sets: sets ? p.s : 0 };
      if (i === d.me) { for (const q of ['h100', 'h140', 'h180', 'hf', 'da', 'dh', 'd', 'v']) o[q] = ms[q]; for (const q of ['avg', 'f9', 'dq']) if (ms[q] != null) o[q] = Math.round(ms[q] * 100) / 100; }
      else if (p.k === 'bot' && numN(p.a) != null) o.ba = clamp(p.a, BOT_MIN_AVG, BOT_MAX_AVG);
      return o;
    });
  } else if (d.ln.length) return null;
  // Trainings- und Party-Spiele: Kennzahl aus den Würfen nachrechnen, wo es geht
  let value = x01 ? (ms.avg != null ? Math.round(ms.avg * 100) / 100 : null) : null, q = null, rec = null;
  if (!x01) {
    if (d.val !== null && !frInt(Math.round(num(d.val, NaN)), -10000, 100000)) return null;
    q = frQ(d, won, w);
    if (!q) return null;
    const v = frValue(d, log, q);
    if (v === false || (v === null ? d.val !== null : v !== undefined && (d.val === null || Math.abs(v - d.val) > .006))) return null;
    value = v === undefined ? d.val : v;
    if (d.m === 'score100') { if (d.tg !== 19 && d.tg !== 20) return null; rec = log.sv.length >= FR_VISITS ? 'score100_' + d.tg : null; }
    else if (d.m === 'clock') { const r = CLOCK_RULES.find(x => q['ck_n_' + x]); rec = r && value != null ? 'clk_' + r : null; }
    else rec = { bobs: 'bobs27', atc: 'atcDarts', ladder: 'ladder121', halveit: 'halveit' }[d.m] || (d.m === 'cricket' && (q.cr_rd_std || q.cr_rd_ct || 0) >= 5 ? 'crMpr' : null);
    const names = w.map(j => pl[j].nm);
    label = stored(() => !w.length || (w.length > 1 && w.includes(d.me)) ? t('pl.draw') : w.length > 1 ? t('pl.loseN', { name: names.join(' & ') }) : won ? t('st.r.winN', { n }) : t('pl.lose', { name: names[0] }));
  }
  return { m: d.m, log, pl, me: d.me, w, won, label, value, mp, q, rec, t: frTxt(str(d.t, 80), 80) || STORED_MATCH, f: frTxt(str(d.f, 40), 40), r: frTxt(str(d.r, 40), 40), tg: d.tg, opp: pl.filter((p, i) => i !== d.me) };
}
/* Zähler eines Spiels: nur Schlüssel dieses Spiels, genau ein Spiel, nichts Größeres, als mit d Darts möglich ist */
function frQ(d, won, w) {
  if (!isObj(d.q)) return null;
  const pf = P_PREFIX[d.m] + '_', o = {};
  for (const k in d.q) {
    const v = d.q[k];
    if (!Q_RE.test(k) || !k.startsWith(pf) || typeof v !== 'number' || !(v >= 0 && v <= (/^(sc|pt|s1s)/.test(k.slice(pf.length)) ? 180 * d.d + 1 : 3 * d.d + 1))) return null;
    if (v) o[k] = v;
  }
  const g = k => o[pf + k] || 0;
  if (Object.keys(o).length > 300 || g('n') !== 1 || g('d') !== d.d || g('w') !== (won ? 1 : 0) || g('dr') !== (w.length > 1 && w.includes(d.me) ? 1 : 0) || g('ab')) return null;
  for (const k in o) if (/_(n|f|g)_/.test(k) && o[k] !== 1) return null;
  if (g('mk_std') > 9 * g('rd_std') || g('mk_ct') > 9 * g('rd_ct') || (d.m === 'cricket' && (g('rd_std') > 0) === (g('rd_ct') > 0))) return null;
  // Nie mehr Treffer als Versuche, nie mehr Versuche als Darts, Ergebnis gleich dem Zähler
  const all = re => sum(Object.keys(o).filter(k => re.test(k)).map(k => o[k]));
  for (const k in o) if (/_h$/.test(k) && o[k] + (o[k.slice(0, -1) + 's'] || 0) > (o[k.slice(0, -1) + 'a'] || 0)) return null;
  switch (d.m) {
    case 'clock': for (const k in o) if (/_fd_/.test(k) && o[k] !== d.val) return null; return all(/_x_.*_a$/) <= d.d ? o : null;
    case 'halveit': return all(/_a$/) <= d.d ? o : null;
    case 'droute': return all(/_a$/) === d.d && all(/_h$/) === g('sc') && d.val === g('sc') ? o : null;
    case 'shanghai': return all(/_da_/) === d.d && all(/_ht_/) <= d.d && d.val === all(/_sc_/) ? o : null;
    case 'konter': return [0, 1, 2, 3].every(b => g('h' + b) <= g('a' + b)) && g('s1s') <= 180 * g('s1n') && d.val === g('pt') ? o : null;
    case 'killer': return frInt(d.val, 0, 99) && g('kl') + g('sf') <= d.d && g('kn') <= 1 && g('kd') <= d.d ? o : null;
  }
  return o;
}
/* Kennzahl aus dem Protokoll: Zahl, null = Spiel nicht zu Ende gespielt, undefined = nicht nachrechenbar, false = unmöglich */
function frValue(d, log, q) {
  const h = log.dbl.map(x => x[1] ? 1 : 0), hit = sum(h);
  switch (d.m) {
    case 'bobs': {
      if (d.d !== h.length || d.d % 3 || d.d > 63) return false;
      let sc = 27; const r = d.d / 3;
      for (let i = 0; i < r; i++) {
        const T3 = log.dbl.slice(i * 3, i * 3 + 3), n = T3.filter(x => x[1]).length, dv = i === 20 ? 50 : 2 * (i + 1);
        if (sc <= 0 || T3.some(x => x[0] !== (i === 20 ? 'BULL' : 'D' + (i + 1)))) return false;
        sc += n ? n * dv : -dv;
      }
      return sc <= 0 ? 0 : r === 21 ? sc : null;
    }
    case 'drill': return d.d === h.length && [15, 30, 60].includes(d.d) && new Set(log.dbl.map(x => x[0])).size === 1 ? hit / d.d * 100 : false;
    case 'atc': return d.d === h.length && hit <= 21 ? (hit === 21 ? d.d : null) : false;
    case 'score100': return [10, FR_VISITS].includes(log.sv.length) ? sum(log.sv.map(v => v.s)) / log.sv.length : false;
    case 'random': return log.fin.length <= 10 ? log.fin.length : false;
    case 'ladder': return d.val === null || !Number.isInteger(d.val) || d.val < 0 || d.val > 170 || (d.val > 0) !== (log.fin.length > 0) ? false : undefined;
    case 'clock': return d.val === null ? null : d.val === d.d ? d.d : false;
    case 'cricket': { const n = q.cr_rd_std || q.cr_rd_ct || 0; return n ? Math.round((q.cr_mk_std || q.cr_mk_ct || 0) / n * 100) / 100 : null; }
    case 'halveit': return q.hv_sc || 0;
  }
  return undefined;
}
const frSid = id => 'h3-' + id;
/* Schon in der Statistik (auch verdichtet oder über ein anderes Gerät)? */
const frHas = id => { const k = frSid(id); return S.sessions.some(s => s.id === k) || S.sq.includes(k) || S.undone.some(u => u[0] === k); };
/* In den Stand eintragen – wie ein eigenes Match desselben Modus, nur ohne XP, Level und Bilanz gegen Gäste */
function frApply(id, at, X) {
  if (frHas(id)) return false;
  const log = X.log, ts = Math.min(at, Date.now()), sm = summarize(log), vs = isVs(X.m);
  if (X.q) sm.q = X.q;
  const s = { id: frSid(id), ts, mode: X.m, n: null, t: X.t, sm, v: X.mp || vs ? sessV(log) : [], res: { value: X.value, stars: null, passed: X.w.length === 1 ? X.won : X.w.includes(X.me) || !X.w.length ? null : false, label: X.label, ab: 0 } };
  if (X.m === 'score100') s.tg = String(X.tg);
  if (X.mp) { s.mf = X.f; s.mp = X.mp; }
  else s.pg = { v: X.f, dr: X.w.length > 1 ? 1 : 0, pl: X.pl.map((p, j) => ({ nm: p.nm, k: p.k === 'host' ? 'guest' : p.k, w: X.w.length === 1 && X.w[0] === j ? 1 : 0, ...(j === X.me ? { ...(X.value != null ? { v: X.value } : {}), d: log.darts, l: X.r } : {}) })) };
  const c = cleanSession(JSON.parse(JSON.stringify(s)));
  S.sessions.push(c); S.sessions.sort((a, b) => a.ts - b.ts);
  const rec = profRec(S, ts);
  if (sm.hv) rec('highVisit', sm.hv);
  if (sm.hf) rec('highFinish', sm.hf);
  if (sm.h180) rec('most180', sm.h180);
  for (const L of log.legs) {
    if (L.start === 501 && L.checked) { rec('best501Avg', 501 / L.darts * 3); rec('fewest501', L.darts); }
    if (L.start === 501 && L.f9n >= 3) rec('bestF9', L.f9 / 3);
  }
  if (X.rec && RECORDS[X.rec]) rec(X.rec, X.value);
  S.lastTrain[X.m] = X.label;
  commit();
  profRec(S, ts)('longestStreak', streakInfo().best);    // commit() kann S ersetzt haben (anderer Tab, Speicher voll)
  commit();
  return true;
}
/* Einrechnen nur außerhalb von Spiel und Ergebnis („Letzte Eingabe korrigieren“ würde es sonst wieder verlieren) */
const frCan = () => !G && route !== 'game' && route !== 'result';

/* ---------- Freund: Abgleich, Annehmen, Ablehnen ---------- */
const frList = () => { const y = frLoad().y; return FR.offers.filter(o => !y.some(x => x.i === o.id)); };
function frSync(o = {}) {
  if (!ACCT_ON || !acOn() || (!o.ask && frOff())) return Promise.resolve();
  if (!FR.run) FR.run = frSyncRun().catch(e => logError(e && e.message, e && e.stack)).then(() => { FR.run = null; });
  return FR.run;
}
async function frSyncRun() {
  const id = PROF.cur, u = acLink().u, same = () => PROF.cur === id && (acLink() || {}).u === u;
  FR.at = Date.now();
  await frSend();
  await frReplay();
  if (!same()) return;
  const r = await frCall('sync');
  if (!same()) return;
  if (!r.ok || !r.j.ok) { FR.note = frErr(r); frRefresh(); return; }
  FR.note = '';
  const now = num(r.j.now, Date.now()), off = FR.dt = now - Date.now(), arr = x => Array.isArray(x) ? x.slice(0, 40) : [];
  const gr = (x, k) => isObj(x) && AC_UID.test(x.g) && AC_NAME.test(x[k]) ? [{ g: x.g, n: x[k], t: num(x.until) - off }] : [];
  FR.offers = arr(r.j.offers).filter(x => isObj(x) && AC_UID.test(x.id) && frInt(x.rev, 1, 1000) && AC_NAME.test(x.host) && num(x.at) > 0).map(x => ({ id: x.id, rev: x.rev, host: x.host, at: num(x.at) - off, X: frRead(x.data, x.host) }));
  FR.n = Math.max(FR.offers.length, cnt(r.j.n));
  FR.in = arr(r.j.in).flatMap(x => gr(x, 'host')); FR.out = arr(r.j.out).flatMap(x => gr(x, 'name'));
  // Freigaben des Gastgebers: genau die, die der Server kennt (widerrufene fallen weg, bleiben für Nachzügler aber abgelaufen stehen)
  frUpd(d => { const t0 = Date.now(); for (const k in d.g) if (!FR.out.some(x => x.g === k)) d.g[k].t = Math.min(d.g[k].t, t0 - 1); for (const x of FR.out) d.g[x.g] = { n: x.n, t: x.t, o: off }; }, id);
  frRefresh();
}
/* Angenommen, aber noch nicht eingerechnet (Funkloch, App geschlossen, Spiel lief): nachholen. Wiederholen ist harmlos. */
async function frReplay() {
  const id = PROF.cur, u = (acLink() || {}).u;
  for (const y of frLoad().y) {
    if (!frCan()) return;
    const r = await frCall('answer', { p_id: y.i, p_rev: y.r, p_yes: true });
    if (PROF.cur !== id || (acLink() || {}).u !== u) return;
    if (!r.ok && !(r.st >= 400 && r.st < 500 && !r.gone && r.st !== 401 && r.st !== 429)) { FR.note = r.gone || r.err === 'lost' ? frErr(r) : 'fr.wait'; return r; }
    if (r.ok && r.j.ok && !frCan()) return;              // inzwischen läuft ein Spiel: später noch einmal
    const drop = () => frUpd(d => { d.y = d.y.filter(x => x.i !== y.i); }, id);
    FR.offers = FR.offers.filter(o => o.id !== y.i);
    if (!r.ok || !r.j.ok) { drop(); const ch = r.ok && r.j.reason === 'changed'; toast(esc(frT(ch ? 'changed' : 'gone')), null, 5000); if (ch) FR.at = 0; continue; }
    const X = AC_NAME.test(r.j.host) ? frRead(r.j.data, r.j.host) : null;
    if (X && frApply(y.i, num(r.j.at, Date.now()) - FR.dt, X)) toast(esc(frT('done')));
    else if (!X) toast(esc(frT('broken')), null, 5000);
    if (!X || storeState !== 'broken') drop();           // erst nach dem Speichern: Bricht die App vorher ab oder ist der Speicher voll, wird es wiederholt
  }
}
async function frAccept(id) {
  const o = FR.offers.find(x => x.id === id);
  if (!o || !o.X || FR.busy) return;
  FR.busy = true;
  frUpd(d => { if (!d.y.some(x => x.i === id)) d.y.push({ i: id, r: o.rev }); });
  FR.n = Math.max(0, FR.n - 1); FR.note = '';
  frRefresh();
  const r = await frReplay();
  FR.busy = false;
  if (r) toast(esc(acT(FR.note)), null, 5000);
  if (!FR.at || (!FR.offers.length && FR.n)) await frSync({ ask: true });
  frRefresh(true);
}
async function frDecline(id) {
  const o = FR.offers.find(x => x.id === id), open = !!$('#layer .fr-sheet');
  if (!o || FR.busy) return;
  const yes = await ask({ title: frT('no.h'), text: frT('no.p', { name: o.host }), buttons: [{ label: t('cancel'), value: false, kind: 'primary' }, { label: frT('no'), value: true, kind: 'danger' }] });
  if (yes) {
    const r = await frCall('answer', { p_id: id, p_rev: o.rev, p_yes: false });
    if (r.ok) { FR.offers = FR.offers.filter(x => x.id !== id); FR.n = Math.max(0, FR.n - 1); } else toast(esc(acT(frErr(r))), null, 5000);
    if (r.ok && !FR.offers.length && FR.n) await frSync({ ask: true });
  }
  frRefresh(true);
  if (open && !$('#layer .sheet') && !G) frOpen('list');
}
async function frEnd(g) {
  const r = await frCall('end', { p_grant: g });
  if (!r.ok) { toast(esc(acT(frErr(r))), null, 5000); return; }
  frUpd(d => { const x = own(d.g, g); if (x) for (const k in d.g) if (d.g[k].n === x.n) d.g[k].t = Math.min(d.g[k].t, Date.now() - 1); });   // nicht 0: „Nochmal wie zuletzt“ soll das Ende bemerken
  FR.in = FR.in.filter(x => x.g !== g); FR.out = FR.out.filter(x => x.g !== g);
  toast(esc(frT('ended'))); frRefresh(true);
}
/* Beim Öffnen, Zurückkehren und wieder online; nie im Dauertakt */
function frWake() { if (acOn() && (Date.now() - FR.at > 30000 || (frWaiting() && !frOff()) || frLoad().y.length)) frSync(); }
function frProfile() { frReset(); if (acOn()) frSync(); frCodeGo(); }
function frStart() {
  if (!ACCT_ON) return;
  window.addEventListener('hashchange', frHash);
  window.addEventListener('oche:route', () => {
    if (!frCan()) { FR.playing = true; return; }
    if (FR.playing) { FR.playing = false; if (acOn() && (frLoad().y.length || Date.now() - FR.at > 60000)) frSync(); frCodeGo(); }
    else if (route === 'home' && FR.in.length && Date.now() - FR.at > 60000) frSync();   // Freund wartet auf das Ergebnis
  });
  if (acOn()) frSync();
  frHash();
}

/* ---------- Code aus dem Link ---------- */
function frHash() {
  const m = /^#m=(\d{8})$/.exec(location.hash);
  if (!m) return;
  try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) { /* egal */ }
  frLink(m[1]);
}
function frLink(c) {
  try { localStorage.setItem(FR_CODE, JSON.stringify({ c, t: Date.now() })); } catch (e) { FR.link = c; }
  frCodeGo();
}
function frLinkCode() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(FR_CODE) || 'null'); } catch (e) { d = null; }
  if (isObj(d) && /^\d{8}$/.test(d.c) && Math.abs(Date.now() - num(d.t)) < 6e5) return d.c;
  return FR.link || '';
}
function frDropCode() { FR.link = ''; try { localStorage.removeItem(FR_CODE); } catch (e) { /* egal */ } }
/* Offener Code: Blatt zeigen, sobald nichts anderes läuft */
function frCodeGo() {
  if (!frLinkCode()) return;
  setTimeout(() => { const c = frLinkCode(); if (!c || !frCan() || $('#layer .dlg') || ($('#layer .sheet') && !(acOn() && AC.step === 'me' && acSheetOpen()))) return; frJoinOpen(c); }, 350);
}

/* ---------- Oberfläche ---------- */
const frFmt = c => c.slice(0, 4) + ' ' + c.slice(4);
const frBtn = (kind, act, label, arg = '') => `<button class="btn ${kind}" data-act="${act}" ${arg ? `data-arg="${esc(arg)}"` : ''} ${FR.busy ? 'disabled' : ''}>${esc(label)}</button>`;
/* Eine Zeile Ergebnis: „Sieg 2:1 · Ø 54,3“ */
function frSum(X) {
  const a = [loc(X.label)];
  if (X.log.sv.length) { const v = avgOf(summarize(X.log)); if (v != null) a.push(avgT(fmt(v))); }
  else if (X.r) a.push(loc(X.r));
  return a.join(' · ');
}
function frItem(o) {
  const X = o.X, who = X ? X.opp.map(p => pn({ ...p, k: p.k === 'bot' ? 'bot' : 'guest' })).join(', ') : o.host;
  return `<div class="fr-item"><b>${esc(frT('vs', { name: who }))}</b><span class="fr-res">${esc(X ? frSum(X) : frT('broken'))}</span><small>${esc((X ? loc(X.t) + ' · ' : '') + fmtDate(o.at) + ' ' + frTime(o.at) + (X && X.opp.length > 1 ? ' · ' + frT('from', { name: o.host }) : ''))}</small>
    <div class="btn-row"><button class="btn ghost small" data-act="fr.no" data-arg="${o.id}" ${FR.busy ? 'disabled' : ''}>${esc(frT('no'))}</button>${X ? `<button class="btn primary small" data-act="fr.yes" data-arg="${o.id}" ${FR.busy ? 'disabled' : ''}>${icon('check')}${esc(frT('yes'))}</button>` : ''}</div></div>`;
}
/* Startseite: offenes Match */
function frCard() {
  if (!ACCT_ON || !acOn()) return '';
  const L = frList(), wait = frLoad().y.length;
  if (!L.length) return wait && !FR.busy && FR.note ? `<section class="card fr-card" role="status"><p class="muted">${esc(frT('wait'))}</p></section>` : '';
  const more = Math.max(FR.n, L.length) - 1;
  return `<section class="card fr-card"><span class="eyebrow">${esc(frT('open'))}</span>${frItem(L[0])}${L[0].X ? `<p class="faint ac-small">${esc(frT('hint'))}</p>` : ''}${more > 0 ? `<button class="link-btn" data-act="fr.open">${esc(frT('more', { n: more }))}</button>` : ''}</section>`;
}
/* Spielauswahl: Einstieg für den Freund */
const frPick = () => ACCT_ON ? `<div class="gm-lines fr-pick"><button class="gm-line" data-act="fr.join"><span class="mt-ic">${icon('users')}</span><span class="gh-tx"><b>${esc(frT('join'))}</b><small>${esc(frT('join.sub'))}</small></span>${icon('chev')}</button></div>` : '';
function frHtml() {
  const head = (k, v) => `<span class="eyebrow">${esc(frT('eyebrow'))}</span><h2>${esc(frT(k, v))}</h2>`, p = (k, v) => `<p class="muted sheet-intro">${esc(frT(k, v))}</p>`;
  const msg = FR.note ? `<p class="ac-msg" id="frMsg" role="alert">${esc(acT(FR.note))}</p>` : '', close = `<button class="btn ghost" data-act="closeSheet">${esc(acT('close'))}</button>`;
  const login = `<button class="btn primary" data-act="ac.open">${esc(acT('login'))}</button>`;
  switch (FR.view) {
    case 'hostlogin': return `${head('host.h')}${p('host.login')}<div class="stack">${login}${close}</div>`;
    case 'host': {
      const live = frLive().filter(([, n]) => !MPS || !MPS.players.some(x => x.nm.toLowerCase() === frNick(n).toLowerCase()));
      const again = live.length ? `<p class="faint ac-small">${esc(frT('host.live'))}</p><div class="guest-chips">${frChips(new Set((MPS ? MPS.players : []).map(x => x.nm.toLowerCase())))}</div>` : '';
      const c = FR.code;
      if (!c) return `${head('host.h')}${p('host.p')}${msg || `<p class="ac-note" role="status">${esc(acT('wait'))}</p>`}<div class="stack">${msg ? (FR.note === 'fr.e.noname' ? `<button class="btn primary" data-act="ac.open">${esc(acT('title'))}</button>` : FR.note === 'e.lost' ? login : frBtn('primary', 'fr.code', FR.note === 'fr.e.old' ? frT('host.new') : acT('retry'))) : ''}${close}</div>${again}`;
      return `${head('host.h')}${p('host.p')}
        <div class="fr-code"><div class="fr-num"><span class="eyebrow">${esc(frT('host.c'))}</span><b class="num" role="img" aria-label="${esc(c.c.split('').join(' '))}">${frFmt(c.c)}</b><small id="frLeft" aria-live="off">${esc(frLeft())}</small></div><div class="fr-qr">${qrSvg((/*<native>*/APP_WEB || /*</native>*/location.href.split(/[?#]/)[0]) + '#m=' + c.c, frT('qr'))}</div></div>
        <p class="ac-note fr-wait" role="status"><i aria-hidden="true"></i>${esc(frT(FR.off ? 'host.off' : 'host.wait'))}</p>
        <p class="faint ac-small">${esc(frT('host.ios'))}</p>${again}
        <div class="stack">${frBtn('ghost', 'fr.code', frT('host.new'))}${close}</div>`;
    }
    case 'joinlogin': { const c = frLinkCode(); return `${head('join.h')}${p('join.login')}${c ? `<div class="fr-num solo"><span class="eyebrow">${esc(frT('host.c'))}</span><b class="num" role="img" aria-label="${esc(c.split('').join(' '))}">${frFmt(c)}</b></div>${/*<native>*/NV.on ? '' : /*</native>*/`<p class="muted">${esc(frT('join.app'))}</p>`}${frAppLink(c)}` : ''}<div class="stack">${login}${close}</div>`; }
    case 'join': return `${head('join.h')}${p('join.p')}<label class="eyebrow" for="frIn">${esc(frT('join.l'))}</label><input id="frIn" class="ac-code num" type="text" inputmode="numeric" autocomplete="off" maxlength="12" enterkeyhint="go" value="${esc(FR.host ? '' : FR.typed || '')}" ${FR.note ? 'aria-invalid="true" aria-describedby="frMsg"' : ''}>
      ${msg}<div class="stack">${frBtn('primary', 'fr.check', frT('join.go'))}${close}</div>`;
    case 'confirm': return `${head('ok.h', { name: FR.host })}${p('ok.p', { name: FR.host })}${msg}${frAppLink(FR.join)}<div class="stack">${frBtn('primary', 'fr.ok', frT('ok.go'))}${frBtn('ghost', 'closeSheet', acT('cancel'))}</div>`;
    case 'joined': return `${head('in.h')}${p('in.p', { name: FR.host })}<div class="stack"><button class="btn primary" data-act="closeSheet">${esc(frT('in.go'))}</button></div>`;
  }
  // Übersicht
  const L = frList(), y = frLoad().y.length, rest = FR.n - L.length;
  const row = (x, k) => `<div class="set-row ac-row"><span>${esc(x.n)}<small class="set-sub">${esc(frT(k, { time: frTime(x.t) }))}</small></span><button class="btn secondary small" data-act="fr.end" data-arg="${x.g}" aria-label="${esc(frT('end.aria', { name: x.n }))}">${esc(frT('end'))}</button></div>`;
  return `${head('list.h')}${msg}${y ? `<p class="ac-note" role="status">${esc(frT('wait'))}</p>` : ''}
    ${L.length ? `${L.some(o => o.X) ? `<p class="muted sheet-intro">${esc(frT('hint'))}</p>` : ''}<div class="fr-list">${L.map(frItem).join('')}</div>${rest > 0 ? `<p class="faint ac-small">${esc(frT('rest', { n: rest }))}</p>` : ''}` : y || FR.note ? '' : p(FR.at && !FR.run ? 'list.none' : 'list.load')}
    ${FR.in.length ? `<span class="eyebrow fr-sec">${esc(frT('in'))}</span>${FR.in.map(x => row(x, 'in.s')).join('')}` : ''}
    ${FR.out.length ? `<span class="eyebrow fr-sec">${esc(frT('out'))}</span>${FR.out.map(x => row(x, 'out.s')).join('')}` : ''}
    <div class="stack"><button class="btn secondary" data-act="fr.join">${esc(frT('join'))}</button><button class="btn secondary" data-act="fr.sync" ${FR.busy ? 'disabled' : ''}>${icon('refresh')}${esc(frT('look'))}</button>${close}</div>`;
}
const frSheet = () => $('#layer .fr-sheet');
function frShow(view, o = {}) {
  const i = $('#frIn'); if (i) FR.typed = i.value;
  const same = FR.view === view, had = frSheet();
  FR.view = view; FR.note = o.note || ''; FR.busy = !!o.busy;
  if (o.open && !had) openSheet(frHtml(), frT('eyebrow')).classList.add('fr-sheet');
  else if (had) sheetBody(frHtml());
  else return;
  const x = $('#frIn');
  if (x) x.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (!FR.busy) ACT['fr.check'](); } });
  if ((!same || o.note || !had) && !FR.busy) setTimeout(() => { const f = $('#layer .fr-sheet input') || $('#layer .fr-sheet .stack .btn'); if (f) f.focus({ preventScroll: true }); }, 60);
}
function frOpen(view) { if (!ACCT_ON || G) return; FR.busy = false; frShow(view, { open: true }); if (view === 'list') { frSync({ ask: true }).then(() => frRefresh()); frRefresh(); } }
/* Ansicht nach einem Abgleich auffrischen, ohne Eingaben zu stören */
function frRefresh(force) {
  if (frSheet() && FR.view === 'list') { const f = document.activeElement, a = f && f.dataset ? [f.dataset.act, f.dataset.arg] : null; sheetBody(frHtml()); if (a && a[0]) { const b = $$('#layer .fr-sheet [data-act]').find(e => e.dataset.act === a[0] && (e.dataset.arg || '') === (a[1] || '')); if (b) b.focus({ preventScroll: true }); } }
  if (route === 'home' && (force || !$('#layer .dlg')) && !G) { const v = $('#view'), e = $('#view .fr-slot'); if (e) { const h = frCard(); if (e.innerHTML !== h) { const y = v.scrollTop; e.innerHTML = h; v.scrollTop = y; } } }
}
const frLeftMs = () => FR.code ? Math.max(0, FR.code.x - Date.now()) : 0;
const frLeft = () => { const s = Math.ceil(frLeftMs() / 1000); return frT('host.left', { t: Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') }); };
/* Gastgeber: Code holen und warten. Nachfragen nur, solange das Blatt offen und sichtbar ist. */
async function frHost() {
  if (!ACCT_ON || G || !MPS) return;
  FR.code = null; FR.off = false;
  if (!acOn()) { frShow('hostlogin', { open: true }); return; }
  frShow('host', { open: true, busy: true });
  await frNewCode();
}
async function frNewCode() {
  clearTimeout(FR.poll); clearInterval(FR.tick);
  const tok = FR.turn = {};
  FR.code = null; FR.off = false; frShow('host', { busy: true });
  const r = await frCall('code');
  if (FR.turn !== tok || !frSheet() || FR.view !== 'host') { FR.busy = false; return; }
  if (!r.ok || !r.j.ok || !/^\d{8}$/.test(r.j.code) || !AC_UID.test(r.j.id)) { frShow('host', { note: r.ok && r.j.ok ? 'e.unknown' : frErr(r) }); return; }
  FR.code = { c: r.j.code, id: r.j.id, x: Date.now() + clamp(num(r.j.ttl, 600), 30, 900) * 1000 };
  frShow('host');
  FR.tick = setInterval(() => { const e = $('#frLeft'); if (!e || FR.turn !== tok) { clearInterval(FR.tick); return; } e.textContent = frLeft(); }, 1000);
  frPoll(tok);
}
function frPoll(tok) {
  FR.poll = setTimeout(async () => {
    const on = () => FR.turn === tok && frSheet() && FR.view === 'host' && FR.code;
    if (!on()) return;
    if (document.visibilityState === 'hidden') { frPoll(tok); return; }
    const r = await frCall('poll', { p_id: FR.code.id });
    if (!on()) return;
    if (r.ok && r.j.state === 'joined' && AC_UID.test(r.j.g) && AC_NAME.test(r.j.name)) {
      const off = num(r.j.now, Date.now()) - Date.now();
      frUpd(d => { d.g[r.j.g] = { n: r.j.name, t: num(r.j.until) - off, o: off }; });
      FR.turn = null; clearInterval(FR.tick);
      const ok = frAdd(r.j.g);
      closeLayer(); render(); if (ok) toast(esc(frT('added', { name: r.j.name })), null, 1600);
      return;
    }
    if ((r.ok && r.j.state === 'gone') || !frLeftMs() || r.gone || r.err === 'lost') { FR.code = null; clearInterval(FR.tick); frShow('host', { note: r.gone || r.err === 'lost' ? frErr(r) : 'fr.e.old' }); return; }
    const o = !r.ok; if (o !== FR.off) { FR.off = o; const e = $('.fr-wait'); if (e) e.innerHTML = `<i aria-hidden="true"></i>${esc(frT(o ? 'host.off' : 'host.wait'))}`; }
    frPoll(tok);
  }, window.__ocheFriendPoll || 2500);
}
/* Webseite hinter dem QR-Bild: Sprung in die App aus dem Store. Nur am Handy, nur wenn der Code aus dem Link kommt; ohne App geht es hier weiter. */
const frAppLink = c => /*<native>*/NV.on ? '' : /*</native>*/c && c === frLinkCode() && /Android|iPhone|iPad/.test(navigator.userAgent) ? `<a class="btn secondary fr-app" href="dartpath://m/${c}">${icon('share')}${esc(frT('app'))}</a><p class="faint ac-small">${esc(frT('app.s'))}</p>` : '';
/* Freund: Code eingeben oder aus dem Link */
function frJoinOpen(code) {
  if (!ACCT_ON || G) return;
  FR.typed = code ? frFmt(code) : ''; FR.host = '';
  if (!acOn()) { frShow('joinlogin', { open: true }); return; }
  frShow('join', { open: true });
  if (code) frCheck();
}
const frTyped = () => { const i = $('#frIn'); if (i) FR.typed = i.value; return (FR.typed || '').replace(/[^0-9]/g, ''); };
async function frCheck() {
  const c = frTyped();
  if (FR.busy) return;
  if (!/^\d{8}$/.test(c)) { frShow('join', { note: 'fr.e.fmt' }); return; }
  frShow('join', { busy: true });
  const r = await frCall('check', { p_code: c });
  if (!frSheet() || FR.view !== 'join') { FR.busy = false; return; }
  if (!r.ok || !r.j.ok || !AC_NAME.test(r.j.host)) { if (r.ok) frDropCode(); frShow('join', { note: r.ok && r.j.ok ? 'e.unknown' : frErr(r) }); return; }
  FR.host = r.j.host; FR.join = c;
  frShow('confirm');
}
async function frJoin() {
  if (FR.busy || !FR.join) return;
  frShow('confirm', { busy: true });
  const r = await frCall('join', { p_code: FR.join });
  if (r.ok) frDropCode();
  if (!r.ok || !r.j.ok) { FR.busy = false; if (frSheet()) { if (r.ok) FR.host = ''; frShow(r.ok ? 'join' : 'confirm', { note: frErr(r) }); } return; }
  const off = num(r.j.now, Date.now()) - Date.now();
  if (AC_UID.test(r.j.g) && AC_NAME.test(r.j.host)) FR.in = FR.in.filter(x => x.n !== r.j.host).concat({ g: r.j.g, n: r.j.host, t: num(r.j.until) - off });
  FR.join = ''; FR.typed = ''; FR.busy = false;
  if (frSheet()) frShow('joined');
}
const FR_ACT = {
  'fr.host': () => frHost(),
  'fr.code': () => frNewCode(),
  'fr.add': g => { const s = !!frSheet(); if (frAdd(g)) { if (s) closeLayer(); render(); } },
  'fr.join': () => frJoinOpen(''),
  'fr.check': () => frCheck(),
  'fr.ok': () => frJoin(),
  'fr.open': () => frOpen('list'),
  'fr.sync': () => { frSync({ ask: true }).then(() => frRefresh()); },
  'fr.yes': id => frAccept(id),
  'fr.no': id => frDecline(id),
  'fr.end': g => frEnd(g)
};
/*</pwa>*/

/* =========================================================
   KONSTANTEN
   ========================================================= */
const STORE_KEY = 'oche.v1';
const GAME_KEY = 'oche.v1.game';
/* Phase C: Schlüssel des aktiven Profils (C3). Hauptprofil = STORE_KEY, weitere Profile = STORE_KEY + '.p.' + id */
let PKEY = STORE_KEY;
const NEWS_VER = 12;   // „Was ist neu“: Version der zuletzt gezeigten Neuigkeiten (3 = Phase C, 4 = D, 5 = E, 6 = F, 7 = G, 8 = Konto/Phase H nur PWA, 9 = Phase I, 10 = Phase J, 11 = Phase K, 12 = neuer Name). Fest, unabhängig von der Konfiguration
const BOGEYS = [159, 162, 163, 165, 166, 168, 169];
const IMPOSSIBLE_VISITS = [163, 166, 169, 172, 173, 175, 176, 178, 179];
const SUM_CHIPS = [26, 40, 41, 45, 60, 81, 85, 100, 140, 180];   // 2 Reihen à 5
const NUM_ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
const ALL_DOUBLES = Array.from({ length: 20 }, (_, i) => 'D' + (i + 1)).concat(['BULL']);
const KEEP_SESSIONS = 60;
const BOT_MIN_AVG = 20, BOT_MAX_AVG = 110;          // Rohdaten nur für die letzten ~60 Sessions
const MAX_DOC_BYTES = 400 * 1024;  // Zielgröße Cloud-Dokument
const CHAPTERS = [
  { get name() { return t('chap.1'); }, get sub() { return t('chap.1.s'); } },
  { get name() { return t('chap.2'); }, get sub() { return t('chap.2.s'); } },
  { get name() { return t('chap.3'); }, get sub() { return t('chap.3.s'); } },
  { get name() { return t('chap.4'); }, get sub() { return t('chap.4.s'); } },
  { get name() { return t('w.konst'); }, get sub() { return t('chap.5.s'); } },
  { get name() { return t('chap.6'); }, get sub() { return t('chap.6.s'); } }
];
/* Ziel-3-Dart-Schnitt je Level [≈] */
const LANGS = ['auto', 'de', 'en'];   // Einstellung „Sprache“; auto = Gerätesprache
const LEVEL_MAX = 3000;   // technische Obergrenze des Meister-Modus (ab Level 301)
const levelAvg = n => n <= 300 ? 26 + 47 * (n - 1) / 299 : Math.min(95, 73 + 0.1 * (n - 300));
const TYPE_NAMES = {
  get score_total() { return t('w.scoring'); }, get target_hits() { return t('type.prec'); }, get doubles_atc() { return t('st.atc'); }, get double_hits() { return t('w.dbl'); },
  get score_streak() { return t('type.streak'); }, get konstanz_count() { return t('w.konst'); }, get checkout() { return t('w.co'); }, get leg() { return t('w.leg'); }, get bobs27() { return t('st.bobs'); }, get boss() { return t('w.boss'); }
};
const TYPE_TIPS = {
  get score_total() { return t('tip.score_total'); },
  get target_hits() { return t('tip.target_hits'); },
  get doubles_atc() { return t('tip.doubles'); },
  get double_hits() { return t('tip.doubles'); },
  get score_streak() { return t('tip.score_streak'); },
  get konstanz_count() { return t('tip.konst'); },
  get checkout() { return t('tip.checkout'); },
  get leg() { return t('tip.leg'); },
  get bobs27() { return t('tip.bobs'); },
  get boss() { return t('tip.boss'); }
};
const FACT_N = 6;   // Texte: fact.1 … fact.6

/* =========================================================
   HELFER
   ========================================================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sum = a => a.reduce((x, y) => x + y, 0);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = (v, d = 1) => (v == null || !isFinite(v)) ? '–' : v.toLocaleString(LOCALE, { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtI = v => (v == null || !isFinite(v)) ? '–' : Math.round(v).toLocaleString(LOCALE);
const pct = (a, b) => b > 0 ? a / b * 100 : null;
const icon = (n, cls = '') => `<svg class="icon ${cls}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const starSvg = on => `<svg class="${on ? 'on' : ''}" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-star"/></svg>`;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
function dayKey(ts = Date.now()) {
  const d = new Date(ts);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function keyToDate(k) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); }
function addDays(k, n) { const d = keyToDate(k); d.setDate(d.getDate() + n); return dayKey(d.getTime()); }
const fmtDate = (ts) => new Date(ts).toLocaleDateString(LOCALE, { day: '2-digit', month: '2-digit', year: '2-digit' });
const fmtDayShort = (k) => { const d = keyToDate(k); if (LANG !== 'de') return d.toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' }); return d.getDate() + '.' + (d.getMonth() + 1) + '.'; };
const fmtMonth = (mk) => mk.slice(5, 7) + '/' + mk.slice(0, 4);
function vib(p) { try { if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return; navigator.vibrate?.(p); } catch (e) { /* ignorieren */ } }

/* Dart-Token: "T20","D16","S5","25","BULL","MISS" */
function segVal(t) {
  if (!t || t === 'MISS') return 0;
  if (t === '25') return 25;
  if (t === 'BULL') return 50;
  const m = t[0], n = +t.slice(1);
  return m === 'T' ? 3 * n : m === 'D' ? 2 * n : n;
}
const isDbl = t => t === 'BULL' || (!!t && t[0] === 'D');
const segNum = t => (t && /^[SDT]\d+$/.test(t)) ? +t.slice(1) : null;
/* Doppel-Ziel bei Rest r (für Doppel-Statistik) */
const dblTarget = r => r === 50 ? 'BULL' : (r >= 2 && r <= 40 && r % 2 === 0) ? 'D' + (r / 2) : null;
const coRoute = r => CHECKOUTS[r] ? CHECKOUTS[r].split(' ') : null;
function validToken(t) {
  if (t === '25' || t === 'BULL' || t === 'MISS') return true;
  const m = /^([SDT])(\d+)$/.exec(t || '');
  return !!m && +m[2] >= 1 && +m[2] <= 20;
}
function segHtml(t, cls = 'dart-slot') {
  if (!t) return `<div class="${cls} empty">–</div>`;
  if (t === 'MISS') return `<div class="${cls} m">${tx('w.miss')}</div>`;
  if (t === '25') return `<div class="${cls}">25</div>`;
  if (t === 'BULL') return `<div class="${cls} d"><span class="mult">D</span>Bull</div>`;
  const m = t[0], n = t.slice(1);
  if (m === 'S') return `<div class="${cls}">${n}</div>`;
  return `<div class="${cls} ${m.toLowerCase()}"><span class="mult">${m}</span>${n}</div>`;
}
/* Checkout-Hilfe: Hauptweg groß, darunter klein „oder: …“.
   Darts mit Index < sug.now sind in dieser Aufnahme werfbar („jetzt“), der Rest ist gedimmt („nächste Aufnahme“). */
function coHtml(sug) {
  if (!sug) return '<div class="co-chips"></div>';
  if (!sug.route) return `<div class="co-chips"><span class="note">${esc(sug.note)}</span></div>`;
  return `<div class="co-chips" role="group" aria-label="${esc(coAria(sug.route, sug.now))}">${routeChips(sug.route, sug.now, true)}</div>${sug.alt ? `<div class="co-alt" role="group" aria-label="${esc(t('co.or.short') + ' ' + coAria(sug.alt, sug.now))}"><span>${esc(t('co.or'))}</span>${routeChips(sug.alt, sug.now)}</div>` : ''}`;
}
const tokName = t => t === 'BULL' ? 'Bull' : t[0] === 'S' ? t.slice(1) : t;
function coAria(route, now = 3) {
  const r = route.map(tokName);
  return now < r.length ? t('co.aria.split', { route: r.join(' '), now: r.slice(0, now).join(' '), next: r.slice(now).join(' ') }) : t('co.aria', { route: r.join(' ') });
}
/* labels: „jetzt“/„nächste“ ausschreiben (nur in der großen Anzeige, nur wenn der Weg über die Aufnahme hinausgeht) */
function routeChips(route, now = 3, labels = false) {
  const split = now < route.length;
  return route.map((tk, i) => {
    const c = (tk === 'BULL' || tk[0] === 'D' ? 'd' : tk[0] === 'T' ? 't' : '') + (i >= now ? ' nx' : '');
    const pre = split && labels ? (i === 0 ? `<em class="co-l" aria-hidden="true">${esc(t('co.now'))}</em>` : i === now ? `<em class="co-l nx" aria-hidden="true">${esc(t('co.next'))}</em>` : '') : (split && i === now ? '<i class="co-sep" aria-hidden="true"></i>' : '');
    return `${pre}<span class="${c.trim()}">${esc(tokName(tk))}</span>`;
  }).join('');
}
/* Weg-Vorschlag für Rest r, k = in dieser Aufnahme noch übrige Darts (1–3).
   Immer der Profi-Weg (CHECKOUTS) für den aktuellen Rest – unabhängig von k. Es werden keine Wege aus k errechnet:
   k bestimmt nur, welche Darts „jetzt“ geworfen werden (now) und welche in die nächste Aufnahme fallen.
   Alternative aus CHECKOUTS_ALT (Tabelle „3“); ist der Profi-Weg jetzt checkbar, die Alternative aber nicht,
   nimmt sie die fertige 2-Dart-Tabelle (k = 2) oder entfällt (k = 1).
   Ohne Profi-Weg (Bogey, > 170) gibt es keinen Weg, nur einen kurzen Hinweis. */
function suggestion(r, k = 3) {
  k = clamp(Math.round(num(k, 3)), 1, 3);
  if (r <= 1) return { note: t('co.bust') };
  const route = coRoute(r);
  if (!route) {
    if (r > 170) return { note: r <= 230 ? t('co.over170') : t('co.over230') };
    if (BOGEYS.includes(r)) return { note: t('co.bogey', { r }) };
    return { note: t('co.setup') };
  }
  let alt = CHECKOUTS_ALT['3'][r] ? CHECKOUTS_ALT['3'][r].split(' ') : null;
  // „Bull vermeiden“: der Weg ohne Bull wird Hauptweg (auch wenn er in die nächste Aufnahme reicht)
  const bull = route.some(x => x === 'BULL' || x === '25');
  if (alt && bull && S.profile.settings.bullFinish === 'avoid') return { route: alt, alt: route, now: k };
  if (alt && route.length <= k && alt.length > k) alt = k === 2 && CHECKOUTS_ALT['2'][r] ? CHECKOUTS_ALT['2'][r].split(' ') : null;
  return { route, alt, now: k };
}

/* =========================================================
   ZUSTAND & PERSISTENZ
   ========================================================= */
function freshState() {
  return {
    v: 1, updatedAt: 0, resetAt: 0,   // resetAt: Zeitpunkt von Reset/Import – ältere Stände werden beim Zusammenführen verworfen
    profile: { name: '', xp: 0, settings: { dailyGoal: 150, defaultInput: 'visit', theme: 'system', checkoutHint: true, bullFinish: 'normal', wake: true,
      // Phase B: Doppel-Abfrage, Finish-Automatik, Ton & Caller, Darstellung
      dblMode: 'exact', askGuests: true, autoDart: true, caller: 'off', callerLang: 'auto', lang: 'auto', langTs: 0, callerVoice: '', moments: true, sfx: false, cb: false },
      placement: null, lastBackupAt: 0, backupN: 0, backupSnooze: 0, hintInstall: 0, hintAutoDart: 0,
      // Phase C: Onboarding (ob 0 = noch offen), Neuigkeiten, Ziel aus dem Onboarding, Spielstärke, Bot-Vorgabe, Coach-Hinweise im ersten Spiel,
      // Tagesplan (F05), eigenes Ziel (F14), zuletzt gezeigter Wochenreport (F06), letztes Match („Nochmal wie zuletzt“, UX-11)
      ob: 0, news: NEWS_VER, goal: '', lvl: '', botAvg: 0, coachTips: 0, plan: null, target: null, wk: '', lastMatch: null,
      lad: 0, ladTs: 0, ladU: null,   // Phase D: Bot-Leiter; ladTs = Zeitpunkt des letzten Aufstiegs, ladU = [Stufe, ladTs] eines zurückgenommenen Siegs
      reAt: 0,     // Phase E: Angebot zum Überspringen zuletzt weggetippt
      lastGame: null,   // Phase J: zuletzt gestartetes Spiel außer X01-Matches (die stehen in lastMatch; X01 hier nur allein); es gilt der Eintrag mit dem späteren ts, siehe lastPlay()
      tech: { hand: 'r', handTs: 0, done: {}, off: 0 } },   // Phase K: Technik-Schule (Wurfhand, erledigte Lektionen, Hinweis auf Start ausgeblendet), siehe school.js
    /*<pwa>*/...(typeof ACCT_ON !== 'undefined' && ACCT_ON ? { sv: 0 } : {}),   // Phase H2: Version des Konto-Stands, die hier schon enthalten ist (siehe account.js)
    /*</pwa>*/tipRef: {},    // F13: Bezugswert je Coach-Tipp {id: [ts, wert, erledigt]}
    levels: {}, sessions: [], agg: {}, records: {}, tipsShown: {}, lastTrain: {},
    undone: [],    // zurückgenommene Partien [[Session-ID, Stempel des Stands mit dieser Partie]] (Zusammenführen, letzte UNDONE_KEEP)
    days: {},      // schlanke Tageskarte {Tag: [Darts, Level]} für Tage, deren Aggregate auf Monate verdichtet sind (Streak, Kalender)
    sq: [],        // IDs der zuletzt verdichteten Sessions (für das Zusammenführen von Ständen, T10/T19)
    vsg: { bots: Object.create(null), guests: Object.create(null) },   // Phase G: Siegerbilanz der Trainingsspiele, { Name bzw. Bot-Ø: { m: { Modus: [Siege, Niederlagen, Unentschieden] }, ts } }
    vs: { bots: Object.create(null), guests: Object.create(null) }   // ohne Prototyp: Gastname „__proto__“/„toString“ ist nur ein Name
  };
}
/* Eingelesene Daten (localStorage, Cloud, Import) strikt typisieren:
   kaputte/alte/manipulierte Stände dürfen weder crashen noch HTML einschleusen. */
const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
const num = (v, d = 0) => (typeof v === 'number' && isFinite(v)) ? v : d;
const numN = v => (typeof v === 'number' && isFinite(v)) ? v : null;
const str = (v, max = 200) => typeof v === 'string' ? v.slice(0, max) : '';
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const AGG_RE = /^\d{4}-\d{2}(-\d{2})?(\|[a-z0-9]{1,12})?$/;   // Tag (alt ohne Modus, neu Tag|Modus) oder Monat (YYYY-MM|Modus, verdichtet)
const MODE_RE = /^[a-z0-9]{1,12}$/;
/* Spielernamen: einzeilig, ohne Steuerzeichen, max. 20 Zeichen */
const cleanName = v => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20).replace(/[\ud800-\udfff]/gu, '') : '';   // zuletzt: halbe Emojis vom Kürzen (kein gültiges JSON für Server)
const cnt = v => Math.max(0, Math.round(num(v)));
function cleanX(x) {
  if (!isObj(x)) return null;
  return { n: cnt(x.n), vs: num(x.vs), vn: cnt(x.vn), vmax: numN(x.vmax), vmin: numN(x.vmin), w: cnt(x.w), l: cnt(x.l) };
}
function cleanMp(a) {
  if (!Array.isArray(a)) return null;
  const out = [];
  for (const p of a.slice(0, 8)) {
    if (!isObj(p)) continue;
    const o = { nm: cleanName(p.nm) || 'Spieler', k: ['me', 'guest', 'bot', 'prof'].includes(p.k) ? p.k : 'guest', w: p.w ? 1 : 0, legs: cnt(p.legs), sets: cnt(p.sets) };
    for (const k of ['avg', 'f9', 'dq', 'ba']) { const v = numN(p[k]); if (v != null) o[k] = Math.max(0, v); }
    for (const k of ['h100', 'h140', 'h180', 'hf', 'da', 'dh', 'd']) o[k] = cnt(p[k]);
    if (Array.isArray(p.v)) o.v = p.v.slice(0, 400).map(x => clamp(Math.round(num(x)), -1, 180));
    out.push(o);
  }
  return out.length ? out : null;
}
const DBL_RE = /^(D([1-9]|1\d|20)|BULL)$/;
function cleanSm(x) {
  const o = emptySm();
  if (!isObj(x)) return o;
  for (const k in o) if (typeof o[k] === 'number') o[k] = Math.max(0, num(x[k]));
  if (Array.isArray(x.b)) for (let i = 0; i < 8; i++) o.b[i] = Math.max(0, num(x.b[i]));
  if (isObj(x.dbl)) for (const t in x.dbl) {
    const a = x.dbl[t];
    if (DBL_RE.test(t) && Array.isArray(a)) o.dbl[t] = [Math.max(0, num(a[0])), Math.max(0, num(a[1]))];
  }
  const q = cleanQ(x.q);
  if (q) o.q = q;
  return o;
}
/* Phase D: modusspezifische Zähler (additiv, z. B. Cricket-Marks, ATC-Treffer je Zahl) – nur Kleinbuchstaben-Schlüssel, Zahlen ≥ 0 */
const Q_RE = /^[a-z0-9_]{1,24}$/, Q_MAX = 400;
function cleanQ(x) {
  if (!isObj(x)) return null;
  const o = {};
  let n = 0;
  for (const k in x) {
    if (n >= Q_MAX) break;
    const v = x[k];
    if (Q_RE.test(k) && typeof v === 'number' && isFinite(v) && v > 0) { o[k] = Math.min(v, 1e9); n++; }
  }
  return n ? o : null;
}
function cleanSession(s) {
  if (!isObj(s) || !isFinite(s.ts) || typeof s.ts !== 'number') return null;
  const o = { id: str(s.id, 40) || uid(), ts: s.ts, mode: str(s.mode, 20), n: numN(s.n), t: str(s.t, 80), sm: cleanSm(s.sm), v: [] };
  if (Array.isArray(s.v)) for (const v of s.v) {
    if (!isObj(v)) continue;
    const x = { s: num(v.s), d: num(v.d, 3) };
    if (numN(v.r) != null) x.r = v.r;
    if (v.b) x.b = 1;
    if (Array.isArray(v.g)) x.g = v.g.filter(t => typeof t === 'string' && validToken(t)).slice(0, 3);
    o.v.push(x);
  }
  const r = isObj(s.res) ? s.res : {};
  o.res = { value: numN(r.value), stars: numN(r.stars), passed: r.passed == null ? null : !!r.passed, label: str(r.label, 60), ab: r.ab ? 1 : 0 };
  if (s.tg != null) o.tg = str(s.tg, 4);
  if (s.lt != null) o.lt = str(s.lt, 20);
  const mp = cleanMp(s.mp);
  if (mp) o.mp = mp;
  if (numN(s.bk) != null) o.bk = clamp(Math.round(s.bk), BOT_MIN_AVG, BOT_MAX_AVG);
  if (s.mf != null) o.mf = str(s.mf, 40);
  const pg = cleanPg(s.pg);
  if (pg) o.pg = pg;
  return o;
}
/* Phase D: Ergebnis eines Party-/Trainingsspiels (Variante, Platzierung aller Spieler) */
function cleanPg(x) {
  if (!isObj(x) || !Array.isArray(x.pl)) return null;
  const pl = [];
  for (const p of x.pl.slice(0, 8)) {
    if (!isObj(p)) continue;
    const o = { nm: cleanName(p.nm) || 'Spieler', k: ['me', 'guest', 'bot', 'prof'].includes(p.k) ? p.k : 'guest', w: p.w ? 1 : 0 };
    if (numN(p.v) != null) o.v = Math.round(p.v * 100) / 100;
    if (typeof p.l === 'string') o.l = str(p.l, 40);
    if (numN(p.d) != null) o.d = cnt(p.d);
    pl.push(o);
  }
  if (!pl.length) return null;
  return { v: str(x.v, 40), pl, dr: x.dr ? 1 : 0 };
}
/* Phase C: Tagesplan (F05), eigenes Ziel (F14), letztes Match (UX-11) streng prüfen */
const PLAN_MODES = ['warmup', 'drill', 'score100', 'random', 'x01', 'level', 'atc', 'bobs', 'ladder'];
function cleanPlan(x) {
  if (!isObj(x) || typeof x.day !== 'string' || !DAY_RE.test(x.day) || !Array.isArray(x.b)) return null;
  const b = [];
  for (const it of x.b.slice(0, 5)) {
    if (!isObj(it) || !PLAN_MODES.includes(it.m)) continue;
    const o = { m: it.m, min: clamp(Math.round(num(it.min, 5)), 1, 60) };
    if (ALL_DOUBLES.includes(it.t)) o.t = it.t;
    if (it.tg === '19' || it.tg === '20') o.tg = it.tg;
    if (numN(it.n) != null) o.n = clamp(Math.round(it.n), 1, 100);
    if (Array.isArray(it.r) && it.r.length === 2 && it.r.every(v => Number.isInteger(v) && v >= 2 && v <= 170) && it.r[0] <= it.r[1]) o.r = it.r.slice();
    if (typeof it.why === 'string') o.why = str(it.why, 30);
    b.push(o);
  }
  return b.length ? { day: x.day, len: [10, 20, 40].includes(x.len) ? x.len : 20, ts: num(x.ts), b } : null;
}
function cleanTarget(x) {
  if (!isObj(x) || !['avg', 'co', 'dbl', 'lvl'].includes(x.k) || numN(x.v) == null) return null;
  const lim = { avg: [10, 120], co: [1, 100], dbl: [1, 100], lvl: [2, LEVEL_MAX] }[x.k];
  return { k: x.k, v: clamp(x.k === 'lvl' ? Math.round(x.v) : Math.round(x.v * 10) / 10, lim[0], lim[1]), by: typeof x.by === 'string' && DAY_RE.test(x.by) ? x.by : '',
    ts: num(x.ts), base: numN(x.base) };
}
function cleanLastMatch(x) {
  const players = isObj(x) ? cleanLastPl(x.players, 2, 8) : null;
  if (!players) return null;
  return { vs: x.vs === 'bot' ? 'bot' : 'mp', players, start: [301, 501, 701].includes(x.start) ? x.start : 501, dOut: x.dOut === 'off' ? 'off' : 'on', dIn: x.dIn === 'on' ? 'on' : 'off',
    fmt: x.fmt === 'bo' ? 'bo' : 'ft', legs: clamp(Math.round(num(x.legs, 3)), 1, 7), sets: [0, 3, 5].includes(x.sets) ? x.sets : 0, startMode: ['rnd', 'fix', 'bull'].includes(x.startMode) ? x.startMode : 'rnd', ts: cleanTs(x.ts), ...(x.team && players.length === 4 ? { team: 1 } : {}) };
}
function cleanLastPl(list, min, max) {
  if (!Array.isArray(list) || list.length < min || list.length > max) return null;
  const players = [];
  for (const p of list) {
    if (!isObj(p) || !['me', 'guest', 'bot', 'prof'].includes(p.k)) return null;
    const o = { k: p.k, nm: cleanName(p.nm) || 'Spieler' };
    if (p.k === 'bot') { o.avg = clamp(num(p.avg, 60), BOT_MIN_AVG, BOT_MAX_AVG); o.dq = numN(p.dq) != null ? clamp(p.dq, 3, 60) : null; o.my = !!p.my; }
    if (p.k === 'prof') { if (typeof p.pid !== 'string' || !/^[a-z0-9]{4,12}$/.test(p.pid)) return null; o.pid = p.pid; }
    players.push(o);
  }
  return players;
}
const cleanTs = v => { const n = num(v); return n > 0 && n < 8e15 ? n : 0; };   // darüber ließe sich „später“ nicht mehr unterscheiden
/* Phase J: „Nochmal wie zuletzt“ für alle Spiele. m = Spiel (GM_LIST), players wie in lastMatch (allein: nur „me“), o = Regeln in der Form
   der Setup-Knöpfe (MPS.po). Passt etwas nicht, gilt der ganze Eintrag als leer – nie mit stillschweigend geänderten Regeln starten. */
const LAST_OPTS = {
  x01: { start: [301, 501] }, botlad: { i: [0, 1, 2, 3, 4, 5] },
  cricket: { v: ['std', 'ct'], rounds: [0, 15, 20, 25] }, clock: { v: ['any', 'single', 'double', 'triple'], order: ['up', 'down', 'rnd'], bull: ['on', 'off'], skip: ['off', 'on'] },
  halveit: {}, shanghai: { rounds: [7, 10, 20] }, killer: { lives: [3, 5] }, konter: { fmt: ['rounds', 'ft'], n: [3, 5, 7, 10, 15], maxD: [6, 9, 12] },
  droute: { tpl: ['std', 'd18', 'd12', 'own'], rounds: [5, 10, 20] }, bobs: {}, drill: { target: ALL_DOUBLES, darts: [15, 30, 60] }, atc: {}, ladder: {},
  random: { range: ['2-40', '41-80', '61-100', '101-170'] }, score100: { target: [20, 19], visits: [10, 33] }
};
function cleanLastGame(x) {
  if (!isObj(x) || typeof x.m !== 'string' || !Object.prototype.hasOwnProperty.call(LAST_OPTS, x.m) || !cleanTs(x.ts)) return null;
  const m = x.m, one = m === 'x01' || m === 'botlad', d = LAST_OPTS[m], o = {}, X = isObj(x.o) ? x.o : {};
  const players = cleanLastPl(x.players, one || isVs(m) ? 1 : PM_MIN[m], one ? 1 : pmMax(m));
  if (!players || players.filter(p => p.k === 'me').length !== 1) return null;
  for (const k in d) { if (!d[k].includes(X[k])) return null; o[k] = X[k]; }
  if (m === 'konter' && !(o.fmt === 'ft' ? [3, 5, 7] : [5, 10, 15]).includes(o.n)) return null;
  if (m === 'droute' && o.tpl === 'own') {
    if (!Array.isArray(X.own) || !X.own.length || X.own.length > ROUTE_MAX || !X.own.every(t => ALL_DOUBLES.includes(t))) return null;
    o.own = X.own.slice();
  }
  return { m, vs: x.vs === 'bot' ? 'bot' : 'mp', players, o, startMode: ['rnd', 'fix', 'bull'].includes(x.startMode) ? x.startMode : 'rnd', ts: x.ts, ...(x.team && m === 'cricket' && players.length === 4 ? { team: 1 } : {}) };
}
/* Beim Zusammenführen gilt das später gestartete Spiel; fehlt es auf einer Seite (ältere App-Version), bleibt das der anderen */
const laterOf = (a, b) => !a ? b || null : !b ? a : b.ts > a.ts ? b : a;
/* Phase K: Fortschritt der Technik-Schule. done {Lektion: ±Zeit}: positiv = erledigt, negativ = wieder geöffnet. Unbekannte Lektionen einer neueren
   App-Version bleiben stehen, damit ein Abgleich mit diesem Gerät sie nicht löscht (höchstens 40, die jüngsten). */
function cleanTech(x) {
  const o = { hand: 'r', handTs: 0, done: {}, off: 0 };
  if (!isObj(x)) return o;
  if (x.hand === 'l') o.hand = 'l';
  o.handTs = cleanTs(x.handTs); o.off = cleanTs(x.off);
  if (isObj(x.done)) Object.keys(x.done).filter(k => /^[a-z0-9]{2,12}$/.test(k) && numN(x.done[k]) != null && cleanTs(Math.abs(Math.round(x.done[k]))) && Object.prototype.hasOwnProperty.call(x.done, k))
    .sort((a, b) => Math.abs(x.done[b]) - Math.abs(x.done[a]) || (a < b ? -1 : 1)).slice(0, 40).sort().forEach(k => { o.done[k] = Math.round(x.done[k]); });
  return o;
}
/* Vereinigen: je Lektion der spätere Eintrag, Wurfhand der letzten Wahl */
function mergeTech(a, b) {
  const h = b.handTs > a.handTs ? b : a, done = { ...a.done };
  for (const k in b.done) if (!Object.prototype.hasOwnProperty.call(done, k) || Math.abs(b.done[k]) > Math.abs(done[k])) done[k] = b.done[k];
  return cleanTech({ hand: h.hand, handTs: h.handTs, done, off: Math.max(a.off, b.off) });
}
/* Gäste-Bilanz begrenzen: die 40 zuletzt gespielten */
function vsgTrim(g) { const k = Object.keys(g); if (k.length > 40) k.sort((a, b) => g[a].ts - g[b].ts).slice(0, k.length - 40).forEach(n => delete g[n]); }
function migrate(d) {
  const f = freshState();
  if (!isObj(d)) return f;
  const p = isObj(d.profile) ? d.profile : {}, ps = isObj(p.settings) ? p.settings : {};
  const out = f;
  out.updatedAt = num(d.updatedAt);
  out.profile.name = str(p.name, 30);
  out.profile.xp = Math.max(0, num(p.xp));
  const set = out.profile.settings;
  if ([100, 150, 250].includes(ps.dailyGoal)) set.dailyGoal = ps.dailyGoal;
  if (ps.defaultInput === 'visit' || ps.defaultInput === 'dart') set.defaultInput = ps.defaultInput;
  if (['system', 'light', 'dark'].includes(ps.theme)) set.theme = ps.theme;
  if (typeof ps.checkoutHint === 'boolean') set.checkoutHint = ps.checkoutHint;
  if (typeof ps.wake === 'boolean') set.wake = ps.wake;
  if (['exact', 'co', 'off'].includes(ps.dblMode)) set.dblMode = ps.dblMode;
  for (const k of ['askGuests', 'autoDart', 'moments', 'sfx', 'cb']) if (typeof ps[k] === 'boolean') set[k] = ps[k];
  if (['off', 'score', 'rest'].includes(ps.caller)) set.caller = ps.caller;
  if (LANGS.includes(ps.lang)) set.lang = ps.lang;
  set.langTs = Math.max(0, num(ps.langTs));
  // Vor Phase F war 'de' die Voreinstellung der Ansage: ohne lang-Feld gilt sie als „wie App“; Englisch war immer eine Wahl
  if (ps.callerLang === 'en' || (ps.callerLang === 'de' && LANGS.includes(ps.lang))) set.callerLang = ps.callerLang;
  set.callerVoice = str(ps.callerVoice, 200);
  out.profile.hintAutoDart = Math.max(0, num(p.hintAutoDart));
  out.profile.lastBackupAt = Math.max(0, num(p.lastBackupAt));
  out.profile.backupN = cnt(p.backupN);
  out.profile.backupSnooze = Math.max(0, num(p.backupSnooze));
  out.resetAt = Math.max(0, num(d.resetAt));
  /*<pwa>*/if ('sv' in out) out.sv = cnt(d.sv);/*</pwa>*/
  out.profile.hintInstall = Math.max(0, num(p.hintInstall));
  if (ps.bullFinish === 'normal' || ps.bullFinish === 'avoid') set.bullFinish = ps.bullFinish;
  // Phase C: fehlt ob, ist es ein bestehender Stand → kein Onboarding, aber einmal „Was ist neu“
  out.profile.ob = p.ob === 0 ? 0 : 1;
  out.profile.news = clamp(Math.round(num(p.news, 0)), 0, 999);
  if (['train', 'play', 'bot'].includes(p.goal)) out.profile.goal = p.goal;
  if (['beg', 'hob', 'liga', 'pro'].includes(p.lvl)) out.profile.lvl = p.lvl;
  if (numN(p.botAvg) != null && p.botAvg >= BOT_MIN_AVG && p.botAvg <= BOT_MAX_AVG) out.profile.botAvg = Math.round(p.botAvg);
  out.profile.coachTips = clamp(Math.round(num(p.coachTips)), 0, 2);
  out.profile.plan = cleanPlan(p.plan);
  out.profile.target = cleanTarget(p.target);
  if (typeof p.wk === 'string' && DAY_RE.test(p.wk)) out.profile.wk = p.wk;
  out.profile.lastMatch = cleanLastMatch(p.lastMatch);
  out.profile.lastGame = cleanLastGame(p.lastGame);
  out.profile.tech = cleanTech(p.tech);
  // Phase D: Bot-Leiter (Anzahl geschlagener Gegner 0–6)
  out.profile.lad = clamp(Math.round(num(p.lad)), 0, 6);
  out.profile.ladTs = Math.max(0, num(p.ladTs));
  if (Array.isArray(p.ladU) && numN(p.ladU[0]) != null && numN(p.ladU[1]) > 0) out.profile.ladU = [clamp(Math.round(p.ladU[0]), 1, 6), p.ladU[1]];
  out.profile.reAt = Math.max(0, num(p.reAt));
  if (isObj(d.tipRef)) for (const k in d.tipRef) {
    const a = d.tipRef[k];
    if (/^[a-z0-9_]{1,30}$/.test(k) && Array.isArray(a) && numN(a[0]) != null && numN(a[1]) != null) out.tipRef[k] = [a[0], a[1], a[2] ? 1 : 0];
  }
  const pl = p.placement;
  if (isObj(pl) && numN(pl.avg) != null) {
    out.profile.placement = { avg: pl.avg, d16: numN(pl.d16), start: clamp(Math.round(num(pl.start, 1)), 1, LEVEL_MAX), ts: num(pl.ts, Date.now()) };
    if (ALL_DOUBLES.includes(pl.dbl)) { out.profile.placement.dbl = pl.dbl; out.profile.placement.dq = numN(pl.dq); }   // Phase E4: Lieblingsdoppel
  }
  if (isObj(d.levels)) for (const k in d.levels) {
    const n = +k, L = d.levels[k];
    if (!Number.isInteger(n) || n < 1 || n > LEVEL_MAX || !isObj(L)) continue;
    const o = { stars: clamp(Math.round(num(L.stars)), 0, 3), best: numN(L.best), attempts: Math.max(0, Math.round(num(L.attempts))), fs: Math.max(0, Math.round(num(L.fs))) };
    if (L.passed) o.passed = true;
    if (L.skipped) o.skipped = true;
    if (numN(L.passedAt) != null) o.passedAt = L.passedAt;
    out.levels[n] = o;
  }
  if (Array.isArray(d.sessions)) out.sessions = d.sessions.map(cleanSession).filter(Boolean).sort((a, b) => a.ts - b.ts);
  if (isObj(d.agg)) for (const k in d.agg) if (AGG_RE.test(k)) {
    const a = sparseSm(cleanSm(d.agg[k])), x = cleanX(d.agg[k] && d.agg[k].x);
    if (x) a.x = x;
    out.agg[k] = a;
  }
  if (isObj(d.days)) for (const k in d.days) {
    const v = d.days[k];
    if (DAY_RE.test(k) && Array.isArray(v)) out.days[k] = [cnt(v[0]), cnt(v[1])];
  }
  if (Array.isArray(d.sq)) out.sq = d.sq.filter(x => typeof x === 'string' && x.length <= 40).slice(-SQ_KEEP);
  if (Array.isArray(d.undone)) out.undone = d.undone.filter(u => Array.isArray(u) && typeof u[0] === 'string' && u[0].length <= 40 && numN(u[1]) > 0).map(u => [u[0], u[1]]).slice(-UNDONE_KEEP);
  const vs = isObj(d.vs) ? d.vs : {};
  if (isObj(vs.bots)) for (const k in vs.bots) {
    const b = vs.bots[k];
    if (/^\d{2,3}$/.test(k) && isObj(b)) out.vs.bots[k] = { w: cnt(b.w), l: cnt(b.l) };
  }
  if (isObj(vs.guests)) {
    const names = Object.keys(vs.guests).slice(0, 40);
    for (const k of names) {
      const g = vs.guests[k], nm = cleanName(k);
      if (!nm || !isObj(g) || nm.toLowerCase() === 'du') continue;
      out.vs.guests[nm] = { n: cnt(g.n), w: cnt(g.w), p: cnt(g.p), d: cnt(g.d), hw: cnt(g.hw), hl: cnt(g.hl), ts: num(g.ts) };
    }
  }
  const vg = isObj(d.vsg) ? d.vsg : {};
  for (const side of ['guests', 'bots']) if (isObj(vg[side])) for (const k of Object.keys(vg[side])) {
    const x = vg[side][k], nm = side === 'bots' ? (/^\d{2,3}$/.test(k) ? k : '') : cleanName(k);
    if (!nm || !isObj(x) || !isObj(x.m)) continue;
    const m = {};
    for (const g of VS_MODES) { const a = x.m[g]; if (Array.isArray(a)) { const r = [0, 1, 2].map(i => cnt(a[i])); if (r[0] + r[1] + r[2]) m[g] = r; } }
    if (Object.keys(m).length) out.vsg[side][nm] = { m, ts: num(x.ts) };
  }
  vsgTrim(out.vsg.guests);
  if (isObj(d.records)) for (const k in d.records) {
    const r = d.records[k];
    if (/^\w{1,30}$/.test(k) && k !== '__proto__' && isObj(r) && numN(r.v) != null) out.records[k] = { v: r.v, ts: num(r.ts, Date.now()), prev: numN(r.prev) };
  }
  if (isObj(d.tipsShown)) for (const k in d.tipsShown) if (numN(d.tipsShown[k]) != null) out.tipsShown[k] = d.tipsShown[k];
  if (isObj(d.lastTrain)) for (const k in d.lastTrain) if (typeof d.lastTrain[k] === 'string') out.lastTrain[k] = d.lastTrain[k].slice(0, 40);
  return out;
}
let S = freshState();
let hadLocal = false;      // gab es beim Start einen lokalen Stand?
let dirty = false;         // hat der Nutzer seit dem Start etwas geändert?
const cloud = { doc: null, ready: false, state: 'pending', busy: false, retry: false }; // state: pending | synced | local | error
let pushTimer = null;
/* Speicher-Zustand (T6): ok | broken (Schreiben schlug fehl) | none (localStorage gar nicht nutzbar) */
let storeState = 'ok';
let otherTab = null;       // Stand aus einem anderen Tab, der während eines Spiels kam (T19)

function loadLocal() {
  try {
    const raw = localStorage.getItem(PKEY);
    if (raw) {
      let d;
      try { d = JSON.parse(raw); }
      catch (e) {
        // Unlesbarer Stand: Rohdaten aufheben, bevor der Startzustand ihn überschreibt
        try { localStorage.setItem(PKEY + '.corrupt', raw); } catch (e2) { /* egal */ }
        throw e;
      }
      S = migrate(d); compact(); hadLocal = true;
    }
  } catch (e) { /* localStorage nicht verfügbar oder defekt → Startzustand */ }
}
/* Probe-Write beim Start: ist der Speicher überhaupt beschreibbar? */
function probeStorage() {
  try { localStorage.setItem('oche.probe', '1'); localStorage.removeItem('oche.probe'); return true; } catch (e) { return false; }
}
function writeState() { localStorage.setItem(PKEY, JSON.stringify(S)); }
function saveLocal() {
  // Nie Startdaten schreiben, solange die Cloud noch nicht geantwortet hat
  if (!hadLocal && !dirty && cloud.state === 'pending') return;
  try { writeState(); hadLocal = true; if (storeState === 'broken') setStoreState('ok'); }
  catch (e) {
    /*<pwa>*/while (acFree()) { try { writeState(); hadLocal = true; if (storeState === 'broken') setStoreState('ok'); return; } catch (e1) { /* noch mehr freigeben */ } }/*</pwa>*/
    // Speicher voll o. ä.: einmal kräftig verdichten und erneut versuchen, sonst sichtbar warnen
    // (auf einer Kopie: klappt auch das nicht, bleiben alle Rohsessions im Speicher erhalten)
    try {
      const c = migrate(JSON.parse(JSON.stringify(S))); c.updatedAt = S.updatedAt;
      compact(c, { keep: 15 });
      localStorage.setItem(PKEY, JSON.stringify(c));
      S = c; hadLocal = true; if (storeState === 'broken') setStoreState('ok'); return;
    } catch (e2) { /* weiter unten */ }
    setStoreState('broken');
  }
}
function setStoreState(st) {
  if (storeState === st || (storeState === 'none' && st === 'broken')) return;   // „gar nicht nutzbar“ bleibt die genauere Meldung
  storeState = st;
  if (typeof storeBanner === 'function') storeBanner();
}
function commit() {
  S.updatedAt = Date.now();
  dirty = true;
  takeOtherTab();
  compact();
  saveLocal();
  schedulePush();
  /*<pwa>*/acTouch();/*</pwa>*/
}
/* Stand aus einem anderen Tab einmischen */
function takeOtherTab() {
  if (!otherTab) return;
  /*<pwa>*/const sv = Math.max(S.sv || 0, otherTab.sv || 0);/*</pwa>*/
  S = mergeStates(S, otherTab); otherTab = null;
  /*<pwa>*/if (ACCT_ON) S.sv = sv;/*</pwa>*/
  applyLang();
}
/* Stand ersetzt (Import, Rückgängig, Zurücksetzen, Korrektur): Er setzt auf dem zuletzt abgeglichenen Konto-Stand auf */
function keepSv(st, from) { /*<pwa>*/if (ACCT_ON) st.sv = from.sv || 0;/*</pwa>*/ return st; }
/* Zeitpunkt für Reset/Import; mit Konto immer später als der vorige, auch wenn die Uhr eines Geräts falsch geht */
const resetNow = prev => Math.max(Date.now(), /*<pwa>*/ACCT_ON ? (prev || 0) + 1 : /*</pwa>*/0);
/* Cloud-Sync nur für das Hauptprofil (C3) */
const cloudProfile = () => PKEY === STORE_KEY;
function schedulePush() {
  if (!cloud.ready || !cloudProfile()) return;
  clearTimeout(pushTimer);
  setSync('pending');
  pushTimer = setTimeout(pushCloud, 2000);
}
async function pushCloud() {
  if (!cloud.ready || !cloud.doc || !cloudProfile()) return;
  try {
    await cloud.doc.set({ v: 1, updatedAt: S.updatedAt, data: JSON.stringify(S) });
    setSync('synced');
  } catch (e) { setSync('error'); }
}
function setSync(st) {
  cloud.state = st;
  $$('[data-sync]').forEach(el => { el.outerHTML = syncBadge(); });
}
function syncBadge() {
  /*<pwa>*/{ const a = acBadge(); if (a) return a; }/*</pwa>*/
  const m = { synced: ['ok', t('sync.ok')], pending: ['pending', t('sync.pending')], local: ['', t('sync.local')], error: ['', t('sync.error')] }[cloud.state] || ['', t('sync.local')];
  return `<span class="sync ${m[0]}" data-sync><i></i>${m[1]}</span>`;
}
function withTimeout(p, ms) {
  return Promise.race([p, new Promise(res => setTimeout(() => res('__timeout__'), ms))]);
}
const hasCloud = () => !!(window.claude && typeof window.claude.use === 'function');
async function initCloud() {
  if (!hasCloud()) { setSync('local'); saveLocal(); return; }
  if (!cloudProfile()) { cloud.retry = true; setSync('local'); saveLocal(); return; }   // anderes Profil: erst beim Wechsel aufs Hauptprofil
  if (cloud.busy || cloud.ready) return;
  cloud.busy = true;
  const c = window.claude, pk0 = PKEY;
  try {
    const r = await withTimeout((async () => {
      const user = await c.use('user');
      const db = await c.use('db');
      if (!user || !db) return null;
      const id = await user.id();
      if (!id) return null;
      const doc = db.doc('data/users/' + id + '/oche/state');
      const snap = await doc.get();
      return { doc, snap };
    })(), 10000);
    // Zeitüberschreitung: lokal weiter, bei Rückkehr in die App bzw. wieder online erneut versuchen
    if (!r || r === '__timeout__') { cloud.retry = r === '__timeout__'; setSync('local'); saveLocal(); return; }
    // Während des Verbindens das Profil gewechselt: Cloud-Stand nie in ein anderes Profil mischen; beim Wechsel zurück erneut verbinden
    if (PKEY !== pk0 || !cloudProfile()) { cloud.retry = true; setSync('local'); return; }
    cloud.doc = r.doc; cloud.ready = true; cloud.retry = false;
    let remote = null;
    if (r.snap && r.snap.exists) {
      const d = r.snap.data();
      try { remote = d && typeof d.data === 'string' ? JSON.parse(d.data) : (d && d.profile ? d : null); } catch (e) { remote = null; }
      if (remote && (remote.updatedAt || 0) < (d.updatedAt || 0)) remote.updatedAt = d.updatedAt;
    }
    const rs = remote ? migrate(remote) : null;
    if (rs) compact(rs);
    if (rs && !hadLocal && !dirty) {
      // Neues Gerät / leerer lokaler Stand: Cloud übernehmen, nichts hochladen
      const pre = S; S = rs; hadLocal = true;
      if (pre.profile.settings.langTs > S.profile.settings.langTs) keepLang(S, pre);   // im Onboarding schon gewählt
      try { writeState(); } catch (e) { /* egal */ }
      setSync('synced');
      if (route === 'welcome' && S.profile.ob) route = 'home';   // Cloud-Stand vorhanden: kein Onboarding
      if (route !== 'game') { applyTheme(); render(); }
    } else if (rs) {
      // Beide Seiten haben Daten: zusammenführen statt ersetzen (T10). Hochladen nur, wenn lokal etwas Neues dazukam.
      const before = JSON.stringify(rs);
      const m = mergeStates(S, rs);
      const changedRemote = JSON.stringify({ ...m, updatedAt: rs.updatedAt }) !== before;
      const changedLocal = JSON.stringify(m) !== JSON.stringify(S);
      S = m;
      // Ergebnis offen: auch dessen Sicherung ergänzen, sonst verwirft „Letzte Eingabe korrigieren“ die Cloud-Daten
      if (route === 'result' && RES && RES.snapshot) RES.snapshot = JSON.stringify(mergeStates(migrate(JSON.parse(RES.snapshot)), rs));
      if (changedLocal) { try { writeState(); hadLocal = true; } catch (e) { /* egal */ } if (route === 'welcome' && S.profile.ob) route = 'home'; applyLang(); if (route !== 'game') render(); }
      if (changedRemote) { S.updatedAt = Math.max(S.updatedAt, Date.now()); setSync('pending'); await pushCloud(); }
      else setSync('synced');
    } else if (hadLocal || dirty) {
      setSync('pending');
      await pushCloud();
    } else {
      setSync('synced');
    }
  } catch (e) { setSync('local'); saveLocal(); }
  finally { cloud.busy = false; }
}
/* Nach einem Cloud-Timeout erneut verbinden, sobald die App wieder sichtbar bzw. online ist */
function retryCloud() { if (cloud.retry && !cloud.ready && !cloud.busy) initCloud(); }

/* =========================================================
   STÄNDE ZUSAMMENFÜHREN (Cloud-Sync T10, andere Tabs T19)
   Ergebnis = Vereinigung beider Stände; bei Konflikten gewinnt der bessere bzw. vollständigere Eintrag.
   ========================================================= */
const isMinRecord = k => k === 'fewest501' || k === 'atcDarts' || k.startsWith('clk_');
function mergeStates(A, B) {
  const [nw, od] = (B.updatedAt || 0) > (A.updatedAt || 0) ? [B, A] : [A, B];
  const o = migrate(JSON.parse(JSON.stringify(nw)));   // tiefe, validierte Kopie des neueren Stands
  // Zurückgenommene Partien („Letzte Eingabe korrigieren“): Ist eine Seite genau der Stand, aus dem die andere eine Partie zurückgenommen
  // hat, steckt alles Übrige schon in der anderen Seite → sie gilt allein (sonst kämen Partie, Sterne, XP und Rekorde zurück).
  const uAll = [...(A.undone || []), ...(B.undone || [])], from = (x, y) => (y.undone || []).some(u => u[1] === x.updatedAt) && !(x.undone || []).some(u => u[1] === y.updatedAt);
  for (const [x, y] of [[A, B], [B, A]]) if (from(x, y)) { const r = migrate(JSON.parse(JSON.stringify(y))); compact(r); return r; }
  // Wurde nach dem letzten Stand der anderen Seite zurückgesetzt/importiert, gilt nur der neuere Stand
  if ((nw.resetAt || 0) > (od.updatedAt || 0)) { compact(o); return o; }
  o.updatedAt = Math.max(A.updatedAt || 0, B.updatedAt || 0);
  o.profile.xp = Math.max(A.profile.xp || 0, B.profile.xp || 0);
  // Phase D: Bot-Leiter – höhere Stufe gewinnt, außer genau dieser Aufstieg wurde auf der anderen Seite zurückgenommen (gleicher Zeitstempel)
  const ladOf = (x, u) => { const p = x.profile; return u && p.ladTs && p.lad === u[0] && p.ladTs === u[1] ? { lad: p.lad - 1, ts: 0 } : { lad: p.lad || 0, ts: p.ladTs || 0 }; };
  const la = ladOf(A, B.profile.ladU), lb = ladOf(B, A.profile.ladU), lx = lb.lad > la.lad || (lb.lad === la.lad && lb.ts > la.ts) ? lb : la;
  o.profile.lad = lx.lad; o.profile.ladTs = lx.ts;
  const uA = A.profile.ladU, uB = B.profile.ladU, lu = !uA ? uB : !uB ? uA : uB[1] > uA[1] ? uB : uA;
  o.profile.ladU = lu ? lu.slice() : null;
  o.profile.reAt = Math.max(A.profile.reAt || 0, B.profile.reAt || 0);
  o.profile.lastBackupAt = Math.max(A.profile.lastBackupAt || 0, B.profile.lastBackupAt || 0);
  // Sprache: die zuletzt getroffene Wahl gilt (auch wenn der andere Stand insgesamt neuer ist)
  const sA = A.profile.settings, sB = B.profile.settings, sl = (sB.langTs || 0) > (sA.langTs || 0) ? sB : (sB.langTs || 0) < (sA.langTs || 0) ? sA : null;
  if (sl) { o.profile.settings.lang = sl.lang; o.profile.settings.langTs = sl.langTs; }
  // „Nochmal wie zuletzt“: das später gestartete Spiel
  for (const k of ['lastMatch', 'lastGame']) { const x = laterOf(o.profile[k], od.profile[k]); o.profile[k] = x ? JSON.parse(JSON.stringify(x)) : null; }
  o.profile.tech = mergeTech(cleanTech(o.profile.tech), cleanTech(od.profile.tech));
  // Einstufung: der neuere Test gilt
  if (od.profile.placement && (!o.profile.placement || od.profile.placement.ts > o.profile.placement.ts)) o.profile.placement = { ...od.profile.placement };
  // Phase C: Onboarding/Neuigkeiten gelten als erledigt, sobald eine Seite sie erledigt hat
  o.profile.ob = (A.profile.ob || B.profile.ob) ? 1 : 0;
  o.profile.news = Math.max(A.profile.news || 0, B.profile.news || 0);
  o.profile.coachTips = Math.max(A.profile.coachTips || 0, B.profile.coachTips || 0);
  for (const k in od.tipRef || {}) { const x = od.tipRef[k], y = o.tipRef[k]; if (!y || x[0] > y[0] || (x[0] === y[0] && x[2] && !y[2])) o.tipRef[k] = x.slice(); }
  // Level: bester Stand je Level
  for (const k in od.levels) {
    const x = od.levels[k], y = o.levels[k];
    if (!y) { o.levels[k] = { ...x }; continue; }
    const op = (+k >= 1 && +k <= LEVEL_MAX && lvl(+k).pass.op) || '>=';
    const r = { stars: Math.max(x.stars || 0, y.stars || 0), attempts: Math.max(x.attempts || 0, y.attempts || 0), fs: y.fs || 0,
      best: x.best == null ? y.best : y.best == null ? x.best : op === '<=' ? Math.min(x.best, y.best) : Math.max(x.best, y.best) };
    if (x.passed || y.passed) {
      r.passed = true;
      if ((!x.passed || x.skipped) && (!y.passed || y.skipped)) r.skipped = true;
      const pa = [x.passedAt, y.passedAt].filter(v => v != null);
      if (pa.length) r.passedAt = Math.min(...pa);
      r.fs = 0;
    }
    o.levels[k] = r;
  }
  // Rekorde: je Richtung der bessere Wert
  for (const k in od.records) {
    const x = od.records[k], y = o.records[k];
    if (!y || (isMinRecord(k) ? x.v < y.v : x.v > y.v)) o.records[k] = { ...x };
  }
  for (const k in od.tipsShown) o.tipsShown[k] = Math.max(o.tipsShown[k] || 0, od.tipsShown[k]);
  for (const k in od.lastTrain) if (!(k in o.lastTrain)) o.lastTrain[k] = od.lastTrain[k];
  for (const k in od.vs.bots) { const x = od.vs.bots[k], y = o.vs.bots[k]; o.vs.bots[k] = y ? { w: Math.max(x.w, y.w), l: Math.max(x.l, y.l) } : { ...x }; }
  for (const k in od.vs.guests) { const x = od.vs.guests[k], y = o.vs.guests[k]; if (!y || x.n > y.n) o.vs.guests[k] = { ...x }; }
  for (const side of ['guests', 'bots']) for (const k in od.vsg[side]) {
    const x = od.vsg[side][k], y = o.vsg[side][k];
    if (!y) { o.vsg[side][k] = JSON.parse(JSON.stringify(x)); continue; }
    y.ts = Math.max(y.ts, x.ts);
    for (const g in x.m) y.m[g] = y.m[g] ? y.m[g].map((v, i) => Math.max(v, x.m[g][i])) : x.m[g].slice();
  }
  vsgTrim(o.vsg.guests);
  // Sessions: Vereinigung nach id; was die andere Seite schon verdichtet hat, nicht noch einmal roh übernehmen
  const sqN = new Set(nw.sq || []), sqO = new Set(od.sq || []);
  const byId = new Map(), gone = new Set(uAll.map(u => u[0]));
  o.undone = uAll.filter((u, i) => uAll.findIndex(w => w[0] === u[0] && w[1] === u[1]) === i).sort((a, b) => a[1] - b[1]).slice(-UNDONE_KEEP);
  for (const s of o.sessions) if (!sqO.has(s.id)) byId.set(s.id, s);
  for (const s of od.sessions) if (!sqN.has(s.id) && !byId.has(s.id)) byId.set(s.id, JSON.parse(JSON.stringify(s)));
  o.sessions = Array.from(byId.values()).filter(s => !gone.has(s.id)).sort((a, b) => a.ts - b.ts);
  o.sq = Array.from(new Set([...(od.sq || []), ...(nw.sq || [])])).slice(-SQ_KEEP);
  // Aggregate: je Schlüssel der vollständigere Eintrag (mehr Sessions, dann mehr Darts)
  const aggN = e => ((e && e.x && e.x.n) || 0) * 1e7 + ((e && e.d) || 0);
  const monthFrom = {};
  for (const k in od.agg) {
    const x = od.agg[k], y = o.agg[k];
    if (!y || aggN(x) > aggN(y)) { o.agg[k] = JSON.parse(JSON.stringify(x)); if (isMonthKey(k)) monthFrom[k] = od; }
  }
  // Tage, die im gewählten Monatseintrag schon stecken, nicht zusätzlich als Tageseintrag zählen
  for (const k in o.agg) {
    if (!isMonthKey(k)) continue;
    const src = monthFrom[k] || nw, mode = aggMode(k), mon = k.slice(0, 7);
    for (const dk of Object.keys(o.agg)) {
      if (isMonthKey(dk) || dk.slice(0, 7) !== mon || aggMode(dk) !== mode) continue;
      if (src.days && src.days[dk.slice(0, 10)]) delete o.agg[dk];
    }
  }
  for (const k in od.days) { const x = od.days[k], y = o.days[k]; if (!y || x[0] > y[0]) o.days[k] = x.slice(); }
  // Steht ein Tag noch als Tageseintrag da, ist er nicht verdichtet → nicht zusätzlich in der Tageskarte führen
  for (const k in o.agg) if (!isMonthKey(k)) delete o.days[k.slice(0, 10)];
  compact(o);
  return o;
}

/* =========================================================
   SESSION-ZUSAMMENFASSUNG & AGGREGATE
   ========================================================= */
function emptySm() {
  return { xa: 0, xh: 0, ll: 0, d: 0, p: 0, pd: 0, f9p: 0, f9n: 0, sv: 0, lo: 0, n26: 0, b: [0, 0, 0, 0, 0, 0, 0, 0], h60: 0, h100: 0, h140: 0, h180: 0, hv: 0,
    coL: 0, coD: 0, coC: 0, coU: 0, legs: 0, legD: 0, hf: 0, bu: 0, near: 0, dbl: {}, lv: 0, avgS: 0, avgSd: 0 };
}
const BUCKETS = [[0, 25, '0–25'], [26, 40, '26–40'], [41, 59, '41–59'], [60, 80, '60–80'], [81, 99, '81–99'], [100, 139, '100–139'], [140, 179, '140–179'], [180, 180, '180']];
function summarize(log, extra = {}) {
  const sm = emptySm();
  sm.d = log.darts; sm.coL = log.coL; sm.coD = log.coD; sm.coC = log.coC; sm.coU = log.coU || 0;
  for (const v of log.sv) {
    sm.p += v.s; sm.pd += v.d;
    if (v.b) sm.bu++;
    if (v.r != null && v.r <= 40) sm.near++;
    if (v.s > sm.hv) sm.hv = v.s;
    if (v.s >= 60) sm.h60++;
    if (v.s >= 100) sm.h100++;
    if (v.s >= 140) sm.h140++;
    if (v.s === 180) sm.h180++;
    const pure = (v.r == null || v.r > 100) && v.d === 3 && !v.b;
    if (pure) {
      sm.sv++; sm.avgS += v.s; sm.avgSd += 3;
      if (v.s < 26) sm.lo++;
      if (v.s === 26) sm.n26++;
      const bi = BUCKETS.findIndex(b => v.s >= b[0] && v.s <= b[1]);
      if (bi >= 0) sm.b[bi]++;
    }
  }
  for (const L of log.legs) {
    if (L.checked) { sm.legs++; sm.legD += L.darts; } else sm.ll++;
    if (L.start === 501 && L.f9n >= 3) { sm.f9p += L.f9; sm.f9n++; }
  }
  for (const f of log.fin) if (f > sm.hf) sm.hf = f;
  for (const [t, h] of log.dbl) {
    if (!t) { sm.xa++; if (h) sm.xh++; continue; }   // Ziel-Doppel unbekannt: nur Quote, nicht Heatmap
    const a = sm.dbl[t] || (sm.dbl[t] = [0, 0]); a[0]++; if (h) a[1]++;
  }
  sm.lv = extra.lv || 0;
  return sm;
}
function mergeSm(a, b) {
  if (!b) return a;
  for (const k of ['xa', 'xh', 'll', 'd', 'p', 'pd', 'f9p', 'f9n', 'sv', 'lo', 'n26', 'h60', 'h100', 'h140', 'h180', 'coL', 'coD', 'coC', 'coU', 'legs', 'legD', 'bu', 'near', 'lv', 'avgS', 'avgSd']) a[k] = (a[k] || 0) + (b[k] || 0);
  a.hv = Math.max(a.hv || 0, b.hv || 0);
  a.hf = Math.max(a.hf || 0, b.hf || 0);
  for (let i = 0; i < 8; i++) a.b[i] = (a.b[i] || 0) + ((b.b && b.b[i]) || 0);
  for (const t in (b.dbl || {})) { const x = a.dbl[t] || (a.dbl[t] = [0, 0]); x[0] += b.dbl[t][0]; x[1] += b.dbl[t][1]; }
  if (b.q) { const q = a.q || (a.q = {}); for (const k in b.q) q[k] = (q[k] || 0) + b.q[k]; }
  return a;
}
/* Aggregat-Schlüssel: Tag „YYYY-MM-DD|modus“ (alt ohne Modus) oder Monat „YYYY-MM|modus“ (älter als ROLL_DAYS, verdichtet) */
const isMonthKey = k => k.length < 10 || k[7] === '|';
const aggMode = k => { const i = k.indexOf('|'); return i < 0 ? '' : k.slice(i + 1); };
const monthEnd = mk => { const [y, m] = mk.split('-').map(Number); return dayKey(new Date(y, m, 0).getTime()); };
/* Memo (T15): Tages- und Monatsübersicht nur neu rechnen, wenn sich der Stand geändert hat */
let memo = { key: null };
function memoKey() { return [S.updatedAt, S.sessions.length, S.sessions.length ? S.sessions[S.sessions.length - 1].id : '', Object.keys(S.agg).length, dayKey()].join('|'); }
function memoGet(name, fn) {
  const k = memoKey();
  if (memo.key !== k || memo.S !== S) memo = { key: k, S };
  if (!(name in memo)) memo[name] = fn();
  return memo[name];
}
/* Tagesübersicht: Tagesaggregate + aktuelle Sessions (Monatsaggregate siehe monthMap) */
function dayMap() {
  return memoGet('dm', () => {
    const m = {};
    for (const a in S.agg) { if (isMonthKey(a)) continue; const k = a.slice(0, 10); m[k] = mergeSm(m[k] || emptySm(), S.agg[a]); }
    for (const s of S.sessions) { const k = dayKey(s.ts); m[k] = mergeSm(m[k] || emptySm(), s.sm); }
    return m;
  });
}
/* Monatsübersicht der verdichteten Aggregate: { 'YYYY-MM': sm } */
function monthMap() {
  return memoGet('mm', () => {
    const m = {};
    for (const a in S.agg) { if (!isMonthKey(a)) continue; const k = a.slice(0, 7); m[k] = mergeSm(m[k] || emptySm(), S.agg[a]); }
    return m;
  });
}
function periodSm(fromKey, toKey) {
  const dm = dayMap(), mm = monthMap(), out = emptySm();
  for (const k in dm) if ((!fromKey || k >= fromKey) && (!toKey || k <= toKey)) mergeSm(out, dm[k]);
  // Monate zählen, wenn sie ganz im Zeitraum liegen (verdichtet wird erst nach ROLL_DAYS Tagen)
  for (const k in mm) if ((!fromKey || k + '-01' >= fromKey) && (!toKey || monthEnd(k) <= toKey)) mergeSm(out, mm[k]);
  return out;
}
const avgOf = sm => sm.pd > 0 ? sm.p / sm.pd * 3 : null;
const f9Of = sm => sm.f9n > 0 ? sm.f9p / sm.f9n / 3 : null;  // f9p = Punkte der ersten 9 Darts → /9*3
const coPct = sm => sm.coD >= 1 ? sm.coL / sm.coD * 100 : null;
/* Chancen-% (B2): genutzte Checkout-Chancen pro Aufnahme mit checkbarem Rest – auch ohne erfasste Doppel-Darts */
const chancePct = sm => sm.coC >= 1 ? ((sm.coL || 0) + (sm.coU || 0)) / sm.coC * 100 : null;
/* Doppelquote „Genau“? Sonst zeigt die Statistik statt der Checkout-Quote die Chancen-Quote (gekennzeichnet). */
const dblExact = () => (S.profile.settings.dblMode || 'exact') === 'exact';
/* Checkout-Kennzahl: bei Doppelquote „Genau“ Treffer pro Doppel-Dart, sonst gekennzeichnete Chancen-Quote */
const coStat = sm => dblExact() ? { l: t('w.co'), v: coPct(sm), ch: false } : { l: t('stat.chance.short') + '*', v: chancePct(sm), ch: true };
const chanceNote = () => dblExact() ? '' : `<p class="faint chance-note">* ${esc(t('stat.chance.note', { mode: t('set.dbl.' + S.profile.settings.dblMode) }))}</p>`;
function dblPct(sm) {
  let a = 0, h = 0;
  for (const t in sm.dbl) { a += sm.dbl[t][0]; h += sm.dbl[t][1]; }
  a += sm.xa || 0; h += sm.xh || 0;
  return a > 0 ? { p: h / a * 100, a, h } : null;
}
/* Ergebnis-Kennzahlen einer Session (für Modus-Statistik, auch nach dem Verdichten) */
function sessX(s) {
  const r = s.res || {}, v = r.ab ? null : numN(r.value);
  const won = s.mode === 'mp' || s.mode === 'bot' ? (r.ab ? null : !!r.passed) : r.passed;
  return { n: 1, vs: v ?? 0, vn: v != null ? 1 : 0, vmax: v, vmin: v, w: won === true ? 1 : 0, l: won === false ? 1 : 0 };
}
function mergeX(a, b) {
  if (!a) return b ? { ...b } : null;
  if (!b) return a;
  a.n += b.n; a.vs += b.vs; a.vn += b.vn; a.w += b.w; a.l += b.l;
  a.vmax = a.vmax == null ? b.vmax : b.vmax == null ? a.vmax : Math.max(a.vmax, b.vmax);
  a.vmin = a.vmin == null ? b.vmin : b.vmin == null ? a.vmin : Math.min(a.vmin, b.vmin);
  return a;
}
/* Nullfelder weglassen (T5): Aggregate werden sparse gespeichert; Leser mergen sie mit emptySm() (mergeSm verträgt fehlende Felder) */
function sparseSm(a) {
  const o = {};
  for (const k in a) {
    const v = a[k];
    if (k === 'b') { if (Array.isArray(v) && v.some(x => x)) o.b = v.slice(); }
    else if (k === 'dbl') { if (isObj(v) && Object.keys(v).length) o.dbl = JSON.parse(JSON.stringify(v)); }
    else if (k === 'q') { if (isObj(v) && Object.keys(v).length) o.q = { ...v }; }
    else if (k === 'x') { if (v) o.x = { ...v }; }
    else if (typeof v === 'number' && v !== 0) o[k] = v;
  }
  return o;
}
function mergeAgg(old, add, x) {
  const a = sparseSm(mergeSm(old ? mergeSm(emptySm(), old) : emptySm(), add));
  const nx = mergeX(old && old.x ? { ...old.x } : null, x || null);
  if (nx) a.x = nx;
  return a;
}
/* Rohdaten verdichten (T5):
   1) Rohsessions über KEEP_SESSIONS → Tagesaggregat „Tag|Modus“ (IDs merken für das Zusammenführen)
   2) Tagesaggregate älter als ROLL_DAYS → Monatsaggregat „YYYY-MM|Modus“; Darts/Level des Tages bleiben in st.days (Streak, Kalender)
   3) Nur im Cloud-Modus: Dokument auf MAX_DOC_BYTES begrenzen (lokal gilt nur die Anzahl der Sessions) */
const ROLL_DAYS = 90, SQ_KEEP = 300, UNDONE_KEEP = 20;
function compact(st = S, o = {}) {
  let keep = o.keep || KEEP_SESSIONS;
  const squash = () => {
    while (st.sessions.length > keep) {
      const s = st.sessions.shift();
      const k = dayKey(s.ts) + (MODE_RE.test(s.mode) ? '|' + s.mode : '');
      st.agg[k] = mergeAgg(st.agg[k], s.sm, sessX(s));
      st.sq.push(s.id);
    }
    if (st.sq.length > SQ_KEEP) st.sq.splice(0, st.sq.length - SQ_KEEP);
  };
  squash();
  const cut = addDays(dayKey(), -ROLL_DAYS);
  for (const k of Object.keys(st.agg)) {
    if (isMonthKey(k) || k.slice(0, 10) >= cut) continue;
    const day = k.slice(0, 10), mode = aggMode(k), mk = day.slice(0, 7) + (mode ? '|' + mode : ''), a = st.agg[k];
    const dv = st.days[day] || (st.days[day] = [0, 0]);
    dv[0] += cnt(a.d); dv[1] += cnt(a.lv);
    st.agg[mk] = mergeAgg(st.agg[mk], a, a.x);
    delete st.agg[k];
  }
  if (st === S && cloud.ready) {
    try {
      while (JSON.stringify(st).length > MAX_DOC_BYTES && keep > 10) { keep = Math.floor(keep * 0.7); squash(); }
    } catch (e) { /* egal */ }
  }
}

/* =========================================================
   TAGESZIEL, STREAK, XP
   ========================================================= */
const goalMet = sm => !!sm && ((sm.d || 0) >= S.profile.settings.dailyGoal || (sm.lv || 0) > 0);
/* Darts und Level pro Tag für Streak/Kalender: Tagesübersicht + verdichtete Tage (st.days) */
function streakDays() {
  return memoGet('sd', () => {
    const dm = dayMap(), out = {};
    for (const k in S.days) out[k] = { d: S.days[k][0], lv: S.days[k][1] };
    for (const k in dm) { const o = out[k] || (out[k] = { d: 0, lv: 0 }); o.d += dm[k].d || 0; o.lv += dm[k].lv || 0; }
    return out;
  });
}
function streakInfo() {
  return memoGet('si' + S.profile.settings.dailyGoal, () => {
    const dm = streakDays();
    const keys = Object.keys(dm).sort();
    const today = dayKey();
    if (!keys.length) return { cur: 0, best: 0, todayMet: false, jokers: 0 };
    let s = 0, used = 0, best = 0;
    for (let k = keys[0], guard = 0; k <= today && guard < 8000; k = addDays(k, 1), guard++) {
      if (goalMet(dm[k])) { s++; best = Math.max(best, s); }
      else if (k === today) { /* heute noch offen: Streak bricht erst um 23:59 */ }
      else if (Math.floor(s / 7) - used > 0) { used++; }   // Ruhetag-Joker
      else { s = 0; used = 0; }
    }
    return { cur: s, best, todayMet: goalMet(dm[today]), jokers: Math.max(0, Math.floor(s / 7) - used) };
  });
}
const rank = xp => Math.floor(Math.sqrt((xp || 0) / 100));
/* Benannte Ränge (UX-12): Start bei Rang 1 „Kneipe I“, Fortschritt bis zum nächsten Rang */
const RANKS = [0, 150, 400, 800, 1400, 2200, 3200, 4500, 6000, 8000, 10500, 13500, 17000, 21000, 26000];   // Namen: rank.1 … rank.15
function rankInfo(xp) {
  xp = Math.max(0, xp || 0);
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1]) i++;
  const nx = RANKS[i + 1] || null, from = RANKS[i];
  return { no: i + 1, name: t('rank.' + (i + 1)), next: nx ? t('rank.' + (i + 2)) : null, xp, have: xp - from, need: nx ? nx - from : 0, p: nx ? (xp - from) / (nx - from) : 1 };
}
function todaySm() { return dayMap()[dayKey()] || emptySm(); }
function lastActiveDays() {
  const dm = streakDays();
  const keys = Object.keys(dm).filter(k => (dm[k].d || 0) > 0).sort();
  if (!keys.length) return null;
  return Math.round((keyToDate(dayKey()) - keyToDate(keys[keys.length - 1])) / 864e5);
}

/* =========================================================
   LEVEL-FORTSCHRITT
   ========================================================= */
/* Level 1–300 aus der Tabelle, ab 301 Meister-Modus (Phase E3): aus kalibrierten Werten erzeugt; nach dem letzten kalibrierten
   Level (Ø 95 erreicht) wiederholen sich die Werte der letzten 60 Level mit weiterlaufender Nummer. */
const isMaster = n => n > LEVELS.length;
const masterCache = new Map();
function masterLevel(n) {
  if (masterCache.has(n)) return masterCache.get(n);
  const off = LEVELS.length, end = off + MASTER_K.length;
  let m = n;
  if (n > end) {
    m = end - 59 + (n - end - 1) % 60;
    if (n % 10 === 0) { const mile = end - end % 50; if (n % 50 === 0) m = mile; else if (m % 50 === 0) m -= 10; }
  }
  const L = stored(() => genLevel(n, MASTER_K[m - off - 1]));
  masterCache.set(n, L);
  return L;
}
const lvl = n => isMaster(n) ? masterLevel(n) : LEVELS[n - 1];
const lp = n => S.levels[n] || null;
const isPassed = n => !!(S.levels[n] && S.levels[n].passed);
function currentLevel() {
  for (let n = 1; n <= LEVEL_MAX; n++) if (!isPassed(n)) return n;
  return LEVEL_MAX;
}
const isUnlocked = n => n === 1 || isPassed(n - 1) || isPassed(n);
/* Sterne und Fortschritt des Pfads zählen Level 1–300; der Meister-Modus zählt getrennt */
function totalStars(m = false) { let s = 0; for (const k in S.levels) if (isMaster(+k) === m) s += S.levels[k].stars || 0; return s; }
function passedCount(m = false) { let s = 0; for (const k in S.levels) if (isMaster(+k) === m && S.levels[k].passed) s++; return s; }
function starsFor(pass, v) {
  if (v == null) return 0;
  let k = 0;
  for (const s of pass.stars) if (pass.op === '<=' ? v <= s : v >= s) k++;
  return k;
}
const chapterOf = n => Math.floor((n - 1) / 50);
const chapterInfo = c => CHAPTERS[c] || { name: t('master.name'), sub: t('master.sub') };

/* =========================================================
   KONSTANTEN
   ========================================================= */
const STORE_KEY = 'oche.v1';
const GAME_KEY = 'oche.v1.game';
const BOGEYS = [159, 162, 163, 165, 166, 168, 169];
const IMPOSSIBLE_VISITS = [163, 166, 169, 172, 173, 175, 176, 178, 179];
const SUM_CHIPS = [26, 40, 41, 45, 60, 81, 85, 100, 140, 180];   // 2 Reihen à 5
const SUM_CHIPS_X01 = [26, 41, 45, 60, 81, 85, 100, 140, 180];   // + Bust = 2 Reihen à 5
const HOT_CHIPS = [26, 45, 60];
const NUM_ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
const ALL_DOUBLES = Array.from({ length: 20 }, (_, i) => 'D' + (i + 1)).concat(['BULL']);
const KEEP_SESSIONS = 60;
const BOT_MIN_AVG = 20, BOT_MAX_AVG = 110;          // Rohdaten nur für die letzten ~60 Sessions
const MAX_DOC_BYTES = 400 * 1024;  // Zielgröße Cloud-Dokument
const CHAPTERS = [
  { name: 'Am Oche', sub: 'Grundlagen & die Zone um die 20' },
  { name: 'Triple-Jagd', sub: 'Gruppierung und erste Triples' },
  { name: 'Doppel-Druck', sub: 'Doppel treffen, wenn es zählt' },
  { name: 'Checkout-Schule', sub: 'Wege kennen und ausspielen' },
  { name: 'Konstanz', sub: 'Weniger Tiefschläge, stabiler Schnitt' },
  { name: 'Bühnenreif', sub: 'Legs wie im Ligaspiel' }
];
/* Ziel-3-Dart-Schnitt je Level [≈] */
const levelAvg = n => 26 + 47 * (n - 1) / 299;
const TYPE_NAMES = {
  score_total: 'Scoring', target_hits: 'Präzision', doubles_atc: 'Doppel-Runde', double_hits: 'Doppel',
  score_streak: 'Serie', konstanz_count: 'Konstanz', checkout: 'Checkout', leg: 'Leg', bobs27: "Bob's 27", boss: 'Boss'
};
const TYPE_TIPS = {
  score_total: 'Ziel nicht wechseln – Gruppierung zählt. Eine 26 (20-5-1) ist bis Ø 50 eine völlig normale Aufnahme.',
  target_hits: 'Gleicher Stand, gleicher Rhythmus. Korrigiere erst nach drei Darts, nicht nach jedem einzelnen.',
  doubles_atc: 'Bleib auf einem Doppel, statt nach jedem Fehlwurf zu wechseln – gleicher Rhythmus wie beim Scoring.',
  double_hits: 'Bleib auf einem Doppel, statt nach jedem Fehlwurf zu wechseln – gleicher Rhythmus wie beim Scoring.',
  score_streak: 'Konstanz schlägt Spitzen: lieber sicher ins dicke Feld der 20 als riskant aufs Triple.',
  konstanz_count: 'Weniger Tiefschläge statt mehr 100er. Eine ruhige Routine pro Aufnahme hilft am meisten.',
  checkout: 'Den Weg vorher im Kopf haben – der Vorschlag steht live über dem Rest. Nach einem Fehlwurf neu rechnen.',
  leg: 'Ab 170 Rest auf einen checkbaren Rest spielen und Bogeys (159, 162, 163, 165, 166, 168, 169) vermeiden.',
  bobs27: 'Bei niedrigem Score vorsichtig: ein Treffer pro Runde reicht zum Überleben.',
  boss: 'Alle Stufen am Stück. Zwischen den Stufen kurz durchatmen – die schwächste Stufe zählt für die Sterne.'
};
const FACTS = [
  'Ab Ø 50 landet die 60 öfter als die 26 – bis dahin ist die 26 normal. Bleib auf der 20 und arbeite an der Gruppierung.',
  'Die 20 ist schmal, daneben liegen 1 und 5. Wer viel nach links streut, sollte die 19 testen: Nachbarn 7 und 3 kosten weniger.',
  'Doppel sind für die meisten Amateure der größte Hebel. 10 Minuten Doppel am Tag bringen mehr als eine Stunde Scoring.',
  'Lass dir zwei Darts fürs Doppel: Bei 2 Darts Rest lieber 32 oder 40 stellen als direkt aufs Doppel zu gehen.',
  'Gleiche Routine bei jedem Wurf: Stand, Atmen, Zielen. Routine macht dich auch unter Druck konstant.',
  'Bogeys merken: 159, 162, 163, 165, 166, 168, 169 sind mit drei Darts nicht checkbar.'
];

/* =========================================================
   HELFER
   ========================================================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sum = a => a.reduce((x, y) => x + y, 0);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = (v, d = 1) => (v == null || !isFinite(v)) ? '–' : v.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtI = v => (v == null || !isFinite(v)) ? '–' : Math.round(v).toLocaleString('de-DE');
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
const fmtDate = (ts) => new Date(ts).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' });
const fmtDayShort = (k) => { const d = keyToDate(k); return d.getDate() + '.' + (d.getMonth() + 1) + '.'; };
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
  if (t === 'MISS') return `<div class="${cls} m">Miss</div>`;
  if (t === '25') return `<div class="${cls}">25</div>`;
  if (t === 'BULL') return `<div class="${cls} d"><span class="mult">D</span>Bull</div>`;
  const m = t[0], n = t.slice(1);
  if (m === 'S') return `<div class="${cls}">${n}</div>`;
  return `<div class="${cls} ${m.toLowerCase()}"><span class="mult">${m}</span>${n}</div>`;
}
/* Checkout-Hilfe: Hauptweg groß, darunter klein „oder: …“ */
function coHtml(sug) {
  if (!sug) return '<div class="co-chips"></div>';
  if (!sug.route) return `<div class="co-chips"><span class="note">${esc(sug.note)}</span></div>`;
  return `<div class="co-chips">${routeChips(sug.route)}</div>${sug.alt ? `<div class="co-alt"><span>oder:</span>${routeChips(sug.alt)}</div>` : ''}`;
}
function routeChips(route) {
  return route.map(t => {
    const c = t === 'BULL' || t[0] === 'D' ? 'd' : t[0] === 'T' ? 't' : '';
    const label = t === 'BULL' ? 'Bull' : t[0] === 'S' ? t.slice(1) : t;
    return `<span class="${c}">${esc(label)}</span>`;
  }).join('');
}
/* Weg-Vorschlag für Rest r mit k Darts übrig */
function suggestion(r, k = 3) {
  if (r <= 1) return { note: 'Überworfen' };
  const route = coRoute(r);
  if (route && route.length <= k) {
    const a = k >= 2 && CHECKOUTS_ALT[k >= 3 ? '3' : '2'][r];
    const alt = a ? a.split(' ') : null;
    const bull = route.some(t => t === 'BULL' || t === '25');
    if (alt && bull && S.profile.settings.bullFinish === 'avoid') return { route: alt, alt: route };
    return { route, alt };
  }
  if (r > 170) return { note: r <= 230 ? 'Kein Checkout – auf einen checkbaren Rest stellen' : 'Scoren – Ziel: unter 171 kommen' };
  if (BOGEYS.includes(r)) return { note: `${r} ist ein Bogey – mit der 19 auf einen checkbaren Rest stellen` };
  // zu wenige Darts: Setup-Vorschlag
  const goodLeaves = [40, 32, 36, 24, 16, 20, 50];
  if (k === 1) {
    for (const leave of goodLeaves) {
      const need = r - leave;
      if (need > 0 && need <= 60) { const s = singleFor(need); if (s) return { note: `Setup: ${s} → ${leave} stellen` }; }
    }
    // Fallback: ein Dart, der einen Rest mit max. 2-Dart-Checkout stehen lässt
    for (const s of SETUP_DARTS) {
      const left = r - segVal(s), rt = coRoute(left);
      if (left > 1 && rt && rt.length <= 2) return { note: `Setup: ${s === 'BULL' ? 'Bull' : s} → ${left} stellen` };
    }
  }
  if (k === 2 && route) {
    return { note: `Setup: ${route[0] === 'BULL' ? 'Bull' : route[0]} → Rest ${r - segVal(route[0])}` };
  }
  return { note: 'Auf einen checkbaren Rest stellen' };
}
const SETUP_DARTS = ['T20', 'T19', 'T18', 'T17', 'T16', 'T15'].concat(Array.from({ length: 20 }, (_, i) => 'S' + (20 - i)), ['25']);
function singleFor(v) {
  if (v <= 20) return 'S' + v;
  if (v <= 40 && v % 2 === 0) return 'D' + v / 2;
  if (v <= 60 && v % 3 === 0) return 'T' + v / 3;
  if (v === 25) return '25';
  if (v === 50) return 'Bull';
  return null;
}

/* =========================================================
   ZUSTAND & PERSISTENZ
   ========================================================= */
function freshState() {
  return {
    v: 1, updatedAt: 0,
    profile: { name: '', xp: 0, settings: { dailyGoal: 150, defaultInput: 'visit', theme: 'system', checkoutHint: true, bullFinish: 'normal' }, placement: null },
    levels: {}, sessions: [], agg: {}, records: {}, tipsShown: {}, lastTrain: {},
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
const AGG_RE = /^\d{4}-\d{2}-\d{2}(\|[a-z0-9]{1,12})?$/;   // alt: nur Tag · neu: Tag|Modus
const MODE_RE = /^[a-z0-9]{1,12}$/;
/* Spielernamen: einzeilig, ohne Steuerzeichen, max. 20 Zeichen */
const cleanName = v => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20) : '';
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
    const o = { nm: cleanName(p.nm) || 'Spieler', k: ['me', 'guest', 'bot'].includes(p.k) ? p.k : 'guest', w: p.w ? 1 : 0, legs: cnt(p.legs), sets: cnt(p.sets) };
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
  return o;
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
  return o;
}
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
  if (ps.bullFinish === 'normal' || ps.bullFinish === 'avoid') set.bullFinish = ps.bullFinish;
  const pl = p.placement;
  if (isObj(pl) && numN(pl.avg) != null) {
    out.profile.placement = { avg: pl.avg, d16: numN(pl.d16), start: clamp(Math.round(num(pl.start, 1)), 1, LEVELS.length), ts: num(pl.ts, Date.now()) };
  }
  if (isObj(d.levels)) for (const k in d.levels) {
    const n = +k, L = d.levels[k];
    if (!Number.isInteger(n) || n < 1 || n > LEVELS.length || !isObj(L)) continue;
    const o = { stars: clamp(Math.round(num(L.stars)), 0, 3), best: numN(L.best), attempts: Math.max(0, Math.round(num(L.attempts))), fs: Math.max(0, Math.round(num(L.fs))) };
    if (L.passed) o.passed = true;
    if (L.skipped) o.skipped = true;
    if (numN(L.passedAt) != null) o.passedAt = L.passedAt;
    out.levels[n] = o;
  }
  if (Array.isArray(d.sessions)) out.sessions = d.sessions.map(cleanSession).filter(Boolean).sort((a, b) => a.ts - b.ts);
  if (isObj(d.agg)) for (const k in d.agg) if (AGG_RE.test(k)) {
    const a = cleanSm(d.agg[k]), x = cleanX(d.agg[k] && d.agg[k].x);
    if (x) a.x = x;
    out.agg[k] = a;
  }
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
const cloud = { doc: null, ready: false, state: 'pending' }; // pending | synced | local | error
let pushTimer = null;

function loadLocal() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) { S = migrate(JSON.parse(raw)); hadLocal = true; }
  } catch (e) { /* localStorage nicht verfügbar */ }
}
function saveLocal() {
  // Nie Startdaten schreiben, solange die Cloud noch nicht geantwortet hat
  if (!hadLocal && !dirty && cloud.state === 'pending') return;
  try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); hadLocal = true; } catch (e) { /* voll / gesperrt */ }
}
function commit() {
  S.updatedAt = Date.now();
  dirty = true;
  compact();
  saveLocal();
  schedulePush();
}
function schedulePush() {
  if (!cloud.ready) return;
  clearTimeout(pushTimer);
  setSync('pending');
  pushTimer = setTimeout(pushCloud, 2000);
}
async function pushCloud() {
  if (!cloud.ready || !cloud.doc) return;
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
  const m = { synced: ['ok', 'Synchronisiert'], pending: ['pending', 'Wird synchronisiert …'], local: ['', 'Nur lokal'], error: ['', 'Nur lokal (Sync-Fehler)'] }[cloud.state] || ['', 'Nur lokal'];
  return `<span class="sync ${m[0]}" data-sync><i></i>${m[1]}</span>`;
}
function withTimeout(p, ms) {
  return Promise.race([p, new Promise(res => setTimeout(() => res('__timeout__'), ms))]);
}
async function initCloud() {
  const c = window.claude;
  if (!c || typeof c.use !== 'function') { setSync('local'); saveLocal(); return; }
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
    if (!r || r === '__timeout__') { setSync('local'); saveLocal(); return; }
    cloud.doc = r.doc; cloud.ready = true;
    let remote = null;
    if (r.snap && r.snap.exists) {
      const d = r.snap.data();
      try { remote = d && typeof d.data === 'string' ? JSON.parse(d.data) : (d && d.profile ? d : null); } catch (e) { remote = null; }
      if (remote && (remote.updatedAt || 0) < (d.updatedAt || 0)) remote.updatedAt = d.updatedAt;
    }
    if (remote && (remote.updatedAt || 0) > (S.updatedAt || 0)) {
      S = migrate(remote);
      hadLocal = true;
      try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) { /* egal */ }
      setSync('synced');
      if (route !== 'game') render();
    } else if (hadLocal || dirty) {
      setSync('pending');
      await pushCloud();
    } else {
      setSync('synced');
    }
  } catch (e) { setSync('local'); saveLocal(); }
}

/* =========================================================
   SESSION-ZUSAMMENFASSUNG & AGGREGATE
   ========================================================= */
function emptySm() {
  return { xa: 0, xh: 0, ll: 0, d: 0, p: 0, pd: 0, f9p: 0, f9n: 0, sv: 0, lo: 0, n26: 0, b: [0, 0, 0, 0, 0, 0, 0, 0], h60: 0, h100: 0, h140: 0, h180: 0, hv: 0,
    coL: 0, coD: 0, coC: 0, legs: 0, legD: 0, hf: 0, bu: 0, near: 0, dbl: {}, lv: 0, avgS: 0, avgSd: 0 };
}
const BUCKETS = [[0, 25, '0–25'], [26, 40, '26–40'], [41, 59, '41–59'], [60, 80, '60–80'], [81, 99, '81–99'], [100, 139, '100–139'], [140, 179, '140–179'], [180, 180, '180']];
function summarize(log, extra = {}) {
  const sm = emptySm();
  sm.d = log.darts; sm.coL = log.coL; sm.coD = log.coD; sm.coC = log.coC;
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
  for (const k of ['xa', 'xh', 'll', 'd', 'p', 'pd', 'f9p', 'f9n', 'sv', 'lo', 'n26', 'h60', 'h100', 'h140', 'h180', 'coL', 'coD', 'coC', 'legs', 'legD', 'bu', 'near', 'lv', 'avgS', 'avgSd']) a[k] = (a[k] || 0) + (b[k] || 0);
  a.hv = Math.max(a.hv || 0, b.hv || 0);
  a.hf = Math.max(a.hf || 0, b.hf || 0);
  for (let i = 0; i < 8; i++) a.b[i] = (a.b[i] || 0) + ((b.b && b.b[i]) || 0);
  for (const t in (b.dbl || {})) { const x = a.dbl[t] || (a.dbl[t] = [0, 0]); x[0] += b.dbl[t][0]; x[1] += b.dbl[t][1]; }
  return a;
}
/* Tagesübersicht: verdichtete Tage + aktuelle Sessions */
function dayMap() {
  const m = {};
  for (const a in S.agg) { const k = a.slice(0, 10); m[k] = mergeSm(m[k] || emptySm(), S.agg[a]); }
  for (const s of S.sessions) { const k = dayKey(s.ts); m[k] = mergeSm(m[k] || emptySm(), s.sm); }
  return m;
}
function periodSm(fromKey, toKey) {
  const dm = dayMap(), out = emptySm();
  for (const k in dm) if ((!fromKey || k >= fromKey) && (!toKey || k <= toKey)) mergeSm(out, dm[k]);
  return out;
}
const avgOf = sm => sm.pd > 0 ? sm.p / sm.pd * 3 : null;
const f9Of = sm => sm.f9n > 0 ? sm.f9p / sm.f9n / 3 : null;  // f9p = Punkte der ersten 9 Darts → /9*3
const coPct = sm => sm.coD >= 1 ? sm.coL / sm.coD * 100 : null;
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
/* Rohdaten verdichten: älteste Sessions → Tagesaggregate */
function compact() {
  let keep = KEEP_SESSIONS;
  const squash = () => {
    while (S.sessions.length > keep) {
      const s = S.sessions.shift();
      const k = dayKey(s.ts) + (MODE_RE.test(s.mode) ? '|' + s.mode : '');
      const old = S.agg[k];
      const a = mergeSm(old ? mergeSm(emptySm(), old) : emptySm(), s.sm);
      a.x = mergeX(old && old.x ? { ...old.x } : null, sessX(s));
      S.agg[k] = a;
    }
  };
  squash();
  try {
    while (JSON.stringify(S).length > MAX_DOC_BYTES && keep > 10) { keep = Math.floor(keep * 0.7); squash(); }
  } catch (e) { /* egal */ }
}

/* =========================================================
   TAGESZIEL, STREAK, XP
   ========================================================= */
const goalMet = sm => !!sm && ((sm.d || 0) >= S.profile.settings.dailyGoal || (sm.lv || 0) > 0);
function streakInfo() {
  const dm = dayMap();
  const keys = Object.keys(dm).sort();
  const today = dayKey();
  if (!keys.length) return { cur: 0, best: 0, todayMet: false, jokers: 0 };
  let s = 0, used = 0, best = 0;
  for (let k = keys[0], guard = 0; k <= today && guard < 5000; k = addDays(k, 1), guard++) {
    if (goalMet(dm[k])) { s++; best = Math.max(best, s); }
    else if (k === today) { /* heute noch offen: Streak bricht erst um 23:59 */ }
    else if (Math.floor(s / 7) - used > 0) { used++; }   // Ruhetag-Joker
    else { s = 0; used = 0; }
  }
  return { cur: s, best, todayMet: goalMet(dm[today]), jokers: Math.max(0, Math.floor(s / 7) - used) };
}
const rank = xp => Math.floor(Math.sqrt((xp || 0) / 100));
function todaySm() { return dayMap()[dayKey()] || emptySm(); }
function lastActiveDays() {
  const dm = dayMap();
  const keys = Object.keys(dm).filter(k => (dm[k].d || 0) > 0).sort();
  if (!keys.length) return null;
  return Math.round((keyToDate(dayKey()) - keyToDate(keys[keys.length - 1])) / 864e5);
}

/* =========================================================
   LEVEL-FORTSCHRITT
   ========================================================= */
const lvl = n => LEVELS[n - 1];
const lp = n => S.levels[n] || null;
const isPassed = n => !!(S.levels[n] && S.levels[n].passed);
function currentLevel() {
  for (let n = 1; n <= LEVELS.length; n++) if (!isPassed(n)) return n;
  return LEVELS.length;
}
const isUnlocked = n => n === 1 || isPassed(n - 1) || isPassed(n);
function totalStars() { let s = 0; for (const k in S.levels) s += S.levels[k].stars || 0; return s; }
function passedCount() { let s = 0; for (const k in S.levels) if (S.levels[k].passed) s++; return s; }
function starsFor(pass, v) {
  if (v == null) return 0;
  let k = 0;
  for (const s of pass.stars) if (pass.op === '<=' ? v <= s : v >= s) k++;
  return k;
}
const chapterOf = n => Math.floor((n - 1) / 50);

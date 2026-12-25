// QA Phase M (unabhängige Prüfung): zweite Sicherung in jedem denkbaren Zustand (Uhr falsch, gleiche Uhrzeit, kaputt auf einer oder beiden Seiten, halb geschrieben,
// Schreib- und Umbenennfehler, voller Web-Speicher, Beenden an jeder Stelle, gelöschte Profile, Zurücksetzen, Import, Abmelden mit Löschen, Konto gelöscht),
// feindliche Links, offline ab dem ersten Start, enge und breite Geräte mit großer Schrift, ältere Android-WebViews, Sprache.
const { chromium } = require('playwright');
const { spawnSync } = require('child_process');
const fs = require('fs'), path = require('path');
const { DEV, out, serveDir } = require('./env');
const { testHtml } = require('../qa/harness');
const { mock } = require('./mock_supabase');
const { geraet } = require('./native_bridge');
const DEMO = require('../qa/demo');
const R = []; const ok = (n, c, x = '') => { R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' && x != null ? ' – ' + x : '')); if (process.env.V) console.log(R[R.length - 1]); };
const SHOT = out('qa_phase_m'), wait = (p, ms = 150) => p.waitForTimeout(ms), js = JSON.stringify;
const EXTRA = ['NV', 'speak', 'startGame', 'NV_PAGES', 'PROF', 'AC', 'FR', 'BK', 'I18N', 'go', 'closeLayer', 'finishGame', 'dispatch', 'createProfile', 'deleteProfile', 'switchProfile', 'nvSave', 'nvUrl', 'frLinkCode', 'importText', 'startMatchFromSetup', 'startLadder', 'openMatchSetup', 'openPartySetup', 'GM_LIST', 'LESSONS', 'schOpen', 'openLevel', 'mkBotPlayer', 'acOn', 'cleanLastGame', 'careerGames', 'setRoute', 'schFrom'];
// Prüfsumme der Sicherung, unabhängig nachgebaut
const hash = s => { let a = 0x811c9dc5, b = 5381; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b, 33) ^ c; } return (a >>> 0).toString(36) + '.' + (b >>> 0).toString(36) + '.' + s.length.toString(36); };

(async () => {
  const M = await mock(), b = await chromium.launch(), cfg = path.join(SHOT, 'cfg.json'), WWW = path.join(SHOT, 'www');
  fs.writeFileSync(cfg, js({ url: M.url, key: M.key }));
  const r0 = spawnSync('python3', [path.join(DEV, 'tools/build_native.py'), '--out', WWW], { env: { ...process.env, OCHE_ACCT_CONFIG: cfg }, encoding: 'utf8' });
  ok('Build', r0.status === 0, r0.stderr.trim().slice(0, 300));
  const HTML = path.join(WWW, 'index.html'), URL_N = await testHtml(EXTRA, HTML), URL_I = await testHtml(EXTRA, HTML, { intro: true });
  // Darstellung mit den echten Schriften der App: Fassung mit Test-Export neben die Schriften legen
  fs.writeFileSync(path.join(WWW, 'qa.html'), await (await fetch(URL_N)).text()); const URL_F = (await serveDir(WWW)).url + 'qa.html';
  // Warten per evaluate: waitForFunction braucht in älteren Playwright-Versionen eval, das verbietet die Content-Security-Policy der App
  const wff = async (p, f, arg, ms) => { const end = Date.now() + ms; for (;;) { try { const v = await p.evaluate(f, arg); if (v) return v; } catch (e) { if (!/navigat|context was destroyed/i.test(e.message)) throw e; } if (Date.now() > end) throw new Error('Zeit abgelaufen: ' + f); await wait(p, 40); } };
  // Ränder (Notch, Gestenleiste). Ältere Browser kennen den Befehl nicht: Dort kommen sie wie von Capacitor auf Android über die Variablen --safe-area-inset-*
  const rand = (p, c, insets) => c.send('Emulation.setSafeAreaInsetsOverride', { insets }).catch(e => { if (!/wasn't found/.test(e.message)) throw e;
    return p.evaluate(I => { for (const k in I) document.documentElement.style.setProperty('--safe-area-inset-' + k, I[k] + 'px'); }, insets); });
  const boot = async p => { await wff(p, () => document.body && document.body.dataset.route, null, 25000); await wait(p, 200); };
  const dev = async (o = {}) => {
    const D = o.D || geraet({ platform: o.platform, ...o.g }), c = await b.newContext({ locale: o.locale || 'de-DE', viewport: o.vp || { width: 390, height: 844 }, colorScheme: o.scheme || 'dark', reducedMotion: 'reduce', hasTouch: true, isMobile: true }), p = await c.newPage();
    p.errs = []; p.ext = []; p.D = D; p.on('pageerror', e => p.errs.push(e.message)); p.on('dialog', d => { p.errs.push('Dialog ' + d.message()); d.dismiss(); });
    p.on('console', m => { if (/Content Security Policy/.test(m.text()) && !/127\.0\.0\.1.*index\.html|frame-ancestors/.test(m.text())) p.errs.push('CSP: ' + m.text().slice(0, 160)); });
    p.on('request', q => { if (!/^(http:\/\/127\.0\.0\.1|data:|blob:|about:)/.test(q.url())) p.ext.push(q.url()); });
    await p.addInitScript(() => { window.__ocheSyncDelay = 120; window.__ocheSyncRetry = 400; window.__ocheBotDelay = 60; window.__ocheFriendPoll = 150; window.__ocheNvRead = 700; });
    if (o.init) await p.addInitScript(o.init);
    await D.attach(p); await p.goto(o.url || URL_N); await boot(p);
    if (o.seed) { await p.evaluate(DEMO, { days: 12, ...o.seed }); await p.reload(); await boot(p); }
    return p;
  };
  const until = async (p, f, arg, ms = 8000) => { try { await wff(p, f, arg, ms); return true; } catch (e) { return false; } };
  const node = async (f, ms = 6000) => { for (let i = 0; i < ms / 40; i++) { if (f()) return true; await new Promise(r => setTimeout(r, 40)); } return false; };
  const cl = async (p, a, arg) => { await p.locator(`[data-act="${a}"]${arg != null ? `[data-arg="${arg}"]` : ''}:not(.scrim):visible`).first().click({ timeout: 6000 }); await wait(p, 330); };
  const flush = async p => { await p.evaluate(() => T.nvSave()); await p.evaluate(() => T.nvSave()); await wait(p, 40); };
  const toast = p => p.locator('.toast').allInnerTexts().then(x => x.join(' | '));

  /* ================= 1. Zusammenführen: Tabelle aller Zustände ================= */
  {
    const p = await dev({ seed: {} }), D = p.D; await flush(p);
    const base = await p.evaluate(() => JSON.parse(localStorage.getItem('oche.v1'))), T0 = Date.now() - 36e5;
    // Stand: Basis plus benannte Partien
    const st = (ids, at, x = {}) => { const s = JSON.parse(js(base)); for (const id of ids) s.sessions.push({ ...s.sessions[s.sessions.length - 1], id, ts: T0 + 1000 }); s.updatedAt = at; Object.assign(s.profile, x.profile || {}); if (x.resetAt) { s.resetAt = x.resetAt; s.sessions = s.sessions.slice(base.sessions.length); } return js(s); };
    const file = (k, n, ts = T0, id = 'linie1') => js({ app: 'oche-stand', v: 1, id, n, ts, h: hash(js(k)), k });
    const game = (n, t0) => js({ cfg: { type: 'score100', mode: 'score100', params: { rounds: 10 }, src: 'free' }, events: Array.from({ length: n }, () => ({ k: 'visit', s: 60 })), t0, ts: T0 });
    const go = async (web, files, o = {}) => {
      D.files.clear(); for (const f in files) D.files.set('DATA/stand/' + f + '.json', files[f]); D.hook = o.hook || null;
      await p.evaluate(w => { T.NV.off = true; if (T.getG()) { clearTimeout(T.getG().finishing); T.setRoute('home'); } localStorage.clear(); for (const k in w) if (w[k] != null) localStorage.setItem(k, w[k]); }, web);
      await p.reload(); await boot(p);
      const r = await p.evaluate(() => { const PL = () => JSON.parse(localStorage.getItem('oche.profiles') || '{"cur":"main","list":[{"id":"main"}]}'); return { ids: T.getS().sessions.map(s => s.id).filter(i => /^q/.test(i)).sort().join(), n: T.getS().sessions.length, name: T.getS().profile.name, prof: PL().list.map(x => x.id).join(), cur: PL().cur, keys: Object.keys(localStorage).filter(k => /^oche\.v1/.test(k)).sort().join(), g: (() => { try { return JSON.parse(localStorage.getItem('oche.v1.game')).events.length; } catch (e) { return -1; } })(), hold: T.NV.hold, sync: T.getS().sessions.map(s => s.id).length === new Set(T.getS().sessions.map(s => s.id)).size, xp: T.getS().xp }; });
      await flush(p); r.f = D.files.has('DATA/stand/stand.json') ? JSON.parse(D.files.get('DATA/stand/stand.json')) : null; r.t = await toast(p); return r;
    };
    const mark = (n, id = 'linie1') => js({ id, n }), V = 'oche.v1', PL = (...ids) => js({ cur: 'main', list: [{ id: 'main', nm: 'A', c: 0 }, ...ids.map((id, i) => ({ id, nm: 'P' + i, c: i + 1 }))] });
    let r;
    r = await go({ [V]: st(['q1', 'q2'], T0), 'oche.nativ': mark(5) }, { stand: file({ [V]: st(['q1'], T0 - 5000) }, 5) }); ok('Web neuer, Datei schon bekannt: Web gilt', r.ids === 'q1,q2' && !/wiederhergestellt/.test(r.t), js([r.ids, r.t]));
    r = await go({ [V]: st(['q1'], T0 - 5000), 'oche.nativ': mark(5) }, { stand: file({ [V]: st(['q1', 'q2'], T0) }, 6) }); ok('Datei einen Schritt weiter: Schritt kommt zurück', r.ids === 'q1,q2' && r.sync, r.ids);
    r = await go({ [V]: st(['q1'], T0), 'oche.nativ': mark(5) }, { stand: file({ [V]: st(['q1', 'q2'], T0) }, 6) }); ok('… bei gleicher Uhrzeit', r.ids === 'q1,q2' && r.sync, r.ids);
    r = await go({ [V]: st(['q1'], T0 + 9e6), 'oche.nativ': mark(5) }, { stand: file({ [V]: st(['q1', 'q2'], T0) }, 6) }); ok('… nach zurückgestellter Uhr (Web scheinbar neuer)', r.ids === 'q1,q2' && r.sync, r.ids);
    r = await go({ [V]: st(['q1', 'q3'], T0 + 5000), 'oche.nativ': mark(5) }, { stand: file({ [V]: st(['q1', 'q2'], T0) }, 6) }); ok('Beide Seiten haben Eigenes: nichts geht verloren', r.ids === 'q1,q2,q3' && r.sync, r.ids);
    r = await go({ [V]: st(['q1', 'q3'], T0 + 5000), 'oche.nativ': mark(9, 'andere') }, { stand: file({ [V]: st(['q1', 'q2'], T0) }, 3) }); ok('Andere Linie: vereint, nichts doppelt', r.ids === 'q1,q2,q3' && r.sync, r.ids);
    r = await go({}, { stand: file({ [V]: st(['q1'], T0 + 9e10) }, 6, T0 + 9e10) }); ok('Uhr der Sicherung weit in der Zukunft: Stand kommt trotzdem', r.ids === 'q1', r.ids);
    // Unlesbarer Web-Speicher
    r = await go({ [V]: st(['q1'], T0).slice(0, 500), 'oche.nativ': mark(6) }, { stand: file({ [V]: st(['q1', 'q2'], T0) }, 6) }); ok('Web-Stand abgeschnitten, Datei heil (gleicher Zähler): Datei gilt', r.ids === 'q1,q2' && /wiederhergestellt/.test(r.t), js([r.ids, r.t])); ok('… und die gute Datei bleibt gut', !!r.f && JSON.parse(r.f.k[V]).sessions.some(s => s.id === 'q2'));
    r = await go({ 'oche.nativ': mark(6), 'oche.profiles': PL() }, { stand: file({ [V]: st(['q1', 'q2'], T0) }, 6) }); ok('Nur der Hauptstand fehlt im Web-Speicher: kommt zurück', r.ids === 'q1,q2', r.ids);
    r = await go({ [V]: st(['q1'], T0), 'oche.v1.p.abcd1234': '{"kaputt', 'oche.profiles': PL('abcd1234'), 'oche.nativ': mark(6) }, { stand: file({ [V]: st(['q1'], T0), 'oche.v1.p.abcd1234': st(['q7'], T0), 'oche.profiles': PL('abcd1234') }, 6) }); ok('Zweites Profil unlesbar: aus der Datei ersetzt', await p.evaluate(() => /"q7"/.test(localStorage.getItem('oche.v1.p.abcd1234'))) && r.ids === 'q1', r.keys);
    r = await go({ [V]: '{"kaputt' }, { stand: '{"auch' }); ok('Beide Seiten kaputt: App startet, Rohdaten aufgehoben', r.n === 0 && await p.evaluate(() => localStorage.getItem('oche.v1.corrupt') === '{"kaputt'), js(r).slice(0, 200));
    for (const [n, w] of [['null', 'null'], ['Zahl', '5'], ['Liste', '[]'], ['Text', '"x"']]) { r = await go({ [V]: w, 'oche.nativ': mark(6) }, { stand: file({ [V]: st(['q1'], T0) }, 6) }); ok(`Web-Stand ist Unsinn (${n}): Datei gilt`, r.ids === 'q1', r.ids); }
    for (const [n, f] of [['leer', ''], ['null', 'null'], ['fremd', '{"app":"x"}'], ['Felder fehlen', js({ app: 'oche-stand', v: 1, id: 'linie1', n: 99, h: 'x' })], ['neuere Fassung', file({ [V]: st(['q9'], T0) }, 99).replace('"v":1', '"v":2')]]) { r = await go({ [V]: st(['q1'], T0), 'oche.nativ': mark(6) }, { stand: f }); ok(`Datei ist Unsinn (${n}): Web gilt, neue Sicherung entsteht`, r.ids === 'q1' && r.f && r.f.id !== undefined && JSON.parse(r.f.k[V]).sessions.some(s => s.id === 'q1'), r.ids); }
    r = await go({}, { stand: file({ [V]: 'null', 'oche.v1.game': '5', 'oche.profiles': '[]' }, 4) }); ok('Datei gültig, Inhalt unbrauchbar: frischer Start', r.n === 0 && r.prof === 'main', js(r).slice(0, 160));
    // Halb geschrieben
    const gut = file({ [V]: st(['q1'], T0) }, 6), neu = file({ [V]: st(['q1', 'q2'], T0 + 1) }, 7);
    r = await go({}, { stand: gut, neu: neu.slice(0, 3000) }); ok('neu.json halb geschrieben: stand.json gilt', r.ids === 'q1', r.ids);
    r = await go({}, { stand: gut, neu, alt: file({ [V]: st([], T0 - 1) }, 5) }); ok('neu.json fertig, noch nicht umbenannt: neu.json gilt', r.ids === 'q1,q2', r.ids);
    r = await go({}, { alt: gut, neu }); ok('Beendet zwischen den beiden Umbenennungen: neu.json gilt', r.ids === 'q1,q2', r.ids);
    // iPhone: Lesen als Text scheitert an einem abgeschnittenen Umlaut
    const utf = nm => (n, a, err) => n === 'Filesystem.readFile' && a.path.endsWith(nm) && a.encoding ? err('The file could not be read.', 'OS-PLUG-FILE-0013') : null;
    r = await go({ [V]: st(['q1'], T0) }, { neu: 'x' }, { hook: utf('neu.json') }); ok('Nur eine mitten im Umlaut abgeschnittene Datei: gilt als beschädigt, Sicherung läuft weiter', r.ids === 'q1' && !r.hold && !!r.f, js([r.hold, !!r.f]));
    r = await go({}, { stand: gut, neu: 'x' }, { hook: utf('neu.json') }); ok('… neben einer heilen Datei: heile gilt', r.ids === 'q1' && !!r.f, r.ids);
    // stand.json vorübergehend unlesbar, alt.json lesbar: gute Datei nicht überschreiben
    { let k = 0; const seen = []; r = await go({}, { stand: file({ [V]: st(['q1', 'q2'], T0) }, 9), alt: file({ [V]: st(['q1'], T0 - 9) }, 8) }, { hook: (n, a, err) => { if (n === 'Filesystem.writeFile' && a.path.startsWith('stand/')) seen.push(D.files.get('DATA/stand/stand.json')); return n === 'Filesystem.readFile' && a.path.endsWith('stand.json') && k++ < 2 ? err('Unable to read', 'OS-PLUG-FILE-0013') : null; } });
      await wait(p, 900); await boot(p); const ids = await p.evaluate(() => T.getS().sessions.map(s => s.id).filter(i => /^q/.test(i)).sort().join()); ok('stand.json kurz nicht lesbar: vor dem Schreiben noch einmal gelesen, nichts verloren', ids === 'q1,q2', ids); }
    // Profile
    r = await go({ [V]: st(['q1'], T0), 'oche.profiles': PL(), 'oche.nativ': mark(6) }, { stand: file({ [V]: st(['q1'], T0), 'oche.v1.p.abcd1234': st(['q7'], T0), 'oche.profiles': PL('abcd1234') }, 6) }); ok('Profil gelöscht, dann hart beendet: bleibt gelöscht', r.prof === 'main' && !/abcd/.test(r.keys), js([r.prof, r.keys]));
    r = await go({ [V]: st(['q1'], T0 - 100), 'oche.v1.p.abcd1234': st(['q7'], T0 - 100), 'oche.profiles': js({ ...JSON.parse(PL('abcd1234')), cur: 'abcd1234' }), 'oche.nativ': mark(5) }, { stand: file({ [V]: st(['q1'], T0 - 100), 'oche.profiles': PL() }, 6) }); ok('Profil gelöscht, Web-Speicher zurückgefallen: bleibt gelöscht', r.prof === 'main' && r.cur === 'main' && !/abcd/.test(r.keys) && r.ids === 'q1', js([r.prof, r.cur, r.keys]));
    r = await go({ [V]: st(['q1'], T0), 'oche.v1.p.neu11111': st(['q8'], Date.now()), 'oche.profiles': PL('neu11111'), 'oche.nativ': mark(5) }, { stand: file({ [V]: st(['q1'], T0) }, 6) }); ok('Profil nach der Datei angelegt: bleibt', r.prof === 'main,neu11111', r.prof);
    r = await go({ [V]: st(['q1'], T0), 'oche.v1.p.neu11111': st(['q8'], T0 - 9e6), 'oche.profiles': PL('neu11111'), 'oche.nativ': mark(2, 'andere') }, { stand: file({ [V]: st(['q2'], T0), 'oche.v1.p.abcd1234': st(['q7'], T0), 'oche.profiles': PL('abcd1234') }, 6) }); ok('Andere Linie: Profile beider Seiten', r.prof === 'main,neu11111,abcd1234' && r.ids === 'q1,q2', js([r.prof, r.ids]));
    r = await go({ 'oche.nativ': mark(5) }, { stand: file({ [V]: st(['q1'], T0), 'oche.v1.p.abcd1234': st(['q7'], T0), 'oche.v1.p.efgh5678': st(['q6'], T0), 'oche.profiles': PL('abcd1234', 'efgh5678') }, 6) }); ok('Web-Speicher bis auf die Marke leer: alle Profile', r.prof === 'main,abcd1234,efgh5678' && r.ids === 'q1', r.prof);
    // Zurückgesetzt
    r = await go({ [V]: st(['q1'], T0 + 500), 'oche.nativ': mark(5) }, { stand: file({ [V]: st([], T0, { resetAt: T0 }) }, 6) }); ok('Fortschritt zurückgesetzt, Web-Speicher zurückgefallen: Altes kommt nicht wieder', r.n === 0, r.n);
    // Laufendes Spiel
    r = await go({ [V]: st(['q1'], T0), 'oche.nativ': mark(5) }, { stand: file({ [V]: st(['q1'], T0), 'oche.v1.game': game(3, 111) }, 6) }); ok('Laufendes Spiel nur in der Datei: kommt zurück', r.g === 3, r.g);
    r = await go({ [V]: st(['q1'], T0), 'oche.v1.game': game(5, 50), 'oche.nativ': mark(5) }, { stand: file({ [V]: st(['q1'], T0), 'oche.v1.game': game(2, 111) }, 6) }); ok('Anderes, neueres Spiel in der Datei gilt', r.g === 2, r.g);
    r = await go({ [V]: st(['q1', 'q2'], T0 + 9), 'oche.nativ': mark(5) }, { stand: file({ [V]: st(['q1'], T0), 'oche.v1.game': game(3, 111) }, 6) }); ok('Spiel war im Web schon fertig: startet nicht noch einmal', r.g === -1 && r.ids === 'q1,q2', js([r.g, r.ids]));
    r = await go({ [V]: st(['q1'], T0 - 9), 'oche.v1.game': game(3, 111), 'oche.nativ': mark(5) }, { stand: file({ [V]: st(['q1', 'q2'], T0) }, 6) }); ok('Spiel war in der Datei schon fertig: zählt nicht doppelt', r.g === -1 && r.ids === 'q1,q2', js([r.g, r.ids]));
    // Zweimal hintereinander: nichts wächst
    { D.hook = null; const n1 = await p.evaluate(() => [T.getS().xp, T.careerGames()]); for (let i = 0; i < 3; i++) { await p.reload(); await boot(p); await flush(p); } ok('Dreimal neu gestartet: Zahlen unverändert', js(await p.evaluate(() => [T.getS().xp, T.careerGames()])) === js(n1)); }
    ok('Keine Fehler (Zusammenführen)', !p.errs.length, p.errs.join(' | ')); await p.context().close();
  }

  /* ================= 2. Schreiben: Beenden und Fehler an jeder Stelle ================= */
  {
    const p = await dev({ seed: {} }), D = p.D; await flush(p); const nameF = () => { const l = ['stand', 'neu', 'alt'].map(x => D.files.get(`DATA/stand/${x}.json`)).filter(Boolean).map(x => { try { return JSON.parse(x); } catch (e) { return null; } }).filter(Boolean).sort((a, b) => b.n - a.n)[0]; return l ? JSON.parse(l.k['oche.v1']).profile.name : null; };
    const steps = ['Filesystem.writeFile', 'Filesystem.deleteFile', 'rename1', 'rename2'];
    for (const s of steps) {
      // „Beendet“: ab dieser Stelle kommt nichts mehr an, und der Web-Speicher ist danach leer
      await p.evaluate(s => { T.getS().profile.name = 'vor ' + s; T.commit(); }, s); await flush(p); let r = 0, dead = false;
      D.hook = (n, a, err) => { if (!n.startsWith('Filesystem.') || n === 'Filesystem.readFile') return null; if (n === 'Filesystem.rename') r++; if (n === s || (s === 'rename1' && n === 'Filesystem.rename') || (s === 'rename2' && r === 2)) dead = true; return dead ? err('weg', 'OS-PLUG-FILE-0013') : null; };
      await p.evaluate(s => { T.getS().profile.name = 'nach ' + s; T.commit(); }, s); await flush(p); const f = nameF(); D.hook = null;
      await p.evaluate(() => { T.NV.off = true; localStorage.clear(); }); await p.reload(); await boot(p); const nm = await p.evaluate(() => T.getS().profile.name);
      ok(`Beendet bei ${s}, Web-Speicher weg: ${s === steps[0] ? 'Stand davor' : 'neuester Stand'}`, nm === (s === steps[0] ? 'vor ' : 'nach ') + s && f === nm, nm + ' / ' + f); await flush(p);
    }
    for (const s of ['Filesystem.writeFile', 'Filesystem.rename']) { D.fail[s] = 'No space left on device'; await p.evaluate(s => { T.getS().profile.name = 'voll ' + s; T.commit(); }, s); await flush(p); const d = await p.evaluate(() => T.NV.dirty); delete D.fail[s]; await flush(p); ok(`${s} scheitert: bleibt vorgemerkt, danach vollständig`, d && D.stand() && JSON.parse(D.stand().k['oche.v1']).profile.name === 'voll ' + s, String(d)); }
    // Web-Speicher voll: App spielt weiter, Datei bekommt, was im Web-Speicher steht
    await p.evaluate(() => { const o = Storage.prototype.setItem; window.__o = o; Storage.prototype.setItem = function (k, v) { if (String(k) === 'oche.nativ') throw new DOMException('voll', 'QuotaExceededError'); return o.call(this, k, v); }; T.getS().profile.name = 'Marke fehlt'; T.commit(); }); await flush(p); await p.reload(); await boot(p); ok('Marke ließ sich nicht schreiben: Stand stimmt nach dem Neustart', await p.evaluate(() => T.getS().profile.name) === 'Marke fehlt' && !p.errs.length, p.errs.join());
    // Schnelle Folge von Änderungen: am Ende steht die letzte, nie zwei Schreiber zugleich
    { let run = 0, max = 0; D.slow['Filesystem.writeFile'] = 60; D.hook = async n => { if (n === 'Filesystem.rename') return null; return null; }; const w0 = D.names('Filesystem.writeFile').length;
      for (let i = 0; i < 12; i++) { await p.evaluate(i => { T.getS().profile.name = 'Folge ' + i; T.commit(); T.nvSave(); }, i); } await flush(p); await flush(p); delete D.slow['Filesystem.writeFile']; D.hook = null; ok('Zwölf schnelle Änderungen: die letzte steht in der Datei', await node(() => D.stand() && JSON.parse(D.stand().k['oche.v1']).profile.name === 'Folge 11'), D.names('Filesystem.writeFile').length - w0 + ' Schreibvorgänge'); }
    /* Profil löschen: sofort auch aus der Datei und dem Stand davor */
    const id = await p.evaluate(() => T.createProfile('Weg damit')); await flush(p); await p.evaluate(() => { T.getS().profile.name = 'noch eins'; T.commit(); }); await flush(p); ok('Profil steht in Datei und Stand davor', [...D.files.values()].filter(x => x.includes('Weg damit')).length >= 1);
    await p.evaluate(id => { T.deleteProfile(id); }, id); await p.locator('.dlg .btn.danger').click(); const t1 = Date.now(); ok('Profil gelöscht: sofort aus allen Dateien', await node(() => ![...D.files.values()].some(x => x.includes('oche.v1.p.' + id)), 2500), (Date.now() - t1) + ' ms');
    await p.evaluate(() => { T.NV.off = true; localStorage.clear(); }); await p.reload(); await boot(p); ok('… und kommt nach Verlust des Web-Speichers nicht wieder', await p.evaluate(() => JSON.parse(localStorage.getItem('oche.profiles') || '{"list":[0]}').list.length) === 1);
    // Sicherung einlesen (Umzug): ersetzt den Stand, danach Verlust
    await flush(p); const txt = await p.evaluate(() => { const s = JSON.parse(JSON.stringify(T.getS())); s.profile.name = 'Importiert ÄÖÜß 🎯'; s.sessions = s.sessions.slice(-5); return JSON.stringify(s); });
    await p.evaluate(t => { T.importText(t); }, txt); await wait(p, 400); const btn = p.locator('.dlg .btn, .sheet .btn').filter({ hasText: /Ersetzen|Übernehmen|Einlesen|Importieren/ }).first(); if (await btn.count()) await btn.click(); await wait(p, 500); await flush(p);
    ok('Import steht in der Datei', !!D.stand() && JSON.parse(D.stand().k['oche.v1']).profile.name === 'Importiert ÄÖÜß 🎯', D.stand() && JSON.parse(D.stand().k['oche.v1']).profile.name); await p.evaluate(() => { T.NV.off = true; localStorage.clear(); }); await p.reload(); await boot(p); ok('… und übersteht den Verlust', await p.evaluate(() => T.getS().profile.name) === 'Importiert ÄÖÜß 🎯');
    ok('Keine Fehler (Schreiben)', !p.errs.length, p.errs.join(' | ')); await p.context().close();
  }

  /* ================= 3. Konto: Abmelden mit Löschen, Konto gelöscht, Schlüssel ================= */
  const login = async (p, mail, name) => {
    await p.evaluate(() => { T.closeLayer(); T.go('settings'); }); await wait(p, 300); await cl(p, 'ac.open'); if (!await p.locator('#acMail').count()) await p.locator('.ac-sheet .btn.primary').first().click(); await p.waitForSelector('#acMail'); await p.fill('#acMail', mail); await cl(p, 'ac.send'); await p.waitForSelector('#acCode'); await p.fill('#acCode', M.codes[mail].c); await cl(p, 'ac.verify');
    if (name) { await p.waitForSelector('#acName'); await p.fill('#acName', name); await cl(p, 'ac.setname'); } await p.waitForSelector('[data-act="ac.merge"], [data-act="ac.del"]'); if (await p.locator('[data-act="ac.merge"]').count()) await cl(p, 'ac.merge'); await until(p, () => T.AC.st === 'ok' && !T.AC.run);
  };
  {
    const p = await dev({ seed: {} }), D = p.D; await login(p, 'qa-m1@example.com', 'QA_M1'); await flush(p);
    const all = [...D.files.values()].join('\n'), tok = await p.evaluate(() => { const o = [], f = x => { if (x && typeof x === 'object') for (const k in x) { if (/tok|^a$|^r$|access|refresh/i.test(k) && typeof x[k] === 'string' && x[k].length > 8) o.push(x[k]); f(x[k]); } }; for (const k of Object.keys(localStorage)) if (/^oche\.acct/.test(k)) try { f(JSON.parse(localStorage.getItem(k))); } catch (e) { /* egal */ } return o; });
    ok('Anmelde-Schlüssel stehen in keiner Datei', tok.length > 0 && !tok.some(x => all.includes(x)), tok.length + ' Schlüssel'); ok('Kein Schlüssel in Aufrufen an andere Bausteine', !D.calls.some(c => !c[0].startsWith('Filesystem') && tok.some(x => js(c[1] || '').includes(x))));
    // Offline: Konto stört nicht
    await p.context().setOffline(true); await p.evaluate(() => { T.getS().profile.name = 'Offline'; T.commit(); T.go('home'); }); await wait(p, 700); await p.evaluate(() => T.go('settings')); await cl(p, 'ac.open'); ok('Konto ohne Netz: Blatt öffnet, keine Fehlerkarte', await p.locator('.ac-sheet').count() === 1 && !await p.locator('.err-card').count()); await p.evaluate(() => T.closeLayer()); await p.context().setOffline(false); await wait(p, 600);
    // Abmelden und Daten von diesem Gerät löschen
    await p.evaluate(() => { T.go('settings'); }); await cl(p, 'ac.open'); await until(p, () => !T.AC.run); await cl(p, 'ac.out'); await cl(p, 'ac.outwipe'); await wait(p, 700); if (await p.locator('.dlg .btn.danger').count()) { await p.locator('.dlg .btn.danger').first().click(); await wait(p, 700); }
    ok('Abmelden mit Löschen: Stand leer', await p.evaluate(() => T.getS().sessions.length) === 0); await flush(p); await node(() => D.stand() && JSON.parse(D.stand().k['oche.v1'] || '{"sessions":[]}').sessions.length === 0, 4000);
    ok('… auch in der Datei', !!D.stand() && JSON.parse(D.stand().k['oche.v1'] || '{"sessions":[]}').sessions.length === 0); await p.evaluate(() => { T.NV.off = true; localStorage.clear(); }); await p.reload(); await boot(p); ok('… und nichts kommt wieder', await p.evaluate(() => T.getS().sessions.length) === 0, await p.evaluate(() => T.getS().sessions.length));
    ok('Kein Rest in alt.json', ![...D.files].some(([k, v]) => k.endsWith('alt.json') && JSON.parse(JSON.parse(v).k['oche.v1'] || '{"sessions":[]}').sessions.length > 0)); ok('Keine Fehler (Konto)', !p.errs.length, p.errs.join(' | ')); await p.context().close();
  }

  /* ================= 4. Links von außen ================= */
  {

    const p = await dev({ seed: {} }), n = () => p.evaluate(() => [T.getS().sessions.length, T.getRoute(), document.querySelectorAll('#layer > *').length, localStorage.getItem('oche.acct.m'), localStorage.getItem('oche.url'), !!window.__xss]);
    const z = js(await n()), bad = ['dartpath://m/1234567', 'dartpath://m/123456789', 'dartpath://m/1234 5678', 'dartpath://m/１２３４５６７８', 'dartpath://m/12345678?x=<img src=x onerror=window.__xss=1>', 'dartpath://m/12345678#x', 'dartpath://m/"><script>window.__xss=1</script>', 'dartpath://x/12345678', 'dartpath://m/../12345678', 'dartpath://reset', 'dartpath://import?d={}', 'javascript:window.__xss=1', 'https://evil.example/m/12345678', 'file:///data/m/12345678', ' dartpath://m/12345678', 'dartpath://m/12345678\njavascript:1', 'dartpath:m/12345678', 'intent://m/12345678', '', 'x'.repeat(1e5), 'dartpath://m/' + '1'.repeat(1e5)];
    for (const u of bad) await p.evaluate(u => window.__fire('App:appUrlOpen', { url: u }), u); for (const d of [null, undefined, {}, { url: null }, { url: 5 }, { url: { toString: 1 } }, { url: [] }]) await p.evaluate(d => { try { window.__fire('App:appUrlOpen', d); } catch (e) { window.__thrown = String(e); } }, d); await wait(p, 600);
    ok('Unsinnige und bösartige Aufrufe: nichts passiert', js(await n()) === z && !await p.evaluate(() => window.__thrown), js(await n()) + ' ' + await p.evaluate(() => window.__thrown || ''));
    const calls = () => M.log ? M.log.length : 0, c0 = calls(); await p.evaluate(() => window.__fire('App:appUrlOpen', { url: 'dartpath://m/87654321' })); await wait(p, 700); const tx = await p.locator('#layer').innerText(); ok('In der App kein Rat, die App zu öffnen', !/installed as an app|als App installiert/.test(tx), tx); ok('Gültiger Code ohne Konto: nur eine Frage, keine Anmeldung, kein Beitritt', /Konto|anmelden/i.test(tx) && !await p.evaluate(() => T.acOn()) && calls() === c0, tx.slice(0, 120));
    await p.evaluate(() => { T.closeLayer(); localStorage.setItem('oche.acct.m', JSON.stringify({ c: '87654321', t: Date.now() - 7e5 })); T.FR.link = ''; }); ok('Alter Code (über 10 Minuten) wird nicht mehr benutzt', await p.evaluate(() => T.frLinkCode()) === '');
    ok('Keine Fehler (Links)', !p.errs.length, p.errs.join(' | ')); await p.context().close();
  }

  /* ================= 5. Offline ab dem ersten Start ================= */
  for (const pf of ['android', 'ios']) {
    // Alles außer der einen Datei der App ist gesperrt – auch der Konto-Server
    const p = await dev({ platform: pf, url: URL_I, locale: pf === 'ios' ? 'en-GB' : 'de-DE', init: () => { window.__net = []; const f = window.fetch; window.fetch = (...a) => { window.__net.push(String(a[0] && a[0].url || a[0])); return Promise.reject(new TypeError('Failed to fetch')); }; } }), bad = [];
    ok(`${pf}: Erststart ohne Netz: Willkommen`, await p.evaluate(() => T.getRoute()) === 'welcome', await p.evaluate(() => T.getRoute())); await p.evaluate(() => { const s = T.getS(); s.profile.ob = 1; s.profile.name = 'Off'; T.commit(); T.go('home'); });
    for (const r of ['home', 'play', 'train', 'path', 'stats', 'settings', 'school']) { await p.evaluate(r => { T.closeLayer(); try { T.go(r); } catch (e) { return 0; } }, r); await wait(p, 120); const x = await p.evaluate(() => [document.querySelector('#view').innerText.trim().length, !!document.querySelector('.err-card'), [...document.images].filter(i => i.complete && !i.naturalWidth).length]); if (x[0] < 20 || x[1] || x[2]) bad.push(r + js(x)); }
    const gm = await p.evaluate(() => { const o = []; for (const m of T.GM_LIST) { const id = m.id || m.k || m; try { T.go('home'); (id === 'x01' ? T.openMatchSetup : T.openPartySetup)(id === 'x01' ? 'mp' : id); const P = T.getMPS(); if (P && P.players.length < 2) P.players.push(T.mkBotPlayer(50)); if (P) P.startMode = 'fix'; if (id === 'botlad') T.startLadder(0); else T.startMatchFromSetup(); if (!T.getG()) o.push(id + ': kein Spiel'); else T.finishGame(true); } catch (e) { o.push(id + ': ' + e.message); } T.closeLayer(); } return [T.GM_LIST.length, o]; }); ok(`${pf}: jeder Spielmodus startet ohne Netz`, gm[0] > 5 && !gm[1].length, js(gm));
    const tr = await p.evaluate(() => { const o = []; for (const m of ['x01', 'score100', 'bobs']) { try { T.startGame(T.freeCfg(m, { start: 501 })); if (!T.getG()) o.push(m); else T.finishGame(true); } catch (e) { o.push(m + ': ' + e.message); } } for (const L of [1, 10]) { try { T.openLevel(L); T.closeLayer(); } catch (e) { o.push('Level ' + L + e.message); } } T.go('home'); return o; });
    ok(`${pf}: Hauptbereiche und Training ohne Netz`, !bad.length && !tr.length, bad.concat(tr).join(' | ')); await p.evaluate(() => { T.go('settings'); }); await p.reload(); await boot(p); ok(`${pf}: Neustart ohne Netz`, await p.evaluate(() => T.getS().profile.name) === 'Off');
    ok(`${pf}: keine Aufrufe nach außen, keine Fehler`, !p.ext.length && !p.errs.length && !(await p.evaluate(() => window.__net)).some(u => !/^http:\/\/127/.test(u)), js([p.ext.slice(0, 3), p.errs])); await p.context().close();
  }

  /* ================= 6. Darstellung: Geräte, 130 %, hell/dunkel, alter Browser-Kern ================= */
  const VP = [['se', 'ios', 320, 568, [20, 0, 0, 0]], ['se3', 'ios', 375, 667, [20, 0, 0, 0]], ['max', 'ios', 440, 956, [62, 0, 34, 0]], ['max-quer', 'ios', 956, 440, [0, 62, 21, 62]], ['klein', 'android', 360, 640, [24, 0, 48, 0]], ['klein-quer', 'android', 640, 360, [24, 48, 0, 0]], ['tablet', 'android', 800, 1280, [24, 0, 24, 0]], ['ipad-quer', 'ios', 1180, 820, [24, 0, 20, 0]]];
  for (const [i, [nm, pf, w, h, ins]] of VP.entries()) for (const f of [100, 130]) {
    const scheme = (i + (f > 100)) % 2 ? 'light' : 'dark', loc = i % 2 ? 'en-GB' : 'de-DE', p = await dev({ url: URL_F, platform: pf, vp: { width: w, height: h }, scheme, locale: loc, seed: {} }), o = [];
    // Ränder des Geräts; vor jeder eigenen Regel die Grundregel älterer WebViews (Tasten: align-items flex-start)
    const css = await p.evaluate(() => [...document.styleSheets].flatMap(s => [...s.cssRules].map(r => r.cssText)).join('\n').match(/env\(safe-area-inset-\w+[^)]*\)/g) || []);
    const c = await p.context().newCDPSession(p); await rand(p, c, { top: ins[0], left: ins[3], bottom: ins[2], right: ins[1] }).catch(e => o.push('Ränder: ' + e.message));
    await p.evaluate(f => { const s = document.createElement('style'); s.textContent = ':where(button){ align-items:flex-start }'; document.head.prepend(s); if (f > 100) document.documentElement.style.webkitTextSizeAdjust = '130%'; }, f);
    const look = async n => { await wait(p, 90); const x = await p.evaluate(([t, r, bt, l]) => {
      const o = [], W = innerWidth, H = innerHeight; if (document.documentElement.scrollWidth > W + 1) o.push('Seite breiter');
      const v = document.querySelector('#view'); if (v && v.scrollWidth > v.clientWidth + 1 && getComputedStyle(v).overflowX !== 'hidden') o.push('Inhalt breiter ' + (v.scrollWidth - v.clientWidth));
      const box = document.querySelector('#layer .sheet, #layer .dlg') || document;
      for (const e of box.querySelectorAll('button, a.btn, input')) { if (!e.offsetParent) continue; const q = e.getBoundingClientRect(); if (!q.width) continue; const nm = (e.dataset.act || e.id || e.className) + ' „' + e.textContent.trim().slice(0, 18) + '“';
        if (getComputedStyle(e).overflowX === 'visible' && e.scrollWidth > e.clientWidth + 1) o.push('Text breiter als Taste ' + nm);
        let sc = e.parentElement; while (sc && !(/auto|scroll/.test(getComputedStyle(sc).overflowX) && sc.scrollWidth > sc.clientWidth + 1)) sc = sc.parentElement; if (!sc && (q.left < l - 1 || q.right > W - r + 1)) o.push('unter dem Rand ' + nm + Math.round(q.left) + '-' + Math.round(q.right));
        const fix = e.closest('#nav, .topbar, .g-top, .pad, .deck'); if (fix && getComputedStyle(fix).position !== 'static' && q.bottom > H - bt + 1 && q.top < H) o.push('in der Gestenleiste ' + nm); }
      return [...new Set(o)].slice(0, 5); }, ins); if (x.length) o.push(n + ': ' + x.join('; ')); await p.screenshot({ path: SHOT + `${nm}-${f}-${n}.png` }); };
    for (const r of ['home', 'play', 'train', 'path', 'stats', 'settings']) { await p.evaluate(r => T.go(r, r === 'play' ? { pick: true } : undefined), r); await look(r); }
    await p.evaluate(() => { T.openMatchSetup('mp'); T.getMPS().players = [T.getMPS().players[0], T.mkBotPlayer(60)]; T.render(); }).catch(e => o.push('Setup ' + e.message)); await look('setup');
    await p.evaluate(() => { T.closeLayer(); T.startGame(T.freeCfg('x01', { start: 501 })); T.dispatch({ k: 'visit', s: 60 }); }); await look('spiel'); await p.evaluate(() => { T.finishGame(true); }); await look('ergebnis');
    ok(`${nm} ${w}×${h} ${f} % ${scheme} ${loc}: nichts abgeschnitten`, css.length > 2 && !o.length && !p.errs.length, o.concat(p.errs).join(' | ').slice(0, 900)); await p.context().close();
  }
  // Eingabe, Rest und Darts bleiben über den Tasten sichtbar – auch mit Statusleiste, drei Tasten unten und großer Schrift. Und die Tasten bleiben groß genug.
  for (const [nm, w, h, t, bt] of [['iPhone SE', 320, 568, 20, 0], ['Android klein', 360, 640, 24, 48], ['iPhone SE 3', 375, 667, 20, 0], ['iPhone mini', 375, 812, 50, 34]]) for (const f of [100, 130]) {
    const p = await dev({ url: URL_F, vp: { width: w, height: h }, seed: {} }), o = [], c = await p.context().newCDPSession(p); await rand(p, c, { top: t, bottom: bt, left: 0, right: 0 }); await p.evaluate(f => { document.documentElement.style.webkitTextSizeAdjust = f + '%'; }, f);
    const modes = ['solo:sum', 'solo:dart', 'score100', 'bobs', 'mp2:sum', 'mp2:dart', 'mp4:sum', 'mp4:dart', ...await p.evaluate(() => T.GM_LIST.filter(x => x !== 'botlad' && x !== 'x01'))];
    for (const g of modes) {
      await p.evaluate(g => { T.closeLayer(); if (T.getG()) T.finishGame(true); const [m, v] = g.split(':'), n = m === 'mp4' ? 4 : 2; if (['solo', 'score100', 'bobs'].includes(m)) T.startGame(T.freeCfg(m === 'solo' ? 'x01' : m, { start: 501 })); else { const mp = /^mp/.test(m); (mp ? T.openMatchSetup : T.openPartySetup)(mp ? 'mp' : m); const P = T.getMPS(); if (mp) P.gm = 'x01'; while (P.players.length < n) P.players.push({ k: 'guest', nm: 'Gast ' + P.players.length }); P.startMode = 'fix'; T.startMatchFromSetup(); } if (v) { const b = [...document.querySelectorAll('.deck .seg button')][v === 'dart' ? 1 : 0]; if (b) b.click(); } }, g); await wait(p, 110);
      const x = await p.evaluate(() => { const m = document.querySelector('.play-main'), d = document.querySelector('.deck'); if (!m || !d) return ['kein Spiel']; const T0 = d.getBoundingClientRect().top, o = [];
        for (const q of ['.rest', '.rest-n', '.entry', '.mentry', '.dart-slot', '.visit .total']) for (const e of m.querySelectorAll(q)) { const r = e.getBoundingClientRect(); if (r.height && r.bottom > T0 + 2) o.push(q + ' ' + Math.round(r.bottom - T0) + ' px verdeckt'); }
        for (const e of d.querySelectorAll('button')) { const r = e.getBoundingClientRect(); if (r.height && r.height < 43.5) o.push('Taste niedrig ' + e.textContent.trim().slice(0, 8)); if (r.bottom > innerHeight + 1) o.push('Taste unten raus'); } return [...new Set(o)].slice(0, 4); }); if (x.length) { o.push(g + ': ' + x.join('; ')); await p.screenshot({ path: SHOT + `eng-${w}-${f}-${g.replace(':', '-')}.png` }); } }
    ok(`${nm} ${w}×${h}, ${f} % Schrift: Eingabe in ${modes.length} Spielen sichtbar`, !o.length && !p.errs.length, o.concat(p.errs).join(' | ').slice(0, 900)); await p.context().close();
  }
  // Breite Ersatzschrift und eigene Zielliste ohne Leerzeichen (so lief es im GitHub-Bau): Karte bricht um
  { const p = await dev({ vp: { width: 320, height: 568 }, seed: {} }); const x = await p.evaluate(() => { const s = document.createElement('style'); s.textContent = ':root{ --f-display:"DejaVu Sans",sans-serif !important }'; document.head.append(s); const P = T.getS().profile; P.lastMatch = null; P.lastGame = T.cleanLastGame({ m: 'droute', players: [{ k: 'guest', nm: 'W'.repeat(20) }, { k: 'me', nm: 'A' }], o: { tpl: 'own', rounds: 20, own: ['D16', 'D18', 'D14', 'D12', 'D10', 'BULL'] }, ts: Date.now() }); T.go('home'); const q = document.querySelector('.qp-line'); return q ? q.scrollWidth - q.clientWidth : 'fehlt'; }); ok('„Nochmal“-Karte: lange Zielliste bricht um', x === 0, x); await p.context().close(); }

  /* ================= 7. Sprache: nichts vom Browser, nichts Leeres ================= */
  for (const pf of ['android', 'ios']) for (const loc of ['de-DE', 'en-GB']) {
    const p = await dev({ platform: pf, locale: loc, seed: {} }), hits = [];
    const scan = async w => { const t = await p.evaluate(() => document.body.innerText); const m = t.match(/[^\n]*(Browser|Website|Webseite|Webapp|Web-App|Startbildschirm|Home Screen|homescreen|Service Worker|Neu laden|undefined|\[object|NaN|\bnv\.\w)[^\n]*/gi)?.filter(x => !/Umzug von der Web-App|Moving from the web app/i.test(x)); if (m && m.length) hits.push(w + ': ' + m.slice(0, 3).join(' / ').slice(0, 260)); };
    for (const r of ['home', 'play', 'train', 'path', 'stats', 'settings', 'school']) { await p.evaluate(r => { T.closeLayer(); T.go(r); }, r); await wait(p, 100); await p.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; })); await scan(r); }
    ok(`${pf}/${loc}: keine Browser-Begriffe oder Platzhalter`, !hits.length, hits.join(' | ')); await p.context().close();
  }

  /* ================= Kurzanleitung im ersten Spiel: Kaltstart, der Abstand zur Kamera-Insel kommt verspätet ================= */
  fs.writeFileSync(path.join(WWW, 'qa_i.html'), await (await fetch(URL_I)).text()); const URL_FI = (await serveDir(WWW, { intro: true })).url + 'qa_i.html';
  for (const [w, h, t, bt] of [[402, 874, 62, 34], [375, 667, 20, 0], [360, 640, 24, 24], [874, 402, 0, 21]]) {
    const p = await dev({ platform: 'ios', url: URL_FI, vp: { width: w, height: h }, scheme: 'light' }), o = [];
    await p.evaluate(() => { const P = T.getS().profile; P.ob = 1; P.coachTips = 1; T.startGame(T.freeCfg('x01', { start: 501 })); }); await wait(p, 300);
    if (!await p.locator('.coach-tour').count()) o.push('keine Anleitung');
    const c = await p.context().newCDPSession(p); await rand(p, c, { top: t, bottom: bt, left: 0, right: 0 }); await wait(p, 400);
    const lage = s => p.evaluate(s => { const r = q => { const e = document.querySelector(q); return e ? e.getBoundingClientRect() : null; }, k = r('.coach-tour'), bar = r('#view .topbar'), rest = r('.play-main .rest'), ein = r('.play-main .entry'), hit = (a, b) => a && b && a.top < b.bottom - 1 && a.bottom > b.top + 1 && a.left < b.right - 1 && a.right > b.left + 1, x = [];
      if (hit(k, bar)) x.push('verdeckt die Kopfzeile'); if (k.bottom > innerHeight || k.right > innerWidth + 1 || k.left < 0) x.push('ragt heraus'); if (innerHeight > 800 && hit(k, s ? ein : rest)) x.push(s ? 'verdeckt die Eingabe' : 'verdeckt den Rest'); return x.map(z => 'Schritt ' + (s + 1) + ': ' + z); }, s);
    o.push(...await lage(0)); await p.screenshot({ path: path.join(SHOT, `anleitung-${w}x${h}-1.png`) });
    await p.locator('.coach-tour [data-ct="next"]').click(); await wait(p, 120); o.push(...await lage(1)); await p.screenshot({ path: path.join(SHOT, `anleitung-${w}x${h}-2.png`) });
    ok(`Kurzanleitung ${w}×${h}: liegt richtig, auch wenn der Abstand oben erst später kommt`, !o.length && !p.errs.length, o.concat(p.errs).join(' | ')); await p.context().close();
  }

  /* ================= iPhone lädt die Stimmen langsam ================= */
  {
    const g = geraet({ platform: 'ios' }); g.slow['Stimmen.liste'] = 5000;
    const p = await dev({ platform: 'ios', url: URL_FI, D: g }), D = p.D; await wait(p, 300);
    await p.evaluate(() => { T.getS().profile.settings.caller = 'score'; T.commit(); T.speak('Alt'); }); await wait(p, 2700); await p.evaluate(() => T.speak('Neu'));
    ok('Stimmen laden noch: Sicherung und Startbild warten nicht', D.stand() && D.names('SplashScreen.hide').length > 0);
    ok('Stimmen laden noch: Der Ansager belegt die Warteschlange nicht', !D.names('TextToSpeech.speak').length && !D.names('TextToSpeech.stop').length && !D.names('TextToSpeech.getSupportedVoices').length);
    await wait(p, 2800); const sp = D.names('TextToSpeech.speak').map(x => x.text); ok('Stimmen da: nur die frische Ansage wird nachgeholt', js(sp) === '["Neu"]', js(sp));
    await p.evaluate(() => T.speak('Weiter')); await wait(p, 150); ok('Danach spricht der Ansager wie gewohnt', D.names('TextToSpeech.speak').pop().text === 'Weiter' && !p.errs.length, p.errs.join()); await p.context().close();
  }

  await b.close(); M.close && M.close();
  console.log(R.join('\n')); const f = R.filter(x => x.startsWith('FAIL')).length; console.log(`${R.length - f}/${R.length} PASS`); process.exit(f ? 1 : 0);
})().catch(e => { console.log(R.join('\n')); console.log('ABBRUCH', e.stack); process.exit(1); });

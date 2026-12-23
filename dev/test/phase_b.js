// Phase B: Inline-Doppel-Abfrage (B2), Einstellungen Genau/Nur Checkout/Aus samt Statistik, Gäste/Bot/Boss/Einstufung,
// Backspace/Undo + Wiederherstellen (UX-06), Wurf-Einblendung/„Letzte“ (UX-08), Auto-Dart im Finish (UX-10), Großanzeige (UX-09),
// personalisierte Schnelltasten (UX-14), Momente (UX-07), Caller + eigene Aufnahmen (F01, Mocks), Barrierefreiheit (T20),
// Long-Press quer (B1), Backup im Artifact (B8), alte Spielstände.
const { chromium } = require('playwright');
const path = require('path');
const { out } = require('./env');
const { testHtml } = require('../qa/harness');
const R = []; const ok = (n, c, x = '') => R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' ? ' – ' + x : ''));
const SHOT = out('phase_b');
const wait = (p, ms = 160) => p.waitForTimeout(ms);
const EXTRA = ['chancePct', 'coStat', 'personalChips', 'REC', 'CALL_IDS', 'IS_ARTIFACT', 'dayKey'];

/* Mocks: Sprachausgabe, Mikrofon/MediaRecorder, <audio> */
const MOCKS = () => {
  window.__said = []; window.__plays = [];
  window.SpeechSynthesisUtterance = function (text) { this.text = text; this.lang = ''; this.voice = null; };
  const voices = [{ name: 'Anna', lang: 'de-DE', voiceURI: 'anna-de' }, { name: 'Kate', lang: 'en-GB', voiceURI: 'kate-en' }];
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
    speak: u => { if (String(u.text).trim()) window.__said.push({ text: u.text, lang: u.lang, voice: u.voice && u.voice.voiceURI }); else window.__unlock = (window.__unlock || 0) + 1; }, cancel() {}, getVoices: () => voices,
    addEventListener() {}, removeEventListener() {}, speaking: false, pending: false } });
  class MR {
    constructor(stream, o) { this.stream = stream; this.mimeType = (o && o.mimeType) || 'audio/webm'; this.state = 'inactive'; }
    static isTypeSupported(m) { return m === 'audio/webm'; }
    start() { this.state = 'recording'; }
    stop() { if (this.state === 'inactive') return; this.state = 'inactive'; setTimeout(() => { this.ondataavailable && this.ondataavailable({ data: new Blob(['RIFF-test-audio'], { type: 'audio/webm' }) }); this.onstop && this.onstop(); }, 5); }
  }
  window.MediaRecorder = MR;
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) } });
  window.Audio = function (url) { this.url = url; this.play = () => { window.__plays.push(url); setTimeout(() => this.onended && this.onended(), 5); return Promise.resolve(); }; this.pause = () => {}; };
};

(async () => {
  const URL = await testHtml(EXTRA);
  const PWA = await testHtml(EXTRA, path.join(__dirname, '..', 'dist', 'pwa-src.html'));
  const b = await chromium.launch();
  const newPage = async (opts = {}, init, url = URL) => {
    const ctx = await b.newContext({ locale: 'de-DE', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, ...opts });
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') p.errs.push(m.text()); });
    await p.addInitScript(MOCKS);
    await p.addInitScript(() => { window.__ocheBotDelay = 5; });
    if (init) await p.addInitScript(init.fn || init, init.arg);
    await p.goto(url); await wait(p, 350);
    return { ctx, p };
  };
  const sel = (a, arg) => (arg != null ? `[data-act="${a}"][data-arg="${arg}"]` : `[data-act="${a}"]`) + ':visible';
  const act = async (p, a, arg) => { try { await p.locator(sel(a, arg)).first().click({ timeout: 8000 }); } catch (e) { await p.screenshot({ path: SHOT + 'FEHLER.png' }); throw e; } await wait(p, a === 'g.chip' ? 260 : 140); };
  const digits = async (p, v) => { for (const d of String(v)) await act(p, 'g.digit', d); await act(p, 'g.ok'); await wait(p, 120); };
  const rowKeys = p => p.locator('.dbl-row .dq').allTextContents().then(a => a.map(s => s.trim()).join(','));
  const rest = p => p.evaluate(() => { const G = T.getG(); return T.active(G.st, G.cfg).st.rem; });
  const lastEv = p => p.evaluate(() => { const e = T.getG().events; return e[e.length - 1]; });
  const setSet = (p, kv) => p.evaluate(kv => { Object.assign(T.getS().profile.settings, kv); T.commit(); }, kv);
  const start501 = (p, input = 'visit') => p.evaluate(input => { T.getS().profile.settings.defaultInput = input; T.startGame(T.freeCfg('x01', { start: 501 })); }, input).then(() => wait(p, 250));
  const startMatch = (p, players, first = 0) => p.evaluate(({ players, first }) => T.startGame(T.cleanMatchCfg({ mode: 'mp', players, params: { start: 501, dOut: true, dIn: false, fmt: 'bo', legs: 1, sets: 0, first } })), { players, first }).then(() => wait(p, 300));
  const toastTxt = p => p.evaluate(() => (document.querySelector('#layer .toast') || {}).textContent || '');

  /* ---------- B2: Inline-Doppelzeile über 501 (Summe), zweistufiger Checkout, Reload, Zurück ---------- */
  {
    const { ctx, p } = await newPage();
    await start501(p);
    for (const v of ['180', '180']) await act(p, 'g.chip', v);
    await digits(p, 81);
    ok('Inline: Rest 60, keine Abfrage bei 81 von 141', await rest(p) === 60 && !(await p.locator('.dbl-row').count()));
    await digits(p, 20);
    ok('Inline: Abfrage als Zeile im Deck (kein Modal)', await p.locator('.deck .dbl-row').isVisible() && !(await p.locator('#layer .dlg').count()));
    ok('Inline: Tasten nur 0..max, keine Vorauswahl', await rowKeys(p) === '0,1,2' && !(await p.locator('.dbl-row [aria-pressed="true"]').count()), await rowKeys(p));
    const hs = await p.locator('.dbl-row .dq').evaluateAll(a => a.map(e => e.getBoundingClientRect().height));
    ok('Inline: Antworttasten ≥ 56 px', hs.every(h => h >= 56), hs.join());
    const dis = await p.evaluate(() => ({ dig: document.querySelectorAll('.deck .pad [data-act="g.digit"]:disabled').length, okd: document.querySelector('.deck [data-act="g.ok"]').disabled, hint: !!document.querySelector('.deck .lock-hint') }));
    ok('Inline: Eingabetasten sichtbar gesperrt + Hinweis', dis.dig === 10 && dis.okd && dis.hint, JSON.stringify(dis));
    await p.screenshot({ path: SHOT + 'ask-visit-dark.png' });
    await p.keyboard.press('1'); await wait(p, 250);
    ok('Inline: Tastatur „1“ beantwortet mit einem Tipp', JSON.stringify(await lastEv(p)) === JSON.stringify({ k: 'visit', s: 20, dd: 1 }) && !(await p.locator('.dbl-row').count()), JSON.stringify(await lastEv(p)));
    ok('UX-10: Rest 40 → automatisch Dart für Dart', await p.locator('.deck .mult-row').isVisible());
    ok('UX-10: Ansage einmalig per Hinweis', /Dart für Dart/.test(await toastTxt(p)) && await p.evaluate(() => T.getS().profile.hintAutoDart) > 0, await toastTxt(p));
    await act(p, 'g.mode', 'visit');
    ok('UX-10: manuelle Wahl gilt', await p.locator('.deck .pad').isVisible());
    await digits(p, 40);
    ok('Checkout Stufe 1: Darts gebraucht', await rowKeys(p) === '1 Dart,2 Darts,3 Darts', await rowKeys(p));
    await p.reload(); await wait(p, 500);
    ok('Reload: offene Abfrage bleibt erhalten', await rowKeys(p) === '1 Dart,2 Darts,3 Darts' && await rest(p) === 40, await rowKeys(p));
    await p.locator('.dbl-row [data-cd="2"]').click(); await wait(p);
    ok('Checkout Stufe 2: davon aufs Doppel 1..2', await rowKeys(p) === '1,2', await rowKeys(p));
    await p.locator('.deck [data-back]').click(); await wait(p);
    ok('Zurück: von Stufe 2 auf Stufe 1', await rowKeys(p) === '1 Dart,2 Darts,3 Darts', await rowKeys(p));
    await p.locator('.deck [data-back]').click(); await wait(p);
    ok('Zurück: Aufnahme zurückgenommen, Eingabe „40“ wieder da', !(await p.locator('.dbl-row').count()) && await p.evaluate(() => T.getG().ui.entry) === '40' && await rest(p) === 40);
    await act(p, 'g.ok'); await wait(p);
    await p.locator('.dbl-row [data-cd="3"]').click(); await wait(p);
    ok('Checkout 3 Darts: 1..3', await rowKeys(p) === '1,2,3', await rowKeys(p));
    await p.screenshot({ path: SHOT + 'ask-co-dark.png' });
    await p.locator('.dbl-row [data-dd="2"]').click(); await wait(p, 1100);
    const sm = await p.evaluate(() => { const s = T.getS().sessions; return s[s.length - 1].sm; });
    ok('Statistik: 3 Darts aufs Doppel, 1 Checkout', (sm.coD || 0) === 3 && (sm.coL || 0) === 1 && !(sm.coU || 0), JSON.stringify({ coD: sm.coD, coL: sm.coL, coU: sm.coU }));
    ok('Ergebnis: Finish-Karte', /40/.test(await p.locator('.finish-card').textContent()) && /3 Darts/.test(await p.locator('.finish-card').textContent()));
    await p.screenshot({ path: SHOT + 'result-finish-dark.png' });
    ok('Inline 501: keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }
  /* Dart für Dart: nur bei Mehrdeutigkeit fragen; Abfrage übersteht Reload */
  {
    const { ctx, p } = await newPage();
    await start501(p, 'dart');
    await p.evaluate(() => { T.getS().profile.settings.autoDart = true; T.commit(); });
    // 501 → 40 per Summe (eingetragen über die Engine-Events), dann Dart für Dart: S20 S10 → Rest 10, D5 → Treffer
    await act(p, 'g.mode', 'visit');
    for (const v of ['180', '180']) await act(p, 'g.chip', v);
    await digits(p, 81);
    await digits(p, 20); await p.locator('.dbl-row [data-dd="0"]').click(); await wait(p);
    await act(p, 'g.mode', 'dart');
    await act(p, 'g.num', 20); await act(p, 'g.num', 10);
    ok('Dart-Modus: kein Doppel-Treffer-Ende → noch keine Abfrage', !(await p.locator('.dbl-row').count()) && await rest(p) === 10);
    await act(p, 'g.mult', 'D'); await act(p, 'g.num', 5);
    ok('Dart-Modus: Checkout fragt Darts aufs Doppel (1..3)', await rowKeys(p) === '1,2,3', await rowKeys(p));
    ok('Dart-Modus: S/D/T-Leiste durch Abfrage ersetzt, Zahlen gesperrt', !(await p.locator('.deck .mult-row').count()) && await p.locator('.deck .keys.locked').count() === 1);
    await p.screenshot({ path: SHOT + 'ask-dart-dark.png' });
    await p.reload(); await wait(p, 500);
    ok('Dart-Modus: Abfrage übersteht Reload', await rowKeys(p) === '1,2,3', await rowKeys(p));
    await p.locator('.dbl-row [data-dd="3"]').click(); await wait(p, 1100);
    const sm = await p.evaluate(() => { const s = T.getS().sessions; return s[s.length - 1].sm; });
    ok('Dart-Modus: 3 Doppel-Darts gezählt (Aufnahme davor 0)', (sm.coD || 0) === 3 && sm.coL === 1, JSON.stringify({ coD: sm.coD, coL: sm.coL }));
    ok('Dart-Modus: Finish-Karte zeigt die Darts', /20.*10.*D5/s.test(await p.locator('.finish-card').textContent()), (await p.locator('.finish-card').textContent()).replace(/\s+/g, ' '));
    ok('Dart-Modus: keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ---------- Einstellungen: Genau / Nur Checkout / Aus inkl. Statistik ---------- */
  for (const mode of ['exact', 'co', 'off']) {
    const { ctx, p } = await newPage();
    await setSet(p, { dblMode: mode, autoDart: false });
    await start501(p);
    for (const v of ['180', '180']) await act(p, 'g.chip', v);
    await digits(p, 81);
    await digits(p, 20);
    const asked20 = await p.locator('.dbl-row').count() > 0;
    ok(`Modus ${mode}: Frage bei Doppel-Chance ${mode === 'exact' ? 'ja' : 'nein'}`, asked20 === (mode === 'exact'));
    if (asked20) await p.locator('.dbl-row [data-dd="1"]').click(); await wait(p);
    const e20 = await lastEv(p);
    ok(`Modus ${mode}: Event der Aufnahme 20`, mode === 'exact' ? e20.dd === 1 && !e20.nd : e20.nd === 1 && !e20.dd, JSON.stringify(e20));
    await digits(p, 40);
    ok(`Modus ${mode}: Checkout fragt Dartzahl`, await rowKeys(p) === '1 Dart,2 Darts,3 Darts', await rowKeys(p));
    await p.locator('.dbl-row [data-cd="2"]').click(); await wait(p);
    const stage2 = await p.locator('.dbl-row [data-dd]').count() > 0;
    ok(`Modus ${mode}: Stufe „davon aufs Doppel“ ${mode === 'off' ? 'entfällt' : 'kommt'}`, stage2 === (mode !== 'off'));
    if (stage2) await p.locator('.dbl-row [data-dd="1"]').click();
    await wait(p, 1100);
    const r = await p.evaluate(() => { const s = T.getS().sessions, sm = s[s.length - 1].sm, tile = Array.from(document.querySelectorAll('.tile')).map(t => t.textContent.replace(/\s+/g, ' ').trim()); return { sm: { coD: sm.coD || 0, coL: sm.coL || 0, coU: sm.coU || 0, coC: sm.coC || 0 }, tile, ch: T.chancePct(sm) }; });
    const exp = mode === 'exact' ? { coD: 2, coL: 1, coU: 0 } : mode === 'co' ? { coD: 1, coL: 1, coU: 0 } : { coD: 0, coL: 0, coU: 1 };
    ok(`Modus ${mode}: Statistik korrekt`, r.sm.coD === exp.coD && r.sm.coL === exp.coL && r.sm.coU === exp.coU && r.sm.coC === 3, JSON.stringify(r.sm));
    ok(`Modus ${mode}: Ergebnis-Kachel ${mode === 'exact' ? 'Checkout' : 'Chancen*'}`, r.tile.some(t => mode === 'exact' ? /^Checkout\s*50\s*%/.test(t) : /^Chancen\*\s*33\s*%/.test(t)), r.tile.join(' | '));
    await p.evaluate(() => T.ACT.nav('stats')); await wait(p, 400);
    const st = await p.evaluate(() => ({ k: Array.from(document.querySelectorAll('.kpi, .kpis > *')).map(e => e.textContent.replace(/\s+/g, ' ').trim()).join(' | '), note: !!document.querySelector('.chance-note') }));
    ok(`Modus ${mode}: Statistik-Seite ${mode === 'exact' ? 'Checkout-Quote' : 'Chancen-Quote gekennzeichnet'}`, mode === 'exact' ? /Checkout-Quote/.test(st.k) && !st.note : /Chancen-Quote\*/.test(st.k) && /33/.test(st.k) && st.note, st.k.slice(0, 200));
    if (mode === 'off') await p.screenshot({ path: SHOT + 'stats-chance-dark.png', fullPage: false });
    ok(`Modus ${mode}: keine Fehler`, !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ---------- Multiplayer: Gäste fragen an/aus, Bot, Spieler-Modus merken ---------- */
  for (const guests of [true, false]) {
    const { ctx, p } = await newPage();
    await setSet(p, { askGuests: guests, autoDart: false });
    await startMatch(p, [{ nm: 'Du', k: 'me' }, { nm: 'Anna', k: 'guest' }]);
    for (const v of ['180', '180', '180', '180']) await act(p, 'g.chip', v);
    await digits(p, 81); await digits(p, 81);
    await digits(p, 20);
    ok(`Gäste ${guests ? 'an' : 'aus'}: eigene Aufnahme wird gefragt`, await rowKeys(p) === '0,1,2', await rowKeys(p));
    await p.locator('.dbl-row [data-dd="0"]').click(); await wait(p);
    await digits(p, 20);
    const asked = await p.locator('.dbl-row').count() > 0;
    ok(`Gäste ${guests ? 'an' : 'aus'}: Gast ${guests ? 'wird' : 'wird nicht'} gefragt`, asked === guests);
    if (asked) { await p.screenshot({ path: SHOT + 'ask-guest-dark.png' }); await p.locator('.dbl-row [data-dd="2"]').click(); await wait(p); }
    const e = await lastEv(p);
    ok(`Gäste ${guests ? 'an' : 'aus'}: Event des Gasts`, guests ? e.dd === 2 && !e.nd : e.nd === 1 && e.dd == null, JSON.stringify(e));
    if (guests) {
      // Modus pro Spieler: ich wechsle auf Dart, Anna bleibt bei Summe
      await act(p, 'g.mode', 'dart');
      await act(p, 'g.num', 1); await act(p, 'g.num', 1); await act(p, 'g.num', 1);
      if (await p.locator('.dbl-row').count()) { await p.locator('.dbl-row .dq').first().click(); await wait(p); }
      ok('UX-10: Modus pro Spieler – Gast bleibt bei Summe', await p.locator('.deck .pad').isVisible());
      await digits(p, 1);
      if (await p.locator('.dbl-row').count()) { await p.locator('.dbl-row .dq').first().click(); await wait(p); }
      ok('UX-10: Modus pro Spieler – ich wieder Dart für Dart', await p.locator('.deck .mult-row').isVisible());
      ok('UX-08: „Letzte“ Aufnahmen des Spielers am Zug', /Letzte/.test(await p.locator('.last-chips').textContent()));
      const op = await p.evaluate(() => getComputedStyle(document.querySelector('.pcard.big.off')).opacity);
      ok('B4: Gegnerrest voll deckend', op === '1', op);
    }
    ok(`Gäste ${guests ? 'an' : 'aus'}: keine Fehler`, !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }
  {
    const { ctx, p } = await newPage();
    await startMatch(p, [{ nm: 'Du', k: 'me' }, { nm: 'Bot', k: 'bot', avg: 95 }], 1);
    let seen = 0;
    for (let i = 0; i < 40 && await p.evaluate(() => T.getG().st.cur) !== 0; i++) { seen += await p.locator('.dbl-row').count(); await wait(p, 100); }
    ok('Bot: nie gefragt, danach bin ich dran', !seen && await p.evaluate(() => T.getG().st.cur) === 0 && await p.evaluate(() => T.getG().events.every(e => !e.bot || e.nd == null)));
    await act(p, 'g.chip', '60');
    for (let i = 0; i < 40 && await p.evaluate(() => T.getG().st.cur) !== 0; i++) await wait(p, 100);
    ok('Bot: spielt nach meiner Aufnahme weiter', await p.evaluate(() => T.getG().events.filter(e => e.bot).length) >= 6);
    ok('Bot: keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ---------- Boss-Level und Einstufung ---------- */
  {
    const { ctx, p } = await newPage();
    const n = await p.evaluate(() => { for (let i = 1; i <= T.LEVELS.length; i++) { const c = T.levelCfg(i); if (!c.boss) continue; T.startGame(c); const G = T.getG(); if (T.active(G.st, G.cfg).c.type === 'leg') return i; } return 0; });
    ok('Boss: Level mit Leg-Stufe gefunden', n > 0, String(n));
    if (n) {
      await p.evaluate(() => { const G = T.getG(); G.ui.pm = {}; }); await act(p, 'g.mode', 'visit');
      const r0 = await rest(p);
      // Rest auf 60 bringen und mit 20 eine Doppel-Chance erzeugen
      let r = r0;
      while (r > 60 + 180) { await act(p, 'g.chip', '180'); r = await rest(p); }
      if (r > 60) { await digits(p, r - 60); }
      if (await p.locator('.dbl-row').count()) await p.locator('.dbl-row .dq').first().click();
      await wait(p);
      if (await p.locator('.deck .mult-row').count()) await act(p, 'g.mode', 'visit');
      await digits(p, 20);
      ok('Boss: Inline-Abfrage in der Leg-Stufe', await rowKeys(p) === '0,1,2', 'Rest ' + await rest(p) + ' ' + await rowKeys(p));
    }
    ok('Boss: keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }
  {
    const { ctx, p } = await newPage();
    await act(p, 'nav', 'train'); await act(p, 'setup', 'placement'); await act(p, 'setupGo'); await wait(p, 200);
    if (await p.locator('.deck .mult-row').count()) await act(p, 'g.mode', 'visit');
    for (const v of ['60', '60', '60', '60', '60', '60', '45']) await act(p, 'g.chip', v);
    await digits(p, 56);
    ok('Einstufung: Inline-Abfrage 56 von 96 → 0..1', await rowKeys(p) === '0,1', await rowKeys(p));
    await p.locator('.dbl-row [data-dd="0"]').click(); await wait(p);
    ok('Einstufung: Rest 40 danach', await rest(p) === 40);
    ok('Einstufung: keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ---------- UX-06: Backspace/Undo getrennt, Wiederherstellen ---------- */
  {
    const { ctx, p } = await newPage();
    await start501(p);
    await act(p, 'g.digit', 4); await act(p, 'g.digit', 5);
    const del = async () => p.evaluate(() => { const k = document.querySelector('.deck [data-act="g.del"]'); return { aria: k.getAttribute('aria-label'), icon: (k.querySelector('use') || {}).getAttribute && k.querySelector('use').getAttribute('href'), ul: (k.querySelector('.ul') || {}).textContent || '' }; });
    let d = await del();
    ok('Backspace: Taste löscht Ziffer (Icon + Label)', d.aria === 'Ziffer löschen' && d.icon === '#i-backspace', JSON.stringify(d));
    await act(p, 'g.del');
    ok('Backspace: eine Ziffer gelöscht', await p.evaluate(() => T.getG().ui.entry) === '4' && !(await p.evaluate(() => T.getG().events.length)));
    await act(p, 'g.del');
    await act(p, 'g.chip', '60');
    d = await del();
    ok('Undo: Taste zeigt den Wert, der zurückgenommen wird', d.icon === '#i-undo' && d.ul === '60' && /60/.test(d.aria), JSON.stringify(d));
    await act(p, 'g.del');
    ok('Undo: Aufnahme zurückgenommen + Toast', await rest(p) === 501 && /60 zurückgenommen/.test(await toastTxt(p)), await toastTxt(p));
    await p.locator('#layer .toast button').click(); await wait(p);
    ok('Wiederherstellen: Aufnahme wieder da', await rest(p) === 441 && await p.evaluate(() => T.getG().events.length) === 1);
    await act(p, 'g.undo').catch(() => act(p, 'g.del'));
    await act(p, 'g.chip', '45');
    ok('Wiederherstellen verfällt nach neuer Eingabe', await p.evaluate(() => T.getG().redo == null) && await rest(p) === 456);
    // UX-08: geworfener Wert groß
    await act(p, 'g.chip', '45');
    ok('UX-08: geworfener Wert wird eingeblendet', /−45/.test(await p.locator('.rest-wrap .tflash').textContent().catch(() => '')));
    await act(p, 'g.chip', '100');
    ok('UX-08: bei Ton+ zeigt der Moment den Wert (keine Doppel-Einblendung)', await p.locator('#layer .moment.m-ton').count() === 1 && !(await p.locator('.rest-wrap .tflash').count()));
    ok('T20: Rest per aria-live angesagt', /Rest 311/.test(await p.locator('#srlive').textContent()), await p.locator('#srlive').textContent());
    ok('UX-06: keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }
  /* Undo im Match mit Wiederherstellen (inkl. Bot-Aufnahmen) */
  {
    const { ctx, p } = await newPage();
    await startMatch(p, [{ nm: 'Du', k: 'me' }, { nm: 'Bot', k: 'bot', avg: 50 }]);
    await act(p, 'g.chip', '100');
    for (let i = 0; i < 40 && await p.evaluate(() => T.getG().st.cur !== 0 || !!T.getG().ui.hold); i++) await wait(p, 100);
    const n = await p.evaluate(() => T.getG().events.length);
    await act(p, 'g.del');   // Bot fertig, ich bin dran: Die Rück-Taste ohne Eingabe nimmt zurück (vorher hing es am Takt, welches Feld gerade zu sehen war)
    ok('Match-Undo: eigene Aufnahme samt Bot zurück', await p.evaluate(() => T.getG().events.length) === 0 && /Wiederherstellen/.test(await toastTxt(p)));
    await p.locator('#layer .toast button').click(); await wait(p, 300);
    ok('Match-Wiederherstellen: alle Events wieder da', await p.evaluate(() => T.getG().events.length) === n, String(n));
    ok('Match-Undo: keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ---------- UX-09: Großanzeige ---------- */
  {
    const { ctx, p } = await newPage();
    await start501(p);
    for (const v of ['180', '180', '41']) await act(p, 'g.chip', v);
    await act(p, 'g.mode', 'dart'); await act(p, 'g.num', 1);      // Rest 99, noch 2 Darts: T19 · 10 jetzt, D16 nächste Aufnahme
    await p.locator('.x01 .rest').click(); await wait(p);
    const bv = await p.evaluate(() => ({ rest: (document.querySelector('.bv-rest') || {}).textContent, co: Array.from(document.querySelectorAll('.bv-co span')).map(s => s.textContent).join(' '), l: Array.from(document.querySelectorAll('.bv-co em')).map(s => s.textContent).join(' '), h: document.querySelector('.bv-rest') && document.querySelector('.bv-rest').getBoundingClientRect().height }));
    ok('Großanzeige: Rest groß + Profi-Weg mit „jetzt“/„nächste“', bv.rest === '99' && /T19 10 D16/.test(bv.co) && /jetzt/.test(bv.l) && /nächste/.test(bv.l) && bv.h > 200, JSON.stringify(bv));
    await p.screenshot({ path: SHOT + 'big-dark.png' });
    await p.keyboard.press('Escape'); await wait(p);
    ok('Großanzeige: Escape schließt', !(await p.locator('.bigview').count()) && await p.locator('.deck').isVisible());
    await p.locator('.x01 .rest').click(); await wait(p);
    ok('Großanzeige: wieder offen', await p.locator('.bigview').isVisible());
    await p.locator('.bigview').click(); await wait(p);
    ok('Großanzeige: zu', !(await p.locator('.bigview').count()));
    await ctx.close();
  }
  {
    const { ctx, p } = await newPage({ viewport: { width: 844, height: 390 } });
    await startMatch(p, [{ nm: 'Du', k: 'me' }, { nm: 'Anna', k: 'guest' }]);
    await p.locator('.pcard.on .pr').click(); await wait(p);
    ok('Großanzeige Match quer: Gegner sichtbar', await p.locator('.bv-opp').isVisible() && /Anna/.test(await p.locator('.bv-opp').textContent()));
    await p.screenshot({ path: SHOT + 'big-match-landscape-dark.png' });
    await p.locator('.bigview').click(); await wait(p);
    // Long-Press = Triple im Querformat
    await act(p, 'g.mode', 'dart');
    const r = await p.locator(sel('g.num', 20)).first().boundingBox();
    await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await p.mouse.down(); await wait(p, 520); await p.mouse.up(); await wait(p, 300);
    ok('Quer: Lang drücken = Triple', (await lastEv(p) || {}).seg === 'T20', JSON.stringify(await lastEv(p)));
    ok('Quer: keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ---------- UX-14: personalisierte Schnelltasten ---------- */
  {
    const { ctx, p } = await newPage();
    const chips = () => p.evaluate(() => Array.from(document.querySelectorAll('.deck .chips button')).map(b => b.dataset.arg || b.textContent.trim()).join(','));
    await start501(p);
    ok('Chips: Start-Set ohne Historie (stark)', await chips() === '26,41,45,60,81,85,100,140,180,Bust', await chips());
    await p.evaluate(() => { T.getS().profile.placement = { avg: 30, ts: Date.now(), start: 2, d16: 10 }; T.commit(); T.render(); });
    ok('Chips: Start-Set nach Einstufung (Ø 30)', (await chips()).startsWith('5,9,12,15,20,26,30,45,60'), await chips());
    await p.evaluate(() => {
      const S = T.getS(), now = Date.now();
      for (let i = 0; i < 4; i++) S.sessions.push({ id: 'pb' + i, ts: now - i * 864e5, mode: 'x01', n: null, t: '501', sm: { d: 30, p: 500, pd: 30 }, v: Array.from({ length: 12 }, (_, j) => ({ s: j % 3 ? 57 : 22, d: 3, r: 400 })), res: { value: null, stars: null, passed: null, label: 'x', ab: 0 } });
      T.commit(); T.render();
    });
    const c = await chips();
    ok('Chips: häufigste eigene Aufnahmen (57, 22)', c.split(',').includes('57') && c.split(',').includes('22') && c.endsWith('Bust'), c);
    for (const v of ['180', '180', '41']) await p.evaluate(v => T.ACT['g.chip'](v), v);
    await wait(p, 300);
    const fin = await p.evaluate(() => Array.from(document.querySelectorAll('.deck .chips button')).map(b => b.className.replace(/\bsub\b/, '').trim() + ':' + b.dataset.arg + (b.querySelector('small') ? '/' + b.querySelector('small').textContent : '')));
    ok('Chips im Finish: „Rest“ zuerst, Setup-Werte des Profi-Wegs, eigene Werte', fin[0] === 'co:100/Check' && fin.includes('setup:60/D20') && fin.includes(':57') && fin.includes(':22'), fin.join(' '));
    await p.screenshot({ path: SHOT + 'chips-finish-dark.png' });
    await ctx.close();
  }

  /* ---------- UX-07: Momente (dezent, blockieren nie) ---------- */
  {
    const { ctx, p } = await newPage();
    await start501(p);
    await act(p, 'g.chip', '180');
    ok('Moment 180 eingeblendet', await p.locator('#layer .moment.m-180').count() === 1 && /Maximum/.test(await p.locator('#layer .moment').textContent()));
    ok('Moment blockiert nicht (pointer-events none)', await p.evaluate(() => getComputedStyle(document.querySelector('#layer .moment')).pointerEvents) === 'none');
    await p.screenshot({ path: SHOT + 'moment-180-dark.png' });
    await act(p, 'g.chip', '60');
    ok('Moment: Tipp schließt sofort, Eingabe zählt', !(await p.locator('#layer .moment').count()) && await rest(p) === 261);
    await act(p, 'g.chip', '100');
    ok('Moment Ton+', await p.locator('#layer .moment.m-ton').count() === 1);
    await setSet(p, { moments: false });
    await digits(p, 140);
    ok('Momente aus: nichts eingeblendet', !(await p.locator('#layer .moment').count()));
    await ctx.close();
  }
  {
    const { ctx, p } = await newPage({ reducedMotion: 'reduce' });
    await start501(p);
    await act(p, 'g.chip', '180');
    const an = await p.evaluate(() => { const m = document.querySelector('#layer .mo-band'); return m ? getComputedStyle(m).animationName : 'fehlt'; });
    ok('Reduzierte Bewegung: Moment ohne Animation', an === 'none', an);
    await ctx.close();
  }

  /* ---------- F01: Caller (Mock speechSynthesis) ---------- */
  {
    const { ctx, p } = await newPage();
    const said = () => p.evaluate(() => window.__said.map(s => s.text));
    await setSet(p, { caller: 'rest', callerLang: 'de', autoDart: false });
    await start501(p);
    await act(p, 'g.chip', '180');
    let s = await said();
    ok('Caller: 180 auf Deutsch', s[0] === 'Einhundertachtzig!', s.join(' | '));
    ok('Caller: Sprache de-DE + gewählte Stimme', await p.evaluate(() => window.__said[0].lang === 'de-DE' && window.__said[0].voice === 'anna-de'));
    await digits(p, 0);
    ok('Caller: „Kein Score“', (await said()).includes('Kein Score'));
    await act(p, 'g.chip', '180');
    s = await said();
    ok('Caller: Score + Rest „Du brauchst 141“', s.slice(-2).join(' | ') === 'Einhundertachtzig! | Du brauchst 141', s.join(' | '));
    await act(p, 'g.bust'); await wait(p);
    if (await p.locator('.dbl-row').count()) await p.locator('.dbl-row .dq').first().click();
    await wait(p);
    ok('Caller: Bust', (await said()).includes('Bust'));
    await setSet(p, { caller: 'score' });
    await digits(p, 101);
    if (await p.locator('.dbl-row').count()) await p.locator('.dbl-row .dq').first().click();
    await wait(p);
    s = await said();
    ok('Caller „Score“: Zahl ohne Rest-Ansage', s[s.length - 1] === '101', s.slice(-2).join(' | '));
    await act(p, 'g.mode', 'visit');
    await digits(p, 40);
    await p.locator('.dbl-row [data-cd="1"]').click(); await wait(p, 400);
    ok('Caller: Game shot', (await said()).slice(-1)[0] === 'Game shot!', (await said()).slice(-2).join(' | '));
    await ctx.close();
  }
  {
    const { ctx, p } = await newPage();
    await setSet(p, { caller: 'rest', callerLang: 'en' });
    await startMatch(p, [{ nm: 'Du', k: 'me' }, { nm: 'Anna', k: 'guest' }]);
    await act(p, 'g.chip', '180');
    await act(p, 'g.chip', '180');
    await act(p, 'g.chip', '180');
    const s = await p.evaluate(() => window.__said.map(x => x.text + '@' + x.lang));
    ok('Caller EN: One hundred and eighty, en-GB', s[0] === 'One hundred and eighty!@en-GB', s.join(' | '));
    await act(p, 'g.chip', '180');
    await act(p, 'g.chip', '60');
    const s2 = await p.evaluate(() => window.__said.map(x => x.text));
    ok('Caller Match: Name des Nächsten bei der Rest-Ansage', s2[s2.length - 1] === 'Anna, you require 141', s2.join(' | '));
    await setSet(p, { caller: 'off' });
    const n = s2.length;
    await act(p, 'g.chip', '60');
    ok('Caller aus: keine Ansage', await p.evaluate(() => window.__said.length) === n);
    await ctx.close();
  }

  /* ---------- F01 Stufe 2: eigene Aufnahmen (Mock MediaRecorder) ---------- */
  {
    const { ctx, p } = await newPage({}, null, PWA);   // Aufnahme-Code steckt nur in der PWA-Variante
    ok('Aufnahmen: in der PWA verfügbar', await p.evaluate(() => T.REC.on) === true);
    await setSet(p, { caller: 'score' });
    await act(p, 'nav', 'settings'); await wait(p, 300);
    await act(p, 'rec.open'); await wait(p, 300);
    ok('Aufnahmen: Assistent startet bei „180“', /180/.test(await p.locator('.rec-now .num').textContent()));
    await act(p, 'rec.toggle'); await wait(p, 100);
    ok('Aufnahmen: läuft', await p.locator('.rec-now.on').count() === 1);
    await p.screenshot({ path: SHOT + 'rec-dark.png' });
    await act(p, 'rec.toggle'); await wait(p, 400);
    ok('Aufnahmen: gespeichert, Assistent springt zur nächsten Zahl', await p.evaluate(() => T.REC.keys.has('180')) && /140/.test(await p.locator('.rec-now .num').textContent()));
    const stored = await p.evaluate(() => new Promise(res => { const r = indexedDB.open('oche-calls', 1); r.onsuccess = () => { const q = r.result.transaction('calls').objectStore('calls').get('180'); q.onsuccess = () => res(!!(q.result && q.result.blob && q.result.blob.size)); }; }));
    ok('Aufnahmen: liegt in IndexedDB (nicht im Spielstand)', stored && !(await p.evaluate(() => JSON.stringify(T.getS()).includes('RIFF'))));
    await act(p, 'rec.pick', '180'); await act(p, 'rec.play'); await wait(p, 200);
    ok('Aufnahmen: abspielen', await p.evaluate(() => window.__plays.length) === 1);
    await act(p, 'closeSheet').catch(() => {});
    await p.keyboard.press('Escape'); await wait(p, 200);
    await start501(p);
    await act(p, 'g.chip', '180'); await wait(p, 300);
    ok('Caller nutzt eigene Aufnahme statt TTS', await p.evaluate(() => window.__plays.length) === 2 && !(await p.evaluate(() => window.__said.some(s => /Einhundertachtzig/.test(s.text)))));
    await act(p, 'g.chip', '60'); await wait(p, 200);
    ok('Caller: ohne Aufnahme → TTS-Fallback', await p.evaluate(() => window.__said.some(s => s.text === '60')));
    await act(p, 'g.close'); await p.locator('.dlg .btn.danger').click(); await wait(p, 300);
    await p.evaluate(() => T.ACT.nav('settings')); await wait(p, 300);
    await act(p, 'rec.open'); await act(p, 'rec.pick', '180'); await act(p, 'rec.del'); await wait(p, 300);
    ok('Aufnahmen: löschen', !(await p.evaluate(() => T.REC.keys.has('180'))));
    ok('Aufnahmen: keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }
  {
    // PWA-Variante: Ansagen separat sichern (Download)
    const { ctx, p } = await newPage({ acceptDownloads: true }, null, PWA);
    await act(p, 'nav', 'settings'); await wait(p, 300);
    await act(p, 'rec.open'); await act(p, 'rec.toggle'); await wait(p, 50); await act(p, 'rec.toggle'); await wait(p, 300);
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }).catch(() => null), act(p, 'rec.export')]);
    ok('Aufnahmen sichern (PWA): eigene Datei', dl && /^dartpath-ansagen-\d{4}-\d{2}-\d{2}\.json$/.test(dl.suggestedFilename()), dl ? dl.suggestedFilename() : 'kein Download');
    await ctx.close();
  }
  {
    const { ctx, p } = await newPage({}, () => { window.claude = { use: async n => null }; });
    await act(p, 'nav', 'settings'); await wait(p, 300);
    ok('Artifact: Aufnahmen ausgeblendet', !(await p.locator('[data-act="rec.open"]').count()) && await p.evaluate(() => T.REC.on) === false);
    await ctx.close();
  }

  /* ---------- B8: Backup im Artifact ---------- */
  {
    const { ctx, p } = await newPage({}, () => { window.__saves = []; window.claude = { use: async n => n === 'downloads' ? { save: async o => { window.__saves.push(o); } } : null }; });
    await act(p, 'nav', 'settings'); await wait(p, 300);
    ok('B8: Backup-Knopf sichtbar', /Backup speichern/.test(await p.locator('[data-act="backupExport"]').textContent()));
    ok('B8: save erst auf Klick', await p.evaluate(() => window.__saves.length) === 0);
    await act(p, 'backupExport'); await wait(p, 300);
    const sv = await p.evaluate(() => window.__saves.map(o => ({ f: o.filename, ok: (() => { try { return !!JSON.parse(o.data).profile; } catch (e) { return false; } })() })));
    ok('B8: dl.save mit Dateiname und Daten', sv.length === 1 && /^dartpath-backup-\d{4}-\d{2}-\d{2}\.json$/.test(sv[0].f) && sv[0].ok, JSON.stringify(sv));
    await ctx.close();
  }
  {
    const { ctx, p } = await newPage({}, () => { window.claude = { use: async n => n === 'downloads' ? { save: async () => { throw new Error('nein'); } } : null }; });
    await act(p, 'nav', 'settings'); await wait(p, 300);
    await act(p, 'backupExport'); await wait(p, 300);
    ok('B8: Fehler beim Speichern → Hinweis, kein Absturz', (await toastTxt(p)).length > 0 && !p.errs.length, await toastTxt(p));
    await ctx.close();
  }
  {
    const { ctx, p } = await newPage({ permissions: ['clipboard-read', 'clipboard-write'] }, () => { window.claude = { use: async () => null }; });
    await act(p, 'nav', 'settings'); await wait(p, 300);
    const lbl = await p.locator('[data-act="backupExport"]').textContent();
    await act(p, 'backupExport'); await wait(p, 300);
    const clip = await p.evaluate(() => navigator.clipboard.readText().catch(() => ''));
    ok('B8: downloads = null → Zwischenablage', /kopieren/i.test(lbl) && /"profile"/.test(clip), lbl);
    await ctx.close();
  }
  {
    const fs = require('fs');
    const art = fs.readFileSync(path.join(__dirname, '..', 'dist', 'artifact.html'), 'utf8'), pwa = fs.readFileSync(path.join(__dirname, '..', 'dist', 'pwa-src.html'), 'utf8');
    ok('B8: Download-Code nur in der PWA-Variante', !/\.download\s*=/.test(art) && /\.download\s*=/.test(pwa));
  }

  /* ---------- B7 / T20: Farbenblind, Fokus-Trap ---------- */
  {
    const { ctx, p } = await newPage();
    const hit0 = await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--hit').trim());
    await act(p, 'nav', 'settings'); await wait(p, 300);
    await p.locator('[data-act="setPref"][data-arg="cb=true"]').click(); await wait(p, 200);
    const r = await p.evaluate(() => ({ cb: document.documentElement.dataset.cb, hit: getComputedStyle(document.documentElement).getPropertyValue('--hit').trim() }));
    ok('Farbenblind-Modus: Blau/Orange', r.cb === '1' && r.hit !== hit0, JSON.stringify(r) + ' vorher ' + hit0);
    await p.screenshot({ path: SHOT + 'settings-dark.png', fullPage: true });
    await act(p, 'nav', 'train'); await wait(p, 200);
    const opener = p.locator(sel('setup', 'x01')).first();
    await opener.focus(); await p.keyboard.press('Enter'); await wait(p, 300);
    let inside = true;
    for (let i = 0; i < 25; i++) { await p.keyboard.press(i % 7 === 6 ? 'Shift+Tab' : 'Tab'); inside = inside && await p.evaluate(() => !!document.activeElement.closest('#layer .sheet')); }
    ok('Fokus-Trap: Tab bleibt im Sheet', inside);
    await p.keyboard.press('Escape'); await wait(p, 300);
    ok('Fokus kehrt zum Auslöser zurück', await p.evaluate(() => document.activeElement && document.activeElement.dataset.act === 'setup' && document.activeElement.dataset.arg === 'x01'));
    ok('B7: keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ---------- Alte Spielstände (Phase A) laden weiter ---------- */
  {
    const snap = { ver: 1, cfg: { mode: 'x01', type: 'leg', src: 'free', title: '501', params: { start: 501, maxDarts: 0, doubleOut: true, input: 'visit' } }, events: [{ k: 'visit', s: 60 }, { k: 'visit', s: 20, dd: 1 }, { k: 'dart', seg: 'T20' }], mode: 'dart', manual: true, t0: Date.now() };
    const { ctx, p } = await newPage({}, { fn: s => { if (!sessionStorage.getItem('x')) { localStorage.setItem('oche.v1.game', JSON.stringify(s)); sessionStorage.setItem('x', 1); } }, arg: snap });
    const r = await p.evaluate(() => { const G = T.getG(); return G && { route: T.getRoute(), rem: T.active(G.st, G.cfg).st.rem, dd: G.events[1].dd, dart: !!document.querySelector('.deck .mult-row') }; });
    ok('Alter Spielstand (Phase A, manueller Dart-Modus) lädt', r && r.route === 'game' && r.rem === 361 && r.dd === 1 && r.dart, JSON.stringify(r));
    ok('Alter Spielstand: keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  await b.close();
  console.log(R.join('\n'));
  const f = R.filter(r => r.startsWith('FAIL')).length;
  console.log(f ? f + ' FAIL von ' + R.length : 'ALLE PASS (' + R.length + ')');
  process.exit(f ? 1 : 0);
})().catch(e => { console.log(R.join('\n')); console.log('ABBRUCH ' + e.message); process.exit(1); });

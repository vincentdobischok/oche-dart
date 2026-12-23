/*<pwa>*/
/* =========================================================
   ZURÜCK-TASTE UND -GESTE (Phase J, nur PWA)
   Der Verlauf des Browsers bildet nur die Tiefe der App ab: Start 0, Tab-Seite 1, Setup/Spiel/Ergebnis 2, offenes Blatt +1. Jeder Eintrag trägt
   seine Tiefe {oche: n}. Geht die App tiefer, kommen Einträge dazu; geht sie selbst zurück (Knopf, Tab), wird still zurückgeblättert – der Verlauf
   wächst also nie über die tiefste Stelle. Kommt „Zurück“ von außen, geht die App genau EINEN Schritt zurück und gleicht den Verlauf wieder an.
   Chrome überspringt beim Zurück-Knopf Einträge, die ohne Antippen angelegt wurden (sonst könnte eine Seite den Nutzer festhalten), und zählt nach jedem
   Zurück neu. Deshalb kommen neue Einträge nur nach einem echten Tipp dazu (BK.hand). Muss die App nach einem „Zurück“ wieder tiefer stehen (Nachfrage im
   Spiel), blättert sie in den noch vorhandenen Eintrag vor (BK.top); fehlt danach einer, holt ihn der nächste Tipp nach. So verlässt auch mehrfaches Zurück
   ohne Berührung kein laufendes Spiel.
   „Vorwärts“ hat keine Bedeutung und wird still zurückgenommen. Auf „Start“ ohne offenes Blatt verlässt „Zurück“ die App wie gewohnt.
   Im Artifact gibt es das nicht: Dort läuft die Seite in einem Sandbox-iframe, dessen Einträge im Verlauf der umgebenden Seite landen. Auch
   eingebettet in eine fremde Seite bleibt es aus.
   ========================================================= */
const BK = { on: false, i: 0, top: 0, hand: true, to: null, t: null, miss: 0, q: false };
const bkBox = () => !!$('#layer > .sheet, #layer > .dlg');
function bkDepth() {
  const d = route === 'home' ? 0 : route === 'welcome' ? (OB ? OB.step : 0) : route === 'school' ? schDepth() : route === 'game' ? (G ? (G.cfg.mode === 'tech' ? schDepth() + 1 : 2) + (G.ui.big || G.ui.ask ? 1 : 0) : 0) : route === 'result' && RES && RES.cfg.mode === 'tech' ? schDepth() + 1 : route === 'result' || (route === 'play' && playStep !== 'pick') ? 2 : 1;
  return d + (bkBox() ? 1 : 0);
}
const bkIdx = () => { const s = history.state; return isObj(s) && Number.isInteger(s.oche) && s.oche >= 0 && s.oche < 20 ? s.oche : null; };
/* Ein Schritt zurück – dieselben Wege wie Escape, Zurück-Pfeil und Beenden */
function bkStep() {
  if (bkBox()) closeLayer();                               // auch die Nachfrage im Spiel: zählt als „weiterspielen“
  else if (route === 'game' && G) { if (G.ui.big) ACT['g.big'](); else if (G.ui.ask) cancelAsk(); else askAbort(); }
  else if (route === 'welcome') { if (OB && OB.step > 0) ACT['ob.back'](); }
  else if (route === 'play' && playStep !== 'pick') openPick(MPS && MPS.gm);
  else if (route === 'school') schBack();
  else if (route === 'result' && RES && RES.cfg.mode === 'tech') schReturn(RES.cfg.params.k);
  else if (route === 'result' && RES && RES.cfg.type !== 'match' && RES.cfg.type !== 'party' && RES.cfg.mode !== 'placement') go(RES.cfg.src === 'level' ? 'path' : 'train');
  else if (route !== 'home') go('home');
}
/* Still zu Eintrag n blättern; bleibt das Ereignis aus, nach 1 s noch einmal prüfen */
function bkGo(n) {
  BK.to = n; history.go(n - BK.i);
  clearTimeout(BK.t); BK.t = setTimeout(() => { if (BK.to == null) return; if (n > BK.i) BK.top = BK.i; BK.to = null; BK.miss++; const i = bkIdx(); if (i != null) BK.i = i; bkNow(); }, 1000);
}
/* Verlauf an die Tiefe der App angleichen */
function bkNow() {
  BK.q = false;
  if (!BK.on || BK.to != null) return;                     // Blättern läuft noch: danach geht es weiter
  const d = bkDepth();
  try {
    if (BK.i < d && !BK.hand) { if (BK.top > BK.i) bkGo(Math.min(d, BK.top)); return; }
    while (BK.i < d) { history.pushState({ oche: BK.i + 1 }, ''); BK.top = ++BK.i; }
    if (BK.i > d) {
      if (BK.miss > 2) { history.replaceState({ oche: d }, ''); BK.i = d; BK.miss = 0; return; }   // Browser blättert nicht: Eintrag umwidmen statt endlos versuchen
      bkGo(d);
    }
  } catch (e) { BK.on = false; }                           // Verlauf gesperrt oder gedrosselt: App läuft ohne Zurück-Taste weiter
}
/* Gesammelt am Ende des Schritts: closeLayer() + go() ergeben zusammen nur eine Änderung */
function bkSync() { if (BK.on && !BK.q) { BK.q = true; queueMicrotask(bkNow); } }
function bkPop() {
  let i = bkIdx();
  const was = BK.i, own = BK.to;
  if (i == null) {                                         // neuer Eintrag durch einen Link mit # (z. B. QR-Code): kein „Zurück“
    if (ACCT_ON) frHash();                                 // Code lesen, bevor der Eintrag verlassen wird
    BK.to = null; clearTimeout(BK.t); BK.i = BK.top = was + 1;
    try { history.replaceState({ oche: BK.i }, ''); } catch (e) { BK.on = false; }
    bkNow(); return;
  }
  BK.i = i; BK.top = Math.max(BK.top, i); BK.to = null; BK.hand = false; clearTimeout(BK.t);
  if (own != null) BK.miss = 0;
  if (i < (own != null ? own : was)) bkStep();
  bkNow();
}
function bkStart() {
  try { BK.on = !IS_ARTIFACT && window.top === window.self && typeof history.pushState === 'function'; } catch (e) { BK.on = false; }
  if (!BK.on) return;
  const i = bkIdx();
  if (i == null) { try { history.replaceState({ oche: 0 }, ''); } catch (e) { BK.on = false; return; } }
  BK.i = BK.top = i || 0;                                  // nach dem Neuladen steht die Tiefe noch im Eintrag
  window.addEventListener('popstate', bkPop);
  window.addEventListener('hashchange', () => { if (bkIdx() == null) bkPop(); });
  // Nach dem Tipp: erst die App reagieren lassen, dann fehlende Einträge nachholen. Escape zählt für den Browser nicht als Berührung.
  const hand = e => { if (e.isTrusted && e.key !== 'Escape') { BK.hand = true; setTimeout(bkSync, 0); } };
  for (const ev of ['click', 'keydown']) document.addEventListener(ev, hand, true);
  new MutationObserver(bkSync).observe($('#layer'), { childList: true });
  bkSync();
}
/*</pwa>*/

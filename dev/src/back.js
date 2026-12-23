/*<pwa>*/
/* =========================================================
   ZURÜCK-TASTE UND -GESTE (Phase J, nur PWA)
   Der Verlauf des Browsers bildet nur die Tiefe der App ab: Start 0, Tab-Seite 1, Setup/Spiel/Ergebnis 2, offenes Blatt +1. Jeder Eintrag trägt
   seine Tiefe {oche: n}. Geht die App tiefer, kommen Einträge dazu; geht sie selbst zurück (Knopf, Tab), wird still zurückgeblättert – der Verlauf
   wächst also nie über die tiefste Stelle. Kommt „Zurück“ von außen, geht die App genau EINEN Schritt zurück und gleicht den Verlauf wieder an.
   „Vorwärts“ hat keine Bedeutung und wird still zurückgenommen. Auf „Start“ ohne offenes Blatt verlässt „Zurück“ die App wie gewohnt.
   Im Artifact gibt es das nicht: Dort läuft die Seite in einem Sandbox-iframe, dessen Einträge im Verlauf der umgebenden Seite landen. Auch
   eingebettet in eine fremde Seite bleibt es aus.
   ========================================================= */
const BK = { on: false, i: 0, to: null, t: null, miss: 0, q: false };
const bkBox = () => !!$('#layer > .sheet, #layer > .dlg');
function bkDepth() {
  const d = route === 'home' ? 0 : route === 'welcome' ? (OB ? OB.step : 0) : route === 'game' ? (G ? 2 + (G.ui.big || G.ui.ask ? 1 : 0) : 0) : route === 'result' || (route === 'play' && playStep !== 'pick') ? 2 : 1;
  return d + (bkBox() ? 1 : 0);
}
const bkIdx = () => { const s = history.state; return isObj(s) && Number.isInteger(s.oche) && s.oche >= 0 && s.oche < 20 ? s.oche : null; };
/* Ein Schritt zurück – dieselben Wege wie Escape, Zurück-Pfeil und Beenden */
function bkStep() {
  if (bkBox()) closeLayer();                               // auch die Nachfrage im Spiel: zählt als „weiterspielen“
  else if (route === 'game' && G) { if (G.ui.big) ACT['g.big'](); else if (G.ui.ask) cancelAsk(); else askAbort(); }
  else if (route === 'welcome') { if (OB && OB.step > 0) ACT['ob.back'](); }
  else if (route === 'play' && playStep !== 'pick') openPick(MPS && MPS.gm);
  else if (route === 'result' && RES && RES.cfg.type !== 'match' && RES.cfg.type !== 'party' && RES.cfg.mode !== 'placement') go(RES.cfg.src === 'level' ? 'path' : 'train');
  else if (route !== 'home') go('home');
}
/* Verlauf an die Tiefe der App angleichen */
function bkNow() {
  BK.q = false;
  if (!BK.on || BK.to != null) return;                     // Blättern läuft noch: danach geht es weiter
  const d = bkDepth();
  try {
    while (BK.i < d) { history.pushState({ oche: BK.i + 1 }, ''); BK.i++; }
    if (BK.i > d) {
      if (BK.miss > 2) { history.replaceState({ oche: d }, ''); BK.i = d; BK.miss = 0; return; }   // Browser blättert nicht: Eintrag umwidmen statt endlos versuchen
      BK.to = d; history.go(d - BK.i);
      clearTimeout(BK.t); BK.t = setTimeout(() => { if (BK.to == null) return; BK.to = null; BK.miss++; const i = bkIdx(); if (i != null) BK.i = i; bkNow(); }, 1000);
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
    BK.to = null; clearTimeout(BK.t); BK.i = was + 1;
    try { history.replaceState({ oche: BK.i }, ''); } catch (e) { BK.on = false; }
    bkNow(); return;
  }
  BK.i = i; BK.to = null; clearTimeout(BK.t);
  if (own != null) BK.miss = 0;
  if (i < (own != null ? own : was)) bkStep();
  bkNow();
}
function bkStart() {
  try { BK.on = !IS_ARTIFACT && window.top === window.self && typeof history.pushState === 'function'; } catch (e) { BK.on = false; }
  if (!BK.on) return;
  const i = bkIdx();
  if (i == null) { try { history.replaceState({ oche: 0 }, ''); } catch (e) { BK.on = false; return; } }
  BK.i = i || 0;                                           // nach dem Neuladen steht die Tiefe noch im Eintrag
  window.addEventListener('popstate', bkPop);
  window.addEventListener('hashchange', () => { if (bkIdx() == null) bkPop(); });
  new MutationObserver(bkSync).observe($('#layer'), { childList: true });
  bkSync();
}
/*</pwa>*/

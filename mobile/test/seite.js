/* Rauchtest, Teil in der App: Läuft in der WebView und bedient die Oberfläche nur über echte Knöpfe.
   Liefert rauch(schritt) → Text (JSON). Gesteuert von android.mjs (Entwickler-Schnittstelle der Testfassung) und ios.mjs (nur Debug-Bau im Simulator). */
async function rauch(schritt) {
  const wait = ms => new Promise(r => setTimeout(r, ms)), route = () => document.body.dataset.route;
  const sicht = s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length && !e.disabled);
  const bis = async (f, was, ms = 20000) => { for (let t = 0; t < ms; t += 50) { const x = f(); if (x) return x; await wait(50); } throw new Error('Zeit abgelaufen: ' + was + ' (Seite: ' + route() + ')'); };
  const tipp = async s => { (await bis(() => sicht(s)[0], s)).click(); await wait(450); };
  const stand = () => { const d = JSON.parse(localStorage.getItem('oche.v1') || '{}'), g = JSON.parse(localStorage.getItem('oche.v1.game') || 'null'); return { route: route(), spiele: (d.sessions || []).length, eingerichtet: !!(d.profile && d.profile.ob), offen: g && g.events ? g.events.length : 0, blatt: sicht('#layer .sheet, #layer .dlg').length }; };
  const huelle = () => { const c = window.Capacitor; return { nativ: !!(c && c.isNativePlatform && c.isNativePlatform()), plattform: c && c.getPlatform(), bausteine: c ? ['App', 'Filesystem', 'Share', 'Haptics', 'SplashScreen', 'Keyboard', 'KeepAwake', 'TextToSpeech', 'SpeechRecognition'].filter(n => !c.isPluginAvailable(n)).concat(c.getPlatform() === 'ios' && !(c.Plugins && c.Plugins.Stimmen) ? ['Stimmen'] : []) : ['alle'] }; };
  const datei = async () => { const f = window.Capacitor.Plugins.Filesystem, r = await f.readFile({ path: 'stand/stand.json', directory: window.Capacitor.getPlatform() === 'ios' ? 'LIBRARY' : 'DATA', encoding: 'utf8' }); return JSON.parse(r.data); };
  const fragen = async () => { for (let i = 0; i < 4 && route() === 'game'; i++) { const k = sicht('[data-act="g.cd"], [data-act="g.dd"]'); if (!k.length) break; k[k.length - 1].click(); await wait(600); } };   // „Wie viele Darts auf Doppel?“
  let mehr = {};
  if (schritt === 'start') {
    await bis(route, 'Start der App');
    if (route() === 'welcome') await tipp('[data-act="ob.skip"]');
    await bis(() => route() === 'home' || route() === 'game', 'Startseite');
    const cs = getComputedStyle(document.documentElement); mehr = { huelle: huelle(), oben: cs.getPropertyValue('--safe-area-inset-top').trim(), unten: cs.getPropertyValue('--safe-area-inset-bottom').trim(), breite: innerWidth, hoehe: innerHeight, webview: (/(Chrome|AppleWebKit)\/[\d.]+/.exec(navigator.userAgent) || [])[0] };
  } else if (schritt === 'spielen') {   // ein Leg 501 allein bis zum Ergebnis
    await tipp('#nav [data-arg="home"]'); await tipp('[data-act="setup"][data-arg="x01"]'); await tipp('[data-act="setupGo"]'); await bis(() => route() === 'game', 'Spiel');
    for (const p of [100, 100, 100, 100, 61]) { for (const z of String(p)) { await tipp(`[data-act="g.digit"][data-arg="${z}"]`); } await tipp('[data-act="g.ok"]'); await fragen(); }
    // Unter Rest 41 schaltet die App selbst auf „Dart für Dart“ um: Doppel 20 beendet das Leg
    if (!sicht('[data-act="g.num"]').length) await tipp('[data-act="g.mode"]:not([aria-pressed="true"])'); await tipp('[data-act="g.mult"][data-arg="D"]'); await tipp('[data-act="g.num"][data-arg="20"]'); await fragen();
    await bis(() => route() === 'result', 'Ergebnis');
  } else if (schritt === 'beenden') {   // offenes Spiel beenden, zurück zur Startseite
    await tipp('[data-act="g.close"]'); await tipp('#layer .btn.danger'); await wait(600); if (route() === 'result') await tipp('#view .btn-row [data-act="nav"]'); if (route() !== 'home') await tipp('#nav [data-arg="home"]'); await bis(() => route() === 'home', 'Startseite');
  } else if (schritt === 'anfangen') {   // ein zweites Spiel, bleibt offen
    await tipp('#nav [data-arg="home"], [data-act="home"], [data-act="nav"][data-arg="home"]').catch(() => {}); await tipp('[data-act="setup"][data-arg="x01"]'); await tipp('[data-act="setupGo"]'); await bis(() => route() === 'game', 'Spiel');
    await tipp('[data-act="g.chip"][data-arg="60"]'); await tipp('[data-act="g.chip"][data-arg="45"]'); await wait(1500);
  } else if (schritt === 'leeren') {   // so, als hätte das System den Web-Speicher geräumt
    const d = await datei(); mehr = { datei: JSON.parse(d.k['oche.v1']).sessions.length }; localStorage.clear(); await wait(500); return JSON.stringify({ ok: true, ...mehr, leer: localStorage.length === 0 });
  } else if (schritt === 'datei') { await bis(() => true, ''); const d = await datei(); mehr = { datei: JSON.parse(d.k['oche.v1']).sessions.length }; }
  else if (schritt === 'einstellungen') { await tipp('[data-act="nav"][data-arg="settings"]'); mehr = { text: document.querySelector('#view').innerText.slice(-600) }; if (window.Capacitor.Plugins.Stimmen) mehr.stimmen = (await window.Capacitor.Plugins.Stimmen.liste()).voices.length; }
  else if (schritt === 'recht') { (await bis(() => sicht('.lg-foot a')[1], 'Datenschutz')).click(); await wait(400); mehr = { titel: document.querySelector('.nv-doc h1').textContent }; }
  else if (schritt === 'warten') await wait(1200);
  return JSON.stringify({ ok: true, ...stand(), ...mehr });
}

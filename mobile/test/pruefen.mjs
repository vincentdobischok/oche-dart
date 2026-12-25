/* Rauchtest, Teil am Rechner: gemeinsamer Ablauf für Android und iPhone. geraet = {js(schritt), neustart(), bild(name), zurueck?, link?, vorn?} */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
export const SEITE = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'seite.js'), 'utf8');
export const warte = ms => new Promise(r => setTimeout(r, ms));
export async function ablauf(g, plattform) {
  let fehler = 0; const ok = (n, c, x) => { if (!c) fehler++; console.log(`${c ? 'PASS' : 'FAIL'} ${n}${c && x === undefined ? '' : ' – ' + JSON.stringify(x)}`); };
  let s = await g.js('start'); console.log('Gerät:', JSON.stringify(s)); await g.bild('1-start');
  ok('App startet in der Hülle', s.route === 'home' && s.huelle.nativ && s.huelle.plattform === plattform, s.huelle); ok('Alle Bausteine sind da', s.huelle.bausteine.length === 0, s.huelle.bausteine);
  s = await g.js('spielen'); ok('Ein Leg 501 gespielt und gespeichert', s.route === 'result' && s.spiele === 1, s); await g.bild('2-ergebnis');
  if (g.zurueck) { await g.zurueck(); s = await g.js('warten'); ok('Zurück vom Ergebnis: ein Schritt', s.route !== 'result', s.route); for (let i = 0; i < 3 && s.route !== 'home'; i++) { await g.zurueck(); s = await g.js('warten'); } }
  await g.neustart(); s = await g.js('start'); ok('Neustart: Stand ist da', s.spiele === 1 && s.eingerichtet, s);
  s = await g.js('anfangen'); ok('Zweites Spiel läuft', s.route === 'game' && s.offen >= 2, s); await g.bild('3-spiel');
  if (g.zurueck) { await g.zurueck(); s = await g.js('warten'); ok('Zurück im Spiel fragt nach', s.route === 'game' && s.blatt === 1, s); await g.zurueck(); s = await g.js('warten'); ok('Noch einmal Zurück: weiterspielen', s.route === 'game' && s.blatt === 0, s); }
  await warte(g.schnell ? 200 : 5000); s = await g.js('leeren'); ok('Zweite Sicherung liegt als Datei auf dem Gerät', s.datei === 1 && s.leer, s); await warte(g.schnell ? 200 : 12000);
  await g.neustart(); s = await g.js('start'); ok('Web-Speicher geleert: Spiele und laufendes Spiel kommen zurück', s.route === 'game' && s.spiele === 1 && s.offen >= 2, s); await g.bild('4-wiederhergestellt');
  await g.js('beenden'); s = await g.js('einstellungen'); ok('Einstellungen nennen Version und Baunummer', /\d+\.\d+\.\d+ \(\d+\)/.test(s.text), s.text.slice(-160)); if (plattform === 'ios') ok('Liste der Stimmen kommt an', s.stimmen >= 0, s.stimmen); await g.bild('5-einstellungen'); s = await g.js('recht'); ok('Datenschutz liegt in der App', /Datenschutz|Privacy/.test(s.titel), s.titel); await g.bild('6-datenschutz');
  if (g.zurueck) { await g.zurueck(); await g.zurueck(); s = await g.js('warten'); ok('Zurück: Rechtsseite zu, dann Start', s.route === 'home', s.route); await g.zurueck(); await warte(1500); ok('Zurück auf „Start“ legt die App in den Hintergrund', !await g.vorn()); await g.neustart(); await g.js('start'); }
  if (g.link) { await g.link('dartpath://m/12345678'); await warte(2500); s = await g.js('warten'); ok('Link dartpath:// öffnet „Mitspielen“', s.blatt === 1, s); await g.bild('7-link'); }
  console.log(fehler ? `${fehler} Fehler` : 'RAUCHTEST GRÜN'); return fehler;
}

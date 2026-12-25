/* Rauchtest auf einem Android-Gerät oder Emulator mit der Testfassung (Bauart „probe“).
   Aufruf: node mobile/test/android.mjs <apk> <ordner für Bilder>     (adb im Pfad, Node 24) */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ablauf, SEITE, warte } from './pruefen.mjs';
const [apk, bilder = 'bilder'] = process.argv.slice(2), ID = JSON.parse(fs.readFileSync(new URL('../app.json', import.meta.url), 'utf8')).id + '.test', PORT = +(process.env.CDP_PORT || 9333);
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1 << 26 }), sh = c => { try { return adb('shell', c); } catch (e) { return ''; } };
fs.mkdirSync(bilder, { recursive: true });
const starten = async () => { adb('shell', 'am', 'start', '-W', '-n', `${ID}/com.dartpath.app.MainActivity`); await warte(1500); };
// Ein frisch gestarteter Emulator richtet sich minutenlang ein. Dabei reagiert jede App zu spät („… reagiert nicht“), das sagt nichts über DartPath.
async function ruhe() {
  let last = 99, i = 0; for (; i < 36; i++) { last = parseFloat(sh('cat /proc/loadavg')) || 0; if (last < 4) break; await warte(5000); }
  console.log(`Gerät ist ruhig nach ${i * 5} s (Last ${last})`);
}
async function js(schritt) {
  let letzter;
  for (let i = 0; i < 30; i++) {
    try {
      const pid = sh(`pidof ${ID}`).trim(); if (!pid) throw new Error('App läuft nicht');
      adb('forward', `tcp:${PORT}`, `localabstract:webview_devtools_remote_${pid}`);
      const ziel = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`, { signal: AbortSignal.timeout(5000) })).json()).find(t => t.type === 'page' && /localhost/.test(t.url)); if (!ziel) throw new Error('Seite noch nicht da');
      return await rufe(ziel.webSocketDebuggerUrl, schritt);
    } catch (e) { letzter = e; if (e.seite) throw e; await warte(1000); }
  }
  throw letzter;
}
export const rufe = (url, schritt) => new Promise((ja, nein) => {
  const w = new WebSocket(url), t = setTimeout(() => { nein(new Error('keine Antwort')); w.close(); }, 90000);
  w.onerror = () => { clearTimeout(t); nein(new Error('keine Verbindung zur WebView')); };
  w.onopen = () => w.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: `(${SEITE}\n)(${JSON.stringify(schritt)})`.replace(/^\(\/\*[\s\S]*?\*\/\s*/, '('), awaitPromise: true, returnByValue: true } }));
  w.onmessage = m => { const d = JSON.parse(m.data); if (d.id !== 1) return; clearTimeout(t); w.close(); const r = d.result || {}; if (r.exceptionDetails || !r.result) nein(Object.assign(new Error(`${schritt}: ${r.exceptionDetails?.exception?.description || JSON.stringify(d)}`), { seite: true })); else ja(JSON.parse(r.result.value)); };
});
const g = {
  js,
  bild: async n => { await warte(600); fs.writeFileSync(path.join(bilder, n + '.png'), execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 26 })); },
  neustart: async () => { sh(`am force-stop ${ID}`); await warte(1000); await starten(); },
  zurueck: async () => { sh('input keyevent 4'); await warte(700); },
  vorn: async () => new RegExp('ResumedActivity.*' + ID.replace(/\./g, '\\.')).test(sh('dumpsys activity activities')),
  link: async u => { sh(`am start -W -a android.intent.action.VIEW -d '${u}' ${ID}`); }
};
if (apk) {
  let f = 1;
  try { sh(`pm uninstall ${ID}`); console.log(adb('install', '-r', apk).trim()); adb('logcat', '-c'); await ruhe(); await starten(); f = await ablauf(g, 'android'); }
  catch (e) { console.log('ABBRUCH', e.stack); await g.bild('abbruch').catch(() => {}); }
  const log = sh('logcat -d'), haenger = log.split('\n').filter(z => /ANR in|FATAL EXCEPTION/.test(z) && z.includes(ID) || /E AndroidRuntime: Process: /.test(z) && z.includes(ID));
  if (haenger.length) { f++; console.log('FAIL App hing oder stürzte ab – ' + haenger[0]); } else console.log('PASS Kein Hänger, kein Absturz');
  fs.writeFileSync(path.join(bilder, 'logcat.txt'), log); process.exit(f ? 1 : 0);
}

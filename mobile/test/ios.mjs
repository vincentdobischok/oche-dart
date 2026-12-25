/* Rauchtest im iPhone-Simulator mit dem Debug-Bau. Nur auf einem Mac.
   Aufruf: node mobile/test/ios.mjs <App.app> <ordner für Bilder> [Name des Geräts]
   Der Debug-Bau führt eine Datei aus, deren Pfad in DARTPATH_RAUCHTEST steht (CapacitorView.swift, nur #if DEBUG), und schreibt die Antwort daneben. */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ablauf, SEITE, warte } from './pruefen.mjs';
const [app, bilder = 'bilder', wunsch] = process.argv.slice(2), ID = JSON.parse(fs.readFileSync(new URL('../app.json', import.meta.url), 'utf8')).id + '.test';
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'rauch-')), sim = (a, o = {}) => execFileSync('xcrun', ['simctl', ...a], { encoding: 'utf8', maxBuffer: 1 << 26, ...o }), leise = a => { try { return sim(a, { stdio: 'pipe' }); } catch (e) { return ''; } };
fs.mkdirSync(bilder, { recursive: true });
const alle = Object.entries(JSON.parse(sim(['list', 'devices', 'available', '-j'])).devices).filter(([k]) => /iOS/.test(k)).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true })).flatMap(([k, v]) => v.map(d => ({ ...d, os: k })));
const G = alle.filter(d => wunsch ? d.name === wunsch : /^iPhone/.test(d.name)).pop(); if (!G) { console.log('Kein passender Simulator:', alle.map(d => d.name).join(', ')); process.exit(1); }
console.log('Simulator:', G.name, G.os); const U = G.udid, F = path.join(T, 'befehl.js'), A = path.join(T, 'antwort.json'); let nr = 0;
const starten = async () => { sim(['launch', U, ID], { env: { ...process.env, SIMCTL_CHILD_DARTPATH_RAUCHTEST: F } }); await warte(2500); };
const g = {
  js: async schritt => {
    const id = ++nr; fs.rmSync(A, { force: true });
    // Erst fertig schreiben, dann umbenennen: Die App liest nie eine halbe Datei
    fs.writeFileSync(F + '.neu', `${SEITE}\ntry { return JSON.stringify({ id: ${id}, r: JSON.parse(await rauch(${JSON.stringify(schritt)})) }); } catch (e) { return JSON.stringify({ id: ${id}, f: String(e && e.message || e) }); }`); fs.renameSync(F + '.neu', F);
    for (let i = 0; i < 450; i++) { await warte(200); if (!fs.existsSync(A)) continue; let d; try { d = JSON.parse(fs.readFileSync(A, 'utf8')); } catch (e) { continue; } if (d.id && d.id !== id) continue; if (d.f || !d.r) throw new Error(`${schritt}: ${d.f || JSON.stringify(d)}`); return d.r; }
    throw new Error(`${schritt}: keine Antwort`);
  },
  bild: async n => { await warte(600); sim(['io', U, 'screenshot', path.join(bilder, n + '.png')], { stdio: 'pipe' }); },
  neustart: async () => { leise(['terminate', U, ID]); await warte(1500); await starten(); }
};
let f = 1;
try { leise(['boot', U]); sim(['bootstatus', U, '-b'], { stdio: 'inherit' }); leise(['uninstall', U, ID]); sim(['install', U, app]); await starten(); f = await ablauf(g, 'ios'); }
catch (e) { console.log('ABBRUCH', e.stack); await g.bild('abbruch').catch(() => {}); }
fs.writeFileSync(path.join(bilder, 'protokoll.txt'), leise(['spawn', U, 'log', 'show', '--style', 'compact', '--last', '15m', '--predicate', `processImagePath CONTAINS "App.app"`]));
leise(['shutdown', U]); process.exit(f ? 1 : 0);

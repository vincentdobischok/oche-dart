/* Schreibt mobile/lizenzen.json: die Lizenztexte aller Bausteine, die in der App stecken. Die App zeigt sie unter „Über …“ → „Lizenzen“.
   Nach jeder Änderung an den Plugins ausführen: node mobile/tools/lizenzen.mjs   (die Bausteine von Google, JetBrains und Apache stehen unter LISTE) */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const M = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pk = JSON.parse(fs.readFileSync(path.join(M, 'package.json'), 'utf8')).dependencies;
const teile = Object.keys(pk).filter(n => n !== '@capacitor/core').map(n => {
  const d = path.join(M, 'node_modules', n), p = JSON.parse(fs.readFileSync(path.join(d, 'package.json'), 'utf8'));
  if (p.license !== 'MIT') throw new Error(`${n}: Lizenz ${p.license} erst prüfen`);
  return { name: `${n} ${p.version}`, lizenz: 'MIT', text: fs.readFileSync(path.join(d, 'LICENSE'), 'utf8').trim() };
});
teile.push({ name: 'ion-ios-filesystem, ion-android-filesystem', lizenz: 'MIT', text: teile.find(t => t.name.startsWith('@capacitor/filesystem')).text.replace(/Copyright.*/, 'Copyright (c) 2025 Ionic') });
const LISTE = 'AndroidX (The Android Open Source Project), Guava ListenableFuture (Google), Kotlin, kotlinx.coroutines, kotlinx.serialization und JetBrains Annotations (JetBrains), JSpecify, Apache Cordova';
teile.push({ name: LISTE, lizenz: 'Apache-2.0', text: fs.readFileSync(path.join(M, 'tools/apache-2.0.txt'), 'utf8').trim() });
fs.writeFileSync(path.join(M, 'lizenzen.json'), JSON.stringify(teile, null, 1) + '\n');
console.log(`OK: lizenzen.json (${teile.length} Einträge)`);

/* Macht mobile/ baufertig: Oberfläche bauen, Kennung, Name und Version nach iOS übertragen, alles in die beiden Projekte kopieren.
   Aufruf im Ordner mobile/ (Node 24, vorher einmal npm ci):   npm run bereit            beide
                                                               npm run bereit -- android  nur eine Seite
   BUILD_NUMBER (Umgebungsvariable) überschreibt die Baunummer aus app.json. */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const M = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const los = (cmd, args) => { const r = spawnSync(cmd, args, { cwd: M, stdio: 'inherit' }); if (r.status !== 0) process.exit(r.status || 1); };
const app = JSON.parse(fs.readFileSync(path.join(M, 'app.json'), 'utf8')), { name } = JSON.parse(fs.readFileSync(path.join(M, '../dev/app-name.json'), 'utf8'));
if (!/^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*)+$/.test(app.id) || !/^\d+\.\d+\.\d+$/.test(app.version) || !Number.isInteger(app.build) || app.build < 1) { console.error('mobile/app.json: id, version (1.2.3) oder build (ganze Zahl) falsch'); process.exit(1); }
fs.writeFileSync(path.join(M, 'ios/App/App/App.xcconfig'), `// Erzeugt von mobile/tools/bereit.mjs aus mobile/app.json und dev/app-name.json. Nicht von Hand ändern.
APP_ID = ${app.id}
APP_NAME = ${name}
MARKETING_VERSION = ${app.version}
CURRENT_PROJECT_VERSION = ${app.build}
`);
los('python3', [path.join(M, '../dev/tools/build_native.py')]);
const ziele = process.argv.slice(2).filter(z => z === 'android' || z === 'ios');
for (const z of ziele.length ? ziele : ['android', 'ios']) los(process.execPath, [path.join(M, 'node_modules/@capacitor/cli/bin/capacitor'), 'sync', z]);

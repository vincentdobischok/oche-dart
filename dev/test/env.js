// Gemeinsame Pfade und Mini-HTTP-Server für alle Tests (alles relativ zum Repo).
// OCHE_HTML überschreibt die getestete Datei (Standard: dev/dist/artifact.html).
const http = require('http'), fs = require('fs'), path = require('path');
const DEV = path.resolve(__dirname, '..');
const REPO = path.resolve(DEV, '..');
const APP_HTML = process.env.OCHE_HTML ? path.resolve(process.env.OCHE_HTML) : path.join(DEV, 'dist', 'artifact.html');
const OUT_DIR = path.join(DEV, 'qa', 'out');

/* Ausgabeordner für Screenshots: dev/qa/out/<name>/ (gitignored) */
function out(name = '') {
  const d = path.join(OUT_DIR, name);
  fs.mkdirSync(d, { recursive: true });
  return d + path.sep;
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };

/* Phase C: Onboarding, „Was ist neu“, Wochenreport und Coach-Hinweise würden ältere Suiten bei jedem Start
   unterbrechen. Standard: per Test-Hook aus (window.__ocheNoIntro). Die Phase-C-Suite schaltet sie mit {intro: true} ein. */
const NO_INTRO = '<script>window.__ocheNoIntro=1</script>';
function withHook(html, opts) {
  if (opts && opts.intro) return html;
  const i = html.indexOf('<head>');
  return i < 0 ? NO_INTRO + html : html.slice(0, i + 6) + NO_INTRO + html.slice(i + 6);
}

/* Eine einzelne HTML-Datei unter /index.html ausliefern (Tests laufen über http, nicht file://:
   Chromium verliert bei file:// unter Last localStorage-Schreibvorgänge über einen Reload). */
async function serve(file = APP_HTML, opts = {}) {
  if (!fs.existsSync(file)) throw new Error('App fehlt: ' + file + ' (erst dev/tools/build_all.sh ausführen)');
  const server = http.createServer((q, r) => {
    r.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' });
    r.end(withHook(fs.readFileSync(file, 'utf8'), opts));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  server.unref();
  return { url: 'http://127.0.0.1:' + server.address().port + '/index.html', server, close: () => server.close() };
}

/* Ganzen Ordner ausliefern (PWA mit Service Worker, Manifest, Icons). delay(url) → ms Verzögerung. */
async function serveDir(dir = REPO, opts = {}) {
  const server = http.createServer((q, r) => {
    const u = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    let f = path.join(dir, u.endsWith('/') ? u + 'index.html' : u);
    if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end('404'); return; }
    const send = () => {
      r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' });
      if (path.extname(f) === '.html') r.end(withHook(fs.readFileSync(f, 'utf8'), opts));
      else fs.createReadStream(f).pipe(r);
    };
    const d = opts.delay ? opts.delay(u) : 0;
    if (d) setTimeout(send, d); else send();
  });
  await new Promise(r => server.listen(opts.port || 0, '127.0.0.1', r));
  server.unref();
  return { url: 'http://127.0.0.1:' + server.address().port + '/', server, close: () => server.close() };
}

module.exports = { DEV, REPO, APP_HTML, OUT_DIR, out, serve, serveDir };

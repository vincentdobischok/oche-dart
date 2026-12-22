// Sucht im Quellcode nach fest eingebauten Texten (statt t()). Aufruf mit: node --expose-internals src_texts.js <src-Ordner>  → JSON [{f, l, s}]
const acorn = require('internal/deps/acorn/acorn/dist/acorn'), fs = require('fs'), path = require('path');
const DIR = process.argv[2], out = [], keys = [], pre = [];
const DE = /[äöüßÄÖÜ„]|\b(der|die|das|den|dem|und|oder|mit|auf|für|von|vom|ist|sind|nicht|kein\w*|ein|eine|einen|dein\w*|noch|bis|zum|zur|Aufnahmen?|Doppel|Punkte|Runden?|Spiele?|Spieler|Treffer|Weiter|Abbrechen|Schließen|Speichern|Ziel|Sterne?|Woche|Tage?|Heute|Schnitt|Gegner|Leben|Fertig|Zurück)\b/;
/* Erlaubt: gespeicherte Kennungen und Eigennamen */
const OK = new Set(['Spieler', 'Du', 'Deutsch', 'PRODID:-//Oche//Dart-Training//DE']);
for (const f of fs.readdirSync(DIR).filter(f => /\.js$/.test(f) && !/^i18n/.test(f))) {
  const src = fs.readFileSync(path.join(DIR, f), 'utf8'), ast = acorn.parse(src, { ecmaVersion: 'latest', locations: true });
  const T = new Set(['t', 'tx', 'tS', 'callT']);
  (function walk(n, skip) {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) { n.forEach(x => walk(x, skip)); return; }
    if (!n.type) return;
    if (n.type === 'CallExpression') {
      const c = n.callee, a = n.arguments[0];
      if (c.type === 'Identifier' && T.has(c.name) && a) {
        const lits = x => x.type === 'Literal' ? keys.push([x.value, f, n.loc.start.line]) : x.type === 'ConditionalExpression' ? (lits(x.consequent), lits(x.alternate)) : x.type === 'BinaryExpression' && x.left.type === 'Literal' ? pre.push([x.left.value, f, n.loc.start.line]) : 0;
        lits(a);
      }
      if (c.type === 'MemberExpression' && c.object.name === 'Object' && a && a.type === 'MemberExpression' && a.object.name === 'I18N') return;   // Texttabelle
      if (c.type === 'MemberExpression' && c.object.name === 'console') return;
    }
    // Deutscher Sprachparser: Zahlwörter gehören zur Eingabe, nicht zur Anzeige
    if (n.type === 'FunctionDeclaration' && /^parse(Num|Darts)DE$/.test(n.id.name)) return;
    if (n.type === 'VariableDeclarator' && /^(DE_|HIT_WORDS|NUM_WORDS|WORDS)/.test(n.id.name || '')) return;
    const s = n.type === 'Literal' && typeof n.value === 'string' ? n.value : n.type === 'TemplateElement' ? n.value.cooked : null;
    if (s && !OK.has(s.trim())) {
      const vis = s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*(>|$)/g, m => ' ' + (m.match(/(?:aria-label|title|placeholder|alt)="([^"$]*)/g) || []).map(a => a.split('="')[1]).join(' ') + ' ');
      if (DE.test(s) || /<[a-z][^>]*>[^<${]*[A-Za-z]{4,}/.test(s) && /[A-Za-z]{4,}/.test(vis.replace(/\b(Bull|Oche|OCHE|Deutsch|English)\b/g, ''))) out.push({ f, l: n.loc.start.line, s: s.trim().slice(0, 90) });
    }
    for (const k in n) if (k !== 'loc' && k !== 'type') walk(n[k], skip);
  })(ast);
}
console.log(JSON.stringify({ out, keys, pre }));

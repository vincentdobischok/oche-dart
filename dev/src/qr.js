/*<pwa>*/
/* =========================================================
   QR-CODE (Phase H3, nur PWA): kleiner eigener Generator nach ISO/IEC 18004, ohne Bibliothek und ohne Server.
   Nur, was der Einladungs-Link braucht: Byte-Modus, Fehlerkorrektur M, Versionen 1–10 (bis 213 Zeichen).
   qrMatrix(text) → quadratisches Feld aus 0/1 (1 = dunkel) oder null, wenn der Text zu lang ist.
   ========================================================= */
const QR_ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26], QR_BLK = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5], QR_CW = [0, 26, 44, 70, 100, 134, 172, 196, 242, 292, 346];
const QR_AL = [[], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
const qrMul = (a, b) => { let r = 0; for (let i = 7; i >= 0; i--) { r = (r << 1) ^ ((r >> 7) * 0x11D); r ^= ((b >> i) & 1) * a; } return r; };
/* Reed-Solomon: Prüfbytes zu einem Datenblock */
function qrRs(data, n) {
  const g = Array(n).fill(0); g[n - 1] = 1;
  for (let i = 0, root = 1; i < n; i++, root = qrMul(root, 2)) for (let j = 0; j < n; j++) { g[j] = qrMul(g[j], root); if (j + 1 < n) g[j] ^= g[j + 1]; }
  const r = Array(n).fill(0);
  for (const b of data) { const f = b ^ r.shift(); r.push(0); g.forEach((c, i) => { r[i] ^= qrMul(c, f); }); }
  return r;
}
function qrMatrix(text) {
  const by = Array.from(new TextEncoder().encode(text));
  let ver = 1;
  const cap = v => QR_CW[v] - QR_ECC[v] * QR_BLK[v], head = v => v < 10 ? 12 : 20;
  while (ver <= 10 && by.length * 8 + head(ver) > cap(ver) * 8) ver++;
  if (ver > 10) return null;
  // Daten: Modus, Länge, Bytes, Ende, Füllbytes
  const bits = [], put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >> i) & 1); };
  put(4, 4); put(by.length, ver < 10 ? 8 : 16); by.forEach(b => put(b, 8));
  const max = cap(ver) * 8;
  put(0, Math.min(4, max - bits.length)); put(0, (8 - bits.length % 8) % 8);
  for (let p = 0xEC; bits.length < max; p ^= 0xEC ^ 0x11) put(p, 8);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  // In Blöcke teilen (die letzten sind ein Byte länger), Prüfbytes anhängen, verschränken
  const nb = QR_BLK[ver], ne = QR_ECC[ver], short = nb - QR_CW[ver] % nb, len = Math.floor(QR_CW[ver] / nb) - ne, D = [], E = [];
  for (let i = 0, k = 0; i < nb; i++) { const d = data.slice(k, k += len + (i < short ? 0 : 1)); D.push(d); E.push(qrRs(d, ne)); }
  const cw = [];
  for (let i = 0; i <= len; i++) D.forEach(d => { if (i < d.length) cw.push(d[i]); });
  for (let i = 0; i < ne; i++) E.forEach(e => cw.push(e[i]));
  // Feste Muster
  const n = ver * 4 + 17, M = Array.from({ length: n }, () => Array(n).fill(0)), F = Array.from({ length: n }, () => Array(n).fill(false));
  const set = (x, y, v) => { if (x >= 0 && y >= 0 && x < n && y < n) { M[y][x] = v ? 1 : 0; F[y][x] = true; } };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, d !== 2 && d !== 4); }
  const A = QR_AL[ver], la = A.length - 1;
  A.forEach((cx, i) => A.forEach((cy, j) => {
    if ((!i && !j) || (!i && j === la) || (i === la && !j)) return;
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(cx + x, cy + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
  }));
  const format = mask => {
    let r = mask;                                       // Fehlerkorrektur M = 00
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >> 9) * 0x537);
    const b = ((mask << 10) | r) ^ 0x5412, bit = i => (b >> i) & 1;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i));
    set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, n - 15 + i, bit(i));
    set(8, n - 8, 1);
  };
  format(0);
  if (ver >= 7) {
    let r = ver; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >> 11) * 0x1F25);
    const b = (ver << 12) | r;
    for (let i = 0; i < 18; i++) { const a = n - 11 + i % 3, c = Math.floor(i / 3); set(a, c, (b >> i) & 1); set(c, a, (b >> i) & 1); }
  }
  // Daten im Zickzack
  let k = 0;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let v = 0; v < n; v++) for (let j = 0; j < 2; j++) {
      const x = right - j, y = ((right + 1) & 2) === 0 ? n - 1 - v : v;
      if (!F[y][x] && k < cw.length * 8) { M[y][x] = (cw[k >> 3] >> (7 - (k & 7))) & 1; k++; }
    }
  }
  const MASK = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
  const flip = m => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!F[y][x] && !MASK[m](x, y)) M[y][x] ^= 1; };
  let best = 0, low = Infinity;
  for (let m = 0; m < 8; m++) { flip(m); format(m); const p = qrPenalty(M); if (p < low) { low = p; best = m; } flip(m); }
  flip(best); format(best);
  return M;
}
/* Bewertung einer Maske: lange Reihen, Blöcke, Verwechslung mit den Suchmustern, Hell-Dunkel-Verteilung */
function qrPenalty(M) {
  const n = M.length; let p = 0, dark = 0;
  for (const L of [M, M[0].map((_, x) => M.map(r => r[x]))]) for (const row of L) {
    let run = 1;
    for (let i = 1; i <= n; i++) { if (i < n && row[i] === row[i - 1]) run++; else { if (run >= 5) p += run - 2; run = 1; } }
    const s = '0000' + row.join('') + '0000';
    for (let i = s.indexOf('1011101'); i >= 0; i = s.indexOf('1011101', i + 1)) { if (s.slice(i - 4, i) === '0000') p += 40; if (s.slice(i + 7, i + 11) === '0000') p += 40; }
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { dark += M[y][x]; if (x && y && M[y][x] === M[y][x - 1] && M[y][x] === M[y - 1][x] && M[y][x] === M[y - 1][x - 1]) p += 3; }
  return p + Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
}
/* Immer dunkel auf weiß mit 4 Feldern Rand – auch im dunklen Design, sonst erkennen ihn viele Kameras nicht */
function qrSvg(text, label) {
  const M = qrMatrix(text);
  if (!M) return '';
  const n = M.length + 8;
  const d = M.map((r, y) => { let o = ''; for (let x = 0; x < r.length; x++) if (r[x]) { let w = 1; while (r[x + w]) w++; o += `M${x + 4} ${y + 4}h${w}v1h-${w}z`; x += w; } return o; }).join('');
  return `<svg class="qr" viewBox="0 0 ${n} ${n}" role="img" aria-label="${esc(label)}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
/*</pwa>*/

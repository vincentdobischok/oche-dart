/* =========================================================
   ZEICHNUNGEN DER TECHNIK-SCHULE (Phase K) – alle selbst gezeichnet, Farben über CSS-Klassen (.sf-*), dadurch hell/dunkel.
   Gezeichnet ist immer der Rechtshänder: Er schaut in der Seitenansicht nach rechts, die Wurfhand liegt vorn beim Betrachter.
   Für Linkshänder spiegelt fgFlip() das einzelne Feld; Beschriftungen setzt fgT() extra, damit Schrift lesbar bleibt und „links/rechts“ im
   Alternativtext (Reihenfolge der Felder) weiter stimmt. Scheiben werden nie gespiegelt.
   ========================================================= */
const fgL = () => schHand() === 'l';
const f1 = n => +n.toFixed(1);
/* Feld von x0 bis x0+w spiegeln */
const fgFlip = (x0, w, s) => fgL() ? `<g transform="translate(${2 * x0 + w} 0) scale(-1 1)">${s}</g>` : s;
/* Text; mir = [x0, w]: Lage mitspiegeln */
function fgT(x, y, s, o = {}) {
  let a = o.a || 'middle';
  if (o.mir && fgL()) { x = 2 * o.mir[0] + o.mir[1] - x; a = { start: 'end', end: 'start', middle: 'middle' }[a]; }
  return `<text class="sf-t ${o.c || ''}" x="${f1(x)}" y="${f1(y)}" text-anchor="${a}"${o.s ? ` style="font-size:${o.s}px"` : ''}>${esc(s)}</text>`;
}
const fgP = (d, c, w) => `<path class="${c}" d="${d}"${w ? ` stroke-width="${w}"` : ''}/>`;
const fgPl = (pts, c, w) => fgP('M' + pts.map(p => p.map(f1).join(' ')).join('L'), 'sf-s ' + c, w);
const fgC = (x, y, r, c) => `<circle class="${c}" cx="${f1(x)}" cy="${f1(y)}" r="${r}"/>`;
/* Pfeil mit Spitze am Ende; q = Stützpunkt für einen Bogen */
function fgArrow(x0, y0, x1, y1, c, w = 2.5, q) {
  const a = q ? Math.atan2(y1 - q[1], x1 - q[0]) : Math.atan2(y1 - y0, x1 - x0), h = 4 + w * 2, p = s => `${f1(x1 - h * Math.cos(a + s))} ${f1(y1 - h * Math.sin(a + s))}`;
  return fgP(`M${x0} ${y0}${q ? `Q${q[0]} ${q[1]} ` : 'L'}${x1} ${y1}M${p(.5)}L${x1} ${y1}L${p(-.5)}`, 'sf-s ' + c, w);
}
/* Dart, Spitze nach rechts; (x|y) = Griffpunkt, l = Länge, a = Drehung (positiv: Spitze nach unten) */
function fgDart(x, y, l, a = 0, c = '') {
  const u = l / 100;
  return `<g class="sf-dart ${c}" transform="translate(${f1(x)} ${f1(y)}) rotate(${a}) scale(${+u.toFixed(3)})"><path class="sf-tip" d="M18 0H46"/><path class="sf-shaft" d="M-46 0H-16"/><path class="sf-flt" d="M-54 0L-60 -13H-42L-30 0L-42 13H-60Z"/><path class="sf-brl" d="M-16 -3.4H14L20 -1.6V1.6L14 3.4H-16Z"/></g>`;
}
/* Dart von vorn im Board: vier Flügel */
const fgStuck = (x, y, r = 7, c = '') => { const d = `M${-r} ${-r}L${r} ${r}M${r} ${-r}L${-r} ${r}`; return `<g class="sf-stuck ${c}" transform="translate(${f1(x)} ${f1(y)})"><path class="sf-edge" d="${d}"/><path d="${d}"/><circle r="${f1(r * .32)}"/></g>`; };
/* Pfeil auf der Scheibe: dunkler Rand, damit er auch auf hellen Feldern zu sehen ist */
const fgArrowB = (x0, y0, x1, y1, w, q) => fgArrow(x0, y0, x1, y1, 'sf-edge', w, q).replace(/stroke-width="[\d.]+"/, `stroke-width="${f1(w * 1.8)}"`) + fgArrow(x0, y0, x1, y1, 'sf-goldb', w, q);
const fgOk = (x, y, ok) => `<g transform="translate(${x} ${y})"><circle r="10" class="${ok ? 'sf-ok' : 'sf-bad'}"/><path class="sf-s sf-inv" stroke-width="2.6" d="${ok ? 'M-4.5 .5L-1.2 4L5 -3.6' : 'M-3.8 -3.8L3.8 3.8M3.8 -3.8L-3.8 3.8'}"/></g>`;
/* Scheibe als Text (nur für Ausschnitte und kleine Bilder); Mitte 0|0, Radius 170 = Außenrand der Doppel */
function fgBoard(hi = []) {
  const pt = (r, d) => { const a = d * Math.PI / 180; return f1(r * Math.sin(a)) + ' ' + f1(-r * Math.cos(a)); };
  const sec = (r0, r1, a) => `M${pt(r1, a - 9)}A${r1} ${r1} 0 0 1 ${pt(r1, a + 9)}L${pt(r0, a + 9)}A${r0} ${r0} 0 0 0 ${pt(r0, a - 9)}Z`;
  let s = '<circle r="205" fill="#161A18"/>', h = '';
  BOARD.order.forEach((n, i) => {
    const a = i * 18, d = i % 2 === 0, si = d ? '#1B1D1C' : '#E9DFC6', ri = d ? '#C8372D' : '#1F7A4D';
    for (const [k, r0, r1, f] of [['D', 162, 170, ri], ['S', 107, 162, si], ['T', 99, 107, ri], ['S', 16, 99, si]]) {
      s += `<path fill="${f}" d="${sec(r0, r1, a)}"/>`;
      if (hi.includes(k + n)) h += `<path class="sf-hi" d="${sec(r0, r1, a)}"/>`;
    }
    const [tx0, ty0] = pt(187, a).split(' ');
    s += `<text class="sf-num" x="${tx0}" y="${f1(+ty0 + 8)}" text-anchor="middle">${n}</text>`;
  });
  return `<g class="sf-board">${s}<circle r="16" fill="#1F7A4D"/><circle r="6.4" fill="#C8372D"/>${h}</g>`;
}
/* Ausschnitt der Scheibe: Mittelpunkt cx|cy und halbe Breite z in Scheiben-Einheiten */
const fgCrop = (x, y, w, h, cx, cy, z, hi, more = '') => `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${cx - z} ${f1(cy - z * h / w)} ${2 * z} ${f1(2 * z * h / w)}" preserveAspectRatio="xMidYMid slice"><rect x="-300" y="-300" width="600" height="600" fill="#161A18"/>${fgBoard(hi)}${more}</svg><rect class="sf-s sf-dim" x="${x}" y="${y}" width="${w}" height="${h}" stroke-width="2"/>`;
/* Kopf in der Seitenansicht (blickt nach rechts), r = Radius */
const fgHead = (x, y, r) => `<g transform="translate(${f1(x)} ${f1(y)}) scale(${+(r / 20).toFixed(3)})"><path class="sf-body" d="M-6 14L-7 30H8L7 17Z"/><path class="sf-body" d="M-1 -21C11 -21 17 -13 17 -5L22 4C22 6 20 6.5 18 6.5L17.5 12C17 18 12 20 6 19.5C-2 22 -8 17 -12 12C-20 4 -20 -21 -1 -21Z"/><path class="sf-hair" d="M-1 -21C9 -21 14.5 -16 16 -10C8 -9 3 -10 0 -4C-2 2 -6 6 -12 12C-20 4 -20 -21 -1 -21Z"/><circle class="sf-eye" cx="11" cy="-3" r="2.2"/></g>`;
/* Oberkörper mit Wurfarm. s = Schulter, e = Ellenbogen, h = Hand (Bild-Einheiten), k = Maßstab (Kopfradius 13·k) */
function fgBust(s, e, h, k, o = {}) {
  const hd = o.head || [s[0] + 5 * k, s[1] - 31 * k], r = 13 * k;
  const body = o.hip ? '' : fgP(`M${f1(s[0] - 13 * k)} ${f1(s[1] + 46 * k)}L${f1(s[0] - 13 * k)} ${f1(s[1] - 2 * k)}Q${f1(s[0] - 11 * k)} ${f1(s[1] - 13 * k)} ${s[0]} ${f1(s[1] - 13 * k)}Q${f1(s[0] + 13 * k)} ${f1(s[1] - 11 * k)} ${f1(s[0] + 14 * k)} ${f1(s[1] + 4 * k)}L${f1(s[0] + 13 * k)} ${f1(s[1] + 46 * k)}Z`, 'sf-body');
  return body + fgHead(hd[0], hd[1], r) + fgPl([s, e], 'sf-arm', 11 * k) + fgPl([e, h], 'sf-arm', 9 * k) + fgHand(h, k, o);
}
/* Hand am Armende: zu = kleine Faust mit Dart, offen = gestreckte Finger in Richtung a */
function fgHand([x, y], k, o) {
  if (o.open) return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${o.open === true ? 0 : o.open}) scale(${k})">${['M0 -2L13 -6', 'M1 0L15 -1', 'M0 2L13 4', 'M-2 3L5 9'].map(d => fgP(d, 'sf-s sf-skinl', 4)).join('')}<circle class="sf-skin" r="6.2"/></g>`;
  return (o.dart === false ? '' : fgDart(x + 2 * k, y - 3 * k, 30 * k, o.tilt || -4)) + `<g transform="translate(${f1(x)} ${f1(y)}) scale(${k})"><path class="sf-skin" d="M-5 4C-8 -2 -4 -8 1 -7L7 -6C10 -5.5 10 -2.5 7 -2L6 1C6 5 -2 8 -5 4Z"/></g>`;
}
/* Ganze Person an der Wurflinie, Boden y = g, Schuhspitze vorn x = l, 1 Einheit ≈ 1 cm */
function fgMan(l, g) {
  const p = (x, y) => [l + x, g - y], leg = (a, b, c, cl) => fgPl([p(...a), p(...b), p(...c)], cl, 13);
  const shoe = (x, cl, lift = 0) => fgP(`M${l + x - 21} ${g - 1}V${g - 9}Q${l + x - 14} ${g - 11} ${l + x - 10} ${g - 9}Q${l + x} ${g - 7} ${l + x} ${g - 1}Z`, cl);
  return shoe(-49, 'sf-body2') + leg([-30, 94], [-48, 50], [-64, 9], 'sf-limb2') + fgPl([p(-22, 138), p(-36, 112), p(-22, 94)], 'sf-limb2', 8)
    + shoe(0, 'sf-hot') + leg([-26, 94], [-15, 50], [-15, 9], 'sf-limb') + fgPl([p(-27, 96), p(-17, 134)], 'sf-limb', 23)
    + fgBust(p(-15, 140), p(14, 138), p(12, 163), .86, { hip: 1, head: p(-9, 168) });
}
/* Rechter Schuh von oben, Spitze oben, Innenseite links */
const FG_SHOE = c => `<path class="${c}" d="M-3 -36C-13 -36 -14 -24 -12 -12C-10 0 -10 8 -10 20C-10 34 8 35 10 20C11 8 15 -2 15 -14C15 -28 7 -36 -3 -36Z"/><path class="sf-s sf-sole" stroke-width="1.6" d="M-10 13H10"/>`;
const fgSvg = (id, w, h, s) => `<svg class="sf" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(schT(id, 'a'))}">${s}</svg>`;

const FIG = {
  /* maßstäblich: 1 Einheit = 1 cm (Linie x 82, Board-Vorderseite x 319 = 237 cm; Bull 173 cm über dem Boden) */
  setup() {
    const g = 206, l = 82, b = 319, by = g - 173, M = [0, 360];
    const s = fgP(`M326 4V${g}`, 'sf-s sf-dim', 3) + fgP(`M4 ${g}H326`, 'sf-s sf-ink', 2.5) + `<rect class="sf-brd" x="${b}" y="${by - 23}" width="6" height="46" rx="2"/>` + `<rect class="sf-red" x="${b - 1.5}" y="${by - 3}" width="3" height="6"/>`
      + fgP(`M${l} ${g - 1}L${b - 2} ${by}`, 'sf-s sf-dash', 1.6) + fgMan(l - 1, g) + fgP(`M${l + 1.5} ${g - 7}V${g + 24}`, 'sf-s sf-gold', 3) + fgP(`M${b} ${by + 23}V${g + 24}`, 'sf-s sf-dashd', 1.4)
      + fgArrow(200, g + 16, l + 4, g + 16, 'sf-gold', 2) + fgArrow(200, g + 16, b - 2, g + 16, 'sf-gold', 2)
      + fgArrow(342, 100, 342, by, 'sf-gold', 2) + fgArrow(342, 100, 342, g - 1, 'sf-gold', 2) + fgP(`M329 ${by}H350`, 'sf-s sf-gold', 1.4);
    return [360, 250, fgFlip(...M, s) + fgT(200, g + 36, num2('2,37') + ' m', { mir: M, s: 17 }) + fgT(284, 128, num2('1,73') + ' m', { mir: M, s: 17 }) + fgT(196, 84, num2('2,93') + ' m', { mir: M, s: 14, c: 'dim' })];
  },
  stance() {
    const A = fgFlip(0, 150, fgP('M10 48H140', 'sf-s sf-gold', 4) + fgArrow(75, 36, 75, 10, 'sf-ink', 3) + `<g transform="translate(92 86) rotate(-38)">${FG_SHOE('sf-hot')}</g><g transform="translate(46 158) rotate(-62) scale(-1 1)">${FG_SHOE('sf-body2')}</g>`);
    const B = fgFlip(160, 160, fgP('M166 206H314', 'sf-s sf-ink', 2.5) + `<g transform="translate(272 206) scale(.98)">${fgMan(0, 0)}</g>` + fgP('M275 199V213', 'sf-s sf-gold', 4) + fgArrow(258, 211, 258, 233, 'sf-gold', 4.5));
    return [320, 240, A + fgP('M155 14V228', 'sf-s sf-dim', 1.4) + B];
  },
  grip() {
    // Rechte Hand von der Daumenseite: Die Spitze zeigt nach links, der Daumen liegt vorn, Zeige- und Mittelfinger auf der Rückseite
    const fin = (d, w = 19) => fgP(d, 'sf-s sf-out', w + 4) + fgP(d, 'sf-s sf-skinl', w), nail = (x, y, a) => `<ellipse class="sf-nail" transform="translate(${x} ${y}) rotate(${a})" rx="5" ry="3.4"/>`;
    const hand = fin('M156 98C153 72 140 52 120 40', 16) + fin('M164 104C168 76 160 50 146 32', 15)   // Ring- und kleiner Finger, locker geöffnet
      + fin('M146 104C134 68 104 64 88 88', 18) + fin('M152 108C148 82 126 72 112 91', 18)              // Mittel- und Zeigefinger, Kuppen hinter dem Dart
      + fgDart(98, 98, 150, 180)
      + fgP('M140 98C152 90 170 94 173 108C176 128 172 146 178 176H128C128 156 118 148 120 132C122 116 130 104 140 98Z', 'sf-skin sf-outl')
      + fin('M136 134C124 124 114 114 104 102', 21) + fgP('M126 140C134 150 148 150 152 140', 'sf-s sf-line', 2) + nail(107, 105, 48);
    const bal = `<g transform="translate(258 92)">${fgP('M0 78V14', 'sf-s sf-out', 26)}${fgP('M0 78V14', 'sf-s sf-skinl', 22)}<path class="sf-nail" d="M-6 13C-6 5 6 5 6 13V20H-6Z"/>${fgDart(-2, -3, 86, 180)}</g>`;
    return [320, 184, fgFlip(6, 190, hand) + fgP('M206 14V170', 'sf-s sf-dim', 1.4) + fgFlip(210, 104, bal) + fgFlip(210, 104, fgP('M258 58V72M253 67L258 73L263 67', 'sf-s sf-gold', 2.4))];
  },
  throw() {
    const W = 106, H = 118, pos = [[0, 0], [1, 0], [2, 0], [.5, 1], [1.5, 1]];
    const P = [
      { e: [60, 72], h: [67, 44] }, { e: [61, 70], h: [50, 46], tilt: -12, ar: [[82, 30], [60, 26], [72, 22]] }, { e: [62, 67], h: [70, 39], ar: [[60, 24], [86, 28], [74, 17]] },
      { e: [63, 63], h: [83, 44], open: -25, fly: 1 }, { e: [62, 60], h: [88, 50], open: 8 }];
    const s = P.map((p, i) => {
      const x = pos[i][0] * W + 1, y = pos[i][1] * (H + 8) + 2;
      const g = `<g transform="translate(${x} ${y})">${fgP(`M4 ${H - 10}H100`, 'sf-s sf-dim', 1.2)}${fgFlip(0, 104, fgBust([34, 72], p.e, p.h, .78, { ...p, head: [40, 45] }) + (p.ar ? fgArrow(...p.ar[0], ...p.ar[1], 'sf-gold', 2.4, p.ar[2]) : '') + (p.fly ? fgDart(89, 24, 24, -8) : ''))}</g>`;
      return g + `<circle class="sf-badge" cx="${x + (fgL() ? 91 : 13)}" cy="${y + 14}" r="11"/>` + fgT(x + (fgL() ? 91 : 13), y + 19, String(i + 1), { c: 'inv', s: 14 });
    });
    return [320, 246, s.join('')];
  },
  release() {
    // Handbahn um den Ellenbogen (66|112), Radius 46; Loslasspunkte bei −112°, −80° und −48°
    const M = [0, 320], E = [72, 116], pt = a => [E[0] + 46 * Math.cos(a * Math.PI / 180), E[1] + 46 * Math.sin(a * Math.PI / 180)], [a, b, c] = [pt(-104), pt(-78), pt(-50)];
    // Dart genau auf der Flugbahn, in Flugrichtung
    const on = (p, q, r, u = .56) => { const at = i => (1 - u) * (1 - u) * p[i] + 2 * u * (1 - u) * q[i] + u * u * r[i], d = i => 2 * (1 - u) * (q[i] - p[i]) + 2 * u * (r[i] - q[i]); return fgDart(at(0), at(1), 36, f1(Math.atan2(d(1), d(0)) * 180 / Math.PI)); };
    const s = fgP('M306 8V206', 'sf-s sf-dim', 3) + '<rect class="sf-brd" x="298" y="44" width="7" height="104" rx="2"/><rect class="sf-red" x="296" y="91" width="4" height="10"/>'
      + fgBust([32, 118], E, pt(-104), .95, { dart: false, head: [36, 84] })
      + fgP(`M${pt(-128).map(f1).join(' ')}A46 46 0 0 1 ${pt(-20).map(f1).join(' ')}`, 'sf-s sf-dashd', 2)
      + fgP(`M${f1(a[0])} ${f1(a[1])}Q180 -2 294 40`, 'sf-s sf-badl', 2.4) + fgP(`M${f1(b[0])} ${f1(b[1])}Q190 38 294 96`, 'sf-s sf-okl', 3) + fgP(`M${f1(c[0])} ${f1(c[1])}Q200 108 294 170`, 'sf-s sf-badl', 2.4)
      + fgC(...a, 5.5, 'sf-bad') + fgC(...b, 6.5, 'sf-ok') + fgC(...c, 5.5, 'sf-bad')
      + on(a, [180, -2], [294, 40]) + on(b, [190, 38], [294, 96]) + on(c, [200, 108], [294, 170]);
    return [320, 214, fgFlip(...M, s) + fgT(208, 16, t('sch.f.early'), { mir: M, s: 14, a: 'middle' }) + fgT(192, 158, t('sch.f.late'), { mir: M, s: 14, a: 'middle' })];
  },
  follow() {
    const tgt = x => `<rect class="sf-brd" x="${x}" y="42" width="6" height="52" rx="2"/><rect class="sf-red" x="${x - 2}" y="64" width="4" height="8"/>`;
    const a = fgFlip(0, 156, tgt(146) + fgBust([34, 92], [68, 82], [98, 73], 1, { open: -12 }) + fgP('M118 68H142', 'sf-s sf-dash', 1.8));
    const b = fgFlip(164, 156, tgt(310) + fgBust([198, 92], [226, 96], [232, 66], 1, { open: -70 }) + fgP('M246 42V100', 'sf-s sf-badl', 3.5));
    return [320, 170, a + b + fgP('M160 12V158', 'sf-s sf-dim', 1.4) + fgOk(78, 152, true) + fgOk(242, 152, false)];
  },
  aim() {
    const s = fgBust([34, 124], [74, 122], [80, 88], 1.05, { head: [40, 88] }) + fgP('M58 84H186', 'sf-s sf-dash', 2) + '<rect class="sf-brd" x="190" y="40" width="7" height="130" rx="2"/><rect class="sf-red" x="188" y="79" width="5" height="10"/>';
    // Ziel rechts groß: Ausschnitt um Triple 20
    return [320, 180, fgFlip(0, 200, s) + fgCrop(212, 40, 104, 104, 0, -103, 24, ['T20'], '<circle class="sf-aim1" cy="-103" r="7"/><circle class="sf-aim2" cy="-103" r="2.2"/>')];
  },
  routine() {
    const c = [[84, 52], [236, 52], [236, 158], [84, 158]], r = 40;
    const pic = [
      // Füße wie in „Der Stand“: Wurfseite vorn an der Linie
      fgFlip(0, 0, fgP('M-20 -27H27', 'sf-s sf-gold', 3.5) + `<g transform="translate(9 -5) rotate(-38) scale(.5)">${FG_SHOE('sf-hot')}</g><g transform="translate(-13 20) rotate(-62) scale(-.5 .5)">${FG_SHOE('sf-shoe2')}</g>`),
      fgFlip(0, 0, fgHead(-12, 0, 17) + fgP('M10 6C18 3 22 9 29 5M11 13C18 11 21 17 27 14', 'sf-s sf-gold', 2.6)),
      fgP('M-26 0C-14 -17 14 -17 26 0C14 17 -14 17 -26 0Z', 'sf-s sf-ink', 3) + fgC(0, 0, 9, 'sf-brass') + fgC(0, 0, 3.5, 'sf-red'),
      fgFlip(0, 0, fgDart(6, -2, 54, -6) + fgP('M-24 13H-6M-20 -14H-8', 'sf-s sf-ink', 2.4))];
    const s = c.map(([x, y], i) => `<g transform="translate(${x} ${y})"><circle class="sf-disc" r="${r}"/>${pic[i]}</g><circle class="sf-badge" cx="${x - 32}" cy="${y - 28}" r="11"/>` + fgT(x - 32, y - 23, String(i + 1), { c: 'inv', s: 14 }));
    return [320, 210, s.join('') + fgArrow(134, 52, 186, 52, 'sf-gold', 3) + fgArrow(236, 98, 236, 112, 'sf-gold', 3) + fgArrow(186, 158, 134, 158, 'sf-gold', 3) + fgArrow(84, 112, 84, 98, 'sf-gold', 3)];
  },
  group() {
    const aim = '<circle class="sf-aim1" cy="-103" r="11"/><circle class="sf-aim2" cy="-103" r="3.4"/>';
    const a = fgCrop(6, 8, 146, 146, 0, -103, 62, [], aim + [[31, -78], [40, -87], [41, -72]].map(p => fgStuck(...p, 5.5)).join('') + `<circle class="sf-s sf-goldb" cx="37" cy="-79" r="19" stroke-width="2.4"/>` + fgArrowB(20, -89, 11.5, -96, 3));
    const b = fgCrop(168, 8, 146, 146, 0, -103, 62, [], aim + [[-44, -138], [40, -120], [-18, -62]].map(p => fgStuck(...p, 7)).join(''));
    return [320, 184, a + b + fgOk(79, 170, true) + fgOk(241, 170, false)];
  },
  switch() {
    const at = (r, d) => [r * Math.sin(d * Math.PI / 180), -r * Math.cos(d * Math.PI / 180)], [t19x, t19y] = at(103, 198), [t18x, t18y] = at(103, 36);   // 19 unten links, 18 oben rechts (zwei Felder neben der 20, dazwischen liegt die 1)
    const bd = `<svg x="2" y="14" width="176" height="176" viewBox="-207 -207 414 414">${fgBoard(['T19', 'T18'])}<g transform="translate(0 -103) scale(3.2)">${fgStuck(0, 0, 7)}</g>${fgArrowB(-12, -72, f1(t19x + 2), f1(t19y - 14), 6, [-52, 10])}${fgArrowB(20, -140, f1(t18x + 5), f1(t18y - 13), 6, [62, -146])}</svg>`;
    // Von oben: Board oben, Wurflinie unten; der steckende Dart verdeckt das Ziel nur von der alten Stelle aus
    const man = (x, c) => `<g class="${c}" transform="translate(${x} 176)"><ellipse class="sf-body" rx="17" ry="7.5"/><circle class="sf-hairc" r="7"/></g>`;
    const top = '<rect class="sf-brd" x="204" y="18" width="104" height="7" rx="2"/><rect class="sf-red" x="243" y="23" width="10" height="4"/>' + fgDart(248, 45, 40, -90)
      + fgP('M196 150H316', 'sf-s sf-gold', 4) + fgP('M248 166V68', 'sf-s sf-badl', 2.2) + fgP('M296 166L252 30', 'sf-s sf-okl', 2.6) + man(248, 'sf-ghost') + man(296, '') + fgArrow(268, 190, 288, 190, 'sf-gold', 3);
    return [320, 202, bd + fgP('M187 14V190', 'sf-s sf-dim', 1.4) + top];
  },
  double() {
    // D16 liegt links unten (Winkel 234°): Ausschnitt um den Außenrand. Fehlwurf außen neben der Zahl, Fehlwurf innen im einfachen Feld
    const a = 234 * Math.PI / 180, q = (r, d = 0) => [r * Math.sin(a + d), -r * Math.cos(a + d)], [cx, cy] = q(166), o = q(181, -.135), n = q(146, .03);
    const crop = fgCrop(6, 10, 176, 164, f1(cx), f1(cy), 38, ['D16'], fgStuck(...o, 4) + fgStuck(...n, 4));
    const S = 176 / 76, map = p => [6 + (p[0] - cx + 38) * S, 10 + 82 + (p[1] - cy) * S], [ox, oy] = map(o), [ix, iy] = map(n);
    const tag = (x, y, n, c) => `<rect class="${c}" x="${f1(x - 30)}" y="${f1(y - 13)}" width="60" height="24" rx="7"/>` + fgT(x, y + 4.5, t('sch.f.rest', { n }), { c: 'inv', s: 14.5 });
    const ch = [16, 8, 4, 2, 1].map((d, i) => { const y = 24 + i * 34; return `<rect class="${i ? 'sf-chip' : 'sf-goldf'}" x="220" y="${y - 14}" width="62" height="27" rx="8"/>` + fgT(251, y + 5, 'D' + d, { c: i ? '' : 'onb', s: 16 }) + (i < 4 ? fgArrow(296, y, 296, y + 32, 'sf-gold', 2.2, [310, y + 16]) : ''); }).join('');
    return [320, 184, crop + tag(ox - 46, oy + 4, '32', 'sf-ok') + tag(ix + 10, iy - 29, '16', 'sf-bad') + ch];
  },
  practice() {
    const row = (y, h, ok) => fgP(`M44 ${y}H312`, 'sf-s sf-ink', 2) + h.map((v, i) => `<rect class="sf-chip" x="${50 + i * 37}" y="${y - 72}" width="31" height="70" rx="5"/>` + (v ? `<rect class="${ok ? 'sf-ok' : 'sf-bad'}" x="${50 + i * 37}" y="${y - 2 - v}" width="31" height="${v}" rx="5"/>` : '')).join('') + fgOk(20, y - 36, ok);
    return [320, 176, row(82, [20, 0, 20, 20, 0, 20, 20], true) + row(168, [0, 0, 0, 0, 0, 70, 0], false)];
  }
};
const num2 = s => LANG === 'de' ? s : s.replace(',', '.');
const schFig = id => fgSvg(id, ...FIG[id]());

/* Kleine Bilder der Fehlerhilfe: Scheibe mit Treffern bzw. Dart/Arm */
function faultIcon(id) {
  const dots = { low: [[20, 32], [24, 34], [17, 35]], high: [[20, 8], [24, 6], [16, 5]], left: [[8, 20], [6, 24], [5, 17]], right: [[32, 20], [34, 24], [35, 17]], spread: [[10, 10], [32, 15], [18, 34]], third: [[18, 19], [22, 21], [33, 9]] }[id];
  let s;
  if (dots) s = '<circle class="i1" cx="20" cy="20" r="17"/><circle class="i1" cx="20" cy="20" r="3.5"/>' + dots.map(p => `<circle class="i2" cx="${p[0]}" cy="${p[1]}" r="3.4"/>`).join('');
  else if (id === 'dbl') s = '<circle class="i3" cx="20" cy="20" r="15.5"/><circle class="i1" cx="20" cy="20" r="18.5"/><circle class="i1" cx="20" cy="20" r="12.5"/><circle class="i1" cx="20" cy="20" r="3"/>';
  else if (id === 'stick') s = '<path class="i1" d="M35 3V37"/><g transform="translate(20 23) rotate(-42)"><path class="i1" d="M5 0H18M-8 0H5"/><path class="i2" d="M-8 0L-13 -5H-19L-15 0L-19 5H-13Z"/></g>';
  else if (id === 'wobble') s = '<path class="i1" d="M9 14H33M-1 0"/><path class="i2" d="M15 14L10 9H3L7 14L3 19H10Z"/><path class="i4" d="M4 31C8 25 12 25 16 31S24 37 28 31S34 27 37 29"/>';
  else s = '<path class="i1" stroke-width="6" d="M6 34L20 22L15 6" style="stroke-width:6"/><path class="i2" d="M31 8L24 20H30L27 32L37 17H31L34 8Z"/>';
  return `<svg class="sf-ic" viewBox="0 0 40 40" aria-hidden="true">${s}</svg>`;
}

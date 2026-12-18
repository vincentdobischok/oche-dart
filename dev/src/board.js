/* drawBoard(svg, opts) – Steel-Dartboard als inline SVG (Einheit: mm, Ursprung = Bull-Mitte) */
const BOARD = {
  order: [20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5],
  // schematic: übertriebene Ringe für Heatmaps (Doppel-/Triple-Quote gut sichtbar)
  schematic: { bull: 11, outerBull: 24, tripleIn: 82, tripleOut: 106, doubleIn: 136, doubleOut: 170, numbers: 192, rim: 214 },
  r: { bull: 6.35, outerBull: 15.9, tripleIn: 99, tripleOut: 107, doubleIn: 162, doubleOut: 170, numbers: 192, rim: 214 }
};
function drawBoard(svg, opts = {}) {
  const NS = 'http://www.w3.org/2000/svg';
  const o = Object.assign({
    geometry: 'real',         // 'real' (Steel-Maße in mm) | 'schematic'
    mode: 'classic',          // 'classic' | 'heatmap' | 'mono'
    heat: {},                 // { 'D20': 0.42, 'T19': 0.1, 'S5': 0.3, 'OB': .., 'BULL': .. } Werte 0..1, fehlend = keine Daten
    heatRamp: null,           // function(v)->css color; default: Amber-Rampe
    numbers: true, wire: true,
    highlight: [],            // z.B. ['D16'] – bekommt Outline + Puls
    onSelect: null,           // function(id, el) – macht Segmente klickbar
    colors: {}
  }, opts);
  const c = Object.assign({
    black: '#1B1D1C', cream: '#E9DFC6', red: '#C8372D', green: '#1F7A4D',
    wire: '#9AA19D', rim: '#161A18', rimLine: '#2A302D', numbers: '#EDE6D3', noData: '#262B29', noDataAlt: '#2E3432'
  }, o.colors);
  const ramp = o.heatRamp || (v => {
    // sequenziell, ein Farbton (Amber), dunkel -> hell; 5 Stufen
    const steps = ['#4A3A22','#6E5020','#A0701F','#D69A2A','#F5C451'];
    return steps[Math.min(4, Math.floor(v * 5))];
  });
  const R = o.geometry === 'schematic' ? BOARD.schematic : BOARD.r;
  while (svg.firstChild) svg.removeChild(svg.firstChild);
  svg.setAttribute('viewBox', `${-R.rim} ${-R.rim} ${R.rim*2} ${R.rim*2}`);
  svg.setAttribute('role', 'img');
  const pt = (r, deg) => { const a = deg * Math.PI / 180; return [+(r*Math.sin(a)).toFixed(3), +(-r*Math.cos(a)).toFixed(3)]; };
  const sector = (r0, r1, a0, a1) => {
    const [x0,y0] = pt(r1,a0), [x1,y1] = pt(r1,a1), [x2,y2] = pt(r0,a1), [x3,y3] = pt(r0,a0);
    return `M${x0} ${y0}A${r1} ${r1} 0 0 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 0 0 ${x3} ${y3}Z`;
  };
  const el = (tag, attrs, parent = svg) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent.appendChild(e); return e; };
  const fillFor = (id, base, i) => {
    if (o.mode === 'heatmap') { const v = o.heat[id]; return v == null ? (i % 2 ? c.noDataAlt : c.noData) : ramp(Math.max(0, Math.min(1, v))); }
    if (o.mode === 'mono') return i % 2 ? c.noDataAlt : c.noData;
    return base;
  };
  el('circle', { r: R.rim - 1, fill: c.rim, stroke: c.rimLine, 'stroke-width': 2 });
  const g = el('g', { 'stroke': o.wire ? c.wire : 'none', 'stroke-width': o.wire ? 0.9 : 0, 'stroke-linejoin': 'round' });
  const segs = [];
  BOARD.order.forEach((n, i) => {
    const a0 = i*18 - 9, a1 = i*18 + 9, dark = i % 2 === 0;
    const single = dark ? c.black : c.cream, ring = dark ? c.red : c.green;
    const rings = [
      ['D'+n, R.doubleIn, R.doubleOut, ring],
      ['S'+n, R.tripleOut, R.doubleIn, single],
      ['T'+n, R.tripleIn, R.tripleOut, ring],
      ['S'+n, R.outerBull, R.tripleIn, single]
    ];
    rings.forEach(([id, r0, r1, base], k) => {
      const p = el('path', { d: sector(r0, r1, a0, a1), fill: fillFor(id, base, i), 'data-seg': id }, g);
      segs.push(p);
    });
    if (o.numbers) {
      const [x, y] = pt(R.numbers, i*18);
      const t = el('text', { x, y, 'text-anchor': 'middle', 'dominant-baseline': 'central', fill: c.numbers,
        'font-family': "'Barlow Condensed', system-ui, sans-serif", 'font-weight': 700, 'font-size': 26, 'pointer-events': 'none' });
      t.textContent = n;
    }
  });
  el('circle', { r: R.outerBull, fill: fillFor('OB', c.green, 0), 'data-seg': 'OB' }, g);
  el('circle', { r: R.bull, fill: fillFor('BULL', c.red, 1), 'data-seg': 'BULL' }, g);
  // Highlights
  o.highlight.forEach(id => g.querySelectorAll(`[data-seg="${id}"]`).forEach(p => {
    const h = p.cloneNode(); h.setAttribute('fill', 'none'); h.setAttribute('stroke', '#F5C451'); h.setAttribute('stroke-width', 4);
    h.setAttribute('class', 'seg-hl'); h.removeAttribute('data-seg'); h.setAttribute('pointer-events', 'none'); svg.appendChild(h);
  }));
  if (o.onSelect) {
    svg.style.cursor = 'pointer';
    svg.addEventListener('click', e => { const s = e.target.closest('[data-seg]'); if (s) o.onSelect(s.dataset.seg, s); });
  }
  // Titel für Screenreader/Tooltips im Heatmap-Modus
  if (o.mode === 'heatmap') segs.concat([...g.querySelectorAll('circle[data-seg]')]).forEach(p => {
    const v = o.heat[p.dataset.seg]; const t = document.createElementNS(NS, 'title');
    t.textContent = `${p.dataset.seg}: ${v == null ? 'keine Daten' : Math.round(v*100) + ' %'}`; p.appendChild(t);
  });
  return { segments: segs, ramp };
}

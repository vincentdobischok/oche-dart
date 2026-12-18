// WCAG-Kontrast aller sichtbaren Texte (Light/Dark) auf Kern-Screens
const { chromium } = require('playwright');
(async () => {
  const srv = await require('./serve')();
  const b = await chromium.launch(); let fails = 0;
  for (const th of ['dark', 'light']) {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    await p.goto(srv.url); await p.waitForTimeout(400);
    await p.evaluate(th => document.documentElement.setAttribute('data-theme', th), th);
    const screens = [[], ['nav','train'], ['nav','stats'], ['nav','path'], ['openLevel'], ['startLevel']];
    for (const s of screens) {
      if (s.length) { const sel = s[1] ? `[data-act="${s[0]}"][data-arg="${s[1]}"]` : `[data-act="${s[0]}"]`; await p.locator(sel + ':visible').first().click(); await p.waitForTimeout(250); }
      const r = await p.evaluate(() => {
        const cv = document.createElement('canvas').getContext('2d');
        const rgb = c => { cv.fillStyle = '#000'; cv.fillStyle = c; const h = cv.fillStyle; if (h[0] === '#') return [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16), 1]; const m = h.replace(/^color\(srgb/, '').match(/[\d.]+/g).map(Number); const k = h.startsWith('color(srgb') ? 255 : 1; return [m[0]*k, m[1]*k, m[2]*k, m[3] ?? 1]; };
        const lum = ([r,g,b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126*f(r)+.7152*f(g)+.0722*f(b); };
        const bgOf = el => { let acc = null; for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c[3] > 0) { if (!acc) acc = c; else if (acc[3] < 1) acc = [acc[0]*acc[3]+c[0]*(1-acc[3]), acc[1]*acc[3]+c[1]*(1-acc[3]), acc[2]*acc[3]+c[2]*(1-acc[3]), 1]; if (acc[3] >= 1) return acc; } } return acc || rgb(getComputedStyle(document.body).backgroundColor); };
        const out = [];
        for (const el of document.querySelectorAll('#view *, #layer *, #nav *')) {
          const t = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join('');
          if (!t) continue; const cs = getComputedStyle(el); const rc = el.getBoundingClientRect();
          if (!rc.width || cs.visibility === 'hidden' || +cs.opacity < .5 || el.closest('.locked, [disabled], .ph, .empty, .node')) continue;
          const fg = rgb(cs.color), bg = bgOf(el);
          const L1 = lum(fg), L2 = lum(bg); const cr = (Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05);
          const big = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.6 && +cs.fontWeight >= 700);
          if (cr < (big ? 3 : 4.5)) out.push(`${t.slice(0,18)} ${cr.toFixed(2)} (${cs.fontSize})`);
        }
        return [...new Set(out)].slice(0, 10);
      });
      if (r.length) { fails++; console.log(`${th} ${s.join(':') || 'home'}: ${r.join(' | ')}`); }
    }
    await p.close();
  }
  console.log(fails ? 'FAIL Kontrast' : 'PASS Kontrast'); await b.close(); srv.close(); process.exitCode = fails ? 1 : 0;
})();

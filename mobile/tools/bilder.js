/* Zeichnet alle Icons und Startbilder der Hülle aus icon.svg im Repo-Root. Nur nötig, wenn sich das Icon ändert; die Ergebnisse sind eingecheckt.
   Aufruf: node mobile/tools/bilder.js   (braucht Playwright mit Chromium wie die Tests) */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const M = path.join(__dirname, '..'), svg = fs.readFileSync(path.join(M, '..', 'icon.svg'), 'utf8');
const NAME = require('../../dev/app-name.json').name;
const defs = svg.match(/<defs>[\s\S]*<\/defs>/)[0], motiv = svg.slice(svg.indexOf('<g transform="translate(40.96'), svg.lastIndexOf('</svg>'));
const voll = '<rect width="512" height="512" fill="url(#bg)"/>';
// s: Größe des Motivs im Quadrat. Android zeigt vom Vordergrund (108 dp) nur die mittleren 72 dp, sicher ist ein Kreis mit 66 dp.
// dx, dy: rückt Scheibe samt Dart in die Mitte dieses Kreises.
const bild = (s, grund = '', dx = 0, dy = 0) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${defs}${grund}<g transform="translate(${256 + dx} ${256 + dy}) scale(${s}) translate(-256 -256)">${motiv}</g></svg>`;
const RES = path.join(M, 'android/app/src/main/res'), IOS = path.join(M, 'ios/App/App/Assets.xcassets');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ deviceScaleFactor: 1 });
  const male = async (html, w, h, datei, durch) => {
    await p.setViewportSize({ width: w, height: h });
    await p.setContent(`<style>*{margin:0}body{width:${w}px;height:${h}px;overflow:hidden}svg{display:block;width:100%;height:100%}</style>${html}`);
    fs.mkdirSync(path.dirname(datei), { recursive: true });
    await p.screenshot({ path: datei, omitBackground: !!durch });
  };
  for (const [d, px] of [['xhdpi', 216], ['xxhdpi', 324], ['xxxhdpi', 432]]) await male(bild(.66, '', -19, 21), px, px, `${RES}/mipmap-${d}/ic_launcher_foreground.png`, true);
  await male(bild(.94, voll), 1024, 1024, `${IOS}/AppIcon.appiconset/AppIcon-512@2x.png`);
  for (const n of [1, 2, 3]) await male(bild(1), 200 * n, 200 * n, `${IOS}/Start.imageset/start@${n}x.png`, true);
  await male(bild(.94, voll), 512, 512, `${M}/store/google-icon-512.png`);
  await male(`<div style="width:1024px;height:500px;background:radial-gradient(120% 140% at 70% 0,#2A2716,#151A16 45%,#0A0D0C);display:flex;align-items:center;gap:40px;padding:0 70px;box-sizing:border-box">
    <div style="font:800 128px/1 'Barlow Condensed',sans-serif;color:#EEE9DD;flex:1">${NAME}</div><div style="width:420px;height:420px">${bild(1)}</div></div>
    <style>@font-face{font-family:'Barlow Condensed';font-weight:800;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(M, '../fonts/BarlowCondensed-800-latin.woff2')).toString('base64')})}</style>`, 1024, 500, `${M}/store/google-banner-1024x500.png`);
  await b.close();
  // Einfarbiges Icon (Android 13+, „Designsymbole“): Ringe mit Lücke für den Dart, als Vektor
  const P = (r, a) => { const w = a * Math.PI / 180; return `${(54 + r * Math.cos(w)).toFixed(2)},${(54 + r * Math.sin(w)).toFixed(2)}`; };
  const ring = (r, w, g) => `    <path android:strokeColor="#FFFFFFFF" android:strokeWidth="${w}" android:strokeLineCap="round" android:pathData="M${P(r, -45 + g)}A${r},${r} 0 1 1 ${P(r, -45 - g)}" />`;
  fs.writeFileSync(`${RES}/drawable/ic_einfarbig.xml`, `<?xml version="1.0" encoding="utf-8"?>
<!-- Erzeugt von mobile/tools/bilder.js -->
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">
${ring(23, 4, 20)}
${ring(12.5, 3, 34)}
    <path android:strokeColor="#FFFFFFFF" android:strokeWidth="3.2" android:strokeLineCap="round" android:pathData="M54,54L72,36" />
    <path android:fillColor="#FFFFFFFF" android:pathData="M69,37L70,28L78,20L78,30L88,30L80,38L71,39Z" />
</vector>
`);
})();

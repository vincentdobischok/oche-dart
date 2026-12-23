// Phase H4: Vorbereitung für eine öffentliche App. Schadtexte in allen Ansichten, Content-Security-Policy an der echten index.html, Netzwerkmitschnitt,
// Rechtsseiten (Wege, Zurück, offline, Sprache, Lücken), alle Daten exportieren/einlesen/löschen, Schreibbremse, Mail-Limit, pausiertes Projekt,
// Farb-Ersatz für ältere Browser, Layout. Server: mock_supabase.js. SQL prüft sql_konten_h4.sh.
const { chromium } = require('playwright');
const { spawnSync } = require('child_process');
const fs = require('fs'), path = require('path');
const { DEV, REPO, out, serveDir } = require('./env');
const { testHtml } = require('../qa/harness');
const { mock } = require('./mock_supabase');
const DEMO = require('../qa/demo');
const R = []; const ok = (n, c, x = '') => { R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' && x != null ? ' – ' + x : '')); if (process.env.V) console.log(R[R.length - 1]); };
const SHOT = out('phase_h4');
const wait = (p, ms = 150) => p.waitForTimeout(ms);
const py = (f, a, env = {}) => { const r = spawnSync('python3', [path.join(DEV, f), ...a], { env: { ...process.env, ...env }, encoding: 'utf8' }); return { rc: r.status, txt: r.stdout + r.stderr }; };
const EXTRA = ['go', 'closeLayer', 'openSheet', 'PROF', 'route', 'lastPlay', 'createProfile', 'switchProfile', 'AC', 'AC_ACT', 'acOn', 'acLoad', 'acUpd', 'acSync', 'acBases', 'acOpen', 'acHtml', 'acT', 'REC', 'recPut', 'recGet', 'recInit', 'importText', 'lgCollect', 'canon', 'toast', 'errLog', 'uid', 'I18N', 'profKey', 'CALL_IDS'];
const PAGES = ['impressum.html', 'datenschutz.html', 'nutzungsbedingungen.html'];
const FULL = { name: 'Testname <b>&"', strasse: 'Teststraße 1', plz_ort: '00000 Teststadt', land: 'Testland', email: 'kontakt@example.com', geschaeftsbezeichnung: '', co_zeile: '', telefon: '', zweiter_kontakt: '', ust_id: '', wirtschafts_id: '', adresse_der_app: 'https://oche.example/', server_region: 'Test-Region', supabase_tarif: 'pro', mail_dienst: 'Testversand', mail_kopien_tage: '30', stand: '1. Januar 2027', aufsicht: 'Testaufsicht',
  erledigt: { markenpruefung_bestaetigt: true, server_land_geprueft: true, konten_h4_sql_ausgefuehrt: true, supabase_vertrag_geprueft: true, mail_vertrag_geprueft: true, rechtstexte_geprueft: true, auf_echten_geraeten_getestet: true }, freigegeben: true };

(async () => {
  const M = await mock(), b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const all = [];
  /* ================= Bauen ================= */
  const cfg = path.join(SHOT, 'cfg.json'), src = path.join(SHOT, 'artifact.html'), pwaSrc = path.join(SHOT, 'pwa-src.html');
  fs.writeFileSync(cfg, JSON.stringify({ url: M.url, key: M.key }));
  const env = { OCHE_ACCT_CONFIG: cfg }, B = (o, x = []) => py('pwa/build-pwa.py', ['--src', pwaSrc, '--out', path.join(SHOT, o), ...x]);
  ok('Build: App', py('tools/build.py', ['--out', src], env).rc === 0);
  const bet = (n, d) => { const f = path.join(SHOT, n + '.json'); fs.writeFileSync(f, JSON.stringify(d)); return ['--betreiber', f]; };
  const EMPTY = { ...FULL, name: '', strasse: '', plz_ort: '', land: '', email: '', adresse_der_app: '', server_region: '', supabase_tarif: '', mail_kopien_tage: '', stand: '', aufsicht: '', erledigt: Object.fromEntries(Object.keys(FULL.erledigt).map(k => [k, false])), freigegeben: false };
  let r = B('pwa', bet('leer', EMPTY)); ok('Build: PWA in eigenem Ordner', r.rc === 0, r.txt.trim().slice(0, 200));
  const rd = (o, f) => fs.readFileSync(path.join(SHOT, o, f), 'utf8');
  ok('Rechtsseiten mit Lücken: „Entwurf“ und „wird noch ergänzt“ in DE und EN', PAGES.every(f => { const h = rd('pwa', f); return h.includes('Entwurf, noch nicht rechtlich geprüft') && h.includes('Draft, not yet legally reviewed') && h.includes('wird noch ergänzt') && h.includes('will be added'); }));
  r = B('voll', bet('voll', FULL));
  ok('Alles ausgefüllt und freigegeben: kein „Entwurf“, keine Lücke', r.rc === 0 && PAGES.every(f => { const h = rd('voll', f).replace(/<style>[\s\S]*?<\/style>/, ''); return !/Entwurf|Draft|class="gap"|\{\{|\[\[|noch ergänzt/.test(h) && h.includes('Testname &lt;b&gt;&amp;&quot;') && !h.includes('Testname <b>'); }), r.txt.trim().slice(0, 160));
  ok('Privatperson: leere freiwillige Felder erscheinen nicht', !/Telefon|Kontaktweg|Identifikationsnummer|c\/o/.test(rd('voll', 'impressum.html')));
  B('firma', bet('firma', { ...FULL, geschaeftsbezeichnung: 'Testfirma', co_zeile: 'c/o Testdienst', telefon: '000 111', zweiter_kontakt: 'Chat', ust_id: 'DE000000000', wirtschafts_id: 'DE000000000-00001' }));
  ok('Einzelunternehmen: Geschäftsbezeichnung, c/o, Telefon, Kontaktweg und Nummern erscheinen', ['Testfirma<br>c/o Testdienst<br>Teststraße 1', 'Telefon: 000 111', 'Weiterer Kontaktweg: Chat', 'Umsatzsteuer-Identifikationsnummer: DE000000000', 'Wirtschafts-Identifikationsnummer: DE000000000-00001'].every(x => rd('firma', 'impressum.html').includes(x)) && PAGES.every(f => rd('firma', f).includes('Testfirma<br>c/o Testdienst')));
  { const t = rd('voll', 'nutzungsbedingungen.html'); ok('Nutzungsbedingungen: Haftung nicht pauschal ausgeschlossen, keine Zustimmung durch Schweigen', /unbeschränkt bei Vorsatz und grober Fahrlässigkeit, bei Verletzung von Leben, Körper oder Gesundheit/.test(t) && /Schweigen gilt nicht als Zustimmung/.test(t) && !/rechtssicher/i.test(t)); }
  B('fast', bet('fast', { ...FULL, erledigt: { ...FULL.erledigt, rechtstexte_geprueft: false } })); ok('Freigegeben, aber Texte ungeprüft: „Entwurf“ bleibt', rd('fast', 'impressum.html').includes('class="draft"'));
  ok('Vorschau-Angaben: Bild und Adresse nur mit eingetragener Adresse', rd('voll', 'index.html').includes('og:image" content="https://oche.example/icon-512.png"') && !/og:image|og:url|canonical/.test(rd('pwa', 'index.html')) && /og:title/.test(rd('pwa', 'index.html')) && /name="description"/.test(rd('pwa', 'index.html')));
  for (const [n, d] of [['unbekanntes Feld', { ...FULL, x: '' }], ['Haken als Text', { ...FULL, freigegeben: 'ja' }], ['Steuernummer statt USt-ID', { ...FULL, ust_id: '12/345/67890' }], ['falsche Wirtschafts-ID', { ...FULL, wirtschafts_id: '123' }], ['falsche E-Mail', { ...FULL, email: 'x' }], ['fremder Tarif', { ...FULL, supabase_tarif: 'gratis' }], ['Adresse ohne https', { ...FULL, adresse_der_app: 'http://x.de/' }], ['Adresse mit Schadtext', { ...FULL, adresse_der_app: 'https://x.de/"><script>/' }]]) ok('Betreiberangaben: ' + n + ' bricht ab', B('schlecht', bet('schlecht', d)).rc !== 0);
  ok('Prüfbefehl: offen → Fehler, vollständig → gut', py('pwa/recht.py', [path.join(SHOT, 'leer.json')]).rc === 1 && py('pwa/recht.py', [path.join(SHOT, 'voll.json')]).rc === 0);
  { const x = JSON.parse(fs.readFileSync(path.join(DEV, 'pwa/betreiber.json'), 'utf8')), rc = spawnSync('bash', [path.join(DEV, 'tools/release_check.sh')], { encoding: 'utf8' }), open = !x.freigegeben || !x.name;
    ok('release_check.sh passt zu den echten Angaben', open ? rc.status === 1 && rc.stdout.includes('OFFEN') : true, rc.stdout.trim().split('\n').pop()); ok('release_check.sh: Seiten im Repo sind frisch gebaut', !rc.stdout.includes('nicht frisch gebaut') && !rc.stdout.includes('läuft nicht durch')); }
  { const h = fs.readFileSync(path.join(DEV, 'dist/artifact.html'), 'utf8'); ok('Artifact: nichts davon enthalten', !/lgExport|lg-foot|impressum\.html|datenschutz\.html|nutzungsbedingungen\.html|oche-daten|Content-Security|pwa-farben/.test(h)); }

  /* Neuer Name: eine Stelle, nichts Sichtbares bleibt alt, technische Kennungen bleiben */
  {
    const NEU = 'Probe Wurf', e2 = { ...env, OCHE_APP_NAME: NEU }, a2 = path.join(SHOT, 'name.html');
    ok('Probename: Build läuft', py('tools/build.py', ['--out', a2], e2).rc === 0 && (fs.renameSync(path.join(SHOT, 'pwa-src.html'), path.join(SHOT, 'name-src.html')), py('pwa/build-pwa.py', ['--src', path.join(SHOT, 'name-src.html'), '--out', path.join(SHOT, 'name'), ...bet('name', { ...FULL, geschaeftsbezeichnung: 'Oche Testfirma' })], e2)).rc === 0 && py('tools/build.py', ['--out', src], env).rc === 0);
    const vis = h => h.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/(^|[ ;])\/\/.*$/gm, '').replace(/Oche Testfirma/g, '').replace(/'Am Oche'|'At the oche'/g, '');   // Kapitelname: die Abwurflinie heißt im Dart so
    const files = { artifact: fs.readFileSync(a2, 'utf8') }; for (const f of ['index.html', 'manifest.webmanifest', ...PAGES]) files[f] = rd('name', f);
    const old = Object.entries(files).flatMap(([f, h]) => (vis(h).match(/.{0,40}(\bOche\b|\bOCHE\b(?!_)|[Aa]t the oche|oche-(backup|alle|ansagen|calls-\{|training)).{0,20}/g) || []).map(x => f + ': ' + x));
    ok('Probename: der alte Name steht nirgends mehr sichtbar', !old.length, old.slice(0, 4).join(' | '));
    { const now = { artifact: fs.readFileSync(src, 'utf8') }; for (const f of ['index.html', 'manifest.webmanifest', ...PAGES]) now[f] = rd('voll', f); const o2 = Object.entries(now).flatMap(([f, h]) => (vis(h).match(/.{0,40}(\bOche\b|\bOCHE\b(?!_)|oche-(backup|alle|ansagen|calls-\{|training)).{0,20}/g) || []).map(x => f + ': ' + x));
      ok('DartPath: kein alter Name mehr sichtbar, Untertitel stimmt', !o2.length && now.artifact.includes('<title>DartPath – Dart lernen und trainieren</title>') && now['index.html'].includes('DartPath – Learn and train darts') && JSON.parse(now['manifest.webmanifest']).short_name === 'DartPath', o2.slice(0, 3).join(' | '));
      const m = JSON.parse(now['manifest.webmanifest']); ok('Installierte App bleibt dieselbe: id, Start und Bereich unverändert', m.id === './' && m.start_url === './' && m.scope === './'); }
    ok('Probename: Titel, Manifest, Rechtsseiten, geteiltes Bild, Dateiname', files.artifact.includes('<title>Probe Wurf – Dart lernen und trainieren') && /"short_name": "Probe Wurf"/.test(files['manifest.webmanifest']) && files['nutzungsbedingungen.html'].includes('Nutzungsbedingungen – Probe Wurf') && files['index.html'].includes("'PROBE WURF'") && files['index.html'].includes('`probe-wurf-backup-') && /isn\\'t a Probe Wurf calls file/.test(files['index.html']));
    ok('Probename: Angaben des Betreibers bleiben, wie sie sind', files['impressum.html'].includes('Oche Testfirma'));
    ok('Technische Kennungen unverändert', ["'oche.v1'", "'oche.acct'", "'oche-calls'", "'oche-daten'", "'oche.profiles'", "'oche.mic'"].every(k => files['index.html'].includes(k)) && rd('name', 'sw.js').includes("startsWith('oche-')"));
    ok('Name mit Schadtext: Build bricht ab', py('tools/build.py', ['--out', a2], { ...env, OCHE_APP_NAME: "x'<b>" }).rc !== 0); ok('Mail-Vorlage mit neuem Namen', /Dein Probe Wurf-Code/.test(py('tools/appname.py', ['--mail'], e2).txt));
    // alte Daten in der App mit neuem Namen
    fs.copyFileSync(a2.replace('name.html', 'name-src.html'), path.join(SHOT, 'name-app.html')); const u = await testHtml(EXTRA, path.join(SHOT, 'name-app.html')), c = await b.newContext({ locale: 'de-DE', viewport: { width: 320, height: 700 } }), p = await c.newPage(); await p.goto(u); await wait(p, 200); await p.evaluate(DEMO, {}); await p.reload(); await wait(p, 200); const n = await p.evaluate(() => T.getS().sessions.length); await p.reload(); await wait(p, 300);
    ok('Neuer Name: vorhandener Stand ist da, Kopfzeile passt auf 320 px', n > 0 && await p.evaluate(() => T.getS().sessions.length) === n && await p.evaluate(() => /Probe Wurf/.test(document.querySelector('h1').textContent) && document.documentElement.scrollWidth <= 320)); await p.screenshot({ path: SHOT + 'neuer_name_320.png' }); await c.close();
  }

  const URLT = await testHtml(EXTRA, pwaSrc), URLI = await testHtml(EXTRA, pwaSrc, { intro: true });
  const srv = await serveDir(path.join(SHOT, 'pwa'), {}), srvI = await serveDir(path.join(SHOT, 'pwa'), { intro: true });
  const dev = async (o = {}) => {
    const ctx = o.ctx || await b.newContext({ locale: o.locale || 'de-DE', viewport: o.vp || { width: 390, height: 844 }, deviceScaleFactor: 1, colorScheme: o.scheme || 'dark', acceptDownloads: true });
    const p = await ctx.newPage(); p.errs = []; p.net = []; p.csp = []; all.push(p);
    p.on('pageerror', e => p.errs.push(e.message)); p.on('request', q => p.net.push(q.url())); p.on('console', m => { if (/Content Security Policy|Refused to/i.test(m.text())) p.csp.push(m.text().slice(0, 200)); });
    await p.addInitScript(() => { window.__ocheSyncDelay = 100; window.__ocheBotDelay = 5; });
    await p.goto(o.url || URLT); await wait(p, 300); return p;
  };
  const cl = async (p, a, x = '') => { const q = `[data-act="${a}"]${x}:not(.scrim):visible`, l = p.locator('#layer ' + q); await ((await l.count()) ? l : p.locator(q)).first().click({ timeout: 6000 }); };   // ein offenes Blatt geht vor
  const until = async (p, f, arg, ms = 8000) => { try { await p.waitForFunction(f, arg, { timeout: ms, polling: 50 }); return true; } catch (e) { return false; } };
  const vis = p => p.evaluate(() => ({ route: document.body.dataset.route, sheet: !!document.querySelector('#layer .sheet'), d: (history.state || {}).oche }));
  /* Anmelden nur über die Oberfläche: geht auch an der echten index.html ohne Test-Zugang */
  const login = async (p, mail, name) => {
    await cl(p, 'nav', '[data-arg="settings"]'); await cl(p, 'ac.open'); await p.fill('#acMail', mail); await cl(p, 'ac.send'); await p.waitForSelector('#acCode');
    await p.fill('#acCode', M.codes[mail].c); await cl(p, 'ac.verify');
    if (name) { await p.waitForSelector('#acName'); await p.fill('#acName', name); await cl(p, 'ac.setname'); }
    await p.waitForSelector('[data-act="ac.merge"], [data-act="ac.del"]'); if (await p.locator('[data-act="ac.merge"]').count()) await cl(p, 'ac.merge');
    await p.waitForSelector('[data-act="ac.del"]');
  };

  /* ================= Spracheingabe: Hinweis vor dem ersten Mal ================= */
  {
    const c = await b.newContext({ locale: 'de-DE', viewport: { width: 320, height: 700 } }); await c.addInitScript(() => { window.__n = 0; delete window.SpeechRecognition; window.webkitSpeechRecognition = class { start() { window.__n++; } stop() { this.onend && this.onend(); } abort() {} }; });
    const p = await dev({ ctx: c, url: URLI }), n = () => p.evaluate(() => window.__n), game = async () => { await p.evaluate(() => { T.closeLayer(); const S = T.getS(); S.profile.ob = S.profile.ob || 1; T.commit(); T.startGame(T.freeCfg('x01', { start: 501 })); }); await wait(p, 300); };
    await p.evaluate(() => { T.getS().profile.ob = 1; T.commit(); }); await p.reload(); await wait(p, 300); await game();
    await cl(p, 'g.mic'); await p.waitForSelector('.dlg'); const txt = await p.locator('.dlg').innerText(); await p.screenshot({ path: SHOT + 'spracheingabe.png' });
    ok('Spracheingabe: Hinweis vor dem ersten Start', await n() === 0 && /Google oder Apple/.test(txt) && /USA/.test(txt) && /Verstanden, starten/i.test(txt) && /Abbrechen/i.test(txt), txt.slice(0, 80)); await p.locator('.dlg .btn.secondary').click(); await wait(p, 300); ok('… Abbrechen: startet nicht, nichts gemerkt', await n() === 0 && await p.evaluate(() => localStorage.getItem('oche.mic') === null));
    await cl(p, 'g.mic'); await p.locator('.dlg .btn.primary').click(); await until(p, () => window.__n === 1); ok('… Verstanden: startet und bleibt gemerkt', await n() === 1 && await p.evaluate(() => localStorage.getItem('oche.mic')) === '1'); await cl(p, 'g.mic'); await wait(p, 200); await cl(p, 'g.mic'); await wait(p, 200); ok('… beim zweiten Mal ohne Hinweis', await n() === 2 && !await p.locator('.dlg').count()); await cl(p, 'g.mic');
    await p.evaluate(() => { T.go('settings'); }); await wait(p, 200); await cl(p, 'mic.forget'); ok('… in den Einstellungen zurücknehmen', await p.evaluate(() => localStorage.getItem('oche.mic') === null) && !await p.locator('[data-act="mic.forget"]').count()); ok('… ohne Fehler', !p.errs.length, p.errs[0]); await c.close();
  }

  /* ================= Schadtexte in allen Ansichten ================= */
  {
    const p = await dev(); await p.evaluate(DEMO, {});
    const res = await p.evaluate(async () => {
  const X='"\'><q9 x=1>',S0=JSON.parse(localStorage.getItem('oche.v1'));
  const hit=[];let seenTxt=0,steps=0;const look=w=>{steps++;if(document.body.innerText.includes("<q9"))seenTxt++;if(document.querySelector('q9')){hit.push(w+' :: '+document.querySelector('q9').parentElement.outerHTML.slice(0,160));document.querySelectorAll('q9').forEach(e=>e.remove());}
    for(const e of document.querySelectorAll('*'))for(const a of e.attributes)if(/^q9|^<q9|x=1>/.test(a.name))hit.push(w+' attr '+e.outerHTML.slice(0,160));};
  const mk=()=>{const s=JSON.parse(JSON.stringify(S0)),now=Date.now(),sm=()=>s.sessions[0].sm;
   const pl=[{nm:'A'+X,k:'me',w:1,legs:3,sets:0,avg:50,v:[60,60]},{nm:'B'+X,k:'guest',w:0,legs:1,sets:0,avg:40,v:[60]},{nm:'B2'+X,k:'bot',w:0,legs:1,ba:50,v:[60]}];
   for(const m of ['mp','bot','cricket','clock','halveit','shanghai','killer','konter','droute','bobs','drill','atc','ladder','random','score100','x01','level','quiz','warmup','placement','tech','z'+X])
    s.sessions.push({id:m+X,ts:now-1000,mode:m,n:3,t:'T'+X,sm:sm(),v:[{s:60,d:3,r:501,g:['T20','S1','MISS',X]}],res:{value:50,stars:1,passed:true,label:'L'+X,ab:0},tg:X,lt:X,mf:'F'+X,...(['mp','bot'].includes(m)?{mp:pl}:{pg:{v:'V'+X,pl:pl.map(p=>({...p,v:5,l:'l'+X,d:9})),dr:0}})});
   s.profile.name='N'+X;s.profile.settings.callerVoice=X;s.profile.plan={day:X,b:[{m:'drill',why:X,t:X}]};s.profile.target={k:'avg',v:60,by:X,ts:1,base:40};
   s.lastTrain={};for(const m of ['x01','mp','bot','atc','drill','ladder','random','score100','cricket','clock','halveit','shanghai','killer','konter','droute','bobs',X])s.lastTrain[m]='P'+X;
   s.vs={bots:{50:{w:1,l:1},[X]:{w:1,l:1}},guests:{['G'+X]:{n:1,w:1,p:1,d:1,hw:1,hl:1,ts:now}}};s.vsg={bots:{50:{m:{bobs:[1,1,1]},ts:1}},guests:{['G'+X]:{m:{bobs:[1,1,1],drill:[1,0,0]},ts:now}}};
   s.profile.lastMatch={vs:'mp',players:[{k:'me',nm:'A'+X},{k:'guest',nm:'B'+X}],start:501,ts:now-5e4};s.records={fewest501:{v:20,ts:now},[X]:{v:1,ts:1}};s.levels[X]={stars:1};s.days={[X]:[1,1]};s.agg[X]={};s.tipRef={[X]:[1,1,1]};s.tipsShown={[X]:1};s.profile.tech={hand:X,done:{[X]:5}};
   return s;};
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  const tour=async tag=>{
    for(const r of ['home','path','train','stats','settings','play','school','welcome']){T.setRoute(r);try{T.render();}catch(e){hit.push(tag+' FEHLER '+r+' '+e.message);}look(tag+' '+r);
     const n=document.querySelectorAll('#view [data-act]').length,seen=new Set();
     for(let i=0;i<n;i++){const e=document.querySelectorAll('#view [data-act]')[i];if(!e)break;const k=e.dataset.act,a=(e.dataset.arg||'');const key=k+(['sess','game','hist','help','info','gm'].some(q=>k.toLowerCase().includes(q))?a:'');if(seen.has(key)||/reset|backup|copy|reload|lang|setPref|share|shot|export|nav|ac\.|fr\.|lg\./i.test(k)||e.disabled)continue;seen.add(key);
      try{e.click();}catch(x){}await wait(4);look(tag+' '+r+'>'+k+':'+a);
      if(T.getG()){T.ACT['g.close']&&0;localStorage.removeItem('oche.v1.game');}
      T.closeLayer();T.setRoute(r);try{T.render();}catch(e){}
     }}
  };
  T.setS(T.migrate(mk()));await tour('migriert');
  // Freitextfelder nach migrate roh
  const s=T.migrate(mk()),Y='y'+X;s.profile.name=Y;for(const k in s.lastTrain)s.lastTrain[k]=Y;for(const q of s.sessions){q.t=Y;q.res.label=Y;q.mf=Y;if(q.lt!=null)q.lt=Y;for(const l of [q.mp,q.pg&&q.pg.pl])if(l)for(const z of l){z.nm=Y;if(z.l)z.l=Y;}if(q.pg)q.pg.v=Y;}
  for(const l of [s.profile.lastMatch,s.profile.lastGame])if(l)for(const z of l.players)if(z.k!=='me')z.nm=Y;
  s.vs.guests[Y]={n:1,w:1,p:1,d:1,hw:1,hl:1,ts:Date.now()};s.vsg.guests[Y]={m:{bobs:[1,1,1]},ts:Date.now()};
  T.setS(s);await tour('roh');
  return{hit:[...new Set(hit)],steps,seenTxt};
    });
    ok('Schadtexte (Import, Konto, Freunde, Namen): nirgends als HTML', !res.hit.length && res.steps > 120 && res.seenTxt > 20, res.hit.slice(0, 3).join(' | ') || `${res.steps} Schritte, ${res.seenTxt}-mal als Text zu sehen`);
    for (const h of ['#m=<img src=x onerror=alert(1)>', '#m=12345678"><q9>', '#<q9 x=1>', '#javascript:alert(1)']) { await p.goto(URLT + h); await wait(p, 150); }
    ok('Schadhafte #-Links: harmlos', await p.evaluate(() => !document.querySelector('q9, img[src="x"]')) && !p.errs.length, p.errs[0]);
    await p.context().close();
    // Antworten eines feindlichen Servers
    const q = await dev(), X = '"\'><q9 x=1>'; await login(q, 'boese@example.com', 'Boese_1'); const uid = M.uid('boese@example.com');
    M.prof[uid] = X; M.fr = null; M.fail = e => e.p.endsWith('/friend_sync') ? [200, { ok: true, now: Date.now(), n: 1, offers: [{ id: X, rev: 1, host: X, at: X, data: { v: 1, t: X, pl: [{ nm: X }] } }], in: [{ g: X, host: X, until: 9e15 }], out: [{ g: X, name: X, until: 9e15 }] }] : null;
    await q.reload(); await wait(q, 600); await cl(q, 'nav', '[data-arg="settings"]'); await cl(q, 'ac.open'); await wait(q, 300); const i1 = await q.evaluate(() => document.querySelectorAll('q9').length); await cl(q, 'fr.open'); await wait(q, 400);
    ok('Feindliche Server-Antworten: harmlos', i1 === 0 && await q.evaluate(() => !document.querySelector('q9')) && !q.errs.length, q.errs[0]); M.fail = null; await q.context().close();
  }

  /* ================= CSP und Netzwerk an der echten index.html ================= */
  {
    const p = await dev({ url: srv.url }), own = u => u.startsWith(srv.url) || u.startsWith(M.url + '/') || /^(blob|data):/.test(u);
    await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await wait(p, 400);
    ok('CSP: Service Worker, Manifest und Schriften gehen', await p.evaluate(async () => !!navigator.serviceWorker.controller && (await fetch('manifest.webmanifest')).ok && (await document.fonts.load('700 20px "Barlow Condensed"')).length > 0));
    ok('CSP: kein Verstoß im Normalbetrieb beim Start', !p.csp.length, p.csp[0]);
    for (const r of ['train', 'play', 'stats', 'home', 'settings']) { const l = p.locator(`[data-act="nav"][data-arg="${r}"]:visible`).first(); if (await l.count()) await l.click(); await wait(p, 120); }
    await cl(p, 'rec.open'); await cl(p, 'rec.toggle'); await wait(p, 700); await cl(p, 'rec.toggle'); await until(p, () => !!document.querySelector('.rec-grid .has')); await cl(p, 'rec.pick', '[data-arg="180"]'); await cl(p, 'rec.play'); await wait(p, 300);
    ok('CSP: Mikrofon-Aufnahme und Abspielen gehen', await p.evaluate(() => !!document.querySelector('.rec-grid .has')) && !p.csp.length, p.csp[0]);
    ok('CSP: Ton aus einer Blob-Adresse geht', await p.evaluate(() => new Promise(z => { const w = new Uint8Array(844); w.set([82, 73, 70, 70, 68, 3, 0, 0, 87, 65, 86, 69, 102, 109, 116, 32, 16, 0, 0, 0, 1, 0, 1, 0, 64, 31, 0, 0, 64, 31, 0, 0, 1, 0, 8, 0, 100, 97, 116, 97, 32, 3, 0, 0]); const a = new Audio(URL.createObjectURL(new Blob([w], { type: 'audio/wav' }))); a.oncanplay = () => z(true); a.onerror = () => z(false); a.load(); })));
    await cl(p, 'closeSheet'); await cl(p, 'nav', '[data-arg="home"]'); await login(p, 'csp@example.com', 'Csp_1'); await until(p, () => /Synchronisiert/.test(document.querySelector('.ac-sheet').innerText));
    ok('CSP: Konto geht (Anmelden, Name, Abgleich)', !!M.state[M.uid('csp@example.com')]);
    const dl = p.waitForEvent('download', { timeout: 6000 }); await cl(p, 'lg.export'); ok('CSP: Datei-Download geht', /^dartpath-alle-daten-.*\.json$/.test((await dl).suggestedFilename()));
    ok('CSP: bis hier kein einziger Verstoß', !p.csp.length, p.csp[0]);
    ok('Kein Tracking: alle Anfragen gehen an die eigene Seite oder den Konto-Server', p.net.length > 10 && p.net.every(own), [...new Set(p.net.filter(u => !own(u)))].slice(0, 3).join() || p.net.length + ' Anfragen');
    ok('Keine Cookies, kein Referrer', await p.evaluate(() => document.cookie === '') && !(await p.context().cookies()).length && M.log.every(e => !e.h.referer));
    // Angriffe: eingeschleustes Skript, Attribut, fremdes Ziel, fremdes Bild, base, Formular
    const at = await p.evaluate(async () => { const v = []; document.addEventListener('securitypolicyviolation', e => v.push(e.effectiveDirective)); window.pwned = 0;
      const s = document.createElement('script'); s.textContent = 'window.pwned=1'; document.body.append(s); const d = document.createElement('div'); d.innerHTML = '<img src="data:x" onerror="window.pwned=2"><a href="javascript:window.pwned=3" id="jx">x</a>'; document.body.append(d); document.querySelector('#jx').click();
      let f = 'ok'; try { await fetch('https://fremd.example/x'); } catch (e) { f = 'zu'; } const im = new Image(); im.src = 'https://fremd.example/y.png'; setTimeout('window.pwned=4', 0);   // Text als Code, wie eval – eval selbst gibt Playwright in evaluate() frei
     
      const bs = document.createElement('base'); bs.href = 'https://fremd.example/'; document.head.append(bs); await new Promise(z => setTimeout(z, 300)); return { p: window.pwned, f, base: document.baseURI, v: [...new Set(v)].sort() }; });
    ok('CSP: eingeschleuste Skripte laufen nicht, fremde Ziele sind zu', at.p === 0 && at.f === 'zu' && !at.base.includes('fremd') && ['base-uri', 'connect-src', 'img-src', 'script-src', 'script-src-attr', 'script-src-elem'].every(x => at.v.includes(x)), JSON.stringify(at));
    const pol = rd('pwa', 'index.html').match(/Content-Security-Policy" content="([^"]*)"/)[1]; ok('CSP: Regeln', /default-src 'none'/.test(pol) && /object-src 'none'/.test(pol) && /base-uri 'none'/.test(pol) && /form-action 'none'/.test(pol) && !/script-src[^;]*unsafe/.test(pol) && !/\*|https?:(?!\/\/127)/.test(pol), pol.slice(0, 60));
    const live = fs.readFileSync(path.join(REPO, 'index.html'), 'utf8').match(/Content-Security-Policy" content="([^"]*)"/)[1], c0 = JSON.parse(fs.readFileSync(path.join(DEV, 'src/config.json'), 'utf8')).url;
    ok('CSP im Repo: Netz nur zum eigenen Konto-Server', live.includes(`connect-src 'self'${c0 ? ' ' + c0 : ''};`)); await p.context().close();
  }

  /* ================= Rechtsseiten: Wege und Rückweg ================= */
  {
    const p = await dev({ url: srv.url }), foot = (pg, x = '') => p.locator(`${x} .lg-foot a[href^="${pg}"]:visible`).first(), page = () => p.evaluate(() => location.pathname.split('/').pop()), sh = () => p.evaluate(() => document.querySelector('main:not([hidden])') && [...document.querySelectorAll('main')].filter(m => m.offsetHeight).map(m => m.lang).join());
    await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await wait(p, 300);
    await foot('impressum').click(); await p.waitForURL(/impressum/); ok('Start → Impressum: ein Schritt, Sprache wie in der App', await sh() === 'de' && (await p.title()) === 'Impressum – DartPath');
    await p.locator('a.back').first().click(); await p.waitForURL(u => !/impressum/.test(u.href)); await wait(p, 300); ok('Zurück-Knopf: wieder auf Start', (await vis(p)).route === 'home' && !(await vis(p)).sheet);
    await cl(p, 'nav', '[data-arg="settings"]'); await foot('datenschutz').scrollIntoViewIfNeeded(); await foot('datenschutz').click(); await p.waitForURL(/datenschutz/); await p.locator('a.other[href^="nutzung"]').click(); await p.waitForURL(/nutzungsbedingungen/); await p.locator('a.other[href^="impressum"]').click(); await p.waitForURL(/impressum/); await p.goBack(); await wait(p, 400);
    let v = await vis(p); ok('Einstellungen → Datenschutz → Nutzungsbedingungen → Impressum → Zurück-Taste: wieder in den Einstellungen', v.route === 'settings' && !v.sheet, JSON.stringify(v));
    ok('… an derselben Stelle', await p.evaluate(() => document.querySelector('#view').scrollTop) > 300); await p.goBack(); await wait(p, 300); ok('… Zurück-Taste geht danach normal weiter (Start)', (await vis(p)).route === 'home');
    await cl(p, 'nav', '[data-arg="settings"]'); await cl(p, 'about'); await foot('impressum', '#layer').click(); await p.waitForURL(/impressum/); await p.goBack(); await wait(p, 400); ok('„Über Oche“ → Impressum → zurück: Blatt wieder offen', (await vis(p)).sheet && await p.locator('#layer .about').count() === 1);
    await cl(p, 'closeSheet'); await wait(p, 200); await cl(p, 'ac.open'); await p.fill('#acMail', 'tippe@example.com');
    const o = await p.evaluate(() => { const y = s => { const e = document.querySelector('.ac-sheet ' + s); return e ? e.getBoundingClientRect().top : -1; }; return { age: y('.ac-age'), link: y('.lg-foot'), go: y('[data-act="ac.send"]'), txt: document.querySelector('.ac-age').textContent }; });
    ok('Anmelden: Altersangabe und Datenschutz stehen vor dem Absenden', o.age > 0 && o.age < o.link && o.link < o.go && /16 Jahre/.test(o.txt) && /ohne Konto/.test(o.txt) && !/Eltern/.test(o.txt)); ok('Anmelden: Nutzungsbedingungen verlinkt, Datenschutz nur als Information', await foot('nutzungsbedingungen', '#layer').count() === 1 && /gelten die Nutzungsbedingungen/.test(await p.locator('.ac-sheet').innerText()) && !/stimm\S* .*Datenschutz|Datenschutz.*zustimm/i.test(await p.locator('.ac-sheet').innerText()) && !(await p.locator('.ac-sheet input[type=checkbox]').count())); await p.screenshot({ path: SHOT + 'anmelden.png' });
    await foot('datenschutz', '#layer').click(); await p.waitForURL(/datenschutz/); await p.locator('a.back').first().click(); await p.waitForSelector('#acMail'); ok('Anmelden → Datenschutz → zurück: Blatt offen, Adresse noch da', await p.inputValue('#acMail') === 'tippe@example.com');
    ok('… danach nichts mehr gemerkt', await p.evaluate(() => sessionStorage.getItem('oche.ret') === null)); await p.reload(); await wait(p, 400);
    ok('Neu laden ohne Rechtsseite: normaler Start', !(await vis(p)).sheet);
    await p.context().setOffline(true); await p.goto(srv.url + 'datenschutz.html?lang=en&theme=light'); ok('Offline: Datenschutz auf Englisch, helles Theme', await sh() === 'en' && await p.evaluate(() => getComputedStyle(document.body).color) === 'rgb(28, 36, 32)'); await p.locator('a.lang:visible').click(); await wait(p, 200); ok('Offline: Sprache umschalten behält das Theme', await sh() === 'de' && /theme=light/.test(p.url()));
    await p.evaluate(() => sessionStorage.removeItem('oche.ret')); await p.locator('a.back').first().click(); await wait(p, 500); ok('Offline, direkt aufgerufen: „Zurück zu Oche“ öffnet die App', (await vis(p)).route === 'home'); await p.goto(srv.url + 'nutzungsbedingungen.html'); ok('Offline: Nutzungsbedingungen', await page() === 'nutzungsbedingungen.html' && await p.title() === 'Nutzungsbedingungen – DartPath'); await p.goto(srv.url + 'impressum.html'); ok('Offline: Impressum', await page() === 'impressum.html' && await sh() === 'de'); ok('Rechtsseiten: kein CSP-Verstoß, kein Fehler', !p.csp.length && !p.errs.length, p.csp[0] || p.errs[0]);
    await p.context().setOffline(false); await p.context().close();
    const q = await dev({ url: srvI.url, locale: 'en-GB' }); ok('Erster Start: Fußzeile im Onboarding', await q.locator('.ob-hero').count() === 1 && /Legal notice/.test(await q.locator('.lg-foot').innerText())); await q.locator('.lg-foot a').first().click(); await q.waitForURL(/impressum/); ok('… Seite auf Englisch', await q.title() === 'Legal notice – DartPath'); await q.goBack(); await wait(q, 400); ok('… zurück im Onboarding', await q.locator('.ob-hero').count() === 1 && !q.errs.length); await q.context().close();
    const n = await b.newContext({ javaScriptEnabled: false, locale: 'de-DE' }), np = await n.newPage(); await np.goto(srv.url + 'datenschutz.html'); ok('Ohne JavaScript: beide Sprachen lesbar', await np.locator('main:visible').count() === 2); await np.goto(srv.url); ok('App ohne JavaScript: Hinweis und Links', /JavaScript/.test(await np.locator('body').innerText()) && await np.locator('a[href="impressum.html"]').count() === 1); await n.close();
  }

  /* ================= Rechtsseiten: Darstellung ================= */
  {
    const bad = [];
    for (const f of ['impressum', 'datenschutz', 'nutzungsbedingungen']) for (const l of ['de', 'en']) for (const th of ['light', 'dark']) for (const w of [320, 390, 820]) {
      const c = await b.newContext({ viewport: { width: w, height: 800 }, colorScheme: th === 'light' ? 'dark' : 'light' }), p = await c.newPage(); await p.goto(`${srv.url}${f}.html?lang=${l}&theme=${th}`); await wait(p, 60);
      const e = await p.evaluate(() => { const o = []; if (document.documentElement.scrollWidth > innerWidth) o.push('zu breit ' + document.documentElement.scrollWidth);
        const lum = c => { const a = c.match(/[\d.]+/g).slice(0, 3).map(x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * a[0] + .7152 * a[1] + .0722 * a[2]; }, bg = e => { for (; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (!/, 0\)$|transparent/.test(c)) return c; } return 'rgb(255,255,255)'; };
        for (const x of document.querySelectorAll('p, li, a, h1, h2, address, .gap')) { if (!x.offsetHeight) continue; const a = lum(getComputedStyle(x).color), b = lum(bg(x)), k = (Math.max(a, b) + .05) / (Math.min(a, b) + .05); if (k < 4.5) o.push('Kontrast ' + k.toFixed(1) + ' ' + x.tagName); }
        if ([...document.querySelectorAll('nav a')].some(a => a.offsetHeight && a.offsetHeight < 44)) o.push('Tippfläche'); if ([...document.querySelectorAll('h1')].filter(h => h.offsetHeight).length !== 1) o.push('h1'); return o; });
      if (e.length) bad.push(`${f} ${l} ${th} ${w}: ${e[0]}`); if (w === 390 || (w === 320 && l === 'de')) await p.screenshot({ path: `${SHOT}${f}_${l}_${th}_${w}.png`, fullPage: w === 390 }); await c.close();
    }
    ok('Rechtsseiten: 320 px bis Tablet, hell/dunkel, DE/EN – kein Überlauf, Kontrast ≥ 4,5', !bad.length, bad.slice(0, 4).join(' | '));
    const bad2 = [];
    for (const locale of ['de-DE', 'en-GB']) for (const scheme of ['dark', 'light']) for (const w of [320, 390, 820]) {
      const p = await dev({ locale, scheme, vp: { width: w, height: 700 } }); await p.evaluate(DEMO, { theme: scheme }); await p.evaluate(() => localStorage.setItem('oche.mic', '1')); await p.reload(); await wait(p, 250);
      for (const st of ['home', 'settings', 'about', 'mail', 'me', 'del', 'welcome']) {
        await p.evaluate(st => { T.closeLayer(); if (['home', 'settings'].includes(st)) T.go(st); else if (st === 'welcome') { T.setRoute('welcome'); T.render(); } else if (st === 'about') T.ACT.about(); else { T.openSheet('', 'x').classList.add('ac-sheet'); T.AC.step = st; T.AC.msg = T.AC.note = ''; document.querySelector('.sheet-body').innerHTML = T.acHtml(); } }, st); await wait(p, 40);
        const e = await p.evaluate(() => { const o = [], box = document.querySelector('.sheet') || document.querySelector('#view'), B = box.getBoundingClientRect(); if (document.documentElement.scrollWidth > innerWidth + 1) o.push('zu breit');
          for (const e of box.querySelectorAll('.lg-foot, .lg-foot a, .lg-data, .lg-data *, .ac-age')) { const q = e.getBoundingClientRect(); if (q.width && (q.right > B.right + 1 || q.left < B.left - 1 || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline')) o.push('ragt raus ' + e.className + e.tagName); if (e.matches('a, button') && q.height < 43.5) o.push('Tippfläche ' + e.textContent); }
          if (!box.querySelector('.lg-foot') && !document.querySelector('[data-act="ac.dodel"]')) o.push('ohne Links'); return o; }); if (e.length) bad2.push(`${locale} ${scheme} ${w} ${st}: ${e[0]}`);
        if (st === 'settings' && w === 320 && scheme === 'light') { await p.locator('[data-act="mic.forget"]').scrollIntoViewIfNeeded(); await p.locator('.lg-data').screenshot({ path: `${SHOT}daten_${locale}.png` }); }
        if (w === 320 && locale === 'de-DE' && scheme === 'light' || w === 390 && st === 'settings') await p.screenshot({ path: `${SHOT}app_${locale}_${scheme}_${w}_${st}.png` });
      }
      if (p.errs.length) bad2.push(p.errs[0]); await p.context().close();
    }
    ok('App: Fußzeile, Daten und Altersangabe in allen Größen, Sprachen und Themes', !bad2.length, bad2.slice(0, 4).join(' | '));
    const de = [...(rd('pwa', 'index.html').matchAll(/'ac\.(?:lg|st|e|mail)\.[\w.]+'/g))].map(x => x[0]); const cnt = {}; de.forEach(k => { cnt[k] = (cnt[k] || 0) + 1; }); ok('Neue Texte in DE und EN', Object.values(cnt).every(n => n % 2 === 0), Object.keys(cnt).filter(k => cnt[k] % 2).join());
  }

  /* ================= Update: installierte App mit altem Namen ================= */
  {
    const ALT = '82fedd1', dir = path.join(SHOT, 'update'), git = (...a) => spawnSync('git', ['-C', REPO, ...a], { maxBuffer: 1 << 26 });
    if (git('cat-file', '-e', ALT + ':index.html').status !== 0) console.log('ÜBERSPRUNGEN Update-Test: alter Stand nicht in der Git-Historie (flacher Checkout)');
    else {
      fs.rmSync(dir, { recursive: true, force: true }); fs.cpSync(path.join(SHOT, 'pwa'), dir, { recursive: true }); for (const f of PAGES) fs.rmSync(path.join(dir, f)); for (const f of ['index.html', 'sw.js', 'manifest.webmanifest']) fs.writeFileSync(path.join(dir, f), git('show', `${ALT}:${f}`).stdout);
      const s2 = await serveDir(dir, { intro: true }), p = await dev({ url: s2.url }); await p.evaluate(() => navigator.serviceWorker.ready);
      const day = Date.now() - 864e5; await p.evaluate(d => { const k = 'oche.v1', s = JSON.parse(localStorage.getItem(k) || 'null') || { v: 1, levels: {}, sessions: [] }; s.profile = Object.assign(s.profile || {}, { name: 'Bestand', xp: 4321, ob: 1, news: 11, wk: '2999-01-01' }); s.updatedAt = d; localStorage.setItem(k, JSON.stringify(s)); }, day); await p.reload(); await wait(p, 500);
      const vor = await p.title(); for (const f of ['index.html', 'sw.js', 'manifest.webmanifest', ...PAGES]) fs.copyFileSync(path.join(SHOT, 'pwa', f), path.join(dir, f));
      await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); }); const toast = p.locator('.pwa-toast'); let t1 = true; try { await toast.first().waitFor({ state: 'visible', timeout: 15000 }); await toast.first().click(); } catch (e) { t1 = false; }
      await until(p, () => /DartPath/.test(document.title)); await wait(p, 600); const x = await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('oche.v1')); return { t: document.title, n: s.profile.name, xp: s.profile.xp, li: document.querySelectorAll('.news-list li').length, tx: (document.querySelector('.news-list') || {}).innerText || '' }; });
      ok('Update vom alten Stand: Hinweis, neuer Name, Daten bleiben', /^Oche/.test(vor) && t1 && /^DartPath/.test(x.t) && x.n === 'Bestand' && x.xp === 4321, JSON.stringify([vor, t1, x])); ok('… Neuigkeit genau einmal: neuer Name, Daten bleiben', x.li === 1 && /DartPath/.test(x.tx) && /Daten bleiben/.test(x.tx), x.tx); await p.screenshot({ path: SHOT + 'neuigkeit.png' });
      await cl(p, 'closeSheet'); await p.context().setOffline(true); await p.reload(); await wait(p, 400); ok('… danach offline startbar, Meldung kommt nicht wieder', /^DartPath/.test(await p.title()) && !await p.locator('.news-list').count() && !p.errs.length, p.errs[0]); await p.context().close(); s2.close();
    }
  }

  /* ================= Farb-Ersatz für Browser ohne light-dark() ================= */
  {
    const h = rd('pwa', 'index.html'), alt = path.join(SHOT, 'alt.html'), neu = path.join(SHOT, 'neu.html'), strip = x => x.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '').replace(/<script id="pwa-boot">[\s\S]*?<\/script>/, '');
    fs.writeFileSync(neu, strip(h)); const main = h.match(/<style>([\s\S]*?)<\/style>/)[0];
    // so sieht es ein alter Browser: light-dark() ungültig, der Ersatz aktiv
    fs.writeFileSync(alt, strip(h).replace(main, main.replace(/light-dark\(/g, 'gibtsnicht(')).replace('@supports not (color:light-dark(#000,#fff))', '@supports (color:red)'));
    const { serve } = require('./env'), A = await serve(alt), N = await serve(neu), bad = [];
    for (const sys of ['light', 'dark']) for (const th of ['', 'light', 'dark']) { const get = async u => { const c = await b.newContext({ colorScheme: sys, viewport: { width: 390, height: 844 } }), p = await c.newPage(); await p.goto(u); await wait(p, 250);
        const x = await p.evaluate(th => { const r = document.documentElement; if (th) r.setAttribute('data-theme', th); else r.removeAttribute('data-theme'); const names = [...new Set([...document.styleSheets].flatMap(s => [...s.cssRules]).filter(q => q.selectorText === ':root').flatMap(q => [...q.style]).filter(n => n.startsWith('--') && !n.startsWith('--sh-')))], d = document.createElement('i'); document.body.append(d); const o = {}; for (const n of names) { d.style.color = ''; d.style.color = `var(${n})`; o[n] = getComputedStyle(d).color; }
          d.outerHTML = '<div class="mult-row"><button aria-pressed="true" class="d" id="zz">x</button></div>'; o.btn = getComputedStyle(document.querySelector('#zz')).color; return o; }, th); await c.close(); return x; };
      const x = await get(N.url), y = await get(A.url); for (const k in x) if (x[k] !== y[k]) bad.push(`${sys}/${th} ${k}: ${x[k]} ≠ ${y[k]}`); if (Object.keys(x).length < 40) bad.push('zu wenig Farben'); }
    ok('Ältere Browser ohne light-dark(): gleiche Farben, alle Theme-Kombinationen', !bad.length, bad.slice(0, 3).join(' | '));
  }

  /* ================= Alle Daten: exportieren, einlesen, löschen ================= */
  {
    const p = await dev(); await p.evaluate(DEMO, {}); await p.reload(); await wait(p, 300);
    await p.evaluate(async () => { T.getS().profile.name = 'Erste'; T.commit(); const id = T.createProfile('Zweite'), s = T.migrate(JSON.parse(JSON.stringify(T.getS()))); s.profile.name = 'Zweite'; s.updatedAt = 777; s.sessions = s.sessions.slice(0, 3); localStorage.setItem(T.profKey(id), JSON.stringify(s)); await T.recPut('180', { blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'audio/webm' }), type: 'audio/webm', ts: 1 }); localStorage.setItem('oche.errlog', '[{"m":"Testfehler"}]'); });
    await login(p, 'daten@example.com', 'Daten_1'); await until(p, () => T.AC.st === 'ok' && !T.AC.run);
    const exp = async () => { const d = p.waitForEvent('download', { timeout: 8000 }); await cl(p, 'lg.export'); return fs.readFileSync(await (await d).path(), 'utf8'); };
    const tok = await p.evaluate(() => { const s = T.acLoad().links.main.s; return [s.a, s.r]; });
    M.h4 = 1; const t1 = await exp(), d1 = JSON.parse(t1); M.h4 = 0;
    ok('Export: beide Profile, Gerätedaten, Aufnahme, Konto', d1.profiles.length === 2 && d1.profiles.every(x => x.state.sessions.length > 0) && d1.device['oche.errlog'][0].m === 'Testfehler' && d1.recordings.items[0].id === '180' && d1.accounts[0].email === 'daten@example.com' && d1.accounts[0].server.sign_ins[0].ip === '192.0.2.7' && !!d1.accounts[0].server.progress.data);
    ok('Export: keine Anmelde-Schlüssel', !tok.some(x => t1.includes(x)) && !/"(a|r)":"at\./.test(t1));
    const d2 = JSON.parse(await exp()); ok('Export ohne konten_h4.sql: Name, Stand und Matches trotzdem dabei', d2.accounts[0].server.username.username === 'Daten_1' && d2.accounts[0].server.progress.version > 0 && !!d2.accounts[0].server.friends);
    M.down = 503; const d3 = JSON.parse(await exp()); M.down = 0; ok('Export bei Serverausfall: Gerätedaten ja, Konto als fehlend gemeldet', d3.profiles.length === 2 && d3.accounts[0].server === null && /ohne die Daten aus dem Konto/.test(await p.locator('#toast, .toast').first().innerText()));

    const q = await dev(); const imp = async t => { await q.evaluate(t => { T.importText(t); }, t); await q.locator('.dlg .btn.primary').click(); await until(q, () => !document.querySelector('.dlg')); await wait(q, 500); };
    await imp(t1); const n1 = await q.evaluate(async () => ({ l: T.PROF.list.map(p => p.nm || T.getS().profile.name), s: T.getS().sessions.length, z: JSON.parse(localStorage.getItem(T.profKey(T.PROF.list[1].id))).sessions.length, r: T.REC.keys.has('180'), sv: T.getS().sv, a: Object.keys(T.acLoad().links).length }));
    ok('Einlesen auf neuem Gerät/neuer Adresse: alle Profile und Aufnahmen da, kein Konto', n1.l.join() === 'Erste,Zweite' && n1.s === d1.profiles[0].state.sessions.length && n1.z === 3 && n1.r && !n1.sv && !n1.a, JSON.stringify(n1));
    await imp(t1); ok('Zweimal einlesen: kein doppeltes Profil', await q.evaluate(() => T.PROF.list.length) === 2);
    const bad = JSON.parse(t1); bad.profiles[1] = { name: '<q9>'.repeat(9), state: { profile: 1 } }; bad.profiles.push({ name: '"><q9 x=1>', state: { profile: { name: '<q9>' }, levels: {}, sessions: 'x', updatedAt: 5 } }, 7, null); bad.recordings = { items: [{ id: '__proto__', data: 'x' }, { id: '140', data: '%%%' }, 5] };
    await imp(JSON.stringify(bad)); await q.evaluate(() => T.ACT['prof.open']()); ok('Beschädigte Datei: Unbrauchbares wird ausgelassen, nichts wird HTML', await q.evaluate(() => !document.querySelector('q9') && T.PROF.list.length === 3) && !q.errs.length, q.errs[0]);
    await q.evaluate(() => { T.closeLayer(); T.importText('{"app":"oche-daten","profiles":[]}'); }); ok('Leere Datei: abgelehnt', !(await q.locator('.dlg').count())); await q.context().close();

    // Alles vom Gerät löschen, zweiter Tab offen
    const tab = await dev({ ctx: p.context() }); await p.bringToFront(); await p.evaluate(() => { T.closeLayer(); T.go('settings'); }); await cl(p, 'lg.wipe'); await p.locator('.dlg .btn.primary').click(); ok('Löschen: Abbrechen lässt alles, wie es ist', await p.evaluate(() => !!localStorage.getItem('oche.v1')));
    await wait(p, 350); await cl(p, 'lg.wipe'); ok('Löschen: Text sagt, dass das Konto bleibt', /Konto und der Spielstand darin bleiben/.test(await p.locator('.dlg').innerText())); await p.locator('.dlg .btn.danger').click(); await until(p, () => /Alles gelöscht/.test(document.body.innerText)); await wait(tab, 600);
    const left = await p.evaluate(async () => ({ k: Object.keys(localStorage).filter(k => k.startsWith('oche.')), n: T.getS().sessions.length, prof: T.PROF.list.length, r: T.REC.keys.size, ss: Object.keys(sessionStorage), v: (localStorage.getItem('oche.v1') || '').includes('Erste') }));
    ok('Alles vom Gerät gelöscht (Profile, Sicherungen, Konto-Daten, Aufnahmen, Fehlerbericht)', left.n === 0 && left.prof === 1 && left.r === 0 && !left.v && !left.ss.length && left.k.every(k => ['oche.v1', 'oche.acct'].includes(k)), JSON.stringify(left)); ok('… Konto am Server bleibt, Sitzung ist beendet', !!M.state[M.uid('daten@example.com')] && !Object.values(M.sess).some(s => s.uid === M.uid('daten@example.com')));
    await tab.evaluate(() => { T.commit(); }); ok('… offener zweiter Tab schreibt nichts zurück', await p.evaluate(() => !(localStorage.getItem('oche.v1') || '').includes('Erste')) && !tab.errs.length);
    // Danach wieder anmelden und das Konto löschen
    await login(p, 'daten@example.com'); await until(p, () => T.AC.st === 'ok' && !T.AC.run); ok('Wieder anmelden: Stand aus dem Konto ist da', await p.evaluate(() => T.getS().sessions.length) > 0);
    const id = M.uid('daten@example.com'); await cl(p, 'ac.del'); ok('Konto löschen: sagt, was gelöscht wird, Export davor möglich', /Matches mit Freunden/.test(await p.locator('.ac-sheet').innerText()) && await p.locator('.ac-sheet [data-act="lg.export"]').count() === 1); await cl(p, 'ac.dodel'); await until(p, () => !document.querySelector('.ac-sheet')); ok('Konto gelöscht: Server leer, Gerät behält die Spiele', !M.users[id] && !M.state[id] && await p.evaluate(() => T.getS().sessions.length > 0 && !T.acOn()));
    ok('Alter wird nirgends gespeichert oder gesendet', !M.log.some(e => /"(age|alter|birth)/i.test(e.b)) && !/"(age|alter|birth)/i.test(t1)); await p.context().close();
  }

  /* ================= Bremse, Mail-Limit, pausiertes Projekt ================= */
  {
    const p = await dev(); await p.evaluate(DEMO, {}); await p.evaluate(() => { window.__ocheSyncRetry = 0; }); await p.reload(); await wait(p, 200); await login(p, 'rate@example.com', 'Rate_1'); await until(p, () => T.AC.st === 'ok' && !T.AC.run); await p.evaluate(() => T.closeLayer());
    const u = M.uid('rate@example.com'), v0 = M.state[u].version; M.fail = e => e.p.endsWith('/save_state') ? [429, { code: 'PT429', message: 'too many requests' }] : null;
    const xp = await p.evaluate(() => { T.getS().profile.xp += 111; T.commit(); return T.getS().profile.xp; }); await until(p, () => T.AC.st === 'slow'); await wait(p, 700);
    const n = M.n('save_state'); ok('Bremse: verständlicher Hinweis, kein Dauerfeuer', await p.evaluate(() => T.AC.st) === 'slow' && n < 6 && /macht kurz Pause/.test(await p.evaluate(() => T.acT('st.slow')))); ok('Bremse: nichts verloren', M.state[u].version === v0 && await p.evaluate(() => T.getS().profile.xp) === xp);
    await p.reload(); await wait(p, 400); M.fail = null; ok('Bremse: auch nach dem Neuladen noch alles da', await p.evaluate(() => T.getS().profile.xp) === xp); await p.evaluate(() => T.acSync({ pull: true })); await until(p, () => T.AC.st === 'ok' && !T.AC.run); ok('Bremse vorbei: Stand kommt nach, genau einmal', M.of('rate@example.com').profile.xp === xp);
    await p.evaluate(() => { T.go('settings'); }); await cl(p, 'ac.open'); await cl(p, 'ac.editname'); M.fail = e => e.p.endsWith('/set_username') ? [200, { ok: false, reason: 'rate' }] : null; await p.fill('#acName', 'Neu_1'); await cl(p, 'ac.setname'); await p.waitForSelector('.ac-msg'); ok('Benutzername: zu viele Versuche verständlich', /Zu viele Versuche/.test(await p.locator('.ac-msg').innerText())); M.fail = null; await p.context().close();
    const q = await dev(); await cl(q, 'nav', '[data-arg="settings"]'); await cl(q, 'ac.open'); await q.fill('#acMail', 'neu@example.com');
    for (const [w, f, re] of [['Mail-Limit', [429, { code: 429, error_code: 'over_email_send_rate_limit' }], /in einer Stunde/], ['zu viele Anfragen', [429, { code: 429, error_code: 'over_request_rate_limit' }], /Zu viele Versuche/], ['Mail-Versand kaputt', [500, { code: 500, error_code: 'unexpected_failure' }], /nicht verschickt/]]) { M.fail = () => f; await cl(q, 'ac.send'); ok('Anmelden, ' + w + ': verständliche Meldung', await until(q, r => { const e = document.querySelector('.ac-msg'); return !!e && new RegExp(r).test(e.textContent); }, re.source)); }
    M.fail = null; for (const [w, d] of [['pausiertes Projekt (540)', 540], ['Server aus', 'net']]) { M.down = d; await cl(q, 'ac.send'); ok('Anmelden, ' + w + ': „spielen kannst du trotzdem“', await until(q, () => { const e = document.querySelector('.ac-msg'); return !!e && /spielen kannst du trotzdem/.test(e.textContent); })); await wait(q, 100); await q.fill('#acMail', 'neu' + w.length + '@example.com'); }
    M.down = 0; ok('Fehler landen nicht als Absturz', !q.errs.length); await q.context().close();
  }

  const errs = all.flatMap(p => p.errs); ok('Keine JS-Fehler', !errs.length, errs.slice(0, 3).join(' | ')); ok('Server: keine unsauberen Anfragen', !M.bad.length, [...new Set(M.bad)].join());
  await b.close(); if (!process.env.V) console.log(R.join('\n')); const f = R.filter(x => x.startsWith('FAIL')).length; console.log(`${R.length - f}/${R.length} bestanden`); process.exit(f ? 1 : 0);
})().catch(e => { if (!process.env.V) console.log(R.join('\n')); console.log('ABBRUCH', String(e && e.stack).slice(0, 600)); process.exit(2); });

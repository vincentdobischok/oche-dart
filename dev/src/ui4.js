/* =========================================================
   MULTIPLAYER & BOTS: SETUP, SPIEL, ERGEBNIS
   Alle Namen kommen (auch) aus dem Speicher → immer esc().
   ========================================================= */
let MPS = null;        // Setup-Entwurf
let BOTD = null;       // Bot-Entwurf im Sheet
const meName = () => S.profile.name || STORED_ME;
const BOT_DELAY = () => (typeof window.__ocheBotDelay === 'number' ? window.__ocheBotDelay : 520);
const isMatch = () => !!G && G.cfg.type === 'match';
function guestList() {
  return Object.keys(S.vs.guests).sort((a, b) => (S.vs.guests[b].ts || 0) - (S.vs.guests[a].ts || 0)).slice(0, 12);
}
function botLabel(p) { return p.my ? t('st.mylevel') : (botPresetName(p.avg) || avgT(Math.round(p.avg))); }
/* Standard (F15): First to 3 Legs, Double-Out, Anwurf zufällig und wechselnd */
function openMatchSetup(vs, keep) {
  const lm = S.profile.lastMatch;
  const keepGm = MPS && MPS.gm && MPS.gm !== 'botlad' ? MPS.gm : 'x01', keepPo = MPS && MPS.po;
  MPS = { vs: vs === 'bot' ? 'bot' : 'mp', players: [{ nm: meName(), k: 'me' }], start: 501, dOut: 'on', dIn: 'off', fmt: 'ft', legs: 3, sets: 0, startMode: 'rnd', more: false, team: 0, gm: keepGm, po: keepPo || poDefaults() };
  // Regeln vom letzten Mal übernehmen, Spieler nicht (dafür gibt es „Nochmal wie zuletzt“)
  if (lm) for (const k of ['start', 'dOut', 'dIn', 'fmt', 'legs', 'sets', 'startMode']) MPS[k] = lm[k];
  if (MPS.vs === 'bot') MPS.players.push(mkBotPlayer(lastBotAvg(), null, false));
  if (!keep) { closeLayer(); go('play'); }
}
function lastBotAvg() {
  const lm = S.profile.lastMatch, b = lm && lm.players.find(p => p.k === 'bot');
  return b ? b.avg : (S.profile.botAvg || BOT_PRESETS[2].avg);
}
/* Spielerfarben (C9): eigene Profile behalten ihre Farbe, Gäste und Bots bekommen die nächste freie */
function playerColors(players) {
  const used = new Set(), out = players.map(p => {
    const pr = p.k === 'me' ? curProf() : p.k === 'prof' ? profById(p.pid) : null;
    if (pr && !used.has(pr.c % 8)) { used.add(pr.c % 8); return pr.c % 8; }
    return -1;
  });
  let n = 0;
  return out.map(c => { if (c >= 0) return c + 1; while (used.has(n % 8) && used.size < 8) n++; const v = n % 8; used.add(v); n++; return v + 1; });
}
/* 2 gegen 2: X01 und Cricket mit Freunden (auch mit Bots in der Runde) */
const TEAM_GM = ['x01', 'cricket'];
const teamOn = () => !!MPS && !!MPS.team && MPS.vs !== 'bot' && TEAM_GM.includes(MPS.gm);
const teamWhy = () => teamOn() && MPS.players.length !== 4 ? t('mp.team.need', { n: MPS.players.length }) : '';
const sideColors = c => { const p = playerColors(c.players); return isTeam(c) ? p.map((x, i) => p[i % 2]) : p; };
/* „Nochmal wie zuletzt“ (Phase J): lastMatch (X01-Match) oder lastGame (alles andere) – was später begonnen hat */
function lastPlay() {
  const m = S.profile.lastMatch, g = S.profile.lastGame;
  return g && (!m || g.ts > m.ts) ? g : m;
}
const lastPl = list => list.map(p => ({ k: p.k, nm: p.nm, pid: p.pid, avg: p.avg, dq: p.dq, my: p.my }));   // nur diese Felder: keine Freund-Kennung (fr/fo) im Spielstand
const lastTs = () => { const p = S.profile; return Math.max(Date.now(), ...[p.lastMatch, p.lastGame].map(o => o ? o.ts + 1 : 0)); };   // auch bei falsch gehender Uhr eines anderen Geräts gilt das eben gestartete Spiel, hier und beim Abgleich
/* Gestartetes Spiel merken; speichern muss der Aufrufer */
function noteLast(m, o, players = [{ nm: meName(), k: 'me' }], vs = 'mp', startMode = 'rnd', team = 0) {
  const x = cleanLastGame({ m, o, players: lastPl(players), vs, startMode, ts: lastTs(), team });
  if (x) S.profile.lastGame = x;
}
/* Anzeige für „Start“ und „Spielen“: Farbe, Name, Regeln, Mitspieler */
function lastInfo() {
  const g = lastPlay();
  if (!g) return null;
  const nm = p => p.k === 'prof' && profById(p.pid) ? profName(profById(p.pid)) || p.nm : pn(p.k === 'me' ? { k: 'me', nm: meName() } : p);
  let rules, who = g.team ? [0, 1].map(i => `${nm(g.players[i])} & ${nm(g.players[i + 2])}`).join(' – ') : g.players.length > 1 ? g.players.map(nm).join(' · ') : t('setup.vs.solo');
  if (!g.m) rules = [g.start, formatText(g), g.dOut === 'off' ? t('w.sout') : '', g.dIn === 'on' ? t('w.din') : ''].filter(Boolean).join(' · ');
  else if (g.m === 'x01') rules = String(g.o.start);
  else if (g.m === 'botlad') { rules = t('lad.step', { n: g.o.i + 1 }); who = [nm(g.players[0]), BOT_LADDER[g.o.i].nm].join(' · '); }
  else rules = partyVariant({ mode: g.m, params: partyParams(g.m, poToParams(g.m, g.o), g.players.length) });
  const m = g.m || 'x01';
  return { m, cls: pmCls(m), name: m === 'x01' ? 'X01' : pmName(m), rules, who };
}
function mpFromLast(lm) {
  const players = [], po = MPS && MPS.po || poDefaults(), gm = lm.m || 'x01', R = gm === 'x01' ? lm : S.profile.lastMatch || {};
  if (lm.m) po[gm] = { ...poDefaults()[gm], ...JSON.parse(JSON.stringify(lm.o)) };
  for (const p of lm.players) {
    if (p.k === 'me') players.push({ nm: meName(), k: 'me' });
    else if (p.k === 'prof') { const pr = profById(p.pid); if (pr && p.pid !== PROF.cur) players.push({ nm: profName(pr), k: 'prof', pid: p.pid }); }
    else if (p.k === 'bot') players.push(mkBotPlayer(p.avg, p.my ? p.dq : null, p.my));
    else if (p.nm.toLowerCase() !== meName().toLowerCase()) players.push({ nm: p.nm, k: 'guest'/*<pwa>*/, ...frBy(p.nm)/*</pwa>*/ });
  }
  if (!players.some(p => p.k === 'me')) players.unshift({ nm: meName(), k: 'me' });
  uniqueBotNames(players);
  return { vs: lm.vs, gm, po, players: players.slice(0, 8), start: R.start || 501, dOut: R.dOut || 'on', dIn: R.dIn || 'off', fmt: R.fmt || 'ft', legs: R.legs || 3, sets: R.sets || 0, startMode: lm.startMode, more: false, team: lm.team ? 1 : 0 };
}
/* „Nochmal wie zuletzt“: gleiches Spiel mit einem Tipp; was ausgelost wird (Killer-Zahlen, Checkouts …), wird neu ausgelost. Fehlt jemand (Profil gelöscht), erst die Spieler zeigen statt still zu dritt statt zu viert zu starten */
function playLast() {
  const g = lastPlay();
  if (!g) { openMatchSetup('mp'); return; }
  if (g.m === 'x01') { noteLast('x01', g.o); commit(); startGame(freeCfg('x01', { start: g.o.start })); return; }
  // Bot-Leiter: derselbe Gegner; ist er (z. B. nach einem zurückgenommenen Sieg) wieder gesperrt, die Leiter zeigen
  if (g.m === 'botlad') { if (g.o.i > (S.profile.lad || 0)) { openPartySetup('botlad'); toast(esc(t('play.lastLad'))); } else startLadder(g.o.i); return; }
  MPS = mpFromLast(g);
  if (MPS.players.length < g.players.length) { go('play'); toast(esc(t('play.lastGone'))); return; }
  /*<pwa>*/const off = frLastOff(g); if (off.length) { go('play'); toast(esc(frT('lastOff', { name: off.join(', ') })), null, 5000); return; }
  /*</pwa>*/  startMatchFromSetup();
}
function mkBotPlayer(avg, dq, my) {
  const p = { nm: '', k: 'bot', avg: Math.round(clamp(avg, BOT_MIN_AVG, BOT_MAX_AVG) * 10) / 10, dq: Math.round((dq == null ? botDqFor(avg) : dq) * 10) / 10, my: !!my };
  p.nm = 'Bot · ' + stored(() => botLabel(p));
  return p;
}
function uniqueBotNames(list) {
  const seen = {};
  for (const p of list) if (p.k === 'bot') {
    const base = 'Bot · ' + stored(() => botLabel(p));
    seen[base] = (seen[base] || 0) + 1;
    p.nm = seen[base] > 1 ? `${base} ${seen[base]}` : base;
  }
}
/* Werte für "Auf meinem Level" */
function myLevelData() {
  const today = dayKey();
  const s30 = periodSm(addDays(today, -29)), all = periodSm(null);
  let legSm = emptySm(), nl = 0;
  for (let i = S.sessions.length - 1; i >= 0 && nl < 20; i--) {
    const sm = S.sessions[i].sm, L = (sm.legs || 0) + (sm.ll || 0);
    if (L > 0 && sm.pd > 0) { mergeSm(legSm, sm); nl += L; }
  }
  let avg = null, dq = null, src = '';
  if (s30.pd >= 90) { avg = avgOf(s30); src = t('my.30'); }
  if (nl >= 3 && legSm.pd >= 90) {
    avg = avg != null ? 0.6 * avg + 0.4 * avgOf(legSm) : avgOf(legSm);
    src = (src ? src + ' + ' : '') + t('my.legs', { n: nl });
  }
  if (avg == null && all.pd >= 30) { avg = avgOf(all); src = t('my.all'); }
  const pl = S.profile.placement;
  if (avg == null && pl) { avg = pl.avg; if (plDq(pl) != null) dq = plDq(pl); src = t('st.place'); }
  if (avg == null) { avg = 40; src = t('my.def'); }
  const d30 = dblPct(s30), dAll = dblPct(all);
  if (d30 && d30.a >= 20) dq = d30.p;
  else if (dAll && dAll.a >= 20) dq = dAll.p;
  else if (dq == null) dq = botDqFor(avg);
  const f9 = f9Of(s30) ?? f9Of(all);
  return { avg: clamp(avg, BOT_MIN_AVG, BOT_MAX_AVG), dq: clamp(dq, 3, 60), f9, src };
}
function mpSeg(key, options) {
  return `<div class="seg ${options.length === 3 ? 'three' : options.length === 4 ? 'four' : ''} big" role="group">${options.map(([v, l]) => `<button aria-pressed="${String(MPS[key]) === String(v)}" data-act="mp.opt" data-arg="${key}=${v}">${l}</button>`).join('')}</div>`;
}
function viewMpSetup() {
  if (!MPS) openMatchSetup('mp', true);
  poGuard();
  const s = MPS, bot = s.vs === 'bot', n = s.players.length, team = teamOn(), pc0 = playerColors(s.players), pcs = team ? pc0.map((x, i) => pc0[i % 2]) : pc0;
  const rows = s.players.map((p, i) => `<li class="prow ${p.k} pc${pcs[i]}">
      <span class="pdot" aria-hidden="true">${p.k === 'bot' ? icon('cpu') : esc((pn(p).trim()[0] || '?').toUpperCase())}</span>
      ${p.k === 'bot' ? `<button class="pnm" data-act="mp.editBot" data-arg="${i}" aria-label="${t('mp.editBot')}"><b>${esc(pn(p))}</b><small>${team ? `<span class="team-tag">${esc(t('mp.team.n', { n: i % 2 + 1 }))}</span> · ` : ''}${t('mp.botInfo', { a: fmt(p.avg), b: fmt(p.dq, 0) })}</small></button>`
        : `<span class="pnm"><b>${esc(pn(p))}</b><small>${team ? `<span class="team-tag">${esc(t('mp.team.n', { n: i % 2 + 1 }))}</span> · ` : ''}${esc(p.k === 'me' ? t('mp.me') : p.k === 'prof' ? t('mp.prof') : /*<pwa>*/frSub(p) || /*</pwa>*/t('mp.guest'))}</small></span>`}
      <button class="icon-btn sm" data-act="mp.move" data-arg="${i}:-1" aria-label="${t('mp.up')}" ${i === 0 ? 'disabled' : ''}>${icon('up')}</button>
      <button class="icon-btn sm" data-act="mp.move" data-arg="${i}:1" aria-label="${t('mp.down')}" ${i === n - 1 ? 'disabled' : ''}>${icon('down')}</button>
      ${p.k === 'me' ? '<span class="icon-sp"></span>' : `<button class="icon-btn sm" data-act="mp.del" data-arg="${i}" aria-label="${t('mp.remove')}">${icon('close')}</button>`}
    </li>`).join('');
  const used = new Set(s.players.map(p => p.nm.toLowerCase()));
  const profs = PROF.list.filter(pr => pr.id !== PROF.cur && !s.players.some(p => p.k === 'prof' && p.pid === pr.id));
  const guests = guestList().concat(Object.keys(S.vsg.guests).filter(g => !S.vs.guests[g]).sort((a, b) => S.vsg.guests[b].ts - S.vsg.guests[a].ts)).slice(0, 12).filter(g => !used.has(g.toLowerCase()));
  let fr = '';
  /*<pwa>*/fr = frChips(used); const frN = new Set(frLive().map(x => frNick(x[1]).toLowerCase())); for (let i = guests.length - 1; i >= 0; i--) if (frN.has(guests[i].toLowerCase())) guests.splice(i, 1);/*</pwa>*/
  const recent = (fr || profs.length || guests.length) && n < 8 ? `<div class="guest-chips recent" aria-label="${esc(t('mp.recent'))}">
      ${fr}${profs.map(pr => `<button class="pchip pc${(pr.c % 8) + 1}" data-act="mp.addProf" data-arg="${pr.id}"><i aria-hidden="true"></i>${esc(profName(pr))}<small>${esc(t('mp.profShort'))}</small></button>`).join('')}
      ${guests.map(g => `<button data-act="mp.addGuest" data-arg="${esc(g)}">${icon('plus')}${esc(g)}</button>`).join('')}
    </div>` : '';
  const add = `
    ${bot ? '' : `<div class="add-row"><input id="mpName" maxlength="20" autocomplete="off" enterkeyhint="done" placeholder="${t('mp.name.ph')}" aria-label="${t('mp.name.aria')}"><button class="btn secondary small" data-act="mp.add">${icon('plus')}${t('mp.add')}</button></div>`}
    ${bot ? '' : recent}
    ${/*<pwa>*/(bot ? '' : frSetupBtn(n >= 8)) + /*</pwa>*/''}
    ${bot ? '' : `<button class="btn ghost" data-act="mp.botSheet" data-arg="-1" ${n >= 8 ? 'disabled' : ''}>${icon('cpu')}${t('mp.addBot')}</button>`}`;
  const h2h = isVs(s.gm) ? vsLine(s.gm, s.players) : s.gm && s.gm !== 'x01' ? '' : bot ? botRecordLine() : guestH2HLine();
  const reason = teamWhy() || (n < 2 ? t('mp.need2') : '');
  const starter = s.startMode === 'bull' ? t('mp.st.bull') : s.startMode === 'fix' ? t(isDu(s.players[0]) ? 'mp.st.fixed.me' : 'mp.st.fixed', { name: pn(s.players[0]) }) : t('mp.st.rnd');
  return `
  <header class="topbar">
    <button class="icon-btn" data-act="play.pick" aria-label="${esc(t('gm.back'))}">${icon('back')}</button>
    <div class="title"><span class="eyebrow">${esc(t('play.title'))}</span><h1>${esc(t('play.eyebrow'))}</h1></div>
  </header>
  <div class="page play">
    ${gmBar()}
    ${s.gm === 'botlad' ? '' : `<div class="seg big vs-seg" role="group" aria-label="${esc(t('play.vs'))}">
      <button aria-pressed="${!bot}" data-act="mp.vs" data-arg="mp">${icon('users')}${esc(t('play.friends'))}</button>
      <button aria-pressed="${bot}" data-act="mp.vs" data-arg="bot">${icon('cpu')}${esc(t('play.bot'))}</button>
    </div>`}
    ${s.gm === 'botlad' ? ladderCard() : ''}
    ${s.gm === 'botlad' ? '' : `    <section class="card">
      <div class="card-h"><span class="eyebrow">${t('mp.players', { a: n, b: s.gm === 'x01' ? 8 : pmMax(s.gm) })}</span>${bot ? `<button class="link-btn" data-act="mp.botSheet" data-arg="${s.players.findIndex(p => p.k === 'bot')}">${icon('cpu')}${t('mp.strength')}</button>` : ''}</div>
      ${!bot && TEAM_GM.includes(s.gm) ? `<div class="field team-field"><span class="eyebrow">${esc(t('mp.team'))}</span>${mpSeg('team', [[0, esc(t('mp.solo'))], [1, esc(t('st.team2'))]])}${team ? `<p class="faint po-note">${esc(t('mp.team.hint'))}${s.players.some(p => p.fr) ? ' ' + esc(t('mp.team.fr')) : ''}</p>` : ''}</div>` : ''}
      <ol class="plist">${rows}</ol>
      ${add}
      ${h2h}
    </section>`}
    ${s.gm === 'x01' ? `    <section class="card">
      <div class="field"><span class="eyebrow">${t('setup.start')}</span>${mpSeg('start', [[301, '301'], [501, '501'], [701, '701']])}</div>
      <div class="field"><span class="eyebrow">${t('mp.format')}</span>${mpSeg('fmt', [['ft', t('ko.ft')], ['bo', t('w.bo')]])}${mpSeg('legs', s.fmt === 'bo' ? [[1, t('mp.leg1')], [3, '3'], [5, '5'], [7, '7']] : [[1, t('mp.leg1')], [2, '2'], [3, '3'], [5, '5']])}</div>
      <div class="field"><span class="eyebrow">${esc(t('mp.starter'))}</span>${mpSeg('startMode', [['rnd', t('mp.st.rndShort')], ['fix', t('mp.st.fixShort')], ['bull', t('mp.st.bullShort')]])}</div>
      <details class="more" ${s.more ? 'open' : ''}><summary data-act="mp.more">${esc(t('mp.more'))}${icon('down')}</summary>
        <div class="field two"><div><span class="eyebrow">${t('w.dout')}</span>${mpSeg('dOut', [['on', t('set.on')], ['off', t('set.off')]])}</div><div><span class="eyebrow">${t('w.din')}</span>${mpSeg('dIn', [['off', t('set.off')], ['on', t('set.on')]])}</div></div>
        <div class="field"><span class="eyebrow">${t('w.sets')}</span>${mpSeg('sets', [[0, t('cr.none')], [3, t('w.bo3')], [5, t('w.bo5')]])}</div>
      </details>
    </section>` : s.gm === 'botlad' ? '' : partyOptsCard()}
  </div>
  ${s.gm === 'x01' ? `  <div class="play-foot">
    <p class="pf-sum">${s.start} · ${esc(formatText({ fmt: s.fmt, legs: +s.legs, sets: +s.sets }))} · ${s.dOut === 'on' ? t('w.dout') : t('w.sout')}${s.dIn === 'on' ? ` ${t('mp.din')}` : ''}<br><span class="faint">${esc(starter)}</span></p>
    <button class="btn primary" data-act="mp.start" ${reason ? 'disabled aria-describedby="pfWhy"' : ''}>${icon('play')}${t('mp.start')}</button>
    ${reason ? `<p class="pf-why" id="pfWhy">${esc(reason)}</p>` : ''}
  </div>` : s.gm === 'botlad' ? '' : partyFoot()}`;
}
function formatText(p) {
  const l = t(p.fmt === 'ft' ? 'st.f.ft' : 'st.f.bo', { n: p.legs });
  return p.sets > 0 ? t('st.f.sets', { sets: p.sets, a: l }) : l;
}
function botRecordLine() {
  const keys = Object.keys(S.vs.bots).filter(k => S.vs.bots[k].w + S.vs.bots[k].l > 0).sort((a, b) => a - b);
  if (!keys.length) return '';
  return `<p class="faint h2h">${t('mp.record', { n: keys.map(k => `${avgT(k)} <b>${S.vs.bots[k].w}:${S.vs.bots[k].l}</b>`).join(' · ') })}</p>`;
}
function guestH2HLine() {
  const g = MPS.players.filter(p => p.k === 'guest' && S.vs.guests[p.nm]);
  if (!g.length) return '';
  return `<p class="faint h2h">${t('mp.h2h', { n: g.map(p => `${esc(pn(p))} <b>${S.vs.guests[p.nm].hw}:${S.vs.guests[p.nm].hl}</b>`).join(' · ') })}</p>`;
}
AFTER.play = () => {
  const inp = $('#mpName');
  if (inp) inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); MP_ACT['mp.add'](); } });
};
function mpAddName(raw) {
  const nm = cleanName(raw);
  if (!nm) { toast(t('err.name')); return false; }
  if (MPS.players.length >= 8) { toast(t('mp.max8')); return false; }
  if (ME_NAMES.includes(nm.toLowerCase()) || MPS.players.some(p => p.nm.toLowerCase() === nm.toLowerCase())) { toast(t('prof.exists')); return false; }
  // Name eines eigenen Profils: als Profil mitspielen lassen (echte Statistik)
  const pr = PROF.list.find(q => q.id !== PROF.cur && profName(q).toLowerCase() === nm.toLowerCase());
  if (pr) { MPS.players.push({ nm: profName(pr), k: 'prof', pid: pr.id }); return true; }
  MPS.players.push({ nm, k: 'guest'/*<pwa>*/, ...frBy(nm)/*</pwa>*/ });
  return true;
}
/* Bot-Sheet */
function openBotSheet(idx) {
  const p = idx >= 0 ? MPS.players[idx] : null;
  BOTD = { idx, avg: p ? p.avg : 60, dq: p ? p.dq : null, my: p ? p.my : false, info: null };
  if (BOTD.my) BOTD.info = myLevelData();
  openSheet(botSheetHtml(), t('bot.setup'));
}
function botSheetHtml() {
  const b = BOTD, name = b.my ? t('st.mylevel') : (botPresetName(b.avg) || t('bot.own'));
  const info = b.my && b.info ? `<p class="my-info">${icon('scale')}<span>${t('bot.like', { a: fmt(b.info.avg), b: fmt(b.info.dq, 0), c: b.info.f9 != null ? ` ${t('bot.f9', { n: fmt(b.info.f9) })}` : '' })}<br><small>${t('bot.src', { n: esc(b.info.src) })}</small></span></p>` : '';
  return `<span class="eyebrow">${t('w.bot')}</span><h2>${t('bot.pick')}</h2>
    <div class="bot-val"><b class="num" id="botAvg">${avgT(fmt(b.avg))}</b><span id="botName">${esc(name)}</span></div>
    <input type="range" class="range" id="botRange" min="${BOT_MIN_AVG}" max="${BOT_MAX_AVG}" step="1" value="${Math.round(b.avg)}" aria-label="${t('bot.range')}">
    <div class="range-ends"><span>${avgT(BOT_MIN_AVG)}</span><span>${avgT(BOT_MAX_AVG)}</span></div>
    <div class="preset-grid">${BOT_PRESETS.map(p => `<button aria-pressed="${!b.my && Math.abs(b.avg - p.avg) < 0.5}" data-act="mp.preset" data-arg="${p.avg}"><b>${p.name}</b><small>${avgT(p.avg)}</small></button>`).join('')}</div>
    <button class="btn ${b.my ? 'primary-soft' : 'secondary'} small my-btn" aria-pressed="${b.my}" data-act="mp.myLevel">${icon('scale')}${t('bot.mine')}</button>
    ${info}
    <p class="faint" style="font-size:13px;margin:10px 0 14px">${t('bot.info')}</p>
    <div class="stack"><button class="btn primary" data-act="mp.botOk">${icon('check')}${b.idx >= 0 ? t('bot.apply') : t('mp.addBot')}</button><button class="btn ghost" data-act="closeSheet">${t('cancel')}</button></div>`;
}
document.addEventListener('input', e => {
  if (e.target.id !== 'botRange' || !BOTD) return;
  BOTD.avg = +e.target.value; BOTD.my = false; BOTD.dq = null;
  $('#botAvg').textContent = avgT(fmt(BOTD.avg));
  $('#botName').textContent = botPresetName(BOTD.avg) || t('bot.own');
  $$('.preset-grid button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.arg === BOTD.avg)));
  const mb = $('.my-btn'); if (mb) { mb.setAttribute('aria-pressed', 'false'); mb.className = 'btn secondary small my-btn'; }
  const mi = $('.my-info'); if (mi) mi.remove();
});
function startMatchFromSetup(first) {
  const s = MPS;
  if (s.gm && s.gm !== 'x01') { if (s.gm === 'botlad') return; startPartyFromSetup(first); return; }
  if (s.players.length < 2) { toast(t('mp.min2')); return; }
  if (teamWhy()) { toast(esc(teamWhy())); return; }
  const team = teamOn();
  if (s.startMode === 'bull' && first == null) { openBullSheet(); return; }
  const now = Date.now();
  S.profile.lastMatch = cleanLastMatch({ vs: s.vs, players: lastPl(s.players), start: +s.start, dOut: s.dOut, dIn: s.dIn, fmt: s.fmt, legs: +s.legs, sets: +s.sets, startMode: s.startMode, ts: lastTs(), team: team ? 1 : 0 });
  for (const p of s.players) if (p.k === 'guest') {
    const g = S.vs.guests[p.nm] || (S.vs.guests[p.nm] = { n: 0, w: 0, p: 0, d: 0, hw: 0, hl: 0, ts: now });
    g.ts = now;
  }
  commit();
  const bots = s.players.filter(p => p.k === 'bot');
  const run = () => {
    for (const b of bots) Object.assign(b, calibrateBot(b.avg, b.dq));
    const players = s.players.map(p => p.k === 'bot' ? { nm: p.nm, k: 'bot', avg: p.avg, dq: p.dq, my: p.my, sig: p.sig, sigD: p.sigD } : p.k === 'prof' ? { nm: p.nm, k: 'prof', pid: p.pid } : { nm: p.nm, k: p.k/*<pwa>*/, ...(team ? {} : frKeep(p))/*</pwa>*/ });
    const n = players.length;
    const mode = s.vs === 'bot' || (n === 2 && bots.length === 1) ? 'bot' : 'mp';
    startGame({ src: 'free', mode, type: 'match', free: true, title: `${s.start} · ${tS(team ? 'st.team2' : mode === 'bot' ? 'st.vsbot' : 'st.nplayers', { n })}`, players,
      params: { start: +s.start, dOut: s.dOut === 'on', dIn: s.dIn === 'on', fmt: s.fmt, legs: +s.legs, sets: +s.sets, first: first != null ? clamp(+first, 0, n - 1) : s.startMode === 'rnd' ? Math.floor(Math.random() * n) : 0, input: 'visit', ...(team ? { team: 1 } : {}) } });
  };
  run();   // Kalibrierung kommt aus der eingebetteten Tabelle → sofort
}
/* Ausbullen (F15): jeder wirft einen Dart aufs Bull, der nächste beginnt. Bots werfen simuliert. */
function openBullSheet() {
  const s = MPS, pcs = playerColors(s.players);
  const botInfo = s.players.map(p => {
    if (p.k !== 'bot') return '';
    const tr = botThrow('BULL', calibrateBot(p.avg, p.dq), Math.random);
    return tr.seg === 'BULL' ? t('bull.botBull') : tr.seg === 'S25' || tr.seg === '25' ? t('bull.bot25') : t('bull.botMiss', { mm: Math.round(Math.hypot(tr.x, tr.y)) });
  });
  openSheet(`<span class="eyebrow">${esc(t('bull.eyebrow'))}</span><h2>${esc(t('bull.title'))}</h2><p class="muted sheet-intro">${esc(t('bull.intro'))}</p>
    <div class="bull-list">${s.players.map((p, i) => `<button class="bull-row pc${pcs[i]}" data-act="mp.bull" data-arg="${i}"><span class="pdot" aria-hidden="true">${p.k === 'bot' ? icon('cpu') : esc((pn(p).trim()[0] || '?').toUpperCase())}</span><span><b>${esc(pn(p))}</b>${botInfo[i] ? `<small>${esc(botInfo[i])}</small>` : ''}</span>${icon('chev')}</button>`).join('')}</div>
    <div class="stack"><button class="btn ghost" data-act="mp.bull" data-arg="rnd">${esc(t('bull.rnd'))}</button><button class="btn ghost" data-act="closeSheet">${esc(t('cancel'))}</button></div>`, t('bull.title'));
}
/* Spielstand aus dem Speicher prüfen (Namen, Zahlen) */
function cleanMatchCfg(c) {
  if (!isObj(c) || !Array.isArray(c.players) || c.players.length < 2 || c.players.length > 8 || !isObj(c.params)) return null;
  const players = c.players.map(p => {
    if (!isObj(p)) return null;
    let k = ['me', 'guest', 'bot', 'prof'].includes(p.k) ? p.k : 'guest';
    if (k === 'prof' && (typeof p.pid !== 'string' || !PROF_ID_RE.test(p.pid))) k = 'guest';
    const o = { nm: cleanName(p.nm) || 'Spieler', k };
    /*<pwa>*/if (k === 'guest') Object.assign(o, frKeep(p));/*</pwa>*/
    if (k === 'prof') o.pid = p.pid;
    if (k === 'bot') {
      o.avg = clamp(num(p.avg, 60), BOT_MIN_AVG, BOT_MAX_AVG); o.dq = clamp(num(p.dq, botDqFor(o.avg)), 3, 60); o.my = !!p.my;
      o.sig = clamp(num(p.sig, 20), 1, 400); o.sigD = clamp(num(p.sigD, 15), 1, 200);
    }
    return o;
  });
  if (players.some(p => !p)) return null;
  const P = c.params;
  // Phase D: Bot-Leiter-Stufe (0–5) bleibt erhalten, nur bei 1 Bot gegen dich
  const lad = Number.isInteger(c.lad) && c.lad >= 0 && c.lad < BOT_LADDER.length && players.length === 2 && players.some(p => p.k === 'bot') ? { lad: c.lad } : {};
  return { ...lad, src: 'free', mode: c.mode === 'bot' ? 'bot' : 'mp', type: 'match', free: true, title: str(c.title, 40) || STORED_MATCH, players,
    params: { start: [301, 501, 701].includes(P.start) ? P.start : 501, dOut: P.dOut !== false, dIn: !!P.dIn, fmt: P.fmt === 'ft' ? 'ft' : 'bo',
      legs: clamp(Math.round(num(P.legs, 3)), 1, 7), sets: [0, 3, 5].includes(P.sets) ? P.sets : 0, first: clamp(Math.round(num(P.first)), 0, players.length - 1), input: 'visit', ...(P.team && players.length === 4 ? { team: 1 } : {}) } };
}
/* Gespeicherte Eingabe-Events aller Spieltypen prüfen (T2, T16): unbekannte oder unmögliche Werte fallen weg */
const HIT_VALUES = ['HIT', 'MISS', 'S', 'D', 'T', 'BULL', '25'];
function cleanEvents(evs) {
  const out = [];
  if (!Array.isArray(evs)) return out;
  for (const e of evs.slice(0, 5000)) {
    if (!isObj(e)) continue;
    if (e.k === 'dart' && typeof e.seg === 'string' && validToken(e.seg)) {
      const o = { k: 'dart', seg: e.seg };
      if (numN(e.dd) != null) o.dd = clamp(Math.round(e.dd), 0, 3);   // Antwort der Doppel-Abfrage (T2)
      if (e.nd) o.nd = 1;                                              // Doppel-Darts nicht erfasst (B2)
      if (e.bot) { o.bot = 1; if (numN(e.x) != null && numN(e.y) != null) { o.x = clamp(e.x, -400, 400); o.y = clamp(e.y, -400, 400); } }
      out.push(o);
    } else if (e.k === 'visit') {
      if (!Number.isInteger(e.s) || e.s < 0 || e.s > 180 || IMPOSSIBLE_VISITS.includes(e.s)) continue;   // ungültige Summe verwerfen statt erfinden
      const o = { k: 'visit', s: e.s };
      if (e.b) o.b = true;
      if (numN(e.cd) != null) o.cd = clamp(Math.round(e.cd), 1, 3);
      if (numN(e.dd) != null) o.dd = clamp(Math.round(e.dd), 0, 3);
      if (e.nd) o.nd = 1;
      out.push(o);
    } else if (e.k === 'hit' && HIT_VALUES.includes(e.v)) out.push({ k: 'hit', v: e.v });
    else if (e.k === 'hpr' && numN(e.h) != null) out.push({ k: 'hpr', h: clamp(Math.round(e.h), 0, 3) });
    else if (e.k === 'ans' && Array.isArray(e.path)) out.push({ k: 'ans', path: e.path.filter(x => typeof x === 'string' && validToken(x)).slice(0, 3) });
  }
  return out;
}

/* ---------- Spiel-Screen ---------- */
function matchMarks(n) {
  if (!n) return [];
  return G.events.slice(-n).filter(e => e.bot && e.x != null).map(e => [e.x, e.y]);
}
function viewMatch() {
  const c = G.cfg, st = G.st, P = c.params, hold = G.ui.hold;
  const cur = hold ? hold.pi : st.cur, pl = c.players[cur], ls = st.pl[st.cur];
  const botTurn = !!hold || pl.k === 'bot';
  const kind = botTurn ? 'bot' : (curMode(st.lc, ls) === 'dart' ? 'dart' : 'visit');
  if (!botTurn) { G.ui.mode = kind; autoDartHint(st.lc, ls); }
  if (G.ui.big) return bigViewMatch();
  const ms = matchStats(st, c);
  const turnKey = cur + '|' + st.legNo + '|' + (hold ? 'h' : '');
  const turnIn = G.ui.turnKey !== turnKey && !hold;
  G.ui.turnKey = turnKey;
  const tm = isTeam(c), duo = tm || c.players.length === 2;      // 2 gegen 2: zwei Karten, eine je Team
  const pcs = sideColors(c), stI = st.legStarter;
  const stMark = i => !tm && i === stI ? `<span class="st-mark" title="${esc(t('mp.starterNow'))}" aria-label="${esc(t('mp.starterNow'))}">${esc(t('mp.starterShort'))}</span>` : '';
  const sugFor = i => {
    const L = st.pl[i];
    if (!S.profile.settings.checkoutHint || P.dOut === false || L.rem > 170) return null;
    if (!L.opened) return { note: t('g.din') };
    return suggestion(L.rem, i === st.cur && !hold ? 3 - L.vd : 3);
  };
  const cards = (tm ? c.players.slice(0, 2) : c.players).map((p, i) => {
    let fi = i, a1 = ms[i].avg, d1 = ms[i].d, nmH = esc(pn(p));
    if (tm) {      // vorn steht, wer wirft bzw. im Team als Nächstes dran ist
      const g = i; i = cur % 2 === g ? cur : (cur + 1) % 4; p = c.players[i]; fi = [g, g + 2].find(k => tfEl(k) >= 0) ?? i;
      d1 = ms[g].d + ms[g + 2].d; a1 = d1 ? (ms[g].pts + ms[g + 2].pts) / d1 * 3 : null; nmH = `<b>${esc(pn(p))}</b> & ${esc(pn(c.players[(i + 2) % 4]))}`;
    }
    const rem = st.pl[i].rem, on = i === cur, sg = sugFor(i);
    const route = sg && sg.route ? `<span class="pco" role="group" aria-label="${esc(coAria(sg.route, sg.now))}">${routeChips(sg.route, sg.now)}</span>${duo && sg.alt ? `<span class="pco alt"><i>${esc(t('co.or.short'))}</i>${routeChips(sg.alt, sg.now)}</span>` : ''}`
      : duo ? `<span class="pco note">${sg ? esc(sg.note) : ''}</span>` : '';
    if (duo) return `<div class="pcard big pc${pcs[i]} ${on ? 'on' : 'off'} ${tm ? 'team' : p.k}${tfAttr(fi)}" ${on ? 'aria-current="true"' : ''}>
      <span class="pn">${p.k === 'bot' ? icon('cpu') : ''}<span class="pn-t">${nmH}</span>${stMark(i)}${on && !tm ? `<em>${esc(t('g.throwing'))}</em>` : ''}</span>
      <button class="pr num ${on ? 'flashable' : ''} ${on && G.ui.flash ? 'flash-' + G.ui.flash : ''}" data-act="g.big" aria-label="${esc(t('big.restOf', { n: rem, name: sideName(c, i, pn) }))}">${rem}</button>
      <span class="pco-wrap">${route}</span>${tflashHtml(fi)}
      <span class="pm">${t('g.cardAvg', { a: fmt(a1), b: d1 })}</span>
      <span class="pm">${t('g.cardLegs', { a: P.sets ? `${t('g.cardSets', { n: st.setW[i] })} ` : '', b: st.legW[i] })}</span>
    </div>`;
    return `<div class="pcard pc${pcs[i]} ${on ? 'on' : ''} ${p.k}${tfAttr(i)}" ${on ? 'aria-current="true"' : ''}>
      <span class="pn">${p.k === 'bot' ? icon('cpu') : ''}<span class="pn-t">${esc(pn(p))}</span>${stMark(i)}</span>
      <button class="pr num" data-act="g.big" aria-label="${esc(t('big.restOf', { n: rem, name: pn(p) }))}">${rem}</button>
      ${route}${tflashHtml(i)}
      <span class="pm">${P.sets ? t('g.cardSL', { a: st.setW[i], b: st.legW[i] }) : t('g.cardLA', { a: st.legW[i], b: fmt(ms[i].avg) })}</span>
      ${P.sets ? `<span class="pm">${avgT(fmt(ms[i].avg))}</span>` : ''}
    </div>`;
  }).join('');
  const lv = st.lastV && !hold ? st.lastV : null;
  const lastLine = lv ? `<div class="last-visit">${esc(pn(c.players[lv.pi]))}: <b class="${lv.b ? 'b' : lv.co ? 'c' : ''}">${lv.b ? t('w.bust') : lv.co ? t('g.check', { n: lv.pre }) : lv.s}</b>${lv.g ? ' · ' + esc(lv.g.map(tokLabel).join(' ')) : ''}</div>` : '<div class="last-visit"></div>';
  let zone;
  if (botTurn) {
    const show = hold ? hold : { pend: ls.cur, rem: ls.rem };
    const marks = hold ? matchMarks(hold.d) : matchMarks(ls.vd);
    const status = hold ? (hold.b ? t('w.bust') : hold.co ? t('g.checkN', { n: hold.pre }) : t('g.pointsN', { n: hold.s })) : (G.ui.aim ? t('pl.aim', { n: tokLabel(G.ui.aim) }) : t('pl.ready'));
    zone = `<div class="mzone bot ${turnIn ? 'turn-in' : ''}">
      <div class="now-throw pc${pcs[cur]}"><span class="eyebrow">${t('pl.now')}</span><b>${esc(pn(pl))}</b></div>
      <div class="botzone"><svg class="mini-board" id="mini-board" data-marks='${JSON.stringify(marks)}' aria-label="${t('g.botHits')}"></svg>
        <div class="bz-info"><span class="num bz-rest">${hold ? (hold.co ? 0 : hold.b ? hold.pre : hold.pre - hold.s) : show.rem}</span>${slotsHtml(hold ? (hold.g || []) : show.pend)}<span class="hint" aria-live="polite">${esc(status)}</span></div></div>
      ${lastLine}
    </div>`;
  } else {
    const dartsLeft = 3 - ls.vd;
    const sug = S.profile.settings.checkoutHint ? (P.dOut === false ? null : !ls.opened ? { note: t('g.din2') } : suggestion(ls.rem, dartsLeft)) : null;
    const e = G.ui.entry;
    const restEl = duo ? '' : restBtn(ls.rem, G.ui.flash ? 'flash-' + G.ui.flash : '', pn(pl));
    const top = kind === 'visit'
      ? `<div class="mrow">${restEl}<div class="mentry ${G.ui.err ? 'shake' : ''}" aria-live="polite"><span class="eyebrow">${t('w.visit')}</span><span class="num ${e ? '' : 'ph'}">${e || '0'}</span></div></div>`
      : `${restEl}`;
    zone = `<div class="mzone ${turnIn ? 'turn-in' : ''} ${kind} ${duo ? 'duo' : ''} ${tm ? 'team' : ''}">
      <div class="now-throw pc${pcs[cur]}"><span class="eyebrow">${t('pl.now')}</span><b>${esc(pn(pl))}</b></div>
      ${lastChips(cur)}
      ${top}
      ${duo ? '' : coHtml(sug)}
      ${kind === 'dart' ? slotsHtml(ls.cur) : ''}
      ${G.ui.err ? `<div class="hint bad">${esc(G.ui.err)}</div>` : lastLine}
    </div>`;
  }
  const deck = botTurn
    ? `<div class="deck"><div class="bot-deck"><button class="key ghost" data-act="g.undo" aria-label="${t('w.undo')}">${icon('undo')} ${t('w.undo.key')}</button><button class="key ok" data-act="mp.fast">${icon('fast')}${hold ? t('w.next') : t('g.fast')}</button></div></div>`
    : deckHtml(kind, st.lc, ls);
  const mic = DICT && !botTurn ? `<button class="icon-btn mic-btn ${dictOn ? 'on' : ''}" data-act="g.mic" aria-label="${t('g.mic')}" aria-pressed="${dictOn}">${icon('mic')}</button>` : '';
  G.ui.flash = null;
  return `
  <header class="topbar m-x01">
    <button class="icon-btn" data-act="g.close" aria-label="${t('g.quitMatch')}">${icon('close')}</button>
    <div class="title"><span class="eyebrow">${t('g.eb', { a: P.sets ? `${t('g.set', { n: st.setNo })} ` : '', legNo: st.legNo, b: esc(formatText(P)), c: esc(t('mp.starterIs', { name: pn(c.players[stI]) })) })}</span><h1>${esc(loc(c.title))}</h1></div>
    ${mic}
  </header>
  <div class="pstrip ${duo ? 'duo' : 'many'}" aria-label="${t('g.score.aria')}">${cards}</div>
  ${zone}
  ${deck}`;
}
const tokLabel = t => t === 'BULL' ? 'Bull' : t === 'MISS' ? '0' : t[0] === 'S' ? t.slice(1) : t;
/* „Letzte“: die letzten Aufnahmen des Spielers am Zug in diesem Leg (UX-08) */
function lastChips(pi) {
  const st = G.st, h = st.hist.filter(x => x.pi === pi && x.leg === st.legNo && x.set === st.setNo).slice(-4);
  if (!h.length) return '';
  return `<div class="last-chips" aria-label="${esc(t('last.aria'))}"><span class="eyebrow">${esc(t('last'))}</span>${h.map(x => `<i class="${x.b ? 'b' : x.co ? 'c' : x.s >= 100 ? 'hi' : ''}">${x.b ? 'B' : x.co ? x.pre : x.s}</i>`).join('')}</div>`;
}
/* Großanzeige im Match (UX-09): Spieler am Zug, Rest, Checkout-Weg groß; bei 2 Spielern der Gegner darunter */
function bigViewMatch() {
  const c = G.cfg, st = G.st, P = c.params, hold = G.ui.hold, cur = hold ? hold.pi : st.cur, L = st.pl[cur];
  let sug = null;
  if (S.profile.settings.checkoutHint && P.dOut !== false && L.rem <= 170) sug = !L.opened ? { note: t('g.din2') } : suggestion(L.rem, cur === st.cur && !hold ? 3 - L.vd : 3);
  const opp = c.players.length === 2 ? c.players.map((p, i) => ({ nm: pn(p), rem: st.pl[i].rem, i })).filter(o => o.i !== cur) : isTeam(c) ? [{ nm: sideName(c, cur + 1, pn), rem: st.pl[(cur + 1) % 4].rem, i: (cur + 1) % 4 }] : [];
  return bigHtml({ title: loc(c.title), eyebrow: t('g.eb2', { a: P.sets ? `${t('g.set', { n: st.setNo })} ` : '', legNo: st.legNo, b: formatText(P) }), name: pn(c.players[cur]), rem: L.rem, sug, opp: opp[0] });
}
function mpAfter() {
  const mb = $('#mini-board');
  if (mb) {
    drawBoard(mb, { numbers: false, highlight: G.ui.aim && !G.ui.hold ? [G.ui.aim === 'BULL' ? 'BULL' : G.ui.aim] : [] });
    let marks = [];
    try { marks = JSON.parse(mb.dataset.marks || '[]'); } catch (e) { marks = []; }
    marks.forEach(([x, y], i) => {
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', 13);
      c.setAttribute('class', 'mark' + (i === marks.length - 1 ? ' new' : ''));
      mb.appendChild(c);
    });
  }
  const on = $('.pstrip.many .pcard.on');
  if (on) { const s = on.parentElement; s.scrollLeft = on.offsetLeft - (s.clientWidth - on.offsetWidth) / 2; }
  const z = $('.mzone.turn-in'); if (z) vib(15);
  scheduleBot();
}
function clearBotTimers() {
  if (!G) return;
  clearTimeout(G.botT); clearTimeout(G.holdT); G.botT = null; G.holdT = null;
}
function scheduleBot() {
  if (isParty()) { pScheduleBot(); return; }
  if (!isMatch() || G.finishing || G.st.done || G.ui.hold || G.botT) return;
  if (G.cfg.players[G.st.cur].k !== 'bot') return;
  const d = G.ui.fast ? 60 : (G.st.pl[G.st.cur].vd === 0 ? BOT_DELAY() * 1.3 : BOT_DELAY());
  G.botT = setTimeout(botTick, d);
}
function botTick() {
  if (!G) return;
  G.botT = null;
  if (!isMatch() || G.finishing || G.st.done || G.ui.hold || route !== 'game') return;
  // Dialog offen (z. B. „Match abbrechen?“): pausieren und danach weitermachen statt hängen zu bleiben
  if ($('#layer .dlg')) { G.botT = setTimeout(botTick, 250); return; }
  const st = G.st, c = G.cfg, pi = st.cur, p = c.players[pi];
  if (p.k !== 'bot') return;
  const ls = st.pl[pi];
  const aim = botAim(ls.rem, 3 - ls.vd, { dOut: c.params.dOut !== false, dIn: c.params.dIn, opened: ls.opened });
  const t = botThrow(aim, p, Math.random);
  G.ui.aim = aim;
  const nh = st.hist.length;
  dispatch({ k: 'dart', seg: t.seg, bot: 1, x: t.x, y: t.y });
  if (!G || G.st !== st || G.st.hist.length === nh || G.finishing) return;
  const v = G.st.lastV;
  G.ui.hold = { pi, s: v.s, b: v.b, co: v.co, pre: v.pre, g: v.g, d: v.d };
  const fast = G.ui.fast;
  G.ui.fast = false;
  G.holdT = setTimeout(endHold, fast ? 250 : Math.max(300, BOT_DELAY() * 2.4));
  render();
}
function endHold() {
  if (!G) return;
  clearTimeout(G.holdT); G.holdT = null;
  G.ui.hold = null; G.ui.aim = null;
  render();
}
function matchUndo() {
  clearBotTimers();
  G.ui.hold = null; G.ui.fast = false; G.ui.aim = null;
  if (G.ui.entry) { G.ui.entry = G.ui.entry.slice(0, -1); render(); return; }
  const popped = [];
  while (G.events.length && G.events[G.events.length - 1].bot) popped.unshift(G.events.pop());
  if (G.events.length) popped.unshift(G.events.pop());
  else if (!popped.length) { toast(t('g.nothing')); return; }
  replay(); saveGame(); vib(10);
  render();
  redoToast(popped);
}

/* ---------- Match beenden ---------- */
function finishMatch(R, aborted) {
  const c = R.cfg, st = R.st;
  const ms = matchStats(st, c);
  R.match = ms;
  const meI = c.players.findIndex(p => p.k === 'me');
  const won = !aborted && meI >= 0 && sameSide(c, st.winner, meI);
  R.passedMatch = aborted ? null : won;
  if (aborted) return;
  // Phase D: Bot-Leiter – Sieg schaltet den nächsten Gegner frei
  if (c.lad != null && won && c.lad >= (S.profile.lad || 0)) { S.profile.lad = Math.min(BOT_LADDER.length, c.lad + 1); S.profile.ladTs = Date.now(); R.ladUp = true; }
  const now = Date.now();
  c.players.forEach((p, i) => {
    if (p.k === 'guest') {
      const g = S.vs.guests[p.nm] || (S.vs.guests[p.nm] = { n: 0, w: 0, p: 0, d: 0, hw: 0, hl: 0, ts: now });
      g.n++; g.ts = now; g.p += ms[i].pts; g.d += ms[i].d;
      const w = sameSide(c, st.winner, i), mate = sameSide(c, meI, i);
      if (w) g.w++;
      if (meI >= 0 && !mate) { if (won) g.hw++; else if (w) g.hl++; }
    }
    if (p.k === 'bot' && meI >= 0 && !sameSide(c, meI, i)) {
      const k = String(Math.round(p.avg));
      const b = S.vs.bots[k] || (S.vs.bots[k] = { w: 0, l: 0 });
      if (won) b.w++; else if (sameSide(c, st.winner, i)) b.l++;
    }
  });
  // Eigene Profile, die mitgespielt haben: Würfe in ihren eigenen Stand (C3)
  c.players.forEach((p, i) => { if (p.k === 'prof') recordProfileMatch(R, i); });
  // Gäste-Liste begrenzen
  const names = Object.keys(S.vs.guests);
  if (names.length > 40) names.sort((a, b) => S.vs.guests[a].ts - S.vs.guests[b].ts).slice(0, names.length - 40).forEach(n => delete S.vs.guests[n]);
}
function matchLabel(c, st, aborted) {
  if (aborted) return t('pl.ab');
  return matchLabelFor(c, st, c.players.findIndex(p => p.k === 'me'));
}
/* Ergebnis-Text aus Sicht von Spieler meI (auch für Profil-Spieler) */
function matchLabelFor(c, st, meI) {
  const sc = c.params.sets ? st.setW : c.players.map((p, i) => st.legWins.filter(w => sameSide(c, w, i)).length);
  if (meI < 0) return t('st.r.winner', { name: sideName(c, st.winner) });
  if (c.players.length === 2 || isTeam(c)) return t(sameSide(c, st.winner, meI) ? 'st.r.win' : 'st.r.loss', { a: sc[meI], b: sc[(meI + 1) % c.players.length] });
  return st.winner === meI ? t('st.r.winN', { n: c.players.length }) : t('st.r.lostTo', { name: c.players[st.winner].nm });
}
function viewMatchResult() {
  const R = RES, c = R.cfg, st = R.st, ms = R.match || matchStats(st, c);
  const w = st.winner, wp = w != null ? c.players[w] : null, tm = isTeam(c);
  const meWon = wp && sameSide(c, w, c.players.findIndex(p => p.k === 'me'));
  const sets = c.params.sets > 0;
  const pcs = sideColors(c);
  const order = ms.map((m, i) => i).sort((a, b) => (ms[b].w - ms[a].w) || (sets ? ms[b].sets - ms[a].sets : 0) || (ms[b].legs - ms[a].legs) || ((ms[b].avg || 0) - (ms[a].avg || 0)));
  const rowsH = order.map(i => {
    const m = ms[i];
    return `<tr class="${m.w ? 'win' : ''} ${m.k} pc${pcs[i]}"><th scope="row"><span class="mt-nm"><i class="pdot-s" aria-hidden="true"></i>${m.w ? icon('crown') : ''}${esc(pn(m))}</span><small>100+ ${m.h100} · 140+ ${m.h140} · 180 ${m.h180}</small></th><td>${sets ? m.sets + '/' : ''}${m.legs}</td><td>${fmt(m.avg)}</td><td>${fmt(m.f9)}</td><td>${m.dq != null ? fmt(m.dq, 0) + '%' : '–'}</td><td>${m.hf || '–'}</td></tr>`;
  }).join('');
  const h = R.aborted ? t('res.aborted') : meWon ? t('pr.won') : t(tm ? 'g.winsN' : 'g.wins', { name: esc(sideName(c, w, pn)) });
  const recs = R.newRecords.map(r => `<div>${icon('trophy')}<span>${RECORDS[r.key].label}</span><div style="border:0;padding:0;display:block;text-align:right"><b>${esc(RECORDS[r.key].f(r.v))}</b><small>${t('res.prev', { n: esc(RECORDS[r.key].f(r.prev)) })}</small></div></div>`).join('');
  const sc = (tm || c.players.length === 2) && !R.aborted ? `<div class="scoreline num">${sets ? ms[0].sets : ms[0].legs}<span>:</span>${sets ? ms[1].sets : ms[1].legs}</div><p class="muted">${esc(sideName(c, 0, pn))} – ${esc(sideName(c, 1, pn))}${sets ? ` ${t('g.inSets')}` : ` ${t('g.inLegs')}`}</p>` : `<p>${esc(loc(c.title))} · ${esc(formatText(c.params))}</p>`;
  return `<div class="result">
    <div class="res-head">
      <div class="res-icon ${R.aborted ? 'neutral' : meWon ? '' : 'neutral'}">${icon(R.aborted ? 'close' : 'crown')}</div>
      <h1>${h}</h1>
      ${sc}
      <button class="pill brass" data-act="info" data-arg="xp">${t('res.xp', { a: fmtI(R.xp), b: esc(rankInfo(S.profile.xp).name) })}</button>
    </div>
    ${/*<pwa>*/frLine(R) + /*</pwa>*/''}${ladResultHtml(R)}
    ${!R.aborted && st.lastV && st.lastV.co && wp ? finishCard(st.lastV, pn(wp)) : ''}
    ${matchVisitsHtml(R)}
    <section class="card mtable-card"><span class="eyebrow">${t('mr.title')}</span>
      <div class="mtable-wrap"><table class="tbl mtable"><thead><tr><th>${esc(t('name.player'))}</th><th>${sets ? t('mr.sl') : t('w.legs')}</th><th>${t('u.o')}</th><th>F9</th><th>${t('mr.dq')}</th><th>${t('mr.hf')}</th></tr></thead><tbody>${rowsH}</tbody></table></div>
      <p class="faint" style="font-size:12px;margin-top:8px">${t('mr.legend')}</p>
    </section>
    ${recs ? `<section class="card"><span class="eyebrow">${t('res.rec')}</span><div class="rec-list">${recs}</div></section>` : ''}
    <div class="res-actions"><div class="btn-row"><button class="btn secondary" data-act="mp.new">${icon('users')}${t('mr.new')}</button><button class="btn primary" data-act="mp.rematch">${icon('refresh')}${t('pl.rematch')}</button></div>
    ${R.aborted ? '' : (typeof shareBtn === 'function' ? shareBtn('match') : `<button class="btn ghost" data-act="share.copy" data-arg="match">${icon('copy')}${esc(t('share.copy'))}</button>`)}
    <button class="btn ghost" data-act="nav" data-arg="home">${t('pl.home')}</button></div>
  </div>`;
}

/* Aufnahmen-Verlauf im Match-Ergebnis (UX-15): eigene Aufnahmen, sonst die des Siegers */
function matchVisitsHtml(R) {
  if (R.aborted) return '';
  const c = R.cfg, st = R.st;
  let i = c.players.findIndex(p => p.k === 'me');
  if (i < 0) i = st.winner != null ? st.winner : 0;
  const log = st.logs && st.logs[i];
  const vals = log ? log.sv.map(v => v.b ? -1 : v.s) : [];
  if (vals.length < 3) return '';
  return visitBars(vals) + (c.players[i].k === 'me' ? coachLineHtml(coachLine(vals, true)) : '');
}
const MP_ACT = {
  'mp.vs': v => {
    if (!MPS || (v !== 'mp' && v !== 'bot') || MPS.vs === v) return;
    MPS.vs = v; MPS.team = 0;
    if (v === 'bot') { MPS.players = MPS.players.filter(p => p.k === 'me'); MPS.players.push(mkBotPlayer(lastBotAvg(), null, false)); }
    render();
  },
  'mp.more': () => { if (MPS) MPS.more = !MPS.more; },
  'mp.addProf': id => {
    const pr = profById(id);
    if (!MPS || !pr || id === PROF.cur || MPS.players.some(p => p.k === 'prof' && p.pid === id)) return;
    if (MPS.players.length >= 8) { toast(t('mp.max8')); return; }
    MPS.players.push({ nm: profName(pr), k: 'prof', pid: id }); render();
  },
  'mp.bull': a => {
    if (!MPS) return;
    const n = MPS.players.length, i = a === 'rnd' ? Math.floor(Math.random() * n) : +a;
    if (!(i >= 0 && i < n)) return;
    closeLayer(); startMatchFromSetup(i);
  },
  'mp.opt': kv => { const [k, v] = kv.split('='); MPS[k] = /^\d+$/.test(v) ? +v : v; if (k === 'fmt') MPS.legs = v === 'bo' ? 3 : 2; render(); },
  'mp.add': () => { const inp = $('#mpName'); if (inp && mpAddName(inp.value)) { render(); const n = $('#mpName'); if (n) n.focus(); } },
  'mp.addGuest': nm => { if (mpAddName(nm)) render(); },
  'mp.del': i => { const p = MPS.players[+i]; if (p && p.k !== 'me') { MPS.players.splice(+i, 1); uniqueBotNames(MPS.players); render(); } },
  'mp.move': a => { const [i, d] = a.split(':').map(Number), j = i + d, P = MPS.players; if (j < 0 || j >= P.length) return; [P[i], P[j]] = [P[j], P[i]]; render(); },
  'mp.botSheet': i => openBotSheet(+i),
  'mp.editBot': i => openBotSheet(+i),
  'mp.preset': a => { BOTD.avg = +a; BOTD.my = false; BOTD.dq = null; BOTD.info = null; sheetBody(botSheetHtml()); },
  'mp.myLevel': () => { const d = myLevelData(); BOTD.my = true; BOTD.avg = d.avg; BOTD.dq = d.dq; BOTD.info = d; sheetBody(botSheetHtml()); },
  'mp.botOk': () => {
    const p = mkBotPlayer(BOTD.avg, BOTD.my ? BOTD.dq : null, BOTD.my);
    if (BOTD.idx >= 0 && MPS.players[BOTD.idx]) MPS.players[BOTD.idx] = p;
    else { if (MPS.players.length >= 8) { toast(t('mp.max8')); return; } MPS.players.push(p); }
    uniqueBotNames(MPS.players);
    closeLayer(); render();
  },
  'mp.start': () => startMatchFromSetup(),
  'mp.fast': () => { if (!isMatch() && !isParty()) return; if (G.ui.hold) { endHold(); return; } G.ui.fast = true; clearTimeout(G.botT); G.botT = null; scheduleBot(); render(); },
  'mp.new': () => { const c = RES && RES.cfg; if (c && c.lad != null) { openPartySetup('botlad'); return; } openMatchSetup(c && c.mode === 'bot' ? 'bot' : 'mp'); if (c) { MPS.players = c.players.map(p => p.k === 'me' ? { nm: meName(), k: 'me' } : { ...p }); Object.assign(MPS, { gm: 'x01', start: c.params.start, dOut: c.params.dOut ? 'on' : 'off', dIn: c.params.dIn ? 'on' : 'off', fmt: c.params.fmt, legs: c.params.legs, sets: c.params.sets, team: c.params.team ? 1 : 0 }); render(); } },
  'mp.rematch': () => { const c = RES.cfg; startGame({ ...c, params: { ...c.params, first: (c.params.first + 1) % c.players.length } }); }
};

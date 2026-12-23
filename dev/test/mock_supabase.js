// Nachbau des Supabase-Servers für Tests: Auth (otp, verify, token, logout) und Data API (profiles, game_states, rpc/*) im Speicher.
// Verhalten nach der offiziellen Doku: apikey-Header, Bearer nur mit Sitzung, Codes, Token-Wechsel mit 10 s Toleranz, jsonb sortiert Schlüssel um.
const http = require('http');
const crypto = require('crypto');
const KEY = 'sb_publishable_test_0123456789';
/* jsonb: Schlüssel nach Länge, dann Bytes; halbe Emojis und \u0000 werden abgelehnt */
function jsonb(x) {
  if (Array.isArray(x)) return x.map(jsonb);
  if (x && typeof x === 'object') { const o = {}; for (const k of Object.keys(x).sort((a, b) => a.length - b.length || (a < b ? -1 : 1))) o[k] = jsonb(x[k]); return o; }
  return x;
}
/* Funktionen aus konten_h3.sql (Regeln und Antworten gleich; Eingabeprüfung und Rechte prüft sql_konten_h3.sh am echten PostgreSQL) */
function friend(M, me, fn, a, uuid) {
  const F = M.fr || (M.fr = { codes: [], grants: [], offers: {}, tries: {} }), now = () => Date.now() + (M.skew || 0), no = reason => ({ ok: false, reason }), nm = id => M.prof[id];
  const check = () => {
    if (!nm(me)) return no('noname');
    const t = F.tries[me] = (F.tries[me] || 0) + 1; if (t > 10) return no('rate');
    const c = F.codes.find(x => x.code === a.p_code && x.x > now()); if (!c) return no('code');
    F.tries[me]--; if (c.host === me) return no('self');
    return { ok: true, host: nm(c.host) };
  };
  switch (fn) {
    case 'code': { if (!nm(me)) return no('noname'); F.codes = F.codes.filter(c => c.host !== me); const c = { id: uuid(), host: me, code: String(crypto.randomInt(1e8)).padStart(8, '0'), x: now() + (M.codeTtl || 600) * 1000 }; F.codes.push(c); return { ok: true, id: c.id, code: c.code, ttl: M.codeTtl || 600 }; }
    case 'poll': { const g = F.grants.find(x => x.code === a.p_id && x.host === me); if (g) return { ok: true, state: g.rev ? 'gone' : 'joined', g: g.id, name: nm(g.friend), until: g.until, now: now() }; return { ok: true, state: F.codes.some(c => c.id === a.p_id && c.host === me && c.x > now()) ? 'open' : 'gone' }; }
    case 'check': return check();
    case 'join': { const r = check(); if (!r.ok) return r; const c = F.codes.find(x => x.code === a.p_code); F.codes = F.codes.filter(x => x !== c); const g = { id: uuid(), code: c.id, host: c.host, friend: me, at: now(), until: now() + 432e5, rev: false }; F.grants.push(g); return { ok: true, g: g.id, host: nm(g.host), until: g.until, now: now() }; }
    case 'offer': {
      const g = F.grants.find(x => x.id === a.p_grant && x.host === me), o = F.offers[a.p_id]; if (!g) return no('expired');
      if (o) { if (o.host !== me) return no('bad'); if (o.state === 'accepted' || o.state === 'declined') return no(o.state); if (a.p_rev < o.rev) return no('old'); if (a.p_rev === o.rev) return { ok: true, again: true }; }
      if (a.p_data != null) { if (g.rev) return no('revoked'); if (a.p_at < g.at - 3e5 || a.p_at > g.until + 216e5 || a.p_at > now() + 3e5) return no('expired'); }
      F.offers[a.p_id] = { id: a.p_id, host: me, friend: g.friend, rev: a.p_rev, state: a.p_data == null ? 'withdrawn' : 'open', at: a.p_at, data: a.p_data }; return { ok: true };
    }
    case 'sync': { const L = Object.values(F.offers).filter(o => o.friend === me && o.state === 'open').sort((x, y) => x.at - y.at), gr = F.grants.filter(g => g.until > now() && !g.rev);
      return { ok: true, now: now(), n: L.length, offers: L.slice(0, 10).map(o => ({ id: o.id, rev: o.rev, host: nm(o.host), at: o.at, data: o.data })), in: gr.filter(g => g.friend === me).map(g => ({ g: g.id, host: nm(g.host), until: g.until })), out: gr.filter(g => g.host === me).map(g => ({ g: g.id, name: nm(g.friend), until: g.until })) }; }
    case 'answer': { const o = F.offers[a.p_id]; if (!o || o.friend !== me) return no('gone');
      if (!a.p_yes) { if (o.state === 'accepted') return no('accepted'); if (o.state === 'open') { o.state = 'declined'; o.data = null; } return { ok: true }; }
      if (o.state === 'open') { if (o.rev !== a.p_rev) return no('changed'); o.state = 'accepted'; } else if (o.state !== 'accepted') return no('gone');
      return { ok: true, id: o.id, rev: o.rev, host: nm(o.host), at: o.at, data: o.data }; }
    case 'end': { const g = F.grants.find(x => x.id === a.p_grant && (x.host === me || x.friend === me)); if (g) F.grants.forEach(x => { if (x.host === g.host && x.friend === g.friend) x.rev = true; }); return { ok: true }; }
  }
  return no('bad');
}
async function mock() {
  const M = { log: [], users: {}, codes: {}, sess: {}, prof: {}, state: {}, otpAt: {}, down: 0, delay: 0, dropAfter: null, ttl: 3600, reuse: 10000, refreshes: 0, otp: 0, bad: [], fail: null };
  const uuid = () => crypto.randomUUID();
  const mkTok = sid => { const s = M.sess[sid], a = 'at.' + uuid(), r = uuid().slice(0, 12); s.at[a] = Date.now() + M.ttl * 1000; s.prev = s.cur; s.prevAt = Date.now(); s.cur = r; return out(sid, a); };
  const out = (sid, a) => ({ access_token: a, token_type: 'bearer', expires_in: M.ttl, expires_at: Math.floor(Date.now() / 1000) + M.ttl, refresh_token: M.sess[sid].cur, user: { id: M.sess[sid].uid, email: M.users[M.sess[sid].uid] } });
  const auth = req => { const t = (req.headers.authorization || '').replace(/^Bearer /, ''); for (const sid in M.sess) { const e = M.sess[sid].at[t]; if (e) return { sid, uid: M.sess[sid].uid, exp: e < Date.now() }; } return null; };
  const srv = http.createServer((q, r) => {
    let b = '';
    q.setEncoding('utf8'); q.on('data', d => { b += d; });
    q.on('end', async () => {
      const u = new URL(q.url, 'http://x'), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization, apikey, content-type', 'access-control-allow-methods': '*' };
      if (q.method === 'OPTIONS') { r.writeHead(204, cors); r.end(); return; }
      const e = { m: q.method, p: u.pathname, s: u.search, b, h: q.headers, t: Date.now() }; M.log.push(e);
      if (M.delay) await new Promise(z => setTimeout(z, typeof M.delay === 'function' ? M.delay(e) : M.delay));
      if (M.down) { if (M.down === 'net') { r.destroy(); return; } r.writeHead(M.down, { ...cors, 'content-type': 'text/plain' }); r.end('paused'); return; }
      const send = (st, j) => { e.st = st; if (M.dropAfter && M.dropAfter(e)) { M.dropAfter = null; r.destroy(); return; } r.writeHead(st, { ...cors, 'content-type': 'application/json' }); r.end(j == null ? '' : JSON.stringify(j)); };
      const err = (st, code, msg = code) => send(st, { code: st, error_code: code, msg });
      if (q.headers.apikey !== KEY) { M.bad.push('apikey ' + u.pathname); send(401, { message: 'Invalid API key' }); return; }
      if ((q.headers.authorization || '').includes('sb_')) M.bad.push('Schlüssel als Bearer');
      let j = null; try { j = b ? JSON.parse(b) : null; } catch (x) { err(400, 'bad_json'); return; }
      if (M.fail) { const f = M.fail(e, j); if (f) { send(f[0], f[1]); return; } }
      if (u.pathname === '/auth/v1/otp') {
        if (!/@/.test(j.email)) return err(400, 'validation_failed');
        if (Date.now() - (M.otpAt[j.email] || 0) < (M.otpWait || 0)) return err(429, 'over_email_send_rate_limit');
        M.otpAt[j.email] = Date.now(); M.otp++; M.codes[j.email] = { c: String(100000 + M.otp * 7), x: Date.now() + 3600000 };
        return send(200, {});
      }
      if (u.pathname === '/auth/v1/verify') {
        const c = M.codes[j.email];
        if (j.type !== 'email' || !c || c.c !== j.token || c.x < Date.now()) return err(403, 'otp_expired', 'Token has expired or is invalid');
        delete M.codes[j.email];
        let id = Object.keys(M.users).find(k => M.users[k] === j.email); if (!id) { id = uuid(); M.users[id] = j.email; }
        const sid = uuid(); M.sess[sid] = { uid: id, at: {}, cur: null };
        return send(200, mkTok(sid));
      }
      if (u.pathname === '/auth/v1/token') {
        M.refreshes++;
        const sid = Object.keys(M.sess).find(k => M.sess[k].cur === j.refresh_token || M.sess[k].prev === j.refresh_token), s = M.sess[sid];
        if (!s) return err(400, 'refresh_token_not_found');
        if (s.cur === j.refresh_token) return send(200, mkTok(sid));
        if (Date.now() - s.prevAt < M.reuse) { const a = 'at.' + uuid(); s.at[a] = Date.now() + M.ttl * 1000; return send(200, out(sid, a)); }
        delete M.sess[sid]; return err(400, 'refresh_token_already_used');
      }
      const me = auth(q);
      if (u.pathname === '/auth/v1/logout') { if (!me) return err(401, 'no_authorization'); if (u.searchParams.get('scope') !== 'local') M.bad.push('logout ohne scope=local'); delete M.sess[me.sid]; return send(204, null); }
      if (!me || me.exp) return send(401, { code: me ? 'PGRST303' : '42501', message: 'JWT expired' });
      const id = me.uid;
      if (u.pathname === '/rest/v1/profiles' && q.method === 'GET') return send(200, M.prof[id] ? [{ username: M.prof[id] }] : []);
      if (u.pathname === '/rest/v1/game_states' && q.method === 'GET') { const m = /^gt\.(\d+)$/.exec(u.searchParams.get('version')), s = M.state[id]; return send(200, s && s.version > +m[1] ? [{ version: s.version, data: s.data }] : []); }
      if (u.pathname === '/rest/v1/rpc/set_username') {
        const n = j.p_name; if (!/^[A-Za-z0-9_.-]{3,20}$/.test(n)) return send(200, { ok: false, reason: 'invalid' });
        if (n.toLowerCase() === 'admin') return send(200, { ok: false, reason: 'reserved' });
        if (Object.keys(M.prof).some(k => k !== id && M.prof[k].toLowerCase() === n.toLowerCase())) return send(200, { ok: false, reason: 'taken' });
        M.prof[id] = n; return send(200, { ok: true });
      }
      if (u.pathname === '/rest/v1/rpc/save_state') {
        if (!M.users[id]) return send(409, { code: '23503', message: 'foreign key' });
        if (/\\u(0000|d[89a-f]..)/i.test(b.replace(/\\\\/g, ''))) return send(400, { code: '22P05', message: 'unsupported Unicode' });
        if (b.length > 1572864) return send(400, { code: '23514', message: 'game_states_size' });
        const s = M.state[id], cur = s ? s.version : 0;
        if (cur !== j.p_expected) return send(200, { ok: false, version: cur });
        M.state[id] = { version: cur + 1, data: jsonb(j.p_data) };
        return send(200, { ok: true, version: cur + 1 });
      }
      if (u.pathname === '/rest/v1/rpc/delete_account') { delete M.users[id]; delete M.prof[id]; delete M.state[id]; for (const k in M.sess) if (M.sess[k].uid === id && k !== me.sid) delete M.sess[k]; else if (M.sess[k].uid === id) M.sess[k].cur = M.sess[k].prev = null; return send(200, { ok: true }); }
      // Phase H4 (konten_h4.sql): nur da, wenn die Suite es einschaltet – sonst antwortet der Server wie ohne das Skript
      if (u.pathname === '/rest/v1/rpc/export_account' && M.h4) return send(200, { ok: true, account: { id, email: M.users[id] }, sign_ins: [{ ip: '192.0.2.7' }], username: M.prof[id] ? { username: M.prof[id] } : null, progress: M.state[id] ? { version: M.state[id].version, data: M.state[id].data } : null, friends: {} });
      if (u.pathname.startsWith('/rest/v1/rpc/friend_') && !M.noFriend) return send(200, jsonb(friend(M, id, u.pathname.slice(20), j || {}, uuid)));
      send(404, { code: 'PGRST202', message: 'not found' });
    });
  });
  await new Promise(z => srv.listen(0, '127.0.0.1', z)); srv.unref();
  M.url = 'http://127.0.0.1:' + srv.address().port; M.key = KEY; M.close = () => srv.close();
  M.uid = mail => Object.keys(M.users).find(k => M.users[k] === mail);
  M.of = mail => { const s = M.state[M.uid(mail)]; return s ? s.data.s : null; };
  M.n = (p, m) => M.log.filter(x => x.p.includes(p) && (!m || x.m === m)).length;
  return M;
}
module.exports = { mock, KEY, friend };

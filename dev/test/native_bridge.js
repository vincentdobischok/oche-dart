// Attrappe der Capacitor-Brücke für Tests der nativen Fassung im Browser (phase_m.js). Verhalten und Fehlertexte nach dem Quelltext der Plugins (Capacitor 9).
// Das Dateisystem liegt in Node und überlebt damit Neuladen und das Löschen des Web-Speichers, wie auf dem Handy.
function geraet(o = {}) {
  const D = { platform: o.platform || 'android', files: new Map(), calls: [], fail: {}, slow: {}, perm: o.perm || 'prompt', grant: o.grant !== false, speech: o.speech || ['einhundertvierzig'], voices: o.voices || [{ voiceURI: 'de-DE-x', name: 'Deutsch', lang: 'de-DE' }, { voiceURI: 'en-GB-x', name: 'English', lang: 'en-GB' }], launch: o.launch || null, avail: o.avail !== false };
  const key = a => (a.directory || '') + '/' + a.path, err = (m, code) => ({ __err: m, code });
  const F = {
    writeFile: a => { D.files.set(key(a), String(a.data)); return { uri: 'file:///' + key(a) }; },
    readFile: a => D.files.has(key(a)) ? { data: D.files.get(key(a)) } : err('File does not exist', 'OS-PLUG-FILE-0008'),
    deleteFile: a => D.files.delete(key(a)) ? {} : err('File does not exist', 'OS-PLUG-FILE-0008'),
    rename: a => { const f = a.directory + '/' + a.from, t = (a.toDirectory || a.directory) + '/' + a.to; if (!D.files.has(f)) return err('File does not exist', 'OS-PLUG-FILE-0008'); if (D.files.has(t)) return err('File already exists', 'OS-PLUG-FILE-0010'); D.files.set(t, D.files.get(f)); D.files.delete(f); return {}; },
    readdir: a => { const p = key(a) + '/', l = [...D.files.keys()].filter(k => k.startsWith(p)); return l.length ? { files: l.map(k => ({ name: k.slice(p.length), type: 'file' })) } : err('Directory does not exist', 'OS-PLUG-FILE-0008'); },
    rmdir: a => { const p = key(a) + '/', l = [...D.files.keys()].filter(k => k.startsWith(p)); if (!l.length) return err('Directory does not exist', 'OS-PLUG-FILE-0008'); l.forEach(k => D.files.delete(k)); return {}; },
  };
  const P = {
    Filesystem: F,
    App: { getInfo: () => ({ name: 'DartPath', id: 'com.dartpath.app', version: '1.2.3', build: '45' }), getLaunchUrl: () => D.launch ? { url: D.launch } : {}, minimizeApp: () => ({}) },
    Share: { share: () => D.share === 'cancel' ? err('Share canceled') : D.share === 'fail' ? err('Error sharing item') : { activityType: 'x' } },
    KeepAwake: { keepAwake: () => ({}), allowSleep: () => ({}) }, Haptics: { impact: () => ({}), notification: () => ({}) },
    TextToSpeech: { speak: () => D.ttsFail ? err('This language is not supported.') : {}, stop: () => ({}), getSupportedVoices: () => ({ voices: D.voices }) },
    SpeechRecognition: { available: () => ({ available: D.avail }), checkPermissions: () => ({ speechRecognition: D.perm }), requestPermissions: () => { D.perm = D.grant ? 'granted' : 'denied'; return { speechRecognition: D.perm }; },
      start: () => D.platform === 'ios' ? {} : typeof D.speech === 'string' ? err(D.speech) : { matches: D.speech }, stop: () => ({}) },
    SystemBars: { setStyle: () => ({}) }, SplashScreen: { hide: () => ({}) }, Keyboard: { setStyle: () => ({}) },
    ...(D.platform === 'ios' ? { Stimmen: { liste: () => ({ voices: D.voices }) } } : {}),      // eigener Baustein, mobile/ios/App/App/CapacitorView.swift
  };
  D.names = n => D.calls.filter(c => c[0] === n).map(c => c[1]);
  D.stand = () => { const k = [...D.files.keys()].find(x => x.endsWith('stand/stand.json')); return k ? JSON.parse(D.files.get(k)) : null; };
  D.attach = async p => {
    await p.exposeFunction('__nv', async (pl, fn, a) => {
      const n = pl + '.' + fn; D.calls.push([n, a]);
      if (D.slow[n]) await new Promise(r => setTimeout(r, D.slow[n]));
      if (D.fail[n]) return err(D.fail[n]);
      const h = D.hook && await D.hook(n, a || {}, err); if (h) return h;      // gezielte Störung einzelner Dateien (qa_phase_m.js)
      return P[pl][fn](a || {});
    });
    await p.addInitScript(({ platform, shape }) => {
      const L = {}, Plugins = {};
      for (const pl in shape) {
        Plugins[pl] = { addListener: (ev, f) => { const k = pl + ':' + ev; (L[k] = L[k] || []).push(f); return Promise.resolve({ remove: async () => { L[k] = L[k].filter(x => x !== f); } }); } };
        for (const fn of shape[pl]) Plugins[pl][fn] = a => window.__nv(pl, fn, a).then(r => { if (r && r.__err) { const e = new Error(r.__err); e.code = r.code; throw e; } return r; });
      }
      window.Capacitor = { getPlatform: () => platform, isPluginAvailable: () => true, isNativePlatform: () => true, Plugins };
      window.__fire = (k, d) => (L[k] || []).forEach(f => f(d));
      window.__has = k => (L[k] || []).length;
    }, { platform: D.platform, shape: Object.fromEntries(Object.entries(P).map(([k, v]) => [k, Object.keys(v)])) });
  };
  return D;
}
module.exports = { geraet };

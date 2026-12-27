/* Audio: música de menú (Opus) y efectos/ambiente sintetizados con WebAudio */
(function (C) {
  'use strict';
  const Snd = C.Snd = {};
  const FILES = { menu: 'assets/menu.ogg', torneo: 'assets/torneo.ogg', libre: 'assets/libre.ogg', liga: 'assets/liga.ogg', copa: 'assets/copa.ogg' };
  let cur = null, curName = null, ctx = null, master = null, ambNode = null, ambGain = null;
  const els = {};
  const mv = () => C.db.set.music;
  function el(n) { if (!els[n]) { const a = new Audio(); a.src = FILES[n]; a.loop = true; a.preload = 'none'; els[n] = a; } return els[n]; }
  function fade(a, to, ms, done) {
    const from = a.volume, t0 = performance.now();
    const step = () => { const k = Math.min(1, (performance.now() - t0) / ms); a.volume = Math.max(0, Math.min(1, from + (to - from) * k)); if (k < 1) requestAnimationFrame(step); else done && done(); };
    step();
  }
  Snd.music = function (name, slowMs) {
    if (name === curName) { if (cur && cur.paused && name) tryPlay(); return; }
    if (cur) { const old = cur; fade(old, 0, 500, () => old.pause()); cur = null; }
    curName = name; if (!name) return;
    cur = el(name); cur.volume = 0; tryPlay(slowMs);
  };
  function tryPlay(slowMs) {
    if (!cur) return; const a = cur; const p = a.play();
    const ok = () => fade(a, mv() * mv(), slowMs || 900);
    if (p && p.then) p.then(ok).catch(() => { Snd.blocked = true; }); else ok();
  }
  Snd.setVol = function () { if (cur && !cur.paused) cur.volume = mv() * mv(); if (ambGain) ambGain.gain.value = ambM() * 0.5; C.songVol(); };
  Snd.unlock = function () {
    try { if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.connect(ctx.destination); } if (ctx.state === 'suspended') ctx.resume(); } catch (e) { }
    if (Snd.blocked && curName) { Snd.blocked = false; cur = el(curName); cur.volume = 0; tryPlay(6000); }
  };
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => window.addEventListener(ev, Snd.unlock, { passive: true }));
  const amb = () => C.db.set.amb; const ambM = () => C.db.set.muteAmb ? 0 : C.db.set.amb; const CROWD = ['goal', 'groan', 'ohh', 'crowd', 'bomb'];
  const NB = {}; function noiseBuf(sec) { if (NB[sec] && NB[sec].sampleRate === ctx.sampleRate) return NB[sec]; const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = (l + (Math.random() * 2 - 1) * 0.12) * 0.985; d[i] = l * 3; } NB[sec] = b; return b; }
  function env(g, t, a, d, peak) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  /* sonidos que el usuario puede silenciar por separado (C.db.set.mu) */
  const MU = { goal: ['goal', 'cheer'], whistle: ['whistle'], crowd: ['crowd', 'ohh', 'groan', 'bomb'], post: ['post'], card: ['card'], fest: ['fest'], draw: ['draw'], notif: ['notif'] };
  C.SNDS = [['goal', '⚽ Audio de gol del club'], ['whistle', '🔔 Silbato'], ['crowd', '📣 Audios de hinchada'], ['post', '🥅 Palos y travesaños'], ['card', '🟨 Tarjetas'], ['fest', '🏆 Celebraciones de campeón'], ['draw', '🎟️ Sorteos'], ['notif', '💬 Notificaciones']];
  /* las notificaciones son muchas: arrancan apagadas */
  const muted = C.sndOff = k => { const v = (C.db.set.mu || {})[k]; return v == null ? k === 'notif' : !!v; }; const lastS = {};
  /* el sonido nunca debe frenar un partido: si el navegador falla al reproducir, se sigue en silencio */
  const quiet = f => function () { try { return f.apply(this, arguments); } catch (e) { console.warn('audio', e.message); } };
  /* 0.10.1: el murmullo sintetizado ya no suena; la hinchada son solo los audios que importa el usuario */
  Snd.ambient = quiet(on => { murmur(false); C.songSync(on); });
  function murmur(on) {
    if (!ctx) Snd.unlock(); if (!ctx) return;
    if (!on) { if (ambNode) { try { ambNode.stop(); } catch (e) { } ambNode = null; } return; }
    if (ambNode) return;
    const src = ctx.createBufferSource(); src.buffer = noiseBuf(4); src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = 0.6;
    ambGain = ctx.createGain(); ambGain.gain.value = ambM() * 0.5;
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.23; lg.gain.value = 120; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
    src.connect(f); f.connect(ambGain); ambGain.connect(master); src.start(); ambNode = src;
    ambNode._lfo = lfo; const stop = src.stop.bind(src); src.stop = () => { stop(); lfo.stop(); };
  }
  Snd.swell = function (amt, sec) { if (!ambGain || !ctx) return; const t = ctx.currentTime, base = ambM() * 0.5; ambGain.gain.cancelScheduledValues(t); ambGain.gain.setValueAtTime(ambGain.gain.value, t); ambGain.gain.linearRampToValueAtTime(Math.min(1.2, base * (1 + amt)), t + 0.3); ambGain.gain.linearRampToValueAtTime(base, t + (sec || 3)); };
  Snd.shout = function () {
    if (C.db.set.perf) return;
    try { if (!('speechSynthesis' in window)) return; [0, 1, 2].forEach(i => { const u = new SpeechSynthesisUtterance('¡¡¡Goooooool!!!'); u.lang = 'es-AR'; u.rate = 0.8 + i * 0.12; u.pitch = 0.7 + i * 0.4; u.volume = Math.min(1, C.db.set.amb + 0.25); setTimeout(() => speechSynthesis.speak(u), i * 140); }); } catch (e) { }
  };
  Snd.sfx = quiet(function (n) {
    if (CROWD.includes(n) || n === 'cheer') return; // hinchada y gol: solo suenan los audios importados (C.Aud)
    for (const k in MU) if (MU[k].includes(n) && muted(k)) return;
    if (!n || ((C.db.set.muteAmb || C.db.set.perf) && CROWD.includes(n))) return; if (!ctx) Snd.unlock(); if (!ctx) return; const t = ctx.currentTime, v = amb(); if (t - lastS[n] < 0.12) return; lastS[n] = t;
    const tone = (type, f, dur, peak, f2) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur); env(g, t, 0.01, dur, peak * v); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.1); };
    const noise = (dur, fq, peak, a) => { const s = ctx.createBufferSource(); s.buffer = noiseBuf(Math.ceil(dur) + 1); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = fq; f.Q.value = 0.7; const g = ctx.createGain(); env(g, t, a || 0.05, dur, peak * v); s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.2); };
    if (n === 'whistle') { const o = ctx.createOscillator(), l = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = 2800; l.frequency.value = 38; lg.gain.value = 90; l.connect(lg); lg.connect(o.frequency); env(g, t, 0.02, 0.7, 0.35 * v); o.connect(g); g.connect(master); o.start(t); l.start(t); o.stop(t + 0.9); l.stop(t + 0.9); }
    else if (n === 'goal' || n === 'cheer') { noise(n === 'goal' ? 4 : 2.2, 900, n === 'goal' ? 1.4 : 0.8, 0.4); if (n === 'goal') Snd.swell(1.6, 6); }
    else if (n === 'post') { tone('sine', 1250, 0.9, 0.5, 900); tone('triangle', 380, 0.5, 0.35); noise(0.12, 3000, 0.4, 0.005); }
    else if (n === 'card') { tone('square', 660, 0.09, 0.12); tone('sine', 990, 0.22, 0.2, 760); }
    else if (n === 'notif') { tone('sine', 880, 0.14, 0.14, 1180); }
    else if (n === 'draw') { noise(0.35, 1600, 0.35, 0.02); tone('triangle', 420, 0.35, 0.25, 840); }
    else if (n === 'fest') [523, 659, 784, 1047].forEach((f, i) => { const o = ctx.createOscillator(), g = ctx.createGain(), at = t + i * 0.16, d = i === 3 ? 1.1 : 0.2; o.type = 'triangle'; o.frequency.value = f; env(g, at, 0.02, d, 0.4 * v); o.connect(g); g.connect(master); o.start(at); o.stop(at + d + 0.1); });
    else if (n === 'groan') noise(1.5, 380, 0.6, 0.2);
    else if (n === 'ohh') { noise(1.3, 600, 0.6, 0.25); Snd.swell(0.8, 2); }
    else if (n === 'crowd') { noise(3, 700, 0.9, 0.5); Snd.swell(1, 5); }
    else if (n === 'bomb') { tone('sine', 90, 0.6, 0.9, 40); noise(0.4, 200, 0.9, 0.005); }
  });
})(globalThis.CLS);

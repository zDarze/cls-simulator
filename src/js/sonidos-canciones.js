/* UI 0.7.3: filtro de acciones, sonidos en partido, canción de hinchada por club */
(function (C) {
  'use strict';
  const A = C.A, I = C.I, esc = C.esc, $ = C.$;
  const set = () => C.db.set;

  /* ===== filtro de acciones ===== */
  const FIL = [['y', '🟨 Amarillas'], ['r', '🟥 Rojas'], ['foul', '🦵 Faltas'], ['corner', '🚩 Córners'], ['odd', '❓ Eventos extraños'], ['save', '🧤 Atajadas'], ['post', '🥅 Palos y travesaños'], ['sub', '⇄ Cambios'], ['gen', '📣 Relato general']];
  const KEEP = ['goal', 'goalAnn', 'pen', 'penMiss', 'ko', 'ht', 'end'];
  C.evCat = e => {
    if (KEEP.includes(e.k)) return '';
    if (e.k === 'card') return e.card === 'Y' ? 'y' : 'r';
    if (e.k === 'foul') return 'foul'; if (e.k === 'corner') return 'corner'; if (e.k === 'unexp') return 'odd';
    if (e.k === 'save') return 'save'; if (e.k === 'post') return 'post'; if (e.k === 'sub') return 'sub';
    return 'gen';
  };
  const applyF = C.applyMatchFilter = () => { const sc = document.querySelector('.mscreen'); if (!sc) return; const f = set().mfilt || {}; FIL.forEach(x => sc.classList.toggle('hf-' + x[0], !!f[x[0]])); };
  A['mc-filt'] = () => {
    const f = set().mfilt = set().mfilt || {};
    C.modal(`<h3>🔍 Filtrar acciones${C.xBtn}</h3><p class="mut sm-t">Marcá lo que querés ver en el relato. Los goles (y los penales, el inicio y el final) siempre se muestran.</p>
      ${FIL.map(x => `<label class="it"><input type="checkbox" data-c="mf" data-k="${x[0]}" ${f[x[0]] ? '' : 'checked'}> ${x[1]}</label>`).join('')}
      <div class="row" style="margin-top:10px"><button class="sm" data-a="mf-all" data-v="1">Mostrar todo</button><button class="sm" data-a="mf-all" data-v="0">Ocultar todo</button><span class="sp"></span><button class="pri" data-a="close">Listo</button></div>`);
  };
  I.mf = el => { const f = set().mfilt = set().mfilt || {}; f[el.dataset.k] = !el.checked; C.save(); applyF(); };
  A['mf-all'] = el => { const f = set().mfilt = {}; FIL.forEach(x => { f[x[0]] = el.dataset.v === '0'; }); C.save(); el.closest('.ov').querySelectorAll('[data-c="mf"]').forEach(k => { k.checked = !f[k.dataset.k]; }); applyF(); };

  /* ===== sonidos del partido ===== */
  A['mc-snd'] = () => {
    const s = set();
    C.modal(`<h3>🔊 Sonidos del partido${C.xBtn}</h3>
      <label>Volumen de la música: <b id="v1">${Math.round(s.music * 100)}%</b></label><input type="range" min="0" max="100" value="${Math.round(s.music * 100)}" data-i="vol-m">
      <label>Volumen del ambiente y la hinchada: <b id="v2">${Math.round(s.amb * 100)}%</b></label><input type="range" min="0" max="100" value="${Math.round(s.amb * 100)}" data-i="vol-a">
      ${C.genRows()}${C.sndRows()}
      <label class="it"><input type="checkbox" data-c="cfg-b" data-k="noLineup" ${s.lineups === false ? 'checked' : ''}> Ocultar alineaciones iniciales</label><label class="it"><input type="checkbox" data-c="cfg-b" data-k="noRate" ${s.rate === false ? 'checked' : ''}> Ocultar calificaciones al terminar</label>
      <div class="row" style="margin-top:10px"><span class="sp"></span><button class="pri" data-a="close">Listo</button></div>`);
  };
  C.sndRows = () => C.SNDS.map(x => `<label class="it"><input type="checkbox" data-c="mu" data-k="${x[0]}" ${C.sndOff(x[0]) ? '' : 'checked'}> ${x[1]}</label>`).join('');
  I.mu = el => { if (el.checked) setTimeout(() => C.Snd.sfx(el.dataset.k)); const mu = set().mu = set().mu || {}; mu[el.dataset.k] = !el.checked; C.save(); if (el.dataset.k === 'crowd' && document.querySelector('.mscreen') && C.mc && !C.mc.m.done) { C.Snd.ambient(false); C.Snd.ambient(true); } if (el.dataset.k === 'goal' && mu.goal) C.Aud.cutGoal(); };

  /* ===== audios de hinchada y de gol (0.10.1) =====
     Cada club, y la configuración general, guarda hasta 5 audios: { id, f: archivo (si no está, es el id), k: 'goal' | 'crowd', n: nombre, vs: id del rival ('' = contra todos), d: segundos, sz: bytes }.
     El nombre del archivo sale de su contenido: el mismo audio en varios clubes o partidas se guarda una sola vez. El gol dura como máximo 4 s y se apaga al final; la hinchada entra y sale con fundido. */
  const DBN = 'cls_songs'; let idb = null;
  const open = () => idb ? Promise.resolve(idb) : new Promise((res, rej) => { try { const q = indexedDB.open(DBN, 1); q.onupgradeneeded = () => q.result.createObjectStore('s'); q.onsuccess = () => { idb = q.result; res(idb); }; q.onerror = () => rej(q.error); } catch (e) { rej(e); } });
  const tx = (mode, f) => open().then(d => new Promise((res, rej) => { const t = d.transaction('s', mode), r = f(t.objectStore('s')); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); }));
  const FS = window.clsFS; /* app de escritorio: cada audio es un archivo en disco; si no está, se busca en IndexedDB (datos anteriores) */
  C.songGet = id => FS ? FS.audGet(id).then(r => r ? new Blob([r.data], { type: r.type }) : tx('readonly', s => s.get(id))) : tx('readonly', s => s.get(id));
  C.songDel = id => FS ? FS.audDel(id).then(() => tx('readwrite', s => s.delete(id)).catch(() => { })) : tx('readwrite', s => s.delete(id));
  const arch = a => a.f || a.id;
  const putA = C.songPut = async (id, b) => FS ? FS.audPut(id, new Uint8Array(await b.arrayBuffer()), b.type) : tx('readwrite', s => s.put(b, id));
  const loadLame = () => window.lamejs ? Promise.resolve() : new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'assets/lib/lame.min.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  const MAXA = 5, GMAX = 4, DUCK = 0.5, FIN = 1.6, FOUT = 1.6, GOUT = 0.7, ICON = { goal: '⚽', crowd: '📣' }, KN = { goal: 'Audio de gol', crowd: 'Audio de hinchada' };
  const newCtx = () => new (window.AudioContext || window.webkitAudioContext)();
  const decode = async blob => { const ctx = newCtx(); try { return await ctx.decodeAudioData(await blob.arrayBuffer()); } finally { if (ctx.close) ctx.close(); } };
  /** Fragmento [a, b] en mono a 32 kHz: MP3 de 64 kbps, o WAV si el codificador no carga. Así el peso es el que corresponde a esa duración */
  const encode = async (buf, a, b) => {
    const SR = 32000, sr = buf.sampleRate, i0 = Math.max(0, Math.floor(a * sr)), n = Math.max(1, Math.min(buf.length, Math.ceil(b * sr)) - i0), k = buf.numberOfChannels;
    const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(n / sr * SR)), SR), mono = off.createBuffer(1, n, sr), d = mono.getChannelData(0);
    for (let c = 0; c < k; c++) { const x = buf.getChannelData(c); for (let i = 0; i < n; i++) d[i] += x[i0 + i] / k; }
    const src = off.createBufferSource(); src.buffer = mono; src.connect(off.destination); src.start();
    const out = (await off.startRendering()).getChannelData(0), pcm = new Int16Array(out.length); for (let i = 0; i < out.length; i++) pcm[i] = Math.max(-1, Math.min(1, out[i])) * 32767;
    try { await loadLame(); const enc = new lamejs.Mp3Encoder(1, SR, 64), parts = []; for (let i = 0; i < pcm.length; i += 11520) { const q = enc.encodeBuffer(pcm.subarray(i, i + 11520)); if (q.length) parts.push(q); } const f = enc.flush(); if (f.length) parts.push(f); return new Blob(parts, { type: 'audio/mpeg' }); }
    catch (e) { const h = new DataView(new ArrayBuffer(44)), w = (o, s) => [...s].forEach((ch, i) => h.setUint8(o + i, ch.charCodeAt(0))); w(0, 'RIFF'); h.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVEfmt '); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 1, true); h.setUint32(24, SR, true); h.setUint32(28, SR * 2, true); h.setUint16(32, 2, true); h.setUint16(34, 16, true); w(36, 'data'); h.setUint32(40, pcm.length * 2, true); return new Blob([h, pcm], { type: 'audio/wav' }); }
  };
  const tf = s => { s = Math.max(0, +s || 0); const m = Math.floor(s / 60); return m + ':' + (s - m * 60).toFixed(1).padStart(4, '0'); };
  const kb = n => !n ? '—' : n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  const ownerOf = id => id === 'gen' ? { id: 'gen', gen: 1, name: 'Sonidos generales', aud: set().gaud = set().gaud || [] } : C.club(id);
  /** Audios que pueden sonar para un club contra un rival; si el club no tiene propios de ese tipo, los generales */
  const pool = C.audPool = (c, rv, k) => { const ok = a => a.k === k && (!a.vs || a.vs === (rv && rv.id)), own = ((c && c.aud) || []).filter(ok); if (own.length) return { L: own, own: 1 }; const L = (set().gaud || []).filter(ok); return { L: L.length ? L : genOff() ? [] : C.GENERICOS.filter(ok), own: 0 }; };
  /** Audios que trae el juego: { id, k: 'goal' | 'crowd', src: archivo en assets, n, autor, lic }. Suenan si el club y los sonidos generales no tienen de ese tipo */
  C.GENERICOS = [ // los dos son CC0: freesound.org/s/397434 y freesound.org/s/324756, con el volumen emparejado
    { id: 'gen-gol', k: 'goal', src: 'assets/sonidos/grito-gol.mp3', n: 'Crowd Cheer', autor: 'FoolBoyMedia', lic: 'CC0' },
    { id: 'gen-hin', k: 'crowd', src: 'assets/sonidos/hinchada.mp3', n: 'Sports Crowd Various Sounds', autor: 'FlatHill', lic: 'CC0' }
  ];
  const genOff = () => !!set().genOff, genVol = () => C.clamp(Number.isFinite(set().genVol) ? set().genVol : 1, 0, 1), fuerza = a => a && a.src ? genVol() : 1;
  C.genRows = () => `<div class="gen-s"><label class="it"><input type="checkbox" data-c="gen-on" ${genOff() ? '' : 'checked'}> Sonidos genéricos: grito de gol y ambiente para los clubes sin audios propios</label><label>Volumen de los genéricos: <b class="v-ge">${Math.round(genVol() * 100)}%</b></label><input type="range" min="0" max="100" value="${Math.round(genVol() * 100)}" data-i="gen-v" aria-label="Volumen de los sonidos genéricos" ${genOff() ? 'disabled' : ''}><p class="mut sm-t">${C.GENERICOS.map(a => `${esc(a.n)}, de ${esc(a.autor)} (${esc(a.lic)})`).join('. ')}.</p></div>`;
  I['gen-on'] = el => { if (el.checked) delete set().genOff; else set().genOff = true; C.save(); const r = el.closest('.gen-s').querySelector('[type=range]'); r.disabled = !el.checked; if (P.on) { C.Snd.ambient(false); C.Snd.ambient(true); } };
  I['gen-v'] = el => { set().genVol = +el.value / 100; el.closest('.gen-s').querySelector('.v-ge').textContent = el.value + '%'; C.save(); C.songVol(); };

  /* ---- vista previa (WebAudio, con los mismos fundidos que en el partido) ---- */
  let PV = null;
  const pvStop = () => { if (!PV) return; const p = PV; PV = null; try { p.src.stop(); } catch (e) { } if (p.ctx.close) p.ctx.close(); };
  const pvPlay = (buf, a, b, k, onEnd) => {
    pvStop(); const ctx = newCtx(), src = ctx.createBufferSource(), g = ctx.createGain(), d = Math.max(0.05, b - a), t = ctx.currentTime + 0.02, v = Math.max(0.35, Math.min(1, set().amb || 0)), fi = k === 'crowd' ? Math.min(FIN, d / 3) : 0, fo = Math.min(k === 'crowd' ? FOUT : GOUT, d / 3);
    g.gain.setValueAtTime(fi ? 0.0001 : v, t); if (fi) g.gain.linearRampToValueAtTime(v, t + fi); g.gain.setValueAtTime(v, t + d - fo); g.gain.linearRampToValueAtTime(0.0001, t + d);
    src.buffer = buf; src.connect(g); g.connect(ctx.destination); src.start(t, a, d); const me = PV = { ctx, src, t0: t, a, d };
    src.onended = () => { if (PV === me) { pvStop(); if (onEnd) onEnd(); } };
  };
  const pvPos = () => PV ? PV.a + C.clamp(PV.ctx.currentTime - PV.t0, 0, PV.d) : null;

  /* ---- reproductor del partido ---- */
  const P = { on: false, tok: 0, voices: [], goal: null, els: {}, iv: null };
  const elOf = async a => { if (P.els[a.id]) return P.els[a.id]; if (a.src) { const el = new Audio(a.src); el.preload = 'auto'; return (P.els[a.id] = el); } const b = await C.songGet(arch(a)); if (!b || !P.on) return null; if (P.els[a.id]) return P.els[a.id]; const el = new Audio(URL.createObjectURL(b)); el.preload = 'auto'; return (P.els[a.id] = el); };
  /** Clima de la tribuna según el partido: 0 es lo normal; sube con clásicos, finales, cancha llena, finales parejos y goles recientes, y baja con goleadas o estadio vacío */
  C.crowdHeat = (m, gol) => { if (!m || !m.sc) return 0; const c = m.ctx || {}, a = m.att || {}, d = Math.abs(m.sc.h - m.sc.a), t = m.mm || 0;
    return C.clamp(-0.1 + Math.min(c.classic || 0, 5) * 0.06 + (c.final ? 0.25 : c.decider ? 0.15 : 0) + (a.cap > 0 ? (a.tot / a.cap - 0.6) * 0.4 : 0) + (t > 75 && d <= 1 ? 0.25 : 0) - (d >= 3 ? 0.25 : 0) + (gol ? 0.35 : 0), -0.45, 0.8); };
  const vol0 = () => set().muteAmb ? 0 : C.clamp(set().amb * (1 + C.crowdHeat(C.mc && C.mc.m, performance.now() - P.gt < 15e3) * C.aj('ambI')), 0, 1);
  const crowdOff = () => !!((set().mu || {}).crowd || set().perf || set().muteAmb);
  const dur = el => isFinite(el.duration) ? el.duration : 0;
  /** Una hinchada elige un audio al azar; si vuelve a tocar uno que quedó a medias, sigue desde ahí */
  const voicePlay = async v => {
    const tok = P.tok; if (!P.on || !v.L.length) return;
    const a = v.L[Math.floor(Math.random() * v.L.length)], el = await elOf(a); if (tok !== P.tok || !P.on || !el) return;
    if (v.el && v.el !== el) v.el.pause();
    if (el.ended || (dur(el) && el.currentTime >= dur(el) - 0.05)) el.currentTime = 0;
    v.el = el; v.a = a; v.t0 = performance.now(); el.volume = 0; el.onended = () => { if (v.el === el) voicePlay(v); };
    el.play().catch(() => { });
  };
  const tick = () => {
    const b = vol0(), now = performance.now(), duck = P.goal && !P.goal.paused ? DUCK : 1;
    P.voices.forEach(v => { const el = v.el; if (!el || el.paused) return; const d = dur(el), fi = Math.min(FIN, (d || 9) / 3), fo = d ? Math.min(FOUT, d / 3) : 1;
      el.volume = C.clamp(b * v.g * fuerza(v.a) * duck * Math.min(1, (now - v.t0) / 1000 / fi, d ? (d - el.currentTime) / fo : 1), 0, 1); });
    const g = P.goal; if (g && !g.paused) { const d = dur(g), fo = d ? Math.min(GOUT, d / 3) : 1; g.volume = C.clamp(b * fuerza(P.ga) * (d ? Math.min(1, (d - g.currentTime) / fo) : 1), 0, 1); }
  };
  const stopAll = () => { P.on = false; P.tok++; clearInterval(P.iv); P.iv = null; Object.values(P.els).forEach(el => { el.onended = null; el.pause(); URL.revokeObjectURL(el.src); }); P.els = {}; P.voices = []; P.goal = null; };
  C.songStop = stopAll; C.songVol = tick;
  /** Qué hinchadas suenan: la local (en cancha neutral, la de más socios y aforo) y, con batalla, también la otra más baja */
  C.crowdPlan = m => {
    const H = m.T.h.club, Aw = m.T.a.club, pl = { h: pool(H, Aw, 'crowd'), a: pool(Aw, H, 'crowd') }, big = c => (c.members || 0) + ((c.stadium || {}).cap || 0) * 0.5;
    const lead = m.venue && m.venue.kind === 'neutral' && big(Aw) > big(H) ? 'a' : 'h', oth = lead === 'h' ? 'a' : 'h';
    const battle = !!set().battle && (pl.h.own || pl.a.own) && pl.h.L.length > 0 && pl.a.L.length > 0;
    return (battle ? [{ s: lead, L: pl[lead].L, g: 1 }, { s: oth, L: pl[oth].L, g: 0.42 }] : [{ s: lead, L: pl[lead].L, g: 1 }]).filter(v => v.L.length);
  };
  C.songSync = function (on) {
    if (!on) { stopAll(); return; }
    const m = C.mc && C.mc.m; if (!m || m.done || C.mc.stop || P.on) return;
    stopAll(); P.on = true; P.iv = setInterval(tick, 60); P.voices = crowdOff() ? [] : C.crowdPlan(m); P.voices.forEach(voicePlay);
  };
  C.Aud = {
    /** Gol de un lado: suena encima de la hinchada, que sigue cantando más baja (DUCK) mientras dura el grito */
    goal: async s => { P.gt = performance.now();
      if (set().goalShout) C.Snd.shout();
      const m = C.mc && C.mc.m, mu = set().mu || {}; if (!P.on || !m || mu.goal || set().muteAmb) return;
      const L = pool(m.T[s].club, m.T[s === 'h' ? 'a' : 'h'].club, 'goal').L; if (!L.length) return;
      const tok = P.tok, a = L[Math.floor(Math.random() * L.length)], el = await elOf(a); if (tok !== P.tok || !el) return;
      if (P.goal && P.goal !== el) P.goal.pause();
      const back = () => { if (P.goal === el) P.goal = null; };
      P.goal = el; P.ga = a; el.currentTime = 0; el.volume = vol0() * fuerza(a); el.onended = back; el.play().catch(back);
    },
    cutGoal: () => { const g = P.goal; if (!g) return; P.goal = null; g.pause(); }
  };

  /* ---- recorte: forma de onda, bordes arrastrables y ventana de 4 s para el gol ---- */
  const trim = (buf, a, onSave) => {
    const D = buf.duration, max = a.k === 'goal' ? Math.min(GMAX, D) : D, MIN = Math.min(0.3, D / 2), N = 640, pk = new Float32Array(N);
    let s0 = 0, s1 = max, drag = null, raf = 0;
    { const ch = Array.from({ length: buf.numberOfChannels }, (_, i) => buf.getChannelData(i)), step = Math.max(1, Math.floor(buf.length / N)); for (let i = 0; i < N; i++) { let mx = 0; const o = i * step; for (let j = 0; j < step; j += 3) for (const c of ch) { const v = Math.abs(c[o + j] || 0); if (v > mx) mx = v; } pk[i] = mx; } }
    let top = 0; for (const v of pk) if (v > top) top = v; top = top || 1;
    const ov = C.modal(`<h3>✂️ Seleccionar fragmento${C.xBtn}</h3>
      <p class="tr-sub"><b>${esc(a.n)}</b><span>${ICON[a.k]} ${KN[a.k]} · dura ${tf(D)}</span></p>
      <p class="mut sm-t">${a.k === 'goal' ? 'El gol suena como máximo 4 segundos: arrastrá la ventana hasta el momento justo. Cuando vuelvas a entrar, vas a poder recortar dentro de esos 4 segundos con más precisión.' : 'Arrastrá los bordes para elegir qué parte suena. Arrastrando el centro movés toda la selección.'}</p>
      <div class="tr-w"><canvas class="tr-cv"></canvas></div>
      <div class="tr-t"><label>Inicio (s)<input type="number" min="0" max="${D.toFixed(2)}" step="0.01" data-i="tr-a"></label><div class="tr-l"><b></b><small></small></div><label>Fin (s)<input type="number" min="0" max="${D.toFixed(2)}" step="0.01" data-i="tr-b"></label></div>
      <div class="row tr-act"><button data-a="tr-play">▶ Escuchar</button><span class="mut sm-t">${a.k === 'goal' ? 'Con fundido de salida' : 'Con fundido de entrada y de salida'}</span><span class="sp"></span><button data-a="close">Cancelar</button><button class="pri" data-a="tr-ok" data-guarda>Guardar fragmento</button></div>`, 'w tr-md', () => { pvStop(); cancelAnimationFrame(raf); ro.disconnect(); }); const { A, I } = C.local(ov);
    const cv = $('.tr-cv', ov), md = $('.md', ov);
    cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Forma de onda del audio con la selección marcada');
    const draw = () => {
      const r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1, W = Math.max(1, r.width), H = 116; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); const g = cv.getContext('2d'); g.scale(dpr, dpr);
      const cs = getComputedStyle(md), ac = cs.getPropertyValue('--ac').trim() || '#e53946', tx = cs.color, x0 = s0 / D * W, x1 = s1 / D * W, bw = W / N;
      g.fillStyle = ac; g.globalAlpha = 0.13; g.fillRect(x0, 0, x1 - x0, H); g.globalAlpha = 1;
      for (let i = 0; i < N; i++) { const x = i * bw, h = Math.max(1.5, pk[i] / top * (H - 22)), on = x + bw > x0 && x < x1; g.fillStyle = on ? ac : tx; g.globalAlpha = on ? 0.95 : 0.25; g.fillRect(x + bw * 0.18, (H - h) / 2, Math.max(1, bw * 0.64), h); }
      const sd = s1 - s0, fi = a.k === 'crowd' ? Math.min(FIN, sd / 3) : 0, fo = Math.min(a.k === 'crowd' ? FOUT : GOUT, sd / 3), X = t => (s0 + t) / D * W;
      g.globalAlpha = 0.6; g.strokeStyle = tx; g.lineWidth = 1.5; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(X(0), fi ? H - 5 : 5); g.lineTo(X(fi), 5); g.lineTo(X(sd - fo), 5); g.lineTo(X(sd), H - 5); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
      [x0, x1].forEach(x => { g.fillStyle = ac; g.fillRect(x - 1, 0, 2, H); g.beginPath(); g.roundRect(x - 5, H / 2 - 15, 10, 30, 5); g.fill(); g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(x - 1, H / 2 - 7, 2, 14); });
      const p = pvPos(); if (p != null) { g.fillStyle = tx; g.fillRect(p / D * W - 1, 0, 2, H); }
    };
    const fix = (k, v) => { if (k === 'a') { s0 = C.clamp(v, 0, Math.max(0, D - MIN)); if (s1 < s0 + MIN) s1 = Math.min(D, s0 + MIN); if (s1 - s0 > max) s1 = s0 + max; } else { s1 = C.clamp(v, MIN, D); if (s0 > s1 - MIN) s0 = Math.max(0, s1 - MIN); if (s1 - s0 > max) s0 = s1 - max; } };
    const upd = () => { [['tr-a', s0], ['tr-b', s1]].forEach(([k, v]) => { const i = $(`[data-i=${k}]`, ov); if (i !== document.activeElement) i.value = v.toFixed(2); }); $('.tr-l b', ov).textContent = (s1 - s0).toFixed(2).replace('.', ',') + ' s'; $('.tr-l small', ov).textContent = `≈ ${kb((s1 - s0) * 8000 + 400)}${a.sz ? ' · ahora ' + kb(a.sz) : ''}`; draw(); };
    const tAt = e => { const r = cv.getBoundingClientRect(); return C.clamp((e.clientX - r.left) / r.width, 0, 1) * D; }, near = e => D / cv.getBoundingClientRect().width * 12;
    ov._sucio = false; const mode = e => { const t = tAt(e), px = near(e); return Math.abs(t - s0) < px ? 'a' : Math.abs(t - s1) < px ? 'b' : t > s0 && t < s1 ? 'm' : 'n'; };
    cv.addEventListener('pointerdown', e => { ov._sucio = true; const t = tAt(e), k = mode(e); if (k === 'n') { const L = s1 - s0; s0 = C.clamp(t, 0, D - L); s1 = s0 + L; } drag = k === 'a' || k === 'b' ? k : { m: t - s0 }; cv.setPointerCapture(e.pointerId); cv.style.cursor = typeof drag === 'string' ? 'ew-resize' : 'grabbing'; upd(); });
    cv.addEventListener('pointermove', e => { if (!drag) { const k = mode(e); cv.style.cursor = k === 'a' || k === 'b' ? 'ew-resize' : k === 'm' ? 'grab' : 'pointer'; return; } const t = tAt(e); if (typeof drag === 'string') fix(drag, t); else { const L = s1 - s0; s0 = C.clamp(t - drag.m, 0, D - L); s1 = s0 + L; } upd(); });
    cv.addEventListener('pointerup', () => { drag = null; cv.style.cursor = ''; }); cv.addEventListener('pointercancel', () => { drag = null; });
    const ro = new ResizeObserver(() => draw()); ro.observe(cv);
    const pb = $('[data-a=tr-play]', ov), loop = () => { draw(); if (PV) raf = requestAnimationFrame(loop); else { raf = 0; pb.textContent = '▶ Escuchar'; } };
    A['tr-play'] = () => { if (PV) { pvStop(); return; } pvPlay(buf, s0, s1, a.k); pb.textContent = '■ Detener'; cancelAnimationFrame(raf); loop(); };
    I['tr-a'] = e => { if (e.value !== '') { fix('a', +e.value); upd(); } }; I['tr-b'] = e => { if (e.value !== '') { fix('b', +e.value); upd(); } };
    A['tr-ok'] = async b => { b.disabled = true; b.textContent = 'Guardando…'; pvStop(); try { const blob = await encode(buf, s0, s1); await onSave(blob, s1 - s0); C.close(ov); C.toast(`✂️ Fragmento guardado: ${(s1 - s0).toFixed(1).replace('.', ',')} s · ${kb(blob.size)}`); } catch (e) { console.error(e); C.toast('No se pudo recortar el audio'); b.disabled = false; b.textContent = 'Guardar fragmento'; } };
    upd();
  };

  /* ---- menú de audios de un club (o de los generales, id 'gen') ---- */
  A.song = el => {
    const O = ownerOf(el.dataset.id); if (!O) return; if (!Array.isArray(O.aud)) O.aud = []; let playing = null;
    const ov = C.modal('', 'w aud-md', () => pvStop()), by = id => O.aud.find(x => x.id === id); const { A, I } = C.local(ov);
    const row = a => `<li class="au-r au-${a.k}"><span class="au-ic" aria-hidden="true">${ICON[a.k]}</span>
      <div class="au-m"><input class="au-n" value="${esc(a.n)}" maxlength="40" data-c="au-name" data-id="${a.id}" aria-label="Nombre del audio"><small>${a.miss ? '⚠️ No se encontró el archivo en este navegador' : `${tf(a.d)} · ${kb(a.sz)}${a.k === 'crowd' ? ` · <span class="au-vs">${a.vs ? 'contra ' + esc(C.clubName(a.vs)) : 'contra todos'}</span>` : ''}`}</small></div>
      <div class="au-b">${a.miss ? '' : `<button class="sm au-pl" data-a="au-play" data-id="${a.id}" aria-label="${playing === a.id ? 'Detener' : 'Escuchar'}">${playing === a.id ? '■' : '▶'}</button><button class="sm" data-a="au-cut" data-id="${a.id}">✂️ Seleccionar fragmento</button>`}${a.k === 'crowd' && !a.miss ? `<button class="sm" data-a="au-vs" data-id="${a.id}" title="Que suene solo contra un club">🎯</button>${a.vs ? `<button class="sm" data-a="au-vsall" data-id="${a.id}" title="Que suene contra todos">✕</button>` : ''}` : ''}<button class="sm dng" data-a="au-del" data-id="${a.id}" aria-label="Quitar audio">🗑️</button></div></li>`;
    const sec = (k, t, why) => { const L = O.aud.filter(a => a.k === k); return `<section class="au-sec"><h4>${ICON[k]} ${t} <small>${why}</small></h4>${L.length ? `<ul class="au-l">${L.map(row).join('')}</ul>` : `<p class="au-emp">${k === 'goal' ? 'Sin audio de gol' : 'Sin audios de hinchada'}${O.gen ? '' : ': suenan los generales de Ajustes'}.</p>`}</section>`; };
    const d = () => { const n = O.aud.length, full = n >= MAXA; $('.md', ov).innerHTML = `<h3>🎵 Audios · ${O.gen ? '' : C.crest(O, 26) + ' '}${esc(O.name)}${C.xBtn}</h3>
      <p class="mut sm-t">${O.gen ? 'Suenan en los partidos de los clubes que no tienen audios propios.' : `Suenan en los partidos de ${esc(O.name)}. Si le falta algún tipo, se usan los sonidos generales de Ajustes.`} Solo suenan los audios importados.</p>
      <div class="au-top"><span class="au-cnt" aria-label="${n} de ${MAXA} audios"><b>${n}</b>/${MAXA}</span><span class="au-bar" aria-hidden="true">${Array.from({ length: MAXA }, (_, i) => `<i class="${i < n ? (O.aud[i].k === 'goal' ? 'g' : 'c') : ''}"></i>`).join('')}</span><span class="sp"></span><button class="sm" data-a="au-add" data-k="goal" ${full ? 'disabled' : ''}>＋ Audio de gol</button><button class="sm pri" data-a="au-add" data-k="crowd" ${full ? 'disabled' : ''}>＋ Audio de hinchada</button></div>
      ${sec('goal', 'Gol', 'Suena cuando convierte, máx. 4 s, por encima de la hinchada')}${sec('crowd', 'Hinchada', 'De fondo, de a uno y al azar; con el gol bajan el volumen y siguen sonando')}
      <div class="row" style="margin-top:12px"><span class="mut sm-t">${full ? 'Llegaste al máximo de 5 audios.' : 'MP3, WAV u OGG de hasta 15 MB. Se comprimen al guardarlos.'}</span><span class="sp"></span><button data-a="close">Cerrar</button></div>`; };
    d();
    /* audios de versiones anteriores: se mide su duración y su peso al abrir */
    O.aud.filter(a => a.d == null && !a.miss).forEach(a => C.songGet(arch(a)).then(b => { if (!b) { a.miss = 1; return; } a.sz = b.size; return decode(b).then(buf => { a.d = buf.duration; }); }).catch(() => { }).finally(() => { C.save(); if (ov.isConnected) d(); }));
    /* al recortar o quitar un audio, su archivo se borra solo si ya no lo usa nadie */
    const store = a => async (blob, sec) => { const f = 'a_' + C.huella(new TextDecoder('latin1').decode(await blob.arrayBuffer())), era = O.aud.includes(a) && arch(a); await putA(f, blob); a.f = f; a.d = sec; a.sz = blob.size; delete a.miss; if (!O.aud.includes(a)) O.aud.push(a); C.save(); if (era) C.Partidas.audLibre(era); if (ov.isConnected) d(); };
    A['au-add'] = b => { const k = b.dataset.k; if (O.aud.length >= MAXA) { C.toast('Máximo 5 audios'); return; } C.pickFile('audio/*', async f => {
      if (f.type && !f.type.startsWith('audio/')) { C.toast('El archivo no es un audio'); return; }
      if (f.size > 15 * 1048576) { C.toast(`El audio pesa ${(f.size / 1048576).toFixed(1)} MB: el máximo es 15 MB`); return; }
      C.toast('⏳ Leyendo el audio…', 1400); let buf; try { buf = await decode(f); } catch (e) { C.toast('No se pudo leer ese audio'); return; }
      const a = { id: C.uid(), k, n: f.name.replace(/\.[^.]+$/, '').slice(0, 40) || KN[k], vs: '' };
      try {
        if (k === 'goal' && buf.duration > GMAX + 0.02) { C.toast('El audio de gol dura como máximo 4 segundos: elegí el fragmento', 3200); trim(buf, a, store(a)); return; }
        let blob = f; if (set().songComp !== false && f.size > 400 * 1024) { try { const e = await encode(buf, 0, buf.duration); if (e.size < f.size) blob = e; } catch (e) { } }
        await store(a)(blob, buf.duration); C.toast('🎵 Audio guardado');
      } catch (e) { console.error(e); C.toast('No se pudo guardar el audio en este navegador'); }
    }); };
    A['au-play'] = async b => { const a = by(b.dataset.id); if (!a) return; if (playing === a.id) { pvStop(); playing = null; d(); return; } const blob = await C.songGet(arch(a)); if (!blob) return; const buf = await decode(blob); playing = a.id; pvPlay(buf, 0, buf.duration, a.k, () => { playing = null; if (ov.isConnected) d(); }); d(); };
    A['au-cut'] = async b => { const a = by(b.dataset.id); if (!a) return; pvStop(); playing = null; const blob = await C.songGet(arch(a)); if (!blob) { C.toast('No se encontró el archivo'); return; } trim(await decode(blob), a, store(a)); };
    A['au-vs'] = b => { const a = by(b.dataset.id); if (a) C.pickClubs({ title: `¿Contra qué club suena “${a.n}”?`, exclude: O.gen ? [] : [O.id], onDone: ids => { a.vs = ids[0] || ''; C.save(); d(); } }); };
    A['au-vsall'] = b => { const a = by(b.dataset.id); if (a) { a.vs = ''; C.save(); d(); } };
    A['au-del'] = b => { const a = by(b.dataset.id); if (a) C.confirm(`¿Quitar “${a.n}”?`, () => { pvStop(); playing = null; O.aud.splice(O.aud.indexOf(a), 1); C.save(); d(); C.Partidas.audLibre(arch(a)); }, 'Quitar'); };
    I['au-name'] = e => { const a = by(e.dataset.id); if (a) { a.n = e.value.trim().slice(0, 40) || KN[a.k]; C.save(); } };
  };
  C.audCount = id => ((ownerOf(id) || {}).aud || []).length;
  I['cfg-battle'] = el => { set().battle = el.checked; C.save(); };
})(globalThis.CLS);

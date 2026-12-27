/* Exportar tablas, estadísticas y llaves como imagen, en 6 estilos */
(function (C) {
  'use strict';
  const A = C.A, I = C.I, esc = C.esc, $ = C.$, Tn = C.Tourn, cn = C.clubName;
  const STY = [['promiedos', 'Promiedos'], ['sofascore', 'Sofascore'], ['elnine', 'ElNine'], ['champions', 'Champions'], ['lpf', 'Liga Argentina'], ['cll', 'Cancha Llena']];
  const RC = '"Roboto Condensed","Arial Narrow",Arial,sans-serif', RB = 'Roboto,"Segoe UI",Arial,sans-serif', MS = 'Montserrat,"Segoe UI",Arial,sans-serif', GT = '"Golos Text","Segoe UI",Arial,sans-serif', BC = '"Barlow Condensed","Roboto Condensed","Arial Narrow",Arial,sans-serif', EMOJI = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
  const FONTS = ['700 14px Roboto', '400 14px Roboto', '700 14px "Roboto Condensed"', '500 14px Montserrat', '700 14px Montserrat', '900 14px Montserrat', '400 14px "Golos Text"', '500 14px "Golos Text"', '600 14px "Golos Text"', '700 14px "Golos Text"', '700 14px "Barlow Condensed"', 'italic 800 14px "Barlow Condensed"', '400 14px Inter', '600 14px Inter', '700 14px Inter'];
  const loadFonts = () => Promise.race([Promise.allSettled(FONTS.map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]);

  /* ================= Ayudas de dibujo ================= */
  const box = (g, x, y, w, h, r, fill, stroke, lw) => { g.beginPath(); if (r) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1; g.stroke(); } };
  const txt = (g, s, x, y, f, c, a, max, ls) => { g.font = f; g.fillStyle = c; g.textAlign = a || 'left'; g.textBaseline = 'middle'; g.letterSpacing = (ls || 0) + 'px'; s = String(s); if (max && g.measureText(s).width > max) { while (s.length > 1 && g.measureText(s + '…').width > max) s = s.slice(0, -1); s = s.trimEnd() + '…'; } g.fillText(s, x + (a === 'center' ? (ls || 0) / 2 : 0), y + 0.5); g.letterSpacing = '0px'; };
  const meas = (g, s, f, ls) => { g.font = f; g.letterSpacing = (ls || 0) + 'px'; const w = g.measureText(String(s)).width; g.letterSpacing = '0px'; return w; };
  /** Título en una línea: si no entra, achica la letra hasta el 60% antes de cortar. font = tamaño => tipografía */
  const head1 = (g, s, x, y, size, font, c, a, max, ls) => { const w = meas(g, s, font(size), ls); txt(g, s, x, y, font(w > max ? Math.max(size * 0.6, size * max / w * 0.995) : size), c, a, max, ls); };
  const line = (g, pts, c, w) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.strokeStyle = c; g.lineWidth = w || 1; g.lineJoin = 'miter'; g.stroke(); };
  const grad = (g, x0, y0, x1, y1, st) => { const d = g.createLinearGradient(x0, y0, x1, y1); st.forEach(s => d.addColorStop(s[0], s[1])); return d; };
  const cup = new Path2D('M18 6h28v4h10v8c0 8-6 14-14 15-2 4-5 7-9 8v6h7v6H24v-6h7v-6c-4-1-7-4-9-8-8-1-14-7-14-15v-8h10V6zm-6 8v4c0 4 3 8 8 9V14h-8zm40 0h-8v13c5-1 8-5 8-9v-4z');
  const trophy = (g, x, y, s, c) => { g.save(); g.translate(x - s / 2, y - s / 2); g.scale(s / 64, s / 64); g.fillStyle = c; g.fill(cup); g.restore(); };

  /* ================= Color ================= */
  /** Acepta #rgb, #rrggbb o sin numeral; devuelve #rrggbb o null */
  const toHex = v => { const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(v || '').trim()); return m ? '#' + (m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1]).toLowerCase() : null; };
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
  const luma = h => { const [r, g, b] = rgb(h); return r * 0.3 + g * 0.59 + b * 0.11; };
  const dark = hex => { const h = toHex(hex); return !!h && luma(h) < 150; };
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };

  /* escudos: se cargan una vez; si una imagen externa no se deja usar, se dibuja un escudo con las iniciales */
  const cache = new Map();
  const loadImg = u => !u || cache.has(u) ? null : new Promise(res => { const im = new Image(), end = v => { cache.set(u, v); res(); }; if (!u.startsWith('data:')) im.crossOrigin = 'anonymous'; im.onload = () => end(im.naturalWidth ? im : null); im.onerror = () => end(null); setTimeout(() => { if (!cache.has(u)) end(null); }, 5000); im.src = u; });
  const loadCrests = ids => Promise.all([...new Set(ids)].filter(Boolean).map(id => { const c = C.club(id), cr = c && c.crest; return cr && cr.t === 'img' ? loadImg(cr.v) : null; }));
  /** Logo subido al torneo; si no tiene (o no se pudo cargar), la copa */
  const logo = (g, u, x, y, s, c) => { const im = cache.get(u); if (!im) return trophy(g, x, y, s, c); const k = s / Math.max(im.naturalWidth, im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k; g.imageSmoothingQuality = 'high'; g.drawImage(im, x - w / 2, y - h / 2, w, h); };
  /** Trofeo de una competición: su imagen o, si no tiene, su emoji */
  const tIcon = (g, t, x, y, s) => { if (cache.get(t.trophyImg)) { logo(g, t.trophyImg, x, y, s); return; } g.save(); g.font = `${s * 0.8}px ${EMOJI}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.letterSpacing = '0px'; g.fillText(t.trophy || '🏆', x, y + s * 0.05); g.restore(); };
  const crest = (g, id, cx, cy, s) => {
    const c = C.club(id); if (!c) return; const cr = c.crest, im = cr && cr.t === 'img' ? cache.get(cr.v) : null;
    if (im) { const k = Math.min(s / im.naturalWidth, s / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k; g.imageSmoothingQuality = 'high'; g.drawImage(im, cx - w / 2, cy - h / 2, w, h); return; }
    if (cr && cr.t === 'img') { const [a, b] = [c.colors[0] || '#888', c.colors[1] || '#fff'], h = s / 2; g.beginPath(); g.moveTo(cx - h * 0.8, cy - h); g.lineTo(cx + h * 0.8, cy - h); g.lineTo(cx + h * 0.8, cy + h * 0.2); g.quadraticCurveTo(cx + h * 0.6, cy + h * 0.8, cx, cy + h); g.quadraticCurveTo(cx - h * 0.6, cy + h * 0.8, cx - h * 0.8, cy + h * 0.2); g.closePath(); g.fillStyle = a; g.fill(); g.strokeStyle = b; g.lineWidth = Math.max(1, s / 14); g.stroke(); txt(g, (c.abbr || c.name).slice(0, 3), cx, cy - s * 0.06, `700 ${s * 0.32}px ${RC}`, dark(a) ? '#fff' : '#111', 'center', s * 0.7); return; }
    g.save(); g.font = `${s * 0.8}px ${EMOJI}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.letterSpacing = '0px'; g.fillText((cr && cr.v) || C.defaultEmoji(c.name), cx, cy + s * 0.05); g.restore();
  };

  /* ================= Paletas =================
     bg = fondo de la tabla (el que cambia el usuario) · out = lo que la rodea · rows = filas alternadas · ln/ln2 = líneas fuertes y suaves
     tx/hd/mut = texto, encabezados y valores · num = puesto · ac = acento · foot = firma
     Llaves: cols = columnas de ronda · card/cardLn/split = cajas · win = fila ganadora · link = conectores · off = perdedor · round = nombre de ronda */
  const PAL = {
    promiedos: { bg: '#0a2b1d', out: '#10482e', rows: ['#234134', '#163629'], ln: '#60756c', ln2: 'rgba(0,0,0,.14)', tx: '#ffffff', hd: '#d8e0dc', mut: 'rgba(255,255,255,.75)', num: '#ffffff', ac: '#f5cb25', foot: 'rgba(255,255,255,.5)', cols: ['#234035', '#1f3b30', '#1b372b', '#183227', '#152e23'], card: '#14532d', win: '#166534', link: '#1f7a40', off: '#d5e0da', round: '#ffffff' },
    sofascore: { bg: '#171c1f', out: '#0b0e0f', ln: '#313538', ln2: '#292e31', tx: '#ecedef', hd: '#a4a9b3', mut: '#ecedef', num: '#ecedef', ac: '#7a84ff', foot: 'rgba(255,255,255,.45)', track: '#292e31', cols: ['#0b0e0f'], card: '#171c1f', cardLn: '#3a3e40', link: '#3a3e40', off: '#8b8e8f', round: '#a4a9b3' },
    elnine: { bg: '#0b2a1d', out: '#0f4530', ln: '#2d5a44', ln2: 'rgba(90,140,115,.28)', tx: '#ffffff', hd: '#b9c8c0', mut: '#9fb0a6', num: '#9fb0a6', ac: '#ffffff', foot: 'rgba(255,255,255,.5)', card: '#16382a', cardLn: '#3f6653', split: '#2d5040', link: '#4b7a63', off: 'rgba(255,255,255,.55)', round: '#a9bab1' },
    champions: { bg: '#0508a0', out: '#0508a0', grad: ['#0a10c9', '#0508a0', '#02033f'], band: ['#0507b8', '#03045e'], star: ['#7fb4ff', '#7fe0ff'], rows: ['rgba(25,70,255,.55)', 'rgba(10,30,190,.32)'], ln2: 'rgba(255,255,255,.12)', tx: '#ffffff', hd: '#cfe0ff', mut: '#ffffff', num: '#5fe9ff', ac: '#ffe14d', foot: 'rgba(255,255,255,.5)', card: 'rgba(4,6,84,.78)', cardLn: 'rgba(127,196,255,.42)', split: 'rgba(255,255,255,.12)', link: '#7fb4ff', off: 'rgba(255,255,255,.58)', round: '#9fd0ff' },
    lpf: { bg: '#0a1248', out: '#0a1248', grad: ['#0b1a5e', '#0a1248', '#050a24'], star: ['#13237a', 'rgba(150,175,230,.13)'], ln2: 'rgba(120,150,255,.16)', tx: '#ffffff', hd: '#ffffff', mut: '#c8d2ee', num: '#ffffff', ac: '#2ee6f0', foot: 'rgba(255,255,255,.5)', card: 'rgba(8,16,66,.82)', cardLn: 'rgba(46,230,240,.38)', split: 'rgba(255,255,255,.12)', link: '#2ee6f0', off: 'rgba(255,255,255,.58)', round: '#2ee6f0' },
    cll: { bg: '#000000', out: '#000000', ln: '#2d2d2d', ln2: '#242424', tx: '#ffffff', hd: '#8a8a8a', mut: '#c9c9c9', num: '#ffffff', ac: '#ffffff', foot: 'rgba(255,255,255,.5)', card: '#0d0d0d', cardLn: '#3a3a3a', split: '#242424', link: '#5a5a5a', off: 'rgba(255,255,255,.55)', round: '#bdbdbd' }
  };
  /** Paleta del estilo. Con un fondo propio, todos los tonos se recalculan a partir de ese color para que la imagen siga siendo legible */
  const palette = (st, bg) => {
    const P = PAL[st]; if (!bg || bg === P.bg) return P;
    const light = !dark(bg), ink = light ? '#0e1417' : '#ffffff', m = t => mix(bg, ink, t), shade = t => mix(bg, '#000000', t), hc = h => light ? mix(h, '#000000', 0.6) : luma(bg) > 95 ? mix(h, '#ffffff', 0.55) : h, Q = { custom: true, light };
    Object.assign(Q, { bg, out: st === 'sofascore' ? shade(light ? 0.12 : 0.45) : st === 'cll' ? bg : light ? shade(0.14) : m(0.13), rows: [m(0.12), m(0.05)], ln: m(0.34), ln2: m(0.16), tx: m(light ? 1 : 0.97), hd: m(0.78), mut: m(0.84), num: st === 'champions' ? hc(P.num) : m(0.9), ac: hc(P.ac), foot: m(0.55), track: m(0.12),
      cols: st === 'sofascore' ? [shade(light ? 0.08 : 0.35)] : [0.11, 0.09, 0.07, 0.055, 0.04].map(m), card: st === 'sofascore' ? bg : m(0.17), cardLn: m(0.32), split: m(0.22), win: m(0.3), link: m(0.42), off: m(0.62), round: m(0.8),
      grad: light ? [mix(bg, '#ffffff', 0.25), bg, shade(0.14)] : [mix(bg, '#ffffff', 0.1), bg, shade(0.55)], band: [shade(light ? 0.06 : 0.1), shade(light ? 0.2 : 0.45)], star: st === 'lpf' ? [m(0.12), m(0.1)] : [m(0.5), m(0.5)] });
    if (st === 'champions' || st === 'lpf') Q.rows = [light ? 'rgba(14,20,23,.1)' : 'rgba(255,255,255,.13)', light ? 'rgba(14,20,23,.04)' : 'rgba(255,255,255,.05)'];
    return Q;
  };
  const customBg = o => toHex((o.bg || {})[o.style]);

  /* ================= Fondos ================= */
  const noise = (g, W, H, c, n) => { let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; g.fillStyle = c; for (let i = 0; i < n; i++) g.fillRect(r() * W, r() * H, 6 + r() * 50, 1 + r() * 2); };
  const BG = {
    promiedos(g, W, H, P) { box(g, 0, 0, W, H, 0, P.out); noise(g, W, H, 'rgba(255,255,255,.018)', W * H / 900); noise(g, W, H, 'rgba(0,0,0,.05)', W * H / 900); },
    sofascore(g, W, H, P) { box(g, 0, 0, W, H, 0, P.out); },
    elnine(g, W, H, P) { box(g, 0, 0, W, H, 0, P.out); },
    champions(g, W, H, P) {
      box(g, 0, 0, W, H, 0, grad(g, 0, 0, W, H, [[0, P.grad[0]], [0.45, P.grad[1]], [1, P.grad[2]]])); g.save(); g.globalAlpha = 0.16; const cx = W * 0.55, cy = H * 0.62, R = Math.max(W, H) * 0.55;
      g.strokeStyle = P.star[0]; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke(); const K = k => [cx + R * 0.95 * Math.cos(k * 1.2566 - 1.57), cy + R * 0.95 * Math.sin(k * 1.2566 - 1.57)], Q = k => [cx + R * 0.42 * Math.cos(k * 1.2566 - 0.94), cy + R * 0.42 * Math.sin(k * 1.2566 - 0.94)]; for (let k = 0; k < 5; k++) line(g, [K(k), Q(k), K(k + 1)], P.star[1], 2); g.restore();
    },
    lpf(g, W, H, P) { box(g, 0, 0, W, H, 0, grad(g, 0, 0, 0, H, [[0, P.grad[0]], [0.5, P.grad[1]], [1, P.grad[2]]])); g.save(); g.globalAlpha = 0.35; g.lineWidth = 15; g.strokeStyle = P.star[0]; for (let i = -2; i < H / 62; i++) { g.beginPath(); for (let x = -40; x <= W + 40; x += 20) g.lineTo(x, i * 62 + x * 0.22 + Math.sin(x / 58 + i) * 13); g.stroke(); } g.restore(); },
    cll(g, W, H, P) { box(g, 0, 0, W, H, 0, P.out); }
  };

  /* ================= Columnas =================
     Cada columna: nombre en la ventana (n), título corto (l) y valor (v). Las de jugadores leen la fila de Tn.rank */
  const COL = {
    tab: {
      pts: { n: 'Puntos', l: 'PTS', v: r => r.pts }, pj: { n: 'Partidos jugados', l: 'PJ', v: r => r.pj }, g: { n: 'Ganados', l: 'G', v: r => r.pg }, e: { n: 'Empatados', l: 'E', v: r => r.pe }, p: { n: 'Perdidos', l: 'P', v: r => r.pp },
      gol: { n: 'Goles a favor y en contra juntos', l: 'GOL', v: r => `${r.gf}:${r.gc}` }, gf: { n: 'Goles a favor', l: 'GF', v: r => r.gf }, gc: { n: 'Goles en contra', l: 'GC', v: r => r.gc }, dif: { n: 'Diferencia de gol', l: 'DIF', v: r => r.dif }, rat: { n: 'Puntuación promedio', l: 'PUNT.', v: r => r.rat, badge: true }
    },
    st: {
      pos: { n: 'Posición del futbolista', l: 'POSICIÓN', v: r => r.pos || '–' },
      goles: { n: 'Goles', l: 'GOLES', v: r => r.s.g }, asist: { n: 'Asistencias', l: 'ASIST.', v: r => r.s.a }, ga: { n: 'Goles + asistencias', l: 'G+A', v: r => r.s.g + r.s.a }, def: { n: 'Puntos defensivos', l: 'DEF.', v: r => Math.round(r.s.def * 10) / 10 }, vallas: { n: 'Vallas invictas', l: 'VALLAS', v: r => r.s.cs }, penat: { n: 'Penales atajados', l: 'P. ATAJ.', v: r => r.s.pa || 0 }, mvps: { n: 'MVP', l: 'MVP', v: r => r.s.mvp },
      pj: { n: 'Partidos jugados', l: 'PJ', v: r => r.s.pj }, rat: { n: 'Puntuación promedio', l: 'PUNT.', v: r => Tn.avgRt(r.s) || null, badge: true }
    }
  };
  /* tabla: alto de fila, tipografías, orden original de las columnas y paleta de las zonas automáticas */
  const TS = {
    promiedos: { m: [18, 18, 18, 18], pad: 14, rh: 34, hh: 34, th: 42, pw: 34, cs: 20, nf: `700 15px ${RB}`, vf: `400 16px ${RB}`, kf: `700 16px ${RB}`, pf: `700 15px ${RB}`, sf: `400 11px ${RB}`, hf: `400 15px ${RB}`, hkf: `700 15px ${RB}`, ord: ['pts', 'pj', 'gol', 'gf', 'gc', 'dif', 'g', 'e', 'p', 'rat'], lb: { pj: 'J', gol: 'Gol', dif: '+/-', goles: 'Goles', asist: 'Asist.', vallas: 'Vallas', def: 'Def.', rat: 'Punt.', pos: 'Posición', u: 'Últimas', n: 'Equipos', j: 'Jugador' }, name: 190, cw: { pts: 42, pj: 32, gol: 54, dif: 36, g: 30, e: 30, p: 30 }, u: 21, lh: 34 },
    sofascore: { m: [16, 16, 16, 16], pad: 14, rh: 38, hh: 38, th: 44, pw: 40, cs: 22, nf: `500 15px ${GT}`, vf: `400 15px ${GT}`, kf: `600 15px ${GT}`, pf: `500 15px ${GT}`, sf: `400 11.5px ${GT}`, hf: `600 12px ${GT}`, sign: 1, ord: ['rat', 'pj', 'g', 'e', 'p', 'dif', 'gol', 'gf', 'gc', 'pts'], lb: { u: 'Últimos', n: 'Equipo', j: 'Jugador' }, name: 200, cw: { pts: 48, pj: 40, gol: 62, dif: 50, g: 36, e: 36, p: 36 }, u: 22, lh: 30 },
    elnine: { m: [20, 20, 20, 20], pad: 14, rh: 40, hh: 34, th: 48, pw: 40, cs: 28, nf: `700 15px ${MS}`, vf: `500 14px ${MS}`, kf: `900 15px ${MS}`, pf: `900 12px ${MS}`, sf: `500 11px ${MS}`, hf: `700 10px ${MS}`, sign: 1, ord: ['pts', 'pj', 'gol', 'gf', 'gc', 'dif', 'g', 'e', 'p', 'rat'], lb: { pj: 'J', dif: '+/-', u: 'ÚLTIMAS', n: 'EQUIPOS', j: 'JUGADOR' }, name: 220, cw: { pts: 46, pj: 36, gol: 62, dif: 46, g: 34, e: 34, p: 34 }, u: 22, lh: 32, pal: { '#f5cb25': '#3b82f6', '#23ebe4': '#06b6d4', '#e61034': '#ff4b4b' } },
    champions: { m: [26, 26, 26, 26], pad: 0, rh: 34, hh: 34, th: 46, pw: 46, cs: 22, nf: `700 18px ${MS}`, vf: `700 17px ${MS}`, kf: `700 17px ${MS}`, pf: `700 17px ${MS}`, sf: `500 11px ${MS}`, hf: `700 13px ${MS}`, up: 1, ord: ['rat', 'pj', 'g', 'e', 'p', 'gol', 'gf', 'gc', 'dif', 'pts'], lb: { dif: 'GD', u: 'ÚLTIMOS', n: 'CLUB', j: 'JUGADOR' }, name: 250, cw: { pts: 54, pj: 44, gol: 74, dif: 54, g: 40, e: 40, p: 40 }, u: 22, lh: 30, ls: 0.6, pal: { '#f5cb25': '#2ee6e0', '#23ebe4': '#3f6bff', '#e61034': '#ff2d55' } },
    lpf: { m: [30, 44, 30, 44], pad: 0, rh: 38, hh: 36, th: 48, pw: 50, cs: 26, nf: `700 19px ${MS}`, vf: `700 18px ${MS}`, kf: `700 18px ${MS}`, pf: `700 18px ${MS}`, sf: `500 12px ${MS}`, hf: `900 14px ${MS}`, up: 1, ord: ['pts', 'pj', 'g', 'e', 'p', 'gol', 'gf', 'gc', 'dif', 'rat'], lb: { u: 'ÚLTIMOS', n: 'EQUIPO', j: 'JUGADOR' }, name: 270, cw: { pts: 60, pj: 54, gol: 78, dif: 56, g: 42, e: 42, p: 42 }, u: 24, lh: 34, pal: { '#f5cb25': '#25b9d4', '#23ebe4': '#1d1fa0', '#e61034': '#8f1230' } },
    cll: { m: [24, 24, 24, 24], pad: 0, rh: 38, hh: 34, th: 44, pw: 46, cs: 24, nf: `700 16px ${RB}`, vf: `400 15px ${RB}`, kf: `700 17px ${RB}`, pf: `700 15px ${RB}`, sf: `400 11.5px ${RB}`, hf: `700 12px ${RB}`, sign: 1, ord: ['pts', 'pj', 'g', 'e', 'p', 'gol', 'gf', 'gc', 'dif', 'rat'], lb: { gol: 'GOLES', u: 'ÚLTIMOS', n: 'EQUIPO', j: 'JUGADOR' }, name: 220, cw: { pts: 50, pj: 42, gol: 66, dif: 48, g: 36, e: 36, p: 36 }, u: 23, lh: 32 }
  };
  /** k0 y cv0 (opcionales): escala y lienzo a reutilizar, para los cuadros del video. lw y lh = medidas sin escalar */
  const canvas = (W, H, draw, k0, cv0) => { const k = k0 || Math.min(3, 9000 / Math.max(W, H)), cv = cv0 || document.createElement('canvas'); cv.width = Math.round(W * k); cv.height = Math.round(H * k); cv.lw = W; cv.lh = H; const g = cv.getContext('2d'); g.scale(k, k); draw(g); return cv; };
  const probe = document.createElement('canvas').getContext('2d');

  /** Todas las columnas en el orden elegido; las que no estaban guardadas van al final. key = estadística principal de una tabla de jugadores */
  const orderOf = (kind, o, key) => {
    const base = kind === 'st' ? ['pos', key].concat(Object.keys(COL.st).filter(k => k !== key && k !== 'pos')) : TS[o.style].ord, own = kind === 'st' ? o.sord : o.ord;
    return own ? own.filter(k => base.includes(k)).concat(base.filter(k => !own.includes(k))) : base.slice();
  };
  const isOn = (kind, o, k, key) => kind === 'st' ? k === key || !!o.scols[k] : !!o.cols[k];

  /* ================= Tablas ================= */
  const FORM = { promiedos: { V: ['#6faa54', '#0a2b1d'], E: ['#ffc61a', '#0a2b1d'], D: ['#fa4b4b', '#0a2b1d'], r: 3 }, elnine: { V: ['#6aa84f', '#0b2a1d'], E: ['#6b7f75', '#fff'], D: ['#ff4b4b', '#fff'], r: 1 }, sofascore: { V: ['#39b57a', '#171c1f'], E: ['#a4a9b3', '#171c1f'], D: ['#e35c47', '#171c1f'] } };
  const FORM0 = { V: ['#1fa34a', '#fff'], E: ['#f1c40f', '#111'], D: ['#e0303a', '#fff'], r: 4 };
  const ratCol = v => v >= 9 ? '#374df5' : v >= 8 ? '#00adc4' : v >= 7 ? '#00c424' : v >= 6.5 ? '#d9af00' : v >= 6 ? '#ed7e07' : '#dc0c00';
  /* las puntuaciones del simulador son más bajas que las de Sofascore (un equipo medio ronda 6.2 y no 6.9): se corre la escala de colores para que distinga buenas y malas campañas */
  const SHIFT = { team: 0.75, player: 0.4 };
  /** Puntuación en su recuadro de color; en Sofascore lleva las dos esquinas blancas */
  const badge = (g, v, cx, cy, st, P, shift) => {
    if (v == null) { txt(g, '–', cx, cy, `400 14px ${RB}`, P.hd, 'center'); return; }
    const r = Math.round(v * 100) / 100, w = 42, h = 24, x = cx - w / 2, y = cy - h / 2; box(g, x, y, w, h, st === 'sofascore' ? 0 : 5, ratCol(r + shift));
    if (st === 'sofascore' && !P.light) { const a = 1.25, K = '#f4f5f6'; line(g, [[x + a, cy], [x + a, y + a], [cx, y + a]], K, 2.5); line(g, [[x + w - a, cy], [x + w - a, y + h - a], [cx, y + h - a]], K, 2.5); }
    txt(g, r.toFixed(2), cx, cy + (st === 'sofascore' ? 0.5 : 0), `700 13px ${st === 'sofascore' ? GT : RB}`, '#fff', 'center');
  };
  const formPills = (g, F, n, u, fx, my, st, P) => {
    const M = FORM[st] || FORM0, s = u - 3, w = n * u - 3;
    if (st !== 'sofascore') { F.forEach((q, k) => { box(g, fx + k * u, my - s / 2, s, s, M.r, M[q][0]); txt(g, q, fx + k * u + s / 2, my + 0.5, st === 'elnine' ? `900 9px ${MS}` : `700 12px ${RB}`, M[q][1], 'center'); }); return; }
    const h = 18, x0 = fx, sw = (w + 3) / n; g.save(); g.beginPath(); g.roundRect(x0, my - h / 2, w + 3, h, h / 2); g.clip(); box(g, x0, my - h / 2, w + 3, h, 0, P.track);
    F.forEach((q, k) => { box(g, x0 + k * sw, my - h / 2, sw - (k < n - 1 ? 1 : 0), h, 0, M[q][0]); txt(g, q, x0 + (k + 0.5) * sw, my + 0.5, `600 12px ${GT}`, M[q][1], 'center'); }); g.restore();
  };

  const FOOT = 'Simulador de Fútbol CLS', lpfCups = (g, W, H, P) => [[-0.02, 0.8], [1.02, 0.8]].forEach(p => trophy(g, W * p[0], H * p[1], Math.min(H * 0.5, 420), P.star[1]));
  /** src = { kind: 'tab' | 'st', key, blocks: [{ t, rows, Z, F, from }] }, o = { style, list, forma, leg, crests, club, bg, title }
      Para el video: src.all = filas con las que se miden las columnas, o.bare = sin fondo ni firma, o.k y o.cv = escala y lienzo, o.move = { from: puesto anterior de cada club por bloque, e: avance de 0 a 1 } */
  C.drawTable = function (src, o) {
    const st = o.style, S = TS[st], P = palette(st, customBg(o)), B = src.blocks, n = B.length, one = n === 1, pl = src.kind === 'st', key = src.key || 'pts', cols = o.list, defs = src.defs || COL[pl ? 'st' : 'tab'], pad = S.pad;
    const is = (...x) => x.includes(st), rh = pl && o.club ? Math.max(S.rh, 44) : S.rh, lab = k => (S.lb && S.lb[k]) || defs[k].l, colz = z => (S.pal && z.auto !== false && S.pal[z.color]) || z.color;
    const nm = r => { const s = pl ? r.n : r.nom || cn(r.id); return S.up ? s.toUpperCase() : s; }, cid = r => pl ? r.c : r.id, val = (k, r) => { const v = defs[k].v(r); return k === 'dif' && S.sign && v > 0 ? '+' + v : v; };
    /* medidas: cada columna nueva toma el ancho de su contenido */
    const all = src.all || B.flatMap(b => b.rows), cw = {}, iz = Math.min(28, rh - 8), step = n => Math.min(iz + 2, 480 / n) /* con muchos trofeos se enciman */; cols.forEach(k => { cw[k] = defs[k].ico ? 26 + Math.max(...all.map(r => { const n = defs[k].ico(r).length, v = val(k, r); return (n - 1) * step(n) + iz + (v ? 8 + meas(probe, v, S.kf) : 0); }), meas(probe, lab(k), S.hkf || S.hf)) : Math.max((!pl && S.cw[k]) || 0, defs[k].badge ? 58 : 0, meas(probe, lab(k), S.hkf || S.hf) + 14, defs[k].badge ? 0 : Math.max(0, ...all.map(r => meas(probe, val(k, r), k === key ? S.kf : S.vf))) + 14); });
    const nameW = r => Math.max(meas(probe, nm(r), S.nf, S.ls), pl && o.club ? meas(probe, cn(r.c), S.sf) : 0), uw = o.forma ? Math.max(84, o.forma * S.u + 18) : 0, colW = cols.reduce((t, k) => t + cw[k], 0), pw = Math.max(S.pw, 0);
    let nw = Math.min(400, Math.max(S.name, ...all.map(nameW)) + (o.crests ? S.cs + 22 : 14) + 14); nw += Math.max(0, (pl ? (one ? 440 : 360) : 0) - pw - nw - colW - uw); const tw = pw + nw + colW + uw;
    const legs = []; B.forEach(b => b.Z.forEach(z => { if (!legs.some(x => x.label === z.label)) legs.push(z); })); const leg = o.leg && legs.length > 0, secs = st === 'sofascore' && one && leg, SH = 34;
    /* tramos de zona seguidos: en Sofascore cada uno lleva su nombre encima */
    const lay = b => { const ys = [], runs = []; let y = 0; b.rows.forEach((r, i) => { const z = Tn.zoneAt(b.Z, i, r.id) || null, last = runs[runs.length - 1]; if (!last || last.z !== z) { runs.push({ z, y, i }); if (secs && z) y += SH; else if (secs && i) y += 10; } ys.push(y); y += rh; runs[runs.length - 1].e = y; }); return { ys, runs, h: y }; }, LY = B.map(lay);
    const titled = B.some(b => b.t), inT = one ? st === 'promiedos' : titled, bt = inT ? S.th : 0, nc = one ? 1 : n <= 6 ? 2 : n <= 9 ? 3 : 4, gap = is('sofascore') ? 26 : 18, bh = Math.max(...LY.map(l => l.h)) + S.hh + bt, nr = Math.ceil(n / nc), gw = nc * tw + (nc - 1) * gap, gh = nr * bh + (nr - 1) * gap;
    const side = st === 'champions' && one && !o.bare, fits = z => { const a = B[0].rows.filter((r, i) => Tn.zoneAt(B[0].Z, i, r.id) === z).length; return z.third || (a > 0 && (a * rh - 12) / meas(probe, z.label.toUpperCase(), `900 15px ${MS}`) > 0.45); }, under = side && leg && B[0].Z.some(z => !fits(z));
    const L = side ? 118 : 0, Rb = side && leg ? 56 : 0, head = st === 'lpf' ? 92 : side || (one && st === 'promiedos') ? 0 : st === 'elnine' ? 50 : st === 'sofascore' ? 52 : 62, legH = leg && !secs && (!side || under) ? (pad ? legs.length * S.lh + (one ? 0 : 10) : legs.length * S.lh + 16) : 0;
    const [mt, mr, mb, ml] = S.m, W = ml + pad + L + gw + Rb + pad + mr, H = mt + pad + head + gh + legH + pad + mb + 18;
    return canvas(W, H, g => {
      if (!o.bare) BG[st](g, W, H, P); const x0 = ml + pad + L, y0 = mt + pad + head, T = S.up || is('promiedos', 'elnine') ? o.title.toUpperCase() : o.title;
      if (pad) box(g, ml, mt, W - ml - mr, H - mt - mb - 18, st === 'promiedos' ? 10 : st === 'sofascore' ? 14 : 2, P.bg, st === 'elnine' ? P.ln : null);
      /* encabezado */
      if (st === 'elnine') head1(g, T, W / 2, mt + 32, 15, s => `900 ${s}px ${MS}`, P.custom ? P.tx : '#e4ece7', 'center', gw, 2);
      if (st === 'promiedos' && !one) head1(g, T, W / 2, mt + pad + 28, 25, s => `700 ${s}px ${RC}`, P.tx, 'center', gw);
      if (st === 'sofascore') { head1(g, T, x0 + 6, mt + pad + 19, 20, s => `700 ${s}px ${GT}`, P.tx, 'left', gw - 12); line(g, [[ml, y0 - 8], [W - mr, y0 - 8]], P.ln); }
      if (st === 'cll') { box(g, ml, mt + 8, 5, 34, 0, P.tx); head1(g, T, ml + 16, mt + 26, 25, s => `700 ${s}px ${RB}`, P.tx, 'left', gw - 20); }
      if (st === 'champions' && !side) head1(g, T, W / 2, mt + 28, 28, s => `900 ${s}px ${MS}`, P.tx, 'center', gw, 1);
      if (st === 'lpf') { if (!o.bare) lpfCups(g, W, H, P); box(g, ml, mt + 6, 62, 56, 9, P.tx); logo(g, o.logo, ml + 31, mt + 34, cache.get(o.logo) ? 50 : 44, P.custom ? P.bg : '#0b1a5e'); head1(g, T, ml + 78, mt + 35, 27, s => `900 ${s}px ${MS}`, P.ac, 'left', gw - 78); }
      if (side) {
        const gx = ml - 8; box(g, gx - 18, 0, L + 12, H, 0, grad(g, 0, 0, 0, H, [[0, P.band[0]], [1, P.band[1]]])); g.save(); g.beginPath(); g.rect(gx - 18, 0, L + 12, H); g.clip(); ['#ff2d8a', '#2ee6e0', '#3f6bff', '#ff2d8a', '#2ee6e0'].forEach((c, i) => { g.globalAlpha = 0.75; line(g, [[gx - 40 + i * 7, H + 10], [gx + L + 20, H - 190 + i * 34]], c, 5 - i * 0.6); }); g.restore();
        logo(g, o.logo, gx + L / 2 - 14, mt + 34, 52, P.tx); g.save(); g.translate(gx + L / 2 - 12, H / 2 + 20); g.rotate(-Math.PI / 2); const f0 = meas(g, T, `900 54px ${MS}`), fs = Math.min(54, 54 * (H - 190) / f0); txt(g, T, 0, 0, `900 ${fs}px ${MS}`, P.tx, 'center'); g.restore();
      }
      B.forEach((b, bi) => {
        const x = x0 + (bi % nc) * (tw + gap), y = y0 + Math.floor(bi / nc) * (bh + gap), { ys, runs, h: bodyH } = LY[bi], legIn = one && leg && pad && !secs ? legs.length * S.lh : 0; let yy = y;
        const cx = {}, edge = {}; let xx = x + pw + nw; cols.forEach(k => { edge[k] = xx; cx[k] = xx + cw[k] / 2; xx += cw[k]; });
        if (inT) {
          const bt0 = one ? o.title : b.t, ty = yy + S.th / 2 + 1; if (is('lpf', 'champions')) box(g, x, yy + 4, tw, S.th - 8, 4, P.custom ? P.rows[0] : 'rgba(255,255,255,.1)');
          if (st === 'promiedos') head1(g, bt0.toUpperCase(), x + 12, ty, 19, s => `700 ${s}px ${RC}`, P.tx, 'left', tw - 20); else if (st === 'sofascore') head1(g, bt0, x + 6, ty, 16, s => `600 ${s}px ${GT}`, P.tx, 'left', tw - 20); else head1(g, st === 'cll' ? bt0 : bt0.toUpperCase(), x + tw / 2, ty, is('lpf', 'champions') ? 17 : 15, s => `${is('lpf', 'champions') ? 900 : 700} ${s}px ${st === 'cll' ? RB : MS}`, P.tx, 'center', tw - 20); yy += S.th;
        }
        /* cabecera de columnas */
        const hy = yy + S.hh / 2; if (st === 'promiedos' && inT) line(g, [[x, yy], [x + tw, yy]], P.ln); if (st === 'elnine') { line(g, [[x, yy], [x + tw, yy]], P.ln); line(g, [[x, yy + S.hh], [x + tw, yy + S.hh]], P.ln); }
        if (st === 'sofascore' && !secs) line(g, [[x, yy + S.hh], [x + tw, yy + S.hh]], P.ln2);
        txt(g, st === 'lpf' ? 'POS' : st === 'champions' ? 'P' : '#', x + pw / 2, hy, S.hkf || S.hf, st === 'promiedos' ? P.tx : P.hd, 'center'); txt(g, S.lb[pl ? 'j' : 'n'], st === 'elnine' ? x + pw + nw / 2 : x + pw + (st === 'promiedos' ? 6 : 8), hy, S.hf, P.hd, st === 'elnine' ? 'center' : 'left');
        cols.forEach(k => txt(g, lab(k), cx[k], hy, k === key ? S.hkf || S.hf : S.hf, k === key && st === 'promiedos' ? P.tx : P.hd, 'center')); const ux = x + tw - uw; if (o.forma) txt(g, S.lb.u, ux + uw / 2, hy, S.hf, P.hd, 'center'); yy += S.hh;
        /* nombres de zona de Sofascore: corchete de color a la izquierda */
        if (st === 'sofascore') runs.forEach(r => { if (!r.z) { if (secs && r.i) line(g, [[x + 6, yy + r.y + 5], [x + tw - 6, yy + r.y + 5]], P.ln2); return; } const c = colz(r.z), top = yy + r.y + (secs ? SH / 2 : 5), bot = yy + r.e - 5, bx = x - pad + 1.5; line(g, secs ? [[bx + 8, top], [bx, top], [bx, bot], [bx + 8, bot]] : [[bx + (bi % nc ? 6 : 0), top], [bx + (bi % nc ? 6 : 0), bot]], c, 3); if (secs) txt(g, r.z.label, x + 8, top, `500 13px ${GT}`, P.hd, 'left', tw - 20); });
        b.rows.forEach((r, i) => {
          const ry = yy + ys[i], my = ry + rh / 2, z = Tn.zoneAt(b.Z, i, r.id), zc = z && colz(z), hot = st === 'lpf' && zc, on = hot ? (dark(zc) ? '#ffffff' : '#111111') : null, pos = (b.from || 0) + i + 1;
          if (is('promiedos', 'champions')) box(g, x, ry, tw, rh, 0, P.rows[i % 2]); else if (hot) box(g, x - 8, ry + 1, tw + 16, rh - 2, 0, zc); else if (st !== 'sofascore') line(g, [[x, ry + rh], [x + tw, ry + rh]], P.ln2);
          if (zc && is('promiedos', 'elnine')) box(g, x, ry, pw, rh, 0, zc); if (zc && st === 'promiedos') line(g, [[x, ry + rh], [x + pw, ry + rh]], 'rgba(0,0,0,.14)'); if (zc && st === 'cll') box(g, x + 9, my - 13, 28, 26, 5, zc); if (zc && st === 'champions' && !side) box(g, x, ry, 5, rh, 0, zc);
          txt(g, pos, x + pw / 2, my, S.pf, on || (zc && is('promiedos', 'elnine', 'cll') ? (st === 'cll' || P.custom ? (dark(zc) ? '#fff' : '#111') : '#fff') : P.num), 'center');
        });
        /* datos de cada club: en el video viajan de un puesto al otro; primero los quietos, después los que bajan y arriba de todo los que suben */
        const mv = o.move, was = (r, i) => mv && mv.e < 1 && mv.from[bi][r.id] != null ? mv.from[bi][r.id] : i, L = b.rows.map((r, i) => ({ r, i, f: was(r, i) })); if (mv) L.sort((p, q) => (p.f > p.i) - (q.f > q.i) || (p.f !== p.i) - (q.f !== q.i));
        L.forEach(({ r, i, f }) => {
          const at = f === i ? i : Math.round(f + (i - f) * mv.e), ry = yy + (f === i ? ys[i] : ys[f] + (ys[i] - ys[f]) * mv.e), my = ry + rh / 2, z = Tn.zoneAt(b.Z, at, r.id), zc = z && colz(z), hot = st === 'lpf' && zc, on = hot ? (dark(zc) ? '#ffffff' : '#111111') : null;
          if (f !== i) { const X = x + pw, w = tw - pw; box(g, X, ry, w, rh, 0, hot ? zc : P.bg); if (!hot && P.rows) box(g, X, ry, w, rh, 0, P.rows[at % 2]); g.globalAlpha = 1.6 * mv.e * (1 - mv.e); box(g, X, ry, w, rh, 0, i < f ? '#22c55e' : '#ef4444'); g.globalAlpha = 1; }
          let nx = x + pw + (st === 'champions' ? 6 : 8); if (o.crests) { crest(g, cid(r), nx + S.cs / 2, my, S.cs); nx += S.cs + (st === 'elnine' || st === 'sofascore' ? 9 : 7); } const mw = x + pw + nw - nx - 4, two = pl && o.club;
          txt(g, nm(r), nx, two ? my - 7 : my, S.nf, on || (st === 'lpf' ? P.mut : P.tx), 'left', mw, S.ls); if (two) txt(g, cn(r.c), nx, my + 11, S.sf, P.hd, 'left', mw);
          cols.forEach(k => { if (defs[k].ico) { const L = defs[k].ico(r), w = step(L.length); L.forEach((t, i) => tIcon(g, t, edge[k] + 13 + iz / 2 + i * w, my, iz)); txt(g, val(k, r), edge[k] + 13 + (L.length - 1) * w + iz + 8, my, S.kf, on || P.tx, 'left'); return; } if (defs[k].badge) { badge(g, defs[k].v(r), cx[k], my, st, P, pl ? SHIFT.player : SHIFT.team); return; } const main = k === key; let c = main ? P.tx : P.mut; if (k === 'dif' && st === 'elnine') c = r.dif > 0 ? (P.light ? '#2f7a1c' : '#7fc463') : r.dif < 0 ? (P.light ? '#c32020' : '#ff5a5a') : P.tx; txt(g, val(k, r), cx[k], my, main ? S.kf : S.vf, on || (st === 'lpf' ? P.mut : c), 'center'); });
          if (o.forma) formPills(g, (b.F[r.id] || []).slice(0, o.forma), o.forma, S.u, ux + (uw - (o.forma * S.u - 3)) / 2, my, st, P);
        });
        const ye = yy + bodyH;
        /* líneas verticales: puesto, nombre y los dos lados de la columna principal */
        if (is('promiedos', 'elnine')) { const V = new Set([x + pw, x + pw + nw]); if (cols.includes(key)) { V.add(edge[key]); V.add(edge[key] + cw[key]); } V.forEach(v => { if (v < x + tw - 1) line(g, [[v, y + bt], [v, ye]], st === 'elnine' && !P.custom ? '#3d6b55' : P.ln); }); }
        if (legIn) legs.forEach((z, i) => { const ly = ye + i * S.lh; line(g, [[x, ly], [x + tw, ly]], P.ln); if (st === 'promiedos') { g.beginPath(); g.arc(x + 15, ly + S.lh / 2, 6, 0, 7); g.fillStyle = colz(z); g.fill(); } else box(g, x + 12, ly + S.lh / 2 - 5, 11, 11, 1, colz(z)); txt(g, z.label, x + 30, ly + S.lh / 2, st === 'promiedos' ? `400 15px ${RB}` : `700 11px ${MS}`, st === 'promiedos' ? P.tx : P.hd, 'left', tw - 40); });
        if (st === 'promiedos') box(g, x, y, tw, bt + S.hh + bodyH + legIn, 8, null, P.ln);
        /* Champions: líneas de corte y banda de zonas a la derecha */
        if (side) { const nR = b.rows.length, cut = [...new Set(b.Z.filter(z => !z.third).flatMap(z => [z.from - 1, z.to]))].filter(v => v > 0 && v < nR).sort((p, q) => p - q); cut.forEach((c, i) => line(g, [[x, yy + c * rh], [x + tw, yy + c * rh]], i === cut.length - 1 && cut.length > 1 ? '#ff2d55' : '#2ee6e0', 2));
          if (Rb) [0].concat(cut).forEach((a, i) => { const e = cut[i] || nR, z = Tn.zoneAt(b.Z, a, b.rows[a].id), h = (e - a) * rh; box(g, x + tw + 8, yy + a * rh, Rb - 8, h, 0, z ? colz(z) : '#14151c'); g.save(); g.translate(x + tw + 8 + (Rb - 8) / 2, yy + a * rh + h / 2); g.rotate(Math.PI / 2); const t = (z ? z.label : 'Sin clasificación').toUpperCase(), mw = meas(g, t, `900 15px ${MS}`), fs = Math.min(15, 15 * (h - 12) / mw); if (fs > 6.75) txt(g, t, 0, 0, `900 ${fs}px ${MS}`, z && !dark(colz(z)) ? '#03045e' : '#fff', 'center'); g.restore(); }); }
      });
      if (legH && !(one && pad)) legs.forEach((z, i) => { const ly = y0 + gh + 16 + i * S.lh + S.lh / 2 - (pad ? 6 : 0); if (st === 'sofascore') box(g, x0 + 6, ly - 5, 10, 10, 5, colz(z)); else box(g, x0, ly - 9, 20, 18, st === 'cll' ? 4 : st === 'promiedos' ? 9 : 0, colz(z)); txt(g, S.up ? z.label.toUpperCase() : z.label, x0 + 30, ly, S.up ? `700 14px ${MS}` : st === 'sofascore' ? `500 13px ${GT}` : `400 15px ${RB}`, P.tx, 'left', gw - 40); });
      if (!o.bare) txt(g, FOOT, W - mr, H - 12, `400 11px ${RB}`, P.foot, 'right');
    }, o.k, o.cv);
  };

  /* ================= Llaves ================= */
  const short = n => /^Octavos/.test(n) ? ['8', 'VOS'] : /^Cuartos/.test(n) ? ['4', 'TOS'] : /^Semi/.test(n) ? ['SEMIS', ''] : /^16/.test(n) ? ['16', 'AVOS'] : /^32/.test(n) ? ['32', 'AVOS'] : [n.toUpperCase(), ''];
  const twoLegs = t => (t.la || []).length > 1;
  /** Qué resultados se ven de un club en su cruce: { legs: [ida, vuelta] | null, main: global o resultado único, pen } */
  const scoreOf = (t, isA, o) => {
    const s = isA ? t.sa : t.sb, pen = isA ? t.pa : t.pb, L = isA ? t.la : t.lb; if (!o.res || s == null) return null; const two = twoLegs(t), legs = two && o.legs ? L.map(v => v == null ? '-' : v) : null, main = !two || o.agg ? s : null;
    return legs || main != null ? { legs, main, pen } : null;
  };
  /** o = { style, since y until (primera y última ronda), res, legs, agg, blank, split: auto|one|two, names, bg, title, venue } */
  C.drawBracket = function (st, o) {
    const B = Tn.bracket(st), all = B.rounds.slice(B.first), last = all.length - 1, u = Math.min(o.until, last), f = C.clamp(o.since || 0, 0, u), end = o.blank ? all.length : u + 1, R = all.map((r, i) => i <= u ? r : { name: r.name, ties: r.ties.map(() => ({ a: null, b: null, w: null })) }).slice(f, end), fin = end === all.length, n0 = R[0].ties.length, P = palette(o.style, customBg(o));
    return (o.style === 'champions' || o.style === 'lpf') ? crestKeys(R, fin, n0, o, P) : boxKeys(R, fin, n0, o, P);
  };
  /** Fase previa de una llave (las rondas antes del cuadro perfecto), en cajas. null si no tiene */
  C.drawPre = function (st, o) {
    const B = Tn.bracket(st), L = B.rounds.slice(0, B.first); if (!L.length) return null; const P = palette(o.style, customBg(o));
    const cvs = L.map(r => boxKeys([r], false, r.ties.length, Object.assign({}, o, { title: `${o.title}${o.title ? ' · ' : ''}${r.name}` }), P)); return cvs.length > 1 ? stack(cvs, P.bg) : cvs[0];
  };
  /** Une varias imágenes una debajo de la otra; las más angostas van centradas sobre el color de fondo */
  const stack = (cvs, bg) => { const W = Math.max(...cvs.map(c => c.width)), cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = W; cv.height = cvs.reduce((t, c) => t + c.height, 0); g.fillStyle = bg; g.fillRect(0, 0, W, cv.height); let y = 0; cvs.forEach(c => { g.drawImage(c, Math.round((W - c.width) / 2), y); y += c.height; }); return cv; };
  C.stackCv = stack;
  /* Champions y Liga Argentina: solo escudos, mitad a la izquierda y mitad a la derecha */
  function crestKeys(R, fin, n0, o, P) {
    const lpf = o.style === 'lpf', ac = lpf ? P.ac : P.tx, hit = P.ac, cols = fin ? R.length - 1 : R.length, CS = 78, sh = o.names ? 112 : 96, cw = 150, slots = cols ? Math.max(2, n0) : 0, top = 150, mid = fin ? 420 : 170;
    const H = top + Math.max(340, (cols ? (slots * sh + (slots / 2 - 1) * 26) : 300)) + 90, W = 2 * 60 + 2 * cols * cw + mid, Y = [], soft = P.custom ? P.mut : 'rgba(255,255,255,.75)';
    const y0 = []; for (let s = 0; s < slots; s++) y0.push(top + sh / 2 + s * sh + (s >> 1) * 26); Y.push(y0); for (let c = 1; c <= cols; c++) { const p = Y[c - 1], q = []; for (let k = 0; k + 1 < p.length; k += 2) q.push((p[k] + p[k + 1]) / 2); Y.push(q); }
    const midY = cols ? (Y[cols - 1][0] + Y[cols - 1][Y[cols - 1].length - 1]) / 2 : H / 2;
    return canvas(W, H, g => {
      BG[o.style](g, W, H, P); if (fin) trophy(g, W / 2, midY + 40, Math.min(440, H * 0.62), P.custom ? mix(P.bg, P.light ? '#000000' : '#ffffff', 0.12) : lpf ? 'rgba(70,110,230,.16)' : o.style === 'champions' ? 'rgba(170,180,255,.2)' : 'rgba(255,255,255,.07)');
      /* resultado al lado del escudo: global grande y, debajo, ida · vuelta y penales */
      const score = (sc, x, y, won) => { const L = []; if (sc.main != null) L.push([sc.main, `${won ? 900 : 700} 23px ${MS}`, won ? hit : soft, 22]); if (sc.legs) L.push([sc.legs.join(' · '), sc.main != null ? `700 11.5px ${MS}` : `${won ? 900 : 700} 12.5px ${MS}`, sc.main == null && won ? hit : soft, sc.main != null ? 14 : 18]); if (sc.pen != null) L.push([`(${sc.pen})`, `700 12px ${MS}`, soft, 14]); let yy = y - L.reduce((t, l) => t + l[3], 0) / 2; L.forEach(l => { txt(g, l[0], x, yy + l[3] / 2, l[1], l[2], 'center'); yy += l[3]; }); };
      const one = (id, x, y, dir, sc, off, won) => { if (!id) return; g.globalAlpha = off ? 0.4 : 1; crest(g, id, x, y - (o.names ? 8 : 0), CS); g.globalAlpha = 1; if (o.names) txt(g, cn(id), x, y + CS / 2 + 6, `700 13px ${lpf ? BC : MS}`, off ? P.foot : P.tx, 'center', 104); if (sc) score(sc, x + dir * (sc.main == null ? 53.5 : 56), y, won); };
      for (let c = 0; c < cols; c++) { const ties = R[c].ties, half = ties.length / 2; [-1, 1].forEach(sd => {
        const dir = -sd, x = sd < 0 ? 60 + c * cw + CS / 2 : W - 60 - c * cw - CS / 2, L = sd < 0 ? ties.slice(0, half) : ties.slice(half), hd = short(R[c].name), hf = lpf ? `900 23px ${MS}` : `900 25px ${MS}`, w1 = meas(g, hd[0], hf), w2 = hd[1] ? meas(g, hd[1], `900 13px ${MS}`) : 0, hx = x - (w1 + w2) / 2; txt(g, hd[0], hx, 46, hf, ac); if (hd[1]) txt(g, hd[1], hx + w1 + 1, 39, `900 13px ${MS}`, ac);
        if (o.res && o.legs && L.some(twoLegs)) txt(g, o.agg ? 'GLOBAL · IDA · VUELTA' : 'IDA · VUELTA', x, 70, `700 9.5px ${MS}`, soft, 'center', cw - 8, 0.4);
        L.forEach((t, k) => { const a = Y[c][2 * k], b = Y[c][2 * k + 1], bx = x + dir * 80; one(t.a, x, a, dir, scoreOf(t, true, o), t.w && t.w !== t.a, t.w === t.a); one(t.b, x, b, dir, scoreOf(t, false, o), t.w && t.w !== t.b, t.w === t.b); line(g, [[bx - dir * 12, a], [bx, a], [bx, b], [bx - dir * 12, b]], ac, lpf ? 2.5 : 3.5); });
      }); }
      /* centro: título y final */
      const T = o.title.toUpperCase(), tf = s => lpf ? `italic 800 ${s}px ${BC}` : `900 ${s}px ${MS}`, mw = Math.max(260, mid - 30), fs = Math.min(lpf ? 62 : 38, (lpf ? 62 : 38) * mw / meas(g, T, tf(lpf ? 62 : 38))); if (!lpf) logo(g, o.logo, W / 2, 92, 62, P.tx); if (fs < 20 && T.includes(' ')) { const ws = T.split(' '), m = Math.ceil(ws.length / 2); [ws.slice(0, m).join(' '), ws.slice(m).join(' ')].forEach((s, i) => txt(g, s, W / 2, (lpf ? 92 : 148) + i * 30, tf(Math.min(28, 28 * mw / meas(g, s, tf(28)))), ac, 'center')); } else txt(g, T, W / 2, lpf ? 104 : 150, tf(fs), ac, 'center');
      if (fin) {
        const F = R[R.length - 1].ties[0], D = 98, c = P.custom ? rgb(P.light ? '#0e1417' : '#ffffff').join() : lpf ? '46,230,240' : o.style === 'champions' ? '190,205,255' : '255,255,255', k = lpf && !P.custom; let low = 0;
        [-1, 1].forEach(sd => { const x = W / 2 + sd * D, id = sd < 0 ? F.a : F.b, sc = scoreOf(F, sd < 0, o); box(g, x - 92, midY - 19, 184, 38, 0, grad(g, x - 92, 0, x + 92, 0, sd < 0 ? [[0, `rgba(${c},0)`], [0.35, `rgba(${c},${k ? 0.85 : 0.3})`], [1, `rgba(${c},${k ? 1 : 0.35})`]] : [[0, `rgba(${c},${k ? 1 : 0.35})`], [0.65, `rgba(${c},${k ? 0.85 : 0.3})`], [1, `rgba(${c},0)`]]));
          if (!id) return; g.globalAlpha = F.w && F.w !== id ? 0.5 : 1; crest(g, id, x, midY, 98); g.globalAlpha = 1; if (o.names) txt(g, cn(id), x, midY + 64, `700 16px ${MS}`, P.tx, 'center', 180); if (!sc) return; const won = F.w === id, sy = midY + (o.names ? 90 : 74), pen = sc.pen != null ? ` (${sc.pen})` : '';
          if (sc.main != null) txt(g, sc.main + pen, x, sy, `900 30px ${MS}`, won ? hit : P.tx, 'center'); if (sc.legs) { txt(g, sc.legs.join(' · ') + (sc.main == null ? pen : ''), x, sy + (sc.main != null ? 25 : 0), `700 ${sc.main != null ? 14 : 22}px ${MS}`, sc.main == null && won ? hit : soft, 'center'); if (sc.main != null) low = 20; } });
        const by = midY + low + (o.names ? 138 : 124); txt(g, o.finName || 'FINAL', W / 2, by, `900 ${o.finName ? 26 : 34}px ${MS}`, P.tx, 'center'); if (o.venue) txt(g, o.venue.toUpperCase(), W / 2, by + 32, `500 19px ${MS}`, P.tx, 'center', mid); if (F.w) txt(g, 'CAMPEÓN: ' + cn(F.w).toUpperCase(), W / 2, by + (o.venue ? 62 : 36), `900 17px ${MS}`, hit, 'center', mid);
      }
      txt(g, 'Simulador de Fútbol CLS', W - 16, H - 16, `500 12px ${MS}`, P.foot, 'right');
    });
  }
  /* Promiedos, Sofascore, ElNine y Cancha Llena: cajas con nombre y resultado */
  const BS = {
    promiedos: { bw: 200, bh: 44, gx: 30, top: 108, gap: 10, r: 5, cs: 16, f: () => `700 14px ${RB}`, lf: `400 13px ${RB}`, cf: `700 8.5px ${RB}` },
    sofascore: { bw: 200, bh: 52, gx: 44, top: 110, gap: 10, r: 8, cs: 18, f: () => `500 14px ${GT}`, lf: `400 13px ${GT}`, cf: `600 8.5px ${GT}` },
    elnine: { bw: 186, bh: 60, gx: 38, top: 112, gap: 12, r: 0, cs: 21, f: w => `${w ? 700 : 500} 13px ${MS}`, lf: `500 12px ${MS}`, cf: `700 8px ${MS}` },
    cll: { bw: 206, bh: 64, gx: 38, top: 118, gap: 12, r: 4, cs: 21, f: w => `${w ? 700 : 400} 15px ${RB}`, lf: `400 13px ${RB}`, cf: `700 8.5px ${RB}` },
    /* estas dos solo usan cajas en la doble eliminación */
    champions: { up: 1, bw: 204, bh: 60, gx: 38, top: 112, gap: 12, r: 3, cs: 22, f: w => `${w ? 800 : 500} 13px ${MS}`, lf: `500 12px ${MS}` },
    lpf: { up: 1, bw: 204, bh: 60, gx: 38, top: 112, gap: 12, r: 6, cs: 22, f: w => `${w ? 800 : 500} 13px ${MS}`, lf: `500 12px ${MS}` }
  };
  const LW = 22, mainT = sc => sc.main == null ? (sc.pen != null ? `(${sc.pen})` : '') : sc.main + (sc.pen != null ? ` (${sc.pen})` : '');
  /** Caja de un cruce con sus dos clubes. mainW = ancho de la columna del resultado */
  const tieBox = (g, t, x, y, { o, S, P, bw, mainW }) => {
    const st = o.style, bh = S.bh, hh = bh / 2; box(g, x, y, bw, bh, S.r, P.card, P.cardLn && st !== 'promiedos' ? P.cardLn : null);
    [t.a, t.b].forEach((id, j) => { const yy = y + j * hh, my = yy + hh / 2 + (st === 'sofascore' ? (j ? -1.5 : 1.5) : 0), w = id && t.w === id, off = t.w && !w; if (!id) { txt(g, 'A confirmar', x + bw / 2, my, st === 'elnine' || S.up ? `500 13px ${MS}` : `400 13px ${st === 'sofascore' ? GT : RB}`, P.custom || st === 'sofascore' ? P.off : 'rgba(255,255,255,.55)', 'center'); return; }
      if (w && st === 'promiedos') { g.save(); g.beginPath(); g.roundRect(x, y, bw, bh, S.r); g.clip(); box(g, x, yy, bw, hh, 0, P.win); g.restore(); } if (w && (st === 'cll' || S.up)) box(g, x, yy + 5, 3, hh - 10, 0, S.up ? P.ac : P.tx);
      const c = st === 'promiedos' ? (w ? P.ac : P.off) : off ? P.off : P.tx, f = S.f(w), sc = scoreOf(t, j === 0, o), rx = x + bw - 8; let sw = 4;
      if (st === 'sofascore' && off) g.globalAlpha = 0.6; crest(g, id, x + 9 + S.cs / 2, my, S.cs); g.globalAlpha = 1;
      if (sc) { const mt = mainT(sc); if (mt) txt(g, mt, rx, my, f, c, 'right'); sw = meas(g, mt, f) + 12; if (sc.legs) { const l0 = rx - mainW - (mainW ? 8 : 0); sc.legs.forEach((v, q) => txt(g, v, l0 - (1.5 - q) * LW, my, S.lf, c, 'center')); sw = mainW + 2 * LW + 14; } }
      txt(g, cn(id), x + 15 + S.cs, my, f, c, 'left', bw - S.cs - 23 - sw); });
    if (P.split && st !== 'promiedos' && st !== 'sofascore') line(g, [[x, y + hh], [x + bw, y + hh]], P.split);
  };
  function boxKeys(R, fin, n0, o, P) {
    const st = o.style, S = BS[st], legsOn = o.res && o.legs && R.some(r => r.ties.some(t => twoLegs(t) && t.sa != null)), bw = S.bw + (legsOn ? 2 * LW + 12 : 0), bh = S.bh, N = R.length, two = n0 >= 2 && (o.split === 'two' || (o.split !== 'one' && n0 >= 8)), m = 24, cw = bw + S.gx, pos = [], gapv = S.gap;
    let ncol, H;
    if (!two && st === 'promiedos' && fin) { const L = C.pmLayout(R, bh); R.forEach((r, i) => pos.push(r.ties.map((_, k) => ({ x: m + i * cw + S.gx / 2, y: S.top + L.y[i][k], d: 1 })))); ncol = N; H = S.top + L.h; }
    else { const sideN = two ? n0 / 2 : n0, Y = [Array.from({ length: sideN }, (_, k) => k * (bh + gapv) + (k >> 1) * gapv)]; for (let i = 1; i < N; i++) { const p = Y[i - 1], q = []; for (let k = 0; k < p.length; k += 2) q.push(p[k + 1] == null ? p[k] : (p[k] + p[k + 1]) / 2); Y.push(q); }
      ncol = two ? (fin ? 2 * (N - 1) + 1 : 2 * N) : N; R.forEach((r, i) => { const h = r.ties.length / 2, F = fin && i === N - 1; pos.push(r.ties.map((_, k) => { const right = two && !F && k >= h, c = right ? ncol - 1 - i : i; return { x: m + c * cw + S.gx / 2, y: S.top + (Y[i][right ? k - h : k] || 0), d: right ? -1 : 1, F: two && F }; })); }); H = S.top + sideN * (bh + gapv) + ((sideN - 1) >> 1) * gapv; }
    const champ = fin && R[N - 1].ties[0].w, W = 2 * m + ncol * cw; H = Math.max(H, 300) + 44; const rd = c => two ? (c < ncol / 2 ? c : ncol - 1 - c) : c, nmc = c => R[rd(c)].name, T = o.title;
    /* la columna del global mide lo mismo en todas las cajas, así ida y vuelta quedan alineadas */
    const allSc = R.flatMap(r => r.ties.flatMap(t => [scoreOf(t, true, o), scoreOf(t, false, o)])).filter(Boolean), mainW = Math.max(legsOn && o.agg ? 25 : 0, ...allSc.map(s => meas(probe, mainT(s), S.f(true))));
    return canvas(W, H, g => {
      BG[st](g, W, H, P); const colX = c => m + c * cw + cw / 2;
      if (st === 'promiedos') { box(g, 10, 10, W - 20, H - 36, 10, P.bg); head1(g, T.toUpperCase(), W / 2, 38, 25, s => `700 ${s}px ${RC}`, P.tx, 'center', W - 60); for (let c = 0; c < ncol; c++) { box(g, m + c * cw, 60, cw, H - 100, 0, P.cols[rd(c)] || P.cols[P.cols.length - 1]); txt(g, nmc(c).toUpperCase(), colX(c), 82, `700 17px ${RC}`, P.round, 'center', cw - 10); } }
      else if (st === 'sofascore') { box(g, 10, 10, W - 20, H - 38, 14, P.bg); head1(g, T, m + 4, 37, 20, s => `700 ${s}px ${GT}`, P.tx, 'left', W - 60); line(g, [[10, 62], [W - 10, 62]], P.ln); for (let c = 0; c < ncol; c++) { if (rd(c) === 0) box(g, m + c * cw + S.gx / 2 - 7, 70, bw + 14, H - 110, 10, P.cols[0]); txt(g, nmc(c), colX(c), 86, `600 12px ${GT}`, P.round, 'center', cw - 10); } }
      else if (st === 'elnine') { box(g, 0, 0, W, H, 0, P.bg); head1(g, T.toUpperCase(), W / 2, 32, 19, s => `900 ${s}px ${MS}`, P.tx, 'center', W - 40, 2); for (let c = 0; c < ncol; c++) txt(g, nmc(c).toUpperCase(), colX(c), 74, `900 11px ${MS}`, P.round, 'center', cw - 6, 1.2); line(g, [[0, 92], [W, 92]], P.cardLn); }
      else { box(g, m, 22, 5, 32, 0, P.tx); head1(g, T, m + 16, 39, 25, s => `700 ${s}px ${RB}`, P.tx, 'left', W - 80); for (let c = 0; c < ncol; c++) txt(g, nmc(c), colX(c), 88, `700 14px ${RB}`, P.round, 'center', cw - 10); line(g, [[m, 102], [W - m, 102]], P.ln); }
      const pair = !two && st === 'promiedos' && fin;
      for (let i = 0; i < N - 1; i++) R[i].ties.forEach((_, k) => { const p = pos[i][k], q = pos[i + 1][k >> 1]; if (!q) return; const ce = z => z.y + bh / 2;
        if (pair) { if (k % 2) return; const c1 = pos[i][k + 1] ? (p.y + pos[i][k + 1].y + bh) / 2 : ce(p), qq = pos[i + 1], pk = (k >> 1) & ~1, c2 = qq[pk + 1] ? (qq[pk].y + qq[pk + 1].y + bh) / 2 : ce(q), x = p.x + bw; line(g, [[x, c1], [x + S.gx / 2, c1], [x + S.gx / 2, c2], [x + S.gx, c2]], P.link, 1.5); return; }
        const x = p.d > 0 ? p.x + bw : p.x, e = p.d > 0 ? q.x : q.x + bw, h = x + p.d * S.gx / 2; line(g, [[x, ce(p)], [h, ce(p)], [h, ce(q)], [e, ce(q)]], P.link, 1.5); });
      R.forEach((r, i) => {
        /* rótulos IDA / VTA / GLOB. sobre la primera caja de cada columna con doble partido */
        if (legsOn) new Set(pos[i].map(p => p.x)).forEach(x => { const ks = pos[i].map((p, k) => k).filter(k => pos[i][k].x === x), k0 = ks.reduce((a, k) => pos[i][k].y < pos[i][a].y ? k : a); if (!ks.some(k => twoLegs(r.ties[k]) && r.ties[k].sa != null)) return; const y = pos[i][k0].y - 7, rx = x + bw - 8, l0 = rx - mainW - (mainW ? 8 : 0); txt(g, 'IDA', l0 - 1.5 * LW, y, S.cf, P.round, 'center'); txt(g, 'VTA', l0 - 0.5 * LW, y, S.cf, P.round, 'center'); if (o.agg) txt(g, 'GLOB', rx, y, S.cf, P.round, 'right'); });
        r.ties.forEach((t, k) => tieBox(g, t, pos[i][k].x, pos[i][k].y, { o, S, P, bw, mainW }));
      });
      if (champ) { const p = pos[N - 1][0], cx = p.x + bw / 2, yy = p.y + bh + 46; if (yy + 60 < H - 30) { crest(g, champ, cx, yy, 58); txt(g, 'CAMPEÓN', cx, yy + 44, st === 'elnine' ? `900 12px ${MS}` : st === 'sofascore' ? `600 12px ${GT}` : `700 14px ${st === 'cll' ? RB : RC}`, st === 'promiedos' ? P.ac : P.tx, 'center'); } }
      txt(g, 'Simulador de Fútbol CLS', W - 16, H - 13, `400 11px ${RB}`, P.foot, 'right');
    });
  }

  /* ================= Piezas de los afiches: doble eliminación y ascensos ================= */
  const TF = { promiedos: s => `700 ${s}px ${RC}`, sofascore: s => `700 ${s}px ${GT}`, elnine: s => `900 ${s}px ${MS}`, champions: s => `900 ${s}px ${MS}`, lpf: s => `italic 800 ${s * 1.15}px ${BC}`, cll: s => `700 ${s}px ${RB}` };
  const CAPS = { promiedos: 1, elnine: 1, champions: 1, lpf: 1 }, UPC = '#22a35a', DNC = '#d93a45', cased = (st, s) => CAPS[st] ? String(s).toUpperCase() : String(s);
  /** Recuadro de sección: más claro que el fondo en los estilos planos, velado en los que tienen dibujo */
  const panelOf = (st, P) => P.custom ? P.rows[1] : st === 'champions' ? 'rgba(2,3,60,.42)' : st === 'lpf' ? 'rgba(4,8,36,.5)' : st === 'cll' ? '#0a0a0a' : P.bg;
  /** Fondo, logo y título. Devuelve dónde empieza el contenido */
  const poster = (g, W, H, o, P, sub) => {
    const st = o.style, im = cache.get(o.logo), x = 36 + (im ? 66 : 0), f = TF[st]; BG[st](g, W, H, P); if (im) logo(g, o.logo, 62, 56, 52, P.tx);
    head1(g, cased(st, o.title), x, sub ? 44 : 56, 30, f, st === 'lpf' ? P.ac : P.tx, 'left', W - x - 36); if (sub) txt(g, sub, x, 76, `500 15px ${st === 'sofascore' ? GT : CAPS[st] && st !== 'promiedos' ? MS : RB}`, P.hd, 'left', W - x - 36);
    txt(g, 'Simulador de Fútbol CLS', W - 24, H - 16, `400 12px ${RB}`, P.foot, 'right');
  };
  /** Insignia con la flecha de ascenso (verde) o descenso (roja) */
  const arrow = (g, up, cx, cy, s) => { const r = s / 2, h = s * 0.24, d = up ? 1 : -1; box(g, cx - r, cy - r, s, s, s * 0.28, up ? UPC : DNC); g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.lineWidth = s * 0.12; g.beginPath(); g.moveTo(cx, cy + h * d); g.lineTo(cx, cy - h * d); g.moveTo(cx - h, cy); g.lineTo(cx, cy - h * d); g.lineTo(cx + h, cy); g.stroke(); g.restore(); };
  /** Logo de una división; si no tiene, un recuadro con sus iniciales */
  const divLogo = (g, d, cx, cy, s, st, P) => { if (cache.get(d.logo)) return logo(g, d.logo, cx, cy, s, P.tx); g.save(); g.globalAlpha = 0.14; box(g, cx - s / 2, cy - s / 2, s, s, s * 0.24, P.tx); g.restore(); txt(g, C.initials(d.name), cx, cy, TF[st](s * 0.42), P.tx, 'center'); };

  /** Doble eliminación: rueda de ganadores arriba, rueda de perdedores abajo y las dos unidas en la final. o.part = 'all' | 'W' | 'L' | 'F' */
  C.drawDE = function (stg, o) {
    const B = Tn.deBracket(stg), st = o.style, P = palette(st, customBg(o)), part = o.part || 'all', F = B.F;
    if (part === 'F') return crestKeys([{ name: 'Final', ties: [F] }], true, 1, Object.assign({}, o, { finName: 'FINAL ABSOLUTA' }), P);
    const S = BS[st], all = part === 'all', { bw, bh, gx, gap } = S, cw = bw + gx, m = 30, pad = 18, top = 112, HD = 78, cy = y => y + bh / 2, secs = [['W', 'Rueda de ganadores', UPC], ['L', 'Rueda de perdedores', DNC]].filter(x => all || x[0] === part), boxes = [], links = []; let y = top, ncol = 0;
    const L = secs.map(([k, name, col]) => {
      /* con clubes libres, la primera ronda de perdedores puede quedar entera sin cruces */
      const R = all ? B[k] : B[k].slice(B[k].findIndex(r => r.ties.some(t => !t.dead))), at = i => all && k === 'W' && i ? 2 * i - 1 : i, Y = []; R.forEach((r, i) => Y.push(r.ties.map((_, j) => { if (!i) return j * (bh + gap) + (j >> 1) * gap; const p = Y[i - 1]; return p.length === r.ties.length ? p[j] : (p[2 * j] + p[2 * j + 1]) / 2; })));
      const y0 = y + HD, h = Y[0][Y[0].length - 1] + bh, X = i => m + pad + at(i) * cw; ncol = Math.max(ncol, at(R.length - 1) + 1);
      R.forEach((r, i) => r.ties.forEach((t, j) => { const b = { t, x: X(i), y: y0 + Y[i][j] }; if (!t.dead) boxes.push(b); if (!i) return; const p = R[i - 1].ties, from = p.length === r.ties.length ? [j] : [2 * j, 2 * j + 1]; if (!t.dead) from.forEach(q => { if (!p[q].dead) links.push([X(i - 1) + bw, cy(y0 + Y[i - 1][q]), b.x, cy(b.y)]); }); }));
      const sec = { name, col, y, h: HD + h + pad, X, R, end: [X(R.length - 1) + bw, cy(y0 + Y[R.length - 1][0])] }; y += sec.h + 22; return sec;
    });
    const fx = m + pad + ncol * cw + 8, CW = 190, W = all ? fx + bw + 44 + CW + m : 2 * m + 2 * pad + ncol * cw - gx, H = y + 18, fy = all ? (L[0].end[1] + L[1].end[1]) / 2 - bh / 2 : 0; if (all) boxes.push({ t: F, x: fx, y: fy });
    const mainW = Math.max(0, ...boxes.flatMap(b => [true, false].map(a => scoreOf(b.t, a, o))).filter(Boolean).map(sc => meas(probe, mainT(sc), S.f(true)))), q = { o, S, P, bw, mainW };
    return canvas(Math.max(W, 560), H, g => {
      poster(g, Math.max(W, 560), H, o, P, all ? 'Doble eliminación' : L[0].name);
      L.forEach(s => {
        box(g, m, s.y, m + pad * 2 + ncol * cw - gx - m, s.h, 12, panelOf(st, P), P.ln2); box(g, m + pad, s.y + 18, 5, 18, 2, s.col); txt(g, cased(st, s.name), m + pad + 15, s.y + 27, TF[st](17), P.tx);
        s.R.forEach((r, i) => r.ties.every(t => t.dead) || txt(g, cased(st, r.name), s.X(i) + bw / 2, s.y + 58, `${st === 'sofascore' ? 600 : 700} 12px ${st === 'sofascore' ? GT : st === 'promiedos' || st === 'cll' ? RB : MS}`, P.round, 'center', bw + gx - 8));
      });
      links.forEach(([x0, y0, x1, y1]) => { const h = x1 - gx / 2; line(g, [[x0, y0], [h, y0], [h, y1], [x1, y1]], P.link, 1.5); });
      if (all) { L.forEach(({ end: [x, yy] }) => line(g, [[x, yy], [fx + bw / 2, yy], [fx + bw / 2, yy < fy ? fy : fy + bh]], P.ac, 2.5)); ['Final', 'absoluta'].forEach((x, i) => txt(g, cased(st, x), fx + bw / 2 + 14, fy - 38 + i * 19, TF[st](16), P.ac)); const cx = fx + bw + 44 + CW / 2, c = cy(fy); line(g, [[fx + bw, c], [fx + bw + 44, c]], P.ac, 2.5); box(g, cx - CW / 2, c - 92, CW, 184, 12, panelOf(st, P), P.ac, 1.5); if (F.w) { crest(g, F.w, cx, c - 26, 92); head1(g, cn(F.w), cx, c + 44, 18, TF[st], P.tx, 'center', CW - 20); } else logo(g, o.logo, cx, c - 14, 84, P.off); txt(g, 'CAMPEÓN', cx, c + 70, `700 12px ${MS}`, P.ac, 'center', 0, 1.5); }
      boxes.forEach(b => tieBox(g, b.t, b.x, b.y, q));
    });
  };

  /** Afiche de ascensos o descensos de una división. m = { up, from, to: { name, logo }, ids, sub } */
  C.drawMoves = function (m, o) {
    const st = o.style, P = palette(st, customBg(o)), n = m.ids.length, nc = n > 6 ? 2 : 1, rh = 88, gap = 10, cw = nc > 1 ? 540 : 700, W = 72 + nc * cw + (nc - 1) * 16, rows = Math.ceil(n / nc), y0 = 222, H = y0 + rows * (rh + gap) + 40, tone = m.up ? UPC : DNC, card = P.custom ? P.rows[0] : P.rows ? P.rows[0] : P.card, f = TF[st];
    return canvas(W, H, g => {
      poster(g, W, H, o, P, m.sub);
      /* recorrido: de qué división a qué división */
      const by = 112, bh = 84, mid = W / 2; box(g, 36, by, W - 72, bh, 12, panelOf(st, P), P.ln2); box(g, 36, by + 14, 5, bh - 28, 2, tone); arrow(g, m.up, mid, by + bh / 2, 46);
      [[m.from, 66, 'left', 'Desde'], [m.to, mid + 46, 'left', 'Hacia']].forEach(([d, x, a, l]) => { divLogo(g, d, x + 24, by + bh / 2, 48, st, P); txt(g, l, x + 60, by + 28, `500 12.5px ${st === 'sofascore' ? GT : RB}`, P.hd, a); head1(g, cased(st, d.name), x + 60, by + 51, 20, f, P.tx, a, mid - x % mid - 112); });
      m.ids.forEach((id, i) => { const x = 36 + (nc > 1 ? Math.floor(i / rows) : 0) * (cw + 16), y = y0 + (i % rows) * (rh + gap), my = y + rh / 2, rx = x + cw; box(g, x, y, cw, rh, 12, card, P.cardLn || null); crest(g, id, x + 52, my, 58); head1(g, cased(st, cn(id)), x + 98, my, 25, f, P.tx, 'left', cw - 98 - 168);
        divLogo(g, m.from, rx - 128, my, 34, st, P); arrow(g, m.up, rx - 80, my, 30); divLogo(g, m.to, rx - 32, my, 34, st, P); });
    });
  };

  /* ================= Resultados de una fecha =================
     D = { title, sub, secs: [{ t, games: [{ h, a, r: [goles, goles] | null, w: ganador, note }] }] }. Promiedos, ElNine, Champions, Liga Argentina y Cancha Llena: un club a cada lado del
     marcador; Sofascore: un club debajo del otro. o = lo mismo que las tablas, más o.w = ancho fijo */
  const RS = { promiedos: { f: RC, rh: 40, gap: 0, sf: `700 18px ${RB}` }, sofascore: { f: GT, rh: 62, gap: 0, sf: `600 16px ${GT}` }, elnine: { f: MS, rh: 46, gap: 8, r: 6, sf: `900 17px ${MS}` }, champions: { f: MS, rh: 46, gap: 6, r: 4, sf: `900 19px ${MS}` }, lpf: { f: MS, rh: 48, gap: 6, r: 6, sf: `900 20px ${MS}` }, cll: { f: RB, rh: 46, gap: 0, sf: `700 21px ${RB}` } };
  C.drawRound = function (D, o) {
    const st = o.style, S = TS[st], R = RS[st], P = palette(st, customBg(o)), stack = st === 'sofascore', cards = R.gap > 0, up = S.up || st === 'elnine' || st === 'promiedos', cs = o.crests ? S.cs + 4 : 0, SW = 78, NH = 20, ST = 32, nm = id => S.up ? cn(id).toUpperCase() : cn(id), cased1 = v => up ? v.toUpperCase() : v;
    const names = D.secs.flatMap(x => x.games).flatMap(m => [m.h, m.a]).map(id => meas(probe, nm(id), S.nf, S.ls)), nw = Math.max(90, ...names) + cs + 30, [mt, mr, mb, ml] = S.m, pad = S.pad, out = ml + mr + 2 * pad;
    const inner = o.w ? o.w - out : stack ? C.clamp(nw + 130, 400, 620) : C.clamp(2 * nw + SW, 460, 900), W = inner + out, hd = (D.title ? 38 : 0) + 38, gh = m => R.rh + (m.note ? NH : 0), H = mt + pad + hd + D.secs.reduce((t, x) => t + (x.t ? ST : 0) + x.games.reduce((u, m) => u + gh(m) + R.gap, 0), 0) + pad + mb + 18;
    return canvas(W, H, g => {
      const x = ml + pad, xr = x + inner, mid = x + inner / 2; let y = mt + pad; if (!o.bare) { BG[st](g, W, H, P); if (st === 'lpf') lpfCups(g, W, H, P); }
      if (pad) box(g, ml, mt, W - ml - mr, H - mt - mb - 18, st === 'promiedos' ? 10 : stack ? 14 : 2, P.bg, st === 'elnine' || st === 'promiedos' ? P.ln : null);
      const left = stack || st === 'cll', hx = left ? x + 6 : mid, ha = left ? 'left' : 'center', hw = st === 'champions' || st === 'lpf' ? 900 : 700;
      if (D.title) { head1(g, cased1(D.title), hx, y + 19, 23, z => `${hw} ${z}px ${R.f}`, P.tx, ha, inner - 12); y += 38; }
      head1(g, cased1(D.sub), hx, y + 17, D.title ? 16 : 21, z => `${hw} ${z}px ${R.f}`, P.custom || !D.title ? P.tx : st === 'lpf' || st === 'champions' ? P.ac : P.hd, ha, inner - 12); y += 38; if (!cards) line(g, [[x, y - 3], [xr, y - 3]], P.ln);
      D.secs.forEach(sec => {
        if (sec.t) { txt(g, cased1(sec.t), hx, y + ST / 2, `700 14px ${R.f}`, P.round, ha, inner - 12); y += ST; }
        sec.games.forEach((m, i) => {
          const h = gh(m), my = y + R.rh / 2, tx = id => m.w && m.w !== id ? P.off : P.tx, num = v => m.r ? m.r[v] : '–';
          if (cards) box(g, x, y, inner, h, R.r, P.card, P.cardLn); else if (st === 'promiedos') box(g, x, y, inner, h, 0, P.rows[i % 2]); else line(g, [[x, y + h], [xr, y + h]], P.ln2);
          if (stack) {
            txt(g, m.r ? 'FT' : 'vs', x + 24, my, `500 13px ${GT}`, P.hd, 'center'); line(g, [[x + 50, y + 10], [x + 50, y + R.rh - 10]], P.ln);
            [m.h, m.a].forEach((id, k) => { const ly = my + (k ? 13 : -13); if (cs) crest(g, id, x + 64 + cs / 2, ly, S.cs); txt(g, nm(id), x + 64 + (cs ? cs + 8 : 0), ly, S.nf, tx(id), 'left', inner - 110 - cs); txt(g, num(k), xr - 20, ly, R.sf, tx(id), 'center'); });
          } else {
            [m.h, m.a].forEach((id, k) => { const d = k ? 1 : -1, e = mid + d * (SW / 2 + 8); if (cs) crest(g, id, e + d * cs / 2, my, cs); txt(g, nm(id), e + d * (cs ? cs + 8 : 0), my, S.nf, tx(id), k ? 'left' : 'right', (inner - SW) / 2 - cs - 26, S.ls); });
            if (!m.r) txt(g, 'vs', mid, my, S.vf, P.hd, 'center');
            else if (st === 'promiedos' || st === 'elnine') [0, 1].forEach(k => { const e = mid + (k ? 2 : -34); box(g, e, my - 14, 32, 28, 3, P.custom ? P.win : st === 'elnine' ? P.bg : P.card, st === 'elnine' ? P.cardLn : null); txt(g, m.r[k], e + 16, my, R.sf, P.tx, 'center'); });
            else { if (st === 'lpf') box(g, mid - 35, my - 15, 70, 30, 5, P.ac); if (st === 'champions') box(g, mid - 35, my - 15, 70, 30, 3, P.band[1]); txt(g, `${m.r[0]} - ${m.r[1]}`, mid, my, R.sf, st === 'lpf' ? (toHex(P.ac) && dark(P.ac) ? '#ffffff' : '#0a1248') : st === 'champions' ? P.num : P.tx, 'center'); }
          }
          if (m.note) txt(g, m.note, stack ? x + 64 : mid, y + R.rh + NH / 2 - 4, `500 12px ${GT}`, P.hd, stack ? 'left' : 'center', inner - 80);
          y += h + R.gap;
        });
      });
      if (!o.bare) txt(g, FOOT, W - mr, H - 12, `400 11px ${RB}`, P.foot, 'right');
    }, o.k, o.cv);
  };
  const played = st => i => Tn.roundMatches(st, i).some(M => M && M.r), roundName = (st, i) => (st.type === 'de' ? Tn.deRounds(st) : st.rounds)[i].name;
  /** Partidos de una fecha listos para dibujar. gi (opcional) = solo ese grupo */
  const roundSecs = (st, i, gi) => C.web.blocks(st, i).map(([t, L]) => ({ t, games: L.filter(M => gi == null || M.g === gi).map(M => {
    const r = M.r, p = r && r.pens, tie = M.leg === 2 && st.rounds[i].ties.find(x => x.id === M.tie), G = tie && r && Tn.tieScore(st, tie), pens = p ? `Penales ${p[0]} - ${p[1]}` : '';
    return { h: M.h, a: M.a, r: r && [r.hg, r.ag], w: !r ? null : G ? tie.w : r.hg !== r.ag ? (r.hg > r.ag ? M.h : M.a) : p ? (p[0] > p[1] ? M.h : M.a) : null, note: G ? [`Global ${M.h === G.a ? `${G.sa} - ${G.sb}` : `${G.sb} - ${G.sa}`}`, pens].filter(Boolean).join(' · ') : pens };
  }) })).filter(x => x.games.length).map((x, _, all) => gi != null && all.length === 1 ? { games: x.games } : x);
  /** Todas las fechas con partidos definidos, de todas las fases */
  const roundsOf = T => T.stages.flatMap((st, si) => Array.from({ length: Tn.nRounds(st) }, (_, i) => ({ id: si + ':' + i, st, i })).filter(x => Tn.roundMatches(st, x.i).some(Boolean)).map(x => Object.assign(x, { name: (T.stages.length > 1 ? st.name + ' · ' : '') + roundName(st, x.i) })));

  /* ================= Video de la tabla fecha a fecha ================= */
  const FPS = 30, MOVE = 27, VW = 1920, VH = 1080; // MOVE = cuadros que dura el cambio de una fecha a la otra
  /** Fechas jugadas de una tabla (id de sources), cada una con la tabla tal como quedó y sus resultados */
  const history = (T, id) => {
    const [si, gi] = id.split(':'), g = gi ? +gi : null, L = id === 'an' ? T.stages.filter(s => s.tag === 'ap' || s.tag === 'cl') : [T.stages[si]], seen = new Map(L.map(st => [st, {}]));
    return L.flatMap(st => Array.from({ length: Tn.nRounds(st) }, (_, i) => i).filter(played(st)).map(i => {
      Tn.roundMatches(st, i).forEach(M => { seen.get(st)[M.id] = M; }); const past = Object.assign({}, T, { stages: T.stages.map(s => seen.has(s) ? Object.assign({}, s, { M: Object.assign({}, seen.get(s)) }) : s) });
      return { name: (L.length > 1 ? st.name + ' · ' : '') + roundName(st, i), secs: roundSecs(st, i, g), src: sources(past).find(s => s.id === id) };
    })).filter(x => x.secs.length);
  };
  /** Prepara el video: { frames, draw(cuadro) } sobre el lienzo cv. secs = cuántos segundos queda quieta cada fecha */
  const movie = (R, o, secs, cv) => {
    cv.width = VW; cv.height = VH; const g = cv.getContext('2d'), P = palette(o.style, customBg(o)), all = R.flatMap(x => x.src.blocks.flatMap(b => b.rows)), hold = Math.round(secs * FPS), last = Math.max(hold, 3 * FPS), step = hold + MOVE, bo = Object.assign({}, o, { bare: true });
    const tab = (i, x) => C.drawTable(Object.assign({}, R[i].src, { all }), Object.assign({}, bo, x)), res = (i, x) => C.drawRound({ sub: R[i].name, secs: R[i].secs }, Object.assign({}, bo, x));
    /* medidas: la tabla ocupa todo el alto que puede y los resultados crecen en el lugar que queda, con el mismo aire a los lados y en el medio */
    const t0 = tab(0, { k: 0.1 }), P0 = R.map((_, i) => res(i, { k: 0.1 })), tw = t0.lw, th = t0.lh, pw = Math.max(...P0.map(c => c.lw)), ph = Math.max(...P0.map(c => c.lh)), k = Math.min(2, VH / th, VW / (tw + pw)), kr = Math.min(k * 1.6, VH / ph, (VW - tw * k) / pw), air = (VW - tw * k - pw * kr) / 3, px = air, tx = air * 2 + pw * kr, ty = (VH - th * k) / 2, top = (VH - ph * kr) / 2;
    const bg = canvas(VW, VH, c => { BG[o.style](c, VW, VH, P); if (o.style === 'lpf') lpfCups(c, VW, VH, P); txt(c, FOOT, VW - 28, VH - 20, `400 16px ${RB}`, P.foot, 'right'); }, 1), tcv = document.createElement('canvas'), pan = new Map(); let now = '';
    const panel = i => { if (!pan.has(i)) { if (pan.size > 1) pan.delete(pan.keys().next().value); pan.set(i, res(i, { k: kr, w: pw })); } return pan.get(i); }, ease = x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(2 - 2 * x, 3) / 2;
    const order = R.map(x => x.src.blocks.map(b => Object.fromEntries(b.rows.map((r, i) => [r.id, i]))));
    return { frames: hold + (R.length - 2) * step + MOVE + last, draw(f) {
      const i = f < hold ? 0 : Math.min(R.length - 1, 1 + Math.floor((f - hold) / step)), q = i ? Math.min(1, (f - hold - (i - 1) * step + 1) / MOVE) : 1, key = i + '|' + q; if (key === now) return; now = key;
      tab(i, { k, cv: tcv, move: q < 1 ? { from: order[i - 1], e: ease(q) } : null }); g.drawImage(bg, 0, 0); g.drawImage(tcv, Math.round(tx), Math.round(ty));
      if (q < 0.3) { g.globalAlpha = 1 - q / 0.3; g.drawImage(panel(i - 1), Math.round(px), Math.round(top)); } else { g.globalAlpha = Math.min(1, (q - 0.3) / 0.4); g.drawImage(panel(i), Math.round(px), Math.round(top)); } g.globalAlpha = 1;
    } };
  };
  /** Archivo MP4 con una sola pista H.264. S = cuadros ya comprimidos, keys = cuáles son completos (desde 1), avcC = configuración del códec */
  const mp4 = (S, keys, avcC, w, h) => {
    const enc = new TextEncoder(), u = (n, v) => Array.from({ length: n }, (_, i) => Math.floor(v / 256 ** (n - 1 - i)) % 256), z = n => new Array(n).fill(0), cat = L => { const r = new Uint8Array(L.reduce((t, x) => t + x.length, 0)); let p = 0; L.forEach(x => { r.set(x, p); p += x.length; }); return r; };
    const bx = (t, ...L) => { const d = cat(L); return cat([u(4, d.length + 8), enc.encode(t), d]); }, list = L => cat(L.map(v => u(4, v))), n = S.length, one = [0, 1, 0, 0], MX = [...one, ...z(12), ...one, ...z(12), 64, 0, 0, 0];
    const ftyp = bx('ftyp', enc.encode('isom'), u(4, 512), enc.encode('isomiso2avc1mp41')), len = S.reduce((t, x) => t + x.length, 0);
    const moov = at => bx('moov', bx('mvhd', z(12), u(4, FPS), u(4, n), one, [1, 0], z(10), MX, z(24), u(4, 2)), bx('trak', bx('tkhd', u(4, 3), z(8), u(4, 1), z(4), u(4, n), z(16), MX, u(2, w), z(2), u(2, h), z(2)),
      bx('mdia', bx('mdhd', z(12), u(4, FPS), u(4, n), [0x55, 0xc4], z(2)), bx('hdlr', z(8), enc.encode('vide'), z(12), enc.encode('Video'), z(1)), bx('minf', bx('vmhd', u(4, 1), z(8)), bx('dinf', bx('dref', z(4), u(4, 1), bx('url ', u(4, 1)))),
        bx('stbl', bx('stsd', z(4), u(4, 1), bx('avc1', z(6), u(2, 1), z(16), u(2, w), u(2, h), [0, 72, 0, 0], [0, 72, 0, 0], z(4), u(2, 1), z(32), u(2, 24), u(2, 65535), bx('avcC', avcC))), bx('stts', z(4), u(4, 1), u(4, n), u(4, 1)),
          bx('stss', z(4), u(4, keys.length), list(keys)), bx('stsc', z(4), u(4, 1), u(4, 1), u(4, n), u(4, 1)), bx('stsz', z(8), u(4, n), list(S.map(x => x.length))), bx('stco', z(4), u(4, 1), u(4, at)))))));
    return new Blob([ftyp, moov(ftyp.length + moov(0).length + 8), cat([u(4, len + 8), enc.encode('mdat')]), ...S], { type: 'video/mp4' });
  };
  /** Comprime los cuadros de v (dibujados en cv) y devuelve el MP4, o null si se canceló. tick(avance de 0 a 1) = false cancela */
  // shortcut: los cuadros se guardan en el orden en que salen del compresor; si alguno reordenara cuadros (B-frames), hay que agregar la caja ctts
  const encode = async (cv, v, tick) => {
    let cfg = null; const S = [], keys = []; let avcC = null, err = null;
    if (globalThis.VideoEncoder) for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028']) { const c = { codec, width: VW, height: VH, bitrate: 8e6, framerate: FPS, avc: { format: 'avc' } }; if ((await VideoEncoder.isConfigSupported(c).catch(() => ({}))).supported) { cfg = c; break; } }
    if (!cfg) throw new Error('este navegador no puede crear videos MP4');
    const enc = new VideoEncoder({ error: e => { err = e; }, output: (c, m) => { const d = m && m.decoderConfig && m.decoderConfig.description, b = new Uint8Array(c.byteLength); c.copyTo(b); S.push(b); if (c.type === 'key') keys.push(S.length); if (d) avcC = new Uint8Array(ArrayBuffer.isView(d) ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d); } });
    try {
      enc.configure(cfg);
      for (let f = 0; f < v.frames; f++) {
        v.draw(f); const fr = new VideoFrame(cv, { timestamp: Math.round(f * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); enc.encode(fr, { keyFrame: f % (FPS * 5) === 0 }); fr.close();
        if (f % 4 === 3) { do await new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); }); while (enc.encodeQueueSize > 8 && !err); if (err) throw err; if (tick(f / v.frames) === false) return null; }
      }
      await enc.flush(); if (err) throw err;
    } finally { if (enc.state !== 'closed') enc.close(); }
    return mp4(S, keys, avcC, VW, VH);
  };

  /* ================= Copiar y guardar ================= */
  const blobOf = (cv, f) => { if (!cv) return; try { cv.toBlob(b => b ? f(b) : C.toast('No se pudo crear la imagen')); } catch (e) { C.toast('No se pudo crear la imagen'); } }, noCopy = () => C.toast('Tu navegador no permite copiar imágenes: guardala como archivo');
  const copyCv = cv => blobOf(cv, b => { try { navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]).then(() => C.toast('Imagen copiada'), noCopy); } catch (e) { noCopy(); } });
  const saveBlob = (b, file, ok) => { const name = file.replace(/[^\wáéíóúñü.\- ]+/gi, ''); if (globalThis.claude && claude.use) { claude.use('downloads').then(d => d ? d.save({ filename: name, data: b }).catch(() => C.toast('No se pudo guardar')) : C.toast('Descarga no disponible')); return; } const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); C.toast(ok); };
  const saveCv = (cv, base) => blobOf(cv, b => saveBlob(b, base + '.png', 'Imagen guardada'));

  /* ================= Ventana de exportación ================= */
  /** Tablas del torneo que se pueden exportar */
  const sources = T => {
    const out = [], cf = T.cfg, mk = (st, rows, o) => { const stages = o.stages || [st], R = Tn.teamRatings(T, stages); rows.forEach(r => { r.rat = R[r.id] == null ? null : R[r.id]; }); return { t: o.t, rows, Z: Tn.zones(T, st, Object.assign({ n: rows.length }, o)), F: Tn.formMap(stages) }; };
    T.stages.forEach((st, si) => {
      if (st.type === 'league' || st.type === 'swiss') { const qn = ['playoff', 'champions'].includes(cf.format) ? cf.qual : cf.format === 'dividida' ? Math.ceil(st.teams.length / 2) : 0; out.push({ id: si + ':', name: st.name === 'Liga' ? 'Temporada regular' : st.name, blocks: [mk(st, Tn.table(st), { t: st.name === 'Liga' ? 'Temporada regular' : st.name, qn, key: Tn.tableKey(T, st) })] }); }
      if (st.type === 'groups') { const qn = Tn.advOf(T, st).advFirst, B = st.groups.map((g, i) => { const rows = Tn.table(st, i); return mk(st, rows, { t: g.name, qn, champ: i === 0, key: Tn.tableKey(T, st, rows) }); }); out.push({ id: si + ':', name: `${st.name} (todos)`, blocks: B }); B.forEach((b, i) => out.push({ id: si + ':' + i, name: b.t, blocks: [b] })); }
    });
    if (cf.format === 'apcl' && cf.annual !== false) { const L = T.stages.filter(s => s.tag === 'ap' || s.tag === 'cl'); out.push({ id: 'an', name: 'Tabla anual', blocks: [mk(L[0], Tn.annualTable(T), { t: 'Tabla anual', qn: 1, key: 'an', stages: L })] }); }
    return out;
  };
  /** Opciones guardadas del usuario, completadas con los valores de fábrica */
  const options = () => {
    const o = C.db.set.exp = Object.assign({ style: 'promiedos', cols: {}, scols: {}, ord: null, sord: null, bg: {}, forma: 5, leg: true, crests: true, res: true, legs: true, agg: true, blank: true, split: 'auto', names: false, top: 10, club: true, two: false, vsec: 2 }, C.db.set.exp);
    if (!PAL[o.style]) o.style = 'promiedos'; o.cols = Object.assign({ pts: true, pj: true, gol: true, gf: false, gc: false, dif: true, g: true, e: true, p: true, rat: false }, o.cols); o.scols = Object.assign({ pj: true }, o.scols); o.bg = o.bg || {}; o.top = C.clamp(+o.top || 10, 10, 50); o.vsec = C.clamp(+o.vsec || 2, 0.5, 10); return o;
  };
  const GRIP = C.GRIP = '<svg viewBox="0 0 10 16" width="10" height="16" fill="currentColor" aria-hidden="true"><circle cx="2" cy="3" r="1.4"/><circle cx="8" cy="3" r="1.4"/><circle cx="2" cy="8" r="1.4"/><circle cx="8" cy="8" r="1.4"/><circle cx="2" cy="13" r="1.4"/><circle cx="8" cy="13" r="1.4"/></svg>';
  const PIN = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5"/><path d="M5 7V5a3 3 0 0 1 6 0v2"/></svg>';

  /** Lista que se ordena arrastrando la manija (mouse o dedo) o con las flechas del teclado. done(orden) se llama al soltar */
  const sortable = C.sortable = (root, fin) => {
    const ya = root._orden; root._orden = fin; if (ya) return; const done = L => root._orden(L);
    const items = ul => [...ul.querySelectorAll('li[data-k]')], commit = ul => done(items(ul).map(x => x.dataset.k)), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
    root.addEventListener('pointerdown', e => {
      const h = e.target.closest('.exp-h'); if (!h || e.button) return; e.preventDefault(); h.focus({ preventScroll: true });
      const li = h.closest('li'), ul = li.parentNode, L = items(ul), from = L.indexOf(li), tops = L.map(x => x.offsetTop), step = L.length > 1 ? tops[1] - tops[0] : li.offsetHeight, y0 = e.clientY, scr = ul.closest('.ov'), s0 = scr ? scr.scrollTop : 0; let to = from, dy = 0;
      h.setPointerCapture(e.pointerId); ul.classList.add('sorting'); li.classList.add('drag');
      const move = ev => { dy = C.clamp(ev.clientY - y0 + (scr ? scr.scrollTop - s0 : 0), tops[0] - tops[from], tops[L.length - 1] - tops[from]); li.style.transform = `translateY(${dy}px)`; to = C.clamp(from + Math.round(dy / step), 0, L.length - 1); L.forEach((x, i) => { if (x !== li) x.style.transform = i > from && i <= to ? `translateY(${-step}px)` : i < from && i >= to ? `translateY(${step}px)` : ''; }); };
      const end = ev => {
        h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', end); h.removeEventListener('pointercancel', end); if (ev.type === 'pointercancel') { to = from; } const y1 = li.getBoundingClientRect().top;
        ul.classList.remove('sorting'); li.classList.remove('drag'); L.forEach(x => { x.style.transform = ''; }); if (to !== from) { L.splice(from, 1); L.splice(to, 0, li); ul.insertBefore(li, L[to + 1] || ul.querySelector('li.pin.end')); }
        const gap = y1 - li.getBoundingClientRect().top; if (gap && !calm && li.animate) li.animate([{ transform: `translateY(${gap}px)` }, { transform: 'none' }], { duration: 180, easing: 'cubic-bezier(.23,1,.32,1)' }); if (to !== from) commit(ul);
      };
      h.addEventListener('pointermove', move); h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end);
    });
    root.addEventListener('keydown', e => {
      const h = e.target.closest('.exp-h'), d = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!h || !d) return; e.preventDefault(); const li = h.closest('li'), L = items(li.parentNode), i = L.indexOf(li), j = i + d; if (j < 0 || j >= L.length) return;
      li.parentNode.insertBefore(li, d < 0 ? L[j] : L[j].nextSibling); h.focus(); commit(li.parentNode);
    });
  };

  /** p = { title, tables, keys, rank (clave → ranking de jugadores), kind, sid, kst, stat, venue(st), teams } */
  const openExport = async p => {
    const o = options(), src = p.tables || [], keys = p.keys || [], rounds = p.rounds || [], vids = p.vids || [], KIND = [src.length && ['tab', 'Tabla'], vids.length && ['vid', '🎬 Video'], rounds.length && ['rd', 'Resultados'], keys.length && ['key', 'Llaves'], p.rank && ['st', 'Estadísticas'], p.moves && ['mov', 'Ascensos y descensos'], p.counts && ['cnt', p.cntTab || 'Contadores']].filter(Boolean);
    let kind = p.kind, sid = p.sid, kst = p.kst, pre = 'no', stat = p.stat || 'goles', title = p.title, until = null, since = 0, part = 'all', mi = 0, sea = p.season, ck0 = p.count, clubs = p.clubs || 20, more = new Set(p.more || []), offT = new Set(), cv = null, tmr = 0, ready = false, rid = p.rid, play = 0, busy = false, vcv = null;
    const ov = C.modal('', 'xl exp', () => C.save()), ck = (k, l, cls) => `<label class="exp-k ${cls || ''}"><input type="checkbox" data-c="exp-ck" data-k="${k}" ${o[k] ? 'checked' : ''}> ${l}</label>`; const { A, I } = C.local(ov);
    const opt = (v, cur, l) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`, STAT = k => Tn.STATS.find(x => x.k === k), bgNow = () => customBg(o) || PAL[o.style].bg;
    const colList = () => { const d = COL[kind] || COL.tab, L = orderOf(kind, o, stat); return `<div class="exp-hd"><label>Columnas y orden</label><button class="exp-link" data-a="exp-ord0" ${(kind === 'st' ? o.sord : o.ord) ? '' : 'disabled'}>Orden original</button></div>
      <ul class="exp-cols"><li class="pin"><span class="exp-pin">${PIN}</span><span>${kind === 'st' ? 'Jugador' : 'Equipo'}</span><small>Siempre a la izquierda</small></li>
        ${L.map(k => `<li data-k="${k}"><button class="exp-h" aria-label="Mover ${esc(d[k].n)}: arrastra o usá las flechas" title="Arrastrá para ordenar">${GRIP}</button><label><input type="checkbox" data-c="exp-col" data-k="${k}" ${isOn(kind, o, k, stat) ? 'checked' : ''} ${kind === 'st' && k === stat ? 'disabled' : ''}><span>${d[k].n}</span></label><small>${d[k].l}</small></li>`).join('')}
        ${kind !== 'st' ? `<li class="pin end"><span class="exp-pin">${PIN}</span><span>Últimos partidos</span><small>Siempre a la derecha</small></li>` : ''}</ul>`; };
    /* ascensos y descensos: los de la temporada elegida, uno por división y sentido */
    const movs = () => p.moves.find(x => x.id === sea).list, cnt = () => p.counts.find(x => x.k === ck0), troOn = c => !!c.tro && o.tit === 'tro', retitle = () => { title = kind === 'mov' ? (movs()[mi] || {}).title || '' : cnt().title; };
    const panel = {
      mov: () => `<label>Temporada</label><select data-c="exp-sea" style="width:100%">${p.moves.map(x => opt(x.id, sea, x.name)).join('')}</select><label>División</label><div class="exp-mv">${movs().map((m, i) => `<button class="${i === mi ? 'on' : ''}" aria-pressed="${i === mi}" data-a="exp-mv" data-i="${i}">${C.mvIc(m.up)}<span>${esc(m.title)}</span><small>${m.ids.length}</small></button>`).join('')}</div>`,
      cnt: () => { const c = cnt(); return `<label>${p.cntLab || 'Contador'}</label><select data-c="exp-cnt" style="width:100%">${p.counts.map(x => opt(x.k, ck0, x.name)).join('')}</select>${c.rows.length > 5 ? `<label>Clubes: los <b id="exp-cn">${Math.min(clubs, c.rows.length)}</b> primeros</label><input type="range" min="5" max="${Math.min(60, c.rows.length)}" value="${Math.min(clubs, c.rows.length)}" data-i="exp-clubs" aria-label="Cantidad de clubes">` : ''}
        ${c.tro ? `<label>Cómo mostrar los títulos</label><div class="seg" role="group">${[['col', 'Totales por columnas'], ['tro', 'Trofeos']].map(x => `<button class="${(o.tit || 'col') === x[0] ? 'on' : ''}" aria-pressed="${(o.tit || 'col') === x[0]}" data-a="exp-tit" data-v="${x[0]}">${x[1]}</button>`).join('')}</div>` : ''}<label>${troOn(c) ? 'Qué trofeos mostrar' : 'Columnas'}</label>${troOn(c) ? c.tro.map(t => `<label class="exp-k"><input type="checkbox" data-c="exp-ct" data-k="${esc(t.id)}" ${offT.has(t.id) ? '' : 'checked'}> ${C.trophyIcon({ img: t.trophyImg, emoji: t.trophy }, 18)} ${esc(t.name)}</label>`).join('') + `<label class="exp-k"><input type="checkbox" data-c="exp-tt" ${o.titTot === false ? '' : 'checked'}> Total junto a los trofeos (x6)</label>` : Object.entries(c.defs).map(([k, d]) => `<label class="exp-k"><input type="checkbox" data-c="exp-cc" data-k="${esc(k)}" ${k === c.key || more.has(k) ? 'checked' : ''} ${k === c.key ? 'disabled' : ''}> ${esc(d.n)}</label>`).join('')}${ck('crests', 'Mostrar los escudos')}${ck('two', 'Repartir en 2 columnas')}`; },
      vid: () => { if (!vids.some(s => s.id === sid)) sid = vids[0].id; return `<label>Cada fecha se ve durante <b id="exp-vn">${secTxt(o.vsec)}</b></label><input type="range" min="0.5" max="10" step="0.5" value="${o.vsec}" data-i="exp-vsec" aria-label="Segundos que se ve cada fecha"><div class="mut sm-t" id="exp-vt"></div>${panel.tab()}`; },
      rd: () => `<label>Fecha a exportar</label><select data-c="exp-rid" style="width:100%">${rounds.map(r => opt(r.id, rid, r.name)).join('')}</select>${ck('crests', 'Mostrar los escudos')}`,
      tab: () => `${(kind === 'vid' ? vids : src).length > 1 ? `<label>Tabla a exportar</label><select data-c="exp-src" style="width:100%">${(kind === 'vid' ? vids : src).map(s => opt(s.id, sid, s.name)).join('')}</select>` : ''}${colList()}
        <label>Últimos partidos: <b id="exp-fn">${o.forma}</b></label><input type="range" min="0" max="6" value="${o.forma}" data-i="exp-forma" aria-label="Últimos partidos">
        ${ck('leg', 'Mostrar qué significa cada color')}${ck('crests', 'Mostrar los escudos')}`,
      st: () => `<label>Estadística</label><select data-c="exp-stat" style="width:100%">${Tn.STATS.map(x => opt(x.k, stat, `${x.n} (${p.rank(x.k).length})`)).join('')}</select>
        <div class="exp-hd"><label>Jugadores: los <b id="exp-tn">${o.top}</b> primeros</label><span class="exp-q">${[10, 20, 30, 50].map(n => `<button class="exp-link ${o.top === n ? 'on' : ''}" data-a="exp-topn" data-v="${n}">${n}</button>`).join('')}</span></div><input type="range" min="10" max="50" value="${o.top}" data-i="exp-top" aria-label="Cantidad de jugadores"><div class="mut sm-t" id="exp-few"></div>
        ${colList()}<p class="mut sm-t" style="margin:0 0 4px">Marcá “Posición del futbolista” para ver si es arquero, defensor, mediocampista o delantero.</p>${ck('crests', 'Mostrar el escudo del club')}${ck('club', 'Mostrar el nombre del club')}${ck('two', 'Repartir en 2 columnas')}`,
      key: () => { if (kst.type === 'de') return `${keys.length > 1 ? `<label>Llave</label><select data-c="exp-key" style="width:100%">${keys.map((k, i) => opt(i, keys.indexOf(kst), k.name)).join('')}</select>` : ''}<label>Qué parte exportar</label><select data-c="exp-part" style="width:100%">${[['all', 'Todas las llaves, unidas en la final'], ['W', 'Rueda de ganadores'], ['L', 'Rueda de perdedores'], ['F', 'Final absoluta']].map(x => opt(x[0], part, x[1])).join('')}</select>${ck('res', 'Mostrar los resultados')}${part === 'F' ? ck('names', 'Mostrar los nombres de los clubes') : ''}`;
        const ph = (B => B.rounds.slice(B.first).map(r => r.name))(Tn.bracket(kst)), dbl = Tn.bracket(kst).rounds.some(r => r.ties.some(twoLegs)); if (until == null) until = ph.length - 1;
        const hasPre = Tn.bracket(kst).first > 0;
        return `${keys.length > 1 ? `<label>Llave</label><select data-c="exp-key" style="width:100%">${keys.map((k, i) => opt(i, keys.indexOf(kst), k.name)).join('')}</select>` : ''}
        ${hasPre ? `<label>Fase previa</label><select data-c="exp-pre" style="width:100%">${[['no', 'No exportarla: solo las llaves'], ['solo', 'Exportar solo la fase previa'], ['junto', 'La fase previa junto a las llaves finales']].map(x => opt(x[0], pre, x[1])).join('')}</select>` : ''}
        <div class="row" style="flex-wrap:nowrap;align-items:flex-end"><div style="flex:1;min-width:0"><label for="exp-since">Mostrar desde</label><select id="exp-since" data-c="exp-since" style="width:100%">${ph.map((n, i) => opt(i, since, n)).join('')}</select></div><div style="flex:1;min-width:0"><label for="exp-until">Mostrar hasta</label><select id="exp-until" data-c="exp-until" style="width:100%">${ph.map((n, i) => opt(i, until, n)).join('')}</select></div></div>
        ${ck('blank', 'Dibujar vacías las fases siguientes')}${ck('res', 'Mostrar los resultados')}${dbl ? `<div class="exp-sub ${o.res ? 'open' : ''}" ${o.res ? '' : 'inert'}><div>${ck('legs', 'Mostrar resultados de ida y vuelta')}${ck('agg', 'Mostrar global')}</div></div>` : ''}
        ${['champions', 'lpf'].includes(o.style) ? ck('names', 'Mostrar los nombres de los clubes') : `<label>Distribución</label><select data-c="exp-split" style="width:100%">${[['auto', 'Automática (las grandes se dividen en 2)'], ['two', 'Dividida: mitad a cada lado'], ['one', 'De izquierda a derecha']].map(x => opt(x[0], o.split, x[1])).join('')}</select>`}`; }
    };
    const ui = () => {
      $('.exp-ui', ov).innerHTML = `${KIND.length > 1 ? `<div class="tabs">${KIND.map(k => `<button class="${kind === k[0] ? 'on' : ''}" data-a="exp-kind" data-v="${k[0]}">${k[1]}</button>`).join('')}</div>` : ''}
        <label>Estilo</label><div class="exp-st">${STY.map(([k, n]) => { const P = palette(k, toHex(o.bg[k])), z = { promiedos: '#6faa54', sofascore: '#39b57a', elnine: '#ff4b4b', champions: '#2ee6e0', lpf: '#25b9d4', cll: '#ffffff' }[k], r = P.rows || [P.bg, P.bg]; return `<button class="exp-s ${o.style === k ? 'on' : ''}" aria-pressed="${o.style === k}" data-a="exp-style" data-v="${k}"><span class="exp-th" style="background:${P.bg};--t:${P.tx};--z:${z};--r:${r[0]}"><i></i><i></i><i></i></span>${n}</button>`; }).join('')}</div>
        <label>Color de fondo</label><div class="exp-bg"><input type="color" value="${bgNow()}" data-i="exp-bg" aria-label="Elegir color de fondo"><input id="exp-hex" value="${bgNow()}" data-c="exp-hex" maxlength="7" spellcheck="false" aria-label="Color en hexadecimal"><button class="sm" data-a="exp-bg0" ${customBg(o) ? '' : 'disabled'}>↺ Original</button></div>
        <label>Título</label><input data-i="exp-title" value="${esc(title)}" style="width:100%">
        ${panel[kind]()}`; acts();
    };
    const tabName = s => s.blocks.length === 1 && s.name !== 'Temporada regular' ? `${title} · ${s.name}` : title, secTxt = v => `${String(v).replace('.', ',')} s`, lists = () => orderOf(kind, o, stat).filter(k => isOn(kind, o, k, stat));
    /* video: la vista previa se reproduce en el mismo lienzo que después se graba */
    const film = () => { const s = src.find(x => x.id === sid); return movie(p.history(sid), Object.assign({}, o, { logo: p.logo, list: lists(), title: tabName(s) }), o.vsec, vcv = vcv || document.createElement('canvas')); };
    const preview = v => { const id = ++play, t0 = performance.now(); (function go(t) { if (id !== play || busy || !ov.isConnected) return; v.draw(Math.floor(Math.max(0, t - t0) * FPS / 1000) % v.frames); requestAnimationFrame(go); })(t0); };
    const acts = () => { const b = $('[data-a=img-save]', ov), c = $('[data-a=img-copy]', ov); c.style.display = kind === 'vid' ? 'none' : ''; b.textContent = kind !== 'vid' ? '💾 Guardar PNG' : busy ? '✕ Cancelar' : '🎬 Guardar MP4'; };
    const saveVid = async () => {
      if (busy) { busy = false; return; } busy = true; ov._lock = true; acts(); const U = $('.exp-ui', ov), sz = $('#exp-sz', ov), name = `tabla-${o.style}-${title}.mp4`; U.inert = true;
      try { const b = await encode(vcv, film(), x => { sz.textContent = `Creando el video… ${Math.round(x * 100)} %`; return busy && ov.isConnected; }); if (b) saveBlob(b, name, 'Video guardado'); else if (ov.isConnected) C.toast('Video cancelado'); }
      catch (e) { console.error(e); C.toast('No se pudo crear el video: ' + (e && e.message || e), 6000); } finally { busy = false; ov._lock = false; U.inert = false; acts(); draw(); }
    };
    const statSrc = () => { const rows = p.rank(stat).slice(0, o.top), few = $('#exp-few', ov), half = Math.ceil(rows.length / 2); if (few) few.textContent = rows.length < o.top ? `Solo ${rows.length} jugador${rows.length === 1 ? '' : 'es'} tiene${rows.length === 1 ? '' : 'n'} esta estadística.` : ''; const blk = (R, from) => ({ rows: R, Z: [], F: {}, from }); return { kind: 'st', key: stat, blocks: o.two && rows.length > 1 ? [blk(rows.slice(0, half), 0), blk(rows.slice(half), half)] : [blk(rows, 0)] }; };
    /** El contador de títulos con los trofeos en fila: cada club con los de las competiciones marcadas y, al lado, cuántos son */
    const troCnt = c => { const T = c.tro.filter(t => !offT.has(t.id)); return { key: 'tro', rows: c.rows.map(r => ({ id: r.id, nom: r.nom, ic: T.flatMap(t => Array(r.by[t.id] || 0).fill(t)) })).filter(r => r.ic.length).sort((a, b) => b.ic.length - a.ic.length), defs: { tro: { l: 'TÍTULOS', ico: r => r.ic, v: r => o.titTot === false ? '' : 'x' + r.ic.length } } }; };
    const render = () => {
      play++; if (kind === 'vid') { const v = film(), s = Math.round(v.frames / FPS); $('#exp-vt', ov).textContent = `Duración total: ${s >= 60 ? `${Math.floor(s / 60)} min ` : ''}${s % 60} s`; preview(v); return vcv; }
      if (kind === 'rd') { const r = rounds.find(x => x.id === rid); return C.drawRound({ title, sub: r.name, secs: roundSecs(r.st, r.i) }, o); }
      if (kind === 'mov') { const m = movs()[mi]; return m ? C.drawMoves(m, Object.assign({}, o, { logo: null, title })) : null; }
      if (kind === 'cnt') { const c0 = cnt(), c = troOn(c0) ? troCnt(c0) : c0, rows = c.rows.slice(0, clubs), half = Math.ceil(rows.length / 2), blk = (R, from) => ({ rows: R, Z: [], F: {}, from }); return rows.length ? C.drawTable({ kind: 'cnt', key: c.key, defs: c.defs, blocks: o.two && rows.length > 1 ? [blk(rows.slice(0, half), 0), blk(rows.slice(half), half)] : [blk(rows, 0)] }, Object.assign({}, o, { list: Object.keys(c.defs).filter(k => k === c.key || more.has(k)), forma: 0, leg: false, title })) : null; }
      if (kind === 'key' && kst.type === 'de') return C.drawDE(kst, Object.assign({}, o, { logo: p.logo, title, part }));
      const name = kind === 'st' ? `${title}${title ? ' · ' : ''}${STAT(stat).n}` : title, list = kind === 'key' ? [] : orderOf(kind, o, stat).filter(k => isOn(kind, o, k, stat));
      if (kind === 'key') { const ko = Object.assign({}, o, { logo: p.logo, title, since, until: until == null ? 99 : until, venue: p.venue ? p.venue(kst) : '' }), pc = pre !== 'no' && C.drawPre(kst, ko); return !pc ? C.drawBracket(kst, ko) : pre === 'solo' ? pc : C.stackCv([pc, C.drawBracket(kst, ko)], palette(o.style, customBg(o)).bg); }
      if (kind === 'st') { const s = statSrc(); return s.blocks[0].rows.length ? C.drawTable(s, Object.assign({}, o, { logo: p.logo, list, forma: 0, leg: false, title: name })) : null; }
      const s = src.find(x => x.id === sid); return C.drawTable(s, Object.assign({}, o, { logo: p.logo, list, title: tabName(s) }));
    };
    /* como mucho un dibujo cada 60 ms: la vista previa sigue al selector de color mientras se arrastra */
    const draw = () => { if (!ready || tmr || busy) return; tmr = setTimeout(() => { tmr = 0; if (!ov.isConnected || busy) return; const h = $('.exp-pv', ov), sz = $('#exp-sz', ov); try { cv = render(); } catch (e) { cv = null; console.error(e); C.toast('No se pudo dibujar la imagen'); } h.replaceChildren(cv || Object.assign(document.createElement('span'), { className: 'mut', textContent: 'No hay datos para mostrar todavía.' })); sz.textContent = cv ? `${cv.width} × ${cv.height} px` : ''; ov.querySelectorAll('.exp-act button').forEach(b => { b.disabled = !cv; }); }, 60); };
    ov.querySelector('.md').innerHTML = `<h3>🖼️ Exportar${C.xBtn}</h3><div class="exp-w"><div class="exp-ui"></div><div class="exp-r"><div class="exp-act"><span class="mut sm-t" id="exp-sz"></span><button data-a="img-copy" disabled>📋 Copiar</button><button class="pri" data-a="img-save" disabled>💾 Guardar PNG</button></div><div class="exp-pv"><span class="mut">Preparando escudos y tipografías…</span></div></div></div>`; if (title == null) retitle(); ui();
    I['exp-rid'] = e => { rid = e.value; draw(); }; I['exp-vsec'] = e => { o.vsec = +e.value; $('#exp-vn', ov).textContent = secTxt(o.vsec); draw(); };
    I['exp-part'] = e => { part = e.value; both(); }; I['exp-sea'] = e => { sea = e.value; mi = 0; retitle(); both(); }; A['exp-mv'] = e => { mi = +e.dataset.i; retitle(); both(); };
    I['exp-cnt'] = e => { ck0 = e.value; if (!p.more) more.clear(); retitle(); both(); }; I['exp-clubs'] = e => { clubs = +e.value; $('#exp-cn', ov).textContent = e.value; draw(); }; A['exp-tit'] = e => { o.tit = e.dataset.v; both(); }; I['exp-ct'] = e => { if (e.checked) offT.delete(e.dataset.k); else offT.add(e.dataset.k); draw(); }; I['exp-tt'] = e => { o.titTot = e.checked; draw(); }; I['exp-cc'] = e => { if (e.checked) more.add(e.dataset.k); else more.delete(e.dataset.k); draw(); };
    const both = () => { ui(); draw(); }, setBg = v => { if (!v || v === PAL[o.style].bg) delete o.bg[o.style]; else o.bg[o.style] = v; };
    sortable($('.exp-ui', ov), L => { o[kind === 'st' ? 'sord' : 'ord'] = L; $('[data-a=exp-ord0]', ov).disabled = false; draw(); });
    A['exp-kind'] = e => { kind = e.dataset.v; both(); }; A['exp-style'] = e => { o.style = e.dataset.v; both(); $(`.exp-s[data-v=${o.style}]`, ov).focus({ preventScroll: true }); }; I['exp-title'] = e => { title = e.value; draw(); }; I['exp-src'] = e => { sid = e.value; draw(); };
    I['exp-bg'] = e => { setBg(toHex(e.value)); $('#exp-hex', ov).value = e.value; $('[data-a=exp-bg0]', ov).disabled = !customBg(o); const t = $(`.exp-s[data-v=${o.style}] .exp-th`, ov), P = palette(o.style, customBg(o)); t.style.background = P.bg; t.style.setProperty('--t', P.tx); t.style.setProperty('--r', (P.rows || [P.bg])[0]); draw(); };
    I['exp-hex'] = e => { const v = toHex(e.value); if (!v) { C.toast('Escribí un color como #1a2b3c'); e.value = bgNow(); return; } setBg(v); both(); }; A['exp-bg0'] = () => { setBg(null); both(); };
    I['exp-col'] = e => { (kind === 'st' ? o.scols : o.cols)[e.dataset.k] = e.checked; draw(); }; A['exp-ord0'] = () => { o[kind === 'st' ? 'sord' : 'ord'] = null; both(); };
    I['exp-ck'] = e => { o[e.dataset.k] = e.checked; if (e.dataset.k === 'res') { const s = $('.exp-sub', ov); if (s) { s.classList.toggle('open', e.checked); s.inert = !e.checked; } } draw(); }; I['exp-forma'] = e => { o.forma = +e.value; $('#exp-fn', ov).textContent = e.value; draw(); };
    const setTop = n => { o.top = n; $('#exp-tn', ov).textContent = n; $('[data-i=exp-top]', ov).value = n; ov.querySelectorAll('[data-a=exp-topn]').forEach(b => b.classList.toggle('on', +b.dataset.v === n)); draw(); }; I['exp-top'] = e => setTop(+e.value); A['exp-topn'] = e => setTop(+e.dataset.v); I['exp-stat'] = e => { stat = e.value; both(); };
    I['exp-key'] = e => { kst = keys[+e.value]; until = null; since = 0; pre = 'no'; both(); }; I['exp-pre'] = e => { pre = e.value; draw(); }; I['exp-until'] = e => { until = +e.value; if (since > until) since = until; both(); }; I['exp-since'] = e => { since = +e.value; if (until < since) until = since; both(); }; I['exp-split'] = e => { o.split = e.value; draw(); };
    A['img-copy'] = () => copyCv(cv);
    A['img-save'] = () => kind === 'vid' ? saveVid() : saveCv(cv, kind === 'rd' ? `resultados-${o.style}-${title} ${rounds.find(x => x.id === rid).name}` : `${{ tab: 'tabla', st: stat, key: 'llaves', mov: 'movimientos', cnt: p.cntFile || 'contador' }[kind]}-${o.style}-${title}`);
    await Promise.all([loadFonts(), loadCrests(p.teams), loadImg(p.logo), ...(p.imgs || []).map(loadImg)]); ready = true; draw();
  };
  /** Exporta un ranking de jugadores que no es de un solo torneo: { title, stat, rank, teams } */
  C.exportStats = p => openExport(Object.assign({ kind: 'st' }, p));
  /** Ascensos y descensos del sistema, por temporada y por división. past = temporada con la que se abre */
  C.exportMoves = (s, past) => {
    const K = id => s.comps.find(c => c.id === id) || { name: 'Competición eliminada' }, info = c => ({ name: c.name, logo: c.logo || c.trophyImg || null }), order = id => s.comps.findIndex(c => c.id === id);
    const list = (M, lab) => { const G = {}; M.forEach(m => { const k = m.t + '|' + m.from + '|' + m.to; (G[k] = G[k] || { up: m.t === 'up', a: m.from, b: m.to, ids: [] }).ids.push(m.id); }); return Object.values(G).map(x => Object.assign(x, { ids: x.ids.filter(id => C.club(id)) })).filter(x => x.ids.length).sort((x, y) => (y.up - x.up) || order(x.b) - order(y.b)).map(x => ({ up: x.up, from: info(K(x.a)), to: info(K(x.b)), ids: x.ids, title: `${x.up ? 'Ascensos' : 'Descensos'} a ${K(x.b).name}`, sub: `${s.name} · ${lab}` })); };
    const moves = [{ id: 'now', name: Tn.sysLab(s) + ' (en curso)', list: list(Tn.seasonMoves(s), Tn.sysLab(s)) }].concat(s.history.slice().reverse().map(h => ({ id: String(h.season), name: Tn.sysLab(h), list: list(h.moves || [], Tn.sysLab(h)) }))).filter(x => x.list.length); if (!moves.length) { C.toast('Todavía no hay ascensos ni descensos para exportar'); return null; }
    return openExport({ kind: 'mov', title: null, moves, season: (moves.find(x => x.id === String(past)) || moves[0]).id, imgs: s.comps.map(c => info(c).logo), teams: moves.flatMap(x => x.list.flatMap(m => m.ids)) });
  };
  /** Contadores del sistema: títulos, ascensos, descensos y clubes que nunca descendieron. k = con cuál se abre */
  C.exportCount = (s, k) => {
    const tit = Tn.titleCount(s), tc = Tn.titleComps(s).filter(c => tit.some(r => r.by[c.id])), all = Tn.moveCount(s), N = { up: ['Ascensos', 'ASC.'], down: ['Descensos', 'DESC.'], top: ['Temporadas en 1.ª', 'TEMP. 1.ª'] }, defs = key => Object.fromEntries([key].concat(Object.keys(N).filter(x => x !== key)).map(x => [x, { n: N[x][0], l: x === key ? N[x][0].toUpperCase() : N[x][1], v: r => r[x] || '–' }]));
    const counts = [{ k: 'tot', key: 'tot', title: 'Contador de títulos', rows: tit, tro: tc, defs: Object.assign({ tot: { n: 'Total de títulos', l: 'TÍTULOS', v: r => r.tot } }, Object.fromEntries(tc.map(c => [c.id, { n: c.name, l: c.name.length > 18 ? C.initials(c.name) : c.name.toUpperCase(), v: r => r.by[c.id] || '–' }]))) }]
      .concat(['up', 'down', 'top'].map(x => ({ k: x, key: x, title: Tn.CNT[x].t, rows: Tn.CNT[x].f(all.slice()), defs: defs(x) }))).filter(c => c.rows.length).map(c => Object.assign(c, { name: c.title, title: `${c.title} · ${s.name}` }));
    if (!counts.length) { C.toast('Todavía no hay nada para exportar'); return null; } return openExport({ kind: 'cnt', title: null, counts, count: (counts.find(c => c.k === k) || counts[0]).k, imgs: tc.map(c => c.trophyImg), teams: counts.flatMap(c => c.rows.map(r => r.id)) });
  };
  /** Tabla histórica de un campeonato: comps = [{ id, name, rows }], cur = con cuál se abre */
  C.exportHist = (title, comps, cur) => {
    const n = v => String(v).replace('.', ','), defs = { pts: { n: 'Puntos', l: 'PTS', v: r => r.pts }, tm: { n: 'Temporadas', l: 'TEMP.', v: r => r.tm }, ti: { n: 'Títulos', l: 'TÍT.', v: r => r.ti || '–' }, pj: { n: 'Partidos jugados', l: 'PJ', v: r => r.pj }, pg: { n: 'Ganados', l: 'PG', v: r => r.pg }, pe: { n: 'Empatados', l: 'PE', v: r => r.pe }, pp: { n: 'Perdidos', l: 'PP', v: r => r.pp }, gf: { n: 'Goles a favor', l: 'GF', v: r => r.gf }, gc: { n: 'Goles en contra', l: 'GC', v: r => r.gc }, dif: { n: 'Diferencia de gol', l: 'DIF', v: r => r.gf - r.gc }, avg: { n: 'Puntos por partido', l: 'PTS/PJ', v: r => n(r.pj ? (r.pts / r.pj).toFixed(2) : '0.00') } };
    const counts = comps.filter(c => c.rows.length).map(c => ({ k: c.id, key: 'pts', name: c.name, title: `Tabla histórica · ${c.name}`, rows: c.rows, defs })); if (!counts.length) { C.toast('Todavía no se jugó ningún partido'); return null; }
    return openExport({ kind: 'cnt', title: null, counts, count: (counts.find(c => c.k === cur) || counts[0]).k, cntTab: 'Tabla histórica', cntLab: 'Campeonato', cntFile: 'tabla-historica', more: ['tm', 'ti', 'pj', 'pg', 'pe', 'pp', 'gf', 'gc', 'dif'], teams: counts.flatMap(c => c.rows.map(r => r.id)) });
  };
  /** what = 'rd' abre los resultados de la fecha que se está viendo; true, las estadísticas de jugadores */
  const exportT = what => {
    const wantStats = what === true, T = C.arg.T, tables = sources(T), rounds = roundsOf(T), vids = Tn.isCup(T) ? [] : tables.filter(s => history(T, s.id).length > 1), keys = T.stages.filter(s => s.type === 'ko' || s.type === 'de'), cur = T.stages[Math.min(C.tv.si, T.stages.length - 1)], any = Object.keys(T.stats).length, rank = wantStats && C.tv.rank ? C.tv.rank : k => Tn.rank(T.stats, k);
    if (!tables.length && !keys.length && !any && !rounds.length) { C.toast('Todavía no hay nada para exportar'); return null; }
    const seen = rounds.filter(r => r.st === cur), i0 = C.tv.ri == null ? 0 : C.tv.ri, rd = seen.find(r => r.i === i0 && (what === 'rd' || played(cur)(r.i))) || seen.filter(r => played(cur)(r.i)).pop() || seen[0] || rounds[0];
    const kind = what === 'rd' && rd ? 'rd' : wantStats || (!tables.length && !keys.length) ? 'st' : (keys.includes(cur) || !tables.length) && keys.length ? 'key' : 'tab';
    return openExport({ title: `${T.name} ${T.season}`, logo: Tn.trophyOf(T).logo, tables, keys, rounds, rid: rd && rd.id, vids, history: id => history(T, id), rank: any ? rank : null, kind, stat: (wantStats && C.tv.stat) || 'goles', sid: (tables.find(s => s.id === T.stages.indexOf(cur) + ':') || tables[0] || {}).id, kst: keys.includes(cur) ? cur : keys[keys.length - 1], venue: st => T.venue && st.o && st.o.finalNeutral ? T.venue.name : '', teams: T.teams });
  };
  A['tv-img'] = () => exportT(false); A['tv-rd-img'] = () => exportT('rd'); A['tv-st-img'] = () => exportT(true);

  /* ================= Resumen del partido =================
     D = datos ya filtrados por lo que eligió el usuario; cada estética es una función (g, ancho, alto, D) que dibuja de arriba abajo y devuelve hasta dónde llegó.
     Se llama dos veces: la primera solo para medir el alto */
  const IT = 'Inter,"Segoe UI",Arial,sans-serif', SY = 'system-ui,"Segoe UI",Roboto,Arial,sans-serif';
  const SUM = { og: { n: 'OG', bg: 'linear-gradient(#17335f,#070d1c)', t: '#ffffff', z: '#4fa8ff' }, promiedos: { n: 'Promiedos', bg: '#0a2b1d', t: '#ffffff', z: '#6faa54' }, cll: { n: 'Cancha Llena', bg: '#0c0c0c', t: '#f2f2f2', z: '#5ab8e1' }, sofascore: { n: 'Sofascore', bg: '#171c1f', t: '#ecedef', z: '#7a84ff' }, elnine: { n: 'ElNine', bg: '#080808', t: '#f5f5f5', z: '#ccff00' } };
  const SHOW = [
    ['Partido', [['comp', 'Torneo y fecha'], ['stad', 'Estadio'], ['ref', 'Árbitro'], ['weather', 'Clima'], ['att', 'Público']]],
    ['Jugadas', [['goals', 'Goleadores'], ['ast', 'Asistidores'], ['how', 'Cómo fue cada gol'], ['yel', 'Tarjetas amarillas'], ['red', 'Tarjetas rojas'], ['subs', 'Cambios']]],
    ['Estadísticas', [['poss', 'Posesión'], ['shots', 'Tiros totales'], ['sot', 'Tiros a puerta'], ['corners', 'Córners'], ['fouls', 'Faltas'], ['off', 'Fueras de juego'], ['cards', 'Cantidad de tarjetas']]],
    ['Rendimiento', [['mvp', 'Figura del partido'], ['rt', 'Puntuación de cada equipo']]]
  ], OFF = ['how', 'yel', 'subs', 'off', 'cards'];
  const sumOpts = () => { const o = C.db.set.sum = Object.assign({ style: 'og' }, C.db.set.sum); if (!SUM[o.style]) o.style = 'og'; o.show = Object.assign(Object.fromEntries(SHOW.flatMap(x => x[1]).map(([k]) => [k, !OFF.includes(k)])), o.show); return o; };
  const HOW = { penal: 'de penal', cabeza: 'de cabeza', tirolibre: 'de tiro libre', chilena: 'de chilena', olimpico: 'olímpico', larga: 'de larga distancia', rebote: 'de rebote', errorGK: 'error del arquero' };
  /** Minuto como número para ordenar: 45+2 va después de 45 y antes de 46 */
  const minN = m => { const [a, b] = String(m).split('+').map(x => parseInt(x, 10) || 0); return a + (b || 0) / 100; };
  /** Renglón chico de una jugada: rótulo + jugador + detalle, o null si no hay nada que decir */
  const det = (pre, n, how) => n || how ? { pre, n: n || '', post: how ? (n ? ' · ' : '') + how : '' } : null;
  const sumData = (m, w) => {
    const r = m.r, c = m.ctx || {}, S = r.stats, D = { hid: m.hid, aid: m.aid, hn: m.hn || cn(m.hid), an: m.an || cn(m.aid), hg: r.hg, ag: r.ag, pens: r.pens, arch: !!r.z, comp: w.comp && c.comp, ev: [], st: [], info: [] };
    D.w = r.hg !== r.ag ? (r.hg > r.ag ? 'h' : 'a') : r.pens ? (r.pens[0] > r.pens[1] ? 'h' : 'a') : null; D.sub = [r.pens && `Penales ${r.pens[0]} - ${r.pens[1]}`, [r.et && 'Alargue', c.glob && `Global ${c.glob[0]} - ${c.glob[1]}`].filter(Boolean).join(' · ')].filter(Boolean); // hasta dos renglones if (r.z) return D;
    const sc = { h: 0, a: 0 };
    if (w.goals) (r.goals || []).forEach(x => { sc[x.s]++; D.ev.push({ t: 'goal', s: x.s, min: x.min, n: x.name, og: x.og, pen: x.type === 'penal' && !w.how, sc: [sc.h, sc.a], d: det(w.ast && x.ast ? 'Asistencia: ' : '', w.ast && x.ast, w.how && !x.og && HOW[x.type]) }); });
    if (w.red) (r.cards || []).filter(x => x.kind !== 'Y').forEach(x => D.ev.push({ t: 'red', s: x.s, min: x.min, n: x.name }));
    if (w.yel) (r.yl || []).forEach(([min, s, n]) => D.ev.push({ t: 'yel', s, min, n }));
    if (w.subs) (r.sb || []).forEach(([min, s, out, inn]) => D.ev.push({ t: 'sub', s, min, n: inn, d: det('Sale: ', out) })); D.ev.sort((a, b) => minN(a.min) - minN(b.min));
    const row = (l, a, b, u) => D.st.push({ l, x: +a || 0, y: +b || 0, a: a + (u || ''), b: b + (u || '') }), rt = r.rt && r.rt[0] != null && r.rt[1] != null ? r.rt : null; if (w.rt && rt) D.rt = rt;
    /* los partidos guardados antes de la 0.9.7 no tienen el nombre de los amonestados: ahí se muestra la cantidad */
    if (S) { [['poss', 'Posesión', '%'], ['shots', 'Tiros totales'], ['sot', 'Tiros a puerta'], ['corners', 'Córners'], ['fouls', 'Faltas'], ['off', 'Fueras de juego']].forEach(([k, l, u]) => { if (w[k] && S.h[k] != null) row(l, S.h[k], S.a[k], u); }); if (w.cards || (w.yel && !r.yl)) row('Tarjetas amarillas', S.h.y || 0, S.a.y || 0); if (w.cards) row('Tarjetas rojas', S.h.r || 0, S.a.r || 0); }
    const W = C.WEATHER[r.weather]; if (w.stad && r.stad) D.info.push(['Estadio', r.stad, '🏟️']); if (w.ref && r.ref) D.info.push(['Árbitro', r.ref, '🧑‍⚖️']); if (w.weather && W) D.info.push(['Clima', W.n, W.i]); if (w.att && r.att) D.info.push(['Público', C.fmt(r.att.tot), '👥']);
    if (w.mvp && r.mvp) D.mvp = { n: r.mvp.name, c: r.mvp.club, rt: r.mvp.rt, id: r.mvp.s === 'a' ? m.aid : m.hid }; return D;
  };
  const withRt = D => D.rt ? [{ l: 'Puntuación media', x: D.rt[0], y: D.rt[1], a: D.rt[0].toFixed(2), b: D.rt[1].toFixed(2) }].concat(D.st) : D.st;

  /* ---- piezas ---- */
  /** Nombre de jugador que entra en el ancho: si no, abrevia los nombres de pila y deja el apellido entero */
  const fit = (g, n, f, max) => { n = String(n); const w = n.split(' '), ok = s => meas(g, s, f) <= max; if (ok(n) || w.length < 2) return n; const a = w[0][0] + '. ' + w.slice(1).join(' '); return ok(a) ? a : w[0][0] + '. ' + w[w.length - 1]; };
  /** Dibuja el nombre y, debajo, el detalle de una jugada. U = mayúsculas */
  const evName = (g, e, x, y, f, c, a, max, U) => { const t = tag(e), room = max - (t ? meas(g, t, f) + 2 : 0); let n = fit(g, U ? U(e.n) : e.n, f, room); if (t && meas(g, n, f) > room) { while (n.length > 1 && meas(g, n + '…', f) > room) n = n.slice(0, -1); n += '…'; } txt(g, n + (U ? U(t) : t), x, y, f, c, a, max); };
  const evDet = (g, e, x, y, f, c, a, max, U) => { const d = e.d, v = U || (q => q), p = v(d.pre), q = v(d.post); txt(g, p + fit(g, v(d.n), f, max - meas(g, p + q, f)) + q, x, y, f, c, a, max); };
  /** Parte un texto en hasta n renglones; el último se corta con puntos suspensivos al dibujarlo */
  const wrap = (g, s, f, max, n) => { const out = []; String(s).split(' ').forEach(w => { const l = out[out.length - 1]; if (l != null && (meas(g, l + ' ' + w, f) <= max || out.length === n)) out[out.length - 1] = l + ' ' + w; else out.push(w); }); return out; };
  const para = (g, s, x, y, f, c, a, max, lh, n) => { const L = wrap(g, s, f, max, n || 9); L.forEach((l, i) => txt(g, l, x, y + i * lh, f, c, a, max)); return y + L.length * lh; };
  /** Nombre de club centrado en vertical alrededor de y, en uno o dos renglones */
  const club2 = (g, s, x, y, f, c, a, max, lh) => { const n = wrap(g, s, f, max, 2).length; para(g, s, x, y - (n - 1) * lh / 2, f, c, a, max, lh, 2); };
  const shield = (g, id, x, y, s) => { if (C.club(id)) crest(g, id, x, y, s); else txt(g, '🛡️', x, y, `${s * 0.8}px ${EMOJI}`, '#fff', 'center'); };
  const ico = (g, t, x, y, s, c) => {
    if (t === 'yel' || t === 'red') { box(g, x - s * 0.32, y - s * 0.45, s * 0.64, s * 0.9, 1.5, t === 'red' ? '#e5322d' : '#ffc61a'); return; }
    if (t === 'sub') { const a = s * 0.4, tri = (dx, d, col) => { g.beginPath(); g.moveTo(x + dx - a * 0.7, y + d * a * 0.5); g.lineTo(x + dx + a * 0.7, y + d * a * 0.5); g.lineTo(x + dx, y - d * a * 0.8); g.closePath(); g.fillStyle = col; g.fill(); }; tri(-s * 0.27, 1, '#39b57a'); tri(s * 0.27, -1, '#e35c47'); return; }
    const r = s / 2; g.beginPath(); g.arc(x, y, r - 0.6, 0, 7); g.fillStyle = c; g.fill(); const K = (k, q) => [x + q * Math.sin(k * 1.2566), y - q * Math.cos(k * 1.2566)]; g.fillStyle = g.strokeStyle = '#14181b'; g.lineWidth = Math.max(0.8, s / 16); g.beginPath(); for (let k = 0; k < 5; k++) g.lineTo(...K(k, r * 0.42)); g.closePath(); g.fill(); for (let k = 0; k < 5; k++) line(g, [K(k, r * 0.42), K(k, r * 0.9)], '#14181b', Math.max(0.8, s / 16));
  };
  const tag = e => e.og ? ' (e.c.)' : e.pen ? ' (p.)' : '', mi = e => String(e.min).replace(/'$/, '') + "'", part = v => v.x + v.y > 0 ? v.x / (v.x + v.y) : 0.5, side = (D, s) => D.ev.filter(e => e.s === s);
  const ARCH = 'Temporada archivada: de los partidos de hace más de 3 temporadas se guarda solo el resultado.', SIGN = 'Simulador de Fútbol CLS';
  const sign = (g, W, H, f, c) => txt(g, SIGN, W / 2, H - 14, f, c, 'center');

  const DRAW = {
    /* el resumen original: azul, en mayúsculas, con los escudos sobre placas claras */
    og(g, W, H, D) {
      const U = s => String(s).toUpperCase(), ln = 'rgba(140,190,255,.34)', mut = 'rgba(255,255,255,.66)', m = 18, iw = W - 2 * m, sm = W < 520, B = '#4fa8ff', f = (w, s) => `${w} ${s}px ${SY}`; let y = m;
      box(g, 0, 0, W, H, 0, grad(g, 0, 0, 0, H || 1, [[0, '#0b1a33'], [1, '#070d1c']])); [[0.2, 0, 0.6, '90,160,255', 0.35], [0.85, 30, 0.55, '120,200,255', 0.25]].forEach(([x, yy, r, c, a]) => { const q = g.createRadialGradient(W * x, yy, 0, W * x, yy, W * r); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(1, `rgba(${c},0)`); box(g, 0, 0, W, H, 0, q); });
      if (D.comp) { txt(g, U(D.comp), W / 2, y + 8, f(700, 12), '#a9d0ff', 'center', iw, 1.2); y += 28; }
      const sw = sm ? 112 : 178, tl = sm ? 70 : 86, hh = tl + 78, cy = y + 16 + tl / 2; box(g, m, y, iw, hh, 18, 'rgba(20,40,80,.4)', ln);
      [[D.hid, D.hn, m + sw / 2], [D.aid, D.an, W - m - sw / 2]].forEach(([id, n, x]) => { box(g, x - tl / 2, cy - tl / 2, tl, tl, 16, 'rgba(255,255,255,.66)'); shield(g, id, x, cy, tl * 0.76); club2(g, U(n), x, cy + tl / 2 + 28, f(800, sm ? 13 : 16), '#fff', 'center', sw - 16, sm ? 16 : 19); });
      const cw = iw - 2 * sw; box(g, m + sw, cy - 44, cw, 88, 16, 'rgba(40,80,150,.42)', ln); const z = sm ? 46 : 60; txt(g, D.hg, W / 2 - cw * 0.2, cy + 1, f(900, z), '#fff', 'center'); txt(g, '-', W / 2, cy - 2, f(500, 30), mut, 'center'); txt(g, D.ag, W / 2 + cw * 0.2, cy + 1, f(900, z), '#fff', 'center');
      D.sub.forEach((s, i) => txt(g, U(s), W / 2, cy + 60 + i * 17, f(700, sm ? 11 : 12), '#cfe4ff', 'center', cw, sm ? 0 : 0.6)); y += hh;
      if (D.arch) return para(g, ARCH, W / 2, y + 28, f(400, 13), mut, 'center', iw - 40, 19) + 24;
      box(g, m, y + 12, iw, 2, 0, grad(g, m, 0, W - m, 0, [[0, 'rgba(79,168,255,0)'], [0.5, B], [1, 'rgba(79,168,255,0)']])); y += 26;
      const bw = (iw - 10) / 2, rh = e => e.d ? 42 : 27, hs = s => side(D, s).reduce((t, e) => t + rh(e), 0);
      if (D.ev.length) { const bh = Math.max(64, Math.max(hs('h'), hs('a')) + 22); ['h', 'a'].forEach((s, i) => { const x = m + i * (bw + 10), L = side(D, s); box(g, x, y, bw, bh, 16, 'rgba(20,40,80,.32)', ln); let yy = y + 11; if (!L.length) txt(g, 'SIN JUGADAS', x + bw / 2, y + bh / 2, f(500, 12), 'rgba(255,255,255,.45)', 'center', bw, 0.8); L.forEach(e => { ico(g, e.t, x + 22, yy + 13, 17, '#fff'); const mw = meas(g, mi(e), f(800, 13)) + 6; evName(g, e, x + 38, yy + 13, f(700, sm ? 12 : 14), '#fff', 'left', bw - 50 - mw, U); txt(g, mi(e), x + bw - 12, yy + 13, f(800, 13), '#9fd0ff', 'right'); if (e.d) evDet(g, e, x + 38, yy + 30, f(500, sm ? 10 : 11), mut, 'left', bw - 48, U); yy += rh(e); }); }); y += bh + 10; }
      const R = withRt(D); if (R.length) { box(g, m, y, iw, R.length * 40 + 14, 16, 'rgba(20,40,80,.32)', ln); R.forEach((v, i) => { const ry = y + 24 + i * 40, p = part(v), x = m + 16, w = iw - 32; txt(g, v.a, x, ry, f(800, 17), '#fff'); txt(g, v.b, x + w, ry, f(800, 17), '#fff', 'right'); txt(g, U(v.l), W / 2, ry, f(600, 11.5), '#cfe0f7', 'center', w - 130, 0.9); box(g, x, ry + 14, w, 4, 2, 'rgba(255,255,255,.2)'); box(g, x, ry + 14, Math.max(4, w * p), 4, 2, B); }); y += R.length * 40 + 24; }
      if (D.mvp) { box(g, m, y, iw, 50, 14, 'rgba(79,168,255,.2)', 'rgba(140,190,255,.5)'); txt(g, '⭐', m + 28, y + 26, `20px ${EMOJI}`, '#fff', 'center'); txt(g, 'MVP DEL PARTIDO', m + 50, y + 17, f(700, 10.5), '#a9d0ff', 'left', 200, 1); txt(g, `${fit(g, U(D.mvp.n), f(700, 15), iw * 0.5)} · ${U(D.mvp.c)}`, m + 50, y + 34, f(700, 15), '#fff', 'left', iw - 120); txt(g, (+D.mvp.rt).toFixed(1), W - m - 18, y + 26, f(900, 22), '#fff', 'right'); y += 60; }
      if (D.info.length) { const L = []; D.info.forEach(x => { const s = `${x[2]} ${x[1]}`, l = L[L.length - 1]; if (l && meas(g, l + '   ·   ' + s, f(500, 12)) <= iw) L[L.length - 1] = l + '   ·   ' + s; else L.push(s); }); L.forEach((l, i) => txt(g, l, W / 2, y + 10 + i * 20, f(500, 12), 'rgba(255,255,255,.8)', 'center', iw)); y += L.length * 20 + 6; }
      sign(g, W, H, f(400, 11), 'rgba(255,255,255,.4)'); return y + 26;
    },

    promiedos(g, W, H, D) {
      const P = PAL.promiedos, m = 12, iw = W - 2 * m, sm = W < 520, U = s => String(s).toUpperCase(), mut = 'rgba(255,255,255,.72)', G = '#6faa54'; let y = m;
      BG.promiedos(g, W, H, P); g.save(); g.beginPath(); g.roundRect(m, m, iw, Math.max(1, H - 2 * m - 20), 10); g.clip(); box(g, m, m, iw, H, 0, P.bg);
      if (D.comp) { head1(g, U(D.comp), m + 14, y + 19, 16, s => `700 ${s}px ${RC}`, '#fff', 'left', iw - 80); txt(g, 'FINAL', W - m - 14, y + 19, `700 14px ${RC}`, G, 'right'); y += 37; line(g, [[m, y], [W - m, y]], P.ln); }
      const cs = sm ? 44 : 56, gap = Math.max(sm ? 60 : 84, meas(g, `${D.hg} – ${D.ag}`, `700 ${sm ? 30 : 38}px ${RB}`) / 2 + cs / 2 + 10), cy = y + (D.sub.length ? 46 : 52), nm = W / 2 - gap - cs / 2 - m - 18; shield(g, D.hid, W / 2 - gap, cy, cs); shield(g, D.aid, W / 2 + gap, cy, cs);
      txt(g, `${D.hg} – ${D.ag}`, W / 2, cy, `700 ${sm ? 30 : 38}px ${RB}`, '#fff', 'center'); const nf = `700 ${sm ? 13 : 19}px ${RB}`; club2(g, D.hn, W / 2 - gap - cs / 2 - 9, cy, nf, D.w === 'a' ? mut : '#fff', 'right', nm, sm ? 16 : 22); club2(g, D.an, W / 2 + gap + cs / 2 + 9, cy, nf, D.w === 'h' ? mut : '#fff', 'left', nm, sm ? 16 : 22);
      if (D.sub.length) txt(g, D.sub.join(' · '), W / 2, cy + cs / 2 + 17, `400 12.5px ${RB}`, mut, 'center', iw - 20); y = cy + cs / 2 + (D.sub.length ? 32 : 24);
      if (D.arch) { y = para(g, ARCH, W / 2, y + 14, `400 13px ${RB}`, mut, 'center', iw - 60, 19) + 6; g.restore(); sign(g, W, H, `400 11px ${RB}`, P.foot); return y + 32; }
      const rh = e => e.d ? 36 : 23, hs = s => side(D, s).reduce((t, e) => t + rh(e), 0), bw = iw / 2;
      if (D.ev.length) { const bh = Math.max(hs('h'), hs('a')) + 16; box(g, m, y, iw, bh, 0, '#123f27'); line(g, [[m, y], [W - m, y]], P.ln); line(g, [[W / 2, y], [W / 2, y + bh]], P.ln); ['h', 'a'].forEach((s, i) => { let yy = y + 8; const x = m + i * bw + 12; side(D, s).forEach(e => { ico(g, e.t, x + 7, yy + 11, 13, '#fff'); txt(g, mi(e), x + 20, yy + 11, `700 13px ${RB}`, G); const nx = x + 24 + Math.max(36, meas(g, mi(e), `700 13px ${RB}`) + 4); evName(g, e, nx, yy + 11, `400 14px ${RB}`, '#fff', 'left', x + bw - 18 - nx); if (e.d) evDet(g, e, nx, yy + 26, `400 11.5px ${RB}`, mut, 'left', x + bw - 18 - nx); yy += rh(e); }); }); y += bh; line(g, [[m, y], [W - m, y]], P.ln); }
      const R = withRt(D), x = m + 14, w = iw - 28; if (R.length) { y += 10; R.forEach(v => { const p = C.clamp(part(v), 0.1, 0.9); txt(g, v.l, W / 2, y + 9, `700 13px ${RB}`, '#fff', 'center'); box(g, x, y + 20, w, 23, 2, '#008000'); box(g, x, y + 20, w * p, 23, 2, '#70ad5a'); txt(g, v.a, x + 9, y + 32, `700 14px ${RB}`, '#fff'); txt(g, v.b, x + w - 9, y + 32, `700 14px ${RB}`, '#fff', 'right'); y += 52; }); y += 4; }
      const I = (D.mvp ? [['Figura', `${fit(g, D.mvp.n, `400 14px ${RB}`, iw * 0.36)} (${D.mvp.c}) · ${(+D.mvp.rt).toFixed(1)}`]] : []).concat(D.info); if (I.length) { line(g, [[m, y], [W - m, y]], P.ln); I.forEach((v, i) => { box(g, m, y, iw, 32, 0, P.rows[i % 2]); txt(g, v[0], x, y + 16, `700 14px ${RB}`, i || !D.mvp ? '#fff' : P.ac); txt(g, v[1], W - x, y + 16, `400 14px ${RB}`, '#fff', 'right', w - 90); y += 32; }); }
      g.restore(); sign(g, W, H, `400 11px ${RB}`, P.foot); return y + m + 20;
    },

    /* los dos equipos apilados y las jugadas en una sola lista, como las páginas de partido del diario */
    cll(g, W, H, D) {
      const m = 20, iw = W - 2 * m, ac = '#5ab8e1', mut = '#a8a8a8', ln = '#3d3d3d', f = (w, s) => `${w} ${s}px ${IT}`, z = i => i % 2 ? '#0c0c0c' : '#191919', sm = W < 520; let y = m;
      box(g, 0, 0, W, H, 0, '#010101'); box(g, m, y, iw, 42, 8, '#191919'); txt(g, D.comp || 'Resumen del partido', m + 14, y + 21, f(700, 15), '#f2f2f2', 'left', iw - 90); txt(g, 'Final', W - m - 14, y + 21, f(600, 13), ac, 'right'); y += 52;
      [['h', D.hid, D.hn, D.hg, 0], ['a', D.aid, D.an, D.ag, 1]].forEach(([s, id, n, v, i]) => { const off = D.w && D.w !== s, c = off ? mut : '#f2f2f2', cy = y + 32; box(g, m, y, iw, 64, 0, '#0c0c0c'); if (D.w === s) box(g, m, y + 14, 3, 36, 0, ac); shield(g, id, m + 38, cy, 40); txt(g, v, W - m - 18, cy, f(700, 34), c, 'right'); let r = meas(g, v, f(700, 34)) + 34; if (D.pens) { txt(g, `(${D.pens[i]})`, W - m - r + 6, cy + 3, f(500, 16), mut, 'right'); r += 36; } head1(g, n, m + 70, cy, sm ? 18 : 22, q => f(700, q), c, 'left', iw - 80 - r); y += 64; line(g, [[m, y], [W - m, y]], ln); });
      const sub = D.sub.filter(s => !/^Pen/.test(s)).join(' · '); if (sub) { txt(g, sub, m + 14, y + 18, f(500, 13), mut); y += 34; } y += 16;
      if (D.arch) { y = para(g, ARCH, m, y + 8, f(400, 13), mut, 'left', iw, 20) + 8; sign(g, W, H, f(400, 11), '#6f6f6f'); return y + 24; }
      if (D.ev.length) { D.ev.forEach((e, i) => { const h = e.d ? 48 : 38, cy = y + h / 2, off = e.d ? 8 : 0; box(g, m, y, iw, h, 0, z(i)); txt(g, mi(e), m + 28, cy, f(600, 13), ac, 'center'); line(g, [[m + 56, y + 8], [m + 56, y + h - 8]], '#454545', 2); ico(g, e.t, m + 76, cy, 16, '#f2f2f2'); evName(g, e, m + 94, cy - off, f(600, 14.5), '#f2f2f2', 'left', iw - 180); if (e.d) evDet(g, e, m + 94, cy + 10, f(400, 12), mut, 'left', iw - 180); if (e.sc) txt(g, `${e.sc[0]}-${e.sc[1]}`, W - m - 46, cy, f(700, 13), '#f2f2f2', 'right'); shield(g, e.s === 'h' ? D.hid : D.aid, W - m - 22, cy, 22); y += h; }); y += 18; }
      const R = withRt(D); if (R.length) { shield(g, D.hid, m + 30, y + 12, 24); shield(g, D.aid, W - m - 30, y + 12, 24); txt(g, 'Estadísticas', W / 2, y + 12, f(700, 16), '#f2f2f2', 'center'); y += 32; line(g, [[m, y], [W - m, y]], ln); R.forEach((v, i) => { box(g, m, y, iw, 38, 0, z(i)); [[v.a, m + 30, v.x > v.y], [v.b, W - m - 30, v.y > v.x]].forEach(([s, x, top]) => { const w = Math.max(34, meas(g, s, f(700, 14)) + 14); if (top) box(g, x - w / 2, y + 7, w, 24, 6, ac); txt(g, s, x, y + 19, f(700, 14), top ? '#041922' : '#f2f2f2', 'center'); }); txt(g, v.l, W / 2, y + 19, f(500, 13.5), '#d6d6d6', 'center', iw - 140); y += 38; }); y += 16; }
      if (D.mvp) { box(g, m, y, iw, 58, 8, grad(g, m, 0, W - m, 0, [[0, '#14506e'], [0.75, '#0b141f']])); shield(g, D.mvp.id, m + 34, y + 29, 32); txt(g, 'Figura del partido', m + 62, y + 20, f(500, 12), '#a5d7ee'); txt(g, D.mvp.n, m + 62, y + 38, f(700, 16), '#fff', 'left', iw - 150); txt(g, (+D.mvp.rt).toFixed(1), W - m - 18, y + 29, f(700, 24), ac, 'right'); y += 72; }
      D.info.forEach(v => { txt(g, v[0], m + 2, y + 12, f(400, 13), mut); txt(g, v[1], W - m - 2, y + 12, f(600, 13), '#f2f2f2', 'right', iw - 90); y += 26; line(g, [[m, y], [W - m, y]], '#242424'); });
      sign(g, W, H, f(400, 11), '#6f6f6f'); return y + 34;
    },

    /* cronología con los dos equipos a cada lado y barras que crecen desde el centro */
    sofascore(g, W, H, D) {
      const P = PAL.sofascore, m = 12, iw = W - 2 * m, p0 = m + 18, p1 = W - m - 18, f = (w, s) => `${w} ${s}px ${GT}`, gr = '#a4a9b3', sm = W < 520, HC = '#4ccb5f', AC = '#8f97ff'; let y = m;
      box(g, 0, 0, W, H, 0, P.out); box(g, m, m, iw, Math.max(1, H - 2 * m - 20), 16, P.bg);
      if (D.comp) { txt(g, D.comp, W / 2, y + 24, f(500, 13), gr, 'center', iw - 40); line(g, [[m, y + 44], [W - m, y + 44]], P.ln2); y += 44; }
      const cs = sm ? 56 : 68, cx = sm ? 78 : 130, cy = y + 24 + cs / 2; [[D.hid, D.hn, m + cx, 'h', 0], [D.aid, D.an, W - m - cx, 'a', 1]].forEach(([id, n, x, s, i]) => { shield(g, id, x, cy, cs); club2(g, n, x, cy + cs / 2 + 24, f(600, sm ? 13.5 : 15), P.tx, 'center', cx * 2 - 24, 18); if (D.rt) badge(g, D.rt[i], x, cy + cs / 2 + 58, 'sofascore', P, SHIFT.team); });
      const z = sm ? 38 : 48; txt(g, D.hg, W / 2 - 16, cy - 6, f(700, z), D.w === 'a' ? P.off : P.tx, 'right'); txt(g, '-', W / 2, cy - 8, f(600, z * 0.8), P.off, 'center'); txt(g, D.ag, W / 2 + 16, cy - 6, f(700, z), D.w === 'h' ? P.off : P.tx, 'left'); ['Finalizado'].concat(D.sub).forEach((s, i) => txt(g, s, W / 2, cy + 30 + i * 17, f(500, 13), i ? P.tx : gr, 'center', W - 4 * cx + (sm ? 100 : 60))); y = cy + cs / 2 + (D.rt ? 84 : 52);
      const sep = t => { line(g, [[m, y], [W - m, y]], P.ln2); if (t) { txt(g, t, W / 2, y + 22, f(600, 14), P.tx, 'center'); y += 34; } };
      if (D.arch) { sep(); y = para(g, ARCH, W / 2, y + 26, f(400, 13), gr, 'center', iw - 60, 19) + 8; sign(g, W, H, f(400, 11), P.foot); return y + 32; }
      const bar = t => { box(g, p0, y + 3, p1 - p0, 24, 12, '#262b2e'); txt(g, t, W / 2, y + 15, f(600, 12), gr, 'center'); y += 32; };
      if (D.ev.length) { sep('Cronología'); let ht = !D.ev.some(e => e.sc), hs = [0, 0]; D.ev.forEach(e => { if (!ht && minN(e.min) >= 46) { bar(`Entretiempo  ${hs[0]} - ${hs[1]}`); ht = true; } if (e.sc) hs = e.sc; const L = e.s === 'h', d = L ? 1 : -1, x = L ? p0 : p1, a = L ? 'left' : 'right', h = e.d ? 46 : 38, c = y + h / 2; ico(g, e.t, x + d * 10, c - 7, 15, P.tx); txt(g, mi(e), x + d * 10, c + 10, f(500, 11), gr, 'center'); line(g, [[x + d * 30, y + 8], [x + d * 30, y + h - 8]], P.ln); let nx = x + d * 42; if (e.sc) { const t = `${e.sc[0]} - ${e.sc[1]}`, w = meas(g, t, f(700, 14)) + 16; box(g, L ? nx : nx - w, c - 12, w, 24, 6, '#262b2e'); txt(g, t, nx + d * w / 2, c, f(700, 14), P.tx, 'center'); nx += d * (w + 10); } const mw = Math.abs((L ? p1 : p0) - nx) - 20; evName(g, e, nx, c - (e.d ? 8 : 0), f(500, 14.5), P.tx, a, mw); if (e.d) evDet(g, e, nx, c + 10, f(400, 12), gr, a, mw); y += h; }); if (!ht) bar(`Entretiempo  ${hs[0]} - ${hs[1]}`); y += 8; }
      if (D.st.length) { sep('Estadísticas'); const hw = (p1 - p0) / 2 - 5; D.st.forEach(v => { [[v.a, p0, 'left', v.x > v.y, HC], [v.b, p1, 'right', v.y > v.x, AC]].forEach(([s, x, a, top, c]) => { const w = meas(g, s, f(600, 14)) + 16; if (top) box(g, a === 'left' ? x : x - w, y + 1, w, 24, 12, c); txt(g, s, top ? (a === 'left' ? x + w / 2 : x - w / 2) : x + (a === 'left' ? 8 : -8), y + 13, f(600, 14), top ? '#101416' : P.tx, top ? 'center' : a); }); txt(g, v.l, W / 2, y + 13, f(500, 13.5), P.tx, 'center', iw - 150); const p = part(v), q = v.x + v.y > 0; [[W / 2 - 5 - hw, -1, p, v.x >= v.y, HC], [W / 2 + 5, 1, 1 - p, v.y >= v.x, AC]].forEach(([x, d, k, top, c]) => { box(g, x, y + 30, hw, 6, 3, P.track); const w = q ? hw * k : 0; if (w > 1) { g.globalAlpha = top ? 1 : 0.5; box(g, d < 0 ? x + hw - w : x, y + 30, w, 6, 3, c); g.globalAlpha = 1; } }); y += 48; }); y += 4; }
      if (D.mvp) { box(g, p0, y, p1 - p0, 60, 12, '#262b2e'); shield(g, D.mvp.id, p0 + 32, y + 30, 32); txt(g, 'Jugador del partido', p0 + 60, y + 20, f(500, 12), gr); txt(g, D.mvp.n, p0 + 60, y + 39, f(600, 16), P.tx, 'left', p1 - p0 - 140); box(g, p1 - 62, y + 17, 48, 26, 6, '#374df5'); txt(g, `★ ${(+D.mvp.rt).toFixed(1)}`, p1 - 38, y + 30, f(700, 13.5), '#fff', 'center'); y += 72; }
      if (D.info.length) { sep('Información del partido'); D.info.forEach(v => { txt(g, v[0], p0, y + 12, f(400, 13.5), gr); txt(g, v[1], p1, y + 12, f(500, 13.5), P.tx, 'right', p1 - p0 - 100); y += 28; }); }
      sign(g, W, H, f(400, 11), P.foot); return y + m + 26;
    },

    /* bloques con borde, letras pesadas y lima */
    elnine(g, W, H, D) {
      const m = 20, iw = W - 2 * m, sm = W < 520, li = '#ccff00', ln = '#2e2e2e', mut = '#9a9a9a', U = s => String(s).toUpperCase(), f = (w, s) => `${w} ${s}px ${MS}`; let y = 24;
      box(g, 0, 0, W, H, 0, '#080808'); box(g, 0, 0, W, 4, 0, li);
      box(g, m, y, 5, 18, 0, li); txt(g, U(D.comp || 'Resumen del partido'), m + 15, y + 9, f(900, sm ? 11 : 13), '#d6d6d6', 'left', iw - 20, 1.4); y += 34;
      const sw = sm ? 124 : 210, hh = 154, cy = y + 52; box(g, m, y, iw, hh, 0, '#0e0e0e', ln); box(g, m + sw, y, iw - 2 * sw, hh, 0, '#141414', ln);
      [[D.hid, D.hn, m + sw / 2, 'h'], [D.aid, D.an, W - m - sw / 2, 'a']].forEach(([id, n, x, s]) => { shield(g, id, x, cy, sm ? 58 : 66); club2(g, U(n), x, y + 118, f(900, sm ? 12 : 15), D.w && D.w !== s ? mut : '#f5f5f5', 'center', sw - 18, sm ? 15 : 18); });
      const z = sm ? 44 : 58, q = sm ? 14 : 18; txt(g, 'FINAL', W / 2, y + 24, f(900, 10.5), li, 'center', 0, 2.4); txt(g, D.hg, W / 2 - q, y + 74, f(900, z), D.w === 'h' ? li : '#f5f5f5', 'right'); box(g, W / 2 - 6, y + 72, 12, 4, 0, '#52525b'); txt(g, D.ag, W / 2 + q, y + 74, f(900, z), D.w === 'a' ? li : '#f5f5f5', 'left'); D.sub.forEach((s, i) => txt(g, U(s), W / 2, y + 120 + i * 15, f(700, 10), '#d6d6d6', 'center', iw - 2 * sw - 8, 0.4)); y += hh;
      if (D.arch) { y = para(g, ARCH, W / 2, y + 28, f(500, 12.5), mut, 'center', iw - 40, 19) + 8; sign(g, W, H, f(500, 10.5), '#6b6b6b'); return y + 24; }
      const rh = e => e.d ? 42 : 28, hs = s => side(D, s).reduce((t, e) => t + rh(e), 0), bw = iw / 2;
      if (D.ev.length) { const bh = Math.max(hs('h'), hs('a')) + 20; box(g, m, y, iw, bh, 0, '#0e0e0e', ln); line(g, [[W / 2, y], [W / 2, y + bh]], ln); ['h', 'a'].forEach((s, i) => { let yy = y + 10; const x = m + i * bw + 12; side(D, s).forEach(e => { const mf = f(900, 12), nx = x + 24 + Math.max(sm ? 34 : 42, meas(g, mi(e), mf) + 5); ico(g, e.t, x + 7, yy + 13, 14, '#f5f5f5'); txt(g, mi(e), x + 21, yy + 13, mf, li); evName(g, e, nx, yy + 13, f(700, sm ? 12 : 13.5), '#f5f5f5', 'left', x + bw - 20 - nx); if (e.d) evDet(g, e, nx, yy + 29, f(500, sm ? 10 : 11), mut, 'left', x + bw - 20 - nx); yy += rh(e); }); }); y += bh; }
      y += 14; const R = withRt(D); if (R.length) { box(g, m, y, iw, R.length * 40, 0, '#0e0e0e', ln); R.forEach((v, i) => { const c = y + 18, p = part(v); if (i) line(g, [[m, y], [W - m, y]], '#1f1f1f'); txt(g, v.a, m + 14, c, f(900, 16), v.x > v.y ? li : '#f5f5f5'); txt(g, v.b, W - m - 14, c, f(900, 16), v.y > v.x ? li : '#f5f5f5', 'right'); txt(g, U(v.l), W / 2, c, f(700, 10.5), '#b8b8b8', 'center', iw - 140, 1.1); const x = m + 14, w = iw - 28; box(g, x, y + 32, w, 3, 0, '#3a3a3f'); box(g, v.x >= v.y ? x : x + w * p, y + 32, v.x >= v.y ? w * p : w * (1 - p), 3, 0, v.x === v.y ? '#77777d' : li); y += 40; }); y += 14; }
      if (D.mvp) { box(g, m, y, iw, 62, 0, li); txt(g, 'FIGURA DEL PARTIDO', m + 16, y + 20, f(900, 10), '#0a0a0a', 'left', 0, 1.6); txt(g, fit(g, U(D.mvp.n), f(900, sm ? 16 : 20), iw - 120), m + 16, y + 41, f(900, sm ? 16 : 20), '#0a0a0a', 'left', iw - 120); txt(g, (+D.mvp.rt).toFixed(1), W - m - 16, y + 32, f(900, 32), '#0a0a0a', 'right'); y += 76; }
      if (D.info.length) { const c = D.info.length > 1 ? 2 : 1, w = iw / c; D.info.forEach((v, i) => { const wide = c === 2 && i === D.info.length - 1 && i % 2 === 0, x = m + (i % c) * w, yy = y + Math.floor(i / c) * 50; box(g, x, yy, wide ? iw : w, 50, 0, '#0e0e0e', ln); txt(g, U(v[0]), x + 14, yy + 17, f(700, 9.5), mut, 'left', 0, 1.3); txt(g, v[1], x + 14, yy + 34, f(700, 13), '#f5f5f5', 'left', (wide ? iw : w) - 26); }); y += Math.ceil(D.info.length / c) * 50; }
      sign(g, W, H, f(500, 10.5), '#6b6b6b'); return y + 34;
    }
  };
  /** Dibuja el resumen. m = { hid, aid, r, ctx: { comp, glob } } · o = { style, show } · W = ancho */
  C.drawSummary = (m, o, W) => { const D = sumData(m, o.show), f = DRAW[o.style], H = Math.ceil(f(probe, W, 0, D)); return canvas(W, H, g => f(g, W, H, D)); };

  /* ---- ventana y configuración: comparten el panel de opciones y la vista previa ---- */
  const sumText = m => `${m.hn || cn(m.hid)} ${m.r.hg}, ${m.an || cn(m.aid)} ${m.r.ag}.` + ((m.r.goals || []).length ? ' Goles: ' + m.r.goals.map(x => `${x.name} ${x.min}`).join(', ') + '.' : '');
  const sumUI = o => `<label>Estética</label><div class="exp-st sum-st">${Object.entries(SUM).map(([k, x]) => `<button class="exp-s ${o.style === k ? 'on' : ''}" aria-pressed="${o.style === k}" data-a="sum-style" data-v="${k}"><span class="exp-th" style="background:${x.bg};--t:${x.t};--z:${x.z}"><i></i><i></i><i></i></span>${x.n}</button>`).join('')}</div>
    <div class="exp-hd"><label>Datos que salen</label><span class="exp-q"><button class="exp-link" data-a="sum-all" data-v="1">Todos</button><button class="exp-link" data-a="sum-all" data-v="">Ninguno</button></span></div>
    ${SHOW.map(([t, L]) => `<fieldset class="sum-f"><legend>${t}</legend>${L.map(([k, l]) => `<label class="exp-k"><input type="checkbox" data-c="sum-ck" data-k="${k}" ${o.show[k] ? 'checked' : ''} ${(k === 'ast' || k === 'how') && !o.show.goals ? 'disabled' : ''}> ${l}</label>`).join('')}</fieldset>`).join('')}`;
  const sumDraw = root => {
    const x = root._sum, pv = $('.sum-pv', root); if (!x || !root.isConnected) return; try { const W = pv.clientWidth < 500 ? 420 : 680; x.cv = C.drawSummary(x.m, sumOpts(), W); x.cv.style.width = W + 'px'; x.cv.setAttribute('role', 'img'); x.cv.setAttribute('aria-label', sumText(x.m)); pv.replaceChildren(x.cv); } catch (e) { x.cv = null; C.oops(e); }
    root.querySelectorAll('[data-a=sum-copy],[data-a=sum-save]').forEach(b => { b.disabled = !x.cv; });
  };
  /** Se dibuja enseguida y otra vez cuando terminan de cargar los escudos y las tipografías */
  const sumMount = (root, m) => { root._sum = { m }; $('.sum-ui', root).innerHTML = sumUI(sumOpts()); sumDraw(root); loadCrests([m.hid, m.aid]).then(() => sumDraw(root)); loadFonts().then(() => sumDraw(root)); };
  const sumSet = (el, f) => { const root = el.closest('.sum-w'), o = sumOpts(); f(o); C.save(); $('.sum-ui', root).innerHTML = sumUI(o); sumDraw(root); return root; };
  /* ================= Mejor 11 =================
     Cada estética: tamaño de la cancha (w × h), v = vertical, dep = a qué altura va cada línea, s = tamaño del jugador,
     cp y rp = dónde van el escudo chico y la puntuación (en tamaños de jugador desde el centro), def = opciones de fábrica */
  const XIS = {
    og: { n: 'Original', th: ['#1f7a3a', '#ffffff', '#4fa8ff'], w: 560, h: 747, v: 1, dep: [0.1, 0.32, 0.57, 0.83], s: 66, m: [24, 24], side: 470, cp: [0.46, 0.4], rp: [-0.5, 0.4], nf: '700 14px ' + SY, pill: 'rgba(0,0,0,.68)', tx: '#fff', def: { rep: 'circle', rt: true, crest: false, club: false, marks: false, head: true } },
    foto: { n: 'Césped', th: ['#6f9a3c', '#ffffff', '#3d4346'], w: 1120, h: 620, dep: [0.1, 0.325, 0.585, 0.84], s: 78, m: [0, 0], cp: [0.46, 0.34], clubTop: 1, full: 1, nf: '700 13.5px ' + RB, cf: '700 12.5px ' + RB, pill: 'rgba(58,64,66,.9)', tx: '#fff', def: { rep: 'crest', rt: true, crest: false, club: true, marks: true, head: false } },
    promiedos: { n: 'Promiedos', th: ['#163629', '#ffffff', '#6faa54'], w: 1040, h: 560, dep: [0.07, 0.3, 0.57, 0.84], s: 66, m: [40, 40], cp: [0.5, -0.3], rp: [0.52, 0.38], nf: '400 15px ' + RB, tx: '#fff', def: { rep: 'kit', rt: true, crest: false, club: false, marks: false, head: true } },
    cll: { n: 'Cancha Llena', th: ['#262626', '#ffffff', '#4a4a4a'], w: 660, h: 820, v: 1, dep: [0.1, 0.34, 0.6, 0.85], s: 78, m: [24, 24], cp: [0.5, -0.3], rp: [0, 0.6], nf: '700 15px ' + IT, pill: 'rgba(20,20,20,.94)', tx: '#fff', def: { rep: 'kit', rt: true, crest: false, club: false, marks: false, head: true } },
    sofascore: { n: 'Sofascore', th: ['#171c1f', '#ecedef', '#00adc4'], w: 660, h: 790, v: 1, half: 1, dep: [0.115, 0.36, 0.62, 0.88], s: 86, m: [24, 24], cp: [0.5, 0.32], rp: [-0.52, 0.32], nf: '500 16px ' + GT, tx: '#ecedef', def: { rep: 'circle', rt: true, crest: true, club: false, marks: false, head: true } },
    elnine: { n: 'ElNine', th: ['#12361c', '#f5f5f5', '#ccff00'], w: 1060, h: 580, dep: [0.07, 0.3, 0.56, 0.83], s: 70, m: [20, 20], cp: [-0.52, 0.34], rp: [0.88, 0], up: 1, nf: '700 12px ' + MS, tx: '#fff', def: { rep: 'kit', rt: true, crest: false, club: false, marks: false, head: true } }
  };
  /** Opciones del mejor 11. Cada estética guarda las suyas, para que al elegirla se vea como el original */
  const xiOpts = () => { const o = C.db.set.xi = C.db.set.xi || { style: 'foto' }; o.by = o.by || {}; if (!XIS[o.style]) o.style = 'foto'; const x = o.by[o.style] = Object.assign({}, XIS[o.style].def, o.by[o.style]); if (!['circle', 'kit', 'crest'].includes(x.rep)) x.rep = XIS[o.style].def.rep; return o; };
  const SHIRT = new Path2D('M35 4Q50 17 65 4L80 8Q87 10 90 16L101 35L84 45L78 35L78 92Q78 96 74 96L26 96Q22 96 22 92L22 35L16 45L-1 35L10 16Q13 10 20 8Z'), SLEEVES = new Path2D('M20 8L22 35L16 45L-1 35L10 16Q13 10 20 8ZM80 8L78 35L84 45L101 35L90 16Q87 10 80 8ZM35 4Q50 17 65 4L61 2.800Q50 11 39 2.800Z');
  /** Mismas franjas que C.kitBg, dibujadas dentro de un cuadrado de 100 × 100 */
  const stripes = (g, k) => { const a = (k.ang || 0) * Math.PI / 180, L = 102 * (Math.abs(Math.sin(a)) + Math.abs(Math.cos(a))), w = L / k.cols.length; g.save(); g.translate(50, 50); g.rotate(a - Math.PI / 2); k.cols.forEach((c, i) => { g.fillStyle = c; g.fillRect(-L / 2 + i * w - 0.3, -110, w + 0.6, 220); }); g.restore(); };
  /** El jugador: círculo, camiseta o escudo, con centro en (cx, cy) */
  const xiMan = (g, p, rep, cx, cy, s) => {
    if (rep === 'crest' && C.club(p.c)) return crest(g, p.c, cx, cy, s);
    const c = C.club(p.c) || {}, col = (c.colors || []).length ? c.colors : ['#888888', '#ffffff'], a = col[0], b = col[1] || '#ffffff', kit = C.kitOf(c), shape = rep === 'kit' ? SHIRT : new Path2D('M50 3A47 47 0 1 0 50 97A47 47 0 1 0 50 3Z');
    g.save(); g.translate(cx - s / 2, cy - s / 2); g.scale(s / 100, s / 100); g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = s / 6; g.shadowOffsetY = s / 14; g.fillStyle = a; g.fill(shape); g.restore();
    g.save(); g.clip(shape); if (kit) stripes(g, kit); else { g.fillStyle = a; g.fillRect(-5, -5, 110, 110); if (rep === 'kit') { g.fillStyle = b; g.fill(SLEEVES); } } g.restore();
    g.lineJoin = 'round'; g.lineWidth = rep === 'kit' ? 2.5 : 7; g.strokeStyle = rep === 'kit' ? (dark(a) ? 'rgba(255,255,255,.55)' : 'rgba(0,0,0,.4)') : b; g.stroke(shape);
    const q = (c.players || []).find(x => x.name === p.n), n = q && q.num; if (n) { const lt = dark(kit ? kit.cols[Math.floor(kit.cols.length / 2)] : a); g.font = '900 38px ' + IT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = lt ? 'rgba(0,0,0,.55)' : 'rgba(255,255,255,.75)'; g.strokeText(n, 50, rep === 'kit' ? 55 : 53); g.fillStyle = lt ? '#fff' : '#111'; g.fillText(n, 50, rep === 'kit' ? 55 : 53); }
    g.restore();
  };
  /** Líneas de la cancha. Se dibuja acostada, con el arco propio a la izquierda; v la para con el arco abajo. half = solo media cancha */
  const field = (g, w, h, S, c, lw) => {
    const L = S.v ? h : w, D = S.v ? w : h, R = (x, y, a, b) => g.strokeRect(x, y, a, b), bd = L * (S.half ? 0.15 : 0.155), bw = D * 0.56, sd = L * 0.055, sw = D * 0.26, r = D * (S.half ? 0.2 : 0.16), sp = L * 0.105, arc = Math.acos(Math.min(1, (bd - sp) / r));
    g.save(); if (S.v) { g.translate(0, h); g.rotate(-Math.PI / 2); } g.strokeStyle = c; g.lineWidth = lw; R(0, 0, L, D);
    const end = () => { R(0, (D - bw) / 2, bd, bw); R(0, (D - sw) / 2, sd, sw); g.beginPath(); g.arc(sp, D / 2, r, -arc, arc); if (!S.half) g.stroke(); };
    end(); if (S.half) { g.beginPath(); g.arc(L, D / 2, r, Math.PI / 2, Math.PI * 1.5); g.stroke(); } else { line(g, [[L / 2, 0], [L / 2, D]], c, lw); g.beginPath(); g.arc(L / 2, D / 2, r, 0, 7); g.stroke(); g.save(); g.translate(L, D); g.rotate(Math.PI); end(); g.restore(); }
    g.restore();
  };
  let GRASS = null;
  /** Césped de la estética de la foto: manchas suaves y miles de hojitas. Se genera una sola vez */
  const grass = () => { if (GRASS) return GRASS; const W = 1120, H = 620, cv = document.createElement('canvas'), k = 2; cv.width = W * k; cv.height = H * k; const g = cv.getContext('2d'); let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; g.scale(k, k); g.fillStyle = '#6b9739'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 150; i++) { const x = r() * W, y = r() * H, q = 40 + r() * 130, d = g.createRadialGradient(x, y, 0, x, y, q), c = ['92,138,42', '150,172,84', '70,116,34', '168,178,104'][i % 4]; d.addColorStop(0, 'rgba(' + c + ',.4)'); d.addColorStop(1, 'rgba(' + c + ',0)'); g.fillStyle = d; g.fillRect(x - q, y - q, q * 2, q * 2); }
    ['rgba(46,84,20,.42)', 'rgba(186,206,112,.32)', 'rgba(96,142,44,.5)', 'rgba(214,220,150,.2)'].forEach(c => { g.strokeStyle = c; g.lineWidth = 0.9; g.beginPath(); for (let i = 0; i < 17000; i++) { const x = r() * W, y = r() * H, a = r() * 6.28, l = 2 + r() * 5; g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); } g.stroke(); });
    return GRASS = cv; };
  const bands = (g, w, h, v, n, a, b) => { for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? b : a; if (v) g.fillRect(0, i * h / n, w, h / n + 0.5); else g.fillRect(i * w / n, 0, w / n + 0.5, h); } };
  /* fondo de la imagen y título: (g, ancho, alto, título, alto del título) · cancha: (g, ancho, alto) */
  const XIBG = {
    og: (g, W, H, t) => { box(g, 0, 0, W, H, 0, grad(g, 0, 0, W, H, [[0, '#17335f'], [0.55, '#0d1b36'], [1, '#070d1c']])); if (t != null) { trophy(g, 46, 45, 34, '#ffd24a'); head1(g, t || 'Mejor 11', 76, 45, 27, q => '800 ' + q + 'px ' + SY, '#fff', 'left', W - 250); if (t) txt(g, 'Mejor 11', W - 24, 45, '700 16px ' + SY, '#a9d0ff', 'right'); } },
    foto: (g, W, H, t, hh) => { if (t != null) { box(g, 0, 0, W, hh, 0, '#2b3133'); txt(g, 'MEJOR 11', 24, hh / 2, '700 15px ' + RB, '#b9d48a', 'left', 0, 1.5); head1(g, t.toUpperCase(), W - 24, hh / 2, 24, q => '700 ' + q + 'px ' + RC, '#fff', 'right', W - 180); } },
    promiedos: (g, W, H, t) => { BG.promiedos(g, W, H, PAL.promiedos); box(g, 18, 18, W - 36, H - 52, 8, '#0a2b1d'); if (t != null) { head1(g, 'MEJOR 11' + (t ? ' · ' + t.toUpperCase() : ''), 34, 42, 21, q => '700 ' + q + 'px ' + RC, '#fff', 'left', W - 68); line(g, [[18, 66], [W - 18, 66]], '#60756c'); } },
    cll: (g, W, H, t) => { box(g, 0, 0, W, H, 0, '#000'); if (t != null) { txt(g, 'MEJOR 11', W / 2, 26, '700 13px ' + IT, '#9a9a9a', 'center', 0, 2); head1(g, t, W / 2, 52, 25, q => '700 ' + q + 'px ' + IT, '#fff', 'center', W - 48); } },
    sofascore: (g, W, H, t) => { box(g, 0, 0, W, H, 0, '#0b0e0f'); box(g, 10, 10, W - 20, H - 44, 16, '#171c1f'); if (t != null) { txt(g, 'Mejor 11', W / 2, 34, '600 20px ' + GT, '#ecedef', 'center'); head1(g, t, W / 2, 60, 15, q => '500 ' + q + 'px ' + GT, '#a4a9b3', 'center', W - 60); } },
    elnine: (g, W, H, t) => { box(g, 0, 0, W, H, 0, '#080808'); box(g, 0, 0, W, 4, 0, '#ccff00'); if (t != null) { txt(g, 'MEJOR 11', 24, 41, '900 16px ' + MS, '#ccff00', 'left', 0, 2); head1(g, t.toUpperCase(), W - 24, 41, 20, q => '900 ' + q + 'px ' + MS, '#f5f5f5', 'right', W - 200, 1); } }
  }, XIPITCH = {
    og: (g, w, h, S) => { g.save(); g.beginPath(); g.roundRect(0, 0, w, h, 12); g.clip(); bands(g, w, h, 1, 14, '#237f3e', '#1f7a3a'); g.restore(); g.save(); g.translate(8, 8); field(g, w - 16, h - 16, S, 'rgba(255,255,255,.45)', 3); g.restore(); },
    foto: (g, w, h, S) => { const [ax, ay] = S.v ? [14, 40] : [40, 14], fw = w - ax * 2, fh = h - ay * 2; g.drawImage(grass(), 0, 0, w, h); g.save(); g.translate(ax, ay); field(g, fw, fh, S, 'rgba(255,255,255,.82)', 5); g.strokeStyle = 'rgba(255,255,255,.82)'; g.lineWidth = 4; if (S.v) [-12, fh].forEach(y => g.strokeRect(fw * 0.43, y, fw * 0.14, 12)); else [-12, fw].forEach(x => g.strokeRect(x, fh * 0.43, 12, fh * 0.14)); g.restore(); },
    promiedos: (g, w, h, S) => { g.save(); g.beginPath(); g.roundRect(0, 0, w, h, 8); g.clip(); bands(g, w, h, 0, 20, '#183527', '#234134'); g.restore(); field(g, w, h, S, '#60756c', 1.5); },
    cll: (g, w, h, S) => { bands(g, w, h, 1, 14, '#2b2b2b', '#1a1a1a'); g.save(); g.translate(12, 12); field(g, w - 24, h - 24, S, '#4a4a4a', 4); g.restore(); },
    sofascore: (g, w, h, S) => field(g, w, h, S, '#3a4044', 2),
    elnine: (g, w, h, S) => { bands(g, w, h, 0, 16, '#12371c', '#164022'); g.save(); g.translate(14, 14); field(g, w - 28, h - 28, S, 'rgba(176,196,178,.5)', 4); g.restore(); }
  };
  const xiRt = (g, st, v, x, y, s) => {
    const t = v.toFixed(1), q = v + SHIFT.player;
    if (st === 'promiedos') { box(g, x - 14, y - 14, 28, 28, 14, '#0a2b1d', '#fff', 1.5); return txt(g, t, x, y, '700 12.5px ' + RB, '#fff', 'center'); }
    if (st === 'cll') { box(g, x - 19, y - 11, 38, 22, 4, '#5a5a5a', '#111', 2); return txt(g, t, x, y, '700 14px ' + IT, '#fff', 'center'); }
    if (st === 'elnine') { box(g, x - 22, y - 14, 44, 28, 5, q < 6 ? '#d13434' : q < 7 ? '#c98a12' : q < 7.5 ? '#5f9f14' : '#1c9e4b'); return txt(g, t, x, y, '900 17px ' + MS, '#fff', 'center'); }
    const so = st === 'sofascore', w = so ? 36 : 34, h = so ? 34 : 24; box(g, x - w / 2, y - h / 2, w, h, so ? 2 : 7, ratCol(q), so ? null : 'rgba(0,0,0,.45)', 1.5); txt(g, t, x, y, so ? '600 18px ' + GT : '800 14px ' + SY, '#fff', 'center');
  };
  /** Nombre del jugador (con sus premios) y, si se pide, el del club. En el césped la puntuación va pegada al nombre */
  const xiName = (g, S, st, p, o, x, y, max) => {
    const U = q => S.full || S.up ? q.toUpperCase() : q, mk = o.marks && p.marks ? ' ' + p.marks : '', seg = st === 'foto' && o.rt && p.rn ? Tn.avgRt(p).toFixed(1) : '', sw = seg ? 34 : 0, room = max - sw - 12 - (mk ? meas(g, mk, S.nf) : 0), n = fit(g, U(S.full ? p.n : C.shortName(p.n, p.nat)), S.nf, room), cf = S.cf || S.nf.replace(/^\d+ [\d.]+px/, '500 12px');
    const row = (t, f, c, yy, sg, lim) => { const w = Math.min(meas(g, t, f), lim) + (S.pill ? 12 : 0), h = 20, x0 = x - (w + (sg ? sw : 0)) / 2; if (S.pill) box(g, x0, yy - h / 2, w, h, st === 'foto' ? 0 : 4, S.pill); else { g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = 4; } txt(g, t, x0 + w / 2, yy, f, c, 'center', lim); g.shadowBlur = 0; g.shadowColor = 'transparent'; if (sg) { box(g, x0 + w, yy - h / 2, sw, h, 0, ratCol(+sg + SHIFT.player)); txt(g, sg, x0 + w + sw / 2, yy, S.nf, '#fff', 'center'); } };
    const one = yy => row(n + mk, S.nf, S.tx, yy, seg, max - sw - 12), two = yy => row(cn(p.c), cf, S.pill ? '#e8eaea' : 'rgba(255,255,255,.72)', yy, '', max - 12);
    if (!o.club) one(y); else if (S.clubTop) { two(y); one(y + 23); } else { one(y); two(y + (S.pill ? 21 : 18)); }
  };
  /** Dibuja el mejor 11. p = { title, xi } (xi sale de Tn.bestXI) · o = { style, rep, crest, rt, club, marks, head } */
  C.drawXI = (p, o) => {
    /* o.ori ('v' | 'h') da vuelta la cancha de la estética: se intercambian ancho y alto */
    const st = o.style, S0 = XIS[st], S = o.ori && (o.ori === 'v') !== !!S0.v ? Object.assign({}, S0, { v: o.ori === 'v' ? 1 : 0, w: o.ori === 'h' ? Math.round(S0.w * 16 / 9) : S0.h, h: S0.w }) : S0, hh = o.head ? { foto: 56, promiedos: 52, cll: 60, sofascore: 64, elnine: 48, og: 52 }[st] : 0, foot = st === 'foto' ? 0 : 30, [mx, my] = S.m, W = S.w + mx * 2 + (S.side || 0), H = S.h + my * (st === 'foto' ? 0 : 2) + hh + foot - (st === 'foto' ? 0 : 12), py = my + hh;
    return canvas(W, H, g => {
      XIBG[st](g, W, H, o.head ? p.title : null, hh); g.save(); g.translate(mx, py); XIPITCH[st](g, S.w, S.h, S);
      C.POS.forEach((k, i) => { const L = p.xi[k] || [], n = L.length, across = S.v ? S.w : S.h, along = S.v ? S.h : S.w;
        L.forEach((q, j) => { const a = (across - (S.v ? 0 : 20)) * (j + 0.5) / n, d = along * S.dep[i], x = S.v ? a : d, y = (S.v ? along - d : a) - (o.club ? 20 : 8) + (st === 'foto' ? 4 : 0), s = S.s;
          xiMan(g, q, o.rep, x, y, s); if (o.crest && o.rep !== 'crest') crest(g, q.c, x + S.cp[0] * s, y + S.cp[1] * s, s * 0.44); if (o.rt && q.rn && S.rp) xiRt(g, st, Tn.avgRt(q), x + S.rp[0] * s, y + S.rp[1] * s, s);
          xiName(g, S, st, q, o, x, y + s / 2 + (st === 'cll' && o.rt ? 29 : 17), S.v ? Math.min(190, S.w / n - 4) : 200); }); });
      g.restore();
      if (S.side) { const L = C.POS.flatMap(k => p.xi[k] || []), x = mx + S.w + 26, r = W - 26, rh = S.h / 11; L.forEach((q, i) => { const y = py + (i + 0.5) * rh; if (i) line(g, [[x, y - rh / 2], [r, y - rh / 2]], 'rgba(255,255,255,.12)'); crest(g, q.c, x + 20, y, 38); const v = o.rt && q.rn ? Tn.avgRt(q) : 0, nm = o.marks && q.marks ? ' ' + q.marks : '', mw = r - x - 52 - (v ? 56 : 0), nf = '700 18px ' + SY; txt(g, fit(g, q.n, nf, mw - (nm ? meas(g, nm, nf) : 0)) + nm, x + 52, y - 11, nf, '#fff', 'left', mw); txt(g, [cn(q.c), q.pos, q.nat && C.natName(q.nat)].filter(Boolean).join(' · '), x + 52, y + 13, '500 13.5px ' + SY, '#a9bddb', 'left', mw); if (v) { box(g, r - 44, y - 15, 44, 30, 8, ratCol(v + SHIFT.player)); txt(g, v.toFixed(1), r - 22, y, '800 17px ' + SY, '#fff', 'center'); } }); }
      if (st === 'foto') { g.shadowColor = '#000'; g.shadowBlur = 4; txt(g, SIGN, W - 52, H - 26, '500 11px ' + RB, 'rgba(255,255,255,.85)', 'right'); g.shadowBlur = 0; } else txt(g, SIGN, W / 2, H - 16, '500 11px ' + RB, 'rgba(255,255,255,.5)', 'center');
    });
  };
  const XIREP = [['circle', 'Círculo', '<circle cx="12" cy="12" r="8.5"/>'], ['kit', 'Camiseta', '<path d="M8.5 3.500Q12 6.5 15.5 3.500L21.5 8L18.5 11.500L17 10.300V20.500H7V10.300L5.5 11.500L2.5 8Z"/>'], ['crest', 'Escudo', '<path d="M4.5 4H19.500V12Q19.5 18 12 21Q4.5 18 4.5 12Z"/>']];
  /** Ventana para exportar un mejor 11: { title, stats } */
  C.exportXI = async ({ title, stats }) => {
    const xi = Tn.bestXI({ stats }), L = Object.values(xi).flat(), all = Object.values(stats), o = xiOpts(); let cv = null, ready = false;
    if (!L.length) { C.toast('Todavía no hay estadísticas'); return; }
    [['g', '⚽'], ['a', '🎯'], ['mvp', '⭐']].forEach(([k, ic]) => { const top = Math.max(...all.map(s => s[k] || 0)); if (top > 0) L.forEach(p => { if (p[k] === top) p.marks = (p.marks || '') + ic; }); });
    const ov = C.modal('', 'xl exp xi', () => C.save()), now = () => xiOpts().by[o.style], ck = (k, l, off) => '<label class="exp-k"><input type="checkbox" data-c="xi-ck" data-k="' + k + '" ' + (now()[k] ? 'checked' : '') + (off ? ' disabled' : '') + '> ' + l + '</label>'; const { A, I } = C.local(ov);
    const ui = () => { const x = now(); $('.exp-ui', ov).innerHTML = `<label>Estética</label><div class="exp-st">${Object.entries(XIS).map(([k, s]) => `<button class="exp-s ${o.style === k ? 'on' : ''}" aria-pressed="${o.style === k}" data-a="xi-style" data-v="${k}"><svg class="xi-th" viewBox="0 0 90 42" aria-hidden="true"><rect width="90" height="42" rx="6" fill="${s.th[0]}"/><g fill="none" stroke="${s.th[1]}" opacity=".3"><path d="M45 0V42"/><circle cx="45" cy="21" r="8"/></g><g fill="${s.th[1]}">${[[12, 21], [32, 8], [32, 21], [32, 34], [57, 12], [57, 30], [77, 21]].map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="3.6"/>`).join('')}</g><circle cx="77" cy="21" r="3.6" fill="${s.th[2]}"/></svg>${s.n}</button>`).join('')}</div>
        <label>Cada jugador se ve como</label><div class="exp-st">${XIREP.map(([k, n, d]) => `<button class="exp-s xi-rep ${x.rep === k ? 'on' : ''}" aria-pressed="${x.rep === k}" data-a="xi-rep" data-v="${k}"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true">${d}</svg>${n}</button>`).join('')}</div>
        <label>Cancha</label><div class="exp-st">${[['v', 'Vertical', '<rect x="6.5" y="2.5" width="11" height="19" rx="1.5"/><path d="M6.5 12H17.5"/><circle cx="12" cy="12" r="2.2"/>'], ['h', 'Horizontal', '<rect x="2.5" y="6.5" width="19" height="11" rx="1.5"/><path d="M12 6.5V17.5"/><circle cx="12" cy="12" r="2.2"/>']].map(([k, n, d]) => { const on = (x.ori || (XIS[o.style].v ? 'v' : 'h')) === k; return `<button class="exp-s xi-rep ${on ? 'on' : ''}" aria-pressed="${on}" data-a="xi-ori" data-v="${k}"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true">${d}</svg>${n}</button>`; }).join('')}</div>
        <div class="xi-cks">${ck('crest', 'Agregar el escudo del club', x.rep === 'crest')}${ck('rt', 'Puntuación')}${ck('club', 'Nombre del club')}${ck('marks', 'Premios: ⚽ goleador, 🎯 más asistencias, ⭐ más MVP')}${ck('head', 'Título')}</div>
        <div class="exp-sub ${x.head ? 'open' : ''}" ${x.head ? '' : 'inert'}><div><input data-i="xi-title" value="${esc(title)}" aria-label="Título" style="width:100%"></div></div><p class="mut sm-t">Cada estética recuerda sus propias opciones.</p>`; };
    const draw = () => { if (!ready || !ov.isConnected) return; try { cv = C.drawXI({ title, xi }, Object.assign({ style: o.style }, now())); } catch (e) { cv = null; console.error(e); C.toast('No se pudo dibujar la imagen'); } if (cv) { cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Mejor 11: ' + L.map(p => p.n).join(', ')); } $('.exp-pv', ov).replaceChildren(cv || ''); $('#exp-sz', ov).textContent = cv ? cv.width + ' × ' + cv.height + ' px' : ''; ov.querySelectorAll('.exp-act button').forEach(b => { b.disabled = !cv; }); };
    ov.querySelector('.md').innerHTML = '<h3>🖼️ Exportar mejor 11' + C.xBtn + '</h3><div class="exp-w"><div class="exp-ui"></div><div class="exp-r"><div class="exp-act"><span class="mut sm-t" id="exp-sz"></span><button data-a="img-copy" disabled>📋 Copiar</button><button class="pri" data-a="img-save" disabled>💾 Guardar PNG</button></div><div class="exp-pv"><span class="mut">Preparando escudos y tipografías…</span></div></div></div>'; ui();
    const both = sel => { ui(); draw(); $(sel, ov).focus({ preventScroll: true }); };
    A['xi-style'] = e => { o.style = e.dataset.v; both('[data-a=xi-style].on'); }; A['xi-rep'] = e => { now().rep = e.dataset.v; both('[data-a=xi-rep].on'); }; A['xi-ori'] = e => { now().ori = e.dataset.v; both('[data-a=xi-ori].on'); };
    I['xi-ck'] = e => { const k = e.dataset.k; now()[k] = e.checked; if (k === 'head') { const s = $('.exp-sub', ov); s.classList.toggle('open', e.checked); s.inert = !e.checked; } draw(); }; I['xi-title'] = e => { title = e.value; draw(); };
    A['img-copy'] = () => copyCv(cv); A['img-save'] = () => saveCv(cv, 'mejor-11-' + o.style + '-' + title);
    await Promise.all([loadFonts(), loadCrests(L.map(p => p.c))]); ready = true; draw();
  };
  /** La gala en una imagen, con los mismos estilos y colores de las demás */
  C.drawGala = (s, g, o) => {
    const st = o.style, P = palette(st, customBg(o)), L = C.galaDe(g), M = 30, G = 18, W = 1080, cw = (W - M * 2 - G) / 2, ch = 172, y0 = 104, H = y0 + Math.ceil(L.length / 2) * (ch + G) + 26, B = st === 'sofascore' ? GT : CAPS[st] && st !== 'promiedos' ? MS : RB;
    return canvas(W, H, c => { poster(c, W, H, o, P, s.name);
      L.forEach((z, i) => { const x = M + i % 2 * (cw + G), y = y0 + (i >> 1) * (ch + G), solo = i === L.length - 1 && !(i % 2) ? cw * 2 + G : cw; box(c, x, y, solo, ch, 12, panelOf(st, P), z.k === 'ju' ? '#e8b931' : P.ln2, z.k === 'ju' ? 3 : 1); txt(c, cased(st, z.t), x + 20, y + 26, `700 14px ${B}`, z.k === 'ju' ? '#e8b931' : P.hd);
        const pa = z.k === 'pa', tx = x + (pa ? 20 : 100), mw = solo - (pa ? 40 : 120); if (pa) { crest(c, z.x.h, x + 48, y + 72, 52); crest(c, z.x.a, x + solo - 48, y + 72, 52); txt(c, `${z.x.hg} - ${z.x.ag}`, x + solo / 2, y + 60, TF[st](34), P.tx, 'center'); head1(c, `${cn(z.x.h)} y ${cn(z.x.a)}`, x + solo / 2, y + 90, 16, q => `600 ${q}px ${B}`, P.tx, 'center', solo - 170); }
        else { crest(c, z.x.c, x + 54, y + 76, 60); head1(c, z.x.n, tx, y + 64, 24, TF[st], P.tx, 'left', mw); txt(c, cn(z.x.c), tx, y + 92, `600 15px ${B}`, P.mut, 'left', mw); }
        para(c, z.d + '.', x + 20, y + 126, `500 14.5px ${B}`, P.tx, 'left', solo - 40, 21, 2); }); });
  };
  C.exportGala = async (s, g) => {
    const o = options(), title = `Gala de la temporada ${C.tempo(s, g.s).replace(/^T/, '')}`; let cv = null, ok = false; const ov = C.modal('', 'xl exp', () => C.save()), { A } = C.local(ov);
    const ui = () => { $('.exp-ui', ov).innerHTML = `<label>Estilo</label><div class="exp-st">${STY.map(([k, n]) => { const P = palette(k, toHex(o.bg[k])), r = P.rows || [P.bg, P.bg]; return `<button class="exp-s ${o.style === k ? 'on' : ''}" aria-pressed="${o.style === k}" data-a="gi-st" data-v="${k}"><span class="exp-th" style="background:${P.bg};--t:${P.tx};--z:${P.ac};--r:${r[0]}"><i></i><i></i><i></i></span>${n}</button>`; }).join('')}</div>`; };
    const draw = () => { if (!ok || !ov.isConnected) return; cv = C.drawGala(s, g, Object.assign({}, o, { title, logo: null })); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', C.galaDe(g).map(z => `${z.t}: ${C.galaTxt(z)}`).join('. ')); $('.exp-pv', ov).replaceChildren(cv); $('#exp-sz', ov).textContent = `${cv.width} × ${cv.height} px`; ov.querySelectorAll('.exp-act button').forEach(b => { b.disabled = false; }); };
    $('.md', ov).innerHTML = `<h3>🖼️ Exportar la gala${C.xBtn}</h3><div class="exp-w"><div class="exp-ui"></div><div class="exp-r"><div class="exp-act"><span class="mut sm-t" id="exp-sz"></span><button data-a="img-copy" disabled>📋 Copiar</button><button class="pri" data-a="img-save" disabled>💾 Guardar PNG</button></div><div class="exp-pv"><span class="mut">Preparando escudos y tipografías…</span></div></div></div>`; ui();
    A['gi-st'] = e => { o.style = e.dataset.v; ui(); draw(); $('[data-a=gi-st].on', ov).focus({ preventScroll: true }); }; A['img-copy'] = () => copyCv(cv); A['img-save'] = () => saveCv(cv, `gala-${s.name}-${C.tempo(s, g.s)}`);
    await Promise.all([loadFonts(), loadCrests(C.galaDe(g).flatMap(z => z.k === 'pa' ? [z.x.h, z.x.a] : [z.x.c]))]); ok = true; draw();
  };
  A['tv-xi-img'] = () => { const T = C.arg.T; C.exportXI({ title: T.name + ' ' + T.season, stats: T.stats || {} }); };
  A['sum-style'] = el => { const v = el.dataset.v; $(`.exp-s[data-v=${v}]`, sumSet(el, o => { o.style = v; })).focus({ preventScroll: true }); };
  A['sum-all'] = el => { const v = !!el.dataset.v; $(`[data-a=sum-all][data-v="${el.dataset.v}"]`, sumSet(el, o => { for (const k in o.show) o.show[k] = v; })).focus({ preventScroll: true }); };
  I['sum-ck'] = el => { const k = el.dataset.k, v = el.checked; $(`[data-k=${k}]`, sumSet(el, o => { o.show[k] = v; })).focus({ preventScroll: true }); };
  A['sum-cfg'] = el => { const root = el.closest('.sum-w'), on = root.classList.toggle('open'); el.setAttribute('aria-expanded', on); sumDraw(root); };
  A['sum-copy'] = el => copyCv(el.closest('.sum-w')._sum.cv);
  A['sum-save'] = el => { const { m, cv } = el.closest('.sum-w')._sum; saveCv(cv, `resumen-${cn(m.hid)}-${m.r.hg}-${m.r.ag}-${cn(m.aid)}`); };
  /** Torneo, fecha y resultado global de un partido, para el resumen */
  C.matchCtx = (T, st, M, r) => { const n = Tn.nRounds(st); let i = 0; while (i < n && !Tn.roundMatches(st, i).some(x => x && x.id === M.id)) i++; const l1 = C.web.leg1(st, M); return { comp: `${T.name} ${T.season}${i < n ? ' · ' + C.web.roundName(st, i) : ''}`, glob: l1 ? [r.hg + l1.ag, r.ag + l1.hg] : null, T: T.id, mid: M.id }; };
  C.matchCard = (hid, aid, r, ctx) => {
    const T = ctx && ctx.mid && C.db.tourns.find(t => t.id === ctx.T), rama = T && T.sys && T.comp ? `<button data-a="pm-rama" data-t="${T.id}" data-mid="${ctx.mid}">🔀 ¿Y si…?</button>` : '';
    const ov = C.modal(`<h3>📸 Resumen del partido${C.xBtn}</h3><div class="sum-w exp"><div class="sum-act"><button data-a="sum-cfg" aria-expanded="false">🎨 Personalizar</button>${rama}<span class="sp"></span><button data-a="sum-copy">📋 Copiar</button><button class="pri" data-a="sum-save">💾 Exportar imagen</button></div><div class="sum-b"><div class="sum-ui"></div><div class="sum-pv"></div></div></div>`, 'w');
    sumMount($('.sum-w', ov), { hid, aid, r, ctx });
  };
  /* partido de muestra con todos los datos, para que cada opción se vea en la vista previa */
  const sample = () => {
    const [h, a] = C.db.clubs.filter(c => c.players.length > 10).slice(0, 2), N = ['Rivas', 'Sosa', 'Ferrari', 'Ledesma', 'Acuña', 'Molina'], P = (c, i) => { const L = c ? c.players.filter(p => p.pos !== 'ARQ').sort((x, y) => y.ovr - x.ovr) : []; return (L[i] || { name: N[i] }).name; };
    return { hid: a ? h.id : null, aid: a ? a.id : null, hn: a ? null : 'Local', an: a ? null : 'Visitante', ctx: { comp: 'Liga 2026 · Fecha 12' }, r: { hg: 2, ag: 1, pens: null, goals: [{ min: "17'", s: 'h', name: P(h, 0), ast: P(h, 1), type: 'cabeza' }, { min: "45+2'", s: 'a', name: P(a, 0), type: 'penal' }, { min: "78'", s: 'h', name: P(h, 2), ast: P(h, 0), type: 'larga' }], cards: [{ min: "84'", s: 'a', name: P(a, 3), kind: 'R' }], yl: [["33'", 'h', P(h, 3)], ["61'", 'a', P(a, 2)]], sb: [["66'", 'h', P(h, 4), P(h, 5)], ["70'", 'a', P(a, 4), P(a, 5)]],
      mvp: { name: P(h, 0), club: a ? h.name : 'Local', rt: 8.7, s: 'h' }, att: { tot: 41250 }, stad: a ? h.stadium.name : 'Estadio Central', ref: 'Árbitro de muestra', weather: 'despejado', stats: { h: { poss: 56, shots: 14, sot: 6, corners: 7, fouls: 11, off: 2, y: 1, r: 0 }, a: { poss: 44, shots: 9, sot: 3, corners: 4, fouls: 15, off: 3, y: 1, r: 1 } }, rt: [6.94, 6.31] } };
  };
  C.cfgCards.push(() => `<section class="card sum-card"><h3>📸 Estilo del resumen</h3><p class="mut sm-t">Así se ve la imagen que sale al tocar la camarita después de un partido, o al abrir uno ya jugado. Desde ahí también podés exportarla.</p><div class="sum-w exp open"><div class="sum-b"><div class="sum-ui"></div><div class="sum-pv"></div></div></div></section>`);
  C.sumCfg = () => { const r = $('.sum-card .sum-w'); if (r) sumMount(r, sample()); };
})(globalThis.CLS);

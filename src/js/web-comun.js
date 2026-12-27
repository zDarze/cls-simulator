/* Páginas web: piezas comunes a las estéticas Sofascore, ElNine y Cancha Llena */
(function (C) {
  'use strict';
  const A = C.A, I = C.I, $ = C.$, esc = C.esc, Tn = C.Tourn, W = C.web, crest = W.crest, go = () => C.go(C.scr, C.arg);

  /* ================= Íconos ================= */
  const PATH = {
    left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', down: 'M5 9l7 7 7-7', menu: 'M4 7h16M4 12h16M4 17h16', search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l5 5', plus: 'M12 5v14M5 12h14',
    star: 'M12 3.5l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9L6.700 20l1.100-6L3.400 9.800l6-.8z', ball: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 8l3.800 2.800-1.500 4.400H9.700l-1.500-4.400zM12 3.200V8M20.500 9.500l-4.700 1.300M17.500 19l-3.200-3.800M6.500 19l3.200-3.800M3.500 9.500l4.700 1.300',
    cup: 'M8 4h8v6a4 4 0 01-8 0zM8 5H4v2a4 4 0 004 4M16 5h4v2a4 4 0 01-4 4M12 14v4M8 20h8', shield: 'M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z', globe: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
    full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', users: 'M9 5a3.500 3.500 0 100 7 3.500 3.500 0 000-7zM3 20c0-4 2.500-6 6-6s6 2 6 6M16 5.500a3.500 3.500 0 010 6.500M17.500 14.500c2.300.700 3.500 2.700 3.500 5.500', gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4', bus: 'M5 5h14v11H5zM5 11h14M8 16v3M16 16v3', play: 'M8 5.500v13l10.500-6.500z',
    sound: 'M4 10v4h4l5 4V6L8 10zM16.500 9a4 4 0 010 6M19 6.500a8 8 0 010 11', mute: 'M4 10v4h4l5 4V6L8 10zM17 10l4 4M21 10l-4 4', moon: 'M20 14A8.500 8.500 0 0110 4a8.500 8.500 0 1010 10z', sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400',
    pal: 'M12 3a9 9 0 100 18c1.500 0 2-1 2-2 0-1.500 1-2 2.500-2H18a3 3 0 003-3.500C20.500 7 17 3 12 3zM7.500 11v.01M10 7.500v.01M14.500 7.500v.01', bars: 'M6 20v-7M12 20V5M18 20v-4', cal: 'M4 6h16v14H4zM4 10h16M8 3.500V7M16 3.500V7', cambio: 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4', crono: 'M12 8a6.500 6.500 0 100 13 6.500 6.500 0 000-13zM12 11v3.500l2 1.500M10 3h4M12 3v5M18 6l1.500 1.500', brote: 'M12 21v-9M12 13C12 9 9 7 4.500 7 4.500 11 7.500 13 12 13zM12 11c0-3.500 2.500-6 7.500-6 0 4-3 6-7.500 6', maletin: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16M12 12v2.500', lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 017 0v3', fire: 'M12 3c1 4 5 5.500 5 10.500a5 5 0 01-10 0c0-2 1-3.500 2-4.500 0 2 1 3 2 3 1.500-2 .500-5.500 1-9z'
  };
  W.ic = (n, s) => `<svg class="w-i i-${n}" viewBox="0 0 24 24" width="${s || 20}" height="${s || 20}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${PATH[n]}"/></svg>`;
  W.NAVI = { menu: 'ball', carrera: 'bars', amistoso: 'play', gira: 'bus', tmenu: 'cup', lmenu: 'shield', intl: 'globe', clubs: 'users', config: 'gear', partidas: 'lock' };
  W.go = (s, html, cls, on) => `<a class="${cls || ''} ${on ? 'on' : ''}" data-a="go" data-s="${s}" role="button" tabindex="0" ${on ? 'aria-current="page"' : ''}>${html}</a>`;
  /* Pantalla completa. En Windows la maneja la ventana de la aplicación y se recuerda en este equipo; en un navegador, la página. En Android el juego ya ocupa toda la pantalla */
  const VEN = window.clsWin, GUARDA = 'cls-full'; let llena = false; C.canFull = !window.clsNative && !!(VEN || document.fullscreenEnabled);
  if (VEN && localStorage.getItem(GUARDA)) { llena = true; VEN.full(true); }
  A.full = () => { if (VEN) { llena = !llena; if (llena) localStorage.setItem(GUARDA, '1'); else localStorage.removeItem(GUARDA); VEN.full(llena); } else if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => { }); };
  if (VEN) document.addEventListener('keydown', e => { if (e.key === 'F11' && !e.repeat) { e.preventDefault(); A.full(); } });
  W.fullBtn = cls => C.canFull ? `<button class="${cls}" data-a="full" aria-label="Pantalla completa" title="Pantalla completa (F11)">${W.ic('full')}</button>` : '';
  if (C.canFull) C.cfgCards.push(() => `<div class="card"><h3>🖥️ Pantalla completa</h3><p class="mut sm-t">El juego ocupa todo el monitor, sin la barra de Windows ni los bordes de la ventana. También podés entrar y salir con la tecla F11 desde cualquier pantalla, incluso durante un partido.</p><button class="pri" data-a="full">Entrar o salir de pantalla completa</button></div>`);
  W.muteBtn = cls => `<button class="${cls}" data-a="mute" aria-label="Música" title="Música">${W.ic('sound')}${W.ic('mute')}</button>`;

  /* ================= Variantes de color de cada página ================= */
  const MODES = { sofaweb: [['light', 'Claro'], ['dark', 'Oscuro']], nineweb: [['lima', 'Negro y lima'], ['cancha', 'Verde cancha']] };
  /** Variante activa de una estética web; Sofascore arranca con la preferencia del sistema */
  W.mode = id => { const M = MODES[id], v = (C.db.set.web || {})[id]; if (!M) return ''; return M.some(m => m[0] === v) ? v : id === 'sofaweb' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : M[0][0]; };
  A['web-mode'] = el => {
    const id = C.db.aesth, M = MODES[id]; if (!M) return; const v = el.dataset.v || M[(M.findIndex(m => m[0] === W.mode(id)) + 1) % M.length][0];
    C.db.set.web = Object.assign({}, C.db.set.web, { [id]: v }); C.applyTheme(); C.save(); if (C.scr === 'config') go(); // en un partido solo cambian los colores
  };

  /* ================= Color de la página =================
     A partir de un solo color se vuelve a teñir toda la paleta: cada tono conserva su luminosidad (así el contraste del diseño original no cambia)
     y solo toma el matiz y la saturación del elegido, en OKLCH. Los colores de fábrica se leen de la hoja de estilos */
  const lin = x => x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4), gam = x => x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
  const rgbLin = h => [1, 3, 5].map(i => lin(parseInt(h.slice(i, i + 2), 16) / 255)), lum = h => { const [r, g, b] = rgbLin(h); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }, contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const toLch = h => { const [r, g, b] = rgbLin(h), l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b), A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s; return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(A, B), Math.atan2(B, A)]; };
  const fromLch = (L, c, h) => { for (;;) { const A = c * Math.cos(h), B = c * Math.sin(h), l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3, P = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]; if (c < 0.002 || P.every(x => x > -0.002 && x < 1.002)) return '#' + P.map(x => Math.round(gam(C.clamp(x, 0, 1)) * 255).toString(16).padStart(2, '0')).join(''); c *= 0.94; } };
  /** Aclara u oscurece un color hasta que se lea sobre el fondo */
  const legible = (hex, on, min) => { let [L, c, h] = toLch(hex), v = hex; const d = lum(on) < 0.18 ? 0.015 : -0.015; while (contrast(v, on) < min && (d > 0 ? L < 1 : L > 0)) { L += d; v = fromLch(L, c, h); } return v; };
  const ACC = /^--(ac2?|at|fv|pmg|sa|kac|t3)$/, ON = /^--(on|kon)$/, FIX = /^--(drw|los|bad|sh)$/, SURF = /^--(s\d|k\d+|t\d|in|bt|bl|ln|l2|l3|row|cb|hd)$/;
  const recolor = (V, seed) => {
    const key = toLch(V['--ac'] || V['--t3']), S = toLch(seed), sat = C.clamp(S[1] / key[1], 0, 1.25), tint = Math.min(1, S[1] / 0.1), out = {};
    const tone = (k, hex) => { const [L, c] = toLch(hex); return c >= 0.012 ? fromLch(L, c * sat, S[2]) : SURF.test(k) ? fromLch(L, (L > 0.8 ? 0.012 : 0.028) * tint, S[2]) : hex; };
    const base = tone('--s1', V['--s1'] || V['--pmp'] || V['--t2']), main = legible(seed, base, 3); // el color elegido se respeta salvo que se pierda contra las tarjetas
    for (const k in V) out[k] = FIX.test(k) ? V[k] : k === '--win' ? (V[k] === V['--ac'] ? '#39b57a' : V[k]) : ON.test(k) ? (contrast('#ffffff', main) >= 3.4 ? '#ffffff' : '#0b0d10') : ACC.test(k) ? (/^--(at|pmg|fv)$/.test(k) ? legible(seed, base, 4.5) : main) : tone(k, V[k]);
    if (V['--pmg']) out['--on'] = contrast('#ffffff', out['--pmg']) >= 3.4 ? '#ffffff' : '#0b0d10'; return out;
  };
  /** Variables de color (en hexadecimal) de las reglas con esos selectores */
  const readVars = sels => { const V = {}; for (const sh of document.styleSheets) { if (sh.ownerNode.tagName !== 'STYLE' || sh.ownerNode.id) continue; for (const r of sh.cssRules) if (sels.includes(r.selectorText)) for (const p of r.style) { if (!p.startsWith('--')) continue; const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(r.style.getPropertyValue(p).trim()); if (m) V[p] = '#' + (m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1]).toLowerCase(); } } return V; };
  const isHex = v => /^#[0-9a-f]{6}$/i.test(v || '');
  /** Color propio de una página, o null si usa el original */
  W.color = id => { const v = (C.db.set.webCol || {})[id]; return isHex(v) ? v : null; };
  W.recolor = () => {
    let el = $('#web-color'), css = ''; if (!el) { el = document.createElement('style'); el.id = 'web-color'; document.head.appendChild(el); } const decl = (V, seed) => Object.entries(recolor(V, seed)).map(x => x.join(':')).join(';');
    C.AESTH.filter(a => a.web).forEach(a => {
      const seed = W.color(a.id); if (!seed) return; css += `.w-th.t-${a.id}{${decl(readVars(['.t-' + a.id]), seed)}}`; if (C.db.aesth !== a.id) return;
      const c = 'body.' + a.cls.split(' ').pop(); css += `${c}.cust.cust.cust:not([data-cup]){${decl(readVars([c, `${c}.md-${W.mode(a.id)}`]), seed)}}`; if (a.id === 'promiedos') css += `${c}.cust:not([data-cup]){background-blend-mode:luminosity}html:has(${c}.cust){scrollbar-color:${seed} #fff}`;
    });
    if (el.textContent !== css) el.textContent = css;
  };
  const SWATCH = [['#2f6bff', 'Azul'], ['#2bb3f3', 'Celeste'], ['#12b5a5', 'Turquesa'], ['#2fa84f', 'Verde'], ['#f5c518', 'Amarillo'], ['#ff7a1a', 'Naranja'], ['#e0283c', 'Rojo'], ['#ec4899', 'Rosa'], ['#8b5cf6', 'Violeta'], ['#8a94a3', 'Gris']];
  /** Color que se ve ahora: el elegido o el de fábrica de la variante en uso */
  const shown = a => { const c = 'body.' + a.cls.split(' ').pop(); return W.color(a.id) || readVars([c, `${c}.md-${W.mode(a.id)}`])['--ac']; };
  const colorPanel = () => {
    const a = C.AESTH.find(x => x.id === C.db.aesth); if (!a || !a.web) return ''; const own = W.color(a.id), now = shown(a);
    return `<section class="card w-clr" aria-label="Color de la página"><div class="w-clr-t"><b>Color de ${esc(a.n)}</b><span class="mut sm-t">Elegí el que más te guste: fondos, tarjetas, botones y detalles se adaptan. Las copas internacionales conservan los suyos.</span></div>
      <div class="w-sws" role="group" aria-label="Colores sugeridos">${SWATCH.map(([h, n]) => `<button class="w-sw" data-a="web-col" data-v="${h}" style="--c:${h}" aria-label="${n}" title="${n}" aria-pressed="${own === h}"></button>`).join('')}</div>
      <div class="w-clr-c"><input type="color" value="${now}" data-i="web-col" aria-label="Elegir cualquier color"><input class="w-hex" value="${now}" data-c="web-hex" maxlength="7" spellcheck="false" aria-label="Color en hexadecimal"><button data-a="web-col0" ${own ? '' : 'disabled'}>↺ Volver al color original</button></div></section>`;
  };
  /* se actualiza sin volver a dibujar la pantalla: el selector de color sigue abierto mientras se arrastra */
  const setColor = v => {
    const id = C.db.aesth, M = C.db.set.webCol = Object.assign({}, C.db.set.webCol), a = C.AESTH.find(x => x.id === id); if (v) M[id] = v.toLowerCase(); else delete M[id]; document.body.classList.toggle('cust', !!v); W.recolor(); C.save();
    const now = shown(a), own = W.color(id); $('.w-clr [data-i=web-col]').value = now; $('.w-hex').value = now; $('[data-a=web-col0]').disabled = !own; C.$$('.w-sw').forEach(b => b.setAttribute('aria-pressed', own === b.dataset.v));
  };
  A['web-col'] = el => setColor(el.dataset.v); I['web-col'] = el => setColor(el.value); A['web-col0'] = () => setColor(null);
  I['web-hex'] = el => { const v = el.value.trim().replace(/^#?/, '#'); if (isHex(v)) setColor(v); else { C.toast('Escribí un color como #1a2b3c'); el.value = shown(C.AESTH.find(x => x.id === C.db.aesth)); } };

  /* ================= Datos de un partido ================= */
  W.tn = id => id ? C.clubName(id) : 'Por definir';
  W.ab = id => { const c = C.club(id); return c ? (c.abbr || c.name.slice(0, 3)).toUpperCase() : '?'; };
  /** { r, can, lg (Ida/Vuelta), glob, pens, w ('h'|'a'|null), txt (estado) } */
  W.info = (T, st, M) => {
    const r = M.r, l1 = W.leg1(st, M), can = !r && Tn.canPlay(T, st, M);
    return { r, can, lg: M.leg ? (M.leg === 1 ? 'Ida' : 'Vuelta') : '', glob: l1 && r ? [r.hg + l1.ag, r.ag + l1.hg] : null, pens: r && r.pens, w: !r || (r.hg === r.ag && !r.pens) ? null : r.hg !== r.ag ? (r.hg > r.ag ? 'h' : 'a') : r.pens[0] > r.pens[1] ? 'h' : 'a', txt: r ? 'Final' : can ? 'A jugar' : '–' };
  };
  W.sub = i => [i.glob ? `Global ${i.glob[0]} - ${i.glob[1]}` : '', i.pens ? `Pen. ${i.pens[0]} - ${i.pens[1]}` : ''].filter(Boolean).join(' · ');
  W.at = (T, M) => `data-a="pm-m" data-t="${T.id}" data-mid="${M.id}" role="button" tabindex="0" aria-label="${esc(W.tn(M.h))} contra ${esc(W.tn(M.a))}${M.r ? `, ${M.r.hg} a ${M.r.ag}` : ''}"`;
  /** Próximo partido por jugar de cada torneo en curso: [{ T, st, M, ri }] */
  W.next = n => C.db.tourns.filter(T => !T.done && T.stages && T.stages.length && !(T.draw && !T.draw.done)).slice(-40).reverse().map(T => { const m = Tn.nextMatch(T); return m && m.M.h && m.M.a ? Object.assign({ T }, m) : null; }).filter(Boolean).slice(0, n);
  /** Torneo y fase con tabla para mostrar en la portada, empezando por los de L */
  W.standings = L => { for (const T of L) { const st = [...T.stages].reverse().find(s => s.type === 'league' || s.type === 'swiss'); if (st) return { T, st }; } return null; };
  W.dayShort = o => o === 0 ? 'Hoy' : o === -1 ? 'Ayer' : o === 1 ? 'Mañana' : `${o > 0 ? '+' : '−'}${Math.abs(o)} fechas`;
  W.filter = v => `data-a="pm-tab" data-v="${W.day.tab === v && v !== 'all' ? 'all' : v}" aria-pressed="${W.day.tab === v}"`;

  /* ================= Favoritos ================= */
  const fav = () => C.db.set.fav || (C.db.set.fav = []);
  W.tKey = T => 't:' + T.key; W.mKey = (T, M) => 'm:' + T.id + ':' + M.id;
  W.isFav = k => (C.db.set.fav || []).includes(k);
  W.star = (k, cls, what) => `<button class="w-star ${cls || ''} ${W.isFav(k) ? 'on' : ''}" data-a="web-fav" data-k="${esc(k)}" aria-pressed="${W.isFav(k)}" aria-label="Marcar ${what} como favorito" title="Favorito">${W.ic('star', 20)}</button>`;
  A['web-fav'] = el => {
    const k = el.dataset.k, F = fav(), i = F.indexOf(k); if (i >= 0) F.splice(i, 1); else F.push(k); if (F.length > 300) F.splice(0, F.length - 300); C.save();
    go(); const b = C.$$('[data-a=web-fav]').find(x => x.dataset.k === k); if (b) b.focus({ preventScroll: true });
  };
  /* partidos favoritos: click derecho (o dejar apretado en el celular) sobre un partido, y la lista de cada torneo */
  W.favMark = (T, M) => W.isFav(W.mKey(T, M)) ? '<span class="fv-m" title="Partido favorito" aria-label="Partido favorito">★</span>' : '';
  W.favBtn = '<button class="sm" data-a="tv-fav">⭐ Partidos favoritos</button>';
  /** Partido que muestra un elemento de la pantalla, si ya tiene sus dos clubes */
  const partidoDe = el => {
    const { t, mid, tie } = el.dataset, T = (t && C.db.tourns.find(x => x.id === t)) || (C.arg && C.arg.T); if (!T) return null;
    const id = mid || (C.tieMatch(T, tie) || {}).id, f = id && Tn.find(T, id); return f && f.M.h && f.M.a ? { T, M: f.M } : null;
  };
  let menu; const cierraMenu = () => { if (menu) menu.remove(); menu = null; };
  document.addEventListener('contextmenu', e => {
    cierraMenu(); const el = e.target.closest && e.target.closest('[data-mid],[data-tie]'), x = el && C.scr !== 'match' && partidoDe(el); if (!x) return; e.preventDefault();
    const k = W.mKey(x.T, x.M), on = W.isFav(k), r = el.getBoundingClientRect(), X = e.clientX || r.left + 20, Y = e.clientY || r.bottom; // con el teclado no hay puntero
    menu = document.createElement('div'); menu.className = 'ctx'; menu.setAttribute('role', 'menu');
    menu.innerHTML = `<small>${esc(W.tn(x.M.h))} vs. ${esc(W.tn(x.M.a))}</small><button role="menuitem" data-a="fav-m" data-k="${esc(k)}">${on ? '✕ Quitar de favoritos' : '⭐ Agregar a favoritos'}</button>`;
    document.body.append(menu); menu.style.left = Math.max(6, Math.min(X, innerWidth - menu.offsetWidth - 6)) + 'px'; menu.style.top = Math.max(6, Math.min(Y, innerHeight - menu.offsetHeight - 6)) + 'px'; menu.querySelector('button').focus({ preventScroll: true });
  });
  document.addEventListener('pointerdown', e => { if (menu && !menu.contains(e.target)) cierraMenu(); }, true); addEventListener('scroll', cierraMenu, true); addEventListener('blur', cierraMenu);
  document.addEventListener('keydown', e => { if (menu && (e.key === 'Escape' || e.key === 'Tab')) { e.stopPropagation(); cierraMenu(); } }, true);
  let lista; const pintaFavs = () => {
    const T = C.arg && C.arg.T; if (!lista || !lista.isConnected || !T) return; const G = [];
    T.stages.forEach(st => { if (Object.values(st.M).some(M => W.isFav(W.mKey(T, M)))) for (let i = 0; i < Tn.nRounds(st); i++) { const L = Tn.roundMatches(st, i).filter(M => M && M.h && M.a && W.isFav(W.mKey(T, M))); if (L.length) G.push([(T.stages.length > 1 ? st.name + ' · ' : '') + W.roundName(st, i), L]); } });
    $('.md', lista).innerHTML = `<h3>⭐ Partidos favoritos · ${esc(T.name)} ${esc(T.season)}${C.xBtn}</h3>${G.map(([n, L]) => `<h4 class="fv-h">${esc(n)}</h4>${L.map(M => `<div class="row fv-r"><div class="it" data-a="fav-go" data-t="${T.id}" data-mid="${M.id}" role="button" tabindex="0"><span class="mr-n" style="text-align:right">${esc(W.tn(M.h))}</span>${C.crest(C.club(M.h), 22)}<b>${M.r ? M.r.hg + ' - ' + M.r.ag : 'vs'}</b>${C.crest(C.club(M.a), 22)}<span class="mr-n">${esc(W.tn(M.a))}</span>${M.r && M.r.pens ? `<span class="sm-t mut">(${M.r.pens[0]}-${M.r.pens[1]})</span>` : ''}</div><button class="sm ic" data-a="fav-m" data-k="${esc(W.mKey(T, M))}" title="Quitar de favoritos" aria-label="Quitar de favoritos">✕</button></div>`).join('')}`).join('') || '<p class="mut">Todavía no hay partidos favoritos en este torneo. Hacé click derecho sobre un partido (en el celular, dejalo apretado) y elegí “Agregar a favoritos”.</p>'}`;
  };
  A['tv-fav'] = () => { lista = C.modal('', 'w'); pintaFavs(); };
  A['fav-m'] = el => { cierraMenu(); A['web-fav'](el); C.toast(W.isFav(el.dataset.k) ? '⭐ Partido añadido a favoritos' : 'Partido quitado de favoritos'); pintaFavs(); };
  A['fav-go'] = el => { const x = partidoDe(el); if (x && !x.M.r) C.close(el.closest('.ov')); A['pm-m'](el); };
  W.favTourns = () => { const by = {}; C.db.tourns.forEach(t => { if (W.isFav(W.tKey(t))) by[t.key] = t; }); return Object.values(by); };

  /* ================= Goleadores y otros líderes ================= */
  const LEAD = { goles: 'Goles', asist: 'Asistencias', vallas: 'Vallas invictas', penat: 'Penales atajados', mvps: 'Figura del partido' };
  W.leaders = (T, ks, n, title) => {
    const L = Tn.leaders(T, n || 5), S = ks.filter(k => (L[k] || []).length); if (!S.length) return '';
    return `${title ? `<h2 class="w-h2">${title}</h2>` : ''}${S.map(k => `<section class="w-ld"><h3>${LEAD[k]}</h3><ol>${L[k].map(x => `<li>${crest(x.c, 20)}<span><b>${C.plBtn(x.n, x.pid, x.c)}</b><small>${esc(W.tn(x.c))}</small></span><em>${x.sub || x.v}</em></li>`).join('')}</ol><a class="w-more" data-a="web-lead" data-id="${T.id}" data-k="${k}" role="button" tabindex="0">Ver más</a></section>`).join('')}`;
  };
  A['web-lead'] = el => { const T = C.db.tourns.find(t => t.id === el.dataset.id); if (!T) return; C.tvInit(T); C.tv.stat = el.dataset.k; if (T.intl) C.tv.hub = 'st'; else C.tv.sec = 'eq'; C.openT(T); window.scrollTo(0, 0); };

  /* ================= Torneo: piezas comunes ================= */
  /** Otras ediciones guardadas del mismo torneo */
  W.seasons = T => { const L = C.db.tourns.filter(t => t.key === T.key && (t.sys || '') === (T.sys || '') && !t.intl); return L.length > 1 ? `<label class="w-sel"><span>${esc(T.season)}</span>${W.ic('down', 14)}<select data-c="web-season" aria-label="Elegir temporada">${L.reverse().map(t => `<option value="${t.id}" ${t === T ? 'selected' : ''}>${esc(t.season)}</option>`).join('')}</select></label>` : `<span class="w-sel off"><span>${esc(T.season)}</span></span>`; };
  I['web-season'] = el => { const T = C.db.tourns.find(t => t.id === el.value); if (T) C.openT(T); };
  W.roundSel = (names, ri, nm) => `<label class="w-sel"><span>${nm(names[ri])}</span>${W.ic('down', 14)}<select data-c="tv-ri" aria-label="Elegir fecha">${names.map((n, i) => `<option value="${i}" ${i === ri ? 'selected' : ''}>${nm(n)}</option>`).join('')}</select></label>`;
  W.roundBtn = (d, off, cls) => `<button class="${cls}" data-a="tv-rd" data-d="${d}" ${off ? 'disabled' : ''} aria-label="${d < 0 ? 'Fecha anterior' : 'Fecha siguiente'}">${W.ic(d < 0 ? 'left' : 'right', 16)}</button>`;
  W.nm = n => esc(String(n));
  W.tools = T => `<div class="w-tools"><button class="sm" data-a="tv-img">🖼️ Exportar</button><button class="sm" data-a="tv-hl" title="Elegir colores y significado de las posiciones">🎨 Posiciones</button><button class="sm" data-a="tv-xi">🌟 Mejor 11</button><button class="sm" data-a="tv-power" title="Media, plantel y forma de cada club del torneo">⚡ TEAM POWER</button><button class="sm" data-a="tv-points" title="Suma de todas las temporadas">⏳ Tabla histórica</button><button class="sm" data-a="tv-hist">🕒 Historia</button>${T.intl ? '' : '<button class="sm" data-a="adm">⚖️ Intervenciones</button>'}${C.web.favBtn}${C.bansBtn}</div>`;
  W.cal = p => p.cal && !p.cal.mine ? '<div class="card row w-cal">📅 Hay un calendario activo <button class="sm pri" data-a="cal-next">Ir al evento actual</button></div>' : '';
  W.champs = T => {
    const H = C.champRows(T.key, true), c = n => { const k = n && C.db.clubs.find(z => z.name === n); return `<span class="w-tc">${k ? C.crest(k, 20) : ''}<b>${esc(n || '—')}</b></span>`; };
    return `<div class="card"><h3>Campeones</h3>${C.champOrd(T.key)}<div class="w-x"><table class="tbl"><thead><tr><th>Temp.</th><th class="l">Campeón</th><th class="l">Subcampeón</th><th class="l">Tercero</th></tr></thead><tbody>${H.map(({ x }) => `<tr><td>${esc(x.season)}</td><td class="l">${c(x.champ)}</td><td class="l">${c(x.runner)}</td><td class="l">${c(x.third)}</td></tr>`).join('') || '<tr><td colspan="4" class="mut">Todavía no hay campeones.</td></tr>'}</tbody></table></div><button class="sm" data-a="tv-hist" style="margin-top:12px">✏️ Historial completo</button></div>`;
  };
  W.tabs = (list, cur, cls) => `<div class="${cls}" role="tablist">${list.map(x => `<button role="tab" aria-selected="${cur === x[0]}" class="${cur === x[0] ? 'on' : ''}" data-a="pm-sec" data-v="${x[0]}">${x[1]}</button>`).join('')}</div>`;
  /** Secciones de un torneo: las mismas, con los mismos nombres, en todas las estéticas */
  W.secs = (T, mas) => [['fix', W.isKo(T) ? 'Llaves' : 'Tablas'], ...(mas || []), ['eq', 'Estadísticas'], ['camp', 'Campeones'], ['tool', 'Herramientas']];
  W.stage = T => T.stages[Math.min(C.tv.si, T.stages.length - 1)];
  W.isKo = T => /^(ko|de)$/.test(W.stage(T).type);
  W.back = T => T.sys ? `data-a="tv-back-sys" data-id="${T.sys}"` : T.fr ? 'data-a="go" data-s="gira"' : 'data-a="go" data-s="tmenu"';
  /** Partidos de una fecha agrupados como los muestra el fixture: [[título, partidos]] */
  W.blocks = (st, ri) => {
    const L = Tn.roundMatches(st, ri).filter(Boolean);
    if (st.type === 'groups') return st.groups.map((g, gi) => [g.name, L.filter(M => M.g === gi)]).filter(b => b[1].length);
    if (st.type === 'ko' && L.some(M => M.leg === 2)) return [['Partidos de ida', L.filter(M => M.leg === 1)], ['Partidos de vuelta', L.filter(M => M.leg === 2)]];
    return L.length ? [['', L]] : [['Por definir', []]];
  };

  /* ================= Cuadro =================
     o = { w, h (caja), gx, gy (separación), top, cls, head(nombre), box(cruce) }: cada cruce queda centrado entre los dos que lo alimentan */
  W.tree = (T, B, o) => {
    const R = B.rounds.slice(B.first), lg = R.some(r => r.ties.some(W.leg2)); if (lg) o = Object.assign({}, o, { w: o.w + 54, h: o.h + (o.em ? 0 : 14) }); const cw = o.w + o.gx, Y = []; R.forEach((r, i) => Y.push(r.ties.map((_, k) => { if (!i) return k * (o.h + o.gy) + (k >> 1) * o.gy; const p = Y[i - 1], a = p[2 * k], b = p[2 * k + 1]; return b == null ? a : (a + b) / 2; })));
    const last = R.length - 1, F = R[last].ties[0], H = o.top + Math.max(...Y.flat()) + o.h + 8, wd = R.length * cw - o.gx, champ = F && F.w; let d = '';
    for (let i = 0; i < last; i++) R[i].ties.forEach((_, k) => { const y2 = Y[i + 1][k >> 1]; if (y2 == null) return; const x = i * cw + o.w, m = o.gx / 2; d += `M${x} ${o.top + Y[i][k] + o.h / 2}h${m}V${o.top + y2 + o.h / 2}h${m}`; });
    return `<div class="w-cu ${o.cls} ${lg ? 'w-lg' : ''}"><div class="w-cb" style="width:${wd}px;height:${Math.max(H, champ ? o.top + Y[last][0] + o.h + 128 : 0)}px">${R.map((r, i) => `<div class="w-cn" style="left:${i * cw}px;width:${o.w}px">${o.head ? o.head(r.name) : esc(r.name)}</div>`).join('')}<svg width="${wd}" height="${H}" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor"/></svg>${R.map((r, i) => r.ties.map((t, k) => `<div class="w-ct ${t.id ? 'w-k' : ''}" style="left:${i * cw}px;top:${o.top + Y[i][k]}px;width:${o.w}px;height:${o.h}px" ${t.id ? `data-a="bk-tie" data-tie="${t.id}" role="button" tabindex="0"` : ''}>${o.em ? '' : W.legHd(t)}${o.box(t)}</div>`).join('')).join('')}${champ ? `<div class="w-ch" style="left:${last * cw}px;width:${o.w}px;top:${o.top + Y[last][0] + o.h + 18}px">${crest(champ, 60)}<b>Campeón</b></div>` : ''}</div></div>`;
  };
  W.side = (t, isA, s) => { const id = isA ? t.a : t.b, g = isA ? t.sa : t.sb, p = isA ? t.pa : t.pb; return id ? `<div class="w-sd ${t.w ? (t.w === id ? 'win' : 'off') : ''}">${crest(id, s || 18)}<span>${esc(W.tn(id))}</span>${W.leg2(t) ? W.legs(t, isA) : ''}<b>${g == null ? '' : g}${p != null ? ` <small>(${p})</small>` : ''}</b></div>` : '<div class="w-sd na"><span>A confirmar</span></div>'; };

  /* ================= Marco ================= */
  W.foot = () => `<footer class="w-foot"><div><span>Simulador de Fútbol CLS · Versión ${C.VER} · Hecho por <b>Ludwig Qüide</b>, con aportes de Poland, Darzee y Jerenic</span><span class="sp"></span><button class="sm" data-a="upd-log">Novedades</button></div></footer>`;
  /** Barra inferior del celular: la misma en todas las estéticas. «Más» abre el resto de las secciones */
  W.bottom = name => { if (C.db.car) return C.Car.bottom(name); if (name === 'intro' || W.isFull(name)) return ''; const cur = C.seccion(name), L = W.NAV.filter(n => ['menu', 'tmenu', 'lmenu', 'clubs'].includes(n[0])), en = L.some(n => n[0] === cur); return `<nav class="w-bot" aria-label="Secciones">${L.map(n => W.go(n[0], W.ic(W.NAVI[n[0]], 24) + `<span>${n[2]}</span>`, '', n[0] === cur)).join('')}<a data-a="nav-mas" role="button" tabindex="0" aria-haspopup="dialog" class="${en ? '' : 'on'}">${W.ic('menu', 24)}<span>Más</span></a></nav>`; };
  A['nav-mas'] = () => {
    const cur = C.seccion(), L = W.NAV.filter(n => ['carrera', 'amistoso', 'gira', 'intl', 'config'].includes(n[0])).concat([['partidas', 'Partidas']]), ov = C.modal(`<h3>Más secciones${C.xBtn}</h3><div class="nav-m">${L.map(n => W.go(n[0], W.ic(W.NAVI[n[0]], 22) + `<span>${n[1]}</span>`, 'it', n[0] === cur)).join('')}<a class="it" data-a="upd-log" role="button" tabindex="0">${W.ic('bars', 22)}<span>Novedades de la ${C.VER}</span></a></div>`), { A: B } = C.local(ov);
    B.go = el => { C.close(ov); A.go(el); }; B['upd-log'] = () => { C.close(ov); A['upd-log'](); };
  };
  W.isFull = name => name === 'match' || name === 'multi' || name === 'lmap';
  W.empty = any => `<div class="w-emp"><h2>${any ? 'No hay partidos para mostrar acá' : '¡Bienvenido!'}</h2><p>${any ? 'Probá con otra fecha o quitá los filtros.' : 'Todavía no hay torneos. Importá o creá clubes, armá un torneo y sus partidos van a aparecer en esta portada.'}</p><div class="row"><button data-a="go" data-s="clubs">Clubes y categorías</button><button class="pri" data-a="go" data-s="tcreate">Crear un torneo</button></div></div>`;

  /* ================= Elegir estética (configuración) ================= */
  const thumb = id => `<span class="w-th t-${id}" aria-hidden="true"><i class="h"></i><i class="s"></i><span><i></i><i></i><i></i><i></i></span></span>`;
  A['web-more'] = () => $('#aes-mas').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  W.picker = () => `<div class="row" style="margin:6px 0 10px"><h2 style="margin:0">🎨 Estéticas <span class="mut sm-t">(gratis · Aeri y la app entera como una página de resultados)</span></h2><span class="sp"></span><button class="sm" data-a="web-more">Otras estéticas y colores ↓</button></div><div class="w-pk">${C.AESTH.filter(a => a.web || a.top).map(a => {
    const M = C.db.aesth === a.id && MODES[a.id]; return C.aesCard(a, W.color(a.id) && thumb(a.id), M && M.map(m => `<button class="sm ${W.mode(a.id) === m[0] ? 'pri' : ''}" data-a="web-mode" data-v="${m[0]}" aria-pressed="${W.mode(a.id) === m[0]}">${m[1]}</button>`).join('')); }).join('')}</div>${colorPanel()}`;
})(globalThis.CLS);

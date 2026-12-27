/* Estética “Aeri”: la predeterminada. Barra lateral, inicio y configuración propios; el resto de las pantallas son las de siempre con sus estilos */
(function (C) {
  'use strict';
  const A = C.A, I = C.I, $ = C.$, $$ = C.$$, esc = C.esc, Tn = C.Tourn, W = C.web, ic = W.ic;

  /* ================= Fondo ================= */
  const PAL = { violeta: ['#5a2a9c', '#a8327f', '#24164f'], borgona: ['#8f2050', '#c24a6e', '#3a1030'], azul: ['#2a4fb0', '#6a3fc0', '#141d4c'], oro: ['#a8741a', '#c2571f', '#3c2410'], gris: ['#5b6070', '#75607f', '#23252d'], verde: ['#157a66', '#2f8f5b', '#0c3440'] };
  const SEC = { menu: 'violeta', amistoso: 'borgona', gira: 'azul', tmenu: 'oro', tcreate: 'oro', lmenu: 'verde', lcreate: 'verde', intl: 'azul', carrera: 'verde', 'carrera-nueva': 'verde', 'carrera-paquetes': 'verde', clubs: 'gris', config: 'gris', match: 'borgona', multi: 'verde' };
  const hsl = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m, l = (M + m) / 2; return [d ? 60 * (M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4) : 0, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l]; };
  /** El mismo color, con la luminosidad entre lo y hi: el texto blanco se lee sobre cualquier escudo */
  const hondo = (c, lo, hi) => { const [h, s, l] = hsl(c); return `hsl(${h.toFixed()} ${(Math.min(s, 0.74) * 100).toFixed()}% ${(C.clamp(l, lo, hi) * 100).toFixed()}%)`; };
  const claro = c => { const [h, s] = hsl(c); return `hsl(${h.toFixed()} ${(Math.min(s, 0.85) * 100).toFixed()}% 84%)`; };
  /** Color que predomina en un logo. Se calcula una vez por imagen y, cuando está, se vuelve a pintar el fondo */
  const vistos = new Map(), logo = src => {
    if (!src) return null; if (vistos.has(src)) return vistos.get(src); vistos.set(src, null); const im = new Image();
    im.onload = () => { try {
      const n = 24, k = document.createElement('canvas'); k.width = k.height = n; const g = k.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, n, n); const d = g.getImageData(0, 0, n, n).data, B = Array.from({ length: 12 }, () => [0, 0, 0, 0]);
      for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) continue; const x = [d[i], d[i + 1], d[i + 2]], [h, s, l] = hsl('#' + x.map(v => v.toString(16).padStart(2, '0')).join('')), w = s * (1 - Math.abs(2 * l - 1)), b = B[Math.min(11, h / 30 | 0)]; b[0] += w; x.forEach((v, j) => { b[j + 1] += v * w; }); }
      B.sort((a, b) => b[0] - a[0]); const hex = b => '#' + b.slice(1).map(v => Math.round(v / b[0]).toString(16).padStart(2, '0')).join(''); if (B[0][0] > 4) { vistos.set(src, [hex(B[0]), hex(B[1][0] > B[0][0] * 0.25 ? B[1] : B[0])]); pinta(); document.dispatchEvent(new Event('cls-color')); }
    } catch (e) { } }; im.src = src; return null;
  };
  C.colorLogo = logo; const varia = t => { let h = 0; for (const c of String(t)) h = h * 31 + c.charCodeAt(0) | 0; const L = Object.values(PAL).filter(p => p !== PAL.gris); return L[Math.abs(h) % L.length]; };
  const delClub = c => { const L = ((c && c.colors) || []).filter(x => /^#[0-9a-f]{6}$/i.test(x)); L.sort((a, b) => (hsl(b)[1] > 0.25) - (hsl(a)[1] > 0.25)); return L.length ? [L[0], L[1] || L[0], L[2] || L[0]] : PAL.gris; }; // el blanco y el negro van detrás de los colores
  /** De dónde sale el color: los dos clubes del partido, el club, el logo o el campeón del torneo, el estilo elegido en la tienda o el color de la sección */
  const colores = () => {
    const n = C.scr, a = C.arg || {}; if (n === 'match' && C.mc) { const h = delClub(C.mc.m.T.h.club), v = delClub(C.mc.m.T.a.club); return [h[0], v[0] === h[0] ? v[1] : v[0], h[1]]; }
    if (C.db.car) return delClub(C.club(C.db.car.club)); if (n === 'club') return delClub(C.club(a)); const p = C.palOf(); if (p.id !== 'default') return [p.bg2, p.ac, p.bg1];
    if (n === 'tview' && a.T) { const s = Tn.sysOf(a.T), c = s && s.comps.find(x => x.id === a.T.comp), l = logo((c && c.logo) || (a.T.cfg && a.T.cfg.trophyImg)); return l ? [l[0], l[1], l[0]] : a.T.champion && C.club(a.T.champion) ? delClub(C.club(a.T.champion)) : varia(a.T.key || a.T.name); }
    if (n === 'lview' && a.sys) { const l = logo((a.sys.comps.find(c => c.logo) || {}).logo); return l ? [l[0], l[1], l[0]] : varia(a.sys.name); }
    return PAL[SEC[n] || SEC[C.seccion(n, a)] || 'violeta'];
  };
  const pinta = () => {
    if (C.db.aesth !== 'aeri') return; const [a, b, c] = colores(), r = document.documentElement.style, v = { ae0: hondo(a, 0.07, 0.09), ae1: hondo(a, 0.19, 0.34), ae2: hondo(b, 0.17, 0.33), ae3: hondo(c, 0.1, 0.22), ac: claro(b), ac2: claro(a) };
    for (const k in v) r.setProperty('--' + k, v[k]);
  };

  /* ================= Marco ================= */
  const NAV = [['', ['menu', 'carrera', 'amistoso', 'gira']], ['Competiciones', ['tmenu', 'lmenu', 'intl']], ['Mundo', ['clubs']]].map(([t, L]) => [t, W.NAV.filter(n => L.includes(n[0]))]), AJ = W.NAV.find(n => n[0] === 'config');
  const link = (n, cur) => W.go(n[0], ic(W.NAVI[n[0]], 21) + `<span class="lg">${n[1]}</span><span class="sh">${n[2]}</span>`, 'ae-a', n[0] === cur);
  /** Torneos sueltos (la última edición de cada uno) y campeonatos libres, lo más nuevo primero */
  const mias = n => { const by = {}; C.db.tourns.forEach(t => { if (!t.sys && !t.intl) by[t.key] = t; }); return C.db.systems.slice().reverse().map(s => ({ s, at: `data-a="ls-open" data-id="${s.id}"`, n: s.name })).concat(Object.values(by).reverse().map(T => ({ T, at: `data-a="pm-t" data-id="${T.id}"`, n: T.name }))).slice(0, n); };
  const icono = (x, z) => { const T = x.T || Tn.sysTourn(x.s, (x.s.comps[0] || {}).id); return T ? W.tIcon(T, z) : `<span style="font-size:${Math.round(z * 0.85)}px">🛡️</span>`; };
  /** Sistema en la barra: el logo despliega sus torneos y el nombre lo abre */
  const abiertos = new Set(), sis = ({ s, n }) => {
    const on = abiertos.has(s.id), ver = C.scr === 'tview' && C.arg.T ? C.arg.T.id : null;
    return `<div class="ae-sy"><div class="ae-sr"><button class="ae-tg" data-a="ae-tg" data-id="${s.id}" aria-expanded="${on}" aria-label="Torneos de ${esc(n)}" title="Torneos de ${esc(n)}"><span class="t-i">${icono({ s }, 20)}</span>${ic('down', 13)}</button><a class="ae-a" data-a="ls-open" data-id="${s.id}" role="button" tabindex="0" title="${esc(n)}"><span>${esc(n)}</span></a></div>
      <div class="ae-su" ${on ? '' : 'hidden'}><a class="ae-a ae-ir" data-a="ls-open" data-id="${s.id}" role="button" tabindex="0">${ic('shield', 17)}<span>Ver campeonato</span></a>${s.comps.map(c => { const T = Tn.sysTourn(s, c.id); return `<a class="ae-a ${T ? T.id === ver ? 'on' : '' : 'no'}" ${T ? `data-a="pm-t" data-id="${T.id}"` : `data-a="ls-open" data-id="${s.id}"`} role="button" tabindex="0" title="${esc(c.name)}${T ? '' : ': todavía no empezó'}">${C.compBadge(c, 18)}<span>${esc(c.name)}</span></a>`; }).join('')}</div></div>`;
  };
  A['ae-tg'] = el => { const id = el.dataset.id, on = !abiertos.has(id), L = el.closest('.ae-sy').querySelector('.ae-su'); if (on) abiertos.add(id); else abiertos.delete(id); el.setAttribute('aria-expanded', on); L.hidden = !on; if (on) L.scrollIntoView({ block: 'nearest' }); };
  let ultima; const shell = (name, html) => {
    const full = W.isFull(name), cur = C.seccion(name), nueva = ultima !== name; ultima = name; pinta(); const rec = full ? [] : mias(5);
    return `${full ? '' : `<nav class="ae-nav" aria-label="Secciones"><a class="ae-logo" data-a="go" data-s="menu" role="button" tabindex="0" aria-label="Inicio"><img src="assets/icons/cls.webp" alt="" width="38" height="38"><span>CLS<small>Simulador de Fútbol</small></span></a>
      ${NAV.map(([t, L]) => (t ? `<h4>${t}</h4>` : '') + L.map(n => link(n, cur)).join('')).join('')}
      ${rec.length ? `<div class="ae-rec"><h4>Tus campeonatos</h4>${rec.map(x => x.s ? sis(x) : `<a class="ae-a" ${x.at} role="button" tabindex="0" title="${esc(x.n)}"><span class="t-i">${icono(x, 20)}</span><span>${esc(x.n)}</span></a>`).join('')}</div>` : ''}
      <div class="ae-end">${link(AJ, cur)}</div></nav>`}
    <main class="ae-main s-${name} ${full ? 'full' : ''} ${nueva ? 'in' : ''}">${full ? '' : `<div class="ae-bar"><div class="sc-q">${ic('search', 19)}<input id="wq-i" data-i="web-q" placeholder="Buscar torneos, ligas y clubes" autocomplete="off" aria-label="Buscar torneos, ligas y clubes"><div id="wq" class="sc-qr"></div></div><span class="sp"></span>${C.partidaTag()}${C.coinsHTML()}${W.fullBtn('ae-ib')}${W.muteBtn('ae-ib')}</div>`}<div class="ae-cont">${html}</div></main>`;
  };

  /* ================= Inicio ================= */
  const MODOS = [['carrera', 'carrera', '📋', 'Modo carrera', 'Dirigí un club temporada tras temporada', 'verde'], ['amistoso', 'amistoso', '⚽', 'Partido amistoso', 'Dos clubes, un partido', 'borgona'], ['tmenu', 'torneos', '🏆', 'Torneos', 'Ligas, copas y diez formatos', 'oro'], ['lmenu', 'libre', '🛡️', 'Campeonato libre', 'Temporadas, ascensos y descensos', 'verde'], ['intl', 'intl', '🌍', 'Campeonato Internacional', 'Las copas entre ligas', 'azul'], ['gira', 'gira', '🚌', 'Gira', 'Amistosos de pretemporada', 'violeta'], ['clubs', 'clubs', '👥', 'Clubes y categorías', 'Planteles, escudos y estadios', 'gris']];
  const arte = p => `style="--a:${p[0]};--b:${p[1]};--c:${p[2]}"`, tile = (at, p, img, t, sub) => `<a class="ae-t" ${at} role="button" tabindex="0"><i ${arte(p)}>${img}</i><b>${t}</b><small>${sub}</small></a>`;
  const btn = (s, t, pri) => `<button class="${pri ? 'pri' : ''}" data-a="go" data-s="${s}">${t}</button>`;
  const home = () => {
    const N = W.next(6), lado = id => `<div>${C.crest(C.club(id), 112)}<b>${esc(C.clubName(id))}</b></div>`, f = N[0], M = mias(6);
    const hero = f ? `<section class="ae-hero ${N.length > 1 ? '' : 'solo'}"><div><div class="ae-ct">${W.tIcon(f.T, 24)}<span>${esc(f.T.name)} · ${esc(W.roundName(f.st, f.ri))}</span></div><div class="ae-vs">${lado(f.M.h)}<i>vs.</i>${lado(f.M.a)}</div><div class="ae-go"><button class="pri" data-a="pm-m" data-t="${f.T.id}" data-mid="${f.M.id}">${ic('play', 18)}Jugar partido</button><button data-a="pm-t" data-id="${f.T.id}">Ver el torneo</button></div></div>
        ${N.length > 1 ? `<div class="ae-nx"><h3>También te esperan</h3>${N.slice(1).map(x => `<a class="ae-nr" ${W.at(x.T, x.M)}>${W.tIcon(x.T, 20)}<b>${esc(C.clubName(x.M.h))} – ${esc(C.clubName(x.M.a))}<small>${esc(x.T.name)} · ${esc(W.roundName(x.st, x.ri))}</small></b><span>${C.crest(C.club(x.M.h), 22)}${C.crest(C.club(x.M.a), 22)}</span></a>`).join('')}</div>` : ''}</section>`
      : `<section class="ae-hero solo ae-wel"><div><h1>${C.db.clubs.length ? 'Que empiece el partido' : 'Tu fútbol empieza acá'}</h1><p>${C.db.clubs.length ? 'No hay partidos pendientes. Armá un torneo, empezá un campeonato con ascensos y descensos o jugá un amistoso.' : 'Importá una liga real o creá tus clubes. Después armá torneos, campeonatos con ascensos y descensos, o jugá un amistoso.'}</p><div class="ae-go">${C.db.clubs.length ? btn('tcreate', 'Crear un torneo', 1) + btn('amistoso', 'Jugar un amistoso') : btn('clubs', 'Cargar clubes', 1) + btn('amistoso', 'Ver el amistoso')}</div></div></section>`;
    const sub = x => x.s ? `${esc(Tn.sysLab(x.s))} · ${x.s.comps.length} ${x.s.comps.length === 1 ? 'competición' : 'competiciones'}` : x.T.done ? `Campeón: ${esc(C.clubName(x.T.champion))}` : `${esc(x.T.season)} · ${Math.round(Tn.progress(x.T) * 100)}% jugado`;
    return `${hero}<h2 class="ae-h">Modos de juego</h2><div class="ae-tiles six">${MODOS.map(m => tile(`data-a="go" data-s="${m[0]}"`, PAL[m[5]], `<img class="i-png" src="assets/icons/${m[1]}.webp" alt="" width="88" height="88"><span class="i-emo">${m[2]}</span>`, m[3], m[4])).join('')}</div>
      ${M.length ? `<h2 class="ae-h">Tus campeonatos</h2><div class="ae-tiles">${M.map(x => tile(x.at, varia(x.n), icono(x, 76), esc(x.n), sub(x))).join('')}</div>` : ''}
      <footer class="ae-foot"><img src="assets/ludwig.webp" alt=""><span>Hecho por <b>Ludwig Qüide</b>, con aportes de <b>Poland</b>, <b>Darzee</b> y <b>Jerenic</b> en materiales visuales, testeos e ideas.<br>Versión ${C.VER}</span><span class="sp"></span><span class="ducks">🦆 🦆 🦆 🦆 🦆</span><button class="sm" data-a="upd-log">Novedades de la ${C.VER}</button></footer>`;
  };

  /* ================= Configuración =================
     Reordena la pantalla de siempre en una ventana con categorías: mueve sus tarjetas, no las vuelve a escribir, así cada opción sigue funcionando igual */
  const GRUPOS = [['Aspecto', /estética|estilos|interfaz|pantalla completa/i, 'pal'], ['Partidos', /realismo|factores|tarjetas|goles|alargue|formaci|resumen|densidad|eventos/i, 'ball'], ['Sonido', /sonido/i, 'sound'], ['Juego', /./, 'gear']], ult = ['Partidas', 'Datos'];
  let abierta = 0;
  const cfg = () => {
    const top = $('#app .top'), box = top && top.parentNode, P = []; let cur; if (!top) return;
    for (const n of [...box.children]) {
      if (n === top || n.matches('.w-bot')) continue; if (n.matches('.grid.g2')) { P.pop().L.forEach(x => { x.hidden = true; }); [...n.children].forEach(c => P.push({ t: ($('h3', c) || c).textContent.trim(), L: [c], one: true })); cur = null; continue; }
      const h = n.matches('h2') ? n : n.querySelector(':scope>h2'); if ((h && !n.matches('#aes-mas')) || !cur) P.push(cur = { t: (h || n).childNodes[0].textContent.trim(), L: [] }); cur.L.push(n);
    }
    P.forEach(p => { p.n = p.t.replace(/^[^\p{L}¿¡]+/u, ''); p.g = ult.includes(p.n) ? 9 : GRUPOS.findIndex(g => g[1].test(p.n)); }); P.sort((a, b) => a.g - b.g);
    const win = document.createElement('div'), nav = document.createElement('nav'), pane = document.createElement('div'), B = []; win.className = 'ae-cfg'; nav.className = 'ae-cn'; nav.setAttribute('aria-label', 'Categorías de ajustes'); pane.className = 'ae-cp';
    nav.innerHTML = '<input type="search" placeholder="Buscar ajustes" aria-label="Buscar ajustes">'; pane.innerHTML = '<div class="ae-cb"><button class="sm ae-vl">← Ajustes</button><span>Ajustes</span><span>›</span><b></b><button class="ae-ib" data-a="back" aria-label="Volver al inicio" title="Volver al inicio">✕</button></div>';
    let g; P.forEach((p, i) => { const s = document.createElement('section'); if (p.one) s.className = 'ae-one'; s.append(...p.L); pane.append(s); p.s = s; if (p.g !== g) { g = p.g; const h = document.createElement('h4'); h.textContent = g === 9 ? 'Tus datos' : GRUPOS[g][0]; nav.append(h); } const b = document.createElement('button'); b.innerHTML = ic(p.g === 9 ? 'lock' : GRUPOS[p.g][2], 19); b.append(p.n); b.onclick = () => { cfg.en = true; ver(i); scrollTo(0, 0); }; nav.append(b); B.push(b); });
    const ver = i => { abierta = i; win.classList.toggle('ae-dentro', cfg.en); P.forEach((p, k) => { p.s.hidden = k !== i; B[k].classList.toggle('on', k === i); if (k === i) B[k].setAttribute('aria-current', 'true'); else B[k].removeAttribute('aria-current'); }); $('.ae-cb b', pane).textContent = P[i].n; };
    const plano = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); $('input', nav).oninput = e => { const q = plano(e.target.value.trim()), ok = P.map(p => !q || plano(p.s.textContent).includes(q)); B.forEach((b, i) => { b.hidden = !ok[i]; }); $$('h4', nav).forEach(h => { h.hidden = !!q; }); const f = ok.indexOf(true); if (q && f >= 0 && !ok[abierta]) ver(f); };
    $('.ae-vl', pane).onclick = () => { cfg.en = false; ver(abierta); scrollTo(0, 0); }; if (C.db.aesth === 'aeri') top.hidden = true; win.append(nav, pane); top.after(win); cfg.ver = ver; ver(Math.min(abierta, P.length - 1));
  };
  const mas = A['web-more']; A['web-more'] = () => { const s = $('#aes-mas'), p = s && s.closest('.ae-cp>section'); if (!p) return mas(); cfg.en = true; cfg.ver([...p.parentNode.children].indexOf(p) - 1); scrollTo(0, 0); };
  C.AERI = { shell, home, cfg, pinta };
  /** Marco de la estética en uso: el de una página web, el de Aeri o ninguno */
  C.marco = () => C.db.car ? C.Car.marco : C.skin() || (C.db.aesth === 'aeri' ? C.AERI : null);
})(globalThis.CLS);

/* UI 1.5: estéticas + estilos (paletas), menú nuevo, créditos */
(function (C) {
  'use strict';
  const A = C.A, esc = C.esc;
  const mk = (id, n, d, bg1, bg2, ac, ac2, on, extra) => Object.assign({ id, n, d, bg1, bg2, ac, ac2, on: on || '#fff' }, extra || {});
  C.AESTH = [
    { id: 'aeri', n: 'Aeri', d: 'Toda la ventana toma el color de lo que estás viendo: tus clubes, tus torneos o cada sección. Barra lateral, paneles translúcidos e inicio y ajustes rediseñados. Se combina con los estilos de colores', price: 0, cls: 'th-aeri', top: 1 },
    { id: 'promiedos', n: 'Promiedos web', d: 'La app entera como la página de Promiedos: portada de partidos, barra lateral, tabla, fixture y cuadro. Usa sus propios colores', price: 0, cls: 'th-pm', web: 1 },
    { id: 'sofaweb', n: 'Sofascore web', d: 'Tarjetas blancas, cabecera azul, partido destacado, buscador, favoritos y puntuaciones. En claro u oscuro', price: 0, cls: 'web th-ss', web: 1 },
    { id: 'nineweb', n: 'ElNine web', d: 'Negro y lima, letras gruesas, barra de competencias y bloque de goleadores. También en verde cancha', price: 0, cls: 'web th-en', web: 1 },
    { id: 'cllweb', n: 'Cancha Llena web', d: 'Negro puro y celeste, partidos por fecha, chips de posición y llaves con líneas', price: 0, cls: 'web th-cl', web: 1 },
    { id: 'clasico', n: 'Clásico', d: 'El diseño original con cohete', price: 0, cls: '' },
    { id: 'wfs', n: 'WFS', d: 'Paneles rectos, tipografía angosta y cohete', price: 500, cls: 'th-wfs th-rocket' },
    { id: 'retro', n: 'RETRO', d: 'Pantalla de terminal con líneas y scanlines', price: 500, cls: 'th-retro' }
  ];
  C.PAL_PRICE = 10000; C.AES_PRICE = 500;
  C.PALS = [
    mk('default', 'Clásico CLS', 'Negro con degradé bordó', '#08050a', '#4a0d1f', '#e53946', '#ff8a5c', '#fff', { free: true }),
    mk('jworkers', "J Worker's", 'Negro, azul y naranja', '#05070b', '#0b2a66', '#ff7a00', '#2f7bff', '#111'),
    mk('parrilla', 'Parrilla One', 'Verde, amarillo y negro', '#050a05', '#0f3a14', '#f2d21b', '#2fbf4a', '#111'),
    mk('magno', "Magno Rocat's", 'Negro, rojo y blanco', '#070707', '#3a0a0e', '#e11d2e', '#ffffff', '#fff'),
    mk('buffones', 'Los Buffones', 'Violeta, rojo y blanco', '#0e0618', '#3b1470', '#d7263d', '#c9a8ff', '#fff'),
    mk('whiterose', 'White Rose', 'Celeste y blanco (¿y si la tocás varias veces?)', '#0a1b2b', '#2a6fa8', '#8fd3ff', '#ffffff', '#002'),
    mk('baleares', 'Atlético Baleares', 'Azul, blanco, negro y amarillo', '#06101f', '#123a8a', '#ffd21f', '#ffffff', '#111'),
    mk('river', 'River Plate', 'Rojo y blanco', '#12080a', '#7a0f1c', '#e10f2a', '#ffffff', '#fff'),
    mk('santos', 'Santos de Ituzaingó', 'Amarillo, blanco y negro', '#080808', '#3a3200', '#ffd400', '#ffffff', '#111'),
    mk('chicago', 'Nueva Chicago', 'Verde y negro', '#040805', '#0e3d1c', '#1f9d45', '#7be08f', '#fff'),
    mk('allboys', 'All Boys', 'Negro y blanco', '#050505', '#222222', '#ffffff', '#9a9a9a', '#000'),
    mk('conurbano', 'Conurbano', 'Negro y naranja', '#070605', '#3a1c06', '#ff7a00', '#ffb066', '#111'),
    mk('blackunited', 'Black United', 'Amarillo y negro', '#050505', '#1c1900', '#ffd400', '#fff176', '#111'),
    mk('temperley', 'Temperley', 'Celeste pálido y blanco', '#0d1b26', '#4f86a8', '#a9d3ea', '#ffffff', '#00202f'),
    mk('agro', 'Agro Bayern', 'Rojo, verde y blanco', '#07100a', '#7a0f1a', '#d71920', '#2e9b4a', '#fff'),
    mk('huracanbuceo', 'Huracán Buceo', 'Negro, blanco, rojo y detalles amarillos y verdes', '#060606', '#3a0c10', '#e02a2a', '#ffffff', '#fff', { dets: ['#ffd400', '#2fbf4a'] }),
    mk('internacional', 'Internacional Buceo', 'Blanco y negro', '#060606', '#1c1c1c', '#f2f2f2', '#8c8c8c', '#000'),
    mk('douglas', 'Douglas Haig', 'Negro y rojo, con patos dando vueltas', '#070606', '#3a0a0a', '#d11a1a', '#ffffff', '#fff', { ducks: true }),
    mk('velez', 'Vélez Sarsfield', 'Blanco y azul pastel', '#0b1220', '#3b5a9a', '#8fb0ff', '#ffffff', '#001'),
    mk('ducks', 'Ducks Athletic', 'Azul y amarillo', '#060d24', '#1634a0', '#ffd21f', '#3d7bff', '#111'),
    mk('mecha', 'Mecha Force', 'Gris, amarillo y rojo', '#0c0c0e', '#3a3a40', '#ffcc00', '#e03030', '#111'),
    mk('miku', 'Deportivo Miku', 'Turquesa, negro y dorado', '#050808', '#07514f', '#25d9c8', '#e0b84a', '#012'),
    mk('estonia', 'Forever Estonia', 'Azul, negro, blanco y dorado', '#040610', '#0f2a73', '#d4af37', '#ffffff', '#111'),
    mk('spills', 'Spills University', 'Dorado y verde pino', '#04100a', '#0f4a2c', '#d4af37', '#1f7a4a', '#111'),
    mk('claude', 'Estilo Claude', 'Terracota cálido sobre tinta oscura', '#14110f', '#3a2a22', '#d97757', '#f1e4d2', '#1a1008'),
    mk('pastelverde', 'Pastel verde', 'Verde claro suave', '#e8f5e9', '#bfe3c6', '#3f9f5f', '#6cc48a', '#fff', { light: true }),
    mk('pastelrosa', 'Pastel rosa', 'Rosa pastel', '#fdeaf1', '#f6c6d9', '#d6567f', '#f08cae', '#fff', { light: true }),
    mk('pastelamarillo', 'Pastel amarillo', 'Amarillo pastel', '#fff8dc', '#f7e6a1', '#c9971c', '#e6c04d', '#2a1e00', { light: true })
  ];
  const ROSE_BLACK = mk('whiterose', 'Black Rose', 'Rojo y negro (¡lo descubriste!)', '#0a0a0a', '#5a0a14', '#e5233a', '#ffffff', '#fff');
  const palOf = () => { const p = C.PALS.find(x => x.id === C.db.pal) || C.PALS[0]; return p.id === 'whiterose' && C.db.roseBlack ? ROSE_BLACK : p; };
  C.palOf = palOf;
  /** 1.0.14: estéticas que se quitaron. Lo que queda después de devolver lo pagado: la clave se va, así que se devuelve una sola vez. WFS (old) se regalaba a todos: solo se devuelve si se compró antes de ese regalo */
  const FUERA = ['aes:prom', 'aes:cll', 'aes:repromiedos', 'aes:wfsold'];
  C.sinViejas = d => { const L = Array.isArray(d.owned) ? d.owned : [], n = FUERA.filter(k => L.includes(k) && (k !== 'aes:wfsold' || !d.pmSeen)).length; return { owned: L.filter(x => !FUERA.includes(x)), coins: (+d.coins || 0) + n * C.AES_PRICE, n }; };
  const migrate = () => {
    const d = C.db, v = C.sinViejas(d), era = d.aesth && !C.AESTH.some(a => a.id === d.aesth); if (era) d.aesth = 'aeri'; if (era || v.owned.length !== (d.owned || []).length) { d.owned = v.owned; d.coins = v.coins; C.save(); if (era || v.n) setTimeout(() => C.toast((era ? 'La estética que usabas ya no está, así que pasaste a Aeri. ' : 'Una estética que habías comprado ya no está. ') + (v.n ? `Te devolvimos ${v.n * C.AES_PRICE} LudwigCoins.` : ''), 9000), 1500); } d.pmSeen = 1; d.pal = d.pal || 'default';
    if (d.aesth) return; const old = d.theme || 'default', ow = d.owned || [];
    d.aesth = /wfs/.test(old) ? 'wfs' : /retro/.test(old) ? 'retro' : 'clasico'; d.pal = 'default';
    if (ow.some(x => /wfs/.test(x)) && !ow.includes('aes:wfs')) ow.push('aes:wfs'); if (ow.some(x => /retro/.test(x)) && !ow.includes('aes:retro')) ow.push('aes:retro'); d.owned = ow;
  };
  C.applyTheme = function () {
    migrate(); const a = C.AESTH.find(x => x.id === C.db.aesth) || C.AESTH[0], t = palOf(), L = !!t.light && !a.web && !a.top, md = C.web.mode(a.id), r = document.documentElement.style, b = document.body;
    const v = { bg1: t.bg1, bg2: t.bg2, ac: t.ac, ac2: t.ac2, on: t.on, tx: L ? '#1d2a22' : '#f3eef0',
      wpn: `color-mix(in srgb, ${t.bg2} 70%, ${t.bg1})`, wpn2: `color-mix(in srgb, ${t.bg2} 45%, #ffffff 8%)`, wth: `color-mix(in srgb, ${t.bg1} 70%, ${t.bg2})`,
      pn: L && 'rgba(255,255,255,.7)', pn2: L && 'rgba(255,255,255,.9)', ln: L && 'rgba(0,0,0,.16)', mut: L && '#5b6b61' };
    for (const k in v) if (v[k]) r.setProperty('--' + k, v[k]); else r.removeProperty('--' + k);
    b.className = [a.cls, md && 'md-' + md, !C.db.set.music && 'muted', 'aes-' + a.id, 'pal-' + t.id, t.ducks && 'ducks-on', L && 'pal-light', C.db.set.perf && 'perf-on', C.db.set.inf && 'inf-' + C.db.set.inf, a.web && C.web.color(a.id) && 'cust'].filter(Boolean).join(' ');
    b.style.background = a.id === 'retro' ? t.bg1 : `linear-gradient(180deg,${t.bg1} 0%,${t.bg1} 35%,${t.bg2} 125%) fixed`; C.web.recolor(); C.AERI.pinta();
  };
  const rose = { n: 0 };
  const own = k => C.db.owned.includes(k) || (C.admin && C.db.dev.unlock);
  /** Tarjeta de una estética: vista previa, nombre, descripción y botón. extra = controles propios de la que está en uso */
  C.aesCard = (a, thumb, extra) => {
    const on = C.db.aesth === a.id, ok = a.price === 0 || own('aes:' + a.id);
    return `<div class="w-pc ${on ? 'on' : ''} ${a.top ? 'top' : ''}">${thumb || `<span class="ae-pv"><img src="assets/esteticas/${a.id}.webp" alt="" width="480" height="270" loading="lazy"></span>`}<b>${esc(a.n)}</b><span class="mut sm-t">${esc(a.d)}</span><div class="row">${on ? '<span class="on-m">✔ En uso</span>' : ok ? `<button class="sm pri" data-a="ae-use" data-id="${a.id}">Usar</button>` : `<button class="sm pri" data-a="ae-buy" data-id="${a.id}"><img src="assets/coin.webp" width="18" height="18" alt=""> Comprar ${a.price}</button>`}${extra || ''}</div></div>`;
  };
  /** Tienda de estéticas y estilos (parte de la configuración) */
  C.shopHTML = () => {
    const d = C.db;
    return `<h2 id="aes-mas" style="margin-top:18px">🎭 Otras estéticas <span class="mut sm-t">(${C.AES_PRICE} LudwigCoins cada una)</span></h2><div class="w-pk">${C.AESTH.filter(a => !a.web && !a.top).map(a => C.aesCard(a)).join('')}</div>
    <h2 style="margin-top:18px">🖌️ Estilos <span class="mut sm-t">(paletas de colores · ${C.fmt(C.PAL_PRICE)} LudwigCoins cada una · se combinan con las estéticas de arriba, menos con las páginas web, que traen sus propios colores)</span></h2><div class="grid g3">${C.PALS.map(p0 => {
      const p = p0.id === 'whiterose' && d.roseBlack ? ROSE_BLACK : p0; const on = d.pal === p0.id, ok = p0.free || own('pal:' + p0.id);
      return `<div class="theme ${on ? 'on' : ''}" style="background:linear-gradient(135deg,${p.bg1},${p.bg2});--tx:${p.light ? '#1d2a22' : '#f3eef0'};color:var(--tx)"><b ${p0.id === 'whiterose' ? 'data-a="pal-egg" style="cursor:pointer;user-select:none"' : ''}>${esc(p.n)}</b><span class="sm-t" style="opacity:.8">${esc(p.d)}</span><div class="sw"><i style="background:${p.bg2}"></i><i style="background:${p.ac}"></i><i style="background:${p.ac2}"></i>${(p.dets || []).map(c => `<i style="background:${c}"></i>`).join('')}</div>${on ? '<span class="pill">✔ En uso</span>' : ok ? `<button class="sm" data-a="pal-use" data-id="${p0.id}">Usar</button>` : `<button class="sm pri" data-a="pal-buy" data-id="${p0.id}"><img src="assets/coin.webp" width="18" height="18" alt=""> Comprar ${C.fmt(C.PAL_PRICE)}</button>`}</div>`;
    }).join('')}</div>`;
  };
  A['ae-use'] = el => { C.db.aesth = el.dataset.id; C.applyTheme(); C.save(); C.go('config'); };
  A['pal-use'] = el => { C.db.pal = el.dataset.id; C.applyTheme(); C.save(); C.go('config'); };
  const buy = (key, price, apply) => el => { if (C.db.coins < price) { C.toast('Te faltan ' + C.fmt(price - C.db.coins) + ' LudwigCoins. ¡Simulá partidos y campeonatos!'); return; } C.db.coins -= price; C.db.owned.push(key + el.dataset.id); apply(el.dataset.id); C.applyTheme(); C.save(); C.toast('¡Desbloqueado!'); C.go('config'); };
  A['ae-buy'] = buy('aes:', C.AES_PRICE, id => C.db.aesth = id);
  A['pal-buy'] = buy('pal:', C.PAL_PRICE, id => C.db.pal = id);
  A['pal-egg'] = () => { if (C.db.pal !== 'whiterose') return; if (++rose.n >= 5) { rose.n = 0; C.db.roseBlack = !C.db.roseBlack; C.applyTheme(); C.save(); C.toast(C.db.roseBlack ? '🖤🌹 Black Rose' : '🤍🌹 White Rose'); C.go('config'); } };

})(globalThis.CLS);

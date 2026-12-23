/* Capa móvil: comportamiento propio de Android. Se carga después del juego y antes de arrancarlo. */
(function (C) {
  'use strict';
  const A = C.A, native = window.clsNative, esc = C.esc;
  document.documentElement.classList.add('mob');

  /* ---------- Botón Atrás ---------- */
  const PARENT = { club: 'clubs', tview: 'tmenu', tcreate: 'tmenu', lview: 'lmenu', lcreate: 'lmenu', 'intl-season': 'intl', 'intl-rank': 'intl' };
  const visible = e => e.getClientRects().length > 0;
  C.goBack = () => {
    const ov = document.querySelector('#modals').lastElementChild, an = document.querySelector('.anim'), mc = C.mc;
    if (ov) { if (!ov._lock) C.close(ov); return; }
    if (an) { if (an._res) an._res(); return; }
    if (drawer()) { A['pm-menu'](); return; }
    if (C.scr === 'match' && mc) { if (running()) pauseMatch(); else if (!mc.m.done) A['mc-exit'](); else if (mc.arg.tn) A['mc-back'](); else if (mc.arg.gira) A['gr-back'](); else A['mc-lobby'](); return; }
    if (C.scr === 'menu' || C.scr === 'intro') { C.confirm('¿Salir del juego?', () => native && native('exit'), 'Salir'); return; }
    // el botón “← …” de la pantalla ya sabe a dónde volver
    const b = C.$$('#app button').find(x => x.textContent.trim().startsWith('←') && visible(x)); if (b) b.click(); else C.go(PARENT[C.scr] || 'menu');
  };
  addEventListener('clsback', C.goBack);

  /* ---------- Tamaño de la interfaz ---------- */
  // cambia el ancho con el que se dibuja la página: letras, botones y distribución se adaptan juntos, como en un teléfono de otro tamaño
  const SIZES = { chico: ['Chico', 0.85], normal: ['Normal', 1], grande: ['Grande', 1.15] }, vp = document.querySelector('meta[name=viewport]'), vp0 = vp.content;
  const resize = () => { const k = (SIZES[C.db.set.uiSize] || SIZES.normal)[1], w = Math.round(outerWidth / k), t = k === 1 ? vp0 : `width=${w},initial-scale=${k},minimum-scale=${k},maximum-scale=${k},viewport-fit=cover`; if (vp.content !== t) vp.content = t; };
  addEventListener('resize', resize);
  C.cfgCards.unshift(s => `<div class="card"><h3>🔍 Tamaño de la interfaz</h3><p class="mut sm-t">Cambia el tamaño de los textos, los botones y las pantallas de todo el juego.</p><div class="seg" role="group" aria-label="Tamaño de la interfaz">${Object.entries(SIZES).map(([k, v]) => { const on = k === (SIZES[s.uiSize] ? s.uiSize : 'normal'); return `<button class="${on ? 'on' : ''}" aria-pressed="${on}" data-a="mob-size" data-k="${k}">${v[0]}</button>`; }).join('')}</div></div>`);
  A['mob-size'] = b => { C.db.set.uiSize = b.dataset.k; C.save(); resize(); C.go('config'); };

  /* ---------- Pantallas en horizontal ---------- */
  // el juego dibuja la pantalla y esto reacomoda sus piezas antes de que se vea: no duplica ni quita controles
  const $ = C.$, root = document.documentElement, app = $('#app'), small = matchMedia('(max-height:620px)');
  const el = (tag, cls, html) => { const e = document.createElement(tag); e.className = cls || ''; if (html) e.innerHTML = html; return e; };
  const RAIL = [['menu', 'Partidos'], ['amistoso', 'Amistoso'], ['gira', 'Gira'], ['tmenu', 'Torneos'], ['lmenu', 'Ligas'], ['intl', 'Copas'], ['clubs', 'Clubes'], ['config', 'Ajustes']];
  const parent = n => PARENT[n] || (n.startsWith('intl') ? 'intl' : n);

  const rail = () => {
    if (!C.skin() || C.web.isFull(C.scr)) return;
    const n = el('nav', 'm-rail', RAIL.map(x => C.web.go(x[0], C.web.ic(C.web.NAVI[x[0]], 20) + `<span>${x[1]}</span>`, '', x[0] === parent(C.scr))).join('')); n.setAttribute('aria-label', 'Secciones'); app.append(n);
  };

  const next = () => {
    const nx = $('#app .nx'), box = nx && nx.querySelector('.nx-c'); if (!box) return;
    const host = $('#app main') || app; let at = nx; while (at.parentElement !== host) at = at.parentElement;
    const strip = el('section', 'm-next'), more = el('div', 'm-more'), b = el('button', 'ic', '⋯'); strip.setAttribute('aria-label', 'Próximo partido');
    more.append(...box.querySelectorAll(':scope>button:not([data-a=tv-sim])')); b.setAttribute('aria-label', 'Más formas de simular'); b.dataset.a = 'mob-more'; box.append(b, more);
    const from = nx.parentElement; host.insertBefore(strip, at); strip.append(nx); if (!from.children.length) from.remove();
  };
  A['mob-more'] = b => b.closest('.nx').classList.toggle('open');
  addEventListener('click', e => { const o = $('.nx.open'); if (o && !e.target.closest('[data-a=mob-more]')) o.classList.remove('open'); });

  /** Junta en una caja los hijos de la pantalla que se ven lado a lado */
  const group = (cls, ...q) => { const L = q.map(x => $('#app main>' + x)).filter(Boolean); if (L.length < 2) return; const g = el('div', cls); L[0].before(g); g.append(...L); };
  const SKIN = {
    promiedos: () => { group('m-bar', '.pm-title', '.pm-sec'); const n = $('.m-next'), t = $('.pm-tools'); if (n && t) n.after(t); },
    sofaweb: () => { },
    nineweb: () => { $('.en-gap') && group('m-2', '.w-ov', '.en-2'); group('m-bar', '.en-ti', '.en-tabs'); },
    cllweb: () => { const c = $('.cl-ce'), f = c && c.querySelector(':scope>:has(>.cl-fx)'), o = c && c.querySelector(':scope>.w-ov'); group('m-bar', '.cl-bc', '.cl-ti'); if (f && o && !$('.cl-tv.ko')) { const g = el('div', 'm-2'); o.before(g); g.append(o, f); } }
  };

  /* ---------- Partido ---------- */
  // marcador arriba, incidencias en el medio y controles abajo; #mctl y #msusp son los del juego, solo cambian de lugar
  const running = () => C.scr === 'match' && C.mc && C.mc.started && !C.mc.m.done && !C.mc.stop;
  const match = () => {
    const ms = $('.mscreen'), MC = C.mc, body = el('div', 'm-body'), foot = el('div', 'm-foot'), pane = el('div', 'm-info'), pre = $('#mpre');
    const TABS = [['live', '📋', 'En vivo'], ['lu', '👕', 'Formaciones'], ['info', 'ℹ️', 'Datos']], meta = $('.meta', ms);
    const tabs = el('div', 'm-tabs', TABS.map(t => `<button data-a="mob-tab" data-v="${t[0]}">${t[1]}<span>${t[2]}</span></button>`).join(''));
    const go = v => { tabs.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === v)); ms.dataset.tab = v; if (v === 'live' || v === 'rt') return; const T = MC.m.T; pane.innerHTML = v === 'lu' ? C.lineupsHTML(MC.m) : v === 'info' ? C.previaHTML(T.h.club, T.a.club) : ''; if (v === 'info') pane.prepend(meta); pane.scrollTop = 0; };
    A['mob-tab'] = b => go(b.dataset.v);
    pre.after(body, foot); body.append(pre, $('#mpbar'), $('.mgrid', ms), pane); pre.append(meta);
    const pause = el('button', 'ic', '⏸'); pause.dataset.a = 'mob-pause'; pause.setAttribute('aria-label', 'Pausar'); $('#mctl').prepend(pause); $('#mctl .dng').before($('#sbtn'));
    foot.append(tabs, $('#mctl'), $('#msusp'), $('#mcam')); ms.classList.add('m-pre'); go('live');
  };
  const start = A['mc-start']; A['mc-start'] = b => { const ms = $('.mscreen.m-pre'), meta = $('.meta', ms || document); if (ms) { if (meta) $('.m-info', ms).append(meta); ms.classList.remove('m-pre'); if (C.mc.instant) $('.m-foot', ms).append($('#mpre')); } start(b); };
  const rates = C.showRates; C.showRates = MC => { rates(MC); const t = $('.m-tabs'); if ($('#mrates') && t && !t.children[3]) t.append(el('button', '', '⭐<span>Notas</span>')); if (t && t.children[3]) Object.assign(t.children[3].dataset, { a: 'mob-tab', v: 'rt' }); };
  const pauseMatch = () => {
    if (!running() || $('#modals').lastElementChild) return; const MC = C.mc, H = MC.m.T.h.club, V = MC.m.T.a.club; MC.paused++;
    C.modal(`<h3>⏸ Partido en pausa${C.xBtn}</h3><p class="c"><b>${esc(H.name)} ${esc($('#msc').textContent)} ${esc(V.name)}</b> · ${esc($('#mmin').textContent)}</p><div class="row m-pz"><button class="pri" data-a="close">▶ Continuar</button><button data-a="mob-subs">⇄ Cambios y formación</button><button class="dng" data-a="mc-exit">Salir del partido</button></div>`, '', () => { MC.paused = Math.max(0, MC.paused - 1); });
  };
  A['mob-pause'] = pauseMatch; A['mob-subs'] = b => { C.close(b.closest('.ov')); A['mc-subs'](); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) pauseMatch(); }); // una llamada o cambiar de app no hacen perder el partido

  /** Lista de secciones y una a la vez. parts = [[título, nodos que se muestran]] */
  const sel = {};
  const master = (parts, before) => {
    const box = el('div', 'm-md'), nav = el('nav'), pane = el('div', 'm-pane'), all = parts.flatMap(p => p[1]), key = C.scr;
    before.parentElement.insertBefore(box, before); new Set(all.map(n => { while (n.parentElement !== box.parentElement) n = n.parentElement; return n; })).forEach(n => pane.append(n));
    const show = i => { sel[key] = i; nav.querySelectorAll('button').forEach((b, k) => b.classList.toggle('on', k === i)); all.forEach(n => n.classList.add('m-off')); parts[i][1].forEach(n => n.classList.remove('m-off')); };
    parts.forEach((p, i) => { const b = el('button'); b.textContent = p[0]; b.onclick = () => { show(i); scrollTo(0, Math.min(scrollY, box.offsetTop)); }; nav.append(b); });
    box.append(nav, pane); show(Math.min(sel[key] || 0, parts.length - 1)); const on = nav.querySelector('.on'); nav.scrollTop = on.offsetTop - 60; box.show = show; return box;
  };
  const label = h => h.textContent.split('(')[0].trim();
  const DECOR = {
    config: () => {
      if (C.db.aesth === 'aeri') return; // Aeri ya trae los ajustes en categorías
      const top = $('#app .top'), parts = []; let cur;
      for (let n = top.nextElementSibling; n; n = n.nextElementSibling) {
        const h = n.matches('h2') ? n : n.querySelector(':scope>h2');
        if (n.matches('.grid.g2') && !cur[1].some(x => x.id)) { parts.pop(); [...n.children].forEach(c => parts.push([label(c.querySelector('h3')), [c]])); cur = null; continue; }
        if (h || !cur) parts.push(cur = [label(h || n), []]); cur[1].push(n);
      }
      return master(parts, top.nextElementSibling);
    },
    match,
    club: () => { const s = $('#squad'); if (s) master([...$('#prof').parentElement.children, s].map(c => [label(c.querySelector('h3')), [c]]), $('#prof').parentElement); }
  };
  const more = A['web-more']; A['web-more'] = () => { const box = $('.m-md'), i = box ? [...box.querySelectorAll('nav button')].findIndex(b => b.textContent.includes('Otras estéticas')) : -1; if (i < 0) more(); else { box.show(i); scrollTo(0, 0); } };

  /* menú lateral de las estéticas web: es un cajón y se cierra tocando afuera o con Atrás */
  const drawer = () => $('.pm-aside.show,[data-aside].show');
  addEventListener('click', e => { const d = drawer(); if (d && !d.contains(e.target) && !e.target.closest('[data-a=pm-menu]')) { e.preventDefault(); e.stopPropagation(); A['pm-menu'](); } }, true);

  let last; const decorate = () => {
    resize();
    root.classList.toggle('mob-upd', C.scr === 'menu' || C.scr === 'config');
    root.classList.toggle('mob-s', small.matches); if (last !== C.scr) { delete sel[C.scr]; last = C.scr; } if (native) native('awake', { on: C.web.isFull(C.scr) }); if (!small.matches) return;
    rail(); next(); if (C.scr === 'tview' && C.skin()) SKIN[C.db.aesth](); if (DECOR[C.scr]) DECOR[C.scr]();
  };
  const watch = new MutationObserver(() => { decorate(); watch.takeRecords(); }); watch.observe(app, { childList: true });
  const go = C.go; C.go = (...a) => { const r = go(...a); if (watch.takeRecords().length) decorate(); watch.takeRecords(); return r; };
  small.addEventListener('change', () => { if (C.scr && C.scr !== 'match') C.go(C.scr, C.arg); });

  // el bolillero del sorteo gira con el movimiento del mouse: el dedo cuenta igual
  document.addEventListener('touchmove', e => { const d = e.target.closest && e.target.closest('#drum'), t = e.touches[0]; if (!d) return; e.preventDefault(); d.dispatchEvent(new MouseEvent('mousemove', { clientX: t.clientX, clientY: t.clientY })); }, { passive: false });

  /* ---------- Teclado ---------- */
  // al abrirse el teclado queda menos de media pantalla: el campo que se escribe se centra en lo visible
  const seen = () => { const a = document.activeElement; if (a && a.matches('input:not([type=checkbox],[type=range]),textarea')) a.scrollIntoView({ block: 'center' }); };
  visualViewport.addEventListener('resize', seen);

  /* ---------- Archivos ---------- */
  window.clsFileReady = (name, type) => {
    const ov = C.modal(`<h3>📦 Archivo listo${C.xBtn}</h3><p style="overflow-wrap:anywhere">${esc(name)}</p><div class="row" style="margin-top:12px"><span class="sp"></span><button data-a="mob-share">📤 Compartir</button><button class="pri" data-a="mob-save">⬇️ Guardar en Descargas</button></div>`);
    A['mob-save'] = () => native('fileSave', { name, type }).then(r => { if (r.saved) { C.close(ov); C.toast('Guardado en Descargas'); } }, () => C.toast('No se pudo guardar el archivo'));
    A['mob-share'] = () => native('fileShare', { name, type }).then(() => C.close(ov), () => C.toast('No se pudo compartir el archivo'));
  };
  // Android suele no reconocer los .json descargados y los muestra en gris: se deja elegir cualquiera y el juego valida el contenido
  const pick = C.pickFile; C.pickFile = (accept, ...r) => pick(accept === '.json' ? '*/*' : accept, ...r);

  /* ---------- Sonido ---------- */
  // el motor web de Android no trae speechSynthesis: el grito de gol usa la voz del teléfono
  if (native) C.Snd.shout = () => { if (!C.db.set.perf) native('shout', { text: '¡¡¡Goooooool!!!', volume: Math.min(1, C.db.set.amb + 0.25) }).catch(() => { }); };
})(globalThis.CLS);

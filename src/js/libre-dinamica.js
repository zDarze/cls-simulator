/* 1.0.12 — Interfaz dinámica: elegir torneo con dos carruseles (etiquetas → torneos) y el centro de fin de temporada.
   Es otra forma de ver S.lview: no guarda copias de nada. Los nombres salen de las etiquetas de cada competición y lo único propio es s.tagUI = [{ id, n, logo, bg }], con el orden y las imágenes de cada etiqueta */
(function (C) {
  'use strict';
  const S = C.S, A = C.A, I = C.I, esc = C.esc, $ = C.$, Tn = C.Tourn, cn = C.clubName, plural = (n, a, b) => `${n} ${n === 1 ? a : b}`, SIN = '\u0000', on = () => C.db.set.dynUI === true;

  /* ================= Etiquetas ================= */
  const split = c => [...new Set(String(c.tags || '').split(',').map(x => x.trim()).filter(Boolean))];
  /** Etiquetas del sistema en el orden elegido. Las competiciones sin etiqueta van juntas al final, para que ninguna quede afuera */
  const tagsOf = s => {
    const ui = s.tagUI = s.tagUI || [], all = [...new Set(s.comps.flatMap(split))]; if (s.comps.some(c => !split(c).length)) all.push(SIN);
    all.forEach(n => { if (!ui.some(t => t.n === n)) ui.push({ id: C.uid(), n }); });
    return ui.filter(t => all.includes(t.n)).sort((a, b) => (a.n === SIN) - (b.n === SIN)).map(t => ({ t, id: t.id, name: t.n === SIN ? (all.length > 1 ? 'Otros torneos' : 'Torneos') : t.n, comps: s.comps.filter(c => t.n === SIN ? !split(c).length : split(c).includes(t.n)) }));
  };

  /* ================= Estado: en qué lugar quedó cada campeonato ================= */
  const MEM = {}, st = s => MEM[s.id] = MEM[s.id] || { v: 'tags', tag: null, i: 0, ci: {} };
  const cur = () => C.arg.sys, doneOf = s => s.comps.filter(c => { const T = Tn.sysTourn(s, c.id); return T && T.done; }), falta = s => Tn.sysReady(s) ? [] : s.comps.filter(c => !doneOf(s).includes(c));
  const abierta = s => Tn.sysStarted(s) && Tn.sysReady(s), bgS = u => u ? `background-image:url('${esc(u)}')` : '';
  const clubsOf = (s, c) => { const T = Tn.sysTourn(s, c.id), P = (s.pend || {})[c.id]; return (T ? T.teams : c.mode === 'links' ? (P && P.cand) || [] : c.teams).filter(id => C.club(id)); };
  const estado = (s, c) => { const T = Tn.sysTourn(s, c.id), P = (s.pend || {})[c.id]; return T && T.done ? { t: 'Campeón: ' + (Tn.multiChamp(T) ? 'varios clubes' : cn(T.champion)), b: 'Ver torneo', p: 1 } : T ? { t: `En juego, ${Math.round(Tn.progress(T) * 100)}%`, b: 'Entrar', p: Tn.progress(T) } : P && P.wait ? { t: 'Espera una decisión tuya', b: P.pre ? 'Elegir la fase previa' : 'Elegir clasificados', p: 0 } : Tn.sysStarted(s) ? { t: 'Espera a los torneos que clasifican', b: '', p: 0 } : { t: 'Sin comenzar', b: 'Comenzar la temporada', p: 0 }; };

  /* ================= Tarjetas ================= */
  const items = s => {
    const m = st(s), L = tagsOf(s); if (m.v === 'comps') { const g = L.find(x => x.id === m.tag); if (g) return g.comps.map(c => { const e = estado(s, c), n = clubsOf(s, c).length, f = (Tn.FORMATS.find(x => x.id === c.cfg.format) || {}).n || '';
      return { k: 'comp', id: c.id, name: c.name, bg: c.bg, img: c.logo || c.trophyImg, badge: C.compBadge(c, 132), l1: e.t, l2: c.info || [f, n ? plural(n, 'club', 'clubes') : ''].filter(Boolean).join(', '), p: e.p, b: e.b }; }); m.v = 'tags'; }
    const d = doneOf(s).length, open = abierta(s);
    return L.map(g => { const k = g.comps.filter(c => doneOf(s).includes(c)).length, one = g.comps.find(c => c.logo || c.trophyImg); return { k: 'tag', id: g.id, name: g.name, bg: g.t.bg, img: g.t.logo || (one && (one.logo || one.trophyImg)), badge: g.t.logo ? C.compBadge({ logo: g.t.logo }, 132) : `<span class="dy-fan">${g.comps.slice(0, 3).map(c => C.compBadge(c, 92)).join('')}</span>`, l1: plural(g.comps.length, 'torneo', 'torneos'), l2: k ? `${k} de ${g.comps.length} terminados` : '', p: k / g.comps.length, b: 'Ver torneos' }; })
      .concat({ k: 'fin', id: 'fin', name: 'FIN DE TEMPORADA', off: !open, badge: `<span class="dy-fin">${open ? '🏁' : '🔒'}</span>`, l1: open ? 'Todos los torneos terminaron' : `${d} de ${s.comps.length} torneos terminados`, l2: open ? 'Mercado de pases, canteras, economía y cierre' : 'Se abre cuando termine el último', p: open ? 1 : d / Math.max(1, s.comps.length), b: open ? 'Entrar' : 'Ver qué falta' });
  };
  const idx = (s, L) => { const m = st(s), i = m.v === 'comps' ? m.ci[m.tag] | 0 : m.i; return C.clamp(i, 0, Math.max(0, L.length - 1)); };
  const setIdx = (s, i) => { const m = st(s); if (m.v === 'comps') m.ci[m.tag] = i; else m.i = i; };
  const card = (x, i) => `<article class="dy-c ${x.k}${x.off ? ' off' : ''}" data-a="dy-card" data-i="${i}" role="option" aria-label="${esc(x.name)}. ${esc(x.l1)}">${x.bg ? `<span class="dy-cb" style="${bgS(x.bg)}"></span>` : ''}<span class="dy-em">${x.badge}</span><h3>${esc(x.name)}</h3><p>${esc(x.l1)}</p><small>${esc(x.l2 || '')}</small><i class="dy-p"><i style="transform:scaleX(${x.p})"></i></i></article>`;

  const viejo = S.lview;
  S.lview = arg => {
    if (!on() || arg.past) return viejo(arg);
    const s = arg.sys, m = st(s); s.pend = s.pend || {}; if (m.clas) return `<button class="dy-bk" data-a="dy-dyn">🎠 Volver a la interfaz dinámica</button>${viejo(arg)}`;
    if (m.v === 'fin' && !abierta(s)) { m.v = 'tags'; m.i = 0; } if (m.v === 'fin') return { html: finHTML(s), after: () => fondo(s, null) };
    const L = items(s), g = m.v === 'comps' && tagsOf(s).find(x => x.id === m.tag), started = Tn.sysStarted(s), open = abierta(s), e = (s.cal || [])[s.calI || 0];
    return { html: `<section class="dy" aria-roledescription="carrusel"><div class="dy-bg" aria-hidden="true"></div><div class="dy-fl" aria-hidden="true"></div>
      <header class="dy-h"><button data-a="${g ? 'dy-back' : 'go'}" data-s="lmenu">← ${g ? 'Etiquetas' : 'Campeonatos'}</button><div class="dy-t"><b>${esc(g ? g.name : s.name)}</b><span>${g ? esc(s.name) + ', ' : ''}${esc(Tn.sysLab(s).toLowerCase())}</span></div><button class="sm" data-a="dy-ed" title="Cambiar imágenes, orden y textos">✏️ Personalizar</button><button class="sm" data-a="dy-clas" title="Noticias, estadísticas, calendario y todo lo demás">☰ Vista completa</button></header>
      <div class="dy-s" role="listbox" tabindex="0" aria-label="${g ? 'Torneos de ' + esc(g.name) : 'Etiquetas'}">${L.map(card).join('')}<button class="dy-a l" data-a="dy-mv" data-d="-1" aria-label="Anterior">‹</button><button class="dy-a r" data-a="dy-mv" data-d="1" aria-label="Siguiente">›</button></div>
      <div class="dy-go"><button class="pri" data-a="dy-in"></button></div><div class="dy-n" aria-hidden="true">${L.map(() => '<i></i>').join('')}</div>
      <footer class="dy-f">${open ? '' : `<button data-a="${started ? 'lv-season' : 'lv-start'}">${started ? '⏩ Simular temporada' : '▶ Comenzar ' + esc(Tn.sysLab(s).toLowerCase())}</button>`}${started && !open && e ? `<button data-a="lv-calnext">📅 Simular tramo: ${esc(Tn.calLabel(s, e))}</button>` : ''}<button data-a="bans">🩹 Sancionados y lesionados</button></footer></section>${C.movesPanel(s, true)}`, after: () => { pinta(s, L, true); gestos(s); } };
  };

  /* ================= Movimiento: solo transform y opacity ================= */
  const pinta = (s, L, ya) => {
    const w = $('.dy-s'); if (!w) return; const i = idx(s, L), K = [...w.querySelectorAll('.dy-c')], X = Math.min(330, Math.max(170, w.clientWidth * 0.27)); if (ya) w.classList.add('ya');
    K.forEach((k, j) => { const d = j - i, a = Math.abs(d), x = Math.sign(d) * (a ? X * (1 + (a - 1) * 0.72) : 0); k.style.transform = `translate(-50%,-50%) translateX(${x}px) scale(${a ? Math.max(0.5, 0.8 - (a - 1) * 0.12) : 1})`; k.style.opacity = a > 3 ? 0 : a ? Math.max(0.12, 0.62 - (a - 1) * 0.2) : 1; k.style.zIndex = 20 - a; k.style.pointerEvents = a > 3 ? 'none' : ''; k.classList.toggle('on', !a); k.setAttribute('aria-selected', !a); });
    if (ya) { w.offsetWidth; w.classList.remove('ya'); } const x = L[i], b = $('.dy-go button'); b.textContent = x ? x.b : ''; b.hidden = !x || !x.b; b.classList.toggle('pri', !!x && !x.off);
    $('.dy-a.l').disabled = !i; $('.dy-a.r').disabled = i >= L.length - 1; document.querySelectorAll('.dy-n i').forEach((d, j) => d.classList.toggle('on', j === i)); fondo(s, x);
  };
  /** Fondo: la imagen elegida o el color del logo, y adelante los escudos de los clubes de ese torneo (nunca de otro) */
  let clave = ''; const azar = n => { let h = 2166136261; for (const c of n) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => ((h = Math.imul(h ^ h >>> 15, 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296; };
  const fondo = (s, x) => {
    const B = $('.dy-bg'), F = $('.dy-fl'); if (!B) return; const c = x && x.k === 'comp' && s.comps.find(k => k.id === x.id), col = x && x.img ? C.colorLogo(x.img) : null, k = [x && x.id, x && x.bg && x.bg.length, col].join('|'); if (B.dataset.k === k) return; B.dataset.k = k;
    const n = document.createElement('div'); if (x && x.bg) { n.style.cssText = bgS(x.bg); n.className = 'im'; } else if (col) { n.style.setProperty('--d1', col[0]); n.style.setProperty('--d2', col[1]); } B.appendChild(n); n.offsetWidth; n.classList.add('on'); while (B.children.length > 2) B.firstChild.remove(); const v = n.previousElementSibling; if (v) { v.classList.remove('on'); setTimeout(() => v.remove(), 600); }
    const ids = c ? clubsOf(s, c) : []; if (F.dataset.k === (x && x.id)) return; F.dataset.k = (x && x.id) || ''; if (!ids.length) { F.innerHTML = '<i class="dy-am"></i><i class="dy-am b"></i>'; return; }
    const r = azar(x.id), P = ids.map(id => [r(), id]).sort((a, b) => a[0] - b[0]).slice(0, 18).map(z => z[1]); while (P.length < 10) P.push(...P.slice(0, 10 - P.length)); F.innerHTML = P.map((id, i) => { const z = i % 3, tam = [44, 72, 112][z] * (0.8 + r() * 0.5) | 0, col = (i + 0.2 + r() * 0.6) / P.length * 100 - 4, fila = (i * 0.618 + 0.1) % 1 * 86; return `<span class="dy-e z${z}" style="left:${col.toFixed(1)}%;top:${fila.toFixed(1)}%;--x:${((r() - 0.5) * 180).toFixed()}px;--y:${((r() - 0.5) * 150).toFixed()}px;--r:${((r() - 0.5) * 24).toFixed()}deg;--t:${(16 + r() * 16 + (2 - z) * 6).toFixed(1)}s;--e:-${(r() * 30).toFixed(1)}s">${C.crest(C.club(id), tam)}</span>`; }).join('');
  };
  document.addEventListener('cls-color', () => { if (C.scr === 'lview' && $('.dy-s')) { const s = cur(), L = items(s); fondo(s, L[idx(s, L)]); } });
  const mover = d => { const s = cur(), L = items(s), i = idx(s, L), j = C.clamp(i + d, 0, L.length - 1); if (i === j) return; setIdx(s, j); pinta(s, L); };
  /** Rueda y arrastre (ratón o dedo) */
  const gestos = s => {
    const w = $('.dy-s'); if (w._g) return; w._g = true; let t0 = 0, x0 = null, mov = false; w.addEventListener('wheel', e => { const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (Math.abs(d) < 8) return; e.preventDefault(); const t = Date.now(); if (t - t0 < 220) return; t0 = t; mover(Math.sign(d)); }, { passive: false });
    w.addEventListener('pointerdown', e => { x0 = e.clientX; mov = false; }); w.addEventListener('pointermove', e => { if (x0 == null) return; const d = e.clientX - x0; if (Math.abs(d) > 60) { mov = true; x0 = e.clientX; mover(d < 0 ? 1 : -1); } }); const fin = () => { x0 = null; }; w.addEventListener('pointerup', fin); w.addEventListener('pointerleave', fin); w.addEventListener('pointercancel', fin);
    w.addEventListener('click', e => { if (mov) { e.stopPropagation(); e.preventDefault(); mov = false; } }, true); // soltar un arrastre no elige la tarjeta
  };
  addEventListener('resize', () => { if (C.scr === 'lview' && $('.dy-s')) { const s = cur(); pinta(s, items(s), true); } });
  document.addEventListener('keydown', e => {
    if (C.scr !== 'lview' || !$('.dy') || $('#modals').childElementCount || /^(input|select|textarea)$/i.test((e.target || {}).tagName) || e.ctrlKey || e.altKey || e.metaKey) return; const c = $('.dy-s');
    if (c && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); mover(e.key === 'ArrowLeft' ? -1 : 1); } else if (c && (e.key === 'Home' || e.key === 'End')) { e.preventDefault(); mover(e.key === 'Home' ? -999 : 999); }
    else if (c && (e.key === 'Enter' || e.key === ' ') && !(e.target.closest && e.target.closest('button,a'))) { e.preventDefault(); A['dy-in'](); } else if (e.key === 'Escape' || e.key === 'Backspace') { e.preventDefault(); if (st(cur()).v === 'tags') C.go('lmenu'); else A['dy-back'](); }
  });

  /* ================= Acciones ================= */
  const re = () => C.go('lview', C.arg);
  A['dy-mv'] = el => mover(+el.dataset.d); A['dy-card'] = el => { const s = cur(), L = items(s), i = idx(s, L), j = +el.dataset.i; if (i === j) A['dy-in'](); else mover(j - i); };
  A['dy-back'] = () => { st(cur()).v = 'tags'; re(); }; A['dy-clas'] = () => { st(cur()).clas = true; re(); }; A['dy-dyn'] = () => { delete st(cur()).clas; re(); };
  A['dy-in'] = () => {
    const s = cur(), m = st(s), L = items(s), x = L[idx(s, L)]; if (!x) return; if (x.k === 'tag') { m.v = 'comps'; m.tag = x.id; re(); return; }
    if (x.k === 'fin') { if (!x.off) { m.v = 'fin'; re(); return; } const F = falta(s); C.modal(`<h3>🔒 Fin de temporada${C.xBtn}</h3><p>${Tn.sysStarted(s) ? 'Se abre cuando terminen todos los torneos de la temporada. Falta terminar:' : 'La temporada todavía no empezó. Estos son los torneos que hay que jugar:'}</p>${F.map(c => `<div class="row" style="margin:6px 0">${C.compBadge(c, 28)}<b style="flex:1">${esc(c.name)}</b><span class="mut sm-t">${esc(estado(s, c).t)}</span></div>`).join('')}`); return; }
    const T = Tn.sysTourn(s, x.id), P = (s.pend || {})[x.id], el = { dataset: { id: T ? T.id : x.id } }; if (T) A['lv-open'](el); else if (P && P.wait) A[P.pre ? 'lv-pre' : 'lv-qual'](el); else if (!Tn.sysStarted(s)) A['lv-start']();
  };

  /* ================= Personalizar ================= */
  A['dy-ed'] = () => {
    const s = cur(), m = st(s), ov = C.modal('', 'w', re), g = () => tagsOf(s).find(x => x.id === m.tag), tags = m.v !== 'comps'; const { A, I } = C.local(ov);
    const fila = (o, n, x) => `<div class="dy-r" data-id="${o.id}">${tags && o.n !== SIN ? C.GRIP : ''}<div class="dy-ri">${x.logo ? C.compBadge({ logo: x.logo }, 44) : '<span class="dy-0">Logo</span>'}<button class="sm" data-a="dy-img" data-id="${o.id}" data-k="logo">${x.logo ? 'Cambiar' : 'Cargar'}</button>${x.logo ? `<button class="sm" data-a="dy-no" data-id="${o.id}" data-k="logo" aria-label="Quitar el logo">✕</button>` : ''}</div><div class="dy-rn">${tags && o.n === SIN ? `<b>${esc(n)}</b>` : `<input value="${esc(n)}" data-c="dy-nm" data-id="${o.id}" aria-label="Nombre">`}${tags ? '' : `<input value="${esc(x.info || '')}" data-c="dy-inf" data-id="${o.id}" placeholder="Texto de la tarjeta (opcional)" aria-label="Texto de la tarjeta">`}</div><div class="dy-ri"><span class="fr-th" style="${bgS(x.bg)}"></span><button class="sm" data-a="dy-img" data-id="${o.id}" data-k="bg">${x.bg ? 'Cambiar fondo' : 'Cargar fondo'}</button>${x.bg ? `<button class="sm" data-a="dy-no" data-id="${o.id}" data-k="bg" aria-label="Quitar el fondo">✕</button>` : ''}</div></div>`;
    const de = id => tags ? s.tagUI.find(t => t.id === id) : s.comps.find(c => c.id === id);
    const d = () => { $('.md', ov).innerHTML = `<h3>✏️ ${tags ? 'Etiquetas' : 'Torneos de ' + esc(g().name)}${C.xBtn}</h3><p class="mut sm-t">${tags ? 'Arrástralas para cambiar el orden. El nombre se cambia en todos los torneos que la usan. Para crear una etiqueta, escríbela en un torneo desde “Editar”. Fin de temporada va siempre al final.' : 'El nombre y el logo son los mismos del torneo: si los cambiás acá, cambian en todo el juego.'}</p><div class="dy-rs">${tags ? tagsOf(s).map(x => fila(x.t, x.name, x.t)).join('') : g().comps.map(c => fila(c, c.name, c)).join('')}</div><div class="row" style="margin-top:12px"><span class="sp"></span><button class="pri" data-a="close">Listo</button></div>`;
      if (tags) C.sortable($('.dy-rs', ov), () => { const o = [...ov.querySelectorAll('.dy-r')].map(r => r.dataset.id); s.tagUI.sort((a, b) => (o.indexOf(a.id) + 999) % 999 - (o.indexOf(b.id) + 999) % 999); C.save(); }); }; d();
    A['dy-img'] = e => C.pickFile('image/*', f => { const k = e.dataset.k, ok = v => { de(e.dataset.id)[k] = v; C.save(); d(); }; if (k === 'bg') C.readBg(f, ok); else C.readImg(f, 256, ok); }); A['dy-no'] = e => { de(e.dataset.id)[e.dataset.k] = null; C.save(); d(); };
    I['dy-inf'] = e => { de(e.dataset.id).info = e.value.trim().slice(0, 90); C.save(); };
    I['dy-nm'] = e => { const o = de(e.dataset.id), v = e.value.replace(/,/g, ' ').trim(); if (!v) { e.value = tags ? o.n : o.name; return; } if (!tags) { o.name = v; const T = Tn.sysTourn(s, o.id); if (T && !T.played) T.name = v; C.save(); return; } if (v === o.n) return; const ya = s.tagUI.find(t => t.n === v); s.comps.forEach(c => { const L = split(c); if (L.includes(o.n)) c.tags = [...new Set(L.map(x => x === o.n ? v : x))].join(', '); }); if (ya) s.tagUI = s.tagUI.filter(t => t !== o); else o.n = v; C.save(); d(); };
  };

  /* ================= Fin de temporada ================= */
  /** Reúne lo que el juego ya sabe hacer al cierre. Lo que un campeonato no usa se muestra apagado, con el motivo */
  const finHTML = s => {
    const E = s.eco, sin = 'Este campeonato no usa economía. Se activa en Editar.', mk = s.mkt && s.mkt.season === s.season ? s.mkt : null, ofr = mk && !mk.done ? mk.offers.filter(o => o.st === 'p').length : 0, sp = s.sp && s.sp.season === s.season ? s.sp.offers.filter(o => !o.st).length : null, ids = Tn.clubIds(s), al = E ? ids.filter(id => { const e = C.club(id) && C.club(id).eco; return e && e.status && e.status !== 'ok'; }).length : 0, ven = E ? vencen(s).length : 0, ret = s.retire && s.retDone !== s.season ? Tn.retireList(s).length : 0;
    const hasP = s.links.some(l => l.type === 'prom' || l.type === 'redu'), pp = Tn.promoPending(s), jugar = hasP && s.manualProm !== false && !s.promo, cierra = !jugar && !pp.length;
    const z = (ic, t, sub, act, x, ok, cls) => `<button class="dy-z ${ok ? 'ok' : ''} ${cls || ''}" ${act ? `data-a="${act}" ${x || ''}` : 'disabled'}><span class="i">${ic}</span><b>${t}</b><small>${sub}</small>${ok ? '<span class="k">Listo</span>' : ''}</button>`;
    return `<section class="dy dy-end"><div class="dy-bg" aria-hidden="true"></div><div class="dy-fl" aria-hidden="true"></div>
      <header class="dy-h"><button data-a="dy-back">← Etiquetas</button><div class="dy-t"><b>Fin de temporada</b><span>${esc(s.name)}, ${esc(Tn.sysLab(s).toLowerCase())}</span></div><button class="sm" data-a="dy-clas">☰ Vista completa</button></header>
      <div class="dy-zs">
        ${z('💱', 'Transfermarkt y mercado', mk && mk.done ? 'Ofertas resueltas. Podés seguir fichando a mano' : ofr ? plural(ofr, 'oferta sin responder', 'ofertas sin responder') : 'Ofertas y fichajes a mano', 'lv-mkt', '', mk && mk.done, 'g')}
        ${z('🏷️', 'Patrocinios', !E ? sin : s.autoSpon ? 'Gestión automática' : sp === 0 ? 'Contratos resueltos' : sp ? plural(sp, 'contrato sin responder', 'contratos sin responder') : 'Hay contratos para revisar', E && 'lv-eco', 'data-t="sp"', E && (s.autoSpon || sp === 0))}
        ${z('🆓', 'Jugadores libres', !E ? sin : (s.free || []).length ? plural(s.free.length, 'jugador sin club', 'jugadores sin club') : 'Todos tienen club', E && 'lv-eco', 'data-t="free"', E && !(s.free || []).length)}
        ${z('🧒', 'Canteras y juveniles', !E ? sin : s.autoAcad ? 'Gestión automática' : 'Invertir, ojear y subir juveniles', E && 'lv-eco', 'data-t="ca"', E && s.autoAcad)}
        ${z('🏛️', 'Presidentes y directivas', !E ? sin : 'Quién dirige cada club y cómo lo hace', E && 'dy-pres')}
        ${z('💼', 'Situación económica', !E ? sin : al ? plural(al, 'club con problemas de dinero', 'clubes con problemas de dinero') : 'Caja, deuda y balance de cada club', E && 'lv-eco', 'data-t="fin"')}
        ${z('✍️', 'Renovaciones y contratos', !E ? sin : ven ? plural(ven, 'contrato vence', 'contratos vencen') + ' al cerrar la temporada' : 'Ningún contrato vence ahora', E && 'dy-ctr', '', E && !ven)}
        <div class="dy-z dy-nx"><b>Preparar la siguiente temporada</b>
          <div class="dy-nl">${s.retire ? `<button data-a="lv-ret">👴 Retiros${ret ? ` (${ret})` : ' ✓'}</button>` : ''}${jugar ? '<button class="pri" data-a="lv-prom">🔀 Jugar el reducido y las promociones</button>' : ''}${pp.map(T => `<button class="pri" data-a="lv-open" data-id="${T.id}">Jugar ${esc(T.name)}</button>`).join('')}<button data-a="ls-edit" data-id="${s.id}">✏️ Editar el campeonato</button><button data-a="lv-auto" ${s.autoNow === s.season ? 'disabled' : ''}>🤖 Que el simulador resuelva todo</button></div>
          <button class="pri dy-ci" data-a="lv-close" ${cierra ? '' : 'disabled'}>✅ Cerrar la temporada y pasar a la siguiente</button>${cierra ? '' : '<small>Antes hay que terminar los cruces por el ascenso.</small>'}</div>
      </div></section>${C.movesPanel(s)}`;
  };
  const planteles = s => Tn.clubIds(s).flatMap(id => C.club(id) ? Tn.sqOf(s, id).players.map(p => ({ id, p })) : []);
  const vencen = s => planteles(s).filter(x => C.ctrOf(x.p) <= 1);
  A['dy-ctr'] = () => { const s = cur(), all = vencen(s); let div = (Tn.divs(s)[0] || {}).id; const ov = C.modal('', 'w'), d = () => { const L = all.filter(x => Tn.inDiv(s, div, x.id)).sort((a, b) => b.p.ovr - a.p.ovr); $('.md', ov).innerHTML = `<h3>✍️ Contratos que vencen${C.xBtn}</h3><p class="mut sm-t">Al cerrar la temporada cada club decide si renueva según su caja y el nivel del jugador. Los que no renuevan quedan libres.</p>${C.divBar(s, div, 'dy-cd', t => all.filter(x => t.includes(x.id)).length)}<div style="max-height:56vh;overflow:auto"><table class="tbl eco-t"><tr><th class="l">Jugador</th><th class="l">Club</th><th>Edad</th><th>Media</th><th>Sueldo/año</th></tr>${L.map(({ id, p }) => `<tr><td class="l">${C.flagH(p.nat)} ${C.plBtn(p.name, p.id, id)}</td><td class="l">${C.crest(C.club(id), 18)} ${esc(cn(id))}</td><td>${p.age}</td><td>${p.ovr}</td><td>${C.money(C.pSal(p))}</td></tr>`).join('') || '<tr><td colspan="5" class="mut">Ningún contrato vence en esta división.</td></tr>'}</table></div>`; }; const { A } = C.local(ov); A['dy-cd'] = e => { div = e.dataset.v; d(); }; d(); };
  A['dy-pres'] = () => { const s = cur(); let div = (Tn.divs(s)[0] || {}).id; const ov = C.modal('', 'w'), d = () => { $('.md', ov).innerHTML = `<h3>🏛️ Presidentes y directivas${C.xBtn}</h3><p class="mut sm-t">Los presidentes de 1 o 2 estrellas hacen peores fichajes y sponsors, y el club pierde plata.</p>${C.divBar(s, div, 'dy-pd')}<div style="max-height:56vh;overflow:auto"><table class="tbl eco-t"><tr><th class="l">Club</th><th class="l">Presidente</th><th>Edad</th><th>Mandato</th><th class="l">Gestión</th></tr>${Tn.clubIds(s).filter(id => C.club(id) && Tn.inDiv(s, div, id)).map(id => { const p = C.ecoOf(C.club(id)).pres; return `<tr><td class="l">${C.crest(C.club(id), 18)} ${esc(cn(id))}</td><td class="l">${esc(p.name)}</td><td>${p.age}</td><td>${p.years}</td><td class="l">${'★'.repeat(p.q)}${'☆'.repeat(5 - p.q)} ${C.QPRES[p.q]}</td></tr>`; }).join('')}</table></div>`; }; const { A } = C.local(ov); A['dy-pd'] = e => { div = e.dataset.v; d(); }; d(); };
})(globalThis.CLS);

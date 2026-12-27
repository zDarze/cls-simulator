/* UI base: arranque, enrutador, utilidades, menú, configuración, tienda, DEV */
(function (C) {
  'use strict';
  const A = C.A = {}, I = C.I = {}, S = C.S = {};
  const esc = C.esc;
  const $ = (s, r) => (r || document).querySelector(s);
  C.$ = $; C.$$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const ADMIN_HASH = 'rdiph09dq1';
  C.admin = false; try { C.admin = sessionStorage.getItem('cls_admin') === '1'; } catch (e) { }

  /* ---------- Utilidades ---------- */
  /** Aviso breve. boton = [texto, acción], para «Deshacer» */
  C.toast = function (msg, ms, boton) { if (!C.hold && C.Snd) C.Snd.sfx('notif'); const t = document.createElement('div'); t.className = 'tt'; t.textContent = msg; if (boton) { const b = document.createElement('button'); b.className = 'sm pri'; b.textContent = boton[0]; b.onclick = () => { t.remove(); boton[1](); }; t.classList.add('con-b'); t.append(b); } $('#toast').appendChild(t); setTimeout(() => t.remove(), ms || 2600); };
  C.crest = function (c, size) {
    size = size || 32; const cr = c && c.crest; let inner;
    if (cr && cr.t === 'img') inner = `<img src="${esc(cr.v)}" alt="" onerror="this.replaceWith(document.createTextNode('🛡️'))">`; else inner = (cr && cr.v) || (c ? C.defaultEmoji(c.name) : '❔');
    return `<span class="crest" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.78)}px">${inner}</span>`;
  };
  C.icon = (o, size) => o.iconImg ? `<span class="crest" style="width:${size || 22}px;height:${size || 22}px"><img src="${o.iconImg}" alt=""></span>` : `<span>${esc(o.icon)}</span>`;
  C.shirt = col => `<span class="shirt" style="background:${esc(col[0])};box-shadow:inset 0 -8px 0 ${esc(col[1] || col[0])}"></span>`;
  /** Opciones de compresión de imágenes */
  C.imgOpts = () => { const s = C.db.set; return { on: s.imgComp !== false, px: +s.imgPx || 128, q: +s.imgQ || 0.8 }; };
  const shrink = (src, max, type, q) => new Promise((res, rej) => { const img = new Image(); img.onload = () => { try { const k = Math.min(1, max / Math.max(img.width, img.height)), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(img.width * k)); cv.height = Math.max(1, Math.round(img.height * k)); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); res(cv.toDataURL(type, q)); } catch (e) { rej(e); } }; img.onerror = rej; img.src = src; });
  /** Comprime a WebP; si no mejora, devuelve la imagen original */
  C.compressImg = (url, px, q) => shrink(url, px, 'image/webp', q).then(o => o.startsWith('data:image/webp') && o.length < url.length ? o : url, () => url);
  C.readImg = function (file, max, cb) {
    if (!file) return; const o = C.imgOpts(), px = o.on ? Math.min(max, o.px) : max, fr = new FileReader();
    fr.onload = () => shrink(fr.result, px, 'image/png').then(d => o.on ? C.compressImg(d, px, o.q) : d).then(cb, () => C.toast('No se pudo leer la imagen'));
    fr.readAsDataURL(file);
  };
  /** Fondos: más grandes que un escudo, así que no usan el tamaño elegido para los escudos */
  C.readBg = (file, cb) => { const fr = new FileReader(); fr.onload = () => shrink(fr.result, 1600, 'image/webp', 0.8).then(cb, () => C.toast('No se pudo leer la imagen')); fr.readAsDataURL(file); };
  C.download = function (name, obj) { const txt0 = typeof obj === 'string' ? obj : JSON.stringify(obj); try { if (globalThis.claude && claude.use) { claude.use('downloads').then(d => { if (d) d.save({ filename: name, data: txt0 }).catch(() => C.toast('No se pudo guardar el archivo')); else C.toast('Descarga no disponible en esta vista'); }); return; } } catch (e) { } const b = new Blob([typeof obj === 'string' ? obj : JSON.stringify(obj)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); };
  C.pickFile = function (accept, cb, asText) { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => { const f = i.files[0]; if (!f) return; if (asText) { const r = new FileReader(); r.onload = () => cb(r.result, f); r.readAsText(f); } else cb(f); }; i.click(); };
  C.addCoins = function (n) { if (C.hold) { C.hold.coins += n; return; } C.db.coins = Math.max(0, (C.db.coins || 0) + n); C.save(); const e = $('#coinv'); if (e) e.textContent = C.db.coins; };
  C.coinsHTML = () => `<span class="coins"><img src="assets/coin.webp" alt="LudwigCoins"><span id="coinv">${C.db.coins}</span></span>`;
  C.fmt = n => Math.round(n).toLocaleString('es-AR');
  C.ovrChip = o => `<span class="ovr" style="background:${C.tierOf(o).col}">${o}</span>`;
  C.clubName = id => { const c = C.club(id); return c ? c.name : '(club eliminado)'; };

  /* ---------- Paneles que se pliegan (recuerdan su estado en el sistema: s.fold) ---------- */
  /** Atributos de un <details> plegable. open0 = cómo arranca */
  C.fold = (s, key, open0 = true) => { const v = (s.fold || {})[key]; return `data-fold="${key}" data-open0="${open0 ? 1 : 0}" ${(v == null ? open0 : v) ? 'open' : ''}`; };
  document.addEventListener('toggle', e => { const d = e.target, k = d.dataset && d.dataset.fold, s = C.arg && C.arg.sys; if (!k || !s) return; const F = s.fold = s.fold || {}, was = F[k] == null ? d.dataset.open0 === '1' : F[k]; if (was === d.open) return; F[k] = d.open; C.save(); }, true);
  C.CHEV = '<svg class="chev" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>';
  /** Flecha de ascenso o descenso */
  C.mvIc = up => `<span class="mvi ${up ? 'up' : 'dwn'}" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M8 13V3.500M3.500 8L8 3.500 12.500 8"/></svg></span>`;
  /** Iniciales de una división: “Primera División” → PD */
  C.initials = n => { const w = String(n || '?').split(/\s+/).filter(x => x && !/^(de|del|la|el|los|las|y)$/i.test(x)); return ((w[0] || '?')[0] + (w[1] ? w[1][0] : '')).toUpperCase(); };
  /** Logo de una competición del sistema; si no tiene, sus iniciales */
  C.compBadge = (c, size) => { const im = c && (c.logo || c.trophyImg); return im ? `<img class="cbd" src="${im}" width="${size}" height="${size}" alt="">` : `<span class="cbd" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.4)}px" aria-hidden="true">${esc(C.initials(c && c.name))}</span>`; };

  /* ---------- Dibujar solo lo que cambia ---------- */
  const CLAVES = ['a', 'c', 'i', 'id', 'k', 'v', 'mid', 'tie', 'fold', 's', 't', 'd'], AJENOS = '[data-fold],[data-pmk],[data-pmc],[data-k]';
  /** Con qué se empareja un elemento de lo dibujado con el del dibujo nuevo */
  const clave = n => n.nodeType !== 1 ? n.nodeName : n.nodeName + '|' + (n.id || CLAVES.map(k => (n.dataset || {})[k] || '').join('|').replace(/^\|+$/, '') || n.classList[0] || '');
  const iguala = (a, b) => {
    if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
    const suyo = a.nodeName === 'DETAILS' && !a.matches(AJENOS); // un panel que el juego no recuerda queda como lo dejó quien juega
    for (const x of [...a.attributes]) if (!b.hasAttribute(x.name) && !(suyo && x.name === 'open')) a.removeAttribute(x.name);
    for (const x of [...b.attributes]) if (a.getAttribute(x.name) !== x.value && !(suyo && x.name === 'open')) a.setAttribute(x.name, x.value);
    hijos(a, b);
    if (a.nodeName === 'INPUT' || a.nodeName === 'TEXTAREA') { if (a.type !== 'file' && a.value !== b.value) a.value = b.value; if (a.checked !== b.checked) a.checked = b.checked; } else if (a.nodeName === 'SELECT' && a.selectedIndex !== b.selectedIndex) a.selectedIndex = b.selectedIndex;
  };
  const hijos = (a, b) => {
    const M = new Map(), usado = new Set(); for (const n of a.childNodes) { const k = clave(n); if (M.has(k)) M.get(k).push(n); else M.set(k, [n]); } let o = a.firstChild;
    for (const n of [...b.childNodes]) { const x = (M.get(clave(n)) || []).shift(); while (o && usado.has(o)) o = o.nextSibling; if (!x) { a.insertBefore(n, o); continue; } usado.add(x); if (x === o) o = o.nextSibling; else a.insertBefore(x, o); iguala(x, n); }
    M.forEach(L => L.forEach(n => n.remove()));
  };
  const enfoca = e => { if (e && e.isConnected && e !== document.activeElement) e.focus({ preventScroll: true }); };
  /** Deja un elemento igual que con innerHTML, pero solo toca lo que cambió: siguen el foco, el desplazamiento y los paneles abiertos */
  C.morph = (el, html) => { const t = document.createElement('template'), f = document.activeElement; t.innerHTML = html; C.iconos(t.content); hijos(el, t.content); if (f && f !== document.body) enfoca(f); };

  /* ---------- Modales ---------- */
  const arriba = () => $('#modals').lastElementChild, FOCO = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])';
  /** Ventana. Los campos que cambian la marcan como sin guardar si tiene un botón con data-guarda; ov._sucio también puede ser una función que lo diga */
  C.modal = function (html, cls, onClose) {
    const ov = document.createElement('div'), md = document.createElement('div'); ov.className = 'ov'; md.className = 'md ' + (cls || ''); md.setAttribute('role', 'dialog'); md.setAttribute('aria-modal', 'true'); md.tabIndex = -1; ov._close = onClose; ov._de = document.activeElement;
    md.innerHTML = html; C.iconos(md); const pr = globalThis.Element && Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML'), rot = () => { const h = $('h3', md); if (h) md.setAttribute('aria-label', ([...h.childNodes].find(n => n.nodeType === 3 && n.data.trim()) || h).textContent.trim()); }; if (pr) Object.defineProperty(md, 'innerHTML', { get: () => pr.get.call(md), set: h => { C.morph(md, h); rot(); } }); rot();
    ov.addEventListener('mousedown', e => { if (e.target === ov && !ov._lock) C.cierra(ov); }); const toca = e => { if (typeof ov._sucio !== 'function' && e.target.type !== 'search') ov._sucio = true; }; ov.addEventListener('input', toca); ov.addEventListener('change', toca);
    ov.appendChild(md); $('#modals').appendChild(ov); md.focus({ preventScroll: true }); return ov;
  };
  /** Cierre pedido por quien juega (✕, Escape, clic afuera): si hay cambios sin guardar, antes pregunta */
  C.cierra = ov => {
    const g = () => $('[data-guarda]', ov), s = ov._sucio; if (!g() || !(typeof s === 'function' ? s() : s)) { C.close(ov); return; }
    const q = C.modal(`<h3>Hay cambios sin guardar</h3><p>Si los descartás, queda todo como estaba.</p><div class="row" style="margin-top:14px"><button data-a="close">Seguir editando</button><span class="sp"></span><button class="dng" data-a="sg-no">Descartar</button><button class="pri" data-a="sg-si">${esc(g().textContent.trim())}</button></div>`), { A } = C.local(q);
    A['sg-no'] = () => { C.close(q); C.close(ov); }; A['sg-si'] = () => { C.close(q); if (g()) g().click(); }; $('[data-a=close]', q).focus();
  };
  document.addEventListener('keydown', e => {
    const ov = arriba(); if (!ov || (e.key !== 'Escape' && e.key !== 'Tab')) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (!ov._lock) C.cierra(ov); return; }
    const L = [...ov.querySelectorAll(FOCO)].filter(x => x.getClientRects().length), a = document.activeElement, u = L[L.length - 1]; if (!L.length) { e.preventDefault(); return; }
    if (!ov.contains(a) || (e.shiftKey ? a === L[0] || a === ov.firstChild : a === u)) { e.preventDefault(); (e.shiftKey ? u : L[0]).focus(); }
  });
  /** Acciones propias de una ventana o de una parte de ella: const { A, I } = C.local(ov). No pisan a las de otra y se van con ella al cerrarla. Las que no define son las del juego */
  C.local = el => el._h = el._h || { A: Object.create(A), I: Object.create(I) };
  C.close = function (ov) { ov = ov || $('#modals').lastElementChild; if (!ov) return; const suyo = ov.contains(document.activeElement); ov.remove(); if (ov._close) ov._close(); if (suyo) { const m = arriba(); enfoca(!m || m.contains(ov._de) ? ov._de : m.firstChild); } };
  A.close = el => C.cierra(el.closest('.ov'));
  C.xBtn = '<button class="x ic sm" data-a="close" aria-label="Cerrar">✕</button>';
  C.ask = function (title, fields, ok, okLabel) {
    const ov = C.modal(`<h3>${esc(title)}${C.xBtn}</h3>${fields.map((f, i) => `<label>${esc(f.l)}</label>${f.type === 'select' ? `<select data-f="${i}">${f.opts.map(o => `<option value="${esc(o[0])}">${esc(o[1])}</option>`).join('')}</select>` : `<input data-f="${i}" type="${f.type || 'text'}" value="${esc(f.v == null ? '' : f.v)}" ${f.min != null ? `min="${f.min}"` : ''} ${f.max != null ? `max="${f.max}"` : ''} style="width:100%">`}`).join('')}<div class="row" style="margin-top:12px"><span class="sp"></span><button class="pri" data-a="ask-ok" data-guarda>${okLabel || 'Aceptar'}</button></div>`);
    const lee = () => fields.map((f, i) => $(`[data-f="${i}"]`, ov).value), era = lee().join('\n'); ov._sucio = () => lee().join('\n') !== era;
    ov._ok = () => { const vals = lee(); if (ok(vals) !== false) C.close(ov); };
    const first = $('input,select', ov); if (first) first.focus(); ov.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') ov._ok(); }); return ov;
  };
  A['ask-ok'] = el => el.closest('.ov')._ok();
  /** Pregunta antes de seguir. El botón es rojo porque casi siempre se pierde algo; suave = no se pierde nada */
  C.confirm = function (msg, yes, label, suave) { const ov = C.modal(`<h3>${esc(msg)}</h3><div class="row" style="margin-top:12px"><span class="sp"></span><button data-a="close">Cancelar</button><button class="pri ${suave ? '' : 'dng'}" data-a="cf-ok">${label || 'Confirmar'}</button></div>`); ov._yes = yes; $(suave ? '.pri' : '[data-a=close]', ov).focus(); };
  A['cf-ok'] = el => { const ov = el.closest('.ov'); C.close(ov); ov._yes(); };

  /* ---------- Selector de clubes (por categorías, como carpetas) ---------- */
  C.pickClubs = function (o) {
    const sel = new Set((o.pre || []).filter(id => !C.oculto(C.club(id)))); const ex = new Set(o.exclude || []); const used = new Set(o.used || []); let q = '', hideUsed = false; const sec = {}, opn = new Map();
    const ov = C.modal('', 'w'), isOpen = k => q || (opn.has(k) ? opn.get(k) : o.open) ? 'open' : ''; const { A } = C.local(ov);
    const draw = () => {
      if (!q) $$('details[data-k]', ov).forEach(d => opn.set(d.dataset.k, d.open));
      const cats = C.db.cats.map(cat => {
        const two = C.tagsOf(cat, true).length > 0, s2 = two && sec[cat.id], tid = s2 ? 'tagId2' : 'tagId', known = C.tagsOf(cat, s2);
        const tags = known.map(t => {
          const cl = C.visibles().filter(c => c.catId === cat.id && c[tid] === t.id && !ex.has(c.id) && !(hideUsed && used.has(c.id)) && (!q || (c.name + ' ' + c.nick + ' ' + c.abbr).toLowerCase().includes(q)));
          if (!cl.length) return ''; const ids = cl.map(c => c.id).join(',');
          return `<details class="tree" data-k="${t.id}" ${isOpen(t.id)}><summary>${C.icon(t)} ${esc(t.name)} <span class="mut sm-t">(${cl.length})</span>${o.multi ? `<button class="sm" data-a="pk-all" data-ids="${ids}" style="margin-left:auto">Marcar/desmarcar todos</button>` : ''}</summary><div class="lv">${cl.map(c => `<div class="it ${sel.has(c.id) ? 'sel' : ''} ${used.has(c.id) ? 'used' : ''}" data-a="pk-it" data-id="${c.id}">${C.crest(c, 24)} <span>${esc(c.name)}</span><span class="sp"></span><span class="sm-t">${C.clubMedia(c)}</span></div>`).join('')}</div></details>`;
        }).join('');
        const orphans = C.visibles().filter(c => c.catId === cat.id && !known.some(t => t.id === c[tid]) && !ex.has(c.id) && !(hideUsed && used.has(c.id)) && (!q || (c.name + ' ' + c.nick + ' ' + c.abbr).toLowerCase().includes(q)));
        const oh = orphans.length ? `<div class="lv">${tags.trim() ? `<div class="mut sm-t" style="padding:4px 8px">Sin etiqueta${s2 ? ' secundaria' : ''}</div>` : ''}${orphans.map(c => `<div class="it ${sel.has(c.id) ? 'sel' : ''} ${used.has(c.id) ? 'used' : ''}" data-a="pk-it" data-id="${c.id}">${C.crest(c, 24)} ${esc(c.name)}</div>`).join('')}</div>` : '';
        if (!tags.trim() && !oh) return '';
        return `<details class="tree" data-k="${cat.id}" ${isOpen(cat.id)}><summary ${two ? `data-a="pk-cat" data-id="${cat.id}" title="Tocá otra vez para cambiar entre etiquetas primarias y secundarias"` : ''}>${C.icon(cat)} ${esc(cat.name)}${two ? `<span class="tagsw ${s2 ? 's' : ''}">${s2 ? 'Etiqueta secundaria' : 'Etiqueta primaria'}</span>` : ''}</summary><div class="lv">${tags}${oh}</div></details>`;
      }).join('');
      $('.md', ov).innerHTML = `<h3>${esc(o.title || 'Elegir club')}${C.xBtn}</h3><div class="row"><input id="pkq" placeholder="Buscar club…" value="${esc(q)}" style="flex:1"><span class="pill" id="pkn">${sel.size} seleccionados</span>${o.multi ? '<button class="pri" data-a="pk-done" data-guarda>Listo</button>' : ''}</div>${used.size ? `<div class="row" style="margin:6px 0"><button class="sm" data-a="pk-usel">🔵 Seleccionar los seleccionados previamente (${used.size})</button><button class="sm" data-a="pk-uhide">${hideUsed ? '👁️ Mostrar' : '🙈 Ocultar'} los seleccionados previamente</button></div>` : ''}<div style="margin-top:10px">${cats || '<p class="mut">No hay clubes. Creá o importá algunos en “Clubes”.</p>'}</div>`;
      const inp = $('#pkq', ov); inp.oninput = () => { q = inp.value.toLowerCase(); draw(); };
    };
    const era = sel.size && [...sel].join(); ov._sucio = () => o.multi && (sel.size && [...sel].join()) !== era; ov._pk = { sel, o, draw, ov };
    A['pk-it'] = el => { const id = el.dataset.id; if (!o.multi) { C.close(ov); o.onDone([id]); return; } if (sel.has(id)) sel.delete(id); else sel.add(id); el.classList.toggle('sel'); $('#pkn', ov).textContent = sel.size + ' seleccionados'; };
    A['pk-all'] = (el, e) => { e.preventDefault(); const ids = el.dataset.ids.split(','); const all = ids.every(i => sel.has(i)); ids.forEach(i => all ? sel.delete(i) : sel.add(i)); draw(); };
    /* cerrada → primarias → secundarias → cerrada */
    A['pk-cat'] = (el, e) => { e.preventDefault(); const d = el.closest('details'), id = el.dataset.id; if (!d.open) { sec[id] = false; d.open = true; } else if (!sec[id]) sec[id] = true; else { sec[id] = false; d.open = false; } draw(); };
    A['pk-usel'] = () => { used.forEach(i => { if (!ex.has(i)) sel.add(i); }); draw(); };
    A['pk-uhide'] = () => { hideUsed = !hideUsed; draw(); };
    A['pk-done'] = () => { C.close(ov); o.onDone([...sel]); };
    draw();
  };
  const $$ = C.$$;

  /* ---------- Autocompletar clubes ---------- */
  C.norm = x => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  /** Club que se llama así, sin mirar mayúsculas ni acentos. first = ids que se prefieren si hay varios con el mismo nombre */
  C.clubByName = (name, first) => { const k = C.norm(name), L = k ? C.db.clubs.filter(c => C.norm(c.name) === k) : []; return L.find(c => first && first.includes(c.id)) || L[0]; };
  /** Campo para escribir un club: C.clubAuto(ventana) le agrega la lista. attrs = atributos del input */
  C.clubInput = (value, attrs) => `<span class="clu"><input value="${esc(value || '')}" data-club role="combobox" aria-expanded="false" aria-autocomplete="list" autocomplete="off" ${attrs}><button type="button" class="clu-b" data-a="clu-all" tabindex="-1" aria-label="Ver todos los clubes">${C.CHEV}</button></span>`;
  /** Lista de clubes de los campos C.clubInput de una ventana: aparece al escribir (Tab o Enter ponen el marcado) o con la flecha, que muestra todos. first = ids que van arriba */
  C.clubAuto = (ov, first) => { const { A } = C.local(ov);
    const own = new Set(first || []), all = C.db.clubs.filter(c => !C.oculto(c) || own.has(c.id)).map(c => ({ c, k: C.norm(c.name), o: own.has(c.id) ? 0 : 1 })).sort((a, b) => a.o - b.o || a.c.name.localeCompare(b.c.name)); let pop = null, inp = null, L = [], hl = -1, shown = 0;
    const close = () => { if (!pop) return; pop.remove(); pop = null; inp.setAttribute('aria-expanded', 'false'); };
    const more = () => { pop.insertAdjacentHTML('beforeend', L.slice(shown, shown + 60).map((x, i) => `<div class="it" role="option" aria-selected="false" data-n="${shown + i}">${C.crest(x.c, 22)}<span>${esc(x.c.name)}</span></div>`).join('')); shown = Math.min(L.length, shown + 60); };
    const mark = i => { while (i >= shown && shown < L.length) more(); [...pop.children].forEach((e, j) => { e.classList.toggle('sel', j === i); e.setAttribute('aria-selected', j === i); }); hl = i; if (i >= 0) pop.children[i].scrollIntoView({ block: 'nearest' }); };
    const open = (el, q) => {
      close(); inp = el; const at = x => x.k.startsWith(q) ? 0 : x.k.includes(' ' + q) ? 1 : 2; L = q ? all.filter(x => x.k.includes(q)).sort((a, b) => at(a) - at(b)) : all; if (!L.length) return;
      pop = document.createElement('div'); pop.className = 'clu-p'; pop.setAttribute('role', 'listbox'); pop.setAttribute('aria-label', 'Clubes'); shown = 0; more(); pop.onscroll = () => { if (shown < L.length && pop.scrollTop + pop.clientHeight > pop.scrollHeight - 80) more(); };
      inp.after(pop); inp.setAttribute('aria-expanded', 'true'); mark(q ? 0 : -1); pop.scrollIntoView({ block: 'nearest' });
    };
    const pick = i => { const c = L[i].c, el = inp; close(); el.value = c.name; el.dataset.cid = c.id; el.dispatchEvent(new Event('change', { bubbles: true })); };
    ov.addEventListener('input', e => { if (!e.target.matches('[data-club]')) return; delete e.target.dataset.cid; const q = C.norm(e.target.value); if (q) open(e.target, q); else close(); });
    ov.addEventListener('keydown', e => {
      if (!e.target.matches('[data-club]')) return; const k = e.key, d = { ArrowDown: 1, ArrowUp: -1 }[k];
      if (d) { e.preventDefault(); if (!pop) open(e.target, ''); else mark(C.clamp(hl + d, 0, L.length - 1)); return; } if (!pop) return;
      if (k === 'Escape') { e.stopPropagation(); close(); } else if ((k === 'Enter' || (k === 'Tab' && !e.shiftKey)) && hl >= 0) { if (k === 'Enter') e.preventDefault(); pick(hl); }
    });
    /* tocar la lista o la flecha no le saca el foco al campo */
    ov.addEventListener('mousedown', e => { if (e.target.closest('.clu-p,.clu-b')) e.preventDefault(); else if (!e.target.closest('.clu')) close(); });
    ov.addEventListener('focusout', e => { if (e.target === inp) close(); });
    ov.addEventListener('click', e => { const x = e.target.closest('.clu-p [data-n]'); if (x) pick(+x.dataset.n); });
    A['clu-all'] = b => { const el = b.previousElementSibling.matches('input') ? b.previousElementSibling : b.parentNode.querySelector('input'), was = pop && inp === el; if (was) { close(); return; } if (matchMedia('(pointer:fine)').matches) el.focus(); open(el, ''); };
  };

  /* ---------- Enrutador ---------- */
  C.scr = null; C.arg = null;
  const MADRE = { partidas: 'config', 'carrera-nueva': 'carrera', 'carrera-paquetes': 'carrera', hist: 'clubs', club: 'clubs', tview: 'tmenu', tcreate: 'tmenu', lview: 'lmenu', lcreate: 'lmenu', lmap: 'lmenu', 'intl-season': 'intl', 'intl-t': 'intl', 'intl-q': 'intl', 'intl-rank': 'intl' };
  /** Sección a la que pertenece una pantalla, para marcarla en las barras: un torneo de un campeonato libre es de Campeonato libre, y uno de gira, de Gira */
  C.seccion = (name = C.scr, a = C.arg) => { const T = (a && a.T) || {}; return T.intl ? 'intl' : T.sys ? 'lmenu' : T.fr || (name === 'tcreate' && C.tc && C.tc.fr) ? 'gira' : MADRE[name] || name; };
  const MUSIC = { menu: 'menu', clubs: 'menu', amistoso: 'menu', gira: 'menu', config: 'menu', partidas: 'menu', carrera: 'menu', 'carrera-nueva': 'menu', 'carrera-paquetes': 'menu', dt: 'menu', 'dt-pl': 'menu', 'dt-cal': 'menu', 'dt-comp': 'menu', 'dt-yo': 'menu', 'dt-mu': 'menu', 'dt-re': 'menu', 'dt-av': 'menu', tmenu: 'torneo', tcreate: 'torneo', intl: 'torneo', 'intl-season': 'torneo', 'intl-q': 'torneo', 'intl-rank': 'torneo', 'intl-t': 'copa', lmenu: 'libre', lcreate: 'libre', lmap: 'libre', match: null };
  /* pantallas que se arman solas al dibujarse: van siempre enteras */
  const ENTERAS = new Set(['intro', 'menu', 'match', 'multi', 'lmap', 'config']), mismo = (a, b) => a === b || (a && b && typeof a === 'object' && typeof b === 'object' && ['T', 'sys', 'y', 't', 'id', 'past'].every(k => a[k] === b[k]));
  /* pantallas hijas: al volver a la madre se recupera la posición del scroll */
  const PARENT = { club: 'clubs', hist: 'clubs', tview: 'tmenu', lview: 'lmenu', tcreate: 'tmenu', lcreate: 'lmenu', lmap: 'lmenu' }, scrollMem = {};
  C.go = function (name, arg) {
    if (C.db.car) name = C.Car.va(name); const prev = C.scr, antes = C.arg, foco = document.activeElement, y = window.scrollY || document.documentElement.scrollTop || 0; if (prev) scrollMem[prev] = y;
    if (name !== 'match') C.songStop(); if (name === 'config' && prev !== 'config') { C.realDraft = null; C.AERI.cfg.en = false; }
    if (C.live && C.live.stop) C.live.stop(); C.live = null; C.scr = name; C.arg = arg;
    const it = name === 'intl-t' ? arg : ((arg && (arg.T || (arg.tn && arg.tn.T))) || {}).intl; if (it) document.body.dataset.cup = it.t; else delete document.body.dataset.cup; // estética de la copa
    const res = S[name](arg); const app = $('#app');
    const html = typeof res === 'string' ? res : res && res.html; if (html != null) {
      const sk = C.marco(), h = (sk && name !== 'intro' ? sk.shell(name, html) : html) + C.web.bottom(name), k = prev === name && foco && app.contains(foco) && clave(foco);
      if (prev === name && !ENTERAS.has(name) && mismo(antes, arg) && !$('#drawbox')) C.morph(app, h); else app.innerHTML = h; if (res.after) res.after(); C.iconos(app);
      if (k && !foco.isConnected) enfoca([...app.querySelectorAll(foco.tagName)].find(e => clave(e) === k));
    }
    let to = 0; if (prev === name) to = y; else if (PARENT[prev] === name) to = scrollMem[name] || 0;
    window.scrollTo(0, to); if (to) [30, 120].forEach(ms => setTimeout(() => window.scrollTo(0, to), ms));
    const m = name === 'tview' ? (arg && arg.T && C.Tourn.isCup(arg.T) ? 'copa' : 'liga') : name === 'lview' ? 'libre' : MUSIC[name];
    if (m !== undefined) C.Snd.music(m);
    if (name !== 'match') C.Snd.ambient(false);
    C.presence(name, arg);
  };
  /* Discord Rich Presence (solo en la app de escritorio): details = qué hace, state = el detalle */
  const PRES = { intro: ['En el menú principal'], menu: ['En el menú principal'], config: ['Configurando el juego', '', 'config'], clubs: ['Editando clubes'], club: ['Editando clubes'],
    partidas: ['Eligiendo una partida'], amistoso: ['Preparando un amistoso'], gira: ['Organizando una gira'], tmenu: ['En el menú de torneos', '', 'torneo'], tcreate: ['Creando un torneo', '', 'torneo'],
    lmenu: ['En el campeonato libre', '', 'libre'], lcreate: ['Armando un campeonato libre', '', 'libre'], lmap: ['Armando un campeonato libre', '', 'libre'], intl: ['En las copas internacionales', '', 'torneo'], 'intl-season': ['En las copas internacionales', '', 'torneo'],
    'intl-q': ['En las copas internacionales', '', 'torneo'], 'intl-rank': ['En las copas internacionales', '', 'torneo'] };
  const SMALL = { partido: 'Partido', torneo: 'Torneo', libre: 'Campeonato libre', config: 'Ajustes y tienda' };
  C.presence = function (name, arg) {
    if (!window.clsDiscord) return;
    try {
      const T = arg && (arg.T || (arg.tn && arg.tn.T)), tn = T && T.name, sys = (arg && arg.sys) || (T && C.Tourn.sysOf(T));
      let p = PRES[name] ? PRES[name].slice() : ['En el menú principal'], start;
      if (name === 'club') p[1] = (C.club(arg) || {}).name;
      else if (name === 'tview' || name === 'multi' || name === 'intl-t') p = ['Compitiendo en un torneo', sys ? `${tn} · ${sys.name}` : tn, sys ? 'libre' : 'torneo'];
      else if (name === 'lview') p = ['Compitiendo en un campeonato libre', `${sys.name} · Temporada ${sys.season}`, 'libre'];
      else if (name === 'match') {
        const m = C.mc && C.mc.m, mode = tn || (arg.gira ? 'Gira' : 'Amistoso');
        p = ['Jugando un partido', m ? `${m.T.h.club.name} vs ${m.T.a.club.name} · ${mode}` : mode, 'partido']; start = Date.now();
      }
      window.clsDiscord.set({ details: p[0], state: p[1] || '', smallImage: p[2], smallText: SMALL[p[2]], start });
    } catch (e) { console.warn('Discord presence', e); }
  };
  /* si una acción falla, se avisa: un botón nunca queda mudo */
  C.oops = e => { console.error(e); C.toast('⚠️ Algo falló: ' + (e && e.message || e), 7000); };
  const run = (f, t, e) => { try { const r = f(t, e); if (r && r.catch) r.catch(C.oops); } catch (x) { C.oops(x); } };
  /** Acción de un botón o campo: primero las de su ventana y después las del juego */
  C.accion = (t, k, n) => { for (let e = t; e; e = e.parentElement) if (e._h && Object.keys(e._h[k]).includes(n)) return e._h[k][n]; return C[k][n]; };
  const oye = (ev, d, k) => document.addEventListener(ev, e => { const t = e.target.closest(`[data-${d}]`), f = t && C.accion(t, k, t.dataset[d]); if (f) run(f, t, e); });
  oye('click', 'a', 'A'); oye('change', 'c', 'I'); oye('input', 'i', 'I');
  A.back = () => C.go('menu');
  A.go = el => {
    const go = () => C.go(el.dataset.s, el.dataset.arg ? JSON.parse(el.dataset.arg) : undefined), mc = C.mc;
    if (C.scr === 'match' && mc && mc.started && !mc.m.done && !mc.stop) C.confirm('¿Salir del partido? Si es de un torneo, no se contará como jugado.', go, 'Salir'); else go();
  };

  /* ---------- Arranque e intro ---------- */
  C.boot = async function () {
    await C.abreMotor(); await C.loadDB(); C.applyTheme(); C.Snd.setVol();
    C.onSaveError = () => C.toast('⚠️ No se pudo guardar (almacenamiento lleno). Exportá tus datos.', 5000);
    const vuelve = C.alAbrir(); C.go(vuelve || C.skin() || C.loadNote ? 'menu' : 'intro');
    if (C.loadNote) C.modal(`<h3>💾 Tus partidas</h3><p>${C.esc(C.loadNote)}</p><div class="row"><span class="sp"></span><button class="pri" data-a="close">Entendido</button></div>`);
  };
  S.intro = () => {
    C.Snd.music('menu', 9000);
    let done = false; const skip = () => { if (done) return; done = true; document.removeEventListener('keydown', kd); if (C.scr === 'intro') C.go('menu'); };
    const kd = e => { if (e.code === 'Space' && C.scr === 'intro') { e.preventDefault(); skip(); } };
    document.addEventListener('keydown', kd); setTimeout(skip, 9000);
    A['intro-skip'] = skip;
    return `<div class="intro" data-a="intro-skip"><img src="assets/ludwig.webp" alt="Ludwig Qüide"><div style="font-size:14px;color:var(--mut);letter-spacing:4px">PRESENTA</div><div class="logo">Simulador de Fútbol<small>CLS</small></div><div style="font-size:20px">Hecho por <b>Ludwig Qüide</b></div><div class="mut blink">Presiona ESPACIO para saltar</div></div>`;
  };
  /* ---------- Menú principal ---------- */
  C.VER = '@VERSION@';
  C.SVG_TROPHY = s => `<svg viewBox="0 0 64 64" width="${s || 30}" height="${s || 30}" fill="#fff"><path d="M18 6h28v4h10v8c0 8-6 14-14 15-2 4-5 7-9 8v6h7v6H24v-6h7v-6c-4-1-7-4-9-8-8-1-14-7-14-15v-8h10V6zm-6 8v4c0 4 3 8 8 9V14h-8zm40 0h-8v13c5-1 8-5 8-9v-4z"/></svg>`;
  /** Botón del menú: ícono PNG y, en modo rendimiento, el emoji de siempre */
  const mBt = (s, png, emo, t, sub) => `<button class="bt" data-a="go" data-s="${s}"><span class="i"><img class="i-png" src="assets/icons/${png}.webp" alt="" width="40" height="40"><span class="i-emo">${emo}</span></span><span class="t">${t}<small>${sub}</small></span></button>`;
  S.menu = () => C.marco() ? C.marco().home() : { html: `
    <canvas class="msp" aria-hidden="true"></canvas><div class="menu-ball">⚽</div>
    <div class="corner">${C.partidaTag()}${C.coinsHTML()}<button class="ic" data-a="mute" title="Música">${C.db.set.music > 0 ? '🔊' : '🔇'}</button></div>
    <div class="menu m3">
      <div class="logo"><small>Simulador de Fútbol</small>CLS</div>
      ${mBt('carrera', 'carrera', '📋', 'Modo carrera', 'Dirigí un club temporada tras temporada')}
      ${mBt('amistoso', 'amistoso', '⚽', 'Partido amistoso', 'Dos clubes, un partido')}
      ${mBt('gira', 'gira', '🚌', 'Gira', 'Amistosos de pretemporada')}
      ${mBt('tmenu', 'torneos', '🏆', 'Torneos', 'Ligas, copas y diez formatos')}
      ${mBt('lmenu', 'libre', '🛡️', 'Campeonato libre', 'Temporadas, ascensos y descensos')}
      ${mBt('intl', 'intl', '🌍', 'Campeonato Internacional', 'Las copas entre ligas')}
      ${mBt('clubs', 'clubs', '👥', 'Clubes y categorías', 'Planteles, escudos y estadios')}
      ${mBt('config', 'config', '⚙️', 'Ajustes y tienda', 'Estéticas, estilos y ajustes')}
      <div class="credit"><img src="assets/ludwig.webp" alt=""><span>Hecho por <b>Ludwig Qüide</b><small>Con aportes de <b>Poland</b>, <b>Darzee</b> y <b>Jerenic</b> en materiales visuales, testeos e ideas.</small></span></div>
    </div>
    <button class="upd-btn" data-a="upd-log">📋 Actualización ${C.VER}</button><div class="menu-tag">JUGÁ · COMPETÍ · DISFRUTÁ</div><div class="ver">Versión ${C.VER}</div>
    <div class="ducks">🦆 🦆 🦆 🦆 🦆</div>`, after: () => C.space.start($('.msp')) };
  C.muteIcon = () => C.db.set.music > 0 ? '🔊' : '🔇';
  A.mute = () => { C.db.set.music = C.db.set.music > 0 ? 0 : 0.6; C.Snd.setVol(); C.save(); document.body.classList.toggle('muted', !C.db.set.music); C.$$('[data-a=mute]').forEach(b => { if (!b.querySelector('svg')) b.textContent = C.muteIcon(); }); };

  /* ---------- Configuración + tienda ---------- */
  /* cada módulo agrega sus tarjetas de configuración acá: () => html */
  C.cfgCards = [];
  S.config = () => {
    const s = C.db.set;
    const html = `<div class="top"><button data-a="back">← Inicio</button><h2>⚙️ Ajustes y tienda</h2><span class="sp"></span>${C.coinsHTML()}</div>
    ${C.web.picker()}
    <h2 style="margin-top:22px">🎛️ Ajustes</h2><div class="grid g2">
      <div class="card"><h3>🔊 Sonido</h3>
        <label>Volumen de la música: <b id="v1">${Math.round(s.music * 100)}%</b></label><input type="range" min="0" max="100" value="${Math.round(s.music * 100)}" data-i="vol-m">
        <label>Volumen del sonido ambiente: <b id="v2">${Math.round(s.amb * 100)}%</b></label><input type="range" min="0" max="100" value="${Math.round(s.amb * 100)}" data-i="vol-a">
        <label>Intensidad del ambiente: <b id="v-ai">${Math.round(C.aj('ambI') * 50)}%</b></label><input type="range" min="0" max="100" step="5" value="${Math.round(C.aj('ambI') * 50)}" data-i="amb-i"><p class="mut sm-t" style="margin:2px 0 8px">Cuánto sube y baja la hinchada según el partido: clásicos, finales, cancha llena, cierres parejos y goles. En 0% suena siempre igual. Por defecto, 50%.</p>
        <label><input type="checkbox" ${s.muteAmb ? 'checked' : ''} data-c="mute-a"> Silenciar hinchada y gol durante los partidos (los palos y silbatos siguen sonando)</label>
        <label><input type="checkbox" ${s.goalShout ? 'checked' : ''} data-c="goal-shout"> Gente gritando “¡GOL!” cuando se marca un gol</label>
        <label><input type="checkbox" ${s.battle ? 'checked' : ''} data-c="cfg-battle"> Batalla de hinchadas: suenan las dos hinchadas a la vez, la local más fuerte (en cancha neutral, la del club con más socios y aforo). No se juega si ninguno de los dos clubes tiene audios de hinchada propios</label>
        <div class="au-gen"><button data-a="song" data-id="gen">🎵 Sonidos generales <span class="pill">${C.audCount('gen')}/5</span></button><span class="mut sm-t">Los audios de gol y de hinchada que suenan cuando un club no tiene los suyos.${C.GENERICOS.length ? '' : ' Solo suenan audios importados.'}</span></div>${C.genRows()}</div>
      <div class="card"><h3>🎚️ Efectos de sonido</h3><p class="mut sm-t">Elegí qué sonidos querés escuchar. El volumen es el del sonido ambiente.</p>${C.sndRows()}</div>
      ${C.cfgCards.map(f => f(s)).join('')}
      <div class="card"><h3>💾 Datos</h3><div class="row">${C.db.car ? '' : '<button data-a="exp-all">Exportar todo</button><button data-a="imp-all">Importar todo</button>'}${window.clsFS ? '<button data-a="baks">Copias de seguridad</button>' : '<button data-a="prev-exp" title="La partida tal como estaba antes de abrirla con esta versión">Exportar la copia de la versión anterior</button>'}<button data-a="save-now">Guardar ahora</button>${C.db.car ? '' : '<button class="dng" data-a="reset-all">Borrar todo</button>'}</div>
        <label for="autoS">Guardado automático</label><select id="autoS" data-c="autoS">${[[0, 'Con cada cambio'], [1, 'Cada minuto'], [5, 'Cada 5 minutos'], [15, 'Cada 15 minutos']].map(o => `<option value="${o[0]}" ${(s.autoS || 0) === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select><p class="mut sm-t" style="margin:2px 0 8px">Al cerrar el juego siempre se guarda. Más espaciado alivia los equipos lentos, pero si se corta la luz se pierde lo último. Por defecto, con cada cambio.</p>
        ${window.clsFS ? `<label for="bakF">Frecuencia de las copias de seguridad</label><select id="bakF" data-c="bakF">${[['hora', 'Cada hora de juego'], ['dia', 'Una por día'], ['3d', 'Cada 3 días'], ['sem', 'Una por semana'], ['no', 'Sin copias periódicas']].map(o => `<option value="${o[0]}" ${(s.bakF || 'dia') === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select><p class="mut sm-t" style="margin:2px 0 8px">Las copias al cambiar de versión y antes de importar, restaurar o borrar se hacen siempre.</p>
        <label>Versiones conservadas de cada tipo: <b id="v-bn">${C.bakKeep()}</b></label><input type="range" min="1" max="20" value="${C.bakKeep()}" data-i="bakN"><p class="mut sm-t" style="margin:2px 0 8px">Las más viejas se borran al hacer la copia siguiente. Las copias van enteras y sin comprimir, así que pesan más que tu partida. Por defecto, 4.</p>` : ''}
        <p class="mut sm-t">Todo se guarda en ${window.clsFS ? 'este equipo' : 'tu navegador'}. “Exportar todo” crea un solo archivo con todas tus partidas y sus audios, que sirve igual en Windows y en Android. Para exportar una sola, entrá a “Partidas”.</p></div>
    </div>
    ${C.shopHTML()}`;
    return { html, after: () => { C.sumCfg(); C.AERI.cfg(); } };
  };
  I['vol-m'] = el => { C.db.set.music = el.value / 100; $('#v1').textContent = el.value + '%'; C.Snd.setVol(); C.save(); };
  I['vol-a'] = el => { C.db.set.amb = el.value / 100; $('#v2').textContent = el.value + '%'; C.Snd.setVol(); C.save(); };
  I['amb-i'] = el => { C.db.set.ambI = +el.value; $('#v-ai').textContent = el.value + '%'; C.songVol(); C.save(); };
  I.autoS = el => { C.db.set.autoS = +el.value; C.save(true); }; I.bakF = el => { C.db.set.bakF = el.value; C.save(true); }; I.bakN = el => { C.db.set.bakN = +el.value; $('#v-bn').textContent = el.value; C.save(); };
  A['save-now'] = () => { C.save(true); C.toast(C.saveLock ? 'No se puede guardar: ' + C.loadNote : '💾 Guardando la partida'); };
  I['goal-shout'] = el => { C.db.set.goalShout = el.checked; C.save(); if (el.checked) C.Snd.shout(); };
  I['mute-a'] = el => { C.db.set.muteAmb = el.checked; C.Snd.setVol(); C.save(); };
  /** Cambia todos los datos por otros. Antes guarda una copia; si no se puede, no toca nada */
  C.replaceDB = async (d, msg) => {
    if (C.saveLock) throw new Error(C.loadNote);
    if (d && d.v > C.FMT) throw new Error('Estos datos son de una versión más nueva del juego. Actualizá el juego y volvé a intentarlo');
    if (!!(d && d.car) !== !!C.db.car || (d && d.car && d.car.ranura !== C.db.car.ranura)) throw new Error(d && d.car ? 'esa copia es de una carrera: entrá a esa carrera para restaurarla' : 'esa copia no es de esta carrera'); try { await C.backup('antes'); } catch (e) { throw new Error('no se pudo guardar una copia de seguridad, así que no se cambió nada'); }
    const prev = C.db; try { C.setDB(d && C.junta(d)); } catch (e) { C.db = prev; throw new Error('el archivo no se puede leer, así que no se cambió nada'); }
    C.save(true); C.applyTheme(); C.go('config'); C.toast(msg);
  };
  A['prev-exp'] = async () => { const d = await C.previa().catch(() => null); if (d) C.download(`cls_copia_${d.app || 'anterior'}.json`, d); else C.toast('Todavía no hay una copia: se guarda sola cuando abrís la partida con una versión nueva'); };
  A['reset-all'] = () => C.confirm(`¿Borrar TODOS los datos de esta partida (clubes, torneos e historia) y tus monedas, estéticas y preferencias?${C.Partidas.lista().length > 1 ? ' Las otras partidas no se tocan.' : ''}`, () => C.replaceDB(null, 'Datos borrados').catch(C.oops), 'Borrar todo');
  const BAK = { dia: 'Copia periódica', version: 'Al abrir una versión nueva', antes: 'Antes de importar, restaurar o borrar', rota: 'Archivo dañado', borrada: 'Partida eliminada' };
  A.baks = async () => {
    const L = await C.baks();
    C.modal(`<h3>💾 Copias de seguridad${C.xBtn}</h3><p class="mut sm-t">El juego guarda ${{ hora: 'una por hora de juego', dia: 'una por día', '3d': 'una cada 3 días', sem: 'una por semana' }[C.db.set.bakF || 'dia'] || 'ninguna periódica'}, una al abrir una versión nueva y una antes de importar, restaurar o borrar. Son de la partida abierta. Conserva ${C.bakKeep() === 1 ? 'la última' : `las ${C.bakKeep()} últimas`} de cada tipo. Los audios no van en estas copias.</p>
      ${L.map(n => { const t = C.bakTipo(n); return `<div class="row" style="margin-top:8px"><span class="sp"><b>${C.bakDate(n)}</b><br><span class="mut sm-t">${BAK[t] || t}</span></span><button class="sm" data-a="bak-exp" data-n="${n}">Exportar</button>${t === 'rota' ? '' : `<button class="sm pri" data-a="bak-ok" data-n="${n}">Restaurar</button>`}</div>`; }).join('') || '<p>Todavía no hay copias.</p>'}`);
  };
  A['bak-exp'] = async b => C.download(`cls-copia-${b.dataset.n}.json`, await window.clsFS.readBackup(b.dataset.n));
  A['bak-ok'] = b => C.bakTipo(b.dataset.n) === 'borrada' ? window.clsFS.readBackup(b.dataset.n).then(async t => { const d = JSON.parse(t); if (d.car) { const X = C.Partidas.carreras(), r = [d.car.ranura, 1, 2, 3].find(i => !X[i]); if (!r) { C.toast('Las tres ranuras de carrera están ocupadas. Liberá una para recuperarla', 5000); return; } d.car.ranura = r; await C.Partidas.nueva(d.partida || 'Carrera', C.junta(d)); document.querySelectorAll('#modals .ov').forEach(o => C.close(o)); C.go('carrera'); C.toast('La carrera volvió a su ranura'); return; } const n = C.freeName(C.Partidas.lista().map(M => ({ name: M.n })), d.partida || 'Partida recuperada'); await C.Partidas.nueva(n, C.junta(d)); document.querySelectorAll('#modals .ov').forEach(o => C.close(o)); C.go('partidas'); C.toast(`“${n}” volvió a tus partidas`); }) : C.confirm(`¿Volver a la copia del ${C.bakDate(b.dataset.n)}? Antes se guarda una copia de los datos actuales.`, async () => { let d; try { d = JSON.parse(await window.clsFS.readBackup(b.dataset.n)); if (!d.clubs) throw 0; } catch (e) { C.toast('Esa copia no se puede leer'); return; } await C.replaceDB(d, 'Copia restaurada').catch(C.oops); }, 'Restaurar');

  /* ---------- Menú DEV (admin) ---------- */
  A.dev = () => {
    if (C.admin) return devPanel();
    C.ask('🔒 Acceso de administrador', [{ l: 'Clave', type: 'password' }], v => { if (C.hashStr(v[0]) === ADMIN_HASH) { C.admin = true; try { sessionStorage.setItem('cls_admin', '1'); } catch (e) { } C.toast('Acceso concedido'); setTimeout(devPanel, 50); } else { C.toast('Clave incorrecta'); return false; } }, 'Entrar');
  };
  C.cfgCards.push(() => `<div class="card"><h3>🔒 Acceso de administrador</h3><p class="mut sm-t">Monedas, estilos desbloqueados, rarezas y próximo gol. También habilita las temporadas internacionales oficiales. Pide una clave.</p><button data-a="dev">${C.admin ? 'Abrir el menú de administrador' : 'Entrar con la clave'}</button></div>`);
  function devPanel() {
    const ov = C.modal(`<h3 style="position:relative">🛠️ Menú de administrador${C.xBtn}<input type="checkbox" class="dv-hid2" ${C.blessVis ? 'checked' : ''} data-c="dv-bv" aria-hidden="true"></h3>
      <label>Agregar LudwigCoins</label><div class="row"><input id="dv-c" type="number" value="500" style="width:130px"><button class="pri" data-a="dv-coins">Añadir</button></div>
      <label><input type="checkbox" ${C.db.dev.unlock ? 'checked' : ''} data-c="dv-unlock"> Desbloquear todos los estilos</label>
      <label>Multiplicador de rarezas (eventos de 0,01% / 0,001%): <b id="dv-rv">×${C.db.dev.rare || 1}</b></label><input type="range" min="1" max="1000" value="${C.db.dev.rare || 1}" data-i="dv-rare">
      <label>Forzar el próximo gol del partido</label><div class="row"><select id="dv-g">${[['', 'Normal'], ['chilena', 'Chilena (puede ser Zlatan)'], ['olimpico', 'Gol olímpico'], ['tirolibre', 'Tiro libre'], ['penal', 'Penal'], ['cabeza', 'Cabeza'], ['larga', 'Larga distancia'], ['encontra', 'En contra']].map(o => `<option value="${o[0]}">${o[1]}</option>`).join('')}</select><label class="row" style="margin:0"><input type="checkbox" id="dv-stop"> Suspender el próximo partido</label></div>
      <div id="dv-bl" class="card" style="margin-top:10px" ${C.blessVis ? '' : 'hidden'}></div>
      <div class="row" style="margin-top:10px"><button data-a="dv-out">Cerrar la sesión de administrador</button></div>`);
    C.devBless(ov);
    const upd = () => { C.dev = { goal: $('#dv-g', ov).value || null, stop: $('#dv-stop', ov).checked }; };
    ov.addEventListener('change', upd); upd(); if (C.devPrev) { $('#dv-g', ov).value = C.devPrev.goal || ''; $('#dv-stop', ov).checked = !!C.devPrev.stop; upd(); }
    ov._close = () => { C.devPrev = C.dev; };
  }
  I['dv-bv'] = el => { C.blessVis = el.checked; $('#dv-bl').hidden = !el.checked; }; /* casilla invisible sobre el título: muestra las bendiciones */
  A['dv-coins'] = () => { C.addCoins(+$('#dv-c').value || 0); C.toast('Monedas añadidas'); };
  I['dv-unlock'] = el => { C.db.dev.unlock = el.checked; C.save(); };
  I['dv-rare'] = el => { C.db.dev.rare = +el.value; $('#dv-rv').textContent = '×' + el.value; C.save(); };
  A['dv-out'] = el => { C.admin = false; try { sessionStorage.removeItem('cls_admin'); } catch (e) { } C.close(el.closest('.ov')); };
  C.dev = {};

})(globalThis.CLS);

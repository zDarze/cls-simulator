/* UI: categorías, clubes, plantel, estadio, DT, palmarés, clásicos y panel de formación */
(function (C) {
  'use strict';
  const A = C.A, I = C.I, S = C.S, esc = C.esc, $ = C.$;
  C.cs = { cat: null, tag: null, sec: false };
  /** Clubes de la vista actual de “Clubes y categorías” (categoría y etiqueta elegidas) */
  C.viewClubs = () => { const cs = C.cs, k = cs.sec ? 'tagId2' : 'tagId'; return C.db.clubs.filter(c => C.oculto(c) === !!cs.arch && (!cs.cat || c.catId === cs.cat) && (!cs.tag || c[k] === cs.tag)); };
  /** Clubes ordenados: 'az' alfabético, 'med' media de mayor a menor, 'cat' por categoría y etiqueta primaria. Sin orden, como se cargaron */
  C.sortClubs = (L, ord) => {
    if (!['az', 'med', 'cat'].includes(ord)) return L; const pos = new Map(); C.db.cats.forEach((c, i) => { pos.set(c.id, i); c.tags.forEach((t, j) => pos.set(t.id, j)); }); const at = k => pos.has(k) ? pos.get(k) : 1e6;
    return L.map(c => ({ c, m: ord === 'med' ? C.clubMedia(c) : 0 })).sort((x, y) => (ord === 'med' ? y.m - x.m : ord === 'cat' ? at(x.c.catId) - at(y.c.catId) || at(x.c.tagId) - at(y.c.tagId) : 0) || x.c.name.localeCompare(y.c.name, 'es')).map(x => x.c);
  };
  const RIV = C.RIV = { 5: 'Se odian', 4: 'Mucha pica e historia', 3: 'Hay respeto', 2: 'Hay historial', 1: 'No hay indiferencia' };
  const EXP = { 5: 'Súper genio', 4: 'Trayectoria respetada', 3: 'Experimentado', 2: 'Poco recorrido', 1: 'Nuevo' };
  const QUAL = { 1: 'Categoría 1 · Clase mundial', 2: 'Categoría 2 · Nivel de primera', 3: 'Categoría 3 · Normal', 4: 'Categoría 4 · Pequeño', 5: 'Categoría 5 · Amateur' };
  C.clubIssues = function (c) {
    const e = []; if (!c) return ['Club inexistente']; if (c.players.length < 17) e.push(`Plantel incompleto (${c.players.length}/17: 11 titulares + 6 suplentes)`);
    const ids = new Set(c.players.map(p => p.id)); if (!c.starters || c.starters.length !== 11 || c.starters.some(i => !ids.has(i))) { if (c.players.length >= 11) C.ensureLineup(c); else e.push('Faltan titulares'); }
    if (!c.players.some(p => p.pos === 'ARQ')) e.push('Necesita al menos un arquero'); return e;
  };
  C.natOpts = (sel) => Object.entries(C.COUNTRIES).map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${C.flag(k)} ${esc(v)}</option>`).join('');

  /* ===================== Lista de clubes ===================== */
  const MEDIAS = [['', 'Cualquier media'], ['80-99', '80 o más'], ['70-79', 'De 70 a 79'], ['60-69', 'De 60 a 69'], ['0-59', 'Menos de 60']], PLANT = [['', 'Todos los planteles'], ['ok', 'Completos'], ['mal', 'Incompletos']], opts = (L, v) => L.map(o => `<option value="${o[0]}" ${o[0] === v ? 'selected' : ''}>${o[1]}</option>`).join('');
  /** Clubes que se ven ahora: los de la categoría elegida que pasan el buscador y los filtros, en el orden elegido */
  C.listaClubes = () => {
    const cs = C.cs, q = C.norm(cs.q || ''), [lo, hi] = (cs.med || '0-999').split('-').map(Number);
    return C.sortClubs(C.viewClubs(), C.db.set.clOrd || '').filter(c => (!q || C.norm([c.name, c.nick, c.abbr, c.stadium.name, c.coach && c.coach.name].join(' ')).includes(q)) && (!cs.med || (C.clubMedia(c) >= lo && C.clubMedia(c) <= hi)) && (!cs.pl || (C.clubIssues(c).length ? 'mal' : 'ok') === cs.pl));
  };
  S.clubs = () => {
    const cs = C.cs; if (cs.cat && !C.cat(cs.cat)) cs.cat = cs.tag = null; const cur = C.cat(cs.cat), ord = C.db.set.clOrd || '', total = C.viewClubs().length, list = C.listaClubes(), tk = cs.sec ? 'tagId2' : 'tagId', T = C.tagsOf(cur, cs.sec), comp = C.db.set.clVista === 'c', sel = cs.sel, filtra = cs.q || cs.med || cs.pl;
    if (sel) sel.forEach(id => { if (!C.club(id)) sel.delete(id); });
    const media = c => `<span class="ovr" style="background:${C.tierOf(C.clubMedia(c)).col}">${C.clubMedia(c)}</span>`, div = c => { const cat = C.cat(c.catId), tag = cat && C.tag(c.catId, c.tagId); return [cat && cat.name, tag && tag.name].filter(Boolean).map(esc).join(' · '); }, marca = c => sel ? `data-a="cl-sel" data-id="${c.id}" role="checkbox" tabindex="0" aria-checked="${sel.has(c.id)}" aria-label="${esc(c.name)}"` : '', ck = c => sel ? `<span class="kl-ck" aria-hidden="true">${sel.has(c.id) ? '✓' : ''}</span>` : '';
    const acc = c => sel ? '' : `<div class="row kl-ac"><button class="sm" data-a="cl-edit" data-id="${c.id}">✏️ Editar</button><button class="sm" data-a="club-exp" data-id="${c.id}" title="Exportar club" aria-label="Exportar ${esc(c.name)}">⬆️</button><button class="sm" data-a="cl-dup" data-id="${c.id}" title="Duplicar club" aria-label="Duplicar ${esc(c.name)}">⧉</button>${c.arch ? `<button class="sm" data-a="cl-unarch" data-id="${c.id}">${c.arch === 'fin' ? 'No archivar' : '↩️ Restaurar'}</button>` : `<button class="sm" data-a="cl-arch" data-id="${c.id}" title="Archivar club: sale de las listas y conserva su historia" aria-label="Archivar ${esc(c.name)}">📦</button>`}<button class="sm dng" data-a="cl-del" data-id="${c.id}" title="Eliminar club" aria-label="Eliminar ${esc(c.name)}">🗑️</button></div>`;
    const card = c => { const t2 = C.cat(c.catId) && C.tag(c.catId, c.tagId2), mal = C.clubIssues(c).length ? '<span class="pill kl-mal">⚠ incompleto</span>' : ''; if (comp) return `<div class="kl-f ${sel && sel.has(c.id) ? 'on' : ''}" ${marca(c)}>${ck(c)}${C.crest(c, 28)}<span class="cmp-n"><b>${esc(c.name)}</b><small>${div(c)}</small></span>${mal}${media(c)}${acc(c)}</div>`;
      return `<div class="card col kl-c ${sel && sel.has(c.id) ? 'on' : ''}" ${marca(c)}><div class="row" style="flex-wrap:nowrap">${ck(c)}${C.crest(c, 44)}<div style="min-width:0"><b>${esc(c.name)}</b><div class="mut sm-t">${[esc(c.nick || ''), div(c)].filter(Boolean).join(' · ')}</div></div><span class="sp"></span>${media(c)}</div>
        <div class="row"><span class="pill">🏟️ ${esc(c.stadium.name)}</span>${t2 ? `<span class="pill">${C.icon(t2, 14)} ${esc(t2.name)}</span>` : ''}${mal}${c.arch === 'fin' ? '<span class="pill">📦 Se archiva al terminar lo que juega</span>' : ''}${C.db.set.inf === 'd' ? `<span class="pill">🎟️ ${c.stadium.cap.toLocaleString('es-AR')}</span><span class="pill">👥 ${c.members.toLocaleString('es-AR')} socios</span><span class="pill">👕 ${c.players.length} jugadores · ${C.avg(c.players.map(p => p.age)).toFixed(1).replace('.', ',')} años</span>${c.coach ? `<span class="pill">👔 ${esc(c.coach.name)}</span>` : ''}<span class="pill">💰 ${C.money(c.players.reduce((a, p) => a + C.pValue(p, c), 0))}</span>` : ''}</div>${acc(c)}</div>`; };
    const grid = L => `<div class="${comp ? 'kl-l' : 'grid g3'}">${L.map(card).join('')}</div>`, /* por categoría: un bloque por cada división. Alfabético y por media van en una sola lista, salvo al mirar las etiquetas secundarias */
      byDiv = () => { const M = new Map(); list.forEach(c => { const cat = C.cat(c.catId), t = cat && C.tag(cat.id, c.tagId), k = (cat ? cat.id : '') + '|' + (t ? t.id : ''); if (!M.has(k)) M.set(k, [{ icon: (t || cat || {}).icon || '🏅', iconImg: (t || cat || {}).iconImg, name: [!cur && cat && cat.name, t ? t.name : 'Sin etiqueta primaria'].filter(Boolean).join(' · ') }, []]); M.get(k)[1].push(c); }); return [...M.values()]; },
      secs = ord === 'cat' && !cs.sec ? byDiv() : (ord === 'az' || ord === 'med') && !cs.sec ? [] : cur && !cs.tag ? T.map(t => [t, list.filter(c => c[tk] === t.id)]).concat([[null, list.filter(c => !T.some(t => t.id === c[tk]))]]).filter(x => x[1].length) : [];
    const body = !list.length ? `<div class="card mut">${filtra ? 'Ningún club coincide con lo que buscás. <button class="sm" data-a="cl-nof">Quitar los filtros</button>' : cs.arch ? 'No hay clubes archivados acá.' : 'Todavía no hay clubes acá. Creá uno nuevo o importá una liga real desde las herramientas.'}</div>` : secs.length > 1 || (secs.length && cs.sec) ? secs.map(([t, L]) => `<section class="tgsec"><h3>${t ? C.icon(t, 22) + ' ' + esc(t.name) : `Sin etiqueta ${cs.sec ? 'secundaria' : 'primaria'}`} <span class="mut sm-t">${L.length}</span></h3>${grid(L)}</section>`).join('') : grid(list);
    const side = C.db.cats.map(cat => `<div><div class="it ${cs.cat === cat.id && !cs.tag ? 'sel' : ''}" data-a="cl-cat" data-id="${cat.id}">${C.icon(cat)} <b>${esc(cat.name)}</b><span class="sp"></span><span class="sm-t">${C.db.clubs.filter(c => c.catId === cat.id && C.oculto(c) === !!cs.arch).length}</span></div>${cs.cat === cat.id ? `<div class="lv" style="margin-left:14px"><div class="tagsw-row" data-a="cl-cat" data-id="${cat.id}" role="button" tabindex="0" title="Tocá la categoría otra vez para cambiar"><span class="${cs.sec ? '' : 'on'}">Primaria</span><span class="${cs.sec ? 'on' : ''}">Secundaria</span></div>${cs.sec && !C.tagsOf(cat, true).length ? '<div class="mut sm-t" style="padding:4px 8px">Todavía no tiene etiquetas secundarias. Crealas en “Gestionar categorías y etiquetas”.</div>' : ''}${C.tagsOf(cat, cs.sec).map(t => `<div class="it ${cs.tag === t.id ? 'sel' : ''}" data-a="cl-tag" data-id="${t.id}" data-cat="${cat.id}">${C.icon(t)} ${esc(t.name)}</div>`).join('')}</div>` : ''}</div>`).join('');
    const b = (a, t, x) => `<button class="sm" data-a="${a}" ${x || ''}>${t}</button>`, G = (k, t, L) => `<details class="kl-g" data-id="${k}"><summary>${t}${C.CHEV}</summary><div class="col">${L.filter(Boolean).join('')}</div></details>`, ancha = innerWidth > 820;
    const tag = cur && cs.tag && (C.tag(cur.id, cs.tag) || {}).name;
    return `<div class="top"><button data-a="back">← Inicio</button><h2>${cs.arch ? '📦 Clubes archivados' : '🛡️ Clubes y categorías'}</h2><span class="sp"></span><button class="pri" data-a="cl-new">+ Nuevo club</button></div>
    <div class="grid clubs-g">
      <div class="card kl-side"><details class="kl-g kl-cats" data-id="cats" ${ancha ? 'open' : ''}><summary>Categorías <small class="mut">${esc(tag || (cur ? cur.name : 'Todas'))}</small>${C.CHEV}</summary><div class="it ${!cs.cat ? 'sel' : ''}" data-a="cl-cat" data-id="">📚 <b>Todas</b></div>${side}${cs.arch || C.db.clubs.some(C.oculto) ? `<div class="it ${cs.arch ? 'sel' : ''}" data-a="cl-archs" role="button" tabindex="0">📦 <b>${cs.arch ? 'Salir de archivados' : 'Archivados'}</b><span class="sp"></span><span class="sm-t">${C.db.clubs.filter(C.oculto).length}</span></div>` : ''}</details>
        ${G('pla', '👕 Planteles', [b('dt-all', '👔 Adaptar planteles según su DT'), b('dm-open', '🎚️ Definir media de planteles'), b('sm-open', '🎲 Sortear medias'), cur && b('cat-nat', '🌍 Cambiar la nacionalidad de la categoría')])}
        ${G('org', '📁 Organizar', [b('cat-mgr', '📁 Gestionar categorías y etiquetas'), b('hv-open', '🔎 Visualizar historial', 'title="Todos los partidos registrados entre dos clubes"'), C.papelBtn()])}
        ${G('imp', '⬇️ Importar', [b('tpl', '📥 Plantillas de ligas reales'), b('cat-imp', '⬇️ Importar categoría'), b('club-imp', '⬇️ Importar club'), b('st-imp', '📥 Importar estadísticas históricas')])}
        ${G('exp', '⬆️ Exportar', [b('cat-exp', '⬆️ Exportar categoría'), b('st-exp', '📤 Exportar estadísticas históricas')])}</div>
      <div>${total ? `<div class="kl-bar"><input type="search" id="cl-q" data-i="cl-q" value="${esc(cs.q || '')}" placeholder="Buscar club, apodo, estadio o DT" aria-label="Buscar clubes"><select data-c="cl-f" data-k="med" aria-label="Filtrar por media">${opts(MEDIAS, cs.med || '')}</select><select data-c="cl-f" data-k="pl" aria-label="Filtrar por plantel">${opts(PLANT, cs.pl || '')}</select><select id="cl-ord" data-c="cl-ord" aria-label="Ordenar por">${opts([['', 'Orden: como se cargaron'], ['az', 'Orden: alfabético'], ['med', 'Orden: media'], ['cat', 'Orden: categoría']], ord)}</select><div class="seg kl-vs" role="group" aria-label="Vista">${[['', 'Tarjetas'], ['c', 'Compacta']].map(v => `<button class="${comp === !!v[0] ? 'on' : ''}" aria-pressed="${comp === !!v[0]}" data-a="cl-vista" data-v="${v[0]}">${v[1]}</button>`).join('')}</div>${b('cl-varios', sel ? 'Salir de la selección' : '☑️ Seleccionar varios', `aria-pressed="${!!sel}"`)}</div>
        <p class="mut sm-t kl-n" aria-live="polite">${filtra ? `${list.length} de ${total} clubes` : `${total} ${total === 1 ? 'club' : 'clubes'}`}</p>` : ''}${body}</div></div>
      ${sel ? `<div class="kl-sb" role="toolbar" aria-label="Clubes seleccionados"><b>${sel.size} ${sel.size === 1 ? 'elegido' : 'elegidos'}</b>${b('cl-todos', list.length && list.every(c => sel.has(c.id)) ? 'Quitar todos' : 'Todos los que se ven')}<span class="sp"></span>${[['cl-mover', '↪️ Mover'], ['cl-varch', cs.arch ? '↩️ Restaurar' : '📦 Archivar'], ['cl-vdup', '⧉ Duplicar'], ['cl-vexp', '⬆️ Exportar'], ['cl-vdel', '🗑️ Eliminar']].map(([a, t]) => `<button class="sm ${a === 'cl-vdel' ? 'dng' : ''}" data-a="${a}" ${sel.size ? '' : 'disabled'}>${t}</button>`).join('')}</div>` : ''}`;
  };
  I['cl-ord'] = el => { C.db.set.clOrd = el.value; C.save(); C.go('clubs'); };
  I['cl-q'] = el => { C.cs.q = el.value; C.go('clubs'); }; I['cl-f'] = el => { C.cs[el.dataset.k] = el.value; C.go('clubs'); }; A['cl-nof'] = () => { C.cs.q = C.cs.med = C.cs.pl = ''; C.go('clubs'); };
  A['cl-vista'] = el => { C.db.set.clVista = el.dataset.v; C.save(); C.go('clubs'); };
  /* ----- Varios clubes a la vez ----- */
  const elegidos = () => [...(C.cs.sel || [])].map(C.club).filter(Boolean), listo = m => { C.cs.sel = null; C.save(); C.go('clubs'); if (m) C.toast(m); }, cuantos = n => n === 1 ? '1 club' : n + ' clubes';
  A['cl-varios'] = () => { C.cs.sel = C.cs.sel ? null : new Set(); C.go('clubs'); };
  A['cl-sel'] = el => { const s = C.cs.sel, id = el.dataset.id; if (s.has(id)) s.delete(id); else s.add(id); C.go('clubs'); };
  A['cl-todos'] = () => { const s = C.cs.sel, L = C.listaClubes(), on = L.every(c => s.has(c.id)); L.forEach(c => { if (on) s.delete(c.id); else s.add(c.id); }); C.go('clubs'); };
  A['cl-mover'] = () => {
    const L = elegidos(); let cat = C.cat(L[0].catId) || C.db.cats[0]; const ov = C.modal('', ''), { A, I } = C.local(ov), d = () => { $('.md', ov).innerHTML = `<h3>↪️ Mover ${cuantos(L.length)}${C.xBtn}</h3><label for="mv-c">Categoría</label><select id="mv-c" data-c="mv-c" style="width:100%">${C.db.cats.map(x => `<option value="${x.id}" ${x === cat ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select><label for="mv-t">Etiqueta primaria</label><select id="mv-t" style="width:100%">${cat.tags.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('') || '<option value="">Sin etiqueta</option>'}</select><p class="mut sm-t">Al cambiar de categoría pierden la etiqueta secundaria. Los torneos en juego no cambian.</p><div class="row"><span class="sp"></span><button data-a="close">Cancelar</button><button class="pri" data-a="mv-ok" data-guarda>Mover</button></div>`; }; d();
    I['mv-c'] = e => { cat = C.cat(e.value); d(); }; A['mv-ok'] = () => { const t = $('#mv-t', ov).value || null; L.forEach(c => { if (c.catId !== cat.id) { c.catId = cat.id; c.tagId2 = null; } c.tagId = t; }); C.close(ov); listo(`${cuantos(L.length)} en ${cat.name}`); };
  };
  A['cl-varch'] = () => { const L = elegidos(); if (C.cs.arch) { L.forEach(C.desarchiva); if (!C.db.clubs.some(C.oculto)) C.cs.arch = false; listo(`${cuantos(L.length)} de vuelta en tus clubes`); } else { C.cs.sel = null; C.archiva(L.map(c => c.id)); C.go('clubs'); } };
  A['cl-vdup'] = () => { const L = elegidos(); L.forEach(o => { const c = C.cloneClub(o); c.name = C.freeName(C.db.clubs.filter(k => k.catId === c.catId), c.name); C.db.clubs.push(c); }); listo(`${cuantos(L.length)} con su copia`); };
  A['cl-vexp'] = () => { const L = elegidos(), cs = new Set(L.map(c => c.catId)), cat = C.deep(C.cat(L[0].catId) || C.db.cats[0]); if (cs.size > 1) { const M = new Map(); cs.forEach(id => { const k = C.cat(id); if (k) k.tags.forEach(t => M.set(t.id, t)); }); Object.assign(cat, { id: C.uid(), name: 'Clubes elegidos', tags: [...M.values()], tags2: [...cs].flatMap(id => C.tagsOf(C.cat(id), true)) }); } C.download(`clubes-${L.length}.json`, { type: 'cls-cat', cat, clubs: L }); C.toast('Se importa con “Importar categoría”'); };
  A['cl-vdel'] = () => {
    const L = elegidos(), ids = L.map(c => c.id), ov = C.modal(`<h3>🗑️ Eliminar ${cuantos(L.length)}${C.xBtn}</h3><p>${L.slice(0, 8).map(c => esc(c.name)).join(', ')}${L.length > 8 ? ` y ${L.length - 8} más` : ''}. Quedan 30 días en la papelera.</p>${C.usoCard(ids)}<div class="row" style="margin-top:12px"><button data-a="close">Cancelar</button><span class="sp"></span>${C.cs.arch ? '' : '<button data-a="cv-arch">📦 Archivar</button>'}<button class="dng" data-a="cv-go">Eliminar</button></div>`), { A: B } = C.local(ov);
    B['cv-arch'] = () => { C.close(ov); A['cl-varch'](); }; B['cv-go'] = () => { C.close(ov); C.tira(L.length > 1 ? 'clubes' : 'club', L.length > 1 ? cuantos(L.length) : L[0].name, () => C.dropClubs(ids)); C.cs.sel = null; C.go('clubs'); };
  };
  /* tocar la categoría que ya está abierta alterna entre sus etiquetas primarias y secundarias */
  A['cl-archs'] = () => { C.cs = { cat: null, tag: null, sec: false, arch: !C.cs.arch }; C.go('clubs'); };
  A['cl-cat'] = el => { const id = el.dataset.id || null; C.cs.sec = !!id && C.cs.cat === id && !C.cs.sec; C.cs.cat = id; C.cs.tag = null; C.go('clubs'); };
  A['cl-tag'] = el => { const cat = C.cat(el.dataset.cat); C.cs.cat = el.dataset.cat; C.cs.tag = el.dataset.id; C.cs.sec = C.tagsOf(cat, true).some(t => t.id === el.dataset.id); C.go('clubs'); };
  A['cl-new'] = () => {
    C.ensureDefaultCat(); const cat = C.cat(C.cs.cat) || C.db.cats[0], tag = (!C.cs.sec && C.tag(cat.id, C.cs.tag)) || cat.tags[0];
    const R = C.R(), styles = [{ id: 'rio' }]; const c = C.newClub({ catId: cat.id, tagId: tag && tag.id, tagId2: (C.cs.sec && C.cs.tag) || null, name: 'Nuevo Club', abbr: 'NCL', players: C.genSquad(55, styles, R), coach: C.genCoach(55, styles, R) });
    c.crest = { t: 'emoji', v: C.EMOJIS[R.int(0, C.EMOJIS.length - 1)] }; c.captain = c.players[R.int(1, 10)].id; C.ensureLineup(c); C.db.clubs.push(c); C.save(); C.go('club', c.id);
  };
  A['cl-edit'] = el => C.go('club', el.dataset.id);
  A['cl-dup'] = el => { const c = C.cloneClub(C.club(el.dataset.id)); c.name = C.freeName(C.db.clubs.filter(k => k.catId === c.catId), c.name); C.db.clubs.push(c); C.save(); C.go('clubs'); };
  A.tpl = () => {
    C.modal(`<h3>📥 Plantillas de ligas reales${C.xBtn}</h3><p class="mut sm-t">Crea la categoría, la división, los clubes (con plantel, estadio, DT y rivalidades) de una liga. Los datos son aproximados y totalmente editables.</p><div class="grid g2">${C.LEAGUES.map(l => `<div class="card row">${l.icon} <b>${esc(l.name)}</b><span class="mut sm-t">${C.leagueClubs(l).length} clubes</span><span class="sp"></span><button class="sm pri" data-a="tpl-do" data-id="${l.id}">Importar</button></div>`).join('')}</div>`, 'w');
  };
  A['tpl-do'] = el => { const n = C.importLeague(el.dataset.id); C.toast(n ? `Se importaron ${n} clubes` : 'Esa liga ya estaba importada'); C.go('clubs'); };

  /* ----- Export / import ----- */
  A['club-exp'] = el => { const c = C.club(el.dataset.id), cat = C.cat(c.catId), tag = cat && C.tag(c.catId, c.tagId); C.download(`club-${c.name}.json`, { type: 'cls-club', club: c, catName: cat && cat.name, catIcon: cat && cat.icon, tagName: tag && tag.name, tagIcon: tag && tag.icon }); };
  A['club-imp'] = () => C.pickFile('.json', txt => {
    try { const d = JSON.parse(txt); if (d.type !== 'cls-club') throw 0; const cat = ensureCat(d.catName, d.catIcon), tag = ensureTag(cat, d.tagName, d.tagIcon); const c = C.cloneClub(C.fixClub(d.club)); c.tagId2 = null; c.catId = cat.id; c.tagId = tag.id; c.rivals = []; C.db.clubs.push(c); C.save(); C.toast('Club importado'); C.go('clubs'); } catch (e) { C.toast('Archivo de club inválido'); }
  }, true);
  function ensureCat(n, ic) { n = n || 'Importados'; let c = C.db.cats.find(x => x.name === n); if (!c) { c = { id: C.uid(), name: n, icon: ic || '🏆', iconImg: null, tags: [], tags2: [] }; C.db.cats.push(c); } return c; }
  function ensureTag(cat, n, ic) { n = n || 'Sin división'; let t = cat.tags.find(x => x.name === n); if (!t) { t = { id: C.uid(), name: n, icon: ic || '🏅', iconImg: null }; cat.tags.push(t); } return t; }
  A['cat-exp'] = () => {
    const cat = C.cat(C.cs.cat); if (!cat) { C.toast('Seleccioná una categoría en la lista de la izquierda'); return; }
    ov2(cat);
    function ov2(cat) { const ov = C.modal(`<h3>Exportar “${esc(cat.name)}”${C.xBtn}</h3><label><input type="checkbox" id="ce-cl" checked> Incluir los clubes de la categoría</label><div class="row" style="margin-top:10px"><button class="pri" data-a="cat-exp-do">Descargar</button></div>`); ov._cat = cat; }
  };
  A['cat-exp-do'] = el => { const ov = el.closest('.ov'), cat = ov._cat, inc = $('#ce-cl', ov).checked; C.download(`categoria-${cat.name}.json`, { type: 'cls-cat', cat, clubs: inc ? C.db.clubs.filter(c => c.catId === cat.id) : [] }); C.close(ov); };
  A['cat-imp'] = () => C.pickFile('.json', txt => {
    try {
      const d = JSON.parse(txt); if (d.type !== 'cls-cat') throw 0; const now = C.db.cats.find(x => x.name === d.cat.name), had = new Set(now ? C.db.clubs.filter(c => c.catId === now.id).map(c => C.norm(c.name)) : []); /* si ya están esos clubes, va a una categoría aparte en vez de mezclar originales y copias */
      const cat = ensureCat(d.clubs.some(c => had.has(C.norm(c.name))) ? C.freeName(C.db.cats, d.cat.name) : d.cat.name, d.cat.icon); if (d.cat.iconImg) cat.iconImg = d.cat.iconImg; const tm = {};
      d.cat.tags.forEach(t => { const nt = ensureTag(cat, t.name, t.icon); if (t.iconImg) nt.iconImg = t.iconImg; tm[t.id] = nt.id; });
      (d.cat.tags2 || []).forEach(t => { let nt = C.tagsOf(cat, true).find(x => x.name === t.name); if (!nt) (cat.tags2 = C.tagsOf(cat, true)).push(nt = Object.assign({}, t, { id: C.uid() })); tm[t.id] = nt.id; });
      const cm = {}, made = d.clubs.map(o => { const c = C.cloneClub(C.fixClub(o)); cm[o.id] = c.id; c.catId = cat.id; c.tagId = tm[c.tagId] || (cat.tags[0] || {}).id; c.tagId2 = tm[c.tagId2] || null; return c; }); made.forEach(c => { c.rivals = c.rivals.filter(r => cm[r.id]).map(r => ({ id: cm[r.id], lv: r.lv })); c.aud.forEach(a => { if (cm[a.vs]) a.vs = cm[a.vs]; }); }); C.db.clubs.push(...made);
      C.save(); C.toast(`Categoría importada como “${cat.name}”`); C.go('clubs');
    } catch (e) { C.toast('Archivo de categoría inválido'); }
  }, true);

  /* ===================== Nacionalidad de toda una categoría ===================== */
  /** Pone la nacionalidad nat a los jugadores de esos clubes, menos a los de las nacionalidades exceptuadas. sis = también en los planteles de los campeonatos libres. Devuelve cuántos cambiaron */
  C.setNat = (clubs, nat, exc, sis) => {
    const skip = new Set(exc), seen = new Set(), put = L => (L || []).forEach(p => { if (p.nat !== nat && !skip.has(p.nat)) { p.nat = nat; seen.add(p.id); } });
    clubs.forEach(c => { put(c.players); if (c.acad) put(c.acad.youth); if (sis) C.db.systems.forEach(s => { if (s.sq && s.sq[c.id]) put(s.sq[c.id].players); }); }); return seen.size;
  };
  A['cat-nat'] = () => {
    const cat = C.cat(C.cs.cat), all = C.db.clubs.filter(c => c.catId === cat.id), T = [cat.tags.map(t => ['tagId', t]), C.tagsOf(cat, true).map(t => ['tagId2', t])], exc = new Set(); if (!all.length) { C.toast('Esta categoría todavía no tiene clubes'); return; }
    let on = new Set(C.cs.tag ? [C.cs.tag] : []), nat = 'AR'; const ov = C.modal('', 'w'), clubs = () => on.size ? all.filter(c => on.has(c.tagId) || on.has(c.tagId2)) : all; const { A, I } = C.local(ov);
    const d = () => {
      const L = clubs(), cnt = {}; L.forEach(c => c.players.forEach(p => { cnt[p.nat] = (cnt[p.nat] || 0) + 1; })); const tot = L.reduce((n, c) => n + c.players.filter(p => p.nat !== nat && !exc.has(p.nat)).length, 0), sis = $('#cn-s', ov);
      $('.md', ov).innerHTML = `<h3>🌍 Cambiar la nacionalidad de “${esc(cat.name)}”${C.xBtn}</h3>
        <label>¿Qué clubes?</label><div class="row" style="gap:6px"><button class="sm ${on.size ? '' : 'pri'}" data-a="cn-t" data-id="">Todos</button>${T.flat().map(([k, t]) => { const n = all.filter(c => c[k] === t.id).length; return n ? `<button class="sm ${on.has(t.id) ? 'pri' : ''}" data-a="cn-t" data-id="${t.id}" aria-pressed="${on.has(t.id)}">${C.icon(t, 16)} ${esc(t.name)} <span class="mut">${n}</span></button>` : ''; }).join('')}</div>
        <label for="cn-n">Nueva nacionalidad</label><select id="cn-n" data-c="cn-n" style="width:100%">${C.natSorted(nat)}</select>
        <label>Excepciones: los jugadores de estas nacionalidades no cambian</label><div class="row" style="gap:6px;max-height:26vh;overflow:auto">${Object.keys(cnt).concat([...exc].filter(k => !cnt[k])).filter(k => k !== nat).sort((a, b) => (cnt[b] || 0) - (cnt[a] || 0)).map(k => `<button class="sm ${exc.has(k) ? 'pri' : ''}" data-a="cn-x" data-n="${k}" aria-pressed="${exc.has(k)}">${C.flagH(k)} ${esc(C.natName(k))} <span class="mut">${cnt[k] || 0}</span></button>`).join('') || '<span class="mut sm-t">Todos ya tienen esa nacionalidad.</span>'}</div>
        <label class="row" style="color:var(--tx);margin:12px 0 0"><input type="checkbox" id="cn-s" ${!sis || sis.checked ? 'checked' : ''}> También en los planteles de los campeonatos libres en curso</label>
        <div class="row" style="margin-top:14px"><span class="mut sm-t">Cambian ${tot} jugadores de ${L.length} club${L.length === 1 ? '' : 'es'}</span><span class="sp"></span><button data-a="close">Cancelar</button><button class="pri" data-a="cn-go" ${tot ? '' : 'disabled'}>Cambiar</button></div>`;
    }; d();
    A['cn-t'] = e => { const id = e.dataset.id; if (!id) on.clear(); else if (on.has(id)) on.delete(id); else on.add(id); d(); }; A['cn-x'] = e => { const k = e.dataset.n; if (exc.has(k)) exc.delete(k); else exc.add(k); d(); }; I['cn-n'] = e => { nat = e.value; exc.delete(nat); d(); };
    A['cn-go'] = async b => { b.disabled = true; const sis = $('#cn-s', ov).checked; try { await C.backup('antes'); } catch (e) { b.disabled = false; C.toast('No se pudo guardar una copia de seguridad, así que no se cambió nada'); return; } const n = C.setNat(clubs(), nat, exc, sis); C.save(); C.close(ov); C.toast(`${n} jugadores pasaron a ${C.natName(nat)}`); C.go('clubs'); };
  };

  /* ===================== Categorías y etiquetas ===================== */
  A['cat-mgr'] = () => catMgr();
  function catMgr() {
    const ov = $('#catmgr') ? $('#catmgr').closest('.ov') : C.modal('', 'w', () => { if (C.scr === 'clubs') C.go('clubs'); });
    const tagRow = (cat, t, sec) => `<div class="row" style="margin-bottom:5px">${C.icon(t, 24)}<input value="${esc(t.name)}" data-c="tag-name" data-cat="${cat.id}" data-id="${t.id}" style="flex:1;min-width:110px"><input value="${esc(t.icon)}" data-c="tag-icon" data-cat="${cat.id}" data-id="${t.id}" style="width:60px"><button class="sm" data-a="tag-img" data-cat="${cat.id}" data-id="${t.id}" title="Cargar ícono">🖼️</button>${t.iconImg ? `<button class="sm" data-a="tag-noimg" data-cat="${cat.id}" data-id="${t.id}">Quitar</button>` : ''}${sec ? `<button class="sm" data-a="tag-clubs" data-cat="${cat.id}" data-id="${t.id}" title="Elegir qué clubes la llevan">👥 ${C.db.clubs.filter(c => c.catId === cat.id && c.tagId2 === t.id).length}</button>` : ''}${C.db.cats.length > 1 ? `<button class="sm" data-a="tag-move" data-cat="${cat.id}" data-id="${t.id}" title="Mover a otra categoría">↪️</button>` : ''}<button class="sm dng" data-a="tag-del" data-cat="${cat.id}" data-id="${t.id}" title="Eliminar etiqueta">🗑️</button></div>`;
    const keep = ov.scrollTop;
    $('.md', ov).innerHTML = `<div id="catmgr"><h3>📁 Categorías y etiquetas${C.xBtn}</h3><p class="mut sm-t">Las categorías pueden ser una liga, país o competición. La etiqueta primaria suele ser la división; la secundaria es una clasificación aparte (zona, región, confederación…). Podés cargar un ícono desde tu computadora.</p>
    ${C.db.cats.map(cat => `<div class="card" style="margin-bottom:10px"><div class="row">${C.icon(cat, 30)}<input value="${esc(cat.name)}" data-c="cat-name" data-id="${cat.id}" style="flex:1"><input value="${esc(cat.icon)}" data-c="cat-icon" data-id="${cat.id}" style="width:60px" title="Emoji"><button class="sm" data-a="cat-img" data-id="${cat.id}">🖼️ Ícono</button>${cat.iconImg ? `<button class="sm" data-a="cat-noimg" data-id="${cat.id}">Quitar</button>` : ''}<button class="sm" data-a="cat-dup" data-id="${cat.id}" title="Duplicar categoría">⧉ Duplicar</button>${C.db.cats.length > 1 ? `<button class="sm" data-a="cat-join" data-id="${cat.id}" title="Pasar sus clubes y etiquetas a otra categoría">🔗 Fusionar</button>` : ''}${C.db.clubs.some(c => c.catId === cat.id) ? `<button class="sm dng" data-a="cat-empty" data-id="${cat.id}" title="Eliminar todos sus clubes sin borrar la categoría">🧹 Eliminar sus clubes</button>` : ''}<button class="sm dng" data-a="cat-del" data-id="${cat.id}" title="Eliminar categoría">🗑️</button></div>${repCard(cat)}
      <div class="grid g2 tagcols"><div><div class="b sm-t">Etiquetas primarias</div>${cat.tags.map(t => tagRow(cat, t)).join('')}<button class="sm" data-a="tag-add" data-id="${cat.id}">+ Etiqueta</button></div><div><div class="b sm-t">Etiquetas secundarias</div>${C.tagsOf(cat, true).map(t => tagRow(cat, t, true)).join('')}<button class="sm" data-a="tag-add" data-sec="1" data-id="${cat.id}">+ Etiqueta secundaria</button></div></div></div>`).join('')}
    <button class="pri" data-a="cat-add">+ Nueva categoría</button></div>`; ov.scrollTop = keep;
  }
  A['tag-clubs'] = el => { const cat = C.cat(el.dataset.cat), t = C.tag(cat.id, el.dataset.id), mine = C.db.clubs.filter(c => c.catId === cat.id); if (!mine.length) { C.toast('Esta categoría todavía no tiene clubes'); return; }
    C.pickClubs({ title: 'Clubes con la etiqueta “' + t.name + '”', multi: true, open: true, pre: mine.filter(c => c.tagId2 === t.id).map(c => c.id), exclude: C.db.clubs.filter(c => c.catId !== cat.id).map(c => c.id), onDone: ids => { const on = new Set(ids); mine.forEach(c => { if (on.has(c.id)) c.tagId2 = t.id; else if (c.tagId2 === t.id) c.tagId2 = null; }); C.save(); catMgr(); } }); };
  A['cat-dup'] = el => {
    const cat = C.cat(el.dataset.id), L = C.db.clubs.filter(c => c.catId === cat.id);
    const ov = C.modal(`<h3>⧉ Duplicar “${esc(cat.name)}”${C.xBtn}</h3><label>Nombre de la copia</label><input id="cd-n" value="${esc(C.freeName(C.db.cats, cat.name))}" style="width:100%"><label class="row" style="color:var(--tx);margin:12px 0 4px"><input type="checkbox" id="cd-c" ${L.length ? 'checked' : 'disabled'}> Duplicar también sus ${L.length} clubes</label><p class="mut sm-t" style="margin:0">Se copian planteles, estadios, técnicos y las rivalidades entre ellos. Los originales no se tocan.</p><div class="row" style="margin-top:12px"><span class="sp"></span><button data-a="close">Cancelar</button><button class="pri" data-a="cd-go">Duplicar</button></div>`); const { A } = C.local(ov);
    A['cd-go'] = () => {
      const inc = $('#cd-c', ov).checked, n = C.deep(cat), tm = {}, cm = {}; n.id = C.uid(); n.name = C.freeName(C.db.cats, $('#cd-n', ov).value.trim() || cat.name); n.tags.concat(C.tagsOf(n, true)).forEach(t => { const o = t.id; t.id = C.uid(); tm[o] = t.id; }); C.db.cats.splice(C.db.cats.indexOf(cat) + 1, 0, n);
      if (inc) { const made = L.map(c => { const k = C.cloneClub(c); cm[c.id] = k.id; k.catId = n.id; k.tagId = tm[c.tagId] || null; k.tagId2 = tm[c.tagId2] || null; return k; }); made.forEach(k => { k.rivals = k.rivals.filter(r => cm[r.id]).map(r => ({ id: cm[r.id], lv: r.lv })); (k.aud || []).forEach(a => { if (cm[a.vs]) a.vs = cm[a.vs]; }); }); C.db.clubs.push(...made); }
      C.save(); C.close(ov); C.toast(`Categoría duplicada${inc ? ` con ${L.length} clubes` : ''}`); catMgr();
    };
  };
  /* ----- Fusionar categorías y mover etiquetas ----- */
  const KEY = sec => sec ? 'tagId2' : 'tagId', sameName = (cat, sec, n) => C.tagsOf(cat, sec).find(t => t.name.trim().toLowerCase() === n.trim().toLowerCase());
  /** Lleva una etiqueta a otra categoría y devuelve su id allí: si ya hay una con ese nombre usa esa. copy = la original sigue donde estaba */
  const carry = (to, sec, t, join, copy) => { const e = join && sameName(to, sec, t.name); if (e) return e.id; const n = copy ? Object.assign({}, t, { id: C.uid() }) : t; (sec ? to.tags2 = C.tagsOf(to, true) : to.tags).push(n); return n.id; };
  /** Vínculos de una competición con “Clubes y categorías”: el primero en tagLink y los demás en tagMore */
  C.tagLinks = c => [c.tagLink].concat(c.tagMore || []).filter(Boolean);
  /** Clubes elegidos en un sistema que son de una categoría que no usa, cuando en la que usa hay uno igual (el original en vez de la copia, o al revés): [{ id, tw }] */
  C.ajenos = (s, ids) => {
    let cats = s.comps.flatMap(C.tagLinks).map(l => l.catId).filter(k => C.cat(k)); if (!cats.length) { const n = {}; s.comps.flatMap(c => c.teams).concat(ids).forEach(id => { const c = C.club(id); if (c) n[c.catId] = (n[c.catId] || 0) + 1; }); cats = Object.keys(n).sort((a, b) => n[b] - n[a]).slice(0, 1); }
    const S = new Set(cats), M = new Map(); C.db.clubs.forEach(c => { if (S.has(c.catId)) M.set(C.norm(c.name), c.id); }); return ids.map(C.club).filter(c => c && !S.has(c.catId) && M.has(C.norm(c.name))).map(c => ({ id: c.id, tw: M.get(C.norm(c.name)) })).filter(x => !ids.includes(x.tw));
  };
  C.cambiaAjenos = (s, ids) => { const m = new Map(C.ajenos(s, ids).map(x => [x.id, x.tw])); return ids.map(id => m.get(id) || id); };
  C.catsDe = ids => [...new Set(ids.map(id => (C.cat((C.club(id) || {}).catId) || {}).name).filter(Boolean))].map(n => `“${n}”`).join(', ');
  /** Une dos categorías: los clubes y las etiquetas de from pasan a to, y from desaparece */
  C.mergeCats = (from, to, join) => {
    const tm = {}; [false, true].forEach(sec => C.tagsOf(from, sec).slice().forEach(t => { tm[t.id] = carry(to, sec, t, join); }));
    C.db.clubs.concat(C.db.systems.flatMap(s => s.comps.flatMap(c => C.tagLinks(c)))).forEach(x => { if (x.catId !== from.id) return; x.catId = to.id; x.tagId = tm[x.tagId] || null; x.tagId2 = tm[x.tagId2] || null; });
    ((C.db.intl || {}).seasons || []).forEach(y => { if (y.ro) return; const L = (y.links || []).filter(l => Array.isArray(l.cats)), had = L.some(l => l.cats.includes(to.id)); L.forEach(l => { l.cats = had ? l.cats.filter(k => k !== from.id) : l.cats.map(k => k === from.id ? to.id : k); }); });
    C.db.cats = C.db.cats.filter(c => c !== from); if (C.cs.cat === from.id) C.cs = { cat: to.id, tag: null, sec: false };
  };
  /** Mueve una etiqueta a otra categoría, con sus clubes o sin ellos. La otra etiqueta que lleve cada club se busca por nombre en la nueva y, si no está, se copia */
  C.moveTag = (from, id, to, clubs) => {
    const sec = C.tagsOf(from, true).some(t => t.id === id), k = KEY(sec), o = KEY(!sec), t = C.tag(from.id, id), nid = carry(to, sec, t, true); from[sec ? 'tags2' : 'tags'] = C.tagsOf(from, sec).filter(x => x !== t);
    C.db.clubs.concat(C.db.systems.flatMap(s => s.comps.flatMap(c => C.tagLinks(c)))).forEach(x => { if (x.catId !== from.id || x[k] !== id) return; if (!clubs) { x[k] = null; return; } const ot = x[o] && C.tag(from.id, x[o]); x.catId = to.id; x[k] = nid; x[o] = ot ? carry(to, !sec, ot, true, true) : null; });
    if (C.cs.tag === id) C.cs.tag = null;
  };
  /** Pasa un club a otra categoría con las etiquetas que se llamen igual allí. src = club del que se miran las etiquetas */
  const retag = (c, from, to, src = c) => { const nt = [false, true].map(sec => { const t = C.tagsOf(from, sec).find(x => x.id === src[KEY(sec)]), n = t && sameName(to, sec, t.name); return n ? n.id : null; }); c.catId = to.id; c.tagId = nt[0]; c.tagId2 = nt[1]; };
  /** Clubes que están dos veces, con el mismo nombre, en una categoría: { a: los más antiguos (originales), b: los más nuevos (copias) } en el mismo orden. Hasta la 1.0.12 cerrar una temporada podía mezclarlos */
  C.repes = cat => { const a = [], b = [], M = new Map(); C.db.clubs.forEach(c => { if (c.catId !== cat.id) return; const k = C.norm(c.name); if (M.has(k)) { a.push(M.get(k)); b.push(c); } M.set(k, c); }); return { a, b }; };
  /** Saca de una categoría los originales o las copias repetidas y los lleva a otra, con las etiquetas de su gemelo */
  C.splitCat = (cat, to, old) => { const { a, b } = C.repes(cat); (old ? a : b).forEach((c, i) => retag(c, cat, to, (old ? b : a)[i])); return a.length; };
  const repCard = cat => { const n = C.repes(cat).a.length; return n ? `<div class="card" style="border-color:#ffb347;margin:10px 0">⚠ Hay ${n} club${n > 1 ? 'es repetidos' : ' repetido'} en “${esc(cat.name)}”: ${n > 1 ? 'pueden ser originales mezclados con sus copias' : 'puede ser el original mezclado con su copia'}. <button class="sm" data-a="cat-split" data-id="${cat.id}">🧬 Separar originales y copias</button></div>` : ''; };
  A['cat-split'] = el => {
    const cat = C.cat(el.dataset.id), L = C.repes(cat).a, base = n => n.replace(/ \(copia(?: \d+)?\)$/, ''), others = C.db.cats.filter(c => c !== cat); if (!L.length) return; if (!others.length) { C.toast('Primero creá la categoría adonde los querés llevar'); return; }
    const old = cat.name !== base(cat.name), dest = others.find(c => old ? c.name === base(cat.name) : base(c.name) === cat.name) || others[0], up = el.closest('.ov');
    const ov = C.modal(`<h3>🧬 Separar originales y copias${C.xBtn}</h3><p>En “${esc(cat.name)}” hay ${L.length} club${L.length > 1 ? 'es' : ''} dos veces: el más antiguo es el original y el más nuevo, la copia.</p><div class="row" style="gap:4px;margin-bottom:10px">${L.slice(0, 14).map(c => C.crest(c, 24)).join('')}${L.length > 14 ? `<span class="mut sm-t">+${L.length - 14}</span>` : ''}</div>
      <label>Sacar de “${esc(cat.name)}”</label><select id="cs-w" style="width:100%"><option value="a" ${old ? 'selected' : ''}>Los originales</option><option value="b" ${old ? '' : 'selected'}>Las copias</option></select><label>Llevarlos a</label>${catSel('cs-to', cat)}<p class="mut sm-t">Cada uno toma las etiquetas que se llamen igual en esa categoría. Antes se guarda una copia de seguridad.</p><div class="row" style="margin-top:12px"><span class="sp"></span><button data-a="close">Cancelar</button><button class="pri" data-a="cs-go">Separar</button></div>`); const { A } = C.local(ov);
    $('#cs-to', ov).value = dest.id;
    A['cs-go'] = async b => { b.disabled = true; try { await C.backup('antes'); } catch (e) { b.disabled = false; C.toast('No se pudo guardar una copia de seguridad, así que no se cambió nada'); return; } const to = C.cat($('#cs-to', ov).value), n = C.splitCat(cat, to, $('#cs-w', ov).value === 'a'); C.save(); C.close(ov); if (up && !up.querySelector('#catmgr')) C.close(up); C.toast(`${n} club${n > 1 ? 'es pasaron' : ' pasó'} a “${to.name}”`); catMgr(); };
  };
  const catSel = (id, not) => `<select id="${id}" aria-label="Categoría de destino" style="width:100%">${C.db.cats.filter(c => c !== not).map(c => `<option value="${c.id}">${esc(c.icon)} ${esc(c.name)}</option>`).join('')}</select>`;
  A['cat-join'] = el => {
    const cat = C.cat(el.dataset.id), n = C.db.clubs.filter(c => c.catId === cat.id).length;
    const ov = C.modal(`<h3>🔗 Fusionar “${esc(cat.name)}”${C.xBtn}</h3><label>Fusionar con</label>${catSel('cj-to', cat)}<p class="mut sm-t">Sus ${n} clubes y sus ${cat.tags.length + C.tagsOf(cat, true).length} etiquetas (primarias y secundarias) pasan a la categoría elegida, y “${esc(cat.name)}” desaparece. Los campeonatos libres que la usaban siguen vinculados.</p><label class="row" style="color:var(--tx);margin:8px 0"><input type="checkbox" id="cj-j" checked> Unir las etiquetas que se llaman igual</label><div class="row" style="margin-top:12px"><span class="sp"></span><button data-a="close">Cancelar</button><button class="pri" data-a="cj-go">Fusionar</button></div>`); const { A } = C.local(ov);
    A['cj-go'] = async b => { const to = C.cat($('#cj-to', ov).value), j = $('#cj-j', ov).checked; b.disabled = true; try { await C.backup('antes'); } catch (e) { b.disabled = false; C.toast('No se pudo guardar una copia de seguridad, así que no se cambió nada'); return; } C.mergeCats(cat, to, j); C.save(); C.close(ov); C.toast(`“${cat.name}” se fusionó con “${to.name}”`); catMgr(); };
  };
  A['tag-move'] = el => {
    const cat = C.cat(el.dataset.cat), t = C.tag(cat.id, el.dataset.id), n = C.db.clubs.filter(c => c.catId === cat.id && (c.tagId === t.id || c.tagId2 === t.id)).length;
    const ov = C.modal(`<h3>↪️ Mover “${esc(t.name)}”${C.xBtn}</h3><label>Mover de “${esc(cat.name)}” a</label>${catSel('tm-to', cat)}<label class="row" style="color:var(--tx);margin:12px 0 4px"><input type="checkbox" id="tm-c" ${n ? 'checked' : 'disabled'}> Mover también sus ${n} clubes</label><p class="mut sm-t" style="margin:0">Si no los movés, se quedan en “${esc(cat.name)}” sin esta etiqueta. Si en la otra categoría ya hay una etiqueta con el mismo nombre, se unen.</p><div class="row" style="margin-top:12px"><span class="sp"></span><button data-a="close">Cancelar</button><button class="pri" data-a="tmv-go">Mover</button></div>`); const { A } = C.local(ov);
    A['tmv-go'] = () => { const to = C.cat($('#tm-to', ov).value); C.moveTag(cat, t.id, to, $('#tm-c', ov).checked); C.save(); C.close(ov); C.toast(`“${t.name}” pasó a “${to.name}”`); catMgr(); };
  };
  A['cat-add'] = () => { C.db.cats.push({ id: C.uid(), name: 'Nueva categoría', icon: '🏆', iconImg: null, tags: [{ id: C.uid(), name: 'Primera división', icon: '🏅', iconImg: null }], tags2: [] }); C.save(); catMgr(); };
  A['tag-add'] = el => { const c = C.cat(el.dataset.id), k = el.dataset.sec ? 'tags2' : 'tags'; (c[k] = c[k] || []).push({ id: C.uid(), name: 'Nueva etiqueta', icon: el.dataset.sec ? '🏷️' : '🏅', iconImg: null }); C.save(); catMgr(); };
  const archivar = (ov, A, L) => { A['cat-arch'] = () => { C.archiva(L.map(c => c.id)); C.close(ov); catMgr(); }; };
  /* elimina los clubes de una categoría; la categoría y sus etiquetas quedan */
  A['cat-empty'] = el => {
    const cat = C.cat(el.dataset.id), L = C.db.clubs.filter(c => c.catId === cat.id), n = L.length, t = n > 1 ? `los ${n} clubes` : 'el único club'; if (!n) return;
    const ov = C.modal(`<h3>🧹 Eliminar ${t} de “${esc(cat.name)}”${C.xBtn}</h3><p>Se borran con sus planteles, estadios y canciones, y quedan 30 días en la papelera. La categoría y sus etiquetas quedan como están.</p><div class="row" style="gap:4px;margin-bottom:10px">${L.slice(0, 14).map(c => C.crest(c, 24)).join('')}${n > 14 ? `<span class="mut sm-t">+${n - 14}</span>` : ''}</div>${C.usoCard(L.map(c => c.id))}${repCard(cat)}<div class="row" style="margin-top:10px"><span class="sp"></span><button data-a="close">Cancelar</button><button data-a="cat-arch">📦 Archivar</button><button class="pri dng" data-a="cemp-go">Eliminar ${t}</button></div>`); const { A } = C.local(ov); archivar(ov, A, L);
    A['cemp-go'] = async b => { b.disabled = true; try { await C.backup('antes'); } catch (e) { b.disabled = false; C.toast('No se pudo guardar una copia de seguridad, así que no se borró nada'); return; } C.tira('clubes', n > 1 ? `${n} clubes de ${cat.name}` : L[0].name, () => C.dropClubs(L.map(c => c.id))); C.close(ov); catMgr(); };
  };
  /* al borrar una categoría se elige el destino de sus clubes: se van con ella o pasan a otra */
  A['cat-del'] = el => {
    const cat = C.cat(el.dataset.id), L = C.db.clubs.filter(c => c.catId === cat.id), ids = new Set(L.map(c => c.id)), others = C.db.cats.filter(c => c !== cat);
    const ov = C.modal(`<h3>🗑️ Eliminar “${esc(cat.name)}”${C.xBtn}</h3>${L.length ? `<p>Esta categoría tiene <b>${L.length} club${L.length > 1 ? 'es' : ''}</b>. ¿Qué hacemos con ${L.length > 1 ? 'ellos' : 'él'}?</p><div class="row" style="gap:4px;margin-bottom:10px">${L.slice(0, 14).map(c => C.crest(c, 24)).join('')}${L.length > 14 ? `<span class="mut sm-t">+${L.length - 14}</span>` : ''}</div>${C.usoCard([...ids])}${repCard(cat)}
      <label class="row" style="color:var(--tx);margin:0 0 10px"><input type="checkbox" id="cdel-h"> Eliminar también de los historiales los partidos disputados en esta categoría</label>
      <button class="pri dng" style="width:100%" data-a="cdel-all">Eliminar la categoría y ${L.length > 1 ? `sus ${L.length} clubes` : 'su club'}</button>${others.length ? `<div class="row" style="margin-top:12px"><select id="cdel-to" aria-label="Categoría de destino" style="flex:1;min-width:140px">${others.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select><button data-a="cdel-move">Mover los clubes ahí y eliminarla</button></div>` : ''}<button style="width:100%;margin-top:12px" data-a="cat-arch">📦 Archivar ${L.length > 1 ? 'los clubes' : 'el club'} y dejar la categoría</button>` : '<p>No tiene clubes.</p><div class="row"><span class="sp"></span><button data-a="close">Cancelar</button><button class="pri dng" data-a="cdel-all">Eliminar</button></div>'}`); const { A } = C.local(ov); archivar(ov, A, L);
    /* con los clubes eliminados se van todos sus partidos; si pasan a otra categoría, solo los que jugaron entre ellos */
    const copia = async () => { if (!L.length) return true; try { await C.backup('antes'); return true; } catch (e) { C.toast('No se pudo guardar una copia de seguridad, así que no se borró nada'); return false; } }, wipe = all => { const k = $('#cdel-h', ov); if (k && k.checked) C.wipeHistory((a, b) => all ? ids.has(a) || ids.has(b) : ids.has(a) && ids.has(b)); };
    const end = t => { C.db.cats = C.db.cats.filter(c => c !== cat); C.ensureDefaultCat(); if (!C.cat(C.cs.cat)) C.cs = { cat: null, tag: null, sec: false }; C.save(); C.close(ov); if (t) C.toast(t); catMgr(); };
    A['cdel-all'] = async () => { if (!await copia()) return; C.tira('cat', cat.name + (L.length ? ` y ${L.length} club${L.length > 1 ? 'es' : ''}` : ''), () => { wipe(true); C.dropClubs([...ids]); C.db.cats = C.db.cats.filter(c => c !== cat); }); end(); };
    A['cdel-move'] = async () => { const to = C.cat($('#cdel-to', ov).value); if (!await copia()) return; wipe(false); L.forEach(c => { retag(c, cat, to); if (!c.tagId) c.tagId = (to.tags[0] || {}).id || null; }); end(`${L.length} club${L.length > 1 ? 'es pasaron' : ' pasó'} a “${to.name}”`); };
  };
  A['tag-del'] = el => { const cat = C.cat(el.dataset.cat), id = el.dataset.id; cat.tags = cat.tags.filter(t => t.id !== id); cat.tags2 = C.tagsOf(cat, true).filter(t => t.id !== id); C.db.clubs.forEach(c => { if (c.tagId === id) c.tagId = null; if (c.tagId2 === id) c.tagId2 = null; }); C.db.systems.forEach(s => s.comps.forEach(c => C.tagLinks(c).forEach(l => { if (l.tagId === id) l.tagId = null; if (l.tagId2 === id) l.tagId2 = null; }))); if (C.cs.tag === id) C.cs.tag = null; C.save(); catMgr(); };
  I['cat-name'] = el => { C.cat(el.dataset.id).name = el.value; C.save(); }; I['cat-icon'] = el => { C.cat(el.dataset.id).icon = el.value || '🏆'; C.save(); catMgr(); };
  I['tag-name'] = el => { C.tag(el.dataset.cat, el.dataset.id).name = el.value; C.save(); }; I['tag-icon'] = el => { C.tag(el.dataset.cat, el.dataset.id).icon = el.value || '🏅'; C.save(); catMgr(); };
  A['cat-img'] = el => C.pickFile('image/*', f => C.readImg(f, 64, d => { C.cat(el.dataset.id).iconImg = d; C.save(); catMgr(); }));
  A['cat-noimg'] = el => { C.cat(el.dataset.id).iconImg = null; C.save(); catMgr(); };
  A['tag-img'] = el => C.pickFile('image/*', f => C.readImg(f, 64, d => { C.tag(el.dataset.cat, el.dataset.id).iconImg = d; C.save(); catMgr(); }));
  A['tag-noimg'] = el => { C.tag(el.dataset.cat, el.dataset.id).iconImg = null; C.save(); catMgr(); };

  /* ===================== Editor de club ===================== */
  S.club = id => {
    const c = C.club(id); if (!c) return S.clubs(); C.ensureLineup(c); C.ensureNums(c);
    const eco = C.ecoSys(c), st = c.stadium, iss = C.clubIssues(c);
    return { html: `<div class="top"><button data-a="go" data-s="clubs">← Clubes</button><h2>${C.crest(c, 36)} ${esc(c.name)}</h2><span class="sp"></span>${eco ? '<button class="sm" data-a="eco-open" title="Finanzas">💰</button><button class="sm" data-a="ac-open" title="Cantera y ojeadores">🧒</button>' : ''}
      <button class="ic" data-a="vs" data-id="${c.id}" title="Clásicos e historiales"><b style="font-size:15px">VS</b></button><button class="ic" data-a="sq-copy" data-id="${c.id}" title="Copiar plantel al portapapeles">📋</button><button class="ic" data-a="idols" data-id="${c.id}" title="Ídolos del club">⭐</button><button class="ic" data-a="moves" data-id="${c.id}" title="Ascensos y descensos">↕️</button><button class="ic" data-a="coach" data-id="${c.id}" title="Director técnico">👔</button><button class="ic" data-a="trophies" data-id="${c.id}" title="Palmarés">🏆</button><button class="ic" data-a="club-news" data-id="${c.id}" title="Noticias del club">📰</button><button class="ic" data-a="song" data-id="${c.id}" title="Audios de gol y de hinchada${c.aud && c.aud.length ? ` (${c.aud.length}/5)` : ''}">🎵</button><button class="pri" data-a="club-form" data-id="${c.id}">📋 Formación</button></div>
      ${iss.length ? `<div class="card" style="border-color:#ffb347;margin-bottom:10px">⚠ ${iss.map(esc).join(' · ')}</div>` : ''}
      <div class="grid g2" style="align-items:start">
      <div class="card" id="prof">${profHTML(c)}</div>
      <div class="card"><h3>🏟️ Estadio</h3>
        <label>Nombre</label><input data-c="st-f" data-f="name" value="${esc(st.name)}" style="width:100%">
        <label>Ubicación</label><input data-c="st-f" data-f="loc" value="${esc(st.loc)}" style="width:100%">
        <div class="row"><div style="flex:1"><label>Capacidad</label><input type="number" min="500" step="500" data-c="st-f" data-f="cap" value="${st.cap}" style="width:100%"></div><div style="flex:1"><label>Entorno</label><select data-c="st-f" data-f="env" style="width:100%">${Object.entries(C.ENVS).map(([k, v]) => `<option value="${k}" ${st.env === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div></div>
        <label>Nivel de calidad</label><select data-c="st-f" data-f="quality" style="width:100%">${Object.entries(QUAL).map(([k, v]) => `<option value="${k}" ${st.quality == k ? 'selected' : ''}>${v}</option>`).join('')}</select>
        <label>Nivel de mística: <b id="mys">${st.mystique}</b>/10 <span class="mut sm-t">(influye en las chances de ganar de local; por defecto 4)</span></label><input type="range" min="1" max="10" value="${st.mystique}" data-i="st-mys">
        <label>Cantidad de socios <span class="mut sm-t">(más socios = más chances de llenar la cancha)</span></label><input type="number" min="0" step="500" data-c="members" value="${c.members}" style="width:100%"></div></div>
      <div class="card" id="squad" style="margin-top:12px">${squadHTML(c)}</div>` };
  };
  function profHTML(c) {
    const cat = C.cat(c.catId) || C.db.cats[0];
    return `<h3>📛 Perfil</h3><div class="row">${C.crest(c, 64)}<div class="col" style="flex:1"><div class="row"><button class="sm" data-a="cr-up">📁 Subir escudo</button><button class="sm" data-a="cr-emo">😀 Emojis</button></div><input placeholder="…o pegá un enlace a la imagen del escudo" data-c="cr-url" value="${c.crest && c.crest.t === 'img' && !c.crest.v.startsWith('data:') ? esc(c.crest.v) : ''}" style="width:100%"></div></div>
      <div class="row"><div style="flex:2"><label>Nombre del club</label><input data-c="pf" data-f="name" value="${esc(c.name)}" style="width:100%"></div><div style="flex:1"><label>Iniciales</label><input data-c="pf" data-f="abbr" maxlength="4" value="${esc(c.abbr)}" style="width:100%"></div></div>
      <label>Apodo</label><input data-c="pf" data-f="nick" value="${esc(c.nick)}" style="width:100%">
      <div class="row"><div style="flex:1"><label>Categoría</label><select data-c="pf-cat" style="width:100%">${C.db.cats.map(x => `<option value="${x.id}" ${x.id === c.catId ? 'selected' : ''}>${esc(x.icon)} ${esc(x.name)}</option>`).join('')}</select></div><div style="flex:1"><label>Etiqueta primaria</label><select data-c="pf" data-f="tagId" style="width:100%">${cat.tags.some(t => t.id === c.tagId) ? '' : '<option value="">Sin etiqueta</option>'}${cat.tags.map(t => `<option value="${t.id}" ${t.id === c.tagId ? 'selected' : ''}>${esc(t.icon)} ${esc(t.name)}</option>`).join('')}</select></div><div style="flex:1"><label>Etiqueta secundaria</label><select data-c="pf" data-f="tagId2" style="width:100%"><option value="">Sin etiqueta</option>${C.tagsOf(cat, true).map(t => `<option value="${t.id}" ${t.id === c.tagId2 ? 'selected' : ''}>${esc(t.icon)} ${esc(t.name)}</option>`).join('')}</select></div></div>
      <label>Colores (hasta 3)</label><div class="row">${[0, 1, 2].map(i => c.colors[i] ? `<input type="color" data-c="col" data-i="${i}" value="${c.colors[i]}">` : `<button class="sm" data-a="col-add">+</button>`).join('')}${c.colors.length > 1 ? '<button class="sm" data-a="col-del">− quitar</button>' : ''}<label class="sm-t mut" style="margin-left:10px" title="Los clubes grandes arman mejores planteles y hacen mejores fichajes en los campeonatos libres">Grandeza <select data-c="big" style="width:64px">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => `<option ${(c.big || 4) === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label><button class="sm" data-a="kit-open" data-id="${c.id}" title="Diseño de camiseta">👕 Camiseta</button></div>`;
  }
  I.pf = el => { const c = C.club(C.arg); let v = el.value; c[el.dataset.f] = v; C.save(); if (el.dataset.f === 'name') $('.top h2').innerHTML = C.crest(c, 36) + ' ' + esc(v); };
  I['pf-cat'] = el => { const c = C.club(C.arg); c.catId = el.value; c.tagId = C.cat(el.value).tags[0] && C.cat(el.value).tags[0].id; c.tagId2 = null; C.save(); $('#prof').innerHTML = profHTML(c); };
  I.col = el => { C.club(C.arg).colors[+el.dataset.i] = el.value; C.save(); };
  A['col-add'] = () => { const c = C.club(C.arg); c.colors.push('#888888'); C.save(); $('#prof').innerHTML = profHTML(c); };
  A['col-del'] = () => { const c = C.club(C.arg); c.colors.pop(); C.save(); $('#prof').innerHTML = profHTML(c); };
  I.members = el => { C.club(C.arg).members = Math.max(0, +el.value || 0); C.save(); };
  I['st-f'] = el => { const c = C.club(C.arg), f = el.dataset.f; c.stadium[f] = ['cap', 'quality'].includes(f) ? +el.value : el.value; C.save(); };
  I['st-mys'] = el => { C.club(C.arg).stadium.mystique = +el.value; $('#mys').textContent = el.value; C.save(); };
  const refreshProf = () => { const c = C.club(C.arg); $('#prof').innerHTML = profHTML(c); $('.top h2').innerHTML = C.crest(c, 36) + ' ' + esc(c.name); };
  A['cr-up'] = () => C.pickFile('image/*', f => C.readImg(f, 128, d => { C.club(C.arg).crest = { t: 'img', v: d }; C.save(); refreshProf(); }));
  I['cr-url'] = el => { const c = C.club(C.arg); if (el.value.trim()) c.crest = { t: 'img', v: el.value.trim() }; else c.crest = { t: 'emoji', v: C.defaultEmoji(c.name) }; C.save(); refreshProf(); };
  A['cr-emo'] = () => {
    C.modal(`<h3>Emojis disponibles${C.xBtn}</h3><div class="row" style="gap:6px">${C.EMOJIS.map(e => `<button class="ic" data-a="cr-pick" data-e="${e}">${e}</button>`).join('')}</div><label>O escribe cualquier emoji</label><input id="emo-c" style="width:100px" maxlength="4"> <button class="sm" data-a="cr-pick" data-e="">Usar</button>`, 'w');
  };
  A['cr-pick'] = el => { const c = C.club(C.arg); const v = el.dataset.e || $('#emo-c').value.trim(); if (!v) return; c.crest = { t: 'emoji', v }; C.save(); C.close(el.closest('.ov')); refreshProf(); };

  /* ----- Plantel ----- */
  function starsHTML(p) {
    const idx = C.tierIdx(p.ovr);
    return `<span class="starrow">${C.TIERS.map((t, i) => { const q = i === 8; const col = q && p.qz === 'b' ? '#000' : t.col; return `<span class="star ${i <= idx ? 'on' : ''} ${i === idx ? 'cur' : ''}" style="color:${col};${q && p.qz === 'b' ? 'text-shadow:0 0 3px #fff,0 0 1px #fff' : ''}" title="${t.n}: ${t.d}" data-a="star" data-pid="${p.id}" data-t="${i}">★</span>`; }).join('')}</span>`;
  }
  function plRow(c, p, eco, can) {
    const tip = eco ? ` title="Valor ${C.money(C.pValue(p))} · Sueldo ${C.money(C.pSal(p))}/año · Contrato ${C.ctrOf(p)} año(s)"` : '', inj = eco && p.inj > 0 ? `<span class="inj" data-a="inj-clear" data-pid="${p.id}" style="cursor:pointer" title="Lesionado ${p.inj} partido(s). Tocá para quitar la lesión">✚${p.inj}</span>` : '';
    return `<div class="pl ${c.captain === p.id ? 'cap' : ''}" data-row="${p.id}"><span class="cpb ${c.captain === p.id ? 'on' : ''}" data-a="cap" data-pid="${p.id}" title="Capitán">C</span>
      <input data-c="pl" data-f="name" data-pid="${p.id}" value="${esc(p.name)}"${C.isVet(p) ? ' style="color:#ff9f1a;font-weight:700" title="Veterano: está pensando en el retiro"' : ''}><input type="number" min="1" max="99" data-c="pl" data-f="num" data-pid="${p.id}" value="${p.num || ''}" placeholder="Nº" title="Dorsal"><input type="number" min="15" max="45" data-c="pl" data-f="age" data-pid="${p.id}" value="${p.age}">
      <span>${C.flagH(p.nat)}</span><select data-c="pl" data-f="nat" data-pid="${p.id}">${C.natOpts(p.nat)}</select>
      <select data-c="pl" data-f="pos" data-pid="${p.id}">${C.POS.map(x => `<option ${x === p.pos ? 'selected' : ''}>${x}</option>`).join('')}</select>
      <span class="row" style="gap:4px;flex-wrap:nowrap"><input type="number" min="1" max="99" data-c="pl" data-f="ovr" data-pid="${p.id}" value="${p.ovr}" style="width:56px"${tip}>${inj}${can ? C.enBar(100 - (can[p.id] || 0)) : ''}</span>${starsHTML(p)}<span class="row" style="gap:2px;flex-wrap:nowrap"><button class="sm" data-a="pl-stats" data-pid="${p.id}" title="Estadísticas históricas" style="padding:3px 5px">📊</button><button class="sm dng" data-a="pl-del" data-pid="${p.id}" style="padding:3px 6px">✕</button></span></div>`;
  }
  function squadHTML(c) {
    const eco = C.ecoSys(c), can = C.canOf(c);
    const ids = new Set(c.starters); const st = c.starters.map(i => c.players.find(p => p.id === i)).filter(Boolean), bn = c.players.filter(p => !ids.has(p.id));
    const hdr = `<div class="pl mut sm-t" style="font-size:11px"><span></span><span>Nombre</span><span>Nº</span><span>Edad</span><span>🏳️</span><span>Nacionalidad</span><span>Pos</span><span>Media</span><span style="text-align:center">Calidad ★</span><span></span></div>`;
    return `<div class="row"><h3 style="margin:0">👥 Plantel</h3><span class="ovr" style="background:${C.tierOf(C.clubMedia(c)).col};font-size:15px" title="Media del club">${C.clubMedia(c)}</span><span class="sp"></span>
      <button class="sm" data-a="sq-force">🎚️ Forzar media</button><button class="sm pri" data-a="sq-auto">✨ Autocompletar plantel</button><button class="sm" data-a="sq-load">📋 Cargar plantel</button><button class="sm" data-a="sq-timp">📈 Stats de torneo</button><button class="sm" data-a="pl-add">+ Jugador</button></div>
      <p class="mut sm-t">11 titulares + al menos 6 suplentes. Hacé clic en una estrella para fijar la calidad (Bronce ≤20, Plata ≤40, Oro ≤60, Platino ≤75, Esmeralda ≤80, Diamante ≤85, Amatista ≤90, Rubí ≤95, Cuarzo/Obsidiana 96-99). ¡Probá tocar la última estrella dos veces!</p>
      <div class="b" style="margin:8px 0 2px">Titulares (${st.length}/11)</div>${hdr}${st.map(p => plRow(c, p, eco, can)).join('')}
      <div class="b" style="margin:12px 0 2px">Suplentes (${bn.length}${bn.length < 6 ? ' · mínimo 6' : ''})</div>${bn.map(p => plRow(c, p, eco, can)).join('') || '<div class="mut sm-t">Sin suplentes</div>'}
      <div class="row" style="margin-top:12px"><button class="sm" data-a="age1" title="Suma 1 año a todo el plantel y al DT">1Y</button><button class="sm" data-a="sq-natall">🌍 Cambiar nacionalidades generales</button><button class="sm" data-a="refresh-sq" title="Reemplaza a los veteranos (nombres en naranja) por jugadores jóvenes">🔄 Refrescar plantel</button><span class="mut sm-t">Envejece 1 año a todo el plantel y al DT. Los veteranos pierden media y se marcan en naranja (retiro cercano); “Refrescar plantel” los reemplaza por jóvenes (más tarde envejecen cuanto mejores sean; los alienígenas no envejecen y los de Leche empiezan a los 40).</span></div>`;
  }
  const refreshSquad = () => { const c = C.club(C.arg); $('#squad').innerHTML = squadHTML(c); };
  I.pl = el => {
    const c = C.club(C.arg), p = c.players.find(x => x.id === el.dataset.pid), f = el.dataset.f; if (!p) return; let v = el.value;
    if (f === 'num') { v = v === '' ? '' : C.clamp(Math.round(+v) || 1, 1, 99); p.num = v; C.save(); return; }
    if (['age', 'ovr'].includes(f)) { v = Math.round(+v) || 1; if (f === 'ovr') v = C.clamp(v, 1, 99); if (f === 'age') v = C.clamp(v, 15, 45); }
    const chg = (f === 'name' || f === 'age') && String(p[f]) !== String(v);
    p[f] = v; C.save(); if (['ovr', 'pos', 'nat'].includes(f)) refreshSquad();
    if (chg && C.hasStats(p)) C.statsAsk(c, [p], f === 'name' ? 'Cambió el nombre' : 'Cambió la edad');
  };
  A.star = el => {
    const c = C.club(C.arg), p = c.players.find(x => x.id === el.dataset.pid), i = +el.dataset.t, T = C.TIERS[i];
    if (i === 8 && C.tierIdx(p.ovr) === 8) { p.qz = p.qz === 'b' ? 'w' : 'b'; C.toast(p.qz === 'b' ? '🖤 ¡Obsidiana! La estrella negra, el easter egg' : '🤍 Cuarzo: la estrella blanca'); } else p.ovr = T.set;
    C.save(); refreshSquad();
  };
  A.cap = el => { const c = C.club(C.arg); c.captain = el.dataset.pid; if (!c.starters.includes(c.captain)) { c.starters[10] = c.captain; } C.save(); refreshSquad(); };
  A['pl-del'] = el => { const c = C.club(C.arg); c.players = c.players.filter(p => p.id !== el.dataset.pid); c.starters = c.starters.filter(i => i !== el.dataset.pid); if (c.starters.length < 11) { const need = 11 - c.starters.length; c.players.filter(p => !c.starters.includes(p.id)).sort((a, b) => b.ovr - a.ovr).slice(0, need).forEach(p => c.starters.push(p.id)); } C.ensureLineup(c); C.save(); refreshSquad(); };
  A['pl-add'] = () => { const c = C.club(C.arg), p = C.newPlayer({ name: C.nameFor('AR'), age: 24, nat: 'AR', pos: 'MED', ovr: 50 }); c.players.push(p); C.lateAdd(c, [p]); C.save(); refreshSquad(); };
  /** Jugadores agregados desde el editor con una temporada de campeonato libre en marcha: ahí figuran en gris y recién pueden jugar en la siguiente */
  C.lateAdd = (c, L) => { const S = C.db.systems.filter(s => C.Tourn.sysStarted(s) && C.Tourn.clubIds(s).includes(c.id)); S.forEach(s => { const m = (s.late = s.late || {})[c.id] = s.late[c.id] || {}; L.forEach(p => { m[p.id] = s.season; }); });
    if (S.length) C.toast(`${L.length > 1 ? 'Los jugadores nuevos van a figurar' : 'El jugador nuevo va a figurar'} en gris en ${S.map(s => s.name).join(', ')} hasta la próxima temporada`, 4500); };

  A['sq-force'] = () => {
    const c = C.club(C.arg), v = C.clubMedia(c) || 60;
    const ov = C.modal(`<h3>Forzar media del club${C.xBtn}</h3><p class="mut sm-t">Se ajusta la calidad de todos los jugadores (titulares y suplentes).</p><div class="row"><input type="range" min="1" max="100" value="${v}" id="fm-r" style="flex:1"><input type="number" min="1" max="99" value="${v}" id="fm-n" style="width:76px"></div><div class="row" style="margin-top:10px"><button class="pri" data-a="fm-go">Aplicar</button></div>`); const { A } = C.local(ov);
    const r = $('#fm-r', ov), n = $('#fm-n', ov); r.oninput = () => { n.value = r.value; }; n.oninput = () => { r.value = n.value; };
    A['fm-go'] = () => { C.forceMedia(c, +n.value); C.save(); C.close(ov); C.go('club', C.arg); C.toast('Media del club: ' + C.clubMedia(c)); };
  };
  A['sq-auto'] = () => {
    const sel = new Set(['rio']); const nats = {}; const c = C.club(C.arg), ST = () => Object.assign({}, C.NAME_STYLES, C.myStyles()); let fija = '';
    const ov = C.modal('', 'w'); const { A, I } = C.local(ov); const draw = () => {
      const union = [...new Set([...sel].flatMap(s => ST()[s].nats))];
      union.forEach(n => { if (nats[n] === undefined) nats[n] = true; });
      $('.md', ov).innerHTML = `<h3>✨ Autocompletar plantel${C.xBtn}</h3><p class="mut sm-t">Genera 18 jugadores (11 titulares + 7 suplentes) con nombres de la estética elegida, les pone dorsales según su posición y asigna al capitán al azar entre los titulares.</p>
      <label>Estética de los nombres <button class="sm" data-a="au-stall">${Object.keys(ST()).every(k => sel.has(k)) ? 'Dejar solo una' : 'Seleccionar todas'}</button></label><div class="row" style="gap:6px">${Object.entries(C.NAME_STYLES).map(([k, s]) => `<button class="sm ${sel.has(k) ? 'pri' : ''}" data-a="au-st" data-k="${k}">${esc(s.n)}</button>`).join('')}</div>
      <label>Mis nombres</label><div class="row" style="gap:6px">${Object.entries(C.myStyles()).map(([k, s]) => `<span class="my-st"><button class="sm ${sel.has(k) ? 'pri' : ''}" data-a="au-st" data-k="${k}">✍️ ${esc(s.n)}</button><button class="sm" data-a="au-my" data-k="${k}" aria-label="Editar ${esc(s.n)}" title="Editar">✏️</button></span>`).join('')}<button class="sm" data-a="au-my">+ Armar mis propios nombres</button></div>
      <label for="au-fx">Nacionalidad fija</label><select id="au-fx" data-c="au-fx" style="width:100%;max-width:340px"><option value="">No: sale de la estética de los nombres</option>${C.natSorted(fija)}</select><p class="mut sm-t" style="margin:2px 0 0">Con una nacionalidad fija, los nombres siguen saliendo de las estéticas elegidas pero los 18 jugadores son de ese país.</p>
      <label ${fija ? 'hidden' : ''}>Nacionalidades <button class="sm" data-a="au-all">Todas</button></label><div ${fija ? 'hidden' : ''} class="row" style="gap:6px">${union.map(n => `<button class="sm ${nats[n] ? 'pri' : ''}" data-a="au-nat" data-n="${n}">${C.flagH(n)} ${esc(C.natName(n))}</button>`).join('')}</div>
      <label>Media objetivo del plantel</label><input id="au-m" type="number" min="1" max="99" value="${C.clubMedia(c) || 60}" style="width:100px">
      <div class="row" style="margin-top:14px"><span class="sp"></span><button class="pri" data-a="au-go">Generar plantel</button></div>`;
    };
    ov._au = { sel, nats, draw }; draw();
    A['au-st'] = el => { const k = el.dataset.k; if (sel.has(k)) { if (sel.size > 1) sel.delete(k); } else sel.add(k); const m = $('#au-m', ov).value; draw(); $('#au-m', ov).value = m; };
    const redo = () => { const m = $('#au-m', ov).value; draw(); $('#au-m', ov).value = m; };
    A['au-stall'] = () => { const K = Object.keys(ST()), all = K.every(k => sel.has(k)); sel.clear(); (all ? ['rio'] : K).forEach(k => sel.add(k)); redo(); }; I['au-fx'] = e => { fija = e.value; redo(); };
    A['au-my'] = el => C.myNamesEd(el.dataset.k, k => { if (!ov.isConnected) return; if (k) { sel.add(k); nats[C.myStyles()[k].nats[0]] = true; } [...sel].forEach(x => { if (!ST()[x]) sel.delete(x); }); if (!sel.size) sel.add('rio'); redo(); });
    A['au-nat'] = el => { nats[el.dataset.n] = !nats[el.dataset.n]; const m = $('#au-m', ov).value; draw(); $('#au-m', ov).value = m; };
    A['au-all'] = () => { Object.keys(nats).forEach(k => nats[k] = true); const m = $('#au-m', ov).value; draw(); $('#au-m', ov).value = m; };
    A['au-go'] = () => {
      const media = C.clamp(+$('#au-m', ov).value || 60, 1, 99); const styles = [...sel].map(id => { const t = ST()[id], ns = t.nats.filter(n => nats[n]); return Object.assign({ id, nats: ns.length ? ns : t.nats }, t.own ? { own: t.own } : {}, fija ? { fija } : {}); });
      c.players = C.genSquad(media, styles, C.R()); C.forceMedia(c, media); c.formation = '4-3-3'; c.starters = c.players.slice(0, 11).map(p => p.id); c.captain = c.starters[C.rnd.int(0, 10)]; C.ensureNums(c); C.save(); C.close(ov); refreshSquad(); C.toast('Plantel generado con sus dorsales');
    };
  };

  /* ===================== Nombres propios ===================== */
  /** Estéticas de nombres armadas por el usuario: C.db.myNames = [{ id, n, f: [nombres], l: [apellidos], df, dl, nat }], con la misma forma que C.NAME_STYLES */
  C.myStyles = () => Object.fromEntries((C.db.myNames || []).map(x => [x.id, { n: x.n, nats: [x.nat || 'AR'], own: { f: x.f, l: x.l, df: !!x.df, dl: !!x.dl } }]));
  C.natSorted = sel => Object.keys(C.COUNTRIES).sort((a, b) => C.COUNTRIES[a].localeCompare(C.COUNTRIES[b])).map(k => `<option value="${k}" ${k === sel ? 'selected' : ''}>${C.flag(k)} ${esc(C.COUNTRIES[k])}</option>`).join('');
  const lista = t => [...new Set(String(t || '').split(/[\n,;]+/).map(x => x.trim().replace(/\s+/g, ' ').slice(0, 30)).filter(Boolean))].slice(0, 2000);
  C.myNamesEd = (id, done) => {
    const x = (C.db.myNames || []).find(k => k.id === id), v = x || { n: '', f: [], l: [], nat: 'AR' };
    const ov = C.modal(`<h3>✍️ ${x ? 'Editar mis nombres' : 'Armar mis propios nombres'}${C.xBtn}</h3>
      <label for="mn-n">Nombre del estilo</label><input id="mn-n" maxlength="40" value="${esc(v.n)}" placeholder="Por ejemplo: Los del barrio" style="width:100%">
      <div class="grid g2"><div><label for="mn-f">Lista de nombres</label><textarea id="mn-f" rows="9" placeholder="Uno por renglón o separados por comas" style="width:100%">${esc(v.f.join('\n'))}</textarea></div><div><label for="mn-l">Lista de apellidos</label><textarea id="mn-l" rows="9" placeholder="Uno por renglón o separados por comas" style="width:100%">${esc(v.l.join('\n'))}</textarea></div></div>
      <label class="row" style="color:var(--tx);margin:8px 0 2px"><input type="checkbox" id="mn-df" ${v.df ? 'checked' : ''}> Nombres dobles</label><label class="row" style="color:var(--tx);margin:2px 0"><input type="checkbox" id="mn-dl" ${v.dl ? 'checked' : ''}> Apellidos dobles</label><p class="mut sm-t" style="margin:2px 0 8px">Marcadas, más o menos la mitad de los jugadores combina dos de tu lista. Sin marcar, todos llevan uno solo.</p>
      <label for="mn-nat">Nacionalidad de estos jugadores</label><select id="mn-nat" style="width:100%">${C.natSorted(v.nat || 'AR')}</select>
      <div class="row" style="margin-top:14px">${x ? '<button class="dng" data-a="mn-del">🗑️ Eliminar</button>' : ''}<span class="sp"></span><button data-a="close">Cancelar</button><button class="pri" data-a="mn-ok" data-guarda>Guardar</button></div>`, 'w'); const { A } = C.local(ov);
    A['mn-ok'] = () => {
      const n = $('#mn-n', ov).value.trim(), f = lista($('#mn-f', ov).value), l = lista($('#mn-l', ov).value); if (!n) { C.toast('Ponele un nombre al estilo'); $('#mn-n', ov).focus(); return; } if (!f.length || !l.length) { C.toast('Escribí al menos un nombre y un apellido'); return; }
      const o = { id: x ? x.id : 'my:' + C.uid(), n, f, l, df: $('#mn-df', ov).checked, dl: $('#mn-dl', ov).checked, nat: $('#mn-nat', ov).value }; if (x) Object.assign(x, o); else (C.db.myNames = C.db.myNames || []).push(o); C.save(); C.close(ov); C.toast('Estilo guardado'); done(o.id);
    };
    A['mn-del'] = () => C.confirm(`¿Eliminar el estilo “${x.n}”? Los jugadores ya creados no cambian.`, () => { C.db.myNames = C.db.myNames.filter(k => k !== x); C.save(); C.close(ov); done(); }, 'Eliminar');
  };

  /* ===================== DT ===================== */
  A.coach = el => {
    const c = C.club(el.dataset.id); if (!c.coach) c.coach = C.genCoach(c.players.length ? C.clubMedia(c) : 55, [{ id: 'rio' }]);
    const ov = C.modal('', ''); const { A, I } = C.local(ov); const d = () => { const k = c.coach; $('.md', ov).innerHTML = `<h3>👔 Director técnico${C.xBtn}</h3>
      <label>Nombre</label><input data-c="co" data-f="name" value="${esc(k.name)}" style="width:100%"><div class="row"><div style="flex:1"><label>Edad</label><input type="number" min="25" max="90" data-c="co" data-f="age" value="${k.age}" style="width:100%"></div><div style="flex:2"><label>Nacionalidad</label><select data-c="co" data-f="nat" style="width:100%">${C.natOpts(k.nat)}</select></div></div>
      <label>Nivel de experiencia</label><select data-c="co" data-f="exp" style="width:100%">${[5, 4, 3, 2, 1].map(i => `<option value="${i}" ${k.exp === i ? 'selected' : ''}>${'★'.repeat(i)} ${i} · ${EXP[i]}</option>`).join('')}</select>
      <label>Perfil táctico</label><select data-c="co" data-f="prof" style="width:100%">${['ofensivo', 'equilibrado', 'defensivo'].map(x => `<option ${k.prof === x ? 'selected' : ''}>${x}</option>`).join('')}</select>
      <p class="mut sm-t">El perfil define qué formaciones y actitudes elige. Cuanto menor la experiencia, más chances de cometer errores (alineaciones no óptimas, malos cambios).</p>
      <div class="row"><button class="sm" data-a="co-rnd">🎲 Generar al azar</button></div>`; };
    ov._co = d; d(); A['co-rnd'] = () => { c.coach = C.genCoach(C.clubMedia(c), [{ id: C.rnd.pick(C.COACH_STYLES()) }]); C.save(); d(); };
    I.co = e => { const f = e.dataset.f; c.coach[f] = ['age', 'exp'].includes(f) ? +e.value : e.value; C.save(); };
  };

  /* ===================== Palmarés ===================== */
  A.trophies = el => {
    const c = C.club(el.dataset.id); const ov = C.modal('', 'w'); const { A, I } = C.local(ov); const d = () => {
      $('.md', ov).innerHTML = `<h3>🏆 Palmarés de ${esc(c.name)}${C.xBtn}</h3><p class="mut sm-t">Si un torneo se llama igual que un trofeo (sin importar mayúsculas) y activas “asociar al palmarés” al crearlo, el campeón sumará el título automáticamente.</p>
      ${c.trophies.map((t, i) => `<div class="row" style="margin-bottom:6px"><button class="tro-b" data-a="tr-img" data-i="${i}" title="${t.img ? 'Cambiar la imagen del trofeo' : 'Cargar una imagen del trofeo'}">${C.trophyIcon(t, 34)}</button>${t.img ? `<button class="sm" data-a="tr-noimg" data-i="${i}" title="Quitar la imagen y usar un emoji">😀</button>` : `<input value="${esc(t.emoji)}" style="width:54px" data-c="tr" data-i="${i}" data-f="emoji" title="Emoji">`}<input value="${esc(t.name)}" style="flex:2" data-c="tr" data-i="${i}" data-f="name"><input type="number" min="0" value="${t.n}" style="width:70px" data-c="tr" data-i="${i}" data-f="n" title="Cantidad"><input value="${esc(t.years || '')}" placeholder="Años (opcional)" style="flex:2" data-c="tr" data-i="${i}" data-f="years"><button class="sm dng" data-a="tr-del" data-i="${i}">✕</button></div>`).join('') || '<div class="mut">Sin títulos todavía.</div>'}
      <div class="row" style="margin-top:12px"><button class="pri" data-a="tr-add">+ Agregar título</button><select id="tr-tpl"><option value="">Plantilla de copas…</option>${C.TROPHY_TEMPLATES.map((t, i) => `<option value="${i}">${t.emoji} ${esc(t.name)}</option>`).join('')}</select><button class="sm" data-a="tr-tpl">Agregar plantilla</button></div>${C.galaClub(c.id)}`;
    }; d();
    A['tr-add'] = () => { c.trophies.push({ id: C.uid(), name: 'Nuevo trofeo', emoji: '🏆', n: 1, years: '' }); C.save(); d(); };
    A['tr-tpl'] = () => { const v = $('#tr-tpl', ov).value; if (v === '') return; const t = C.TROPHY_TEMPLATES[+v]; c.trophies.push({ id: C.uid(), name: t.name, emoji: t.emoji, n: 0, years: '' }); C.save(); d(); };
    A['tr-del'] = e => { c.trophies.splice(+e.dataset.i, 1); C.save(); d(); }; A['tr-noimg'] = e => { delete c.trophies[+e.dataset.i].img; C.save(); d(); };
    A['tr-img'] = e => C.pickFile('image/*', f => C.readImg(f, 128, v => { c.trophies[+e.dataset.i].img = v; C.save(); d(); }));
    I.tr = e => { const t = c.trophies[+e.dataset.i], f = e.dataset.f; t[f] = f === 'n' ? Math.max(0, +e.value || 0) : e.value; C.save(); if (f === 'emoji') d(); };
  };

  /* ===================== VS: clásicos e historiales ===================== */
  A.vs = el => {
    const c = C.club(el.dataset.id); let tab = 'riv', kind = 'all'; let grp = 'all'; const shown = new Set(); const ov = C.modal('', 'w'); const { A, I } = C.local(ov); I['vs-grp'] = e => { grp = e.value; d(); };
    const rec = (b) => { const o = C.h2hGet(c.id, b, 'o'), f = C.h2hGet(c.id, b, 'f'); return kind === 'o' ? o : kind === 'f' ? f : o.map((x, i) => x + f[i]); };
    const d = () => {
      let body = '';
      if (tab === 'riv') body = `<p class="mut sm-t">Armá la lista de rivalidades y puntuá el nivel de pica.</p>${c.rivals.map((r, i) => { const o = C.club(r.id); return o ? `<div class="row" style="margin-bottom:6px">${C.crest(o, 28)}<b style="flex:1">${esc(o.name)}</b><select data-c="rv" data-i="${i}">${[5, 4, 3, 2, 1].map(l => `<option value="${l}" ${r.lv === l ? 'selected' : ''}>${l} · ${RIV[l]}</option>`).join('')}</select><button class="sm dng" data-a="rv-del" data-i="${i}">✕</button></div>` : ''; }).join('') || '<div class="mut">Sin rivalidades.</div>'}<button class="pri" data-a="rv-add" style="margin-top:8px">+ Agregar rivales</button>`;
      else if (tab === 'grp') body = C.vsGroupHTML(c, kind, grp) + `<div class="row" style="margin-top:8px"><span class="mut sm-t">Mostrar:</span>${[['all', 'Todos'], ['o', 'Solo oficiales'], ['f', 'Solo amistosos']].map(k => `<button class="sm ${kind === k[0] ? 'pri' : ''}" data-a="vs-kind" data-k="${k[0]}">${k[1]}</button>`).join('')}</div>`;
      else {
        const rows = C.db.clubs.filter(o => o.id !== c.id).map(o => ({ o, r: rec(o.id) })).filter(x => x.r.some(v => v > 0) || shown.has(x.o.id));
        body = `<div class="row"><span class="mut sm-t">Mostrar:</span>${[['all', 'Todos'], ['o', 'Solo oficiales'], ['f', 'Solo amistosos']].map(k => `<button class="sm ${kind === k[0] ? 'pri' : ''}" data-a="vs-kind" data-k="${k[0]}">${k[1]}</button>`).join('')}</div>
        <table class="tbl" style="margin-top:8px"><tr><th class="l">Rival</th><th>PG</th><th>PE</th><th>PP</th><th>PJ</th></tr>${rows.map(({ o, r }) => `<tr><td class="l">${C.crest(o, 22)} ${esc(o.name)}</td>${kind === 'all' ? r.map(v => `<td>${v}</td>`).join('') : r.map((v, i) => `<td><input type="number" min="0" value="${v}" style="width:60px" data-c="h2h" data-o="${o.id}" data-i="${i}"></td>`).join('')}<td>${r.reduce((a, b) => a + b, 0)}</td></tr>`).join('') || '<tr><td colspan="5" class="mut">Sin historial todavía.</td></tr>'}</table>
        ${kind === 'all' ? '<p class="mut sm-t">Elegí “oficiales” o “amistosos” para editar los números.</p>' : ''}${kind === 'o' ? C.officialPanel() : ''}
        <div class="row" style="margin-top:10px"><button class="pri" data-a="h2h-add">+ Editar contra un club</button><button data-a="h2h-bulk">➕ Sumar historial a varios clubes</button><button class="dng" data-a="h2h-wipe">🧹 Limpiar historial</button><button data-a="hv-open" data-id="${c.id}">🔎 Visualizar historial</button></div>`;
      }
      $('.md', ov).innerHTML = `<h3><b>VS</b> Clásicos de ${esc(c.name)}${C.xBtn}</h3><div class="tabs"><button class="${tab === 'riv' ? 'on' : ''}" data-a="vs-tab" data-t="riv">🔥 Rivalidades</button><button class="${tab === 'his' ? 'on' : ''}" data-a="vs-tab" data-t="his">📜 Historiales</button><button class="${tab === 'grp' ? 'on' : ''}" data-a="vs-tab" data-t="grp">🗂️ Por grupo</button></div>${body}`;
    }; d();
    A['vs-tab'] = e => { tab = e.dataset.t; d(); }; A['vs-kind'] = e => { kind = e.dataset.k; d(); };
    const back = (id, f) => { const o = C.club(id); if (o) f(o); };
    I.rv = e => { const r = c.rivals[+e.dataset.i]; r.lv = +e.value; back(r.id, o => { const x = o.rivals.find(y => y.id === c.id); if (x) x.lv = r.lv; else o.rivals.push({ id: c.id, lv: r.lv }); }); C.save(); }; A['rv-del'] = e => { const r = c.rivals.splice(+e.dataset.i, 1)[0]; if (r) back(r.id, o => { o.rivals = o.rivals.filter(y => y.id !== c.id); }); C.save(); d(); };
    A['rv-add'] = () => C.pickClubs({ title: 'Agregar rivales', multi: true, exclude: [c.id, ...c.rivals.map(r => r.id)], onDone: ids => { ids.forEach(id => { c.rivals.push({ id, lv: 3 }); back(id, o => { if (!o.rivals.find(y => y.id === c.id)) o.rivals.push({ id: c.id, lv: 3 }); }); }); C.save(); d(); } });
    I.h2h = e => { const o = e.dataset.o, v = C.h2hGet(c.id, o, kind); v[+e.dataset.i] = Math.max(0, Math.round(+e.value) || 0); C.h2hSet(c.id, o, kind, v); C.save(); d(); };
    A['h2h-add'] = () => C.pickClubs({ title: 'Historial contra…', exclude: [c.id], onDone: ids => { shown.add(ids[0]); if (kind === 'all') kind = 'o'; tab = 'his'; d(); } });
    A['h2h-wipe'] = () => C.confirm(`¿Borrar todos los historiales de ${c.name}? Se van sus partidos ganados, empatados y perdidos contra todos los clubes, su forma reciente y los partidos registrados. Las tablas, los títulos y las estadísticas de los jugadores no se tocan.`, async () => {
      try { await C.backup('antes'); } catch (e) { C.toast('No se pudo guardar una copia de seguridad, así que no se borró nada'); return; } C.wipeHistory((a, b) => a === c.id || b === c.id); shown.clear(); C.save(); C.toast('Historial limpio'); d(); }, 'Limpiar historial');
    A['h2h-bulk'] = () => C.pickClubs({ title: 'Sumar historial: elegí clubes (podés marcar categorías/divisiones completas)', multi: true, exclude: [c.id], open: true, onDone: ids => {
      if (!ids.length) return; C.ask(`Sumar a ${ids.length} club(es)`, [{ l: 'Victorias de ' + c.name, type: 'number', v: 0, min: 0 }, { l: 'Empates', type: 'number', v: 0, min: 0 }, { l: 'Derrotas', type: 'number', v: 0, min: 0 }, { l: 'Tipo', type: 'select', opts: [['o', 'Oficiales'], ['f', 'Amistosos']] }], v => { ids.forEach(id => { const cur = C.h2hGet(c.id, id, v[3]); C.h2hSet(c.id, id, v[3], [cur[0] + (+v[0] || 0), cur[1] + (+v[1] || 0), cur[2] + (+v[2] || 0)]); }); C.save(); kind = v[3]; tab = 'his'; d(); });
    } });
  };

  /* ===================== Panel de formación (reutilizable) ===================== */
  /** ad.get() -> {form, att, xi:[{id,name,pos,ovr,cap,sl}], bench:[{id,name,pos,ovr,gone}], cols, extra, canSub, note} */
  /** Cansancio: { jugador: 0 a 100 } de un club en su campeonato. En un torneo suelto lo trae la preparación del partido */
  C.canOf = c => { const s = (C.db.systems || []).find(s => s.can && s.fatiga !== false && (s.sq && s.sq[c.id] || s.comps.some(k => (k.teams || []).includes(c.id)))); return s ? C.Tourn.fatigue({ sys: s.id }, (s.sq && s.sq[c.id] || c).players) : null; };
  /** Barrita de energía de un jugador (100 = entero). Sin dato no se muestra */
  C.enBar = en => { if (en == null) return ''; const v = Math.round(C.clamp(en, 0, 100)); return `<span class="en ${v < 55 ? 'mal' : v < 75 ? 'med' : ''}" role="img" title="Cansancio ${100 - v} %" aria-label="Cansancio ${100 - v} %"><i style="width:${v}%"></i></span>`; };
  C.lineupPanel = function (ad, host) { const { A, I } = C.local(host);
    let selTok = null, selBn = null;
    const render = () => {
      const g = ad.get(); const rows = C.FORMS[g.form]; const n = rows.length; let idx = 0; const toks = [];
      const col = g.cols || ['#c1121f', '#fff'], bg = g.kit ? C.kitBg(g.kit) : col[0];
      rows.forEach((r, ri) => { const y = 90 - (ri * (78 / (n - 1))); for (let k = 0; k < r[1]; k++) { const x = (k + 1) * 100 / (r[1] + 1); const p = g.xi[idx]; if (p) toks.push(`<div class="tok ${selTok === idx ? 'sel' : ''}" style="left:${x}%;top:${y}%" data-a="lu-tok" data-i="${idx}"><div class="ch" style="background:${bg};border-color:${col[1] || '#fff'}" ${p.sl && p.sl !== p.pos ? `title="Media ${p.ovr} en su puesto"` : ''}>${p.sl && p.sl !== p.pos ? C.posOvr(p, p.sl) : p.ovr}${p.cap ? '<span class="cb">C</span>' : ''}</div>${C.enBar(p.en)}<span class="nm">${esc(C.shortName(p.name, p.nat))}</span><span class="nm" style="margin-top:1px;opacity:.8">${p.pos}${p.sl && p.sl !== p.pos ? '→' + p.sl : ''}</span></div>`); idx++; } });
      host.innerHTML = `<div class="grid lu-g" style="align-items:start">
        <div><div class="b" style="margin-bottom:6px">🪑 Suplentes</div>${g.bench.map(b => `<div class="bn ${selBn === b.id ? 'sel' : ''} ${b.gone ? 'gone' : ''} ${b.late ? 'late' : ''}" data-a="lu-bn" ${b.late ? 'aria-disabled="true" title="Se sumó con la temporada empezada"' : ''} data-id="${b.id}">${C.ovrChip(b.ovr)}<span style="flex:1">${esc(b.name)}</span>${C.enBar(b.en)}<span class="sm-t mut">${b.pos}</span></div>`).join('')}${g.note ? `<div class="mut sm-t">${g.note}</div>` : ''}</div>
        <div><div class="row" style="margin-bottom:8px"><span class="mut">Formación:</span><select data-c="lu-form">${Object.keys(C.FORMS).map(f => `<option ${f === g.form ? 'selected' : ''}>${f}</option>`).join('')}</select>${ad.captain ? `<span class="mut">🎗️</span><select data-c="lu-cap">${g.xi.map(p => `<option value="${p.id}" ${p.cap ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>` : ''}${g.extra || ''}</div>
          <div class="pitch"><span class="box t"></span><span class="box b"></span>${toks.join('')}</div><div class="mut sm-t" style="margin-top:4px">Tocá una ficha (se rodea de azul) y luego otra ficha para intercambiarlas, o un suplente para hacer el cambio. Tócala de nuevo para deseleccionar.</div></div></div>
        <div class="b" style="margin:12px 0 6px">⚙️ Actitud del equipo</div><p class="mut sm-t" style="margin:0 0 8px">Ninguna le gana a todas: cada una tiene dos rivales que le convienen y dos que la castigan. Contra el resto pesan los jugadores.</p><div class="grid g3" style="gap:6px">${Object.entries(C.ATT).map(([k, a]) => `<div class="it ${g.att === k ? 'sel' : ''}" data-a="lu-att" data-k="${k}" style="align-items:flex-start;border:1px solid var(--ln)"><span style="font-size:20px">${a.i}</span><div><b>${a.n}</b><div class="sm-t" style="opacity:.8">${a.d} ${a.por}</div>${C.attVs(k)}</div></div>`).join('')}</div>`;
    };
    const act = { tok(i) { if (selBn) { if (ad.sub(i, selBn)) { selBn = null; selTok = null; } else C.toast('No se puede hacer ese cambio'); } else if (selTok === i) selTok = null; else if (selTok != null) { ad.swap(selTok, i); selTok = null; } else selTok = i; render(); }, bn(id) { const g = ad.get(); const b = g.bench.find(x => x.id === id); if (!b || b.gone) return; if (b.late) { C.toast(`${b.name} se sumó con la temporada empezada: no se puede alinear en la formación titular hasta la próxima`, 4500); return; } if (selTok != null) { if (ad.sub(selTok, id)) { selTok = null; selBn = null; } else C.toast('No se puede hacer ese cambio'); } else selBn = selBn === id ? null : id; render(); } };
    host._lu = { act, render, ad }; C.lu = host._lu;
    A['lu-tok'] = el => { C.lu.act.tok(+el.dataset.i); }; A['lu-bn'] = el => { C.lu.act.bn(el.dataset.id); };
    A['lu-att'] = el => { C.lu.ad.att(el.dataset.k); C.lu.render(); };
    I['lu-form'] = el => { C.lu.ad.form(el.value); C.lu.render(); }; I['lu-cap'] = el => { C.lu.ad.setCap(el.value); C.lu.render(); };
    render(); return host._lu;
  };
  /* pateadores: c.kick = { pen, tl, co }, listas de ids en orden. Vacía = automático. L = el plantel */
  C.pateadores = (c, host, L) => { const { A, I } = C.local(host), byId = id => L.find(p => p.id === id);
    const KT = [['pen', '🥅 Penales', 'También es el orden de las tandas.'], ['tl', '🎯 Tiros libres', ''], ['co', '🚩 Córners', '']], lista = k => ((c.kick || {})[k] || []).filter(byId), pone = (k, l) => { (c.kick = c.kick || {})[k] = l; if (!l.length) delete c.kick[k]; if (!Object.keys(c.kick).length) delete c.kick; C.save(); pats(); };
    const pats = () => { const P = L.slice().sort((a, b) => b.ovr - a.ovr); host.innerHTML = `<div class="b" style="margin:14px 0 2px">👟 Pateadores</div><p class="mut sm-t" style="margin:0 0 8px">Patea el primero de la lista que esté en cancha. Si no elegís a nadie, lo decide el equipo en cada jugada.</p><div class="grid g3 pk-g">${KT.map(([k, n, d]) => { const l = lista(k); return `<div class="pk-c"><b>${n}</b>${d ? `<small>${d}</small>` : ''}${l.length ? `<ol>${l.map((id, i) => `<li><span>${esc(byId(id).name)}</span><button class="ic sm" data-a="pk-up" data-k="${k}" data-i="${i}" ${i ? '' : 'disabled'} aria-label="Subir a ${esc(byId(id).name)}">▲</button><button class="ic sm" data-a="pk-del" data-k="${k}" data-i="${i}" aria-label="Quitar a ${esc(byId(id).name)}">✕</button></li>`).join('')}</ol>` : '<p class="mut sm-t">Automático</p>'}<select data-c="pk-add" data-k="${k}" aria-label="Agregar pateador: ${n}"><option value="">+ Agregar jugador…</option>${P.filter(p => !l.includes(p.id)).map(p => `<option value="${p.id}">${esc(p.name)} · ${p.pos} ${p.ovr}</option>`).join('')}</select></div>`; }).join('')}</div>`; };
    A['pk-up'] = e => { const l = lista(e.dataset.k), i = +e.dataset.i; if (i) { [l[i - 1], l[i]] = [l[i], l[i - 1]]; pone(e.dataset.k, l); } }; A['pk-del'] = e => pone(e.dataset.k, lista(e.dataset.k).filter((_, i) => i !== +e.dataset.i)); I['pk-add'] = e => { if (e.value) pone(e.dataset.k, lista(e.dataset.k).concat(e.value)); }; pats();
  };
  A['club-form'] = el => {
    const c = C.club(el.dataset.id); C.ensureLineup(c); const ov = C.modal('<h3>📋 Formación de ' + esc(c.name) + C.xBtn + '</h3><div id="lu-h"></div><div id="lu-k"></div>', 'xl', () => { if (C.scr === 'club') C.go('club', c.id); }); const { A, I } = C.local(ov);
    const byId = id => c.players.find(p => p.id === id), can = C.canOf(c), en = p => can ? 100 - (can[p.id] || 0) : null; let dtNote = '';
    A['lu-dt'] = () => {
      if (c.players.length < 11) { C.toast('El plantel necesita al menos 11 jugadores'); return; } const was = new Set(c.starters), p = C.coachPlan(c); c.formation = p.form; c.attitude = p.att; c.starters = p.xi; c.captain = p.captain; C.save();
      const inn = p.xi.filter(id => !was.has(id)).map(id => C.shortName(byId(id).name, byId(id).nat)); dtNote = `<div class="dt-note"><b>👔 ${esc(p.co.name || 'El DT')}</b><span>${'★'.repeat(p.co.exp || 3)} · ${esc(p.co.prof || 'equilibrado')}</span><p>Elige ${p.por.f === 'base' ? 'su formación base, el' : p.por.f === 'alt' ? 'su formación alternativa, el' : 'un'} <b>${p.form}</b> con <b>${C.ATT[p.att].n.toLowerCase()}</b>${inn.length ? `. Entran al once: ${inn.map(esc).join(', ')}` : ' y mantiene a los once titulares'}.${(p.co.exp || 3) <= 2 ? ' Tiene poco recorrido: puede equivocarse.' : ''}</p></div>`; C.lu.render();
    };
    const ad = {
      captain: true,
      get() { const ids = new Set(c.starters); const sl = C.slotsOf(c.formation); return { form: c.formation, att: c.attitude, cols: c.colors, kit: C.kitOf(c), xi: c.starters.map((id, i) => { const p = byId(id); return { id, name: p.name, pos: p.pos, ovr: p.ovr, cap: c.captain === id, sl: sl[i], en: en(p) }; }), bench: c.players.filter(p => !ids.has(p.id)).sort((a, b) => b.ovr - a.ovr).map(p => ({ id: p.id, name: p.name, pos: p.pos, ovr: p.ovr, en: en(p) })),
        extra: `<label class="row" style="margin:0;color:var(--tx)"><input type="checkbox" ${c.autoSubs !== false ? 'checked' : ''} data-c="lu-auto"> Habilitar cambios automáticos durante el partido</label><label class="row" style="margin:0;color:var(--tx)" title="El técnico elige la formación, la actitud y el once de cada partido. Sin marcar, el club juega siempre con lo que dejes acá"><input type="checkbox" ${autoForm() ? 'checked' : ''} ${C.db.set.autoForm === false ? 'disabled' : ''} data-c="lu-autof"> Habilitar formaciones automáticas${C.db.set.autoForm === false ? ' <span class="mut sm-t">(desactivadas para todos en Ajustes)</span>' : ''}</label><button class="sm pri" data-a="lu-dt" title="Elige formación, actitud, once y capitán según su perfil táctico y su experiencia">👔 Adaptar plantel según las ideas del DT</button><button class="sm pri" data-a="lu-gala" ${c.gala ? '' : 'disabled'} title="Pone la formación y el once que fijaste como equipo de gala antes de un partido de campeonato libre">🎩 Adaptar plantel al equipo de gala</button>${c.gala ? '' : '<p class="mut sm-t lu-nog">Este club no tiene un equipo de gala definido.</p>'}`, note: dtNote }; },
      swap(i, j) { const s = c.starters; [s[i], s[j]] = [s[j], s[i]]; C.save(); },
      sub(i, bid) { const old = c.starters[i]; c.starters[i] = bid; if (c.captain === old) c.captain = bid; C.save(); return true; },
      form(f) { const xi = c.starters.map(byId); const sl = C.slotsOf(f); const pool = xi.slice(), used = new Set(), out = []; sl.forEach(pos => { const p = pool.filter(x => !used.has(x)).sort((a, b) => (b.pos === pos) - (a.pos === pos) || b.ovr - a.ovr)[0]; used.add(p); out.push(p.id); }); c.formation = f; c.starters = out; C.save(); },
      att(a) { c.attitude = a; C.save(); }, setCap(id) { c.captain = id; C.save(); }
    };
    /* hasta la 1.0.11 la formación automática iba atada a los cambios automáticos: sin elegir, sigue igual */
    const autoForm = () => C.db.set.autoForm !== false && (c.autoForm != null ? c.autoForm : c.autoSubs !== false);
    I['lu-auto'] = e => { if (c.autoForm == null) c.autoForm = c.autoSubs !== false; c.autoSubs = e.checked; C.save(); }; I['lu-autof'] = e => { c.autoForm = e.checked; C.save(); };
    A['lu-gala'] = () => { const g = c.gala; if (!g) return; if (c.players.length < 11) { C.toast('El plantel necesita al menos 11 jugadores'); return; }
      const sl = C.slotsOf(g.form), xi = g.xi.map(id => byId(id) ? id : null), out = []; xi.forEach((id, i) => { if (id) return; const L = c.players.filter(p => !xi.includes(p.id)).sort((a, b) => (b.pos === sl[i]) - (a.pos === sl[i]) || b.ovr - a.ovr); xi[i] = L[0].id; out.push(L[0]); });
      c.formation = g.form; c.attitude = g.att; c.starters = xi; if (byId(g.cap)) c.captain = g.cap; else if (!xi.includes(c.captain)) c.captain = xi[0]; C.save();
      dtNote = `<div class="dt-note"><b>🎩 Equipo de gala</b><p>Quedó el <b>${g.form}</b> con <b>${C.ATT[g.att].n.toLowerCase()}</b>.${out.length ? ` Algunos ya no están en el club y los cubren: ${out.map(p => esc(C.shortName(p.name, p.nat))).join(', ')}.` : ''}</p></div>`; C.lu.render(); };
    C.lineupPanel(ad, $('#lu-h', ov));
    C.pateadores(c, $('#lu-k', ov), c.players);
  };
})(globalThis.CLS);

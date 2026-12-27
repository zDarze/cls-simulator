/* Campeonato Internacional: temporadas, clasificados, sorteos, copas, ranking de ligas y exportación */
(function (C) {
  'use strict';
  const A = C.A, I = C.I, S = C.S, esc = C.esc, $ = C.$, Tn = C.Tourn, cn = C.clubName, R = C.rnd;
  const crest = (id, s) => C.crest(C.club(id), s || 22), img = t => `assets/intl/${t}.webp`, media = id => C.clubMedia(C.club(id));
  const CUPS = {
    dione: { n: 'Copa Dione', la: 'la Copa Dione', c1: '#7a0f1c', c2: '#e0283c', k: 1, size: 32, kind: 'groups' },
    fenix: { n: 'Copa Fénix', la: 'la Copa Fénix', c1: '#b34700', c2: '#ffa21a', k: 0.75, size: 32, kind: 'groups' },
    intan: { n: 'Copa Intán', la: 'la Copa Intán', c1: '#5b2a9e', c2: '#27c4f4', k: 0.5, size: 20, kind: 'swiss' },
    dualits: { n: 'Dualits Cup', la: 'la Dualits Cup', c1: '#3b1470', c2: '#9a52e0', k: 1, kind: 'swiss', need: ['intan', 'fenix', 'dione'] },
    fuego: { n: 'Recopa Fuego', la: 'la Recopa Fuego', c1: '#7d0d00', c2: '#ff6a00', c3: '#ffd23a', k: 0.5, kind: 'final', need: ['dione', 'fenix'] },
    agua: { n: 'Supercopa Agua', la: 'la Supercopa Agua', c1: '#d9f2ff', c2: '#2aa6e6', k: 0.5, kind: 'final', need: ['dione', 'dualits'], dark: 1 }
  };
  /** Copas a las que se les pueden cargar títulos desde el contador de un sistema. La Copa Siberia por ahora solo está ahí */
  C.INTL_CUPS = Object.entries(CUPS).map(([t, c]) => ({ id: 'i:' + t, name: c.n, trophyImg: img(t) })).concat({ id: 'i:siberia', name: 'Copa Siberia', trophyImg: 'assets/intl/siberia.png' });
  const QC = ['dione', 'fenix', 'intan'], WORLD = ['Mundial de Clubes', 'Copa del Mundo'], INTL_HASH = '1ubhivtldga';
  const slow = () => C.db.set.perf || matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ================= Datos de la temporada ================= */
  const seasons = () => { const L = (C.db.intl = C.db.intl || { seasons: [] }).seasons; L.forEach(s => { if (!s.id) s.id = 's' + s.year; s.q = s.q || {}; s.du = s.du || {}; s.links = s.links || []; s.cups = s.cups || {}; }); return L; };
  const seas = id => seasons().find(s => s.id === id);
  const adm = s => C.intlOk && !(s && s.ro);
  const cupOf = (s, t) => s.cups[t] = s.cups[t] || {};
  const tour = (s, t) => { const id = (s.cups[t] || {}).tid; return id ? (s.ro ? s.tourns : C.db.tourns).find(x => x.id === id) : null; };
  const done = (s, t) => { const T = tour(s, t); return !!(T && T.done); };
  const locked = (s, t) => (CUPS[t].need || []).filter(x => !done(s, x));
  /** Los clubes de temporadas importadas que no están en esta computadora se leen de la copia del archivo */
  C.extClub = id => { for (const s of (C.db.intl || { seasons: [] }).seasons) if (s.ext && s.ext.clubs[id]) return s.ext.clubs[id]; };
  /** Solo el administrador juega las copas, y las importadas no se juegan */
  C.canRun = T => !T.intl || adm(seas(T.intl.y));

  /* ---------- Ligas (sueltas o enlazadas) ---------- */
  const cats = s => s.ro ? s.ext.cats : C.db.cats;
  const clubsIn = (s, e) => (s.ro ? Object.values(s.ext.clubs) : C.db.clubs.filter(c => !C.oculto(c) || s.q[c.id])).filter(c => e.cats.includes(c.catId));
  const leagues = s => {
    const L = cats(s), used = new Set(s.links.flatMap(l => l.cats));
    return s.links.map(l => ({ id: l.id, name: l.name, link: l, cats: l.cats, logo: l.logo ? { iconImg: l.logo } : L.find(c => l.cats.includes(c.id) && c.iconImg) || L.find(c => l.cats.includes(c.id)) || { icon: '🔗' } }))
      .concat(L.filter(c => !used.has(c.id)).map(c => ({ id: c.id, name: c.name, cats: [c.id], logo: c }))).filter(e => clubsIn(s, e).length);
  };
  const entOf = (s, cid) => { const k = (C.club(cid) || {}).catId, l = s.links.find(x => x.cats.includes(k)); return l ? l.id : k || cid; };
  const logo = (e, z) => `<span class="crest" style="width:${z}px;height:${z}px;font-size:${Math.round(z * 0.75)}px">${e.logo.iconImg ? `<img src="${esc(e.logo.iconImg)}" alt="">` : esc(e.logo.icon || '🏆')}</span>`;

  /* ---------- Participantes ---------- */
  const qual = (s, t) => Object.keys(s.q).filter(id => s.q[id] === t && C.club(id));
  /** Dualits: campeones + indicados; si falta para un múltiplo de 4 (mínimo 16) completa con los mejores de las tres copas */
  const dualits = s => {
    const L = [], add = (id, why) => { if (!id || !C.club(id)) return; const x = L.find(y => y.id === id); if (x) { if (!x.why.includes(why)) x.why += ' · ' + why; } else L.push({ id, why }); };
    QC.forEach(t => add(tour(s, t).champion, 'Campeón de ' + CUPS[t].n)); Object.keys(s.du).forEach(id => { if (s.q[id] === 'dione') add(id, 'Clasificado por su liga'); });
    const goal = Math.max(16, Math.ceil(L.length / 4) * 4), rk = QC.map(t => [t, tour(s, t).rank || []]);
    for (let i = 1; i < 32 && L.length < goal; i++) rk.forEach(([t, r]) => { if (L.length < goal && r[i] && !L.some(x => x.id === r[i])) add(r[i], `${i + 1}.º de ${CUPS[t].n}`); });
    return L;
  };
  const parts = (s, t) => t === 'dualits' ? (tour(s, t) ? tour(s, t).teams : dualits(s).map(x => x.id)) : qual(s, t);
  const finalists = (s, t) => { const d = tour(s, 'dione').champion; if (t === 'fuego') return [d, tour(s, 'fenix').champion]; const D = tour(s, 'dualits'); return [d, D.champion === d ? D.runner : D.champion]; };

  /* ================= Sorteos ================= */
  /* las reglas de los sorteos están en el motor (rust/motor/src/internacional.rs) */
  const groupFor = (s, d, cid, k) => C.E('intlGroup', s, d, cid, k), swissDraw = (s, pots, relax) => C.E('intlSwiss', s, pots, !!relax), autoPots = (s, t, P) => C.E('intlPots', s, CUPS[t].kind === 'groups', P);
  C.intlDraw = { swissDraw, groupFor, autoPots }; // expuesto para pruebas

  /** Crea el torneo de la copa con el motor común */
  function build(s, t, cfg) {
    const c = cupOf(s, t), T = Tn.create(Object.assign({ name: CUPS[t].n, season: String(s.year), linkTrophy: true, trophyImg: img(t), koLegs: 2, finalLegs: 1, finalNeutral: true, prelim: 'worst', sameCat: true }, cfg));
    T.intl = { y: s.id, t }; if (c.venue) T.venue = c.venue; C.db.tourns.push(T); c.tid = T.id; delete c.gd; delete c.sw; C.save(); return T;
  }

  /* ================= Pantallas: temporadas ================= */
  const CHAIN = '<svg viewBox="0 0 64 24" width="64" height="24" fill="none" stroke="#bbb" stroke-width="3"><rect x="2" y="6" width="18" height="12" rx="6"/><rect x="23" y="6" width="18" height="12" rx="6"/><rect x="44" y="6" width="18" height="12" rx="6"/></svg>';
  S.intl = () => {
    const ss = seasons().slice().sort((a, b) => b.year - a.year), ad = C.intlOk;
    return `<div class="top"><button data-a="back">← Inicio</button><h2>${C.SVG_TROPHY(26)} Campeonato Internacional</h2><span class="sp"></span><button class="sm" data-a="intl-imp">📥 Importar temporada</button>${ad ? '<span class="pill">🔑 Administrador</span><button class="sm" data-a="intl-out">Cerrar sesión</button>' : '<button class="sm" data-a="intl-adm">🔒 Administrador</button>'}</div>
    ${ad ? '<div class="row" style="margin:10px 0"><button class="pri" style="font-size:17px;padding:12px 24px" data-a="intl-new">▶ Simular nueva temporada</button></div>' : ''}
    <h3>Temporadas</h3>${ss.length ? `<div class="grid g3">${ss.map(s => { const ch = Object.keys(CUPS).filter(t => done(s, t)); return `<div class="card col"><div class="row"><b style="font-size:22px">Temporada ${s.year}</b>${s.ro ? '<span class="pill">📥 Importada</span>' : ''}</div>${s.year >= 2332 && s.year % 4 === 0 ? '<span class="pill">🌍 Año mundialista</span>' : ''}${ch.length ? `<div class="sm-t">${ch.map(t => `<div class="row" style="gap:6px"><img src="${img(t)}" height="18" alt=""> ${crest(tour(s, t).champion, 18)} ${esc(cn(tour(s, t).champion))}</div>`).join('')}</div>` : ''}
      <div class="row"><button class="pri" data-a="intl-season" data-y="${s.id}">Entrar</button><button class="sm" data-a="intl-exp" data-y="${s.id}">📤 Exportar</button>${s.ro ? `<button class="sm" data-a="intl-stats" data-y="${s.id}">📈 Actualizar stats</button>` : ''}${ad || s.ro ? `<button class="sm dng" data-a="intl-del" data-y="${s.id}">🗑️</button>` : ''}</div></div>`; }).join('')}</div>` : '<div class="card mut">Todavía no hay temporadas. El administrador puede crearlas, y cualquiera puede importar una.</div>'}`;
  };
  A['intl-adm'] = () => C.ask('🔒 Campeonato Internacional', [{ l: 'Clave de administrador del modo internacional', type: 'password' }], v => { if (C.hashStr(v[0]) === INTL_HASH) { C.intlOk = true; C.go('intl'); } else { C.toast('Clave incorrecta'); return false; } });
  A['intl-out'] = () => { C.intlOk = false; C.go('intl'); };
  A['intl-new'] = () => {
    if (!C.intlOk) return; const ss = seasons().filter(s => !s.ro), def = ss.length ? Math.max(...ss.map(s => s.year)) + 1 : 2324;
    C.ask('Nueva temporada', [{ l: 'Año de la temporada', type: 'number', v: def, min: 1 }], v => { const y = Math.round(+v[0]); if (!y) { C.toast('Año inválido'); return false; } if (ss.some(s => s.year === y)) { C.toast('Esa temporada ya existe'); return false; }
      const last = ss.slice().sort((a, b) => b.year - a.year)[0], s = { id: 's' + y, year: y, q: {}, du: {}, cups: {}, links: last ? C.deep(last.links) : [] }; C.db.intl.seasons.push(s); C.save(); C.go('intl-season', s.id); }, 'Crear');
  };
  A['intl-del'] = el => { const s = seas(el.dataset.y); if (!s || !(C.intlOk || s.ro)) return; C.confirm(`¿Borrar la temporada ${s.year}${s.ro ? ' importada' : ' y todas sus copas'}? Los títulos ya ganados quedan en el palmarés. Queda 30 días en la papelera.`, () => {
    C.tira('intl', `Temporada ${s.year}`, () => { C.db.tourns = C.db.tourns.filter(T => { const mine = T.intl && T.intl.y === s.id; if (mine) C.unlogTourn(T.id); return !mine; }); C.db.intl.seasons = seasons().filter(x => x !== s); }); C.go('intl'); }, 'Borrar'); };
  A['intl-season'] = el => C.go('intl-season', el.dataset.y);
  S['intl-season'] = id => {
    const s = seas(id); if (!s) return S.intl();
    const card = t => {
      const c = CUPS[t], lk = locked(s, t), T = tour(s, t), bg = lk.length ? '' : `background:linear-gradient(150deg,${c.c1},${c.c2}${c.c3 ? ' 60%,' + c.c3 : ''});color:${c.dark ? '#06304a' : '#fff'}`;
      const st = lk.length ? 'Falta terminar: ' + lk.map(x => CUPS[x].n).join(', ') : T ? (T.done ? '🏆 ' + esc(cn(T.champion)) : 'En juego') : c.size ? `${qual(s, t).length} de ${c.size} clasificados` : 'Lista para jugar';
      return `<div class="intl-c ${lk.length ? 'off' : ''}" style="${bg}" ${lk.length ? '' : `data-a="intl-t" data-y="${s.id}" data-t="${t}"`}><div class="intl-img"><img src="${img(t)}" alt=""></div><b>${c.n}</b><span class="sm-t">${st}</span></div>`;
    };
    return `<div class="top"><button data-a="go" data-s="intl">← Temporadas</button><h2>${C.SVG_TROPHY(26)} Temporada ${s.year}</h2><span class="sp"></span><button class="sm" data-a="intl-exp" data-y="${s.id}">📤 Exportar temporada</button>${s.ro ? `<button class="sm" data-a="intl-stats" data-y="${s.id}">📈 Actualizar stats de mis clubes</button>` : ''}</div>
    <div class="grid intl-g">${Object.keys(CUPS).map(card).join('')}
      ${WORLD.map(n => `<div class="intl-c off"><div class="intl-img">${CHAIN}</div><b>${n}</b><span class="sm-t">Disponible en la temporada 2332</span></div>`).join('')}
      <div class="intl-c plain" data-a="intl-q" data-y="${s.id}"><div class="intl-img intl-emo">📋</div><b>Clasificados Internacionales</b></div>
      <div class="intl-c plain" data-a="intl-rank" data-y="${s.id}"><div class="intl-img intl-emo">📊</div><b>Ranking de ligas</b></div></div>`;
  };
  A['intl-q'] = el => C.go('intl-q', { y: el.dataset.y }); A['intl-rank'] = el => C.go('intl-rank', { y: el.dataset.y });

  /* ================= Clasificados Internacionales ================= */
  const ui = { lea: null, brush: 'dione', sel: [] };
  S['intl-q'] = a => {
    const s = seas(a.y), L = leagues(s), ad = adm(s); let e = L.find(x => x.id === ui.lea) || L[0]; ui.sel = ui.sel.filter(id => L.some(x => x.id === id));
    const top = `<div class="top"><button data-a="intl-season" data-y="${s.id}">← Temporada ${s.year}</button><h2>📋 Clasificados Internacionales</h2><span class="sp"></span>${ad && ui.sel.length === 2 ? '<button class="pri" data-a="iq-link">🔗 Enlazar ligas</button>' : ''}</div>`;
    if (!e) return top + '<div class="card mut">No hay ligas con clubes. Créalas o impórtalas en “Clubes y categorías”.</div>';
    const nOf = (x, t) => clubsIn(s, x).filter(c => s.q[c.id] === t).length, tags = [];
    clubsIn(s, e).forEach(c => { const ct = cats(s).find(k => k.id === c.catId) || { name: '' }, tg = (ct.tags || []).find(k => k.id === c.tagId), k = (e.link ? ct.name + ' · ' : '') + (tg ? tg.name : 'Clubes'); let g = tags.find(x => x.k === k); if (!g) tags.push(g = { k, L: [] }); g.L.push(c); });
    return `${top}
    <div class="row iq-count">${QC.map(t => `<span class="q-${t}"><i></i>${CUPS[t].n} <b>${qual(s, t).length}/${CUPS[t].size}</b></span>`).join('')}<span class="q-dualits"><i></i>Dualits Cup <b>${Object.keys(s.du).filter(id => s.q[id] === 'dione' && C.club(id)).length}</b></span></div>
    <div class="grid iq-grid"><div class="card"><b>Ligas</b>${ad ? '<p class="mut sm-t" style="margin:4px 0">Marcá 2 ligas para enlazarlas: sus clubes no se cruzan en la primera ronda.</p>' : ''}
      ${L.map(x => `<div class="it ${x === e ? 'sel' : ''}" data-a="iq-lea" data-id="${x.id}">${ad ? `<input type="checkbox" data-c="iq-sel" data-id="${x.id}" ${ui.sel.includes(x.id) ? 'checked' : ''} aria-label="Seleccionar ${esc(x.name)}">` : ''}${logo(x, 26)}<span class="nowrap" style="flex:1">${esc(x.name)}${x.link ? ' 🔗' : ''}</span>${QC.map(t => nOf(x, t) ? `<span class="iq-n q-${t}">${nOf(x, t)}</span>` : '').join('')}</div>`).join('')}</div>
    <div class="card"><div class="row">${logo(e, 40)}<h3 style="margin:0">${esc(e.name)}</h3>${e.link ? `<span class="mut sm-t">${e.cats.map(k => esc((cats(s).find(c => c.id === k) || {}).name || '?')).join(' + ')}</span>${ad ? '<button class="sm" data-a="iq-edit">✏️ Nombre y logo</button><button class="sm dng" data-a="iq-unlink">Desenlazar</button>' : ''}` : ''}</div>
      ${ad ? `<div class="row" style="margin:10px 0 4px"><span class="mut sm-t">Marcar como:</span>${QC.map(t => `<button class="sm iq-b q-${t} ${ui.brush === t ? 'on' : ''}" data-a="iq-brush" data-t="${t}">${CUPS[t].n}</button>`).join('')}<button class="sm iq-b ${ui.brush === 'x' ? 'on' : ''}" data-a="iq-brush" data-t="x">🧽 Quitar</button></div><p class="mut sm-t" style="margin:0">Tocá un club para clasificarlo. Si ya está en la Copa Dione, tocalo otra vez para sumarlo también a la Dualits (casilla azul).</p>` : ''}
      ${tags.map(g => `<div class="b sm-t" style="margin:12px 0 6px">${esc(g.k)}</div><div class="iq-clubs">${g.L.sort((x, y) => C.clubMedia(y) - C.clubMedia(x)).map(c => `<button class="iq-club ${s.q[c.id] ? 'q-' + s.q[c.id] : ''}" data-a="iq-club" data-id="${c.id}">${C.crest(c, 30)}<span class="nowrap">${esc(c.name)}</span><span class="mut sm-t">${C.clubMedia(c)}</span>${s.q[c.id] ? `<i class="q-${s.q[c.id]}" title="${CUPS[s.q[c.id]].n}"></i>` : ''}${s.q[c.id] === 'dione' && s.du[c.id] ? '<i class="q-dualits" title="Dualits Cup"></i>' : ''}</button>`).join('')}</div>`).join('')}</div></div>`;
  };
  const qs = () => seas(C.arg.y), qgo = () => { C.save(); C.go('intl-q', C.arg); };
  A['iq-lea'] = (el, ev) => { if (ev && ev.target.tagName === 'INPUT') return; ui.lea = el.dataset.id; C.go('intl-q', C.arg); }; A['iq-brush'] = el => { ui.brush = el.dataset.t; C.go('intl-q', C.arg); };
  I['iq-sel'] = el => { ui.sel = ui.sel.filter(x => x !== el.dataset.id); if (el.checked) ui.sel = ui.sel.slice(-1).concat(el.dataset.id); C.go('intl-q', C.arg); };
  A['iq-club'] = el => {
    const s = qs(), id = el.dataset.id, was = s.q[id], b = ui.brush; if (!adm(s)) return; const drawn = t => t && (tour(s, t) || (s.cups[t] || {}).gd || (s.cups[t] || {}).sw);
    if (b === 'dione' && was === 'dione') { if (drawn('dualits')) { C.toast('La Dualits Cup ya se sorteó'); return; } if (s.du[id]) delete s.du[id]; else s.du[id] = 1; qgo(); return; }
    if (drawn(was) || (b !== 'x' && drawn(b))) { C.toast(`${CUPS[drawn(was) ? was : b].n} ya se sorteó: no se pueden cambiar sus clasificados`); return; }
    if (b === 'x' || was === b) { delete s.q[id]; delete s.du[id]; } else { if (qual(s, b).length >= CUPS[b].size) { C.toast(`${CUPS[b].n} ya tiene sus ${CUPS[b].size} clasificados`); return; } const iss = C.clubIssues(C.club(id)); if (iss.length) { C.toast('⚠ ' + cn(id) + ': ' + iss[0], 4000); return; } s.q[id] = b; delete s.du[id]; }
    qgo();
  };
  const linkForm = (title, l, ok) => { let lg = l.logo; const ov = C.modal(`<h3>${title}${C.xBtn}</h3><label>Nombre</label><input id="lk-n" value="${esc(l.name)}" style="width:100%"><div class="row" style="margin-top:10px"><span id="lk-l"></span><button class="sm" data-a="lk-logo">🖼️ Elegir logo</button><span class="sp"></span><button class="pri" data-a="lk-ok" data-guarda>Guardar</button></div>`); const { A } = C.local(ov);
    const d = () => { $('#lk-l', ov).innerHTML = lg ? `<img src="${esc(lg)}" height="48" alt="">` : '<span class="mut sm-t">Sin logo propio</span>'; }; d();
    A['lk-logo'] = () => C.pickFile('image/*', f => C.readImg(f, 128, x => { lg = x; ov._sucio = true; d(); })); A['lk-ok'] = () => { const n = $('#lk-n', ov).value.trim(); if (!n) { C.toast('Ponle un nombre'); return; } C.close(ov); ok(n, lg); qgo(); }; };
  A['iq-link'] = () => { const s = qs(), [x, y] = ui.sel.map(id => leagues(s).find(e => e.id === id)); if (!adm(s) || !x || !y) return; linkForm('🔗 Enlazar ligas', { name: x.name + ' / ' + y.name, logo: null }, (name, lg) => { s.links = s.links.filter(l => l !== x.link && l !== y.link); const l = { id: C.uid(), name, logo: lg, cats: x.cats.concat(y.cats) }; s.links.push(l); ui.sel = []; ui.lea = l.id; }); };
  A['iq-edit'] = () => { const l = qs().links.find(x => x.id === ui.lea) || leagues(qs())[0].link; linkForm('✏️ Liga enlazada', l, (n, lg) => { l.name = n; l.logo = lg; }); };
  A['iq-unlink'] = () => { const s = qs(), id = (s.links.find(x => x.id === ui.lea) || leagues(s)[0].link).id; s.links = s.links.filter(l => l.id !== id); qgo(); };

  /* ================= Ranking de ligas ================= */
  /** Puntos por liga en una temporada: victoria 2, empate 1, +1 por cada ronda eliminatoria alcanzada y +2 al campeón, según el peso de la copa */
  const points = s => {
    const P = {}, N = {}, add = (id, v) => { const k = (C.club(id) || {}).catId; if (k) P[k] = (P[k] || 0) + v; };
    Object.keys(CUPS).forEach(t => { const T = tour(s, t), k = CUPS[t].k; if (!T) return;
      T.stages.forEach(st => { Object.values(st.M).forEach(M => { if (!M.r) return; const { hg, ag } = M.r; add(M.h, k * (hg > ag ? 2 : hg === ag ? 1 : 0)); add(M.a, k * (ag > hg ? 2 : hg === ag ? 1 : 0)); }); if (st.type === 'ko' && CUPS[t].kind !== 'final') st.rounds.forEach(r => r.ties.forEach(x => { add(x.a, k); add(x.b, k); })); }); if (T.done) add(T.champion, 2 * k); });
    QC.forEach(t => (tour(s, t) ? tour(s, t).teams : []).forEach(id => { const k = (C.club(id) || {}).catId; N[k] = (N[k] || 0) + 1; })); return { P, N };
  };
  S['intl-rank'] = a => {
    const s = seas(a.y), Y = (s.ro ? [s] : seasons().filter(x => !x.ro && x.year <= s.year)).sort((x, y) => y.year - x.year).slice(0, 5).reverse(), D = Y.map(points);
    const rows = leagues(s).map(e => { const v = D.map(({ P, N }) => { const n = e.cats.reduce((t, k) => t + (N[k] || 0), 0); return n ? e.cats.reduce((t, k) => t + (P[k] || 0), 0) / n : 0; }); return { e, v, n: e.cats.reduce((t, k) => t + (D[D.length - 1].N[k] || 0), 0), tot: v.reduce((x, y) => x + y, 0) }; }).sort((x, y) => y.tot - x.tot || x.e.name.localeCompare(y.e.name));
    const mx = Math.max(1, ...rows.map(r => r.tot)), f = x => x ? x.toFixed(2).replace('.', ',') : '—';
    return `<div class="top"><button data-a="intl-season" data-y="${s.id}">← Temporada ${s.year}</button><h2>📊 Ranking de ligas</h2></div>
    <div class="card" style="overflow:auto"><table class="tbl"><tr><th>#</th><th class="l">Liga</th><th>Clubes</th>${Y.map(y => `<th>${y.year}</th>`).join('')}<th>Total</th><th style="width:22%"></th></tr>
      ${rows.map((r, i) => `<tr><td><b>${i + 1}</b></td><td class="l nowrap">${logo(r.e, 24)} <b>${esc(r.e.name)}</b>${r.e.link ? ' 🔗' : ''}</td><td>${r.n || '—'}</td>${r.v.map(x => `<td>${f(x)}</td>`).join('')}<td><b>${f(r.tot)}</b></td><td><div class="pg"><i style="width:${r.tot / mx * 100}%"></i></div></td></tr>`).join('')}</table>
      <p class="mut sm-t">Coeficiente = puntos de los clubes de la liga ÷ clubes clasificados, sumando las últimas 5 temporadas. Victoria 2, empate 1, +1 por cada ronda eliminatoria y +2 al campeón. Dione y Dualits valen completo, Fénix 75%, Intán, Recopa y Supercopa 50%.</p></div>`;
  };

  /* ================= Copas: pasos hasta el torneo ================= */
  A['intl-t'] = el => C.go('intl-t', { y: el.dataset.y, t: el.dataset.t, step: 'hi' });
  const step = st => C.go('intl-t', { y: C.arg.y, t: C.arg.t, step: st });
  A['it-step'] = el => step(el.dataset.v);
  const cur = () => { const s = seas(C.arg.y), t = C.arg.t; return { s, t, c: cupOf(s, t), T: tour(s, t) }; };
  const head = (s, t, title, right) => `<div class="top"><button data-a="intl-season" data-y="${s.id}">← Temporada ${s.year}</button><img src="${img(t)}" height="44" alt=""><h2>${title}</h2><span class="sp"></span>${right || ''}</div>`;
  S['intl-t'] = a => {
    const s = seas(a.y), t = a.t; if (!s || locked(s, t).length) return S['intl-season'](a.y); const T = tour(s, t), c = cupOf(s, t), K = CUPS[t]; a.T = T;
    if (a.step === 'hi') return `<div class="it-hi"><img src="${img(t)}" alt="${K.n}"><h1>Bienvenido Ludwig Qüide, están listos para ver ${K.la}?</h1><div class="row" style="justify-content:center"><button data-a="intl-season" data-y="${s.id}">← Volver</button><button class="pri" style="font-size:19px;padding:13px 34px" data-a="it-step" data-v="">¡Estamos listos!</button></div></div>`;
    if (T) return hub(s, t, T);
    if (K.kind === 'final') return finalScr(s, t);
    if (a.step === 'draw' && c.gd) return { html: groupDraw(s, t), after: () => { } };
    if (a.step === 'draw' && c.sw) return { html: swissScr(s, t), after: revealRun };
    if (a.step === 'pots') return potsScr(s, t);
    return spiral(s, t);
  };
  /* ---------- Espiral de ligas ---------- */
  const spiralHTML = (s, t) => {
    const P = parts(s, t), L = leagues(s).map(e => ({ e, n: P.filter(id => entOf(s, id) === e.id).length })).filter(x => x.n).sort((a, b) => b.n - a.n), N = L.length; if (!N) return '<div class="card c mut" style="margin-top:20px">Todavía no hay clasificados para esta copa. Cárgalos en “Clasificados Internacionales”.</div>';
    const pos = i => { const k = N === 1 ? 0 : i / (N - 1), an = k * Math.PI * 2 * Math.min(2.2, 0.75 + N / 9) - Math.PI / 2, r = N === 1 ? 0 : 13 + 29 * Math.sqrt(k); return [50 + r * Math.cos(an), 50 + r * Math.sin(an)]; };
    const line = Array.from({ length: 90 }, (_, i) => pos((N - 1) * i / 89)).map(p => p.map(x => x.toFixed(1)).join(',')).join(' ');
    return `<div class="spiral"><div class="sp-in"><svg viewBox="0 0 100 100" aria-hidden="true"><polyline points="${line}" fill="none" stroke="currentColor" stroke-width=".5" opacity=".35"/></svg>${L.map((x, i) => { const [l, tp] = pos(i); return `<button class="sp-l" style="left:${l}%;top:${tp}%" data-a="it-lea" data-id="${x.e.id}"><span>${logo(x.e, 58)}<b>${esc(x.e.name)}</b><small>${x.n} club${x.n > 1 ? 'es' : ''}</small></span></button>`; }).join('')}</div></div>`;
  };
  const spiral = (s, t) => {
    const n = parts(s, t).length, K = CUPS[t], c = cupOf(s, t), go = c.gd || c.sw ? '<button class="pri" data-a="it-step" data-v="draw">🎲 Continuar el sorteo</button>' : n && (!K.size || n === K.size) ? '<button class="pri" data-a="it-step" data-v="pots">🎱 Repartir bombos</button>' : `<span class="pill">Faltan ${K.size - n} clasificados</span><button class="sm" data-a="intl-q" data-y="${s.id}">📋 Cargar clasificados</button>`;
    return `${head(s, t, `${K.n} · ${s.year}`, adm(s) ? go : '')}${spiralHTML(s, t)}<p class="mut c">Tocá una liga para ver sus clasificados.</p>`;
  };
  A['it-lea'] = el => { const { s, t } = cur(), e = leagues(s).find(x => x.id === el.dataset.id), why = t === 'dualits' && !tour(s, t) ? Object.fromEntries(dualits(s).map(x => [x.id, x.why])) : {};
    C.modal(`<h3>${logo(e, 36)} ${esc(e.name)}${C.xBtn}</h3>${parts(s, t).filter(id => entOf(s, id) === e.id).sort((a, b) => media(b) - media(a)).map(id => `<div class="row" style="padding:6px 0;border-bottom:1px solid var(--ln)">${crest(id, 34)}<div style="flex:1"><b>${esc(cn(id))}</b>${why[id] ? `<div class="mut sm-t">${esc(why[id])}</div>` : ''}</div>${s.du[id] && t === 'dione' ? '<i class="iq-i q-dualits" title="También juega la Dualits Cup"></i>' : ''}${C.ovrChip(media(id))}</div>`).join('')}`); };

  /* ---------- Bombos ---------- */
  let pick = null;
  const potsOf = (s, t) => { const c = cupOf(s, t), P = parts(s, t), z = P.length / 4; if (!c.pots || c.pots[0].length !== z) c.pots = Array.from({ length: 4 }, () => Array(z).fill(null)); c.pots = c.pots.map(p => p.map(x => P.includes(x) ? x : null)); return c.pots; };
  const potsScr = (s, t) => {
    const P = parts(s, t), pots = potsOf(s, t), put = new Set(pots.flat()), rest = P.filter(id => !put.has(id)).sort((a, b) => media(b) - media(a)), K = CUPS[t]; if (pick && !P.includes(pick)) pick = null;
    return `${head(s, t, 'Bombos · ' + K.n, !adm(s) ? '' : rest.length ? `<span class="pill">Faltan ubicar ${rest.length}</span>` : K.kind === 'groups' ? '<button class="pri" data-a="it-draw">🎡 Iniciar sorteo</button>' : '<button class="pri" data-a="it-draw">🎲 Sortear rivales</button>')}
    <div class="row" style="margin-bottom:10px"><button class="sm" data-a="it-step" data-v="">← Ligas</button>${adm(s) ? '<button class="sm" data-a="pt-auto">✨ Repartir por media</button><button class="sm" data-a="pt-clear">Vaciar</button>' : ''}<span class="mut sm-t">Tocá un club y luego un lugar libre. Para intercambiar dos clubes, tocá uno y después el otro.</span></div>
    <div class="pt-grid">${pots.map((p, i) => `<div class="card pt-pot"><div class="gname">Bombo ${i + 1}</div>${p.map((id, k) => id ? `<button class="pt-s ${pick === id ? 'on' : ''}" data-a="pt-club" data-id="${id}">${crest(id, 26)}<span class="nowrap">${esc(cn(id))}</span><small>${media(id)}</small></button>` : `<button class="pt-s free" data-a="pt-slot" data-p="${i}" data-k="${k}">Lugar libre</button>`).join('')}</div>`).join('')}</div>
    <div class="card pt-tray" data-a="pt-tray">${rest.map(id => `<button class="pt-c ${pick === id ? 'on' : ''}" data-a="pt-club" data-id="${id}">${crest(id, 44)}<span>${esc(cn(id))}</span></button>`).join('') || '<span class="mut">Todos los clubes están en un bombo. Seleccioná uno y tocá acá para sacarlo.</span>'}</div>`;
  };
  const where = (pots, id) => { for (let p = 0; p < 4; p++) { const k = pots[p].indexOf(id); if (k >= 0) return [p, k]; } return null; };
  const pgo = () => { C.save(); C.go('intl-t', C.arg); };
  A['pt-club'] = el => { const { s, c } = cur(), id = el.dataset.id; if (!adm(s)) return; if (!pick || pick === id) { pick = pick ? null : id; pgo(); return; }
    const a = where(c.pots, pick), b = where(c.pots, id); if (!a && !b) { pick = id; pgo(); return; } if (a) c.pots[a[0]][a[1]] = id; if (b) c.pots[b[0]][b[1]] = pick; pick = null; pgo(); };
  A['pt-slot'] = el => { const { s, c } = cur(); if (!adm(s)) return; if (!pick) { C.toast('Primero elegí un club'); return; } const a = where(c.pots, pick); if (a) c.pots[a[0]][a[1]] = null; c.pots[+el.dataset.p][+el.dataset.k] = pick; pick = null; pgo(); };
  A['pt-tray'] = () => { const { c } = cur(), a = pick && where(c.pots, pick); if (!a) return; c.pots[a[0]][a[1]] = null; pick = null; pgo(); };
  A['pt-clear'] = () => { const { c } = cur(); c.pots = null; pick = null; pgo(); };
  A['pt-auto'] = () => { const { s, t, c } = cur(); c.pots = autoPots(s, t, parts(s, t)); pick = null; pgo(); };
  A['it-draw'] = () => {
    const { s, t, c } = cur(); if (!adm(s)) return; const pots = c.pots.map(p => p.slice()); if (pots.flat().some(x => !x)) return; const bad = pots.flat().find(id => C.clubIssues(C.club(id)).length); if (bad) { C.toast('⚠ Plantel incompleto: ' + cn(bad), 4000); return; } pick = null;
    const relax = (msg, f) => C.confirm(msg + ' ¿Sortear igual, permitiendo solo los cruces inevitables entre clubes de la misma liga?', f, 'Sortear igual', true);
    if (CUPS[t].kind === 'groups') {
      const z = pots[0].length, cnt = {}; pots.flat().forEach(id => { const e = entOf(s, id); cnt[e] = (cnt[e] || 0) + 1; }); const over = Object.keys(cnt).find(e => cnt[e] > z);
      const start = rx => { c.gd = { pots, groups: Array.from({ length: z }, () => []), relax: rx, last: null }; C.save(); step('draw'); };
      if (over) relax(`${(leagues(s).find(e => e.id === over) || {}).name} tiene ${cnt[over]} clubes y solo hay ${z} grupos.`, () => start(true)); else start(false); return;
    }
    const start = r => { c.sw = { pots, rounds: r.rounds, seq: pots.flatMap(p => R.shuffle(p)), i: 0 }; C.save(); step('draw'); };
    const r = swissDraw(s, pots); if (r.rounds) { start(r); return; }
    relax(`Con estos bombos no se puede evitar que se crucen clubes de la misma liga (${r.err}). Podés cambiar los bombos.`, () => { const q = swissDraw(s, pots, true); if (q.rounds) start(q); else C.toast('No se pudo armar el fixture: cambiá los bombos', 4000); });
  };

  /* ---------- Ruleta (Dione y Fénix) ---------- */
  const GN = i => 'Grupo ' + String.fromCharCode(65 + i);
  const nextPot = d => { const k = d.pots.findIndex(p => p.some(id => !d.groups.some(g => g.includes(id)))); return k < 0 ? null : { k, left: d.pots[k].filter(id => !d.groups.some(g => g.includes(id))) }; };
  const wheel = L => { const a = 360 / L.length, col = i => `hsl(from var(--ac) h s ${i % 2 ? 34 : 46}%)`; const seg = L.length === 1 ? 'var(--bg2)' : `conic-gradient(from ${-a / 2}deg,${L.map((id, i) => `${L.length % 2 && i === L.length - 1 ? 'var(--bg2)' : col(i)} ${i * a}deg ${(i + 1) * a}deg`).join(',')})`;
    return `<button class="wheel" data-a="gd-spin" aria-label="Girar la ruleta"><span class="wh-in" id="wheel" style="background:${seg}">${L.map((id, i) => `<span class="wh-c" style="transform:rotate(${i * a}deg) translateY(-112px)">${crest(id, L.length > 6 ? 46 : 54)}</span>`).join('')}</span><span class="wh-pin"></span><span class="wh-hub">GIRAR</span></button>`; };
  const groupDraw = (s, t) => {
    const d = cupOf(s, t).gd, n = nextPot(d), ad = adm(s);
    return `${head(s, t, 'Sorteo · ' + CUPS[t].n, !ad ? '' : n ? '<button class="sm" data-a="gd-all">⏩ Sortear todo</button>' : '<button class="pri" data-a="gd-ok">🏁 Armar el fixture</button>')}
    <div class="gd-top">${n ? `<div class="c"><div class="gname">Bombo ${n.k + 1} · quedan ${n.left.length}</div>${wheel(n.left)}</div>` : '<div class="card c"><h2>¡Sorteo terminado!</h2></div>'}
      <div class="card c gd-last" id="gd-last">${d.last ? `<div class="rb-crest">${crest(d.last.id, 96)}</div><div class="ribbon" style="background:var(--ac)">${esc(cn(d.last.id))}</div><div style="margin-top:8px">va al <b>${GN(d.last.g)}</b></div>${d.last.skip ? `<div class="mut sm-t">Se salteó ${d.last.skip}: ya tenía un club de su liga o trababa el sorteo.</div>` : ''}` : '<div class="mut">Tocá la ruleta para sacar el primer club.</div>'}</div></div>
    <div class="groupgrid gd-g">${d.groups.map((g, i) => `<div class="card gcard ${d.last && d.last.g === i ? 'hit' : ''}"><div class="gname">${GN(i)}</div>${[0, 1, 2, 3].map(k => g[k] ? `<div class="row" style="flex-wrap:nowrap">${crest(g[k], 24)}<span class="nowrap">${esc(cn(g[k]))}</span></div>` : '<div class="mut sm-t gd-e">—</div>').join('')}</div>`).join('')}</div>`;
  };
  const place = (s, d, id, k) => { const g = groupFor(s, d, id, k), first = d.groups.findIndex(x => x.length === k); d.last = { id, g, skip: first < g ? d.groups.map((x, i) => i).filter(i => i < g && d.groups[i].length === k).map(GN).join(', ') : '' }; d.groups[g].push(id); };
  let spinning = false;
  A['gd-spin'] = () => {
    const { s, c } = cur(), d = c.gd, n = d && nextPot(d); if (!adm(s) || !n || spinning) return; spinning = true; const i = R.int(0, n.left.length - 1), w = $('#wheel'), a = 360 / n.left.length;
    C.Snd.sfx('draw'); w.style.transform = `rotate(${360 * 5 - i * a + (Math.random() - 0.5) * a * 0.6}deg)`;
    setTimeout(() => { spinning = false; place(s, d, n.left[i], n.k); C.save(); if (C.scr === 'intl-t' && C.arg.step === 'draw') { C.Snd.sfx('cheer'); C.go('intl-t', C.arg); } }, 2000);
  };
  A['gd-all'] = () => { if (spinning) return; const { s, c } = cur(), d = c.gd; let n; while ((n = nextPot(d))) place(s, d, R.pick(n.left), n.k); pgo(); };
  A['gd-ok'] = () => { const { s, t, c } = cur(), d = c.gd, man = {}; d.groups.forEach((g, i) => g.forEach(id => { man[id] = i; })); const T = build(s, t, { format: 'copagrupos', teams: d.groups.flat(), groupSize: 4, qualTotal: d.groups.length * 2, draw: 'manual', groupManual: man, double: true, koPair: 'cross' }); T.pots = d.pots; C.save(); C.openT(T); };

  /* ---------- Rivales 1 x 1 (Intán y Dualits) ---------- */
  const rivals = (w, id) => w.rounds.flat().filter(p => p.includes(id)).map(p => { const r = p[0] === id ? p[1] : p[0]; return { r, home: p[0] === id, pot: w.pots.findIndex(x => x.includes(r)) }; }).sort((a, b) => a.pot - b.pot || b.home - a.home);
  let rvT = 0;
  const swissScr = (s, t) => {
    const w = cupOf(s, t).sw, id = w.seq[w.i], ad = adm(s), N = w.seq.length, seen = new Set(w.seq.slice(0, w.i));
    return `${head(s, t, 'Sorteo · ' + CUPS[t].n, !ad ? '' : id ? '<button class="sm" data-a="sw-all">⏩ Sortear todo</button>' : '<button class="pri" data-a="sw-ok">🏁 Armar el fixture</button>')}
    ${id ? `<div class="card c sw-club"><div class="mut">Bombo ${w.pots.findIndex(p => p.includes(id)) + 1} · club ${w.i + 1} de ${N}</div><div class="rb-crest">${crest(id, 92)}</div><div class="ribbon" style="background:var(--ac)">${esc(cn(id))}</div></div>
      <div class="sw-pots">${[0, 1, 2, 3].map(p => `<div class="card gcard"><div class="gname">Bombo ${p + 1}</div>${rivals(w, id).map((x, i) => x.pot !== p ? '' : `<div class="sw-r" data-i="${i}">${crest(x.r, 34)}<span class="nowrap" style="flex:1"><b>${esc(cn(x.r))}</b>${seen.has(x.r) ? '<br><small class="mut">ya sorteado</small>' : ''}</span><span class="pill">${x.home ? '🏠 Local' : '✈️ Visita'}</span></div>`).join('')}</div>`).join('')}</div>
      ${ad ? `<div class="row" style="justify-content:center;margin-top:14px"><button class="pri" style="font-size:17px;padding:12px 28px" data-a="sw-next">${w.i + 1 < N ? 'Siguiente club ▶' : 'Terminar sorteo'}</button></div>` : ''}`
      : `<div class="card c"><h2>¡Sorteo terminado!</h2><p class="mut">Los ${N} clubes ya tienen sus 8 rivales.</p></div>`}
    <div class="sw-seq">${w.seq.map((x, i) => `<span class="${i < w.i ? 'ok' : i === w.i ? 'on' : ''}" title="${esc(cn(x))}">${crest(x, 24)}</span>`).join('')}</div>`;
  };
  function revealRun() { clearInterval(rvT); const L = C.$$('.sw-r').sort((a, b) => a.dataset.i - b.dataset.i); if (!L.length) return; if (slow()) { L.forEach(x => x.classList.add('in')); return; } let i = 0; rvT = setInterval(() => { const x = L[i++]; if (!x || !x.isConnected) { clearInterval(rvT); return; } x.classList.add('in'); }, 450); }
  A['sw-next'] = () => { const L = C.$$('.sw-r:not(.in)'); if (L.length) { clearInterval(rvT); L.forEach(x => x.classList.add('in')); return; } cur().c.sw.i++; pgo(); };
  A['sw-all'] = () => { const w = cur().c.sw; w.i = w.seq.length; pgo(); };
  A['sw-ok'] = () => { const { s, t, c } = cur(), w = c.sw, n = w.seq.length; const T = build(s, t, { format: 'champions', teams: w.seq.slice(), rounds: w.rounds, swissM: 8, swissPots: 0, qual: t === 'dualits' && n >= 32 ? 16 : 8 }); delete T.cfg.rounds; T.pots = w.pots; C.save(); C.openT(T); };

  /* ---------- Recopa y Supercopa ---------- */
  const finalScr = (s, t) => { const [a, b] = finalists(s, t), K = CUPS[t], v = cupOf(s, t).venue, tit = t === 'fuego' ? ['Campeón de Copa Dione', 'Campeón de Copa Fénix'] : ['Campeón de Copa Dione', tour(s, 'dualits').champion === a ? 'Subcampeón de Dualits Cup (el campeón ya está)' : 'Campeón de Dualits Cup'];
    return `${head(s, t, `${K.n} · ${s.year}`)}<div class="it-vs"><div class="card c">${crest(a, 120)}<h2>${esc(cn(a))}</h2><div class="mut">${tit[0]}</div></div><b>VS</b><div class="card c">${crest(b, 120)}<h2>${esc(cn(b))}</h2><div class="mut">${tit[1]}</div></div></div>
    <p class="c">${t === 'fuego' ? `Ida y vuelta: la ida en casa de ${esc(cn(b))} y ${esc(cn(a))} define de local.` : `Partido único en cancha neutral${v ? ': <b>' + esc(v.name) + '</b>' : ''}.`}</p>
    ${adm(s) ? `<div class="row" style="justify-content:center">${t === 'agua' ? `<button data-a="it-venue">🏟️ ${v ? 'Cambiar sede' : 'Elegir sede'}</button>` : ''}<button class="pri" data-a="it-final" ${t === 'agua' && !v ? 'disabled' : ''}>🏁 Armar la final</button></div>` : ''}`; };
  A['it-final'] = () => { const { s, t } = cur(); if (!adm(s)) return; C.openT(build(s, t, { format: 'copa', teams: finalists(s, t), finalLegs: t === 'fuego' ? 2 : 1, finalNeutral: t !== 'fuego', seeded: false })); };

  /* ---------- Sede de la final ---------- */
  C.askVenue = (T, after) => { const s = seas(T ? T.intl.y : C.arg.y), t = T ? T.intl.t : C.arg.t; let q = ''; const ov = C.modal(`<h3>🏟️ Sede de la final · ${CUPS[t].n}${C.xBtn}</h3><input id="vn-q" placeholder="Buscar estadio, ciudad o club…" style="width:100%"><div id="vn-l" class="mk-list" style="max-height:56vh;margin-top:8px"></div>`, 'w'); const { A } = C.local(ov);
    const L = C.allStadiums().sort((a, b) => b.cap - a.cap), d = () => { $('#vn-l', ov).innerHTML = L.filter(x => !q || `${x.name} ${x.loc} ${x.club || ''}`.toLowerCase().includes(q)).slice(0, 120).map(x => `<div class="it" data-a="vn-pick" data-k="${esc(x.key)}">🏟️ <span style="flex:1"><b>${esc(x.name)}</b> <span class="mut sm-t">${esc(x.loc || '')}${x.club ? ' · ' + esc(x.club) : ''}</span></span><span class="pill">👥 ${C.fmt(x.cap)}</span></div>`).join('') || '<div class="mut">Sin resultados.</div>'; }; d();
    $('#vn-q', ov).oninput = e => { q = e.target.value.toLowerCase(); d(); }; $('#vn-q', ov).focus();
    A['vn-pick'] = e => { const x = L.find(y => y.key === e.dataset.k), v = { key: x.key, name: x.name, loc: x.loc, cap: x.cap, quality: x.quality, mystique: x.mystique, env: x.env }; cupOf(s, t).venue = v; if (T) T.venue = v; C.save(); C.close(ov); C.toast('🏟️ La final se juega en ' + x.name); if (after) after(); else C.go(C.scr, C.arg); }; };
  A['it-venue'] = () => C.askVenue(cur().T);
  /** Si falta elegir la sede de una final internacional, la pide y devuelve true */
  C.needVenue = (T, M) => { if (!T.intl || !M.neutral || T.venue) return false; C.toast('Antes de la final, elegí la sede'); C.askVenue(T, () => C.openT(T)); return true; };

  /* ================= Panel de la copa ================= */
  const hub = (s, t, T) => {
    C.tvInit(T); const K = CUPS[t], ad = adm(s), p = C.tvParts(T, !ad), tab = C.tv.hub || 'tab', lg = K.kind === 'groups' ? '🗂️ Grupos y llaves' : K.kind === 'swiss' ? '⭐ Fase de liga y llaves' : '🏆 La final';
    const fin = T.stages[0].type !== 'ko' || T.cfg.finalNeutral, body = {
      tab: () => `${p.stages}<div class="grid it-main"><div class="card ${C.tv.zoom ? 'zoomed' : ''}" style="overflow:auto">${p.center}</div><div>${p.right}</div></div>`,
      fix: () => `${p.stages}<div class="grid it-main"><div class="card">${p.fixtures}</div><div>${p.right}</div></div>`,
      st: () => p.stats + p.xi, cl: () => K.kind === 'final' ? `<div class="it-vs">${T.teams.map(id => `<div class="card c">${crest(id, 110)}<h2>${esc(cn(id))}</h2></div>`).join('<b>VS</b>')}</div>` : spiralHTML(s, t)
    };
    return `<div class="top"><button data-a="intl-season" data-y="${s.id}">← Temporada ${s.year}</button><span class="sp"></span><button class="sm" data-a="tv-img">🖼️ Exportar</button><button class="sm" data-a="tv-xi">🌟 Mejor 11</button><button class="sm" data-a="tv-hist">🕒 Historia</button>${C.web.favBtn}${C.bansBtn}${ad ? '<button class="sm" data-a="tv-hl" title="Resaltar posiciones">🎨</button>' : ''}${ad && !T.done ? '<button class="sm dng" data-a="it-reset">↺ Rehacer sorteo</button>' : ''}</div>
    <div class="intl-hd" style="background:linear-gradient(120deg,${K.c1},${K.c2}${K.c3 ? ',' + K.c3 : ''});color:${K.dark ? '#06304a' : '#fff'}"><img src="${img(t)}" alt=""><div style="flex:1"><h1 style="margin:0">${K.n}</h1><div>Temporada ${s.year} · ${T.teams.length} clubes${T.done ? ' · 🏆 ' + esc(cn(T.champion)) : ''}</div></div>${fin ? `<div class="r">🏟️ Sede de la final<br><b>${T.venue ? esc(T.venue.name) : 'Sin elegir'}</b>${ad && !T.done ? ' <button class="sm" data-a="it-venue">Elegir</button>' : ''}</div>` : ''}</div>
    <div class="tabs" style="margin-top:12px">${[['tab', lg], ['fix', '📅 Fixture'], ['st', '📊 Estadísticas'], ['cl', '🛡️ Clasificados']].map(x => `<button class="${tab === x[0] ? 'on' : ''}" data-a="it-tab" data-v="${x[0]}">${x[1]}</button>`).join('')}</div>${body[tab]()}`;
  };
  A['it-tab'] = el => { C.tv.hub = el.dataset.v; C.go('intl-t', C.arg); };
  A['it-reset'] = () => { const { s, t, c, T } = cur(); if (!adm(s) || !T || T.done) return; C.confirm(`¿Rehacer el sorteo de ${CUPS[t].n}? Se borran sus ${T.played} partidos jugados y las estadísticas de esta copa.`, () => { Tn.purgeHistory(T); C.unlogTourn(T.id); C.db.tourns = C.db.tourns.filter(x => x !== T); delete c.tid; C.save(); step(CUPS[t].kind === 'final' ? '' : 'pots'); }, 'Rehacer'); };

  /* ================= Exportar, importar y actualizar stats ================= */
  const snap = c => ({ id: c.id, name: c.name, nick: c.nick, abbr: c.abbr, crest: c.crest, colors: c.colors, kit: c.kit, catId: c.catId, tagId: c.tagId, stadium: c.stadium, members: c.members, coach: c.coach, formation: c.formation, attitude: c.attitude, captain: c.captain, starters: c.starters, rivals: [], trophies: [], players: c.players.map(p => ({ id: p.id, name: p.name, age: p.age, nat: p.nat, pos: p.pos, ovr: p.ovr, num: p.num })) });
  A['intl-exp'] = el => {
    const s = seas(el.dataset.y); if (!s.xid) { s.xid = C.uid(); C.save(); } const Ts = Object.keys(CUPS).map(t => tour(s, t)).filter(Boolean), ids = new Set(Object.keys(s.q).concat(...Ts.map(T => T.teams))), clubs = [...ids].map(C.club).filter(Boolean).map(snap), ks = new Set(clubs.map(c => c.catId).concat(...s.links.map(l => l.cats)));
    const { year, q, du, links, cups, xid } = s; C.download(`internacional-${year}.json`, { type: 'cls-intl', xid, season: { year, q, du, links, cups }, cats: cats(s).filter(c => ks.has(c.id)), clubs, tourns: Ts }); C.toast(`Temporada ${year} exportada`);
  };
  A['intl-imp'] = () => C.pickFile('.json', txt => {
    let d; try { d = JSON.parse(txt); if (d.type !== 'cls-intl' || !d.season || !Array.isArray(d.tourns) || !Array.isArray(d.clubs)) throw 0; } catch (e) { C.toast('Archivo de temporada inválido'); return; }
    C.intlImport(d); C.toast(`Temporada ${d.season.year} importada`); C.go('intl');
  }, true);
  C.intlImport = d => { const old = seasons().find(s => s.ro && s.xid === d.xid), id = old ? old.id : 'i' + C.uid(); d.tourns.forEach(T => { T.intl = { y: id, t: T.intl.t }; });
    const s = Object.assign({ id, ro: true, xid: d.xid, ext: { cats: d.cats || [], clubs: Object.fromEntries(d.clubs.map(c => [c.id, c])) }, tourns: d.tourns }, d.season); C.db.intl.seasons = seasons().filter(x => x !== old).concat(s); C.save(); return s; };
  const norm = x => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim(), KS = ['pj', 'g', 'a', 'cs', 'pa', 'mvp', 'def'];
  /** Estadísticas y títulos de una temporada importada que corresponden a mis clubes de esa liga */
  C.intlMatch = (s, e) => clubsIn(s, e).map(x => {
    const same = C.db.clubs.filter(c => norm(c.name) === norm(x.name)), cat = norm((s.ext.cats.find(k => k.id === x.catId) || {}).name), c = C.db.clubs.find(k => k.id === x.id) || same.find(k => norm((C.cat(k.catId) || {}).name) === cat) || same[0];
    const of = p => c.players.find(y => y.id === p.id) || c.players.find(y => norm(y.name) === norm(p.name)), hit = c ? x.players.filter(of).length : 0, Ts = s.tourns.filter(T => !C.db.tourns.some(y => y.id === T.id));
    return { x, c, of, pct: Math.round(hit / Math.max(1, x.players.length) * 100), Ts, titles: Ts.filter(T => T.done && T.champion === x.id) };
  });
  C.intlApply = (s, m, titles) => { const log = C.db.intlStats = C.db.intlStats || {}, key = s.xid + '|' + m.c.id, L = log[key] = log[key] || { p: {}, t: {} }; let n = 0, k2 = 0;
    const tot = {}; m.Ts.forEach(T => Object.entries(T.stats).forEach(([pid, v]) => { if (v.c !== m.x.id) return; const o = tot[pid] = tot[pid] || { id: pid, name: v.n, pj: 0, g: 0, a: 0, cs: 0, pa: 0, mvp: 0, def: 0 }; KS.forEach(k => { o[k] += v[k] || 0; }); }));
    Object.values(tot).forEach(o => { const p = m.of(o); if (!p) return; const was = L.p[p.id] || {}; let ch = false; p.adj = p.adj || {}; KS.forEach(k => { const d = o[k] - (was[k] || 0); if (d) { ch = true; p.adj[k] = Math.round(((+p.adj[k] || 0) + d) * 10) / 10; } }); L.p[p.id] = Object.fromEntries(KS.map(k => [k, o[k]])); if (ch) n++; });
    if (titles) m.titles.forEach(T => { if (L.t[T.id]) return; L.t[T.id] = 1; Tn.addTitle(m.c, T); k2++; }); return [n, k2]; };
  A['intl-stats'] = el => {
    const s = seas(el.dataset.y), L = leagues(s); let e = L[0]; const ov = C.modal('', 'w'); const { A, I } = C.local(ov); if (!e) { C.close(ov); return; }
    const d = () => { const X = C.intlMatch(s, e); $('.md', ov).innerHTML = `<h3>📈 Actualizar stats · Temporada ${s.year}${C.xBtn}</h3><p class="mut sm-t">Elegí la liga de la que querés extraer las estadísticas. Se suman a las de tus jugadores cuando el plantel coincide (al menos 60% de los nombres). Si volvés a importar la temporada más avanzada, solo se suma lo nuevo.</p>
      <select data-c="is-l" style="width:100%">${L.map(x => `<option value="${x.id}" ${x === e ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
      <div style="max-height:46vh;overflow:auto;margin-top:8px">${X.map(m => { const ok = m.c && m.pct >= 60; return `<label class="row" style="margin:4px 0;color:var(--tx)"><input type="checkbox" class="is-ck" value="${m.x.id}" ${ok ? 'checked' : 'disabled'}>${C.crest(m.x, 24)}<b style="flex:1">${esc(m.x.name)}</b>${m.titles.length ? `<span class="pill">🏆 ${m.titles.map(T => esc(T.name)).join(', ')}</span>` : ''}<span class="pill" style="color:${ok ? 'var(--ok)' : 'var(--bad)'}">${m.c ? `Plantel ${m.pct}%` : 'No tenés este club'}</span></label>`; }).join('')}</div>
      <label class="row" style="color:var(--tx)"><input type="checkbox" id="is-t" checked> Sumar también los títulos al palmarés</label><div class="row" style="margin-top:8px"><span class="sp"></span><button class="pri" data-a="is-go">Actualizar stats de jugadores</button></div>`; }; d();
    I['is-l'] = x => { e = L.find(y => y.id === x.value); d(); };
    A['is-go'] = () => { const on = new Set([...ov.querySelectorAll('.is-ck:checked')].map(x => x.value)), tt = $('#is-t', ov).checked; let n = 0, k = 0; C.intlMatch(s, e).filter(m => on.has(m.x.id)).forEach(m => { const r = C.intlApply(s, m, tt); n += r[0]; k += r[1]; }); C.save(); C.toast(n || k ? `${n} jugadores actualizados${k ? ` · ${k} título(s)` : ''}` : 'No hay estadísticas nuevas para sumar', 4500); };
  };
})(globalThis.CLS);

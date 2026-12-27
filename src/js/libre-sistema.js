/* UI 1.5 (lote 3): sistema de torneos — mercado, retiros, calendario, noticias, promociones, títulos, resaltado, tabla como imagen */
(function (C) {
  'use strict';
  const A = C.A, I = C.I, S = C.S, esc = C.esc, $ = C.$, Tn = C.Tourn, cn = C.clubName;
  const crest = (id, s) => C.crest(C.club(id), s || 22);
  const SYS = () => C.arg.sys;
  const news = Tn.news, ensureSq = Tn.sqOf, clubIds = Tn.clubIds;

  /* ---------- Cruces entre divisiones: solo si la copa recibe dos clasificaciones ---------- */
  C.copaCross = o => { const m = /^lc:([^:]+):([^:]+)$/.exec(o || ''); if (!m) return false; const s = C.db.systems.find(x => x.id === m[1]); return !!s && s.links.filter(l => l.type === 'clas' && l.to === m[2]).length === 2; };

  /* ---------- Creación del sistema: opciones nuevas ---------- */
  I.sx = el => { const s = SYS(), k = el.dataset.k; s[k] = el.checked; if (el.checked && ['autoSpon', 'autoFree', 'autoAcad'].includes(k) && !s.eco) { s.eco = true; C.save(); C.toast('Se activó el sistema de economía: esta opción lo necesita', 4000); C.reEd(); return; } C.save(); };
  I['cx-tags'] = el => { SYS().comps.find(c => c.id === el.dataset.id).tags = el.value; C.save(); };
  I['cx-trophy'] = el => { const c = SYS().comps.find(c => c.id === el.dataset.id); c.trophy = el.value; c.trophyImg = null; C.save(); };
  I['cx-mq'] = el => { SYS().comps.find(c => c.id === el.dataset.id).manualQual = el.checked; C.save(); };
  A['cx-logo'] = el => C.pickFile('image/*', f => C.readImg(f, 96, d => { SYS().comps.find(c => c.id === el.dataset.id).logo = d; C.save(); C.reEd(); }));
  A['cx-nologo'] = el => { SYS().comps.find(c => c.id === el.dataset.id).logo = null; C.save(); C.reEd(); };
  A['cx-trimg'] = el => C.pickFile('image/*', f => C.readImg(f, 64, d => { SYS().comps.find(c => c.id === el.dataset.id).trophyImg = d; C.save(); C.reEd(); }));
  const trI = c => c.trophyImg ? `<img src="${c.trophyImg}" width="22" height="22" alt="" style="vertical-align:middle">` : (c.trophy || '🏆');

  /* ---------- Planteles propios del sistema ---------- */


  /* ---------- Retiros ---------- */
  A['lv-ret'] = () => {
    const s = SYS(); const ids = clubIds(s); let div = (Tn.divs(s)[0] || {}).id; const seen = id => Tn.inDiv(s, div, id);
    const ov = C.modal('', 'w', () => { if (C.scr === 'lview') C.go('lview', C.arg); }); const { A, I } = C.local(ov); const d = () => { const all = Tn.retireList(s), L = all.filter(x => seen(x.id));
      $('.md', ov).innerHTML = `<h3>👴 Retiros — ${Tn.sysLab(s).toLowerCase()}${C.xBtn}</h3><p class="mut sm-t">Jugadores veteranos de baja media que quieren retirarse. Elegí a quién reemplazar por un juvenil.</p>${C.divBar(s, div, 'rt-div', t => all.filter(x => t.includes(x.id)).length)}
      <div class="row" style="gap:6px"><button class="sm pri" data-a="rt-all" ${L.length ? '' : 'disabled'}>Reemplazar a ${div === '*' ? 'todos' : 'los de esta división'} (${L.length})</button><button class="sm" data-a="rt-none">Terminar: los demás siguen jugando</button></div>
      ${s.eco ? `<div class="card" style="margin-top:8px"><div class="b sm-t">🧒 Clubes que buscan juveniles en su cantera (si no, se genera uno)</div><div style="max-height:18vh;overflow:auto">${ids.filter(seen).map(id => { const a = C.club(id).acad; return `<label class="row" style="color:var(--tx);margin:2px 0"><input type="checkbox" data-c="rt-ac" data-id="${id}" ${(s.useAcad || {})[id] === false ? '' : 'checked'}> ${esc(cn(id))} <span class="mut sm-t">${a ? a.youth.length + ' juveniles' : 'sin cantera'}</span></label>`; }).join('')}</div></div>` : ''}<div style="max-height:56vh;overflow:auto;margin-top:8px">${L.map(x => `<div class="row" style="gap:8px;margin:3px 0">${crest(x.id, 20)}<span class="nowrap" style="width:150px">${esc(cn(x.id))}</span><b style="flex:1">${C.flagH(x.p.nat)} ${C.plBtn(x.p.name, x.p.id, x.id)}</b><span class="pill">${x.p.pos} · ${x.p.age} años · ${x.p.ovr}</span><button class="sm" data-a="rt-one" data-c="${x.id}" data-p="${x.p.id}">Reemplazar</button></div>`).join('') || '<div class="mut" style="padding:10px 0">Nadie quiere retirarse en esta división.</div>'}</div>`; }; d();
    A['rt-div'] = e => { div = e.dataset.v; d(); };
    I['rt-ac'] = e => { s.useAcad = s.useAcad || {}; s.useAcad[e.dataset.id] = e.checked; C.save(); };
    A['rt-one'] = e => { const p = ensureSq(s, e.dataset.c).players.find(x => x.id === e.dataset.p); if (p) Tn.retire(s, e.dataset.c, p); C.save(); d(); };
    A['rt-all'] = () => { Tn.retireList(s).filter(x => seen(x.id)).forEach(x => Tn.retire(s, x.id, x.p)); if (!Tn.retireList(s).length) s.retDone = s.season; C.save(); d(); };
    A['rt-none'] = () => { s.retDone = s.season; C.save(); C.close(ov); };
  };
  A['lv-sq'] = () => {
    const s = SYS(); const ids = Object.keys(s.sq || {}).filter(id => C.club(id));
    const { A } = C.local(C.modal(`<h3>📥 Importar plantel del campeonato${C.xBtn}</h3><p class="mut sm-t">Copia el plantel que tiene el club dentro de este campeonato a “Clubes y categorías” (reemplaza el plantel guardado).</p>${ids.map(id => `<div class="row" style="gap:8px;margin:4px 0">${crest(id, 22)}<b style="flex:1">${esc(cn(id))}</b><span class="mut sm-t">media ${Math.round(C.avg(s.sq[id].players.map(p => p.ovr)))}</span><button class="sm" data-a="sq-imp" data-id="${id}">Importar</button></div>`).join('') || '<div class="mut">Todavía no hay cambios de plantel en este campeonato.</div>'}`, 'w'));
    A['sq-imp'] = e => C.confirm('¿Reemplazar el plantel guardado de este club por el del campeonato?', () => { const c = C.club(e.dataset.id), o = s.sq[c.id]; c.players = C.deep(o.players); c.starters = o.starters.slice(); c.captain = o.captain; C.save(); C.toast('Plantel importado'); }, 'Importar');
  };

  /* ---------- Promociones a mano ---------- */
  C.enMotor(Tn, 'promWait');
  /** Tarjeta con los cruces de cada promoción según las tablas de este momento */
  const promCard = s => {
    const L = s.links.filter(l => l.type === 'prom'); if (!L.length || s.promo || !Tn.sysStarted(s)) return ''; const end = Tn.sysReady(s), { Z } = Tn.direct(s);
    const on = l => [l.from, l.to].every(id => Tn.sysTourn(s, id)), name = id => (s.comps.find(c => c.id === id) || { name: '?' }).name, side = (id, cls) => `<span class="pc-t ${cls}">${crest(id, 26)}<b>${esc(cn(id))}</b></span>`;
    return `<section class="mvp-x pc"><div class="pc-h"><h4>🔀 Promociones</h4><span class="pill">${s.promPick ? 'Elegida a mano' : end ? 'Definida por las tablas' : 'Si la temporada terminara hoy'}</span><span class="sp"></span>${L.some(on) ? '<button class="sm" data-a="lv-pedit">✏️ Elegir los clubes</button>' : ''}</div>${L.map(l => `<div class="pc-g"><div class="pc-n"><span>${esc(name(l.from))}</span><span>${esc(name(l.to))}</span></div>${(on(l) ? Z.prom(l) : []).map(([a, b]) => `<div class="pc-r">${side(a, 'a')}<i>vs</i>${side(b, '')}</div>`).join('') || `<div class="mut sm-t">${s.links.some(r => r.type === 'redu' && r.dest === 'prom' && r.from === l.from && r.to === l.to) ? 'La juega el ganador del reducido.' : on(l) ? 'Sin cruces esta temporada.' : 'Se define cuando empiecen las dos divisiones.'}</div>`}</div>`).join('')}</section>`;
  };
  /** Los cruces se pueden cambiar hasta que se juega el primer partido por el ascenso */
  const promOpen = s => s.links.some(l => l.type === 'prom') && Tn.sysReady(s) && s.promo && s.promo.every(x => { const t = C.db.tourns.find(y => y.id === x.tid); return !t || !t.played; });
  /** Ventana para elegir qué clubes juegan cada promoción. then: qué hacer después de confirmar */
  const promEdit = (s, then) => {
    const end = Tn.sysReady(s), { Z } = Tn.direct(s), name = id => (s.comps.find(c => c.id === id) || { name: '?' }).name;
    const B = s.links.filter(l => l.type === 'prom').map(l => ({ l, li: s.links.indexOf(l), U: Z.up(l).reverse(), W: Z.low(l) })), fill = () => { const z = Tn.direct(Object.assign({}, s, { promPick: null })).Z; B.forEach(b => { b.P = z.prom(b.l); }); };
    fill(); if (s.promPick) B.forEach(b => { const p = s.promPick[b.li], ok = p && p.filter(([a, c]) => b.U.includes(a) && b.W.includes(c)).map(x => x.slice()); if (p && (ok.length || !p.length)) b.P = ok; });
    const used = () => new Set(B.flatMap(b => b.P.flat())), ov = C.modal('', 'w'); const { A, I } = C.local(ov);
    const sel = (b, bi, i, k) => { const U = used(), v = b.P[i][k]; return `<select data-c="pe" data-b="${bi}" data-i="${i}" data-k="${k}" aria-label="Club de ${esc(name(k ? b.l.to : b.l.from))}, cruce ${i + 1}">${(k ? b.W : b.U).map(id => `<option value="${id}" ${id === v ? 'selected' : ''}>${esc(cn(id))}${U.has(id) && id !== v ? ' (ya juega)' : ''}</option>`).join('')}</select>`; };
    const d = () => { const U = used(); $('.md', ov).innerHTML = `<h3>🔀 Clubes de la promoción${C.xBtn}</h3><p class="mut sm-t">${end ? 'Empezá con los que salen de las tablas. Cambiá los que quieras: no aparecen los que ya ascendieron, descendieron o juegan un reducido.' : 'La temporada sigue en juego: las tablas pueden cambiar. Si un club que elegiste termina ascendiendo o descendiendo directo, te vamos a pedir que revises el cruce.'}</p>
      ${B.map((b, bi) => { const room = b.U.some(x => !U.has(x)) && b.W.some(x => !U.has(x)); return `<div class="mini pre"><div class="pe-h"><b>${esc(name(b.l.from))}</b><span class="mut sm-t">defiende la categoría</span><b>${esc(name(b.l.to))}</b><span class="mut sm-t">quiere ascender</span></div>${b.P.map((p, i) => `<div class="pre-r pe-r">${crest(p[0], 24)}${sel(b, bi, i, 0)}<b>vs</b>${sel(b, bi, i, 1)}${crest(p[1], 24)}<button class="sm" data-a="pe-del" data-b="${bi}" data-i="${i}" aria-label="Quitar el cruce ${i + 1}" title="Quitar cruce">✕</button></div>`).join('') || '<div class="mut sm-t" style="padding:8px 0">Sin cruces: esta temporada no se juega esta promoción.</div>'}<button class="sm" data-a="pe-add" data-b="${bi}" ${room ? '' : 'disabled'}>+ Cruce</button></div>`; }).join('')}
      <div class="row" style="margin-top:12px"><button data-a="pe-tab">↺ Los que dice la tabla</button><span class="sp"></span><button class="pri" data-a="pe-ok" data-guarda>Confirmar clubes</button></div>`; }; d();
    I.pe = e => { const p = B[+e.dataset.b].P[+e.dataset.i], k = +e.dataset.k, v = e.value, was = p[k]; B.forEach(b => b.P.forEach(x => x.forEach((y, j) => { if (y !== v || (x === p && j === k)) return; const L = j ? b.W : b.U, U = used(); x[j] = L.includes(was) ? was : L.find(z => !U.has(z)) || v; }))); p[k] = v; d(); };
    A['pe-del'] = e => { ov._sucio = true; B[+e.dataset.b].P.splice(+e.dataset.i, 1); d(); };
    A['pe-add'] = e => { ov._sucio = true; const b = B[+e.dataset.b], U = used(); b.P.push([b.U.find(x => !U.has(x)), b.W.find(x => !U.has(x))]); d(); };
    A['pe-tab'] = () => { ov._sucio = true; fill(); d(); };
    A['pe-ok'] = () => {
      s.promPick = Object.fromEntries(B.map(b => [b.li, b.P])); if (s.promo) { const old = new Set(s.promo.map(x => x.tid)); C.db.tourns = C.db.tourns.filter(t => !old.has(t.id)); s.promo = Tn.mkPromo(s); }
      C.save(); C.close(ov); C.toast('Clubes de la promoción definidos'); if (then) then(); else C.go('lview', C.arg);
    };
  };
  A['lv-pedit'] = () => promEdit(SYS());
  Tn.promEdit = promEdit;
  /** Reducidos y promociones de la temporada: los que ya se crearon o, si falta, quiénes los van a jugar */
  const defsHTML = s => {
    const name = id => (s.comps.find(c => c.id === id) || { name: '?' }).name, tid = id => C.db.tourns.find(t => t.id === id), go = (t, x) => t && t.done ? '' : `<button class="sm pri" data-a="lv-open" data-id="${x.tid}">Jugar</button>`, end = Tn.sysReady(s); if (!Tn.sysStarted(s)) return '';
    const club = (id, t) => `<span class="pc-t ${t && t.done ? (t.champion === id ? 'w' : 'o') : ''}">${crest(id, 24)}<b>${esc(cn(id))}</b></span>`;
    const R = s.promo ? s.promo.filter(x => x.li != null).map(x => { const l = s.links[x.li] || {}, t = tid(x.tid); return t ? { l, t, x, teams: t.teams, rv: x.rv } : null; }).filter(Boolean) : Tn.direct(s).D.filter(x => x.l.type === 'redu' && x.r).map(x => ({ l: x.l, teams: x.r.teams, rv: x.r.rv }));
    const redu = R.map(({ l, t, x, teams, rv }) => `<div class="df"><div class="df-h"><b>Por ${l.dest === 'prom' ? 'la promoción' : 'el ascenso'} a ${esc(name(l.from))}</b><span class="mut sm-t">${l.fmt === 'liga' ? 'Liguilla' : 'Copa'} · ${teams.length} clubes${rv ? ` · el ganador enfrenta a ${esc(cn(rv))}` : ''}</span><span class="sp"></span>${t ? go(t, x) : ''}${t && t.done ? `<button class="sm" data-a="lv-open" data-id="${x.tid}">Ver</button>` : ''}</div><div class="df-t">${teams.map(id => club(id, t)).join('')}</div></div>`).join('');
    const prom = (s.promo || []).filter(x => x.pl != null).map(x => { const t = tid(x.tid); return `<div class="pc-r df-p">${club(x.up, t)}<i>${t && t.done ? `<button class="sm" data-a="lv-open" data-id="${x.tid}">Ver</button>` : go(t, x)}</i>${club(x.lo, t)}</div>`; }).join('');
    return (redu ? `<section class="mvp-x pc"><div class="pc-h"><h4>🎯 Reducidos</h4>${end ? '' : '<span class="pill">Si la temporada terminara hoy</span>'}</div>${redu}</section>` : '') + (prom ? `<section class="mvp-x pc"><div class="pc-h"><h4>🔀 Promociones</h4></div>${prom}</section>` : '') + (pending(s).length ? '<button class="sm" data-a="lv-prom-quick" style="margin-top:10px">⚡ Simular todos rápido</button>' : '');
  };
  /** Panel de ascensos y descensos: está desde el comienzo de la temporada y suma a cada club apenas queda confirmado */
  const movesPanel = C.movesPanel = (s, conJugar) => {
    const L = s.links.filter(l => l.type !== 'clas'); if (!L.length) return ''; const K = id => s.comps.find(c => c.id === id) || { name: '?' }, F = Tn.fate(s), M = Tn.seasonMoves(s), hoy = Tn.sysStarted(s) && !Tn.sysReady(s) ? Tn.direct(s).D.filter(x => x.r && (x.l.type === 'asc' || x.l.type === 'desc')) : [], jugar = conJugar && Tn.sysReady(s) && Tn.sysStarted(s) && !s.promo && s.manualProm !== false && L.some(l => l.type === 'prom' || l.type === 'redu'), pairs = [...new Set(L.map(l => l.from + '|' + l.to))], end = Tn.sysReady(s), total = F.reduce((t, f) => t + f.total, 0) + L.filter(l => l.type === 'redu' && l.dest !== 'prom').length;
    const col = (a, b, up) => {
      const [from, to] = up ? [b, a] : [a, b], ids = M.filter(m => m.t === (up ? 'up' : 'down') && m.from === from && m.to === to).map(m => m.id), mine = l => l.from === a && l.to === b, n = F.filter(f => f.low === up && mine(f.l)).reduce((t, f) => t + f.total, 0), re = L.filter(l => mine(l) && l.type === 'redu' && l.dest !== 'prom').length, pr = L.some(l => mine(l) && (l.type === 'prom' || l.dest === 'prom')), tot = n + (up ? re : 0); if (!tot && !ids.length && !pr) return '';
      const T = Tn.sysTourn(s, from), rk = T ? Tn.refRank(T, '') : [], P = T && T.played ? [...new Set(hoy.filter(x => mine(x.l) && x.l.type === (up ? 'asc' : 'desc')).flatMap(x => x.r))].filter(id => !ids.includes(id)) : [], li = (id, c) => `<li class="${c}">${crest(id, 28)}<b>${esc(cn(id))}</b>${rk.includes(id) ? `<small>${rk.indexOf(id) + 1}.º</small>` : ''}</li>`;
      return `<div class="mvc ${up ? 'up' : 'dwn'}"><div class="mvc-h">${C.mvIc(up)}<span>${up ? 'Ascienden' : 'Descienden'} a <b>${esc(K(to).name)}</b></span><em>${ids.length}${tot ? ' de ' + Math.max(tot, ids.length) : ''}</em></div>${ids.length ? `<ul>${P.length ? '<li class="mvc-t">Confirmados</li>' : ''}${ids.map(id => li(id, '')).join('')}</ul>` : ''}${P.length ? `<ul><li class="mvc-t">Si la temporada terminara hoy</li>${P.map(id => li(id, 'hoy')).join('')}</ul>` : ids.length ? '' : `<p>${!T ? 'La temporada todavía no empezó.' : up ? 'Todavía no hay ascensos confirmados.' : 'Todavía no hay descensos confirmados.'}</p>`}${up && re && !end ? `<small class="mvc-n">${n ? 'Uno más' : 'El lugar'} sale del reducido${pr ? ' y puede sumarse el de la promoción' : ''}.</small>` : pr && !end ? '<small class="mvc-n">Puede sumarse el resultado de la promoción.</small>' : ''}</div>`;
    };
    return `<details class="card cmp mvp" ${C.fold(s, 'mv')}><summary><span class="mvp-i">${C.mvIc(true)}${C.mvIc(false)}</span><span class="cmp-n"><b>Ascensos y descensos</b><small>${M.length ? `${M.length} ${M.length === 1 ? 'confirmado' : 'confirmados'}${total ? ' de ' + Math.max(total, M.length) : ''}` : hoy.length ? 'En juego: así quedarían hoy' : 'Todavía no hay clasificados confirmados'}</small></span><button class="sm" data-a="mv-img" ${M.length || s.history.some(h => (h.moves || []).length) ? '' : 'disabled title="Cuando haya movimientos confirmados vas a poder exportarlos"'}>🖼️ Exportar</button>${C.CHEV}</summary>
      <div class="cmp-b">${pairs.map(p => { const [a, b] = p.split('|'); return `<div class="mvp-g">${col(a, b, true)}${col(a, b, false)}</div>`; }).join('')}${jugar ? '<button class="pri" data-a="lv-prom" style="margin-top:12px">🔀 Jugar los cruces por el ascenso</button>' : ''}${defsHTML(s)}${promCard(s)}</div></details>`;
  };
  A['mv-img'] = () => C.exportMoves(SYS(), C.arg.past);
  const pending = Tn.promoPending = sys => (sys.promo || []).map(x => C.db.tourns.find(t => t.id === x.tid)).filter(t => t && !t.done);

  /* ---------- Títulos del sistema ---------- */
  /** Campeones cargados a mano en la historia de una competición del sistema. Los que se cargaron desde otro sistema con un torneo del mismo nombre no cuentan */
  const manual = (s, c) => {
    const keys = new Set([c.name.toLowerCase().trim()].concat(C.db.tourns.filter(T => T.sys === s.id && T.comp === c.id).map(T => T.key)));
    return [...keys].flatMap(k => (C.db.hist[k] || { champs: [] }).champs).filter(x => String(x.champ || '').trim() && (x.man || (!x.cid && !x.auto)) && (!x.sys || x.sys === s.id)
      && (x.man || !s.history.some(h => (h.res[c.id] || {}).champ === x.champ && String(h.year || h.season) === String(x.season)))); // sin marca: puede ser de una versión vieja que no guardaba el club
  };
  /** Títulos que repartió una competición en una temporada cerrada: [{ key, lab, id: club que registró el juego, ed: ¿corregido a mano?, now: club que cuenta }].
      Con Apertura y Clausura cuenta cada título que tenga marcada su casilla; si el torneo ya no está guardado, solo queda su campeón */
  const wonIn = (s, h, c) => { const r = h.res[c.id]; if (!r) return []; const T = C.db.tourns.find(t => t.id === r.tid), E = s.titleEd || {};
    return (T && T.honors ? T.honors.filter(x => c.cfg[x.flag] !== false).map(x => [x.c, ' · ' + x.label]) : [[r.cid || (C.db.clubs.find(x => x.name === r.champ) || {}).id, '']]).map(([id, k]) => { const key = `${h.season}|${c.id}|${k}`, ed = key in E; return { key, lab: (h.year || h.season) + k, id, ed, off: ed && !E[key], now: ed ? (C.club(E[key]) ? E[key] : null) : id }; }); };
  /** Copas internacionales a las que se les pueden cargar títulos en un sistema: las del simulador y las que creó el usuario. s.intT = { cups: [las creadas], won: { copa: { club: { n: títulos, y: 'años' } } } } */
  Tn.intlCups = s => C.INTL_CUPS.concat((s.intT || {}).cups || []);
  const wonOf = (s, id) => Object.entries(((s.intT || {}).won || {})[id] || {}).filter(([cid]) => C.club(cid)), yrs = y => String(y || '').split(/[,;]/).map(v => v.trim()).filter(Boolean);
  /** Lo que se puede contar en el contador: las competiciones del sistema y las copas internacionales con títulos cargados */
  Tn.titleComps = s => s.comps.concat(Tn.intlCups(s).filter(c => wonOf(s, c.id).length));
  /** Títulos de cada club en los torneos que cuentan: [{ id, nom, tot, by: { torneo: n }, won: [{ lab, c }] }]. nom = campeón cargado a mano que no es un club del juego */
  Tn.titleCount = s => { const R = {}, off = s.titleOff || {}, seen = new Set(), add = (id, lab, c, nom) => { const x = R[id] = R[id] || Object.assign({ id, tot: 0, by: {}, won: [] }, nom ? { nom } : {}); x.tot++; x.by[c.id] = (x.by[c.id] || 0) + 1; x.won.push({ lab, c }); };
    s.history.forEach(h => s.comps.forEach(c => { if (!off[c.id]) wonIn(s, h, c).forEach(g => { if (g.now) add(g.now, g.lab, c); }); }));
    s.comps.forEach(c => manual(s, c).forEach(x => { if (seen.has(x)) return; seen.add(x); if (off[c.id]) return; const k = C.club(x.cid) || C.clubByName(x.champ, Tn.clubIds(s)); add(k ? k.id : '~' + C.norm(x.champ), String(x.season || ''), c, k ? null : x.champ.trim()); }));
    Tn.intlCups(s).forEach(c => { if (!off[c.id]) wonOf(s, c.id).forEach(([id, w]) => { const Y = yrs(w.y); for (let i = 0; i < Math.max(w.n, Y.length); i++) add(id, Y[i] || '', c); }); });
    const n = w => { const v = C.seasonN(w.lab); return v == null ? Infinity : v; }; return Object.values(R).map(r => { r.won.sort((a, b) => n(a) === n(b) ? 0 : n(a) - n(b)); return r; }).sort((a, b) => b.tot - a.tot); };
  A['tt-img'] = () => C.exportCount(SYS(), 'tot');
  A['lv-ttl'] = () => {
    const s = SYS(); s.titleOff = s.titleOff || {}; const ov = C.modal('', 'w'); const { A, I } = C.local(ov); const d = () => {
      const rows = Tn.titleCount(s).map(r => [r, r.won.map(w => ({ t: [w.lab, w.c.name].filter(Boolean).join(' · '), ic: C.trophyIcon({ img: w.c.trophyImg, emoji: w.c.trophy }, 20) }))]);
      $('.md', ov).innerHTML = `<h3>🏆 Contador de títulos${C.xBtn}</h3><div class="cnt-b"><b>Torneos que cuentan</b><span class="sp"></span><button data-a="tt-img" ${rows.length ? '' : 'disabled'}>🖼️ Exportar</button><button data-a="ix-open">🌍 Agregar títulos internacionales</button></div>${Tn.titleComps(s).map(c => `<label class="row" style="color:var(--tx);margin:3px 0"><input type="checkbox" data-c="tt-on" data-id="${c.id}" ${s.titleOff[c.id] ? '' : 'checked'}> ${esc(c.name)}<span class="sp"></span>${s.comps.includes(c) ? `<button class="sm" data-a="tl-open" data-id="${c.id}">✏️ Editar títulos</button>` : ''}</label>`).join('')}
      <table class="tbl" style="margin-top:8px"><tr><th class="l">Club</th><th class="r">Títulos</th></tr>${rows.map(([r, ys]) => `<tr><td class="l">${r.nom ? '' : crest(r.id, 22)} <b>${esc(r.nom || cn(r.id))}</b></td><td class="r"><span class="trophies" tabindex="0">${ys.slice(-12).map(y => y.ic).join('')} <b>${ys.length}</b><span class="tip">${ys.map(y => esc(y.t)).join('<br>')}</span></span></td></tr>`).join('') || '<tr><td class="mut" colspan="2">Todavía no hay títulos: cerrá una temporada, cargá campeones a mano en la historia de un torneo o añadé títulos internacionales.</td></tr>'}</table>`; }; d();
    I['tt-on'] = e => { if (e.checked) delete s.titleOff[e.dataset.id]; else s.titleOff[e.dataset.id] = true; C.save(); d(); };
    A['ix-open'] = () => intlTitles(s, d); A['tl-open'] = (el, e) => { if (e) e.preventDefault(); localTitles(s, s.comps.find(c => c.id === el.dataset.id), d); };
  };
  /** Títulos de una competición del sistema: corregir los que registró el juego (s.titleEd guarda la corrección y no toca el torneo) y cargar, editar o quitar los que se agregaron a mano */
  const localTitles = (s, c, done) => {
    const ov = C.modal('', 'w', done), own = [...Tn.clubIds(s)], key = c.name.toLowerCase().trim(); const { A, I } = C.local(ov);
    const d = () => {
      const G = s.history.flatMap(h => wonIn(s, h, c)).reverse(), M = manual(s, c);
      const row = (se, champ, id, act, x) => `<tr><td>${x}</td><td class="l"><span class="hc-cr">${id ? crest(id, 22) : ''}</span>${C.clubInput(champ, act)}</td>`;
      $('.md', ov).innerHTML = `<h3><button class="sm" data-a="close">← Contador</button> 🏆 Títulos de ${esc(c.name)}${C.xBtn}</h3>
        <h4>Temporadas jugadas</h4>${G.length ? `<table class="tbl"><tr><th>Temporada</th><th class="l">Campeón</th><th></th></tr>${G.map(g => { const v = g.off ? '' : g.now ? cn(g.now) : ''; return row(g.lab, v, g.now, `data-c="tl-g" data-k="${esc(g.key)}" aria-label="Campeón de ${esc(g.lab)}"`, esc(g.lab)) + `<td class="r nowrap">${g.ed ? `<button class="sm" data-a="tl-undo" data-k="${esc(g.key)}" title="Volver al campeón que registró el juego">↩ Original: ${esc(g.id ? cn(g.id) : '—')}</button>` : `<button class="sm dng" data-a="tl-no" data-k="${esc(g.key)}" title="Este título no cuenta para nadie" aria-label="Quitar el título de ${esc(g.lab)}">✕</button>`}</td></tr>`; }).join('')}</table>` : '<p class="mut sm-t">Todavía no cerraste ninguna temporada.</p>'}
        <h4 style="margin-top:14px">Títulos cargados a mano</h4>${M.length ? `<table class="tbl"><tr><th>Temporada</th><th class="l">Campeón</th><th></th></tr>${M.map((x, i) => row(x.season, x.champ, (C.club(x.cid) || C.clubByName(x.champ, own) || {}).id, `data-c="tl-m" data-i="${i}" aria-label="Campeón"`, `<input value="${esc(x.season || '')}" data-c="tl-y" data-i="${i}" aria-label="Temporada" style="width:100px">`) + `<td class="r"><button class="sm dng" data-a="tl-del" data-i="${i}" aria-label="Quitar">✕</button></td></tr>`).join('')}</table>` : '<p class="mut sm-t">Acá podés agregar los campeones de años que no simulaste.</p>'}
        <div class="row" style="margin-top:8px"><button class="sm pri" data-a="tl-add">+ Agregar títulos</button></div><p class="mut sm-t">Los cambios se ven en el contador de títulos. El torneo jugado queda como está.</p>`;
      ov._M = M;
    }; d(); C.clubAuto(ov, own); const E = () => s.titleEd = s.titleEd || {}, find = e => { const p = C.club(e.dataset.cid); return p && p.name === e.value ? p : C.clubByName(e.value, own); };
    I['tl-g'] = e => { const k = find(e); if (!k) { if (e.value.trim()) C.toast('Elegí un club de la lista'); d(); return; } E()[e.dataset.k] = k.id; C.save(); d(); };
    A['tl-no'] = e => { E()[e.dataset.k] = ''; C.save(); d(); }; A['tl-undo'] = e => { delete E()[e.dataset.k]; C.save(); d(); };
    const mark = x => { if (!x.man && !x.auto) x.man = 1; return x; };
    I['tl-m'] = e => { const x = mark(ov._M[+e.dataset.i]), k = find(e); if (!e.value.trim()) { d(); return; } x.champ = k ? k.name : e.value.trim(); if (k) x.cid = k.id; else delete x.cid; C.save(); d(); }; I['tl-y'] = e => { mark(ov._M[+e.dataset.i]).season = e.value.trim(); C.save(); };
    A['tl-del'] = e => { const x = ov._M[+e.dataset.i]; Object.values(C.db.hist).forEach(h => { h.champs = h.champs.filter(y => y !== x); }); C.save(); d(); };
    A['tl-add'] = () => C.pickClubs({ title: 'Campeones de ' + c.name, multi: true, open: true, onDone: ids => { const H = C.db.hist[key] = C.db.hist[key] || { champs: [], mvps: [] }; ids.forEach(id => H.champs.push({ season: '', champ: cn(id), runner: '', third: '', man: 1, sys: s.id, cid: id })); C.save(); d(); } });
  };
  /** Títulos internacionales de los clubes: elegir la copa (o crear una) y cargar quién la ganó, cuántas veces y en qué años */
  const intlTitles = (s, done) => {
    const ov = C.modal('', 'w', done), D = () => { const q = s.intT = s.intT || {}; q.cups = q.cups || []; q.won = q.won || {}; return q; }, cup = () => Tn.intlCups(s).find(c => c.id === cur), ic = (c, z) => C.trophyIcon({ img: c.trophyImg, emoji: c.trophy }, z); const { A, I } = C.local(ov); let cur = null, form = null;
    const list = () => `<h3>🌍 Títulos internacionales${C.xBtn}</h3><p class="mut sm-t">Elegí una copa para cargar qué clubes la ganaron. Se suman al contador de títulos de ${esc(s.name)}.</p>
      <div class="ix-g">${Tn.intlCups(s).map(c => { const n = wonOf(s, c.id).reduce((t, [, w]) => t + w.n, 0); return `<button class="ix-c" data-a="ix-cup" data-id="${esc(c.id)}">${ic(c, 60)}<b>${esc(c.name)}</b><small>${n ? `${n} título${n === 1 ? '' : 's'}` : 'Sin títulos'}</small></button>`; }).join('')}<button class="ix-c new" data-a="ix-new"><span class="ix-p" aria-hidden="true">+</span><b>Crear torneo internacional</b></button></div>`;
    const one = c => { const W = wonOf(s, c.id).sort((a, b) => b[1].n - a[1].n || cn(a[0]).localeCompare(cn(b[0]))); return `<h3><button class="sm" data-a="ix-back">← Copas</button> ${ic(c, 34)} ${esc(c.name)}${C.xBtn}</h3>
      <div class="cnt-b"><button class="pri" data-a="ix-add">+ Agregar club</button><span class="sp"></span>${C.INTL_CUPS.includes(c) ? '' : '<button class="sm" data-a="ix-edit">✏️ Editar torneo</button>'}</div>
      ${W.length ? `<table class="tbl ix-t"><tr><th class="l">Club</th><th>Títulos</th><th class="l">Años <span class="mut">(opcional)</span></th><th></th></tr>${W.map(([id, w]) => `<tr><td class="l">${crest(id, 24)} <b>${esc(cn(id))}</b></td><td><input class="cnt-in" type="number" min="1" max="999" inputmode="numeric" value="${w.n}" data-c="ix-n" data-id="${id}" aria-label="Títulos de ${esc(cn(id))}"></td><td><input value="${esc(w.y)}" placeholder="2026, 2035, 2036" data-c="ix-y" data-id="${id}" aria-label="Años en que ganó ${esc(cn(id))}" style="width:100%"></td><td><button class="sm dng" data-a="ix-del" data-id="${id}" aria-label="Quitar a ${esc(cn(id))}">✕</button></td></tr>`).join('')}</table><p class="mut sm-t" style="margin:8px 0 0">Separa los años con comas.</p>` : '<p class="mut">Todavía no cargaste ningún campeón de esta copa.</p>'}`; };
    const edit = f => `<h3><button class="sm" data-a="ix-back">← Volver</button> ${f.id ? 'Editar torneo internacional' : 'Crear torneo internacional'}${C.xBtn}</h3><label for="ix-name">Nombre</label><input id="ix-name" value="${esc(f.name)}" maxlength="60" style="width:100%"><label>Trofeo</label>
      <div class="row"><button class="tro-b" data-a="ix-img" title="Cargar la imagen del trofeo">${ic(f, 48)}</button><button class="sm" data-a="ix-img">${f.trophyImg ? 'Cambiar imagen' : 'Cargar imagen'}</button>${f.trophyImg ? '<button class="sm" data-a="ix-noimg">Usar un emoji</button>' : `<select data-c="ix-emo" aria-label="Emoji del trofeo">${C.TROPHIES.map(e => `<option ${e === f.trophy ? 'selected' : ''}>${e}</option>`).join('')}</select>`}</div>
      <div class="row" style="margin-top:14px">${f.id ? '<button class="dng" data-a="ix-rm">🗑️ Eliminar</button>' : ''}<span class="sp"></span><button class="pri" data-a="ix-ok" data-guarda>Listo</button></div>`;
    const d = () => { $('.md', ov).innerHTML = form ? edit(form) : cup() ? one(cup()) : list(); }, keep = () => { form.name = $('#ix-name', ov).value; }; d();
    A['ix-cup'] = e => { cur = e.dataset.id; d(); }; A['ix-back'] = () => { if (form) form = null; else cur = null; d(); };
    A['ix-new'] = () => { ov._sucio = false; form = { name: '', trophy: '🏆', trophyImg: null }; d(); $('#ix-name', ov).focus(); }; A['ix-edit'] = () => { ov._sucio = false; form = Object.assign({}, cup()); d(); };
    A['ix-img'] = () => { const f = form; C.pickFile('image/*', x => C.readImg(x, 128, v => { if (form !== f || !ov.isConnected) return; keep(); f.trophyImg = v; d(); })); }; A['ix-noimg'] = () => { keep(); form.trophyImg = null; d(); }; I['ix-emo'] = e => { keep(); form.trophy = e.value; d(); };
    A['ix-ok'] = () => { keep(); const name = form.name.trim(), q = D(); if (!name) { C.toast('Ponle un nombre al torneo'); $('#ix-name', ov).focus(); return; } if (Tn.intlCups(s).some(c => c.id !== form.id && C.norm(c.name) === C.norm(name))) { C.toast('Ya hay un torneo internacional con ese nombre'); return; }
      const v = { name, trophy: form.trophy, trophyImg: form.trophyImg }; if (form.id) Object.assign(q.cups.find(c => c.id === form.id), v); else q.cups.push(Object.assign({ id: 'i:' + C.uid() }, v)); form = null; C.save(); d(); };
    A['ix-rm'] = () => { const id = form.id; C.confirm(`¿Eliminar “${cup().name}” y los títulos que le cargaste?`, () => { const q = D(); q.cups = q.cups.filter(c => c.id !== id); delete q.won[id]; if (s.titleOff) delete s.titleOff[id]; form = cur = null; C.save(); d(); }, 'Eliminar'); };
    A['ix-add'] = () => C.pickClubs({ title: 'Clubes que ganaron ' + cup().name, multi: true, open: true, exclude: wonOf(s, cur).map(x => x[0]), onDone: ids => { const q = D(), w = q.won[cur] = q.won[cur] || {}; ids.forEach(id => { w[id] = w[id] || { n: 1, y: '' }; }); C.save(); d(); } });
    A['ix-del'] = e => { delete D().won[cur][e.dataset.id]; C.save(); d(); };
    /* nunca hay menos títulos que años escritos */
    const put = (e, f) => { const w = D().won[cur][e.dataset.id], tr = e.closest('tr'); f(w); w.n = Math.max(w.n, yrs(w.y).length); $('[data-c=ix-n]', tr).value = w.n; $('[data-c=ix-y]', tr).value = w.y; C.save(); };
    I['ix-n'] = e => put(e, w => { w.n = C.clamp(Math.round(+e.value) || 1, 1, 999); }); I['ix-y'] = e => put(e, w => { w.y = yrs(e.value).slice(0, 999).join(', '); });
  };

  /* ---------- Calendario ---------- */
  /** Vuelve a apuntar al primer tramo sin jugar (después de mover, agregar o quitar tramos) */
  const calSeek = Tn.calSeek;
  A['lv-cal'] = () => {
    const s = SYS(); s.cal = s.cal || []; s.cal.forEach(e => Tn.calFix(s, e)); const ov = C.modal('', 'xl', () => { if (C.scr === 'lview') C.go('lview', C.arg); }), on = Tn.sysStarted(s), hasProm = s.links.some(l => l.type === 'prom' || l.type === 'redu'); const { A, I } = C.local(ov); if (s.cal.length) calSeek(s);
    const opts = (L, cur) => L.map(([v, t]) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(t)}</option>`).join('');
    const item = (e, i) => {
      const promo = e.cid === '__promo', z = promo ? null : Tn.calSpan(s, e), c = z && z.c, dt = z && !z.p.keys, num = L => L.map(o => [o[0], nm(o[1])]), done = i < (s.calI || 0), now = on && i === (s.calI || 0), nm = t => dt ? t.replace('Fecha ', '') : t, at = (k, v, L, al) => `<select data-c="cal-f" data-i="${i}" data-k="${k}" aria-label="${al}">${opts(L, v)}</select>`;
      const ph = c ? Tn.calPhases(s, c) : [], cnt = z ? z.i1 - z.i0 + 1 : 0;
      const range = !z || z.p.k === 'all' ? `<span class="cv-tot">${promo ? 'Cuando terminen todas las competiciones' : 'De principio a fin'}</span>` : !z.n ? '<span class="cv-tot">Las fechas se conocen cuando estén los participantes</span>'
        : `<span class="cv-rg">${z.n === 1 ? `<span>${esc(z.opts[0][1])}</span>` : `<span class="mut">${dt ? 'fecha' : 'de'}</span>${at('from', z.opts[z.i0][0], num(z.opts), dt ? 'Desde la fecha' : 'Desde')}<span class="mut">a</span>${at('to', z.opts[z.i1][0], num(z.opts.slice(z.i0)), dt ? 'Hasta la fecha' : 'Hasta')}`}</span><i class="cv-bar" style="--a:${(z.i0 / z.n).toFixed(4)};--b:${((z.i1 + 1) / z.n).toFixed(4)}" aria-hidden="true"></i><span class="cv-tot">${z.n === 1 ? '' : cnt === z.n ? `las ${z.n} ${dt ? 'fechas' : 'rondas'}` : `${cnt} de ${z.n} ${dt ? 'fechas' : 'rondas'}`}</span>`;
      return `<li data-k="${i}" class="cv-e ${done ? 'done' : now ? 'now' : ''}"><button class="exp-h" aria-label="Mover el tramo ${i + 1}" title="Arrastrá para ordenar, o usá las flechas">${C.GRIP}</button><span class="cv-n">${done ? '✓' : i + 1}</span><div class="cv-m"><select data-c="cal-f" data-i="${i}" data-k="cid" aria-label="Torneo">${opts(s.comps.map(x => [x.id, x.name]).concat(hasProm || promo ? [['__promo', '🔀 Promociones']] : []), e.cid)}</select>${ph.length > 1 ? at('ph', e.ph, ph.map(p => [p.k, p.name]), 'Fase') : ph[0] ? `<span class="cv-ph">${esc(ph[0].name)}</span>` : ''}</div><div class="cv-r">${range}</div><button class="sm cv-x" data-a="cal-del" data-i="${i}" aria-label="Quitar el tramo ${i + 1}" title="Quitar tramo">✕</button></li>`;
    };
    /* qué parte de cada competición ya tiene lugar en el calendario */
    const cover = c => {
      const G = Tn.calGaps(s, c), E = s.cal.filter(e => e.cid === c.id), all = E.some(e => e.ph === 'all'), half = E.some(e => e.ph === 'top' || e.ph === 'bot'), P = Tn.calPhases(s, c).filter(p => p.k !== 'all' && (p.k === 'both' ? !half : half || !['top', 'bot'].includes(p.k)));
      const miss = !E.length ? 'Sin tramos: se juega al final, a la par de lo que falte' : G.length ? 'Sin lugar: ' + G.map(g => g.idx.length === (g.p.keys ? g.p.keys.length : g.p.n) ? g.p.name : `${P.length > 1 ? g.p.name + ', ' : ''}${g.p.keys ? g.idx.map(i => g.p.keys[i][1].toLowerCase()).join(' y ') : 'fechas ' + Tn.fmtPos(g.idx.map(i => i + 1))}`).join(' · ') + '. Se juega al final' : 'Completa';
      return `<div class="cv-c ${E.length && !G.length ? 'ok' : ''}"><div class="cv-ch"><b>${esc(c.name)}</b><button class="sm" data-a="cal-add" data-cid="${c.id}">+ Tramo</button></div><div class="cv-tk" aria-hidden="true">${P.map(p => { const n = p.keys ? p.keys.length : p.n, g = G.find(x => x.p.k === p.k), off = new Set(!E.length ? Array.from({ length: n }, (_, i) => i) : all || !g ? [] : g.idx); return `<span style="flex:${Math.max(2, n)}" title="${esc(p.name)}">${Array.from({ length: n }, (_, i) => `<i class="${off.has(i) ? '' : 'on'}"></i>`).join('')}</span>`; }).join('')}</div><small>${esc(miss)}</small></div>`;
    };
    const d = () => {
      $('.md', ov).innerHTML = `<h3>📅 Calendario de ${esc(s.name)}${C.xBtn}</h3><p class="mut sm-t" style="margin:0 0 12px;max-width:72ch">Cada tramo es una parte de un torneo. Se juegan de arriba hacia abajo: por ejemplo, liga hasta la fecha 10, los octavos de la copa y liga de la 11 a la 19.</p>
        <div class="cv"><div class="cv-l exp">${s.cal.length ? `<ul class="exp-cols cv-ul">${s.cal.map(item).join('')}</ul>` : '<div class="cv-emp"><b>Todavía no hay tramos</b><span>Sin calendario, los torneos avanzan todos a la par. Agregá el primer tramo desde la lista de competiciones.</span></div>'}
          <div class="row cv-act">${hasProm && !s.cal.some(e => e.cid === '__promo') ? '<button class="sm" data-a="cal-add" data-cid="__promo">+ Promociones</button>' : ''}<span class="sp"></span>${s.cal.length ? '<button class="sm" data-a="cal-clear">Vaciar</button>' : ''}</div></div>
          <aside class="cv-s"><h4>Competiciones</h4>${s.comps.map(cover).join('')}</aside></div>`;
      const ul = $('.cv-ul', ov); if (ul) C.sortable(ul, ord => { s.cal = ord.map(i => s.cal[+i]); calSeek(s); C.save(); const i = document.activeElement && document.activeElement.closest ? [...ul.children].indexOf(document.activeElement.closest('li')) : -1; d(); if (i >= 0) { const h = C.$$('.exp-h', ov)[i]; if (h) h.focus({ preventScroll: true }); } });
    }; d();
    I['cal-f'] = el => {
      const i = +el.dataset.i, e = s.cal[i], k = el.dataset.k, v = el.value;
      if (k === 'cid') { const c = s.comps.find(x => x.id === v), rest = s.cal.filter((_, j) => j < i); s.cal[i] = c ? Tn.calNew(Object.assign({}, s, { cal: rest }), c) : { cid: v }; }
      else if (k === 'ph') Object.assign(e, { ph: v, from: 0, to: 0 });
      else { const z = Tn.calSpan(s, e), L = z.opts.map(o => o[0]), j = L.indexOf(+v); e[k] = (k === 'from' ? j === 0 : j === L.length - 1) ? 0 : +v; if (k === 'from' && j > z.i1) e.to = 0; }
      calSeek(s); C.save(); d(); const f = $(`[data-c="cal-f"][data-i="${i}"][data-k="${k}"]`, ov); if (f) f.focus({ preventScroll: true });
    };
    A['cal-add'] = el => { const c = s.comps.find(x => x.id === el.dataset.cid); s.cal.push(c ? Tn.calNew(s, c) : { cid: '__promo' }); calSeek(s); C.save(); d(); const L = C.$$('.cv-e', ov), li = L[L.length - 1]; li.classList.add('new'); li.scrollIntoView({ block: 'nearest' }); };
    A['cal-del'] = el => { s.cal.splice(+el.dataset.i, 1); calSeek(s); C.save(); d(); };
    A['cal-clear'] = () => C.confirm('¿Quitar todos los tramos del calendario?', () => { s.cal = []; s.calI = 0; s.calMode = false; C.save(); d(); }, 'Vaciar');
  };
  A['lv-calnext'] = () => {
    const s = SYS(), e = (s.cal || [])[s.calI || 0]; if (!e) return; if (e.cid === '__promo') { if (!Tn.sysReady(s)) { C.toast('Las promociones se juegan cuando terminan todas las competiciones'); return; } s.calI = (s.calI || 0) + 1; C.save(); A['lv-prom'](); return; }
    for (let g = 0; g < 5000; g++) { const x = Tn.calState(s, e); if (x.blocked) { C.toast('“' + x.c.name + '” depende de torneos anteriores que todavía no terminaron'); return; } if (!x.nm) break; if (C.blocked(x.T, [x.nm.M])) { C.save(); return; } if (x.T.draw) x.T.draw.done = true; Tn.playInstant(x.T, x.nm.st, x.nm.M); }
    s.calI = (s.calI || 0) + 1; C.save(); C.go('lview', C.arg);
  };

  /* ---------- Vista del sistema ---------- */
  const comps = s => { const par = {}; const f = x => par[x] === x ? x : (par[x] = f(par[x])); s.comps.forEach(c => par[c.id] = c.id); s.links.filter(l => l.type !== 'clas').forEach(l => { if (par[l.from] && par[l.to]) par[f(l.from)] = f(l.to); }); const gr = {}; s.comps.forEach(c => (gr[f(c.id)] = gr[f(c.id)] || []).push(c)); return Object.values(gr); };
  C.tagF = C.tagF || '';
  /** Temporadas del sistema, de la actual hacia atrás */
  A['lv-seasons'] = () => {
    const s = SYS(), cur = C.arg.past || s.season, ov = C.modal(`<h3>🗓️ Temporadas de ${esc(s.name)}${C.xBtn}</h3><div class="sn-l">
      <div class="sn-r ${cur === s.season ? 'on' : ''}"><button data-a="lv-past" data-n=""><b>${esc(Tn.sysLab(s))}</b><span>${Tn.sysStarted(s) ? 'En juego' : 'Sin comenzar'}</span></button><button class="sm" data-a="lv-year">✏️ Cambiar el año</button></div>
      ${s.history.slice().reverse().map(h => `<div class="sn-r ${cur === h.season ? 'on' : ''}"><button data-a="lv-past" data-n="${h.season}"><b>${esc(Tn.sysLab(h))}</b><span class="sn-c">${s.comps.map(c => { const r = h.res[c.id]; return r ? `<i title="${esc(c.name)}: ${esc(r.champ)}">${C.trophyIcon({ img: c.trophyImg, emoji: c.trophy }, 16)}${r.cid ? crest(r.cid, 24) : ''}</i>` : ''; }).join('')}</span></button></div>`).join('')}</div>${s.history.length ? '' : '<p class="mut sm-t">Cuando cierres esta temporada va a quedar acá, con sus torneos y posiciones.</p>'}`); const { A } = C.local(ov);
    A['lv-past'] = el => { C.close(ov); C.go('lview', { sys: s, past: +el.dataset.n || undefined }); };
  };
  A['lv-back-now'] = () => C.go('lview', { sys: SYS() });
  A['lv-pgo'] = el => C.go('lview', { sys: SYS(), past: +el.dataset.n || undefined });
  I['lv-psel'] = el => C.go('lview', { sys: SYS(), past: +el.value || undefined });
  /** Posiciones de un torneo terminado, una pestaña por tabla o mata-mata: [{ n, html, main }] */
  const finalViews = (T, mv) => {
    const tag = id => mv[id] ? `<em class="mv ${mv[id]}" title="${mv[id] === 'up' ? 'Ascendió' : 'Descendió'}">${mv[id] === 'up' ? '▲' : '▼'}</em>` : '', out = [];
    const table = (st, rows, o) => { const Z = Tn.zones(T, st, Object.assign({ n: rows.length }, o)); return `<table class="tbl fv"><tr><th>#</th><th class="l">Club</th><th>PJ</th><th>DIF</th><th>PTS</th></tr>${rows.map((r, i) => { const z = Tn.zoneAt(Z, i, r.id); return `<tr><td><span class="fv-n" ${z ? `style="--z:${esc(z.color)}"` : ''}>${i + 1}</span></td><td class="l"><span class="fv-t">${crest(r.id, 20)}<span>${esc(cn(r.id))}</span>${tag(r.id)}</span></td><td>${r.pj}</td><td>${r.dif > 0 ? '+' : ''}${r.dif}</td><td><b>${r.pts}</b></td></tr>`; }).join('')}</table>${C.zoneLegend(Z)}`; };
    const line = (l, L) => L.length ? `<div class="fv-r"><span>${esc(l)}</span><div>${L.map(id => `<span class="fv-t">${crest(id, 20)}<span>${esc(cn(id))}</span>${tag(id)}</span>`).join('')}</div></div>` : '';
    T.stages.forEach(st => {
      if (st.type === 'league' || st.type === 'swiss') out.push({ n: st.name, html: table(st, Tn.table(st), { key: /^(ap|cl)$/.test(st.tag) ? st.tag : null }), main: 1 });
      else if (st.type === 'groups') out.push({ n: st.name, html: st.groups.map((g, i) => `<div class="fv-g"><b>${esc(g.name)}</b>${table(st, Tn.table(st, i), { qn: Tn.advOf(T, st).advFirst, champ: !i })}</div>`).join(''), main: 1 });
      else { const de = st.type === 'de', R = de ? [] : st.rounds.slice().reverse(); out.push({ n: st.name, main: 2, html: line('Campeón', [st.champ].filter(Boolean)) + line('Subcampeón', [st.runner].filter(Boolean)) + (de ? line('Después', Tn.stageOrder(st).slice(2)) : R.slice(1).map(r => line(r.name, r.ties.map(t => t.l).filter(Boolean))).join('')) }); }
    });
    if (T.cfg.format === 'apcl') out.push({ n: 'Tabla anual', html: table(T.stages[0], Tn.annualTable(T), { key: 'an' }), main: 3 }); return out;
  };
  A['fv-tab'] = el => { (C.fvTab = C.fvTab || {})[el.dataset.id] = +el.dataset.i; C.go('lview', C.arg); };
  const pastView = (s, h) => {
    const ids = s.history.map(x => x.season).concat(s.season), i = ids.indexOf(h.season), mv = Object.fromEntries((h.moves || []).map(m => [m.id, m.t])), order = id => { const k = s.comps.findIndex(c => c.id === id); return k < 0 ? 99 : k; };
    const card = cid => {
      const r = h.res[cid], T = C.db.tourns.find(t => t.id === r.tid), name = T ? T.name : (s.comps.find(c => c.id === cid) || { name: 'Competición eliminada' }).name; if (!T) return `<section class="card"><h3>${esc(name)}</h3><p>🏆 ${esc(r.champ)}</p><p class="mut sm-t">El detalle de este torneo ya no está guardado.</p></section>`;
      const V = finalViews(T, mv), best = Tn.isCup(T) ? V.length - 1 : V.reduce((b, v, k) => v.main > V[b].main && v.main !== 2 ? k : b, 0), t = Math.min((C.fvTab || {})[T.id] == null ? best : C.fvTab[T.id], V.length - 1);
      return `<section class="card pv"><div class="pv-h">${C.trophyIcon(Tn.trophyOf(T), 30)}<div><h3>${esc(name)}</h3><span class="mut sm-t">${(Tn.FORMATS.find(f => f.id === T.cfg.format) || {}).n || ''} · ${T.teams.length} clubes</span></div><span class="sp"></span><button class="sm" data-a="lv-open" data-id="${T.id}">Ver torneo</button></div>
        <div class="pv-c">${Tn.multiChamp(T) ? `<div class="pv-hon">${C.champInline(T, 30)}</div>` : `${crest(T.champion, 44)}<div><span class="mut sm-t">Campeón</span><b>${esc(cn(T.champion))}</b></div>`}${T.runner ? `<div class="pv-2"><span class="mut sm-t">Subcampeón</span><span class="fv-t">${crest(T.runner, 18)}<span>${esc(cn(T.runner))}</span></span></div>` : ''}</div>
        ${V.length > 1 ? `<div class="seg" role="tablist">${V.map((v, k) => `<button role="tab" aria-selected="${k === t}" class="${k === t ? 'on' : ''}" data-a="fv-tab" data-id="${T.id}" data-i="${k}">${esc(v.n)}</button>`).join('')}</div>` : ''}${V[t].html}</section>`;
    };
    const ties = C.db.tourns.filter(T => T.sys === s.id && T.promoTie && T.snum === h.season && T.done);
    return `<div class="top"><button data-a="lv-back-now">← Temporada actual</button><h2>🛡️ ${esc(s.name)}</h2><span class="sp"></span><button class="sm" data-a="lv-rama" data-n="${h.season}">🔀 ¿Qué hubiera pasado si…?</button><div class="pv-nav"><button class="ic" data-a="lv-pgo" data-n="${ids[i - 1] || ''}" ${i ? '' : 'disabled'} aria-label="Temporada anterior">◀</button><select data-c="lv-psel" aria-label="Elegir temporada">${ids.slice().reverse().map(n => `<option value="${n === s.season ? '' : n}" ${n === h.season ? 'selected' : ''}>${esc(Tn.sysLab(s.history.find(x => x.season === n) || s))}${n === s.season ? ' (actual)' : ''}</option>`).join('')}</select><button class="ic" data-a="lv-pgo" data-n="${ids[i + 1] === s.season ? '' : ids[i + 1]}" aria-label="Temporada siguiente">▶</button></div></div>
      <div class="pv-g">${Object.keys(h.res).sort((a, b) => order(a) - order(b)).map(card).join('')}</div>
      ${ties.length ? `<section class="card" style="margin-top:14px"><h3>🔀 Definiciones por el ascenso</h3>${ties.map(T => `<button class="pv-t" data-a="lv-open" data-id="${T.id}"><span>${esc(T.name)}</span><span class="fv-t">${crest(T.champion, 20)}<b>${esc(cn(T.champion))}</b></span></button>`).join('')}</section>` : ''}
      ${(h.log || []).length ? `<section class="card" style="margin-top:14px"><div class="row"><h3 style="margin:0">📋 Movimientos al cierre</h3><span class="sp"></span>${(h.moves || []).length ? '<button class="sm" data-a="mv-img">🖼️ Exportar ascensos y descensos</button>' : ''}</div>${h.log.map(l => `<p class="pv-l">${esc(l)}</p>`).join('')}</section>` : ''}`;
  };
  S.lview = arg => {
    const s = arg.sys, old = arg.past && s.history.find(h => h.season === arg.past); if (old) return pastView(s, old); s.pend = s.pend || {}; const started = Tn.sysStarted(s), ready = Tn.sysReady(s), pp = pending(s);
    const tagsAll = [...new Set(s.comps.flatMap(c => (c.tags || '').split(',').map(x => x.trim()).filter(Boolean)))];
    const hasTag = c => !C.tagF || (c.tags || '').split(',').map(x => x.trim()).includes(C.tagF);
    const card = c => { const T = Tn.sysTourn(s, c.id), pend = s.pend[c.id]; const hasLinks = c.mode === 'links';
      const fmt = (Tn.FORMATS.find(f => f.id === c.cfg.format) || {}).n, sum = T && T.done ? C.champInline(T) : T ? `En juego · ${Math.round(Tn.progress(T) * 100)}%` : pend && pend.wait ? 'Espera una decisión tuya' : 'Sin comenzar';
      return `<details class="card cmp" ${C.fold(s, 'c:' + c.id)}><summary>${C.compBadge(c, 34)}<span class="cmp-n"><b>${esc(c.name)}</b><small>${fmt} · ${sum}</small></span><button class="sm" data-a="lv-points" data-id="${c.id}" title="Tabla histórica de ${esc(c.name)}" aria-label="Tabla histórica de ${esc(c.name)}">⏳</button>${C.CHEV}</summary><div class="cmp-b col">${c.tags ? `<div class="row">${c.tags.split(',').map(x => x.trim()).filter(Boolean).map(x => `<span class="pill">#${esc(x)}</span>`).join('')}</div>` : ''}
        <div class="mut sm-t">${hasLinks ? 'Participan los clasificados de otros torneos' : c.teams.length + ' clubes'}</div>
        ${T ? `<div>${T.done ? trI(c) + ' ' + C.champInline(T) : 'En juego · ' + T.played + ' partidos'}</div><button class="sm" data-a="lv-open" data-id="${T.id}">Abrir</button>` : pend && pend.wait && pend.pre ? `<div class="mut">Son ${pend.cand.length} clubes: falta definir quiénes juegan la fase previa.</div><button class="pri sm" data-a="lv-pre" data-id="${c.id}">Elegir la fase previa</button>` : pend && pend.wait ? `<div class="mut">Los clasificados están listos para definir.</div><button class="pri sm" data-a="lv-qual" data-id="${c.id}">Elegir clasificados</button>` : hasLinks ? '<div class="mut">Esperando a que terminen los torneos previos</div>' : '<div class="mut">Sin comenzar</div>'}</div></details>`; };
    const G = comps(s), solo = G.filter(g => g.length < 2).flat().filter(hasTag), groups = G.map(g => { const vis = g.filter(hasTag); if (!vis.length) return ''; return g.length > 1 ? `<details class="card cmp grp" ${C.fold(s, 'g:' + g[0].id)}><summary><span class="cmp-n"><b>${g.map(c => esc(c.name)).join(' <i>›</i> ')}</b><small>${g.length} divisiones con ascensos y descensos</small></span>${C.CHEV}</summary><div class="cmp-b"><div class="grid g2 cmp-g">${vis.map(card).join('')}</div><div class="row" style="margin-top:6px"><button class="sm" data-a="ls-edit" data-id="${s.id}">⚙️ Configurar ascensos y descensos</button></div></div></details>` : ''; }).join('') + (solo.length ? `<div class="grid g2 cmp-g" style="margin-bottom:12px">${solo.map(card).join('')}</div>` : '');
    const calE = (s.cal || [])[s.calI || 0], past = s.history.length, hay = t => s.links.some(l => l.type === t);
    const hasProm = hay('prom') || hay('redu'), end = started && ready, jugar = end && hasProm && s.manualProm !== false && !s.promo, over = end && !jugar && !pp.length;
    const go = (ic, act, t, sub, x) => `<button class="ssn-go" data-a="${act}" ${x || ''}><span class="i">${ic}</span><span class="t"><b>${t}</b><small>${sub}</small></span></button>`, b = (act, t, x) => `<button class="sm" data-a="${act}" ${x || ''}>${t}</button>`;
    /** Accesos de una pestaña: ícono, nombre y para qué sirve */
    const accesos = L => `<div class="end-g">${L.filter(Boolean).map(([ic, act, t, sub, x]) => `<button class="end-s" data-a="${act}" ${x || ''}><span class="i">${ic}</span><span class="t"><b>${t}</b><small>${sub}</small></span></button>`).join('')}</div>`;
    const espera = s.comps.find(c => (s.pend[c.id] || {}).wait), simular = 'Simular temporada', suSub = (s.cal || []).length ? 'Todos los torneos, en el orden del calendario' : 'Todos los torneos a la par, hasta el cierre';
    const V = {
      res: () => {
        // una sola acción principal: lo que le toca hacer ahora al campeonato
        const pri = !started && s.pide ? go('📜', 'lv-asam', 'Votar el cambio de reglamento', esc(s.pide.t)) : !started ? go('▶', 'lv-start', 'Comenzar ' + Tn.sysLab(s).toLowerCase(), 'Arma los torneos con los clubes de cada competición') : espera ? go('✋', s.pend[espera.id].pre ? 'lv-pre' : 'lv-qual', s.pend[espera.id].pre ? 'Elegir la fase previa' : 'Elegir clasificados', esc(espera.name) + ' espera una decisión tuya', `data-id="${espera.id}"`)
          : jugar ? go('🔀', 'lv-prom', `Jugar ${hay('redu') ? (hay('prom') ? 'el reducido y las promociones' : 'el reducido') : 'las promociones'}`, 'Terminaron todos los torneos: falta definir los ascensos') : pp.length ? go('🔀', 'lv-open', 'Jugar ' + esc(pp[0].name), pp.length === 1 ? 'Es el último cruce por el ascenso' : `Faltan ${pp.length} cruces por el ascenso`, `data-id="${pp[0].id}"`)
          : over ? go('✅', 'lv-close', 'Cerrar la temporada', s.links.length ? 'Aplica los ascensos y descensos y pasa a la siguiente' : 'Guarda los campeones y pasa a la siguiente') : go('⏩', 'lv-season', simular, suSub);
        const sec = [!over && (!started || espera || end) && b('lv-season', '⏩ ' + simular), started && calE && b('lv-calgo', '📅 Simular como calendario') + b('lv-calnext', '📅 Simular tramo: ' + esc(Tn.calLabel(s, calE))), promOpen(s) && b('lv-pedit', '✏️ Elegir los clubes de la promoción'), end && b('lv-tab', '💱 Mercado y economía antes de cerrar', 'data-v="mer"')].filter(Boolean).join('');
        const fila = c => { const T = Tn.sysTourn(s, c.id), P = s.pend[c.id], p = T ? Tn.progress(T) : 0, l = T && !T.done && T.played ? Tn.refRank(T, '')[0] : null; return `<div class="lv-c">${C.compBadge(c, 34)}<span class="cmp-n"><b>${esc(c.name)}</b><small>${T && T.done ? '🏆 ' + C.champInline(T) : T ? `En juego, ${Math.round(p * 100)} %${l && !Tn.isCup(T) ? ` · Puntero: ${esc(cn(l))}` : ''}` : P && P.wait ? 'Espera una decisión tuya' : started ? 'Espera a los torneos que clasifican' : 'Sin comenzar'}</small></span>${T ? b('lv-open', T.done ? 'Ver' : 'Abrir', `data-id="${T.id}" aria-label="Abrir ${esc(c.name)}"`) : ''}<i class="dy-p"><i style="transform:scaleX(${p})"></i></i></div>`; };
        return `${pri}${sec ? `<div class="row lv-sec">${sec}</div>` : ''}<section class="card lv-cs"><h3>🏆 Torneos de la temporada</h3>${s.comps.map(fila).join('') || '<p class="mut">Este campeonato todavía no tiene competiciones. Agregalas desde Ajustes.</p>'}</section>${movesPanel(s)}`;
      },
      comp: () => `<div class="row lv-sec">${s.comps.length > 1 ? b('lc-order', '↕️ Ordenar torneos') : ''}${C.bansBtn}</div>${tagsAll.length ? `<div class="row" style="margin-bottom:8px"><span class="mut sm-t">Etiquetas:</span><button class="sm ${!C.tagF ? 'on' : ''}" aria-pressed="${!C.tagF}" data-a="tg-f" data-t="">Todas</button>${tagsAll.map(t => `<button class="sm ${C.tagF === t ? 'on' : ''}" aria-pressed="${C.tagF === t}" data-a="tg-f" data-t="${esc(t)}">#${esc(t)}</button>`).join('')}</div>` : ''}${groups}`,
      mer: () => `${end ? C.endPanel(s) : `<div class="card mut">El mercado, los retiros y la gestión de fin de temporada se abren cuando terminan todos los torneos.${s.eco ? '' : ' La economía de los clubes se activa en Ajustes, dentro de “Editar el campeonato”.'}</div>`}${accesos([['🌍', 'mk-hist', 'Historial de pases', 'Todas las transferencias del campeonato'], s.sq && Object.keys(s.sq).length && ['📥', 'lv-sq', 'Planteles', 'Copiar el plantel de un club a Clubes y categorías']])}`,
      dia: () => C.newsHub(s),
      his: () => `${accesos([['🏆', 'lv-ttl', 'Títulos', 'Cuántos ganó cada club y en qué torneos'], ['⏳', 'lv-points', 'Tabla histórica', 'La suma de todas las temporadas'], ['↕️', 'lv-cnt', 'Ascensos y descensos', 'El contador de cada club', `data-id="${s.id}"`], ((s.galas || []).length || end) && ['🎖️', 'lv-gala', 'Gala de la temporada', 'Los premios de cada año'], ['📈', 'lv-stats', 'Estadísticas', 'Goleadores y figuras de todas las temporadas'], ['👔', 'lv-coach', 'Técnicos', 'Quién dirige y qué ganó cada uno'], past && ['🗓️', 'lv-seasons', 'Temporadas anteriores', past === 1 ? 'Hay una guardada' : `Hay ${past} guardadas`], ...C.histAcc(s)])}${C.evolCard(s)}
        ${past ? `<div class="card" style="margin-top:12px"><h3>Historial de temporadas</h3><div class="tb-c"><table class="tbl"><tr><th>Temp.</th>${s.comps.map(c => `<th>${esc(c.name)}</th>`).join('')}</tr>${s.history.map(h => `<tr><td><button class="sm" data-a="lv-pgo" data-n="${h.season}" title="Ver esta temporada">${h.year || h.season}</button></td>${s.comps.map(c => `<td>${esc((h.res[c.id] || {}).champ || '—')}</td>`).join('')}</tr>`).join('')}</table></div></div>` : '<p class="mut">Cuando cierres la primera temporada, acá van a quedar sus campeones.</p>'}`,
      aj: () => accesos([['✏️', 'ls-edit', 'Editar el campeonato', 'Competiciones, vínculos, economía y reglas, en lista o en mapa', `data-id="${s.id}"`], ['📅', 'lv-cal', 'Calendario', 'En qué orden se juegan los torneos'], s.comps.length > 1 && ['↕️', 'lc-order', 'Ordenar torneos', 'El orden en que aparecen'], ['🗓️', 'lv-year', 'Año de la temporada', s.year ? 'Ahora: ' + s.year : 'Sin año'], ['⬆️', 'ls-exp', 'Exportar formato', 'Un archivo con las competiciones y sus vínculos, sin clubes', `data-id="${s.id}"`], ['🌐', 'ls-uni', 'Exportar universo completo', 'Todo en un archivo: competiciones, formatos, clubes, planteles y escudos', `data-id="${s.id}"`]])
    }, tab = V[TAB[s.id]] ? TAB[s.id] : 'res';
    return `<div class="top"><button data-a="go" data-s="lmenu">← Campeonatos</button><h2>🛡️ ${esc(s.name)} <button class="sm sn-b" data-a="lv-seasons" title="Ver las temporadas pasadas">${Tn.sysLab(s)}${past ? ` <small>+${past} ${past === 1 ? 'anterior' : 'anteriores'}</small>` : ''} ▾</button></h2><span class="sp"></span>${C.coinsHTML()}</div>
    ${C.web.tabs(TABS, tab, 'tabs tv-tabs').replaceAll('data-a="pm-sec"', 'data-a="lv-tab"')}${V[tab]()}`;
  };
  /** Pestaña abierta de cada campeonato. Dura lo que dura la ventana: no se guarda */
  const TABS = [['res', 'Resumen'], ['comp', 'Competiciones'], ['mer', 'Mercado'], ['dia', 'Diario'], ['his', 'Historia'], ['aj', 'Ajustes']], TAB = C.lvTab = {};
  A['lv-tab'] = el => { TAB[SYS().id] = el.dataset.v; C.go('lview', C.arg); };
  A['lv-year'] = el => { const s = SYS(); C.close(el.closest('.ov')); C.ask('Año de la temporada', [{ l: `Temporada ${s.season}: año (vacío = sin año)`, type: 'number', v: s.year || '', min: 1 }], v => { Tn.sysSetYear(s, Math.round(+v[0]) || null); C.save(); C.go('lview', C.arg); }, 'Guardar'); };
  A['tg-f'] = el => { C.tagF = el.dataset.t; C.go('lview', C.arg); };
  A['lv-start'] = () => { const s = C.arg.sys; const need = s.comps.filter(c => c.mode !== 'links'); const bad = need.find(c => c.teams.length < 2); if (bad) { C.toast('“' + bad.name + '” necesita al menos 2 clubes'); return; } const iss = need.flatMap(c => c.teams.map(id => C.club(id)).filter(k => !k || C.clubIssues(k).length)); if (iss.length) { C.toast('Club con plantel incompleto: ' + (iss[0] ? iss[0].name : '?'), 4000); return; } if (!need.length) { C.toast('Agregá al menos una competición con clubes'); return; } if (s.pide) { C.asamblea(s, A['lv-start']); return; } Tn.sysStart(s); C.go('lview', C.arg); };
  A['lv-prom'] = () => { const s = C.arg.sys; if (Tn.sysReady(s) && Tn.promWait(s)) { promEdit(s, A['lv-prom']); return; } s.promo = Tn.mkPromo(s); C.save(); C.go('lview', C.arg); };
  A['lv-prom-quick'] = () => { const s = C.arg.sys; for (let g = 0, P; g < 60 && (P = pending(s)).length; g++) Tn.playOut(P[0]); // un reducido puede abrir una promoción
    C.save(); C.go('lview', C.arg); };
  A['lv-close'] = () => {
    const s = SYS(), auto = s.autoNow === s.season; if (Tn.promWait(s)) { promEdit(s, A['lv-close']); return; } Tn.sysClose(s); C.save(); C.toast('Temporada cerrada');
    if (auto && s.bank && s.bank.length) C.askBankrupt(s, true); C.go('lview', C.arg); if (s.bank && s.bank.length) C.askBankrupt(s);
  };
  A['lv-qual'] = el => { const s = SYS(), c = s.comps.find(x => x.id === el.dataset.id), cand = (s.pend[c.id] || {}).cand || []; C.pickClubs({ title: 'Clasificados a ' + c.name, multi: true, pre: cand, open: true, onDone: ids0 => { if (ids0.length < 2) { C.toast('Elegí al menos 2 clubes'); return; } const X = C.ajenos(s, ids0);
    const go = ids => { const T = Tn.sysConfirmQual(s, c.id, ids); C.save(); C.go('lview', C.arg); if (!T && (s.pend[c.id] || {}).pre) A['lv-pre'](el); else if (el.dataset.go) A['lv-season'](); };
    if (!X.length) { go(ids0); return; } const us = esc(C.catsDe(X.map(x => x.tw)));
    const ov = C.modal(`<h3>⚠ Revisá los clubes elegidos${C.xBtn}</h3><p>${X.length} ${X.length > 1 ? 'son' : 'es'} de ${esc(C.catsDe(X.map(x => x.id)))}, pero este campeonato usa ${us}, donde hay ${X.length > 1 ? 'otros iguales' : 'otro igual'}.</p><div class="row" style="gap:4px">${X.slice(0, 14).map(x => C.crest(C.club(x.id), 26)).join('')}</div><div class="row" style="margin-top:12px"><span class="sp"></span><button data-a="tw-no">Dejar los que elegí</button><button class="pri" data-a="tw-si">Usar los de ${us}</button></div>`);
    C.local(ov).A['tw-si'] = () => { C.close(ov); go(C.cambiaAjenos(s, ids0)); }; C.local(ov).A['tw-no'] = () => { C.close(ov); go(ids0); }; } }); };
})(globalThis.CLS);

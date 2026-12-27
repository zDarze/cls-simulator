/* Papelera (30 días, con «Deshacer») y archivo de clubes */
(function (C) {
  'use strict';
  const A = C.A, esc = C.esc, $ = C.$, Tn = C.Tourn, DIAS = 30, DIA = 864e5;
  const TIPO = { club: ['🛡️', 'Club'], clubes: ['🛡️', 'Clubes'], cat: ['📁', 'Categoría'], torneo: ['🏆', 'Torneo'], camp: ['🏟️', 'Campeonato libre'], gira: ['🚌', 'Torneo amistoso'], intl: ['🌍', 'Temporada internacional'] };

  /* ================= Papelera =================
     C.db.papel = [{ id, t: tipo, n: nombre, f: fecha, q }], lo más nuevo primero. q es todo lo que cambió al borrar:
     lo que salió de cada lista con su lugar, las rivalidades, los lugares en campeonatos sin empezar y lo que se descontó de los historiales */
  const LISTAS = ['cats', 'clubs', 'tourns', 'systems', 'giraT', 'intl'], CUENTAS = ['h2h', 'matchLog', 'friendLog'];
  const lista = k => (k === 'intl' ? (C.db.intl || {}).seasons : C.db[k]) || [];
  const esO = v => !!v && typeof v === 'object' && !Array.isArray(v), J = JSON.stringify, numeros = v => Array.isArray(v) && v.every(x => typeof x === 'number');
  /** Diferencia entre antes (b) y después (a): { o: { clave: diferencia } } o { v: [antes, después] } */
  const dif = (b, a) => {
    if (J(b) === J(a)) return; if (!esO(b) || !(esO(a) || a === undefined)) return { v: [b, a] }; const o = {}; a = a || {};
    for (const k of new Set([...Object.keys(b), ...Object.keys(a)])) { const d = dif(b[k], a[k]); if (d) o[k] = d; } return { o };
  };
  /** Devuelve lo que se había quitado, sin perder lo que se jugó desde entonces */
  const repone = (n, d) => {
    if (d.o) { n = esO(n) ? n : {}; for (const k in d.o) { const v = repone(n[k], d.o[k]); if (v === undefined) delete n[k]; else n[k] = v; } return n; }
    const [b, a] = d.v; if (J(n) === J(a)) return b; if (typeof b === 'number') return (n || 0) + b - (a || 0);
    if (numeros(b) && numeros(n) && b.length && b.length === n.length) return n.map((x, i) => x + b[i] - ((a || [])[i] || 0));
    if (Array.isArray(b) && Array.isArray(n)) { const hay = new Set([...b, ...(a || [])].map(J)), mas = n.filter(x => !hay.has(J(x))); return mas.length && n[0] === mas[0] ? mas.concat(b) : b.concat(mas); /* lo jugado desde entonces va en la punta en que se agregó */ } return n === undefined ? b : n;
  };
  /** Borra con fn y manda a la papelera todo lo que fn quitó. t = tipo, n = nombre */
  C.tira = (t, n, fn) => {
    const db = C.db, L = LISTAS.map(k => [k, lista(k).slice()]), riv = db.clubs.map(c => [c, c.rivals]), eq = db.systems.flatMap(s => s.comps.map(c => [s, c, c.teams])), hl = db.tourns.map(T => [T, T.hlog]), cu = CUENTAS.map(k => [k, db[k] && C.deep(db[k])]);
    const nh = new Set(); db.tourns.forEach(T => T.stages.forEach(st => Object.values(st.M).forEach(M => { if (M.nh) nh.add(M); }))); fn();
    const q = {}; L.forEach(([k, b]) => { const s = new Set(lista(k)), x = b.map((o, i) => [i, o]).filter(z => !s.has(z[1])); if (x.length) q[k] = x; });
    const fuera = new Set((q.clubs || []).map(x => x[1])); q.riv = riv.filter(([c, r]) => c.rivals !== r && c.rivals.length !== r.length && !fuera.has(c)).map(([c, r]) => [c.id, r]);
    q.eq = eq.filter(([, c, b]) => c.teams.length < b.length).map(([s, c, b]) => [s.id, c.id, b.map((id, i) => [i, id]).filter(z => !c.teams.includes(z[1]))]);
    q.hl = hl.filter(([T, b]) => (b || []).length > (T.hlog || []).length).map(([T, b]) => [T.id, b, T.hlog.length]);
    q.nh = db.tourns.concat((q.tourns || []).map(x => x[1])).flatMap(T => T.stages.flatMap((st, i) => Object.values(st.M).filter(M => M.nh && !nh.has(M)).map(M => [T.id, i, M.id])));
    q.cu = {}; cu.forEach(([k, b]) => { const d = b && dif(b, C.deep(db[k])); if (d) q.cu[k] = d; });
    const e = { id: C.uid(), t, n, f: Date.now(), q }; db.papel.unshift(e); C.save(); aviso(e); return e;
  };
  /** Vuelve a poner todo en su lugar y lo saca de la papelera */
  C.repone = e => {
    const db = C.db, q = e.q; if (q.intl) { db.intl = db.intl || { seasons: [] }; db.intl.seasons = db.intl.seasons || []; }
    LISTAS.forEach(k => { if (!q[k]) return; if (!db[k]) db[k] = []; const L = lista(k); q[k].forEach(([i, x]) => { if (!L.some(y => y.id === x.id)) L.splice(Math.min(i, L.length), 0, x); }); }); C.ensureDefaultCat();
    (q.clubs || []).forEach(([, c]) => { if (!C.cat(c.catId)) { c.catId = db.cats[0].id; c.tagId = (db.cats[0].tags[0] || {}).id || null; c.tagId2 = null; } });
    q.riv.forEach(([id, r]) => { const c = C.club(id); if (c) { const hay = new Set(r.map(x => x.id)); c.rivals = r.filter(x => C.club(x.id)).concat(c.rivals.filter(x => !hay.has(x.id))); } }); C.vuelve(q.eq);
    const T = id => db.tourns.find(t => t.id === id); q.hl.forEach(([id, b, n]) => { const t = T(id); if (t) t.hlog = b.concat((t.hlog || []).slice(n)); }); q.nh.forEach(([id, i, m]) => { const t = T(id), M = t && t.stages[i] && t.stages[i].M[m]; if (M) delete M.nh; });
    for (const k in q.cu) db[k] = repone(db[k], q.cu[k]); db.papel = db.papel.filter(x => x !== e); C.setDB(db); C.save(true); /* setDB completa lo que le falte a algo borrado con una versión anterior */
  };
  /** Devuelve clubes a sus lugares en campeonatos que no empezaron la temporada: [[campeonato, competición, [[puesto, club]]]] */
  C.vuelve = eq => (eq || []).forEach(([sid, cid, L]) => { const s = C.db.systems.find(x => x.id === sid), c = s && s.comps.find(x => x.id === cid); if (c && !Tn.sysStarted(s)) L.forEach(([i, id]) => { if (C.club(id) && !Tn.clubIds(s).includes(id)) c.teams.splice(Math.min(i, c.teams.length), 0, id); }); });
  const recarga = () => { if (C.scr === 'match') return; document.querySelectorAll('#modals .ov').forEach(o => C.close(o)); C.go(C.scr, C.scr === 'tview' && !C.db.tourns.includes((C.arg || {}).T) ? undefined : C.arg); };
  const aviso = e => C.toast(`🗑️ “${e.n}” fue a la papelera`, 10000, ['Deshacer', () => { if (!C.db.papel.includes(e)) return; C.repone(e); recarga(); C.toast(`“${e.n}” volvió a su lugar`); }]);
  const audios = e => ((e.q.clubs || []).flatMap(x => x[1].aud || [])).map(a => a.f || a.id);
  /** Borra para siempre: también los audios que ya no use ningún club de ninguna partida */
  const quema = L => { C.db.papel = C.db.papel.filter(e => !L.includes(e)); C.save(); L.flatMap(audios).forEach(k => C.Partidas.audLibre(k)); };
  C.papelVence = () => { const L = C.db.papel.filter(e => Date.now() - e.f > DIAS * DIA); if (L.length) quema(L); };
  A.papelera = () => {
    C.papelVence(); const ov = C.modal('', 'w'), { A } = C.local(ov), P = () => C.db.papel, de = el => P().find(e => e.id === el.dataset.id);
    const d = () => { $('.md', ov).innerHTML = `<h3>🗑️ Papelera${C.xBtn}</h3><p class="mut sm-t">Lo que borrás queda acá ${DIAS} días y después se elimina solo. Al restaurarlo vuelve con su historial, sus rivalidades y sus lugares en campeonatos que no hayan empezado.</p>
      ${P().map(e => { const [i, t] = TIPO[e.t] || ['📦', ''], n = Math.max(1, DIAS - Math.floor((Date.now() - e.f) / DIA)), c = e.t === 'club' && e.q.clubs && e.q.clubs[0][1]; return `<div class="row pt-it"><span class="pt-ic">${c ? C.crest(c, 30) : i}</span><span class="sp"><b>${esc(e.n)}</b><br><span class="mut sm-t">${t} · ${n === 1 ? 'queda 1 día' : `quedan ${n} días`}</span></span><button class="sm pri" data-a="pp-ok" data-id="${e.id}">Restaurar</button><button class="sm dng" data-a="pp-no" data-id="${e.id}" aria-label="Eliminar “${esc(e.n)}” para siempre">Eliminar</button></div>`; }).join('') || '<p>La papelera está vacía.</p>'}
      ${P().length > 1 ? '<div class="row" style="margin-top:12px"><span class="sp"></span><button class="sm dng" data-a="pp-all">Vaciar la papelera</button></div>' : ''}`; }; d();
    A['pp-ok'] = el => { const e = de(el); if (!e) return; C.repone(e); recarga(); C.toast(`“${e.n}” volvió a su lugar`); };
    A['pp-no'] = el => { const e = de(el); if (e) C.confirm(`¿Eliminar “${e.n}” para siempre?`, () => { quema([e]); d(); }, 'Eliminar para siempre'); };
    A['pp-all'] = () => C.confirm(`¿Eliminar para siempre las ${P().length} cosas de la papelera?`, () => { quema(P().slice()); d(); }, 'Vaciar');
  };
  C.papelBtn = () => `<button class="sm" data-a="papelera">🗑️ Papelera${C.db.papel.length ? ` (${C.db.papel.length})` : ''}</button>`;

  /* ================= Dónde aparece un club ================= */
  const juegan = (ids, f) => C.db.systems.filter(s => Tn.sysStarted(s) && Tn.clubIds(s).some(id => ids.has(id))).map(f).concat(C.db.tourns.filter(t => !t.done && !t.sys && t.teams.some(id => ids.has(id))).map(f));
  /** Dónde juegan ahora, en qué campeonatos están anotados para la próxima temporada, y su historia */
  C.clubUso = L => {
    const ids = new Set(L), is = x => ids.has(x), db = C.db; let pj = 0, tor = 0; db.tourns.forEach(T => { if (!T.teams.some(is)) return; tor++; pj += (T.hlog || []).filter(x => is(x[0]) || is(x[1])).length; }); pj += (db.friendLog || []).filter(x => is(x.h) || is(x.a)).length;
    return { juega: [...new Set(juegan(ids, x => x.name))], anotado: db.systems.filter(s => !Tn.sysStarted(s) && Tn.clubIds(s).some(is)).map(s => s.name), pj, tor, tit: db.clubs.filter(c => is(c.id)).reduce((t, c) => t + c.trophies.reduce((a, x) => a + (+x.n || 0), 0), 0) };
  };
  const nombres = L => L.slice(0, 5).map(x => `<b>${esc(x)}</b>`).join(', ') + (L.length > 5 ? ` y ${L.length - 5} más` : ''), n1 = (n, a, b) => n === 1 ? '1 ' + a : `${C.fmt(n)} ${b}`;
  /** Aviso de dónde aparecen, o '' si no están en ningún lado */
  C.usoCard = ids => {
    const u = C.clubUso(ids), uno = ids.length === 1, h = [u.pj && n1(u.pj, 'partido', 'partidos'), u.tit && n1(u.tit, 'título', 'títulos'), u.tor && n1(u.tor, 'torneo', 'torneos')].filter(Boolean); if (!u.juega.length && !u.anotado.length && !h.length) return '';
    return `<div class="card uso"><ul>${u.juega.length ? `<li>⚽ Está${uno ? '' : 'n'} jugando: ${nombres(u.juega)}. Si ${uno ? 'lo' : 'los'} borrás, te van a pedir un reemplazo.</li>` : ''}${u.anotado.length ? `<li>📅 Está${uno ? '' : 'n'} en la próxima temporada de ${nombres(u.anotado)}.</li>` : ''}${h.length ? `<li>📜 Tiene${uno ? '' : 'n'} historia: ${h.join(', ').replace(/, ([^,]*)$/, ' y $1')}.</li>` : ''}</ul>
      <p class="sm-t"><b>Podés archivar${uno ? 'lo' : 'los'}.</b> No aparece${uno ? '' : 'n'} más en las listas ni al elegir participantes, pero conserva${uno ? '' : 'n'} su escudo, estadísticas, títulos y partidos. ${u.juega.length ? 'Como está' + (uno ? '' : 'n') + ' jugando, se archiva' + (uno ? '' : 'n') + ' al terminar. ' : ''}${uno ? 'Lo' : 'Los'} restaurás cuando quieras.</p></div>`;
  };

  /* ================= Archivo =================
     c.arch = 'fin' (se archiva cuando termine lo que está jugando) o la fecha en que se archivó. c.archEq = los lugares que dejó en campeonatos sin empezar */
  C.oculto = c => !!c && !!c.arch && c.arch !== 'fin';
  /** Clubes que se ven en las listas y se pueden elegir */
  C.visibles = () => C.db.clubs.filter(c => !C.oculto(c));
  /** ¿Ese club existe y se puede elegir? */
  C.elegible = id => { const c = C.club(id); return !!c && !C.oculto(c); };
  const guardaClub = c => { c.arch = Date.now(); c.archEq = []; C.db.systems.forEach(s => { if (!Tn.sysStarted(s)) s.comps.forEach(k => { const i = k.teams.indexOf(c.id); if (i >= 0) { c.archEq.push([s.id, k.id, [[i, c.id]], `${k.name} (${s.name})`]); k.teams.splice(i, 1); } }); }); };
  const huecos = L => { const h = [...new Set(L.flatMap(c => (c.archEq || []).map(x => x[3])))]; return h.length ? ` Quedó un lugar libre en ${h.slice(0, 3).join(', ')}${h.length > 3 ? '…' : ''}.` : ''; };
  C.archiva = ids => {
    const L = ids.map(C.club).filter(c => c && !C.oculto(c)), ya = L.filter(c => !juegan(new Set([c.id]), x => x).length); L.forEach(c => { if (ya.includes(c)) guardaClub(c); else c.arch = 'fin'; }); C.save(); const q = L.length - ya.length;
    C.toast((ya.length ? `📦 ${ya.length === 1 ? `Archivaste a ${ya[0].name}` : `Archivaste ${ya.length} clubes`}.${huecos(ya)}` : '') + (q ? `${ya.length ? ' ' : '📦 '}${q === 1 ? `${L.find(c => !ya.includes(c)).name} se archiva` : `${q} clubes se archivan`} al terminar lo que está${q === 1 ? '' : 'n'} jugando.` : ''), 6000);
  };
  C.desarchiva = c => { const eq = c.archEq; delete c.arch; delete c.archEq; C.vuelve(eq); C.save(); };
  /** Archiva a los que estaban esperando y ya no juegan nada */
  const pendientes = () => { const P = C.db.clubs.filter(c => c.arch === 'fin'); if (!P.length) return; const L = P.filter(c => !juegan(new Set([c.id]), x => x).length); if (!L.length) return; L.forEach(guardaClub); C.save(); C.toast(`📦 ${L.length === 1 ? L[0].name + ' quedó archivado' : L.length + ' clubes quedaron archivados'}.${huecos(L)}`, 6000); };
  const cierra = Tn.sysClose; Tn.sysClose = s => { const r = cierra(s); pendientes(); return r; };
  const go = C.go; C.go = (n, a) => { if (n !== 'match') pendientes(); return go(n, a); };
  A['cl-arch'] = el => { C.archiva([el.dataset.id]); C.go('clubs'); };
  A['cl-unarch'] = el => { const c = C.club(el.dataset.id), fin = c.arch === 'fin'; C.desarchiva(c); if (C.cs.arch && !C.db.clubs.some(C.oculto)) C.cs.arch = false; C.go('clubs'); C.toast(fin ? `${c.name} no se archiva` : `${c.name} volvió a tus clubes`); };

  A['cl-del'] = el => {
    const c = C.club(el.dataset.id); if (!c) return; const u = C.usoCard([c.id]), va = () => { C.tira('club', c.name, () => C.dropClubs([c.id])); C.go('clubs'); };
    if (!u) { C.confirm(`¿Eliminar ${c.name}? Queda ${DIAS} días en la papelera.`, va, 'Eliminar'); return; }
    const ov = C.modal(`<h3>🗑️ Eliminar ${C.crest(c, 26)} ${esc(c.name)}${C.xBtn}</h3>${u}<div class="row" style="margin-top:12px"><button data-a="close">Cancelar</button><span class="sp"></span><button class="dng" data-a="cd-go">Eliminar igual</button>${C.oculto(c) ? '' : '<button class="pri" data-a="cd-arch">📦 Archivar</button>'}</div>`), { A } = C.local(ov);
    A['cd-go'] = () => { C.close(ov); va(); }; A['cd-arch'] = () => { C.close(ov); C.archiva([c.id]); C.go('clubs'); };
  };
})(globalThis.CLS);

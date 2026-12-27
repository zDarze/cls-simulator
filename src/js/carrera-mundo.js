/* Modo Carrera (DT): el mundo real. Los paquetes de cada país (C.Paq) y el universo que se arma con ellos (U.dePaquetes). Sin pantallas: están en carrera-paquetes.js.
     Un paquete es un archivo por país: { type: 'cls-paquete', v, id, n, conf, f: fecha de los datos, copa, cal: 'ago' | 'ene', div: [{ n, niv: nivel, baja: cuántos descienden, cl: [club, …] }] }
     club = { n, a: sigla, k: apodo, c: colores, e: estadio, l: ciudad, m: capacidad, y: fundación, o: media, i: escudo, t: técnico, j: [[nombre, puesto, país, año de nacimiento o 0, media, dorsal], …] }
     Los arma scripts/paquetes/9-arma.mjs. Se guardan aparte de las partidas: borrar un paquete no toca ninguna carrera */
(function (C) {
  'use strict';
  const Tn = C.Tourn, K = C.Car, U = C.Uni, P = C.Paq = {}, FS = window.clsFS;

  /* ================= Dónde están y dónde se guardan ================= */
  /** Dirección de los paquetes publicados. Vacía: se usan los que vienen con el juego */
  P.URL = ''; const PROPIOS = 'assets/paquetes/';
  let idb = null; const base = () => idb || (idb = new Promise((ok, mal) => { const q = indexedDB.open('cls_paquetes', 1); q.onupgradeneeded = () => q.result.createObjectStore('p'); q.onsuccess = () => ok(q.result); q.onerror = () => mal(q.error); }));
  const enIdb = async (modo, f) => { const d = await base(); return new Promise((ok, mal) => { const t = d.transaction('p', modo), r = f(t.objectStore('p')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => mal(t.error); }); };
  const lee = async k => { const b = FS ? await FS.lee('paquetes/' + k) : await enIdb('readonly', s => s.get(k)); return b == null ? null : typeof b === 'string' ? b : new TextDecoder().decode(b); }, pon = (k, t) => FS ? FS.pon('paquetes/' + k, new TextEncoder().encode(t)) : enIdb('readwrite', s => s.put(t, k)), quita = k => FS ? FS.borra('paquetes/' + k) : enIdb('readwrite', s => s.delete(k));
  const pide = async (u, seg) => { const c = new AbortController(), r = setTimeout(() => c.abort(), seg * 1000); try { const x = await fetch(u, { signal: c.signal, cache: 'no-cache' }); if (!x.ok) throw new Error('No se encontró ' + u); return await x.text(); } finally { clearTimeout(r); } };
  /** Un archivo de paquetes: el publicado y, si no hay conexión, el que viene con el juego */
  const trae = async (f, seg) => { if (P.URL) try { return await pide(P.URL + f, seg); } catch (e) { console.warn(e); } return pide(PROPIOS + f, seg); };

  /* ================= Lista, descarga y borrado ================= */
  let ind = null, mios = null;
  /** Los paquetes que existen: [{ id, n, conf, f, h: huella, kb, div: [[nombre, nivel, clubes], …], cl, ju }] */
  P.lista = async () => ind || (ind = JSON.parse(await trae('indice.json', 15)).paquetes);
  /** Los que están descargados: { id: { f, h } } */
  P.mios = async () => mios || (mios = JSON.parse(await lee('lista') || '{}'));
  /** 'no' = sin descargar, 'si' = al día, 'nueva' = hay datos más nuevos */
  P.estado = (x, M) => !M[x.id] ? 'no' : M[x.id].h === x.h ? 'si' : 'nueva';
  P.valida = p => { if (!p || p.type !== 'cls-paquete' || !Array.isArray(p.div) || !p.div.length || !p.div.every(d => Array.isArray(d.cl) && d.cl.length > 1 && d.cl.every(c => c.n && Array.isArray(c.j)))) throw new Error('El paquete está dañado'); if (p.v > 1) throw new Error('Ese paquete es de una versión más nueva del juego'); return p; };
  /** Descarga (o vuelve a descargar) un paquete. Se guarda recién cuando llegó entero, así un corte deja el anterior */
  P.baja = async x => {
    let t = null; for (const f of [() => trae(x.id + '.json', 60), () => pide(PROPIOS + x.id + '.json', 60)]) { try { t = await f(); } catch (e) { t = null; } if (t && C.huella(t) === x.h) break; t = null; }
    if (!t) throw new Error(`No se pudo descargar ${x.n}. Probá de nuevo`); P.valida(JSON.parse(t)); const M = await P.mios(); await pon(x.id, t); M[x.id] = { f: x.f, h: x.h }; await pon('lista', JSON.stringify(M));
  };
  P.borra = async id => { const M = await P.mios(); delete M[id]; await pon('lista', JSON.stringify(M)); await quita(id); };
  P.lee = async id => { const t = await lee(id); let p; try { p = P.valida(JSON.parse(t)); } catch (e) { await P.borra(id); throw new Error('Un paquete descargado estaba dañado y se borró. Descargalo de nuevo'); } return p; };

  /** Autor y licencia de cada escudo: [[club, autor, licencia, archivo], …] */
  P.creditos = () => trae('creditos.json', 30);

  /* ================= Competiciones internacionales =================
     tam: clubes con los que se juega si alcanzan. Grupos o fase de liga según g */
  const INT = P.INT = {
    CONMEBOL: { n: 'Sudamérica', c: [['lib', 'Copa Libertadores', 32, 1], ['sud', 'Copa Sudamericana', 32, 1]], s: ['rec', 'Recopa Sudamericana', 2] },
    UEFA: { n: 'Europa', c: [['ucl', 'UEFA Champions League', 36], ['uel', 'UEFA Europa League', 36], ['uecl', 'UEFA Conference League', 36]], s: ['usc', 'Supercopa de la UEFA', 1] },
    CONCACAF: { n: 'Norteamérica, Centroamérica y Caribe', c: [['ccc', 'Copa de Campeones de la Concacaf', 16, 1]] },
    AFC: { n: 'Asia y Australia', c: [['acl', 'AFC Champions League Elite', 24], ['acl2', 'AFC Champions League Two', 16, 1]] },
    CAF: { n: 'África', c: [['caf', 'Liga de Campeones de la CAF', 16, 1], ['cafc', 'Copa Confederación de la CAF', 16, 1]], s: ['cafs', 'Supercopa de la CAF', 1] },
    OFC: { n: 'Oceanía', c: [['ofc', 'Liga de Campeones de la OFC', 16, 1]] },
    CLS: { n: 'Las del simulador', c: [['cls', 'Copa CLS', 32, 1], ['dione', 'Copa Dione', 32, 1], ['fenix', 'La Fénix', 32, 1], ['intan', 'Copa Intán', 20]] }
  };
  /** Lugares internacionales de cada país, para repartir los cupos. Se inspira en los rankings de cada confederación (2026); el juego los ajusta a las ligas elegidas */
  const PESO = { BR: 7, AR: 6.5, CO: 4, EC: 4, UY: 4, PY: 4, CL: 4, PE: 4, BO: 3.5, VE: 3.5, GB: 6, ES: 5, IT: 5, DE: 4.5, FR: 4, PT: 3, NL: 3, BE: 3, TR: 2.5, GR: 2, CZ: 2, DK: 2, US: 5, MX: 6, JP: 4, AU: 2, EG: 4, MA: 4, DZ: 3.5, ZA: 3.5 };
  /** Reparte n lugares según el peso de cada uno, sin pasar el tope de ninguno. null si no alcanzan */
  P.cupos = (n, peso, tope) => { if (tope.reduce((a, b) => a + b, 0) < n) return null; const o = peso.map(() => 0); for (let i = 0; i < n; i++) { let m = -1; peso.forEach((p, k) => { if (o[k] < tope[k] && (m < 0 || p / (o[k] + 0.5) > peso[m] / (o[m] + 0.5))) m = k; }); o[m]++; } return o; };
  /** Suma a un campeonato las copas pedidas para un grupo de países. G = [{ lg: ligas de primera, cp: copa nacional, w: peso, d: puestos ya repartidos }] */
  const copas = (s, G, conf, van) => {
    if (G.length < 2) return; const X = INT[conf], hechas = {}, por = van.tam || {};
    X.c.forEach(([k, nom, tam, gr], i) => {
      if (van.no.includes(k)) return; const tope = G.map(g => Math.max(0, Math.min(8, Math.floor(g.lg.teams.length * 0.6) - g.d))), quiere = +por[k] || Math.min(tam, G.length < 5 ? 16 : 4 * G.length); let q = null, n = 0; for (const t of [36, 32, 28, 24, 20, 16, 8, 4]) if (t <= quiere && t >= G.length && (q = P.cupos(t, G.map(g => g.w), tope))) { n = t; break; } if (!q) return;
      const f = n === 4 ? { format: 'copa' } : n > 16 && (!gr || n % 8) ? { format: 'champions', swissM: 8, qual: n > 32 ? 24 : 16 } : { format: 'copagrupos', groupSize: 4, groups: n / 4, advFirst: 2, advThirds: 0, double: true }, c = Tn.sysComp(s, { name: nom, cfg: Object.assign(C.defTorneo(f.format, {}), f, { koLegs: 2, finalLegs: 1, finalNeutral: true }) }); c.tipo = 'int' + Math.min(3, i + 1); c.imp = Math.max(4, 9 - 2 * i); hechas[k] = c;
      G.forEach((g, j) => { let m = q[j]; if (!m) return; if (!i && g.cp && m > 1) { m--; s.links.push({ id: C.uid(), type: 'clas', from: g.cp.id, to: c.id, n: 1, pos: '1', fb: g.lg.id }); } s.links.push({ id: C.uid(), type: 'clas', from: g.lg.id, to: c.id, n: m, pos: `${g.d + 1}-${g.d + m}`, fb: 'same' }); g.d += m; });
    });
    if (X.s && !van.no.includes(X.s[0]) && hechas[X.c[0][0]] && hechas[X.c[1][0]]) { const c = Tn.sysComp(s, { name: X.s[1], cfg: Object.assign(C.defTorneo('copa', {}), { format: 'copa', koLegs: X.s[2], finalLegs: X.s[2], finalNeutral: X.s[2] === 1 }) }); c.tipo = 'super'; c.imp = 6; X.c.slice(0, 2).forEach(k => s.links.push({ id: C.uid(), type: 'clas', from: hechas[k[0]].id, to: c.id, n: 1, pos: '1', fb: 'same' })); }
  };
  /** Las copas que se pueden jugar con esos países: [{ id, n, conf, tam }] */
  P.copas = (paises, cls) => (cls ? ['CLS'] : Object.keys(INT).filter(k => k !== 'CLS')).filter(k => paises.filter(p => cls || p.conf === k).length > 1).flatMap(k => INT[k].c.concat(INT[k].s ? [INT[k].s] : []).map((c, i) => ({ id: c[0], n: c[1], conf: k, sup: i >= INT[k].c.length })));

  /* ================= Universo con los paquetes ================= */
  /** Escudo para un club que no tiene uno publicado: sus dos colores y su sigla. No imita a ninguno */
  P.escudo = c => { const [a, b] = c.c, luz = h => { const n = parseInt(h.slice(1), 16); return (n >> 16) * 0.3 + (n >> 8 & 255) * 0.59 + (n & 255) * 0.11; }, t = luz(a) > 150 ? '#111' : '#fff'; return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><path d="M12 8h72v44c0 20-16 30-36 38C28 82 12 72 12 52z" fill="${a}" stroke="${b === a ? t : b}" stroke-width="6"/><path d="M15 60h66c-5 13-18 20-33 26-15-6-28-13-33-26z" fill="${b}"/><text x="48" y="46" font-family="Arial,sans-serif" font-weight="700" font-size="24" text-anchor="middle" fill="${t}">${C.esc(c.a)}</text></svg>`); };
  const club = (c, cat, tag, pais, anio) => {
    const R = C.rnd, k = C.newClub({ catId: cat, tagId: tag, name: c.n, nick: c.k || '', abbr: c.a, colors: c.c.slice(), players: c.j.map(j => C.newPlayer({ name: j[0], pos: j[1], nat: j[2] || pais, age: j[3] ? C.clamp(anio - j[3], 15, 45) : R.int(20, 30), ovr: j[4], num: j[5] || undefined })), stadium: Object.assign(C.newStadium(c.n), { loc: c.l || '' }, c.e ? { name: c.e } : {}, { cap: c.m || Math.max(1000, Math.round(Math.pow(Math.max(1, c.o - 40), 2) * 15 / 500) * 500) }) });
    const m = k.stadium.cap; k.stadium.quality = m > 60000 ? 1 : m > 40000 ? 2 : m > 20000 ? 3 : m > 8000 ? 4 : 5; k.stadium.mystique = C.clamp(Math.round(2 + m / 15000 + (c.o - 60) / 12), 3, 9); k.members = Math.max(500, Math.round(m * C.clamp(0.8 + (c.o - 60) * 0.03, 0.3, 2) / 500) * 500); const st = [{ nats: [pais] }]; k.coach = C.genCoach(c.o, st, R); if (c.t) k.coach.name = c.t; k.formation = R.pick(['4-3-3', '4-4-2', '4-2-3-1']); k.attitude = R.pick(['posesion', 'contra', 'superp', 'zonal']);
    const arq = k.players.some(p => p.pos === 'ARQ'); if (k.players.length < 11 || !arq) { const G = C.genSquad(c.o, st, R); if (k.players.length < 11) k.players = k.players.concat(G.slice(0, 18 - k.players.length)); if (!k.players.some(p => p.pos === 'ARQ')) k.players.push(G.find(p => p.pos === 'ARQ')); } k.crest = { t: 'img', v: c.i || P.escudo(c) }; C.ensureLineup(k); return k;
  };
  /** sel = [{ p: paquete, niv: hasta qué división }]. van = { modo: 'cont' | 'cls' | 'no', no: [copas que no se juegan], tam: { copa: clubes } } */
  U.dePaquetes = (sel, van) => {
    van = Object.assign({ modo: 'cont', no: [], tam: {} }, van); const era = C.db; try {
      C.setDB(Object.assign(C.junta(C.defaultDB()), { cats: [], clubs: [] })); C.db.cats = []; const s = Tn.sysNew('Mundo'), veces = {}; sel.forEach(({ p, niv }) => p.div.forEach(d => { if (d.niv <= niv) veces[d.n] = (veces[d.n] || 0) + 1; })); const nom = (p, d) => veces[d.n] > 1 ? `${d.n} (${p.n})` : d.n;
      const L = sel.map(({ p, niv }) => {
        const cat = { id: C.uid(), name: p.n, icon: p.id === 'XX' ? '🌍' : C.flag(p.id), iconImg: null, tags: [], tags2: [] }; C.db.cats.push(cat); const D = p.div.filter(d => d.niv <= niv), por = {};
        D.forEach(d => { const tag = { id: C.uid(), name: d.n, icon: '🥇', iconImg: null }; cat.tags.push(tag); const te = d.cl.map(c => { const k = club(c, cat.id, tag.id, p.id, +p.f.slice(0, 4)); C.db.clubs.push(k); return k.id; }), c = Tn.sysComp(s, { name: nom(p, d), teams: te, cfg: Object.assign(C.defTorneo('liga', {}), { format: 'liga', double: te.length <= 24 }) }); c.tipo = 'liga'; c.principal = d.niv === 1; c.imp = Math.max(1, 6 - d.niv); (por[d.niv] = por[d.niv] || []).push({ c, baja: d.baja }); });
        /* ascensos y descensos: cada grupo de abajo va con uno de arriba, y entre los dos cambian la misma cantidad */
        for (let n = 1; por[n + 1]; n++) { const A = por[n], B = por[n + 1], t = A.reduce((a, x) => a + x.baja, 0); if (t) B.forEach((b, j) => { const a = A[j % A.length], q = Math.max(1, Math.min(Math.round(t / B.length), Math.floor(b.c.teams.length / 4))); ['desc', 'asc'].forEach(type => s.links.push({ id: C.uid(), type, from: a.c.id, to: b.c.id, n: q })); }); }
        const te = [].concat(por[1], por[2] || []).flatMap(x => x.c.teams), cp = Tn.sysComp(s, { name: p.copa, teams: te, cfg: Object.assign(C.defTorneo('copa', {}), { format: 'copa', prelim: 'worst', koLegs: 1, finalLegs: 1 }) }); cp.tipo = 'nacional'; cp.imp = 4; return { lg: por[1][0].c, cp, conf: p.conf, w: PESO[p.id] || 3, d: 0 };
      });
      if (van.modo === 'cls') copas(s, L, 'CLS', van); else if (van.modo !== 'no') Object.keys(INT).filter(k => k !== 'CLS').forEach(k => copas(s, L.filter(x => x.conf === k), k, van)); Tn.fixLinks(s);
      return U.saca(Object.assign(C.db, { systems: [s] }), s);
    } finally { C.db = era; }
  };
})(globalThis.CLS);

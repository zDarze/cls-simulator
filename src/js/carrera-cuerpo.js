/* Modo Carrera (DT): el cuerpo técnico, los ojeadores y el análisis del rival. Sin pantallas: están en carrera-informes.js.
   Se guarda en C.db.car.cue, y se arma de nuevo al cambiar de club:
     s = { puesto: { n: nombre, lv: nivel 1 a 5, w: sueldo por año } }   cand = [{ id, k: puesto, n, lv, w }] los que se ofrecen este mes   km = mes de esa lista
     mis = [{ o: ojeador, t: 'jug' | 'juv' | 'ver', d: día en que vuelve, f: qué busca }]   rep = [{ id, d, o: nombre, t, f, L: [{ pid, c, v }] o [{ j: juvenil, v: cuánto sale }] }]   inf = { jugador: [nivel del ojeador que lo vio, día] }
     ana = lo que espera el analista del próximo partido   av = último partido avisado
   Los ojeadores son los de la cantera de siempre: C.acadOf(club).scouts = [{ id, name, lv }], hasta tres.
   Con nivel 2 en un puesto todo rinde como hasta ahora: K.efe(puesto, c) da 1. Sin nadie rinde menos y con nivel 5 rinde más */
(function (C) {
  'use strict';
  const Tn = C.Tourn, K = C.Car, R = C.rnd, car = () => C.db.car, yo = () => C.db.car.club, sis = K.sis, of = K.oficina, eco = K.eco, cl = C.clamp, acad = () => C.acadOf(C.club(yo())), hoy = () => car().hoy;

  /* ================= Cuerpo técnico ================= */
  /** Puesto: nombre, qué hace y cuánto cambia, en palabras, para un nivel */
  const pc = (lv, c) => { const v = Math.round((lv - 2) * c * 100); return v ? `${v > 0 ? '+' : ''}${v} %` : 'lo normal'; };
  K.PUES = {
    seg: ['Segundo entrenador', 'El equipo aprende tu táctica más rápido.', lv => `Aprender la táctica: ${pc(lv, 0.1)}`], fis: ['Preparador físico', 'El plantel llega mejor físicamente y se recupera antes con las sesiones de recuperación.', lv => `Estado físico que ganan: ${pc(lv, 0.08)}`],
    ata: ['Entrenador ofensivo', 'Mejora lo que ganan entrenando el ataque y hace crecer más a los delanteros y mediocampistas.', lv => `Ataque que ganan: ${pc(lv, 0.12)}`], def: ['Entrenador defensivo', 'Mejora lo que ganan entrenando la defensa y hace crecer más a los defensores y arqueros.', lv => `Defensa que ganan: ${pc(lv, 0.12)}`],
    med: ['Médico', 'Baja el riesgo de lesión, acorta las recuperaciones y evita recaídas.', lv => `Días de recuperación: ${pc(lv, -0.05)}`], ana: ['Analista de rivales', 'Estudia al próximo rival. Con más nivel cuenta más cosas y se equivoca menos.', lv => ['', 'Formación y figuras', 'Suma su táctica y sus bajas', 'Suma puntos débiles, plan y chances', 'Suma el once probable y cómo hace los goles', 'Lo mismo, con el menor margen de error'][lv]],
    oje: ['Ojeador', 'Busca jugadores y juveniles, y estima a cuánto pueden llegar.', lv => `Error al estimar el potencial: ± ${MAR[0][lv]}`]
  };
  /** Margen de error del potencial: sin informe propio y con informe, según el nivel del ojeador */
  const MAR = [[0, 14, 12, 10, 8, 6], [0, 8, 6, 4, 3, 2]], sueldo = lv => Math.max(5e3, Math.round(of().base * 0.0012 * Math.pow(lv, 1.5) / 1e3) * 1e3), cerca = () => { const L = K.plantel().filter(p => p.nat && p.nat !== 'XX'); return L.length ? R.pick(L).nat : 'AR'; };
  /** Hasta qué nivel consigue el club: pesan su tamaño y el nombre del técnico */
  const tope = () => cl(Math.round(1.6 + K.tam(yo()) * 2.6 + car().dt.rep / 70), 2, 5), alguien = (k, lv) => ({ id: C.uid(), k, n: C.nameFor(cerca()), lv, w: sueldo(lv) });
  const lista = q => { const h = K.de(hoy()), t = tope(); q.km = h.a * 12 + h.m; q.cand = Object.keys(K.PUES).flatMap(k => [0, 1].map(i => alguien(k, cl(Math.round(i ? R.f(0.7, t - 0.6) : R.f(1.5, t + 0.45)), 1, t)))); };
  const cue = K.cue = () => {
    const c = car(); if (c.cue && c.cue.club === c.club) return c.cue; of(); const t = K.tam(yo()), q = c.cue = { club: c.club, s: {}, cand: [], mis: [], rep: [], inf: {} }, a = acad();
    Object.keys(K.PUES).forEach(k => { if (k !== 'oje' && !(k === 'ana' && t < 0.3)) q.s[k] = alguien(k, cl(Math.round(0.9 + t * 2.5 + R.f(-0.7, 0.7)), 1, 4)); }); /* los clubes chicos arrancan sin analista */ if (!a.scouts.length) a.scouts.push({ name: C.nameFor(cerca()), lv: cl(Math.round(0.8 + t * 2.6), 1, 4) }); ojeadores(); lista(q); return q;
  };
  /** Los ojeadores del club. A los que ya estaban les pone identificador */
  const ojeadores = K.ojeadores = () => { const L = acad().scouts; L.forEach(o => { if (!o.id) o.id = C.uid(); }); return L; };
  K.nv = k => k === 'oje' ? Math.max(0, ...ojeadores().map(o => o.lv | 0)) : (cue().s[k] || { lv: 0 }).lv; K.efe = (k, c) => 1 + (K.nv(k) - 2) * c;
  K.sueldoCuerpo = () => Object.values(cue().s).reduce((a, x) => a + x.w, 0) + ojeadores().reduce((a, o) => a + sueldo(o.lv), 0); K.sueldoOje = o => sueldo(o.lv);
  /** Contrata a uno de los que se ofrecen. Si el puesto está ocupado, el anterior se va con su indemnización */
  K.contrata = id => {
    const q = cue(), x = q.cand.find(y => y.id === id); if (!x) throw new Error('Esa persona ya no está disponible'); const oj = x.k === 'oje', va = oj ? null : q.s[x.k]; if (oj && ojeadores().length >= 3) throw new Error('Ya tenés tres ojeadores. Primero tiene que salir uno'); if (eco().ban || eco().cash < x.w + (va ? va.w / 4 : 0)) throw new Error('No hay plata en la caja para ese sueldo');
    if (va) K.despide(x.k); if (oj) acad().scouts.push({ id: x.id, name: x.n, lv: x.lv }); else q.s[x.k] = x; q.cand = q.cand.filter(y => y !== x); return x;
  };
  /** Deja ir a alguien: a un puesto o, con su id, a un ojeador. Cobra tres meses de sueldo */
  K.despide = k => { const q = cue(), o = ojeadores().find(y => y.id === k), x = o || q.s[k]; if (!x) throw new Error('Ese puesto ya está vacante'); K.mueve('Cuerpo técnico', -(o ? sueldo(o.lv) : x.w) / 4, `Indemnización de ${o ? o.name : x.n}`); if (o) { const a = acad(); a.scouts = a.scouts.filter(y => y !== o); q.mis = q.mis.filter(m => m.o !== k); } else delete q.s[k]; };

  /* ================= Ojeadores ================= */
  const DIAS = { jug: lv => 18 - lv * 2, juv: lv => 60 - lv * 6, ver: lv => 7 - lv };
  K.diasMision = (t, lv) => DIAS[t](lv); K.libres = () => ojeadores().filter(o => !cue().mis.some(m => m.o === o.id));
  /** Entre qué valores puede llegar un jugador de otro club. null si no hay quien lo estime. El valor real siempre está adentro */
  K.pot = p => { const i = cue().inf[p.id], g = K.nv('oje'), m = i ? Math.min(MAR[1][i[0]], g ? MAR[0][g] : 99) : g ? MAR[0][g] : 0, v = C.potOf(p), x = v + (K.fijo(p.id + 'pot') * 2 - 1) * m * 0.8; if (!m) return null; return p.age >= 29 ? [p.ovr, p.ovr] : [Math.max(p.ovr, Math.floor(x - m)), Math.min(99, Math.ceil(x + m))]; };
  /** Manda a un ojeador. t: 'jug' buscar jugadores, 'juv' buscar juveniles, 'ver' mirar a uno. f = { pos, liga, emax, vmax (millones), que: 'ya' | 'fut' } o { nat } o { pid } */
  K.manda = (id, t, f = {}) => {
    const q = cue(), o = ojeadores().find(x => x.id === id); if (!o) throw new Error('Ese ojeador ya no está en el club'); if (q.mis.some(m => m.o === id)) throw new Error(`${o.name} ya está de viaje`); if (t === 'juv' && q.mis.some(m => m.t === 'juv')) throw new Error('Ya hay un ojeador buscando juveniles'); if (t === 'ver') { const x = K.donde(f.pid); if (!x || x.c === yo()) throw new Error('Ese jugador ya no está disponible'); if (q.mis.some(m => m.t === 'ver' && m.f.pid === f.pid)) throw new Error('Ya lo están siguiendo'); f = { pid: f.pid, n: x.p.name }; }
    const m = { o: id, t, d: hoy() + DIAS[t](o.lv), f }; q.mis.push(m); return m;
  };
  /** Países donde se puede buscar: los de los jugadores de la carrera, primero los que más tienen */
  K.paises = () => { const n = {}; Tn.clubIds(sis()).forEach(c => Tn.sqOf(sis(), c).players.forEach(p => { if (p.nat && p.nat !== 'XX') n[p.nat] = (n[p.nat] || 0) + 1; })); return Object.keys(n).sort((a, b) => n[b] - n[a]); };
  const vuelve = m => {
    const q = cue(), o = ojeadores().find(x => x.id === m.o); if (!o) return; const lv = o.lv, f = m.f, r = { id: C.uid(), d: hoy(), o: o.name, lv, t: m.t, f, L: [] }, ve = x => { const i = q.inf[x.p.id]; q.inf[x.p.id] = [Math.max(lv, i ? i[0] : 0), hoy()]; const v = x.c ? K.precio(x.p, x.c) : 0; r.L.push({ pid: x.p.id, c: x.c, v: K.lindo(v * (1 + R.f(-1, 1) * (6 - lv) * 0.04)) }); };
    if (m.t === 'ver') { const x = K.donde(f.pid); if (!x || x.c === yo()) return K.avisa(o.name, `${f.n} ya no está disponible. Volví sin informe.`, 0, 'dt-me:oje'); ve(x); }
    else if (m.t === 'juv') { const a = Math.min(3, 1 + (lv >= 3) + (lv >= 5)); for (let i = 0; i < a; i++) { const p = C.newPlayer({ name: C.nameFor(f.nat), age: R.int(15, 17), nat: f.nat, pos: R.wpick(['ARQ', 'DEF', 'MED', 'DEL'], z => z === 'ARQ' ? 1 : 3) }); K.afina(p); r.L.push({ j: p, v: Math.max(1e4, K.lindo(K.valor(p, yo()) * 0.3)) }); } }
    else { const niv = K.nivel(yo()), fut = f.que === 'fut', L = K.busca({ pos: f.pos, liga: f.liga, emax: f.emax, vmax: f.vmax }).filter(x => !x.p.loan && !(q.inf[x.p.id] && hoy() - q.inf[x.p.id][1] < 90) && (fut ? x.p.age <= 23 : x.p.ovr >= niv - 5)); /* los que harían falta, con el ojo de cada uno: el que sabe menos se equivoca más al elegir */ L.forEach(x => { x.u = (fut ? C.potOf(x.p) * 1.4 - x.p.age : x.p.ovr * 1.3 - Math.max(0, x.p.age - 27)) - Math.log2(1 + x.v / Math.max(1e6, K.puedo())) * 5 + R.f(-1, 1) * (6 - lv) * 3.5; }); L.sort((a, b) => b.u - a.u).slice(0, 2 + Math.ceil(lv / 2) + (lv >= 4)).forEach(ve); }
    if (!r.L.length) return K.avisa(o.name, 'No encontré a nadie que cumpla lo que pediste. Podés ampliar la búsqueda.', 0, 'dt-me:oje'); q.rep.unshift(r); if (q.rep.length > 12) q.rep.length = 12; const p = m.t !== 'juv' && K.donde(r.L[0].pid).p;
    K.avisa(o.name, m.t === 'juv' ? `Encontré ${r.L.length === 1 ? `a ${r.L[0].j.name}, un juvenil que quiere venir` : `${r.L.length} juveniles que quieren venir`} a la cantera.` : m.t === 'ver' ? `Ya tengo el informe de ${p.name}.` : `Terminé la búsqueda. El que más me gustó es ${p.name}, de ${p.age} años.`, 1, 'dt-me:oje');
  };
  /** Suma a la cantera un juvenil que encontró un ojeador. Sale del presupuesto de fichajes */
  K.traeJuv = id => { const q = cue(), r = q.rep.find(x => x.t === 'juv' && x.L.some(y => y.j.id === id)), x = r && r.L.find(y => y.j.id === id), a = acad(), p = x && x.j; if (!p) throw new Error('Ese juvenil ya no está disponible'); if (a.youth.length >= Tn.acadMax()) throw new Error('La cantera está llena. Primero tiene que salir alguno'); if (x.v > K.puedo()) throw new Error('No alcanza el presupuesto de fichajes'); K.mueve('Juveniles', -x.v, p.name); of().pre.f -= x.v; p.can = 1; a.youth.push(p); K.ent().o0[p.id] = p.ovr; r.L = r.L.filter(y => y !== x); if (!r.L.length) q.rep = q.rep.filter(y => y !== r); return p; };

  /* ================= Análisis del rival ================= */
  const partidosDe = id => K.torneos().flatMap(T => T.stages.flatMap(st => Object.values(st.M).filter(M => M.r && (M.h === id || M.a === id)).map(M => ({ T, M, d: K.diaDe(T, M) || 0, l: M.h === id ? 'h' : 'a' })))).sort((a, b) => b.d - a.d), moda = L => { const n = {}; L.forEach(x => { n[x] = (n[x] || 0) + 1; }); return Object.entries(n).sort((a, b) => b[1] - a[1]).map(x => [x[0], x[1] / L.length]); };
  /** El analista le pregunta al motor cómo saldría el rival, muchas veces: con más nivel mira más y acierta más. De ahí salen la formación, la actitud y la táctica */
  const espera = (x, q) => {
    const c = cue(), k = `${x.M.id}/${q}/${x.d === hoy() ? 1 : 0}`; if (c.ana && c.ana.k === k) return c.ana; const st = Tn.find(x.T, x.M.id).st, l = x.M.h === yo() ? 'a' : 'h', L = Array.from({ length: [0, 4, 8, 16, 30, 60][q] }, () => Tn.prepare(x.T, st, x.M, {})), T = L.map(s => s[l].tac || {}), o = { k, form: moda(L.map(s => s[l].form)), att: moda(L.map(s => s[l].att)), tac: Object.fromEntries(K.EJES.map(e => [e[0], Math.round(C.avg(T.map(t => t[e[0]] || 0)))]).concat(K.OPC.slice(0, 3).map(e => [e[0], moda(T.map(t => t[e[0]] || e[3]))[0][0]]))) };
    const f = L.filter(s => s[l].form === o.form[0][0]), v = {}; f.forEach(s => s[l].xi.forEach(id => { v[id] = (v[id] || 0) + 1; })); o.xi = f[0][l].xi.slice(); if (q >= 4) { const B = Object.entries(v).sort((a, b) => b[1] - a[1]).map(e => e[0]); o.xi = K.acomoda(Tn.sqOf(sis(), x.M[l]).players.filter(p => B.slice(0, 11).includes(p.id)), o.form[0][0]); }
    return c.ana = o;
  };
  /** Las chances de ganar, empatar y perder con mi táctica y mi once de ahora: juega el partido muchas veces. Se rehace solo si cambié algo */
  const chances = (x, q, e) => { const g = K.once(), k = JSON.stringify([K.tac(), g.form, g.xi]); if (e.pk === k) return; const st = Tn.find(x.T, x.M.id).st, n = [60, 120, 200][q - 3], w = [0, 0, 0]; for (let i = 0; i < n; i++) { const r = C.quickSim(Tn.prepare(x.T, st, x.M, {})), d = x.M.h === yo() ? r.hg - r.ag : r.ag - r.hg; w[d > 0 ? 0 : d ? 2 : 1]++; } e.pk = k; e.p = w.map(y => y / n); };
  /** Cambios que le convienen a mi táctica contra la suya: { tac, por: [motivo] }. Salen de los mismos cruces que usa el motor (rust/motor/src/tactica.rs) */
  const plan = (t, r, dif) => {
    const n = C.deep(t), por = [], v = k => n[k] || 0, pone = (o, m) => { if (Object.entries(o).some(([k, x]) => (n[k] || (k === 'con' ? 'mixto' : 0)) !== x)) { Object.assign(n, o); por.push(m); } };
    if (r.lin >= 1) pone({ con: 'largo', pos: Math.min(-1, v('pos')) }, 'Adelanta la defensa: los pelotazos a la espalda le hacen daño.'); if (r.pre >= 1) pone(Object.assign({ rit: Math.max(1, v('rit')) }, n.con === 'corto' ? { con: 'mixto' } : {}), 'Presiona arriba: conviene mover rápido la pelota y no salir en corto.'); if (r.anc <= -1) pone({ anc: Math.max(1, v('anc')) }, 'Se cierra por el medio: hay lugar por afuera.');
    if ((r.con === 'largo' || r.pos <= -1) && v('lin') > 0) pone({ lin: 0 }, 'Busca pelotazos a la espalda: con la línea adelantada le das ese espacio.'); if (r.rit >= 1 && n.mar === 'hombre') pone({ mar: 'mixta' }, 'Mueve rápido la pelota y complica la marca al hombre.'); if (dif <= -5 && v('men') > -1) pone({ men: -1 }, 'Es superior: conviene cuidarse más.'); return { tac: n, por };
  };
  /** Todo lo que se sabe del próximo rival. Lo que falta depende del nivel del analista: K.PUES.ana. corto = sin las chances, que tardan más */
  K.rival = corto => {
    const x = K.prox(); if (!x || car().libre || car().fin) return null; const q = K.nv('ana'), l = x.M.h === yo() ? 'a' : 'h', id = x.M[l], P = Tn.sqOf(sis(), id).players, H = partidosDe(id), o = { x, id, q, ult: H.slice(0, 5).map(h => { const r = h.M.r, a = h.l === 'h' ? [r.hg, r.ag] : [r.ag, r.hg]; return { T: h.T, r: h.l === 'h' ? h.M.a : h.M.h, l: h.l, gf: a[0], gc: a[1], x: a[0] > a[1] ? 'g' : a[0] < a[1] ? 'p' : 'e', M: h.M }; }), pj: H.length }, B = [].concat((sis().disc || {}).les || [], ((sis().disc || {}).sus || []).filter(e => !x.T.comp || e.k === x.T.comp)).filter(e => e.q > 0), fuera = new Set(B.map(e => e.p));
    if (!q) return o; const e = espera(x, q), rin = p => { const r = K.rinde(p.id, id); return Object.assign(r, { n: r.rn ? r.rt / r.rn : 0 }); }; o.e = e; o.fig = P.filter(p => !fuera.has(p.id)).map(p => { const r = rin(p); return { p, r, u: p.ovr + r.g * 0.7 + r.a * 0.5 + (r.n ? (r.n - 6.5) * 4 : 0) }; }).sort((a, b) => b.u - a.u).slice(0, 3); if (q < 2) return o;
    o.baj = P.filter(p => fuera.has(p.id)).sort((a, b) => b.ovr - a.ovr).slice(0, 5); const J = H.slice(0, 10), S = J.filter(h => h.M.r.stats), md = f => S.length ? C.avg(S.map(h => f(h.M.r.stats[h.l], h.M.r.stats[h.l === 'h' ? 'a' : 'h']))) : 0; if (J.length) o.pro = { gf: C.avg(J.map(h => h.l === 'h' ? h.M.r.hg : h.M.r.ag)), gc: C.avg(J.map(h => h.l === 'h' ? h.M.r.ag : h.M.r.hg)), t: md(a => a.shots), tc: md((a, b) => b.shots), pos: md(a => a.poss), n: J.length }; if (q < 3) return o; if (!corto) chances(x, q, e);
    const de = (L, i) => i.map(z => L.find(p => p.id === z)).filter(Boolean), g = K.once(), Y = K.plantel(), lin = (f, xi, L) => K.lineas(f, xi, L.filter(p => !xi.includes(p))); o.su = lin(e.form[0][0], de(P, e.xi), P); o.mi = lin(g.form, de(Y, g.xi), Y); const dif = K.nivel(yo()) - K.nivel(id); Object.assign(o, plan(K.tac(), e.tac, dif + (x.M.neutral ? 0 : l === 'a' ? 1 : -1))); if (q < 4) return o;
    const G = H.flatMap(h => (h.M.r.goals || []).map(z => ({ m: parseInt(z.min, 10) || 0, t: z.type, f: z.s === h.l }))), F = G.filter(z => z.f), D = G.filter(z => !z.f), pa = (L, f) => L.length ? L.filter(f).length / L.length : 0, PAR = ['penal', 'tirolibre', 'olimpico', 'cabeza'], casa = h => H.filter(z => z.l === h).map(z => z.M.r).reduce((a, r) => { const y = h === 'h' ? r.hg - r.ag : r.ag - r.hg; a[y > 0 ? 0 : y ? 2 : 1]++; return a; }, [0, 0, 0]); o.gol = { f: F.length, c: D.length, ft: pa(F, z => z.m > 75), ct: pa(D, z => z.m > 75), fp: pa(F, z => PAR.includes(z.t)), cp: pa(D, z => PAR.includes(z.t)), h: casa('h'), a: casa('a') }; return o;
  };

  /* ================= Un día ================= */
  const dia = () => {
    const q = cue(), h = hoy(), pas = K.opt('inv') === 'pas', V = q.mis.filter(m => m.d <= h); q.mis = q.mis.filter(m => m.d > h); V.forEach(vuelve); q.rep = q.rep.filter(r => h - r.d < (r.t === 'juv' ? 30 : 120)); if (K.de(h).d === 1) lista(q);
    if (pas) { if (K.de(h).d === 2) Object.keys(K.PUES).forEach(k => { if (k === 'oje' ? !ojeadores().length : !q.s[k]) { const x = q.cand.filter(y => y.k === k).sort((a, b) => b.lv - a.lv)[0]; if (x) try { K.contrata(x.id); } catch (e) { } } }); if (!car().fin) K.libres().forEach(o => K.manda(o.id, 'jug', { pos: K.necesita()[0].pos, que: 'ya', emax: 30 })); }
    const x = K.prox(); if (!pas && x && x.d === h + 1 && q.av !== x.M.id && K.nv('ana')) { q.av = x.M.id; const o = K.rival(1); K.avisa('Analista', `Mañana ${C.clubName(o.id)}. Esperamos un ${o.e.form[0][0]}${o.q >= 2 ? ` con ${C.ATT[o.e.att[0][0]].n.toLowerCase()}` : ''}. ${o.fig.length ? `Hay que cuidarse de ${o.fig[0].p.name}.` : ''}`, 0, 'dt-ri'); }
  };
  const pasa = K.pasa; K.pasa = function* () { const d = hoy(); if (!car().libre) cue(); yield* pasa(); if (hoy() !== d && !car().libre) dia(); };
  const pend = K.pendientes; K.pendientes = () => { const L = pend(); if (car().libre || K.opt('inv') === 'pas') return L; const q = cue(), v = Object.keys(K.PUES).filter(k => k === 'oje' ? !ojeadores().length : !q.s[k]), n = car().fin ? 0 : K.libres().length; if (v.length) L.push({ t: v.length === 1 ? `Falta un ${K.PUES[v[0]][0].toLowerCase()}` : `Faltan ${v.length} puestos en el cuerpo técnico`, ir: 'dt-of:cue' }); if (n) L.push({ t: n === 1 ? 'Un ojeador está sin misión' : `${n} ojeadores están sin misión`, ir: 'dt-me:oje' }); return L; };
  const cierra = K.cierra; K.cierra = () => { const r = cierra(), q = cue(), h = hoy(); Object.keys(q.inf).forEach(i => { if (h - q.inf[i][1] > 400) delete q.inf[i]; }); delete q.ana; lista(q); return r; };
})(globalThis.CLS);

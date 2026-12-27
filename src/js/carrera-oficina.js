/* Modo Carrera (DT): la oficina. Plata del club, directiva, objetivos, confianza, despido y cambio de club. Sin pantallas: están en carrera-gestion.js.
   Las cuentas de los demás clubes las lleva rust/motor/src/economia.rs una vez por año. Las del propio van mes a mes, con los mismos conceptos y proporciones. La caja es una sola: C.ecoOf(club).cash
     C.db.car.of = { base, pre: { f: fichajes, s: sueldos por año }, led: { i, x }, mes: [{ k, i, g, c }], mov: [{ d, c, v, t }], nm: meses cobrados, pz: { torneo: premio }, obj, conf, av, desde, cap0, obras, ofe, neg, rec, tr, fav, vet, ia, vn }
     C.db.car.libre = { d, m }: se quedó sin club y tiene que elegir otro antes de seguir */
(function (C) {
  'use strict';
  C.enMotor(C, 'wageRef', 'acadOf');
  const Tn = C.Tourn, K = C.Car, R = C.rnd, car = () => C.db.car, yo = () => C.db.car.club, sis = K.sis, eco = K.eco = (id = yo()) => C.ecoOf(C.club(id)), lindo = v => { const u = v >= 2e7 ? 1e6 : v >= 2e6 ? 1e5 : 1e4; return Math.round(v / u) * u; }; K.lindo = lindo;
  /** Número de 0 a 1 que siempre es el mismo para el mismo texto */
  K.fijo = t => { let h = 7; for (let i = 0; i < t.length; i++) h = Math.imul(h, 31) + t.charCodeAt(i) | 0; h = Math.imul(h ^ h >>> 15, 0x45d9f3b); return ((h ^ h >>> 13) >>> 0) % 1000 / 1000; };

  /* ================= Opciones ================= */
  /** Clave, nombre, elecciones y qué cambia. La primera de fábrica es la del medio */
  K.OPCS = [
    ['dif', 'Dificultad de los fichajes', [['facil', 'Fácil'], ['normal', 'Normal'], ['dificil', 'Difícil']], 'normal', 'Cambia lo que piden los clubes y los jugadores, y cuánto cuesta convencerlos.'],
    ['mer', 'Actividad del mercado', [['baja', 'Baja'], ['normal', 'Normal'], ['alta', 'Alta']], 'normal', 'Cambia cuántos pases hacen los otros clubes y cuántas ofertas te llegan.'],
    ['dir', 'Exigencia de la directiva', [['baja', 'Baja'], ['normal', 'Normal'], ['alta', 'Alta']], 'normal', 'Cambia los objetivos y cuánto pesa cada mal resultado.'],
    ['eco', 'Economía', [['relajada', 'Relajada'], ['realista', 'Realista'], ['estricta', 'Estricta']], 'realista', 'Cambia los ingresos y qué parte de la plata te dejan usar.'],
    ['evo', 'Evolución de los jugadores', [['lenta', 'Lenta'], ['normal', 'Normal'], ['rapida', 'Rápida']], 'normal', 'Cambia lo que mejoran por año los jóvenes de todos los clubes.'],
    ['juv', 'Juveniles que aparecen', [['baja', 'Pocos'], ['normal', 'Normales'], ['alta', 'Muchos']], 'normal', 'Cambia cuántos llegan a las canteras cada temporada y qué tan buenos son.'],
    ['inv', 'Cuánto te ocupás del día a día', [['pas', 'Lo hace el asistente'], ['asi', 'El asistente propone'], ['man', 'Lo decido todo']], 'asi', 'Si lo hace el asistente, arma los entrenamientos, el once y contesta al plantel. Si decidís todo, los días sin plan repiten la semana anterior.']
  ];
  const opt = K.opt = k => car().opt[k] || K.OPCS.find(o => o[0] === k)[3], KE = { relajada: 1.12, realista: 1, estricta: 0.93 }, KD = { baja: 0.6, normal: 0.95, alta: 1.2 };
  K.ponOpt = (k, v) => { car().opt[k] = v; Object.assign(C.db.set, { mktK: { baja: 20, normal: 50, alta: 90 }[opt('mer')], youthK: { lenta: 1.3, normal: 2, rapida: 2.8 }[opt('evo')], youthN: { baja: 25, normal: 50, alta: 80 }[opt('juv')], youthQ: { baja: 35, normal: 50, alta: 65 }[opt('juv')] }); };

  /* ================= Abrir la oficina ================= */
  /** Las carreras de las entregas 1 y 2 no tenían economía: se les arma la primera vez que hace falta */
  const of = K.oficina = () => {
    const c = car(); if (c.of) return c.of; const s = sis(); Object.assign(s, { eco: true, autoSpon: true, autoAcad: true, autoFree: false, market: false, mio: c.club }); Tn.ecoSeed(s, true); Tn.ecoSeed(s, true); /* la primera crea las cuentas y la segunda las da por definitivas; si no, se rehacen al empezar la temporada siguiente */ K.OPCS.forEach(o => { if (!c.opt[o[0]]) c.opt[o[0]] = o[3]; }); K.ponOpt('mer', opt('mer')); c.dt.gas = c.dt.gas || 0; c.dt.ven = c.dt.ven || 0; let nm = 0; for (let d = c.ini - 27; d <= c.hoy; d++) if (K.de(d).d === 1) nm++;
    c.of = { conf: 60, vet: {}, fav: [] }; const e = eco(), piso = Math.max(C.wageRef(e.rep) * 1.2, K.masaSal() * 1.2) * { relajada: 1.2, realista: 0.8, estricta: 0.5 }[opt('eco')]; if (e.cash < piso) e.cash = Math.round(piso); K.plantel().filter(p => C.ctrOf(p) <= 1).sort((a, b) => a.ovr - b.ovr).slice(5).forEach(p => { p.ctr = 2; }); /* el club elegido arranca con algo de margen */ toma(); c.of.nm = Math.min(12, nm); return c.of;
  };
  /** Deja la oficina lista para el club que dirige: al empezar la carrera y al cambiar de club */
  const toma = () => {
    const c = car(), o = c.of, s = sis(), k = C.club(yo()), e = eco(); s.mio = yo(); if (!e.sponsors.length) Tn.sponsorOffers(s).filter(x => x.id === yo() && !x.st).sort((a, b) => b.amt - a.amt).slice(0, 2).forEach(x => Tn.sponsorSign(s, x)); K.plantel().forEach(p => { if (!p.sal) p.sal = C.pSal(p); C.ctrOf(p); });
    Object.assign(o, { base: Math.max(C.wageRef(e.rep) * 1.2, K.masaSal() * 1.2), led: { i: {}, x: {} }, mes: [], mov: [], nm: 0, pz: {}, av: 0, desde: c.dt.tot.pj, cap0: Math.max(1000, (k.stadium || {}).cap || 1000), obras: [], ofe: [], neg: [], rec: [], tr: {}, ia: o.ia || [] }); presupuestos(); objetivos();
  };

  /* ================= Plata ================= */
  /** Sueldo por año de un jugador: el que firmó o, si no tiene uno acordado, el que le corresponde */
  K.sueldo = p => p.sal || C.pSal(p);
  /** Lo que paga el club por él: de un préstamo, solo su parte */
  K.costo = p => K.sueldo(p) * (p.loan ? (p.loan.s == null ? 100 : p.loan.s) / 100 : 1);
  /** Los míos que están a préstamo en otro club: [{ p, club }] */
  K.cedidos = () => Tn.clubIds(sis()).flatMap(id => id === yo() ? [] : Tn.sqOf(sis(), id).players.filter(p => p.loan && p.loan.from === yo()).map(p => ({ p, club: id })));
  K.masaSal = () => K.plantel().reduce((a, p) => a + K.costo(p), 0) + K.cedidos().reduce((a, x) => a + K.sueldo(x.p) * (1 - (x.p.loan.s == null ? 100 : x.p.loan.s) / 100), 0);
  /** Anota un movimiento que ya pasó por la caja */
  const anota = K.anota = (con, v, t, junto) => {
    const o = of(), h = K.de(car().hoy), k = h.a * 12 + h.m, q = o.led[v < 0 ? 'x' : 'i']; if (!Math.round(v)) return; q[con] = (q[con] || 0) + Math.abs(v); let m = o.mes[o.mes.length - 1]; if (!m || m.k !== k) { o.mes.push(m = { k, i: 0, g: 0, c: 0 }); if (o.mes.length > 36) o.mes.shift(); } m[v < 0 ? 'g' : 'i'] += Math.abs(v); m.c = eco().cash;
    if (!junto) o.mov.unshift({ d: car().hoy, c: con, v: Math.round(v), t }); if (o.mov.length > 200) o.mov.length = 200;
  };
  const mueve = K.mueve = (con, v, t, junto) => { const e = eco(); e.cash = Math.round(e.cash + v); e.debt = Math.max(0, -e.cash); anota(con, v, t, junto); };
  /** Lo que tengo para gastar en fichajes ahora: el presupuesto que dio la directiva, si está en la caja */
  K.puedo = () => { const o = of(); return eco().ban ? 0 : Math.max(0, Math.min(o.pre.f, eco().cash)); };
  /** Presupuestos de la temporada, según la caja, la economía elegida y la identidad del club */
  const presupuestos = () => {
    const o = of(), w = K.masaSal(), k = opt('eco'), i = K.identidad().k, caja = eco().cash; o.pre = { f: lindo(C.clamp((caja - w * 0.12) * { relajada: 0.9, realista: 0.65, estricta: 0.45 }[k] * ({ vendedor: 0.8, gigante: 1.1 }[i] || 1) + (caja > 0 ? o.base * { relajada: 0.08, realista: 0.04, estricta: 0 }[k] : 0), 0, Math.max(0, caja))), s: lindo(Math.max(w * { relajada: 1.12, realista: 1.06, estricta: 1.01 }[k], o.base * { relajada: 0.94, realista: 0.84, estricta: 0.76 }[k])) }; o.pre.f0 = o.pre.f;
  };
  /** Pasa plata entre el presupuesto de fichajes y el de sueldos. v > 0 = a sueldos */
  K.pasaPlata = v => { const o = of(); v = Math.round(+v); if (!v) return; if (v > 0 && v > o.pre.f) throw new Error('No te queda tanto para fichajes'); if (v < 0 && o.pre.s + v < K.masaSal()) throw new Error('Con ese recorte no alcanza para los sueldos que ya pagás'); o.pre.f -= v; o.pre.s += v; };
  /** Ingresos y gastos fijos: van el primero de cada mes, doce por temporada */
  const mes = () => {
    const o = of(); if (o.nm >= 12) return; o.nm++; const b = o.base / 12, ke = KE[opt('eco')], k = C.club(yo()), a = C.acadOf(k), e = eco(), sp = (e.sponsors || []).reduce((t, x) => t + x.amt, 0) / 12, w = K.masaSal() / 12, antes = e.cash; let ing = 0; const i = (c, v) => { ing += v; mueve(c, v * ke, '', 1); }, g = (c, v) => mueve(c, -v, '', 1);
    i('Cuotas de socios', b * 0.1); i('Derechos de televisión', b * 0.28); i('Patrocinios', sp + Math.max(0, b * 0.3 - sp) * 0.75); i('Publicidad', b * 0.05); i('Camisetas', b * 0.06);
    g('Sueldos de jugadores', w); g('Cuerpo técnico', b * (0.005 + 0.003 * ((k.coach || {}).exp || 3)) + K.sueldoCuerpo() / 12); g('Mantenimiento del estadio', b * 0.025); g('Operaciones y viajes', b * 0.03); g('Cantera', b * (0.004 + a.lv * 0.0013)); g('Gastos médicos', w * 0.012); g('Impuestos', ing * ke * 0.03);
    o.mov.unshift({ d: car().hoy, c: 'Resultado del mes', v: e.cash - antes, t: 'Ingresos fijos menos sueldos y mantenimiento' });
    const n = eco().cash; if (n < 0) { e.ban = n < -o.base * 0.12; if (antes >= 0) K.avisa('Directiva', 'La caja quedó en rojo. Si no vendés o bajás sueldos, la federación nos va a prohibir fichar.', 1, 'dt-of:plata'); else sube(-2); } else e.ban = false;
  };
  /** Recaudación de un partido de local */
  const taquilla = (T, M) => { const o = of(), a = M.r.att; if (M.neutral || !a) return; const l = K.ligaDe(yo()), t = l && Tn.sysTourn(sis(), l.id), n = t ? Math.max(8, Object.values(t.stages[0].M).filter(m => m.h === yo()).length) : 15; mueve('Entradas', o.base * 0.23 / n * KE[opt('eco')] * C.clamp((a.tot == null ? +a || 0 : a.tot) / (o.cap0 * 0.62), 0.3, 2), `${T.name}: ${C.clubName(M.a)}`); };
  /** Premio por cómo terminó un torneo. Es el del Campeonato libre: el que se eligió para la competición o una parte de lo que ingresan sus clubes */
  const premio = T => {
    const o = of(), c = sis().comps.find(x => x.id === T.comp); if (!c || o.pz[T.id] != null || !T.teams.includes(yo())) return; const r = K.puesto(T, yo()), n = T.teams.length, w = C.avg(T.teams.map(i => C.wageRef(eco(i).rep))) * 1.2 * (/^liga/.test(c.tipo) ? 1 : 0.5), da = (k, d) => c.prize && c.prize[k] != null ? c.prize[k] * 1e6 : w * d;
    const v = Math.round(r === 1 ? da('champ', 0.1) : r === 2 ? da('p2', 0.06) : r === 3 ? da('p3', 0.04) : da('base', 0.02) * (1 - r / n)); o.pz[T.id] = v; if (v > 0) mueve('Premios', v, `${T.name}: ${r === 1 ? 'campeón' : `${r}.º`}`); if (r === 1) K.plantel().forEach(p => { if (p.bon) mueve('Premios al plantel', -p.bon, `${p.name}, por el título`); });
  };
  /** El balance de la temporada en palabras y números: { i, x, inc, exp, bal } */
  K.balanceAnio = (l = of().led) => { const s = o => Object.values(o).reduce((a, b) => a + b, 0), inc = s(l.i), exp = s(l.x); return { i: l.i, x: l.x, inc, exp, bal: inc - exp }; };

  /* ================= Obras ================= */
  K.costoEstadio = () => lindo(of().base * 0.1); K.costoCantera = () => C.E('acadCost', C.acadOf(C.club(yo())).lv);
  const aprueba = v => { if (of().conf < 35) throw new Error('La directiva no aprueba obras mientras no confíe en vos'); if (eco().cash < v * 1.25) throw new Error('La directiva no lo aprueba: dejaría la caja demasiado justa'); };
  K.ampliaEstadio = () => { const o = of(), v = K.costoEstadio(), k = C.club(yo()); if (o.obras.length) throw new Error('Ya hay una obra en marcha'); if (!k.stadium || k.stadium.cap >= 120000) throw new Error('El estadio no se puede ampliar más'); aprueba(v); mueve('Obras', -v, 'Ampliación del estadio'); o.pre.f = Math.min(o.pre.f, Math.max(0, eco().cash)); o.obras.push({ k: 'est', d: car().hoy + 120 }); };
  K.costoCentro = () => lindo(of().base * 0.018 * Math.pow(1.22, K.centro())); K.mejoraCentro = () => { const v = K.costoCentro(); if (K.centro() >= 10) throw new Error('El centro de entrenamiento ya está al máximo'); aprueba(v); C.club(yo()).cen = K.centro() + 1; mueve('Obras', -v, `Centro de entrenamiento de nivel ${K.centro()}`); of().pre.f = Math.min(of().pre.f, Math.max(0, eco().cash)); };
  K.mejoraCantera = () => { const a = C.acadOf(C.club(yo())), v = K.costoCantera(); if (a.lv >= 15) throw new Error('La cantera ya está al máximo'); aprueba(v); const x = Tn.invest(sis(), yo(), true); if (!x) throw new Error('No se pudo invertir'); anota('Obras', -x, `Cantera de nivel ${a.lv}`); of().pre.f = Math.min(of().pre.f, Math.max(0, eco().cash)); };
  const obras = () => { const o = of(); o.obras = o.obras.filter(x => { if (x.d > car().hoy) return true; const st = C.club(yo()).stadium, era = st.cap; st.cap = Math.min(120000, Math.round(era * 1.1 / 100) * 100); K.avisa('Directiva', `Terminó la ampliación del estadio: pasa de ${era.toLocaleString('es-AR')} a ${st.cap.toLocaleString('es-AR')} lugares.`, 0, 'dt-of:plata'); return false; }); };

  /* ================= Identidad ================= */
  /** Tamaño de cada club, de 0 a 1. Se guarda por día porque sale de todos los planteles */
  let tm = null; const tam = K.tam = id => { const c = car(), s = sis(); if (!tm || tm.c !== c || tm.d !== c.hoy || tm.y !== yo()) tm = { c, d: c.hoy, y: yo(), m: Tn.sizeMap(s) }; const v = tm.m[id]; return v == null || !Number.isFinite(v) ? 0.5 : v; };
  /** Media de los catorce mejores de un club */
  K.nivel = id => { const L = Tn.sqOf(sis(), id).players.map(p => p.ovr).sort((a, b) => b - a).slice(0, 14); return L.length ? C.avg(L) : 0; };
  const IDE = { gigante: ['Gigante', 'Acá se espera pelear todos los títulos. A la gente le gustan las figuras.'], cantera: ['Club de cantera', 'La gente quiere ver a los chicos del club. Los fichajes de más de 30 años no caen bien.'], vendedor: ['Club vendedor', 'Vive de comprar barato y vender bien. La directiva mira el balance.'], modesto: ['Club modesto', 'Con recursos justos, lo importante es mantener la categoría y las cuentas.'], estable: ['Club estable', 'Busca crecer de a poco, sin sobresaltos.'] };
  /** Cómo es un club. Influye en los objetivos, los presupuestos y lo que pide por sus jugadores */
  K.identidad = (id = yo()) => { const t = tam(id), lv = C.acadOf(C.club(id)).lv, k = t >= 0.85 ? 'gigante' : lv >= 11 ? 'cantera' : t < 0.2 ? 'modesto' : K.fijo(id) < 0.35 ? 'vendedor' : 'estable'; return { k, n: IDE[k][0], t: IDE[k][1] }; };

  /* ================= Directiva ================= */
  /** Cambia la confianza. Lo malo pesa según la exigencia elegida */
  const sube = K.confia = d => { const o = of(); o.conf = Math.round(C.clamp(o.conf + (d < 0 ? d * KD[opt('dir')] : d), 0, 100) * 10) / 10; };
  K.confTxt = v => v >= 80 ? 'Plena' : v >= 60 ? 'Buena' : v >= 40 ? 'Normal' : v >= 25 ? 'Baja' : 'En la cuerda floja';
  const RONDAS = { 1: 'Salir campeón', 2: 'Llegar a la final', 4: 'Llegar a semifinales', 8: 'Llegar a cuartos de final', 16: 'Llegar a octavos de final' };
  /** Lo que pide la directiva esta temporada: la liga pesa más, después una copa, las cuentas y algo propio de cada club */
  const objetivos = () => {
    const o = of(), s = sis(), L = [], d = { baja: 0.15, normal: 0.04, alta: -0.06 }[opt('dir')], rk = T => T.teams.slice().sort((a, b) => K.nivel(b) - K.nivel(a)).indexOf(yo()) + 1, l = K.ligaDe(yo()), t = l && Tn.sysTourn(s, l.id);
    if (t) { const n = t.teams.length, baja = s.links.filter(x => x.type === 'desc' && x.from === l.id).reduce((a, x) => a + (+x.n || 0), 0); let m = C.clamp(Math.round(rk(t) + n * d), 1, n - 1); if (t.played > n * 2) m = Math.max(m, Math.round((m + K.puesto(t, yo())) / 2)); if (m > n - baja) m = n - baja; L.push({ k: 'liga', c: l.id, n: m, w: 20, t: m === 1 ? `Ganar ${l.name}` : m === n - baja && baja ? `Mantener la categoría en ${l.name}` : `Terminar entre los ${m} primeros de ${l.name}` }); }
    const cop = K.torneos().filter(T => T.comp && !T.done && T.teams.includes(yo()) && !/^liga/.test((s.comps.find(c => c.id === T.comp) || {}).tipo || '')).sort((a, b) => ((s.comps.find(c => c.id === b.comp) || {}).imp || 0) - ((s.comps.find(c => c.id === a.comp) || {}).imp || 0))[0];
    if (cop) { const n = cop.teams.length, q = [1, 2, 4, 8, 16].find(x => x >= rk(cop) * (opt('dir') === 'alta' ? 0.7 : opt('dir') === 'baja' ? 1.8 : 1.1)); if (q && q <= n / 2) L.push({ k: 'copa', c: cop.comp, n: q, w: 9, t: `${RONDAS[q]}${q === 1 ? ' de' : ' en'} ${cop.name}` }); }
    L.push({ k: 'caja', w: 8, t: 'Terminar la temporada sin deudas' }); const i = K.identidad().k; if (i === 'cantera') L.push({ k: 'sub', n: 2, w: 7, t: 'Que dos jugadores de hasta 21 años jueguen 8 partidos o más' }); if (i === 'vendedor') { const v = lindo(o.base * 0.15); L.push({ k: 'ventas', n: v, w: 7, t: `Recaudar ${C.money(v)} con ventas` }); } o.obj = L;
  };
  /** Cómo va un objetivo: { ok, t } */
  K.vaObj = o => {
    const s = sis(), T = o.c && Tn.sysTourn(s, o.c), O = of(); if (o.k === 'liga') { if (!T || !T.played) return { ok: null, t: 'Todavía no empezó' }; const n = K.puesto(T, yo()); return { ok: n <= o.n, t: T.done ? `Terminaste ${n}.º` : `Vas ${n}.º` }; }
    if (o.k === 'copa') { if (!T) return { ok: null, t: 'Todavía no empezó' }; const n = K.puesto(T, yo()); return T.done ? { ok: n <= o.n, t: n === 1 ? 'Campeón' : `Terminaste ${n}.º` } : { ok: null, t: 'En juego' }; }
    if (o.k === 'caja') return { ok: eco().cash >= 0, t: `Caja: ${C.money(eco().cash)}` }; if (o.k === 'ventas') { const v = O.led.i['Venta de jugadores'] || 0; return { ok: v >= o.n, t: `Llevás ${C.money(v)}` }; }
    const pj = {}; K.torneos().forEach(t => Object.entries(t.stats).forEach(([id, r]) => { if (r.c === yo()) pj[id] = (pj[id] || 0) + r.pj; })); const n = K.plantel().filter(p => p.age <= 21 && pj[p.id] >= 8).length; return { ok: n >= o.n, t: `Van ${n}` };
  };
  /** Después de cada partido: cuenta el resultado contra lo que se esperaba */
  const juzga = (M, l) => {
    const c = car(), o = of(), r = M.r, riv = l === 'h' ? M.a : M.h, x = r.w ? r.w === l ? 1 : 0 : r.hg === r.ag ? 0.5 : (r.hg > r.ag) === (l === 'h') ? 1 : 0, d = K.nivel(yo()) - K.nivel(riv) + (M.neutral ? 0 : l === 'h' ? 2 : -2), e = 1 / (1 + Math.pow(10, -d / 26)); sube((x - e) * 5); c.dt.rep = C.clamp(c.dt.rep + (x - e) * 0.35, 1, 100);
    if (o.conf >= 45) o.av = 0; if (o.conf < 30 && !o.av) { o.av = 1; K.avisa('Directiva', 'Los resultados no son los que esperábamos. Si esto no mejora, vamos a tener que buscar otro técnico.', 1, 'dt-of'); } else if (o.conf <= 12 && o.av && c.dt.tot.pj - o.desde >= 8) sinClub('La directiva decidió despedirte por los resultados.', 1);
  };
  /** Una vez por mes la directiva mira la tabla, y a veces llama otro club */
  const reunion = () => {
    const o = of(), c = car(), q = o.obj.find(x => x.k === 'liga'), T = q && Tn.sysTourn(sis(), q.c); if (T && T.played && !T.done && c.act.pj >= 5) sube(C.clamp((q.n - K.puesto(T, yo())) * 0.5, -2, 3)); if (c.dt.tot.pj - o.desde >= 12 && o.conf >= 50 && R.chance(0.08)) llaman(1);
  };
  /** Al terminar la temporada: la directiva repasa los objetivos */
  const repasa = () => {
    const c = car(), o = of(), L = o.obj.map(x => Object.assign({}, x, K.vaObj(x))); K.torneos().forEach(premio); L.forEach(x => { if (x.ok == null) return; sube(x.ok ? x.w : -x.w); c.dt.rep = C.clamp(c.dt.rep + (x.ok ? x.w : -x.w) * 0.15, 1, 100); }); const n = L.filter(x => x.ok).length, camp = K.torneos().filter(T => T.comp && T.champion === yo()).length; c.dt.rep = C.clamp(c.dt.rep + camp * 4, 1, 100); if (camp) sube(camp * 8); o.res = L.map(x => ({ t: o.obj.find(y => y.k === x.k).t, ok: x.ok, r: x.t }));
    K.avisa('Directiva', `Cumpliste ${n} de ${L.length} objetivos. La confianza en vos es ${K.confTxt(o.conf).toLowerCase()}.`, 1, 'dt-of'); if (o.conf < 20 && c.dt.tot.pj - o.desde >= 8) sinClub('La directiva decidió no seguir con vos la próxima temporada.', 1); else if (o.conf >= 45) llaman(R.int(0, 2) + (camp ? 1 : 0));
  };

  /* ================= Otros clubes ================= */
  /** Clubes que llamarían a este técnico: los de su nivel y, si se quedó sin trabajo, los que haya */
  const interesados = (n, fuerza) => {
    const c = car(), o = of(), rep = c.dt.rep, L = Tn.clubIds(sis()).filter(i => i !== yo() && K.ligaDe(i) && !o.ofe.some(x => x.id === i)).map(i => ({ i, t: tam(i) * 100 })), bien = L.filter(x => x.t <= rep + 10 && x.t >= rep - 35 && (fuerza || x.t > tam(yo()) * 100 - 5)), out = []; while (out.length < n && bien.length) { const x = R.wpick(bien, y => 1 + y.t / 25); bien.splice(bien.indexOf(x), 1); out.push(x.i); }
    if (fuerza) L.filter(x => !out.includes(x.i)).sort((a, b) => Math.abs(a.t - rep + 15) - Math.abs(b.t - rep + 15)).slice(0, Math.max(0, n - out.length)).forEach(x => out.push(x.i)); return out;
  };
  const llaman = n => { const o = of(); interesados(n).forEach(i => { o.ofe.push({ id: i, d: car().hoy + 21 }); K.avisa('Representante', `${C.clubName(i)} te quiere como técnico. Tenés tres semanas para contestar.`, 1, 'dt-of:clubes'); }); };
  const sinClub = (m, echado) => { const c = car(), o = of(); if (c.libre) return; c.libre = { d: c.hoy, m, e: echado ? 1 : 0 }; if (echado) { c.dt.rep = C.clamp(c.dt.rep - 6, 1, 100); c.dt.desp = (c.dt.desp || 0) + 1; } K.avisa('Directiva', m, 1, 'dt-of'); o.ofe = []; o.ofe = interesados(3, true).map(id => ({ id, d: 0 })); };
  K.renuncia = () => { if (car().libre) return; sinClub('Renunciaste a tu cargo.', 0); };
  /** Sin club, espera otras propuestas. Cada espera cuesta un poco de reputación */
  K.otrasOfertas = () => { const c = car(), o = of(); if (!c.libre) return; c.dt.rep = C.clamp(c.dt.rep - 2, 1, 100); const era = o.ofe.map(x => x.id); o.ofe = interesados(3, true).filter(i => !era.includes(i)).map(id => ({ id, d: 0 })); };
  /** Pasa a dirigir otro club. La trayectoria, los títulos y la reputación siguen */
  K.cambia = id => {
    const c = car(), s = sis(), o = of(), de = yo(), a = C.club(de), b = C.club(id); if (!b || id === de || !o.ofe.some(x => x.id === id)) throw new Error('Ese club ya no te busca'); const tor = K.torneos().filter(T => T.comp && T.teams.includes(de)).map(T => ({ n: T.name, tipo: (s.comps.find(x => x.id === T.comp) || {}).tipo, pos: K.puesto(T, de), de: T.teams.length, champ: T.champion, cn: T.champion ? C.clubName(T.champion) : '' }));
    if (c.act.pj) c.hist.push(Object.assign({ t: K.nomTemp(), club: de, cn: a.name, tor, camp: [], parte: 1 }, C.deep(c.act))); c.act = { pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0, ult: [] }; K.plantel().forEach(p => { delete p.sal; delete p.bon; });
    const mio = (s.coaches || {})[de], otro = (s.coaches || {})[id] || b.coach; s.coaches = Object.assign(s.coaches || {}, { [id]: mio, [de]: C.deep(otro) }); a.autoSubs = true; delete a.fijo; if (s.gala) { delete s.gala[de]; delete s.gala[id]; } c.club = id; Object.assign(c, { tac: {}, rol: {}, mor: {}, uso: {}, quejas: {} }); delete c.libre; const u = c.dt.clubes[c.dt.clubes.length - 1]; if (u) u.hasta = c.temp; c.dt.clubes.push({ id, n: b.name, desde: c.temp });
    o.conf = 60; toma(); let nm = 0; for (let d = c.ini - 27; d <= c.hoy; d++) if (K.de(d).d === 1) nm++; o.nm = Math.min(12, nm); K.once(); K.roles(); K.dorsales(); K.ayuda(c.opt.ayuda); const p = K.prox(); K.avisa('Directiva', `Bienvenido a ${b.name}.${p ? ` Tu primer partido es el ${K.txt(p.d)} contra ${C.clubName(p.M.h === id ? p.M.a : p.M.h)}.` : ''}`, 0, 'dt-of');
  };

  /* ================= Enganches con el resto de la carrera ================= */
  const tras = K.tras; K.tras = (T, M, sm) => { tras(T, M, sm); const y = yo(), l = M.h === y ? 'h' : M.a === y ? 'a' : null; if (l) { of(); if (l === 'h') taquilla(T, M); juzga(M, l); } if (T.done) premio(T); };
  const pasa = K.pasa; K.pasa = function* () {
    const c = car(); if (c.libre) throw new Error('Primero elegí tu próximo club'); const o = of(), h = c.hoy, fin = c.fin; yield* pasa(); if (c.hoy === h) return; o.ofe = o.ofe.filter(x => x.d >= c.hoy); if (K.de(c.hoy).d === 1) { mes(); reunion(); } obras(); if (c.fin && !fin) repasa();
  };
  const avanza = K.avanza; K.avanza = function* (uno) { if (car().libre) return 'libre'; const r = yield* avanza(uno); return car().libre ? 'libre' : r; };
  const cierra = K.cierra; K.cierra = () => {
    const c = car(), o = of(), s = sis(); if (c.libre) throw new Error('Primero elegí tu próximo club'); if (!c.fin) return cierra(); const sin = c.dt.tot.pj === o.desde, asc = c.dt.asc, desc = c.dt.desc; K.torneos().forEach(premio); while (o.nm < 12) mes(); K.antesDeCerrar();
    const e = eco(), b = K.balanceAnio(), T = (l => l && Tn.sysTourn(s, l.id))(K.ligaDe(yo())), n = T ? T.teams.length : 2, mer = T ? 1 - (K.puesto(T, yo()) - 1) / Math.max(1, n - 1) : 0.5, te = s.season; e.last = { s: te, inc: Math.round(b.inc), exp: Math.round(b.exp), bal: Math.round(b.bal), i: b.i, x: b.x }; (e.hist = e.hist || []).push({ s: te, inc: e.last.inc, exp: e.last.exp, bal: e.last.bal, cash: e.cash, t: K.nomTemp() }); if (e.hist.length > 60) e.hist.shift(); e.yr = { sales: 0, buys: 0, acad: 0 };
    const w0 = C.wageRef(e.rep); e.rep += (K.nivel(yo()) + (mer - 0.5) * 4 - e.rep) * (tam(yo()) > 0.7 ? 0.14 : 0.22); e.status = e.cash < 0 ? 'warn' : 'ok'; o.base = Math.max(o.base * 0.5, o.base * C.wageRef(e.rep) / w0 * (0.97 + 0.06 * mer)); const caja = e.cash;
    const log = cierra(); if (sin) { c.dt.asc = asc; c.dt.desc = desc; if (c.hist.length > 1 && !c.hist[c.hist.length - 1].pj) c.hist.pop(); } (s.bank || []).slice().forEach(i => { if (i !== yo()) C.E('bankrupt', s, i, 0); }); s.bank = [];
    Object.assign(o, { led: { i: {}, x: {} }, mov: [], nm: 0, pz: {}, neg: [], rec: [] }); if (e.cash !== caja) anota('Venta de jugadores', e.cash - caja, 'Opción de compra de un cedido'); o.cap0 = Math.max(1000, (C.club(yo()).stadium || {}).cap || 1000); o.conf = Math.round((o.conf * 0.7 + 60 * 0.3) * 10) / 10; o.av = 0; tm = null; K.despuesDeCerrar(); presupuestos(); objetivos();
    K.avisa('Directiva', `Para esta temporada tenés ${C.money(o.pre.f)} para fichajes y ${C.money(o.pre.s)} por año para sueldos. Los objetivos ya están en la oficina.`, 0, 'dt-of'); return log;
  };
})(globalThis.CLS);

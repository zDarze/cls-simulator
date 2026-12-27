/* Modo Carrera (DT): el día a día. Entrenamientos, estado físico, riesgo y recuperación de lesiones, crecimiento, vestuario y cantera. Sin pantallas: están en carrera-entrena.js.
   Se guarda en C.db.car.en, y se arma de nuevo al cambiar de club:
     enf = enfoque de la semana   man = { día: [sesión, sesión] } lo que eligió el técnico   ind = { jugador: 'a' | 'd' | 'p' | 'f' }   desc = { jugador: 1 } no entrena
     fis = { jugador: estado físico, 0 a 100 }   pr = { jugador: parte de un punto de media que lleva ganada }   o0 = { jugador: media al empezar la temporada }   vu = { jugador: [hasta qué día, cuánto multiplica el riesgo] }
     hj = { jugador: { t: temporadas en el club, pj, g } }   ch = [{ id, pid, k, d }] charlas pendientes   pm = { jugador: { d: hasta, j: partidos } } minutos prometidos   cu = { jugador: día de su última charla }
     fam = cuánto conoce el equipo la táctica, 0 a 100   par = { jugador: [rendimiento, gasto, riesgo] } lo que lee el motor
   Un jugador lleva at = [ataque, defensa, pase] que ganó entrenando, can = 1 si salió de la cantera y ret = 1 si anunció que se retira. El cansancio es el de siempre: s.can = { jugador: [cansancio, día] } */
(function (C) {
  'use strict';
  const Tn = C.Tourn, K = C.Car, R = C.rnd, E = C.E, car = () => C.db.car, yo = () => C.db.car.club, sis = K.sis, of = K.oficina, eco = K.eco, cl = C.clamp, P = () => K.plantel(), por = id => P().find(p => p.id === id), red = (x, n) => Math.round(x * n) / n;

  /* ================= Sesiones ================= */
  /** Clave: nombre, cuánto cansa, cuánto suma al crecimiento, cuánto al estado físico, a qué atributo ayuda y a quién le sirve más */
  const SES = K.SES = {
    '': { n: 'Descanso', c: 0, w: 0, f: 0 }, gen: { n: 'General', c: 2, w: 1, f: 0.6, d: 'Un poco de todo.' }, ata: { n: 'Ataque', c: 2.4, w: 0.9, f: 0.4, at: [1, 0, 0], pos: 'DEL', d: 'Mejora el ataque.' }, def: { n: 'Defensa', c: 2.4, w: 0.9, f: 0.4, at: [0, 1, 0], pos: 'DEF ARQ', d: 'Mejora la defensa.' },
    med: { n: 'Mediocampo', c: 2.4, w: 0.9, f: 0.4, at: [0, 0.5, 0.5], pos: 'MED', d: 'Mejora la defensa y el pase, la mitad cada uno.' }, pas: { n: 'Pases', c: 1.8, w: 0.9, f: 0.3, at: [0, 0, 1], pos: 'MED', d: 'Mejora el pase.' }, fis: { n: 'Preparación física', c: 3.6, w: 0.4, f: 1.7, d: 'Sube el estado físico: se cansan menos en los partidos y se lesionan menos. Es la que más cansa hoy.' },
    tac: { n: 'Táctica', c: 1.2, w: 0.5, f: 0.1, d: 'El equipo conoce mejor tu planteo y rinde más.' }, rec: { n: 'Recuperación', c: 0, w: 0, f: 0.1, d: 'Baja el cansancio. Ideal el día después de un partido.' }
  };
  /** Enfoques de la semana: con qué sesiones los llena el asistente los días sin nada especial */
  const ENF = K.ENF = {
    equ: ['Equilibrado', 'Un poco de cada cosa.', [['gen', ''], ['ata', 'pas'], ['fis', ''], ['def', 'med'], ['tac', 'gen']]], ata: ['Atacar mejor', 'Más definición y juego ofensivo.', [['ata', 'gen'], ['ata', 'pas'], ['fis', ''], ['ata', 'tac']]], def: ['Defender mejor', 'Más trabajo defensivo.', [['def', 'gen'], ['def', 'med'], ['fis', ''], ['def', 'tac']]],
    med: ['Tener la pelota', 'Pases y mediocampo.', [['pas', 'gen'], ['med', 'pas'], ['fis', ''], ['med', 'tac']]], fis: ['Ponerse a punto', 'Mucho físico. Cansa más.', [['fis', 'gen'], ['fis', ''], ['gen', 'pas'], ['fis', 'tac']]], cui: ['Cuidar las piernas', 'Poca carga, para semanas con muchos partidos.', [['gen', ''], ['rec', ''], ['tac', ''], ['pas', '']]]
  };
  K.IND = { '': 'Con el grupo', a: 'Ataque', d: 'Defensa', p: 'Pase', f: 'Físico' };

  /* ================= Estado ================= */
  const queda = (c, d, e) => { const x = c * Math.exp(-0.14 * cl(1 - ((e || 25) - 25) * 0.02, 0.7, 1.15) * Math.max(0, d)); return x < 1 ? 0 : x; };
  /** Cansancio de un jugador un día, de 0 a 100 */
  const cans = K.cans = (p, d = car().hoy) => { const s = sis(), x = s.fatiga !== false && s.can && s.can[p.id]; return x ? queda(x[0], d - x[1], p.age) : 0; };
  const lesion = K.lesion = id => ((sis().disc || {}).les || []).find(e => e.p === id && e.q > 0) || null;
  /** Nivel del centro de entrenamiento, de 1 a 10. La primera vez sale del tamaño del club */
  K.centro = () => { const k = C.club(yo()); return k.cen || (k.cen = Math.round(2 + K.tam(yo()) * 6)); };
  const juv = K.juv = () => C.acadOf(C.club(yo())).youth;
  /** Un juvenil recién llegado queda a la altura del club y de su cantera: la mayoría no llega a titular y uno de cada treinta puede ser figura */
  const afina = K.afina = p => { const lv = C.acadOf(C.club(yo())).lv, t = K.nivel(yo()) - 12 + lv * 0.4 + { baja: -3, normal: 0, alta: 3 }[K.opt('juv')] + (R.f(-1, 1) + R.f(-1, 1) + R.f(-1, 1)) * 6 + (R.chance(1 / 30) ? 9 : 0); p.pot = Math.round(cl(t, 38, 95)); p.ovr = Math.round(cl(p.pot - 7 - (19 - Math.min(19, p.age)) * 3.5 - R.f(0, 7), 28, 80)); };
  const ent = K.ent = () => {
    const c = car(); if (c.en && c.en.club === c.club) return c.en; of(); const e = c.en = { club: c.club, enf: 'equ', man: {}, ind: {}, desc: {}, fis: {}, pr: {}, o0: {}, vu: {}, hj: {}, ch: [], pm: {}, cu: {}, fam: 50, par: {}, sub: [], tx: huella() }, a = C.acadOf(C.club(yo())); K.OPCS.forEach(o => { if (!c.opt[o[0]]) c.opt[o[0]] = o[3]; }); K.ponOpt('evo', K.opt('evo'));
    if (!a.youth.length) { E('fillAcad', C.club(yo()), a); a.youth.forEach(afina); } a.youth.forEach(p => { p.can = 1; }); P().concat(a.youth).forEach(p => { e.o0[p.id] = p.ovr; }); K.centro(); medico(); params(); return e;
  };
  const fis = K.fis = id => { const v = ent().fis[id]; return v == null ? 65 : v; }, ponFis = (id, d) => { ent().fis[id] = red(cl(fis(id) + d, 20, 100), 100); };
  /** Riesgo de lesión de un jugador contra lo normal (1), sin contar el cansancio, que ya lo suma el motor */
  const riesgo0 = p => { const v = (car().en.vu || {})[p.id]; return (0.8 + 0.4 * K.fijo(p.id + 'les')) * cl(1 + (65 - fis(p.id)) * 0.009, 0.7, 1.4) * K.efe('med', -0.04) * (p.age >= 31 ? 1.2 : 1) * (v && v[0] > car().hoy ? v[1] : 1); };
  K.riesgo = p => riesgo0(p) * (1 + cans(p) / 45); K.riesgoTxt = r => r >= 2.1 ? 'Alto' : r >= 1.45 ? 'Medio' : 'Bajo';
  /** Lo que lleva cada jugador al partido por cómo entrena el equipo */
  const params = () => { const e = car().en, f = 1 + (e.fam - 65) * 0.0005; e.par = {}; P().forEach(p => { const x = fis(p.id); e.par[p.id] = [red(f * (1 + (x - 70) * 0.0003), 1e4), red(cl(1 - (x - 70) * 0.004, 0.85, 1.2), 1e3), red(riesgo0(p), 1e3)]; }); };
  /** Resumen de la táctica, para saber cuánto cambió */
  const huella = () => { const t = K.tac(); return K.EJES.map(x => t[x[0]] || 0).concat(K.OPC.map(o => t[o[0]] || o[3]), (sis().gala[yo()] || {}).form || ''); };

  /* ================= Plan de entrenamiento ================= */
  /** Lo que se entrena un día: { m: mi partido de ese día } o { s: [mañana, tarde], x: 1 si lo eligió el técnico } */
  K.planDia = (d, mios = K.mios()) => {
    const e = ent(), i = mios.findIndex(x => x.d >= d), sig = i < 0 ? null : mios[i], ult = i < 0 ? mios[mios.length - 1] : mios[i - 1]; if (sig && sig.d === d) return { m: sig }; if (e.man[d]) return { s: e.man[d], x: 1 }; if (K.opt('inv') === 'man') { for (let k = d - 7; k >= d - 28; k -= 7) if (e.man[k]) return { s: e.man[k] }; }
    const a = ult ? d - ult.d : 99, b = sig ? sig.d - d : 99, L = ENF[e.enf][2]; if (a === 1) return { s: ['rec', ''] }; if (b === 1) return { s: ['tac', ''] }; if (K.sem(d) === 0) return { s: ['', ''] }; if (d === car().hoy && b < 99) { const g = new Set(K.once().xi), x = C.avg(P().filter(p => g.has(p.id)).map(p => cans(p, d))); if (x > 34) return { s: ['rec', ''] }; } const s = L[((d % L.length) + L.length) % L.length]; return { s: b <= 2 || a === 2 ? [s[0] === 'fis' ? 'gen' : s[0], ''] : s.slice() };
  };
  /** Elige la sesión de la mañana (0) o de la tarde (1) de un día */
  K.ponSes = (d, t, k) => { const e = ent(), x = K.planDia(d); if (x.m || d < car().hoy || !SES[k]) return; e.man[d] = x.s.slice(); e.man[d][t] = k; }; K.sinSes = d => { delete ent().man[d]; };
  /** Cansancio promedio que va a tener el once al empezar cada uno de los próximos días */
  K.proyecta = n => { const h = car().hoy, g = new Set(K.once().xi), X = P().filter(p => g.has(p.id)), M = K.mios(); let c = X.length ? C.avg(X.map(p => cans(p))) : 0; return Array.from({ length: n }, (_, i) => { const x = K.planDia(h + i, M), v = Math.round(c); c = queda(x.m ? Math.min(100, c + 25) : x.s.reduce((a, k) => k === 'rec' ? a * 0.82 : a + SES[k].c, c), 1, 26); return v; }); };

  /* ================= Crecer ================= */
  const ANIO = [[17, 9.5], [18, 9], [19, 8], [20, 6], [21, 5], [22, 2.4], [23, 2], [24, 1.6], [25, 1.2], [26, 0.9], [27, 0.6], [28, 0.3]], KE = { lenta: 0.65, normal: 1, rapida: 1.45 };
  /** Puntos de media que ganaría en un año con trabajo normal */
  const anual = p => { const x = ANIO.find(q => p.age <= q[0]), f = C.potOf(p) - p.ovr; return !x || f <= 0 || p.nat === 'XX' ? 0 : x[1] * cl(f / 7, 0.3, 1.3) * (p.ovr >= 85 ? 0.5 : 1) * KE[K.opt('evo')]; };
  /** Cuánto le falta para el próximo punto de media, de 0 a 100. null si ya no crece */
  K.avance = p => anual(p) ? Math.round((ent().pr[p.id] || 0) * 100) : null;
  const crece = (p, q) => { const e = car().en, g = anual(p) / 330 * q; if (!g) return; const x = (e.pr[p.id] || 0) + g; if (x < 1) { e.pr[p.id] = red(x, 1e4); return; } e.pr[p.id] = red(x - 1, 1e4); p.ovr++; e.sub.push(p.id); };
  /** Suma a un atributo. Cuanto más ganó, más cuesta: como mucho cinco puntos */
  const mejora = (p, w, k) => { const a = p.at = p.at || [0, 0, 0]; w.forEach((x, i) => { if (x) a[i] = red(Math.min(5, a[i] + x * k * (1 - a[i] / 5.5)), 1e4); }); };
  /** Lo que deja un día sin partido */
  const entrena = (d, S) => {
    const e = car().en, s = sis(), c = car(), cen = K.centro(), tra = S.filter(k => k && k !== 'rec'), w0 = Math.min(1.5, tra.reduce((a, k) => a + SES[k].w, 0)), m = s.fatiga !== false && (s.can = s.can || {}), U = c.uso || {}, kl = K.LES[c.opt.les] || 1, eA = K.efe('ata', 0.12), eD = K.efe('def', 0.12), eF = K.efe('fis', 0.08), eR = 0.82 - (K.nv('fis') - 2) * 0.02, eS = K.efe('seg', 0.1), kAt = w => [w[0] * eA, w[1] * eD, w[2] * (eA + eD) / 2], kCr = { ARQ: K.efe('def', 0.05), DEF: K.efe('def', 0.05), MED: (K.efe('def', 0.05) + K.efe('ata', 0.05)) / 2, DEL: K.efe('ata', 0.05) };
    P().forEach(p => {
      if (lesion(p.id)) return ponFis(p.id, -0.6); const q = !e.desc[p.id], x = cans(p, d), viejo = p.age >= 30, i = e.ind[p.id]; let n = x; ponFis(p.id, -0.33 * (p.age >= 32 ? 1.35 : 1));
      if (!q) n = x * 0.88; else S.forEach((k, t) => { const z = SES[k]; if (k === 'rec') { n *= eR; } n += z.c * (viejo ? 1.2 : p.age <= 20 ? 0.9 : 1) * (t ? 1.3 : 1); ponFis(p.id, z.f * eF * cl((104 - fis(p.id)) / 40, 0, 1)); if (z.at) mejora(p, kAt(z.at), 0.012); });
      if (q && i && tra.length) { if (i === 'f') { ponFis(p.id, 0.4 * eF * cl((104 - fis(p.id)) / 40, 0, 1)); n += 0.6; } else { mejora(p, kAt([i === 'a' ? 1 : 0, i === 'd' ? 1 : 0, i === 'p' ? 1 : 0]), 0.024); n += 0.4; } } if (p.at) p.at = p.at.map(v => red(Math.max(0, v - 0.003), 1e4)); if (m && (n !== x || m[p.id])) { if (n < 1) delete m[p.id]; else m[p.id] = [red(Math.min(100, n), 10), d]; }
      const af = tra.length ? C.avg(tra.map(k => !SES[k].pos ? 1 : SES[k].pos.includes(p.pos) ? 1.2 : 0.85)) : 1; crece(p, 0.3 + (q ? 0.8 * w0 * af * (kCr[p.pos] || 1) * (0.85 + 0.03 * cen) * (x > 50 ? 0.6 : 1) : 0) + 0.45 * Math.min(1, (U[p.id] || 0) / 0.6) * (0.9 + K.moral(p.id) / 650));
      if (q && tra.length) { const car0 = tra.reduce((a, k) => a + SES[k].c, 0); if (R.chance(0.00022 * car0 * K.riesgo(p) * kl * (1.05 - cen * 0.012))) seLesiona(p); }
    });
    const t = tra.filter(k => k === 'tac').length; e.fam += (t * 3.2 + tra.filter(k => k === 'gen').length * 0.8) * eS * (1 - e.fam / 112);
  };
  /** Los juveniles crecen con sus propios partidos y con el nivel de la cantera */
  const inferiores = () => { const q = 0.45 + C.acadOf(C.club(yo())).lv * 0.02; juv().forEach(p => crece(p, q)); };

  /* ================= Lesiones ================= */
  const DIAS = 6; // shortcut: una fecha de lesión del motor vale seis días, que es lo que hay en promedio entre partidos; si cambia la cantidad de partidos por temporada hay que medirlo de nuevo
  const TRA = K.TRATA = { n: ['Normal', 'Los tiempos que marca el diagnóstico.', 1, 1.3], a: ['Acelerado', 'Vuelve antes, con más del doble de riesgo de recaer durante tres semanas.', 0.75, 2.4], c: ['Sin apuro', 'Tarda un poco más y vuelve sin riesgo extra.', 1.15, 1] };
  /** Pone en días una lesión propia y ajusta cuántos partidos se pierde */
  const cuenta = e => { const h = car().hoy; if (e.fin == null) { e.ini = h; e.d0 = Math.max(2, Math.round(e.q * DIAS * R.f(0.85, 1.15) * (1.05 - K.centro() * 0.012) * K.efe('med', -0.05))); e.fin = h + e.d0; e.pl = 'n'; } if (e.c === yo()) e.q = Math.max(1, K.mios().filter(x => !x.M.r && x.d < e.fin).length); const p = por(e.p); if (p) p.inj = e.q; };
  K.parte = e => { ent(); cuenta(e); const n = e.fin - car().hoy; return `Vuelve en unos ${n} días, cerca del ${K.txt(e.fin, 1)}.`; };
  const seLesiona = p => { const f = R.wpick([1, 2, 3, 5, 8], x => ({ 1: 50, 2: 26, 3: 14, 5: 7, 8: 3 })[x]); E('lesiona', sis(), yo(), p, f); const e = lesion(p.id); if (e) K.avisa('Cuerpo médico', `${p.name} se lesionó en el entrenamiento: ${e.d}. ${K.parte(e)}`, 1, 'dt-en:med'); };
  /** Cambia el tratamiento de un lesionado */
  K.trata = (pid, t) => { const e = lesion(pid); if (!e || !TRA[t]) return; cuenta(e); e.pl = t; e.fin = Math.max(car().hoy + 1, e.ini + Math.round(e.d0 * TRA[t][2])); cuenta(e); };
  /** Da las altas del día. Las lesiones de otros clubes siguen contando fechas, salvo las de jugadores que vendí lesionados */
  const medico = () => { const s = sis(), h = car().hoy, D = s.disc; if (!D || !D.les) return; D.les.slice().forEach(e => { if (e.c !== yo() && e.fin == null) return; if (!(e.q > 0)) return; if (e.fin != null && e.fin <= h) { const p = e.c === yo() && por(e.p); E('heal', s, e.c, e.p); if (p) { car().en.vu[p.id] = [h + 21, 1 + (TRA[e.pl || 'n'][3] - 1) * K.efe('med', -0.1)]; p.inj = 0; K.avisa('Cuerpo médico', `${p.name} recibió el alta. Su estado físico está al ${Math.round(fis(p.id))} %${e.pl === 'a' ? ' y todavía puede recaer: conviene darle minutos de a poco' : ''}.`, 0, 'dt-en:med'); } return; } cuenta(e); }); };

  /* ================= Vestuario ================= */
  const nota = id => { const r = K.rinde(id, yo()); return { pj: r.pj, g: r.g, n: r.rn ? r.rt / r.rn : 0 }; }, espera = id => K.ROL[K.roles()[id]][1], usa = id => { const u = (car().uso || {})[id]; return u == null ? espera(id) : u; };
  /** Lo que es cada jugador para el club: [{ k, n, t: por qué }]. Sale de datos de la carrera */
  K.etiquetas = p => {
    const e = ent(), c = car(), h = e.hj[p.id] || { t: 0, pj: 0, g: 0 }, L = [], r = nota(p.id), pj = h.pj + r.pj, g = h.g + r.g, niv = K.nivel(yo()), rol = K.roles()[p.id], pon = (k, n, t) => L.push({ k, n, t }); if (p.loan) return L;
    if (h.t >= 3 && pj >= 90 || h.t >= 2 && g >= 45) pon('ido', 'Ídolo del club', `${pj} partidos y ${g} goles en el club`); if (p.can && p.age <= 21 && C.potOf(p) >= niv + 4) pon('joy', 'Joya de cantera', 'Salió de la cantera y puede ser figura');
    const a = (of().alta || []).find(x => x.n === p.name && x.temp === c.temp && x.t === 'compra'); if (a && a.v >= of().base * 0.1 && p.ovr >= niv) pon('est', 'Fichaje estrella', `Llegó esta temporada por ${C.money(a.v)}`); if (p.age <= 22 && r.pj >= 8 && (r.n >= 7 || p.ovr - (e.o0[p.id] || p.ovr) >= 5)) pon('rev', 'Jugador revelación', 'Está sorprendiendo esta temporada');
    if (rol === 'cap' || rol === 'vic' || p.age >= 28 && h.t >= 2 && K.moral(p.id) >= 65) pon('ref', 'Referente del vestuario', 'Su ánimo contagia al resto'); if (p.age >= (p.pos === 'ARQ' ? 34 : 32)) pon('vet', 'Veterano experimentado', `${p.age} años`); return L;
  };
  /** Cada lunes: sueldo, contrato, carga y lo que contagian los referentes */
  const semana = () => {
    const e = car().en, L = P(), mitad = car().hoy - car().ini > 150, ref = L.filter(p => K.etiquetas(p).some(x => x.k === 'ref')), con = ref.length ? cl((C.avg(ref.map(p => K.moral(p.id))) - 66) * 0.05, -1.2, 0.7) : 0;
    L.forEach(p => { let d = con + (65 - K.moral(p.id)) * 0.05; const jue = usa(p.id) >= 0.45; if (!p.loan) { if (jue && K.sueldo(p) < C.pSal(p) * 0.7) d -= 1; if (mitad && jue && C.ctrOf(p) <= 1 && !p.ret && !K.negDe(p.id)) d -= 0.7; } if (cans(p) > 55) d -= 0.7; if (p.age <= 20 && p.ovr - (e.o0[p.id] || p.ovr) >= 3) d += 0.4; K.animo(p.id, d); });
    const g = new Set(K.once().xi), alto = L.filter(p => g.has(p.id) && !lesion(p.id) && K.riesgo(p) >= 2.1).sort((a, b) => K.riesgo(b) - K.riesgo(a)); if (alto.length && K.opt('inv') !== 'pas') K.avisa('Cuerpo médico', `${alto.slice(0, 3).map(p => p.name).join(', ')} ${alto.length === 1 ? 'tiene' : 'tienen'} riesgo alto de lesión. Conviene ${alto.length === 1 ? 'que descanse' : 'que descansen'} unos días.`, 0, 'dt-en:ind');
  };
  /** Las charlas: qué dice el jugador y qué se le puede contestar */
  const CH = {
    min: { t: () => 'Vengo jugando menos de lo que esperaba. ¿Voy a tener lugar?', o: [['pro', 'Vas a jugar más', 'Se pone contento, pero se lo tenés que cumplir en un mes.'], ['gan', 'El lugar se gana entrenando', 'Algunos lo toman como un desafío y otros se enojan.'], ['sal', 'Si querés, te buscamos otro club', 'Queda en venta.']] },
    ctr: { t: () => 'Se me termina el contrato y nadie me dijo nada. ¿Cuentan conmigo?', o: [['ren', 'Queremos que sigas', 'Abre la negociación de la renovación.'], ['esp', 'Lo vemos más adelante', 'No le va a gustar.'], ['no', 'No vamos a renovarte', 'Queda en venta y se molesta.']] },
    sal: { t: () => 'Siento que puedo jugar en un club más grande. ¿Qué piensan hacer?', o: [['que', 'Te necesitamos acá', 'Depende de cuánto te crea: pesa tu reputación.'], ['ven', 'Si llega una buena oferta, la escuchamos', 'Se queda tranquilo y pasa a estar en venta.']] },
    pre: { t: () => 'Necesito jugar para crecer. ¿Me puedo ir a préstamo?', o: [['si', 'Sí, te buscamos un lugar', 'Queda disponible para préstamo.'], ['pro', 'Vas a jugar más acá', 'Se lo tenés que cumplir en un mes.'], ['no', 'Te quiero en el plantel', 'Le baja un poco el ánimo.']] },
    ret: { t: () => 'Esta es mi última temporada. Quería que te enteraras por mí.', o: [['uno', 'Jugá un año más', 'Si está contento y físicamente bien, lo puede pensar.'], ['gra', 'Gracias por todo', 'El plantel valora la despedida.']] }
  };
  K.charlaDe = x => { const p = por(x.pid), h = CH[x.k]; return p && h ? { p, t: h.t(p), o: h.o } : null; };
  const pide = (p, k) => { const e = car().en; if (!p || e.ch.some(x => x.pid === p.id)) return; e.ch.push({ id: C.uid(), pid: p.id, k, d: car().hoy }); e.cu[p.id] = car().hoy; K.avisa(p.name, CH[k].t(p), 1, 'dt-pl:ves'); };
  const charlas = () => {
    const e = car().en, h = car().hoy; e.ch = e.ch.filter(x => { if (!por(x.pid)) return false; if (h - x.d < 10) return true; if (x.k !== 'ret') { K.animo(x.pid, -4); K.avisa('Vestuario', `${por(x.pid).name} esperaba una respuesta tuya y quedó molesto.`, 0, 'dt-pl:ves'); } return false; });
    if (K.opt('inv') === 'pas' || e.ch.length >= 2 || !R.chance(0.14)) return; const mitad = h - car().ini, V = !!K.ventana(), X = [];
    P().forEach(p => { if (p.loan || p.ret || lesion(p.id) || e.pm[p.id] || h - (e.cu[p.id] || -99) < 45) return; const r = K.roles()[p.id], falta = espera(p.id) - usa(p.id), tr = of().tr[p.id]; if (car().act.pj >= 5 && falta > 0.18 && K.moral(p.id) < 62 && tr !== 'v') X.push([p, p.age <= 21 && C.potOf(p) > p.ovr + 3 && V && tr !== 'p' ? 'pre' : 'min', 3 + falta * 6]); else if (mitad > 130 && C.ctrOf(p) <= 1 && ['cap', 'vic', 'tit', 'rot'].includes(r) && !K.negDe(p.id) && tr !== 'v') X.push([p, 'ctr', 3]); else if (p.age >= 21 && p.age <= 29 && p.ovr >= K.nivel(yo()) + 4 && K.tam(yo()) < 0.8 && tr !== 'v' && K.fijo(p.id + 'amb') < 0.4 && car().act.pj >= 8) X.push([p, 'sal', 1]); }); const x = X.length && R.wpick(X, y => y[2]); if (x) pide(x[0], x[1]);
  };
  const promete = p => { const x = K.prox(); car().en.pm[p.id] = { d: Math.max(car().hoy, x ? x.d : 0) + 32, u: 0, n: 0 }; K.animo(p.id, 9); return `${p.name} se fue contento. Ahora espera jugar más hasta el ${K.txt(car().en.pm[p.id].d, 1)}.`; }, marca = (p, t) => { of().tr[p.id] = t; };
  /** Contesta una charla. Devuelve qué pasó, en palabras */
  K.contesta = (id, r) => {
    const e = ent(), x = e.ch.find(z => z.id === id), p = x && por(x.pid); if (!p) throw new Error('Esa charla ya no está'); if (!CH[x.k].o.some(o => o[0] === r)) throw new Error('Elegí una de las respuestas'); e.ch = e.ch.filter(z => z !== x); const n = p.name, caracter = K.fijo(p.id + 'car');
    if (r === 'pro') return promete(p); if (r === 'gan') { const ok = caracter + (p.age <= 23 ? 0.2 : 0) > 0.55; K.animo(p.id, ok ? 4 : -6); return ok ? `${n} lo tomó como un desafío.` : `A ${n} no le gustó la respuesta.`; } if (r === 'sal' || r === 'ven') { marca(p, 'v'); K.animo(p.id, 4); return `${n} queda en venta. Van a llegar más ofertas.`; }
    if (r === 'ren') { K.animo(p.id, 4); K.negocia('renueva', p.id); return `La renovación de ${n} ya está en Mercado, en Negociaciones.`; } if (r === 'esp') { K.animo(p.id, -5); return `${n} se fue con dudas.`; } if (x.k === 'ctr') { K.animo(p.id, -10); marca(p, 'v'); return `${n} no la pasó bien, pero ya sabe a qué atenerse. Queda en venta.`; }
    if (r === 'que') { const ok = car().dt.rep / 100 + caracter * 0.6 > 0.75; K.animo(p.id, ok ? 5 : -7); return ok ? `${n} te cree y se queda tranquilo.` : `${n} no quedó convencido.`; } if (r === 'si') { marca(p, 'p'); K.animo(p.id, 4); return `${n} queda disponible para préstamo.`; } if (x.k === 'pre') { K.animo(p.id, -4); return `${n} lo acepta, aunque esperaba otra cosa.`; }
    if (r === 'uno') { if (K.moral(p.id) >= 68 && fis(p.id) >= 55 && !p.ot && caracter > 0.3) { delete p.ret; p.ot = 1; if (C.ctrOf(p) <= 1) p.ctr = 2; K.animo(p.id, 5); return `${n} acepta jugar un año más.`; } return `${n} te lo agradece, pero ya lo decidió.`; } P().forEach(q => K.animo(q.id, 1)); return `El plantel valoró el gesto con ${n}.`;
  };
  /** Los minutos prometidos se miran después de cada partido */
  const promesas = J => { const e = car().en, h = car().hoy; Object.entries(e.pm).forEach(([id, x]) => { const p = por(id); if (!p) { delete e.pm[id]; return; } if (J && !lesion(id)) { x.n++; x.u += Math.min(1, (J.get(id) || 0) / 90); } if (h < x.d) return; delete e.pm[id]; if (x.n < 2) return; const ok = x.u / x.n >= Math.max(0.3, espera(id) - 0.12); K.animo(id, ok ? 5 : -16); K.avisa('Vestuario', ok ? `${p.name} agradece que cumpliste: está jugando más.` : `${p.name} dice que no cumpliste: le habías prometido minutos.`, ok ? 0 : 1, 'dt-pl:ves'); }); };
  /** Charla con todo el plantel, cada diez días. Lo que funciona depende de cómo viene el equipo */
  K.HABLA = { fel: ['Felicitarlos', 'Rinde cuando vienen ganando.'], exi: ['Exigirles más', 'Puede despertar a un equipo que no gana. Cuando van bien, cae mal.'], cal: ['Darles tranquilidad', 'Ayuda en las malas rachas.'] };
  K.proxCharla = () => (ent().hab || 0) + 10; K.hablaPlantel = k => { const e = ent(), h = car().hoy; if (!K.HABLA[k]) return; if (h < K.proxCharla()) throw new Error(`Ya hablaste con el plantel. Podés volver a hacerlo el ${K.txt(K.proxCharla(), 1)}`); const u = car().act.ult.slice(-4), v = u.length < 2 ? 1 : (x => x >= 0.6 ? 2 : x >= 0.34 ? 1 : 0)(u.reduce((a, x) => a + ({ g: 3, e: 1, p: 0 })[x], 0) / u.length / 3), d = { fel: [-2, 1, 3], exi: [2.5, 1.5, -2], cal: [2.5, 0.5, 0] }[k][v]; e.hab = h; P().forEach(p => K.animo(p.id, d + (k === 'exi' && K.moral(p.id) < 42 ? -3 : 0))); return d >= 2 ? 'Fue lo que el plantel necesitaba escuchar.' : d > 0 ? 'El plantel escuchó, sin grandes cambios.' : d === 0 ? 'No hacía falta: el ánimo quedó igual.' : 'La charla no cayó bien.'; };

  /* ================= Retiros ================= */
  /** A mitad de temporada avisan los que se retiran al final */
  const retiros = () => { const e = car().en; if (e.rv === car().temp) return; e.rv = car().temp; const niv = K.nivel(yo()), L = P().filter(p => !p.loan && !p.ret && p.nat !== 'XX' && (d => d > 3 || d > 1 && (p.ovr < niv - 12 || R.chance(0.3)))(p.age + 1 - E('vetAge', p) - (p.ot ? 1 : 0))); L.forEach(p => { p.ret = 1; if (K.opt('inv') === 'pas') K.avisa('Vestuario', `${p.name} (${p.age}) se retira al final de la temporada.`, 0, 'plantel'); else pide(p, 'ret'); }); };

  /* ================= Cantera ================= */
  /** Entre qué valores estiman el potencial los ojeadores de la cantera */
  K.potJuv = p => { const a = C.acadOf(C.club(yo())), lv = Math.max(0, ...a.scouts.map(o => o.lv | 0)), m = [12, 9, 7, 5, 3, 1][Math.min(5, lv)], x = E('potEst', p, a); return [Math.max(p.ovr, x - m), Math.min(99, Math.max(p.ovr, x + m))]; };
  const chico = id => { const p = juv().find(x => x.id === id); if (!p) throw new Error('Ese juvenil ya no está en la cantera'); return p; }, sacaJ = p => { const a = C.acadOf(C.club(yo())); a.youth = a.youth.filter(x => x.id !== p.id); };
  K.subeJuv = id => { const y = chico(id); if (P().length >= 32) throw new Error('El plantel ya tiene 32 jugadores. Primero tiene que salir alguno'); E('toFirst', C.club(yo()), y, sis()); const p = por(id); p.can = 1; p.sal = C.pSal(p); p.ctr = 3; delete p.num; (car().rol = car().rol || {})[id] = 'pro'; (car().mor = car().mor || {})[id] = 80; K.dorsales(); params(); Tn.news(sis(), `${C.clubName(yo())} sube de su cantera a ${p.name} (${p.age} años).`, '⬆️'); return p; };
  K.dejaJuv = id => { sacaJ(chico(id)); };
  /** Clubes que lo quieren este mes: [{ c, v }]. t: 'v' comprarlo, 'p' llevarlo a préstamo */
  K.buscanJuv = (id, t) => { const p = chico(id), s = sis(), h = K.de(car().hoy), v = K.valor(p, yo()); if (!K.ventana() || p.age < 16) return []; return Tn.clubIds(s).filter(i => i !== yo() && !eco(i).ban && Tn.sqOf(s, i).players.length < 30).map(c => ({ c, x: K.fijo(p.id + c + h.a + h.m + t), n: K.nivel(c) })).filter(x => t === 'p' ? x.n <= p.ovr + 11 && x.n >= p.ovr - 12 && x.x < 0.3 : x.n <= C.potOf(p) + 4 && x.x < 0.12).sort((a, b) => t === 'p' ? Math.abs(a.n - p.ovr - 2) - Math.abs(b.n - p.ovr - 2) : a.x - b.x).map(x => ({ c: x.c, v: t === 'p' ? 0 : K.lindo(v * (0.7 + x.x * 4)) })).filter(x => Tn.spend(s, x.c) >= x.v).sort((a, b) => b.v - a.v).slice(0, 3); };
  K.vaJuv = (id, t, c) => {
    const p = chico(id), x = K.buscanJuv(id, t).find(z => z.c === c), o = of(); if (!x) throw new Error('Ese club ya no lo busca'); const f = car(); sacaJ(p); delete p.acad; p.can = 1; if (t === 'p') { p.loan = { from: yo(), opt: 0, s: 100, t: 1 }; p.sal = C.pSal(p); p.ctr = 4; } else { p.ctr = 4; eco(c).cash -= x.v; K.mueve('Venta de jugadores', x.v, `${p.name}, a ${C.clubName(c)}`); f.dt.ven += x.v; o.pre.f += Math.round(x.v * { relajada: 1, realista: 0.8, estricta: 0.6 }[K.opt('eco')]); if (K.identidad().k === 'cantera' && C.potOf(p) >= K.nivel(yo()) + 6) K.confia(-4); }
    Tn.sqOf(sis(), c).players.push(p); K.asienta(p, yo(), c, x.v, t === 'p'); (o.baja = o.baja || []).unshift({ n: p.name, c: C.clubName(c), v: x.v, t: t === 'p' ? 'prestamo' : 'venta', d: f.hoy, temp: f.temp }); return x;
  };

  /** El último día de la temporada: el del último partido de cualquier torneo */
  K.finTemp = () => car().fin ? car().hoy - 1 : 1e9;

  /* ================= Un día ================= */
  /** El asistente arma el once: respeta la formación, deja afuera a las bajas y descansa a los agotados */
  K.acomoda = (L, f) => { const u = new Set(); return C.slotsOf(f).map(q => { const p = L.filter(x => !u.has(x)).sort((a, b) => (b.pos === q) - (a.pos === q) || b.ovr - a.ovr)[0]; u.add(p); return p.id; }); };
  K.armaOnce = () => { const g = K.once(), D = sis().disc || {}, hoy = K.miHoy(), sus = new Set((D.sus || []).filter(e => e.q > 0 && (!hoy || !hoy.T.comp || e.k === hoy.T.comp)) /* las suspensiones valen solo en su competición */.map(e => e.p)), L = P().filter(p => !lesion(p.id) && !sus.has(p.id)).map(p => Object.assign({}, p, { ovr: p.ovr - Math.max(0, cans(p) - 30) / 5 })); if (L.length < 11) throw new Error('No hay once jugadores disponibles'); Tn.setGala(sis(), yo(), { form: g.form, att: g.att, xi: K.acomoda(L, g.form), cap: g.cap }); };
  const dia = d => {
    const e = ent(), c = car(), h = c.hoy, x = e.jug === d ? null : K.planDia(d); if (x && x.s) { entrena(d, x.s); if (K.opt('inv') === 'man') e.man[d] = x.s; } Object.keys(e.man).forEach(k => { if (+k < h - 29) delete e.man[k]; }); inferiores();
    e.fam = red(cl(e.fam - 0.45, 0, 100), 100); const t = huella(), dif = t.reduce((a, v, i) => a + (typeof v === 'number' ? Math.abs(v - e.tx[i]) : v === e.tx[i] ? 0 : i === t.length - 1 ? 3 : 1), 0); if (dif) { e.fam = red(Math.max(10, e.fam - dif * 2), 100); e.tx = t; }
    medico(); if (K.sem(h) === 1) semana(); charlas(); promesas(); if (h - c.ini >= 170) retiros();
    if (K.de(h).d === 1 && e.sub.length) { const n = {}; e.sub.forEach(i => { n[i] = (n[i] || 0) + 1; }); const L = Object.entries(n).map(([i, k]) => [por(i) || juv().find(p => p.id === i), k]).filter(y => y[0]).sort((a, b) => b[1] - a[1] || b[0].ovr - a[0].ovr); if (L.length) K.avisa('Asistente', `Mejoraron este mes: ${L.slice(0, 5).map(([p, k]) => `${p.name} (+${k}, ahora ${p.ovr})`).join(', ')}${L.length > 5 ? ` y ${L.length - 5} más` : ''}.`, 0, 'dt-en:ind'); e.sub = []; }
    if (h - c.ini === 200) { const L = juv().filter(p => p.age >= 20); if (L.length) K.avisa('Cantera', `${L.length === 1 ? `${L[0].name} deja` : `${L.length} juveniles dejan`} la cantera al final de la temporada por la edad. Si ${L.length === 1 ? 'lo' : 'los'} querés, hay que subir${L.length === 1 ? 'lo' : 'los'} antes.`, 1, 'dt-ca'); }
    params(); if (K.opt('inv') === 'pas' && K.miHoy()) try { K.armaOnce(); } catch (er) { }
  };
  const pasa = K.pasa; K.pasa = function* () { const d = car().hoy; if (!car().libre) ent(); yield* pasa(); if (car().hoy !== d && !car().libre) dia(d); };
  const tras = K.tras; K.tras = (T, M, sm) => { const y = yo(), l = M.h === y ? 'h' : M.a === y ? 'a' : null; if (l) ent(); tras(T, M, sm); if (!l) return; const e = car().en, J = new Map((sm.players || []).filter(p => p.s === l).map(p => [p.pid, p.min])); e.jug = car().hoy; J.forEach((m, id) => { if (por(id)) ponFis(id, 1.3 * Math.min(1, m / 90) * cl((104 - fis(id)) / 40, 0, 1)); }); e.fam = red(Math.min(100, e.fam + 1.5), 100); promesas(J); };
  const pend = K.pendientes; K.pendientes = () => { const L = pend(); if (car().libre) return L; const e = ent(), n = e.ch.length; if (n) L.unshift({ t: n === 1 ? `${(por(e.ch[0].pid) || {}).name} quiere hablar con vos` : `${n} jugadores quieren hablar con vos`, ir: 'dt-pl:ves' }); const q = juv().filter(p => p.age >= 20).length; if (q && car().hoy - car().ini >= 200) L.push({ t: q === 1 ? 'Un juvenil deja la cantera por la edad' : `${q} juveniles dejan la cantera por la edad`, ir: 'dt-ca' }); return L; };
  const cierra = K.cierra; K.cierra = () => {
    const c = car(); if (c.libre || !c.fin) return cierra(); const e = ent(); retiros(); const L = P().filter(p => !p.loan), era = new Map(L.map(p => [p.id, p.ovr])), jv = new Set(juv().map(p => p.id)), ret = L.filter(p => p.ret);
    L.forEach(p => { const r = nota(p.id), h = e.hj[p.id] = e.hj[p.id] || { t: 0, pj: 0, g: 0 }; h.t++; h.pj += r.pj; h.g += r.g; if (p.age <= 23) { const pot = C.potOf(p); if (r.pj >= 20 && r.n >= 7) p.pot = Math.min(97, pot + 1); else if (p.age >= 20 && r.pj < 5) p.pot = Math.max(p.ovr, pot - 1); } });
    const log = cierra(), v = new Map(P().map(p => [p.id, p])), dif = [...v.values()].map(p => [p, p.ovr - era.get(p.id)]).filter(x => x[1]).sort((a, b) => a[1] - b[1]), a = C.acadOf(C.club(yo())), nue = a.youth.filter(p => !jv.has(p.id)); { const q = a.youth, k = Math.min(Tn.acadMax() - q.length, { baja: 1, normal: 2, alta: 4 }[K.opt('juv')] + R.f(0, 2) - nue.length | 0); if (k > 0) { a.youth = []; E('fillAcad', C.club(yo()), a); const L = a.youth.slice(0, k); a.youth = q.concat(L); nue.push(...L); } } nue.forEach(p => { p.can = 1; if (p.age > 18) p.age = 18; afina(p); });
    ret.forEach(p => { if (!v.has(p.id)) K.avisa('Directiva', `${p.name} se retiró del fútbol. El club le agradece ${(e.hj[p.id] || { pj: 0 }).pj} partidos.`, 0); }); ['fis', 'pr', 'ind', 'hj', 'pm', 'cu', 'vu'].forEach(k => Object.keys(e[k]).forEach(i => { if (!v.has(i) && !(k === 'pr' && a.youth.some(p => p.id === i))) delete e[k][i]; }));
    Object.assign(e, { man: {}, desc: {}, ch: [], sub: [], o0: {}, fam: red(e.fam * 0.8, 100), jug: 0 }); P().forEach(p => { e.fis[p.id] = red(45 + fis(p.id) * 0.2, 100); }); P().concat(a.youth).forEach(p => { e.o0[p.id] = p.ovr; });
    const baja = dif.filter(x => x[1] < 0).slice(0, 5); if (baja.length) K.avisa('Asistente', `La edad y la temporada pasada se notan: ${baja.map(([p, d]) => `${p.name} (${d}, ahora ${p.ovr})`).join(', ')}.`, 0, 'plantel'); if (nue.length) { const m = nue.map(p => [p, K.potJuv(p)]).sort((x, y) => y[1][1] - x[1][1])[0]; K.avisa('Cantera', `${nue.length === 1 ? 'Llegó un juvenil' : `Llegaron ${nue.length} juveniles`}. El que más promete es ${m[0].name} (${m[0].age} años, ${{ ARQ: 'arquero', DEF: 'defensor', MED: 'mediocampista', DEL: 'delantero' }[m[0].pos]}).`, 0, 'dt-ca'); }
    medico(); params(); return log;
  };
  /** Los que conviene que descansen, para un botón */
  K.cuida = () => { const e = ent(); let n = 0; P().forEach(p => { if (!lesion(p.id) && K.riesgo(p) >= 2.1 && !e.desc[p.id]) { e.desc[p.id] = 1; n++; } }); return n; };
  const crea = K.crea; K.crea = o => { const d = crea(o), era = C.db; C.db = d; try { ent(); } finally { C.db = era; } return d; };
})(globalThis.CLS);

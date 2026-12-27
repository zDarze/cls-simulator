/* Modo Carrera (DT): el equipo. Atributos, roles, dorsales, moral, táctica, lo que sugiere el asistente y el balance de decisiones. Sin pantallas: están en carrera-ui.js y carrera-partido.js.
   Se guarda en C.db.car: tac = { controles, con, foco, mar, ref, ins: { formación: { lugar: orden } } }, rol = { jugador: rol }, mor = { jugador: 0 a 100 }, uso = { jugador: parte de los minutos que viene jugando } */
(function (C) {
  'use strict';
  const Tn = C.Tourn, K = C.Car, car = () => C.db.car, yo = () => C.db.car.club, PUE = { ARQ: 0, DEF: 1, MED: 2, DEL: 3 };
  const plantel = K.plantel = () => Tn.sqOf(K.sis(), yo()).players, nota = x => (Math.round(x * 10) / 10).toFixed(1).replace('.', ',');
  /** Ataque, defensa, pase y puesto secundario de unos jugadores: { id: { a, d, p, sec } } */
  K.atr = L => { const R = C.E('atributos', L); return Object.fromEntries(L.map((p, i) => [p.id, R[i]])); };
  /** Ataque, defensa y pase del equipo que forma ese once con ese banco */
  K.lineas = (form, xi, banco) => { const [a, d, p] = C.E('lineas99', form, xi, banco); return { a, d, p }; };

  /* ================= Táctica ================= */
  /** Los controles van de -2 a 2: id, nombre, los cinco textos y qué da y qué saca */
  K.EJES = [
    ['men', 'Mentalidad', ['Muy defensiva', 'Defensiva', 'Equilibrada', 'Ofensiva', 'Muy ofensiva'], 'Con más ataque creás más y te crean más.'],
    ['lin', 'Línea defensiva', ['Muy atrás', 'Atrás', 'Normal', 'Adelantada', 'Muy adelantada'], 'Adelantada ayuda a tener la pelota y deja al rival en fuera de juego, pero sufre los pelotazos a la espalda.'],
    ['pre', 'Presión', ['Muy baja', 'Baja', 'Normal', 'Alta', 'Muy alta'], 'Alta recupera antes y complica al que sale jugando en corto. Cansa y deja espacios.'],
    ['int', 'Intensidad', ['Muy baja', 'Baja', 'Normal', 'Alta', 'Muy alta'], 'Alta gana más divididas. Cansa, suma faltas y trae más lesiones.'],
    ['pos', 'Posesión', ['Muy directa', 'Directa', 'Normal', 'Paciente', 'Muy paciente'], 'Paciente tiene más la pelota y llega menos. Directa aprovecha a un rival adelantado.'],
    ['rit', 'Velocidad de circulación', ['Muy lenta', 'Lenta', 'Normal', 'Rápida', 'Muy rápida'], 'Rápida supera a la presión y a la marca al hombre, pero pierde más pelotas.'],
    ['anc', 'Amplitud', ['Muy cerrada', 'Cerrada', 'Normal', 'Abierta', 'Muy abierta'], 'Abierta sirve contra equipos cerrados y suma centros. Atrás quedan más espacios.']
  ];
  K.OPC = [
    ['con', 'Salida desde atrás', [['corto', 'En corto'], ['mixto', 'Mixta'], ['largo', 'En largo']], 'mixto', 'En corto controla más, salvo contra una presión alta. En largo la saltea.'],
    ['foco', 'Por dónde atacar', [['', 'Por todos lados'], ['bandas', 'Por las bandas'], ['centro', 'Por el centro'], ['izq', 'Por la izquierda'], ['der', 'Por la derecha']], '', 'Conviene cargar donde tenés a los mejores contra los peores del rival. Si insistís mucho, el rival lo refuerza.'],
    ['mar', 'Marca', [['zonal', 'En zona'], ['mixta', 'Mixta'], ['hombre', 'Al hombre']], 'mixta', 'Al hombre defiende mejor y cansa más. Sufre contra una circulación rápida.'],
    ['ref', 'Sector que reforzar', [['', 'Ninguno'], ['izq', 'La izquierda'], ['centro', 'El centro'], ['der', 'La derecha']], '', 'Ese sector defiende mejor y los otros quedan un poco más solos.']
  ];
  /** Órdenes para cada puesto. Son las de rust/motor/src/tactica.rs */
  K.ORD = { ARQ: [['corto', 'Sale jugando'], ['largo', 'Saca largo']], DEF: [['atras', 'Se queda atrás'], ['sube', 'Se suma al ataque']], MED: [['cubre', 'Cubre a la defensa'], ['llega', 'Llega al área'], ['arma', 'Arma el juego']], DEL: [['presiona', 'Presiona la salida'], ['area', 'Se queda en el área'], ['baja', 'Baja a recibir']] };
  K.PLANES = [
    ['Equilibrada', 'Todo en el medio, para reaccionar durante el partido.', {}],
    ['Dominar la pelota', 'Toque corto y equipo adelantado.', { pos: 2, con: 'corto', lin: 1, anc: 1 }],
    ['Presión total', 'Recuperar arriba. Pide piernas frescas.', { pre: 2, int: 1, lin: 1, rit: 1 }],
    ['Salir de contra', 'Esperar atrás y atacar rápido.', { lin: -1, pos: -1, rit: 2, con: 'largo' }],
    ['Cerrar el partido', 'Cuidar un resultado.', { men: -2, lin: -1, pre: -1, pos: 1 }]
  ];
  const EJ = K.EJES.map(e => e[0]);
  K.tac = () => car().tac || (car().tac = {});
  /** Aplica un plan entero y conserva las órdenes individuales */
  K.plan = (t, i) => { const ins = t.ins; Object.keys(t).forEach(k => { delete t[k]; }); Object.assign(t, C.deep(K.PLANES[i][2])); if (ins) t.ins = ins; return t; };
  K.esPlan = (t, i) => { const p = K.PLANES[i][2]; return EJ.every(k => (t[k] || 0) === (p[k] || 0)) && K.OPC.every(o => (t[o[0]] || o[3]) === (p[o[0]] || o[3])); };
  /** Lo que cambió entre dos tácticas, en palabras */
  K.cambiosTac = (a, b) => {
    const o = []; K.EJES.forEach(e => { if ((a[e[0]] || 0) !== (b[e[0]] || 0)) o.push(`${e[1]}: ${e[2][(b[e[0]] || 0) + 2].toLowerCase()}`); }); K.OPC.forEach(e => { const f = t => t[e[0]] || e[3]; if (f(a) !== f(b)) o.push(`${e[1]}: ${e[2].find(x => x[0] === f(b))[1].toLowerCase()}`); }); if (JSON.stringify(a.ins || {}) !== JSON.stringify(b.ins || {})) o.push('órdenes individuales'); return o;
  };

  /* ================= Roles y dorsales ================= */
  /** Nombre y qué parte de los minutos espera jugar */
  K.ROL = { cap: ['Capitán', 0.8], vic: ['Vicecapitán', 0.7], tit: ['Titular', 0.7], rot: ['Rotación', 0.4], sup: ['Suplente', 0.15], pro: ['Promesa', 0.2], res: ['Reserva', 0] };
  const PESO = { cap: 5, vic: 4.5, tit: 4, rot: 3, pro: 2, sup: 1.5, res: 0 };
  /** Los roles del plantel. A los que no tienen se los propone el asistente */
  K.roles = () => {
    const c = car(), P = plantel(), g = K.once(), R = c.rol = c.rol || {}, sin = P.filter(p => !R[p.id]); if (!sin.length) return R; const nuevos = sin.length === P.length, xi = new Set(g.xi), porPos = {}; P.slice().sort((a, b) => b.ovr - a.ovr).forEach(p => { (porPos[p.pos] = porPos[p.pos] || []).push(p.id); });
    const tope = { ARQ: [1, 1, 2], DEF: [4, 6, 8], MED: [4, 6, 8], DEL: [2, 4, 5] }; sin.forEach(p => { const i = porPos[p.pos].indexOf(p.id), t = tope[p.pos]; R[p.id] = nuevos && xi.has(p.id) || i < t[0] && !nuevos ? 'tit' : p.age <= 20 && C.potOf(p) >= p.ovr + 5 ? 'pro' : i < t[1] ? 'rot' : i < t[2] ? 'sup' : 'res'; });
    if (!P.some(p => R[p.id] === 'cap')) { const x = xi.has(g.cap) ? g.cap : g.xi[0]; R[x] = 'cap'; if (g.cap !== x) g.cap = x; }
    if (!P.some(p => R[p.id] === 'vic')) { const x = P.filter(p => R[p.id] === 'tit').sort((a, b) => b.ovr + b.age * .5 - a.ovr - a.age * .5)[0]; if (x) R[x.id] = 'vic'; } return R;
  };
  /** Cambia el rol de un jugador. Capitán y vice hay uno solo: el que estaba pasa a titular. Bajar de categoría molesta y subir gusta */
  K.ponRol = (id, r) => {
    const R = K.roles(), era = R[id]; if (era === r || !K.ROL[r]) return; const P = plantel(), n = i => (P.find(p => p.id === i) || {}).name, mueve = (i, de, a) => { K.animo(i, C.clamp((PESO[a] - PESO[de]) * (a === 'pro' || de === 'pro' ? 1 : 3), -12, 8)); };
    if (era === 'cap') throw new Error('Elegí a otro capitán y este pasa a ser titular'); if (r === 'cap' || r === 'vic') P.filter(p => R[p.id] === r).forEach(p => { R[p.id] = 'tit'; mueve(p.id, r, 'tit'); if (r === 'cap') avisaVest(`${p.name} ya no es el capitán. La cinta pasa a ${n(id)}.`); });
    R[id] = r; mueve(id, era, r); if (r === 'cap') { const g = K.once(); Tn.setGala(K.sis(), yo(), Object.assign({}, g, { cap: id })); }
  };
  K.dorsales = () => { const P = plantel(); C.ensureNums({ players: P }); return P; };
  /** Pone un dorsal. Si lo usa otro, se los cambian. Devuelve el que lo tenía */
  K.ponDorsal = (id, n) => { n = Math.round(+n); if (!(n >= 1 && n <= 99)) throw new Error('El dorsal va del 1 al 99'); const P = K.dorsales(), p = P.find(x => x.id === id), o = P.find(x => +x.num === n && x !== p); if (o) o.num = p.num; p.num = n; return o; };

  /* ================= Moral ================= */
  /** 65 es lo normal. Mueve el rendimiento hasta un 5 % para abajo o un 3 % para arriba */
  K.moral = id => { const m = (car().mor || {})[id]; return m == null ? 65 : m; };
  K.animo = (id, d) => { const m = car().mor = car().mor || {}; m[id] = Math.round(C.clamp(K.moral(id) + d, 5, 100) * 10) / 10; };
  K.moralTxt = m => m >= 82 ? 'Muy contento' : m >= 68 ? 'Contento' : m >= 50 ? 'Tranquilo' : m >= 35 ? 'Molesto' : 'Muy molesto';
  const avisaVest = t => K.avisa('Vestuario', t, 0, 'plantel');
  /** Después de cada partido propio: cuentan los minutos contra los que espera su rol, su nota y el resultado */
  K.vestuario = (sm, l, x) => {
    const c = car(), R = K.roles(), U = c.uso = c.uso || {}, D = K.sis().disc || {}, jug = new Map((sm.players || []).filter(p => p.s === l).map(p => [p.pid, p])), fuera = new Set([].concat(D.les || [], D.sus || []).filter(e => e.q > 0).map(e => e.p)); c.quejas = c.quejas || {};
    plantel().forEach(p => {
      const j = jug.get(p.id), e = K.ROL[R[p.id]][1]; if (!j && fuera.has(p.id)) return; const parte = j ? Math.min(1, j.min / 90) : 0, u = U[p.id] == null ? e : U[p.id], n = U[p.id] = Math.round((u * 0.82 + parte * 0.18) * 1000) / 1000;
      let d = (65 - K.moral(p.id)) * 0.04 + { g: 0.8, e: 0, p: -0.8 }[x] + C.clamp((n - e) * 7, -3, 1.5); if (j && j.min >= 20) d += C.clamp((j.rt - 6.6) * 1.2, -2, 2.5); K.animo(p.id, d);
      const m = K.moral(p.id); if (m < 38 && !(c.quejas[p.id] > c.hoy - 45)) { c.quejas[p.id] = c.hoy; avisaVest(n < e - 0.12 ? `${p.name} está molesto: su rol es ${K.ROL[R[p.id]][0].toLowerCase()} y viene jugando menos de lo que espera. Dale minutos o cambiale el rol.` : `${p.name} no la está pasando bien: los resultados y su nivel le bajaron el ánimo.`); }
    });
  };
  /** Al empezar una temporada: se van los datos de los que ya no están y los ánimos vuelven hacia lo normal */
  K.renueva = () => { const c = car(), v = new Set(plantel().map(p => p.id)); ['rol', 'mor', 'uso', 'quejas'].forEach(k => { if (c[k]) Object.keys(c[k]).forEach(i => { if (!v.has(i)) delete c[k][i]; }); }); if (c.mor) Object.keys(c.mor).forEach(i => { c.mor[i] = Math.round((65 + (c.mor[i] - 65) * 0.5) * 10) / 10; }); c.uso = {}; K.roles(); K.dorsales(); };
  const tras = K.tras; K.tras = (T, M, sm) => { tras(T, M, sm); const y = yo(), l = M.h === y ? 'h' : M.a === y ? 'a' : null; if (l) { const r = M.r, a = l === 'h' ? r.hg : r.ag, b = l === 'h' ? r.ag : r.hg; K.vestuario(sm, l, a > b ? 'g' : a < b ? 'p' : 'e'); } };
  const cierra = K.cierra; K.cierra = () => { const r = cierra(); K.renueva(); return r; };

  /* ================= Durante el partido ================= */
  /** Duración de cada velocidad, en segundos por tiempo. Se cambian en Mi trayectoria */
  K.SPD = () => { const v = Object.assign({ nor: 60, rap: 30 }, car().opt.dur), t = s => s === 60 ? '1 min' : `${s} s`; return { nor: { n: `Normal (${t(v.nor)} por tiempo)`, h: v.nor }, rap: { n: `Rápida (${t(v.rap)} por tiempo)`, h: v.rap }, inst: { n: 'Instantánea' } }; };
  /** Cuándo se frena solo: id, texto y si viene marcado */
  K.PAUSAS = [['les', 'Se lesiona un jugador mío', 1], ['roja', 'Hay una expulsión', 1], ['can', 'Un jugador mío está agotado', 1], ['fin', 'Quedan 15 minutos y está parejo', 1], ['ht', 'Termina el primer tiempo', 1], ['gol', 'Me hacen un gol', 0], ['tac', 'El rival cambia su planteo', 0]];
  K.pausa = k => { const p = car().opt.pau || {}; return p[k] != null ? !!p[k] : !!K.PAUSAS.find(x => x[0] === k)[2]; };
  const eff = p => p.ovr * (0.76 + 0.24 * Math.pow(Math.max(1, p.energy == null ? 100 : p.energy) / 100, 0.7));
  /** El mejor suplente para un puesto */
  const suple = (T, sl, A) => T.bench.filter(b => sl === 'ARQ' ? b.pos === 'ARQ' : b.pos === sl || (A[b.id] || {}).sec === sl).sort((a, b) => eff(b) - eff(a))[0];
  /** Lo que ve el asistente en este momento: [{ k: clave, t: texto, sub: [sale, entra] } | { k, t, tac: { control: valor } }], lo más urgente primero.
      m = partido, s = lado propio, tac = táctica en uso */
  K.sugiere = (m, s, tac) => {
    const T = m.T[s], R = m.T[s === 'h' ? 'a' : 'h'], d = m.sc[s] - m.sc[s === 'h' ? 'a' : 'h'] + (m.agg ? (m.agg.h - m.agg.a) * (s === 'h' ? 1 : -1) : 0), mm = m.mm, o = [], v = k => tac[k] || 0, quedan = T.subs < T.maxSubs, campo = T.xi.filter(p => p.sl !== 'ARQ'), A = K.atr(T.bench.concat(T.xi)), pil = C.avg(campo.map(p => p.energy)), mas = (k, n) => C.clamp(v(k) + n, -2, 2), n1 = x => Math.round(x);
    if (quedan) {
      const h = T.xi.find(p => p.inj), hb = h && suple(T, h.sl, A); if (hb) o.push({ k: 'les' + h.id, t: `${h.name} sigue jugando lesionado y puede agravarse. ${hb.name} está listo para entrar.`, sub: [h.id, hb.id] });
      campo.filter(p => p.energy < 48 && !p.inj && mm >= 50).sort((a, b) => a.energy - b.energy).some(p => { const b = suple(T, p.sl, A); if (!b || eff(b) < eff(p) + 1) return false; o.push({ k: 'can' + p.id, t: `${p.name} está al ${n1(p.energy)} % de energía. ${b.name} (${b.ovr}) puede rendir más en su lugar.`, sub: [p.id, b.id] }); return true; });
      const y = campo.find(p => p.y === 1 && p.sl === 'DEF' && mm >= 45 && mm < 82), yb = y && suple(T, 'DEF', A); if (yb && yb.ovr >= y.ovr - 4) o.push({ k: 'ama' + y.id, t: `${y.name} tiene amarilla y juega en defensa. Con ${yb.name} no perdés tanto y evitás el riesgo de quedar con uno menos.`, sub: [y.id, yb.id] });
      const q = campo.filter(p => p.rt < 5.4 && p.min >= 55).sort((a, b) => a.rt - b.rt)[0], qb = q && suple(T, q.sl, A); if (qb && qb.ovr >= q.ovr - 5) o.push({ k: 'mal' + q.id, t: `${q.name} no está en su día: lleva un ${nota(q.rt)}. Podés probar con ${qb.name}.`, sub: [q.id, qb.id] });
    }
    if (T.xi.length < R.xi.length && v('men') > -1) o.push({ k: 'menos', t: 'Con uno menos conviene juntarse atrás y no regalar espacios.', tac: { men: mas('men', -1), lin: mas('lin', -1), pre: mas('pre', -1) } });
    if (d < 0 && mm >= 62 && v('men') < 2) o.push({ k: 'pierde' + d, t: `Vas perdiendo y quedan ${Math.max(1, n1(90 - mm))} minutos. Con más gente en ataque vas a llegar más, y también van a llegar más ellos.`, tac: { men: mas('men', 1), rit: mas('rit', 1) } });
    if (d > 0 && mm >= 76 && v('men') > -1) o.push({ k: 'gana', t: 'Falta poco y ganás. Podés bajar la mentalidad y la línea para cuidar el resultado.', tac: { men: mas('men', -1), lin: mas('lin', -1) } });
    const cr = R.car || [0, 0, 0], tot = cr[0] + cr[1] + cr[2], i = cr.indexOf(Math.max(...cr)), mio = ['der', 'centro', 'izq'][i]; if (tot >= 7 && cr[i] / tot > 0.5 && tac.ref !== mio) o.push({ k: 'ref' + mio, t: `De ${tot} ataques del rival, ${cr[i]} fueron por ${mio === 'centro' ? 'el centro' : `tu ${mio === 'izq' ? 'izquierda' : 'derecha'}`}. Podés reforzar ese sector.`, tac: { ref: mio } });
    const rt = R.tac || {}; if (rt.con === 'largo' && v('lin') > 0 && mm >= 15) o.push({ k: 'lin', t: 'El rival tira pelotazos a la espalda de tu defensa. Con la línea más atrás les sacás ese espacio.', tac: { lin: mas('lin', -1) } });
    if ((rt.pre || 0) >= 1 && tac.con === 'corto' && mm >= 15) o.push({ k: 'corto', t: 'El rival presiona arriba y complica tu salida en corto. Una salida mixta evita pérdidas cerca de tu arco.', tac: { con: 'mixto' } });
    const p = T.st.poss / (T.st.poss + R.st.poss || 1); if (mm >= 25 && mm < 80 && p < 0.42 && v('pre') < 1 && pil > 68) o.push({ k: 'pel', t: `Tenés la pelota el ${n1(p * 100)} % del tiempo y el equipo todavía tiene piernas. Podés presionar más arriba.`, tac: { pre: mas('pre', 1) } });
    if (pil < 56 && (v('pre') > 0 || v('int') > 0)) o.push({ k: 'pil', t: `El equipo está al ${n1(pil)} % de energía. Bajar la presión y la intensidad lo ayuda a llegar entero.`, tac: { pre: Math.min(0, v('pre')), int: Math.min(0, v('int')) } }); return o;
  };
  /** Cuánto conviene que patee un jugador, para ordenar una tanda */
  K.penal = (p, a) => p.ovr * 0.2 + a.a * 0.5 + (p.energy == null ? 60 : p.energy) * 0.08 + (p.age < 21 ? -4 : p.age > 29 ? 1.5 : 0) + { ARQ: -30, DEF: -3, MED: 0, DEL: 2 }[p.sl || p.pos];

  /* ================= Balance de decisiones ================= */
  /** Foto del partido desde el lado propio */
  K.foto = (m, s) => { const T = m.T[s], R = m.T[s === 'h' ? 'a' : 'h']; return { m: m.mm, g: T.goals, gc: R.goals, t: T.st.shots, tc: R.st.shots, p: T.st.poss, pc: R.st.poss }; };
  /** Compara los 20 minutos de antes con los 20 de después de cada decisión. S = una foto por minuto, D = [{ m, lab, t }]. No dice de quién es el mérito: solo qué pasó */
  K.balance = (S, D) => {
    const en = m => { let r = S[0]; for (const x of S) { if (x.m > m) break; r = x; } return r; }, fin = S[S.length - 1], tr = (a, b) => { const n = b.m - a.m, q = b.p + b.pc - a.p - a.pc; return { n, t: b.t - a.t, tc: b.tc - a.tc, g: b.g - a.g, gc: b.gc - a.gc, p: q ? Math.round((b.p - a.p) / q * 100) : 50 }; };
    return D.map(d => { const a = tr(en(d.m - 20), en(d.m)), b = tr(en(d.m), en(Math.min(fin.m, d.m + 20))), v = x => x.n ? (x.t - x.tc + (x.g - x.gc) * 2) / x.n * 15 : 0, q = b.n < 8 || a.n < 8 ? 'poco' : v(b) - v(a) > 1.4 ? 'mejor' : v(b) - v(a) < -1.4 ? 'peor' : 'igual'; return Object.assign({}, d, { a, b, q }); });
  };
})(globalThis.CLS);

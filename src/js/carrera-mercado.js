/* Modo Carrera (DT): el mercado. Ventanas, búsqueda, negociaciones en tres etapas, ofertas por jugadores propios, préstamos, libres, renovaciones y los pases de los demás clubes. Sin pantallas: están en carrera-gestion.js.
     neg = [{ id, t: 'compra' | 'prestamo' | 'libre' | 'renueva' | 'opcion', pid, n: nombre, c: club o null, et: 1 club, 2 jugador, 3 contrato, st: 'mio' me toca a mí | 'espera' contestan mañana | 'no' terminó mal | 'ok' firmado, … }]
     rec = [{ id, pid, n, c, v, max, loan, parte, opt, d: día en que vence }]   tr = { jugador: 'v' en venta | 'p' para prestar | 'x' no se vende }   vet = { jugador: día hasta el que no quiere volver a hablar }
     Un jugador de mi club lleva sal = sueldo por año que firmó y bon = premio por título. Un préstamo es p.loan = { from, opt, s: % del sueldo que paga el que lo recibe, t: temporadas } */
(function (C) {
  'use strict';
  const Tn = C.Tourn, K = C.Car, R = C.rnd, car = () => C.db.car, yo = () => C.db.car.club, sis = K.sis, of = K.oficina, eco = K.eco, lindo = K.lindo, sq = id => Tn.sqOf(sis(), id), clubes = () => Tn.clubIds(sis()), n0 = (t, k) => K.fijo(t + (k || '') + car().temp);
  const KP = { facil: 0.92, normal: 1.05, dificil: 1.2 }, KJ = { facil: 12, normal: 0, dificil: -9 }, KW = { facil: 0.94, normal: 1, dificil: 1.12 }, KM = { baja: 0.5, normal: 1, alta: 1.8 };

  /* ================= Ventanas ================= */
  /** Las dos ventanas de la temporada: la de pretemporada y la de mitad */
  K.ventanas = () => { const c = car(), a = K.de(c.ini).a, ago = c.opt.mes !== 'ene'; return [{ n: 0, de: c.ini - 28, a: ago ? K.dia(a, 8, 1) : K.dia(a, 1, 28) }, ago ? { n: 1, de: K.dia(a + 1, 0, 1), a: K.dia(a + 1, 0, 31) } : { n: 1, de: K.dia(a, 6, 1), a: K.dia(a, 6, 31) }]; };
  K.ventana = (d = car().hoy) => car().fin ? null : K.ventanas().find(v => d >= v.de && d <= v.a) || null;
  K.proxVentana = () => K.ventanas().find(v => v.de > car().hoy) || null;

  /* ================= Buscar ================= */
  /** Dónde está un jugador: { p, c: club o null si es libre } */
  const donde = K.donde = pid => { for (const c of clubes()) { const p = sq(c).players.find(x => x.id === pid); if (p) return { p, c }; } const p = (sis().free || []).find(x => x.id === pid); return p ? { p, c: null } : null; };
  const valor = K.valor = (p, c) => C.pValue(p, c ? sq(c) : null, c);
  /** Lugar que ocupa en su plantel entre los de su puesto (0 = el mejor) */
  const lugar = (p, c) => sq(c).players.filter(x => x.pos === p.pos && x !== p && x.ovr > p.ovr).length, TOPE = { ARQ: 1, DEF: 4, MED: 4, DEL: 2 };
  /** ¿Su club lo tiene a la venta? Los que sobran en su puesto y algunos que quieren cambiar de aire */
  const enVenta = K.enVenta = (p, c) => c === yo() ? of().tr[p.id] === 'v' : !p.loan && (lugar(p, c) >= TOPE[p.pos] * 2 + 1 || n0(p.id, 'v') < 0.05);
  /** Todos los que cumplen un filtro: { q: nombre, pos, liga, nat, emin, emax, omin, omax, vmax, que: '' | 'venta' | 'libre' | 'contrato' | 'fav' } */
  K.busca = (f = {}) => {
    const s = sis(), t = C.norm(f.q || ''), liga = f.liga && s.comps.find(c => c.id === f.liga), en = liga && new Set(liga.teams), fav = new Set(of().fav), out = [], mira = (p, c) => {
      if (f.pos && p.pos !== f.pos || f.nat && p.nat !== f.nat || p.age < (+f.emin || 0) || p.age > (+f.emax || 99) || p.ovr < (+f.omin || 0) || p.ovr > (+f.omax || 99) || t && !C.norm(p.name).includes(t) && !(c && C.norm(C.clubName(c)).includes(t))) return; if (f.que === 'fav' && !fav.has(p.id) || f.que === 'venta' && !(c && enVenta(p, c)) || f.que === 'contrato' && !(c && C.ctrOf(p) <= 1)) return;
      const v = c ? valor(p, c) : 0; if (+f.vmax && v > f.vmax * 1e6) return; out.push({ p, c, v });
    }; if (f.que !== 'libre') clubes().forEach(c => { if (c !== yo() && (!en || en.has(c))) sq(c).players.forEach(p => mira(p, c)); }); if (!en && (!f.que || f.que === 'libre' || f.que === 'fav')) (s.free || []).forEach(p => mira(p, null)); return out;
  };
  K.sigue = pid => { const F = of().fav, i = F.indexOf(pid); if (i < 0) F.unshift(pid); else F.splice(i, 1); return i < 0; };

  /* ================= Qué piensa el jugador ================= */
  const PES = { cap: 5, vic: 4.5, tit: 4, rot: 3, pro: 2.4, sup: 1.5, res: 0 }, juegaInt = id => sis().comps.some(c => /^int/.test(c.tipo || '') && (Tn.sysTourn(sis(), c.id) || c).teams.includes(id));
  /** El rol que se imagina en un club: según cómo queda entre los de su puesto */
  const rolEn = K.rolEn = (p, c) => { const i = lugar(p, c), t = TOPE[p.pos]; return i < t ? 'tit' : p.age <= 20 ? 'pro' : i < t * 2 ? 'rot' : i < t * 2 + 2 ? 'sup' : 'res'; };
  /** Clubes que también lo siguen: suben el precio y las pretensiones */
  K.pretenden = p => Math.min(3, Math.floor(n0(p.id, 'p') * (p.ovr >= 80 ? 4 : p.ovr >= 70 || p.age <= 21 ? 2.6 : 1.6)));
  /** Cuánto le interesa ir a un club, de 0 a 100 (acepta desde 45), y por qué */
  const interes = K.interes = (p, de, a, rol) => {
    const s = sis(), mot = [], mas = (t, v) => { v = Math.round(v); if (v) mot.push([t, v]); }, mia = a === yo(), dt = de ? K.tam(a) - K.tam(de) : 0; if (de) mas(dt > 0 ? 'Es un club más grande que el suyo' : 'Es un club más chico que el suyo', C.clamp(dt * 55, -32, 28)); else mas('Hoy no tiene club', 22);
    const niv = K.nivel(a); if (niv < p.ovr - 5) mas('Siente que el equipo le queda chico', Math.max(-30, (niv - p.ovr + 5) * 2.4)); const esp = rolEn(p, a), dr = PES[rol || esp] - PES[esp]; if (rol) mas(dr > 0 ? 'Le gusta el lugar que le ofrecés' : 'Esperaba un lugar más importante', dr * 7); if (PES[rol || esp] >= 4 && de && PES[rolEn(p, de)] < 4) mas('Acá jugaría más que en su club', 12);
    if (de) { const x = juegaInt(a), y = juegaInt(de); if (x !== y) mas(x ? 'Jugaría torneos internacionales' : 'Dejaría de jugar torneos internacionales', x ? 8 : -8); const L = i => (l => l && l.principal ? 1 : 0)(K.ligaDe(i)), dl = L(a) - L(de); if (dl) mas(dl > 0 ? 'Pasaría a una liga principal' : 'Dejaría una liga principal', dl * 10); if ((C.club(de).rivals || []).includes(a)) mas('Son clubes rivales', -26); if (enVenta(p, de)) mas('Su club no lo necesita', 12); else if (C.ctrOf(p) <= 1) mas('Se le termina el contrato', 7); }
    if (mia) { mas(car().dt.rep >= 50 ? 'Tu nombre como técnico pesa' : 'Todavía no te conoce como técnico', (car().dt.rep - 50) / 5); mas('Dificultad elegida', KJ[K.opt('dif')]); } mas('Gustos personales', (n0(p.id, a) - 0.5) * 16); const n = Math.round(C.clamp(50 + mot.reduce((t, x) => t + x[1], 0), 0, 100)); return { n, mot: mot.filter(x => x[0] !== 'Dificultad elegida').sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])) };
  };
  /** Cuánto quiere renovar: ánimo, lugar en el equipo y si siente que el club le queda chico */
  const quiereSeguir = (p, rol) => { const mot = [], mas = (t, v) => { v = Math.round(v); if (v) mot.push([t, v]); }, m = K.moral(p.id), g = p.ovr - K.nivel(yo()), e = rolEn(p, yo()); mas(m >= 60 ? 'Está contento en el club' : 'No está cómodo en el club', (m - 60) * 0.7); mas(PES[rol] >= PES[e] ? 'Se siente valorado' : 'Esperaba un lugar más importante', (PES[rol] - PES[e]) * 7); if (g > 4) mas('Piensa que puede jugar en un club más grande', -(g - 4) * 3); mas('Dificultad elegida', KJ[K.opt('dif')] * 0.8); mas('Gustos personales', (n0(p.id, 'r') - 0.5) * 14); return { n: Math.round(C.clamp(62 + mot.reduce((t, x) => t + x[1], 0), 0, 100)), mot: mot.filter(x => x[0] !== 'Dificultad elegida').sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])) }; };
  /** Lo que pide para firmar: { sal: por año, anios }. Baja si está muy interesado y sube si lo siguen otros */
  const pide = K.pide = N => {
    const { p } = donde(N.pid), ren = N.t === 'renueva', base = Math.max(C.pSal(p), ren ? K.sueldo(p) * 0.92 : 0), int = N.int == null ? 50 : N.int, rol = { cap: 1.08, vic: 1.04, tit: 1, rot: 0.93, pro: 0.9, sup: 0.86, res: 0.82 }[N.rol] || 1;
    return { sal: lindo(base * C.clamp(1.22 - (int - 45) / 160, 0.92, 1.3) * KW[K.opt('dif')] * rol * (1 + 0.04 * (ren ? 0 : K.pretenden(p))) * (0.96 + 0.1 * n0(p.id, 's'))), anios: p.age <= 23 ? 4 : p.age <= 29 ? 3 : p.age <= 32 ? 2 : 1 };
  };

  /* ================= Qué pide el club ================= */
  /** Precio que acepta el club: valor, importancia, contrato, pretendientes, rivalidad, identidad y dificultad */
  const precio = K.precio = (p, c) => {
    const i = lugar(p, c), t = TOPE[p.pos], q = K.identidad(c).k, e = eco(c); let k = KP[K.opt('dif')] * (enVenta(p, c) ? 0.86 : i === 0 ? 1.28 : i < t ? 1.14 : 1) * (1 + 0.05 * K.pretenden(p)) * (0.95 + 0.12 * n0(p.id, 'c')) * ({ gigante: 1.12, vendedor: 0.93 }[q] || 1); if (q === 'cantera' && p.age <= 21) k *= 1.2; if ((C.club(c).rivals || []).includes(yo())) k *= 1.35; if (e.cash < 0) k *= 0.88; return lindo(valor(p, c) * k);
  };
  /** Condiciones de un préstamo: cargo, opción mínima y si lo prestan */
  const condPres = (p, c, N) => { const i = lugar(p, c), v = valor(p, c); return { no: i < TOPE[p.pos] && !enVenta(p, c) && !(p.age <= 21 && i > 0) ? 'Es titular y no lo prestan' : p.age > 32 ? 'A su edad prefieren venderlo' : C.ctrOf(p) <= (N.dur || 1) ? 'Se le termina el contrato antes' : '', v: lindo(v * (0.03 + 0.07 * (1 - (N.parte || 0) / 100)) * (N.dur || 1) * KP[K.opt('dif')]), opt: lindo(v * 1.1 * KP[K.opt('dif')]) }; };

  /* ================= Negociar ================= */
  const neg = id => { const N = of().neg.find(x => x.id === id); if (!N) throw new Error('Esa negociación ya no existe'); return N; }, corta = (N, m, dias) => { N.st = 'no'; N.m = m; if (dias) of().vet[N.pid] = car().hoy + dias; }, vetado = pid => of().vet[pid] > car().hoy;
  K.negDe = pid => of().neg.find(x => x.pid === pid && x.st !== 'no' && x.st !== 'ok');
  const hayLugar = () => { if (K.plantel().length >= 32) throw new Error('El plantel ya tiene 32 jugadores. Primero tiene que salir alguno'); };
  /** Empieza una negociación. t: compra, prestamo, libre, renueva u opcion */
  K.negocia = (t, pid) => {
    const o = of(), ya = K.negDe(pid); if (ya) return ya; const x = donde(pid); if (!x) throw new Error('Ese jugador ya no está en ninguna liga de la carrera'); const { p, c } = x; if (t === 'renueva' && p.ret) throw new Error('Ya anunció que se retira al final de la temporada'); if (car().fin && t !== 'renueva') throw new Error('La temporada terminó. Cerrala para seguir'); if (vetado(pid)) throw new Error(`No quieren volver a hablar hasta el ${K.txt(o.vet[pid], 1)}`);
    if (t === 'renueva') { if (c !== yo() || p.loan) throw new Error('Ese jugador no es del club'); if (C.ctrOf(p) >= 5) throw new Error('Ya tiene contrato por cinco años'); } else if (t === 'opcion') { if (c !== yo() || !p.loan || !p.loan.opt) throw new Error('Ese préstamo no tiene opción de compra'); if (p.loan.opt > K.puedo()) throw new Error('No alcanza el presupuesto de fichajes'); } else { hayLugar(); if (c === yo()) throw new Error('Ya está en tu club'); if (c && t === 'libre' || !c && t !== 'libre') throw new Error(c ? 'Ese jugador ya tiene club' : 'No tiene club: se negocia directo con él'); if (eco().ban) throw new Error('La federación no nos deja fichar hasta ordenar las cuentas'); if (c && !K.ventana()) throw new Error('El mercado está cerrado'); if (p.loan) throw new Error('Está a préstamo: su club no lo puede negociar'); }
    const N = { id: C.uid(), t, pid, n: p.name, c: c === yo() ? null : c, et: t === 'compra' || t === 'prestamo' ? 1 : 2, st: 'mio', r: 0, d: car().hoy, rol: c === yo() ? K.roles()[pid] : rolEn(p, yo()) }; if (t === 'opcion') { N.c = p.loan.from; N.v = p.loan.opt; } o.neg.unshift(N); return N;
  };
  K.abandona = id => { const N = neg(id); if (N.st === 'mio' || N.st === 'espera') corta(N, 'Dejaste la negociación.', 0); };
  /** Etapa 1: propuesta al club. o = { v, cambio: jugador mío, parte: % del sueldo que pago, opt, dur }. Contesta al día siguiente, o en el momento si es el último día */
  K.ofrece = (id, o) => {
    const N = neg(id); if (N.et !== 1 || N.st !== 'mio') throw new Error('Ahora no se puede mandar una propuesta'); const v = Math.round(+o.v || 0); if (v < 0) throw new Error('Poné un monto válido'); if (v > K.puedo()) throw new Error(`Podés gastar hasta ${C.money(K.puedo())}`); const w = K.ventana(); if (!w) throw new Error('El mercado está cerrado');
    if (o.cambio) { const q = K.plantel().find(p => p.id === o.cambio); if (!q || q.loan) throw new Error('Ese jugador no se puede incluir'); } if (N.t === 'prestamo') { N.parte = C.clamp(Math.round(+o.parte || 0), 0, 100); N.opt = Math.max(0, Math.round(+o.opt || 0)); N.dur = +o.dur === 2 ? 2 : 1; } Object.assign(N, { v, cambio: N.t === 'compra' && o.cambio || null, st: 'espera', d: car().hoy, resp: '' }); if (car().hoy >= w.a) contestaClub(N); return N;
  };
  /** La respuesta del club: acepta, pide otra cosa o rechaza */
  const contestaClub = N => {
    const x = donde(N.pid); if (!x || x.c !== N.c) return corta(N, x && x.c ? `${N.n} ya se fue a ${C.clubName(x.c)}.` : `${N.n} ya no está en ese club.`); const { p, c } = x, dice = (t, imp) => K.avisa(C.clubName(c), t, imp, 'dt-me:neg'), nc = C.clubName(c); N.st = 'mio'; N.r++;
    if (N.t === 'prestamo') { const q = condPres(p, c, N); if (q.no) { corta(N, `${q.no}.`, 20); return dice(`No prestamos a ${N.n}. ${q.no}.`, 1); } const faltaO = N.opt && N.opt < q.opt * 0.97; if (N.v >= q.v * 0.97 && !faltaO) { N.et = 2; N.resp = ''; return dice(`Aceptamos prestarte a ${N.n}. Ahora hablá con el jugador.`, 1); } if (N.r >= 3) { corta(N, 'El club cortó la negociación.', 25); return dice(`No llegamos a un acuerdo por ${N.n}.`, 1); } N.ped = { v: Math.max(q.v, 0), opt: faltaO ? q.opt : 0 }; N.resp = `Piden ${C.money(q.v)} de cargo${faltaO ? ` y una opción de ${C.money(q.opt)}` : ''}.`; return dice(`Por ${N.n} pedimos ${C.money(q.v)}${faltaO ? ` y que la opción de compra sea de ${C.money(q.opt)}` : ''}.`, 1); }
    const q = precio(p, c), m = N.cambio && K.plantel().find(z => z.id === N.cambio), cred = m ? Math.round(valor(m, yo()) * (lugar(m, c) < TOPE[m.pos] ? 0.92 : 0.7)) : 0, da = N.v + cred, l = lugar(p, c), nv = l === 0 && !enVenta(p, c) && K.identidad(c).k === 'gigante' && K.tam(yo()) < 0.6; if (nv && da < q * 1.5) { corta(N, 'No está en venta.', 30); return dice(`${N.n} no está en venta.`, 1); }
    if (da >= q * 0.985) { N.et = 2; N.resp = ''; return dice(`Aceptamos tu propuesta por ${N.n}. Ahora hablá con el jugador.`, 1); } const pid1 = lindo(Math.max(0, Math.max(q, N.r === 1 ? q * 1.04 : q) - cred));
    if (da < q * 0.6 && N.r >= 2 || N.r >= 4) { corta(N, 'El club cortó la negociación.', 25); return dice(`Tus propuestas por ${N.n} están lejos de lo que vale. No seguimos hablando.`, 1); } N.ped = { v: pid1 }; N.resp = da < q * 0.6 ? `Rechazaron la propuesta: está muy lejos. Piden ${C.money(pid1)}${m ? ` además de ${m.name}` : ''}.` : `Piden ${C.money(pid1)}${m ? ` además de ${m.name}` : ''}.`; dice(`Por ${N.n} queremos ${C.money(pid1)}${m ? ` y a ${m.name}` : ''}.`, 1);
  };
  /** Etapa 2: hablar con el jugador y proponerle un rol. Una sola mejora de la propuesta. Devuelve { ok, n, mot } */
  K.habla = (id, rol) => {
    const N = neg(id); if (N.et !== 2 || N.st !== 'mio') throw new Error('Primero tiene que aceptar el club'); if (!K.ROL[rol]) throw new Error('Elegí un rol'); const { p } = donde(N.pid), I = N.t === 'renueva' ? quiereSeguir(p, rol) : interes(p, N.t === 'opcion' ? null : N.c, yo(), rol), ok = I.n >= 45; N.rol = rol; N.int = I.n; N.mot = I.mot.slice(0, 4); N.h = (N.h || 0) + 1;
    if (ok && N.cambio) { const m = K.plantel().find(z => z.id === N.cambio), J = m && interes(m, yo(), N.c); if (!m || J.n < 30) { corta(N, `${m ? m.name : 'El jugador del cambio'} no quiere ir a ${C.clubName(N.c)}.`, 10); return { ok: false, n: I.n, mot: N.mot }; } }
    if (ok) { N.et = 3; N.r = 0; N.ped = N.t === 'prestamo' ? null : pide(N); N.resp = ''; } else if (N.h >= 2 || I.n < 25) corta(N, N.t === 'renueva' ? 'No quiere renovar por ahora.' : 'El jugador no quiere venir.', 45); else N.resp = 'No lo convence. Podés ofrecerle un rol mejor una sola vez.'; return { ok, n: I.n, mot: N.mot };
  };
  /** Etapa 3: contrato. o = { sal: por año, anios, prima, bono: premio por título }. En un préstamo no se discute el sueldo */
  K.contrato = (id, o = {}) => {
    const N = neg(id); if (N.et !== 3 || N.st !== 'mio') throw new Error('Primero tiene que aceptar el jugador'); const x = donde(N.pid); if (!x) { corta(N, 'El jugador ya no está disponible.'); return N; } const { p } = x, ren = N.t === 'renueva', w = K.masaSal(), tope = of().pre.s; if (N.t !== 'renueva' && N.t !== 'opcion' && N.t !== 'libre' && !K.ventana()) { corta(N, 'Cerró el mercado.'); return N; }
    if (N.t === 'prestamo') { const s = C.pSal(p) * N.parte / 100; if (w + s > tope) throw new Error(`Con su sueldo te pasás del presupuesto por ${C.money(w + s - tope)} al año`); return firma(N, x, {}); }
    const sal = Math.round(+o.sal || 0), a = Math.round(+o.anios || 0), pr = Math.max(0, Math.round(+o.prima || 0)), bo = Math.max(0, Math.round(+o.bono || 0)); if (!(sal > 0)) throw new Error('Poné un sueldo'); if (!(a >= 1 && a <= 5)) throw new Error('El contrato va de 1 a 5 años'); const extra = sal - (ren || N.t === 'opcion' ? K.costo(p) : 0); if (extra > 0 && w + extra > tope) throw new Error(`Con ese sueldo te pasás del presupuesto por ${C.money(w + extra - tope)} al año`); if (pr + (ren ? 0 : N.v || 0) > K.puedo()) throw new Error('La prima no entra en el presupuesto de fichajes');
    const q = N.ped, vale = sal + pr / a + bo * 0.25, busca = q.sal * (1 + 0.04 * Math.abs(a - q.anios)); N.r++; if (vale >= busca * 0.985) return firma(N, x, { sal, a, pr, bo }); if (vale < busca * 0.6 || N.r >= 4) { corta(N, ren ? 'No hubo acuerdo por el contrato.' : 'El jugador se cansó de negociar.', ren ? 45 : 30); K.animo(N.pid, ren ? -6 : 0); return N; }
    N.ped = { sal: lindo(Math.max(q.sal * 0.94, Math.min(q.sal, q.sal * 0.97))), anios: q.anios }; if (N.r >= 3) N.ped.sal = Math.max(N.ped.sal, lindo(q.sal * 0.98)); N.resp = `No acepta. Pide ${C.money(N.ped.sal)} por año durante ${N.ped.anios === 1 ? 'un año' : `${N.ped.anios} años`}${a !== q.anios ? '. Con otra duración pide un poco más' : ''}.`; return N;
  };
  /** Los pases que no pasan por el motor (libres, opciones de compra y juveniles) también quedan en el historial del mundo */
  K.asienta = (p, de, a, v, loan) => { const s = sis(), X = s.xfers = s.xfers || []; X.unshift({ name: p.name, pos: p.pos, age: p.age, ovr: p.ovr, nat: p.nat, kind: 'L', from: de ? C.clubName(de) : 'Libre', to: C.clubName(a), v, loan: !!loan, season: s.season, year: s.year || null }); if (X.length > 1500) X.length = 1500; };
  /** Saca a un jugador de un plantel y lo pone en otro sin plata de por medio */
  const pasa = (p, de, a) => { const f = de ? sq(de) : null, t = sq(a), arma = (q, id) => { const x = Object.assign({}, C.club(id), { players: q.players, starters: q.starters || [], captain: q.captain }); C.ensureLineup(x); q.players = x.players; q.starters = x.starters; q.captain = x.captain; }; if (f) { f.players = f.players.filter(x => x.id !== p.id); arma(f, de); } else sis().free = sis().free.filter(x => x.id !== p.id); t.players.push(p); arma(t, a); };
  const entra = (p, N, o) => { const c = car(); if (o.sal) { p.sal = o.sal; p.ctr = o.a; if (o.bo) p.bon = o.bo; else delete p.bon; } c.rol = c.rol || {}; c.rol[p.id] = N.rol === 'cap' ? 'vic' : N.rol; if (N.rol === 'cap' || N.rol === 'vic') K.plantel().forEach(q => { if (q !== p && q.id !== p.id && c.rol[q.id] === 'vic') c.rol[q.id] = 'tit'; }); (c.mor = c.mor || {})[p.id] = 72; delete p.num; K.dorsales(); of().fav = of().fav.filter(i => i !== p.id); };
  const firma = (N, x, o) => {
    const s = sis(), O = of(), c = car(), { p } = x, v = N.v || 0, paga = (con, n, t) => { if (n) { O.pre.f = Math.max(0, O.pre.f - n); c.dt.gas += n; K.anota(con, -n, t); } };
    if (N.t === 'renueva') { p.sal = o.sal; p.ctr = o.a; if (o.bo) p.bon = o.bo; else delete p.bon; K.animo(p.id, 8); if (N.rol !== K.roles()[p.id]) try { K.ponRol(p.id, N.rol); } catch (e) { } K.avisa('Directiva', `${p.name} renovó por ${o.a === 1 ? 'un año' : `${o.a} años`}.`, 0, 'plantel'); }
    else if (N.t === 'libre') { hayLugar(); delete p.from; delete p.fs; pasa(p, null, yo()); entra(p, N, o); K.avisa('Directiva', `${p.name} llega libre y firma por ${o.a === 1 ? 'un año' : `${o.a} años`}.`, 0, 'plantel'); Tn.news(s, `${C.clubName(yo())} ficha al libre ${p.name} (${p.ovr}).`, '🆓'); }
    else if (N.t === 'opcion') { const de = p.loan.from; [eco(), eco(de)].forEach((e, i) => { e.cash += i ? v : -v; }); delete p.loan; paga('Compra de jugadores', v, `Opción de ${p.name}`); entra(p, N, o); K.avisa('Directiva', `Compramos a ${p.name}, que estaba a préstamo.`, 0, 'plantel'); Tn.news(s, `${C.clubName(yo())} compra a ${p.name} tras el préstamo (${C.money(v)}).`, '🔁'); }
    else {
      hayLugar(); const de = x.c, m = N.cambio && K.plantel().find(z => z.id === N.cambio), fijo = N.t === 'prestamo'; if (!C.E('transfer', s, de, yo(), p.id, v, fijo, '')) { corta(N, 'No se pudo hacer el pase.'); return N; } if (fijo) p.loan = { from: de, opt: N.opt || 0, s: N.parte, t: N.dur }; paga(fijo ? 'Préstamos' : 'Compra de jugadores', v, `${p.name}, de ${C.clubName(de)}`); if (m) { limpia(m); C.E('transfer', s, yo(), de, m.id, 0, false, ''); K.once(); } entra(p, N, o);
      K.avisa('Directiva', fijo ? `${p.name} llega a préstamo por ${N.dur === 2 ? 'dos temporadas' : 'una temporada'}.` : `${p.name} es nuevo jugador del club.`, 0, 'plantel'); if (!fijo) { const i = K.identidad().k; if (i === 'cantera' && p.age >= 30) K.confia(-2); if (i === 'gigante' && p.ovr >= K.nivel(yo()) + 2) K.confia(3); } if (v) O.caras = O.caras || [];
    }
    if (o.pr) { eco().cash -= o.pr; paga('Primas', o.pr, `Firma de ${p.name}`); } eco().debt = Math.max(0, -eco().cash); N.st = 'ok'; N.f = car().hoy; if (N.t !== 'renueva') { if (N.t === 'libre' || N.t === 'opcion') K.asienta(p, N.t === 'opcion' ? N.c : null, yo(), v); O.alta = O.alta || []; O.alta.unshift({ n: p.name, c: x.c && x.c !== yo() ? C.clubName(x.c) : N.t === 'opcion' ? C.clubName(N.c) : 'Libre', v, t: N.t, d: car().hoy, temp: car().temp }); if (O.alta.length > 60) O.alta.pop(); } return N;
  };

  /* ================= Jugadores propios ================= */
  const limpia = p => { const c = car(), o = of(); delete p.sal; delete p.bon; delete p.ret; ['rol', 'mor', 'uso', 'quejas'].forEach(k => { if (c[k]) delete c[k][p.id]; }); delete o.tr[p.id]; o.rec = o.rec.filter(x => x.pid !== p.id); o.neg.forEach(N => { if (N.pid === p.id && N.st === 'mio') corta(N, 'Ya no está en el club.'); }); };
  /** ¿Puede salir sin dejar corto al equipo? */
  const puedeIrse = p => { const P = K.plantel(); if (p.loan) throw new Error('Está a préstamo: no es del club'); if (P.length <= 18) throw new Error('Con menos de 18 jugadores no podés armar el equipo. Primero sumá a alguien'); if (P.filter(x => x.pos === p.pos).length <= (p.pos === 'ARQ' ? 2 : 4)) throw new Error('Te quedarías sin recambio en ese puesto'); };
  /** Marca a un jugador: 'v' en venta, 'p' para prestar, 'x' no se vende, '' nada. Ponerlo en venta molesta a los que juegan */
  K.marca = (pid, t) => { const o = of(), p = K.plantel().find(x => x.id === pid); if (!p) return; if (p.loan) throw new Error('Está a préstamo: no es del club'); const era = o.tr[pid]; if (!t) delete o.tr[pid]; else o.tr[pid] = t; if (t === 'v' && era !== 'v' && PES[K.roles()[pid]] >= 3) K.animo(pid, -8); if (t === 'x' && era !== 'x') K.animo(pid, 2); };
  /** Llega una oferta de otro club */
  const oferta = () => {
    const o = of(), s = sis(), P = K.plantel().filter(p => !p.loan && !o.rec.some(x => x.pid === p.id) && !vetado('o' + p.id)); if (P.length < 12) return; const g = new Set(K.once().xi), t = p => o.tr[p.id], p = R.wpick(P, x => t(x) === 'v' ? 60 : t(x) === 'p' ? 45 : t(x) === 'x' ? 1 : K.moral(x.id) < 45 ? 14 : x.age <= 31 ? 4 + Math.max(0, x.ovr - K.nivel(yo()) + 4) : 1), pr = t(p) === 'p' || t(p) !== 'v' && !g.has(p.id) && p.age <= 23 && R.chance(0.35), val = valor(p, yo()), v0 = t(p) === 'v' ? 0.7 : 0.8;
    const L = clubes().filter(i => i !== yo() && !eco(i).ban && K.nivel(i) <= p.ovr + 7 && K.nivel(i) >= p.ovr - 11 && sq(i).players.length < 30 && lugar(p, i) < TOPE[p.pos] * 2 && Tn.spend(s, i) >= val * (pr ? 0.05 : v0)); if (!L.length) return; const c = R.wpick(L, i => 1 + K.tam(i) * 2 + (lugar(p, i) < TOPE[p.pos] ? 2 : 0)), caja = Tn.spend(s, c), x = { id: C.uid(), pid: p.id, n: p.name, c, d: car().hoy + 6 };
    if (pr) { if (C.ctrOf(p) <= 1) return; Object.assign(x, { loan: 1, v: lindo(Math.min(caja, val * R.f(0, 0.05))), parte: R.pick([50, 60, 75, 100]), opt: R.chance(0.4) ? lindo(val * R.f(0.95, 1.2)) : 0, max: 0 }); x.max = x.v * 1.4; } else { x.v = lindo(Math.min(caja, val * R.f(v0, 1.12))); x.max = Math.min(caja, val * R.f(0.98, 1.42)); if (x.max < x.v) x.max = x.v; }
    o.rec.unshift(x); K.avisa(C.clubName(c), pr ? `Queremos a ${p.name} a préstamo hasta el final de la temporada.` : `Ofrecemos ${C.money(x.v)} por ${p.name}.`, 1, 'dt-me:rec');
  };
  /** Contesta una oferta: 'si', 'no' o un monto como contraoferta. Devuelve qué pasó, en palabras */
  K.responde = (id, r) => {
    const o = of(), x = o.rec.find(z => z.id === id); if (!x) throw new Error('Esa oferta ya no está'); const p = K.plantel().find(z => z.id === x.pid), saca = () => { o.rec = o.rec.filter(z => z !== x); }, nc = C.clubName(x.c); if (!p) { saca(); return 'Ya no está en el club.'; }
    if (r === 'no') { saca(); o.vet['o' + p.id] = car().hoy + 12; const d = K.tam(x.c) - K.tam(yo()); if (!x.loan && d > 0.15 && o.tr[p.id] !== 'x' && n0(p.id, 'amb') < 0.55) { K.animo(p.id, -7); return `Rechazaste la oferta. A ${p.name} le hubiera gustado ir a ${nc} y quedó molesto.`; } return 'Rechazaste la oferta.'; }
    if (!K.ventana()) throw new Error('El mercado está cerrado'); puedeIrse(p); if (r !== 'si') { const v = Math.round(+r); if (!(v > 0)) throw new Error('Poné un monto válido'); if (v <= x.v) { /* pide menos de lo que ofrecen: se cierra en lo ofrecido */ } else if (v <= x.max) x.v = v; else { x.r = (x.r || 0) + 1; if (v > x.max * 1.35 || x.r >= 3) { saca(); return `${nc} no llega a ese monto y se retiró.`; } x.v = lindo(Math.min(x.max, x.v + (x.max - x.v) * 0.7)); return `${nc} no llega a ese monto. Sube su oferta a ${C.money(x.v)}.`; } }
    if (x.loan && C.ctrOf(p) <= 1) throw new Error('Se le termina el contrato. Renovalo antes de prestarlo'); if (!x.loan) { const I = interes(p, yo(), x.c); if (I.n < (o.tr[p.id] === 'v' ? 12 : 26)) { saca(); return `${p.name} no quiere ir a ${nc} y la venta se cae.`; } } vende(p, x); return x.loan ? `${p.name} se va a préstamo a ${nc}.` : `${p.name} se va a ${nc} por ${C.money(x.v)}.`;
  };
  const vende = (p, x) => {
    const eti = x.loan ? [] : K.etiquetas(p).map(e => e.k);
    const s = sis(), o = of(), c = car(), g = new Set(K.once().xi), tit = g.has(p.id), sal = K.sueldo(p), bon = p.bon; if (!x.loan) limpia(p); else { delete o.tr[p.id]; o.rec = o.rec.filter(z => z.pid !== p.id); } if (!C.E('transfer', s, yo(), x.c, p.id, x.v, !!x.loan, '')) { p.sal = sal; if (bon) p.bon = bon; throw new Error('El otro club ya no tiene la plata'); }
    if (x.loan) p.loan = { from: yo(), opt: x.opt || 0, s: x.parte, t: 1 }; K.anota(x.loan ? 'Préstamos' : 'Venta de jugadores', x.v, `${p.name}, a ${C.clubName(x.c)}`); if (!x.loan) c.dt.ven += x.v; o.pre.f += Math.round(x.v * { relajada: 1, realista: 0.8, estricta: 0.6 }[K.opt('eco')]); K.once(); (o.baja = o.baja || []).unshift({ n: p.name, c: C.clubName(x.c), v: x.v, t: x.loan ? 'prestamo' : 'venta', d: c.hoy, temp: c.temp }); if (o.baja.length > 60) o.baja.pop();
    if (!x.loan && tit && p.ovr >= K.nivel(yo()) + 3) { K.confia(-3); K.plantel().forEach(q => K.animo(q.id, -1.5)); } if (eti.includes('ido') || eti.includes('ref')) { K.plantel().forEach(q => K.animo(q.id, -2.5)); K.confia(eti.includes('ido') ? -4 : -1); K.avisa('Vestuario', `La salida de ${p.name} se siente en el plantel${eti.includes('ido') ? ' y entre los hinchas' : ''}.`, 0, 'dt-pl:ves'); } if ((C.club(yo()).rivals || []).includes(x.c) && !x.loan) K.confia(-4);
  };
  /** Rescinde el contrato: se paga la mitad de lo que falta y queda libre */
  K.costoRescinde = p => lindo(K.sueldo(p) * C.ctrOf(p) * 0.5);
  K.rescinde = pid => { const p = K.plantel().find(x => x.id === pid), v = K.costoRescinde(p); puedeIrse(p); if (eco().cash < v) throw new Error('La caja no alcanza para la indemnización'); limpia(p); K.mueve('Indemnizaciones', -v, p.name); const q = sq(yo()); q.players = q.players.filter(x => x !== p && x.id !== pid); q.starters = q.starters.filter(i => i !== pid); if (q.captain === pid) q.captain = q.starters[0]; K.once(); delete p.ctr; p.from = yo(); p.fs = sis().season; (sis().free = sis().free || []).unshift(p); };
  /** Trae de vuelta a un cedido. Solo en la ventana de mitad de temporada */
  K.repatria = pid => { const w = K.ventana(), x = K.cedidos().find(z => z.p.id === pid); if (!x) throw new Error('Ese jugador no está cedido'); if (!w || w.n !== 1) throw new Error('Solo podés hacerlo volver en la ventana de mitad de temporada'); delete x.p.loan; pasa(x.p, x.club, yo()); K.roles(); K.dorsales(); };
  /** Partidos y nota de un jugador en su club actual, esta temporada */
  K.rinde = (pid, c) => { const o = { pj: 0, g: 0, a: 0, rt: 0, rn: 0 }; K.torneos().forEach(T => { const r = T.stats[pid]; if (r && r.c === c) Object.keys(o).forEach(k => { o[k] += r[k] || 0; }); }); return o; };

  /* ================= El asistente ================= */
  /** Qué puestos reforzar: [{ pos, m: media de los que juegan, n: cuántos hay, u: urgencia }] */
  K.necesita = () => { const P = K.plantel(), niv = K.nivel(yo()); return Object.keys(TOPE).map(pos => { const L = P.filter(p => p.pos === pos).sort((a, b) => b.ovr - a.ovr), t = L.slice(0, TOPE[pos]), m = t.length ? C.avg(t.map(p => p.ovr)) : 0, viejos = t.filter(p => p.age >= 32).length; return { pos, peor: t.length ? t[t.length - 1].ovr : 0, m: Math.round(m), n: L.length, u: (niv - m) * 1.5 + Math.max(0, TOPE[pos] * 2 - L.length) * 3 + viejos * 1.5 }; }).sort((a, b) => b.u - a.u); };
  /** Refuerzos posibles: mejoran un puesto, entran en el presupuesto y vendrían. [{ p, c, v, pos, int }] */
  K.recomienda = (max = 6) => {
    const plata = K.puedo(), aire = of().pre.s - K.masaSal(), N = K.necesita().slice(0, 2), out = []; if (!K.ventana() || eco().ban) return out; N.forEach(({ pos, m, peor }) => { const L = K.busca({ pos, omin: peor - 6 }).filter(x => (x.p.ovr > peor || x.p.age <= 21 && C.potOf(x.p) >= peor + 4) && x.p.age <= 32 && !x.p.loan && !vetado(x.p.id) && !K.negDe(x.p.id) && C.pSal(x.p) <= aire && x.v * (x.c ? 1.1 : 0) <= plata); L.forEach(x => { x.u = (x.p.ovr - m) * 3 + (x.p.age <= 23 ? (C.potOf(x.p) - x.p.ovr) * 0.8 : 0) - (x.p.age - 26) * 0.5 - x.v / Math.max(plata, 1e6) * 6; }); L.sort((a, b) => b.u - a.u).slice(0, 14).map(x => Object.assign(x, { pos, int: interes(x.p, x.c, yo()).n })).filter(x => x.int >= 45).slice(0, max / 2).forEach(x => out.push(x)); });
    /* si no alcanza para comprar, propone préstamos */
    if (out.length < 3) N.forEach(({ pos, peor }) => K.busca({ pos, omin: peor + 1 }).filter(x => x.c && !x.p.loan && x.p.age <= 32 && !out.some(y => y.p === x.p) && !vetado(x.p.id) && !K.negDe(x.p.id) && C.pSal(x.p) <= aire && (q => !q.no && q.v <= plata)(condPres(x.p, x.c, { parte: 100, dur: 1 }))).sort((a, b) => b.p.ovr - a.p.ovr).slice(0, 14).map(x => Object.assign(x, { pos, pr: 1, int: interes(x.p, x.c, yo()).n })).filter(x => x.int >= 45).slice(0, max / 2).forEach(x => out.push(x))); return out;
  };
  /** Lo que espera una decisión: [{ t, ir }] */
  K.pendientes = () => {
    const c = car(), o = of(), L = [], n = (k, a, b) => k === 1 ? a : `${k} ${b}`; if (c.libre) return [{ t: 'Elegí tu próximo club', ir: 'dt-of' }]; if (o.rec.length) L.push({ t: n(o.rec.length, 'Una oferta por un jugador tuyo', 'ofertas por jugadores tuyos'), ir: 'dt-me:rec' }); const m = o.neg.filter(x => x.st === 'mio'); if (m.length) L.push({ t: m.length === 1 ? `Seguir la negociación por ${m[0].n}` : `${m.length} negociaciones esperan tu respuesta`, ir: 'dt-me:neg' }); if (o.ofe.length) L.push({ t: n(o.ofe.length, 'Otro club te quiere como técnico', 'clubes te quieren como técnico'), ir: 'dt-of:clubes' });
    const v = K.plantel().filter(p => !p.loan && !p.ret && C.ctrOf(p) <= 1 && !vetado(p.id)); if (v.length) L.push({ t: n(v.length, `A ${v[0].name} se le termina el contrato`, 'contratos terminan esta temporada'), ir: 'dt-me:con' }); if (eco().cash < 0) L.push({ t: 'La caja está en rojo', ir: 'dt-of:plata' }); if (K.masaSal() > o.pre.s) L.push({ t: 'Te pasaste del presupuesto de sueldos', ir: 'dt-of:plata' }); return L;
  };

  /* ================= Los demás clubes ================= */
  /** Al abrir una ventana, el motor del Campeonato libre arma las ofertas entre los demás. Acá se reparten por día */
  const abreVentana = w => {
    const o = of(), s = sis(); s.mkt = null; s.market = true; try { Tn.mktGen(s); } finally { s.market = false; } const L = ((s.mkt || {}).offers || []).filter(x => x.buyer !== yo() && x.seller !== yo()); if (s.mkt) { s.mkt.offers = L; s.mkt.done = false; } const de = car().hoy, n = Math.max(1, w.a - de); o.ia = L.filter(() => !w.n || R.chance(0.6)).map(x => [de + Math.floor(Math.pow(R.r(), 0.8) * n), x.id]).sort((a, b) => a[0] - b[0]);
    K.avisa('Mercado', `Abrió el mercado de pases. Cierra el ${K.txt(w.a)}.`, w.n ? 1 : 0, 'dt-me'); if (w.n) K.plantel().filter(p => p.loan).forEach(p => { const u = (car().uso || {})[p.id], e = K.ROL[K.roles()[p.id]][1]; if (u != null && u < e - 0.25 && car().act.pj >= 12) { const de = p.loan.from; delete p.loan; limpia(p); pasa(p, yo(), de); K.once(); K.avisa(C.clubName(de), `${p.name} jugó menos de lo acordado. Hacemos valer la cláusula y vuelve con nosotros.`, 1, 'plantel'); } });
  };
  const cierraVentana = () => { const o = of(), s = sis(); o.neg.forEach(N => { if ((N.t === 'compra' || N.t === 'prestamo') && (N.st === 'mio' || N.st === 'espera')) corta(N, 'Cerró el mercado.'); }); o.rec = []; o.ia = []; s.mkt = null; if ((s.free || []).length) Tn.autoFree(s); K.avisa('Mercado', 'Cerró el mercado de pases.', 0, 'dt-me'); };
  const dia = () => {
    const o = of(), s = sis(), h = car().hoy, w = K.ventana(), key = w ? car().temp + '-' + w.n : ''; if (w && o.vn !== key) { o.vn = key; abreVentana(w); } else if (!w && o.vn && o.vn !== 'c' + car().temp) { const abierta = o.vn[0] !== 'c'; o.vn = 'c' + car().temp; if (abierta) cierraVentana(); }
    o.neg = o.neg.filter(N => (N.st !== 'no' && N.st !== 'ok') || h - N.d < 40); o.neg.filter(N => N.st === 'espera' && N.d < h).forEach(contestaClub); o.neg.filter(N => N.st === 'mio' && N.et < 3 && N.c && N.t !== 'opcion' && h - N.d > 1).forEach(N => { const x = donde(N.pid); if (!x || x.c !== N.c) corta(N, x && x.c ? `Se fue a ${C.clubName(x.c)}.` : 'Ya no está en su club.'); }); o.rec = o.rec.filter(x => x.d >= h);
    if (w) { while (o.ia.length && o.ia[0][0] <= h) { const id = o.ia.shift()[1], x = s.mkt && s.mkt.offers.find(z => z.id === id); if (!x || x.st !== 'p') continue; C.E('mktAuto', s, [id]); if (x.st === 'a') { const p = sq(x.seller).players.find(z => z.id === x.pid); if (p && !p.loan && Tn.spend(s, x.buyer) >= C.E('offerPrice', x)) C.E('transfer', s, x.seller, x.buyer, x.pid, C.E('offerPrice', x), !!x.loan, ''); } } if (R.chance(0.1 * KM[K.opt('mer')] + (Object.values(o.tr).some(t => t !== 'x') ? 0.16 : 0))) oferta(); if (w.a - h === 3) K.avisa('Mercado', 'Quedan tres días para que cierre el mercado.', 0, 'dt-me'); }
    const f = K.de(h); if (f.d === 5 && (f.m === K.de(car().ini + 150).m)) { const L = K.plantel().filter(p => !p.loan && C.ctrOf(p) <= 1); if (L.length) K.avisa('Asistente', `${L.length === 1 ? `A ${L[0].name} se le termina el contrato` : `A ${L.length} jugadores se les termina el contrato`} al final de la temporada. Si no renuevan, se van libres.`, 1, 'dt-me:con'); }
  };
  const pasaDia = K.pasa; K.pasa = function* () { const h = car().hoy; yield* pasaDia(); if (car().hoy !== h && !car().libre) dia(); };
  /** Antes de cerrar: los préstamos que no se compraron vuelven, y quedan anotados los que se van libres */
  let libresMios = []; K.antesDeCerrar = () => { const o = of(); K.plantel().forEach(p => { if (p.loan) p.loan.opt = 0; }); libresMios = K.plantel().filter(p => !p.loan && C.ctrOf(p) <= 1).map(p => p.id); o.neg.forEach(N => { if (N.st === 'mio' || N.st === 'espera') corta(N, 'Terminó la temporada.'); }); };
  K.despuesDeCerrar = () => {
    const o = of(), P = K.plantel(), v = new Set(P.map(p => p.id)); P.forEach(p => { if (!p.sal && !p.loan) p.sal = C.pSal(p); }); (sis().free || []).forEach(p => { delete p.sal; delete p.bon; }); const L = (sis().free || []).filter(p => libresMios.includes(p.id)); if (L.length) K.avisa('Asistente', `Se ${L.length === 1 ? 'fue libre' : 'fueron libres'}: ${L.map(p => p.name).join(', ')}.`, 0, 'plantel'); libresMios = []; Object.keys(o.tr).forEach(i => { if (!v.has(i)) delete o.tr[i]; }); Object.keys(o.vet).forEach(i => { if (o.vet[i] <= car().hoy) delete o.vet[i]; }); K.roles(); K.dorsales(); K.once();
    o.ia = []; o.vn = ''; dia();
  };
  /** Una carrera nueva abre la oficina y la primera ventana */
  const crea = K.crea; K.crea = o => { const d = crea(o), era = C.db; C.db = d; try { of(); dia(); } finally { C.db = era; } return d; };
})(globalThis.CLS);

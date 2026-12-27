/* Modo Carrera (DT): la lógica, sin pantallas (están en carrera-ui.js).
   Una carrera es una partida aparte (guardado.js) con C.db.car y un solo campeonato: C.db.systems[0]. Los torneos, los partidos y el cierre de temporada son los de Campeonato libre;
   acá se decide qué día se juega cada cosa y qué pasa entre un día y otro.
     C.db.car = { v, ranura, dt, club, opt, temp, ini, hoy, fin, plan, cal, buzon, hist, act }
     ini = sábado de la primera fecha. plan = { competición: { etapa: [tramo, …] } }. cal = { torneo: { partido: día } }. Los días son números: días desde 1970 */
(function (C) {
  'use strict';
  const Tn = C.Tourn, K = C.Car = {}, car = () => C.db.car, sis = K.sis = () => C.db.systems[0];

  /* ================= Fechas ================= */
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'], MESES = K.MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const dia = K.dia = (a, m, d) => Date.UTC(a, m, d) / 864e5, sem = K.sem = n => ((n + 4) % 7 + 7) % 7, de = K.de = n => { const x = new Date(n * 864e5); return { a: x.getUTCFullYear(), m: x.getUTCMonth(), d: x.getUTCDate() }; };
  /** “sábado 15 de agosto de 2026”. corta: “sáb 15 ago” */
  K.txt = (n, corta) => { const x = de(n), s = DIAS[sem(n)], m = MESES[x.m]; return corta ? `${s.slice(0, 3)} ${x.d} ${m.slice(0, 3)}` : `${s} ${x.d} de ${m} de ${x.a}`; };
  K.nomTemp = (n = car().ini) => { const a = de(n), b = de(n + 280); return a.a === b.a ? String(a.a) : `${a.a}/${String(b.a).slice(2)}`; };
  /** Primer sábado desde esa fecha */
  const sabado = n => n + (6 - sem(n) + 7) % 7;

  /* ================= Etiquetas de los torneos ================= */
  K.TIPOS = { liga: 'Liga', copa: 'Copa', nacional: 'Copa Nacional', super: 'Supercopa', ligareg: 'Liga Regional', copareg: 'Copa Regional', int1: 'Internacional de primer nivel', int2: 'Internacional de segundo nivel', int3: 'Internacional de tercer nivel' };
  const NOMBRES = [['int3', /conference|\bintan\b/], ['int2', /sudamericana|europa league|la fenix/], ['super', /supercopa|super cup|recopa|supertaca|community shield/], ['int1', /libertadores|champions|copa cls|\bdione\b|mundial de clubes/]];
  const esLiga = c => ['liga', 'dividida', 'apcl', 'playoff'].includes(c.cfg.format), esInt = c => /^int/.test(c.tipo || ''), nivel = c => +c.tipo.slice(3);
  /** Etiqueta que más probablemente le toca a una competición, por su nombre y su formato. El usuario la puede cambiar */
  K.adivina = c => { const n = C.norm(c.name + ' ' + (c.tags || '')), x = NOMBRES.find(q => q[1].test(n)); if (x) return x[0]; const reg = /regional|provincial/.test(n); return esLiga(c) ? reg ? 'ligareg' : 'liga' : reg ? 'copareg' : /copa del rey|coppa|fa cup|pokal|copa argentina|copa do brasil|coupe|nacional/.test(n) ? 'nacional' : 'copa'; };

  /* ================= Calendario: a cada fecha, un tramo =================
     Tramo par = fin de semana 2w (viernes a lunes) y tramo impar = entre semana 2w+1 (martes a jueves), contando desde ini. Dos competiciones que comparten clubes nunca usan el mismo tramo */
  const SEM = 41, base = k => { const w = Math.floor(k / 2); return car().ini + 7 * w + (k & 1 ? 3 : 0); };
  const linkA = (s, id) => s.links.filter(l => l.type === 'clas' && l.to === id);
  /** Cuántas veces juega cada etapa de una competición: { etapa: veces }. Una ida y vuelta son dos */
  const etapas = K.etapas = (s, c) => {
    const o = {}; Tn.calPhases(s, c).filter(p => !['all', 'top', 'bot'].includes(p.k)).forEach(p => { const n = p.keys ? p.keys.reduce((t, k) => t + (c.cfg.format === 'doble' ? 1 : +(k[0] === 1 ? c.cfg.finalLegs : c.cfg.koLegs) === 2 ? 2 : 1), 0) : p.n; o[p.si] = (o[p.si] || 0) + n; }); return o;
  };
  /** Clubes que pueden jugar una competición. Los que salen de otra que se juega en la misma temporada son todos los de esa otra */
  const posibles = (s, c, v = new Set()) => { const o = new Set(c.teams); if (v.has(c.id)) return o; v.add(c.id); if (c.mode === 'links') linkA(s, c.id).forEach(l => { const f = s.comps.find(x => x.id === l.from); if (f) posibles(s, f, v).forEach(i => o.add(i)); }); return o; };
  const reparte = (L, n) => n >= L.length ? L : n === 1 ? [L[L.length - 1]] : Array.from({ length: n }, (_, i) => L[Math.round(i * (L.length - 1) / (n - 1))]);
  K.planea = () => {
    const s = sis(), usa = new Map(), hechas = new Map(), plan = car().plan = {};
    const X = s.comps.map(c => { const e = etapas(s, c); return { c, e, n: Object.values(e).reduce((a, b) => a + b, 0), ids: posibles(s, c) }; }).filter(x => x.n && x.ids.size > 1), choca = (a, b) => { const [p, q] = a.ids.size < b.ids.size ? [a, b] : [b, a]; for (const i of p.ids) if (q.ids.has(i)) return true; return false; };
    const libre = (x, k) => !(usa.get(k) || []).some(y => choca(x, y)), rango = (a, b, impar) => { const L = []; for (let w = a; w <= b; w++) L.push(2 * w + impar); return L; };
    const pone = (x, L) => { L = L.slice().sort((a, b) => a - b); L.forEach(k => { if (!usa.has(k)) usa.set(k, []); usa.get(k).push(x); }); let i = 0; plan[x.c.id] = Object.fromEntries(Object.keys(x.e).sort((a, b) => a - b).map(q => [q, L.slice(i, i += x.e[q])])); hechas.set(x.c.id, L[L.length - 1]); };
    /** Los primeros n tramos libres desde uno, para lo que no entró en su lugar preferido */
    const sigue = (x, k, n) => { const L = []; for (; L.length < n; k++) if (libre(x, k)) L.push(k); return L; };
    const orden = x => esInt(x.c) ? nivel(x.c) : x.c.tipo === 'super' ? 4 : esLiga(x.c) ? 6 : 5, fijas = X.filter(x => x.c.mode !== 'links').sort((a, b) => orden(a) - orden(b) || (b.c.principal || 0) - (a.c.principal || 0));
    fijas.forEach(x => {
      if (orden(x) < 4) { let L = rango(2, SEM - 3, 1).filter(k => libre(x, k)); L = reparte(L, x.n); return pone(x, L.length < x.n ? L.concat(sigue(x, 2 * SEM, x.n - L.length)) : L); }
      if (orden(x) === 4) { const L = []; for (let k = -2; L.length < x.n; k--) if (libre(x, k)) L.push(k); return pone(x, L); }
      if (orden(x) === 5) { let L = reparte(rango(3, SEM - 2, 0).filter(k => libre(x, k)), x.n); if (L.length < x.n) L = L.concat(reparte(rango(3, SEM - 2, 1).filter(k => libre(x, k)), x.n - L.length)); return pone(x, L.length < x.n ? L.concat(sigue(x, 2 * SEM, x.n - L.length)) : L); }
      let L = rango(0, SEM - 1, 0).filter(k => libre(x, k)); if (L.length >= x.n) return pone(x, reparte(L, x.n)); L = L.concat(reparte(rango(1, SEM - 2, 1).filter(k => libre(x, k)), x.n - L.length)); pone(x, L.length < x.n ? L.concat(sigue(x, 2 * SEM, x.n - L.length)) : L);
    });
    /* las que esperan clasificados de esta misma temporada, después de que terminen esos torneos */
    let Q = X.filter(x => x.c.mode === 'links'); for (let g = 0; Q.length && g < 50; g++) { const listo = Q.filter(x => linkA(s, x.c.id).every(l => hechas.has(l.from) || !Q.some(y => y.c.id === l.from))); (listo.length ? listo : [Q[0]]).forEach(x => { const d = Math.max(0, ...linkA(s, x.c.id).map(l => hechas.get(l.from) || 0)); pone(x, sigue(x, d + 1, x.n)); }); Q = Q.filter(x => !hechas.has(x.c.id)); }
  };

  /* ================= Calendario: a cada partido, un día ================= */
  /* Índices en memoria: por día y por club. Se rehacen al abrir la carrera y al cambiar de temporada */
  let ix = null; const indice = () => {
    const c = car(); if (ix && ix.c === c && ix.t === c.temp) return ix; ix = { c, t: c.temp, dias: new Map(), club: new Map() };
    C.db.tourns.forEach(T => { const m = c.cal[T.id]; if (m) T.stages.forEach(st => Object.keys(st.M).forEach(i => { if (m[i]) apunta(T, st.M[i], m[i]); })); }); return ix;
  };
  const apunta = (T, M, d) => { if (!ix.dias.has(d)) ix.dias.set(d, []); ix.dias.get(d).push([T, M]); [M.h, M.a].forEach(i => { if (!ix.club.has(i)) ix.club.set(i, []); ix.club.get(i).push(d); }); };
  const pone = (T, M, d) => { const m = car().cal[T.id] = car().cal[T.id] || {}; indice(); m[M.id] = d; apunta(T, M, d); };
  const saca = (T, M) => { const m = car().cal[T.id], d = m[M.id]; indice(); delete m[M.id]; ix.dias.set(d, ix.dias.get(d).filter(x => x[1] !== M)); [M.h, M.a].forEach(i => { const L = ix.club.get(i); L.splice(L.indexOf(d), 1); }); };
  /** Días de descanso que quedarían entre este partido y el más cercano de cualquiera de los dos clubes */
  const aire = (M, d) => { let g = 99; [M.h, M.a].forEach(i => (ix.club.get(i) || []).forEach(x => { const q = Math.abs(x - d); if (q < g) g = q; })); return g; };
  K.diaDe = (T, M) => (car().cal[T.id] || {})[M.id];
  /** Los que se juegan un día: [[torneo, partido]] */
  K.delDia = d => (indice().dias.get(d) || []);
  K.torneos = () => { const s = sis(), o = s.comps.map(c => Tn.sysTourn(s, c.id)).filter(Boolean); (s.promo || []).forEach(p => { const T = C.db.tourns.find(t => t.id === p.tid); if (T) o.push(T); }); return o; };
  const compDe = T => sis().comps.find(c => c.id === T.comp);
  const FINDE = [0, 1, 0, 1, -1, 0, 1, 2, 0, 1];
  const opciones = (c, k, i, doble) => { const b = base(k); if (!(k & 1)) return doble ? [b + i % 2, b + (i + 1) % 2, b + 2, b - 1] : [b + FINDE[i % 10], b, b + 1, b + 2, b - 1]; if (c && esInt(c)) return nivel(c) === 1 ? [b + i % 2, b + (i + 1) % 2, b + 2] : [b + 2, b + 1, b]; return [b + 1, b, b + 2]; };
  /** Da día a todos los partidos que ya tienen rivales y todavía no lo tienen. Si en su tramo no hay descanso suficiente, busca el primer día posible */
  K.programa = () => {
    indice(); const s = sis(), hoy = car().hoy, por = T => { const c = compDe(T); return !c ? 9 : esInt(c) ? nivel(c) : esLiga(c) ? 6 : 5; }; let n = 0, dobles = null; const ocup = () => dobles || (dobles = new Set(s.comps.filter(c => esInt(c)).flatMap(c => c.teams)));
    K.torneos().filter(T => !T.done).sort((a, b) => por(a) - por(b)).forEach(T => {
      if (T.draw) T.draw.done = true; const st = T.stages[T.si], c = compDe(T), pl = c && (car().plan[c.id] || {})[T.si] || [], cal = car().cal[T.id] = car().cal[T.id] || {}; let idx = 0;
      const da = (M, i, k, min) => {
        if (!M || M.r || cal[M.id] || !M.h || !M.a) return; const lo = Math.max(hoy + (T.played || T.si ? 2 : 1), min || 0); let d = null, g = 1;
        if (k != null) for (const x of opciones(c, k, i, ocup().has(M.h) || ocup().has(M.a))) { if (x < lo) continue; const a = aire(M, x); if (a >= 3) { d = x; g = 3; break; } if (a > g) { g = a; d = x; } }
        if (d == null) { const de0 = Math.max(lo, k != null ? base(k) - 1 : lo); for (const q of [3, 2]) { for (let x = de0; x < de0 + 90 && d == null; x++) if (aire(M, x) >= q) d = x; if (d != null) break; } }
        pone(T, M, d == null ? lo : d); n++;
      };
      const R = st.type === 'de' ? Tn.deRounds(st).map(r => ({ ms: r.nodes.map(x => x.mid).filter(Boolean) })) : st.rounds;
      R.forEach(r => { if (r.ties) { const L = Math.max(1, ...r.ties.map(t => t.legs.length)); r.ties.forEach((t, i) => { da(st.M[t.legs[0]], i, pl[idx]); if (t.legs[1]) da(st.M[t.legs[1]], i, pl[idx + 1], (K.diaDe(T, st.M[t.legs[0]]) || hoy) + 3); }); idx += L; } else { r.ms.forEach((m, i) => da(st.M[m], i, pl[idx])); idx++; } });
    }); return n;
  };

  /* ================= Un día ================= */
  const falta = ([T, M]) => !M.r, mia = ([, M]) => M.h === car().club || M.a === car().club;
  /** Mi partido de hoy, si todavía no lo jugué: { T, st, M } */
  K.miHoy = () => { const x = K.delDia(car().hoy).find(x => falta(x) && mia(x)); return x ? { T: x[0], st: x[0].stages[x[0].si], M: x[1] } : null; };
  /** Mis partidos con día, en orden: [{ T, M, d }] */
  K.mios = () => { const o = []; indice().dias.forEach((L, d) => L.forEach(x => { if (mia(x)) o.push({ T: x[0], M: x[1], d }); })); return o.sort((a, b) => a.d - b.d); };
  K.prox = () => K.mios().find(x => !x.M.r) || null;
  /** Juega el resto de los partidos de hoy, de a uno. En cada vuelta da el torneo */
  const juega = function* () {
    for (const [T, M] of K.delDia(car().hoy).slice()) { if (M.r || mia([T, M])) continue; const st = T.stages[T.si]; if (!Tn.canPlay(T, st, M)) { saca(T, M); let d = car().hoy + 3; while (aire(M, d) < 2) d++; pone(T, M, d); continue; } Tn.playInstant(T, st, M); yield T; }
  };
  /** Cierra el día y pasa al siguiente. Hay que haber jugado (o simulado) el partido propio */
  K.pasa = function* () {
    if (K.miHoy()) throw new Error('Primero hay que jugar el partido de hoy'); if (car().fin) return; yield* juega(); const s = sis(); if (Object.keys(s.pend || {}).some(k => s.pend[k].wait)) sueltaEsperas(s); K.programa();
    if (Tn.sysReady(s)) { if (!s.promo) { s.promo = Tn.mkPromo(s); K.programa(); } if (K.torneos().every(T => T.done)) { car().fin = car().hoy; avisa('Directiva', `Terminó la temporada ${K.nomTemp()}. Cuando quieras, cerrala para pasar a la siguiente.`, 1); } }
    car().hoy++; s.hoy = car().hoy;
  };
  /** Una copa que pide elegir clasificados o fase previa a mano: en la carrera se resuelve sola */
  const sueltaEsperas = s => Object.entries(s.pend).forEach(([id, p]) => { if (p.wait && p.cand.length > 1) Tn.sysConfirmQual(s, id, p.cand, Tn.preDefault(p.cand)); });
  /** Avanza hasta el próximo hecho que pide atención (o un solo día) y devuelve por qué paró: 'partido' | 'aviso' | 'fin' | 'dia' */
  K.avanza = function* (uno) {
    for (let g = 0; g < 400; g++) { if (K.miHoy()) return 'partido'; if (car().fin) return 'fin'; const n = car().buzon.length, u = car().buzon[0]; yield* K.pasa(); if (car().fin) return 'fin'; if (K.miHoy()) return 'partido'; if (uno) return 'dia'; if (car().buzon[0] !== u && car().buzon.slice(0, Math.max(1, car().buzon.length - n)).some(b => b.imp)) return 'aviso'; yield null; } return 'dia';
  };
  /** Simula al instante mi partido de hoy, con mi equipo tal como está puesto */
  K.simulaMio = () => { const x = K.miHoy(), c = C.club(car().club), era = c.autoSubs; if (x) try { c.autoSubs = true; Tn.playInstant(x.T, x.st, x.M); } finally { c.autoSubs = era; } return x; }; // al instante no se pueden hacer cambios a mano: los hace siempre el asistente
  /** Cuánto decide el asistente durante un partido propio: 'yo' = nada, 'cambios' = los cambios, 'todo' = también el dibujo y la actitud */
  K.ayuda = v => { const c = C.club(car().club); car().opt.ayuda = v; c.autoSubs = v !== 'yo'; c.fijo = v !== 'todo'; };

  /* ================= Avisos ================= */
  /** imp = 1: frena el avance rápido */
  const avisa = K.avisa = (de, t, imp, ir) => { const b = car().buzon; b.unshift(Object.assign({ id: C.uid(), d: car().hoy, de, t }, imp ? { imp: 1 } : {}, ir ? { ir } : {})); if (b.length > 150) b.length = 150; };
  /** Lo que pasa después de cada partido. Lo llama el motor (Tn.onMatch) */
  K.tras = (T, M, sm) => {
    const c = car(), yo = c.club; if (M.h !== yo && M.a !== yo) { if (T.done && T.comp && T.teams.includes(yo)) finTorneo(T); return; }
    const l = M.h === yo ? 'h' : 'a', r = M.r, gf = l === 'h' ? r.hg : r.ag, gc = l === 'h' ? r.ag : r.hg, x = gf > gc ? 'g' : gf < gc ? 'p' : 'e', riv = C.clubName(l === 'h' ? M.a : M.h); [c.dt.tot, c.act].forEach(o => { o.pj++; o[x]++; o.gf += gf; o.gc += gc; });
    c.act.ult.push(x); if (c.act.ult.length > 40) c.act.ult.shift(); const q = { g: 'Ganaste', e: 'Empataste', p: 'Perdiste' }[x]; avisa('Asistente', `${q} ${gf}-${gc} ${l === 'h' ? 'como local' : 'de visitante'} contra ${riv} (${T.name}).${r.pens ? ` En los penales, ${r.w === l ? 'pasaste vos' : 'pasó el rival'}: ${r.pens[0]}-${r.pens[1]}.` : ''}`, 0, 'partido:' + T.id + ':' + M.id);
    ((sis().disc || {}).les || []).filter(e => e.c === yo && e.q > 0 && e.q === e.t && (sm.players || []).some(p => p.pid === e.p)).forEach(e => avisa('Cuerpo médico', `${e.n} sufrió ${e.d}. ${K.parte(e)}`, 1, 'dt-en:med'));
    if (T.done) finTorneo(T);
  };
  const finTorneo = T => { const yo = car().club, c = compDe(T); if (Tn.champList(T).some(x => x.id === yo)) { car().dt.titulos.push({ t: K.nomTemp(), n: T.name, club: yo, cn: C.clubName(yo), c: c && c.id }); avisa('Directiva', `¡Sos campeón de ${T.name}! El club te felicita.`, 1); } else if (T.champion) avisa('Prensa', `${C.clubName(T.champion)} es el campeón de ${T.name}.`, 0, 'torneo:' + T.id); };
  const om = Tn.onMatch; Tn.onMatch = (T, M, sm) => { om(T, M, sm); if (C.db.car) K.tras(T, M, sm); };

  /* ================= Cierre de temporada ================= */
  /** Puesto final de un club en un torneo */
  K.puesto = (T, id) => { const i = (T.rank || Tn.ranking(T)).indexOf(id); return i < 0 ? null : i + 1; };
  const previas = s => s.comps.filter(c => c.mode !== 'links' && linkA(s, c.id).length);
  /** Clasificados para la temporada que viene. Un club no juega dos internacionales: si ya está en la de más nivel, su lugar pasa al que sigue en la tabla de donde salía */
  K.clasificados = () => {
    const s = sis(), sig = {}, ya = new Set(), L = previas(s).sort((a, b) => (esInt(a) ? nivel(a) : 9) - (esInt(b) ? nivel(b) : 9));
    L.forEach(c => {
      const q = Tn.clasAll(s, c.id), int = esInt(c), out = [], suma = id => { out.push(id); if (int) ya.add(id); };
      q.lists.forEach((l, i) => { const rk = Tn.refRank(Tn.sysTourn(s, q.links[i].from), q.links[i].refU, true), todos = new Set(q.lists.flat()); l.forEach(id => { if (int ? !ya.has(id) : !out.includes(id)) return suma(id); const r = rk.slice(rk.indexOf(l[0])).find(x => !ya.has(x) && !todos.has(x) && !out.includes(x)); if (r) suma(r); }); });
      if (out.length < c.tam) c.teams.filter(id => !out.includes(id) && !(int && ya.has(id))).slice(0, c.tam - out.length).forEach(suma); sig[c.id] = out;
    }); return sig;
  };
  /** La temporada en números: lo que queda en el historial */
  K.anuario = () => {
    const c = car(), yo = c.club, tor = K.torneos().filter(T => T.comp && T.teams.includes(yo)).map(T => { const k = compDe(T); return { n: T.name, tipo: k.tipo, pos: K.puesto(T, yo), de: T.teams.length, champ: T.champion, cn: C.clubName(T.champion) }; });
    return Object.assign({ t: K.nomTemp(), club: yo, cn: C.clubName(yo), tor, camp: K.torneos().filter(T => T.comp).map(T => [T.name, C.clubName(T.champion), T.champion]) }, C.deep(c.act));
  };
  K.cierra = () => {
    const c = car(), s = sis(); if (!c.fin) throw new Error('La temporada todavía no terminó'); const era = C.hold, yo = c.club;
    c.hist.push(K.anuario());
    const sig = K.clasificados(), mio = C.deep((s.coaches || {})[yo] || null), liga = K.ligaDe(yo); C.hold = { coins: 0 }; let log;
    try { log = Tn.sysClose(s); s.comps.forEach(k => { if (sig[k.id] && sig[k.id].length > 1) k.teams = sig[k.id]; else if (k.deLigas) { const L = [...new Set(k.deLigas.flatMap(i => (s.comps.find(x => x.id === i) || { teams: [] }).teams))]; if (L.length > 1) k.teams = L; } }); if (mio) s.coaches[yo] = mio; }
    finally { C.hold = era; }
    const ahora = K.ligaDe(yo); if (liga && ahora && liga !== ahora) { const sube = ((s.history[s.history.length - 1] || {}).moves || []).some(m => m.id === yo && m.t === 'up'); c.dt[sube ? 'asc' : 'desc']++; }
    arranca(); if (liga && ahora && liga !== ahora) avisa('Directiva', `El próximo torneo lo jugamos en ${ahora.name}.`, 1); return log;
  };
  K.ligaDe = id => sis().comps.find(c => esLiga(c) && !esInt(c) && c.teams.includes(id));

  /* ================= Arranque de una temporada ================= */
  const CERO = () => ({ pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0, ult: [] });
  const arranca = () => {
    const c = car(), s = sis(), mes = c.opt.mes, a = c.temp ? de(c.ini).a + 1 : c.opt.anio, era = C.hold; let ini = sabado(mes === 'ene' ? dia(a, 0, 20) : dia(a, 7, 8)); while (c.temp && ini - 21 <= c.fin) ini += 7;
    c.temp++; c.ini = ini; c.hoy = ini - 28; c.fin = 0; c.cal = {}; c.act = CERO(); ix = null; C.hold = { coins: 0 };
    try { s.hoy = c.hoy; Tn.sysSetYear(s, de(ini).a); Tn.sysStart(s); if (Object.keys(s.pend || {}).length) sueltaEsperas(s); K.planea(); K.programa(); } finally { C.hold = era; }
    const l = K.ligaDe(c.club), p = K.prox(); avisa('Directiva', `Empieza la temporada ${K.nomTemp()}.${l ? ` Jugamos ${l.name}.` : ''}${p ? ` El primer partido es el ${K.txt(p.d)} contra ${C.clubName(p.M.h === c.club ? p.M.a : p.M.h)}.` : ''}`, 1);
  };

  /* ================= Universos =================
     Un universo es un campeonato libre con todo lo suyo: competiciones, formatos, vínculos, logos, clubes y planteles. Importarlo hace siempre una copia aparte, con ids nuevos */
  const U = C.Uni = {}, VAN = ['name', 'comps', 'links', 'lv', 'map', 'tagUI', 'cant', 'year', 'dynamic', 'archive', 'eco', 'market', 'retire', 'coachAuto', 'fatiga'];
  U.saca = (d, s) => {
    const y = {}; VAN.forEach(k => { if (s[k] !== undefined) y[k] = C.deep(s[k]); }); y.id = s.id; const ts = new Map(s.comps.map(c => [c.id, c.teams])), ids = new Set([...ts.values()].flat()); Object.values(s.cur || {}).forEach(t => { const T = d.tourns.find(x => x.id === t); if (T) T.teams.forEach(i => ids.add(i)); });
    const clubs = d.clubs.filter(c => ids.has(c.id)).map(c => { const k = C.deep(c), q = (s.sq || {})[c.id], t = (s.coaches || {})[c.id]; if (q && q.players.length) { k.players = C.deep(q.players); k.starters = (q.starters || []).slice(); k.captain = q.captain; } if (t) k.coach = C.deep(t); k.rivals = k.rivals.filter(r => ids.has(r.id)); k.players.forEach(p => { delete p.inj; delete p.loan; }); delete k.moves; delete k.archEq; return k; });
    y.comps.forEach(c => { c.teams = c.teams.filter(i => clubs.some(k => k.id === i)); }); const usa = new Set(clubs.map(c => c.catId).concat(y.comps.flatMap(c => [c.tagLink].concat(c.tagMore || []).filter(Boolean).map(l => l.catId)))); return { type: 'cls-universo', v: 1, app: C.VER, n: s.name, sistema: y, clubs, cats: C.deep(d.cats.filter(c => usa.has(c.id))) };
  };
  /** Revisa un archivo y devuelve los universos que trae. Sirve el paquete de universo y también una partida entera exportada */
  U.lee = d => {
    const ok = p => p && Array.isArray(p.clubs) && Array.isArray(p.cats) && p.sistema && Array.isArray(p.sistema.comps); if (d && d.type === 'cls-universo') { if (d.v > 1) throw new Error('Ese universo es de una versión más nueva del juego'); if (!ok(d)) throw new Error('Archivo inválido'); return [d]; }
    const D = d && d.type === 'cls-todo' ? d.partidas : [d], o = (D || []).filter(x => x && Array.isArray(x.clubs) && Array.isArray(x.systems)).flatMap(x => x.systems.map(s => U.saca(Object.assign({ tourns: [], cats: [] }, x), s))).filter(ok); if (!o.length) throw new Error(d && d.type === 'cls-system' ? 'Ese archivo trae solo el formato, sin los clubes. Exportá el universo completo' : 'Ese archivo no trae ningún campeonato libre'); return o;
  };
  /** Copia independiente: ids nuevos para el campeonato, las competiciones, las categorías, los clubes y los jugadores */
  U.copia = p => {
    const m = new Map(), n = x => { if (x && x.id && !m.has(x.id)) m.set(x.id, C.uid()); }; n(p.sistema); p.sistema.comps.forEach(n); p.sistema.links.forEach(n); p.cats.forEach(c => { n(c); (c.tags || []).forEach(n); (c.tags2 || []).forEach(n); }); p.clubs.forEach(c => { n(c); c.players.forEach(n); ((c.acad || {}).youth || []).forEach(n); });
    return JSON.parse(JSON.stringify(p).replace(/"([a-z0-9]{6,14})"/g, (t, i) => m.has(i) ? `"${m.get(i)}"` : t));
  };
  /** Suma un universo a la partida en uso y devuelve su campeonato, listo para empezar */
  U.pone = p => {
    const q = U.copia(p), y = Object.assign(q.sistema, { season: 1, cur: {}, pend: {}, promo: null, promPick: null, history: [], log: [] }); C.db.cats.push(...q.cats); C.db.clubs.push(...q.clubs); C.db.systems.push(y); C.setDB(C.db); const s = C.db.systems.find(x => x.id === y.id); s.name = C.freeName(C.db.systems.filter(x => x !== s), s.name); Tn.fixLinks(s); return s;
  };

  /* ---------- Universo a partir de las ligas del juego ---------- */
  const CONF = { AR: 'CONMEBOL', BR: 'CONMEBOL', UY: 'CONMEBOL' }, COPAS = { arg: 'Copa Argentina', bra: 'Copa do Brasil', eng: 'FA Cup', esp: 'Copa del Rey', ita: 'Coppa Italia', ger: 'DFB-Pokal', fra: 'Coupe de France', uru: 'Copa Uruguay' };
  const INTER = { CONMEBOL: ['Copa Libertadores', 'Copa Sudamericana'], UEFA: ['UEFA Champions League', 'UEFA Europa League'], CLS: ['Copa CLS', 'Copa Dione', 'La Fénix'] };
  /** inter: 'cont' = las de cada continente, 'cls' = las del Campeonato Internacional del juego entre todas las ligas elegidas, 'no' = ninguna */
  U.deLigas = (ids, inter) => {
    const era = C.db; try {
      C.setDB(C.junta(C.defaultDB())); const s = Tn.sysNew('Mundo'), L = ids.map(id => {
        C.importLeague(id); const l = C.LEAGUES.find(x => x.id === id), cat = C.db.cats.find(c => c.name === l.name), te = C.db.clubs.filter(c => c.catId === cat.id).map(c => c.id), def = f => C.defTorneo(f, {});
        const lg = Tn.sysComp(s, { name: l.name, teams: te, cfg: Object.assign(def('liga'), { format: 'liga', double: true }) }); lg.tipo = 'liga'; lg.principal = true; const cp = Tn.sysComp(s, { name: COPAS[id] || 'Copa ' + l.name, teams: te.slice(), cfg: Object.assign(def('copa'), { format: 'copa', prelim: 'worst', koLegs: 1, finalLegs: 1 }) }); cp.tipo = 'nacional'; cp.imp = 4; return { l, lg, cp, conf: CONF[l.pais] || 'UEFA' };
      });
      const arma = (G, nombres) => {
        const n = G.length; if (n < 2) return; let d = 0; nombres.forEach((nom, i) => { // cupos parejos: 16 clubes entre 2, 3 o 4 ligas y 4 por liga si son más
          const cup = G.map((_, k) => n > 4 ? 4 : Math.floor(16 / n) + (k < 16 % n ? 1 : 0)), top = Math.max(...cup), tot = cup.reduce((a, b) => a + b, 0); if (d + top > Math.min(...G.map(g => g.lg.teams.length)) - 2) return; const f = tot > 16 ? { format: 'champions', swissM: 8, qual: 16 } : { format: 'copagrupos', groupSize: 4, groups: 4, advFirst: 2, advThirds: 0, double: true };
          const c = Tn.sysComp(s, { name: nom, cfg: Object.assign(C.defTorneo(f.format, {}), f, { koLegs: 2, finalLegs: 1, finalNeutral: true }) }); c.tipo = 'int' + (i + 1); c.imp = 9 - 2 * i;
          G.forEach((g, k) => { const q = cup[k] - (i ? 0 : 1); s.links.push({ id: C.uid(), type: 'clas', from: g.lg.id, to: c.id, n: q, pos: `${d + 1}-${d + q}`, fb: 'same' }); if (!i) s.links.push({ id: C.uid(), type: 'clas', from: g.cp.id, to: c.id, n: 1, pos: '1', fb: g.lg.id }); }); d += top - (i ? 0 : 1);
        });
      };
      if (inter === 'cls') arma(L, INTER.CLS); else if (inter !== 'no') ['CONMEBOL', 'UEFA'].forEach(k => arma(L.filter(x => x.conf === k), INTER[k])); return U.saca(Object.assign(C.db, { systems: [s] }), s);
    } finally { C.db = era; }
  };

  /* ================= Carrera nueva ================= */
  /** Deja un campeonato listo para la carrera: sin nada que haya que elegir a mano, con etiquetas y con las copas internacionales jugándose a la par de las ligas */
  K.prepara = s => {
    s.comps.forEach(c => {
      const f = c.cfg; c.tipo = K.TIPOS[c.tipo] ? c.tipo : K.adivina(c); [['prelim', 'random'], ['draw', 'pots'], ['poPair', 'pos'], ['zoneDraw', 'balanced'], ['deDraw', 'level']].forEach(([k, v]) => { if (f[k] === 'manual') f[k] = v; }); if (f.seeded === 'manual') f.seeded = false; delete c.manualQual; f.liveDraw = false;
      if (c.mode === 'links' && (esInt(c) || c.tipo === 'super') && linkA(s, c.id).length) c.mode = 'fixed';
    }); s.links.forEach(l => { delete l.man; }); if (!s.comps.some(c => c.principal)) { const L = s.comps.filter(c => c.tipo === 'liga'), m = c => C.avg(c.teams.map(i => C.clubMedia(C.club(i)))); L.sort((a, b) => m(b) - m(a)); if (L[0]) L[0].principal = true; }
    /* un torneo internacional sin cupos propios los reparte entre las ligas principales, por puesto: primero el de más nivel y sigue desde ahí el que viene */
    const prin = s.comps.filter(c => c.principal && c.tipo === 'liga' && c.teams.length); let d = 0; if (prin.length) s.comps.filter(c => esInt(c) && !linkA(s, c.id).length).sort((a, b) => nivel(a) - nivel(b)).forEach(c => {
      const f = c.cfg, quedan = prin.reduce((a, l) => a + Math.max(0, l.teams.length - d), 0), tam = c.teams.length > 1 ? c.teams.length : /grupos/.test(f.format) ? (+f.groups || 4) * (+f.groupSize || 4) : [16, 8, 4].find(n => n <= quedan) || 0, cup = prin.map((_, i) => Math.floor(tam / prin.length) + (i < tam % prin.length ? 1 : 0)); if (!tam || prin.some((l, i) => d + cup[i] > l.teams.length)) return;
      prin.forEach((l, i) => { if (cup[i]) s.links.push({ id: C.uid(), type: 'clas', from: l.id, to: c.id, n: cup[i], pos: `${d + 1}-${d + cup[i]}`, fb: 'same' }); }); c.mode = 'fixed'; d += cup[0];
    });
    /* la copa que juegan justo los clubes de unas ligas sigue a esas ligas: el que asciende entra y el que desciende sale */
    const ligas = s.comps.filter(c => esLiga(c) && !esInt(c) && c.mode !== 'links'); s.comps.filter(c => c.mode !== 'links' && !esLiga(c) && !linkA(s, c.id).length && c.teams.length).forEach(c => { const e = new Set(c.teams), D = ligas.filter(l => l.teams.length && l.teams.every(i => e.has(i))); if (D.length && new Set(D.flatMap(l => l.teams)).size === e.size) c.deLigas = D.map(l => l.id); });
  };
  /** La primera temporada no hay clasificados: entran los más fuertes de cada torneo que da lugares */
  const primeros = s => {
    const ya = new Set(), rk = id => { const c = s.comps.find(x => x.id === id); return c ? [...posibles(s, c)].sort((a, b) => C.clubMedia(C.club(b)) - C.clubMedia(C.club(a))) : []; };
    previas(s).sort((a, b) => (esInt(a) ? nivel(a) : 9) - (esInt(b) ? nivel(b) : 9)).forEach(c => { const int = esInt(c), out = []; if (c.teams.length > 1) { c.tam = c.teams.length; if (int) c.teams.forEach(i => ya.add(i)); return; } linkA(s, c.id).forEach(l => { const n = Tn.clasPos(l).length, L = rk(l.from).filter(i => !out.includes(i) && !(int && ya.has(i))); L.slice(0, n).forEach(i => { out.push(i); if (int) ya.add(i); }); }); c.teams = out; c.tam = out.length; });
  };
  const PIDE = { ARQ: 3, DEF: 8, MED: 7, DEL: 5 };
  /** Completa un plantel hasta 23 con suplentes de su nivel. Los que ya están no se tocan */
  const completa = c => { const n = p => c.players.filter(x => x.pos === p).length; if (c.players.length >= 23) return; const nats = c.players.map(p => p.nat).filter(x => x && x !== 'XX'), G = C.genSquad((C.clubMedia(c) || 60) - 5, [nats.length ? { nats } : { id: 'rio' }], C.R()); Object.keys(PIDE).forEach(p => G.filter(x => x.pos === p).slice(0, Math.max(0, PIDE[p] - n(p))).forEach(x => { if (c.players.length < 25) c.players.push(x); })); };
  const LES = K.LES = { baja: 0.5, normal: 1, alta: 1.7 };
  /** Arma la partida de una carrera nueva. o = { ranura, uni, club (id en el paquete), dt, opt, tipos, princ }. No cambia la partida abierta */
  K.crea = o => {
    const era = C.db; try {
      const m = o.uni.clubs.findIndex(c => c.id === o.club), P = C.deep(o.uni); if (m < 0) throw new Error('Elegí un club'); P.sistema.comps.forEach(c => { if (o.tipos && o.tipos[c.id]) c.tipo = o.tipos[c.id]; if (o.princ) c.principal = o.princ.includes(c.id); });
      C.setDB(C.junta(Object.assign(C.defaultDB(), { cats: [], clubs: [] }))); C.db.cats = []; const s = U.pone(P), club = C.db.clubs[m]; Object.assign(s, { dynamic: true, archive: true, eco: false, market: false, retire: false, sync: false, coachAuto: true, autoAcad: false, lv: s.lv || 10 }); C.db.clubs.forEach(c => { completa(c); c.starters = c.starters.filter(i => c.players.some(p => p.id === i)); C.ensureLineup(c); });
      K.prepara(s); primeros(s); C.db.set.injF = LES[o.opt.les] || 1; const tot = CERO(); delete tot.ult;
      C.db.car = { v: 1, ranura: o.ranura, club: club.id, opt: Object.assign({ les: 'normal', ayuda: 'cambios' }, o.opt), temp: 0, ini: 0, hoy: 0, fin: 0, plan: {}, cal: {}, buzon: [], hist: [], act: CERO(), dt: Object.assign({}, o.dt, { rep: 20 + 15 * (o.dt.exp || 1), tot, titulos: [], clubes: [{ id: club.id, n: club.name, desde: 1 }], asc: 0, desc: 0 }) };
      s.coaches = { [club.id]: Object.assign({}, club.coach, { name: `${o.dt.nombre} ${o.dt.apellido}`.trim(), age: o.dt.edad, nat: o.dt.nac, exp: o.dt.exp || 1, prof: o.dt.fil }) }; Tn.sqOf(s, club.id); K.once(); K.ayuda(C.db.car.opt.ayuda); arranca(); return C.db;
    } finally { C.db = era; ix = null; }
  };
  /** Deja puesto mi once: el que ya estaba guardado o el que arma el juego */
  K.once = () => { const s = sis(), id = car().club, c = C.club(id), q = Tn.sqOf(s, id); s.gala = s.gala || {}; const g = s.gala[id]; if (g && g.xi.every(i => q.players.some(p => p.id === i))) return g;
    if (g) { const hay = i => q.players.some(p => p.id === i), sl = C.slotsOf(g.form); g.xi.forEach((i, k) => { if (hay(i)) return; const L = q.players.filter(p => !g.xi.includes(p.id)).sort((a, b) => (b.pos === sl[k]) - (a.pos === sl[k]) || b.ovr - a.ovr); if (L[0]) g.xi[k] = L[0].id; }); if (g.xi.every(hay)) { if (!g.xi.includes(g.cap)) g.cap = g.xi[0]; return g; } } // se fue un titular: entra el mejor de su puesto y el resto queda como estaba
    const x = Object.assign({}, c, { players: q.players, starters: q.starters || [], captain: q.captain }); C.ensureLineup(x); return s.gala[id] = { form: x.formation, att: x.attitude, xi: x.starters.slice(0, 11), cap: x.starters.includes(x.captain) ? x.captain : x.starters[0] }; };
  /** Resumen de una carrera para su ranura */
  K.ficha = d => { const c = d.car, k = d.clubs.find(x => x.id === c.club) || {}; return { dt: `${c.dt.nombre} ${c.dt.apellido}`.trim(), club: k.name, esc: { name: k.name, crest: k.crest }, liga: ((d.systems[0] || { comps: [] }).comps.find(x => esLiga(x) && x.teams.includes(c.club)) || {}).name, temp: c.temp, tn: K.nomTemp(c.ini), hoy: c.hoy, pj: c.dt.tot.pj, tit: c.dt.titulos.length }; };
})(globalThis.CLS);

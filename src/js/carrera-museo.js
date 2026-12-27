/* Modo Carrera (DT): la memoria del mundo, sin pantallas (están en carrera-historia.js).
   Casi todo sale de lo que ya guardan los torneos. Acá se anota al cerrar cada temporada solo lo que después no se puede reconstruir:
     C.db.car.mus = { rec: { inv, vic, gol, mas, gan, pg, pa } (listas ordenadas), ra: { club: rachas en curso }, tem: [goleadores de cada temporada], xf: pases más caros, alta, baja (los propios), val: [los más valiosos], dt: { club: [técnicos] }, yo: rachas propias }
   y en cada temporada del historial, h.res = el resumen que se ve al terminarla */
(function (C) {
  'use strict';
  const K = C.Car, Tn = C.Tourn, car = () => C.db.car, sis = K.sis, yo = () => car().club, TOPE = 10;
  /** Suma x a una lista de marcas ordenada por x.n. Con mismo, reemplaza a la que ya estaba si la supera */
  const marca = (L, x, mismo) => { const i = mismo ? L.findIndex(mismo) : -1; if (i >= 0) { if (L[i].n >= x.n) return; L.splice(i, 1); } if (L.length < TOPE || x.n > L[L.length - 1].n) { L.push(x); L.sort((a, b) => b.n - a.n); if (L.length > TOPE) L.length = TOPE; } };
  const jugados = Ts => Ts.flatMap(T => T.stages.flatMap(st => Object.values(st.M).filter(M => M.r).map(M => ({ T, M })))), dtDe = id => ((sis().coaches || {})[id] || (C.club(id) || {}).coach || {}).name;

  /* ================= Récords de una temporada ================= */
  /** Goleadas, partidos con más goles, clubes con más victorias y goleadores. Ts = sus torneos, t = su nombre */
  const marcas = (m, Ts, t) => {
    const g = {}; jugados(Ts).forEach(({ T, M }) => { const { hg, ag } = M.r, x = { h: M.h, a: M.a, hg, ag, tn: T.name, t }; marca(m.rec.gol, Object.assign({ n: Math.abs(hg - ag) + (hg + ag) / 100 }, x)); marca(m.rec.mas, Object.assign({ n: hg + ag }, x)); if (hg !== ag) { const c = hg > ag ? M.h : M.a; g[c] = (g[c] || 0) + 1; } });
    Object.entries(g).sort((a, b) => b[1] - a[1]).slice(0, TOPE).forEach(([c, n]) => marca(m.rec.gan, { n, c, t })); const S = Tn.mergeStats(Ts.map(T => ({ name: T.name, stats: T.stats }))), top = k => Tn.rank(S, k).slice(0, TOPE).map(x => ({ n: x.v, p: x.pid, j: x.n, c: x.c, t })), G = top('goles'), A = top('asist');
    G.forEach(x => marca(m.rec.pg, x)); A.forEach(x => marca(m.rec.pa, x)); if (G.length || A.length) m.tem.push({ t, g: G.slice(0, 3), a: A.slice(0, 3) });
  };
  /** Rachas de todos los clubes, partido por partido en el orden en que se jugaron. Siguen de una temporada a la otra */
  const rachas = (m, t) => {
    const cierra = (k, c, r) => { if (r.n > 1) marca(m.rec[k], { n: r.n, c, d: r.d, de: r.de, t: r.t }, x => x.c === c && x.d === r.d); };
    jugados(K.torneos()).map(x => [K.diaDe(x.T, x.M) || 0, x.M]).sort((a, b) => a[0] - b[0]).forEach(([d, M]) => [[M.h, M.r.hg - M.r.ag], [M.a, M.r.ag - M.r.hg]].forEach(([c, v]) => { const R = m.ra[c] = m.ra[c] || {}; [['inv', v >= 0], ['vic', v > 0]].forEach(([k, si]) => { if (si) { const r = R[k] = R[k] || { n: 0, d, de: t }; r.n++; r.t = t; } else if (R[k]) { cierra(k, c, R[k]); delete R[k]; } }); }));
    Object.entries(m.ra).forEach(([c, R]) => Object.entries(R).forEach(([k, r]) => cierra(k, c, r)));
  };
  /** Pases: los más caros del mundo y los propios. va = qué temporadas se cuentan, por su número */
  const pases = (m, va) => {
    (sis().xfers || []).forEach(x => { if (!x.loan && x.v > 0 && va(x.season)) marca(m.xf, { n: x.v, j: x.name, pos: x.pos, o: x.ovr, de: x.from, a: x.to, t: x.year || x.season }); }); const o = car().of || {};
    [['alta', 'de'], ['baja', 'a']].forEach(([k, q]) => (o[k] || []).forEach(x => { if (x.t !== 'prestamo' && x.v > 0 && va(x.temp)) marca(m[k], { n: x.v, j: x.n, [q]: x.c, t: K.de(x.d).a }); }));
  };
  /** Los jugadores que más valen hoy. El valor crece con la media, así que alcanza con mirar a los mejores y a los mejores jóvenes */
  const valiosos = () => {
    const L = Tn.clubIds(sis()).flatMap(c => Tn.sqOf(sis(), c).players.map(p => ({ p, c }))), top = f => L.filter(f).sort((a, b) => b.p.ovr - a.p.ovr).slice(0, 60); return [...new Set([...top(() => true), ...top(x => x.p.age <= 23)])].map(({ p, c }) => ({ n: C.pValue(p, null, c), p: p.id, j: p.name, c, o: p.ovr, e: p.age, pos: p.pos })).sort((a, b) => b.n - a.n).slice(0, TOPE);
  };
  /** Quién dirige cada club. Cuando cambia, el que estaba queda en la lista con su última temporada */
  const tecnicos = (m, desde, hasta) => Tn.clubIds(sis()).forEach(c => { const n = dtDe(c), L = m.dt[c] = m.dt[c] || [], u = L[L.length - 1]; if (!n || (u && u.n === n && !u.h)) return; if (u && !u.h) u.h = hasta; L.push(Object.assign({ n, d: desde }, c === yo() && !car().libre ? { yo: 1 } : {})); if (L.length > 25) L.shift(); });

  /** Un título queda a nombre del técnico que lo ganó, aunque después se vaya */
  const acredita = (m, T) => { if (T.comp) new Set(Tn.champList(T).map(x => x.id)).forEach(id => { const L = m.dt[id], u = L && L[L.length - 1], x = `${T.name} ${K.nomTemp()}`; if (u && !(u.tit = u.tit || []).includes(x)) u.tit.push(x); }); };

  /* ================= Rachas y marcas propias ================= */
  const suma = (y, gf, gc, x) => {
    [['i', gf >= gc], ['v', gf > gc]].forEach(([k, si]) => { y[k] = si ? y[k] + 1 : 0; const M = 'm' + k; if (y[k] > (y[M] ? y[M].n : 0)) y[M] = { n: y[k], t: x.t }; });
    const n = Math.abs(gf - gc) + (gf + gc) / 100; if (gf > gc && !(y.gana && y.gana.n >= n)) y.gana = Object.assign({ n, gf, gc }, x); if (gf < gc && !(y.pierde && y.pierde.n >= n)) y.pierde = Object.assign({ n, gf, gc }, x);
  };
  const mio = (m, T, M, club, t) => { const h = M.h === club; suma(m.yo, h ? M.r.hg : M.r.ag, h ? M.r.ag : M.r.hg, { riv: h ? M.a : M.h, c: club, tn: T.name, t }); };

  /* ================= El registro ================= */
  /** Una carrera empezada antes de que existiera el museo lo arma con lo que quedó guardado. Las rachas de los demás clubes, que dependen del orden de los partidos, se cuentan desde la temporada en curso */
  const reg = () => {
    const c = car(), s = sis(); if (c.mus) return c.mus; const m = c.mus = { rec: { inv: [], vic: [], gol: [], mas: [], gan: [], pg: [], pa: [] }, ra: {}, tem: [], xf: [], alta: [], baja: [], val: [], dt: {}, yo: { i: 0, v: 0 } };
    s.history.forEach(h => { const Ts = Object.values(h.res).map(r => C.db.tourns.find(T => T.id === r.tid)).filter(Boolean), a = c.hist.filter(x => +x.t.slice(0, 4) === h.year && !x.parte)[0], t = a ? a.t : String(h.year || h.season); marcas(m, Ts, t); if (a) jugados(Ts).filter(({ M }) => M.h === a.club || M.a === a.club).forEach(({ T, M }) => mio(m, T, M, a.club, t)); });
    pases(m, n => n < s.season); m.yo.i = m.yo.v = 0; K.mios().filter(x => x.M.r).forEach(({ T, M }) => mio(m, T, M, yo(), K.nomTemp())); tecnicos(m, K.nomTemp(), K.nomTemp()); K.torneos().forEach(T => acredita(m, T)); return m;
  };
  let cop = null;
  /** El museo al día de hoy, con la temporada en curso contada. No cambia lo guardado */
  K.museo = () => {
    const c = car(), k = [c.ranura, c.temp, c.hoy, c.dt.tot.pj, (sis().xfers || []).length, c.club].join(); if (cop && cop.k === k && cop.c === c) return cop.m;
    const m = C.deep(reg()), t = K.nomTemp(), te = sis().season; marcas(m, K.torneos().filter(T => T.comp), t); rachas(m, t); pases(m, n => n === te); m.hoy = valiosos(); cop = { k, c, m }; return m;
  };

  /* ================= Resumen de la temporada ================= */
  /** Lo que hizo cada jugador del plantel en la temporada, sumando todos los torneos */
  K.numeros = () => { const o = {}; K.torneos().filter(T => T.teams.includes(yo())).forEach(T => Object.entries(T.stats).forEach(([id, r]) => { if (r.c !== yo()) return; const x = o[id] = o[id] || { n: r.n, pos: r.pos, pj: 0, g: 0, a: 0, rt: 0, rn: 0 }; ['pj', 'g', 'a', 'rt', 'rn'].forEach(k => { x[k] += r[k] || 0; }); })); return o; };
  /** Con qué media terminó un jugador la temporada pasada (o empezó la carrera), o null si no estaba en el mundo */
  const antes = id => { const s = sis(), e = (s.ev || {})[id], v = e ? e.v[s.season - 1 - e.n] : null; return v != null ? v : (car().m0 || {})[id] ?? null; };
  K.resumen = () => {
    const c = car(), o = K.oficina(), b = K.balanceAnio(), y = { i: 0, v: 0 }, lv = { h: [0, 0, 0], a: [0, 0, 0] }, P = K.plantel(), N = Object.entries(K.numeros()).map(([p, x]) => ({ p, j: x.n, pos: x.pos, pj: x.pj, g: x.g, a: x.a, nt: x.rn ? Math.round(x.rt / x.rn * 100) / 100 : 0 })), mx = Math.max(0, ...N.map(x => x.pj)), mejor = k => N.filter(x => x[k]).sort((q, r) => r[k] - q[k] || q.pj - r.pj)[0] || null;
    K.mios().filter(x => x.M.r).forEach(({ T, M }) => { const l = M.h === yo() ? 'h' : 'a', gf = l === 'h' ? M.r.hg : M.r.ag, gc = l === 'h' ? M.r.ag : M.r.hg; lv[l][gf > gc ? 0 : gf < gc ? 2 : 1]++; suma(y, gf, gc, { riv: l === 'h' ? M.a : M.h, tn: T.name }); });
    const ev = P.map(p => ({ p: p.id, j: p.name, de: antes(p.id), a: p.ovr })).filter(x => x.de != null && x.de !== x.a).sort((q, r) => (r.a - r.de) - (q.a - q.de)), u = c.hist[c.hist.length - 1], deT = L => (L || []).filter(x => x.temp === c.temp).map(x => ({ j: x.n, c: x.c, v: x.v, t: x.t }));
    return { te: sis().season, lv, inv: (y.mi || {}).n || 0, vic: (y.mv || {}).n || 0, gana: y.gana || null, pierde: y.pierde || null, fig: N.filter(x => x.pj >= mx * 0.4 && x.nt).sort((q, r) => r.nt - q.nt).slice(0, 3), gol: mejor('g'), asi: mejor('a'), ev: ev.filter(x => x.a > x.de).slice(0, 5).concat(ev.filter(x => x.a < x.de).slice(-3)), niv: [u && u.club === yo() && u.res ? u.res.niv[1] : c.temp === 1 && c.m0 ? c.m0.niv : null, Math.round(K.nivel(yo()) * 10) / 10],
      eco: { inc: Math.round(b.inc), exp: Math.round(b.exp), bal: Math.round(b.bal), cash: Math.round(K.eco().cash) }, conf: Math.round(o.conf), obj: c.fin && o.res && o.res.length ? o.res : o.obj.map(x => { const v = K.vaObj(x); return { t: x.t, ok: v.ok, r: v.t }; }), alta: deT(o.alta), baja: deT(o.baja) };
  };

  /* ================= Enganches ================= */
  const crea = K.crea; K.crea = o => { const d = crea(o), era = C.db; C.db = d; try { d.car.m0 = Object.assign(Object.fromEntries(K.plantel().map(p => [p.id, p.ovr])), { niv: Math.round(K.nivel(yo()) * 10) / 10 }); reg(); } finally { C.db = era; } return d; };
  const tras = K.tras; K.tras = (T, M, sm) => { const c = yo(), nuevo = !car().mus, m = reg(); tras(T, M, sm); if (!nuevo && (M.h === c || M.a === c)) mio(m, T, M, c, K.nomTemp()); if (T.done) acredita(m, T); };
  const cambia = K.cambia; K.cambia = id => { const m = reg(), c = car(), r = K.resumen(), n = c.hist.length; cambia(id); if (c.hist.length > n) c.hist[n].res = r; tecnicos(m, K.nomTemp(), K.nomTemp()); };
  const cierra = K.cierra; K.cierra = () => {
    const c = car(); if (!c.fin || c.libre) return cierra(); const m = reg(), t = K.nomTemp(), s = sis(), n = c.hist.length, Ts = K.torneos().filter(T => T.comp), r = K.resumen(); m.val.push({ t, L: valiosos().slice(0, 3) });
    marcas(m, Ts, t); rachas(m, t); const te = s.season, log = cierra(); pases(m, n => n === te); tecnicos(m, K.nomTemp(), t); const h = c.hist[n], e = K.eco().last; if (h) { h.res = r; if (e) Object.assign(r.eco, { inc: e.inc, exp: e.exp, bal: e.bal, cash: Math.round(K.eco().hist[K.eco().hist.length - 1].cash) }); } return log;
  };
})(globalThis.CLS);

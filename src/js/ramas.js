/* Universos paralelos: "¿Qué hubiera pasado si…?". Se trabaja sobre una copia de la partida: la original se lee, nunca se toca.
   El motor usa siempre C.db, así que la copia ocupa su lugar solo mientras corre cada tanda de partidos, sin ceder el hilo en el medio */
(function (C) {
  'use strict';
  const A = C.A, esc = C.esc, $ = C.$, Tn = C.Tourn, P = C.Partidas, cn = C.clubName, crest = (id, n) => C.crest(C.club(id), n);
  C.enMotor(Tn, 'ramaVuelve', 'ramaCambia');
  const pl = (n, a, b) => `${n} ${n === 1 ? a : b}`, R = C.ramas = {}, sisEn = (db, id) => db.systems.find(x => x.id === id);
  /** Corre f con otra partida puesta. No guarda, no suma monedas, no muestra avisos y siempre vuelve a la original */
  const en = R.en = (db, f) => { const era = [C.db, C.hold, C.toast, C.blocked]; C.db = db; C.hold = { coins: 0 }; C.toast = () => { }; C.blocked = () => true; try { return f(); } finally { [C.db, C.hold, C.toast, C.blocked] = era; } };
  /** Lo que normalmente decide el usuario, en una rama se decide solo */
  const resuelve = (s, v) => {
    if (v.need === 'pick') { const p = s.pend[v.comp.id]; Tn.sysConfirmQual(s, v.comp.id, p.cand, p.pre ? Tn.preDefault(p.cand) : undefined); } else if (v.need === 'po') { const T = v.T, st = T.stages[T.si]; Tn.pickConfirm(T, st, st.pickPairs || Tn.orderPairs(st.teams)); }
    else if (v.need === 'prom') s.promo = Tn.mkPromo(s); else throw new Error('A un club le faltan jugadores o ya no existe: completá su plantel y probá de nuevo');
  };
  /** Juega y cierra temporadas hasta `hasta` inclusive */
  R.vida = function* (s, hasta) {
    while (s.season <= hasta) {
      if (!Tn.sysStarted(s)) { if (s.pide) Tn.vota(s, Math.random() < 0.5); Tn.sysStart(s); }
      for (let i = 0; ; i++) { if (i > 300) throw new Error('La temporada no termina'); const run = Tn.seasonRun(s); let r; while (!(r = run.next()).done) yield s.season; if (!r.value) break; resuelve(s, r.value); }
      Tn.autoSeason(s); Tn.sysClose(s); if (s.bank && s.bank.length) C.askBankrupt(s, true); yield s.season;
    }
  };
  /** Desde dónde se puede cambiar algo: la temporada en juego y cada una de las cerradas, de la más nueva a la más vieja */
  R.puntos = s => (Tn.sysStarted(s) || !s.history.length ? [{ n: s.season, act: true }] : []).concat(s.history.slice().reverse().map(h => ({ n: h.season, h })));
  const torneos = (s, p) => s.comps.map(c => { const id = p.act ? s.cur[c.id] : (p.h.res[c.id] || {}).tid; return id && C.db.tourns.find(T => T.id === id); }).filter(Boolean);
  const jugados = T => T.stages.flatMap(st => Array.from({ length: Tn.nRounds(st) }, (_, i) => Tn.roundMatches(st, i).filter(M => M && M.r && M.h && M.a).map(M => ({ st, i, M }))).flat());
  /** Un partido o un campeón se cambian con la temporada todavía sin cerrar; lo demás, al empezar la siguiente */
  const antes = k => k === 'partido' || k === 'campeon';
  /** Prepara la copia con el cambio ya hecho. Devuelve { db, s, desde } o { mal } */
  R.crea = (s0, p, o) => {
    const db = C.deep(C.db), s = sisEn(db, s0.id), jug = p.act ? Tn.sysStarted(s0) : antes(o.k), n = p.act ? p.n : antes(o.k) ? p.n : p.n + 1;
    const mal = en(db, () => { Tn.ramaVuelve(s, n, jug); return Tn.ramaCambia(s, o); }); return mal ? { mal } : { db, s, desde: n };
  };
  /** Lo que se compara de una temporada cerrada */
  const resumen = (s, n) => { const h = s.history.find(x => x.season === n); if (!h) return null; const g = (s.galas || []).find(x => x.s === n) || {}; return { res: Object.fromEntries(Object.entries(h.res).map(([c, r]) => [c, r.cid])), up: (h.moves || []).filter(m => m.t === 'up').map(m => m.id), down: (h.moves || []).filter(m => m.t === 'down').map(m => m.id), fig: g.ju ? { n: g.ju.n, c: g.ju.c } : null }; };
  /** Las dos historias, temporada por temporada. base: la original seguida en otra copia, para lo que todavía no se jugó */
  R.compara = (s0, base, s, desde, hasta) => Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i).map(n => { const o = resumen(s0, n); return { n, o: o || (base && resumen(base, n)), sim: !o, r: resumen(s, n) }; }).filter(x => x.r);

  /* ---------- El cambio ---------- */
  const KS = [['partido', '⚽', 'Un partido'], ['campeon', '🏆', 'Un campeón'], ['ascenso', '↕️', 'Un ascenso'], ['pase', '💱', 'Un pase'], ['lesion', '🩹', 'Una lesión']];
  /** El cambio contado en una frase */
  const cuenta = (s, p, o, x) => ({
    partido: () => `${cn(x.M.h)} ${o.hg}-${o.ag} ${cn(x.M.a)}${o.hg === o.ag && o.w ? `, con ${cn(o.w === 'h' ? x.M.h : x.M.a)} ganador por penales` : ''}, en vez de ${x.M.r.hg}-${x.M.r.ag}`, campeon: () => `${cn(o.c)} campeón de ${x.T.name}, en vez de ${cn(x.T.champion)}`,
    ascenso: () => `${x.m.t === 'up' ? 'Asciende' : 'Desciende'} ${cn(o.c)} en vez de ${cn(o.por)}`, pase: () => `${x.p.name} pasa de ${cn(o.de)} a ${cn(o.a)}`, lesion: () => o.n ? `${x.p.name} (${cn(o.c)}) se lesiona por ${pl(o.n, 'fecha', 'fechas')}` : `${x.p.name} (${cn(o.c)}) no está lesionado`
  })[o.k]();
  const optC = (ids, v) => ids.slice().sort((a, b) => cn(a).localeCompare(cn(b))).map(i => `<option value="${i}" ${i === v ? 'selected' : ''}>${esc(cn(i))}</option>`).join('');
  const optJ = (s, c, v) => Tn.sqOf(s, c).players.slice().sort((a, b) => b.ovr - a.ovr).map(p => `<option value="${p.id}" ${p.id === v ? 'selected' : ''}>${esc(p.name)} (${p.pos}, ${p.ovr})</option>`).join('');

  /** ini: { T, M } para empezar desde un partido, o { n } para una temporada */
  R.abre = (s, ini) => {
    ini = ini || {}; const L = R.puntos(s), ids = Tn.clubIds(s), D = Tn.divs(s).flatMap(d => d.teams); const f = { k: 'partido', p: 0, t: '', r: '', m: '', c: '', por: '', de: ids[0], a: ids[1], j: '', n: 10, tm: 3 };
    if (ini.T) { f.p = Math.max(0, L.findIndex(p => torneos(s, p).includes(ini.T))); f.t = ini.T.id; const x = jugados(ini.T).find(q => q.M === ini.M); if (x) { f.r = `${ini.T.stages.indexOf(x.st)}|${x.i}`; f.m = x.M.id; } } else if (ini.n) f.p = Math.max(0, L.findIndex(p => p.n === ini.n));
    const ov = C.modal('', 'w ra'), { A, I } = C.local(ov); let x = {};
    const camp = (k, l, op, at) => `<label class="ra-f">${l}<select data-c="ra" data-k="${k}" ${at || ''}>${op}</select></label>`, sale = o => o.o && o.txt;
    /** Campos de cada tipo de cambio. Deja en x lo elegido y devuelve el HTML; x.o queda vacío si todavía no se puede simular */
    const campos = {
      partido: p => {
        const Ts = torneos(s, p).filter(T => jugados(T).length), T = Ts.find(q => q.id === f.t) || Ts[0]; if (!T) return '<p class="mut">En esta temporada todavía no hay partidos jugados.</p>'; f.t = T.id;
        const J = jugados(T), rs = [...new Map(J.map(q => [`${T.stages.indexOf(q.st)}|${q.i}`, q])).entries()]; if (!rs.some(r => r[0] === f.r)) f.r = rs[rs.length - 1][0]; const E = J.filter(q => `${T.stages.indexOf(q.st)}|${q.i}` === f.r); const q = E.find(z => z.M.id === f.m) || E[0]; if (q.M.id !== f.m || f.hg == null) { f.m = q.M.id; f.hg = q.M.r.ag; f.ag = q.M.r.hg; f.w = q.M.r.w === 'h' ? 'a' : 'h'; if (f.hg === f.ag && !q.M.ko) f.hg++; }
        const M = q.M, pen = M.ko && M.leg !== 1 && f.hg === f.ag, igual = f.hg === M.r.hg && f.ag === M.r.ag && (!pen || f.w === M.r.w), num = (k, id) => `<label class="ra-g">${crest(id, 40)}<b>${esc(cn(id))}</b><input type="number" min="0" max="20" value="${f[k]}" data-c="ra-n" data-k="${k}" aria-label="Goles de ${esc(cn(id))}"></label>`; if (!igual) x = { M, T, o: { k: 'partido', t: T.id, m: M.id, hg: f.hg, ag: f.ag, w: pen ? f.w : '' } };
        return `<div class="ra-c">${camp('t', 'Torneo', Ts.map(z => `<option value="${z.id}" ${z === T ? 'selected' : ''}>${esc(z.name)}</option>`).join(''))}${camp('r', 'Fecha o ronda', rs.map(([k, z]) => `<option value="${k}" ${k === f.r ? 'selected' : ''}>${esc((T.stages.length > 1 ? z.st.name + ': ' : '') + C.web.roundName(z.st, z.i))}</option>`).join(''))}${camp('m', 'Partido', E.map(({ M }) => `<option value="${M.id}" ${M.id === f.m ? 'selected' : ''}>${esc(cn(M.h))} ${M.r.hg}-${M.r.ag} ${esc(cn(M.a))}</option>`).join(''))}</div>
          <div class="ra-m">${num('hg', M.h)}<span class="mut">Salió ${M.r.hg}-${M.r.ag}${M.r.pens ? `<br>Penales: ${M.r.pens[0]}-${M.r.pens[1]}` : ''}</span>${num('ag', M.a)}</div>${pen ? camp('w', 'Gana por penales', `<option value="h" ${f.w === 'h' ? 'selected' : ''}>${esc(cn(M.h))}</option><option value="a" ${f.w === 'a' ? 'selected' : ''}>${esc(cn(M.a))}</option>`) : ''}<p class="mut sm-t">${M.ko ? 'Las rondas que siguen se juegan de nuevo.' : 'Los demás resultados de esa tabla no cambian. Lo que dependía de ella se juega de nuevo.'}</p>`;
      },
      campeon: p => {
        const Ts = torneos(s, p).filter(T => T.done && T.champion), T = Ts.find(q => q.id === f.t) || Ts[0]; if (!T) return '<p class="mut">En esta temporada todavía no terminó ningún torneo.</p>'; f.t = T.id; const st = T.stages[T.stages.length - 1], ko = st.type === 'ko' || st.type === 'de', C1 = (ko ? [T.runner] : (T.rank || T.teams)).filter(i => i && i !== T.champion); if (!C1.includes(f.c)) f.c = C1[0]; x = { T, o: { k: 'campeon', t: T.id, c: f.c } };
        return `<div class="ra-c">${camp('t', 'Torneo', Ts.map(z => `<option value="${z.id}" ${z === T ? 'selected' : ''}>${esc(z.name)}</option>`).join(''))}${camp('c', `En vez de ${esc(cn(T.champion))}, sale campeón`, ko ? optC(C1, f.c) : C1.map(i => `<option value="${i}" ${i === f.c ? 'selected' : ''}>${esc(cn(i))}</option>`).join(''))}</div>${ko ? '<p class="mut sm-t">Se definió en una final, así que el otro campeón posible es el que la perdió.</p>' : ''}`;
      },
      ascenso: p => {
        const mv = p.h ? (p.h.moves || []).filter(m => C.club(m.id) && s.comps.some(c => c.id === m.from)) : []; if (!mv.length) return `<p class="mut">${p.h ? 'Esa temporada no tuvo ascensos ni descensos.' : 'Los ascensos se definen al cerrar la temporada. Elegí una que ya haya terminado.'}</p>`; const m = mv.find(q => q.id === f.por) || mv[0]; f.por = m.id; const T = C.db.tourns.find(t => t.id === (p.h.res[m.from] || {}).tid), E = (T ? T.teams : []).filter(i => C.club(i) && !mv.some(q => q.id === i)); if (!E.length) return '<p class="mut">El detalle de esa temporada ya no está guardado.</p>'; if (!E.includes(f.c)) f.c = E[0]; x = { m, o: { k: 'ascenso', por: m.id, c: f.c } };
        return `<div class="ra-c">${camp('por', 'Este club cambió de categoría', mv.map(q => `<option value="${q.id}" ${q === m ? 'selected' : ''}>${q.t === 'up' ? '▲' : '▼'} ${esc(cn(q.id))}</option>`).join(''))}${camp('c', m.t === 'up' ? 'Asciende en su lugar' : 'Desciende en su lugar', optC(E, f.c))}</div>`;
      },
      pase: () => { const Q = Tn.sqOf(s, f.de).players; if (!Q.some(p => p.id === f.j)) f.j = Q.slice().sort((a, b) => b.ovr - a.ovr)[0].id; if (f.a === f.de) f.a = D.find(i => i !== f.de); x = { p: Q.find(p => p.id === f.j), o: { k: 'pase', de: f.de, a: f.a, p: f.j } }; return `<div class="ra-c">${camp('de', 'Club', optC(ids, f.de))}${camp('j', 'Jugador', optJ(s, f.de, f.j))}${camp('a', 'Pasa a', optC(ids.filter(i => i !== f.de), f.a))}</div><p class="mut sm-t">También sirve para deshacer un pase: elegí al jugador en su club de hoy y mandalo de vuelta.</p>`; },
      lesion: () => { const Q = Tn.sqOf(s, f.de).players; if (!Q.some(p => p.id === f.j)) f.j = Q.slice().sort((a, b) => b.ovr - a.ovr)[0].id; x = { p: Q.find(p => p.id === f.j), o: { k: 'lesion', c: f.de, p: f.j, n: +f.n } }; return `<div class="ra-c">${camp('de', 'Club', optC(ids, f.de))}${camp('j', 'Jugador', optJ(s, f.de, f.j))}${camp('n', 'Qué pasa', [[0, 'No se lesionó'], [5, 'Se lesiona: 5 fechas'], [10, 'Se lesiona: 10 fechas'], [20, 'Se lesiona: 20 fechas']].map(q => `<option value="${q[0]}" ${+f.n === q[0] ? 'selected' : ''}>${q[1]}</option>`).join(''))}</div>`; }
    };
    const d = () => {
      const p = L[f.p]; x = {}; if (!KS.some(k => k[0] === f.k)) f.k = 'partido'; const html = campos[f.k](p), viejo = !p.act && (s.season - p.n > 1 || antes(f.k));
      $('.md', ov).innerHTML = `<h3>🔀 ¿Qué hubiera pasado si…?${C.xBtn}</h3><p class="mut sm-t">Se arma una copia de tu partida con el cambio y se simula aparte. Tu historia no se modifica.</p>
        <label class="ra-f">Punto de partida<select data-c="ra" data-k="p">${L.map((q, i) => `<option value="${i}" ${i === f.p ? 'selected' : ''}>${q.act ? `${esc(Tn.sysLab(s))}, en juego` : `Cierre de ${esc(Tn.sysLab(q.h).toLowerCase())}`}</option>`).join('')}</select></label>
        <div class="seg ra-k" role="tablist" aria-label="Qué cambia">${KS.map(k => `<button role="tab" aria-selected="${k[0] === f.k}" class="${k[0] === f.k ? 'on' : ''}" data-a="ra-k" data-v="${k[0]}"><span aria-hidden="true">${k[1]}</span> ${k[2]}</button>`).join('')}</div><div class="ra-x">${html}</div>
        <div class="ra-p"><label class="ra-f">Temporadas a simular<input type="number" min="1" max="30" value="${f.tm}" data-c="ra-t"></label><button class="pri" data-a="ra-go" ${x.o ? '' : 'disabled'}>Simular ese universo</button></div>${viejo ? '<p class="mut sm-t">De las temporadas viejas no se guardan los planteles: se usan los de hoy, con la media y la edad que tenían entonces.</p>' : ''}`;
    };
    I.ra = e => { const k = e.dataset.k; f[k] = k === 'p' ? +e.value : e.value; if (k === 'p') f.t = f.r = f.m = ''; if (k === 't') f.r = f.m = ''; if (k === 'r') f.m = ''; if (k === 'm') f.hg = null; d(); const n = $(`[data-c="ra"][data-k="${k}"]`, ov); if (n) n.focus({ preventScroll: true }); };
    I['ra-n'] = e => { f[e.dataset.k] = C.clamp(Math.round(+e.value) || 0, 0, 20); const k = e.dataset.k; d(); $(`[data-c="ra-n"][data-k="${k}"]`, ov).focus({ preventScroll: true }); }; I['ra-t'] = e => { f.tm = e.value = C.clamp(Math.round(+e.value) || 1, 1, 30); };
    A['ra-k'] = e => { f.k = e.dataset.v; d(); $('.ra-k .on', ov).focus({ preventScroll: true }); }; A['ra-go'] = () => corre(s, L[f.p], x, f.tm, ov); d();
  };

  /* ---------- Simulación ---------- */
  const corre = async (s, p, x, tm, ov) => {
    const txt = cuenta(s, p, x.o, x); $('.md', ov).innerHTML = `<h3>🔀 ${esc(txt)}</h3><p class="mut" id="ra-e" role="status">Preparando la copia…</p><div class="ra-b"><i></i></div><div class="row"><span class="sp"></span><button data-a="ra-stop">Detener</button></div>`; ov._lock = true; let stop = false; C.local(ov).A['ra-stop'] = () => { stop = true; };
    const respira = () => new Promise(r => setTimeout(r, 0)); await new Promise(r => setTimeout(r, 40)); let U, base = null, bs = null, fin;
    /** Hace avanzar un generador en tandas cortas, con su copia puesta solo durante cada tanda */
    const lleva = async (db, gen, t, de, a) => { for (let r = {}; !r.done && !stop;) { en(db, () => { const t0 = performance.now(); while (performance.now() - t0 < 45 && !(r = gen.next()).done); }); if (!r.done && ov.isConnected) { $('#ra-e', ov).textContent = `${t}: ${C.tempo(s, r.value).replace(/^T/, 'temporada ')}`; $('.ra-b i', ov).style.transform = `scaleX(${(de + (a - de) * C.clamp((r.value - U.desde) / (fin - U.desde + 1), 0, 1)).toFixed(3)})`; } await respira(); } };
    try {
      U = R.crea(s, p, x.o); if (U.mal) throw new Error(U.mal); fin = U.desde + tm - 1; const falta = fin >= s.season; await lleva(U.db, R.vida(U.s, fin), 'El otro universo', 0, falta ? 0.5 : 1);
      if (falta && !stop) { bs = C.deep(C.db); base = sisEn(bs, s.id); await lleva(bs, R.vida(base, fin), 'Tu historia, si sigue igual', 0.5, 1); }
    } catch (e) { ov._lock = false; C.close(ov); C.toast(e.message || 'No se pudo simular', 6000); return; }
    ov._lock = false; const F = R.compara(s, base, U.s, U.desde, fin); if (!F.length) { C.close(ov); C.toast('Se detuvo antes de terminar la primera temporada'); return; } muestra(s, U, F, txt, ov);
  };

  /* ---------- Las dos historias ---------- */
  const lista = L => L.length ? L.map(i => `<span class="ra-q">${crest(i, 20)}${esc(cn(i))}</span>`).join('') : '<span class="mut">Ninguno</span>';
  const muestra = (s, U, F, txt, ov) => {
    const cs = s.comps.filter(c => F.some(x => x.r.res[c.id] || (x.o && x.o.res[c.id]))), K = F.filter(x => x.o), tot = K.flatMap(x => cs.filter(c => x.o.res[c.id] || x.r.res[c.id]).map(c => x.o.res[c.id] !== x.r.res[c.id])), n = tot.filter(Boolean).length, ig = (a, b) => a.slice().sort().join() === b.slice().sort().join();
    const T = {}; K.forEach(x => cs.forEach(c => { const a = x.o.res[c.id], b = x.r.res[c.id]; if (a === b) return; if (a) T[a] = (T[a] || 0) - 1; if (b) T[b] = (T[b] || 0) + 1; })); const G = Object.entries(T).filter(x => x[1] && C.club(x[0])).sort((a, b) => b[1] - a[1]), gana = G.filter(x => x[1] > 0).slice(0, 5), pierde = G.filter(x => x[1] < 0).reverse().slice(0, 5);
    const fila = (t, a, b, ok) => `<div class="ra-r${ok ? '' : ' otra'}" role="row"><span role="rowheader">${t}</span><div role="cell">${a}</div><div role="cell">${b}</div></div>`, uno = i => i ? lista([i]) : '<span class="mut">Sin jugar</span>', fig = g => g ? `<span class="ra-q">${crest(g.c, 20)}${esc(g.n)}</span>` : '<span class="mut">Sin datos</span>';
    $('.md', ov).innerHTML = `<h3>🔀 El otro universo${C.xBtn}</h3><p class="ra-t">${esc(txt)}.</p><p class="mut">${n ? `Cambiaron ${n} de ${pl(tot.length, 'campeón', 'campeones')}.` : 'Todos los campeones son los mismos.'}</p>
      ${G.length ? `<div class="ra-s">${gana.length ? `<div><h4 class="ga-h">Quiénes salieron ganando</h4>${gana.map(([i, v]) => `<div class="ra-q">${crest(i, 24)}${esc(cn(i))}<b>+${pl(v, 'título', 'títulos')}</b></div>`).join('')}</div>` : ''}${pierde.length ? `<div><h4 class="ga-h">Quiénes lo van a lamentar</h4>${pierde.map(([i, v]) => `<div class="ra-q">${crest(i, 24)}${esc(cn(i))}<b>−${pl(-v, 'título', 'títulos')}</b></div>`).join('')}</div>` : ''}</div>` : ''}
      ${F.map(x => `<section class="ra-y" role="table" aria-label="${esc(C.tempo(s, x.n))}"><h4>${s.year ? esc(C.tempo(s, x.n)) : `Temporada ${x.n}`}</h4><div class="ra-r hd" role="row"><span role="columnheader"></span><div role="columnheader">${x.sim ? 'Tu historia, si sigue igual' : 'Tu historia'}</div><div role="columnheader">El otro universo</div></div>${cs.filter(c => x.r.res[c.id] || (x.o && x.o.res[c.id])).map(c => fila(esc(c.name), uno(x.o && x.o.res[c.id]), uno(x.r.res[c.id]), x.o && x.o.res[c.id] === x.r.res[c.id])).join('')}
        ${s.links.some(l => l.type !== 'clas') ? fila('Ascienden', x.o ? lista(x.o.up) : '', lista(x.r.up), x.o && ig(x.o.up, x.r.up)) + fila('Descienden', x.o ? lista(x.o.down) : '', lista(x.r.down), x.o && ig(x.o.down, x.r.down)) : ''}${fila('Mejor jugador', fig(x.o && x.o.fig), fig(x.r.fig), !(x.o && x.o.fig && x.r.fig) || x.o.fig.n === x.r.fig.n)}</section>`).join('')}
      <p class="mut sm-t">Cada universo tira sus propios dados: además de lo que cambiaste, puede variar algún resultado por azar.${F.some(x => x.sim) ? ' Lo que todavía no jugaste en tu partida se simuló aparte para poder comparar.' : ''}</p>
      <div class="row ra-z"><button data-a="ra-otro">Probar otro cambio</button><span class="sp"></span>${P.hay() ? '<button class="pri" data-a="ra-guarda">Conservar como partida</button>' : ''}</div>`; ov.querySelector('.md').scrollTop = 0;
    const { A } = C.local(ov); A['ra-otro'] = () => { C.close(ov); R.abre(s); };
    A['ra-guarda'] = () => { const nom = C.freeName(P.lista().map(M => ({ name: M.n })), 'Universo: ' + (txt.length > 45 ? txt.slice(0, 44).trim() + '…' : txt)); C.ask('Conservar este universo', [{ l: 'Nombre de la partida', v: nom }], v => { const q = v[0].trim().slice(0, 60); if (!q || P.lista().some(M => C.norm(M.n) === C.norm(q))) { C.toast(q ? 'Ya hay una partida con ese nombre' : 'Poné un nombre'); return false; } U.s.rama = { t: txt, s: U.desde }; P.nueva(q, U.db).then(() => { const b = $('[data-a="ra-guarda"]', ov); if (b) { b.disabled = true; b.textContent = '✔ Conservado'; } C.toast(`“${q}” está en Partidas. Abrila cuando quieras`, 5000); }).catch(C.oops); }, 'Conservar'); };
  };
  A['lv-rama'] = el => { const s = (el.dataset.id && C.db.systems.find(x => x.id === el.dataset.id)) || C.arg.sys; R.abre(s, { n: +el.dataset.n || 0 }); };
  A['pm-rama'] = el => { const T = C.db.tourns.find(t => t.id === el.dataset.t), f = T && Tn.find(T, el.dataset.mid), s = T && Tn.sysOf(T); if (!f || !s) return; C.close(el.closest('.ov')); R.abre(s, { T, M: f.M }); };
})(globalThis.CLS);

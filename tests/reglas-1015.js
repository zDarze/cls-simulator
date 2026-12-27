/* Reglas de la 1.0.15 escritas de nuevo, en JavaScript, sobre la 1.0.7: así los demás sorteos se siguen comparando uno por uno con el motor.
   Cambiaron a propósito, por pedido de Darze: actitudes con ventajas y castigos (antes Posesión le ganaba a casi todas), más goles y remontadas (1,95 goles y 8 % de partidos dados vuelta),
   técnicos que leen el partido (antes sorteaban) y nadie fuera de puesto si hay quien lo cubra (1 de cada 9 veces un delantero terminaba de defensor).
   El cansancio entre partidos y los pateadores no existían en la 1.0.7: se apagan al comparar y los prueba tests/v1015.mjs. */
(function (C) {
  'use strict';
  const sd = s => s === 'h' ? 'a' : 'h', L3 = ['DEF', 'MED', 'DEL'], IX = { ARQ: 0, DEF: 1, MED: 2, DEL: 3 }, mejor = (l, f) => { let b, v; l.forEach(x => { const y = f(x); if (b === undefined || y > v) { b = x; v = y; } }); return b; }, menor = (l, f) => mejor(l, x => -f(x)), orden = (l, f) => l.slice().sort((a, b) => f(b) - f(a));
  const ERR = { 1: .35, 2: .22, 3: .12, 4: .06, 5: .01 }, CRUCE = 0.18;
  /* ataque, defensa y a quién le saca ventaja */
  Object.entries({ directo: [1.159, 1.114, 'presion offside'], posesion: [0.87, 0.845, 'repliegue zonal'], contra: [1.146, 1.135, 'presion offside'], presion: [0.992, 0.917, 'posesion zonal'], superp: [1.022, 0.963, 'bajo repliegue'], repliegue: [0.972, 1.13, 'contra directo'], zonal: [0.94, 1.027, 'superp directo'], bajo: [1.028, 1.362, 'posesion contra'], offside: [0.836, 0.836, 'superp bajo'] })
    .forEach(([k, [att, def, g]]) => Object.assign(C.ATT[k], { att, def, gana: g.split(' ') }));
  const cruce = C.cruce = (a, b) => C.ATT[a].gana.includes(b) - C.ATT[b].gana.includes(a), KG = 1.17;
  const lejos = (pos, sl) => pos === sl ? 0 : pos === 'ARQ' || sl === 'ARQ' ? 5 : Math.abs(IX[pos] - IX[sl]);

  /* ---------- Once y planteo ---------- */
  C.pickXI = (players, form, cap, R, p) => {
    const us = new Set(), xi = [], ov = x => x.ovr + (x.id === cap ? 3 : 0);
    C.slotsOf(form).forEach(sl => { const pool = players.filter(x => !us.has(x.id)).sort((a, b) => lejos(a.pos, sl) - lejos(b.pos, sl) || ov(b) - ov(a)); let e = pool[0]; if (R && p && pool.length > 1 && R.chance(p)) { const alt = pool.filter(x => x.pos === sl); if (alt.length > 1) e = alt[Math.min(alt.length - 1, R.int(1, 2))]; } if (e) { us.add(e.id); xi.push(e); } });
    return xi;
  };
  const FORMAS = [['4-3-3', [4, 3, 3], 0.6], ['4-4-2', [4, 4, 2], 0], ['4-2-3-1', [4, 5, 1], -0.1], ['4-2-4', [4, 2, 4], 1], ['3-5-2', [3, 5, 2], 0.2], ['5-3-2', [5, 3, 2], -0.8], ['4-5-1', [4, 5, 1], -0.6], ['3-4-3', [3, 4, 3], 0.8]];
  const PROF = { ofensivo: [['4-3-3', '4-2-4', '3-4-3', '4-4-2'], ['presion', 'posesion', 'superp', 'directo']], equilibrado: [['4-4-2', '4-2-3-1', '4-3-3', '3-5-2'], ['posesion', 'superp', 'zonal', 'contra']], defensivo: [['5-3-2', '4-5-1', '4-2-3-1', '3-5-2'], ['bajo', 'repliegue', 'zonal', 'offside', 'contra']] };
  const EMP = { presion: .8, superp: .7, posesion: .5, directo: .4, offside: .2, contra: -.3, zonal: -.3, repliegue: -.8, bajo: -1 }, DT0 = () => ({ exp: 3, prof: 'equilibrado' }), auto = c => C.db.set.autoForm !== false && (c.autoForm != null ? c.autoForm !== false : c.autoSubs !== false);
  C.coachPlan = (c, sit) => {
    sit = Object.assign({ riv: null, casa: 0, decide: false, serie: 0 }, sit); const R = C.R(), co = c.coach || DT0(), [fs, gustos] = PROF[co.prof] || PROF.equilibrado, ep = ERR[co.exp] || .12, ojo = 1 - ep * 1.6, P = c.players;
    const lin = L3.map(q => orden(P.filter(p => p.pos === q).map(p => p.ovr), x => x)), z = orden(lin.flat(), x => x), estrella = Math.max(z[1] || 0, C.avg(z.slice(0, 11)) + 4);
    const valora = ([f, n]) => { let t = 0, m = 0, falta = 0, fuera = 0; n.forEach((k, q) => { const e = Math.min(k, lin[q].length); lin[q].slice(0, e).forEach(x => t += x); m += e; falta += k - e; fuera += lin[q].slice(k).filter(x => x >= estrella).length; }); const i = fs.indexOf(f); return t / Math.max(1, m) - falta * 12 - fuera * 1.2 + (i < 0 ? 0 : 1.6 - i * 0.25); };
    if (co.fc !== c.id + co.prof) { const l = orden(FORMAS.map(f => [f[0], valora(f) + R.norm() * 1.5]), x => x[1]); co.fb = l[0][0]; co.fa = l[1][0]; co.fc = c.id + co.prof; }
    const nivel = c => C.avg(orden(c.players.map(p => p.ovr), x => x).slice(0, 14)), dif = sit.riv ? C.clamp((nivel(c) - nivel(sit.riv)) / 10, -1, 1) : 0, serie = C.clamp(-sit.serie * 0.4, -0.6, 0.9), animo = ojo * (dif * 0.8 + sit.casa * 0.3 + serie) + ({ ofensivo: .25, defensivo: -.25 }[co.prof] || 0);
    const form = orden(FORMAS.map(f => [f[0], valora(f) + (f[0] === co.fb ? 2.6 : f[0] === co.fa ? 1.4 : 0) + f[2] * animo * 1.1 + R.norm() * (0.25 + ep * 4)]), x => x[1])[0][0], xi = C.pickXI(P, form, c.captain, R, ep * 0.6), en = new Set(xi.map(p => p.id));
    const ln = q => C.avg(xi.filter(p => p.pos === q).map(p => p.ovr)) || 0, all = C.avg(xi.map(p => p.ovr)), age = C.avg(xi.map(p => p.age)), d = ln('DEF') - all, m = ln('MED') - all, f = ln('DEL') - all;
    const gusto = { presion: (27 - age) * 0.6 + m * 0.5, posesion: m + 0.6, superp: d * 0.4 + f * 0.5 + 0.3, directo: f - m * 0.5 + 0.8, contra: f * 0.7 - m * 0.5 - 0.6, zonal: d * 0.7 + 0.4, repliegue: d * 0.5 - f * 0.4 + 0.8, bajo: d * 0.6 - f * 0.6 - 0.2, offside: d * 0.5 + (27 - age) * 0.2 + 0.8 };
    const riv = !sit.riv ? [] : auto(sit.riv) ? (PROF[(sit.riv.coach || DT0()).prof] || PROF.equilibrado)[1] : sit.riv.attitude ? [sit.riv.attitude] : [];
    const el = orden(Object.keys(C.ATT).map(a => { const cr = riv.length ? ojo * 3 * C.avg(riv.map(x => cruce(a, x))) : 0, e = EMP[a] * animo * 1.2; return [a, C.clamp(gusto[a] || 0, -4, 4) * 0.45 + (gustos.includes(a) ? 1.5 : 0) + cr + e + R.norm() * (0.3 + ep * 5), cr, e]; }), x => x[1])[0], att = el[0];
    const cap = xi.find(p => p.id === c.captain) || orden(xi, p => p.ovr + p.age * 0.5)[0], resto = orden(P.filter(p => !en.has(p.id)), p => p.ovr), gk = resto.find(p => p.pos === 'ARQ'), bench = resto.slice(0, 9); if (gk && !bench.some(p => p.pos === 'ARQ')) bench[8] = gk;
    return { form, att, xi: xi.map(p => p.id), bench: bench.map(p => p.id), captain: cap ? cap.id : null, co, por: { f: form === co.fb ? 'base' : form === co.fa ? 'alt' : 'otra', gana: (el[2] > 0 && riv.find(x => C.ATT[att].gana.includes(x))) || null, dif, casa: sit.casa, serie: sit.serie, an: el[3], decide: sit.decide, rot: [], baj: 0 } };
  };
  C.sideSetup = (c, sit) => {
    if (auto(c)) { const p = C.coachPlan(c, sit); return { clubId: c.id, form: p.form, att: p.att, xi: p.xi, bench: p.bench, por: p.por, auto: c.autoSubs !== false }; }
    C.ensureLineup(c); const en = new Set(c.starters); return { clubId: c.id, form: c.formation, att: c.attitude, xi: c.starters.slice(), bench: orden(c.players.filter(p => !en.has(p.id)), p => p.ovr).slice(0, 9).map(p => p.id), auto: c.autoSubs !== false };
  };
  C.sitOf = (s, kind, ctx, riv) => ({ riv, casa: kind === 'neutral' ? 0 : (kind === 'home') === (s === 'h') ? 1 : -1, decide: !!(ctx.decider || ctx.final || ctx.needWinner), serie: ctx.agg ? (ctx.agg.h - ctx.agg.a) * (s === 'h' ? 1 : -1) : 0 });

  /* ---------- Partido ---------- */
  Object.assign(C.Match.prototype, {
    kg: KG, anim: null,
    dif(s) { return this.sc[s] - this.sc[sd(s)] + this.aggd(s); },
    /** Ventaja de la actitud, y el que pierde arriesga: ataca más y se descuida */
    empuje(s) { const x = C.clamp((this.mm - 15) / 60, 0, 1), d = this.dif(s); return (1 + CRUCE * cruce(this.T[s].m.id, this.T[sd(s)].m.id)) * (d < 0 ? 1 + 0.37 * x * Math.min(1.5, -d) : d > 0 ? 1 + 0.1 * x * Math.min(1.5, d) : 1); },
    /** El que descuenta o empata se agranda y el otro lo siente */
    festeja(s, d) { if (d < 0) { this.anim[s] = 0.19; this.anim[sd(s)] = -0.12; } },
    suple(s, sl) { return mejor(this.T[s].bench, p => p.ovr * (0.76 + 0.24 * Math.pow(p.energy / 100, 0.7)) - 1000 * lejos(p.pos, sl)); },
    acomoda(s) {
      const T = this.T[s]; for (const i of T.xi.slice()) { if (i.pos !== 'DEL' || i.sl !== 'DEF') continue; const j = mejor(T.xi.filter(p => (p.pos === 'DEF' || p.pos === 'MED') && (p.sl === 'MED' || p.sl === 'DEL')), p => (p.pos === 'DEF' ? 1000 : 0) + p.ovr); if (!j) return; const a = T.xi.indexOf(i), b = T.xi.indexOf(j); [i.sl, j.sl] = [j.sl, i.sl]; T.xi[a] = j; T.xi[b] = i; }
      this.recalc();
    },
    sale(s, p) {
      const T = this.T[s]; if (T.subs < T.maxSubs && T.bench.length) { const n = this.suple(s, p.sl); if (n) { this.doSub(s, p, n, 'lesion'); this.acomoda(s); } }
      else { p.red = false; T.xi = T.xi.filter(x => x !== p); T.out.push(p); this.ev('info', s, `${this.tn(s)} se queda con ${T.xi.length} jugadores en cancha: no le quedan cambios.`, { ic: '⚠️' }); if (p.id === T.capId) this.passCaptain(T); }
    },
    autoSub(s, reason, roja) {
      const R = this.R, T = this.T[s]; if (T.subs >= T.maxSubs || !T.bench.length) return; const mal = R.chance(T.err * 0.6), ca = T.xi.filter(p => p.sl !== 'ARQ'); let o, n, dib;
      if (reason === 'expulsion') { if (roja.sl === 'ARQ') { n = T.bench.find(b => b.pos === 'ARQ'); if (!n) return; o = menor(ca, p => p.ovr); } else { o = menor(ca.filter(p => p.sl !== 'DEF'), p => this.eff(p)); n = this.suple(s, roja.sl === 'DEF' || T.co.prof === 'defensivo' ? 'DEF' : 'MED'); } }
      else if (reason === 'cansancio' || reason === 'rendimiento') { o = menor(ca, p => reason === 'cansancio' ? p.energy : p.rt); n = o && this.suple(s, o.sl); }
      else {
        const pierde = this.dif(s) < 0, hay = L3.map(q => T.xi.filter(p => p.pos === q).length), l = [];
        for (const [a, b] of pierde ? [['MED', 'DEL'], ['DEF', 'DEL'], ['DEF', 'MED']] : [['DEL', 'MED'], ['DEL', 'DEF'], ['MED', 'DEF']]) { const c = hay.slice(); if (!c[IX[a] - 1]) continue; c[IX[a] - 1]--; c[IX[b] - 1]++; const f = FORMAS.find(f => String(f[1]) === String(c)); if (T.xi.length === 11 && f && T.bench.some(p => p.pos === b)) l.push([a, b, f[0]]); }
        const e = R.pick(l); if (e) { dib = e[2]; o = menor(ca.filter(p => p.pos === e[0]), p => pierde ? this.eff(p) : p.energy); n = this.suple(s, e[1]); } else { o = menor(ca.filter(p => p.sl !== (pierde ? 'DEL' : 'DEF')), p => p.energy); n = o && this.suple(s, o.sl); }
      }
      if (!o || !n) return; if (mal && T.bench.length > 1 && reason !== 'expulsion') n = menor(T.bench.filter(b => b.pos === n.pos), p => p.ovr);
      const def = reason === 'expulsion' && n.pos === 'DEF' && roja.sl === 'DEF'; this.doSub(s, o, n, reason === 'half' || reason === 'x' ? 'tactico' : reason); if (def) n.sl = 'DEF';
      if (dib && T.form !== dib) { this.setFormation(s, dib); this.ev('tactic', s, `${this.tn(s)} cambia el dibujo: ahora juega ${dib}.`, { ic: '📋' }); } this.acomoda(s);
    },
    mejorAct(s, l) { const ojo = 1 - this.T[s].err * 1.6, ri = this.T[sd(s)].att; return orden(l.map(a => [a, ojo * cruce(a, ri) + this.R.r() * 0.9]), x => x[1])[0][0]; },
    autoManage() {
      const R = this.R, m = this.mm; ['h', 'a'].forEach(s => {
        const T = this.T[s]; if (!T.auto) return; const d = this.dif(s);
        if (this.period === 1 && T.subs < T.maxSubs && m >= 55 && m <= 89 && R.chance(0.085)) {
          const q = R.wpick([['cansancio', T.xi.some(p => p.sl !== 'ARQ' && p.energy < 52) ? 5 : 0.6], ['tactico', d < 0 ? 5 : d > 0 ? 2.2 : 0.8], ['tiempo', d > 0 && m >= 80 ? 3 : 0], ['rendimiento', T.xi.some(p => p.rt < 5.3) ? 1.2 : 0.2]]), n = this.subsLog.length;
          if (q === 'tiempo') { this.autoSub(s, 'x'); if (this.subsLog.length > n) this.subsLog[n].reason = 'tiempo'; } else this.autoSub(s, q);
        }
        if (this.period >= 2 && T.subs < T.maxSubs && R.chance(0.05)) this.autoSub(s, 'cansancio');
        if ((m === 60 || m === 75) && this.period === 1 && T.lastTac < m && R.chance(0.7)) {
          const pr = T.co.prof, pone = (a, t) => { if (a !== T.att) { T.att = a; this.ev('tactic', s, `${this.tn(s)} ${t}"${C.ATT[a].n}".`, { ic: '📋' }); } }; T.lastTac = m;
          if (d < 0) pone(this.mejorAct(s, pr === 'defensivo' ? ['contra', 'directo', 'superp'] : ['presion', 'directo', 'superp', 'posesion']), 'adelanta sus líneas: ahora juega a ');
          else if (d > 0 && (m >= 75 || pr === 'defensivo') && (pr !== 'ofensivo' || R.chance(0.4))) pone(this.mejorAct(s, ['bajo', 'repliegue', 'zonal', 'contra']), 'se cierra para defender la ventaja: ');
        }
      });
    },
    setFormation(s, f) { const T = this.T[s]; if (!C.FORMS[f]) return; const nx = []; C.slotsOf(f).slice(0, T.xi.length).forEach(sl => { const c = mejor(T.xi.filter(p => !nx.includes(p)), p => p.ovr - 1000 * lejos(p.pos, sl)); if (c) { c.sl = sl; nx.push(c); } }); T.xi = nx; T.form = f; this.recalc(); }
  });
  Object.keys(C.ATT).forEach(k => { C.ATT[k].id = k; });
  /* 1.0.14: la sanción de una mordida se sortea al terminar el partido. En los torneos se comparan sin rarezas (SIN_SANCIONES), porque ese sorteo de más corría todos los siguientes */
  const pre = C.Tourn.prepare; C.Tourn.prepare = (T, ...x) => { const S = pre(T, ...x); if (T.cfg.raras === false) S.raras = false; return S; };
})(globalThis.CLS);

/* Datos listos para mostrar o exportar: últimos partidos, zonas de la tabla con su significado y llaves */
(function (C) {
  'use strict';
  const Tn = C.Tourn;
  /** Últimos resultados de cada club en las fases dadas: { id: ['V','E','D',...] } con el más reciente primero */
  Tn.formMap = function (stages) {
    const F = {}, put = (id, r) => (F[id] = F[id] || []).unshift(r);
    stages.forEach(st => { for (let i = 0; i < Tn.nRounds(st); i++) Tn.roundMatches(st, i).forEach(M => { if (!M || !M.r) return; const d = M.r.hg - M.r.ag; put(M.h, d > 0 ? 'V' : d < 0 ? 'D' : 'E'); put(M.a, d < 0 ? 'V' : d > 0 ? 'D' : 'E'); }); });
    return F;
  };
  const PAL = ['#f5cb25', '#23ebe4', '#6faa54', '#b98cff'], RED = '#e61034', ORA = '#ff8c1a';
  /** Zonas de una tabla: las que eligió el usuario o, si no hay, las que salen del formato y de los vínculos del sistema.
      o = { key, qn, n (cantidad de clubes), th (mejores terceros) } → [{ from, to, color, label }] */
  /** Dónde viven las posiciones resaltadas: en un campeonato libre, en la competición (así los cambios valen para la temporada en juego y las siguientes) */
  Tn.hlCfg = T => { const s = Tn.sysOf(T), c = s && s.comps.find(x => x.id === T.comp), cf = T.cfg || {}; return c && (c.hl || c.hl4 || c.hl3 || !(cf.hl || cf.hl4 || cf.hl3)) ? c : cf; };
  Tn.zones = function (T, st, o) {
    const cf = T.cfg || {}, H = Tn.hlCfg(T), n = o.n, L = (o.key && H.hl4 && H.hl4[o.key]) || H.hl || [], out = [];
    if (L.length) L.forEach(h => out.push({ from: h.from, to: h.to, color: h.color, label: h.label || (h.from === h.to ? `Puesto ${h.from}` : `Puestos ${h.from} a ${h.to}`) }));
    else {
      const s = Tn.sysOf(T), name = id => (s.comps.find(c => c.id === id) || { name: '?' }).name, f = cf.format, tb = o.key || (/^(ap|cl)$/.test(st.tag) ? st.tag : '');
      if (s && T.comp && st.type !== 'groups') {
        // shortcut: si dos vínculos miran tablas distintas, la zona marca los puestos de su tabla sin descontar al que ya bajó por la otra; usar Tn.direct si hace falta exactitud en vivo
        const PM = Tn.posMap(s), rel = cf.relBase === 'avg' ? 'av' : 'an', on = r => f !== 'apcl' || r === tb, seg = (pos, color, label) => Tn.posRuns(pos).forEach(([a, b]) => out.push({ from: a, to: b, color, label }));
        s.links.filter(l => l.type === 'clas' && l.from === T.comp && on(l.refU || 'an')).sort((a, b) => Tn.clasPos(a).length - Tn.clasPos(b).length).forEach((l, i) => seg(Tn.clasPos(l), PAL[i % 4], name(l.to)));
        const LOW = { asc: [PAL[2], 'Ascenso'], redu: [PAL[1], 'Reducido por el ascenso'], prom: [PAL[3], 'Promoción por el ascenso'] }, UP = { desc: [RED, 'Descenso'], redu: [ORA, 'Promoción'], prom: [ORA, 'Promoción'] };
        s.links.forEach(l => { const p = PM.get(l); if (!p) return; if (l.to === T.comp && LOW[l.type] && on(l.refL || 'an')) seg(p.L, LOW[l.type][0], l.dest === 'prom' && l.type === 'redu' ? 'Reducido por la promoción' : LOW[l.type][1]); if (l.from === T.comp && UP[l.type] && on(l.refU || rel)) seg(p.U, UP[l.type][0], UP[l.type][1]); });
        if (out.length && (tb === 'ap' || tb === 'cl') && out.every(z => z.from > 1)) out.unshift({ from: 1, to: 1, color: PAL[0], label: 'Campeón' });
      }
      if (!out.length && o.qn > 0) out.push({ from: 1, to: o.qn, color: PAL[0], label: st.tag === 'ap' || st.tag === 'cl' || o.key === 'an' ? 'Campeón' : f === 'dividida' ? 'Grupo campeonato' : f === 'gruposliguilla' ? 'Liguilla final' : f === 'dosgrupos' && st.tag === 'groups' ? (cf.g2 > 1 ? 'Segunda fase de grupos' : 'Grupo final') : f === 'playoff' ? 'Playoffs' : o.key === 'x' ? 'Clasifica a la fase final' : ({ 2: 'Final', 4: 'Semifinales', 8: 'Cuartos de final', 16: 'Octavos de final', 32: '16avos de final' })[o.qn * (st.type === 'groups' ? st.groups.length : 1) + (st.type === 'groups' ? Tn.advOf(T, st).advThirds : cf.advThirds || 0)] || 'Clasifica a la fase final' });
      if (!out.length && o.key !== 'x' && (st.type === 'league' || st.tag === 'split' || (st.tag === 'groups2' && st.groups.length === 1)) && o.champ !== false) out.push({ from: 1, to: 1, color: PAL[0], label: 'Campeón' });
    }
    if (o.th) out.push({ third: o.th, from: 0, to: 0, color: o.th.color, label: 'Mejores terceros' });
    return out;
  };
  /** Qué juego de posiciones resaltadas usa una tabla: Apertura, Clausura o, en la liga dividida, la fase regular y cada grupo de la fase dividida */
  Tn.tableKey = (T, st, rows) => !st ? null : st.tag === 'ap' || st.tag === 'cl' ? st.tag : T.cfg.format !== 'dividida' ? null : st.tag === 'reg' ? 'reg' : st.tag === 'split' ? (rows && rows[0] && st.groups[1] && st.groups[1].teams.includes(rows[0].id) ? 'split2' : 'split') : null;
  /** Zonas para la leyenda: las que tienen varios tramos de puestos salen una sola vez */
  Tn.legend = Z => Z.filter((z, i) => Z.findIndex(x => x.label === z.label && x.color === z.color) === i);
  /** Zona de la fila i (desde 0) */
  Tn.zoneAt = (Z, i, id) => Z.find(z => z.third ? i === z.third.k && z.third.ids.has(id) : i + 1 >= z.from && i + 1 <= z.to);

  /** Llave completa, con los cruces que faltan como huecos. first = primera ronda que arma un árbol perfecto hasta la final */
  /** Resultado de un cruce: sa / sb = global, la / lb = goles en cada partido, pa / pb = penales */
  Tn.tieScore = (st, t) => {
    const ms = t.legs.map(id => st.M[id]), last = ms[ms.length - 1], any = ms.some(m => m.r), g = (m, x) => m.r ? (m.h === x ? m.r.hg : m.r.ag) : null, sum = x => any ? ms.reduce((s, m) => s + (g(m, x) || 0), 0) : null, pn = last && last.r && last.r.pens;
    return { id: t.id, a: t.a, b: t.b, w: t.w, sa: sum(t.a), sb: sum(t.b), la: ms.map(m => g(m, t.a)), lb: ms.map(m => g(m, t.b)), pa: pn ? pn[last.h === t.a ? 0 : 1] : null, pb: pn ? pn[last.h === t.a ? 1 : 0] : null };
  };
  /** Doble eliminación como dos cuadros: { W, L: [{ name, ties }], F: cruce final }. dead = cruce que no se juega porque uno de los lados pasó libre */
  Tn.deBracket = st => {
    const N = st.nodes, bye = s => s.t === 'bye' || (s.t !== 'team' && (x => s.t === 'w' ? x[0] && x[1] : x[0] || x[1])([bye(N[s.n].a), bye(N[s.n].b)])), val = s => { const v = s.t === 'team' ? s.id : s.t === 'bye' || !N[s.n].done ? null : s.t === 'w' ? N[s.n].w : N[s.n].l; return v === 'BYE' ? null : v; };
    const tie = nd => { const M = nd.mid && st.M[nd.mid], r = M && M.r, pn = r && r.pens; return { id: nd.id, a: M ? M.h : val(nd.a), b: M ? M.a : val(nd.b), w: nd.done && nd.w !== 'BYE' ? nd.w : null, sa: r ? r.hg : null, sb: r ? r.ag : null, la: [], lb: [], pa: pn ? pn[0] : null, pb: pn ? pn[1] : null, dead: bye(nd.a) || bye(nd.b) }; };
    const br = (k, n, last) => Tn.brKeys(n, last).map(([rd, name]) => ({ name, ties: N.filter(x => x.br === k && x.rd === rd).map(tie) })); return { W: br('W', st.k, 'Final de ganadores'), L: br('L', st.lbRounds, 'Final de perdedores'), F: tie(N[st.final]) };
  };
  Tn.bracket = function (st) {
    const rounds = st.rounds.map(r => ({ name: r.name, pre: r.pre, ties: r.ties.map(t => Tn.tieScore(st, t)) }));
    const last = rounds[rounds.length - 1]; let c = last.pre ? (1 << Math.floor(Math.log2(st.teams.length))) / 2 : last.ties.length / 2;
    while (c >= 1 && !st.done && Number.isInteger(c)) { rounds.push({ name: Tn.koName(c), ties: Array.from({ length: c }, () => ({ id: null, a: null, b: null, w: null, sa: null, sb: null, la: [], lb: [], pa: null, pb: null })) }); c /= 2; }
    /* el ganador de cada cruce pasa al hueco de la ronda siguiente apenas se define, sin esperar a los demás */
    for (let i = 1; i < rounds.length; i++) { const p = rounds[i - 1], plan = p.pre && !rounds[i].ties[0].id && Tn.prePlan(st), at = x => typeof x === 'string' ? x : (p.ties[x.w] || {}).w || null; rounds[i].ties.forEach((t, k) => { if (t.id) return; const [a, b] = plan ? plan[k] : [{ w: 2 * k }, { w: 2 * k + 1 }]; t.a = at(a); t.b = at(b); }); }
    const N = rounds.length; let first = N - 1; while (first > 0 && rounds[first - 1].ties.length === 2 * rounds[first].ties.length) first--;
    return { rounds, first };
  };
})(globalThis.CLS);

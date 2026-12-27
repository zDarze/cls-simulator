/* Registro de partidos: últimos enfrentamientos, forma reciente y rachas anímicas */
(function (C) {
  'use strict';
  const esc = C.esc, MAXF = 10, MAXV = 5;
  /* C.db.matchLog = { form: { club: [[V/E/D, rival, gf, gc, torneo, temporada, clásico, idTorneo], ...] }, vs: { 'a|b': [[local, gl, gv, penales, torneo, temporada, idTorneo], ...] } }  (lo más nuevo primero) */
  const put = (o, k, v, max) => { const L = o[k] = o[k] || []; L.unshift(v); if (L.length > max) L.length = max; };
  const add = (L, h, a, hg, ag, pens, tn, season, cl, tid) => {
    const r = (x, y) => x > y ? 'V' : x < y ? 'D' : 'E';
    put(L.form, h, [r(hg, ag), a, hg, ag, tn, season, cl ? 1 : 0, tid], MAXF); put(L.form, a, [r(ag, hg), h, ag, hg, tn, season, cl ? 1 : 0, tid], MAXF);
    put(L.vs, C.h2hKey(h, a), [h, hg, ag, pens || 0, tn, season, tid], MAXV);
  };
  /** Registro; la primera vez se arma con los torneos que ya estaban guardados */
  C.mlog = () => {
    if (C.db.matchLog) return C.db.matchLog; const L = C.db.matchLog = { form: {}, vs: {} };
    C.db.tourns.slice().sort((a, b) => (a.created || 0) - (b.created || 0)).forEach(T => (T.hlog || []).forEach(x => add(L, x[0], x[1], x[2], x[3], 0, T.name, T.season, C.rivalry(x[0], x[1]), T.id)));
    return L;
  };
  C.logMatch = (sm, tn, season, tid) => add(C.mlog(), sm.hid, sm.aid, sm.hg, sm.ag, sm.pens, tn, season, C.rivalry(sm.hid, sm.aid), tid || 0);
  /** Borra del registro los partidos de un torneo */
  C.unlogTourn = tid => { const L = C.mlog(); for (const k in L.form) L.form[k] = L.form[k].filter(x => x[7] !== tid); for (const k in L.vs) L.vs[k] = L.vs[k].filter(x => x[6] !== tid); };
  /** Amistosos con su resumen, lo más nuevo primero: C.db.friendLog = [{ h, a, r, c: 'Amistoso' | 'Gira', y, t }]
      shortcut: se guardan los últimos 400, para que la partida no crezca sin fin; subirlo si hace falta ver más atrás */
  C.logFriendly = (sm, c) => { const L = C.db.friendLog = C.db.friendLog || []; L.unshift({ h: sm.hid, a: sm.aid, r: C.Tourn.compact(sm), c, y: String(new Date().getFullYear()), t: Date.now() }); if (L.length > 400) L.length = 400; };
  /** Borra de los historiales los partidos entre clubes que cumplan hit(a, b). El partido sigue en su torneo (la tabla lo necesita), marcado con nh para no mostrarlo más */
  C.wipeHistory = hit => {
    const db = C.db, L = C.mlog(), par = k => { const i = k.indexOf('|'); return hit(k.slice(0, i), k.slice(i + 1)); };
    [db.h2h, L.vs].forEach(o => Object.keys(o).forEach(k => { if (par(k)) delete o[k]; })); for (const k in L.form) L.form[k] = L.form[k].filter(x => !hit(k, x[1]));
    db.friendLog = (db.friendLog || []).filter(x => !hit(x.h, x.a));
    db.tourns.forEach(T => { T.hlog = (T.hlog || []).filter(x => !hit(x[0], x[1])); T.stages.forEach(st => Object.values(st.M).forEach(m => { if (m.r && m.h && m.a && hit(m.h, m.a)) m.nh = 1; })); });
  };
  /** Todos los partidos registrados entre dos clubes, lo más nuevo primero: [{ h, a, r, comp, se, of, T, st, M }] (of = oficial) */
  C.matchesOf = (a, b) => {
    const k = C.h2hKey(a, b), is = (x, y) => x && y && C.h2hKey(x, y) === k, out = [];
    C.db.tourns.forEach(T => { if (!T.teams.includes(a) || !T.teams.includes(b)) return; T.stages.forEach((st, i) => Object.values(st.M).forEach((M, j) => { if (M.r && !M.nh && is(M.h, M.a)) out.push({ h: M.h, a: M.a, r: M.r, comp: T.name, se: String(T.season), of: T.official !== false, T, st, M, t: T.created || 0, o: i * 1e4 + j }); })); });
    const F = (C.db.friendLog || []).filter(x => is(x.h, x.a)); F.forEach(x => out.push({ h: x.h, a: x.a, r: x.r, comp: x.c, se: x.y, of: false, t: x.t, o: 0 }));
    /* del registro corto salen los que ya no están en otro lado: torneos borrados y amistosos de versiones anteriores, solo con el resultado */
    const ids = new Set(C.db.tourns.map(T => T.id)); let skip = F.length;
    (C.mlog().vs[k] || []).forEach((x, i) => { if (x[6] ? ids.has(x[6]) : skip-- > 0) return; const [h, hg, ag, pens, comp, se] = x, r = { hg, ag, z: 1 }; if (pens) r.pens = pens; out.push({ h, a: h === a ? b : a, r, comp, se: String(se), of: !!x[6], t: 0, o: -i }); });
    return out.sort((x, y) => y.t - x.t || y.o - x.o);
  };

  /* ---------- Visualizar historial: dos clubes y todos sus partidos ---------- */
  const A = C.A, I = C.I, HV = { h: null, a: null, k: '', c: '', s: '', w: '', from: null }; let shownM = [];
  A['hv-open'] = el => { const id = el.dataset.id; HV.from = id || null; if (id) { HV.h = id; if (HV.a === id) HV.a = null; } HV.k = HV.c = HV.s = HV.w = ''; document.getElementById('modals').innerHTML = ''; C.go('hist'); };
  A['hv-pick'] = el => C.pickClubs({ title: 'Elegir club', exclude: [HV[el.dataset.s === 'h' ? 'a' : 'h']].filter(Boolean), onDone: ids => { HV[el.dataset.s] = ids[0]; HV.k = HV.c = HV.s = HV.w = ''; C.go('hist'); } });
  A['hv-swap'] = () => { [HV.h, HV.a] = [HV.a, HV.h]; HV.w = HV.w === 'h' ? 'a' : HV.w === 'a' ? 'h' : HV.w; C.go('hist'); };
  A['hv-m'] = el => { const x = shownM[+el.dataset.i]; if (x) C.matchCard(x.h, x.a, x.r, x.T ? C.matchCtx(x.T, x.st, x.M, x.r) : { comp: `${x.comp} ${x.se}` }); };
  I.hv = el => { HV[el.dataset.k] = el.value; C.go('hist'); };
  C.S.hist = () => {
    ['h', 'a'].forEach(s => { if (HV[s] && !C.club(HV[s])) HV[s] = null; }); const ok = HV.h && HV.a, all = ok ? C.matchesOf(HV.h, HV.a) : [], win = x => { const d = x.r.hg - x.r.ag || (x.r.pens ? x.r.pens[0] - x.r.pens[1] : 0); return d ? (d > 0 ? x.h : x.a) === HV.h ? 'h' : 'a' : 'e'; };
    const L = shownM = all.filter(x => (!HV.k || (HV.k === 'o') === x.of) && (!HV.c || x.comp === HV.c) && (!HV.s || x.se === HV.s) && (!HV.w || win(x) === HV.w)), n = w => L.filter(x => win(x) === w).length, uniq = f => [...new Set(all.map(f))];
    const sel = (k, l, O) => `<label class="row" style="margin:0">${l} <select data-c="hv" data-k="${k}">${O.map(([v, t]) => `<option value="${esc(v)}" ${v === HV[k] ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`, goals = id => L.reduce((t, x) => t + (x.h === id ? x.r.hg : x.r.ag), 0);
    return `<div class="top"><button ${HV.from ? `data-a="cl-edit" data-id="${HV.from}">← Club` : 'data-a="go" data-s="clubs">← Clubes'}</button><h2>🔎 Visualizar historial</h2><span class="sp"></span></div>
    <div class="grid" style="grid-template-columns:1fr auto 1fr;align-items:center">${C.clubCard(HV.h, 'h', 'hv-pick')}<div class="c"><div style="font-size:34px;font-weight:900">VS</div><button class="sm" data-a="hv-swap" title="Intercambiar">⇄</button></div>${C.clubCard(HV.a, 'a', 'hv-pick')}</div>
    ${!ok ? '<p class="mut c" style="margin-top:12px">Elige dos clubes para ver todos los partidos que el simulador tiene registrados entre ellos.</p>' : !all.length ? '<p class="mut c" style="margin-top:12px">Todavía no hay partidos registrados entre estos dos clubes.</p>' : `
    <div class="card" style="margin-top:12px"><div class="row" style="gap:12px;flex-wrap:wrap">${sel('k', 'Tipo', [['', 'Todos'], ['o', 'Oficiales'], ['f', 'Amistosos']])}${sel('c', 'Competición', [['', 'Todas']].concat(uniq(x => x.comp).map(v => [v, v])))}${sel('s', 'Temporada', [['', 'Todas']].concat(uniq(x => x.se).map(v => [v, v])))}${sel('w', 'Resultado', [['', 'Todos'], ['h', 'Ganó ' + C.clubName(HV.h)], ['e', 'Empate'], ['a', 'Ganó ' + C.clubName(HV.a)]])}</div>
    <div class="meta" style="justify-content:flex-start;margin-top:8px"><span class="pill">${L.length} ${L.length === 1 ? 'partido' : 'partidos'}</span><span class="pill">${esc(C.clubName(HV.h))}: ${n('h')} ${n('h') === 1 ? 'victoria' : 'victorias'}</span><span class="pill">${n('e')} ${n('e') === 1 ? 'empate' : 'empates'}</span><span class="pill">${esc(C.clubName(HV.a))}: ${n('a')} ${n('a') === 1 ? 'victoria' : 'victorias'}</span><span class="pill">Goles ${goals(HV.h)} - ${goals(HV.a)}</span></div>
    ${L.map((x, i) => `<div class="it hv-m" data-a="hv-m" data-i="${i}" role="button" tabindex="0" title="Ver el resumen del partido"><span class="hv-t r"><b>${esc(C.clubName(x.h))}</b> ${C.crest(C.club(x.h), 24)}</span><span class="pill b">${x.r.hg} - ${x.r.ag}${x.r.pens ? ` (${x.r.pens[0]}-${x.r.pens[1]})` : ''}</span><span class="hv-t">${C.crest(C.club(x.a), 24)} <b>${esc(C.clubName(x.a))}</b></span><span class="hv-c sm-t">${esc(x.comp)} · ${esc(x.se)}</span></div>`).join('') || '<p class="mut">Ningún partido cumple esos filtros.</p>'}</div>`}`;
  };

  /** Racha anímica: desde 4 victorias (o derrotas) seguidas, ±2 a 3 puntos de probabilidad de ganar.
      Un clásico ganado o perdido la activa enseguida y, si ya había racha, suma 1 punto más. */
  /* ---------- Previa del partido ---------- */
  const box = (r, t) => `<span class="ved ved-${r}" title="${esc(t)}">${r}</span>`;
  const formHTML = c => {
    const F = (C.mlog().form[c.id] || []).slice(0, 5), s = C.streak(c.id);
    return `<div class="pv-side"><b>${C.crest(c, 22)} ${esc(c.name)}</b><div class="pv-boxes">${F.map(x => box(x[0], `${x[2]}-${x[3]} vs ${C.clubName(x[1])} · ${x[4]} ${x[5]}`)).join('') || '<span class="mut sm-t">Sin partidos registrados</span>'}</div>
      ${s.pct ? `<span class="pill" style="color:${s.pct > 0 ? 'var(--ok)' : 'var(--bad)'}">${s.pct > 0 ? '🔥 Envión anímico' : '🥶 Mala racha'}: ${s.n} ${s.r === 'V' ? (s.n > 1 ? 'victorias' : 'victoria') : (s.n > 1 ? 'derrotas' : 'derrota')}${s.cl ? ' (con clásico)' : ''} · ${s.pct > 0 ? '+' : '−'}${String(Math.abs(s.pct)).replace('.', ',')}%</span>` : ''}</div>`;
  };
  /** Una línea con lo que decidió el técnico y por qué. El motor manda los motivos (dt.rs) */
  C.dtPor = (S, s) => {
    const q = S[s], p = q.por; if (!p) return ''; const c = q.club || C.club(q.clubId), r = S[s === 'h' ? 'a' : 'h'], R = r.club || C.club(r.clubId), y = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l.at(-1) : l[0], n = k => C.ATT[k].n.toLowerCase();
    const f = p.f === 'base' ? `mantiene su ${q.form}` : p.f === 'alt' ? `pasa a su alternativa, el ${q.form}` : `arma un ${q.form} con lo que tiene`, por = p.gana ? `porque le conviene contra ${n(p.gana)}, algo habitual en ${R.name}` : p.serie < 0 ? 'porque tiene que dar vuelta la serie' : p.serie > 0 ? 'para cuidar la ventaja de la serie' : p.an > 0.3 && p.dif > 0.35 ? 'porque se siente superior' : p.an > 0.2 && p.casa > 0 ? 'para aprovechar la localía' : p.dif < -0.35 ? 'para aguantar a un rival más fuerte' : p.an > 0.1 && p.casa < 0 ? 'para cuidarse de visitante' : 'lo que mejor saben hacer sus jugadores';
    return `👔 <b>${esc((c.coach || {}).name || 'El DT')}</b> ${esc(`${f} y elige ${n(q.att)}, ${por}.${p.rot.length ? ` Les da descanso a ${y(p.rot.slice(0, 3))}.`.replace('Les', p.rot.length > 1 ? 'Les' : 'Le') : ''}${p.baj ? ` Tiene ${p.baj} ${p.baj > 1 ? 'bajas' : 'baja'}.` : ''}`)}`;
  };
  C.previaHTML = (H, A, S) => {
    const V = C.mlog().vs[C.h2hKey(H.id, A.id)] || [];
    const D = S ? ['h', 'a'].map(s => C.dtPor(S, s)) : [];
    return `<div class="previa"><div class="pv-form">${formHTML(H)}${formHTML(A)}</div>${D.some(Boolean) ? `<div class="pv-dt">${D.map(x => `<p>${x}</p>`).join('')}</div>` : ''}<div class="mh">Últimos enfrentamientos</div>
      ${V.map(v => { const home = v[0] === H.id, l = home ? H : A, r = home ? A : H, w = v[1] > v[2] ? l : v[1] < v[2] ? r : null; const res = !w ? 'E' : w === H ? 'V' : 'D'; return `<div class="pv-row">${box(res, 'Resultado para ' + H.name)}<span class="pv-m">${esc(l.name)} <b>${v[1]} - ${v[2]}</b> ${esc(r.name)}${v[3] ? ` <span class="mut">(${v[3][0]}-${v[3][1]} pen.)</span>` : ''}</span><span class="mut sm-t">${esc(v[4])} · ${esc(v[5])}</span></div>`; }).join('') || '<div class="mut sm-t">Todavía no se enfrentaron.</div>'}</div>`;
  };
})(globalThis.CLS);

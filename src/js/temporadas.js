/* Temporadas del campeonato libre: simular la temporada completa, gestión automática, historial de jugadores, tabla histórica y archivo */
(function (C) {
  'use strict';
  const A = C.A, I = C.I, esc = C.esc, $ = C.$, Tn = C.Tourn, cn = C.clubName;
  const crest = (id, s) => C.crest(C.club(id), s || 22), SYS = () => C.arg.sys, plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;

  /* ================= Avance de un torneo ================= */
  /** Cuánto lleva jugado un torneo, de 0 a 1. En las copas cuenta rondas porque los partidos que faltan todavía no existen */
  C.enMotor(Tn, 'progress');

  /* ================= Simular la temporada ================= */
  /** Generador que juega la temporada partido a partido. Respeta el calendario; lo que no esté en él se juega en orden lógico: todas las competiciones avanzan a la par y las que dependen de otras arrancan cuando tienen clasificados.
      Devuelve null si llegó al final, o { need, comp, T } si hace falta una decisión del usuario */
  Tn.seasonRun = function* (s) { for (const e = {}; ;) { const r = C.E('seasonStep', s, e); if (!r || r.need) return r; yield r.T; } };
  const compRows = s => s.comps.map(c => { const T = Tn.sysTourn(s, c.id), p = T ? Tn.progress(T) : 0; let who = ''; if (T && T.done) who = `${C.trophyIcon(Tn.trophyOf(T), 18)} ${C.champInline(T, 20)}`; else if (T) { const st = T.stages[T.si]; who = st.type === 'league' || st.type === 'swiss' ? (() => { const r = Tn.table(st)[0]; return r && r.pj ? `<span class="mut">Puntero</span> ${crest(r.id, 20)} <span class="nowrap">${esc(cn(r.id))}</span>` : ''; })() : `<span class="mut">${esc(st.type === 'ko' ? st.rounds[st.rounds.length - 1].name : st.name)}</span>`; } else who = '<span class="mut">Espera clasificados</span>';
    return `<div class="ssn-r ${T && T.done ? 'ok' : ''}"><b class="nowrap">${esc(c.name)}</b><div class="ssn-b"><i style="transform:scaleX(${p.toFixed(3)})"></i></div><div class="ssn-w">${who}</div></div>`; }).join('');
  A['lv-season'] = async () => {
    const s = SYS(); if (!Tn.sysStarted(s)) { A['lv-start'](); if (!Tn.sysStarted(s)) return; } if (Tn.sysReady(s) && !Tn.promoPending(s).length && (s.promo || !s.links.some(l => l.type === 'prom' || l.type === 'redu'))) { C.toast('Esta temporada ya se jugó completa'); return; }
    let stop = false; const ov = C.modal(`<h3>⏩ Simulando ${esc(Tn.sysLab(s).toLowerCase())}</h3><div id="ssn"></div><div class="row" style="margin-top:14px"><span class="mut sm-t" id="ssn-n"></span><span class="sp"></span><button data-a="ssn-stop">Detener</button></div>`); ov._lock = true;
    C.local(ov).A['ssn-stop'] = () => { stop = true; }; const draw = n => { const b = $('#ssn', ov), k = $('#ssn-n', ov); if (b) b.innerHTML = compRows(s); if (k) k.textContent = plural(n, 'partido jugado', 'partidos jugados'); }; draw(0);
    const run = Tn.seasonRun(s); let n = 0, r = null; C.hold = { coins: 0 }; await new Promise(x => setTimeout(x, 60));
    try { for (;;) { const t0 = performance.now(); while (performance.now() - t0 < 45 && !stop) { r = run.next(); if (r.done) break; n++; } draw(n); if (stop || (r && r.done)) break; await new Promise(x => setTimeout(x, 0)); } }
    finally { const h = C.hold; C.hold = null; if (h.coins) C.addCoins(h.coins); C.save(); C.close(ov); }
    const v = r && r.done ? r.value : null; C.go('lview', { sys: s });
    if (v && v.need === 'pick') { C.toast(`“${v.comp.name}” necesita una decisión tuya antes de seguir`, 4000); const p = s.pend[v.comp.id]; A[p.pre ? 'lv-pre' : 'lv-qual']({ dataset: { id: v.comp.id, go: '1' } }); return; } if (v && v.need === 'club') return; if (v && v.need === 'po') { C.toast(`${v.T.name}: armá los cruces del playoff para seguir`, 4000); C.go('tview', { T: v.T }); return; } if (v && v.need === 'prom') { Tn.promEdit(s, () => { C.go('lview', { sys: s }); if (s.manualProm !== false) A['lv-season'](); }); return; } if (stop) { C.toast(`Simulación detenida después de ${plural(n, 'partido', 'partidos')}`); return; }
    seasonCard(s, n);
  };
  const seasonCard = (s, n) => {
    const rows = s.comps.map(c => [c, Tn.sysTourn(s, c.id)]).filter(x => x[1] && x[1].done), champs = rows.map(([c, T]) => `<div class="ssn-c">${C.trophyIcon(Tn.trophyOf(T), 34)}${Tn.multiChamp(T) ? `<div class="ssn-h">${C.champInline(T, 34)}</div>` : `${crest(T.champion, 52)}<b>${esc(cn(T.champion))}</b>`}<span class="mut sm-t">${esc(c.name)}</span>${T.runner ? `<span class="sm-t">🥈 ${esc(cn(T.runner))}</span>` : ''}</div>`).join('');
    const top = Tn.rank(Tn.mergeStats(rows.map(([c, T]) => ({ name: c.name, stats: T.stats }))), 'goles')[0];
    C.modal(`<h3>🏁 ${esc(Tn.sysLab(s))} completa${C.xBtn}</h3><p class="mut sm-t" style="margin:0 0 12px">${plural(n, 'partido simulado', 'partidos simulados')}${top ? ` · Goleador: <b style="color:var(--tx)">${C.plBtn(top.n, top.pid, top.c)}</b> (${esc(cn(top.c))}), ${top.v} goles` : ''}</p><div class="ssn-cs">${champs}</div><div class="row" style="margin-top:14px"><button data-a="lv-gala" data-id="${s.id}">🎖️ Ver la gala</button><span class="sp"></span><button class="pri" data-a="close">Ir al cierre de temporada</button></div>`, 'w');
  };

  /* ================= Gestión automática del fin de temporada ================= */
  /** Resuelve todo lo pendiente: ofertas, retiros, canteras, marcas y libres. Devuelve lo que hizo */
  C.enMotor(Tn, 'autoSeason');
  A['lv-auto'] = () => {
    const s = SYS(), r = Tn.autoSeason(s); C.save(); C.go('lview', C.arg); const L = [['mkt', '💱', 'pase concretado', 'pases concretados'], ['ret', '👴', 'veterano retirado', 'veteranos retirados'], ['spon', '🏷️', 'contrato con marcas', 'contratos con marcas'], ['inv', '🧒', 'club invirtió en su cantera', 'clubes invirtieron en su cantera'], ['sc', '🔭', 'ojeador contratado', 'ojeadores contratados'], ['up', '⬆️', 'juvenil al primer equipo', 'juveniles al primer equipo'], ['free', '🆓', 'libre con club nuevo', 'libres con club nuevo']].filter(x => r[x[0]] != null);
    C.modal(`<h3>🤖 El simulador se ocupó de todo${C.xBtn}</h3>${L.length ? `<div class="auto-l">${L.map(x => `<div><span>${x[1]}</span><b>${r[x[0]]}</b><span>${r[x[0]] === 1 ? x[2] : x[3]}</span></div>`).join('')}</div><p class="mut sm-t">El detalle está en Noticias. Los contratos que venzan al cerrar esta temporada también quedan a su cargo.</p>` : '<p>No había nada pendiente. Los contratos que venzan al cerrar esta temporada quedan a su cargo.</p>'}<div class="row" style="margin-top:12px"><span class="sp"></span><button class="pri" data-a="close">Listo</button></div>`);
  };
  /** Panel de fin de temporada dentro del sistema */
  C.endPanel = s => {
    const mk = s.mkt && s.mkt.season === s.season ? s.mkt : null, step = (act, ic, t, sub, ok, extra) => `<button class="end-s ${ok ? 'ok' : ''}" data-a="${act}" ${extra || ''}><span class="i">${ic}</span><span class="t"><b>${t}</b><small>${sub}</small></span>${ok ? '<span class="k">✔</span>' : ''}</button>`, auto = s.autoNow === s.season, steps = [step('lv-gala', '🎖️', 'Gala de la temporada', 'Los premios a los mejores', false)];
    if (s.market) { const n = mk && !mk.done ? mk.offers.filter(o => o.st === 'p').length : 0; steps.push(step('lv-mkt', '💱', 'Mercado de pases', mk && mk.done ? 'Ofertas resueltas' : mk ? plural(n, 'oferta sin responder', 'ofertas sin responder') : 'Hay ofertas para revisar', mk && mk.done)); } else steps.push(step('lv-mkt', '💱', 'Mercado de pases', 'Fichajes a mano', false));
    if (s.retire) { const ok = s.retDone === s.season, n = ok ? 0 : Tn.retireList(s).length; steps.push(step('lv-ret', '👴', 'Retiros', ok ? 'Resueltos' : plural(n, 'veterano quiere dejar', 'veteranos quieren dejar'), ok || !n)); }
    if (s.eco) {
      const w = s.sp && s.sp.season === s.season ? s.sp.offers.filter(o => !o.st).length : null; steps.push(step('lv-eco', '🧒', 'Canteras', s.autoAcad ? 'Gestión automática' : auto ? 'Resueltas' : 'Invertir, ojear y subir juveniles', s.autoAcad || auto, 'data-t="ca"'));
      steps.push(step('lv-eco', '🏷️', 'Marcas', s.autoSpon ? 'Gestión automática' : w === 0 ? 'Contratos resueltos' : w == null ? 'Hay contratos para revisar' : plural(w, 'contrato sin responder', 'contratos sin responder'), s.autoSpon || w === 0, 'data-t="sp"')); steps.push(step('lv-eco', '🆓', 'Jugadores libres', s.autoFree ? 'Firman solos' : (s.free || []).length ? plural(s.free.length, 'jugador sin club', 'jugadores sin club') : 'Todos tienen club', s.autoFree || !(s.free || []).length, 'data-t="free"')); steps.push(step('lv-eco', '💼', 'Economía', 'Finanzas y fichajes manuales', false, 'data-t="fin"'));
    }
    return `<section class="card end"><div class="row"><h3 style="margin:0">🏁 Fin de temporada</h3><span class="mut sm-t">Revisá lo que quieras y después cerrá la temporada.</span></div><div class="end-g">${steps.join('')}</div><button class="end-auto" data-a="lv-auto" ${auto ? 'disabled' : ''}>🤖 ${auto ? 'El simulador ya se ocupó de esta temporada' : 'Dejar la gestión al simulador por esta temporada'}</button></section>`;
  };
  C.evolCard = s => { const e = s.evol; if (!e || !(e.up.length || e.down.length)) return ''; const row = (x, up) => `<div class="ev-r">${crest(x.id, 20)}<span class="nowrap">${C.flagH(x.nat)} ${C.plBtn(x.n, x.pid, x.id)}</span><span class="mut sm-t">${x.pos}</span><b style="color:var(--${up ? 'ok' : 'bad'})">${x.o} → ${x.v}</b></div>`; return `<div class="card" style="margin-top:12px"><b>📈 Quiénes cambiaron tras la última temporada</b><div class="grid g2" style="margin-top:8px"><div><div class="mut sm-t">Los que más subieron</div>${e.up.map(x => row(x, true)).join('')}</div><div><div class="mut sm-t">Los que más bajaron</div>${e.down.map(x => row(x, false)).join('')}</div></div></div>`; };

  /* ================= Historial de jugadores ================= */
  const SUMS = ['g', 'a', 'mvp', 'def', 'cs', 'pj', 'rt', 'rn', 'pa'], cache = new WeakMap();
  /** Todo lo que jugó cada futbolista en el sistema, temporada por temporada. Sale de los torneos guardados, así que incluye a retirados y reemplazados */
  const careerOf = s => {
    const Ts = C.db.tourns.filter(T => T.sys === s.id && T.played), key = Ts.length + '|' + Ts.reduce((t, T) => t + T.played, 0), c = cache.get(s); if (c && c.key === key) return c.P; const P = new Map();
    Ts.forEach(T => Object.entries(T.stats).forEach(([pid, x]) => { let p = P.get(pid); if (!p) P.set(pid, p = { by: {} }); p.n = x.n; p.nat = x.nat || p.nat; p.pos = x.pos; p.c = x.c; const b = p.by[x.c] = p.by[x.c] || Object.assign({ tm: new Set() }, Object.fromEntries(SUMS.map(k => [k, 0]))); SUMS.forEach(k => { b[k] += x[k] || 0; }); b.tm.add(T.season); }));
    cache.set(s, { key, P }); return P;
  };
  /** Estadísticas históricas con la misma forma que las de un torneo. club (opcional) = solo lo hecho en ese club */
  Tn.allTimeStats = (s, club) => { const out = {}; careerOf(s).forEach((p, pid) => { const L = club ? (p.by[club] ? [[club, p.by[club]]] : []) : Object.entries(p.by); if (!L.length) return; const t = { n: p.n, nat: p.nat, pos: p.pos, c: club || p.c, clubs: L.map(x => x[0]) }; SUMS.forEach(k => { t[k] = L.reduce((a, x) => a + x[1][k], 0); }); t.tm = new Set(L.flatMap(x => [...x[1].tm])).size; out[pid] = t; }); return out; };
  Tn.allTimeClubs = s => { const S = new Set(); careerOf(s).forEach(p => Object.keys(p.by).forEach(id => S.add(id))); return [...S]; };

  /* ================= Tabla histórica de puntos ================= */
  /** Suma de todas las temporadas de un campeonato: 3 puntos por victoria, con las quitas de puntos aplicadas */
  C.enMotor(Tn, 'allTimeTable');
  /** La tabla histórica con los puntos corregidos a mano. c.adj() = { club: puntos que se suman o restan a los del simulador }, así las temporadas siguientes se siguen sumando */
  const histRows = c => { const m = c.adj(); return Tn.allTimeTable(c.Ts).map(r => Object.assign(r, { sim: r.pts, pts: r.pts + (+m[r.id] || 0) })).sort((a, b) => b.pts - a.pts || (b.gf - b.gc) - (a.gf - a.gc) || b.gf - a.gf); };
  /** comps = [{ id, name, Ts, tro, adj, setAdj }] */
  const pointsModal = (title, comps, cur) => {
    comps = comps.filter(c => c.Ts.some(T => T.played)); if (!comps.length) { C.toast('Todavía no se jugó ningún partido'); return; } let sel = comps.some(c => c.id === cur) ? cur : comps[0].id, sort = 'pts', edit = false; const ov = C.modal('', 'xl'); const { A, I } = C.local(ov);
    const COLS = [['pts', 'PTS', r => r.pts], ['tm', 'Temp.', r => r.tm], ['ti', 'Títulos', r => r.ti], ['pj', 'PJ', r => r.pj], ['pg', 'PG', r => r.pg], ['pe', 'PE', r => r.pe], ['pp', 'PP', r => r.pp], ['gf', 'GF', r => r.gf], ['gc', 'GC', r => r.gc], ['dif', 'DIF', r => r.gf - r.gc], ['avg', 'Pts/PJ', r => r.pj ? r.pts / r.pj : 0]];
    const d = () => { const c = comps.find(x => x.id === sel), f = COLS.find(x => x[0] === sort)[2], rows = histRows(c).sort((a, b) => f(b) - f(a) || b.pts - a.pts), any = rows.some(r => r.pts !== r.sim);
      $('.md', ov).innerHTML = `<h3>⏳ Tabla histórica · ${esc(title)} <button class="sm ${edit ? 'pri' : ''}" data-a="pt-edit" aria-pressed="${edit}">${edit ? '✔ Listo' : '✏️ Editar puntos'}</button> ${edit && any ? '<button class="sm" data-a="pt-reset">↺ Volver a los del simulador</button> ' : ''}<button class="sm" data-a="pt-img" title="Exportar la tabla histórica como imagen">🖼️ Exportar imagen</button>${C.xBtn}</h3>${comps.length > 1 ? `<div class="seg" role="tablist">${comps.map(x => `<button role="tab" aria-selected="${x.id === sel}" class="${x.id === sel ? 'on' : ''}" data-a="pt-c" data-id="${x.id}">${esc(x.name)}</button>`).join('')}</div>` : ''}<p class="mut sm-t" style="margin:4px 0 8px">${plural(c.Ts.filter(T => T.played).length, 'temporada', 'temporadas')} de ${esc(c.name)}. ${edit ? 'Escribí los puntos que tiene cada club. Lo que sumen en las próximas temporadas se agrega a ese número.' : `Suma todos los partidos, 3 puntos por victoria. Tocá una columna para ordenar.${any ? ' Los puntos con * fueron editados a mano.' : ''}`}</p>
        <div class="statscroll" style="max-height:62vh"><table class="tbl pt-h"><tr><th>#</th><th class="l">Club</th>${COLS.map(x => `<th class="${sort === x[0] ? 'on' : ''}" data-a="pt-s" data-k="${x[0]}" role="button" tabindex="0">${x[1]}</th>`).join('')}</tr>${rows.map((r, i) => `<tr><td>${i + 1}</td><td class="l nowrap">${crest(r.id, 22)} ${esc(cn(r.id))}</td>${COLS.map(x => `<td>${x[0] === 'pts' ? edit ? `<input type="number" step="1" value="${r.pts}" data-c="pt-v" data-id="${r.id}" data-sim="${r.sim}" aria-label="Puntos históricos de ${esc(cn(r.id))}" style="width:84px;text-align:center">` : `<b${r.pts !== r.sim ? ` title="Editado a mano. En el simulador hizo ${r.sim}"` : ''}>${r.pts}${r.pts !== r.sim ? '*' : ''}</b>` : x[0] === 'ti' ? (r.ti ? `${C.trophyIcon(c.tro, 16)} ${r.ti}` : '—') : x[0] === 'avg' ? x[2](r).toFixed(2).replace('.', ',') : x[0] === 'dif' ? (x[2](r) > 0 ? '+' : '') + x[2](r) : x[2](r)}</td>`).join('')}</tr>`).join('')}</table></div>`; }; d();
    A['pt-c'] = e => { sel = e.dataset.id; d(); }; A['pt-s'] = e => { sort = e.dataset.k; d(); };
    const now = () => comps.find(x => x.id === sel); A['pt-edit'] = () => { edit = !edit; d(); }; A['pt-reset'] = () => { now().setAdj({}); C.save(); d(); };
    I['pt-v'] = e => { const m = Object.assign({}, now().adj()), sim = +e.dataset.sim, v = e.value.trim() === '' ? sim : C.clamp(Math.round(+e.value) || 0, -99999, 99999); e.value = v; if (v === sim) delete m[e.dataset.id]; else m[e.dataset.id] = v - sim; now().setAdj(m); C.save(); };
    A['pt-img'] = () => C.exportHist(title, comps.map(c => ({ id: c.id, name: c.name, rows: histRows(c) })), sel);
  };
  const sysComps = s => s.comps.map(c => ({ adj: () => c.histPts || {}, setAdj: m => { c.histPts = m; }, id: c.id, name: c.name, Ts: C.db.tourns.filter(T => T.sys === s.id && T.comp === c.id), tro: { img: c.trophyImg, emoji: c.trophy } }));
  A['lv-points'] = el => pointsModal(SYS().name, sysComps(SYS()), el && el.dataset.id);
  A['tv-points'] = () => { const T = C.arg.T, s = Tn.sysOf(T); if (s && T.comp) pointsModal(s.name, sysComps(s), T.comp); else pointsModal(T.name, [{ adj: () => (C.db.histPts || {})[T.key] || {}, setAdj: m => { C.db.histPts = Object.assign({}, C.db.histPts, { [T.key]: m }); }, id: T.key, name: T.name, Ts: C.db.tourns.filter(x => !x.sys && x.key === T.key), tro: Tn.trophyOf(T) }], T.key); };

  /* ================= Archivo de temporadas viejas ================= */
  /** Los partidos de hace más de 3 temporadas guardan solo el resultado: así un sistema de décadas sigue liviano. Tablas, goleadores e historiales no se tocan */
  C.enMotor(Tn, 'archive');

  /* ================= Fase previa a mano ================= */
  A['lv-pre'] = el => {
    const s = SYS(), c = s.comps.find(x => x.id === el.dataset.id), p = s.pend[c.id]; if (!p) return; const teams = p.cand, tmp = C.ppTmp = { prePairs: Tn.preDefault(teams) }, ov = C.modal('', 'w'); const { A } = C.local(ov);
    const d = () => { $('.md', ov).innerHTML = `<h3>⏮️ Fase previa de ${esc(c.name)}${C.xBtn}</h3><p class="mut sm-t">Clasificaron ${teams.length} clubes y hay que llegar a ${1 << Math.floor(Math.log2(teams.length))}. Elegí quiénes juegan la fase previa; los demás pasan directo a la ronda siguiente.</p>${C.preHTML(tmp, teams, 'tmp')}<div class="row" style="margin-top:12px"><span class="sp"></span><button class="pri" data-a="pre-ok" data-guarda>Confirmar y sortear</button></div>`; }; d(); C.ppDraw = () => { ov._sucio = true; d(); };
    A['pre-ok'] = () => { Tn.sysConfirmQual(s, c.id, teams, tmp.prePairs); C.save(); C.close(ov); C.go('lview', C.arg); if (el.dataset.go) A['lv-season'](); };
  };

  /* ================= Configuración ================= */
  C.cfgCards.push(s => {
    const r = (k, l, v, min, max, step, fmt, help) => `<label>${l}: <b id="w-${k}">${fmt(v)}</b></label><input type="range" min="${min}" max="${max}" step="${step}" value="${v}" data-i="world" data-k="${k}"><p class="mut sm-t" style="margin:2px 0 10px">${help}</p>`;
    const m = (k, l, help) => r(k, l, Math.round(C.aj(k) * 50), 0, 100, 5, FMT[k], help);
    return `<div class="card"><h3>🏟️ Factores del partido</h3><p class="mut sm-t" style="margin:0 0 8px">En 50% todo pesa lo normal, en 0% no influye y en 100% influye el doble. Vale para amistosos, torneos y campeonatos.</p>
        ${m('homeK', 'Ventaja de localía', 'Cuánto rinde de más un equipo por jugar en su estadio, con su público. En cancha neutral no cambia nada.')}${m('refK', 'Influencia del árbitro', 'Cuánto pesan el carácter, los errores y los favoritismos del árbitro, y cuántos penales, faltas y expulsiones cobra.')}${m('weaK', 'Influencia del clima', 'Cuánto cambian el juego la lluvia, la nieve, el viento y el sol: ritmo, cansancio, remates, faltas, lesiones y suspensiones.')}</div>
      <div class="card"><h3>📰 Interfaz e información</h3>
        <label for="inf">Densidad de información</label><select id="inf" data-c="inf" style="width:100%">${[['c', 'Compacta'], ['', 'Equilibrada'], ['d', 'Detallada']].map(o => `<option value="${o[0]}" ${(s.inf || '') === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select>
        <p class="mut sm-t" style="margin:2px 0 10px">Compacta deja lo esencial. Detallada suma efectividad en las tablas, goleadores en los resultados, más datos de cada club, más estadísticas en el partido y las noticias completas. Por defecto, equilibrada.</p>
        ${m('newsK', 'Frecuencia de noticias', 'Cuántas noticias salen en el diario durante la temporada. En 0% solo aparecen las importantes. Por defecto, 50%.')}
        <label class="it"><input type="checkbox" data-c="cfg-b" data-k="dynUI" ${s.dynUI === true ? 'checked' : ''}> Interfaz dinámica</label><p class="mut sm-t">En el campeonato libre, los torneos se eligen con un carrusel: primero la etiqueta y después el torneo, con los escudos de sus clubes flotando de fondo. Desactivada, todo queda como siempre.</p></div>
      <div class="card"><h3>🌍 Mundo y temporadas</h3>${r('dynK', 'Dinamismo', s.dynK == null ? 40 : s.dynK, 0, 100, 5, FMT.dynK, 'Cuánto suben o bajan los clubes y sus jugadores según cómo les va. Por defecto, 40%.')}${r('youthK', 'Velocidad de desarrollo de los juveniles', s.youthK || 2, 0.5, 4, 0.25, FMT.youthK, 'Vale para las canteras y para los jugadores de hasta 21 años. Por defecto, ×2.')}${r('polit', 'Problemas políticos en los clubes', s.polit == null ? 20 : s.polit, 0, 100, 5, FMT.polit, 'Proporción de presidentes malos o corruptos que llegan al poder. A los clubes grandes les cuesta menos recuperarse. Por defecto, 20%.')}${m('youthN', 'Cantidad de juveniles', 'Cuántos chicos aparecen cada año en las canteras y encuentran los ojeadores. Por defecto, 50%.')}${m('youthQ', 'Calidad de los juveniles', 'Con qué nivel y potencial aparecen los juveniles nuevos, en las canteras y en los planteles. Por defecto, 50%.')}${m('infraK', 'Evolución de infraestructura', 'Cada cuánto los clubes agrandan, mejoran o dejan caer su estadio y su cantera al cerrar la temporada. Necesita economía o estadísticas dinámicas. En 0% los estadios no cambian. Por defecto, 50%.')}${m('mktK', 'Dinamismo del mercado de pases', 'Cuántas ofertas aparecen en cada mercado y qué tan fácil venden los clubes. En 0% no hay ofertas. Por defecto, 50%.')}${m('varK', 'Variabilidad de campeones', 'Más bajo, los equipos dominantes repiten títulos. Más alto, hay más sorpresas en los partidos de torneo y los ciclos duran menos. Por defecto, 50%.')}${m('popK', 'Influencia de la popularidad', 'Cuánto pesan los socios y el tamaño de un club en sus ingresos, en los fichajes que atrae y en cuánto crece su marca. Por defecto, 50%.')}</div>`;
  });
  const nivel = (a, c) => v => `${v}% <span class="mut sm-t">${v < 1 ? a : v < 40 ? 'Baja' : v <= 60 ? 'Normal' : v < 100 ? 'Alta' : c}</span>`, N = nivel('Ninguna', 'Máxima');
  I.inf = el => { C.db.set.inf = el.value; C.applyTheme(); C.save(); };
  const FMT = { homeK: N, refK: N, weaK: N, newsK: nivel('Solo lo importante', 'Máxima'), youthN: N, youthQ: nivel('Mínima', 'Máxima'), infraK: N, mktK: nivel('Ninguno', 'Máximo'), varK: nivel('Mínima', 'Máxima'), popK: N, dynK: v => v + '%', youthK: v => '×' + String(v).replace('.', ','), polit: v => v + '%' };
  I.world = el => { const k = el.dataset.k; C.db.set[k] = +el.value; $('#w-' + k).innerHTML = FMT[k](+el.value); C.save(); };
})(globalThis.CLS);

/* Ficha del jugador: todo lo que ya se guarda de él, en una sola ventana. Se abre tocando su nombre */
(function (C) {
  'use strict';
  const A = C.A, esc = C.esc, $ = C.$, Tn = C.Tourn, cn = C.clubName;
  C.enMotor(Tn, 'gala', 'noteOvr', 'admPts', 'admRes', 'admMove');
  const crest = (id, s) => C.crest(C.club(id), s || 20), n1 = v => (Math.round(v * 100) / 100).toFixed(2).replace('.', ','), mil = (n, a, b) => `${n} ${n === 1 ? a : b}`;
  /** Nombre de un jugador que abre su ficha. Sin id (datos viejos) queda como texto */
  C.plBtn = (n, pid, cid) => pid ? `<a class="pl-n" data-a="ficha" data-pid="${esc(pid)}" data-cid="${esc(cid || '')}" role="button" tabindex="0" title="Ver la ficha de ${esc(n)}">${esc(n)}</a>` : esc(n);
  /** Año o número de una temporada del campeonato, para mostrar */
  C.tempo = (s, n) => s.year ? String(s.year - (s.season - n)) : 'T' + n;
  const lab = v => +v >= 1000 || !Number.isFinite(+v) ? String(v) : 'T' + v;

  /** Junta los datos de un jugador. s = campeonato libre (o null: todo lo guardado con su id) */
  C.fichaDe = (pid, cid, s) => {
    const Ts = C.db.tourns.filter(T => (!s || T.sys === s.id) && T.stats && T.stats[pid]), rows = Ts.map(T => ({ T, x: T.stats[pid], s: T.sys ? Tn.sysOf(T) : null })).filter(r => r.x.pj > 0);
    let p = null, c = null; const busca = (id, L) => { const q = (L || []).find(y => y.id === pid); if (q) { p = q; c = id; } };
    if (s) { for (const id of Tn.clubIds(s)) { busca(id, (Tn.sqOf(s, id) || {}).players); if (p) break; } if (!p) busca(null, s.free); } else { const k = C.club(cid); if (k) busca(k.id, k.players); if (!p) for (const k of C.db.clubs) { busca(k.id, k.players); if (p) break; } }
    const last = rows.length ? rows[rows.length - 1].x : null; if (!p && !last) return null;
    const n = p ? p.name : last.n, clubes = new Map(), tot = { pj: 0, g: 0, a: 0, mvp: 0, cs: 0, pa: 0, rt: 0, rn: 0 };
    rows.forEach(({ x }) => { const k = clubes.get(x.c) || { c: x.c, pj: 0, g: 0, a: 0 }; k.pj += x.pj; k.g += x.g; k.a += x.a; clubes.set(x.c, k); Object.keys(tot).forEach(q => { tot[q] += x[q] || 0; }); });
    const titulos = rows.flatMap(({ T, x }) => Tn.champList(T).filter(h => h.id === x.c).map(h => ({ T, c: x.c, l: h.label === 'Campeón' ? '' : h.label })));
    /* bajas: el historial nuevo y, de lo que ya estaba en curso, el registro vigente */
    const D = (s ? [[s.disc, null]] : Ts.map(T => [T.sys ? (Tn.sysOf(T) || {}).disc : T.disc, T])).filter(d => d[0]), vistos = new Set(), bajas = [], hoy = [];
    D.forEach(([d, T]) => { if (vistos.has(d)) return; vistos.add(d); ((d.h || {})[pid] || []).forEach(h => bajas.unshift({ t: h[0], les: h[1] === 'l', q: h[2], m: h[3] }));
      [['les', 'd'], ['sus', 'm']].forEach(([k, f]) => (d[k] || []).filter(e => e.p === pid && e.q > 0).forEach(e => hoy.push({ les: k === 'les', q: e.q, m: e[f] }))); });
    /* tarjetas: solo de los partidos que todavía guardan su detalle */
    let am = 0, ro = 0; rows.forEach(({ T, x }) => T.stages.forEach(st => Object.values(st.M).forEach(M => { if (!M.r || (M.h !== x.c && M.a !== x.c)) return; const l = M.h === x.c ? 'h' : 'a'; (M.r.yl || []).forEach(y => { if (y[1] === l && y[2] === x.n) am++; }); (M.r.cards || []).forEach(y => { if (y.s === l && y.name === x.n) ro++; }); })));
    const Ss = s ? [s] : [...new Set(rows.map(r => r.s).filter(Boolean))], suyos = new Set(clubes.keys()); if (c) suyos.add(c);
    const premios = Ss.flatMap(y => (y.galas || []).flatMap(g => C.galaDe(g).filter(z => z.x.p === pid).map(z => ({ y, g, z }))));
    const nombra = (n0 => t => { for (let i = t.indexOf(n0); i >= 0; i = t.indexOf(n0, i + 1)) if (!/[\p{L}]/u.test(t[i - 1] || ' ') && !/[\p{L}]/u.test(t[i + n0.length] || ' ')) return true; return false; })(n);
    const noticias = Ss.flatMap(y => C.newsReady(y).filter(z => (z.pp && z.pp.pid === pid) || (z.sp && z.sp.pid === pid) || (nombra(z.txt) && (!z.c || !z.c.length || z.c.some(id => suyos.has(id))))));
    const pases = Ss.flatMap(y => (y.xfers || []).filter(z => z.name === n).map(z => ({ y, z })));
    const ev = (e => e ? e.v.map((v, i) => [C.tempo(Ss[0], e.n + i), v]).filter(z => z[1] != null) : [])(Ss.length === 1 && (Ss[0].ev || {})[pid]);
    return { pid, p, c, s, n, nat: p ? p.nat : last.nat, pos: p ? p.pos : last.pos, rows, tot, clubes: [...clubes.values()].sort((a, b) => b.g - a.g || b.pj - a.pj), titulos, bajas, hoy, am, ro, premios, noticias, pases, ev };
  };

  const sec = (t, body, x) => `<section class="fj-s${x ? ' ' + x : ''}"><h4>${t}</h4>${body}</section>`, nada = t => `<p class="mut sm-t">${t}</p>`;
  const barras = F => { const L = F.ev.concat(F.p ? [['Hoy', F.p.ovr]] : []); if (L.length < 2) return nada(F.p ? `Hoy tiene ${F.p.ovr} de media. La curva se arma sola: al cerrar cada temporada se anota con qué media jugó.` : 'No quedaron medias anotadas.');
    const v = L.map(z => z[1]), lo = Math.max(0, Math.min(...v) - 6), hi = Math.max(...v); return `<div class="fj-ev" role="img" aria-label="Media por temporada: ${L.map(z => z.join(' ')).join(', ')}">${L.map(([t, o], i) => `<div${t === 'Hoy' ? ' class="hoy"' : ''}><b>${o}</b><i style="height:${Math.round(8 + 72 * (o - lo) / (hi - lo || 1))}px"></i><small>${esc(t)}</small></div>`).join('')}</div>`; };
  C.fichaHTML = F => {
    const arq = F.pos === 'ARQ', p = F.p, eco = F.s && F.s.eco, t = F.tot, chip = (k, v) => `<div><b>${v}</b><small>${k}</small></div>`, temp = r => r.s ? lab(r.s.year ? String(r.T.season) : r.T.season) : String(r.T.season);
    const donde = F.c ? `${crest(F.c, 22)} ${esc(cn(F.c))}` : F.p ? 'Jugador libre' : 'Ya no está en ningún plantel';
    return `<div class="fj-hd">${F.nat ? C.flagH(F.nat) : ''}<div class="fj-id"><b>${esc(F.n)}</b><span>${[{ ARQ: 'Arquero', DEF: 'Defensor', MED: 'Mediocampista', DEL: 'Delantero' }[F.pos] || F.pos, p && `${p.age} años`, F.nat && C.natName(F.nat)].filter(Boolean).map(esc).join(' · ')}</span><span class="fj-cl">${donde}</span></div>${p ? `<div class="fj-md"><b>${p.ovr}</b><small>Media</small></div>` : ''}</div>
      ${F.hoy.map(h => `<p class="fj-av">${h.les ? '🩹 Lesionado' : '🟥 Suspendido'}: ${esc(h.m)}. ${h.q === 1 ? 'Le falta 1 fecha' : `Le faltan ${h.q} fechas`}.</p>`).join('')}
      <div class="fj-n">${chip('Partidos', t.pj)}${chip('Goles', t.g)}${chip('Asistencias', t.a)}${arq ? chip('Vallas invictas', t.cs) : chip('Figura', t.mvp)}${chip('Puntuación', t.rn ? n1(t.rt / t.rn) : '–')}${p ? chip('Valor', C.money(C.pValue(p, null, F.c))) : ''}${p && C.db.car ? (x => chip('Ataque', x.a) + chip('Defensa', x.d) + chip('Pase', x.p))(C.Car.atr([p])[p.id]) : ''}${p && C.db.car && F.c === C.db.car.club ? chip('Rol', C.Car.ROL[C.Car.roles()[p.id]][0]) + chip('Ánimo', C.Car.moralTxt(C.Car.moral(p.id))) : ''}${p && eco ? chip('Contrato', mil(C.ctrOf(p), 'año', 'años')) + chip('Sueldo por año', C.money(C.db.car ? C.Car.sueldo(p) : C.pSal(p))) : ''}</div>
      <div class="fj-g">
      ${sec('Trayectoria', F.rows.length ? `<div class="fj-x"><table class="tbl"><thead><tr><th class="l">Temp.</th><th class="l">Competición</th><th>PJ</th><th title="Goles">G</th><th title="Asistencias">A</th>${arq ? '<th title="Vallas invictas">VI</th>' : ''}<th title="Puntuación media">Punt.</th></tr></thead><tbody>${F.rows.slice().reverse().map(r => `<tr><td class="l">${esc(temp(r))}</td><td class="l"><span class="fj-c"><span title="${esc(cn(r.x.c))}">${crest(r.x.c, 18)}</span><span>${esc(r.T.name)}${!F.s && r.s ? `<small class="mut">${esc(r.s.name)}</small>` : ''}</span></span></td><td>${r.x.pj}</td><td>${r.x.g}</td><td>${r.x.a}</td>${arq ? `<td>${r.x.cs || 0}</td>` : ''}<td>${r.x.rn ? n1(r.x.rt / r.x.rn) : '–'}</td></tr>`).join('')}</tbody></table></div>` : nada('Todavía no jugó ningún torneo guardado.'), 'an')}
      ${sec('Evolución de la media', barras(F))}
      ${sec('Goles por club', F.clubes.length ? `<ul class="fj-l">${F.clubes.map(k => `<li>${crest(k.c, 24)}<span>${esc(cn(k.c))}<small class="mut">${mil(k.pj, 'partido', 'partidos')}, ${mil(k.a, 'asistencia', 'asistencias')}</small></span><b>${k.g}</b></li>`).join('')}</ul>` : nada('Sin goles anotados todavía.'))}
      ${sec('Títulos', F.titulos.length ? `<ul class="fj-l">${F.titulos.slice().reverse().map(x => `<li>${C.trophyIcon(Tn.trophyOf(x.T), 24)}<span>${esc(x.T.name)}${x.l ? ` (${esc(x.l)})` : ''}<small class="mut">${esc(cn(x.c))}</small></span><b>${esc(String(x.T.season))}</b></li>`).join('')}</ul>` : nada('Todavía no ganó títulos.'))}
      ${sec('Premios de la gala', F.premios.length ? `<ul class="fj-l">${F.premios.slice().reverse().map(({ y, g, z }) => `<li><span class="fj-i">${z.ic}</span><span>${z.t}<small class="mut">${esc(cn(z.x.c))}</small></span><button class="sm" data-a="lv-gala" data-id="${y.id}" data-n="${g.s}">${esc(C.tempo(y, g.s))}</button></li>`).join('')}</ul>` : nada('Todavía no ganó premios.'))}
      ${sec('Lesiones y sanciones', `${F.bajas.length ? `<ul class="fj-l">${F.bajas.slice(0, 30).map(b => `<li><span class="fj-i">${b.les ? '🩹' : '🟥'}</span><span>${esc(b.m.charAt(0).toUpperCase() + b.m.slice(1))}<small class="mut">${esc(lab(b.t))}</small></span><b>${mil(b.q, 'fecha', 'fechas')}</b></li>`).join('')}</ul>` : nada('No hay lesiones ni sanciones anotadas.')}${F.am || F.ro ? nada(`En los partidos guardados con detalle: ${mil(F.am, 'amarilla', 'amarillas')} y ${mil(F.ro, 'roja', 'rojas')}.`) : ''}`)}
      ${F.pases.length ? sec('Pases', `<ul class="fj-l">${F.pases.map(({ y, z }) => `<li><span class="fj-i">${z.loan ? '🔁' : '💱'}</span><span>${esc(z.from)} a ${esc(z.to)}<small class="mut">${z.loan ? 'Préstamo, ' : ''}${esc(C.tempo(y, z.season))}</small></span><b>${C.money(z.v)}</b></li>`).join('')}</ul>`) : ''}
      ${sec('Noticias', F.noticias.length ? `<ul class="nw-list">${F.noticias.slice(0, 12).map(C.newsRow).join('')}</ul>${F.noticias.length > 12 ? nada(`Y ${F.noticias.length - 12} más en El Diario.`) : ''}` : nada('Todavía no apareció en El Diario.'), 'an')}
      </div>`;
  };
  A.ficha = el => {
    const { pid, cid } = el.dataset, a = C.arg || {}, s = C.db.car ? C.db.systems[0] : a.sys || (a.T && a.T.sys ? Tn.sysOf(a.T) : null), F = C.fichaDe(pid, cid, s) || (s && C.fichaDe(pid, cid, null)); if (!F) { C.toast('Ese jugador ya no tiene datos guardados'); return; }
    C.modal(`<h3>👤 Ficha del jugador${C.xBtn}</h3>${C.db.car ? C.Car.fichaPie(F) : ''}${C.fichaHTML(F)}`, 'w fj');
  };
})(globalThis.CLS);

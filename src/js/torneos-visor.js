/* UI: torneos, visor, estadísticas históricas, bendición y campeonato libre */
(function (C) {
  'use strict';
  const A = C.A, I = C.I, S = C.S, esc = C.esc, $ = C.$, $$ = C.$$, Tn = C.Tourn;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  /** Equipo de gala de un club en un sistema: s.gala = { club: { form, att, xi: [11 ids], cap } }. El club guarda además el último que se fijó, para su editor */
  Tn.setGala = (s, id, g) => { if (g) { (s.gala = s.gala || {})[id] = g; const c = C.club(id); if (c) c.gala = { form: g.form, att: g.att, xi: g.xi.slice(), cap: g.cap }; } else if (s.gala) delete s.gala[id]; C.save(); };
  /* ================= Sancionados y lesionados ================= */
  C.bansBtn = '<button class="sm" data-a="bans">🩹 Sancionados y lesionados</button>';
  /** Bajas de un campeonato (s) o de un torneo suelto (T): filas y jugadores a una amarilla de la suspensión */
  C.bansOf = (s, T) => {
    const D = (s ? s.disc : Tn.bans(T)) || { les: [], sus: [] }, comps = s ? s.comps.map(c => ({ id: c.id, n: c.name, T: Tn.sysTourn(s, c.id), teams: c.teams })) : [{ id: T.key, n: T.name, T, teams: T.teams }], de = {};
    if (s && s.sq) Object.entries(s.sq).forEach(([c, q]) => q.players.forEach(p => { de[p.id] = c; })); /* club actual: pudo cambiar en el mercado */
    comps.forEach(k => { if (k.T) k.teams = k.T.teams; }); const fila = m => e => ({ p: e.p, n: e.n, c: de[e.p] || e.c, k: m ? e.k : null, m: m ? e.m : e.d, les: !m, t: e.t, q: e.q });
    const L = D.sus.map(fila(1)).concat(D.les.map(fila(0))).filter(x => x.q > 0).sort((a, b) => b.q - a.q), am = comps.flatMap(k => { if (!k.T || k.T.done) return []; const r = Tn.banRules(k.T, k.id).am; return r < 2 ? [] : Object.entries(k.T.am || {}).filter(e => e[1] === r - 1).map(([p, v]) => { const x = k.T.stats[p] || {}; return { p, n: x.n || 'Jugador', c: de[p] || x.c, k: k.id, v }; }); });
    /* los más cansados, para saber a quién conviene darle descanso */
    const can = s ? Object.keys(s.sq || {}).length ? Object.entries(s.sq).map(([c, q]) => [c, q.players]) : [...new Set(comps.flatMap(k => k.teams || []))].map(c => [c, (C.club(c) || { players: [] }).players]) : T.teams.map(c => [c, (C.club(c) || { players: [] }).players]), cs = can.flatMap(([c, P]) => Object.entries(Tn.fatigue(s ? { sys: s.id } : T, P)).filter(e => e[1] >= 20).map(([p, v]) => ({ p, c, v, n: P.find(x => x.id === p).name }))).sort((a, b) => b.v - a.v);
    return { comps, L, am, cs };
  };
  A.bans = () => {
    const tn = C.scr === 'match' ? C.arg.tn : null, T = tn ? tn.T : C.arg.T, s = T ? (T.sys ? Tn.sysOf(T) : null) : C.arg.sys, B = C.bansOf(s, T), duo = tn ? [tn.M.h, tn.M.a] : null, F = { c: duo ? 'duo' : '', k: s && T && T.comp || '' }, kn = id => (B.comps.find(k => k.id === id) || {}).n || '—', ov = C.modal('', 'xl'); const { I } = C.local(ov);
    const clubs = [...new Set(B.L.concat(B.am, B.cs).map(x => x.c))].filter(id => C.club(id)).sort((a, b) => cn(a).localeCompare(cn(b))), suyo = x => !F.c || (F.c === 'duo' ? duo.includes(x.c) : x.c === F.c), club = x => `${C.crest(C.club(x.c), 20)} ${esc(cn(x.c))}`;
    const d = () => {
      const K = B.comps.find(k => k.id === F.k), L = B.L.filter(x => suyo(x) && (!K || (x.les ? K.teams.includes(x.c) : x.k === K.id))), am = B.am.filter(x => suyo(x) && (!K || x.k === K.id)), op = (v, l, on) => `<option value="${esc(v)}" ${on === v ? 'selected' : ''}>${esc(l)}</option>`;
      $('.md', ov).innerHTML = `<h3>🩹 Sancionados y lesionados${C.xBtn}</h3>
      <div class="nw-sel"><label>Club <select data-c="bn-c">${op('', 'Todos los clubes', F.c)}${duo ? op('duo', 'Los dos de este partido', F.c) : ''}${clubs.map(id => op(id, cn(id), F.c)).join('')}</select></label>${B.comps.length > 1 ? `<label>Competición <select data-c="bn-k">${op('', 'Todas las competiciones', F.k)}${B.comps.map(k => op(k.id, k.n, F.k)).join('')}</select></label>` : ''}</div>
      ${L.length ? `<div class="bn-s"><table class="tbl bn-t"><thead><tr><th class="l">Jugador</th><th class="l">Club</th><th class="l">Competición</th><th class="l">Motivo</th><th>Fechas</th><th>Faltan</th></tr></thead><tbody>${L.map(x => `<tr><td class="l"><b>${C.plBtn(x.n, x.p, x.c)}</b></td><td class="l">${club(x)}</td><td class="l">${x.les ? B.comps.length > 1 ? 'Todas las competiciones' : esc(B.comps[0].n) : esc(kn(x.k))}</td><td class="l">${x.les ? '🩹' : '🟥'} ${esc(x.m)}</td><td data-l="Fechas">${x.t}</td><td data-l="Faltan"><b>${x.q}</b></td></tr>`).join('')}</tbody></table></div>` : '<p class="mut">No hay lesionados ni suspendidos.</p>'}
      <h4 class="bn-h">🟨 A una amarilla de la suspensión</h4>${am.length ? `<div class="bn-a">${am.map(x => `<div><span>${club(x)}</span><b>${C.plBtn(x.n, x.p, x.c)}</b><span class="mut sm-t">${esc(kn(x.k))}, ${x.v} amarillas</span></div>`).join('')}</div>` : '<p class="mut">Nadie está al límite.</p>'}${B.cs.length ? `<h4 class="bn-h">🔋 Los más cansados</h4><div class="bn-a">${B.cs.filter(x => suyo(x) && (!K || K.teams.includes(x.c))).slice(0, 12).map(x => `<div><span>${club(x)}</span><b>${C.plBtn(x.n, x.p, x.c)}</b>${C.enBar(100 - x.v)}<span class="mut sm-t">Cansancio ${Math.round(x.v)} %</span></div>`).join('') || '<p class="mut">Están todos descansados.</p>'}</div>` : ''}`;
    };
    I['bn-c'] = e => { F.c = e.value; d(); }; I['bn-k'] = e => { F.k = e.value; d(); }; d();
  };
  Tn.onMatch = function (T, M, sm) {
    C.addCoins(5); if (T.done && !T.coinsPaid) { T.coinsPaid = true; C.addCoins(25); if (!C.hold) { C.toast('🏆 ¡Campeonato terminado! +25 LudwigCoins', 4000); C.Snd.sfx('fest'); } }
  };
  const cn = C.clubName;
  const FMT_OPT = { liga: ['double'], dividida: ['double', 'split2', 'carry'], copa: ['legs', 'seed', 'prelim', 'neutral', 'redraw'], apcl: ['double', 'apfinal', 'neutral', 'honors'], playoff: ['double', 'zones', 'qual', 'legs', 'venue', 'popair', 'prelim', 'neutral', 'potitle', 'redraw'], champions: ['swiss', 'swissdraw', 'qual', 'legs', 'prelim', 'neutral'], doble: ['dedraw'], copagrupos: ['groups2', 'qualtotal', 'draw', 'double', 'legs', 'prelim', 'kopair', 'neutral', 'redraw'], gruposliguilla: ['groups2', 'qualtotal', 'draw', 'double', 'liguilla', 'redraw'], dosgrupos: ['dg', 'draw', 'double', 'liguilla', 'legs', 'kopair', 'prelim', 'neutral', 'redraw'] };
  /** Formatos históricos de doble fase de grupos: [nombre, grupos 1.ª, pasan, grupos 2.ª, al mata-mata, clubes] */
  const DG = [['Mundial 1950', 4, 4, 1, 0, 16], ['Mundial 1974 y 1978', 4, 8, 2, 2, 16], ['Mundial 1982', 6, 12, 4, 4, 24], ['Libertadores de antes', 5, 6, 2, 2, 20]];

  /* ================= Opciones de formato (compartidas con el modo libre) ================= */
  function optsHTML(cfg, o, n) {
    const f = cfg.format, ks = FMT_OPT[f] || [], dg = f === 'dosgrupos' && Tn.dgCfg(cfg, n || 16); const has = k => ks.includes(k) && !(dg && !dg.q2 && ['legs', 'kopair', 'prelim', 'neutral'].includes(k));
    const num = (k, l, min, max) => `<div><label>${l}</label><input type="number" min="${min}" max="${max}" value="${cfg[k]}" data-c="cfg" data-o="${o}" data-k="${k}" data-t="n" style="width:100%"></div>`;
    const sel = (k, l, opts, t) => `<div><label>${l}</label><select data-c="cfg" data-o="${o}" data-k="${k}" data-t="${t || 's'}" data-r="1" style="width:100%">${opts.map(x => `<option value="${x[0]}" ${String(cfg[k]) === String(x[0]) ? 'selected' : ''}>${x[1]}</option>`).join('')}</select></div>`;
    const chk = (k, l) => `<label class="row" style="margin:6px 0;color:var(--tx)"><input type="checkbox" ${cfg[k] ? 'checked' : ''} data-c="cfg" data-o="${o}" data-k="${k}" data-t="b"${k === 'potsManualOn' ? ' data-r="1"' : ''}> ${l}</label>`;
    const legs = [[1, 'Partido único'], [2, 'Ida y vuelta']];
    let h = '';
    if (dg) {
      const per = (a, b) => a % b ? `${Math.floor(a / b)} o ${Math.ceil(a / b)}` : a / b, N = n || 16, last = dg.q2 && !Number.isInteger(Math.log2(dg.q2)) ? 'a la fase previa' : Tn.koName(dg.q2 / 2).replace(/^./, c => 'a ' + (dg.q2 === 2 ? 'la ' : '') + c.toLowerCase()), nm = (k, l, min, max) => `<div><label>${l}</label><input type="number" min="${min}" max="${max}" value="${dg[k]}" data-c="cfg" data-o="${o}" data-k="${k}" data-t="n" data-r="1" style="width:100%"></div>`;
      h += `<div class="dg-f" aria-label="Recorrido del torneo"><div><b>${N}</b><span>clubes</span></div><div><b>${dg.g1}</b><span>${dg.g1 === 1 ? 'grupo' : 'grupos'} de ${per(N, dg.g1)}</span></div><div><b>${dg.q1}</b><span>pasan a ${dg.g2} ${dg.g2 === 1 ? 'grupo final' : 'grupos'} de ${per(dg.q1, dg.g2)}</span></div><div class="fin"><b>${dg.q2 || '🏆'}</b><span>${dg.q2 ? last : dg.g2 > 1 ? 'El mejor primero' : 'Gana el primero'}</span></div></div>
      <div class="row dg-p"><span class="mut sm-t">Como en</span>${DG.map((d, i) => `<button class="sm ${dg.g1 === d[1] && dg.q1 === d[2] && dg.g2 === d[3] && dg.q2 === d[4] ? 'pri' : ''}" data-a="dg-pre" data-o="${o}" data-i="${i}" title="Pensado para ${d[5]} clubes">${d[0]}</button>`).join('')}</div>
      <div class="grid g2">${nm('g1', 'Grupos en la primera fase', 1, Math.floor(N / 2))}${nm('q1', 'Clubes que pasan a la segunda fase', Math.max(dg.g1, 2 * dg.g2), N)}${nm('g2', 'Grupos en la segunda fase', 1, Math.floor(N / 2))}<div><label>Clubes que pasan al mata-mata</label><select data-c="cfg" data-o="${o}" data-k="q2" data-t="n" data-r="1" style="width:100%"><option value="0" ${dg.q2 ? '' : 'selected'}>Ninguno: termina en la segunda fase</option>${Array.from({ length: Math.max(0, Math.min(32, dg.q1) - Math.max(2, dg.g2) + 1) }, (_, i) => Math.max(2, dg.g2) + i).map(v => `<option value="${v}" ${v === dg.q2 ? 'selected' : ''}>${v}${Number.isInteger(Math.log2(v)) ? ' · ' + Tn.koName(v / 2) : ' · con fase previa'}</option>`).join('')}</select></div></div>`;
    }
    if (has('double')) h += chk('double', dg ? 'Primera fase a ida y vuelta' : f === 'copagrupos' || f === 'gruposliguilla' ? 'Grupos a ida y vuelta' : f === 'dividida' ? 'Fase regular a ida y vuelta (2 ruedas)' : 'Ida y vuelta (2 ruedas)');
    if (has('split2')) h += `<label class="row" style="margin:6px 0;color:var(--tx)"><input type="checkbox" ${Tn.splitDouble(cfg) ? 'checked' : ''} data-c="cfg" data-o="${o}" data-k="double2" data-t="b"> Fase dividida a ida y vuelta (2 ruedas)</label>`;
    if (has('carry')) h += sel('carry', 'Puntos de la fase regular en la fase dividida', [['none', 'No se arrastran'], ['half', 'La mitad'], ['full', 'Todos']]);
    if (has('zones')) h += sel('zones', 'Zonas', [[1, 'Todos contra todos'], [2, '2 zonas'], [4, '4 zonas']], 'n');
    if (has('zones') && cfg.zones > 1) { h += sel('zoneDraw', 'Cómo se arman las zonas', [['random', 'Sorteo al azar'], ['balanced', 'Parejas: se reparten según la media de los clubes'], ['manual', 'Las elijo a mano']]); if (cfg.zoneDraw === 'manual') h += zoneHTML(cfg, o); }
    if (has('qual')) h += num('qual', f === 'champions' ? 'Clasifican a la segunda fase' : 'Clasifican a playoff (total)', 2, 64);
    if (has('swiss')) h += num('swissM', 'Partidos por equipo en la fase de liga', 2, 12);
    if (has('legs')) h += `<div class="grid g2">${sel('koLegs', 'Eliminatorias', legs, 'n')}${sel('finalLegs', 'La final', legs, 'n')}</div>`;
    if (has('venue') && (cfg.koLegs === 1 || cfg.finalLegs === 1)) h += sel('koVenue', 'Los partidos únicos se juegan', [['best', 'En la cancha del de mejor campaña'], ['neutral', 'En cancha neutral']]);
    if (has('popair')) h += sel('poPair', 'Cruces del playoff', [['pos', 'Por posición: 1.º vs último clasificado, 2.º vs anteúltimo…'], ['random', 'Sorteo al azar'], ['manual', 'A mano, cuando termina la fase de liga']]) + (cfg.poPair === 'manual' ? '<div class="mut sm-t">Al terminar la fase de liga se frena el torneo hasta que armes los cruces. Necesita 4, 8, 16… clasificados (con fase previa se usa el orden por posición).</div>' : '');
    if (has('potitle')) h += chk('poTitle', 'El primero de la fase de liga también gana un título');
    if (has('dedraw')) { h += sel('deDraw', 'Sorteo de los cruces', [['level', 'Por nivel: los más fuertes contra los más débiles'], ['hist', 'Por la tabla histórica del torneo'], ['random', 'Al azar'], ['manual', 'Los elijo a mano']]); if (cfg.deDraw === 'manual') h += deHTML(cfg, o); }
    if (has('seed')) { h += sel('seeded', 'Cruces de la copa', [['false', 'Al azar'], ['true', 'Por ranking de media (fuertes vs débiles)'], ['order', 'Mejor posicionado vs peor posicionado (según el orden de los clubes)']].concat(C.copaCross && C.copaCross(o) ? [['cross', 'Cruzando divisiones (1.º de una vs último de la otra, en llaves opuestas)']] : [], [['manual', 'Elegir los cruces a mano']]), 'bm');
      if (cfg.seeded === 'manual' && o === 'tc') { const tm = cfg.teams || [], np = tm.length; if (np < 4 || (np & (np - 1))) h += '<div class="mut sm-t">⚠ Los cruces a mano necesitan 4, 8, 16, 32… clubes.</div>'; else { const mp = C.tc.manualPairs = (Array.isArray(C.tc.manualPairs) && C.tc.manualPairs.length === np / 2 && [].concat(...C.tc.manualPairs).every(x => tm.includes(x))) ? C.tc.manualPairs : Array.from({ length: np / 2 }, (_, k) => [tm[2 * k], tm[2 * k + 1]]); const op = v => tm.map(t => `<option value="${t}" ${t === v ? 'selected' : ''}>${esc(cn(t))}</option>`).join(''); h += `<div class="mini" style="margin:6px 0"><div class="b sm-t">Cruces de la primera ronda (las llaves siguen este orden)</div>${mp.map((pr, k) => `<div class="row" style="gap:6px;margin:3px 0"><span class="mut sm-t" style="width:22px">${k + 1}</span><select data-c="mp" data-i="${k}" data-s="0" style="flex:1">${op(pr[0])}</select><b>vs</b><select data-c="mp" data-i="${k}" data-s="1" style="flex:1">${op(pr[1])}</select></div>`).join('')}</div>`; } } }
    if (has('seed') && cfg.seeded === false) h += sel('catDraw', 'En el sorteo de la primera ronda', [['', 'Sin restricciones'], ['avoid', 'Evitar cruces entre clubes de la misma categoría'], ['same', 'Solo cruces entre clubes de la misma categoría (cuando se pueda)']]);
    if (has('prelim')) h += sel('prelim', 'Si hay cantidad impar: la fase previa la juegan', [['random', 'Clubes al azar'], ['worst', 'Exclusivamente los peores'], ['worstcat', 'Los peor posicionados considerando la categoría (último de 1ra es mejor que 1ro de 2da)']].concat(f === 'copa' ? [['manual', 'Elegir a mano quiénes la juegan y quiénes pasan directo']] : [], f === 'copagrupos' ? [['fewest', 'Los que menos puntos sumaron']] : []));
    if (f === 'copa' && cfg.prelim === 'manual') { const comp = compOf(o), tm = o === 'tc' ? cfg.teams || [] : comp && comp.mode !== 'links' ? comp.teams : null; h += !tm ? '<div class="mut sm-t" style="margin:4px 0">Cuando se definan los clasificados te vamos a preguntar quiénes juegan la fase previa.</div>' : Tn.preCount(tm.length) ? C.preHTML(cfg, tm, o) : `<div class="mut sm-t" style="margin:4px 0">Con ${tm.length} clubes no hace falta fase previa.</div>`; }
    if (has('kopair')) h += sel('koPair', 'Cruces del mata-mata', [['cross', '1.º Grupo A vs 2.º Grupo B, 1.º Grupo C vs 2.º Grupo D…'], ['seeded', 'Los mejores contra los peores'], ['random', 'Al azar']]);
    if (has('neutral')) h += chk('finalNeutral', 'Final en cancha neutral');
    if (has('apfinal')) h += chk('apFinal', 'Final entre el campeón del Apertura y del Clausura') + '<div class="mut sm-t">Al final se muestran la tabla anual y la tabla de promedios (últimas 4 temporadas).</div>';
    if (has('groups2')) { const gs = Math.max(2, cfg.groupSize || 4); h += num('groupSize', `Cantidad de clubes por grupo${n ? ' (' + Math.max(2, Math.ceil(n / gs)) + ' grupos)' : ''}`, 2, 10); }
    if (has('qualtotal')) { const g = Math.max(2, Math.ceil((n || 8) / Math.max(2, cfg.groupSize || 4))); h += `<div><label>Clubes que clasifican a la fase final (${g} grupos)</label><input type="number" min="2" max="${Math.max(2, n || 64)}" value="${cfg.qualTotal || g * 2}" data-c="cfg" data-o="${o}" data-k="qualTotal" data-t="n" style="width:100%"></div><div class="mut sm-t">Pasan primero los primeros de cada grupo, luego los segundos y así; si falta completar, se toman los mejores del puesto siguiente (hay una tabla con ellos).</div>`; }
    if (has('groups')) { const maxG = Math.max(2, Math.floor(n / 2)); h += num('groups', `Cantidad de grupos (máx. 10 clubes por grupo; ${n ? Math.ceil(n / Math.max(1, cfg.groups)) + ' por grupo' : ''})`, 2, maxG); }
    if (has('adv')) h += `<div class="grid g2">${num('advFirst', 'Clasifican por grupo (los primeros N)', 1, 4)}${num('advThirds', 'Mejores terceros (o siguientes)', 0, 16)}</div>`;
    if (has('draw')) h += sel('draw', 'Sorteo de grupos', [['pots', 'Por bombos (según media)'], ['random', '100% al azar'], ['manual', 'Elegir los grupos manualmente']]) + chk('sameCat', 'Pueden repetirse clubes de la misma categoría en un grupo') + chk('liveDraw', 'Sortear los grupos en vivo (con bolilleros)');
    if (has('swissdraw')) h += `<div class="grid g2">${num('swissPots', 'Cantidad de bombos', 1, 8)}<div></div></div>` + chk('sameCat', 'Pueden enfrentarse clubes de la misma categoría') + chk('liveDraw', 'Sortear los rivales en vivo (fixture 1 x 1, desde el bombo 1)') + (o === 'tc' ? chk('potsManualOn', 'Elegir los bombos manualmente') : '');
    if (has('draw') && o === 'tc' && cfg.draw === 'pots') h += chk('potsManualOn', 'Elegir los bombos manualmente');
    if (has('draw') && o === 'tc' && cfg.draw === 'manual') { const g = dg ? dg.g1 : Math.max(2, Math.ceil(n / Math.max(2, cfg.groupSize || 4))); const sorted = (cfg.teams || []).slice().sort((a, b) => C.clubMedia(C.club(b)) - C.clubMedia(C.club(a))); h += `<div class="mini" style="margin:6px 0"><div class="b sm-t">Asigná cada club a su grupo</div>${sorted.map((t, i) => { const v = cfg.groupManual && cfg.groupManual[t] != null ? cfg.groupManual[t] : i % g; return `<div class="row" style="gap:6px;margin:2px 0">${C.crest(C.club(t), 18)}<span class="nowrap" style="flex:1">${esc(cn(t))}</span><select data-c="gm" data-id="${t}">${Array.from({ length: g }, (_, k) => `<option value="${k}" ${v === k ? 'selected' : ''}>Grupo ${String.fromCharCode(65 + k)}</option>`).join('')}</select></div>`; }).join('')}</div>`; }
    if (o === 'tc' && cfg.potsManualOn && (has('draw') || has('swissdraw'))) {
      h += `<div class="mini" style="margin:6px 0"><div class="b sm-t">Bombos</div><button class="sm pri" data-a="pot-ed">🎱 Abrir panel de bombos</button></div>`;
    }
    if (has('liguilla')) h += chk('double2', dg ? 'Segunda fase a ida y vuelta' : 'Liguilla final a ida y vuelta');
    const alto = h; h = ''; // lo que sigue va plegado: son detalles que casi nadie cambia
    if ((has('draw') || has('swissdraw')) ) h += `<div class="row" style="margin:6px 0"><label style="margin:0">Color del listón del sorteo</label><input type="color" value="${cfg.ribbon || '#e53946'}" data-c="cfg" data-o="${o}" data-k="ribbon" data-t="s" data-r=""></div>`;
    if (has('redraw')) h += chk('reDraw', f === 'copa' ? 'Al empezar cada temporada, re-sortear los cruces (si no, se repiten)' : f === 'playoff' ? 'Al empezar cada temporada, re-sortear las zonas (si no, se repiten)' : 'Al empezar cada temporada, re-sortear los grupos (si no, se repiten)');
    if (has('honors')) h += `<div class="mini" style="margin:6px 0"><div class="b sm-t">¿Qué cuenta como título en el palmarés?</div>${chk('titleAp', 'El Apertura')}${chk('titleCl', 'El Clausura')}${chk('titleAnnual', 'La tabla anual')}${chk('titleFinal', 'La final entre los campeones de Apertura y Clausura')}${sel('apSame', 'Si el campeón es el mismo en ambos torneos', [['award', 'No se juega la final: el título va para ese club'], ['annual', 'La final la juegan los 2 mejores de la tabla anual']])}</div>`;
    if (has('honors')) h += `<div class="mini" style="margin:6px 0">${chk('annual', 'Mostrar tabla anual')}${chk('avgT', 'Mostrar tabla de promedios (últimas 3 temporadas)')}${sel('relBase', 'Los descensos se basan en', [['annual', 'La tabla anual'], ['avg', 'La tabla de promedios']])}</div>`;
    if (o === 'tc') h += chk('dynamic', 'Estadísticas dinámicas (la media de cada club sube o baja según sus resultados y se aplica al comenzar la temporada siguiente)');
    h += `<div class="mini" style="margin:6px 0"><div class="b sm-t">⚽ Perfil de goles</div>${sel('perfil', 'Cómo se juega en esta competición', [['', 'Equilibrada: unos 2,5 goles por partido'], ['cerrada', 'Cerrada: unos 2 goles por partido'], ['ofensiva', 'Ofensiva: unos 3 goles por partido']])}<div class="mut sm-t">Es el promedio esperado: cambiá cuántas llegadas hay y cuántas terminan en gol, no quién es mejor.</div>${o === 'tc' ? `<label class="row" style="margin:6px 0;color:var(--tx)"><input type="checkbox" ${cfg.fatiga === false ? '' : 'checked'} data-c="cfg" data-o="${o}" data-k="fatiga" data-t="b"> Cansancio entre partidos: el que juega seguido rinde menos y se lesiona más</label>` : ''}</div>`;
    const sus = (k, l, d, max) => `<div><label>${l}</label><input type="number" min="0" max="${max}" value="${cfg[k] == null ? d : cfg[k]}" data-c="cfg" data-o="${o}" data-k="${k}" data-t="n" style="width:100%"></div>`;
    h += `<div class="mini" style="margin:6px 0"><div class="b sm-t">🟥 Sanciones</div><div class="mut sm-t">Fechas de suspensión. Se cumplen en esta competición y, si la temporada termina antes, en la siguiente edición. Con 0 no hay suspensión.</div><div class="grid g2">${sus('susYY', 'Por doble amarilla', 1, 20)}${sus('susAm', 'Una fecha cada… amarillas', 5, 30)}${sus('susR1', 'Roja directa, mínimo', 1, 20)}${sus('susR2', 'Roja directa, máximo', 3, 20)}</div><label class="row" style="margin:6px 0;color:var(--tx)"><input type="checkbox" ${cfg.raras === false ? '' : 'checked'} data-c="cfg" data-o="${o}" data-k="raras" data-t="b"> Sanciones insólitas (rarísimas, como una mordida: de 8 a 12 fechas)</label></div>`;
    return `${alto}<details class="adv" ${C.advOpen ? 'open' : ''}><summary>Opciones avanzadas <small class="mut">Goles, sanciones${has('redraw') ? ', sorteos' : ''}${has('honors') ? ', títulos y descensos' : ''}${o === 'tc' ? ' y cansancio' : ''}</small>${C.CHEV}</summary>${h}</details>`;
  }
  A['dg-pre'] = el => { const d = DG[+el.dataset.i]; Object.assign(getCfg(el.dataset.o), { g1: d[1], q1: d[2], g2: d[3], q2: d[4] }); C.save(); tvGo(); };
  I.mp = el => { const mp = C.tc.manualPairs; if (mp) mp[+el.dataset.i][+el.dataset.s] = el.value; };
  /** Clubes ya elegidos para la competición (null si salen de los vínculos y todavía no se conocen) */
  const teamsOf = o => { if (o === 'tc') return C.tc.teams || []; const c = compOf(o); return c && c.mode !== 'links' ? c.teams : null; };
  const LET = i => String.fromCharCode(65 + i);
  /** Zonas a mano: una fila por club con su zona */
  function zoneHTML(cfg, o) {
    const tm = teamsOf(o), z = cfg.zones; if (!tm) return '<div class="mut sm-t">Los clubes salen de los vínculos: las zonas se reparten parejas hasta que los elijas.</div>';
    const by = tm.slice().sort((a, b) => C.clubMedia(C.club(b)) - C.clubMedia(C.club(a))), M = cfg.zoneManual = Object.assign({}, cfg.zoneManual); by.forEach((t, i) => { if (!(M[t] >= 0 && M[t] < z)) M[t] = i % z; });
    const cnt = Array.from({ length: z }, (_, k) => tm.filter(t => M[t] === k).length);
    return `<div class="mini pk-l"><div class="pk-h"><b class="sm-t">Zonas</b>${cnt.map((n, k) => `<span class="pill ${n < 2 ? 'bad' : ''}">Zona ${LET(k)} · ${n}</span>`).join('')}</div>${by.map(t => `<div class="pk-r">${crest(t, 20)}<span class="nowrap">${esc(cn(t))}</span><span class="mut sm-t">${C.clubMedia(C.club(t))}</span><div class="seg pk-z" role="radiogroup" aria-label="Zona de ${esc(cn(t))}">${cnt.map((_, k) => `<button role="radio" aria-checked="${M[t] === k}" class="${M[t] === k ? 'on' : ''}" data-a="zm" data-o="${o}" data-id="${t}" data-k="${k}">${LET(k)}</button>`).join('')}</div></div>`).join('')}${cnt.some(n => n < 2) ? '<div class="bad sm-t">Cada zona necesita al menos 2 clubes: si no, se reparten parejas.</div>' : ''}</div>`;
  }
  A.zm = el => { const cfg = getCfg(el.dataset.o); cfg.zoneManual = Object.assign({}, cfg.zoneManual, { [el.dataset.id]: +el.dataset.k }); C.save(); tvGo(); };
  /** Doble eliminación a mano: cruces de la primera ronda de ganadores; el segundo club puede quedar libre */
  function deHTML(cfg, o) {
    const tm = teamsOf(o); if (!tm || tm.length < 3) return `<div class="mut sm-t">${tm ? 'Elegí al menos 3 clubes para armar los cruces.' : 'Los clubes salen de los vínculos: hasta que se conozcan, los cruces van por nivel.'}</div>`;
    const P = cfg.dePairs = Tn.dePairsOk(tm, cfg.dePairs) ? cfg.dePairs : Tn.deDefault(tm), by = tm.slice().sort((a, b) => cn(a).localeCompare(cn(b))), byes = P.length * 2 - tm.length;
    const pick = (i, k) => `<select data-c="dp" data-o="${o}" data-i="${i}" data-s="${k}" aria-label="Club ${k + 1} del cruce ${i + 1}">${k ? `<option value="" ${P[i][1] ? '' : 'selected'}>— Pasa libre —</option>` : ''}${by.map(t => `<option value="${t}" ${t === P[i][k] ? 'selected' : ''}>${esc(cn(t))}</option>`).join('')}</select>`;
    return `<div class="mini pre"><div class="b sm-t">Primera ronda de la llave de ganadores${byes ? ` · ${byes} ${byes > 1 ? 'pasan' : 'pasa'} libre` : ''}</div>${P.map((p, i) => `<div class="pre-r">${crest(p[0], 22)}${pick(i, 0)}<b>vs</b>${pick(i, 1)}${p[1] ? crest(p[1], 22) : '<span class="pk-bye" aria-hidden="true">—</span>'}</div>`).join('')}<div class="mut sm-t" style="margin-top:6px">Si elegís un club que ya está en otro cruce, se intercambian.</div></div>`;
  }
  I.dp = el => {
    const cfg = getCfg(el.dataset.o), i = +el.dataset.i, k = +el.dataset.s, v = el.value || null, Q = cfg.dePairs.map(p => p.slice()), was = Q[i][k];
    if (v) Q.forEach(p => p.forEach((x, j) => { if (x === v) p[j] = was; }));
    else { const f = Q.findIndex((p, j) => j !== i && p[0] && !p[1]); if (f < 0) { C.toast('No quedan cruces con un lugar libre para mover a ' + cn(was)); tvGo(); return; } Q[f][1] = was; }
    Q[i][k] = v; Q.forEach(p => { if (!p[0] && p[1]) { p[0] = p[1]; p[1] = null; } });
    if (Q.some(p => !p[0])) C.toast('Así un cruce quedaría sin clubes: elegí otro'); else { cfg.dePairs = Q; C.save(); } tvGo();
  };
  I.gm = el => { C.tc.groupManual = C.tc.groupManual || {}; C.tc.groupManual[el.dataset.id] = +el.value; };
  const compOf = o => { const [, sid, cid] = String(o).split(':'), ed = C.arg && C.arg.sys, sys = ed && ed.id === sid ? ed : C.db.systems.find(s => s.id === sid); return sys && sys.comps.find(c => c.id === cid); };
  const getCfg = o => o === 'tc' ? C.tc : o === 'tmp' ? C.ppTmp : compOf(o).cfg;
  /** Editor de la fase previa: cruces con sus clubes y la lista de los que pasan directo */
  C.preHTML = (cfg, teams, o) => {
    const P = cfg.prePairs = Tn.prePairs(teams, cfg.prePairs) || Tn.preDefault(teams), used = new Set([].concat(...P)), by = teams.slice().sort((a, b) => cn(a).localeCompare(cn(b))), sel = (i, s) => `<select data-c="pp" data-o="${o}" data-i="${i}" data-s="${s}" aria-label="Club ${s + 1} del cruce ${i + 1}">${by.map(t => `<option value="${t}" ${t === P[i][s] ? 'selected' : ''}>${esc(cn(t))}${used.has(t) && t !== P[i][s] ? ' (ya juega)' : ''}</option>`).join('')}</select>`;
    return `<div class="mini pre"><div class="b sm-t">Juegan la fase previa (${P.length} cruce${P.length > 1 ? 's' : ''})</div>${P.map((p, i) => `<div class="pre-r">${crest(p[0], 22)}${sel(i, 0)}<b>vs</b>${sel(i, 1)}${crest(p[1], 22)}</div>`).join('')}<div class="b sm-t" style="margin-top:8px">Pasan directo (${teams.length - used.size})</div><div class="row" style="gap:6px;margin-top:4px">${teams.filter(t => !used.has(t)).map(t => `<span class="pill row" style="gap:4px;display:inline-flex">${crest(t, 16)} ${esc(cn(t))}</span>`).join('')}</div><div class="mut sm-t" style="margin-top:6px">Si elegís un club que ya juega otro cruce, se intercambian.</div></div>`;
  };
  I.pp = el => { const o = el.dataset.o, P = getCfg(o).prePairs, i = +el.dataset.i, s = +el.dataset.s, v = el.value, was = P[i][s]; P.forEach(p => p.forEach((x, k) => { if (x === v) p[k] = was; })); P[i][s] = v; if (o === 'tmp') C.ppDraw(); else { C.save(); tvGo(); } };
  I.cfg = el => {
    if (el.dataset.o === 'tc') C.tcSuyas = true; // desde que se toca una regla, no se vuelve a proponer nada solo
    const cfg = getCfg(el.dataset.o), k = el.dataset.k, t = el.dataset.t; cfg[k] = t === 'n' ? +el.value : t === 'b' ? el.checked : t === 'bs' ? el.value === 'true' : t === 'bm' ? (['manual', 'order', 'cross'].includes(el.value) ? el.value : el.value === 'true') : el.value;
    if (k === 'format') { Object.assign(cfg, defaults(cfg.format, cfg)); }
    if (el.dataset.r || k === 'format' || k === 'potsManualOn' || k === 'draw' || k === 'swissPots' || k === 'groups' || k === 'groupSize') { if (C.scr === 'tcreate') C.go('tcreate'); else if (C.scr === 'lcreate' || C.scr === 'lmap') C.reEd(); }
  };
  const defaults = (f, cfg) => Object.assign({ double: false, carry: 'none', zones: 1, qual: 8, swissM: 8, koLegs: 1, finalLegs: 1, seeded: false, prelim: f === 'champions' || f === 'copagrupos' || f === 'dosgrupos' ? 'worst' : 'random', finalNeutral: false, apFinal: true, groups: 4, groupSize: 4, qualTotal: 0, koPair: 'cross', advFirst: 2, advThirds: 0, draw: 'pots', sameCat: true, liveDraw: false, double2: false, dynamic: false, ribbon: '#e53946', swissPots: 4, potsManualOn: false, reDraw: false, g1: 0, q1: 0, g2: 2, q2: 4, titleAp: true, titleCl: true, titleAnnual: false, titleFinal: true, annual: true, avgT: true, relBase: 'annual', zoneDraw: 'random', poPair: 'pos', koVenue: 'best', poTitle: false, deDraw: 'level', catDraw: '' }, f === 'liga' || f === 'dividida' || f === 'apcl' || f === 'playoff' ? { double: true } : {}, f === 'copagrupos' ? { double: true, koLegs: 2, finalLegs: 1, finalNeutral: true, koPair: 'cross', draw: 'pots' } : {}, f === 'gruposliguilla' ? { double: true, draw: 'pots' } : {}, cfg.__keep || {});

  /* ================= Menú de torneos ================= */
  /** Abre un torneo en la pantalla que le corresponde (las copas internacionales tienen la suya) */
  C.openT = T => T.intl ? C.go('intl-t', { y: T.intl.y, t: T.intl.t }) : C.go('tview', { T });
  /** Vuelve a dibujar el editor del sistema: la pantalla tradicional o el panel abierto sobre el mapa */
  C.reEd = () => C.scr === 'lmap' ? C.mapa.dibuja() : C.go('lcreate', C.arg);
  const tvGo = () => C.scr === 'lmap' ? C.reEd() : C.go(C.scr, C.arg);
  A['tm-open'] = el => C.go('tview', { T: C.db.tourns.find(t => t.id === el.dataset.id) });
  A['tm-del'] = el => { const T = C.db.tourns.find(t => t.id === el.dataset.id); if (!T) return; const n = (T.hlog || []).length; const ov = C.modal(`<h3>🗑️ Eliminar torneo${C.xBtn}</h3><p>¿Eliminar <b>${esc(T.name)} ${esc(T.season)}</b>? Queda 30 días en la papelera.</p>${n ? `<label class="row" style="color:var(--tx)"><input type="checkbox" id="del-h"> Eliminar también sus ${n} partidos de los historiales</label>` : ''}<div class="row" style="margin-top:10px"><button class="dng" data-a="tm-del-go">Eliminar</button><button data-a="close-ov">Cancelar</button></div>`); const { A } = C.local(ov);
    A['tm-del-go'] = () => { const h = $('#del-h', ov); C.tira('torneo', `${T.name} ${T.season}`, () => { if (h && h.checked) { Tn.purgeHistory(T); C.unlogTourn(T.id); } C.db.tourns = C.db.tourns.filter(t => t.id !== T.id); }); C.close(ov); C.go('tmenu'); };
    A['close-ov'] = () => C.close(ov); };
  A['tm-exp'] = el => { const t = C.db.tourns.find(x => x.id === el.dataset.id); C.download(`formato-${t.name}.json`, { type: 'cls-format', cfg: Object.assign({}, t.cfg, { teams: [] }) }); };
  A['tm-imp'] = () => C.pickFile('.json', txt => { try { const d = JSON.parse(txt); if (d.type !== 'cls-format') throw 0; C.tc = Object.assign(newTc(), d.cfg, { teams: [] }); C.tcSuyas = true; C.go('tcreate'); C.tcPaso(1); C.toast('Formato cargado. Elegí los participantes.'); } catch (e) { C.toast('Archivo inválido'); } }, true);

  /* ================= Creación ================= */
  document.addEventListener('toggle', e => { if (e.target.className === 'adv') C.advOpen = e.target.open; }, true);
  C.optsTorneo = optsHTML; C.defTorneo = defaults; C.revisaTorneo = cfg => validateCfg(cfg);
  const newTc = () => Object.assign({ format: 'liga', name: 'Torneo', season: String(new Date().getFullYear()), teams: [], linkTrophy: true }, defaults('liga', {}));
  C.tc = C.tc || newTc();
  A['tc-fmt'] = el => { const f = el.dataset.id; C.tc.format = f; Object.assign(C.tc, defaults(f, {})); C.tcSuyas = false; C.go('tcreate'); };
  I['tc-name'] = el => { C.tc.name = el.value; }; I['tc-season'] = el => { C.tc.season = el.value; }; I['tc-link'] = el => { C.tc.linkTrophy = el.checked; };
  A['tc-trimg'] = () => C.pickFile('image/*', f => C.readImg(f, 128, d => { C.tc.trophyImg = d; C.go('tcreate'); })); A['tc-notr'] = () => { C.tc.trophyImg = null; C.go('tcreate'); }; I['tc-tr'] = el => { C.tc.trophy = el.value; C.go('tcreate'); };
  A['tc-pick'] = () => C.pickClubs({ title: 'Participantes del torneo', multi: true, pre: C.tc.teams, open: true, onDone: ids => { C.tc.teams = ids; C.go('tcreate'); } });
  A['tc-clear'] = () => { C.tc.teams = []; C.go('tcreate'); };
  A['tc-rm'] = el => { C.tc.teams = C.tc.teams.filter(x => x !== el.dataset.id); C.go('tcreate'); };
  /* ----- Torneos amistosos de las giras: C.db.giraT = [{ id, name, teams, logo, bg, n: ediciones jugadas, cfg }]. Se arman en esta misma pantalla */
  C.frOpen = id => { const x = (C.db.giraT || []).find(t => t.id === id); C.frBack = C.tc && !C.tc.fr ? C.tc : C.frBack; C.tc = Object.assign(newTc(), x ? C.deep(x.cfg) : { name: 'Torneo amistoso' }, x ? { name: x.name, teams: x.teams.filter(C.elegible), logo: x.logo, bg: x.bg } : {}, { fr: x ? x.id : 'nuevo', linkTrophy: false }); C.tcSuyas = !!x; C.go('tcreate'); if (x) C.tcPaso(3); };
  const frSave = () => {
    const tc = C.tc, name = (tc.name || '').trim(); if (!name) { C.toast('Ponele un nombre al torneo'); return null; } const L = C.db.giraT = C.db.giraT || []; let x = L.find(t => t.id === tc.fr); if (!x) { x = { id: C.uid(), n: 0 }; L.push(x); tc.fr = x.id; }
    const cfg = C.deep(tc); ['fr', 'logo', 'bg', 'teams', 'name'].forEach(k => delete cfg[k]); Object.assign(x, { name, teams: tc.teams.slice(), logo: tc.logo || null, bg: tc.bg || null, cfg }); C.save(); return x;
  };
  /** Juega una edición nueva de un torneo amistoso guardado. Devuelve el torneo creado, o null si le falta algo */
  C.frPlay = x => {
    const teams = x.teams.filter(C.elegible), err = validateCfg(Object.assign({}, x.cfg, { teams })); if (err) { C.toast('⚠ ' + err, 4000); return null; }
    const T = Tn.create(Object.assign(C.deep(x.cfg), { name: x.name, teams, linkTrophy: false, season: x.n ? `${x.cfg.season} (${x.n + 1})` : x.cfg.season })); T.fr = x.id; T.official = false; x.n = (x.n || 0) + 1; C.db.tourns.push(T); C.save(); return T;
  };
  const frOut = () => { C.tc = C.frBack || newTc(); };
  A['fr-img'] = el => { const k = el.dataset.k; C.pickFile('image/*', f => { const ok = d => { C.tc[k] = d; C.go('tcreate'); }; if (k === 'bg') C.readBg(f, ok); else C.readImg(f, 256, ok); }); }; A['fr-noimg'] = el => { C.tc[el.dataset.k] = null; C.go('tcreate'); };
  A['fr-save'] = () => { if (frSave()) { frOut(); C.toast('Torneo amistoso guardado'); C.go('gira'); } };
  A['fr-go'] = () => { const err = validateCfg(C.tc); if (err) { C.toast('⚠ ' + err, 4000); return; } const x = frSave(), T = x && C.frPlay(x); if (T) { frOut(); C.go('tview', { T }); } };
  function validateCfg(cfg) {
    const n = cfg.teams.length, f = cfg.format; if (n < 2) return 'Elige al menos 2 clubes'; if (f === 'doble' && n < 3) return 'La doble eliminación necesita al menos 3 clubes';
    if (f === 'playoff' && (cfg.qual < 2 || cfg.qual > n)) return 'Los clasificados a playoff deben estar entre 2 y ' + n;
    if (f === 'playoff' && cfg.zones > 1 && n < cfg.zones * 2) return 'Pocos clubes para esa cantidad de zonas';
    if (f === 'champions') { if (n < 4) return 'Necesitas al menos 4 clubes'; if (n % 2 && cfg.swissPots) return 'Para un fixture uniforme la cantidad de clubes debe ser par'; if (cfg.swissM > n - 1) return 'Cada equipo no puede jugar más de ' + (n - 1) + ' partidos'; if (cfg.qual < 2 || cfg.qual > n) return 'Clasificados inválidos'; }
    if (f === 'copagrupos' || f === 'gruposliguilla') { const gs = cfg.groupSize || 4; const g = Math.ceil(n / gs); if (gs < 2 || gs > 10) return 'Los grupos deben tener entre 2 y 10 clubes'; if (g < 2) return 'Necesitas al menos 2 grupos: elige más clubes o menos clubes por grupo'; const q = cfg.qualTotal || g * 2; if (q < g || q > n) return 'Los clasificados deben estar entre ' + g + ' y ' + n; if (cfg.draw === 'manual') { const cnt = {}; cfg.teams.forEach((t, i) => { const k = cfg.groupManual && cfg.groupManual[t] != null ? cfg.groupManual[t] : i % g; cnt[k] = (cnt[k] || 0) + 1; }); if (Object.values(cnt).some(v => v < 2) || Object.keys(cnt).length < g) return 'Cada grupo manual necesita al menos 2 clubes'; } }
    if (f === 'dosgrupos') { if (n < 4) return 'Necesitas al menos 4 clubes'; const g = Tn.dgCfg(cfg, n).g1; if (cfg.draw === 'manual') { const cnt = Array(g).fill(0); cfg.teams.slice().sort((a, b) => C.clubMedia(C.club(b)) - C.clubMedia(C.club(a))).forEach((t, i) => { cnt[C.clamp(cfg.groupManual && cfg.groupManual[t] != null ? cfg.groupManual[t] : i % g, 0, g - 1)]++; }); if (cnt.some(v => v < 2)) return 'Cada grupo manual necesita al menos 2 clubes'; } }
    if (f === 'copa' && cfg.seeded === 'manual') { if (n < 4 || (n & (n - 1))) return 'Los cruces a mano necesitan 4, 8, 16, 32… clubes'; const fl = [].concat(...(cfg.manualPairs || [])); if (fl.length !== n || new Set(fl).size !== n) return 'En los cruces a mano cada club debe aparecer una sola vez'; }
    const bad = cfg.teams.map(id => C.club(id)).filter(c => !c || C.clubIssues(c).length); if (bad.length) return 'Club con plantel incompleto: ' + (bad[0] ? bad[0].name : '?'); return null;
  }
  A['tc-go'] = () => { const err = validateCfg(C.tc); if (err) { C.toast('⚠ ' + err, 4000); return; } const T = Tn.create(C.tc); C.db.tourns.push(T); C.save(); C.tc = Object.assign(newTc(), defaults(C.tc.format, {}), { format: C.tc.format, name: C.tc.name, teams: C.tc.teams.slice() }); C.tcSuyas = false; C.go('tview', { T }); };

  /* ================= Visor de torneo ================= */
  C.tv = { tid: null, si: 0, ri: null, tab: 0 };
  const crest = (id, s) => C.crest(C.club(id), s || 22);
  function mrow(T, st, M, label) {
    if (!M) return '';
    const r = M.r, ok = Tn.canPlay(T, st, M);
    return `<div class="it" data-a="tv-m" data-mid="${M.id}" style="gap:6px;border:1px solid ${ok && !r ? 'var(--ac)' : 'transparent'}">${C.web.favMark(T, M)}${label ? `<span class="mut sm-t" style="width:44px">${label}</span>` : ''}<span class="mr-n" style="text-align:right">${esc(cn(M.h))}</span>${crest(M.h)}<b style="min-width:54px;text-align:center">${r ? r.hg + ' - ' + r.ag : 'vs'}</b>${crest(M.a)}<span class="mr-n">${esc(cn(M.a))}</span>${r && r.pens ? `<span class="sm-t mut">(${r.pens[0]}-${r.pens[1]})</span>` : ''}${C.db.set.inf === 'd' && r && r.goals && r.goals.length ? `<div class="mr-go">${['h', 'a'].map(s => `<span>${r.goals.filter(g => g.s === s).map(g => `${esc(C.shortName(g.name))} ${esc(String(g.min))}`).join(', ')}</span>`).join('')}</div>` : ''}</div>`;
  }
  function roundNames(T, st) { return st.type === 'de' ? Tn.deRounds(st).map(r => r.name) : st.rounds.map(r => r.name); }
  function fixturesHTML(T, st) {
    const names = roundNames(T, st); const ri = C.clamp(C.tv.ri == null ? Tn.curRound(T, st) : C.tv.ri, 0, names.length - 1); C.tv.ri = ri; let body = ''; if (C.skin()) return C.skin().fixture(T, st, ri, names);
    if (st.type === 'ko') body = st.rounds[ri].ties.map(t => { const x = Tn.tieScore(st, t); return `<div class="card" style="padding:6px;margin-bottom:6px">${t.legs.map((id, i) => mrow(T, st, st.M[id], t.legs.length > 1 ? (i ? 'Vuelta' : 'Ida') : '')).join('')}${t.legs.length > 1 && x.sa != null ? `<div class="tie-g"><span>Global</span>${crest(t.a, 18)}<b>${x.sa} - ${x.sb}</b>${crest(t.b, 18)}${x.pa != null ? `<small>pen. ${x.pa}-${x.pb}</small>` : ''}${t.w ? `<em>Pasa ${esc(cn(t.w))}</em>` : ''}</div>` : ''}</div>`; }).join('');
    else if (st.type === 'de') body = Tn.deRounds(st)[ri].nodes.map(nd => nd.mid ? `<div class="card" style="padding:6px;margin-bottom:6px">${mrow(T, st, st.M[nd.mid])}</div>` : `<div class="card mut sm-t" style="padding:8px;margin-bottom:6px">${nd.done ? 'Pasa sin jugar (bye)' : 'Por definir'}</div>`).join('');
    else body = Tn.roundMatches(st, ri).map(M => mrow(T, st, M)).join('');
    return `<div class="row" style="justify-content:space-between"><button class="sm ic" data-a="tv-rd" data-d="-1" ${ri <= 0 ? 'disabled' : ''}>◀</button><b style="text-transform:uppercase;text-align:center">${esc(names[ri])}</b><button class="sm ic" data-a="tv-rd" data-d="1" ${ri >= names.length - 1 ? 'disabled' : ''}>▶</button></div><div style="margin-top:8px;max-height:60vh;overflow:auto">${body}</div>`;
  }
  function tableHTML(T, st, rows, qn, title, key, th) {
    key = key || Tn.tableKey(T, st, rows); if (C.skin()) return C.skin().table(T, st, rows, { qn, title, key, th });
    const inf = C.db.set.inf, Z = Tn.zones(T, st, { key, qn, n: rows.length, th, champ: st.type !== 'groups' || (rows[0] && st.groups[0].teams.includes(rows[0].id)) }), hl = (r, i) => { const z = Tn.zoneAt(Z, i, r.id); return z ? `style="background:${esc(z.color)}30;box-shadow:inset 5px 0 0 ${esc(z.color)}"` : ''; };
    const F = C.web.tableInfo(T, st, rows, { key, qn, title, th }).F, racha = r => (F[r.id] || []).slice(0, 5).reverse().map(x => `<i class="fm-${x}">${{ V: 'G', E: 'E', D: 'P' }[x]}</i>`).join('');
    return `${title ? `<div class="b" style="margin:4px 0">${esc(title)}</div>` : ''}<div class="tb-c"><table class="tbl"><tr><th>#</th><th class="l">Club</th><th>PJ</th>${['PG', 'PE', 'PP', 'GF', 'GC'].map((x, i) => `<th class="${inf === 'c' ? 'x-g' : ''} ${i > 2 ? 'x-n' : ''}">${x}</th>`).join('')}<th>DIF</th><th>PTS</th><th class="x-f" title="Últimos 5 partidos: el más nuevo, a la derecha">Últimos</th>${inf === 'd' ? '<th title="Puntos ganados sobre los posibles">%</th>' : ''}</tr>${rows.map((r, i) => `<tr ${hl(r, i)}><td>${i + 1}</td><td class="l nowrap">${crest(r.id)} ${esc(cn(r.id))}<span class="fm x-d" aria-hidden="true">${racha(r)}</span></td><td>${r.pj}</td>${[r.pg, r.pe, r.pp, r.gf, r.gc].map((x, i) => `<td class="${inf === 'c' ? 'x-g' : ''} ${i > 2 ? 'x-n' : ''}">${x}</td>`).join('')}<td>${r.dif > 0 ? '+' : ''}${r.dif}</td><td><b>${r.pts}</b></td><td class="x-f"><span class="fm">${racha(r)}</span></td>${inf === 'd' ? `<td>${r.pj ? Math.round((r.pg * 3 + r.pe) / (r.pj * 3) * 100) : 0}</td>` : ''}</tr>`).join('')}</table></div>${legend(Z)}`;
  }
  const legend = C.zoneLegend = Z => Z.length ? `<div class="av-ley">${Tn.legend(Z).map(z => `<span><i style="background:${esc(z.color)}"></i>${esc(z.label)}</span>`).join('')}</div>` : '';
  C.tableHTML = tableHTML;

  /* Llave en árbol: la final arriba y la primera ronda abajo, unidas por líneas */
  function bracketHTML(T, st) {
    const B = Tn.bracket(st), R = B.rounds, N = R.length, first = B.first;
    const box = t => { const two = t.la.length > 1, row = (x, s, legs) => x ? `<div class="bk-row ${t.w ? (t.w === x ? 'win' : 'lose') : ''}">${crest(x, 20)}<span class="nowrap">${esc(cn(x))}</span>${legs.length > 1 ? legs.map(v => `<span class="bk-leg">${v == null ? '-' : v}</span>`).join('') : ''}<b>${s == null ? '' : s}</b></div>` : '<div class="bk-row mut"><span>Por definir</span></div>';
      return `<div class="bk-box ${two ? 'two' : ''}" ${t.id ? `data-a="bk-tie" data-tie="${t.id}"` : ''}>${two ? '<div class="bk-lh"><span></span><i>Ida</i><i>Vta</i><b>Glob</b></div>' : ''}${row(t.a, t.sa, t.la)}${row(t.b, t.sb, t.lb)}${t.pa != null ? `<div class="bk-pen">pen. ${t.pa}-${t.pb}</div>` : ''}</div>`; };
    const node = (r, k) => { const t = R[r].ties[k]; const kids = r > first ? [node(r - 1, 2 * k), node(r - 1, 2 * k + 1)] : []; return `<div class="bk2-node">${kids.length ? `<div class="bk2-kids">${kids.map(x => `<div class="bk2-kid">${x}</div>`).join('')}</div>` : ''}<div class="bk2-t ${kids.length ? 'hask' : ''}">${box(t)}</div></div>`; };
    const names = []; for (let r = first; r < N; r++) names.push(R[r].name);
    let h = C.skin() ? C.skin().bracket(T, B) : `<div class="bk2-heads ${B.rounds.some(r => r.ties.some(t => t.la.length > 1)) ? 'lg' : ''}">${names.map(n => `<div>${esc(n)}</div>`).join('')}</div><div class="bk2 ${B.rounds.some(r => r.ties.some(t => t.la.length > 1)) ? 'lg' : ''}">${node(N - 1, 0)}<div class="bk2-cup">🏆</div></div>`;
    let pre = '';
    for (let r = first - 1; r >= 0; r--) { const blk = `<div class="b sm-t" style="margin:12px 0 4px">${esc(R[r].name)}</div><div class="bk-flat">${R[r].ties.map(t => box(t)).join('')}</div>`; if (R[r].pre) pre += `<div class="card" style="margin:0 0 10px"><b>⏮️ Fase previa</b>${blk}</div>`; else h += blk; }
    const tg = pre ? `<div class="tabs"><button class="${C.tv.bkv === 'pre' ? '' : 'on'}" data-a="bk-view" data-v="ko">🏆 Llaves</button><button class="${C.tv.bkv === 'pre' ? 'on' : ''}" data-a="bk-view" data-v="pre">⏮️ Fase previa</button></div>` : '';
    if (pre && C.tv.bkv === 'pre') return tg + pre;
    return `${tg}<div style="overflow:auto;padding-bottom:8px">${h}</div>`;
  }
  A['bk-view'] = el => { C.tv.bkv = el.dataset.v; tvGo(); };
  A['tv-dv'] = el => { C.tv.dv = el.dataset.v; tvGo(); };
  const andJoin = L => L.length > 1 ? L.slice(0, -1).join(', ') + ' y ' + L[L.length - 1] : L[0] || '';
  /** Campeón en una línea; con varios títulos (Apertura y Clausura, fase regular) cada club lleva su etiqueta */
  C.champInline = (T, z) => { const G = Tn.champGroups(T); return Tn.multiChamp(T) ? G.map(g => `<span class="ch-in">${crest(g.id, z || 18)} <b class="nowrap">${esc(cn(g.id))}</b> <small>${esc(andJoin(g.labels))}</small></span>`).join('') : `${crest(T.champion, z || 18)} <b class="nowrap">${esc(cn(T.champion))}</b>`; };
  /** Tarjeta del final del torneo con varios campeones */
  const honorsHTML = G => `<div class="hon" role="list">${G.map(g => `<div class="hon-i" role="listitem">${crest(g.id, 64)}<b>${esc(cn(g.id))}</b><small>${esc(andJoin(g.labels))}</small></div>`).join('')}</div>`;
  /** Playoff con cruces a mano: se eligen al terminar la fase de liga; cada club muestra su puesto */
  function pickHTML(T, st) {
    const P = st.pickPairs = st.pickPairs || st.rounds[0].ties.map(t => [t.a, t.b]), rk = st.o.rank || {}, by = st.teams.slice().sort((a, b) => (rk[a] || 0) - (rk[b] || 0)), pos = id => rk[id] != null ? rk[id] + 1 + '.º' : '';
    const pick = (i, k) => `<select data-c="po-p" data-i="${i}" data-s="${k}" aria-label="Club ${k + 1} del cruce ${i + 1}">${by.map(t => `<option value="${t}" ${t === P[i][k] ? 'selected' : ''}>${pos(t)} ${esc(cn(t))}</option>`).join('')}</select>`;
    return `<section class="card po-pick" aria-labelledby="po-h"><div class="po-hd"><span class="po-ic" aria-hidden="true">✋</span><div><h3 id="po-h">Armá los cruces del playoff</h3><p class="mut sm-t">Terminó la fase de liga. Elegí quién enfrenta a quién: si elegís un club que ya está en otro cruce, se intercambian. La llave sigue este orden.</p></div></div>
      <ol class="po-l">${P.map((p, i) => `<li><span class="po-n">${i + 1}</span>${crest(p[0], 26)}${pick(i, 0)}<b class="po-vs">vs</b>${pick(i, 1)}${crest(p[1], 26)}</li>`).join('')}</ol>
      <div class="row po-act"><button class="sm" data-a="po-reset">↺ Por posición</button><button class="sm" data-a="po-rand">🎲 Sortear</button><span class="sp"></span><button class="pri" data-a="po-ok">✔ Confirmar cruces</button></div></section>`;
  }
  const curPick = () => { const T = C.arg.T, st = T.stages[T.si]; return st && st.pick ? { T, st } : null; };
  const setPick = P => { const x = curPick(); if (x) Tn.pickConfirm(x.T, x.st, P, true); tvGo(); };
  I['po-p'] = el => { const x = curPick(); if (!x) return; const P = x.st.pickPairs.map(p => p.slice()), i = +el.dataset.i, k = +el.dataset.s, v = el.value, was = P[i][k]; P.forEach(p => p.forEach((y, j) => { if (y === v) p[j] = was; })); P[i][k] = v; setPick(P); };
  A['po-reset'] = () => { const x = curPick(); if (x) setPick(Tn.orderPairs(x.st.teams)); };
  A['po-rand'] = () => { const x = curPick(); if (x) setPick(C.rnd.shuffle(x.st.teams).reduce((r, id, i) => (i % 2 ? r[r.length - 1].push(id) : r.push([id]), r), [])); };
  A['po-ok'] = () => { const x = curPick(); if (!x) return; Tn.pickConfirm(x.T, x.st, x.st.pickPairs); C.toast('✔ Cruces confirmados: ¡a jugar el playoff!'); tvGo(); };
  /** Partido de una llave: el primero sin jugar o, si ya se jugaron, la ida */
  C.tieMatch = (T, id) => { for (const st of T.stages) { if (st.type !== 'ko') continue; const t = st.rounds.flatMap(r => r.ties).find(x => x.id === id); if (t) return st.M[t.legs.find(i => !st.M[i].r) || t.legs[0]]; } };
  A['bk-tie'] = el => { const m = C.tieMatch(C.arg.T, el.dataset.tie); if (m) return A['tv-m']({ dataset: { mid: m.id } }); };
  /** Cuántos clasifican de una tabla única */
  function clasificanDe(T, st) { const f = T.cfg.format; return st.tag === 'ap' || st.tag === 'cl' ? 1 : f === 'playoff' || f === 'champions' ? T.cfg.qual : f === 'dividida' ? Math.ceil(st.teams.length / 2) : 0; }
  /** Mejores terceros (o el puesto elegido) de todos los grupos, para resaltarlos */
  function tercerosDe(T, st) { const cf = Object.assign({}, T.cfg, { hl3: Tn.hlCfg(T).hl3 }); let th = null; if (cf.hl3 && cf.hl3.on && st.groups.length > 1) { const k3 = Math.max(0, (cf.hl3.pos || ((cf.advFirst || 1) + 1)) - 1), n3 = cf.hl3.n || cf.advThirds || 0; const best = st.groups.map((g, gi) => Tn.table(st, gi)[k3]).filter(Boolean).sort((a, b) => b.pts - a.pts || b.dif - a.dif || b.gf - a.gf).slice(0, n3); th = { k: k3, ids: new Set(best.map(r => r.id)), color: cf.hl3.color || '#f1c40f' }; } return th; }
  function centerHTML(T, st) {
    const cfg = T.cfg; let h = '';
    if (st.type === 'league' || st.type === 'swiss') {
      const qn = clasificanDe(T, st);
      if (cfg.format === 'apcl' && (st.tag === 'cl' || (T.stages.length > 1 || T.done))) {
        const tabs = ['Apertura', 'Clausura', cfg.annual === false ? null : 'Tabla anual', cfg.avgT === false ? null : 'Promedios']; let tb = C.tv.tab || 0; if (!tabs[tb]) tb = 0;
        const sA = T.stages.find(s => s.tag === 'ap'), sC = T.stages.find(s => s.tag === 'cl');
        h += `<div class="tabs">${tabs.map((x, i) => x ? `<button class="${tb === i ? 'on' : ''}" data-a="tv-tab" data-t="${i}">${x}</button>` : '').join('')}</div>`;
        if (tb === 0) return h + tableHTML(T, sA, Tn.table(sA), 1); if (tb === 1 && sC) return h + tableHTML(T, sC, Tn.table(sC), 1);
        if (tb === 2) return h + tableHTML(T, st, Tn.annualTable(T), 1, null, 'an');
        if (tb === 3) { const rows = Tn.avgTable(T), Z = Tn.zones(T, st, { key: 'av', n: rows.length, champ: false }), zs = (r, i) => { const z = Tn.zoneAt(Z, i, r.id); return z ? `style="background:${esc(z.color)}40;box-shadow:inset 6px 0 0 ${esc(z.color)}"` : ''; }; return h + `<table class="tbl"><tr><th>#</th><th class="l">Club</th><th>PJ</th><th>PTS</th><th>Promedio</th><th>Temp.</th></tr>${rows.map((r, i) => `<tr ${zs(r, i)}><td>${i + 1}</td><td class="l">${crest(r.id)} ${esc(cn(r.id))}</td><td>${r.pj}</td><td>${r.pts}</td><td><b>${r.avg.toFixed(3)}</b></td><td>${r.seasons}</td></tr>`).join('')}</table>${legend(Z)}<button class="sm" data-a="avg-edit" style="margin-top:6px">✏️ Editar promedios de temporadas anteriores</button>`; }
      }
      return tableHTML(T, st, Tn.table(st), qn);
    }
    if (st.tag === 'split') {
      const reg = T.stages.find(x => x.tag === 'reg'), v = C.tv.dv === 'reg' && reg ? 'reg' : 'split';
      h = `<div class="tabs" role="tablist" aria-label="Tabla">${[['split', 'Fase dividida'], ['reg', 'Fase regular']].map(x => `<button role="tab" aria-selected="${v === x[0]}" class="${v === x[0] ? 'on' : ''}" data-a="tv-dv" data-v="${x[0]}">${x[1]}</button>`).join('')}</div>`;
      if (v === 'reg') return h + tableHTML(T, reg, Tn.table(reg), Math.ceil(reg.teams.length / 2));
    }
    if (st.type === 'groups') {
      let extra = ''; const adv = Tn.advOf(T, st), th = tercerosDe(T, st);
      if (adv.advThirds > 0) { const k = adv.advFirst; const rows = st.groups.map((g, gi) => Tn.table(st, gi)[k]).filter(Boolean).sort((a, b) => b.pts - a.pts || b.dif - a.dif || b.gf - a.gf); extra = `<div class="card gcard" style="margin-top:14px"><div class="gname">Mejores ${k + 1}.os puestos (pasan ${adv.advThirds})</div>${tableHTML(T, st, rows, adv.advThirds, null, 'x')}</div>`; }
      return `${h}<div class="groupgrid">${st.groups.map((g, i) => `<div class="card gcard"><div class="gname">${esc(g.name)}</div>${tableHTML(T, st, Tn.table(st, i), adv.advFirst, null, null, st.tag === 'groups2' ? null : th)}</div>`).join('')}</div>${extra}`;
    }
    if (st.type === 'ko') return (st.pick && T.stages[T.si] === st ? pickHTML(T, st) : '') + bracketHTML(T, st);
    if (st.type === 'de') {
      const rs = Tn.deRounds(st); const col = br => rs.filter(r => r.nodes[0].br === br).map(r => `<div style="min-width:190px"><div class="b c sm-t" style="margin-bottom:6px">${esc(r.name)}</div>${r.nodes.map(nd => { const M = nd.mid && st.M[nd.mid]; if (!M) return `<div class="mini mut sm-t" style="margin-bottom:8px">${nd.done ? 'Bye' : 'Por definir'}</div>`; const w = M.r ? (M.r.w === 'h' ? M.h : M.a) : null; const row = (x, g) => `<div class="row" style="gap:5px;${w && w !== x ? 'opacity:.5' : w === x ? 'font-weight:800' : ''}">${crest(x, 18)}<span class="nowrap" style="flex:1">${esc(cn(x))}</span><b>${M.r ? g : ''}</b></div>`; return `<div class="mini" style="margin-bottom:8px">${row(M.h, M.r && M.r.hg)}${row(M.a, M.r && M.r.ag)}</div>`; }).join('')}</div>`).join('');
      return `<div class="b">Llave de ganadores</div><div style="display:flex;gap:12px;overflow:auto;padding-bottom:6px">${col('W')}</div><div class="b" style="margin-top:8px">Llave de perdedores</div><div style="display:flex;gap:12px;overflow:auto;padding-bottom:6px">${col('L')}</div><div class="b" style="margin-top:8px">Final</div><div style="display:flex;gap:12px">${col('F')}</div>`;
    }
    return '';
  }
  /** Partes del visor de torneo, para armar la pantalla común o la de las copas internacionales. ro = solo lectura */
  C.tvParts = function (T, ro) {
    const si = Math.min(C.tv.si, T.stages.length - 1), st = T.stages[si];
    const dec = Tn.decisive(T); 
    const cal = C.calInfo(T), mine = cal && cal.mine, nm = nextOf(T), calT = mine ? cal.txt : '';
    const right = mine && cal.done ? `<div class="card c col" style="align-items:center">${calT}<b>${esc(cal.comp.name)}: tramo completo</b><button class="pri" data-a="cal-next" style="width:100%">📅 Próximo evento del calendario</button><button class="sm" data-a="tv-back-sys" data-id="${T.sys}" style="width:100%">← Salir al campeonato</button></div>`
      : T.done ? `<div class="card c col nx-win" style="align-items:center">${calT}<div>${C.trophyIcon(Tn.trophyOf(T), 52)}</div>${(G => Tn.multiChamp(T) ? `${honorsHTML(G)}<div class="mut">Campeones de ${esc(T.name)} ${esc(T.season)}</div>` : `<b style="font-size:20px">${esc(cn(T.champion))}</b>${crest(T.champion, 90)}<div class="mut">Campeón de ${esc(T.name)} ${esc(T.season)}</div>`)(Tn.champGroups(T))}<div class="row"><span class="pill">🥈 ${esc(T.runner ? cn(T.runner) : '—')}</span><span class="pill">🥉 ${esc(T.third ? cn(T.third) : '—')}</span></div>${T.mvp ? `<div class="pill">⭐ MVP: ${esc(T.mvp.n)} (${esc(T.mvp.c)})</div>` : ''}<button class="sm" data-a="tv-party">🎉 Festejar</button>${T.sys || T.intl ? '' : '<button class="pri sm" data-a="tv-next" style="width:100%">▶ Simular temporada siguiente</button>'}</div>`
      : !nm && (T.stages[T.si] || {}).pick ? `<div class="card c col nx" style="align-items:center"><span style="font-size:34px" aria-hidden="true">✋</span><b>Faltan los cruces del playoff</b><div class="mut sm-t">Ármalos en el panel del centro y confirmá para seguir jugando.</div></div>`
      : nm && !ro ? `<div class="card c col nx" style="align-items:center">${calT}<div class="b sm-t mut nx-h">PRÓXIMO PARTIDO · ${esc(roundNames(T, nm.st)[nm.ri])}</div><div class="nx-m"><div class="nx-t">${crest(nm.M.h, 64)}<b>${esc(cn(nm.M.h))}</b></div><span class="mut">VS</span><div class="nx-t">${crest(nm.M.a, 64)}<b>${esc(cn(nm.M.a))}</b></div></div>
        <div class="nx-c"><div class="b sm-t" style="margin-top:6px">Velocidad:</div><div class="row" style="justify-content:center">${C.speedSelect(C.curSpeed(), 'data-c="tv-spd"')}</div><button class="pri" data-a="tv-sim" style="width:100%">▶ Simular partido</button>
        <hr style="width:100%;border:none;border-top:1px solid var(--ln)"><button class="sm" data-a="tv-round" style="width:100%">⏩ Simular fecha</button><button class="sm" data-a="tv-live" style="width:100%">📺 Fecha en vivo</button>${dec.length >= 2 && !nm.ok ? `<button class="sm" data-a="tv-split" style="width:100%">🔀 Pantalla dividida: ${dec.length} partidos definen el título</button>` : ''}<button class="sm" data-a="tv-all" style="width:100%">⏭️ Simular el torneo completo</button></div></div>` : '<div class="card mut">Sin partidos pendientes.</div>';
    const stk = C.tv.stat || 'goles'; const sf = C.tv.sf = C.tv.sf || { club: '', cat: '', nat: '' };
    const natOf = x => x.nat || ((C.club(x.c) || { players: [] }).players.find(p => p.name === x.n) || {}).nat || '';
    const all = (Tn.leaders(T, 1e6)[stk] || []); const pool = Object.values(T.stats);
    const clubsIn = T.teams.filter(id => C.club(id)); const catsIn = [...new Set(clubsIn.map(id => C.club(id).catId))].map(id => C.cat(id)).filter(Boolean); const natsIn = [...new Set(pool.map(natOf).filter(Boolean))].sort((a, b) => C.natName(a).localeCompare(C.natName(b)));
    const passes = x => (!sf.club || x.c === sf.club) && (!sf.cat || (C.club(x.c) || {}).catId === sf.cat) && (!sf.nat || natOf(x) === sf.nat) && C.ageOk(T, x, sf), rowsAll = all.filter(passes);
    C.tv.rank = k => Tn.rank(T.stats, k).filter(passes);
    const fsel = (k, ph, opts) => `<select data-i="sf" data-k="${k}"><option value="">${ph}</option>${opts.map(o => `<option value="${o[0]}" ${sf[k] === o[0] ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`;
    const statsHTML = `<div class="card" style="margin-top:16px"><div class="row" style="gap:6px;flex-wrap:wrap"><h3 style="margin:0">📊 Estadísticas</h3><span class="sp"></span>${T.intl ? '' : C.bansBtn}${rowsAll.length ? '<button class="sm" data-a="tv-st-img" title="Exportar esta tabla como imagen">🖼️ Exportar tabla</button>' : ''}<button class="sm ic" data-a="tv-hist" title="Historial de este torneo">⏱️</button></div><div class="tabs" style="margin-top:8px">${Tn.STATS.map(x => `<button class="${stk === x.k ? 'on' : ''}" data-a="tv-stat" data-k="${x.k}">${x.ic} ${x.n}</button>`).join('')}</div>
      <div class="row" style="gap:6px;flex-wrap:wrap;margin:6px 0">${fsel('club', 'Todos los clubes', clubsIn.map(id => [id, cn(id)]))}${fsel('cat', 'Todas las categorías', catsIn.map(c => [c.id, c.name]))}${fsel('nat', 'Todas las nacionalidades', natsIn.map(n => [n, C.flag(n) + ' ' + C.natName(n)]))}${C.ageCtl(sf)}${sf.club || sf.cat || sf.nat || sf.av ? '<button class="sm" data-a="sf-clear">Quitar filtros</button>' : ''}<span class="mut sm-t">${rowsAll.length} jugadores</span></div>
      ${rowsAll.length ? `<div class="statscroll"><table class="tbl"><tr><th>#</th><th class="l">Jugador</th><th>🏳️</th><th class="l">Club</th><th>${Tn.STATS.find(x => x.k === stk).col}</th></tr>${rowsAll.map((x, i) => `<tr><td style="width:26px">${i + 1}</td><td class="l nowrap">${C.plBtn(x.n, x.pid, x.c)} <span class="pill sm-t">${x.pos}</span></td><td title="${esc(C.natName(natOf(x)))}">${natOf(x) ? C.flagH(natOf(x)) : ''}</td><td class="l nowrap">${crest(x.c, 18)} ${esc(cn(x.c))}</td><td><b>${x.sub || x.v}</b></td></tr>`).join('')}</table></div>` : '<div class="mut sm-t" style="padding:10px">Sin datos aún</div>'}</div>`;
    const xi = T.done ? Tn.bestXI(T) : null;
    return { cal, right, stats: statsHTML,
      stages: T.stages.length > 1 ? `<div class="tabs">${T.stages.map((s, i) => `<button class="${i === si ? 'on' : ''}" data-a="tv-stage" data-i="${i}">${esc(s.name)}</button>`).join('')}</div>` : '',
      fixtures: `<div>${fixturesHTML(T, st)}<button class="sm" data-a="tv-rd-img" title="Exportar los resultados de esta fecha como imagen" style="width:100%;margin-top:8px">🖼️ Exportar resultados</button></div>`, center: `<div class="row" style="justify-content:flex-end;margin-bottom:6px"><button class="sm" data-a="tv-zoom">${C.tv.zoom ? '🗗 Minimizar' : '🔍 Zoom'}</button></div>${centerHTML(T, st)}`,
      xi: xi ? `<div class="card" style="margin-top:12px"><div class="row"><b>🌟 Mejor 11 del campeonato</b><span class="sp"></span><button class="sm" data-a="tv-xi-img">🖼️ Exportar</button></div><div class="grid g3" style="margin-top:8px">${C.POS.map(p => `<div><div class="mut sm-t">${p}</div>${xi[p].map(x => `<div class="row">${crest(x.c, 20)} ${C.plBtn(x.n, x.pid, x.c)} <span class="mut sm-t">${(x.rt / x.rn).toFixed(1)}</span></div>`).join('')}</div>`).join('')}</div></div>` : '' };
  };
  C.tvInit = T => { if (C.tv.tid !== T.id) C.tv = { tid: T.id, si: T.si, ri: null, tab: 0 }; };
  S.tview = arg => {
    const T = arg.T; C.tvInit(T);
    if (T.draw && !T.draw.done) return { html: '<div id="drawbox"></div>', after: () => drawCeremony(T) }; if (C.skin()) return C.skin().tview(T);
    const p = C.tvParts(T), W = C.web, sec = C.tv.sec || 'fix', back = `<button ${W.back(T)}>← ${T.sys ? 'Campeonato' : T.fr ? 'Giras' : 'Torneos'}</button>`, fr = T.fr && (C.db.giraT || []).find(x => x.id === T.fr);
    const body = { fix: () => `${p.stages}<div class="grid tv3"><div class="card">${p.fixtures}</div><div class="card ${C.tv.zoom ? 'zoomed' : ''}">${p.center}</div><div>${p.right}</div></div>`, eq: () => p.stats + p.xi, camp: () => W.champs(T), tool: () => `<div class="card"><h3>Herramientas</h3>${W.tools(T)}</div>` };
    return `${fr && fr.bg ? `<div class="fr-bg" style="background-image:url('${esc(fr.bg)}')" aria-hidden="true"></div>` : ''}<div class="top">${back}<h2>${fr ? C.compBadge({ logo: fr.logo, trophyImg: fr.cfg.trophyImg, name: T.name }, 34) : (Tn.FORMATS.find(f => f.id === T.cfg.format) || {}).i || ''} ${esc(T.name)} ${seasonSel(T)}</h2><span class="sp"></span>${C.coinsHTML()}</div>
    ${W.tabs(W.secs(T), sec, 'tabs tv-tabs')}${W.cal(p)}${(body[sec] || body.fix)()}`;
  };

  I.sf = el => { C.tv.sf = C.tv.sf || {}; C.tv.sf[el.dataset.k] = el.value; tvGo(); };
  A['sf-clear'] = () => { C.tv.sf = { club: '', cat: '', nat: '', av: '', aop: '<' }; tvGo(); };
  A['tv-zoom'] = () => { C.tv.zoom = !C.tv.zoom; tvGo(); };
  A['tv-stat'] = el => { C.tv.stat = el.dataset.k; tvGo(); };
  /* ---------- Temporada siguiente ---------- */
  A['tv-next'] = () => {
    const T = C.arg.T; const nx = /^\d+$/.test(T.season) ? String(+T.season + 1) : T.season + ' (2)'; const f = T.cfg.format;
    const canRe = f === 'copa' || (f === 'playoff' && T.cfg.zones > 1) || f === 'copagrupos' || f === 'gruposliguilla' || f === 'dosgrupos'; const mismos = () => T.teams.filter(i => !C.oculto(C.club(i))), arch = T.teams.length - mismos().length; let teams = mismos();
    const ov = C.modal(`<h3>▶ Temporada siguiente${C.xBtn}</h3><p>Se crea <b>${esc(T.name)} ${esc(nx)}</b>.</p>
      <div class="mini"><div class="b sm-t">Clubes</div><div class="row" style="gap:8px"><button class="sm pri" data-a="nx-same" id="nx-b1">Usar los mismos (${teams.length})</button><button class="sm" data-a="nx-pick" id="nx-b2">Elegir otros clubes…</button></div><div class="mut sm-t" id="nx-t">Se usan los mismos clubes${arch ? `, sin ${arch === 1 ? 'el que archivaste' : `los ${arch} que archivaste`}` : ''}.</div></div>
      <label class="row" style="color:var(--tx)"><input type="checkbox" id="nx-age" checked> Envejecer 1 año a los planteles (los veteranos pierden media)</label>
      <label class="row" style="color:var(--tx)"><input type="checkbox" id="nx-pow" checked> Mantener la media de TEAM POWER (la de la temporada que terminó)</label>
      <label class="row" style="color:var(--tx)"><input type="checkbox" id="nx-dyn" ${T.cfg.dynamic ? 'checked' : ''}> Aplicar las estadísticas dinámicas acumuladas (suben o bajan la media según los resultados)</label>
      ${canRe ? `<label class="row" style="color:var(--tx)"><input type="checkbox" id="nx-re" ${T.cfg.reDraw ? 'checked' : ''}> Re-sortear ${f === 'copa' ? 'los cruces' : f === 'playoff' ? 'las zonas' : 'los grupos'} (si no, se repiten los de la temporada anterior)</label>` : ''}
      <div class="row" style="margin-top:10px"><button class="pri" data-a="nx-go">Crear temporada</button></div>`); const { A } = C.local(ov);
    A['nx-same'] = () => { teams = mismos(); $('#nx-t', ov).textContent = 'Se usan los mismos clubes.'; };
    A['nx-pick'] = () => C.pickClubs({ title: 'Clubes de la nueva temporada', multi: true, pre: teams, open: true, onDone: ids => { teams = ids; const t = $('#nx-t', ov); if (t) t.textContent = ids.length + ' clubes elegidos.'; } });
    A['nx-go'] = () => {
      if (teams.length < 2) { C.toast('Elegí al menos 2 clubes'); return; }
      const age = $('#nx-age', ov).checked, pw = $('#nx-pow', ov).checked, dy = $('#nx-dyn', ov).checked, re = canRe ? $('#nx-re', ov).checked : !!T.cfg.reDraw; C.close(ov);
      if (age) teams.forEach(id => { const c = C.club(id); if (c) C.ageClub(c); });
      const cfg = Object.assign(C.deep(T.cfg), { season: nx, teams: teams.slice(), name: T.name, reDraw: re }); delete cfg.keepPairs; delete cfg.keepZones; delete cfg.keepGroups;
      const st0 = T.stages[0];
      if (!re) {
        if (f === 'copa' && st0.rounds[0] && !st0.rounds[0].pre) cfg.keepPairs = st0.rounds[0].ties.map(t => [t.a, t.b]);
        if (f === 'playoff' && st0.type === 'groups') { cfg.keepZones = {}; st0.groups.forEach((g, gi) => g.teams.forEach(c => cfg.keepZones[c] = gi)); }
        if ((f === 'copagrupos' || f === 'gruposliguilla' || f === 'dosgrupos') && st0.type === 'groups') { cfg.keepGroups = {}; st0.groups.forEach((g, gi) => g.teams.forEach(c => cfg.keepGroups[c] = gi)); }
      }
      const N = Tn.create(cfg); if (pw || dy) { const np = Tn.nextPower(T, pw, dy); if (Object.keys(np).length) N.power = np; }
      C.db.tourns.push(N); C.save(); C.go('tview', { T: N });
    };
  };
  /* ---------- TEAM POWER ---------- */
  A['tv-power'] = () => {
    const T = C.arg.T; const ov = C.modal('', 'w'); const { A, I } = C.local(ov);
    const other = id => C.db.tourns.filter(t => t.id !== T.id && t.teams.includes(id));
    const draw = () => {
      $('.md', ov).innerHTML = `<h3>⚡ TEAM POWER — ${esc(T.name)}${C.xBtn}</h3><p class="mut sm-t">Editá la media con la que cada club juega <b>este torneo</b> (no cambia al club del editor). Podés escribir un valor, traer la media del editor o la de otro torneo.</p>
      <div class="row" style="margin-bottom:6px"><button class="sm" data-a="pw-all">↺ Todos con la media del editor</button></div>
      <div style="max-height:60vh;overflow:auto">${T.teams.map(id => { const base = Tn.baseMedia(id), cur = Tn.power(T, id), ot = other(id); return `<div class="row" style="gap:6px;margin:3px 0">${crest(id, 22)}<span class="nowrap" style="flex:1;min-width:120px">${esc(cn(id))}</span><span class="mut sm-t" title="Media en el editor">Editor ${base}</span><input type="number" min="1" max="99" step="0.1" value="${Math.round(cur * 10) / 10}" data-c="pw" data-id="${id}" style="width:76px"><input type="range" min="1" max="100" value="${cur}" data-i="pw-r" data-id="${id}" style="width:90px"><button class="sm" data-a="pw-ed" data-id="${id}" title="Importar del editor de equipos">Editor</button><select data-c="pw-imp" data-id="${id}" style="max-width:190px"><option value="">Importar de otro torneo…</option>${ot.map(t => `<option value="${t.id}">${esc(t.name)} ${esc(t.season)} (${Math.round(Tn.power(t, id))})</option>`).join('')}</select></div>`; }).join('')}</div>`;
    }; draw();
    A['pw-ed'] = e => { Tn.setPower(T, e.dataset.id, null); C.save(); draw(); }; A['pw-all'] = () => { T.power = {}; C.save(); draw(); };
    I.pw = e => { const v = +e.value; if (v > 0) Tn.setPower(T, e.dataset.id, v); e.nextElementSibling.value = v; C.save(); }; I['pw-r'] = e => { const n = e.previousElementSibling; n.value = e.value; I.pw(n); };
    I['pw-imp'] = e => { const t = C.db.tourns.find(x => x.id === e.value); if (t) { Tn.setPower(T, e.dataset.id, Tn.power(t, e.dataset.id)); C.save(); draw(); } };
  };
  A['tv-back-sys'] = el => { const s = C.db.systems.find(x => x.id === el.dataset.id), n = C.arg && C.arg.T && C.arg.T.snum; C.go('lview', { sys: s, past: n && n !== s.season ? n : undefined }); };
  /** Las demás temporadas guardadas del mismo torneo */
  const seasonSel = T => { const L = C.db.tourns.filter(t => !t.intl && (T.comp ? t.sys === T.sys && t.comp === T.comp : !t.sys && t.key === T.key)); return L.length < 2 || T.intl ? `<span class="mut sm-t">${esc(T.season)}</span>` : `<select class="sn-s" data-c="web-season" aria-label="Temporada">${L.reverse().map(t => `<option value="${t.id}" ${t === T ? 'selected' : ''}>${esc(t.season)}</option>`).join('')}</select>`; };
  A['tv-stage'] = el => { C.tv.si = +el.dataset.i; C.tv.ri = null; C.tv.tab = 0; tvGo(); };
  A['tv-tab'] = el => { C.tv.tab = +el.dataset.t; tvGo(); };
  A['tv-rd'] = el => { C.tv.ri += +el.dataset.d; tvGo(); };
  A['tv-party'] = () => { C.serpentinas((C.club(C.arg.T.champion) || {}).colors); };
  const refresh = () => { const T = C.arg.T; C.tv.si = T.si; C.tv.ri = null; C.openT(T); };
  A['tv-m'] = el => {
    const T = C.arg.T, f = Tn.find(T, el.dataset.mid); if (!f) return; const { st, M } = f;
    if (M.r) { C.matchCard(M.h, M.a, M.r, C.matchCtx(T, st, M, M.r)); return; } if (!C.canRun(T)) { C.toast('Este partido todavía no se jugó'); return; }
    if (!Tn.canPlay(T, st, M)) { C.toast(st !== T.stages[T.si] ? 'Esa fase ya terminó' : M.leg === 2 ? 'Primero se juega la ida' : 'Partido por definir'); return; }
    runMatch(T, st, M);
  };
  /* ---------- Clubes que no pueden jugar ---------- */
  /** Cambia un club por otro dentro de un objeto guardado (torneo, sistema o temporada internacional) */
  const swapId = (o, a, b) => { if (!o || typeof o !== 'object') return; for (const k of Object.keys(o)) { if (o[k] === a) o[k] = b; else swapId(o[k], a, b); if (k === a) { o[b] = o[a]; delete o[a]; } } };
  /** Si falta la sede de la final, un club fue borrado o no tiene jugadores, ofrece la solución y devuelve true */
  C.blocked = (T, Ms) => {
    if (!Ms.length) return true; if (C.needVenue(T, Ms[0])) return true; const s = Tn.sysOf(T), squad = id => ((s && s.sq && s.sq[id]) || C.club(id)).players;
    const id = Ms.flatMap(M => [M.h, M.a]).find(x => !C.club(x) || squad(x).length < 7); if (!id) return false; const c = C.club(id), row = Object.values(T.stats).find(x => x.c === id);
    const ov = C.modal(`<h3>⚠️ No se puede simular este partido${C.xBtn}</h3>${c ? `<p><b>${esc(c.name)}</b> tiene ${squad(id).length} jugadores y necesita al menos 7 (lo ideal son 17 o más).</p>` : `<p>Uno de los clubes de <b>${esc(T.name)}</b> fue eliminado o se volvió a importar, y el torneo ya no lo encuentra${row ? ` (jugaba ahí ${esc(row.n)})` : ''}. Elegí qué club ocupa su lugar: conserva sus puntos y resultados.</p>`}
      <div class="row" style="margin-top:12px"><span class="sp"></span>${c ? '<button data-a="bk-edit">✏️ Editar el club</button><button class="pri" data-a="bk-fill">✨ Completar con jugadores</button>' : '<button class="pri" data-a="bk-swap">Elegir club</button>'}</div>`); const { A } = C.local(ov);
    A['bk-edit'] = () => { C.close(ov); C.go('club', id); };
    A['bk-fill'] = () => { const lists = new Set([c.players, squad(id)]), add = C.genSquad(C.clubMedia(c) || 60, [s && s.cant ? { nats: C.natsDe(s.cant) } : { id: 'rio' }], C.R()); lists.forEach(L => { add.slice(0, Math.max(0, 18 - L.length)).forEach(p => L.push(L === c.players ? p : C.deep(p))); }); if (!c.players.some(p => p.pos === 'ARQ')) c.players[0].pos = 'ARQ'; c.starters = []; C.ensureLineup(c); if (s && s.sq && s.sq[id]) C.ensureLineup(Object.assign(s.sq[id], { starters: [], formation: c.formation })); C.save(); C.close(ov); C.toast('Plantel completado'); C.openT(T); };
    A['bk-swap'] = () => C.pickClubs({ title: 'Club que ocupa el lugar', exclude: s ? Tn.clubIds(s).concat(T.teams) : T.teams, onDone: ([n]) => {
      const objs = s ? C.db.tourns.filter(x => x.sys === s.id && Object.values(s.cur).includes(x.id)).concat(s) : [T]; if (T.intl) objs.push((C.db.intl.seasons || []).find(x => x.id === T.intl.y)); if (s && s.sq) delete s.sq[id]; objs.forEach(o => swapId(o, id, n)); C.save(); C.close(ov); C.toast(`${cn(n)} ocupa el lugar`); C.openT(T); } });
    return true;
  };
  function runMatch(T, st, M) { if (C.blocked(T, [M])) return; C.go('match', { setup: Tn.prepare(T, st, M, { susp: C.curSpeed() === 'susp' }), tn: { T, st, M } }); }
  I['tv-spd'] = el => { C.db.set.speed = el.value; if (el.value !== 'susp' && el.value !== 'inst') C.db.set.lastSpd = el.value; C.save(); };
  /** Próximo partido: el del tramo del calendario si hay uno activo en este torneo */
  const nextOf = T => { const c = C.calInfo(T); return c && c.mine ? c.nm || null : Tn.nextMatch(T); }, roundOf = (T, nm) => { const ya = new Set(); /* un partido reprogramado puede dejar a un club con dos en la misma fecha: el segundo se juega después */ return Tn.roundMatches(nm.st, nm.ri).filter(M => Tn.canPlay(T, nm.st, M) && (!nm.ok || nm.ok(M)) && !ya.has(M.h) && !ya.has(M.a) && ya.add(M.h).add(M.a)); };
  A['tv-sim'] = el => { const nm = nextOf(C.arg.T); if (nm) runMatch(C.arg.T, nm.st, nm.M); };
  const playRound = T => { const nm = nextOf(T); if (!nm || C.blocked(T, roundOf(T, nm))) return 0; const st = nm.st; let n = 0, g = 0; while (g++ < 400) { const m = roundOf(T, nm)[0]; if (!m) break; Tn.playInstant(T, st, m); n++; if (T.stages[T.si] !== st) break; } return n; };
  A['tv-round'] = () => { const n = playRound(C.arg.T); if (!n) return; C.toast(`Se simularon ${n} partido${n === 1 ? '' : 's'}`); refresh(); };
  A['tv-all'] = () => C.confirm('¿Simular el campeonato completo al instante?', () => { const T = C.arg.T; let g = 0; while (!T.done && g++ < 5000) { const nm = Tn.nextMatch(T); if (!nm) break; if (C.blocked(T, [nm.M])) { C.save(); return; } Tn.playInstant(T, nm.st, nm.M); } refresh(); }, 'Simular todo', true);
  A['tv-live'] = () => { const T = C.arg.T, nm = nextOf(T); if (!nm) return; const ms = roundOf(T, nm); if (C.blocked(T, ms)) return; multiView(T, nm.st, ms, { live: true }); };
  A['tv-split'] = () => { const T = C.arg.T, dec = Tn.decisive(T), nm = Tn.nextMatch(T); if (!nm) return; if (C.blocked(T, Tn.roundMatches(nm.st, nm.ri).filter(M => Tn.canPlay(T, nm.st, M)))) return; const st = T.stages[T.si]; const others = Tn.roundMatches(st, nm.ri).filter(M => Tn.canPlay(T, st, M) && !dec.some(d => d.id === M.id)); others.forEach(M => Tn.playInstant(T, st, M)); const left = Tn.decisive(T); multiView(T, st, left.length ? left : dec.filter(M => !M.r), { live: false }); };

  /* ---------- Vista múltiple (jornada en vivo / pantalla dividida) ---------- */
  const CON_TABLA = ['league', 'swiss', 'groups'];
  /** En la Copa Intán, los grupos de Fénix y Dione y la fase de liga de Dualits la tabla no se puede ocultar */
  C.tablaFija = (T, st) => !!T.intl && ['intan', 'fenix', 'dione', 'dualits'].includes(T.intl.t) && CON_TABLA.includes(st.type);
  /** La fase con los resultados de este momento: lo que falta terminar cuenta como si acabara así. r = { id del partido: [goles local, goles visitante] } */
  C.faseViva = (st, r) => { const M = Object.assign({}, st.M); for (const id in r) { const [hg, ag] = r[id]; if (M[id] && !M[id].r) M[id] = Object.assign({}, M[id], { r: { hg, ag, w: hg > ag ? 'h' : ag > hg ? 'a' : null } }); } return Object.assign({}, st, { M, viva: true }); };
  /** Una tabla con la zona de cada puesto: [{ id, z }] */
  C.filasViva = (T, st, gi) => { const rows = st.type === 'groups' ? Tn.table(st, gi) : Tn.table(st), th = st.type === 'groups' && st.tag !== 'groups2' ? tercerosDe(T, st) : null, qn = st.type === 'groups' ? Tn.advOf(T, st).advFirst : clasificanDe(T, st), Z = Tn.zones(T, st, { key: Tn.tableKey(T, st, rows), qn, n: rows.length, th, champ: st.type !== 'groups' || !gi }); return { rows, qn, th, L: rows.map((r, i) => { const z = Tn.zoneAt(Z, i, r.id); return { id: r.id, z: z ? z.label : '' }; }) }; };
  /** Qué cambió entre dos momentos de una tabla: puntero nuevo y clubes que entran o salen de cada zona */
  C.cambiosViva = (a, b) => {
    const out = [], era = new Map(a.map(x => [x.id, x.z])); if (a[0] && b[0] && a[0].id !== b[0].id) out.push(['👑', `${cn(b[0].id)} es el nuevo puntero`]);
    b.forEach(x => { const v = era.get(x.id); if (v === x.z || v == null) return; const mal = z => /descenso|^promoción$/i.test(z); if (x.z && x.z !== 'Campeón') out.push(mal(x.z) ? ['🔻', `${cn(x.id)} cae en zona de ${x.z.toLowerCase()}`] : ['🔼', `${cn(x.id)} se mete en ${x.z}`]); else if (v && v !== 'Campeón') out.push(mal(v) ? ['🟢', `${cn(x.id)} sale de la zona de ${v.toLowerCase()}`] : ['🔽', `${cn(x.id)} se queda afuera de ${v}`]); }); return out;
  };
  function multiView(T, st, Ms, o) {
    const ms = Ms.filter(M => !M.r); if (!ms.length) { refresh(); return; }
    const eng = ms.map(M => { const S0 = Tn.prepare(T, st, M, {}); S0.real = C.db.set.realism; S0.susp = false; return { M, m: new C.Match(S0), seen: 0, n: 0 }; });
    const G = st.type === 'groups' ? st.groups : null, gr = M => G.findIndex(g => g.teams.includes(M.h)), dv = T.cfg.format === 'dividida', set = C.db.set; if (G) eng.sort((a, b) => gr(a.M) - gr(b.M));
    const con = CON_TABLA.includes(st.type), fija = C.tablaFija(T, st), V = { stop: false, speed: o.live ? (C.SPD[set.mvSpd] ? set.mvSpd : 'live') : (['susp', 'inst'].includes(C.curSpeed()) ? (set.lastSpd || 'x3') : C.curSpeed()), g: G ? gr(eng[0].M) : 0, av: [], tb: fija || set.mvTab !== false };
    const msPer = () => V.speed === 'live' ? 100 : C.halfMs(V.speed), viva = () => C.faseViva(st, Object.fromEntries(eng.filter(e => !e.M.r).map(e => [e.M.id, [e.m.sc.h, e.m.sc.a]])));
    C.go('multi', { T, title: o.live ? '📺 Fecha en vivo' : '🔀 Los partidos que definen el campeonato' });
    C.live = { stop() { V.stop = true; } }; const raiz = $('.mv-w').parentElement, { A: LA, I: LI } = C.local(raiz);
    /* con tabla, cada gol se compara con cómo estaba antes: de ahí salen los avisos */
    const tablas = f => (G || [0]).map((_, i) => C.filasViva(T, f, i)); let ahora = con ? tablas(viva()) : null;
    const pintaTabla = () => { const b = $('#mvt'); if (!b || !con) return; const x = ahora[V.g], f = viva(); C.morph(b, `${G && C.skin() ? '' : `<h3>${G ? esc(G[V.g].name) : 'Tabla en vivo'}</h3>`}${tableHTML(T, f, x.rows, x.qn, null, null, x.th)}`); };
    const pintaAvisos = () => { const b = $('#mva'), u = $('#mvu'), z = V.av[0]; if (u) u.textContent = z ? `${z.min} ${z.ic} ${z.t}` : ''; if (b) C.morph(b, V.av.slice(0, 60).map(x => `<li class="${x.g ? 'gol' : ''}"><time>${esc(x.min)}</time><span>${x.ic}</span><span>${esc(x.t)}</span></li>`).join('') || '<li class="mut"><span></span><span>Acá salen los goles y los cambios de la tabla.</span></li>'); };
    const arma = () => { const b = $('#mv'); if (!b) return; const L = eng.map((e, k) => [e, k]).filter(x => !G || dv || gr(x[0].M) === V.g);
      b.innerHTML = L.map(([e, k], i) => { const m = e.m, h = dv && G && (!i || gr(L[i - 1][0].M) !== gr(e.M)) ? `<h3>${esc(G[gr(e.M)].name)}</h3>` : ''; return `${h}<div class="mv-m" data-k="${k}"><div class="mv-e">${crest(m.T.h.club.id, 28)}<b>${esc(m.T.h.club.name)}</b></div><div class="mv-r"><b data-r="sc"></b><small data-r="mn"></small></div><div class="mv-e v"><b>${esc(m.T.a.club.name)}</b>${crest(m.T.a.club.id, 28)}</div><div class="mv-g" data-r="gl"></div></div>`; }).join('');
      const t = $('#mvg'); if (t) t.innerHTML = G && G.length > 1 ? G.map((g, i) => `<button class="${i === V.g ? 'on' : ''}" aria-pressed="${i === V.g}" data-a="mv-g" data-i="${i}">${esc(g.name)}</button>`).join('') : ''; };
    const draw = () => { const g = $('#mv'); if (!g) return; if (!g.children.length) arma();
      eng.forEach((e, k) => { const m = e.m, box = g.querySelector(`[data-k="${k}"]`); if (!box) return; const pon = (r, t) => { const n = box.querySelector(`[data-r="${r}"]`); if (n && n.textContent !== t) n.textContent = t; };
        pon('sc', `${m.sc.h} - ${m.sc.a}`); pon('mn', (m.done ? 'Final' : (m.curLab || '')) + (m.pens ? ' · pen ' + m.pens[0] + '-' + m.pens[1] : ''));
        const gl = box.querySelector('[data-r="gl"]'), goals = m.log.filter(x => x.k === 'goal' && !x.annulled); if (gl && gl.dataset.n !== String(goals.length)) { gl.dataset.n = goals.length; gl.innerHTML = goals.length ? ['h', 'a'].map(s => `<div>${goals.filter(x => x.s === s).map(x => `${esc(x.scorer || '')} ${esc(x.min)}`).join('<br>')}</div>`).join('') : ''; } }); };
    /* lo nuevo de este minuto: goles (y goles anulados, que también mueven la tabla) */
    const novedades = () => { let mueve = false, min = '', gol = false;
      eng.forEach(e => { const m = e.m; m.log.slice(e.seen).forEach(x => { if (x.k !== 'goal' || x.annulled) return; gol = true; min = x.min; V.av.unshift({ g: 1, min: x.min, ic: '⚽', t: `${x.scorer || 'Gol'} para ${cn(m.T[x.s].club.id)}. ${m.T.h.club.name} ${m.sc.h}-${m.sc.a} ${m.T.a.club.name}` }); }); e.seen = m.log.length; const n = m.sc.h * 100 + m.sc.a; if (n !== e.n) { e.n = n; mueve = true; min = min || m.curLab || ''; } });
      if (gol && !V.skip) C.Snd.sfx('goal'); if (!mueve) return; if (con) { const n = tablas(viva()); n.forEach((x, i) => C.cambiosViva(ahora[i].L, x.L).forEach(([ic, t]) => V.av.unshift({ min, ic, t: G && G.length > 1 ? `${G[i].name}: ${t}` : t }))); ahora = n; pintaTabla(); } pintaAvisos(); };
    LI['mv-spd'] = el => { V.speed = el.value; if (o.live) set.mvSpd = el.value; else set.speed = set.lastSpd = el.value; C.save(); };
    LA['mv-skip'] = () => { V.skip = true; }; LA['mv-end'] = () => { refresh(); }; LA['mv-g'] = el => { V.g = +el.dataset.i; arma(); draw(); pintaTabla(); };
    const ver = v => { const w = $('.mv-w'); w.dataset.v = v; w.classList.toggle('sin', !con || !V.tb); C.$$('.mv-v button').forEach(b => { const on = b.dataset.v === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); const b = $('[data-a=mv-tb]'); if (b) b.textContent = V.tb ? 'Ocultar la tabla' : 'Mostrar la tabla'; }; LA['mv-v'] = el => ver(el.dataset.v); LA['mv-tb'] = () => { V.tb = set.mvTab = !V.tb; C.save(); ver('p'); };
    $('#mvctl').innerHTML = `<label class="mv-sp">Velocidad <select data-c="mv-spd">${(o.live ? [['live', { n: 'Exprés (10 s)' }]] : []).concat(Object.entries(C.SPD)).map(([k, v]) => `<option value="${k}" ${V.speed === k ? 'selected' : ''}>${v.n}</option>`).join('')}</select></label>${con && !fija ? '<button class="sm" data-a="mv-tb"></button>' : ''}<button class="sm" data-a="mv-skip">⏩ Terminar ya</button>`; C.iconos(raiz);
    arma(); draw(); pintaTabla(); pintaAvisos(); ver('p');
    (async () => {
      C.Snd.sfx('whistle'); let guard = 0;
      while (!V.stop && eng.some(e => !e.m.done) && guard++ < 3000) {
        eng.forEach(e => { if (!e.m.done) { let g = 0; do { if (e.m.suspended) e.m.resume(); e.m.next(); } while (e.m.suspended && g++ < 3); } }); draw(); novedades();
        if (!V.skip) await wait(msPer());
      }
      if (V.stop) return; eng.forEach(e => { e.m.runAll(); }); draw(); novedades();
      eng.forEach(e => { if (!e.M.r) Tn.apply(T, st, e.M, e.m.summary()); }); if (con) { ahora = tablas(st); pintaTabla(); }
      const sc = $('#mvctl'); if (sc) sc.innerHTML = `<button class="pri" data-a="mv-end">Continuar al torneo</button>`; if (T.done && T.champion) C.serpentinas((C.club(T.champion) || {}).colors);
    })();
  }
  S.multi = arg => ({ html: `<div class="top"><h2>${arg.title}</h2><span class="sp"></span><div class="row" id="mvctl"></div></div><div class="mv-w"><div class="seg mv-v" role="group" aria-label="Qué ver">${[['p', 'Partidos'], ['t', 'Tabla'], ['a', 'Avisos']].map(x => `<button data-a="mv-v" data-v="${x[0]}">${x[1]}</button>`).join('')}</div><p class="mv-u" id="mvu" aria-hidden="true"></p><div class="tabs mv-gs" id="mvg"></div><div class="mv-ps" id="mv"></div><section class="card mv-t" id="mvt"></section><section class="card mv-a"><h3>Avisos</h3><ul id="mva" aria-live="polite"></ul></section></div>`, after: () => { } });

  /* ---------- Sorteo en vivo con bolilleros ---------- */
  function drawCeremony(T) {
    const d = T.draw, box = $('#drawbox'); const rib = T.cfg.ribbon || '#e53946'; const isSw = d.type === 'swiss'; if (!d.step) d.step = 0;
    let steps = [], tmr = null; const st0 = T.stages[0];
    if (isSw) {
      // cada bolilla es un club: se sortea de a uno (bombo 1 primero) y se muestran sus rivales 1 x 1
      if (!d.seq) d.seq = d.pots.flatMap(p => C.rnd.shuffle(p));
      const shown = new Set(); d.seq.forEach(cid => { const ps = d.pairs.filter(p => (p[0] === cid || p[1] === cid) && !shown.has(p)); ps.forEach(p => shown.add(p)); steps.push({ y: cid, pot: d.pots.findIndex(z => z.includes(cid)), pairs: ps }); });
    } else steps = d.order.map(o => ({ y: o.cid, pot: o.pot || 0, g: o.g }));
    const potsList = d.pots || [steps.map(s => s.y)];
    const ball = (i, c) => `<span class="ball" data-b="${i}" style="--x:${(Math.random() * 70 - 35) | 0}px;--y:${(Math.random() * 70 - 35) | 0}px;animation-duration:${(1.4 + Math.random() * 1.4).toFixed(1)}s;animation-delay:-${(Math.random() * 3).toFixed(1)}s;background:hsl(${(i * 47) % 360} 70% 55%)">${i + 1}</span>`;
    const render = (reveal, sub) => {
      clearInterval(tmr); const cur = steps[d.step]; const gs = isSw ? null : st0.groups.map(() => []);
      if (!isSw) steps.slice(0, d.step + (reveal ? 1 : 0)).forEach(s => gs[s.g].push(s.y));
      const pot = cur ? potsList[cur.pot] || [] : []; const drawn = new Set(steps.slice(0, d.step).filter(s => s.pot === (cur ? cur.pot : -1)).map(s => s.y)); const left = pot.filter(c => !drawn.has(c));
      const fix = isSw ? steps.slice(0, d.step).flatMap(s => s.pairs).concat(reveal ? cur.pairs.slice(0, sub) : []) : [];
      const doneShowing = isSw && reveal && sub >= cur.pairs.length;
      box.innerHTML = `<div class="top"><h2>🎲 Sorteo — ${esc(T.name)}</h2><span class="sp"></span><button class="sm" data-a="dr-all">Revelar todo</button></div>
      ${cur ? `<div class="card c"><div class="mut">${isSw ? `Fixture de los clubes del Bombo ${cur.pot + 1} · quedan ${left.length} bolillas` : `Bombo ${cur.pot + 1} · quedan ${left.length}`}</div>
        <div class="drumrow"><div class="drum" id="drum"><div class="drum-in">${left.map((c, i) => ball(i, c)).join('')}</div><div class="drum-hand">✋</div></div>
        <div class="reveal" id="reveal">${reveal ? `<div class="rb-crest">${crest(cur.y, 84)}</div><div class="ribbon" style="background:${rib}">${esc(cn(cur.y))}</div><div class="mut" style="margin-top:6px">${isSw ? `Se muestran los rivales de ${esc(cn(cur.y))}${cur.pairs.length ? '' : ' (ya salieron todos en sorteos anteriores)'}` : '→ ' + esc(st0.groups[cur.g].name)}</div>` : '<div class="mut" style="padding:30px 0;max-width:260px">' + (window.clsNative ? 'Deslizá el dedo' : 'Mové el mouse') + ' rápido dentro del bolillero para girar las bolillas; despacio se frenan y podés ' + (window.clsNative ? 'tocar' : 'hacer clic en') + ' una para sacarla.</div>'}</div></div>
        ${reveal && (!isSw || doneShowing) ? '<button class="pri" data-a="dr-next">Continuar ▶</button>' : ''}</div>` : '<div class="card c b">¡Sorteo terminado!</div>'}
      ${isSw ? `<div class="card" style="margin-top:10px"><b>Fixture sorteado (${fix.length} de ${d.pairs.length} partidos)</b><div class="grid g3" style="margin-top:6px">${fix.map(p => `<div class="row sm-t">${crest(p[0], 18)} ${esc(cn(p[0]))} <b>vs</b> ${crest(p[1], 18)} ${esc(cn(p[1]))}</div>`).join('')}</div></div>`
        : `<div class="groupgrid" style="margin-top:10px">${st0.groups.map((g, i) => `<div class="card gcard"><div class="gname">${esc(g.name)}</div>${gs[i].map(id => `<div class="row">${crest(id, 20)} ${esc(cn(id))}</div>`).join('')}</div>`).join('')}</div>`}
      ${!cur ? '<div class="row" style="margin-top:12px;justify-content:center"><button class="pri" data-a="dr-done">Comenzar el torneo</button></div>' : ''}`;
      const dr = $('#drum', box);
      if (dr && !reveal) {
        // las bolillas solo giran si el mouse se mueve rápido; con movimiento lento se detienen
        let lx = 0, ly = 0, lt = 0, off = null;
        dr.addEventListener('mousemove', e => { const t = performance.now(), dt = Math.max(1, t - lt); const v = lt ? Math.hypot(e.clientX - lx, e.clientY - ly) / dt : 0; lx = e.clientX; ly = e.clientY; lt = t; if (v > 0.9) { dr.classList.add('mix'); clearTimeout(off); off = setTimeout(() => dr.classList.remove('mix'), 120); } });
        dr.addEventListener('mouseleave', () => { dr.classList.remove('mix'); lt = 0; });
        dr.addEventListener('click', e => { const b = e.target.closest('.ball'); if (!b) return; C.Snd.sfx('draw'); dr.classList.remove('mix'); b.classList.add('pick'); setTimeout(() => { if (isSw) { let k = 0; render(true, 0); if (cur.pairs.length) tmr = setInterval(() => { k++; render(true, k); }, 900); } else render(true); }, 450); });
      }
    };
    A['dr-next'] = () => { clearInterval(tmr); d.step++; C.save(); render(false); };
    A['dr-all'] = () => { clearInterval(tmr); d.step = steps.length; render(false); };
    A['dr-done'] = () => { clearInterval(tmr); d.done = true; C.save(); C.openT(T); };
    render(false);
  }

  /* ---------- Edición de promedios previos ---------- */
  A['avg-edit'] = () => {
    const T = C.arg.T; C.db.avgHist[T.key] = C.db.avgHist[T.key] || {};
    C.modal(`<h3>Promedios: temporadas anteriores${C.xBtn}</h3><p class="mut sm-t">Puntos y partidos acumulados de las 3 temporadas previas.</p><table class="tbl"><tr><th class="l">Club</th><th>PTS</th><th>PJ</th></tr>${T.teams.map(id => { const s = Tn.avgPrev(T, id).reduce((a, x) => ({ pts: a.pts + x.pts, pj: a.pj + x.pj }), { pts: 0, pj: 0 }); return `<tr><td class="l">${crest(id)} ${esc(cn(id))}</td><td><input type="number" min="0" value="${s.pts}" style="width:70px" data-c="avg" data-id="${id}" data-k="pts"></td><td><input type="number" min="0" value="${s.pj}" style="width:70px" data-c="avg" data-id="${id}" data-k="pj"></td></tr>`; }).join('')}</table>`, 'w', () => tvGo());
  };
  I.avg = el => { const T = C.arg.T, h = C.db.avgHist[T.key]; const own = T.honors ? (h[el.dataset.id] || []).slice(-1) : [], cur = Tn.avgPrev(T, el.dataset.id).reduce((a, x) => ({ pts: a.pts + x.pts, pj: a.pj + x.pj }), { pts: 0, pj: 0 }); cur[el.dataset.k] = Math.max(0, +el.value || 0); h[el.dataset.id] = [cur].concat(own); C.save(); };

  /* ---------- Historia ---------- */
  A['tv-hist'] = () => histPanel(C.arg.T);
  /** Número con el que se ordena una temporada: “2025/26” → 2025; null si no tiene. Las de un sistema sin año (“T3”) van después de los años: lo que se carga a mano es anterior */
  C.seasonN = x => { const t = String(x == null ? '' : x), m = /\d+/.exec(t); return m ? +m[0] + (/^T\d+$/.test(t.trim()) ? 1e6 : 0) : null; };
  /** Campeones de un torneo en el orden elegido (hist.ord): [{ x, i }], i = lugar en la lista guardada. Sin orden elegido salen como se cargaron, al revés si rev */
  C.champRows = (key, rev) => {
    const H = C.db.hist[key] || { champs: [] }, L = H.champs.map((x, i) => ({ x, i, n: C.seasonN(x.season) })), d = H.ord === 'new' ? -1 : 1; if (!H.ord) return rev ? L.reverse() : L;
    return L.sort((a, b) => (a.n == null) - (b.n == null) || d * ((a.n - b.n) || (a.i - b.i)));
  };
  C.champOrd = (key, act) => { const H = C.db.hist[key]; return H && H.champs.length ? `<label class="h-ord">Orden <select data-c="${act || 'hist-ord'}" data-k="${esc(key)}">${[['', 'Como se cargaron'], ['new', 'Más nuevas primero'], ['old', 'Más antiguas primero']].map(o => `<option value="${o[0]}" ${(H.ord || '') === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select></label>` : ''; };
  const setOrd = e => { const H = C.db.hist[e.dataset.k]; if (e.value) H.ord = e.value; else delete H.ord; C.save(); }; I['hist-ord'] = e => { setOrd(e); C.go(C.scr, C.arg); };
  const cByName = nm => { const c = C.db.clubs.find(x => x.name === nm); return c ? c.id : null; };
  function histPanel(T) {
    const key = T.key, name = T.name, s = Tn.sysOf(T), own = s ? [...Tn.clubIds(s)] : T.teams, cr = (id, z) => C.club(id) ? crest(id, z) : ''; let tab = 0, dirty = false; const H = C.db.hist[key] = C.db.hist[key] || { champs: [], mvps: [] }, tro = Tn.trophyByKey(key); const ov = C.modal('', 'w', () => { if (dirty && C.scr === 'tview') C.go(C.scr, C.arg); }), save = () => { dirty = true; C.save(); }; const { A, I } = C.local(ov);
    const d = () => {
      let body = '';
      if (tab === 0) body = `${C.champOrd(key, 'hc-ord')}<table class="tbl"><tr><th>Temporada</th><th class="l">Campeón</th><th class="l">Subcampeón</th><th class="l">Tercero</th><th></th></tr>${C.champRows(key).map(({ x, i }) => `<tr>${['season', 'champ', 'runner', 'third'].map(k => { const at = `data-c="hc" data-i="${i}" data-k="${k}" style="width:100%"`; return `<td class="c">${k === 'season' ? `<div>${C.trophyIcon(tro, 22)}</div><input value="${esc(x[k] || '')}" ${at}>` : `<span class="hc-cr">${cr(k === 'champ' && x.cid || cByName(x[k]), 22)}</span>${k === 'champ' && x.kind ? `<div class="mut sm-t">${esc(x.kind)}</div>` : ''}${C.clubInput(x[k], at + ` aria-label="${{ champ: 'Campeón', runner: 'Subcampeón', third: 'Tercero' }[k]}"`)}`}</td>`; }).join('')}<td><button class="sm dng" data-a="hc-del" data-i="${i}">✕</button></td></tr>`).join('') || '<tr><td colspan="5" class="mut">Sin campeones registrados.</td></tr>'}</table><button class="sm pri" data-a="hc-add" style="margin-top:8px">+ Agregar torneo pasado</button><p class="mut sm-t" style="margin:8px 0 0">Al escribir un club aparece la lista: con Tab o Enter se pone el marcado, y con la flecha ves todos. Si no existe, queda el nombre que escribiste, sin escudo.</p>`;
      else if (tab === 1) { const m = {}; H.champs.forEach(x => { if (x.champ) { const e = m[x.champ] = m[x.champ] || { n: 0, y: [], cid: x.cid }; e.n++; e.y.push(x.season + (x.kind ? ' (' + x.kind + ')' : '')); } }); body = `<table class="tbl pal"><tr><th class="l">Club</th><th class="r">Trofeos</th></tr>${Object.entries(m).sort((a, b) => b[1].n - a[1].n).map(([k, v]) => `<tr><td class="l"><span class="row" style="gap:8px;flex-wrap:nowrap">${cr(v.cid || cByName(k), 24)} <b>${esc(k)}</b></span></td><td class="r"><span class="trophies" tabindex="0">${C.trophyIcon(tro, 20).repeat(Math.min(v.n, 12))}${v.n > 12 ? '+' + (v.n - 12) : ''} <b>${v.n}</b><span class="tip">${v.y.map(esc).join('<br>')}</span></span></td></tr>`).join('') || '<tr><td class="mut">—</td></tr>'}</table><div class="mut sm-t">Pasa el mouse sobre los trofeos para ver los años.</div>`; }
      else if (tab === 2) body = `<table class="tbl"><tr><th>Temporada</th><th class="l">Jugador</th><th class="l">Club</th><th></th></tr>${H.mvps.map((x, i) => `<tr>${['season', 'n', 'c'].map(k => `<td><input value="${esc(x[k] || '')}" data-c="hm" data-i="${i}" data-k="${k}" style="width:100%"></td>`).join('')}<td><button class="sm dng" data-a="hm-del" data-i="${i}">✕</button></td></tr>`).join('') || '<tr><td colspan="4" class="mut">Sin MVPs registrados.</td></tr>'}</table><button class="sm pri" data-a="hm-add" style="margin-top:8px">+ Agregar MVP</button>`;
      else { const p = {}; H.champs.forEach(x => { [[x.champ, 0], [x.runner, 1], [x.third, 2]].forEach(([n, k]) => { if (n) (p[n] = p[n] || [0, 0, 0])[k]++; }); }); body = `<table class="tbl"><tr><th class="l">Club</th><th>🥇</th><th>🥈</th><th>🥉</th></tr>${Object.entries(p).sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1] || b[1][2] - a[1][2]).map(([k, v]) => `<tr><td class="l">${esc(k)}</td><td>${v[0]}</td><td>${v[1]}</td><td>${v[2]}</td></tr>`).join('') || '<tr><td class="mut">—</td></tr>'}</table>`; }
      $('.md', ov).innerHTML = `<h3>🕒 Historia de ${esc(name)}${C.xBtn}</h3><div class="tabs">${['🏆 Campeones', '🎖️ Palmarés', '⭐ MVPs', '🥇 Podios'].map((x, i) => `<button class="${tab === i ? 'on' : ''}" data-a="hs-tab" data-t="${i}">${x}</button>`).join('')}</div>${body}`;
    }; d(); C.clubAuto(ov, own); I['hc-ord'] = e => { setOrd(e); dirty = true; d(); };
    A['hs-tab'] = e => { tab = +e.dataset.t; d(); }; A['hc-add'] = () => { H.champs.push(Object.assign({ season: '', champ: '', runner: '', third: '', man: 1 }, s ? { sys: s.id } : {})); save(); d(); }; A['hc-del'] = e => { H.champs.splice(+e.dataset.i, 1); save(); d(); };
    A['hm-add'] = () => { H.mvps.push({ season: '', n: '', c: '' }); C.save(); d(); }; A['hm-del'] = e => { H.mvps.splice(+e.dataset.i, 1); C.save(); d(); };
    I.hc = e => {
      const x = H.champs[+e.dataset.i], k = e.dataset.k; if (!x) return; if (!x.man && !x.auto) x[x.cid ? 'auto' : 'man'] = 1; /* antes de tocar cid: distingue lo cargado a mano de lo que registró el juego */
      if (k !== 'season') { const p = C.club(e.dataset.cid), c = p && p.name === e.value ? p : C.clubByName(e.value, own); if (c) e.value = c.name; e.closest('td').querySelector('.hc-cr').innerHTML = c ? crest(c.id, 22) : ''; if (k === 'champ') { if (c) x.cid = c.id; else delete x.cid; } }
      x[k] = e.value; save();
    }; I.hm = e => { H.mvps[+e.dataset.i][e.dataset.k] = e.value; C.save(); };
  }

  /* ================= Campeonato libre ================= */
  S.lmenu = () => `<div class="top"><button data-a="back">← Inicio</button><h2>🛡️ Campeonato libre</h2><span class="sp"></span>${C.coinsHTML()}<button class="pri" data-a="ls-new">+ Crear campeonato</button></div>
    <p class="mut">Combiná formatos: ligas con ascensos, descensos y promociones, o torneos que clasifican a otros.</p>
    <div class="grid g2">${C.db.systems.map(s => `<div class="card col"><div class="row"><b style="font-size:17px">${esc(s.name)}</b><span class="pill">Temporada ${s.season}</span></div><div class="mut sm-t">${s.comps.length} competiciones · ${s.links.length} vínculos</div><div class="row"><button class="sm" data-a="ls-open" data-id="${s.id}">Abrir</button><button class="sm" data-a="ls-edit" data-id="${s.id}">✏️ Editar</button><button class="sm" data-a="ls-exp" data-id="${s.id}">⬆️ Formato</button><button class="sm" data-a="ls-uni" data-id="${s.id}" title="Todo el campeonato en un archivo: competiciones, formatos, clubes, planteles y escudos">⬆️ Universo completo</button><button class="sm dng" data-a="ls-del" data-id="${s.id}">🗑️</button></div></div>`).join('') || '<div class="card mut">Todavía no hay campeonatos.</div>'}</div>
    <div class="row" style="margin-top:12px"><button class="sm" data-a="ls-imp">⬇️ Importar formato</button><button class="sm" data-a="lu-imp">⬇️ Importar universo completo</button>${C.papelBtn()}</div>`;
  A['ls-new'] = () => { const s = Tn.sysNew('Mi campeonato'); Tn.sysComp(s, { name: 'Primera División' }); Tn.sysComp(s, { name: 'Segunda División' }); s.comps.forEach(c => Object.assign(c.cfg, defaults('liga', {}))); C.db.systems.push(s); C.save(); C.go('lcreate', { sys: s }); };
  A['ls-open'] = el => C.go('lview', { sys: C.db.systems.find(s => s.id === el.dataset.id) });
  /** Editar un sistema: el editor de siempre o el mapa. Los dos trabajan sobre el mismo sistema */
  A['ls-edit'] = el => {
    const id = el.dataset.id, s = C.db.systems.find(x => x.id === id), op = (a, ic, t, p) => `<button class="mp-ch" data-a="${a}" data-id="${id}"><span>${ic}</span><b>${t}</b><small>${p}</small></button>`;
    C.modal(`<h3>✏️ Editar ${esc(s.name)}${C.xBtn}</h3><div class="mp-chs">${op('ls-trad', '📋', 'Modo tradicional', 'El editor de siempre: una lista con todas las competiciones, sus vínculos y los extras del campeonato.')}${op('ls-map', '🗺️', 'Modo mapa', 'Las competiciones como logos en un mapa, conectadas con flechas que podés dibujar y editar.')}</div><p class="mut sm-t" style="margin:12px 0 0">Los dos muestran y cambian el mismo campeonato. Podés pasar de uno al otro cuando quieras.</p>`);
  };
  A['ls-trad'] = el => { C.close(el.closest('.ov')); C.go('lcreate', { sys: C.db.systems.find(s => s.id === el.dataset.id) }); }; A['ls-map'] = el => { C.close(el.closest('.ov')); C.go('lmap', { sys: C.db.systems.find(s => s.id === el.dataset.id) }); };
  A['ls-del'] = el => { const s = C.db.systems.find(x => x.id === el.dataset.id); if (s) C.confirm(`¿Eliminar “${s.name}” con sus torneos? Queda 30 días en la papelera.`, () => { C.tira('camp', s.name, () => { C.db.tourns = C.db.tourns.filter(t => t.sys !== s.id); C.db.systems = C.db.systems.filter(x => x !== s); }); C.go('lmenu'); }, 'Eliminar'); };
  A['ls-exp'] = el => { const s = C.deep(C.db.systems.find(x => x.id === el.dataset.id)); s.comps.forEach(c => c.teams = []); s.cur = {}; s.history = []; s.season = 1; s.promo = s.promPick = null; ['fold', 'ev', 'galas', 'pica', 'picaH', 'pide', 'asamH', 'epoca', 'gems', 'rama'].forEach(k => delete s[k]); if (s.intT) s.intT.won = {}; C.download(`sistema-${s.name}.json`, { type: 'cls-system', sys: s }); };
  A['ls-imp'] = () => C.pickFile('.json', txt => { try { const d = JSON.parse(txt); if (d.type !== 'cls-system') throw 0; const s = d.sys, m = {}; s.id = C.uid(); s.comps.forEach(c => { const o = c.id; c.id = C.uid(); m[o] = c.id; }); s.links.forEach(l => { l.from = m[l.from]; l.to = m[l.to]; if (m[l.fb]) l.fb = m[l.fb]; if (l.id) l.id = C.uid(); }); if (s.map) s.map = { pos: Object.fromEntries(Object.entries(s.map.pos || {}).filter(x => m[x[0]]).map(([k, v]) => [m[k], v])) }; Tn.fixLinks(s); s.fold = {}; C.db.systems.push(s); C.save(); C.go('lcreate', { sys: s }); } catch (e) { C.toast('Archivo inválido'); } }, true);
  const TROPHIES = C.TROPHIES = ['🏆', '🥇', '🏅', '👑', '⭐', '🎖️', '🥈', '🔱'], PRIZES = C.PRIZES = [['champ', 'Campeón'], ['p2', '2º'], ['p3', '3º'], ['base', 'Base por participar'], ['asc', 'Ascenso'], ['clas', 'Clasificar']];
  const opt = (v, cur, l) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`;
  const chk = (c, k, on, l) => `<label class="row" style="color:var(--tx)"><input type="checkbox" data-c="${c}" data-k="${k}" ${on ? 'checked' : ''}> ${l}</label>`;
  /** Partes de la tarjeta de una competición. El editor tradicional las muestra juntas y el mapa, en pestañas */
  function compParts(s, c) {
    return {
      name: `<input data-c="lc-name" aria-label="Nombre de la competición" data-id="${c.id}" value="${esc(c.name)}" style="flex:1">`,
      fmt: `<label>Formato</label><select data-c="cfg" data-o="lc:${s.id}:${c.id}" data-k="format" data-t="s" style="width:100%">${Tn.FORMATS.map(f => opt(f.id, c.cfg.format, f.i + ' ' + f.n)).join('')}</select>
      ${c.cfg.format === 'playoff' ? `<div class="row dg-p"><span class="mut sm-t">Como en</span><button class="sm" data-a="lc-bn" data-id="${c.id}" title="Dos zonas, final entre los primeros por el ascenso y reducido por el segundo">🇦🇷 B Nacional</button></div>` : ''}${optsHTML(c.cfg, `lc:${s.id}:${c.id}`, c.mode === 'links' ? Tn.compSize(s, c) : c.teams.length)}`,
      tags: `<input placeholder="Etiquetas (ej: liga, copa)" value="${esc(c.tags || '')}" data-c="cx-tags" data-id="${c.id}" style="flex:1;min-width:120px">`,
      logo: `<button class="sm" data-a="cx-logo" data-id="${c.id}">${c.logo ? '🖼️ Cambiar logo' : '🖼️ Logo del torneo'}</button>${c.logo ? `<button class="sm" data-a="cx-nologo" data-id="${c.id}">✕</button>` : ''}
        <select data-c="cx-trophy" data-id="${c.id}" title="Trofeo">${TROPHIES.map(e => opt(e, c.trophy || '🏆', e)).join('')}</select><button class="sm" data-a="cx-trimg" data-id="${c.id}">${c.trophyImg ? '🏆 Cambiar imagen de trofeo' : '🏆 Subir imagen de trofeo'}</button>
        <button class="sm" data-a="cx-hl" data-id="${c.id}">🎨 Resaltar posiciones</button>`,
      imp: `<label class="sm-t mut" title="Los clubes grandes le dan menos atención a las competiciones poco importantes">Importancia <select data-c="cx-imp" data-id="${c.id}">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => opt(n, c.imp || 5, n)).join('')}</select></label>`,
      palm: `<label class="row" style="color:var(--tx);margin:6px 0 0"><input type="checkbox" data-c="cx-palm" data-id="${c.id}" ${c.palm !== false ? 'checked' : ''}> ${C.trophyIcon({ img: c.trophyImg, emoji: c.trophy }, 20)} Los títulos se suman al palmarés de los clubes</label>`,
      qual: c.mode === 'links' ? `<label class="row" style="color:var(--tx);margin:4px 0"><input type="checkbox" data-c="cx-mq" data-id="${c.id}" ${c.manualQual ? 'checked' : ''}> No definir clasificados: los elijo yo cuando llegue el momento</label><div class="mut sm-t">Los clasificados se definen al terminar los torneos de los que dependen.</div>` : '',
      clubs: `<label>Clubes (${c.teams.length})</label><div class="row" style="gap:4px">${c.teams.slice(0, 8).map(id => crest(id, 20)).join('')}${c.teams.length > 8 ? `<span class="mut sm-t">+${c.teams.length - 8}</span>` : ''}</div>${(X => X.length ? `<div class="card sm-t" style="border-color:#ffb347;margin:8px 0;padding:10px">⚠ ${X.length} ${X.length > 1 ? 'clubes son' : 'club es'} de ${esc(C.catsDe(X.map(x => x.id)))}, pero el resto del campeonato usa ${esc(C.catsDe(X.map(x => x.tw)))}, donde hay ${X.length > 1 ? 'otros iguales' : 'otro igual'}. <button class="sm" data-a="lc-tw" data-id="${c.id}">Usar los de ${esc(C.catsDe(X.map(x => x.tw)))}</button></div>` : '')(C.ajenos(s, c.teams))}<div class="row" style="margin-top:6px"><button class="sm pri" data-a="lc-teams" data-id="${c.id}">Elegir clubes</button><select data-c="lc-mode" data-id="${c.id}" title="Origen de los participantes">${opt('fixed', c.mode, 'Participantes + clasificados')}${opt('links', c.mode, 'Solo clasificados por vínculos')}</select></div>`
    };
  }
  /** Tarjeta de una competición dentro del editor de sistemas */
  function compCard(s, c) {
    const P = compParts(s, c);
    return `<details class="card cmp" ${C.fold(s, 'e:' + c.id)}><summary>${C.compBadge(c, 30)}<span class="cmp-n"><b>${esc(c.name)}</b><small>${(Tn.FORMATS.find(f => f.id === c.cfg.format) || {}).n} · ${c.mode === 'links' ? Tn.compSize(s, c) + ' clasificados' : c.teams.length + ' clubes'}</small></span>${C.CHEV}</summary><div class="cmp-b"><div class="row">${P.name}<button class="sm" data-a="lc-dup" data-id="${c.id}" title="Crea otra competición con este mismo formato, sin clubes" aria-label="Duplicar el formato de esta competición">⧉ Duplicar</button><button class="sm dng" data-a="lc-del" data-id="${c.id}" aria-label="Quitar competición">🗑️</button></div>
      ${P.fmt}
      <div class="mini" style="margin:6px 0"><div class="row" style="gap:6px;flex-wrap:wrap">${P.tags}
        ${P.logo}${P.imp}</div>
        ${P.palm}
        ${P.qual}</div>
      ${P.clubs}</div></details>`;
  }
  const LT = { desc: ['Descenso directo', '▼'], asc: ['Ascenso directo', '▲'], redu: ['Reducido', '🎯'], prom: ['Promoción', '🔀'], clas: ['Clasificación a una copa', '🎟️'] };
  const plu = (n, a, b) => n === 1 ? a : b, posTxt = P => P.length === 1 ? 'el puesto ' + P[0] : 'los puestos ' + Tn.fmtPos(P);
  /** Tarjeta de un vínculo. A la izquierda de dónde salen los clubes y a la derecha adónde van. PM = Tn.posMap(s) */
  function linkRow(s, l, i, PM, mp) {
    const K = id => s.comps.find(c => c.id === id) || s.comps[0], up = K(l.from), lo = K(l.to), t = l.type, pm = PM.get(l) || { U: [], L: [] }, d = k => `data-c="lk" data-i="${i}" data-k="${k}"`, cp = l.fmt !== 'liga';
    const field = (l1, h) => `<label class="lk-f"><span>${l1}</span>${h}</label>`, pickOf = (k, L, cur) => `<select ${d(k)}>${L.map(o => opt(o[0], cur, o[1])).join('')}</select>`, comp = (k, l1) => field(l1, pickOf(k, s.comps.map(c => [c.id, c.name]), l[k]));
    const table = (c, k, l1) => c.cfg.format !== 'apcl' ? '' : field(l1 || 'Según la tabla', pickOf(k, (k === 'refL' ? [] : [['', t === 'clas' ? 'Clasificación final (el campeón primero)' : `La de los descensos (${c.cfg.relBase === 'avg' ? 'promedios' : 'tabla anual'})`]]).concat(Tn.REFS.slice(1)), l[k] || (k === 'refL' ? 'an' : '')));
    /* siempre se ven los puestos concretos, también los automáticos */
    const pos = (c, k, R, l1) => { const own = Tn.parsePos(l[k]), n = Tn.compSize(s, c), over = own && n && own[own.length - 1] > n; return field(l1 || 'Puestos', `<input data-c="lk-pos" data-i="${i}" data-k="${k}" value="${esc(own ? Tn.fmtPos(own) : Tn.fmtPos(R))}" placeholder="${k === 'posU' ? (l.n > 1 && t !== 'redu' ? `los ${l.n} últimos` : 'el último') : '1-4, 7'}" autocomplete="off" spellcheck="false">${mp ? `<button class="sm lk-sp" data-a="mp-pos" data-i="${i}" data-k="${k}">Seleccionar posiciones</button>` : ''}${over ? `<small class="bad">${esc(c.name)} tiene ${n} clubes</small>` : ''}`); };
    const by = (c, r) => c.cfg.format === 'apcl' && r ? ` (${(Tn.REFS.find(x => x[0] === r) || ['', ''])[1].toLowerCase()})` : '', ru = by(up, l.refU || (up.cfg.relBase === 'avg' ? 'av' : 'an')), rl = by(lo, l.refL || 'an'), U = `<b>${esc(up.name)}</b>`, D = `<b>${esc(lo.name)}</b>`, uT = pm.U.length ? posTxt(pm.U) : l.n > 1 && t !== 'redu' ? `los ${l.n} últimos` : 'el último', many = (P, a, b) => plu(P.length || l.n, a, b);
    const V = {
      desc: () => ({ a: comp('from', 'Bajan de') + table(up, 'refU') + pos(up, 'posU', pm.U), m: C.mvIc(false), b: comp('to', 'Van a'), say: `${many(pm.U, 'Desciende', 'Descienden')} ${uT} de ${U}${ru} a ${D}.` }),
      asc: () => ({ a: comp('to', 'Suben de') + table(lo, 'refL') + pos(lo, 'posL', pm.L), m: C.mvIc(true), b: comp('from', 'Van a'), say: `${many(pm.L, 'Asciende', 'Ascienden')} ${posTxt(pm.L)} de ${D}${rl} a ${U}.` }),
      redu: () => ({
        a: comp('to', 'Lo juegan clubes de') + table(lo, 'refL') + pos(lo, 'posL', pm.L), m: C.mvIc(true), b: comp('from', 'Por un lugar en') + field('El ganador', pickOf('dest', [['asc', 'Asciende directo'], ['prom', 'Juega una promoción']], l.dest || 'asc')) + (l.dest === 'prom' ? table(up, 'refU', 'Rival según') + pos(up, 'posU', pm.U, 'Contra el puesto') : ''),
        o: `<div class="lk-o">${field('Formato', pickOf('fmt', [['copa', 'Copa: mata-mata'], ['liga', 'Liguilla: todos contra todos']], cp ? 'copa' : 'liga'))}${field(cp ? 'Cada cruce' : 'Partidos', pickOf('legs', cp ? [[1, 'Partido único'], [2, 'Ida y vuelta']] : [[1, 'Una rueda'], [2, 'Ida y vuelta']], l.legs || 1))}</div>`,
        say: `${posTxt(pm.L).replace('el p', 'El p').replace('los p', 'Los p')} de ${D}${rl} juegan ${cp ? 'un mata-mata' : 'una liguilla'}. ${l.dest === 'prom' ? `El ganador enfrenta a ida y vuelta al club que termine en ${uT.replace(/^el /, 'el ')} de ${U}${ru}: si gana, cambian de división.` : `El ganador asciende a ${U}.`}${cp && pm.L.length > 2 && pm.L.length & (pm.L.length - 1) ? ' Como no son 4, 8 o 16, los mejores esperan en la ronda siguiente.' : ''}`
      }),
      prom: () => ({
        a: comp('from', 'Defiende') + table(up, 'refU') + pos(up, 'posU', pm.U), m: '<b class="lk-vs">vs</b>', b: comp('to', 'Quiere subir') + table(lo, 'refL') + pos(lo, 'posL', pm.L),
        o: `<div class="lk-o"><label class="lk-ck"><input type="checkbox" data-c="lk-man" data-i="${i}" ${l.man ? 'checked' : ''}> Elijo a mano qué clubes la juegan cuando termine la temporada</label></div>`,
        say: `${uT.replace(/^./, x => x.toUpperCase())} de ${U}${ru} ${many(pm.U, 'defiende', 'defienden')} la categoría contra ${posTxt(pm.L)} de ${D}${rl}, a ida y vuelta.${Tn.parsePos(l.posU) && Tn.parsePos(l.posL) && pm.U.length !== pm.L.length ? ` <span class="bad">Elegiste ${pm.U.length} arriba y ${pm.L.length} abajo: se juegan ${Math.min(pm.U.length, pm.L.length)}.</span>` : ''}`
      }),
      clas: () => {
        const P = Tn.clasPos(l), feeds = s.links.filter(x => x.type === 'clas' && x.to === l.to), imp = c => c.imp || 5, top = feeds.map(x => K(x.from)).sort((a, b) => imp(b) - imp(a))[0], others = [...new Set(feeds.map(x => x.from))].filter(id => id !== l.from).map(K), fb = l.fb || 'top';
        const why = { top: `Hoy el torneo más importante que clasifica a ${D} es <b>${esc(top.name)}</b> (importancia ${imp(top)}): entra su mejor club no clasificado${Tn.isCup(top) ? ', es decir, el que llegó más lejos' : ''}. La importancia se elige en la tarjeta de cada competición.`, same: `Entra el club que sigue después de los puestos elegidos en <b>${esc(up.name)}</b>.`, none: `Nadie ocupa el lugar: ${D} se juega con un club menos.` }[fb] || `Entra el mejor club no clasificado de <b>${esc(K(fb).name)}</b>.`;
        return { a: comp('from', 'Salen de') + table(up, 'refU') + pos(up, 'pos', P), m: '<span class="lk-go" aria-hidden="true">→</span>', b: comp('to', 'Juegan'), say: `${plu(P.length, 'Clasifica', 'Clasifican')} a ${D} ${posTxt(P)} de ${U}${by(up, l.refU)}.`,
          o: `<details class="lk-fb" ${C.fold(s, 'fb:' + (l.id || i), false)}><summary>${C.CHEV}<span>En caso de que este cupo haya sido ocupado…</span></summary><div><p>Pasa cuando un club ya clasificó a ${D} por otro vínculo. Su segundo lugar lo toma:</p>${pickOf('fb', [['top', 'El mejor no clasificado del torneo más importante'], ['same', 'El siguiente de ' + up.name]].concat(others.map(c => [c.id, 'El mejor no clasificado de ' + c.name]), [['none', 'Nadie: queda vacante']]), fb)}<p>${why}${feeds.length < 2 ? ' Por ahora ningún otro vínculo clasifica a esta copa, así que no hace falta.' : ''}</p></div></details>` };
      }
    }[t]();
    const say = up === lo ? '<span class="bad">Elegí dos competiciones distintas.</span>' : V.say, [ta, tb] = mp ? [`<div class="card lk lk-${t}"><div class="lk-h">`, ['</div>', '</div>']] : [`<details class="card lk lk-${t}" ${C.fold(s, 'lk:' + l.id)}><summary class="lk-h" title="Minimizar o abrir">${C.CHEV}`, ['</summary>', '</details>']];
    return `${ta}${mp ? `<b>${LT[t][1]} ${LT[t][0]}</b>` : `<select ${d('type')} aria-label="Tipo de vínculo">${Object.entries(LT).map(([k, v]) => opt(k, t, v[1] + ' ' + v[0])).join('')}</select><span class="lk-min">${say}</span>`}<span class="sp"></span><button class="sm" data-a="${mp ? 'mp-ldel' : 'lk-del'}" data-i="${i}" aria-label="Quitar vínculo" title="Quitar vínculo">✕</button>${tb[0]}
      <div class="lk-b"><div class="lk-s">${V.a}</div><div class="lk-m">${V.m}</div><div class="lk-s">${V.b}</div></div>${t === 'clas' ? '' : V.o || ''}
      <p class="lk-say">${say}</p>${t === 'clas' ? V.o : ''}${tb[1]}`;
  }
  /** Vínculos agrupados: un bloque por cada par de divisiones, con el balance de lugares, y uno por cada copa */
  function linksHTML(s) {
    s.links.forEach(l => { if (!l.id) l.id = C.uid(); }); const PM = Tn.posMap(s), G = new Map(), K = id => s.comps.find(c => c.id === id) || { name: '?' }, size = c => c.cfg ? Tn.compSize(s, c) : 0; s.links.forEach((l, i) => { const k = l.type === 'clas' ? 'c|' + l.to : l.from + '|' + l.to; (G.get(k) || G.set(k, []).get(k)).push([l, i]); });
    const order = Object.keys(LT), head = (k, L) => {
      if (k[0] === 'c' && k[1] === '|') { const c = K(L[0][0].to), n = L.reduce((t, x) => t + Tn.clasPos(x[0]).length, 0); return `<summary class="lkg-h">${C.CHEV}${C.compBadge(c, 28)}<h4>Clasificados a ${esc(c.name)}</h4><span class="lkg-b">${n} ${plu(n, 'lugar', 'lugares')}</span></summary>`; }
      const a = K(L[0][0].from), b = K(L[0][0].to), sum = (t, f) => L.filter(x => x[0].type === t && (!f || f(x[0]))).reduce((r, x) => r + f1(x[0]), 0), f1 = l => l.type === 'redu' ? 1 : Math.max(PM.get(l).U.length, PM.get(l).L.length) || l.n, dn = sum('desc'), up = sum('asc'), re = sum('redu', l => l.dest !== 'prom'), gap = dn - up - re, na = size(a), nb = size(b);
      return `<summary class="lkg-h">${C.CHEV}${C.compBadge(a, 28)}${C.compBadge(b, 28)}<h4>${esc(a.name)} y ${esc(b.name)}</h4>${dn || up || re ? `<span class="lkg-b ${gap ? 'no' : 'ok'}">${plu(dn, 'Baja', 'Bajan')} ${dn} · ${plu(up + re, 'sube', 'suben')} ${up + re}${re ? ` (${re} por reducido)` : ''}</span>` : ''}${gap ? `<p class="lkg-w">${na && nb ? `Cada temporada ${esc(a.name)} pasaría de ${na} a ${na - gap} clubes y ${esc(b.name)} de ${nb} a ${nb + gap}.` : 'Las divisiones cambiarían de tamaño cada temporada.'} ${gap > 0 ? `Agregá ${gap} ${plu(gap, 'ascenso', 'ascensos')} o un reducido` : `Agregá ${-gap} ${plu(-gap, 'descenso', 'descensos')}`} para equilibrarlas.</p>` : ''}</summary>`;
    };
    return `<div class="row"><h3>Vínculos entre competiciones</h3><span class="sp"></span>${s.links.length ? '<button class="sm" data-a="lk-fold">Minimizar todos</button><button class="sm" data-a="lk-fold" data-o="1">Abrir todos</button>' : ''}</div><p class="mut sm-t lkg-i">Los puestos se escriben sueltos, por tramos o combinados: <code>10</code>, <code>10-13</code>, <code>10, 15</code>. Si borrás el campo, vuelven a calcularse solos.</p>
      ${[...G].map(([k, L]) => `<details class="lkg" ${C.fold(s, 'lg:' + k)}>${head(k, L)}${L.sort((a, b) => order.indexOf(a[0].type) - order.indexOf(b[0].type)).map(([l, i]) => linkRow(s, l, i, PM)).join('')}</details>`).join('') || '<div class="lkg-e">Todavía no hay vínculos. Conecta dos divisiones con ascensos y descensos, o hacé que una liga clasifique a una copa.</div>'}
      <div class="lk-add" role="group" aria-label="Agregar un vínculo">${order.map(t => `<button data-a="lk-add" data-t="${t}">${t === 'desc' || t === 'asc' ? C.mvIc(t === 'asc') : LT[t][1]} ${LT[t][0]}</button>`).join('')}</div>`;
  }
  /** Filas de cada competición en “Clubes y categorías” y en los premios */
  function tagRows(c) { const cats = C.db.cats, L = [c.tagLink || {}].concat(c.tagMore || []); return `<div class="sy-c"><b>${esc(c.name)}</b><div>${L.map((lk, n) => { const cat = C.cat(lk.catId), d = `data-id="${c.id}" data-n="${n}"`, de = `${esc(c.name)}${n ? ', vínculo ' + (n + 1) : ''}`; return `<div class="row" style="gap:6px;margin:4px 0;flex-wrap:wrap"><select data-c="sy-cat" ${d} aria-label="Categoría de ${de}"><option value="">Sin categoría</option>${cats.map(k => opt(k.id, lk.catId, k.name)).join('')}</select><select data-c="sy-tag" ${d} aria-label="Etiqueta primaria de ${de}"><option value="">Cualquier división</option>${(cat ? cat.tags : []).map(t => opt(t.id, lk.tagId, t.name)).join('')}</select><select data-c="sy-tag2" ${d} aria-label="Etiqueta secundaria de ${de}" ${cat && C.tagsOf(cat, true).length ? '' : 'disabled title="Esta categoría no tiene etiquetas secundarias"'}><option value="">Sin etiqueta secundaria</option>${C.tagsOf(cat, true).map(t => opt(t.id, lk.tagId2, '🏷️ ' + t.name)).join('')}</select>${n ? `<button class="sm ic" data-a="sy-del" ${d} aria-label="Quitar esta categoría" title="Quitar esta categoría">✕</button>` : ''}</div>`; }).join('')}${(c.tagLink || {}).catId ? `<button class="sm" data-a="sy-add" data-id="${c.id}">+ Otra categoría</button>` : ''}</div></div>`; }
  function prizeRow(c) { const pz = c.prize || {}; return `<div class="pz-r"><b>${C.compBadge(c, 24)} ${esc(c.name)}</b><div>${PRIZES.map(([k, l]) => `<label>${l}<input type="number" step="0.1" min="0" value="${pz[k] != null ? pz[k] : ''}" placeholder="auto" data-c="sy-pz" data-id="${c.id}" data-k="${k}"></label>`).join('')}</div></div>`; }
  function syncCard(s) {
    const cats = C.db.cats;
    return `<div class="card" style="margin-top:12px"><h3>🔗 Vínculo con “Clubes y categorías”</h3>
      <label class="row" style="color:var(--tx)"><input type="checkbox" data-c="sy-sync" ${s.sync ? 'checked' : ''}> Sincronizar con el editor de equipos al cerrar cada temporada (etiquetas, planteles y estadísticas)</label>
      <p class="mut sm-t">Cada competencia puede asociarse a una o más categorías, cada una con su división (etiqueta primaria) y su etiqueta secundaria. Al cerrar la temporada, el club que ya está en una de esas categorías se queda en ella y toma su división; si asciende o desciende a una competencia de otra categoría de este campeonato, pasa a ella. Los clubes de categorías que el campeonato no usa se quedan siempre en la suya. Con “Cualquier división” el club conserva la que tiene. Los planteles y estadísticas del campeonato se copian al editor.</p>
      ${s.comps.map(tagRows).join('')}
      <hr style="border:none;border-top:1px solid var(--ln)"><label class="row" style="color:var(--tx)"><input type="checkbox" data-c="sy-eco" ${s.eco ? 'checked' : ''}> <b>Sistema de economía y canteranos</b> (finanzas, sponsors, potencial, juveniles, ojeadores, lesiones, presidentes, crisis)</label>
      ${s.eco ? `<p class="mut sm-t">Activo: los clubes de este campeonato muestran 💰 Finanzas, 🧒 Cantera y 🏛️ Presidente en su perfil, y el campeonato suma “Economía y fichajes”. Los premios por competencia se configuran acá abajo.</p>
      ${C.ecoSetup(s)}
      <div class="pz-h"><div><b>Premios por competencia</b><span class="mut sm-t">En millones. Vacío = automático</span></div><button data-a="pz-cal">🎯 Calibrar premios</button></div>${s.comps.map(prizeRow).join('')}` : ''}
    </div>`;
  }
  /** País de la liga y de dónde salen los canteranos. Sin país, cada club sigue el origen de su plantel */
  function canteraCard(s) {
    const L = Object.entries(s.cant || {}), t = L.reduce((a, x) => a + x[1], 0);
    return `<div class="card ct-c" style="margin-top:8px"><b>🌎 País y canteras</b>
      <p class="mut sm-t">Los juveniles que aparezcan en este campeonato salen de los países que elijas, según el porcentaje de cada uno. Los jugadores que ya existen no cambian.</p>
      <label for="ct-p">País de la liga</label><select id="ct-p" data-c="ct-pais" style="width:100%;max-width:340px"><option value="">Sin definir: según el plantel de cada club</option>${C.natSorted(s.pais)}</select>
      ${L.length ? `<div class="ct-l" role="group" aria-label="Países de los canteranos">${L.map(([k, v]) => `<div class="ct-r"><select data-c="ct-n" data-k="${k}" aria-label="País de los canteranos">${C.natSorted(k)}</select><input type="number" min="1" max="100" value="${v}" data-c="ct-v" data-k="${k}" aria-label="Porcentaje de ${esc(C.natName(k))}"><span>%</span><button class="sm ic" data-a="ct-del" data-k="${k}" ${L.length > 1 ? '' : 'disabled'} aria-label="Quitar ${esc(C.natName(k))}" title="Quitar">✕</button></div>`).join('')}</div>
      <div class="row"><button class="sm" data-a="ct-add">+ País</button><button class="sm" data-a="ct-rep">↺ Porcentajes propuestos</button><span class="sm-t ${t === 100 ? 'mut' : 'b'}" role="status">${t === 100 ? 'Suman 100 %' : `Suman ${t} %: se reparten en proporción`}</span></div>` : ''}</div>`;
  }
  I['ct-pais'] = el => { const s = SYS(); if (el.value) { s.pais = el.value; s.cant = C.canteraDe(s.pais); } else { delete s.pais; delete s.cant; } C.save(); C.reEd(); };
  I['ct-v'] = el => { SYS().cant[el.dataset.k] = C.clamp(Math.round(+el.value) || 1, 1, 100); C.save(); C.reEd(); };
  I['ct-n'] = el => { const s = SYS(), k = el.dataset.k, n = el.value; if (s.cant[n]) C.toast(`${C.natName(n)} ya está en la lista`); else s.cant = Object.fromEntries(Object.entries(s.cant).map(([q, v]) => [q === k ? n : q, v])); C.save(); C.reEd(); };
  A['ct-del'] = el => { delete SYS().cant[el.dataset.k]; C.save(); C.reEd(); };
  A['ct-rep'] = () => { const s = SYS(); s.cant = C.canteraDe(s.pais); C.save(); C.reEd(); };
  A['ct-add'] = () => { const w = SYS().cant, n = ['UY', 'PY', 'CO', 'BR', 'AR', 'ES'].concat(Object.keys(C.COUNTRIES)).find(k => !w[k]); if (n) w[n] = 5; C.save(); C.reEd(); };
  S.lcreate = arg => {
    const s = arg.sys;
    return `<div class="top"><button data-a="go" data-s="lmenu">← Campeonatos</button><h2>🛡️ Crear campeonato libre</h2><span class="sp"></span><button data-a="ls-map" data-id="${s.id}">🗺️ Modo mapa</button><button class="pri" data-a="ls-save">💾 Guardar y abrir</button></div>
    <div class="card"><div class="row" style="align-items:flex-end;gap:14px"><div style="flex:1;min-width:220px;max-width:420px"><label>Nombre del campeonato</label><input data-c="ls-name" value="${esc(s.name)}" style="width:100%"></div><div><label>Año de la temporada ${s.season}</label><input type="number" min="1" max="99999" data-c="ls-year" value="${s.year || ''}" placeholder="sin año" style="width:120px"></div></div>
      <p class="mut sm-t" style="margin:6px 0 0">Con un año cargado, las temporadas se llaman por su año (2324, 2325…) y avanzan solas al cerrar cada una.</p>
      <label class="row" style="margin:8px 0 0;color:var(--tx)"><input type="checkbox" ${s.dynamic ? 'checked' : ''} data-c="ls-dyn"> Estadísticas dinámicas: cada jugador sube o baja según su temporada y la de su club. Vale para todo el campeonato; la intensidad se elige en Ajustes (ahora ${Math.round(Tn.dynK() * 100)}%)</label></div>
    ${canteraCard(s)}
    <div class="card" style="margin-top:8px"><b>Extras del campeonato</b>
      ${chk('sx', 'market', s.market, 'Ofertas automáticas del simulador en el mercado de pases al final de la temporada')}
      ${chk('sx', 'retire', s.retire, 'Retiros al final de la temporada (reemplazo de veteranos por juveniles)')}
      ${chk('sx', 'manualProm', s.manualProm !== false, 'Simular las promociones y los reducidos a mano (si no, se resuelven solos)')}
      ${chk('sx', 'fatiga', s.fatiga !== false, 'Cansancio entre partidos: sube con los minutos y la intensidad, baja con los días de descanso (los jóvenes se recuperan antes) y pesa en el rendimiento y las lesiones. Los DT rotan por eso')}
      <div class="b sm-t" style="margin-top:10px">Un mundo con historia</div>
      ${chk('sx', 'vivos', s.vivos, 'Clásicos vivos: la intensidad de cada rivalidad sube con las finales, las goleadas, los descensos y los pases polémicos, y baja con el tiempo. También pueden nacer clásicos. Sin marcar, valen siempre las rivalidades de cada club')}
      ${chk('sx', 'asam', s.asam, 'Asamblea de reglas: cada tanto la liga propone un cambio de reglamento y vos lo aprobás o lo rechazás antes de empezar la temporada')}
      <label class="row mut sm-t" style="margin:0 0 0 26px">Propone un cambio cada <input type="number" min="1" max="20" value="${s.asamC || 3}" data-c="as-c" style="width:64px"> temporadas</label>
      <div class="b sm-t" style="margin-top:10px">Gestión automática <span class="mut" style="font-weight:400">(usa el sistema de economía)</span></div>
      ${chk('sx', 'autoSpon', s.autoSpon, 'Los contratos con las marcas se gestionan automáticamente')}
      ${chk('sx', 'autoFree', s.autoFree, 'Los jugadores libres firman contratos automáticamente')}
      ${chk('sx', 'autoAcad', s.autoAcad, 'Las canteras se gestionan automáticamente: los clubes invierten, contratan ojeadores y suben juveniles')}
      <div class="b sm-t" style="margin-top:10px">Datos</div>
      ${chk('sx', 'archive', s.archive, 'Archivar las temporadas viejas: de los partidos de hace más de 3 temporadas se guarda solo el resultado (tablas y estadísticas quedan completas)')}
      <div class="mut sm-t">Los cambios de plantel de mercado y retiros quedan dentro de este campeonato y no tocan los planteles de “Clubes y categorías”, salvo que actives la sincronización.</div></div>
    <div class="row"><h3>Competiciones</h3>${s.comps.length > 1 ? '<button class="sm" data-a="lc-order">↕️ Ordenar torneos</button>' : ''}</div><div class="grid comps-g">${s.comps.map(c => compCard(s, c)).join('')}</div>
    <button class="sm" data-a="lc-add" style="margin-top:8px">+ Competición</button>
    ${linksHTML(s)}
    ${syncCard(s)}`;
  };
  const SYS = () => C.arg.sys;
  C.ed = { compParts, linkRow, tagRows, prizeRow, LT, init: (s, l) => lkInit(s, l), cfg: () => defaults('liga', {}) };
  /** Puestos escritos a mano en un vínculo: se ordenan y fijan la cantidad de clubes */
  I['lk-pos'] = el => {
    const l = SYS().links[+el.dataset.i], P = Tn.parsePos(el.value); if (el.value.trim() && !P) C.toast('Escribí puestos como 10, 10-13 o 10, 15'); l[el.dataset.k] = P ? Tn.fmtPos(P) : ''; if (P) l.n = P.length; C.save(); C.reEd();
  };
  I['ls-dyn'] = el => { SYS().dynamic = el.checked; C.save(); };
  I['ls-name'] = el => { SYS().name = el.value; C.save(); };
  I['ls-year'] = el => { Tn.sysSetYear(SYS(), +el.value || null); C.save(); };
  I['lc-name'] = el => { SYS().comps.find(c => c.id === el.dataset.id).name = el.value; C.save(); };
  I['lc-mode'] = el => { SYS().comps.find(c => c.id === el.dataset.id).mode = el.value; C.save(); };
  /** Valores de arranque de un vínculo según su tipo */
  const lkInit = (s, l) => { ['posU', 'posL', 'pos', 'dest', 'fmt', 'legs', 'man', 'fb', 'refU', 'refL'].forEach(k => delete l[k]); l.n = { desc: 2, asc: 2, clas: 4 }[l.type] || 1; if (l.type === 'redu') { Object.assign(l, { dest: 'asc', fmt: 'copa', legs: 1 }); l.posL = Tn.fmtPos(Tn.posMap(s).get(l).L); } return l; };
  I.lk = el => {
    const s = SYS(), l = s.links[+el.dataset.i], k = el.dataset.k; l[k] = k === 'legs' ? +el.value : el.value; if (k === 'type') lkInit(s, l); if (k === 'from' && l.type === 'clas') l.refU = ''; s.promPick = null;
    C.save(); C.reEd();
  };
  I['lk-man'] = el => { SYS().links[+el.dataset.i].man = el.checked; C.save(); };
  I['cx-palm'] = el => { SYS().comps.find(c => c.id === el.dataset.id).palm = el.checked; C.save(); };
  A['lc-add'] = () => { const c = Tn.sysComp(SYS(), { name: 'Nueva competición' }); Object.assign(c.cfg, defaults('liga', {})); C.save(); C.reEd(); };
  /** Otra competición con el mismo formato y estilo, sin los clubes ni nada que dependa de ellos (cruces, grupos o zonas a mano) */
  A['lc-dup'] = el => {
    const s = SYS(), i = s.comps.findIndex(x => x.id === el.dataset.id), c = s.comps[i]; if (!c) return; const cfg = C.deep(c.cfg);
    ['manualPairs', 'prePairs', 'groupManual', 'zoneManual', 'zoneAssign', 'dePairs', 'keepPairs', 'keepZones', 'keepGroups', 'potsManual', 'xsrc', 'teams', 'rounds'].forEach(k => delete cfg[k]);
    const n = Object.assign(C.deep(Object.fromEntries(['hl', 'hl4', 'hl3', 'imp', 'palm', 'trophy', 'trophyImg', 'logo', 'tags'].filter(k => c[k] != null).map(k => [k, c[k]]))), { id: C.uid(), name: c.name + ' (copia)', cfg, teams: [], mode: 'fixed' });
    s.comps.splice(i + 1, 0, n); C.save(); C.reEd(); C.toast(`⧉ “${n.name}” creada con el formato de ${c.name}. Elegí sus clubes.`, 3500);
    const card = C.$(`[data-a="lc-dup"][data-id="${n.id}"]`); if (card) { const d = card.closest('details'); if (d) { d.open = true; d.classList.add('new'); d.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } }
  };
  /** Formato de la B Nacional: 2 zonas, los primeros juegan la final por el ascenso y el que la pierde entra al reducido con los que siguen (del 2.º al 8.º de cada zona) */
  A['lc-bn'] = el => {
    const s = SYS(), i = s.comps.findIndex(x => x.id === el.dataset.id), c = s.comps[i], sube = s.links.find(l => l.type !== 'clas' && l.to === c.id), up = s.comps.find(x => x.id === (sube ? sube.from : (s.comps[i - 1] || {}).id)); if (!up) { C.toast('Primero creá la división de arriba y ponela antes que esta', 4000); return; }
    const n = Tn.compSize(s, c) || 16, hasta = Math.min(16, n), par = l => l.from === up.id && l.to === c.id;
    C.confirm(`¿Usar el formato de la B Nacional en “${c.name}”? Dos zonas; los primeros de cada una juegan la final y el ganador asciende a ${up.name}. El otro finalista y los puestos siguientes, hasta el ${hasta}, juegan un reducido por el segundo ascenso. Reemplaza los ascensos, reducidos y promociones que haya entre las dos; los descensos no se tocan (si no hay, se agregan 2).`, () => {
      Object.assign(c.cfg, { zones: 2, qual: 2, double: true, finalLegs: 1, koVenue: 'neutral', finalNeutral: true, poPair: 'pos' }); s.links = s.links.filter(l => !par(l) || l.type === 'desc' || l.type === 'clas');
      if (!s.links.some(l => par(l) && l.type === 'desc')) s.links.push({ type: 'desc', from: up.id, to: c.id, n: 2 });
      s.links.push({ type: 'asc', from: up.id, to: c.id, n: 1, posL: '1' }, { type: 'redu', from: up.id, to: c.id, n: 1, posL: Tn.fmtPos(Array.from({ length: hasta - 1 }, (_, k) => k + 2)), dest: 'asc', fmt: 'copa', legs: 2 }); s.promPick = null; C.save(); C.reEd(); C.toast('🇦🇷 Formato de la B Nacional listo');
    }, 'Usar');
  };
  A['lc-del'] = el => { const s = SYS(); s.comps = s.comps.filter(c => c.id !== el.dataset.id); s.links = s.links.filter(l => l.from !== el.dataset.id && l.to !== el.dataset.id); s.cal = (s.cal || []).filter(e => e.cid !== el.dataset.id); C.save(); C.reEd(); };
  /** Orden de los torneos del sistema: el de la barra lateral, el editor y las tablas de la temporada */
  A['lc-order'] = () => {
    const s = SYS(), ov = C.modal(`<h3>↕️ Ordenar torneos${C.xBtn}</h3><p class="mut sm-t">Arrastrá cada torneo desde los puntos, o usá las flechas del teclado. Así van a salir en la barra de la izquierda. Se guarda solo.</p>
      <div class="exp"><ul class="exp-cols">${s.comps.map(c => `<li data-k="${c.id}"><button class="exp-h" aria-label="Mover ${esc(c.name)}: arrastra o usá las flechas" title="Arrastrá para ordenar">${C.GRIP}</button><span class="fv-t">${C.compBadge(c, 24)}<span>${esc(c.name)}</span></span></li>`).join('')}</ul></div>`, '', () => C.go(C.scr, C.arg));
    C.sortable(C.$('.exp-cols', ov), ord => { s.comps = ord.map(id => s.comps.find(c => c.id === id)); C.save(); });
  };
  A['lc-teams'] = el => { const c = SYS().comps.find(x => x.id === el.dataset.id); C.pickClubs({ title: 'Clubes de ' + c.name, multi: true, pre: c.teams, open: true, used: [].concat(...SYS().comps.filter(x => x !== c).map(x => x.teams)), onDone: ids => { c.teams = ids; C.save(); C.reEd(); } }); };
  A['lc-tw'] = el => { const c = SYS().comps.find(x => x.id === el.dataset.id); c.teams = C.cambiaAjenos(SYS(), c.teams); C.save(); C.reEd(); };
  A['lk-add'] = el => {
    const s = SYS(), type = el.dataset.t; if (s.comps.length < 2) { C.toast('Necesitás al menos 2 competiciones'); return; } const clas = type === 'clas', prev = s.links.filter(l => (l.type === 'clas') === clas).pop(), cup = s.comps.find(c => c.mode === 'links') || s.comps.find(c => Tn.isCup(c)) || s.comps[1];
    const l = prev ? { type, from: prev.from, to: prev.to } : clas ? { type, from: s.comps.find(c => c !== cup).id, to: cup.id } : { type, from: s.comps[0].id, to: s.comps[1].id }; s.links.push(l); lkInit(s, l); C.save(); C.reEd(); const card = C.$(`.lk [data-a=lk-del][data-i="${s.links.length - 1}"]`).closest('.lk'); card.closest('.lkg').open = true; card.classList.add('new'); card.scrollIntoView({ block: 'nearest' });
  };
  /* cada panel guarda solo si quedó abierto (C.fold). Al minimizar, los grupos siguen abiertos para ver un renglón por vínculo */
  A['lk-fold'] = el => { const on = !!el.dataset.o; $$('.lk[data-fold]').forEach(d => { d.open = on; }); if (on) $$('.lkg').forEach(d => { d.open = true; }); };
  A['lk-del'] = (el, e) => { if (e) e.preventDefault(); SYS().promPick = null; SYS().links.splice(+el.dataset.i, 1); C.save(); C.reEd(); };
  A['ls-save'] = () => { const s = SYS(); C.save(); C.go('lview', { sys: s }); };
  A['lv-open'] = el => C.go('tview', { T: C.db.tourns.find(t => t.id === el.dataset.id) });
})(globalThis.CLS);

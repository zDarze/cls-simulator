/* Un mundo con historia: clásicos vivos, asamblea de reglas, ídolos que vuelven y épocas doradas. Las reglas están en el motor (historia.rs); acá, las ventanas */
(function (C) {
  'use strict';
  const A = C.A, I = C.I, esc = C.esc, $ = C.$, Tn = C.Tourn, cn = C.clubName, crest = (id, n) => C.crest(C.club(id), n), SYS = el => (el && el.dataset.id && C.db.systems.find(s => s.id === el.dataset.id)) || C.arg.sys;
  C.enMotor(Tn, 'historia', 'vota');
  const pl = (n, a, b) => `${n} ${n === 1 ? a : b}`;

  /* ---------- Clásicos vivos ---------- */
  /** Pares con alguna rivalidad en el campeonato: [{ a, b, v (0 a 5, con decimales), n (nivel) }], del más caliente al más frío */
  C.clasicos = s => {
    const ids = new Set(Tn.clubIds(s)), M = new Map(), p = s.pica || {}, pon = (a, b) => { const k = a < b ? a + '|' + b : b + '|' + a; if (M.has(k) || a === b || !ids.has(a) || !ids.has(b)) return; const x = p[a + '|' + b], y = x == null ? p[b + '|' + a] : x, n = C.rivalry(a, b, s); if (n > 0) M.set(k, { a, b, n, v: y == null ? n : y }); };
    ids.forEach(a => C.club(a).rivals.forEach(r => pon(a, r.id))); Object.keys(p).forEach(k => pon(...k.split('|'))); return [...M.values()].sort((a, b) => b.v - a.v);
  };
  const termo = v => `<span class="hi-t" aria-hidden="true"><i style="transform:scaleX(${(v / 5).toFixed(3)})"></i></span>`;
  A['lv-clas'] = el => {
    const s = SYS(el), L = C.clasicos(s), ov = C.modal('', 'w'), { I } = C.local(ov); let f = '';
    const d = () => {
      const de = x => !f || x.a === f || x.b === f, K = L.filter(de), H = (s.picaH || []).filter(x => de(x) && C.club(x.a) && C.club(x.b)), ids = [...new Set(L.flatMap(x => [x.a, x.b]))].sort((a, b) => cn(a).localeCompare(cn(b)));
      $('.md', ov).innerHTML = `<h3>🔥 Clásicos vivos${C.xBtn}</h3><p class="mut sm-t">La intensidad sube con las finales, las goleadas, los descensos y los pases polémicos, y baja con el tiempo. Las rivalidades que cargaste en cada club son el punto de partida y no cambian.</p>
        ${ids.length ? `<label class="mut hi-f">Club <select data-c="hi-c"><option value="">Todos</option>${ids.map(i => `<option value="${i}" ${i === f ? 'selected' : ''}>${esc(cn(i))}</option>`).join('')}</select></label>` : ''}
        <h4 class="ga-h">Hoy</h4>${K.length ? `<ul class="fj-l">${K.map(x => `<li><span class="fj-i hi-p">${crest(x.a, 26)}${crest(x.b, 26)}</span><span>${esc(cn(x.a))} y ${esc(cn(x.b))}<small class="mut">${C.RIV[x.n]}</small></span>${termo(x.v)}<b title="Intensidad ${x.n} de 5">${x.n}</b></li>`).join('')}</ul>` : '<p class="mut">Todavía no hay ninguna rivalidad. Pueden nacer jugando, o podés cargarlas desde el botón VS de cada club.</p>'}
        <h4 class="ga-h">Qué los fue cambiando</h4>${H.length ? `<ul class="fj-l">${H.map(x => `<li><span class="fj-i">${x.al > x.de ? '🔺' : '🔻'}</span><span>${esc(cn(x.a))} y ${esc(cn(x.b))}: de ${x.de} a ${x.al}<small class="mut">${esc(x.m)}</small></span><span class="mut sm-t">${esc(C.tempo(s, x.s))}</span></li>`).join('')}</ul>` : '<p class="mut">Todavía no cambió ninguno.</p>'}`;
    }; I['hi-c'] = e => { f = e.value; d(); }; d();
  };

  /* ---------- Asamblea de reglas ---------- */
  I['as-c'] = el => { C.arg.sys.asamC = C.clamp(Math.round(+el.value) || 3, 1, 20); C.save(); };
  const votos = s => (s.asamH || []).length ? `<ul class="fj-l">${s.asamH.map(x => `<li><span class="fj-i">${x.ok ? '✅' : '✖️'}</span><span>${esc(x.t)}<small class="mut">${x.ok ? 'Aprobado' : 'Rechazado'}</small></span><span class="mut sm-t">${esc(C.tempo(s, x.s))}</span></li>`).join('')}</ul>` : '<p class="mut">Todavía no se votó ningún cambio.</p>';
  /** La propuesta pendiente, si hay, y todo lo que ya se votó. `sigue` corre después de votar */
  C.asamblea = (s, sigue) => {
    const p = s.pide, ov = C.modal(`<h3>📜 Asamblea de reglas${C.xBtn}</h3>${p ? `<div class="card hi-a"><span class="mut">La liga propone, desde ${s.year ? esc(Tn.sysLab(s)) : `la temporada ${s.season}`}:</span><b>${esc(p.t)}</b><div class="row"><button data-a="as-no">Rechazar</button><button class="pri" data-a="as-si">Aprobar</button></div></div>` : ''}<h4 class="ga-h">Historia del reglamento</h4>${votos(s)}`, 'w'), { A } = C.local(ov);
    const v = si => { Tn.vota(s, si); C.save(); C.close(ov); C.toast(si ? '📜 Cambio aprobado: ya vale para esta temporada' : '📜 Cambio rechazado: el reglamento sigue igual'); if (sigue) sigue(); else C.go('lview', C.arg); }; A['as-si'] = () => v(true); A['as-no'] = () => v(false);
  };
  A['lv-asam'] = el => C.asamblea(SYS(el));

  /* ---------- Épocas doradas ---------- */
  /** Las camadas que ya tienen nombre. De las demás no se dice nada */
  const doradas = s => (s.epoca || []).filter(e => e.nom && C.club(e.c));
  A['lv-epoca'] = el => { const s = SYS(el); C.modal(`<h3>🌟 Épocas doradas${C.xBtn}</h3><p class="mut sm-t">Las camadas a las que el tiempo les puso nombre.</p><ul class="fj-l">${doradas(s).slice().reverse().map(e => `<li><span class="fj-i">${crest(e.c, 30)}</span><span><b>${esc(e.nom)}</b><small class="mut">${esc(cn(e.c))}. ${esc(e.log.charAt(0).toUpperCase() + e.log.slice(1))}. Figura: ${esc(e.fig)}</small></span><span class="mut sm-t">${esc(C.tempo(s, e.s))}</span></li>`).join('')}</ul>`); };

  /** Accesos que suma la pestaña Historia de un campeonato */
  C.histAcc = s => [C.Tourn.sysStarted(s) || s.history.length ? ['🔀', 'lv-rama', '¿Qué hubiera pasado si…?', 'Cambiá algo que ya pasó y compará las dos historias'] : null,
    s.vivos && ['🔥', 'lv-clas', 'Clásicos vivos', 'Qué rivalidades crecen y cuáles se apagan'], (s.asam || (s.asamH || []).length) && ['📜', 'lv-asam', 'Asamblea de reglas', s.pide ? 'Hay una propuesta sin votar' : 'Los cambios de reglamento'], doradas(s).length && ['🌟', 'lv-epoca', 'Épocas doradas', pl(doradas(s).length, 'camada con nombre propio', 'camadas con nombre propio')]];

  /* ---------- Herencia de los ídolos ---------- */
  const CARGOS = { dt: ['👔', 'Director técnico'], pres: ['🏛️', 'Presidente'], oj: ['🔭', 'Ojeador'] };
  /** Campeonato en el que está hoy un club, si juega alguno */
  const sisDe = c => C.db.systems.find(s => Tn.clubIds(s).includes(c.id)) || null;
  /** Cargo de un ídolo retirado, o el selector para que vuelva al club */
  C.idoloCargo = (c, x, i, activo) => {
    if (activo) return ''; const s = sisDe(c), k = C.E('idoloCargo', s, c, x), eco = c.eco || (s && s.eco); if (k) return `<span class="pill">${CARGOS[k][0]} ${CARGOS[k][1]} del club</span>`;
    return `<label class="mut sm-t hi-f">Volver al club como <select data-c="id-car" data-i="${i}" aria-label="Volver al club como"><option value="">Elegí un cargo</option>${Object.entries(CARGOS).filter(([q]) => q === 'dt' || eco).map(([q, v]) => `<option value="${q}">${v[1]}</option>`).join('')}</select></label>`;
  };
  C.idoloVuelve = (c, x, k, listo) => { const s = sisDe(c); C.confirm(`¿${x.name} vuelve a ${c.name} como ${CARGOS[k][1].toLowerCase()}?${k === 'oj' ? ' Si el club ya tiene tres ojeadores, ocupa el lugar del peor.' : ` Reemplaza al ${k === 'dt' ? 'técnico' : 'presidente'} actual.`}`, () => { if (C.E('idoloVuelve', s, c, x, k)) { C.save(); C.toast(`⭐ ${x.name} vuelve a ${c.name}`); } listo(); }, 'Que vuelva', true); };
})(globalThis.CLS);

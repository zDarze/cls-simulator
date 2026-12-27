/* 1.0.14: crear un torneo por pasos (Formato, Clubes, Reglas y Resumen). Los campos son los de siempre: acá se reparten y se calcula cuántos partidos salen */
(function (C) {
  'use strict';
  const A = C.A, I = C.I, S = C.S, esc = C.esc, $ = C.$, Tn = C.Tourn;
  /* ================= Cuántos partidos se juegan ================= */
  const rueda = (n, doble) => n < 2 ? 0 : n * (n - 1) / 2 * (doble ? 2 : 1), reparto = (n, g) => Array.from({ length: g }, (_, i) => Math.floor(n / g) + (i < n % g ? 1 : 0)), grupos = (n, g, doble) => reparto(n, g).reduce((t, x) => t + rueda(x, doble), 0);
  /** Mata-mata de n clubes: siempre hay n - 1 cruces, con fase previa o sin ella */
  const llave = (n, c) => n < 2 ? 0 : (n - 2) * (c.koLegs === 2 ? 2 : 1) + (c.finalLegs === 2 ? 2 : 1);
  /** Partidos de un torneo con n clubes: [mínimo, máximo]. Son distintos solo si depende de los resultados (final de Apertura y Clausura, revancha de la doble eliminación) */
  C.partidosDe = (c, n) => {
    const d = !!c.double, f = c.format, uno = x => [x, x]; if (n < 2) return [0, 0];
    if (f === 'liga') return uno(rueda(n, d)); if (f === 'copa') return uno(llave(n, c)); if (f === 'doble') return [2 * n - 2, 2 * n - 1];
    if (f === 'dividida') return uno(rueda(n, d) + grupos(n, 2, Tn.splitDouble(c)));
    if (f === 'apcl') return [2 * rueda(n, d), 2 * rueda(n, d) + (c.apFinal ? c.finalLegs === 2 ? 2 : 1 : 0)];
    if (f === 'playoff') { const z = Math.max(1, +c.zones || 1), q = Math.max(1, Math.floor(c.qual / z)) * z; return uno((z > 1 ? grupos(n, z, d) : rueda(n, d)) + llave(q, c)); }
    if (f === 'champions') return uno(Math.floor(n * Math.min(+c.swissM || 8, n - 1) / 2) + llave(Math.min(n, +c.qual || 0), c));
    if (f === 'dosgrupos') { const g = Tn.dgCfg(c, n); return uno(grupos(n, g.g1, d) + grupos(g.q1, g.g2, !!c.double2) + (g.q2 ? llave(g.q2, c) : 0)); }
    const g = c.groupSize ? Math.max(2, Math.ceil(n / c.groupSize)) : +c.groups, q = c.qualTotal ? Math.max(g, c.qualTotal) : g * 2, a = grupos(n, g, d); return uno(a + (f === 'gruposliguilla' ? rueda(q, !!c.double2) : llave(q, c)));
  };

  /* ================= Valores recomendados ================= */
  const pot2 = n => 2 ** Math.floor(Math.log2(Math.max(1, n)));
  /** Las reglas que mejor le quedan a ese formato con n clubes. No toca el nombre, los clubes ni los sorteos a mano */
  C.recomienda = (tc, n) => {
    const f = tc.format, r = Object.assign({}, tc, C.defTorneo(f, {})); ['perfil', 'fatiga', 'raras', 'susYY', 'susR1', 'susR2', 'susAm', 'apSame'].forEach(k => delete r[k]); if (n < 2) return r;
    if (f === 'playoff') r.qual = Math.max(2, Math.min(8, pot2(n / 2))); if (f === 'champions') { r.swissM = Math.min(8, n - 1); r.qual = n >= 32 ? 24 : Math.max(2, Math.min(16, pot2(n * 0.7))); r.swissPots = n % 4 ? 2 : 4; }
    if (f === 'copagrupos' || f === 'gruposliguilla') r.groupSize = n < 8 ? Math.max(2, Math.ceil(n / 2)) : 4; if (n > 14 && f === 'apcl') r.double = false; return r;
  };
  const VAN = { liga: 'entre 8 y 20 clubes', dividida: 'una cantidad par, desde 8 clubes', copa: '8, 16 o 32 clubes, así no hace falta fase previa', apcl: 'entre 10 y 28 clubes', playoff: 'entre 10 y 20 clubes', champions: '16, 24 o 36 clubes. Tiene que ser una cantidad par', doble: '8 o 16 clubes', copagrupos: '8, 16 o 32 clubes: grupos de 4', gruposliguilla: '8, 12 o 16 clubes: grupos de 4', dosgrupos: '16 o 24 clubes' };

  /* ================= Pasos ================= */
  const PASOS = ['Formato', 'Clubes', 'Reglas', 'Resumen']; let paso = 0;
  const va = C.tcPaso = i => { paso = C.clamp(i, 0, 3); C.go('tcreate'); scrollTo(0, 0); };
  A['tc-paso'] = el => va(+el.dataset.n);
  A['tc-rec'] = () => { C.tc = C.recomienda(C.tc, C.tc.teams.length); C.tcSuyas = false; C.go('tcreate'); C.toast('Reglas recomendadas para este formato'); };
  const plural = (n, a, b) => `${C.fmt(n)} ${n === 1 ? a : b}`, cuantos = tc => { const [a, b] = C.partidosDe(tc, tc.teams.length); return a === b ? plural(a, 'partido', 'partidos') : `entre ${C.fmt(a)} y ${C.fmt(b)} partidos`; };
  /** Lo más importante de las reglas elegidas, en frases cortas */
  const reglas = (tc, n) => {
    const f = tc.format, L = [], ko = !['liga', 'dividida', 'doble', 'gruposliguilla'].includes(f) && !(f === 'dosgrupos' && !Tn.dgCfg(tc, n).q2) && !(f === 'apcl' && !tc.apFinal);
    if (!['copa', 'champions', 'doble'].includes(f)) L.push(tc.double ? 'Ida y vuelta' : 'Una sola rueda'); if (f === 'playoff') L.push(`${tc.zones > 1 ? tc.zones + ' zonas, ' : ''}clasifican ${tc.qual} al playoff`); if (f === 'champions') L.push(`${tc.swissM} partidos por club y clasifican ${tc.qual}`);
    if (f === 'copagrupos' || f === 'gruposliguilla') { const g = Math.max(2, Math.ceil(n / (tc.groupSize || 4))); L.push(`${g} grupos y clasifican ${tc.qualTotal || g * 2}`); } if (ko && f !== 'apcl') L.push(tc.koLegs === 2 ? 'Eliminatorias a ida y vuelta' : 'Eliminatorias a partido único'); if (ko) L.push('Final ' + (tc.finalLegs === 2 ? 'a ida y vuelta' : tc.finalNeutral ? 'única, en cancha neutral' : 'a partido único'));
    L.push({ cerrada: 'Pocos goles', ofensiva: 'Muchos goles' }[tc.perfil] || 'Goles: equilibrado'); if (tc.fatiga !== false) L.push('Con cansancio entre partidos'); return L;
  };
  S.tcreate = () => {
    if (!$('.tc-w')) paso = 0; if (!C.tcSuyas) C.tc = C.recomienda(C.tc, C.tc.teams.length);
    const tc = C.tc, fr = tc.fr, n = tc.teams.length, F = Tn.FORMATS.find(x => x.id === tc.format) || Tn.FORMATS[0], err = C.revisaTorneo(tc), T = C.TROPHIES;
    const P = [
      () => `<div class="grid g3">${Tn.FORMATS.map(x => `<div class="card it tc-f ${tc.format === x.id ? 'sel' : ''}" data-a="tc-fmt" data-id="${x.id}" role="button" tabindex="0" aria-pressed="${tc.format === x.id}"><b>${x.i} ${x.n}</b><span class="sm-t">${x.d}</span></div>`).join('')}</div>`,
      () => `<div class="card"><div class="row"><h3 style="margin:0">Participantes (${n})</h3><span class="sp"></span><button class="${n < 2 ? 'pri' : 'sm'}" data-a="tc-pick">+ Elegir clubes</button>${n ? '<button class="sm" data-a="tc-clear">Vaciar</button>' : ''}</div><p class="mut sm-t">Para ${esc(F.n)} van bien ${VAN[F.id]}.</p>
        <div class="row" style="gap:6px">${tc.teams.map(id => { const c = C.club(id); return c ? `<span class="pill row" style="gap:4px">${C.crest(c, 18)} ${esc(c.name)} <button class="tc-x" data-a="tc-rm" data-id="${id}" aria-label="Quitar a ${esc(c.name)}">✕</button></span>` : ''; }).join('') || '<span class="mut">Elegí los clubes desde sus categorías. Podés marcar divisiones completas.</span>'}</div></div>`,
      () => `<div class="grid g2" style="align-items:start"><div class="card"><h3>Nombre y trofeo</h3><div class="grid g2"><div><label>Nombre del torneo</label><input data-i="tc-name" value="${esc(tc.name)}" style="width:100%"></div><div><label>Temporada o edición</label><input data-i="tc-season" value="${esc(tc.season)}" style="width:100%"></div></div>
        ${fr ? `<div class="mini" style="margin:8px 0"><div class="b sm-t">Diseño (opcional)</div><div class="row" style="margin:6px 0">${C.compBadge({ logo: tc.logo, name: tc.name }, 40)}<button class="sm" data-a="fr-img" data-k="logo">${tc.logo ? 'Cambiar logotipo' : 'Cargar logotipo'}</button>${tc.logo ? '<button class="sm" data-a="fr-noimg" data-k="logo">Quitar</button>' : ''}</div><div class="row"><span class="fr-th" ${tc.bg ? `style="background-image:url('${esc(tc.bg)}')"` : ''}></span><button class="sm" data-a="fr-img" data-k="bg">${tc.bg ? 'Cambiar fondo' : 'Cargar fondo'}</button>${tc.bg ? '<button class="sm" data-a="fr-noimg" data-k="bg">Quitar</button>' : ''}</div></div><p class="mut sm-t">Es amistoso: no suma al palmarés ni a los historiales oficiales de los clubes.</p>` : `<label class="row" style="margin:12px 0;color:var(--tx)"><input type="checkbox" ${tc.linkTrophy ? 'checked' : ''} data-c="tc-link"> Cuenta para el palmarés de los clubes</label>`}
        <div class="row"><span class="mut sm-t">Trofeo</span><button class="tro-b" data-a="tc-trimg" title="Cargar la imagen del trofeo">${C.trophyIcon({ img: tc.trophyImg, emoji: tc.trophy }, 34)}</button><button class="sm" data-a="tc-trimg">${tc.trophyImg ? 'Cambiar imagen' : 'Cargar imagen'}</button>${tc.trophyImg ? '<button class="sm" data-a="tc-notr">Usar un emoji</button>' : `<select data-c="tc-tr" aria-label="Emoji del trofeo">${T.map(e => `<option ${e === (tc.trophy || '🏆') ? 'selected' : ''}>${e}</option>`).join('')}</select>`}</div></div>
        <div class="card"><div class="row"><h3 style="margin:0">Reglas</h3><span class="sp"></span>${C.tcSuyas ? '<button class="sm" data-a="tc-rec">Usar las recomendadas</button>' : '<span class="pill">Recomendadas</span>'}</div>${C.optsTorneo(tc, 'tc', n)}</div></div>`,
      () => `<div class="card tc-r"><div class="row">${C.trophyIcon({ img: tc.trophyImg, emoji: tc.trophy }, 46)}<div><h3 style="margin:0">${esc(tc.name || 'Sin nombre')}</h3><span class="mut">${esc(tc.season)}</span></div></div>
        <dl><dt>Formato</dt><dd>${F.i} ${esc(F.n)}</dd><dt>Clubes</dt><dd>${n ? `${n}<span class="row" style="gap:4px;margin-top:6px">${tc.teams.slice(0, 40).map(id => C.crest(C.club(id), 24)).join('')}${n > 40 ? ` y ${n - 40} más` : ''}</span>` : 'Todavía no elegiste ninguno'}</dd>${n > 1 && !err ? `<dt>Partidos</dt><dd>${cuantos(tc)}</dd>` : ''}<dt>Reglas</dt><dd>${reglas(tc, n).join('. ')}.</dd>${fr ? '' : `<dt>Palmarés</dt><dd>${tc.linkTrophy ? 'El título suma' : 'El título no suma'}</dd>`}</dl>${err ? `<p class="tc-e" role="alert">⚠ ${esc(err)}</p>` : ''}</div>`
    ];
    const falta = paso === 1 && n < 2, sig = err && paso === 3 ? `<button class="pri" data-a="tc-paso" data-n="${n < 2 || /plantel|al menos \d clubes$|cantidad de clubes|Pocos/.test(err) && !/manual/.test(err) ? 1 : 2}">Corregir</button>` : paso === 3 ? `${fr ? '<button data-a="fr-save">💾 Guardar</button>' : ''}<button class="pri" data-a="${fr ? 'fr-go' : 'tc-go'}">▶ ${fr ? 'Guardar y jugar' : 'Crear y jugar'}</button>` : `<button class="${falta ? '' : 'pri'}" data-a="tc-paso" data-n="${paso + 1}">Siguiente: ${PASOS[paso + 1]}</button>`;
    return `<div class="tc-w"><div class="top">${fr ? '<button data-a="go" data-s="gira">← Giras</button><h2>🚌 Torneo amistoso</h2>' : '<button data-a="go" data-s="tmenu">← Torneos</button><h2>🏆 Crear torneo</h2>'}</div>
      <nav class="tc-ps" aria-label="Pasos">${PASOS.map((p, i) => `<button data-a="tc-paso" data-n="${i}" class="${i === paso ? 'on' : ''}" ${i === paso ? 'aria-current="step"' : ''}><i>${i + 1}</i>${p}</button>`).join('')}</nav>
      ${P[paso]()}
      <div class="tc-go">${paso ? `<button data-a="tc-paso" data-n="${paso - 1}">← ${PASOS[paso - 1]}</button>` : ''}<span class="mut sm-t">${esc(F.n)}${n ? ` · ${plural(n, 'club', 'clubes')}` : ''}${n > 1 && !err ? ` · ${cuantos(tc)}` : ''}</span>${sig}</div></div>`;
  };
})(globalThis.CLS);

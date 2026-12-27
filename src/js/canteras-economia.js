/* UI 0.6 (lote 2): potencial, canteras, ojeadores, economía, fichajes, lesiones, presidentes, crisis */
(function (C) {
  'use strict';
  const A = C.A, I = C.I, esc = C.esc, $ = C.$, Tn = C.Tourn, cn = C.clubName; const R = C.rnd;
  const crest = (id, s) => C.crest(C.club(id), s || 22);
  /* las cuentas están en el motor (rust/motor/src: economia, mercado y carrera): acá quedan las ventanas */
  const E = C.E, sqOf = Tn.sqOf, clubIds = Tn.clubIds, news = Tn.news;
  C.enMotor(C, 'money', 'potOf', 'pBase', 'pValue', 'pSal', 'ctrOf', 'ecoOf', 'agePlayer', 'isVet');
  C.enMotor(Tn, 'infra', 'acadMax', 'baseOf', 'sizeMap', 'ecoSeed', 'calibrate', 'income', 'spend', 'ecoPre', 'ecoPost', 'sponsorOffers', 'sponsorSign', 'autoSponsors', 'autoFree', 'acadCost', 'invest', 'hireScout', 'academyBoost', 'careerData', 'careers', 'retireList', 'retire', 'closeStaff');
  const money = C.money, ctrOf = C.ctrOf, acadOf = c => E('acadOf', c), TIERN = l => E('tierN', l), potEst = (y, a) => E('potEst', y, a), fillAcad = (c, a) => E('fillAcad', c, a), wageRef = m => E('wageRef', m), size0 = s => E('size0', s), genPres = size => E('genPres', size);
  const bestScout = a => Math.max(0, ...(a.scouts || []).map(s => s.lv));

  document.addEventListener('click', e => { const t = e.target; if (t && t.matches && t.matches('input[data-f="ovr"][data-pid]')) { const c = C.club(C.arg), p = c && c.players.find(x => x.id === t.dataset.pid); if (p) C.toast(`🌟 Potencial de ${p.name}: ${C.potOf(p)}`, 2500); } }, true);

  /* ================= SISTEMA / CLUB ================= */
  C.ecoSys = club => club && (C.db.systems || []).find(s => s.eco && s.comps.some(c => (c.teams || []).includes(club.id) || (Tn.sysTourn(s, c.id) || { teams: [] }).teams.includes(club.id)));

  C.QPRES = { 1: 'Corrupto', 2: 'Malas decisiones', 3: 'Normal', 4: 'Buen presidente', 5: 'Potencia al club' };


  /* ================= CANTERA ================= */
  A['ac-open'] = () => { const c = C.club(C.arg); C.academyModal(c, C.ecoSys(c)); };
  /** Temporadas que hay que esperar entre una renovación de cantera y la siguiente (solo en el campeonato libre) */
  C.ACAD_GAP = 4;
  C.acadWait = (s, id) => { const u = (s.acadRen || {})[id]; return u ? Math.max(0, u + C.ACAD_GAP - s.season) : 0; };
  C.academyModal = (c, s, after, libre) => {
    const a = acadOf(c); if (!a.youth.length) fillAcad(c, a);
    const ov = C.modal('', 'w', after); const { A, I } = C.local(ov); const d = () => {
      const e = bestScout(a), E = C.ecoOf(c), cost = Tn.acadCost(a.lv);
      $('.md', ov).innerHTML = `<h3>🧒 Cantera · ${esc(c.name)}${C.xBtn}</h3>
      <div class="row" style="gap:8px;flex-wrap:wrap"><div style="flex:2;min-width:180px"><label>Nombre del predio</label><input data-c="ac-name" value="${esc(a.name)}" style="width:100%"></div><div style="flex:1;min-width:150px"><label>Nivel (1-15): <b>${a.lv}</b> · ${TIERN(a.lv)}</label><input type="range" min="1" max="15" value="${a.lv}" data-i="ac-lv" style="width:100%"></div></div>
      <div class="mut sm-t">1-3 mala · 4-6 básica · 7-8 normal · 9-10 buena · 11-13 excelente · 14-15 élite. A mayor nivel, más juveniles y de mejor potencial.</div>
      ${s ? `<div class="ca-bar"><button class="pri" data-a="ac-inv" ${a.lv >= 15 || E.cash < cost ? 'disabled' : ''}>💰 Invertir en cantera${a.lv < 15 ? ` <small>${money(cost)}</small>` : ' <small>nivel máximo</small>'}</button><button data-a="ac-scout">🔭 Que el club contrate un ojeador</button><span class="mut sm-t">Caja: <b>${money(E.cash)}</b></span></div>` : ''}
      <div class="b sm-t" style="margin:10px 0 4px">🔭 Ojeadores (${a.scouts.length}/3) <span class="mut">· mejor nivel: ${e || '—'} · más nivel = potencial estimado más preciso y más búsqueda</span></div>
      ${a.scouts.map((o, i) => `<div class="row" style="gap:6px;margin:3px 0"><input value="${esc(o.name)}" data-c="sc-name" data-i="${i}" style="flex:1"><select data-c="sc-lv" data-i="${i}">${[1, 2, 3, 4, 5].map(k => `<option value="${k}" ${o.lv === k ? 'selected' : ''}>${'★'.repeat(k)}</option>`).join('')}</select><button class="sm dng" data-a="sc-del" data-i="${i}">✕</button></div>`).join('')}
      ${a.scouts.length < 3 ? '<button class="sm" data-a="sc-add">+ Contratar ojeador</button>' : ''}
      <div class="row" style="margin:10px 0 4px;gap:6px"><b>Juveniles (${a.youth.length}/${Tn.acadMax()})</b><span class="sp"></span>${s ? '<button class="sm pri" data-a="ac-boost" title="Suben los que ya están para el primer equipo">💪 Reforzar el plantel</button>' : ''}<button class="sm" data-a="ac-search">🔭 Buscar juveniles</button>${libre ? (w => `<button class="sm" data-a="ac-new" ${w ? 'disabled' : ''} title="Se puede usar una vez cada ${C.ACAD_GAP} temporadas">🔄 Renovar cantera${w ? ` <small>en ${w} temporada${w > 1 ? 's' : ''}</small>` : ''}</button>`)(C.acadWait(s, c.id)) : ''}</div>
      <div style="max-height:46vh;overflow:auto"><table class="tbl eco-t"><tr><th class="l">Nombre</th><th>Edad</th><th>Pos</th><th>Media</th><th>Potencial</th><th></th></tr>${a.youth.slice().sort((x, y) => y.pot - x.pot).map(y => `<tr><td class="l">${C.flagH(y.nat)} ${esc(y.name)}</td><td>${y.age}</td><td>${y.pos}</td><td>${y.ovr}</td><td><b>${e || a.scouts.length ? '~' : '~'}${potEst(y, a)}</b></td><td><button class="sm" data-a="ac-up" data-id="${y.id}">⬆️ Al primer equipo</button></td></tr>`).join('') || '<tr><td colspan="6" class="mut">Sin juveniles.</td></tr>'}</table></div>`; };
    d();
    A['ac-inv'] = () => { const v = Tn.invest(s, c.id, true); C.save(); C.toast(v ? `🧒 La cantera sube a nivel ${a.lv} por ${money(v)}` : 'No le alcanza la plata'); d(); };
    A['ac-scout'] = () => { const v = Tn.hireScout(s, c.id); C.save(); C.toast(v ? `🔭 Llega ${a.scouts[a.scouts.length - 1].name} (${'★'.repeat(a.scouts[a.scouts.length - 1].lv)}) por ${money(v)}` : 'El club prefiere no gastar: ya tiene buenos ojeadores o le falta caja'); d(); };
    A['ac-boost'] = () => { const n = Tn.academyBoost(s, c.id); C.save(); C.toast(n ? `⬆️ ${n} juvenil${n > 1 ? 'es suben' : ' sube'} al primer equipo` : 'Ningún juvenil mejora al plantel todavía'); d(); };
    I['ac-name'] = e => { a.name = e.value; C.save(); }; I['ac-lv'] = e => { a.lv = +e.value; C.save(); d(); };
    I['sc-name'] = e => { a.scouts[+e.dataset.i].name = e.value; C.save(); }; I['sc-lv'] = e => { a.scouts[+e.dataset.i].lv = +e.value; C.save(); d(); };
    A['sc-add'] = () => { a.scouts.push({ name: C.nameFor('AR'), lv: 2 }); C.save(); d(); }; A['sc-del'] = e => { a.scouts.splice(+e.dataset.i, 1); C.save(); d(); };
    A['ac-search'] = () => { const n = E('scoutYouth', c, a); C.save(); C.toast(`Se encontraron ${n} juvenil(es)`); d(); };
    A['ac-new'] = () => { if (!libre || C.acadWait(s, c.id)) return; C.confirm(`¿Reemplazar a todos los juveniles por una nueva tanda? Este club no va a poder volver a hacerlo hasta dentro de ${C.ACAD_GAP} temporadas.`, () => { a.youth = []; fillAcad(c, a); (s.acadRen = s.acadRen || {})[c.id] = s.season; C.save(); d(); }, 'Renovar'); };
    A['ac-up'] = e => { const y = a.youth.find(x => x.id === e.dataset.id); if (!y) return; E('toFirst', c, y, s); C.save(); C.toast(y.name + ' subió al primer equipo'); d(); };
  };

  /* ================= FINANZAS DEL CLUB ================= */
  const spons = c => ((C.ecoOf(c).sponsors) || []);
  A['eco-open'] = () => {
    const c = C.club(C.arg), s = C.ecoSys(c), e = C.ecoOf(c); let tab = 'res';
    const ov = C.modal('', 'w'); const { A, I } = C.local(ov); const d = () => {
      const L = e.last, tabs = [['res', '💰 Resumen'], ['pl', '👥 Valores'], ['sp', '🤝 Sponsors'], ['pr', '🏛️ Presidente']];
      let body = '';
      if (tab === 'res') body = `<div class="grid g2"><div class="card"><div class="b sm-t">Dinero disponible</div><div style="font-size:24px;font-weight:800;color:${e.cash < 0 ? 'var(--bad)' : 'var(--ok)'}">${money(e.cash)}</div><div class="mut sm-t">Deudas: <b>${money(e.debt)}</b></div></div>
        <div class="card"><div class="b sm-t">Último año</div>${L ? `<div>Ingresos: <b style="color:var(--ok)">${money(L.inc)}</b></div><div>Gastos: <b style="color:var(--bad)">${money(L.exp)}</b></div><div>Balance anual: <b>${money(L.bal)}</b></div>` : '<div class="mut">Todavía no se cerró ninguna temporada con economía.</div>'}</div></div>
        ${e.status !== 'ok' ? `<div class="card" style="border-color:var(--bad);margin-top:8px">⚠️ ${esc(e.msg || '')}</div>` : ''}
        ${L ? `<div class="grid g2" style="margin-top:8px"><div class="mini"><div class="b sm-t">Ingresos</div>${Object.entries(L.i).map(([k, v]) => `<div class="row"><span style="flex:1">${esc(k)}</span><b>${money(v)}</b></div>`).join('')}</div><div class="mini"><div class="b sm-t">Gastos</div>${Object.entries(L.x).map(([k, v]) => `<div class="row"><span style="flex:1">${esc(k)}</span><b>${money(v)}</b></div>`).join('')}</div></div>` : ''}
        <div class="row" style="margin-top:8px;gap:6px"><label class="sm-t mut">Ajustar caja<input type="number" value="${Math.round(e.cash / 1e3)}" data-c="eco-cash" style="width:110px"> miles</label></div>`;
      else if (tab === 'pl') { const P = c.players.slice().sort((a, b) => b.ovr - a.ovr); body = `<div style="max-height:56vh;overflow:auto"><table class="tbl eco-t"><tr><th class="l">Jugador</th><th>Edad</th><th>Media</th><th>Pot.</th><th>Valor</th><th>Sueldo/año</th><th>Contr.</th><th>Estado</th></tr>${P.map(p => `<tr><td class="l">${C.flagH(p.nat)} ${C.plBtn(p.name, p.id, c.id)}</td><td>${p.age}</td><td>${p.ovr}</td><td>${C.potOf(p)}</td><td>${money(C.pValue(p, null, c.id))}</td><td>${money(C.pSal(p))}</td><td>${ctrOf(p)}</td><td>${p.inj > 0 ? `<span class="inj">✚ ${p.inj} part.</span>` : 'Sano'}</td></tr>`).join('')}</table></div><div class="mut sm-t">Valor según media, edad, potencial, contrato, lesiones y la grandeza del club.</div>`; }
      else if (tab === 'sp') body = `<p class="mut sm-t">Máximo 3 sponsors. Cubren hasta un tercio de los ingresos de un club.</p>${spons(c).map((x, i) => `<div class="row" style="gap:6px;margin:4px 0"><b style="flex:1">${esc(x.brand)}</b><span>${money(x.amt)}/año</span><span class="pill">${x.yrs} año(s)</span><button class="sm dng" data-a="spn-del" data-i="${i}">✕</button></div>`).join('') || '<div class="mut">Sin sponsors.</div>'}${spons(c).length < 3 ? `<div class="row" style="margin-top:8px;gap:6px"><select id="spn-b">${E('brands').map(b => `<option>${esc(b)}</option>`).join('')}</select><input id="spn-a" type="number" value="${Math.round(wageRef(e.rep) * 0.12 / 1e3)}" style="width:90px"> miles/año<input id="spn-y" type="number" value="2" min="1" max="5" style="width:50px"><button class="sm pri" data-a="spn-add">+ Agregar</button></div>` : ''}`;
      else body = `<div class="card"><div class="row"><b style="font-size:18px;flex:1">${esc(e.pres.name)}</b><span class="pill">${'★'.repeat(e.pres.q)}${'☆'.repeat(5 - e.pres.q)} ${C.QPRES[e.pres.q]}</span></div><div class="mut">${e.pres.age} años · ${e.pres.years} años de mandato</div><div>${esc(e.pres.how)}</div></div>
        <div class="row" style="gap:6px;margin-top:8px"><input data-c="pr-name" value="${esc(e.pres.name)}" style="flex:1"><label class="sm-t mut">Edad<input type="number" value="${e.pres.age}" data-c="pr-age" style="width:60px"></label><label class="sm-t mut">Mandato<input type="number" value="${e.pres.years}" data-c="pr-yrs" style="width:60px"></label><select data-c="pr-q">${[1, 2, 3, 4, 5].map(k => `<option value="${k}" ${e.pres.q === k ? 'selected' : ''}>${k} · ${C.QPRES[k]}</option>`).join('')}</select></div><div class="mut sm-t">Presidentes de 1 o 2 estrellas hacen peores fichajes y sponsors, y el club pierde plata.</div>`;
      $('.md', ov).innerHTML = `<h3>💰 Finanzas · ${esc(c.name)}${C.xBtn}</h3><div class="tabs">${tabs.map(t => `<button class="${tab === t[0] ? 'on' : ''}" data-a="eco-tab" data-t="${t[0]}">${t[1]}</button>`).join('')}</div>${body}`; };
    d();
    A['eco-tab'] = x => { tab = x.dataset.t; d(); }; I['eco-cash'] = x => { e.cash = (+x.value || 0) * 1e3; delete e.fresh; C.save(); d(); };
    A['spn-add'] = () => { spons(c).push({ brand: $('#spn-b', ov).value, amt: (+$('#spn-a', ov).value || 0) * 1e3, yrs: C.clamp(+$('#spn-y', ov).value || 1, 1, 5) }); C.save(); d(); };
    A['spn-del'] = x => { e.sponsors.splice(+x.dataset.i, 1); C.save(); d(); };
    I['pr-name'] = x => { e.pres.name = x.value; C.save(); }; I['pr-age'] = x => { e.pres.age = +x.value || 50; C.save(); }; I['pr-yrs'] = x => { e.pres.years = +x.value || 0; C.save(); }; I['pr-q'] = x => { e.pres.q = +x.value; C.save(); d(); };
  };

  /* ================= lesiones ================= */
  A['inj-clear'] = e => { const c = C.club(C.arg), p = c.players.find(x => x.id === e.dataset.pid); if (p) { p.inj = 0; const s = C.ecoSys(c); if (s && s.sq && s.sq[c.id]) { const q = s.sq[c.id].players.find(x => x.id === p.id); if (q) q.inj = 0; } if (s) Tn.heal(s, c.id, p.id); C.save(); e.remove(); } };


  /* ================= armado inicial: canteras y presidentes ================= */
  const PRESQ = { 1: 'Corrupto', 2: 'Toma malas decisiones', 3: 'Normal', 4: 'Bueno', 5: 'Potencia al club' }, SZ = v => v > 0.72 ? 'Club grande' : v > 0.35 ? 'Club mediano' : 'Club chico';
  /** Sección del editor del sistema para ajustar canteras y presidentes antes de la primera temporada */
  C.ecoSetup = s => {
    const ids = clubIds(s); if (!ids.length) return '<p class="mut sm-t">Cuando elijas los clubes vas a poder ajustar acá sus canteras y presidentes.</p>'; Tn.ecoSeed(s); const D = Tn.divs(s), div = D.some(x => x.id === C.ecsDiv) || C.ecsDiv === '*' ? C.ecsDiv : (D[0] || {}).id, size = size0(s);
    return `<details class="ecs" ${C.fold(s, 'ecs')}><summary>${C.CHEV}<span class="cmp-n"><b>Canteras y presidentes</b><small>Se repartieron al azar según la grandeza de cada club. Ajústalos antes de simular la primera temporada.</small></span></summary>
      <div class="ecs-t">${C.divBar(s, div, 'ecs-div')}<button data-a="ecs-roll">🎲 Repartir de nuevo</button></div>
      <div class="ecs-l">${ids.filter(id => Tn.inDiv(s, div, id)).sort((a, b) => size[b] - size[a]).map(id => { const c = C.club(id), a = c.acad, p = c.eco.pres; return `<div class="ecs-r">${crest(id, 30)}<div class="ecs-n"><b>${esc(c.name)}</b><small>${SZ(size[id])} · media ${C.clubMedia(c)}</small></div>
        <div class="ecs-a"><span>Cantera <output>${a.lv} · ${TIERN(a.lv)}</output></span><input type="range" min="1" max="15" value="${a.lv}" data-i="ecs-lv" data-id="${id}" aria-label="Nivel de la cantera de ${esc(c.name)}"></div>
        <div class="ecs-p"><input value="${esc(p.name)}" data-c="ecs-pn" data-id="${id}" aria-label="Presidente de ${esc(c.name)}"><select data-c="ecs-pq" data-id="${id}" aria-label="Gestión del presidente de ${esc(c.name)}">${[5, 4, 3, 2, 1].map(k => `<option value="${k}" ${p.q === k ? 'selected' : ''}>${'★'.repeat(k)} ${PRESQ[k]}</option>`).join('')}</select><button class="sm" data-a="ecs-pr" data-id="${id}" title="Otro presidente al azar" aria-label="Otro presidente al azar para ${esc(c.name)}">🎲</button></div></div>`; }).join('')}</div></details>`;
  };
  const ecsGo = () => { C.save(); C.reEd(); };
  A['ecs-div'] = e => { C.ecsDiv = e.dataset.v; ecsGo(); };
  I['ecs-lv'] = e => { C.club(e.dataset.id).acad.lv = +e.value; e.closest('.ecs-a').querySelector('output').textContent = e.value + ' · ' + TIERN(+e.value); C.save(); };
  I['ecs-pn'] = e => { const p = C.club(e.dataset.id).eco.pres; p.name = e.value.trim() || p.name; e.value = p.name; C.save(); }; I['ecs-pq'] = e => { C.club(e.dataset.id).eco.pres.q = +e.value; C.save(); };
  A['ecs-pr'] = e => { const s = C.arg.sys, id = e.dataset.id; C.club(id).eco.pres = genPres(size0(s)[id]); ecsGo(); };
  A['ecs-roll'] = () => C.confirm('¿Repartir de nuevo las canteras y los presidentes de todos los clubes del campeonato? Se pierde lo que hayas ajustado.', () => { E('ecoReseed', C.arg.sys); ecsGo(); }, 'Repartir');

  /* ================= premios recomendados ================= */
  /** Media del mejor jugador que se paga con esa plata (en millones) */
  const buys = v => { let o = 1; while (o < 99 && C.pBase(o + 1) <= v * 1e6) o++; return o; };
  A['pz-cal'] = () => {
    const s = C.arg.sys, K = Tn.calibrate(s), L = s.comps.filter(c => K[c.id]); if (!L.length) { C.toast('Primero elegí los clubes de cada competición'); return; } const ov = C.modal('', 'xl'), same = c => C.PRIZES.every(([k]) => (c.prize || {})[k] === K[c.id].v[k]), M = v => '$' + String(v).replace('.', ',') + ' M'; const { A } = C.local(ov);
    const d = () => { $('.md', ov).innerHTML = `<h3>🎯 Premios recomendados${C.xBtn}</h3><p class="mut sm-t" style="max-width:75ch">Salen del nivel de los clubes de cada torneo y de su importancia. Están pensados para que los grandes puedan ir por figuras: lo que gana el campeón paga buena parte de un jugador mejor que los que ya tiene.</p>
      <div class="statscroll pz-w"><table class="tbl pz-t"><tr><th class="l">Competición</th>${C.PRIZES.map(([, l]) => `<th>${l}</th>`).join('')}<th class="l">El campeón puede fichar</th><th></th></tr>${L.map(c => { const x = K[c.id], cash = wageRef(x.m) * 0.6 / 1e6; return `<tr><td class="l"><span class="fv-t">${C.compBadge(c, 28)}<span class="cmp-n"><b>${esc(c.name)}</b><small>Importancia ${c.imp || 5} · media de los mejores ${Math.round(x.m)}</small></span></span></td>${C.PRIZES.map(([k]) => { const now = (c.prize || {})[k]; return `<td><b>${M(x.v[k])}</b>${now != null && now !== x.v[k] ? `<small>ahora ${M(now)}</small>` : ''}</td>`; }).join('')}<td class="l"><b>Media ${buys(x.v.champ)}</b><small>Con su caja habitual, hasta ${buys(x.v.champ + cash)}</small></td><td>${same(c) ? '<span class="pz-ok">✓ En uso</span>' : `<button class="sm" data-a="pz-use" data-id="${c.id}">Usar</button>`}</td></tr>`; }).join('')}</table></div>
      <div class="row" style="margin-top:14px"><button data-a="pz-auto" ${s.comps.some(c => Object.keys(c.prize || {}).length) ? '' : 'disabled'}>↺ Volver a los automáticos</button><span class="sp"></span><button class="pri" data-a="pz-use" ${L.every(same) ? 'disabled' : ''}>Usar todos estos valores</button></div>`; }; d();
    A['pz-use'] = e => { L.filter(c => !e.dataset.id || c.id === e.dataset.id).forEach(c => { c.prize = Object.assign({}, K[c.id].v); }); C.reEd(); C.save(); if (e.dataset.id) d(); else { C.close(ov); C.toast('Premios calibrados. Podés retocarlos uno por uno'); } };
    A['pz-auto'] = () => { s.comps.forEach(c => { delete c.prize; }); C.reEd(); C.save(); d(); };
  };

  /* ================= gestión a cargo del simulador ================= */
  /** Elegir el destino de los clubes en bancarrota */
  C.askBankrupt = function (s, auto) {
    const bk = (s.bank || []).filter(id => C.club(id)); s.bank = []; if (!bk.length) return;
    if (auto) { bk.forEach(id => E('bankrupt', s, id, 0)); return; }
    const ov = C.modal(`<h3>🏚️ Quiebra${C.xBtn}</h3><p class="mut sm-t">Estos clubes están en bancarrota. Elegí su destino.</p>${bk.map(id => `<div class="card" style="margin:6px 0"><div class="row">${crest(id, 28)}<b style="flex:1">${esc(cn(id))}</b><span class="pill">Deuda ${money(C.ecoOf(C.club(id)).debt)}</span></div><div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap"><button class="sm" data-a="bk-1" data-id="${id}">1 · Colecta de hinchas</button><button class="sm" data-a="bk-2" data-id="${id}">2 · Se vuelve SAD</button><button class="sm dng" data-a="bk-3" data-id="${id}">3 · Desafiliación</button></div></div>`).join('')}`); const { A } = C.local(ov);
    const done = e => { e.closest('.card').remove(); C.save(); if (!ov.querySelector('.card')) { C.close(ov); C.go('lview', C.arg); } };
    [1, 2, 3].forEach(n => { A['bk-' + n] = e => { E('bankrupt', s, e.dataset.id, n); done(e); }; });
  };

  /* ================= Economía y fichajes (modal del sistema) ================= */
  A['lv-eco'] = el => {
    const s = C.arg.sys; const ids = clubIds(s); ids.forEach(id => { const c = C.club(id), a = acadOf(c); C.ecoOf(c); if (!a.youth.length) fillAcad(c, a); }); s.free = s.free || []; let tab = (el && el.dataset.t) || 'fin', div = (Tn.divs(s)[0] || {}).id, sel = { b: ids[0], s: ids[1] || ids[0], p: null, type: 'buy' };
    const inDiv = id => Tn.inDiv(s, div, id), here = () => ids.filter(inDiv), chk = (k, l) => `<label class="row" style="margin:0 0 8px;color:var(--tx)"><input type="checkbox" data-c="eco-auto" data-k="${k}" ${s[k] ? 'checked' : ''}> ${l}</label>`;
    const ov = C.modal('', 'xl', () => { if (C.scr === 'lview') C.go('lview', C.arg); }); const { A, I } = C.local(ov); const d = () => {
      const keep = (ov.querySelector('.eco-scr') || {}).scrollTop || 0;
      const tabs = [['fin', '💰 Finanzas'], ['man', '🤝 Fichajes manuales'], ['free', '🆓 Libres'], ['sp', '🏷️ Contratos con marcas'], ['inj', '🩹 Lesionados'], ['ca', '🧒 Canteras']]; let body = '';
      if (tab === 'fin') body = `${C.divBar(s, div, 'eco-div')}<div class="eco-scr" style="max-height:56vh;overflow:auto"><table class="tbl eco-t"><tr><th class="l">Club</th><th>Caja</th><th>Deuda</th><th>Balance anual</th><th>Presidente</th><th>Estado</th></tr>${here().map(id => { const e = C.ecoOf(C.club(id)); return `<tr><td class="l">${crest(id, 18)} ${esc(cn(id))}</td><td>${money(e.cash)}</td><td>${money(e.debt)}</td><td>${e.last ? money(e.last.bal) : '—'}</td><td>${'★'.repeat(e.pres.q)}</td><td>${e.status === 'ok' ? '✅' : e.status === 'warn' ? '⚠️' : '🔴 ' + esc(e.msg || '')}</td></tr>`; }).join('')}</table></div>`;
      else if (tab === 'man') { const sq = sqOf(s, sel.s); const P = sq.players.slice().sort((a, b) => b.ovr - a.ovr); const pl = P.find(p => p.id === sel.p) || P[0]; sel.p = pl && pl.id; const bq = sqOf(s, sel.b); body = `<div class="grid g2"><div><label>Club que ficha</label><select data-c="mx-b">${ids.map(id => `<option value="${id}" ${sel.b === id ? 'selected' : ''}>${esc(cn(id))} (${money(C.ecoOf(C.club(id)).cash)})</option>`).join('')}</select></div><div><label>Club vendedor</label><select data-c="mx-s">${ids.map(id => `<option value="${id}" ${sel.s === id ? 'selected' : ''}>${esc(cn(id))}</option>`).join('')}</select></div></div>
        <label>Jugador</label><select data-c="mx-p" style="width:100%">${P.map(p => `<option value="${p.id}" ${sel.p === p.id ? 'selected' : ''}>${esc(p.name)} · ${p.pos} · ${p.age}a · ${p.ovr}/${C.potOf(p)} · ${money(C.pValue(p, null, sel.s))}</option>`).join('')}</select>
        ${pl ? `<div class="card" style="margin:8px 0">Valor: <b>${money(C.pValue(pl, null, sel.s))}</b> · Sueldo: <b>${money(C.pSal(pl))}/año</b> · Contrato: ${ctrOf(pl)} año(s) ${pl.inj > 0 ? `· <span class="inj">✚ lesionado ${pl.inj}</span>` : ''}</div>` : ''}
        <div class="row" style="gap:6px;flex-wrap:wrap"><select data-c="mx-t"><option value="buy" ${sel.type === 'buy' ? 'selected' : ''}>Compra</option><option value="swap" ${sel.type === 'swap' ? 'selected' : ''}>Intercambio</option><option value="loan" ${sel.type === 'loan' ? 'selected' : ''}>Préstamo</option><option value="loanopt" ${sel.type === 'loanopt' ? 'selected' : ''}>Préstamo con opción de compra</option></select>
        ${sel.type === 'swap' ? `<select id="mx-sw">${bq.players.map(p => `<option value="${p.id}">${esc(p.name)} (${p.ovr})</option>`).join('')}</select>` : ''}<label class="sm-t mut">Precio (miles)<input type="number" id="mx-pr" value="${pl && sel.type !== 'swap' ? Math.round(C.pValue(pl, null, sel.s) / 1e3) : 0}" style="width:100px"></label><button class="pri" data-a="mx-go">Llevar a cabo el fichaje</button></div>`; }
      else if (tab === 'free') body = `${chk('autoFree', 'Los jugadores libres firman contrato automáticamente al cerrar cada temporada')}<div class="row" style="margin-bottom:8px"><button class="sm pri" data-a="fr-auto" ${s.free.length ? '' : 'disabled'}>🎲 Que decida el simulador</button><span class="mut sm-t">${s.free.length} jugador(es) libre(s). Cada uno va al club que más lo necesita, que está a su nivel y puede pagarle.</span></div><div class="eco-scr" style="max-height:50vh;overflow:auto"><table class="tbl eco-t"><tr><th class="l">Jugador</th><th>Edad</th><th>Pos</th><th>Media</th><th>Pot.</th><th>Sueldo</th><th>Fichar con</th></tr>${s.free.map((p, i) => `<tr><td class="l">${C.flagH(p.nat)} ${C.plBtn(p.name, p.id)}</td><td>${p.age}</td><td>${p.pos}</td><td>${p.ovr}</td><td>${C.potOf(p)}</td><td>${money(C.pSal(p))}</td><td><select id="fr-${i}">${ids.map(id => `<option value="${id}">${esc(cn(id))}</option>`).join('')}</select><button class="sm" data-a="fr-go" data-i="${i}">Fichar</button></td></tr>`).join('') || '<tr><td colspan="7" class="mut">No hay jugadores libres todavía (aparecen al vencer contratos o rescindir).</td></tr>'}</table></div><div class="mut sm-t">Para rescindir un contrato, usá la lista del club en “Fichajes manuales” → vendedor → botón Rescindir.</div>`;
      else if (tab === 'sp') { Tn.sponsorOffers(s); const wait = t => s.sp.offers.filter(o => !o.st && t.includes(o.id)).length; body = `${chk('autoSpon', 'Los contratos con las marcas se gestionan automáticamente')}${C.divBar(s, div, 'eco-div', wait)}<div class="row" style="gap:6px"><button class="sm pri" data-a="sp-all">Aceptar todas</button><button class="sm" data-a="sp-none">Rechazar todas</button><button class="sm" data-a="sp-auto">🎲 Que decida el simulador (todas las divisiones)</button></div><div class="eco-scr" style="max-height:50vh;overflow:auto;margin-top:6px">${s.sp.offers.map((o, i) => !inDiv(o.id) ? '' : `<div class="row" style="gap:6px;margin:3px 0">${crest(o.id, 20)}<span class="nowrap" style="width:140px">${esc(cn(o.id))}</span><b style="flex:1">🏷️ ${esc(o.brand)}</b><span>${money(o.amt)}/año</span><span class="pill">${o.yrs} año(s)</span>${o.st ? `<span class="pill">${o.st === 'a' ? '✅' : '❌'}</span>` : `<button class="sm" data-a="sp-a" data-i="${i}">Aceptar</button><button class="sm" data-a="sp-r" data-i="${i}">Rechazar</button>`}</div>`).join('')}</div>`; }
      else if (tab === 'inj') { const L = []; ids.forEach(id => sqOf(s, id).players.filter(p => p.inj > 0).forEach(p => L.push([id, p]))); body = L.map(([id, p]) => `<div class="row" style="gap:6px;margin:3px 0">${crest(id, 20)}<span class="nowrap" style="width:150px">${esc(cn(id))}</span><b style="flex:1">${C.plBtn(p.name, p.id, id)}</b><span class="inj">✚ ${p.inj} partido(s)</span><button class="sm" data-a="inj-q" data-c="${id}" data-p="${p.id}">Curar</button></div>`).join('') || '<div class="mut">No hay lesionados.</div>'; }
      else body = `${chk('autoAcad', 'Gestionar las canteras automáticamente: al cerrar cada temporada los clubes invierten, contratan ojeadores y suben juveniles solos')}
        ${C.divBar(s, div, 'eco-div')}<div class="ca-bar"><button class="pri" data-a="ca-all" data-k="inv" title="Cada club decide si le conviene: nunca arriesga los sueldos">💰 Invertir en cantera</button><button data-a="ca-all" data-k="sc">🔭 Contratar ojeadores</button><span class="sp"></span><button data-a="ca-all" data-k="up">💪 Reforzar clubes con sus canteras</button></div>
        <p class="mut sm-t" style="margin:0 0 8px">Los botones de arriba actúan sobre los clubes de la división que estás viendo. Cada uno gasta solo lo que puede según su caja y su presidente.</p>
        <div class="eco-scr ca-list">${here().map(id => { const c = C.club(id), a = acadOf(c), E = C.ecoOf(c), top = a.youth.slice().sort((x, y) => potEst(y, a) - potEst(x, a))[0], cost = Tn.acadCost(a.lv); return `<div class="ca-row">${crest(id, 28)}<div class="ca-n"><b class="nowrap">${esc(cn(id))}</b><span class="mut sm-t">Caja ${money(E.cash)}</span></div><div class="ca-lv" title="Nivel ${a.lv} de 15"><span>Nivel ${a.lv} · ${TIERN(a.lv)}</span><i style="--v:${a.lv / 15}"></i></div><div class="ca-y sm-t"><span>${a.youth.length} juveniles · ${a.scouts.length ? a.scouts.map(o => '★'.repeat(o.lv)).join(' ') : 'sin ojeadores'}</span><span class="mut">${top ? `Mejor: ${esc(C.shortName(top.name, top.nat))}, ${top.age} años, ${top.ovr} → ~${potEst(top, a)}` : ''}</span></div><div class="ca-b"><button class="sm" data-a="ca-one" data-k="inv" data-id="${id}" ${a.lv >= 15 || E.cash < cost ? 'disabled' : ''} title="Subir la cantera un nivel">💰 ${a.lv >= 15 ? 'Máx.' : money(cost)}</button><button class="sm" data-a="ca-one" data-k="up" data-id="${id}" title="Reforzar el plantel con su cantera">💪</button><button class="sm" data-a="ca-see" data-id="${id}" title="Ver la cantera">👁️</button></div></div>`; }).join('')}</div>`;
      $('.md', ov).innerHTML = `<h3>💼 Economía y fichajes · temporada ${s.season}${C.xBtn}</h3><div class="tabs">${tabs.map(t => `<button class="${tab === t[0] ? 'on' : ''}" data-a="eco2-tab" data-t="${t[0]}">${t[1]}</button>`).join('')}</div>${body}`; const sc = ov.querySelector('.eco-scr'); if (sc) sc.scrollTop = keep; };
    d();
    A['eco2-tab'] = e => { tab = e.dataset.t; d(); }; A['eco-div'] = e => { div = e.dataset.v; d(); }; I['eco-auto'] = e => { s[e.dataset.k] = e.checked; C.save(); };
    A['fr-auto'] = () => { const n = Tn.autoFree(s), left = s.free.length; C.save(); C.toast(`🆓 ${n} libre(s) firmaron contrato${left ? ` · ${left} no encontraron club` : ''}`, 4000); d(); };
    const CA = { inv: (id, f) => Tn.invest(s, id, f), sc: id => Tn.hireScout(s, id), up: id => Tn.academyBoost(s, id) };
    A['ca-one'] = e => { const id = e.dataset.id, k = e.dataset.k, v = CA[k](id, true); C.save(); C.toast(k === 'up' ? (v ? `⬆️ ${v} juvenil(es) de ${cn(id)} al primer equipo` : 'Ningún juvenil mejora a ese plantel todavía') : v ? `💰 ${cn(id)} invirtió ${money(v)}` : 'No le alcanza la plata'); d(); };
    A['ca-all'] = e => { const k = e.dataset.k, L = here(), r = L.map(id => CA[k](id)).filter(Boolean), sum = r.reduce((t, v) => t + v, 0), no = L.length - r.length; C.save(); C.toast(k === 'up' ? (sum ? `⬆️ ${sum} juveniles subieron en ${r.length} clubes` : 'Ningún juvenil mejora a su plantel todavía') : r.length ? `${k === 'inv' ? '💰' : '🔭'} ${r.length} club(es) gastaron ${money(sum)}${no ? ` · ${no} prefirieron guardar la plata` : ''}` : 'Ningún club quiso gastar: no les sobra caja', 4500); d(); };
    A['ca-see'] = e => C.academyModal(C.club(e.dataset.id), s, () => { if (document.body.contains(ov)) d(); }, true);
    I['mx-b'] = e => { sel.b = e.value; d(); }; I['mx-s'] = e => { sel.s = e.value; sel.p = null; d(); }; I['mx-p'] = e => { sel.p = e.value; d(); }; I['mx-t'] = e => { sel.type = e.value; d(); };
    A['mx-go'] = () => {
      const bs = sel.b, ss = sel.s; if (bs === ss) { C.toast('Elegí dos clubes distintos'); return; } if (!sqOf(s, ss).players.some(p => p.id === sel.p)) return;
      const r = E('deal', s, sel.type, bs, ss, sel.p, (+$('#mx-pr', ov).value || 0) * 1e3, ($('#mx-sw', ov) || {}).value); if (r === false) C.toast('🚫 ' + cn(bs) + ' tiene restricción para fichar'); if (!r) return;
      C.save(); C.toast('Fichaje realizado'); sel.p = null; d();
    };
    A['fr-go'] = e => { const i = +e.dataset.i, p = s.free[i]; if (!p) return; const to = $('#fr-' + i, ov).value; if (C.ecoOf(C.club(to)).ban) { C.toast('🚫 Ese club tiene restricción para fichar'); return; } E('signFree', s, i, to); C.save(); d(); };
    const accept = o => Tn.sponsorSign(s, o);
    A['sp-a'] = e => { accept(s.sp.offers[+e.dataset.i]); C.save(); d(); }; A['sp-r'] = e => { s.sp.offers[+e.dataset.i].st = 'r'; C.save(); d(); };
    A['sp-all'] = () => { s.sp.offers.forEach(o => { if (!o.st && inDiv(o.id)) accept(o); }); C.save(); d(); }; A['sp-none'] = () => { s.sp.offers.forEach(o => { if (!o.st && inDiv(o.id)) o.st = 'r'; }); C.save(); d(); };
    A['sp-auto'] = () => { const n = Tn.autoSponsors(s); C.save(); C.toast(`🏷️ ${n} contratos firmados`); d(); };
    A['inj-q'] = e => { const p = sqOf(s, e.dataset.c).players.find(x => x.id === e.dataset.p); if (p) { p.inj = 0; Tn.heal(s, e.dataset.c, p.id); } C.save(); d(); };
  };
})(globalThis.CLS);

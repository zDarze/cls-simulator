/* Transfermarket: ofertas del simulador, ofertas propias, pases internacionales e historial */
(function (C) {
  'use strict';
  const A = C.A, I = C.I, esc = C.esc, $ = C.$, Tn = C.Tourn, cn = C.clubName, E = C.E, M = 1e6;
  const crest = (id, s) => C.crest(C.club(id), s || 22), sqOf = Tn.sqOf, ids = Tn.clubIds;
  const inM = v => Math.round(v / M * 10) / 10;

  /* precios, presupuestos, pases y ofertas del simulador: rust/motor/src/mercado.rs */
  C.enMotor(Tn, 'budget', 'mktGen', 'mktConfirm');
  /** El simulador responde las ofertas. only (opcional) = función que elige cuáles */
  Tn.mktAuto = (s, only) => E('mktAuto', s, only ? s.mkt.offers.filter(only).map(o => o.id) : null);
  const price = o => E('offerPrice', o);
  /** 'g' puede comprarlo, 'y' lo compra por poco, 'r' no le alcanza */
  const afford = (s, id, v) => { const b = Tn.budget(s, id); return b >= v * 1.2 ? 'g' : b >= v && b > 0 ? 'y' : 'r'; };

  /* ---------- Piezas de interfaz ---------- */
  const opts = (L, cur) => L.map(([v, t]) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(t)}</option>`).join('');
  const pill = p => `<span class="pill">${p.pos} · ${p.age} años · ${p.ovr}</span>`;
  /** Divisiones del sistema. Una copa que juegan clubes de las ligas no es una división */
  const divs = Tn.divs = s => { const L = s.comps.filter(c => c.mode !== 'links').map(c => ({ id: c.id, name: c.name, cup: Tn.isCup({ cfg: c.cfg }), teams: ((Tn.sysTourn(s, c.id) || c).teams || []).filter(id => C.club(id)) })).filter(d => d.teams.length), inLg = new Set(L.filter(d => !d.cup).flatMap(d => d.teams)); return L.filter(d => !d.cup || d.teams.some(id => !inLg.has(id))); };
  /** ¿El club juega en esa división? '*' = todas */
  Tn.inDiv = (s, div, id) => { if (div === '*' || !div) return true; const d = divs(s).find(x => x.id === div); return !d || d.teams.includes(id); };
  /** Selector de división: un botón por división y otro para ver todas. count (opcional) devuelve cuántas cosas quedan pendientes para esos clubes */
  C.divBar = (s, cur, act, count) => { const D = divs(s); if (D.length < 2) return ''; const b = (v, n, teams) => { const k = count ? count(teams) : 0; return `<button role="tab" aria-selected="${cur === v}" class="${cur === v ? 'on' : ''}" data-a="${act}" data-v="${v}">${esc(n)}${k ? `<i>${k}</i>` : ''}</button>`; }; return `<div class="seg" role="tablist" aria-label="División">${D.map(x => b(x.id, x.name, x.teams)).join('')}${b('*', 'Todas', [...new Set(D.flatMap(x => x.teams))])}</div>`; };
  /** Navegador división → club → jugador; u guarda la selección */
  const browser = (s, u) => {
    const D = divs(s), d = D.find(x => x.id === u.div) || D[0]; if (!d) return '<div class="mut">Este campeonato no tiene divisiones con clubes.</div>'; u.div = d.id; if (!d.teams.includes(u.club)) u.club = d.teams[0];
    const q = sqOf(s, u.club), P = q.players.slice().sort((a, b) => b.ovr - a.ovr); if (!P.some(p => p.id === u.pid)) u.pid = null;
    return `<div class="grid g2"><div><label>1 · División</label><select data-c="mk-div" style="width:100%">${opts(D.map(x => [x.id, x.name]), d.id)}</select></div><div><label>2 · Club</label><select data-c="mk-club" style="width:100%">${opts(d.teams.map(id => [id, cn(id)]).sort((a, b) => a[1].localeCompare(b[1])), u.club)}</select></div></div>
      <label>3 · Jugador de ${esc(cn(u.club))}</label><div class="mk-list">${P.map(p => `<div class="it ${p.id === u.pid ? 'sel' : ''}" data-a="mk-pl" data-id="${p.id}">${C.flagH(p.nat)} <span class="nowrap" style="flex:1">${esc(p.name)}${q.captain === p.id ? ' 🎗️' : ''}${p.inj > 0 ? ` <span class="inj">✚${p.inj}</span>` : ''}${p.loan ? ' 🔁' : ''}</span>${pill(p)}<b>${C.money(C.pValue(p, q, u.club))}</b></div>`).join('')}</div>`;
  };
  const buyers = (s, v, not, act) => {
    const L = ids(s).filter(id => id !== not).map(id => ({ id, b: Tn.budget(s, id), k: afford(s, id, v) })).sort((a, b) => b.b - a.b);
    return `<div class="row sm-t" style="gap:12px;margin:6px 0"><span><i class="mk-dot g"></i> Lo puede comprar</span><span><i class="mk-dot y"></i> Lo compra por poco</span><span><i class="mk-dot r"></i> No le alcanza</span></div>
      <div class="mk-clubs">${L.map(x => `<button class="mk-c ${x.k}" data-a="${act}" data-id="${x.id}" ${x.k === 'r' ? 'disabled' : ''}>${crest(x.id, 24)}<span class="nowrap">${esc(cn(x.id))}</span><b>${C.money(x.b)}</b></button>`).join('')}</div>`;
  };
  const histHTML = (s, f) => {
    const L = (s.xfers || []).filter(x => f === 'all' || x.kind !== 'L'), by = new Map(); L.forEach(x => { if (!by.has(x.season)) by.set(x.season, []); by.get(x.season).push(x); });
    return `<div class="row" style="gap:6px;margin-bottom:8px"><button class="sm ${f === 'int' ? 'pri' : ''}" data-a="mk-hf" data-v="int">🌍 Internacionales</button><button class="sm ${f === 'all' ? 'pri' : ''}" data-a="mk-hf" data-v="all">Todos los pases</button></div>
      ${[...by].map(([n, X]) => { const sum = k => X.filter(x => x.kind === k).reduce((t, x) => t + x.v, 0); return `<details class="card" style="margin-bottom:8px" open><summary class="b" style="cursor:pointer">Temporada ${X[0].year || n} <span class="mut sm-t">· ${X.length} pase(s) · compras al exterior ${C.money(sum('B'))} · ventas al exterior ${C.money(sum('S'))}</span></summary>
        ${X.map(x => `<div class="row" style="gap:6px;margin:4px 0"><span class="pill">${x.kind === 'B' ? '🛬 Compra' : x.kind === 'S' ? '🛫 Venta' : x.loan ? '🔁 Préstamo' : '💱 Pase'}</span><b>${C.flagH(x.nat)} ${esc(x.name)}</b>${pill(x)}<span class="mut sm-t" style="flex:1">${esc(x.from)} → ${esc(x.to)}</span><b>${C.money(x.v)}</b></div>`).join('')}</details>`; }).join('') || `<div class="mut">Todavía no hay ${f === 'int' ? 'compras ni ventas internacionales' : 'pases'} registrados.</div>`}`;
  };

  /* ---------- Ventana del mercado ---------- */
  const open = (s, tab, only) => {
    const ov = C.modal('', 'xl', () => { if (C.scr === 'lview') C.go('lview', C.arg); }), u = { odiv: (divs(s)[0] || {}).id, hf: 'int', v: null, f: { name: '', age: 24, nat: 'AR', pos: 'DEL', ovr: 75, pot: 80, from: '', v: null }, dst: '', dstId: null }; const { A, I } = C.local(ov);
    const TABS = [['off', '📨 Ofertas'], ['new', '🛒 Crear oferta'], ['buy', '🛬 Fichaje internacional'], ['sell', '🛫 Venta al exterior'], ['hist', '🕓 Historial']];
    const cur = () => { const q = u.club && sqOf(s, u.club), p = q && q.players.find(x => x.id === u.pid); return p ? { q, p, v: u.v != null ? u.v : C.pValue(p, q, u.club) } : null; };
    const fVal = () => { const f = u.f; return f.v != null ? f.v : C.pValue({ age: f.age, ovr: f.ovr, pot: Math.max(f.pot, f.ovr), nat: f.nat }); };
    const offHTML = () => {
      const K = s.mkt; if (!K.offers.length) return `<div class="mut">No hay ofertas del simulador. ${s.market ? '' : 'Podés activarlas en ✏️ Editar → Extras del campeonato.'}</div>`;
      const view = K.offers.filter(o => Tn.inDiv(s, u.odiv, o.seller)), all = u.odiv === '*';
      return `${C.divBar(s, u.odiv, 'mk-odiv', t => K.done ? 0 : K.offers.filter(o => o.st === 'p' && t.includes(o.seller)).length)}${K.done ? '<div class="pill">✔ Ofertas resueltas</div>' : view.length ? `<div class="row" style="gap:6px;flex-wrap:wrap"><button class="sm pri" data-a="mk-all" data-v="a">Aceptar ${all ? 'todas' : 'estas ' + view.length}</button><button class="sm dng" data-a="mk-all" data-v="r">Rechazar ${all ? 'todas' : 'estas ' + view.length}</button><button class="sm" data-a="mk-auto">🎲 Dejárselo al simulador</button></div>` : ''}
      ${view.map(o => `<div class="card mk-off ${K.done ? '' : 'st-' + o.st}"><div class="mk-txt">${crest(o.buyer, 24)}<b>${esc(cn(o.buyer))}</b><span class="mut">quiere a</span><b>${C.flagH(o.nat)} ${esc(o.name)}</b>${pill(o)}<span class="mut">de</span>${crest(o.seller, 24)}<b>${esc(cn(o.seller))}</b><span class="pill">${o.loan ? '🔁 Préstamo 1 año · ' : '💰 '}${C.money(price(o))}</span>${o.fig ? `<span class="mut sm-t" style="flex-basis:100%">🌟 Gran temporada: ${esc(o.fig)}</span>` : ''}</div><div class="mk-act">${K.done ? `<span class="pill ${o.st === 'a' ? 'wk-ok' : ''}">${o.st === 'a' ? '✔ Fichado' : o.st === 'x' ? '✕ Ya no se pudo hacer' : '✕ Rechazada'}</span>` : `<button class="sm ${o.st === 'a' ? 'yes' : ''}" aria-pressed="${o.st === 'a'}" data-a="mk-one" data-id="${o.id}" data-v="a">${o.st === 'a' ? '✔ Aceptada' : 'Aceptar'}</button><button class="sm ${o.st === 'r' ? 'no' : ''}" aria-pressed="${o.st === 'r'}" data-a="mk-one" data-id="${o.id}" data-v="r">${o.st === 'r' ? '✕ Rechazada' : 'Rechazar'}</button>`}</div></div>`).join('') || '<div class="mut" style="padding:12px 0">Nadie ofertó por jugadores de esta división.</div>'}
      ${K.done ? '' : `<div class="row" style="margin-top:10px"><button class="pri" data-a="mk-ok">Confirmar ofertas</button><span class="mut sm-t">${K.offers.filter(o => o.st === 'a').length} aceptadas · ${K.offers.filter(o => o.st === 'p').length} pendientes en todas las divisiones (se toman como rechazadas)</span></div>`}`;
    };
    const money = (lbl, v, c, ref) => `<div class="row" style="gap:8px;margin:8px 0"><label style="margin:0">${lbl} <input type="number" min="0" step="0.1" value="${inM(v)}" data-c="${c}" style="width:100px"> millones</label><span class="mut sm-t">Valor de referencia: ${C.money(ref)}</span></div>`;
    const newHTML = () => { const x = cur(); return browser(s, u) + (cur() ? `<div class="card" style="margin-top:10px"><b>4 · ¿Quién compra a ${esc(x.p.name)}?</b>${money('Precio', x.v, 'mk-v', C.pValue(x.p, x.q, u.club))}${buyers(s, x.v, u.club, 'mk-buy')}</div>` : '<p class="mut">Elegí un jugador para ver qué clubes lo pueden comprar.</p>'); };
    const buyHTML = () => { const f = u.f, v = fVal(), n = (k, l, a, b) => `<div style="flex:1;min-width:80px"><label>${l}</label><input type="number" min="${a}" max="${b}" value="${f[k]}" data-c="mk-f" data-k="${k}" style="width:100%"></div>`;
      return `<p class="mut sm-t">Creá el perfil del jugador extranjero, poné el precio y elegí qué club del campeonato lo compra.</p>
      <div class="row" style="align-items:flex-end"><div style="flex:3;min-width:180px"><label>Nombre</label><input value="${esc(f.name)}" data-c="mk-f" data-k="name" placeholder="Nombre y apellido" style="width:100%"></div><button class="sm" data-a="mk-rnd" title="Nombre al azar según la nacionalidad">🎲</button><div style="flex:3;min-width:180px"><label>Club o liga de origen</label><input value="${esc(f.from)}" data-c="mk-f" data-k="from" placeholder="Ej: Ajax (Países Bajos)" style="width:100%"></div></div>
      <div class="row"><div style="flex:2;min-width:150px"><label>Nacionalidad</label><select data-c="mk-f" data-k="nat" style="width:100%">${C.natOpts(f.nat)}</select></div><div style="flex:1;min-width:80px"><label>Posición</label><select data-c="mk-f" data-k="pos" style="width:100%">${opts(C.POS.map(x => [x, x]), f.pos)}</select></div>${n('age', 'Edad', 15, 45)}${n('ovr', 'Media', 1, 99)}${n('pot', 'Potencial', 1, 99)}</div>
      ${money('Precio', v, 'mk-fv', C.pValue({ age: f.age, ovr: f.ovr, pot: Math.max(f.pot, f.ovr), nat: f.nat }))}<b>Club que lo compra</b>${buyers(s, v, null, 'mk-fbuy')}`; };
    const sellHTML = () => { const x = cur(); return `<p class="mut sm-t">Vendé un jugador a una liga extranjera. El destino puede ser un nombre libre o un club que tengas cargado.</p>${browser(s, u)}${x ? `<div class="card" style="margin-top:10px"><b>4 · Destino de ${esc(x.p.name)}</b>
      <div class="row" style="margin-top:6px"><input value="${esc(u.dst)}" data-c="mk-dst" placeholder="Club o liga extranjera" style="flex:1;min-width:180px" ${u.dstId ? 'disabled' : ''}><button class="sm" data-a="mk-assoc">${u.dstId ? crest(u.dstId, 18) + ' ' + esc(cn(u.dstId)) : '🔗 Asociar a uno de mis clubes'}</button>${u.dstId ? '<button class="sm" data-a="mk-unassoc">✕</button>' : ''}</div>
      ${u.dstId ? '<div class="mut sm-t">El jugador se suma al plantel de ese club.</div>' : ''}${money('Precio', x.v, 'mk-v', C.pValue(x.p, x.q, u.club))}<button class="pri" data-a="mk-sell">🛫 Vender</button></div>` : ''}`; };
    const d = () => {
      const top = [...ov.querySelectorAll('.mk-list')].map(x => x.scrollTop), tabs = only ? TABS.slice(4) : TABS;
      $('.md', ov).innerHTML = `<h3>💱 Mercado de pases — ${Tn.sysLab(s).toLowerCase()}${C.xBtn}</h3><div class="tabs">${tabs.map(t => `<button class="${tab === t[0] ? 'on' : ''}" data-a="mk-tab" data-t="${t[0]}">${t[1]}</button>`).join('')}</div>${{ off: offHTML, new: newHTML, buy: buyHTML, sell: sellHTML, hist: () => histHTML(s, u.hf) }[tab]()}`;
      ov.querySelectorAll('.mk-list').forEach((x, i) => { x.scrollTop = top[i] || 0; });
    };
    const done = t => { C.save(); C.toast(t); u.pid = null; u.v = null; d(); };
    d();
    A['mk-tab'] = e => { tab = e.dataset.t; u.v = null; d(); }; A['mk-hf'] = e => { u.hf = e.dataset.v; d(); };
    const seen = o => Tn.inDiv(s, u.odiv, o.seller); A['mk-odiv'] = e => { u.odiv = e.dataset.v; d(); };
    /* un jugador se vende una sola vez: aceptar una oferta rechaza las demás por él. La primera de la lista es la más alta */
    const solo = o => { if (o.st === 'a') s.mkt.offers.forEach(x => { if (x !== o && x.pid === o.pid) x.st = 'r'; }); };
    A['mk-one'] = e => { const o = s.mkt.offers.find(x => x.id === e.dataset.id), v = e.dataset.v; o.st = o.st === v ? 'p' : v; solo(o); C.save(); d(); };
    A['mk-all'] = e => { s.mkt.offers.filter(seen).reverse().forEach(o => { o.st = e.dataset.v; solo(o); }); C.save(); d(); };
    A['mk-auto'] = () => { s.mkt.offers.filter(seen).forEach(o => o.st = 'p'); Tn.mktAuto(s, seen); C.save(); d(); };
    A['mk-ok'] = () => { const n = Tn.mktConfirm(s); done(`Ofertas resueltas: ${n} pase(s)`); };
    I['mk-div'] = e => { u.div = e.value; u.club = u.pid = u.v = null; d(); }; I['mk-club'] = e => { u.club = e.value; u.pid = u.v = null; d(); }; A['mk-pl'] = e => { u.pid = e.dataset.id; u.v = null; d(); };
    I['mk-v'] = e => { u.v = Math.max(0, +e.value || 0) * M; d(); };
    A['mk-buy'] = e => { const x = cur(), to = e.dataset.id, from = u.club; if (!x) return; C.confirm(`¿${cn(to)} compra a ${x.p.name} (${cn(from)}) por ${C.money(x.v)}?`, () => { if (E('transfer', s, from, to, x.p.id, x.v)) done(`💱 ${x.p.name} pasa a ${cn(to)}`); else C.toast('El pase no se pudo hacer'); }, 'Comprar', true); };
    I['mk-f'] = e => { const k = e.dataset.k, f = u.f; f[k] = ['age', 'ovr', 'pot'].includes(k) ? C.clamp(Math.round(+e.value) || 1, k === 'age' ? 15 : 1, k === 'age' ? 45 : 99) : e.value; if (['age', 'ovr', 'pot', 'nat'].includes(k)) { f.v = null; d(); } };
    I['mk-fv'] = e => { u.f.v = Math.max(0, +e.value || 0) * M; d(); }; A['mk-rnd'] = () => { u.f.name = C.nameFor(u.f.nat); d(); };
    A['mk-fbuy'] = e => {
      const f = u.f, to = e.dataset.id, v = fVal(); if (!f.name.trim()) { C.toast('Ponele un nombre al jugador'); return; }
      C.confirm(`¿${cn(to)} compra a ${f.name} por ${C.money(v)}?`, () => {
        const p = E('buyAbroad', s, to, f, v); if (!p) { C.toast('No le alcanza'); return; }
        f.name = ''; f.v = null; done(`🛬 ${p.name} llega a ${cn(to)}`);
      }, 'Fichar', true);
    };
    I['mk-dst'] = e => { u.dst = e.value; }; A['mk-unassoc'] = () => { u.dstId = null; d(); };
    A['mk-assoc'] = () => C.pickClubs({ title: 'Club de destino', exclude: [u.club], onDone: x => { u.dstId = x[0]; d(); } });
    A['mk-sell'] = () => {
      const x = cur(), from = u.club, dst = u.dstId, name = dst ? cn(dst) : u.dst.trim() || 'Liga extranjera'; if (!x) return;
      C.confirm(`¿Vender a ${x.p.name} a ${name} por ${C.money(x.v)}?`, () => {
        E('sellAbroad', s, from, x.p.id, x.v, dst, name);
        done(`🛫 ${x.p.name} se va a ${name}`);
      }, 'Vender', true);
    };
  };
  A['lv-mkt'] = () => { const s = C.arg.sys; Tn.mktGen(s); open(s, s.mkt.done ? 'new' : 'off'); };
  A['mk-hist'] = () => open(C.arg.sys, 'hist', true);
})(globalThis.CLS);

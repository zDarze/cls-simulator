/* UI ronda 4: torneos agrupados, ascensos/descensos, estadísticas históricas e ídolos, modo gira */
(function (C) {
  'use strict';
  const A = C.A, I = C.I, S = C.S, esc = C.esc, $ = C.$, Tn = C.Tourn, cn = C.clubName;
  const crest = (id, s) => C.crest(C.club(id), s || 22);

  /* ================= 1. Torneos agrupados por nombre ================= */
  C.tgSel = C.tgSel || {};
  S.tmenu = () => {
    const groups = {}; C.db.tourns.filter(t => !t.sys && !t.intl && !t.fr).forEach(t => (groups[t.key] = groups[t.key] || []).push(t));
    const cards = Object.values(groups).map(list => {
      list.sort((a, b) => (a.created || 0) - (b.created || 0)); const key = list[0].key;
      const sel = list.find(t => t.id === C.tgSel[key]) || list[list.length - 1]; const fmt = (Tn.FORMATS.find(f => f.id === sel.cfg.format) || {}).n;
      const champs = list.filter(t => t.done).length;
      return `<div class="card col"><div class="row"><b style="font-size:17px">${esc(sel.name)}</b><span class="pill">${list.length} temporada${list.length > 1 ? 's' : ''}</span><span class="sp"></span>${sel.done ? '<span class="pill" style="color:#2ecc71">✔ terminado</span>' : '<span class="pill">en juego</span>'}</div>
      <div class="row"><label class="mut sm-t" style="margin:0">Temporada:</label><select data-c="tg-sel" data-k="${esc(key)}" style="flex:1">${list.map(t => `<option value="${t.id}" ${t.id === sel.id ? 'selected' : ''}>${esc(t.season)}${t.done ? ' · 🏆 ' + esc(cn(t.champion)) : ' · en juego'}</option>`).join('')}</select></div>
      <div class="mut sm-t">${fmt} · ${sel.teams.length} clubes · ${sel.played} partidos${champs ? ' · ' + champs + ' terminada' + (champs > 1 ? 's' : '') : ''}</div>${sel.done ? `<div>🏆 ${crest(sel.champion, 24)} <b>${esc(cn(sel.champion))}</b></div>` : ''}
      <div class="row"><button class="sm" data-a="tm-open" data-id="${sel.id}">Abrir</button><button class="sm" data-a="tg-pal" data-id="${sel.id}">🏆 Palmarés</button><button class="sm" data-a="tm-exp" data-id="${sel.id}">⬆️ Formato</button><button class="sm dng" data-a="tm-del" data-id="${sel.id}" title="Eliminar esta temporada">🗑️</button></div></div>`;
    });
    return `<div class="top"><button data-a="back">← Inicio</button><h2>🏆 Torneos</h2><span class="sp"></span>${C.coinsHTML()}<button class="pri" data-a="go" data-s="tcreate">+ Crear torneo</button></div>
    <div class="grid g2">${cards.join('') || '<div class="card mut">No tenés torneos guardados. ¡Creá el primero!</div>'}</div>
    <div class="row" style="margin-top:12px"><button class="sm" data-a="tm-imp">⬇️ Importar formato de torneo</button>${C.papelBtn()}</div>`;
  };
  I['tg-sel'] = el => { C.tgSel[el.dataset.k] = el.value; C.go('tmenu'); };
  A['tg-pal'] = el => { const T = C.db.tourns.find(t => t.id === el.dataset.id); const prev = C.arg; C.arg = { T }; A['tv-hist'](); C.arg = prev; };

  /* ================= 2. Ascensos y descensos ================= */
  /** c.movAdj[k] = { up, down }: lo que el usuario sumó o restó a mano a cada contador ('' = fuera de los campeonatos libres) */
  const movCount = (c, k) => { const r = { up: 0, down: 0 }, off = c.movOff || {}; (c.moves || []).forEach(m => { if (!off[m.k] && (k == null || m.k === k)) r[m.t]++; }); Object.entries(c.movAdj || {}).forEach(([j, a]) => { if (!off[j] && (k == null || j === k)) { r.up += a.up || 0; r.down += a.down || 0; } }); return r; };
  A.moves = el => {
    const c = C.club(el.dataset.id); const ov = C.modal('', 'w'); const { I } = C.local(ov); const d = () => {
      const ks = {}; (c.moves || []).forEach(m => (ks[m.k] = ks[m.k] || { kn: m.kn })); Object.keys(c.movAdj || {}).forEach(k => { if (k && !ks[k]) ks[k] = { kn: (C.db.systems.find(x => x.id === k.split('|')[0]) || {}).name || 'Campeonato libre' }; });
      const num = (k, t, v) => `<label class="mv-n" title="${t === 'up' ? 'Ascensos' : 'Descensos'}">${t === 'up' ? '⬆️' : '⬇️'} <input type="number" min="0" step="1" value="${v}" data-c="mv-n" data-k="${esc(k)}" data-t="${t}" aria-label="${t === 'up' ? 'Ascensos' : 'Descensos'}"></label>`;
      const tot = movCount(c);
      $('.md', ov).innerHTML = `<h3>↕️ Ascensos y descensos de ${esc(c.name)}${C.xBtn}</h3>
      <div class="row" style="font-size:20px;gap:18px"><span>⬆️ <b>${tot.up}</b> ascensos</span><span>⬇️ <b>${tot.down}</b> descensos</span></div>
      <p class="mut sm-t">Elegí qué campeonatos libres cuentan para este contador.</p>
      ${Object.entries(ks).map(([k, v]) => { const m = movCount(c, k), off = (c.movOff || {})[k]; return `<div class="row mv-ed"><label class="row" style="color:var(--tx);margin:4px 0;flex:1"><input type="checkbox" data-c="mv-on" data-id="${c.id}" data-k="${esc(k)}" ${off ? '' : 'checked'}> ${esc(v.kn)}</label>${num(k, 'up', m.up)}${num(k, 'down', m.down)}</div>`; }).join('') || '<div class="mut">Este club todavía no tuvo ascensos ni descensos en un campeonato libre.</div>'}
      <div class="row mv-ed"><span style="flex:1">Cargados a mano <span class="mut sm-t">(fuera de los campeonatos libres)</span></span>${num('', 'up', movCount(c, '').up)}${num('', 'down', movCount(c, '').down)}</div>
      <p class="mut sm-t">Cambiá los números para corregir cuántos ascensos o descensos tiene el club; los del campeonato libre también se ven en sus contadores.</p>
      ${(c.moves || []).length ? `<table class="tbl" style="margin-top:8px"><tr><th>Temp.</th><th class="l">Torneo</th><th class="l">Movimiento</th></tr>${c.moves.slice().reverse().map(m => `<tr><td>${m.season}</td><td class="l">${esc(m.kn)}</td><td class="l">${m.t === 'up' ? '⬆️' : '⬇️'} ${esc(m.from)} → ${esc(m.to)}</td></tr>`).join('')}</table>` : ''}`;
    }; d();
    I['mv-n'] = e => { const k = e.dataset.k, t = e.dataset.t, base = (c.moves || []).filter(x => x.k === k && x.t === t).length, v = Math.max(0, Math.round(+e.value || 0)), A0 = c.movAdj = c.movAdj || {}, a = A0[k] = A0[k] || {}; a[t] = v - base; if (!a.up && !a.down) delete A0[k]; C.save(); d(); };
    I['mv-on'] = e => { const cc = C.club(e.dataset.id); cc.movOff = cc.movOff || {}; if (e.checked) delete cc.movOff[e.dataset.k]; else cc.movOff[e.dataset.k] = true; C.save(); d(); };
  };
  /** Primera división de cada escalera del sistema: la que recibe ascensos y no tiene ninguna arriba. Sin divisiones enlazadas, la primera liga */
  Tn.topDivs = s => { const L = s.links.filter(l => l.type !== 'clas'), low = new Set(L.map(l => l.to)), top = s.comps.filter(c => !low.has(c.id) && L.some(l => l.from === c.id)); return top.length ? top : s.comps.filter(c => c.mode !== 'links' && !Tn.isCup(c)).slice(0, 1); };
  /** Ascensos, descensos y temporadas en primera (top) de cada club en el sistema, contando la que está en juego */
  Tn.moveCount = s => {
    const R = {}, on = id => R[id] = R[id] || { id, up: 0, down: 0, top: 0 }, tops = Tn.topDivs(s).map(c => c.id), by = new Map(C.db.tourns.map(t => [t.id, t]));
    Tn.clubIds(s).forEach(on); Object.keys(s.topAdj || {}).forEach(on); s.history.forEach(h => Object.entries(h.res).forEach(([cid, r]) => { const T = by.get(r.tid); if (T) T.teams.forEach(id => { on(id); if (tops.includes(cid)) R[id].top++; }); })); if (Tn.sysStarted(s)) s.comps.forEach(c => { if (tops.includes(c.id)) c.teams.forEach(id => { on(id).top++; }); });
    return Object.values(R).filter(r => { const c = C.club(r.id); if (c) { r.top = Math.max(0, r.top + ((s.topAdj || {})[r.id] || 0)); (c.moves || []).forEach(x => { if (x.k.split('|')[0] === s.id && !(c.movOff || {})[x.k]) r[x.t]++; }); Object.entries(c.movAdj || {}).forEach(([k, a]) => { if (k.split('|')[0] === s.id && !(c.movOff || {})[k]) { r.up += a.up || 0; r.down += a.down || 0; } }); } return c; });
  };
  /** Vistas del contador: descensos, ascensos y clubes que jugaron en primera y nunca descendieron */
  Tn.CNT = {
    down: { n: 'Descensos', t: 'Contador de descensos', f: R => R.sort((a, b) => b.down - a.down || a.up - b.up) },
    up: { n: 'Ascensos', t: 'Contador de ascensos', f: R => R.sort((a, b) => b.up - a.up || a.down - b.down) },
    top: { n: 'Nunca descendieron', t: 'Nunca descendieron', f: R => R.filter(r => r.top && !r.down).sort((a, b) => b.top - a.top || a.up - b.up) }
  };
  /** Corrige a mano un contador del sistema: los ascensos y descensos van al ajuste del club para este sistema; las temporadas en primera, al del sistema */
  Tn.setCount = (s, id, t, v) => {
    const r = Tn.moveCount(s).find(x => x.id === id), c = C.club(id); if (!r || !c) return; const dv = Math.max(0, Math.round(+v || 0)) - (r[t] || 0); if (!dv) return;
    if (t === 'top') { const A0 = s.topAdj = s.topAdj || {}; A0[id] = (A0[id] || 0) + dv; if (!A0[id]) delete A0[id]; return; }
    const k = s.id + '|man', A0 = c.movAdj = c.movAdj || {}, a = A0[k] = A0[k] || {}; a[t] = (a[t] || 0) + dv; if (!a.up && !a.down) delete A0[k];
  };
  A['lv-cnt'] = el => {
    const s = C.db.systems.find(x => x.id === el.dataset.id), top = Tn.topDivs(s).map(c => c.name).join(' o '), ov = C.modal('', 'w'); const { A, I } = C.local(ov); let k = 'down', ed = false, all = Tn.moveCount(s), order = null;
    const d = () => { const V = Tn.CNT[k], rows = ed && order ? order.map(id => all.find(r => r.id === id)).filter(Boolean) : V.f(all.slice()), th = (x, l) => `<th class="${x === k ? 'on' : ''}">${l}</th>`, cell = (r, x) => ed ? `<td class="${x === k ? 'on' : ''}"><input class="cnt-in" type="number" min="0" step="1" inputmode="numeric" value="${r[x] || 0}" data-c="cnt-n" data-id="${r.id}" data-t="${x}" aria-label="${{ up: 'Ascensos', down: 'Descensos', top: 'Temporadas en primera' }[x]} de ${esc(cn(r.id))}"></td>` : `<td class="${x === k ? 'on' : ''}">${r[x] || '–'}</td>`;
      $('.md', ov).innerHTML = `<h3>↕️ Ascensos y descensos de ${esc(s.name)}${C.xBtn}</h3><div class="cnt-b"><div class="seg" role="tablist">${Object.entries(Tn.CNT).map(([x, v]) => `<button role="tab" aria-selected="${x === k}" class="${x === k ? 'on' : ''}" data-a="cnt-k" data-k="${x}">${v.n}</button>`).join('')}</div><span class="sp"></span><button class="${ed ? 'pri' : ''}" data-a="cnt-ed" aria-pressed="${ed}">${ed ? '✔ Listo' : '✏️ Editar números'}</button><button data-a="cnt-img" ${rows.length && !ed ? '' : 'disabled'}>🖼️ Exportar</button></div>
      ${ed ? `<p class="cnt-hint">Escribí la cantidad que quieras en cada casilla: se guarda sola y vale solo para este campeonato. Mientras editás se ven todos los clubes y el orden se actualiza al tocar <b>Listo</b>.</p>` : k === 'top' ? `<p class="mut sm-t">Clubes que jugaron en ${esc(top || 'primera')} y no descendieron ni una vez en este campeonato.</p>` : ''}${rows.length ? `<div class="statscroll" style="max-height:62vh"><table class="tbl cnt ${ed ? 'ed' : ''}"><tr><th>#</th><th class="l">Club</th>${th('up', 'Ascensos')}${th('down', 'Descensos')}${th('top', 'Temporadas en 1.ª')}</tr>${rows.map((r, i) => `<tr><td>${i + 1}</td><td class="l"><span class="fv-t">${crest(r.id, 24)}<b>${esc(cn(r.id))}</b></span></td>${['up', 'down', 'top'].map(x => cell(r, x)).join('')}</tr>`).join('')}</table></div>` : `<p class="mut">${k === 'top' ? 'Ningún club cumple las dos condiciones: todos los que pasaron por primera descendieron alguna vez.' : 'Este campeonato todavía no tiene clubes.'}</p>`}`; }; d();
    // al editar se ven todos los clubes (también los que esconde “Nunca descendieron”) y el orden queda fijo mientras escribes
    const fix = () => { order = all.slice().sort((a, b) => b[k] - a[k] || cn(a.id).localeCompare(cn(b.id))).map(r => r.id); };
    A['cnt-k'] = e => { k = e.dataset.k; if (ed) fix(); d(); };
    A['cnt-ed'] = () => { ed = !ed; all = Tn.moveCount(s); if (ed) fix(); else order = null; d(); };
    I['cnt-n'] = e => { Tn.setCount(s, e.dataset.id, e.dataset.t, e.value); C.save(); all = Tn.moveCount(s); d(); };
    A['cnt-img'] = () => C.exportCount(s, k);
  };

  /* ================= 3. Estadísticas históricas de jugadores e ídolos ================= */
  const KS = ['pj', 'g', 'a', 'cs', 'pa', 'mvp', 'def'];
  C.pStatsRaw = p => {
    const t = { pj: 0, g: 0, a: 0, cs: 0, pa: 0, mvp: 0, def: 0 }, by = {}, off = p.xoff || {};
    C.db.tourns.forEach(T => { const s = T.stats && T.stats[p.id]; if (!s) return; const b = by[T.key] = by[T.key] || { name: T.name, pj: 0, g: 0, a: 0, cs: 0, pa: 0, mvp: 0, def: 0 }; KS.forEach(k => b[k] += s[k] || 0); });
    const gs = (C.db.giraStats || {})[p.id]; if (gs && gs.pj > 0) by.__gira = { name: '🚌 Giras', pj: gs.pj, g: gs.g, a: gs.a, cs: gs.cs, pa: gs.pa || 0, mvp: gs.mvp, def: gs.def };
    Object.entries(by).forEach(([k, b]) => { if (!off[k]) KS.forEach(x => t[x] += b[x] || 0); }); return { t, by };
  };
  C.pStats = p => { const r = C.pStatsRaw(p).t, b = p.base || {}, ad = p.adj || {}; const o = {}; KS.forEach(k => o[k] = Math.max(0, ((r[k] || 0) - (b[k] || 0)) + (+ad[k] || 0))); o.def = Math.round(o.def * 10) / 10; return o; };
  C.hasStats = p => C.pStats(p).pj > 0;
  /** Guarda un ídolo. pid lo ata al jugador: mientras siga en actividad, cada partido suma a sus estadísticas. Si ya estaba, no se duplica */
  const mkIdol = (c, p, st) => { c.idols = c.idols || []; if (idolOf(c, p)) return true; if (c.idols.length >= 100) return false; c.idols.push({ id: C.uid(), pid: p.id, name: p.name, nat: p.nat, pos: p.pos, age: p.age, ovr: p.ovr, years: '', st: Object.assign({}, st) }); return true; };
  const idolOf = (c, p) => (c.idols || []).find(x => x.pid === p.id), activeIn = (c, x) => !!x.pid && (c.players.some(p => p.id === x.pid) || C.db.systems.some(s => s.sq && s.sq[c.id] && s.sq[c.id].players.some(p => p.id === x.pid)));
  /** Suma (sg = 1) o descuenta (sg = -1) un partido a los ídolos en actividad de los dos clubes */
  C.enMotor(C, 'idolsMatch');
  const resetStats = (p) => { const r = C.pStatsRaw(p).t; p.base = Object.assign({}, r); p.adj = {}; };
  const statsLine = (pos, s) => pos === 'ARQ' ? `PJ ${s.pj} · 🧤 vallas ${s.cs} · 🙌 penales atajados ${s.pa || 0} · MVP ${s.mvp}` : pos === 'DEF' ? `PJ ${s.pj} · ⚽ ${s.g} · 🅰️ ${s.a} · 🛡️ ${s.def} · MVP ${s.mvp}` : `PJ ${s.pj} · ⚽ ${s.g} · 🅰️ ${s.a} · MVP ${s.mvp}`;
  const LBL = { pj: 'PJ', g: 'Goles', a: 'Asist.', cs: 'Vallas', pa: 'Pen. ataj.', mvp: 'MVP', def: 'Pts. def.' };

  const isBig = s => s.pj >= 30 || s.g >= 10 || s.cs >= 8 || s.pa >= 5 || s.mvp >= 2 || s.a >= 10;
  /** Pregunta qué hacer con las estadísticas de uno o varios jugadores */
  C.statsAsk = function (c, ps, why) {
    ps = ps.filter(p => C.hasStats(p)); if (!ps.length) return;
    const one = ps.length === 1, big = p => isBig(C.pStats(p));
    const ov = C.modal(`<h3>📊 Estadísticas históricas${C.xBtn}</h3><p>${esc(why || 'Cambió la identidad del jugador')}: ${one ? `<b>${esc(ps[0].name)}</b> (${esc(statsLine(ps[0].pos, C.pStats(ps[0])))})` : `<b>${ps.length} jugadores</b> de ${esc(c.name)} tienen estadísticas guardadas`}. ¿Qué hacemos con ellas?</p>
      <div class="col" style="gap:8px"><button class="pri" data-a="sa-keep">✅ Conservarlas</button><button data-a="sa-idol">⭐ Guardar ${one ? 'al jugador' : 'a los destacados (' + ps.filter(big).length + ')'} como ídolo y reiniciar ${one ? 'sus stats' : 'las stats'}</button><button class="dng" data-a="sa-lose">🗑️ Perderlas (reiniciar a cero)</button></div>`, 'w'); const { A } = C.local(ov);
    A['sa-keep'] = () => C.close(ov);
    A['sa-lose'] = () => { ps.forEach(resetStats); C.save(); C.close(ov); C.toast('Estadísticas reiniciadas'); };
    A['sa-idol'] = () => { let n = 0, full = false; ps.filter(p => one || big(p)).forEach(p => { if (mkIdol(c, p, C.pStats(p))) { resetStats(p); n++; } else full = true; }); C.save(); C.close(ov); C.toast(n + ' ídolo(s) guardado(s)' + (full ? ' · lista llena (100)' : '')); };
  };
  // Envejecer: preguntar una sola vez por todos los jugadores con estadísticas
  let ageQ = [], ageT = 0;
  C.askAgedStats = function (c) {
    c.players.forEach(p => { if (C.hasStats(p)) ageQ.push([c, p]); }); clearTimeout(ageT);
    ageT = setTimeout(() => {
      const q = ageQ; ageQ = []; if (!q.length) return; const byC = new Map(); q.forEach(([cc, p]) => { if (!byC.has(cc)) byC.set(cc, []); byC.get(cc).push(p); });
      if (byC.size === 1) { const [cc, ps] = [...byC][0]; C.statsAsk(cc, ps, 'Los jugadores cumplieron un año más'); } else batchAsk(byC);
    }, 150);
  };
  function batchAsk(byC) {
    const tot = [...byC.values()].reduce((a, x) => a + x.length, 0);
    const ov = C.modal(`<h3>📊 Estadísticas históricas${C.xBtn}</h3><p>Los planteles envejecieron un año. <b>${tot} jugadores</b> de ${byC.size} clubes tienen estadísticas guardadas. ¿Qué hacemos con ellas?</p><div class="col" style="gap:8px"><button class="pri" data-a="sb-keep">✅ Conservarlas todas</button><button data-a="sb-idol">⭐ Guardar a los destacados como ídolos y reiniciar</button><button class="dng" data-a="sb-lose">🗑️ Perderlas todas</button></div>`, 'w'); const { A } = C.local(ov);
    const big = p => isBig(C.pStats(p));
    A['sb-keep'] = () => C.close(ov); A['sb-lose'] = () => { byC.forEach(ps => ps.forEach(resetStats)); C.save(); C.close(ov); };
    A['sb-idol'] = () => { byC.forEach((ps, c) => ps.filter(big).forEach(p => { if (mkIdol(c, p, C.pStats(p))) resetStats(p); })); C.save(); C.close(ov); C.toast('Ídolos guardados'); };
  }
  // Refrescar plantel: ofrecer guardar a los veteranos como ídolos antes de que se vayan
  C.askVetIdols = (c, vets) => setTimeout(() => {
    const ov = C.modal(`<h3>⭐ Veteranos retirados${C.xBtn}</h3><p>${vets.length} veterano(s) con estadísticas históricas dejaron el plantel de <b>${esc(c.name)}</b>. ¿Los guardamos como ídolos?</p><div class="col" style="gap:8px"><button class="pri" data-a="rv-all">⭐ Guardar a todos</button><button data-a="rv-big">⭐ Solo los destacados</button><button data-a="rv-no">No guardar</button></div>`, 'w'); const { A } = C.local(ov);
    const sv = f => { let n = 0; vets.filter(v => f(v.st)).forEach(v => { if (mkIdol(c, v.p, v.st)) n++; }); C.save(); C.close(ov); C.toast(n + ' ídolo(s) guardado(s)'); };
    A['rv-all'] = () => sv(() => true); A['rv-big'] = () => sv(isBig); A['rv-no'] = () => C.close(ov);
  }, 120);

  A['pl-stats'] = el => {
    const c = C.club(C.arg), p = c.players.find(x => x.id === el.dataset.pid); if (!p) return; const ov = C.modal('', 'w'); const { A, I } = C.local(ov);
    const d = () => {
      const raw = C.pStatsRaw(p), st = C.pStats(p), ad = p.adj || {};
      $('.md', ov).innerHTML = `<h3>📊 ${esc(p.name)} <span class="mut sm-t">${C.flagH(p.nat)} ${p.pos} · ${p.age} años · media ${p.ovr} · potencial ${C.potOf(p)}</span>${C.xBtn}</h3>
      <div class="card"><div class="b">Estadísticas históricas</div><div style="font-size:18px;margin:6px 0" id="ps-line">${esc(statsLine(p.pos, st))}</div></div>
      <div class="b sm-t" style="margin:10px 0 4px">Torneos que cuentan</div>
      ${Object.entries(raw.by).map(([k, b]) => `<label class="row" style="color:var(--tx);margin:3px 0"><input type="checkbox" data-c="ps-on" data-k="${esc(k)}" ${(p.xoff || {})[k] ? '' : 'checked'}> ${esc(b.name)} <span class="mut sm-t">PJ ${b.pj} · ⚽ ${b.g} · 🅰️ ${b.a}${b.cs ? ' · 🧤 ' + b.cs : ''}${b.pa ? ' · 🙌 ' + b.pa : ''}</span></label>`).join('') || '<div class="mut sm-t">Todavía no jugó torneos.</div>'}
      <div class="b sm-t" style="margin:10px 0 4px">Ajuste manual (se suma o resta al total)</div>
      <div class="row" style="gap:8px">${KS.map(k => `<div><label class="sm-t">${LBL[k]}</label><input type="number" data-i="ps-adj" data-k="${k}" value="${+ad[k] || 0}" style="width:64px"></div>`).join('')}</div>
      <div class="row" style="margin-top:12px"><button class="sm" data-a="ficha" data-pid="${p.id}" data-cid="${c.id}">👤 Ficha del jugador</button><button class="sm" data-a="ps-idol">⭐ Guardar como ídolo</button><button class="sm dng" data-a="ps-reset">🗑️ Reiniciar stats</button></div>
      <div class="card" style="margin-top:10px"><div class="b sm-t">Media del jugador</div><div class="row"><input type="range" min="1" max="99" value="${p.ovr}" data-i="ps-ovr" style="flex:1"><input type="number" min="1" max="99" value="${p.ovr}" data-c="ps-ovr" style="width:70px"></div></div>`;
    }; d();
    I['ps-ovr'] = e => { p.ovr = C.clamp(Math.round(+e.value) || 1, 1, 99); e.parentNode.querySelectorAll('input').forEach(x => { x.value = p.ovr; }); C.save(); };
    I['ps-on'] = e => { p.xoff = p.xoff || {}; if (e.checked) delete p.xoff[e.dataset.k]; else p.xoff[e.dataset.k] = true; C.save(); d(); };
    I['ps-adj'] = e => { p.adj = p.adj || {}; p.adj[e.dataset.k] = +e.value || 0; C.save(); const l = $('#ps-line', ov); if (l) l.textContent = statsLine(p.pos, C.pStats(p)); };
    A['ps-idol'] = () => { if (idolOf(c, p)) { C.toast('⭐ Ya es ídolo: sus estadísticas se actualizan solas con cada partido'); return; } if (mkIdol(c, p, C.pStats(p))) { C.save(); C.toast('⭐ Guardado en los ídolos de ' + c.name); } else C.toast('Los 100 lugares de ídolos están llenos'); };
    A['ps-reset'] = () => { resetStats(p); C.save(); d(); };
  };
  A.idols = el => {
    const c = C.club(el.dataset.id); c.idols = c.idols || []; const ov = C.modal('', 'w'); const { A, I } = C.local(ov); const d = () => {
      $('.md', ov).innerHTML = `<h3>⭐ Ídolos de ${esc(c.name)} <span class="pill">${c.idols.length}/100</span>${C.xBtn}</h3>
      <p class="mut sm-t">Los jugadores se guardan desde el botón 📊 de cada jugador o al envejecer el plantel. Los que siguen en actividad suman cada partido en tiempo real. Podés editar todo a mano. Un ídolo retirado puede volver al club con un cargo.</p>
      ${c.idols.map((x, i) => `<div class="card" style="margin:6px 0"><div class="row" style="gap:6px"><input value="${esc(x.name)}" data-c="id-f" data-i="${i}" data-f="name" style="flex:2"><select data-c="id-f" data-i="${i}" data-f="pos">${C.POS.map(q => `<option ${q === x.pos ? 'selected' : ''}>${q}</option>`).join('')}</select><input value="${esc(x.years || '')}" placeholder="Años en el club" data-c="id-f" data-i="${i}" data-f="years" style="flex:1"><button class="sm dng" data-a="id-del" data-i="${i}">✕</button></div>
        <div class="row" style="gap:8px;margin-top:6px">${activeIn(c, x) ? '<span class="pill live-p"><i></i>En actividad</span>' : ''}<span class="mut sm-t">${x.ret ? `Se retiró en ${+x.ret < 1000 ? 'T' : ''}${esc(String(x.ret))} · ` : ''}${esc(statsLine(x.pos, x.st))}</span><span class="sp"></span>${C.idoloCargo(c, x, i, activeIn(c, x))}</div>
        <div class="row" style="gap:6px;margin-top:4px">${(x.pos === 'ARQ' ? ['pj', 'cs', 'pa', 'mvp'] : x.pos === 'DEF' ? ['pj', 'g', 'a', 'def', 'mvp'] : ['pj', 'g', 'a', 'mvp']).map(k => `<div><label class="sm-t">${LBL[k]}</label><input type="number" data-c="id-s" data-i="${i}" data-k="${k}" value="${x.st[k] || 0}" style="width:62px"></div>`).join('')}</div></div>`).join('') || '<div class="mut">Aún no hay ídolos.</div>'}
      <button class="sm pri" data-a="id-add" style="margin-top:8px">+ Agregar ídolo a mano</button>`;
    }; d();
    I['id-f'] = e => { c.idols[+e.dataset.i][e.dataset.f] = e.value; C.save(); if (e.dataset.f === 'pos') d(); };
    I['id-s'] = e => { c.idols[+e.dataset.i].st[e.dataset.k] = Math.max(0, +e.value || 0); C.save(); };
    I['id-car'] = e => { const k = e.value, x = c.idols[+e.dataset.i]; e.value = ''; if (k) C.idoloVuelve(c, x, k, d); };
    A['id-del'] = e => { c.idols.splice(+e.dataset.i, 1); C.save(); d(); };
    A['id-add'] = () => { if (c.idols.length >= 100) { C.toast('Lista llena (100)'); return; } c.idols.push({ id: C.uid(), name: 'Nuevo ídolo', nat: 'AR', pos: 'DEL', age: 30, ovr: 80, years: '', st: { pj: 0, g: 0, a: 0, cs: 0, pa: 0, mvp: 0, def: 0 } }); C.save(); d(); };
  };

  /* ================= 4. Modo gira ================= */
  C.gr = C.gr || { club: null, rivals: [], res: {} };
  const GR = () => C.gr;
  const stOpts = (r) => `<option value="away" ${r.k === 'away' ? 'selected' : ''}>Cancha del rival (por defecto)</option><option value="home" ${r.k === 'home' ? 'selected' : ''}>Mi cancha</option>${C.allStadiums().map(s => `<option value="n:${esc(s.key)}" ${r.k === 'neutral' && r.sk === s.key ? 'selected' : ''}>Neutral: ${esc(s.name)}</option>`).join('')}`;
  /** Torneos amistosos guardados, con sus ediciones */
  const frHTML = () => { const L = C.db.giraT || [];
    return `<div class="card" style="margin-top:14px"><div class="row"><h3 style="margin:0">🏟️ Torneos amistosos</h3><span class="sp"></span><button class="sm pri" data-a="fr-new">+ Crear torneo amistoso</button></div>${L.length ? `<div class="fr-g">${L.map(x => { const E = C.db.tourns.filter(T => T.fr === x.id).sort((a, b) => (b.created || 0) - (a.created || 0)), live = E.find(T => !T.done); return `<div class="fr-c" ${x.bg ? `style="--bg:url('${esc(x.bg)}')"` : ''}><div class="row" style="flex-wrap:nowrap">${C.compBadge({ logo: x.logo, trophyImg: x.cfg.trophyImg, name: x.name }, 46)}<div style="min-width:0"><b>${esc(x.name)}</b><div class="mut sm-t">${esc((Tn.FORMATS.find(f => f.id === x.cfg.format) || {}).n || '')} · ${x.teams.length} clubes</div></div></div>
      ${E.slice(0, 3).map(T => `<button class="pv-t" data-a="fr-see" data-id="${T.id}"><span>${esc(T.season)}</span>${T.done ? `<span class="fv-t">${crest(T.champion, 20)}<b>${esc(cn(T.champion))}</b></span>` : '<span class="mut">En juego</span>'}</button>`).join('')}
      <div class="row"><button class="sm pri" data-a="${live ? 'fr-see' : 'fr-play'}" data-id="${live ? live.id : x.id}">${live ? '▶ Continuar' : '▶ Jugar'}</button><button class="sm" data-a="fr-edit" data-id="${x.id}">✏️ Editar</button><span class="sp"></span><button class="sm dng" data-a="fr-del" data-id="${x.id}" aria-label="Eliminar ${esc(x.name)}">🗑️</button></div></div>`; }).join('')}</div>` : '<p class="mut" style="margin:8px 0 0">Armá un torneo de pretemporada con el nombre, el formato y el diseño que quieras. Queda guardado para volver a jugarlo.</p>'}</div>`; };
  A['fr-new'] = () => C.frOpen(); A['fr-edit'] = el => C.frOpen(el.dataset.id); A['fr-see'] = el => { const T = C.db.tourns.find(t => t.id === el.dataset.id); if (T) C.openT(T); };
  A['fr-play'] = el => { const x = C.db.giraT.find(t => t.id === el.dataset.id), T = C.frPlay(x); if (T) C.go('tview', { T }); };
  A['fr-del'] = el => { const x = C.db.giraT.find(t => t.id === el.dataset.id), E = C.db.tourns.filter(T => T.fr === x.id); C.confirm(`¿Eliminar “${x.name}”${E.length ? ` y sus ${E.length === 1 ? 'partidos jugados' : E.length + ' ediciones jugadas'}` : ''}? Queda 30 días en la papelera.`, () => { C.tira('gira', x.name, () => { C.db.giraT = C.db.giraT.filter(t => t !== x); C.db.tourns = C.db.tourns.filter(T => T.fr !== x.id); }); C.go('gira'); }, 'Eliminar'); };
  S.gira = () => {
    const g = GR(); if (g.club && !C.elegible(g.club)) g.club = null; g.rivals = g.rivals.filter(r => C.elegible(r.id));
    const tot = { pj: 0, pg: 0, pe: 0, pp: 0, gf: 0, gc: 0 }; g.rivals.forEach((r, i) => { const x = g.res[i]; if (!x) return; tot.pj++; tot.gf += x[0]; tot.gc += x[1]; x[0] > x[1] ? tot.pg++ : x[0] === x[1] ? tot.pe++ : tot.pp++; });
    return `<div class="top"><button data-a="back">← Inicio</button><h2>🚌 Gira</h2><span class="sp"></span>${C.coinsHTML()}</div>
    <p class="mut">Un club recorre una serie de rivales como visitante. Son amistosos: se vende menos entrada, salvo que se crucen dos clubes muy populares.</p>
    <div class="card row" style="gap:12px">${g.club ? `${crest(g.club, 40)} <b style="font-size:18px">${esc(cn(g.club))}</b>` : '<span class="mut">Elegí el club que sale de gira</span>'}<span class="sp"></span><button class="sm pri" data-a="gr-club">${g.club ? 'Cambiar club' : 'Elegir club'}</button></div>
    ${g.club ? `<div class="row" style="margin:10px 0"><button class="sm pri" data-a="gr-add">+ Agregar rivales</button><button class="sm" data-a="gr-shuf">🎲 Mezclar fixture</button><button class="sm dng" data-a="gr-clear">Vaciar</button></div>
    <label class="row" style="margin:8px 0;color:var(--tx)">Reglas de cada partido: ${C.ruleSel('data-c="gr-rule"', g.rule || 'reg')}</label><div class="card"><b>Fixture de la gira</b>${g.rivals.map((r, i) => { const x = g.res[i]; return `<div class="row" style="gap:6px;margin:6px 0;flex-wrap:wrap"><span class="mut" style="width:22px">${i + 1}</span>${crest(r.id, 24)}<span class="nowrap" style="flex:1;min-width:110px"><b>${esc(cn(r.id))}</b></span><select data-c="gr-st" data-i="${i}" style="max-width:240px">${stOpts(r)}</select>${x ? `<span class="pill" style="font-size:15px">${x[0]} - ${x[1]}</span>` : ''}<button class="sm pri" data-a="gr-play" data-i="${i}">${x ? '🔁' : '▶ Jugar'}</button><button class="sm" data-a="gr-up" data-i="${i}">↑</button><button class="sm" data-a="gr-dn" data-i="${i}">↓</button><button class="sm dng" data-a="gr-del" data-i="${i}">✕</button></div>`; }).join('') || '<div class="mut">Agregá rivales para armar la gira.</div>'}</div>
    ${tot.pj ? `<div class="card" style="margin-top:10px"><b>Balance de la gira</b><div class="row" style="gap:14px;font-size:16px;margin-top:4px"><span>PJ <b>${tot.pj}</b></span><span>✅ ${tot.pg}</span><span>➖ ${tot.pe}</span><span>❌ ${tot.pp}</span><span>⚽ ${tot.gf}-${tot.gc}</span></div></div>` : ''}` : ''}${statsHTML(g)}${frHTML()}`;
  };
  /* estadísticas de los jugadores en la gira: cada partido guarda su aporte para poder descontarlo si se repite o se borra */
  const statsHTML = g => {
    const rows = Object.values(g.stats || {}).filter(s => s.pj > 0); if (!rows.length) return '';
    const col = (t, f) => `<div class="mini"><div class="b sm-t">${t}</div>${rows.slice().sort((a, b) => f(b) - f(a) || b.pj - a.pj).filter(s => f(s) > 0).slice(0, 5).map((s, i) => `<div class="row" style="gap:6px;margin:2px 0"><span class="mut" style="width:16px">${i + 1}</span>${crest(s.c, 18)}<span class="nowrap" style="flex:1">${C.flagH(s.nat)} ${esc(s.n)}</span><b>${Math.round(f(s) * 10) / 10}</b></div>`).join('') || '<div class="mut sm-t">—</div>'}</div>`;
    return `<div class="card" style="margin-top:10px"><b>📊 Estadísticas de los jugadores en la gira</b><div class="grid g3" style="margin-top:6px">${col('⚽ Goleadores', s => s.g)}${col('🅰️ Asistidores', s => s.a)}${col('⭐ MVPs', s => s.mvp)}${col('🧤 Vallas invictas', s => s.cs)}${col('🙌 Penales atajados', s => s.pa || 0)}${col('🎽 Partidos', s => s.pj)}${col('🛡️ Defensores', s => s.def)}</div></div>`;
  };
  const addSt = (S0, p, sm, sg) => { const s = S0[p.pid] = S0[p.pid] || { nat: p.nat, n: p.name, c: p.s === 'h' ? sm.hid : sm.aid, pos: p.pos, g: 0, a: 0, mvp: 0, def: 0, cs: 0, pj: 0 }; if (p.pa) s.pa = (s.pa || 0) + sg * p.pa; s.pj += sg; s.g += sg * p.g; s.a += sg * p.a; s.cs += sg * (p.cs && p.pos === 'ARQ' ? 1 : 0); s.def += sg * (p.dfa * 0.2 + (p.cs && p.pos === 'DEF' ? 2 : 0) + (p.pos === 'DEF' ? p.rt * 0.05 : 0)); if (sm.mvp && sm.mvp.pid === p.pid) s.mvp += sg; };
  C.giraRecord = (i, hg, ag, sm) => {
    const g = GR(), D = C.db.giraStats = C.db.giraStats || {}; g.contrib = g.contrib || {}; g.stats = g.stats || {};
    const old = g.contrib[i]; if (old) { old.players.forEach(p => { addSt(g.stats, p, old, -1); addSt(D, p, old, -1); }); C.idolsMatch(old, -1); }
    g.res[i] = [hg, ag]; const lite = g.contrib[i] = { hid: sm.hid, aid: sm.aid, mvp: sm.mvp && { pid: sm.mvp.pid }, players: sm.players.map(p => ({ pid: p.pid, nat: p.nat, name: p.name, s: p.s, pos: p.pos, g: p.g, a: p.a, cs: p.cs, pa: p.pa, dfa: p.dfa, rt: p.rt })) };
    lite.players.forEach(p => { addSt(g.stats, p, lite, 1); addSt(D, p, lite, 1); }); C.idolsMatch(lite, 1); C.save();
  };
  const giraReset = () => { const g = GR(), D = C.db.giraStats || {}; Object.values(g.contrib || {}).forEach(old => { old.players.forEach(p => addSt(D, p, old, -1)); C.idolsMatch(old, -1); }); Object.keys(D).forEach(k => { if (D[k].pj <= 0) delete D[k]; }); g.contrib = {}; g.stats = {}; g.res = {}; C.save(); };
  A['gr-club'] = () => C.pickClubs({ title: 'Club de la gira', onDone: ids => { giraReset(); GR().club = ids[0]; GR().rivals = GR().rivals.filter(r => r.id !== ids[0]); C.go('gira'); } });
  A['gr-add'] = () => C.pickClubs({ title: 'Rivales de la gira', multi: true, pre: GR().rivals.map(r => r.id), exclude: [GR().club], open: true, onDone: ids => { giraReset(); const g = GR(); const old = Object.fromEntries(g.rivals.map(r => [r.id, r])); g.rivals = ids.filter(i => i !== g.club).map(i => old[i] || { id: i, k: 'away' }); C.go('gira'); } });
  A['gr-shuf'] = () => { giraReset(); const g = GR(); g.rivals = C.rnd.shuffle(g.rivals); C.go('gira'); };
  A['gr-clear'] = () => { giraReset(); GR().rivals = []; C.go('gira'); };
  A['gr-del'] = e => { giraReset(); GR().rivals.splice(+e.dataset.i, 1); C.go('gira'); };
  const swapKey = (o, i, j) => { if (!o) return; const a = o[i], b = o[j]; delete o[i]; delete o[j]; if (b) o[i] = b; if (a) o[j] = a; };
  const mv = (e, d) => { const g = GR(), i = +e.dataset.i, j = i + d; if (j < 0 || j >= g.rivals.length) return; [g.rivals[i], g.rivals[j]] = [g.rivals[j], g.rivals[i]]; swapKey(g.res, i, j); swapKey(g.contrib, i, j); C.go('gira'); };
  A['gr-up'] = e => mv(e, -1); A['gr-dn'] = e => mv(e, 1);
  I['gr-rule'] = el => { GR().rule = el.value; };
  I['gr-st'] = el => { const r = GR().rivals[+el.dataset.i], v = el.value; if (v.startsWith('n:')) { r.k = 'neutral'; r.sk = v.slice(2); } else { r.k = v; delete r.sk; } };
  A['gr-play'] = el => {
    const g = GR(), i = +el.dataset.i, r = g.rivals[i], H = C.club(g.club), Rv = C.club(r.id);
    const iss = [H, Rv].flatMap(c => C.clubIssues(c).map(m => c.name + ': ' + m)); if (iss.length) { C.toast('⚠ ' + iss[0], 4000); return; }
    let st = r.k === 'away' ? Rv.stadium : H.stadium; if (r.k === 'neutral') st = C.allStadiums().find(s => s.key === r.sk) || Rv.stadium;
    const Sx = C.prepareSetup(H, Rv, { kind: r.k, st }); Sx.ctx = Sx.ctx || {}; C.applyRule(Sx.ctx, g.rule || 'reg');
    const mem = Math.min(H.members, Rv.members), f = mem >= 60000 ? 0.9 : mem >= 25000 ? 0.55 : 0.3; const a = Sx.att; a.h = Math.round(a.h * f / 10) * 10; a.a = Math.round(a.a * f / 10) * 10; a.tot = a.h + a.a; a.sold = a.tot >= a.cap * 0.99;
    C.go('match', { setup: Sx, friendly: true, gira: { i } });
  };
  A['gr-back'] = () => { document.getElementById('modals').innerHTML = ''; C.go('gira'); };
})(globalThis.CLS);

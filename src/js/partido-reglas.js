/* UI 0.8 — partidos: reglas, configuración, global, alineaciones, calificaciones */
(function (C) {
  'use strict';
  const A = C.A, I = C.I, esc = C.esc, $ = C.$;
  const set = () => C.db.set;

  /* ===== reglas de tiempo extra ===== */
  C.RULES = [['reg', 'Solo tiempo regular'], ['full', 'Tiempo extra completo'], ['golden', 'Gol de oro'], ['pens', 'Tanda penal sin prórroga'], ['only', 'Solo tanda penal']];
  C.ruleSel = (attr, cur) => `<select ${attr}>${C.RULES.map(r => `<option value="${r[0]}" ${r[0] === cur ? 'selected' : ''}>${r[1]}</option>`).join('')}</select>`;
  C.applyRule = (ctx, r) => { ctx.golden = false; ctx.onlyPens = false; ctx.et = false; ctx.needWinner = true;
    if (r === 'reg') ctx.needWinner = false; else if (r === 'full') ctx.et = true; else if (r === 'golden') { ctx.et = true; ctx.golden = true; } else if (r === 'only') ctx.onlyPens = true; };

  /* ===== configuración ===== */
  C.cfgCards.push(s => {
    const yn = (k, v, l) => `<label class="it"><input type="checkbox" data-c="cfg-b" data-k="${k}" ${v ? 'checked' : ''}> ${l}</label>`;
    return `<div class="card"><h3>🎛️ Opciones de partido</h3>
      <label>Tiempo extra máximo por parte (minutos, de 2 a 15): <input type="number" min="2" max="15" value="${s.maxET || 15}" data-c="cfg-n" data-k="maxET" style="width:70px"></label>
      ${yn('g2', s.g2, 'Más goles en la segunda mitad')}${yn('autoSubDis', s.autoSub === false, 'Desactivar la sustitución automática (solo cambios manuales)')}${yn('autoFormDis', s.autoForm === false, 'Desactivar las formaciones automáticas (cada club juega con la formación y el once guardados en su editor)')}
      ${yn('noLineup', s.lineups === false, 'Ocultar alineaciones iniciales antes del partido')}${yn('noRate', s.rate === false, 'Ocultar calificaciones de jugadores al terminar')}</div>`;
  });
  /* promedios por partido medidos con 300 simulaciones en cada densidad: [densidad, amarillas, rojas, lesiones] */
  const DENS = [[0, 0, 0, 0], [0.5, 1.6, 0.1, 0.24], [1, 3, 0.16, 0.48], [1.5, 4.2, 0.3, 0.68], [2, 5.3, 0.48, 0.92], [3, 7.1, 0.8, 1.34]];
  const per = (v, c) => { const j = Math.max(1, DENS.findIndex(d => d[0] >= v)), a = DENS[j - 1], b = DENS[j]; return a[c] + (b[c] - a[c]) * (v - a[0]) / (b[0] - a[0]); }, word = v => v === 0 ? 'Ninguna' : v < 0.7 ? 'Baja' : v <= 1.3 ? 'Normal' : v <= 2 ? 'Alta' : 'Muy alta', num = v => v.toFixed(1).replace('.', ',').replace(',0', ''), every = v => v >= 0.95 ? num(v) + ' por partido' : `1 cada ${Math.round(1 / v)} partidos`;
  const DN = { cardF: ['🟨 Tarjetas', v => v ? `<span>🟨 ${every(per(v, 1))}</span><span>🟥 ${every(per(v, 2))}</span>` : '<span>Nadie ve una tarjeta, salvo en una pelea</span>'], injF: ['🩹 Lesiones', v => v ? `<span>🚑 ${every(per(v, 3))}</span><span>El que se lesiona queda afuera de verdad</span>` : '<span>Nadie se lesiona</span>'] };
  const densOut = (k, v) => `<b>${Math.round(v * 100)}%</b><em>${word(v)}</em>`;
  C.cfgCards.push(() => { const row = (k, v) => `<div class="dn"><div class="dn-h"><label for="dn-${k}">${DN[k][0]}</label><output id="dn-${k}-v">${densOut(k, v)}</output></div><input id="dn-${k}" type="range" min="0" max="3" step="0.1" value="${v}" data-i="dens" data-k="${k}" list="dn-t"><div class="dn-x" id="dn-${k}-x">${DN[k][1](v)}</div></div>`;
    return `<div class="card"><h3>⚖️ Densidad de tarjetas y lesiones</h3>${row('cardF', C.cardK())}${row('injF', C.injK())}<datalist id="dn-t"><option value="1"></option></datalist><p class="mut sm-t" style="margin:8px 0 0">100% es lo normal. Vale para todos los partidos: amistosos, giras y torneos.</p></div>`; });
  I.dens = el => { const k = el.dataset.k, v = +el.value; set()[k] = v; if (k === 'injF') delete set().noInj; $(`#dn-${k}-v`).innerHTML = densOut(k, v); $(`#dn-${k}-x`).innerHTML = DN[k][1](v); C.save(); };
  I['cfg-n'] = el => { set()[el.dataset.k] = C.clamp(Math.round(+el.value) || 15, 2, 15); C.save(); };
  I['cfg-b'] = el => { const k = el.dataset.k, v = el.checked, s = set(); if (k === 'autoSubDis') s.autoSub = !v; else if (k === 'autoFormDis') s.autoForm = !v; else if (k === 'noLineup') s.lineups = !v; else if (k === 'noRate') s.rate = !v; else s[k] = v; C.save(); };

  /* ===== alineaciones iniciales y calificaciones ===== */
  C.kitBg = k => { if (!k) return ''; const cs = (k.cols || []).slice(0, 3).filter(Boolean); if (cs.length < 2) return cs[0] || '#888'; const n = cs.length, w = 100 / n; return `linear-gradient(${k.ang || 0}deg,${cs.map((c, i) => `${c} ${(i * w).toFixed(1)}% ${((i + 1) * w).toFixed(1)}%`).join(',')})`; };
  const kitOf = C.kitOf = c => c && c.kit && c.kit.on ? Object.assign({}, c.kit, { cols: c.kit.cols.slice(0, c.kit.n || 3) }) : null;
  const pitchHTML = (m, s) => { const T = m.T[s], rows = C.FORMS[T.form]; if (!rows) return ''; const n = rows.length, col = T.club.colors || ['#c1121f', '#fff'], k = kitOf(T.club), can = m.S && m.S[s].can; let idx = 0, toks = [];
    rows.forEach((r, ri) => { const y = 90 - (ri * (78 / (n - 1))); for (let q = 0; q < r[1]; q++) { const x = (q + 1) * 100 / (r[1] + 1), p = T.xi[idx++]; if (p) toks.push(`<div class="tok" style="left:${x}%;top:${y}%;cursor:default"><div class="ch" style="background:${k ? C.kitBg(k) : col[0]};border-color:${col[1] || '#fff'}">${p.ovr}</div>${C.enBar(can ? 100 - (can[p.id] || 0) : null)}<span class="nm">${esc(C.shortName(p.name, p.nat))}</span></div>`); } });
    return `<div><div class="b" style="text-align:center;margin-bottom:4px">${C.crest(T.club, 20)} ${esc(T.club.name)} · ${esc(T.form)}</div><div class="pitch mini-pitch"><span class="box t"></span><span class="box b"></span>${toks.join('')}</div></div>`; };
  C.lineupsHTML = m => `<div class="grid" style="grid-template-columns:1fr 1fr;gap:12px;width:100%;margin-top:8px">${pitchHTML(m, 'h')}${pitchHTML(m, 'a')}</div><button class="sm" data-a="mc-subs">⇄ Armar alineaciones</button>`;
  const rcol = v => v >= 9 ? '#19c7e8' : v >= 8 ? '#2ecc71' : v >= 7 ? '#9bd23a' : v >= 6 ? '#f1c40f' : v >= 5 ? '#f39c12' : '#e74c3c';
  C.ratingsHTML = m => {
    const sm = m.summary(), mvp = sm.mvp && sm.mvp.pid; const rt = p => C.clamp(Math.round(p.rt * 10) / 10, 1, 10);
    const side = s => { const T = m.T[s], all = T.xi.concat(T.out, T.bench); const byId = {}; all.forEach(p => { byId[p.id] = p; });
      const subIn = {}, subOut = {}; m.subsLog.filter(x => x.s === s).forEach(x => { subOut[x.out] = x.min; subIn[x.inn] = x.min; });
      const row = (p, sl) => { const pl = p.played || (T.startSl && T.startSl[p.id] != null); const cards = (p.y === 2 ? '' : p.y === 1 ? '🟨' : '') + (p.red ? (p.y >= 1 && p.redType === 'YY' ? '🟨🟥' : '🟥') : '');
        const mark = (subOut[p.name] ? `<span style="color:#e55353" title="Sale ${esc(subOut[p.name])}">⬇${esc(subOut[p.name])}</span>` : '') + (subIn[p.name] ? `<span style="color:#2ecc71" title="Entra ${esc(subIn[p.name])}">⬆${esc(subIn[p.name])}</span>` : '');
        const r = pl ? rt(p) : null;
        return `<tr><td class="l sm-t mut">${sl || p.pos}</td><td class="l nowrap">${C.flag ? C.flagH(p.nat) : ''} ${esc(p.name)} ${cards} ${mark}</td><td class="nowrap">⚽ ${p.g || 0} · 👟 ${p.a || 0}</td><td>${r != null ? `<span class="rt" style="background:${rcol(r)}">${p.id === mvp ? '🏅 ' : ''}${r.toFixed(1)}</span>` : '<span class="mut">—</span>'}</td></tr>`; };
      const st = T.startSl ? Object.keys(T.startSl) : T.xi.map(p => p.id); const starters = st.map(id => byId[id]).filter(Boolean); const subs = all.filter(p => !st.includes(p.id) && !starters.includes(p));
      return `<div class="card"><div class="mh">${C.crest(T.club, 20)} ${esc(T.club.name)}</div><table class="tbl rtbl2"><tr><th class="l">Pos</th><th class="l">Nombre</th><th>Récord</th><th>Calificación</th></tr>${starters.map(p => row(p, T.startSl && T.startSl[p.id])).join('')}<tr><th colspan="4" class="sm-t">SUSTITUTOS</th></tr>${subs.map(p => row(p)).join('')}</table></div>`; };
    return `<div class="grid g2" style="margin-top:12px">${side('h')}${side('a')}</div>`;
  };
  C.showRates = MC => { if (MC.ratedDone || set().rate === false) return; MC.ratedDone = true; const g = $('.mgrid'); if (g) g.insertAdjacentHTML('afterend', `<div id="mrates">${C.ratingsHTML(MC.m)}</div>`); };

  const Tn = C.Tourn, cn = id => (C.club(id) || {}).name || '?';

  /* ===== grandeza y camiseta del club ===== */
  I.big = el => { const c = C.club(C.arg); if (c) { c.big = +el.value; C.save(); } };
  A['kit-open'] = el => {
    const c = C.club(el.dataset.id); const k = c.kit = c.kit || { on: false, cols: [(c.colors || [])[0] || '#c1121f', (c.colors || [])[1] || '#ffffff', (c.colors || [])[2] || (c.colors || [])[0] || '#000000'], ang: 90, n: 2 };
    const ov = C.modal('', ''); const { I } = C.local(ov); const prev = () => { k.on = true; const ck = $('[data-c="kit-on"]', ov); if (ck) ck.checked = true; const e = $('#kit-pv', ov); if (e) e.style.background = C.kitBg(Object.assign({}, k, { cols: k.cols.slice(0, k.n) })); };
    const d = () => { $('.md', ov).innerHTML = `<h3>👕 Camiseta · ${esc(c.name)}${C.xBtn}</h3>
      <label class="it"><input type="checkbox" data-c="kit-on" ${k.on ? 'checked' : ''}> Usar este diseño en las formaciones y el mejor 11</label>
      <label>Cantidad de colores (franjas): <select data-c="kit-n"><option ${k.n === 1 ? 'selected' : ''} value="1">1 (lisa)</option><option ${k.n === 2 ? 'selected' : ''} value="2">2</option><option ${k.n === 3 ? 'selected' : ''} value="3">3</option></select></label>
      ${[0, 1, 2].map(i => `<div class="row" style="gap:6px;margin:4px 0;${i >= k.n ? 'opacity:.35' : ''}"><span style="width:60px">Color ${i + 1}</span><input type="color" data-c="kit-col" data-i="${i}" value="${k.cols[i]}"><input data-c="kit-hex" data-i="${i}" value="${k.cols[i]}" style="width:92px" maxlength="7" placeholder="#RRGGBB"></div>`).join('')}
      <label>Ángulo de las franjas: <b id="kit-av">${k.ang}°</b></label><input type="range" min="0" max="180" value="${k.ang}" data-i="kit-ang">
      <div class="row" style="justify-content:center;margin-top:10px"><div id="kit-pv" style="width:130px;height:130px;clip-path:polygon(20% 0,35% 8%,65% 8%,80% 0,100% 22%,84% 36%,78% 30%,78% 100%,22% 100%,22% 30%,16% 36%,0 22%);background:${C.kitBg(Object.assign({}, k, { cols: k.cols.slice(0, k.n) }))}"></div></div><div class="row" style="margin-top:10px"><span class="sp"></span><button class="pri" data-a="close">Listo</button></div>`; };
    d();
    I['kit-on'] = e => { k.on = e.checked; C.save(); }; I['kit-n'] = e => { k.n = +e.value; C.save(); d(); };
    I['kit-col'] = e => { k.cols[+e.dataset.i] = e.value; const h = $(`[data-c="kit-hex"][data-i="${e.dataset.i}"]`, ov); if (h) h.value = e.value; C.save(); prev(); };
    I['kit-hex'] = e => { let v = e.value.trim(); if (!v.startsWith('#')) v = '#' + v; if (!/^#[0-9a-fA-F]{6}$/.test(v)) { C.toast('Código hex inválido (ej: #1e90ff)'); return; } k.cols[+e.dataset.i] = v.toLowerCase(); const p = $(`[data-c="kit-col"][data-i="${e.dataset.i}"]`, ov); if (p) p.value = v; C.save(); prev(); };
    I['kit-ang'] = e => { k.ang = +e.value; $('#kit-av', ov).textContent = k.ang + '°'; C.save(); prev(); };
  };

  /* ===== importancia de la competición y refuerzos por grandeza ===== */
  I['cx-imp'] = el => { const s = C.arg.sys, c = s && s.comps.find(x => x.id === el.dataset.id); if (c) { c.imp = +el.value; C.save(); } };

  A['lv-coach'] = () => { const s = C.arg.sys; const ov = C.modal('', 'w'); const { I } = C.local(ov); const d = () => { const ids = [...new Set(s.comps.flatMap(c => (Tn.sysTourn(s, c.id) || { teams: c.teams || [] }).teams))].filter(id => C.club(id));
    $('.md', ov).innerHTML = `<h3>👔 Técnicos${C.xBtn}</h3><label class="it"><input type="checkbox" data-c="coach-auto" ${s.coachAuto ? 'checked' : ''}> Cambiar técnicos automáticamente (suben o bajan de estrellas según sus campañas y pueden ser despedidos)</label>
      <table class="tbl"><tr><th class="l">Club</th><th class="l">Técnico</th><th>Estrellas</th></tr>${ids.map(id => { const co = (s.coaches && s.coaches[id]) || C.club(id).coach; return `<tr><td class="l">${C.crest(C.club(id), 18)} ${esc(cn(id))}</td><td class="l">${co ? esc(co.name) : '—'}</td><td>${co ? '★'.repeat(co.exp || 3) : ''}</td></tr>`; }).join('')}</table>`; }; d(); I['coach-auto'] = e => { s.coachAuto = e.checked; C.save(); }; };

  /* ===== resaltar posiciones: 4 tablas y mejores terceros ===== */
  const COL = ['#f1c40f', '#3498db', '#e74c3c', '#2ecc71', '#9b59b6'];
  /** Pestañas del editor de posiciones resaltadas según el formato */
  const HL_TABS = { apcl: [['ap', 'Apertura'], ['cl', 'Clausura'], ['an', 'Tabla anual'], ['av', 'Promedios']], dividida: [['reg', 'Fase regular'], ['split', 'Grupo campeonato'], ['split2', 'Grupo inferior']] };
  const hlEd = (H, fmt, after) => { const ov = C.modal('', 'w', after), tabs = HL_TABS[fmt]; const { A, I } = C.local(ov); let key = tabs ? tabs[0][0] : null;
    const get = () => key ? ((H.hl4 = H.hl4 || {})[key] = H.hl4[key] || (tabs && key === tabs[0][0] && H.hl ? H.hl.map(x => Object.assign({}, x)) : [])) : (H.hl = H.hl || []);
    const d = () => { const L = get(), t3 = H.hl3 = H.hl3 || { on: false, color: '#f1c40f', pos: 0, n: 0 };
      $('.md', ov).innerHTML = `<h3>🎨 Resaltar posiciones${C.xBtn}</h3>${tabs ? `<div class="tabs">${tabs.map(x => `<button class="${key === x[0] ? 'on' : ''}" data-a="hl8-tab" data-k="${x[0]}">${x[1]}</button>`).join('')}</div>` : ''}
      <p class="mut sm-t">Elegí un rango de posiciones y un color. En torneos con grupos, el rango se resalta en todos los grupos.</p>
      ${L.map((h, i) => `<div class="row" style="gap:6px;margin:4px 0"><span>Del</span><input type="number" min="1" value="${h.from}" data-c="hl8" data-i="${i}" data-k="from" style="width:60px"><span>al</span><input type="number" min="1" value="${h.to}" data-c="hl8" data-i="${i}" data-k="to" style="width:60px"><input type="color" value="${h.color}" data-c="hl8" data-i="${i}" data-k="color"><input placeholder="Etiqueta (opcional)" value="${esc(h.label || '')}" data-c="hl8" data-i="${i}" data-k="label" style="flex:1"><button class="sm dng" data-a="hl8-del" data-i="${i}">✕</button></div>`).join('')}
      <div class="row" style="margin-top:8px"><button class="sm pri" data-a="hl8-add">+ Rango</button></div>
      <div class="mini" style="margin:10px 0"><label class="it"><input type="checkbox" data-c="hl8-3" data-k="on" ${t3.on ? 'checked' : ''}> Resaltar a los mejores terceros (o mejores N.os puestos) en torneos con grupos</label>
        <div class="row" style="gap:6px;margin-top:4px"><span>Puesto</span><input type="number" min="2" value="${t3.pos || ''}" placeholder="auto" data-c="hl8-3" data-k="pos" style="width:70px"><span>Cantidad</span><input type="number" min="1" value="${t3.n || ''}" placeholder="auto" data-c="hl8-3" data-k="n" style="width:70px"><input type="color" value="${t3.color}" data-c="hl8-3" data-k="color"></div></div>
      <div class="row"><span class="sp"></span><button class="pri" data-a="close">Listo</button></div>`; }; d();
    A['hl8-tab'] = e => { key = e.dataset.k; d(); }; A['hl8-add'] = () => { const L = get(); const last = L.length ? L[L.length - 1].to + 1 : 1; L.push({ from: last, to: last, color: COL[L.length % 5], label: '' }); C.save(); d(); };
    A['hl8-del'] = e => { get().splice(+e.dataset.i, 1); C.save(); d(); };
    I.hl8 = e => { const h = get()[+e.dataset.i]; h[e.dataset.k] = e.type === 'number' ? Math.max(1, +e.value || 1) : e.value; C.save(); };
    I['hl8-3'] = e => { const t = H.hl3, k = e.dataset.k; t[k] = e.type === 'checkbox' ? e.checked : e.type === 'number' ? (+e.value || 0) : e.value; C.save(); };
  };
  A['tv-hl'] = () => { const T = C.arg.T; hlEd(Tn.hlCfg(T), T.cfg.format, () => C.go(C.scr, C.arg)); };
  A['cx-hl'] = el => { const c = C.arg.sys.comps.find(x => x.id === el.dataset.id); hlEd(c, (c.cfg || {}).format); };

  /* ===== filtro de jugadores por edad ===== */
  C.ageOf = (T, x) => { let q = null; const sy = T && T.sys && C.db.systems.find(s => s.id === T.sys); if (sy && sy.sq && sy.sq[x.c]) q = sy.sq[x.c].players; const cl = C.club(x.c); const p = ((q || (cl && cl.players) || []).find(p => p.name === x.n)); return p ? p.age : null; };
  C.ageOk = (T, x, sf) => { if (!sf || !sf.av || !(+sf.av > 0)) return true; const a = C.ageOf(T, x); if (a == null) return false; const v = +sf.av, op = sf.aop || '<'; return op === '<' ? a < v : op === '>' ? a > v : a === v; };
  C.ageCtl = sf => `<span class="row" style="gap:4px;flex-wrap:nowrap">Edad <select data-c="sf" data-k="aop">${['<', '>', '='].map(o => `<option ${((sf.aop || '<') === o) ? 'selected' : ''}>${o}</option>`).join('')}</select><input type="number" min="15" max="45" placeholder="años" data-c="sf" data-k="av" value="${sf.av || ''}" style="width:64px"></span>`;

  /* ===== mejor 11 (campo con camisetas) y estadísticas de la temporada ===== */
  const fmt11 = xi => { const rows = [['ARQ', 90], ['DEF', 70], ['MED', 47], ['DEL', 22]]; const toks = [], list = [];
    rows.forEach(([pos, y]) => { const L = xi[pos] || []; L.forEach((p, i) => { const x = (i + 1) * 100 / (L.length + 1), cl = C.club(p.c), col = (cl && cl.colors) || ['#888', '#fff'], k = kitOf(cl); const pl = cl && (cl.players || []).find(q => q.name === p.n);
      toks.push(`<div class="tok" style="left:${x}%;top:${y}%;cursor:default"><div class="ch" style="background:${k ? C.kitBg(k) : col[0]};border-color:${col[1] || '#fff'}">${pl && pl.num ? pl.num : (p.rn ? (p.rt / p.rn).toFixed(1) : '')}</div><span class="nm">${esc(C.shortName(p.n, p.nat))}</span></div>`); list.push(p); }); });
    return `<div class="grid" style="grid-template-columns:minmax(260px,1fr) minmax(220px,1fr);align-items:start"><div class="pitch"><span class="box t"></span><span class="box b"></span>${toks.join('')}</div>
      <div>${list.map(p => `<div class="row" style="gap:6px;padding:4px 0;border-bottom:1px solid var(--ln)">${C.crest(C.club(p.c), 24)}<span style="flex:1"><b>${C.plBtn(p.n, p.pid, p.c)}</b><div class="sm-t mut">${esc(cn(p.c))} · ${p.pos}</div></span><span title="${esc(C.natName(p.nat || ''))}">${p.nat ? C.flagH(p.nat) + ' ' + esc(C.natName(p.nat)) : ''}</span></div>`).join('')}</div></div>`; };
  const bestOf = stats => Tn.bestXI({ stats });
  A['tv-xi'] = () => { const T = C.arg.T; if (!Object.keys(T.stats || {}).length) { C.toast('Todavía no hay estadísticas'); return; } C.modal(`<h3>🌟 Mejor 11 · ${esc(T.name)} ${esc(T.season)}<span class="sp"></span><button class="sm pri" data-a="tv-xi-img">🖼️ Exportar imagen</button>${C.xBtn}</h3>${fmt11(bestOf(T.stats))}`, 'xl'); };
  const SS = { tab: 'goles', off: {}, sid: null, hist: false, club: '' };
  /** Competiciones de la temporada en curso con sus torneos; las promociones cuentan como una más */
  const seasonComps = s => {
    const out = s.comps.map(c => ({ id: c.id, name: c.name, Ts: [Tn.sysTourn(s, c.id)].filter(Boolean) }));
    out.push({ id: 'promo', name: 'Promociones', Ts: (s.promo || []).map(x => C.db.tourns.find(t => t.id === x.tid)).filter(t => t && t.played) });
    return out.filter(x => x.Ts.length);
  };
  A['lv-stats'] = () => {
    const s = C.arg.sys, comps = seasonComps(s), past = C.db.tourns.some(T => T.sys === s.id && T.played); if (!comps.length && !past) { C.toast('Todavía no hay torneos en juego'); return; }
    if (SS.sid !== s.id) { SS.off = {}; SS.sid = s.id; SS.club = ''; } SS.hist = !comps.length;
    const on = () => comps.filter(x => !SS.off[x.id]), merged = () => Tn.mergeStats(on().flatMap(x => x.Ts.map(T => ({ name: x.name, stats: T.stats })))), LIMIT = 100;
    const ov = C.modal('', 'xl'), tabs = Tn.STATS.map(x => [x.k, `${x.ic} ${x.n}`]).concat([['xi', '🌟 Mejor 11']]); const { A, I } = C.local(ov);
    const histTable = stats => {
      const D = Tn.STATS.find(x => x.k === SS.tab), all = Tn.rank(stats, D.k); if (!all.length) return '<div class="mut" style="padding:14px">Sin datos todavía.</div>';
      return `<table class="tbl"><tr><th>#</th><th class="l">Jugador</th><th class="l">${SS.club ? 'Club' : 'Clubes'}</th><th title="Temporadas jugadas">Temp.</th><th>PJ</th><th title="Puntuación media">Nota</th><th>${D.col}</th></tr>${all.slice(0, 1000).map((x, i) => `<tr><td>${i + 1}</td><td class="l nowrap">${x.nat ? C.flagH(x.nat) : ''} ${C.plBtn(x.n, x.pid, x.c)} <span class="pill sm-t">${x.pos}</span></td><td class="l nowrap">${x.s.clubs.slice(-4).map(id => `<span title="${esc(cn(id))}">${C.crest(C.club(id), 18)}</span>`).join('')} <span class="ss-w">${esc(cn(x.c))}</span></td><td>${x.s.tm}</td><td>${x.s.pj}</td><td>${Tn.avgRt(x.s).toFixed(2).replace('.', ',')}</td><td><b>${x.sub || x.v}</b></td></tr>`).join('')}</table>${all.length > 1000 ? `<div class="mut sm-t" style="padding:8px">Se muestran los primeros 1000 de ${all.length} jugadores.</div>` : ''}`;
    };
    const table = stats => {
      const D = Tn.STATS.find(x => x.k === SS.tab), all = Tn.rank(stats, D.k), many = on().length > 1; if (!all.length) return '<div class="mut" style="padding:14px">Sin datos todavía.</div>';
      const split = x => { const t = {}; x.s.by.forEach(b => { t[b.name] = (t[b.name] || 0) + D.v(b.s); }); return Object.entries(t).filter(e => e[1] > 0).map(([n, v]) => `<span class="ss-by">${esc(n)} <b>${Math.round(v * 10) / 10}</b></span>`).join(''); };
      return `<table class="tbl"><tr><th>#</th><th class="l">Jugador</th><th class="l">Club</th>${many ? '<th class="l ss-w">Por competición</th>' : ''}<th>PJ</th><th>${D.col}</th></tr>${all.slice(0, LIMIT).map((x, i) => `<tr><td>${i + 1}</td><td class="l nowrap">${x.nat ? C.flagH(x.nat) : ''} ${C.plBtn(x.n, x.pid, x.c)} <span class="pill sm-t">${x.pos}</span>${many ? `<div class="ss-sub">${split(x)}</div>` : ''}</td><td class="l nowrap">${C.crest(C.club(x.c), 18)} <span class="ss-w">${esc(cn(x.c))}</span></td>${many ? `<td class="l ss-w">${split(x)}</td>` : ''}<td>${x.s.pj}</td><td><b>${x.sub || x.v}</b></td></tr>`).join('')}</table>${all.length > LIMIT ? `<div class="mut sm-t" style="padding:8px">Se muestran los primeros ${LIMIT} de ${all.length} jugadores.</div>` : ''}`;
    };
    const d = () => {
      const H = SS.hist, stats = H ? Tn.allTimeStats(s, SS.club) : merged();
      $('.md', ov).innerHTML = `<h3>${H ? '⏳ Estadísticas históricas · todas las temporadas' : `📈 Estadísticas generales · ${esc(Tn.sysLab(s))}`}<span class="sp"></span>${comps.length ? `<button class="sm ${H ? 'pri' : ''}" data-a="ss-hist" aria-pressed="${H}" title="${H ? 'Volver a esta temporada' : 'Ver las estadísticas históricas de todas las temporadas'}">⏳ Históricas</button>` : ''}${C.xBtn}</h3><p class="mut sm-t" style="margin:0 0 6px">${H ? 'Todo lo que hizo cada jugador en este campeonato. Los retirados y los que se fueron siguen en la lista.' : 'Suma lo que hizo cada jugador en todas las competiciones marcadas.'}</p>
        <div class="row" style="gap:6px;margin-bottom:8px">${H ? `<select data-c="ss-club" aria-label="Filtrar por club"><option value="">Todos los clubes</option>${Tn.allTimeClubs(s).map(id => [id, cn(id)]).sort((a, b) => a[1].localeCompare(b[1])).map(([id, n]) => `<option value="${id}" ${SS.club === id ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>` : comps.map(x => `<label class="it" style="margin:0;color:var(--tx)"><input type="checkbox" data-c="ss-div" data-id="${x.id}" ${SS.off[x.id] ? '' : 'checked'}> ${esc(x.name)}</label>`).join('')}<span class="sp"></span>${SS.tab === 'xi' ? (Object.keys(stats).length ? '<button class="sm pri" data-a="ss-img">🖼️ Exportar mejor 11</button>' : '') : Tn.rank(stats, SS.tab).length ? '<button class="sm" data-a="ss-img">🖼️ Exportar tabla</button>' : ''}</div>
        <div class="tabs ss-tabs">${tabs.map(x => `<button class="${SS.tab === x[0] ? 'on' : ''}" data-a="ss-tab" data-k="${x[0]}">${x[1]}</button>`).join('')}</div><div class="statscroll ss-body">${SS.tab === 'xi' ? `<div style="padding:10px">${fmt11(bestOf(stats))}</div>` : H ? histTable(stats) : table(stats)}</div>`;
    };
    d(); A['ss-hist'] = () => { SS.hist = !SS.hist; d(); }; I['ss-club'] = e => { SS.club = e.value; d(); };
    A['ss-tab'] = e => { SS.tab = e.dataset.k; d(); }; I['ss-div'] = e => { SS.off[e.dataset.id] = !e.checked; d(); };
    A['ss-img'] = () => { if (SS.hist) { const st = Tn.allTimeStats(s, SS.club), title = `${SS.club ? cn(SS.club) : s.name} · Histórico`; if (SS.tab === 'xi') { C.exportXI({ title, stats: st }); return; } C.exportStats({ title, stat: SS.tab, rank: k => Tn.rank(st, k), teams: SS.club ? [SS.club] : Tn.allTimeClubs(s) }); return; } const stats = merged(), only = on(), title = `${only.length === 1 ? only[0].name : s.name} ${Tn.sysSeason(s)}`; if (SS.tab === 'xi') { C.exportXI({ title, stats }); return; } C.exportStats({ title, logo: only.length === 1 && Tn.trophyOf(only[0].Ts[0]).logo, stat: SS.tab, rank: k => Tn.rank(stats, k), teams: only.flatMap(x => x.Ts.flatMap(T => T.teams)) }); };
  };

  /* ===== adaptar varios planteles a las ideas de su DT ===== */
  /** Elige categorías, etiquetas o clubes sueltos; cada DT arma formación, actitud, once y capitán como en el panel de formación de un club */
  A['dt-all'] = () => {
    const ok = c => c.players && c.players.length >= 11, view = C.viewClubs().filter(ok), sel = new Set((view.length ? view : C.visibles().filter(ok)).map(c => c.id)), ov = C.modal('', 'w dt-md'); const { A, I } = C.local(ov); let res = null, q = '', sc = '';
    const scopes = [['', 'Todos los clubes']].concat(...C.db.cats.filter(k => C.visibles().some(c => c.catId === k.id && ok(c))).map(k => [['c:' + k.id, k.name]].concat(C.tagsOf(k).map(t => ['t:' + t.id, k.name + ' · ' + t.name]), C.tagsOf(k, true).map(t => ['t:' + t.id, k.name + ' · ' + t.name + ' (secundaria)']))));
    const inScope = (c, v) => !v || (v[0] === 'c' ? c.catId === v.slice(2) : c.tagId === v.slice(2) || c.tagId2 === v.slice(2));
    const co = c => c.coach || {}, line = c => `${esc(c.formation)} · ${esc((C.ATT[c.attitude] || { n: c.attitude }).n)}`;
    const d = () => {
      const md = $('.md', ov);
      if (res) { md.innerHTML = `<h3>👔 Planteles adaptados${C.xBtn}</h3><p class="mut sm-t">${res.length} ${res.length === 1 ? 'club cambió' : 'clubes cambiaron'} su once según las ideas de su DT.</p>
        <ul class="dt-l dt-res">${res.map(r => `<li>${C.crest(r.c, 26)}<span class="dt-n"><b>${esc(r.c.name)}</b><small>👔 ${esc(co(r.c).name || 'DT')} · ${'★'.repeat(co(r.c).exp || 3)}</small></span><span class="dt-f"><s>${esc(r.f0)}</s><span aria-hidden="true">→</span><b>${esc(r.c.formation)}</b><small>${esc((C.ATT[r.c.attitude] || {}).n || '')}${r.inn ? ` · ${r.inn} ${r.inn === 1 ? 'cambio' : 'cambios'} en el once` : ' · mismo once'}</small></span></li>`).join('')}</ul>
        <div class="row" style="margin-top:12px"><button data-a="dt-back">← Adaptar otros</button><span class="sp"></span><button class="pri" data-a="close">Listo</button></div>`; return; }
      const L = C.visibles().filter(ok).filter(c => !q || c.name.toLowerCase().includes(q)), n = sel.size, groups = C.db.cats.map(k => [k, L.filter(c => c.catId === k.id)]).filter(x => x[1].length);
      md.innerHTML = `<h3>👔 Adaptar planteles según su DT${C.xBtn}</h3><p class="mut sm-t">Cada DT elige formación, actitud, once titular y capitán según su perfil táctico y su experiencia: los que tienen poco recorrido pueden equivocarse.</p>
        <div class="dt-bar"><label class="dt-sc">Marcar <select data-c="dt-scope" aria-label="Marcar una categoría o etiqueta">${scopes.map(x => `<option value="${esc(x[0])}" ${x[0] === sc ? 'selected' : ''}>${esc(x[1])}</option>`).join('')}</select></label><input type="search" placeholder="Buscar club" value="${esc(q)}" data-i="dt-q" aria-label="Buscar club"><button class="sm" data-a="dt-none">Ninguno</button></div>
        <div class="dt-box">${groups.map(([k, G]) => { const on = G.filter(c => sel.has(c.id)).length; return `<section class="dt-g"><label class="dt-gh"><input type="checkbox" data-c="dt-cat" data-id="${k.id}" ${on === G.length ? 'checked' : ''} ${on && on < G.length ? 'data-mixed="1"' : ''}>${C.icon(k, 20)}<b>${esc(k.name)}</b><span class="mut sm-t">${on}/${G.length}</span></label><ul class="dt-l">${G.map(c => `<li><label><input type="checkbox" data-c="dt-ck" value="${c.id}" ${sel.has(c.id) ? 'checked' : ''}>${C.crest(c, 22)}<span class="dt-n"><b>${esc(c.name)}</b><small>${esc(co(c).name || 'Sin DT')} · ${esc(co(c).prof || 'equilibrado')}</small></span><span class="dt-now">${line(c)}</span></label></li>`).join('')}</ul></section>`; }).join('') || '<p class="mut">No hay clubes con al menos 11 jugadores.</p>'}</div>
        <div class="row" style="margin-top:12px"><span class="mut sm-t">${n} ${n === 1 ? 'club marcado' : 'clubes marcados'}</span><span class="sp"></span><button data-a="close">Cancelar</button><button class="pri" data-a="dt-go" ${n ? '' : 'disabled'}>👔 Adaptar ${n || ''} ${n === 1 ? 'plantel' : 'planteles'}</button></div>`;
      md.querySelectorAll('[data-mixed]').forEach(x => { x.indeterminate = true; });
    }; d();
    I['dt-scope'] = e => { sc = e.value; sel.clear(); C.visibles().filter(c => ok(c) && inScope(c, e.value)).forEach(c => sel.add(c.id)); d(); };
    I['dt-ck'] = e => { if (e.checked) sel.add(e.value); else sel.delete(e.value); d(); };
    I['dt-cat'] = e => { C.visibles().filter(c => ok(c) && c.catId === e.dataset.id).forEach(c => e.checked ? sel.add(c.id) : sel.delete(c.id)); d(); };
    I['dt-q'] = e => { q = e.value.trim().toLowerCase(); d(); const i = $('[data-i="dt-q"]', ov); i.focus(); i.setSelectionRange(i.value.length, i.value.length); };
    A['dt-none'] = () => { sel.clear(); d(); }; A['dt-back'] = () => { res = null; d(); };
    A['dt-go'] = () => { res = [...sel].map(id => C.club(id)).filter(c => c && ok(c)).map(c => { const f0 = c.formation, was = new Set(c.starters), p = C.coachPlan(c); c.formation = p.form; c.attitude = p.att; c.starters = p.xi; c.captain = p.captain; return { c, f0, inn: p.xi.filter(id => !was.has(id)).length }; }); C.save(); C.toast(`👔 ${res.length} ${res.length === 1 ? 'plantel adaptado' : 'planteles adaptados'}`); d(); };
  };

  /* ===== definir la media de todos los planteles ===== */
  A['dm-open'] = () => {
    const list = C.viewClubs().filter(c => c.players && c.players.length); if (!list.length) { C.toast('No hay clubes en esta vista'); return; }
    const m = c => Math.round(C.clubMedia(c));
    C.modal(`<h3>🎚️ Definir la media de los planteles${C.xBtn}</h3><p class="mut sm-t">Adapta los planteles marcados a un rango de media.</p>
      <div class="row"><label>Mínimo <input id="dm-min" type="number" min="1" max="99" value="60" style="width:70px"></label><label>Máximo <input id="dm-max" type="number" min="1" max="99" value="80" style="width:70px"></label><span class="sp"></span><button class="sm" data-a="sm-all" data-v="1">Todos</button><button class="sm" data-a="sm-all" data-v="0">Ninguno</button></div>
      <label>Cómo adaptar: <select id="dm-mode"><option value="scale">Reescalar: el mejor queda en el máximo, el peor en el mínimo (se mantiene el orden)</option><option value="clamp">Solo llevar al rango a los que estén fuera</option></select></label>
      <div class="smlist" style="max-height:44vh;overflow:auto;display:flex;flex-direction:column;gap:2px;margin-top:8px">${list.map(c => `<label class="it"><input type="checkbox" class="sm-ck" value="${c.id}" checked> ${C.crest(c, 22)} <span>${esc(c.name)}</span><span class="sp"></span><span class="mut sm-t">media ${m(c)}</span></label>`).join('')}</div>
      <div class="row" style="margin-top:10px"><span class="sp"></span><button data-a="close">Cancelar</button><button class="pri" data-a="dm-go">Aplicar</button></div>`, 'w'); };
  A['dm-go'] = el => { const ov = el.closest('.ov'); let lo = C.clamp(+$('#dm-min', ov).value || 1, 1, 99), hi = C.clamp(+$('#dm-max', ov).value || 99, 1, 99); if (lo > hi) [lo, hi] = [hi, lo];
    const cls = [...ov.querySelectorAll('.sm-ck:checked')].map(k => C.club(k.value)).filter(Boolean); if (!cls.length) { C.toast('Marcá al menos un club'); return; }
    const ms = cls.map(c => C.clubMedia(c)), mn = Math.min(...ms), mx = Math.max(...ms), mode = $('#dm-mode', ov).value;
    cls.forEach((c, i) => { const cur = ms[i]; let tgt; if (mode === 'scale') tgt = mx === mn ? (lo + hi) / 2 : lo + (cur - mn) / (mx - mn) * (hi - lo); else tgt = C.clamp(cur, lo, hi); tgt = Math.round(tgt); if (tgt !== Math.round(cur)) C.forceMedia(c, tgt); });
    C.save(); C.close(ov); C.toast(`🎚️ Medias adaptadas en ${cls.length} club(es) (${lo}–${hi})`); C.go(C.scr, C.arg); };
})(globalThis.CLS);

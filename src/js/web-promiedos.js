/* Estética “Promiedos web”: cabecera, barra lateral, portada de partidos, tabla, fixture y cuadro */
(function (C) {
  'use strict';
  const A = C.A, I = C.I, esc = C.esc, Tn = C.Tourn, cn = C.clubName;
  const crest = (id, s) => C.crest(C.club(id), s || 16);
  /** Estéticas que reemplazan toda la interfaz por la de una página web. La activa, o null */
  C.SKINS = {}; C.skin = () => C.SKINS[C.db.aesth] || null;
  const pm = { off: 0, tab: 'all', open: { dest: true }, shut: {}, menu: false };
  const BALL = '<svg class="pm-ball" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="15" fill="var(--k13)"/><path d="M16 9l6.2 4.5-2.4 7.3h-7.6l-2.4-7.3zM16 1.2v4.2M30 13l-4 1.4M24.8 28l-2.6-3.6M7.2 28l2.6-3.6M2 13l4 1.4" fill="var(--k3)" stroke="var(--k3)" stroke-width="2.4" stroke-linejoin="round"/></svg>';
  const CH = '<svg class="pm-ch" viewBox="0 0 14 8" width="14" height="8" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 1l6 6 6-6"/></svg>';
  const tIcon = (T, s) => { const sy = Tn.sysOf(T), c = sy && sy.comps.find(x => x.id === T.comp), im = (c && c.logo) || (T.cfg && T.cfg.trophyImg); return im ? `<img src="${esc(im)}" width="${s}" height="${s}" alt="" style="object-fit:contain">` : `<span style="font-size:${Math.round(s * 0.85)}px">${(c && c.trophy) || '🏆'}</span>`; };

  /* ================= Marco: cabecera y barra lateral ================= */
  const NAV = [['menu', 'Partidos de hoy'], ['amistoso', 'Partido amistoso'], ['gira', 'Gira'], ['tmenu', 'Torneos'], ['lmenu', 'Campeonato libre'], ['intl', 'Campeonato Internacional'], ['clubs', 'Clubes y categorías'], ['config', 'Configuración y tienda']];
  const group = (k, title, icon, items) => items.length ? `<details class="pm-g" data-pmk="${esc(k)}" ${pm.open[k] ? 'open' : ''}><summary>${icon ? `<span class="pm-fl">${icon}</span>` : ''}<span>${esc(title)}</span>${CH}</summary><ul>${items.join('')}</ul></details>` : '';
  const li = (txt, at, on) => `<li><a ${at} class="${on ? 'on' : ''}" tabindex="0" role="button">${esc(txt)}</a></li>`;
  /** Competencias y clubes del usuario, para las barras laterales: [{ k, n, icon, items: [{ n, at, T }] }] */
  const sections = () => {
    const byKey = {}, item = (n, at, T) => ({ n, at, T }); C.db.tourns.filter(t => !t.sys && !t.intl).forEach(t => { byKey[t.key] = t; });
    return [{ k: 't', n: 'Mis torneos', icon: '🏆', items: Object.values(byKey).reverse().slice(0, 30).map(t => item(t.name + ' ' + t.season, `data-a="pm-t" data-id="${t.id}"`, t)) }]
      .concat(C.db.systems.map(s => ({ k: 's' + s.id, n: s.name, icon: '🛡️', items: [item('Ver el sistema', `data-a="ls-open" data-id="${s.id}"`)].concat(s.comps.filter(c => Tn.sysTourn(s, c.id)).map(c => item(c.name, `data-a="pm-t" data-id="${s.cur[c.id]}"`, Tn.sysTourn(s, c.id)))) })),
        { k: 'i', n: 'Internacional', icon: '🌐', items: ((C.db.intl || {}).seasons || []).slice().sort((a, b) => b.year - a.year).map(s => item('Temporada ' + s.year, `data-a="intl-season" data-y="${s.id || 's' + s.year}"`)) },
        C.db.cats.filter(c => C.db.clubs.some(k => k.catId === c.id)).map(c => ({ k: 'c' + c.id, n: c.name, icon: C.icon(c, 16), items: c.tags.map(t => item(t.name, `data-a="cl-tag" data-cat="${c.id}" data-id="${t.id}"`)) })))
      .filter(g => g.items.length);
  };
  const aside = name => group('dest', 'Destacado', '', NAV.map(n => li(n[1], `data-a="go" data-s="${n[0]}"`, n[0] === name))) + sections().map(g => group(g.k, g.n, g.icon, g.items.map(x => li(x.n, x.at)))).join('');
  /** Envuelve cualquier pantalla con la cabecera y la barra lateral */
  const shell = (name, html) => {
    const full = name === 'match' || name === 'multi'; pm.menu = false;
    return `<header class="pm-head"><div class="pm-w"><button class="pm-burger" data-a="pm-menu" aria-label="Menú">☰</button><a class="pm-logo" data-a="go" data-s="menu" role="button" tabindex="0" aria-label="Inicio">SIMULAD${BALL}R <b>CLS</b></a><span class="sp"></span>${C.coinsHTML()}<button class="ic" data-a="mute" title="Música">${C.muteIcon()}</button></div></header>
    <div class="pm-w pm-body ${full ? 'full' : ''}">${full ? '' : `<aside class="pm-aside ${pm.menu ? 'show' : ''}">${aside(name)}</aside>`}<main class="pm-main">${html}</main></div>
    <footer class="pm-foot"><div class="pm-w">Simulador de Fútbol CLS · Versión ${C.VER} · Hecho por <b>Ludwig Qüide</b>, con aportes de Poland, Darzee y Jerenic <span class="sp"></span><button class="sm" data-a="upd-log">Novedades</button><button class="sm" data-a="dev" title="DEV">🔒</button></div></footer>`;
  };
  document.addEventListener('toggle', e => { const d = e.target, k = d.dataset && d.dataset.pmk; if (k) pm.open[k] = d.open; const c = d.dataset && d.dataset.pmc; if (c) pm.shut[c] = !d.open; }, true);
  A['pm-menu'] = () => { pm.menu = !pm.menu; document.querySelectorAll('.pm-aside,[data-aside]').forEach(x => x.classList.toggle('show', pm.menu)); document.querySelector('[data-a=pm-menu]')?.setAttribute('aria-expanded', pm.menu); };
  A['pm-t'] = el => { const T = C.db.tourns.find(t => t.id === el.dataset.id); if (T) C.openT(T); };

  /* ================= Piezas ================= */
  const reds = (r, s) => (r.cards || []).filter(c => c.s === s && c.kind !== 'Y').map(() => '<i class="pm-red"></i>').join('');
  const goals = (r, s) => (r.goals || []).filter(g => g.s === s).map(g => `<span><em>${esc(String(g.min).replace(/'$/, ''))}'</em> ${esc(g.name)}${g.og ? ' (E.C)' : g.type === 'penal' ? ' (P)' : ''}</span>`).join('; ');
  const leg1 = (st, M) => { if (M.leg !== 2) return null; const t = st.rounds.flatMap(r => r.ties).find(x => x.id === M.tie), m = t && st.M[t.legs[0]]; return m && m.r ? m.r : null; };
  /** Fila de partido. big = portada (con goleadores); si no, versión del fixture */
  const row = (T, st, M, big) => {
    const r = M.r, can = !r && Tn.canPlay(T, st, M), z = big ? 30 : 16, l1 = leg1(st, M), lg = M.leg ? (M.leg === 1 ? 'Ida' : 'Vuelta') : '';
    const sub = [l1 ? `Global ${(r ? r.hg : 0) + l1.ag} - ${(r ? r.ag : 0) + l1.hg}` : '', r && r.pens ? `Pen. ${r.pens[0]} - ${r.pens[1]}` : ''].filter(Boolean).join(' · '), gs = big && r && r.goals && r.goals.length;
    return `<div class="pm-r ${big ? 'big' : ''} ${can ? 'can' : ''}" data-a="pm-m" data-t="${T.id}" data-mid="${M.id}"><div class="pm-time">${C.web.favMark(T, M)}<b>${r ? 'Final' : can ? 'A jugar' : '-'}</b>${lg ? `<small>${lg}</small>` : ''}</div>
      <div class="pm-c"><div class="pm-v"><span class="pm-tm h">${esc(cn(M.h))}</span>${crest(M.h, z)}<span class="pm-sc">${r ? `${reds(r, 'h')}<b>${r.hg}</b><b>–</b><b>${r.ag}</b>${reds(r, 'a')}` : '<b>-</b>'}${sub ? `<small>${sub}</small>` : ''}</span>${crest(M.a, z)}<span class="pm-tm">${esc(cn(M.a))}</span></div>${gs ? `<div class="pm-gl"><div>${goals(r, 'h')}</div><div>${goals(r, 'a')}</div></div>` : ''}</div></div>`;
  };
  A['pm-m'] = el => {
    const t = C.arg && C.arg.T, T = t && t.id === el.dataset.t ? t : C.db.tourns.find(x => x.id === el.dataset.t), f = T && Tn.find(T, el.dataset.mid); if (!f || !f.M.h || !f.M.a) return;
    if (f.M.r) { C.matchCard(f.M.h, f.M.a, f.M.r, C.matchCtx(T, f.st, f.M, f.M.r)); return; } if (!C.arg || C.arg.T !== T) C.arg = Object.assign({}, C.arg, { T }); A['tv-m'](el);
  };

  /* ================= Portada: partidos de hoy ================= */
  const DAY = o => o === 0 ? 'Partidos de hoy' : o === -1 ? 'Partidos de ayer' : o === 1 ? 'Partidos de mañana' : o < 0 ? `Hace ${-o} fechas` : `En ${o} fechas`;
  /** Fecha elegida de cada torneo: { all (torneos), cards (sin filtrar), show (según la pestaña), pend } · cada tarjeta = { T, st, ri, L (partidos) } */
  const dayData = () => {
    const all = C.db.tourns.filter(T => T.stages && T.stages.length && !(T.draw && !T.draw.done)), live = all.filter(T => !T.done).reverse(), Ts = (live.length ? live : all.slice(-5).reverse()).slice(0, 25); let pend = 0;
    const cards = Ts.map(T => { const st = T.stages[Math.min(T.si, T.stages.length - 1)], ri = Tn.curRound(T, st) + pm.off; if (ri < 0 || ri >= Tn.nRounds(st)) return null; const L = Tn.roundMatches(st, ri).filter(M => M && M.h && M.a); if (!L.length) return null; pend += L.filter(M => !M.r).length; return { T, st, ri, L }; }).filter(Boolean);
    const show = cards.map(c => Object.assign({}, c, { L: c.L.filter(M => pm.tab === 'all' || (pm.tab === 'pend') === !M.r) })).filter(c => c.L.length);
    return { all, cards, show, pend };
  };
  const roundName = (st, ri) => (st.type === 'de' ? Tn.deRounds(st)[ri].name : st.rounds[ri].name).replace(/^Jornada/, 'Fecha');
  const home = () => {
    const { all, show, pend } = dayData();
    return `<section class="pm-day"><div class="pm-nav"><button data-a="pm-off" data-d="-1" aria-label="Fecha anterior">‹</button><h1>${DAY(pm.off)}</h1><button data-a="pm-off" data-d="1" aria-label="Fecha siguiente">›</button></div>
      <div class="pm-tabs">${[['all', 'Todos'], ['pend', `Por jugar (${pend})`], ['fin', 'Finalizados']].map(t => `<button class="${pm.tab === t[0] ? 'on' : ''}" data-a="pm-tab" data-v="${t[0]}">${t[1]}</button>`).join('')}<span class="sp"></span><button class="pm-btn" data-a="go" data-s="amistoso">⚽ Amistoso</button><button class="pm-btn g" data-a="go" data-s="tcreate">+ Torneo</button></div></section>
    <p class="pm-seo">Resultados, tablas de posiciones y copas de tus ligas simuladas</p>
    ${show.map(c => `<details class="pm-lg" data-pmc="${c.T.id}" ${pm.shut[c.T.id] ? '' : 'open'}><summary>${tIcon(c.T, 16)}<span>${esc(c.T.name)}</span><small>${esc(c.T.season)} · ${esc(roundName(c.st, c.ri))}</small><span class="sp"></span>${CH}</summary>${c.L.slice(0, 40).map(M => row(c.T, c.st, M, true)).join('')}<a class="pm-more" data-a="pm-t" data-id="${c.T.id}" role="button" tabindex="0">Sección de ${esc(c.T.name)} ›</a></details>`).join('')
      || `<div class="pm-lg pm-empty"><h2>${all.length ? 'No hay partidos para mostrar acá' : '¡Bienvenido!'}</h2><p>${all.length ? 'Prueba con otra fecha o con la pestaña “Todos”.' : 'Todavía no hay torneos. Importa o crea clubes, arma un torneo y sus partidos van a aparecer en esta portada.'}</p><div class="row" style="justify-content:center"><button data-a="go" data-s="clubs">Clubes y categorías</button><button class="pri" data-a="go" data-s="tcreate">Crear un torneo</button></div></div>`}`;
  };
  A['pm-off'] = el => { pm.off = C.clamp(pm.off + +el.dataset.d, -60, 60); C.go('menu'); }; A['pm-tab'] = el => { pm.tab = el.dataset.v; C.go('menu'); };

  /* ================= Tabla ================= */
  const forms = new WeakMap();
  const formOf = (T, stages) => { const c = forms.get(T), k = T.played + '|' + stages.map(s => s.id).join(); if (c && c.k === k) return c.F; const F = Tn.formMap(stages); forms.set(T, { k, F }); return F; };
  /** Título, zonas y últimos resultados de una tabla */
  const tableInfo = (T, st, rows, o) => {
    const ix = st.type === 'groups' && o.key !== 'x' && rows[0] ? st.groups.findIndex(g => g.teams.includes(rows[0].id)) : -1, title = o.title || (o.key === 'an' ? 'Tabla anual' : o.key === 'x' ? `Mejores ${Tn.advOf(T, st).advFirst + 1}.os` : ix >= 0 ? st.groups[ix].name : st.name === 'Liga' ? 'Temporada regular' : st.name);
    const Z = Tn.zones(T, st, { key: o.key, qn: o.qn, n: rows.length, th: o.th, champ: ix <= 0 }), F = formOf(T, o.key === 'an' ? T.stages.filter(s => s.tag === 'ap' || s.tag === 'cl') : [st]);
    return { ix, title, Z, F };
  };
  const table = (T, st, rows, o) => {
    const { title, Z, F } = tableInfo(T, st, rows, o);
    return `<div class="pm-tb"><div class="pm-tt">${esc(title)}</div><div class="pm-tw"><table><thead><tr><th>#</th><th class="l">Equipos</th><th class="p">PTS</th><th>J</th><th>Gol</th><th>+/-</th><th>G</th><th>E</th><th>P</th><th>Últimas</th></tr></thead><tbody>
      ${rows.map((r, i) => { const z = Tn.zoneAt(Z, i, r.id); return `<tr><td class="n" ${z ? `style="background:${esc(z.color)}"` : ''}>${i + 1}</td><td class="l"><span>${crest(r.id, 16)}<b>${esc(cn(r.id))}</b></span></td><td class="p">${r.pts}</td><td>${r.pj}</td><td>${r.gf}:${r.gc}</td><td>${r.dif}</td><td>${r.pg}</td><td>${r.pe}</td><td>${r.pp}</td><td class="u">${(F[r.id] || []).slice(0, 5).map(x => `<i class="u-${x}">${x}</i>`).join('')}</td></tr>`; }).join('')}</tbody></table></div>
      ${Tn.legend(Z).map(z => `<div class="pm-ley"><i style="background:${esc(z.color)}"></i>${esc(z.label)}</div>`).join('')}</div>`;
  };

  /* ================= Fixture por fecha ================= */
  const fixture = (T, st, ri, names) => {
    const nm = n => esc(n.replace(/^Jornada/, 'Fecha')), L = Tn.roundMatches(st, ri).filter(Boolean); let body = '';
    if (st.type === 'groups') st.groups.forEach((g, gi) => { const X = L.filter(M => M.g === gi); if (X.length) body += `<div class="pm-dv">${esc(g.name)}</div>` + X.map(M => row(T, st, M)).join(''); });
    else if (st.type === 'ko' && L.some(M => M.leg === 2)) [[1, 'Partidos de ida'], [2, 'Partidos de vuelta']].forEach(([k, t]) => { body += `<div class="pm-dv">${t}</div>` + L.filter(M => M.leg === k).map(M => row(T, st, M)).join(''); });
    else body = L.map(M => row(T, st, M)).join('') || '<div class="pm-dv">Por definir</div>';
    return `<div class="pm-fx"><h3>${esc(st.type === 'league' ? 'Temporada' : st.name)}</h3><div class="pm-nav"><button data-a="tv-rd" data-d="-1" ${ri <= 0 ? 'disabled' : ''} aria-label="Anterior">‹</button><label class="pm-sel"><span>${nm(names[ri])} ▾</span><select data-c="tv-ri" aria-label="Elegir fecha">${names.map((n, i) => `<option value="${i}" ${i === ri ? 'selected' : ''}>${nm(n)}</option>`).join('')}</select></label><button data-a="tv-rd" data-d="1" ${ri >= names.length - 1 ? 'disabled' : ''} aria-label="Siguiente">›</button></div><div class="pm-fb">${body}</div></div>`;
  };

  /* ================= Cuadro ================= */
  /** Posiciones al estilo Promiedos: los cruces van de a pares pegados. Devuelve { y: [ronda][cruce], h } */
  C.pmLayout = (R, bh) => {
    const step = bh + 4, blk = 2 * step + 8, y = []; let pc = [];
    R.forEach((r, i) => { const n = r.ties.length, np = Math.ceil(n / 2), c = i === 0 ? Array.from({ length: np }, (_, p) => p * blk + (n === 1 ? bh : step + bh) / 2) : Array.from({ length: np }, (_, p) => n === 1 ? pc[0] : (pc[2 * p] + pc[2 * p + 1]) / 2); y.push(r.ties.map((_, k) => n === 1 ? c[0] - bh / 2 : c[k >> 1] - (step + bh) / 2 + (k % 2) * step)); pc = c; });
    return { y, h: Math.max(...y.flat()) + bh };
  };
  /* ida y vuelta de un club en su cruce, con los rótulos arriba de la caja */
  const leg2 = t => (t.la || []).length > 1, legs = (t, isA) => (isA ? t.la : t.lb).map(v => `<i>${v == null ? '-' : v}</i>`).join(''), legHd = t => leg2(t) ? '<div class="w-lh"><span></span><i>Ida</i><i>Vta</i><b>Glob</b></div>' : '';
  const bracket = (T, B) => {
    const R = B.rounds.slice(B.first), lg = R.some(r => r.ties.some(leg2)), lh = lg ? 14 : 0, bh = 40 + lh, W = lg ? 236 : 186, cw = W + 24, P = C.pmLayout(R, bh), H = P.h + 60, side = (t, x, s, p) => x ? `<div class="${t.w === x ? 'w' : ''}">${crest(x, 14)}<span>${esc(cn(x))}</span>${leg2(t) ? legs(t, x === t.a) : ''}<b>${s == null ? '' : s}${p != null ? `<small> (${p})</small>` : ''}</b></div>` : '<div class="na"><span>A confirmar</span></div>';
    const mid = (r, p) => { const Y = P.y[r], n = Y.length; return n === 1 ? Y[0] + bh / 2 : (Y[2 * p] + Y[2 * p + 1] + bh) / 2; };
    let ln = ''; R.forEach((r, i) => { const n = r.ties.length; if (n < 2) return; const np = n / 2, x = i * cw + 12 + W; for (let p = 0; p < np; p += 2) { const a = mid(i, p), b = np > 1 ? mid(i, p + 1) : a, m = mid(i + 1, p >> 1); ln += `M${x} ${a}h12V${b}h-12M${x + 12} ${m}h12`; } });
    return `<div class="pm-cu ${lg ? 'w-lg' : ''}"><h3>Cuadro</h3><div class="pm-cs"><div class="pm-cb" style="width:${R.length * cw}px;height:${H}px">${R.map((r, i) => `<div class="pm-cc" style="left:${i * cw}px;width:${cw}px"><b>${esc(r.name)}</b></div>`).join('')}<svg width="${R.length * cw}" height="${H}" style="top:44px"><path d="${ln}" fill="none" stroke="var(--k20)"/></svg>${R.map((r, i) => r.ties.map((t, k) => `<div class="pm-ct" style="left:${i * cw + 12}px;top:${P.y[i][k] + 44}px;width:${W}px;height:${bh}px" ${t.id ? `data-a="bk-tie" data-tie="${t.id}"` : ''}>${legHd(t)}${side(t, t.a, t.sa, t.pa)}${side(t, t.b, t.sb, t.pb)}</div>`).join('')).join('')}</div></div></div>`;
  };

  /* ================= Página del torneo ================= */
  const tview = T => {
    const p = C.tvParts(T), sec = C.tv.sec || 'fix', st = T.stages[Math.min(C.tv.si, T.stages.length - 1)], ko = st.type === 'ko' || st.type === 'de', H = C.champRows(T.key, true);
    const body = {
      fix: () => `${p.stages}<div class="${ko ? 'pm-col' : 'pm-2'}"><div class="pm-p ${C.tv.zoom ? 'zoomed' : ''}">${p.center}</div><div class="${ko ? 'pm-2 e' : 'pm-col'}"><div class="pm-p">${p.fixtures}</div>${p.right}</div></div>`,
      eq: () => p.stats + p.xi,
      camp: () => `${C.champOrd(T.key)}<div class="pm-p"><div class="pm-tb"><div class="pm-tt">Campeones</div><div class="pm-tw"><table><thead><tr><th>Temp.</th><th class="l">Campeón</th><th class="l">Subcampeón</th><th class="l">Tercero</th></tr></thead><tbody>${H.map(({ x }) => { const c = n => { const k = C.db.clubs.find(z => z.name === n); return `<span>${k ? C.crest(k, 16) : ''}<b>${esc(n || '—')}</b></span>`; }; return `<tr><td class="n">${esc(x.season)}</td><td class="l">${c(x.champ)}</td><td class="l">${c(x.runner)}</td><td class="l">${c(x.third)}</td></tr>`; }).join('') || '<tr><td colspan="4">Todavía no hay campeones.</td></tr>'}</tbody></table></div></div><button class="sm" data-a="tv-hist" style="margin-top:10px">✏️ Historial completo</button></div>`
    };
    return `<div class="pm-title">${tIcon(T, 24)}<h1>${esc(T.name)}</h1><small>${esc(T.season)}</small></div>
    <div class="pm-sec">${[['fix', 'Fixture y tablas'], ['eq', 'Equipos y estadísticas'], ['camp', 'Campeones']].map(x => `<button class="${sec === x[0] ? 'on' : ''}" data-a="pm-sec" data-v="${x[0]}">${x[1]}</button>`).join('')}</div>
    <div class="row pm-tools">${T.sys ? `<button class="sm" data-a="tv-back-sys" data-id="${T.sys}">← Sistema</button>` : T.fr ? '<button class="sm" data-a="go" data-s="gira">← Giras</button>' : '<button class="sm" data-a="go" data-s="tmenu">← Torneos</button>'}<span class="sp"></span><button class="sm" data-a="tv-img">🖼️ Exportar</button><button class="sm" data-a="tv-hl" title="Elegir colores y significado de las posiciones">🎨 Posiciones</button><button class="sm" data-a="tv-xi">🌟 Mejor 11</button><button class="sm" data-a="tv-power">⚡ Team Power</button><button class="sm" data-a="tv-points" title="Suma de todas las temporadas">⏳ Tabla histórica</button>${C.web.favBtn}${C.bansBtn}</div>
    ${p.cal && !p.cal.mine ? '<div class="card row" style="gap:8px;margin-bottom:12px">📅 Hay un calendario activo <button class="sm pri" data-a="cal-next">Ir al evento actual</button></div>' : ''}${(body[sec] || body.fix)()}`;
  };
  A['pm-sec'] = el => { C.tv.sec = el.dataset.v; C.go(C.scr, C.arg); };
  I['tv-ri'] = el => { C.tv.ri = +el.value; C.go(C.scr, C.arg); };
  document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('a[role=button][data-a],.w-k[role=button][data-a]')) { e.preventDefault(); e.target.click(); } });

  C.SKINS.promiedos = { shell, home, table, fixture, bracket, tview };
  /* lo que usan las demás pieles */
  C.web = { day: pm, DAY, NAV, crest, tIcon, reds, leg1, sections, dayData, roundName, tableInfo, leg2, legs, legHd };

})(globalThis.CLS);

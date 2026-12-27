/* Estética “Sofascore web” */
(function (C) {
  'use strict';
  const A = C.A, I = C.I, $ = C.$, esc = C.esc, Tn = C.Tourn, W = C.web, crest = W.crest, ic = W.ic, tn = W.tn;
  const S = { view: 'all', feat: 0, side: 'all', shut: {}, odds: new Map(), vote: {} };
  const TOP = [['menu', 'Resultados'], ['tmenu', 'Torneos'], ['lmenu', 'Ligas'], ['intl', 'Internacional']], SUB = [['amistoso', 'Amistoso'], ['gira', 'Gira'], ['clubs', 'Clubes'], ['config', 'Configuración']];
  const PARENT = { partidas: 'config', tview: 'tmenu', tcreate: 'tmenu', lview: 'lmenu', lcreate: 'lmenu', lmap: 'lmenu', club: 'clubs', 'intl-season': 'intl', 'intl-t': 'intl', 'intl-q': 'intl', 'intl-rank': 'intl' };
  const LOGO = '<svg viewBox="0 0 28 28" width="26" height="26" aria-hidden="true"><path d="M3 3h22v5H8v4h17v13H3v-5h17v-4H3z" fill="currentColor"/></svg>';

  /* ================= Marco ================= */
  const strip = () => { const L = W.next(14); return `<div class="sc-strip"><div class="sc-w"><span class="sc-tr">${ic('fire', 14)}Próximos</span><div class="sc-sc">${L.map(x => `<a class="sc-cp w-k" ${W.at(x.T, x.M)} title="${esc(x.T.name)}">${W.tIcon(x.T, 16)}<span>${esc(W.roundName(x.st, x.ri))}</span>${crest(x.M.h, 20)}<i>-</i>${crest(x.M.a, 20)}</a>`).join('') || '<span class="sc-no">No hay partidos pendientes</span>'}</div></div></div>`; };
  const shell = (name, html) => {
    const full = W.isFull(name), cur = PARENT[name] || name; W.day.menu = false;
    return `${full ? '' : strip()}<header class="sc-hd"><div class="sc-w"><a class="sc-logo" data-a="go" data-s="menu" role="button" tabindex="0" aria-label="Inicio">${LOGO}<b>Simulador CLS</b></a>
      <nav class="sc-nav" aria-label="Principal">${TOP.map(n => W.go(n[0], ic(W.NAVI[n[0]], 18) + n[1], '', n[0] === cur)).join('')}</nav>
      <div class="sc-r">${full ? '' : `<div class="sc-q">${ic('search', 18)}<input id="wq-i" data-i="web-q" placeholder="Buscar" autocomplete="off" aria-label="Buscar torneos, ligas y clubes"><kbd>Ctrl K</kbd><div id="wq" class="sc-qr"></div></div>`}${C.coinsHTML()}<button class="sc-ib" data-a="web-mode" aria-label="Cambiar entre claro y oscuro" title="Claro u oscuro">${ic('moon')}${ic('sun')}</button>${W.muteBtn('sc-ib')}</div></div>
      ${full ? '' : `<div class="sc-w sc-sub"><nav aria-label="Modos">${SUB.slice(0, 3).map(n => W.go(n[0], ic(W.NAVI[n[0]], 18) + n[1], '', n[0] === cur)).join('')}</nav><span class="sp"></span>${W.go('config', ic('gear', 18) + 'Configuración', '', cur === 'config')}</div>`}</header>
    <main class="sc-w sc-main ${full ? 'full' : ''}">${html}</main>${W.foot()}${full ? '' : W.bottom(cur, [['menu', 'Partidos'], ['tmenu', 'Torneos'], ['lmenu', 'Ligas'], ['clubs', 'Clubes'], ['config', 'Ajustes']])}`;
  };
  /* buscador: torneos, ligas y clubes */
  const plain = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  I['web-q'] = el => {
    const q = plain(el.value.trim()), box = $('#wq'); if (!box) return; if (q.length < 2) { box.innerHTML = ''; return; }
    const hit = (L, f) => L.filter(x => f(x).some(s => plain(s).includes(q))).sort((a, b) => plain(f(b)[0]).startsWith(q) - plain(f(a)[0]).startsWith(q));
    const T = hit(C.db.tourns.slice().reverse(), t => [t.name]).slice(0, 5).map(t => `<a data-a="pm-t" data-id="${t.id}" role="button" tabindex="0">${W.tIcon(t, 22)}<span><b>${esc(t.name)}</b><small>Torneo · ${esc(t.season)}</small></span></a>`),
      L = hit(C.db.systems, s => [s.name]).slice(0, 3).map(s => `<a data-a="ls-open" data-id="${s.id}" role="button" tabindex="0"><span style="font-size:18px">🛡️</span><span><b>${esc(s.name)}</b><small>Campeonato libre</small></span></a>`),
      K = hit(C.visibles(), c => [c.name, c.nick, c.abbr]).slice(0, 7).map(c => `<a data-a="cl-edit" data-id="${c.id}" role="button" tabindex="0">${C.crest(c, 22)}<span><b>${esc(c.name)}</b><small>Club · media ${C.clubMedia(c)}</small></span></a>`);
    box.innerHTML = T.concat(L, K).join('') || '<p>Sin resultados</p>';
  };
  document.addEventListener('keydown', e => {
    const i = $('#wq-i'); if (!i) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); i.focus(); i.select(); }
    else if (e.key === 'Escape' && i.closest('.sc-q').contains(document.activeElement)) { i.value = ''; $('#wq').innerHTML = ''; document.activeElement.blur(); }
    else if (e.key === 'Enter' && document.activeElement === i) { const a = $('#wq a'); if (a) a.click(); }
  });

  /* ================= Piezas ================= */
  const row = (T, st, M, time) => {
    const i = W.info(T, st, M), r = i.r, sub = W.sub(i), t = s => { const id = s === 'h' ? M.h : M.a; return `<span class="sc-tm ${i.w && i.w !== s ? 'off' : ''}">${crest(id, 16)}<span>${esc(tn(id))}</span>${r ? W.reds(r, s) : ''}<b>${r ? (s === 'h' ? r.hg : r.ag) : ''}</b></span>`; };
    return `<div class="sc-m w-k ${i.can ? 'can' : ''}" ${W.at(T, M)}><span class="sc-t"><i>${i.lg || time || ''}</i><i>${i.txt}</i></span><span class="sc-tt">${t('h')}${t('a')}${sub ? `<small>${sub}</small>` : ''}</span>${W.star(W.mKey(T, M), 'sc-st', 'el partido')}</div>`;
  };
  const lgHead = (T, sub, n) => `<span class="sc-li">${W.tIcon(T, 28)}</span><span class="sc-ln"><b>${esc(T.name)}</b><small>${esc(sub)}</small></span>${n != null ? `<span class="sc-ct">${n}</span>` : ''}`;

  /* ================= Portada ================= */
  /** Partidos que pueden ir en la tarjeta destacada: los que faltan jugar o, si no hay, los últimos jugados */
  const featured = cards => { const N = W.next(5); if (N.length) return N; return cards.flatMap(c => c.L.filter(M => M.r).slice(0, 1).map(M => ({ T: c.T, st: c.st, M, ri: c.ri }))).slice(0, 5); };
  const feat = F => {
    if (!F.length) return ''; S.feat = ((S.feat % F.length) + F.length) % F.length; const { T, st, M, ri } = F[S.feat], i = W.info(T, st, M), r = i.r, k = T.id + M.id, side = id => `<div>${crest(id, 52)}<b>${esc(tn(id))}</b></div>`;
    return `<section class="sc-c sc-f"><a class="sc-fh w-k" data-a="pm-t" data-id="${T.id}" role="button" tabindex="0">${W.tIcon(T, 26)}<span>${esc(T.name)}</span></a><div class="sc-fm">${side(M.h)}<div><strong>${r ? `${r.hg} - ${r.ag}` : 'VS'}</strong><small>${esc(W.roundName(st, ri))}${i.lg ? ' · ' + i.lg : ''}</small><small>${W.sub(i)}</small></div>${side(M.a)}</div>
      ${r ? '' : `<div class="sc-v" id="sc-v">${vote(k, M)}</div>`}<button class="${r ? '' : 'pri'} sc-go" ${`data-a="pm-m" data-t="${T.id}" data-mid="${M.id}"`}>${r ? 'Ver resumen' : ic('play', 16) + 'Simular partido'}</button></section>
      ${F.length > 1 ? `<div class="sc-pg"><button data-a="sc-feat" data-d="-1">${ic('left', 14)}Anterior</button><span>${F.map((_, j) => `<i class="${j === S.feat ? 'on' : ''}"></i>`).join('')}</span><button data-a="sc-feat" data-d="1">Siguiente${ic('right', 14)}</button></div>` : ''}`;
  };
  A['sc-feat'] = el => { S.feat += +el.dataset.d; C.go('menu'); };
  /* ¿Quién ganará?: al votar se simula el partido muchas veces, sin guardar nada, y se muestra cuánto gana cada uno */
  const vote = (k, M) => {
    const o = S.odds.get(k), v = S.vote[k], opt = (x, lab, n) => `<button class="${v === x ? 'on' : ''}" data-a="sc-vote" data-k="${k}" data-v="${x}" aria-label="${esc(n)}" ${v ? 'disabled' : ''}>${o ? `<i style="--p:${o[x] / 100}"></i>` : ''}${lab}${o ? `<b>${o[x]}%</b>` : ''}</button>`;
    return `<b>¿Quién ganará?</b><small>${o ? 'Probabilidades según el simulador' : v ? 'Simulando el partido…' : 'Elige y mira qué dice el simulador'}</small><div>${opt('h', crest(M.h, 24), tn(M.h))}${opt('d', 'X', 'Empate')}${opt('a', crest(M.a, 24), tn(M.a))}</div>`;
  };
  A['sc-vote'] = el => {
    const k = el.dataset.k, b = $('#sc-v .pri, .sc-go'), T = C.db.tourns.find(t => t.id === b.dataset.t), f = T && Tn.find(T, b.dataset.mid); if (!f || S.vote[k]) return; const { st, M } = f; S.vote[k] = el.dataset.v;
    if (C.clubIssues(C.club(M.h)).concat(C.clubIssues(C.club(M.a))).length) { delete S.vote[k]; C.toast('A uno de los clubes le falta completar el plantel'); return; }
    const draw = () => { const v = $('#sc-v'), g = $('.sc-go'); if (v && g && g.dataset.t + g.dataset.mid === k) v.innerHTML = vote(k, M); }, n = { h: 0, d: 0, a: 0 }, N = 150; let done = 0; draw();
    const step = () => {
      try { for (let j = 0; j < 15; j++, done++) { const q = C.quickSim(Tn.prepare(T, st, M)); n[q.hg > q.ag ? 'h' : q.hg < q.ag ? 'a' : 'd']++; } } catch (e) { delete S.vote[k]; C.oops(e); draw(); return; }
      if (done < N) { setTimeout(step, 0); return; } const h = Math.round(n.h / N * 100), a = Math.round(n.a / N * 100); S.odds.set(k, { h, a, d: 100 - h - a }); draw();
    }; setTimeout(step, 30);
  };
  const home = () => {
    const D = W.dayData(), off = W.day.off, isF = (T, M) => W.isFav(W.tKey(T)) || W.isFav(W.mKey(T, M));
    const show = S.view === 'fav' ? D.show.map(c => Object.assign({}, c, { L: c.L.filter(M => isF(c.T, M)) })).filter(c => c.L.length) : D.show, F = featured(D.cards), main = F.length ? F[((S.feat % F.length) + F.length) % F.length].T : D.all[D.all.length - 1];
    const list = show.map(c => `<details class="sc-lg" data-pmc="${c.T.id}" ${W.day.shut[c.T.id] ? '' : 'open'}><summary>${lgHead(c.T, `${c.T.season} · ${W.roundName(c.st, c.ri)}`, c.L.length)}<span class="sc-cv">${ic('down', 18)}</span></summary>${c.L.slice(0, 40).map(M => row(c.T, c.st, M)).join('')}</details>`).join('');
    const comps = W.sections().map(g => `<div class="sc-gr"><h3>${esc(g.n)}</h3>${g.items.map(x => `<div class="sc-ci"><a ${x.at} role="button" tabindex="0">${x.T ? W.tIcon(x.T, 22) : `<span style="font-size:18px">${g.icon}</span>`}<span>${esc(x.n)}</span></a>${x.T ? W.star(W.tKey(x.T), 'sc-st', 'el torneo') : ''}</div>`).join('')}</div>`).join('');
    return `<p class="sc-seo">Fútbol simulado: marcadores, calendario y tablas de tus torneos</p><div class="sc-home"><div class="sc-c sc-l"><div class="sc-lt"><div class="sc-tabs" role="tablist">${[['all', 'Todos'], ['fav', 'Favoritos'], ['comp', 'Competencias']].map(t => `<button role="tab" aria-selected="${S.view === t[0]}" class="${S.view === t[0] ? 'on' : ''}" data-a="sc-view" data-v="${t[0]}">${t[1]}</button>`).join('')}</div><div class="sc-dt"><button data-a="pm-off" data-d="-1" aria-label="Fecha anterior">${ic('left', 16)}</button><span title="${W.DAY(off)}">${W.dayShort(off)}</span><button data-a="pm-off" data-d="1" aria-label="Fecha siguiente">${ic('right', 16)}</button></div></div>
      ${S.view === 'comp' ? comps || W.empty(false) : `<div class="sc-ch"><button class="live ${W.day.tab === 'pend' ? 'on' : ''}" ${W.filter('pend')}>Por jugar (${D.pend})</button><button class="${W.day.tab === 'fin' ? 'on' : ''}" ${W.filter('fin')}>Terminado</button></div>${list || (S.view === 'fav' ? '<div class="w-emp"><h2>Sin favoritos por acá</h2><p>Toca la estrella de un partido o de un torneo para seguirlo desde esta pestaña.</p></div>' : W.empty(D.all.length))}`}</div>
      <div class="sc-mid">${feat(F)}${mini([main].concat(D.cards.map(c => c.T), D.all.slice().reverse()).filter(Boolean))}</div>
      <div class="sc-rt"><section class="sc-pr"><b>Arma tu torneo</b><p>Ligas, copas, grupos y hasta temporadas enteras con ascensos.</p><button data-a="go" data-s="tcreate">Crear torneo</button></section>${main ? W.leaders(main, ['goles', 'asist'], 5) : ''}</div></div>`;
  };
  A['sc-view'] = el => { S.view = el.dataset.v; C.go('menu'); };
  /** Primeros puestos del torneo destacado */
  const mini = L => { const X = W.standings(L); if (!X) return ''; const { T, st } = X, R = Tn.table(st).slice(0, 8); return `<section class="sc-c"><a class="sc-mh w-k" data-a="pm-t" data-id="${T.id}" role="button" tabindex="0"><h2>Posiciones</h2><small>${esc(T.name)}</small></a>${tbl(T, st, R, {}, Tn.table(st).length, true)}</section>`; };

  /* ================= Tabla ================= */
  const rate = v => v >= 8 ? '#00adc4' : v >= 7 ? '#00c424' : v >= 6.5 ? '#d9af00' : v >= 6 ? '#ed7e07' : '#dc0c00';
  const tbl = (T, st, rows, o, n, small) => {
    const { Z, F, title, ix } = W.tableInfo(T, st, rows, Object.assign({}, o)), zz = n && n !== rows.length ? Tn.zones(T, st, { key: o.key, n, champ: ix <= 0 }) : Z, RT = small ? {} : Tn.teamRatings(T, o.key === 'an' ? T.stages.filter(s => s.tag === 'ap' || s.tag === 'cl') : [st]), hasR = rows.some(r => RT[r.id]), blocks = [];
    rows.forEach((r, i) => { const z = Tn.zoneAt(zz, i, r.id) || null, b = blocks[blocks.length - 1]; if (b && b.z === z) b.L.push([r, i]); else blocks.push({ z, L: [[r, i]] }); });
    const cols = (small ? 9 : 10) + (hasR ? 1 : 0), dif = v => (v > 0 ? '+' : '') + v;
    return `<div class="w-tb sc-tb ${small ? 'sm' : ''}">${st.type === 'groups' && !small ? `<h4>${esc(title)}</h4>` : ''}<table><thead><tr><th colspan="2" class="l">${st.type === 'groups' || small ? 'Equipo' : esc(title)}</th>${hasR ? '<th class="c-rt" title="Puntuación media del equipo">Punt.</th>' : ''}<th>PJ</th><th class="c-g">G</th><th class="c-g">E</th><th class="c-g">P</th><th>Dif</th><th class="c-gl">Gls</th>${small ? '' : '<th class="c-u">Últimos 5</th>'}<th>Pts</th></tr></thead>
      ${blocks.map(b => `<tbody class="${b.z ? 'z' : ''}" ${b.z ? `style="--z:${esc(b.z.color)}"` : ''}>${b.z ? `<tr class="zh"><td colspan="${cols}">${esc(b.z.label)}</td></tr>` : ''}${b.L.map(([r, i]) => { const u = (F[r.id] || []).slice(0, 5).reverse(); return `<tr><td class="n">${i + 1}</td><td class="l"><span class="w-tc">${crest(r.id, 18)}<span>${esc(tn(r.id))}</span></span></td>${hasR ? `<td class="c-rt">${RT[r.id] ? `<i class="sc-rt-b" style="background:${rate(RT[r.id])}">${RT[r.id].toFixed(2)}</i>` : ''}</td>` : ''}<td>${r.pj}</td><td class="c-g">${r.pg}</td><td class="c-g">${r.pe}</td><td class="c-g">${r.pp}</td><td>${dif(r.dif)}</td><td class="c-gl">${r.gf}:${r.gc}</td>${small ? '' : `<td class="c-u"><span class="sc-u">${u.map(x => `<i class="u${x}">${x}</i>`).join('')}</span></td>`}<td class="p">${r.pts}</td></tr>`; }).join('')}</tbody>`).join('')}</table></div>`;
  };
  /** Tabla contando solo los partidos de local (h) o de visitante (a) */
  const bySide = (st, rows, s) => { const X = {}; rows.forEach(r => { X[r.id] = { id: r.id, pj: 0, pg: 0, pe: 0, pp: 0, gf: 0, gc: 0, dif: 0, pts: 0 }; }); Object.values(st.M).forEach(M => { const x = M.r && X[s === 'h' ? M.h : M.a]; if (!x || !X[M.h] || !X[M.a]) return; const f = s === 'h' ? M.r.hg : M.r.ag, c = s === 'h' ? M.r.ag : M.r.hg; x.pj++; x.gf += f; x.gc += c; x.dif += f - c; if (f > c) { x.pg++; x.pts += 3; } else if (f === c) { x.pe++; x.pts++; } else x.pp++; }); return Object.values(X).sort((a, b) => b.pts - a.pts || b.dif - a.dif || b.gf - a.gf); };
  const table = (T, st, rows, o) => S.side !== 'all' && !/^(an|x)$/.test(o.key) && C.scr === 'tview' ? tbl(T, st, bySide(st, rows, S.side), o) : tbl(T, st, rows, o);
  A['sc-side'] = el => { S.side = el.dataset.v; C.go(C.scr, C.arg); };

  /* ================= Fixture ================= */
  const fixture = (T, st, ri, names) => `<div class="sc-fx"><h2>Partidos</h2><div class="sc-rd">${W.roundBtn(-1, ri <= 0, 'sc-sq')}${W.roundSel(names, ri, W.nm)}${W.roundBtn(1, ri >= names.length - 1, 'sc-sq')}</div>${W.blocks(st, ri).map(b => `${b[0] ? `<h4>${esc(b[0])}</h4>` : ''}${b[1].map(M => row(T, st, M, 'F' + (ri + 1))).join('')}`).join('')}</div>`;

  /* ================= Cuadro ================= */
  const bracket = (T, B) => W.tree(T, B, { w: 208, h: 56, gx: 36, gy: 12, top: 44, cls: 'sc-cu', box: t => W.side(t, true) + W.side(t, false) });

  /* ================= Torneo ================= */
  const tview = T => {
    const p = C.tvParts(T), sec = C.tv.sec || 'fix', ko = W.isKo(T), st = W.stage(T), M = T.stages.flatMap(s => Object.values(s.M)), done = M.filter(m => m.r).length, can = /^(league|swiss|groups)$/.test(st.type), names = st.type === 'de' ? Tn.deRounds(st) : st.rounds;
    const main = { fix: () => `${can ? `<div class="sc-seg">${[['all', 'Todos'], ['h', 'Local'], ['a', 'Visitante']].map(x => `<button class="${S.side === x[0] ? 'on' : ''}" data-a="sc-side" data-v="${x[0]}" aria-pressed="${S.side === x[0]}">${x[1]}</button>`).join('')}</div>` : ''}${p.stages}<div class="w-ov ${C.tv.zoom ? 'zoomed' : ''}">${p.center}</div>`, eq: () => p.stats + p.xi, camp: () => W.champs(T), tool: () => `<div class="card"><h3>Herramientas</h3>${W.tools(T)}</div>` };
    return `<p class="sc-seo"><a ${W.back(T)} role="button" tabindex="0">${T.sys ? 'Sistema' : 'Torneos'}</a> ▸ ${esc(T.name)} ${esc(T.season)}: clasificación, partidos y estadísticas</p>${W.cal(p)}
    <section class="sc-c sc-th"><div class="sc-ti">${W.tIcon(T, 96)}</div><div class="sc-tn"><h1>${esc(T.name)} ${esc(T.season)}</h1><div><span>${T.teams.length} clubes</span>${W.seasons(T)}</div></div><button class="pri sc-fv ${W.isFav(W.tKey(T)) ? 'on' : ''}" data-a="web-fav" data-k="${esc(W.tKey(T))}" aria-pressed="${W.isFav(W.tKey(T))}">${ic('star', 18)}Favorito</button>
      <div class="sc-bar" role="progressbar" aria-valuenow="${done}" aria-valuemax="${M.length}" aria-label="Partidos jugados"><i style="transform:scaleX(${M.length ? done / M.length : 0})"></i></div><div class="sc-bl"><span>${W.nm((names[0] || {}).name || '')}</span><span>${done} de ${M.length} partidos</span><span>${W.nm((names[names.length - 1] || {}).name || '')}</span></div></section>
    <div class="sc-tv ${ko ? 'ko' : ''}"><div class="sc-a"><div class="sc-nx">${p.right}<div class="w-tools" style="margin-top:12px">${C.bansBtn}</div></div><div class="sc-c">${p.fixtures}</div></div><div class="sc-c sc-b">${W.tabs([['fix', ko ? 'Eliminatorias' : 'Clasificaciones'], ['eq', 'Estadísticas'], ['camp', 'Campeones'], ['tool', 'Herramientas']], sec, 'sc-tabs wide')}<div class="sc-bb">${(main[sec] || main.fix)()}</div></div>${sec === 'eq' ? '' : `<div class="sc-d">${W.leaders(T, ['goles', 'asist', 'vallas'], 5)}</div>`}</div>`;
  };
  C.SKINS.sofaweb = { shell, home, table, fixture, bracket, tview };
})(globalThis.CLS);

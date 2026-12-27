/* Estética “Cancha Llena web” */
(function (C) {
  'use strict';
  const esc = C.esc, Tn = C.Tourn, W = C.web, crest = W.crest, ic = W.ic, tn = W.tn, NAME = { V: 'G', E: 'E', D: 'P' };

  /* ================= Marco ================= */
  const it = (html, at, cls, on) => `<li><a class="${cls || ''} ${on ? 'on' : ''}" ${at} role="button" tabindex="0" ${on ? 'aria-current="page"' : ''}>${html}</a></li>`;
  const aside = name => {
    const G = W.sections(), tid = C.arg && C.arg.T && C.arg.T.id, li = x => it(`${x.T ? W.tIcon(x.T, 20) : ic('right', 14)}<span>${esc(x.n)}</span>`, x.at, '', x.T && x.T.id === tid), F = W.favTourns();
    return `<h3>Destacados</h3><ul>${W.NAV.filter(n => n[0] !== 'intl').concat(W.NAV.filter(n => n[0] === 'intl')).map(n => it(`${ic(W.NAVI[n[0]], 20)}<span>${n[0] === 'intl' ? 'Internacional' : n[1]}</span>`, `data-a="go" data-s="${n[0]}"`, n[0] === 'intl' ? 'red' : '', n[0] === name)).join('')}</ul>
      ${F.length ? `<h3>Favoritos</h3><ul>${F.map(T => li({ T, n: T.name, at: `data-a="pm-t" data-id="${T.id}"` })).join('')}</ul>` : ''}${G.filter(g => g.k[0] !== 'c').map(g => `<h3>${esc(g.n)}</h3><ul>${g.items.map(li).join('')}</ul>`).join('')}
      ${G.some(g => g.k[0] === 'c') ? `<h3>Clubes</h3>${G.filter(g => g.k[0] === 'c').map(g => `<details data-pmk="${esc(g.k)}" ${W.day.open[g.k] ? 'open' : ''}><summary><span class="cl-fl">${g.icon}</span><span>${esc(g.n)}</span>${ic('down', 14)}</summary><ul>${g.items.map(li).join('')}</ul></details>`).join('')}` : ''}`;
  };
  const shell = (name, html) => {
    const full = W.isFull(name); W.day.menu = false;
    return `<header class="cl-hd"><div>${full ? '' : `<button class="cl-mn" data-a="pm-menu" aria-label="Abrir menú" aria-expanded="false">${ic('menu', 22)}</button>`}<a class="cl-logo" data-a="go" data-s="menu" role="button" tabindex="0" aria-label="Inicio">simulador<b>cls</b></a><span class="sp"></span>${C.coinsHTML()}${W.muteBtn('cl-ib')}${W.go('amistoso', 'Jugar amistoso', 'cl-am')}</div></header>
    <div class="cl-bd ${full ? 'full' : ''}">${full ? '' : `<aside class="cl-as" data-aside aria-label="Torneos">${aside(name)}</aside>`}<main class="cl-main">${html}</main></div>${W.foot()}${full ? '' : W.bottom(name, [['menu', 'Partidos'], ['tmenu', 'Torneos'], ['lmenu', 'Ligas'], ['clubs', 'Clubes'], ['config', 'Ajustes']])}`;
  };

  /* ================= Portada ================= */
  const row = (T, st, M) => {
    const i = W.info(T, st, M), r = i.r, sub = W.sub(i), t = s => { const id = s === 'h' ? M.h : M.a; return `<span class="${i.w && i.w !== s ? 'off' : ''}">${crest(id, 18)}<b>${esc(tn(id))}</b>${r ? W.reds(r, s) : ''}</span>`; };
    return `<div class="cl-m w-k" ${W.at(T, M)}><span class="cl-t"><b class="${i.can ? 'can' : ''}">${i.txt}</b>${i.lg ? `<small>${i.lg}</small>` : ''}</span><span class="cl-tt">${t('h')}${t('a')}${sub ? `<small>${sub}</small>` : ''}</span>${r ? `<span class="cl-rs"><b class="${i.w === 'a' ? 'off' : ''}">${r.hg}</b><b class="${i.w === 'h' ? 'off' : ''}">${r.ag}</b></span>` : `<span class="cl-pl" title="${i.can ? 'Simular' : 'Todavía no se puede jugar'}">${ic(i.can ? 'play' : 'cal', 14)}</span>`}</div>`;
  };
  const home = () => {
    const D = W.dayData(), day = W.day, off = day.off, T = (D.cards[0] || {}).T || D.all[D.all.length - 1], X = W.standings(D.cards.map(c => c.T).concat(D.all.slice().reverse()));
    const title = off === 0 ? 'Partidos de fútbol de hoy' : off === -1 ? 'Partidos de fútbol de ayer' : off === 1 ? 'Partidos de fútbol de mañana' : off < 0 ? `Partidos de hace ${-off} fechas` : `Partidos dentro de ${off} fechas`;
    return `<div class="cl-hm"><div class="cl-ce"><div class="cl-h"><h1>${title}</h1><div><button class="cl-sq" data-a="pm-off" data-d="-1" aria-label="Fecha anterior">${ic('left', 14)}</button>${off ? `<button class="cl-sq" data-a="pm-off" data-d="${-off}" aria-label="Volver a hoy" title="Volver a hoy">${ic('cal', 16)}</button>` : ''}<button class="cl-sq" data-a="pm-off" data-d="1" aria-label="Fecha siguiente">${ic('right', 14)}</button></div></div>
      <div class="cl-ch"><div>${[['all', 'Todos'], ['fin', 'Finalizados'], ['pend', 'Próximos']].map(t => `<button class="${day.tab === t[0] ? 'on' : ''}" ${W.filter(t[0])}>${t[1]}</button>`).join('')}</div>${W.go('tmenu', ic('bars', 18), 'cl-sq b')}${W.go('amistoso', ic('ball', 18), 'cl-sq b')}</div>
      <div class="cl-pro"><span><b>${D.pend ? `Quedan ${D.pend} partido${D.pend > 1 ? 's' : ''} por jugar` : 'No te pierdas ni un partido'}</b><small>${D.pend ? 'Toca uno para simularlo' : 'Arma un torneo y sigue a tu equipo'}</small></span><button data-a="go" data-s="tcreate">Crear torneo</button></div>
      ${D.show.map(c => `<section class="cl-lg"><header><a data-a="pm-t" data-id="${c.T.id}" role="button" tabindex="0">${W.tIcon(c.T, 18)}<h2>${esc(c.T.name)}</h2>${ic('right', 12)}</a><span>${esc(W.roundName(c.st, c.ri))}</span></header>${c.L.slice(0, 40).map(M => row(c.T, c.st, M)).join('')}<a class="cl-ir" data-a="pm-t" data-id="${c.T.id}" role="button" tabindex="0">Ir a ${esc(c.T.name)}</a></section>`).join('') || W.empty(D.all.length)}</div>
    <div class="cl-rl">${X ? `<section><h2 class="w-h2">${esc(X.T.name)}</h2>${table(X.T, X.st, Tn.table(X.st).slice(0, 6), { mini: true })}<a class="cl-ir" data-a="pm-t" data-id="${X.T.id}" role="button" tabindex="0">Ver la tabla completa</a></section>` : ''}${T ? W.leaders(T, ['goles'], 6) : ''}</div></div>`;
  };

  /* ================= Tabla ================= */
  const dark = h => { const m = /^#([0-9a-f]{6})$/i.exec(h || ''), n = m && parseInt(m[1], 16); return !m || (n >> 16) * 0.3 + (n >> 8 & 255) * 0.59 + (n & 255) * 0.11 < 140; };
  const table = (T, st, rows, o) => {
    const { title, Z, F } = W.tableInfo(T, st, rows, o), zz = o.mini ? Tn.zones(T, st, { n: st.teams.length }) : Z;
    return `<div class="w-tb cl-tb ${o.mini ? 'sm' : ''}">${o.mini ? '' : `<h2>${st.type === 'league' && !o.key ? 'Tabla de posiciones' : esc(title)}</h2>`}<table><thead><tr><th>#</th><th class="l">Equipo</th><th>Pts</th><th>PJ</th><th class="c-g">PG</th><th class="c-g">PE</th><th class="c-g">PP</th><th>DG</th><th class="c-gl">GF</th><th class="c-gl">GC</th>${o.mini ? '' : '<th class="c-u">Últimos 6</th>'}</tr></thead><tbody>${rows.map((r, i) => { const z = Tn.zoneAt(zz, i, r.id); return `<tr><td class="n"><i ${z ? `class="z" style="background:${esc(z.color)};color:${dark(z.color) ? '#fff' : '#0c0c0c'}"` : ''}>${i + 1}</i></td><td class="l"><span class="w-tc">${crest(r.id, 18)}<b>${esc(tn(r.id))}</b></span></td><td class="p">${r.pts}</td><td>${r.pj}</td><td class="c-g">${r.pg}</td><td class="c-g">${r.pe}</td><td class="c-g">${r.pp}</td><td>${r.dif > 0 ? '+' : ''}${r.dif}</td><td class="c-gl">${r.gf}</td><td class="c-gl">${r.gc}</td>${o.mini ? '' : `<td class="c-u"><span class="cl-u">${(F[r.id] || []).slice(0, 6).reverse().map(x => `<i class="u${x}">${NAME[x]}</i>`).join('')}</span></td>`}</tr>`; }).join('')}</tbody></table>${o.mini ? '' : `<div class="cl-ley">${Z.map(z => `<span><i style="background:${esc(z.color)}"></i>${esc(z.label)}</span>`).join('')}</div>`}</div>`;
  };

  /* ================= Fixture ================= */
  const fx = (T, st, M) => { const i = W.info(T, st, M), r = i.r, sub = W.sub(i); return `<div class="cl-f w-k" ${W.at(T, M)} title="${esc(tn(M.h))} - ${esc(tn(M.a))}"><span class="cl-t"><b class="${i.can ? 'can' : ''}">${i.txt}</b></span><span class="cl-fv"><b class="${i.w === 'a' ? 'off' : ''}">${esc(W.ab(M.h))}${crest(M.h, 18)}</b><strong>${r ? `${r.hg} - ${r.ag}` : `<span class="cl-pl">${ic(i.can ? 'play' : 'cal', 13)}</span>`}</strong><b class="${i.w === 'h' ? 'off' : ''}">${crest(M.a, 18)}${esc(W.ab(M.a))}</b>${sub ? `<small>${sub}</small>` : ''}</span></div>`; };
  const fixture = (T, st, ri, names) => `<div class="cl-fx"><h2>Fixture</h2><div class="cl-rd">${W.roundBtn(-1, ri <= 0, 'cl-sq')}${W.roundSel(names, ri, W.nm)}${W.roundBtn(1, ri >= names.length - 1, 'cl-sq')}</div>${W.blocks(st, ri).map(b => `${b[0] ? `<h4>${esc(b[0])}</h4>` : ''}<div class="cl-fl2">${b[1].map(M => fx(T, st, M)).join('')}</div>`).join('')}</div>`;

  /* ================= Cuadro ================= */
  const bracket = (T, B) => `<div class="cl-tb"><h2>Llaves</h2>${W.tree(T, B, { ...(B.rounds.length - B.first > 3 ? { w: 170, gx: 18 } : { w: 204, gx: 26 }), h: 80, gy: 16, top: 34, cls: 'cl-cu', em: 1, box: t => `<em class="w-lh"><span>${t.w ? 'Finalizado' : t.sa != null ? 'Falta la vuelta' : t.a && t.b ? 'A jugar' : 'Por definir'}</span>${W.leg2(t) ? '<i>Ida</i><i>Vta</i><b>Glob</b>' : ''}</em>${W.side(t, true, 16)}${W.side(t, false, 16)}` })}</div>`;

  /* ================= Torneo ================= */
  const tview = T => {
    const p = C.tvParts(T), sec = C.tv.sec || 'fix', ko = W.isKo(T);
    const body = { fix: () => `${p.stages}<div class="w-ov ${C.tv.zoom ? 'zoomed' : ''}">${p.center}</div>`, cal: () => p.stages + p.fixtures, eq: () => p.stats + p.xi, camp: () => W.champs(T) };
    return `<nav class="cl-bc" aria-label="Ruta"><a data-a="go" data-s="menu" role="button" tabindex="0">simulador</a> / <a ${W.back(T)} role="button" tabindex="0">${T.sys ? 'Sistema' : 'Torneos'}</a></nav><div class="cl-ti">${W.tIcon(T, 34)}<h1>${esc(T.name)} ${esc(T.season)}</h1>${W.star(W.tKey(T), 'cl-st', 'el torneo')}</div>
    <div class="cl-tv ${ko ? 'ko' : ''}"><div class="cl-ce"><div class="cl-sg">${W.tabs([['fix', ko ? 'Llaves' : 'Tablas'], ['cal', 'Fixture'], ['eq', 'Goleadores'], ['camp', 'Campeones']], sec, 'cl-tabs')}<span class="sp"></span>${W.seasons(T)}</div>${W.cal(p)}${(body[sec] || body.fix)()}${sec === 'fix' ? p.fixtures : ''}${W.tools(T)}</div><div class="cl-rl">${p.right}${sec === 'eq' ? '' : W.leaders(T, ['goles', 'asist'], 6)}</div></div>`;
  };
  C.SKINS.cllweb = { shell, home, table, fixture, bracket, tview };
})(globalThis.CLS);

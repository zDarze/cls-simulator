/* Estética “ElNine web” */
(function (C) {
  'use strict';
  const esc = C.esc, Tn = C.Tourn, W = C.web, crest = W.crest, ic = W.ic, tn = W.tn;

  /* ================= Marco ================= */
  const group = (k, title, icon, body, def) => { const o = W.day.open[k], open = o == null ? def : o; return `<details class="en-g" data-pmk="${esc(k)}" ${open ? 'open' : ''}><summary><span class="en-gi">${icon}</span><span>${esc(title)}</span>${ic('down', 16)}</summary><ul>${body}</ul></details>`; };
  const item = x => `<li><a ${x.at} role="button" tabindex="0">${x.T ? W.tIcon(x.T, 16) : ''}<span>${esc(x.n)}</span></a></li>`;
  const aside = name => {
    const G = W.sections(), F = W.favTourns(), n = C.db.tourns.filter(t => !t.done).length;
    return `${W.go('menu', ic('ball', 18) + 'Hoy', 'en-hoy', name === 'menu')}<div class="en-ct"><b>Competencias</b><i></i><span title="Torneos en curso">${n}</span></div>
      ${group('fav', 'Destacadas', ic('star', 18), F.map(T => item({ T, n: T.name + ' ' + T.season, at: `data-a="pm-t" data-id="${T.id}"` })).join('') || '<li class="en-no">Sin destacadas aún</li>', true)}
      ${G.map(g => group(g.k, g.n, g.k === 't' ? ic('cup', 18) : g.k === 'i' ? ic('globe', 18) : g.k[0] === 's' ? ic('shield', 18) : g.icon, g.items.map(item).join(''), g.k === 't')).join('')}
      ${group('modos', 'Jugar', ic('play', 18), W.NAV.filter(x => x[0] !== 'menu').map(x => `<li>${W.go(x[0], ic(W.NAVI[x[0]], 16) + `<span>${x[1]}</span>`, '', x[0] === name)}</li>`).join(''), true)}
      <div class="en-lg"><a data-a="upd-log" role="button" tabindex="0">Novedades</a><a data-a="dev" role="button" tabindex="0">Menú DEV</a><span>Hecho por Ludwig Qüide</span></div>`;
  };
  const shell = (name, html) => {
    const full = W.isFull(name); W.day.menu = false;
    return `<header class="en-hd"><div><a class="en-logo" data-a="go" data-s="menu" role="button" tabindex="0" aria-label="Inicio">SIMULADOR<b>CLS</b>${ic('ball', 13)}</a><span class="sp"></span>${W.go('amistoso', ic('play', 15) + 'Amistoso', 'en-hb')}${W.go('tcreate', ic('plus', 15) + 'Torneo', 'en-hb w')}<i class="en-sep"></i>${C.coinsHTML()}${W.muteBtn('en-ib')}<button class="en-ib" data-a="web-mode" aria-label="Tema de color" title="Tema de color">${ic('pal')}</button>${full ? '' : `<button class="en-ib en-mn" data-a="pm-menu" aria-label="Abrir menú" aria-expanded="false">${ic('menu', 22)}</button>`}</div></header>
    <div class="en-bd ${full ? 'full' : ''}">${full ? '' : `<aside class="en-as" data-aside aria-label="Competencias">${aside(name)}</aside>`}<main class="en-main">${html}</main></div>${W.foot()}`;
  };

  /* ================= Portada ================= */
  const big = (T, st, M) => {
    const i = W.info(T, st, M), r = i.r, sub = W.sub(i), G = s => (r.goals || []).filter(g => g.s === s).map(g => `${esc(g.name)} ${esc(String(g.min).replace(/'$/, ''))}'${g.og ? ' (e.c.)' : g.type === 'penal' ? ' (p)' : ''}`).join(', '), gh = r ? G('h') : '', ga = r ? G('a') : '';
    return `<div class="en-m w-k ${i.can ? 'can' : ''}" ${W.at(T, M)}><span class="en-t">${i.lg ? `<small>${i.lg}</small>` : ''}<b>${i.txt}</b></span><div class="en-mb"><div class="en-v"><span class="h ${i.w === 'a' ? 'off' : ''}">${r ? W.reds(r, 'h') : ''}${esc(tn(M.h))}</span>${crest(M.h, 29)}<span class="en-s">${r ? `${r.hg}<i>-</i>${r.ag}` : '<i>-</i>'}</span>${crest(M.a, 29)}<span class="${i.w === 'h' ? 'off' : ''}">${esc(tn(M.a))}${r ? W.reds(r, 'a') : ''}</span></div>${sub ? `<small class="en-sb">${sub}</small>` : ''}${gh || ga ? `<div class="en-gl"><span>${gh}</span>${ic('ball', 11)}<span>${ga}</span></div>` : ''}</div></div>`;
  };
  const home = () => {
    const D = W.dayData(), day = W.day, short = W.dayShort(day.off);
    return `<h1 class="w-sr">${W.DAY(day.off)}</h1><div class="en-bar"><div class="en-bx"><button data-a="pm-off" data-d="-1" aria-label="Fecha anterior">${ic('left', 14)}</button><b>${short}</b><button data-a="pm-off" data-d="1" aria-label="Fecha siguiente">${ic('right', 14)}</button></div><div class="en-bx" role="group" aria-label="Filtros de partidos">${[['all', 'Todos'], ['pend', `Próximos<i>${D.pend}</i>`], ['fin', 'Finalizados']].map(t => `<button class="${day.tab === t[0] ? 'on' : ''}" ${W.filter(t[0])}>${t[1]}</button>`).join('')}</div></div>
    ${D.show.map(c => `<details class="en-lgb" data-pmc="${c.T.id}" ${day.shut[c.T.id] ? '' : 'open'}><summary>${W.tIcon(c.T, 24)}<h2>${esc(c.T.name)}</h2><a data-a="pm-t" data-id="${c.T.id}" role="button" tabindex="0">Ver ${ic('right', 11)}</a><span class="sp"></span><small>${esc(W.roundName(c.st, c.ri))}</small>${W.star(W.tKey(c.T), 'en-st', 'el torneo')}${ic('down', 16)}</summary><div class="en-ls">${c.L.slice(0, 40).map(M => big(c.T, c.st, M)).join('')}</div></details>`).join('') || `<div class="en-ban">${W.empty(D.all.length)}</div>`}`;
  };

  /* ================= Tabla ================= */
  const table = (T, st, rows, o) => {
    const { title, Z, F } = W.tableInfo(T, st, rows, o);
    return `<div class="w-tb en-tb"><h3>${esc(title)}</h3><table><thead><tr><th>#</th><th class="l">Equipos</th><th class="p">Pts</th><th>J</th><th class="c-gl">Gol</th><th>+/-</th><th class="c-g">G</th><th class="c-g">E</th><th class="c-g">P</th><th class="c-u">Últimas</th></tr></thead><tbody>${rows.map((r, i) => { const z = Tn.zoneAt(Z, i, r.id); return `<tr><td class="n ${z ? 'z' : ''}" ${z ? `style="--z:${esc(z.color)}"` : ''}>${i + 1}</td><td class="l"><span class="w-tc">${crest(r.id, 26)}<b>${esc(tn(r.id))}</b></span></td><td class="p">${r.pts}</td><td>${r.pj}</td><td class="c-gl">${r.gf}:${r.gc}</td><td class="d ${r.dif > 0 ? 'pos' : r.dif < 0 ? 'neg' : ''}">${r.dif > 0 ? '+' : ''}${r.dif}</td><td class="c-g">${r.pg}</td><td class="c-g">${r.pe}</td><td class="c-g">${r.pp}</td><td class="c-u"><span class="en-u">${(F[r.id] || []).slice(0, 5).map(x => `<i class="u${x}">${x}</i>`).join('')}</span></td></tr>`; }).join('')}</tbody></table>${Z.length ? `<div class="en-ley">${Z.map(z => `<span><i style="background:${esc(z.color)}"></i>${esc(z.label)}</span>`).join('')}</div>` : ''}</div>`;
  };

  /* ================= Fixture ================= */
  const small = (T, st, M) => { const i = W.info(T, st, M), r = i.r, sub = W.sub(i), t = s => { const id = s === 'h' ? M.h : M.a; return `<span class="${i.w && i.w !== s ? 'off' : ''}">${crest(id, 22)}<b>${esc(tn(id))}</b>${r ? W.reds(r, s) : ''}</span>`; }; return `<div class="en-f w-k ${i.can ? 'can' : ''}" ${W.at(T, M)}><span class="en-t"><b>${i.txt}</b></span><span class="en-ft">${t('h')}${t('a')}${sub ? `<small>${sub}</small>` : ''}</span><span class="en-fs"><b>${r ? r.hg : '-'}</b><b>${r ? r.ag : '-'}</b></span></div>`; };
  const fixture = (T, st, ri, names) => `<div class="en-fx"><h3>${esc(st.type === 'league' ? 'Temporada' : st.name)}</h3><div class="en-rd">${W.roundBtn(-1, ri <= 0, 'en-ar')}${W.roundSel(names, ri, W.nm)}${W.roundBtn(1, ri >= names.length - 1, 'en-ar')}</div>${W.blocks(st, ri).map(b => `${b[0] ? `<h4>${esc(b[0])}</h4>` : ''}${b[1].map(M => small(T, st, M)).join('')}`).join('')}</div>`;

  /* ================= Cuadro ================= */
  const bracket = (T, B) => `<div class="en-tb"><h3>Llaves</h3>${W.tree(T, B, { w: 196, h: 68, gx: 34, gy: 12, top: 46, cls: 'en-cu', box: t => W.side(t, true, 20) + W.side(t, false, 20) })}</div>`;

  /* ================= Torneo ================= */
  const tview = T => {
    const p = C.tvParts(T), sec = C.tv.sec || 'fix', ko = W.isKo(T), led = W.leaders(T, ['goles', 'asist', 'vallas'], 5, 'Goleadores y figuras');
    const body = { fix: () => `${p.stages}<div class="w-ov ${C.tv.zoom ? 'zoomed' : ''}">${p.center}</div>${ko ? '' : '<div class="en-gap"></div>'}<div class="en-2">${p.fixtures}${led ? `<div>${led}</div>` : ''}</div>`, eq: () => p.stats + p.xi, camp: () => W.champs(T) };
    return `<nav class="en-bc" aria-label="Ruta"><a data-a="go" data-s="menu" role="button" tabindex="0">← Inicio</a><i>/</i>${T.sys ? `<a ${W.back(T)} role="button" tabindex="0">Sistema</a><i>/</i>` : ''}<span>${esc(T.name)}</span></nav>
    <div class="en-ti">${W.tIcon(T, 38)}<h1>${esc(T.name)}</h1>${W.star(W.tKey(T), 'en-st', 'el torneo')}${W.seasons(T)}</div>${W.tabs([['fix', 'Tablas'], ['eq', 'Equipos'], ['camp', 'Campeones']], sec, 'en-tabs')}${W.cal(p)}<div class="en-nx">${p.right}</div>${(body[sec] || body.fix)()}${W.tools(T)}`;
  };
  C.SKINS.nineweb = { shell, home, table, fixture, bracket, tview };
})(globalThis.CLS);

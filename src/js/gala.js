/* Gala de fin de temporada: los premios que calcula el motor, la ventana, el palmarés de cada club y la imagen */
(function (C) {
  'use strict';
  const A = C.A, I = C.I, esc = C.esc, $ = C.$, Tn = C.Tourn, cn = C.clubName;
  const PR = [['ju', '🏅', 'Mejor jugador'], ['ar', '🧤', 'Mejor arquero'], ['jo', '🌱', 'Mejor juvenil'], ['dt', '👔', 'Mejor DT'], ['go', '⚽', 'Mejor gol'], ['pa', '📺', 'Mejor partido']];
  const ESP = { maradoniano: 'maradoniano, dejando rivales en el camino', robertocarlos: 'de tiro libre, con un efecto imposible', zlatan: 'de chilena, desde muy lejos' }, HOW = { penal: 'de penal', cabeza: 'de cabeza', tirolibre: 'de tiro libre', chilena: 'de chilena', olimpico: 'olímpico', larga: 'de larga distancia', rebote: 'de rebote', jugada: 'después de una gran jugada' };
  const pl = (n, a, b) => `${n} ${n === 1 ? a : b}`, dec = v => (+v).toFixed(2).replace('.', ',');
  /** Lo que se cuenta de cada premio, en texto simple: sirve para la ventana y para la imagen */
  const cuenta = (k, x) => k === 'dt' ? (x.champ ? `Campeón de ${x.t}` : `${x.pos}.º en ${x.t}`)
    : k === 'go' ? `${`Gol ${ESP[x.esp] || HOW[x.tp] || ''}`.trim()}${x.dist ? `, a ${Math.round(x.dist)} metros` : ''}. A los ${String(x.min).replace(/'/g, '')} minutos, contra ${cn(x.r)}, en ${x.t}`
    : k === 'pa' ? `${x.fin ? 'Final de ' : ''}${x.t}${x.pens ? `. Penales: ${x.pens[0]}-${x.pens[1]}` : ''}`
    : `${pl(x.pj, 'partido', 'partidos')}, ${k === 'ar' ? pl(x.cs, 'valla invicta', 'vallas invictas') : `${pl(x.g, 'gol', 'goles')} y ${pl(x.a, 'asistencia', 'asistencias')}`}, ${dec(x.rt)} de puntuación${k === 'jo' && x.e ? `, ${x.e} años` : ''}`;
  /** Premios entregados en una gala: [{ k, ic, t, x, d }] */
  C.galaDe = g => PR.filter(([k]) => g[k]).map(([k, ic, t]) => ({ k, ic, t, x: g[k], d: cuenta(k, g[k]) }));
  const quien = z => z.k === 'pa' ? `${cn(z.x.h)} ${z.x.hg}-${z.x.ag} ${cn(z.x.a)}` : z.x.n;
  const SYS = el => (el && el.dataset.id && C.db.systems.find(s => s.id === el.dataset.id)) || C.arg.sys;

  A['lv-gala'] = el => {
    const s = SYS(el); if (!s) return; if (Tn.sysReady(s)) { const n = (s.galas || []).length; Tn.gala(s); if ((s.galas || []).length > n) C.save(); }
    const G = s.galas || []; if (!G.length) { C.toast('La gala se entrega cuando terminan todos los torneos de la temporada', 4000); return; }
    let g = G.find(x => String(x.s) === (el && el.dataset.n)) || G[G.length - 1]; const ov = C.modal('', 'w ga'), { A, I } = C.local(ov);
    const hay = x => { const T = C.db.tourns.find(t => t.id === x.ti), f = T && x.m && Tn.find(T, x.m); return !!(f && f.M.r); };
    const d = () => { $('.md', ov).innerHTML = `<h3>🎖️ Gala de la temporada${C.xBtn}</h3><div class="ga-b">${G.length > 1 ? `<label class="mut">Temporada <select data-c="ga-t">${G.slice().reverse().map(x => `<option value="${x.s}" ${x === g ? 'selected' : ''}>${esc(C.tempo(s, x.s))}</option>`).join('')}</select></label>` : `<b>${esc(s.name)}, ${esc(C.tempo(s, g.s))}</b>`}<span class="sp"></span><button class="sm pri" data-a="ga-img">🖼️ Exportar imagen</button></div>
      <div class="ga-g">${C.galaDe(g).map(z => `<article class="ga-c${z.k === 'ju' ? ' uno' : ''}"><h4><span>${z.ic}</span> ${z.t}</h4><div class="ga-q">${z.k === 'pa' ? `${C.crest(C.club(z.x.h), 40)}<b class="ga-r">${z.x.hg}-${z.x.ag}</b>${C.crest(C.club(z.x.a), 40)}` : `${C.crest(C.club(z.x.c), z.k === 'ju' ? 60 : 44)}<div><b>${z.k === 'dt' ? esc(z.x.n) : C.plBtn(z.x.n, z.x.p, z.x.c)}</b><small>${z.x.nat ? C.flagH(z.x.nat) + ' ' : ''}${esc(cn(z.x.c))}</small></div>`}</div>${z.k === 'pa' ? `<b>${esc(cn(z.x.h))} y ${esc(cn(z.x.a))}</b>` : ''}<p>${esc(z.d)}.</p>${z.x.m && hay(z.x) ? `<button class="sm" data-a="pm-m" data-t="${z.x.ti}" data-mid="${z.x.m}">Ver el partido</button>` : ''}</article>`).join('')}</div>`; };
    I['ga-t'] = e => { g = G.find(x => String(x.s) === e.value); d(); }; A['ga-img'] = () => C.exportGala(s, g); d();
  };
  /** Premios que ganó un club en todos los campeonatos libres, para su palmarés */
  C.galaClub = id => {
    const L = C.db.systems.flatMap(s => (s.galas || []).flatMap(g => C.galaDe(g).filter(z => z.k === 'pa' ? z.x.h === id || z.x.a === id : z.x.c === id).map(z => ({ s, g, z })))); if (!L.length) return '';
    return `<h4 class="ga-h">🎖️ Premios de la gala</h4><ul class="fj-l">${L.reverse().map(({ s, g, z }) => `<li><span class="fj-i">${z.ic}</span><span>${esc(quien(z))}<small class="mut">${z.t}, ${esc(s.name)}</small></span><button class="sm" data-a="lv-gala" data-id="${s.id}" data-n="${g.s}">${esc(C.tempo(s, g.s))}</button></li>`).join('')}</ul>`;
  };
  C.galaTxt = quien;
})(globalThis.CLS);

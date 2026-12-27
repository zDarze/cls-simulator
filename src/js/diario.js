/* 0.10.1 — Diario del simulador: categorías, titulares con variedad, destacadas, archivo, noticias por club, memoria histórica y banco de declaraciones */
(function (C) {
  'use strict';
  const A = C.A, I = C.I, esc = C.esc, $ = C.$, Tn = C.Tourn, R = C.rnd;
  const cn = id => C.clubName(id), set = () => C.db.set, NMAX = 1500;
  /* ---------- categorías ---------- */
  const CAT = { mkt: ['Mercado', '💱'], can: ['Cantera', '🌱'], comp: ['Competiciones', '🏆'], rend: ['Rendimiento', '📈'], inst: ['Institucional', '🏛️'], decl: ['Declaraciones', '🎙️'], otr: ['Otros', '📰'] };
  const POS = { ARQ: 'arquero', DEF: 'defensor', MED: 'mediocampista', DEL: 'delantero' };
  const pick = L => L[Math.floor(Math.random() * L.length)];
  const cap = t => t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
  const sur = n => { const w = String(n || '').trim().split(/\s+/); return w.length > 1 && w[w.length - 1].length > 2 ? w[w.length - 1] : String(n || ''); };
  /** Memoria de cada sistema: declaraciones usadas, récords, goleadores históricos por club y temporadas de cada jugador en su club */
  const meta = s => { const m = s.nm = s.nm || {}; ['du', 'dp', 'rec', 'cg', 'ys', 'dc'].forEach(k => { if (!m[k] || typeof m[k] !== 'object') m[k] = {}; }); return m; };
  const mean = s => s.mean0 || 65;

  /* ---------- clubes nombrados en un texto (el más largo gana: “River Plate” antes que “River”) ---------- */
  const clubsIn = txt => { const hit = C.db.clubs.filter(c => c.name && c.name.length > 2 && txt.includes(c.name)).sort((a, b) => b.name.length - a.name.length), out = []; hit.forEach(c => { if (!out.some(o => o.name.includes(c.name))) out.push(c); }); return out.sort((a, b) => txt.indexOf(a.name) - txt.indexOf(b.name)).map(c => c.id); };
  const phase = s => { const Ts = Object.values(s.cur || {}).map(id => C.db.tourns.find(t => t.id === id)).filter(Boolean); if (!Ts.length) return 'Pretemporada'; const p = C.avg(Ts.map(T => T.done ? 1 : (Tn.progress ? Tn.progress(T) : 0.5))); return p >= 0.999 ? 'Cierre' : p < 0.34 ? 'Inicio' : p < 0.67 ? 'Mitad' : 'Recta final'; };
  const playerByName = (s, cid, name) => { const q = s.sq && s.sq[cid]; return q ? q.players.find(p => p.name === name) : null; };
  const starOf = (s, cid) => { const q = s.sq && s.sq[cid], c = C.club(cid); const L = q ? q.players : (c && c.players) || []; if (!L.length) return null; const cap = q && q.captain, k = L.find(p => p.id === cap); return k && k.ovr >= C.avg(L.map(p => p.ovr)) ? k : L.slice().sort((a, b) => b.ovr - a.ovr)[Math.random() < 0.7 ? 0 : 1] || L[0]; };
  const nick = id => { const c = C.club(id); return c && c.nick ? c.nick : null; };

  /* ---------- banco de declaraciones (TXT embebido, se lee una sola vez y recién cuando hace falta) ---------- */
  const SIT = { win: 0, loss: 1, draw: 2, sign: 3, renew: 4, rumor: 5, debut: 6, title: 7, slump: 8, retire: 9 };
  let BANK = null;
  const bank = () => {
    if (BANK) return BANK; BANK = []; let cur = null; const el = document.getElementById('cls-decl');
    (el ? el.textContent : '').split('\n').forEach(l => { l = l.trim(); const h = /^(\d{1,2})\.\s+[^"\s]/.exec(l), q = /^\d{2}\.\s+"(.+)"$/.exec(l); if (q && cur) cur.push(q[1]); else if (h && !q) BANK[+h[1] - 1] = cur = []; });
    /* núcleo de cada frase: lo que comparten las 5 variantes de su grupo, para usarlo de titular */
    BANK.base = BANK.map(L => L.map((x, i) => { const g = L.slice(i - i % 5, i - i % 5 + 5); let k = 0; while (g.every(y => y[k] === x[k]) && k < x.length) k++; return x.slice(0, k).replace(/[\s,]+(y|pero|porque|con|sin|para|aunque|en|mientras|después|ahora)?\s*$/i, '').trim(); }));
    return BANK;
  };
  /** Elige una declaración de la situación: sin repetir las recientes, ni las del mismo jugador, y solo si tiene todos sus datos */
  const quote = (s, sit, ctx) => {
    const B = bank(), L = B[SIT[sit]] || [], m = meta(s), used = m.du[sit] = m.du[sit] || [], pk = ctx.pid ? 'p' + ctx.pid : null, pu = pk ? (m.dp[pk] = m.dp[pk] || []) : [];
    const has = i => (L[i].match(/\{(\w+)\}/g) || []).every(v => ctx[v.slice(1, -1)] != null && ctx[v.slice(1, -1)] !== '');
    let ok = L.map((_, i) => i).filter(i => has(i) && !used.includes(i) && !pu.includes(SIT[sit] * 100 + i)); if (!ok.length) ok = L.map((_, i) => i).filter(has); if (!ok.length) return null;
    const i = pick(ok); used.push(i); if (used.length > 24) used.shift(); if (pk) { pu.push(SIT[sit] * 100 + i); if (pu.length > 8) pu.shift(); const ks = Object.keys(m.dp); if (ks.length > 400) delete m.dp[ks[0]]; }
    const fill = t => t.replace(/\{(\w+)\}/g, (_, k) => ctx[k]); return { t: fill(L[i]), base: fill(B.base[SIT[sit]][i]) };
  };
  /** Tope de declaraciones por temporada y por club, para que no inunden el diario */
  const room = (s, cid, max) => { const k = C.aj('newsK'), d = meta(s).dc, sl = s.year || s.season; if (d.s !== sl) { d.s = sl; d.n = 0; d.c = {}; } return d.n < 26 * k && (d.c[cid] || 0) < (max || 3) * k; };
  /** Frecuencia de noticias (Configuración): probabilidad de una nota opcional y si una noticia menor llega a publicarse. Con 50% todo queda igual; con 0% solo sale lo importante */
  const si = p => { const k = C.aj('newsK'), r = Math.random(); return r < (k === 1 ? p : p ** (1 / Math.max(k, 0.01))); };
  const sale = C.newsKeep = n => { const k = C.aj('newsK'), im = n.im || 1; return k >= 1 || im >= 3 || Math.random() < (im === 2 ? k * 1.4 : k); };
  const HEAD = {
    win: c => [`${c.S}: “${c.base}”`, `La palabra de ${c.S} tras vencer a ${c.rival}`, `${c.S} celebra el triunfo ante ${c.rival}`],
    loss: c => [`${c.S}: “${c.base}”`, `${c.S}, autocrítico tras la caída ante ${c.rival}`, `Habla ${c.S} después de perder con ${c.rival}`],
    draw: c => [`${c.S}: “${c.base}”`, `${c.S} analiza el empate ante ${c.rival}`],
    sign: c => [`${c.S}, en su presentación: “${c.base}”`, `${c.S} ya habla como jugador de ${c.club}`, `Las primeras palabras de ${c.S} en ${c.club}`],
    renew: c => [`${c.S} tras renovar: “${c.base}”`, `${c.S} celebra su continuidad en ${c.club}`],
    rumor: c => [`${c.S} habla sobre su futuro`, `${c.S}: “${c.base}”`, `${c.S} responde a los rumores`],
    debut: c => [`${c.S}, tras su debut: “${c.base}”`, `El día soñado de ${c.S}`, `${c.S} cuenta lo que vivió en su estreno`],
    title: c => [`${c.S}, campeón: “${c.base}”`, `La voz del campeón: habla ${c.S}`, `${c.S}: “${c.base}”`],
    slump: c => [`${c.S}, sobre el mal momento de ${c.club}`, `${c.S}: “${c.base}”`, `En ${c.club} buscan la salida: habla ${c.S}`],
    retire: c => [`${c.S} se despide: “${c.base}”`, `El adiós de ${c.S}`, `${c.S}: “${c.base}”`]
  };
  /** Publica la declaración de un jugador. ctx: { club (id), rival (id), competicion, resultado, lead } */
  const declare = (s, sit, p, ctx, im) => {
    if (!p || !ctx.cid || !room(s, ctx.cid, ctx.max)) return; const club = cn(ctx.cid), rival = ctx.rid ? cn(ctx.rid) : null;
    const q = quote(s, sit, { jugador: p.name, club, rival, competicion: ctx.comp || null, temporada: Tn.sysSeason ? Tn.sysSeason(s) : String(s.season), resultado: ctx.res || null, pid: p.id }); if (!q) return;
    const d = meta(s).dc; d.n++; d.c[ctx.cid] = (d.c[ctx.cid] || 0) + 1;
    const h = pick(HEAD[sit]({ S: sur(p.name), base: q.base, club, rival: rival || 'su rival' }));
    put(s, { k: 'decl', im: im || 2, t: '🎙️', h, d: ctx.lead || null, txt: q.t, c: [ctx.cid].concat(ctx.rid ? [ctx.rid] : []), sp: { n: p.name, pos: p.pos, pid: p.id, cid: ctx.cid } });
  };

  /* ---------- reglas: de los textos de siempre a noticias con categoría, importancia y titulares variados ---------- */
  /** Cortes de media del sistema (percentiles 85 y 97 de todos los planteles), calculados una vez por temporada */
  const cuts = s => { const m = meta(s), sl = s.year || s.season; if (!m.cut || m.cut.s !== sl) { const o = Object.values(s.sq || {}).flatMap(q => (q.players || []).map(p => p.ovr)).sort((a, b) => a - b); m.cut = { s: sl, a: o.length ? o[Math.floor(o.length * 0.85)] : mean(s) + 5, b: o.length ? o[Math.floor(o.length * 0.97)] : mean(s) + 12 }; } return m.cut; };
  const ovrK = (s, o) => { const c = cuts(s); return o >= c.b ? 3 : o >= c.a ? 2 : 1; };
  const RULES = [
    [/^Nace un clásico: (.+?) contra (.+?)\. (.+)$/, (m, n) => { n.k = 'comp'; n.im = 3; n.h = pick([`Nace un clásico: ${m[1]} contra ${m[2]}`, `${m[1]} y ${m[2]} ya no se quieren`, `Desde hoy, ${m[1]} contra ${m[2]} es un clásico`]); n.d = m[3]; }],
    [/^(Sube la pica|Se enfría el clásico) entre (.+?)\. (.+)$/, (m, n) => { n.k = 'comp'; const sube = m[1] === 'Sube la pica'; n.im = sube ? 2 : 1; n.h = sube ? pick([`Sube la pica entre ${m[2]}`, `${m[2]}: cada vez más bronca`]) : pick([`Se enfría el clásico entre ${m[2]}`, `${m[2]}: un clásico que perdió pimienta`]); n.d = m[3]; }],
    [/^La asamblea de (.+?) (propone un|aprobó el|rechazó el) cambio de reglamento\. (.+)$/, (m, n) => { n.k = 'inst'; n.im = 3; n.h = m[2] === 'propone un' ? pick([`La asamblea de ${m[1]} propone cambiar el reglamento`, 'Se viene una votación por el reglamento']) : m[2] === 'aprobó el' ? pick([`Aprobado: cambia el reglamento de ${m[1]}`, 'Hay reglas nuevas']) : pick(['El reglamento no se toca', `${m[1]} rechazó el cambio de reglas`]); n.d = m[3]; }],
    [/^(.+?), ídolo de (.+?), vuelve al club como (director técnico|presidente|ojeador)\./, (m, n, s, x) => { n.k = 'inst'; n.im = 3; n.h = pick([`Volvió a casa: ${m[1]}, ${m[3]} de ${m[2]}`, `${m[1]} regresa a ${m[2]}, ahora como ${m[3]}`, `Un ídolo en ${m[3] === 'ojeador' ? 'las inferiores' : m[3] === 'presidente' ? 'el sillón' : 'el banco'} de ${m[2]}`]); n.d = `${n.txt} ${pick(['La tribuna ya le perdona todo.', 'Muchos festejan y algunos recuerdan que ser ídolo no alcanza.', 'En el barrio ya cuelgan banderas con su nombre.', 'Le espera la prueba más difícil: no arruinar el recuerdo.'])}`; if (x && x.cid) n.c = [x.cid]; }],
    [/^Rumor en (.+?): (.+)$/, (m, n, s, x) => { n.k = 'otr'; n.im = 2; n.h = pick([`¿Qué pasa en ${m[1]}?`, `Rumores en ${m[1]}`, `Mucho ruido en las inferiores de ${m[1]}`, `Algo se dice en ${m[1]}`]); n.d = cap(m[2]); if (x && x.cid) n.c = [x.cid]; }],
    [/^Con los años, la prensa le puso nombre a una camada de (.+?): «(.+?)»\. (.+)$/, (m, n, s, x) => { n.k = 'rend'; n.im = 4; n.h = pick([`«${m[2]}», de ${m[1]}`, `${m[1]}: así se va a recordar a «${m[2]}»`]); n.d = n.txt; if (x && x.cid) n.c = [x.cid]; }],
    [/^Gala de la temporada: (.+?) \((.+)\) es el mejor jugador\.$/, (m, n, s, x) => { n.k = 'comp'; n.im = 3; n.h = pick([`${m[1]}, el mejor jugador de la temporada`, `La gala tiene dueño: ${m[1]}`, `Noche de gala para ${m[1]}, de ${m[2]}`]); n.d = n.txt; if (x && x.p) n.pp = { n: x.p.name, pid: x.p.id, cid: x.cid }; }],
    [/^Los otros premios de la gala: (.+)$/, (m, n) => { n.k = 'comp'; n.im = 2; n.h = pick(['Los otros premios de la gala', 'Todos los premiados de la temporada']); n.d = cap(m[1]); }],
    [/^Tribunal de (.+?): le quitan (\d+) puntos? a (.+?)\. Motivo: /, (m, n) => { n.k = 'inst'; n.im = 3; n.h = pick([`Le quitan ${m[2]} ${m[2] === '1' ? 'punto' : 'puntos'} a ${m[3]}`, `Golpe del Tribunal a ${m[3]}: ${m[2]} ${m[2] === '1' ? 'punto' : 'puntos'} menos`]); n.d = n.txt; }],
    [/^Tribunal de (.+?): le devuelven (\d+) puntos? a (.+?)\. Motivo: /, (m, n) => { n.k = 'inst'; n.im = 3; n.h = pick([`${m[3]} recupera ${m[2]} ${m[2] === '1' ? 'punto' : 'puntos'}`, `El Tribunal le da la razón a ${m[3]}`]); n.d = n.txt; }],
    [/^Tribunal de (.+?): .+ pasa a ser /, (m, n) => { n.k = 'inst'; n.im = 3; n.h = pick([`Cambia un resultado en ${m[1]}`, `El Tribunal de ${m[1]} corrigió un partido ya jugado`]); n.d = n.txt; }],
    [/^Tribunal de (.+?): (.+), por escritorio\./, (m, n) => { n.k = 'inst'; n.im = 3; n.h = pick([`${m[2]}, por escritorio`, `Un partido de ${m[1]} se definió en los escritorios`]); n.d = n.txt; }],
    [/^Tribunal de (.+?): (.+?) contra (.+?) pasa de /, (m, n) => { n.k = 'inst'; n.im = 2; n.h = pick([`Reprograman ${m[2]} contra ${m[3]}`, `${m[2]} contra ${m[3]} cambia de fecha`]); n.d = n.txt; }],
    [/^(.+?): (.+?) es el campeón/, (m, n) => { n.k = 'comp'; n.im = 3; }],
    [/^Clásico en (.+?): (.+?) (\d+)-(\d+) (.+?)\.$/, (m, n) => { n.k = 'comp'; n.im = Math.abs(m[3] - m[4]) >= 3 ? 2 : 1; const w = +m[3] > +m[4] ? m[2] : +m[4] > +m[3] ? m[5] : null; n.h = w ? pick([`${w} se queda con el clásico`, `El clásico es de ${w}`, `${w} gana el clásico (${m[3]}-${m[4]})`]) : pick([`Clásico sin ganador: ${m[2]} ${m[3]}-${m[4]} ${m[5]}`, `Empate en el clásico de ${m[1]}`]); n.d = n.txt; }],
    [/^Goleada en (.+?): (.+?) (\d+)-(\d+) (.+?)\.$/, (m, n) => { n.k = 'rend'; const df = Math.abs(m[3] - m[4]), w = +m[3] > +m[4] ? m[2] : m[5]; n.im = df >= 6 ? 2 : 1; n.h = df >= 6 ? pick([`Goleada histórica de ${w}`, `Paliza de ${w}: ${m[3]}-${m[4]}`]) : pick([`${w} golea en ${m[1]}`, `Festival de goles de ${w}`]); n.d = n.txt; }],
    [/^(.+?) \((.+?)\) se lesionó: (\d+) partido/, (m, n) => { n.k = 'otr'; n.im = +m[3] >= 10 ? 2 : 1; if (+m[3] >= 10) { n.h = pick([`Baja sensible en ${m[2]}: ${m[1]} se pierde ${m[3]} partidos`, `Mala noticia para ${m[2]}: lesión de ${m[1]}`]); n.d = n.txt; } }],
    [/^(.+?) \((.+?)\) se lesionó: (.+), (\d+) fechas? afuera\.$/, (m, n) => { const f = +m[4]; n.k = 'otr'; n.im = f >= 8 ? 3 : 2; n.h = pick([`Baja sensible en ${m[2]}: ${m[1]}, ${f} fechas afuera`, `Mala noticia para ${m[2]}: se lesionó ${m[1]}`]); n.d = n.txt; }],
    [/^(.+?) \((.+?)\) fue suspendido (\d+) fechas? en (.+?): (.+)\.$/, (m, n) => { const f = +m[3]; n.k = 'otr'; n.im = f >= 6 ? 3 : 2; n.h = pick([`${f} fechas para ${m[1]}`, `${m[2]} pierde a ${m[1]} por ${f} fechas`, `Suspendieron a ${m[1]}`]); n.d = n.txt; }],
    [/^Mordida en (.+?): (.+?) \((.+?)\) mordió a (.+) y recibió (\d+) fechas/, (m, n) => { n.k = 'otr'; n.im = 3; n.h = pick([`¡Lo mordió! ${m[2]}, ${m[5]} fechas afuera`, `Insólito en ${m[1]}: ${m[2]} mordió a ${m[4]}`, `Mordida y sanción histórica para ${m[2]}`]); n.d = n.txt; }],
    [/^Descienden a (.+?): (.+)$/, (m, n) => { n.k = 'comp'; n.im = 3; n.h = pick([`Descenso: ${m[2]} ${m[2].includes(',') ? 'pierden' : 'pierde'} la categoría`, `Golpe durísimo: ${m[2]} ${m[2].includes(',') ? 'bajan' : 'baja'} a ${m[1]}`]); n.d = `Se confirmó el descenso a ${m[1]}.`; }],
    [/^Ascienden a (.+?): (.+)$/, (m, n) => { n.k = 'comp'; n.im = 3; n.h = pick([`¡Ascenso! ${m[2]} ${m[2].includes(',') ? 'suben' : 'sube'} a ${m[1]}`, `Fiesta en ${m[2].split(',')[0]}: ascenso a ${m[1]}`]); n.d = `${m[2]} ${m[2].includes(',') ? 'jugarán' : 'jugará'} en ${m[1]} la próxima temporada.`; }],
    [/^(Promoción|Reducido): /, (m, n) => { n.k = 'comp'; n.im = 2; }],
    [/^Clasifican a /, (m, n) => { n.k = 'comp'; n.im = 1; }],
    [/ya estaba en .+ su segundo lugar/, (m, n) => { n.k = 'comp'; n.im = 1; }],
    [/^(.+?) \((\d+)\) se retira de (.+?)\. /, (m, n, s, x) => { n.k = 'otr'; const p = x && x.p, lv = p ? ovrK(s, p.ovr + 2) : 1, big = lv >= 2; n.im = lv; n.h = pick([`${m[1]} cuelga los botines`, `Adiós a una carrera: ${m[1]} anuncia su retiro`, `${m[1]} pone fin a su carrera en ${m[3]}`]); n.d = n.txt; if (p) n.pp = { n: p.name, pid: p.id, cid: x.cid };
      if (p && x.cid && (big || si(0.15))) n._then = () => declare(s, 'retire', p, { cid: x.cid, lead: `${p.name} (${p.age}) anunció su retiro${x.cid ? ` en ${cn(x.cid)}` : ''}.`, max: 6 }, big ? 3 : 2); }],
    [/^(.+?) sube de su cantera a (.+?) \((\w+), (\d+) años, (\d+)\)/, (m, n, s) => { n.k = 'can'; const o = +m[5], young = +m[4] <= 18; n.im = ovrK(s, o + 6) >= 2 ? 2 : 1; n.h = pick([`${m[1]} promueve a ${m[2]} desde su cantera`, young || o >= mean(s) ? `Nace una promesa: ${m[2]} sube al primer equipo de ${m[1]}` : `${m[2]}, de las inferiores al plantel de ${m[1]}`, `${m[2]} da el salto al primer equipo de ${m[1]}`]); n.d = `${POS[m[3]] ? 'El ' + POS[m[3]] + ' de ' : ''}${m[4]} años llega con una media de ${m[5]}.`;
      const cid = n.c[0], p = cid && playerByName(s, cid, m[2]); if (p) n.pp = { n: p.name, pid: p.id, cid }; if (p && si(0.3)) n._then = () => declare(s, 'debut', p, { cid, lead: `${p.name} (${p.age}) ya es parte del primer equipo de ${cn(cid)}.`, max: 3 }); }],
    [/invierte .+ en su cantera/, (m, n) => { n.k = 'can'; n.im = 1; }],
    [/^(.+?) contrata al ojeador (.+?) \((★+)\)/, (m, n) => { n.k = 'mkt'; n.im = 1; const nk = nick(n.c[0]); n.h = pick([`${m[1]} contrata al ojeador ${m[2]}`, `${m[1]} confirma la incorporación de ${m[2]}`, `${nk || m[1]} refuerza su departamento de scouting`, `${m[2]} se suma oficialmente a ${m[1]}`]); n.d = `${m[2]} (${m[3].length}★) se incorpora al área de captación de juveniles de ${m[1]}.`; }],
    [/^(.+?) (?:ficha|fichó)(?: del exterior)? a(?:l libre)? (.+?) \((?:(?:ARQ|DEF|MED|DEL), )?(\d+)\)/, (m, n, s) => { n.k = 'mkt'; const o = +m[3]; n.im = ovrK(s, o); const nk = nick(n.c[0]);
      n.h = pick([`${m[1]} confirma la llegada de ${m[2]}`, `${m[2]} es nuevo jugador de ${m[1]}`, `${m[1]} se refuerza con ${m[2]}`].concat(nk ? [`${nk} suma a ${m[2]}`] : [], n.im >= 3 ? [`Bombazo en el mercado: ${m[2]} llega a ${m[1]}`, `Golpe de mercado: ${m[1]} se queda con ${m[2]}`] : [])); n.d = n.txt;
      const cid = n.c[0], p = cid && playerByName(s, cid, m[2]); if (p) n.pp = { n: p.name, pid: p.id, cid }; if (p && n.im >= 2 && si(0.5)) n._then = () => declare(s, 'sign', p, { cid, lead: `${p.name} fue presentado como nuevo refuerzo de ${cn(cid)}.` }); }],
    [/^(.+?) vende a (.+?) \((?:\w+, )?(\d+)\) a (.+?) por/, (m, n, s) => { n.k = 'mkt'; n.im = ovrK(s, +m[3]); n.h = pick([`${m[2]} deja ${m[1]} y se va a ${m[4]}`, `${m[1]} vende a ${m[2]}`, `Venta millonaria: ${m[2]} parte rumbo a ${m[4]}`]); n.d = n.txt; }],
    [/^(.+?) toma a préstamo a |tomó a préstamo a |compra a .+ tras el préstamo|vuelve a .+ tras su préstamo|^Intercambio: |se refuerza para la próxima/, (m, n) => { n.k = 'mkt'; n.im = /Intercambio/.test(n.txt) ? 2 : 1; }],
    [/^(.+?) renueva a (.+?) hasta/, (m, n) => { n.k = 'mkt'; n.im = 2; }],
    [/^Rumores: /, (m, n) => { n.k = 'mkt'; n.im = 2; }],
    [/^Escándalo en (.+?):/, (m, n) => { n.k = 'inst'; n.im = 3; n.h = pick([`Escándalo en ${m[1]}`, `Terremoto institucional en ${m[1]}`]); n.d = cap(n.txt.replace(/^Escándalo en .+?: /, '')); }],
    [/^Cae (.+?) en (.+?)\. Asume (.+?) \(/, (m, n) => { n.k = 'inst'; n.im = 2; n.h = pick([`Crisis en ${m[2]}: cae ${m[1]}`, `Cambio de mando en ${m[2]}`]); n.d = n.txt; }],
    [/^(.+?) elige nuevo presidente: (.+?) \(/, (m, n) => { n.k = 'inst'; n.im = 2; n.h = pick([`${m[2]} es el nuevo presidente de ${m[1]}`, `Elecciones en ${m[1]}: gana ${m[2]}`]); n.d = n.txt; }],
    [/^(.+?) despide a (.+?) y contrata a (.+?) \(/, (m, n) => { n.k = 'inst'; n.im = 2; n.h = pick([`${m[1]} cambia de entrenador: llega ${m[3]}`, `Se terminó el ciclo de ${m[2]} en ${m[1]}`, `${m[3]} es el nuevo DT de ${m[1]}`]); n.d = n.txt; }],
    [/ (sube|baja) a \d★/, (m, n) => { n.k = 'inst'; n.im = 1; }],
    [/^Fin de ciclo en (.+?):/, (m, n) => { n.k = 'rend'; n.im = 2; n.h = `Fin de ciclo en ${m[1]}`; n.d = cap(n.txt.replace(/^Fin de ciclo en .+?: /, '')); }],
    [/quiebra|se salva de la quiebra|desafiliado|vendido a una empresa/, (m, n) => { n.k = 'inst'; n.im = 3; }],
    [/Descenso administrativo|resta \d+ puntos|no puede fichar|impagos|advertencia financiera/, (m, n) => { n.k = 'inst'; n.im = /Descenso|resta/.test(n.txt) ? 3 : 2; }],
    [/patrocinar|renueva con|firma con/, (m, n) => { n.k = 'inst'; n.im = 1; }],
    [/estadio/i, (m, n) => { n.k = n.k || 'inst'; }]
  ];
  const BYIC = { '🎖️': 'comp', '📜': 'inst', '⭐': 'inst', '🤫': 'otr', '🌟': 'rend', '⚖️': 'inst', '💱': 'mkt', '👀': 'mkt', '💸': 'mkt', '🛬': 'mkt', '🛫': 'mkt', '🆓': 'mkt', '📤': 'mkt', '🧲': 'mkt', '🧒': 'can', '🏆': 'comp', '🔁': 'comp', '🎟️': 'comp', '🔥': 'comp', '💥': 'rend', '🌒': 'rend', '🏛️': 'inst', '🤝': 'inst', '🏷️': 'inst', '🏚️': 'inst', '👔': 'inst', '🩹': 'otr', '🟥': 'otr', '🦷': 'otr', '👴': 'otr' };
  /** Completa una noticia: categoría, importancia, clubes, titular y momento de la temporada */
  const enrich = (s, n, x) => {
    if (!n.c) n.c = clubsIn(n.txt + ' ' + (n.h || '')); if (n.k) return n;
    for (const [re, f] of RULES) { const m = re.exec(n.txt); if (m) { f(m, n, s, x); if (n.k) break; } }
    if (!n.k) n.k = BYIC[n.t] || 'otr'; if (!n.im) n.im = 1; return n;
  };
  /** Guarda una noticia ya armada (las nuevas del diario) */
  const put = (s, n) => { if (!sale(n)) return; n.s = n.s || s.year || s.season; n.w = n.w || phase(s); if (!n.c) n.c = clubsIn(n.txt + ' ' + (n.h || '')); (s.news = s.news || []).unshift(n); prune(s); };
  /** El archivo se queda con lo importante: si se llena, se van primero las noticias menores más viejas */
  /* la temporada en curso y la anterior quedan enteras; de las viejas se van primero las menores, después las medianas, y lo histórico se queda */
  const prune = s => { const L = s.news; if (L.length <= NMAX) return; const keep = new Set([s.year || s.season, (s.year || s.season) - 1]);
    for (const lim of [1, 2, 3]) for (let i = L.length - 1; i >= 0 && L.length > NMAX; i--) if ((L[i].im || 1) <= lim && !keep.has(L[i].s)) L.splice(i, 1);
    if (L.length > NMAX) L.length = NMAX; };
  /* Tn.news (motor) pasa por acá: lo de antes sigue funcionando y gana estructura */
  C.newsMeta = (s, n, x) => { if (x && x.ss) n.s = x.ss; n.w = x && x.w || phase(s); if (x && x.k === 'champ') champ(s, n, x.T); else enrich(s, n, x); };
  C.newsPrune = prune;

  /* ---------- memoria histórica ---------- */
  /** Campeón: primer título, título retenido o dinastía, según el historial de esa competición */
  const champ = (s, n, T) => {
    const id = T.champion, club = cn(id), H = ((C.db.hist || {})[T.key] || {}).champs || [], mine = H.filter(h => h.cid === id).length; let run = 0; for (let i = H.length - 1; i >= 0 && H[i].cid === id; i--) run++;
    n.k = 'comp'; n.c = [id].concat(T.runner ? [T.runner] : []); n.im = 3;
    if (run >= 3) { n.im = 4; n.h = pick([`Una dinastía en construcción: el dominio de ${club} continúa`, `${club}, imparable: ${run} títulos seguidos en ${T.name}`]); n.d = `${club} conquista ${T.name} por ${run}.ª vez consecutiva${T.runner ? ` y deja segundo a ${cn(T.runner)}` : ''}.`; }
    else if (mine === 1 && H.length >= 2) { n.im = 4; n.h = pick([`Una página dorada: ${club} conquista su primer título`, `Histórico: ${club} gana ${T.name} por primera vez`]); n.d = `${club} grita campeón de ${T.name} por primera vez en su historia${T.runner ? `; ${cn(T.runner)} fue subcampeón` : ''}.`; }
    else if (run === 2) { n.h = pick([`${club} retiene el título de ${T.name}`, `Bicampeón: ${club} vuelve a ganar ${T.name}`]); n.d = `${club} repite la consagración de la temporada pasada.${mine > 2 ? ` Ya suma ${mine} títulos.` : ''}`; }
    else { n.h = pick([`¡${club} campeón de ${T.name}!`, `${club} se consagra en ${T.name}`, `${club} levanta la copa de ${T.name}`]); n.d = `${club} se consagró en ${T.name}${T.runner ? `; ${cn(T.runner)} fue subcampeón` : ''}.${mine > 1 ? ` Es su título número ${mine}.` : ' Es el primer título que registra el historial.'}`; }
    const p = starOf(s, id); if (p && si(0.85)) n._then = () => declare(s, 'title', p, { cid: id, comp: T.name, lead: `${p.name}, ${POS[p.pos] || 'jugador'} de ${club}, habló tras la consagración en ${T.name}.`, max: 6 }, 3);
  };
  /** Después de cada partido del sistema: rachas, batacazos y declaraciones de clásico */
  C.newsMatch = (s, T, M, sm) => {
    const hg = M.r.hg, ag = M.r.ag, res = `${hg}-${ag}`, ids = [M.h, M.a];
    ids.forEach((id, i) => {
      if (!C.club(id)) return; const k = C.streak(id), club = cn(id);
      if (k.r === 'V' && (C.aj('newsK') > 1 ? [4, 5, 6, 7, 8, 9, 10, 12, 15, 20] : [6, 8, 10, 12, 15, 20]).includes(k.n)) put(s, { k: 'rend', im: k.n >= 8 ? 3 : 2, t: '🔥', h: k.n >= 10 ? pick([`Racha extraordinaria: ${club} suma ${k.n} victorias seguidas`, `${club} no conoce la derrota: ${k.n} triunfos al hilo`]) : pick([`${club} encadena ${k.n} victorias consecutivas`, `${club}, en racha: ${k.n} triunfos seguidos`]), txt: `${club} ganó sus últimos ${k.n} partidos.` });
      if (k.r === 'D' && (k.n === 5 || k.n === 8 || (C.aj('newsK') > 1 && k.n === 4))) { put(s, { k: 'rend', im: 2, t: '🥶', h: pick([`${club} no levanta cabeza: ${k.n} derrotas seguidas`, `Alarma en ${club}: ${k.n} caídas consecutivas`]), txt: `${club} perdió sus últimos ${k.n} partidos.` }); if (si(0.6)) declare(s, 'slump', starOf(s, id), { cid: id, lead: `Con ${k.n} derrotas en fila, ${club} atraviesa su peor momento.` }); }
    });
    const d = hg - ag; if (!d && C.rivalry(M.h, M.a, s) < 4) return; const w = d > 0 ? M.h : d < 0 ? M.a : null, l = d > 0 ? M.a : d < 0 ? M.h : null;
    if (C.rivalry(M.h, M.a, s) >= 4 && si(0.35)) { const sd = Math.random() < 0.5 ? 0 : 1, id = w ? (sd ? l : w) : ids[sd], rv = id === M.h ? M.a : M.h; declare(s, !w ? 'draw' : id === w ? 'win' : 'loss', starOf(s, id), { cid: id, rid: rv, comp: T.name, res: `${cn(M.h)} ${res} ${cn(M.a)}`, lead: `${cn(M.h)} ${res} ${cn(M.a)}, por ${T.name}. Así lo vivió el ${!w ? 'clásico' : id === w ? 'ganador del clásico' : 'perdedor del clásico'}.` }); return; }
    const med = id => { const q = s.sq && s.sq[id]; return q ? C.avg(q.players.map(p => p.ovr)) : C.clubMedia(C.club(id)); };
    if (w && med(l) - med(w) >= 8 / Math.max(1, C.aj('newsK')) && si(0.6)) { put(s, { k: 'comp', im: 2, t: '⚡', h: pick([`Batacazo: ${cn(w)} vence a ${cn(l)}`, `Sorpresa en ${T.name}: ${cn(w)} le gana a ${cn(l)}`]), txt: `${cn(M.h)} ${res} ${cn(M.a)} por ${T.name}.` }); if (si(0.5)) declare(s, 'win', starOf(s, w), { cid: w, rid: l, comp: T.name, res, lead: `Tras dar el golpe ante ${cn(l)}, habló una de las figuras de ${cn(w)}.` }); }
  };
  /** Renovación de un jugador importante (fin de temporada) */
  Tn.renewed = (s, id, p, q) => { const top3 = q.players.map(x => x.ovr).sort((a, b) => b - a)[2] || 0, d = meta(s).dc, sl = s.year || s.season; if (d.rs !== sl) { d.rs = sl; d.rc = {}; } if (p.ovr < top3 || d.rc[id] || !si(0.35)) return; d.rc[id] = 1; const yr = (s.year || s.season) + (p.ctr || 2);
    put(s, { k: 'mkt', im: Math.min(2, ovrK(s, p.ovr)), t: '✍️', h: pick([s.year ? `${cn(id)} renueva a ${p.name} hasta ${yr}` : `${cn(id)} renueva a ${p.name} por ${p.ctr || 2} temporadas`, `${p.name} sigue en ${cn(id)}`, `Continuidad: ${p.name} extiende su vínculo con ${cn(id)}`]), txt: `${p.name} (${p.ovr}) firmó su renovación con ${cn(id)} por ${p.ctr || 2} temporadas.`, c: [id], pp: { n: p.name, pid: p.id, cid: id } }); if (si(0.6)) declare(s, 'renew', p, { cid: id, lead: `${p.name} habló tras estampar la firma.` }); };
  /** Cierre de temporada: récords, goleadores históricos de cada club, trayectorias largas, rumores y estadios */
  C.newsSeason = s => {
    const m = meta(s), lab = s.year || s.season, Ts = s.comps.map(c => [c, Tn.sysTourn(s, c.id)]).filter(x => x[1]);
    Ts.forEach(([c, T]) => { const top = Object.entries(T.stats || {}).sort((a, b) => b[1].g - a[1].g)[0]; if (!top || !(top[1].g > 0)) return; const [pid, st] = top, r = m.rec[c.id];
      if (r && st.g > r.g) put(s, { k: 'rend', im: 4, t: '🏅', h: pick([`Historia pura: ${st.n} rompe el récord de goles de ${c.name}`, `Récord histórico: ${st.n} marca ${st.g} goles en ${c.name}`]), txt: `${st.n} (${cn(st.c)}) termina la temporada con ${st.g} goles y supera la marca de ${r.n} (${r.g}, temporada ${r.s}).`, c: [st.c], pp: { n: st.n, pid, cid: st.c } });
      else if (T.stats && Object.keys(T.stats).length > 30) put(s, { k: 'rend', im: 2, t: '⚽', h: pick([`${st.n}, goleador de ${c.name}`, `${st.n} se queda con el título de goleador de ${c.name}`]), txt: `${st.n} (${cn(st.c)}) terminó como máximo artillero con ${st.g} goles.`, c: [st.c], pp: { n: st.n, pid, cid: st.c } });
      if (!r || st.g > r.g) m.rec[c.id] = { g: st.g, n: st.n, s: lab }; });
    /* goleadores históricos de cada club (desde que existe el sistema) */
    const add = {}; Ts.forEach(([, T]) => Object.entries(T.stats || {}).forEach(([pid, st]) => { if (st.g > 0 && st.c) { const k = st.c + '|' + pid; add[k] = add[k] || [st.c, pid, st.n, 0]; add[k][3] += st.g; } }));
    const lead0 = {}; Object.entries(m.cg).forEach(([cid, L]) => { const t = Object.entries(L).sort((a, b) => b[1][1] - a[1][1])[0]; if (t) lead0[cid] = { pid: t[0], g: t[1][1], n: t[1][0] }; });
    Object.values(add).forEach(([cid, pid, n, g]) => { const L = m.cg[cid] = m.cg[cid] || {}; L[pid] = [n, ((L[pid] || [])[1] || 0) + g]; });
    Object.entries(m.cg).forEach(([cid, L]) => { const t = Object.entries(L).sort((a, b) => b[1][1] - a[1][1]), o = lead0[cid]; if (t.length > 15) m.cg[cid] = Object.fromEntries(t.slice(0, 15)); const [pid, [n, g]] = t[0] || [null, []]; if (pid && o && o.pid !== pid && g > o.g && o.g >= 25 && g >= 40 && C.club(cid)) put(s, { k: 'rend', im: 4, t: '👑', h: pick([`Historia pura: ${n} es el máximo goleador histórico de ${cn(cid)}`, `${n} entra en la historia de ${cn(cid)}`]), txt: `${n} ya suma ${g} goles con ${cn(cid)} y supera a ${o.n} (${o.g}).`, c: [cid], pp: { n, pid, cid } }); });
    /* trayectorias: temporadas seguidas de cada jugador en su club */
    /* solo las figuras del club (las de más media), una por club y pocas por temporada: si no, el plantel inicial entero cumpliría diez años a la vez */
    const seen = {}, loyal = []; Tn.clubIds(s).forEach(cid => { const L = (s.sq && s.sq[cid] && s.sq[cid].players) || [], cut = L.map(p => p.ovr).sort((a, b) => b - a)[4] || 0; let best = null; L.forEach(p => { const y = m.ys[p.id], v = y && y[0] === cid ? [cid, y[1] + 1] : [cid, 1]; seen[p.id] = v; if ((v[1] === 10 || v[1] === 15) && p.ovr >= cut && (!best || p.ovr > best.p.ovr)) best = { p, cid, n: v[1] }; }); if (best) loyal.push(best); }); m.ys = seen;
    loyal.sort((a, b) => b.n - a.n || b.p.ovr - a.p.ovr).slice(0, 3).forEach(({ p, cid, n }, i) => put(s, { k: 'rend', im: i === 0 ? 3 : 2, t: '💙', h: n === 10 ? pick([`Una década de fidelidad: ${p.name} cumple diez temporadas en ${cn(cid)}`, `${p.name}, diez años con la camiseta de ${cn(cid)}`]) : `Leyenda viva: ${p.name} llega a 15 temporadas en ${cn(cid)}`, txt: `${p.name} (${p.age} años) completó su temporada número ${n} en ${cn(cid)}.`, c: [cid], pp: { n: p.name, pid: p.id, cid } }));
    /* rumores: una figura que sobresale en un club chico (pocos por temporada) */
    const ids = Tn.clubIds(s), SZ = (() => { try { return Tn.sizeMap(s) || {}; } catch (e) { return {}; } })(), sz = id => SZ[id] != null ? SZ[id] : 0.4; let nr = 0;
    ids.slice().sort(() => Math.random() - 0.5).forEach(id => { if (nr >= 2 || sz(id) > 0.55) return; const q = s.sq && s.sq[id]; if (!q || !q.players.length) return; const mq = C.avg(q.players.map(p => p.ovr)), p = q.players.slice().sort((a, b) => b.ovr - a.ovr)[0], big = ids.filter(x => x !== id && sz(x) > 0.65); if (!p || p.ovr < mq + 8 || !big.length || !si(0.35)) return; nr++; const b = pick(big);
      put(s, { k: 'mkt', im: 2, t: '👀', h: pick([`Rumores: ${p.name} estaría en la mira de ${cn(b)}`, `${cn(b)} sigue de cerca a ${p.name}`, `Se habla de ${p.name}: ¿${cn(b)} irá por él?`]), txt: `Según versiones, ${cn(b)} evalúa una oferta por ${p.name} (${p.ovr}), una de las figuras de ${cn(id)}.`, c: [id, b], pp: { n: p.name, pid: p.id, cid: id } }); if (si(0.7)) declare(s, 'rumor', p, { cid: id, lead: `Consultado por el interés de ${cn(b)}, ${p.name} respondió:` }); });
    /* estadios: un club grande y ordenado anuncia una remodelación (poco frecuente) */
    if (s.eco) ids.forEach(id => { const c = C.club(id); if (!c || !c.eco || sz(id) < 0.6 || c.eco.status !== 'ok' || !(c.eco.last && c.eco.last.bal > 0) || !si(0.03)) return; const st = c.stadium || {}; put(s, { k: 'inst', im: 2, t: '🏟️', h: pick([`${c.name} anuncia la remodelación de su estadio`, `Obras en ${st.name || 'el estadio'}: ${c.name} presenta su proyecto`]), txt: `${c.name} presentó un proyecto para modernizar ${st.name || 'su estadio'}, hoy con capacidad para ${(st.cap || 0).toLocaleString('es-AR')} personas.`, c: [id] }); });
  };

  /* ---------- vista: diario del sistema ---------- */
  const lab = (n, short) => (n.s >= 1000 ? n.s : 'Temp. ' + n.s) + (n.w && !short ? ' · ' + n.w : '');
  const crestBy = (id, sz) => C.club(id) ? C.crest(C.club(id), sz) : '';
  const cc = n => { const c = C.club((n.sp && n.sp.cid) || (n.c || [])[0]); return c && c.colors ? c.colors[0] : null; };
  const lnk = (n, txt) => { (n.c || []).slice(0, 3).forEach(id => { const nm = cn(id); if (nm && txt.includes(esc(nm))) txt = txt.replace(esc(nm), `<a class="nw-a" data-a="nw-club" data-id="${id}">${esc(nm)}</a>`); }); return txt; };
  const tag = n => `<span class="nw-tag k-${n.k}">${CAT[n.k][0]}</span>`;
  const sp = n => n.sp ? `<span class="nw-sp">${crestBy(n.sp.cid, 18)}<b>${esc(n.sp.n)}</b><small>${POS[n.sp.pos] ? POS[n.sp.pos] + ' · ' : ''}${esc(cn(n.sp.cid))}</small></span>` : '';
  const card = (n, lead) => { const col = cc(n), ids = (n.c || []).slice(0, 3); return `<article class="nw-c k-${n.k}${lead ? ' lead' : ''}${n.im >= 4 ? ' hist' : ''}" style="${col ? '--cc:' + esc(col) : ''}">
    ${lead && ids[0] ? `<span class="nw-wm" aria-hidden="true">${crestBy(ids[0], 210)}</span>` : ''}
    <div class="nw-top">${tag(n)}${n.im >= 4 ? '<span class="nw-hist">Histórico</span>' : ''}</div>
    <h3 class="nw-h">${lnk(n, esc(n.h || n.txt))}</h3>
    ${n.k === 'decl' ? `<blockquote class="nw-q">${esc(n.txt)}</blockquote>${sp(n)}` : n.h && (lead || n.d || C.db.set.inf === 'd') ? `<p class="nw-d">${lnk(n, esc(n.d || n.txt))}</p>` : ''}
    <div class="nw-meta">${ids.map(id => `<button class="nw-cr" data-a="nw-club" data-id="${id}" title="${esc(cn(id))}" aria-label="Ver ${esc(cn(id))}">${crestBy(id, lead ? 26 : 20)}</button>`).join('')}<time>${lab(n, !lead)}</time>${n.pp && n.pp.pid && n.k !== 'decl' ? `<button class="nw-pl" data-a="nw-pl" data-cid="${n.pp.cid}" data-pid="${n.pp.pid}">${esc(sur(n.pp.n))} ›</button>` : ''}</div></article>`; };
  const row = n => `<li class="nw-r k-${n.k}"><span class="nw-i" aria-hidden="true">${n.k === 'decl' ? '🎙️' : esc(n.t || CAT[n.k][1])}</span><div class="nw-x"><b>${lnk(n, esc(n.h || n.txt))}</b>${n.k === 'decl' ? `<p class="nw-rq">“${esc(n.txt)}” <span>— ${esc(n.sp ? n.sp.n : '')}</span></p>` : n.h && (n.d || C.db.set.inf === 'd') ? `<p>${lnk(n, esc(n.d || n.txt))}</p>` : ''}</div><div class="nw-rm">${tag(n)}<time>${esc(n.w || lab(n))}</time></div></li>`;
  C.newsRow = row; C.newsReady = s => ready(s);
  /** Las destacadas: lo más importante de esta temporada y la anterior (si no alcanza, de antes), sin repetir club y tipo; la principal es la de más peso */
  const PRI = { comp: 0.6, rend: 0.3, inst: 0.2, can: 0.1, mkt: 0, otr: -0.2, decl: -0.4 }, CAP = { mkt: 3, decl: 2, otr: 1 };
  const featured = (L, cur) => {
    const out = [], per = {}, seen = {}, pri = n => (n.im || 1) + (PRI[n.k] || 0), ix = new Map(L.map((n, i) => [n, i]));
    const take = (W, min) => W.filter(n => (n.im || 1) >= min).sort((a, b) => pri(b) - pri(a) || ix.get(a) - ix.get(b)).forEach(n => { if (out.length >= 9 || out.includes(n)) return; const key = n.k + '|' + (n.c || [])[0]; if (seen[key] || (per[n.k] || 0) >= (CAP[n.k] || 4)) return; seen[key] = 1; per[n.k] = (per[n.k] || 0) + 1; out.push(n); });
    take(L.filter(n => +n.s >= cur - 1), 2); if (out.length < 6) take(L, 3);
    const lead = out[0]; out.sort((a, b) => ix.get(a) - ix.get(b)); return lead ? [lead].concat(out.filter(n => n !== lead)) : out;
  };
  const NV = {}; // filtros por campeonato: { k, c, s, n }
  /* en “Todas” no entran las lesiones cortas: siguen en “Otros” y en el archivo */
  const filt = (L, v) => L.filter(n => (v.k ? n.k === v.k : !(n.t === '🩹' && (n.im || 1) <= 1)) && (!v.c || (n.c || []).includes(v.c) || (n.sp && n.sp.cid === v.c)) && (!v.s || String(n.s) === v.s));
  const listHTML = (L, v, more) => { const F = filt(L, v), seasons = []; let out = '', last = null; F.slice(0, v.n).forEach(n => { if (n.s !== last) { last = n.s; out += `<li class="nw-sep">${n.s >= 1000 ? 'Temporada ' + n.s : 'Temporada ' + n.s}</li>`; } out += row(n); });
    return F.length ? `<ul class="nw-list">${out}</ul>${F.length > v.n ? `<button class="nw-more" data-a="${more}">Ver más noticias <span class="mut">(${F.length - v.n} más)</span></button>` : ''}` : `<p class="nw-emp">No hay noticias con estos filtros.</p>`; };
  const chips = (L, v, act) => { const cnt = {}; L.forEach(n => { cnt[n.k] = (cnt[n.k] || 0) + 1; }); return `<div class="nw-chips" role="group" aria-label="Filtrar por categoría"><button class="nw-chip ${!v.k ? 'on' : ''}" aria-pressed="${!v.k}" data-a="${act}" data-k="">Todas</button>${Object.entries(CAT).filter(([k]) => cnt[k]).map(([k, [t, ic]]) => `<button class="nw-chip k-${k} ${v.k === k ? 'on' : ''}" aria-pressed="${v.k === k}" data-a="${act}" data-k="${k}">${ic} ${t} <small>${cnt[k]}</small></button>`).join('')}</div>`; };
  /** Noticias viejas (antes de 0.10.1): se clasifican la primera vez que se muestran */
  const ready = s => { (s.news || []).forEach(n => { if (!n.k) enrich(s, n); }); return s.news || []; };
  const recent = s => { const v = NV[s.id] = NV[s.id] || { k: '', c: '', s: '', n: 40 }, L = s.news, cl = [...new Set(L.flatMap(n => n.c || []))].filter(id => C.club(id)).sort((a, b) => cn(a).localeCompare(cn(b))), ss = [...new Set(L.map(n => String(n.s)))];
    return `${chips(L, v, 'nw-k')}<div class="nw-sel"><label><span>Club</span><select data-c="nw-c" aria-label="Filtrar por club"><option value="">Todos los clubes</option>${cl.map(id => `<option value="${id}" ${v.c === id ? 'selected' : ''}>${esc(cn(id))}</option>`).join('')}</select></label><label><span>Archivo</span><select data-c="nw-s" aria-label="Elegir temporada"><option value="">Todas las temporadas</option>${ss.map(x => `<option value="${esc(x)}" ${v.s === x ? 'selected' : ''}>${+x >= 1000 ? 'Temporada ' + esc(x) : 'Temporada ' + esc(x)}</option>`).join('')}</select></label></div>
      <div class="nw-scroll">${listHTML(L, v, 'nw-more')}</div>`; };
  C.newsHub = s => {
    const L = ready(s); if (!L.length) return `<section class="card nw"><header class="nw-hd"><h2>El Diario</h2><span>${esc(Tn.sysLab(s))}</span></header><p class="nw-emp">Todavía no hay noticias. Arranca la temporada y el diario se llena solo: fichajes, campeones, récords y declaraciones.</p></section>`;
    const F = featured(L, s.year || s.season);
    return `<section class="card nw" id="nw-${s.id}"><header class="nw-hd"><h2>El Diario</h2><span>${esc(Tn.sysLab(s))} · ${esc(phase(s))}</span><small>${L.length} noticias en el archivo</small></header>
      ${F.length ? `<h4 class="nw-k-t">Destacadas</h4><div class="nw-feat n${F.length}">${F.map((n, i) => card(n, i === 0)).join('')}</div>` : ''}
      <h4 class="nw-k-t">Últimas noticias</h4><div class="nw-rec">${recent(s)}</div></section>`;
  };
  const sysNow = () => C.arg && C.arg.sys;
  const redraw = () => { const s = sysNow(), box = s && document.querySelector(`#nw-${s.id} .nw-rec`); if (box) box.innerHTML = recent(s); };
  A['nw-k'] = el => { const s = sysNow(); if (!s) return; Object.assign(NV[s.id], { k: el.dataset.k, n: 40 }); redraw(); };
  I['nw-c'] = el => { const s = sysNow(); if (!s) return; Object.assign(NV[s.id], { c: el.value, n: 40 }); redraw(); };
  I['nw-s'] = el => { const s = sysNow(); if (!s) return; Object.assign(NV[s.id], { s: el.value, n: 40 }); redraw(); };
  A['nw-more'] = () => { const s = sysNow(); if (!s) return; const sc = document.querySelector(`#nw-${s.id} .nw-scroll`), y = sc ? sc.scrollTop : 0; NV[s.id].n += 40; redraw(); const n2 = document.querySelector(`#nw-${s.id} .nw-scroll`); if (n2) n2.scrollTop = y; };
  A['nw-club'] = el => { const id = el.dataset.id; if (!C.club(id)) { C.toast('Ese club ya no existe'); return; } document.querySelectorAll('#modals .ov').forEach(o => C.close(o)); C.go('club', id); };
  A['nw-pl'] = el => { const c = C.club(el.dataset.cid); if (!c) { C.toast('Ese club ya no existe'); return; } document.querySelectorAll('#modals .ov').forEach(o => C.close(o)); C.go('club', c.id); if (c.players.some(p => p.id === el.dataset.pid)) A['pl-stats']({ dataset: { pid: el.dataset.pid } }); else C.toast('Ese jugador solo existe dentro del campeonato libre'); };

  /* ---------- noticias de un club (perfil del club) ---------- */
  A['club-news'] = el => {
    const id = el.dataset.id, c = C.club(id); if (!c) return; const v = { k: '', n: 40 };
    const all = () => C.db.systems.flatMap(s => ready(s).filter(n => n.k === 'decl' ? n.sp && n.sp.cid === id : (n.c || []).includes(id)).map(n => Object.assign({ _sys: s.name }, n)));
    const ov = C.modal('', 'w nw-md'), d = () => { const L = all(), F = filt(L, v), sys = [...new Set(L.map(n => n._sys))]; let last = null, out = '';
      F.slice(0, v.n).forEach(n => { const k = n._sys + '|' + n.s; if (k !== last) { last = k; out += `<li class="nw-sep">${sys.length > 1 ? esc(n._sys) + ' · ' : ''}Temporada ${esc(n.s)}</li>`; } out += row(n); });
      const hist = L.filter(n => n.im >= 4).slice(0, 3);
      $('.md', ov).innerHTML = `<h3 class="nw-mh">${C.crest(c, 34)}<span><small>Noticias</small>${esc(c.name)}</span>${C.xBtn}</h3>
        ${L.length ? `${hist.length ? `<div class="nw-feat n${hist.length} mini">${hist.map(n => card(n, false)).join('')}</div>` : ''}${chips(L, v, 'cn-k')}<div class="nw-scroll">${F.length ? `<ul class="nw-list">${out}</ul>${F.length > v.n ? `<button class="nw-more" data-a="cn-more">Ver más noticias <span class="mut">(${F.length - v.n} más)</span></button>` : ''}` : '<p class="nw-emp">No hay noticias de esta categoría.</p>'}</div>` : `<p class="nw-emp">${esc(c.name)} todavía no apareció en las noticias. Cuando juegue un campeonato libre, acá vas a ver sus fichajes, juveniles, declaraciones, títulos y récords.</p>`}`; }; const { A } = C.local(ov);
    A['cn-k'] = b => { v.k = b.dataset.k; v.n = 40; d(); }; A['cn-more'] = () => { v.n += 40; d(); }; d();
  };

  /* ---------- Configuración › reparto de goles ---------- */
  const mixOf = g => Math.pow(2, (g - 50) / 25), share = g => { const x = Math.pow(mixOf(g), 0.7), del = 63, med = 25 * x, def = 12 * x, t = del + med + def; /* ajustado a lo medido en temporadas simuladas */ return [del / t, med / t, def / t].map(v => Math.round(v * 100)); };
  const gLab = g => g <= 15 ? 'Casi solo los delanteros' : g <= 38 ? 'Delanteros con mucho protagonismo' : g <= 62 ? 'Natural, como en la vida real' : g <= 85 ? 'Medios y defensores con más gol' : 'Goles de todos lados';
  const gBar = g => { const [a, b, c] = share(g); return `<div class="gd-bar" aria-hidden="true"><i style="flex:${a}">DEL ${a}%</i><i style="flex:${b}">MED ${b}%</i><i style="flex:${c}">${c >= 9 ? 'DEF ' : ''}${c}%</i></div>`; };
  C.cfgCards.push(s => { const g = Number.isFinite(s.gdist) ? s.gdist : 50; return `<div class="card"><h3>⚽ Reparto de goles</h3><p class="mut sm-t">Quién convierte al simular. A la izquierda, los goles son casi siempre de los delanteros; a la derecha, medios y defensores convierten mucho más. Los goleadores de cada equipo concentran más goles que antes.</p>
    <label>Reparto: <b id="gd-l">${gLab(g)}</b></label><input type="range" min="0" max="100" value="${g}" data-i="gdist" aria-label="Reparto de goles" list="gd-tk"><datalist id="gd-tk"><option value="50"></option></datalist><div class="gd-ends"><span>Menos</span><button class="sm" data-a="gd-def" ${g === 50 ? 'disabled' : ''}>Natural</button><span>Más</span></div><div id="gd-b">${gBar(g)}</div><p class="mut sm-t" style="margin-top:6px">Reparto aproximado de los goles de una liga completa.</p></div>`; });
  I.gdist = el => { const g = +el.value; set().gdist = g; $('#gd-l').textContent = gLab(g); $('#gd-b').innerHTML = gBar(g); const b = $('[data-a=gd-def]'); if (b) b.disabled = g === 50; C.save(); };
  A['gd-def'] = () => { const i = $('[data-i=gdist]'); if (i) { i.value = 50; I.gdist(i); } };
})(globalThis.CLS);

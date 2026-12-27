/* Torneos y campeonato libre: las reglas están en el motor (rust/motor/src: torneo, avance, tablas, sistema y calendario). Acá quedan los textos y lo que la interfaz arma con ellas */
(function (C) {
  'use strict';
  const E = C.E, H = globalThis.clsMotor.anfitrion, Tn = C.Tourn = {};
  Tn.FORMATS = [
    { id: 'liga', n: 'Liga todos contra todos', i: '🔁', cup: false, d: 'Una o dos ruedas. Tú eliges cuántos participantes.' },
    { id: 'dividida', n: 'Liga dividida', i: '✂️', cup: false, d: 'Fase regular y luego los equipos se dividen: la mitad superior pelea el campeonato.' },
    { id: 'copa', n: 'Copa directa', i: '🏆', cup: true, d: 'Eliminación directa, partido único o ida y vuelta.' },
    { id: 'apcl', n: 'Apertura / Clausura', i: '🌓', cup: false, d: 'Dos torneos cortos, final opcional, tabla anual y de promedios.' },
    { id: 'playoff', n: 'Liga con playoff', i: '🎯', cup: false, d: 'Todos contra todos (1, 2 o 4 zonas) y luego playoffs.' },
    { id: 'champions', n: 'Estilo Champions', i: '⭐', cup: true, d: 'Fase de liga suiza y luego mata-mata.' },
    { id: 'doble', n: 'Doble eliminación', i: '♊', cup: true, d: 'Llave de ganadores, de perdedores y final entre ambos.' },
    { id: 'copagrupos', n: 'Copa con grupos', i: '🗂️', cup: true, d: 'Fase de grupos con sorteo y luego eliminación.' },
    { id: 'gruposliguilla', n: 'Grupos + liguilla', i: '🧮', cup: true, d: 'Grupos y una liguilla final con los mejores.' },
    { id: 'dosgrupos', n: 'Doble fase de grupos', i: '🌐', cup: true, d: 'Grupos, una segunda ronda de grupos con los mejores y, si quieres, mata-mata. Como los mundiales de 1950, 1974 y 1982.' }
  ];
  Tn.isCup = T => (Tn.FORMATS.find(f => f.id === T.cfg.format) || {}).cup;

  /* Lo que el motor le pide a la interfaz: avisos, monedas, diario y los sistemas que todavía viven acá */
  const fn = n => Tn[n] || C[n];
  H.js = (n, ...a) => fn(n)(...a);
  /** Un paso que falla se anota y no corta al resto */
  H.intenta = (n, ...a) => { try { const f = fn(n); return f && f(...a); } catch (e) { console.error(e); } };
  H.plano = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  H.anio = () => new Date().getFullYear();

  C.enMotor(C, 'bigOf');
  C.enMotor(Tn, 'potsOf', 'koName', 'preCount', 'prePairs', 'preDefault', 'prePlan', 'deRounds', 'create', 'splitDouble', 'dePairsOk', 'deDefault', 'pickConfirm', 'dgCfg', 'advOf', 'nextStage', 'orderPairs');
  C.enMotor(Tn, 'bans', 'banRules', 'heal', 'fatigue');
  C.enMotor(Tn, 'table', 'annualTable', 'avgPrev', 'avgTable', 'stageOrder', 'ranking', 'rank', 'leaders', 'mergeStats', 'teamRatings', 'bestXI');
  C.enMotor(Tn, 'apclHonors', 'addTitle', 'trophyOf', 'trophyByKey', 'canPlay', 'find', 'roundMatches', 'nRounds', 'curRound', 'nextMatch', 'prepare', 'nextPower', 'baseMedia', 'sysMedia', 'power', 'setPower', 'dynK', 'compact', 'setOfficial', 'purgeHistory', 'apply', 'playInstant', 'playOut', 'decisive');
  C.enMotor(Tn, 'sysNew', 'sysOf', 'sysLab', 'sysSeason', 'sysSetYear', 'sqOf', 'clubIds', 'sysComp', 'sysStart', 'sysActivate', 'sysConfirmQual', 'sysTourn', 'sysStarted', 'sysReady', 'sysClose', 'syncOut');
  C.enMotor(Tn, 'parsePos', 'posRuns', 'fmtPos', 'clasPos', 'clasAll', 'fixLinks', 'refRank', 'fate', 'seasonMoves', 'mkPromo', 'brKeys', 'compSize', 'calPhases', 'calFix', 'calSpan', 'calLabel', 'calGaps', 'calNew', 'calSeek');

  /** Los mismos campeones agrupados por club: [{ id, labels }] */
  Tn.champGroups = T => Tn.champList(T).reduce((r, x) => { const g = r.find(y => y.id === x.id); if (g) g.labels.push(x.label); else r.push({ id: x.id, labels: [x.label] }); return r; }, []);
  /** ¿Hay que mostrar más de un título (o uno con su etiqueta)? */
  Tn.multiChamp = T => { const G = Tn.champGroups(T); return G.length > 1 || !!(G[0] && (G[0].labels.length > 1 || G[0].labels[0] !== 'Campeón')); };
  /** Campeones que se muestran: en Apertura/Clausura, cada título que cuenta (Apertura, Clausura, final, tabla anual); en la liga con playoff, también el puntero si suma título */
  Tn.champList = T => {
    if (!T.done) return [];
    if (T.cfg.format === 'apcl') { const hs = (T.honors || Tn.apclHonors(T)).filter(h => T.cfg[h.flag] !== false && h.c); if (hs.length) return hs.map(h => ({ label: h.label.replace(/ \(.*\)$/, ''), id: h.c })); }
    const L = [{ label: 'Campeón', id: T.champion }]; if (T.regChamp) L.push({ label: 'Fase regular', id: T.regChamp }); return L;
  };

  /* ---------- Estadísticas de torneo ---------- */
  /** Rankings de jugadores. v = valor, col = encabezado de la columna */
  Tn.STATS = [
    { k: 'goles', n: 'Goleadores', ic: '⚽', col: 'Goles', v: s => s.g },
    { k: 'asist', n: 'Asistidores', ic: '🅰️', col: 'Asist.', v: s => s.a },
    { k: 'ga', n: 'Goles + asistencias', ic: '⚡', col: 'G+A', v: s => s.g + s.a },
    { k: 'def', n: 'Mejores defensores', ic: '🛡️', col: 'Pts. def.', v: s => Math.round(s.def * 10) / 10 },
    { k: 'vallas', n: 'Vallas invictas', ic: '🧤', col: 'Vallas', v: s => s.cs },
    { k: 'penat', n: 'Penales atajados', ic: '🙌', col: 'Pen. ataj.', v: s => s.pa || 0 },
    { k: 'mvps', n: 'MVPs', ic: '⭐', col: 'MVP', v: s => s.mvp }
  ];
  Tn.avgRt = s => s.rn ? s.rt / s.rn : 0;
  Tn.TARGETS = { champion: 'Campeón', runner: 'Subcampeón', semi: 'Semifinalista', quarter: 'Cuartofinalista', r16: 'Octavos de final', out: 'Fase de grupos / último puesto' };

  /* ---------- Campeonato libre ---------- */
  /* x (opcional): datos para el diario (C.newsMeta): { k: 'champ', T } · { p, cid } · { ss: temporada, w: momento } */
  Tn.news = (s, txt, ic, x) => { const m = /^(\p{Extended_Pictographic}\uFE0F?)\s+/u.exec(txt); if (m) { ic = m[1]; txt = txt.slice(m[0].length); } const n = { s: s.year || s.season, t: ic || '📰', txt };
    if (C.newsMeta) try { C.newsMeta(s, n, x); } catch (e) { console.error(e); } const then = n._then; delete n._then; s.news = s.news || []; if (C.newsKeep && !C.newsKeep(n)) return; s.news.unshift(n);
    if (C.newsPrune) C.newsPrune(s); else if (s.news.length > 300) s.news.length = 300; if (then) try { then(); } catch (e) { console.error(e); } };
  /** Tablas que puede mirar un vínculo cuando la competición es Apertura / Clausura */
  Tn.REFS = [['', 'Lo que defina el torneo'], ['ap', 'Apertura'], ['cl', 'Clausura'], ['an', 'Tabla anual'], ['av', 'Promedios']];
  /** Puestos que ocupa cada vínculo entre divisiones: Map(vínculo → { U: puestos de la superior, L: puestos de la inferior }) */
  Tn.posMap = s => new Map(E('posMap', s).map(([l, U, L]) => [l, { U, L }]));
  /** Descensos, ascensos y reducidos con las tablas de este momento. Z reparte lo que queda: prom(l) = cruces, up(l) y low(l) = clubes todavía sin destino */
  Tn.direct = s => { const { gone, D } = E('direct', s), z = f => l => E(f, s, gone, l); return { D, Z: { prom: z('z_prom'), up: z('z_up'), low: z('z_low') } }; };
  /** Situación de un tramo del calendario. nm.ok(M) = si un partido de esa fecha entra en el tramo */
  Tn.calState = (s, e) => { const x = E('calState', s, e), o = x.nm && x.nm.ok; if (o) x.nm.ok = o.ids ? M => o.ids.includes(M.node) : M => M.g === o.g; return x; };
})(globalThis.CLS);

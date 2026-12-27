// Los mismos torneos, de principio a fin, con el motor de la 1.0.7 y con el de Rust: sorteos, partidos, tablas, llaves, campeones y estadísticas tienen que ser idénticos.
// Uso: node tests/torneos.mjs [cantidad] [formato]    DESDE=n empieza en otra semilla
import { abre, viejo, nuevo, dif, mulberry, SIN_SANCIONES } from './entorno.mjs';
const N = +process.argv[2] || 200, D = +process.env.DESDE || 0, solo = process.argv[3], A = await abre(viejo()), B = await abre(nuevo(), { motor: true }); let mal = 0, n = 0;
const falla = (q, d) => { mal++; if (mal < 12) console.log('✗', q, '\n   ', d); return false; };
const mira = (q, f) => { n++; const [a, b] = [A, B].map(e => { try { return { v: f(e.C, e) }; } catch (x) { return { error: x.message, stack: x.stack.split('\n').slice(0, 7).join('\n') }; } });
  if (a.error || b.error) return a.error && b.error ? null : falla(q, a.error ? 'solo falla la 1.0.7: ' + a.stack : 'solo falla la nueva: ' + b.stack); const d = dif(a.v, b.v, ''); return d ? falla(q, d) : true; };
for (const e of [A, B]) { e.C.setDB(null); e.C.db.set.noInj = true; e.semilla(7); for (const l of ['arg', 'esp', 'bra', 'fra']) e.C.importLeague(l); }
const FMT = ['liga', 'dividida', 'copa', 'apcl', 'playoff', 'champions', 'doble', 'copagrupos', 'gruposliguilla', 'dosgrupos'].filter(f => !solo || f === solo), hechos = {};
/** Configuración al azar, la misma para los dos */
function config(i, C) {
  const r = mulberry(5000 + i), u = l => l[Math.floor(r() * l.length)], si = p => r() < p, f = FMT[i % FMT.length], L = C.db.clubs.map(c => c.id); let n = u({ copa: [2, 3, 4, 5, 6, 7, 8, 8, 11, 16, 16, 20, 32], champions: [6, 8, 10, 12, 16, 24, 36], doble: [4, 5, 6, 7, 8, 11, 16], dosgrupos: [8, 12, 13, 16, 20], copagrupos: [6, 8, 9, 12, 16, 20], gruposliguilla: [6, 8, 12, 16] }[f] || [4, 5, 6, 8, 10, 13]);
  const te = []; while (te.length < n) { const x = u(L); if (!te.includes(x)) te.push(x); }
  const c = { format: f, name: 'Torneo ' + f + ' ' + i % 3, teams: te, season: 2024 + i % 5, double: si(0.4), koLegs: u([1, 2]), finalLegs: u([1, 1, 2]), finalNeutral: si(0.5), prelim: u(['random', 'worst', 'fewest', 'worstcat', 'manual']), dynamic: si(0.5), linkTrophy: si(0.6), sameCat: si(0.3), liveDraw: si(0.2), imp: u([undefined, 1, 5, 9]), ...SIN_SANCIONES };
  const map = k => Object.fromEntries(te.map((x, j) => [x, j % k]));
  if (f === 'dividida') Object.assign(c, { carry: u(['full', 'half', 'none']), double2: u([undefined, true, false]) });
  if (f === 'copa') { c.seeded = u([true, false, 'order', 'manual', 'cross']); c.catDraw = u([undefined, 'avoid', 'same']); if (c.seeded === 'manual') c.manualPairs = te.reduce((p, x, j) => (j % 2 ? p[p.length - 1].push(x) : p.push([x]), p), []); if (c.seeded === 'cross') c.xsrc = [te.slice(0, n / 2), te.slice(n / 2)]; if (c.prelim === 'manual' && si(0.6)) c.prePairs = C.Tourn.preDefault(te).map(p => p.slice().reverse()); }
  if (f === 'apcl') Object.assign(c, { apFinal: si(0.7), apSame: u(['annual', 'direct']), relBase: u(['avg', 'annual']), titleAp: si(0.8), titleCl: si(0.8), titleAnnual: si(0.4), titleFinal: true });
  if (f === 'playoff') { c.zones = n >= 8 ? u([1, 2, 4]) : 1; c.qual = u([2, 4, 4, 6].filter(x => x <= n)); c.poPair = u(['pos', 'random', 'manual', undefined]); c.poTitle = si(0.4); c.koVenue = u([undefined, 'best', 'neutral']); c.zoneDraw = u(['balanced', 'random', 'manual']); if (c.zoneDraw === 'manual') c.zoneManual = map(c.zones); }
  if (f === 'champions') { c.swissM = u([4, 5, 6, 8]); c.swissPots = u([0, 2, 4, 4]); c.qual = u([4, 6, 8, 12].filter(x => x <= n)); }
  if (f === 'doble') { c.deDraw = u(['level', 'random', 'hist', 'manual']); if (c.deDraw === 'manual') c.dePairs = C.Tourn.deDefault(te).reverse(); }
  if (/grupos/.test(f)) { c.draw = u(['pots', 'random', 'manual']); c.koPair = u(['cross', 'random', 'seed', undefined]); c.double2 = si(0.4); }
  if (f === 'copagrupos' || f === 'gruposliguilla') { c.groups = u([2, 2, 3, 4].filter(x => n / x >= 2)); if (si(0.3)) c.groupSize = u([3, 4]); if (si(0.4)) c.qualTotal = Math.max(c.groups * 2, u([4, 6, 8].filter(x => x <= n))); else { c.advFirst = u([1, 2]); c.advThirds = c.advFirst === 2 ? u([0, 1]) : u([0, 2]) % c.groups; } if (c.draw === 'manual') c.groupManual = map(c.groups); }
  if (f === 'dosgrupos') { c.g1 = u([undefined, 2, 3, 4]); c.g2 = u([undefined, 1, 2]); c.q1 = u([undefined, 6, 8]); c.q2 = u([undefined, 0, 2, 4]); if (c.draw === 'manual') c.groupManual = map(c.g1 || 2); }
  if (/grupos|playoff/.test(f) || f === 'copa') c.potsManualOn = false; if ((c.draw === 'pots' || f === 'champions') && si(0.3)) { c.potsManualOn = true; c.potsManual = Object.fromEntries(te.map((x, j) => [x, 1 + j % 4])); } return c;
}
const vista = (C, T) => { const Tn = C.Tourn, st = T.stages[T.si], g = st.groups ? st.groups.map((_, i) => Tn.table(st, i)) : null; return { tablas: g || Tn.table(st), orden: Tn.stageOrder(st), rk: Tn.ranking(T), def: Tn.decisive(T).map(m => m.id), av: Tn.progress(T), ronda: Tn.curRound(T, st), nr: Tn.nRounds(st), sig: (Tn.nextMatch(T) || {}).ri, pasan: g && Tn.advOf(T, st), refs: ['', 'ap', 'cl', 'an', 'av'].map(r => Tn.refRank(T, r, r === '')) }; };
for (let i = D; i < D + N && mal < 12; i++) {
  const q = i + ' ' + FMT[i % FMT.length], r = mulberry(i), jugar = []; for (let k = 0; k < 400; k++) jugar.push(r());
  for (const e of [A, B]) { e.semilla(1e5 + i); e.T = null; const te = config(i, e.C).teams, s = e.C.db.set; e.C.db.bless = i % 4 === 0 ? [{ id: 'b' + i, cid: te[0], target: ['champion', 'runner', 'semi', 'out', 'quarter'][i % 5], pos: i % 8 === 0 ? [1, 3, 'last'][i % 3] : null, left: 2 }, ...(i % 12 === 0 ? [{ id: 'c' + i, cid: te[1], target: 'champion', pos: null, left: 1 }] : [])] : []; s.dynK = i % 3 ? undefined : i % 101; s.dynCap = i % 5 ? undefined : 20; }
  if (!mira(q + ': crear', (C, e) => { e.T = null; const c = config(i, C), T = C.Tourn.create(c); C.db.tourns.push(T); e.T = T; return [c, T]; })) continue; hechos[FMT[i % FMT.length]] = (hechos[FMT[i % FMT.length]] || 0) + 1;
  let ok = true;
  for (let k = 0; ok && !A.T.done && k < 1000; k++) {
    if (A.T.stages[A.T.si].pick) { ok = mira(q + ': cruces a mano', (C, e) => { const T = e.T, st = T.stages[T.si], p = st.rounds[0].ties.map(t => [t.b, t.a]); C.Tourn.pickConfirm(T, st, p, true); C.Tourn.pickConfirm(T, T.stages[T.si], p); return T; }); continue; }
    const f = (C, e) => { const Tn = C.Tourn, nm = Tn.nextMatch(e.T); if (!nm) return 'sin partido'; const sm = Tn.playInstant(e.T, nm.st, nm.M); return [nm.ri, nm.M, sm]; };
    if (jugar[k % 400] < 0.06) ok = mira(q + ': vista ' + k, (C, e) => vista(C, e.T)); ok = ok && mira(q + ': partido ' + k, f); if (ok && A.C.Tourn.nextMatch(A.T) === null && !A.T.done && !A.T.stages[A.T.si].pick) { falla(q, 'el torneo quedó trabado'); break; }
  }
  if (ok) mira(q + ': final', (C, e) => { const Tn = C.Tourn, T = e.T; return { T, v: vista(C, T), lid: Tn.leaders(T, 8), rank: Tn.rank(T.stats, 'ga').length, once: Tn.bestXI(T), rat: Tn.teamRatings(T, T.stages), prom: Tn.avgTable(T), hon: Tn.apclHonors(T), tro: [Tn.trophyOf(T), Tn.trophyByKey(T.key)], sig: Tn.nextPower(T), pot: Tn.potsOf(T.teams, 3, T.cfg), ch: Tn.champList(T) }; });
  if (ok && i % 7 === 0) mira(q + ': historial', (C, e) => { C.Tourn.setOfficial(e.T, false); C.Tourn.setPower(e.T, e.T.teams[0], 61.27); const x = C.Tourn.power(e.T, e.T.teams[0]); if (i % 2) C.Tourn.setOfficial(e.T, true); else C.Tourn.purgeHistory(e.T); return [x, C.db.h2h, C.Tourn.mergeStats(C.db.tourns.slice(-4).map(T => ({ name: T.name, stats: T.stats }))), C.Tourn.allTimeTable(C.db.tourns.filter(T => T.key === e.T.key))]; });
  if (ok) mira(q + ': azar', (C, e) => e.eval('Math.random()')); else for (const e of [A, B]) e.C.db.tourns.pop();
  if (i % 40 === 39) { mira('partida entera ' + i, C => C.db); for (const e of [A, B]) e.C.db.tourns.splice(0, e.C.db.tourns.length - 8); }
}
mira('partida entera', C => C.db); console.log(mal ? `✗ ${mal} diferencias en ${n} comparaciones` : `✓ ${n} comparaciones iguales`, JSON.stringify(hechos)); process.exit(mal ? 1 : 0);

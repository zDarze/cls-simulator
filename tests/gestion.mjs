// Compara con la 1.0.7 lo que no pasa por una temporada: sorteos internacionales, cantera, valores, edades y gestión a mano.   Uso: node tests/gestion.mjs [cantidad]
import { abre, viejo, nuevo, dif, mulberry } from './entorno.mjs';
const N = +process.argv[2] || 40, A = await abre(viejo()), B = await abre(nuevo(), { motor: true }); let mal = 0, n = 0;
const mira = (q, f) => { n++; const [a, b] = [A, B].map((e, i) => { try { return { v: f(e.C, e, !i) }; } catch (x) { return { error: x.stack.split('\n').slice(0, 5).join('\n') }; } }); const d = a.error || b.error ? (a.error || '') + '\n' + (b.error || '') : dif(a.v, b.v); if (d && mal++ < 8) console.log('✗', q, d); };
for (const e of [A, B]) { e.C.save = e.C.toast = () => { }; e.C.setDB(null); e.semilla(7); for (const l of ['arg', 'esp', 'bra']) e.C.importLeague(l); }
for (let i = 0; i < N; i++) {
  for (const e of [A, B]) e.semilla(5e5 + i); const r = mulberry(i), L = A.C.db.clubs.map((c, k) => k).sort(() => r() - 0.5), P = C => L.map(k => C.db.clubs[k].id), azar = (C, e) => e.eval('Math.random()');
  // ligas inventadas de distinto tamaño, a veces enlazadas
  const nl = 5 + i % 9, liga = C => { C.db.clubs.forEach((c, k) => { c.catId = 'L' + k % nl; }); return { links: i % 3 ? [] : [{ id: 'E', cats: ['L0', 'L1'] }], q: {} }; };
  mira(i + ' bombos', C => C.intlDraw.autoPots(liga(C), i % 2 ? 'dione' : 'intan', P(C).slice(0, i % 2 ? 32 : 20))); mira(i + ' fase de liga', C => { const p = P(C).slice(0, 16 + 4 * (i % 3)), z = p.length / 4; return C.intlDraw.swissDraw(liga(C), [0, 1, 2, 3].map(k => p.slice(k * z, k * z + z)), i % 4 === 0); });
  mira(i + ' grupos', C => { const p = P(C).slice(0, 32), d = { groups: Array.from({ length: 8 }, () => []), pots: [0, 1, 2, 3].map(k => p.slice(k * 8, k * 8 + 8)), relax: i % 5 === 0 }, s = liga(C); d.pots.forEach((b, k) => b.forEach(id => d.groups[C.intlDraw.groupFor(s, d, id, k)].push(id))); return d; });
  mira(i + ' valores', C => { const c = C.club(P(C)[i % 60]); return c.players.map(p => [C.potOf(p), C.pValue(p), C.pValue(p, c), C.pSal(p), C.ctrOf(p), C.money(C.pValue(p)), C.isVet(p)]); }); mira(i + ' plata', C => [0, 999, 1500, 1e6, 3.05e6, 1.25e6, 9.95e7, 1.005e9, -2.35e6].map(C.money));
  mira(i + ' edad', C => { const c = C.club(P(C)[i % 60 + 1]); const v = c.players.map(p => C.agePlayer(p)); return [v, c]; }); mira(i + ' renovar', C => { const c = C.club(P(C)[i % 60 + 1]); c.players.slice(0, 5).forEach(p => { p.age = 36; }); C.askVetIdols = () => { }; return [C.refreshSquadVets(c), c]; });
  mira(i + ' gestión', C => {
    const Tn = C.Tourn, s = Tn.sysNew('S' + i), ids = P(C).slice(0, 12); s.eco = i % 3 > 0; s.market = true; s.figs = false; Tn.sysComp(s, { name: 'Liga', teams: ids, cfg: { format: 'liga' } }); C.db.systems = [s]; Tn.ecoSeed(s); Tn.sysStart(s); const o = [Tn.calibrate(s), Tn.divs(s), Tn.sizeMap(s)];
    Tn.mktGen(s); o.push(JSON.parse(JSON.stringify(s.mkt))); Tn.mktAuto(s, x => x.pid.length % 2 === 0); Tn.mktAuto(s, () => true); o.push(Tn.mktConfirm(s)); if (s.eco) for (const id of ids) o.push(Tn.invest(s, id, true), Tn.hireScout(s, id, true), Tn.academyBoost(s, id), Tn.income(s, id), Tn.spend(s, id), Tn.budget(s, id)); if (s.eco) { s.bank = ids.slice(0, 3); C.askBankrupt(s, true); }
    o.push(ids.map(id => Tn.budget(s, id)), Tn.retireList(s)); if (i % 2) Tn.retireList(s).slice(0, 3).forEach(x => Tn.retire(s, x.id, x.p)); s.coachAuto = true; Tn.closeStaff(s); return [o, s]; });
  mira(i + ' partida', C => [C.db.clubs, C.db.systems]); mira(i + ' azar', azar);
}
console.log(mal ? `✗ ${mal} diferencias en ${n}` : `✓ ${n} comparaciones iguales`); process.exit(mal ? 1 : 0);

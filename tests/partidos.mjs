// Los mismos partidos con el motor de la 1.0.7 y con el de Rust, con el mismo azar: tienen que dar exactamente lo mismo.
import { abre, viejo, nuevo, dif } from './entorno.mjs';
const N = +process.argv[2] || 1500, A = await abre(viejo()), B = await abre(nuevo(), { motor: true }); let mal = 0, n = 0, fallas = 0;
const los2 = f => { let r = [A, B].map(e => { try { return f(e.C, e); } catch (x) { return { error: x.message, stack: x.stack }; } }); return r; };
const mira = (q, f) => { n++; const [a, b] = los2(f), d = a?.error ? (b?.error ? null : 'la 1.0.7 falla: ' + a.stack) : b?.error ? b.stack : dif(a, b, ''); if (a?.error && !d) fallas++; if (d) { if (mal++ < 14) console.log('✗', q, '\n   ', d); } return a; };
let fallas0 = 0;
const azar = q => fallas0 !== fallas ? (fallas0 = fallas) : mira(q + ' (azar)', (C, e) => e.eval('Math.random()'));
for (const e of [A, B]) { e.C.setDB(null); e.semilla(7); }
for (const l of ['arg', 'esp', 'bra', 'fra', 'ger']) mira('importLeague ' + l, C => { C.importLeague(l); return C.db; }); azar('ligas');
/* las nacionalidades de la 1.0.7: las que se agregaron después no existen allá */
mira('nombres', C => Object.keys(A.C.COUNTRIES).flatMap(k => Array.from({ length: 60 }, () => C.nameFor(k)))); azar('nombres');
mira('medias', C => C.db.clubs.slice(0, 40).map((c, i) => { C.forceMedia(c, 40 + i); return c.players.map(p => p.ovr); })); azar('medias');
mira('plan del técnico', C => C.db.clubs.map(c => C.coachPlan(c))); azar('plan');
const climas = ['soleado', 'ventoso', 'despejado', 'nublado', 'lluvioso', 'nevado'];
const D = +process.env.DESDE || 0;
for (let i = D; i < D + N; i++) { for (const e of [A, B]) e.semilla(1000 + i);
  const f = C => { const L = C.db.clubs, h = L[i * 7 % L.length], a = L[(i * 13 + 5) % L.length]; if (h === a) return null; Object.assign(C.db.set, { gdist: i % 101, cardF: i % 5 === 0 ? 3 : undefined, injF: i % 7 === 0 ? 3 : undefined, g2: i % 3 === 0 }); h.autoSubs = i % 4 !== 0;
    const S = C.prepareSetup(h, a, { kind: ['home', 'away', 'neutral'][i % 3], weather: i % 2 ? climas[i % 6] : undefined, ref: i % 5 === 0 ? 'r10' : undefined, susp: i % 2 === 0, ctx: { needWinner: i % 3 === 0, agg: i % 6 === 0 ? { h: i % 3, a: 1 } : undefined, golden: i % 9 === 0, decider: i % 4 === 0, final: i % 8 === 0, onlyPens: i % 50 === 0, et: i % 12 === 0 ? false : undefined } });
    S.real = i % 101; S.rare = i % 10 === 0 ? 300 : 1; if (i % 11 === 0) S.force = { h: 'win', a: null }; if (i % 23 === 0) S.force = { h: null, a: 'lose' }; if (i % 37 === 0) S.forceStop = true; if (i % 31 === 0) S.forceGoal = ['cabeza', 'chilena', 'olimpico', 'encontra', 'tirolibre'][i % 5];
    if (i % 2) return [S, C.quickSim(S)];
    /* en vivo: relato completo, con cambios a mano en el medio */
    const m = new C.Match(S), ps = []; let k = 0; if (i % 8 === 0) m.swapBefore('h', m.T.h.xi[3].id, m.T.h.bench[2].id); while (!m.done && k++ < 400) { if (m.suspended) m.resume(); const o = m.next(); ps.push([o.pause, o.done, o.evs.length]); if (k === 30 && m.T.a.bench.length) m.manualSub('a', m.T.a.xi[2].id, m.T.a.bench[0].id); if (k === 40) m.setAttitude('h', 'presion'); if (k === 45) m.setFormation('a', '5-3-2'); if (k === 50) m.swapSlots('h', 1, 5); }
    const t = s => { const T = m.T[s]; return { xi: T.xi.map(p => ({ ...p, gone: undefined, loss: undefined })), out: T.out.map(p => p.id), bench: T.bench.map(p => p.id), st: T.st, y: T.y, r: T.r, capId: T.capId, form: T.form, att: T.att, subs: T.subs, startSl: T.startSl }; };
    return { ps, log: m.log, h: t('h'), a: t('a'), r: m.summary(), pk: m.pk && { h: m.pk.h, a: m.pk.a }, sc: m.sc, mm: m.mm }; };
  mira('partido ' + i, f); azar('partido ' + i); if (mal > 8) break; }
if (process.argv[3]) for (const [q, e] of [['1.0.7', A], ['Rust', B]]) { const L = e.C.db.clubs, S = e.C.prepareSetup(L[0], L[1], {}); const t = performance.now(); for (let i = 0; i < 2000; i++) e.C.quickSim(S); console.log(q, ((performance.now() - t) / 2000).toFixed(3), 'ms por partido'); }
console.log(mal ? `${mal} diferencias en ${n} comparaciones` : `✓ ${n} comparaciones iguales` + (fallas ? ` (en ${fallas} fallan los dos igual)` : '')); process.exit(mal ? 1 : 0);

// Opciones de configuración de la 1.0.9: cada una cambia de verdad lo que promete, y en 50% nada cambia (eso lo cuidan las comparaciones con la 1.0.7).   Uso: node tests/ajustes.mjs
import assert from 'node:assert/strict'; import { abre, nuevo } from './entorno.mjs';
const e = await abre(nuevo(), { motor: true }), C = e.C, Tn = C.Tourn, suma = l => l.reduce((a, b) => a + b, 0), media = l => suma(l) / l.length; C.save = C.toast = () => { }; C.setDB(null); e.semilla(7); for (const l of ['arg', 'esp', 'bra']) C.importLeague(l); Tn.infra = (...a) => C.E('infra', ...a);
const base = JSON.stringify(C.db), con = (o, f) => { C.setDB(JSON.parse(base)); Object.assign(C.db.set, o); e.semilla(5); return f(); }, pon = []; const mira = (n, bajo, alto) => { pon.push(`${n}: ${bajo.toFixed(2)} → ${alto.toFixed(2)}`); assert.ok(alto > bajo, pon.at(-1)); };

/* ---- partidos: los mismos clubes con cada ajuste en 0 y en 100 ---- */
const juega = (o, weather, sorp, n = 700) => con(o, () => { const L = C.db.clubs, t = { local: 0, f: 0, r: 0, g: 0, mejor: 0 }; for (let i = 0; i < n; i++) { const h = L[i % 40], a = L[(i % 40 + 1 + i % 17) % 40], x = C.prepareSetup(h, a, { kind: 'home', noMom: true }); if (weather) x.weather = weather; if (sorp != null) x.sorp = sorp; const r = C.quickSim(x), d = r.hg - r.ag, m = C.clubMedia(h) - C.clubMedia(a); t.local += Math.sign(d); t.g += r.hg + r.ag; t.f += r.stats.h.fouls + r.stats.a.fouls; t.r += r.stats.h.r + r.stats.a.r; if (m) t.mejor += Math.sign(d * m); } return t; });
{ const a = juega({ homeK: 0 }), b = juega({ homeK: 100 }); mira('localía', a.local, b.local); }
{ const a = juega({ refK: 0 }), b = juega({ refK: 100 }); mira('árbitro, faltas', a.f, b.f); mira('árbitro, rojas', a.r, b.r); }
{ const a = juega({ weaK: 100 }, 'nevado'), b = juega({ weaK: 0 }, 'nevado'); mira('clima, goles con nieve', a.g, b.g); assert.deepEqual(juega({ weaK: 0 }, 'nublado', null, 40), juega({ weaK: 100 }, 'nublado', null, 40), 'sin mal tiempo el clima no cambia nada'); }
mira('campeones, gana el mejor', juega({}, null, 2).mejor, juega({}, null, 0).mejor);

/* ---- temporadas: el mismo sistema con economía ---- */
const sistema = () => { const s = Tn.sysNew('S'); Object.assign(s, { eco: true, market: true, dynamic: true, autoAcad: true, figs: true }); Tn.sysComp(s, { name: 'Liga', teams: C.db.clubs.slice(0, 20).map(c => c.id), cfg: { format: 'liga', double: true } }); C.db.systems = [s]; Tn.ecoSeed(s); Tn.sysStart(s); return s; }, ids = s => Tn.clubIds(s);
const chicos = o => con(o, () => { const s = sistema(); let n = 0, p = []; ids(s).forEach(id => { const c = C.club(id), a = C.E('acadOf', c); a.youth = []; C.E('fillAcad', c, a); n += a.youth.length; p.push(...a.youth.map(x => x.pot)); }); return { n, p: media(p) }; });
mira('juveniles, cantidad', chicos({ youthN: 0 }).n, chicos({ youthN: 50 }).n); mira('juveniles, cantidad', chicos({ youthN: 50 }).n, chicos({ youthN: 100 }).n); mira('juveniles, calidad', chicos({ youthQ: 0 }).p, chicos({ youthQ: 100 }).p); assert.equal(con({ youthN: 100 }, () => Tn.acadMax()), 28);
const ofertas = o => con(o, () => { const s = sistema(); Tn.mktGen(s); const n = s.mkt.offers.length; Tn.mktAuto(s); return { n, a: s.mkt.offers.filter(x => x.st === 'a').length / (n || 1) }; });
{ const [a, b, c] = [0, 50, 100].map(mktK => ofertas({ mktK })); assert.equal(a.n, 0); mira('mercado, ofertas', b.n, c.n); mira('mercado, aceptadas', ofertas({ mktK: 10 }).a, c.a); }
const obras = infraK => con({ infraK }, () => { const s = sistema(), v = () => ids(s).map(id => C.club(id).stadium.cap), a = v(); for (let i = 0; i < 12; i++) Tn.infra(s); const b = v(); assert.ok(b.every(x => x >= 1000 && x <= 125000 && Number.isInteger(x))); return { n: a.filter((x, i) => x !== b[i]).length, t: (s.news || []).filter(n => /Obras terminadas|Deterioro/.test(n.txt)).length }; });
{ const [a, b, c] = [0, 50, 100].map(obras); assert.deepEqual(a, { n: 0, t: 0 }); assert.ok(b.n > 0, 'con el valor por defecto los estadios evolucionan'); mira('infraestructura, obras', b.t, c.t); }
const plata = popK => con({ popK }, () => { const s = sistema(), L = ids(s), T = Tn.sysTourn(s, s.comps[0].id); L.forEach((id, i) => { C.club(id).members = i < 5 ? 200000 : 5000; }); T.rank = L.slice(); Tn.ecoPre(s); const y = id => { const i = C.club(id).eco.last.i; return i['Abonos y cuota de socios'] / i['Entradas']; }; return media(L.slice(0, 5).map(y)) / media(L.slice(5).map(y)); });
mira('popularidad, ingresos de los grandes', plata(0), plata(100));

/* ---- temporadas enteras con todo al mínimo y al máximo: no se rompe nada ---- */
const K = ['homeK', 'refK', 'weaK', 'youthN', 'youthQ', 'infraK', 'mktK', 'varK', 'popK', 'newsK'], todo = (v, o) => con({ ...Object.fromEntries(K.map(k => [k, v])), ...o }, () => { const s = sistema(); for (let y = 0; y < 2; y++) { for (const _ of Tn.seasonRun(s)); assert.ok(Tn.sysTourn(s, s.comps[0].id).done, "la temporada termina"); Tn.mktGen(s); Tn.mktAuto(s); Tn.mktConfirm(s); Tn.sysClose(s); Tn.sysStart(s); } assert.ok(!/null,"ovr"|NaN/.test(JSON.stringify(s.sq))); Object.values(s.sq).forEach(q => { assert.ok(q.players.length >= 15 && q.starters.length === 11); q.players.forEach(p => assert.ok(p.ovr >= 1 && p.ovr <= 99)); }); return s; });
{ const a = todo(0), b = todo(100); mira('noticias', a.news.length, b.news.length); assert.ok(a.news.every(n => n.im >= 3), 'en 0% solo salen las importantes'); }

/* ---- ambiente, sonidos y copias ---- */
{ const m = (o, t, h, a) => ({ ctx: o, sc: { h, a }, mm: t, att: { tot: 30000, cap: 40000 } }); mira('ambiente', C.crowdHeat(m({}, 30, 4, 0)), C.crowdHeat(m({ classic: 5, final: true }, 85, 1, 1))); assert.ok(C.crowdHeat(m({}, 10, 0, 0), true) > C.crowdHeat(m({}, 10, 0, 0))); assert.equal(C.crowdHeat(null), 0); }
con({ mu: { goal: true, notif: false } }, () => { assert.deepEqual(['goal', 'whistle', 'notif'].map(C.sndOff), [true, false, false]); }); con({}, () => { assert.ok(C.sndOff('notif') && !C.sndOff('card')); assert.equal(C.bakKeep(), 4); });
const debe = (bakF, a, b) => con({ bakF }, () => C.bakDue(a, b)), h = '20261231230000-dia';
assert.deepEqual([debe('dia', h, '20261231235900'), debe('dia', h, '20270101000100'), debe('hora', h, '20261231235900'), debe('hora', h, '20270101000000'), debe('3d', h, '20270102230000'), debe('3d', h, '20270103000000'), debe('sem', h, '20270106235900'), debe('sem', h, '20270107000000'), debe('no', '', h), debe('dia', '', h)], [false, true, false, true, false, true, false, true, false, true]);
con({ bakN: 9 }, () => assert.equal(C.bakKeep(), 9)); con({ bakN: 999 }, () => assert.equal(C.bakKeep(), 20)); con({ homeK: 'x' }, () => assert.equal(C.aj('homeK'), 1)); con({ homeK: 500 }, () => assert.equal(C.aj('homeK'), 2));
console.log('✓ ajustes: ' + pon.join(' · '));

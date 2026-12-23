// Novedades de la 1.0.9 en clubes e historiales: títulos de Apertura y Clausura, limpiar y visualizar historial, fusionar categorías y mover etiquetas.
import assert from 'node:assert/strict'; import { abre, nuevo } from './entorno.mjs';
const { C, semilla } = await abre(nuevo(), { motor: true }), Tn = C.Tourn; C.save = C.toast = () => { }; C.setDB(null); C.importLeague('arg'); C.importLeague('esp'); semilla(5);
const [arg, esp] = ['arg', 'esp'].map((_, i) => C.db.cats.filter(k => C.db.clubs.some(c => c.catId === k.id))[i]), de = k => C.db.clubs.filter(c => c.catId === k.id), ids = de(arg).slice(0, 6).map(c => c.id); C.db.clubs.forEach(c => { c.trophies = []; });

/* títulos: cada casilla marcada suma en el palmarés y en el contador, también si se cambia con la temporada empezada */
const s = Tn.sysNew('Prueba'), c = Tn.sysComp(s, { name: 'Liga' }); c.cfg = { format: 'apcl', double: false, apSame: 'award', apFinal: true, titleAp: false, titleCl: false, titleAnnual: false, titleFinal: true }; c.teams = ids.slice(); C.db.systems.push(s);
Tn.sysStart(s); c.cfg.titleAp = c.cfg.titleCl = true; const T = Tn.sysTourn(s, c.id); Tn.playOut(T); Tn.sysClose(s);
const espera = {}; T.honors.filter(h => h.flag !== 'titleAnnual').forEach(h => { espera[h.c] = (espera[h.c] || 0) + 1; }); assert.equal(Object.values(espera).reduce((a, b) => a + b), 3);
for (const id of ids) { assert.equal(C.club(id).trophies.reduce((a, t) => a + t.n, 0), espera[id] || 0, 'palmarés'); assert.equal((Tn.titleCount(s).find(r => r.id === id) || { tot: 0 }).tot, espera[id] || 0, 'contador'); }
c.cfg.titleAp = false; assert.equal(Tn.titleCount(s).reduce((a, r) => a + r.tot, 0), 2);

/* historial entre dos clubes: torneo + amistosos con resumen + los que solo quedaron en el registro */
const [a, b, x] = ids, enT = T.stages.reduce((n, st) => n + Object.values(st.M).filter(m => m.r && [m.h, m.a].includes(a) && [m.h, m.a].includes(b)).length, 0), am = () => { const sm = C.quickSim(C.prepareSetup(C.club(a), C.club(b), {})); C.h2hAdd(a, b, 'f', sm.hg, sm.ag); C.logMatch(sm, 'Amistoso', '2026'); return sm; };
am(); C.logFriendly(am(), 'Amistoso'); let L = C.matchesOf(a, b); assert.equal(L.length, enT + 2); assert.equal(L.filter(m => m.of).length, enT); assert.equal(L.filter(m => m.r.stats || m.r.mvp).length, enT + 1); assert.equal(L.at(-1).r.z, 1);
const otros = C.matchesOf(b, x).length; assert(otros > 0); C.wipeHistory((p, q) => p === a || q === a); assert.equal(C.matchesOf(a, b).length, 0); assert.equal(C.matchesOf(b, x).length, otros);
assert(!Object.keys(C.db.h2h).some(k => k.split('|').includes(a))); assert(!C.mlog().form[a].length && !C.mlog().form[b].some(m => m[1] === a)); assert(!T.hlog.some(m => m[0] === a || m[1] === a)); assert(Object.keys(C.db.h2h).length);

/* etiquetas y categorías */
const t = arg.tags[0], sec = { id: 'z1', name: 'Zona A', icon: '🏷️' }; arg.tags2 = [sec]; ids.forEach(i => { C.club(i).tagId2 = 'z1'; }); c.tagLink = { catId: arg.id, tagId: t.id, tagId2: 'z1' }; const nE = de(esp).length, nT = de(arg).filter(k => k.tagId === t.id).length;
C.moveTag(arg, t.id, esp, true); assert.equal(de(esp).length, nE + nT); assert(C.db.clubs.every(k => !k.tagId || C.tag(k.catId, k.tagId))); const cl = C.club(ids[0]); assert.equal(C.tag(esp.id, cl.tagId2).name, 'Zona A'); assert.equal(esp.tags2.length, 1); assert.equal(c.tagLink.catId, esp.id); assert(C.tag(esp.id, c.tagLink.tagId2)); assert(!arg.tags.includes(t));
C.moveTag(esp, esp.tags2[0].id, arg, false); assert.equal(C.club(ids[0]).tagId2, null); assert.equal(C.club(ids[0]).catId, esp.id); assert.equal(arg.tags2.length, 1); // se unió con la que ya se llamaba igual
const antes = C.db.clubs.length, nom = C.tag(esp.id, cl.tagId).name, nTags = new Set([...esp.tags, ...arg.tags].map(k => k.name.trim().toLowerCase())).size; C.mergeCats(esp, arg, true); assert(!C.cat(esp.id)); assert.equal(C.db.clubs.length, antes); assert.equal(de(arg).length, antes); assert.equal(C.tag(arg.id, cl.tagId).name, nom); assert.equal(arg.tags.length, nTags); assert.equal(c.tagLink.catId, arg.id);
assert.equal(C.flag('LIK') + C.COUNTRIES.MND, '🐫Mundialista'); console.log('✓ historial: títulos de Apertura y Clausura, limpiar y visualizar historial, categorías y etiquetas');

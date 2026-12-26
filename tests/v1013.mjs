// Arreglos de la 1.0.13: clubes que cambiaban de categoría al cerrar la temporada, duplicados, repetidos y orden de clubes.
import assert from 'node:assert/strict'; import { abre, nuevo } from './entorno.mjs';
const { C, semilla } = await abre(nuevo(), { motor: true }), Tn = C.Tourn, copia = x => JSON.parse(JSON.stringify(x)); C.save = C.toast = () => { }; C.go = () => { };
const tag = (n, id) => ({ id, name: n, icon: '🏅', iconImg: null }), de = id => { const c = C.club(id); return [c.catId, c.tagId, c.tagId2]; };
/** Categoría “orig” con dos divisiones y dos zonas (24 clubes) y su copia “cop”, con clubes iguales */
const arma = () => {
  C.setDB(null); C.importLeague('arg'); semilla(5); C.db.clubs = C.db.clubs.slice(0, 24); C.db.cats = [{ id: 'orig', name: 'Mi liga', icon: '🏆', tags: [tag('Primera', 'o1'), tag('Segunda', 'o2')], tags2: [tag('Norte', 'oN'), tag('Sur', 'oS')] }, { id: 'cop', name: 'Mi liga (copia)', icon: '🏆', tags: [tag('Primera', 'c1'), tag('Segunda', 'c2')], tags2: [tag('Norte', 'cN'), tag('Sur', 'cS')] }];
  C.db.clubs.forEach((c, i) => { c.catId = 'orig'; c.tagId = i < 12 ? 'o1' : 'o2'; c.tagId2 = i % 2 ? 'oS' : 'oN'; }); const o = C.db.clubs.map(c => c.id);
  C.db.clubs.push(...C.db.clubs.map((c, i) => Object.assign(C.cloneClub(c), { catId: 'cop', tagId: i < 12 ? 'c1' : 'c2', tagId2: i % 2 ? 'cS' : 'cN' }))); return copia({ o, k: C.db.clubs.slice(24).map(c => c.id) });
};
const sistema = (L, sync = true) => { const s = Tn.sysNew('Prueba'); s.sync = sync; const cs = L.map(([name, format, teams, ...ln]) => { const c = Tn.sysComp(s, { name, teams }); Object.assign(c.cfg, C.ed.cfg(), { format }); if (ln.length) { c.tagLink = ln[0]; c.tagMore = ln.slice(1); } return c; }); C.db.systems = [s]; return [s, ...cs]; };
const temporada = s => { Tn.sysStart(s); s.comps.forEach(c => Tn.playOut(Tn.sysTourn(s, c.id))); Tn.sysClose(s); }, ln = (catId, tagId = null, tagId2 = null) => ({ catId, tagId, tagId2 });

/* el caso del error: el sistema usa la copia y se colaron originales. Al cerrar se quedan en su categoría, con sus etiquetas */
{ const { o, k } = arma(), [s, a, b] = sistema([['A', 'liga', k.slice(0, 8).concat(o.slice(8, 12)), ln('cop', 'c1')], ['B', 'liga', k.slice(12, 20).concat(o.slice(20, 24)), ln('cop', 'c2')]]), antes = o.map(de);
  s.links.push({ type: 'desc', from: a.id, to: b.id, n: 2 }, { type: 'asc', from: a.id, to: b.id, n: 2 }); assert.equal(C.ajenos(s, a.teams).length, 4); temporada(s); temporada(s);
  assert.deepEqual(o.map(de), antes, 'los originales no se mueven'); assert.equal(C.db.clubs.filter(c => c.catId === 'cop').length, 24);
  s.comps.forEach((c, i) => c.teams.filter(id => k.includes(id)).forEach(id => assert.equal(C.club(id).tagId, i ? 'c2' : 'c1', 'las copias toman la división de su liga')));
  const L = C.cambiaAjenos(s, b.teams); assert(L.every(id => k.includes(id))); assert.equal(new Set(L).size, b.teams.length); }

/* ascender y descender entre dos categorías del sistema sigue funcionando, y las etiquetas con el mismo nombre se conservan */
{ const { o, k } = arma(), [s, a, b] = sistema([['A', 'liga', o.slice(0, 12), ln('orig')], ['B', 'liga', k.slice(12, 24), ln('cop')]]); s.links.push({ type: 'desc', from: a.id, to: b.id, n: 2 }, { type: 'asc', from: a.id, to: b.id, n: 2 }); temporada(s);
  const baja = b.teams.filter(id => o.includes(id)), sube = a.teams.filter(id => k.includes(id)); assert.equal(baja.length, 2); assert.equal(sube.length, 2); baja.forEach(id => assert.deepEqual(de(id), ['cop', 'c1', o.indexOf(id) % 2 ? 'cS' : 'cN'])); sube.forEach(id => assert.deepEqual(de(id), ['orig', 'o2', k.indexOf(id) % 2 ? 'oS' : 'oN'])); }

/* dos vínculos en la misma división: cada club conserva su zona. La copa no toca la división de los que juegan una liga */
{ const { o } = arma(), [s] = sistema([['Copa', 'copa', o.slice(8, 16), ln('cop', 'c1'), ln('orig', 'o1')], ['A', 'liga', o.slice(0, 12), ln('orig', 'o1', 'oN'), ln('orig', 'o1', 'oS')], ['B', 'liga', o.slice(12), ln('orig', 'o2')]]), antes = o.map(de); temporada(s); assert.deepEqual(o.map(de), antes); }

/* un club duplicado no comparte nada con el original */
{ const { o } = arma(), c = C.club(o[0]); C.ensureLineup(c); c.gala = { form: c.formation, att: c.attitude, xi: c.starters.slice() }; c.acad = { name: 'x', lv: 5, youth: [C.newPlayer({ name: 'Pibe', age: 16, nat: 'AR', pos: 'MED', ovr: 40 })], scouts: [] };
  const n = C.cloneClub(c), ids = new Set(n.players.map(p => p.id)); assert(n.gala.xi.every(i => ids.has(i))); assert.notEqual(n.acad.youth[0].id, c.acad.youth[0].id); assert(!c.players.some(p => ids.has(p.id)));
  assert.equal(C.freeName([{ name: 'A' }], 'A'), 'A (copia)'); assert.equal(C.freeName([{ name: 'A' }, { name: 'A (copia)' }], 'A (copia)'), 'A (copia 2)'); assert.equal(C.freeName([], 'A'), 'A'); }

/* partidas ya dañadas: originales dentro de la copia y sin etiqueta secundaria vuelven a su lugar */
{ const { o, k } = arma(), antes = o.map(de), copias = k.map(de); o.slice(6, 14).forEach(id => Object.assign(C.club(id), { catId: 'cop', tagId: 'c1', tagId2: null })); assert.equal(C.repes(C.cat('orig')).a.length, 0); assert.deepEqual(copia(C.repes(C.cat('cop')).a.map(c => c.id)), o.slice(6, 14));
  assert.equal(C.splitCat(C.cat('cop'), C.cat('orig'), true), 8); assert.deepEqual(o.map(de), antes); assert.deepEqual(k.map(de), copias); assert.equal(C.repes(C.cat('cop')).a.length, 0); }

/* orden de los clubes */
{ arma(); const n = L => copia(L.map(c => c.name)), L = C.db.clubs, az = n(C.sortClubs(L, 'az')), med = C.sortClubs(L, 'med').map(C.clubMedia), cat = C.sortClubs(L.slice().reverse(), 'cat').map(c => c.tagId); assert.deepEqual(n(C.sortClubs(L, '')), n(L));
  assert.deepEqual(az, az.slice().sort((a, b) => a.localeCompare(b, 'es'))); assert(med.every((m, i) => !i || m <= med[i - 1])); assert.deepEqual([...new Set(cat)], ['o1', 'o2', 'c1', 'c2']); assert.equal(L[0].tagId, 'o1', 'no cambia el orden guardado'); }
console.log('✓ 1.0.13: categorías al cerrar la temporada, duplicados, repetidos y orden de clubes');

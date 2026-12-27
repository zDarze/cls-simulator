// Novedades de la 1.0.10: competiciones fantasma, varias categorías por competición, formato de la B Nacional, banderas en imagen y partidos favoritos.
import assert from 'node:assert/strict'; import fs from 'node:fs'; import { abre, nuevo } from './entorno.mjs';
const { C, semilla } = await abre(nuevo(), { motor: true }), Tn = C.Tourn, copia = x => JSON.parse(JSON.stringify(x)); C.save = C.toast = () => { }; C.go = () => { }; C.setDB(null); C.importLeague('arg'); C.importLeague('esp'); semilla(7);
const igual = (a, b, m) => assert.deepEqual(copia(a), copia(b), m); /* las listas del juego vienen de otro contexto */
const ids = C.db.clubs.map(c => c.id);

/* fantasmas: dibujar un torneo de un sistema con cada estética no agrega competiciones, y las que dejaron la 1.0.8 y la 1.0.9 se van al abrir la partida */
{
  const s = Tn.sysNew('Liga'), c = Tn.sysComp(s, { name: 'Primera', teams: ids.slice(0, 4) }); C.db.systems.push(s); Tn.sysStart(s); const T = Tn.sysTourn(s, c.id);
  for (const a of C.AESTH) { C.db.aesth = a.id; C.applyTheme(); C.scr = 'tview'; C.arg = { T }; const m = C.marco(), h = C.S.tview(C.arg), t = typeof h === 'string' ? h : h.html; if (m) m.shell('tview', t); assert.equal(s.comps.length, 1, 'fantasma con ' + a.id); }
  Tn.sysComp(s); Tn.sysComp(s); C.arg = { sys: s }; C.A['lc-add'](); const mia = Tn.sysComp(s); mia.teams = ids.slice(4, 8); assert.equal(s.comps.length, 5);
  C.setDB(copia(C.db)); igual(C.db.systems.at(-1).comps.map(x => [x.name, x.teams.length]), [['Primera', 4], ['Nueva competición', 0], ['Competición', 4]]);
}

/* varias categorías: cada club se queda en la suya y toma la división de ese vínculo; desde la 1.0.13, el que es de una categoría que el sistema no usa se queda en ella */
{
  const [k1, k2] = ['ka', 'kb'].map(id => ({ id, name: id, tags: [{ id: id + '1', name: 'Uno' }, { id: id + '2', name: 'Dos' }], tags2: [] })); C.db.cats.push(k1, k2);
  const s = Tn.sysNew('Mixta'), t = ids.slice(0, 5), pon = (id, catId, tagId) => Object.assign(C.club(id), { catId, tagId, tagId2: null }), ve = id => [C.club(id).catId, C.club(id).tagId];
  const c = Tn.sysComp(s, { name: 'Mixta', teams: t }); s.sync = true; C.db.systems.push(s); pon(t[0], 'ka', 'ka2'); pon(t[1], 'kb', 'kb2'); pon(t[2], 'kb', 'kb1'); pon(t[4], 'ka', null);
  const [suya, etiq] = ve(t[3]); assert(!['ka', 'kb'].includes(suya)); c.tagLink = { catId: 'ka', tagId: 'ka1' }; c.tagMore = [{ catId: 'kb', tagId: null }, { catId: 'borrada', tagId: 'x' }, { catId: null }];
  Tn.sysStart(s); Tn.playOut(Tn.sysTourn(s, c.id)); Tn.sysClose(s);
  igual(t.map(ve), [['ka', 'ka1'], ['kb', 'kb2'], ['kb', 'kb1'], [suya, etiq], ['ka', 'ka1']]);
  C.mergeCats(k2, k1, true); assert(C.tagLinks(c).filter(l => l.catId === 'kb').length === 0, 'unir categorías actualiza todos los vínculos');
}

/* B Nacional: sube el que gana la final entre los primeros y el que gana el reducido (el otro finalista y los siguientes); bajan dos */
C.confirm = (m, si) => si();
for (const n of [16, 15, 20, 9]) {
  const s = Tn.sysNew('AFA'), A = Tn.sysComp(s, { name: 'Primera', teams: ids.slice(0, 8) }), B = Tn.sysComp(s, { name: 'Nacional', teams: ids.slice(8, 8 + n), cfg: { format: 'playoff', double: true } }); C.db.systems.push(s); C.arg = { sys: s };
  C.A['lc-bn']({ dataset: { id: B.id } }); C.A['lc-bn']({ dataset: { id: B.id } }); igual(s.links.map(l => l.type).sort(), ['asc', 'desc', 'redu'], 'repetirlo no duplica vínculos');
  Tn.sysStart(s); const T = Tn.sysTourn(s, B.id); Tn.playOut(T); Tn.playOut(Tn.sysTourn(s, A.id)); const zonas = T.stages[0], ko = T.stages.find(x => x.type === 'ko'), fin = Object.values(ko.M); assert.equal(fin.length, 1); assert.equal(zonas.groups.length, 2);
  const primeros = [0, 1].map(g => Tn.table(zonas, g)[0].id); igual([fin[0].h, fin[0].a].sort(), primeros.slice().sort(), 'la final es entre los primeros'); const orden = Tn.ranking(T); assert(primeros.includes(orden[0]) && primeros.includes(orden[1]));
  const abajo = Tn.ranking(Tn.sysTourn(s, A.id)).slice(-2); let g = 0; for (const r = Tn.seasonRun(s); g++ < 500 && !r.next().done;); Tn.autoSeason(s); Tn.sysClose(s);
  const suben = B.teams.concat(A.teams).filter(id => A.teams.includes(id) && ids.slice(8, 8 + n).includes(id)); assert.equal(suben.length, 2, n + ' clubes: suben dos'); assert(suben.includes(orden[0]), 'sube el que gana la final'); assert(orden.slice(1, 16).includes(suben.find(x => x !== orden[0])));
  assert(abajo.every(id => B.teams.includes(id)), 'bajan los dos últimos'); assert.equal(B.teams.length, n);
}

/* banderas: imagen solo para las seis y solo con el ajuste activado; cada archivo existe */
for (const [k, f] of Object.entries({ EOE: 'eschara', EES: 'eschara', HXH: 'hale', ORI: 'orientales', REA: 'reales', WNG: 'wingers', LCH: 'leche' })) { assert(C.COUNTRIES[k], k); assert(C.flagH(k).includes(`assets/flags/${f}.webp`)); assert(fs.existsSync(new URL(`../assets/flags/${f}.webp`, import.meta.url))); }
assert.equal(C.flagH('LIK'), C.flag('LIK')); C.db.set.flagImg = false; assert.equal(C.flagH('EOE'), C.flag('EOE')); C.setDB(copia(C.db)); assert.equal(C.db.set.flagImg, false);

/* favoritos: se marcan, se guardan con la partida y se quitan */
{
  const T = Tn.create({ format: 'liga', name: 'Copa', teams: ids.slice(0, 4), season: 2026 }); C.db.tourns.push(T); const M = Tn.nextMatch(T).M, k = C.web.mKey(T, M);
  assert.equal(C.web.favMark(T, M), ''); C.A['fav-m']({ dataset: { k } }); assert(C.web.favMark(T, M).includes('★')); C.setDB(copia(C.db)); assert(C.web.isFav(k)); C.A['fav-m']({ dataset: { k } }); assert(!C.web.isFav(k));
}
console.log('✓ 1.0.10: sin competiciones fantasma, varias categorías, B Nacional, banderas y favoritos');

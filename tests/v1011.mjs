// Novedades de la 1.0.11: campeones a mano en el contador del sistema, orden por temporada y títulos internacionales.
import assert from 'node:assert/strict'; import fs from 'node:fs'; import { abre, nuevo } from './entorno.mjs';
const { C, semilla } = await abre(nuevo(), { motor: true }), Tn = C.Tourn, copia = x => JSON.parse(JSON.stringify(x)); C.save = C.toast = () => { }; C.go = () => { }; C.setDB(null); C.importLeague('arg'); semilla(3);
const igual = (a, b, m) => assert.deepEqual(copia(a), copia(b), m), ids = C.db.clubs.map(c => c.id), [a, b, x] = ids, nom = id => C.club(id).name;
const s = Tn.sysNew('Liga'), c = Tn.sysComp(s, { name: 'Primera', teams: ids.slice(0, 6) }), otro = Tn.sysNew('Otra'); Tn.sysComp(otro, { name: 'Primera', teams: ids.slice(6, 12) }); C.db.systems.push(s, otro);
Tn.sysStart(s); const T = Tn.sysTourn(s, c.id); Tn.playOut(T); Tn.sysClose(s); const H = C.db.hist[T.key].champs, tot = (y, id) => (Tn.titleCount(y).find(r => r.id === id) || { tot: 0 }).tot, suma = y => Tn.titleCount(y).reduce((n, r) => n + r.tot, 0);
assert.equal(H.length, 1); assert.equal(suma(s), 1, 'lo que registró el juego no se cuenta dos veces'); const base = id => T.champion === id ? 1 : 0;

/* a mano: con club, sin club, de la 1.0.10 (sin marca ni club) y desde otro sistema con un torneo del mismo nombre */
H.push({ season: '2026', champ: nom(a), man: 1, sys: s.id, cid: a }, { season: '2024', champ: 'Club Inventado', man: 1, sys: s.id }, { season: '2025', champ: nom(a).toUpperCase() }, { season: '2023', champ: nom(b), man: 1, sys: otro.id, cid: b }, { season: '', champ: '' });
assert.equal(tot(s, a), 2 + base(a)); assert.equal(suma(s), 4); const inv = Tn.titleCount(s).find(r => r.nom); assert.equal(inv.nom, 'Club Inventado'); assert(!C.club(inv.id)); assert.equal(tot(s, b), base(b)); assert.equal(tot(otro, b), 1);
H[0].auto = 1; delete H[0].cid; assert.equal(suma(s), 4, 'corregir a mano el campeón de una temporada jugada no lo duplica'); s.titleOff = { [c.id]: true }; assert.equal(suma(s), 0); s.titleOff = {};

/* orden */
H[0].season = '2030/31'; const sale = (ord, rev) => { C.db.hist[T.key].ord = ord; return C.champRows(T.key, rev).map(r => r.x.season); };
igual(sale('', false), ['2030/31', '2026', '2024', '2025', '2023', '']); igual(sale('', true), ['', '2023', '2025', '2024', '2026', '2030/31']); igual(sale('new'), ['2030/31', '2026', '2025', '2024', '2023', '']); igual(sale('old', true), ['2023', '2024', '2025', '2026', '2030/31', '']);

H[1].season = 'T1'; igual(sale('old').slice(-2), ['T1', ''], 'las temporadas sin año van después de las que tienen'); H[1].season = '2026';

/* internacionales */
igual(C.INTL_CUPS.map(k => k.name), ['Copa Dione', 'Copa Fénix', 'Copa Intán', 'Dualits Cup', 'Recopa Fuego', 'Supercopa Agua', 'Copa Siberia']); C.INTL_CUPS.forEach(k => assert(fs.existsSync(new URL('../' + k.trophyImg, import.meta.url)), k.name));
s.intT = { cups: [{ id: 'i:mia', name: 'Mi Copa', trophy: '👑' }], won: { 'i:siberia': { [x]: { n: 3, y: '2026, 2035' }, borrado: { n: 2, y: '' } }, 'i:mia': { [x]: { n: 1, y: '' } } } };
const r = Tn.titleCount(s).find(k => k.id === x); assert.equal(r.tot, 4 + base(x)); assert.equal(r.by['i:siberia'], 3); igual(r.won.filter(w => w.c.id === 'i:siberia').map(w => w.lab), ['2026', '2035', '']); igual(Tn.titleComps(s).map(k => k.name), ['Primera', 'Copa Siberia', 'Mi Copa']); assert.equal(tot(otro, x), 0);
C.setDB(copia(C.db)); assert.equal(tot(C.db.systems[0], x), 4 + base(x)); const roto = copia(C.db); roto.systems[0].intT = { cups: 'x', won: { 'i:dione': 3, 'i:fenix': { [x]: null } } }; C.setDB(roto); assert.equal(tot(C.db.systems[0], x), base(x)); assert.equal(Tn.intlCups(C.db.systems[0]).length, 7);

/* autocompletar */
assert.equal(C.clubByName('  ' + nom(a).toUpperCase() + ' ').id, a); assert.equal(C.clubByName('no existe'), undefined); assert.equal(C.clubByName(''), undefined);
console.log('✓ 1.0.11: campeones a mano, orden por temporada y títulos internacionales');

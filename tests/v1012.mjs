// Novedades de la 1.0.12: mapa del campeonato libre, equipo de gala, jugadores que llegan tarde, penales atajados, cantera, títulos locales y nombres propios.
import assert from 'node:assert/strict'; import { abre, nuevo } from './entorno.mjs';
const { C, semilla } = await abre(nuevo(), { motor: true }), Tn = C.Tourn, M = C.mapa, copia = x => JSON.parse(JSON.stringify(x)); C.save = C.toast = () => { }; C.go = () => { }; C.setDB(null); C.importLeague('arg'); semilla(7);
const ids = C.db.clubs.map(c => c.id), s = Tn.sysNew('Liga'), com = (name, teams) => { const c = Tn.sysComp(s, { name, teams }); Object.assign(c.cfg, C.ed.cfg()); return c; }, a = com('Primera', ids.slice(0, 12)), b = com('Segunda', ids.slice(12, 24));
C.db.systems.push(s); s.links.push({ id: 'x', type: 'desc', from: a.id, to: b.id, n: 2, posU: '11-12' }, { id: 'y', type: 'asc', from: a.id, to: b.id, n: 2, posL: '1-2' });

/* mapa: el diagnóstico encuentra lo que está mal, y ni mirar ni organizar cambian las reglas */
const reglas = JSON.stringify(s.links), antes = M.diag(s).length; assert.equal(antes, 0, JSON.stringify(M.diag(s)));
s.links[0].posU = '11-15'; assert(M.diag(s).length > 0, 'avisa de puestos que no existen'); s.links[0].posU = '11-12'; assert.equal(JSON.stringify(s.links), reglas);
s.map = { pos: { [a.id]: [1, 2] }, libre: true, cam: [1, 0, 0, 900] }; C.setDB(copia(C.db)); const y = C.db.systems[0]; assert.equal(y.links.length, 2); assert.equal(copia(y.map.pos[a.id]).length, 2);

/* temporada: equipo de gala, jugador que llega tarde y penales atajados */
Tn.sysStart(y); const club = C.club(ids[0]), nuevoJ = C.newPlayer({ name: 'Tardío Pérez', age: 24, nat: 'AR', pos: 'DEL', ovr: 99 }); club.players.push(nuevoJ); C.lateAdd(club, [nuevoJ]); assert(y.late[ids[0]][nuevoJ.id]);
const T = Tn.sysTourn(y, a.id), T2 = Tn.sysTourn(y, b.id), jugo = t => JSON.stringify(t).includes(nuevoJ.id); Tn.playOut(T); Tn.playOut(T2); assert(!jugo(T), 'el que llega tarde no juega esta temporada');
const pa = Object.values(T.stats || {}).concat(Object.values(T2.stats || {})).reduce((n, p) => n + (p.pa || 0), 0); assert(Number.isFinite(pa) && pa > 0, 'se cuentan los penales atajados');
Tn.sysClose(y); assert.equal(y.season, 2); const sub = y.comps[1].teams, sube = y.comps[0].teams; assert.equal(sube.length, 12); assert.equal(sub.length, 12); assert.equal(sube.filter(i => ids.slice(12, 24).includes(i)).length, 2, 'suben dos');
if (!y.pend || !Object.keys(y.pend).length) { const t = Tn.sysTourn(y, y.comps.find(c => c.teams.includes(ids[0])).id); if (t) { Tn.playOut(t); assert(jugo(t), 'en la temporada siguiente ya juega'); } }

/* títulos locales corregidos a mano */
const camp = y.history[0].res[a.id].cid || C.db.clubs.find(c => c.name === y.history[0].res[a.id].champ).id, tot = id => (Tn.titleCount(y).find(r => r.id === id) || { tot: 0 }).tot, otro = ids.find(i => i !== camp && !tot(i)), antesC = tot(camp), k = `${y.history[0].season}|${a.id}|`;
y.titleEd = { [k]: otro }; assert.equal(tot(otro), 1); assert.equal(tot(camp), antesC - 1); y.titleEd = { [k]: '' }; assert.equal(tot(otro), 0); assert.equal(tot(camp), antesC - 1); y.titleEd = {}; assert.equal(tot(camp), antesC);

/* cantera: una vez cada cuatro temporadas */
assert.equal(C.acadWait(y, ids[0]), 0); y.acadRen = { [ids[0]]: y.season }; assert.equal(C.acadWait(y, ids[0]), 4); y.season += 3; assert.equal(C.acadWait(y, ids[0]), 1); y.season++; assert.equal(C.acadWait(y, ids[0]), 0);

/* partidas dañadas: no rompen */
const roto = copia(C.db); roto.systems[0].tagUI = 'x'; roto.systems[0].map = 5; roto.clubs[0].gala = { xi: [1] }; C.setDB(roto); assert(typeof C.db.systems[0].tagUI !== 'string'); assert(!C.db.clubs[0].gala);
console.log('✓ 1.0.12: mapa, llegadas tardías, penales atajados, títulos locales y cantera');

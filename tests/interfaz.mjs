// Interfaz de la 1.0.14: cantidad de partidos al crear un torneo, con los valores recomendados de cada formato, comparada con lo que juega el motor.   Uso: node tests/interfaz.mjs
import assert from 'node:assert/strict'; import { abre, nuevo } from './entorno.mjs';
const { C, semilla } = await abre(nuevo(), { motor: true }), Tn = C.Tourn, S = C.S; C.save = C.toast = () => { }; C.go = () => { }; C.setDB(null); C.importLeague('arg'); C.importLeague('esp'); const ids = C.db.clubs.map(c => c.id);

let veces = 0; const juega = (cfg, n) => { const T = Tn.create(C.deep(Object.assign({ name: 'P', season: '1', fatiga: false }, cfg, { teams: ids.slice(0, n) }))); T.official = false; if (T.draw) T.draw.done = true; Tn.playOut(T); assert(T.done, cfg.format + ' termina'); return T.played; };
for (const f of Tn.FORMATS) for (const n of [4, 5, 7, 8, 10, 13, 16]) for (let v = 0; v < 2; v++) {
  semilla(++veces); const cfg = C.recomienda({ format: f.id }, n); if (v) { cfg.double = !cfg.double; cfg.double2 = !cfg.double2; cfg.koLegs = 3 - cfg.koLegs; cfg.finalLegs = 3 - cfg.finalLegs; if (f.id === 'playoff' && n >= 8) cfg.zones = 2; }
  const err = C.revisaTorneo(Object.assign({}, cfg, { teams: ids.slice(0, n) })); if (f.id === 'champions' && n % 2) { assert(err); continue; } if (/grupo/.test(f.id) && err) { assert(n < 6, `${f.id} con ${n}: ${err}`); continue; } assert.equal(err, null, `${f.id} con ${n}: ${err}`);
  const [a, b] = C.partidosDe(cfg, n), j = juega(cfg, n); assert(j >= a && j <= b, `${f.id} con ${n} clubes${v ? ' (variante)' : ''}: se calculan de ${a} a ${b} y se juegan ${j}`);
}
console.log(`✓ interfaz: la cantidad de partidos anunciada es la que se juega en ${veces} torneos de los ${Tn.FORMATS.length} formatos`);

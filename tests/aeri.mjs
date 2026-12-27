// Aeri es la estética de las instalaciones nuevas, las partidas anteriores conservan la suya y al que usaba una eliminada en la 1.0.14 se lo pasa a Aeri y se le devuelven las monedas.   Uso: node tests/aeri.mjs
import assert from 'node:assert/strict'; import fs from 'node:fs'; import { abre, nuevo } from './entorno.mjs';
const { C } = await abre(nuevo(), { motor: true }), con = d => { C.setDB(d); C.applyTheme(); return C.db.aesth; }, copia = x => JSON.parse(JSON.stringify(x));
assert.equal(con(null), 'aeri');
const ids = ['aeri', 'promiedos', 'sofaweb', 'nineweb', 'cllweb', 'clasico', 'wfs', 'retro'], fuera = ['prom', 'cll', 'wfsold', 'repromiedos']; assert.equal(C.AESTH.map(a => a.id).sort().join(), [...ids].sort().join());
for (const id of ids) { assert.equal(con(copia(Object.assign({}, C.db, { aesth: id }))), id); assert.ok(fs.existsSync(new URL(`../assets/esteticas/${id}.webp`, import.meta.url)), id); }
assert.equal(con({ clubs: [] }), 'clasico'); assert.equal(con({ clubs: [], pmSeen: 1, theme: 'retro' }), 'retro'); // guardados anteriores a las estéticas
assert.equal(con({ clubs: [], theme: 'wfsold' }), 'wfs');
/* eliminadas: Aeri, sin la clave vieja y con las monedas devueltas una sola vez */
for (const id of fuera) { const d = { clubs: [], pmSeen: 1, aesth: id, coins: 300, owned: ['pal:river', 'aes:retro', 'aes:' + id] }; assert.equal(con(copia(d)), 'aeri', id); const m = id === 'wfsold' ? 300 : 800; assert.equal(C.db.coins, m, id); assert.deepEqual([...C.db.owned], ['pal:river', 'aes:retro'], id); C.applyTheme(); assert.equal(con(copia(C.db)), 'aeri'); assert.equal(C.db.coins, m, id + ': se devuelve una sola vez'); }
assert.equal(con({ clubs: [], aesth: 'retro', coins: 0, owned: ['aes:retro', 'aes:prom', 'aes:cll', 'aes:wfsold'] }), 'retro', 'la que usaba sigue'); assert.equal(C.db.coins, 1500, 'WFS (old) comprada antes de que se regalara');
console.log(`✓ aeri: predeterminada en instalaciones nuevas, ${ids.length} estéticas en el catálogo; las ${fuera.length} eliminadas pasan a Aeri y devuelven las monedas una sola vez`);

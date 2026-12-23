// Aeri es la estética de las instalaciones nuevas, las partidas anteriores conservan la suya y el catálogo no pierde ninguna.   Uso: node tests/aeri.mjs
import assert from 'node:assert/strict'; import fs from 'node:fs'; import { abre, nuevo } from './entorno.mjs';
const { C } = await abre(nuevo(), { motor: true }), con = d => { C.setDB(d); C.applyTheme(); return C.db.aesth; };
assert.equal(con(null), 'aeri'); assert.ok(C.db.owned.includes('aes:wfsold'));
const ids = ['aeri', 'promiedos', 'sofaweb', 'nineweb', 'cllweb', 'clasico', 'wfs', 'retro', 'prom', 'cll', 'wfsold', 'repromiedos']; assert.equal(C.AESTH.map(a => a.id).sort().join(), [...ids].sort().join());
for (const id of ids) { assert.equal(con(JSON.parse(JSON.stringify(Object.assign({}, C.db, { aesth: id })))), id); assert.ok(fs.existsSync(new URL(`../assets/esteticas/${id}.webp`, import.meta.url)), id); }
assert.equal(con({ clubs: [] }), 'wfsold'); assert.equal(con({ clubs: [], pmSeen: 1, theme: 'retro' }), 'retro'); // guardados anteriores a las estéticas
console.log(`✓ aeri: predeterminada en instalaciones nuevas, ${ids.length} estéticas en el catálogo y las partidas anteriores conservan la suya`);

// Notas de la versión, sacadas del registro de cambios del juego. Falla si el número no es el mismo en package.json, el registro y el tag.
// Uso: node scripts/notas.js [tag] > archivo
const html = require('./arma.js')(), version = require('../package.json').version, tag = process.argv[2];
const list = html.match(/const VERS = (\[[\s\S]*?\n  \]);/), VERS = new Function('return ' + list[1])();
const found = { 'package.json': version, 'registro de cambios': VERS[0][0], ...(tag ? { tag: tag.replace(/^v/, '') } : {}) };
if (new Set(Object.values(found)).size !== 1) { console.error('Los números de versión no coinciden:', found); process.exit(1); }
const rota = VERS.find(x => x.length !== 2 || !Array.isArray(x[1])); if (rota) { console.error(`La versión ${rota[0]} del registro de cambios tiene líneas fuera de su lista`); process.exit(1); }
console.log(VERS[0][1].map(x => '- ' + x).join('\n'));

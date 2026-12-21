// Notas de la versión, sacadas del registro de cambios del juego. Falla si el número no es el mismo en package.json, C.VER, el registro y el tag.
// Uso: node scripts/notas.js [tag] > archivo
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8'), version = require('../package.json').version, tag = process.argv[2];
const list = html.match(/const VERS = (\[[\s\S]*?\n  \]);/), VERS = new Function('return ' + list[1])();
const found = { 'package.json': version, 'C.VER': html.match(/C\.VER = '([^']+)'/)[1], 'registro de cambios': VERS[0][0], ...(tag ? { tag: tag.replace(/^v/, '') } : {}) };
if (new Set(Object.values(found)).size !== 1) { console.error('Los números de versión no coinciden:', found); process.exit(1); }
console.log(VERS[0][1].map(x => '- ' + x).join('\n'));

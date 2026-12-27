// Une los archivos de src/ en index.html, la página del juego: cada línea "@@ archivo" de src/index.html se cambia por ese archivo y @VERSION@ por la versión de package.json.
// Uso: npm run arma   (los demás scripts y las pruebas lo hacen solos)
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), src = path.join(root, 'src'), destino = path.join(root, 'index.html');
const lee = f => fs.readFileSync(path.join(src, f), 'utf8').replace(/\r\n/g, '\n');
module.exports = () => {
  const usados = new Set(['index.html']), html = lee('index.html').replace(/^@@ (.+)$/gm, (_, f) => { usados.add(f); return lee(f).replace(/\n$/, ''); }).replaceAll('@VERSION@', require('../package.json').version);
  const sueltos = fs.readdirSync(src, { recursive: true, withFileTypes: true }).filter(x => x.isFile()).map(x => path.relative(src, path.join(x.parentPath, x.name)).replaceAll('\\', '/')).filter(f => !usados.has(f));
  if (sueltos.length) throw new Error('src/index.html no incluye: ' + sueltos.join(', '));
  if (!fs.existsSync(destino) || fs.readFileSync(destino, 'utf8') !== html) fs.writeFileSync(destino, html);
  return html;
};
if (require.main === module) console.log(`index.html: ${(module.exports().length / 1024).toFixed(0)} KB`);

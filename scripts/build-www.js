// Arma www/ para Android: el mismo index.html de PC más la capa móvil (carpeta mobile/).
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(root, 'www');

// el reemplazo tiene que encontrar su lugar exacto: si index.html cambia, falla aquí y no en el celular
const once = (s, a, b) => { if (s.split(a).length !== 2) throw new Error(`build-www: se esperaba una sola vez ${JSON.stringify(a)}`); return s.replace(a, () => b); };

if (!fs.existsSync(path.join(root, 'assets', 'motor.js'))) throw new Error('build-www: falta el motor, corré antes npm run motor');
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(/\r\n/g, '\n');
html = once(html, '\nCLS.boot();\n</script>', '\n</script>\n<script src="mobile/mobile.js"></script>\n<script>CLS.boot();</script>');
html = once(html, '<title>Simulador de Fútbol CLS</title>', '<title>Simulador de Fútbol CLS</title>\n<script src="mobile/bridge.js"></script>');
const css = html.indexOf('</style>', html.indexOf('</title>')) + '</style>'.length; // después de los estilos del juego
html = html.slice(0, css) + '\n<link rel="stylesheet" href="mobile/mobile.css">' + html.slice(css);

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out);
fs.writeFileSync(path.join(out, 'index.html'), html);
fs.cpSync(path.join(root, 'assets'), path.join(out, 'assets'), { recursive: true });
fs.cpSync(path.join(root, 'mobile'), path.join(out, 'mobile'), { recursive: true });
fs.renameSync(path.join(out, 'mobile', 'actualizar-webview.html'), path.join(out, 'actualizar-webview.html'));
